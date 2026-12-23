/* Puzzles: regras e banco. Rode com: npm test */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import '../src/load-engine.js';

const C = globalThis.Chess, Z = C.Puzzle;
const BANK = JSON.parse(readFileSync(new URL('../src/app/puzzles.json', import.meta.url), 'utf8'));
const at = (fen) => C.Position.fromFen(fen);
const names = (list) => list.map(C.sqName).sort();

test('cravada absoluta e relativa', () => {
  assert.deepEqual(names(Z.pinned(at('4k3/8/8/1b6/8/3N4/4K3/8 w - - 0 1'))), ['d3']);     // rei atrás
  assert.deepEqual(names(Z.pinned(at('4k3/8/8/1b6/8/3N4/8/6K1 w - - 0 1'))), []);        // rei fora da linha
  assert.deepEqual(names(Z.pinned(at('3qk3/4n3/8/6B1/8/8/8/4K3 b - - 0 1'))), ['e7']);   // dama atrás
});
test('peça atacada e sem defesa está em perigo; a defendida por peça mais barata, não', () => {
  const loose = at('4k3/8/8/3r4/3N4/8/8/R3K3 w - - 0 1');
  assert.deepEqual(names(Z.inDanger(loose)), ['d4']);
  assert.deepEqual(names(Z.safe(loose)), ['a1']);
  assert.deepEqual(names(Z.inDanger(at('4k3/8/8/3r4/8/8/3N4/4K3 w - - 0 1'))), []);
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
      if (kind === 'hanging') assert.ok(Z.inDanger(pos).length, msg);
      else if (kind === 'safe') assert.ok(Z.safe(pos).length, msg);
      else if (kind === 'pinned') assert.ok(Z.pinned(pos).length, msg);
      else if (kind === 'mate') {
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
