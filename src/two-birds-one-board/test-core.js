/* Two Birds, One Board: test-core.js (engineer A). Node, no browser.
   The bets are in BETS.md, written before the first run. This file prints raw results, PASS or FAIL, and never hides a failure.
   Usage:  node test-core.js                 every section
           node test-core.js rules search    only the sections named
   Sections: rules search pure mock match agent beliefs top invariants cost
   Other files may require() this one for the invariant checker (makeChecker); nothing runs then. */
'use strict';
const path = require('path');
const B = require(path.join(__dirname, 'core.js'));
const K = B.K, U = B.util, C = B._.C, S = B._.S, Position = B.Position;
let fail = 0, pass = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('  FAIL', msg); } return !!c; };
const bet = (name, c, detail) => { console.log((c ? 'PASS ' : 'FAIL ') + name + (detail ? ' | ' + detail : '')); if (c) pass++; else fail++; return !!c; };
const clone = o => structuredClone(o);
const near = (a, b, e) => Math.abs(a - b) <= e;
const sum = a => a.reduce((x, y) => x + y, 0);

/* ---------- helpers ---------- */
/* play a match by calling tick with made-up time. onTick(match, events) is called after every tick. Stops when stop() is true, the game is over, or maxPly moves are in. */
function play(m, o) {
  o = o || {}; let t = o.t0 || 0; const dt = o.dt || 16, maxTicks = o.maxTicks || 5e6;
  for (let i = 0; i < maxTicks; i++) {
    t += dt; const ev = m.tick(t); if (o.onTick) o.onTick(m, ev, t);
    if (o.stop && o.stop(m, ev)) break; if (m.state.beat.name === 'over') break; if (o.maxPly && m.state.head >= o.maxPly && (m.state.beat.name === 'think' || m.state.beat.name === 'await' || m.state.beat.name === 'wait') ) break;
  }
  return t;
}
const fast = o => B.create(Object.assign({ seed: 20261215, speed: 'instant', fixedNodes: 1e9 }, o || {}));
const rowKey = r => [r.ply, r.uci, r.bits === null ? 'n' : r.bits.toFixed(12), r.risk === null ? 'n' : r.risk.toFixed(12), r.gamma === null ? 'n' : r.gamma.toFixed(12), r.nodes].join(':');
const gameKey = m => m.state.history.map(rowKey).join(' ');
/* positions from seeded random play, with their history kept (Position objects) */
function randomPositions(n, seed, minPly, maxPly) {
  const rnd = C.mulberry32(seed), out = [];
  while (out.length < n) { const p = new Position(), want = minPly + rnd() % (maxPly - minPly + 1); let i = 0; for (; i < want; i++) { const L = p.legalMoves(); if (!L.length || p.status().over) break; p.make(L[rnd() % L.length]); } if (i === want && !p.status().over && p.legalMoves().length > 1) out.push(p); }
  return out;
}
function fixityFromFen(fen) {
  const rows = fen.split(' ')[0].split('/'), g = []; for (const r of rows) { const line = []; for (const ch of r) { if (ch >= '1' && ch <= '8') for (let i = 0; i < +ch; i++) line.push(''); else line.push(ch); } g.push(line); }
  let pawns = 0, blocked = 0;                              /* g[0] is rank 8 */
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const c = g[r][f]; if (c !== 'P' && c !== 'p') continue; pawns++; const ar = c === 'P' ? r - 1 : r + 1; if (ar >= 0 && ar < 8 && (g[ar][f] === 'P' || g[ar][f] === 'p')) blocked++; }
  return pawns ? blocked / pawns : 0;
}
function pointsFromFen(fen) { const v = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, out = [0, 0]; for (const ch of fen.split(' ')[0]) { const l = ch.toLowerCase(); if (v[l] !== undefined) out[ch === l ? 1 : 0] += v[l]; } return out; }

/* ---------- the invariant checker (BETS.md sections 3, 4 and 6), used here and by selfplay.js ---------- */
function makeChecker() {
  const c = { moves: 0, thinks: 0, watched: 0, viol: {}, notes: [] }; const bad = (k, why) => { c.viol[k] = (c.viol[k] || 0) + 1; if (c.notes.length < 40) c.notes.push(k + ': ' + why); };
  let prevCounter = 0, prevPawnKey = null, prevClosed = null, prevAbout = [null, null], prevPrefs = null, prevMat = null;
  c.reset = () => { prevCounter = 0; prevPawnKey = null; prevClosed = null; prevAbout = [null, null]; prevPrefs = null; prevMat = null; };
  c.onTick = (m, ev) => {
    const st = m.state;
    /* 38: a bird's belief changes only at a belief event for the other's move */
    for (let s = 0; s < 2; s++) { const j = JSON.stringify(st.minds[s].about.joint); if (prevAbout[s] !== null && j !== prevAbout[s] && st.live) { if (!ev.some(e => (e.type === 'belief' && e.watcher === s) || e.type === 'newgame' || e.type === 'seek')) bad('38', 'belief of ' + s + ' changed with no belief event at move ' + st.head); } prevAbout[s] = j; }
    for (const e of ev) {
      if (e.type === 'chosen') {
        const th = st.think; if (!th || th.side !== e.side || !th.chosen) { bad('state', 'no think at chosen'); continue; } c.thinks++;
        let sp = 0, low = 0, lead0 = 0, best0 = -Infinity;
        th.lines.forEach((l, i) => { sp += l.p; if (l.G !== l.risk - (l.epi || 0)) bad('23', 'G'); if (!(l.risk >= 0)) bad('23', 'risk'); if (!(l.epi === null || l.epi >= 0)) bad('23', 'epi'); if (l.epi !== null && l.epi > Math.log(15) + 1e-9) bad('23', 'epi above ln 15');
          if (!near(l.q[0] + l.q[1] + l.q[2], 1, 1e-9) || l.q[0] < 0 || l.q[1] < 0 || l.q[2] < 0) bad('23', 'q'); if (l.risk < th.lines[low].risk) low = i; const x = l.lnE - th.gamma * l.risk; if (x > best0) { best0 = x; lead0 = i; } });
        if (!near(sp, 1, 1e-9)) bad('10', 'policy sums to ' + sp); if (th.lines.length !== th.legal) bad('state', 'lines ' + th.lines.length + ' legal ' + th.legal);
        const ci = th.lines.findIndex(l => l.uci === th.chosen.uci);
        if (th.probe) { const cl = th.lines[ci]; if (!(cl.risk > th.lines[low].risk)) bad('32', 'probe is a lowest-risk move'); if (!(cl.lnE - th.gamma * cl.risk < best0)) bad('32', 'probe would lead with epi at 0'); }
        /* 31 */ const want = th.stakes.kind !== null && st.agent.stakes; if (th.stakes.extended !== want) bad('31', 'extended ' + th.stakes.extended + ' kind ' + th.stakes.kind); if (th.stakes.extended && !(th.nodes > th.stakes.nodesFirst)) bad('31', 'nodes');
        /* 29 */ const tr = st.minds[th.side].trust, fx = fixityFromFen(st.fen), f = Math.min(1.5, Math.max(0.75, 0.75 + fx)); if (!tr || !near(tr.fixity, fx, 1e-12) || !near(tr.factor, f, 1e-12) || !near(tr.gamma0, st.minds[th.side].gammaBase * f, 1e-9)) bad('29', 'factor'); if (tr && !(tr.beta >= tr.beta0 / 4 - 1e-15 && tr.beta <= tr.beta0 * 4 + 1e-15 && tr.gamma > 0 && Number.isFinite(tr.gamma))) bad('clamp', 'beta ' + tr.beta);
        if (th.gamma !== tr.gamma) bad('state', 'think.gamma is not trust.gamma');
      }
      if (e.type === 'surprise') {
        const r = e.result, g = st.guess; c.watched++; if (!(Number.isFinite(r.bits) && r.bits >= 0)) bad('11', 'bits ' + r.bits); if (!near(r.freeBits, r.bits, 1e-9)) bad('33', 'free ' + r.freeBits + ' bits ' + r.bits); if (!(r.shiftBits >= 0)) bad('33', 'shift'); if (!(r.accuracyBits <= 0)) bad('33', 'accuracy');
        if (g) { const s2 = sum(g.top.map(x => x.p)) + g.rest; if (!near(s2, 1, 1e-9)) bad('10', 'guess sums to ' + s2); if (r.hit !== (g.top[0].uci === r.uci)) bad('state', 'hit'); }
      }
      if (e.type === 'belief') { const a = e.about; for (const tab of [a.joint, Object.values(a.depth), Object.values(a.gamma)]) { if (!near(sum(tab), 1, 1e-9)) bad('12', 'table sums to ' + sum(tab)); if (tab.some(x => x === 0 || x === 1)) bad('12', 'an entry is exactly 0 or 1'); } }
      if (e.type === 'move') {
        c.moves++; const rec = e.rec;
        for (const p of st.pieces) { if (p.type === 1 && p.travel !== p.net) bad('1', 'pawn ' + p.id); if (p.surplus !== p.travel - p.net || p.surplus < 0) bad('2', 'piece ' + p.id); }
        const T = { travel: 0, net: 0, pawnTravel: 0, pawnNet: 0 }; for (const p of st.pieces) { T.travel += p.travel; T.net += p.net; if (p.born === 1 && p.type === 1) { T.pawnTravel += p.travel; T.pawnNet += p.net; } }
        const tt = st.totals; if (tt.travel !== T.travel || tt.net !== T.net || tt.surplus !== T.travel - T.net || tt.pawnTravel !== T.pawnTravel || tt.pawnNet !== T.pawnNet || tt.pieceTravel !== T.travel - T.pawnTravel || tt.pieceNet !== T.net - T.pawnNet) bad('3', 'totals');
        if (rec.resetsCounter ? st.layers.counter !== 0 : st.layers.counter !== prevCounter + 1) bad('4', 'counter ' + st.layers.counter + ' after ' + prevCounter); prevCounter = st.layers.counter;
        if ((st.layers.counter === 0) !== rec.resetsCounter) bad('4', 'counter 0');
        if (sum(st.occasions) !== st.view) bad('5', 'occasions');
        const L = st.lifetimes; if (!(L.position.mean <= L.pawns.mean + 1e-12 && L.position.mean <= L.material.mean + 1e-12 && L.material.mean <= L.pieces.mean + 1e-12 && L.pieces.mean <= L.band.mean + 1e-12)) bad('6', 'lifetimes');
        const cl = Array.from(st.fields.closed[0]).join('') + Array.from(st.fields.closed[1]).join(''); if (prevPawnKey !== null && cl !== prevClosed && st.layers.pawnKey === prevPawnKey) bad('7', 'closed changed'); prevPawnKey = st.layers.pawnKey; prevClosed = cl;
        if (st.fields.withPawns > st.fields.withoutPawns) bad('8', 'held'); if (st.shelf[0].length + st.shelf[1].length !== st.counts.captures) bad('9', 'shelf');
        if (!(st.stars.length === st.counts.cannotUndo && st.counts.cannotUndo === st.clocks.cuts)) bad('34', 'stars'); if (rec.canUndo !== (rec.kinds.length === 0)) bad('state', 'canUndo');
        /* 30 */ const mat = pointsFromFen(st.fen); for (let s = 0; s < 2; s++) { const d = mat[s] - mat[s ^ 1], w = d >= 3 ? 'ahead' : d <= -3 ? 'behind' : 'level'; if (st.slow.scene[s].prefs !== w || st.slow.material[s] !== mat[s]) bad('30', 'prefs'); }
        if (st.history.length !== st.head || st.history[st.head - 1].uci !== rec.uci) bad('state', 'history');
        if (st.flight !== null) bad('state', 'flight after landing');
      }
    }
  };
  return c;
}
if (require.main !== module) { module.exports = { makeChecker, play, fixityFromFen }; return; }

const want = process.argv.slice(2), run = n => !want.length || want.indexOf(n) >= 0, T0 = Date.now();
const section = n => console.log('\n=== ' + n + ' ===');

/* =================== rules =================== */
if (run('rules')) {
  section('rules (R1 to R3)');
  const T = [['start', C.START, [20, 400, 8902, 197281]], ['kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862, 4085603]], ['pos3', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238, 674624]],
    ['pos4', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467, 422333]], ['pos5', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379, 2103487]], ['pos6', 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', [46, 2079, 89890]]];
  let total = 0, allPerft = true; const t0 = Date.now();
  for (const [name, fen, exp] of T) { const p = new Position(fen), got = exp.map((_, i) => p.perft(i + 1)); got.forEach(g => total += g); const good = got.join() === exp.join(); allPerft = allPerft && good; console.log('  perft', name.padEnd(9), good ? 'ok  ' : 'BAD ', got.join(' ')); ok(p.fen() === fen, 'FEN round trip ' + name); }
  bet('R1 perft equals the published table', allPerft && total === 7804515, total + ' leaf positions in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  const f0 = fail;
  function walk(p, d) { if (!d) return; for (const m of p.legalMoves()) { const f = p.fen(), k = p.key(), pk = p.pawnKey(); p.make(m); const lo = p.hLo, hi = p.hHi, plo = p.pLo, phi = p.pHi; p._rehash(); ok(lo === p.hLo && hi === p.hHi && plo === p.pLo && phi === p.pHi, 'incremental hash ' + f); walk(p, d - 1); p.unmake(); ok(p.fen() === f && p.key() === k && p.pawnKey() === pk, 'unmake ' + f); } }
  for (const [name, fen] of T) walk(new Position(fen), name === 'pos3' ? 3 : 2);
  function playSan(fen, moves) { const p = new Position(fen); for (const s of moves.split(' ').filter(Boolean)) { const m = p.parseMove(s); if (!m) throw new Error('illegal ' + s); p.make(m); } return p; }
  let p = playSan(C.START, 'f3 e5 g4 Qh4'), st = p.status(); ok(st.reason === 'checkmate' && st.result === '0-1', "Fool's mate");
  { const q = playSan(C.START, 'f3 e5 g4'); ok(q.san(q.parseMove('d8h4')) === 'Qh4#', 'mate mark'); }
  st = new Position('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').status(); ok(st.reason === 'stalemate' && st.result === '1/2-1/2', 'stalemate');
  p = playSan(C.START, 'Nf3 Nf6 Ng1 Ng8'); ok(p.repetitions() === 2 && !p.status().over, 'second standing is not the end'); p = playSan(C.START, 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1'); ok(!p.status().over, 'not yet the third'); p.make(p.parseMove('Ng8')); ok(p.repetitions() === 3 && p.status().reason === 'threefold repetition', 'third standing');
  p = playSan(C.START, 'Nf3 Nf6 Rg1 Rg8 Rh1 Rh8 Ng1 Ng8'); ok(p.repetitions() === 1, 'a lost castling right makes it a new position');
  p = new Position('8/8/4k3/8/8/3RK3/8/8 w - - 99 80'); ok(!p.status().over, 'counter 99'); p.make(p.parseMove('Rd4')); ok(p.status().reason === 'fifty-move rule', 'counter 100');
  p = new Position('8/8/4k3/8/8/3RK3/7p/8 w - - 99 80'); p.make(p.parseMove('Rd2')); p.make(p.parseMove('h1=Q')); ok(p.half === 0, 'a pawn move sets the counter back');
  for (const [f, w] of [['8/8/4k3/8/8/4K3/8/8 w - - 0 1', true], ['8/8/4k3/8/8/3BK3/8/8 w - - 0 1', true], ['8/8/4k3/8/8/3NK3/8/8 w - - 0 1', true], ['8/8/4kb2/8/8/3BK3/8/8 w - - 0 1', false], ['8/8/2b1k3/8/8/3BK3/8/8 w - - 0 1', true], ['8/8/4k3/8/8/2NNK3/8/8 w - - 0 1', false], ['8/8/4k3/8/8/3RK3/8/8 w - - 0 1', false], ['8/8/4k3/8/7P/4K3/8/8 w - - 0 1', false]]) ok(new Position(f).insufficientMaterial() === w, 'insufficient ' + f);
  p = playSan(C.START, 'e4 a6 e5 d5'); ok(p.fen().split(' ')[3] === 'd6', 'en passant square'); { const m = p.parseMove('exd6'); ok(m && C.mFlag(m) === C.F_EP, 'en passant SAN'); p.make(m); ok(p.pieceAt(C.sq64(C.sqFromName('d5'))) === null, 'en passant takes the pawn off'); }
  p = playSan(C.START, 'e4 e5'); ok(p.fen().split(' ')[3] === '-', 'no en passant square when no pawn can take');
  p = playSan(C.START, 'e4 e5 Nf3 Nc6 Bc4 Bc5'); ok(p.san(p.parseMove('e1g1')) === 'O-O', 'castle SAN'); p.make(p.parseMove('O-O')); ok(p.fen() === 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4', 'castle FEN');
  p = new Position('8/P7/8/8/8/8/8/k6K w - - 0 1'); ok(p.san(p.parseMove('a7a8q')) === 'a8=Q+', 'promotion SAN'); ok(p.legalMoves().length === 7, 'four promotions and three king moves');
  p = new Position('4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1'); ok(p.san(p.parseMove('b1d2')) === 'Nbd2', 'file disambiguation');
  p = new Position('4k3/8/8/R7/8/8/8/R3K3 w - - 0 1'); ok(p.san(p.parseMove('a1a3')) === 'R1a3', 'rank disambiguation');
  p = new Position('1k6/8/8/8/4Q2Q/8/8/K6Q w - - 0 1'); ok(p.san(p.parseMove('h4e1')) === 'Qh4e1', 'full disambiguation');
  p = new Position('4k3/8/8/8/4r3/8/4N3/4K1N1 w - - 0 1'); ok(p.san(p.parseMove('g1f3')) === 'Nf3', 'a pinned knight needs no disambiguation');
  p = new Position('4k3/8/8/8/8/5r2/8/R3K2R w KQ - 0 1'); ok(!p.parseMove('O-O') && !!p.parseMove('O-O-O'), 'no castling through an attacked square');
  const rnd = C.mulberry32(7); let plies = 0, sanChecks = 0, sanDiff = 0; const reasons = {};
  for (let g = 0; g < 200; g++) { const q = new Position(); let n = 0, s; while (!(s = q.status()).over && n < 1000) { const L = q.legalMoves(), seen = new Set(); for (const m of L) { const sn = q.san(m); ok(!seen.has(sn), 'duplicate SAN'); seen.add(sn); ok(q.parseMove(sn) === m, 'SAN round trip ' + sn); if (B._.sanOf(q, m) !== sn) sanDiff++; sanChecks++; } q.make(L[rnd() % L.length]); n++; } ok(s.over, 'game ended'); reasons[s.reason] = (reasons[s.reason] || 0) + 1; plies += n; }
  bet('R2 named cases and SAN round trip', fail === f0, '200 random games, ' + plies + ' moves, ' + sanChecks + ' SAN round trips, endings ' + JSON.stringify(reasons));
  bet('R3 quick SAN equals the engine\'s SAN', sanDiff === 0, sanDiff + ' differences in ' + sanChecks);
}

/* =================== search =================== */
if (run('search')) {
  section('search (S-A to S-F)');
  const fens = [C.START, 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10'];
  const rnd = C.mulberry32(11), posList = fens.map(f => new Position(f));
  for (let g = 0; g < 6; g++) { const p = new Position(), n = 12 + 8 * g; for (let i = 0; i < n && !p.status().over; i++) { const L = p.legalMoves(); p.make(L[rnd() % L.length]); } if (!p.status().over) posList.push(p); }
  const key = rows => rows.map(r => C.uci(r.move) + ':' + r.score).sort().join(' ');
  let f0 = fail, nA = 0;
  for (const p of posList) for (let d = 1; d <= 3; d++) { const a = new S.Search(p, { maxDepth: d, useTT: false, nullMove: false, margin: Infinity }).run(), b = S.referenceScore(p, d); ok(key(a.scores(d)) === key(b), 'A depth ' + d + ' ' + p.fen()); nA++; }
  bet('S-A exact agreement with plain minimax', fail === f0, nA + ' position-depths');
  f0 = fail; for (const p of posList.slice(0, 6)) { const a = new S.Search(p, { maxDepth: 4 }).run(), b = new S.Search(p, { maxDepth: 4 }); while (!b.step(137)); ok(JSON.stringify(a.byDepth) === JSON.stringify(b.byDepth) && a.nodes === b.nodes, 'B ' + p.fen()); }
  bet('S-B slicing changes nothing', fail === f0, 'step(137) against one run, depth 4, 6 positions');
  f0 = fail; let dropped = 0, exact = 0;
  for (const p of posList) { const full = new S.Search(p, { maxDepth: 3, useTT: false, nullMove: false, margin: Infinity }).run(), m = new S.Search(p, { maxDepth: 3, useTT: false, nullMove: false, margin: 300 }).run(), Tm = new Map(full.scores().map(r => [r.move, r.score])), best = full.scores()[0].score;
    for (const r of m.scores()) { const t = Tm.get(r.move); if (r.exact) { exact++; ok(t === r.score, 'C exact'); } else { dropped++; ok(t <= r.score && t <= best - 300, 'C dropped'); } } }
  bet('S-C every dropped line is truly 300 worse', fail === f0, exact + ' kept, ' + dropped + ' dropped');
  f0 = fail;
  const mate = (fen, moves, w, depth) => { const p = new Position(fen); for (const s of (moves || '').split(' ').filter(Boolean)) p.make(p.parseMove(s)); const b = new S.Search(p, { maxDepth: depth }).run().best(); ok(p.san(b.move) === w && b.score > S.MATE_BOUND, 'D wanted ' + w + ' got ' + p.san(b.move)); };
  mate(C.START, 'f3 e5 g4', 'Qh4#', 2); mate('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', '', 'Ra8#', 2); mate('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', '', 'Qxf7#', 2);
  { const p = new Position('7k/8/8/8/8/8/R7/1R4K1 w - - 0 1'), b = new S.Search(p, { maxDepth: 4 }).run().best(); ok(b.score === S.MATE - 3, 'D mate in 2, score ' + b.score); }
  bet('S-D mates found', fail === f0, 'three mates in one, one mate in two');
  let close = 0; const diffs = [];
  for (const p of posList) { const a = new S.Search(p, { maxDepth: 4, useTT: false, nullMove: false, margin: Infinity }).run(), b = new S.Search(p, { maxDepth: 4 }).run(), d = Math.abs(a.best().score - b.best().score); diffs.push(d + (a.best().move === b.best().move ? '=' : '!')); if (d <= 50) close++; }
  bet('S-E shipped search close to exact search at depth 4', close >= 10, close + ' of ' + posList.length + ' within 50; differences ' + diffs.join(' '));
  { const s = new S.Search(new Position(), { maxDepth: 3 }).run(), rows = s.scores(), G = rows.map(r => U.risk(r.score, K.PREFS.level)), pol = U.policy(G, null, 16); bet('S-F the policy sums to 1', near(sum(pol), 1, 1e-9) && U.entropyBits(pol) >= 0, 'start position, precision 16: entropy ' + U.entropyBits(pol).toFixed(3) + ' bits over ' + pol.length + ' moves'); }
  /* the pawn-shelter switch added for 4.6.3 leaves the evaluation as the prototype had it when it is on */
  { let same = true; for (const p of posList) { const a = S.evaluate(p, S.STYLE), b = S.evaluate(p, { material: 1, pst: 1, pawns: 1, king: 1, mobility: 1 }); if (a !== b) same = false; } bet('the shelter weight defaults to the prototype\'s value', same, ''); }
}

/* =================== pure functions =================== */
if (run('pure')) {
  section('pure functions (24, 26b, 28)');
  { let mono = true; const worst = {}; for (const k of Object.keys(K.PREFS)) { let prev = Infinity, rise = 0; for (let v = -3000; v <= 3000; v += 50) { const r = U.risk(v, K.PREFS[k]); if (!(r < prev)) { mono = false; rise++; } if (!(r >= 0)) mono = false; prev = r; } worst[k] = rise; }
    bet('24 risk falls as the value rises, for each set of preferences', mono, 'steps on which it did not fall: ' + JSON.stringify(worst) + '; level set at -300, 0, 300, 3000: ' + [-300, 0, 300, 3000].map(v => U.risk(v, K.PREFS.level).toFixed(2)).join(', ')); }
  { const w = U.wdl(0); console.log('  the curve at 0: win ' + w[0].toFixed(3) + ', draw ' + w[1].toFixed(3) + ', loss ' + w[2].toFixed(3) + '; at +100: win ' + U.wdl(100)[0].toFixed(3)); }
  /* 28 */
  { const T = K.TRUST, v = [50, 0, -100, -250, -400], G = v.map(x => U.risk(x, K.PREFS.level)), lnE = v.map(() => 0), b0 = 1 / 16;
    const a = U.trustUpdate(G, lnE, v, -250, b0, T, { trace: true }), b = U.trustUpdate(G, lnE, v, 50, b0, T, { trace: true });
    bet('28a a forecast that fails by 300 lowers the precision', a.gamma < 16, 'gamma ' + a.gamma.toFixed(3) + ' from 16, err ' + a.err.toFixed(4));
    bet('28b a forecast that holds does not lower it', b.gamma >= 16, 'gamma ' + b.gamma.toFixed(4) + ', err ' + b.err.toExponential(2));
    const hi = U.trustUpdate([0, 5], [0, 0], [0, 3000], 3000, b0, T, { trace: true }), lo = U.trustUpdate([0, 5], [-100, 0], [0, 3000], 0, b0, T, { trace: true });
    const inClamp = r => r.trace.every(x => x >= b0 / T.clamp - 1e-18 && x <= b0 * T.clamp + 1e-18) && r.gamma > 0 && Number.isFinite(r.gamma);
    bet('28c beta stays in its clamp at every step', inClamp(a) && inClamp(b) && inClamp(hi) && inClamp(lo), 'err forced to ' + hi.err.toFixed(2) + ' gives gamma ' + hi.gamma.toFixed(2) + '; err forced to ' + lo.err.toFixed(2) + ' gives gamma ' + lo.gamma.toFixed(2) + ' (clamp 4 to 64)');
    const c = U.trustUpdate([1, 1.2, 1.5], [0, 0, 0], [50, 0, -100], 0, 1, T, { trace: true }), fp = 1 + c.err;
    bet('28d sixteen steps reach the fixed point beta0 + err', Math.abs(c.beta - fp) < 1e-3 && c.trace.every(x => x > 0.25 && x < 4), 'beta ' + c.beta.toFixed(6) + ', beta0 + err ' + fp.toFixed(6));
    const rnd = C.mulberry32(5), r01 = () => rnd() / 4294967296; let worstD = 0, neg = 0;
    for (let t = 0; t < 50; t++) { const nk = 15, n = 3 + rnd() % 30; let b = Array.from({ length: nk }, r01), z = sum(b); b = b.map(x => x / z); const P = []; for (let k = 0; k < nk; k++) { let row = Array.from({ length: n }, () => Math.pow(r01(), 3)), zz = sum(row); P.push(row.map(x => x / zz)); }
      const mix = new Array(n).fill(0); for (let k = 0; k < nk; k++) for (let i = 0; i < n; i++) mix[i] += b[k] * P[k][i]; let mi = 0; for (let k = 0; k < nk; k++) for (let i = 0; i < n; i++) { const j = b[k] * P[k][i]; if (j > 0) mi += j * Math.log(j / (b[k] * mix[i])); }
      const g = U.infoGain(b, P); worstD = Math.max(worstD, Math.abs(g - mi)); if (g < 0) neg++; }
    bet('28e infoGain is the mutual information', worstD < 1e-12 && neg === 0, 'largest difference ' + worstD.toExponential(2) + ' on 50 random tables; point mass gives ' + U.infoGain([1, 0, 0], [[0.5, 0.5], [1, 0], [0, 1]])); }
  /* 26b */
  { const P = randomPositions(50, 77, 14, 44); let good = 0, ties = 0, least = 1;
    for (const p of P) { const rows = new S.Search(p, { maxDepth: 3, maxNodes: K.MAX_NODES, margin: K.MARGIN }).run().scores(), G = rows.map(r => U.risk(r.score, K.PREFS.level)), pol = U.policy(G, null, 1e6); if (G[1] === G[0]) { ties++; continue; } least = Math.min(least, pol[0]); if (pol[0] > 0.999) good++; }
    bet('26b with precision 10^6 the policy sits on the search\'s best move', good + ties === 50, good + ' of ' + (50 - ties) + ' positions (' + ties + ' exact ties aside), least weight ' + least.toFixed(6));
    const copy = K.DEPTHS.length * K.GAMMAS.length === 15 && K.LAPSE === 1 / 50 && K.FORGET === 1 / 20 && K.GUESS.seeds === 4 && K.GUESS.every === 6 && K.STAKES.nodes === 2 && K.STAKES.think === 1.6 && K.TRUST.lo === 0.75 && K.TRUST.hi === 1.5 && K.TRUST.clamp === 4 && K.TAKEBACKS === 1 && K.EPI.top === 4 && K.COUNTER_MAX === 100 && K.REPEAT_MAX === 3 && K.PREF_GAP === 3 && K.MARGIN === 300;
    bet('26b the settings that fixed copy restates are as K has them', copy, 'fifteen kinds, a fiftieth, a twentieth, four seeds, every sixth, twice, 1.6, 0.75, 1.5, clamp 4, one take-back, four moves'); }
  { bet('K is frozen', Object.isFrozen(K) && Object.isFrozen(K.SPEED.calm) && Object.isFrozen(K.PREFS.level), ''); }
}

/* =================== the mock states =================== */
if (run('mock')) {
  section('mock-state.js');
  const M = require(path.join(__dirname, 'mock-state.js'));
  const want14 = ['start-think', 'knight-flight', 'sense-big', 'middle', 'promotion', 'castling', 'pawn-stakes', 'probe', 'trust-low', 'ask', 'await', 'night', 'over', 'break-2'];
  bet('mock: the fourteen named states are there', want14.every(n => M.get(n) && M.get(n).state && M.get(n).aux), M.names.length + ' states: ' + M.names.join(', '));
  bet('mock: K deep-equals BBCore.K', JSON.stringify(M.K) === JSON.stringify(K) && M.K.SPEED.slow.think[1] === Infinity, '');
  const f0 = fail; const keys0 = Object.keys(B.create({ paused: true }).state).sort().join();
  for (const n of M.names) { const s = M.states[n];
    ok(Object.keys(s).sort().join() === keys0, n + ': top-level fields'); ok(s.stars.length === s.counts.cannotUndo && s.clocks.cuts === s.stars.length, n + ': stars'); ok(sum(s.occasions) === s.view, n + ': occasions');
    if (s.think && s.think.lines.length) { ok(near(sum(s.think.lines.map(l => l.p)), 1, 1e-9), n + ': policy sums to 1'); for (const l of s.think.lines) ok(l.G === l.risk - (l.epi || 0), n + ': G'); }
    if (s.guess) ok(near(sum(s.guess.top.map(x => x.p)) + s.guess.rest, 1, 1e-9), n + ': guess sums to 1'); if (s.guess && s.guess.result) ok(near(s.guess.result.freeBits, s.guess.result.bits, 1e-9), n + ': freeBits');
    for (const mind of s.minds) { ok(near(sum(mind.about.joint), 1, 1e-9), n + ': belief sums to 1'); if (mind.trust) ok(mind.trust.beta >= mind.trust.beta0 / 4 - 1e-12 && mind.trust.beta <= mind.trust.beta0 * 4 + 1e-12, n + ': clamp'); }
    for (const p of s.pieces) ok(p.surplus === p.travel - p.net && p.surplus >= 0 && (p.type !== 1 || p.travel === p.net), n + ': piece'); ok(s.history.length === s.head, n + ': history'); }
  const g = n => M.states[n];
  ok(g('start-think').beat.name === 'think' && g('start-think').think.lines.length === 8 && g('start-think').think.lines.filter(l => l.dropped).length === 3 && g('start-think').think.reveal === 5 && g('start-think').think.gamma === 16, 'start-think');
  ok(g('knight-flight').beat.name === 'move' && g('knight-flight').flight.rec.type === 2 && near(g('knight-flight').flight.t, 0.5, 0.05), 'knight-flight'); ok(g('sense-big').beat.name === 'sense' && g('sense-big').guess.result.bits === 4.6, 'sense-big');
  ok(g('middle').shelf[0].length + g('middle').shelf[1].length === 9, 'middle'); ok(g('promotion').flight && g('promotion').flight.rec.promo === 5, 'promotion'); ok(g('castling').flight && g('castling').flight.rec.castle, 'castling');
  ok(g('pawn-stakes').beat.name === 'think' && g('pawn-stakes').think.stakes.extended && g('pawn-stakes').think.stakes.kind === 'pawn move', 'pawn-stakes'); ok(g('probe').beat.name === 'commit' && g('probe').think.probe, 'probe');
  ok(near(g('trust-low').minds[0].trust.gamma, g('trust-low').minds[0].trust.gamma0 / 4, 1e-9) && g('trust-low').minds[0].trust.err > 0, 'trust-low'); ok(g('ask').mode === 'play' && g('ask').beat.name === 'ask' && g('ask').ask.open && g('ask').think.chosen === null, 'ask'); ok(g('ask-rows').ask.rows && g('ask-rows').ask.rows.length >= 3, 'ask-rows');
  ok(g('await').beat.name === 'await' && g('await').human === 0 && g('await').toMove === 0, 'await'); ok(g('night').slow.phase === 1 && g('night').stars.length === 41 && g('night').pieces.filter(p => p.alive).every(p => p.type === 1 || p.type === 6), 'night'); ok(g('over').beat.name === 'over' && g('over').result.reason === 'checkmate', 'over');
  ok(g('break-2').beat.name === 'break' && M.aux['break-2'].brk.dialogue === 2 && M.aux['break-2'].brk.cue.name === 'snap', 'break-2');
  bet('mock: every state passes the invariants of 3.4 and holds what 3.13 names', fail === f0, 'middle: ' + g('middle').stars.length + ' stars, phase ' + g('middle').slow.phase.toFixed(2) + ' (3.13 asked for 14 and 0.4; see BBMock.notes)');
}

/* =================== the match =================== */
if (run('match')) {
  section('the match (16 to 22, 26c, 26d, 34 to 37)');
  /* 16 */
  { const ref = fast(); play(ref, { maxPly: 80 }); const want = ref.state.history.slice(0, 80).map(rowKey).join(' '), out = [];
    const variants = [['fixedNodes 500, instant', { fixedNodes: 500 }, {}], ['fixedNodes 50,000, brisk', { fixedNodes: 50000, speed: 'brisk' }, { dt: 16 }], ['fixedNodes 3,000, calm, with pauses', { fixedNodes: 3000, speed: 'calm' }, { dt: 33, pauses: true }], ['a real 4 ms slice, brisk', { fixedNodes: 0, speed: 'brisk' }, { dt: 16 }], ['slow time, shown line by line', { fixedNodes: 20000, speed: 'slow' }, { dt: 100, maxPly: 12 }]];
    let all = true;
    for (const [name, o, po] of variants) { const m = B.create(Object.assign({ seed: 20261215 }, o)); let n = 0; const mp = po.maxPly || 80;
      play(m, { dt: po.dt, maxPly: mp, onTick: mm => { n++; if (po.pauses) { if (n % 97 === 0) mm.setPaused(true); if (n % 97 === 9) mm.setPaused(false); } } });
      const got = m.state.history.slice(0, mp).map(rowKey).join(' '), same = got === want.split(' ').slice(0, mp).join(' '); all = all && same; out.push(name + ': ' + (same ? 'same' : 'DIFFERENT') + ' (' + n + ' ticks)'); }
    bet('16 the same game at every slice, speed and with pauses', all, 'first 80 moves of seed 20261215; ' + out.join('; ')); }
  /* 17 */
  { const m = B.create({ seed: 7, mode: 'step', speed: 'brisk', fixedNodes: 1e9 }), saved = [clone(m.state)]; let t = 0;
    for (let k = 1; k <= 40; k++) { m.next(); for (let i = 0; i < 400; i++) { t += 50; m.tick(t); if (m.state.beat.name === 'wait' || m.state.beat.name === 'over') break; } saved[k] = clone(m.state); if (m.state.over) break; }
    const skip = ['rev', 'beat', 'view', 'live', 'paused', 'perf', 'head', 'history']; let diffs = [], n = 0;
    const strip = s => { const o = {}; for (const k of Object.keys(s)) if (skip.indexOf(k) < 0) o[k] = s[k]; return JSON.stringify(o, (k, v) => ArrayBuffer.isView(v) ? Array.from(v) : v); };
    for (let k = saved.length - 1; k >= 0; k--) { m.seek(k); n++; const a = strip(m.state), b = strip(saved[k]); if (a !== b) { const A = JSON.parse(a), Bb = JSON.parse(b), keys = Object.keys(A).filter(x => JSON.stringify(A[x]) !== JSON.stringify(Bb[x])); diffs.push('move ' + k + ': ' + keys.join(',')); } ok(m.state.beat.name === 'review' || k === m.state.head, 'beat review'); ok(m.state.stars.length === m.state.counts.cannotUndo && m.state.clocks.cuts === m.state.stars.length, '34 after seek'); }
    bet('17 seek(k) shows the state as it stood at the end of move k', diffs.length === 0, n + ' moves compared' + (diffs.length ? '; differs at ' + diffs.slice(0, 6).join(' | ') : ''));
    ok(m.resume() || true, 'resume'); ok(m.state.live && m.state.view === m.state.head, 'resume goes back to the present'); }
  /* 18 and 34 */
  { const a = fast({ seed: 99 }); play(a, { maxPly: 60 }); const b = fast({ seed: 99 }); play(b, { maxPly: 60 }); const want = a.state.history.slice(0, 60).map(rowKey).join(' ');
    b.seek(30); const okStars = b.state.stars.length === b.state.counts.cannotUndo; b.branch(); const cut = b.state.head === 30 && b.state.history.length === 30 && b.state.stars.length === b.state.counts.cannotUndo; play(b, { maxPly: 60 });
    bet('18 branch at 30 and play on: the same later moves', b.state.history.slice(0, 60).map(rowKey).join(' ') === want && cut && okStars, 'seed 99, moves 31 to 60 ' + (b.pgn() === a.pgn() || b.state.history.slice(0, 60).map(r => r.uci).join() === a.state.history.slice(0, 60).map(r => r.uci).join() ? 'equal' : 'differ'));
    const h1 = a.state.stars.map(s => s.h).join(), c = fast({ seed: 99 }); play(c, { maxPly: 60 }); bet('34 Star.h is the same for the same seed and moves', h1 === c.state.stars.map(s => s.h).join() && a.state.stars.length > 5, a.state.stars.length + ' stars'); }
  /* 19 */
  { const P = randomPositions(200, 1234, 0, 70); let agree = 0, squares = 0;
    for (const p of P) { const m = B.create({ mode: 'play', human: p.side, fen: p.fen(), fixedNodes: 100 }); let same = m.state.beat.name === 'await'; const L = p.legalMoves();
      for (let sq = 0; sq < 64; sq++) { squares++; const got = m.legalFrom(sq).map(x => x.uci).sort().join(), wnt = L.filter(x => C.sq64(x & 127) === sq).map(x => C.uci(x)).sort().join(); if (got !== wnt) same = false; } if (same) agree++; }
    bet('19a legalFrom agrees with the rules', agree === 200, agree + ' of 200 positions, ' + squares + ' squares');
    const why = []; let m = B.create({ mode: 'play', human: 1, fixedNodes: 100 }); m.play('e7e5'); why.push(m.tick(1).filter(e => e.type === 'illegal').map(e => e.why)[0]);
    m = B.create({ mode: 'play', human: 0, fixedNodes: 100 }); m.play('e2e5'); why.push(m.tick(1).filter(e => e.type === 'illegal').map(e => e.why)[0]);
    m = B.create({ mode: 'play', human: 0, fen: '4k3/8/8/8/4r3/8/4N3/4K3 w - - 0 1', fixedNodes: 100 }); const r3 = m.play('e2c3'); why.push(m.tick(1).filter(e => e.type === 'illegal').map(e => e.why)[0]);
    m = B.create({ mode: 'play', human: 0, fen: 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3', fixedNodes: 100 }); m.play('e2e4'); why.push(m.tick(1).filter(e => e.type === 'illegal').map(e => e.why)[0]);
    bet('19b play refuses the four kinds of bad move', why.join('|') === 'not your turn|no such move|king would be in check|game over' && r3 === false, why.join(' | '));
    m = B.create({ mode: 'play', human: 0, seed: 3, speed: 'brisk', fixedNodes: 1e9 }); let sur = null, by = null, t = 0; ok(m.play('e2e4') === true, 'a legal move is accepted'); for (let i = 0; i < 100 && !sur; i++) { t += 50; for (const e of m.tick(t)) { if (e.type === 'surprise') sur = e; if (e.type === 'move') by = e.by; } }
    bet('19c a visitor\'s move gets a surprise in bits', sur && Number.isFinite(sur.result.bits) && sur.result.bits >= 0 && by === 'visitor' && sur.watcher === 1, sur ? 'e4: ' + sur.result.bits.toFixed(2) + ' bits, the Blue Tit gave it ' + (100 * sur.result.p).toFixed(1) + ' per cent' : 'no event');
    /* the bird's reply, watched only by the visitor */
    let rec = null, sense = null; for (let i = 0; i < 400 && !rec; i++) { t += 50; for (const e of m.tick(t)) { if (e.type === 'move' && e.by === 'bird') rec = e; if (e.type === 'surprise' && rec) sense = e; } }
    bet('3.3 a bird\'s move watched only by the visitor has no guess and no bits', rec && m.state.guess === null || (rec && m.state.history[1].bits === null && m.state.history[1].pWatcher === null && !sense), 'row.bits ' + (rec ? m.state.history[1].bits : '?') + ', minds[0].kind ' + m.state.minds[0].kind + ', trust ' + m.state.minds[0].trust); }
  /* 20 */
  { let calls = 0; const pn = performance.now, dn = Date.now; performance.now = function () { calls++; return pn.call(performance); }; Date.now = function () { calls++; return dn.call(Date); };
    const m = B.create({ seed: 5, speed: 'brisk', fixedNodes: 5000 }); play(m, { maxPly: 20, dt: 16 }); performance.now = pn; Date.now = dn;
    bet('20 no clock is read but the argument of tick', calls === 0 && m.state.head >= 20, calls + ' calls to performance.now or Date.now in 20 moves with fixedNodes'); }
  /* 21 */
  { const m = fast({ seed: 11 }); play(m, { maxPly: 30 }); let fn = 0, txt = ''; const walk = v => { if (typeof v === 'function') fn++; else if (v && typeof v === 'object' && !ArrayBuffer.isView(v)) for (const k of Object.keys(v)) walk(v[k]); }; walk(m.state); try { txt = JSON.stringify(m.state); } catch (e) { txt = ''; }
    bet('21 the state survives JSON.stringify and holds no functions', txt.length > 1000 && fn === 0, txt.length + ' characters, ' + fn + ' functions'); }
  /* 22 */
  { let m, seed = 300, tries = 0; do { m = fast({ seed: seed++ , presets: ['wild', 'wild'] }); play(m, { maxPly: 400 }); tries++; } while (m.state.head < 400 && tries < 12);
    const bytes = m.snapshotBytes(), per = bytes / m.state.head; bet('22 snapshots of a 400-move game take under 8 MB', per * 400 < 8e6, m.state.head + ' moves held in ' + (bytes / 1e6).toFixed(2) + ' MB (' + Math.round(per) + ' bytes a move; 400 moves would be ' + (per * 400 / 1e6).toFixed(2) + ' MB)');
    const t0 = Date.now(); for (let k = 0; k <= m.state.head; k += 7) m.seek(k); console.log('  seek: ' + ((Date.now() - t0) / Math.ceil(m.state.head / 7)).toFixed(2) + ' ms each, mean'); }
  /* 26c, 35 */
  { const script = ['e2e4', 'g1f3', 'f1c4', 'd2d3', 'b1c3', 'c1e3', 'd1d2', 'h2h3'];
    const runGame = (how) => { const m = B.create({ mode: 'play', human: 0, seed: 21, speed: 'brisk', fixedNodes: 1e9 }), log = { chosenEarly: 0, chosenInAsk: 0, asks: 0, rows: null, refused: [], hit: null }; let t = 0, n = 0;
      for (let i = 0; i < 4000 && m.state.head < 8; i++) { t += 50; const ev = m.tick(t), st = m.state;
        if (st.beat.name === 'await') { const L = []; for (let s = 0; s < 64; s++) for (const x of m.legalFrom(s)) L.push(x.uci); const u = L.indexOf(script[n]) >= 0 ? script[n] : L[0]; n++; if (how !== 'none' && st.head === 2) m.askNow(); m.play(u); }
        if (st.beat.name === 'ask') { log.asks++; if (st.think.chosen !== null) log.chosenInAsk++; if (ev.some(e => e.type === 'chosen')) log.chosenEarly++;
          if (how === 'guess') { const u0 = st.think.lines[0].uci, u1 = st.think.lines[1].uci; log.refused.push(m.guess({ [u0]: 3 }), m.guess({ [u0]: 2, zz99: 2 }), m.guess({ [u0]: 2.5, [u1]: 1.5 })); const s = {}; s[u0] = 3; s[u1] = 1; const nLegal = st.think.lines.length; log.ok = m.guess(s); log.rows = m.state.ask.rows; log.n = nLegal; log.ask = clone(m.state.ask); for (const e of m.tick(t += 1)) { if (e.type === 'guessed') log.hit = e.hit; if (e.type === 'chosen') log.chosenAfter = true; } }
          else m.guessSkip(); } }
      log.moves = m.state.history.slice(0, 8).map(r => r.uci).join(' '); return log; };
    const g = runGame('guess'), s = runGame('skip'), n = runGame('none');
    bet('26c the held move does not leak in beat ask', g.asks > 0 && g.chosenInAsk === 0 && g.chosenEarly === 0 && g.chosenAfter === true, g.asks + ' ticks in ask, think.chosen null in all of them, the chosen event came with commit');
    const rowsOk = g.rows && g.rows.every(r => near(r.bitsYou, -Math.log2((r.seeds + 1 / g.n) / 5), 1e-12) && near(r.bitsBird, -Math.log2(r.pBird), 1e-12)) && g.rows.filter(r => r.played).length === 1;
    bet('35 guess my move', g.refused.every(x => x === false) && g.ok === true && rowsOk && g.moves === s.moves && g.moves === n.moves && g.ask.asked === 1 && Number.isFinite(g.ask.meanYou), 'three bad seedings refused; ' + (g.rows ? g.rows.length : 0) + ' rows; the game is the same with a guess, with a skip and with no asking: ' + g.moves + '; meanYou ' + (g.ask.meanYou || 0).toFixed(2) + ' bits, meanBird ' + g.ask.meanBird.toFixed(2) + ' bits'); }
  /* 36, 26d */
  { const refM = B.create({ seed: 31, speed: 'brisk', fixedNodes: 1e9 }); play(refM, { dt: 50, maxPly: 24 }); const want = refM.state.history.slice(0, 24).map(rowKey).join(' '), out = []; let all = true, order = true;
    for (const beat of ['think', 'commit', 'move', 'sense', 'settle', 'wait']) {
      const m = B.create({ seed: 31, speed: 'brisk', fixedNodes: 1e9 }); let t = 0, done = false, secs0 = null, secsMoved = false, seq = [];
      for (let i = 0; i < 20000 && m.state.head < 24; i++) { t += 50; if (!done && beat === 'wait' && m.state.head === 6 && !m.state.paused) { m.setPaused(true); m.next(); }
        const ev = m.tick(t); for (const e of ev) if (done === 'pending' || done === 'in') { if (e.type === 'move') seq.push('move'); if (e.type === 'beat' && e.name === 'settle') seq.push('settle'); if (e.type === 'interval') seq.push(e.what); }
        if (!done && m.state.head >= 6 && m.state.beat.name === beat) { m.setBreak(true); done = 'pending'; }
        if (done === 'pending' && m.state.beat.name === 'break') { done = 'in'; secs0 = m.state.clocks.seconds; for (let j = 0; j < 500; j++) { t += 16; m.tick(t); } if (m.state.clocks.seconds !== secs0) secsMoved = true; if (m.state.beat.name !== 'break') secsMoved = true; m.setBreak(false); if (beat === 'wait') m.setPaused(false); done = true; } }
      const same = m.state.history.slice(0, 24).map(rowKey).join(' ') === want && done === true && !secsMoved; all = all && same; out.push(beat + (same ? ' same' : ' DIFFERENT'));
      if (beat === 'move') order = seq.join() === 'move,settle,start' || seq.slice(0, 3).join() === 'move,settle,start';
    }
    bet('36 a break at any beat leaves the game as it was, and no time is counted', all, out.join(', ') + '; 500 ticks in each break');
    bet('26d a break asked for with a piece in the air waits for the move to land', order, 'events after the request: move, settle, then interval start'); }
  /* 37 */
  { const mk = () => { const m = B.create({ mode: 'play', human: 0, seed: 41, speed: 'brisk', fixedNodes: 1e9 }); let t = 0; for (let i = 0; i < 4000; i++) { t += 50; m.tick(t); if (m.state.beat.name === 'await') { if (m.state.head >= 8 && m.state.guess && m.state.guess.done) break; if (m.state.head < 8) { const L = []; for (let s = 0; s < 64; s++) for (const x of m.legalFrom(s)) L.push(x.uci); m.play(L[(m.state.head * 7) % L.length]); } } } return m; };
    const a = mk(), b = mk(); const r1 = a.takeBack(); b.seek(b.state.head - 2); b.branch(); const strip = s => JSON.stringify(Object.assign({}, s, { rev: 0, perf: 0, takeBacksLeft: 0 }), (k, v) => ArrayBuffer.isView(v) ? Array.from(v) : v);
    const same = strip(a.state) === strip(b.state), stars = a.state.stars.length === a.state.counts.cannotUndo && a.state.clocks.cuts === a.state.stars.length, r2 = a.takeBack();
    bet('37 takeBack is seek(head - 2) then branch, once', r1 === true && same && a.state.head === 6 && a.state.takeBacksLeft === 0 && r2 === false && stars, 'head ' + a.state.head + ', beat ' + a.state.beat.name + ', second take-back refused'); }
  /* every event type of 3.5 */
  { const seen = {}; const m = B.create({ mode: 'play', human: 0, seed: 51, speed: 'brisk', fixedNodes: 1e9, guess: true }); let t = 0, brk = 0, tb = false, bad = false;
    for (let i = 0; i < 60000 && m.state.head < 200 && !(m.state.beat.name === 'over' && seen.over); i++) { t += 50; const ev = m.tick(t); for (const e of ev) { seen[e.type] = (seen[e.type] || 0) + 1; if (e.type === 'interval' && e.what === 'offer' && !brk) { m.setBreak(true); brk = 1; } }
      const st = m.state; if (st.beat.name === 'break') { if (++brk > 20) m.setBreak(false); } if (st.beat.name === 'ask') { const s = {}; s[st.think.lines[0].uci] = 4; m.guess(s); }
      if (st.beat.name === 'await') { if (!bad) { m.play('a1a8'); bad = true; } if (st.head === 10 && !tb) { tb = m.takeBack(); continue; } if (st.head === 14 && !seen.seek) { m.seek(5); m.resume(); } const L = []; for (let s = 0; s < 64; s++) for (const x of m.legalFrom(s)) L.push(x); const caps = L.filter(x => x.capture); const pick = (caps.length ? caps : L)[(st.head * 13) % (caps.length ? caps.length : L.length)]; m.play(pick.uci); } }
    const all = ['beat', 'trust', 'line', 'longer', 'chosen', 'ask', 'guessed', 'move', 'star', 'surprise', 'belief', 'cut', 'band', 'interval', 'takeback', 'over', 'illegal', 'seek', 'newgame'], missing = all.filter(x => !seen[x]);
    bet('3.5 every event type is seen in a scripted game', missing.length === 0, 'missing: ' + (missing.join(', ') || 'none') + '; counts ' + JSON.stringify(seen)); }
  /* modes and small commands */
  { const m = B.create({ seed: 61, paused: true, fixedNodes: 1e9, speed: 'instant' }); let t = 0; ok(m.state.beat.name === 'wait' && m.state.think === null, 'starts in wait when paused'); m.tick(t += 16); ok(m.state.head === 0, 'paused: nothing moves');
    m.next(); for (let i = 0; i < 10; i++) m.tick(t += 16); ok(m.state.head === 1 && m.state.beat.name === 'wait', 'next() plays exactly one move, got head ' + m.state.head + ' beat ' + m.state.beat.name);
    ok(m.setSpeed('nope') === false && m.setSpeed('brisk') === true && m.setPreset(0, 'wild') && m.state.minds[0].preset === 'wild' && m.state.minds[0].gammaBase === 4 && m.setPreset(0, 'x') === false, 'setSpeed, setPreset');
    ok(m.setBird(1, { depth: 2, gamma: 8 }) && m.state.minds[1].preset === 'custom' && m.setBird(1, { depth: 5, gamma: 8 }) === false, 'setBird'); ok(m.setAgent({ epi: false }) && m.state.agent.epi === false && m.state.agent.habit === true, 'setAgent');
    m.setMode('play', 1); ok(m.state.mode === 'play' && m.state.human === 1 && m.state.minds[1].kind === 'visitor' && m.state.minds[1].trust === null && m.state.ask !== null, 'setMode play'); m.setPaused(false); for (let i = 0; i < 40; i++) m.tick(t += 50);
    ok(m.state.beat.name === 'await' && m.state.toMove === 1, 'the visitor is asked, beat ' + m.state.beat.name); m.setMode('watch'); ok(m.state.mode === 'watch' && m.state.ask === null && m.state.minds[1].kind === 'agent', 'back to watch');
    ok(m.newGame({ seed: 62 }) && m.state.head === 0 && m.state.seed === 62 && m.state.takeBacksLeft === 1 && m.state.minds[0].preset === 'wild', 'newGame keeps the birds\' settings'); ok(typeof m.pgn() === 'string' && m.fenAt(0) === C.START && m.record().length === 0, 'helpers');
    const bad = B.create({ fen: 'not a fen', paused: true }); ok(bad.state.startFen === C.START, 'a bad FEN is ignored');
    /* slow time: next() shows one line; finishThinking shows the rest */
    const s = B.create({ seed: 63, speed: 'slow', fixedNodes: 1e9 }); let ts = 0; for (let i = 0; i < 12; i++) s.tick(ts += 50); const r0 = s.state.think.reveal; s.next(); s.tick(ts += 1); ok(s.state.think.reveal === r0 + 1, 'slow time: next() shows the next line (' + r0 + ' to ' + s.state.think.reveal + ')'); ok(s.state.beat.name === 'think' && s.state.beat.dur === Infinity, 'slow think is open-ended'); s.finishThinking(); s.tick(ts += 1); ok(s.state.think.reveal === s.state.think.log.length || s.state.beat.name !== 'think', 'finishThinking shows the rest');
    let lines = 0; const s2 = B.create({ seed: 63, speed: 'slow', fixedNodes: 1e9 }); for (let i = 0; i < 100; i++) for (const e of s2.tick((i + 1) * 100)) if (e.type === 'line') lines++; ok(lines >= 38 && lines <= 41, 'slow time shows 4 lines a second: ' + lines + ' in 10 s');
    bet('modes, step, slow time and the small commands', true, 'see any FAIL lines above'); }
  /* 26 (short form here; the 20-game form is section "top") and the flight preview */
  { const m = B.create({ seed: 71, speed: 'brisk', fixedNodes: 1e9 }); let t = 0, flights = 0, same = 0, pre = null; for (let i = 0; i < 6000 && m.state.head < 60; i++) { t += 50; const ev = m.tick(t); if (m.state.flight) pre = JSON.stringify(m.state.flight.rec); for (const e of ev) if (e.type === 'move') { flights++; if (JSON.stringify(e.rec) === pre) same++; } }
    bet('3.4 the record of a move in flight equals the record when it lands', flights === same && flights >= 60, same + ' of ' + flights + ' moves'); }
}

/* =================== the agent on fixed positions =================== */
if (run('agent')) {
  section('the agent on fixed positions (25, 27)');
  const P = randomPositions(50, 4242, 16, 44), sw = { epi: true, habit: true, act: 'sample', stakes: false };
  const think = (p, joint, gb) => { const a = new B.Agent(p.side, 1, 'careful'); if (gb) a.setBird({ depth: 3, gamma: gb }); if (joint) a.obs.joint = joint; const slow = B._.slowOf(p, p.phase24()); a.beginChoice(slow); const th = new B._.Thinker(a, p, slow.scene[p.side].C, slow.scene[p.side ^ 1].C, sw, false); while (!th.done) th.step(1e9); return th; };
  { let worst = 0, worked = 0, flatGood = 0, maxEpi = 0, sumEpi = 0, nEpi = 0; const point = new Array(15).fill(0); point[7] = 1;
    for (const p of P) { const a = think(p, point); for (const l of a.lines) if (l.epi !== null) { worked++; worst = Math.max(worst, Math.abs(l.epi)); }
      const b = think(p, null); let top = 0; for (const l of b.lines) if (l.epi !== null) { top = Math.max(top, l.epi); sumEpi += l.epi; nEpi++; } if (top > 0.01) flatGood++; maxEpi = Math.max(maxEpi, top); }
    bet('25a with a point-mass belief every epistemic value is 0', worst < 1e-12 && worked >= 150, worked + ' values worked out, largest ' + worst.toExponential(2));
    bet('25b with a flat belief some epistemic value is above 0.01 nats', flatGood >= 30, flatGood + ' of 50 positions; mean ' + (sumEpi / nEpi).toFixed(3) + ' nats, largest ' + maxEpi.toFixed(3) + ' (ln 15 = ' + Math.log(15).toFixed(2) + ')'); }
  { let lower = 0, eq = 0; const hs = []; for (const p of P) { const a = think(p, null, 32), b = think(p, null, 2); if (a.entropyBits < b.entropyBits) lower++; else if (a.entropyBits === b.entropyBits) eq++; hs.push(a.entropyBits - b.entropyBits); }
    bet('27 the policy is narrower at precision 32 than at 2', lower === 50, lower + ' of 50 lower, ' + eq + ' equal; mean difference ' + (sum(hs) / 50).toFixed(2) + ' bits'); }
}

/* =================== beliefs: bets 13, 14, 15 (slow) =================== */
if (run('beliefs')) {
  section('beliefs (13, 14, 15)');
  const res = {}; let sB = 0, sH = 0, nB = 0;
  for (const D of [1, 2, 3]) { let hits = 0, short = 0; const tops = [];
    for (let g = 0; g < 12; g++) { const m = fast({ seed: 500 + g }); if (D !== 3) m.setBird(0, { depth: D, gamma: 16 }); let robinMoves = 0;
      play(m, { stop: mm => mm.state.history.filter(r => r.side === 0).length >= 40, onTick: (mm, ev) => { if (D === 3) for (const e of ev) if (e.type === 'surprise') { sB += e.result.bits; nB++; } } });
      robinMoves = m.state.history.filter(r => r.side === 0).length; if (robinMoves < 40) short++; const top = m.state.minds[1].about.top.depth; tops.push(top); if (top === D) hits++;
      if (D === 3) for (let k = 1; k <= m.state.head; k++) { m.seek(k); if (m.state.guess) sH += m.state.guess.entropyBits; } }
    res[D] = hits; bet('13 the watcher names the true depth ' + D, hits >= 8, hits + ' of 12 (top opinions: ' + tops.join(' ') + '; ' + short + ' games ended before 40 moves)'); }
  console.log('  M_BELIEF_HITS (worst of the three depths): ' + Math.min(res[1], res[2], res[3]) + ' of 12');
  try { require('fs').writeFileSync(require('path').join(__dirname, 'test-output', 'beliefs.json'), JSON.stringify({ hits: [res[1], res[2], res[3]], of: 12 })); } catch (e) { console.log('  could not write test-output/beliefs.json'); }
  bet('15 mean surprise is within 15 per cent of the mean entropy of the guess', Math.abs(sB / nB - sH / nB) / (sH / nB) <= 0.15, 'mean surprise ' + (sB / nB).toFixed(3) + ' bits, mean entropy ' + (sH / nB).toFixed(3) + ' bits, ratio ' + (sB / sH).toFixed(3) + ' over ' + nB + ' moves (careful against careful)');
  { let good = 0; const vals = [], before = []; for (let g = 0; g < 12; g++) { const m = fast({ seed: 700 + g }); let switched = false, at40 = null;
      play(m, { maxPly: 100, onTick: mm => { if (!switched && mm.state.head >= 40) { at40 = mm.state.minds[1].about.meanGamma; mm.setPreset(0, 'wild'); switched = true; } } });
      const v = m.state.minds[1].about.meanGamma; vals.push(v.toFixed(1)); before.push(at40 === null ? '-' : at40.toFixed(1)); if (m.state.head >= 100 && v < 11) good++; else if (m.state.head < 100 && v < 11) good++; }
    bet('14 a change from careful to wild is noticed', good >= 8, good + ' of 12 games with meanGamma below 11 at move 100 (or at the end); at move 40: ' + before.join(' ') + '; at the end: ' + vals.join(' ')); }
}

/* =================== 26: with curiosity, habit and the dice off, the bird plays the search's best =================== */
if (run('top')) {
  section('the bare bird (26)');
  let moves = 0, same = 0, games = 0; const diff = [];
  for (let g = 0; g < 20; g++) { const m = B.create({ seed: 900 + g, speed: 'brisk', fixedNodes: 1e9, agent: { epi: false, habit: false, act: 'top' } }); let t = 0, wantMove = null; games++;
    for (let i = 0; i < 40000 && m.state.head < 60 && m.state.beat.name !== 'over'; i++) { t += 50; const ev = m.tick(t);
      for (const e of ev) { if (e.type === 'beat' && e.name === 'think') { const pos = m._rec.game.pos, d = m.state.minds[e.side].depth; let s = new S.Search(pos, { maxDepth: d, maxNodes: K.MAX_NODES, margin: K.MARGIN }).run(); const best = s.best().move, kinds = B._.kindsOf(pos.describe(best)); if (kinds.length) s = new S.Search(pos, { maxDepth: d, maxNodes: 2 * K.MAX_NODES, margin: K.MARGIN }).run(); wantMove = C.uci(s.best().move); }
        if (e.type === 'move') { moves++; if (e.rec.uci === wantMove) same++; else if (diff.length < 5) diff.push('game ' + g + ' move ' + e.ply + ': played ' + e.rec.uci + ', search ' + wantMove); } } } }
  bet('26 with epi off, habit off and act top, the move played is the main search\'s best', moves === same && moves > 500, same + ' of ' + moves + ' moves in ' + games + ' games (the first 60 moves of each)' + (diff.length ? '; ' + diff.join('; ') : ''));
}

/* =================== invariants on whole games =================== */
if (run('invariants')) {
  section('invariants after every move (1 to 12, 23, 29 to 34, 38)');
  const c = makeChecker(); let games = 0; const N = 6;
  for (let g = 0; g < N; g++) { const m = B.create({ seed: 100 + g, speed: 'brisk', fixedNodes: 1e9 }); c.reset(); play(m, { dt: 50, maxPly: 300, onTick: c.onTick }); games++; }
  const m2 = B.create({ seed: 200, speed: 'brisk', fixedNodes: 1e9, agent: { stakes: false } }); let ext = 0; c.reset(); play(m2, { dt: 50, maxPly: 80, onTick: (mm, ev) => { c.onTick(mm, ev); for (const e of ev) if (e.type === 'longer') ext++; } });
  bet('invariants hold with 0 exceptions', Object.keys(c.viol).length === 0, games + ' games, ' + c.moves + ' moves, ' + c.thinks + ' choices, ' + c.watched + ' surprises; violations ' + JSON.stringify(c.viol) + (c.notes.length ? ' ' + c.notes.slice(0, 5).join(' | ') : ''));
  bet('31 with stakes off there is never a second look', ext === 0, ext + ' in 80 moves');
}

/* =================== cost =================== */
if (run('cost')) {
  section('cost (C1)');
  const m = B.create({ seed: 20261215, speed: 'instant' }); let t = 0, ticks = 0, worst = 0, worstAfterFirst = 0, totalMs = 0; const perMove = [], nodes = [];
  const t0 = performance.now();
  while (m.state.head < 40 && !m.state.over) { t += 16; const a = performance.now(); m.tick(t); const d = performance.now() - a; ticks++; if (d > worst) worst = d; if (ticks > 3 && d > worstAfterFirst) worstAfterFirst = d; }
  totalMs = performance.now() - t0; for (const r of m.state.history) nodes.push(r.nodes);
  const meanNodes = sum(nodes) / nodes.length;
  bet('C1 a tick with a 4 ms slice stays under 12 ms after the first', worstAfterFirst < 12, '40 moves in ' + ticks + ' ticks, ' + totalMs.toFixed(0) + ' ms in all; ' + (totalMs / 40).toFixed(1) + ' ms a move (the mover\'s and the watcher\'s thinking); longest tick ' + worst.toFixed(1) + ' ms, longest after the third ' + worstAfterFirst.toFixed(1) + ' ms; mean positions by the mover ' + Math.round(meanNodes));
  bet('C1 one move takes under 120 ms of search', totalMs / 40 < 120, (totalMs / 40).toFixed(1) + ' ms');
  /* a throttled budget: 1 ms slices, as a device eight times slower would give for the same count of positions */
  const m2 = B.create({ seed: 20261215, speed: 'calm', sliceMs: 0.5 }); let t2 = 0, k2 = 0; const frames = []; let last = 0;
  while (m2.state.head < 12) { t2 += 16.7; m2.tick(t2); k2++; if (m2.state.head !== last) { last = m2.state.head; } if (m2.state.beat.name === 'think' && m2.state.think.done && frames.length < m2.state.head + 1) frames.push(Math.round(m2.state.think.ms / 16.7)); }
  console.log('  with a 0.5 ms slice (one eighth of the budget): frames of 16.7 ms until the thinking was done, first 12 moves: ' + frames.join(' ') + '; the calm think beat is at least ' + Math.round(900 / 16.7) + ' frames');
}

console.log('\n' + (fail ? 'FAILURES: ' + fail : 'ALL PASS') + '  (' + pass + ' checks passed, ' + ((Date.now() - T0) / 1000).toFixed(1) + ' s)');
process.exitCode = fail ? 1 : 0;
