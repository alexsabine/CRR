/* Two Birds, One Board: core.js (engineer A).
   Rules, search, observables, the agent, the beliefs and the match. No drawing, no DOM, no words for the page.
   One IIFE, one global (BBCore). Also loads in Node with require().
   JOINED by make_core from the tested prototype (engine, search, observables) and the new parts. */
(function (root) {
  'use strict';
/* Chess rules, with no drawing and no search. Plain JavaScript, no libraries.
   Board: 0x88 (square = rank*16 + file, a1 = 0, h8 = 0x77). Piece = type | colour<<3.
   Move = from | to<<7 | promo<<14 | flag<<17 (one 32-bit integer). */
  const C = (function () {
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, WHITE = 0, BLACK = 1;
  const F_NORMAL = 0, F_DOUBLE = 1, F_EP = 2, F_CASTLE_K = 3, F_CASTLE_Q = 4;
  const KN = [-33, -31, -18, -14, 14, 18, 31, 33], KG = [-17, -16, -15, -1, 1, 15, 16, 17], BD = [-17, -15, 15, 17], RD = [-16, -1, 1, 16];
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const LETTER = ' PNBRQK';
  const mFrom = m => m & 127, mTo = m => (m >> 7) & 127, mPromo = m => (m >> 14) & 7, mFlag = m => (m >> 17) & 7;
  const mk = (f, t, p, fl) => f | (t << 7) | (p << 14) | (fl << 17);
  const sqName = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
  const sqFromName = n => (n.charCodeAt(0) - 97) + ((n.charCodeAt(1) - 49) << 4);
  const sq64 = s => (s >> 4) * 8 + (s & 7);            /* 0..63, a1 = 0 */
  const from64 = i => ((i >> 3) << 4) | (i & 7);

  /* Zobrist keys from a fixed seed, so hashes are the same on every machine. Two 32-bit halves. */
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0); }; }
  const zr = mulberry32(20081114);
  const ZP_LO = new Int32Array(16 * 128), ZP_HI = new Int32Array(16 * 128);
  for (let i = 0; i < 16 * 128; i++) { ZP_LO[i] = zr() | 0; ZP_HI[i] = zr() | 0; }
  const ZC_LO = new Int32Array(16), ZC_HI = new Int32Array(16), ZE_LO = new Int32Array(8), ZE_HI = new Int32Array(8);
  for (let i = 0; i < 16; i++) { ZC_LO[i] = zr() | 0; ZC_HI[i] = zr() | 0; }
  for (let i = 0; i < 8; i++) { ZE_LO[i] = zr() | 0; ZE_HI[i] = zr() | 0; }
  const ZS_LO = zr() | 0, ZS_HI = zr() | 0;

  /* castling rights: 1 = white king side, 2 = white queen side, 4 = black king side, 8 = black queen side */
  const CMASK = new Int8Array(128).fill(15);
  CMASK[0x04] = 15 & ~3; CMASK[0x00] = 15 & ~2; CMASK[0x07] = 15 & ~1; CMASK[0x74] = 15 & ~12; CMASK[0x70] = 15 & ~8; CMASK[0x77] = 15 & ~4;
  const MAXST = 4096;

  class Position {
    constructor(fen) {
      this.board = new Int8Array(128); this.king = [0, 0];
      this.stMove = new Int32Array(MAXST); this.stCap = new Int8Array(MAXST); this.stCastle = new Int8Array(MAXST); this.stEp = new Int16Array(MAXST); this.stHalf = new Int16Array(MAXST);
      this.stHLo = new Int32Array(MAXST); this.stHHi = new Int32Array(MAXST); this.stPLo = new Int32Array(MAXST); this.stPHi = new Int32Array(MAXST);
      this.setFen(fen || START);
    }
    setFen(fen) {
      const p = fen.trim().split(/\s+/); this.board.fill(0); let r = 7, f = 0;
      for (const c of p[0]) { if (c === '/') { r--; f = 0; } else if (c >= '1' && c <= '8') f += +c; else { const t = LETTER.indexOf(c.toUpperCase()); if (t < 1 || f > 7 || r < 0) throw new Error('bad FEN: ' + fen); const col = c === c.toUpperCase() ? WHITE : BLACK; this.board[r * 16 + f] = t | col << 3; if (t === K) this.king[col] = r * 16 + f; f++; } }
      this.side = p[1] === 'b' ? BLACK : WHITE; this.castle = 0;
      for (const c of (p[2] || '-')) { const i = 'KQkq'.indexOf(c); if (i >= 0) this.castle |= 1 << i; }
      /* drop castling rights that the placement contradicts */
      const b = this.board; if (b[0x04] !== K) this.castle &= ~3; if (b[0x07] !== R) this.castle &= ~1; if (b[0x00] !== R) this.castle &= ~2;
      if (b[0x74] !== (K | 8)) this.castle &= ~12; if (b[0x77] !== (R | 8)) this.castle &= ~4; if (b[0x70] !== (R | 8)) this.castle &= ~8;
      this.ep = -1;
      if (p[3] && p[3] !== '-') { const e = sqFromName(p[3]), pawnSq = e + (this.side === WHITE ? -16 : 16); if (this._epUsable(pawnSq, this.side)) this.ep = e; }
      this.half = p[4] !== undefined ? +p[4] : 0; this.full = p[5] !== undefined ? +p[5] : 1; this.sp = 0;
      this._rehash(); return this;
    }
    /* an en passant square is kept only if a pawn of the side to move stands beside the pawn that just moved two squares */
    _epUsable(pawnSq, capturer) { const pw = P | capturer << 3, b = this.board; return (!((pawnSq - 1) & 0x88) && b[pawnSq - 1] === pw) || (!((pawnSq + 1) & 0x88) && b[pawnSq + 1] === pw); }
    _rehash() {
      let lo = 0, hi = 0, plo = 0, phi = 0; const b = this.board;
      for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const pc = b[s]; if (pc) { const i = pc * 128 + s; lo ^= ZP_LO[i]; hi ^= ZP_HI[i]; if ((pc & 7) === P) { plo ^= ZP_LO[i]; phi ^= ZP_HI[i]; } } }
      lo ^= ZC_LO[this.castle]; hi ^= ZC_HI[this.castle]; if (this.ep >= 0) { lo ^= ZE_LO[this.ep & 7]; hi ^= ZE_HI[this.ep & 7]; }
      if (this.side) { lo ^= ZS_LO; hi ^= ZS_HI; }
      this.hLo = lo; this.hHi = hi; this.pLo = plo; this.pHi = phi;
    }
    fen() {
      let s = ''; const b = this.board;
      for (let r = 7; r >= 0; r--) { let e = 0; for (let f = 0; f < 8; f++) { const pc = b[r * 16 + f]; if (!pc) e++; else { if (e) { s += e; e = 0; } const ch = LETTER[pc & 7]; s += (pc >> 3) ? ch.toLowerCase() : ch; } } if (e) s += e; if (r) s += '/'; }
      let c = ''; for (let i = 0; i < 4; i++) if (this.castle & (1 << i)) c += 'KQkq'[i];
      return s + (this.side ? ' b ' : ' w ') + (c || '-') + ' ' + (this.ep >= 0 ? sqName(this.ep) : '-') + ' ' + this.half + ' ' + this.full;
    }
    /* is square s attacked by colour `by`? */
    attacked(s, by) {
      const b = this.board, pw = P | by << 3; let t;
      if (by === WHITE) { t = s - 15; if (!(t & 0x88) && b[t] === pw) return true; t = s - 17; if (!(t & 0x88) && b[t] === pw) return true; }
      else { t = s + 15; if (!(t & 0x88) && b[t] === pw) return true; t = s + 17; if (!(t & 0x88) && b[t] === pw) return true; }
      const kn = N | by << 3, kg = K | by << 3, bi = B | by << 3, ro = R | by << 3, qu = Q | by << 3;
      for (let i = 0; i < 8; i++) { t = s + KN[i]; if (!(t & 0x88) && b[t] === kn) return true; t = s + KG[i]; if (!(t & 0x88) && b[t] === kg) return true; }
      for (let i = 0; i < 4; i++) {
        let d = BD[i]; t = s + d; while (!(t & 0x88)) { const pc = b[t]; if (pc) { if (pc === bi || pc === qu) return true; break; } t += d; }
        d = RD[i]; t = s + d; while (!(t & 0x88)) { const pc = b[t]; if (pc) { if (pc === ro || pc === qu) return true; break; } t += d; }
      }
      return false;
    }
    inCheck() { return this.attacked(this.king[this.side], this.side ^ 1); }
    /* pseudo-legal moves into `out` (a plain array); returns the count. capsOnly: captures and promotions. */
    gen(out, capsOnly) {
      const b = this.board, us = this.side, them = us ^ 1; let n = 0;
      const fwd = us === WHITE ? 16 : -16, startRank = us === WHITE ? 1 : 6, promoRank = us === WHITE ? 7 : 0;
      for (let s = 0; s < 128; s++) {
        if (s & 0x88) { s += 7; continue; }
        const pc = b[s]; if (!pc || (pc >> 3) !== us) continue; const t = pc & 7;
        if (t === P) {
          let to = s + fwd;
          if (!(to & 0x88) && !b[to]) {
            if ((to >> 4) === promoRank) { out[n++] = mk(s, to, Q, 0); out[n++] = mk(s, to, N, 0); out[n++] = mk(s, to, R, 0); out[n++] = mk(s, to, B, 0); }
            else if (!capsOnly) { out[n++] = mk(s, to, 0, 0); if ((s >> 4) === startRank && !b[to + fwd]) out[n++] = mk(s, to + fwd, 0, F_DOUBLE); }
          }
          for (let d = -1; d <= 1; d += 2) {
            to = s + fwd + d; if (to & 0x88) continue; const c = b[to];
            if (c && (c >> 3) === them) { if ((to >> 4) === promoRank) { out[n++] = mk(s, to, Q, 0); out[n++] = mk(s, to, N, 0); out[n++] = mk(s, to, R, 0); out[n++] = mk(s, to, B, 0); } else out[n++] = mk(s, to, 0, 0); }
            else if (to === this.ep) out[n++] = mk(s, to, 0, F_EP);
          }
        } else if (t === N || t === K) {
          const D = t === N ? KN : KG;
          for (let i = 0; i < 8; i++) { const to = s + D[i]; if (to & 0x88) continue; const c = b[to]; if (!c) { if (!capsOnly) out[n++] = mk(s, to, 0, 0); } else if ((c >> 3) === them) out[n++] = mk(s, to, 0, 0); }
          if (t === K && !capsOnly) {
            const home = us === WHITE ? 0x04 : 0x74;
            if (s === home) {
              const ks = us === WHITE ? 1 : 4, qs = us === WHITE ? 2 : 8;
              if ((this.castle & ks) && !b[home + 1] && !b[home + 2] && !this.attacked(home, them) && !this.attacked(home + 1, them)) out[n++] = mk(home, home + 2, 0, F_CASTLE_K);
              if ((this.castle & qs) && !b[home - 1] && !b[home - 2] && !b[home - 3] && !this.attacked(home, them) && !this.attacked(home - 1, them)) out[n++] = mk(home, home - 2, 0, F_CASTLE_Q);
            }
          }
        } else {
          const lo = t === R ? 4 : 0, hi = t === B ? 4 : 8;       /* KG-like order: bishops then rooks */
          for (let i = lo; i < hi; i++) {
            const d = i < 4 ? BD[i] : RD[i - 4]; let to = s + d;
            while (!(to & 0x88)) { const c = b[to]; if (!c) { if (!capsOnly) out[n++] = mk(s, to, 0, 0); } else { if ((c >> 3) === them) out[n++] = mk(s, to, 0, 0); break; } to += d; }
          }
        }
      }
      return n;
    }
    make(m) {
      const b = this.board, us = this.side, them = us ^ 1, from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flag = (m >> 17) & 7, i = this.sp++;
      const pc = b[from]; let cap = b[to];
      this.stMove[i] = m; this.stCastle[i] = this.castle; this.stEp[i] = this.ep; this.stHalf[i] = this.half;
      this.stHLo[i] = this.hLo; this.stHHi[i] = this.hHi; this.stPLo[i] = this.pLo; this.stPHi[i] = this.pHi;
      let lo = this.hLo, hi = this.hHi; this.half++;
      if (this.ep >= 0) { lo ^= ZE_LO[this.ep & 7]; hi ^= ZE_HI[this.ep & 7]; this.ep = -1; }
      if (flag === F_EP) { const cs = to + (us === WHITE ? -16 : 16); cap = b[cs]; b[cs] = 0; const k = cap * 128 + cs; lo ^= ZP_LO[k]; hi ^= ZP_HI[k]; this.pLo ^= ZP_LO[k]; this.pHi ^= ZP_HI[k]; this.half = 0; }
      else if (cap) { const k = cap * 128 + to; lo ^= ZP_LO[k]; hi ^= ZP_HI[k]; if ((cap & 7) === P) { this.pLo ^= ZP_LO[k]; this.pHi ^= ZP_HI[k]; } this.half = 0; }
      this.stCap[i] = cap;
      const np = promo ? (promo | us << 3) : pc, kf = pc * 128 + from, kt = np * 128 + to;
      b[from] = 0; b[to] = np; lo ^= ZP_LO[kf] ^ ZP_LO[kt]; hi ^= ZP_HI[kf] ^ ZP_HI[kt];
      const t = pc & 7;
      if (t === P) {
        this.half = 0; this.pLo ^= ZP_LO[kf]; this.pHi ^= ZP_HI[kf]; if (!promo) { this.pLo ^= ZP_LO[kt]; this.pHi ^= ZP_HI[kt]; }
        if (flag === F_DOUBLE && this._epUsable(to, them)) { this.ep = (from + to) >> 1; lo ^= ZE_LO[to & 7]; hi ^= ZE_HI[to & 7]; }
      } else if (t === K) {
        this.king[us] = to;
        if (flag === F_CASTLE_K) { const rk = R | us << 3, a = rk * 128 + to + 1, c = rk * 128 + to - 1; b[to + 1] = 0; b[to - 1] = rk; lo ^= ZP_LO[a] ^ ZP_LO[c]; hi ^= ZP_HI[a] ^ ZP_HI[c]; }
        else if (flag === F_CASTLE_Q) { const rk = R | us << 3, a = rk * 128 + to - 2, c = rk * 128 + to + 1; b[to - 2] = 0; b[to + 1] = rk; lo ^= ZP_LO[a] ^ ZP_LO[c]; hi ^= ZP_HI[a] ^ ZP_HI[c]; }
      }
      const nc = this.castle & CMASK[from] & CMASK[to];
      if (nc !== this.castle) { lo ^= ZC_LO[this.castle] ^ ZC_LO[nc]; hi ^= ZC_HI[this.castle] ^ ZC_HI[nc]; this.castle = nc; }
      this.side = them; lo ^= ZS_LO; hi ^= ZS_HI; if (them === WHITE) this.full++;
      this.hLo = lo; this.hHi = hi;
    }
    unmake() {
      const b = this.board, i = --this.sp, m = this.stMove[i], from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flag = (m >> 17) & 7;
      const us = this.side ^ 1; if (this.side === WHITE) this.full--; this.side = us;
      const cap = this.stCap[i]; let pc = b[to]; if (promo) pc = P | us << 3;
      b[from] = pc; b[to] = 0;
      if (flag === F_EP) b[to + (us === WHITE ? -16 : 16)] = cap; else if (cap) b[to] = cap;
      if ((pc & 7) === K) { this.king[us] = from; if (flag === F_CASTLE_K) { b[to + 1] = b[to - 1]; b[to - 1] = 0; } else if (flag === F_CASTLE_Q) { b[to - 2] = b[to + 1]; b[to + 1] = 0; } }
      this.castle = this.stCastle[i]; this.ep = this.stEp[i]; this.half = this.stHalf[i];
      this.hLo = this.stHLo[i]; this.hHi = this.stHHi[i]; this.pLo = this.stPLo[i]; this.pHi = this.stPHi[i];
    }
    /* a "pass": used only by the search (null-move pruning), never part of a game */
    makeNull() { const i = this.sp++; this.stMove[i] = 0; this.stCastle[i] = this.castle; this.stEp[i] = this.ep; this.stHalf[i] = this.half; this.stHLo[i] = this.hLo; this.stHHi[i] = this.hHi; this.stPLo[i] = this.pLo; this.stPHi[i] = this.pHi;
      if (this.ep >= 0) { this.hLo ^= ZE_LO[this.ep & 7]; this.hHi ^= ZE_HI[this.ep & 7]; this.ep = -1; } this.half++; this.side ^= 1; this.hLo ^= ZS_LO; this.hHi ^= ZS_HI; }
    unmakeNull() { const i = --this.sp; this.side ^= 1; this.castle = this.stCastle[i]; this.ep = this.stEp[i]; this.half = this.stHalf[i]; this.hLo = this.stHLo[i]; this.hHi = this.stHHi[i]; }
    legalMoves() { const tmp = [], out = [], n = this.gen(tmp, false), us = this.side; for (let i = 0; i < n; i++) { this.make(tmp[i]); if (!this.attacked(this.king[us], us ^ 1)) out.push(tmp[i]); this.unmake(); } return out; }
    isLegal(m) { return this.legalMoves().indexOf(m) >= 0; }
    /* how many times the present position has stood on the board, counting now (so 1 = first time).
       Same position = same placement, side to move, castling rights and usable en passant square. */
    repetitions() { let n = 1; const lim = Math.max(0, this.sp - this.half); for (let i = this.sp - 2; i >= lim; i -= 2) if (this.stHLo[i] === this.hLo && this.stHHi[i] === this.hHi) n++; return n; }
    insufficientMaterial() {
      const b = this.board; let minors = 0, bishopsLight = 0, bishopsDark = 0, knights = 0;
      for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const t = b[s] & 7; if (!t || t === K) continue; if (t === P || t === R || t === Q) return false; minors++; if (t === N) knights++; else if (((s >> 4) + (s & 7)) & 1) bishopsLight++; else bishopsDark++; }
      if (minors <= 1) return true;                                   /* K v K, K+N v K, K+B v K */
      if (knights === 0 && (bishopsLight === 0 || bishopsDark === 0)) return true;   /* only bishops, all on one colour */
      return false;
    }
    /* { over, result: '1-0' | '0-1' | '1/2-1/2' | '*', reason } */
    status() {
      const legal = this.legalMoves();
      if (!legal.length) return this.inCheck() ? { over: true, result: this.side === WHITE ? '0-1' : '1-0', reason: 'checkmate' } : { over: true, result: '1/2-1/2', reason: 'stalemate' };
      if (this.insufficientMaterial()) return { over: true, result: '1/2-1/2', reason: 'insufficient material' };
      if (this.half >= 100) return { over: true, result: '1/2-1/2', reason: 'fifty-move rule' };
      if (this.repetitions() >= 3) return { over: true, result: '1/2-1/2', reason: 'threefold repetition' };
      return { over: false, result: '*', reason: '' };
    }
    san(m) {
      const b = this.board, from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flag = (m >> 17) & 7, pc = b[from], t = pc & 7; let s;
      if (flag === F_CASTLE_K) s = 'O-O'; else if (flag === F_CASTLE_Q) s = 'O-O-O';
      else {
        const cap = b[to] !== 0 || flag === F_EP;
        if (t === P) s = (cap ? 'abcdefgh'[from & 7] + 'x' : '') + sqName(to) + (promo ? '=' + LETTER[promo] : '');
        else {
          let sameFile = false, sameRank = false, other = false;
          for (const o of this.legalMoves()) { const of = o & 127; if (of !== from && ((o >> 7) & 127) === to && b[of] === pc) { other = true; if ((of & 7) === (from & 7)) sameFile = true; if ((of >> 4) === (from >> 4)) sameRank = true; } }
          let dis = ''; if (other) dis = !sameFile ? 'abcdefgh'[from & 7] : !sameRank ? String((from >> 4) + 1) : sqName(from);
          s = LETTER[t] + dis + (cap ? 'x' : '') + sqName(to);
        }
      }
      this.make(m); if (this.inCheck()) s += this.legalMoves().length ? '+' : '#'; this.unmake(); return s;
    }
    /* a legal move from SAN ("Nf3", "exd5", "O-O", "e8=Q+") or from long form ("e2e4", "e7e8q"); 0 if none */
    parseMove(str) {
      const legal = this.legalMoves(), clean = str.replace(/[+#!?]/g, '').replace(/0/g, 'O');
      for (const m of legal) if (this.san(m).replace(/[+#]/g, '') === clean) return m;
      const u = str.toLowerCase(); for (const m of legal) if (uci(m) === u) return m;
      return 0;
    }
    /* everything a renderer or the record needs to know about a legal move, taken BEFORE it is made */
    describe(m) {
      const b = this.board, from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flag = (m >> 17) & 7, pc = b[from];
      const cap = flag === F_EP ? (P | (this.side ^ 1) << 3) : b[to], capSq = flag === F_EP ? to + (this.side === WHITE ? -16 : 16) : (cap ? to : -1);
      const before = this.castle; this.make(m); const after = this.castle; this.unmake();
      return { move: m, uci: uci(m), san: this.san(m), from: sq64(from), to: sq64(to), fromName: sqName(from), toName: sqName(to), colour: this.side, piece: pc & 7, captured: cap & 7, capturedAt: capSq < 0 ? -1 : sq64(capSq), promo, flag,
        rookFrom: flag === F_CASTLE_K ? sq64(to + 1) : flag === F_CASTLE_Q ? sq64(to - 2) : -1, rookTo: flag === F_CASTLE_K ? sq64(to - 1) : flag === F_CASTLE_Q ? sq64(to + 1) : -1, castleBefore: before, castleAfter: after };
    }
    key() { return (this.hHi >>> 0).toString(16).padStart(8, '0') + (this.hLo >>> 0).toString(16).padStart(8, '0'); }
    pawnKey() { return (this.pHi >>> 0).toString(16).padStart(8, '0') + (this.pLo >>> 0).toString(16).padStart(8, '0'); }
    /* counts of each piece: "KQRRBBNNPPPPPPPPvKQRRBBNNPPPPPPPP" */
    materialSignature() { const c = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]], b = this.board; for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } if (b[s]) c[b[s] >> 3][b[s] & 7]++; } const f = x => 'K' + 'Q'.repeat(x[Q]) + 'R'.repeat(x[R]) + 'B'.repeat(x[B]) + 'N'.repeat(x[N]) + 'P'.repeat(x[P]); return f(c[0]) + 'v' + f(c[1]); }
    /* phase weight still on the board: N,B = 1, R = 2, Q = 4; 24 at the start, 0 with only kings and pawns (the tapered-eval convention) */
    phase24() { let ph = 0; const b = this.board, W = [0, 0, 1, 1, 2, 4, 0]; for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } ph += W[b[s] & 7]; } return Math.min(24, ph); }
    pieceAt(i64) { const pc = this.board[from64(i64)]; return pc ? { type: pc & 7, colour: pc >> 3 } : null; }
    clone() { const p = new Position(this.fen()); return p; }            /* same position, history forgotten */
    /* same position AND the same history (needed for repetition counts); a search works on a copy so the game's own position is never touched */
    copy() { const p = new Position(this.fen()), n = this.sp; p.sp = n; p.stMove.set(this.stMove.subarray(0, n)); p.stCap.set(this.stCap.subarray(0, n)); p.stCastle.set(this.stCastle.subarray(0, n)); p.stEp.set(this.stEp.subarray(0, n)); p.stHalf.set(this.stHalf.subarray(0, n));
      p.stHLo.set(this.stHLo.subarray(0, n)); p.stHHi.set(this.stHHi.subarray(0, n)); p.stPLo.set(this.stPLo.subarray(0, n)); p.stPHi.set(this.stPHi.subarray(0, n)); return p; }
    perft(d) { if (d === 0) return 1; const mv = [], n = this.gen(mv, false), us = this.side; let c = 0; for (let i = 0; i < n; i++) { this.make(mv[i]); if (!this.attacked(this.king[us], us ^ 1)) c += d === 1 ? 1 : this.perft(d - 1); this.unmake(); } return c; }
  }
  function uci(m) { return sqName(m & 127) + sqName((m >> 7) & 127) + (mPromo(m) ? ' pnbrqk'[mPromo(m)] : ''); }

  const api = { Position, START, P, N, B, R, Q, K, WHITE, BLACK, F_NORMAL, F_DOUBLE, F_EP, F_CASTLE_K, F_CASTLE_Q, mFrom, mTo, mPromo, mFlag, sqName, sqFromName, sq64, from64, uci, mulberry32, LETTER };
  return api;
  })();
/* A small, honest search. Iterative deepening, alpha-beta, quiescence, a hand-made evaluation.
   It is written as an explicit stack machine so that step(n) can stop after about n nodes and carry on next frame.
   Everything it "thinks" is kept as data: every root move's score at every depth, the lines it dropped and the reply that dropped them. */
  const S = (function () {
  const { P, N, B, R, Q, K, WHITE, BLACK } = C;
  const INF = 32000, MATE = 30000, MATE_BOUND = 29000, MAXPLY = 64;
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  /* Piece-square tables: Tomasz Michniewski's "Simplified Evaluation Function" (chessprogramming.org). Written from White's side, rank 8 first. */
  const PST_TXT = {
    1: '0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0',
    2: '-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50',
    3: '-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20',
    4: '0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0',
    5: '-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20',
    6: '-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20',
    7: '-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50'
  };
  /* PST[colour][type 1..7][0x88 square]; type 7 = king in the endgame */
  const PST = [[], []];
  for (let t = 1; t <= 7; t++) { const a = PST_TXT[t].split(',').map(Number); if (a.length !== 64) throw new Error('PST ' + t); const w = new Int16Array(128), b = new Int16Array(128); for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { w[r * 16 + f] = a[(7 - r) * 8 + f]; b[r * 16 + f] = a[r * 8 + f]; } PST[0][t] = w; PST[1][t] = b; }
  const PASSED = [0, 5, 10, 20, 35, 60, 100, 0];     /* bonus by how far the passed pawn has come (settings of this model) */
  const DOUBLED = 12, ISOLATED = 12, SHIELD = 10, OPEN_NEAR_KING = 15, BISHOP_PAIR = 30, MOB = [0, 0, 4, 4, 2, 1, 0];
  const KN = [-33, -31, -18, -14, 14, 18, 31, 33], BD = [-17, -15, 15, 17], RD = [-16, -1, 1, 16];
  const STYLE = { material: 1, pst: 1, pawns: 1, king: 1, mobility: 1, shelter: 1 };
  const cnt = [new Int8Array(8), new Int8Array(8)], lowest = new Int8Array(8), highest = new Int8Array(8);

  /* The evaluation, in hundredths of a pawn, from White's side, as its five parts. This is the player's "model of what is good". */
  function evalParts(pos, out, sw) {
    const b = pos.board; let mat = 0, pst = 0, pawns = 0, king = 0, mob = 0, ph = 0;
    cnt[0].fill(0); cnt[1].fill(0); lowest.fill(8); highest.fill(-1); let wb = 0, bb = 0;
    for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const pc = b[s]; if ((pc & 7) === P) { const f = s & 7, r = s >> 4; if (pc >> 3) { cnt[1][f]++; if (r > highest[f]) highest[f] = r; } else { cnt[0][f]++; if (r < lowest[f]) lowest[f] = r; } } }
    /* lowest[f] = lowest rank of a WHITE pawn on file f (8 if none); highest[f] = highest rank of a BLACK pawn (-1 if none) */
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const pc = b[s]; if (!pc) continue; const t = pc & 7, col = pc >> 3, sg = col ? -1 : 1, f = s & 7, r = s >> 4;
      mat += sg * VAL[t];
      if (t !== K) pst += sg * PST[col][t][s];
      if (t === P) {
        const mine = cnt[col], l = f > 0 ? mine[f - 1] : 0, rr = f < 7 ? mine[f + 1] : 0; let v = 0;
        if (!l && !rr) v -= ISOLATED;
        if (mine[f] > 1) v -= DOUBLED / 2 * (mine[f] - 1) / 1;         /* each pawn of a doubled pair carries half */
        let passed = true;
        if (col === WHITE) { for (let g = Math.max(0, f - 1); g <= Math.min(7, f + 1); g++) if (highest[g] > r) passed = false; if (passed) v += PASSED[r]; }
        else { for (let g = Math.max(0, f - 1); g <= Math.min(7, f + 1); g++) if (lowest[g] < r) passed = false; if (passed) v += PASSED[7 - r]; }
        pawns += sg * v;
      } else if (t === N) { ph += 1; let m = 0; for (let i = 0; i < 8; i++) { const to = s + KN[i]; if (!(to & 0x88) && (!b[to] || (b[to] >> 3) !== col)) m++; } mob += sg * m * MOB[N]; }
      else if (t !== K) {
        ph += t === Q ? 4 : t === R ? 2 : 1; if (t === B) { if (col) bb++; else wb++; }
        let m = 0; const lo = t === R ? 4 : 0, hi = t === B ? 4 : 8;
        for (let i = lo; i < hi; i++) { const d = i < 4 ? BD[i] : RD[i - 4]; let to = s + d; while (!(to & 0x88)) { const c = b[to]; if (!c) m++; else { if ((c >> 3) !== col) m++; break; } to += d; } }
        mob += sg * m * MOB[t];
      }
    }
    if (wb >= 2) mat += BISHOP_PAIR; if (bb >= 2) mat -= BISHOP_PAIR;
    if (ph > 24) ph = 24;
    /* kings: place (tapered between two tables) and shelter (counted only in proportion to the pieces still on) */
    let kmg = 0, keg = 0, shelter = 0;
    for (let col = 0; col < 2; col++) {
      const ks = pos.king[col], sg = col ? -1 : 1, f = ks & 7, r = ks >> 4, fw = col ? -16 : 16, pw = P | col << 3; let v = 0;
      kmg += sg * PST[col][6][ks]; keg += sg * PST[col][7][ks];
      for (let g = Math.max(0, f - 1); g <= Math.min(7, f + 1); g++) { const a = ks - f + g + fw, c = a + fw; if ((!(a & 0x88) && b[a] === pw) || (!(c & 0x88) && b[c] === pw)) v += SHIELD; if (!cnt[col][g]) v -= OPEN_NEAR_KING; }
      shelter += sg * v;
    }
    king = Math.round((kmg * ph + keg * (24 - ph)) / 24 + (sw === undefined ? 1 : sw) * shelter * ph / 24);
    out.material = mat; out.pst = pst; out.pawns = pawns; out.king = king; out.mobility = mob; out.phase = ph; return out;
  }
  const _parts = {};
  /* from the side to move, as one number */
  function evaluate(pos, w) { evalParts(pos, _parts, w.shelter); const v = w.material * _parts.material + w.pst * _parts.pst + w.pawns * _parts.pawns + w.king * _parts.king + w.mobility * _parts.mobility; return (pos.side ? -v : v) | 0; }

  const S_ENTER = 0, S_NULL_RET = 1, S_GEN = 2, S_NEXT = 3, S_RET = 4;
  const TT_EXACT = 1, TT_LOWER = 2, TT_UPPER = 3;
  function makeTT(bits) { const n = 1 << bits; return { mask: n - 1, lo: new Int32Array(n), hi: new Int32Array(n), move: new Int32Array(n), score: new Int16Array(n), depth: new Int8Array(n), flag: new Int8Array(n) }; }
  function clearTT(tt) { tt.lo.fill(0); tt.hi.fill(0); tt.move.fill(0); tt.flag.fill(0); tt.depth.fill(0); tt.score.fill(0); }

  class Search {
    /* opt: maxDepth, maxNodes, margin (cp below the best at which a root line is dropped; Infinity = score every move exactly),
            style (evaluation weights), nullMove, useTT, qDepth, ttBits, tt */
    constructor(position, opt) {
      const o = this.opt = Object.assign({ maxDepth: 4, maxNodes: Infinity, margin: 300, style: STYLE, nullMove: true, useTT: true, qDepth: 8, ttBits: 16, tt: null }, opt || {});
      this.w = Object.assign({}, STYLE, o.style || {});
      this.pos = position.copy(); this.root = this.pos.sp;
      if (o.useTT) { this.tt = o.tt || makeTT(o.ttBits); if (o.tt) clearTT(this.tt); }
      this.nodes = 0; this.qnodes = 0; this.depth = 0; this.completed = 0; this.done = false; this.sp = 0; this.ret = 0; this.selDepth = 0;
      const n = MAXPLY + 4;
      this.fDepth = new Int16Array(n); this.fAlpha = new Int32Array(n); this.fBeta = new Int32Array(n); this.fAlpha0 = new Int32Array(n); this.fBest = new Int32Array(n); this.fBestMove = new Int32Array(n);
      this.fStage = new Int8Array(n); this.fCheck = new Int8Array(n); this.fNullOk = new Int8Array(n); this.fCount = new Int16Array(n); this.fLegal = new Int16Array(n); this.fCur = new Int32Array(n); this.fTT = new Int32Array(n);
      this.fMoves = []; this.fScores = []; this.pv = []; this.pvLen = new Int16Array(n);
      for (let i = 0; i < n; i++) { this.fMoves.push([]); this.fScores.push([]); this.pv.push(new Int32Array(n)); }
      this.killers = new Int32Array(n * 2); this.hist = new Int32Array(16 * 128);
      this.qMoves = []; for (let i = 0; i < 40; i++) this.qMoves.push([]);
      const legal = this.pos.legalMoves();
      this.rootMoves = legal.map((m, i) => ({ move: m, uci: C.uci(m), san: this.pos.san(m), to: C.sq64(C.mTo(m)), from: C.sq64(C.mFrom(m)), score: 0, exact: false, pv: [], line: [], refutation: 0, nodes: 0, depth: 0 }));
      /* first ordering: captures first, by a one-move look */
      this.byDepth = [null]; this.log = []; this.bestChanges = 0; this.rootIdx = 0; this.rootBest = -INF; this.rootAlpha = -INF; this._nodesAtMove = 0; this.dropped = 0; this.considered = 0;
      if (!legal.length) this.done = true; else this._startIteration();
    }
    _startIteration() { this.depth++; this.rootIdx = 0; this.rootBest = -INF; this.iterDropped = 0; }
    /* run for about `budget` more nodes; true when finished */
    step(budget) {
      const stopAt = this.nodes + (budget || 1e9), o = this.opt;
      while (!this.done && this.nodes < stopAt) { this._advance(); if (this.nodes >= o.maxNodes && this.completed >= 1) this.done = true; }
      return this.done;
    }
    run() { while (!this.done) this.step(1e9); return this; }
    _push(depth, alpha, beta, nullOk) { const s = ++this.sp; this.fDepth[s] = depth; this.fAlpha[s] = alpha; this.fBeta[s] = beta; this.fStage[s] = S_ENTER; this.fNullOk[s] = nullOk; if (s > this.selDepth) this.selDepth = s; }
    _advance() {
      const pos = this.pos;
      if (this.sp === 0) {
        if (this.rootIdx >= this.rootMoves.length) return this._endIteration();
        const rm = this.rootMoves[this.rootIdx]; pos.make(rm.move); this._nodesAtMove = this.nodes;
        this.rootAlpha = (this.rootBest === -INF || this.opt.margin === Infinity) ? -INF : Math.max(-INF, this.rootBest - this.opt.margin);
        this._push(this.depth - 1, -INF, -this.rootAlpha, 1); return;
      }
      const s0 = this.sp; this._frame(s0); if (s0 === 1 && this.sp === 0) this._rootReturn();
    }
    _frame(s) {
      const pos = this.pos;
      switch (this.fStage[s]) {
        case S_ENTER: {
          this.pvLen[s] = 0; this.fBestMove[s] = 0; const alpha = this.fAlpha[s], beta = this.fBeta[s];
          if (pos.half >= 100 || pos.repetitions() >= 2 || pos.insufficientMaterial()) { this.nodes++; this.ret = 0; this.sp--; return; }
          const chk = pos.inCheck() ? 1 : 0; this.fCheck[s] = chk; let depth = this.fDepth[s] + chk; this.fDepth[s] = depth;
          if (s >= MAXPLY) { this.nodes++; this.ret = evaluate(pos, this.w); this.sp--; return; }
          if (depth <= 0) { this.ret = this._quiesce(alpha, beta, s, this.opt.qDepth); this.sp--; return; }
          this.nodes++; this.fTT[s] = 0;
          if (this.tt) {
            const tt = this.tt, i = pos.hLo & tt.mask;
            if (tt.flag[i] && tt.lo[i] === pos.hLo && tt.hi[i] === pos.hHi) {
              this.fTT[s] = tt.move[i];
              if (s > 1 && tt.depth[i] >= depth) {
                let v = tt.score[i]; if (v > MATE_BOUND) v -= s; else if (v < -MATE_BOUND) v += s; const fl = tt.flag[i];
                if (fl === TT_EXACT || (fl === TT_LOWER && v >= beta) || (fl === TT_UPPER && v <= alpha)) { if (tt.move[i]) { this.pv[s][0] = tt.move[i]; this.pvLen[s] = 1; } this.fBestMove[s] = tt.move[i]; this.ret = v; this.sp--; return; }
              }
            }
          }
          this.fAlpha0[s] = alpha; this.fBest[s] = -INF; this.fBestMove[s] = 0;
          if (this.opt.nullMove && !chk && depth >= 3 && this.fNullOk[s] && beta < MATE_BOUND && beta > -MATE_BOUND && this._hasPieces(pos.side)) { pos.makeNull(); this.fStage[s] = S_NULL_RET; this._push(depth - 3, -beta, -beta + 1, 0); return; }
          this.fStage[s] = S_GEN; return;
        }
        case S_NULL_RET: { pos.unmakeNull(); if (-this.ret >= this.fBeta[s]) { this.ret = this.fBeta[s]; this.pvLen[s] = 0; this.sp--; return; } this.fStage[s] = S_GEN; return; }
        case S_GEN: {
          const mv = this.fMoves[s], sc = this.fScores[s], n = pos.gen(mv, false), b = pos.board, ttm = this.fTT[s], k1 = this.killers[s * 2], k2 = this.killers[s * 2 + 1];
          for (let i = 0; i < n; i++) { const m = mv[i], to = (m >> 7) & 127, cap = b[to], pr = (m >> 14) & 7; let v;
            if (m === ttm) v = 1 << 30; else if (cap || ((m >> 17) & 7) === 2) v = 1e6 + 16 * VAL[(cap & 7) || P] - VAL[b[m & 127] & 7]; else if (pr) v = 9e5 + pr; else if (m === k1) v = 8e5; else if (m === k2) v = 7e5; else v = this.hist[b[m & 127] * 128 + to]; sc[i] = v; }
          this.fCount[s] = n; this.fLegal[s] = 0; this.fStage[s] = S_NEXT; return;
        }
        case S_NEXT: {
          const mv = this.fMoves[s], sc = this.fScores[s], us = pos.side; let n = this.fCount[s];
          while (n > 0) {
            let bi = 0, bv = sc[0]; for (let i = 1; i < n; i++) if (sc[i] > bv) { bv = sc[i]; bi = i; }
            const m = mv[bi]; n--; mv[bi] = mv[n]; sc[bi] = sc[n];
            pos.make(m); if (pos.attacked(pos.king[us], us ^ 1)) { pos.unmake(); continue; }
            this.fCount[s] = n; this.fLegal[s]++; this.fCur[s] = m; this.fStage[s] = S_RET; this._push(this.fDepth[s] - 1, -this.fBeta[s], -this.fAlpha[s], 1); return;
          }
          this.fCount[s] = 0;
          let best = this.fBest[s]; if (!this.fLegal[s]) best = this.fCheck[s] ? -MATE + s : 0;
          this._store(s, best, best <= this.fAlpha0[s] && this.fLegal[s] ? TT_UPPER : TT_EXACT); this.ret = best; this.sp--; return;
        }
        case S_RET: {
          const score = -this.ret, m = this.fCur[s]; pos.unmake();
          if (score > this.fBest[s]) { this.fBest[s] = score; this.fBestMove[s] = m;
            if (score > this.fAlpha[s]) { this.fAlpha[s] = score; const pv = this.pv[s], ch = this.pv[s + 1], l = this.pvLen[s + 1]; pv[0] = m; for (let i = 0; i < l; i++) pv[i + 1] = ch[i]; this.pvLen[s] = l + 1; } }
          if (this.fAlpha[s] >= this.fBeta[s]) {
            const b = pos.board, to = (m >> 7) & 127;
            if (!b[to] && ((m >> 17) & 7) !== 2 && !((m >> 14) & 7)) { if (this.killers[s * 2] !== m) { this.killers[s * 2 + 1] = this.killers[s * 2]; this.killers[s * 2] = m; } const d = this.fDepth[s], hi = b[m & 127] * 128 + to; if (this.hist[hi] < 600000) this.hist[hi] += d * d; }
            this._store(s, this.fBest[s], TT_LOWER); this.ret = this.fBest[s]; this.sp--; return;
          }
          this.fStage[s] = S_NEXT; return;
        }
      }
    }
    _hasPieces(side) { const b = this.pos.board; for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const pc = b[s]; if (pc && (pc >> 3) === side) { const t = pc & 7; if (t !== P && t !== K) return true; } } return false; }
    _store(s, score, flag) { if (!this.tt) return; const tt = this.tt, pos = this.pos, i = pos.hLo & tt.mask; let v = score; if (v > MATE_BOUND) v += s; else if (v < -MATE_BOUND) v -= s; tt.lo[i] = pos.hLo; tt.hi[i] = pos.hHi; tt.move[i] = this.fBestMove[s]; tt.score[i] = v; tt.depth[i] = Math.min(127, this.fDepth[s]); tt.flag[i] = flag; }
    _quiesce(alpha, beta, ply, qd) {
      const pos = this.pos; this.nodes++; this.qnodes++; if (ply > this.selDepth) this.selDepth = ply;
      const stand = evaluate(pos, this.w); if (qd <= 0 || ply >= MAXPLY + 30) return stand; if (stand >= beta) return stand; if (stand > alpha) alpha = stand;
      const mv = this.qMoves[Math.min(39, this.opt.qDepth - qd)], n = pos.gen(mv, true), b = pos.board, us = pos.side; let best = stand;
      const sc = []; for (let i = 0; i < n; i++) { const m = mv[i], cap = b[(m >> 7) & 127]; sc[i] = 16 * VAL[(cap & 7) || P] - VAL[b[m & 127] & 7] + (((m >> 14) & 7) ? 800 : 0); }
      let k = n;
      while (k > 0) {
        let bi = 0, bv = sc[0]; for (let i = 1; i < k; i++) if (sc[i] > bv) { bv = sc[i]; bi = i; }
        const m = mv[bi]; k--; mv[bi] = mv[k]; sc[bi] = sc[k];
        pos.make(m); if (pos.attacked(pos.king[us], us ^ 1)) { pos.unmake(); continue; }
        const v = -this._quiesce(-beta, -alpha, ply + 1, qd - 1); pos.unmake();
        if (v > best) { best = v; if (v > alpha) { alpha = v; if (v >= beta) break; } }
      }
      return best;
    }
    /* a root move's subtree has just returned */
    _rootReturn() {
      const rm = this.rootMoves[this.rootIdx], score = -this.ret; this.pos.unmake();
      rm.score = score; rm.exact = score > this.rootAlpha; rm.depth = this.depth; rm.nodes = this.nodes - this._nodesAtMove; this.considered++;
      const ch = this.pv[1], l = this.pvLen[1];
      rm.line = [rm.move]; for (let i = 0; i < l; i++) rm.line.push(ch[i]);
      if (rm.exact) { rm.pv = [rm.move]; for (let i = 0; i < l; i++) rm.pv.push(ch[i]); rm.refutation = 0; } else { rm.pv = [rm.move]; rm.refutation = this.fBestMove[1] || (l ? ch[0] : 0); if (rm.refutation) rm.pv.push(rm.refutation); this.dropped++; this.iterDropped++; }
      const wasBest = score > this.rootBest; if (wasBest) this.rootBest = score;
      if (this.log.length < 4000) this.log.push({ type: rm.exact ? (wasBest ? 'best' : 'kept') : 'dropped', depth: this.depth, move: rm.move, san: rm.san, score, exact: rm.exact, pv: rm.pv.slice(), refutation: rm.refutation, nodes: this.nodes });
      this.rootIdx++;
    }
    _endIteration() {
      const prevBest = this.byDepth[this.completed] ? this.byDepth[this.completed][0].move : 0;
      this.rootMoves.sort((a, b) => (b.score - a.score) || (b.exact - a.exact));
      this.completed = this.depth; this.byDepth[this.depth] = this.rootMoves.map(r => ({ move: r.move, score: r.score, exact: r.exact, pv: r.pv.slice(), refutation: r.refutation, line: r.line.slice() }));
      const best = this.rootMoves[0]; if (prevBest && prevBest !== best.move) this.bestChanges++;
      if (this.log.length < 4000) this.log.push({ type: 'depth', depth: this.depth, move: best.move, san: best.san, score: best.score, exact: true, pv: best.pv.slice(), refutation: 0, nodes: this.nodes, dropped: this.iterDropped });
      if (this.depth >= this.opt.maxDepth || this.nodes >= this.opt.maxNodes || this.rootMoves.length === 1 || Math.abs(best.score) > MATE_BOUND && this.depth >= MATE - Math.abs(best.score)) { this.done = true; return; }
      this._startIteration();
    }
    /* scores of every root move at a finished depth (default: the deepest finished) */
    scores(depth) { return this.byDepth[Math.min(depth || this.completed, this.completed)] || []; }
    best(depth) { const s = this.scores(depth); return s.length ? s[0] : null; }
    /* a plain-data picture of the thinking so far, safe to read between steps */
    info() {
      const done = this.scores(), pos0 = this.pos; /* note: this.pos is mid-tree between steps; SAN of lines is made from a fresh copy */
      return { done: this.done, depth: this.completed, searching: this.done ? this.completed : this.depth, rootIndex: this.rootIdx, rootCount: this.rootMoves.length, nodes: this.nodes, qnodes: this.qnodes, selDepth: this.selDepth,
        bestChanges: this.bestChanges, considered: this.considered, dropped: this.dropped, best: done.length ? done[0] : null, lines: done, log: this.log };
    }
  }
  function entropy(pol) { let h = 0; for (const r of pol) if (r.p > 0) h -= r.p * Math.log(r.p); return h; }                 /* nats */
  /* a line of moves as SAN, from a position */
  function lineSan(position, moves) { const p = position.copy(), out = []; for (const m of moves) { if (!m || !p.isLegal(m)) break; out.push(p.san(m)); p.make(m); } return out; }
  /* reference search for tests only: plain recursive negamax with the same quiescence and evaluation, no table, no pruning beyond alpha-beta */
  function referenceScore(position, depth, style) {
    const s = new Search(position, { maxDepth: 1, useTT: false, nullMove: false, style }); const pos = s.pos;
    const nm = (d, alpha, beta, ply) => {
      if (pos.half >= 100 || pos.repetitions() >= 2 || pos.insufficientMaterial()) return 0;
      const chk = pos.inCheck(); if (chk) d++; if (d <= 0) return s._quiesce(alpha, beta, ply, s.opt.qDepth);
      const mv = [], n = pos.gen(mv, false), us = pos.side; let best = -INF, legal = 0;
      for (let i = 0; i < n; i++) { pos.make(mv[i]); if (pos.attacked(pos.king[us], us ^ 1)) { pos.unmake(); continue; } legal++; const v = -nm(d - 1, -beta, -alpha, ply + 1); pos.unmake(); if (v > best) { best = v; if (v > alpha) alpha = v; if (alpha >= beta) break; } }
      return legal ? best : (chk ? -MATE + ply : 0);
    };
    const out = []; for (const m of position.legalMoves()) { pos.make(m); out.push({ move: m, score: -nm(depth - 1, -INF, INF, 1) }); pos.unmake(); } return out.sort((a, b) => b.score - a.score);
  }
  const api = { Search, evaluate, evalParts, entropy, lineSan, referenceScore, makeTT, STYLE, VAL, INF, MATE, MATE_BOUND };
  return api;
  })();
/* The slow and fast layers of a game, each defined exactly and computed from the record. No drawing, no search.
   Distance everywhere is KING STEPS (Chebyshev distance): the number of king moves between two squares. */
  const O = (function () {
  const { P, N, B, R, Q, K } = C;
  const cheb = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3)));     /* a, b: 0..63 */
  /* phase bands are SETTINGS of this page, not chess law: by the phase weight still on the board (24 at the start) */
  const BANDS = [{ name: 'full board', min: 18 }, { name: 'middle', min: 7 }, { name: 'endgame', min: 0 }];
  const bandOf = ph => ph >= BANDS[0].min ? 0 : ph >= BANDS[1].min ? 1 : 2;

  class Game {
    constructor(fen) {
      this.startFen = fen || C.START; this.pos = new C.Position(this.startFen); this.plies = []; this.pieces = []; this.idAt = new Int8Array(64).fill(-1);
      for (let i = 0; i < 64; i++) { const pc = this.pos.pieceAt(i); if (pc) { this.idAt[i] = this.pieces.length; this.pieces.push({ id: this.pieces.length, type: pc.type, born: pc.type, colour: pc.colour, origin: i, square: i, alive: true, travel: 0, net: 0, moves: 0, lastMovedPly: 0, capturedAtPly: -1, dwell: [] }); } }
      this.sinceIrreversible = 0;       /* plies since the last move that can never be undone, of ANY kind */
      this.states = [this._state()];    /* states[i] = the layers after i plies */
      this.totals = { travel: 0, net: 0, surplus: 0, pawnTravel: 0, pawnNet: 0, pieceTravel: 0, pieceNet: 0 };
    }
    get ply() { return this.plies.length; }
    _state() { const p = this.pos; return { key: p.key(), pawnKey: p.pawnKey(), material: p.materialSignature(), phase: p.phase24(), band: bandOf(p.phase24()), castle: p.castle, half: p.half, rep: p.repetitions(), side: p.side }; }
    _moved(id, to, ply) { const pc = this.pieces[id], d = cheb(pc.square, to); pc.dwell.push(ply - pc.lastMovedPly); pc.lastMovedPly = ply; pc.travel += d; pc.moves++; this.idAt[pc.square] = -1; pc.square = to; this.idAt[to] = id; pc.net = cheb(pc.origin, to); return d; }
    /* play a legal move (the integer from the engine). Returns the record of this ply. */
    push(move) {
      const d = this.pos.describe(move), ply = this.plies.length + 1; let capId = -1;
      if (d.captured) { capId = this.idAt[d.capturedAt]; const c = this.pieces[capId]; c.alive = false; c.capturedAtPly = ply; this.idAt[d.capturedAt] = -1; }
      const id = this.idAt[d.from]; const step = this._moved(id, d.to, ply); let rookId = -1, rookStep = 0;
      if (d.rookFrom >= 0) { rookId = this.idAt[d.rookFrom]; rookStep = this._moved(rookId, d.rookTo, ply); }
      if (d.promo) this.pieces[id].type = d.promo;
      this.pos.make(move);
      const lost = d.castleBefore & ~d.castleAfter;
      const kinds = []; if (d.piece === P) kinds.push('pawn move'); if (d.captured) kinds.push('capture'); if (d.promo) kinds.push('promotion'); if (d.flag === C.F_CASTLE_K || d.flag === C.F_CASTLE_Q) kinds.push('castling'); if (lost) kinds.push('castling right lost');
      const irreversible = kinds.length > 0, fiftyReset = d.piece === P || d.captured > 0;
      this.sinceIrreversible = irreversible ? 0 : this.sinceIrreversible + 1;
      /* totals over all 32 pieces, living or taken (a taken piece keeps the travel it had) */
      let tr = 0, net = 0, ptr = 0, pnet = 0; for (const pc of this.pieces) { tr += pc.travel; net += pc.net; if (pc.born === P && pc.type === P) { ptr += pc.travel; pnet += pc.net; } }
      this.totals = { travel: tr, net, surplus: tr - net, pawnTravel: ptr, pawnNet: pnet, pieceTravel: tr - ptr, pieceNet: net - pnet };
      const st = this._state(); this.states.push(st);
      const rec = { ply, san: d.san, uci: d.uci, move, colour: d.colour, piece: d.piece, from: d.from, to: d.to, captured: d.captured, capturedAt: d.capturedAt, promo: d.promo, flag: d.flag, pieceId: id, capturedId: capId, rookId,
        step, rookStep, kinds, irreversible, reversible: !irreversible, fiftyReset, halfmove: st.half, sinceIrreversible: this.sinceIrreversible, castleLost: lost,
        key: st.key, pawnKey: st.pawnKey, material: st.material, phase: st.phase, band: st.band, repetitions: st.rep,
        pieceTravel: this.pieces[id].travel, pieceNet: this.pieces[id].net, travel: tr, net, surplus: tr - net };
      this.plies.push(rec); return rec;
    }
    pushSan(s) { const m = this.pos.parseMove(s); if (!m) throw new Error('illegal move ' + s + ' at ' + this.pos.fen()); return this.push(m); }
    status() { return this.pos.status(); }
    /* run lengths of one layer: how many positions in a row the value stayed the same. The last run is cut off by the end of the game ("censored"). */
    runs(field) { const out = []; let n = 1; for (let i = 1; i < this.states.length; i++) { if (this.states[i][field] === this.states[i - 1][field]) n++; else { out.push(n); n = 1; } } out.push(n); return out; }
    /* chess's own occasions: stretches between resets of the fifty-move counter (a pawn move or a capture) */
    occasions() { const out = []; let n = 0; for (const r of this.plies) { n++; if (r.fiftyReset) { out.push(n); n = 0; } } if (n) out.push(n); return out; }
    summary() {
      const n = this.plies.length, rev = this.plies.filter(r => r.reversible).length, cnt = {}; for (const r of this.plies) for (const k of r.kinds) cnt[k] = (cnt[k] || 0) + 1;
      const L = {}; for (const f of ['key', 'castle', 'pawnKey', 'material', 'phase', 'band']) { const r = this.runs(f); L[f] = { runs: r.length, mean: (n + 1) / r.length }; }
      return { plies: n, reversible: rev, irreversible: n - rev, kinds: cnt, layers: L, totals: this.totals, maxHalfmove: Math.max(0, ...this.plies.map(r => r.halfmove)), maxRepetitions: Math.max(1, ...this.plies.map(r => r.repetitions)) };
    }
  }

  /* ---- "slow holds fast": fields over the 64 squares, from the position alone ---- */
  /* squares a pawn of `byColour` attacks: 1 or 0 per square. A function of the pawn structure only. */
  function pawnAttacks(pos, byColour) { const f = new Uint8Array(64), b = pos.board, pw = P | byColour << 3, d = byColour ? -16 : 16; for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } if (b[s] === pw) { for (const e of [-1, 1]) { const t = s + d + e; if (!(t & 0x88)) f[C.sq64(t)] = 1; } } } return f; }
  /* pseudo-legal moves of the knights, bishops, rooks and queens of BOTH sides (kings and pawns left out): { total, bySquare: landings per square } */
  function pieceMobility(board) {
    const KN = [-33, -31, -18, -14, 14, 18, 31, 33], BD = [-17, -15, 15, 17], RD = [-16, -1, 1, 16], by = new Uint16Array(64); let total = 0;
    for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const pc = board[s], t = pc & 7, col = pc >> 3; if (t < N || t > Q) continue;
      if (t === N) { for (const d of KN) { const to = s + d; if (!(to & 0x88) && (!board[to] || (board[to] >> 3) !== col)) { total++; by[C.sq64(to)]++; } } }
      else { const D = t === B ? BD : t === R ? RD : BD.concat(RD); for (const d of D) { let to = s + d; while (!(to & 0x88)) { const c = board[to]; if (!c) { total++; by[C.sq64(to)]++; } else { if ((c >> 3) !== col) { total++; by[C.sq64(to)]++; } break; } to += d; } } } }
    return { total, bySquare: by };
  }
  /* the lesion: the same pieces on the same squares with every pawn taken off the board. How many more moves would the pieces have? */
  function pawnLesion(pos) { const withP = pieceMobility(pos.board), b = Int8Array.from(pos.board); for (let s = 0; s < 128; s++) if ((b[s] & 7) === P) b[s] = 0; const without = pieceMobility(b); return { withPawns: withP.total, withoutPawns: without.total, held: without.total ? 1 - withP.total / without.total : 0, fieldWith: withP.bySquare, fieldWithout: without.bySquare }; }
  /* legal moves of the side to move, landing counts per square */
  function reachField(pos) { const f = new Uint16Array(64), L = pos.legalMoves(); for (const m of L) f[C.sq64(C.mTo(m))]++; return { field: f, count: L.length }; }
  /* Jensen-Shannon divergence between two fields that each sum to 1 (nats; 0 = same, ln 2 = nothing shared) */
  function jsd(a, b) { let s = 0; for (let i = 0; i < a.length; i++) { const m = (a[i] + b[i]) / 2; if (a[i] > 0) s += 0.5 * a[i] * Math.log(a[i] / m); if (b[i] > 0) s += 0.5 * b[i] * Math.log(b[i] / m); } return s; }

  const api = { Game, cheb, BANDS, bandOf, pawnAttacks, pieceMobility, pawnLesion, reachField, jsd };
  return api;
  })();

  /* ================= shared constants (specification section 2) ================= */
  function deepFreeze(o) { Object.getOwnPropertyNames(o).forEach(function (k) { const v = o[k]; if (v && typeof v === 'object') deepFreeze(v); }); return Object.freeze(o); }
  const K = deepFreeze({
    VERSION: 2,

    /* sides. Index 0 moves first (White in the Laws of Chess). */
    ROBIN: 0, TIT: 1,
    SIDE_KEY: ['robin', 'tit'],
    SIDE_NAME: ['the Robin', 'the Blue Tit'],
    LIVERY: ['flame', 'blue'],

    /* piece types (the prototype's numbers) */
    PAWN: 1, KNIGHT: 2, BISHOP: 3, ROOK: 4, QUEEN: 5, KING: 6,
    TYPE_KEY: [null, 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'],
    TYPE_LETTER: [null, '', 'N', 'B', 'R', 'Q', 'K'],
    POINTS: [0, 1, 3, 3, 5, 9, 0],

    /* beats of one move, in order (section 3.3) */
    BEATS: ['wait', 'await', 'think', 'ask', 'commit', 'move', 'sense', 'settle', 'review', 'break', 'over'],

    /* speeds: milliseconds for each beat. think = [least, most]; Infinity = until the reveal is done */
    SPEED: {
      slow: { think: [0, Infinity], reveal: 4, commit: 1200, move: 1400, sense: 1600, settle: 1600 },
      calm: { think: [900, 2200], reveal: 0, commit: 450, move: 600, sense: 600, settle: 450 },
      brisk: { think: [150, 600], reveal: 0, commit: 150, move: 250, sense: 150, settle: 100 },
      instant: { think: [0, 0], reveal: 0, commit: 0, move: 0, sense: 0, settle: 0 }
    },

    /* the search */
    DEPTHS: [1, 2, 3],
    MAX_NODES: 20000,
    MARGIN: 300,
    SLICE_MS: 4,

    /* the agent (section 4.5). Information is in nats inside the model; the page shows bits. */
    GAMMAS: [2, 4, 8, 16, 32],
    PRESETS: {
      careful: { depth: 3, gamma: 16 },
      hasty: { depth: 1, gamma: 16 },
      wild: { depth: 3, gamma: 4 }
    },
    DEFAULT_PRESET: ['careful', 'careful'],
    WDL: { m: 200, s: 600 },
    PREFS: {
      level: [0.998, 0.0019, 0.0001],
      ahead: [0.9989, 0.001, 0.0001],
      behind: [0.90, 0.0999, 0.0001]
    },
    PREF_GAP: 3,
    EPI: { on: true, top: 4, nodes: 2500 },
    HABIT: { on: true, start: 8 },
    ACT: 'sample',
    TRUST: { lo: 0.75, hi: 1.5,
             clamp: 4,
             spread: 150,
             psi: 2, iters: 16 },
    STAKES: { nodes: 2, think: 1.6 },
    SLOWFACT_NODES: 3000,
    LAPSE: 0.02,
    FORGET: 0.05,
    GUESS: { seeds: 4, every: 6 },
    TAKEBACKS: 1,

    /* phase: pieces left by weight (queen 4, rook 2, bishop or knight 1), 24 at the start. The band lines are settings of this page, not chess law. */
    BANDS: [{ key: 'full', name: 'full board', min: 18 }, { key: 'middle', name: 'middle', min: 7 }, { key: 'end', name: 'endgame', min: 0 }],

    COUNTER_MAX: 100,
    REPEAT_MAX: 3,

    /* world (section 3.6) */
    SQUARE: 1,
    SQUARE_CM: 3,
    BOARD_HALF: 4,
    PERCH_Z: 6.4,
    PERCH_Y: 1.3,
    SHELF_X: -5.2,
    RULER_X: 4.2,
    FLOOR_Y: -5,
    CAGE_R: 11,
    WALL_H: 20, DOME_H: 11.3,
    BREAK_AT: [-6.8, -5, 0],
    BREAK_STAND: 1.7,
    BIRD_LEN: [4.4, 3.75],

    /* X-ray layers (section 6). Order is the deck order. */
    LAYERS: ['think', 'trails', 'pawns', 'guess', 'land', 'clock'],
    EXTRAS: ['arrows', 'lift', 'crr'],
    SHOTS: ['arch', 'robin', 'tit', 'above', 'posters', 'break', 'sky'],
    TIERS: ['lite', 'standard', 'full'],

    /* posters (section 5.13). Ids are the art report's. */
    POSTERS: ['P1', 'P2', 'P3', 'P4', 'P5', 'P7', 'P9', 'P10', 'P11', 'P12', 'P14', 'P16'],
    POSTERS_LIVE: ['P2', 'P3', 'P5', 'P10', 'P12'],
    POSTERS_PHONE: ['P2', 'P12', 'P7', 'P11', 'P1'],

    /* break cues (section 3.10.3): length of each act in ms, and when in it the sound falls */
    CUES: { nudge: { ms: 1200 }, sip: { ms: 1500 }, snap: { ms: 700, sound: 300 }, bite: { ms: 800 },
            clink: { ms: 1100, sound: 700 }, lid: { ms: 900 }, screenUp: { ms: 600 }, screenDown: { ms: 600 } },
    SOUNDS: ['set', 'snap', 'glass', 'wing'],

    /* page colours used inside canvases (CSS variables hold the same values for the DOM) */
    COL: {
      paper: '#fffdf8', wash: '#f8f3e4', ink: '#14202a', soft: '#4d5a61', hair: '#d9cfae',
      leaf: '#e0ae35', viridian: '#0d7a70', deep: '#0a5651', rust: '#a8481f',
      robin: '#a8481f',
      tit: '#2f5fa8',
      drop: '#8a8f93',
      cut: '#e0ae35'
    }
  });
  const NK = K.DEPTHS.length * K.GAMMAS.length;         /* 15 kinds of player */
  const BIG_BITS = 3.3;                                 /* a "big" surprise (Mind.big, section 3.4) */
  const STAR_ORDER = ['promotion', 'capture', 'pawn move', 'castling', 'castling right lost'];

  /* ================= small pure functions (BBCore.util) ================= */
  const LN2 = Math.LN2;
  const sqName = function (s) { return 'abcdefgh'[s & 7] + ((s >> 3) + 1); };                    /* 0..63 -> 'e4' */
  const sqFromName = function (n) { return (n.charCodeAt(0) - 97) + ((n.charCodeAt(1) - 49) << 3); };
  const cheb = O.cheb;
  const clip = function (v) { return v > 3000 ? 3000 : v < -3000 ? -3000 : v; };                 /* a forced mate counts as 30 pawns */
  /* a random stream whose state can be read and set back (mulberry32; the same arithmetic as the engine's) */
  function Rng(seed) { this.a = seed | 0; }
  Rng.prototype.next = function () { let a = this.a; a = a + 0x6D2B79F5 | 0; this.a = a; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0); };
  Rng.prototype.next01 = function () { return this.next() / 4294967296; };
  /* softmax of plain numbers */
  function softmax(x) { const n = x.length, out = new Array(n); if (!n) return out; let mx = -Infinity; for (let i = 0; i < n; i++) if (x[i] > mx) mx = x[i]; let z = 0; for (let i = 0; i < n; i++) { out[i] = Math.exp(x[i] - mx); z += out[i]; } for (let i = 0; i < n; i++) out[i] /= z; return out; }
  function entropyNats(p) { let h = 0; for (let i = 0; i < p.length; i++) if (p[i] > 0) h -= p[i] * Math.log(p[i]); return h; }
  function entropyBits(p) { return entropyNats(p) / LN2; }
  function klNats(p, q) { let s = 0; for (let i = 0; i < p.length; i++) if (p[i] > 0) s += p[i] * Math.log(p[i] / q[i]); return s < 0 ? 0 : s; }
  /* 4.5.1: from a search value (centipawns, the bird's own side) to chances of win, draw, loss. A setting of this page. */
  function wdl(cp) { const v = clip(cp), m = K.WDL.m, s = K.WDL.s, w = 1 / (1 + Math.exp(-(v - m) / s)), l = 1 / (1 + Math.exp(-(-v - m) / s)); let d = 1 - w - l; if (d < 0) d = 0; return [w, d, l]; }
  /* 4.5.2: risk = KL[ q || C ], nats */
  function riskQ(q, Cp) { let s = 0; for (let i = 0; i < 3; i++) if (q[i] > 0) s += q[i] * Math.log(q[i] / Cp[i]); return s < 0 ? 0 : s; }
  function risk(cp, Cp) { return riskQ(wdl(cp), Cp); }
  /* 4.5.3: the mutual information between the kind of player and the reply. b = weights of the kinds, P[k] = kind k's chances over the replies. Nats. */
  function infoGain(b, P) {
    const nk = b.length; if (!nk || !P[0]) return 0; const n = P[0].length, mix = new Array(n).fill(0); let cond = 0;
    for (let k = 0; k < nk; k++) { if (!(b[k] > 0)) continue; const pk = P[k]; let h = 0; for (let i = 0; i < n; i++) { const p = pk[i]; mix[i] += b[k] * p; if (p > 0) h -= p * Math.log(p); } cond += b[k] * h; }
    const g = entropyNats(mix) - cond; return g > 0 ? g : 0;
  }
  /* 4.5.5: the policy, softmax(ln E - gamma * G) */
  function policy(G, lnE, gamma) { const n = G.length, x = new Array(n); for (let i = 0; i < n; i++) x[i] = (lnE ? lnE[i] : 0) - gamma * G[i]; return softmax(x); }
  function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  /* 4.5.6: the precision update. G, lnE, v = the stored lines of the bird's previous choice; found = where it now stands by its own count (centipawns).
     Published form (process theory, equation 2.8); F and the clamp are this page's. Pure. opt.trace collects beta after every step (tests). */
  function trustUpdate(G, lnE, v, found, beta0, T, opt) {
    const n = G.length, F = new Array(n), lo = beta0 / T.clamp, hi = beta0 * T.clamp, f = clip(found);
    for (let i = 0; i < n; i++) { const d = f - clip(v[i]); F[i] = d * d / (2 * T.spread * T.spread); }
    const post = function (gamma) { const x = new Array(n); for (let i = 0; i < n; i++) x[i] = (lnE ? lnE[i] : 0) - gamma * G[i] - F[i]; return softmax(x); };
    let beta = beta0; const trace = opt && opt.trace ? [] : null;
    for (let it = 0; it < T.iters; it++) {
      const gamma = 1 / beta, pi0 = policy(G, lnE, gamma), pi = post(gamma);
      beta = beta - (beta - beta0 + (dot(pi0, G) - dot(pi, G))) / T.psi;
      if (beta < lo) beta = lo; else if (beta > hi) beta = hi;            /* the clamp, after every step (the referee's fix) */
      if (trace) trace.push(beta);
    }
    const gamma = 1 / beta, err = dot(post(gamma), G) - dot(policy(G, lnE, gamma), G);
    const out = { beta: beta, gamma: gamma, err: err }; if (trace) out.trace = trace; return out;
  }
  /* a fixed 32-bit integer hash (FNV-1a over the characters of a string); used for Star.h */
  function fnv1a(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
  const util = { sqName: sqName, sqFromName: sqFromName, cheb: cheb, softmax: softmax, entropyBits: entropyBits, klNats: klNats, wdl: wdl, risk: risk, mulberry32: C.mulberry32,
                 infoGain: infoGain, policy: policy, trustUpdate: trustUpdate, clip: clip, fnv1a: fnv1a, Rng: Rng };

  /* ================= the record: everything the state shows that comes from the board and the moves alone ================= */
  const sq64 = C.sq64, P_ = C.P;
  function median(a) { if (!a.length) return 0; const s = a.slice().sort(function (x, y) { return x - y; }), h = s.length >> 1; return s.length & 1 ? s[h] : (s[h - 1] + s[h]) / 2; }
  function runStats(r, positions) { let longest = 0; for (let i = 0; i < r.length; i++) if (r[i] > longest) longest = r[i]; return { runs: r.length, mean: positions / r.length, median: median(r), longest: longest, current: r[r.length - 1] }; }
  /* kinds of a move that make it one that cannot be undone, from the engine's description taken before the move is made */
  function kindsOf(d) { const k = []; if (d.piece === P_) k.push('pawn move'); if (d.captured) k.push('capture'); if (d.promo) k.push('promotion'); if (d.flag === C.F_CASTLE_K || d.flag === C.F_CASTLE_Q) k.push('castling'); if (d.castleBefore & ~d.castleAfter) k.push('castling right lost'); return k; }
  function starKind(kinds) { for (let i = 0; i < STAR_ORDER.length; i++) if (kinds.indexOf(STAR_ORDER[i]) >= 0) return STAR_ORDER[i]; return null; }
  /* the kind of a move for the habit count (4.5.4): the first of castle, capture, pawn that applies, else quiet */
  function habitKind(pos, m) { const fl = (m >> 17) & 7; if (fl === C.F_CASTLE_K || fl === C.F_CASTLE_Q) return 'castle'; if (pos.board[(m >> 7) & 127] || fl === C.F_EP) return 'capture'; if ((pos.board[m & 127] & 7) === P_) return 'pawn'; return 'quiet'; }
  /* a line of moves as Steps, from a position. The position is put back as it was. */
  function steps(pos, moves, max) {
    const out = []; let made = 0;
    for (let i = 0; i < moves.length && i < max; i++) { const m = moves[i]; if (!m || !pos.isLegal(m)) break; out.push({ uci: C.uci(m), san: pos.san(m), from: sq64(m & 127), to: sq64((m >> 7) & 127), side: pos.side }); pos.make(m); made++; }
    while (made--) pos.unmake(); return out;
  }
  function pointsDiff(pos, side) { let d = 0; const b = pos.board; for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const pc = b[s]; if (pc) d += ((pc >> 3) === side ? 1 : -1) * K.POINTS[pc & 7]; } return d; }
  /* 4.2 item 13: why a root move was dropped. Plays the line of the reply that dropped it and counts material (K.POINTS) before and after. */
  function whyDropped(pos, line) {
    const side = pos.side, before = pointsDiff(pos, side); let made = 0;
    for (let i = 0; i < line.length; i++) { const m = line[i]; if (!m || !pos.isLegal(m)) break; pos.make(m); made++; }
    const delta = pointsDiff(pos, side) - before; while (made--) pos.unmake();
    return delta <= -3 ? 'losesPiece' : delta <= -1 ? 'losesPawn' : 'worseBy';
  }
  /* 4.6: what the slow layer hands to the fast one, from the board alone */
  function slowOf(pos, left) {
    const b = pos.board, lowW = new Int8Array(8).fill(8), highB = new Int8Array(8).fill(-1), anyW = new Int8Array(8), anyB = new Int8Array(8), material = [0, 0], pawns = [];
    for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const pc = b[s]; if (!pc) continue; material[pc >> 3] += K.POINTS[pc & 7];
      if ((pc & 7) === P_) { const f = s & 7, r = s >> 4; pawns.push(s); if (pc >> 3) { anyB[f]++; if (r > highB[f]) highB[f] = r; } else { anyW[f]++; if (r < lowW[f]) lowW[f] = r; } } }
    let blocked = 0, lockD = false, lockE = false; const passed = [];
    for (let i = 0; i < pawns.length; i++) {
      const s = pawns[i], col = b[s] >> 3, f = s & 7, r = s >> 4, ahead = s + (col ? -16 : 16);
      if (!(ahead & 0x88) && (b[ahead] & 7) === P_) { blocked++; if (!col && (b[ahead] >> 3) === 1) { if (f === 3) lockD = true; if (f === 4) lockE = true; } }
      let pass = true;                                   /* the evaluation's own rule for a passed pawn */
      for (let g = Math.max(0, f - 1); g <= Math.min(7, f + 1); g++) { if (col === 0 ? highB[g] > r : lowW[g] < r) pass = false; }
      if (pass) passed.push(sq64(s));
    }
    const openFiles = []; for (let f = 0; f < 8; f++) if (!anyW[f] && !anyB[f]) openFiles.push(f);
    const fixity = pawns.length ? blocked / pawns.length : 0, factor = Math.min(K.TRUST.hi, Math.max(K.TRUST.lo, K.TRUST.lo + fixity)), band = O.bandOf(left), scene = [];
    for (let s = 0; s < 2; s++) { const diff = material[s] - material[s ^ 1], prefs = diff >= K.PREF_GAP ? 'ahead' : diff <= -K.PREF_GAP ? 'behind' : 'level'; scene.push({ prefs: prefs, C: K.PREFS[prefs].slice(), shelter: left / 24, trust: factor }); }
    passed.sort(function (x, y) { return x - y; });
    return { phase: 1 - left / 24, band: band, fixity: fixity, locked: lockD && lockE, openFiles: openFiles, passed: passed, material: material, scene: scene };
  }
  /* a legal move from its long form; 'e7e8' with no letter promotes to a queen; 0 if there is none */
  function moveFromUci(pos, u) { if (typeof u !== 'string') return 0; u = u.toLowerCase(); const L = pos.legalMoves(); for (let i = 0; i < L.length; i++) if (C.uci(L[i]) === u) return L[i]; if (u.length === 4) for (let i = 0; i < L.length; i++) if (C.uci(L[i]) === u + 'q') return L[i]; return 0; }
  const PF = 12;                                         /* numbers kept for each piece in a snapshot */
  const ZERO_COUNTS = function () { return { moves: 0, canUndo: 0, cannotUndo: 0, pawnMoves: 0, pieceMoves: 0, captures: 0, castlings: 0, promotions: 0, rightsLost: 0 }; };

  class Rec {
    constructor(fen, seed) {
      this.game = new O.Game(fen); this.seed = seed; this.recs = []; this.stars = []; this.fens = [this.game.pos.fen()];
      this.counts = ZERO_COUNTS(); this.pawnAge = 1; this.materialAge = 1; this.lastCut = { ply: 0, kind: 'start' }; this.shelf = [[], []];
      this.snaps = [this._snap(null)];
    }
    get ply() { return this.recs.length; }
    /* play a legal move (the engine's integer). Returns { rec, star, cut, band } */
    push(move) {
      const g = this.game, d = g.pos.describe(move), before = g.states[g.states.length - 1], r = g.push(move), st = g.states[g.states.length - 1], pos = g.pos;
      const check = pos.inCheck(), mate = check && pos.legalMoves().length === 0, kinds = kindsOf(d);
      const rec = { ply: r.ply, side: r.colour, san: r.san, uci: r.uci, id: r.pieceId, type: r.piece, from: r.from, to: r.to,
        takenId: r.capturedId, takenAt: r.capturedAt, takenType: r.captured, promo: r.promo,
        castle: r.rookId >= 0 ? { rookId: r.rookId, rookFrom: d.rookFrom, rookTo: d.rookTo } : null,
        step: r.step, kinds: kinds, canUndo: kinds.length === 0, resetsCounter: r.fiftyReset, counter: st.half, check: check, mate: mate, travel: r.pieceTravel, net: r.pieceNet };
      this.recs.push(rec); this.fens.push(pos.fen());
      const c = this.counts = Object.assign({}, this.counts); c.moves++; if (rec.canUndo) c.canUndo++; else c.cannotUndo++; if (rec.type === P_) c.pawnMoves++; else c.pieceMoves++;
      if (rec.takenId >= 0) { c.captures++; this.shelf[rec.side].push(rec.takenId); } if (rec.castle) c.castlings++; if (rec.promo) c.promotions++; if (kinds.indexOf('castling right lost') >= 0) c.rightsLost++;
      this.pawnAge = st.pawnKey === before.pawnKey ? this.pawnAge + 1 : 1; this.materialAge = st.material === before.material ? this.materialAge + 1 : 1;
      let star = null, cut = null, band = null;
      if (!rec.canUndo) { star = { ply: rec.ply, side: rec.side, kind: starKind(kinds), h: fnv1a(this.seed + '|' + rec.ply + '|' + rec.uci) }; this.stars.push(star); }
      if (rec.resetsCounter) { const kind = rec.takenId >= 0 ? 'capture' : 'pawn move'; cut = { kind: kind, stretch: rec.ply - this.lastCut.ply }; this.lastCut = { ply: rec.ply, kind: kind }; }
      if (st.band !== before.band) band = { from: before.band, to: st.band };
      this.snaps.push(this._snap(rec));
      return { rec: rec, star: star, cut: cut, band: band, move: move };
    }
    /* the board-and-record part of snapshot k (k = moves played). Small: typed arrays and a few plain objects. Never changed after it is made. */
    _snap(rec) {
      const g = this.game, pos = g.pos, st = g.states[g.states.length - 1], n = g.ply, pk = new Int16Array(32 * PF);
      for (let i = 0; i < g.pieces.length && i < 32; i++) { const p = g.pieces[i], o = i * PF; pk[o] = p.id; pk[o + 1] = p.colour; pk[o + 2] = p.type; pk[o + 3] = p.born; pk[o + 4] = p.origin; pk[o + 5] = p.square; pk[o + 6] = p.alive ? 1 : 0; pk[o + 7] = p.capturedAtPly; pk[o + 8] = p.travel; pk[o + 9] = p.net; pk[o + 10] = p.moves; }
      const les = O.pawnLesion(pos), cl = [O.pawnAttacks(pos, 0), O.pawnAttacks(pos, 1)], cc = [0, 0]; for (let s = 0; s < 2; s++) for (let i = 0; i < 64; i++) cc[s] += cl[s][i];
      const status = g.status(), legal = pos.legalMoves().length, left = st.phase;
      const lt = {}, names = [['position', 'key'], ['pawns', 'pawnKey'], ['material', 'material'], ['pieces', 'phase'], ['band', 'band']];
      for (let i = 0; i < names.length; i++) lt[names[i][0]] = runStats(g.runs(names[i][1]), n + 1);
      return {
        rec: rec, nPieces: g.pieces.length, fen: this.fens[n], board: Int8Array.from(g.idAt), pieces: pk, shelfLen: [this.shelf[0].length, this.shelf[1].length],
        check: pos.inCheck() ? sq64(pos.king[pos.side]) : -1, legalNow: legal, toMove: pos.side,
        over: status.over, result: { code: status.result, reason: status.reason, winner: status.result === '1-0' ? 0 : status.result === '0-1' ? 1 : -1 },
        layers: { key: st.key, pawnKey: st.pawnKey, material: st.material, pawnAge: this.pawnAge, materialAge: this.materialAge, left: left, band: st.band, castle: st.castle,
                  ep: pos.ep >= 0 ? sq64(pos.ep) : -1, counter: st.half, repeats: st.rep, lastCut: this.lastCut },
        slow: slowOf(pos, left), lifetimes: lt, totals: g.totals, counts: this.counts, cuts: this.stars.length,
        closed: cl, closedCount: cc, reach: les.fieldWith, reachLifted: les.fieldWithout, withPawns: les.withPawns, withoutPawns: les.withoutPawns, held: les.held
      };
    }
    /* the state fields of the position after k moves, as fresh objects (so nothing a reader holds is ever changed under it) */
    show(k, state) {
      const sn = this.snaps[k], pk = sn.pieces, pieces = [], paths = [];
      for (let i = 0; i < sn.nPieces; i++) { const o = i * PF; paths.push([pk[o + 4]]);
        pieces.push({ id: pk[o], side: pk[o + 1], type: pk[o + 2], born: pk[o + 3], origin: pk[o + 4], square: pk[o + 5], alive: pk[o + 6] === 1, takenAt: pk[o + 7], travel: pk[o + 8], net: pk[o + 9], surplus: pk[o + 8] - pk[o + 9], moves: pk[o + 10], path: paths[i] }); }
      const occ = []; let run = 0;
      for (let i = 0; i < k; i++) { const r = this.recs[i]; paths[r.id].push(r.to); if (r.castle) paths[r.castle.rookId].push(r.castle.rookTo); run++; if (r.resetsCounter) { occ.push(run); run = 0; } }
      occ.push(run);                                     /* the last stretch is the open one (it may be 0 long) */
      for (let i = 0; i < paths.length; i++) if (paths[i].length > 48) paths[i].splice(0, paths[i].length - 48);
      state.fen = sn.fen; state.board = Int8Array.from(sn.board); state.pieces = pieces; state.shelf = [this.shelf[0].slice(0, sn.shelfLen[0]), this.shelf[1].slice(0, sn.shelfLen[1])];
      state.check = sn.check; state.legalNow = sn.legalNow; state.last = sn.rec; state.toMove = sn.toMove; state.over = sn.over; state.result = sn.result;
      state.layers = sn.layers; state.slow = sn.slow; state.stars = this.stars.slice(0, sn.cuts); state.lifetimes = sn.lifetimes; state.totals = sn.totals; state.counts = sn.counts; state.occasions = occ;
      state.fields = { closed: sn.closed, closedCount: sn.closedCount, reach: sn.reach, reachLifted: sn.reachLifted, withPawns: sn.withPawns, withoutPawns: sn.withoutPawns, held: sn.held, landing: null, landingOnClosed: null };
      return sn;
    }
    /* cut the record off after k moves (branch): play the first k moves again on a fresh board */
    static replay(fen, seed, recs, k) { const r = new Rec(fen, seed); for (let i = 0; i < k; i++) r.push(moveFromUci(r.game.pos, recs[i].uci)); return r; }
  }

  /* ================= the watching bird's belief (4.2 item 3, 4.5.7) ================= */
  const KINDS = []; for (let di = 0; di < K.DEPTHS.length; di++) for (let gi = 0; gi < K.GAMMAS.length; gi++) KINDS.push({ depth: K.DEPTHS[di], gamma: K.GAMMAS[gi] });
  const DEEPEST = K.DEPTHS[K.DEPTHS.length - 1];
  class Observer {
    constructor() { this.joint = new Array(NK).fill(1 / NK); this.observed = 0; }
    /* P(move | kind of player) for each of the 15 kinds, from a search of the position in which that player is to move.
       A kind (d, g) looks d half-moves ahead and chooses with precision g over RISK ALONE, with a small lapse. Cp = that player's preferred outcomes. */
    static table(search, Cp) {
      const done = search.completed; if (!done) return null;
      const base = search.scores(done), n = base.length, moves = new Array(n), idx = new Map(); if (!n) return null;
      for (let i = 0; i < n; i++) { moves[i] = base[i].move; idx.set(base[i].move, i); }
      const P = [];
      for (let di = 0; di < K.DEPTHS.length; di++) {
        const rows = search.scores(Math.min(K.DEPTHS[di], done)), rk = new Array(n);
        for (let j = 0; j < rows.length; j++) rk[idx.get(rows[j].move)] = risk(rows[j].score, Cp);
        for (let gi = 0; gi < K.GAMMAS.length; gi++) { const g = K.GAMMAS[gi], x = new Array(n); for (let i = 0; i < n; i++) x[i] = -g * rk[i]; const sm = softmax(x); for (let i = 0; i < n; i++) sm[i] = (1 - K.LAPSE) * sm[i] + K.LAPSE / n; P.push(sm); }
      }
      return { moves: moves, P: P };
    }
    /* the belief with K.FORGET of it mixed back to flat, and the chance it gives each move */
    predict(tab) { const f = K.FORGET, old = this.joint.map(function (p) { return (1 - f) * p + f / NK; }), n = tab.moves.length, mix = new Array(n).fill(0); for (let k = 0; k < NK; k++) { const pk = tab.P[k], w = old[k]; for (let i = 0; i < n; i++) mix[i] += w * pk[i]; } return { old: old, mix: mix }; }
    /* Bayes' rule on the move that came. Exact, so free energy = surprise (4.5.7). */
    observe(tab, pred, move) {
      const i = tab.moves.indexOf(move); if (i < 0) throw new Error('observed a move the model holds to be illegal');
      const p = pred.mix[i], old = pred.old, next = new Array(NK); let shift = 0, acc = 0;
      for (let k = 0; k < NK; k++) { const lk = tab.P[k][i]; next[k] = old[k] * lk / p; }
      for (let k = 0; k < NK; k++) { if (next[k] > 0) { shift += next[k] * Math.log(next[k] / old[k]); acc += next[k] * Math.log(tab.P[k][i]); } }
      let rank = 1, top = 0; for (let j = 0; j < pred.mix.length; j++) { if (pred.mix[j] > p || (pred.mix[j] === p && j < i)) rank++; if (pred.mix[j] > pred.mix[top]) top = j; }
      this.joint = next; this.observed++;
      shift = shift < 0 ? 0 : shift / LN2; acc = acc > 0 ? 0 : acc / LN2;
      return { p: p, bits: Math.max(0, -Math.log(p) / LN2), rank: rank, of: pred.mix.length, hit: rank === 1, expected: tab.moves[top], expectedP: pred.mix[top], shiftBits: shift, accuracyBits: acc, freeBits: shift - acc };
    }
  }
  function aboutOf(joint, observed) {
    const depth = {}, gamma = {}; let md = 0, mlg = 0, top = 0;
    for (let i = 0; i < K.DEPTHS.length; i++) depth[K.DEPTHS[i]] = 0; for (let i = 0; i < K.GAMMAS.length; i++) gamma[K.GAMMAS[i]] = 0;
    for (let k = 0; k < NK; k++) { const h = KINDS[k], p = joint[k]; depth[h.depth] += p; gamma[h.gamma] += p; md += p * h.depth; mlg += p * Math.log(h.gamma); if (p > joint[top]) top = k; }
    return { joint: joint.slice(), depth: depth, gamma: gamma, meanDepth: md, meanGamma: Math.exp(mlg), top: { depth: KINDS[top].depth, gamma: KINDS[top].gamma, p: joint[top] }, entropyBits: entropyBits(joint), observed: observed };
  }

  /* ================= SAN and legality, quick forms (the engine's own san() is the reference; the tests compare the two) ================= */
  const _tmpMoves = [];
  function legalIn(pos, m) { const n = pos.gen(_tmpMoves, false), us = pos.side; let found = false; for (let i = 0; i < n; i++) if (_tmpMoves[i] === m) { found = true; break; } if (!found) return false; pos.make(m); const ok = !pos.attacked(pos.king[us], us ^ 1); pos.unmake(); return ok; }
  function sanOf(pos, m) {
    const b = pos.board, from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flag = (m >> 17) & 7, pc = b[from], t = pc & 7; let s;
    if (flag === C.F_CASTLE_K) s = 'O-O'; else if (flag === C.F_CASTLE_Q) s = 'O-O-O';
    else {
      const cap = b[to] !== 0 || flag === C.F_EP;
      if (t === P_) s = (cap ? 'abcdefgh'[from & 7] + 'x' : '') + C.sqName(to) + (promo ? '=' + C.LETTER[promo] : '');
      else {
        let twin = false; if (t !== C.K) for (let q = 0; q < 128; q++) { if (q & 0x88) { q += 7; continue; } if (q !== from && b[q] === pc) { twin = true; break; } }
        let dis = '';
        if (twin) { let sameFile = false, sameRank = false, other = false; const L = pos.legalMoves();
          for (let i = 0; i < L.length; i++) { const o = L[i], of = o & 127; if (of !== from && ((o >> 7) & 127) === to && b[of] === pc) { other = true; if ((of & 7) === (from & 7)) sameFile = true; if ((of >> 4) === (from >> 4)) sameRank = true; } }
          if (other) dis = !sameFile ? 'abcdefgh'[from & 7] : !sameRank ? String((from >> 4) + 1) : C.sqName(from); }
        s = C.LETTER[t] + dis + (cap ? 'x' : '') + C.sqName(to);
      }
    }
    pos.make(m); if (pos.inCheck()) s += pos.legalMoves().length ? '+' : '#'; pos.unmake(); return s;
  }
  function stepsFast(pos, moves, max) {
    const out = []; let made = 0;
    for (let i = 0; i < moves.length && i < max; i++) { const m = moves[i]; if (!m || !legalIn(pos, m)) break; out.push({ uci: C.uci(m), san: sanOf(pos, m), from: sq64(m & 127), to: sq64((m >> 7) & 127), side: pos.side }); pos.make(m); made++; }
    while (made--) pos.unmake(); return out;
  }

  /* ================= what a thinking shows: internal lines and log entries turned into the Line and LogEntry of section 3.4 ================= */
  const LOG_KINDS = ['best', 'kept', 'dropped', 'depth', 'again'], LOG_MAX = 400, PV_MAX = 6;
  /* internal line: { m, score, exact, why, worseBy, risk, epi, lnE, p, pv: [moves], ref } */
  function lineOut(pos, il) {
    const st = stepsFast(pos, il.pv, PV_MAX), q = wdl(il.score); let refutation = null;
    if (!il.exact && il.ref) { const r = stepsFast(pos, [il.m, il.ref], 2); refutation = r.length > 1 ? r[1] : null; }
    return { uci: C.uci(il.m), san: st.length ? st[0].san : sanOf(pos, il.m), from: sq64(il.m & 127), to: sq64((il.m >> 7) & 127),
      score: il.score, exact: il.exact, dropped: !il.exact, why: il.exact ? null : il.why, worseBy: il.worseBy, q: q, risk: il.risk, epi: il.epi, G: il.risk - (il.epi || 0), lnE: il.lnE, p: il.p, pv: st, refutation: refutation };
  }
  /* internal log entry: [kind, depth, move, score, nodes, refutation, pv...] */
  function logOut(pos, e, n) {
    const kind = LOG_KINDS[e[0]];
    if (kind === 'again') return { n: n, kind: kind, depth: 0, uci: '', san: '', from: -1, to: -1, score: 0, pv: [], refutation: null, nodes: e[4] };
    const m = e[2], st = stepsFast(pos, e.slice(6), PV_MAX); let refutation = null;
    if (e[5]) { const r = stepsFast(pos, [m, e[5]], 2); refutation = r.length > 1 ? r[1] : null; }
    return { n: n, kind: kind, depth: e[1], uci: C.uci(m), san: st.length ? st[0].san : sanOf(pos, m), from: sq64(m & 127), to: sq64((m >> 7) & 127), score: e[3], pv: st, refutation: refutation, nodes: e[4] };
  }
  /* compact forms for the snapshots (4.2 item 8). A dropped entry's line is [move, refutation], so it is not stored twice. */
  function packLog(log) {
    let n = 0; for (let i = 0; i < log.length; i++) n += 5 + (log[i][0] === 2 ? 0 : Math.max(0, log[i].length - 7)); const a = new Int32Array(n); let o = 0;
    for (let i = 0; i < log.length; i++) { const e = log[i], extra = e[0] === 2 ? 0 : Math.max(0, e.length - 7); a[o++] = e[0] | (e[1] << 4) | (extra << 12) | ((e.length > 6 ? 1 : 0) << 16); a[o++] = e[2]; a[o++] = e[3]; a[o++] = e[4]; a[o++] = e[5]; for (let j = 0; j < extra; j++) a[o++] = e[7 + j]; }
    return a;
  }
  function unpackLog(a) {
    const out = []; let o = 0;
    while (o < a.length) { const h = a[o++], kind = h & 15, e = [kind, (h >> 4) & 255, a[o++], a[o++], a[o++], a[o++]], extra = (h >> 12) & 15; if ((h >> 16) & 1) e.push(e[2]); if (kind === 2) { if (e[5]) e.push(e[5]); } else for (let j = 0; j < extra; j++) e.push(a[o++]); out.push(e); }
    return out;
  }
  const WHYS = [null, 'losesPiece', 'losesPawn', 'worseBy'], LI = 12, LF = 4;
  function packLines(lines) {
    const n = lines.length, f = new Float64Array(n * LF), a = new Int32Array(n * LI);
    for (let i = 0; i < n; i++) { const l = lines[i], o = i * LI; f[i * LF] = l.risk; f[i * LF + 1] = l.epi === null ? NaN : l.epi; f[i * LF + 2] = l.lnE; f[i * LF + 3] = l.p;
      a[o] = l.m; a[o + 1] = l.score; a[o + 2] = (l.exact ? 1 : 0) | (WHYS.indexOf(l.why) << 1); a[o + 3] = l.worseBy; a[o + 4] = l.row; a[o + 5] = l.ref; a[o + 6] = l.pv.length; for (let j = 1; j < l.pv.length && j < PV_MAX; j++) a[o + 6 + j] = l.pv[j]; }
    return { n: n, f: f, i: a };
  }
  function unpackLines(pk) {
    const out = [];
    for (let i = 0; i < pk.n; i++) { const o = i * LI, a = pk.i, f = pk.f, pv = []; for (let j = 0; j < a[o + 6]; j++) pv.push(j ? a[o + 6 + j] : a[o]);
      out.push({ m: a[o], score: a[o + 1], exact: (a[o + 2] & 1) === 1, why: WHYS[a[o + 2] >> 1], worseBy: a[o + 3], risk: f[i * LF], epi: f[i * LF + 1] !== f[i * LF + 1] ? null : f[i * LF + 1], lnE: f[i * LF + 2], p: f[i * LF + 3], pv: pv, ref: a[o + 5], row: a[o + 4] }); }
    return out;
  }
  /* the stored choice that the precision update of 4.5.6 looks back on, from the lines of that move */
  function prevOf(lines, heldScore) { const R = lines.slice().sort(function (x, y) { return x.row - y.row; }), G = [], lnE = [], v = []; for (let i = 0; i < R.length; i++) { G.push(R[i].risk - (R[i].epi || 0)); lnE.push(R[i].lnE); v.push(clip(R[i].score)); } return { G: G, lnE: lnE, v: v, forecast: clip(heldScore) }; }

  /* ================= one bird (section 4.5): its settings, its habit, its trust, its belief about the other ================= */
  class Agent {
    constructor(side, seed, preset) {
      this.side = side; this.rng = new Rng(seed); this.obs = new Observer(); this.surprise = [];
      this.preset = 'careful'; this.depth = 3; this.gammaBase = 16; this.setPreset(K.PRESETS[preset] ? preset : K.DEFAULT_PRESET[side]);
      this.reset();
    }
    reset() { const h = K.HABIT.start; this.habit = { quiet: h, pawn: h, capture: h, castle: h }; this.obs = new Observer(); this.surprise.length = 0; this.hits = 0; this.big = 0;
      this.trust = null; this.prev = null; this.prevPly = 0; this.found = null; this.ownMoves = 0; this.score = null; this.scorePrev = null; this.swing = null; this.worst = null; this.lastOwn = null; }
    setPreset(name) { const p = K.PRESETS[name]; if (!p) return false; this.preset = name; this.depth = p.depth; this.gammaBase = p.gamma; return true; }
    setBird(o) { if (!o || K.DEPTHS.indexOf(o.depth) < 0 || K.GAMMAS.indexOf(o.gamma) < 0) return false; this.preset = 'custom'; this.depth = o.depth; this.gammaBase = o.gamma; return true; }
    /* everything about this bird that a later move depends on, as plain data (for snapshots and branching) */
    save() { return { side: this.side, rng: this.rng.a, preset: this.preset, depth: this.depth, gammaBase: this.gammaBase, habit: Object.assign({}, this.habit), joint: this.obs.joint.slice(), observed: this.obs.observed,
      nSurprise: this.surprise.length, hits: this.hits, big: this.big, trust: this.trust ? Object.assign({}, this.trust) : null, prevPly: this.prev ? this.prevPly : 0, found: this.found, ownMoves: this.ownMoves,
      score: this.score, scorePrev: this.scorePrev, swing: this.swing, worst: this.worst, lastOwn: this.lastOwn }; }
    load(o, getPrev) { this.rng.a = o.rng; this.preset = o.preset; this.depth = o.depth; this.gammaBase = o.gammaBase; this.habit = Object.assign({}, o.habit); this.obs.joint = o.joint.slice(); this.obs.observed = o.observed;
      this.surprise.length = Math.min(this.surprise.length, o.nSurprise); this.hits = o.hits; this.big = o.big; this.trust = o.trust ? Object.assign({}, o.trust) : null; this.prevPly = o.prevPly; this.prev = o.prevPly ? getPrev(o.prevPly) : null; this.found = o.found; this.ownMoves = o.ownMoves;
      this.score = o.score; this.scorePrev = o.scorePrev; this.swing = o.swing; this.worst = o.worst; this.lastOwn = o.lastOwn; }
    /* 4.5.6 and 4.6.2: the prior from the slow layer, then the published update on the previous choice. Run once, as the bird starts to think. */
    beginChoice(slow) {
      const factor = slow.scene[this.side].trust, gamma0 = this.gammaBase * factor, beta0 = 1 / gamma0;
      const t = { fixity: slow.fixity, factor: factor, gamma0: gamma0, beta0: beta0, err: 0, forecast: null, found: null, beta: beta0, gamma: gamma0 };
      if (this.prev && this.found !== null) { const u = trustUpdate(this.prev.G, this.prev.lnE, this.prev.v, this.found, beta0, K.TRUST); t.err = u.err; t.beta = u.beta; t.gamma = u.gamma; t.forecast = this.prev.forecast; t.found = this.found; }
      this.found = null; this.trust = t; return t;
    }
    lnE(kind, on) { if (!on) return 0; const h = this.habit; return Math.log(h[kind] / (h.quiet + h.pawn + h.capture + h.castle)); }
    /* its own count at a new main search: Mind.score, scorePrev, swing, worst */
    noteScore(score) {
      this.scorePrev = this.score; this.score = score; this.swing = this.scorePrev === null ? null : score - this.scorePrev;
      if (this.swing !== null && this.swing < 0 && this.lastOwn && (!this.worst || this.swing < this.worst.swing)) this.worst = { ply: this.lastOwn.ply, swing: this.swing, canUndo: this.lastOwn.canUndo };
    }
    /* it has moved: the habit count, and the stored choice that the next precision update looks back on */
    played(th, rec, kind) {
      this.habit = Object.assign({}, this.habit); this.habit[kind]++; this.ownMoves++; this.lastOwn = { ply: rec.ply, canUndo: rec.canUndo };
      if (th) { this.prev = prevOf(th.rowLines, th.held.line.score); this.prevPly = rec.ply; }
    }
    /* it has watched the other move */
    watched(res, found) { this.surprise.push(res.bits); if (res.hit) this.hits++; if (res.bits > BIG_BITS) this.big++; this.found = found; }
  }
  function mindOf(o, surpriseAll, visitor, matDiff) {
    const n = o.nSurprise, sp = surpriseAll.slice(0, n); let sum = 0, sum8 = 0; for (let i = 0; i < n; i++) { sum += sp[i]; if (i >= n - 8) sum8 += sp[i]; }
    return { side: o.side, kind: visitor ? 'visitor' : 'agent', preset: o.preset, depth: visitor ? 0 : o.depth, gammaBase: visitor ? 0 : o.gammaBase,
      trust: visitor || !o.trust ? null : Object.assign({}, o.trust), habit: Object.assign({}, o.habit),
      score: visitor ? null : o.score, scorePrev: visitor ? null : o.scorePrev, swing: visitor ? null : o.swing, worst: visitor || !o.worst ? null : Object.assign({}, o.worst), matDiff: matDiff,
      about: aboutOf(o.joint, o.observed), surprise: sp, meanSurprise: n ? sum / n : 0, meanSurprise8: n ? sum8 / Math.min(8, n) : 0, hits: o.hits, hitRate: o.observed ? o.hits / o.observed : 0, big: o.big };
  }

  /* ================= one deliberation (4.5, 4.6.3, 4.7), in slices ================= */
  const SEARCH_OPT = function (depth, nodes, style) { const o = { maxDepth: depth, maxNodes: nodes, margin: K.MARGIN }; if (style) o.style = style; return o; };
  class Thinker {
    /* pos: the position (not changed). Cown, Cother: the two birds' preferred outcomes. sw: { epi, habit, act, stakes }. slowDue: run the look of 4.6.3 on this move. */
    constructor(agent, pos, Cown, Cother, sw, slowDue) {
      this.agent = agent; this.pos = pos.copy(); this.C = Cown; this.Co = Cother; this.sw = sw; this.slowDue = !!slowDue;
      this.gamma = agent.trust.gamma; this.depthSet = agent.depth; this.legal = this.pos.legalMoves().length;
      this.stage = 'main'; this.base = 0; this.search = new S.Search(this.pos, SEARCH_OPT(this.depthSet, K.MAX_NODES)); this.main = null;
      this.logPtr = 0; this.log = []; this.seen = 0; this.version = 0; this.lines = []; this.rowLines = []; this.depth = 0;
      this.scored = 0; this.dropped = 0; this.bestChanges = 0;
      this.stakes = { kind: null, extended: false, nodesFirst: 0, changedMind: false }; this.longer = false;
      this.epi = new Map(); this.cands = []; this.epiIdx = 0; this.slowAlt = 0; this.offBest = 0;
      this.done = false; this.held = null; this.probe = null; this.entropyBits = 0; this.meanG = 0;
      this.habitKinds = new Map(); const L = this.pos.legalMoves(); for (let i = 0; i < L.length; i++) this.habitKinds.set(L[i], habitKind(this.pos, L[i]));
    }
    get nodes() { return this.base + (this.search ? this.search.nodes : 0); }
    /* run for about `budget` more positions; returns how many were looked at */
    step(budget) {
      if (this.done) return 0; const s = this.search, n0 = s.nodes; s.step(budget); const used = s.nodes - n0;
      if (this.stage === 'main' || this.stage === 'second') this._harvest();
      if (s.done) this._next(); return used;
    }
    _harvest() {
      const s = this.search, L = s.log;
      for (; this.logPtr < L.length; this.logPtr++) { const e = L[this.logPtr]; if (this.log.length >= LOG_MAX) continue; const kind = e.type === 'best' ? 0 : e.type === 'kept' ? 1 : e.type === 'dropped' ? 2 : 3; this.log.push([kind, e.depth, e.move, e.score, this.base + e.nodes, e.refutation || 0].concat(e.pv.slice(0, PV_MAX))); }
      if (this.stage === 'main' && s.completed > this.seen) { this.seen = s.completed; this._build(s, false); }
    }
    _next() {
      const s = this.search;
      if (this.stage === 'main') {
        this.base += s.nodes; const best = s.best().move, kind = starKind(kindsOf(this.pos.describe(best))); this.stakes = { kind: kind, extended: false, nodesFirst: s.nodes, changedMind: false };
        if (kind && this.sw.stakes) { this.firstBest = best; this.stage = 'second'; if (this.log.length < LOG_MAX) this.log.push([4, 0, 0, 0, this.base, 0]); this.search = new S.Search(this.pos, SEARCH_OPT(this.depthSet, K.STAKES.nodes * K.MAX_NODES)); this.logPtr = 0; this.longer = true; return; }
        this._afterMain(s);
      } else if (this.stage === 'second') {
        this.base += s.nodes; this.stakes = { kind: this.stakes.kind, extended: true, nodesFirst: this.stakes.nodesFirst, changedMind: s.best().move !== this.firstBest }; this._afterMain(s);
      } else if (this.stage === 'epi') {
        this.base += s.nodes; const tab = Observer.table(s, this.Co); this.epi.set(this.cands[this.epiIdx], tab ? infoGain(this.agent.obs.joint, tab.P) : null); this.epiIdx++; this._startEpi();
      } else if (this.stage === 'slowOff') {
        this.base += s.nodes; this.offBest = s.best().move; this.stage = 'slowOn'; this.search = new S.Search(this.pos, SEARCH_OPT(2, K.SLOWFACT_NODES));
      } else if (this.stage === 'slowOn') {
        this.base += s.nodes; if (s.best().move !== this.offBest) this.slowAlt = this.offBest; this._finish();
      }
    }
    _afterMain(s) {
      this.main = s; this.seen = s.completed; this.search = null; this._build(s, false);
      /* 4.5.3: epistemic value for the K.EPI.top moves of lowest risk only */
      this.cands = []; if (this.sw.epi) { const r = this.rowLines.map(function (l, i) { return i; }), R = this.rowLines; r.sort(function (a, b) { return (R[a].risk - R[b].risk) || (a - b); }); for (let i = 0; i < r.length && i < K.EPI.top; i++) this.cands.push(R[r[i]].m); }
      this.epiIdx = 0; this._startEpi();
    }
    _startEpi() {
      while (this.epiIdx < this.cands.length) {
        const m = this.cands[this.epiIdx], p = this.pos.copy(); p.make(m);
        if (p.status().over) { this.epi.set(m, 0); this.epiIdx++; continue; }         /* no reply will come: nothing to learn */
        this.stage = 'epi'; this.search = new S.Search(p, SEARCH_OPT(DEEPEST, K.EPI.nodes)); return;
      }
      if (this.slowDue) { this.stage = 'slowOff'; this.search = new S.Search(this.pos, SEARCH_OPT(2, K.SLOWFACT_NODES, { pawns: 0, shelter: 0 })); return; }
      this._finish();
    }
    /* risk, epistemic value, G, habit and the policy for every legal move, from the rows of a finished depth */
    _build(s, final) {
      const rows = s.scores(), n = rows.length, G = new Array(n), lnE = new Array(n), R = new Array(n), best = clip(rows[0].score);
      for (let i = 0; i < n; i++) {
        const r = rows[i], rk = risk(r.score, this.C), e = final && this.epi.has(r.move) ? this.epi.get(r.move) : null;
        lnE[i] = this.agent.lnE(this.habitKinds.get(r.move), this.sw.habit); G[i] = rk - (e || 0);
        R[i] = { m: r.move, score: r.score, exact: r.exact, why: r.exact ? null : whyDropped(this.pos, r.line), worseBy: best - clip(r.score), risk: rk, epi: e, lnE: lnE[i], p: 0, pv: r.pv.slice(0, PV_MAX), ref: r.exact ? 0 : (r.refutation || 0), row: i };
      }
      const p = policy(G, lnE, this.gamma); let mg = 0; for (let i = 0; i < n; i++) { R[i].p = p[i]; mg += p[i] * G[i]; }
      this.rowLines = R; this.lines = R.slice().sort(function (a, b) { return (b.p - a.p) || (a.row - b.row); });
      this.entropyBits = entropyBits(p); this.meanG = mg; this.depth = s.completed; this.scored = s.considered; this.dropped = s.dropped; this.bestChanges = s.bestChanges; this.version++;
    }
    _finish() {
      this.search = null; this.stage = 'done'; this._build(this.main, true);
      const L = this.lines, R = this.rowLines; let idx = 0;
      if (this.sw.act === 'sample') { let u = this.agent.rng.next01(); for (idx = 0; idx < L.length - 1; idx++) { u -= L[idx].p; if (u < 0) break; } }
      const line = L[idx]; this.held = { line: line, rank: idx + 1 };
      /* a probe: the move leads the policy, is not the move of lowest risk, and would not lead with every epi put to 0 */
      let low = 0, lead0 = 0, best0 = -Infinity; for (let i = 0; i < R.length; i++) { if (R[i].risk < R[low].risk) low = i; const x = R[i].lnE - this.gamma * R[i].risk; if (x > best0) { best0 = x; lead0 = i; } }
      this.probe = (idx === 0 && line.epi > 0 && line.risk > R[low].risk && line.lnE - this.gamma * line.risk < best0) ? { m: line.m, gaveUp: line.risk - R[low].risk, gain: line.epi } : null;
      this.done = true;
    }
  }

  /* ================= one bird watching the other choose (4.5.7) ================= */
  class Watch {
    constructor(agent, pos, Cmover) { this.agent = agent; this.pos = pos.copy(); this.C = Cmover; this.search = new S.Search(this.pos, SEARCH_OPT(DEEPEST, K.MAX_NODES)); this.seen = 0; this.tab = null; this.pred = null; this.version = 0; this.done = this.search.done; }
    get nodes() { return this.search.nodes; }
    step(budget) { if (this.done) return 0; const s = this.search, n0 = s.nodes; s.step(budget); if (s.completed > this.seen) this._refresh(); this.done = s.done; return s.nodes - n0; }
    _refresh() { this.seen = this.search.completed; this.tab = Observer.table(this.search, this.C); this.pred = this.tab ? this.agent.obs.predict(this.tab) : null; this.version++; }
    /* the Guess of section 3.4, without its result */
    guess() {
      const g = { side: this.agent.side, done: this.done, top: [], rest: 1, entropyBits: 0, liveMoves: 1, focus: null, result: null }; if (!this.pred) return g;
      const mix = this.pred.mix, mv = this.tab.moves, ord = mix.map(function (p, i) { return i; }).sort(function (a, b) { return (mix[b] - mix[a]) || (a - b); }); let sum = 0;
      for (let j = 0; j < ord.length && j < 5; j++) { const m = mv[ord[j]]; g.top.push({ uci: C.uci(m), san: sanOf(this.pos, m), from: sq64(m & 127), to: sq64((m >> 7) & 127), p: mix[ord[j]] }); sum += mix[ord[j]]; }
      g.rest = Math.max(0, 1 - sum); g.entropyBits = entropyBits(mix); g.liveMoves = Math.pow(2, g.entropyBits); g.focus = g.top.length ? { from: g.top[0].from, to: g.top[0].to } : null; return g;
    }
    /* the move has come. Returns the Guess.result, and `found` for this bird's own next precision update. */
    land(move) {
      if (this.search.completed > this.seen || !this.pred) this._refresh();
      const r = this.agent.obs.observe(this.tab, this.pred, move), rows = this.search.scores(); let row = null; for (let i = 0; i < rows.length; i++) if (rows[i].move === move) { row = rows[i]; break; }
      const rf = row.exact ? (row.pv.length > 1 ? row.pv[1] : 0) : (row.refutation || 0), st = rf ? stepsFast(this.pos, [move, rf], 2) : [];
      const result = { uci: C.uci(move), san: sanOf(this.pos, move), p: r.p, rank: r.rank, of: r.of, bits: r.bits, hit: r.hit, expected: sanOf(this.pos, r.expected), expectedP: r.expectedP,
        shiftBits: r.shiftBits, accuracyBits: r.accuracyBits, freeBits: r.freeBits, costCp: Math.max(0, clip(rows[0].score) - clip(row.score)), refute: st.length > 1 ? st[1] : null };
      return { result: result, found: -clip(row.score) };
    }
  }

  /* ================= the match: beats, modes, scrubbing, the break (sections 3.2 to 3.5) ================= */
  const hasClock = typeof performance !== 'undefined' && performance && typeof performance.now === 'function';
  const BETWEEN = 'between';                              /* a marker: the point between two moves */
  function validFen(fen) {
    if (typeof fen !== 'string') return null;
    try { const p = new C.Position(fen); if (!Number.isInteger(p.half) || p.half < 0 || p.half > 100 || !Number.isInteger(p.full) || p.full < 1) return null; let k0 = 0, k1 = 0, n = 0; for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const pc = p.board[s]; if (pc) n++; if (pc === C.K) k0++; if (pc === (C.K | 8)) k1++; }
      if (k0 !== 1 || k1 !== 1 || n > 32) return null; if (p.attacked(p.king[p.side ^ 1], p.side)) return null; return p.fen(); } catch (e) { return null; }
  }
  function landingOf(lines, closedOther) { const f = new Float32Array(64); for (let i = 0; i < lines.length; i++) f[sq64((lines[i].m >> 7) & 127)] += lines[i].p; let on = 0; for (let i = 0; i < 64; i++) if (closedOther[i]) on += f[i]; return { landing: f, onClosed: on }; }
  function humanThink(side, legal) { return { side: side, human: true, done: true, depth: 0, nodes: 0, ms: 0, legal: legal, lines: [], scored: 0, dropped: 0, bestChanges: 0, gamma: null, beta: null, beta0: null, prefs: null, C: null,
    entropyBits: null, liveMoves: null, meanG: null, focus: null, log: [], reveal: 0, stakes: { kind: null, extended: false, nodesFirst: 0, changedMind: false }, probe: null, slowFact: null, chosen: null }; }
  function chosenOut(pos, held) { const l = held.line, m = l.m; return { uci: C.uci(m), san: sanOf(pos, m), from: sq64(m & 127), to: sq64((m >> 7) & 127), p: l.p, score: l.score, rank: held.rank, risk: l.risk, epi: l.epi, G: l.risk - (l.epi || 0) }; }
  function probeOut(pos, pr) { return pr ? { uci: C.uci(pr.m), san: sanOf(pos, pr.m), gaveUp: pr.gaveUp, gain: pr.gain } : null; }
  function slowFactOut(pos, alt) { return alt ? { term: 'pawns', altUci: C.uci(alt), altSan: sanOf(pos, alt) } : null; }
  function focusOf(log, reveal) { const e = reveal > 0 ? log[reveal - 1] : null; return e && e.from >= 0 ? { from: e.from, to: e.to } : null; }
  /* the finished thinking of one move in its compact form (4.2 item 8), and back */
  function packThink(th, pub) { return { side: pub.side, depth: th.depth, nodes: th.nodes, ms: pub.ms, legal: th.legal, scored: th.scored, dropped: th.dropped, bestChanges: th.bestChanges, gamma: pub.gamma, beta: pub.beta, beta0: pub.beta0, prefs: pub.prefs,
    ent: th.entropyBits, meanG: th.meanG, lines: packLines(th.lines), log: packLog(th.log), stakes: th.stakes, probe: th.probe, slowAlt: th.slowAlt, held: { i: th.lines.indexOf(th.held.line), rank: th.held.rank } }; }
  function unpackThink(sn, pos) {
    if (sn.human) return humanThink(sn.side, sn.legal);
    const log = unpackLog(sn.log).map(function (e, i) { return logOut(pos, e, i + 1); }), lines = unpackLines(sn.lines);
    return { side: sn.side, human: false, done: true, depth: sn.depth, nodes: sn.nodes, ms: sn.ms, legal: sn.legal, lines: lines.map(function (l) { return lineOut(pos, l); }), scored: sn.scored, dropped: sn.dropped, bestChanges: sn.bestChanges,
      gamma: sn.gamma, beta: sn.beta, beta0: sn.beta0, prefs: sn.prefs, C: K.PREFS[sn.prefs].slice(), entropyBits: sn.ent, liveMoves: Math.pow(2, sn.ent), meanG: sn.meanG, focus: focusOf(log, log.length), log: log, reveal: log.length,
      stakes: Object.assign({}, sn.stakes), probe: probeOut(pos, sn.probe), slowFact: slowFactOut(pos, sn.slowAlt), chosen: chosenOut(pos, { line: lines[sn.held.i], rank: sn.held.rank }) };
  }

  class Match {
    constructor(opts) {
      const o = opts || {}; this._listeners = {}; this._events = []; this._last = null; this._chunk = 500;
      this._sliceMs = o.sliceMs > 0 ? +o.sliceMs : K.SLICE_MS; this._fixed = o.fixedNodes > 0 ? Math.floor(o.fixedNodes) : 0;
      const mode = o.mode === 'play' || o.mode === 'step' ? o.mode : 'watch', ag = o.agent || {};
      this._presets = [0, 1].map(function (s) { const p = o.presets && o.presets[s]; return K.PRESETS[p] ? p : K.DEFAULT_PRESET[s]; });
      this._armed = !!o.guess; this._askOnce = false;
      this.state = { rev: 0, seed: 0, startFen: C.START, mode: mode, human: mode === 'play' ? (o.human === 1 ? 1 : 0) : -1, paused: !!o.paused, speed: K.SPEED[o.speed] ? o.speed : 'calm',
        agent: { epi: ag.epi === undefined ? K.EPI.on : !!ag.epi, habit: ag.habit === undefined ? K.HABIT.on : !!ag.habit, act: ag.act === 'top' ? 'top' : K.ACT, stakes: ag.stakes === undefined ? true : !!ag.stakes },
        head: 0, view: 0, live: true, beat: { name: 'wait', ply: 0, t: 0, ms: 0, dur: Infinity }, toMove: 0, over: false, result: null,
        fen: '', board: null, pieces: [], shelf: [[], []], check: -1, legalNow: 0, last: null, flight: null,
        layers: null, slow: null, clocks: { seconds: 0, moves: 0, cuts: 0 }, stars: [], lifetimes: null, totals: null, counts: null, occasions: [], fields: null,
        think: null, guess: null, minds: [null, null], ask: null, interval: { offeredAt: 0, on: false, taken: 0 }, takeBacksLeft: K.TAKEBACKS, history: [],
        perf: { nodesLastTick: 0, tickMs: 0, searchMsLastMove: 0, nodesPerSecond: 0 } };
      this._start(Number.isFinite(o.seed) ? Math.floor(o.seed) : 20261215, o.fen, null);
    }

    /* ---------- setting up ---------- */
    _start(seed, fen, keep) {
      const st = this.state, f = validFen(fen) || C.START;
      st.seed = seed; st.startFen = f; this._rec = new Rec(f, seed);
      this._agents = [new Agent(0, seed, this._presets[0]), new Agent(1, seed ^ 0x9E3779B9, this._presets[1])];
      if (keep) for (let s = 0; s < 2; s++) { this._agents[s].preset = keep[s].preset; this._agents[s].depth = keep[s].depth; this._agents[s].gammaBase = keep[s].gammaBase; }
      this._hist = []; this._seconds = 0; this._th = null; this._wt = null; this._pubThink = null; this._pubGuess = null; this._landing = null; this._pendMode = null; this._brkPend = false; this._brkLeft = null; this._liveBeat = null; this._parked = false;
      this._step = false; this._overSent = false; this._askOnce = false; this._askAcc = { you: 0, bird: 0, nBird: 0 }; this._revealWant = 0; this._revealAll = false; this._searchMs = 0; this._pendSense = null;
      st.head = 0; st.view = 0; st.live = true; st.flight = null; st.think = null; st.guess = null; st.history = []; st.interval = { offeredAt: 0, on: false, taken: 0 }; st.takeBacksLeft = K.TAKEBACKS;
      this._ask = st.ask = st.mode === 'play' ? this._newAsk() : null;
      this._rec.show(0, st); this._clocks(); this._minds();
      this._snaps = [{ think: null, guess: null, minds: [this._agents[0].save(), this._agents[1].save()], visitor: [this._isHuman(0), this._isHuman(1)], ask: this._askCopy(), askAcc: Object.assign({}, this._askAcc), seconds: 0, landing: null, onClosed: null }];
      st.beat = { name: 'wait', ply: 0, t: 0, ms: 0, dur: Infinity }; this._emit({ type: 'newgame', ply: 0 }); this._between();
    }
    _newAsk() { return { open: false, ply: 0, seeds: K.GUESS.seeds, rows: null, asked: 0, meanYou: null, meanBird: 0 }; }
    _askCopy() { const a = this._ask; return a ? { open: false, ply: a.ply, seeds: a.seeds, rows: a.rows, asked: a.asked, meanYou: a.meanYou, meanBird: a.meanBird } : null; }
    _isHuman(side) { return this.state.mode === 'play' && this.state.human === side; }
    _emit(e) { this._events.push(e); }
    _flush() { const ev = this._events; if (!ev.length) return ev; this._events = []; for (let i = 0; i < ev.length; i++) { const fs = this._listeners[ev[i].type]; if (fs) for (let j = 0; j < fs.length; j++) { try { fs[j](ev[i]); } catch (e) { /* a listener's fault is not the model's */ } } } return ev; }
    _clocks() { const st = this.state; st.clocks = { seconds: this._seconds, moves: st.view, cuts: st.stars.length }; }
    _minds(holdAbout) {
      const st = this.state, mat = st.slow.material;
      for (let s = 0; s < 2; s++) { const m = mindOf(this._agents[s].save(), this._agents[s].surprise, this._isHuman(s), mat[s] - mat[s ^ 1]); if (holdAbout && holdAbout.side === s) m.about = holdAbout.about; st.minds[s] = m; }
    }
    _setBeat(name, dur) {
      const st = this.state, ply = (name === 'await' || name === 'think' || name === 'ask' || name === 'commit' || name === 'move') ? st.head + 1 : name === 'review' ? st.view : st.head;
      st.beat = { name: name, ply: ply, t: 0, ms: 0, dur: dur === undefined ? Infinity : dur };
      this._emit({ type: 'beat', ply: ply, name: name, side: (name === 'sense' || name === 'settle') && st.last ? st.last.side : st.toMove });
    }
    _dur(name) { return K.SPEED[this.state.speed][name]; }

    /* ---------- the point between two moves ---------- */
    _between() {
      const st = this.state; this._parked = false;
      if (this._pendMode) this._applyMode();
      if (st.over) { this._setBeat('over'); if (!this._overSent) { this._overSent = true; this._emit({ type: 'over', ply: st.head, result: st.result }); } return; }
      if (this._brkPend) { this._brkPend = false; this._enterBreak(BETWEEN); return; }
      if ((st.paused || st.mode === 'step') && !this._step) { this._setBeat('wait'); return; }
      this._beginMove();
    }
    _beginMove() {
      const st = this.state, side = st.toMove, other = side ^ 1, pos = this._rec.game.pos, slow = st.slow, human = this._isHuman(side);
      this._th = null; this._wt = null; this._thV = -1; this._wtV = -1; this._logN = 0; this._longerSent = false; this._revealWant = 0; this._revealAll = false; this._doneMs = -1; this._r0 = 0; this._revealAcc = 0; this._searchMs = 0;
      this._setBeat(human ? 'await' : 'think', human ? Infinity : this._dur('think')[1]);
      if (human) { this._pubThink = humanThink(side, st.legalNow); }
      else {
        const a = this._agents[side], t = a.beginChoice(slow), sc = slow.scene[side];
        this._emit({ type: 'trust', ply: st.head + 1, side: side, trust: Object.assign({}, t) });
        this._th = new Thinker(a, pos, sc.C, slow.scene[other].C, Object.assign({}, st.agent), a.ownMoves % 4 === 0);
        const p = humanThink(side, this._th.legal); p.human = false; p.done = false; p.gamma = t.gamma; p.beta = t.beta; p.beta0 = t.beta0; p.prefs = sc.prefs; p.C = sc.C.slice(); p.entropyBits = 0; p.liveMoves = 1; p.meanG = 0; this._pubThink = p;
      }
      if (!this._isHuman(other)) this._wt = new Watch(this._agents[other], pos, slow.scene[side].C);
      this._pubGuess = this._wt ? this._wt.guess() : null;
      st.think = this._pubThink; st.guess = this._pubGuess; st.fields.landing = null; st.fields.landingOnClosed = null; this._landing = null; this._minds();
    }

    /* ---------- thinking, in slices ---------- */
    _work() {
      const th = this._th && !this._th.done ? this._th : null, wt = this._wt && !this._wt.done ? this._wt : null; let nodes = 0;
      if (th || wt) {
        if (this._fixed) { let left = this._fixed; while (left > 0 && ((th && !th.done) || (wt && !wt.done))) { if (th && !th.done) { const u = th.step(Math.min(left, 2000)); nodes += u; left -= Math.max(1, u); } if (left > 0 && wt && !wt.done) { const u = wt.step(Math.min(left, 2000)); nodes += u; left -= Math.max(1, u); } } }
        else {
          const t0 = hasClock ? performance.now() : 0, slice = (this._dt || 16) > 24 ? Math.max(this._sliceMs, Math.min(12, 0.3 * this._dt)) : this._sliceMs;   /* on a slow device the frame is long, so the slice grows with it; at full speed it is the set slice */ let n = this._chunk, t1 = t0;
          for (;;) { if (th && !th.done) nodes += th.step(n); if (wt && !wt.done) nodes += wt.step(n); if (!((th && !th.done) || (wt && !wt.done)) || !hasClock) break; t1 = performance.now(); if (t1 - t0 >= slice) break; }
          if (hasClock) { t1 = performance.now(); const ms = t1 - t0, p = this.state.perf; this._searchMs += ms; p.tickMs = ms; if (ms > 0.5) { p.nodesPerSecond = Math.round(nodes / ms * 1000); this._chunk = Math.max(100, Math.min(4000, Math.round(nodes / ms * slice / 4))); } }
        }
      }
      this.state.perf.nodesLastTick = nodes; this._sync();
    }
    /* copy what the deliberations have reached into the state */
    _sync() {
      const st = this.state, th = this._th, wt = this._wt, pt = this._pubThink, pos = this._rec.game.pos;
      if (th && pt && !pt.human) {
        pt.nodes = th.nodes;
        if (th.version !== this._thV) { this._thV = th.version; pt.lines = th.lines.map(function (l) { return lineOut(pos, l); }); pt.depth = th.depth; pt.scored = th.scored; pt.dropped = th.dropped; pt.bestChanges = th.bestChanges;
          pt.entropyBits = th.entropyBits; pt.liveMoves = Math.pow(2, th.entropyBits); pt.meanG = th.meanG;
          const lf = landingOf(th.lines, st.fields.closed[th.agent.side ^ 1]); this._landing = lf; if (st.live) { st.fields.landing = lf.landing; st.fields.landingOnClosed = lf.onClosed; } }
        while (this._logN < th.log.length) { pt.log.push(logOut(pos, th.log[this._logN], this._logN + 1)); this._logN++; }
        pt.stakes = Object.assign({}, th.stakes);
        if (th.longer && !this._longerSent) { this._longerSent = true; this._emit({ type: 'longer', ply: st.head + 1, side: pt.side, kind: th.stakes.kind }); }
        if (th.done && !pt.done) { pt.done = true; pt.ms = st.beat.ms; this._doneMs = st.beat.ms; this._r0 = pt.reveal; st.perf.searchMsLastMove = this._searchMs; th.agent.noteScore(th.main.best().score); if (st.live) this._minds(); }
      }
      if (wt && (wt.version !== this._wtV || (wt.done && !this._pubGuess.done))) { this._wtV = wt.version; this._pubGuess = wt.guess(); if (st.live && st.beat.name !== 'sense' && st.beat.name !== 'settle') st.guess = this._pubGuess; }
    }
    _reveal(dt) {
      const st = this.state, pt = this._pubThink, th = this._th, b = st.beat, L = pt.log.length, sp = K.SPEED[st.speed], r0 = pt.reveal; let r = r0;
      if (this._revealAll) { if (th.done) r = L; }
      else if (sp.reveal > 0) { b.dur = Infinity; this._revealAcc += dt * sp.reveal / 1000; while (this._revealAcc >= 1 && r < L) { r++; this._revealAcc -= 1; } if (this._revealAcc > 1) this._revealAcc = 1; }
      else {
        const least = this._least(), most = sp.think[1];
        if (!th.done) r = most > 0 ? Math.max(r, Math.min(L, Math.floor(L * b.ms / most))) : r;
        else { const end = Math.max(least, this._doneMs); r = b.ms >= end ? L : Math.max(r, Math.min(L, Math.floor(this._r0 + (L - this._r0) * (b.ms - this._doneMs) / (end - this._doneMs)))); }
        b.dur = th.done ? Math.max(least, this._doneMs) : Math.max(most, b.ms);
      }
      if (r > this._revealWant) this._revealWant = r;
      this._setReveal(r);
      b.t = b.dur === Infinity || !(b.dur > 0) ? (b.dur === Infinity ? 0 : 1) : Math.min(1, b.ms / b.dur);
    }
    _setReveal(r) { const pt = this._pubThink; if (r === pt.reveal) return; pt.reveal = r; pt.focus = focusOf(pt.log, r); if (r > 0) this._emit({ type: 'line', ply: this.state.head + 1, entry: pt.log[r - 1] }); }
    _least() { return K.SPEED[this.state.speed].think[0] * (this._th && this._th.stakes.extended ? K.STAKES.think : 1); }
    _thinkOver() { const th = this._th, pt = this._pubThink; return th.done && (!this._wt || this._wt.done) && this.state.beat.ms >= this._least() && pt.reveal === pt.log.length; }
    _askDue() { const st = this.state; return st.mode === 'play' && st.human >= 0 && !this._isHuman(st.toMove) && (this._askOnce || (this._armed && (this._agents[st.toMove].ownMoves + 1) % K.GUESS.every === 0)); }
    _endThink() {
      const st = this.state;
      if (this._askDue()) { this._askOnce = false; const a = this._ask || this._newAsk(); this._ask = st.ask = { open: true, ply: st.head + 1, seeds: K.GUESS.seeds, rows: null, asked: a.asked, meanYou: a.meanYou, meanBird: a.meanBird }; this._setBeat('ask'); this._emit({ type: 'ask', ply: st.head + 1, side: st.toMove }); return; }
      this._commit();
    }
    _commit() {
      const st = this.state, th = this._th, pt = this._pubThink, pos = this._rec.game.pos;
      pt.chosen = chosenOut(pos, th.held); pt.probe = probeOut(pos, th.probe); pt.slowFact = slowFactOut(pos, th.slowAlt);
      this._setBeat('commit', this._dur('commit')); this._emit({ type: 'chosen', ply: st.head + 1, side: pt.side, chosen: pt.chosen, probe: pt.probe, slowFact: pt.slowFact });
    }
    /* the MoveRec of a move that has not landed yet (for state.flight) */
    _preview(m) {
      const g = this._rec.game, pos = g.pos, d = pos.describe(m), id = g.idAt[d.from], pc = g.pieces[id], kinds = kindsOf(d), stp = cheb(d.from, d.to), resets = d.piece === P_ || d.captured > 0;
      return { ply: g.ply + 1, side: d.colour, san: d.san, uci: d.uci, id: id, type: d.piece, from: d.from, to: d.to, takenId: d.captured ? g.idAt[d.capturedAt] : -1, takenAt: d.capturedAt, takenType: d.captured, promo: d.promo,
        castle: d.rookFrom >= 0 ? { rookId: g.idAt[d.rookFrom], rookFrom: d.rookFrom, rookTo: d.rookTo } : null, step: stp, kinds: kinds, canUndo: kinds.length === 0, resetsCounter: resets, counter: resets ? 0 : pos.half + 1,
        check: /[+#]$/.test(d.san), mate: /#$/.test(d.san), travel: pc.travel + stp, net: cheb(pc.origin, d.to) };
    }
    _startFlight(m) { this._flightMove = m; this.state.flight = { rec: this._preview(m), t: 0 }; this._setBeat('move', this._dur('move')); }

    /* ---------- a move lands: everything is worked out here, at once (3.3) ---------- */
    _land() {
      const st = this.state, m = this._flightMove, side = st.toMove, other = side ^ 1, pos = this._rec.game.pos, th = this._th, wt = this._wt, pt = this._pubThink, mover = this._agents[side], hk = habitKind(pos, m);
      let landed = null, oldAbout = null;
      if (wt) { while (!wt.done) wt.step(1e9); oldAbout = st.minds[other].about; landed = wt.land(m); this._agents[other].watched(landed.result, landed.found); this._pubGuess = Object.assign(wt.guess(), { done: true, result: landed.result }); }
      const lineP = th ? th.held.line : null, out = this._rec.push(m), rec = out.rec, k = this._rec.ply;
      mover.played(th, rec, hk);
      st.head = k; st.view = k; st.live = true; st.flight = null; const sn = this._rec.show(k, st);
      if (this._landing) { st.fields.landing = this._landing.landing; st.fields.landingOnClosed = this._landing.onClosed; }
      const row = { ply: k, side: side, san: rec.san, uci: rec.uci, canUndo: rec.canUndo, resetsCounter: rec.resetsCounter, counter: rec.counter, band: sn.layers.band, left: sn.layers.left,
        bits: landed ? landed.result.bits : null, pWatcher: landed ? landed.result.p : null, pOwn: lineP ? lineP.p : null, risk: lineP ? lineP.risk : null, epi: lineP ? lineP.epi : null, G: lineP ? lineP.risk - (lineP.epi || 0) : null,
        gamma: th ? pt.gamma : null, gamma0: th ? 1 / pt.beta0 : null, extended: th ? th.stakes.extended : false, nodes: th ? th.nodes : 0, scored: th ? th.scored : 0, dropped: th ? th.dropped : 0, liveMoves: th ? pt.liveMoves : 0, held: sn.held };
      this._hist.push(row); st.history = this._hist.slice();
      this._clocks(); this._minds(wt ? { side: other, about: oldAbout } : null);
      this._snaps[k] = { think: th ? packThink(th, pt) : { human: true, side: side, legal: pt.legal }, guess: this._pubGuess, minds: [this._agents[0].save(), this._agents[1].save()], visitor: [this._isHuman(0), this._isHuman(1)],
        ask: this._askCopy(), askAcc: Object.assign({}, this._askAcc), seconds: this._seconds, landing: this._landing ? this._landing.landing : null, onClosed: this._landing ? this._landing.onClosed : null };
      this._emit({ type: 'move', ply: k, rec: rec, by: th ? 'bird' : 'visitor' });
      if (out.star) this._emit({ type: 'star', ply: k, star: out.star });
      if (out.cut) this._emit({ type: 'cut', ply: k, kind: out.cut.kind, stretch: out.cut.stretch });
      if (out.band) { this._emit({ type: 'band', ply: k, from: out.band.from, to: out.band.to }); if (!st.interval.offeredAt) { st.interval = { offeredAt: k, on: st.interval.on, taken: st.interval.taken }; this._emit({ type: 'interval', ply: k, what: 'offer' }); } }
      this._pendSense = landed; this._noWatch = !landed; this._th = null; this._wt = null;
      this._setBeat('sense', landed ? this._dur('sense') : 0);
      if (landed) { st.guess = this._pubGuess; this._emit({ type: 'surprise', ply: k, watcher: other, result: landed.result }); }
    }
    _startSettle() {
      const st = this.state, landed = this._pendSense; this._pendSense = null;
      this._setBeat('settle', landed ? this._dur('settle') : 0);
      if (landed) { this._minds(); const w = st.last.side ^ 1; this._emit({ type: 'belief', ply: st.head, watcher: w, about: st.minds[w].about }); }
    }
    _endBeat(name) {
      if (name === 'commit') this._startFlight(this._th.held.line.m);
      else if (name === 'move') this._land();
      else if (name === 'sense') this._startSettle();
      else if (name === 'settle') { this._step = false; this._snaps[this.state.head].seconds = this._seconds; this._between(); }
    }
    /* finish a move that is under way at once, as at speed instant (seek in the middle of a move, 3.3) */
    _finishMoveNow() {
      let guard = 0;
      while (guard++ < 6) { const n = this.state.beat.name; if (n === 'commit' || n === 'move' || n === 'sense') this._endBeat(n); else if (n === 'settle') { this._step = false; this._snaps[this.state.head].seconds = this._seconds; this._parked = true; return; } else return; }
    }

    /* ---------- the frame ---------- */
    tick(nowMs) {
      const st = this.state; let dt = this._last === null ? 0 : nowMs - this._last; this._last = nowMs; if (!(dt >= 0)) dt = 0; if (dt > 250) dt = 16; this._dt = dt;
      let name = st.beat.name;
      if (name === 'break' || name === 'review' || name === 'wait' || name === 'over') return this._flush();
      if (st.paused && !this._step) {
        /* frozen. Only the showing of a slow-time deliberation may go on, one line at a time (next) or all at once (finishThinking). */
        if (name === 'think' && this._th && (this._revealAll || this._revealWant > this._pubThink.reveal)) {
          const pt = this._pubThink; if (!this._th.done && (this._revealAll || pt.log.length < this._revealWant)) this._work();
          if (this._revealAll) { if (this._th.done) this._setReveal(pt.log.length); } else { const r = Math.min(this._revealWant, pt.log.length); if (this._th.done && r < this._revealWant) this._revealWant = r; this._setReveal(r); }
          st.rev++;
        }
        return this._flush();
      }
      this._seconds += dt / 1000; st.clocks.seconds = this._seconds;
      let worked = false, guard = 0;
      for (;;) {
        if (++guard > 40) break;
        const b = st.beat; name = b.name;
        if (!worked && (name === 'think' || name === 'await' || (name === 'move' && this._wt && !this._wt.done))) { this._work(); worked = true; }
        if (name === 'think') { b.ms += dt; const d = dt; dt = 0; this._reveal(d); if (this._thinkOver()) { this._endThink(); continue; } break; }
        if (name === 'await' || name === 'ask') { b.ms += dt; dt = 0; break; }
        if (name === 'commit' || name === 'move' || name === 'sense' || name === 'settle') {
          b.dur = (name === 'sense' || name === 'settle') && this._noWatch ? 0 : this._dur(name);
          b.ms += dt; dt = 0; b.t = b.dur > 0 ? Math.min(1, b.ms / b.dur) : 1; if (st.flight) st.flight.t = b.t;
          if (b.ms >= b.dur) { if (name === 'move' && this._wt && !this._wt.done) break; this._endBeat(name); continue; }
          break;
        }
        break;
      }
      st.rev++; return this._flush();
    }

    /* ---------- commands ---------- */
    setPaused(p) { const st = this.state; p = !!p; st.rev++; if (st.paused === p) return true; st.paused = p; if (!p && st.beat.name === 'wait' && st.live) this._between(); return true; }
    setSpeed(s) { if (!K.SPEED[s]) return false; this.state.speed = s; this.state.rev++; return true; }
    setMode(mode, human) {
      if (mode !== 'watch' && mode !== 'play' && mode !== 'step') return false; const st = this.state, h = mode === 'play' ? (human === 1 ? 1 : 0) : -1; st.rev++;
      this._pendMode = { mode: mode, human: h }; const n = st.beat.name;
      if (n === 'wait' || n === 'over' || n === 'await') { this._applyMode(); if (n !== 'over') { this._th = null; this._wt = null; this._between(); } }
      return true;
    }
    _applyMode() {
      const st = this.state, p = this._pendMode; this._pendMode = null; if (!p) return; const was = [this._isHuman(0), this._isHuman(1)];
      st.mode = p.mode; st.human = p.human; this._ask = p.mode === 'play' ? (this._ask || this._newAsk()) : null; if (st.live) st.ask = this._ask;
      for (let s = 0; s < 2; s++) if (was[s] !== this._isHuman(s)) { this._agents[s].prev = null; this._agents[s].found = null; }
      this._minds();
    }
    next() {
      const st = this.state, n = st.beat.name; if (n === 'break' || n === 'review' || n === 'over' || n === 'await' || n === 'ask') return false; st.rev++;
      if (n === 'think' && st.speed === 'slow' && this._th && this._pubThink && !(this._th.done && this._pubThink.reveal >= this._pubThink.log.length)) { this._revealWant = this._pubThink.reveal + 1; if (!st.paused || this._step) this._revealAcc = 1; return true; }
      if (n === 'wait') { this._step = true; this._between(); return true; }
      if (st.paused && !this._step) { this._step = true; return true; }
      return false;
    }
    finishThinking() { const st = this.state; if (st.beat.name !== 'think' || !this._th) return false; this._revealAll = true; st.rev++; return true; }
    seek(ply) {
      const st = this.state; if (st.beat.name === 'break' || !Number.isInteger(ply) || ply < 0) return false;
      const n = st.beat.name; if (ply > st.head + ((n === 'commit' || n === 'move') ? 1 : 0)) return false;
      if (n === 'commit' || n === 'move' || n === 'sense' || n === 'settle') this._finishMoveNow();
      if (ply > st.head) return false; st.rev++;
      if (ply === st.head) { if (st.beat.name === 'review') return this.resume(); if (this._parked) this._between(); return true; }
      if (st.beat.name !== 'review') this._liveBeat = this._parked ? BETWEEN : st.beat;
      this._showPast(ply); this._emit({ type: 'seek', ply: ply, view: ply }); return true;
    }
    _showPast(k) {
      const st = this.state, sn = this._snaps[k]; this._rec.show(k, st); st.view = k; st.live = false; st.flight = null;
      if (k > 0) { const pos = new C.Position(this._rec.fens[k - 1]); st.think = unpackThink(sn.think, pos); st.guess = sn.guess; } else { st.think = null; st.guess = null; }
      st.fields.landing = sn.landing; st.fields.landingOnClosed = sn.onClosed;
      const mat = st.slow.material; for (let s = 0; s < 2; s++) st.minds[s] = mindOf(sn.minds[s], this._agents[s].surprise, sn.visitor[s], mat[s] - mat[s ^ 1]);
      st.ask = sn.ask ? Object.assign({}, sn.ask) : (st.mode === 'play' ? this._newAsk() : null);
      st.clocks = { seconds: sn.seconds, moves: k, cuts: st.stars.length };
      st.beat = { name: 'review', ply: k, t: 0, ms: 0, dur: Infinity }; this._emit({ type: 'beat', ply: k, name: 'review', side: st.toMove });
    }
    resume() {
      const st = this.state; if (st.beat.name !== 'review') return false; st.rev++;
      this._rec.show(st.head, st); st.view = st.head; st.live = true; this._clocks(); this._minds(); st.ask = this._ask;
      const lb = this._liveBeat; this._liveBeat = null; this._emit({ type: 'seek', ply: st.head, view: st.head });
      if (lb === BETWEEN || !lb) { const sn = this._snaps[st.head]; st.think = st.head > 0 ? unpackThink(sn.think, new C.Position(this._rec.fens[st.head - 1])) : null; st.guess = st.head > 0 ? sn.guess : null; st.fields.landing = sn.landing; st.fields.landingOnClosed = sn.onClosed; this._between(); return true; }
      st.beat = lb; st.think = this._pubThink; st.guess = this._pubGuess; const sn = this._snaps[st.head];
      if (lb.name === 'wait' || lb.name === 'over') { st.think = st.head > 0 ? unpackThink(sn.think, new C.Position(this._rec.fens[st.head - 1])) : null; st.guess = st.head > 0 ? sn.guess : null; st.fields.landing = sn.landing; st.fields.landingOnClosed = sn.onClosed; }
      else if (this._landing) { st.fields.landing = this._landing.landing; st.fields.landingOnClosed = this._landing.onClosed; }
      if (this._pendMode && (lb.name === 'wait' || lb.name === 'over' || lb.name === 'await')) { this._applyMode(); if (lb.name !== 'over') { this._th = null; this._wt = null; this._between(); } }
      else if (lb.name === 'wait' && !st.paused && st.mode !== 'step') this._between();
      return true;
    }
    branch() {
      const st = this.state; if (st.beat.name !== 'review' || st.view >= st.head) return false; st.rev++;
      const k = st.view, sn = this._snaps[k];
      this._rec = Rec.replay(st.startFen, st.seed, this._rec.recs, k); this._snaps.length = k + 1; this._hist.length = k; st.history = this._hist.slice();
      const snaps = this._snaps, getPrev = function (ply) { const t = snaps[ply] && snaps[ply].think; if (!t || t.human) return null; const L = unpackLines(t.lines); return prevOf(L, L[t.held.i].score); };
      for (let s = 0; s < 2; s++) this._agents[s].load(sn.minds[s], getPrev);
      this._askAcc = Object.assign({}, sn.askAcc); this._seconds = sn.seconds; this._th = null; this._wt = null; this._liveBeat = null; this._overSent = false; this._step = false; this._pendSense = null; this._landing = sn.landing ? { landing: sn.landing, onClosed: sn.onClosed } : null;
      st.head = k; st.view = k; st.live = true; this._rec.show(k, st); st.fields.landing = sn.landing; st.fields.landingOnClosed = sn.onClosed; this._clocks(); this._minds();
      this._ask = st.ask = st.mode === 'play' ? (sn.ask ? Object.assign({}, sn.ask) : this._newAsk()) : null;
      this._emit({ type: 'newgame', ply: k }); this._between(); return true;
    }
    newGame(o) {
      const st = this.state; o = o || {}; st.rev++; const keep = this._agents.map(function (a) { return { preset: a.preset, depth: a.depth, gammaBase: a.gammaBase }; });
      this._start(Number.isFinite(o.seed) ? Math.floor(o.seed) : st.seed, o.fen !== undefined && o.fen !== null ? o.fen : st.startFen, keep); return true;
    }
    setPreset(side, name) { if ((side !== 0 && side !== 1) || !this._agents[side].setPreset(name)) return false; this.state.rev++; if (this.state.live) this._minds(); return true; }
    setBird(side, o) { if ((side !== 0 && side !== 1) || !this._agents[side].setBird(o)) return false; this.state.rev++; if (this.state.live) this._minds(); return true; }
    setAgent(o) { if (!o || typeof o !== 'object') return false; const a = Object.assign({}, this.state.agent); if (o.epi !== undefined) a.epi = !!o.epi; if (o.habit !== undefined) a.habit = !!o.habit; if (o.act === 'sample' || o.act === 'top') a.act = o.act; if (o.stakes !== undefined) a.stakes = !!o.stakes; this.state.agent = a; this.state.rev++; return true; }

    /* the visitor's moves */
    _awaiting() { const st = this.state; return st.mode === 'play' && st.live && st.beat.name === 'await' && this._isHuman(st.toMove); }
    legalFrom(sq) {
      if (!this._awaiting() || !(sq >= 0 && sq < 64)) return []; const pos = this._rec.game.pos, L = pos.legalMoves(), out = [];
      for (let i = 0; i < L.length; i++) { const m = L[i]; if (sq64(m & 127) !== sq) continue; const d = pos.describe(m); out.push({ to: d.to, uci: d.uci, capture: d.captured > 0, promo: d.promo > 0, kinds: kindsOf(d) }); }
      return out;
    }
    play(uci) {
      const st = this.state, bad = (why) => { this._emit({ type: 'illegal', ply: st.head + 1, uci: String(uci), why: why }); st.rev++; return false; };
      if (st.over) return bad('game over'); if (!this._awaiting()) return bad('not your turn');
      const pos = this._rec.game.pos, m = moveFromUci(pos, uci);
      if (!m) { const u = typeof uci === 'string' ? uci.toLowerCase() : '', tmp = [], n = pos.gen(tmp, false); for (let i = 0; i < n; i++) { const x = C.uci(tmp[i]); if (x === u || (u.length === 4 && x === u + 'q')) return bad('king would be in check'); } return bad('no such move'); }
      st.rev++; this._startFlight(m); return true;
    }
    takeBack() {
      const st = this.state; if (!this._awaiting() || st.takeBacksLeft <= 0 || st.head < 2) return false;
      this._liveBeat = st.beat; this._showPast(st.head - 2); this.branch(); st.takeBacksLeft--; this._emit({ type: 'takeback', ply: st.head, view: st.view }); return true;
    }

    /* "Guess my move" (4.8) */
    armGuess(b) { this._armed = !!b; this.state.rev++; return true; }
    askNow() { this._askOnce = true; this.state.rev++; return true; }
    guess(seeds) {
      const st = this.state; if (st.beat.name !== 'ask' || !seeds || typeof seeds !== 'object') return false;
      const th = this._th, pos = this._rec.game.pos, n = th.lines.length, byUci = new Map(); for (let i = 0; i < n; i++) byUci.set(C.uci(th.lines[i].m), th.lines[i]);
      let sum = 0, bestU = null, bestN = 0; const keys = Object.keys(seeds);
      for (let i = 0; i < keys.length; i++) { const v = seeds[keys[i]]; if (!Number.isInteger(v) || v < 0 || !byUci.has(keys[i])) return false; sum += v; if (v > bestN) { bestN = v; bestU = keys[i]; } }
      if (sum !== K.GUESS.seeds) return false;
      const played = C.uci(th.held.line.m), rows = [], row = (u, s) => { const l = byUci.get(u), m = l.m; return { uci: u, san: sanOf(pos, m), from: sq64(m & 127), to: sq64((m >> 7) & 127), seeds: s, pBird: l.p, bitsYou: -Math.log((s + 1 / n) / (K.GUESS.seeds + 1)) / LN2, bitsBird: -Math.log(l.p) / LN2, played: u === played }; };
      keys.filter(function (u) { return seeds[u] > 0; }).sort(function (a, b) { return seeds[b] - seeds[a]; }).forEach(function (u) { rows.push(row(u, seeds[u])); });
      let pr = null; for (let i = 0; i < rows.length; i++) if (rows[i].played) pr = rows[i]; if (!pr) { pr = row(played, 0); rows.push(pr); }
      const acc = this._askAcc, bird = this._agents[st.toMove]; acc.you += pr.bitsYou; if (bird.surprise.length) { acc.bird += bird.surprise[bird.surprise.length - 1]; acc.nBird++; }
      const asked = st.ask.asked + 1; this._ask = st.ask = { open: false, ply: st.ask.ply, seeds: K.GUESS.seeds, rows: rows, asked: asked, meanYou: acc.you / asked, meanBird: acc.nBird ? acc.bird / acc.nBird : 0 };
      st.rev++; this._emit({ type: 'guessed', ply: st.head + 1, rows: rows, hit: bestU === played }); this._commit(); return true;
    }
    guessSkip() { const st = this.state; if (st.beat.name !== 'ask') return false; this._ask = st.ask = Object.assign({}, st.ask, { open: false }); st.rev++; this._commit(); return true; }

    /* the break (4.8): the model only stops the clocks */
    setBreak(on) {
      const st = this.state, n = st.beat.name; st.rev++;
      if (on) { if (n === 'break' || this._brkPend) return true; if (n === 'wait' || n === 'await' || n === 'think' || n === 'over' || n === 'review') this._enterBreak(st.beat); else this._brkPend = true; return true; }
      if (this._brkPend) { this._brkPend = false; return true; }
      if (n !== 'break') return true;
      const left = this._brkLeft; this._brkLeft = null; st.interval = { offeredAt: st.interval.offeredAt, on: false, taken: st.interval.taken }; this._emit({ type: 'interval', ply: st.head, what: 'end' });
      if (left === BETWEEN) this._between(); else { st.beat = left; this._emit({ type: 'beat', ply: left.ply, name: left.name, side: st.toMove }); if (left.name === 'wait' && !st.paused && st.mode !== 'step' && st.live) this._between(); }
      return true;
    }
    _enterBreak(left) {
      const st = this.state; this._brkLeft = left; const ply = left === BETWEEN ? st.head : left.ply;
      st.beat = { name: 'break', ply: ply, t: 0, ms: 0, dur: Infinity }; st.interval = { offeredAt: st.interval.offeredAt, on: true, taken: st.interval.taken + 1 };
      this._emit({ type: 'beat', ply: ply, name: 'break', side: st.toMove }); this._emit({ type: 'interval', ply: st.head, what: 'start' });
    }

    /* read-only helpers */
    record() { return this._rec.recs.slice(); }
    fenAt(ply) { return this._rec.fens[ply]; }
    pgn() { const r = this._rec.recs, out = []; let first = true; for (let i = 0; i < r.length; i++) { const no = Math.floor((i + this._startSide()) / 2) + 1; if (r[i].side === 0) out.push(no + '.'); else if (first) out.push(no + '...'); first = false; out.push(r[i].san); } const res = this._rec.snaps[r.length].result.code; if (res !== '*') out.push(res); return out.join(' '); }
    _startSide() { return this._rec.snaps[0].toMove; }
    on(type, fn) { (this._listeners[type] = this._listeners[type] || []).push(fn); return true; }
    off(type, fn) { const a = this._listeners[type]; if (!a) return false; const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); return i >= 0; }
    /* bytes held for scrubbing (test 22): typed arrays by their length in bytes, the rest by its length as JSON */
    snapshotBytes() {
      let bytes = 0; const seen = new Set();
      const walk = function (v) { if (v === null || typeof v !== 'object') { bytes += v === undefined ? 0 : String(v).length + 1; return; } if (seen.has(v)) { bytes += 4; return; } seen.add(v); if (ArrayBuffer.isView(v)) { bytes += v.byteLength; return; } if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) walk(v[i]); bytes += 2; return; } const ks = Object.keys(v); for (let i = 0; i < ks.length; i++) { bytes += ks[i].length + 3; walk(v[ks[i]]); } };
      walk(this._snaps); walk(this._rec.snaps); walk(this._rec.fens); walk(this._hist); return bytes;
    }
  }
  function createMatch(opts) { return new Match(opts); }

  /* ================= the one global ================= */
  const BBCore = { K: K, util: util, Position: C.Position, Search: S.Search, Game: O.Game, Observer: Observer, Agent: Agent,
                   create: typeof createMatch === 'function' ? createMatch : null,
                   _: { C: C, S: S, O: O, Rec: Rec, Thinker: Thinker, Watch: Watch, sanOf: sanOf, stepsFast: stepsFast, slowOf: slowOf, lineOut: lineOut, logOut: logOut, mindOf: mindOf, aboutOf: aboutOf, moveFromUci: moveFromUci, kindsOf: kindsOf, KINDS: KINDS, packLog: packLog, unpackLog: unpackLog } };
  if (typeof module !== 'undefined' && module.exports) module.exports = BBCore;
  root.BBCore = BBCore;
})(typeof window !== 'undefined' ? window : globalThis);
