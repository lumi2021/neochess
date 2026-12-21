/* Ponto de entrada do Web Worker. Se criar um arquivo novo em js/engine/, acrescente aqui
   E nas tags <script data-engine> do index.html (a ordem importa). */
importScripts(
  '../engine/constants.js',
  '../engine/zobrist.js',
  '../engine/position.js',
  '../engine/evaluate.js',
  '../engine/search.js',
  '../engine/book.js',
  '../engine/explain.js',
  '../engine/judge.js',
  '../engine/tasks.js',
  'handler.js'
);
