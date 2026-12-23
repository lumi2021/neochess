import { t as tx } from '../i18n';
import { cfg, setCfg, TCS, type Config } from '../app/config';
import { startGame } from '../app/game';
import { emit, useGame } from '../app/store';
import { Choices } from './controls';

function choose<K extends keyof Config>(key: K) {
  return (value: Config[K]) => { setCfg(key, value); emit(); };
}

export function NewGamePane() {
  useGame();
  const ai = cfg.mode === 'ai', m = tx(), g = m.newGame;
  return (
    <div className="form">
      <div className="field">
        <span className="lbl">{g.mode}</span>
        <Choices value={cfg.mode} onChange={choose('mode')} options={[{ value: 'ai', label: g.vsComputer }, { value: 'pvp', label: g.twoPlayers }]} />
      </div>
      {ai && (
        <>
          <div className="field">
            <span className="lbl">{g.playAs}</span>
            <Choices value={cfg.color} onChange={choose('color')}
              options={[{ value: 'white', label: m.white }, { value: 'random', label: g.random }, { value: 'black', label: m.black }]} />
          </div>
          <div className="field">
            <span className="lbl">{g.level}</span>
            <Choices value={cfg.level} onChange={choose('level')} options={[1, 2, 3, 4, 5].map((v) => ({ value: v, label: String(v) }))} />
            <div className="lvl-hint">{m.levelHints[cfg.level]}</div>
          </div>
        </>
      )}
      <div className="field">
        <span className="lbl">{g.time}</span>
        <Choices className="chips" value={cfg.tc} onChange={choose('tc')} options={TCS.map((tc, i) => ({ value: i, label: tc.label ?? m.noClock }))} />
      </div>
      <button className="btn primary" onClick={() => startGame()}>{g.play}</button>
      {ai && <p className="note">{g.note}</p>}
    </div>
  );
}
