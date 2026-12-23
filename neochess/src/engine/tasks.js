/* Tarefas que o motor executa a pedido da interface (no Web Worker ou, na falta dele, na thread principal).
   Chess.runTask(task, emit) -> resultado final; emit(info) recebe progresso (só nas análises).

   task.type 'play':    { startFen, moves, level }  -> { move, score, depth, book }
   task.type 'analyze': { startFen, moves, depth, timeMs, second, secondTimeMs }
                        -> { best, score, depth, pv, second:{move,score,depth}|null }
   "moves" é a lista de lances (inteiros) a partir de startFen; os scores são de quem joga na posição final. */
(function (root) {
'use strict';
var C = root.Chess, MATE = C.MATE;

/* níveis do computador: profundidade, tempo, "ruído" (sorteio entre lances parecidos, em cp) e
   deslizes: lapse = chance por lance de jogar sem olhar a resposta; maxLoss = maior perda (cp) num deslize */
C.LEVELS = [null,
  { depth: 1, timeMs: 200, noise: 260, lapse: 0.35, maxLoss: 900 },
  { depth: 2, timeMs: 400, noise: 90, lapse: 0.20, maxLoss: 550 },
  { depth: 3, timeMs: 900, noise: 22, lapse: 0.08, maxLoss: 350, seesMate: true },
  { depth: 6, timeMs: 1800, noise: 0 },
  { depth: 10, timeMs: 3500, noise: 0 }
];

function replay(task) {
  var pos = C.Position.fromFen(task.startFen), i;
  for (i = 0; i < task.moves.length; i++) pos.make(task.moves[i]);
  return pos;
}

function play(task) {
  var pos = C.Position.fromFen(task.startFen), sans = [], i, opts = Object.assign({}, C.LEVELS[task.level]);
  var useBook = task.level >= 2 && task.startFen === C.START_FEN && task.moves.length < 10;
  for (i = 0; i < task.moves.length; i++) { if (useBook) sans.push(pos.san(task.moves[i])); pos.make(task.moves[i]); }
  if (useBook) {
    var bm = C.Book.playMove(pos, sans);
    if (bm) return { id: task.id, type: 'result', move: bm, score: 0, depth: 0, book: true };
  }
  if (opts.lapse && Math.random() < opts.lapse) {
    var slip = C.Human.lapse(pos, opts);
    if (slip) return { id: task.id, type: 'result', move: slip, score: 0, depth: 0, lapse: true };
  }
  var r = C.search(pos, opts);
  return { id: task.id, type: 'result', move: r.move, score: r.score, depth: r.depth };
}

function analyze(task, emit) {
  var pos = replay(task), st = pos.status(), id = task.id;
  if (st.over) {   // posição final: sem busca
    return { id: id, type: 'result', terminal: st.type, depth: 99, best: 0, pv: [], second: null,
             score: st.type === 'checkmate' ? -MATE : 0 };
  }
  var res = C.search(pos, {
    depth: task.depth || 12, timeMs: task.timeMs || 1000, analyze: true,
    onInfo: function (info) { if (emit) emit({ id: id, type: 'info', depth: info.depth, score: info.score, pv: info.pv, nodes: info.nodes, time: info.time }); }
  });
  var out = { id: id, type: 'result', depth: res.depth, score: res.score, best: res.move, pv: res.pv, nodes: res.nodes, second: null };
  if (task.second && res.move && res.depth > 0 && Math.abs(res.score) < MATE - 200) {
    var r2 = C.search(pos, { depth: Math.max(3, res.depth), timeMs: task.secondTimeMs || 800, analyze: true, exclude: [res.move] });
    if (r2.move && r2.score !== null && r2.depth > 0) out.second = { move: r2.move, score: r2.score, depth: r2.depth };
  }
  return out;
}

C.runTask = function (task, emit) {
  if (task.type === 'play') return play(task);
  if (task.type === 'analyze') return analyze(task, emit);
  return { id: task.id, type: 'result', error: 'tarefa desconhecida: ' + task.type };
};
})(typeof self !== 'undefined' ? self : globalThis);
