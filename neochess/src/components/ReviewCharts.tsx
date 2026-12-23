/* Gráficos da revisão: vantagem (avaliação) e precisão ao longo da partida. */
import { useState, type MouseEvent } from 'react';
import { CLS } from '../app/cls';
import { nav } from '../app/game';
import { whiteScore } from '../app/live';
import { S } from '../app/state';
import type { PhaseReport } from '../app/types';

const W = 300, H = 84;
const WINDOW = 5;   // média móvel: últimos lances de cada lado

const plyAt = (e: MouseEvent<SVGSVGElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  return Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * S.plies.length);
};

function PhaseLines({ phases }: { phases: PhaseReport }) {
  const N = S.plies.length;
  return <>{[phases.middle, phases.end].map((k) => (k !== null && k > 1
    ? <line key={k} className="g-phase" x1={(k - 1) / N * W} x2={(k - 1) / N * W} y1="0" y2={H} /> : null))}</>;
}

export function EvalGraph({ phases }: { phases: PhaseReport }) {
  const N = S.plies.length;
  if (N < 1) return null;
  const pts = Array.from({ length: N + 1 }, (_, k) => {
    const s = whiteScore(k);
    return [k / N * W, H - (s === null ? 50 : Chess.Judge.winPct(s)) / 100 * H];
  });
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const cx = (S.view / N * W).toFixed(1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Gráfico da avaliação ao longo da partida" onClick={(e) => nav(plyAt(e))}>
      <rect className="g-bg" width={W} height={H} />
      <path className="g-area" d={`${line} L${W} ${H} L0 ${H}Z`} />
      <line className="g-mid" x1="0" x2={W} y1={H / 2} y2={H / 2} />
      <PhaseLines phases={phases} />
      <path className="g-line" d={line} />
      {pts.map((p, k) => {
        const c = S.cls[k];
        return c && ['blunder', 'mistake', 'miss', 'brilliant', 'great'].includes(c.cls)
          ? <circle key={k} cx={p[0].toFixed(1)} cy={p[1].toFixed(1)} r="2.6" fill={CLS[c.cls].color} /> : null;
      })}
      <line className="g-cur" x1={cx} x2={cx} y1="0" y2={H} />
    </svg>
  );
}

/* precisão recente de um lado depois de cada lance (null enquanto ele não jogou) */
function rolling(color: number) {
  const out: (number | null)[] = [null], last: number[] = [];
  for (let k = 1; k <= S.plies.length; k++) {
    const c = S.cls[k];
    if (c && S.plies[k - 1].color === color) { last.push(c.accuracy); if (last.length > WINDOW) last.shift(); }
    out.push(last.length ? last.reduce((x, y) => x + y, 0) / last.length : null);
  }
  return out;
}

export function AccuracyGraph({ phases }: { phases: PhaseReport }) {
  const [hover, setHover] = useState<number | null>(null);
  const N = S.plies.length;
  if (N < 1) return null;
  const series = [rolling(0), rolling(1)];
  /* a escala começa um pouco abaixo do pior valor, senão as linhas ficam espremidas no topo */
  const lowest = Math.min(100, ...series.flat().filter((v): v is number => v !== null));
  const floor = Math.max(0, Math.min(60, Math.floor((lowest - 10) / 10) * 10));
  const y = (v: number) => (H - 3 - (v - floor) / (100 - floor) * (H - 6)).toFixed(1);
  const path = (s: (number | null)[]) => {
    let d = '';
    s.forEach((v, k) => { if (v !== null) d += (d ? 'L' : 'M') + (k / N * W).toFixed(1) + ' ' + y(v); });
    return d;
  };
  const at = Math.min(N, hover ?? S.view);
  const pct = (v: number | null) => (v === null ? '—' : Math.round(v) + '%');
  return (
    <figure className="accg">
      <figcaption>
        <span className="ttl">Precisão ao longo da partida</span>
        <span className="key"><i className="s0" />Brancas {pct(series[0][at])}</span>
        <span className="key"><i className="s1" />Pretas {pct(series[1][at])}</span>
      </figcaption>
      <div className="graph">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Gráfico da precisão de cada lado ao longo da partida"
          onClick={(e) => nav(plyAt(e))} onMouseMove={(e) => setHover(plyAt(e))} onMouseLeave={() => setHover(null)}>
          <rect className="g-bg" width={W} height={H} />
          {[floor, (floor + 100) / 2, 100].map((v) => <line key={v} className="g-grid" x1="0" x2={W} y1={y(v)} y2={y(v)} />)}
          <PhaseLines phases={phases} />
          <path className="g-s s0" d={path(series[0])} />
          <path className="g-s s1" d={path(series[1])} />
          <line className="g-cur" x1={at / N * W} x2={at / N * W} y1="0" y2={H} />
        </svg>
      </div>
      <div className="accg-foot">Escala de {floor} a 100%, média dos últimos {WINDOW} lances de cada lado · linhas tracejadas separam as fases</div>
    </figure>
  );
}
