/* Avaliação estática: material + tabelas de casas + estrutura de peões + rei (meio-jogo/final).
   Retorna centipeões do ponto de vista de quem joga. Mexa aqui para mudar o "estilo" do motor. */
(function (root) {
'use strict';
var C = root.Chess;
var P = C.P, B = C.B, K = C.K;

var VAL = C.VALUE;
var PH = [0, 0, 1, 1, 2, 4, 0];   // peso de cada peça para estimar a fase do jogo
var PST = [null,
  // peão
  [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
   0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  // cavalo
  [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
   -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  // bispo
  [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
   -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  // torre
  [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
   -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  // dama
  [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
   0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20]
];
var KING_MG = [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20];
var KING_EG = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];
var PASSED = [0, 10, 15, 25, 40, 65, 100, 0];   // bônus de peão passado por fileira

C.evaluate = function evaluate(pos) {
  var b = pos.board, sc = [0, 0], phase = 0, bish = [0, 0], kingSq = [0, 0];
  var wp = [], bp = [], wCnt = [0, 0, 0, 0, 0, 0, 0, 0], bCnt = [0, 0, 0, 0, 0, 0, 0, 0];
  var bMax = [-1, -1, -1, -1, -1, -1, -1, -1], wMin = [8, 8, 8, 8, 8, 8, 8, 8];
  var s, p, t, c, f, r, i;
  for (s = 0; s < 64; s++) {
    p = b[s]; if (!p) continue;
    t = p & 7; c = p >> 3;
    if (t === K) { kingSq[c] = s; continue; }
    sc[c] += VAL[t] + PST[t][c === 0 ? s ^ 56 : s];
    if (t === P) {
      f = s & 7; r = s >> 3;
      if (c === 0) { wp.push(s); wCnt[f]++; if (r < wMin[f]) wMin[f] = r; }
      else { bp.push(s); bCnt[f]++; if (r > bMax[f]) bMax[f] = r; }
    } else { phase += PH[t]; if (t === B) bish[c]++; }
  }
  if (phase > 24) phase = 24;
  for (c = 0; c < 2; c++) {
    s = kingSq[c];
    var idx = c === 0 ? s ^ 56 : s;
    sc[c] += ((KING_MG[idx] * phase) + (KING_EG[idx] * (24 - phase))) / 24 | 0;
    if (bish[c] >= 2) sc[c] += 25;
  }
  var lo, hi, ok;
  for (i = 0; i < wp.length; i++) {
    s = wp[i]; f = s & 7; r = s >> 3; ok = true;
    lo = f > 0 ? f - 1 : f; hi = f < 7 ? f + 1 : f;
    for (var g = lo; g <= hi; g++) if (bMax[g] > r) { ok = false; break; }
    if (ok) sc[0] += PASSED[r];
  }
  for (i = 0; i < bp.length; i++) {
    s = bp[i]; f = s & 7; r = s >> 3; ok = true;
    lo = f > 0 ? f - 1 : f; hi = f < 7 ? f + 1 : f;
    for (var h = lo; h <= hi; h++) if (wMin[h] < r) { ok = false; break; }
    if (ok) sc[1] += PASSED[7 - r];
  }
  for (f = 0; f < 8; f++) {
    if (wCnt[f] > 1) sc[0] -= 12 * (wCnt[f] - 1);
    if (bCnt[f] > 1) sc[1] -= 12 * (bCnt[f] - 1);
  }
  var score = sc[0] - sc[1];
  return (pos.turn === 0 ? score : -score) + 8;
};
})(typeof self !== 'undefined' ? self : globalThis);
