import { setThreats, toggleAnalysis } from '../app/actions';
import * as coach from '../app/coach';
import { cfg, setCfg } from '../app/config';
import { refresh } from '../app/game';
import { liveEnabled, pvText, sideAt } from '../app/live';
import { S } from '../app/state';
import { useGame } from '../app/store';
import { Choices, Switch } from './controls';
import { Badge, Icon } from './icons';

const STYLE_HINTS = {
  calm: 'Só avisa de peça perdida, mate ou queda muito grande.',
  normal: 'Avisa de material perdido (até um peão), mate, ganho de peça desperdiçado e queda grande.',
  strict: 'Comenta todos os lances, inclusive imprecisões.',
};

function EngineLines() {
  if (!liveEnabled()) return <p className="note">A análise em tempo real está desligada.</p>;
  const e = S.an[S.view];
  if (!e) return <p className="note"><span className="spin" /> Analisando a posição…</p>;
  if (e.terminal) return <p className="note">Fim de jogo: não há mais lances a analisar.</p>;
  const w = (s: number) => Chess.Judge.fmt(sideAt(S.view) === 0 ? s : -s);
  return (
    <>
      <div className="ln-head">Motor · profundidade {e.depth}{!e.final && <> <span className="spin" /></>}</div>
      <div className="ln"><span className="ev">{w(e.score)}</span><span className="pv">{pvText(S.view, e.pv, 8)}</span></div>
      {e.second && <div className="ln"><span className="ev">{w(e.second.score)}</span><span className="pv">{pvText(S.view, [e.second.move], 1)}</span></div>}
    </>
  );
}

export function CoachPane() {
  useGame();
  const ai = cfg.mode === 'ai';
  return (
    <div className="form">
      {ai && <div className="toggle"><span>Treinador</span><Switch label="Treinador" checked={cfg.coach} onChange={(v) => toggleAnalysis('coach', v)} /></div>}
      <div className="toggle"><span>Análise em tempo real</span><Switch label="Análise em tempo real" checked={cfg.live} onChange={(v) => toggleAnalysis('live', v)} /></div>
      <div id="coachSettings" hidden={!ai || !cfg.coach}>
        <div className="field">
          <span className="lbl">Estilo do treinador</span>
          <Choices value={cfg.coachStyle} onChange={(v) => { setCfg('coachStyle', v); refresh(); }}
            options={[{ value: 'calm', label: 'Tranquilo' }, { value: 'normal', label: 'Normal' }, { value: 'strict', label: 'Exigente' }]} />
          <div className="lvl-hint">{STYLE_HINTS[cfg.coachStyle]}</div>
        </div>
        <div className="toggle"><span>Mostrar ameaças no tabuleiro</span><Switch label="Mostrar ameaças" checked={cfg.threats} onChange={setThreats} /></div>
      </div>
      <div className="hintbar" hidden={!liveEnabled()}>
        <button className="btn sm" onClick={coach.hint}><Icon name="bulb" />Dica (H)</button>
        <button className="btn sm" onClick={coach.showBest}><Icon name="target" />Melhor lance</button>
      </div>
      <div className="lines"><EngineLines /></div>
      <div className="field">
        <span className="lbl">Comentários</span>
        <div className="feed">
          {!S.feed.length && <p className="note">Os comentários do treinador aparecem aqui conforme você joga.</p>}
          {S.feed.slice().reverse().map((f) => (
            <div key={f.n + f.who} className={'fd ' + f.who}>
              <Badge cls={f.cls} />
              <div><b>{f.san}</b> <span>{f.who === 'you' ? 'você' : 'computador'}</span><p>{f.text}</p></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
