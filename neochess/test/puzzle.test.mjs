/* Puzzles: regras e banco. Rode com: npm test */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import '../src/load-engine.js';

const C = globalThis.Chess, Z = C.Puzzle;
const BANK = JSON.parse(readFileSync(new URL('../src/app/puzzles.json', import.meta.url), 'utf8'));
const at = (fen) => C.Position.fromFen(fen);
const names = (list) => list.map(C.sqName).sort();

const sq = (name) => 'abcdefgh'.indexOf(name[0]) + (name[1] - 1) * 8;
const rel = (fen, type) => Z.reading(at(fen)).filter((i) => !type || i.type === type)
  .map((i) => `${i.type} ${C.sqName(i.from)}>${C.sqName(i.to)}`).sort();

test('cravada vai da atacante até o alvo, atravessando a cravada', () => {
  const pin = (fen) => Z.reading(at(fen)).filter((i) => i.type === 'pin').map((i) => [i.from, i.via, i.to].map(C.sqName).join(' '));
  assert.deepEqual(pin('4k3/8/8/1b6/8/3N4/8/6K1 w - - 0 1'), []);                        // rei fora da linha
  assert.deepEqual(pin('4k3/8/8/1b6/8/3N4/8/5K2 w - - 0 1'), ['b5 d3 f1']);              // absoluta
  assert.deepEqual(pin('3qk3/4n3/8/6B1/8/8/8/4K3 b - - 0 1'), ['g5 e7 d8']);            // relativa
});
test('rei não protege o que ele não conseguiria recapturar', () => {
  const d = (fen) => rel(fen, 'defense').includes('defense e1>d2');
  assert.ok(d('6k1/8/8/b7/8/8/3N4/4K3 w - - 0 1'));        // um atacante: o rei recaptura
  assert.ok(!d('3r2k1/8/8/b7/8/8/3N4/4K3 w - - 0 1'));     // bispo e torre: recapturar seria entrar em xeque
});
test('ameaça ativa é a captura de quem joga que ganha material; o resto é passiva', () => {
  const fen = '4k3/8/8/3r4/3N4/8/8/R3K3 b - - 0 1';
  assert.deepEqual(rel(fen, 'active'), ['active d5>d4']);
  assert.deepEqual(rel(fen.replace(' b ', ' w '), 'active'), []);
  assert.deepEqual(rel(fen.replace(' b ', ' w '), 'passive'), ['passive d5>d4']);
});
test('defesas e peças sem defesa valem para os dois lados, peões incluídos', () => {
  const fen = '4k3/4p3/8/8/8/8/3P4/3RK3 w - - 0 1';
  assert.deepEqual(rel(fen, 'defense'), ['defense d1>d2', 'defense e1>d1', 'defense e1>d2', 'defense e8>e7']);
  assert.deepEqual(rel(fen, 'loose'), []);
  assert.deepEqual(rel('4k3/8/8/8/8/p7/8/4K2N w - - 0 1', 'loose'), ['loose a3>a3', 'loose h1>h1']);
});
test('peça cravada não defende nem ataca fora da linha', () => {
  const fen = '4r1k1/8/8/8/8/2P5/4N3/4K3 w - - 0 1';   // cavalo e2 cravado: não defende c3
  assert.deepEqual(rel(fen, 'loose'), ['loose c3>c3', 'loose e8>e8']);
  /* o rei protege o cavalo: se a torre capturar, ele recaptura */
  assert.ok(rel(fen, 'defense').includes('defense e1>e2'));
});
test('xeque aponta quem dá o xeque; xeque duplo tem duas setas', () => {
  assert.deepEqual(rel('4r2k/8/8/8/8/8/1q6/N3K3 w - - 0 1', 'check'), ['check e8>e1']);
  assert.equal(rel('4r2k/8/8/8/8/3n4/8/4K3 w - - 0 1', 'check').length, 2);
});
test('correção e pontuação', () => {
  const items = Z.reading(at('4k3/8/8/3r4/3N4/8/8/R3K3 b - - 0 1'));
  const g = Z.grade(items, [{ type: 'active', from: sq('d5'), to: sq('d4') }, { type: 'defense', from: sq('a1'), to: sq('d4') }]);
  assert.equal(g.right.length, 1);
  assert.equal(g.wrong.length, 1);
  assert.equal(g.missed.length, items.length - 1);
  assert.equal(Z.score(4, 0, 0, 10).score, 1000);
  assert.equal(Z.score(2, 1, 1, 10).score, 500);            // metade do acerto
  assert.equal(Z.score(4, 0, 0, 9999).score, 500);          // devagar: no mínimo metade
  assert.equal(Z.score(0, 0, 4, 5).score, 0);
});

test('garfo só vale se se consumar contra qualquer resposta', () => {
  const find = (pos, san) => pos.legalMoves().find((m) => pos.san(m) === san);
  const royal = at('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1');
  assert.equal(Z.forkLine(royal, find(royal, 'Nc7+')).length, 3);
  /* a dama preta defende d7 e captura a dama que "garfa": não há garfo */
  const fake = at('4r3/2q3k1/1p2P1P1/2P2Q2/8/1B2K3/P7/R7 w - - 1 49');
  assert.equal(Z.forkLine(fake, find(fake, 'Qf7+')), null);
});
test('todo garfo do banco termina com a peça do garfo capturando um alvo', () => {
  for (const p of BANK.fork) {
    const pos = at(p.fen), m = pos.legalMoves().find((x) => pos.san(x) === p.line[0]);
    const line = Z.forkLine(pos, m);
    assert.ok(line, p.fen);
    assert.equal(line[2] & 63, (m >> 6) & 63, p.fen);
  }
});
test('mate em 1 e em 2', () => {
  assert.equal(Z.mateMoves(at('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'), 1).length, 1);
  const two = at('2r3k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1');
  assert.equal(Z.mateMoves(two, 1).length, 0);
  assert.ok(Z.mateMoves(two, 2).length >= 1);
});

test('todos os puzzles do banco têm solução', () => {
  for (const [kind, list] of Object.entries(BANK)) {
    assert.ok(list.length > 0, kind + ' vazio');
    for (const p of list) {
      const pos = at(p.fen), msg = `${kind}: ${p.fen}`;
      if (kind === 'mate') {
        assert.ok(Z.mateMoves(pos, p.n).length, msg);
        if (p.n > 1) assert.equal(Z.mateMoves(pos, p.n - 1).length, 0, msg);
      } else {
        for (const san of p.line) {
          const m = pos.legalMoves().find((x) => pos.san(x) === san);
          assert.ok(m, msg + ' lance ' + san);
          pos.make(m);
        }
      }
    }
  }
});
