/* Aberturas: nomes (para a interface e para marcar lances "teóricos") e um pequeno
   repertório para o computador jogar as primeiras jogadas.
   As aberturas ficam em book.json, em árvore:
     "lances em SAN": { "name": "português", "en": "inglês", "variants": { "lances seguintes": { ... } } }
   Em "name" e "en", "*" é o nome do nó pai. Qualquer prefixo de um caminho conta como teoria. Com "theory": false, o nó (e os filhos) só dá nome:
   os lances não ganham o selo "Teórico". */
import tree from './book.json' with { type: 'json' };

(function (root) {
'use strict';
var C = root.Chess;

function strip(s) { return s.replace(/[+#]/g, ''); }
function stripAll(a) { return a.map(strip); }

/* achata a árvore em uma lista de { seq, name: { pt, en } } */
var LINES = [];
(function walk(nodes, seq, parent, parentTheory) {
  Object.keys(nodes).forEach(function (moves) {
    var node = nodes[moves], full = seq.concat(stripAll(moves.split(' ')));
    var name = { pt: node.name.replace('*', parent.pt), en: node.en.replace('*', parent.en) };
    var theory = parentTheory && node.theory !== false;
    LINES.push({ seq: full, name: name, theory: theory });
    if (node.variants) walk(node.variants, full, name, theory);
  });
})(tree, [], { pt: '', en: '' }, true);

/* nome (no idioma "lang") da abertura mais específica que já foi jogada, ou null */
function name(sans, lang) {
  sans = stripAll(sans);
  var best = null, bl = 0;
  LINES.forEach(function (l) {
    if (l.seq.length > sans.length || l.seq.length <= bl) return;
    for (var i = 0; i < l.seq.length; i++) if (sans[i] !== l.seq[i]) return;
    best = l.name; bl = l.seq.length;
  });
  return best && best[lang || 'pt'];
}

/* a sequência inteira (começando da posição inicial) ainda é teoria conhecida? */
function isBook(sans) {
  sans = stripAll(sans);
  if (!sans.length) return false;
  return LINES.some(function (l) {
    if (!l.theory || sans.length > l.seq.length) return false;
    for (var i = 0; i < sans.length; i++) if (sans[i] !== l.seq[i]) return false;
    return true;
  });
}

/* repertório do computador: sequência jogada até aqui -> opções de resposta */
var PLAY = {
  '': ['e4', 'e4', 'd4', 'd4', 'c4', 'Nf3'],
  'e4': ['e5', 'c5', 'e6', 'c6'],
  'd4': ['d5', 'Nf6', 'd5'],
  'c4': ['e5', 'Nf6', 'c5'],
  'Nf3': ['d5', 'Nf6', 'c5'],
  'e4 e5': ['Nf3', 'Nf3', 'Nc3', 'Bc4'],
  'e4 c5': ['Nf3', 'Nf3', 'c3'],
  'e4 e6': ['d4'], 'e4 c6': ['d4'],
  'd4 d5': ['c4', 'Nf3', 'Bf4'],
  'd4 Nf6': ['c4', 'Nf3', 'Bg5'],
  'e4 e5 Nf3': ['Nc6', 'Nc6', 'Nf6'],
  'e4 e5 Nf3 Nc6': ['Bb5', 'Bc4', 'd4'],
  'e4 c5 Nf3': ['d6', 'Nc6', 'e6'],
  'd4 d5 c4': ['e6', 'c6', 'dxc4'],
  'd4 Nf6 c4': ['e6', 'g6']
};
function playMove(pos, sanList) {
  var opts = PLAY[stripAll(sanList).join(' ')];
  if (!opts) return 0;
  var want = opts[Math.floor(Math.random() * opts.length)], ms = pos.legalMoves();
  for (var i = 0; i < ms.length; i++) if (pos.san(ms[i]) === want) return ms[i];
  return 0;
}

C.Book = { LINES: LINES, name: name, isBook: isBook, playMove: playMove };
})(typeof self !== 'undefined' ? self : globalThis);
