/* Two Birds, One Board: park.js (engineer P). Addendum section 3.
   The park of the prologue: a paper theatre. Flat cut-outs in wash with a gold line, staged in depth; only the trunk, the twig,
   the chess table and its pieces are round. Defines window.BBPark and registers the part 'park' with BBScene.
   It never touches gl. It draws no words. The birds are not drawn here: birds.js places them from act.birds on SPOTS.perch.
   One description of the place (scene(), pure) feeds both pictures: the 3D meshes for Standard and Full, and the four painted
   plates for Lite, flat and reduced motion. camera, humans, hand, scene and plate are pure and load in Node. */
(function () {
'use strict';
var root = typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : {});
var PI = Math.PI, O = [-560, -300, 0], FOV = 32 * PI / 180;
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function mix(a, b, t) { return a + (b - a) * t; }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function ramp(t, a, b) { return smooth((t - a) / (b - a)); }
function hex(h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255]; }
function mix3(a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function scl(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function nrm(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function lerp3(a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; }
function W(p) { return [p[0] + O[0], p[1] + O[1], p[2] + O[2]]; }   // park local to world
function rng(a) { return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ===================================================== the six colours, and the late light ===================================================== */
var C = { cream: hex('#f6efd9'), sage: hex('#9fb59a'), vir: hex('#2f5d50'), rose: hex('#e3b9a0'), ink: hex('#3a2a1c'), gold: hex('#c9a227'), rust: hex('#a8481f') };
/* the sky's own colours at phase 0.62, as world.js mixes them (BBWorld.skyAt(0.62)); kept here so the plates and Node agree with the 3D picture */
var HOR = hex('#eed2a0'), ZEN = hex('#478590'), CLOUD = hex('#f8e4b9');
var SUN = nrm([0.62, 0.24, 0.75]), SHX = SUN[0] / SUN[1], SHZ = SUN[2] / SUN[1];   // a thing y high throws its shadow (-SHX y, -SHZ y) along the ground
function pale(c, k) { return mix3(c, HOR, k); }

/* ===================================================== where things are (park local; world = O + local) ===================================================== */
var TABLE = [160, 0, 38], TOP = 25, SQ = 2, TWIG_Y = 62;
var CLOCK = [152.5, TOP, 27.5];                       // on the near side of the table at Person A's right hand, its two faces toward the eye
var STA = [-205, 40, 8], STA_AT = [60, 44, 6], STB = [-19, 63, -4.5], STB_AT = [160, 45.4, 38.5], CAGE = [560, 308, 0];
function sqAt(f, r) { return [TABLE[0] + 7 - SQ * f, TOP + 0.06, TABLE[2] - 9 + SQ * r]; }   // file 0 is a, rank 1 is Person A's home rank
/* a fixed middlegame: A has ink, B has cream. A's d pawn stands on d3 and is pushed to d4. [type, file, rank]; types P N B R K */
var MEN = [[['K', 6, 1], ['R', 5, 1], ['B', 2, 4], ['N', 4, 5], ['P', 4, 4], ['P', 5, 2], ['P', 6, 2], ['P', 7, 3]],
           [['K', 6, 8], ['R', 5, 8], ['B', 4, 7], ['N', 5, 6], ['P', 3, 6], ['P', 2, 6], ['P', 5, 7], ['P', 6, 7], ['P', 7, 7]]];
var HIGH = { P: 1.8, N: 2.4, B: 2.7, R: 2.2, K: 3.2 };
var PAWN_FROM = sqAt(3, 3), PAWN_TO = sqAt(3, 4), KNIGHT = sqAt(4, 5);
var PROF_PAWN = [[0.31, 0], [0.31, 0.08, 1], [0.2, 0.2], [0.12, 0.55], [0.2, 0.62], [0.21, 0.82], [0.12, 0.98], [0, 1]];
var PROF_MAN = [[0.2, 0], [0.2, 0.06, 1], [0.13, 0.16], [0.075, 0.62], [0.14, 0.68], [0.15, 0.8], [0.09, 0.9], [0.06, 0.95], [0, 1]];
var PROF_ROOK = [[0.26, 0], [0.26, 0.08, 1], [0.17, 0.2], [0.15, 0.72], [0.22, 0.78], [0.22, 1, 1], [0, 1]];
var PROF_TABLE = [[7.5, 0], [7.5, 0.7, 1], [2.4, 2.2], [1.9, 21.5], [3.6, 23.2], [15, 23.8, 1], [15, 25, 1], [0, 25]];
function profOf(t) { return t === 'P' ? PROF_PAWN : t === 'R' ? PROF_ROOK : PROF_MAN; }
var SHOULDER = [159.4, 34.6, 23.6], ARM1 = 10.6, ARM2 = 10.6;   /* long enough that the elbow always hangs: a bent arm, not a plank */
var HAND = { rest: [159.4, 26.4, 31.2], knight: [KNIGHT[0] - 0.4, TOP + 3.9, KNIGHT[2] - 0.6], pawn: [PAWN_FROM[0] - 0.5, TOP + 2.7, PAWN_FROM[2] - 0.5], button: [CLOCK[0] + 0.4, TOP + 4.5, CLOCK[2] - 1.2] };

var SPOTS = { perch: [W([0, TWIG_Y + 0.2, 1.5]), W([0, TWIG_Y + 0.2, -1.5])], perchYaw: [PI / 2 + 0.6, PI / 2 - 0.6],
  table: W([TABLE[0], TOP, TABLE[2]]), clock: W(CLOCK), knight: W(KNIGHT), pawn: W(PAWN_FROM), cage: [0, 8, 0] };
var CUES = { hover: [11500, 16200], back: [16200, 16800], move: [17000, 17500], press: 17700 };

/* ===================================================== BBPark.camera(t): pure. Addendum 3.5, with the differences listed in the hand-over ===================================================== */
function camera(t) {
  var pos, at, e;
  if (t <= 3400) { pos = STA; at = lerp3(CAGE, STA_AT, ramp(t, 800, 3400)); }
  else if (t < 4500) { e = ramp(t, 3400, 4500); pos = lerp3(STA, STB, e); at = lerp3(STA_AT, STB_AT, e); }
  else { pos = [STB[0] + 1.2 * clamp((t - 4500) / 28100, 0, 1), STB[1], STB[2]]; at = STB_AT; }
  return { pos: W(pos), at: W(at), up: [0, 1, 0], fov: FOV };
}

/* ===================================================== BBPark.humans(t), BBPark.hand(t): pure. Addendum 3.4 ===================================================== */
function humans(t) {
  var out = ramp(t, CUES.hover[0], CUES.hover[0] + 800) * (1 - ramp(t, CUES.back[0], CUES.back[1]));
  var again = ramp(t, CUES.back[1], CUES.move[0]) * (1 - ramp(t, CUES.press, CUES.press + 250));
  var up = ramp(t, CUES.press - 140, CUES.press), down = 1 - ramp(t, CUES.press, CUES.press + 200);
  return { reach: Math.max(out, 0.6 * again), hover: ramp(t, CUES.hover[0], CUES.hover[0] + 200) * (1 - ramp(t, CUES.hover[1], CUES.hover[1] + 200)),
    pawn: ramp(t, CUES.move[0], CUES.move[1]), press: t <= CUES.press ? up : down };
}
/* where Person A's hand is, park local */
function hand(t) {
  var h = humans(t), out = ramp(t, CUES.hover[0], CUES.hover[0] + 800) * (1 - ramp(t, CUES.back[0], CUES.back[1]));
  var k = [HAND.knight[0] + 0.25 * Math.sin(t / 900), HAND.knight[1] + 0.2 * Math.sin(t / 620), HAND.knight[2] + 0.4 * Math.sin(t / 1400)];
  var p = lerp3(HAND.rest, k, out);
  if (t > CUES.back[1]) {
    var pw = lerp3(HAND.pawn, add(HAND.pawn, sub(PAWN_TO, PAWN_FROM)), h.pawn);
    p = lerp3(p, pw, ramp(t, CUES.back[1], CUES.move[0]));
    p = lerp3(p, HAND.button, ramp(t, CUES.move[1] + 20, CUES.press));
    p[1] -= 0.3 * h.press;
    p = lerp3(p, HAND.rest, ramp(t, CUES.press + 30, CUES.press + 250));
  }
  return p;
}
/* the two bones of the arm: shoulder, elbow, hand. The elbow hangs. */
function arm(t) {
  var H = hand(t), d = sub(H, SHOULDER), L = Math.sqrt(dot(d, d)), n = scl(d, 1 / (L || 1));
  L = Math.min(L, ARM1 + ARM2 - 0.05); H = add(SHOULDER, scl(n, L));
  var a = (ARM1 * ARM1 - ARM2 * ARM2 + L * L) / (2 * L), hh = Math.sqrt(Math.max(0, ARM1 * ARM1 - a * a));
  var dn = nrm(sub([0, -1, 0], scl(n, -n[1])));
  var E = add(add(SHOULDER, scl(n, a)), scl(dn, hh)), f = nrm(sub(H, E)), dr = nrm(add(f, [0, -0.5, 0]));   /* the hand carries on from the wrist, flat and a little wider than the forearm: a mitten held palm down, no fingers */
  return [SHOULDER, E, H, add(H, scl(dr, 1.5))];
}
/* every bone to draw, [from, to, width]: upper arm, forearm, palm, three spread fingers and a thumb, so the hand reads as an open hand */
function armBones(a) {
  var dr = nrm(sub(a[3], a[2])), up = [0, 1, 0], o = [[a[0], a[1], 2.9], [a[1], a[2], 1.7], [a[2], a[3], 2.1]], k;
  for (k = -1; k <= 1; k++) o.push([a[3], add(a[3], scl(nrm(add(dr, scl(up, 0.42 * k - 0.12))), 1.75 - 0.2 * Math.abs(k))), 0.72]);
  o.push([add(a[2], scl(dr, 0.5)), add(add(a[2], scl(dr, 0.5)), scl(nrm(add(scl(dr, 0.55), scl(up, 0.9))), 1.55)), 0.74]);
  return o;
}

/* ===================================================== outlines ===================================================== */
function arc(cx, cy, r, a0, a1, n, ry) { var o = []; for (var i = 0; i <= n; i++) { var a = (a0 + (a1 - a0) * i / n) * PI / 180; o.push([cx + r * Math.cos(a), cy + (ry || r) * Math.sin(a)]); } return o; }
function chaikin(p, times) {
  for (var k = 0; k < (times || 2); k++) { var o = [], n = p.length;
    for (var i = 0; i < n; i++) { var a = p[i], b = p[(i + 1) % n]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
    p = o; }
  return p;
}
function area2(p) { var s = 0; for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; }
function earclip(p) {
  var n = p.length, V = [], idx = [], i, guard = 0; for (i = 0; i < n; i++) V.push(i); if (area2(p) < 0) V.reverse();
  function cr(a, b, c) { return (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]); }
  function inside(a, b, c, q) { return cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0; }
  while (V.length > 3 && guard++ < 5000) { var cut = false;
    for (i = 0; i < V.length; i++) { var a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length];
      if (cr(a, b, c) <= 1e-9) continue; var ok = true;
      for (var k = 0; k < V.length; k++) { var q = V[k]; if (q !== a && q !== b && q !== c && inside(a, b, c, q)) { ok = false; break; } }
      if (ok) { idx.push(a, b, c); V.splice(i, 1); cut = true; break; } }
    if (!cut) { idx.push(V[0], V[1], V[2]); V.splice(1, 1); } }
  if (V.length === 3) idx.push(V[0], V[1], V[2]);
  return idx;
}
function fan(n) { var t = []; for (var i = 1; i < n - 1; i++) t.push(0, i, i + 1); return t; }   // for a convex or star-shaped outline whose first point sees the rest
function limb(a, b, w0, w1, n) {   // a capsule from a to b in 2D, half widths w0 and w1
  var d = [b[0] - a[0], b[1] - a[1]], ang = Math.atan2(d[1], d[0]) * 180 / PI; n = n || 5;
  return arc(b[0], b[1], w1, ang - 90, ang + 90, n).concat(arc(a[0], a[1], w0, ang + 90, ang + 270, n));
}
function blob(cz, cy, rz, ry, R, lobes, wob) {   // a leafy mass: round scallops with cusps between, star-shaped, first point the centre
  var n = lobes * 9, o = [[cz, cy]], f = [R() * 6.3, R() * 6.3, R() * 6.3]; wob = wob === undefined ? 1 : wob;
  for (var i = 0; i < n; i++) { var a = i / n * 2 * PI, sc = Math.pow(Math.abs(Math.sin(lobes * (a + 0.35 * Math.sin(2 * a + f[2])) / 2 + f[0])), 0.55);
    var k = 1 + wob * (0.07 * Math.sin(2 * a + f[1]) + 0.05 * Math.sin(3 * a + f[2])) + 0.5 * PI / lobes * (sc - 0.7);
    o.push([cz + rz * k * Math.cos(a), cy + ry * k * Math.sin(a) * (Math.sin(a) < 0 ? 0.8 : 1)]); }
  o.push(o[1]); return o;
}
function leaf(z, y, len, ang, wide) {   // an almond with a point, from its stalk
  var c = Math.cos(ang), s = Math.sin(ang), o = [], P = [[0, 0], [0.12, 0.13], [0.3, 0.23], [0.5, 0.25], [0.72, 0.17], [1, 0], [0.74, -0.12], [0.5, -0.19], [0.3, -0.18], [0.12, -0.1]];
  for (var i = 0; i < P.length; i++) { var u = P[i][0] * len, v = P[i][1] * len * (wide || 1); o.push([z + u * c - v * s, y + u * s + v * c]); }
  return o;
}

/* ===================================================== BBPark.scene(): the whole place as flat shapes and round things, pure, built once =====================================================
   polys:  { p: [[x, y, z], ...] (in one plane), tri: [indices], c: [r, g, b], a: alpha, g: 'ground' | 'flat', id }
   lines:  { p: [[x, y, z, width, alpha], ...] }  the gold
   round:  the round things, as data for the lathe and the tube (and as flat stand-ins for the plates) */
var SCENE = null;
function scene() {
  if (SCENE) return SCENE;
  var S = { polys: [], lines: [], box: {} }, R = rng(20261215), SH = mix3(C.vir, C.ink, 0.25);
  function X(x) { return function (q) { return [x, q[1], q[0]]; }; }             // a cut-out standing across the view: outline in (z, y)
  function G(y) { return function (q) { return [q[0], y, q[1]]; }; }             // lying on the ground: outline in (x, z)
  function put(g, fr, out, col, tri, o) { var p = out.map(fr), it = { p: p, tri: tri || earclip(out), c: col, a: 1, g: g }; if (o) for (var k in o) it[k] = o[k]; S.polys.push(it); return it; }
  function shade(it, a) { S.polys.push({ p: it.p.map(function (q) { return [q[0] - SHX * q[1], 0, q[2] - SHZ * q[1]]; }), tri: it.tri, c: SH, a: a === undefined ? 0.3 : a, g: 'ground', sh: 1 }); }
  function gold(p) { S.lines.push({ p: p }); }
  function edge(fr, out, i0, i1, dx) {   // a gold line along part of an outline, tapering at both ends, a hair toward the eye
    var p = []; for (var i = i0; i <= i1; i++) { var q = fr(out[(i + out.length) % out.length]), u = (i - i0) / (i1 - i0), w = Math.sin(PI * u); p.push([q[0] - (dx || 0.5), q[1], q[2], 0.35 + 0.65 * w, Math.min(1, 3 * w)]); } gold(p); }
  function rim(fr, b, a0, a1, dx) { var n = b.length - 2, i0 = Math.round(a0 / 360 * n), i1 = Math.round(a1 / 360 * n), o = []; for (var i = i0; i <= i1; i++) o.push(b[1 + ((i % n) + n) % n]); edge(fr, o, 0, o.length - 1, dx); }   // along a leafy mass, between two angles
  function boxOf(id, p) { var b = S.box[id] || (S.box[id] = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }); for (var i = 0; i < p.length; i++) for (var k = 0; k < 3; k++) { b.min[k] = Math.min(b.min[k], p[i][k]); b.max[k] = Math.max(b.max[k], p[i][k]); } }
  var i, k, it;

  /* ---- the lawn's own marks: the path, and the long shadows of trees that stand out of the picture on the right ---- */
  var PATH = [[-330, 24], [-240, 34], [-140, 54], [-40, 76], [60, 88], [150, 86], [230, 98], [310, 140], [380, 196], [450, 262]], left = [], right = [];
  function pathAt(u) { var f = u * (PATH.length - 1), j = Math.min(PATH.length - 2, Math.floor(f)), a = PATH[Math.max(0, j - 1)], b = PATH[j], c = PATH[j + 1], d = PATH[Math.min(PATH.length - 1, j + 2)], t = f - j, t2 = t * t, t3 = t2 * t;
    function cm(m) { return 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3); } return [cm(0), cm(1)]; }
  for (i = 0; i <= 44; i++) { var q0 = pathAt(i / 44), q1 = pathAt(Math.min(1, i / 44 + 0.01)), q9 = pathAt(Math.max(0, i / 44 - 0.01)), tx = q1[0] - q9[0], tz = q1[1] - q9[1], tl = Math.hypot(tx, tz) || 1, hw = 10.5;
    left.push([q0[0] - tz / tl * hw, q0[1] + tx / tl * hw]); right.push([q0[0] + tz / tl * hw, q0[1] - tx / tl * hw]); }
  var ptri = []; for (i = 0; i < 44; i++) ptri.push(i, i + 1, 89 - i, i + 1, 88 - i, 89 - i);
  S.path = left.concat(right.reverse());
  put('ground', G(0), S.path, mix3(C.cream, C.rose, 0.3), ptri, { a: 0.8, path: 1 });
  function longShadow(x, z, h, w, cr) {   // of a tree standing at (x, z), h high with a crown cr across
    var hl = Math.hypot(SHX, SHZ), lx = -SHX / hl, lz = -SHZ / hl, ex = x - SHX * h, ez = z - SHZ * h;
    put('ground', G(0), [[x - lz * w, z + lx * w], [ex - lz * w * 0.7, ez + lx * w * 0.7], [ex + lz * w * 0.7, ez - lx * w * 0.7], [x + lz * w, z - lx * w]], SH, [0, 1, 2, 0, 2, 3], { a: 0.26, sh: 1 });
    var b = blob(0, 0, cr * 2.6, cr * 1.1, R, 7, 1.5).map(function (q) { return [ex + lx * (q[0] + cr * 1.6) - lz * q[1], ez + lz * (q[0] + cr * 1.6) + lx * q[1]]; });
    put('ground', G(0), b, SH, fan(b.length), { a: 0.26, sh: 1 });
  }
  longShadow(470, 420, 62, 5, 26); longShadow(330, 380, 70, 5.5, 30); longShadow(196, 372, 66, 5, 22);
  /* and between them the low sun lies on the grass in long pale bars */
  [[400, 330, 330, 16], [262, 372, 300, 20], [150, 392, 380, 15], [520, 300, 300, 12]].forEach(function (q) { var hl = Math.hypot(SHX, SHZ), lx = -SHX / hl, lz = -SHZ / hl, w = q[3], ex = q[0] + lx * q[2], ez = q[1] + lz * q[2];
    put('ground', G(0), [[q[0] - lz * w, q[1] + lx * w], [ex - lz * w * 0.5, ez + lx * w * 0.5], [ex + lx * 60, ez + lz * 60], [ex + lz * w * 0.5, ez - lx * w * 0.5], [q[0] + lz * w, q[1] - lx * w]], mix3(C.cream, C.gold, 0.22), [0, 1, 2, 0, 2, 3, 0, 3, 4], { a: 0.2, path: 1 }); });

  /* ---- the two far lines of trees, and the trees that stand alone ---- */
  function treeLine(x, zmin, zmax, lo, hi, col, seed, spires) {
    var Q = rng(seed), cs = [], z = zmin - 20, top = [], tri = [], n;
    while (z < zmax + 20) { var r = 14 + Q() * 22; cs.push([z, lo + Q() * (hi - lo) - r * 0.55, r, 1]); z += r * (0.7 + Q() * 0.7); }
    for (i = 0; i < spires; i++) cs.push([zmin + (zmax - zmin) * (0.08 + 0.84 * Q()), hi * (0.5 + 0.25 * Q()), 6 + Q() * 4, 3.6 + Q() * 1.5]);
    for (z = zmin; z <= zmax + 0.01; z += 5) { var h = lo * 0.45; for (k = 0; k < cs.length; k++) { var c = cs[k], d = (z - c[0]) / c[2]; if (Math.abs(d) < 1) h = Math.max(h, c[1] + c[2] * c[3] * Math.sqrt(1 - d * d)); } top.push([z, h]); }
    n = top.length; var out = top.slice(); for (i = n - 1; i >= 0; i--) out.push([top[i][0], 0]);
    for (i = 0; i < n - 1; i++) tri.push(i, i + 1, 2 * n - 1 - i, i + 1, 2 * n - 2 - i, 2 * n - 1 - i);
    it = put('flat', X(x), out, col, tri, { strip: n });
    /* its shadow: a soft band at its foot */
    put('ground', G(0), [[x, zmin], [x, zmax], [x - 34, zmax - 40], [x - 34, zmin - 40]], SH, [0, 1, 2, 0, 2, 3], { a: 0.16, sh: 1 });
    return top;
  }
  var far = treeLine(430, -900, 900, 74, 96, pale(mix3(C.sage, C.vir, 0.12), 0.6), 7, 6), near = treeLine(330, -700, 760, 58, 76, pale(mix3(C.sage, C.vir, 0.3), 0.42), 11, 2);
  for (k = 0; k < 2; k++) { var tl2 = k ? near : far, gp = []; for (i = 0; i < tl2.length; i++) if (tl2[i][0] > -340 && tl2[i][0] < 420) gp.push([(k ? 330 : 430) - 1, tl2[i][1] + 0.3, tl2[i][0], 1, k ? 0.3 : 0.55]); gold(gp); }
  function loneTree(x, z, h, cr, kpale, seed) {
    var Q = rng(seed), col = pale(mix3(C.vir, C.sage, 0.35), kpale), tk = pale(C.ink, kpale + 0.1), w = cr * 0.07;
    it = put('flat', X(x), [[z - w * 1.6, 0], [z + w * 1.6, 0], [z + w, h * 0.5], [z - w, h * 0.5]], tk, [0, 1, 2, 0, 2, 3]); shade(it, 0.26);
    var b = blob(z, h - cr * 0.62, cr * 0.5, cr * 0.66, Q, 9); it = put('flat', X(x - 0.5), b, col, fan(b.length)); shade(it, 0.26); rim(X(x - 0.5), b, -30, 80, 0.8);
  }
  loneTree(318, 236, 78, 54, 0.36, 3); loneTree(305, -132, 66, 46, 0.36, 5); loneTree(372, 60, 52, 34, 0.5, 9);

  /* ---- the lamp and the bench, by the path ---- */
  var LZ = 161, LX = 300, lc = pale(C.ink, 0.4);
  it = put('flat', X(LX), [[LZ - 0.9, 0], [LZ + 0.9, 0], [LZ + 0.55, 84], [LZ - 0.55, 84]], lc, [0, 1, 2, 0, 2, 3]); shade(it);
  it = put('flat', X(LX), [[LZ - 2.2, 0], [LZ + 2.2, 0], [LZ + 1.2, 5], [LZ - 1.2, 5]], lc, [0, 1, 2, 0, 2, 3]);
  it = put('flat', X(LX), [[LZ - 2.4, 84], [LZ + 2.4, 84], [LZ + 3.6, 92], [LZ + 4.6, 93.2], [LZ, 97.5], [LZ - 4.6, 93.2], [LZ - 3.6, 92]], lc); shade(it);
  put('flat', X(LX - 0.3), [[LZ - 1.9, 85], [LZ + 1.9, 85], [LZ + 2.9, 91.4], [LZ - 2.9, 91.4]], mix3(C.gold, C.cream, 0.45), [0, 1, 2, 0, 2, 3]);
  gold([[LX - 0.8, 93.2, LZ - 4.6, 0.4, 0.6], [LX - 0.8, 97.5, LZ, 1, 1], [LX - 0.8, 93.2, LZ + 4.6, 1, 1], [LX - 0.8, 92, LZ + 3.6, 0.6, 0.8]]);
  var BZ = 196, BX = 300, bc = pale(C.ink, 0.42);
  it = put('flat', X(BX), [[BZ - 25, 12], [BZ + 25, 12], [BZ + 25, 14.4], [BZ - 25, 14.4]], bc, [0, 1, 2, 0, 2, 3]); shade(it);
  it = put('flat', X(BX), [[BZ - 25, 18], [BZ + 25, 18], [BZ + 25, 21], [BZ - 25, 21]], bc, [0, 1, 2, 0, 2, 3]);
  it = put('flat', X(BX), [[BZ - 25, 23], [BZ + 25, 23], [BZ + 25, 26], [BZ - 25, 26]], bc, [0, 1, 2, 0, 2, 3]); shade(it);
  for (k = -1; k <= 1; k += 2) { it = put('flat', X(BX), [[BZ + k * 21 - 1.2, 0], [BZ + k * 21 + 1.2, 0], [BZ + k * 21 + 1.2, 26], [BZ + k * 21 - 1.2, 26]], bc, [0, 1, 2, 0, 2, 3]); shade(it); }

  /* ---- the great tree: its masses of leaf stand behind the trunk, and leave a window of sky where the cage hangs ---- */
  var MASS = [[46, 52, 196, 58, 34, 0.36, 9], [34, -40, 222, 86, 50, 0.26, 13], [24, -104, 84, 56, 34, 0.17, 9], [14, -40, 172, 52, 34, 0.09, 9], [6, -70, 122, 56, 42, 0.03, 10], [-4, -30, 132, 27, 24, 0, 7], [3, 4, 131, 9, 6.5, 0.04, 5], [-1, -65, 107, 17, 12, 0.02, 7], [-1.2, 1.5, 131, 8, 6, 0.01, 5]];   /* the last two cap the ends of the two limbs, so that neither is a bare stump */
  for (k = 0; k < MASS.length; k++) { var m = MASS[k], b2 = blob(m[1], m[2], m[3], m[4], R, m[6]);
    put('flat', X(m[0]), b2, pale(mix3(C.vir, C.sage, 0.06 + 1.5 * m[5]), m[5]), fan(b2.length), { canopy: 1 }); if (k < MASS.length - 2) rim(X(m[0]), b2, -35, 55, 0.8); }
  /* the crown's shadow, a pool on the lawn to the left of the eye */
  { var cb = blob(-150, -250, 120, 170, R, 9, 1.6); put('ground', G(0), cb.map(function (q) { return [q[1], q[0]]; }), SH, fan(cb.length), { a: 0.3, sh: 1 }); }
  put('ground', G(0), [[7, -22], [-7, -22], [-150, -205], [-120, -215]], SH, [0, 1, 2, 0, 2, 3], { a: 0.3, sh: 1 });
  /* leaves: a spray hanging in each top corner of the branch shot, and a few on the bough and at the twig's end */
  var lf = mix3(C.vir, C.ink, 0.45);
  function spray(x, z0, y0, n, dir, col, len) { var z = z0, y = y0, st = [], e = [z0 - 1.6 + z0 * 0.03, y0 + 5.2];   /* a twiglet under six units: the long stems read as wires in the wide shot */
    for (var a = 0; a <= 8; a++) { var u = a / 8; st.push([mix(z0, e[0], u * u) - 0.07 - 0.1 * u, mix(y0 + 0.1, e[1], u)]); } for (a = 8; a >= 0; a--) { u = a / 8; st.push([mix(z0, e[0], u * u) + 0.07 + 0.1 * u, mix(y0 + 0.1, e[1], u)]); }
    var tr = []; for (a = 0; a < 8; a++) tr.push(a, a + 1, 17 - a, a + 1, 16 - a, 17 - a); put('flat', X(x + 0.05), st, col, tr);   // the hanging twig it grows on
    for (var j = 0; j < n; j++) { z += dir * (0.5 + R() * 0.5) * len * 0.5; y -= (0.25 + R() * 0.5) * len * 0.5; var ang = (dir > 0 ? -0.5 : PI + 0.5) + (j % 2 ? 0.9 : -0.6) * dir + (R() - 0.5) * 0.5;
      var l = leaf(z, y, len * (0.8 + R() * 0.5), ang, 1.1); put('flat', X(x), l, col, fan(l.length), { spray: 1 }); } }
  spray(-6, -9.4, 66.3, 7, 1, lf, 0.9); spray(-6.2, -8.2, 66.5, 4, 1, lf, 0.8); spray(-6, 3.4, 66.5, 6, -1, lf, 0.9); spray(-5.8, 4.4, 66.3, 5, 1, lf, 0.8); spray(-6.1, -3.6, 66.6, 3, 1, lf, 0.7);
  var tw = mix3(C.vir, C.sage, 0.15), gl = mix3(C.gold, C.sage, 0.25);
  [[7, 62.4, 0.9, 0.95, tw], [8.3, 62.7, -0.5, 0.9, gl], [9.5, 63, 1.1, 0.85, tw], [10.6, 63.4, 0.35, 1, tw], [10.3, 63.2, -0.6, 0.8, tw], [-6.6, 61.75, 1.9, 1, tw], [-7.6, 61.6, 1.0, 0.9, gl]].forEach(function (q) {
    var l = leaf(q[0], q[1], q[3], q[2], 1.1); put('flat', X(0.5), l, q[4], fan(l.length), { spray: 1 }); });

  /* ---- the two people. No faces and no fingers: they are read by posture. A leans in under a flat cap. B sits back, chin on a fist, in a rust scarf. ---- */
  var PX = TABLE[0], inkA = C.ink, virB = mix3(C.vir, C.ink, 0.12), stool = pale(C.ink, 0.16);
  var A = [[16.2, 14.6], [15.2, 19.5], [15.6, 25.5], [17.4, 31], [19.8, 34.8], [21.8, 36.4]].concat(arc(25, 39.7, 3.1, 200, 125, 4), [[23.4, 43], [25.6, 43.5], [27.8, 42.9], [29.4, 41.7], [31.2, 41], [31.1, 40.4], [28.1, 40.5]], arc(25, 39.7, 3.1, 10, -55, 4),
    [[25.6, 36.2], [26.4, 34.2], [26.1, 30], [23.6, 25.6], [24.4, 19.4], [28.6, 18.7], [29.7, 17], [29.2, 4], [31.6, 1.2], [31.6, 0], [26.2, 0], [26, 13.4], [19.5, 14]]);
  var B = [[61.6, 14.6], [62.7, 20], [62.7, 27], [61.7, 32.4], [59.7, 35.6], [58.1, 36.9]].concat(arc(55.4, 40.6, 3.1, -25, 20, 3), arc(58.5, 43.1, 1.35, -40, 170, 6), arc(55.4, 40.6, 3.1, 75, 215, 7),
    [[53.9, 37.5], [55.4, 36.5], [55.7, 34.5], [55.6, 31.4], [51.8, 27.7], [50.9, 26.2], [51.5, 25.2], [53.2, 25.2], [55.8, 26.6], [55.3, 19.4], [49.4, 18.7], [48.3, 17], [48.8, 4], [46.4, 1.2], [46.4, 0], [51.8, 0], [52, 13.4], [58.5, 14]]);
  A = chaikin(A, 2); B = chaikin(B, 2);
  function seat(z0, z1) { it = put('flat', X(PX + 0.4), [[z0, 12.6], [z1, 12.6], [z1, 14.6], [z0, 14.6]], stool, [0, 1, 2, 0, 2, 3]); shade(it);
    for (var j = 0; j < 2; j++) { var zz = j ? z1 - 1.8 : z0 + 0.6; it = put('flat', X(PX + 0.4), [[zz - (j ? -0.8 : 0.8), 0], [zz + 1.2 - (j ? -0.8 : 0.8), 0], [zz + 1.2, 12.6], [zz, 12.6]], stool, [0, 1, 2, 0, 2, 3]); shade(it); } }
  seat(13.6, 22); seat(57, 65.4);
  it = put('flat', X(PX), A, inkA, null, { id: 'personA' }); shade(it); boxOf('personA', it.p); S.A = A;
  it = put('flat', X(PX), B, virB, null, { id: 'personB' }); shade(it); boxOf('personB', it.p); S.B = B;
  var fore = chaikin(limb([52, 26.1], [53.1, 36.3], 1.15, 1.5, 5), 1); it = put('flat', X(PX - 0.15), fore, virB, fan(fore.length), { id: 'personB' }); boxOf('personB', it.p);
  var RU = C.rust;
  put('flat', X(PX - 0.3), chaikin([[54.7, 36.1], [58.7, 37.5], [59.1, 35.9], [55.1, 34.5]], 1), RU, null, { scarf: 1 });
  put('flat', X(PX - 0.3), chaikin([[58.1, 36.7], [60, 36.3], [61.6, 29.6], [59.9, 30.2]], 1), RU, null, { scarf: 1 });
  /* gold where the low sun catches them: the cap and the shoulder of A, the bun and the back of B */
  edge(X(PX), A, 30, 58, 0.5); edge(X(PX), B, 4, 44, 0.5);
  boxOf('personA', [[PX - 0.4, 26, 31]]); boxOf('personB', [[PX - 0.4, 26, 52]]); boxOf('personA', [[PX + 0.4, 26, 20]]); boxOf('personB', [[PX + 0.4, 26, 58]]);

  /* ---- the chequered top: one painted square for each square, and a dark band round them ---- */
  var bx = TABLE[0], bz = TABLE[2], by = TOP + 0.03, dk = mix3(C.ink, C.vir, 0.2), lt = C.cream;
  put('flat', G(by), [[bx - 8.7, bz - 8.7], [bx + 8.7, bz - 8.7], [bx + 8.7, bz + 8.7], [bx - 8.7, bz + 8.7]], dk, [0, 1, 2, 0, 2, 3], { board: 1 });
  for (i = 0; i < 8; i++) for (k = 0; k < 8; k++) if ((i + k) % 2) { var x0 = bx - 8 + SQ * i, z0 = bz - 8 + SQ * k; put('flat', G(by + 0.02), [[x0, z0], [x0 + SQ, z0], [x0 + SQ, z0 + SQ], [x0, z0 + SQ]], lt, [0, 1, 2, 0, 2, 3], { board: 1 }); }
  S.box.board = { min: [bx - 8.7, TOP, bz - 8.7], max: [bx + 8.7, TOP + 0.1, bz + 8.7] };
  S.box.table = { min: [TABLE[0] - 15, 0, TABLE[2] - 15], max: [TABLE[0] + 15, TOP, TABLE[2] + 15] };
  S.box.clock = { min: [CLOCK[0] - 1.1, TOP, CLOCK[2] - 2.5], max: [CLOCK[0] + 1.1, TOP + 3.7, CLOCK[2] + 2.5] };
  S.box.trunk = { min: [-8, 0, -30], max: [8, 150, -14] };
  S.box.twig = { min: [-0.2, TWIG_Y - 0.2, -5], max: [0.2, TWIG_Y + 0.2, 5] };
  /* the round table throws a shadow too: its top's ellipse and its stem */
  { var te = arc(0, 0, 15, 0, 360, 28).map(function (q) { return [TABLE[0] + q[0] - SHX * (TOP - 0.6), TABLE[2] + q[1] - SHZ * (TOP - 0.6)]; }); put('ground', G(0), te, SH, fan(te.length), { a: 0.3, sh: 1 });
    put('ground', G(0), [[TABLE[0] + 2, TABLE[2] - 2], [TABLE[0] - 2, TABLE[2] + 2], [TABLE[0] - 2 - SHX * 23, TABLE[2] + 2 - SHZ * 23], [TABLE[0] + 2 - SHX * 23, TABLE[2] - 2 - SHZ * 23]], SH, [0, 1, 2, 0, 2, 3], { a: 0.3, sh: 1 }); }

  /* ---- the men on the board ---- */
  S.men = []; for (k = 0; k < 2; k++) for (i = 0; i < MEN[k].length; i++) { var mm = MEN[k][i], at = sqAt(mm[1], mm[2]); S.men.push({ t: mm[0], side: k, at: at, h: HIGH[mm[0]] });
    S.box['piece:' + (S.men.length - 1)] = { min: [at[0] - 0.5, at[1], at[2] - 0.5], max: [at[0] + 0.5, at[1] + HIGH[mm[0]], at[2] + 0.5] }; }
  /* ---- the trunk, the bough and the twig, as a path with a radius ---- */
  S.trunk = { path: [[1, 0, -22], [0.5, 6, -22.3], [0.3, 22, -23.4], [0, 45, -23], [-0.4, 62, -21.6], [-0.6, 80, -20.4], [-1.4, 110, -23], [-1.8, 134, -26]], r: function (u) { var y = u * 150; return y < 8 ? mix(9, 6.2, smooth(y / 8)) : y < 60 ? mix(6.2, 3.7, (y - 8) / 52) : mix(3.7, 1.6, (y - 60) / 74); } };
  S.bough = { path: [[-0.4, 56.4, -22], [-0.2, 58.2, -17.6], [0, 60.2, -12.5], [0, 61.5, -8.4], [0, TWIG_Y, -5.6], [0, TWIG_Y, -5], [0, TWIG_Y, 0], [0, TWIG_Y, 5], [0.1, TWIG_Y + 0.25, 7.4], [0.3, TWIG_Y + 0.75, 9.6], [0.4, TWIG_Y + 1.2, 11]],
    rz: function (z) { return z < -5.6 ? mix(0.3, 1.8, Math.pow((-5.6 - z) / 16.4, 1.7)) : z <= 5 ? 0.2 : mix(0.2, 0.05, (z - 5) / 6); } };
  S.limbs = [{ path: [[-0.5, 78, -20.6], [-0.2, 92, -12], [0.4, 108, -6], [1, 128, -1]], r: [2.2, 0.25] }, { path: [[-0.6, 70, -21.4], [-0.4, 84, -32], [0, 96, -46], [0.5, 104, -62]], r: [2.4, 0.8] }];
  return (SCENE = S);
}

/* ===================================================== the part: 3D for Standard and Full ===================================================== */
var g = null, shown = false, lite = false, stats = { calls: 0, tris: 0, shown: false, built: false };
function u8(c, a) { return [Math.round(clamp(c[0], 0, 1) * 255), Math.round(clamp(c[1], 0, 1) * 255), Math.round(clamp(c[2], 0, 1) * 255), Math.round((a === undefined ? 1 : a) * 255)]; }
function meshOf(items, extra, local) {   // many flat shapes as one mesh with a colour at each corner. Positions are world unless local.
  var pos = [], col = [], idx = [], i, j, base, o = local ? [0, 0, 0] : O;
  function addP(p, tri, c) { base = pos.length / 3; for (j = 0; j < p.length; j++) { pos.push(p[j][0] + o[0], p[j][1] + o[1], p[j][2] + o[2]); var cc = typeof c[0] === 'number' ? c : c[j]; col.push(cc[0], cc[1], cc[2], cc[3]); } for (j = 0; j < tri.length; j++) idx.push(base + tri[j]); }
  if (extra) extra(addP);
  for (i = 0; i < items.length; i++) addP(items[i].p, items[i].tri, u8(items[i].c, items[i].a));
  var n = pos.length / 3, nr = new Float32Array(n * 3); for (i = 0; i < n; i++) nr[i * 3] = -1;
  return { pos: new Float32Array(pos), nrm: nr, col: new Uint8Array(col), idx: n > 65535 ? new Uint32Array(idx) : new Uint16Array(idx) };
}
function lawnCol(x) { var k = clamp((x + 300) / 760, 0, 1); return mix3(mix3(C.sage, C.vir, 0.2 * (1 - k)), HOR, 0.08 + 0.4 * k * k); }
var LIMB = chaikin(limb([0, 0], [1, 0], 0.5, 0.5, 4), 1);   // one bone of the arm, a unit long; the matrix gives it length and width
function boneM(a, b, w, out) {   // a flat bone from a to b, w wide, facing the eye as nearly as it can
  var d = sub(b, a), L = Math.sqrt(dot(d, d)) || 1, e1 = scl(d, 1 / L), e2 = nrm(sub([0, 1, 0], scl(e1, e1[1]))), e3 = cross(e1, e2);
  out[0] = e1[0] * L; out[1] = e1[1] * L; out[2] = e1[2] * L; out[3] = 0; out[4] = e2[0] * w; out[5] = e2[1] * w; out[6] = e2[2] * w; out[7] = 0;
  out[8] = e3[0]; out[9] = e3[1]; out[10] = e3[2]; out[11] = 0; out[12] = a[0] + O[0]; out[13] = a[1] + O[1]; out[14] = a[2] + O[2]; out[15] = 1; return out;
}
function trsM(p, s, sy, out) { out.fill(0); out[0] = s; out[5] = sy === undefined ? s : sy; out[10] = s; out[12] = p[0] + O[0]; out[13] = p[1] + O[1]; out[14] = p[2] + O[2]; out[15] = 1; return out; }
var TM = new Float32Array(16);

function init(ctx) {
  g = null; stats.built = false; stats.calls = 0; stats.tris = 0;
  lite = !ctx || ctx.tier === 0 || !ctx.isGL2; if (lite) return;   // Lite and WebGL1 are shown the plates, and keep the world's own light
  var S = scene(), full = ctx.tier >= 2, d = {}, i, k, m4 = ctx.mat4, BU = root.BBScene && root.BBScene.builders;
  var mFlat = ctx.material('flat', {}), mWash = ctx.material('wash', { base: [1, 1, 1], noise: 0.35 });
  /* 1. the lawn and all that lies on it, in painter's order, with no depth written: nothing on the ground can fight anything else on it */
  var ground = S.polys.filter(function (p) { return p.g === 'ground'; });
  d.ground = ctx.drawable({ mesh: ctx.mesh(meshOf(ground.filter(function (p) { return p.path; }).concat(ground.filter(function (p) { return !p.path; })), function (addP) {
    var xs = [-460, -330, -230, -150, -80, -20, 40, 100, 160, 220, 280, 340, 400, 460, 700], p = [], t = [], c = [];
    for (i = 0; i < xs.length; i++) { var cc = u8(lawnCol(xs[i])); p.push([xs[i], 0, -700], [xs[i], 0, 800]); c.push(cc, cc); if (i) { var b = i * 2; t.push(b - 2, b - 1, b, b - 1, b + 1, b); } }
    addP(p, t, c);
  })), material: mFlat, layer: 'clear', xray: 'keep' }); d.ground.ord = -20;
  /* 2. every standing cut-out, the board's squares and the leaves that do not move */
  d.flats = ctx.drawable({ mesh: ctx.mesh(meshOf(S.polys.filter(function (p) { return p.g === 'flat'; }))), material: mFlat, layer: 'solid', xray: 'keep' });
  /* 3. the gold line */
  if (BU && BU.ribbonSpec) { var rs = []; for (i = 0; i < S.lines.length; i++) rs.push(BU.ribbonSpec(S.lines[i].p.map(function (q) { return [q[0] + O[0], q[1] + O[1], q[2] + O[2], q[3], q[4]]; }), { width: 0, minPx: 1.5, colour: [C.gold[0] * 1.12, C.gold[1] * 1.12, C.gold[2] * 1.12, 1] }));
    var rm = ctx.merge(rs); rm.ribbon = true; d.gold = ctx.drawable({ mesh: ctx.mesh(rm), material: ctx.material('wire', { colour: [1, 1, 1] }), layer: 'clear', xray: 'keep' }); d.gold.ord = 40; }
  /* 4. the round things: trunk, bough and twig, the table, the clock, and the men that stay where they are */
  var parts = [], sides = full ? 16 : 10, seg = full ? 12 : 8, bark = mix3(C.ink, C.rose, 0.16), stone = mix3(C.cream, C.rose, 0.2);
  function dense(path, n) { var o = []; for (var a = 0; a < path.length - 1; a++) for (var b = 0; b < n; b++) o.push(lerp3(path[a], path[a + 1], b / n)); o.push(path[path.length - 1]); return o.map(W); }
  var tp = dense(S.trunk.path, 2); parts.push(ctx.paint(ctx.tube(tp, function (u) { return S.trunk.r((tp[Math.round(u * (tp.length - 1))][1] - O[1]) / 150); }, sides), bark));
  S.limbs.forEach(function (lb) { var q = dense(lb.path, 3); parts.push(ctx.paint(ctx.tube(q, function (u) { return mix(lb.r[0], lb.r[1], u); }, full ? 10 : 7), bark)); });
  var bp = dense(S.bough.path, 2); parts.push(ctx.paint(ctx.tube(bp, function (u) { return S.bough.rz(bp[Math.round(u * (bp.length - 1))][2]); }, full ? 10 : 7), bark));
  parts.push(ctx.paint(ctx.transform(ctx.lathe(PROF_TABLE, full ? 40 : 28), m4.translation(TABLE[0] + O[0], O[1], TABLE[2] + O[2])), stone));
  function man(mn) { var sp = ctx.lathe(profOf(mn.t), seg, mn.t === 'N' ? { lean: 0.2 } : null); return ctx.paint(ctx.transform(sp, m4.compose(m4.translation(mn.at[0] + O[0], mn.at[1] + O[1], mn.at[2] + O[2]), m4.rotY(mn.side ? PI : 0), m4.scaling(mn.h))), mn.side ? C.cream : mix3(C.ink, C.vir, 0.15)); }
  for (i = 0; i < S.men.length; i++) parts.push(man(S.men[i]));
  var cw = W(CLOCK), cbody = ctx.paint(ctx.transform(ctx.box(1.1, 1.5, 2.5), m4.translation(cw[0], cw[1] + 1.5, cw[2])), mix3(C.ink, C.rust, 0.25)); parts.push(cbody);
  for (k = -1; k <= 1; k += 2) { var face = ctx.transform(ctx.lathe([[0, 0], [0.98, 0, 1], [0.98, 0.14, 1], [0, 0.14]], full ? 20 : 12), m4.compose(m4.translation(cw[0] - 1.1, cw[1] + 1.65, cw[2] + k * 1.22), m4.rotZ(PI / 2)));
    ctx.paint(face, C.cream); face.aux = face.aux || new Float32Array(face.pos.length / 3 * 4); for (i = 0; i < face.pos.length / 3; i++) face.aux[i * 4] = 1; parts.push(face); }
  parts.push(ctx.paint(ctx.transform(ctx.lathe(PROF_PAWN, seg), m4.compose(m4.translation(cw[0], cw[1] + 3, cw[2] + 1.2), m4.scaling(1.5, 0.7, 1.5))), C.ink));
  d.round = ctx.drawable({ mesh: ctx.mesh(ctx.merge(parts)), material: mWash, layer: 'solid', outline: true, xray: 'keep' });
  /* 5. what moves: one pawn and one clock button (the same small turned shape), the two bones of an arm, its gold line, the falling leaves */
  d.movers = ctx.drawable({ mesh: ctx.mesh(ctx.lathe(PROF_PAWN, seg)), material: mWash, instances: 2, layer: 'solid', outline: true, xray: 'keep' });
  d.movers.setTint(0, mix3(C.ink, C.vir, 0.15)); d.movers.setTint(1, C.ink);
  d.arm = ctx.drawable({ mesh: ctx.mesh(meshOf([{ p: LIMB.map(function (q) { return [q[0], q[1], 0]; }), tri: fan(LIMB.length), c: [1, 1, 1], a: 1 }], null, true)), material: mFlat, instances: 7, layer: 'solid', xray: 'keep' });
  for (i = 0; i < 7; i++) d.arm.setTint(i, [C.ink[0], C.ink[1], C.ink[2], 1]);
  if (BU && BU.ribbonSpec) { var ap = []; for (i = 0; i <= 8; i++) ap.push([0.12 + 0.8 * i / 8, 0.5, -0.3, 0.4 + 0.6 * Math.sin(PI * i / 8), Math.min(1, 3 * Math.sin(PI * i / 8))]);
    d.armGold = ctx.drawable({ mesh: ctx.mesh(BU.ribbonSpec(ap, { width: 0, minPx: 1.5, colour: [C.gold[0] * 1.12, C.gold[1] * 1.12, C.gold[2] * 1.12, 1] })), material: ctx.material('wire', { colour: [1, 1, 1] }), layer: 'clear', xray: 'keep' }); d.armGold.ord = 41; }
  var nl = full ? 40 : 24, lp = leaf(-0.5, 0, 1, 0, 1.2), Q = rng(99), L = [];
  d.leaves = ctx.drawable({ mesh: ctx.mesh(meshOf([{ p: lp.map(function (q) { return [q[0], q[1], 0]; }), tri: fan(lp.length), c: [1, 1, 1], a: 1 }], null, true)), material: mFlat, instances: nl, layer: 'solid', xray: 'keep' });
  var LC = [mix3(C.gold, C.cream, 0.15), mix3(C.gold, C.rust, 0.3), C.rust, mix3(C.gold, C.sage, 0.3)];
  for (i = 0; i < nl; i++) { L.push({ x: 24 + Q() * 96, z: -70 + Q() * 150, ph: Q() * 90, v: 2.2 + Q() * 2.2, sw: 2 + Q() * 4, f: 0.3 + Q() * 0.5, s: 0.9 + Q() * 0.7, sp: (Q() - 0.5) * 2.4 }); d.leaves.setTint(i, LC[i % 4 === 2 && i % 8 !== 2 ? 0 : i % 4]); }
  g = { d: d, L: L, ctx: ctx, lastT: -1 }; stats.built = true;
  var nd = 0; for (k in d) nd++; stats.made = nd;
  setShown(false);
}
function setShown(on) { shown = on; stats.shown = on; if (g) for (var k in g.d) g.d[k].visible = on; }
var MA = new Float32Array(16);
function update(frame) {
  var act = frame && frame.aux && frame.aux.act, on = !!(g && act && act.park > 0);
  if (on !== shown || (g && g.d.ground.visible !== on)) setShown(on);
  if (!on) return false;
  var d = g.d, t = act.mode === 'park' || act.mode === undefined ? +act.t || 0 : 1e9, h = humans(t), a = arm(t), now = (frame.now || 0) / 1000, i;
  d.movers.setMatrix(0, trsM(lerp3(PAWN_FROM, PAWN_TO, h.pawn), HIGH.P, HIGH.P, TM));
  d.movers.setMatrix(1, trsM([CLOCK[0], TOP + 3 - 0.3 * h.press, CLOCK[2] - 1.2], 1.5, 0.7, TM));
  var ab = armBones(a); for (i = 0; i < 7; i++) d.arm.setMatrix(i, boneM(ab[i][0], ab[i][1], ab[i][2], MA));
  if (d.armGold) d.armGold.setMatrix(0, boneM(a[1], a[2], 1.7, MA));
  var still = frame.reduce;
  for (i = 0; i < g.L.length; i++) { var l = g.L[i], fall = still ? l.ph : (l.ph + now * l.v) % 90, y = 104 - fall, ph = now * l.f + l.ph, ang = still ? l.ph : ph * 1.7 * l.sp + Math.sin(ph * 2.1), c = Math.cos(ang), s = Math.sin(ang), k = l.s * (0.55 + 0.45 * Math.cos(ph * 1.3 + i));
    /* a leaf lies across the view and turns in its own plane; its width breathes as it rolls */
    MA.fill(0); MA[1] = s * l.s; MA[2] = c * l.s; MA[5] = c * k; MA[6] = -s * k; MA[8] = 1;
    MA[12] = l.x + O[0] + 3 * Math.sin(ph * 0.7); MA[13] = y + O[1] + (y < 0 ? -1e4 : 0); MA[14] = l.z + O[2] + l.sw * Math.sin(ph); MA[15] = 1; d.leaves.setMatrix(i, MA); }
  return true;
}
/* the light of the park: late, low and warm, from behind the scene on the right. Addendum 3.3 */
var SKY62 = null;
function env(state, now, aux, prev) {
  var act = aux && aux.act, on = !!(act && act.park > 0) && !lite, base = prev;
  if (base === undefined) {   // scene.js before the chain of 2.4: the last env wins, so hand the world's own on
    var P = root.BBScene && root.BBScene.parts || [];
    for (var i = 0; i < P.length; i++) if (P[i].name === 'world' && P[i].env) { try { base = P[i].env(state, now, aux); } catch (e) { base = null; } }
    if (!on) return base || null;
  }
  if (!on) return undefined;
  var e = {}, k; if (base) for (k in base) e[k] = base[k];
  if (!SKY62) { SKY62 = { zenith: ZEN, horizon: HOR, cloudLit: CLOUD, cloudShade: hex('#a2909b'), shadowTint: hex('#5e503f'), disc: 0.77, discCol: hex('#e6b53e') };
    if (root.BBWorld && root.BBWorld.skyAt) { try { var s = root.BBWorld.skyAt(0.62); for (k in SKY62) if (s[k] !== undefined) SKY62[k] = s[k]; } catch (e2) { } } }
  e.phase = 0.62; e.night = 0; e.wind = 0.15; e.key = [1, 0.93, 0.80];
  e.zenith = SKY62.zenith; e.horizon = SKY62.horizon; e.cloudLit = SKY62.cloudLit; e.cloudShade = SKY62.cloudShade; e.shadowTint = SKY62.shadowTint;
  e.fill = mix3(SKY62.zenith, SKY62.horizon, 0.35);
  e.sun = { dir: SUN, disc: SKY62.disc, discDir: SUN, colour: SKY62.discCol };
  e.intro = { t: 1e9, done: true };
  return e;
}
function box(id) { var b = scene().box[id]; return b ? { min: W(b.min), max: W(b.max) } : null; }
var part = { name: 'park', init: init, env: env, update: update, flat: function () { lite = true; }, box: box,
  dbg: function () { var c = 0, t = 0; if (g && shown) for (var k in g.d) { var D = g.d[k]; if (D.visible && D.count > 0) { c += 1; t += (D.mesh && D.mesh.spec ? D.mesh.spec.idx.length / 3 : 0) * (D.count || 1); } } return { calls: c, tris: Math.round(t), shown: shown, built: stats.built }; } };


/* ===================================================== BBPark.plate: the same place painted on a 2D canvas, for Lite, flat and reduced motion =====================================================
   Not a second drawing: the cut-outs of scene() are put through the same camera and filled far to near, and each round thing is given
   a flat stand-in cut from its own profile. Plates 0, 1 and 2 are the camera at 0, 3,400 and 20,000 ms. Plate 3 is the climb, and is its own picture.
   Painted, not recorded: nothing here is a photograph. o: { pawn: 0..1, who: -1 | 0 | 1 (whose bill is open), t: park time for the arm } */
function css(c, a) { return 'rgba(' + Math.round(clamp(c[0], 0, 1) * 255) + ',' + Math.round(clamp(c[1], 0, 1) * 255) + ',' + Math.round(clamp(c[2], 0, 1) * 255) + ',' + (a === undefined ? 1 : a) + ')'; }
var ROBIN = { back: hex('#8a6a48'), wing: hex('#6d5238'), breast: hex('#e0672c'), belly: hex('#efe4cc') }, TIT = { back: hex('#7d9a5e'), wing: hex('#4f7fb0'), breast: hex('#e9cc4e'), belly: hex('#f6f1e2') };
function birdOn(c, x, y, s, side, open) {   // a perched bird seen from behind its shoulder, head turned to its neighbour. (x, y) is the point between its feet, s the pixels in one unit
  var B = side ? TIT : ROBIN, m = side ? 1 : -1, k = s * (side ? 0.84 : 1), lw = Math.max(0.7, k * 0.07);
  function E(cx, cy, rx, ry, rot, col, st) { c.beginPath(); c.ellipse(x + m * cx * k, y - cy * k, rx * k, ry * k, -m * rot, 0, 2 * PI); c.fillStyle = css(col); c.fill(); if (st) { c.strokeStyle = css(C.ink, 0.85); c.lineWidth = lw; c.stroke(); } }
  function Pg(pts, col) { c.beginPath(); for (var i = 0; i < pts.length; i++) c[i ? 'lineTo' : 'moveTo'](x + m * pts[i][0] * k, y - pts[i][1] * k); c.closePath(); c.fillStyle = css(col); c.fill(); c.strokeStyle = css(C.ink, 0.85); c.lineWidth = lw; c.stroke(); }
  Pg([[-0.5, 1.0], [-0.95, 1.35], [-2.5, 0.25], [-2.15, -0.15]], B.wing);                 // tail
  E(0, 1.45, 1.22, 1.42, 0.3, B.back, 1);                                                 // body
  c.save(); c.beginPath(); c.ellipse(x, y - 1.45 * k, 1.22 * k, 1.42 * k, -m * 0.3, 0, 2 * PI); c.clip();
  E(0.75, 1.55, 0.8, 1.2, 0.2, B.breast); E(0.5, 0.35, 0.9, 0.5, 0, B.belly); E(-0.55, 1.45, 0.72, 1.15, 0.45, B.wing); c.restore();
  E(0.5, 2.72, 0.76, 0.74, 0, B.back, 1);                                                 // head
  c.save(); c.beginPath(); c.ellipse(x + m * 0.5 * k, y - 2.72 * k, 0.76 * k, 0.74 * k, 0, 0, 2 * PI); c.clip();
  if (side) { E(0.75, 2.55, 0.62, 0.46, 0, B.belly); E(0.5, 3.4, 0.9, 0.42, 0, B.wing); c.strokeStyle = css(C.ink); c.lineWidth = Math.max(0.8, k * 0.11); c.beginPath(); c.moveTo(x + m * -0.3 * k, y - 2.9 * k); c.lineTo(x + m * 1.22 * k, y - 2.82 * k); c.stroke(); }
  else E(0.9, 2.5, 0.6, 0.62, 0, B.breast);
  c.restore();
  var g = open ? 0.17 : 0.02; Pg([[1.2, 2.84], [1.62, 2.78 + g], [1.2, 2.7]], C.ink); if (open) Pg([[1.2, 2.7], [1.56, 2.64 - g], [1.2, 2.6]], C.ink);
  c.beginPath(); c.arc(x + m * 0.84 * k, y - 2.88 * k, Math.max(0.6, 0.11 * k), 0, 2 * PI); c.fillStyle = css(C.ink); c.fill();
}
function birdFly(c, x, y, s, side, ang, beat) {   // a small bird on the wing, heading ang (radians, up from the right)
  var B = side ? TIT : ROBIN, k = s * (side ? 0.84 : 1);
  c.save(); c.translate(x, y); c.rotate(-ang);
  function Pg(pts, col) { c.beginPath(); for (var i = 0; i < pts.length; i++) c[i ? 'lineTo' : 'moveTo'](pts[i][0] * k, -pts[i][1] * k); c.closePath(); c.fillStyle = css(col); c.fill(); }
  Pg([[-0.2, 0.3], [-1.0, 2.7 * beat], [-1.9, 2.2 * beat], [-1.2, 0.2]], B.wing);
  Pg([[-1.3, 0.15], [-2.9, 0.5], [-2.9, -0.4], [-1.3, -0.2]], B.wing);
  c.beginPath(); c.ellipse(0, 0, 1.55 * k, 0.72 * k, 0, 0, 2 * PI); c.fillStyle = css(B.back); c.fill();
  c.beginPath(); c.ellipse(0.55 * k, 0.22 * k, 0.9 * k, 0.42 * k, 0, 0, 2 * PI); c.fillStyle = css(B.breast); c.fill();
  Pg([[0.3, 0.1], [-0.3, -2.4 * beat], [-1.4, -2.6 * beat], [-0.9, 0]], side ? B.wing : B.back);
  Pg([[1.4, 0.2], [2.1, 0], [1.4, -0.15]], C.ink);
  c.restore();
}
function cageAt(c, x, y, r) {   // the gold cage, small: a dome, a ring, bars, a floor
  c.strokeStyle = css(C.gold); c.fillStyle = css(mix3(C.gold, C.cream, 0.6), 0.35); c.lineWidth = Math.max(1, r * 0.09); c.lineJoin = 'round';
  c.beginPath(); c.moveTo(x - r, y + r * 1.5); c.lineTo(x - r, y - r * 0.4); c.bezierCurveTo(x - r, y - r * 1.6, x + r, y - r * 1.6, x + r, y - r * 0.4); c.lineTo(x + r, y + r * 1.5); c.closePath(); c.fill(); c.stroke();
  for (var i = -2; i <= 2; i++) { var u = i / 3; c.beginPath(); c.moveTo(x + u * r, y + r * 1.5); c.lineTo(x + u * r, y - r * 0.4); c.quadraticCurveTo(x + u * r, y - r * 1.25, x, y - r * 1.32); c.stroke(); }
  c.beginPath(); c.moveTo(x - r * 1.12, y + r * 1.5); c.lineTo(x + r * 1.12, y + r * 1.5); c.moveTo(x - r, y - r * 0.4); c.lineTo(x + r, y - r * 0.4); c.moveTo(x, y - r * 1.32); c.lineTo(x, y - r * 1.75); c.stroke();
  c.beginPath(); c.arc(x, y - r * 1.9, r * 0.16, 0, 2 * PI); c.stroke();
}
function skyPaint(c, w, h, k, pitch, yaw) {
  var el, y0 = h / 2 - k * Math.tan(60 * PI / 180 - pitch), y1 = h / 2 - k * Math.tan(-3 * PI / 180 - pitch); if (pitch > 0.5) y0 = -h;
  var gr = c.createLinearGradient(0, y0, 0, y1);
  for (el = 60; el >= -3; el -= 7) { var u = clamp((h / 2 - k * Math.tan(el * PI / 180 - pitch) - y0) / (y1 - y0), 0, 1); gr.addColorStop(u, css(mix3(HOR, ZEN, smooth((Math.sin(el * PI / 180) + 0.04) / 0.84)))); }
  c.fillStyle = gr; c.fillRect(0, 0, w, h);
  /* a few long bars of cloud, low, lit from beneath */
  var CL = [[-14, 9, 16, 1.7], [9, 12.5, 22, 2.2], [31, 8, 15, 1.5], [-2, 21, 18, 2.6], [22, 27, 14, 2.2], [-22, 30, 13, 2], [8, 37, 20, 3], [44, 17, 12, 1.6], [-36, 15, 12, 1.6]];
  for (var i = 0; i < CL.length; i++) { var q = CL[i], cx = w / 2 + k * Math.tan((q[0] * PI / 180 - yaw)), cy = h / 2 - k * Math.tan(q[1] * PI / 180 - pitch), rx = k * q[2] * PI / 180, ry = k * q[3] * PI / 180;
    if (Math.abs(q[0] * PI / 180 - yaw) > 1.2) continue;
    c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 2 * PI); c.fillStyle = css(mix3(CLOUD, C.cream, 0.4), 0.5); c.fill();
    c.beginPath(); c.ellipse(cx + rx * 0.12, cy + ry * 0.55, rx * 0.8, ry * 0.5, 0, 0, 2 * PI); c.fillStyle = css(mix3(C.rose, HOR, 0.4), 0.42); c.fill(); }
}
function plate3(c, w, h) {
  var k = h / 2 / Math.tan(FOV / 2), u = Math.min(w, h) / 100, R = rng(31), i;
  skyPaint(c, w, h, k * 0.6, 0.55, 0.2);
  /* banks of cloud, the nearer the paler, with the gold on their upper right */
  var CB = [[0.16, 0.86, 0.5, 0.2, mix3(C.rose, HOR, 0.5)], [0.7, 0.93, 0.56, 0.22, mix3(CLOUD, C.rose, 0.25)], [0.3, 1.0, 0.6, 0.2, mix3(C.cream, CLOUD, 0.3)], [0.9, 0.52, 0.2, 0.07, mix3(CLOUD, C.rose, 0.3)], [0.1, 0.4, 0.22, 0.07, mix3(CLOUD, C.rose, 0.4)]];
  for (i = 0; i < CB.length; i++) { var q = CB[i], b = blob(q[0] * w, 0, q[2] * w, q[3] * h, R, 8, 0.5), j, n = b.length - 2, Y = function (v) { return q[1] * h - v; };
    c.beginPath(); for (j = 1; j <= n / 2 + 1; j++) c[j > 1 ? 'lineTo' : 'moveTo'](b[j][0], Y(b[j][1])); c.closePath(); c.fillStyle = css(q[4], 0.96); c.fill();
    c.beginPath(); for (j = 1 + Math.round(n * 0.03); j < n * 0.42; j++) c[j > 1 + Math.round(n * 0.03) ? 'lineTo' : 'moveTo'](b[j][0], Y(b[j][1])); c.strokeStyle = css(C.gold, 0.8); c.lineWidth = Math.max(1, u * 0.3); c.stroke(); }
  cageAt(c, w * 0.74, h * 0.2, u * 5.2);
  /* the way up, a dotted line the eye can follow, and the two of them on it */
  c.setLineDash([u * 0.5, u * 1.6]); c.strokeStyle = css(C.gold, 0.7); c.lineWidth = Math.max(1, u * 0.3); c.beginPath(); c.moveTo(w * 0.1, h * 0.84); c.bezierCurveTo(w * 0.34, h * 0.8, w * 0.44, h * 0.42, w * 0.7, h * 0.28); c.stroke(); c.setLineDash([]);
  birdFly(c, w * 0.5 - u * 2, h * 0.47, u * 2.4, 0, 0.62, 1); birdFly(c, w * 0.5 - u * 16, h * 0.62, u * 2.4, 1, 0.5, -0.8);
}
function plate(c, w, h, i, o) {
  o = o || {}; i = clamp(i | 0, 0, 3); c.save(); c.globalAlpha = 1; c.lineJoin = 'round';
  if (i === 3) { plate3(c, w, h); c.restore(); return; }
  var S = scene(), T = [0, 3400, 20000][i], cam = camera(T), pos = sub(cam.pos, O), f = nrm(sub(cam.at, cam.pos)), r = nrm(cross(f, [0, 1, 0])), up = cross(r, f), k = h / 2 / Math.tan(FOV / 2);
  var pitch = Math.asin(f[1]), yaw = Math.atan2(f[2], f[0]), j, n, it, list = [], lw = Math.max(1, h / 420);
  function V(p) { var d = sub(p, pos); return [dot(d, r), dot(d, up), dot(d, f)]; }
  function P2(pts) {   // to the picture, cut at the eye
    var v = pts.map(V), out = [], a, b, t; n = v.length;
    for (j = 0; j < n; j++) { a = v[j]; b = v[(j + 1) % n]; if (a[2] >= 1) out.push(a); if ((a[2] >= 1) !== (b[2] >= 1)) { t = (1 - a[2]) / (b[2] - a[2]); out.push([mix(a[0], b[0], t), mix(a[1], b[1], t), 1]); } }
    return out.map(function (q) { return [w / 2 + q[0] / q[2] * k, h / 2 - q[1] / q[2] * k]; });
  }
  function fill(pts, col, a, st) { var q = P2(pts); if (q.length < 3) return; c.beginPath(); for (j = 0; j < q.length; j++) c[j ? 'lineTo' : 'moveTo'](q[j][0], q[j][1]); c.closePath(); c.fillStyle = css(col, a); c.fill(); if (st) { c.strokeStyle = css(C.ink, 0.8); c.lineWidth = lw * 0.8; c.stroke(); } }
  function X(x, out) { return out.map(function (q) { return [x, q[1], q[0]]; }); }
  function add(kx, fn) { list.push({ k: kx, fn: fn }); }
  function px(p) { var q = V(p); return [w / 2 + q[0] / q[2] * k, h / 2 - q[1] / q[2] * k, k / q[2]]; }
  /* sky, and the cage where it hangs */
  skyPaint(c, w, h, k, pitch, yaw);
  var cg = px(CAGE); if (cg[2] > 0) cageAt(c, cg[0], cg[1] - 12 * cg[2], Math.max(3.5, 11 * cg[2]));
  /* the lawn, paler with distance, then all that lies on it */
  var yh = h / 2 + k * Math.tan(pitch);
  if (yh < h) { var gr = c.createLinearGradient(0, yh, 0, Math.max(h, yh + 1)); for (j = 0; j <= 8; j++) { var u = j / 8, ang = Math.atan((u * (Math.max(h, yh + 1) - yh)) / k) , dd = pos[1] / Math.max(0.02, Math.tan(ang)); gr.addColorStop(u, css(lawnCol(pos[0] + dd))); }
    c.fillStyle = gr; c.fillRect(0, yh - 1, w, h - yh + 2); }
  var gp = S.polys.filter(function (q) { return q.g === 'ground'; });
  gp.filter(function (q) { return q.path; }).concat(gp.filter(function (q) { return !q.path; })).forEach(function (q) { fill(q.p, q.c, q.a); });
  /* the standing things, far to near */
  S.polys.forEach(function (q) { if (q.g !== 'flat') return; var kx = q.board ? 174.5 + q.p[0][1] : q.p[0][0]; add(kx, function () { fill(q.p, q.c, 1); }); });
  S.lines.forEach(function (L) { add(L.p[0][0] - 0.4, function () { var q = L.p.map(px); c.beginPath(); for (j = 0; j < q.length; j++) c[j ? 'lineTo' : 'moveTo'](q[j][0], q[j][1]); c.strokeStyle = css(C.gold, 0.35 + 0.6 * clamp(L.p[1][4], 0, 1)); c.lineWidth = lw * 1.3; c.stroke(); }); });
  var bark = mix3(C.ink, C.rose, 0.16), stone = mix3(C.cream, C.rose, 0.2);
  function strip(path, rad) { var a = [], b = []; for (j = 0; j < path.length; j++) { var q = path[j], q2 = path[Math.min(path.length - 1, j + 1)], q1 = path[Math.max(0, j - 1)], dz = q2[2] - q1[2], dy = q2[1] - q1[1], l = Math.hypot(dz, dy) || 1, rr = rad(j / (path.length - 1), q); a.push([q[0], q[1] + dz / l * rr, q[2] - dy / l * rr]); b.push([q[0], q[1] - dz / l * rr, q[2] + dy / l * rr]); } return a.concat(b.reverse()); }
  add(0.2, function () { fill(strip(S.trunk.path, function (u, q) { return S.trunk.r(q[1] / 150); }), bark, 1, 1); });
  S.limbs.forEach(function (lb) { add(0.1, function () { fill(strip(lb.path, function (u) { return mix(lb.r[0], lb.r[1], u); }), bark, 1, 1); }); });
  add(0, function () { fill(strip(S.bough.path, function (u, q) { return Math.max(S.bough.rz(q[2]), 0.6 / (px(q)[2] || 1)); }), bark, 1, i === 2); });
  function turned(prof, at, sx, sy) { var a = [], b = []; for (j = 0; j < prof.length; j++) { a.push([at[2] + prof[j][0] * sx, at[1] + prof[j][1] * sy]); b.push([at[2] - prof[j][0] * sx, at[1] + prof[j][1] * sy]); } return X(at[0], a.concat(b.reverse())); }
  add(175.2, function () { fill(turned(PROF_TABLE, TABLE, 1, 1), mix3(stone, C.rose, 0.35), 1, 1); });
  add(175.1, function () { fill(arc(0, 0, 15, 0, 360, 28).map(function (q) { return [TABLE[0] + q[0], TOP, TABLE[2] + q[1]]; }), mix3(stone, C.cream, 0.25), 1, 1); });
  S.men.forEach(function (mn) { add(mn.at[0], function () { fill(turned(profOf(mn.t), mn.at, mn.h, mn.h), mn.side ? C.cream : mix3(C.ink, C.vir, 0.15), 1, 1); }); });
  var pw = lerp3(PAWN_FROM, PAWN_TO, clamp(+o.pawn || 0, 0, 1)); add(pw[0], function () { fill(turned(PROF_PAWN, pw, HIGH.P, HIGH.P), mix3(C.ink, C.vir, 0.15), 1, 1); });
  add(CLOCK[0], function () { var z = CLOCK[2], x = CLOCK[0] - 1.1; fill(X(x, [[z - 2.5, TOP], [z + 2.5, TOP], [z + 2.5, TOP + 3], [z - 2.5, TOP + 3]]), mix3(C.ink, C.rust, 0.25), 1, 1);
    for (var s = -1; s <= 1; s += 2) { fill(X(x - 0.1, arc(z + s * 1.22, TOP + 1.65, 0.98, 0, 360, 14)), mix3(C.gold, C.cream, 0.3), 1); fill(X(CLOCK[0], [[z + s * 1.2 - 0.45, TOP + 3], [z + s * 1.2 + 0.45, TOP + 3], [z + s * 1.2 + 0.3, TOP + 3.7], [z + s * 1.2 - 0.3, TOP + 3.7]]), C.ink, 1); } });
  var am = arm(o.t === undefined ? (i === 1 ? 13000 : 0) : o.t);
  add(SHOULDER[0], function () { for (var ab = armBones(am), s = 0; s < 7; s++) { var m = boneM(ab[s][0], ab[s][1], ab[s][2], MA), q = LIMB.map(function (e) { return [m[0] * e[0] + m[4] * e[1] + m[12] - O[0], m[1] * e[0] + m[5] * e[1] + m[13] - O[1], m[2] * e[0] + m[6] * e[1] + m[14] - O[2]]; }); fill(q, C.ink, 1); } });
  for (j = 0; j < 2; j++) (function (sd) { add(-0.2 - sd * 0.01, function () { var q = px(sub(SPOTS.perch[sd], O)); birdOn(c, q[0] + (sd ? -0.42 : 0.42) * q[2], q[1], q[2], sd, o.who === sd);   /* a little further apart than the perches, so that no bill touches a face */ }); })(j);
  var Q = rng(99), LC = [mix3(C.gold, C.cream, 0.15), mix3(C.gold, C.rust, 0.3), C.rust, mix3(C.gold, C.sage, 0.3)];
  for (j = 0; j < 16; j++) (function (lx, ly, lz, la, lc) { add(lx, function () { fill(X(lx, leaf(lz, ly, 1.3, la, 1.1)), lc, 1); }); })(24 + Q() * 96, 22 + Q() * 70, -70 + Q() * 150, Q() * 6.3, LC[j % 4]);
  list.sort(function (a, b) { return b.k - a.k; }); for (var li = 0; li < list.length; li++) list[li].fn();
  c.restore();
}

/* ===================================================== BBPark ===================================================== */
var BBPark = { part: part, O: O.slice(), SPOTS: SPOTS, CUES: CUES, camera: camera, humans: humans, hand: hand, arm: arm, scene: scene, COLOURS: C, SKY: { horizon: HOR, zenith: ZEN },
  STATIONS: { A: W(STA), B: W(STB) },
  plate: plate, PLATES: 4, PLATE_ALT: [
    'A pale evening sky. High up, very small, a gold birdcage. Tree tops along the bottom.',
    'A park in low light. A great tree on the left with two small birds on a twig. On the right two people sit at a chess table with a clock. One reaches a hand over the board.',
    'Close on the twig. A Robin and a Blue Tit side by side, looking down at the chess players far below.',
    'Two small birds climbing through cloud toward a gold cage.'],
  dbg: function () { return part.dbg(); } };
root.BBPark = BBPark;
if (typeof module !== 'undefined' && module.exports) module.exports = BBPark;
if (root.BBScene && typeof root.BBScene.register === 'function') root.BBScene.register(part);
})();
