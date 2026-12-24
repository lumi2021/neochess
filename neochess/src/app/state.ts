/* Estado da partida e da interface. */
import type { Text } from '../i18n';
import { storage, TCS } from './config';
import type { Analysis, Arrow, Card, FeedItem, MoveClass, Ply, PuzzleState, TrainState, Retry, ReviewState, Tab, View } from './types';

export const idleReview = (): ReviewState => ({ state: 'idle', done: 0, total: 0, summary: null });

export const S = {
  gameId: 0,
  pos: null as unknown as ChessNS.Position,   // preenchido por startGame() antes do primeiro render
  startFen: '', startTurn: 0, startFull: 1,
  plies: [] as Ply[],
  views: [] as View[],          // uma por posição
  view: 0,                      // posição exibida (0 = inicial)
  names: null as null | [string, string],   // nomes vindos de um PGN
  mode: 'ai' as 'ai' | 'pvp', human: 0, level: 3, tc: TCS[0],
  clocks: [0, 0], lastTick: 0,
  over: null as null | { winner: number; kind: string; result: string },
  flipped: false,
  thinking: false, searchId: 0,
  awaiting: false,              // esperando o veredito do treinador
  an: [] as (Analysis | undefined)[],   // an[k] = análise após k lances
  cls: [] as (MoveClass | undefined)[], // cls[n] = classificação do lance n
  feed: [] as FeedItem[],
  card: null as Card | null,
  hint: { level: 0, k: -1 },
  hintMark: null as number | null,
  review: idleReview(),
  reviewSide: null as null | number,   // lances analisados na revisão: 0, 1, -1 (ambos) ou null (padrão)
  momentFilter: 'all' as 'all' | 'good' | 'bad',
  retry: null as Retry | null,
  puzzle: null as PuzzleState | null,
  train: null as TrainState | null,
  arrowsExtra: [] as Arrow[],
  confirm: null as null | 'resign' | 'draw',
  tab: 'moves' as Tab,
  result: null as null | { title: Text; sub: Text },
  sound: storage.get('sound', true),
  showEval: storage.get('eval', true),
};
