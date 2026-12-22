/* Geometria das peças. Para trocar o estilo, edite GEO.
   Formas: b = corpo, l = traço de detalhe, e = ponto (viewBox 100x100). code = tipo | (cor << 3) */
import { memo } from 'react';

function circ(cx: number, cy: number, r: number) { return 'M' + (cx - r) + ' ' + cy + 'a' + r + ' ' + r + ' 0 1 0 ' + (2 * r) + ' 0a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0z'; }
const BASE = 'M26 84h48a3 3 0 013 3v3a3 3 0 01-3 3H26a3 3 0 01-3-3v-3a3 3 0 013-3z';
const BAND = 'M29 57h42a3.5 3.5 0 013.5 3.5v3a3.5 3.5 0 01-3.5 3.5H29a3.5 3.5 0 01-3.5-3.5v-3A3.5 3.5 0 0129 57z';
const GEO: Record<number, [string, string][]> = {
  1: [['b', 'M38 56C38 68 30 74 27 84H73C70 74 62 68 62 56Z'],
      ['b', 'M35 49h30a4 4 0 014 4v2a4 4 0 01-4 4H35a4 4 0 01-4-4v-2a4 4 0 014-4z'],
      ['b', circ(50, 34, 11.5)], ['b', BASE]],
  2: [['b', 'M30 84C30 70 34 60 42 52C36 53 31 56 25 58C22 58 21 55 23 52C25 46 28 42 32 38L36 30L35 20L43 26C50 18 62 18 69 28C77 38 78 60 74 84Z'],
      ['l', 'M52 28C60 34 64 46 62 60'], ['e', circ(44, 35, 2.6)], ['e', circ(27, 51, 1.7)], ['b', BASE]],
  3: [['b', 'M40 50H60C61 62 68 72 71 84H29C32 72 39 62 40 50Z'],
      ['b', 'M38 44h24a3 3 0 013 3v2a3 3 0 01-3 3H38a3 3 0 01-3-3v-2a3 3 0 013-3z'],
      ['b', 'M50 15C60 24 66 33 62 42C60 46 56 46 50 46C44 46 40 46 38 42C34 33 40 24 50 15Z'],
      ['b', circ(50, 13, 4.2)], ['l', 'M46 29L54 37'], ['b', BASE]],
  4: [['b', 'M32 38H68L65 72H35Z'], ['b', 'M31 70H69L73 84H27Z'],
      ['b', 'M28 20H38V27H44V20H56V27H62V20H72V38H28Z'], ['l', 'M34 44H66'], ['b', BASE]],
  5: [['b', 'M33 62H67C68 70 72 77 74 84H26C28 77 32 70 33 62Z'],
      ['b', 'M25 60L16 36L32 54L33 24L44 52L50 16L56 52L67 24L68 54L84 36L75 60Z'],
      ['b', BAND],
      ['b', circ(16, 33, 4) + circ(33, 21, 4) + circ(50, 13, 4) + circ(67, 21, 4) + circ(84, 33, 4)], ['b', BASE]],
  6: [['b', 'M33 62H67C68 70 72 77 74 84H26C28 77 32 70 33 62Z'],
      ['b', 'M27 58C20 44 30 30 50 30C70 30 80 44 73 58Z'],
      ['b', BAND],
      ['b', 'M46 7H54V13H60V20H54V30H46V20H40V13H46Z'], ['b', BASE]]
};
const STYLES: Record<string, React.CSSProperties> = {
  b: { fill: 'var(--pf)', stroke: 'var(--ps)', strokeWidth: 2.4, strokeLinejoin: 'round' },
  l: { fill: 'none', stroke: 'var(--pd)', strokeWidth: 2.2, strokeLinecap: 'round' },
  e: { fill: 'var(--pd)' },
};

export const PieceDefs = memo(function PieceDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      {Object.entries(GEO).map(([type, shapes]) => (
        <symbol key={type} id={'pc-' + type} viewBox="0 0 100 100">
          {shapes.map(([kind, d], i) => <path key={i} d={d} style={STYLES[kind]} />)}
        </symbol>
      ))}
    </svg>
  );
});

export function Piece({ code }: { code: number }) {
  return (
    <svg className={'pc ' + (code >> 3 ? 'b' : 'w')} viewBox="0 0 100 100" aria-hidden="true">
      <use href={'#pc-' + (code & 7)} />
    </svg>
  );
}
/* peça pequena (lista de lances) */
export function Figurine({ type }: { type: number }) {
  return <svg className="fig" viewBox="0 0 100 100" aria-hidden="true"><use href={'#pc-' + type} /></svg>;
}
