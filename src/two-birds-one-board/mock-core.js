/* Two Birds, One Board: mock-core.js (engineer E). NOT SHIPPED.
   A scripted stand-in for core.js (specification 3.13). It defines BBCore with the same K and a create() whose match plays
   twelve fixed moves and then stops with a faked checkmate. Every field of match.state has a value of the right type, and
   every event type of 3.5 is sent at least once. The numbers are made up. Nothing here is a model of anything.
   build.py --mock joins this file in place of core.js and the page then shows a DEV banner. */
(function (root) {
'use strict';
var K = {"VERSION":2,"ROBIN":0,"TIT":1,"SIDE_KEY":["robin","tit"],"SIDE_NAME":["the Robin","the Blue Tit"],"LIVERY":["flame","blue"],"PAWN":1,"KNIGHT":2,"BISHOP":3,"ROOK":4,"QUEEN":5,"KING":6,"TYPE_KEY":[null,"pawn","knight","bishop","rook","queen","king"],"TYPE_LETTER":[null,"","N","B","R","Q","K"],"POINTS":[0,1,3,3,5,9,0],"BEATS":["wait","await","think","ask","commit","move","sense","settle","review","break","over"],"SPEED":{"slow":{"think":[0,Infinity],"reveal":4,"commit":1200,"move":1400,"sense":1600,"settle":1600},"calm":{"think":[900,2200],"reveal":0,"commit":450,"move":600,"sense":600,"settle":450},"brisk":{"think":[150,600],"reveal":0,"commit":150,"move":250,"sense":150,"settle":100},"instant":{"think":[0,0],"reveal":0,"commit":0,"move":0,"sense":0,"settle":0}},"DEPTHS":[1,2,3],"MAX_NODES":20000,"MARGIN":300,"SLICE_MS":4,"GAMMAS":[2,4,8,16,32],"PRESETS":{"careful":{"depth":3,"gamma":16},"hasty":{"depth":1,"gamma":16},"wild":{"depth":3,"gamma":4}},"DEFAULT_PRESET":["careful","careful"],"WDL":{"m":200,"s":600},"PREFS":{"level":[0.998,0.0019,0.0001],"ahead":[0.9989,0.001,0.0001],"behind":[0.9,0.0999,0.0001]},"PREF_GAP":3,"EPI":{"on":true,"top":4,"nodes":2500},"HABIT":{"on":true,"start":8},"ACT":"sample","TRUST":{"lo":0.75,"hi":1.5,"clamp":4,"spread":150,"psi":2,"iters":16},"STAKES":{"nodes":2,"think":1.6},"SLOWFACT_NODES":3000,"LAPSE":0.02,"FORGET":0.05,"GUESS":{"seeds":4,"every":6},"TAKEBACKS":1,"BANDS":[{"key":"full","name":"full board","min":18},{"key":"middle","name":"middle","min":7},{"key":"end","name":"endgame","min":0}],"COUNTER_MAX":100,"REPEAT_MAX":3,"SQUARE":1,"SQUARE_CM":3,"BOARD_HALF":4,"PERCH_Z":6.4,"PERCH_Y":1.3,"SHELF_X":-5.2,"RULER_X":4.2,"FLOOR_Y":-5,"CAGE_R":11,"WALL_H":20,"DOME_H":11.3,"BREAK_AT":[-6.8,-5,0],"BREAK_STAND":1.7,"BIRD_LEN":[4.4,3.75],"LAYERS":["think","trails","pawns","guess","land","clock"],"EXTRAS":["arrows","lift","crr"],"SHOTS":["arch","robin","tit","above","posters","break","sky"],"TIERS":["lite","standard","full"],"POSTERS":["P1","P2","P3","P4","P5","P7","P9","P10","P11","P12","P14","P16"],"POSTERS_LIVE":["P2","P3","P5","P10","P12"],"POSTERS_PHONE":["P2","P12","P7","P11","P1"],"CUES":{"nudge":{"ms":1200},"sip":{"ms":1500},"snap":{"ms":700,"sound":300},"bite":{"ms":800},"clink":{"ms":1100,"sound":700},"lid":{"ms":900},"screenUp":{"ms":600},"screenDown":{"ms":600}},"SOUNDS":["set","snap","glass","wing"],"COL":{"paper":"#fffdf8","wash":"#f8f3e4","ink":"#14202a","soft":"#4d5a61","hair":"#d9cfae","leaf":"#e0ae35","viridian":"#0d7a70","deep":"#0a5651","rust":"#a8481f","robin":"#a8481f","tit":"#2f5fa8","drop":"#8a8f93","cut":"#e0ae35"}};
(function fr(o) { Object.freeze(o); for (var k in o) if (o[k] && typeof o[k] === 'object') fr(o[k]); })(K);
var SCRIPT = 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d4 e5d4 c3d4 c5b4'.split(' ');
var SANS = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+'];
var LONGER = { 1: 1, 7: 1, 9: 1 }, PROBE = 5, BIG = 10;
var LN2 = Math.LN2;
function sqName(s) { return 'abcdefgh'[s & 7] + ((s >> 3) + 1); }
function sqFromName(n) { return (n.charCodeAt(0) - 97) + 8 * (n.charCodeAt(1) - 49); }
function cheb(a, b) { return Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3))); }
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function entropyBits(p) { var h = 0; for (var i = 0; i < p.length; i++) if (p[i] > 0) h -= p[i] * Math.log(p[i]) / LN2; return h; }
function run(n) { return { runs: 1, mean: n, median: n, longest: n, current: n }; }

/* the position after `ply` scripted moves */
function position(ply) {
  var back = [4, 2, 3, 5, 6, 3, 2, 4], pieces = [], board = new Int8Array(64).fill(-1), i;
  function put(id, side, type, sq) { pieces[id] = { id: id, side: side, type: type, born: type, origin: sq, square: sq, alive: true, takenAt: -1, travel: 0, net: 0, surplus: 0, moves: 0, path: [sq] }; board[sq] = id; }
  for (i = 0; i < 8; i++) { put(i, 0, back[i], i); put(8 + i, 0, 1, 8 + i); put(16 + i, 1, 1, 48 + i); put(24 + i, 1, back[i], 56 + i); }
  var recs = [], shelf = [[], []], counter = 0, hist = [];
  for (i = 0; i < ply; i++) {
    var u = SCRIPT[i], from = sqFromName(u.slice(0, 2)), to = sqFromName(u.slice(2, 4)), id = board[from], p = pieces[id], side = i & 1;
    var tk = board[to], kinds = [];
    if (p.type === 1) kinds.push('pawn move');
    if (tk >= 0) { kinds.push('capture'); pieces[tk].alive = false; pieces[tk].takenAt = i + 1; shelf[side].push(tk); }
    board[from] = -1; board[to] = id; p.square = to; p.moves++; p.travel += cheb(from, to); p.net = cheb(p.origin, to); p.surplus = p.travel - p.net; p.path.push(to);
    counter = kinds.length ? 0 : counter + 1;
    recs.push({ ply: i + 1, side: side, san: SANS[i], uci: u, id: id, type: p.type, from: from, to: to, takenId: tk, takenAt: tk >= 0 ? to : -1, takenType: tk >= 0 ? pieces[tk].type : 0,
      promo: 0, castle: null, step: cheb(from, to), kinds: kinds, canUndo: kinds.length === 0, resetsCounter: kinds.length > 0, counter: counter, check: i === 11, mate: false, travel: p.travel, net: p.net });
  }
  return { board: board, pieces: pieces, recs: recs, shelf: shelf, counter: counter };
}
function fenOf(P, ply) {
  var L = ' PNBRQK', rows = [];
  for (var r = 7; r >= 0; r--) { var s = '', e = 0; for (var f = 0; f < 8; f++) { var id = P.board[r * 8 + f]; if (id < 0) { e++; continue; } if (e) { s += e; e = 0; } var c = L[P.pieces[id].type]; s += P.pieces[id].side ? c.toLowerCase() : c; } rows.push(s + (e || '')); }
  return rows.join('/') + ' ' + (ply & 1 ? 'b' : 'w') + ' KQkq - ' + P.counter + ' ' + (1 + (ply >> 1));
}
/* a few made-up lines for the mover at move `ply` (1-based), the scripted move first */
function linesFor(ply, P) {
  var side = (ply - 1) & 1, u = SCRIPT[ply - 1], alts = side ? ['a7a6', 'h7h6', 'd7d6', 'g7g6', 'b7b6'] : ['a2a3', 'h2h3', 'd2d3', 'g2g3', 'b2b3'];
  var list = [{ uci: u, san: SANS[ply - 1] }];
  alts.forEach(function (a) { var f = sqFromName(a.slice(0, 2)), t = sqFromName(a.slice(2)); if (P.board[f] >= 0 && P.pieces[P.board[f]].type === 1 && P.board[t] < 0 && a !== u && list.length < 5) list.push({ uci: a, san: a.slice(2) }); });
  var ps = [0.52, 0.2, 0.14, 0.1, 0.04].slice(0, list.length), sum = ps.reduce(function (a, b) { return a + b; }, 0);
  var reply = SCRIPT[ply] || SCRIPT[ply - 2] || 'e7e5';
  return list.map(function (m, i) {
    var from = sqFromName(m.uci.slice(0, 2)), to = sqFromName(m.uci.slice(2, 4)), dropped = i === list.length - 1 && list.length > 2;
    var w = 0.44 - 0.03 * i, d = 0.16, risk = 3.6 + 0.25 * i, epi = i < 4 ? 0.15 - 0.03 * i : null;
    var step = { uci: m.uci, san: m.san, from: from, to: to, side: side };
    var ref = { uci: reply, san: SANS[SCRIPT.indexOf(reply)], from: sqFromName(reply.slice(0, 2)), to: sqFromName(reply.slice(2, 4)), side: 1 - side };
    return { uci: m.uci, san: m.san, from: from, to: to, score: 40 - 35 * i - (dropped ? 260 : 0), exact: !dropped, dropped: dropped, why: dropped ? 'losesPawn' : null, worseBy: dropped ? 330 : 35 * i,
      q: [w, d, 1 - w - d], risk: risk, epi: epi, G: risk - (epi || 0), lnE: Math.log(0.25), p: ps[i] / sum, pv: [step, ref], refutation: dropped ? ref : null };
  });
}

function create(opts) {
  opts = opts || {};
  var M = {}, ev = [], listeners = {}, lastNow = -1, head = 0, view = 0, pendBreak = false, saved = null, stepping = false, armed = !!opts.guess, askOnce = false, heldBack = false;
  var presets = (opts.presets || K.DEFAULT_PRESET).slice(), seconds = 0, shown = -1, revealAcc = 0, birdMoves = 0, askAcc = { n: 0, you: 0 }, pendMode = null;
  var st = M.state = { rev: 0, seed: opts.seed === undefined ? 20261215 : opts.seed, startFen: '', mode: opts.mode || 'watch', human: opts.mode === 'play' ? (opts.human === 1 ? 1 : 0) : -1,
    paused: !!opts.paused, speed: opts.speed || 'calm', agent: { epi: true, habit: true, act: 'sample', stakes: true },
    head: 0, view: 0, live: true, beat: { name: 'wait', ply: 1, t: 0, ms: 0, dur: Infinity }, toMove: 0, over: false, result: { code: '*', reason: '', winner: -1 },
    think: null, guess: null, ask: null, interval: { offeredAt: 0, on: false, taken: 0 }, takeBacksLeft: K.TAKEBACKS,
    perf: { nodesLastTick: 0, tickMs: 0, searchMsLastMove: 12, nodesPerSecond: 250000 } };
  if (opts.agent) for (var k in opts.agent) st.agent[k] = opts.agent[k];
  function emit(e) { ev.push(e); (listeners[e.type] || []).forEach(function (f) { f(e); }); }
  function isHuman(side) { return st.mode === 'play' && st.human === side; }
  function bitsAt(ply) { return ply === BIG ? 4.6 : ply % 2 ? 0.94 : 2.32; }
  function resultAt(ply, P) {
    var b = bitsAt(ply), hit = ply % 2 === 1 && ply !== BIG, rec = P.recs[ply - 1], nx = SCRIPT[ply];
    return { uci: rec.uci, san: rec.san, p: Math.pow(2, -b), rank: hit ? 1 : ply === BIG ? 4 : 2, of: 20, bits: b, hit: hit, expected: hit ? rec.san : 'a6', expectedP: 0.52,
      shiftBits: b * 0.1, accuracyBits: -b * 0.9, freeBits: b, costCp: ply === BIG ? 240 : 20,
      refute: nx ? { uci: nx, san: SANS[ply], from: sqFromName(nx.slice(0, 2)), to: sqFromName(nx.slice(2, 4)), side: ply & 1 } : null };
  }
  function trustOf(side, ply, fix) {
    var f = Math.max(K.TRUST.lo, Math.min(K.TRUST.hi, K.TRUST.lo + fix)), base = K.PRESETS[presets[side]] ? K.PRESETS[presets[side]].gamma : 16, g0 = base * f;
    var failed = ply === 8 || ply === 9, g = failed ? g0 * 0.5 : g0 * 1.06;
    return { fixity: fix, factor: f, gamma0: g0, beta0: 1 / g0, err: ply < 3 ? 0 : failed ? 0.07 : -0.06, forecast: ply < 3 ? null : 40, found: ply < 3 ? null : failed ? -110 : 45, beta: 1 / g, gamma: g };
  }
  /* everything that depends only on the position shown */
  function refresh() {
    if (shown === view) return; shown = view;
    var P = position(view), i, s;
    st.head = head; st.view = view; st.live = view === head; st.toMove = view & 1; st.fen = fenOf(P, view); if (view === 0) st.startFen = st.fen;
    st.board = P.board; st.pieces = P.pieces; st.shelf = P.shelf; st.check = view === 12 ? 4 : -1; st.legalNow = view === 12 ? 6 : 20 + view; st.last = view ? P.recs[view - 1] : null; st.flight = null;
    var cuts = P.recs.filter(function (r) { return !r.canUndo; }), lastCut = cuts.length ? cuts[cuts.length - 1] : null, left = 24;
    var blocked = 0, pawnsN = 0, closed = [new Uint8Array(64), new Uint8Array(64)], cc = [0, 0];
    P.pieces.forEach(function (p) {
      if (!p.alive || p.type !== 1) return; pawnsN++;
      var ahead = p.square + (p.side ? -8 : 8); if (P.board[ahead] >= 0 && P.pieces[P.board[ahead]].type === 1) blocked++;
      [-1, 1].forEach(function (d) { var f = (p.square & 7) + d; if (f >= 0 && f < 8) { var t = ahead + d; if (t >= 0 && t < 64 && !closed[p.side][t]) { closed[p.side][t] = 1; cc[p.side]++; } } });
    });
    var fix = pawnsN ? blocked / pawnsN : 0;
    st.layers = { key: st.fen, pawnKey: 'p' + view, material: 'm' + P.shelf[0].length + P.shelf[1].length, pawnAge: view && P.recs[view - 1].type === 1 ? 1 : 2, materialAge: 3, left: left, band: view >= 10 ? 1 : 0, castle: 15, ep: -1,
      counter: P.counter, repeats: 1, lastCut: lastCut ? { ply: lastCut.ply, kind: lastCut.kinds.indexOf('capture') >= 0 ? 'capture' : 'pawn move' } : { ply: 0, kind: 'start' } };
    var mat = [39 - P.shelf[1].length, 39 - P.shelf[0].length];
    st.slow = { phase: view >= 10 ? 0.3 : 0, band: st.layers.band, fixity: fix, locked: false, openFiles: [], passed: [], material: mat,
      scene: [0, 1].map(function (b) { return { prefs: 'level', C: K.PREFS.level.slice(), shelter: 1, trust: Math.max(K.TRUST.lo, Math.min(K.TRUST.hi, K.TRUST.lo + fix)) }; }) };
    st.clocks = { seconds: Math.floor(seconds), moves: view, cuts: cuts.length };
    st.stars = cuts.map(function (r) { return { ply: r.ply, side: r.side, kind: r.kinds.indexOf('capture') >= 0 ? 'capture' : 'pawn move', h: (r.ply * 2654435761) >>> 0 }; });
    st.lifetimes = { position: run(1), pawns: run(1.7), material: run(4), pieces: run(4), band: run(Math.max(1, view)) };
    var tt = { travel: 0, net: 0, surplus: 0, pawnTravel: 0, pawnNet: 0, pieceTravel: 0, pieceNet: 0 };
    P.pieces.forEach(function (p) { tt.travel += p.travel; tt.net += p.net; tt.surplus += p.surplus; if (p.type === 1) { tt.pawnTravel += p.travel; tt.pawnNet += p.net; } else { tt.pieceTravel += p.travel; tt.pieceNet += p.net; } });
    st.totals = tt;
    var pm = P.recs.filter(function (r) { return r.type === 1; }).length, cp = P.recs.filter(function (r) { return r.takenId >= 0; }).length;
    st.counts = { moves: view, canUndo: view - cuts.length, cannotUndo: cuts.length, pawnMoves: pm, pieceMoves: view - pm, captures: cp, castlings: 0, promotions: 0, rightsLost: 0 };
    var occ = [], cur = 0; P.recs.forEach(function (r) { cur++; if (r.resetsCounter) { occ.push(cur); cur = 0; } }); occ.push(cur); st.occasions = occ;
    var reach = new Uint16Array(64), lifted = new Uint16Array(64), wp = 0, wo = 0; for (i = 0; i < 64; i++) { reach[i] = (i * 7 + view) % 3; lifted[i] = reach[i] + ((i * 5) % 3); wp += reach[i]; wo += lifted[i]; }
    st.fields = { closed: closed, closedCount: cc, reach: reach, reachLifted: lifted, withPawns: wp, withoutPawns: wo, held: 1 - wp / wo, landing: null, landingOnClosed: null };
    st.history = [];
    for (i = 1; i <= head; i++) { var r = position(i).recs[i - 1], hu = isHuman(r.side), noW = isHuman(1 - r.side), tr = trustOf(r.side, i, 0.02 * i);
      st.history.push({ ply: i, side: r.side, san: r.san, uci: r.uci, canUndo: r.canUndo, resetsCounter: r.resetsCounter, counter: r.counter, band: i >= 10 ? 1 : 0, left: 24,
        bits: noW ? null : bitsAt(i), pWatcher: noW ? null : Math.pow(2, -bitsAt(i)), pOwn: hu ? null : 0.52, risk: hu ? null : 3.6, epi: hu ? null : 0.15, G: hu ? null : 3.45, gamma: hu ? null : tr.gamma, gamma0: hu ? null : tr.gamma0,
        extended: !!LONGER[i] && !hu, nodes: hu ? 0 : 9000 + 700 * i, scored: 60, dropped: 4, liveMoves: 3.4, held: 0.3 }); }
    st.minds = [0, 1].map(function (b) {
      var hu = isHuman(b), sur = st.history.filter(function (h, j) { return j < view && h.side !== b && h.bits !== null; }).map(function (h) { return h.bits; });
      var mean = sur.length ? sur.reduce(function (a, c) { return a + c; }, 0) / sur.length : 0, joint = [], js = 0;
      for (i = 0; i < 15; i++) { var w = 1 + (i === 13 ? sur.length : 0) + (i % 5 === 3 ? 0.4 * sur.length : 0); joint.push(w); js += w; }
      joint = joint.map(function (w) { return w / js; });
      var dp = { 1: 0, 2: 0, 3: 0 }, gm = { 2: 0, 4: 0, 8: 0, 16: 0, 32: 0 }, mg = 0, md = 0, top = { depth: 1, gamma: 2, p: 0 };
      joint.forEach(function (w, j) { var d = K.DEPTHS[Math.floor(j / 5)], g = K.GAMMAS[j % 5]; dp[d] += w; gm[g] += w; mg += w * Math.log(g); md += w * d; if (w > top.p) top = { depth: d, gamma: g, p: w }; });
      var pr = K.PRESETS[presets[b]] || K.PRESETS.careful, hits = sur.filter(function (x) { return x < 1; }).length;
      return { side: b, kind: hu ? 'visitor' : 'agent', preset: presets[b], depth: hu ? 0 : pr.depth, gammaBase: hu ? 0 : pr.gamma, trust: hu ? null : trustOf(b, view + 1, fix),
        habit: { quiet: 8 + (view >> 2), pawn: 8 + (view >> 2), capture: 8 + (view > 9 ? 1 : 0), castle: 8 }, score: hu || view < 1 ? null : 40, scorePrev: hu || view < 3 ? null : 55, swing: hu || view < 3 ? null : -15,
        worst: view > 8 && !hu ? { ply: 9 - b, swing: -150, canUndo: false } : null, matDiff: mat[b] - mat[1 - b],
        about: { joint: joint, depth: dp, gamma: gm, meanDepth: md, meanGamma: Math.exp(mg), top: top, entropyBits: entropyBits(joint), observed: sur.length },
        surprise: sur, meanSurprise: mean, meanSurprise8: mean, hits: hits, hitRate: sur.length ? hits / sur.length : 0, big: sur.filter(function (x) { return x > 3.3; }).length };
    });
  }
  function setThink(ply, human) {
    var P = position(ply - 1), side = (ply - 1) & 1;
    if (ply > SCRIPT.length) { st.think = null; st.guess = null; return; }
    var lines = human ? [] : linesFor(ply, P), tr = human ? null : trustOf(side, ply, st.slow.fixity);
    var log = lines.map(function (l, i) { return { n: i + 1, kind: i === 0 ? 'best' : l.dropped ? 'dropped' : 'kept', depth: 3, uci: l.uci, san: l.san, from: l.from, to: l.to, score: l.score, pv: l.pv, refutation: l.refutation, nodes: 1500 * (i + 1) }; });
    if (log.length) { log.unshift({ n: 0, kind: 'depth', depth: 1, uci: lines[0].uci, san: lines[0].san, from: lines[0].from, to: lines[0].to, score: 30, pv: [lines[0].pv[0]], refutation: null, nodes: 300 }); log.forEach(function (e, i) { e.n = i + 1; }); }
    var ext = !!LONGER[ply] && !human && st.agent.stakes;
    st.think = { side: side, human: human, done: true, depth: human ? 0 : 3, nodes: human ? 0 : 9000 + 700 * ply, ms: human ? 0 : 12, legal: 20 + ply - 1, lines: lines, scored: human ? 0 : 60, dropped: human ? 0 : 4, bestChanges: 1,
      gamma: tr ? tr.gamma : null, beta: tr ? tr.beta : null, beta0: tr ? tr.beta0 : null, prefs: 'level', C: K.PREFS.level.slice(), entropyBits: human ? 0 : entropyBits(lines.map(function (l) { return l.p; })), liveMoves: 0, meanG: human ? null : 3.5,
      focus: null, log: log, reveal: 0, stakes: { kind: ext ? 'pawn move' : null, extended: ext, nodesFirst: ext ? 6000 : 0, changedMind: false }, probe: null, slowFact: null, chosen: null };
    st.think.liveMoves = Math.pow(2, st.think.entropyBits);
    var land = null; if (!human) { land = new Float32Array(64); lines.forEach(function (l) { land[l.to] += l.p; }); }
    st.fields.landing = land; st.fields.landingOnClosed = human ? null : 0.03;
    if (isHuman(1 - side)) st.guess = null;
    else { var gl = linesFor(ply, P), swap = ply % 2 === 0 && gl.length > 1; if (swap) { var a = gl[0]; gl[0] = gl[1]; gl[1] = a; }
      var gp = [0.52, 0.2, 0.12, 0.08, 0.04].slice(0, gl.length), top = gl.map(function (l, i) { return { uci: l.uci, san: l.san, from: l.from, to: l.to, p: gp[i] }; }), sum = gp.reduce(function (a, b) { return a + b; }, 0);
      st.guess = { side: 1 - side, done: true, top: top, rest: 1 - sum, entropyBits: 2.1, liveMoves: 4.3, focus: { from: top[0].from, to: top[0].to }, result: null }; }
  }
  function chosenOf(ply) { var l = st.think.lines[0]; return { uci: l.uci, san: l.san, from: l.from, to: l.to, p: l.p, score: l.score, rank: 1, risk: l.risk, epi: l.epi, G: l.G }; }
  function dur(name) { var sp = K.SPEED[st.speed] || K.SPEED.calm; return sp[name]; }
  function enter(name, ply, d) { st.beat = { name: name, ply: ply, t: 0, ms: 0, dur: d }; emit({ type: 'beat', ply: ply, name: name, side: (ply - 1) & 1 }); }
  function startMove() {
    if (pendMode) { st.mode = pendMode.mode; st.human = pendMode.mode === 'play' ? pendMode.human : -1; pendMode = null; shown = -1; refresh(); }
    var ply = head + 1, side = head & 1;
    if (pendBreak) { pendBreak = false; goBreak(); return; }
    if (ply > SCRIPT.length) { if (!st.over) { st.over = true; st.result = { code: '0-1', reason: 'checkmate', winner: 1 }; enter('over', head, Infinity); emit({ type: 'over', ply: head, result: st.result }); } return; }
    if ((st.mode === 'step' || st.paused) && !stepping) { setThink(ply, isHuman(side)); enter('wait', ply, Infinity); return; }
    if (isHuman(side)) { setThink(ply, true); enter('await', ply, Infinity); return; }
    setThink(ply, false); revealAcc = 0;
    var least = dur('think')[0]; if (st.think.stakes.extended) least *= K.STAKES.think;
    enter('think', ply, st.speed === 'slow' ? Infinity : least);
    emit({ type: 'trust', ply: ply, side: side, trust: st.minds[side].trust });
    if (st.think.stakes.extended) emit({ type: 'longer', ply: ply, side: side, kind: 'pawn move' });
  }
  function goCommit() {
    var ply = head + 1, side = head & 1; heldBack = false;
    st.think.reveal = st.think.log.length;
    st.think.chosen = chosenOf(ply);
    if (ply === PROBE && st.agent.epi) st.think.probe = { uci: st.think.chosen.uci, san: st.think.chosen.san, gaveUp: 0.06, gain: 0.11 };
    if (ply === 7) st.think.slowFact = { term: 'pawns', altUci: 'd2d3', altSan: 'd3' };
    enter('commit', ply, dur('commit'));
    emit({ type: 'chosen', ply: ply, side: side, chosen: st.think.chosen, probe: st.think.probe, slowFact: st.think.slowFact });
  }
  function goMove() { var ply = head + 1; var rec = position(ply).recs[ply - 1]; enter('move', ply, dur('move')); st.flight = { rec: rec, t: 0 }; }
  function land() {
    var human = isHuman(head & 1), wasBand = st.layers.band;
    head++; view = head; shown = -1; var th = st.think, g = st.guess; refresh(); st.think = th; st.guess = g;
    var rec = st.last; if (!human) birdMoves++;
    emit({ type: 'move', ply: head, rec: rec, by: human ? 'visitor' : 'bird' });
    if (!rec.canUndo) emit({ type: 'star', ply: head, star: st.stars[st.stars.length - 1] });
    if (rec.resetsCounter) emit({ type: 'cut', ply: head, kind: rec.kinds.indexOf('capture') >= 0 ? 'capture' : 'pawn move', stretch: st.occasions[st.occasions.length - 2] });
    if (st.layers.band !== wasBand) { emit({ type: 'band', ply: head, from: wasBand, to: st.layers.band }); if (!st.interval.offeredAt) { st.interval.offeredAt = head; emit({ type: 'interval', ply: head, what: 'offer' }); } }
    if (st.guess) { enter('sense', head, dur('sense')); st.guess.result = resultAt(head, position(head)); emit({ type: 'surprise', ply: head, watcher: st.guess.side, result: st.guess.result }); }
    else afterSettle();
  }
  function afterSettle() { stepping = false; startMove(); }
  function goBreak() { saved = st.beat; st.interval.on = true; st.interval.taken++; enter('break', saved.ply, Infinity); emit({ type: 'interval', ply: head, what: 'start' }); }
  function advance(dt) {
    var b = st.beat, guard = 0;
    while (guard++ < 40) {
      b = st.beat;
      if (b.name === 'wait') { if ((st.paused || st.mode === 'step') && !stepping) return; startMove(); if (st.beat.name === 'wait') return; continue; }
      if (b.name === 'await' || b.name === 'ask' || b.name === 'review' || b.name === 'break' || b.name === 'over') return;
      if (st.paused && !stepping) return;
      b.ms += dt; seconds += dt / 1000; dt = 0; st.clocks.seconds = Math.floor(seconds);
      if (b.name === 'think') {
        var th = st.think, n = th.log.length, want;
        if (st.speed === 'slow') { revealAcc += (b.ms - (b._l || 0)) * K.SPEED.slow.reveal / 1000; b._l = b.ms; want = Math.min(n, Math.floor(revealAcc)); }
        else want = b.dur > 0 ? Math.min(n, Math.floor(n * b.ms / b.dur)) : n;
        while (th.reveal < want) { th.reveal++; var e = th.log[th.reveal - 1]; th.focus = { from: e.from, to: e.to }; emit({ type: 'line', ply: b.ply, entry: e }); }
        if (st.speed === 'slow' ? th.reveal < n : b.ms < b.dur) { b.t = isFinite(b.dur) ? Math.min(1, b.ms / b.dur) : 0; return; }
        var mine = !isHuman(head & 1) && st.mode === 'play' && (askOnce || (armed && (birdMoves + 1) % K.GUESS.every === 0));
        if (mine) { askOnce = false; heldBack = true; st.ask.open = true; st.ask.ply = head + 1; st.ask.rows = null; enter('ask', head + 1, Infinity); emit({ type: 'ask', ply: head + 1, side: head & 1 }); return; }
        goCommit(); continue;
      }
      if (b.ms < b.dur) { b.t = b.dur > 0 ? Math.min(1, b.ms / b.dur) : 1; if (st.flight) st.flight.t = b.t; return; }
      if (b.name === 'commit') goMove();
      else if (b.name === 'move') land();
      else if (b.name === 'sense') { enter('settle', head, dur('settle')); emit({ type: 'belief', ply: head, watcher: st.guess.side, about: st.minds[st.guess.side].about }); }
      else if (b.name === 'settle') afterSettle();
    }
  }
  M.tick = function (now) {
    var dt = lastNow < 0 ? 0 : now - lastNow; if (dt > 250) dt = 16; lastNow = now;
    if (st.ask === null && st.mode === 'play') st.ask = { open: false, ply: 0, seeds: K.GUESS.seeds, rows: null, asked: 0, meanYou: null, meanBird: 2.3 };
    if (st.mode !== 'play') st.ask = null;
    advance(dt);
    var out = ev; ev = []; if (out.length || dt) st.rev++; return out;
  };
  function ok() { st.rev++; return true; }
  M.setPaused = function (b) { st.paused = !!b; return ok(); };
  M.setSpeed = function (s) { if (!K.SPEED[s]) return false; st.speed = s; return ok(); };
  M.setMode = function (m, h) { if (['watch', 'play', 'step'].indexOf(m) < 0) return false; pendMode = { mode: m, human: h === 1 ? 1 : 0 };
    if (['wait', 'await', 'think', 'over'].indexOf(st.beat.name) >= 0 && !st.over) { st.beat = { name: 'wait', ply: head + 1, t: 0, ms: 0, dur: Infinity }; stepping = m !== 'step' && !st.paused; startMove(); } return ok(); };
  M.next = function () { if (st.beat.name === 'think' && st.speed === 'slow') { revealAcc = Math.min(st.think.log.length, st.think.reveal + 1); stepping = true; return ok(); } if (st.beat.name === 'review' || st.over) return false; stepping = true; return ok(); };
  M.finishThinking = function () { if (st.think) revealAcc = st.think.log.length + 1; return ok(); };
  M.seek = function (p) { p = Math.max(0, Math.min(head, p | 0)); if (st.beat.name === 'break') return false; view = p; refresh(); st.think = null; st.guess = null;
    if (view < head) { if (view > 0) { setThink(view, false); st.think.reveal = st.think.log.length; st.think.chosen = chosenOf(view); if (st.guess) st.guess.result = resultAt(view, position(view)); } st.beat = { name: 'review', ply: view, t: 0, ms: 0, dur: Infinity }; }
    else if (st.over) st.beat = { name: 'over', ply: head, t: 0, ms: 0, dur: Infinity }; else { st.beat = { name: 'wait', ply: head + 1, t: 0, ms: 0, dur: Infinity }; stepping = !st.paused && st.mode !== 'step'; }
    emit({ type: 'seek', ply: view, view: view }); return ok(); };
  M.resume = function () { return M.seek(head); };
  M.branch = function () { head = view; shown = -1; st.over = false; st.result = { code: '*', reason: '', winner: -1 }; refresh(); st.beat = { name: 'wait', ply: head + 1, t: 0, ms: 0, dur: Infinity }; stepping = !st.paused && st.mode !== 'step'; emit({ type: 'newgame', ply: head }); return ok(); };
  M.newGame = function (o) { if (o && o.seed !== undefined) st.seed = o.seed; head = view = 0; shown = -1; seconds = 0; birdMoves = 0; st.over = false; st.result = { code: '*', reason: '', winner: -1 }; st.interval = { offeredAt: 0, on: false, taken: 0 }; st.takeBacksLeft = K.TAKEBACKS; st.think = null; st.guess = null; refresh();
    st.beat = { name: 'wait', ply: 1, t: 0, ms: 0, dur: Infinity }; stepping = !st.paused && st.mode !== 'step'; emit({ type: 'newgame', ply: 0 }); return ok(); };
  M.setPreset = function (s, p) { if (!K.PRESETS[p] || (s !== 0 && s !== 1)) return false; presets[s] = p; shown = -1; var t = st.think, g = st.guess; refresh(); st.think = t; st.guess = g; return ok(); };
  M.setBird = function (s, o) { return !!o && ok(); };
  M.setAgent = function (o) { for (var k in o) if (k in st.agent) st.agent[k] = o[k]; return ok(); };
  M.legalFrom = function (sq) { if (st.beat.name !== 'await') return []; var u = SCRIPT[head], f = sqFromName(u.slice(0, 2)), t = sqFromName(u.slice(2, 4)); if (f !== sq) return [];
    var cap = st.board[t] >= 0, kinds = []; if (st.pieces[st.board[f]].type === 1) kinds.push('pawn move'); if (cap) kinds.push('capture'); return [{ to: t, uci: u, capture: cap, promo: false, kinds: kinds }]; };
  M.play = function (u) { var why = st.over ? 'game over' : st.beat.name !== 'await' ? 'not your turn' : u !== SCRIPT[head] ? 'no such move' : '';
    if (why) { emit({ type: 'illegal', ply: head + 1, uci: String(u), why: why }); return false; } goMove(); return ok(); };
  M.takeBack = function () { if (st.mode !== 'play' || st.beat.name !== 'await' || st.takeBacksLeft < 1 || head < 2) return false; st.takeBacksLeft--; head -= 2; view = head; shown = -1; refresh(); emit({ type: 'takeback', ply: head, view: head }); emit({ type: 'newgame', ply: head }); st.beat = { name: 'wait', ply: head + 1, t: 0, ms: 0, dur: Infinity }; stepping = true; return ok(); };
  M.armGuess = function (b) { armed = !!b; return ok(); };
  M.askNow = function () { askOnce = true; return ok(); };
  M.guess = function (seeds) { if (st.beat.name !== 'ask' || !seeds) return false; var sum = 0, k; for (k in seeds) { if (seeds[k] !== Math.floor(seeds[k]) || seeds[k] < 0) return false; sum += seeds[k]; } if (sum !== K.GUESS.seeds) return false;
    var lines = st.think.lines, n = st.think.legal, rows = [], best = null;
    lines.forEach(function (l, i) { var sd = seeds[l.uci] || 0; if (!sd && i !== 0) return; var py = (sd + 1 / n) / 5; rows.push({ uci: l.uci, san: l.san, from: l.from, to: l.to, seeds: sd, pBird: l.p, bitsYou: -Math.log(py) / LN2, bitsBird: -Math.log(l.p) / LN2, played: i === 0 }); if (sd && (!best || sd > best.seeds)) best = rows[rows.length - 1]; });
    st.ask.rows = rows; st.ask.open = false; st.ask.asked++; askAcc.n++; askAcc.you += rows[0].bitsYou; st.ask.meanYou = askAcc.you / askAcc.n;
    emit({ type: 'guessed', ply: head + 1, rows: rows, hit: !!best && best.played }); goCommit(); return ok(); };
  M.guessSkip = function () { if (st.beat.name !== 'ask') return false; st.ask.open = false; goCommit(); return ok(); };
  M.setBreak = function (b) {
    if (b) { if (st.interval.on) return false; if (['wait', 'await', 'think', 'over', 'ask', 'review'].indexOf(st.beat.name) >= 0) goBreak(); else pendBreak = true; return ok(); }
    if (pendBreak) { pendBreak = false; return ok(); } if (!st.interval.on) return false;
    st.interval.on = false; st.beat = saved; saved = null; emit({ type: 'beat', ply: st.beat.ply, name: st.beat.name, side: (st.beat.ply - 1) & 1 }); emit({ type: 'interval', ply: head, what: 'end' }); return ok(); };
  M.record = function () { return position(head).recs; };
  M.fenAt = function (p) { return fenOf(position(p), p); };
  M.pgn = function () { return SANS.slice(0, head).map(function (s, i) { return (i % 2 ? '' : (i / 2 + 1) + '. ') + s; }).join(' '); };
  M.on = function (t, f) { (listeners[t] = listeners[t] || []).push(f); };
  M.off = function (t, f) { listeners[t] = (listeners[t] || []).filter(function (g) { return g !== f; }); };
  M.mock = true;
  refresh();
  if (opts.fen) st.startFen = st.fen;
  emit({ type: 'newgame', ply: 0 });
  return M;
}
var api = { K: K, create: create, mock: true,
  util: { sqName: sqName, sqFromName: sqFromName, cheb: cheb, mulberry32: mulberry32, entropyBits: entropyBits } };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.BBCore = api;
})(typeof window !== 'undefined' ? window : this);
