/* Treinador: comenta os lances, avisa de ameaças, dá dicas e oferece "tentar de novo" quando você erra.
   O cartão atual fica em S.card e o histórico em S.feed (a tela é desenhada por js/app/ui.js). */
(function () {
'use strict';
var App = window.App, S = App.S, cfg = App.cfg, E = Chess.Explain, T = App.coachText;
var Coach = App.coach = {};
var prompt = null, threatCache = { key: '', list: [] };

Coach.enabled = function () { return cfg.coach && S.mode === 'ai'; };
function rankNeeded() { return { inaccuracy: 1, mistake: 2, blunder: 3 }[cfg.coachLevel] || 2; }

function setCard(card) { S.card = card; if (App.ui) App.ui.renderCoach(); }
function pushFeed(item) { S.feed.push(item); if (S.feed.length > 80) S.feed.shift(); }

Coach.welcome = function () {
  if (!Coach.enabled()) { S.card = null; return; }
  setCard({ kind: 'info', title: 'Treinador', text: 'Vou comentar seus lances, avisar de ameaças e deixar você tentar de novo quando errar. Boa partida!' });
};
Coach.reset = function () { S.card = null; S.feed = []; };

/* ---------- veredito de um lance ---------- */
/* devolve uma Promise: 'continue' | 'retry' (só pede decisão quando "gating" e o erro é grave o bastante) */
Coach.onVerdict = function (n, cls, gating) {
  if (!cls || !Coach.enabled()) return Promise.resolve('continue');
  var ply = S.plies[n - 1], byHuman = ply.color === S.human, v, bad = App.BAD_RANK[cls.cls] || 0;
  if (byHuman) {
    v = T.verdict(n);
    pushFeed({ n: n, who: 'you', san: ply.san, cls: cls.cls, text: v.text });
    if (gating && bad >= rankNeeded()) {
      App.sfx('bad');
      return new Promise(function (resolve) {
        prompt = { n: n, resolve: resolve, ply: ply };
        setCard({ kind: 'mistake', who: 'you', n: n, cls: cls.cls, san: ply.san, title: v.title, text: v.text,
                  actions: [{ act: 'coach-retry', label: 'Tentar de novo', primary: true }, { act: 'coach-best', label: 'Ver melhor lance' }, { act: 'coach-continue', label: 'Continuar assim' }] });
      });
    }
    App.sfx(bad ? 'bad' : (cls.cls === 'brilliant' || cls.cls === 'great') ? 'good' : 'move');
    setCard({ kind: 'verdict', who: 'you', n: n, cls: cls.cls, san: ply.san, title: v.title, text: v.text });
    return Promise.resolve('continue');
  }
  /* lance do computador: comenta erro dele e ameaças contra você */
  v = T.cpuMove(n);
  var text = v ? v.text : '', title = v ? v.title : 'Computador: ' + ply.san;
  var pos = S.pos, th = (S.over || S.pos.turn !== S.human) ? [] : E.threatsAgainst(pos, S.human);
  var thText = T.threats(th);
  if (!v) text = App.CLS[cls.cls].label === 'Teórico' && App.openingName() ? 'Abertura: ' + App.openingName() + '.' : 'Jogou ' + ply.san + ' (' + App.CLS[cls.cls].label.toLowerCase() + ').';
  if (thText) text += ' ' + thText;
  if (!S.over) pushFeed({ n: n, who: 'cpu', san: ply.san, cls: cls.cls, text: text });
  setCard({ kind: v || thText ? 'alert' : 'verdict', who: 'cpu', face: !v && thText ? '😬' : null, n: n, cls: cls.cls, san: ply.san, title: title, text: text });
  return Promise.resolve('continue');
};

Coach.cancelPrompt = function () { if (prompt) { var p = prompt; prompt = null; p.resolve('stale'); } };
function resolvePrompt(v) { if (prompt) { var p = prompt; prompt = null; S.card = null; p.resolve(v); App.ui.renderCoach(); } }

/* depois de desfazer o lance a pedido do treinador */
Coach.afterTakeback = function () {
  setCard({ kind: 'info', title: 'Tente de novo', text: 'Lance desfeito. Procure uma alternativa melhor. Se precisar, peça uma dica.' });
};

/* botões do cartão do treinador */
Coach.act = function (act) {
  if (act === 'coach-retry') resolvePrompt('retry');
  else if (act === 'coach-continue') resolvePrompt('continue');
  else if (act === 'coach-best') {
    if (!prompt) { Coach.showBest(); return; }
    var n = prompt.n, before = S.an[n - 1];
    if (!before || !before.best) return;
    var p0 = App.live.positionAt(n - 1), f = E.moveFacts(p0, before.best);
    S.arrowsExtra = [{ from: f.from, to: f.to, kind: 'best' }];
    S.card.text = S.card.text.replace(/ ?Melhor: .*$/, '') + ' Melhor: ' + f.san + '.';
    S.card.hint = true;
    App.game.refreshBoard(); App.ui.renderCoach();
  }
};

/* ---------- ameaças, dicas ---------- */
function threats() {
  var key = S.pos.toFen();
  if (threatCache.key !== key) threatCache = { key: key, list: E.threatsAgainst(S.pos, S.human) };
  return threatCache.list;
}
/* setas que o tabuleiro deve desenhar agora */
Coach.arrows = function () {
  var out = S.arrowsExtra.slice();
  if (Coach.enabled() && cfg.threats && S.pos && S.view === S.plies.length && !S.over && S.pos.turn === S.human && !S.retry && !S.awaiting) {
    threats().slice(0, 3).forEach(function (t) { out.push({ from: t.from, to: t.to, kind: 'threat' }); });
  }
  return out;
};
Coach.marks = function () { return S.hintMark ? [{ sq: S.hintMark, kind: 'hintfrom' }] : []; };

/* melhor lance atual segundo a análise ao vivo; tenta de novo enquanto o motor ainda não respondeu */
function currentBest(cb, tries) {
  var n = S.plies.length, e = S.an[n];
  if (e && e.best && e.depth >= 6) { cb(e, n); return; }
  App.live.focus(n);
  if ((tries || 0) > 12) { App.board.toast('O motor ainda está analisando. Tente de novo em instantes.'); return; }
  setTimeout(function () { if (S.plies.length === n && !S.over) currentBest(cb, (tries || 0) + 1); }, 450);
}
Coach.hint = function () {
  if (S.over || !App.game.isLive() || S.awaiting) return;
  if (!App.live.enabled()) { App.board.toast('Ligue a análise em tempo real para pedir dicas.'); return; }
  currentBest(function (e, n) {
    var p = App.live.positionAt(n), f = E.moveFacts(p, e.best);
    if (S.hint.k !== n) S.hint = { level: 0, k: n };
    S.hint.level++;
    if (S.hint.level === 1) {
      S.arrowsExtra = []; S.hintMark = f.from;
      setCard({ kind: 'hint', title: 'Dica', text: T.hintPiece(f) + ' Peça de novo para ver o lance.' });
    } else {
      S.hintMark = null; S.arrowsExtra = [{ from: f.from, to: f.to, kind: 'hint' }];
      setCard({ kind: 'hint', title: 'Dica', text: T.hintMove(f) });
    }
    App.game.refreshBoard();
  });
};
Coach.showBest = function () {
  if (S.over || !App.game.isLive()) return;
  if (S.arrowsExtra.length) { S.arrowsExtra = []; S.hintMark = null; App.game.refreshBoard(); return; }
  currentBest(function (e, n) {
    var f = E.moveFacts(App.live.positionAt(n), e.best);
    S.arrowsExtra = [{ from: f.from, to: f.to, kind: 'best' }]; S.hintMark = null;
    App.game.refreshBoard();
  });
};
Coach.clearExtras = function () { S.arrowsExtra = []; S.hintMark = null; S.hint = { level: 0, k: -1 }; };
})();
