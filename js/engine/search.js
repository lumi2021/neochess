/* Busca alpha-beta (negamax) com aprofundamento iterativo, tabela de transposição, PVS,
   poda por lance nulo, redução de lances tardios e busca de quiescência.

   Chess.search(pos, opts) -> { move, score, depth, nodes, pv }
     opts.depth    profundidade máxima
     opts.timeMs   limite de tempo
     opts.noise    (cp) sorteia entre lances quase tão bons: dá "erros humanos" aos níveis baixos
     opts.analyze  true = modo análise: usa todo o tempo e não pula lance único
     opts.exclude  lista de lances proibidos na raiz (serve para achar a 2ª melhor linha)
     opts.onInfo   função chamada ao fim de cada profundidade: { depth, score, pv, nodes, time }
   score é sempre do ponto de vista de quem joga (centipeões; mate = ±(MATE - plies)). */
(function (root) {
'use strict';
var C = root.Chess;
var P = C.P, K = C.K, CAP = C.CAP, EP = C.EP, MATE = C.MATE, INF = C.INF;
var EXACT = 0, LOWER = 1, UPPER = 2;
var ORDER_VAL = [0, 1, 3, 3, 5, 9, 10];

C.search = function search(pos, opts) {
  opts = opts || {};
  var maxDepth = opts.depth || 4, timeMs = opts.timeMs || 1000, noise = opts.noise || 0;
  var analyze = !!opts.analyze, onInfo = opts.onInfo, exclude = opts.exclude || null;
  var start = Date.now(), nodes = 0, stopped = false, canStop = false, rootBest = 0;
  var killers = [], history = new Int32Array(2 * 4096), tt = new Map();
  var lists = [], scores = [], qlists = [], qscores = [], i;
  for (i = 0; i < 128; i++) {
    killers.push([0, 0]);
    lists.push(new Int32Array(256)); scores.push(new Int32Array(256));
    qlists.push(new Int32Array(256)); qscores.push(new Int32Array(256));
  }
  var b = pos.board;
  var evaluate = C.evaluate;

  function hasPieces(c) {
    for (var s = 0; s < 64; s++) { var p = b[s]; if (p && (p >> 3) === c) { var t = p & 7; if (t !== P && t !== K) return true; } }
    return false;
  }

  function scoreMoves(list, sc, n, ply, ttMove) {
    var us = pos.turn;
    for (var j = 0; j < n; j++) {
      var m = list[j], from = m & 63, to = (m >> 6) & 63, promo = (m >> 12) & 15, fl = m >> 16, v;
      if (m === ttMove) v = 20000000;
      else if (fl & CAP) {
        var victim = (fl & EP) ? P : (b[to] & 7);
        v = 10000000 + ORDER_VAL[victim] * 100 - ORDER_VAL[b[from] & 7] + (promo ? 50 : 0);
      } else if (promo) v = 9000000 + promo;
      else if (ply < 128 && killers[ply][0] === m) v = 8000000;
      else if (ply < 128 && killers[ply][1] === m) v = 7000000;
      else v = history[us * 4096 + from * 64 + to];
      sc[j] = v;
    }
  }
  function pick(list, sc, n, k) {
    var bi = k, bv = sc[k], j;
    for (j = k + 1; j < n; j++) if (sc[j] > bv) { bv = sc[j]; bi = j; }
    if (bi !== k) {
      var tm = list[k]; list[k] = list[bi]; list[bi] = tm;
      var ts = sc[k]; sc[k] = sc[bi]; sc[bi] = ts;
    }
  }
  function timeCheck() {
    if (canStop && (nodes & 2047) === 0 && Date.now() - start > timeMs) stopped = true;
  }

  function quiesce(alpha, beta, ply) {
    nodes++; timeCheck();
    if (stopped) return 0;
    var stand = evaluate(pos);
    if (ply >= 120) return stand;
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    var list = qlists[ply], sc = qscores[ply], n = pos.gen(list, true), us = pos.turn, j, m, s;
    scoreMoves(list, sc, n, 200, 0);
    for (j = 0; j < n; j++) {
      pick(list, sc, n, j); m = list[j];
      pos.make(m);
      if (pos.isAttacked(pos.king[us], us ^ 1)) { pos.unmake(); continue; }
      s = -quiesce(-beta, -alpha, ply + 1);
      pos.unmake();
      if (stopped) return 0;
      if (s >= beta) return s;
      if (s > alpha) alpha = s;
    }
    return alpha;
  }

  function negamax(depth, alpha, beta, ply, allowNull) {
    nodes++; timeCheck();
    if (stopped) return 0;
    var inCheck = pos.inCheck();
    if (ply > 0 && (pos.half >= 100 || pos.repetitionCount() >= 2)) return 0;
    if (inCheck && ply < 60) depth++;
    if (depth <= 0) return quiesce(alpha, beta, ply);
    if (ply >= 100) return evaluate(pos);
    alpha = Math.max(alpha, -MATE + ply); beta = Math.min(beta, MATE - ply - 1);
    if (alpha >= beta) return alpha;

    var key = pos.key(), e = tt.get(key), ttMove = 0, us = pos.turn;
    if (e) {
      ttMove = e.move;
      if (e.depth >= depth && ply > 0) {
        var ts = e.score;
        if (ts > MATE - 200) ts -= ply; else if (ts < -MATE + 200) ts += ply;
        if (e.flag === EXACT) return ts;
        if (e.flag === LOWER && ts >= beta) return ts;
        if (e.flag === UPPER && ts <= alpha) return ts;
      }
    }

    if (allowNull && !inCheck && depth >= 3 && ply > 0 && hasPieces(us)) {
      var R2 = depth > 6 ? 3 : 2;
      pos.makeNull();
      var ns = -negamax(depth - 1 - R2, -beta, -beta + 1, ply + 1, false);
      pos.unmakeNull();
      if (stopped) return 0;
      if (ns >= beta) return ns >= MATE - 200 ? beta : ns;
    }

    var list = lists[ply], sc = scores[ply], n = pos.gen(list, false);
    scoreMoves(list, sc, n, ply, ttMove);
    var best = -INF, bestMove = 0, legal = 0, flag = UPPER, j, m, s, quiet, newDepth = depth - 1;
    for (j = 0; j < n; j++) {
      pick(list, sc, n, j); m = list[j];
      if (ply === 0 && exclude && exclude.indexOf(m) >= 0) continue;
      pos.make(m);
      if (pos.isAttacked(pos.king[us], us ^ 1)) { pos.unmake(); continue; }
      legal++;
      quiet = !((m >> 16) & CAP) && !((m >> 12) & 15);
      if (legal === 1) s = -negamax(newDepth, -beta, -alpha, ply + 1, true);
      else {
        var red = 0;
        if (depth >= 3 && legal > 4 && quiet && !inCheck && !pos.inCheck()) red = 1;
        s = -negamax(newDepth - red, -alpha - 1, -alpha, ply + 1, true);
        if (s > alpha && red > 0) s = -negamax(newDepth, -alpha - 1, -alpha, ply + 1, true);
        if (s > alpha && s < beta) s = -negamax(newDepth, -beta, -alpha, ply + 1, true);
      }
      pos.unmake();
      if (stopped) return 0;
      if (s > best) {
        best = s; bestMove = m;
        if (s > alpha) {
          alpha = s; flag = EXACT;
          if (ply === 0) rootBest = m;
          if (alpha >= beta) {
            flag = LOWER;
            if (quiet) {
              if (killers[ply][0] !== m) { killers[ply][1] = killers[ply][0]; killers[ply][0] = m; }
              history[us * 4096 + (m & 63) * 64 + ((m >> 6) & 63)] += depth * depth;
            }
            break;
          }
        }
      }
    }
    if (legal === 0) return inCheck ? -MATE + ply : 0;
    var st = best;
    if (st > MATE - 200) st += ply; else if (st < -MATE + 200) st -= ply;
    if (tt.size > 400000) tt.clear();
    tt.set(key, { depth: depth, score: st, flag: flag, move: bestMove });
    return best;
  }

  /* variação principal: segue os melhores lances guardados na tabela de transposição */
  function extractPV(first) {
    var pv = [], seen = {}, made = 0, m = first, k;
    while (m && pv.length < 14) {
      if (pos.legalMoves().indexOf(m) < 0) break;
      pv.push(m); pos.make(m); made++;
      k = pos.key(); if (seen[k]) break; seen[k] = 1;
      var e = tt.get(k); m = e ? e.move : 0;
    }
    while (made--) pos.unmake();
    return pv;
  }

  var legalRoot = pos.legalMoves();
  if (exclude) legalRoot = legalRoot.filter(function (x) { return exclude.indexOf(x) < 0; });
  if (legalRoot.length === 0) return { move: 0, score: exclude ? null : (pos.inCheck() ? -MATE : 0), depth: 0, nodes: 0, pv: [] };
  if (legalRoot.length === 1 && !analyze) return { move: legalRoot[0], score: 0, depth: 0, nodes: 0, forced: true, pv: [legalRoot[0]] };

  var bestMove = 0, bestScore = 0, done = 0, d, score, lastPv = [];

  if (noise > 0) {
    var d2 = Math.max(1, maxDepth), res = [], k, mv, sc2;
    for (k = 0; k < legalRoot.length; k++) {
      mv = legalRoot[k]; pos.make(mv);
      sc2 = -negamax(d2 - 1, -INF, INF, 1, true);
      pos.unmake(); res.push({ m: mv, s: sc2 });
    }
    res.sort(function (x, y) { return y.s - x.s; });
    var top = res[0].s, cands = [];
    if (top > MATE - 100) cands = [res[0]];
    else for (k = 0; k < res.length; k++) if (res[k].s >= top - noise) cands.push(res[k]);
    var pickIdx = Math.floor(Math.pow(Math.random(), 1.6) * cands.length);
    return { move: cands[pickIdx].m, score: top, depth: d2, nodes: nodes, pv: [cands[pickIdx].m] };
  }

  for (d = 1; d <= maxDepth; d++) {
    canStop = d > 1; rootBest = 0;
    score = negamax(d, -INF, INF, 0, false);
    if (stopped) break;
    if (rootBest) bestMove = rootBest;
    bestScore = score; done = d;
    lastPv = bestMove ? extractPV(bestMove) : [];
    if (onInfo) onInfo({ depth: d, score: bestScore, pv: lastPv, nodes: nodes, time: Date.now() - start });
    if (Math.abs(score) > MATE - 100) break;
    if (!analyze && Date.now() - start > timeMs * 0.45) break;
  }
  if (!bestMove) bestMove = legalRoot[0];
  return { move: bestMove, score: bestScore, depth: done, nodes: nodes, pv: lastPv };
};
})(typeof self !== 'undefined' ? self : globalThis);
