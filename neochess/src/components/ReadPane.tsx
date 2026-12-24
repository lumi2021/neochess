/* Painel da leitura do tabuleiro: partida entre bots, marcação cronometrada e pontuação. */
import { useEffect, useState } from 'react';
import { resumeGame } from '../app/game';
import { closePuzzle } from '../app/puzzle';
import { bestScore, check, clearMarks, newGame, resume, TOOLS } from '../app/read';
import { S } from '../app/state';
import { t } from '../i18n';
import { Icon } from './icons';

function Timer({ since }: { since: number }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => { const id = setInterval(() => setNow(performance.now()), 500); return () => clearInterval(id); }, []);
  return <b>{t().puzzle.time(Math.max(0, now - since) / 1000)}</b>;
}

export function ReadPane() {
  const m = t().puzzle, p = S.puzzle!, r = p.read!, res = r.result;
  const solving = !r.watching && !res;
  return (
    <>
      <div className="form">
        <button className="btn sm pz-back" onClick={() => closePuzzle(resumeGame)}><Icon name="prev" />{m.categories}</button>
        <div className="pz-head">
          <h3>{m.kinds.read.name}</h3>
          <span>{m.moveCount(Math.ceil(r.moves.length / 2))}</span>
        </div>
        {r.watching && <p className="pz-task"><span className="spin" /> {m.watching}</p>}
        {!r.watching && <p className="pz-turn"><i className={p.pos.turn ? 'b' : ''} />{m.toMove(p.pos.turn === 0)}</p>}
        {solving && (
          <>
            <p className="pz-task">{m.kinds.read.task}</p>
            <div className="pz-score"><Timer since={r.startedAt} /><span>{m.marked(p.marks.length)}</span></div>
            <p className="note">{m.howTo}</p>
          </>
        )}
        {res && (
          <>
            <div className="pz-score" role="status">
              <div><b>{res.score}</b> <span>{m.points}</span></div>
              <span>{m.accuracy(Math.round(res.accuracy * 100))} {m.took(m.time(res.seconds), m.time(res.par))}</span>
            </div>
            <table className="cnt">
              <thead><tr><th>{m.type}</th><th>{m.found}</th><th>{m.extra}</th></tr></thead>
              <tbody>
                {TOOLS.map((type) => {
                  const x = res.byType[type];
                  return <tr key={type} className={x.total || x.wrong ? '' : 'zero'}><td>{m.tools[type]}</td><td>{x.right}/{x.total}</td><td>{x.wrong}</td></tr>;
                })}
              </tbody>
            </table>
            <p className="note">{m.filter}</p>
          </>
        )}
        {r.rounds > 0 && <p className="note">{m.session(r.rounds, r.total)} · {m.best(bestScore())}</p>}
      </div>
      <div className="rv-bar pz-bar">
        {solving && <button className="btn sm primary-lite" onClick={check}>{m.check}</button>}
        {solving && <button className="btn sm" disabled={!p.marks.length} onClick={clearMarks}>{m.clear}</button>}
        {res && <button className="btn sm primary-lite" onClick={resume}>{m.keepWatching}<Icon name="next" /></button>}
        {!solving && <button className="btn sm" onClick={newGame}>{t().board.newGame}</button>}
      </div>
    </>
  );
}
