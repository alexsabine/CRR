/* Two Birds, One Board: birds.js (engineer C)
   The Robin (side 0) and the Blue Tit (side 1): geometry, plumage, rig and behaviour. Defines window.BBBirds.
   It registers one part, 'birds', with BBScene. It never touches gl. It reads BBCore.K and nothing else of the model.
   Everything a bird does that looks like a thought is a picture of a number in state or aux (specification 5.6).

   BBBirds.part                                the registered part
   BBBirds.build(side, tier) -> { body, feathers, hard, eye, lid, triangles, rig }   pure; plain MeshSpecs
   BBBirds.pose(side, state, aux, nowMs, mem) -> Pose                                 pure, given mem
   BBBirds.skin(side, pose) -> { joints: Float32Array(144), M, points }                pure
   BBBirds.FIELD_MARKS                         plumage regions and colours, by bird and region id
   Act 2 (engineer F): BBBirds.FLIGHT, BBBirds.wingbeat(side, tMs, o) (pure), BBBirds.buildWings(side, tier), BBBirds.homeX(side, state).
   When frame.aux.act.birds[side] is there the part places the bird from it (addendum 5.5); with none, pose() runs as it always did.
   The open wings are a second drawable with four joints of its own (armL, handL, armR, handR), because the body rig uses all twelve.
   mem is the bird part's small memory. Before a call the part also puts there what a bird may know of the frame:
   mem.env (frame.env), mem.cursor, mem.reduce, mem.paused. All are optional.
   A bird's own frame: +z is forward (the bill), +y up, +x its left. The root is the point between its feet. */
(function () {
'use strict';

var PI = Math.PI, RAD = PI / 180;
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function mix(a, b, t) { return a + (b - a) * t; }
function ss(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function bump(a, b, c, d, x) { return ss(a, b, x) * (1 - ss(c, d, x)); }
function hash(a, b) { var h = (a | 0) ^ Math.imul((b | 0) + 0x9E3779B9, 0x85EBCA6B); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15; return (h >>> 0) / 4294967296; }
function hex(s) { return [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255]; }
function v3(a, b, c) { return [a, b, c]; }
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
function len(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
function nrm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function lerp3(a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; }

/* ---- 4 by 4 matrices, column major, as scene.js has them ---- */
function mI() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
function mMul(a, b) { var r = new Array(16); for (var c = 0; c < 4; c++) for (var k = 0; k < 4; k++) r[c * 4 + k] = a[k] * b[c * 4] + a[4 + k] * b[c * 4 + 1] + a[8 + k] * b[c * 4 + 2] + a[12 + k] * b[c * 4 + 3]; return r; }
function mC() { var m = arguments[0]; for (var i = 1; i < arguments.length; i++) m = mMul(m, arguments[i]); return m; }
function mT(x, y, z) { var m = mI(); m[12] = x; m[13] = y; m[14] = z; return m; }
function mS(x, y, z) { var m = mI(); m[0] = x; m[5] = y; m[10] = z; return m; }
function mRX(a) { var m = mI(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; }   // +a tips +z down
function mRY(a) { var m = mI(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; }   // +z goes to (sin a, 0, cos a)
function mRZ(a) { var m = mI(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; }    // +x goes up
function mP(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; }
function mD(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]; }
function mInv(m) {   // affine
  var a = m[0], b = m[4], c = m[8], d = m[1], e = m[5], f = m[9], g = m[2], h = m[6], k = m[10];
  var A = e * k - f * h, B = f * g - d * k, C = d * h - e * g, det = a * A + b * B + c * C || 1e-12, r = mI();
  r[0] = A / det; r[4] = (c * h - b * k) / det; r[8] = (b * f - c * e) / det;
  r[1] = B / det; r[5] = (a * k - c * g) / det; r[9] = (c * d - a * f) / det;
  r[2] = C / det; r[6] = (b * g - a * h) / det; r[10] = (a * e - b * d) / det;
  r[12] = -(r[0] * m[12] + r[4] * m[13] + r[8] * m[14]); r[13] = -(r[1] * m[12] + r[5] * m[13] + r[9] * m[14]); r[14] = -(r[2] * m[12] + r[6] * m[13] + r[10] * m[14]);
  return r;
}
function headRot(yaw, pitch, roll) { return mC(mRY(yaw), mRX(-pitch), mRZ(roll)); }   // pitch up is positive

/* ===================================================== the two species ===================================================== */
/* Lengths are in board units: one unit stands for 3 cm. Facts checked against the Wikipedia descriptions of both birds
   (European robin: orange breast and face, lined by bluish grey on the sides of neck and chest, upperparts brownish and olive-tinged,
   belly whitish, legs brown, bill and eyes black. Eurasian blue tit: blue crown, dark blue line through the eye that rings the white
   cheeks and chin, white forehead and wing bar, nape, wings and tail blue, back yellowish green, underparts sulphur yellow with a dark
   line down the abdomen, bill black, legs bluish grey). Shapes are from memory of the living birds. */
var FIELD_MARKS = {
  robin: {
    0: { name: 'crown, back, wings', colour: '#6f5f3f' }, 1: { name: 'face and breast', colour: '#d8632a' }, 2: { name: 'breast centre', colour: '#c4521f' },
    3: { name: 'grey border', colour: '#8f9ba6' }, 4: { name: 'belly', colour: '#efe7d6' }, 5: { name: 'flanks', colour: '#cdb894' },
    6: { name: 'wing bar', colour: '#b89a62' }, 7: { name: 'bill', colour: '#1e1a18' }, 8: { name: 'legs', colour: '#6a4c3a' },
    9: { name: 'eye', colour: '#0f0c0b' }, 10: { name: 'flight feathers', colour: '#64563a' }, 11: { name: 'rump', colour: '#7a6a47' }
  },
  tit: {
    0: { name: 'crown', colour: '#3577cf' }, 1: { name: 'forehead band, cheeks, chin', colour: '#f5f3ec' }, 2: { name: 'eye line, collar, small bib', colour: '#1c2a4d' },
    3: { name: 'nape', colour: '#2f5fa8' }, 4: { name: 'back', colour: '#8c9a4c' }, 5: { name: 'wings and tail', colour: '#3f6fb3' },
    6: { name: 'wing bar', colour: '#f2f0e8' }, 7: { name: 'underparts', colour: '#e7cf47' }, 8: { name: 'belly line', colour: '#2a3445' },
    9: { name: 'bill', colour: '#262b33' }, 10: { name: 'legs', colour: '#62758a' }, 11: { name: 'eye', colour: '#17110d' }, 12: { name: 'flight feathers', colour: '#3a5488' }
  }
};
var KEYS = ['robin', 'tit'];
function fm(side, id) { return hex(FIELD_MARKS[KEYS[side]][id].colour); }

var SP = [
  { key: 'robin', stance: 50 * RAD, H: 1.27, zc: -0.05, neckMax: 0.42, hold: 520, snap: 85, breath: 1.7, hopMax: 0.13,
    st: [[-1.02, 0.06, 0.02, 0.02, 0.02], [-0.95, 0.06, 0.20, 0.15, 0.15], [-0.80, 0.05, 0.36, 0.27, 0.29], [-0.55, 0.03, 0.52, 0.42, 0.47], [-0.25, 0, 0.66, 0.56, 0.64],
      [0.05, 0, 0.72, 0.62, 0.71], [0.35, 0.02, 0.70, 0.63, 0.71], [0.60, 0.08, 0.62, 0.62, 0.63], [0.80, 0.16, 0.50, 0.56, 0.50], [0.95, 0.26, 0.36, 0.42, 0.34], [1.05, 0.34, 0.2, 0.24, 0.18], [1.10, 0.38, 0.02, 0.02, 0.02]],
    anchor: [0, 0.47, 0.84], head: [0.47, 0.45, 0.49], neck0: 0.45, eye: { az: 68 * RAD, el: 9 * RAD, r: 0.094, out: 0.9 }, view: 62 * RAD,
    bill: { len: 0.34, w: 0.055, hu: 0.062, hl: 0.045, y: -0.065, droop: 0.035 },
    hip: [0.25, -0.40, -0.12], heel: [0.25, 0.42, -0.17], footX: 0.25, legR: 0.027, toe: 0.3, trouser: 0.1,
    tail: { root: [0, 0.07, -0.84], len: 1.42, w: 0.24, n: [5, 8, 10], cock: 20 * RAD, fan: 0.24 },
    wing: { sh: [0.5, 0.22, 0.42], droop: 0.1, tip: -1.42 },
    cells: { nAround: 44, len: 0.105, head: 0.06 }, edge: '#93805a', lid: '#8f867a' },
  { key: 'tit', stance: 34 * RAD, H: 0.9, zc: 0, neckMax: 0.4, hold: 260, snap: 65, breath: 2.3, hopMax: 0.3,
    st: [[-0.86, 0.05, 0.02, 0.02, 0.02], [-0.80, 0.05, 0.17, 0.13, 0.13], [-0.66, 0.04, 0.31, 0.24, 0.26], [-0.44, 0.02, 0.44, 0.36, 0.41], [-0.18, 0, 0.53, 0.45, 0.52],
      [0.08, 0, 0.56, 0.49, 0.56], [0.32, 0.02, 0.53, 0.50, 0.55], [0.52, 0.07, 0.42, 0.43, 0.47], [0.68, 0.15, 0.29, 0.30, 0.34], [0.80, 0.22, 0.19, 0.20, 0.22], [0.88, 0.29, 0.10, 0.12, 0.11], [0.92, 0.32, 0.02, 0.02, 0.02]],
    anchor: [0, 0.47, 0.74], head: [0.405, 0.39, 0.42], neck0: 0.4, eye: { az: 80 * RAD, el: 9 * RAD, r: 0.058, out: 0.93 }, view: 60 * RAD,   /* eyes on the sides of the head and a fine short awl of a bill: a tit, not a toy (anatomy from memory) */
    bill: { len: 0.25, w: 0.046, hu: 0.05, hl: 0.038, y: -0.05, droop: 0.018 },
    hip: [0.21, -0.34, -0.1], heel: [0.21, 0.3, -0.13], footX: 0.2, legR: 0.029, toe: 0.27, trouser: 0.085,
    tail: { root: [0, 0.06, -0.70], len: 1.25, w: 0.2, n: [5, 8, 10], cock: 8 * RAD, fan: 0.2 },
    wing: { sh: [0.41, 0.2, 0.36], droop: 0.04, tip: -1.14 },
    cells: { nAround: 40, len: 0.09, head: 0.05 }, edge: '#6f9ad8', lid: '#aeb2b8' }
];
var LOD = [{ rings: 10, segs: 13, hr: 11, hs: 18, quill: 2, toe: 3, tube: 4, bill: 6, eye: 10 },
           { rings: 22, segs: 32, hr: 22, hs: 34, quill: 3, toe: 5, tube: 6, bill: 10, eye: 16 },
           { rings: 34, segs: 52, hr: 34, hs: 60, quill: 4, toe: 6, tube: 8, bill: 14, eye: 22 }];
var J = { body: 0, neck: 1, head: 2, tail: 3, crest: 4, bill: 5, wingL: 6, wingR: 7, footL: 8, footR: 9, flatL: 10, flatR: 11 };
var PERCH_R = 0.2;

/* a station of the body at z, by smooth interpolation of the table: [yc, w, ht, hb] */
function station(sp, z) {
  var s = sp.st, n = s.length, i = 0; if (z <= s[0][0]) return s[0].slice(1); if (z >= s[n - 1][0]) return s[n - 1].slice(1);
  while (i < n - 2 && s[i + 1][0] < z) i++;
  var a = s[Math.max(0, i - 1)], b = s[i], c = s[i + 1], d = s[Math.min(n - 1, i + 2)], t = (z - b[0]) / (c[0] - b[0]), o = [];
  for (var k = 1; k < 5; k++) { var m0 = (c[k] - a[k]) / (c[0] - a[0] || 1) * (c[0] - b[0]), m1 = (d[k] - b[k]) / (d[0] - b[0] || 1) * (c[0] - b[0]), t2 = t * t, t3 = t2 * t;
    o.push(Math.max(0.012, (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m1)); }
  o[0] = (function () { var m0 = (c[1] - a[1]) / (c[0] - a[0] || 1) * (c[0] - b[0]), m1 = (d[1] - b[1]) / (d[0] - b[0] || 1) * (c[0] - b[0]), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[1] + (t3 - t2) * m1; })();
  return o;
}
/* half width of the body at station z and height y (body frame) */
function bodyX(sp, z, y) { var s = station(sp, clamp(z, sp.st[0][0], sp.st[sp.st.length - 1][0])), dy = y - s[0], h = dy >= 0 ? s[2] : s[3], q = 1 - (dy / h) * (dy / h); return s[1] * Math.sqrt(Math.max(0.04, q)); }
/* the patch of the body that lies under the folded wing: painted the wing's colour, so no gap between quills shows the flank */
function wingLines(sp, side) { var sc = side === 0 ? 1 : 0.84, W = sp.wing, zr = sp.st[0][0];
  return { A1: [W.sh[2], W.sh[1] + 0.2 * sc], A2: [W.sh[2] - 0.12 * sc, W.sh[1] - 0.36 * sc], T1: [zr + 0.42 * sc, 0.30 * sc - W.droop], T2: [zr - 0.32 * sc, 0.06 * sc - W.droop], sc: sc }; }
function wingZone(sp, side, z, y) { var w = wingLines(sp, side), t = clamp((w.A1[0] - z) / (w.A1[0] - w.T2[0]), 0, 1), hi = mix(w.A1[1], w.T1[1], clamp((w.A1[0] - z) / (w.A1[0] - w.T1[0]), 0, 1)), lo = mix(w.A2[1], w.T2[1], t);
  return ss(lo + 0.02, lo + 0.1, y) * ss(hi - 0.02, hi - 0.1, y) * ss(w.A1[0] + 0.12 * w.sc, w.A1[0] - 0.05, z) * ss(sp.st[0][0], sp.st[0][0] + 0.12, z); }
function bindBody(sp) { return mC(mT(0, sp.H, sp.zc), mRX(-sp.stance)); }

/* ---- plumage: colour of a point of the body (z along, tv = angle from the belly line, 0..PI) and of the head (unit direction d) ---- */
function blend(list) {   // [[rgb, weight], ...] -> { c, id of the heaviest }
  var c = [0, 0, 0], w = 0, best = 0, bi = 0, i;
  for (i = 0; i < list.length; i++) { var x = Math.max(0, list[i][1]); c[0] += list[i][0][0] * x; c[1] += list[i][0][1] * x; c[2] += list[i][0][2] * x; w += x; if (x > best) { best = x; bi = list[i][2]; } }
  return { c: [c[0] / w, c[1] / w, c[2] / w], id: bi };
}
function layer(base, id, list) {   // paint regions over a base, later ones on top; each [id, cover 0..1]
  var c = base.c.slice(), top = base.id, i;
  for (i = 0; i < list.length; i++) { var k = clamp(list[i][1], 0, 1), col = list[i][2]; c = lerp3(c, col, k); if (k > 0.5) top = list[i][0]; }
  return { c: c, id: top };
}
function robinBody(z, tv, n) {
  var F = function (i) { return fm(0, i); }, deg = tv / RAD;
  var zo = -0.22 + 1.05 * Math.pow(clamp(deg / 118, 0, 1), 2.3) + n * 0.03;         // the bib's lower edge: furthest back on the belly line
  var top = 96 + 26 * ss(0.3, 0.95, z);                                              // the bib's upper edge on the side, rising to the neck
  var bib = Math.min(ss(-0.05, 0.06, z - zo), ss(5, -5, deg - top + n * 4));
  var grey = ss(12, 4, Math.abs(deg - top - 9)) * ss(-0.1, 0.25, z - zo) * 0.9;
  var dorsal = ss(96, 116, deg + n * 6), belly = ss(70, 40, deg), rump = ss(-0.35, -0.8, z) * dorsal;
  var base = { c: lerp3(lerp3(F(5), F(4), belly), F(0), dorsal), id: dorsal > 0.5 ? 0 : belly > 0.5 ? 4 : 5 };
  return layer(base, base.id, [[11, rump * 0.6, F(11)], [3, grey, F(3)], [1, bib, F(1)], [2, bib * ss(50, 0, deg) * ss(0.1, 0.5, z) * 0.75, F(2)]]);
}
function robinHead(d, n) {
  var F = function (i) { return fm(0, i); }, ax = nrm([0, -0.34, 0.94]), c = d[0] * ax[0] * 0 + d[1] * ax[1] + d[2] * ax[2];
  var ang = Math.acos(clamp(c, -1, 1)) / RAD, lim = 93 + n * 4, topLim = 0.52 - 0.14 * ss(0.55, 1, d[2]) + n * 0.04;
  var face = Math.min(ss(4, -4, ang - lim), ss(0.05, -0.05, d[1] - topLim));
  var edge = Math.min(Math.abs(ang - lim - 8) / 9, Math.max(0, d[1] - topLim - 0.02) / 0.13 + (ang > lim ? 1 : 0) * 0);
  var grey = Math.max(ss(10, 3, Math.abs(ang - lim - 8)) * ss(0.2, 0, d[1] - topLim), ss(0.16, 0.05, Math.abs(d[1] - topLim - 0.09)) * ss(lim + 6, lim - 10, ang)) * (0.55 + 0.4 * ss(0.3, -0.5, d[2]));
  var base = { c: F(0), id: 0 };
  return layer(base, 0, [[3, grey * (edge >= 0 ? 1 : 1), F(3)], [1, face, F(1)], [2, face * ss(-0.2, -0.75, d[1]) * 0.6, F(2)]]);
}
function titBody(z, tv, n) {
  var F = function (i) { return fm(1, i); }, deg = tv / RAD;
  var dorsal = ss(88, 106, deg + n * 6), wingZone = ss(60, 84, deg) * ss(0.52, 0.36, z);
  var base = { c: lerp3(F(7), F(4), dorsal), id: dorsal > 0.5 ? 4 : 7 };
  var collar = ss(0.63, 0.70, z), napeBlue = ss(0.50, 0.58, z) * ss(120, 140, deg);
  var line = ss(7.5, 3.5, deg + n * 3) * ss(-0.36, -0.2, z) * ss(0.52, 0.34, z) * 0.92;
  var vent = ss(-0.3, -0.7, z) * (1 - dorsal) * 0.55;
  return layer(base, base.id, [[1, vent, lerp3(F(7), F(1), 0.6)], [5, wingZone * (1 - dorsal) * 0.0, F(5)], [8, line, F(8)], [3, napeBlue, F(3)], [2, collar, F(2)]]);
}
/* the Blue Tit's eye line, in the head's own angles (degrees): its middle and its half width at an azimuth. The eye sits inside it. */
var TIT_LINE = { e0: function (az) { return 7.5 - 5 * ss(84, 140, az); }, half: function (az) { return 4.4 + 3.2 * bump(58, 76, 86, 104, az) + 4.5 * ss(78, 125, az); } };
function titHead(d, n) {
  var F = function (i) { return fm(1, i); }, az = Math.atan2(Math.abs(d[0]), d[2]) / RAD, el = Math.asin(clamp(d[1], -1, 1)) / RAD;
  var cax = nrm([0, 0.9, -0.12]), cang = Math.acos(clamp(d[1] * cax[1] + d[2] * cax[2], -1, 1)) / RAD;
  var crown = ss(3, -3, cang - 47 + n * 3);
  var e0 = TIT_LINE.e0(az), half = TIT_LINE.half(az);                      // the eye line: thin at the lores, broader behind the eye
  var stripe = ss(half + 2.5, half - 1.5, Math.abs(el - e0)) * ss(6, 16, az);
  var napeDark = ss(118, 134, az) * ss(34, 22, el);                                           // behind the cheek the collar climbs to meet the line
  var under = ss(-44, -54, el + 6 * ss(60, 130, az));                                         // the collar under the cheeks
  var bib = ss(-30, -40, el) * ss(50, 34, az);                                                // the small bib under the bill
  var napeSpot = ss(160, 172, az) * ss(8, 4, Math.abs(el - 36)) * 0.8;
  var base = { c: F(1), id: 1 };
  return layer(base, 1, [[2, Math.max(stripe, napeDark, under, bib), F(2)], [3, napeDark * ss(8, 20, el) * 0.8, F(3)], [0, crown, F(0)], [1, napeSpot, F(1)]]);
}

/* ===================================================== geometry ===================================================== */
function Builder() { this.pos = []; this.nrm = []; this.uv = []; this.col = []; this.aux = []; this.jn = []; this.wt = []; this.idx = []; }
Builder.prototype.v = function (p, n, uv, col, aux, j, w) {
  var i = this.pos.length / 3; this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.uv.push(uv[0], uv[1]);
  this.col.push(Math.round(clamp(col[0], 0, 1) * 255), Math.round(clamp(col[1], 0, 1) * 255), Math.round(clamp(col[2], 0, 1) * 255), 255);
  this.aux.push(aux[0], aux[1], aux[2], aux[3]);
  var jj = [0, 0, 0, 0], ww = [0, 0, 0, 0], s = 0, k; for (k = 0; k < j.length && k < 4; k++) { jj[k] = j[k]; ww[k] = w[k]; s += w[k]; }
  for (k = 0; k < 4; k++) { this.jn.push(jj[k]); this.wt.push(ww[k] / (s || 1)); }
  return i;
};
Builder.prototype.tri = function (a, b, c) { this.idx.push(a, b, c); };
Builder.prototype.smooth = function (from) {   // normals from the faces; points that share a place share a normal
  var p = this.pos, n = this.nrm, i, k, f0 = from || 0, map = {}, acc = [];
  for (i = f0 * 3; i < n.length; i++) n[i] = 0;
  for (i = 0; i < this.idx.length; i += 3) { var a = this.idx[i], b = this.idx[i + 1], c = this.idx[i + 2]; if (a < f0) continue;
    var ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, q = [a, b, c];
    for (k = 0; k < 3; k++) { n[q[k] * 3] += nx; n[q[k] * 3 + 1] += ny; n[q[k] * 3 + 2] += nz; } }
  for (i = f0; i < p.length / 3; i++) { var key = Math.round(p[i * 3] * 2000) + ',' + Math.round(p[i * 3 + 1] * 2000) + ',' + Math.round(p[i * 3 + 2] * 2000), e = map[key] || (map[key] = [0, 0, 0]); e[0] += n[i * 3]; e[1] += n[i * 3 + 1]; e[2] += n[i * 3 + 2]; acc.push(e); }
  for (i = f0; i < p.length / 3; i++) { var v = acc[i - f0], l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; n[i * 3] = v[0] / l; n[i * 3 + 1] = v[1] / l; n[i * 3 + 2] = v[2] / l; }
};
Builder.prototype.spec = function () {
  var n = this.pos.length / 3;
  return { pos: new Float32Array(this.pos), nrm: new Float32Array(this.nrm), uv: new Float32Array(this.uv), col: new Uint8Array(this.col), aux: new Float32Array(this.aux),
    joints: new Uint8Array(this.jn), weights: new Float32Array(this.wt), idx: n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx) };
};
/* a tube along a path of points, each [x, y, z, radius]; every ring gets the joints and weights fn(i) gives */
function tubeInto(B, path, sides, col, id, jw, cap) {
  var n = path.length, f0 = B.pos.length / 3, i, j, prev = null;
  for (i = 0; i < n; i++) {
    var t = nrm(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)])), up = prev || (Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
    var a = nrm([up[1] * t[2] - up[2] * t[1], up[2] * t[0] - up[0] * t[2], up[0] * t[1] - up[1] * t[0]]), b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]]; prev = b;
    var q = jw(i), cc = typeof col === 'function' ? col(i) : col;
    for (j = 0; j <= sides; j++) { var th = j / sides * 2 * PI, c = Math.cos(th), s = Math.sin(th), d = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s];
      B.v([path[i][0] + d[0] * path[i][3], path[i][1] + d[1] * path[i][3], path[i][2] + d[2] * path[i][3]], d, [j / sides, i / (n - 1)], cc, [id, 0, 0, 0], q[0], q[1]); }
  }
  for (i = 0; i < n - 1; i++) for (j = 0; j < sides; j++) { var p = f0 + i * (sides + 1) + j, r = p + sides + 1; B.tri(p, p + 1, r); B.tri(p + 1, r + 1, r); }
  if (cap) { var e = f0 + (n - 1) * (sides + 1), qq = jw(n - 1), ce = B.v([path[n - 1][0], path[n - 1][1], path[n - 1][2]], nrm(sub(path[n - 1], path[n - 2])), [0.5, 1], typeof col === 'function' ? col(n - 1) : col, [id, 0, 0, 0], qq[0], qq[1]); for (j = 0; j < sides; j++) B.tri(e + j, e + j + 1, ce); }
}

function build(side, tier) {
  var sp = SP[side], L = LOD[clamp(tier | 0, 0, 2)], Bb = bindBody(sp), hc = mP(Bb, sp.anchor), Bh = mT(hc[0], hc[1], hc[2]);
  var body = new Builder(), i, j, k;
  var zs0 = sp.st[0][0], zs1 = sp.st[sp.st.length - 1][0], cells = sp.cells;
  /* ---- the body: rings along the spine ---- */
  var angs = []; for (j = 0; j <= L.segs; j++) angs.push(j / L.segs * 2 * PI);
  if (side === 1 && tier > 0) { angs.push(PI - 0.085, PI + 0.085, PI - 0.03, PI + 0.03); angs.sort(function (a, b) { return a - b; }); }
  var na = angs.length, f0 = 0, along = 0, pz = zs0;
  for (i = 0; i <= L.rings; i++) {
    var u = i / L.rings, z = mix(zs0, zs1, 0.5 - 0.5 * Math.cos(u * PI) * (0.6 + 0.4 * Math.abs(Math.cos(u * PI)))), s = station(sp, z); along += Math.abs(z - pz) * 1.25; pz = z;
    var wn = ss(sp.neck0, zs1 - 0.06, z), wt = ss(zs0 + 0.25, zs0, z) * 0.0;
    for (j = 0; j < na; j++) { var th = angs[j], cx = Math.sin(th), cy = Math.cos(th), p = [s[1] * cx, s[0] + (cy >= 0 ? s[2] : s[3]) * cy, z];
      var tv = PI - Math.abs(PI - th), nz = hash(i * 131 + 7, Math.round(th * 40)) - 0.5;
      var pc = side === 0 ? robinBody(z, PI - tv, nz) : titBody(z, PI - tv, nz);
      var wz = wingZone(sp, side, z, p[1]); if (wz > 0) { pc.c = lerp3(pc.c, fm(side, side === 0 ? 10 : 5), wz); if (wz > 0.5) pc.id = side === 0 ? 10 : 5; }
      body.v(mP(Bb, p), [0, 1, 0], [th / (2 * PI), u], pc.c, [pc.id, 0, (zs1 - z) * 1.25 / (cells.len * 10) * 0 + (2.6 - along) / (cells.len * 10), th / (2 * PI) * cells.nAround / 22], wn > 0.001 ? [J.body, J.neck] : [J.body], wn > 0.001 ? [1 - wn, wn] : [1]); }
  }
  for (i = 0; i < L.rings; i++) for (j = 0; j < na - 1; j++) { var a = f0 + i * na + j, b = a + na; body.tri(a, b, a + 1); body.tri(a + 1, b, b + 1); }
  body.smooth(0);
  /* ---- the head: rings from the nape to the bill ---- */
  var h0 = body.pos.length / 3, hr = sp.head, nh = L.hs;
  for (i = 0; i <= L.hr; i++) {
    var ph = i / L.hr * PI, sz = -Math.cos(ph), rr = Math.sin(ph);
    var front = Math.max(0, sz), rx = hr[0] * rr * (1 - 0.10 * front * front), ry = hr[1] * rr * (1 - 0.16 * front * front), yc = -0.11 * hr[1] * front * front, zz = hr[2] * sz;
    for (j = 0; j <= nh; j++) { var t2 = j / nh * 2 * PI + PI, sx = Math.sin(t2), cy2 = Math.cos(t2);          // the seam is underneath
      var flat = cy2 > 0 ? 1 - 0.06 * cy2 * (1 - front) : 1, hp = [rx * sx, yc + ry * cy2 * flat, zz], dd = nrm([hp[0] / hr[0], hp[1] / hr[1], hp[2] / hr[2]]);
      var hcst = side === 0 ? robinHead(dd, hash(i * 77 + 3, j) - 0.5) : titHead(dd, hash(i * 77 + 3, j) - 0.5);
      var wc = side === 1 ? ss(0.42, 0.9, dd[1] - 0.25 * dd[2]) : 0;
      body.v(mP(Bh, hp), [0, 1, 0], [j / nh, i / L.hr], hcst.c, [hcst.id, 0, (1 - sz) * 0.5 * (hr[2] * 2.3) / (cells.head * 10), j / nh * Math.round(cells.nAround * 0.9) / 22], wc > 0.001 ? [J.head, J.crest] : [J.head], wc > 0.001 ? [1 - wc, wc] : [1]); }
  }
  for (i = 0; i < L.hr; i++) for (j = 0; j < nh; j++) { var a2 = h0 + i * (nh + 1) + j, b2 = a2 + nh + 1; body.tri(a2, b2, a2 + 1); body.tri(a2 + 1, b2, b2 + 1); }
  body.smooth(h0);
  /* feathered thighs, so the legs leave the body through plumage */
  var legCol = fm(side, side === 0 ? 8 : 10), flank = fm(side, side === 0 ? 5 : 7);
  for (k = -1; k <= 1; k += 2) {
    var hipW = mP(Bb, [sp.hip[0] * k, sp.hip[1], sp.hip[2]]), heelW = [sp.heel[0] * k, sp.heel[1], sp.heel[2]], t0 = body.pos.length / 3;
    tubeInto(body, [hipW.concat(sp.trouser * 1.25), lerp3(hipW, heelW, 0.55).concat(sp.trouser), lerp3(hipW, heelW, 0.93).concat(sp.trouser * 0.45)], Math.max(5, L.tube), flank, side === 0 ? 5 : 7,
      function () { return [[J.body], [1]]; });
    for (i = t0; i < body.pos.length / 3; i++) { body.aux[i * 4 + 2] = body.uv[i * 2 + 1] * 0.25; body.aux[i * 4 + 3] = body.uv[i * 2] * 5 / 22; }
  }

  /* ---- quills: the folded wings and the tail ---- */
  var Q = new Builder(), fl = fm(side, side === 0 ? 10 : 12), wingC = fm(side, side === 0 ? 0 : 5), bar = fm(side, 6), W = sp.wing, sc = side === 0 ? 1 : 0.84;
  function quill(pts, width, cols, joint, nrmFn, flip) {   // pts: [[p, across], ...] root to tip in the bind frame
    var m = pts.length, f = Q.pos.length / 3, q;
    for (q = 0; q < m; q++) { var t = q / (m - 1), pp = pts[q][0], ac = pts[q][1], n2 = nrmFn(pp), cc = typeof cols === 'function' ? cols(t) : cols, w2 = width / 2;
      Q.v([pp[0] - ac[0] * w2, pp[1] - ac[1] * w2, pp[2] - ac[2] * w2], n2, [0, t], cc, [0, 0, t, 0], [joint], [1]);
      Q.v([pp[0] + ac[0] * w2, pp[1] + ac[1] * w2, pp[2] + ac[2] * w2], n2, [1, t], cc, [0, 0, t, 1], [joint], [1]); }
    for (q = 0; q < m - 1; q++) { var a3 = f + q * 2; if (flip) { Q.tri(a3, a3 + 2, a3 + 1); Q.tri(a3 + 1, a3 + 2, a3 + 3); } else { Q.tri(a3, a3 + 1, a3 + 2); Q.tri(a3 + 1, a3 + 3, a3 + 2); } }
  }
  function wingFeather(k2, z0, y0, z1, y1, width, lift, cols) {
    var pts = [], q, m = L.quill + 1;
    for (q = 0; q < m; q++) { var t = q / (m - 1), z = mix(z0, z1, t), y = mix(y0, y1, t), zc2 = clamp(z, zs0 + 0.04, zs1), x = bodyX(sp, zc2, y) * (z < zs0 + 0.04 ? Math.max(0.25, 1 - (zs0 + 0.04 - z) * 1.5) : 1) + lift + 0.012 * t;
      var dz = z1 - z0, dy = y1 - y0, dl = Math.sqrt(dz * dz + dy * dy) || 1; pts.push([mP(Bb, [x * k2, y, z]), mD(Bb, [0, -dz / dl, dy / dl])]); }
    quill(pts, width, cols, k2 > 0 ? J.wingL : J.wingR, function () { return nrm(mD(Bb, [k2, 0.25, 0])); }, k2 < 0);
  }
  var nq = tier === 0 ? [3, 3, 2, 4] : [6, 6, 3, 7], zr = zs0, cov = side === 0 ? mul(wingC, 0.95) : wingC;
  /* the folded wing: every feather runs back from the leading edge to a line of tips that slopes down to the tail base */
  var WL = wingLines(sp, side), A1 = WL.A1, A2 = WL.A2, T1 = WL.T1, T2 = WL.T2;
  function row(n, a, b, rootBack, tipA, tipB, width, lift, cols) {
    for (var q = 0; q < n; q++) { var t = n > 1 ? q / (n - 1) : 0.5, tr = mix(a, b, t), tt = mix(tipA, tipB, t);
      wingFeather(k, mix(A1[0], A2[0], tr) - rootBack * sc, mix(A1[1], A2[1], tr), mix(T1[0], T2[0], tt), mix(T1[1], T2[1], tt), width * sc, lift - 0.002 * q, cols); }
  }
  for (k = -1; k <= 1; k += 2) {
    row(nq[0], 0.62, 1.0, 0.5, 0.55, 1.0, 0.2, 0.02, function (t) { return lerp3(fl, mul(fl, 0.8), t); });                                     // primaries: the long tips
    row(nq[1], 0.3, 0.8, 0.34, 0.12, 0.6, 0.22, 0.036, function (t) { return lerp3(side === 0 ? cov : lerp3(fl, wingC, 0.7), fl, t * 0.55); });        // secondaries: the wing panel
    row(nq[2], 0.02, 0.3, 0.22, -0.12, 0.2, 0.27, 0.05, function (t) { return side === 1 ? lerp3(lerp3(wingC, fl, 0.3), bar, ss(0.84, 0.97, t)) : lerp3(cov, fl, 0.35 * t); });   // tertials
    for (i = 0; i < nq[3]; i++) { var t6 = nq[3] > 1 ? i / (nq[3] - 1) : 0, rz = mix(A1[0], A2[0], t6) + 0.02 * sc, ry = mix(A1[1], A2[1], t6);   // greater coverts: their tips are the wing bar
      wingFeather(k, rz, ry, rz - 0.5 * sc, ry + 0.01 * sc - 0.05 * sc * t6, 0.18 * sc, 0.064, function (t) { return lerp3(cov, bar, ss(side === 0 ? 0.8 : 0.66, side === 0 ? 1.0 : 0.84, t) * (side === 0 ? 0.5 : 1)); }); }
    if (tier > 0) for (i = 0; i < 5; i++) { var t7 = i / 4, rz2 = mix(A1[0], A2[0], t7) + 0.24 * sc, ry2 = mix(A1[1] - 0.02, A2[1] + 0.06, t7);   // median coverts over the shoulder
      wingFeather(k, rz2, ry2, rz2 - 0.36 * sc, ry2, 0.18 * sc, 0.076, function () { return cov; }); }
  }
  var T = sp.tail, nt = T.n[tier], tc = side === 0 ? fm(0, 10) : fm(1, 5);
  for (i = 0; i < nt; i++) { var o = nt > 1 ? i / (nt - 1) * 2 - 1 : 0, ord = Math.abs(o), ptsT = [], mt = L.quill + 1;   // outer feathers lowest
    for (j = 0; j < mt; j++) { var tt = j / (mt - 1), lz = -tt * T.len * (1 - 0.06 * ord * (side === 0 ? 1 : -0.6)), lx = o * (0.07 + T.fan * tt), ly = -0.012 * ord * 5 - 0.03 * tt;
      ptsT.push([mP(Bb, [T.root[0] + lx, T.root[1] + ly - 0.05 * ord * tt, T.root[2] + lz]), mD(Bb, nrm([Math.cos(0.75 * o), -Math.sin(0.75 * Math.abs(o)) * (o < 0 ? -1 : 1), 0.0]))]); }
    (function (o2) { quill(ptsT, T.w * 1.25, function (t) { return lerp3(mul(tc, side === 0 ? 1 : 0.95), mul(tc, 0.8), t * (0.5 + 0.5 * Math.abs(o2))); }, J.tail, function () { return nrm(mD(Bb, [o2 * 0.6, 1, 0])); }, false); })(o);
  }

  /* ---- the hard parts: bill, legs, toes ---- */
  var Hd = new Builder(), bl = sp.bill, bc = fm(side, side === 0 ? 7 : 9), gz = sp.head[2] * 0.83, nbr = 5;
  function mandible(upper) {
    var f = Hd.pos.length / 3, r, s2;
    for (r = 0; r <= nbr; r++) { var t = r / nbr, tap = Math.pow(1 - t, upper ? 0.72 : 0.85) + 0.02, len2 = bl.len * (upper ? 1 : 0.9), zz2 = gz - 0.06 + t * (len2 + 0.06);
      var w2 = bl.w * tap, h2 = (upper ? bl.hu : bl.hl) * tap, cy = bl.y - bl.droop * t * t * (upper ? 1 : 0.4);
      for (s2 = 0; s2 <= L.bill; s2++) { var th2 = s2 / L.bill * PI, px = Math.cos(th2) * w2, py = Math.sin(th2) * h2 * (upper ? 1 : -1);
        Hd.v(mP(Bh, [px, cy + py + (upper ? 0.004 : -0.004), zz2]), [0, 1, 0], [s2 / L.bill, t], upper ? bc : lerp3(bc, [0.42, 0.36, 0.33], (1 - t) * (side === 0 ? 0.35 : 0.2)), [side === 0 ? 7 : 9, 0, 0, 0], [upper ? J.head : J.bill], [1]); } }
    for (r = 0; r < nbr; r++) for (s2 = 0; s2 < L.bill; s2++) { var a4 = f + r * (L.bill + 1) + s2, b4 = a4 + L.bill + 1; if (upper) { Hd.tri(a4, a4 + 1, b4); Hd.tri(a4 + 1, b4 + 1, b4); } else { Hd.tri(a4, b4, a4 + 1); Hd.tri(a4 + 1, b4, b4 + 1); } }
    /* the flat face at the gape, so an open bill is not hollow */
    var g0 = Hd.pos.length / 3; for (r = 0; r <= nbr; r++) { var t8 = r / nbr, tap2 = Math.pow(1 - t8, upper ? 0.72 : 0.85) + 0.02, zz3 = gz - 0.06 + t8 * (bl.len * (upper ? 1 : 0.9) + 0.06), cy3 = bl.y - bl.droop * t8 * t8 * (upper ? 1 : 0.4);
      for (s2 = -1; s2 <= 1; s2 += 2) Hd.v(mP(Bh, [s2 * bl.w * tap2, cy3 + (upper ? 0.004 : -0.004), zz3]), [0, upper ? -1 : 1, 0], [0, t8], mul(bc, 0.7), [side === 0 ? 7 : 9, 0.6, 0, 0], [upper ? J.head : J.bill], [1]); }
    for (r = 0; r < nbr; r++) { var a5 = g0 + r * 2; if (upper) { Hd.tri(a5, a5 + 1, a5 + 2); Hd.tri(a5 + 1, a5 + 3, a5 + 2); } else { Hd.tri(a5, a5 + 2, a5 + 1); Hd.tri(a5 + 1, a5 + 2, a5 + 3); } }
  }
  var hf = Hd.pos.length / 3; mandible(true); mandible(false);
  for (k = -1; k <= 1; k += 2) {
    var hipB = mP(Bb, [sp.hip[0] * k, sp.hip[1], sp.hip[2]]), heel = [sp.heel[0] * k, sp.heel[1], sp.heel[2]], fx = sp.footX * k, jf = k > 0 ? J.footL : J.footR, jfl = k > 0 ? J.flatL : J.flatR, lr = sp.legR;
    /* the tarsus runs from a heel that goes with the body to an ankle that stays with the foot. The ankle ring is shared by the two
       sets of toes, one of which is always folded to a point, so it is built at twice its size. */
    tubeInto(Hd, [lerp3(hipB, heel, 0.5).concat(lr * 1.15), heel.concat(lr * 1.25), [fx, 0.05, 0.02, lr * 2.2]], L.tube, legCol, side === 0 ? 8 : 10,
      function (q) { return q < 2 ? [[J.body], [1]] : [[jf, jfl], [0.5, 0.5]]; });
    /* toes: one set curled round the perch, one set flat for the floor */
    var spread = [-0.52, 0, 0.52], cY = -PERCH_R, rr2 = PERCH_R + lr * 0.8;
    for (i = 0; i < 4; i++) { var back = i === 3, pathP = [], pathF = [], nseg = L.toe, sgn = back ? -1 : 1, lenT = sp.toe * (back ? 0.85 : i === 1 ? 1.1 : 0.95), spx = back ? 0 : spread[i];
      for (j = 0; j <= nseg; j++) { var tq = j / nseg, angT = sgn * (0.12 + tq * lenT / rr2 * 0.95), rad = lr * (0.95 - 0.5 * tq) * (j === nseg ? 0.25 : 1), claw = j === nseg ? 0.035 : 0;
        pathP.push([fx + spx * lenT * tq * 0.5, cY + (rr2 + claw * 0.3) * Math.cos(angT), (rr2 - claw) * Math.sin(angT), rad]);
        var dirx = Math.sin(spx * 0.85), dirz = Math.cos(spx * 0.85) * sgn;
        pathF.push([fx + dirx * lenT * tq * sgn, 0.03 + 0.03 * Math.sin(tq * PI) * (1 - tq) - (j === nseg ? 0.02 : 0), 0.02 + dirz * lenT * tq, rad]); }
      (function (jj1, jj2) { tubeInto(Hd, pathP, Math.max(3, L.tube - 2), function (q) { return q === nseg ? mul(legCol, 0.55) : legCol; }, side === 0 ? 8 : 10, function () { return [[jj1], [1]]; }, true);
        tubeInto(Hd, pathF, Math.max(3, L.tube - 2), function (q) { return q === nseg ? mul(legCol, 0.55) : legCol; }, side === 0 ? 8 : 10, function () { return [[jj2], [1]]; }, true); })(jf, jfl);
    }
  }
  Hd.smooth(0);

  /* ---- eye and lid: unit shapes, placed by instance matrices ---- */
  var Ey = new Builder(), es = L.eye, er = Math.max(3, es >> 1);
  for (i = 0; i <= er; i++) for (j = 0; j <= es; j++) { var pe = i / er * PI, te = j / es * 2 * PI, d3 = [Math.sin(pe) * Math.cos(te), Math.cos(pe), Math.sin(pe) * Math.sin(te)]; Ey.v(d3, d3, [j / es, i / er], [1, 1, 1], [0, 0, 0, 0], [0], [1]); }
  for (i = 0; i < er; i++) for (j = 0; j < es; j++) { var a6 = i * (es + 1) + j, b6 = a6 + es + 1; if (i > 0) Ey.tri(a6, a6 + 1, b6); if (i < er - 1) Ey.tri(a6 + 1, b6 + 1, b6); }
  var Ld = new Builder(), ls = 8, lr2 = 4;   // a cap facing +x
  for (i = 0; i <= lr2; i++) for (j = 0; j <= ls; j++) { var pl = i / lr2 * PI * 0.5, tl = j / ls * 2 * PI, d4 = [Math.cos(pl), Math.sin(pl) * Math.cos(tl), Math.sin(pl) * Math.sin(tl)]; Ld.v(mul(d4, 1.08), d4, [j / ls, i / lr2], [1, 1, 1], [0, 0, 0, 0], [0], [1]); }
  for (i = 0; i < lr2; i++) for (j = 0; j < ls; j++) { var a7 = i * (ls + 1) + j, b7 = a7 + ls + 1; Ld.tri(a7, b7, a7 + 1); Ld.tri(a7 + 1, b7, b7 + 1); }

  var out = { body: body.spec(), feathers: Q.spec(), hard: Hd.spec(), eye: Ey.spec(), lid: Ld.spec() };
  out.triangles = (out.body.idx.length + out.feathers.idx.length + out.hard.idx.length) / 3 + 2 * out.eye.idx.length / 3;
  out.rig = { joints: J, bindBody: Bb, bindHead: Bh, headRest: hc };
  return out;
}

/* ===================================================== the open wings (addendum 5) ===================================================== */
/* Displayed beats a second, half span from the shoulder in board units, and the Blue Tit's flap and bound, the Robin's flap and glide, in ms.
   All from memory of the living birds, none checked: small passerines beat near 20 a second, and the picture is slowed so the stroke can be seen. */
var FLIGHT = { hz: [11, 13], span: [3.3, 2.8], tit: { flap: 300, bound: 200 }, robin: { flap: 550, bound: 120 } };
var WJ = { armL: 0, handL: 1, armR: 2, handR: 3 };
var STROKE = { takeoff: [62, -38, 35], climb: [62, -38, 18], cruise: [40, -25, 6], brake: [70, -10, 40], bound: [40, -25, 4] };   /* top and bottom of the arm's swing, and the body's pitch, in degrees */
/* One wingbeat, pure: the same arguments give the same answer. o: { mode: 'takeoff' | 'climb' | 'cruise' | 'brake' | 'bound', k: 0..1 how far into the mode }.
   The downstroke takes 55 per cent of the cycle. The hand follows the arm 0.09 of a cycle late, and on the upstroke folds back and turns edge-on,
   so the wing is broad going down and narrow coming up: that one asymmetry is what reads as flying. */
function wingbeat(side, tMs, o) {
  o = o || {}; var mode = STROKE[o.mode] ? o.mode : 'cruise', k = o.k === undefined ? 1 : clamp(o.k, 0, 1), hz = FLIGHT.hz[side ? 1 : 0] * (mode === 'takeoff' ? 1.3 : 1);
  var p = (tMs * hz / 1000) % 1; if (p < 0) p += 1;
  function fl(q) { q = q - Math.floor(q); return q < 0.55 ? Math.cos(PI * q / 0.55) : -Math.cos(PI * (q - 0.55) / 0.45); }
  var S = STROKE[mode], Cr = STROKE.cruise, kb = mode === 'bound' ? 0 : k, top = mix(Cr[0], S[0], kb) * RAD, bot = mix(Cr[1], S[1], kb) * RAD, f = fl(p), fh = fl(p - 0.09);
  var arm = mix(bot, top, (f + 1) / 2), hand = mix(bot, top, (fh + 1) / 2) * 1.12, up = p >= 0.55 ? Math.sin(PI * (p - 0.55) / 0.45) : 0;
  var sweep = 55 * RAD * up * (mode === 'cruise' || mode === 'bound' ? 0.85 : 1), heave = 0.12 * Math.sin(2 * PI * (p - 0.25)), pitch = mix(Cr[2], S[2], k) * RAD, fold = 0;
  if (mode === 'bound') {   /* the Blue Tit shuts its wings and is a dart; the Robin holds its own half open and glides */
    fold = k * (side ? 1 : 0.5); arm = mix(arm, (side ? -6 : 9) * RAD, k); hand = mix(hand, (side ? -6 : 5) * RAD, k); sweep = mix(sweep, 0, k); heave *= 1 - k; f = mix(f, 0.15, k); }
  return { arm: arm, hand: hand, sweep: sweep, fold: fold, flap: f, down: p < 0.55, heave: heave, pitch: pitch };
}
/* where the shoulder is in the body's own frame, and the wrist and the end of the hand measured from it */
function wingGeom(side) { var sp = SP[side], S = FLIGHT.span[side], W = sp.wing; return { S: S, sh: [W.sh[0] * 0.62, W.sh[1] + 0.07, W.sh[2] + 0.04], wr: [0.42 * S, 0, 0.10 * S], he: [0.66 * S, 0, 0.03 * S] }; }
function wingOpen(P) { return P.fly ? clamp(P.fly, 0, 1) * (1 - ss(0.72, 0.97, P.fold || 0)) : 0; }
/* Each half wing is a fan of quills in the hand of the folded wing: primaries on the hand, secondaries on the arm, coverts over their roots.
   A short rounded wing, as both birds have. Ten and eight on Full, six and five on Standard, four and three on Lite. */
function buildWings(side, tier) {
  tier = clamp(tier | 0, 0, 2); var sp = SP[side], L = LOD[tier], Bb = bindBody(sp), G = wingGeom(side), S = G.S, Q = new Builder(), up = nrm(mD(Bb, [0, 1, 0])), kx;
  var fl = fm(side, side === 0 ? 10 : 12), wingC = fm(side, side === 0 ? 0 : 5), bar = fm(side, 6), cov = side === 0 ? mul(wingC, 0.96) : wingC, nP = [4, 6, 10][tier], nS = [3, 5, 8][tier];
  function feather(joint, rx, rz, ang, len, width, y, cols, segs) {   /* a quill from a root (measured from the shoulder, x outward, z toward the head), at an angle outward from straight back */
    var m = (segs || L.quill) + 1, f = Q.pos.length / 3, q, dx = Math.sin(ang), dz = -Math.cos(ang);
    for (q = 0; q < m; q++) { var t = q / (m - 1), bend = 0.07 * len * t * t, px = rx + dx * len * t - dz * bend * 0.5, pz = rz + dz * len * t - Math.abs(dx) * bend, py = y - 0.045 * len * t * t, w2 = width / 2, cc = typeof cols === 'function' ? cols(t) : cols;
      var c0 = [G.sh[0] + px, G.sh[1] + py, G.sh[2] + pz], ax = -dz, az = dx;
      Q.v(mP(Bb, [(c0[0] - ax * w2) * kx, c0[1], c0[2] - az * w2]), up, [0, t], cc, [0, 0, t, 0], [joint], [1]);
      Q.v(mP(Bb, [(c0[0] + ax * w2) * kx, c0[1], c0[2] + az * w2]), up, [1, t], cc, [0, 0, t, 1], [joint], [1]); }
    for (q = 0; q < m - 1; q++) { var a = f + q * 2; if (kx < 0) { Q.tri(a, a + 2, a + 1); Q.tri(a + 1, a + 2, a + 3); } else { Q.tri(a, a + 1, a + 2); Q.tri(a + 1, a + 3, a + 2); } }
  }
  for (kx = 1; kx >= -1; kx -= 2) {
    var ja = kx > 0 ? WJ.armL : WJ.armR, jh = kx > 0 ? WJ.handL : WJ.handR, i, u;
    for (i = 0; i < nP; i++) { u = nP > 1 ? i / (nP - 1) : 0.5;   /* primaries: they fan from straight back to nearly along the wing, and the longest are the seventh and eighth */
      (function (uu) { feather(jh, mix(G.wr[0], G.he[0], uu), mix(G.wr[2], G.he[2], uu) - 0.02 * S, mix(9, 66, Math.pow(uu, 0.9)) * RAD, S * mix(0.43, 0.5, ss(0, 0.6, uu)) * (1 - 0.2 * ss(0.72, 1, uu)), S * 0.68 / nP * 1.75, -0.012 + 0.003 * i,
        function (t) { return side === 0 ? lerp3(mul(fl, 1.04), mul(fl, 0.78), t) : lerp3(lerp3(fl, wingC, 0.7 - 0.3 * uu), mul(fl, 0.82), t); }); })(u); }
    for (i = 0; i < nS; i++) { u = nS > 1 ? i / (nS - 1) : 0.5;   /* secondaries: the broad inner panel */
      (function (uu) { feather(ja, mix(0.04 * S, G.wr[0] - 0.01 * S, uu), mix(-0.03 * S, G.wr[2] - 0.03 * S, uu), mix(-5, 8, uu) * RAD, S * mix(0.38, 0.44, uu), S * 0.42 / nS * 1.85, -0.006 + 0.003 * i,
        function (t) { return side === 0 ? lerp3(cov, mul(fl, 0.86), t * 0.8) : lerp3(lerp3(fl, wingC, 0.85), mul(fl, 0.9), t * 0.9); }); })(u); }
    if (tier > 0) {
      var nG = nS + 1, nC = Math.max(3, nP >> 1), nL = tier === 2 ? 6 : 5, nH = tier === 2 ? 4 : 3;
      for (i = 0; i < nG; i++) { u = i / (nG - 1);   /* greater coverts: their tips are the wing bar */
        feather(ja, mix(0.03 * S, G.wr[0], u), mix(0.015 * S, G.wr[2] + 0.005 * S, u), mix(-4, 6, u) * RAD, S * 0.2, S * 0.44 / nG * 1.9, 0.014 + 0.002 * i, function (t) { return lerp3(cov, bar, ss(side === 0 ? 0.8 : 0.66, side === 0 ? 1.0 : 0.86, t) * (side === 0 ? 0.5 : 1)); }, 1 + (tier > 1 ? 1 : 0)); }
      for (i = 0; i < nC; i++) { u = i / (nC - 1);   /* primary coverts */
        feather(jh, mix(G.wr[0] + 0.01 * S, G.he[0], u), mix(G.wr[2], G.he[2], u) + 0.005 * S, mix(8, 52, u) * RAD, S * 0.17, S * 0.3 / nC * 1.9, 0.012 + 0.002 * i, mul(side === 0 ? cov : lerp3(wingC, fl, 0.45), 0.94), 1 + (tier > 1 ? 1 : 0)); }
      for (i = 0; i < nL; i++) { u = i / (nL - 1);   /* the small coverts along the arm, the colour of the back */
        feather(ja, mix(0.02 * S, G.wr[0] + 0.01 * S, u), mix(0.06 * S, G.wr[2] + 0.045 * S, u), mix(-6, 4, u) * RAD, S * 0.15, S * 0.46 / nL * 1.8, 0.026 + 0.002 * i, side === 0 ? cov : lerp3(wingC, fm(1, 4), 0.25 * (1 - u)), 1); }
      for (i = 0; i < nH; i++) { u = i / (nH - 1);
        feather(jh, mix(G.wr[0] + 0.02 * S, G.he[0] + 0.02 * S, u), mix(G.wr[2] + 0.04 * S, G.he[2] + 0.03 * S, u), mix(10, 50, u) * RAD, S * 0.13, S * 0.3 / nH * 1.7, 0.024 + 0.002 * i, side === 0 ? cov : wingC, 1); }
    } else {   /* Lite: one strip along the arm and one along the hand, over the roots */
      feather(ja, 0.02 * S, 0.035 * S, 76 * RAD, S * 0.42, S * 0.17, 0.02, cov, 2); feather(jh, G.wr[0] - 0.01 * S, G.wr[2] + 0.03 * S, 100 * RAD, S * 0.27, S * 0.15, 0.022, cov, 2);
    }
  }
  var spec = Q.spec(); spec.triangles = spec.idx.length / 3; spec.joints4 = 4; return spec;
}

/* ===================================================== the rig ===================================================== */
function kin(sp, P) {   // where the body is, and where the head would sit with a neutral neck (root frame)
  var lean = P.lean || 0, cr = P.crouch || 0, pitch = sp.stance - lean * (sp.stance + 8 * RAD);
  var sw = (1 + 0.07 * (P.ruffle || 0) - 0.08 * (P.sleek || 0)) * (1 + (P.breath || 0));
  var Cb = mC(mT(0, sp.H * (1 - 0.26 * cr), sp.zc + 0.22 * lean * sp.H / 1.5), mRX(-pitch), mS(sw, sw, 1 + 0.05 * (P.sleek || 0)));
  var Cn = mC(mT(0, sp.H * (1 - 0.26 * cr), sp.zc + 0.22 * lean * sp.H / 1.5), mRX(-pitch));
  return { Cb: Cb, headNom: mP(Cn, sp.anchor), pitch: pitch };
}
function eyeLocal(sp, sgn) { var e = sp.eye; return [sgn * Math.sin(e.az) * Math.cos(e.el), Math.sin(e.el), Math.cos(e.az) * Math.cos(e.el)]; }
function billTipLocal(sp) { return [0, sp.bill.y - sp.bill.droop, sp.head[2] * 0.83 + sp.bill.len]; }
function instM(P) {   // the bird's own frame in the world
  var m = mC(mT(P.root[0], P.root[1] + (P.hop || 0), P.root[2]), mRY(P.yaw || 0));
  if (P.flip) m = mC(m, mT(0, -PERCH_R, 0), mRX(P.flip * PI), mT(0, PERCH_R, 0));
  if (P.pitch || P.roll) { var cy = P.cy || 1; m = mC(m, mT(0, cy, 0), mRX(-(P.pitch || 0)), mRZ(P.roll || 0), mT(0, -cy, 0)); }   /* in flight: pitch about its side axis, roll about its length, through the middle of the body */
  return m;
}
/* aim the head. eye = +1 or -1: that eye's line of sight goes to the point. eye = 0: the bill does. All in the root frame. */
function aim(sp, hcR, tgt, eye, rollBias, pitchPref) {
  var d = nrm(sub(tgt, hcR)), az = Math.atan2(d[0], d[2]), el = Math.asin(clamp(d[1], -1, 1));
  if (!eye) return { yaw: az, pitch: clamp(el, -1.35, 1.2), roll: rollBias || 0 };
  var va = sp.view, e = [eye * Math.sin(va), 0, Math.cos(va)], yaw = az - eye * va, roll = rollBias || 0, pitch = pitchPref === undefined ? clamp(el * 0.3, -0.5, 0.4) : pitchPref, it;
  for (it = 0; it < 10; it++) { var g = mD(headRot(yaw, pitch, roll), e), gaz = Math.atan2(g[0], g[2]), gel = Math.asin(clamp(g[1], -1, 1)), da = az - gaz; while (da > PI) da -= 2 * PI; while (da < -PI) da += 2 * PI;
    yaw += da; roll += eye * (el - gel) * (Math.cos(roll) >= 0 ? 1 : -1) / Math.max(0.6, Math.sin(va)); }
  if (!rollBias) roll = clamp(roll, -1.0, 1.0);
  return { yaw: yaw, pitch: pitch, roll: roll };
}
function skin(side, P) {
  var sp = SP[side], Bb = bindBody(sp), iBb = mInv(Bb), hcB = mP(Bb, sp.anchor), iBh = mT(-hcB[0], -hcB[1], -hcB[2]), k = kin(sp, P);
  var neck = P.neck || [0, 0, 0], hc = add(add(k.headNom, neck), [0, (P.stretch || 0) * 0.3 * sp.H / 1.5, 0]);
  var hs = 1 + 0.035 * (P.ruffle || 0) - 0.02 * (P.sleek || 0);
  var Ch = mC(mT(hc[0], hc[1], hc[2]), headRot(P.headYaw || 0, P.headPitch || 0, P.headRoll || 0), mS(hs, hs, hs));
  var Sb = mMul(k.Cb, iBb), Sh = mMul(Ch, iBh), out = new Float32Array(144), M = [];
  function inBody(Lm) { return mC(k.Cb, Lm, iBb); }
  function inHead(Lm) { return mC(Ch, Lm, iBh); }
  M[J.body] = Sb;
  M[J.neck] = mC(mT(hc[0] - k.headNom[0], hc[1] - k.headNom[1], hc[2] - k.headNom[2]), mT(k.headNom[0], k.headNom[1], k.headNom[2]), mRY((P.headYaw || 0) * 0.3), mT(-k.headNom[0], -k.headNom[1], -k.headNom[2]), Sb);
  M[J.head] = Sh;
  var T = sp.tail; M[J.tail] = inBody(mC(mT(T.root[0], T.root[1], T.root[2]), mRX(T.cock * (1 - 0.8 * (P.fly || 0)) + (P.tail || 0) * 0.7), mS(1 + 1.6 * (P.tailFan || 0), 1, 1), mT(-T.root[0], -T.root[1], -T.root[2])));
  var cr = P.crest || 0; M[J.crest] = inHead(mC(mT(0, 0.1 * cr * sp.head[1] / 0.39, -0.07 * cr), mT(0, sp.head[1] * 0.5, 0), mS(1 + 0.05 * cr, 1 + 0.8 * cr, 1 + 0.2 * cr), mT(0, -sp.head[1] * 0.5, 0)));
  var gz = sp.head[2] * 0.83 - 0.02; M[J.bill] = inHead(mC(mT(0, sp.bill.y, gz), mRX((P.bill || 0) * 14 * RAD), mT(0, -sp.bill.y, -gz)));
  var w = P.wing || 0, W = sp.wing, wl = P.wingL === undefined ? w : P.wingL, wr = P.wingR === undefined ? w : P.wingR;
  var open = wingOpen(P), fq = open > 0 ? Math.max(0.001, 1 - ss(0, 0.35, open)) : 1;   /* the folded quills give way to the open wing */
  M[J.wingL] = inBody(mC(mT(W.sh[0] * 0.6, W.sh[1], W.sh[2]), mRZ(wl * 1.25), mRY(-wl * 0.35), mS(fq, (1 + 0.25 * wl) * fq, fq), mT(-W.sh[0] * 0.6, -W.sh[1], -W.sh[2])));
  M[J.wingR] = inBody(mC(mT(-W.sh[0] * 0.6, W.sh[1], W.sh[2]), mRZ(-wr * 1.25), mRY(wr * 0.35), mS(fq, (1 + 0.25 * wr) * fq, fq), mT(W.sh[0] * 0.6, -W.sh[1], -W.sh[2])));
  var g = P.ground ? 1 : 0, f = P.foot || null, pts = {};
  for (var s = 0; s < 2; s++) { var fx = sp.footX * (s === 0 ? 1 : -1), at = [fx, 0, 0], yawF = 0;
    if (f && f.which === s) at = lerp3(at, f.at, f.k);
    if (P.tuck) at = lerp3(at, [fx * 0.55, sp.H * 0.56, -0.62 * sp.H], clamp(P.tuck, 0, 1));   /* in the air the feet are drawn up under the tail */
    var here = mT(at[0] - fx, at[1], at[2]), gone = mC(mT(at[0], at[1] + 0.05, at[2] + 0.02), mS(0.001, 0.001, 0.001), mT(-fx, -0.05, -0.02));
    var curl = f && f.which === s && f.k > 0.5 ? 1 : 0;
    M[s === 0 ? J.footL : J.footR] = g || curl ? gone : here; M[s === 0 ? J.flatL : J.flatR] = g || curl ? here : gone; pts[s === 0 ? 'footL' : 'footR'] = at; yawF = 0; }
  for (var j = 0; j < 12; j++) { var m = M[j]; for (var r = 0; r < 3; r++) { out[j * 12 + r * 4] = m[r]; out[j * 12 + r * 4 + 1] = m[4 + r]; out[j * 12 + r * 4 + 2] = m[8 + r]; out[j * 12 + r * 4 + 3] = m[12 + r]; } }
  var Mi = instM(P), wj = null;
  if (open > 0) {   /* the open wings: each joint is the body's matrix times the wing's own pose */
    var Gw = wingGeom(side), fo = clamp(P.fold || 0, 0, 1), arm = P.arm || 0, hrel = (P.hand === undefined ? arm : P.hand) - arm, sw = P.sweep || 0, q2; wj = new Float32Array(144);
    for (q2 = 0; q2 < 2; q2++) { var kx = q2 === 0 ? 1 : -1, shx = Gw.sh[0] * kx, wrx = shx + Gw.wr[0] * kx, wrz = Gw.sh[2] + Gw.wr[2];
      var La = mC(mT(shx, Gw.sh[1], Gw.sh[2]), mRZ(kx * arm), mRY(kx * (fo * 1.05 + sw * 0.22)), mS(open, open, open), mT(-shx, -Gw.sh[1], -Gw.sh[2]));
      var Lh = mC(La, mT(wrx, Gw.sh[1], wrz), mRZ(kx * hrel), mRY(kx * (fo * 1.25 + sw)), mRX(-0.45 * sw), mT(-wrx, -Gw.sh[1], -wrz)), two = [inBody(La), inBody(Lh)];
      for (var jj = 0; jj < 2; jj++) { var mm = two[jj], o4 = (q2 * 2 + jj) * 12; for (var r2 = 0; r2 < 3; r2++) { wj[o4 + r2 * 4] = mm[r2]; wj[o4 + r2 * 4 + 1] = mm[4 + r2]; wj[o4 + r2 * 4 + 2] = mm[8 + r2]; wj[o4 + r2 * 4 + 3] = mm[12 + r2]; } } }
  }
  pts.head = hc; pts.billTip = mP(Ch, billTipLocal(sp)); pts.body = mP(k.Cb, [0, 0, 0]); pts.tailTip = mP(M[J.tail], mP(Bb, [T.root[0], T.root[1], T.root[2] - T.len]));
  var world = {}; for (var key in pts) world[key] = mP(Mi, pts[key]);
  return { joints: out, M: Mi, head: Ch, local: pts, points: world, wingJoints: wj, open: open, quillScale: fq };
}

/* ===================================================== behaviour ===================================================== */
function sqPt(s) { return [(s & 7) - 3.5, 0.25, 3.5 - (s >> 3)]; }
function uciFrom(u) { return u ? (u.charCodeAt(0) - 97) + (u.charCodeAt(1) - 49) * 8 : -1; }
function perchX(sq) { return sq < 0 ? 0 : clamp((sq & 7) - 3.5, -2.5, 2.5); }
function ownFrom(side, state) {
  var l = state.last; if (l && l.side === side) return l.from;
  var h = state.history, v = state.view | 0, i;
  if (h) for (i = Math.min(v, h.length) - 1; i >= Math.max(0, v - 3); i--) if (h[i] && h[i].side === side) return uciFrom(h[i].uci);
  return -1;
}
function getK() { var w = typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global.window || global : {}); return (w.BBCore && w.BBCore.K) || (w.BBMock && w.BBMock.K) || null; }
var KD = { PERCH_Z: 6.4, PERCH_Y: 1.3, BREAK_AT: [-6.8, -5, 0], BREAK_STAND: 1.7, CUES: { nudge: { ms: 1200 }, sip: { ms: 1500 }, snap: { ms: 700, sound: 300 }, bite: { ms: 800 }, clink: { ms: 1100, sound: 700 }, lid: { ms: 900 }, screenUp: { ms: 600 }, screenDown: { ms: 600 } } };
function defSpots(K) { var b = K.BREAK_AT, st = K.BREAK_STAND;
  return { swing: [-5.5, 6, -6.5], dish: [3.2, 1.6, K.PERCH_Z + 1.2], p16: [-10.9, 0.2, -4.4], stand: [[b[0], b[1], b[2] + st], [b[0], b[1], b[2] - st]], glass: [[b[0], b[1] + 1.33, b[2] + 0.3], [b[0], b[1] + 1.33, b[2] - 0.3]], rim: 1.07,
    cracker: [b[0] + 0.3, b[1] + 1.33, b[2]], cheese: [b[0] - 0.25, b[1] + 1.33, b[2] + 0.1], lid: [b[0], b[1] + 1.33, b[2] - 0.05] }; }
var IDLE = [['preen', 'wipe', 'stretch', 'flick', 'sky', 'dish', 'fluff'], ['preen', 'wipe', 'stretch', 'shake', 'sky', 'p16', 'hang']];
var SLOT = 6000;
/* which idle act, if any, this bird is doing now. One at a time, never both birds at once: each six-second slot belongs to one bird. */
function idleAct(side, seed, now) {
  var n = Math.floor(now / SLOT), h = hash(seed ^ 0x51ed, n); if ((h < 0.5 ? 0 : 1) !== side) return null;
  if (hash(seed ^ 0x77, n) > 0.8) return null;
  var t0 = n * SLOT + 300 + hash(seed ^ 0x1234, n) * 1300, dur = 3400, u = (now - t0) / dur; if (u <= 0 || u >= 1) return null;
  var list = IDLE[side]; return { name: list[Math.floor(hash(seed ^ 0xabc, n) * list.length) % list.length], u: u, n: n };
}
function blinkAt(side, seed, now) {   // one blink every 2 to 6 s, about 130 ms from open to open; the lid crosses in about 60 ms
  var per = 4000, n = Math.floor(now / per), b = 0, i;
  for (i = n - 1; i <= n; i++) { var t0 = i * per + hash(seed ^ (side ? 0x3f1 : 0x9c7), i) * 2000, d = now - t0; if (d >= 0 && d < 130) b = Math.max(b, d < 60 ? d / 60 : 1 - (d - 60) / 70); }
  return b;
}

function target(side, state, aux, now, mem) {
  var K = getK() || KD, sp = SP[side], env = mem.env || null, spots = (env && env.spots) || defSpots(K), reduce = !!mem.reduce, paused = !!mem.paused || !!state.paused;
  var beat = state.beat || { name: 'wait', ms: 0, t: 0 }, bn = beat.name, bms = beat.ms || 0, bt = beat.t || 0, other = 1 - side, zsgn = side === 0 ? 1 : -1;
  var brk = aux && aux.brk, st = brk ? brk.stage : 'off', seed = (state.seed | 0) || 1, live = !reduce && !paused;
  var P = { name: 'idle', root: [0, K.PERCH_Y, zsgn * K.PERCH_Z], yaw: side === 0 ? PI : 0, lean: 0, headYaw: 0, headPitch: 0, headRoll: 0, gaze: [0, 0.25, 0],
    crest: 0, ruffle: 0, sleek: 0, tail: 0, wing: 0, crouch: 0, blink: 0, bill: 0, hop: 0, flip: 0,
    eye: (side === 0 ? 1 : -1), stretch: 0, neck: null, reach: null, foot: null, ground: 0, idle: null, hidden: false, rollBias: 0, still: false, hold: sp.hold };
  var think = state.think, guess = state.guess, flight = state.flight, last = state.last;
  var x0 = perchX(ownFrom(side, state)); P.root[0] = x0;
  var otherHead = [perchX(ownFrom(other, state)), K.PERCH_Y + (other === 0 ? 2.5 : 1.9), -zsgn * K.PERCH_Z];
  var mover = bn === 'move' && flight ? flight.rec.side : (bn === 'sense' || bn === 'settle') && last ? last.side : think ? think.side : state.toMove;
  var isMover = mover === side, say = aux && aux.say, saying = say && now - say.t0 >= 0 && now - say.t0 < 1200, allowIdle = false;

  /* ---- the opening ---- */
  var intro = env && env.intro && !env.intro.done ? env.intro.t : -1;
  if (intro >= 0 && intro < 3000 && !reduce) {
    var u = clamp((intro - 2000) / 1000, 0, 1), home = P.root.slice(); P.name = 'land';
    if (side === 0) { P.hidden = intro < 2000; P.root = add(home, [0, 5.5 * (1 - u) * (1 - u), 6 * (1 - u)]); P.wing = u < 0.86 ? Math.abs(Math.sin(u / 0.86 * 2 * PI)) * 0.95 : 0; P.tail = -0.7 * bump(0.8, 0.9, 0.92, 1, u); P.lean = 0.35 * (1 - u); P.crouch = 0.3 * bump(0.82, 0.92, 0.94, 1, u); P.gaze = [0, 0.25, 2]; }
    else { var sw = spots.swing, e2 = u * u * (3 - 2 * u); P.root = [mix(sw[0], home[0], e2), mix(sw[1], home[1], e2) + 1.2 * Math.sin(e2 * PI) * (u > 0 ? 1 : 0), mix(sw[2], home[2], e2)]; P.flip = 1 - ss(0, 0.45, u); P.wing = u > 0.05 && u < 0.9 ? 0.5 + 0.45 * Math.sin(u * 44) : 0; P.gaze = [0, 0.25, 0]; P.crest = 0.3 * (1 - u); }
    P.eye = side === 0 ? 1 : -1; return P;
  }

  /* ---- the break ---- */
  if (brk && (st === 'enter' || st === 'menu' || st === 'play' || st === 'after' || st === 'leave')) {
    var stand = spots.stand[side], tb = K.BREAK_AT, tableTop = [tb[0], tb[1] + 1.33, tb[2]], oh = add(spots.stand[other], [0, other === 0 ? 2.45 : 1.85, 0]);
    P.ground = 1; P.root = stand.slice(); P.name = brk.speaker === side && st === 'play' ? 'break-talk' : 'break-listen'; P.gaze = oh; P.eye = (side === 0 ? 1 : -1);
    if (st === 'enter' || st === 'leave') { var ue = clamp(brk.t / (st === 'enter' ? 1400 : 1200), 0, 1), uu = st === 'enter' ? ue : 1 - ue, perch = [x0, K.PERCH_Y, zsgn * K.PERCH_Z];
      if (reduce) uu = st === 'enter' ? 1 : 0;
      var e3 = uu * uu * (3 - 2 * uu); P.root = lerp3(perch, stand, e3); P.root[1] += 1.6 * Math.sin(e3 * PI) * (uu < 1 && uu > 0 ? 1 : 0); P.ground = uu > 0.6 ? 1 : 0;
      P.wing = uu > 0.03 && uu < 0.93 ? 0.55 + 0.4 * Math.sin(brk.t / 28) : 0; P.gaze = uu < 0.8 ? tableTop : oh; P.name = 'land'; P.crouch = 0.25 * bump(0.9, 0.97, 0.98, 1, uu); return P; }
    if (st === 'play' && brk.speaker === side) { var lt = brk.lineT || 0; P.bill = (saying || lt < 1200) && live ? 0.5 + 0.5 * Math.sin(now / 55) * Math.sin(now / 173 + 1) : (reduce && lt < 1200 ? 0.6 : 0); P.headPitch = 0.12; P.lift = 1; if (live && Math.floor((lt + 400) / 2300) % 2 === 1) P.eye = -P.eye; }
    else if (st === 'play') { P.rollBias = (side === 0 ? 1 : -1) * 0.24; P.still = true; }
    else { P.gaze = Math.floor(now / 3100 + side * 0.5) % 3 === 0 ? oh : add(tableTop, [0, 0.6, 0]); }
    if (st === 'play' && brk.dialogue === 3 && side === 0 && !brk.lid && live && (now % 2600) < 750) P.gaze = add(spots.lid, [0, 0.15, 0]);
    var cue = brk.cue;
    if (cue && cue.side === side && K.CUES[cue.name]) {
      var C = K.CUES[cue.name], uc = clamp((now - cue.t0) / C.ms, 0, 1), hit = (C.sound || C.ms * 0.5) / C.ms, gl = spots.glass[side], toward = side === 0 ? 1 : -1;
      if (reduce) uc = hit;
      var bowl = [gl[0], gl[1] + spots.rim * 0.72, gl[2] + toward * 0.26], rimIn = [gl[0], gl[1] + spots.rim + 0.02, gl[2] + toward * 0.05], k1 = 0, tgt = null, pitch = -0.5, appr = side === 0 ? 0.25 : 0.55, side0 = null;
      if (cue.name === 'nudge' || cue.name === 'clink') { P.name = 'nudge'; k1 = bump(0.05, Math.min(0.35, hit * 0.6), Math.max(hit, 0.7), 0.97, uc); tgt = bowl; pitch = -0.15; }
      else if (cue.name === 'sip') { P.name = 'sip'; var d1 = bump(0.06, 0.16, 0.3, 0.38, uc), d2 = bump(0.48, 0.56, 0.68, 0.76, uc), up = bump(0.32, 0.4, 0.46, 0.52, uc) + bump(0.72, 0.8, 0.9, 0.97, uc);
        k1 = Math.max(d1, d2, 0.55 * ss(0.03, 0.1, uc) * (1 - ss(0.9, 1, uc))); tgt = add(rimIn, [0, -0.12 * Math.max(d1, d2) + 0.25 * up, toward * 0.1 * up]); pitch = -1.0 * Math.max(d1, d2) + 0.75 * up - 0.2;
        if (side === 1) P.foot = { which: 1, at: null, world: [gl[0] + 0.05, gl[1] + 0.05, gl[2] + toward * 0.36], k: ss(0, 0.1, uc) * (1 - ss(0.92, 1, uc)) }; }
      else { P.name = cue.name === 'lid' || cue.name === 'screenUp' || cue.name === 'screenDown' ? 'nudge' : 'peck';
        /* things on the table lie beyond the bird's own glass, so it steps round to the side and comes at them from there */
        var item = cue.name === 'snap' ? spots.cracker : cue.name === 'bite' ? spots.cheese : cue.name === 'lid' ? add(spots.lid, [0, 0.1, 0]) : add(tableTop, [0, 0.45, 0]);
        var sx = item[0] - tb[0] >= -0.05 ? 1 : -1, stn = [item[0] + sx * 0.8, stand[1], tb[2] + (stand[2] - tb[2]) * 0.62], go = ss(0, 0.2, uc) * (1 - ss(0.85, 1, uc));
        var spot = cue.name === 'snap' || cue.name === 'bite' ? item : add(item, [sx * 0.3, 0, 0]), back = nrm([stn[0] - spot[0], 0, stn[2] - spot[2]]);
        side0 = lerp3(stand, stn, go); var yw = Math.atan2(spot[0] - stn[0], spot[2] - stn[2]), dyw = yw - P.yaw; while (dyw > PI) dyw -= 2 * PI; while (dyw < -PI) dyw += 2 * PI; P.yaw += dyw * go;
        if (cue.name === 'snap' && side === 1) { var hm = Math.abs(Math.sin(clamp(uc / (hit * 1.02), 0, 3) * PI * 1.5)); k1 = ss(0.1, 0.24, uc) * (1 - ss(0.8, 0.9, uc)); tgt = add(spot, [0, 0.06 + 0.28 * (1 - hm), 0]);
          P.foot = { which: sx > 0 ? 1 : 0, at: null, world: add(spot, [back[0] * 0.3, 0.06, back[2] * 0.3]), k: ss(0.14, 0.26, uc) * (1 - ss(0.78, 0.88, uc)) }; }
        else { k1 = bump(0.12, Math.max(0.2, hit * 0.85), hit, Math.min(0.9, hit + 0.3), uc); tgt = add(spot, [0, 0.05 + 0.5 * (1 - ss(hit * 0.55, hit, uc)) * (uc < hit ? 1 : 0), 0]); }
        pitch = -0.95; }
      P.root = side0 || add(stand, [0, 0, -toward * appr * ss(0, 0.2, uc) * (1 - ss(0.85, 1, uc))]); P.reach = tgt; P.reachK = k1; P.reachPitch = pitch; P.gaze = tgt; P.eye = 0; P.still = false; P.rollBias = 0; P.bill = cue.name === 'sip' || P.name === 'peck' ? 0.28 * k1 : 0;
    }
    return P;
  }

  /* ---- the game ---- */
  var boardMid = [0, 0.25, zsgn * 1.2];
  if (bn === 'over' || state.over) {
    P.name = 'over'; P.gaze = otherHead; P.eye = 0; P.lean = -0.08; allowIdle = bn === 'over' && bms > 2500;
  } else if (bn === 'review') {
    P.name = 'pause'; P.gaze = last ? sqPt(last.to) : boardMid;
  } else if (bn === 'think' || bn === 'ask') {
    if (isMover && think && !think.human) {
      P.name = 'think'; P.sleek = 0.6; P.lean = 0.42; P.crouch = 0.3;
      var f = think.focus || (think.lines && think.lines[0]) || null, tsq = f ? f.to : -1;
      P.gaze = tsq >= 0 ? sqPt(tsq) : boardMid; P.key = 'f' + (f ? f.from + '-' + f.to : '');
      if (f && mem.b && mem.b[side] && mem.b[side].fromSeen !== undefined && mem.b[side].fromSeen !== f.from && now - (mem.b[side].fromT || 0) < 240) { P.gaze = sqPt(f.from); P.key = 'g' + f.from; P.hold = 160; }
      P.focusFrom = f ? f.from : -1;
      if (side === 1) { P.rollBias = 0; P.hold = sp.hold; if (tsq >= 0 && (tsq * 7 + (think.reveal | 0)) % 3 === 0) P.eye = -P.eye; P.root[0] = clamp(x0 + ((think.bestChanges | 0) % 2 ? 0.38 : 0) - ((think.bestChanges | 0) % 4 >= 2 ? 0.38 : 0), -2.9, 2.9); }
      var late = (beat.dur && isFinite(beat.dur)) ? bt > 0.66 : (think.log && think.log.length ? think.reveal / think.log.length > 0.66 : false);
      if (bn === 'think' && late && think.entropyBits > 2 && think.lines && think.lines.length > 1) {
        P.name = 'doubt'; var seq = [520, 430, 350, 290, 250, 250], acc = 0, kq = 0, tms = bms - (isFinite(beat.dur) && beat.dur ? 0.66 * beat.dur : 0); if (!(tms >= 0)) tms = bms;
        while (kq < 40 && acc + seq[Math.min(kq, 5)] * (side === 1 ? 0.6 : 1) < tms) { acc += seq[Math.min(kq, 5)] * (side === 1 ? 0.6 : 1); kq++; }
        var ln = think.lines[kq % 2]; P.gaze = sqPt(ln.to); P.key = 'd' + kq; P.hold = 120;
        P.root[0] = clamp(P.root[0] + 0.3 * (kq % 4 < 2 ? 0 : 1), -2.9, 2.9); P.lean = 0.42 + 0.3 * bump(0, 0.3, 0.45, 0.8, (tms % 1500) / 1500);
        if (side === 1) { if (kq % 4 === 3) { P.rollBias = PI * 0.92; } else if (kq % 4 === 1) { P.lean = 0.75; } }
      }
      if (think.stakes && think.stakes.extended) { P.name = 'think'; P.longer = true; }
      if (bn === 'ask') { P.lean = 0.2; P.crouch = 0.1; }
    } else if (side === state.human && bn !== 'think') {
      P.name = 'listen'; P.gaze = mem.cursor >= 0 ? sqPt(mem.cursor) : boardMid;
    } else {
      P.name = 'listen'; P.lean = side === 0 ? -0.08 : 0.05; P.gaze = guess && guess.focus ? sqPt(guess.focus.to) : boardMid; P.key = 'l' + (guess && guess.focus ? guess.focus.to : ''); P.hold = 1500;
      if (side === 1 && live) { P.fidget = 1; }
    }
  } else if (bn === 'await') {
    if (side === state.human) { P.name = 'listen'; P.gaze = mem.cursor >= 0 && mem.cursor !== undefined ? sqPt(mem.cursor) : boardMid; P.key = 'c' + mem.cursor; P.hold = 200; }
    else { P.name = 'listen'; P.gaze = guess && guess.focus ? sqPt(guess.focus.to) : boardMid; P.key = 'l' + (guess && guess.focus ? guess.focus.to : ''); P.hold = 1500; P.lean = side === 0 ? -0.08 : 0.05; allowIdle = true; if (side === 1 && live) P.fidget = 1; }
  } else if (bn === 'commit') {
    var ch = think && think.chosen;
    if (isMover && ch && !think.human) { P.name = 'reach'; P.root[0] = perchX(ch.from); P.lean = 0.3 + 0.45 * ss(0.15, 0.9, bt); P.crouch = 0.25; P.sleek = 0.4; P.gaze = sqPt(ch.from); P.key = 'r' + ch.from; P.hold = 0; }
    else { P.name = 'listen'; P.gaze = guess && guess.focus ? sqPt(guess.focus.to) : boardMid; P.key = 'l'; P.hold = 1500; }
  } else if (bn === 'move' && flight) {
    var rec = flight.rec, ft = flight.t === undefined ? bt : flight.t, a = sqPt(rec.from), b = sqPt(rec.to), pc = lerp3(a, b, ft * ft * (3 - 2 * ft)); pc[1] = 0.45 + 0.9 * Math.sin(ft * PI);
    var cap = rec.takenId >= 0, shelfK = state.shelf && state.shelf[rec.side] ? state.shelf[rec.side].length : 0, slot = [-5.2 - 0.55 * (shelfK >= 8 ? 1 : 0), 0.3, (0.45 + 0.5 * (shelfK % 8)) * (rec.side === 0 ? 1 : -1)];
    if (isMover && !(think && think.human) && state.human !== side) { P.name = 'act'; P.root[0] = perchX(rec.from); P.lean = 0.75; P.crouch = 0.25; P.sleek = 0.4; P.eye = 0; P.gaze = pc; P.key = 'a'; P.hold = 0; P.track = true; }
    else { P.name = 'listen'; P.gaze = b; P.key = 'm' + rec.to; P.hold = 0; if (side === 1 && ft > 0.85) P.still = true; else if (side === 1 && live) P.fidget = 1; }
    if (cap && ft > 0.6) { P.gaze = lerp3(sqPt(rec.takenAt >= 0 ? rec.takenAt : rec.to), slot, ss(0.6, 1, ft)); P.track = true; if (P.name === 'act') P.eye = side === 0 ? 1 : -1; }
  } else if (bn === 'sense' || bn === 'settle') {
    var res = guess && guess.result, watcher = guess ? guess.side : other;
    if (!isMover && res && watcher === side) {
      var sq = last ? sqPt(last.to) : boardMid; P.gaze = sq; P.hold = 0;
      if (bn === 'sense') {
        var am = clamp((res.bits - 1) / 5, 0, 1), dur = beat.dur && isFinite(beat.dur) ? beat.dur : 600, on = reduce ? 1 : ss(0, 90, bms);
        if (res.hit) { P.name = 'settle'; P.ruffle = 0.25 * on; P.slowBlink = reduce ? 0 : bump(150, 330, 420, 640, bms); P.key = 's';
          if (side === 0) P.tail = live ? 0.8 * bump(260, 330, 360, 470, bms) : 0; else { P.shake = live ? bump(40, 120, 260, 340, bms) : 0; P.flip = reduce ? 0 : bump(0.42, 0.62, 0.72, 0.95, bms / Math.max(dur, 900)); } }
        else { P.name = 'surprise'; P.key = 's';
          if (side === 0) { P.sleek = am * on; P.stretch = am * on; P.lean = -0.32 * am * on; P.dblBlink = !reduce; if (bms > 260 || reduce) { P.eye = -P.eye; P.key = 's2'; } }
          else { P.crest = am * on; P.lean = 0.55 * am * ss(120, 320, bms) + (reduce ? 0.55 * am : 0); if (res.bits >= 5 && !reduce) { P.back = bump(0, 70, 150, 300, bms); } } }
      } else { var sure = minds(state, side); P.name = 'settle'; P.lean = -0.22 * sure; P.stretch = 0.12 * sure; P.key = 's2'; if (side === 0 && !(res.hit)) P.eye = -P.eye; }
    } else { P.name = isMover ? 'idle' : 'listen'; P.gaze = last ? sqPt(last.to) : boardMid; P.key = 'i'; P.hold = 600; }
  } else {   /* wait, and anything unknown */
    P.name = paused ? 'pause' : 'idle'; P.gaze = last ? sqPt(last.to) : boardMid; P.key = 'w'; allowIdle = true;
  }

  /* ---- idle life: only where the table allows it ---- */
  if (allowIdle && live && !saying) {
    var act = idleAct(side, seed, now);
    if (act) { var q = act.u, on2 = bump(0, 0.12, 0.85, 1, q); P.idle = act.name; P.key = 'idle' + act.n; P.hold = 0;
      if (act.name === 'preen') { P.aimRaw = { yaw: (side === 0 ? -1 : 1) * 2.2 * on2, pitch: -0.75 * on2 + 0.12 * Math.sin(now / 70) * on2, roll: 0.25 * on2 }; P.ruffle = 0.35 * on2; P.bill = 0.3 * on2 * (0.5 + 0.5 * Math.sin(now / 45)); P.wingL = side === 0 ? 0 : 0.18 * on2; P.wingR = side === 0 ? 0.18 * on2 : 0; }
      else if (act.name === 'wipe') { var wq = bump(0.1, 0.3, 0.7, 0.9, q); P.reach = add(P.root, [0.3 * Math.sin(q * 30) * wq, 0.04, -zsgn * 0.28]); P.reachK = wq; P.reachPitch = -1.1; P.eye = 0; P.gaze = P.reach; }
      else if (act.name === 'stretch') { P.wingL = 0.75 * on2; P.foot = { which: 0, at: [sp.footX + 0.25, 0.25, -0.55], k: on2 }; P.tail = -0.3 * on2; P.lean = 0.1 * on2; P.fan = on2; }
      else if (act.name === 'flick') { var fq = (q * 3) % 1; P.tail = 0.9 * bump(0, 0.08, 0.12, 0.3, fq); P.wing = 0.14 * bump(0, 0.08, 0.12, 0.3, fq); P.crouch = 0.3 * bump(0, 0.1, 0.14, 0.34, fq); }
      else if (act.name === 'fluff' || act.name === 'shake') { P.ruffle = 0.8 * on2; P.shake = act.name === 'shake' ? bump(0.2, 0.3, 0.5, 0.6, q) : 0; }
      else if (act.name === 'sky') { P.gaze = [P.root[0] + 6, 22, zsgn * 2]; P.key += 'sky'; P.hold = 0; if (q > 0.8 || q < 0.1) P.gaze = boardMid; }
      else if (act.name === 'hang') { P.flip = bump(0.08, 0.28, 0.62, 0.85, q); P.gaze = boardMid; P.rollBias = P.flip > 0.5 ? PI : 0; }
      else if (act.name === 'dish') { var go = bump(0.05, 0.3, 0.7, 0.95, q), dsh = spots.dish; P.root[0] = mix(x0, clamp(dsh[0], -2.6, 2.6), go); P.yaw = PI + PI * go * (dsh[2] > P.root[2] ? 1 : 0); var pk = bump(0.36, 0.44, 0.48, 0.56, q) + bump(0.54, 0.6, 0.63, 0.7, q);
        if (go > 0.95) { P.reach = add(dsh, [0, 0.12, 0]); P.reachK = pk; P.reachPitch = -0.9; P.eye = 0; P.gaze = dsh; P.bill = 0.5 * pk; } }
      else if (act.name === 'p16') { var go2 = bump(0.05, 0.22, 0.75, 0.92, q), c16 = spots.p16, there = [c16[0] + 0.55, c16[1] - 0.2, c16[2]], e4 = go2;
        P.root = lerp3(P.root, there, e4); P.root[1] += 1.4 * Math.sin(e4 * PI); P.yaw = mix(0, -PI / 2, e4); P.wing = e4 > 0.03 && e4 < 0.97 ? 0.5 + 0.45 * Math.sin(now / 26) : 0;
        if (e4 >= 0.97) { var pk2 = Math.abs(Math.sin(q * 40)); P.reach = add(c16, [0.05, 0.25, 0]); P.reachK = 0.6 + 0.4 * pk2; P.reachPitch = -0.3; P.eye = 0; P.gaze = c16; P.bill = 0.4 * pk2; P.lean = 0.2; } }
    }
  }
  if (P.fidget && live && !P.idle) { var fn = Math.floor(now / 900), fh = hash(seed ^ 0x99, fn + side * 1000); P.root[0] = clamp(P.root[0] + (fh < 0.3 ? 0.22 : fh < 0.6 ? -0.22 : 0), -2.9, 2.9); if (hash(seed ^ 0x9a, fn) < 0.4) P.eye = -P.eye; P.tail = 0.35 * bump(0, 0.1, 0.15, 0.3, (now % 900) / 900) * (fh > 0.7 ? 1 : 0); }

  /* ---- speech: the bill of the bird that speaks; the other holds still, head tilted ---- */
  if (say && saying) {
    if (say.who === side) { P.bill = live ? Math.max(P.bill, 0.5 + 0.5 * Math.sin(now / 55) * Math.sin(now / 173 + 1)) : 0.6; P.lift = 1; }
    else { P.still = true; P.rollBias = (side === 0 ? 1 : -1) * 0.24; P.idle = null; }
  }
  return P;
}
function minds(state, side) { var m = state.minds && state.minds[side]; return m && m.about && m.about.top ? clamp(m.about.top.p, 0, 1) : 0; }

/* the reach: lean and crouch until the bill tip can touch the point, then stretch the neck the rest of the way */
function solveReach(sp, P, tgtR, pitch, k) {
  var Rh = headRot(0, pitch, 0), want = sub(tgtR, mD(Rh, billTipLocal(sp))), best = null, bl2 = 0, bc2 = 0, l, c;
  for (l = -0.3; l <= 1.5001; l += 0.1) for (c = -0.5; c <= 0.9; c += 0.35) { var kk = kin(sp, { lean: l, crouch: c }), d = len(sub(want, kk.headNom)) + 0.06 * Math.abs(l - 0.3) + 0.08 * Math.abs(c); if (best === null || d < best) { best = d; bl2 = l; bc2 = c; } }
  var kb = kin(sp, { lean: mix(P.lean, bl2, k), crouch: mix(P.crouch, bc2, k) }), off = sub(want, kb.headNom), ol = len(off), mx = sp.neckMax * 1.25;
  if (ol > mx) off = mul(off, mx / ol);
  P.lean = mix(P.lean, bl2, k); P.crouch = mix(P.crouch, bc2, k); P.neck = mul(off, k); P.headYaw = mix(P.headYaw, 0, k); P.headPitch = mix(P.headPitch, pitch, k); P.headRoll = mix(P.headRoll, 0, k);
}
var EASE = { lean: 130, crest: 70, ruffle: 160, sleek: 110, tail: 45, wing: 40, wingL: 60, wingR: 60, crouch: 110, bill: 30, flip: 150, stretch: 90, yaw: 140 };
function freshB() { return { t: -1 }; }

function pose(side, state, aux, now, mem) {
  mem = mem || {}; if (!mem.b) mem.b = [freshB(), freshB()];
  var sp = SP[side], m = mem.b[side], reduce = !!mem.reduce, paused = !!mem.paused || !!state.paused, live = !reduce && !paused, seed = (state.seed | 0) || 1;
  var tk = state.think, ff = tk && tk.side === side && (tk.focus || (tk.lines && tk.lines[0])) ? (tk.focus || tk.lines[0]).from : undefined;
  if (m.t >= 0 && ff !== undefined && m.fromNow !== undefined && ff !== m.fromNow) { m.fromSeen = m.fromNow; m.fromT = now; }
  m.fromNow = ff; if (ff === undefined) m.fromSeen = undefined;
  var P = target(side, state, aux, now, mem), fresh = m.t < 0 || now < m.t || now - m.t > 1500, dt = fresh ? 0 : now - m.t, K = getK() || KD;
  /* the longer thought: one extra beat of stillness, 600 ms, with the gaze held where it was */
  if (P.longer) { if (fresh || m.longT === undefined || m.longPly !== (state.beat && state.beat.ply)) { m.longT = now; m.longPly = state.beat && state.beat.ply; m.longGaze = fresh || !m.look ? P.gaze : m.look.pt; }
    if (now - m.longT < 600) { P.gaze = m.longGaze; P.key = 'long'; P.still = true; P.lean = Math.min(P.lean, 0.3); if (side === 0 && hash(seed ^ 0x10, m.longPly | 0) < 0.25 && now - m.longT > 150 && now - m.longT < 520) { P.gaze = [-10.5, 6, -1]; P.key = 'p10'; } } }
  else m.longT = undefined;
  /* the hold: a new place to look is taken only when the present hold is over */
  var key = P.key === undefined ? P.name : P.key, hold = reduce ? 0 : (P.hold === undefined ? sp.hold : P.hold);
  if (reduce) { var bk = (state.beat ? state.beat.name + (state.beat.ply | 0) : '') + '|' + (aux && aux.brk ? aux.brk.stage + aux.brk.line : ''); if (m.look && m.cutKey === bk && !fresh && !P.reach) { P.gaze = m.look.pt; P.eye = m.look.eye; } else { m.cutKey = bk; m.look = { key: key, pt: P.gaze, since: now, eye: P.eye }; } }
  else if (fresh || !m.look) m.look = { key: key, pt: P.gaze, since: now - 10000, eye: P.eye };
  else if (P.track) { m.look.pt = P.gaze; m.look.key = key; m.look.eye = P.eye; }
  else if (m.look.key !== key || P.eye !== m.look.eye) { if (now - m.look.since >= hold) m.look = { key: key, pt: P.gaze, since: now, eye: P.eye }; else { P.gaze = m.look.pt; P.eye = m.look.eye; } }
  else { m.look.pt = P.gaze; }

  /* life that needs no number: breath, blink, a small shake */
  P.breath = live ? 0.011 * Math.sin(now / 1000 * sp.breath * 2 * PI + side) : 0;
  P.blink = live ? blinkAt(side, seed, now) : 0;
  if (P.slowBlink) P.blink = Math.max(P.blink, P.slowBlink);
  if (P.dblBlink && state.beat) { var bm = state.beat.ms; P.blink = Math.max(P.blink, bump(60, 110, 130, 190, bm), bump(230, 280, 300, 360, bm)); }
  if (P.back) { P.root = add(P.root, [0, 0, (side === 0 ? 1 : -1) * 0.0]); P.backHop = P.back; }

  /* the body first, so the head can be aimed from where it will be */
  var prev = m.pose, eased = {}, name;
  function ease(ch, tau) { var tv = P[ch] || 0; if (fresh || reduce || !prev) return tv; var pv = prev[ch] || 0; return pv + (tv - pv) * (1 - Math.exp(-dt / tau)); }
  for (name in EASE) if (P[name] !== undefined && name !== 'yaw') eased[name] = ease(name, EASE[name]);
  for (name in eased) P[name] = eased[name];
  if (!fresh && !reduce && prev) { var dy = P.yaw - prev.yaw; while (dy > PI) dy -= 2 * PI; while (dy < -PI) dy += 2 * PI; P.yaw = prev.yaw + dy * (1 - Math.exp(-dt / EASE.yaw)); }
  /* the root: hops and sidesteps. Height comes from speed, so one hop is one arc. */
  var tr = P.root.slice(), hopT = 0;
  if (!fresh && !reduce && prev && prev.rootT) { var far = len(sub(tr, prev.rootT)) > 0.05;
    if (far && !(P.name === 'land')) { m.hopFrom = prev.root.slice(); m.hopTo = tr; m.hopT0 = now; m.hopDur = side === 0 ? 170 : 150; }
    if (m.hopT0 !== undefined && now - m.hopT0 < m.hopDur && P.name !== 'land') { var hu = (now - m.hopT0) / m.hopDur; P.root = lerp3(m.hopFrom, tr, hu * hu * (3 - 2 * hu)); hopT = Math.sin(hu * PI) * sp.hopMax * clamp(len(sub(m.hopTo, m.hopFrom)) / 0.5, 0.5, 1.6); } }
  if (P.backHop) { P.root = add(P.root, mD(mRY(P.yaw), [0, 0, -0.28 * P.backHop])); hopT = Math.max(hopT, 0.16 * Math.sin(Math.min(1, P.backHop) * PI * 0.5)); }
  P.hop = hopT; P.rootT = tr;
  if (P.shake) { P.headRoll += 0; P.shakeA = Math.sin(now / 16) * 0.2 * P.shake; P.ruffle = Math.max(P.ruffle, 0.5 * P.shake); }

  /* the head: aimed from where the body puts it */
  var Mi = instM(P), iM = mInv(Mi), hold2 = null;
  if (P.foot && P.foot.world) P.foot.at = mP(iM, P.foot.world);
  if (P.reach && P.reachK > 0.001) solveReach(sp, P, mP(iM, P.reach), P.reachPitch === undefined ? -0.6 : P.reachPitch, P.reachK);
  var kk = kin(sp, P), hcR = add(add(kk.headNom, P.neck || [0, 0, 0]), [0, (P.stretch || 0) * 0.3 * sp.H / 1.5, 0]);
  var want;
  if (P.aimRaw) want = P.aimRaw;
  else { want = aim(sp, hcR, mP(iM, P.gaze), P.eye, P.rollBias, undefined); if (P.lift) want.pitch += 0.14; }
  if (P.reach && P.reachK > 0.001) { var kq = clamp(P.reachK * 1.6, 0, 1); want = { yaw: mix(want.yaw, P.headYaw, kq), pitch: mix(want.pitch, P.headPitch, kq), roll: mix(want.roll, P.headRoll, kq) }; }
  if (P.shakeA) want.roll += P.shakeA;
  /* the quick step of the head: 60 to 100 ms from one hold to the next */
  if (fresh || reduce || !m.head) m.head = { from: want, to: want, t0: now - 1000 };
  else { var hd = m.head, moved = Math.abs(want.yaw - hd.to.yaw) + Math.abs(want.pitch - hd.to.pitch) + Math.abs(want.roll - hd.to.roll);
    if (moved > 0.02) { var cur = headNow(hd, now, sp.snap); m.head = { from: cur, to: want, t0: (P.track || P.reach || P.aimRaw || moved < 0.12) ? now - sp.snap * 0.6 : now }; } }
  var hn = headNow(m.head, now, sp.snap); P.headYaw = hn.yaw; P.headPitch = hn.pitch; P.headRoll = hn.roll;
  /* report the point the eye is on now: the held point once the head has arrived */
  if (prev && !fresh && !reduce && now - m.head.t0 < sp.snap && prev.gaze) P.gaze = lerp3(prev.gaze, P.gaze, clamp((now - m.head.t0) / sp.snap, 0, 1));
  m.pose = { root: P.root.slice(), rootT: tr, yaw: P.yaw, gaze: P.gaze.slice() }; for (name in EASE) m.pose[name] = P[name] || 0;
  m.t = now;
  return P;
}
/* ---- Act 2: a bird placed by the director (frame.aux.act.birds[side]). Root, heading, wings and voice come from there; the head is still aimed here. ---- */
var ACT_EASE = 150;
function actPose(side, B, state, aux, now, mem) {
  mem = mem || {}; if (!mem.b) mem.b = [freshB(), freshB()];
  var sp = SP[side], m = mem.b[side], reduce = !!mem.reduce, live = !reduce, seed = ((state && state.seed) | 0) || 1, fly = clamp(B.fly || 0, 0, 1), board = B.name === 'board';
  var fresh = m.t < 0 || now < m.t || now - m.t > 1500, dt = fresh ? 0 : now - m.t, note = B.note || 0, sing = B.sing || 0;
  var P = { name: B.name || 'fly', act: true, root: [B.root[0], B.root[1] + (B.heave || 0) * fly, B.root[2]], yaw: B.yaw || 0, pitch: B.pitch || 0, roll: B.roll || 0, cy: sp.H,
    lean: board ? 0.62 : 0.9 * fly + 0.3 * (B.crouch || 0) * (1 - fly), headYaw: 0, headPitch: 0, headRoll: 0, gaze: [B.gaze[0], B.gaze[1], B.gaze[2]], crest: B.crest || 0, ruffle: B.ruffle || 0, sleek: 0.5 * fly,
    tail: -0.1 * note - 0.5 * (B.crouch || 0) * (1 - fly) + 0.25 * (board ? 1 : 0), wing: fly < 0.5 ? 0.55 * Math.max(0, B.flap || 0) * (1 - 2 * fly) : 0, crouch: B.crouch || 0, blink: 0, bill: B.bill || 0, hop: 0, flip: B.flip || 0,
    eye: B.eye || 0, stretch: 0.25 * sing * (side === 0 ? 1 : 0.4), neck: null, reach: null, foot: null, ground: board ? 1 : 0, idle: null, hidden: !!B.hidden, rollBias: 0,
    fly: fly, fold: B.fold === undefined ? 0 : B.fold, arm: B.arm, hand: B.hand, sweep: B.sweep || 0, tailFan: B.tailFan || 0, tuck: B.tuck || 0 };
  if (B.arm === undefined) { P.arm = 0.55 * (B.flap || 0); P.hand = P.arm; }   /* with only the two numbers, a plain beat */
  if (B.swingK && mem.env && mem.env.spots && mem.env.spots.swing) P.root = lerp3(P.root, mem.env.spots.swing, clamp(B.swingK, 0, 1));
  /* coming into the director's hands, 150 ms from wherever the bird was */
  if (m.actOn !== true) { m.actOn = true; m.actT0 = fresh || !m.pose ? now - 1000 : now; m.actFrom = m.pose ? { root: m.pose.root.slice(), yaw: m.pose.yaw } : null; }
  var ke = reduce || !m.actFrom ? 1 : clamp((now - m.actT0) / ACT_EASE, 0, 1);
  if (ke < 1 && dist3(m.actFrom.root, P.root) < 6) { var e = ke * ke * (3 - 2 * ke), dy = P.yaw - m.actFrom.yaw; while (dy > PI) dy -= 2 * PI; while (dy < -PI) dy += 2 * PI; P.root = lerp3(m.actFrom.root, P.root, e); P.yaw = m.actFrom.yaw + dy * e; }
  P.breath = live ? 0.011 * Math.sin(now / 1000 * sp.breath * 2 * PI + side) : 0;
  P.blink = live ? blinkAt(side, seed, now) : 0;
  /* the head: aimed from where the body puts it, with the quick step of a bird's head. A singer lifts it. */
  var Mi = instM(P), iM = mInv(Mi), kk = kin(sp, P), hcR = add(kk.headNom, [0, P.stretch * 0.3 * sp.H / 1.5, 0]), want = aim(sp, hcR, mP(iM, P.gaze), P.eye, 0, undefined);
  want.yaw = clamp(want.yaw, -2.0, 2.0); want.pitch = clamp(want.pitch + 0.21 * sing + (side === 1 ? 0.08 * note : 0), -1.2, 1.1); want.roll = clamp(want.roll, -0.8, 0.8);
  if (fly > 0.5) { want.pitch += 0.12; want.yaw *= 0.8; }
  if (fresh || reduce || !m.head) m.head = { from: want, to: want, t0: now - 1000 };
  else { var hd = m.head, moved = Math.abs(want.yaw - hd.to.yaw) + Math.abs(want.pitch - hd.to.pitch) + Math.abs(want.roll - hd.to.roll);
    if (moved > 0.02) { var cur = headNow(hd, now, sp.snap); m.head = { from: cur, to: want, t0: (fly > 0.3 || sing > 0.1 || moved < 0.12) ? now - sp.snap * 0.6 : now }; } }
  var hn = headNow(m.head, now, sp.snap); P.headYaw = hn.yaw; P.headPitch = hn.pitch; P.headRoll = hn.roll;
  m.pose = { root: P.root.slice(), rootT: P.root.slice(), yaw: P.yaw, gaze: P.gaze.slice() }; for (var name in EASE) m.pose[name] = P[name] || 0;
  m.actLast = { fly: fly, fold: P.fold, arm: P.arm, hand: P.hand, sweep: P.sweep, pitch: P.pitch, roll: P.roll, tailFan: P.tailFan, tuck: P.tuck, t: now }; m.t = now;
  return P;
}
function dist3(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
/* the bird as the part should draw it now: the director's if there is one, else its own; and for 200 ms after the director lets go, the wings and the tilt die away */
function poseNow(side, state, aux, now, mem) {
  var act = aux && aux.act, B = act && act.birds ? act.birds[side] : null, m;
  if (B) return actPose(side, B, state, aux, now, mem);
  var P = pose(side, state, aux, now, mem); m = mem.b[side];
  if (m.actOn) { m.actOn = false; m.actOff = now; }
  if (m.actLast && m.actOff !== undefined && !mem.reduce) { var k = 1 - clamp((now - m.actOff) / 200, 0, 1), L = m.actLast;
    if (k > 0 && now >= m.actOff) { P.fly = L.fly * k; P.fold = L.fold; P.arm = L.arm * k; P.hand = L.hand * k; P.sweep = L.sweep; P.pitch = L.pitch * k; P.roll = L.roll * k; P.cy = SP[side].H; P.tailFan = L.tailFan * k; P.tuck = L.tuck * k; } else m.actLast = null; }
  return P;
}
function homeX(side, state) { return perchX(ownFrom(side, state || {})); }
function headNow(h, now, snap) { var u = clamp((now - h.t0) / snap, 0, 1), e = 1 - (1 - u) * (1 - u) * (1 - u); return { yaw: mix(h.from.yaw, h.to.yaw, e), pitch: mix(h.from.pitch, h.to.pitch, e), roll: mix(h.from.roll, h.to.roll, e) }; }

/* ===================================================== the part ===================================================== */
var G = null, mem = { b: [freshB(), freshB()] }, lastDbg = [null, null], lastBox = [null, null], triCount = 0, idleNow = '', pickCtx = null;
function boxOf(side, P, sk) {
  if (!P) P = { root: [0, 1.3, side === 0 ? 6.4 : -6.4], yaw: side === 0 ? PI : 0, lean: 0 };
  if (!sk) sk = skin(side, P);
  var sp = SP[side], w = sk.points, pad = { head: sp.head[2] + 0.06, body: sp.st[5][3] + 0.1, tailTip: 0.12, billTip: 0.03, footL: 0.3, footR: 0.3 }, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], k, a;
  for (k in pad) for (a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], w[k][a] - pad[k]); mx[a] = Math.max(mx[a], w[k][a] + pad[k]); }
  if (sk.open > 0.02) { var sw = FLIGHT.span[side] * sk.open * 0.8; for (a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], w.body[a] - sw); mx[a] = Math.max(mx[a], w.body[a] + sw); } }   /* the open wings */
  return { min: mn, max: mx };
}
var part = {
  name: 'birds',
  init: function (ctx) {
    var tier = ctx.tier | 0, s; G = { ctx: ctx, tier: tier, birds: [] }; triCount = 0; pickCtx = ctx;
    var eyeMesh = null, lidMesh = null;
    for (s = 0; s < 2; s++) {
      var b = build(s, tier), sp = SP[s], regs = [], i; triCount += b.triangles;
      for (i = 0; i < 16; i++) { var r = FIELD_MARKS[KEYS[s]][i]; regs.push(r ? hex(r.colour).concat(1) : [1, 1, 1, 1]); }
      var o = {};
      o.body = ctx.drawable({ mesh: ctx.mesh(b.body), material: ctx.material('feather', { regions: regs, cell: 18, streak: s === 0 ? 0.1 : 0.08 }), shadow: true, outline: false, joints: 12, xray: 'keep' });
      o.quill = ctx.drawable({ mesh: ctx.mesh(b.feathers), material: ctx.material('quill', { base: [1, 1, 1], edge: sp.edge, twoSided: true }), shadow: tier > 0, outline: false, joints: 12, xray: 'keep' });
      o.hard = ctx.drawable({ mesh: ctx.mesh(b.hard), material: ctx.material('wash', { base: [1, 1, 1], noise: 3 }), shadow: false, outline: false, joints: 12, xray: 'keep' });
      if (!eyeMesh) { eyeMesh = ctx.mesh(b.eye); lidMesh = ctx.mesh(b.lid); }
      var wsp = buildWings(s, tier), wm = ctx.mesh(wsp); o.wingTris = wsp.triangles;
      o.wings = ctx.drawable({ mesh: wm, material: ctx.material('quill', { base: [1, 1, 1], edge: sp.edge, twoSided: true }), shadow: tier > 0, outline: false, joints: 4, xray: 'keep' }); o.wings.visible = false;
      if (tier > 1) { o.smear = ctx.drawable({ mesh: wm, material: ctx.material('flat', { twoSided: true }), layer: 'clear', joints: 4, xray: 'keep' }); o.smear.visible = false; }   /* Full: one faint copy a quarter stroke behind, a painted smear */
      G.birds.push(o);
    }
    G.eyes = ctx.drawable({ mesh: eyeMesh, material: ctx.material('eye', { base: [0.07, 0.055, 0.05] }), instances: 4, xray: 'keep' });
    G.lids = ctx.drawable({ mesh: lidMesh, material: ctx.material('flat', { twoSided: true }), instances: 4, xray: 'keep' }); G.lids.visible = false;
    for (s = 0; s < 2; s++) { var bx = boxOf(s, null); ctx.pickBox(KEYS[s], bx.min, bx.max); }
  },
  update: function (frame) {
    if (!G) return false;
    var s, e, moving = false, st = frame.state, lids = 0, K = G.ctx.K, act = frame.aux && frame.aux.act;
    if (frame.jumped && !(act && act.birds)) mem.b = [freshB(), freshB()];
    mem.env = frame.env; mem.cursor = frame.cursor; mem.reduce = frame.reduce; mem.paused = frame.paused; idleNow = '';
    for (s = 0; s < 2; s++) {
      var P = poseNow(s, st, frame.aux || {}, frame.now, mem), sk = skin(s, P), o = G.birds[s], sp = SP[s], vis = !P.hidden;
      o.body.visible = o.quill.visible = o.hard.visible = vis;
      o.wings.visible = vis && sk.open > 0.02 && !!sk.wingJoints; if (o.wings.visible) { o.wings.setJoints(sk.wingJoints); o.wings.setMatrix(0, sk.M); }
      if (o.smear) { var mb = mem.b[s], dfl = mb.flapLast === undefined || !P.fly ? 0 : Math.abs((P.arm || 0) - mb.flapLast) / Math.max(1, frame.dt || 16) * 16; mb.flapLast = P.arm || 0;
        o.smear.visible = o.wings.visible && dfl > 0.12 && !frame.reduce && !!mb.wjLast;
        if (o.smear.visible) { o.smear.setJoints(mb.wjLast); o.smear.setMatrix(0, sk.M); var fc = fm(s, s === 0 ? 10 : 5); o.smear.setTint(0, [fc[0], fc[1], fc[2], 0.16 * clamp(dfl / 0.3, 0, 1)]); }
        mb.wjLast = sk.wingJoints ? (mb.wjLast && mb.wjLast !== sk.wingJoints ? (mb.wjLast.set(sk.wingJoints), mb.wjLast) : new Float32Array(sk.wingJoints)) : null; }
      o.body.setJoints(sk.joints); o.quill.setJoints(sk.joints); o.hard.setJoints(sk.joints);
      o.body.setMatrix(0, sk.M); o.quill.setMatrix(0, sk.M); o.hard.setMatrix(0, sk.M);
      o.body.setUniform('uRuffle', -0.5 + 1.0 * P.ruffle - 0.2 * P.sleek);
      var MH = mMul(sk.M, sk.head);
      for (e = 0; e < 2; e++) { var sg = e === 0 ? 1 : -1, el = eyeLocal(sp, sg), pl = [el[0] * sp.head[0] * sp.eye.out, el[1] * sp.head[1] * sp.eye.out + 0.01, el[2] * sp.head[2] * sp.eye.out], er = vis ? sp.eye.r : 0.0001;
        G.eyes.setMatrix(s * 2 + e, mC(MH, mT(pl[0], pl[1], pl[2]), mS(er, er, er)));
        var bl = P.blink || 0;
        G.lids.setMatrix(s * 2 + e, mC(MH, mT(pl[0], pl[1], pl[2]), mRY(sg > 0 ? Math.atan2(-el[2], el[0]) : Math.atan2(-el[2], el[0])), mRY(-sg * (1 - bl) * 1.9), mS(bl > 0.01 && vis ? er : 0.0001, bl > 0.01 && vis ? er : 0.0001, bl > 0.01 && vis ? er : 0.0001)));
        G.lids.setTint(s * 2 + e, hex(sp.lid).concat(1)); if (bl > 0.01) lids++; }
      lastDbg[s] = { gaze: P.gaze.slice(), pose: P.name, ruffle: P.ruffle, sleek: P.sleek, crest: P.crest, bill: P.bill, root: P.root.slice(), hop: P.hop, flip: P.flip, eye: P.eye, lean: P.lean, idle: P.idle, billTip: sk.points.billTip, head: sk.points.head, blink: P.blink,
        act: !!P.act, fly: P.fly || 0, fold: P.fold || 0, open: sk.open, quillScale: sk.quillScale, wings: o.wings.visible, yaw: P.yaw, pitch: P.pitch || 0, roll: P.roll || 0 };
      if (P.idle) idleNow = KEYS[s] + ':' + P.idle;
      var bx = boxOf(s, P, sk); lastBox[s] = bx; if (pickCtx) pickCtx.pickBox(KEYS[s], bx.min, bx.max);
    }
    G.lids.visible = lids > 0;
    moving = (!frame.reduce && !frame.paused) || !!(act && act.moving);
    return moving;
  },
  flat: function (c, frame, map) {
    var K = (G && G.ctx.K) || getK() || KD, s;
    mem.env = frame.env; mem.cursor = frame.cursor; mem.reduce = true; mem.paused = true;
    var u = Math.abs(map(1, 0)[0] - map(0, 0)[0]) + Math.abs(map(1, 0)[1] - map(0, 0)[1]) || 20;
    for (s = 0; s < 2; s++) {
      var P = pose(s, frame.state, frame.aux || {}, frame.now, { b: [freshB(), freshB()], env: frame.env, cursor: frame.cursor, reduce: true, paused: true });
      var at = map(clamp(P.root[0], -2.6, 2.6), s === 0 ? K.PERCH_Z : -K.PERCH_Z), g = map(P.gaze[0], P.gaze[2]), r = u * 0.78, F = function (i) { return FIELD_MARKS[KEYS[s]][i].colour; };
      var dx = g[0] - at[0], dy = g[1] - at[1], dl = Math.hypot(dx, dy) || 1, fx = dx / dl, fy = dy / dl;   // the figure faces where it looks
      lastDbg[s] = { gaze: P.gaze.slice(), pose: P.name, ruffle: P.ruffle, sleek: P.sleek, crest: P.crest, bill: P.bill, root: P.root.slice() };
      c.save(); c.lineWidth = 1; c.strokeStyle = '#3a2a1c';
      if (dl > r * 1.5 && P.name !== 'over') { c.save(); c.setLineDash([2, 3]); c.strokeStyle = s === 0 ? K.COL ? K.COL.robin : '#a8481f' : K.COL ? K.COL.tit : '#2f5fa8'; c.beginPath(); c.moveTo(at[0] + fx * r * 1.25, at[1] + fy * r * 1.25); c.lineTo(g[0], g[1]); c.stroke(); c.restore(); }
      c.translate(at[0], at[1]); c.rotate(Math.atan2(fy, fx)); if (fx < -0.01 || (Math.abs(fx) <= 0.01 && fy < 0)) c.scale(1, -1);
      /* side on, facing +x here: the egg, the mark, the bead */
      var k = s === 0 ? 1 : 0.86; c.scale(k, k);
      c.fillStyle = s === 0 ? F(10) : F(5); c.beginPath(); c.moveTo(-r * 0.5, -r * 0.1); c.lineTo(-r * 1.75, r * 0.32); c.lineTo(-r * 1.7, r * 0.52); c.lineTo(-r * 0.4, r * 0.3); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = s === 0 ? F(0) : F(7); c.beginPath(); c.ellipse(0, 0, r * 0.9, r * 0.68, -0.25, 0, 2 * PI); c.fill(); c.stroke();
      if (s === 0) { c.fillStyle = F(4); c.beginPath(); c.ellipse(-r * 0.05, r * 0.3, r * 0.6, r * 0.33, -0.2, 0, PI); c.fill();
        c.fillStyle = F(1); c.beginPath(); c.ellipse(r * 0.52, -r * 0.02, r * 0.46, r * 0.56, -0.5, 0, 2 * PI); c.fill();
        c.fillStyle = F(0); c.beginPath(); c.ellipse(r * 0.38, -r * 0.52, r * 0.44, r * 0.2, 0.15, PI, 2 * PI); c.fill(); }
      else { c.fillStyle = F(4); c.beginPath(); c.ellipse(-r * 0.15, -r * 0.3, r * 0.62, r * 0.3, -0.25, PI, 2 * PI); c.fill();
        c.fillStyle = F(5); c.beginPath(); c.ellipse(-r * 0.35, -r * 0.02, r * 0.5, r * 0.2, 0.2, 0, 2 * PI); c.fill();
        c.fillStyle = F(1); c.beginPath(); c.arc(r * 0.6, -r * 0.42, r * 0.46, 0, 2 * PI); c.fill(); c.stroke();
        c.fillStyle = F(0); c.beginPath(); c.ellipse(r * 0.58, -r * 0.7, r * 0.36, r * 0.17 * (1 + P.crest), 0, PI, 2 * PI); c.fill();
        c.strokeStyle = F(2); c.lineWidth = Math.max(1.5, r * 0.09); c.beginPath(); c.moveTo(r * 0.2, -r * 0.4); c.lineTo(r * 1.04, -r * 0.46); c.stroke(); c.lineWidth = 1; c.strokeStyle = '#3a2a1c'; }
      c.fillStyle = s === 0 ? F(7) : F(9); c.beginPath(); c.moveTo(r * (s === 0 ? 0.9 : 1.0), -r * 0.5); c.lineTo(r * (s === 0 ? 1.3 : 1.22), -r * 0.42); c.lineTo(r * (s === 0 ? 0.9 : 1.0), -r * 0.34); c.closePath(); c.fill();
      c.fillStyle = '#0f0c0b'; c.beginPath(); c.arc(r * 0.66, -r * 0.44, Math.max(1.4, r * 0.085), 0, 2 * PI); c.fill();
      c.fillStyle = '#fffdf8'; c.beginPath(); c.arc(r * 0.69, -r * 0.47, Math.max(0.5, r * 0.028), 0, 2 * PI); c.fill();
      c.restore();
    }
  },
  box: function (id) { var s = KEYS.indexOf(id); if (s < 0) return null; return lastBox[s] || boxOf(s, null, null); },
  dbg: function () { return { birds: [lastDbg[0] || {}, lastDbg[1] || {}], triangles: triCount, idle: idleNow, tier: G ? G.tier : -1, wingTriangles: G ? [G.birds[0].wingTris, G.birds[1].wingTris] : [0, 0] }; }
};

var BBBirds = { part: part, build: build, pose: pose, skin: skin, target: target, FIELD_MARKS: FIELD_MARKS, SPECIES: SP, idleAct: idleAct, _g: function () { return G; },
  FLIGHT: FLIGHT, wingbeat: wingbeat, buildWings: buildWings, wingGeom: wingGeom, actPose: actPose, poseNow: poseNow, homeX: homeX, TIT_LINE: TIT_LINE, WING_JOINTS: WJ };
if (typeof window !== 'undefined') { window.BBBirds = BBBirds; if (window.BBScene && window.BBScene.register) window.BBScene.register(part); }
if (typeof module !== 'undefined' && module.exports) module.exports = BBBirds;
})();
