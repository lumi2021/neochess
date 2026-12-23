/* Aparência, som, FEN e PGN. */
import { useRef, useState } from 'react';
import { setLanguage, setSound, toggleAnalysis } from '../app/actions';
import { toast } from '../app/board-model';
import { cfg, setCfg, type Config } from '../app/config';
import { startGame } from '../app/game';
import { S } from '../app/state';
import { emit, useGame } from '../app/store';
import { getLang, LANGS, t, tr, type Text } from '../i18n';
import { Choices, Switch } from './controls';
import { Icon } from './icons';

const BOARDS: { value: Config['board']; c1: string; c2: string }[] = [
  { value: 'laranja', c1: '#fbe5ac', c2: '#d8901f' },
  { value: 'verde', c1: '#eeeed2', c2: '#769656' },
  { value: 'azul', c1: '#dee3e6', c2: '#8ca2ad' },
];

function pgn() {
  const m = t().options, d = new Date(), pad = (x: number) => String(x).padStart(2, '0');
  const name = (c: number, pvp: string) => (S.mode === 'ai' ? (S.human === c ? t().you : m.pgnComputer(S.level)) : S.names?.[c].replace(/["\\]/g, '') || pvp);
  const result = S.over ? S.over.result : '*';
  let head = `[Event "${m.pgnEvent}"]\n[Site "${m.pgnSite}"]\n[Date "${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}"]\n` +
    `[White "${name(0, t().white)}"]\n[Black "${name(1, t().black)}"]\n[Result "${result}"]\n`;
  if (S.startFen !== Chess.START_FEN) head += `[SetUp "1"]\n[FEN "${S.startFen}"]\n`;
  let moves = '', num = S.startFull;
  S.plies.forEach((p, i) => {
    if (p.color === 0) moves += num + '. '; else if (i === 0) moves += num + '... ';
    moves += p.san + ' '; if (p.color === 1) num++;
  });
  return head + '\n' + moves + result;
}

function copy(el: HTMLInputElement | HTMLTextAreaElement) {
  const fallback = () => { el.focus(); el.select(); toast(t().options.selected); };
  try { navigator.clipboard.writeText(el.value).then(() => toast(t().options.copied), fallback); } catch { fallback(); }
}

export function OptionsPane() {
  useGame();
  const fenRef = useRef<HTMLInputElement>(null);
  const pgnRef = useRef<HTMLTextAreaElement>(null);
  const [fenIn, setFenIn] = useState('');
  const [error, setError] = useState<Text | null>(null);
  const ai = cfg.mode === 'ai', m = t().options;

  function load() {
    const err = startGame(fenIn.trim());
    setError(err);
    if (!err) setFenIn('');
  }

  return (
    <div className="form">
      <div className="field">
        <span className="lbl">Idioma / Language</span>
        <Choices value={getLang()} onChange={setLanguage} options={LANGS} />
      </div>
      <div className="field">
        <span className="lbl">{m.board}</span>
        <div className="swatches">
          {BOARDS.map((b) => (
            <button key={b.value} className="swatch" aria-label={m.boards[b.value]} aria-pressed={cfg.board === b.value}
              style={{ '--c1': b.c1, '--c2': b.c2 } as React.CSSProperties} onClick={() => { setCfg('board', b.value); emit(); }}>
              <i /><i /><i /><i />
            </button>
          ))}
        </div>
      </div>
      <div className="toggle"><span>{m.moveSound}</span><Switch label={m.moveSound} checked={S.sound} onChange={setSound} /></div>
      <div className="toggle"><span>{m.live}</span><Switch label={m.live} checked={cfg.live} onChange={(v) => toggleAnalysis('live', v)} /></div>
      {ai && <div className="toggle"><span>{m.coach}</span><Switch label={m.coach} checked={cfg.coach} onChange={(v) => toggleAnalysis('coach', v)} /></div>}
      <div className="field">
        <label htmlFor="fenOut">{m.fen}</label>
        <div className="inrow">
          <input type="text" id="fenOut" ref={fenRef} readOnly value={S.pos.toFen()} />
          <button className="btn sm" aria-label={m.copyFen} onClick={() => copy(fenRef.current!)}><Icon name="copy" /></button>
        </div>
      </div>
      <div className="field">
        <label htmlFor="pgnOut">PGN</label>
        <textarea id="pgnOut" ref={pgnRef} readOnly value={pgn()} />
        <div style={{ marginTop: 6 }}><button className="btn sm" onClick={() => copy(pgnRef.current!)}>{m.copyPgn}</button></div>
      </div>
      <div className="field">
        <label htmlFor="fenIn">{m.loadFen}</label>
        <div className="inrow">
          <input type="text" id="fenIn" placeholder={m.fenPlaceholder} value={fenIn} onChange={(e) => setFenIn(e.target.value)} />
          <button className="btn sm" onClick={load}>{m.load}</button>
        </div>
        <div className="err" role="alert">{error && m.invalidFen(tr(error))}</div>
      </div>
      <p className="note">{m.shortcuts}</p>
    </div>
  );
}
