/* Chaves de Zobrist (hash incremental da posição) com gerador pseudoaleatório fixo. */
(function (root) {
'use strict';
var C = root.Chess;
var seed = 0x9E3779B9 | 0;
function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; }

var Z = { P1: new Int32Array(1024), P2: new Int32Array(1024), C1: new Int32Array(16), C2: new Int32Array(16),
          E1: new Int32Array(8), E2: new Int32Array(8), T1: 0, T2: 0 };
var i;
for (i = 0; i < 1024; i++) { Z.P1[i] = rnd(); Z.P2[i] = rnd(); }
for (i = 0; i < 16; i++) { Z.C1[i] = rnd(); Z.C2[i] = rnd(); }
for (i = 0; i < 8; i++) { Z.E1[i] = rnd(); Z.E2[i] = rnd(); }
Z.T1 = rnd(); Z.T2 = rnd();
C.Z = Z;
})(typeof self !== 'undefined' ? self : globalThis);
