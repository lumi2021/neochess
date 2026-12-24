/* Tipos da parte da engine (JavaScript) usada pela interface. */
declare namespace ChessNS {
  interface Position {
    board: Int8Array;
    turn: number;
    full: number;
    sp: number;
    king: number[];
    key(): number;
    make(m: number): void;
    unmake(): void;
    san(m: number): string;
    legalMoves(): number[];
    inCheck(): boolean;
    toFen(): string;
    status(): Status;
  }
  interface Status { over: boolean; type: string; winner: number }
  interface MoveFacts {
    move: number; from: number; to: number; piece: number; capture: number; promo: number;
    castle: boolean; san: string; check: boolean; mate: boolean; gain: number;
  }
  interface Capture { move: number; from: number; to: number; attacker: number; victim: number; gain: number }
  type RelType = 'check' | 'active' | 'passive' | 'defense' | 'pin' | 'loose';
  interface Rel { type: RelType; from: number; to: number }        // "loose": from === to
  interface ReadItem extends Rel { via?: number }
  interface Line { move: number; score: number; depth: number }
  interface Info { id: number; type: 'info'; depth: number; score: number; pv: number[]; nodes: number; time: number }
  interface Result {
    id: number; type: 'result'; error?: string;
    move?: number; best?: number; score: number; depth: number; pv?: number[]; second?: Line | null; book?: boolean;
  }
  type Task =
    | { id?: number; type: 'play'; startFen: string; moves: number[]; level: number }
    | { id?: number; type: 'analyze'; startFen: string; moves: number[]; depth: number; timeMs: number; second?: boolean; secondTimeMs?: number };
  interface ClassifyInput {
    beforeScore: number; afterScore: number; playedMove: number; bestMove: number; legalCount: number; inBook: boolean;
    secondScore: number | null; sacrifice: number; prevOppLoss: number; isRecapture: boolean;
  }
  interface Problem {
    kind: 'mated' | 'missedMate' | 'material' | 'missedMaterial' | 'draw' | 'position';
    lost?: number; line?: string[]; mateIn?: number; reason?: string | null;
  }
  interface Verdict { cls: string; loss: number; winBefore: number; winAfter: number; accuracy: number }
}

declare const Chess: {
  P: number; N: number; B: number; R: number; Q: number; K: number;
  CAP: number; EP: number; CASTLE: number; MATE: number;
  START_FEN: string;
  VALUE: number[];
  sqName(s: number): string;
  Position: { fromFen(fen: string): ChessNS.Position };
  Book: { LINES: { seq: string[]; name: { pt: string; en: string }; theory: boolean }[]; name(sans: string[], lang?: 'pt' | 'en'): string | null; isBook(sans: string[]): boolean };
  Explain: {
    threatsAgainst(pos: ChessNS.Position, color: number): ChessNS.Capture[];
    moveFacts(pos: ChessNS.Position, m: number): ChessNS.MoveFacts;
    sacrifice(pos: ChessNS.Position, m: number): number;
    hangingAfter(pos: ChessNS.Position, m: number): ChessNS.Capture[];
  };
  Judge: {
    winPct(score: number | null): number;
    mateIn(score: number): number;
    fmt(whiteScore: number | null): string;
    isMate(score: number): boolean;
    classify(inp: ChessNS.ClassifyInput): ChessNS.Verdict;
  };
  Report: { phases(startFen: string, moves: number[], bookPlies: number): { middle: number | null; end: number | null } };
  Puzzle: {
    reading(pos: ChessNS.Position): ChessNS.ReadItem[];
    grade(items: ChessNS.ReadItem[], marks: ChessNS.Rel[]): { right: ChessNS.ReadItem[]; wrong: ChessNS.Rel[]; missed: ChessNS.ReadItem[] };
    score(right: number, wrong: number, missed: number, seconds: number): { accuracy: number; par: number; score: number };
    forkTargets(pos: ChessNS.Position, m: number): number[];
    forkLine(pos: ChessNS.Position, m: number): number[] | null;
    mateMoves(pos: ChessNS.Position, n: number): number[]; bestDefense(pos: ChessNS.Position, n: number): number;
  };
  Coach: {
    problem(inp: {
      pos: ChessNS.Position; move: number; bestMove: number; bestPv: number[]; replyPv: number[];
      beforeScore: number; afterScore: number; style: string;
    }): ChessNS.Problem | null;
  };
  runTask(task: ChessNS.Task, emit: (info: ChessNS.Info) => void): ChessNS.Result;
};
