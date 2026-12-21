/* Painel lateral e demais partes da interface: jogadores, relógios, lista de lances com selos,
   barra de avaliação, linhas do motor, cartão do treinador, aba de revisão e eventos de clique/teclado. */
(function () {
'use strict';
var App = window.App, S = App.S, cfg = App.cfg, $ = App.$, $$ = App.$$, J = Chess.Judge, START = Chess.START_FEN;
var UI = App.ui = {};
var VALUE = [0, 1, 3, 3, 5, 9, 0], INITIAL = [0, 8, 2, 2, 2, 1, 1], P = Chess.P, Q = Chess.Q;

App.openingName = function () {
  if (S.startFen !== START) return null;
  return Chess.Book.name(S.plies.slice(0, S.view).map(function (p) { return p.san; }));
};
function live() { return App.game.isLive(); }

/* ---------- jogadores, relógios, capturas ---------- */
UI.renderPlayers = function () {
  var bottom = S.flipped ? 1 : 0, view = S.views[S.view], cnt = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]], mat = [0, 0], sq;
  for (sq = 0; sq < 64; sq++) { var p = view.board[sq]; if (p) { cnt[p >> 3][p & 7]++; mat[p >> 3] += VALUE[p & 7]; } }
  [[1 - bottom, '#pTop'], [bottom, '#pBot']].forEach(function (x) {
    var c = x[0], el = $(x[1]), name, sub, icon;
    if (S.mode === 'ai') {
      if (c === S.human) { name = 'Você'; sub = c === 0 ? 'Brancas' : 'Pretas'; icon = 'user'; }
      else { name = 'Computador'; sub = 'Nível ' + S.level + ' · ' + App.LEVEL_NAMES[S.level]; icon = 'bot'; if (S.thinking) sub += ' · pensando…'; }
    } else { name = c === 0 ? 'Brancas' : 'Pretas'; sub = 'Jogador ' + (c + 1); icon = 'user'; }
    var capHtml = '', o = c ^ 1;
    for (var t = Q; t >= P; t--) {
      var miss = Math.max(0, INITIAL[t] - cnt[o][t]);
      for (var k = 0; k < miss; k++) capHtml += App.pieceSvg(t | (o << 3));
    }
    var adv = mat[c] - mat[o], turn = !S.over && S.pos.turn === c && live();
    el.className = 'player' + (turn ? ' turn' : '');
    el.innerHTML = '<div class="avatar">' + App.ic(icon) + '</div><div class="pw"><div class="pname"><span class="dot"></span>' + name +
      '</div><div class="psub">' + sub + '</div><div class="cap">' + capHtml + (adv > 0 ? '<span class="adv">+' + adv + '</span>' : '') + '</div></div>' +
      '<div class="clock" id="clock' + c + '"></div>';
  });
  UI.renderClocks();
};
UI.renderClocks = function () {
  [0, 1].forEach(function (c) {
    var el = $('#clock' + c); if (!el) return;
    el.hidden = !S.tc.base; el.textContent = App.game.fmtClock(S.clocks[c]);
    el.classList.toggle('on', !S.over && !S.awaiting && S.plies.length > 0 && S.pos.turn === c);
    el.classList.toggle('low', S.tc.base > 0 && S.clocks[c] < 20000);
  });
};

/* ---------- lista de lances ---------- */
UI.renderMoves = function () {
  var list = S.plies, off = S.startTurn === 1 ? 1 : 0, html = '', i, showB = Live().enabled();
  if (!list.length) html = '<div class="empty">Nenhum lance ainda.<br>Arraste uma peça ou toque nela e depois na casa de destino.</div>';
  function cell(idx) {
    var p = list[idx - 1], c = S.cls[idx], san = p.san, mm = /^([KQRBN])(.*)$/.exec(san), body;
    body = mm ? App.figSvg({ K: 6, Q: 5, R: 4, B: 3, N: 2 }[mm[1]]) + '<span>' + mm[2] + '</span>' : '<span>' + san + '</span>';
    return '<button class="ply' + (S.view === idx ? ' cur' : '') + '" data-ply="' + idx + '">' + body + (showB && c && c.cls !== 'forced' ? App.badge(c.cls) : '') + '</button>';
  }
  var rows = Math.ceil((list.length + off) / 2);
  for (i = 0; i < rows; i++) {
    var wi = i * 2 - off, bi = wi + 1;
    html += '<div class="mv"><span class="n">' + (S.startFull + i) + '.</span>' + (wi >= 0 ? cell(wi + 1) : '<span class="ply">…</span>') + (bi < list.length ? cell(bi + 1) : '<span></span>') + '</div>';
  }
  if (S.over) html += '<div class="mv res"><span><b>' + S.over.result + '</b> · ' + (S.over.winner === -1 ? 'Empate ' : (S.over.winner === 0 ? 'Brancas' : 'Pretas') + ' venceram ') + (S.over.kind === 'timeinsuf' ? 'por tempo (material insuficiente)' : App.REASON[S.over.kind]) + '</span></div>';
  var ml = $('#movelist'); ml.innerHTML = html;
  if (live()) ml.scrollTop = ml.scrollHeight;
  else {
    var cur = $('.ply.cur', ml);
    if (cur) { var lr = ml.getBoundingClientRect(), cr = cur.getBoundingClientRect(); if (cr.bottom > lr.bottom) ml.scrollTop += cr.bottom - lr.bottom + 8; else if (cr.top < lr.top) ml.scrollTop -= lr.top - cr.top + 8; }
  }
};
function Live() { return App.live; }

UI.renderStatus = function () {
  var el = $('#status'), txt, warn = false, spin = false;
  if (S.retry) txt = 'Tentar de novo · encontre um lance melhor';
  else if (S.over) txt = S.over.winner === -1 ? 'Partida empatada' : 'Fim de jogo · ' + S.over.result;
  else if (!live()) txt = 'Revisando o lance ' + S.view + ' de ' + S.plies.length;
  else if (S.awaiting && S.card && S.card.kind === 'mistake') { txt = 'Escolha: tentar de novo ou continuar'; warn = true; }
  else if (S.awaiting) { txt = 'Treinador analisando seu lance…'; spin = true; }
  else if (S.mode === 'ai' && S.thinking) { txt = 'Computador pensando…'; spin = true; }
  else {
    txt = S.mode === 'ai' ? 'Sua vez' : 'Vez das ' + (S.pos.turn === 0 ? 'Brancas' : 'Pretas');
    if (S.pos.inCheck()) { txt += ' · Xeque!'; warn = true; }
  }
  el.className = 'status' + (warn ? ' warn' : '');
  el.innerHTML = (spin ? '<span class="spin"></span>' : '') + '<span>' + txt + '</span>';
  var name = App.openingName();
  $('#opening').textContent = S.startFen !== START ? 'Posição personalizada' : name || (S.view ? 'Fora do repertório conhecido' : 'Posição inicial');
};

UI.renderControls = function () {
  var n = S.plies.length, busy = !!S.retry;
  $('[data-act="first"]').disabled = busy || S.view === 0; $('[data-act="prev"]').disabled = busy || S.view === 0;
  $('[data-act="next"]').disabled = busy || S.view >= n; $('[data-act="last"]').disabled = busy || S.view >= n;
  $('[data-act="draw"]').disabled = !!S.over || !live() || n < 1 || S.awaiting || busy;
  $('[data-act="resign"]').disabled = !!S.over || n < 1 || S.awaiting || busy;
  $('[data-act="undo"]').disabled = n < 1 || busy;
  var c = $('#confirm');
  if (S.confirm && !S.over) {
    c.hidden = false;
    var who = S.pos.turn === 0 ? 'Brancas' : 'Pretas';
    c.innerHTML = S.confirm === 'resign'
      ? '<span>' + (S.mode === 'ai' ? 'Desistir da partida?' : who + ' desistem?') + '</span><button class="btn sm danger" data-act="doresign">Desistir</button><button class="btn sm" data-act="cancelconfirm">Cancelar</button>'
      : '<span>Aceitam o empate?</span><button class="btn sm" data-act="acceptdraw">Aceitar</button><button class="btn sm" data-act="cancelconfirm">Recusar</button>';
  } else { c.hidden = true; c.innerHTML = ''; }
};

/* ---------- análise ao vivo: barra de avaliação e linhas do motor ---------- */
UI.renderEval = function () {
  var el = $('#eval'), fill = $('#evalFill'), lab = $('#evalLabel'), on = S.showEval && Live().enabled();
  el.hidden = !on; el.classList.toggle('flip', S.flipped);
  if (!on) return;
  var sc = Live().whiteScore(S.view);
  if (sc === null) sc = S.lastEval || 0; else S.lastEval = sc;
  var pct = Math.max(3, Math.min(97, J.winPct(sc)));
  if (J.isMate(sc)) pct = sc > 0 ? 100 : 0;
  fill.style.height = pct + '%';
  var whiteAhead = sc >= 0;
  lab.textContent = J.fmt(sc).replace(/^[+-]/, '');
  var atBottom = S.flipped ? !whiteAhead : whiteAhead;
  lab.className = 'eval-label ' + (atBottom ? 'bot' : 'top') + (whiteAhead ? ' on-light' : ' on-dark');
};
UI.renderLines = function () {
  var box = $('#lines'); if (!box) return;
  if (!Live().enabled()) { box.innerHTML = '<p class="note">A análise em tempo real está desligada.</p>'; return; }
  var e = S.an[S.view];
  if (!e) { box.innerHTML = '<p class="note"><span class="spin"></span> Analisando a posição…</p>'; return; }
  var side = Live().sideAt(S.view), w = function (s) { return side === 0 ? s : -s; };
  if (e.terminal) { box.innerHTML = '<p class="note">Fim de jogo: não há mais lances a analisar.</p>'; return; }
  var html = '<div class="ln-head">Motor · profundidade ' + e.depth + (e.final ? '' : ' <span class="spin"></span>') + '</div>';
  html += '<div class="ln"><span class="ev">' + J.fmt(w(e.score)) + '</span><span class="pv">' + Live().pvText(S.view, e.pv, 8) + '</span></div>';
  if (e.second) html += '<div class="ln"><span class="ev">' + J.fmt(w(e.second.score)) + '</span><span class="pv">' + Live().pvText(S.view, [e.second.move], 1) + '</span></div>';
  box.innerHTML = html;
};
/* chamado a cada atualização da análise (já limitado a 1 por quadro) */
UI.renderLive = function () {
  UI.renderEval(); UI.renderLines();
  if (S.review.state === 'done' && $('#pane-review').classList.contains('on')) UI.renderReview();
};

/* ---------- treinador ---------- */
UI.renderCoach = function () {
  var el = $('#coachCard'), c = S.card;
  if (!c) { el.hidden = true; el.innerHTML = ''; } else {
    el.hidden = false;
    var acts = (c.actions || []).map(function (a) { return '<button class="btn sm' + (a.primary ? ' primary-lite' : '') + '" data-act="' + a.act + '">' + a.label + '</button>'; }).join('');
    el.className = 'coach cc-' + (c.kind || 'info');
    el.innerHTML = '<div class="cc-av"><span class="cc-face">' + App.coachFace(c) + '</span>' + (c.cls ? '<span class="cc-b">' + App.badge(c.cls) + '</span>' : '') + '</div><div class="cc-body"><div class="cc-title">' +
      c.title + (c.san ? ' · <b>' + c.san + '</b>' : '') + '</div><div class="cc-text">' + c.text + '</div>' + (acts ? '<div class="cc-actions">' + acts + '</div>' : '') + '</div>';
  }
  var feed = $('#feed');
  if (feed) feed.innerHTML = S.feed.length ? S.feed.slice().reverse().map(function (f) {
    return '<div class="fd ' + f.who + '">' + App.badge(f.cls) + '<div><b>' + f.san + '</b> <span>' + (f.who === 'you' ? 'você' : 'computador') + '</span><p>' + f.text + '</p></div></div>';
  }).join('') : '<p class="note">Os comentários do treinador aparecem aqui conforme você joga.</p>';
};

/* ---------- aba de revisão ---------- */
UI.renderReview = function () {
  var el = $('#reviewBody'), r = S.review, n = S.plies.length, html = '';
  var presets = Object.keys(App.REVIEW_PRESETS).map(function (k) {
    return '<button data-act="review-preset:' + k + '" aria-pressed="' + (cfg.reviewDepth === k) + '">' + App.REVIEW_PRESETS[k].label + '</button>';
  }).join('');
  if (r.state === 'idle') {
    html = '<p class="rv-intro">O motor analisa cada posição da partida e classifica seus lances: brilhante, ótimo, melhor, excelente, bom, imprecisão, erro e erro grave.</p>' +
      '<div class="field"><span class="lbl">Profundidade</span><div class="seg">' + presets + '</div><div class="lvl-hint">Rápida leva alguns segundos; profunda é mais precisa e demora cerca de ' + (App.engine.mode() === 'main' ? 'bem' : '3 a 4 vezes') + ' mais.</div></div>' +
      '<button class="btn primary" data-act="review-start"' + (n < 1 ? ' disabled' : '') + '>Analisar partida</button>' +
      (n < 1 ? '<p class="note">Jogue alguns lances primeiro.</p>' : '') +
      (App.engine.mode() === 'main' ? '<p class="note">O navegador bloqueou Web Workers (provavelmente por abrir o arquivo direto do disco): a análise vai rodar na thread principal e será menos profunda. Rode um servidor local para a análise completa.</p>' : '');
  } else if (r.state === 'running') {
    var pct = r.total ? Math.round(r.done / r.total * 100) : 0;
    html = '<p class="rv-intro">Analisando a partida com ' + Math.max(1, App.engine.poolSize()) + ' worker(s)…</p><div class="prog"><i style="width:' + pct + '%"></i></div><div class="prog-t">' + r.done + ' de ' + r.total + ' posições</div>' +
      '<button class="btn" data-act="review-cancel">Cancelar</button>';
  } else {
    var sm = r.summary, who = function (c) { return S.mode === 'ai' ? (c === S.human ? 'Você' : 'Computador') : (c === 0 ? 'Brancas' : 'Pretas'); };
    var accTxt = function (a) { return a === null ? '—' : a.toFixed(1).replace('.', ','); };
    html = '<div class="acc"><div class="acc-c"><span>' + who(0) + ' · brancas</span><b>' + accTxt(sm.acc[0]) + '</b><i>precisão</i></div>' +
      '<div class="acc-c dark"><span>' + who(1) + ' · pretas</span><b>' + accTxt(sm.acc[1]) + '</b><i>precisão</i></div></div>' +
      '<div class="graph">' + App.review.graph() + '</div>' +
      '<div class="rv-card">' + App.review.detailHtml(S.view) + '</div>' +
      '<div class="rv-nav"><button class="btn sm" data-act="review-prev">' + App.ic('prev') + 'Erro anterior</button><button class="btn sm" data-act="review-next">Próximo erro' + App.ic('next') + '</button></div>' +
      '<table class="cnt"><thead><tr><th></th><th>Brancas</th><th>Pretas</th></tr></thead><tbody>' +
      App.CLS_ORDER.map(function (k) {
        var a = sm.counts[0][k] || 0, b = sm.counts[1][k] || 0;
        return '<tr class="' + (a + b ? '' : 'zero') + '"><td>' + App.badge(k) + '<span>' + App.CLS[k].label + '</span></td><td>' + a + '</td><td>' + b + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<div class="rv-foot"><button class="btn sm" data-act="review-start">Analisar de novo</button><div class="seg">' + presets + '</div></div>';
  }
  el.innerHTML = html;
};

/* ---------- ficha técnica (FEN e PGN) ---------- */
UI.renderInfo = function () {
  $('#fenOut').value = S.pos.toFen();
  var d = new Date(), pad = function (x) { return (x < 10 ? '0' : '') + x; };
  var white = S.mode === 'ai' ? (S.human === 0 ? 'Você' : 'Computador (nível ' + S.level + ')') : 'Brancas';
  var black = S.mode === 'ai' ? (S.human === 1 ? 'Você' : 'Computador (nível ' + S.level + ')') : 'Pretas';
  var h = '[Event "Partida casual"]\n[Site "Mini xadrez"]\n[Date "' + d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + '"]\n[White "' + white + '"]\n[Black "' + black + '"]\n[Result "' + (S.over ? S.over.result : '*') + '"]\n';
  if (S.startFen !== START) h += '[SetUp "1"]\n[FEN "' + S.startFen + '"]\n';
  var mt = '', num = S.startFull;
  S.plies.forEach(function (p, i) {
    if (p.color === 0) mt += num + '. '; else if (i === 0) mt += num + '... ';
    mt += p.san + ' '; if (p.color === 1) num++;
  });
  $('#pgnOut').value = h + '\n' + mt + (S.over ? S.over.result : '*');
};

/* ---------- conjunto ---------- */
UI.refresh = function () {
  Chess && App.game.refreshBoard();
  UI.renderMoves(); UI.renderStatus(); UI.renderPlayers(); UI.renderControls(); UI.renderEval(); UI.renderLines();
  UI.renderCoach(); UI.renderReview(); UI.renderInfo(); UI.syncCfg();
};
UI.setTab = function (name) {
  S.tab = name;
  $$('.tab').forEach(function (t) { t.setAttribute('aria-selected', t.dataset.tab === name ? 'true' : 'false'); });
  $$('.pane').forEach(function (p) { p.classList.toggle('on', p.id === 'pane-' + name); });
  if (name === 'info') UI.renderInfo();
  if (name === 'review') UI.renderReview();
};
UI.showResult = function (title, sub) { $('#resTitle').textContent = title; $('#resSub').textContent = sub; $('#result').hidden = false; };
UI.hideResult = function () { $('#result').hidden = true; };

UI.syncCfg = function () {
  $$('[data-key]').forEach(function (g) {
    var k = g.dataset.key;
    $$('[data-v]', g).forEach(function (b) { b.setAttribute('aria-pressed', String(cfg[k]) === b.dataset.v ? 'true' : 'false'); });
  });
  var ai = cfg.mode === 'ai';
  $('#fColor').hidden = $('#fLevel').hidden = !ai;
  $$('.ai-only').forEach(function (e) { e.hidden = !ai; });
  $('#lvlHint').textContent = App.LEVEL_HINTS[cfg.level];
  $('#app').dataset.board = cfg.board;
  var sw = function (id, v) { $(id).setAttribute('aria-checked', String(v)); };
  sw('#swSound', S.sound); sw('#swEval', cfg.live); sw('#swCoach', cfg.coach); sw('#swThreats', cfg.threats); sw('#swCoach2', cfg.coach); sw('#swLive2', cfg.live);
  var sb = $('#btnSound'); sb.setAttribute('aria-pressed', String(S.sound)); sb.innerHTML = App.ic(S.sound ? 'vol' : 'mute');
  $('#coachSettings').hidden = !ai || !cfg.coach;
  $('#hintBar').hidden = !Live().enabled();
};

/* ---------- eventos ---------- */
function toggleCfg(key, value) {
  cfg[key] = value; App.saveCfg(key);
  if (key === 'live') { if (value) Live().focus(S.view); else if (!cfg.coach) Live().stop(); }
  if (key === 'coach') {
    if (value) { Live().focus(S.view); App.coach.welcome(); } else { App.coach.cancelPrompt(); S.card = null; }
    if (!value && !cfg.live) Live().stop();
    S.arrowsExtra = [];
  }
  UI.refresh();
}
document.addEventListener('click', function (e) {
  var gr = e.target.closest('#graph'); if (gr) { App.review.graphClick(e.clientX, gr); return; }
  var t = e.target.closest('button'); if (!t) return;
  var g = t.closest('[data-key]');
  if (g && t.dataset.v !== undefined) {
    var k = g.dataset.key, v = t.dataset.v;
    cfg[k] = (k === 'level' || k === 'tc') ? +v : v; App.saveCfg(k);
    if (k === 'coachLevel') UI.syncCfg(); else UI.syncCfg();
    return;
  }
  if (t.dataset.tab) { UI.setTab(t.dataset.tab); return; }
  if (t.dataset.ply) { App.game.nav(+t.dataset.ply); return; }
  var a = t.dataset.act; if (!a) return;
  if (a.indexOf('coach-') === 0) { App.coach.act(a); return; }
  if (a.indexOf('review-') === 0 || a.indexOf('retry-') === 0) { App.review.act(a); return; }
  var G = App.game;
  switch (a) {
    case 'first': G.nav(0); break;
    case 'prev': G.nav(S.view - 1); break;
    case 'next': G.nav(S.view + 1); break;
    case 'last': G.nav(S.plies.length); break;
    case 'flip': G.flip(); break;
    case 'undo': G.undo(); break;
    case 'draw': S.confirm = null; G.offerDraw(); break;
    case 'resign': S.confirm = 'resign'; UI.renderControls(); break;
    case 'doresign': S.confirm = null; G.finish(S.mode === 'ai' ? S.human ^ 1 : S.pos.turn ^ 1, 'resign'); break;
    case 'acceptdraw': S.confirm = null; G.finish(-1, 'agreement'); break;
    case 'cancelconfirm': S.confirm = null; UI.renderControls(); break;
    case 'newtab': UI.hideResult(); UI.setTab('new'); break;
    case 'infotab': UI.setTab('info'); break;
    case 'start': G.start(); break;
    case 'rematch':
      if (S.mode === 'ai') { cfg.color = S.human === 0 ? 'black' : 'white'; App.saveCfg('color'); }
      G.start(S.startFen === START ? '' : S.startFen); break;
    case 'dismiss': UI.hideResult(); break;
    case 'openreview': UI.hideResult(); UI.setTab('review'); if (S.review.state !== 'done') App.review.start(); break;
    case 'sound': S.sound = !S.sound; App.store.set('sound', S.sound); UI.syncCfg(); if (S.sound) App.sfx('start'); break;
    case 'hint': App.coach.hint(); break;
    case 'showbest': App.coach.showBest(); break;
    case 'copyfen': copyText($('#fenOut').value, $('#fenOut')); break;
    case 'copypgn': copyText($('#pgnOut').value, $('#pgnOut')); break;
    case 'loadfen':
      var err = G.start($('#fenIn').value.trim());
      $('#fenErr').textContent = err ? 'FEN inválido: ' + err : '';
      if (!err) $('#fenIn').value = '';
      break;
  }
});
function bindSwitch(id, fn) { $(id).addEventListener('click', function () { fn($(id).getAttribute('aria-checked') !== 'true'); }); }
bindSwitch('#swSound', function (v) { S.sound = v; App.store.set('sound', v); UI.syncCfg(); if (v) App.sfx('start'); });
bindSwitch('#swEval', function (v) { toggleCfg('live', v); });
bindSwitch('#swLive2', function (v) { toggleCfg('live', v); });
bindSwitch('#swCoach', function (v) { toggleCfg('coach', v); });
bindSwitch('#swCoach2', function (v) { toggleCfg('coach', v); });
bindSwitch('#swThreats', function (v) { cfg.threats = v; App.saveCfg('threats'); App.game.refreshBoard(); UI.syncCfg(); });

function copyText(txt, input) {
  var done = function () { App.board.toast('Copiado.'); };
  var fallback = function () { input.focus(); input.select(); App.board.toast('Selecionado: use Ctrl+C para copiar.'); };
  try { navigator.clipboard.writeText(txt).then(done, fallback); } catch (e) { fallback(); }
}
document.addEventListener('keydown', function (e) {
  var tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || e.ctrlKey || e.metaKey || e.altKey) return;
  var G = App.game;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { G.nav(S.view - 1); e.preventDefault(); }
  else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { G.nav(S.view + 1); e.preventDefault(); }
  else if (e.key === 'Home') { G.nav(0); e.preventDefault(); }
  else if (e.key === 'End') { G.nav(S.plies.length); e.preventDefault(); }
  else if (e.key === 'f' || e.key === 'F') G.flip();
  else if (e.key === 'h' || e.key === 'H') App.coach.hint();
  else if (e.key === 'Escape') { if (App.board.hasPromo()) App.board.cancelPromo(); else App.board.clearSelection(); }
});
})();
