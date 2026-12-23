/* O lance é um problema de verdade? Usado pelo treinador para não reclamar de todo lance que não é o melhor.
   Olha o que acontece nos próximos lances (mate, material, afogamento ou uma queda grande na posição). */
(function (root) {
'use strict';
var C = root.Chess, E = C.Explain, J = C.Judge;

var LOOKAHEAD = 4;   // meios-lances da melhor continuação examinados
/* material: perda mínima (cp) · drop: queda mínima na chance de vitória (0..1) para material/posição
   missed: queda mínima para avisar de chance perdida · mate: maior mate perdido que vale aviso */
var STYLES = {
  calm:   { material: 170, drop: 0.10, position: 0.30, missed: 2,    mate: 0 },
  normal: { material: 90,  drop: 0.08, position: 0.20, missed: 0.15, mate: 3 },
  strict: { material: 90,  drop: 0.04, position: 0.05, missed: 0.05, mate: 99 }
};

/* joga "moves" (parando no primeiro ilegal), mede o saldo de material de "us" depois das capturas
   pendentes e desfaz tudo. line = lances até a última captura, em SAN. */
function playOut(pos, moves, us) {
  var n = 0, sans = [], lastCapture = 0, i;
  for (i = 0; i < moves.length && i <= LOOKAHEAD; i++) {
    if (pos.legalMoves().indexOf(moves[i]) < 0) break;
    sans.push(pos.san(moves[i]));
    if ((moves[i] >> 16) & (C.CAP | C.EP)) lastCapture = i + 1;
    pos.make(moves[i]); n++;
  }
  var q = E.qsearchMaterial(pos, -C.INF, C.INF, 0);
  var balance = pos.turn === us ? q : -q;
  while (n--) pos.unmake();
  return { balance: balance, line: sans.slice(1, Math.max(2, lastCapture)) };   // sem o próprio lance
}

/* motivo posicional reconhecível, ou null */
function weakness(pos, m) {
  var from = m & 63, us = pos.turn, piece = pos.board[from] & 7, castle = (m >> 16) & C.CASTLE;
  var rights = function () { return pos.toFen().split(' ')[2].replace(us ? /[^kq]/g : /[^KQ]/g, ''); };
  var had = rights();
  pos.make(m); var has = rights(); pos.unmake();
  if (!castle && had && !has && piece === C.K) return 'castling';
  var king = pos.king[us], home = us ? 7 : 0, file = king & 7;
  if (piece === C.P && (king >> 3) === home && (file >= 6 || file <= 2) && Math.abs((from & 7) - file) <= 1 &&
      (from >> 3) === (us ? 6 : 1)) return 'shield';
  return null;
}

/* entrada: pos (antes do lance), move, bestMove, bestPv, replyPv (melhor resposta depois do lance),
   beforeScore e afterScore (ambos do ponto de vista de quem jogou), style.
   saída: null (nada a dizer) ou { kind, lost?, line?, mateIn?, reason? } */
function problem(inp) {
  var st = STYLES[inp.style] || STYLES.normal, pos = inp.pos, m = inp.move, us = pos.turn;
  if (m === inp.bestMove) return null;
  var before = inp.beforeScore, after = inp.afterScore;
  var drop = Math.max(0, (J.winPct(before) - J.winPct(after)) / 100);
  var mated = J.isMate(after) && after < 0, mating = J.isMate(before) && before > 0;

  if (mated) return J.isMate(before) && before < 0 ? null : { kind: 'mated', mateIn: J.mateIn(after) };
  if (mating && !(J.isMate(after) && after > 0)) {
    return J.mateIn(before) <= st.mate ? { kind: 'missedMate', mateIn: J.mateIn(before) } : null;
  }
  pos.make(m);
  var status = pos.status();
  pos.unmake();
  if (status.over && status.type !== 'checkmate' && before > 200) return { kind: 'draw', reason: status.type };

  var m0 = E.material(pos), played = playOut(pos, [m].concat(inp.replyPv || []), us);
  var lost = m0 - played.balance;
  // perder uma peça inteira é problema mesmo quando a partida já está muito ganha ou perdida
  if (lost >= st.material && (drop >= st.drop || (lost >= 300 && drop >= 0.03))) return { kind: 'material', lost: lost, line: played.line };

  if (inp.bestMove && drop >= st.missed) {
    var best = playOut(pos, [inp.bestMove].concat((inp.bestPv || []).slice(1)), us);
    if (best.balance - m0 >= 170 && best.balance - played.balance >= 170) return { kind: 'missedMaterial', lost: best.balance - played.balance };
  }
  if (drop >= st.position) return { kind: 'position', reason: weakness(pos, m), line: played.line };
  return null;
}

C.Coach = { STYLES: STYLES, problem: problem };
})(typeof self !== 'undefined' ? self : globalThis);
