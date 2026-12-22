/* Treinador: comenta os lances, avisa de ameaças, dá dicas e oferece "tentar de novo". */
import { toast } from './board-model';
import { BAD_RANK, CLS } from './cls';
import { cpuMoveText, hintMove, hintPiece, threatsText, verdictText } from './coach-text';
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
const rankNeeded = () => ({ inaccuracy: 1, mistake: 2, blunder: 3 })[cfg.coachLevel] || 2;

export function setCard(card: Card) { S.card = card; emit(); }
function pushFeed(item: FeedItem) { S.feed.push(item); if (S.feed.length > 80) S.feed.shift(); }

export function welcome() {
  if (!coachEnabled()) { S.card = null; return; }
  setCard({ kind: 'info', title: 'Treinador', text: 'Vou comentar seus lances, avisar de ameaças e deixar você tentar de novo quando errar. Boa partida!' });
}

/* veredito de um lance; só pede decisão quando "gating" e o erro é grave o bastante */
export function onVerdict(n: number, cls: MoveClass | null, gating: boolean): Promise<Decision> {
  if (!cls || !coachEnabled()) return Promise.resolve('continue');
  const ply = S.plies[n - 1], bad = BAD_RANK[cls.cls] || 0;
  if (ply.color === S.human) {
    const v = verdictText(n);
    pushFeed({ n, who: 'you', san: ply.san, cls: cls.cls, text: v.text });
    const base = { who: 'you' as const, n, cls: cls.cls, san: ply.san, title: v.title, text: v.text };
    if (gating && bad >= rankNeeded()) {
      sfx('bad');
      return new Promise<Decision>((resolve) => {
        prompt = { n, resolve };
        setCard({
          ...base, kind: 'mistake',
          actions: [
            { act: () => resolvePrompt('retry'), label: 'Tentar de novo', primary: true },
            { act: showPromptBest, label: 'Ver melhor lance' },
            { act: () => resolvePrompt('continue'), label: 'Continuar assim' },
          ],
        });
      });
    }
    sfx(bad ? 'bad' : (cls.cls === 'brilliant' || cls.cls === 'great') ? 'good' : 'move');
    setCard({ ...base, kind: 'verdict' });
    return Promise.resolve('continue');
  }
  /* lance do computador: comenta erro dele e ameaças contra você */
  const v = cpuMoveText(n);
  let text = v ? v.text : '';
  const title = v ? v.title : 'Computador: ' + ply.san;
  const th = (S.over || S.pos.turn !== S.human) ? [] : Chess.Explain.threatsAgainst(S.pos, S.human);
  const thText = threatsText(th);
  if (!v) {
    text = CLS[cls.cls].label === 'Teórico' && openingName()
      ? 'Abertura: ' + openingName() + '.'
      : 'Jogou ' + ply.san + ' (' + CLS[cls.cls].label.toLowerCase() + ').';
  }
  if (thText) text += ' ' + thText;
  if (!S.over) pushFeed({ n, who: 'cpu', san: ply.san, cls: cls.cls, text });
  setCard({ kind: v || thText ? 'alert' : 'verdict', who: 'cpu', face: !v && thText ? '😬' : null, n, cls: cls.cls, san: ply.san, title, text });
  return Promise.resolve('continue');
}

export function cancelPrompt() { if (prompt) { const p = prompt; prompt = null; p.resolve('stale'); } }
function resolvePrompt(v: Decision) { if (prompt) { const p = prompt; prompt = null; S.card = null; p.resolve(v); emit(); } }

export function afterTakeback() {
  setCard({ kind: 'info', title: 'Tente de novo', text: 'Lance desfeito. Procure uma alternativa melhor. Se precisar, peça uma dica.' });
}

function showPromptBest() {
  if (!prompt) { showBest(); return; }
  const n = prompt.n, before = S.an[n - 1];
  if (!before || !before.best || !S.card) return;
  const f = Chess.Explain.moveFacts(positionAt(n - 1), before.best);
  S.arrowsExtra = [{ from: f.from, to: f.to, kind: 'best' }];
  S.card.text = S.card.text.replace(/ ?Melhor: .*$/, '') + ' Melhor: ' + f.san + '.';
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
  if (tries > 12) { toast('O motor ainda está analisando. Tente de novo em instantes.'); return; }
  setTimeout(() => { if (S.plies.length === n && !S.over) currentBest(cb, tries + 1); }, 450);
}
export function hint() {
  if (S.over || !isLive() || S.awaiting) return;
  if (!liveEnabled()) { toast('Ligue a análise em tempo real para pedir dicas.'); return; }
  currentBest((e, n) => {
    const f = Chess.Explain.moveFacts(positionAt(n), e.best);
    if (S.hint.k !== n) S.hint = { level: 0, k: n };
    S.hint.level++;
    if (S.hint.level === 1) {
      S.arrowsExtra = []; S.hintMark = f.from;
      setCard({ kind: 'hint', title: 'Dica', text: hintPiece(f) + ' Peça de novo para ver o lance.' });
    } else {
      S.hintMark = null; S.arrowsExtra = [{ from: f.from, to: f.to, kind: 'hint' }];
      setCard({ kind: 'hint', title: 'Dica', text: hintMove(f) });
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
