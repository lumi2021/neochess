import { setThreats, toggleAnalysis } from '../app/actions';
import * as coach from '../app/coach';
import { cfg, setCfg } from '../app/config';
import { refresh } from '../app/game';
import { liveEnabled, pvText, sideAt } from '../app/live';
import { S } from '../app/state';
import { useGame } from '../app/store';
import { fmtEval, t, tr } from '../i18n';
import { Choices, Switch } from './controls';
import { Badge, Icon } from './icons';

function EngineLines() {
  const m = t().coachPane;
  if (!liveEnabled()) return <p className="note">{m.liveOff}</p>;
  const e = S.an[S.view];
  if (!e) return <p className="note"><span className="spin" /> {m.analysing}</p>;
  if (e.terminal) return <p className="note">{m.over}</p>;
  const w = (s: number) => fmtEval(sideAt(S.view) === 0 ? s : -s);
  return (
    <>
      <div className="ln-head">{m.engine(e.depth)}{!e.final && <> <span className="spin" /></>}</div>
      <div className="ln"><span className="ev">{w(e.score)}</span><span className="pv">{pvText(S.view, e.pv, 8)}</span></div>
      {e.second && <div className="ln"><span className="ev">{w(e.second.score)}</span><span className="pv">{pvText(S.view, [e.second.move], 1)}</span></div>}
    </>
  );
}

export function CoachPane() {
  useGame();
  const ai = cfg.mode === 'ai', m = t().coachPane, o = t().options;
  return (
    <div className="form">
      {ai && <div className="toggle"><span>{o.coach}</span><Switch label={o.coach} checked={cfg.coach} onChange={(v) => toggleAnalysis('coach', v)} /></div>}
      <div className="toggle"><span>{o.live}</span><Switch label={o.live} checked={cfg.live} onChange={(v) => toggleAnalysis('live', v)} /></div>
      <div id="coachSettings" hidden={!ai || !cfg.coach}>
        <div className="field">
          <span className="lbl">{m.style}</span>
          <Choices value={cfg.coachStyle} onChange={(v) => { setCfg('coachStyle', v); refresh(); }}
            options={[{ value: 'calm', label: m.calm }, { value: 'normal', label: m.normal }, { value: 'strict', label: m.strict }]} />
          <div className="lvl-hint">{m.hints[cfg.coachStyle]}</div>
        </div>
        <div className="toggle"><span>{m.threats}</span><Switch label={m.threatsLabel} checked={cfg.threats} onChange={setThreats} /></div>
      </div>
      <div className="hintbar" hidden={!liveEnabled()}>
        <button className="btn sm" onClick={coach.hint}><Icon name="bulb" />{m.hint}</button>
        <button className="btn sm" onClick={coach.showBest}><Icon name="target" />{m.best}</button>
      </div>
      <div className="lines"><EngineLines /></div>
      <div className="field">
        <span className="lbl">{m.comments}</span>
        <div className="feed">
          {!S.feed.length && <p className="note">{m.empty}</p>}
          {S.feed.slice().reverse().map((f) => (
            <div key={f.n + f.who} className={'fd ' + f.who}>
              <Badge cls={f.cls} />
              <div><b>{f.san}</b> <span>{f.who === 'you' ? m.you : m.computer}</span><p>{tr(f.text)}</p></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
