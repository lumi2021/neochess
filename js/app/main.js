/* Ponto de partida: monta ícones, peças, tabuleiro e começa a primeira partida. */
(function () {
'use strict';
var App = window.App, $ = App.$, $$ = App.$$;

App.buildPieceDefs();
$$('[data-ic]').forEach(function (el) { el.innerHTML = App.ic(el.dataset.ic); });
$('#logo').innerHTML = App.pieceSvg(Chess.P);
$('#tcChips').innerHTML = App.TCS.map(function (t, i) { return '<button data-v="' + i + '">' + t.label + '</button>'; }).join('');
App.board.init();
App.game.start();
window.__chess = { App: App };   // atalho para depurar no console
})();
