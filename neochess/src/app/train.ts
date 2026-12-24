/* Treino de aberturas: você joga os lances do seu lado e o tabuleiro responde pelo outro.
   Treinar uma abertura inclui as variantes dela: cada "linha" é um caminho completo em book.json.
   Enquanto S.train existe, a partida fica em pausa. */
import { getLang, loc, t } from '../i18n';
import { animate, clearPieces, clearSelection, resetBoard, setController, show } from './board-model';
import { storage } from './config';
import { sfx } from './sound';
import { S } from './state';
import { emit } from './store';
import type { Controller, TrainState } from './types';

export interface Opening {
  id: string; seq: string[]; name: Record<'pt' | 'en', string>;
  depth: number;          // quantas aberturas "mães" ele tem, para recuar na lista
  lines: string[][];      // linhas completas dentro dele
}

const strip = (s: string) => s.replace(/[+#]/g, '');
const starts = (seq: string[], prefix: string[]) => prefix.every((x, i) => seq[i] === x);
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f’']/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

let cache: Opening[] | null = null;
export function openings(): Opening[] {
  if (cache) return cache;
  const all = Chess.Book.LINES, used = new Set<string>();
  const leaves = all.filter((l) => !all.some((o) => o.seq.length > l.seq.length && starts(o.seq, l.seq)));
  const out: Opening[] = [];
  for (const l of all) {
    const parents = out.filter((o) => starts(l.seq, o.seq) && l.seq.length > o.seq.length);
    /* um nó que só estende a mãe (mesmo nome) não vira item: as linhas dele já estão nela */
    if (parents.some((o) => o.name.en === l.name.en)) continue;
    let id = slug(l.name.en);
    for (let n = 2; used.has(id); n++) id = slug(l.name.en) + '-' + n;
    used.add(id);
    out.push({ id, seq: l.seq, name: l.name, depth: parents.length, lines: leaves.filter((x) => starts(x.seq, l.seq)).map((x) => x.seq) });
  }
  return (cache = out);
}
export const findOpening = (id: string) => openings().find((o) => o.id === id);

/* linhas já feitas de memória, sem erro */
const mastered = new Set<string>(storage.get<string[]>('trainedLines', []));
export const masteredCount = (o: Opening) => o.lines.filter((l) => mastered.has(l.join(' '))).length;

let serial = 0;   // invalida respostas atrasadas quando o treino muda
let mode: TrainState['mode'] = 'learn';
const wasFlipped = { v: null as null | boolean };

const later = (ms: number, fn: () => void) => {
  const id = serial;
  setTimeout(() => { if (id === serial && S.train) { fn(); drawTrain(); emit(); } }, ms);
};

/* lance legal que corresponde ao SAN do livro */
const moveOf = (pos: ChessNS.Position, san: string) => pos.legalMoves().find((m) => strip(pos.san(m)) === san) ?? 0;
export const expected = (p: TrainState) => (p.done ? 0 : moveOf(p.pos, p.target[p.sans.length]));

export function drawTrain() {
  const p = S.train!, m = p.busy || p.pos.turn !== p.side ? 0 : expected(p);
  const showArrow = m && (p.mode === 'learn' || p.help > 1);
  show({
    board: new Int8Array(p.pos.board), from: p.last ? p.last & 63 : -1, to: p.last ? (p.last >> 6) & 63 : -1,
    check: p.pos.inCheck() ? p.pos.king[p.pos.turn] : -1, badge: null,
    arrows: showArrow ? [{ from: m & 63, to: (m >> 6) & 63, kind: 'hint' }] : [],
    marks: m && p.help === 1 && !showArrow ? [{ sq: m & 63, kind: 'hintfrom' }] : [],
  });
}

const controller: Controller = {
  board: () => S.train!.pos.board,
  turn: () => S.train!.pos.turn,
  legal: () => S.train!.pos.legalMoves(),
  canPlay: () => !!S.train && !S.train.busy && !S.train.done && S.train.pos.turn === S.train.side,
  onMove: tryMove,
};

/* sorteia uma linha, dando preferência às que ainda não foram dominadas e evitando repetir a atual */
function pickLine(o: Opening, current?: string) {
  let pool = o.lines.filter((l) => !mastered.has(l.join(' ')) && l.join(' ') !== current);
  if (!pool.length) pool = o.lines.filter((l) => l.join(' ') !== current);
  if (!pool.length) pool = o.lines;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function openTrain(id: string, opts: { side?: number; line?: string[] } = {}) {
  const o = findOpening(id);
  if (!o) return;
  serial++;
  if (wasFlipped.v === null) wasFlipped.v = S.flipped;
  /* por padrão você joga o lado que fez o lance que dá nome à abertura */
  const side = opts.side ?? (S.train?.id === id ? S.train.side : (o.seq.length + 1) % 2);
  S.train = {
    id, side, mode, pos: Chess.Position.fromFen(Chess.START_FEN), sans: [], last: 0,
    target: opts.line ?? pickLine(o, S.train?.id === id ? S.train.target.join(' ') : undefined),
    done: false, busy: false, help: 0, mistakes: 0, message: null,
  };
  S.flipped = side === 1; S.result = null; S.tab = 'opening';
  clearPieces(); resetBoard(); setController(controller);
  reply();
  drawTrain(); emit();
}

export function closeTrain(restore: () => void) {
  if (!S.train) return;
  dropTrain(true);
  restore();
}
export function dropTrain(restoreFlip = false) {
  serial++;
  if (restoreFlip && wasFlipped.v !== null) S.flipped = wasFlipped.v;
  wasFlipped.v = null; S.train = null;
}

export function setMode(next: TrainState['mode']) {
  mode = next;
  if (S.train) openTrain(S.train.id, { line: S.train.target });
}
export const setSide = (side: number) => { if (S.train) openTrain(S.train.id, { side, line: S.train.target }); };
export const restart = () => { if (S.train) openTrain(S.train.id, { line: S.train.target }); };
export const nextLine = () => { if (S.train) openTrain(S.train.id); };

function play(p: TrainState, m: number) {
  const capture = (m >> 16) & Chess.CAP;
  animate(m, p.pos.turn);
  p.sans.push(p.pos.san(m));
  p.pos.make(m); p.last = m; p.help = 0;
  sfx(p.pos.inCheck() ? 'check' : capture ? 'capture' : 'move');
  if (p.sans.length >= p.target.length) finish(p);
}

function finish(p: TrainState) {
  p.done = true; p.busy = false;
  const clean = p.mode === 'practice' && !p.mistakes;
  if (clean) { mastered.add(p.target.join(' ')); storage.set('trainedLines', [...mastered]); }
  const learn = p.mode === 'learn', mistakes = p.mistakes;
  p.message = loc(() => (clean ? t().train.mastered : learn ? t().train.learned : t().train.finished(mistakes)));
  sfx('good');
}

/* a vez é do outro lado: responde com o lance da linha */
function reply() {
  const p = S.train!;
  if (p.done || p.pos.turn === p.side) return;
  p.busy = true;
  later(450, () => { const m = expected(p); p.busy = false; if (m) play(p, m); });
}

function tryMove(m: number) {
  const p = S.train!, o = findOpening(p.id)!;
  clearSelection(true);
  const played = [...p.sans.map(strip), strip(p.pos.san(m))];
  /* vale o lance da linha sorteada ou o de qualquer outra linha que continue desta posição */
  const line = starts(p.target, played) ? p.target : o.lines.find((l) => starts(l, played));
  if (line) {
    p.target = line; p.message = null;
    play(p, m);
    reply();
  } else {
    const san = p.pos.san(m);
    p.mistakes++; p.busy = true;
    p.message = loc(() => t().train.wrong(san));
    animate(m, p.pos.turn); p.pos.make(m);
    sfx('bad');
    later(800, () => { p.pos.unmake(); p.busy = false; if (p.mistakes > 1) p.help = 2; });
  }
  drawTrain(); emit();
}

/* primeiro a peça, depois o lance */
export function trainHint() {
  const p = S.train;
  if (!p || p.done || p.busy) return;
  p.help = Math.min(2, p.help + 1); p.mistakes++;
  drawTrain(); emit();
}

export const trainName = (p: TrainState) => Chess.Book.name(p.sans, getLang()) ?? '';
