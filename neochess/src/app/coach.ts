/* Treinador: comenta os lances, avisa de ameaças, dá dicas e oferece "tentar de novo". */
import { loc, t, tr } from '../i18n';
import { toast } from './board-model';
import { BAD_RANK } from './cls';
import { cpuMoveText, hintMove, hintPiece, problemText, threatsText, verdictText } from './coach-text';
import { cfg } from './config';
import { isLive, refreshBoard } from './game';
import { focus, liveEnabled, positionAt } from './live';
import { openingName } from './opening';
import { sfx } from './sound';
import { S } from './state';
import { emit } from './store';
import type { Analysis, Arrow, Card, FeedItem, MoveClass } from './types';

export type Decision = 'continue' | 'retry' | 'stale';
let prompt: null | { n: number; resolve: (d: Decision) => void } = null;
let threatCache = { key: '', list: [] as ChessNS.Capture[] };

export const coachEnabled = () => cfg.coach && S.mode === 'ai';
const strict = () => cfg.coachStyle === 'strict';

export function setCard(card: Card) { S.card = card; emit(); }
const clearCard = () => { S.card = null; emit(); };
function pushFeed(item: FeedItem) { S.feed.push(item); if (S.feed.length > 80) S.feed.shift(); }

export function welcome() {
  if (!coachEnabled()) { S.card = null; return; }
  setCard({ kind: 'info', title: loc(() => t().coach.title), text: loc(() => t().coach.welcome) });
}

/* selo de erro durante a partida só aparece se o treinador avisou sobre o lance */
export function badgeVisible(n: number) {
  const c = S.cls[n];
  if (!c) return false;
  if (!coachEnabled() || strict() || S.over || S.review.state === 'done') return true;
  // avisado com problema mas classificado como bom: não mostra selo positivo ao lado do aviso
  return BAD_RANK[c.cls] ? c.flagged !== false : !c.flagged;
}

/* o lance n traz um problema concreto? (ver engine/coach.js) */
function problemOf(n: number, cls: MoveClass) {
  const before = S.an[n - 1], after = S.an[n];
  if (!before || !after || ['book', 'forced', 'brilliant', 'great'].includes(cls.cls)) return null;
  return Chess.Coach.problem({
    pos: positionAt(n - 1), move: S.plies[n - 1].m, bestMove: before.best, bestPv: before.pv, replyPv: after.pv,
    beforeScore: before.score, afterScore: -after.score, style: cfg.coachStyle,
  });
}

/* veredito de um lance; só pede decisão quando "gating" e há um problema */
export function onVerdict(n: number, cls: MoveClass | null, gating: boolean): Promise<Decision> {
  if (!cls || !coachEnabled()) return Promise.resolve('continue');
  const ply = S.plies[n - 1];
  if (ply.color === S.human) {
    const problem = problemOf(n, cls);
    const bad = !!problem || (strict() && !!BAD_RANK[cls.cls]);
    cls.flagged = bad;
    /* sem problema, o treinador fica quieto (exceto no exigente e para elogiar lances notáveis) */
    if (!bad && !strict() && cls.cls !== 'brilliant' && cls.cls !== 'great') { clearCard(); return Promise.resolve('continue'); }
    const say = () => (problem ? problemText(n, problem) : verdictText(n));
    const title = loc(() => say().title), text = loc(() => say().text);
    const shown = problem && !BAD_RANK[cls.cls] ? 'inaccuracy' : cls.cls;
    pushFeed({ n, who: 'you', san: ply.san, cls: shown, text });
    const base = { who: 'you' as const, n, cls: shown, san: ply.san, title, text };
    if (gating && bad) {
      sfx('bad');
      return new Promise<Decision>((resolve) => {
        prompt = { n, resolve };
        setCard({
          ...base, kind: 'mistake',
          actions: [
            { act: () => resolvePrompt('retry'), label: loc(() => t().coach.retry), primary: true },
            { act: showPromptBest, label: loc(() => t().coach.seeBest) },
            { act: () => resolvePrompt('continue'), label: loc(() => t().coach.keep) },
          ],
        });
      });
    }
    if (bad) sfx('bad'); else if (cls.cls === 'brilliant' || cls.cls === 'great') sfx('good');
    setCard({ ...base, kind: 'verdict' });
    return Promise.resolve('continue');
  }
  /* lance do computador: comenta erro dele e ameaças contra você */
  const v = cpuMoveText(n);
  const th = (S.over || S.pos.turn !== S.human) ? [] : Chess.Explain.threatsAgainst(S.pos, S.human);
  const threatening = th.length > 0;
  cls.flagged = !!v;
  if (!v && !threatening && !strict()) {
    if (!(S.card?.who === 'you' && S.card.n === n - 1)) clearCard();   // mantém o elogio ao seu lance
    return Promise.resolve('continue');
  }
  const body = () => {
    let text = cpuMoveText(n)?.text ?? '';
    if (!v && strict()) {
      const name = cls.cls === 'book' ? openingName() : null;
      text = name ? t().coach.opening(name) : t().coach.played(ply.san, t().cls[cls.cls]);
    }
    if (threatening) text = (text ? text + ' ' : '') + threatsText(th, !!text);
    return text;
  };
  const title = loc(() => cpuMoveText(n)?.title ?? (threatening ? t().coach.attention : t().coach.computerMove(ply.san)));
  const text = loc(body);
  if (!S.over) pushFeed({ n, who: 'cpu', san: ply.san, cls: cls.cls, text });
  setCard({ kind: v || threatening ? 'alert' : 'verdict', who: 'cpu', face: !v && threatening ? '😬' : null, n, cls: cls.cls, san: ply.san, title, text });
  return Promise.resolve('continue');
}

export function cancelPrompt() { if (prompt) { const p = prompt; prompt = null; p.resolve('stale'); } }
function resolvePrompt(v: Decision) { if (prompt) { const p = prompt; prompt = null; S.card = null; p.resolve(v); emit(); } }

export function afterTakeback() {
  setCard({ kind: 'info', title: loc(() => t().coach.againTitle), text: loc(() => t().coach.againText) });
}

function showPromptBest() {
  if (!prompt) { showBest(); return; }
  const n = prompt.n, before = S.an[n - 1];
  if (!before || !before.best || !S.card) return;
  const f = Chess.Explain.moveFacts(positionAt(n - 1), before.best);
  S.arrowsExtra = [{ from: f.from, to: f.to, kind: 'best' }];
  const old = S.card.text;
  if (!tr(old).includes(f.san)) S.card.text = loc(() => tr(old) + ' ' + t().coach.best(f.san));
  refreshBoard(); emit();
}

function threats() {
  const key = S.pos.toFen();
  if (threatCache.key !== key) threatCache = { key, list: Chess.Explain.threatsAgainst(S.pos, S.human) };
  return threatCache.list;
}
/* setas que o tabuleiro deve desenhar agora */
export function arrows() {
  const out: Arrow[] = S.arrowsExtra.slice();
  if (coachEnabled() && cfg.threats && S.pos && S.view === S.plies.length && !S.over && S.pos.turn === S.human && !S.retry && !S.awaiting) {
    threats().slice(0, 3).forEach((t) => out.push({ from: t.from, to: t.to, kind: 'threat' }));
  }
  return out;
}
export const marks = () => (S.hintMark !== null ? [{ sq: S.hintMark, kind: 'hintfrom' }] : []);

/* melhor lance atual segundo a análise ao vivo; tenta de novo enquanto a engine não respondeu */
function currentBest(cb: (e: Analysis, n: number) => void, tries = 0) {
  const n = S.plies.length, e = S.an[n];
  if (e && e.best && e.depth >= 6) { cb(e, n); return; }
  focus(n);
  if (tries > 12) { toast(t().coach.stillAnalysing); return; }
  setTimeout(() => { if (S.plies.length === n && !S.over) currentBest(cb, tries + 1); }, 450);
}
export function hint() {
  if (S.over || !isLive() || S.awaiting) return;
  if (!liveEnabled()) { toast(t().coach.needLive); return; }
  currentBest((e, n) => {
    const f = Chess.Explain.moveFacts(positionAt(n), e.best);
    if (S.hint.k !== n) S.hint = { level: 0, k: n };
    S.hint.level++;
    if (S.hint.level === 1) {
      S.arrowsExtra = []; S.hintMark = f.from;
      setCard({ kind: 'hint', title: loc(() => t().coach.hint), text: loc(() => hintPiece(f) + ' ' + t().coach.askAgain) });
    } else {
      S.hintMark = null; S.arrowsExtra = [{ from: f.from, to: f.to, kind: 'hint' }];
      setCard({ kind: 'hint', title: loc(() => t().coach.hint), text: loc(() => hintMove(f)) });
    }
    refreshBoard(); emit();
  });
}
export function showBest() {
  if (S.over || !isLive()) return;
  if (S.arrowsExtra.length) { S.arrowsExtra = []; S.hintMark = null; refreshBoard(); emit(); return; }
  currentBest((e, n) => {
    const f = Chess.Explain.moveFacts(positionAt(n), e.best);
    S.arrowsExtra = [{ from: f.from, to: f.to, kind: 'best' }]; S.hintMark = null;
    refreshBoard(); emit();
  });
}
