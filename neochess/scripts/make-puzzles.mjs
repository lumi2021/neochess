/* Gera src/app/puzzles.json com posições de partidas entre bots, conferidas pela engine.
   As posições vêm de partidas jogadas sem busca. Uso: node scripts/make-puzzles.mjs [minutos] [semente] [arquivo de saída]
   Mantém os puzzles que já existem no arquivo e completa cada categoria até a meta. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import '../src/load-engine.js';

const C = globalThis.Chess, E = C.Explain, Z = C.Puzzle;
const FILE = process.argv[4] || new URL('../src/app/puzzles.json', import.meta.url);
const GOAL = { hanging: 40, safe: 40, pinned: 40, mate: 40, capture: 40, fork: 30, brilliant: 20 };
const minutes = Number(process.argv[2] || 5);
let seed = Number(process.argv[3] || 1);
Math.random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

const data = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
for (const k of Object.keys(GOAL)) data[k] ??= [];
const key = (fen) => fen.split(' ').slice(0, 2).join(' ');
const seen = new Set(Object.values(data).flat().map((p) => key(p.fen)));
const need = (k) => data[k].length < GOAL[k];
function add(k, fen, extra = {}) {
  if (!need(k) || seen.has(key(fen))) return false;
  seen.add(key(fen)); data[k].push({ fen, ...extra });
  return true;
}

const analyze = (fen, depth = 7) => C.runTask({ type: 'analyze', startFen: fen, moves: [], depth, timeMs: 1500, second: true, secondTimeMs: 1200 });
/* quanto o melhor lance é superior ao segundo (mate conta como enorme) */
const gap = (a) => (a.second ? a.score - a.second.score : Math.abs(a.score) > C.MATE - 200 ? 0 : 10000);
function sanLine(pos, moves) {
  const out = [], p = C.Position.fromFen(pos.toFen());
  for (const m of moves) { if (!p.legalMoves().includes(m)) break; out.push(p.san(m)); p.make(m); }
  return out;
}

function reading(pos, fen) {
  if (pos.inCheck()) return;
  const danger = Z.inDanger(pos), pins = Z.pinned(pos), ok = Z.safe(pos);
  if (danger.length >= 1 && danger.length <= 4 && Math.random() < 0.15) add('hanging', fen);
  if (pins.length && Math.random() < 0.5) add('pinned', fen);
  const pieces = ok.length + danger.filter((s) => (pos.board[s] & 7) !== C.P).length;
  if (pieces >= 4 && ok.length >= 2 && ok.length < pieces && Math.random() < 0.9) add('safe', fen);
}

function tactics(pos, fen) {
  const legal = pos.legalMoves();
  if (need('mate')) {
    const one = Z.mateMoves(pos, 1);
    if (one.length) { if (one.length <= 2 && Math.random() < 0.6) add('mate', fen, { n: 1 }); return; }
    if (legal.some((m) => /\+/.test(pos.san(m)))) {
      const two = Z.mateMoves(pos, 2);
      if (two.length === 1) { add('mate', fen, { n: 2 }); }
    }
  }
  const offers = need('brilliant') ? legal.filter((m) => E.sacrifice(pos, m) >= 150) : [];
  if (offers.length) {
    /* sacrifício que leva a mate em 2: verificação exata e bem mais rápida que a busca */
    if (!pos.inCheck() && offers.some((m) => /\+/.test(pos.san(m)))) {
      const two = Z.mateMoves(pos, 2);
      if (two.length === 1 && offers.includes(two[0]) && !Z.mateMoves(pos, 1).length) {
        const p = C.Position.fromFen(fen), line = [two[0]];
        p.make(two[0]); line.push(Z.bestDefense(p, 1)); p.make(line[1]); line.push(Z.mateMoves(p, 1)[0]);
        add('brilliant', fen, { line: sanLine(pos, line) });
        return;
      }
    }
    const a = analyze(fen);
    if (a.best && E.sacrifice(pos, a.best) >= 150 && a.score >= 150 && gap(a) >= 100 && !Z.mateMoves(pos, 1).length) {
      add('brilliant', fen, { line: sanLine(pos, a.pv.slice(0, 5)) });
      return;
    }
  }
  if (pos.inCheck()) return;
  const wins = E.winningCaptures(pos, 200);
  const forks = need('fork') ? legal.filter((m) => !((m >> 16) & C.CAP) && Z.forkTargets(pos, m).length >= 2 && !E.sacrifice(pos, m)) : [];
  if (!(need('capture') && wins.length === 1) && !forks.length) return;
  const a = analyze(fen);
  if (!a.best || gap(a) < 100 || Math.abs(a.score) > C.MATE - 200) return;
  const base = E.material(pos);
  if (wins.length === 1 && a.best === wins[0].move && a.score - base >= 150) {
    add('capture', fen, { line: sanLine(pos, a.pv.slice(0, 1)) });
  } else if (forks.includes(a.best) && a.score - base >= 200) {
    /* o garfo precisa render material na própria linha: lance, resposta, captura */
    const line = a.pv.slice(0, 3);
    if (line.length === 3 && (line[2] >> 16) & C.CAP) add('fork', fen, { line: sanLine(pos, line) });
  }
}

/* sacrifícios clássicos, para a categoria "brilhante" não depender só das partidas entre bots */
const CLASSICS = [
  'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7',
  'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6',
  'e4 e5 Bc4 Nc6 Nf3 d6 Nc3 Bg4 h3 Bh5',
];
for (const line of CLASSICS) {
  const pos = C.Position.fromFen(C.START_FEN);
  for (const san of line.split(' ')) pos.make(pos.legalMoves().find((m) => pos.san(m) === san));
  const fen = pos.toFen(), a = analyze(fen, 10);
  add('brilliant', fen, { line: sanLine(pos, a.pv.slice(0, 5)) });
}

const t0 = Date.now(), save = () => writeFileSync(FILE, '{\n' + Object.entries(data).map(([k, v]) => `"${k}": [\n` + v.map((p) => ' ' + JSON.stringify(p)).join(',\n') + '\n]').join(',\n') + '\n}\n');
let games = 0;
while (Date.now() - t0 < minutes * 60000 && Object.keys(GOAL).some(need)) {
  const pos = C.Position.fromFen(C.START_FEN), moves = [];
  while (!pos.status().over && moves.length < 120) {
    /* lances "de iniciante", sem busca: rápidos e cheios de erros para explorar */
    const legal = pos.legalMoves();
    const m = (Math.random() < 0.85 && C.Human.lapse(pos, { maxLoss: 350 })) || legal[Math.floor(Math.random() * legal.length)];
    pos.make(m); moves.push(m);
    if (moves.length < 8 || pos.status().over) continue;
    const fen = pos.toFen(), at = C.Position.fromFen(fen);
    if (Math.random() < 0.6) reading(at, fen);
    tactics(at, fen);
  }
  games++; save();
}
console.log(games, 'partidas ·', Object.entries(data).map(([k, v]) => `${k} ${v.length}`).join(' · '));
