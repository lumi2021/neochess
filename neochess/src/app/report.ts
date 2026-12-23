/* Resumo da revisão: fases, precisão por fase e momentos da partida. */
import { getLang, loc, t, type Text } from '../i18n';
import { BAD_RANK } from './cls';
import { S } from './state';
import type { ClsName, Moment, Phase, PhaseReport } from './types';

export const PHASES: Phase[] = ['opening', 'middle', 'end'];
const KEY_GAP = 0.08;   // quanto a 2ª melhor opção precisa ser pior para o "melhor lance" contar como momento
const MIN_GOOD = 3;

/* de quem a revisão mostra a análise: -1 = dos dois. Contra o computador, o padrão é só o jogador */
export const reviewSide = () => S.reviewSide ?? (S.mode === 'ai' ? S.human : -1);
export function isAnalyzed(k: number) {
  if (S.review.state !== 'done') return true;
  const side = reviewSide();
  return side < 0 || S.plies[k - 1]?.color === side;
}
/* momentos que aparecem com os filtros atuais (os informativos valem para os dois lados) */
export function visibleMoments() {
  const list = S.review.summary?.moments ?? [];
  return list.filter((m) => (S.momentFilter === 'all' || m.tone === S.momentFilter) && (m.tone === 'info' || isAnalyzed(m.k)));
}

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

/* selo que resume a precisão de uma fase */
export function phaseGrade(acc: number): ClsName {
  return acc >= 90 ? 'best' : acc >= 80 ? 'excellent' : acc >= 70 ? 'good' : acc >= 60 ? 'inaccuracy' : acc >= 45 ? 'mistake' : 'blunder';
}

export function bookPlies() {
  let n = 0;
  while (S.cls[n + 1]?.cls === 'book') n++;
  return n;
}

export function buildPhases(): PhaseReport {
  const n = S.plies.length;
  const { middle, end } = Chess.Report.phases(S.startFen, S.plies.map((p) => p.m), bookPlies());
  const of: Phase[] = [];
  const acc: Record<Phase, number[][]> = { opening: [[], []], middle: [[], []], end: [[], []] };
  for (let k = 1; k <= n; k++) {
    const phase: Phase = end !== null && k >= end ? 'end' : middle !== null && k >= middle ? 'middle' : 'opening';
    of[k] = phase;
    const c = S.cls[k];
    if (c) acc[phase][S.plies[k - 1].color].push(c.accuracy);
  }
  return {
    of, middle, end,
    acc: { opening: acc.opening.map(avg), middle: acc.middle.map(avg), end: acc.end.map(avg) },
  };
}

/* quanto o melhor lance era superior à 2ª opção (0..1) */
function gap(k: number) {
  const e = S.an[k - 1];
  if (!e?.second) return 0;
  return (Chess.Judge.winPct(e.score) - Chess.Judge.winPct(e.second.score)) / 100;
}

export function buildMoments(phases: PhaseReport): Moment[] {
  const n = S.plies.length, out: Moment[] = [];
  const spare: { k: number; gap: number }[] = [];
  const book = bookPlies();
  if (S.startFen === Chess.START_FEN) {
    const sans = S.plies.slice(0, Math.max(1, book)).map((p) => p.san);
    const title: Text = loc(() => t().review.openingMoment(Chess.Book.name(sans, getLang()) ?? ''));
    out.push({ k: Math.max(1, book), tone: 'info', cls: book ? 'book' : undefined, title });
  }
  for (let k = 1; k <= n; k++) {
    const c = S.cls[k];
    if (!c) continue;
    if (k === phases.middle) out.push({ k, tone: 'info', title: loc(() => t().review.middleStarts) });
    if (k === phases.end) out.push({ k, tone: 'info', title: loc(() => t().review.endStarts) });
    if (c.cls === 'brilliant') out.push({ k, tone: 'good', cls: c.cls, title: loc(() => t().review.brilliantMoment) });
    else if (c.cls === 'great') out.push({ k, tone: 'good', cls: c.cls, title: loc(() => t().review.greatMoment) });
    else if (c.cls === 'best') {
      const g = gap(k), prev = S.plies[k - 2];
      const recapture = !!prev?.cap && ((prev.m >> 6) & 63) === ((S.plies[k - 1].m >> 6) & 63);
      if (recapture) continue;
      if (g >= KEY_GAP) out.push({ k, tone: 'good', cls: c.cls, title: loc(() => t().review.criticalMoment) });
      else spare.push({ k, gap: g });
    } else if ((BAD_RANK[c.cls] ?? 0) >= 2) {
      out.push({ k, tone: 'bad', cls: c.cls, title: loc(() => t().cls[c.cls]) });
    }
  }
  /* lado sem lances de destaque: completa com os melhores lances mais exigentes */
  spare.sort((a, b) => b.gap - a.gap);
  for (const color of [0, 1]) {
    const mine = (k: number) => S.plies[k - 1].color === color;
    const missing = MIN_GOOD - out.filter((m) => m.tone === 'good' && mine(m.k)).length;
    spare.filter((x) => mine(x.k)).slice(0, Math.max(0, missing)).forEach(({ k }) => out.push({ k, tone: 'good', cls: 'best', title: loc(() => t().review.bestMoment) }));
  }
  if (n && S.over) {
    const { winner, kind } = S.over;
    out.push({ k: n, tone: 'info', title: loc(() => t().review.gameEnd(winner, kind)) });
  } else if (n) out.push({ k: n, tone: 'info', title: loc(() => t().review.lastAnalysed) });
  return out.sort((a, b) => a.k - b.k);
}
