/* Tabuleiro: casas, peças animadas, arrastar/clicar, destaques, setas, selos e promoção.
   O tabuleiro não conhece as regras da partida: quem o controla (a partida ou o modo "tentar de novo")
   registra um controlador com setController():
     { board(): Int8Array, turn(): 0|1, legal(): lances legais, canPlay(): bool, onMove(m) }
   e manda desenhar com show({ board, from, to, check, badge:{sq,cls}, arrows:[{from,to,kind}], marks:[{sq,kind}] }). */
(function () {
'use strict';
var App = window.App, S = App.S, $ = App.$;
var Q = Chess.Q, N = Chess.N, R = Chess.R, B = Chess.B;

var Board = App.board = {};
var boardEl, squaresEl, hlLayer, arrowLayer, pcLayer, badgeLayer, toastEl, toastTimer = 0;
var els = {}, sqDivs = [], drag = null, ctrl = null, last = null;
var sel = { sq: -1, targets: {}, hover: -1 }, promo = null;

/* ---------- geometria ---------- */
function xy(sq) { var f = sq & 7, r = sq >> 3; return S.flipped ? { c: 7 - f, r: r } : { c: f, r: 7 - r }; }
function place(el, sq) { var p = xy(sq); el.style.transform = 'translate(' + (p.c * 100) + '%,' + (p.r * 100) + '%)'; }
function sqFromPoint(x, y) {
  var rc = pcLayer.getBoundingClientRect();
  var c = Math.floor((x - rc.left) / rc.width * 8), r = Math.floor((y - rc.top) / rc.height * 8);
  if (c < 0 || c > 7 || r < 0 || r > 7) return -1;
  return S.flipped ? r * 8 + (7 - c) : (7 - r) * 8 + c;
}

/* ---------- inicialização ---------- */
Board.init = function () {
  boardEl = $('#board'); squaresEl = $('#squares'); hlLayer = $('#hl'); arrowLayer = $('#arrows');
  pcLayer = $('#pieces'); badgeLayer = $('#badges'); toastEl = $('#toast');
  var h = '';
  for (var i = 0; i < 64; i++) h += '<div class="sq"></div>';
  squaresEl.innerHTML = h; sqDivs = App.$$('.sq', squaresEl);
  boardEl.addEventListener('pointerdown', onDown);
  boardEl.addEventListener('pointermove', onMove);
  boardEl.addEventListener('pointerup', onUp);
  boardEl.addEventListener('pointercancel', function () {
    if (drag && drag.el) { place(drag.el, drag.sq); drag.el.classList.remove('drag'); }
    drag = null; boardEl.classList.remove('dragging');
  });
};
Board.setController = function (c) { ctrl = c; Board.clearSelection(true); };
Board.layout = function () {
  for (var i = 0; i < 64; i++) {
    var row = i >> 3, col = i & 7, sq = S.flipped ? row * 8 + (7 - col) : (7 - row) * 8 + col;
    var f = sq & 7, r = sq >> 3, d = sqDivs[i], lab = '';
    d.className = 'sq ' + (((f + r) & 1) ? 'l' : 'd');
    if (col === 0) lab += '<i class="rk">' + (r + 1) + '</i>';
    if (row === 7) lab += '<i class="fl">' + 'abcdefgh'[f] + '</i>';
    d.innerHTML = lab;
  }
};
Board.reset = function () {
  for (var k in els) { els[k].remove(); delete els[k]; }
  clearPromo(); Board.clearSelection(true);
};
Board.flip = function () {
  S.flipped = !S.flipped; Board.layout();
  for (var sq in els) { els[sq].style.transition = 'none'; place(els[sq], +sq); }
  void pcLayer.offsetWidth;
  for (var s2 in els) els[s2].style.transition = '';
  overlay();
};

/* ---------- peças ---------- */
function syncPieces(b) {
  var sq;
  for (sq in els) if (!b[sq] || els[sq]._p !== b[sq]) { els[sq].remove(); delete els[sq]; }
  for (sq = 0; sq < 64; sq++) {
    if (b[sq] && !els[sq]) {
      var el = document.createElement('div');
      el.className = 'piece'; el.innerHTML = App.pieceSvg(b[sq]); el._p = b[sq];
      el.style.transition = 'none'; place(el, sq); pcLayer.appendChild(el);
      void el.offsetWidth; el.style.transition = '';
      els[sq] = el;
    }
  }
}
/* anima o lance m (feito pela cor "color") antes de show() sincronizar o resto */
Board.animate = function (m, color) {
  var from = m & 63, to = (m >> 6) & 63, promoT = (m >> 12) & 15, fl = m >> 16;
  var el = els[from], capSq = (fl & Chess.EP) ? (color === 0 ? to - 8 : to + 8) : to, victim = els[capSq];
  if (victim && capSq !== from) {
    victim.classList.add('gone'); delete els[capSq];
    setTimeout(function () { victim.remove(); }, 240);
  }
  if (!el) return;
  delete els[from]; els[to] = el; el.classList.remove('drag'); el.style.transition = ''; place(el, to);
  if (promoT) { el._p = promoT | (color << 3); el.innerHTML = App.pieceSvg(el._p); }
  if (fl & Chess.CASTLE) {
    var rf = to > from ? from + 3 : from - 4, rt = to > from ? from + 1 : from - 1, rk = els[rf];
    if (rk) { delete els[rf]; els[rt] = rk; place(rk, rt); }
  }
};

/* ---------- desenho ---------- */
Board.show = function (v) { last = v; syncPieces(v.board); overlay(); };
Board.redraw = overlay;

function box(sq, cls) { var p = xy(sq); return '<div class="h ' + cls + '" style="left:' + (p.c * 12.5) + '%;top:' + (p.r * 12.5) + '%"></div>'; }
function overlay() {
  var v = last || {}, h = '', i;
  if (v.from >= 0) h += box(v.from, 'last') + box(v.to, 'last');
  (v.marks || []).forEach(function (m) { h += box(m.sq, m.kind); });
  if (v.check >= 0) h += box(v.check, 'check');
  if (sel.sq >= 0) {
    h += box(sel.sq, 'sel');
    for (var t in sel.targets) h += box(+t, sel.targets[t] ? 'ring' : 'dot');
    if (sel.hover >= 0 && sel.targets[sel.hover] !== undefined) h += box(sel.hover, 'hover');
  }
  hlLayer.innerHTML = h;
  arrowLayer.innerHTML = arrowsSvg(v.arrows || []);
  if (v.badge && App.CLS[v.badge.cls]) {
    var p = xy(v.badge.sq);
    badgeLayer.innerHTML = '<div class="sqbadge" style="left:' + ((p.c + 1) * 12.5) + '%;top:' + (p.r * 12.5) + '%">' + App.badge(v.badge.cls) + '</div>';
  } else badgeLayer.innerHTML = '';
}

/* seta de centro a centro (coordenadas em casas; viewBox 8x8) */
function arrowsSvg(list) {
  if (!list.length) return '';
  var out = '<svg viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true">';
  list.forEach(function (a) {
    var f = xy(a.from), t = xy(a.to), x1 = f.c + .5, y1 = f.r + .5, x2 = t.c + .5, y2 = t.r + .5;
    var dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy);
    if (len < .01) return;
    var ux = dx / len, uy = dy / len, nx = -uy, ny = ux, head = .36, hw = .2, sw = .085;
    var bx = x2 - ux * head, by = y2 - uy * head, sx = x1 + ux * .18, sy = y1 + uy * .18;
    var pts = [[sx + nx * sw, sy + ny * sw], [bx + nx * sw, by + ny * sw], [bx + nx * hw, by + ny * hw], [x2, y2],
               [bx - nx * hw, by - ny * hw], [bx - nx * sw, by - ny * sw], [sx - nx * sw, sy - ny * sw]];
    out += '<polygon class="ar ' + a.kind + '" points="' + pts.map(function (p) { return p[0].toFixed(3) + ',' + p[1].toFixed(3); }).join(' ') + '"/>';
  });
  return out + '</svg>';
}

/* ---------- seleção e interação ---------- */
Board.clearSelection = function (silent) {
  sel = { sq: -1, targets: {}, hover: -1 }; if (!silent) overlay();
};
Board.select = function (sq) {
  sel = { sq: sq, targets: {}, hover: -1 };
  if (sq >= 0 && ctrl) ctrl.legal().forEach(function (m) { if ((m & 63) === sq) sel.targets[(m >> 6) & 63] = ((m >> 16) & Chess.CAP) ? 1 : 0; });
  overlay();
};

function onDown(e) {
  if (e.button > 0 || !ctrl) return;
  if (promo) { cancelPromo(); return; }
  var sq = sqFromPoint(e.clientX, e.clientY);
  if (sq < 0 || !ctrl.canPlay()) return;
  if (sel.sq >= 0 && sel.targets[sq] !== undefined) { tryMove(sel.sq, sq, null); return; }
  var p = ctrl.board()[sq];
  if (p && (p >> 3) === ctrl.turn()) {
    var was = sel.sq === sq;
    Board.select(sq);
    drag = { sq: sq, el: els[sq], x: e.clientX, y: e.clientY, moved: false, was: was, id: e.pointerId };
    try { boardEl.setPointerCapture(e.pointerId); } catch (err) {}
  } else if (sel.sq >= 0) Board.clearSelection();
}
function onMove(e) {
  if (!drag || !drag.el) return;
  if (!drag.moved && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) {
    drag.moved = true; drag.el.classList.add('drag'); boardEl.classList.add('dragging');
  }
  if (!drag.moved) return;
  var rc = pcLayer.getBoundingClientRect(), size = rc.width / 8;
  drag.el.style.transform = 'translate(' + (e.clientX - rc.left - size / 2) + 'px,' + (e.clientY - rc.top - size / 2) + 'px)';
  var h = sqFromPoint(e.clientX, e.clientY);
  if (h !== sel.hover) { sel.hover = h; overlay(); }
}
function onUp(e) {
  if (!drag) return;
  var d = drag; drag = null; boardEl.classList.remove('dragging');
  try { boardEl.releasePointerCapture(d.id); } catch (err) {}
  if (d.moved) {
    var to = sqFromPoint(e.clientX, e.clientY);
    d.el.classList.remove('drag'); sel.hover = -1;
    if (to >= 0 && sel.targets[to] !== undefined) tryMove(d.sq, to, d.el);
    else { place(d.el, d.sq); overlay(); }
  } else if (d.was) Board.clearSelection();
}
function tryMove(from, to, el) {
  var cands = ctrl.legal().filter(function (m) { return (m & 63) === from && ((m >> 6) & 63) === to; });
  if (!cands.length) return;
  if (cands.length > 1) { if (el) place(el, from); showPromo(from, to); return; }
  Board.clearSelection(true);
  ctrl.onMove(cands[0]);
}

/* ---------- promoção ---------- */
function showPromo(from, to) {
  promo = { from: from, to: to };
  var color = ctrl.turn(), p = xy(to), up = p.r > 3, boxEl = document.createElement('div');
  boxEl.className = 'promo' + (up ? ' up' : ''); boxEl.id = 'promo';
  boxEl.style.left = (p.c * 12.5) + '%'; boxEl.style[up ? 'bottom' : 'top'] = '0';
  [Q, N, R, B].forEach(function (t) {
    var b = document.createElement('button');
    b.setAttribute('aria-label', ['', '', 'Cavalo', 'Bispo', 'Torre', 'Dama'][t]);
    b.innerHTML = App.pieceSvg(t | (color << 3));
    b.addEventListener('pointerdown', function (ev) {
      ev.stopPropagation();
      var m = ctrl.legal().filter(function (x) { return (x & 63) === from && ((x >> 6) & 63) === to && ((x >> 12) & 15) === t; })[0];
      clearPromo(); Board.clearSelection(true); if (m) ctrl.onMove(m);
    });
    boxEl.appendChild(b);
  });
  var x = document.createElement('button'); x.className = 'x'; x.textContent = 'Cancelar';
  x.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); cancelPromo(); });
  boxEl.appendChild(x);
  boardEl.appendChild(boxEl);
}
function clearPromo() { promo = null; var b = $('#promo'); if (b) b.remove(); }
function cancelPromo() { clearPromo(); Board.clearSelection(); }
Board.hasPromo = function () { return !!promo; };
Board.cancelPromo = cancelPromo;

Board.toast = function (msg) {
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
};
})();
