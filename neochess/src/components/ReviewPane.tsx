/* Aba de revisão: precisão, gráfico, detalhe do lance e contagem por classificação. */
import { BAD_RANK, CLS, CLS_ORDER } from '../app/cls';
import { verdictText } from '../app/coach-text';
import { cfg, REVIEW_PRESETS, setCfg, type ReviewDepth } from '../app/config';
import { engineMode, poolSize } from '../app/engine-client';
import { nav } from '../app/game';
import { positionAt, whiteScore } from '../app/live';
import { cancelReview, jump, retry, showReviewBest, startReview } from '../app/review';
import { S } from '../app/state';
import { emit, useGame } from '../app/store';
import type { ReviewSummary } from '../app/types';
import { Choices } from './controls';
import { Badge, Icon } from './icons';

function Presets() {
  return (
    <Choices value={cfg.reviewDepth} onChange={(v) => { setCfg('reviewDepth', v); emit(); }}
      options={(Object.keys(REVIEW_PRESETS) as ReviewDepth[]).map((k) => ({ value: k, label: REVIEW_PRESETS[k].label }))} />
  );
}

function Graph() {
  const N = S.plies.length, W = 300, H = 84;
  if (N < 1) return null;
  const pts = Array.from({ length: N + 1 }, (_, k) => {
    const s = whiteScore(k);
    return [k / N * W, H - (s === null ? 50 : Chess.Judge.winPct(s)) / 100 * H];
  });
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const cx = (S.view / N * W).toFixed(1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Gráfico da avaliação ao longo da partida"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        nav(Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * N));
      }}>
      <rect className="g-bg" width={W} height={H} />
      <path className="g-area" d={`${line} L${W} ${H} L0 ${H}Z`} />
      <line className="g-mid" x1="0" x2={W} y1={H / 2} y2={H / 2} />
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

/* o texto do treinador fala "você"; para o outro lado troca pelo sujeito certo */
function neutral(text: string, color: number) {
  const subject = S.mode === 'ai' ? (color === S.human ? null : 'O computador') : color === 0 ? 'As brancas' : 'As pretas';
  if (!subject) return text;
  return text.replace(/\bVocê\b/g, subject).replace(/\bvocê\b/g, subject.toLowerCase())
             .replace(/^Sua /, 'A ').replace(/^Seu /, 'O ').replace(/\. Sua /g, '. A ').replace(/\. Seu /g, '. O ');
}

function Detail() {
  const k = S.view, c = S.cls[k], ply = S.plies[k - 1];
  if (!c || !ply) return <p className="note">Selecione um lance na lista, ou clique no gráfico, para ver a análise dele.</p>;
  const before = S.an[k - 1];
  const best = before && before.best ? positionAt(k - 1).san(before.best) : '';
  const bad = (BAD_RANK[c.cls] ?? 0) >= 1, mine = S.mode === 'pvp' || ply.color === S.human;
  return (
    <>
      <div className="rv-head"><Badge cls={c.cls} /><b>{ply.san}</b><span>{CLS[c.cls].label}</span></div>
      <p className="rv-text">{neutral(verdictText(k).text, ply.color)}</p>
      <div className="rv-eval">{Chess.Judge.fmt(whiteScore(k - 1))} <span>→</span> {Chess.Judge.fmt(whiteScore(k))}</div>
      <div className="rv-actions">
        {best && !['best', 'brilliant', 'great'].includes(c.cls) && (
          <button className="btn sm" onClick={() => showReviewBest(k)}><Icon name="target" />Melhor: {best}</button>
        )}
        {bad && mine && <button className="btn sm primary-lite" onClick={() => retry(k)}><Icon name="retry" />Tentar de novo</button>}
      </div>
    </>
  );
}

function Summary({ summary }: { summary: ReviewSummary }) {
  const who = (c: number) => (S.mode === 'ai' ? (c === S.human ? 'Você' : 'Computador') : c === 0 ? 'Brancas' : 'Pretas');
  const acc = (a: number | null) => (a === null ? '—' : a.toFixed(1).replace('.', ','));
  return (
    <>
      <div className="acc">
        <div className="acc-c"><span>{who(0)} · brancas</span><b>{acc(summary.acc[0])}</b><i>precisão</i></div>
        <div className="acc-c dark"><span>{who(1)} · pretas</span><b>{acc(summary.acc[1])}</b><i>precisão</i></div>
      </div>
      <div className="graph"><Graph /></div>
      <div className="rv-card"><Detail /></div>
      <div className="rv-nav">
        <button className="btn sm" onClick={() => jump(-1)}><Icon name="prev" />Erro anterior</button>
        <button className="btn sm" onClick={() => jump(1)}>Próximo erro<Icon name="next" /></button>
      </div>
      <table className="cnt">
        <thead><tr><th /><th>Brancas</th><th>Pretas</th></tr></thead>
        <tbody>
          {CLS_ORDER.map((k) => {
            const a = summary.counts[0][k] || 0, b = summary.counts[1][k] || 0;
            return <tr key={k} className={a + b ? '' : 'zero'}><td><Badge cls={k} /><span>{CLS[k].label}</span></td><td>{a}</td><td>{b}</td></tr>;
          })}
        </tbody>
      </table>
      <div className="rv-foot"><button className="btn sm" onClick={startReview}>Analisar de novo</button><Presets /></div>
    </>
  );
}

export function ReviewPane() {
  useGame();
  const r = S.review, n = S.plies.length, main = engineMode() === 'main';
  if (S.tab !== 'review') return null;
  return (
    <div className="form">
      {r.state === 'idle' && (
        <>
          <p className="rv-intro">O motor analisa cada posição da partida e classifica seus lances: brilhante, ótimo, melhor, excelente, bom, imprecisão, erro e erro grave.</p>
          <div className="field">
            <span className="lbl">Profundidade</span>
            <Presets />
            <div className="lvl-hint">Rápida leva alguns segundos; profunda é mais precisa e demora cerca de {main ? 'bem' : '3 a 4 vezes'} mais.</div>
          </div>
          <button className="btn primary" disabled={n < 1} onClick={startReview}>Analisar partida</button>
          {n < 1 && <p className="note">Jogue alguns lances primeiro.</p>}
          {main && <p className="note">Web Workers indisponíveis neste navegador: a análise vai rodar na thread principal e será menos profunda.</p>}
        </>
      )}
      {r.state === 'running' && (
        <>
          <p className="rv-intro">Analisando a partida com {Math.max(1, poolSize())} worker(s)…</p>
          <div className="prog"><i style={{ width: (r.total ? Math.round(r.done / r.total * 100) : 0) + '%' }} /></div>
          <div className="prog-t">{r.done} de {r.total} posições</div>
          <button className="btn" onClick={cancelReview}>Cancelar</button>
        </>
      )}
      {r.state === 'done' && r.summary && <Summary summary={r.summary} />}
    </div>
  );
}
