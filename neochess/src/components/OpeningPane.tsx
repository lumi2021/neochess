/* Página de treino de aberturas: a lista e o treino em andamento. */
import { useState } from 'react';
import { resumeGame } from '../app/game';
import { S } from '../app/state';
import { useGame } from '../app/store';
import { closeTrain, findOpening, masteredCount, nextLine, openings, openTrain, restart, setMode, setSide, trainHint, trainName } from '../app/train';
import { getLang, t, tr } from '../i18n';
import { Choices } from './controls';
import { Icon } from './icons';

/* "1. e4 e5 2. Nf3" */
const numbered = (sans: string[]) => sans.map((s, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + s).join(' ');
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function List() {
  const m = t().train, lang = getLang();
  const [query, setQuery] = useState('');
  const q = plain(query.trim());
  const list = openings().filter((o) => !q || plain(o.name[lang]).includes(q) || plain(numbered(o.seq)).includes(q) || plain(o.seq.join(' ')).startsWith(q));
  return (
    <div className="form">
      <p className="note">{m.intro}</p>
      <input type="text" aria-label={m.search} placeholder={m.search} value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="pz-list op-list">
        {list.map((o) => (
          <button key={o.id} className="pz-item" style={{ marginLeft: q ? 0 : Math.min(o.depth, 5) * 10 }} onClick={() => openTrain(o.id)}>
            <div><b>{o.name[lang]}</b><small>{numbered(o.seq)}</small></div>
            <span title={m.progressTitle}>{masteredCount(o)}/{o.lines.length}</span>
          </button>
        ))}
        {!list.length && <p className="note">{m.noResult}</p>}
      </div>
    </div>
  );
}

function Training() {
  const m = t().train, p = S.train!, o = findOpening(p.id)!;
  const yours = !p.done && !p.busy && p.pos.turn === p.side;
  return (
    <>
      <div className="form">
        <button className="btn sm pz-back" onClick={() => closeTrain(resumeGame)}><Icon name="prev" />{m.back}</button>
        <div className="pz-head">
          <h3>{o.name[getLang()]}</h3>
          <span>{m.progress(masteredCount(o), o.lines.length)}</span>
        </div>
        <Choices value={p.mode} onChange={setMode} options={[{ value: 'learn', label: m.learn }, { value: 'practice', label: m.practice }]} />
        <Choices value={p.side} onChange={setSide} options={[{ value: 0, label: m.asWhite }, { value: 1, label: m.asBlack }]} />
        <p className="note">{p.mode === 'learn' ? m.learnHint : m.practiceHint}</p>
        <p className="pz-task" role="status">{p.done ? m.done : yours ? m.yourMove(p.mode === 'learn') : m.wait}</p>
        <div className="prog"><i style={{ width: (p.sans.length / p.target.length) * 100 + '%' }} /></div>
        {!!p.sans.length && <p className="op-moves">{numbered(p.sans)}</p>}
        {trainName(p) && <p className="note">{trainName(p)}</p>}
        {p.message && <p className={'pz-msg' + (p.done ? ' ok' : '')}>{tr(p.message)}</p>}
      </div>
      <div className="rv-bar pz-bar">
        {!p.done && <button className="btn sm" onClick={trainHint}>{m.hint}</button>}
        <button className="btn sm" onClick={restart}>{m.restart}</button>
        <button className={'btn sm' + (p.done ? ' primary-lite' : '')} onClick={nextLine}>{m.next}<Icon name="next" /></button>
      </div>
    </>
  );
}

export function OpeningPane() {
  useGame();
  return S.train ? <Training /> : <List />;
}
