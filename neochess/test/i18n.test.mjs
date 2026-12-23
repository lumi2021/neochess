import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../src/load-engine.js';

const tree = JSON.parse(readFileSync(new URL('../src/engine/book.json', import.meta.url), 'utf8'));

test('toda abertura tem nome nos dois idiomas, com o mesmo uso do "*"', () => {
  (function walk(nodes) {
    for (const [moves, node] of Object.entries(nodes)) {
      assert.ok(node.name && node.en, moves);
      assert.equal(node.name.includes('*'), node.en.includes('*'), moves + ': ' + node.name + ' / ' + node.en);
      walk(node.variants || {});
    }
  })(tree);
});

test('o nome da abertura segue o idioma pedido', () => {
  const sans = ['e4', 'c5'];
  assert.equal(globalThis.Chess.Book.name(sans), 'Defesa Siciliana');
  assert.equal(globalThis.Chess.Book.name(sans, 'en'), 'Sicilian Defense');
});

test('erros de FEN saem como código, para a interface traduzir', () => {
  assert.throws(() => globalThis.Chess.Position.fromFen('x'), (e) => e.message.startsWith('fen.') && Array.isArray(e.args));
});
