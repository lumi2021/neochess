/* Aparência, som, FEN e PGN. */
import { useRef, useState } from 'react';
import { setSound, toggleAnalysis } from '../app/actions';
import { toast } from '../app/board-model';
import { cfg, setCfg, type Config } from '../app/config';
import { startGame } from '../app/game';
import { S } from '../app/state';
import { emit, useGame } from '../app/store';
import { Switch } from './controls';
import { Icon } from './icons';

const BOARDS: { value: Config['board']; label: string; c1: string; c2: string }[] = [
  { value: 'laranja', label: 'Laranja', c1: '#fbe5ac', c2: '#d8901f' },
  { value: 'verde', label: 'Verde', c1: '#eeeed2', c2: '#769656' },
  { value: 'azul', label: 'Azul', c1: '#dee3e6', c2: '#8ca2ad' },
];

function pgn() {
  const d = new Date(), pad = (x: number) => String(x).padStart(2, '0');
  const name = (c: number, pvp: string) => (S.mode === 'ai' ? (S.human === c ? 'Você' : 'Computador (nível ' + S.level + ')') : S.names?.[c].replace(/["\\]/g, '') || pvp);
  const result = S.over ? S.over.result : '*';
  let head = `[Event "Partida casual"]\n[Site "Mini xadrez"]\n[Date "${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}"]\n` +
    `[White "${name(0, 'Brancas')}"]\n[Black "${name(1, 'Pretas')}"]\n[Result "${result}"]\n`;
  if (S.startFen !== Chess.START_FEN) head += `[SetUp "1"]\n[FEN "${S.startFen}"]\n`;
  let moves = '', num = S.startFull;
  S.plies.forEach((p, i) => {
    if (p.color === 0) moves += num + '. '; else if (i === 0) moves += num + '... ';
    moves += p.san + ' '; if (p.color === 1) num++;
  });
  return head + '\n' + moves + result;
}

function copy(el: HTMLInputElement | HTMLTextAreaElement) {
  const fallback = () => { el.focus(); el.select(); toast('Selecionado: use Ctrl+C para copiar.'); };
  try { navigator.clipboard.writeText(el.value).then(() => toast('Copiado.'), fallback); } catch { fallback(); }
}

export function OptionsPane() {
  useGame();
  const fenRef = useRef<HTMLInputElement>(null);
  const pgnRef = useRef<HTMLTextAreaElement>(null);
  const [fenIn, setFenIn] = useState('');
  const [error, setError] = useState('');
  const ai = cfg.mode === 'ai';

  function load() {
    const err = startGame(fenIn.trim());
    setError(err ? 'FEN inválido: ' + err : '');
    if (!err) setFenIn('');
  }

  return (
    <div className="form">
      <div className="field">
        <span className="lbl">Tabuleiro</span>
        <div className="swatches">
          {BOARDS.map((b) => (
            <button key={b.value} className="swatch" aria-label={b.label} aria-pressed={cfg.board === b.value}
              style={{ '--c1': b.c1, '--c2': b.c2 } as React.CSSProperties} onClick={() => { setCfg('board', b.value); emit(); }}>
              <i /><i /><i /><i />
            </button>
          ))}
        </div>
      </div>
      <div className="toggle"><span>Som dos lances</span><Switch label="Som dos lances" checked={S.sound} onChange={setSound} /></div>
      <div className="toggle"><span>Análise em tempo real</span><Switch label="Análise em tempo real" checked={cfg.live} onChange={(v) => toggleAnalysis('live', v)} /></div>
      {ai && <div className="toggle"><span>Treinador</span><Switch label="Treinador" checked={cfg.coach} onChange={(v) => toggleAnalysis('coach', v)} /></div>}
      <div className="field">
        <label htmlFor="fenOut">FEN da posição</label>
        <div className="inrow">
          <input type="text" id="fenOut" ref={fenRef} readOnly value={S.pos.toFen()} />
          <button className="btn sm" aria-label="Copiar FEN" onClick={() => copy(fenRef.current!)}><Icon name="copy" /></button>
        </div>
      </div>
      <div className="field">
        <label htmlFor="pgnOut">PGN</label>
        <textarea id="pgnOut" ref={pgnRef} readOnly value={pgn()} />
        <div style={{ marginTop: 6 }}><button className="btn sm" onClick={() => copy(pgnRef.current!)}>Copiar PGN</button></div>
      </div>
      <div className="field">
        <label htmlFor="fenIn">Carregar posição (FEN)</label>
        <div className="inrow">
          <input type="text" id="fenIn" placeholder="Cole um FEN aqui" value={fenIn} onChange={(e) => setFenIn(e.target.value)} />
          <button className="btn sm" onClick={load}>Carregar</button>
        </div>
        <div className="err" role="alert">{error}</div>
      </div>
      <p className="note">Atalhos: setas do teclado navegam pelos lances, F gira o tabuleiro, H pede uma dica. Arraste as peças ou clique na peça e depois na casa de destino.</p>
    </div>
  );
}
