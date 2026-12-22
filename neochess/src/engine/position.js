/* Posição de xadrez: FEN, geração de lances, make/unmake, SAN, fim de jogo e perft. */
(function (root) {
'use strict';
var C = root.Chess;
var P = C.P, N = C.N, B = C.B, R = C.R, Q = C.Q, K = C.K;
var CAP = C.CAP, DPP = C.DPP, EP = C.EP, CASTLE = C.CASTLE;
var FILES = C.FILES, LETTER = C.LETTER, MAXSTACK = C.MAXSTACK;
var KNIGHT = C.KNIGHT, KING = C.KING, RAYS = C.RAYS, CASMASK = C.CASMASK, Z = C.Z;
var sqName = C.sqName, sqFromName = C.sqFromName, enc = C.enc;
var ZP1 = Z.P1, ZP2 = Z.P2, ZC1 = Z.C1, ZC2 = Z.C2, ZE1 = Z.E1, ZE2 = Z.E2, ZT1 = Z.T1, ZT2 = Z.T2;

function Position() {
  this.board = new Int8Array(64);
  this.turn = 0; this.castling = 0; this.ep = -1; this.half = 0; this.full = 1;
  this.king = [-1, -1];
  this.h1 = 0; this.h2 = 0; this.sp = 0;
  this.stM = new Int32Array(MAXSTACK); this.stCap = new Int8Array(MAXSTACK);
  this.stCas = new Int8Array(MAXSTACK); this.stEp = new Int8Array(MAXSTACK);
  this.stHalf = new Int16Array(MAXSTACK);
  this.stH1 = new Int32Array(MAXSTACK); this.stH2 = new Int32Array(MAXSTACK);
  this.keys = new Float64Array(MAXSTACK + 1);
}

Position.fromFen = function (fen) {
  var p = new Position(), parts = String(fen).trim().split(/\s+/), i, f, ch;
  if (parts.length < 2) throw new Error('FEN incompleto');
  var rows = parts[0].split('/');
  if (rows.length !== 8) throw new Error('FEN deve ter 8 fileiras');
  for (var r = 0; r < 8; r++) {
    f = 0;
    for (i = 0; i < rows[r].length; i++) {
      ch = rows[r][i];
      if (ch >= '1' && ch <= '8') { f += +ch; continue; }
      var t = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1;
      if (t <= 0 || f > 7) throw new Error('Peça inválida no FEN: ' + ch);
      p.board[(7 - r) * 8 + f] = t | ((ch === ch.toLowerCase() ? 1 : 0) << 3);
      f++;
    }
    if (f !== 8) throw new Error('Fileira ' + (8 - r) + ' do FEN não tem 8 casas');
  }
  if (parts[1] !== 'w' && parts[1] !== 'b') throw new Error('Lado a jogar inválido');
  p.turn = parts[1] === 'b' ? 1 : 0;
  var cs = parts[2] || '-';
  if (cs.indexOf('K') >= 0) p.castling |= 1;
  if (cs.indexOf('Q') >= 0) p.castling |= 2;
  if (cs.indexOf('k') >= 0) p.castling |= 4;
  if (cs.indexOf('q') >= 0) p.castling |= 8;
  var kc = [0, 0], s;
  for (s = 0; s < 64; s++) {
    if ((p.board[s] & 7) === K) { p.king[p.board[s] >> 3] = s; kc[p.board[s] >> 3]++; }
  }
  if (kc[0] !== 1 || kc[1] !== 1) throw new Error('Cada lado precisa de exatamente um rei');
  var b = p.board;
  if (b[4] !== K) p.castling &= ~3;
  if (b[60] !== (K | 8)) p.castling &= ~12;
  if (b[7] !== R) p.castling &= ~1;
  if (b[0] !== R) p.castling &= ~2;
  if (b[63] !== (R | 8)) p.castling &= ~4;
  if (b[56] !== (R | 8)) p.castling &= ~8;
  if (parts[3] && parts[3] !== '-' && /^[a-h][36]$/.test(parts[3])) {
    var e = sqFromName(parts[3]);
    if ((p.turn === 0 && (e >> 3) === 5) || (p.turn === 1 && (e >> 3) === 2)) p.ep = e;
  }
  p.half = parseInt(parts[4], 10) || 0;
  p.full = parseInt(parts[5], 10) || 1;
  if (p.isAttacked(p.king[p.turn ^ 1], p.turn)) throw new Error('Posição ilegal: o rei adversário está em xeque');
  p.computeHash();
  p.keys[0] = p.key();
  return p;
};

Position.prototype.toFen = function () {
  var rows = [], r, f, e, p, str, sym = ' pnbrqk';
  for (r = 7; r >= 0; r--) {
    str = ''; e = 0;
    for (f = 0; f < 8; f++) {
      p = this.board[r * 8 + f];
      if (!p) { e++; continue; }
      if (e) { str += e; e = 0; }
      var c = sym[p & 7]; str += (p >> 3) ? c : c.toUpperCase();
    }
    if (e) str += e;
    rows.push(str);
  }
  var cs = (this.castling & 1 ? 'K' : '') + (this.castling & 2 ? 'Q' : '') + (this.castling & 4 ? 'k' : '') + (this.castling & 8 ? 'q' : '');
  return rows.join('/') + ' ' + (this.turn ? 'b' : 'w') + ' ' + (cs || '-') + ' ' + (this.ep >= 0 ? sqName(this.ep) : '-') + ' ' + this.half + ' ' + this.full;
};

/* o en passant só entra no hash se alguém realmente puder capturar */
Position.prototype.epHashable = function (ep, side) {
  if (ep < 0) return false;
  var b = this.board, f = ep & 7, pc = P | (side << 3);
  if (side === 0) return (f > 0 && b[ep - 9] === pc) || (f < 7 && b[ep - 7] === pc);
  return (f > 0 && b[ep + 7] === pc) || (f < 7 && b[ep + 9] === pc);
};

Position.prototype.computeHash = function () {
  var h1 = 0, h2 = 0, s, p;
  for (s = 0; s < 64; s++) {
    p = this.board[s];
    if (p) { h1 ^= ZP1[p * 64 + s]; h2 ^= ZP2[p * 64 + s]; }
  }
  if (this.turn) { h1 ^= ZT1; h2 ^= ZT2; }
  h1 ^= ZC1[this.castling]; h2 ^= ZC2[this.castling];
  if (this.epHashable(this.ep, this.turn)) { h1 ^= ZE1[this.ep & 7]; h2 ^= ZE2[this.ep & 7]; }
  this.h1 = h1; this.h2 = h2;
};

Position.prototype.key = function () { return (this.h1 >>> 0) * 2097152 + (this.h2 >>> 11); };
Position.prototype.xor = function (p, s) { var i = p * 64 + s; this.h1 ^= ZP1[i]; this.h2 ^= ZP2[i]; };

/* a casa sq é atacada por alguma peça da cor "by"? */
Position.prototype.isAttacked = function (sq, by) {
  var b = this.board, f = sq & 7, r = sq >> 3, i, d, a, t;
  if (by === 0) {
    if (r > 0) { if (f > 0 && b[sq - 9] === P) return true; if (f < 7 && b[sq - 7] === P) return true; }
  } else if (r < 7) {
    if (f > 0 && b[sq + 7] === (P | 8)) return true;
    if (f < 7 && b[sq + 9] === (P | 8)) return true;
  }
  var sh = by << 3, nPc = N | sh, kPc = K | sh, rPc = R | sh, bPc = B | sh, qPc = Q | sh;
  a = KNIGHT[sq]; for (i = 0; i < a.length; i++) if (b[a[i]] === nPc) return true;
  a = KING[sq]; for (i = 0; i < a.length; i++) if (b[a[i]] === kPc) return true;
  for (d = 0; d < 4; d++) {
    a = RAYS[d][sq];
    for (i = 0; i < a.length; i++) { t = b[a[i]]; if (t) { if (t === rPc || t === qPc) return true; break; } }
  }
  for (d = 4; d < 8; d++) {
    a = RAYS[d][sq];
    for (i = 0; i < a.length; i++) { t = b[a[i]]; if (t) { if (t === bPc || t === qPc) return true; break; } }
  }
  return false;
};

Position.prototype.inCheck = function () { return this.isAttacked(this.king[this.turn], this.turn ^ 1); };

/* lances pseudo-legais para list (Int32Array); devolve a quantidade. capsOnly = só capturas e promoções a dama */
Position.prototype.gen = function (list, capsOnly) {
  var b = this.board, us = this.turn, enemy = us ^ 1, n = 0;
  var s, p, t, to, a, i, d, target, f, r, dir, df, promoRank, startRank, d0, d1;
  for (s = 0; s < 64; s++) {
    p = b[s];
    if (p === 0 || (p >> 3) !== us) continue;
    t = p & 7;
    if (t === P) {
      dir = us === 0 ? 8 : -8; r = s >> 3; f = s & 7;
      promoRank = us === 0 ? 6 : 1; startRank = us === 0 ? 1 : 6;
      to = s + dir;
      if (b[to] === 0) {
        if (r === promoRank) {
          list[n++] = enc(s, to, Q, 0);
          if (!capsOnly) { list[n++] = enc(s, to, R, 0); list[n++] = enc(s, to, B, 0); list[n++] = enc(s, to, N, 0); }
        } else if (!capsOnly) {
          list[n++] = enc(s, to, 0, 0);
          if (r === startRank && b[to + dir] === 0) list[n++] = enc(s, to + dir, 0, DPP);
        }
      }
      for (df = -1; df <= 1; df += 2) {
        if (f + df < 0 || f + df > 7) continue;
        to = s + dir + df; target = b[to];
        if (target !== 0) {
          if ((target >> 3) === enemy) {
            if (r === promoRank) {
              list[n++] = enc(s, to, Q, CAP);
              if (!capsOnly) { list[n++] = enc(s, to, R, CAP); list[n++] = enc(s, to, B, CAP); list[n++] = enc(s, to, N, CAP); }
            } else list[n++] = enc(s, to, 0, CAP);
          }
        } else if (to === this.ep) list[n++] = enc(s, to, 0, CAP | EP);
      }
    } else if (t === N || t === K) {
      a = t === N ? KNIGHT[s] : KING[s];
      for (i = 0; i < a.length; i++) {
        to = a[i]; target = b[to];
        if (target === 0) { if (!capsOnly) list[n++] = enc(s, to, 0, 0); }
        else if ((target >> 3) === enemy) list[n++] = enc(s, to, 0, CAP);
      }
      if (t === K && !capsOnly && this.castling) {
        if (us === 0 && s === 4) {
          if ((this.castling & 1) && b[5] === 0 && b[6] === 0 && b[7] === R &&
              !this.isAttacked(4, 1) && !this.isAttacked(5, 1) && !this.isAttacked(6, 1)) list[n++] = enc(4, 6, 0, CASTLE);
          if ((this.castling & 2) && b[3] === 0 && b[2] === 0 && b[1] === 0 && b[0] === R &&
              !this.isAttacked(4, 1) && !this.isAttacked(3, 1) && !this.isAttacked(2, 1)) list[n++] = enc(4, 2, 0, CASTLE);
        } else if (us === 1 && s === 60) {
          if ((this.castling & 4) && b[61] === 0 && b[62] === 0 && b[63] === (R | 8) &&
              !this.isAttacked(60, 0) && !this.isAttacked(61, 0) && !this.isAttacked(62, 0)) list[n++] = enc(60, 62, 0, CASTLE);
          if ((this.castling & 8) && b[59] === 0 && b[58] === 0 && b[57] === 0 && b[56] === (R | 8) &&
              !this.isAttacked(60, 0) && !this.isAttacked(59, 0) && !this.isAttacked(58, 0)) list[n++] = enc(60, 58, 0, CASTLE);
        }
      }
    } else {
      d0 = t === B ? 4 : 0; d1 = t === R ? 4 : 8;
      for (d = d0; d < d1; d++) {
        a = RAYS[d][s];
        for (i = 0; i < a.length; i++) {
          to = a[i]; target = b[to];
          if (target === 0) { if (!capsOnly) list[n++] = enc(s, to, 0, 0); }
          else { if ((target >> 3) === enemy) list[n++] = enc(s, to, 0, CAP); break; }
        }
      }
    }
  }
  return n;
};

Position.prototype.make = function (m) {
  var from = m & 63, to = (m >> 6) & 63, promo = (m >> 12) & 15, fl = m >> 16;
  var b = this.board, us = this.turn, them = us ^ 1, piece = b[from], cap = b[to];
  var sp = this.sp++;
  this.stM[sp] = m; this.stCap[sp] = cap; this.stCas[sp] = this.castling; this.stEp[sp] = this.ep;
  this.stHalf[sp] = this.half; this.stH1[sp] = this.h1; this.stH2[sp] = this.h2;

  if (this.ep >= 0 && this.epHashable(this.ep, us)) { this.h1 ^= ZE1[this.ep & 7]; this.h2 ^= ZE2[this.ep & 7]; }
  this.h1 ^= ZC1[this.castling]; this.h2 ^= ZC2[this.castling];

  this.xor(piece, from); b[from] = 0;
  if (fl & EP) {
    var cs = us === 0 ? to - 8 : to + 8, cp = b[cs];
    this.xor(cp, cs); b[cs] = 0; cap = cp; this.stCap[sp] = cp;
  } else if (cap) this.xor(cap, to);
  var placed = promo ? (promo | (us << 3)) : piece;
  b[to] = placed; this.xor(placed, to);
  if (fl & CASTLE) {
    var rf, rt;
    if (to > from) { rf = from + 3; rt = from + 1; } else { rf = from - 4; rt = from - 1; }
    var rk = b[rf]; this.xor(rk, rf); b[rf] = 0; b[rt] = rk; this.xor(rk, rt);
  }
  if ((piece & 7) === K) this.king[us] = to;
  this.castling &= CASMASK[from] & CASMASK[to];
  this.ep = (fl & DPP) ? (us === 0 ? from + 8 : from - 8) : -1;

  this.h1 ^= ZC1[this.castling]; this.h2 ^= ZC2[this.castling];
  if (this.ep >= 0 && this.epHashable(this.ep, them)) { this.h1 ^= ZE1[this.ep & 7]; this.h2 ^= ZE2[this.ep & 7]; }
  this.turn = them; this.h1 ^= ZT1; this.h2 ^= ZT2;
  this.half = ((piece & 7) === P || cap) ? 0 : this.half + 1;
  if (us === 1) this.full++;
  this.keys[this.sp] = this.key();
};

Position.prototype.unmake = function () {
  var sp = --this.sp, m = this.stM[sp];
  var from = m & 63, to = (m >> 6) & 63, promo = (m >> 12) & 15, fl = m >> 16;
  var us = this.turn ^ 1, b = this.board, cap = this.stCap[sp];
  this.turn = us;
  var piece = b[to];
  if (promo) piece = P | (us << 3);
  b[from] = piece;
  if (fl & EP) { b[to] = 0; b[us === 0 ? to - 8 : to + 8] = cap; }
  else b[to] = cap;
  if (fl & CASTLE) {
    var rf, rt;
    if (to > from) { rf = from + 3; rt = from + 1; } else { rf = from - 4; rt = from - 1; }
    b[rf] = b[rt]; b[rt] = 0;
  }
  if ((piece & 7) === K) this.king[us] = from;
  this.castling = this.stCas[sp]; this.ep = this.stEp[sp]; this.half = this.stHalf[sp];
  this.h1 = this.stH1[sp]; this.h2 = this.stH2[sp];
  if (us === 1) this.full--;
};

/* passar a vez (usado na busca e para descobrir ameaças do adversário) */
Position.prototype.makeNull = function () {
  var sp = this.sp++;
  this.stM[sp] = 0; this.stCap[sp] = 0; this.stCas[sp] = this.castling; this.stEp[sp] = this.ep;
  this.stHalf[sp] = this.half; this.stH1[sp] = this.h1; this.stH2[sp] = this.h2;
  if (this.ep >= 0 && this.epHashable(this.ep, this.turn)) { this.h1 ^= ZE1[this.ep & 7]; this.h2 ^= ZE2[this.ep & 7]; }
  this.ep = -1; this.turn ^= 1; this.h1 ^= ZT1; this.h2 ^= ZT2; this.half++;
  this.keys[this.sp] = this.key();
};

Position.prototype.unmakeNull = function () {
  var sp = --this.sp;
  this.turn ^= 1; this.castling = this.stCas[sp]; this.ep = this.stEp[sp]; this.half = this.stHalf[sp];
  this.h1 = this.stH1[sp]; this.h2 = this.stH2[sp];
};

Position.prototype.legalMoves = function () {
  var list = new Int32Array(256), n = this.gen(list, false), out = [], us = this.turn, i, m;
  for (i = 0; i < n; i++) {
    m = list[i]; this.make(m);
    if (!this.isAttacked(this.king[us], us ^ 1)) out.push(m);
    this.unmake();
  }
  return out;
};

Position.prototype.findMove = function (from, to, promo) {
  var ms = this.legalMoves(), i, m;
  for (i = 0; i < ms.length; i++) {
    m = ms[i];
    if ((m & 63) === from && ((m >> 6) & 63) === to && (((m >> 12) & 15) === (promo || 0) || (!promo && ((m >> 12) & 15) === Q))) return m;
  }
  return 0;
};

/* notação algébrica (SAN) do lance m na posição atual */
Position.prototype.san = function (m) {
  var from = m & 63, to = (m >> 6) & 63, promo = (m >> 12) & 15, fl = m >> 16;
  var b = this.board, piece = b[from] & 7, s = '', i;
  if (fl & CASTLE) s = to > from ? 'O-O' : 'O-O-O';
  else {
    var isCap = (fl & (CAP | EP)) !== 0;
    if (piece === P) {
      if (isCap) s += FILES[from & 7] + 'x';
      s += sqName(to);
      if (promo) s += '=' + LETTER[promo];
    } else {
      s += LETTER[piece];
      var legals = this.legalMoves(), amb = false, sameFile = false, sameRank = false, lm;
      for (i = 0; i < legals.length; i++) {
        lm = legals[i];
        if (lm !== m && ((lm >> 6) & 63) === to && (b[lm & 63] & 7) === piece && (lm & 63) !== from) {
          amb = true;
          if ((lm & 7) === (from & 7)) sameFile = true;
          if (((lm & 63) >> 3) === (from >> 3)) sameRank = true;
        }
      }
      if (amb) { if (!sameFile) s += FILES[from & 7]; else if (!sameRank) s += ((from >> 3) + 1); else s += sqName(from); }
      if (isCap) s += 'x';
      s += sqName(to);
    }
  }
  this.make(m);
  if (this.inCheck()) s += this.legalMoves().length ? '+' : '#';
  this.unmake();
  return s;
};

Position.prototype.uci = function (m) {
  var promo = (m >> 12) & 15;
  return sqName(m & 63) + sqName((m >> 6) & 63) + (promo ? 'nbrq'[promo - 2] : '');
};

Position.prototype.insufficientMaterial = function () {
  var b = this.board, knights = 0, bishops = 0, color = -1, mixed = false, s, t;
  for (s = 0; s < 64; s++) {
    t = b[s] & 7;
    if (!t || t === K) continue;
    if (t === P || t === R || t === Q) return false;
    if (t === N) knights++;
    else { bishops++; var c = ((s & 7) + (s >> 3)) & 1; if (color >= 0 && color !== c) mixed = true; color = c; }
  }
  if (knights + bishops <= 1) return true;
  return knights === 0 && !mixed;
};

Position.prototype.repetitionCount = function () {
  var cur = this.keys[this.sp], c = 1, lim = Math.max(0, this.sp - this.half);
  for (var i = this.sp - 2; i >= lim; i -= 2) if (this.keys[i] === cur) c++;
  return c;
};

/* { over:false } ou { over:true, type:'checkmate'|'stalemate'|'insufficient'|'fifty'|'threefold', winner? } */
Position.prototype.status = function () {
  var moves = this.legalMoves();
  if (moves.length === 0) return this.inCheck() ? { over: true, type: 'checkmate', winner: this.turn ^ 1 } : { over: true, type: 'stalemate' };
  if (this.insufficientMaterial()) return { over: true, type: 'insufficient' };
  if (this.half >= 100) return { over: true, type: 'fifty' };
  if (this.repetitionCount() >= 3) return { over: true, type: 'threefold' };
  return { over: false };
};

Position.prototype.clone = function () { return Position.fromFen(this.toFen()); };

/* usado nos testes para validar a geração de lances */
C.perft = function perft(pos, depth, lists) {
  if (depth === 0) return 1;
  lists = lists || [];
  var list = lists[depth] || (lists[depth] = new Int32Array(256));
  var n = pos.gen(list, false), us = pos.turn, c = 0, i;
  for (i = 0; i < n; i++) {
    pos.make(list[i]);
    if (!pos.isAttacked(pos.king[us], us ^ 1)) c += depth === 1 ? 1 : perft(pos, depth - 1, lists);
    pos.unmake();
  }
  return c;
};

C.Position = Position;
})(typeof self !== 'undefined' ? self : globalThis);
