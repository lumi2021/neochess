/* Aba de puzzles: categorias e o desafio em andamento. */
import { resumeGame } from '../app/game';
import { closePuzzle, count, GROUPS, hint, openPuzzle, reveal, solvedCount } from '../app/puzzle';
import { bestScore, openRead } from '../app/read';
import { S } from '../app/state';
import { useGame } from '../app/store';
import { t, tr } from '../i18n';
import { Icon } from './icons';
import { ReadPane } from './ReadPane';

function Menu() {
  const m = t().puzzle;
  return (
    <div className="form">
      <p className="note">{m.paused}</p>
      {GROUPS.map((g) => (
        <div key={g.id} className="field">
          <span className="lbl">{m[g.id]}</span>
          <div className="pz-list">
            {g.kinds.map((k) => (
              <button key={k} className="pz-item" disabled={k !== 'read' && !count(k)} onClick={() => (k === 'read' ? openRead() : openPuzzle(k))}>
                <b>{m.kinds[k].name}</b><span>{k === 'read' ? m.best(bestScore()) : m.progress(solvedCount(k), count(k))}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Active() {
  const m = t().puzzle, p = S.puzzle!, info = m.kinds[p.kind], solving = p.status === 'solving';
  const task = p.kind === 'mate' ? m.mateIn(p.mateIn) : info.task;
  return (
    <>
      <div className="form">
        <button className="btn sm pz-back" onClick={() => closePuzzle(resumeGame)}><Icon name="prev" />{m.categories}</button>
        <div className="pz-head">
          <h3>{info.name}</h3>
          <span>{m.playing(p.side === 0)}</span>
        </div>
        <p className="pz-task">{task}</p>
        {p.message && <p className={'pz-msg' + (p.status === 'done' && !p.failed ? ' ok' : '')} role="status">{tr(p.message)}</p>}
      </div>
      <div className="rv-bar pz-bar">
        {solving && <button className="btn sm" onClick={hint}>{m.hint}</button>}
        {solving && <button className="btn sm" onClick={reveal}>{m.reveal}</button>}
        {!solving && <button className="btn sm" onClick={() => openPuzzle(p.kind, p.index)}>{m.repeat}</button>}
        <button className={'btn sm' + (solving ? '' : ' primary-lite')} onClick={() => openPuzzle(p.kind)}>{solving ? m.skip : m.next}<Icon name="next" /></button>
      </div>
    </>
  );
}

export function PuzzlePane() {
  useGame();
  return !S.puzzle ? <Menu /> : S.puzzle.read ? <ReadPane /> : <Active />;
}
