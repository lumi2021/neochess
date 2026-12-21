/* Modelo do tabuleiro (o que o componente <Board> desenha). Cada peça tem um id estável:
   é isso que faz o CSS animar o movimento entre duas casas.
   O tabuleiro não conhece as regras: quem o controla registra um Controller. */
import { S } from './state';
import { emit } from './store';
import type { Arrow, ClsName, Controller, Mark } from './types';

export interface PieceModel { id: number; code: number; sq: number; gone?: boolean }
export interface Shown {
  board: Int8Array; from: number; to: number; check: number;
  badge: { sq: number; cls: ClsName } | null; arrows: Arrow[]; marks: Mark[];
}

let nextId = 1, toastTimer = 0;
export const board = {
  pieces: [] as PieceModel[],   // ordenado por id: o React nunca precisa mover nós no DOM
  shown: null as Shown | null,
  ctrl: null as Controller | null,
  sel: { sq: -1, targets: {} as Record<number, number>, hover: -1 },
  promo: null as null | { from: number; to: number },
  toast: { msg: '', show: false },
};

export function clearSelection(silent?: boolean) {
  board.sel = { sq: -1, targets: {}, hover: -1 };
  if (!silent) emit();
}
export function select(sq: number) {
  board.sel = { sq, targets: {}, hover: -1 };
  board.ctrl?.legal().forEach((m) => {
    if ((m & 63) === sq) board.sel.targets[(m >> 6) & 63] = ((m >> 16) & Chess.CAP) ? 1 : 0;
  });
  emit();
}
export function setController(c: Controller) { board.ctrl = c; clearSelection(true); }
export function resetBoard() { board.pieces = []; board.promo = null; clearSelection(true); }
export function cancelPromo() { board.promo = null; clearSelection(); }

const alive = (sq: number) => board.pieces.find((p) => !p.gone && p.sq === sq);

/* move as peças do lance m (feito pela cor "color") antes de show() sincronizar o resto */
export function animate(m: number, color: number) {
  const from = m & 63, to = (m >> 6) & 63, promoT = (m >> 12) & 15, fl = m >> 16;
  const el = alive(from), capSq = (fl & Chess.EP) ? (color === 0 ? to - 8 : to + 8) : to, victim = alive(capSq);
  if (victim && capSq !== from) {
    victim.gone = true;
    setTimeout(() => { board.pieces = board.pieces.filter((p) => p !== victim); emit(); }, 240);
  }
  if (!el) return;
  el.sq = to;
  if (promoT) el.code = promoT | (color << 3);
  if (fl & Chess.CASTLE) {
    const rook = alive(to > from ? from + 3 : from - 4);
    if (rook) rook.sq = to > from ? from + 1 : from - 1;
  }
}

export function show(v: Shown) {
  board.shown = v;
  board.pieces = board.pieces.filter((p) => p.gone || v.board[p.sq] === p.code);
  for (let sq = 0; sq < 64; sq++) {
    if (v.board[sq] && !alive(sq)) board.pieces.push({ id: nextId++, code: v.board[sq], sq });
  }
}

export function flip() { S.flipped = !S.flipped; }

export function toast(msg: string) {
  board.toast = { msg, show: true };
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { board.toast = { msg, show: false }; emit(); }, 2600);
  emit();
}
