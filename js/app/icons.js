/* Ícones da interface (traços SVG) e geometria das peças. Para trocar o estilo das peças, edite GEO. */
(function () {
'use strict';
var App = window.App, $ = App.$;
var P = Chess.P;

var IC = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  flip: '<path d="M7 4v16M3.5 7.5L7 4l3.5 3.5M17 20V4M13.5 16.5L17 20l3.5-3.5"/>',
  vol: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z"/><path d="M15.5 9a4.2 4.2 0 010 6M18.3 6.5a8 8 0 010 11"/>',
  mute: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  first: '<path d="M6 5v14M19 5l-9 7 9 7z"/>',
  prev: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  last: '<path d="M18 5v14M5 5l9 7-9 7z"/>',
  flag: '<path d="M5 21V4M5 4h11l-2.2 4L16 12H5"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-4"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>',
  book: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5z"/><path d="M4 19a2 2 0 012-2h13"/>',
  bot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01M9 16.5h6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
  coach: '<path d="M12 4l9 4-9 4-9-4 9-4z"/><path d="M7 10.5v4c0 1.5 2.2 3 5 3s5-1.5 5-3v-4M21 8v5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z"/>',
  retry: '<path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.7L3 8"/><path d="M3 3v5h5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>'
};
App.ic = function (n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>'; };

/* ---- peças: cada tipo é uma lista de formas [b = corpo, l = traço de detalhe, e = ponto] em viewBox 100x100 ---- */
function circ(cx, cy, r) { return 'M' + (cx - r) + ' ' + cy + 'a' + r + ' ' + r + ' 0 1 0 ' + (2 * r) + ' 0a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0z'; }
var BASE = 'M26 84h48a3 3 0 013 3v3a3 3 0 01-3 3H26a3 3 0 01-3-3v-3a3 3 0 013-3z';
var BAND = 'M29 57h42a3.5 3.5 0 013.5 3.5v3a3.5 3.5 0 01-3.5 3.5H29a3.5 3.5 0 01-3.5-3.5v-3A3.5 3.5 0 0129 57z';
var GEO = {
  1: [['b', 'M38 56C38 68 30 74 27 84H73C70 74 62 68 62 56Z'],
      ['b', 'M35 49h30a4 4 0 014 4v2a4 4 0 01-4 4H35a4 4 0 01-4-4v-2a4 4 0 014-4z'],
      ['b', circ(50, 34, 11.5)], ['b', BASE]],
  2: [['b', 'M30 84C30 70 34 60 42 52C36 53 31 56 25 58C22 58 21 55 23 52C25 46 28 42 32 38L36 30L35 20L43 26C50 18 62 18 69 28C77 38 78 60 74 84Z'],
      ['l', 'M52 28C60 34 64 46 62 60'], ['e', circ(44, 35, 2.6)], ['e', circ(27, 51, 1.7)], ['b', BASE]],
  3: [['b', 'M40 50H60C61 62 68 72 71 84H29C32 72 39 62 40 50Z'],
      ['b', 'M38 44h24a3 3 0 013 3v2a3 3 0 01-3 3H38a3 3 0 01-3-3v-2a3 3 0 013-3z'],
      ['b', 'M50 15C60 24 66 33 62 42C60 46 56 46 50 46C44 46 40 46 38 42C34 33 40 24 50 15Z'],
      ['b', circ(50, 13, 4.2)], ['l', 'M46 29L54 37'], ['b', BASE]],
  4: [['b', 'M32 38H68L65 72H35Z'], ['b', 'M31 70H69L73 84H27Z'],
      ['b', 'M28 20H38V27H44V20H56V27H62V20H72V38H28Z'], ['l', 'M34 44H66'], ['b', BASE]],
  5: [['b', 'M33 62H67C68 70 72 77 74 84H26C28 77 32 70 33 62Z'],
      ['b', 'M25 60L16 36L32 54L33 24L44 52L50 16L56 52L67 24L68 54L84 36L75 60Z'],
      ['b', BAND],
      ['b', circ(16, 33, 4) + circ(33, 21, 4) + circ(50, 13, 4) + circ(67, 21, 4) + circ(84, 33, 4)], ['b', BASE]],
  6: [['b', 'M33 62H67C68 70 72 77 74 84H26C28 77 32 70 33 62Z'],
      ['b', 'M27 58C20 44 30 30 50 30C70 30 80 44 73 58Z'],
      ['b', BAND],
      ['b', 'M46 7H54V13H60V20H54V30H46V20H40V13H46Z'], ['b', BASE]]
};
App.buildPieceDefs = function () {
  var out = '';
  for (var t in GEO) {
    out += '<symbol id="pc-' + t + '" viewBox="0 0 100 100">';
    GEO[t].forEach(function (g) {
      if (g[0] === 'b') out += '<path d="' + g[1] + '" style="fill:var(--pf);stroke:var(--ps);stroke-width:2.4;stroke-linejoin:round"/>';
      else if (g[0] === 'l') out += '<path d="' + g[1] + '" style="fill:none;stroke:var(--pd);stroke-width:2.2;stroke-linecap:round"/>';
      else out += '<path d="' + g[1] + '" style="fill:var(--pd)"/>';
    });
    out += '</symbol>';
  }
  $('#defs').innerHTML = out;
};
/* code = tipo | (cor << 3) */
App.pieceSvg = function (code) {
  return '<svg class="pc ' + ((code >> 3) ? 'b' : 'w') + '" viewBox="0 0 100 100" aria-hidden="true"><use href="#pc-' + (code & 7) + '"/></svg>';
};
/* peça pequena (para a lista de lances), na cor do texto */
App.figSvg = function (type) {
  return '<svg class="fig" viewBox="0 0 100 100" aria-hidden="true"><use href="#pc-' + type + '"/></svg>';
};
App.PAWN = P;
})();
