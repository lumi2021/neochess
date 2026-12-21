/* Metadados das classificações de lance: nome, símbolo e cor do selo.
   (a lógica que decide a classe está em js/engine/judge.js) */
(function () {
'use strict';
var App = window.App;

/* Ícones SVG (brancos, viewBox 24) para os selos que não dá para escrever como texto */
var G = {
  star: '<path d="M12 2.6l2.8 6.1 6.6.7-4.9 4.5 1.4 6.6L12 17.1 6.1 20.5l1.4-6.6L2.6 9.4l6.6-.7z"/>',
  thumb: '<path d="M2.5 10.5h3.8v10H2.5zM8 10.8l3.4-7.1c1.5-.2 2.8 1.2 2.4 2.7l-.7 2.6h5.6c1.5 0 2.6 1.4 2.2 2.9l-1.7 6.4c-.3 1.1-1.3 1.9-2.4 1.9H8z"/>',
  check: '<path d="M3.6 12.6l2.6-2.6 3.6 3.6 8-8 2.6 2.6-10.6 10.6z"/>',
  book: '<path d="M2.5 5.2c3.2-.9 6.3-.6 9 1.2v13.2c-2.7-1.7-5.8-2-9-1.1zM21.5 5.2c-3.2-.9-6.3-.6-9 1.2v13.2c2.7-1.7 5.8-2 9-1.1z"/>',
  cross: '<path d="M5.2 2.9L12 9.7l6.8-6.8 2.3 2.3-6.8 6.8 6.8 6.8-2.3 2.3-6.8-6.8-6.8 6.8-2.3-2.3 6.8-6.8-6.8-6.8z"/>'
};
function svg(k) { return '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true">' + G[k] + '</svg>'; }

App.CLS = {
  brilliant:  { label: 'Brilhante',      sym: '!!', color: '#1baca6' },
  great:      { label: 'Ótimo',          sym: '!',  color: '#3b8fd0' },
  best:       { label: 'Melhor',         svg: 'star',  color: '#68b21d' },
  excellent:  { label: 'Excelente',      svg: 'thumb', color: '#62b81a' },
  good:       { label: 'Bom',            svg: 'check', color: '#8cc152' },
  book:       { label: 'Teórico',        svg: 'book',  color: '#a8834f' },
  inaccuracy: { label: 'Imprecisão',     sym: '?!', color: '#f5c400' },
  mistake:    { label: 'Erro',           sym: '?',  color: '#f28c0b' },
  miss:       { label: 'Chance perdida', svg: 'cross', color: '#ff5a3c' },
  blunder:    { label: 'Erro grave',     sym: '??', color: '#d91111' },
  forced:     { label: 'Forçado',        sym: '→',  color: '#8d8576' }
};
/* ordem das linhas na tabela de resumo da revisão */
App.CLS_ORDER = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];
/* classes que o treinador considera "ruins", da mais leve para a mais grave */
App.BAD_RANK = { inaccuracy: 1, mistake: 2, miss: 2, blunder: 3 };

/* Rosto do treinador: reage à qualidade do lance (seu ou do computador) e ao tipo de aviso. */
App.FACES = {
  mine:  { brilliant: '🤩', great: '😃', best: '😄', excellent: '😊', good: '🙂', book: '📖', inaccuracy: '🤨', mistake: '😟', miss: '😕', blunder: '😱', forced: '😐' },
  cpu:   { brilliant: '😮', great: '😯', best: '😐', excellent: '🙂', good: '🙂', book: '📖', inaccuracy: '😏', mistake: '😎', miss: '🤭', blunder: '🤩', forced: '😐' },
  kind:  { info: '😊', hint: '🤔', retry: '💪', alert: '😬' }
};
App.coachFace = function (c) {
  if (c.face) return c.face;
  if (c.cls) return (App.FACES[c.who === 'cpu' ? 'cpu' : 'mine'][c.cls]) || '🙂';
  return App.FACES.kind[c.kind] || '😊';
};

App.badge = function (cls) {
  var c = App.CLS[cls];
  return c ? '<span class="bdg" style="--c:' + c.color + '" title="' + c.label + '">' + (c.svg ? svg(c.svg) : c.sym) + '</span>' : '';
};
})();
