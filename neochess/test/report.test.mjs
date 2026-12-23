/* Fases da partida. Rode com: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/load-engine.js';

const C = globalThis.Chess;
function play(line, fen = C.START_FEN) {
  const pos = C.Position.fromFen(fen), moves = [];
  for (const san of line.split(' ')) {
    const m = pos.legalMoves().find((x) => pos.san(x).replace(/[+#]/g, '') === san);
    assert.ok(m, `lance ilegal no teste: ${san}`);
    moves.push(m); pos.make(m);
  }
  return moves;
}

test('o meio-jogo começa depois do desenvolvimento', () => {
  const moves = play('e4 e5 Nf3 Nc6 Bc4 Bc5 Nc3 Nf6 d3 d6 Bg5 Bg4 Qd2 Qd7 O-O-O O-O-O');
  const p = C.Report.phases(C.START_FEN, moves, 6);
  assert.ok(p.middle > 8 && p.middle <= 13, String(p.middle));
  assert.equal(p.end, null);
});
test('posição com pouco material já começa no final', () => {
  const fen = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
  assert.deepEqual(C.Report.phases(fen, play('Rd8', fen), 0), { middle: null, end: 1 });
});
