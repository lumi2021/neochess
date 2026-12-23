/* Aba de revisão: precisão, gráficos, fases, momentos, detalhe do lance e contagem por classificação. */
import { useState, type ChangeEvent } from 'react';
import { BAD_RANK, CLS_ORDER } from '../app/cls';
import { verdictText } from '../app/coach-text';
import { cfg, REVIEW_PRESETS, setCfg, type ReviewDepth } from '../app/config';
import { engineMode, poolSize } from '../app/engine-client';
import { loadPgn, nav, refresh } from '../app/game';
import { isAnalyzed, PHASES, phaseGrade, reviewSide, visibleMoments } from '../app/report';
import { positionAt, whiteScore } from '../app/live';
import { cancelReview, jump, retry, showReviewBest, startReview } from '../app/review';
import { S } from '../app/state';
import { emit, useGame } from '../app/store';
import type { ReviewSummary } from '../app/types';
import { decimal, fmtEval, t, tr, type Text } from '../i18n';
import { Choices } from './controls';
import { Badge, Icon } from './icons';
import { NavButtons } from './MovesPane';
import { AccuracyGraph, EvalGraph } from './ReviewCharts';

function Presets() {
  return (
    <Choices value={cfg.reviewDepth} onChange={(v) => { setCfg('reviewDepth', v); emit(); }}
      options={(Object.keys(REVIEW_PRESETS) as ReviewDepth[]).map((k) => ({ value: k, label: t().presets[k] }))} />
  );
}

function Detail() {
  const k = S.view, c = S.cls[k], ply = S.plies[k - 1], m = t().review;
  if (!c || !ply) return <p className="note">{m.select}</p>;
  const evals = <div className="rv-eval">{fmtEval(whiteScore(k - 1))} <span>→</span> {fmtEval(whiteScore(k))}</div>;
  if (!isAnalyzed(k)) {
    const other = S.mode === 'ai' ? (ply.color === S.human ? m.yourMove : m.cpuMove) : m.moveOf(ply.color === 0);
    return <><div className="rv-head"><b>{ply.san}</b><span>{other} · {m.notAnalysed}</span></div>{evals}</>;
  }
  const before = S.an[k - 1];
  const best = before && before.best ? positionAt(k - 1).san(before.best) : '';
  const bad = (BAD_RANK[c.cls] ?? 0) >= 1, mine = S.mode === 'pvp' || ply.color === S.human;
  return (
    <>
      <div className="rv-head"><Badge cls={c.cls} /><b>{ply.san}</b><span>{t().cls[c.cls]}</span></div>
      <p className="rv-text">{verdictText(k).text}</p>
      {evals}
      <div className="rv-actions">
        {best && !['best', 'brilliant', 'great'].includes(c.cls) && (
          <button className="btn sm" onClick={() => showReviewBest(k)}><Icon name="target" />{m.bestButton(best)}</button>
        )}
        {bad && mine && <button className="btn sm primary-lite" onClick={() => retry(k)}><Icon name="retry" />{m.retry}</button>}
      </div>
    </>
  );
}

const colorName = (c: number) => (c === 0 ? t().white : t().black);
const columns = () => (reviewSide() < 0 ? [0, 1] : [reviewSide()]);

function Phases({ summary }: { summary: ReviewSummary }) {
  const { acc } = summary.phases;
  const cell = (v: number | null, c: number) => (v === null ? <td key={c}>—</td> : <td key={c}><Badge cls={phaseGrade(v)} /> {Math.round(v)}%</td>);
  return (
    <table className="cnt phases">
      <thead><tr><th>{t().review.phase}</th>{columns().map((c) => <th key={c}>{colorName(c)}</th>)}</tr></thead>
      <tbody>
        {PHASES.map((p) => (
          <tr key={p}><td><span>{t().review.phases[p]}</span></td>{columns().map((c) => cell(acc[p][c], c))}</tr>
        ))}
      </tbody>
    </table>
  );
}

const moveLabel = (k: number) => {
  const num = S.startFull + ((S.startTurn + k - 1) >> 1);
  return num + (S.plies[k - 1].color === 0 ? '. ' : '… ') + S.plies[k - 1].san;
};

function Moments() {
  const list = visibleMoments(), r = t().review;
  return (
    <div className="moments">
      <span className="lbl">{r.moments}</span>
      <Choices value={S.momentFilter} onChange={(v) => { S.momentFilter = v; emit(); }} options={[{ value: 'all', label: r.all }, { value: 'good', label: r.good }, { value: 'bad', label: r.bad }]} />
      <ul>
        {list.map((m) => (
          <li key={m.k + m.title.pt}>
            <button className={S.view === m.k ? 'cur' : ''} onClick={() => nav(m.k)}>
              {m.cls ? <Badge cls={m.cls} /> : <span className="dot" />}
              <b>{moveLabel(m.k)}</b><span>{tr(m.title)}</span>
            </button>
          </li>
        ))}
        {!list.length && <li className="note">{r.noMoments}</li>}
      </ul>
    </div>
  );
}

function sideOptions() {
  const r = t().review;
  if (S.mode === 'ai') return [{ value: S.human, label: r.onlyMine }, { value: -1, label: r.withComputer }];
  return [{ value: -1, label: r.both }, { value: 0, label: t().white }, { value: 1, label: t().black }];
}

function Summary({ summary }: { summary: ReviewSummary }) {
  const r = t().review;
  const who = (c: number) => (S.mode === 'ai' ? (c === S.human ? t().you : t().computer) : S.names?.[c] || colorName(c));
  const acc = (a: number | null) => (a === null ? '—' : decimal(a.toFixed(1)));
  return (
    <>
      <div className="field">
        <span className="lbl">{r.sides}</span>
        <Choices value={reviewSide()} onChange={(v) => { S.reviewSide = v; refresh(); }} options={sideOptions()} />
      </div>
      <div className={'acc' + (columns().length === 1 ? ' one' : '')}>
        {columns().map((c) => (
          <div key={c} className={'acc-c' + (c ? ' dark' : '')}><span>{who(c) === colorName(c) ? who(c) : who(c) + ' · ' + colorName(c).toLowerCase()}</span><b>{acc(summary.acc[c])}</b><i>{r.accuracy}</i></div>
        ))}
      </div>
      <span className="lbl">{r.advantage}</span>
      <div className="graph"><EvalGraph phases={summary.phases} /></div>
      <div className="rv-card"><Detail /></div>
      <AccuracyGraph phases={summary.phases} />
      <Phases summary={summary} />
      <Moments />
      <table className="cnt">
        <thead><tr><th />{columns().map((c) => <th key={c}>{colorName(c)}</th>)}</tr></thead>
        <tbody>
          {CLS_ORDER.map((k) => {
            const total = columns().reduce((sum, c) => sum + (summary.counts[c][k] || 0), 0);
            return (
              <tr key={k} className={total ? '' : 'zero'}>
                <td><Badge cls={k} /><span>{t().cls[k]}</span></td>
                {columns().map((c) => <td key={c}>{summary.counts[c][k] || 0}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="rv-foot"><button className="btn sm" onClick={startReview}>{r.again}</button><Presets /></div>
    </>
  );
}

function PgnImport() {
  const [text, setText] = useState('');
  const [error, setError] = useState<Text | 'read' | null>(null);
  const r = t().review;

  function load(pgn: string) {
    const err = loadPgn(pgn);
    setError(err);
  }
  function openFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';   // permite escolher o mesmo arquivo de novo
    file?.text().then((pgn) => { setText(pgn); load(pgn); }, () => setError('read'));
  }

  return (
    <div className="field">
      <label htmlFor="pgnIn">{r.pgnLabel}</label>
      <textarea id="pgnIn" placeholder={r.pgnPlaceholder} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="rv-actions" style={{ marginTop: 6 }}>
        <button className="btn sm primary-lite" disabled={!text.trim()} onClick={() => load(text)}>{r.pgnAnalyse}</button>
        <label className="btn sm">{r.pgnFile}<input type="file" accept=".pgn,text/plain" hidden onChange={openFile} /></label>
      </div>
      <div className="err" role="alert">{error === 'read' ? r.pgnRead : error && r.pgnInvalid(tr(error))}</div>
    </div>
  );
}

/* controles sempre visíveis no pé do painel: momentos da análise e lances */
function ReviewBar() {
  if (!S.plies.length || S.review.state === 'idle') return null;
  const list = S.review.state === 'done' ? visibleMoments() : [], busy = !!S.retry;
  return (
    <div className="rv-bar">
      {S.review.state === 'done' && (
        <div className="rv-nav">
          <button className="btn sm" disabled={busy || !list.some((m) => m.k < S.view)} onClick={() => jump(-1, list)}><Icon name="prev" />{t().review.prevMoment}</button>
          <button className="btn sm" disabled={busy || !list.some((m) => m.k > S.view)} onClick={() => jump(1, list)}>{t().review.nextMoment}<Icon name="next" /></button>
        </div>
      )}
      <NavButtons />
    </div>
  );
}

export function ReviewPane() {
  useGame();
  const r = S.review, n = S.plies.length, main = engineMode() === 'main', m = t().review;
  if (S.tab !== 'review') return null;
  return (
    <>
    <div className="form">
      {r.state === 'idle' && (
        <>
          <p className="rv-intro">{m.intro}</p>
          <div className="field">
            <span className="lbl">{m.depth}</span>
            <Presets />
            <div className="lvl-hint">{m.depthHint(main)}</div>
          </div>
          <button className="btn primary" disabled={n < 1} onClick={startReview}>{m.start}</button>
          {n < 1 && <p className="note">{m.needMoves}</p>}
          {main && <p className="note">{m.noWorkers}</p>}
        </>
      )}
      {r.state === 'running' && (
        <>
          <p className="rv-intro">{m.running(Math.max(1, poolSize()))}</p>
          <div className="prog"><i style={{ width: (r.total ? Math.round(r.done / r.total * 100) : 0) + '%' }} /></div>
          <div className="prog-t">{m.progress(r.done, r.total)}</div>
          <button className="btn" onClick={cancelReview}>{t().cancel}</button>
        </>
      )}
      {r.state === 'done' && r.summary && <Summary summary={r.summary} />}
      {r.state !== 'running' && <PgnImport />}
    </div>
    <ReviewBar />
    </>
  );
}
