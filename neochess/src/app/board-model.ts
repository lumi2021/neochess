/* Modelo do tabuleiro (o que o componente <Board> desenha). Cada peça tem um id estável:
   é isso que faz o CSS animar o movimento entre duas casas.
   O tabuleiro não conhece as regras: quem o controla registra um Controller. */
import { S } from './state';
import { emit } from './store';
import type { Arrow, ClsName, Controller, Mark } from './types';

export interface PieceModel { id: number; code: number; sq: number; gone?: boolean; appear?: boolean }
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
  draft: null as null | { from: number; to: number },   // seta sendo arrastada
  toast: { msg: '', show: false },
  anim: 0,   // duração (ms) de cada deslize durante um salto no histórico; 0 = a do CSS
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
/* limpa seleção e promoção, mas mantém as peças: assim o próximo show() pode deslizá-las */
export function resetBoard() { board.promo = null; board.draft = null; clearSelection(true); }
/* partida nova: as peças aparecem já no lugar, sem deslizar */
export function clearPieces() { board.pieces = []; }
export function cancelPromo() { board.promo = null; clearSelection(); }

const alive = (sq: number) => board.pieces.find((p) => !p.gone && p.sq === sq);

/* move as peças do lance m (feito pela cor "color") antes de show() sincronizar o resto */
export function animate(m: number, color: number) {
  const from = m & 63, to = (m >> 6) & 63, promoT = (m >> 12) & 15, fl = m >> 16;
  const el = alive(from), capSq = (fl & Chess.EP) ? (color === 0 ? to - 8 : to + 8) : to, victim = alive(capSq);
  if (victim && capSq !== from) fadeOut(victim);
  if (!el) return;
  el.sq = to;
  if (promoT) el.code = promoT | (color << 3);
  if (fl & Chess.CASTLE) {
    const rook = alive(to > from ? from + 3 : from - 4);
    if (rook) rook.sq = to > from ? from + 1 : from - 1;
  }
}

function fadeOut(p: PieceModel) {
  p.gone = true;
  setTimeout(() => { board.pieces = board.pieces.filter((x) => x !== p); emit(); }, 240);
}
const distance = (a: number, b: number) => Math.hypot((a & 7) - (b & 7), (a >> 3) - (b >> 3));

/* leva as peças desenhadas até a posição pedida. Quem sobrou desliza até a casa vazia mais
   próxima que peça o mesmo tipo: serve para voltar, saltar no histórico e desfazer. */
function syncPieces(target: Int8Array) {
  const hadPieces = board.pieces.length > 0;
  const loose = board.pieces.filter((p) => !p.gone && target[p.sq] !== p.code);
  const taken = new Set(board.pieces.filter((p) => !p.gone && target[p.sq] === p.code).map((p) => p.sq));
  const empty = new Set<number>();
  target.forEach((code, sq) => { if (code && !taken.has(sq)) empty.add(sq); });

  const pair = (matches: (p: PieceModel, code: number) => boolean) => {
    const pairs: { p: PieceModel; sq: number; d: number }[] = [];
    loose.forEach((p) => empty.forEach((sq) => { if (matches(p, target[sq])) pairs.push({ p, sq, d: distance(p.sq, sq) }); }));
    pairs.sort((a, b) => a.d - b.d).forEach(({ p, sq }) => {
      const i = loose.indexOf(p);
      if (i < 0 || !empty.has(sq)) return;
      loose.splice(i, 1); empty.delete(sq);
      p.sq = sq; p.code = target[sq];
    });
  };
  pair((p, code) => p.code === code);
  /* promoção (ou sua volta): a peça troca entre peão e outra da mesma cor */
  pair((p, code) => p.code >> 3 === code >> 3 && ((p.code & 7) === Chess.P) !== ((code & 7) === Chess.P));

  loose.forEach(fadeOut);
  empty.forEach((sq) => board.pieces.push({ id: nextId++, code: target[sq], sq, appear: hadPieces }));
}

export function show(v: Shown) {
  board.shown = v;
  syncPieces(v.board);
}

export function flip() { S.flipped = !S.flipped; }

export function toast(msg: string) {
  board.toast = { msg, show: true };
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { board.toast = { msg, show: false }; emit(); }, 2600);
  emit();
}
