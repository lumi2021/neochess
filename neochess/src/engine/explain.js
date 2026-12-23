/* Fatos táticos sobre uma posição/lance, usados pelo treinador para explicar o "porquê".
   Tudo aqui é independente da interface: recebe Position e devolve dados simples.
   Troca de material é calculada com uma busca só de capturas (equivale a uma SEE completa). */
(function (root) {
'use strict';
var C = root.Chess;
var P = C.P, K = C.K, CAP = C.CAP, EP = C.EP, CASTLE = C.CASTLE, VALUE = C.VALUE, INF = C.INF;

/* saldo de material do ponto de vista de quem joga (sem os reis) */
function mat(pos) {
  var b = pos.board, us = pos.turn, sum = 0, s, p, v;
  for (s = 0; s < 64; s++) {
    p = b[s]; if (!p) continue;
    v = VALUE[p & 7]; if (!v) continue;
    sum += (p >> 3) === us ? v : -v;
  }
  return sum;
}

/* melhor saldo que quem joga consegue só com capturas (pode "parar" a qualquer momento) */
function Q(pos, alpha, beta, ply) {
  var stand = mat(pos);
  if (ply > 14 || stand >= beta) return stand;
  if (stand > alpha) alpha = stand;
  var list = new Int32Array(256), n = pos.gen(list, true), us = pos.turn, b = pos.board, order = [], i, m, v;
  for (i = 0; i < n; i++) {
    m = list[i];   // ordem: captura a vítima mais valiosa com a peça mais barata primeiro
    order.push([VALUE[victimType(pos, m)] * 10 - VALUE[b[m & 63] & 7] / 10, m]);
  }
  order.sort(function (x, y) { return y[0] - x[0]; });
  for (i = 0; i < order.length; i++) {
    m = order[i][1];
    pos.make(m);
    if (pos.isAttacked(pos.king[us], us ^ 1)) { pos.unmake(); continue; }
    v = -Q(pos, -beta, -alpha, ply + 1);
    pos.unmake();
    if (v >= beta) return v;
    if (v > alpha) alpha = v;
  }
  return alpha;
}

/* ganho líquido de material para quem joga a captura m (null se o lance for ilegal) */
function captureGain(pos, m, m0) {
  var us = pos.turn;
  if (m0 === undefined) m0 = mat(pos);
  pos.make(m);
  if (pos.isAttacked(pos.king[us], us ^ 1)) { pos.unmake(); return null; }
  var g = -Q(pos, -INF, INF, 0) - m0;
  pos.unmake();
  return g;
}

function victimType(pos, m) { return ((m >> 16) & EP) ? P : (pos.board[(m >> 6) & 63] & 7); }

/* capturas que quem joga em "pos" consegue com ganho de material >= minGain */
function winningCaptures(pos, minGain) {
  var list = new Int32Array(256), n = pos.gen(list, true), m0 = mat(pos), out = [], i, m, g;
  for (i = 0; i < n; i++) {
    m = list[i];
    if (!((m >> 16) & CAP)) continue;
    g = captureGain(pos, m, m0);
    if (g !== null && g >= minGain) out.push({ move: m, from: m & 63, to: (m >> 6) & 63, attacker: pos.board[m & 63] & 7, victim: victimType(pos, m), gain: g });
  }
  out.sort(function (x, y) { return y.gain - x.gain; });
  return out;
}

/* peças de "color" que o adversário captura com lucro se for a vez dele
   (se for a vez de color, simula passar a vez; sem isso, se color estiver em xeque, não há o que dizer) */
function threatsAgainst(pos, color) {
  var passed = false, out;
  if (pos.turn === color) {
    if (pos.inCheck()) return [];
    pos.makeNull(); passed = true;
  }
  out = winningCaptures(pos, 90);
  if (passed) pos.unmakeNull();
  return out;
}

/* capturas lucrativas disponíveis para quem joga agora */
function opportunities(pos) { return winningCaptures(pos, 90); }

/* descreve o lance m: peça, captura, xeque, mate, roque, promoção e SAN */
function moveFacts(pos, m) {
  var from = m & 63, to = (m >> 6) & 63, fl = m >> 16, piece = pos.board[from] & 7;
  var san = pos.san(m), cap = (fl & CAP) ? victimType(pos, m) : 0;
  return {
    move: m, from: from, to: to, piece: piece, capture: cap, promo: (m >> 12) & 15,
    castle: !!(fl & CASTLE), san: san, check: /[+#]/.test(san), mate: /#/.test(san),
    gain: cap ? captureGain(pos, m) : 0
  };
}

/* maior ganho que o adversário já teria se fosse a vez dele. Vale também em xeque:
   a "captura" do rei é ignorada, só interessam as outras peças. */
function alreadyHanging(pos) {
  pos.makeNull();
  var best = winningCaptures(pos, 1).filter(function (c) { return c.victim !== K; })[0];
  pos.unmakeNull();
  return best ? best.gain : 0;
}

/* quanto material (cp) o lance m passa a oferecer, supondo que o adversário capture da melhor forma.
   Só conta o que o próprio lance entregou (peça que já estava pendurada não é sacrifício)
   e só quando há uma peça (cavalo ou maior) para ser capturada: peão solto não conta. */
function sacrifice(pos, m) {
  var m0 = mat(pos), us = pos.turn, before = alreadyHanging(pos);
  pos.make(m);
  var net = 0;
  if (!pos.isAttacked(pos.king[us], us ^ 1) && winningCaptures(pos, 90).some(function (c) { return VALUE[c.victim] >= VALUE[C.N]; })) {
    net = m0 + Q(pos, -INF, INF, 0) - before;
  }
  pos.unmake();
  return Math.max(0, net);
}

/* depois do lance m, quais peças de quem jogou o adversário captura com lucro? */
function hangingAfter(pos, m) {
  var us = pos.turn;
  pos.make(m);
  var out = pos.isAttacked(pos.king[us], us ^ 1) ? [] : winningCaptures(pos, 90);
  pos.unmake();
  return out;
}

C.Explain = {
  material: mat, qsearchMaterial: Q, captureGain: captureGain, winningCaptures: winningCaptures,
  threatsAgainst: threatsAgainst, opportunities: opportunities, moveFacts: moveFacts,
  sacrifice: sacrifice, hangingAfter: hangingAfter
};
})(typeof self !== 'undefined' ? self : globalThis);
