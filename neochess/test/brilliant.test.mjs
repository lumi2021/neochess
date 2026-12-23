/* Detecção de lances brilhantes. Rode com: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/load-engine.js';

const C = globalThis.Chess;
const bare = (s) => s.replace(/[+#!?]/g, '');

function findMove(pos, san) {
  const m = pos.legalMoves().find((x) => bare(pos.san(x)) === bare(san));
  assert.ok(m, `lance ilegal no teste: ${san}`);
  return m;
}
/* posição antes do último lance de "line" */
function setup(line, fen = C.START_FEN) {
  const sans = line.split(' '), last = sans.pop();
  const pos = C.Position.fromFen(fen), moves = [];
  for (const san of sans) { const m = findMove(pos, san); moves.push(m); pos.make(m); }
  return { pos, moves, move: findMove(pos, last), fen };
}
/* julga o último lance como a revisão faz (profundidade fixa, para o resultado não depender da máquina) */
function judge(line, fen) {
  const { pos, moves, move } = setup(line, fen);
  const analyze = (ms) => C.runTask({ type: 'analyze', startFen: fen || C.START_FEN, moves: ms, depth: 8, timeMs: 60000 });
  const before = analyze(moves), after = analyze([...moves, move]);
  return C.Judge.classify({
    beforeScore: before.score, afterScore: -after.score, playedMove: move, bestMove: before.best,
    legalCount: pos.legalMoves().length, inBook: false, secondScore: null,
    sacrifice: C.Explain.sacrifice(pos, move), prevOppLoss: 0, isRecapture: false,
  }).cls;
}
const offered = (line, fen) => { const { pos, move } = setup(line, fen); return C.Explain.sacrifice(pos, move); };

const LEGAL = 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5';
const OPERA = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5 Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7 Nxd7 Qb8';

test('mate de Légal: entregar a dama é brilhante', () => assert.equal(judge(LEGAL), 'brilliant'));
test('partida da Ópera: Qb8+ é brilhante mesmo com a partida já ganha', () => assert.equal(judge(OPERA), 'brilliant'));

test('sacrifício de qualidade conta', () => assert.ok(offered('Rxc6', '6k1/1p3ppp/2n5/8/8/8/5PPP/2R3K1 w - - 0 1') >= 150));
test('troca igual não é sacrifício', () => assert.equal(offered('e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3'), 0));
test('peça que já estava pendurada não é sacrifício', () => assert.equal(offered('Kg2', '6k1/8/8/4p3/3N4/8/8/6K1 w - - 0 1'), 0));
test('peão entregue não conta', () => assert.equal(offered('e4 d5 exd5 c6 dxc6 Qd5'), 0));

test('mate simples, sem entregar nada, é só o melhor lance', () => assert.equal(judge('f3 e5 g4 Qh4'), 'best'));
test('sair de xeque deixando o que já estava perdido não é sacrifício', () =>
  assert.equal(offered('Ke1', '5b2/Qp1R3p/4pk2/pq6/8/P4P1P/5P2/5K1R w - - 5 39'), 0));
