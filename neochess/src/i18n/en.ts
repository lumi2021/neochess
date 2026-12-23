/* English. O tipo Messages garante que nenhuma frase fique faltando. */
import type { Who } from '../app/types';
import type { Messages } from './pt';

const PIECE = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
const material = (cp: number) => (cp >= 850 ? 'the queen' : cp >= 450 ? 'a rook' : cp >= 280 ? 'a piece' : cp >= 150 ? 'the exchange' : 'a pawn');
const lossWord = (cp: number) => (cp >= 800 ? 'the queen' : cp >= 400 ? 'a rook' : cp >= 200 ? 'a piece' : cp >= 150 ? 'the exchange' : 'a pawn');

const PERSON: Record<Who, { subj: string; low: string; them: string; has: string }> = {
  you: { subj: 'You', low: 'you', them: 'you', has: 'have' },
  cpu: { subj: 'The computer', low: 'the computer', them: 'it', has: 'has' },
  white: { subj: 'White', low: 'White', them: 'White', has: 'has' },
  black: { subj: 'Black', low: 'Black', them: 'Black', has: 'has' },
};
const color = (white: boolean) => (white ? 'White' : 'Black');

const reason: Record<string, string> = {
  checkmate: 'by checkmate', timeout: 'on time', resign: 'by resignation', stalemate: 'by stalemate',
  insufficient: 'by insufficient material', fifty: 'by the 50-move rule', threefold: 'by threefold repetition',
  agreement: 'by agreement', pgn: 'according to the PGN', timeinsuf: 'time ran out, but the opponent has no material to mate',
};

export const en: Messages = {
  white: 'White', black: 'Black', you: 'You', computer: 'Computer', cancel: 'Cancel', draw: 'Draw',
  noClock: 'No clock',
  levelNames: ['', 'Beginner', 'Easy', 'Medium', 'Hard', 'Master'],
  levelHints: ['',
    'Plays fast and makes big mistakes. Good for learning how the pieces move.',
    'Sees simple threats, but still leaves pieces hanging.',
    'Calculates a few moves ahead and rarely gets the basics wrong.',
    'Calculates many moves with a deep search. Stay sharp.',
    'Thinks longer and searches deeper. No simple tactical errors.'],
  presets: { fast: 'Fast', deep: 'Deep' },
  reason,
  cls: {
    brilliant: 'Brilliant', great: 'Great', best: 'Best', excellent: 'Excellent', good: 'Good', book: 'Book',
    inaccuracy: 'Inaccuracy', mistake: 'Mistake', miss: 'Miss', blunder: 'Blunder', forced: 'Forced',
  },
  app: {
    shortcuts: 'Shortcuts', newGame: 'New game', flipTitle: 'Flip board (F)', flip: 'Flip board', sound: 'Sound', options: 'Options',
    board: 'Board', panel: 'Game panel', evalBar: 'Evaluation bar',
  },
  tabs: { moves: 'Moves', coach: 'Coach', review: 'Review', puzzle: 'Puzzles', new: 'New', info: 'Options' },
  newGame: {
    mode: 'Mode', vsComputer: 'Against the computer', twoPlayers: 'Two players', playAs: 'Play as', random: 'Random',
    level: 'Computer level', time: 'Time control', play: 'Play', note: 'The coach and live analysis are set up in the Coach tab.',
  },
  options: {
    board: 'Board', boards: { laranja: 'Orange', verde: 'Green', azul: 'Blue' }, moveSound: 'Move sounds', live: 'Live analysis', coach: 'Coach',
    fen: 'Position FEN', copyFen: 'Copy FEN', copyPgn: 'Copy PGN', loadFen: 'Load position (FEN)', fenPlaceholder: 'Paste a FEN here', load: 'Load',
    invalidFen: (msg) => 'Invalid FEN: ' + msg, selected: 'Selected: press Ctrl+C to copy.', copied: 'Copied.',
    shortcuts: 'Shortcuts: arrow keys step through the moves, F flips the board, H asks for a hint. Drag the pieces, or click a piece and then the destination square.',
    pgnEvent: 'Casual game', pgnSite: 'Mini chess', pgnComputer: (level) => 'Computer (level ' + level + ')',
  },
  coachPane: {
    style: 'Coach style', calm: 'Relaxed', normal: 'Normal', strict: 'Strict',
    hints: {
      calm: 'Only warns about a lost piece, mate or a very big drop.',
      normal: 'Warns about lost material (down to a pawn), mate, a missed win of a piece and big drops.',
      strict: 'Comments on every move, including inaccuracies.',
    },
    threats: 'Show threats on the board', threatsLabel: 'Show threats', hint: 'Hint (H)', best: 'Best move',
    comments: 'Comments', empty: 'The coach’s comments show up here as you play.', you: 'you', computer: 'computer',
    liveOff: 'Live analysis is off.', analysing: 'Analysing the position…', over: 'Game over: there are no more moves to analyse.',
    engine: (depth) => 'Engine · depth ' + depth,
  },
  moves: {
    empty: 'No moves yet.', emptyHint: 'Drag a piece, or tap it and then the destination square.', list: 'Move list',
    drawn: 'Draw', won: (white) => color(white) + ' won', timeInsufficient: 'on time (insufficient material)',
    retry: 'Try again · find a better move', drawnGame: 'Game drawn', gameOver: (r) => 'Game over · ' + r,
    reviewing: (k, n) => 'Viewing move ' + k + ' of ' + n, choose: 'Choose: try again or carry on',
    coachThinking: 'The coach is checking your move…', cpuThinking: 'Computer is thinking…', yourTurn: 'Your turn',
    turnOf: (white) => color(white) + ' to move', check: 'Check!',
    resignAsk: 'Resign the game?', resignAskPvp: (white) => 'Does ' + color(white) + ' resign?', resign: 'Resign',
    acceptAsk: 'Agree to a draw?', accept: 'Accept', decline: 'Decline', undo: 'Undo', flip: 'Flip',
    first: 'First move', prev: 'Previous move', next: 'Next move', last: 'Last move',
    custom: 'Custom position', outOfBook: 'Out of book', start: 'Starting position',
  },
  players: { level: (n, name) => 'Level ' + n + ' · ' + name, thinking: 'thinking…', player: (n) => 'Player ' + n },
  board: { pieces: ['', '', 'Knight', 'Bishop', 'Rook', 'Queen'], rematch: 'Rematch', review: 'Review game', newGame: 'New game', view: 'View board' },
  game: {
    youWon: 'You won!', youLost: 'You lost', wins: (white) => color(white) + ' wins',
    result: (winner, kind) => (winner === -1 ? (kind === 'timeinsuf' ? 'Draw: ' : 'Draw ') + reason[kind] : color(winner === 0) + ' won ' + reason[kind]),
    waitDraw: 'Wait for the computer to move before offering a draw.', drawOffered: 'Draw offered…', drawRefused: 'The computer declined the draw.',
  },
  coach: {
    title: 'Coach', welcome: 'I’ll only step in when a move causes a real problem. Have a good game!',
    retry: 'Try again', seeBest: 'Show best move', keep: 'Keep it', attention: 'Watch out',
    computerMove: (san) => 'Computer: ' + san, opening: (name) => 'Opening: ' + name + '.',
    played: (san, label) => 'Played ' + san + ' (' + label.toLowerCase() + ').',
    againTitle: 'Try again', againText: 'Move taken back. Look for something better. Ask for a hint if you need one.',
    best: (san) => 'Best: ' + san + '.', stillAnalysing: 'The engine is still analysing. Try again in a moment.',
    needLive: 'Turn on live analysis to get hints.', hint: 'Hint', askAgain: 'Ask again to see the move.',
  },
  say: {
    mates: 'gives checkmate', captures: (t) => 'captures the ' + PIECE[t], promotes: 'promotes the pawn', castles: 'castles', checks: 'gives check', and: ' and ',
    allowsMate: (n, san) => 'This allows mate in ' + n + ': ' + san + '.',
    hanging: (who, type, sq, capture, gain) => (who === 'you' ? 'Your ' : 'The ') + PIECE[type] + ' on ' + sq + ' is left undefended' +
      (capture ? ': ' + capture + ' wins ' + material(gain) : '') + '.',
    replyCheck: (who, san) => (who === 'you' ? 'Your opponent replies ' : 'The reply is ') + san + ', giving check and seizing the initiative.',
    hadMate: (who, n, san) => PERSON[who].subj + ' had mate in ' + n + ' with ' + san + '.',
    couldWin: (who, gain, san) => PERSON[who].subj + ' could have won ' + material(gain) + ' with ' + san + '.',
    wasCheck: (san) => san + ' gave check and was stronger.',
    bestWas: (san) => 'The best was ' + san + '.',
    evalWent: (a, b) => 'The evaluation went from ' + a + ' to ' + b + '.',
    brilliant: (who, gain, forcesMate) => 'Brilliant move! ' + PERSON[who].subj + ' gave up ' + material(gain) +
      (forcesMate ? ' to force mate.' : ' and the position is still great for ' + PERSON[who].them + '.'),
    great: (winBefore) => 'Great move! It was the only one that ' + (winBefore >= 60 ? 'kept the advantage.' : winBefore >= 40 ? 'kept the balance.' : 'held the position.'),
    bestMove: (what) => 'Best move' + (what ? ': ' + what : '') + '.',
    excellent: (best) => 'Excellent! Almost as good as the best' + (best ? ' (' + best + ')' : '') + '.',
    good: (best) => 'Good move.' + (best ? ' ' + best + ' was a bit more precise.' : ''),
    book: (name) => 'Book move' + (name ? ': ' + name + '.' : '.'),
    forced: 'Forced move: it was the only legal one.',
    miss: (opponent, who, why) => PERSON[opponent].subj + ' slipped, but ' + PERSON[who].low + ' missed the chance. ' + why,
    inaccuracy: (why) => 'Inaccuracy. ' + why,
    mistake: (why) => 'Mistake. ' + why,
    blunder: (why) => 'Blunder! ' + why,
    hasMate: (who, n) => PERSON[who].subj + ' ' + PERSON[who].has + ' a forced mate in ' + n + '.',
    cpuErred: (san) => 'The computer went wrong with ' + san + '.',
    youHaveMate: (n, san) => 'You have mate in ' + n + ': ' + san + '!',
    takeIt: (san, gain) => 'Take your chance: ' + san + ' wins ' + material(gain) + '.',
    keepsPressure: (san) => san + ' gives check and keeps up the pressure.',
    bestNow: (san) => 'The best move now is ' + san + '.',
    cpuTitle: (label) => 'Computer: ' + label.toLowerCase(),
    threats: (list, prefix) => {
      const s = list.map((x) => 'your ' + PIECE[x.victim] + ' on ' + x.to + ' can be captured by the ' + PIECE[x.attacker] + ' on ' + x.from).join('; ') + '.';
      return prefix ? 'Watch out: ' + s : s[0].toUpperCase() + s.slice(1);
    },
    hintPiece: (type, sq) => 'Try moving the ' + PIECE[type] + ' on ' + sq + '.',
    hintMove: (san, what) => 'Hint: ' + san + (what ? ' (' + what + ')' : '') + '.',
    problemTitles: {
      mated: 'Watch out for mate', missedMate: 'Missed mate', material: 'This loses material',
      missedMaterial: 'Missed chance', draw: 'Draw ahead', position: 'Mind your position',
    },
    mated: (n, reply) => 'This allows mate in ' + n + (reply ? ': ' + reply : '') + '.',
    missedMate: (n, best) => 'You had mate in ' + n + ' with ' + best + '.',
    losesMaterial: (lost, line) => 'This loses ' + lossWord(lost) + (line ? ': your opponent plays ' + line : '') + '.',
    missedMaterial: (lost, best) => 'You could have won ' + lossWord(lost) + ' with ' + best + '.',
    throwsAway: (kind) => 'This draws the game ' + reason[kind] + ', and you were winning.',
    losesCastling: 'You lost the right to castle, and your king may end up exposed.',
    losesShield: 'That pawn was protecting your king.',
    gettingWorse: 'Your position gets much worse.',
    mayReply: (san) => 'Your opponent can reply ' + san + '.',
  },
  review: {
    intro: 'The engine analyses every position of the game and classifies your moves: brilliant, great, best, excellent, good, inaccuracy, mistake and blunder.',
    depth: 'Depth', depthHint: (main) => 'Fast takes a few seconds; deep is more accurate and takes ' + (main ? 'much longer.' : 'about 3 to 4 times longer.'),
    start: 'Analyse game', needMoves: 'Play a few moves or load a PGN.',
    noWorkers: 'Web Workers are unavailable in this browser: the analysis will run on the main thread and be shallower.',
    running: (n) => 'Analysing the game with ' + n + ' worker(s)…', progress: (a, b) => a + ' of ' + b + ' positions',
    again: 'Analyse again', select: 'Pick a move in the list, or click the graph, to see its analysis.',
    yourMove: 'Your move', cpuMove: 'Computer’s move', moveOf: (white) => color(white) + '’s move', notAnalysed: 'not analysed',
    bestButton: (san) => 'Best: ' + san, retry: 'Try again',
    sides: 'Analysed moves', onlyMine: 'Only mine', withComputer: 'Include the computer', both: 'Both',
    accuracy: 'accuracy', advantage: 'Advantage', phase: 'Phase', phases: { opening: 'Opening', middle: 'Middlegame', end: 'Endgame' },
    moments: 'Key moments', all: 'All', good: 'Best', bad: 'Errors', noMoments: 'No moves in this category.',
    prevMoment: 'Previous moment', nextMoment: 'Next moment', noMoreAfter: 'No more moments ahead.', noMoreBefore: 'No moments before this move.',
    evalGraph: 'Graph of the evaluation over the game', accTitle: 'Accuracy over the game', accGraph: 'Graph of accuracy over the game',
    accFoot: (floor, window) => 'Scale from ' + floor + ' to 100%, average of the last ' + window + ' moves · dashed lines separate the phases',
    openingMoment: (name) => (name ? 'Opening: ' + name : 'Start of the game'), middleStarts: 'Middlegame begins', endStarts: 'Endgame begins',
    brilliantMoment: 'Brilliant move', greatMoment: 'Great move', criticalMoment: 'Best move at a critical moment', bestMoment: 'Best move',
    gameEnd: (winner, kind) => 'End of the game: ' + (winner === -1 ? 'Draw' : color(winner === 0) + ' wins') + (reason[kind] ? ' ' + reason[kind] : ''),
    lastAnalysed: 'Last analysed move',
    pgnLabel: 'Analyse a game (PGN)', pgnPlaceholder: 'Paste the PGN here\n1. e4 e5 2. Nf3 …', pgnAnalyse: 'Analyse PGN', pgnFile: 'Open .pgn file',
    pgnInvalid: (msg) => 'Invalid PGN: ' + msg, pgnRead: 'Could not read the file.',
  },
  retry: {
    title: 'Try again', analysing: 'Analysing…', done: 'Well done!', fail: 'Not yet', solution: 'Solution',
    back: 'Back to review', show: 'Show solution', leave: 'Leave',
    prompt: (who, san, label) => PERSON[who].subj + ' played ' + san + ' (' + label.toLowerCase() + '). Find a better move.',
    isBest: 'It is the best move in the position.', checking: (san) => 'Checking ' + san + '…',
    alsoWorks: 'Not the engine’s first choice, but it works well too.', solves: (san, why) => san + ' solves the problem. ' + why,
    failed: (san, mate) => san + ' does not solve it' + (mate ? ': it allows mate.' : '.') + ' Going back, try another move.',
    bestWas: (san) => 'The best move was ' + san + '.',
  },
  puzzle: {
    paused: 'Your game is paused while you solve puzzles.', reading: 'Read the board', tactics: 'Find the move',
    progress: (a, b) => a + ' of ' + b,
    kinds: {
      hanging: { name: 'Pieces in danger', task: 'Mark your pieces (and pawns) that the opponent can capture at a profit.',
                 why: 'In danger: if it were the opponent’s turn, they would capture it and come out ahead.' },
      safe: { name: 'Safe pieces', task: 'Mark your safe pieces. Do not mark pawns or the king.',
              why: 'Safe: the opponent wins no material by capturing this piece now.' },
      pinned: { name: 'Pinned pieces', task: 'Mark your pinned pieces: behind them is the king or something more valuable.',
                why: 'Pinned: if it leaves the line, the king is exposed (or you lose a more valuable piece).' },
      mate: { name: 'Checkmate', task: 'Find the checkmate.', why: '' },
      capture: { name: 'Capture', task: 'Find the capture that wins material.', why: '' },
      fork: { name: 'Fork', task: 'Find the fork: one move that attacks two things at once.', why: '' },
      brilliant: { name: 'Brilliant move', task: 'Find the winning sacrifice.', why: '' },
    },
    mateIn: (n) => 'Give checkmate in ' + (n === 1 ? '1 move.' : n + ' moves.'),
    playing: (white) => 'You play ' + color(white),
    marked: (n) => 'Tap the pieces to mark or unmark them. ' + n + ' marked.',
    categories: 'Categories', check: 'Check', hint: 'Hint', reveal: 'Show solution', repeat: 'Repeat', skip: 'Skip', next: 'Next',
    allRight: (why) => 'All correct! ' + why,
    almost: (missed, wrong, why) => {
      const parts = [];
      if (missed.length) parts.push('you missed ' + missed.join(', '));
      if (wrong.length) parts.push('you should not have marked ' + wrong.join(', '));
      return 'Close: ' + parts.join(' and ') + '. Green = correct, yellow = missed, red = wrong. ' + why;
    },
    notIt: (san) => san + ' does not solve it. Try again.', goOn: (san) => san + ' is the way. Now finish the job.',
    mated: 'Checkmate!', solved: (san, rest) => 'Yes! ' + san + (rest ? '. The line goes ' + rest + '.' : '.'),
    look: 'Look at the highlighted piece.', answer: (squares, why) => (squares ? 'Answer: ' + squares + '. ' : '') + why,
    solution: (line) => 'The solution was ' + line + '.',
  },
  errors: {
    'fen.incomplete': () => 'incomplete FEN', 'fen.ranks': () => 'the FEN must have 8 ranks', 'fen.piece': (ch) => 'invalid piece in the FEN: ' + ch,
    'fen.rank': (n) => 'rank ' + n + ' of the FEN does not have 8 squares', 'fen.turn': () => 'invalid side to move',
    'fen.kings': () => 'each side needs exactly one king', 'fen.illegal': () => 'illegal position: the opponent’s king is in check',
    'pgn.comment': () => 'comment without "}"', 'pgn.empty': () => 'no moves found',
    'pgn.move': (token, n, white) => `move "${token}" not recognised or illegal (${color(white)}’s move ${n})`,
  },
};
