/* Textos do treinador (em português): só monta frases a partir de fatos já calculados. */
import { BAD_RANK, CLS } from './cls';
import { cfg, REASON } from './config';
import { positionAt, whiteScore } from './live';
import { openingName } from './opening';
import { S } from './state';

const E = Chess.Explain, J = Chess.Judge, MATE = Chess.MATE;

const NAMES: any[] = [null,
  { n: 'peão', g: 'm' }, { n: 'cavalo', g: 'm' }, { n: 'bispo', g: 'm' },
  { n: 'torre', g: 'f' }, { n: 'dama', g: 'f' }, { n: 'rei', g: 'm' }];
export function the(t: number) { return (NAMES[t].g === 'f' ? 'a ' : 'o ') + NAMES[t].n; }
function sq(s: number) { return Chess.sqName(s); }
function bySuffix(t: number) { return NAMES[t].g === 'f' ? 'pela ' + NAMES[t].n : 'pelo ' + NAMES[t].n; }

/* quantidade de material em palavras */
function material(cp: number) {
  if (cp >= 850) return 'a dama';
  if (cp >= 450) return 'uma torre';
  if (cp >= 280) return 'uma peça';
  if (cp >= 150) return 'a qualidade';
  return 'um peão';
}

const pos = positionAt;

/* o que um lance faz, em uma frase curta (captura, xeque, mate, roque, promoção) */
function describeMove(f: ChessNS.MoveFacts) {
  if (f.mate) return 'dá xeque-mate';
  const parts: string[] = [];
  if (f.capture) parts.push('captura ' + the(f.capture));
  if (f.promo) parts.push('promove o peão');
  if (f.castle) parts.push('faz o roque');
  if (f.check) parts.push('dá xeque');
  return parts.join(' e ');
}

/* por que um lance ruim foi ruim */
function whyBad(n: number) {
  const c = S.cls[n]!, ply = S.plies[n - 1], p0 = pos(n - 1), p1 = pos(n), before = S.an[n - 1], after = S.an[n];
  const best = before && before.best ? E.moveFacts(p0, before.best) : null;
  const reply = after && after.pv && after.pv[0] ? E.moveFacts(p1, after.pv[0]) : null;
  const oppScore = after ? after.score : 0, parts: string[] = [];

  if (oppScore > MATE - 200 && reply) {
    return 'Isso permite mate em ' + J.mateIn(oppScore) + ': ' + reply.san + '.';
  }
  const hang = E.hangingAfter(p0, ply.m);
  if (hang.length && hang[0].gain >= 180) {
    const h = hang[0], fem = NAMES[h.victim].g === 'f';
    const cap = p1.legalMoves().filter(function (m) { return (m & 63) === h.from && ((m >> 6) & 63) === h.to; })[0];
    parts.push((fem ? 'Sua ' : 'Seu ') + NAMES[h.victim].n + ' em ' + sq(h.to) + ' fica ' + (fem ? 'desprotegida' : 'desprotegido') +
      (cap ? ': ' + p1.san(cap) + ' ganha ' + material(h.gain) : '') + '.');
  } else if (reply && reply.check && c.loss > 0.1) {
    parts.push('O adversário responde com ' + reply.san + ', dando xeque e ganhando a iniciativa.');
  }
  if (best) {
    if (before!.score > MATE - 200) parts.push('Você tinha mate em ' + J.mateIn(before!.score) + ' com ' + best.san + '.');
    else if (best.capture && best.gain >= 90) parts.push('Você podia ganhar ' + material(best.gain) + ' com ' + best.san + '.');
    else if (best.check) parts.push(best.san + ' dava xeque e era mais forte.');
    else parts.push('O melhor era ' + best.san + '.');
  }
  if (!parts.length) parts.push('A avaliação foi de ' + J.fmt(whiteOf(n - 1)) + ' para ' + J.fmt(whiteOf(n)) + '.');
  return parts.join(' ');
}
function whiteOf(k: number) { return whiteScore(k); }

const PROBLEM_TITLES: Record<ChessNS.Problem['kind'], string> = {
  mated: 'Cuidado com o mate', missedMate: 'Mate perdido', material: 'Isso perde material',
  missedMaterial: 'Chance perdida', draw: 'Empate à vista', position: 'Atenção à posição',
};
function lossWord(cp: number) {
  if (cp >= 800) return 'a dama';
  if (cp >= 400) return 'uma torre';
  if (cp >= 200) return 'uma peça';
  if (cp >= 150) return 'a qualidade';
  return 'um peão';
}

/* o que vai acontecer por causa do lance n: { title, text } */
export function problemText(n: number, p: ChessNS.Problem) {
  const p0 = pos(n - 1), p1 = pos(n), before = S.an[n - 1], after = S.an[n];
  const best = before && before.best ? p0.san(before.best) : '';
  const reply = after?.pv?.[0] ? p1.san(after.pv[0]) : '';
  const instead = best ? ' O melhor era ' + best + '.' : '';
  let text = '';
  switch (p.kind) {
    case 'mated': text = 'Isso permite mate em ' + p.mateIn + (reply ? ': ' + reply : '') + '.' + instead; break;
    case 'missedMate': text = 'Você tinha mate em ' + p.mateIn + ' com ' + best + '.'; break;
    case 'material':
      text = 'Isso perde ' + lossWord(p.lost!) + (p.line?.length ? ': o adversário joga ' + p.line.join(' ') : '') + '.' + instead; break;
    case 'missedMaterial': text = 'Você podia ganhar ' + lossWord(p.lost!) + ' com ' + best + '.'; break;
    case 'draw': text = 'Isso empata a partida ' + REASON[p.reason!] + ', e você estava ganhando.' + instead; break;
    case 'position':
      text = (p.reason === 'castling' ? 'Você perdeu o direito ao roque, e seu rei pode ficar exposto.'
        : p.reason === 'shield' ? 'Esse peão protegia seu rei.' : 'Sua posição piora bastante.')
        + (reply ? ' O adversário pode responder ' + reply + '.' : '') + instead;
      break;
  }
  return { title: PROBLEM_TITLES[p.kind], text };
}

/* texto do veredito de um lance do jogador: { title, text } */
export function verdictText(n: number) {
  const c = S.cls[n]!, ply = S.plies[n - 1], p0 = pos(n - 1), before = S.an[n - 1], after = S.an[n];
  const meta = CLS[c.cls], facts = E.moveFacts(p0, ply.m);
  let text = '';
  const best = before && before.best ? p0.san(before.best) : null;
  let ctx = describeMove(facts), moverMate = after && -after.score > MATE - 200 ? J.mateIn(after.score) : 0;
  switch (c.cls) {
    case 'brilliant':
      text = 'Lance brilhante! Você entregou ' + material(c.sacrifice) + (moverMate ? ' para forçar o mate.' : ' e a posição continua ótima para você.'); break;
    case 'great':
      text = c.winBefore >= 60 ? 'Ótimo lance! Era o único que mantinha a vantagem.' :
             c.winBefore >= 40 ? 'Ótimo lance! Era o único que mantinha o equilíbrio.' : 'Ótimo lance! Era o único que segurava a posição.';
      break;
    case 'best': text = 'Melhor lance' + (ctx ? ': ' + ctx : '') + '.'; break;
    case 'excellent': text = 'Excelente! Quase tão bom quanto o melhor' + (best ? ' (' + best + ')' : '') + '.'; break;
    case 'good': text = 'Bom lance.' + (best ? ' ' + best + ' era um pouco mais preciso.' : ''); break;
    case 'book': text = 'Lance teórico' + (openingName() ? ': ' + openingName() + '.' : '.'); break;
    case 'forced': text = 'Lance forçado: era a única jogada legal.'; break;
    case 'miss': text = 'O adversário errou, mas você deixou a chance passar. ' + whyBad(n); break;
    case 'inaccuracy': text = 'Imprecisão. ' + whyBad(n); break;
    case 'mistake': text = 'Erro. ' + whyBad(n); break;
    case 'blunder': text = 'Erro grave! ' + whyBad(n); break;
  }
  if (moverMate && ['brilliant', 'great', 'best', 'excellent', 'good'].indexOf(c.cls) >= 0) text += ' Você tem mate forçado em ' + moverMate + '.';
  return { title: meta.label, text: text };
}

/* nota sobre o lance do computador, quando ele errou: oportunidade para o jogador */
export function cpuMoveText(n: number) {
  const c = S.cls[n], ply = S.plies[n - 1];
  if (!c || (BAD_RANK[c.cls] || 0) < (cfg.coachStyle === 'strict' ? 1 : 2)) return null;   // imprecisão do computador só no exigente
  const p1 = pos(n), after = S.an[n];
  let text = 'O computador errou com ' + ply.san + '. ';
  if (after && after.pv && after.pv[0]) {
    const f = E.moveFacts(p1, after.pv[0]);
    if (after.score > MATE - 200) text += 'Você tem mate em ' + J.mateIn(after.score) + ': ' + f.san + '!';
    else if (f.capture && f.gain >= 90) text += 'Aproveite: ' + f.san + ' ganha ' + material(f.gain) + '.';
    else if (f.check) text += f.san + ' dá xeque e mantém a pressão.';
    else text += 'O melhor lance agora é ' + f.san + '.';
  }
  return { title: 'Computador: ' + CLS[c.cls].label.toLowerCase(), text: text };
}

/* ameaças do adversário contra as peças do jogador (texto) */
export function threatsText(list: ChessNS.Capture[]) {
  if (!list.length) return '';
  const top = list.slice(0, 2).map(function (t) {
    const fem = NAMES[t.victim].g === 'f';
    return (fem ? 'sua ' : 'seu ') + NAMES[t.victim].n + ' em ' + sq(t.to) + ' pode ser ' + (fem ? 'capturada ' : 'capturado ') + bySuffix(t.attacker) + ' em ' + sq(t.from);
  });
  return 'Atenção: ' + top.join('; ') + '.';
}

/* dica em dois níveis */
export function hintPiece(f: ChessNS.MoveFacts) { return 'Tente mover ' + the(f.piece) + ' em ' + sq(f.from) + '.'; };
export function hintMove(f: ChessNS.MoveFacts) {
  const d = describeMove(f);
  return 'Dica: ' + f.san + (d ? ' (' + d + ')' : '') + '.';
}
