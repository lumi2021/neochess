import type { Text } from '../i18n';

export type Who = 'you' | 'cpu' | 'white' | 'black';   // para conjugar as frases
export interface Ply { m: number; san: string; color: number; cap: number }
export interface View { board: Int8Array; from: number; to: number; check: number }
export interface Analysis {
  score: number; depth: number; best: number; pv: number[];
  second: ChessNS.Line | null; final: boolean; terminal?: string;
}
export type ClsName =
  | 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'book'
  | 'inaccuracy' | 'mistake' | 'miss' | 'blunder' | 'forced';
export interface MoveClass extends Omit<ChessNS.Verdict, 'cls'> { cls: ClsName; n: number; best: number; sacrifice: number;
  flagged?: boolean;   // o treinador avisou sobre este lance (false = deixou passar)
}
export interface Arrow {
  from: number; to: number; kind: 'best' | 'hint' | 'threat' | 'check' | 'active' | 'passive' | 'defense' | 'pin';
  via?: number;                       // cravada: peça atravessada pela seta
  state?: 'ok' | 'wrong' | 'miss';   // correção do puzzle de leitura
}
export interface Mark { sq: number; kind: string }
export interface CardAction { act: () => void; label: Text; primary?: boolean }
export type CardKind = 'info' | 'hint' | 'retry' | 'alert' | 'mistake' | 'verdict';
export interface Card {
  kind: CardKind; title: Text; text: Text; who?: 'you' | 'cpu'; face?: string | null;
  n?: number; cls?: ClsName; san?: string; actions?: CardAction[];
}
export interface FeedItem { n: number; who: 'you' | 'cpu'; san: string; cls: ClsName; text: Text }
export type Phase = 'opening' | 'middle' | 'end';
export interface PhaseReport {
  of: Phase[];                            // of[k] = fase do lance k
  middle: number | null; end: number | null;   // primeiro lance de cada fase
  acc: Record<Phase, (number | null)[]>;  // [brancas, pretas]
}
export interface Moment { k: number; tone: 'good' | 'bad' | 'info'; title: Text; cls?: ClsName }
export interface ReviewSummary {
  acc: (number | null)[]; counts: Partial<Record<ClsName, number>>[];
  phases: PhaseReport; moments: Moment[];
}
export interface ReviewState { state: 'idle' | 'running' | 'done'; done: number; total: number; summary: ReviewSummary | null }
export interface Retry {
  n: number; pos: ChessNS.Position; base: string; bestMove: number; bestScore: number; depth: number;
  busy: boolean; done: boolean; view: View; arrows: Arrow[]; w: import('./engine-client').EngineWorker;
}
export interface Controller {
  board(): Int8Array;
  turn(): number;
  legal(): number[];
  canPlay(): boolean;
  draw?: (from: number, to: number) => void;   // modo de marcação: arraste (ou toque) em vez de mover peças
  onMove(m: number): void;
}
export interface TimeControl { label: string | null; base: number; inc: number }
export type Tab = 'moves' | 'coach' | 'review' | 'puzzle' | 'opening' | 'new' | 'info';
export type PuzzleKind = 'read' | 'mate' | 'capture' | 'fork' | 'brilliant';
export interface ReadResult {
  accuracy: number; score: number; seconds: number; par: number;
  byType: Record<ChessNS.RelType, { right: number; total: number; wrong: number }>;
}
export interface ReadState {   // partida entre bots do puzzle de leitura
  watching: boolean;           // true = bots jogando; false = pausado para resolver
  moves: number[]; pauseAt: number; startedAt: number;
  rounds: number; total: number;
  result: ReadResult | null;
  focus: ChessNS.RelType | null;   // depois de corrigir: mostra só um tipo
}
export interface TrainState {   // treino de aberturas
  id: string; side: number; mode: 'learn' | 'practice';
  pos: ChessNS.Position; sans: string[]; last: number;
  target: string[];             // linha sendo treinada
  done: boolean; busy: boolean;
  help: number;                 // 0 nada, 1 mostra a peça, 2 mostra o lance
  mistakes: number; message: Text | null;
}
export interface PuzzleState {
  read: ReadState | null;
  arrows: Arrow[];             // setas do garfo, antes da captura
  kind: PuzzleKind; index: number; pos: ChessNS.Position; side: number;
  items: ChessNS.ReadItem[] | null;   // gabarito (puzzle de leitura)
  marks: ChessNS.Rel[];
  from: number;                        // origem escolhida no primeiro toque, ou -1
  line: string[]; mateIn: number; step: number;
  status: 'solving' | 'done'; message: Text | null; failed: boolean; busy: boolean;
  hint: number; last: number; badge: { sq: number; cls: ClsName } | null;
}
