import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/load-engine.js';

const C = globalThis.Chess;
test('todas as linhas do livro podem ser jogadas (o treino depende disso)', () => {
  for (const line of C.Book.LINES) {
    const pos = C.Position.fromFen(C.START_FEN);
    for (const san of line.seq) {
      const m = pos.legalMoves().find((x) => pos.san(x).replace(/[+#]/g, '') === san);
      assert.ok(m, line.name.pt + ': ' + line.seq.join(' ') + ' (parou em ' + san + ')');
      pos.make(m);
    }
  }
});
