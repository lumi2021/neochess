/* Modo puzzles. Enquanto S.puzzle existe, o tabuleiro mostra o puzzle e a partida fica em pausa. */
import { loc, t, type Text } from '../i18n';
import { animate, board, clearPieces, clearSelection, resetBoard, setController, show } from './board-model';
import { storage } from './config';
import data from './puzzles.json';
import { sfx } from './sound';
import { S } from './state';
import { emit } from './store';
import type { Controller, Mark, PuzzleKind, PuzzleState } from './types';

interface Item { fen: string; n?: number; line?: string[] }
const BANK = data as Record<PuzzleKind, Item[]>;

export const GROUPS: { id: 'reading' | 'tactics'; kinds: PuzzleKind[] }[] = [
  { id: 'reading', kinds: ['hanging', 'safe', 'pinned'] },
  { id: 'tactics', kinds: ['mate', 'capture', 'fork', 'brilliant'] },
];
const READING: PuzzleKind[] = ['hanging', 'safe', 'pinned'];
export const isReading = (k: PuzzleKind) => READING.includes(k);
export const count = (k: PuzzleKind) => BANK[k].length;

const solved: Record<string, number[]> = storage.get('puzzlesSolved', {});
export const solvedCount = (k: PuzzleKind) => (solved[k] || []).filter((i) => i < count(k)).length;

let serial = 0;   // invalida respostas atrasadas quando o puzzle muda
const later = (ms: number, fn: () => void) => {
  const id = serial;
  setTimeout(() => { if (id === serial && S.puzzle) { fn(); drawPuzzle(); emit(); } }, ms);
};

const wasFlipped = { v: null as null | boolean };

/* ---------- desenho ---------- */
function marksOf(p: PuzzleState): Mark[] {
  const out: Mark[] = [];
  if (p.answer) {
    if (p.status === 'solving') p.marks.forEach((sq) => out.push({ sq, kind: 'pz-pick' }));
    else {
      p.answer.forEach((sq) => out.push({ sq, kind: p.marks.includes(sq) ? 'pz-ok' : 'pz-miss' }));
      p.marks.filter((sq) => !p.answer!.includes(sq)).forEach((sq) => out.push({ sq, kind: 'pz-wrong' }));
    }
  } else if (p.hint >= 0) out.push({ sq: p.hint, kind: 'hintfrom' });
  return out;
}

export function drawPuzzle() {
  const p = S.puzzle!;
  const { pos, last } = p;
  show({
    board: new Int8Array(pos.board), from: last ? last & 63 : -1, to: last ? (last >> 6) & 63 : -1,
    check: pos.inCheck() ? pos.king[pos.turn] : -1, badge: p.badge, arrows: [], marks: marksOf(p),
  });
}

const controller: Controller = {
  board: () => S.puzzle!.pos.board,
  turn: () => S.puzzle!.pos.turn,
  legal: () => S.puzzle!.pos.legalMoves(),
  canPlay: () => S.puzzle?.status === 'solving' && !S.puzzle.busy,
  onMove: tryMove,
  onSquare: (sq) => {
    const p = S.puzzle!;
    if (!p.answer) return false;   // puzzles de lance usam o arrastar/clicar normal
    const code = p.pos.board[sq];
    if (p.status !== 'solving' || !code || (code >> 3) !== p.pos.turn || (code & 7) === Chess.K) return true;
    if (p.kind !== 'hanging' && p.kind !== 'pinned' && (code & 7) === Chess.P) return true;
    p.marks = p.marks.includes(sq) ? p.marks.filter((x) => x !== sq) : [...p.marks, sq];
    drawPuzzle(); emit();
    return true;
  },
};

/* ---------- abrir, avançar, sair ---------- */
export function openPuzzle(kind: PuzzleKind, index?: number) {
  if (!count(kind)) return;
  if (index === undefined) {
    const done = new Set(solved[kind] || []), all = BANK[kind].map((_, i) => i);
    const current = S.puzzle?.kind === kind ? S.puzzle.index : -1;
    let pool = all.filter((i) => !done.has(i) && i !== current);
    if (!pool.length) pool = all.filter((i) => i !== current);
    index = pool.length ? pool[Math.floor(Math.random() * pool.length)] : 0;
  }
  const item = BANK[kind][index], pos = Chess.Position.fromFen(item.fen), Z = Chess.Puzzle;
  const answer = kind === 'hanging' ? Z.inDanger(pos) : kind === 'safe' ? Z.safe(pos) : kind === 'pinned' ? Z.pinned(pos) : null;
  serial++;
  if (wasFlipped.v === null) wasFlipped.v = S.flipped;
  S.puzzle = {
    kind, index, pos, side: pos.turn, answer, marks: [], line: item.line || [], mateIn: item.n || 0, step: 0,
    status: 'solving', message: null, hint: -1, last: 0, badge: null, busy: false, failed: false,
  };
  S.flipped = pos.turn === 1; S.result = null; S.tab = 'puzzle';
  clearPieces(); resetBoard(); setController(controller);
  drawPuzzle(); emit();
}

/* volta à lista de categorias sem sair da aba; devolve o tabuleiro à partida */
export function closePuzzle(restore: () => void) {
  if (!S.puzzle) return;
  serial++;
  S.puzzle = null;
  if (wasFlipped.v !== null) S.flipped = wasFlipped.v;
  wasFlipped.v = null;
  restore();
}

/* partida nova por cima de um puzzle: só descarta o puzzle (o jogo monta o próprio tabuleiro) */
export function dropPuzzle() { serial++; S.puzzle = null; wasFlipped.v = null; }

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

export function check() {
  const p = S.puzzle!;
  if (!p.answer || p.status !== 'solving') return;
  const missed = p.answer.filter((s) => !p.marks.includes(s)), wrong = p.marks.filter((s) => !p.answer!.includes(s));
  const kind = p.kind;
  if (!missed.length && !wrong.length) finish(p, loc(() => t().puzzle.allRight(t().puzzle.kinds[kind].why)));
  else {
    p.status = 'done'; p.failed = true; sfx('bad');
    p.message = loc(() => t().puzzle.almost(missed.map(Chess.sqName), wrong.map(Chess.sqName), t().puzzle.kinds[kind].why));
  }
  drawPuzzle(); emit();
}

function play(p: PuzzleState, m: number) {
  const color = p.pos.turn, capture = (m >> 16) & Chess.CAP;
  animate(m, color);
  p.pos.make(m); p.last = m; p.hint = -1;
  sfx(p.pos.inCheck() ? 'check' : capture ? 'capture' : 'move');
}

const sanMove = (p: PuzzleState, san: string) => p.pos.legalMoves().find((m) => p.pos.san(m) === san) ?? 0;

/* o lance resolve o passo atual? */
function isRight(p: PuzzleState, m: number) {
  if (p.kind === 'mate') return Chess.Puzzle.mateMoves(p.pos, p.mateIn - p.step).includes(m);
  return p.pos.san(m) === p.line[0];
}

/* depois do acerto, mostra como a linha continua */
function showRest(p: PuzzleState, i: number) {
  const m = i < p.line.length ? sanMove(p, p.line[i]) : 0;
  if (!m) return;
  later(800, () => { p.badge = null; play(p, m); showRest(p, i + 1); });
}

function tryMove(m: number) {
  const p = S.puzzle!;
  clearSelection(true);
  const right = isRight(p, m), san = p.pos.san(m);
  play(p, m);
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
    showRest(p, 1);
  }
  drawPuzzle(); emit();
}

export function hint() {
  const p = S.puzzle!;
  if (p.answer || p.status !== 'solving' || p.busy) return;
  const m = p.kind === 'mate' ? Chess.Puzzle.mateMoves(p.pos, p.mateIn - p.step)[0] : sanMove(p, p.line[0]);
  if (!m) return;
  p.failed = true; p.hint = m & 63; p.message = loc(() => t().puzzle.look);
  drawPuzzle(); emit();
}

export function reveal() {
  const p = S.puzzle!;
  if (p.status !== 'solving' || p.busy) return;
  p.failed = true; p.badge = null; clearSelection(true); board.promo = null;
  if (p.answer) {
    p.status = 'done';
    const squares = p.answer.map(Chess.sqName).join(', '), kind = p.kind;
    p.message = loc(() => t().puzzle.answer(squares, t().puzzle.kinds[kind].why));
    p.marks = [...p.answer];
  } else {
    const m = p.kind === 'mate' ? Chess.Puzzle.mateMoves(p.pos, p.mateIn - p.step)[0] : sanMove(p, p.line[0]);
    if (!m) return;
    p.status = 'done';
    const san = p.pos.san(m);
    const line = p.kind === 'mate' ? san : p.line.join(' ');
    p.message = loc(() => t().puzzle.solution(line));
    play(p, m);
    if (p.kind === 'mate') {
      if (p.pos.legalMoves().length) {
        later(700, () => {
          play(p, Chess.Puzzle.bestDefense(p.pos, p.mateIn - p.step - 1));
          later(700, () => { const last = Chess.Puzzle.mateMoves(p.pos, 1)[0]; if (last) play(p, last); });
        });
      }
    } else showRest(p, 1);
  }
  drawPuzzle(); emit();
}
