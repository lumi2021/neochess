/* Deslizes dos níveis baixos. Rode com: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/load-engine.js';

const C = globalThis.Chess;
const at = (fen) => C.Position.fromFen(fen);
const seq = (n) => Array.from({ length: n }, (_, i) => i / n);   // percorre todo o sorteio
const slips = (pos, opts) => seq(20).map((r) => C.Human.lapse(pos, { ...opts, random: () => r }));

test('o deslize é sempre um lance legal e perde no máximo maxLoss', () => {
  const pos = at('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3');
  const fen = pos.toFen(), legal = pos.legalMoves();
  const base = C.Explain.material(pos);
  for (const m of slips(pos, { maxLoss: 350 })) {
    assert.ok(legal.includes(m));
    pos.make(m);
    const after = -C.Explain.qsearchMaterial(pos, -C.INF, C.INF, 0);
    pos.unmake();
    assert.ok(after >= base - 350, `perdeu demais: ${pos.san(m)}`);
  }
  assert.equal(pos.toFen(), fen, 'a posição não pode mudar');
});

test('no nível que enxerga mate em 1 não há deslize quando existe mate', () => {
  const pos = at('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
  assert.ok(slips(pos, { maxLoss: 900, seesMate: true }).every((m) => m === 0));
});

test('níveis 4 e 5 não têm deslizes', () => {
  assert.ok(!C.LEVELS[4].lapse && !C.LEVELS[5].lapse);
});
