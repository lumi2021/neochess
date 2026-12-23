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
export interface Arrow { from: number; to: number; kind: 'best' | 'hint' | 'threat' }
export interface Mark { sq: number; kind: string }
export interface CardAction { act: () => void; label: string; primary?: boolean }
export type CardKind = 'info' | 'hint' | 'retry' | 'alert' | 'mistake' | 'verdict';
export interface Card {
  kind: CardKind; title: string; text: string; who?: 'you' | 'cpu'; face?: string | null;
  n?: number; cls?: ClsName; san?: string; actions?: CardAction[];
}
export interface FeedItem { n: number; who: 'you' | 'cpu'; san: string; cls: ClsName; text: string }
export type Phase = 'opening' | 'middle' | 'end';
export interface PhaseReport {
  of: Phase[];                            // of[k] = fase do lance k
  middle: number | null; end: number | null;   // primeiro lance de cada fase
  acc: Record<Phase, (number | null)[]>;  // [brancas, pretas]
}
export interface Moment { k: number; tone: 'good' | 'bad' | 'info'; title: string; cls?: ClsName }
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
  onMove(m: number): void;
}
export interface TimeControl { label: string; base: number; inc: number }
export type Tab = 'moves' | 'coach' | 'review' | 'new' | 'info';
