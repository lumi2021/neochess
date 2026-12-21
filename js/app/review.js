/* Revisão profunda da partida (analisa todas as posições com vários workers em paralelo),
   resumo com precisão e contagem por classificação, gráfico de avaliação e modo "tentar de novo". */
(function () {
'use strict';
var App = window.App, S = App.S, cfg = App.cfg, Live = App.live, J = Chess.Judge, E = Chess.Explain;
var Review = App.review = {};
var pool = [], runId = 0, retryView = null;

/* ---------- análise de toda a partida ---------- */
Review.start = function () {
  var n = S.plies.length;
  if (n < 1 || S.review.state === 'running') return;
  Review.cancel();
  var preset = App.REVIEW_PRESETS[cfg.reviewDepth] || App.REVIEW_PRESETS.fast, gid = S.gameId, id = ++runId;
  Live.stop();
  Review.retryExit(true);
  S.review = { state: 'running', done: 0, total: n + 1, summary: null };
  var todo = [], k, term, pos;
  S.an = []; S.cls = [];
  for (k = 0; k <= n; k++) {
    pos = Live.positionAt(k); term = pos.status();
    if (term.over) { S.an[k] = { score: term.type === 'checkmate' ? -Chess.MATE : 0, depth: 99, best: 0, pv: [], second: null, final: true, terminal: term.type }; S.review.done++; }
    else todo.push(k);
  }
  var size = Math.max(1, Math.min(App.engine.poolSize(), todo.length)), alive = size;
  pool = [];
  function stale() { return id !== runId || gid !== S.gameId; }
  function finish() { if (stale()) return; if (--alive === 0) finalize(); }
  function loop(w) {
    if (stale()) return;
    var kk = todo.shift();
    if (kk === undefined) { finish(); return; }
    var h = w.run({ type: 'analyze', startFen: S.startFen, moves: S.plies.slice(0, kk).map(function (p) { return p.m; }),
                    depth: preset.depth, timeMs: preset.timeMs, second: true, secondTimeMs: preset.secondMs }, null);
    h.promise.then(function (res) {
      if (stale()) return;
      if (res) S.an[kk] = { score: res.score, depth: res.depth, best: res.best || (res.pv && res.pv[0]) || 0, pv: res.pv || [], second: res.second || null, final: true };
      S.review.done++; App.ui.renderReview();
      loop(w);
    });
  }
  if (!todo.length) { finalize(); return; }
  for (var i = 0; i < size; i++) { var w = App.engine.create(); pool.push(w); loop(w); }
  App.ui.refresh();
};
Review.cancel = function () {
  runId++;
  pool.forEach(function (w) { w.cancel(); }); pool = [];
  if (S.review.state === 'running') { S.review = { state: 'idle', done: 0, total: 0, summary: null }; App.ui.renderReview(); }
};

function finalize() {
  var n = S.plies.length, k, acc = [[], []], counts = [{}, {}];
  S.cls = [];
  for (k = 1; k <= n; k++) {
    var c = Live.makeClass(k);
    if (!c) continue;
    S.cls[k] = c;
    var col = S.plies[k - 1].color;
    acc[col].push(c.accuracy); counts[col][c.cls] = (counts[col][c.cls] || 0) + 1;
  }
  var avg = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; };
  S.review = { state: 'done', done: S.review.total, total: S.review.total, summary: { acc: [avg(acc[0]), avg(acc[1])], counts: counts, moves: [acc[0].length, acc[1].length] } };
  pool = [];
  App.ui.refresh(); App.ui.setTab('review');
  App.sfx('good');
}

/* ---------- gráfico e textos ---------- */
function winAt(k) { var s = Live.whiteScore(k); return s === null ? null : J.winPct(s); }
Review.graph = function () {
  var N = S.plies.length, W = 300, H = 84, pts = [], k, w;
  if (N < 1) return '';
  for (k = 0; k <= N; k++) { w = winAt(k); pts.push([k / N * W, H - (w === null ? 50 : w) / 100 * H]); }
  var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
  var area = line + ' L' + W + ' ' + H + ' L0 ' + H + 'Z';
  var dots = '';
  for (k = 1; k <= N; k++) {
    var c = S.cls[k];
    if (c && (c.cls === 'blunder' || c.cls === 'mistake' || c.cls === 'miss' || c.cls === 'brilliant' || c.cls === 'great')) {
      dots += '<circle cx="' + pts[k][0].toFixed(1) + '" cy="' + pts[k][1].toFixed(1) + '" r="2.6" fill="' + App.CLS[c.cls].color + '"/>';
    }
  }
  var cx = (S.view / N * W).toFixed(1);
  return '<svg id="graph" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Gráfico da avaliação ao longo da partida">' +
    '<rect class="g-bg" width="' + W + '" height="' + H + '"/><path class="g-area" d="' + area + '"/>' +
    '<line class="g-mid" x1="0" x2="' + W + '" y1="' + (H / 2) + '" y2="' + (H / 2) + '"/><path class="g-line" d="' + line + '"/>' + dots +
    '<line class="g-cur" x1="' + cx + '" x2="' + cx + '" y1="0" y2="' + H + '"/></svg>';
};
Review.graphClick = function (clientX, el) {
  var r = el.getBoundingClientRect(), N = S.plies.length;
  App.game.nav(Math.round(Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * N));
};

function subjectFor(ply) {
  if (S.mode === 'ai') return ply.color === S.human ? null : 'O computador';
  return ply.color === 0 ? 'As brancas' : 'As pretas';
}
/* o texto do treinador fala "você"; para o outro lado troca pelo sujeito certo */
function neutral(text, subject) {
  if (!subject) return text;
  return text.replace(/\bVocê\b/g, subject).replace(/\bvocê\b/g, subject.toLowerCase())
             .replace(/^Sua /, 'A ').replace(/^Seu /, 'O ').replace(/\. Sua /g, '. A ').replace(/\. Seu /g, '. O ');
}
/* cartão de detalhe do lance k exibido na revisão */
Review.detailHtml = function (k) {
  var c = S.cls[k], ply = S.plies[k - 1];
  if (!c || !ply) return '<p class="note">Selecione um lance na lista, ou clique no gráfico, para ver a análise dele.</p>';
  var v = App.coachText.verdict(k), meta = App.CLS[c.cls], before = S.an[k - 1];
  var best = before && before.best ? Live.positionAt(k - 1).san(before.best) : '';
  var bad = App.BAD_RANK[c.cls] >= 1, mine = S.mode === 'pvp' || ply.color === S.human;
  var html = '<div class="rv-head">' + App.badge(c.cls) + '<b>' + ply.san + '</b><span>' + meta.label + '</span></div>' +
    '<p class="rv-text">' + neutral(v.text, subjectFor(ply)) + '</p>' +
    '<div class="rv-eval">' + J.fmt(Live.whiteScore(k - 1)) + ' <span>→</span> ' + J.fmt(Live.whiteScore(k)) + '</div><div class="rv-actions">';
  if (best && c.cls !== 'best' && c.cls !== 'brilliant' && c.cls !== 'great') html += '<button class="btn sm" data-act="review-best">' + App.ic('target') + 'Melhor: ' + best + '</button>';
  if (bad && mine) html += '<button class="btn sm primary-lite" data-act="review-retry">' + App.ic('retry') + 'Tentar de novo</button>';
  html += '</div>';
  return html;
};
Review.showBest = function (k) {
  var before = S.an[k - 1];
  if (!before || !before.best) return;
  var f = E.moveFacts(Live.positionAt(k - 1), before.best);
  S.arrowsExtra = S.arrowsExtra.length ? [] : [{ from: f.from, to: f.to, kind: 'best' }];
  App.game.refreshBoard();
};
/* pula para o próximo/anterior lance ruim (do jogador, ou de qualquer lado em dois jogadores) */
Review.jump = function (dir) {
  var N = S.plies.length, k = S.view + dir;
  while (k >= 1 && k <= N) {
    var c = S.cls[k], ply = S.plies[k - 1];
    if (c && (App.BAD_RANK[c.cls] || 0) >= 2 && (S.mode === 'pvp' || ply.color === S.human)) { App.game.nav(k); return; }
    k += dir;
  }
  App.board.toast(dir > 0 ? 'Não há mais erros adiante.' : 'Não há erros antes deste lance.');
};

/* ---------- "tentar de novo" ---------- */
var retryCtrl = {
  board: function () { return S.retry.pos.board; },
  turn: function () { return S.retry.pos.turn; },
  legal: function () { return S.retry.pos.legalMoves(); },
  canPlay: function () { return !!S.retry && !S.retry.busy && !S.retry.done; },
  onMove: function (m) { retryMove(m); }
};
function viewOf(pos, m) {
  return { board: new Int8Array(pos.board), from: m ? (m & 63) : -1, to: m ? ((m >> 6) & 63) : -1, check: pos.inCheck() ? pos.king[pos.turn] : -1 };
}
Review.drawRetry = function () {
  var r = S.retry; if (!r) return;
  var v = r.view;
  App.board.show({ board: v.board, from: v.from, to: v.to, check: v.check, badge: null, arrows: r.arrows || [], marks: [] });
};
var RETRY_FACES = { 'Tentar de novo': '💪', 'Analisando…': '🧐', 'Muito bem!': '🥳', 'Ainda não': '😅', 'Solução': '💡' };
function setRetryCard(title, text, actions, kind) { S.card = { kind: kind || 'info', face: RETRY_FACES[title], title: title, text: text, actions: actions }; App.ui.renderCoach(); }
var RETRY_ACTIONS = [{ act: 'retry-solution', label: 'Mostrar solução' }, { act: 'retry-exit', label: 'Sair' }];

Review.retry = function (n) {
  var before = S.an[n - 1], c = S.cls[n];
  if (!before || !c) return;
  Review.retryExit(true);
  var p0 = Live.positionAt(n - 1);
  S.retry = { n: n, pos: p0, base: p0.toFen(), bestMove: before.best, bestScore: before.score, depth: Math.max(6, Math.min(10, before.depth - 1)),
              busy: false, done: false, view: viewOf(p0, 0), arrows: [], w: App.engine.create(), tries: 0 };
  S.arrowsExtra = []; S.hintMark = null;
  App.board.reset(); App.board.setController(retryCtrl); Review.drawRetry();
  setRetryCard('Tentar de novo', 'Você jogou ' + S.plies[n - 1].san + ' (' + App.CLS[c.cls].label.toLowerCase() + '). Encontre um lance melhor.', RETRY_ACTIONS);
  App.ui.refresh();
};
function retryMove(m) {
  var r = S.retry; if (!r || r.busy) return;
  r.busy = true; r.tries++;
  var us = r.pos.turn, san = r.pos.san(m);
  App.board.animate(m, us); r.pos.make(m); r.view = viewOf(r.pos, m); r.arrows = []; Review.drawRetry();
  App.sfx('move');
  if (m === r.bestMove) { retryDone(san, 'É o melhor lance da posição.'); return; }
  setRetryCard('Analisando…', 'Conferindo ' + san + '…', []);
  var moves = S.plies.slice(0, r.n - 1).map(function (p) { return p.m; }).concat([m]);
  r.w.run({ type: 'analyze', startFen: S.startFen, moves: moves, depth: r.depth, timeMs: 1600 }).promise.then(function (res) {
    if (S.retry !== r) return;
    var loss = res ? Math.max(0, (J.winPct(r.bestScore) - J.winPct(-res.score)) / 100) : 1;
    if (res && loss <= 0.05) retryDone(san, 'Não é o primeiro da lista do motor, mas também funciona bem.');
    else retryFail(san, res, loss);
  });
}
function retryDone(san, why) {
  var r = S.retry; r.done = true; r.busy = false; App.sfx('good');
  setRetryCard('Muito bem!', san + ' resolve o problema. ' + why, [{ act: 'retry-exit', label: 'Voltar à revisão', primary: true }], 'verdict');
}
function retryFail(san, res, loss) {
  var r = S.retry; App.sfx('bad');
  setRetryCard('Ainda não', san + ' não resolve' + (res && res.score > Chess.MATE - 200 ? ': permite mate.' : '.') + ' Voltando a posição, tente outro lance.', RETRY_ACTIONS, 'mistake');
  setTimeout(function () {
    if (S.retry !== r) return;
    r.pos = Chess.Position.fromFen(r.base); r.view = viewOf(r.pos, 0); r.busy = false;
    App.board.reset(); Review.drawRetry();
  }, 1100);
}
Review.retryExit = function (silent) {
  var r = S.retry; if (!r) return;
  r.w.cancel(); S.retry = null; S.card = null;
  App.board.reset(); App.board.setController(App.game.ctrl);
  if (!silent) { App.game.refreshBoard(); App.ui.refresh(); }
};

Review.act = function (act) {
  if (act === 'review-start') Review.start();
  else if (act === 'review-cancel') Review.cancel();
  else if (act === 'review-best') Review.showBest(S.view);
  else if (act === 'review-retry') Review.retry(S.view);
  else if (act === 'review-next') Review.jump(1);
  else if (act === 'review-prev') Review.jump(-1);
  else if (act === 'retry-exit') Review.retryExit();
  else if (act === 'retry-solution') {
    var r = S.retry; if (!r) return;
    var f = E.moveFacts(Chess.Position.fromFen(r.base), r.bestMove);
    r.arrows = [{ from: f.from, to: f.to, kind: 'best' }]; Review.drawRetry();
    setRetryCard('Solução', 'O melhor lance era ' + f.san + '.', [{ act: 'retry-exit', label: 'Voltar à revisão', primary: true }]);
  } else if (act.indexOf('review-preset:') === 0) { cfg.reviewDepth = act.split(':')[1]; App.saveCfg('reviewDepth'); App.ui.renderReview(); }
};
})();
