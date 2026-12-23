/* Resumo da revisão: fases, precisão por fase e momentos da partida. */
import { BAD_RANK } from './cls';
import { REASON } from './config';
import { S } from './state';
import type { ClsName, Moment, Phase, PhaseReport } from './types';

export const PHASE_NAMES: Record<Phase, string> = { opening: 'Abertura', middle: 'Meio-jogo', end: 'Final' };
const KEY_GAP = 0.08;   // quanto a 2ª melhor opção precisa ser pior para o "melhor lance" contar como momento
const MIN_GOOD = 3;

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
    const name = Chess.Book.name(S.plies.slice(0, Math.max(1, book)).map((p) => p.san));
    out.push({ k: Math.max(1, book), tone: 'info', cls: book ? 'book' : undefined, title: name ? 'Abertura: ' + name : 'Início da partida' });
  }
  for (let k = 1; k <= n; k++) {
    const c = S.cls[k];
    if (!c) continue;
    if (k === phases.middle) out.push({ k, tone: 'info', title: 'Começa o meio-jogo' });
    if (k === phases.end) out.push({ k, tone: 'info', title: 'Começa o final' });
    if (c.cls === 'brilliant') out.push({ k, tone: 'good', cls: c.cls, title: 'Lance brilhante' });
    else if (c.cls === 'great') out.push({ k, tone: 'good', cls: c.cls, title: 'Ótimo lance' });
    else if (c.cls === 'best') {
      const g = gap(k), prev = S.plies[k - 2];
      const recapture = !!prev?.cap && ((prev.m >> 6) & 63) === ((S.plies[k - 1].m >> 6) & 63);
      if (recapture) continue;
      if (g >= KEY_GAP) out.push({ k, tone: 'good', cls: c.cls, title: 'Melhor lance num momento crítico' });
      else spare.push({ k, gap: g });
    } else if ((BAD_RANK[c.cls] ?? 0) >= 2) {
      out.push({ k, tone: 'bad', cls: c.cls, title: c.cls === 'miss' ? 'Chance perdida' : c.cls === 'mistake' ? 'Erro' : 'Erro grave' });
    }
  }
  /* partidas sem lances de destaque: completa com os melhores lances mais exigentes */
  const missing = MIN_GOOD - out.filter((m) => m.tone === 'good').length;
  spare.sort((a, b) => b.gap - a.gap).slice(0, Math.max(0, missing)).forEach(({ k }) => out.push({ k, tone: 'good', cls: 'best', title: 'Melhor lance' }));
  if (n && S.over) {
    const how = REASON[S.over.kind];
    const who = S.over.winner === -1 ? 'Empate' : (S.over.winner === 0 ? 'Brancas' : 'Pretas') + ' vencem';
    out.push({ k: n, tone: 'info', title: 'Fim da partida: ' + who + (how ? ' ' + how : '') });
  } else if (n) out.push({ k: n, tone: 'info', title: 'Último lance analisado' });
  return out.sort((a, b) => a.k - b.k);
}
