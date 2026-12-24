/* Regras dos puzzles: leitura do tabuleiro, mate forçado e garfos. Independente da interface. */
(function (root) {
'use strict';
var C = root.Chess, E = C.Explain, VALUE = C.VALUE, K = C.K, P = C.P, N = C.N, B = C.B, R = C.R, Q = C.Q, EP = C.EP;

/* ---------- leitura do tabuleiro (os dois lados, peões incluídos) ----------
   Cada relação diz quem faz o quê: { type, from, to }.
     check    peça que dá xeque -> rei
     active   captura que quem joga agora faz ganhando material
     passive  qualquer outra captura possível (de um lado ou do outro)
     defense  peça que protege -> peça protegida
     pin      peça que crava -> alvo final (a cravada fica no meio, em "via")
     loose    peça sem nenhum defensor (from === to) */

var ACTIVE_GAIN = 90;

/* a peça em "from" alcança a casa "to" pelo seu jeito de mover (para peões, só capturando) */
function reaches(b, from, to) {
  var p = b[from], type = p & 7, df = (to & 7) - (from & 7), dr = (to >> 3) - (from >> 3), af = Math.abs(df), ar = Math.abs(dr);
  if (from === to) return false;
  if (type === P) return af === 1 && dr === ((p >> 3) ? -1 : 1);
  if (type === N) return af * ar === 2;
  if (type === K) return af <= 1 && ar <= 1;
  if (!((type !== B && (!df || !dr)) || (type !== R && af === ar))) return false;
  var sf = Math.sign(df), sr = Math.sign(dr), step = sr * 8 + sf, s = from + step;
  for (; s !== to; s += step) if (b[s]) return false;
  return true;
}

/* mover de "from" para "to" não deixa o próprio rei atacado (uma peça cravada não ataca nem defende fora da linha) */
function legalReach(pos, from, to) {
  var b = pos.board, p = b[from], target = b[to], color = p >> 3;
  if (!reaches(b, from, to)) return false;
  b[to] = p; b[from] = 0;
  var ok = !pos.isAttacked((p & 7) === K ? to : pos.king[color], color ^ 1);
  b[from] = p; b[to] = target;
  return ok;
}

/* o rei protege se, depois de alguma captura na casa, ele puder recapturar; aqui a atacante precisa
   sair da própria casa antes, senão o rei pareceria não proteger nada que uma torre alinhada ataque */
function kingDefends(pos, king, to) {
  var b = pos.board, piece = b[king], color = piece >> 3, target = b[to], s, x, ok, attacked = false;
  if (!reaches(b, king, to)) return false;
  for (s = 0; s < 64; s++) {
    x = b[s];
    if (!x || (x >> 3) === color || !reaches(b, s, to)) continue;
    attacked = true;
    b[to] = piece; b[king] = 0; b[s] = 0;   // a atacante capturou e foi recapturada
    ok = !pos.isAttacked(to, color ^ 1);
    b[to] = target; b[king] = piece; b[s] = x;
    if (ok) return true;
  }
  return !attacked;
}

/* cravadas contra as peças de "color": na linha de um bispo, torre ou dama inimigos, com o rei atrás
   (absoluta) ou com uma peça mais valiosa que a cravada e que a atacante (relativa) */
function pins(pos, color) {
  var b = pos.board, out = [], s, p, type;
  var LINES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (s = 0; s < 64; s++) {
    p = b[s]; type = p & 7;
    if (!p || (p >> 3) === color || (type !== B && type !== R && type !== Q)) continue;
    LINES.forEach(function (d) {
      var diagonal = d[0] !== 0 && d[1] !== 0;
      if ((type === B && !diagonal) || (type === R && diagonal)) return;
      var f = (s & 7) + d[0], r = (s >> 3) + d[1], first = -1, x, t;
      for (; f >= 0 && f < 8 && r >= 0 && r < 8; f += d[0], r += d[1]) {
        x = b[r * 8 + f];
        if (!x) continue;
        if ((x >> 3) !== color) return;
        t = x & 7;
        if (first < 0) { if (t === K) return; first = r * 8 + f; continue; }
        var front = VALUE[b[first] & 7];
        if (t === K || (VALUE[t] > front && VALUE[t] > VALUE[type])) out.push({ from: s, via: first, to: r * 8 + f });
        return;
      }
    });
  }
  return out;
}

/* peças adversárias que dão xeque em quem joga */
function checkers(pos) {
  var king = pos.king[pos.turn], out = [], s;
  for (s = 0; s < 64; s++) if (pos.board[s] && (pos.board[s] >> 3) !== pos.turn && reaches(pos.board, s, king)) out.push(s);
  return out;
}

/* capturas de quem joga agora que ganham material: "origem>destino" -> true */
function activeCaptures(pos) {
  var out = {};
  pos.legalMoves().forEach(function (m) {
    if (!((m >> 16) & C.CAP) || E.captureGain(pos, m) < ACTIVE_GAIN) return;
    var to = (m >> 6) & 63;
    if ((m >> 16) & EP) to += pos.turn ? 8 : -8;   // en passant: a seta vai até o peão capturado
    out[(m & 63) + '>' + to] = true;
  });
  return out;
}

/* gabarito da leitura */
function reading(pos) {
  var b = pos.board, items = [], active = activeCaptures(pos), s, t, p, defended;
  function add(type, from, to, via) {
    var item = { type: type, from: from, to: to };
    if (via !== undefined) item.via = via;
    items.push(item);
  }
  if (pos.inCheck()) checkers(pos).forEach(function (from) { add('check', from, pos.king[pos.turn]); });
  /* en passant: o peão que captura não "alcança" a casa do capturado pelo movimento normal */
  Object.keys(active).forEach(function (key) {
    var ft = key.split('>').map(Number);
    if (!reaches(b, ft[0], ft[1])) add('active', ft[0], ft[1]);
  });
  for (t = 0; t < 64; t++) {
    p = b[t];
    if (!p || (p & 7) === K) continue;
    defended = false;
    for (s = 0; s < 64; s++) {
      if (!b[s]) continue;
      var friend = (b[s] >> 3) === (p >> 3);
      if (!(friend && (b[s] & 7) === K ? kingDefends(pos, s, t) : legalReach(pos, s, t))) continue;
      if (friend) { defended = true; add('defense', s, t); }
      else add(active[s + '>' + t] ? 'active' : 'passive', s, t);
    }
    if (!defended) add('loose', t, t);
  }
  [0, 1].forEach(function (color) { pins(pos, color).forEach(function (x) { add('pin', x.from, x.to, x.via); }); });
  return items;
}

/* corrige as marcas do jogador contra o gabarito */
function grade(items, marks) {
  function id(x) { return x.type + ' ' + x.from + ' ' + x.to; }
  var want = {}, got = {};
  items.forEach(function (x) { want[id(x)] = x; });
  marks.forEach(function (x) { got[id(x)] = true; });
  return {
    right: items.filter(function (x) { return got[id(x)]; }),
    wrong: marks.filter(function (x) { return !want[id(x)]; }),
    missed: items.filter(function (x) { return !got[id(x)]; })
  };
}

/* pontuação de 0 a 1000: acerto (marcas erradas também pesam) vezes um fator de tempo, que vale 1
   dentro do tempo de referência e cai até 0,5 */
function score(right, wrong, missed, seconds) {
  var total = right + wrong + missed, accuracy = total ? right / total : 1;
  var par = 20 + 3 * (right + missed);
  var speed = Math.max(0.5, Math.min(1, par / Math.max(1, seconds)));
  return { accuracy: accuracy, par: par, score: Math.round(1000 * accuracy * speed) };
}

/* ---------- mate forçado ---------- */

/* lances que dão mate em até n lances, qualquer que seja a defesa */
function mateMoves(pos, n) {
  return pos.legalMoves().filter(function (m) {
    pos.make(m);
    var replies = pos.legalMoves(), ok;
    if (!replies.length) ok = pos.inCheck();
    else ok = n > 1 && replies.every(function (r) {
      pos.make(r);
      var more = mateMoves(pos, n - 1).length > 0;
      pos.unmake();
      return more;
    });
    pos.unmake();
    return ok;
  });
}

/* com mate forçado contra quem joga: a defesa que resiste mais (empate: a que captura o mais valioso) */
function bestDefense(pos, n) {
  var best = 0, score = -1;
  pos.legalMoves().forEach(function (r) {
    var victim = VALUE[pos.board[(r >> 6) & 63] & 7] || 0;
    pos.make(r);
    var dist = 1;
    while (dist < n && !mateMoves(pos, dist).length) dist++;
    pos.unmake();
    var v = dist * 10000 + victim;
    if (v > score) { score = v; best = r; }
  });
  return best;
}

/* ---------- garfo ---------- */

/* peças que a peça movida por m passa a atacar e que valem a pena: o rei, uma peça mais valiosa
   ou uma peça sem defesa */
function forkTargets(pos, m) {
  var to = (m >> 6) & 63, us = pos.turn, out = [];
  pos.make(m);
  var attacker = pos.board[to] & 7;
  pos.makeNull();   // volta a vez para quem acabou de jogar
  var list = new Int32Array(256), n = pos.gen(list, true), i, c, s, t, seen = {};
  for (i = 0; i < n; i++) {
    c = list[i];
    if ((c & 63) !== to) continue;
    s = (c >> 6) & 63; t = pos.board[s] & 7;
    if (!pos.board[s] || seen[s] || t === P) continue;
    seen[s] = true;
    if (t === K || VALUE[t] > VALUE[attacker] || !pos.isAttacked(s, us ^ 1)) out.push(s);
  }
  pos.unmakeNull();
  pos.unmake();
  return out;
}

/* garfo de verdade: a peça não pode ser capturada com lucro e, qualquer que seja a resposta, ela ainda
   captura um dos alvos saindo no lucro; se a resposta for capturá-la, quem captura tem que perder material.
   Devolve a continuação [garfo, melhor defesa, captura], ou null se o garfo não se consuma. */
var FORK_GAIN = 150;
function forkLine(pos, m) {
  if ((m >> 16) & C.CAP) return null;
  var to = (m >> 6) & 63, targets = forkTargets(pos, m), line = null, worst = Infinity, ok;
  if (targets.length < 2) return null;
  pos.make(m);
  ok = !E.winningCaptures(pos, 1).some(function (c) { return c.to === to; });
  var replies = ok ? pos.legalMoves() : [];
  for (var i = 0; ok && i < replies.length; i++) {
    var r = replies[i], rTo = (r >> 6) & 63;
    if (rTo === to) {   // capturou a peça do garfo: tem que sair perdendo na troca, não só empatar
      var forker = VALUE[pos.board[to] & 7], back = -Infinity;
      pos.make(r);
      pos.legalMoves().forEach(function (x) {
        if (((x >> 6) & 63) === to && ((x >> 16) & C.CAP)) back = Math.max(back, E.captureGain(pos, x) - forker);
      });
      pos.unmake();
      if (back < FORK_GAIN) ok = false;
      continue;
    }
    var lost = VALUE[pos.board[rTo] & 7] || 0;   // o que a resposta levou em troca
    pos.make(r);
    var best = 0, gain = -Infinity;
    pos.legalMoves().forEach(function (x) {
      var t = (x >> 6) & 63;
      if ((x & 63) !== to || targets.indexOf(t) < 0 || !((x >> 16) & C.CAP)) return;
      var g = E.captureGain(pos, x) - lost;
      if (g <= gain) return;
      pos.make(x);
      var mated = mateMoves(pos, 1).length > 0;   // capturar e levar mate não vale
      pos.unmake();
      if (!mated) { gain = g; best = x; }
    });
    pos.unmake();
    if (gain < FORK_GAIN) ok = false;
    else if (gain < worst) { worst = gain; line = [m, r, best]; }
  }
  pos.unmake();
  return ok ? line : null;
}

C.Puzzle = { forkLine: forkLine, pins: pins, checkers: checkers, reading: reading, grade: grade, score: score, mateMoves: mateMoves, bestDefense: bestDefense, forkTargets: forkTargets };
})(typeof self !== 'undefined' ? self : globalThis);
