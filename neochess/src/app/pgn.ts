/* Leitura de PGN (só a primeira partida do texto). Comentários, variantes e anotações são ignorados. */
export interface PgnGame {
  fen: string;
  moves: number[];
  names: [string, string];
  result: '1-0' | '0-1' | '1/2-1/2' | '*';
}

const PIECES = ' PNBRQK';
/* erro com código: a interface traduz */
const fail = (code: string, ...args: unknown[]) => Object.assign(new Error(code), { args });

/* remove comentários {…} e ;…, e variantes (…) mesmo aninhadas */
function stripNoise(text: string) {
  let out = '', depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '{') { const end = text.indexOf('}', i); if (end < 0) throw fail('pgn.comment'); i = end; out += ' '; }
    else if (c === ';') { const end = text.indexOf('\n', i); i = end < 0 ? text.length : end; out += ' '; }
    else if (c === '(') depth++;
    else if (c === ')') { depth--; out += ' '; }
    else if (!depth) out += c;
  }
  return out;
}

/* acha o lance legal escrito em SAN; aceita desambiguação sobrando, "0-0" e promoção sem "=" */
function findMove(pos: ChessNS.Position, token: string) {
  const san = token.replace(/[+#!?]+$/g, '').replace(/0/g, 'O');
  const legal = pos.legalMoves();
  if (san === 'O-O' || san === 'O-O-O') return legal.find((m) => pos.san(m).replace(/[+#]/g, '') === san);
  const r = /^([KQRBN])?([a-h])?([1-8])?[x-]?([a-h][1-8])(?:=?([QRBNqrbn]))?$/.exec(san);
  if (!r) return undefined;
  const [, letter, file, rank, to, promo] = r;
  const found = legal.filter((m) => {
    const from = Chess.sqName(m & 63);
    return PIECES[pos.board[m & 63] & 7] === (letter || 'P')
      && Chess.sqName((m >> 6) & 63) === to
      && (!file || from[0] === file) && (!rank || from[1] === rank)
      && (((m >> 12) & 15) ? PIECES[(m >> 12) & 15] === promo?.toUpperCase() : !promo);
  });
  return found.length === 1 ? found[0] : undefined;
}

export function parsePgn(input: string): PgnGame {
  const tags: Record<string, string> = {};
  const body: string[] = [];
  for (const line of input.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const tag = /^\s*\[(\w+)\s+"((?:\\.|[^"\\])*)"\]\s*$/.exec(line);
    if (tag) {
      if (body.join('').trim()) break;   // começou a próxima partida
      tags[tag[1]] = tag[2].replace(/\\(.)/g, '$1');
    } else if (!line.startsWith('%')) body.push(line);
  }
  const pos = Chess.Position.fromFen(tags.FEN || Chess.START_FEN);
  const fen = pos.toFen();
  const moves: number[] = [];
  let result = (tags.Result || '*') as PgnGame['result'];
  const tokens = stripNoise(body.join('\n')).replace(/\$\d+/g, ' ').replace(/\d+\s*\.+/g, ' ').split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(token)) { result = token as PgnGame['result']; break; }
    if (/^([!?]+|e\.p\.)$/.test(token)) continue;
    const m = findMove(pos, token);
    if (m === undefined) {
      const n = moves.length;
      throw fail('pgn.move', token, Math.floor(n / 2) + 1, pos.turn === 0);
    }
    moves.push(m); pos.make(m);
  }
  if (!moves.length) throw fail('pgn.empty');
  if (!['1-0', '0-1', '1/2-1/2'].includes(result)) result = '*';
  return { fen, moves, names: [tags.White || '', tags.Black || ''], result };
}
