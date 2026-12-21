/* Textos do treinador (em português). Aqui só se monta frase a partir de fatos já calculados:
   Chess.Explain (táticas), S.an (análises) e S.cls (classificações). Edite à vontade para mudar o tom. */
(function () {
'use strict';
var App = window.App, S = App.S;
var E = Chess.Explain, J = Chess.Judge, MATE = Chess.MATE, VALUE = Chess.VALUE;
var T = App.coachText = {};

var NAMES = [null,
  { n: 'peão', g: 'm' }, { n: 'cavalo', g: 'm' }, { n: 'bispo', g: 'm' },
  { n: 'torre', g: 'f' }, { n: 'dama', g: 'f' }, { n: 'rei', g: 'm' }];
function the(t) { return (NAMES[t].g === 'f' ? 'a ' : 'o ') + NAMES[t].n; }
function sq(s) { return Chess.sqName(s); }
function bySuffix(t) { return NAMES[t].g === 'f' ? 'pela ' + NAMES[t].n : 'pelo ' + NAMES[t].n; }
T.the = the;

/* quantidade de material em palavras */
function material(cp) {
  if (cp >= 850) return 'a dama';
  if (cp >= 450) return 'uma torre';
  if (cp >= 280) return 'uma peça';
  return 'um peão';
}
T.material = material;

function pos(k) { return App.live.positionAt(k); }
function lowerFirst(s) { return s.charAt(0).toLowerCase() + s.slice(1); }

/* o que um lance faz, em uma frase curta (captura, xeque, mate, roque, promoção) */
function describeMove(f) {
  if (f.mate) return 'dá xeque-mate';
  var parts = [];
  if (f.capture) parts.push('captura ' + the(f.capture));
  if (f.promo) parts.push('promove o peão');
  if (f.castle) parts.push('faz o roque');
  if (f.check) parts.push('dá xeque');
  return parts.join(' e ');
}

/* por que um lance ruim foi ruim */
function whyBad(n) {
  var c = S.cls[n], ply = S.plies[n - 1], p0 = pos(n - 1), p1 = pos(n), before = S.an[n - 1], after = S.an[n];
  var best = before && before.best ? E.moveFacts(p0, before.best) : null;
  var reply = after && after.pv && after.pv[0] ? E.moveFacts(p1, after.pv[0]) : null;
  var oppScore = after ? after.score : 0, parts = [];

  if (oppScore > MATE - 200 && reply) {
    return 'Isso permite mate em ' + J.mateIn(oppScore) + ': ' + reply.san + '.';
  }
  var hang = E.hangingAfter(p0, ply.m);
  if (hang.length && hang[0].gain >= 180) {
    var h = hang[0], fem = NAMES[h.victim].g === 'f';
    var cap = p1.legalMoves().filter(function (m) { return (m & 63) === h.from && ((m >> 6) & 63) === h.to; })[0];
    parts.push((fem ? 'Sua ' : 'Seu ') + NAMES[h.victim].n + ' em ' + sq(h.to) + ' fica ' + (fem ? 'desprotegida' : 'desprotegido') +
      (cap ? ': ' + p1.san(cap) + ' ganha ' + material(h.gain) : '') + '.');
  } else if (reply && reply.check && c.loss > 0.1) {
    parts.push('O adversário responde com ' + reply.san + ', dando xeque e ganhando a iniciativa.');
  }
  if (best) {
    if (before.score > MATE - 200) parts.push('Você tinha mate em ' + J.mateIn(before.score) + ' com ' + best.san + '.');
    else if (best.capture && best.gain >= 90) parts.push('Você podia ganhar ' + material(best.gain) + ' com ' + best.san + '.');
    else if (best.check) parts.push(best.san + ' dava xeque e era mais forte.');
    else parts.push('O melhor era ' + best.san + '.');
  }
  if (!parts.length) parts.push('A avaliação foi de ' + J.fmt(whiteOf(n - 1)) + ' para ' + J.fmt(whiteOf(n)) + '.');
  return parts.join(' ');
}
function whiteOf(k) { return App.live.whiteScore(k); }

/* texto do veredito de um lance do jogador: { title, text } */
T.verdict = function (n) {
  var c = S.cls[n], ply = S.plies[n - 1], p0 = pos(n - 1), before = S.an[n - 1], after = S.an[n];
  var meta = App.CLS[c.cls], facts = E.moveFacts(p0, ply.m), text = '';
  var best = before && before.best ? p0.san(before.best) : null;
  var ctx = describeMove(facts), moverMate = after && -after.score > MATE - 200 ? J.mateIn(after.score) : 0;
  switch (c.cls) {
    case 'brilliant':
      text = 'Lance brilhante! Você entregou ' + material(c.sacrifice) + ' e a posição continua ótima para você.'; break;
    case 'great':
      text = c.winBefore >= 60 ? 'Ótimo lance! Era o único que mantinha a vantagem.' :
             c.winBefore >= 40 ? 'Ótimo lance! Era o único que mantinha o equilíbrio.' : 'Ótimo lance! Era o único que segurava a posição.';
      break;
    case 'best': text = 'Melhor lance' + (ctx ? ': ' + ctx : '') + '.'; break;
    case 'excellent': text = 'Excelente! Quase tão bom quanto o melhor' + (best ? ' (' + best + ')' : '') + '.'; break;
    case 'good': text = 'Bom lance.' + (best ? ' ' + best + ' era um pouco mais preciso.' : ''); break;
    case 'book': text = 'Lance teórico' + (App.openingName() ? ': ' + App.openingName() + '.' : '.'); break;
    case 'forced': text = 'Lance forçado: era a única jogada legal.'; break;
    case 'miss': text = 'O adversário errou, mas você deixou a chance passar. ' + whyBad(n); break;
    case 'inaccuracy': text = 'Imprecisão. ' + whyBad(n); break;
    case 'mistake': text = 'Erro. ' + whyBad(n); break;
    case 'blunder': text = 'Erro grave! ' + whyBad(n); break;
  }
  if (moverMate && ['brilliant', 'great', 'best', 'excellent', 'good'].indexOf(c.cls) >= 0) text += ' Você tem mate forçado em ' + moverMate + '.';
  return { title: meta.label, text: text };
};

/* nota sobre o lance do computador, quando ele errou: oportunidade para o jogador */
T.cpuMove = function (n) {
  var c = S.cls[n], ply = S.plies[n - 1];
  if (!c || !App.BAD_RANK[c.cls]) return null;
  var p1 = pos(n), after = S.an[n], text = 'O computador errou com ' + ply.san + '. ';
  if (after && after.pv && after.pv[0]) {
    var f = E.moveFacts(p1, after.pv[0]);
    if (after.score > MATE - 200) text += 'Você tem mate em ' + J.mateIn(after.score) + ': ' + f.san + '!';
    else if (f.capture && f.gain >= 90) text += 'Aproveite: ' + f.san + ' ganha ' + material(f.gain) + '.';
    else if (f.check) text += f.san + ' dá xeque e mantém a pressão.';
    else text += 'O melhor lance agora é ' + f.san + '.';
  }
  return { title: 'Computador: ' + App.CLS[c.cls].label.toLowerCase(), text: text };
};

/* ameaças do adversário contra as peças do jogador (texto) */
T.threats = function (list) {
  if (!list.length) return '';
  var top = list.slice(0, 2).map(function (t) {
    var fem = NAMES[t.victim].g === 'f';
    return (fem ? 'sua ' : 'seu ') + NAMES[t.victim].n + ' em ' + sq(t.to) + ' pode ser ' + (fem ? 'capturada ' : 'capturado ') + bySuffix(t.attacker) + ' em ' + sq(t.from);
  });
  return 'Atenção: ' + top.join('; ') + '.';
};

/* capturas lucrativas para o jogador (texto) */
T.opportunities = function (list) {
  if (!list.length) return '';
  var t = list[0], free = t.gain >= VALUE[t.victim] * 0.9;
  return 'Você pode capturar ' + the(t.victim) + ' em ' + sq(t.to) + (free ? ' sem perder nada' : ' ganhando material') + '.';
};

/* dica em dois níveis */
T.hintPiece = function (f) { return 'Tente mover ' + the(f.piece) + ' em ' + sq(f.from) + '.'; };
T.hintMove = function (f) {
  var d = describeMove(f);
  return 'Dica: ' + f.san + (d ? ' (' + d + ')' : '') + '.';
};
T.lowerFirst = lowerFirst;
})();
