/* Fluxo da partida: lances, computador, relógio, fim de jogo, desfazer, navegação e novas partidas. */
import { errorText, loc, t, type Text } from '../i18n';
import { animate, board, clearPieces, clearSelection, flip, resetBoard, setController, show, toast } from './board-model';
import * as coach from './coach';
import { cfg, setCfg, TCS } from './config';
import { createWorker, type EngineWorker } from './engine-client';
import { focus, judge, liveEnabled, stopLive } from './live';
import { parsePgn, type PgnGame } from './pgn';
import { drawPuzzle, dropPuzzle } from './puzzle';
import { drawTrain, dropTrain } from './train';
import { isAnalyzed } from './report';
import { cancelReview, drawRetry, startReview } from './review';
import { sfx } from './sound';
import { idleReview, S } from './state';
import { clockStore, emit } from './store';
import type { Controller, Ply, View } from './types';

let cache: { key: string; moves: number[] } | null = null;
let playW: EngineWorker | null = null;

function legalMoves() {
  const key = S.pos.sp + ':' + S.pos.key();
  if (!cache || cache.key !== key) cache = { key, moves: S.pos.legalMoves() };
  return cache.moves;
}
export const isLive = () => S.view === S.plies.length;
function canPlay() {
  return !S.over && isLive() && !S.retry && !S.awaiting && (S.mode === 'pvp' || S.pos.turn === S.human);
}
function makeView(m: number): View {
  return { board: new Int8Array(S.pos.board), from: m ? m & 63 : -1, to: m ? (m >> 6) & 63 : -1, check: S.pos.inCheck() ? S.pos.king[S.pos.turn] : -1 };
}
export const gameController: Controller = {
  board: () => S.pos.board, turn: () => S.pos.turn, legal: legalMoves, canPlay, onMove: (m) => commitMove(m, false),
};

/* desenha a posição exibida: peças, último lance, selo, setas do treinador */
export function refreshBoard() {
  if (S.puzzle) { drawPuzzle(); return; }
  if (S.train) { drawTrain(); return; }
  if (S.retry) { drawRetry(); return; }
  const v = S.views[S.view]; if (!v) return;
  const c = S.cls[S.view];
  const badge = S.view > 0 && c && c.cls !== 'forced' && liveEnabled() && coach.badgeVisible(S.view) && isAnalyzed(S.view) ? { sq: v.to, cls: c.cls } : null;
  show({ ...v, badge, arrows: coach.arrows(), marks: coach.marks() });
}
export function refresh() { refreshBoard(); emit(); }

function commitMove(m: number, byEngine: boolean) {
  const pos = S.pos, us = pos.turn, to = (m >> 6) & 63, fl = m >> 16;
  const cap = (fl & Chess.EP) ? Chess.P | ((us ^ 1) << 3) : pos.board[to];
  const san = pos.san(m);
  replayId++; board.anim = 0;
  if (!S.puzzle && !S.train) animate(m, us);
  pos.make(m); cache = null;
  const ply: Ply = { m, san, color: us, cap };
  S.plies.push(ply); S.views.push(makeView(m));
  S.view = S.plies.length; S.hint = { level: 0, k: -1 }; S.arrowsExtra = []; S.hintMark = null;
  if (S.tc.base && S.plies.length > 1) S.clocks[us] += S.tc.inc * 1000;
  S.lastTick = performance.now();
  const n = S.plies.length, st = pos.status();
  sfx(st.over ? 'end' : pos.inCheck() ? 'check' : (fl & Chess.CASTLE) ? 'castle' : cap ? 'capture' : 'move');
  if (st.over) finishFromStatus(st); else refresh();
  afterMove(n, !byEngine, ply);
}

/* depois de cada lance: julgamento, treinador e vez do computador */
async function afterMove(n: number, byHuman: boolean, ply: Ply) {
  const gid = S.gameId;
  let pj: ReturnType<typeof judge> | null = null;
  if (liveEnabled()) { pj = judge(n); focus(n); }
  const aiTurn = !S.over && S.mode === 'ai' && S.pos.turn !== S.human;
  const gating = aiTurn && byHuman && cfg.coach && !!pj;
  const stale = () => gid !== S.gameId || S.plies[n - 1] !== ply;
  const vp: Promise<coach.Decision> = pj
    ? pj.then((cls) => (stale() ? 'stale' : coach.onVerdict(n, cls, gating)))
    : Promise.resolve('continue');
  if (gating) {
    S.awaiting = true; refresh();
    const d = await vp;
    if (d === 'stale' || stale()) return;
    S.awaiting = false; S.lastTick = performance.now();
    if (d === 'retry') { takeback(); return; }
    requestEngine();
  } else if (aiTurn) requestEngine();
  else if (!S.over && S.mode === 'ai') vp.then(() => refresh());
}

function requestEngine() {
  const id = ++S.searchId, t0 = performance.now(), gid = S.gameId;
  S.thinking = true; emit();
  if (!playW) playW = createWorker();
  playW.run({ type: 'play', startFen: S.startFen, moves: S.plies.map((p) => p.m), level: S.level }).promise.then((res) => {
    if (id !== S.searchId || gid !== S.gameId) return;
    setTimeout(() => {
      if (id !== S.searchId || gid !== S.gameId || S.over) return;
      S.thinking = false;
      if (S.puzzle || S.train) return;   // o computador espera você sair dos puzzles e do treino
      const legal = S.pos.legalMoves();
      let m = res?.move;
      if (!m || legal.indexOf(m) < 0) m = legal[0];
      if (m) commitMove(m, true);
    }, Math.max(0, 480 - (performance.now() - t0)));
  });
}
function cancelEngine() {
  S.searchId++; S.thinking = false;
  playW?.cancel();
  stopLive();
}

/* ---------- relógio ---------- */
export function fmtClock(ms: number) {
  if (ms <= 0) return '0:00.0';
  if (ms < 20000) { const s = Math.floor(ms / 1000), t = Math.floor((ms % 1000) / 100); return '0:' + (s < 10 ? '0' : '') + s + '.' + t; }
  let sec = Math.ceil(ms / 1000);
  const m = Math.floor(sec / 60); sec -= m * 60;
  return m + ':' + (sec < 10 ? '0' : '') + sec;
}
setInterval(() => {
  const now = performance.now();
  if (S.tc.base && !S.over && S.plies.length >= 1 && S.pos && !S.awaiting && !S.retry && !S.puzzle && !S.train) {
    const side = S.pos.turn; S.clocks[side] -= now - S.lastTick; S.lastTick = now;
    if (S.clocks[side] <= 0) { S.clocks[side] = 0; clockStore.emit(); timeout(side); return; }
  } else S.lastTick = now;
  if (S.tc.base) clockStore.emit();
}, 100);
function onlyKing(color: number) {
  return S.pos.board.every((p) => !p || (p >> 3) !== color || (p & 7) === Chess.K);
}
function timeout(side: number) {
  if (S.over) return;
  if (onlyKing(side ^ 1)) finish(-1, 'timeinsuf'); else finish(side ^ 1, 'timeout');
}

/* ---------- fim de jogo ---------- */
function finishFromStatus(st: ChessNS.Status) { finish(st.type === 'checkmate' ? st.winner : -1, st.type); }
function finish(winner: number, kind: string) {
  if (S.over) return;
  S.searchId++; S.thinking = false; playW?.cancel();
  S.over = { winner, kind, result: winner === 0 ? '1-0' : winner === 1 ? '0-1' : '1/2-1/2' };
  S.awaiting = false; coach.cancelPrompt(); board.promo = null; clearSelection(true);
  if (S.plies.length) focus(S.plies.length);
  const mine = S.mode === 'ai' ? winner === S.human : null;
  S.result = {
    title: loc(() => (winner === -1 ? t().draw : mine === null ? t().game.wins(winner === 0) : mine ? t().game.youWon : t().game.youLost)),
    sub: loc(() => t().game.result(winner, kind)),
  };
  refresh();
  sfx('end');
}

/* ---------- ações da interface ---------- */
export function startGame(fen?: string, analysis = false): Text | null {
  let pos: ChessNS.Position;
  try { pos = Chess.Position.fromFen(fen || Chess.START_FEN); } catch (e) { return loc(() => errorText(e)); }
  cancelEngine(); cancelReview(); coach.cancelPrompt(); dropPuzzle(); dropTrain();
  S.gameId++;
  S.pos = pos; S.startFen = pos.toFen(); S.startTurn = pos.turn; S.startFull = pos.full;
  S.plies = []; S.views = []; S.view = 0; S.over = null; cache = null;
  S.an = []; S.cls = []; S.feed = []; S.card = null; S.retry = null; S.awaiting = false; S.confirm = null;
  S.hint = { level: 0, k: -1 }; S.arrowsExtra = []; S.hintMark = null;
  S.review = idleReview(); S.reviewSide = null; S.momentFilter = 'all';
  S.names = null;
  S.mode = analysis ? 'pvp' : cfg.mode; S.level = +cfg.level; S.tc = analysis ? TCS[0] : TCS[cfg.tc] || TCS[0];
  S.human = cfg.color === 'random' ? (Math.random() < .5 ? 0 : 1) : cfg.color === 'black' ? 1 : 0;
  S.flipped = S.mode === 'ai' && S.human === 1;
  S.clocks = [S.tc.base * 1000, S.tc.base * 1000]; S.lastTick = performance.now();
  S.views.push(makeView(0));
  clearPieces(); resetBoard(); setController(gameController);
  S.result = null; S.tab = 'moves';
  coach.welcome();
  refresh(); sfx('start');
  const st = pos.status();
  if (st.over) { finishFromStatus(st); return null; }
  if (liveEnabled()) focus(0);
  if (S.mode === 'ai' && pos.turn !== S.human) requestEngine();
  return null;
}

/* carrega uma partida de um PGN e já começa a revisão. Devolve a mensagem de erro, ou null */
export function loadPgn(text: string): Text | null {
  let game: PgnGame;
  try { game = parsePgn(text); } catch (e) { return loc(() => errorText(e)); }
  const err = startGame(game.fen, true);
  if (err) return err;
  S.names = game.names;
  for (const m of game.moves) {
    const us = S.pos.turn, to = (m >> 6) & 63;
    const cap = ((m >> 16) & Chess.EP) ? Chess.P | ((us ^ 1) << 3) : S.pos.board[to];
    const san = S.pos.san(m);
    S.pos.make(m);
    S.plies.push({ m, san, color: us, cap }); S.views.push(makeView(m));
  }
  cache = null; S.view = S.plies.length;
  const st = S.pos.status();
  const winner = st.over ? (st.type === 'checkmate' ? st.winner : -1) : game.result === '1-0' ? 0 : game.result === '0-1' ? 1 : -1;
  if (st.over || game.result !== '*') {
    S.over = { winner, kind: st.over ? st.type : 'pgn', result: winner === 0 ? '1-0' : winner === 1 ? '0-1' : '1/2-1/2' };
  }
  S.result = null; S.tab = 'review';
  clearPieces(); refresh();
  startReview();
  return null;
}

/* remove os últimos "count" lances e invalida o que dependia deles */
function popPlies(count: number) {
  for (let i = 0; i < count; i++) { S.pos.unmake(); S.plies.pop(); S.views.pop(); }
  S.an.length = Math.min(S.an.length, S.plies.length + 1);
  S.cls.length = Math.min(S.cls.length, S.plies.length + 1);
  S.feed = S.feed.filter((f) => f.n <= S.plies.length);
  S.view = S.plies.length; cache = null; S.lastTick = performance.now();
  S.hint = { level: 0, k: -1 }; S.arrowsExtra = []; S.hintMark = null;
  if (S.review.state !== 'idle') { cancelReview(); S.review = idleReview(); }
}
export function undo() {
  if (!S.plies.length) return;
  cancelEngine(); coach.cancelPrompt(); S.awaiting = false; S.over = null; S.result = null;
  let count = 0, i = S.plies.length;
  do { count++; i--; } while (i > 0 && S.mode === 'ai' && ((S.startTurn + i) & 1) !== S.human);
  popPlies(count);
  S.card = null;
  resetBoard(); refresh();
  if (liveEnabled()) focus(S.view);
  if (S.mode === 'ai' && S.pos.turn !== S.human) requestEngine();
}
/* "tentar de novo" do treinador: desfaz só o último lance do jogador */
function takeback() {
  const ply = S.plies[S.plies.length - 1];
  if (!ply) return;
  cancelEngine(); S.awaiting = false;
  if (S.tc.base && S.plies.length > 1) S.clocks[ply.color] -= S.tc.inc * 1000;
  popPlies(1);
  resetBoard(); refreshBoard();
  coach.afterTakeback();
  refresh();
  if (liveEnabled()) focus(S.view);
}

/* leva o tabuleiro à posição k (vizinha da atual, ou qualquer uma sem animação) */
function showPosition(k: number, sound: boolean) {
  const fwd = k === S.view + 1;
  if (fwd) { const pl = S.plies[k - 1]; animate(pl.m, pl.color); }
  S.view = k; board.promo = null; clearSelection(true);
  S.arrowsExtra = []; S.hintMark = null;
  refresh();
  if (fwd && sound) sfx(S.plies[k - 1].cap ? 'capture' : 'move');
}

/* saltos no histórico passam por todos os lances intermediários. A duração total é limitada:
   quanto mais lances o salto avança, mais rápido passa cada um */
const JUMP_MS = 700, STEP_MAX = 130;   // duração máxima do salto e de cada lance
const SLIDE_MIN = 70;                  // deslize mais curto que isso vira teleporte
let replayId = 0;

export function nav(k: number) {
  k = Math.max(0, Math.min(S.plies.length, k));
  if (S.retry) return;
  const id = ++replayId;   // um novo salto interrompe o anterior
  const distance = Math.abs(k - S.view);
  if (!distance) { board.anim = 0; return; }
  if (distance === 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    board.anim = 0; showPosition(k, true); focus(k); return;
  }
  const ms = Math.min(STEP_MAX, JUMP_MS / distance), slide = Math.round(Math.max(SLIDE_MIN, ms));
  const gid = S.gameId, total = S.plies.length, start = S.view, dir = Math.sign(k - start);
  const t0 = performance.now();
  let done = 0;
  const tick = () => {
    /* outra coisa mudou o tabuleiro (lance novo, desfazer, outra partida): para aqui */
    if (id !== replayId || gid !== S.gameId || total !== S.plies.length || S.view !== start + done * dir || S.retry) {
      if (id === replayId) board.anim = 0;
      return;
    }
    /* guia-se pelo relógio: se a tela não acompanhar, aplica vários lances no mesmo quadro */
    const due = Math.min(distance, 1 + Math.floor((performance.now() - t0) / ms));
    while (done < due) {
      done++;
      showPosition(start + done * dir, done === distance || (ms >= 90 && done === due));
    }
    if (done < distance) setTimeout(tick, Math.max(0, t0 + done * ms - performance.now()));
    else { focus(k); setTimeout(() => { if (id === replayId) { board.anim = 0; emit(); } }, slide); }
  };
  board.anim = slide;
  tick();
}
export function flipBoard() { flip(); refresh(); }

/* volta dos puzzles para a partida: redesenha e, se for o caso, o computador joga */
export function resumeGame() {
  clearPieces(); resetBoard(); setController(gameController);
  S.lastTick = performance.now();
  refresh();
  if (S.mode === 'ai' && !S.over && !S.awaiting && !S.thinking && S.pos.turn !== S.human) requestEngine();
}

export function resign() {
  S.confirm = null;
  finish(S.mode === 'ai' ? S.human ^ 1 : S.pos.turn ^ 1, 'resign');
}
export function acceptDraw() { S.confirm = null; finish(-1, 'agreement'); }
export function offerDraw() {
  S.confirm = null;
  if (S.over || !isLive()) return;
  if (S.mode === 'pvp') { S.confirm = 'draw'; emit(); return; }
  if (S.thinking) { toast(t().game.waitDraw); return; }
  toast(t().game.drawOffered);
  const gid = S.gameId, n = S.plies.length, eng = S.human ^ 1;
  createWorker().run({ type: 'analyze', startFen: S.startFen, moves: S.plies.map((p) => p.m), depth: 6, timeMs: 400 }).promise.then((res) => {
    if (gid !== S.gameId || S.over || S.plies.length !== n) return;
    const sc = res ? (S.pos.turn === eng ? res.score : -res.score) : 0;
    setTimeout(() => {
      if (S.over) return;
      if (res && (sc <= -60 || (n >= 50 && Math.abs(sc) <= 25))) finish(-1, 'agreement');
      else toast(t().game.drawRefused);
    }, 500);
  });
}
export function rematch() {
  if (S.mode === 'ai') setCfg('color', S.human === 0 ? 'black' : 'white');
  startGame(S.startFen === Chess.START_FEN ? '' : S.startFen);
}
