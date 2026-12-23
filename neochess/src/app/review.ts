/* Revisão profunda da partida (vários workers em paralelo) e modo "tentar de novo". */
import { animate, resetBoard, setController, show, toast } from './board-model';
import { CLS } from './cls';
import { cfg, REVIEW_PRESETS } from './config';
import { createWorker, poolSize, type EngineWorker } from './engine-client';
import { gameController, nav, refresh } from './game';
import { makeClass, positionAt, stopLive } from './live';
import { buildMoments, buildPhases } from './report';
import { sfx } from './sound';
import { idleReview, S } from './state';
import { emit } from './store';
import type { CardAction, CardKind, ClsName, Controller, Moment, View } from './types';

let pool: EngineWorker[] = [], runId = 0;

export function startReview() {
  const n = S.plies.length;
  if (n < 1 || S.review.state === 'running') return;
  cancelReview();
  const preset = REVIEW_PRESETS[cfg.reviewDepth] || REVIEW_PRESETS.fast, gid = S.gameId, id = ++runId;
  stopLive();
  retryExit(true);
  S.review = { state: 'running', done: 0, total: n + 1, summary: null };
  const todo: number[] = [];
  S.an = []; S.cls = [];
  for (let k = 0; k <= n; k++) {
    const term = positionAt(k).status();
    if (term.over) { S.an[k] = { score: term.type === 'checkmate' ? -Chess.MATE : 0, depth: 99, best: 0, pv: [], second: null, final: true, terminal: term.type }; S.review.done++; }
    else todo.push(k);
  }
  const size = Math.max(1, Math.min(poolSize(), todo.length));
  let running = size;
  pool = [];
  const stale = () => id !== runId || gid !== S.gameId;
  function loop(w: EngineWorker) {
    if (stale()) return;
    const k = todo.shift();
    if (k === undefined) { if (--running === 0) finalize(); return; }
    w.run({ type: 'analyze', startFen: S.startFen, moves: S.plies.slice(0, k).map((p) => p.m),
            depth: preset.depth, timeMs: preset.timeMs, second: true, secondTimeMs: preset.secondMs }).promise.then((res) => {
      if (stale()) return;
      if (res) S.an[k] = { score: res.score, depth: res.depth, best: res.best || res.pv?.[0] || 0, pv: res.pv || [], second: res.second || null, final: true };
      S.review.done++; emit();
      loop(w);
    });
  }
  if (!todo.length) { finalize(); return; }
  for (let i = 0; i < size; i++) { const w = createWorker(); pool.push(w); loop(w); }
  refresh();
}
export function cancelReview() {
  runId++;
  pool.forEach((w) => w.cancel()); pool = [];
  if (S.review.state === 'running') { S.review = idleReview(); emit(); }
}

function finalize() {
  const n = S.plies.length, acc: number[][] = [[], []];
  const counts: Partial<Record<ClsName, number>>[] = [{}, {}];
  S.cls = [];
  for (let k = 1; k <= n; k++) {
    const c = makeClass(k);
    if (!c) continue;
    S.cls[k] = c;
    const col = S.plies[k - 1].color;
    acc[col].push(c.accuracy); counts[col][c.cls] = (counts[col][c.cls] || 0) + 1;
  }
  const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const phases = buildPhases();
  S.review = { state: 'done', done: S.review.total, total: S.review.total,
               summary: { acc: [avg(acc[0]), avg(acc[1])], counts, phases, moments: buildMoments(phases) } };
  pool = [];
  S.tab = 'review';
  refresh();
  sfx('good');
}

export function showReviewBest(k: number) {
  const before = S.an[k - 1];
  if (!before || !before.best) return;
  const f = Chess.Explain.moveFacts(positionAt(k - 1), before.best);
  S.arrowsExtra = S.arrowsExtra.length ? [] : [{ from: f.from, to: f.to, kind: 'best' }];
  refresh();
}
/* pula para o próximo/anterior momento (lista já filtrada) */
export function jump(dir: 1 | -1, moments: Moment[]) {
  const list = dir > 0 ? moments.filter((m) => m.k > S.view) : moments.filter((m) => m.k < S.view).reverse();
  if (list.length) nav(list[0].k);
  else toast(dir > 0 ? 'Não há mais momentos adiante.' : 'Não há momentos antes deste lance.');
}

/* ---------- "tentar de novo" ---------- */
const retryCtrl: Controller = {
  board: () => S.retry!.pos.board,
  turn: () => S.retry!.pos.turn,
  legal: () => S.retry!.pos.legalMoves(),
  canPlay: () => !!S.retry && !S.retry.busy && !S.retry.done,
  onMove: (m) => retryMove(m),
};
const viewOf = (pos: ChessNS.Position, m: number): View => ({
  board: new Int8Array(pos.board), from: m ? m & 63 : -1, to: m ? (m >> 6) & 63 : -1, check: pos.inCheck() ? pos.king[pos.turn] : -1,
});
export function drawRetry() {
  const r = S.retry; if (!r) return;
  show({ ...r.view, badge: null, arrows: r.arrows, marks: [] });
  emit();
}
const RETRY_FACES: Record<string, string> = { 'Tentar de novo': '💪', 'Analisando…': '🧐', 'Muito bem!': '🥳', 'Ainda não': '😅', 'Solução': '💡' };
function setRetryCard(title: string, text: string, actions: CardAction[], kind: CardKind = 'info') {
  S.card = { kind, face: RETRY_FACES[title], title, text, actions };
  emit();
}
const BACK: CardAction = { act: () => retryExit(), label: 'Voltar à revisão', primary: true };
const RETRY_ACTIONS: CardAction[] = [{ act: showSolution, label: 'Mostrar solução' }, { act: () => retryExit(), label: 'Sair' }];

export function retry(n: number) {
  const before = S.an[n - 1], c = S.cls[n];
  if (!before || !c) return;
  retryExit(true);
  const p0 = positionAt(n - 1);
  S.retry = { n, pos: p0, base: p0.toFen(), bestMove: before.best, bestScore: before.score, depth: Math.max(6, Math.min(10, before.depth - 1)),
              busy: false, done: false, view: viewOf(p0, 0), arrows: [], w: createWorker() };
  S.arrowsExtra = []; S.hintMark = null;
  resetBoard(); setController(retryCtrl); drawRetry();
  setRetryCard('Tentar de novo', 'Você jogou ' + S.plies[n - 1].san + ' (' + CLS[c.cls].label.toLowerCase() + '). Encontre um lance melhor.', RETRY_ACTIONS);
  refresh();
}
function retryMove(m: number) {
  const r = S.retry; if (!r || r.busy) return;
  r.busy = true;
  const us = r.pos.turn, san = r.pos.san(m);
  animate(m, us); r.pos.make(m); r.view = viewOf(r.pos, m); r.arrows = []; drawRetry();
  sfx('move');
  if (m === r.bestMove) { retryDone(san, 'É o melhor lance da posição.'); return; }
  setRetryCard('Analisando…', 'Conferindo ' + san + '…', []);
  const moves = S.plies.slice(0, r.n - 1).map((p) => p.m).concat([m]);
  r.w.run({ type: 'analyze', startFen: S.startFen, moves, depth: r.depth, timeMs: 1600 }).promise.then((res) => {
    if (S.retry !== r) return;
    const J = Chess.Judge;
    const loss = res ? Math.max(0, (J.winPct(r.bestScore) - J.winPct(-res.score)) / 100) : 1;
    if (res && loss <= 0.05) retryDone(san, 'Não é o primeiro da lista do motor, mas também funciona bem.');
    else retryFail(san, res);
  });
}
function retryDone(san: string, why: string) {
  const r = S.retry!; r.done = true; r.busy = false; sfx('good');
  setRetryCard('Muito bem!', san + ' resolve o problema. ' + why, [BACK], 'verdict');
}
function retryFail(san: string, res: ChessNS.Result | null) {
  const r = S.retry!; sfx('bad');
  setRetryCard('Ainda não', san + ' não resolve' + (res && res.score > Chess.MATE - 200 ? ': permite mate.' : '.') + ' Voltando a posição, tente outro lance.', RETRY_ACTIONS, 'mistake');
  setTimeout(() => {
    if (S.retry !== r) return;
    r.pos = Chess.Position.fromFen(r.base); r.view = viewOf(r.pos, 0); r.busy = false;
    resetBoard(); drawRetry();
  }, 1100);
}
export function retryExit(silent?: boolean) {
  const r = S.retry; if (!r) return;
  r.w.cancel(); S.retry = null; S.card = null;
  resetBoard(); setController(gameController);
  if (!silent) refresh();
}
function showSolution() {
  const r = S.retry; if (!r) return;
  const f = Chess.Explain.moveFacts(Chess.Position.fromFen(r.base), r.bestMove);
  r.arrows = [{ from: f.from, to: f.to, kind: 'best' }]; drawRetry();
  setRetryCard('Solução', 'O melhor lance era ' + f.san + '.', [BACK]);
}
