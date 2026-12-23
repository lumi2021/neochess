/* Quando o treinador deve (e não deve) reclamar. Rode com: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/load-engine.js';

const C = globalThis.Chess;
const bare = (s) => s.replace(/[+#!?]/g, '');

/* avalia o último lance de "line"; devolve o tipo do problema ou null */
function problem(line, style = 'normal', fen = C.START_FEN) {
  const pos = C.Position.fromFen(fen), moves = [], sans = line.split(' ');
  const find = (san) => {
    const m = pos.legalMoves().find((x) => bare(pos.san(x)) === bare(san));
    assert.ok(m, `lance ilegal no teste: ${san}`);
    return m;
  };
  for (const san of sans.slice(0, -1)) { const m = find(san); moves.push(m); pos.make(m); }
  const move = find(sans.at(-1));
  const analyze = (ms) => C.runTask({ type: 'analyze', startFen: fen, moves: ms, depth: 7, timeMs: 60000 });
  const before = analyze(moves), after = analyze([...moves, move]);
  return C.Coach.problem({
    pos, move, bestMove: before.best, bestPv: before.pv, replyPv: after.pv,
    beforeScore: before.score, afterScore: -after.score, style,
  })?.kind ?? null;
}

test('entregar um cavalo é problema em qualquer estilo', () => {
  for (const style of ['calm', 'normal', 'strict']) assert.equal(problem('e4 e5 Nf3 Nc6 Ng5', style), 'material');
});
test('lance modesto não gera aviso', () => {
  assert.equal(problem('e4 e5 a3'), null);
  assert.equal(problem('d4 d5 h3'), null);
});
test('troca igual não gera aviso', () => assert.equal(problem('e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3'), null));
test('permitir mate é problema', () => assert.equal(problem('f3 e5 g4'), 'mated'));
test('perder mate em 1: avisa no normal, ignora no tranquilo', () => {
  const fen = '6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1';
  assert.equal(problem('h3', 'normal', fen), 'missedMate');
  assert.equal(problem('h3', 'calm', fen), null);
});
test('sacrifício correto não gera aviso', () => assert.equal(problem('e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5'), null));
