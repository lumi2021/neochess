/* Leitura do tabuleiro: dois bots jogam, a partida para num momento aleatório e o usuário marca
   o que está acontecendo (xeques, ameaças, defesas, cravadas e peças sem defesa). Vale pontos. */
import { clearPieces, resetBoard, setController } from './board-model';
import { storage } from './config';
import { createWorker, type EngineWorker } from './engine-client';
import { currentSerial, drawPuzzle, enterPuzzle, moveController, play } from './puzzle';
import { sfx } from './sound';
import { S } from './state';
import { emit } from './store';
import type { Arrow, Controller, Mark, PuzzleState, ReadResult, ReadState } from './types';

export const TOOLS: ChessNS.RelType[] = ['check', 'active', 'passive', 'defense', 'pin', 'loose'];
const MOVE_MS = 250, MAX_PLIES = 80;   // intervalo mínimo entre os lances dos bots
const BOT_LEVELS = [2, 2];   // brancas, pretas: rápidos, e erram o bastante para a posição ter o que ler

let tool: ChessNS.RelType = 'active';   // continua o mesmo de uma posição para a outra
let bot: EngineWorker | null = null;
export const currentTool = () => tool;
export const bestScore = () => storage.get('readBest', 0);

const between = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

export function setTool(next: ChessNS.RelType) {
  tool = next;
  const p = S.puzzle, r = p?.read;
  if (p && r) {
    p.from = -1;
    if (r.result) r.focus = r.focus === next ? null : next;   // depois de corrigir, a paleta vira filtro
    drawPuzzle();
  }
  emit();
}

export function stopRead() { bot?.cancel(); }

/* ---------- a partida entre bots ---------- */
export function openRead(total = 0, rounds = 0) {
  const read: ReadState = { watching: true, moves: [], pauseAt: between(10, 30), startedAt: 0, rounds, total, result: null, focus: null };
  enterPuzzle({ kind: 'read', pos: Chess.Position.fromFen(Chess.START_FEN), read, busy: true });
  sfx('start');
  step();
}

function step() {
  const p = S.puzzle, r = p?.read;
  if (!p || !r || !r.watching) return;
  const id = currentSerial(), t0 = performance.now();
  bot ||= createWorker();
  bot.run({ type: 'play', startFen: Chess.START_FEN, moves: r.moves, level: BOT_LEVELS[p.pos.turn] }).promise.then((res) => {
    setTimeout(() => {
      if (id !== currentSerial() || S.puzzle !== p) return;
      const legal = p.pos.legalMoves();
      const m = res?.move && legal.includes(res.move) ? res.move : legal[between(0, legal.length - 1)];
      play(p, m);
      r.moves = [...r.moves, m];
      const over = p.pos.status().over;
      if (!over && r.moves.length >= r.pauseAt) pause(p, r);
      else if (over || r.moves.length >= MAX_PLIES) { openRead(r.total, r.rounds); return; }   // acabou: começa outra
      else step();
      drawPuzzle(); emit();
    }, Math.max(0, MOVE_MS - (performance.now() - t0)));
  });
}

function pause(p: PuzzleState, r: ReadState) {
  r.watching = false; r.startedAt = performance.now();
  p.items = Chess.Puzzle.reading(p.pos); p.marks = []; p.from = -1; p.status = 'solving';
  setController(readController());
  sfx('check');
}

export function resume() {
  const p = S.puzzle, r = p?.read;
  if (!p || !r || !r.result) return;
  r.result = null; r.focus = null; r.watching = true; r.pauseAt = r.moves.length + between(4, 12);
  p.items = null; p.marks = []; p.from = -1;
  if (r.moves.length >= MAX_PLIES - 4) { openRead(r.total, r.rounds); return; }
  resetBoard(); setController(moveController); drawPuzzle(); emit();
  step();
}
export function newGame() {
  const r = S.puzzle?.read;
  clearPieces();
  openRead(r?.total, r?.rounds);
}

/* ---------- marcação ---------- */
/* arrasta (ou toca duas vezes) de quem faz até quem sofre */
function draw(from: number, to: number) {
  const p = S.puzzle!, r = p.read!;
  if (r.watching || r.result) return;
  const b = p.pos.board;
  const toggle = (rel: ChessNS.Rel) => {
    const same = (m: ChessNS.Rel) => m.type === rel.type && m.from === rel.from && m.to === rel.to;
    p.marks = p.marks.some(same) ? p.marks.filter((m) => !same(m)) : [...p.marks, rel];
  };
  if (tool === 'loose') {
    if (from === to && b[to] && (b[to] & 7) !== Chess.K) toggle({ type: 'loose', from: to, to });
  } else {
    const start = from !== to ? from : p.from;   // arrasto, ou segundo toque
    if (start >= 0 && start !== to && b[start] && b[to]) {
      const sameColor = (b[start] >> 3) === (b[to] >> 3);
      if (sameColor === (tool === 'defense')) { toggle({ type: tool, from: start, to }); p.from = -1; }
      else p.from = from === to ? to : -1;   // tocou numa peça da mesma cor: ela vira a origem
    } else p.from = from === to && b[to] && p.from !== to ? to : -1;
  }
  drawPuzzle(); emit();
}

/* montado só na hora de usar: puzzle.ts e read.ts se importam, e no carregamento moveController pode ainda não existir */
const readController = (): Controller => ({ ...moveController, canPlay: () => false, draw });

export function clearMarks() {
  const p = S.puzzle!;
  p.marks = []; p.from = -1;
  drawPuzzle(); emit();
}

export function check() {
  const p = S.puzzle!, r = p.read!;
  if (!p.items || r.watching || r.result) return;
  const { right, wrong, missed } = Chess.Puzzle.grade(p.items, p.marks);
  const seconds = (performance.now() - r.startedAt) / 1000;
  const s = Chess.Puzzle.score(right.length, wrong.length, missed.length, seconds);
  const byType = Object.fromEntries(TOOLS.map((type) => [type, {
    right: right.filter((x) => x.type === type).length, total: p.items!.filter((x) => x.type === type).length,
    wrong: wrong.filter((x) => x.type === type).length,
  }])) as ReadResult['byType'];
  r.result = { ...s, seconds, byType };
  r.rounds++; r.total += s.score; p.status = 'done'; p.from = -1;
  if (s.score > bestScore()) storage.set('readBest', s.score);
  sfx(s.accuracy >= 0.6 ? 'good' : 'bad');
  drawPuzzle(); emit();
}

/* ---------- desenho ---------- */
export function readDrawing(p: PuzzleState) {
  const marks: Mark[] = [], arrows: Arrow[] = [], r = p.read!;
  const add = (rel: ChessNS.ReadItem, state?: 'ok' | 'wrong' | 'miss') => {
    if (r.focus && rel.type !== r.focus) return;
    if (rel.type === 'loose') { marks.push({ sq: rel.to, kind: 'pz-loose' + (state ? ' ' + state : '') }); return; }
    arrows.push({ from: rel.from, to: rel.to, kind: rel.type, via: rel.type === 'pin' ? between_(p, rel.from, rel.to) : undefined, state });
  };
  if (p.items) {
    if (r.result) {
      const { right, wrong, missed } = Chess.Puzzle.grade(p.items, p.marks);
      missed.forEach((x) => add(x, 'miss'));
      right.forEach((x) => add(x, 'ok'));
      wrong.forEach((x) => add(x, 'wrong'));
    } else p.marks.forEach((m) => add(m));
    if (p.from >= 0) marks.push({ sq: p.from, kind: 'pz-from' });
  }
  return { marks, arrows };
}

/* a peça atravessada por uma seta de cravada: a primeira no caminho */
function between_(p: PuzzleState, from: number, to: number) {
  const df = Math.sign((to & 7) - (from & 7)), dr = Math.sign((to >> 3) - (from >> 3));
  for (let f = (from & 7) + df, rk = (from >> 3) + dr; f >= 0 && f < 8 && rk >= 0 && rk < 8 && rk * 8 + f !== to; f += df, rk += dr) {
    if (p.pos.board[rk * 8 + f]) return rk * 8 + f;
  }
  return undefined;
}
