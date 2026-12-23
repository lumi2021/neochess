/* Julgamento de lances (estilo "revisão de partida"): converte avaliações em chance de vitória,
   mede a perda de cada lance e atribui uma classificação.

   Classes: brilliant, great, best, excellent, good, book, inaccuracy, mistake, miss, blunder, forced.
   Os limites estão em LIMITS (perda em "pontos esperados": 0 = nada, 1 = partida inteira). */
(function (root) {
'use strict';
var C = root.Chess, MATE = C.MATE;

var LIMITS = { best: 0.005, excellent: 0.02, good: 0.05, inaccuracy: 0.10, mistake: 0.20 };   // acima de mistake = blunder
var BRILLIANT_MIN_SACRIFICE = 150;   // cp líquidos entregues (pega o sacrifício de qualidade)
var BRILLIANT_MATE_SACRIFICE = 300;  // com posição já ganha, só vale se forçar mate entregando uma peça
var GREAT_MIN_GAP = 0.15;            // 2ª melhor linha pior por pelo menos isso

var isMate = function (s) { return Math.abs(s) > MATE - 200; };

/* score (cp, ponto de vista de quem joga) -> chance de vitória 0..100 (fórmula do Lichess) */
function winPct(score) {
  if (score === null || score === undefined) return 50;
  if (isMate(score)) return score > 0 ? 100 : 0;
  var cp = Math.max(-2000, Math.min(2000, score));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/* precisão (0..100) de um lance a partir da chance de vitória antes/depois */
function accuracy(wb, wa) {
  var d = Math.max(0, wb - wa);
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * d) - 3.1669));
}

/* número de lances até o mate (para exibir "M3") */
function mateIn(score) { return Math.ceil((MATE - Math.abs(score)) / 2); }

/* texto da avaliação do ponto de vista das brancas: "+1,3", "-0,4", "M3", "-M2" */
function fmt(whiteScore) {
  if (whiteScore === null || whiteScore === undefined) return '…';
  if (isMate(whiteScore)) return (whiteScore < 0 ? '-' : '') + 'M' + mateIn(whiteScore);
  var v = Math.abs(whiteScore) / 100;
  return (whiteScore < 0 ? '-' : '+') + v.toFixed(1).replace('.', ',');
}

/* entrada:
   beforeScore  avaliação da posição ANTES do lance (de quem joga; é a do melhor lance)
   afterScore   avaliação DEPOIS do lance, também do ponto de vista de quem jogou
   playedMove, bestMove, legalCount, inBook
   secondScore  avaliação do 2º melhor lance (de quem joga) ou null
   sacrifice    cp de material entregues pelo lance
   prevOppLoss  perda (0..1) do lance anterior do adversário
   isRecapture  o lance é uma recaptura óbvia
   saída: { cls, loss, winBefore, winAfter, accuracy } */
function classify(inp) {
  var wb = winPct(inp.beforeScore), wa = winPct(inp.afterScore);
  var loss = Math.max(0, (wb - wa) / 100);
  if (inp.playedMove === inp.bestMove) loss = 0;
  var cls;
  if (inp.legalCount === 1) cls = 'forced';
  else if (inp.inBook) cls = 'book';
  else if (loss <= LIMITS.best) cls = 'best';
  else if (loss <= LIMITS.excellent) cls = 'excellent';
  else if (loss <= LIMITS.good) cls = 'good';
  else if (loss <= LIMITS.inaccuracy) cls = 'inaccuracy';
  else if (loss <= LIMITS.mistake) cls = 'mistake';
  else cls = 'blunder';

  // posição ainda em disputa, ou sacrifício que força o mate (sem atrasar um mate que já existia)
  var sound = wb < 92 && wa >= 50;
  var mates = isMate(inp.afterScore) && inp.afterScore > 0 && inp.sacrifice >= BRILLIANT_MATE_SACRIFICE &&
              (inp.playedMove === inp.bestMove || (isMate(inp.beforeScore) && inp.afterScore >= inp.beforeScore));
  if ((cls === 'best' || cls === 'excellent') && inp.sacrifice >= BRILLIANT_MIN_SACRIFICE && (sound || mates)) cls = 'brilliant';
  else if (cls === 'best' && inp.secondScore !== null && inp.secondScore !== undefined && !inp.isRecapture &&
           wb < 97 && (wb - winPct(inp.secondScore)) / 100 >= GREAT_MIN_GAP) cls = 'great';
  if ((cls === 'inaccuracy' || cls === 'mistake') && inp.prevOppLoss >= 0.10 && wb >= 60) cls = 'miss';

  return { cls: cls, loss: loss, winBefore: wb, winAfter: wa, accuracy: accuracy(wb, wa) };
}

C.Judge = { LIMITS: LIMITS, winPct: winPct, accuracy: accuracy, mateIn: mateIn, fmt: fmt, isMate: isMate, classify: classify };
})(typeof self !== 'undefined' ? self : globalThis);
