/* Aba de revisão: precisão, gráficos, fases, momentos, detalhe do lance e contagem por classificação. */
import { useState, type ChangeEvent } from 'react';
import { BAD_RANK, CLS, CLS_ORDER } from '../app/cls';
import { verdictText } from '../app/coach-text';
import { cfg, REVIEW_PRESETS, setCfg, type ReviewDepth } from '../app/config';
import { engineMode, poolSize } from '../app/engine-client';
import { loadPgn, nav } from '../app/game';
import { PHASE_NAMES, phaseGrade } from '../app/report';
import { positionAt, whiteScore } from '../app/live';
import { cancelReview, jump, retry, showReviewBest, startReview } from '../app/review';
import { S } from '../app/state';
import { emit, useGame } from '../app/store';
import type { Phase, ReviewSummary } from '../app/types';
import { Choices } from './controls';
import { Badge, Icon } from './icons';
import { AccuracyGraph, EvalGraph } from './ReviewCharts';

function Presets() {
  return (
    <Choices value={cfg.reviewDepth} onChange={(v) => { setCfg('reviewDepth', v); emit(); }}
      options={(Object.keys(REVIEW_PRESETS) as ReviewDepth[]).map((k) => ({ value: k, label: REVIEW_PRESETS[k].label }))} />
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

function Phases({ summary }: { summary: ReviewSummary }) {
  const { acc } = summary.phases;
  const cell = (v: number | null) => (v === null ? <td>—</td> : <td><Badge cls={phaseGrade(v)} /> {Math.round(v)}%</td>);
  return (
    <table className="cnt phases">
      <thead><tr><th>Fase</th><th>Brancas</th><th>Pretas</th></tr></thead>
      <tbody>
        {(Object.keys(PHASE_NAMES) as Phase[]).map((p) => (
          <tr key={p}><td><span>{PHASE_NAMES[p]}</span></td>{cell(acc[p][0])}{cell(acc[p][1])}</tr>
        ))}
      </tbody>
    </table>
  );
}

const FILTERS = [{ value: 'all', label: 'Todos' }, { value: 'good', label: 'Melhores' }, { value: 'bad', label: 'Erros' }] as const;
type Filter = (typeof FILTERS)[number]['value'];

const moveLabel = (k: number) => {
  const num = S.startFull + ((S.startTurn + k - 1) >> 1);
  return num + (S.plies[k - 1].color === 0 ? '. ' : '… ') + S.plies[k - 1].san;
};

function Moments({ summary }: { summary: ReviewSummary }) {
  const [filter, setFilter] = useState<Filter>('all');
  const list = summary.moments.filter((m) => filter === 'all' || m.tone === filter);
  return (
    <div className="moments">
      <span className="lbl">Momentos da partida</span>
      <Choices value={filter} onChange={setFilter} options={[...FILTERS]} />
      <div className="rv-nav">
        <button className="btn sm" onClick={() => jump(-1, list)}><Icon name="prev" />Anterior</button>
        <button className="btn sm" onClick={() => jump(1, list)}>Próximo<Icon name="next" /></button>
      </div>
      <ul>
        {list.map((m) => (
          <li key={m.k + m.title}>
            <button className={S.view === m.k ? 'cur' : ''} onClick={() => nav(m.k)}>
              {m.cls ? <Badge cls={m.cls} /> : <span className="dot" />}
              <b>{moveLabel(m.k)}</b><span>{m.title}</span>
            </button>
          </li>
        ))}
        {!list.length && <li className="note">Nenhum lance nesta categoria.</li>}
      </ul>
    </div>
  );
}

function Summary({ summary }: { summary: ReviewSummary }) {
  const who = (c: number) => (S.mode === 'ai' ? (c === S.human ? 'Você' : 'Computador') : S.names?.[c] ?? (c === 0 ? 'Brancas' : 'Pretas'));
  const acc = (a: number | null) => (a === null ? '—' : a.toFixed(1).replace('.', ','));
  return (
    <>
      <div className="acc">
        <div className="acc-c"><span>{who(0)} · brancas</span><b>{acc(summary.acc[0])}</b><i>precisão</i></div>
        <div className="acc-c dark"><span>{who(1)} · pretas</span><b>{acc(summary.acc[1])}</b><i>precisão</i></div>
      </div>
      <span className="lbl">Vantagem</span>
      <div className="graph"><EvalGraph phases={summary.phases} /></div>
      <div className="rv-card"><Detail /></div>
      <AccuracyGraph phases={summary.phases} />
      <Phases summary={summary} />
      <Moments summary={summary} />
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

function PgnImport() {
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  function load(pgn: string) {
    const err = loadPgn(pgn);
    setError(err ? 'PGN inválido: ' + err : '');
  }
  function openFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';   // permite escolher o mesmo arquivo de novo
    file?.text().then((t) => { setText(t); load(t); }, () => setError('Não foi possível ler o arquivo.'));
  }

  return (
    <div className="field">
      <label htmlFor="pgnIn">Analisar uma partida (PGN)</label>
      <textarea id="pgnIn" placeholder={'Cole o PGN aqui\n1. e4 e5 2. Nf3 …'} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="rv-actions" style={{ marginTop: 6 }}>
        <button className="btn sm primary-lite" disabled={!text.trim()} onClick={() => load(text)}>Analisar PGN</button>
        <label className="btn sm">Abrir arquivo .pgn<input type="file" accept=".pgn,text/plain" hidden onChange={openFile} /></label>
      </div>
      <div className="err" role="alert">{error}</div>
    </div>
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
          {n < 1 && <p className="note">Jogue alguns lances ou carregue um PGN.</p>}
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
      {r.state !== 'running' && <PgnImport />}
    </div>
  );
}
