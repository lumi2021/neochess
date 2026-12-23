/* Textos do treinador: junta os fatos calculados e pede a frase ao dicionário do idioma atual (i18n). */
import { fmtEval, t } from '../i18n';
import { BAD_RANK } from './cls';
import { cfg } from './config';
import { positionAt, whiteScore } from './live';
import { openingName } from './opening';
import { S } from './state';
import type { Who } from './types';

const E = Chess.Explain, J = Chess.Judge, MATE = Chess.MATE;
const sq = (s: number) => Chess.sqName(s);
const pos = positionAt;

/* de quem é o lance */
export function whoOf(color: number): Who {
  if (S.mode === 'ai') return color === S.human ? 'you' : 'cpu';
  return color === 0 ? 'white' : 'black';
}

/* o que um lance faz, em uma frase curta (captura, xeque, mate, roque, promoção) */
function describeMove(f: ChessNS.MoveFacts) {
  const say = t().say;
  if (f.mate) return say.mates;
  const parts: string[] = [];
  if (f.capture) parts.push(say.captures(f.capture));
  if (f.promo) parts.push(say.promotes);
  if (f.castle) parts.push(say.castles);
  if (f.check) parts.push(say.checks);
  return parts.join(say.and);
}

/* por que um lance ruim foi ruim */
function whyBad(n: number) {
  const say = t().say, c = S.cls[n]!, ply = S.plies[n - 1], p0 = pos(n - 1), p1 = pos(n), before = S.an[n - 1], after = S.an[n];
  const best = before && before.best ? E.moveFacts(p0, before.best) : null;
  const reply = after && after.pv && after.pv[0] ? E.moveFacts(p1, after.pv[0]) : null;
  const oppScore = after ? after.score : 0, parts: string[] = [], who = whoOf(ply.color);

  if (oppScore > MATE - 200 && reply) return say.allowsMate(J.mateIn(oppScore), reply.san);
  const hang = E.hangingAfter(p0, ply.m);
  if (hang.length && hang[0].gain >= 180) {
    const h = hang[0];
    const cap = p1.legalMoves().filter(function (m) { return (m & 63) === h.from && ((m >> 6) & 63) === h.to; })[0];
    parts.push(say.hanging(who, h.victim, sq(h.to), cap ? p1.san(cap) : '', h.gain));
  } else if (reply && reply.check && c.loss > 0.1) parts.push(say.replyCheck(who, reply.san));
  if (best) {
    if (before!.score > MATE - 200) parts.push(say.hadMate(who, J.mateIn(before!.score), best.san));
    else if (best.capture && best.gain >= 90) parts.push(say.couldWin(who, best.gain, best.san));
    else if (best.check) parts.push(say.wasCheck(best.san));
    else parts.push(say.bestWas(best.san));
  }
  if (!parts.length) parts.push(say.evalWent(fmtEval(whiteScore(n - 1)), fmtEval(whiteScore(n))));
  return parts.join(' ');
}

/* o que vai acontecer por causa do lance n: { title, text } */
export function problemText(n: number, p: ChessNS.Problem) {
  const say = t().say, p0 = pos(n - 1), p1 = pos(n), before = S.an[n - 1], after = S.an[n];
  const best = before && before.best ? p0.san(before.best) : '';
  const reply = after?.pv?.[0] ? p1.san(after.pv[0]) : '';
  const instead = best ? ' ' + say.bestWas(best) : '';
  let text = '';
  switch (p.kind) {
    case 'mated': text = say.mated(p.mateIn!, reply) + instead; break;
    case 'missedMate': text = say.missedMate(p.mateIn!, best); break;
    case 'material': text = say.losesMaterial(p.lost!, p.line?.join(' ') ?? '') + instead; break;
    case 'missedMaterial': text = say.missedMaterial(p.lost!, best); break;
    case 'draw': text = say.throwsAway(p.reason!) + instead; break;
    case 'position':
      text = (p.reason === 'castling' ? say.losesCastling : p.reason === 'shield' ? say.losesShield : say.gettingWorse)
        + (reply ? ' ' + say.mayReply(reply) : '') + instead;
      break;
  }
  return { title: say.problemTitles[p.kind], text };
}

/* texto do veredito do lance n, seja de quem for: { title, text } */
export function verdictText(n: number) {
  const say = t().say, c = S.cls[n]!, ply = S.plies[n - 1], p0 = pos(n - 1), before = S.an[n - 1], after = S.an[n];
  const facts = E.moveFacts(p0, ply.m), who = whoOf(ply.color);
  let text = '';
  const best = before && before.best ? p0.san(before.best) : '';
  const moverMate = after && -after.score > MATE - 200 ? J.mateIn(after.score) : 0;
  switch (c.cls) {
    case 'brilliant': text = say.brilliant(who, c.sacrifice, !!moverMate); break;
    case 'great': text = say.great(c.winBefore); break;
    case 'best': text = say.bestMove(describeMove(facts)); break;
    case 'excellent': text = say.excellent(best); break;
    case 'good': text = say.good(best); break;
    case 'book': text = say.book(openingName() ?? ''); break;
    case 'forced': text = say.forced; break;
    case 'miss': text = say.miss(whoOf(ply.color ^ 1), who, whyBad(n)); break;
    case 'inaccuracy': text = say.inaccuracy(whyBad(n)); break;
    case 'mistake': text = say.mistake(whyBad(n)); break;
    case 'blunder': text = say.blunder(whyBad(n)); break;
  }
  if (moverMate && ['brilliant', 'great', 'best', 'excellent', 'good'].indexOf(c.cls) >= 0) text += ' ' + say.hasMate(who, moverMate);
  return { title: t().cls[c.cls], text };
}

/* nota sobre o lance do computador, quando ele errou: oportunidade para o jogador */
export function cpuMoveText(n: number) {
  const say = t().say, c = S.cls[n], ply = S.plies[n - 1];
  if (!c || (BAD_RANK[c.cls] || 0) < (cfg.coachStyle === 'strict' ? 1 : 2)) return null;   // imprecisão do computador só no exigente
  const p1 = pos(n), after = S.an[n];
  let text = say.cpuErred(ply.san) + ' ';
  if (after && after.pv && after.pv[0]) {
    const f = E.moveFacts(p1, after.pv[0]);
    if (after.score > MATE - 200) text += say.youHaveMate(J.mateIn(after.score), f.san);
    else if (f.capture && f.gain >= 90) text += say.takeIt(f.san, f.gain);
    else if (f.check) text += say.keepsPressure(f.san);
    else text += say.bestNow(f.san);
  }
  return { title: say.cpuTitle(t().cls[c.cls]), text };
}

/* ameaças do adversário contra as peças do jogador (texto) */
export function threatsText(list: ChessNS.Capture[], prefix: boolean) {
  if (!list.length) return '';
  return t().say.threats(list.slice(0, 2).map((x) => ({ victim: x.victim, to: sq(x.to), attacker: x.attacker, from: sq(x.from) })), prefix);
}

/* dica em dois níveis */
export const hintPiece = (f: ChessNS.MoveFacts) => t().say.hintPiece(f.piece, sq(f.from));
export const hintMove = (f: ChessNS.MoveFacts) => t().say.hintMove(f.san, describeMove(f));
