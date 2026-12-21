/* Análise em tempo real e julgamento de lances.
   - focusW: fica aprofundando a posição que está na tela (barra de avaliação, linhas do motor, dica).
   - judgeW: julga cada lance jogado (fila): analisa a posição de antes, se preciso, e a de depois,
     e então chama Chess.Judge.classify. O resultado vai para S.cls[n] e o treinador é avisado.
   S.an[k] guarda a análise da posição após k lances: { score (de quem joga), depth, best, pv, second, final }. */
(function () {
'use strict';
var App = window.App, S = App.S, cfg = App.cfg;
var Pos = Chess.Position, J = Chess.Judge, E = Chess.Explain, START = Chess.START_FEN;
var judgeW = null, focusW = null, jq = Promise.resolve(), frame = 0;

var Live = App.live = {};

Live.enabled = function () { return cfg.live || (cfg.coach && S.mode === 'ai'); };

function workers() {
  if (!judgeW) { judgeW = App.engine.create(); focusW = App.engine.create(); }
}

/* ---------- posições ---------- */
Live.positionAt = function (k) {
  var p = Pos.fromFen(S.startFen), i;
  for (i = 0; i < k && i < S.plies.length; i++) p.make(S.plies[i].m);
  return p;
};
/* quem joga na posição após k lances */
Live.sideAt = function (k) { return (S.startTurn + k) & 1; };
/* avaliação do ponto de vista das brancas (cp ou mate codificado) */
Live.whiteScore = function (k) {
  var e = S.an[k];
  if (!e) return null;
  return Live.sideAt(k) === 0 ? e.score : -e.score;
};
function terminalEntry(pos) {
  var st = pos.status();
  if (!st.over) return null;
  return { score: st.type === 'checkmate' ? -Chess.MATE : 0, depth: 99, best: 0, pv: [], second: null, final: true, terminal: st.type };
}

/* ---------- execução de buscas ---------- */
function store(k, d, final) {
  var old = S.an[k];
  if (old && old.depth > d.depth) {
    if (d.second && !old.second) old.second = d.second;
    return;
  }
  S.an[k] = {
    score: d.score, depth: d.depth, best: (d.pv && d.pv[0]) || d.best || 0, pv: d.pv || [],
    second: d.second || (old && old.depth === d.depth ? old.second : null) || null, final: !!final || (old && old.depth === d.depth && old.final) || false
  };
}
function schedule() {
  if (frame) return;
  frame = requestAnimationFrame(function () { frame = 0; if (App.ui) App.ui.renderLive(); });
}
function taskFor(k, o) {
  return { type: 'analyze', startFen: S.startFen, moves: S.plies.slice(0, k).map(function (p) { return p.m; }),
           depth: o.depth, timeMs: o.timeMs, second: !!o.second, secondTimeMs: o.secondMs || 800 };
}
/* roda uma análise da posição k em um worker; atualiza S.an[k] conforme chega */
function runJob(worker, k, o, onInfo) {
  var gid = S.gameId, h = worker.run(taskFor(k, o), function (d) {
    if (gid !== S.gameId) return;
    store(k, d, false); if (onInfo) onInfo(d); schedule();
  });
  h.promise.then(function (res) {
    if (res && gid === S.gameId && S.plies.length >= k) { store(k, res, true); schedule(); }
  });
  return h;
}

/* continua aprofundando a posição k (a que está na tela) */
Live.focus = function (k) {
  if (!Live.enabled() || S.review.state === 'running') return;
  workers();
  var e = S.an[k];
  if (e && e.final && (e.depth >= 12 || e.terminal)) { schedule(); return; }
  focusW.cancel();
  var term = terminalEntry(Live.positionAt(k));
  if (term) { S.an[k] = term; schedule(); return; }
  runJob(focusW, k, { depth: 18, timeMs: 4000, second: true, secondMs: 1200 }, null);
};
Live.stop = function () { if (focusW) focusW.cancel(); if (judgeW) judgeW.cancel(); };
Live.stopFocus = function () { if (focusW) focusW.cancel(); };

/* ---------- julgamento ---------- */
function valid(n, ply, gid) { return gid === S.gameId && S.plies[n - 1] === ply; }

/* classifica o lance n usando as análises de antes (n-1) e depois (n) */
Live.makeClass = function (n) {
  var before = S.an[n - 1], after = S.an[n], ply = S.plies[n - 1];
  if (!before || !after || !ply) return null;
  var pos0 = Live.positionAt(n - 1), prevPly = n >= 2 ? S.plies[n - 2] : null, prev = S.cls[n - 1];
  var sans = S.plies.slice(0, n).map(function (p) { return p.san; });
  var isRecapture = !!(prevPly && prevPly.cap && ((prevPly.m >> 6) & 63) === ((ply.m >> 6) & 63) && ((ply.m >> 16) & Chess.CAP));
  var sac = E.sacrifice(pos0, ply.m);
  var r = J.classify({
    beforeScore: before.score, afterScore: -after.score, playedMove: ply.m, bestMove: before.best,
    legalCount: pos0.legalMoves().length, inBook: S.startFen === START && Chess.Book.isBook(sans),
    secondScore: (before.second && before.best === ply.m) ? before.second.score : null,
    sacrifice: sac, prevOppLoss: prev ? prev.loss : 0, isRecapture: isRecapture
  });
  r.n = n; r.best = before.best; r.sacrifice = sac;
  return r;
};

/* garante análises de antes/depois e devolve a classificação do lance n (fila, nunca perde nenhum) */
Live.judge = function (n) {
  if (!Live.enabled()) return Promise.resolve(null);
  var ply = S.plies[n - 1], gid = S.gameId;
  var p = jq.then(function () { return judgeNow(n, ply, gid); });
  jq = p.catch(function () {});
  return p;
};
async function judgeNow(n, ply, gid) {
  if (!valid(n, ply, gid)) return null;
  workers();
  var before = S.an[n - 1], h;
  if (!before || before.depth < 8) {
    h = runJob(judgeW, n - 1, { depth: 10, timeMs: 1500 }, null);
    await h.promise;
    if (!valid(n, ply, gid)) return null;
    before = S.an[n - 1];
    if (!before) return null;
  }
  var pos = Live.positionAt(n), term = terminalEntry(pos), after = S.an[n];
  if (term) { S.an[n] = term; after = term; }
  else {
    var req = Math.max(7, Math.min(11, before.depth - 1));
    if (!after || after.depth < req) {
      h = runJob(judgeW, n, { depth: req, timeMs: 2000 }, null);
      await h.promise;
      if (!valid(n, ply, gid)) return null;
      after = S.an[n];
      if (!after) return null;
    }
  }
  var cls = Live.makeClass(n);
  if (!cls) return null;
  S.cls[n] = cls; schedule();
  return cls;
}

/* ---------- textos das linhas do motor ---------- */
/* converte uma lista de lances em texto SAN numerado a partir da posição k */
Live.pvText = function (k, moves, limit) {
  var p = Live.positionAt(k), out = [], num = S.startFull + ((S.startTurn + k) >> 1), side = Live.sideAt(k), i, m;
  for (i = 0; i < moves.length && i < (limit || 8); i++) {
    m = moves[i];
    if (p.legalMoves().indexOf(m) < 0) break;
    if (side === 0) out.push(num + '.'); else if (i === 0) out.push(num + '...');
    out.push(p.san(m)); p.make(m);
    if (side === 1) num++;
    side ^= 1;
  }
  return out.join(' ');
};
})();
