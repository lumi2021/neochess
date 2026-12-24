/* Modo puzzles. Enquanto S.puzzle existe, o tabuleiro mostra o puzzle e a partida fica em pausa. */
import { loc, t, type Text } from '../i18n';
import { animate, board, clearPieces, clearSelection, resetBoard, setController, show } from './board-model';
import { storage } from './config';
import data from './puzzles.json';
import { openRead, readDrawing, stopRead } from './read';
import { sfx } from './sound';
import { dropTrain } from './train';
import { S } from './state';
import { emit } from './store';
import type { Arrow, Controller, Mark, PuzzleKind, PuzzleState } from './types';

interface Item { fen: string; n?: number; line?: string[] }
const BANK = data as Record<Exclude<PuzzleKind, 'read'>, Item[]>;

export const GROUPS: { id: 'reading' | 'tactics'; kinds: PuzzleKind[] }[] = [
  { id: 'reading', kinds: ['read'] },
  { id: 'tactics', kinds: ['mate', 'capture', 'fork', 'brilliant'] },
];
export const count = (k: PuzzleKind) => (k === 'read' ? 0 : BANK[k].length);

const solved: Record<string, number[]> = storage.get('puzzlesSolved', {});
export const solvedCount = (k: PuzzleKind) => (solved[k] || []).filter((i) => i < count(k)).length;

let serial = 0;   // invalida respostas atrasadas quando o puzzle muda
export const currentSerial = () => serial;

const later = (ms: number, fn: () => void) => {
  const id = serial;
  setTimeout(() => { if (id === serial && S.puzzle) { fn(); drawPuzzle(); emit(); } }, ms);
};

const wasFlipped = { v: null as null | boolean };

/* ---------- desenho ---------- */
function drawing(p: PuzzleState) {
  if (p.read) return readDrawing(p);
  const marks: Mark[] = p.hint >= 0 ? [{ sq: p.hint, kind: 'hintfrom' }] : [];
  return { marks, arrows: p.arrows };
}

export function drawPuzzle() {
  const p = S.puzzle!;
  const { pos, last } = p;
  show({
    board: new Int8Array(pos.board), from: last ? last & 63 : -1, to: last ? (last >> 6) & 63 : -1,
    // na leitura, o destaque de xeque entregaria a resposta
    check: !p.read && pos.inCheck() ? pos.king[pos.turn] : -1, badge: p.badge, ...drawing(p),
  });
}

export const moveController: Controller = {
  board: () => S.puzzle!.pos.board,
  turn: () => S.puzzle!.pos.turn,
  legal: () => S.puzzle!.pos.legalMoves(),
  canPlay: () => S.puzzle?.status === 'solving' && !S.puzzle.busy,
  onMove: tryMove,
};

/* ---------- abrir, avançar, sair ---------- */
export function openPuzzle(kind: PuzzleKind, index?: number) {
  if (kind === 'read') { openRead(); return; }
  if (!count(kind)) return;
  if (index === undefined) {
    const done = new Set(solved[kind] || []), all = BANK[kind].map((_, i) => i);
    const current = S.puzzle?.kind === kind ? S.puzzle.index : -1;
    let pool = all.filter((i) => !done.has(i) && i !== current);
    if (!pool.length) pool = all.filter((i) => i !== current);
    index = pool.length ? pool[Math.floor(Math.random() * pool.length)] : 0;
  }
  const item = BANK[kind][index];
  enterPuzzle({ kind, index, pos: Chess.Position.fromFen(item.fen), line: item.line || [], mateIn: item.n || 0 });
}

/* monta o estado comum e toma conta do tabuleiro */
export function enterPuzzle(init: Pick<PuzzleState, 'kind' | 'pos'> & Partial<PuzzleState>) {
  serial++; stopRead(); dropTrain(true);
  if (wasFlipped.v === null) wasFlipped.v = S.flipped;
  S.puzzle = {
    index: 0, side: init.pos.turn, items: null, marks: [], from: -1, line: [], mateIn: 0, step: 0,
    status: 'solving', message: null, hint: -1, last: 0, badge: null, busy: false, failed: false, read: null, arrows: [], ...init,
  };
  S.flipped = !init.read && init.pos.turn === 1; S.result = null; S.tab = 'puzzle';
  clearPieces(); resetBoard(); setController(moveController);
  drawPuzzle(); emit();
}

/* volta à lista de categorias sem sair da aba; devolve o tabuleiro à partida */
export function closePuzzle(restore: () => void) {
  if (!S.puzzle) return;
  serial++; stopRead();
  S.puzzle = null;
  if (wasFlipped.v !== null) S.flipped = wasFlipped.v;
  wasFlipped.v = null;
  restore();
}

/* partida nova por cima de um puzzle: só descarta o puzzle (o jogo monta o próprio tabuleiro) */
export function dropPuzzle() { serial++; stopRead(); S.puzzle = null; wasFlipped.v = null; }

/* ---------- resolução ---------- */
function markSolved(p: PuzzleState) {
  if (p.failed) return;   // só conta quem acertou sem ver a solução
  const list = (solved[p.kind] ||= []);
  if (!list.includes(p.index)) { list.push(p.index); storage.set('puzzlesSolved', solved); }
}
function finish(p: PuzzleState, message: Text) {
  p.status = 'done'; p.message = message; p.busy = false;
  markSolved(p);
  sfx('good');
}

export function play(p: PuzzleState, m: number) {
  const color = p.pos.turn, capture = (m >> 16) & Chess.CAP;
  animate(m, color);
  p.pos.make(m); p.last = m; p.hint = -1; p.arrows = [];
  sfx(p.pos.inCheck() ? 'check' : capture ? 'capture' : 'move');
}

const sanMove = (p: PuzzleState, san: string) => p.pos.legalMoves().find((m) => p.pos.san(m) === san) ?? 0;

/* o lance resolve o passo atual? */
function isRight(p: PuzzleState, m: number) {
  if (p.kind === 'mate') return Chess.Puzzle.mateMoves(p.pos, p.mateIn - p.step).includes(m);
  if (p.kind === 'fork') return !!Chess.Puzzle.forkLine(p.pos, m);   // qualquer garfo que se consuma vale
  return p.pos.san(m) === p.line[0];
}

/* setas da peça do garfo até tudo o que ela passa a atacar (calcular antes de jogar o lance) */
function forkArrows(p: PuzzleState, m: number): Arrow[] {
  if (p.kind !== 'fork') return [];
  const from = (m >> 6) & 63;
  return Chess.Puzzle.forkTargets(p.pos, m).map((to) => ({ from, to, kind: 'threat' as const }));
}

/* a continuação do garfo que foi jogado (pode não ser o do banco) */
function forkSans(p: PuzzleState, m: number) {
  const line = Chess.Puzzle.forkLine(p.pos, m);
  if (!line) return p.line;
  const pos = Chess.Position.fromFen(p.pos.toFen());
  return line.map((x) => { const san = pos.san(x); pos.make(x); return san; });
}

/* depois do acerto, mostra como a linha continua; "wait" dá tempo de ver as setas do garfo */
function showRest(p: PuzzleState, i: number, wait = p.kind === 'fork' ? FORK_STEP : 800) {
  const m = i < p.line.length ? sanMove(p, p.line[i]) : 0;
  if (!m) return;
  later(wait, () => { p.badge = null; play(p, m); showRest(p, i + 1); });
}

const FORK_PAUSE = 700, FORK_STEP = 350;   // ms: setas na tela, e entre os lances seguintes

function tryMove(m: number) {
  const p = S.puzzle!;
  clearSelection(true);
  const right = isRight(p, m), san = p.pos.san(m), fork = right ? forkArrows(p, m) : [];
  if (right && p.kind === 'fork') p.line = forkSans(p, m);
  play(p, m);
  p.arrows = fork;
  if (!right) {
    p.failed = true; p.busy = true;
    p.message = loc(() => t().puzzle.notIt(san));
    p.badge = { sq: (m >> 6) & 63, cls: 'mistake' };
    drawPuzzle(); emit();
    later(900, () => { p.pos.unmake(); p.last = 0; p.badge = null; p.busy = false; });
    return;
  }
  p.badge = { sq: (m >> 6) & 63, cls: p.kind === 'brilliant' ? 'brilliant' : 'best' };
  if (p.kind === 'mate' && p.pos.legalMoves().length) {
    p.step++; p.busy = true;
    p.message = loc(() => t().puzzle.goOn(san));
    later(700, () => { p.badge = null; play(p, Chess.Puzzle.bestDefense(p.pos, p.mateIn - p.step)); p.busy = false; });
  } else if (p.kind === 'mate') finish(p, loc(() => t().puzzle.mated));
  else {
    const rest = p.line.slice(1).join(' ');
    finish(p, loc(() => t().puzzle.solved(san, rest)));
    showRest(p, 1, fork.length ? FORK_PAUSE : undefined);
  }
  drawPuzzle(); emit();
}

export function hint() {
  const p = S.puzzle!;
  if (p.read || p.status !== 'solving' || p.busy) return;
  const m = p.kind === 'mate' ? Chess.Puzzle.mateMoves(p.pos, p.mateIn - p.step)[0] : sanMove(p, p.line[0]);
  if (!m) return;
  p.failed = true; p.hint = m & 63; p.message = loc(() => t().puzzle.look);
  drawPuzzle(); emit();
}

export function reveal() {
  const p = S.puzzle!;
  if (p.read || p.status !== 'solving' || p.busy) return;
  p.failed = true; p.badge = null; clearSelection(true); board.promo = null;
  {
    const m = p.kind === 'mate' ? Chess.Puzzle.mateMoves(p.pos, p.mateIn - p.step)[0] : sanMove(p, p.line[0]);
    if (!m) return;
    p.status = 'done';
    const san = p.pos.san(m);
    const line = p.kind === 'mate' ? san : p.line.join(' ');
    p.message = loc(() => t().puzzle.solution(line));
    const fork = forkArrows(p, m);
    play(p, m);
    p.arrows = fork;
    if (p.kind === 'mate') {
      if (p.pos.legalMoves().length) {
        later(700, () => {
          play(p, Chess.Puzzle.bestDefense(p.pos, p.mateIn - p.step - 1));
          later(700, () => { const last = Chess.Puzzle.mateMoves(p.pos, 1)[0]; if (last) play(p, last); });
        });
      }
    } else showRest(p, 1, fork.length ? FORK_PAUSE : undefined);
  }
  drawPuzzle(); emit();
}
