import { cfg, LEVEL_HINTS, setCfg, TCS, type Config } from '../app/config';
import { startGame } from '../app/game';
import { emit, useGame } from '../app/store';
import { Choices } from './controls';

function choose<K extends keyof Config>(key: K) {
  return (value: Config[K]) => { setCfg(key, value); emit(); };
}

export function NewGamePane() {
  useGame();
  const ai = cfg.mode === 'ai';
  return (
    <div className="form">
      <div className="field">
        <span className="lbl">Modo</span>
        <Choices value={cfg.mode} onChange={choose('mode')} options={[{ value: 'ai', label: 'Contra o computador' }, { value: 'pvp', label: 'Dois jogadores' }]} />
      </div>
      {ai && (
        <>
          <div className="field">
            <span className="lbl">Jogar com</span>
            <Choices value={cfg.color} onChange={choose('color')}
              options={[{ value: 'white', label: 'Brancas' }, { value: 'random', label: 'Aleatório' }, { value: 'black', label: 'Pretas' }]} />
          </div>
          <div className="field">
            <span className="lbl">Nível do computador</span>
            <Choices value={cfg.level} onChange={choose('level')} options={[1, 2, 3, 4, 5].map((v) => ({ value: v, label: String(v) }))} />
            <div className="lvl-hint">{LEVEL_HINTS[cfg.level]}</div>
          </div>
        </>
      )}
      <div className="field">
        <span className="lbl">Controle de tempo</span>
        <Choices className="chips" value={cfg.tc} onChange={choose('tc')} options={TCS.map((t, i) => ({ value: i, label: t.label }))} />
      </div>
      <button className="btn primary" onClick={() => startGame()}>Jogar</button>
      {ai && <p className="note">O treinador e a análise em tempo real são ajustados na aba Treinador.</p>}
    </div>
  );
}
