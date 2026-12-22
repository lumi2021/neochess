/* Constantes e tabelas pré-calculadas do motor.
   Todos os arquivos de js/engine/ são scripts clássicos que penduram suas partes
   no namespace global "Chess" (funciona no navegador, em Web Worker e em Node). */
(function (root) {
'use strict';
var C = root.Chess = root.Chess || {};

/* tipos de peça (a cor fica no bit 3: peça preta = tipo | 8) */
C.P = 1; C.N = 2; C.B = 3; C.R = 4; C.Q = 5; C.K = 6;
/* flags de lance (guardadas em m >> 16) */
C.CAP = 1; C.DPP = 2; C.EP = 4; C.CASTLE = 8;

C.MATE = 30000;
C.INF = 32000;
C.MAXSTACK = 2048;
C.FILES = 'abcdefgh';
C.LETTER = ['', '', 'N', 'B', 'R', 'Q', 'K'];
/* valor de cada tipo de peça em centipeões (usado em avaliação e trocas) */
C.VALUE = [0, 100, 320, 330, 500, 900, 0];
C.START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/* casa 0..63 (a1 = 0, h1 = 7, a8 = 56) <-> nome */
C.sqName = function (s) { return C.FILES[s & 7] + ((s >> 3) + 1); };
C.sqFromName = function (n) { return (n.charCodeAt(0) - 97) + (n.charCodeAt(1) - 49) * 8; };
/* lance codificado em um inteiro: origem | destino<<6 | promoção<<12 | flags<<16 */
C.enc = function (from, to, promo, flags) { return from | (to << 6) | (promo << 12) | (flags << 16); };

/* tabelas de ataque */
var KNIGHT = [], KING = [], RAYS = [[], [], [], [], [], [], [], []];
var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
(function () {
  var kn = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  for (var s = 0; s < 64; s++) {
    var f = s & 7, r = s >> 3, a = [], k = [], i, nf, nr;
    for (i = 0; i < 8; i++) {
      nf = f + kn[i][0]; nr = r + kn[i][1];
      if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) a.push(nr * 8 + nf);
      nf = f + DIRS[i][0]; nr = r + DIRS[i][1];
      if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) k.push(nr * 8 + nf);
    }
    KNIGHT.push(a); KING.push(k);
    for (var d = 0; d < 8; d++) {
      var ray = []; nf = f + DIRS[d][0]; nr = r + DIRS[d][1];
      while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) { ray.push(nr * 8 + nf); nf += DIRS[d][0]; nr += DIRS[d][1]; }
      RAYS[d].push(ray);
    }
  }
})();
C.KNIGHT = KNIGHT; C.KING = KING; C.RAYS = RAYS; C.DIRS = DIRS;

/* máscara de direitos de roque que cada casa tocada remove */
var CASMASK = new Int8Array(64);
(function () {
  for (var i = 0; i < 64; i++) CASMASK[i] = 15;
  CASMASK[0] = 15 & ~2; CASMASK[4] = 15 & ~3; CASMASK[7] = 15 & ~1;
  CASMASK[56] = 15 & ~8; CASMASK[60] = 15 & ~12; CASMASK[63] = 15 & ~4;
})();
C.CASMASK = CASMASK;
})(typeof self !== 'undefined' ? self : globalThis);
