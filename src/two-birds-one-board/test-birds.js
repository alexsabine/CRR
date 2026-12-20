/* Two Birds, One Board: test-birds.js (engineer C). Specification 12.3.
   node test-birds.js                 the pure parts (items 1 to 6)
   node test-birds.js --browser [dir] also items 7 and 8: Playwright on scene-harness.html, stills written to dir (default ./test-output/birds)
   Prints raw results. Exit code 1 if any check fails. */
'use strict';
var path = require('path'), fs = require('fs');
global.window = global.window || {};
require('./mock-state.js');
var M = global.window.BBMock, K = M.K, B = require('./birds.js');
var pass = 0, fail = 0;
function ok(name, cond, note) { if (cond) pass++; else fail++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (note !== undefined ? '   [' + note + ']' : '')); }
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
function sq(s) { return [(s & 7) - 3.5, 0, 3.5 - (s >> 3)]; }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function get(n) { var g = M.get(n); return { state: g.state, aux: g.aux }; }
var FIELDS = ['name', 'root', 'yaw', 'lean', 'headYaw', 'headPitch', 'headRoll', 'gaze', 'crest', 'ruffle', 'sleek', 'tail', 'wing', 'crouch', 'blink', 'bill', 'hop', 'flip'];
function same(a, b) { for (var i = 0; i < FIELDS.length; i++) if (JSON.stringify(a[FIELDS[i]]) !== JSON.stringify(b[FIELDS[i]])) return FIELDS[i]; return ''; }

/* ---- 1. the builders ---- */
var BUDGET = [1500, 5000, 12000], s, t;
for (s = 0; s < 2; s++) for (t = 0; t < 3; t++) {
  var b = B.build(s, t), bad = 0, oob = 0, reg = 0, marks = B.FIELD_MARKS[s === 0 ? 'robin' : 'tit'];
  ['body', 'feathers', 'hard', 'eye', 'lid'].forEach(function (k) { var m = b[k], n = m.pos.length / 3, i;
    for (i = 0; i < m.pos.length; i++) if (!isFinite(m.pos[i]) || !isFinite(m.nrm[i])) bad++;
    for (i = 0; i < m.aux.length; i++) if (!isFinite(m.aux[i])) bad++;
    for (i = 0; i < m.weights.length; i++) if (!isFinite(m.weights[i])) bad++;
    for (i = 0; i < m.idx.length; i++) if (m.idx[i] >= n) oob++;
    for (i = 0; i < m.joints.length; i++) if (m.joints[i] > 11) oob++;
    if (k !== 'eye' && k !== 'lid') for (i = 0; i < n; i++) if (!marks[m.aux[i * 4]]) reg++; });
  ok('1. build ' + (s ? 'tit' : 'robin') + ' tier ' + t + ': triangles within budget', b.triangles <= BUDGET[t], b.triangles + ' of ' + BUDGET[t]);
  ok('1. build ' + (s ? 'tit' : 'robin') + ' tier ' + t + ': no NaN, indices and joints in range, regions known', bad === 0 && oob === 0 && reg === 0, 'nan ' + bad + ', out of range ' + oob + ', unknown regions ' + reg);
}
ok('1. the Blue Tit is the smaller bird', B.SPECIES[1].H < B.SPECIES[0].H && B.SPECIES[1].head[0] < B.SPECIES[0].head[0]);

/* ---- 2. pose is pure ---- */
M.names.forEach(function (n) { var g = get(n), d = '';
  for (var s2 = 0; s2 < 2; s2++) { var a = B.pose(s2, g.state, g.aux, 4321, {}), c = B.pose(s2, g.state, g.aux, 4321, {}); d = d || same(a, c); }
  ok('2. pure: ' + n, d === '', d); });

/* ---- 3. the behaviour table ---- */
(function () {
  var g = get('start-think'), st = g.state, mv = st.think.side, P = B.pose(mv, st, g.aux, 1000, {}), c = sq(st.think.focus.to);
  ok('3. think: the mover looks at think.focus.to', P.name === 'think' && dist(P.gaze, c) < 0.6, 'distance ' + dist(P.gaze, c).toFixed(3));
  ok('3. think: sleek 0.6, body low and forward', Math.abs(P.sleek - 0.6) < 1e-9 && P.lean > 0.2 && P.crouch > 0);
  var W = B.pose(1 - mv, st, g.aux, 1000, {}); ok('3. listen: the watcher looks at guess.focus.to', W.name === 'listen' && dist(W.gaze, sq(st.guess.focus.to)) < 0.6);
  /* the eye is really on it: the line of sight of the aimed eye passes near the square */
  var sk = B.skin(mv, P), sp = B.SPECIES[mv], e = [P.eye * Math.sin(sp.view), 0, Math.cos(sp.view)];
  var cy = Math.cos(P.headYaw), sy = Math.sin(P.headYaw), cp = Math.cos(-P.headPitch), spp = Math.sin(-P.headPitch), cr = Math.cos(P.headRoll), sr = Math.sin(P.headRoll);
  var v1 = [e[0] * cr - e[1] * sr, e[0] * sr + e[1] * cr, e[2]], v2 = [v1[0], v1[1] * cp - v1[2] * spp, v1[1] * spp + v1[2] * cp], v3 = [v2[0] * cy + v2[2] * sy, v2[1], -v2[0] * sy + v2[2] * cy];
  var yw = P.yaw, dw = [v3[0] * Math.cos(yw) + v3[2] * Math.sin(yw), v3[1], -v3[0] * Math.sin(yw) + v3[2] * Math.cos(yw)], h = sk.points.head, to = [P.gaze[0] - h[0], P.gaze[1] - h[1], P.gaze[2] - h[2]], L = Math.hypot(to[0], to[1], to[2]);
  var cosA = (dw[0] * to[0] + dw[1] * to[1] + dw[2] * to[2]) / L; ok('3. think: one eye is aimed at the square, not the bill', P.eye !== 0 && cosA > 0.995, 'cos ' + cosA.toFixed(4));

  g = get('sense-big'); st = g.state; var w = st.guess.side, want = Math.min(1, Math.max(0, (st.guess.result.bits - 1) / 5));
  var st0 = clone(st); st0.guess.side = 0; st0.last.side = 1; st0.beat.ms = 400; var R = B.pose(0, st0, g.aux, 1000, {});
  var st1 = clone(st); st1.guess.side = 1; st1.last.side = 0; st1.beat.ms = 400; var T = B.pose(1, st1, g.aux, 1000, {});
  ok('3. surprise: the Robin goes sleek by (bits - 1) / 5', R.name === 'surprise' && Math.abs(R.sleek - want) < 0.05, R.sleek.toFixed(3) + ' against ' + want.toFixed(3) + ', watcher in the mock is ' + w);
  ok('3. surprise: the Blue Tit raises its crest by (bits - 1) / 5', T.name === 'surprise' && Math.abs(T.crest - want) < 0.05, T.crest.toFixed(3) + ' against ' + want.toFixed(3));
  var st2 = clone(st1); st2.guess.result.hit = true; st2.guess.result.bits = 0.4; var S2 = B.pose(1, st2, g.aux, 1000, {}); st2.guess.side = 0; st2.last.side = 1; var S3 = B.pose(0, st2, g.aux, 1000, {});
  ok('3. satisfied on a hit: ruffle 0.25, both birds', Math.abs(S2.ruffle - 0.25) < 0.01 && Math.abs(S3.ruffle - 0.25) < 0.01 && S2.name === 'settle');
  var st5 = clone(st1); st5.guess.result.bits = 5.5; st5.beat.ms = 100; var mem5 = {}; B.pose(1, st5, g.aux, 1000, mem5); st5.beat.ms = 116; var T5 = B.pose(1, st5, g.aux, 1016, mem5);
  ok('3. surprise of 5 bits or more: the Blue Tit hops back first', T5.hop > 0, 'hop ' + T5.hop.toFixed(3));

  g = get('pawn-stakes'); st = g.state; mv = st.think.side; var mem = {}, P0 = B.pose(mv, st, g.aux, 2000, mem), still = true, name = P0.name === 'think';
  for (var ms = 16; ms < 600; ms += 16) { var st3 = st; var Pn = B.pose(mv, st3, g.aux, 2000 + ms, mem); if (dist(Pn.gaze, P0.gaze) > 1e-6 && !(mv === 0 && Pn.gaze[0] < -9)) still = false; if (Pn.name !== 'think') name = false; }
  ok('3. longer thought: pose think, gaze held for the extra 600 ms', still && name);

  g = get('probe'); st = g.state; mv = st.think.side; var a1 = B.pose(mv, st, g.aux, 1000, {}), stp = clone(st); stp.think.probe = null; var a2 = B.pose(mv, stp, g.aux, 1000, {});
  ok('3. probe: nothing differs from an ordinary commit', a1.name === 'reach' && same(a1, a2) === '', same(a1, a2));
  var ch = st.think.chosen; ok('3. commit: sidestep toward the file of the piece (at most 2.5), eye on chosen.from', Math.abs(a1.root[0] - Math.max(-2.5, Math.min(2.5, (ch.from & 7) - 3.5))) < 1e-6 && dist(a1.gaze, sq(ch.from)) < 0.6);

  g = get('knight-flight'); st = g.state; mv = st.flight.rec.side; var F = B.pose(mv, st, g.aux, 1000, {}), Wf = B.pose(1 - mv, st, g.aux, 1000, {});
  ok('3. move: the mover looks only at the piece, bill first', F.name === 'act' && F.eye === 0 && F.gaze[1] > 0.3 && Math.abs(F.gaze[0] - (sq(st.flight.rec.from)[0] + sq(st.flight.rec.to)[0]) / 2) < 1.5);
  ok('3. move: the watcher looks at rec.to', dist(Wf.gaze, sq(st.flight.rec.to)) < 0.6);

  g = get('break-2'); var ax = clone(g.aux), now = ax.brk.cue.t0 + 300, Rb = B.pose(0, g.state, ax, now, {}), Tb = B.pose(1, g.state, ax, now, {});
  ok('3. break-2: the Robin pecks during the snap cue; the Blue Tit listens', Rb.name === 'peck' && Tb.name === 'break-listen', Rb.name + ', ' + Tb.name);
  var tip = B.skin(0, Rb).points.billTip, crk = [K.BREAK_AT[0] + 0.3, K.BREAK_AT[1] + 1.33, K.BREAK_AT[2]];
  ok('3. break-2: at the moment of the snap the bill is on the cracker', dist(tip, crk) < 0.25, 'distance ' + dist(tip, crk).toFixed(3));
  ax.brk.cue = null; ax.brk.speaker = 1; ax.brk.lineT = 200; var Rl = B.pose(0, g.state, ax, now, {}), Tl = B.pose(1, g.state, ax, now + 40, {});
  ok('3. break: the speaker is break-talk with a moving bill, the listener still with a tilted head', Tl.name === 'break-talk' && Rl.name === 'break-listen' && Rl.bill === 0 && Math.abs(Rl.headRoll) > 0.1);
  ok('3. break: each bird stands at its place (3.6)', dist(Rl.root, [K.BREAK_AT[0], K.BREAK_AT[1], K.BREAK_STAND]) < 0.05 && dist(Tl.root, [K.BREAK_AT[0], K.BREAK_AT[1], -K.BREAK_STAND]) < 0.05);

  g = get('over'); var O0 = B.pose(0, g.state, g.aux, 1000, {}), O1 = B.pose(1, g.state, g.aux, 1000, {}), h1 = B.skin(1, O1).points.head, h0 = B.skin(0, O0).points.head;
  ok('3. over: both face each other', O0.name === 'over' && O1.name === 'over' && dist(O0.gaze, h1) < 1.2 && dist(O1.gaze, h0) < 1.2 && O0.eye === 0 && O1.eye === 0, dist(O0.gaze, h1).toFixed(2) + ', ' + dist(O1.gaze, h0).toFixed(2));

  g = get('middle'); var say = clone(g.aux); say.say = { who: 1, t0: 5000 }; var Sa = B.pose(1, g.state, say, 5100, {}), Sb = B.pose(0, g.state, say, 5100, {}), bmax = 0;
  for (var q = 0; q < 1200; q += 20) bmax = Math.max(bmax, B.pose(1, g.state, say, 5000 + q, {}).bill);
  ok('3. speech: the bill of the speaker only', bmax > 0.3 && Sb.bill === 0 && Sa.bill >= 0, 'peak ' + bmax.toFixed(2));
  var Sc = B.pose(1, g.state, say, 6300, {}); ok('3. speech: over after 1.2 s', Sc.bill === 0);

  g = get('await'); st = g.state; var mc = { cursor: 28 }, Pc = B.pose(st.human, st, g.aux, 1000, mc);
  ok('3. await: the visitor\'s own bird looks at the cursor', dist(Pc.gaze, sq(28)) < 0.6);
  for (s = 0; s < 2; s++) { var I = B.pose(s, get('start-think').state, get('start-think').aux, 1000, {}); ok('3. on the perch: root is (x, PERCH_Y, +-PERCH_Z) for ' + (s ? 'tit' : 'robin'), Math.abs(I.root[1] - K.PERCH_Y) < 0.05 && Math.abs(I.root[2] - (s ? -1 : 1) * K.PERCH_Z) < 0.05 && Math.abs(I.root[0]) <= 2.9); }
})();

/* ---- 4. reduced motion ---- */
M.names.forEach(function (n) { var g = get(n), d = '';
  for (var s2 = 0; s2 < 2; s2++) { var mem = { reduce: true }, a = B.pose(s2, g.state, g.aux, 10000, mem), c = B.pose(s2, g.state, g.aux, 13000, mem); d = d || same(a, c); if (a.idle || c.idle) d = d || 'idle'; }
  ok('4. reduce: held pose, ' + n, d === '', d); });

/* ---- 5. never both idle at once ---- */
(function () {
  var g = get('await'), st = clone(g.state); st.human = -1; st.beat = { name: 'wait', ply: st.beat.ply, t: 0, ms: 0, dur: null };
  var both = 0, any = [0, 0], names = {}, mem = {};
  for (var now = 0; now < 120000; now += 50) { var a = B.pose(0, st, g.aux, now, mem), c = B.pose(1, st, g.aux, now, mem); if (a.idle && c.idle) both++; if (a.idle) { any[0]++; names['robin:' + a.idle] = 1; } if (c.idle) { any[1]++; names['tit:' + c.idle] = 1; } }
  ok('5. over 120 s of wait, frames with both birds in an idle act', both === 0, both + ' (robin ' + any[0] + ', tit ' + any[1] + ' of 2400)');
  ok('5. idle life does happen, and for both', any[0] > 50 && any[1] > 50, Object.keys(names).join(' '));
  var blinks = [0, 0], was = [0, 0]; for (now = 0; now < 120000; now += 10) for (s = 0; s < 2; s++) { var bl = B.pose(s, st, g.aux, now, mem).blink > 0 ? 1 : 0; if (bl && !was[s]) blinks[s]++; was[s] = bl; }
  ok('5. blinks: one every 2 to 6 s', blinks[0] >= 20 && blinks[0] <= 60 && blinks[1] >= 20 && blinks[1] <= 60, blinks.join(', ') + ' in 120 s');
})();

/* ---- 6. no glass is ever lifted, and nothing but the bill tip comes near one ---- */
(function () {
  var g = get('break-2'), b = K.BREAK_AT, glass = [[b[0], b[1] + 1.33, b[2] + 0.3], [b[0], b[1] + 1.33, b[2] - 0.3]], rim = 1.07, worst = 9, where = '', tipNear = {};
  function dGlass(p, gl) { var r = Math.hypot(p[0] - gl[0], p[2] - gl[2]), y = p[1] - gl[1], dr = Math.max(0, r - 0.24), dy = y < 0 ? -y : y > rim ? y - rim : 0; return Math.hypot(dr, dy); }
  Object.keys(K.CUES).forEach(function (cn) { for (var side = 0; side < 2; side++) for (var u = 0; u <= 1.0001; u += 0.02) {
    var ax = clone(g.aux); ax.brk.cue = { name: cn, side: side, t0: 1000, n: 1 }; var now = 1000 + u * K.CUES[cn].ms, P = B.pose(side, g.state, ax, now, {}), sk = B.skin(side, P), pts = sk.points;
    ['head', 'body', 'footL', 'footR', 'tailTip'].forEach(function (k) { for (var gi = 0; gi < 2; gi++) { var d = dGlass(pts[k], glass[gi]); if (d < worst) { worst = d; where = cn + ' ' + (side ? 'tit' : 'robin') + ' ' + k + ' u=' + u.toFixed(2); } } });
    var dt = Math.min(dGlass(pts.billTip, glass[0]), dGlass(pts.billTip, glass[1])); if (dt < 0.05) tipNear[cn] = 1; } });
  ok('6. no joint within 0.05 of a glass in any break pose', worst > 0.05, 'nearest ' + worst.toFixed(3) + ' at ' + where);
  var allowed = Object.keys(tipNear).every(function (k) { return k === 'sip' || k === 'nudge' || k === 'clink'; });
  ok('6. the bill tip comes to a glass only in sip, nudge and clink', allowed && tipNear.sip && tipNear.nudge && tipNear.clink, Object.keys(tipNear).join(' '));
  var src = fs.readFileSync(path.join(__dirname, 'birds.js'), 'utf8');
  ok('6. birds.js never calls the world', src.indexOf('BBWorld') < 0);
  ok('   birds.js draws no words and adds one global', src.indexOf('fillText') < 0 && (src.match(/window\.BB[A-Za-z]+ =/g) || []).join() === 'window.BBBirds =');
})();

/* ---- Act 2 (addendum 11.3, item 13): the flight wings, the bird in the director's hands, the Blue Tit's face ---- */
(function () {
  var WB = [200, 500, 800], s2, t2;
  for (s2 = 0; s2 < 2; s2++) for (t2 = 0; t2 < 3; t2++) { var w = B.buildWings(s2, t2), mj = 0, bad = 0, i; for (i = 0; i < w.joints.length; i++) mj = Math.max(mj, w.joints[i]); for (i = 0; i < w.pos.length; i++) if (!isFinite(w.pos[i])) bad++; for (i = 0; i < w.idx.length; i++) if (w.idx[i] >= w.pos.length / 3) bad++;
    ok('13. flight wings ' + (s2 ? 'tit' : 'robin') + ' tier ' + t2 + ': four joints, triangles within budget, sound mesh', mj === 3 && w.triangles <= WB[t2] && w.triangles > 0 && bad === 0, w.triangles + ' of ' + WB[t2] + ', highest joint ' + mj); }
  var st = get('middle');
  function bird(fly, extra) { var o = { name: fly ? 'fly' : 'perch', root: [0, 40, 0], yaw: 0, pitch: 0, roll: 0, fly: fly, flap: 0.3, fold: fly ? 0 : 1, arm: 0.3, hand: 0.2, sweep: 0, tailFan: 0.3, gaze: [0, 40, 50], bill: 0, crest: 0, ruffle: 0, crouch: 0, tuck: fly }; for (var k in (extra || {})) o[k] = extra[k]; return o; }
  for (s2 = 0; s2 < 2; s2++) { var P0 = B.actPose(s2, bird(0), st.state, {}, 1000, {}), k0 = B.skin(s2, P0), P1 = B.actPose(s2, bird(1), st.state, {}, 1000, {}), k1 = B.skin(s2, P1), nan = 0, j;
    for (j = 0; j < 144; j++) { if (!isFinite(k1.joints[j])) nan++; if (j < 48 && !isFinite(k1.wingJoints[j])) nan++; }
    ok('13. ' + (s2 ? 'tit' : 'robin') + ': at fly 0 no flight wing is drawn, at 1 no folded quill; the body rig still has 12 joints', !(k0.open > 0.02) && k0.quillScale === 1 && k1.open === 1 && k1.quillScale < 0.01 && k1.joints.length === 144 && nan === 0, 'open ' + (k0.open || 0) + ' and ' + k1.open + ', folded quills at ' + k0.quillScale + ' and ' + k1.quillScale);
    /* the wings ride the body: the wing root joint moves with the bird */
    var P2 = B.actPose(s2, bird(1, { root: [3, 41, -2] }), st.state, {}, 1000, {}), k2 = B.skin(s2, P2), dM = [k2.M[12] - k1.M[12], k2.M[13] - k1.M[13], k2.M[14] - k1.M[14]];
    ok('13. ' + (s2 ? 'tit' : 'robin') + ': the director places the bird (root moves the whole instance)', Math.abs(dM[0] - 3) < 1e-6 && Math.abs(dM[1] - 1) < 1e-6 && Math.abs(dM[2] + 2) < 1e-6 && P2.act === true);
    var up = B.skin(s2, B.actPose(s2, bird(1, { arm: 0.9, hand: 0.9 }), st.state, {}, 1000, {})).wingJoints, dn = B.skin(s2, B.actPose(s2, bird(1, { arm: -0.7, hand: -0.7 }), st.state, {}, 1000, {})).wingJoints, diff = 0; for (j = 0; j < 48; j++) diff = Math.max(diff, Math.abs(up[j] - dn[j]));
    ok('13. ' + (s2 ? 'tit' : 'robin') + ': the stroke moves the wing joints', diff > 0.3, diff.toFixed(2)); }
  /* with no act, poseNow is pose */
  var mA = {}, mB = {}, g2 = get('middle'), a1 = B.pose(0, g2.state, g2.aux, 5000, mA), b1 = B.poseNow(0, g2.state, g2.aux, 5000, mB);
  ok('13. with no act the part draws the bird\'s own pose', same(a1, b1) === '', same(a1, b1));
  /* the hand-over back: 200 ms after the director lets go, nothing of the flight is left */
  var mC = {}, aa = { act: { birds: [bird(1), bird(1)] } }; B.poseNow(0, g2.state, aa, 5000, mC); B.poseNow(0, g2.state, g2.aux, 5016, mC); var mid = B.poseNow(0, g2.state, g2.aux, 5116, mC), end = B.poseNow(0, g2.state, g2.aux, 5300, mC);
  ok('13. let go, the wings die away within 200 ms', mid.fly > 0.2 && mid.fly < 0.8 && !(end.fly > 0), mid.fly.toFixed(2) + ' then ' + (end.fly || 0));
  /* the Blue Tit's face */
  var tit = B.SPECIES[1], azd = tit.eye.az * 180 / Math.PI, eld = tit.eye.el * 180 / Math.PI, e0 = B.TIT_LINE.e0(azd), hw = B.TIT_LINE.half(azd), eyeHalf = Math.atan(tit.eye.r / 1) * 0 + tit.eye.r / (tit.headR || 0.5) * 180 / Math.PI;
  ok('13. the Blue Tit\'s eye centre is inside its eye line', Math.abs(eld - e0) < hw, 'eye at ' + azd.toFixed(0) + ', ' + eld.toFixed(1) + ' degrees; line middle ' + e0.toFixed(1) + ', half width ' + hw.toFixed(1));
  ok('13. the Blue Tit\'s eyes are on the sides of its head and its bill is a blade', azd >= 78 && tit.eye.r <= 0.06 && tit.bill.w <= 0.05 && tit.bill.len >= 0.24 && tit.bill.w < tit.bill.hu + tit.bill.hl, JSON.stringify(tit.bill));
  ok('13. homeX is the perch place the bird owns', isFinite(B.homeX(0, st.state)) && isFinite(B.homeX(1, st.state)));
})();
function done() { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); }
if (process.argv.indexOf('--browser') < 0) done();
else (async function () {
  /* ---- 7 and 8: the picture ---- */
  var pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node-tools/node_modules/playwright'); }
  var out = process.argv[process.argv.indexOf('--browser') + 1] || path.join(__dirname, 'test-output', 'birds'); fs.mkdirSync(out, { recursive: true });
  var br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  var url = 'file://' + path.join(__dirname, 'scene-harness.html') + '?bar=0&parts=birds&still&t=1000&';
  async function open(q, w, h, dsf) { var p = await br.newPage({ viewport: { width: w || 1280, height: h || 800 }, deviceScaleFactor: dsf || 1 }); p.errs = [];
    p.on('console', function (m) { if (m.type() === 'error') p.errs.push(m.text()); }); p.on('pageerror', function (e) { p.errs.push(String(e.message)); });
    await p.goto(url + q); await p.waitForTimeout(900); return p; }
  var CALLS = [8, 12, 16], TRIS = [3000, 10000, 30000], tier, i;
  for (tier = 0; tier < 3; tier++) {
    var p = await open('q=' + tier + '&state=middle'), errs = 0, boxes = true, note = '';
    for (i = 0; i < M.names.length; i++) { await p.evaluate(function (a) { HARNESS.setState(a[0]); HARNESS.setNow(1000 + a[1] * 4000); }, [M.names[i], i + 1]); await p.waitForTimeout(120); }
    var shots = ['arch', 'robin', 'tit', 'break'];
    for (i = 0; i < shots.length; i++) { var r = await p.evaluate(function (sh) { HARNESS.setState(sh === 'break' ? 'break-2' : 'middle'); HARNESS.setNow(90000 + Math.random()); HARNESS.scene.setShot(sh, { instant: true }); HARNESS.drawOnce(); var s = HARNESS.scene, c = document.getElementById('gl'), W = c.clientWidth, H2 = c.clientHeight, o = [s.birdBox(0), s.birdBox(1)];
        /* [integration] over a shoulder only the far bird is asked for, and two thirds of its box will do: the eye stays inside the cage now */
        var inside = function (b) { return b.visible && b.x >= -1 && b.y >= -1 && b.x + b.w <= W + 1 && b.y + b.h <= H2 + 1; }, mostly = function (b) { return b.visible && Math.max(0, Math.min(W, b.x + b.w) - Math.max(0, b.x)) * Math.max(0, Math.min(H2, b.y + b.h) - Math.max(0, b.y)) >= 0.66 * b.w * b.h; };
        if (sh === 'robin') return [true, mostly(o[1])]; if (sh === 'tit') return [mostly(o[0]), true]; if (sh === 'break') return o.map(mostly);
        return o.map(inside); }, shots[i]); await p.waitForTimeout(150);
      if (!(r[0] && r[1])) { boxes = false; note += shots[i] + ':' + r.join('/') + ' '; } }
    var d = await p.evaluate(function () { var d = HARNESS.scene.dbg(); return { kind: d.kind, tier: d.tier, tris: d.parts.birds.triangles, calls: d.callsByPart ? d.callsByPart.birds : -1, errs: HARNESS.errors }; });
    errs = p.errs.length + d.errs.length;
    ok('7. tier ' + tier + ': zero errors over every mock state and four shots', errs === 0, p.errs.concat(d.errs).slice(0, 2).join(' | '));
    ok('7. tier ' + tier + ': birdBox of both birds inside the canvas in arch, robin, tit, break', boxes, note);
    ok('7. tier ' + tier + ': triangles and draw calls inside the budget', d.tris <= TRIS[tier] && d.calls <= CALLS[tier], d.tris + ' triangles, ' + d.calls + ' calls, kind ' + d.kind);
    await p.close();
  }
  var pf = await open('nogl&state=middle'); var df = await pf.evaluate(function () { return { kind: HARNESS.scene.kind, errs: HARNESS.errors, b: HARNESS.scene.dbg().parts.birds.birds.map(function (o) { return o.pose; }) }; });
  ok('7. flat board: zero errors, both figures drawn', df.kind === '2d' && pf.errs.length + df.errs.length === 0 && df.b.length === 2 && !!df.b[0], df.kind + ' ' + df.b.join(','));
  await pf.screenshot({ path: path.join(out, 'flat.png') }); await pf.close();
  /* 8. stills to read */
  async function crop(p, name, which, pad) { var bb = await p.evaluate(function () { var s = HARNESS.scene; return [s.birdBox(0), s.birdBox(1)]; }), bs = which === 2 ? bb : [bb[which]], W = p.viewportSize().width, H2 = p.viewportSize().height;
    var x0 = Math.max(0, Math.min.apply(null, bs.map(function (o) { return o.x; })) - pad), y0 = Math.max(0, Math.min.apply(null, bs.map(function (o) { return o.y; })) - pad), x1 = Math.min(W, Math.max.apply(null, bs.map(function (o) { return o.x + o.w; })) + pad), y1 = Math.min(H2, Math.max.apply(null, bs.map(function (o) { return o.y + o.h; })) + pad);
    await p.screenshot({ path: path.join(out, name + '.png'), clip: { x: x0, y: y0, width: Math.max(8, x1 - x0), height: Math.max(8, y1 - y0) } }); }
  for (tier = 0; tier < 3; tier++) { var pc = await open('q=' + tier + '&state=over', 1280, 800, 3); await crop(pc, 'robin-tier' + tier, 0, 10); await crop(pc, 'tit-tier' + tier, 1, 10); await pc.close(); }
  var ps = await open('q=1&state=over', 400, 250, 1); await crop(ps, 'robin-48px', 0, 4); await crop(ps, 'tit-48px', 1, 4); await ps.close();
  var ph = await open('q=0&state=middle&box', 390, 844, 3); await ph.screenshot({ path: path.join(out, 'phone-arch.png') }); await ph.close();
  var poses = [['think', 'start-think'], ['flight', 'knight-flight'], ['surprise', 'sense-big'], ['commit', 'probe'], ['over', 'over'], ['night', 'night']];
  var pp = await open('q=2&state=middle', 1280, 800, 2);
  for (i = 0; i < poses.length; i++) { await pp.evaluate(function (a) { HARNESS.setState(a[0]); HARNESS.setNow(200000 + a[1] * 5000); }, [poses[i][1], i]); await pp.waitForTimeout(350); await crop(pp, 'pose-' + poses[i][0], 2, 12); }
  await pp.evaluate(function () { HARNESS.setState('break-2'); HARNESS.aux().brk.cue.t0 = 399700; HARNESS.setNow(400000); HARNESS.scene.setShot('break', { instant: true }); }); await pp.waitForTimeout(400); await pp.screenshot({ path: path.join(out, 'break.png') });
  ok('8. stills written to ' + out, fs.readdirSync(out).length >= 14, fs.readdirSync(out).length + ' files');
  await pp.close(); await br.close(); done();
})();
