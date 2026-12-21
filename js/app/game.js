/* Fluxo da partida: lances, computador, relógio, fim de jogo, desfazer, navegação e novas partidas.
   Aqui também se decide quando o treinador "segura" a resposta do computador para julgar o seu lance. */
(function () {
'use strict';
var App = window.App, S = App.S, cfg = App.cfg;
var Pos = Chess.Position, START = Chess.START_FEN, P = Chess.P, K = Chess.K;
var Game = App.game = {};
var cache = null, playW = null;

/* ---------- utilidades ---------- */
function legalMoves() {
  var key = S.pos.sp + ':' + S.pos.key();
  if (!cache || cache.key !== key) cache = { key: key, moves: S.pos.legalMoves() };
  return cache.moves;
}
function isLive() { return S.view === S.plies.length; }
function canPlay() {
  return !S.over && isLive() && !S.retry && !S.awaiting && (S.mode === 'pvp' || S.pos.turn === S.human);
}
function makeView(m) {
  return { board: new Int8Array(S.pos.board), from: m ? (m & 63) : -1, to: m ? ((m >> 6) & 63) : -1, check: S.pos.inCheck() ? S.pos.king[S.pos.turn] : -1 };
}
Game.isLive = isLive;
Game.ctrl = { board: function () { return S.pos.board; }, turn: function () { return S.pos.turn; }, legal: legalMoves, canPlay: canPlay, onMove: function (m) { commitMove(m, false); } };

/* desenha a posição exibida: peças, último lance, selo da classificação, setas do treinador */
Game.refreshBoard = function () {
  if (S.retry) { App.review.drawRetry(); return; }
  var v = S.views[S.view]; if (!v) return;
  var c = S.cls[S.view], badge = null;
  if (S.view > 0 && c && c.cls !== 'forced' && Live.enabled()) badge = { sq: v.to, cls: c.cls };
  App.board.show({ board: v.board, from: v.from, to: v.to, check: v.check, badge: badge, arrows: App.coach.arrows(), marks: App.coach.marks() });
};
var Live = App.live;

/* ---------- lances ---------- */
function commitMove(m, byEngine) {
  var pos = S.pos, us = pos.turn, to = (m >> 6) & 63, fl = m >> 16;
  var cap = (fl & Chess.EP) ? (P | ((us ^ 1) << 3)) : pos.board[to];
  var san = pos.san(m);
  App.board.animate(m, us);
  pos.make(m); cache = null;
  var ply = { m: m, san: san, color: us, cap: cap };
  S.plies.push(ply); S.views.push(makeView(m));
  S.view = S.plies.length; S.hint = { level: 0, k: -1 }; S.arrowsExtra = []; S.hintMark = null;
  if (S.tc.base && S.plies.length > 1) S.clocks[us] += S.tc.inc * 1000;
  S.lastTick = performance.now();
  var n = S.plies.length, st = pos.status();
  App.sfx(st.over ? 'end' : pos.inCheck() ? 'check' : (fl & Chess.CASTLE) ? 'castle' : cap ? 'capture' : 'move');
  if (st.over) finishFromStatus(st); else App.ui.refresh();
  afterMove(n, !byEngine, ply);
}

/* depois de cada lance: julgamento (análise ao vivo), treinador e vez do computador */
async function afterMove(n, byHuman, ply) {
  var gid = S.gameId, pj = null;
  if (Live.enabled()) { pj = Live.judge(n); Live.focus(n); }
  var aiTurn = !S.over && S.mode === 'ai' && S.pos.turn !== S.human;
  var gating = aiTurn && byHuman && cfg.coach && !!pj;
  var stale = function () { return gid !== S.gameId || S.plies[n - 1] !== ply; };
  var vp = pj ? pj.then(function (cls) { return stale() ? 'stale' : App.coach.onVerdict(n, cls, gating); }) : Promise.resolve('continue');
  if (gating) {
    S.awaiting = true; App.ui.refresh();
    var d = await vp;
    if (d === 'stale' || stale()) return;
    S.awaiting = false; S.lastTick = performance.now();
    if (d === 'retry') { Game.takeback(); return; }
    requestEngine();
  } else if (aiTurn) requestEngine();
  else if (!S.over && S.mode === 'ai') vp.then(function () { App.ui.refresh(); });
}

/* ---------- computador ---------- */
function requestEngine() {
  var id = ++S.searchId, t0 = performance.now(), gid = S.gameId;
  S.thinking = true; App.ui.renderPlayers(); App.ui.renderStatus();
  if (!playW) playW = App.engine.create();
  var h = playW.run({ type: 'play', startFen: S.startFen, moves: S.plies.map(function (p) { return p.m; }), level: S.level });
  h.promise.then(function (res) {
    if (id !== S.searchId || gid !== S.gameId) return;
    setTimeout(function () {
      if (id !== S.searchId || gid !== S.gameId || S.over) return;
      S.thinking = false;
      var legal = S.pos.legalMoves(), m = res && res.move;
      if (!m || legal.indexOf(m) < 0) m = legal[0];
      if (m) commitMove(m, true);
    }, Math.max(0, 480 - (performance.now() - t0)));
  });
}
function cancelEngine() {
  S.searchId++; S.thinking = false;
  if (playW) playW.cancel();
  Live.stop();
}

/* ---------- relógio ---------- */
function fmtClock(ms) {
  if (ms <= 0) return '0:00.0';
  if (ms < 20000) { var s = Math.floor(ms / 1000), t = Math.floor((ms % 1000) / 100); return '0:' + (s < 10 ? '0' : '') + s + '.' + t; }
  var sec = Math.ceil(ms / 1000), m = Math.floor(sec / 60); sec -= m * 60;
  return m + ':' + (sec < 10 ? '0' : '') + sec;
}
Game.fmtClock = fmtClock;
setInterval(function () {
  var now = performance.now();
  if (S.tc.base && !S.over && S.plies.length >= 1 && S.pos && !S.awaiting && !S.retry) {
    var side = S.pos.turn; S.clocks[side] -= now - S.lastTick; S.lastTick = now;
    if (S.clocks[side] <= 0) { S.clocks[side] = 0; App.ui.renderClocks(); timeout(side); return; }
  } else S.lastTick = now;
  if (S.tc.base) App.ui.renderClocks();
}, 100);
function onlyKing(color) {
  var b = S.pos.board;
  for (var s = 0; s < 64; s++) if (b[s] && (b[s] >> 3) === color && (b[s] & 7) !== K) return false;
  return true;
}
function timeout(side) {
  if (S.over) return;
  if (onlyKing(side ^ 1)) finish(-1, 'timeinsuf'); else finish(side ^ 1, 'timeout');
}

/* ---------- fim de jogo ---------- */
App.REASON = {
  checkmate: 'por xeque-mate', timeout: 'por tempo esgotado', resign: 'por desistência', stalemate: 'por afogamento',
  insufficient: 'por material insuficiente', fifty: 'pela regra dos 50 lances', threefold: 'por tripla repetição',
  agreement: 'por acordo', timeinsuf: 'tempo esgotado, mas o adversário não tem material para dar mate'
};
function finishFromStatus(st) { finish(st.type === 'checkmate' ? st.winner : -1, st.type); }
function finish(winner, kind) {
  if (S.over) return;
  S.searchId++; S.thinking = false; if (playW) playW.cancel();
  S.over = { winner: winner, kind: kind, result: winner === 0 ? '1-0' : winner === 1 ? '0-1' : '1/2-1/2' };
  S.awaiting = false; App.coach.cancelPrompt(); App.board.clearSelection(true); App.board.cancelPromo();
  if (S.plies.length) Live.focus(S.plies.length);
  var title;
  if (winner === -1) title = 'Empate';
  else if (S.mode === 'ai') title = winner === S.human ? 'Você venceu!' : 'Você perdeu';
  else title = winner === 0 ? 'Brancas vencem' : 'Pretas vencem';
  var sub = winner === -1 ? (kind === 'timeinsuf' ? 'Empate: ' : 'Empate ') + App.REASON[kind] : (winner === 0 ? 'Brancas' : 'Pretas') + ' venceram ' + App.REASON[kind];
  App.ui.showResult(title, sub);
  App.ui.refresh();
  App.sfx('end');
}
Game.finish = finish;

/* ---------- nova partida, desfazer, navegar ---------- */
Game.start = function (fen) {
  var pos;
  try { pos = Pos.fromFen(fen || START); } catch (e) { return e.message; }
  cancelEngine(); App.review.cancel(); App.coach.cancelPrompt();
  S.gameId++;
  S.pos = pos; S.startFen = pos.toFen(); S.startTurn = pos.turn; S.startFull = pos.full;
  S.plies = []; S.views = []; S.view = 0; S.over = null; S.cache = null; cache = null;
  S.an = []; S.cls = []; S.feed = []; S.card = null; S.retry = null; S.awaiting = false;
  S.hint = { level: 0, k: -1 }; S.arrowsExtra = []; S.hintMark = null;
  S.review = { state: 'idle', done: 0, total: 0, summary: null };
  S.mode = cfg.mode; S.level = +cfg.level; S.tc = App.TCS[cfg.tc] || App.TCS[0];
  S.human = cfg.color === 'random' ? (Math.random() < .5 ? 0 : 1) : cfg.color === 'black' ? 1 : 0;
  S.flipped = S.mode === 'ai' && S.human === 1;
  S.clocks = [S.tc.base * 1000, S.tc.base * 1000]; S.lastTick = performance.now();
  S.views.push(makeView(0));
  App.board.reset(); App.board.setController(Game.ctrl); App.board.layout();
  App.ui.hideResult(); App.ui.setTab('moves');
  App.coach.welcome();
  Game.refreshBoard(); App.ui.refresh(); App.sfx('start');
  var st = pos.status();
  if (st.over) { finishFromStatus(st); return ''; }
  if (Live.enabled()) Live.focus(0);
  if (S.mode === 'ai' && pos.turn !== S.human) requestEngine();
  return '';
};

/* remove os últimos "count" lances e invalida o que dependia deles */
function popPlies(count) {
  for (var i = 0; i < count; i++) { S.pos.unmake(); S.plies.pop(); S.views.pop(); }
  S.an.length = Math.min(S.an.length, S.plies.length + 1);
  S.cls.length = Math.min(S.cls.length, S.plies.length + 1);
  S.feed = S.feed.filter(function (f) { return f.n <= S.plies.length; });
  S.view = S.plies.length; cache = null; S.lastTick = performance.now();
  S.hint = { level: 0, k: -1 }; S.arrowsExtra = []; S.hintMark = null;
  if (S.review.state !== 'idle') { App.review.cancel(); S.review = { state: 'idle', done: 0, total: 0, summary: null }; }
}
Game.undo = function () {
  if (!S.plies.length) return;
  cancelEngine(); App.coach.cancelPrompt(); S.awaiting = false; S.over = null; App.ui.hideResult();
  var count = 0, i = S.plies.length;
  do { count++; i--; } while (i > 0 && S.mode === 'ai' && ((S.startTurn + i) & 1) !== S.human);
  popPlies(count);
  S.card = null;
  App.board.reset(); Game.refreshBoard(); App.ui.refresh();
  if (Live.enabled()) Live.focus(S.view);
  if (S.mode === 'ai' && S.pos.turn !== S.human) requestEngine();
};
/* o treinador pediu "tentar de novo": desfaz só o último lance do jogador */
Game.takeback = function () {
  var ply = S.plies[S.plies.length - 1];
  if (!ply) return;
  cancelEngine(); S.awaiting = false;
  if (S.tc.base && S.plies.length > 1) S.clocks[ply.color] -= S.tc.inc * 1000;
  popPlies(1);
  App.board.reset(); Game.refreshBoard();
  App.coach.afterTakeback();
  App.ui.refresh();
  if (Live.enabled()) Live.focus(S.view);
};

Game.nav = function (k) {
  k = Math.max(0, Math.min(S.plies.length, k));
  if (k === S.view || S.retry) return;
  var fwd = k === S.view + 1;
  if (fwd) { var pl = S.plies[k - 1]; App.board.animate(pl.m, pl.color); }
  S.view = k; App.board.clearSelection(true); App.board.cancelPromo();
  S.arrowsExtra = []; S.hintMark = null;
  Game.refreshBoard(); App.ui.refresh();
  if (fwd) App.sfx(S.plies[k - 1].cap ? 'capture' : 'move');
  Live.focus(k);
};
Game.flip = function () { App.board.flip(); App.ui.refresh(); };

Game.offerDraw = function () {
  if (S.over || !isLive()) return;
  if (S.mode === 'pvp') { S.confirm = 'draw'; App.ui.renderControls(); return; }
  if (S.thinking) { App.board.toast('Aguarde o computador jogar para propor o empate.'); return; }
  App.board.toast('Empate proposto…');
  var gid = S.gameId, n = S.plies.length, eng = S.human ^ 1;
  var w = App.engine.create();
  w.run({ type: 'analyze', startFen: S.startFen, moves: S.plies.map(function (p) { return p.m; }), depth: 6, timeMs: 400 }).promise.then(function (res) {
    if (gid !== S.gameId || S.over || S.plies.length !== n) return;
    var sc = res ? (S.pos.turn === eng ? res.score : -res.score) : 0;
    setTimeout(function () {
      if (S.over) return;
      if (res && (sc <= -60 || (n >= 50 && Math.abs(sc) <= 25))) finish(-1, 'agreement');
      else App.board.toast('O computador recusou o empate.');
    }, 500);
  });
};
})();
