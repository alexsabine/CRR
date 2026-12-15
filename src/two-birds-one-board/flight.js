/* Two Birds, One Board: flight.js (engineer F). Act 2: the director, the duet, the topple, the chase camera.
   Pure: no gl, no DOM, no AudioContext, no wall clock, no Math.random. Loads in Node with require(). Defines window.BBFlight.

   BBFlight.create({ seed, reduce, K }) -> A    the director. A.tick(nowMs, io) returns aux.act, the one object every part reads.
   BBFlight.duet                                the two birds' beliefs in the sky: four motifs, six syllables, exact Bayes.
   BBFlight.topple.create(pieces, o) -> T       the pieces falling over: one rigid body each, tipping about its base.
   BBFlight.chase(prev, birds, tMs, dtMs, o)    the camera that follows the pair.
   BBFlight.gait(side, tMs), .skyPos(side, tMs, out), .TIMELINE

   WHAT IS A MODEL HERE AND WHAT IS NOT. The duet is computed as written: every bar the page shows is one of its numbers.
   The topple is a small honest rule (a rod tipping about the edge of its base, half gravity, one kind of collision).
   Everything else in this file is choreography: the paths, the wings, the camera, the dome. Display only.
   The duet is in the spirit of Friston and Frith (2015), "A Duet for one". It is not their model: theirs is continuous
   (coupled Lorenz attractors heard as a sonogram, inferred by what the paper calls generalised predictive coding); this is a look-up table.
   Two steps in the duet are rules and not inference: the roll along the song book between phrases (stepA), and the singer's commit to 0.99 on its drawn motif.
   The singer sets its late echo (syllable k-1) against column k: that mistake is designed in, so that attenuation has work to do. The surprise of a listener
   out of earshot is still worked out (what it would have felt); the page greys it. D.end does not make the singer hear its last syllable (the addendum said it would;
   the last syllable is the same in every motif, so nothing turns on it). */
(function (root) {
'use strict';
var PI = Math.PI, RAD = PI / 180;
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function mix(a, b, t) { return a + (b - a) * t; }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function ss(a, b, x) { return smooth((x - a) / (b - a)); }
function bump(a, b, c, d, x) { return ss(a, b, x) * (1 - ss(c, d, x)); }
function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash(a, b) { var h = (a | 0) ^ Math.imul((b | 0) + 0x9E3779B9, 0x85EBCA6B); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15; return (h >>> 0) / 4294967296; }
function log2(x) { return Math.log(x) / Math.LN2; }
function set3(o, x, y, z) { o[0] = x; o[1] = y; o[2] = z; return o; }
function dist3(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
/* a cubic through p0 and p1 with velocities v0 and v1 (units a second), over T seconds, at u in 0..1 */
function herm(o, p0, v0, p1, v1, T, u) { u = clamp(u, 0, 1); var u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * T, c = -2 * u3 + 3 * u2, d = (u3 - u2) * T;
  for (var k = 0; k < 3; k++) o[k] = a * p0[k] + b * v0[k] + c * p1[k] + d * v1[k]; return o; }

/* ===================================================== the duet (addendum section 7) ===================================================== */
var M = 4, KS = 6, C = 6, EPS = 0.03, NEXT = 0.8, COMMIT = 0.99, PI_LISTEN = 1, PI_SING = Math.exp(-2);
var MOTIFS = [[0, 1, 3, 5, 4, 1], [0, 3, 1, 2, 4, 1], [0, 1, 5, 3, 5, 1], [0, 3, 5, 1, 2, 1]];   /* A B C D, in classes H L D U T W = 0..5 */
var Q0 = [[0.85, 0.05, 0.05, 0.05], [0.05, 0.05, 0.85, 0.05]];                                    /* the Robin starts sure of A, the Blue Tit of C */
var AM = (function () { var a = [], i, j; for (i = 0; i < M; i++) { a.push([]); for (j = 0; j < M; j++) a[i].push(j === (i + 1) % M ? NEXT : (1 - NEXT) / (M - 1)); } return a; })();
function Bl(m, k, c) { return c === MOTIFS[m][k] ? 1 - EPS : EPS / (C - 1); }                    /* (2) the fast layer: what motif m sounds like at place k */
function stepA(q) { var r = [0, 0, 0, 0], i, j; for (i = 0; i < M; i++) for (j = 0; j < M; j++) r[j] += q[i] * AM[i][j]; return r; }   /* (1) the slow layer moves on */
function predict(q, k) { var p = [], c, m, s; for (c = 0; c < C; c++) { s = 0; for (m = 0; m < M; m++) s += q[m] * Bl(m, k, c); p.push(s); } return p; }   /* (3) */
function update(q, k, c, pi) { var r = [], z = 0, m; for (m = 0; m < M; m++) { r[m] = q[m] * Math.pow(Bl(m, k, c), pi); z += r[m]; } for (m = 0; m < M; m++) r[m] /= z; return r; }   /* (5) */
function drawFrom(p, u) { var c = 0; for (var i = 0; i < p.length; i++) { c += p[i]; if (u < c) return i; } return p.length - 1; }
function ent(p) { var h = 0; for (var i = 0; i < p.length; i++) if (p[i] > 0) h -= p[i] * log2(p[i]); return h; }
function jsd(p, q) { var m = [], i; for (i = 0; i < p.length; i++) m.push((p[i] + q[i]) / 2); return Math.max(0, ent(m) - (ent(p) + ent(q)) / 2); }
function argmax(p) { var b = 0; for (var i = 1; i < p.length; i++) if (p[i] > p[b]) b = i; return b; }
function duetCreate(o) {
  o = o || {};
  var R = rng(o.seed === undefined ? 1 : o.seed), q = [(o.q0 ? o.q0[0] : Q0[0]).slice(), (o.q0 ? o.q0[1] : Q0[1]).slice()];
  var n = -1, singer = 0, motif = -1, k = 0, drawn = null, qsAt = null, classes = [], bits = [], pred = predict(q[1], 0), predWas = null, open = false;
  var history = [], gapHistory = [jsd(q[0], q[1])], pis = [PI_LISTEN, PI_LISTEN], ear = true, att = true, snap = null, D = {};
  /* The slow layer rolls on for both, the singer draws its motif from its own belief and commits to it, and sings what it predicts.
     It hears each of its own syllables one place late, at low precision. Those draws touch nobody else, so all six are made here,
     in the reference file's order (one number for the motif, then one for each syllable), and step() lets them out one at a time. */
  D.begin = function (s, opt) {
    opt = opt || {}; ear = opt.earshot !== false; att = opt.attenuate !== false; singer = s ? 1 : 0; n++;
    var l = 1 - singer, piS = att ? PI_SING : 1, i;
    q = [stepA(q[0]), stepA(q[1])];
    motif = drawFrom(q[singer], R());
    for (i = 0; i < M; i++) q[singer][i] = i === motif ? COMMIT : (1 - COMMIT) / (M - 1);
    drawn = []; qsAt = []; var qs = q[singer].slice();
    for (i = 0; i < KS; i++) { drawn.push(drawFrom(predict(qs, i), R())); if (i > 0) qs = update(qs, i, drawn[i - 1], piS); qsAt.push(qs.slice()); }
    k = 0; classes = []; bits = []; pred = predict(q[l], 0); predWas = null; open = true; snap = null;
    pis[singer] = piS; pis[l] = ear ? PI_LISTEN : 0;
    return { singer: singer, motif: motif, classes: null, drawn: drawn.slice() };
  };
  D.step = function () {
    if (!open || k >= KS) return null;
    var l = 1 - singer, c = drawn[k], pl = predict(q[l], k), b = -log2(pl[c]);                    /* (3) and (4) */
    q[singer] = qsAt[k]; q[l] = update(q[l], k, c, ear ? PI_LISTEN : 0);                           /* (5) */
    classes.push(c); bits.push(b); predWas = pl; k++; pred = k < KS ? predict(q[l], k) : pl; snap = null;
    return { k: k - 1, c: c, pred: pl, bits: b, qSinger: q[singer].slice(), qListener: q[l].slice(), slip: c !== MOTIFS[motif][k - 1] };
  };
  D.end = function () {
    if (!open) return null;
    while (k < KS) D.step();
    var gap = jsd(q[0], q[1]), l = 1 - singer, off = 0, i; for (i = 0; i < KS; i++) if (classes[i] !== MOTIFS[motif][i]) off++;
    var h = { phrase: n, singer: singer, motif: motif, classes: classes.slice(), bits: bits.slice(), gap: gap, guess: argmax(q[l]), kept: argmax(q[singer]) === motif, slips: off, ear: ear };
    history.push(h); if (history.length > 4) history.shift(); gapHistory.push(gap); if (gapHistory.length > 64) gapHistory.shift(); open = false; snap = null;
    return { classes: h.classes, bits: h.bits, gap: gap, guess: h.guess, kept: h.kept, slips: off, ear: ear };
  };
  D.snapshot = function () {
    if (snap) return snap;
    snap = { phrase: n, singer: singer, listener: 1 - singer, motif: motif, k: k, classes: classes.slice(), pred: pred.slice(), predWas: predWas ? predWas.slice() : null, came: classes.length ? classes[classes.length - 1] : -1,
      bits: bits.slice(), q: [q[0].slice(), q[1].slice()], gap: jsd(q[0], q[1]), gapHistory: gapHistory.slice(), history: history.slice(), pi: pis.slice(), earshot: ear, attenuate: att, open: open };
    return snap;
  };
  D.phrases = function () { return n + (open ? 0 : 1); };
  return D;
}
var duet = { M: M, K: KS, C: C, CLASSES: ['H', 'L', 'D', 'U', 'T', 'W'], NAMES: ['high', 'low', 'fall', 'rise', 'trill', 'warble'], MOTIFS: MOTIFS, MOTIF_NAMES: ['A', 'B', 'C', 'D'],
  EPS: EPS, NEXT: NEXT, PI_LISTEN: PI_LISTEN, PI_SING: PI_SING, COMMIT: COMMIT, Q0: Q0, A: AM, B: Bl, create: duetCreate, jsd: jsd, predict: predict, update: update, stepA: stepA };

/* ===================================================== the topple (addendum 6.3) ===================================================== */
/* Heights and base radii of the six kinds, as scene.js has them (test-scene.js checks the two tables are the same). */
var PIECE_H = [0, 0.77, 1.09, 1.25, 0.96, 1.44, 1.60], PIECE_R = [0, 0.28, 0.34, 0.34, 0.34, 0.38, 0.38];
var GRAV = 327 * 0.5;                       /* 9.81 m s^-2 at 3 cm a unit, at half strength: a stated licence, so the fall can be followed by eye */
var MU = 0.45, MU_TIP = 0.12, DT = 1 / 120, CARRY = 1.1, OUT_V = 9;   /* CARRY: how much of the wing's speed a piece keeps along the board once it is down */
var BOARD = { x0: -6.1, x1: 4.4, z0: -4.4, z1: 4.4 };   /* the slab, as scene.js has it */
function sqX(s) { return (s & 7) - 3.5; } function sqZ(s) { return 3.5 - (s >> 3); }
function toppleCreate(pieces, o) {
  o = o || {}; var K = o.K || {}, R = rng((o.seed === undefined ? 1 : o.seed) ^ 0x70991e), floorY = K.FLOOR_Y === undefined ? -5 : K.FLOOR_Y, cageR = K.CAGE_R || 11, archHW = o.archHW || 4.3;
  var P = [], byId = {}, out = new Array(32), ev = [], T = {}, acc = 0, i;
  for (i = 0; i < 32; i++) out[i] = undefined;
  for (i = 0; i < pieces.length; i++) { var p = pieces[i], kind = p.kind || 1, b = { id: p.id, kind: kind, side: p.side | 0, h: p.h || PIECE_H[kind], r: p.r || PIECE_R[kind], x: p.x, y: 0, z: p.z, hx: p.x, hz: p.z,
    vx: 0, vy: 0, vz: 0, dx: 1, dz: 0, ang: 0, w: 0, spin: 0, yaw: p.side ? PI : 0, ph: 0, sc: 1, bounced: false, fadeT: 0, hit: {}, px: 0, pz: 0, out: false, m: new Float32Array(16), order: i };   /* ph: 0 stand, 1 tipping past the point of no return, 2 lying, 3 in the air, 4 on the cage floor, 5 out through the arch, 6 gone */
    b.alpha = Math.atan(b.r / (b.h / 2)); P.push(b); byId[p.id] = b; }
  function mat(b) {   /* T(pivot) . R(axis, ang) . T(-r dir) . RY(spin) . RY(yaw) . S(sc): the piece turns about the edge of its base on the side it falls toward */
    var m = b.m, c = Math.cos(b.ang), s = Math.sin(b.ang), dx = b.dx, dz = b.dz, t = 1 - c, ax = dz, az = -dx;
    /* rotation by ang about the horizontal axis (dz, 0, -dx): it carries +y toward (dx, 0, dz) */
    var r00 = t * ax * ax + c, r01 = -s * az, r02 = t * ax * az, r10 = s * az, r11 = c, r12 = -s * ax, r20 = t * ax * az, r21 = s * ax, r22 = t * az * az + c;
    var a = b.yaw + b.spin, cy = Math.cos(a), sy = Math.sin(a), k = b.sc;
    /* columns of R . RY(a): RY maps x -> (cy, 0, -sy), z -> (sy, 0, cy) */
    m[0] = (r00 * cy - r02 * sy) * k; m[1] = (r10 * cy - r12 * sy) * k; m[2] = (r20 * cy - r22 * sy) * k; m[3] = 0;
    m[4] = r01 * k; m[5] = r11 * k; m[6] = r21 * k; m[7] = 0;
    m[8] = (r00 * sy + r02 * cy) * k; m[9] = (r10 * sy + r12 * cy) * k; m[10] = (r20 * sy + r22 * cy) * k; m[11] = 0;
    var ox = -dx * b.r, oz = -dz * b.r;
    m[12] = b.x + dx * b.r + r00 * ox + r02 * oz; m[13] = b.y + r10 * ox + r12 * oz; m[14] = b.z + dz * b.r + r20 * ox + r22 * oz; m[15] = 1;
    return m;
  }
  /* a push at three quarters of the height: it sets the piece turning, and shoves it a little. jitter: up to 20 degrees and 15 per cent, from the seed */
  T.strike = function (id, dir, speed, exact) {
    var b = byId[id]; if (!b || b.ph >= 5) return false;
    var l = Math.hypot(dir[0], dir[1]) || 1, dx = dir[0] / l, dz = dir[1] / l;
    var carry = exact ? 0.15 : CARRY;   /* a wing carries a piece along; a falling neighbour mostly just tips it */
    if (!exact) { var a = (R() * 2 - 1) * 20 * RAD, ca = Math.cos(a), sa = Math.sin(a), nx = dx * ca - dz * sa; dz = dx * sa + dz * ca; dx = nx; speed *= 1 + (R() * 2 - 1) * 0.15; }
    if (b.ph === 0) {
      if (b.ang > 0.01) { var w0 = b.w; b.w = Math.max(0, w0 * (b.dx * dx + b.dz * dz)) + speed / (0.75 * b.h); } else b.w = speed / (0.75 * b.h);
      b.dx = dx; b.dz = dz; b.px += dx * speed * carry; b.pz += dz * speed * carry;
    } else if (b.ph === 1) { b.w += speed / (0.75 * b.h) * Math.max(0, b.dx * dx + b.dz * dz); b.px += dx * speed * carry; b.pz += dz * speed * carry; }
    else if (b.ph === 2 || b.ph === 4) { b.vx += dx * speed * CARRY; b.vz += dz * speed * CARRY; }
    ev.push({ name: 'knock', id: id, rate: 1.25 - 0.45 * (b.h - 0.77) / 0.83 });
    return true;
  };
  function leaveBoard(b) { return b.x < BOARD.x0 || b.x > BOARD.x1 || b.z < BOARD.z0 || b.z > BOARD.z1; }
  function slide(b, mu, dt) { var v = Math.hypot(b.vx, b.vz); if (v <= 0) return 0; var nv = Math.max(0, v - mu * GRAV * dt), k = nv / v;
    /* a lying piece is a cylinder: the part of its going that is across its length rolls it */
    if (b.ph === 2 || b.ph === 4) b.spin += (b.vx * b.dz - b.vz * b.dx) / Math.max(0.2, b.r) * dt * 0.5;
    b.x += b.vx * dt; b.z += b.vz * dt; b.vx *= k; b.vz *= k; if (nv < 0.04) { b.vx = b.vz = 0; nv = 0; } return nv; }
  function one(dt) {
    var i, j, b;
    for (i = 0; i < P.length; i++) { b = P[i];
      if (b.ph === 0) {
        if (b.w !== 0 || b.ang > 0) {   /* rocking on the edge of its base: under the tipping angle gravity brings it back */
          b.w += 1.5 * GRAV / b.h * Math.sin(b.ang - b.alpha) * dt; b.ang += b.w * dt;
          if (b.ang <= 0) { b.ang = 0; b.w = 0; b.px = b.pz = 0; } else if (b.ang >= b.alpha && b.w > 0) { b.ph = 1; }
        }
      } else if (b.ph === 1) {
        b.w += 1.5 * GRAV / b.h * Math.sin(b.ang - b.alpha) * dt; b.ang += b.w * dt; slide(b, MU_TIP, dt);
        /* the domino: its top comes down on a standing neighbour along the line of its fall */
        var tx = b.x + b.dx * (b.r + b.h * Math.sin(b.ang)), tz = b.z + b.dz * (b.r + b.h * Math.sin(b.ang)), ty = b.h * Math.cos(b.ang);
        for (j = 0; j < P.length; j++) { var n = P[j]; if (n === b || n.ph !== 0 || b.hit[n.id] || n.y !== 0) continue;
          if (ty < n.h && Math.hypot(tx - n.x, tz - n.z) < n.r + 0.12) { b.hit[n.id] = 1; T.strike(n.id, [b.dx, b.dz], Math.sqrt(0.6) * b.w * b.h * 0.75, true); b.w *= 0.6; } }
        if (b.ang >= PI / 2) { b.ang = PI / 2; b.ph = 2; b.vx += b.px + b.dx * b.w * b.h * 0.12; b.vz += b.pz + b.dz * b.w * b.h * 0.12; b.px = b.pz = 0; b.w = 0; ev.push({ name: 'topple', id: b.id, rate: 1.25 - 0.45 * (b.h - 0.77) / 0.83 }); }
        else if (leaveBoard(b)) { b.ph = 3; b.vx += b.px; b.vz += b.pz; b.px = b.pz = 0; over(b); }
      } else if (b.ph === 2) { slide(b, MU, dt); if (leaveBoard(b)) { b.ph = 3; b.w = 2.5; over(b); } }
      else if (b.ph === 3 || b.ph === 5) {
        b.vy -= GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.ang += b.w * dt; b.spin += 1.5 * dt;
        if (b.ph === 3) {
          var open = b.out;
          if (open && b.x > cageR - 0.2) { b.ph = 5; if (ev.drops === undefined) ev.drops = 0; if (ev.drops++ < 4) ev.push({ name: 'drop', id: b.id }); }
          else if (!open) wall(b);
          if (b.ph === 3 && b.y <= floorY) { b.y = floorY; b.ang = PI / 2; b.w = 0;
            if (!b.bounced && b.vy < -4) { b.vy = -b.vy * 0.25; b.bounced = true; b.vx *= 0.7; b.vz *= 0.7; ev.push({ name: 'knock', id: b.id, rate: 0.8 }); } else { b.vy = 0; b.ph = 4; } }
        } else if (b.y < -60) { b.fadeT += dt; b.sc = Math.max(0, 1 - b.fadeT / 0.4); if (b.sc <= 0) b.ph = 6; }   /* into the cloud: it grows small and is gone */
      } else if (b.ph === 4) {
        if (b.out) { b.vx = Math.max(b.vx, OUT_V); b.x += b.vx * dt; b.z = clamp(b.z + b.vz * dt, -(archHW - b.r), archHW - b.r); b.spin += b.vx / b.r * dt * 0.5; } else slide(b, MU, dt);
        var open2 = b.out;
        if (open2 && b.x > cageR - 0.2) { b.ph = 5; b.w = 3; if (ev.drops === undefined) ev.drops = 0; if (ev.drops++ < 4) ev.push({ name: 'drop', id: b.id }); } else if (!open2) wall(b);
      }
    }
  }
  /* over the +x edge, toward the open arch, faster than 9 units a second: it will go out. (A licence: on the cage floor such a piece keeps its going as far as the sill.) */
  function over(b) { b.out = b.x > BOARD.x1 && b.vx > OUT_V && Math.abs(b.z) < archHW - b.r; }
  function wall(b) { var rr = Math.hypot(b.x, b.z), lim = cageR - 0.7; if (rr > lim) { var nx = b.x / rr, nz = b.z / rr, vn = b.vx * nx + b.vz * nz; b.x = nx * lim; b.z = nz * lim; if (vn > 0) { b.vx -= 1.3 * vn * nx; b.vz -= 1.3 * vn * nz; } } }
  T.step = function (dtMs) { acc += Math.max(0, dtMs) / 1000; var n = 0; while (acc >= DT - 1e-9 && n < 600) { one(DT); acc -= DT; n++; } if (n >= 600) acc = 0; };
  T.poses = function () { for (var i = 0; i < P.length; i++) { var b = P[i]; out[b.id] = b.ph === 6 ? null : mat(b); } return out; };
  T.count = function () { var c = { standing: 0, lying: 0, gone: 0, moving: 0 }, i, b; for (i = 0; i < P.length; i++) { b = P[i];
    if (b.ph === 0) c.standing++; else if (b.ph >= 5) c.gone++; else c.lying++;
    if ((b.ph === 0 && (b.w !== 0 || b.ang > 0)) || b.ph === 1 || b.ph === 3 || b.ph === 5 || ((b.ph === 2 || b.ph === 4) && (b.vx !== 0 || b.vz !== 0))) c.moving++; }
    return c; };
  T.atRest = function () { return T.count().moving === 0; };
  T.events = function () { var e = ev.slice(); ev.length = 0; return e; };
  T.bodies = function () { return P; };
  /* the way home (mode return): u in 0..1 for the whole set; each piece rises from where it lies, or from the cloud under the arch, along an arc to its
     square, upright by 70 per cent of the way, 40 ms after the one before it. Returns how many have been set down. */
  var home0 = null;
  T.homing = function (tMs, span) {
    var i, b, each = Math.max(200, span - 40 * (P.length - 1)), down = 0;
    if (!home0) { home0 = []; for (i = 0; i < P.length; i++) { b = P[i]; var gone = b.ph >= 5; home0.push({ x: gone ? cageR + 1 : b.x, y: gone ? -14 : b.y, z: gone ? clamp(b.z, -3, 3) : b.z, ang: gone ? PI / 2 : b.ang, spin: b.spin, sc: gone ? 0 : 1 }); } }
    for (i = 0; i < P.length; i++) { b = P[i]; var h = home0[i], u = clamp((tMs - 40 * i) / each, 0, 1), e = smooth(u), up = smooth(u / 0.7);
      b.x = mix(h.x, b.hx, e); b.z = mix(h.z, b.hz, e); b.y = mix(h.y, 0, e) + (2.2 + 0.25 * Math.abs(h.y)) * 4 * u * (1 - u) * (1 - 0.3 * u);
      b.ang = h.ang * (1 - up); b.spin = h.spin * (1 - up); b.sc = mix(h.sc, 1, smooth(u * 3)); b.ph = u >= 1 ? 0 : 3; b.w = b.vx = b.vy = b.vz = 0; if (u >= 1) { b.y = 0; b.ang = 0; b.spin = 0; down++; } }
    return down;
  };
  return T;
}
function piecesOf(state) { var out = [], ps = (state && state.pieces) || [], i; for (i = 0; i < ps.length; i++) { var p = ps[i]; if (!p.alive || p.square < 0) continue; out.push({ id: p.id, kind: p.type, side: p.side, sq: p.square, x: sqX(p.square), z: sqZ(p.square), h: PIECE_H[p.type], r: PIECE_R[p.type] }); }
  out.sort(function (a, b) { return (a.sq & 7) - (b.sq & 7) || (a.sq >> 3) - (b.sq >> 3); }); return out; }

/* ===================================================== flight: gait, wings, paths ===================================================== */
var FLIGHT = { hz: [11, 13], span: [3.3, 2.8], tit: { flap: 300, bound: 200 }, robin: { flap: 550, bound: 120 } };
var CEN = [1.27, 0.9];   /* how far the middle of each body is above the point between its feet (birds.js SPECIES[].H) */
/* The Blue Tit flies in bursts, 300 ms of wings and 200 ms shut, rising and falling with each. The Robin flies direct, with a short glide on half-open wings.
   Both timings are from memory of how each bird looks in the air (unverified). k is how far into the bound the wings are, lift the path's rise and fall. */
function gait(side, tMs) {
  var g = side ? FLIGHT.tit : FLIGHT.robin, per = g.flap + g.bound, p = ((tMs % per) + per) % per, ramp = side ? 45 : 50, k, a;
  if (p < g.flap) k = Math.max(1 - ss(0, ramp, p), ss(g.flap - ramp, g.flap, p)); else k = 1;
  a = p < g.flap ? -PI / 2 + PI * p / g.flap : PI / 2 + PI * (p - g.flap) / g.bound;
  return { mode: p >= g.flap ? 'bound' : 'cruise', k: k, lift: (side ? 0.3 : 0.06) * Math.sin(a) };
}
/* the wingbeat lives in birds.js (BBBirds.wingbeat). In Node it is found by require; with no birds.js at all (the --stub build) a plain beat stands in. */
var Birds = null;
function birdsLib() { if (Birds) return Birds; Birds = root.BBBirds || null; if (!Birds && typeof require === 'function' && typeof module !== 'undefined') { try { Birds = require('./birds.js'); } catch (e) { Birds = null; } } return Birds; }
function wingbeat(side, tMs, o) {
  var L = birdsLib(); if (L && L.wingbeat) return L.wingbeat(side, tMs, o);
  var p = (tMs * FLIGHT.hz[side] / 1000) % 1, f = p < 0.55 ? Math.cos(PI * p / 0.55) : -Math.cos(PI * (p - 0.55) / 0.45), b = o && o.mode === 'bound' ? (o.k === undefined ? 1 : o.k) * (side ? 1 : 0.5) : 0;
  return { arm: 0.6 * f, hand: 0.6 * f, sweep: 0, fold: b, flap: f, down: p < 0.55, heave: 0, pitch: 0.1 };
}
var W_SKY = 2 * PI / 26000, SKY_C = [0, 40.5, 0], TIT_LAG = 0.84, CHASE_EL = -2.5 * RAD, CHASE_SWING = 0.3, CHASE_DROP = -0.4;
/* The paths in the sky: two rings about the open cage. The addendum set the Blue Tit 2.3 radians round from the Robin, which puts them up to 55 units apart
   and makes each a speck. Here it follows 0.78 radians behind, 19 to 26 units away, so both stay large in the picture. The rest is the addendum's. */
function skyPos(side, t, o) {
  o = o || [0, 0, 0]; var a = W_SKY * t;
  if (side === 0) return set3(o, SKY_C[0] + 30 * Math.cos(a), SKY_C[1] + 4 * Math.sin(2 * a) + gait(0, t).lift, SKY_C[2] + 24 * Math.sin(a));
  a -= TIT_LAG; return set3(o, SKY_C[0] + 26 * Math.cos(a), SKY_C[1] + 3.5 * Math.sin(2 * a + 1.1) + 3 + gait(1, t).lift, SKY_C[2] + 22 * Math.sin(a));
}
function skyVel(side, t, o) { var a = skyPosS(side, t - 8, [0, 0, 0]), b = skyPosS(side, t + 8, [0, 0, 0]); return set3(o || [0, 0, 0], (b[0] - a[0]) / 0.016, (b[1] - a[1]) / 0.016, (b[2] - a[2]) / 0.016); }
function skyPosS(side, t, o) { var a = W_SKY * t; if (side === 0) return set3(o, SKY_C[0] + 30 * Math.cos(a), SKY_C[1] + 4 * Math.sin(2 * a), SKY_C[2] + 24 * Math.sin(a)); a -= TIT_LAG; return set3(o, SKY_C[0] + 26 * Math.cos(a), SKY_C[1] + 3 + 3.5 * Math.sin(2 * a + 1.1), SKY_C[2] + 22 * Math.sin(a)); }   /* without the bounding, for joins */

/* The camera that follows the pair. Pure, given prev (what it returned last, or null). o.aspect is the picture's width over height.
   It stands outside the birds' ring at their own height and looks in across them, a little upward: the pair is seen from the side, the deep sky fills the
   upper half, and the open crown of the cage lies below and beyond them. It swings slowly from a little ahead of the pair to a little behind. */
function chase(prev, birds, tMs, dtMs, o) {
  o = o || {}; var fov = 42 * RAD, asp = o.aspect || 820 / 465, a = birds[0].root || birds[0], b = birds[1].root || birds[1];
  var half = Math.min(fov / 2, Math.atan(Math.tan(fov / 2) * asp)), sep = dist3(a, b), want = clamp(0.5 * sep / Math.tan(half) * 1.3, 14, asp < 1 ? 96 : 40);
  var c = prev && prev.fov ? prev : { pos: [0, 0, 0], at: [0, 0, 0], up: [0, 1, 0], fov: fov, len: want, fresh: true }, k;
  var ka = c.fresh ? 1 : 1 - Math.exp(-dtMs / 600), kl = c.fresh ? 1 : 1 - Math.exp(-dtMs / 900);
  /* the aim: the midpoint through a 600 ms low-pass, led by the pair's own (smoothed) velocity so that fast birds are not left out of the picture */
  if (c.fresh || !c.f) { c.f = [0, 0, 0]; c.v = [0, 0, 0]; c.pm = [0, 0, 0]; }
  var kv = c.fresh ? 0 : 1 - Math.exp(-dtMs / 250), lead = o.lead === undefined ? 0.9 : o.lead;
  for (k = 0; k < 3; k++) { var mid = (a[k] + b[k]) / 2 + (k === 1 ? CHASE_DROP : 0); if (c.fresh) { c.f[k] = mid; c.pm[k] = mid; }
    if (dtMs > 0) c.v[k] += ((mid - c.pm[k]) / dtMs * 1000 - c.v[k]) * kv; c.pm[k] = mid;
    c.f[k] += (mid - c.f[k]) * ka; c.at[k] = c.f[k] + c.v[k] * 0.6 * lead; }
  if (want > c.len && !c.fresh) kl = 1 - Math.exp(-dtMs / 300);   /* it backs off faster than it closes in, so a bird that pulls away is not lost off the edge */
  c.len += (want - c.len) * kl; c.fresh = false;
  /* outward from the middle of the ring, taken from the path itself (not from the birds as they happen to be), so it is steady while they are still climbing out */
  var ts = Math.max(0, tMs), p0 = skyPosS(0, ts, [0, 0, 0]), p1 = skyPosS(1, ts, [0, 0, 0]);
  var th = Math.atan2((p0[2] + p1[2]) / 2 - SKY_C[2], (p0[0] + p1[0]) / 2 - SKY_C[0]) + (o.yaw0 || 0) + CHASE_SWING * Math.sin(2 * PI * ts / 41000 + 0.5), el = CHASE_EL;
  set3(c.pos, c.at[0] + c.len * Math.cos(el) * Math.cos(th), c.at[1] + c.len * Math.sin(el), c.at[2] + c.len * Math.cos(el) * Math.sin(th));
  return c;
}

/* ===================================================== the script's clock (addendum 4.1, 4.3) ===================================================== */
var TIMELINE = { park: 32600, ascent: 8000, release: 7000, 'return': 3600,
  calls: [{ t: 1500, who: 0, id: 'R10' }, { t: 2300, who: 0, id: 'R10' }, { t: 2900, who: 1, id: 'B9' }],
  lines: [{ t: 4500, slot: 2000, who: 1, id: 'B9' }, { t: 6500, slot: 2300, who: 0, id: 'R9a' }, { t: 8800, slot: 1900, who: 1, id: 'B9' }, { t: 10700, slot: 2600, who: 0, id: 'R1' },
    { t: 13300, slot: 2000, who: 1, id: 'B1' }, { t: 15300, slot: 1700, who: 1, id: 'B7' }, { t: 17000, slot: 2300, who: 0, id: 'R8' }, { t: 19300, slot: 1800, who: 1, id: 'B9' },
    { t: 21100, slot: 2200, who: 0, id: 'R6' }, { t: 23300, slot: 2000, who: 1, id: 'B3' }, { t: 25300, slot: 2000, who: 0, id: 'R7' }, { t: 27300, slot: 1900, who: 1, id: 'B1' },
    { t: 29200, slot: 2100, who: 0, id: 'R9b' }, { t: 31300, slot: 1300, who: 1, id: 'B10' }],
  human: { hover: [11500, 16200], back: [16200, 16800], move: [17000, 17500], press: 17700 } };
var NOM_LEN = [[240, 300, 260, 240, 340, 320], [170, 160, 160, 160, 300, 220]], NOM_GAP = [55, 54];   /* the nominal lengths of the six classes, as song.js has them */
function songPlan(side, id, classes, seed, slot) {
  var S = root.BBSong, p = null;
  if (!S && typeof require === 'function' && typeof module !== 'undefined') { try { S = require('./song.js'); } catch (e) { S = null; } }
  try { if (S) p = classes ? S.fromClasses(side, classes, seed) : S.phrase(id, seed); } catch (e2) { p = null; }
  if (p && p.marks && p.marks.length) return p;
  if (classes) { var t = 0, marks = [], i; for (i = 0; i < classes.length; i++) { marks.push({ t: t, d: NOM_LEN[side][classes[i]], c: classes[i] }); t += NOM_LEN[side][classes[i]] + (i < classes.length - 1 ? NOM_GAP[side] + 5 : 0); } return { side: side, id: id, seed: seed, dur: t, marks: marks, nominal: true }; }
  var d = Math.max(200, (slot || 1600) - 400); return { side: side, id: id, seed: seed, dur: d, marks: [{ t: 0, d: d, c: -1 }], nominal: true };
}

/* ===================================================== the director ===================================================== */
var PARK_O = [-560, -300, 0];
var PERCH = [[-560, -237.8, 1.5], [-560, -237.8, -1.5]], PERCH_YAW = [PI / 2 + 0.6, PI / 2 - 0.6], PARK_TABLE = [-400, -275, 38];
var SWEEP = [[[-3.6, 3.0], [3.75, 3.0], [3.3, 1.2], [-1.6, 0.6]], [[3.6, -3.0], [-3.75, -3.0], [-3.3, -1.2], [1.6, -0.6]]];
var OUTW = 0.25, WING_V = [26, 17], WIND = [0.3, 0.9];
var SWING = [2.6, 6.0, -7.6];   /* where the swing's bar hangs at rest (world.js layout: pivot less its length) */
function polyAt(P, u, o) { var L = [], tot = 0, i; for (i = 0; i < P.length - 1; i++) { L.push(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1])); tot += L[i]; }
  var d = clamp(u, 0, 1) * tot; for (i = 0; i < L.length; i++) { if (d <= L[i] || i === L.length - 1) { var f = clamp(d / L[i], 0, 1); o[0] = mix(P[i][0], P[i + 1][0], f); o[1] = mix(P[i][1], P[i + 1][1], f); return o; } d -= L[i]; } return o; }
function sweepPos(side, tMs, o) { var u = clamp((tMs - 1100) / 1800, 0, 1); return polyAt(SWEEP[side], u * u * (3 - 2 * u) * 0.35 + u * 0.65, o); }
function newBird() { return { name: 'perch', root: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, fly: 0, flap: 0, fold: 1, tailFan: 0, gaze: [0, 0, 0], eye: 0, bill: 0, crest: 0, ruffle: 0, crouch: 0, arm: 0, hand: 0, sweep: 0, heave: 0, sing: 0, note: 0, flip: 0, tuck: 0, swingK: 0, hidden: false }; }

function create(o) {
  o = o || {}; var K = o.K || (root.BBCore && root.BBCore.K) || {}, seed = (o.seed | 0) || 1, reduce = !!o.reduce;
  var PERCH_Y = K.PERCH_Y === undefined ? 1.3 : K.PERCH_Y, PERCH_Z = K.PERCH_Z === undefined ? 6.4 : K.PERCH_Z;
  var A = { mode: 'cage' }, t = 0, last = null, ev = [], lineI = -1, callI = 0, slowHeld = false;
  var D = duetCreate({ seed: seed }), T = null, simT = 0, gustDone = false, struck = null, lastKnock = -1e9, lastSet = -1e9, setDown = 0;
  var sky = { state: 'gap', until: 900, singer: 0, plan: null, t0: 0, k: 0, low: 0, verse: false, phrases: 0, stepWant: 0, turn: 0 };
  var sing = { side: 0, id: '', t0: 0, dur: 0, marks: [], k: -1 }, singOn = false, cam = { pos: [0, 0, 0], at: [0, 0, 0], up: [0, 1, 0], fov: 32 * RAD, k: 1 }, ch = null, chT = 0;
  var act = { mode: 'cage', t: 0, park: 0, veil: 0, sky: 0, camera: null, cut: false, birds: null, pieces: null, dome: 0, line: -1, lineEnd: 0, sing: null, duet: null, noShadow: false, moving: false, hold: false };
  var birds = [newBird(), newBird()], birdArr = [birds[0], birds[1]], pcs = { m: null, k: 0 }, home = [[0, PERCH_Y, PERCH_Z], [0, PERCH_Y, -PERCH_Z]], ret = null, wasShot = 'arch', flags = { tick: false, dome: false, tk: [false, false], fl: 0, intro: false, wing: false };
  var tmpA = [0, 0, 0], tmpB = [0, 0, 0], tmpC = [0, 0, 0], fq = [0, 0, 0], p2 = [0, 0];
  function emit(e) { ev.push(e); }
  function park() { return root.BBPark || null; }
  function perchOf(s) { var P = park(); return P && P.SPOTS && P.SPOTS.perch ? P.SPOTS.perch[s] : PERCH[s]; }
  /* On the branch the two sit turned to each other, a quarter turn from the camera's line, so each is seen in profile with its bill and breast showing;
     the park's own perchYaw has them facing the table with their backs to the eye (recorded for the integrator). */
  function perchYaw(s) { return s === 0 ? PI - 0.3 : 0.3; }
  function setHome(state) { var L = birdsLib(), s; for (s = 0; s < 2; s++) { var x = 0; try { if (L && L.homeX && state) x = L.homeX(s, state); } catch (e) { x = 0; } home[s][0] = x; } }

  /* ---- where each bird is: pure functions of the mode clock ---- */
  var DIR = (function () { var d = [0 - PERCH[0][0], 8 - PERCH[0][1], 0], l = Math.hypot(d[0], d[1]); return [d[0] / l, d[1] / l, 0]; })();
  function ascentS(tm) { if (tm <= 900) return 0; var a = Math.min(tm, 3000), u = (a - 900) / 2100, s = 22 * (a - 900) / 1000 + 108 * 2.1 * (u * u * u - u * u * u * u / 2); if (tm > 3000) s += 130 * (tm - 3000) / 1000; return s; }
  function ascentPos(s, tm, o) {
    var P0 = perchOf(s), lead = s === 0 ? 1.6 : 0, zs = s === 0 ? 1 : -1, tl = s === 0 ? 420 : 300, k;
    var PA = set3(tmpA, P0[0] + DIR[0] * (5 + lead), P0[1] + DIR[1] * (5 + lead) + 2.0, P0[2] + zs * 2.3), VA = set3(tmpB, DIR[0] * 22, DIR[1] * 22, 0);
    if (tm <= tl) return set3(o, P0[0], P0[1], P0[2]);
    if (tm <= 900) return herm(o, P0, [0, 7, 0], PA, VA, (900 - tl) / 1000, (tm - tl) / (900 - tl));
    var E = s === 0 ? [home[0][0], PERCH_Y + 5.5, PERCH_Z + 6] : SWING, VE = s === 0 ? [0, -11, -6] : [0, 0, 0], D0 = s === 0 ? [37, 15.5, 12.5] : [35, 17.5, -12], VD = s === 0 ? [-30, -3.5, 1.5] : [-27, -3, 1], tE = s === 0 ? 7000 : 6500;
    if (tm >= 5000) return herm(o, D0, VD, E, VE, (tE - 5000) / 1000, (tm - 5000) / (tE - 5000));
    var tb = Math.min(tm, 3400), sB = ascentS(tb), wv = 2.0 * Math.sin(2 * PI * sB / 170) * smooth(sB / 25),   /* both weave the same way, so the two roads never cross */ g = gait(s, tb), up = g.lift * smooth(sB / 30);
    set3(o, PA[0] + DIR[0] * sB - DIR[1] * up * 0, PA[1] + DIR[1] * sB + up + 0.02 * sB, PA[2] + wv);
    if (tm <= 3400) return o;
    var P3 = [o[0], o[1], o[2]], V3 = [DIR[0] * 130, DIR[1] * 130 + 2.6, 0]; return herm(o, P3, V3, D0, VD, 1.6, (tm - 3400) / 1600);   /* under the cloud, unseen */
  }
  function releasePos(s, tm, o) {
    var H = home[s], tk = s === 0 ? 3120 : 3000, W0 = SWEEP[s][0], zs = s === 0 ? 1 : -1;
    if (tm <= 500) return set3(o, H[0], H[1], H[2]);
    if (tm <= 1100) { var u = smooth((tm - 500) / 600); return set3(o, mix(H[0], W0[0], u), mix(H[1], 0, u) + 1.3 * Math.sin(u * PI), mix(H[2], W0[1], u)); }
    if (tm <= tk + 160) { sweepPos(s, tm, p2); var run = bump(1100, 1250, 2850, 2950, tm); return set3(o, p2[0], 0.11 * Math.abs(Math.sin(tm * PI / 105)) * run, p2[1]); }
    sweepPos(s, 2900, p2); var B0 = [p2[0], 0, p2[1]], U = [1.6 * zs, 31 + (s ? 2 : 0), 1.2 * zs], VU = [0, 21, 0];
    if (tm <= 4700) return herm(o, B0, [0, 9, 0], U, VU, (4700 - tk - 160) / 1000, (tm - tk - 160) / (4700 - tk - 160));
    return herm(o, U, VU, skyPosS(s, 0, tmpA), skyVel(s, 0, tmpB), 2.3, (tm - 4700) / 2300);
  }
  function returnPos(s, tm, o) {
    var zs = s === 0 ? 1 : -1, U = [1.0 * zs, 30 + (s ? 1.5 : 0), 2.4 * zs], VU = [0, -24, 0], H = home[s];
    if (tm <= 1400) return herm(o, ret.p[s], ret.v[s], U, VU, 1.4, tm / 1400);
    return herm(o, U, VU, H, [0, -1.5, 0], 1.3, (tm - 1400) / 1300);
  }
  function posAt(mode, s, tm, o) { return mode === 'ascent' ? ascentPos(s, tm, o) : mode === 'release' ? releasePos(s, tm, o) : mode === 'return' ? returnPos(s, tm, o) : skyPos(s, tm, o); }
  /* heading, climb and bank from the path itself */
  function fly(B, mode, s, tm, wm, wk, yawHold) {
    var a = posAt(mode, s, tm - 12, fq), ax = a[0], ay = a[1], az = a[2], b = posAt(mode, s, tm + 12, fq), vx = (b[0] - ax) / 0.024, vy = (b[1] - ay) / 0.024, vz = (b[2] - az) / 0.024, sp = Math.hypot(vx, vz);
    posAt(mode, s, tm, B.root);
    var yaw = B.yaw; if (sp > 0.6 && yawHold === undefined) yaw = Math.atan2(vx, vz);
    /* the turn rate, from the heading a little before and a little after */
    var c0 = posAt(mode, s, tm - 90, fq), c0x = c0[0], c0z = c0[2], c1 = posAt(mode, s, tm - 60, fq), h0 = Math.atan2(c1[0] - c0x, c1[2] - c0z);
    var d0 = posAt(mode, s, tm + 60, fq), d0x = d0[0], d0z = d0[2], d1 = posAt(mode, s, tm + 90, fq), h1 = Math.atan2(d1[0] - d0x, d1[2] - d0z), dh = h1 - h0;
    while (dh > PI) dh -= 2 * PI; while (dh < -PI) dh += 2 * PI;
    var rate = sp > 2 ? dh / 0.15 : 0, g = gait(s, tm), w = wingbeat(s, tm, wm ? { mode: wm, k: wk === undefined ? 1 : wk } : { mode: g.mode, k: g.k });
    if (yawHold !== undefined) yaw = yawHold;
    B.yaw = yaw; B.roll = -clamp(rate, -35 * RAD, 35 * RAD); B.pitch = clamp(w.pitch + 0.55 * Math.atan2(vy, Math.max(sp, 3)), -0.6, 1.25);
    B.flap = w.flap; B.fold = w.fold; B.arm = w.arm; B.hand = w.hand; B.sweep = w.sweep; B.heave = w.heave; B.fly = 1; B.tuck = 1; B.name = 'fly'; B.tailFan = wm === 'brake' ? (wk === undefined ? 1 : wk) : wm === 'takeoff' ? 0.5 : 0.12; B.crouch = 0; B.flip = 0; B.swingK = 0; B.hidden = false;
    B.speed = Math.hypot(vx, vy, vz);
    set3(B.gaze, B.root[0] + Math.sin(yaw) * 12, B.root[1] + CEN[s] + vy / Math.max(sp, 3) * 6, B.root[2] + Math.cos(yaw) * 12); B.eye = 0; B.bill = 0; B.sing = 0; B.note = 0; B.ruffle = 0; B.crest = 0;
    return B;
  }
  function yawTo(B, want, k) { var d = want - B.yaw; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; B.yaw += d * k; }
  /* the bill opens on each mark: wide for a long note, a little for a short one, and shuts between */
  function voice(B, s, tm) {
    if (!singOn || sing.side !== s) { B.sing = 0; return; }
    var u = tm - sing.t0, i, best = -1, bill = 0, note = 0;
    for (i = 0; i < sing.marks.length; i++) { var mk = sing.marks[i]; if (u >= mk.t && u < mk.t + mk.d) { best = i; var e = bump(0, 28, mk.d - 30, mk.d, u - mk.t); bill = (mk.d >= 150 ? 0.55 : mk.d >= 90 ? 0.42 : 0.3) * e;
      if (mk.c === 4 || mk.c === 5 || mk.d > 260) bill *= 0.8 + 0.2 * Math.sin((u - mk.t) / 11); note = Math.sin(clamp((u - mk.t) / Math.min(mk.d, 220), 0, 1) * PI); } }
    sing.k = best; B.bill = bill; B.note = note; B.sing = bump(-80, 40, sing.dur, sing.dur + 160, u); B.ruffle = Math.max(B.ruffle, 0.25 * B.sing);
  }
  function startSing(side, id, plan, tm) { sing.side = side; sing.id = id; sing.t0 = tm; sing.dur = plan.dur; sing.marks = plan.marks; sing.k = -1; singOn = true; }

  /* ---- park ---- */
  var LOOKS = [[0, 0, 0], [0, 0, 0]];
  function parkBirds(tm) {
    var s, P = park(), table = P && P.SPOTS && P.SPOTS.table ? P.SPOTS.table : PARK_TABLE;
    for (s = 0; s < 2; s++) { var B = birds[s], p = perchOf(s), o = 1 - s, n = Math.floor((tm + s * 900) / (s ? 1300 : 2100)), h = hash(seed ^ (s ? 0x51 : 0x7c), n), step = s ? hash(seed ^ 0x33, Math.floor(tm / 2600)) : 0.5;
      B.name = 'perch'; set3(B.root, p[0], p[1], p[2] + (s ? (step < 0.3 ? -0.22 : step > 0.7 ? 0.2 : 0) : 0)); B.yaw = perchYaw(s); B.pitch = 0; B.roll = 0; B.fly = 0; B.flap = 0; B.fold = 1; B.arm = B.hand = B.sweep = B.heave = 0; B.tailFan = 0; B.tuck = 0; B.flip = 0; B.swingK = 0; B.hidden = false;
      B.crest = 0; B.ruffle = 0; B.crouch = 0; B.bill = 0; B.eye = s === 0 ? -1 : 1;
      /* the eye goes to the table, now and then to the hand, the sky, the other bird */
      if (h < 0.34) set3(B.gaze, table[0], table[1] + 4 + 8 * hash(n, 3), table[2] + (hash(n, 5) - 0.5) * 22); else if (h < 0.44) set3(B.gaze, p[0] + 30, p[1] + 14, p[2] + (s ? 12 : -12)); else if (h < 0.9) set3(B.gaze, perchOf(o)[0], perchOf(o)[1] + CEN[o] + 0.7, perchOf(o)[2]); else set3(B.gaze, p[0] + 40, p[1] + 2, p[2] + (s ? 30 : -30));
      if (singOn && sing.side === o && tm - sing.t0 < sing.dur + 200) { set3(B.gaze, perchOf(o)[0], perchOf(o)[1] + CEN[o] + 0.7, perchOf(o)[2]); B.eye = s === 0 ? -1 : 1; }
      if (singOn && sing.side === s) { set3(B.gaze, perchOf(o)[0] + 3, perchOf(o)[1] + CEN[o] + 1.2, perchOf(o)[2]); B.eye = 0; }   /* it sings to the other, across the branch */
      if (tm > TIMELINE.human.move[0] && tm < TIMELINE.human.press + 500) { set3(B.gaze, table[0], table[1] + 1, table[2]); }
      voice(B, s, tm); if (s === 1) B.crouch = 0.16 * B.note; }
  }
  function tickPark(io) {
    var L = TIMELINE.lines, i, P = park();
    while (callI < TIMELINE.calls.length && t >= TIMELINE.calls[callI].t) { var c = TIMELINE.calls[callI], pl = songPlan(c.who, c.id, null, seed ^ (0x9e37 * (callI + 1)), 600); startSing(c.who, c.id, pl, c.t); emit({ type: 'call', who: c.who, id: c.id, plan: pl }); callI++; }
    while (lineI + 1 < L.length && t >= L[lineI + 1].t) { lineI++; var ln = L[lineI], plan = songPlan(ln.who, ln.id, null, seed ^ (0x7919 * (lineI + 3)), ln.slot); startSing(ln.who, ln.id, plan, ln.t); emit({ type: 'line', i: lineI, who: ln.who, id: ln.id, plan: plan }); }
    if (!flags.tick && t >= TIMELINE.human.press) { flags.tick = true; emit({ type: 'sound', name: 'tick', opts: {} }); }
    act.park = 1; act.veil = 0; act.sky = 0; act.dome = 0; act.pieces = null; act.duet = null; act.noShadow = true; act.moving = true; act.cut = true;
    act.line = lineI; act.lineEnd = lineI >= 0 ? L[lineI].t + L[lineI].slot : L[0].t;
    if (P && P.camera) { var c2 = P.camera(t); set3(cam.pos, c2.pos[0], c2.pos[1], c2.pos[2]); set3(cam.at, c2.at[0], c2.at[1], c2.at[2]); cam.fov = c2.fov || 32 * RAD; cam.k = 1; act.camera = cam; } else act.camera = null;
    parkBirds(t); act.birds = birdArr; birdArr[0] = birds[0]; birdArr[1] = birds[1];
    if (singOn && t - sing.t0 > sing.dur + 200) singOn = false; act.sing = singOn ? sing : null;
  }
  /* ---- ascent ---- */
  var camB = null;
  function tickAscent() {
    var s, P = park();
    for (s = 0; s < 2; s++) if (!flags.tk[s] && t >= s * 120) { flags.tk[s] = true; emit({ type: 'sound', name: 'takeoff', opts: { pan: s ? -0.25 : 0.25 } }); }
    act.park = t < 3400 ? 1 : 0; act.veil = ascentVeil(t); act.sky = t < 4900 ? 1 : 0; act.dome = 0; act.pieces = null; act.duet = null; act.sing = null; act.line = -1; act.noShadow = t < 5000; act.moving = true;
    if (t >= 5000 && !flags.intro) { flags.intro = true; if (root.BBWorld && root.BBWorld.restartIntro) { try { root.BBWorld.restartIntro(); } catch (e) { } } }
    if (t >= 7000) { act.birds = null; act.camera = null; act.cut = true; return; }
    for (s = 0; s < 2; s++) { var B = birds[s], tl = s === 0 ? 420 : 300, tE = s === 0 ? 7000 : 6500;
      if (t < tl + 40) {   /* the crouch, and a flick of the folded wings */
        var p = perchOf(s); B.name = 'takeoff'; set3(B.root, p[0], p[1], p[2]); B.yaw = perchYaw(s); yawTo(B, PI / 2, ss(0, tl, t)); B.pitch = 0; B.roll = 0; B.fly = 0; B.fold = 1; B.flap = bump(tl - 220, tl - 120, tl - 80, tl, t); B.crouch = ss(tl - 260, tl - 60, t); B.tailFan = 0.3 * B.crouch; B.tuck = 0; B.arm = B.hand = B.sweep = B.heave = 0; B.flip = 0; B.swingK = 0; B.hidden = false;
        set3(B.gaze, 0, 8, 0); B.eye = 0; B.bill = 0; B.sing = 0; B.note = 0; B.ruffle = 0; B.crest = s ? 0.4 * B.crouch : 0; continue; }
      var late = t >= 5000, brake = late ? ss(tE - 520, tE - 80, t) : 0, mode = t < 900 ? 'takeoff' : t < 1700 ? 'climb' : brake > 0 ? 'brake' : null;
      fly(B, 'ascent', s, Math.min(t, tE), mode, mode === 'takeoff' ? 1 : mode === 'climb' ? 1 - ss(1100, 1700, t) : mode === 'brake' ? brake : undefined, t < tl + 160 ? PI / 2 : undefined);
      B.fly = ss(tl, tl + 120, t); B.tuck = ss(tl + 80, tl + 300, t) * (1 - brake); B.name = t < 900 ? 'takeoff' : brake > 0 ? 'landing' : 'fly'; B.hidden = t > 4350 && t < 5000;
      if (s === 1 && late) { B.swingK = ss(6200, 6500, t); B.fly = 1 - ss(6480, 6640, t); B.flip = ss(6620, 6980, t); if (t >= 6500) { B.yaw = 0; B.pitch = 0; B.roll = 0; B.tuck = 0; B.flap = 0; B.fold = 1; B.name = 'landing'; } else yawTo(B, 0, ss(6000, 6500, t)); }
      if (s === 0 && late) { yawTo(B, PI, ss(5600, 6900, t)); set3(B.gaze, 0, 0.25, 2); }
    }
    act.birds = birdArr;
    /* the camera: the branch held, then back and up, then behind and below the pair, looking up their road */
    if (t >= 4900) { act.camera = null; act.cut = true; return; }
    var m0 = (birds[0].root[0] + birds[1].root[0]) / 2, m1 = (birds[0].root[1] + birds[1].root[1]) / 2, m2 = (birds[0].root[2] + birds[1].root[2]) / 2;
    if (!camB) { camB = { pos: [0, 0, 0], at: [0, 0, 0] }; if (P && P.camera) { var c = P.camera(TIMELINE.park); set3(camB.pos, c.pos[0], c.pos[1], c.pos[2]); set3(camB.at, c.at[0], c.at[1], c.at[2]); } else { set3(camB.pos, PARK_O[0] - 13.5, PARK_O[1] + 65.5, PARK_O[2] - 5.5); set3(camB.at, PARK_O[0] + 160, PARK_O[1] + 30, PARK_O[2] + 30); } }
    /* It leaves the branch, comes round beside and a little above the pair, and then draws back as its lens grows long: the two stay the same size in the
       picture while the cage, ahead of them and above, grows from a speck to a lantern. After the first bank of cloud it lets them go on ahead into the white. */
    var tc = Math.min(t, 4350), port = chaseOpt.aspect < 1, pull = ss(300, 900, t), k = ss(700, 1700, t), z = ss(1300, 3300, t), on = ss(3400, 4350, t);
    if (t > 4350) { ascentPos(0, 4350, tmpA); m0 = tmpA[0]; m1 = tmpA[1]; m2 = tmpA[2]; ascentPos(1, 4350, tmpA); m0 = (m0 + tmpA[0]) / 2; m1 = (m1 + tmpA[1]) / 2; m2 = (m2 + tmpA[2]) / 2; var dr = (t - 4350) / 1000 * 60; m0 += DIR[0] * dr; m1 += DIR[1] * dr; }
    var back = mix(8, 40, z) + 34 * on, side = port ? mix(-3, -4, z) : mix(-6.5, -9, z), up = port ? mix(3, 9, z) : mix(2.2, 6, z), fv = mix(40, port ? 21 : 16.5, z) + (port ? 6 : 9) * on;
    var cx = m0 - DIR[0] * back - DIR[1] * up, cy = m1 - DIR[1] * back + DIR[0] * up, cz = m2 + side;
    /* the aim: between the pair and the cage as the eye sees them, so the birds sit low and to one side and the cage high on the other */
    var bx = m0 - cx, by = m1 + 1 - cy, bz = m2 - cz, bl = Math.hypot(bx, by, bz) || 1, gx = 0 - cx, gy = 11 - cy, gz = 0 - cz, gl = Math.hypot(gx, gy, gz) || 1, w = 0.4 * ss(1300, 2500, t);
    var ax = cx + (bx / bl * (1 - w) + gx / gl * w) * 40, ay = cy + (by / bl * (1 - w) + gy / gl * w) * 40, az = cz + (bz / bl * (1 - w) + gz / gl * w) * 40;
    set3(cam.pos, mix(camB.pos[0] - 5.5 * pull, cx, k), mix(camB.pos[1] + 2.4 * pull, cy, k), mix(camB.pos[2] - 0.4 * pull, cz, k));
    set3(cam.at, mix(mix(camB.at[0], m0 + 30, pull * 0.5), ax, k), mix(mix(camB.at[1], m1 + 6, pull * 0.5), ay, k), mix(mix(camB.at[2], m2 + 4, pull * 0.5), az, k));
    cam.fov = mix(32, fv, ss(900, 1700, t)) * RAD; cam.k = 1; act.camera = cam; act.cut = true;
  }
  /* the cloud between the park and the cage: one bank that hides the park going, thin cloud while the cage comes near, and one bank that hides the cut into the cage */
  function ascentVeil(tm) { return Math.max(bump(3120, 3380, 3440, 3820, tm), 0.3 * ss(3400, 3900, tm) + 0.45 * ss(4150, 4600, tm), ss(4500, 4840, tm)) * (1 - ss(5000, 5450, tm)); }
  /* ---- the sweep and the fall, on the topple's own fixed step so that a skip and a watch give the same heap ---- */
  function simTo(tm) {
    if (!T) return; var s, i;
    while (simT + 1000 * DT <= tm) {
      simT += 1000 * DT;
      if (simT >= 1100 && simT <= 2950) for (s = 0; s < 2; s++) { sweepPos(s, simT, p2); var bx = p2[0], bz = p2[1]; sweepPos(s, simT + 30, p2); var tx = p2[0] - bx, tz = p2[1] - bz, tl = Math.hypot(tx, tz) || 1, Pb = T.bodies();
        for (i = 0; i < Pb.length; i++) { var b = Pb[i]; if ((b.ph !== 0 && b.ph !== 2) || struck[s][b.id] === 2 || (b.ph === 0 && struck[s][b.id])) continue; var dx = b.x - bx, dz = b.z - bz, d = Math.hypot(dx, dz); if (d > 0.9) continue; var lying = b.ph === 2; struck[s][b.id] = lying ? 2 : 1; d = d || 1; if (lying) { T.strike(b.id, [tx / tl, tz / tl], (s === 0 ? WING_V[0] : WING_V[1]) * 0.5); continue; }
          /* the bend of the wing: forward along the run, and a little outward */
          /* each bird winds up as it runs: the last pieces of the rank are hit hardest */
          var far = clamp((s === 0 ? b.x + 3.5 : 3.5 - b.x) / 7, 0, 1); T.strike(b.id, [tx / tl * 0.9 + dx / d * OUTW, tz / tl * 0.9 + dz / d * OUTW], WING_V[s] * (WIND[0] + WIND[1] * far)); } }
      if (!gustDone && simT >= 2700) { gustDone = true; var Pg = T.bodies(), r0 = sweepPos(0, 2700, [0, 0]), r1 = sweepPos(1, 2700, [0, 0]);
        for (i = 0; i < Pg.length; i++) { var g = Pg[i]; if (g.ph !== 0) continue; var n0 = Math.hypot(g.x - r0[0], g.z - r0[1]), n1 = Math.hypot(g.x - r1[0], g.z - r1[1]), nr = n0 < n1 ? r0 : r1; T.strike(g.id, [g.x - nr[0] + 1e-3, g.z - nr[1]], 15); } }
      T.step(1000 * DT);
    }
    var E = T.events(); for (i = 0; i < E.length; i++) { var e = E[i]; if (e.name === 'drop') emit({ type: 'sound', name: 'drop', opts: {} }); else if (simT - lastKnock >= 60) { lastKnock = simT; emit({ type: 'sound', name: e.name, opts: { rate: e.rate, gain: e.name === 'topple' ? 0.6 : 1 } }); } }
  }
  function tickRelease() {
    var s; simTo(t);
    if (!flags.dome && t >= 2400) { flags.dome = true; emit({ type: 'sound', name: 'dome', opts: {} }); }
    if (flags.fl === 0 && t >= 0) { flags.fl = 1; var pc = songPlan(0, 'R10', null, seed ^ 0x101, 500); startSing(0, 'R10', pc, 0); emit({ type: 'call', who: 0, id: 'R10', plan: pc }); }
    if (flags.fl === 1 && t >= 250) { flags.fl = 2; var pb = songPlan(1, 'B10', null, seed ^ 0x102, 500); startSing(1, 'B10', pb, 250); emit({ type: 'call', who: 1, id: 'B10', plan: pb }); }
    if (flags.fl === 2 && t >= 500) { flags.fl = 3; emit({ type: 'sound', name: 'flap', opts: { pan: 0.3 } }); emit({ type: 'sound', name: 'flap', opts: { pan: -0.3, when: 90 } }); }
    if (flags.fl === 3 && t >= 2700) { flags.fl = 4; emit({ type: 'sound', name: 'flap', opts: { gain: 1.3 } }); }
    if (flags.fl === 4 && t >= 3000) { flags.fl = 5; emit({ type: 'sound', name: 'takeoff', opts: { pan: -0.25 } }); emit({ type: 'sound', name: 'takeoff', opts: { pan: 0.25, when: 120 } }); }
    act.park = 0; act.veil = 0; act.sky = ss(3000, 6400, t); act.dome = smooth((t - 2400) / 1600); act.line = -1; act.duet = null; act.noShadow = false; act.moving = true;
    pcs.m = T ? T.poses() : null; pcs.k = 0; act.pieces = T ? pcs : null;
    for (s = 0; s < 2; s++) { var B = birds[s], o = 1 - s, tk = s === 0 ? 3120 : 3000, H = home[s];
      if (t <= 500) { B.name = 'perch'; set3(B.root, H[0], H[1], H[2]); B.yaw = s === 0 ? PI : 0; B.pitch = B.roll = 0; B.fly = 0; B.fold = 1; B.flap = 0; B.arm = B.hand = B.sweep = B.heave = 0; B.tailFan = 0; B.tuck = 0; B.flip = 0; B.swingK = 0; B.hidden = false; B.crouch = 0.25 * ss(300, 500, t); B.crest = s ? ss(0, 300, t) * 0.5 : 0; B.ruffle = 0;
        set3(B.gaze, home[o][0], home[o][1] + CEN[o] + 0.8, home[o][2]); B.eye = 0; B.bill = 0; voice(B, s, t); continue; }
      if (t <= tk + 160) {   /* on the board, wings half open, running */
        var hop = t <= 1100, w = wingbeat(s, t, { mode: 'takeoff', k: 1 }), gust = bump(2620, 2700, 2740, 2880, t), crouch = ss(tk, tk + 150, t);
        releasePos(s, t, B.root); releasePos(s, t + 40, tmpC); var vx = tmpC[0] - B.root[0], vz = tmpC[2] - B.root[2];
        B.name = hop ? 'takeoff' : 'board'; if (Math.hypot(vx, vz) > 0.02) yawTo(B, Math.atan2(vx, vz), hop ? 0.25 : 0.2); B.pitch = hop ? 0.25 * Math.sin(ss(500, 1100, t) * PI) : 0.05; B.roll = 0;
        B.fly = hop ? ss(500, 620, t) : 1; B.fold = hop ? 0.25 : mix(0.55, 0.05, Math.max(gust, crouch * 0.6)); B.flap = hop ? w.flap : mix(0.25 + 0.3 * Math.sin(t / 38), w.flap, gust);
        B.arm = hop ? w.arm : mix(0.22 + 0.2 * Math.sin(t / 38 + s), 1.05 * Math.cos((t - 2620) / 260 * PI * 2) , gust); B.hand = B.arm * 0.9; B.sweep = hop ? w.sweep : 0.5 * (1 - gust); B.heave = 0; B.tailFan = 0.5; B.tuck = hop ? Math.sin(ss(500, 1100, t) * PI) : 0; B.crouch = hop ? 0 : 0.35 + 0.4 * crouch; B.flip = 0; B.swingK = 0; B.hidden = false;
        set3(B.gaze, B.root[0] + Math.sin(B.yaw) * 3, 0.3, B.root[2] + Math.cos(B.yaw) * 3); B.eye = 0; B.bill = 0; B.sing = 0; B.note = 0; B.ruffle = 0.3; B.crest = s ? 0.6 : 0; continue; }
      var tm = t, mode = tm < tk + 700 ? 'takeoff' : tm < 5200 ? 'climb' : null; fly(B, 'release', s, tm, mode, mode === 'climb' ? 1 - ss(4400, 5200, tm) : 1, tm < tk + 400 ? B.yaw : undefined);
      B.name = tm < tk + 700 ? 'takeoff' : 'fly'; B.tuck = ss(tk + 200, tk + 480, tm); if (tm > 5200) { var op = birds[o].root; set3(B.gaze, op[0], op[1] + CEN[o], op[2]); B.eye = s === 0 ? 1 : -1; }
    }
    act.birds = birdArr; if (singOn && t - sing.t0 > sing.dur + 200) singOn = false; act.sing = singOn ? sing : null;
    /* the camera: the arch shot while they sweep the board; then it draws back outside the cage, so that the dome is seen to open and the pair to rise out of it;
       then it is given over to the chase. The scene eases into the first of these from the arch shot by itself. */
    if (t < REL_CAM0) { act.camera = null; act.cut = false; ch = null; }
    else { var e1 = smooth((t - REL_CAM0) / 2500), kb = ss(3050, 3800, t), kc = smooth((t - 5000) / 1900), bm = birds[0].root, bn = birds[1].root;
      var sx = mix(REL_P1[0], REL_P2[0], e1), sy = mix(REL_P1[1], REL_P2[1], e1), sz = mix(REL_P1[2], REL_P2[2], e1);
      var ax = mix(REL_F[0], (bm[0] + bn[0]) / 2, kb), ay = mix(REL_F[1], Math.max(REL_F[1], (bm[1] + bn[1]) / 2 + 1), kb), az = mix(REL_F[2], (bm[2] + bn[2]) / 2, kb), fv = 40 * RAD;
      if (t >= 4900) { ch = chase(ch, birds, t - 7000, ch ? chT : 0, chaseOpt); sx = mix(sx, ch.pos[0], kc); sy = mix(sy, ch.pos[1], kc); sz = mix(sz, ch.pos[2], kc); ax = mix(ax, ch.at[0], kc); ay = mix(ay, ch.at[1], kc); az = mix(az, ch.at[2], kc); fv = mix(fv, ch.fov, kc); } else ch = null;
      cam.k = 1; set3(cam.pos, sx, sy, sz); set3(cam.at, ax, ay, az); cam.fov = fv; act.camera = cam; act.cut = false; }
  }
  var REL_CAM0 = 2250, REL_P1 = [46, 19, 14], REL_P2 = [60, 33, -6], REL_F = [0, 12.6, 0];
  var chaseOpt = { aspect: 820 / 465, yaw0: 0 };
  /* ---- the sky: two rings, one camera, and the duet taking turns ---- */
  function beginPhrase(io) {
    var s = sky.singer, r = D.begin(s, { earshot: io.earshot !== false, attenuate: io.attenuate !== false }), plan = songPlan(s, 'duet', r.drawn, (seed ^ Math.imul(D.snapshot().phrase + 11, 0x9E3779B1)) | 0);
    sky.plan = plan; sky.t0 = t; sky.k = 0; sky.state = 'sing'; sky.motif = r.motif; startSing(s, 'duet', plan, t);
    emit({ type: 'sing', side: s, plan: plan, phrase: D.snapshot().phrase, motif: r.motif });
  }
  function stepSyllable() { var r = D.step(); if (r) emit({ type: 'syllable', side: sky.singer, k: r.k, c: r.c, bits: r.bits, slip: r.slip }); sky.k++; }
  function endPhrase() {
    var r = D.end(); sky.phrases++; sky.low = r.gap < 0.05 ? sky.low + 1 : 0; sky.state = 'gap'; sky.until = t + 420 + 180 * hash(seed ^ 0x6a9, sky.turn++); sky.singer = 1 - sky.singer;
    emit({ type: 'phrase', singer: 1 - sky.singer, motif: sky.motif, guess: r.guess, gap: r.gap, slips: r.slips, classes: r.classes, bits: r.bits, ear: r.ear });
    if (!sky.verse && (sky.low >= 2 || sky.phrases >= 6)) { sky.verse = true; emit({ type: 'verse' }); }
  }
  function tickSky(io, dt) {
    var s;
    if (T && !T.atRest()) { simT = Math.max(simT, 7000); simTo(simT + dt); }
    if (reduce) {   /* nothing moves by itself: one syllable for each step asked */
      if (io.step) { if (sky.state !== 'sing') beginPhrase(io); stepSyllable(); sing.k = sky.k - 1; if (sky.k >= sky.plan.marks.length) endPhrase(); }
    } else if (sky.state === 'gap') { if (t >= sky.until) beginPhrase(io); }
    else { var u = t - sky.t0, mk = sky.plan.marks; while (sky.k < mk.length && u >= mk[sky.k].t) stepSyllable(); if (sky.k >= mk.length && u >= mk[mk.length - 1].t + mk[mk.length - 1].d) endPhrase(); }
    var ts = reduce ? 0 : t;
    for (s = 0; s < 2; s++) { var B = birds[s], o = 1 - s; fly(B, 'sky', s, ts); }
    for (s = 0; s < 2; s++) { var B2 = birds[s], o2 = 1 - s, op = birds[o2].root, me = singOn && sing.side === s;
      /* the listener turns an eye to the singer; the singer lifts its head and sings ahead */
      if (!me) { set3(B2.gaze, op[0], op[1] + CEN[o2], op[2]); B2.eye = s === 0 ? 1 : -1; } else { B2.gaze[1] += 3; }
      if (!reduce) voice(B2, s, t); else if (me) { B2.sing = 1; B2.bill = sky.state === 'sing' ? 0.45 : 0; } }
    if (singOn && !reduce && t - sing.t0 > sing.dur + 200) singOn = false; if (reduce && sky.state !== 'sing') singOn = false;
    act.park = 0; act.veil = 0; act.sky = 1; act.dome = 1; act.line = -1; act.noShadow = true; act.moving = !reduce; act.birds = birdArr; act.sing = singOn ? sing : null; act.duet = D.snapshot();
    pcs.m = T ? T.poses() : null; pcs.k = 0; act.pieces = T ? pcs : null;
    if (reduce) { var cr = chase(null, birds, 0, 0, chaseOpt); set3(cam.pos, cr.pos[0], cr.pos[1], cr.pos[2]); set3(cam.at, cr.at[0], cr.at[1], cr.at[2]); cam.fov = cr.fov; cam.k = 1; ch = null; }   /* reduced motion: one still frame of the pair, as the chase would frame it */
    else { ch = chase(ch, birds, t, ch ? dt : 0, chaseOpt); set3(cam.pos, ch.pos[0], ch.pos[1], ch.pos[2]); set3(cam.at, ch.at[0], ch.at[1], ch.at[2]); cam.fov = ch.fov; cam.k = 1; }
    act.camera = cam; act.cut = true;
  }
  /* ---- back to the cage ---- */
  function tickReturn(dt) {
    var s, n;
    act.park = 0; act.veil = 0; act.sky = 1 - ss(150, 1500, t); act.dome = 1 - smooth((t - 2400) / 1200); act.line = -1; act.sing = null; act.duet = D.snapshot(); act.noShadow = t < 1400; act.moving = true;
    if (T) { if (t >= 1400) { n = T.homing(t - 1400, 1600); if (n > setDown && t - lastSet >= 80) { lastSet = t; emit({ type: 'sound', name: 'set', opts: { gain: 0.7 } }); } setDown = n; } pcs.m = T.poses(); pcs.k = 0; act.pieces = t >= 3040 ? null : pcs; } else act.pieces = null;
    for (s = 0; s < 2; s++) { var B = birds[s], brake = ss(2150, 2600, t), yawH = s === 0 ? PI : 0;
      fly(B, 'return', s, Math.min(t, 2700), brake > 0 ? 'brake' : t < 500 ? 'cruise' : 'climb', brake > 0 ? brake : t < 500 ? 1 : 0.2);
      if (t > 1700) yawTo(B, yawH, ss(1700, 2500, t)); if (t >= 2500) B.yaw = yawH;
      B.tuck = 1 - ss(2100, 2500, t); B.fly = 1 - ss(2680, 2840, t); B.name = t > 2150 ? 'landing' : 'fly';
      if (t >= 2700) { set3(B.root, home[s][0], home[s][1], home[s][2]); B.pitch = 0; B.roll = 0; B.crouch = 0.4 * bump(2700, 2760, 2800, 2960, t); B.flap = 0.5 * bump(2760, 2820, 2860, 2980, t) + 0.4 * bump(2960, 3010, 3040, 3140, t); B.fold = 1; B.ruffle = 0.7 * bump(2950, 3100, 3250, 3500, t); B.tailFan = 0.6 * (1 - ss(2700, 3000, t)); B.arm = B.hand = B.sweep = B.heave = 0; set3(B.gaze, 0, 0.25, 0); B.eye = s === 0 ? 1 : -1; }
    }
    act.birds = birdArr;
    if (t < 1800 && ch) { ch = chase(ch, birds, ret.t + t, dt, chaseOpt); set3(cam.pos, ch.pos[0], ch.pos[1], ch.pos[2]); set3(cam.at, ch.at[0], ch.at[1], ch.at[2]); cam.fov = ch.fov; cam.k = 1 - smooth((t - 500) / 1300);   /* the chase holds the pair for half a second more, then gives way to the cage's own shot */ act.camera = cam; act.cut = false; }
    else { act.camera = null; act.cut = true; }
  }
  function cageAct() { act.mode = 'cage'; act.t = t; act.park = 0; act.veil = 0; act.sky = 0; act.camera = null; act.cut = false; act.birds = null; act.pieces = null; act.dome = 0; act.line = -1; act.sing = null; act.duet = null; act.noShadow = false; act.moving = false; return act; }

  function enter(mode, from, opt) {
    opt = opt || {}; A.mode = mode; t = 0; singOn = false; act.cut = false;
    if (mode === 'park') { lineI = -1; callI = 0; flags.tick = false; slowHeld = false; }
    if (mode === 'ascent') { flags.tk = [false, false]; flags.intro = false; camB = null; if (opt.state) setHome(opt.state); }
    if (mode === 'release') { setHome(opt.state || opt.from); T = toppleCreate(piecesOf(opt.state || opt.from), { seed: seed ^ Math.imul(++releases, 0x2545F491), K: K }); simT = 0; gustDone = false; struck = [{}, {}]; lastKnock = -1e9; flags.dome = false; flags.fl = 0; ch = null; chaseOpt.yaw0 = 0; }
    if (mode === 'sky') { if (!T && (opt.state || opt.from)) { setHome(opt.state || opt.from); T = toppleCreate(piecesOf(opt.state || opt.from), { seed: seed ^ Math.imul(++releases, 0x2545F491), K: K }); simT = 0; gustDone = false; struck = [{}, {}]; }
      if (T && simT < 7000) { var keep = ev.length; simTo(7000); ev.length = keep; } if (T && opt.settle) { var g = 0; while (!T.atRest() && g++ < 1200) T.step(1000 * DT); T.events(); }
      sky.state = 'gap'; sky.until = 900; sky.verse = false; sky.low = 0; sky.phrases = 0; sky.k = 0; if (!opt.keepCam) ch = null; }
    if (mode === 'return') { var ts = reduce ? 0 : opt.skyT || 0; ret = { t: ts, p: [skyPosS(0, ts, [0, 0, 0]), skyPosS(1, ts, [0, 0, 0])], v: [skyVel(0, ts, [0, 0, 0]), skyVel(1, ts, [0, 0, 0])] }; setDown = 0; lastSet = -1e9; }
    if (mode === 'cage') { T = null; ch = null; }
    if (from !== mode) emit({ type: 'mode', from: from, to: mode });
  }
  var releases = 0;
  A.start = function (mode, nowMs, opt) {
    opt = opt || {}; var from = A.mode, st = opt.state || opt.from || null; if (opt.wasShot) wasShot = opt.wasShot; last = nowMs === undefined ? last : nowMs;
    if (reduce || opt.instant) {   /* straight to where the mode ends */
      if (mode === 'park' || mode === 'ascent' || mode === 'return') { enter('cage', from); return A.mode; }
      if (mode === 'release' || mode === 'sky') { if (mode === 'release' || !T) { T = null; enter('release', from, { state: st }); ev.length = Math.max(0, ev.length - 1); } enter('sky', from, { state: st, settle: true }); return A.mode; }
    }
    if (mode === 'sky') T = null;
    enter(mode, from, { state: st, skyT: from === 'sky' ? t : 0 }); if (opt.t) t = opt.t; return A.mode;
  };
  A.skip = function (nowMs) {
    var from = A.mode; if (nowMs !== undefined) last = nowMs;
    if (from === 'park' || from === 'ascent') { if (root.BBWorld && root.BBWorld.skipIntro) { try { root.BBWorld.skipIntro(); } catch (e) { } } enter('cage', from); }
    else if (from === 'release') enter('sky', from, { settle: true });
    else if (from === 'return' || from === 'sky') enter('cage', from);
    return A.mode;
  };
  A.seek = function (tMs) { t = Math.max(0, tMs); };
  A.tick = function (nowMs, io) {
    io = io || {}; var dt = last === null || io.hold ? 0 : clamp(nowMs - last, 0, 100); last = nowMs;
    if (io.aspect > 0) chaseOpt.aspect = io.aspect;
    if (A.mode === 'cage') return cageAct();
    /* "Read to me slowly": the clock stops at the end of each line's slot until a step is asked for */
    if (A.mode === 'park' && io.slow && lineI >= 0) { var end = TIMELINE.lines[lineI].t + TIMELINE.lines[lineI].slot - 1; if (t + dt > end && !io.step) { dt = Math.max(0, end - t); slowHeld = true; } else slowHeld = false; } else slowHeld = false;
    t += dt; chT = dt;
    var len = TIMELINE[A.mode], st = io.state || null;
    if (len !== undefined && t >= len) { var over = t - len, m = A.mode;
      if (m === 'park') enter('ascent', m, { state: st }); else if (m === 'ascent') enter('cage', m); else if (m === 'release') enter('sky', m, { keepCam: true }); else if (m === 'return') enter('cage', m);
      t = Math.min(over, 50); if (A.mode === 'cage') return cageAct(); }
    act.mode = A.mode; act.t = t; act.hold = slowHeld;
    if (A.mode === 'park') tickPark(io); else if (A.mode === 'ascent') tickAscent(); else if (A.mode === 'release') tickRelease(); else if (A.mode === 'sky') tickSky(io, dt); else if (A.mode === 'return') tickReturn(dt);
    return act;
  };
  A.events = function () { var e = ev.slice(); ev.length = 0; return e; };
  A.duet = function () { return D.snapshot(); };
  A.topple = function () { return T; };
  A.dbg = function () { var c = T ? T.count() : { standing: 0, lying: 0, gone: 0, moving: 0 };
    return { mode: A.mode, t: t, line: lineI, phrase: D.snapshot().phrase, restAt: T && T.atRest() ? simT : -1, pieces: { standing: c.standing, lying: c.lying, gone: c.gone, moving: c.moving }, sky: { state: sky.state, singer: sky.singer, phrases: sky.phrases, verse: sky.verse }, wasShot: wasShot, reduce: reduce, held: slowHeld }; };
  return A;
}

var BBFlight = { create: create, duet: duet, topple: { create: toppleCreate, PIECE_H: PIECE_H, PIECE_R: PIECE_R, GRAV: GRAV, BOARD: BOARD, pieces: piecesOf }, chase: chase, gait: gait, wingbeat: wingbeat, skyPos: skyPos, sweepPos: sweepPos,
  TIMELINE: TIMELINE, FLIGHT: FLIGHT, CEN: CEN, SKY: { centre: SKY_C, w: W_SKY, lag: TIT_LAG }, SWEEP: SWEEP, SWING: SWING, rng: rng };
root.BBFlight = BBFlight;
if (typeof module !== 'undefined' && module.exports) module.exports = BBFlight;
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? (global.window = global.window || {}) : this));
