/* Deslizes dos níveis baixos. De vez em quando o computador escolhe o lance como um iniciante:
   pela cara do lance (captura, desenvolvimento, casa melhor), sem olhar a resposta do adversário.
   Daí saem os erros típicos: não ver uma ameaça, capturar peça defendida, deixar peça pendurada. */
(function (root) {
'use strict';
var C = root.Chess, E = C.Explain;

var NATURAL = 8;   // quantos lances "com boa cara" são considerados
var MIN_LOSS = 90; // a partir daqui o lance perde material de verdade

/* cada lance legal com: look = avaliação imediata (sem resposta), safe = saldo depois das trocas */
function survey(pos) {
  var us = pos.turn, inCheck = pos.inCheck();
  return pos.legalMoves().map(function (m) {
    var king = (pos.board[m & 63] & 7) === C.K && !((m >> 16) & C.CASTLE);
    pos.make(m);
    var out = { move: m, king: king && !inCheck, look: -C.evaluate(pos), safe: -E.qsearchMaterial(pos, -C.INF, C.INF, 0) };
    var st = pos.status();
    out.mate = st.over && st.type === 'checkmate';
    pos.unmake();
    return out;
  });
}

/* lance de um jogador distraído, ou 0 se não houver o que errar.
   opts.maxLoss: maior perda de material aceita (cp) · opts.seesMate: nunca perde um mate em 1 */
function lapse(pos, opts) {
  var all = survey(pos), rand = opts.random || Math.random;
  if (all.length < 2) return 0;
  if (opts.seesMate && all.some(function (x) { return x.mate; })) return 0;
  var best = Math.max.apply(null, all.map(function (x) { return x.safe; }));
  var natural = all.filter(function (x) { return !x.king; });   // iniciante não passeia com o rei à toa
  if (!natural.length) natural = all;
  natural.sort(function (x, y) { return y.look - x.look; });
  natural = natural.filter(function (x) { return best - x.safe <= opts.maxLoss; }).slice(0, NATURAL);
  if (!natural.length) return 0;
  var wrong = natural.filter(function (x) { return best - x.safe >= MIN_LOSS; });
  var pool = wrong.length ? wrong : natural;
  return pool[Math.floor(Math.pow(rand(), 1.6) * pool.length)].move;
}

C.Human = { lapse: lapse };
})(typeof self !== 'undefined' ? self : globalThis);
