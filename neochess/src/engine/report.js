/* Divide a partida em abertura, meio-jogo e final (usado pela revisão). */
(function (root) {
'use strict';
var C = root.Chess;

var VALUE = [0, 0, 320, 330, 500, 900, 0];
var ENDGAME_MATERIAL = 2600;   // soma de peças (sem peões e reis) dos dois lados
var OPENING_MIN = 8, OPENING_MAX = 24;   // meios-lances
var HOME = [1, 2, 5, 6, 57, 58, 61, 62];   // casas iniciais de cavalos e bispos

function pieces(pos) {
  var sum = 0, i;
  for (i = 0; i < 64; i++) if (pos.board[i]) sum += VALUE[pos.board[i] & 7];
  return sum;
}
function undeveloped(pos) {
  return HOME.filter(function (s) { var t = pos.board[s] & 7; return pos.board[s] && (t === C.N || t === C.B) && (pos.board[s] >> 3) === (s < 32 ? 0 : 1); }).length;
}

/* moves: lances a partir de startFen; bookPlies: quantos lances iniciais são teóricos.
   saída: { middle, end } = índice (1..n) do primeiro lance do meio-jogo / do final, ou null */
function phases(startFen, moves, bookPlies) {
  var pos = C.Position.fromFen(startFen), standard = startFen === C.START_FEN;
  var middle = null, end = null, k;
  for (k = 1; k <= moves.length; k++) {
    if (end === null && pieces(pos) <= ENDGAME_MATERIAL) end = k;
    if (middle === null && end === null) {
      var opening = standard && (k <= bookPlies || k <= OPENING_MIN || (k <= OPENING_MAX && undeveloped(pos) > 2));
      if (!opening) middle = k;
    }
    pos.make(moves[k - 1]);
  }
  return { middle: middle, end: end };
}

C.Report = { phases: phases };
})(typeof self !== 'undefined' ? self : globalThis);
