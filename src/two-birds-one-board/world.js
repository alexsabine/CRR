/* Two Birds, One Board: world.js (engineer D)
   The place: the gilded cage with its open arch, the perches and their trust gauges, the swing, the sky driven by the phase of the
   game, one star for each move that cannot be undone, the wind, the twelve posters drawn on a canvas, the break table and its props,
   and the three-second opening. Defines window.BBWorld and registers the part 'world' with BBScene.
   It never touches gl. It reads BBCore.K and nothing else of the model. The only words it draws are BBWorld.POSTERS and BBWorld.LABEL.
   The pure parts (env, starPlace, feed, table, POSTERS, layout) also load in Node for test-world.js. */
(function () {
'use strict';

var root = typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : {});
function getK() {
  var w = root.BBCore || root.BBMock || (root.window && (root.window.BBCore || root.window.BBMock));
  if (!w || !w.K) throw new Error('BBWorld: BBCore.K is not there');
  return w.K;
}

/* ===================================================== small helpers ===================================================== */
var PI = Math.PI, DEG = PI / 180;
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function mix(a, b, t) { return a + (b - a) * t; }
function hex3(h) { var s = h.replace('#', ''); return [parseInt(s.substr(0, 2), 16) / 255, parseInt(s.substr(2, 2), 16) / 255, parseInt(s.substr(4, 2), 16) / 255]; }
function toLin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function toSrgb(c) { return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
function lin3(h) { var c = hex3(h); return [toLin(c[0]), toLin(c[1]), toLin(c[2])]; }
function hash01(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }
function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ===================================================== the words in the picture (specification 9.18) ===================================================== */
/* These are the only words the picture carries. E prints the same strings as text twins. [n], [tally] and the rows of P3 are live.
   Extra fields beside the interface's own: struck (a word crossed out), credit (set in small capitals), pencil (a pencilled line), tabs. */
var POSTERS = [
  { id: 'P1', title: 'FIRE EXIT', lines: ['In the event of fire: sky.'], live: false,
    alt: 'Poster. A green fire exit sign. A white bird runs towards a white arrow that points straight up.' },
  { id: 'P2', title: 'MOVES SINCE A PAWN MOVED OR A PIECE WAS TAKEN', struck: 'DAYS', lines: ['[n]'],
    small: 'Goes back to nought at any pawn move or capture. At 100 it is a draw here.', live: true,
    alt: 'Poster, live. A workshop safety board. The word DAYS is crossed out and MOVES is pencilled above it. A number plate hangs on two hooks and shows the count.' },
  { id: 'P3', title: '', lines: [], small: 'The further ahead, the smaller the print.', live: true,
    alt: 'Poster, live. An eye chart. Its rows are the chess moves the thinking bird is looking at. Each row is smaller and fainter than the one above.' },
  { id: 'P4', title: 'MISSING: CAT', lines: ['Not ours. Never seen it.', 'We would like to keep it that way.', 'If found, please do not ring.'], tabs: ['NO', 'NO', 'NO', 'NO', 'NO'], live: false,
    alt: 'Poster. A notice with an empty frame where a photograph should be. Along the bottom is a fringe of tear-off tabs. Every tab says NO.' },
  { id: 'P5', title: 'WINE LIST', lines: ['House red, by the thimble', 'House white, by the thimble', 'Rain, this morning\'s (no charge)', 'Cheese: one piece. Please do not ask which of you.', 'Crackers: sold whole. No refunds once snapped.'],
    small: 'All wines are drawn, not poured.', live: true,
    alt: 'Poster, live. A narrow menu card with a small bunch of seven grapes. A pencil tick appears beside each thing that has been touched at the break.' },
  { id: 'P7', title: 'TRUST YOUR MODEL', lines: ['Then look at the board anyway.'], live: false,
    alt: 'Poster. A small bird flies over a mountain shaped like a triangle, with a round sun behind.' },
  { id: 'P9', title: '', lines: ['A Robin Red breast in a Cage', 'Puts all Heaven in a Rage'], credit: 'WILLIAM BLAKE, AUGURIES OF INNOCENCE', pencil: 'Arch is open. We checked. R.', live: false,
    alt: 'Poster. Two lines of William Blake, set like a printed page, with one leaf shaped like a flame. A line is pencilled underneath.' },
  { id: 'P10', title: 'PAWNS', lines: ['No returns. No refunds. No reverse gear.', 'Things we cannot take back, this game: [tally]'], live: true,
    alt: 'Poster, live. A round one-way sign with one arrow pointing up the board. Underneath, tally marks in fives, one for each move in this game that cannot be undone.' },
  { id: 'P11', title: 'KNOW THE DIFFERENCE', lines: ['STAIRS: as often as you like.', 'WINDOW: once.'], live: false,
    alt: 'Poster. Two small pictures. On the left, five steps with one arrow up and one arrow down. On the right, a window with a hole shaped like a star and three pieces of glass below.' },
  { id: 'P12', title: 'DEPARTURES', lines: ['Thoughts: many a second', 'Piece moves: frequent service', 'Pawn moves: one way only', 'Captures: no return service', 'The rules: not running. Never were.'], live: true,
    alt: 'Poster, live. A station board with five rows. The row for the kind of thing that has just happened lights up in gold. The last row never lights.' },
  { id: 'P14', title: 'CAGE RULES', lines: ['1. Touch a piece, move it.', '2. No singing while the other bird is thinking.', '3. The rules do not change. That is what makes them rules.', '4. Rule 3 applies to rule 3.'], live: false,
    alt: 'Poster. A numbered notice with four rules.' },
  { id: 'P16', title: 'PLEASE DO NOT PEEL THE POSTERS', lines: ['(You know who you are.)'], live: false,
    alt: 'Poster. A plain notice. Its own bottom right corner has curled away from the wires.' }
];
var LABEL = 'The best wine is the oldest. the best water the newest.';
var P5_KEYS = ['House red', 'Cheese', 'Crackers'];   // the three lines of P5 that can take a tick

/* ===================================================== the sky is an instrument (5.11) ===================================================== */
/* One row for each phase in the table. Colours are mixed in linear light and handed on as display values, 0..1.
   az is measured from the camera's side of the cage (+x): minus toward the Robin's end (+z), plus toward the Blue Tit's. */
var SKY = [
  { p: 0.00, zenith: '#a9c4d6', horizon: '#f3c9a8', cloudLit: '#fff3e2', cloudShade: '#c9a9b4', key: '#ffe9c4', shadowTint: '#6a6f9a', az: -60, el: 12, disc: 1, discCol: '#f2b24a', k: 1 },
  { p: 0.35, zenith: '#5f93b8', horizon: '#e9efe6', cloudLit: '#fffdf8', cloudShade: '#b9c6cf', key: '#fff6e0', shadowTint: '#6a6f9a', az: 0, el: 62, disc: 0, discCol: '#f6d27a', k: 1 },
  { p: 0.70, zenith: '#3e7f86', horizon: '#f0c988', cloudLit: '#f6dca6', cloudShade: '#8f7f8c', key: '#ffc89a', shadowTint: '#5a4636', az: 60, el: 8, disc: 1, discCol: '#e0ae35', k: 1 },
  { p: 1.00, zenith: '#131e17', horizon: '#2c4a4a', cloudLit: '#5d7474', cloudShade: '#1d2a2a', key: '#9fb0c8', shadowTint: '#1d2a2a', az: 60, el: 90, disc: 0, discCol: '#e0ae35', k: 0.35 }
];
var SKY_KEYS = ['zenith', 'horizon', 'cloudLit', 'cloudShade', 'key', 'shadowTint', 'discCol'];
(function () {
  for (var i = 0; i < SKY.length; i++) { var r = SKY[i]; r.lin = {}; for (var j = 0; j < SKY_KEYS.length; j++) r.lin[SKY_KEYS[j]] = lin3(r[SKY_KEYS[j]]);
    /* the night key light is the table's colour at 0.35 strength, in linear light */
    r.lin.key = [r.lin.key[0] * r.k, r.lin.key[1] * r.k, r.lin.key[2] * r.k]; }
})();
function skyAt(phase) {
  var p = clamp(phase, 0, 1), i = 0; while (i < SKY.length - 2 && p > SKY[i + 1].p) i++;
  var a = SKY[i], b = SKY[i + 1], t = clamp((p - a.p) / (b.p - a.p), 0, 1), o = {}, k, j;
  for (j = 0; j < SKY_KEYS.length; j++) { k = SKY_KEYS[j]; o[k] = [toSrgb(mix(a.lin[k][0], b.lin[k][0], t)), toSrgb(mix(a.lin[k][1], b.lin[k][1], t)), toSrgb(mix(a.lin[k][2], b.lin[k][2], t))]; }
  o.az = mix(a.az, b.az, t); o.el = mix(a.el, b.el, t); o.disc = mix(a.disc, b.disc, t);
  /* the drawn disc goes on setting after the long light, while the key light climbs to straight above */
  o.discEl = p <= 0.7 ? o.el : mix(8, -9, (p - 0.7) / 0.3);
  return o;
}
function sunDir(az, el) { var a = az * DEG, e = el * DEG; return [Math.cos(a) * Math.cos(e), Math.sin(e), -Math.sin(a) * Math.cos(e)]; }

/* how long ago the last move landed, in ms, read from the beat alone (a part is never handed events: 3.7.1). Infinity if not just now. */
function sinceLanding(state, K) {
  var b = state && state.beat; if (!b || !state.last || state.live === false || state.head !== state.view) return Infinity;
  var sp = (K.SPEED && K.SPEED[state.speed]) || { sense: 600, settle: 450 }, ms = b.ms || 0;
  if (b.name === 'sense') return ms;
  if (b.name === 'settle') return (sp.sense || 0) + ms;
  if ((b.name === 'think' || b.name === 'await' || b.name === 'over' || b.name === 'wait') && b.ply === state.head + (b.name === 'over' || b.name === 'wait' ? 0 : 1)) return (sp.sense || 0) + (sp.settle || 0) + ms;
  if (b.name === 'over' || b.name === 'wait') return (sp.sense || 0) + (sp.settle || 0) + ms;
  return Infinity;
}

var NO_BRK = { stage: 'off', t: 0, dialogue: 0, line: 0, lineT: 0, speaker: -1, cue: null,
  counts: { nudged: [0, 0], sips: [0, 0], snapped: 0, bites: 0, clinks: 0 }, wine: [1, 1], cheese: 4, lid: false, screen: false, seen: [false, false, false] };

/* ---- the furniture's fixed places (3.6), worked out once from K ---- */
var LAY = null;
function layout() {
  if (LAY) return LAY;
  var K = getK(), R = K.CAGE_R, fy = K.FLOOR_Y, L = {};
  L.R = R; L.half = R * Math.tan(PI / 8); L.VR = R / Math.cos(PI / 8); L.floor = fy; L.wallTop = fy + K.WALL_H; L.apex = L.wallTop + K.DOME_H;
  /* the arch: the whole of the +x side between its corner wires, struck from two centres (DEVIATIONS-D 1) */
  L.arch = { hw: 4.3, spring: 4.5, rad: 8.6 }; L.arch.apex = L.arch.spring + Math.sqrt(L.arch.rad * L.arch.rad - L.arch.hw * L.arch.hw);
  L.perchLen = 8.7; L.gaugeY = 0.4; L.gaugeX = 0.26;
  L.swingPivot = [2.6, 19.3, -7.6]; L.swingLen = 13.3; L.swingYaw = Math.atan2(-0.324, 0.946);
  L.dish = [-3.0, 2.2, 10.35]; L.bell = [-3.0, 2.5, -10.35];
  /* posters: rows and columns of 5.13. The two outer columns hang on the two neighbouring sides and are turned with them. */
  L.poster = { w: 2.4, h: 3.2, rows: [8.6, 5.0, 1.4], grid: [['P1', 'P12', 'P2', 'P7'], ['P14', 'P11', 'P10', 'P3'], ['P16', 'P4', 'P9', 'P5']] };
  var s = 1.55 * Math.SQRT1_2, inset = 0.16, places = {};
  for (var r = 0; r < 3; r++) for (var c = 0; c < 4; c++) {
    var id = L.poster.grid[r][c], y = L.poster.rows[r], pl;
    if (c === 1 || c === 2) pl = { centre: [-R + inset, y, c === 1 ? -1.8 : 1.8], normal: [1, 0, 0] };
    else { var sg = c === 0 ? -1 : 1; pl = { centre: [-R + s + inset * Math.SQRT1_2, y, sg * (L.half + s - inset * Math.SQRT1_2)], normal: [Math.SQRT1_2, 0, -sg * Math.SQRT1_2] }; }
    pl.yaw = Math.atan2(pl.normal[0], pl.normal[2]); pl.row = r; pl.col = c; pl.tilt = (hash01(r * 7 + c * 13 + 5) - 0.5) * 0.045; places[id] = pl;
  }
  L.places = places;
  /* the break table, in its own frame: x toward the arch, z toward the Robin. Heights above the cage floor. */
  var b = K.BREAK_AT;
  L.table = { at: b.slice(), top: 1.33, rad: 1.05, glassRest: [[0.0, 0.60], [0.0, -0.60]], nudge: 0.17, bowl: 0.25, rim: 1.07,
    crackers: [[0.58, 0.30, 0.5], [0.63, 0.0, -0.3], [0.58, -0.30, 0.9]], plate: [-0.62, 0.0], cheese: [-0.80, 0.0], dish: [-0.45, -0.62], bottle: [-0.50, 0.63], cork: [0.08, 0.14], screen: [0.15, 0.0] };
  LAY = L; return L;
}
/* half the width of the arch's opening at height y, and the height of the outside of the arch at z */
function archHalfWidth(y) { var A = layout().arch; if (y <= A.spring) return A.hw; var h = y - A.spring; if (h >= A.apex - A.spring) return 0; return Math.sqrt(A.rad * A.rad - h * h) - A.hw; }
function archTopAt(z) { var A = layout().arch, a = Math.abs(z); if (a >= A.hw) return A.spring; return A.spring + Math.sqrt(A.rad * A.rad - (a + A.hw) * (a + A.hw)); }

/* ===================================================== BBWorld.table: the props at the break (5.14), pure ===================================================== */
function cueAt(brk, name, side, now) {   // 0..1 through a cue that is running now and has not yet happened, else -1
  var c = brk.cue; if (!c || c.name !== name || (side !== undefined && c.side !== side)) return -1;
  var K = getK(), def = K.CUES[name]; if (!def) return -1;
  var at = def.sound || def.ms, t = now - c.t0; if (t < 0 || t >= at) return -1;
  return t / at;
}
function crumbCount(snapped, bites) {
  var n = 0, i; for (i = 0; i < snapped; i++) n += 4 + Math.floor(hash01(911 + i) * 3); for (i = 0; i < bites; i++) n += 4 + Math.floor(hash01(1777 + i) * 3);
  return Math.min(40, n);
}
function table(brk, now) {
  brk = brk || NO_BRK; now = now || 0;
  var L = layout().table, cn = brk.counts || NO_BRK.counts, o = {}, s, p;
  var wine = brk.wine || [1, 1], nud = cn.nudged || [0, 0];
  /* glasses: z offset toward the middle when nudged an odd number of times; exact rest when even */
  var off = [0, 0];
  for (s = 0; s < 2; s++) {
    var odd = (nud[s] | 0) % 2 === 1; off[s] = odd ? L.nudge : 0;
    p = cueAt(brk, 'nudge', s, now); if (p >= 0) off[s] = mix(odd ? L.nudge : 0, odd ? 0 : L.nudge, smooth((p - 0.25) / 0.5));
  }
  /* a clink: one glass slides until the bowls touch, then goes back to where it stood */
  for (s = 0; s < 2; s++) {
    var c = brk.cue;
    if (c && c.name === 'clink' && c.side === s) {
      var K = getK(), t = now - c.t0, at = K.CUES.clink.sound, ms = K.CUES.clink.ms;
      var gap = Math.max(0, (L.glassRest[0][1] - off[0]) - (L.glassRest[1][1] + off[1]) - 2 * L.bowl);
      if (t >= 0 && t < ms) off[s] += gap * (t < at ? smooth(t / at) : 1 - smooth((t - at) / (ms - at)));
    }
  }
  o.glass = [{ x: L.at[0] + L.glassRest[0][0], z: L.at[2] + L.glassRest[0][1] - off[0] }, { x: L.at[0] + L.glassRest[1][0], z: L.at[2] + L.glassRest[1][1] + off[1] }];
  o.wine = [0, 0];
  for (s = 0; s < 2; s++) { var w = clamp(+wine[s], 0, 1); p = cueAt(brk, 'sip', s, now); if (p >= 0 && w > 0) w = Math.max(0, w - 0.125 * smooth((p - 0.7) / 0.3)); o.wine[s] = w; }
  var sn = clamp(cn.snapped | 0, 0, 3); o.cracker = [sn > 0, sn > 1, sn > 2];
  o.cheese = clamp(brk.cheese === undefined ? 4 : brk.cheese | 0, 0, 4);
  o.crumbs = crumbCount(sn, clamp(cn.bites | 0, 0, 4));
  p = cueAt(brk, 'lid', undefined, now); o.lid = brk.lid ? 1 : (p >= 0 ? smooth(p) : 0);
  var up = cueAt(brk, 'screenUp', undefined, now), dn = cueAt(brk, 'screenDown', undefined, now);
  o.screen = brk.screen ? (dn >= 0 ? 1 - smooth(dn) : 1) : (up >= 0 ? smooth(up) : 0);
  o.cork = 0;
  /* extras, beside the interface: which cracker a snap would take next, and how far a fresh snap has sprung */
  o.next = sn < 3 ? sn : -1; var c2 = brk.cue; o.snapT = c2 && c2.name === 'snap' ? now - c2.t0 - getK().CUES.snap.sound : 1e9;
  return o;
}

/* ===================================================== BBWorld.env: sky, light and wind for this frame, pure but for mem ===================================================== */
function ease(mem, key, target, now, ms, snap) {
  var f = key + 'From', t = key + 'To', t0 = key + 'T0', v;
  if (snap || mem[t] === undefined) { mem[f] = mem[t] = target; mem[t0] = now; return target; }
  v = mem[f] + (mem[t] - mem[f]) * smooth((now - mem[t0]) / ms);
  if (target !== mem[t]) { mem[f] = v; mem[t] = target; mem[t0] = now; }
  return v;
}
function swingAngle(state, now, wind, introT, K, still) {
  if (still) return 0;
  var L = layout(), period = 2 * PI * Math.sqrt(L.swingLen * K.SQUARE_CM / 100 / 9.81) * 1000, amp = 0.012 + 0.05 * wind;
  var sl = sinceLanding(state, K); if (sl < 9000) amp += 0.045 * Math.exp(-sl / 2600);          // each move that lands gives it one small push
  if (introT < 12000 && introT > 2300) amp += 0.16 * Math.exp(-(introT - 2300) / 3000);         // the Blue Tit has just dropped from it
  return amp * Math.sin(now / period * 2 * PI);
}
function env(state, now, aux, mem) {
  var K = getK(), L = layout(); mem = mem || {}; state = state || {}; aux = aux || {};
  var slow = state.slow || {}, target = clamp(+slow.phase || 0, 0, 1), b = state.beat || {};
  var jumped = !!mem.jumped || mem.view === undefined || mem.seed !== state.seed || Math.abs((state.view | 0) - mem.view) > 1 || Math.abs((state.head | 0) - mem.head) > 1 || now < mem.now;
  mem.view = state.view | 0; mem.head = state.head | 0; mem.seed = state.seed; mem.now = now; mem.jumped = false;
  var phase = ease(mem, 'p', target, now, 1200, jumped);
  var th = state.think, wt = th && typeof th.entropyBits === 'number' && isFinite(th.entropyBits) ? clamp(th.entropyBits / 4, 0, 1) * 0.6 : 0;
  var hush = b.name === 'over' && (b.ms || 0) < 2000;
  if (hush) wt = 0;
  var wind = ease(mem, 'w', wt, now, 2000, jumped || hush); if (hush) wind = 0; wind = clamp(wind, 0, 0.6);
  /* Act 2: out in the open sky the light is set to the late light of the park (phase 0.62), whatever the game's own hour, unless the game is already later.
     Display only: the phase the game keeps (e.phase, the stars, the night) is not touched. */
  var skyK = aux && aux.act ? clamp(aux.act.sky || 0, 0, 1) : 0, S = skyAt(skyK > 0 ? mix(phase, Math.max(phase, 0.62), skyK) : phase), e = {};
  e.phase = phase;
  e.sun = { dir: sunDir(S.az, S.el), disc: S.disc, discDir: sunDir(S.az, S.discEl), colour: S.discCol };
  e.key = S.key; e.zenith = S.zenith; e.horizon = S.horizon; e.cloudLit = S.cloudLit; e.cloudShade = S.cloudShade; e.shadowTint = S.shadowTint;
  e.fill = [mix(S.zenith[0], S.horizon[0], 0.35), mix(S.zenith[1], S.horizon[1], 0.35), mix(S.zenith[2], S.horizon[2], 0.35)];
  e.night = clamp((phase - 0.7) / 0.3, 0, 1);
  e.starNight = clamp((phase - 0.55) / 0.25, 0, 1);   /* the stars' own dusk: they begin before the sky is dark */
  e.wind = wind;
  /* the intro clock counts drawn frames, 250 ms at most each: the first frame blocks on the shaders and must not eat the wash */
  if (mem.introLast === undefined) { mem.introLast = now; mem.introT = 0; }
  mem.introT += Math.min(Math.max(0, now - mem.introLast), 250); mem.introLast = now;
  var it = mem.introSkip ? 1e9 : mem.introT, act = aux.act;
  /* Act 2: from the park, and on the way up through the cloud, the cage and its sky are whole; the wash runs again as the birds come in (ascent, from 5,000 ms) */
  if (act && (act.mode === 'park' || act.mode === 'ascent')) { if (act.mode === 'park' || act.t < 5000) it = 1e9; else if (!mem.introSkip) { it = act.t - 5000; mem.introT = it; } }
  e.intro = { t: it, done: it >= 3000 };
  var brk = aux.brk || NO_BRK, T = table(brk, now), tb = L.table, ty = tb.at[1] + tb.top, st = K.BREAK_STAND;
  var ang = swingAngle(state, now, wind, it, K, !!mem.still), sy = L.swingYaw, rad = [Math.sin(sy), 0, Math.cos(sy)];
  e.swingAngle = ang;
  e.spots = {
    swing: [L.swingPivot[0] + rad[0] * Math.sin(ang) * L.swingLen, L.swingPivot[1] - Math.cos(ang) * L.swingLen, L.swingPivot[2] + rad[2] * Math.sin(ang) * L.swingLen],
    dish: [L.dish[0], L.dish[1] + 0.45, L.dish[2]],
    p16: (function () { var p = L.places.P16, tx = [p.normal[2], 0, -p.normal[0]]; return [p.centre[0] + tx[0] * 1.05 + p.normal[0] * 0.3, p.centre[1] - 1.45, p.centre[2] + tx[2] * 1.05 + p.normal[2] * 0.3]; })(),
    stand: [[tb.at[0], tb.at[1], tb.at[2] + st], [tb.at[0], tb.at[1], tb.at[2] - st]],
    glass: [[T.glass[0].x, ty, T.glass[0].z], [T.glass[1].x, ty, T.glass[1].z]], rim: tb.rim,
    cracker: (function () { var k = T.next < 0 ? 2 : T.next, c = tb.crackers[k]; return [tb.at[0] + c[0], ty + 0.03, tb.at[2] + c[1]]; })(),
    cheese: [tb.at[0] + tb.cheese[0] + 0.3, ty + 0.2, tb.at[2] + tb.cheese[1]],
    lid: [tb.at[0] + tb.dish[0], ty + 0.12, tb.at[2] + tb.dish[1]] };
  return e;
}

/* ===================================================== BBWorld.starPlace: a fixed place in the upper sky from a star's hash ===================================================== */
/* A grid of places half a degree apart, between 32 degrees below the horizon and 80 above, so two different places are never nearer than half a degree.
   Before Act 2 every place was above 25 degrees, where no ordinary shot looks: the home camera looks down, and the sky it sees is the stretch of cloud
   floor behind the cage. So the places are now dealt in four lots, by the star's hash: four in ten in the home window (3 to 31 degrees below the horizon, within
   50 degrees of due behind the cage), a third in the horizon band (-8 to +30), and the rest above and below. A star is still one guess, in one fixed place. */
var STAR_ROWS = null, STAR_CELLS = 0, STAR_LOTS = null, STAR_SHARE = [0.4, 0.36, 0.14, 0.10], STAR_WIN = { az0: 130, az1: 230, alt0: -31, alt1: -3 };
function starRows() {
  if (STAR_ROWS) return STAR_ROWS;
  var d = 0.5008, rows = [], alt, n = 0, b, i, lots = [[], [], [], []], tot = [0, 0, 0, 0];
  for (alt = -31.98; alt <= 79.98; alt += d) { var c = Math.floor(2 * PI / (2 * Math.asin(Math.min(1, Math.sin(d * DEG / 2) / Math.cos(alt * DEG))) * 1.0005)), r = { alt: alt, n: c, first: n, i: rows.length }; rows.push(r); n += c;
    var inWin = alt >= STAR_WIN.alt0 && alt <= STAR_WIN.alt1, k0 = Math.ceil(STAR_WIN.az0 / 360 * c), k1 = Math.floor(STAR_WIN.az1 / 360 * c), rest = alt > 30 ? 2 : alt >= -8 ? 1 : 3;
    if (inWin) { lots[0].push({ r: r, k0: k0, n: k1 - k0 + 1, at: tot[0] }); tot[0] += k1 - k0 + 1; lots[rest].push({ r: r, k0: k1 + 1, n: c - (k1 - k0 + 1), at: tot[rest] }); tot[rest] += c - (k1 - k0 + 1); }   /* the rest of the row, wrapping round past 360 */
    else { lots[rest].push({ r: r, k0: 0, n: c, at: tot[rest] }); tot[rest] += c; } }
  STAR_ROWS = rows; STAR_CELLS = n; STAR_LOTS = { segs: lots, tot: tot }; return rows;
}
function starPlace(h) {
  starRows(); var u = (h >>> 0) / 4294967296, b = 0, u0 = 0; while (b < 3 && u >= u0 + STAR_SHARE[b]) { u0 += STAR_SHARE[b]; b++; }
  var segs = STAR_LOTS.segs[b], cells = STAR_LOTS.tot[b], k = Math.min(cells - 1, Math.floor((u - u0) / STAR_SHARE[b] * cells)), lo = 0, hi = segs.length - 1;
  while (lo < hi) { var m = (lo + hi + 1) >> 1; if (segs[m].at <= k) lo = m; else hi = m - 1; }
  var sg = segs[lo], r = sg.r, cell = (sg.k0 + (k - sg.at)) % r.n; return { az: (cell + 0.37 * (r.i % 3)) / r.n * 360 % 360, alt: r.alt };
}
/* The floor of cloud as the sky shader draws it, worked again here in single precision, so a star below the horizon is hidden where the cloud is thick.
   Returns the cloud's cover (0 clear, 1 white) along a downward direction from the eye. Display only. */
var fr = Math.fround;
function h21(x, y) { x = fr(x * fr(123.34)); y = fr(y * fr(456.21)); x = fr(x - Math.floor(x)); y = fr(y - Math.floor(y)); var dt = fr(fr(x * fr(x + fr(45.32))) + fr(y * fr(y + fr(45.32)))); x = fr(x + dt); y = fr(y + dt); var v = fr(x * y); return v - Math.floor(v); }
function vn2(x, y) { var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return mix(mix(h21(ix, iy), h21(ix + 1, iy), fx), mix(h21(ix, iy + 1), h21(ix + 1, iy + 1), fx), fy); }
function cloudFloor(camPos, dir, drift, oct) {
  if (dir[1] > -0.003) return 0;
  var t = (camPos[1] + 64) / -dir[1], qx = (camPos[0] + dir[0] * t) * 0.0105 + drift[0] * 0.35, qy = (camPos[2] + dir[2] * t) * 0.0105 + drift[1] * 0.35;
  var wx = (vn2(qx * 0.6 + 5.3, qy * 0.6 + 5.3) - 0.5) * 0.9, wy = (vn2(qx * 0.6 + 1.7, qy * 0.6 + 1.7) - 0.5) * 0.9; qx += wx; qy += wy;
  var n = 0, a = 0.5, f = 1, i; for (i = 0; i < oct; i++) { n += a * vn2(qx * f, qy * f); f *= 2.03; a *= 0.5; }
  n /= oct > 3.5 ? 0.9375 : (oct > 2.5 ? 0.875 : 0.75);
  return smooth((n - 0.47) / 0.16);
}
function starDir(h) { var p = starPlace(h), a = p.az * DEG, e = p.alt * DEG; return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; }

/* ===================================================== BBWorld.feed: what each live poster shows now, pure ===================================================== */
function feed(state, aux) {
  state = state || {}; aux = aux || {};
  var b = state.beat || {}, th = state.think, lay = state.layers || {}, last = state.last, o = {};
  o.P2 = { n: lay.counter | 0 };
  var rows = [];
  if (th && !th.human && b.name !== 'ask' && th.lines && th.lines.length && !(th.log && th.log.length && !(th.reveal > 0))) {
    for (var k = 0; k < 5; k++) { var row = [];
      for (var i = 0; i < th.lines.length && row.length < k + 1; i++) { var pv = th.lines[i].pv; if (pv && pv[k] && pv[k].san) row.push(pv[k].san); }
      if (!row.length) break; rows.push(row); }
  }
  o.P3 = { rows: rows };
  var c = (aux.brk && aux.brk.counts) || NO_BRK.counts, ticks = [];
  if ((c.sips && (c.sips[0] + c.sips[1]) > 0)) ticks.push(P5_KEYS[0]);
  if (c.bites > 0) ticks.push(P5_KEYS[1]);
  if (c.snapped > 0) ticks.push(P5_KEYS[2]);
  o.P5 = { ticks: ticks };
  o.P10 = { tally: state.stars ? state.stars.length : 0 };
  var lit = -1;
  if (b.name === 'think') lit = 0;
  else if ((b.name === 'sense' || b.name === 'settle') && last) { var kinds = last.kinds || []; lit = kinds.indexOf('capture') >= 0 ? 3 : (kinds.indexOf('pawn move') >= 0 || kinds.indexOf('promotion') >= 0) ? 2 : 1; }
  o.P12 = { lit: lit };
  return o;
}

/* ===================================================== the posters, drawn as flat shapes on one canvas (5.13) ===================================================== */
/* Every poster is drawn in a sheet 480 wide and 640 tall and scaled to its cell. No picture is copied and no image file is used. */
var INK = '#14202a', LINE = '#3a2a1c', PAPER2 = '#f8f3e4', HAIR = '#d9cfae', GOLD = '#b98619', LEAF = '#e0ae35', VIR = '#0d7a70', DEEP = '#0a5651', FLAME = '#c8452c', PENCIL = 'rgba(70,70,68,0.82)';
var FELL = '"IM Fell English", Georgia, "Times New Roman", serif', FELLSC = '"IM Fell English SC", ' + FELL;
var scOK = false;
function checkFonts() { scOK = false; try { scOK = typeof document !== 'undefined' && !!document.fonts && document.fonts.check('20px "IM Fell English SC"'); } catch (e) { scOK = false; } return scOK; }
function fnt(c, size, style) { c.font = (style === 'i' ? 'italic ' : '') + size + 'px ' + (style === 'sc' ? FELLSC : FELL); }
function titleCase(s) { return s.toLowerCase().replace(/(^|[\s(])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
/* small capitals. With the page's own small-capital face the words go in as they are; without it, capitals are drawn at two sizes. */
function capsWidth(c, text, size) {
  if (scOK) { fnt(c, size, 'sc'); return c.measureText(titleCase(text)).width; }
  var w = 0, up = text.toUpperCase(), i, first = true;
  for (i = 0; i < up.length; i++) { var ch = up[i]; fnt(c, first ? size : size * 0.8, 'r'); w += c.measureText(ch).width + size * 0.03; first = ch === ' ' || ch === '('; }
  return w;
}
function caps(c, text, x, y, size, align, maxW) {
  var w = capsWidth(c, text, size); if (maxW && w > maxW) { size = size * maxW / w; w = capsWidth(c, text, size); }
  var x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  if (scOK) { fnt(c, size, 'sc'); c.fillText(titleCase(text), x0, y); return size; }
  var up = text.toUpperCase(), first = true;
  for (var i = 0; i < up.length; i++) { var ch = up[i]; fnt(c, first ? size : size * 0.8, 'r'); c.fillText(ch, x0, y); x0 += c.measureText(ch).width + size * 0.03; first = ch === ' ' || ch === '('; }
  return size;
}
function wrap(c, text, maxW, measure) {
  var words = text.split(' '), lines = [], cur = '';
  for (var i = 0; i < words.length; i++) { var t = cur ? cur + ' ' + words[i] : words[i]; if (cur && measure(t) > maxW) { lines.push(cur); cur = words[i]; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function para(c, text, x, y, size, lh, maxW, align, style) {
  fnt(c, size, style || 'r'); c.textAlign = align || 'center'; c.textBaseline = 'alphabetic';
  var ls = wrap(c, text, maxW, function (t) { return c.measureText(t).width; });
  for (var i = 0; i < ls.length; i++) c.fillText(ls[i], x, y + i * lh);
  return y + ls.length * lh;
}
function capsPara(c, text, x, y, size, lh, maxW) {
  var ls = wrap(c, text, maxW, function (t) { return capsWidth(c, t, size); });
  for (var i = 0; i < ls.length; i++) caps(c, ls[i], x, y + i * lh, size, 'center');
  return y + ls.length * lh;
}
function plate(c, seed) {
  c.fillStyle = PAPER2; c.fillRect(0, 0, 480, 640);
  var R = rng(seed * 77 + 3), i;
  for (i = 0; i < 7; i++) { var gx = R() * 480, gy = R() * 640, gr = 90 + R() * 160, g = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, R() < 0.5 ? 'rgba(226,204,150,0.10)' : 'rgba(255,253,246,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2); }
  c.lineWidth = 3; c.strokeStyle = HAIR; c.strokeRect(6.5, 6.5, 467, 627);
  c.lineWidth = 1.6; c.strokeStyle = GOLD; c.strokeRect(15, 15, 450, 610);
}
function poly(c, pts, close) { c.beginPath(); for (var i = 0; i < pts.length; i++) { if (i) c.lineTo(pts[i][0], pts[i][1]); else c.moveTo(pts[i][0], pts[i][1]); } if (close !== false) c.closePath(); }
function arrow(c, x0, y0, x1, y1, w, head) {
  var dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy, ny = ux, bx = x1 - ux * head, by = y1 - uy * head;
  poly(c, [[x0 + nx * w, y0 + ny * w], [bx + nx * w, by + ny * w], [bx + nx * head * 0.62, by + ny * head * 0.62], [x1, y1], [bx - nx * head * 0.62, by - ny * head * 0.62], [bx - nx * w, by - ny * w], [x0 - nx * w, y0 - ny * w]]); c.fill();
}
function flameLeaf(c, x, y, s, rot) {
  c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.55, -0.35, -0.5, -1.0, 0.08, -1.55); c.bezierCurveTo(0.0, -1.2, 0.5, -0.9, 0.42, -0.42); c.bezierCurveTo(0.36, -0.14, 0.16, -0.02, 0, 0); c.closePath();
  c.fillStyle = FLAME; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1;
  c.lineWidth = 0.05; c.strokeStyle = LINE; c.stroke();
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-0.1, -0.7, 0.05, -1.3); c.lineWidth = 0.035; c.stroke(); c.restore();
}

var PAINT = {};
PAINT.P1 = function (c, P) {
  c.fillStyle = VIR; c.fillRect(34, 34, 412, 372);
  c.fillStyle = '#fffdf8';
  /* the running bird: a round head, a teardrop body, one raised wing, two legs, a bill */
  c.beginPath(); c.arc(206, 146, 27, 0, 7); c.fill();
  poly(c, [[230, 140], [258, 148], [230, 157]]); c.fill();
  c.beginPath(); c.moveTo(196, 170); c.bezierCurveTo(250, 176, 250, 268, 176, 280); c.bezierCurveTo(120, 286, 96, 262, 78, 242); c.bezierCurveTo(124, 244, 150, 190, 196, 170); c.closePath(); c.fill();
  poly(c, [[150, 214], [92, 150], [128, 156], [112, 118], [186, 196]]); c.fill();
  c.lineWidth = 11; c.strokeStyle = '#fffdf8'; c.lineCap = 'round'; c.lineJoin = 'round';
  poly(c, [[186, 272], [214, 318], [246, 322]], false); c.stroke(); poly(c, [[160, 280], [140, 326], [108, 318]], false); c.stroke();
  arrow(c, 352, 348, 352, 92, 15, 62);
  c.fillStyle = INK; caps(c, P.title, 240, 486, 66, 'center', 400);
  c.fillStyle = INK; para(c, P.lines[0], 240, 552, 32, 38, 410, 'center', 'i');
};
PAINT.P2 = function (c, P, v) {
  c.lineWidth = 6; c.strokeStyle = INK; c.strokeRect(34, 34, 412, 572);
  var words = P.title.split(' '), pencil = words[0], rest = words.slice(1).join(' ');
  /* DAYS struck through, MOVES pencilled above it */
  c.fillStyle = INK; var sz = 34, w = capsWidth(c, P.struck, sz); caps(c, P.struck, 240, 122, sz, 'center');
  c.strokeStyle = PENCIL; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(240 - w / 2 - 8, 114); c.lineTo(240 + w / 2 + 9, 106); c.stroke();
  c.save(); c.translate(244, 84); c.rotate(-0.045); c.fillStyle = PENCIL; fnt(c, 34, 'i'); c.textAlign = 'center'; c.fillText(pencil, 0, 0); c.restore();
  c.fillStyle = INK; capsPara(c, rest, 240, 162, 27, 32, 380);
  /* the number plate on its two hooks */
  c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(120, 246); c.lineTo(360, 246); c.stroke();
  c.save(); c.translate(240, 246); c.rotate(v.swing || 0);
  c.lineWidth = 3.5; c.beginPath(); c.arc(-72, 12, 12, -PI / 2, PI / 2); c.stroke(); c.beginPath(); c.arc(72, 12, 12, -PI / 2, PI / 2); c.stroke();
  c.fillStyle = '#fffdf8'; c.fillRect(-118, 24, 236, 180); c.lineWidth = 4; c.strokeRect(-118, 24, 236, 180);
  c.fillStyle = INK; fnt(c, 148, 'r'); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; var s = String(v.n), tw = c.measureText(s).width;
  if (tw > 210) { c.save(); c.translate(0, 166); c.scale(210 / tw, 1); c.fillText(s, 0, 0); c.restore(); } else c.fillText(s, 0, 166);
  c.restore();
  c.fillStyle = INK; para(c, P.small, 240, 498, 25, 31, 372, 'center', 'r');
};
PAINT.P3 = function (c, P, v) {
  var sizes = [92, 68, 50, 38, 29], ys = [140, 236, 314, 378, 432], al = [1, 0.82, 0.64, 0.5, 0.38], rows = v.rows || [];
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  for (var k = 0; k < 5; k++) {
    c.strokeStyle = HAIR; c.lineWidth = 1.2; c.beginPath(); c.moveTo(60, ys[k] + 14); c.lineTo(420, ys[k] + 14); c.stroke();
    if (!rows[k] || !rows[k].length) continue;
    var s = rows[k].join('   '); fnt(c, sizes[k], 'r'); var w = c.measureText(s).width;
    c.fillStyle = 'rgba(20,32,42,' + al[k] + ')';
    if (w > 396) { c.save(); c.translate(240, ys[k]); c.scale(396 / w, 1); c.fillText(s, 0, 0); c.restore(); } else c.fillText(s, 240, ys[k]);
  }
  c.fillStyle = VIR; c.fillRect(60, 474, 360, 5); c.fillStyle = FLAME; c.fillRect(60, 486, 360, 5);
  c.fillStyle = INK; para(c, P.small, 240, 552, 27, 33, 400, 'center', 'i');
};
PAINT.P4 = function (c, P) {
  c.fillStyle = INK; caps(c, P.title, 240, 92, 54, 'center', 400);
  c.fillStyle = '#fffdf8'; c.fillRect(140, 122, 200, 172); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(140, 122, 200, 172);
  c.fillStyle = INK; var m = [[140, 122, 1, 1], [340, 122, -1, 1], [140, 294, 1, -1], [340, 294, -1, -1]];
  for (var i = 0; i < 4; i++) { poly(c, [[m[i][0] - 6 * m[i][2], m[i][1] - 6 * m[i][3]], [m[i][0] + 30 * m[i][2], m[i][1] - 6 * m[i][3]], [m[i][0] - 6 * m[i][2], m[i][1] + 30 * m[i][3]]]); c.fill(); }
  for (i = 0; i < P.lines.length; i++) para(c, P.lines[i], 240, 348 + i * 40, 28, 34, 410, 'center', i === 1 ? 'i' : 'r');
  /* the fringe of tabs */
  var n = P.tabs.length, tw = 400 / n; c.strokeStyle = INK; c.lineWidth = 1.5; c.setLineDash([]); c.beginPath(); c.moveTo(40, 478); c.lineTo(440, 478); c.stroke();
  for (i = 0; i < n; i++) {
    if (i) { c.setLineDash([7, 6]); c.beginPath(); c.moveTo(40 + i * tw, 478); c.lineTo(40 + i * tw, 606); c.stroke(); c.setLineDash([]); }
    c.save(); c.translate(40 + (i + 0.5) * tw + 13, 542); c.rotate(-PI / 2); c.fillStyle = INK; caps(c, P.tabs[i], 0, 0, 40, 'center'); c.restore();
  }
};
PAINT.P5 = function (c, P, v) {
  c.strokeStyle = INK; c.lineWidth = 1.5; c.strokeRect(58, 40, 364, 560); c.strokeRect(66, 48, 348, 544);
  /* seven grapes */
  var g = [[-28, 0], [0, 0], [28, 0], [-14, 24], [14, 24], [0, 48], [0, -24]];
  c.strokeStyle = DEEP; c.lineWidth = 3; c.beginPath(); c.moveTo(240, 84); c.quadraticCurveTo(246, 66, 262, 62); c.stroke();
  c.fillStyle = VIR; c.beginPath(); c.moveTo(262, 62); c.quadraticCurveTo(292, 52, 300, 74); c.quadraticCurveTo(278, 82, 262, 62); c.fill();
  for (var i = 0; i < 7; i++) { c.beginPath(); c.arc(240 + g[i][0], 110 + g[i][1], 13.5, 0, 7); c.fillStyle = '#9d4f46'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 1.5; c.stroke(); }
  c.fillStyle = INK; caps(c, P.title, 240, 222, 46, 'center', 320);
  c.strokeStyle = GOLD; c.lineWidth = 1.5; c.beginPath(); c.moveTo(150, 238); c.lineTo(330, 238); c.stroke();
  var y = 276, ticks = v.ticks || [];
  for (i = 0; i < P.lines.length; i++) {
    var y0 = y; c.fillStyle = INK; y = para(c, P.lines[i], 248, y, 22.5, 27, 286, 'center', 'r') + 13;
    for (var k = 0; k < P5_KEYS.length; k++) if (P.lines[i].indexOf(P5_KEYS[k]) === 0 && ticks.indexOf(P5_KEYS[k]) >= 0) {
      c.strokeStyle = PENCIL; c.lineWidth = 3.4; c.lineCap = 'round'; c.lineJoin = 'round'; poly(c, [[78, y0 - 9], [86, y0 + 1], [102, y0 - 21]], false); c.stroke(); }
  }
  c.fillStyle = INK; para(c, P.small, 240, 566, 21.5, 26, 320, 'center', 'i');
};
PAINT.P7 = function (c, P) {
  c.fillStyle = LEAF; c.beginPath(); c.arc(300, 206, 78, 0, 7); c.fill();
  c.fillStyle = VIR; poly(c, [[62, 384], [226, 150], [418, 384]]); c.fill();
  c.fillStyle = '#fffdf8'; poly(c, [[226, 150], [262, 194], [240, 186], [226, 204], [210, 184], [192, 198]]); c.fill();
  /* a small bird, two strokes */
  c.strokeStyle = INK; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(96, 112); c.quadraticCurveTo(122, 84, 140, 112); c.quadraticCurveTo(160, 86, 186, 106); c.stroke();
  c.fillStyle = INK; capsPara(c, P.title, 240, 462, 50, 54, 404);
  var w = capsWidth(c, P.title, 50); c.fillStyle = INK; para(c, P.lines[0], 240, w > 404 ? 574 : 536, 31, 37, 404, 'center', 'i');
};
PAINT.P9 = function (c, P) {
  flameLeaf(c, 240, 176, 78, 0);
  c.strokeStyle = LINE; c.lineWidth = 1.4; c.beginPath(); c.moveTo(120, 206); c.lineTo(360, 206); c.stroke();
  c.fillStyle = INK; fnt(c, 31, 'r'); c.textAlign = 'center';
  for (var i = 0; i < P.lines.length; i++) { var w = c.measureText(P.lines[i]).width; if (w > 404) { c.save(); c.translate(240, 276 + i * 50); c.scale(404 / w, 1); c.fillText(P.lines[i], 0, 0); c.restore(); } else c.fillText(P.lines[i], 240, 276 + i * 50); }
  c.fillStyle = INK; caps(c, P.credit, 240, 392, 19, 'center', 404);
  c.beginPath(); c.moveTo(120, 422); c.lineTo(360, 422); c.stroke();
  c.save(); c.translate(244, 508); c.rotate(-0.035); c.fillStyle = PENCIL; fnt(c, 28, 'i'); c.textAlign = 'center'; c.fillText(P.pencil, 0, 0); c.restore();
};
function tallyMarks(c, n, x, y, w, rowH) {
  var per = 10, gw = w / per, i; c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = 2.6;
  for (i = 0; i < n; i++) {
    var gi = Math.floor(i / 5), k = i % 5, gx = x + (gi % per) * gw, gy = y + Math.floor(gi / per) * rowH, j1 = (hash01(i * 3 + 1) - 0.5) * 2.4, j2 = (hash01(i * 3 + 2) - 0.5) * 2.4;
    c.beginPath();
    if (k < 4) { c.moveTo(gx + 5 + k * 7.5 + j1, gy + j2 * 0.6); c.lineTo(gx + 5 + k * 7.5 + j2, gy + rowH * 0.66 + j1 * 0.6); }
    else { c.moveTo(gx + 1, gy + rowH * 0.56 + j1); c.lineTo(gx + 32, gy + rowH * 0.12 + j2); }
    c.stroke();
  }
}
PAINT.P10 = function (c, P, v) {
  c.beginPath(); c.arc(240, 142, 92, 0, 7); c.fillStyle = '#fffdf8'; c.fill(); c.lineWidth = 15; c.strokeStyle = VIR; c.stroke();
  c.fillStyle = INK; arrow(c, 240, 206, 240, 72, 12, 54);
  c.fillStyle = INK; caps(c, P.title, 240, 310, 62, 'center', 400);
  var y = para(c, P.lines[0], 240, 352, 22.5, 27, 448, 'center', 'r');
  y = para(c, P.lines[1].replace('[tally]', '').trim(), 240, y + 8, 22, 27, 430, 'center', 'i');
  tallyMarks(c, Math.min(v.tally | 0, 200), 42, y - 6, 396, (v.tally | 0) > 150 ? 34 : 44);
};
PAINT.P11 = function (c, P) {
  c.fillStyle = INK; caps(c, P.title, 240, 84, 40, 'center', 404);
  c.strokeStyle = GOLD; c.lineWidth = 1.5; c.beginPath(); c.moveTo(60, 104); c.lineTo(420, 104); c.stroke();
  /* five steps, an arrow up and an arrow down */
  var i, pts = [[46, 356]]; for (i = 0; i < 5; i++) { pts.push([46 + i * 32, 356 - (i + 1) * 30]); pts.push([46 + (i + 1) * 32, 356 - (i + 1) * 30]); } pts.push([206, 356]);
  c.fillStyle = VIR; poly(c, pts); c.fill();
  c.fillStyle = INK; arrow(c, 52, 290, 150, 196, 5, 24); arrow(c, 178, 150, 80, 244, 5, 24);
  /* a window with a hole shaped like a star, and three pieces of glass */
  c.fillStyle = '#bcd3df'; c.fillRect(270, 140, 164, 196); c.strokeStyle = INK; c.lineWidth = 7; c.strokeRect(270, 140, 164, 196);
  c.lineWidth = 4; c.beginPath(); c.moveTo(352, 140); c.lineTo(352, 336); c.moveTo(270, 238); c.lineTo(434, 238); c.stroke();
  var st = []; for (i = 0; i < 14; i++) { var a = i / 14 * 2 * PI + 0.3, r = i % 2 ? 22 : 48 + 16 * hash01(i + 40); st.push([356 + Math.cos(a) * r, 232 + Math.sin(a) * r]); }
  c.fillStyle = PAPER2; poly(c, st); c.fill(); c.lineWidth = 2.2; c.strokeStyle = INK; c.stroke();
  c.fillStyle = '#bcd3df'; c.lineWidth = 2; var sh = [[[300, 372], [326, 352], [334, 380]], [[352, 384], [372, 356], [392, 378], [374, 392]], [[410, 370], [430, 358], [426, 386]]];
  for (i = 0; i < 3; i++) { poly(c, sh[i]); c.fill(); c.stroke(); }
  for (i = 0; i < P.lines.length; i++) {
    var k = P.lines[i].indexOf(':') + 1, head = P.lines[i].slice(0, k), tail = P.lines[i].slice(k), y = 462 + i * 76;
    c.fillStyle = INK; caps(c, head, 240, y, 37, 'center'); para(c, tail.trim(), 240, y + 36, 30, 34, 404, 'center', 'i');
  }
};
PAINT.P12 = function (c, P, v) {
  c.fillStyle = INK; caps(c, P.title, 240, 88, 54, 'center', 400);
  c.fillStyle = INK; c.fillRect(34, 110, 412, 496);
  for (var i = 0; i < P.lines.length; i++) {
    var y = 116 + i * 97, lit = v.lit === i, k = P.lines[i].indexOf(':'), head = P.lines[i].slice(0, k), tail = P.lines[i].slice(k + 1).trim();
    if (lit) { c.fillStyle = LEAF; c.fillRect(40, y, 400, 91); }
    else { c.strokeStyle = 'rgba(248,243,228,0.28)'; c.lineWidth = 1.2; c.strokeRect(40.5, y + 0.5, 399, 90); }
    c.fillStyle = lit ? INK : '#f8f3e4'; caps(c, head, 56, y + 39, 35, 'left', 372);
    c.fillStyle = lit ? INK : '#e9d9a6'; fnt(c, 30, 'i'); c.textAlign = 'right'; var w = c.measureText(tail).width;
    if (w > 372) { c.save(); c.translate(426, y + 77); c.scale(372 / w, 1); c.fillText(tail, 0, 0); c.restore(); } else c.fillText(tail, 426, y + 77);
  }
};
PAINT.P14 = function (c, P) {
  c.fillStyle = INK; caps(c, P.title, 240, 98, 58, 'center', 400);
  c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(44, 122); c.lineTo(436, 122); c.stroke(); c.lineWidth = 1; c.beginPath(); c.moveTo(44, 129); c.lineTo(436, 129); c.stroke();
  var y = 184;
  for (var i = 0; i < P.lines.length; i++) {
    var k = P.lines[i].indexOf(' '), num = P.lines[i].slice(0, k), text = P.lines[i].slice(k + 1);
    c.fillStyle = FLAME; fnt(c, 34, 'r'); c.textAlign = 'left'; c.fillText(num, 48, y);
    c.fillStyle = INK; y = para(c, text, 96, y, 29, 35, 340, 'left', 'r') + 26;
  }
};
PAINT.P16 = function (c, P) {
  c.fillStyle = INK; var y = capsPara(c, P.title, 240, 150, 52, 62, 380);
  c.strokeStyle = GOLD; c.lineWidth = 1.5; c.beginPath(); c.moveTo(150, y - 22); c.lineTo(330, y - 22); c.stroke();
  c.fillStyle = INK; para(c, P.lines[0], 240, y + 36, 31, 36, 400, 'center', 'i');
};
function paintLabel(c, x, y, w, h) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); c.scale(w / 512, h / 128);
  c.fillStyle = PAPER2; c.fillRect(0, 0, 512, 128); c.strokeStyle = GOLD; c.lineWidth = 2; c.strokeRect(5, 5, 502, 118);
  flameLeaf(c, 256, 62, 34, 0);
  c.fillStyle = INK; fnt(c, 23, 'i'); c.textAlign = 'center'; var k = LABEL.indexOf('. ') + 1;
  c.fillText(LABEL.slice(0, k), 256, 88); c.fillText(LABEL.slice(k + 1), 256, 114);
  c.restore();
}
function posterById(id) { for (var i = 0; i < POSTERS.length; i++) if (POSTERS[i].id === id) return POSTERS[i]; return null; }
/* cells of the atlas: four across, three down, each 1/4 of the width and 5/16 of the height; the label lies in the strip underneath */
function cellOf(id, size) { var K = getK(), i = K.POSTERS.indexOf(id), cw = size / 4, ch = size * 5 / 16; return { x: (i % 4) * cw, y: Math.floor(i / 4) * ch, w: cw, h: ch }; }
function labelCell(size) { return { x: 0, y: size * 15 / 16, w: size / 4, h: size / 16 }; }
function paintPoster(c, id, size, value) {
  var cell = cellOf(id, size), P = posterById(id);
  c.save(); c.beginPath(); c.rect(cell.x, cell.y, cell.w, cell.h); c.clip(); c.translate(cell.x, cell.y); c.scale(cell.w / 480, cell.h / 640);
  c.setLineDash([]); c.globalAlpha = 1; c.lineCap = 'butt'; c.lineJoin = 'miter';
  plate(c, getK().POSTERS.indexOf(id) + 1);
  PAINT[id](c, P, value || {});
  c.restore(); return cell;
}

/* ===================================================== the sky: one function body for B's 'sky' material (3.7.1) ===================================================== */
/* A wash from horizon to zenith, a far bank, cumulus overhead, and a floor of cloud far below the cage, which is most of what the home
   view sees. Colours come from the env. uDrift is the wind's own clock. uOct is the number of octaves (cut 4). uIntro runs the opening wash. */
var SKY_SRC = [
'  float tooth = toothAt();',
'  float up = dir.y;',
'  vec3 dsun = normalize(uDiscDir);',
'  vec3 c = mix(uHor, uZen, smoothstep(-0.04, 0.8, up));',
'  vec3 hz = normalize(vec3(dir.x, 0.0, dir.z) + vec3(1e-4, 0.0, 0.0));',
'  float toSun = max(dot(hz, normalize(vec3(dsun.x, 0.0, dsun.z) + vec3(1e-4, 0.0, 0.0))), 0.0);',
'  c = mix(c, uDiscCol, uSunDisc * 0.38 * toSun * toSun * toSun * smoothstep(0.55, 0.0, abs(up)));',
'  float norm = uOct > 3.5 ? 0.9375 : (uOct > 2.5 ? 0.875 : 0.75);',
'  float lines = 0.0;',
'  if (up > -0.03) {',
'    float nb = vn3(dir * vec3(3.2, 13.0, 3.2) + vec3(uDrift.x * 0.2, 0.0, uDrift.y * 0.2)) * 0.62 + vn3(dir * vec3(7.4, 26.0, 7.4) + 4.7) * 0.38;',
'    float bank = smoothstep(0.50, 0.72, nb + 0.30 - up * 2.4) * smoothstep(-0.03, 0.015, up);',
'    vec3 bc = mix(uCloudShade, uCloudLit, smoothstep(0.35, 0.8, nb + toSun * 0.2));',
'    c = mix(c, mix(bc, uHor, 0.35), bank * 0.8 * (1.0 - 0.75 * uXray));',
'    vec2 q = dir.xz / (up + 0.24) * 1.15 + uDrift * 0.6 + vec2(uCamYaw, uCamPitch) * 0.15;',
'    q += (vec2(vn2(q * 0.7 + 3.1), vn2(q * 0.7 + 9.4)) - 0.5) * 0.8;',
'    float n = 0.0; float a = 0.5; float f = 1.0;',
'    for (int i = 0; i < 4; i++) { if (float(i) >= uOct) break; n += a * vn2(q * f); f *= 2.03; a *= 0.5; }',
'    n /= norm;',
'    float d = mix(smoothstep(0.54, 0.70, n), smoothstep(0.585, 0.615, n), 0.35) * smoothstep(0.02, 0.22, up) * (1.0 - 0.45 * uNight);',   // part of the mask is hard, so the whites keep a watercolour edge under a wide lens
'    float lt = smoothstep(0.56, 0.86, n + dot(dir, dsun) * 0.10);',
'    vec3 cc = mix(uCloudShade, mix(uCloudLit, PAPER, 0.35 * (1.0 - uNight)), lt);',
'    float tide = smoothstep(0.47, 0.54, n) * (1.0 - smoothstep(0.54, 0.60, n)) * smoothstep(0.02, 0.22, up);',
'    c *= 1.0 - 0.10 * tide * (1.0 - uXray);',
'    c = mix(c, cc, d * (1.0 - 0.75 * uXray));',
'    lines += (smoothstep(0.022, 0.0, abs(n - 0.54)) + smoothstep(0.022, 0.0, abs(n - 0.64)) + smoothstep(0.022, 0.0, abs(n - 0.74))) * smoothstep(0.02, 0.22, up);',
'  }',
'  if (up < 0.03) {',
'    float dn = max(-up, 0.003);',
'    float t = (uCam.y + 64.0) / dn;',
'    vec2 p = uCam.xz + dir.xz * t;',
'    vec2 q = p * 0.0105 + uDrift * 0.35;',
'    q += (vec2(vn2(q * 0.6 + 5.3), vn2(q * 0.6 + 1.7)) - 0.5) * 0.9;',
'    float n = 0.0; float a = 0.5; float f = 1.0;',
'    for (int i = 0; i < 4; i++) { if (float(i) >= uOct) break; n += a * vn2(q * f); f *= 2.03; a *= 0.5; }',
'    n /= norm;',
'    float d = smoothstep(0.47, 0.63, n);',
'    float lean = 0.0;',
'    if (uOct > 2.5) lean = (vn2(q * 1.3 + dsun.xz * 0.22) - vn2(q * 1.3 - dsun.xz * 0.22)) * 0.9;',
'    float lt = smoothstep(0.50, 0.80, n + lean * 0.45);',
'    vec3 deep = mix(uZen, uHor, 0.16) * mix(0.94, 0.72, uNight);',
'    vec3 cc = mix(uCloudShade, mix(uCloudLit, PAPER, 0.30 * (1.0 - uNight)), lt);',
'    float tide = smoothstep(0.40, 0.47, n) * (1.0 - smoothstep(0.47, 0.53, n));',
'    vec3 fl = mix(deep * (1.0 - 0.10 * tide), cc, d * (1.0 - 0.75 * uXray));',
'    vec2 ps = -dsun.xz / max(dsun.y, 0.16) * 64.0;',
'    fl *= 1.0 - 0.15 * smoothstep(30.0, 7.0, length(p - ps)) * (1.0 - uNight) * (1.0 - uXray);',
'    float fog = exp(-t * 0.0011);',
'    vec3 haze = mix(uHor, uZen, 0.22);',
'    fl = mix(haze, fl, fog);',
'    c = mix(c, fl, smoothstep(0.03, -0.03, up));',
'    lines += (smoothstep(0.02, 0.0, abs(n - 0.47)) + smoothstep(0.02, 0.0, abs(n - 0.56)) + smoothstep(0.02, 0.0, abs(n - 0.65))) * fog * smoothstep(0.03, -0.03, up);',
'  }',
'  float dd = dot(dir, dsun);',
'  c = mix(c, uDiscCol, smoothstep(0.99880, 0.99912, dd) * uSunDisc * (1.0 - uXray));',
'  c += uDiscCol * pow(max(dd, 0.0), 90.0) * 0.14 * uSunDisc * (1.0 - uXray);',
'  c = mix(c, vec3(0.50, 0.56, 0.58), clamp(lines, 0.0, 1.0) * 0.42 * uXray);',
'  c = mix(PAPER, c, 1.0 - 0.10 * tooth * (1.0 - 0.9 * uNight));',
'  if (uIntro < 1.6) {',
'    vec2 r = (px - vec2(0.0, uView.y)) / uView.y;',
'    float rr = length(r) / length(vec2(uView.x / uView.y, 1.0));',
'    rr += (vn2(px * 0.011) - 0.5) * 0.24 + (vn2(px * 0.07) - 0.5) * 0.05;',
'    float edge = uIntro * 1.4 - 0.14;',
'    float w = smoothstep(edge, edge - 0.09, rr);',
'    float tl = smoothstep(edge - 0.06, edge - 0.02, rr) * w;',
'    c = mix(PAPER, c * (1.0 - 0.16 * tl), w);',
'  }',
'  return c;'
].join('\n');

/* ===================================================== the part: meshes built once, moved every frame ===================================================== */
var MEM = { envMem: {}, skip: false, drift: [0, 0], driftAt: null };   // kept for the life of the page: the opening is seen once
var G = null;                                                          // everything made for the present GL context
var STAR_MAX = 256, CRUMB_MAX = 40;

function recalcNormals(s) {
  var n = s.pos.length / 3, nr = new Float32Array(n * 3), i, p = s.pos, ix = s.idx;
  for (i = 0; i < ix.length; i += 3) { var a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
    var ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    nr[a] += nx; nr[a + 1] += ny; nr[a + 2] += nz; nr[b] += nx; nr[b + 1] += ny; nr[b + 2] += nz; nr[c] += nx; nr[c + 1] += ny; nr[c + 2] += nz; }
  for (i = 0; i < n; i++) { var l = Math.hypot(nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]) || 1; nr[i * 3] /= l; nr[i * 3 + 1] /= l; nr[i * 3 + 2] /= l; }
  s.nrm = nr; return s;
}
function skin(spec, j) { var n = spec.pos.length / 3, i; spec.joints = new Uint8Array(n * 4); spec.weights = new Float32Array(n * 4); for (i = 0; i < n; i++) { spec.joints[i * 4] = j; spec.weights[i * 4] = 1; } return spec; }
function putJoint(J, i, M) { for (var k = 0; k < 3; k++) { J[i * 12 + k * 4] = M[k]; J[i * 12 + k * 4 + 1] = M[4 + k]; J[i * 12 + k * 4 + 2] = M[8 + k]; J[i * 12 + k * 4 + 3] = M[12 + k]; } }
function domeRho(s) {   // the pointed dome: how far out a wire stands at height s (0 at the wall top, 1 at the boss)
  var P = [[0, 1], [0.14, 0.975], [0.32, 0.85], [0.52, 0.60], [0.70, 0.34], [0.85, 0.15], [1, 0.03]], i = 0;
  while (i < P.length - 2 && s > P[i + 1][0]) i++;
  var t = clamp((s - P[i][0]) / (P[i + 1][0] - P[i][0]), 0, 1), p0 = P[Math.max(0, i - 1)][1], p1 = P[i][1], p2 = P[i + 1][1], p3 = P[Math.min(P.length - 1, i + 2)][1];
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
}
function archPath(n) {   // the centre line of the arch moulding, in the plane x = R, from the floor up one side, over, and down the other
  var L = layout(), A = L.arch, pts = [[L.R, L.floor, A.hw], [L.R, A.spring, A.hw]], i, th0 = 0, th1 = Math.acos(A.hw / A.rad);
  for (i = 1; i <= n; i++) { var th = th0 + (th1 - th0) * i / n; pts.push([L.R, A.spring + A.rad * Math.sin(th), -A.hw + A.rad * Math.cos(th)]); }
  for (i = n - 1; i >= 0; i--) { var t2 = th0 + (th1 - th0) * i / n; pts.push([L.R, A.spring + A.rad * Math.sin(t2), A.hw - A.rad * Math.cos(t2)]); }
  pts.push([L.R, L.floor, -A.hw]); return pts;
}

function init(ctx) {
  var K = ctx.K, L = layout(), m4 = ctx.mat4, T = ctx.tier, lite = T === 0, segs = lite ? 12 : T === 1 ? 20 : 28;
  var B = root.BBScene && root.BBScene.builders;
  function rib(pts, o) { return B && B.ribbonSpec ? B.ribbonSpec(pts, o) : ctx.ribbon(pts, o).spec; }
  function ribMesh(list) { var s = ctx.merge(list); s.ribbon = true; return ctx.mesh(s); }
  function at(s, x, y, z) { return ctx.transform(s, m4.translation(x, y, z)); }
  function col(s, c) { return ctx.paint(s, c); }
  var g = G = { ctx: ctx, K: K, tier: T, d: {}, tris: 0, sig: {}, redraws: {}, starsShown: 0, gauge: [null, null], table: null, feed: null, boxes: {} };
  function D(name, o) { var d = ctx.drawable(o); g.d[name] = d; if (o.mesh && o.mesh.n) g.tris += o.mesh.n / 3 * (o.instances || 1); return d; }

  /* ---- the sky ---- */
  g.d.sky = ctx.drawable({ mesh: ctx.mesh(ctx.quad(1, 1)), material: ctx.material('sky', { source: SKY_SRC, uniforms: { uDrift: [0, 0], uOct: lite ? 2 : 4, uIntro: 9, uView: [640, 480], uDiscDir: [0.5, 0.2, 0.8], uDiscCol: [0.95, 0.7, 0.3] } }), layer: 'sky', xray: 'keep' });

  /* ---- the stars: one soft quad each, always facing the eye ---- */
  D('stars', { mesh: ctx.mesh(ctx.quad(1, 1)), material: ctx.material('glow', { soft: true, billboard: true }), instances: STAR_MAX, layer: 'clear', xray: 'keep' });
  g.d.stars.visible = false;

  /* ---- solid furniture in one wash: floor tray, perches and posts, gauge faces, poster pegs ---- */
  var st = [], s, i, k;
  s = ctx.transform(ctx.lathe([[0, L.floor - 1.0], [L.VR - 0.9, L.floor - 0.95], [L.VR + 0.05, L.floor - 0.5, 1], [L.VR + 0.05, L.floor + 0.05, 1], [L.VR - 0.5, L.floor - 0.02], [10.31, L.floor - 0.02], [10.30, L.floor - 0.02], [10.22, L.floor - 0.02], [10.21, L.floor - 0.02], [10.05, L.floor - 0.02], [10.04, L.floor - 0.02], [10.00, L.floor - 0.02], [9.99, L.floor - 0.02], [6.71, L.floor - 0.02], [6.70, L.floor - 0.02], [6.64, L.floor - 0.02], [6.63, L.floor - 0.02], [0, L.floor - 0.02]], 8), m4.rotY(PI / 8));
  col(s, function (x, y, z) { var r = Math.hypot(x, z); if (!(y > L.floor - 0.1 && r < L.VR - 0.4)) return '#b9a57c';
    /* the paper liner (5.11): a border band, a double ruled line inside it, and one faint rule round the pedestal */
    if (r > 10.305) return '#efe6cc'; if (r > 10.215 || (r > 9.995 && r < 10.045)) return '#c9b98e'; if (r > 6.635 && r < 6.705) return '#ddd2b0'; return '#f8f3e4'; }); st.push(s);
  for (k = 0; k < 2; k++) {
    var pz = (k === 0 ? 1 : -1) * K.PERCH_Z, py = K.PERCH_Y;
    s = ctx.lathe([[0.62, L.floor], [0.62, L.floor + 0.14, 1], [0.34, L.floor + 0.3], [0.22, L.floor + 0.9], [0.17, -1.2], [0.24, -0.45], [0.17, -0.1], [0.19, 0.55], [0.28, py - 0.42], [0.2, py - 0.2]], Math.max(8, segs - 4));
    col(s, function (x, y) { return y < L.floor + 0.2 ? '#7d6846' : '#9a8058'; }); st.push(at(s, 0, 0, pz));
    s = ctx.transform(ctx.lathe([[0, -L.perchLen / 2], [0.2, -L.perchLen / 2, 1], [0.2, L.perchLen / 2, 1], [0, L.perchLen / 2]], Math.max(8, segs - 6)), m4.rotZ(PI / 2));
    col(s, function (x) { var w = smooth(1 - Math.abs(x) / 1.5); return [mix(0.416, 0.722, w), mix(0.318, 0.608, w), mix(0.227, 0.471, w), 1]; }); st.push(at(s, 0, py - 0.2, pz));
    /* the trust gauge: a brass disc with a pale face, turned to the arch */
    s = ctx.transform(ctx.lathe([[0, 0], [0.5, 0, 1], [0.5, 0.07, 1], [0.43, 0.085, 1], [0.43, 0.075], [0, 0.075]], Math.max(12, segs)), m4.rotZ(-PI / 2));
    col(s, function (x, y, z) { return Math.hypot(y, z) < 0.44 && x > 0.06 ? '#f3ead0' : '#a8822e'; }); st.push(at(s, L.gaugeX - 0.075, L.gaugeY, pz));
  }
  for (i = 0; i < K.POSTERS.length; i++) {   // two wooden pegs a poster
    var pl = L.places[K.POSTERS[i]], tx = [pl.normal[2], 0, -pl.normal[0]];
    for (k = -1; k <= 1; k += 2) { s = ctx.transform(ctx.box(0.07, 0.17, 0.05), m4.compose(m4.translation(pl.centre[0] + tx[0] * k * 0.95 + pl.normal[0] * 0.04, pl.centre[1] + L.poster.h / 2 + 0.02, pl.centre[2] + tx[2] * k * 0.95 + pl.normal[2] * 0.04), m4.rotY(pl.yaw)));
      col(s, '#b89b78'); st.push(s); }
  }

  /* ---- gold: the three bands, the boss, the compasses and the ring ---- */
  var gl = [], ys = [L.floor, L.floor + 10, L.wallTop];
  for (k = 0; k < 3; k++) for (i = 0; i < 8; i++) {
    if (k === 1 && i === 0) continue;
    gl.push(ctx.transform(ctx.box(0.035, 0.135, L.half + 0.04), m4.compose(m4.rotY(-i * PI / 4), m4.translation(L.R + 0.04, ys[k] + (k === 0 ? 0.14 : 0), 0))));
  }
  var fin = [at(ctx.sphere(0.36, 10), 0, L.apex, 0)];
  for (k = -1; k <= 1; k += 2) fin.push(ctx.transform(ctx.box(0.045, 0.86, 0.045), m4.compose(m4.translation(k * 0.3, L.apex + 1.1, 0), m4.rotZ(k * 0.33))));
  fin.push(at(ctx.sphere(0.13, 8), 0, L.apex + 1.95, 0));
  var ring = []; for (i = 0; i <= 14; i++) ring.push([0.34 * Math.cos(i / 14 * 2 * PI), L.apex + 2.4 + 0.34 * Math.sin(i / 14 * 2 * PI), 0]);
  fin.push(ctx.tube(ring, 0.05, 5));
  var gm = ctx.material('gold', {});
  D('gold', { mesh: ctx.mesh(ctx.merge(gl)), material: gm, xray: 'hairline' });
  D('finial', { mesh: ctx.mesh(ctx.merge(fin)), material: gm, xray: 'hairline' });

  /* ---- the arch: a half-round moulding struck from two centres, with seven leaf flames up each side ---- */
  var ar = [ctx.tube(archPath(lite ? 9 : 16), 0.10, lite ? 5 : 8)], A = L.arch, leaf = [[0, 0], [0.07, 0.1], [0.095, 0.27], [0.06, 0.47], [0, 0.66], [-0.06, 0.47], [-0.095, 0.27], [-0.07, 0.1]];
  var th1 = Math.acos(A.hw / A.rad);
  for (k = -1; k <= 1; k += 2) for (i = 1; i <= 7; i++) {
    var th = th1 * (i - 0.35) / 7.2, cy = A.spring + A.rad * Math.sin(th), cz = k * (A.hw - A.rad * Math.cos(th)) * -1;
    /* the leaf lies in the plane of the arch and leans outward along the radius */
    var lf = ctx.transform(ctx.extrude(leaf, 0.07, 0.02), m4.compose(m4.translation(L.R, cy, cz), m4.rotX(k * (PI / 2 - th)), m4.translation(0, 0.05, 0), m4.rotX(-k * 0.6), m4.rotY(PI / 2), m4.scaling(0.72)));
    ar.push(lf);
  }
  ar.push(ctx.transform(ctx.extrude(leaf, 0.08, 0.02), m4.compose(m4.translation(L.R, A.apex + 0.06, 0), m4.rotY(PI / 2), m4.scaling(1.3))));
  D('arch', { mesh: ctx.mesh(ctx.merge(ar)), material: gm, outline: false, xray: 'hide' });

  /* ---- the swing, the seed dish and the water bell ---- */
  var sw = [], SL = L.swingLen;
  s = ctx.transform(ctx.lathe([[0, -1.65], [0.13, -1.65, 1], [0.13, 1.65, 1], [0, 1.65]], 8), m4.rotZ(PI / 2)); col(s, '#8a6f4d'); sw.push(at(s, 0, -SL, 0));
  for (k = -1; k <= 1; k += 2) { s = ctx.tube([[k * 1.35, 0, 0], [k * 1.35, -SL, 0]], 0.028, 4); col(s, '#b98619'); sw.push(s); }
  D('swing', { mesh: ctx.mesh(ctx.merge(sw)), material: ctx.material('wash', { base: [1, 1, 1] }), xray: 'hide' });
  var ex = [];
  s = ctx.transform(ctx.lathe([[0, 0], [0.52, 0, 1], [0.64, 0.46], [0.6, 0.46, 1], [0.49, 0.07], [0, 0.07]], Math.max(10, segs - 4)), m4.scaling(1, 1, 0.62));
  col(s, function (x, y) { return y > 0.4 ? '#5f93b8' : '#f4f1e6'; }); ex.push(at(s, L.dish[0], L.dish[1], L.dish[2]));
  for (i = 0; i < 9; i++) { s = ctx.transform(ctx.sphere(0.075, 6), m4.scaling(1.5, 0.7, 1)); col(s, i % 3 ? '#cdb37a' : '#8f8a78');
    ex.push(at(s, L.dish[0] + (hash01(i * 5 + 1) - 0.5) * 0.7, L.dish[1] + 0.12 + hash01(i * 5 + 2) * 0.08, L.dish[2] + (hash01(i * 5 + 3) - 0.5) * 0.36)); }
  s = ctx.tube([[L.dish[0], L.dish[1] + 0.4, L.dish[2] + 0.38], [L.dish[0], L.dish[1] + 0.8, L.dish[2] + 0.6]], 0.03, 4); col(s, '#b98619'); ex.push(s);
  s = ctx.lathe([[0.12, 0.06], [0.12, 0.18], [0.22, 0.28], [0.36, 0.55], [0.34, 0.85], [0.12, 1.15], [0.06, 1.25]], Math.max(10, segs - 4)); col(s, '#cfe1e8'); ex.push(at(s, L.bell[0], L.bell[1], L.bell[2]));
  s = ctx.lathe([[0, 0], [0.34, 0, 1], [0.4, 0.14], [0.36, 0.14, 1], [0.3, 0.05], [0, 0.05]], Math.max(10, segs - 4)); col(s, '#e9eef0'); ex.push(at(s, L.bell[0], L.bell[1] - 0.05, L.bell[2]));
  s = ctx.tube([[L.bell[0], L.bell[1] + 1.25, L.bell[2]], [L.bell[0], L.bell[1] + 1.5, L.bell[2] - 0.6]], 0.03, 4); col(s, '#b98619'); ex.push(s);
  st.push(ctx.merge(ex));

  /* ---- gauge needles (0, 1) and their gold notches (2, 3): one small bar, four times ---- */
  s = at(ctx.box(0.018, 0.2, 0.03), 0, 0.2, 0);
  D('needles', { mesh: ctx.mesh(s), material: ctx.material('wash', { base: [1, 1, 1], noise: 0 }), instances: 4, xray: 'keep' });

  /* ---- the posters: twelve sheets in one mesh, each hung from its own joint so that it can lift in the wind ---- */
  var size = lite ? 1024 : 2048, tc = ctx.textCanvas(size, size); g.atlas = tc; g.size = size;
  var ps = [], PW = L.poster.w, PH = L.poster.h;
  for (i = 0; i < K.POSTERS.length; i++) {
    var id = K.POSTERS[i], cell = cellOf(id, size), nx = id === 'P16' ? 6 : 1, ny = id === 'P16' ? 8 : 1, q = ctx.grid(nx, ny), n = q.pos.length / 3, j;
    q.joints = new Uint8Array(n * 4); q.weights = new Float32Array(n * 4);
    for (j = 0; j < n; j++) {
      var u = q.uv[j * 2], v = q.uv[j * 2 + 1], x = (u - 0.5) * PW, y = (v - 1) * PH, z = 0;
      if (id === 'P16') { var cu = smooth((u - 0.52) / 0.48) * smooth((0.4 - v) / 0.4), cv = cu * cu; z = cv * 0.75; x -= cv * 0.5; y += cv * 0.55; }   // its own corner curls away from the wires
      q.pos[j * 3] = x; q.pos[j * 3 + 1] = y; q.pos[j * 3 + 2] = z;
      q.uv[j * 2] = (cell.x + 1 + u * (cell.w - 2)) / size; q.uv[j * 2 + 1] = 1 - (cell.y + 1 + (1 - v) * (cell.h - 2)) / size;
      q.joints[j * 4] = i; q.weights[j * 4] = 1;
    }
    if (id === 'P16') recalcNormals(q);
    ps.push(q);
    var pl2 = L.places[id], t2 = [pl2.normal[2], 0, -pl2.normal[0]], c0 = pl2.centre, hw = PW / 2, hh = PH / 2, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (k = 0; k < 4; k++) { var cp = [c0[0] + t2[0] * (k & 1 ? hw : -hw), c0[1] + (k & 2 ? hh : -hh), c0[2] + t2[2] * (k & 1 ? hw : -hw)]; for (j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], cp[j] - 0.06); mx[j] = Math.max(mx[j], cp[j] + 0.06); } }
    g.boxes[id] = { min: mn, max: mx }; ctx.pickBox(id, mn, mx);
  }
  checkFonts();
  var c2 = tc.c2d; c2.fillStyle = PAPER2; c2.fillRect(0, 0, size, size);
  g.feed = feed(null, null); g.feed.P2.swing = 0;
  for (i = 0; i < K.POSTERS.length; i++) paintPoster(c2, K.POSTERS[i], size, g.feed[K.POSTERS[i]]);
  var lc = labelCell(size); paintLabel(c2, lc.x, lc.y, lc.w, lc.h);
  g.tex = ctx.texture(tc.canvas);
  D('posters', { mesh: ctx.mesh(ctx.merge(ps)), material: ctx.material('paper', { texture: g.tex, lit: 0.6 }), joints: 12, xray: 'drain' });
  g.joints = new Float32Array(144);
  tc.fontsReady.then(function () { if (G !== g) return; checkFonts(); g.sig = {}; g.repaintAll = true; });

  /* ---- the break table: found things at bird scale (5.14) ---- */
  var tb = L.table, ty = tb.top, tl = [];
  s = ctx.lathe([[0.53, 0], [0.53, 0.1, 1], [0.3, 0.15], [0.3, 1.08], [0.53, 1.13, 1], [0.53, 1.23, 1], [0, 1.23]], segs, { capBottom: true }); col(s, '#c9ad7c'); tl.push(s);
  s = ctx.lathe([[0.3, 0.26], [0.37, 0.31], [0.375, 0.74], [0.3, 0.79]], segs); col(s, function (x, y) { return Math.floor(y * 26) % 2 ? '#0d7a70' : '#0a5f58'; }); tl.push(s);
  s = ctx.tube([[0.37, 0.4, 0.05], [0.45, 0.3, 0.12], [0.5, 0.12, 0.16], [0.62, 0.02, 0.3]], 0.016, 4); col(s, '#0d7a70'); tl.push(s);
  s = ctx.lathe([[0, 1.23], [tb.rad, 1.23, 1], [tb.rad, ty - 0.01, 1], [0, ty - 0.01]], Math.max(16, segs)); col(s, '#c9cdd0'); tl.push(s);
  s = ctx.lathe([[0, 0], [0.2, 0, 1], [0.21, 0.05], [0.21, 1.02], [0.19, 1.2], [0.085, 1.5], [0.075, 1.84], [0.092, 1.86], [0.092, 1.96], [0.07, 2.0], [0, 2.0]], Math.max(10, segs - 4));
  col(s, function (x, y, z) { return y > 1.84 ? '#8a3a22' : (x > 0.12 && Math.abs(z) < 0.12 ? '#2f8f84' : '#0a5651'); }); tl.push(at(s, tb.bottle[0], ty + 0.01, tb.bottle[1]));
  s = ctx.transform(ctx.lathe([[0, 0], [0.075, 0, 1], [0.085, 0.2, 1], [0, 0.2]], 8), m4.compose(m4.translation(tb.cork[0], ty + 0.1, tb.cork[1]), m4.rotY(0.7), m4.rotZ(PI / 2))); col(s, '#c9a56b'); tl.push(s);
  s = ctx.sphere(0.13, 8); col(s, '#6d4a7a'); tl.push(at(s, tb.dish[0], ty + 0.14, tb.dish[1]));
  st.push(ctx.transform(ctx.merge(tl), m4.translation(tb.at[0], tb.at[1], tb.at[2])));
  /* one wash for all the furniture that never moves: floor, perches, gauge faces, pegs, dishes, the reel, the bottle */
  D('solid', { mesh: ctx.mesh(ctx.merge(st)), material: ctx.material('wash', { base: [1, 1, 1] }), shadow: true, outline: !lite, xray: 'drain' });
  var cl = ctx.grid(12, 12), cn = cl.pos.length / 3;
  for (i = 0; i < cn; i++) {
    var cx = (cl.uv[i * 2] - 0.5) * 2.3, cz2 = (cl.uv[i * 2 + 1] - 0.5) * 2.3, rx = (cx - cz2) * Math.SQRT1_2, rz = (cx + cz2) * Math.SQRT1_2, rr = Math.hypot(rx, rz), over = Math.max(0, rr - tb.rad), an = Math.atan2(rz, rx);
    var keep = rr > tb.rad ? (tb.rad + over * 0.42) / rr : 1, yy = ty + 0.012 - over * 1.25 + over * 0.12 * Math.sin(an * 8);
    cl.pos[i * 3] = rx * keep * (1 + 0.05 * over * Math.sin(an * 8)); cl.pos[i * 3 + 1] = yy; cl.pos[i * 3 + 2] = rz * keep * (1 + 0.05 * over * Math.sin(an * 8));
  }
  for (i = 0; i < cl.idx.length; i += 3) { k = cl.idx[i + 1]; cl.idx[i + 1] = cl.idx[i + 2]; cl.idx[i + 2] = k; }
  recalcNormals(cl);
  D('cloth', { mesh: ctx.mesh(ctx.transform(cl, m4.translation(tb.at[0], tb.at[1], tb.at[2]))), material: ctx.material('cloth', { a: '#0d7a70', b: '#fffdf8', size: 0.145 }), xray: 'drain' });
  /* a foil bottle top, used twice: the plate, and turned over as the lid of the covered dish */
  var top = ctx.lathe([[0, 0], [0.26, 0], [0.33, 0.07], [0.315, 0.085], [0.25, 0.022], [0, 0.022]], 24);
  for (i = 0; i < top.pos.length / 3; i++) { var tr = Math.hypot(top.pos[i * 3], top.pos[i * 3 + 2]); if (tr > 0.29) { var ta = Math.atan2(top.pos[i * 3 + 2], top.pos[i * 3]), f = 1 + 0.055 * Math.cos(ta * 12); top.pos[i * 3] *= f; top.pos[i * 3 + 2] *= f; } }
  col(top, function (x, y, z) { return Math.hypot(x - 0.12, z - 0.06) < 0.045 ? '#5a5f63' : '#cfd4d8'; });
  var props = [skin(ctx.merge([top]), 11), skin(ctx.transform(ctx.merge([top]), m4.compose(m4.rotX(PI), m4.scaling(0.86, 3.2, 0.86))), 0)];
  /* the cheese: one wedge in four thin pieces. A bite takes a piece and it does not grow back. */
  var ch = ctx.transform(ctx.extrude([[0, 0], [0.66 * Math.cos(-0.09), 0.66 * Math.sin(-0.09)], [0.67, 0], [0.66 * Math.cos(0.09), 0.66 * Math.sin(0.09)]], 0.3, 0), m4.compose(m4.translation(0, 0.15, 0), m4.rotX(-PI / 2)));
  col(ch, function (x, y, z) { return Math.hypot(x, z) > 0.6 ? '#c99a3c' : '#f0d37a'; });
  for (k = 0; k < 4; k++) props.push(skin(ctx.merge([ch]), 1 + k));
  /* a water biscuit in two halves along a jagged line. The line is odd about the middle, so one half turned round is the other. */
  var ho = [], JN = 9; for (i = 0; i <= 10; i++) ho.push([0.4 * Math.cos(i / 10 * PI), 0.4 * Math.sin(i / 10 * PI)]);
  for (i = 1; i < JN; i++) { var jx = -0.4 + 0.8 * i / JN; ho.push([jx, 0.034 * Math.sin(jx * 23) + 0.02 * Math.sin(jx * 61)]); }
  var cr = ctx.transform(ctx.extrude(ho, 0.045, 0.008), m4.compose(m4.translation(0, 0.0225, 0), m4.rotX(-PI / 2)));
  col(cr, function (x, y, z) { var t = hash01(Math.round(x * 31) * 7 + Math.round(z * 31) * 3); return t > 0.8 ? '#c9a56b' : '#ead9b0'; });
  for (k = 0; k < 6; k++) props.push(skin(ctx.merge([cr]), 5 + k));
  /* plate, lid, four pieces of cheese and six half crackers: one mesh, each thing on its own joint */
  D('props', { mesh: ctx.mesh(ctx.merge(props)), material: ctx.material('wash', { base: [1, 1, 1], noise: 0.5 }), joints: 12, xray: 'drain' }); g.pj = new Float32Array(144);
  s = ctx.transform(ctx.sphere(0.035, 5), m4.scaling(1.2, 0.5, 1));
  D('crumbs', { mesh: ctx.mesh(s), material: ctx.material('wash', { base: [1, 1, 1], noise: 0 }), instances: CRUMB_MAX, xray: 'drain' });
  /* the wine: a stack of thin discs, one for each eighth, each as wide as the bowl is there */
  D('wine', { mesh: ctx.mesh(ctx.lathe([[0, 0], [1, 0, 1], [1, 1, 1], [0, 1]], Math.max(10, segs - 6), { capBottom: true })), material: ctx.material('wash', { base: [1, 1, 1], noise: 0 }), instances: 16, xray: 'drain' });
  D('screen', { mesh: ctx.mesh(col(ctx.merge([ctx.transform(ctx.quad(0.95, 1.5), m4.compose(m4.translation(0, 0.72, 0.2), m4.rotX(0.27))), ctx.transform(ctx.quad(0.95, 1.5), m4.compose(m4.translation(0, 0.72, -0.2), m4.rotY(PI), m4.rotX(0.27)))]), '#f3ead0')),
    material: ctx.material('wash', { base: [1, 1, 1], noise: 0.3, twoSided: true }), xray: 'drain' });
  if (!lite) {
    /* the bottle's label, bent round the glass, and the ruby light the wine throws on the cloth */
    var lb = ctx.grid(6, 1), lcell = labelCell(size);
    for (i = 0; i < lb.pos.length / 3; i++) { var lu = lb.uv[i * 2], lv = lb.uv[i * 2 + 1], la = (lu - 0.5) * 2.1;
      lb.pos[i * 3] = 0.216 * Math.cos(la); lb.pos[i * 3 + 2] = -0.216 * Math.sin(la); lb.pos[i * 3 + 1] = 0.42 + lv * 0.42;
      lb.nrm[i * 3] = Math.cos(la); lb.nrm[i * 3 + 1] = 0; lb.nrm[i * 3 + 2] = -Math.sin(la);
      lb.uv[i * 2] = (lcell.x + 2 + lu * (lcell.w - 4)) / size; lb.uv[i * 2 + 1] = 1 - (lcell.y + 2 + (1 - lv) * (lcell.h - 4)) / size; }
    D('label', { mesh: ctx.mesh(ctx.transform(lb, m4.translation(tb.at[0] + tb.bottle[0], tb.at[1] + ty + 0.01, tb.at[2] + tb.bottle[1]))), material: ctx.material('paper', { texture: g.tex, lit: 0.5 }), xray: 'drain' });
    D('ruby', { mesh: ctx.mesh(ctx.transform(ctx.quad(1, 1), m4.rotX(-PI / 2))), material: ctx.material('glow', { soft: true }), instances: 2, layer: 'clear', xray: 'hide' });
  }
  /* two stemmed glasses, a lathe each */
  D('glasses', { mesh: ctx.mesh(ctx.lathe([[0.16, 0], [0.165, 0.012], [0.04, 0.04], [0.022, 0.1], [0.022, 0.5], [0.06, 0.56], [0.19, 0.63], [0.245, 0.74], [0.25, 0.9], [0.238, 1.02], [0.23, 1.07], [0.22, 1.07, 1], [0.225, 0.9], [0.2, 0.7], [0, 0.62]], Math.max(12, segs))),
    material: ctx.material('glass', { tint: [0.86, 0.93, 0.95, 0.10] }), instances: 2, layer: 'clear', xray: 'drain' });
  ctx.pickBox('table', [tb.at[0] - 1.3, tb.at[1], tb.at[2] - 1.3], [tb.at[0] + 1.3, tb.at[1] + 3.4, tb.at[2] + 1.3]);
  g.boxes.table = { min: [tb.at[0] - 1.3, tb.at[1], tb.at[2] - 1.3], max: [tb.at[0] + 1.3, tb.at[1] + 3.4, tb.at[2] + 1.3] };

  /* ---- the wires: camera-facing ribbons, never thinner than 1.25 px. One bay of five, eight times round ---- */
  var W = 0.075, wopt = { width: W, minPx: 1.25 }, copt = { width: 0.12, minPx: 1.6 }, bay = [], bay0 = [], dome = [], zs = [];
  for (i = 0; i < 5; i++) zs.push(-L.half + i * 2 * L.half / 5);
  for (i = 0; i < 5; i++) {
    bay.push(rib([[L.R, L.floor, zs[i]], [L.R, L.floor + 10, zs[i]], [L.R, L.wallTop, zs[i]]], i ? wopt : copt));
    if (i === 0) bay0.push(rib([[L.R, L.floor, zs[i]], [L.R, L.floor + 10, zs[i]], [L.R, L.wallTop, zs[i]]], copt));
    else bay0.push(rib([[L.R, archTopAt(zs[i]) + 0.17, zs[i]], [L.R, L.wallTop, zs[i]]], wopt));
    var dp = [], dn2 = lite ? 7 : 12; for (k = 0; k <= dn2; k++) { var sp = k / dn2, rho = domeRho(sp); dp.push([L.R * rho, L.wallTop + K.DOME_H * sp, zs[i] * rho]); }
    dome.push(rib(dp, i ? wopt : copt));
  }
  var wm = ctx.material('wire', { colour: [0.84, 0.64, 0.19] });
  D('wall', { mesh: ribMesh(bay), material: wm, instances: 7, layer: 'clear', xray: 'hairline' });
  D('wall0', { mesh: ribMesh(bay0), material: wm, layer: 'clear', xray: 'hairline' });
  D('dome', { mesh: ribMesh(dome), material: wm, instances: 8, layer: 'clear', xray: 'hairline' });
  for (i = 0; i < 8; i++) { g.d.dome.setMatrix(i, m4.rotY(-i * PI / 4)); if (i) g.d.wall.setMatrix(i - 1, m4.rotY(-i * PI / 4)); }
  /* the arch as its compass construction, for the X-ray drawing: two arcs, their two centres, the springing line */
  var cons = [], arc, sgn;
  for (sgn = -1; sgn <= 1; sgn += 2) { arc = []; for (i = 0; i <= 20; i++) { var ca = (i / 20) * (PI / 2 + 0.25) - 0.12; arc.push([L.R, A.spring + A.rad * Math.sin(ca), sgn * (A.hw - A.rad * Math.cos(ca))]); }
    cons.push(rib(arc, { width: 0, minPx: 1.1 }));
    cons.push(rib([[L.R, A.spring - 0.3, sgn * A.hw], [L.R, A.spring + 0.3, sgn * A.hw]], { width: 0, minPx: 1.1 })); cons.push(rib([[L.R, A.spring, sgn * A.hw - 0.3], [L.R, A.spring, sgn * A.hw + 0.3]], { width: 0, minPx: 1.1 }));
    cons.push(rib([[L.R, L.floor, sgn * A.hw], [L.R, A.spring, sgn * A.hw]], { width: 0, minPx: 1.1 })); }
  cons.push(rib([[L.R, A.spring, -A.hw - 0.8], [L.R, A.spring, A.hw + 0.8]], { width: 0, minPx: 0.9, dash: 0.5 }));
  D('cons', { mesh: ribMesh(cons), material: ctx.material('wire', { colour: [0.55, 0.59, 0.60], plain: true }), layer: 'clear', xray: 'keep' });
  g.d.cons.visible = false;

  /* ---- two or three wisps of cloud that pass in front of the cage ---- */
  if (!lite) {
    var wq = ctx.grid(10, 4);
    col(wq, function (x, y) { var fx = 1 - Math.pow(Math.abs(x) * 2, 2.2), fy = 1 - Math.pow(Math.abs(y) * 2, 2), n = 0.55 + 0.45 * Math.sin(x * 19 + y * 7) * Math.cos(x * 7 - y * 13); return [1, 1, 1, clamp(fx, 0, 1) * clamp(fy, 0, 1) * n]; });
    D('wisps', { mesh: ctx.mesh(wq), material: ctx.material('flat', {}), instances: 3, layer: 'front', xray: 'hide' });
  }
  /* ---- the veil: one sheet of cloud for the passage from the park to the cage (Act 2) ---- */
  var vq = ctx.grid(1, 1); col(vq, function () { return [1, 1, 1, 1]; });
  g.d.veil = ctx.drawable({ mesh: ctx.mesh(vq), material: ctx.material('flat', {}), layer: 'front', xray: 'keep', ord: 900 }); g.d.veil.visible = false;
  if (!lite) { g.d.vwisps = ctx.drawable({ mesh: ctx.mesh(wq), material: ctx.material('flat', {}), instances: 4, layer: 'front', xray: 'keep', ord: 901 }); g.d.vwisps.visible = false; }   /* the shapes in that cloud, drawn over the sheet so that it is never one flat colour */
  g.tris = Math.round(g.tris);
}

function posterBox(id) {
  var L = layout(), p = L.places[id]; if (!p) return null;
  var t = [p.normal[2], 0, -p.normal[0]], hw = L.poster.w / 2, hh = L.poster.h / 2, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], k, j;
  for (k = 0; k < 4; k++) { var c = [p.centre[0] + t[0] * (k & 1 ? hw : -hw), p.centre[1] + (k & 2 ? hh : -hh), p.centre[2] + t[2] * (k & 1 ? hw : -hw)]; for (j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], c[j] - 0.06); mx[j] = Math.max(mx[j], c[j] + 0.06); } }
  return { min: mn, max: mx };
}
function boxOf(id) {
  if (id === 'table') { var tb = layout().table; return { min: [tb.at[0] - 1.3, tb.at[1], tb.at[2] - 1.3], max: [tb.at[0] + 1.3, tb.at[1] + 3.4, tb.at[2] + 1.3] }; }
  return posterBox(id);
}
function gaugeOf(state, s) {   // -2..+2, or null when the visitor has that perch and the needle hangs down
  if (!state || state.human === s) return null;
  var m = state.minds && state.minds[s], t = m && m.trust; if (!t || !(t.gamma > 0) || !(m.gammaBase > 0)) return 0;
  return clamp(Math.log(t.gamma / m.gammaBase) / Math.LN2, -2, 2);
}
function notchOf(state, s) { var m = state && state.minds && state.minds[s], t = m && m.trust; return t && t.factor > 0 ? clamp(Math.log(t.factor) / Math.LN2, -2, 2) : 0; }
var FIVE = ['P2', 'P12', 'P7', 'P11', 'P1'];   // a narrow picture shows these five from the home view; the Posters camera move unrolls the rest
var STAR_LOOK = { 'pawn move': ['#f4e4b0', 2.3, 0.85], 'capture': ['#dfe8f0', 3.1, 0.9], 'castling': ['#e0ae35', 2.3, 0.85], 'castling right lost': ['#e0ae35', 2.3, 0.8], 'promotion': ['#fff6d8', 5.2, 1] };
function wineRadius(y) { var P = [[0.62, 0.02], [0.66, 0.12], [0.70, 0.185], [0.78, 0.21], [0.90, 0.215], [1.07, 0.21]], i = 0; while (i < P.length - 2 && y > P[i + 1][0]) i++; return mix(P[i][1], P[i + 1][1], clamp((y - P[i][0]) / (P[i + 1][0] - P[i][0]), 0, 1)); }
function has(list, n) { return !!list && list.indexOf(n) >= 0; }

function update(frame) {
  var g = G; if (!g) return false;
  var ctx = g.ctx, m4 = ctx.mat4, K = g.K, L = layout(), d = g.d, state = frame.state || {}, aux = frame.aux || {}, e = frame.env || {}, now = frame.now, i, s, k;
  var still = !!frame.reduce, cuts = frame.cuts || [], cam = frame.camera || { pos: [36, 12, 0] }, intro = e.intro || { t: 1e9, done: true };
  MEM.envMem.still = still;
  if (!intro.done && frame.selection >= 0) { MEM.envMem.introSkip = true; intro = { t: 1e9, done: true }; }
  var it = intro.done ? 1e9 : intro.t, moving = !intro.done;
  var fSky = it / 800, fArch = smooth((it - 600) / 450), fWire = smooth((it - 700) / 900), fGold = smooth((it - 1400) / 800), fRest = smooth((it - 2000) / 1000);

  /* the sky: its own slow clock for the drift, pushed by the wind */
  var wind = e.wind || 0;
  if (MEM.driftAt !== null && !still && !frame.paused) { var dt = clamp(now - MEM.driftAt, 0, 250) / 1000, sp = 0.006 + wind * 0.05; MEM.drift[0] += dt * sp; MEM.drift[1] += dt * sp * 0.35; }
  MEM.driftAt = now;
  var lod = frame.lod || 1, cl = Math.hypot(cam.pos[0], cam.pos[1], cam.pos[2]) || 1, hCss = lod * 2 * Math.tan(16 * DEG) * cl, wCss = hCss * (cam.aspect || 1.6);
  d.sky.setUniform('uDrift', [MEM.drift[0], MEM.drift[1]]); d.sky.setUniform('uOct', has(cuts, 4) ? 2 : 4);
  d.sky.setUniform('uIntro', fSky); d.sky.setUniform('uView', [wCss, hCss]);
  var sun = e.sun || {}; d.sky.setUniform('uDiscDir', sun.discDir || sun.dir || [0.5, 0.5, 0.5]); d.sky.setUniform('uDiscCol', sun.colour || [1, 0.9, 0.7]);

  /* the wires: those between the eye and the board stand back */
  var cx = cam.pos[0], cz = cam.pos[2], cr = Math.hypot(cx, cz), outside = cr > L.R * 0.9, drop = has(cuts, 5), low = /^(robin|tit)$/.test(cam.shot || 'arch') ? 0.22 : 0.35, eyeFar = Math.hypot(cx, cam.pos[1], cz), high = cam.pos[1] > L.wallTop - 1 && eyeFar < 34;
  var act = aux.act || null, domeU = act ? clamp(act.dome || 0, 0, 1) : 0; if (still && domeU > 0) domeU = 1; g.domeU = domeU;
  for (i = 0; i < 8; i++) {
    var a = i * PI / 4, f = (Math.cos(a) * cx + Math.sin(a) * cz) / (cr || 1), front = smooth((f - 0.25) / 0.45) * (outside ? 1 : smooth((cr - L.R * 0.45) / (L.R * 0.3))), al = mix(1, outside ? (drop ? 0 : low) : 0, front);
    if (i === 0) { d.wall0.setTint(0, [1, 1, 1, al]); g.wall0A = al; } else d.wall.setTint(i - 1, [1, 1, 1, al]);
    d.dome.setTint(i, [1, 1, 1, high ? 0.3 : mix(1, drop ? 0.3 : 0.6, front)]);
    /* Act 2: the dome opens like a flower. Each petal is hinged at its foot on the wall ring and turns outward about the tangent there, one after another. Display only: the cage's shadow does not follow. */
    if (domeU !== g.domeLast) { var ui = petalOpen(i, domeU);
      d.dome.setMatrix(i, ui <= 0 ? m4.rotY(-i * PI / 4) : m4.compose(m4.rotY(-i * PI / 4), m4.translation(L.R, L.wallTop, 0), m4.rotZ(-ui * BBWorld.PETAL_DEG * DEG), m4.translation(-L.R, -L.wallTop, 0))); }
  }
  if (domeU !== g.domeLast) { d.finial.setMatrix(0, m4.translation(0, 6 * domeU, 0)); g.domeLast = domeU; }
  d.wall.fade = d.wall0.fade = d.dome.fade = fWire;
  d.wall.visible = !((cam.shot === 'sky' && eyeFar < 34) || (!outside && cam.pitch > 1.0)); d.wall0.visible = d.wall.visible && g.wall0A > 0.004;   // a ribbon that passes behind the eye is drawn wrongly by the ribbon shader: from inside, looking up, the walls are out of sight anyway /* the arch frames the board. Where the eye is so high that the arch would lie across the board, it stands back. */
  var yc = cx > L.R + 1 ? cam.pos[1] + (2.6 - cam.pos[1]) * (cx - L.R) / (cx + 4) : 99, aTgt = cx > L.R + 1 ? smooth((11.0 - yc) / 1.6) : (outside ? 0 : 1);
  var aNow = ease(MEM.envMem, 'ar', aTgt, now, 500, !!frame.jumped || still || MEM.envMem.arTo === undefined); if (Math.abs(aNow - aTgt) > 1e-3) moving = true;
  d.arch.fade = fArch * aNow; d.arch.visible = d.arch.fade > 0.004; d.gold.fade = fGold; d.finial.fade = fGold * (1 - domeU); d.finial.visible = !high && domeU < 0.995; d.dome.visible = !high;   // from above the eye is inside the dome: its ribs would pass behind the eye
  var xr = frame.xray || 0; d.cons.visible = xr > 0.01; d.cons.fade = xr * fWire;

  /* swing, gauges */
  var cut8 = has(cuts, 8); d.swing.visible = !cut8;
  var ang = e.swingAngle || 0; if (Math.abs(ang) > 0.002 && !still && !frame.paused) moving = true;
  d.swing.setMatrix(0, m4.compose(m4.translation(L.swingPivot[0], L.swingPivot[1], L.swingPivot[2]), m4.rotY(L.swingYaw), m4.rotX(-ang)));
  for (s = 0; s < 2; s++) {
    var pz = (s === 0 ? 1 : -1) * K.PERCH_Z, gv = gaugeOf(state, s), nv = notchOf(state, s), base = m4.translation(L.gaugeX + 0.022, L.gaugeY, pz);
    var tgt = gv === null ? PI : -gv * 30 * DEG, key = 'g' + s, na = ease(MEM.envMem, key, tgt, now, 700, !!frame.jumped || still);
    if (Math.abs(na - tgt) > 1e-4) moving = true;
    g.gauge[s] = gv === null ? null : gv;
    d.needles.setMatrix(s, m4.compose(base, m4.rotX(na), m4.scaling(1, 0.95, 1))); d.needles.setTint(s, [0.09, 0.12, 0.15, 1]);
    d.needles.setMatrix(2 + s, m4.compose(base, m4.translation(0.004, 0, 0), m4.rotX(-nv * 30 * DEG), m4.translation(0, 0.36, 0), m4.scaling(1.7, 0.2, 1.5))); d.needles.setTint(2 + s, [0.80, 0.58, 0.12, 1]);
  }
  d.solid.fade = d.swing.fade = d.needles.fade = fRest;

  /* the live posters: repaint a cell only when what it shows has changed */
  var fd = feed(state, aux), ids = K.POSTERS_LIVE || ['P2', 'P3', 'P5', 'P10', 'P12'], c2 = g.atlas.c2d;
  if (g.repaintAll) { g.repaintAll = false; c2.fillStyle = PAPER2; c2.fillRect(0, 0, g.size, g.size);
    for (i = 0; i < K.POSTERS.length; i++) paintPoster(c2, K.POSTERS[i], g.size, K.POSTERS[i] === 'P2' ? { n: fd.P2.n, swing: 0 } : fd[K.POSTERS[i]]);
    var lc = labelCell(g.size); paintLabel(c2, lc.x, lc.y, lc.w, lc.h); g.tex.update(); for (i = 0; i < ids.length; i++) g.sig[ids[i]] = JSON.stringify(fd[ids[i]]); }
  var swing = 0;
  if (g.sig.P2 !== undefined && JSON.stringify(fd.P2) !== g.sig.P2 && !frame.jumped && !still) g.p2T0 = now;
  if (g.p2T0 !== undefined) { var pt = now - g.p2T0; if (pt >= 0 && pt < 1400) { swing = 0.16 * Math.exp(-pt / 380) * Math.sin(pt / 95); moving = true; } else g.p2T0 = undefined; }
  for (i = 0; i < ids.length; i++) {
    var id = ids[i], v = fd[id], sg = JSON.stringify(v) + (id === 'P2' ? '|' + swing.toFixed(3) : '');
    if (g.sig[id + 's'] === sg) continue;
    g.sig[id + 's'] = sg; g.sig[id] = JSON.stringify(v); g.redraws[id] = (g.redraws[id] || 0) + 1;
    var cell = paintPoster(c2, id, g.size, id === 'P2' ? { n: v.n, swing: swing } : v); g.tex.update({ x: cell.x, y: cell.y, w: cell.w, h: cell.h });
  }
  g.feed = fd;
  /* each sheet hangs from its top edge, a little askew, and lifts in the wind */
  var J = g.joints, narrow = wCss < 520, away = cam.shot === 'posters' || cam.shot === 'break' || !!aux.poster;
  var roll = ease(MEM.envMem, 'roll', away || !narrow ? 1 : 0, now, 450, !!frame.jumped || still || MEM.envMem.rollTo === undefined); if (roll > 0.001 && roll < 0.999) moving = true;
  g.five = narrow && !away;
  for (i = 0; i < K.POSTERS.length; i++) {
    var pl = L.places[K.POSTERS[i]], fl = -wind * (0.10 + (still ? 0 : 0.07 * Math.sin(now * 0.0021 + i * 1.7) + 0.03 * Math.sin(now * 0.0053 + i)));
    var shown = !narrow || FIVE.indexOf(K.POSTERS[i]) >= 0 ? 1 : roll;
    var M = m4.compose(m4.translation(pl.centre[0], pl.centre[1] + L.poster.h / 2, pl.centre[2]), m4.rotY(pl.yaw), m4.rotZ(pl.tilt), m4.rotX(fl), m4.scaling(1, Math.max(shown, 0.0001), 1));
    putJoint(J, i, M);
  }
  d.posters.setJoints(J); d.posters.fade = fRest;
  if (wind > 0.02 && !still && !frame.paused) moving = true;   // a paused page draws nothing (section 10)

  /* the stars */
  var stars = state.stars || [], night = e.night || 0, n = Math.min(stars.length, STAR_MAX), sl = sinceLanding(state, K);
  /* [integration] when the game is over, and the picture shows its last move, every star comes out whatever the hour: the Stars button is offered then, and the page says so */
  var overNow = !!state.over && state.view === state.head, ok0 = MEM.overK || 0;
  if (!overNow) MEM.overK = 0; else if (ok0 < 1) { MEM.overK = still ? 1 : Math.min(1, ok0 + clamp(now - (MEM.overAt || now), 0, 250) / 1500); moving = true; }
  MEM.overAt = now;
  /* the stars keep their own dusk (env.starNight), a little ahead of the sky's */
  var sn = e.starNight === undefined ? night : e.starNight, starA = Math.max(sn > 0 ? 0.25 + 0.75 * sn : 0, smooth(MEM.overK || 0)); night = Math.max(night, smooth(MEM.overK || 0));
  var halfDiag = Math.atan(Math.tan((cam.fov || 32 * DEG) / 2) * Math.hypot(1, cam.aspect || 1.6)), lowest = 90, oct = has(cuts, 4) || g.tier === 0 ? 2 : 4;   // no star stands below the lowest place in use: when the eye looks further down than that, none can be in the picture
  for (i = 0; i < n; i++) { var pl0 = starPlace(stars[stars.length - n + i].h); if (pl0.alt < lowest) lowest = pl0.alt; }
  d.stars.visible = starA > 0.003 && n > 0 && xr < 0.99 && (cam.pitch === undefined || cam.pitch + halfDiag > (lowest - 1) * DEG);
  if (d.stars.visible && !still && !frame.paused && lowest < 0 && wind > 0.02) moving = true;
  if (d.stars.visible) {
    if (d.stars.count !== undefined) d.stars.count = n;
    for (i = 0; i < STAR_MAX; i++) {
      if (i >= n) { d.stars.setTint(i, [0, 0, 0, 0]); continue; }
      var st = stars[stars.length - n + i], look = STAR_LOOK[st.kind] || STAR_LOOK['pawn move'], dir = starDir(st.h), c3 = hex3(look[0]), up = 1, alt = Math.asin(dir[1]) / DEG;
      if (alt < -5) up *= 0.55 + 0.45 * smooth((alt + 32) / 27);                                         // lower down they are fainter
      if (dir[1] < 0) up *= 1 - smooth((cloudFloor(cam.pos, dir, MEM.drift, oct) - 0.3) / 0.2);       // and behind the white of the cloud floor they are not seen
      if (st.ply === state.head && sl < 800) { up = smooth(sl / 800); moving = true; }
      var sz = look[1] * (0.85 + 0.3 * hash01(st.h & 0xffff)) * (cam.fov ? Math.tan(cam.fov / 2) / Math.tan(16 * DEG) : 1);   // the same size on the picture through the wide lens of the sky shot
      d.stars.setMatrix(i, m4.compose(m4.translation(cam.pos[0] + dir[0] * 300, cam.pos[1] + dir[1] * 300, cam.pos[2] + dir[2] * 300), m4.scaling(sz)));   // fixed in the sky, not in the room: the eye may now be far from the cage
      d.stars.setTint(i, [c3[0], c3[1], c3[2], starA * up * look[2] * (1 - xr)]);
    }
  }
  g.starsShown = starA > 0 ? n : 0; g.starA = starA; g.starLowest = lowest;

  /* the break table */
  var T = table(aux.brk, now), tb = L.table, ox = tb.at[0], oz = tb.at[2], ty = tb.at[1] + tb.top + 0.014, cut9 = has(cuts, 9), brk = aux.brk || NO_BRK;
  g.table = T; if (brk.cue && now - brk.cue.t0 < 1600) moving = true;
  for (s = 0; s < 2; s++) {
    d.glasses.setMatrix(s, m4.translation(T.glass[s].x, ty, T.glass[s].z)); d.glasses.setTint(s, [1, 1, 1, 1]);
    for (k = 0; k < 8; k++) {
      var fill = clamp(T.wine[s] * 8 - k, 0, 1), y0 = 0.63 + k * 0.04, hh = 0.04 * fill, rr = wineRadius(y0 + hh * 0.6) - 0.006, top = fill > 0 && (fill < 1 || k === 7 || T.wine[s] * 8 - k <= 1);
      d.wine.setMatrix(s * 8 + k, fill > 0 ? m4.compose(m4.translation(T.glass[s].x, ty + y0, T.glass[s].z), m4.scaling(rr, hh, rr)) : m4.scaling(0));
      d.wine.setTint(s * 8 + k, top ? [0.52, 0.13, 0.19, 1] : [0.42, 0.09, 0.15, 1]);
    }
    if (d.ruby) { var sd = sun.dir || [0, 1, 0], lum = e.key ? (e.key[0] + e.key[1] + e.key[2]) / 3 : 1, w8 = T.wine[s];
      d.ruby.setMatrix(s, m4.compose(m4.translation(T.glass[s].x - sd[0] * 0.5, ty + 0.004, T.glass[s].z - sd[2] * 0.5), m4.scaling(0.62)));
      d.ruby.setTint(s, [0.75, 0.12, 0.2, 0.3 * w8 * lum * Math.max(0, sd[1]) * fRest]); }
  }
  var PJ = g.pj; putJoint(PJ, 11, m4.translation(ox + tb.plate[0], ty, oz + tb.plate[1]));
  putJoint(PJ, 0, m4.compose(m4.translation(ox + tb.dish[0] - 0.3, ty + 0.3, oz + tb.dish[1]), m4.rotZ(T.lid * 1.25), m4.translation(0.3, 0, 0)));
  for (k = 0; k < 4; k++) putJoint(PJ, 1 + k, k < T.cheese ? m4.compose(m4.translation(ox + tb.cheese[0], ty + 0.03, oz + tb.cheese[1]), m4.rotY(-(k - 1.5) * 0.18)) : m4.scaling(0));
  for (k = 0; k < 3; k++) {
    var cp = tb.crackers[k], gone = cut9 && k > 0, snapped = T.cracker[k], fresh = snapped && k === (T.next < 0 ? 2 : T.next - 1) && T.snapT < 600 ? clamp(T.snapT / 220, 0, 1) : (snapped ? 1 : 0), gap = 0.085 * smooth(fresh), tw = 0.2 * smooth(fresh);
    var base2 = m4.compose(m4.translation(ox + cp[0], ty + 0.002 + k * 0.001, oz + cp[1]), m4.rotY(cp[2]), m4.scaling(gone ? 0 : 0.8));
    putJoint(PJ, 5 + k * 2, m4.compose(base2, m4.translation(0, 0, -gap), m4.rotY(tw)));
    putJoint(PJ, 6 + k * 2, m4.compose(base2, m4.translation(0, 0, gap), m4.rotY(PI - tw * 0.6)));
  }
  for (k = 0; k < CRUMB_MAX; k++) {
    if (k >= T.crumbs || cut9) { d.crumbs.setMatrix(k, m4.scaling(0)); continue; }
    var near = k % 5 === 4 ? [tb.cheese[0] + 0.45, tb.cheese[1]] : tb.crackers[k % 3], ca = hash01(k * 7 + 3) * 2 * PI, cd = 0.08 + 0.42 * hash01(k * 7 + 4), px = near[0] + Math.cos(ca) * cd, pz2 = near[1] + Math.sin(ca) * cd, pr = Math.hypot(px, pz2);
    if (pr > tb.rad - 0.08) { px *= (tb.rad - 0.08) / pr; pz2 *= (tb.rad - 0.08) / pr; }
    d.crumbs.setMatrix(k, m4.compose(m4.translation(ox + px, ty + 0.012, oz + pz2), m4.rotY(ca), m4.scaling(0.6 + 0.7 * hash01(k * 7 + 5))));
    d.crumbs.setTint(k, k % 5 === 4 ? [0.94, 0.83, 0.48, 1] : [0.88, 0.80, 0.62, 1]);
  }
  d.screen.visible = T.screen > 0.01; d.screen.setMatrix(0, m4.compose(m4.translation(ox + tb.screen[0], ty, oz + tb.screen[1]), m4.rotY(PI / 2), m4.scaling(1, Math.max(0.01, T.screen), 1)));
  d.props.setJoints(PJ);
  d.cloth.fade = d.props.fade = d.crumbs.fade = d.wine.fade = d.screen.fade = fRest;
  d.glasses.visible = fRest > 0.5; if (d.label) d.label.fade = fRest;
  d.crumbs.visible = !cut9 && T.crumbs > 0; d.wine.visible = T.wine[0] > 0 || T.wine[1] > 0;

  /* wisps of cloud in front: two low in the corners and one high, a little nearer than the cage, drifting with the wind */
  if (d.wisps) {
    d.wisps.visible = !has(cuts, 1) && xr < 0.99 && fRest > 0 && /^(arch|robin|tit)$/.test(cam.shot || 'arch') && cam.yaw !== undefined;
    if (d.wisps.visible) {
      var cp2 = Math.cos(cam.pitch), fw = [cp2 * Math.sin(cam.yaw), Math.sin(cam.pitch), cp2 * Math.cos(cam.yaw)], rl = Math.hypot(fw[0], fw[2]) || 1, rt = [-fw[2] / rl, 0, fw[0] / rl];
      var upv = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]], dist = 12, hh2 = dist * Math.tan(16 * DEG), hw2 = hh2 * (cam.aspect || 1.6), lit = e.cloudLit || [1, 1, 1];
      var WS = [[-0.80, -0.86, 0.62, 0.30], [0.84, -0.94, 0.75, 0.34], [0.62, 0.93, 0.5, 0.2]];
      for (i = 0; i < 3; i++) {
        var w = WS[i], ox2 = w[0] * hw2 + Math.sin(MEM.drift[0] * 0.8 + i * 2.1) * 0.5 + Math.sin(cam.yaw * 2 + i) * 0.6, oy2 = w[1] * hh2, sw2 = w[2] * hw2, sh2 = w[3] * hh2 * 1.5, Mw = m4.create();
        for (k = 0; k < 3; k++) { Mw[k] = rt[k] * sw2; Mw[4 + k] = upv[k] * sh2; Mw[8 + k] = -fw[k]; Mw[12 + k] = cam.pos[k] + fw[k] * dist + rt[k] * ox2 + upv[k] * oy2; }
        Mw[3] = Mw[7] = Mw[11] = 0; Mw[15] = 1;
        d.wisps.setMatrix(i, Mw); d.wisps.setTint(i, [lit[0], lit[1], lit[2], 0.24 * fRest * (1 - xr)]);
      }
    }
  }
  /* Act 2: the cloud between the park and the cage. One plain sheet over the whole picture, and on the better tiers the wisps grown to fill it. */
  var veil = act ? clamp(act.veil || 0, 0, 1) : 0; g.veil = veil;
  if (d.veil) { d.veil.visible = veil > 0.003 && cam.yaw !== undefined;
    if (d.veil.visible) { var cpv = Math.cos(cam.pitch), fv = [cpv * Math.sin(cam.yaw), Math.sin(cam.pitch), cpv * Math.cos(cam.yaw)], rlv = Math.hypot(fv[0], fv[2]) || 1, rv = [-fv[2] / rlv, 0, fv[0] / rlv];
      var uv = [rv[1] * fv[2] - rv[2] * fv[1], rv[2] * fv[0] - rv[0] * fv[2], rv[0] * fv[1] - rv[1] * fv[0]], dv = 6, hv = dv * Math.tan((cam.fov || 32 * DEG) / 2) * 1.3, wv = hv * Math.max(1, cam.aspect || 1.6) * 1.3, Mv = m4.create(), litv = e.cloudLit || [1, 1, 1];
      for (k = 0; k < 3; k++) { Mv[k] = rv[k] * wv * 2; Mv[4 + k] = uv[k] * hv * 2; Mv[8 + k] = -fv[k]; Mv[12 + k] = cam.pos[k] + fv[k] * dv; } Mv[3] = Mv[7] = Mv[11] = 0; Mv[15] = 1;
      d.veil.setMatrix(0, Mv); d.veil.setTint(0, [mix(litv[0], 1, 0.25), mix(litv[1], 0.992, 0.25), mix(litv[2], 0.972, 0.25), veil >= 0.995 ? 1 : veil * veil * (3 - 2 * veil)]); moving = moving || (veil < 1 && !!(act && act.moving)); } }
  if (d.vwisps) { d.vwisps.visible = veil > 0.003 && cam.yaw !== undefined;
    if (d.vwisps.visible) {   /* four soft banks, falling down the picture one after another, because the eye is climbing through them */
      var cp3 = Math.cos(cam.pitch), f3 = [cp3 * Math.sin(cam.yaw), Math.sin(cam.pitch), cp3 * Math.cos(cam.yaw)], r3l = Math.hypot(f3[0], f3[2]) || 1, r3 = [-f3[2] / r3l, 0, f3[0] / r3l];
      var u3 = [r3[1] * f3[2] - r3[2] * f3[1], r3[2] * f3[0] - r3[0] * f3[2], r3[0] * f3[1] - r3[1] * f3[0]], d3 = 5.5, h3 = d3 * Math.tan((cam.fov || 32 * DEG) / 2), w3 = h3 * Math.max(0.8, cam.aspect || 1.6), sh3 = e.cloudShade || [0.8, 0.8, 0.85], tv = (act && act.t || 0) / 1000;
      for (i = 0; i < 4; i++) { var M3 = m4.create(), cyc = ((i / 4 + tv * (0.62 + 0.07 * i)) % 1 + 1) % 1, oy3 = (0.5 - cyc) * 3.6 * h3, ox3 = ((i * 0.37 + 0.2) % 1 - 0.5) * 1.5 * w3 + Math.sin(tv * 0.9 + i * 2.1) * 0.12 * w3, ed = Math.sin(cyc * PI);
        for (k = 0; k < 3; k++) { M3[k] = r3[k] * w3 * (2.3 + 0.5 * i); M3[4 + k] = u3[k] * h3 * (1.1 + 0.25 * (i % 2)); M3[8 + k] = -f3[k]; M3[12 + k] = cam.pos[k] + f3[k] * d3 + r3[k] * ox3 + u3[k] * oy3; } M3[3] = M3[7] = M3[11] = 0; M3[15] = 1;
        d.vwisps.setMatrix(i, M3); d.vwisps.setTint(i, i % 2 ? [sh3[0] * 0.96, sh3[1] * 0.96, sh3[2] * 0.96, 0.72 * Math.min(1, veil * 1.8) * ed] : [1, 0.99, 0.96, 0.6 * Math.min(1, veil * 1.8) * ed]); } } }
  /* seen from far off (the park, the open sky) the cage keeps its wires and its floor, and the small things inside it are put away */
  var far = eyeFar > 150;
  if (far) { d.posters.visible = d.swing.visible = d.needles.visible = d.cloth.visible = d.props.visible = d.crumbs.visible = d.wine.visible = d.screen.visible = d.glasses.visible = false; if (d.label) d.label.visible = false; if (d.ruby) d.ruby.visible = false; if (d.pegs) d.pegs.visible = false; g.farHidden = true; }
  else if (g.farHidden) { g.farHidden = false; d.posters.visible = d.needles.visible = d.cloth.visible = d.props.visible = true; if (d.label) d.label.visible = true; if (d.ruby) d.ruby.visible = true; }
  var em = MEM.envMem; if (em.pTo !== undefined && now - em.pT0 < 1200 && em.pFrom !== em.pTo) moving = true;
  if (em.wTo !== undefined && now - em.wT0 < 2000 && em.wFrom !== em.wTo) moving = true;
  g.last = { phase: e.phase || 0, night: night, wind: wind, intro: { t: intro.t, done: !!intro.done }, starNight: sn, starA: starA, starsVisible: d.stars.visible, lowest: lowest, dome: domeU, veil: veil, far: far };
  return moving && !still;
}

/* the flat board (no WebGL): a pale wash of the hour, the cage as a plan, the two perches, and the tally of stars as dots */
function flat(c, frame, map) {
  var L = layout(), K = getK(), e = frame.env || env(frame.state, frame.now, frame.aux), i, p, q;
  function css(v, a) { return 'rgba(' + Math.round(v[0] * 255) + ',' + Math.round(v[1] * 255) + ',' + Math.round(v[2] * 255) + ',' + a + ')'; }
  var cv = c.canvas, t = c.getTransform ? c.getTransform() : { a: 1, d: 1 }, w = cv.width / (t.a || 1), h = cv.height / (t.d || 1);
  var gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(e.zenith, 0.55)); gr.addColorStop(1, css(e.horizon, 0.4)); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  c.beginPath(); for (i = 0; i <= 8; i++) { var a = (i + 0.5) * PI / 4; p = map(L.VR * Math.cos(a), L.VR * Math.sin(a)); if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }
  c.fillStyle = 'rgba(248,243,228,0.82)'; c.fill(); c.strokeStyle = GOLD; c.lineWidth = 2; c.stroke();
  p = map(L.R, -L.arch.hw); q = map(L.R, L.arch.hw); c.strokeStyle = PAPER2; c.lineWidth = 4; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke();
  for (i = 0; i < 2; i++) { var z = (i ? -1 : 1) * K.PERCH_Z; p = map(-L.perchLen / 2, z); q = map(L.perchLen / 2, z); c.strokeStyle = '#8a6f4d'; c.lineWidth = 3; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); }
  var stars = (frame.state && frame.state.stars) || [], night = e.night || 0;
  if (night > 0) for (i = 0; i < Math.min(stars.length, STAR_MAX); i++) { var d = starDir(stars[i].h), look = STAR_LOOK[stars[i].kind] || STAR_LOOK['pawn move'], rr = (1 - Math.asin(d[1]) / (PI / 2)) * L.VR * 1.05;
    p = map(rr * d[0] / Math.hypot(d[0], d[2]), rr * d[2] / Math.hypot(d[0], d[2])); if (Math.hypot(rr) < 5.9) continue; c.globalAlpha = night; c.fillStyle = look[0]; c.beginPath(); c.arc(p[0], p[1], look[1] * 0.6, 0, 7); c.fill(); }
  c.globalAlpha = 1;
  if (G === null || G.kind !== '3d') { FLAT.last = { phase: e.phase || 0, night: night, wind: e.wind || 0, intro: { t: 1e9, done: true } }; FLAT.state = frame.state; FLAT.aux = frame.aux; FLAT.now = frame.now; }
}
var FLAT = {};

function dbg() {
  var g = G, last = (g && g.last) || FLAT.last || { phase: 0, night: 0, wind: 0, intro: { t: 0, done: false } }, state = g && g.feed ? null : FLAT.state;
  var fd = g && g.feed ? g.feed : feed(state, FLAT.aux), T = g && g.table ? g.table : table(FLAT.aux && FLAT.aux.brk, FLAT.now || 0);
  return { starNight: last.starNight || 0, starAlpha: last.starA || 0, starsVisible: !!last.starsVisible, starLowest: last.lowest, dome: last.dome || 0, veil: last.veil || 0, far: !!last.far, phase: last.phase, night: last.night, wind: last.wind, stars: g ? g.starsShown : (last.night > 0 && state && state.stars ? state.stars.length : 0),
    posters: { P2: fd.P2.n, P10: fd.P10.tally, P12: fd.P12.lit }, intro: last.intro,
    table: { glass: T.glass, wine: T.wine, cracker: T.cracker, cheese: T.cheese, crumbs: T.crumbs, lid: T.lid, screen: T.screen, cork: T.cork },
    gauge: g ? g.gauge.slice() : [state ? gaugeOf(state, 0) : 0, state ? gaugeOf(state, 1) : 0],
    tris: g ? g.tris : 0, tier: g ? g.tier : -1, redraws: g ? g.redraws : {}, fontSC: scOK };
}

var part = {
  name: 'world',
  init: function (ctx) { G = null; init(ctx); G.kind = '3d'; },
  env: function (state, now, aux, prev) { var e = env(state, now, aux, MEM.envMem), a = aux && aux.act;
    /* Act 2: in the park the park's own light stands (the part before this one made it); this part adds only what the birds and the scene still ask of it */
    if (prev && a && a.park >= 1) { for (var k in e) if (prev[k] === undefined) prev[k] = e[k]; return prev; }
    return e; },
  update: update, flat: flat, box: boxOf, dbg: dbg
};
function skipIntro() { MEM.envMem.introSkip = true; }
/* how far petal i of the dome has opened (0 shut, 1 turned out by 62 degrees) when the dome as a whole is at u: one after another, 0.04 apart */
function petalOpen(i, u) { return u >= 1 ? 1 : u <= 0 ? 0 : smooth(clamp((u - 0.04 * i) / 0.72, 0, 1)); }
function restartIntro() { var m = MEM.envMem; m.introSkip = false; m.introT = 0; m.introLast = undefined; }
function cellHash(id) {   // for the tests: a hash of the pixels of one poster's cell in the atlas
  var g = G; if (!g || !g.atlas) return null;
  var c = cellOf(id, g.size), d = g.atlas.c2d.getImageData(c.x, c.y, c.w, c.h).data, h = 2166136261, i;
  for (i = 0; i < d.length; i += 4) { h ^= d[i] | (d[i + 1] << 8) | (d[i + 2] << 16); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

var BBWorld = { part: part, env: env, starPlace: starPlace, POSTERS: POSTERS, feed: feed, table: table,
  LABEL: LABEL, layout: layout, skipIntro: skipIntro, restartIntro: restartIntro, cloudFloor: cloudFloor, petalOpen: petalOpen, domeRho: domeRho, PETAL_DEG: 62, cellHash: cellHash, skyAt: skyAt, starDir: starDir, box: boxOf, paintPoster: paintPoster, cellOf: cellOf };
root.BBWorld = BBWorld;
if (typeof module !== 'undefined' && module.exports) module.exports = BBWorld;
if (root.BBScene && typeof root.BBScene.register === 'function') root.BBScene.register(part);
})();
