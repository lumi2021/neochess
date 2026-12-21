/* Análise em tempo real e julgamento de lances.
   - focusW: aprofunda a posição que está na tela (barra de avaliação, linhas do motor, dica).
   - judgeW: julga cada lance jogado (fila) e chama Chess.Judge.classify. */
import { cfg } from './config';
import { createWorker, type EngineWorker } from './engine-client';
import { S } from './state';
import { emit } from './store';
import type { Analysis, MoveClass, Ply } from './types';

let judgeW: EngineWorker, focusW: EngineWorker;
let jq: Promise<unknown> = Promise.resolve();
let frame = 0;

export const liveEnabled = () => cfg.live || (cfg.coach && S.mode === 'ai');

function workers() { if (!judgeW) { judgeW = createWorker(); focusW = createWorker(); } }

export function positionAt(k: number) {
  const p = Chess.Position.fromFen(S.startFen);
  for (let i = 0; i < k && i < S.plies.length; i++) p.make(S.plies[i].m);
  return p;
}
/* quem joga na posição após k lances */
export const sideAt = (k: number) => (S.startTurn + k) & 1;
/* avaliação do ponto de vista das brancas (cp ou mate codificado) */
export function whiteScore(k: number) {
  const e = S.an[k];
  if (!e) return null;
  return sideAt(k) === 0 ? e.score : -e.score;
}
function terminalEntry(pos: ChessNS.Position): Analysis | null {
  const st = pos.status();
  if (!st.over) return null;
  return { score: st.type === 'checkmate' ? -Chess.MATE : 0, depth: 99, best: 0, pv: [], second: null, final: true, terminal: st.type };
}

function save(k: number, d: ChessNS.Info | ChessNS.Result, final: boolean) {
  const old = S.an[k];
  const second = 'second' in d ? d.second : null;
  if (old && old.depth > d.depth) {
    if (second && !old.second) old.second = second;
    return;
  }
  S.an[k] = {
    score: d.score, depth: d.depth, best: d.pv?.[0] || ('best' in d && d.best) || 0, pv: d.pv || [],
    second: second || (old && old.depth === d.depth ? old.second : null) || null,
    final: final || !!(old && old.depth === d.depth && old.final),
  };
}
/* no máximo uma atualização por quadro */
function schedule() {
  if (frame) return;
  frame = requestAnimationFrame(() => { frame = 0; emit(); });
}

interface Budget { depth: number; timeMs: number; second?: boolean; secondMs?: number }
function runJob(worker: EngineWorker, k: number, o: Budget) {
  const gid = S.gameId;
  const h = worker.run({
    type: 'analyze', startFen: S.startFen, moves: S.plies.slice(0, k).map((p) => p.m),
    depth: o.depth, timeMs: o.timeMs, second: !!o.second, secondTimeMs: o.secondMs || 800,
  }, (d) => {
    if (gid !== S.gameId) return;
    save(k, d, false); schedule();
  });
  h.promise.then((res) => {
    if (res && gid === S.gameId && S.plies.length >= k) { save(k, res, true); schedule(); }
  });
  return h;
}

/* continua aprofundando a posição k */
export function focus(k: number) {
  if (!liveEnabled() || S.review.state === 'running') return;
  workers();
  const e = S.an[k];
  if (e && e.final && (e.depth >= 12 || e.terminal)) { schedule(); return; }
  focusW.cancel();
  const term = terminalEntry(positionAt(k));
  if (term) { S.an[k] = term; schedule(); return; }
  runJob(focusW, k, { depth: 18, timeMs: 4000, second: true, secondMs: 1200 });
}
export function stopLive() { focusW?.cancel(); judgeW?.cancel(); }

const valid = (n: number, ply: Ply, gid: number) => gid === S.gameId && S.plies[n - 1] === ply;

/* classifica o lance n usando as análises de antes (n-1) e depois (n) */
export function makeClass(n: number): MoveClass | null {
  const before = S.an[n - 1], after = S.an[n], ply = S.plies[n - 1];
  if (!before || !after || !ply) return null;
  const pos0 = positionAt(n - 1), prevPly = n >= 2 ? S.plies[n - 2] : null, prev = S.cls[n - 1];
  const sans = S.plies.slice(0, n).map((p) => p.san);
  const isRecapture = !!(prevPly && prevPly.cap && ((prevPly.m >> 6) & 63) === ((ply.m >> 6) & 63) && ((ply.m >> 16) & Chess.CAP));
  const sac = Chess.Explain.sacrifice(pos0, ply.m);
  const r = Chess.Judge.classify({
    beforeScore: before.score, afterScore: -after.score, playedMove: ply.m, bestMove: before.best,
    legalCount: pos0.legalMoves().length, inBook: S.startFen === Chess.START_FEN && Chess.Book.isBook(sans),
    secondScore: before.second && before.best === ply.m ? before.second.score : null,
    sacrifice: sac, prevOppLoss: prev ? prev.loss : 0, isRecapture,
  });
  return { ...r, cls: r.cls as MoveClass['cls'], n, best: before.best, sacrifice: sac };
}

async function judgeNow(n: number, ply: Ply, gid: number) {
  if (!valid(n, ply, gid)) return null;
  workers();
  let before = S.an[n - 1];
  if (!before || before.depth < 8) {
    await runJob(judgeW, n - 1, { depth: 10, timeMs: 1500 }).promise;
    if (!valid(n, ply, gid)) return null;
    before = S.an[n - 1];
    if (!before) return null;
  }
  const term = terminalEntry(positionAt(n));
  if (term) S.an[n] = term;
  else {
    const req = Math.max(7, Math.min(11, before.depth - 1));
    const after = S.an[n];
    if (!after || after.depth < req) {
      await runJob(judgeW, n, { depth: req, timeMs: 2000 }).promise;
      if (!valid(n, ply, gid) || !S.an[n]) return null;
    }
  }
  const cls = makeClass(n);
  if (!cls) return null;
  S.cls[n] = cls; schedule();
  return cls;
}
/* fila: nunca perde um julgamento */
export function judge(n: number): Promise<MoveClass | null> {
  if (!liveEnabled()) return Promise.resolve(null);
  const ply = S.plies[n - 1], gid = S.gameId;
  const p = jq.then(() => judgeNow(n, ply, gid));
  jq = p.catch(() => {});
  return p;
}

/* lista de lances em texto SAN numerado a partir da posição k */
export function pvText(k: number, moves: number[], limit = 8) {
  const p = positionAt(k), out: string[] = [];
  let num = S.startFull + ((S.startTurn + k) >> 1), side = sideAt(k);
  for (let i = 0; i < moves.length && i < limit; i++) {
    const m = moves[i];
    if (p.legalMoves().indexOf(m) < 0) break;
    if (side === 0) out.push(num + '.'); else if (i === 0) out.push(num + '...');
    out.push(p.san(m)); p.make(m);
    if (side === 1) num++;
    side ^= 1;
  }
  return out.join(' ');
}
