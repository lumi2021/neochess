/* Regras dos puzzles: leitura do tabuleiro, mate forçado e garfos. Independente da interface. */
(function (root) {
'use strict';
var C = root.Chess, E = C.Explain, VALUE = C.VALUE, K = C.K, P = C.P, B = C.B, R = C.R, Q = C.Q;

function own(pos, color, filter) {
  var out = [], s, p;
  for (s = 0; s < 64; s++) {
    p = pos.board[s];
    if (p && (p >> 3) === color && (p & 7) !== K && filter(p & 7, s)) out.push(s);
  }
  return out;
}

/* ---------- leitura do tabuleiro (sempre sobre as peças de quem joga) ---------- */

/* peças que o adversário capturaria com lucro se fosse a vez dele */
function inDanger(pos) {
  var set = {};
  E.threatsAgainst(pos, pos.turn).forEach(function (c) { if (c.victim !== K) set[c.to] = true; });
  return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
}

/* peças (sem peões e rei) que não podem ser capturadas com lucro */
function safe(pos) {
  var bad = inDanger(pos);
  return own(pos, pos.turn, function (t, s) { return t !== P && bad.indexOf(s) < 0; });
}

/* cravadas: na linha de um bispo, torre ou dama inimigos, com o rei atrás (cravada absoluta)
   ou com uma peça mais valiosa que ela e que a atacante (cravada relativa) */
function pinned(pos) {
  var us = pos.turn, b = pos.board, found = {}, s, p, type;
  var LINES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (s = 0; s < 64; s++) {
    p = b[s]; type = p & 7;
    if (!p || (p >> 3) === us || (type !== B && type !== R && type !== Q)) continue;
    LINES.forEach(function (d) {
      var diagonal = d[0] !== 0 && d[1] !== 0;
      if ((type === B && !diagonal) || (type === R && diagonal)) return;
      var f = (s & 7) + d[0], r = (s >> 3) + d[1], first = -1, x, t;
      for (; f >= 0 && f < 8 && r >= 0 && r < 8; f += d[0], r += d[1]) {
        x = b[r * 8 + f];
        if (!x) continue;
        if ((x >> 3) !== us) return;
        t = x & 7;
        if (first < 0) { if (t === K) return; first = r * 8 + f; continue; }
        var front = VALUE[b[first] & 7];
        if (t === K || (VALUE[t] > front && VALUE[t] > VALUE[type])) found[first] = true;
        return;
      }
    });
  }
  return Object.keys(found).map(Number).sort(function (a, b) { return a - b; });
}

/* ---------- mate forçado ---------- */

/* lances que dão mate em até n lances, qualquer que seja a defesa */
function mateMoves(pos, n) {
  return pos.legalMoves().filter(function (m) {
    pos.make(m);
    var replies = pos.legalMoves(), ok;
    if (!replies.length) ok = pos.inCheck();
    else ok = n > 1 && replies.every(function (r) {
      pos.make(r);
      var more = mateMoves(pos, n - 1).length > 0;
      pos.unmake();
      return more;
    });
    pos.unmake();
    return ok;
  });
}

/* com mate forçado contra quem joga: a defesa que resiste mais (empate: a que captura o mais valioso) */
function bestDefense(pos, n) {
  var best = 0, score = -1;
  pos.legalMoves().forEach(function (r) {
    var victim = VALUE[pos.board[(r >> 6) & 63] & 7] || 0;
    pos.make(r);
    var dist = 1;
    while (dist < n && !mateMoves(pos, dist).length) dist++;
    pos.unmake();
    var v = dist * 10000 + victim;
    if (v > score) { score = v; best = r; }
  });
  return best;
}

/* ---------- garfo ---------- */

/* peças que a peça movida por m passa a atacar e que valem a pena: o rei, uma peça mais valiosa
   ou uma peça sem defesa */
function forkTargets(pos, m) {
  var to = (m >> 6) & 63, us = pos.turn, out = [];
  pos.make(m);
  var attacker = pos.board[to] & 7;
  pos.makeNull();   // volta a vez para quem acabou de jogar
  var list = new Int32Array(256), n = pos.gen(list, true), i, c, s, t, seen = {};
  for (i = 0; i < n; i++) {
    c = list[i];
    if ((c & 63) !== to) continue;
    s = (c >> 6) & 63; t = pos.board[s] & 7;
    if (!pos.board[s] || seen[s] || t === P) continue;
    seen[s] = true;
    if (t === K || VALUE[t] > VALUE[attacker] || !pos.isAttacked(s, us ^ 1)) out.push(s);
  }
  pos.unmakeNull();
  pos.unmake();
  return out;
}

C.Puzzle = { inDanger: inDanger, safe: safe, pinned: pinned, mateMoves: mateMoves, bestDefense: bestDefense, forkTargets: forkTargets };
})(typeof self !== 'undefined' ? self : globalThis);
