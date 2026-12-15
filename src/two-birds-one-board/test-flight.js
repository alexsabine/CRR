/* Two Birds, One Board: test-flight.js (engineer F). Act 2 addendum, 11.3 items 1 to 12.
   node test-flight.js          prints raw results; exit code 1 if any check fails. Pure Node: no browser. */
'use strict';
var cp = require('child_process'), path = require('path');
var pass = 0, fail = 0;
function ok(name, cond, note) { if (cond) pass++; else fail++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (note !== undefined ? '   [' + note + ']' : '')); }
function f3(x) { return (+x).toFixed(3); }

/* ---- 1. loads with no window; the birds' own pose is untouched when there is no act ---- */
var r1 = cp.spawnSync(process.execPath, ['-e', "var F=require(" + JSON.stringify(path.join(__dirname, 'flight.js')) + ");var D=F.duet.create({seed:1});D.begin(0,{});process.stdout.write(typeof F.create+' '+typeof F.topple.create+' '+D.step().k)"], { encoding: 'utf8' });
ok('1. flight.js loads in Node with no window', r1.status === 0 && r1.stdout === 'function function 0', (r1.stdout || r1.stderr).slice(0, 120));
global.window = global.window || {};
require('./mock-state.js');
var M = global.window.BBMock, K = M.K, B = require('./birds.js'), F = require('./flight.js'), DU = F.duet;
(function () {
  /* 50 recorded triples: recorded from birds.js as it stood before Act 2 (two calls 16 ms apart with one memory, fields rounded to 1e-6, FNV hash) */
  var REC = [[0,"start-think",1000,"f4c1cc6b"],[1,"knight-flight",1733,"12246224"],[0,"sense-big",2466,"a9ba75d6"],[1,"middle",3199,"d8089829"],[0,"promotion",3932,"f46954de"],[1,"castling",4665,"36b8fa9a"],[0,"pawn-stakes",5398,"29558ac4"],[1,"probe",6131,"9282eb40"],[0,"trust-low",6864,"dc090106"],[1,"ask",7597,"d20ad76f"],[0,"await",8330,"616cb454"],[1,"night",9063,"ff813583"],[0,"over",9796,"8534176b"],[1,"break-2",10529,"59698c4f"],[0,"ask-rows",11262,"28159d34"],[1,"start-think",11995,"70a4eae2"],[0,"knight-flight",12728,"6ce990ac"],[1,"sense-big",13461,"1c8e42c"],[0,"middle",14194,"543e0f85"],[1,"promotion",14927,"4feeffac"],[0,"castling",15660,"2a4e7772"],[1,"pawn-stakes",16393,"5cddd1a6"],[0,"probe",17126,"b953f701"],[1,"trust-low",17859,"bb2d808a"],[0,"ask",18592,"28159d34"],[1,"await",19325,"2feb32c"],[0,"night",20058,"46f6b624"],[1,"over",20791,"9966ee86"],[0,"break-2",21524,"d48d05b"],[1,"ask-rows",22257,"fb9e5d38"],[0,"start-think",22990,"f4c1cc6b"],[1,"knight-flight",23723,"6bf48d4c"],[0,"sense-big",24456,"a9ba75d6"],[1,"middle",25189,"48e7aff8"],[0,"promotion",25922,"f46954de"],[1,"castling",26655,"2a5279aa"],[0,"pawn-stakes",27388,"29558ac4"],[1,"probe",28121,"9282eb40"],[0,"trust-low",28854,"dc090106"],[1,"ask",29587,"d20ad76f"],[0,"await",30320,"616cb454"],[1,"night",31053,"ff813583"],[0,"over",31786,"8534176b"],[1,"break-2",32519,"59698c4f"],[0,"ask-rows",33252,"28159d34"],[1,"start-think",33985,"70a4eae2"],[0,"knight-flight",34718,"6ce990ac"],[1,"sense-big",35451,"1c8e42c"],[0,"middle",36184,"543e0f85"],[1,"promotion",36917,"596da86a"]], bad = 0, first = '';
  var FIELDS = ['name', 'root', 'yaw', 'lean', 'headYaw', 'headPitch', 'headRoll', 'gaze', 'crest', 'ruffle', 'sleek', 'tail', 'wing', 'crouch', 'blink', 'bill', 'hop', 'flip', 'eye', 'ground', 'idle', 'hidden'];
  function r(v) { return typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : Array.isArray(v) ? v.map(r) : v; }
  function fnv(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
  REC.forEach(function (q) { var g = M.get(q[1]), mem = {}; B.pose(q[0], g.state, g.aux, q[2], mem); var P = B.pose(q[0], g.state, g.aux, q[2] + 16, mem), o = {}; FIELDS.forEach(function (f) { o[f] = r(P[f]); });
    if (fnv(JSON.stringify(o)) !== q[3]) { bad++; if (!first) first = q[1] + ' side ' + q[0]; } });
  ok('1. BBBirds.pose with no act: 50 recorded poses unchanged', REC.length === 50 && bad === 0, bad + ' differ ' + first);
})();

/* ---- 2. the duet's tables ---- */
(function () {
  var i, j, k, c, bad = 0;
  for (i = 0; i < DU.M; i++) { var s = 0; for (j = 0; j < DU.M; j++) s += DU.A[i][j]; if (Math.abs(s - 1) > 1e-12) bad++; }
  ok('2. A rows sum to 1', bad === 0);
  bad = 0; for (i = 0; i < DU.M; i++) for (k = 0; k < DU.K; k++) { var sb = 0; for (c = 0; c < DU.C; c++) sb += DU.B(i, k, c); if (Math.abs(sb - 1) > 1e-12) bad++; }
  ok('2. B sums to 1 over classes for every motif and place', bad === 0);
  ok('2. jsd(p, p) is 0', DU.jsd([0.1, 0.2, 0.3, 0.4], [0.1, 0.2, 0.3, 0.4]) === 0 && DU.jsd(DU.Q0[0], DU.Q0[0]) === 0);
  var g0 = DU.jsd(DU.Q0[0], DU.Q0[1]); ok('2. start gap is 0.621 within 0.001', Math.abs(g0 - 0.621) < 0.001, g0.toFixed(5));
})();

/* one run in the reference's protocol: singers alternate, 30 phrases */
function run(seed, phrases, o) {
  var D = DU.create({ seed: seed }), singer = 0, out = [], worst = 0;
  for (var n = 0; n < phrases; n++) { var b = D.begin(singer, o || {}), steps = [], k;
    for (k = 0; k < DU.K; k++) { var st = D.step(); steps.push(st); var s0 = 0, s1 = 0; for (var i = 0; i < DU.M; i++) { s0 += st.qSinger[i]; s1 += st.qListener[i]; } worst = Math.max(worst, Math.abs(s0 - 1), Math.abs(s1 - 1)); }
    var e = D.end(); e.steps = steps; e.motif = b.motif; e.singer = b.singer; e.sum = e.bits.reduce(function (a, x) { return a + x; }, 0); out.push(e); singer = 1 - singer; }
  out.worst = worst; return out;
}
/* ---- 3. beliefs stay distributions ---- */
(function () { var w = 0; for (var s = 1; s <= 100; s++) w = Math.max(w, run(s * 31 + 7, 30).worst); ok('3. beliefs sum to 1 within 1e-9 after every call (100 seeds of 30 phrases)', w < 1e-9, w.toExponential(2)); })();

/* ---- 4. the statistics of 7.4 ---- */
function stats(o) { var N = 1000, sum = 0, gap = 0, top = 0, c = 0, whole = 0, keep = 0;
  for (var s = 1; s <= N; s++) run(s * 7919, 30, o).slice(3).forEach(function (x) { sum += x.sum; gap += x.gap; top += x.guess === x.motif ? 1 : 0; whole += x.slips === 0 ? 1 : 0; keep += x.kept ? 1 : 0; c++; });
  return { bits: sum / c, gap: gap / c, listener: top / c, whole: whole / c, keeps: keep / c }; }
(function () {
  function near(a, b) { return Math.abs(a - b) <= 0.03; }
  var a = stats({ earshot: true, attenuate: true }), b = stats({ earshot: false, attenuate: true }), c = stats({ earshot: true, attenuate: false });
  ok('4. as built: listener right 0.999, singer keeps 1.000, whole motif 0.802, gap 0.011, 2.89 bits a phrase', near(a.listener, 0.999) && near(a.keeps, 1) && near(a.whole, 0.802) && near(a.gap, 0.011) && near(a.bits, 2.89), [f3(a.listener), f3(a.keeps), f3(a.whole), f3(a.gap), a.bits.toFixed(2)].join(' '));
  ok('4. out of earshot: listener right 0.244, gap 0.588', near(b.listener, 0.244) && near(b.gap, 0.588), f3(b.listener) + ' ' + f3(b.gap));
  ok('4. no attenuation: singer keeps 0.472, whole motif 0.263, gap 0.624', near(c.keeps, 0.472) && near(c.whole, 0.263) && near(c.gap, 0.624), [f3(c.keeps), f3(c.whole), f3(c.gap)].join(' '));
  /* what the owner asked to see, as numbers */
  ok('4. the listener converges on the sung motif (as built, over 27,000 phrases)', a.listener > 0.99, f3(a.listener));
})();

/* ---- 5. the trace for seed 20261215 ---- */
(function () {
  var r = run(20261215, 6, {}), nm = DU.CLASSES, mn = DU.MOTIF_NAMES;
  function row(x) { return mn[x.motif] + ' ' + x.classes.map(function (c) { return nm[c]; }).join('') + ' ' + x.bits.map(f3).join(' ') + ' gap ' + x.gap.toFixed(4); }
  ok('5. phrase 1 of the trace', row(r[0]) === 'B HULDTL 0.044 0.376 2.928 0.102 0.044 0.044 gap 0.0115', row(r[0]));
  ok('5. phrase 2 of the trace', row(r[1]) === 'C HWWUWL 0.044 7.381 0.273 0.167 0.045 0.044 gap 0.0042', row(r[1]));
  ok('5. motifs of phrases 3 to 6', r.slice(2).map(function (x) { return mn[x.motif]; }).join('') === 'ABBC', r.slice(2).map(function (x) { return mn[x.motif]; }).join(''));
  var r2 = run(20261215, 6, {}); ok('5. same seed, same trace', JSON.stringify(r.map(row)) === JSON.stringify(r2.map(row)));
})();

/* ---- 5b. prediction error falls within a phrase, and jumps when the motif is not the expected one ---- */
(function () {
  var early = 0, late = 0, n = 0, exp = 0, ne = 0, sur = 0, ns = 0, conv = 0, mono = 0;
  for (var s = 1; s <= 300; s++) { var D = DU.create({ seed: s * 104729 }), singer = 0;
    for (var p = 0; p < 30; p++) { var q0 = D.snapshot().q[1 - singer].slice(), b = D.begin(singer, {}), st = [], k; for (k = 0; k < 6; k++) st.push(D.step()); var e = D.end();
      if (p >= 3 && e.slips === 0) { /* a cleanly sung phrase */
        var want = DU.NEXT ? null : null, pm = 0, i; for (i = 1; i < 4; i++) if (q0[i] > q0[pm]) pm = i;   /* what the listener held before the phrase */
        var guessNext = (pm + 1) % 4, peak = Math.max.apply(null, e.bits);
        early += e.bits[1] + e.bits[2]; late += e.bits[4] + e.bits[5]; n++;
        if (b.motif === guessNext) { exp += peak; ne++; } else { sur += peak; ns++; }
        if (st[5].qListener[b.motif] > 0.95) conv++;
        if (st[5].qListener[b.motif] >= st[0].qListener[b.motif] - 1e-9) mono++; }
      singer = 1 - singer; } }
  ok('5b. within a phrase the error falls: mean bits at places 5 and 6 under places 2 and 3', late / n < 0.5 * early / n, (early / n / 2).toFixed(3) + ' then ' + (late / n / 2).toFixed(3) + ' bits a syllable, ' + n + ' phrases');
  ok('5b. the error jumps at a motif change: peak bits when the motif is not the expected next one', sur / ns > 3 * (exp / ne) && sur / ns > 2, (exp / ne).toFixed(2) + ' expected, ' + (sur / ns).toFixed(2) + ' unexpected (' + ne + ', ' + ns + ' phrases)');
  ok('5b. by the sixth syllable the listener holds the sung motif above 0.95', conv / n > 0.99 && mono / n > 0.99, (conv / n).toFixed(4) + ' of clean phrases');
  /* out of earshot nothing is learned */
  var D2 = DU.create({ seed: 5 }); var before = D2.snapshot().q[1].slice(); D2.begin(0, { earshot: false }); for (var k2 = 0; k2 < 6; k2++) D2.step(); var e2 = D2.end(), qa = D2.snapshot().q[1], pr = DU.stepA ? DU.stepA(before) : before, dmax = 0; for (var j = 0; j < 4; j++) dmax = Math.max(dmax, Math.abs(qa[j] - pr[j]));
  ok('5b. out of earshot the listener only rolls its slow layer on', dmax < 1e-12, dmax.toExponential(1));
})();

/* ---- 6. the topple: thresholds ---- */
var TP = F.topple;
function one(kind, speed) { var T = TP.create([{ id: 0, kind: kind, side: 0, x: 0, z: 0 }], { seed: 1, K: K }); T.strike(0, [-1, 0], speed, true); var t = 0, fell = -1; while (t < 3000) { T.step(1000 / 120); t += 1000 / 120; var b = T.bodies()[0]; if (fell < 0 && b.ph >= 2) fell = t; } return { c: T.count(), fell: fell }; }
(function () {
  var lo = 0, hi = 30, i; for (i = 0; i < 30; i++) { var m = (lo + hi) / 2; if (one(4, m).c.standing) lo = m; else hi = m; }
  ok('6. a strike under the threshold leaves a rook standing, over it, down', one(4, lo * 0.95).c.standing === 1 && one(4, hi * 1.05).c.standing === 0, 'threshold ' + hi.toFixed(2) + ' units a second at three quarters of its height');
  var kp = one(1, 12), kk = one(6, 12); ok('6. a king takes longer to fall than a pawn', kp.fell > 0 && kk.fell > kp.fell, Math.round(kp.fell) + ' ms pawn, ' + Math.round(kk.fell) + ' ms king');
})();

/* ---- 7. the topple: the sweep, by seed ---- */
function sweep(stateName, seed) { var A = F.create({ seed: seed, K: K }); A.start('release', 0, { state: M.get(stateName).state }); var c32 = null, nan = 0, under = 0, t, i;
  for (t = 0; t <= 6000; t += 16) { var a = A.tick(t, {}); if (t >= 3200 && !c32) c32 = A.topple().count();
    if (t % 160 === 0) { var P = A.topple().bodies(); for (i = 0; i < P.length; i++) { var b = P[i]; if (!isFinite(b.x + b.y + b.z + b.ang + b.vx)) nan++; if (b.ph < 5 && b.y < K.FLOOR_Y - 1e-6) under++; }
      var ps = a.pieces && a.pieces.m; if (ps) for (i = 0; i < 32; i++) if (ps[i]) for (var j = 0; j < 16; j++) if (!isFinite(ps[i][j])) nan++; } }
  return { c32: c32, end: A.topple().count(), nan: nan, under: under, poses: A.topple().poses() }; }
(function () {
  var s, lo = 99, hi = 0, stand = 0, moving = 0, nan = 0, under = 0, hist = {};
  for (s = 1; s <= 200; s++) { var r = sweep('start-think', s); lo = Math.min(lo, r.end.gone); hi = Math.max(hi, r.end.gone); hist[r.end.gone] = (hist[r.end.gone] || 0) + 1; stand += r.c32.standing; moving += r.end.moving; nan += r.nan; under += r.under; }
  ok('7. opening, seeds 1 to 200: none standing at 3,200 ms', stand === 0, stand);
  ok('7. opening, seeds 1 to 200: 3 to 9 leave through the arch', lo >= 3 && hi <= 9, lo + ' to ' + hi + '  ' + JSON.stringify(hist));
  ok('7. opening, seeds 1 to 200: all at rest by 6,000 ms, no NaN, none under the floor inside the cage', moving === 0 && nan === 0 && under === 0, moving + ' ' + nan + ' ' + under);
  var mid = M.names.filter(function (n) { var k = TP.pieces(M.get(n).state).length; return k >= 12 && k <= 20; })[0] || 'night', nm = TP.pieces(M.get(mid).state).length; stand = moving = nan = under = 0;
  for (s = 1; s <= 50; s++) { var r2 = sweep(mid, s); stand += r2.c32.standing; moving += r2.end.moving; nan += r2.nan; under += r2.under; }
  ok('7. mid-game (' + mid + ', ' + nm + ' pieces), seeds 1 to 50: none standing at 3,200, at rest by 6,000, no NaN, none under the floor', stand === 0 && moving === 0 && nan === 0 && under === 0, [stand, moving, nan, under].join(' '));
  var a = sweep('start-think', 77).poses, b = sweep('start-think', 77).poses, c = sweep('start-think', 78).poses, sameAB = true, sameAC = true, i, j;
  for (i = 0; i < 32; i++) { if ((a[i] === null) !== (b[i] === null)) sameAB = false; if ((a[i] === null) !== (c[i] === null)) sameAC = false; if (a[i] && b[i]) for (j = 0; j < 16; j++) if (a[i][j] !== b[i][j]) sameAB = false; if (a[i] && c[i]) for (j = 0; j < 16; j++) if (a[i][j] !== c[i][j]) sameAC = false; }
  ok('7. same seed, same heap; another seed, another heap', sameAB && !sameAC);
  /* a skip gives the heap a watch gives */
  var A1 = F.create({ seed: 9, K: K }); A1.start('release', 0, { state: M.get('start-think').state }); A1.tick(0, {}); A1.tick(16, {}); A1.skip(32); var g = 0; while (!A1.topple().atRest() && g++ < 2000) A1.tick(32 + g * 16, {});
  var A2 = F.create({ seed: 9, K: K }); A2.start('release', 0, { state: M.get('start-think').state }); for (var t = 0; t <= 12000; t += 16) A2.tick(t, {});
  ok('7. a skipped release leaves as many pieces gone as a watched one', A1.topple().count().gone === A2.topple().count().gone, A1.topple().count().gone + ' and ' + A2.topple().count().gone);
  ok('7. the piece tables match scene.js', JSON.stringify(TP.PIECE_H) === JSON.stringify([0, 0.77, 1.09, 1.25, 0.96, 1.44, 1.60]) && JSON.stringify(TP.PIECE_R) === JSON.stringify([0, 0.28, 0.34, 0.34, 0.34, 0.38, 0.38]));
})();

/* ---- 8. the wingbeat ---- */
(function () {
  for (var s = 0; s < 2; s++) { var nm = s ? 'tit' : 'robin', hz = F.FLIGHT.hz[s], T = 1000 / hz, a = B.wingbeat(s, 123.4, {}), b = B.wingbeat(s, 123.4, {}), c = B.wingbeat(s, 123.4 + 7 * T, {});
    ok('8. wingbeat is pure (' + nm + ')', JSON.stringify(a) === JSON.stringify(b));
    ok('8. flap is periodic at FLIGHT.hz (' + nm + ', ' + hz + ' a second)', Math.abs(a.flap - c.flap) < 1e-9 && Math.abs(a.arm - c.arm) < 1e-9);
    var dn = 0, N = 2000, p = B.wingbeat(s, 0, {}).flap, lo = 9, hi = -9; for (var i = 1; i <= N; i++) { var w = B.wingbeat(s, i * T / N, {}), f = w.flap; if (f < p) dn++; p = f; lo = Math.min(lo, f); hi = Math.max(hi, f); }
    ok('8. the downstroke takes 55 per cent of the cycle within 3 (' + nm + ')', Math.abs(dn / N * 100 - 55) <= 3 && lo >= -1 - 1e-9 && hi <= 1 + 1e-9, (dn / N * 100).toFixed(1) + ' per cent, flap ' + lo.toFixed(2) + ' to ' + hi.toFixed(2));
    var fold = 0, per = s ? 500 : 670; for (var t = 0; t < per * 10; t++) { var g = F.gait(s, t), w2 = F.wingbeat(s, t, { k: g.k, mode: g.mode }); if (w2.fold >= 0.999) fold++; }
    if (s) ok('8. the Blue Tit is shut for 200 ms in every 500 in cruise', Math.abs(fold / 10 - 200) <= 2, (fold / 10) + ' ms'); else ok('8. the Robin never shuts its wings in cruise', fold === 0, fold); }
  ok('8. flight.js and birds.js share one FLIGHT table', JSON.stringify(F.FLIGHT) === JSON.stringify(B.FLIGHT));
  ok('8. the centre heights match the species', F.CEN[0] === B.SPECIES[0].H && F.CEN[1] === B.SPECIES[1].H, F.CEN.join(' ') + ' and ' + B.SPECIES[0].H + ' ' + B.SPECIES[1].H);
})();

/* ---- 9. the director ---- */
var ST = M.get('start-think').state, TL = F.TIMELINE;
function drive(A, from, to, io, each) { for (var t = from; t <= to; t += 16) { var a = A.tick(t, io || { state: ST }); if (each) each(a, t); } }
(function () {
  ok('9. lengths: park 32,600, ascent 8,000, release 7,000, return 3,600', TL.park === 32600 && TL.ascent === 8000 && TL.release === 7000 && TL['return'] === 3600);
  var A = F.create({ seed: 4, K: K }), modes = [], evs = [];
  A.start('park', 0, { state: ST }); drive(A, 0, 42000, { state: ST }, function (a, t) { A.events().forEach(function (e) { if (e.type === 'mode') modes.push(e.to + '@' + t); evs.push(e); }); });
  ok('9. park runs into ascent and ascent into cage, at their lengths', modes.length >= 3 && /^park@/.test(modes[0]) && Math.abs(+modes[1].split('@')[1] - 32600) <= 32 && modes[1].indexOf('ascent') === 0 && modes[2].indexOf('cage') === 0 && Math.abs(+modes[2].split('@')[1] - 40600) <= 48, modes.join(' '));
  var A2 = F.create({ seed: 4, K: K }), m2 = []; A2.start('release', 0, { state: ST }); drive(A2, 0, 9000, { state: ST }, function (a, t) { A2.events().forEach(function (e) { if (e.type === 'mode') m2.push(e.to + '@' + t); }); });
  A2.start('return', 9016, {}); drive(A2, 9016, 14000, { state: ST }, function (a, t) { A2.events().forEach(function (e) { if (e.type === 'mode') m2.push(e.to + '@' + t); }); });
  ok('9. release runs into sky at 7,000; return runs into cage after 3,600', m2.join(' ').indexOf('release@0 sky@70') === 0 && /return@9016 cage@126\d\d$/.test(m2.join(' ')), m2.join(' '));
  /* skip */
  function skipFrom(mode, at) { var X = F.create({ seed: 2, K: K }); X.start(mode === 'sky' || mode === 'return' ? 'release' : mode, 0, { state: ST }); if (mode === 'sky' || mode === 'return') { drive(X, 0, 7600); if (mode === 'return') { X.start('return', 7616, {}); drive(X, 7616, 7616 + at); } } else drive(X, 0, at); X.skip(20000); var a = X.tick(20016, { state: ST }); return { mode: X.mode, act: a, d: X.dbg() }; }
  var k1 = skipFrom('park', 9000), k2 = skipFrom('ascent', 3000), k3 = skipFrom('release', 1500), k4 = skipFrom('return', 900), k5 = skipFrom('sky', 0);
  ok('9. skip in park and in ascent lands in the cage within one tick', k1.mode === 'cage' && k2.mode === 'cage' && k1.act.birds === null && k1.act.camera === null && k1.act.pieces === null);
  ok('9. skip in release lands in the sky with the heap at rest and the dome open', k3.mode === 'sky' && k3.d.pieces.standing === 0 && k3.d.pieces.moving === 0 && k3.act.dome === 1 && !!k3.act.duet, JSON.stringify(k3.d.pieces));
  ok('9. skip in return and in sky lands in the cage', k4.mode === 'cage' && k5.mode === 'cage' && k4.act.pieces === null && k4.act.dome === 0);
  /* hold */
  var H = F.create({ seed: 2, K: K }); H.start('park', 0, { state: ST }); drive(H, 0, 5000); var th = H.dbg().t; drive(H, 5016, 9000, { state: ST, hold: true }); var th2 = H.dbg().t; drive(H, 9016, 9500); 
  ok('9. with hold the clock does not move, and moves again after', th2 === th && H.dbg().t > th2 && H.dbg().t < th2 + 600, th + ' ' + th2 + ' ' + H.dbg().t);
  /* reduce */
  var R = F.create({ seed: 2, K: K, reduce: true }); R.start('park', 0, { state: ST }); ok('9. reduce: park goes straight to the cage', R.mode === 'cage');
  R.start('release', 0, { state: ST }); var a0 = JSON.stringify(R.tick(16, { state: ST }).birds.map(function (b) { return b.root; })), c0 = JSON.stringify(R.tick(16, {}).camera.pos), ph0 = R.duet().phrase, k0 = R.duet().k; drive(R, 32, 8000, { state: ST });
  var a1 = JSON.stringify(R.tick(8016, { state: ST }).birds.map(function (b) { return b.root; })), c1 = JSON.stringify(R.tick(8032, {}).camera.pos);
  ok('9. reduce: release goes straight to the sky, pieces down, and nothing moves without a step', R.mode === 'sky' && R.dbg().pieces.standing === 0 && a0 === a1 && c0 === c1 && R.duet().phrase === ph0 && R.duet().k === k0 && R.tick(8048, {}).moving === false, R.mode + ' phrase ' + R.duet().phrase);
  var seen = []; for (var i = 0; i < 13; i++) { R.tick(9000 + i * 16, { state: ST, step: true }); seen.push(R.duet().k); }
  ok('9. reduce: each step is one syllable', seen.slice(0, 6).join('') === '123456' && R.duet().phrase >= 1, seen.join(' '));
})();

/* ---- 10. the script ---- */
(function () {
  var L = TL.lines, okL = L.length === 14, i; for (i = 0; i < L.length; i++) { if (i && L[i].t < L[i - 1].t + L[i - 1].slot) okL = false; }
  ok('10. TIMELINE.lines: 14 entries that do not overlap, the last ends at 32,600', okL && L[13].t + L[13].slot === 32600, L.length + ' lines, last ends ' + (L[13].t + L[13].slot));
  var A = F.create({ seed: 6, K: K }), lines = [], sings = [], bad = 0; A.start('park', 0, { state: ST });
  drive(A, 0, 50000, { state: ST }, function () { A.events().forEach(function (e) { if (e.type === 'line') { lines.push(e.i); sings.push(e); if (!e.plan || !e.plan.marks || !e.plan.marks.length || !(e.plan.dur > 0) || e.plan.dur > TL.lines[e.i].slot) bad++; } }); });
  ok('10. the line events arrive once each, in order', lines.join(',') === '0,1,2,3,4,5,6,7,8,9,10,11,12,13', lines.join(','));
  var S = F.create({ seed: 6, K: K }), s2 = 0, b2 = 0, syl = 0, phr = 0; S.start('sky', 0, { state: ST }); drive(S, 0, 40000, { state: ST }, function () { S.events().forEach(function (e) { if (e.type === 'sing') { s2++; if (!e.plan || !e.plan.marks || e.plan.marks.length !== 6) b2++; } if (e.type === 'syllable') syl++; if (e.type === 'phrase') phr++; }); });
  ok('10. park: every line carries a song plan that fits its slot', sings.length === 14 && bad === 0, bad + ' bad of ' + sings.length);
  ok('10. sky: every sing plan has six marks (' + s2 + ' phrases)', s2 >= 8 && b2 === 0, b2);
  ok('10. sky: six syllable events to a phrase', phr >= 8 && syl >= phr * 6 && syl <= phr * 6 + 6, syl + ' syllables, ' + phr + ' phrases');
})();

/* ---- 11. the sky and the chase ---- */
(function () {
  var A = F.create({ seed: 3, K: K }); A.start('sky', 0, { state: ST }); var upN = 0, crown = 0, camIn = false, endOn = 0, lo = 99, hi = 0, inCage = 0, out = 0, near = 99, stepMax = 0, prev = null, n = 0, W = 820, Hh = 465, asp = W / Hh, worst = 0;
  function proj(c, p) { var f = [c.at[0] - c.pos[0], c.at[1] - c.pos[1], c.at[2] - c.pos[2]], fl = Math.hypot(f[0], f[1], f[2]); f = [f[0] / fl, f[1] / fl, f[2] / fl]; var r = [-f[2], 0, f[0]], rl = Math.hypot(r[0], r[2]); r = [r[0] / rl, 0, r[2] / rl];
    var u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], d = [p[0] - c.pos[0], p[1] - c.pos[1], p[2] - c.pos[2]], z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2], th = Math.tan(c.fov / 2);
    return [(d[0] * r[0] + d[2] * r[2]) / z / th / asp, (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / z / th, z]; }
  for (var t = 0; t <= 60000; t += 1000 / 60) { var a = A.tick(t, { state: ST, aspect: asp }), b0 = a.birds[0].root, b1 = a.birds[1].root, c = a.camera;
    if (prev && t > 200) stepMax = Math.max(stepMax, Math.hypot(c.pos[0] - prev[0], c.pos[1] - prev[1], c.pos[2] - prev[2])); prev = c.pos.slice();
    if (Math.round(t / (1000 / 60)) % 6 !== 0) continue; n++;
    var d = Math.hypot(b0[0] - b1[0], b0[1] - b1[1], b0[2] - b1[2]); lo = Math.min(lo, d); hi = Math.max(hi, d);
    [b0, b1].forEach(function (b, s) { if (Math.hypot(b[0], b[2]) < K.CAGE_R && b[1] < 30) inCage++; var q = proj(c, [b[0], b[1] + F.CEN[s], b[2]]); worst = Math.max(worst, Math.abs(q[0]), Math.abs(q[1])); if (q[2] <= 0 || Math.abs(q[0]) > 0.84 || Math.abs(q[1]) > 0.84) out++; near = Math.min(near, Math.hypot(c.pos[0] - b[0], c.pos[1] - b[1], c.pos[2] - b[2])); });
    if (c.at[1] > c.pos[1]) upN++; var th6 = Math.atan2(c.pos[2], c.pos[0]) + Math.PI, cr = proj(c, [16 * Math.cos(th6), 30, 16 * Math.sin(th6)]); if (cr[2] > 0 && Math.abs(cr[0]) < 1 && Math.abs(cr[1]) < 1) crown++; camIn = camIn || (Math.hypot(c.pos[0], c.pos[2]) < 20 && c.pos[1] < 34);
    var hd = a.birds[0].yaw, vx6 = c.pos[0] - b0[0], vz6 = c.pos[2] - b0[2], vl6 = Math.hypot(vx6, vz6), cs6 = (Math.sin(hd) * vx6 + Math.cos(hd) * vz6) / vl6; if (Math.abs(cs6) > 0.92) endOn++; }
  ok('11. sky, ' + n + ' samples: the birds are 18 to 55 units apart', n >= 600 && lo >= 18 && hi <= 55, lo.toFixed(1) + ' to ' + hi.toFixed(1));
  ok('11. sky: never inside the cage cylinder below y = 30', inCage === 0, inCage);
  ok('11. chase keeps both in the middle 84 per cent of 820 by 465, never within 6 units of a bird', out === 0 && near >= 6, 'worst ' + worst.toFixed(2) + ' of the half picture, nearest ' + near.toFixed(1));
  ok('11. the camera moves under 1.5 units a frame at 60 frames a second', stepMax < 1.5, stepMax.toFixed(3));
  ok('11. the eye is below the pair and looks up at them, so the sky fills the upper picture; it is never inside the open cage', upN === n && !camIn, upN + ' of ' + n);
  ok('11. the far side of the cage\'s open crown is inside the picture in at least two samples in three', crown >= n * 2 / 3, crown + ' of ' + n);
  ok('11. the Robin is seen from the side: never within 23 degrees of head on or tail on', endOn === 0, endOn + ' of ' + n);
  /* the rise out of the cage: the pair stays in the picture once the camera is theirs */
  var R = F.create({ seed: 3, K: K }), lost = 0, m = 0, wr = 0, domeSeen = false; R.start('release', 0, { state: ST });
  for (var t2 = 0; t2 < 7000; t2 += 1000 / 60) { var a2 = R.tick(t2, { state: ST, aspect: asp }); if (t2 < 3150 || !a2.camera) continue; if (t2 < 3200) { var dq = proj(a2.camera, [0, 26, 0]); domeSeen = dq[2] > 0 && Math.abs(dq[0]) < 0.9 && Math.abs(dq[1]) < 0.95; } m++; for (var s = 0; s < 2; s++) { var q2 = proj(a2.camera, [a2.birds[s].root[0], a2.birds[s].root[1] + F.CEN[s], a2.birds[s].root[2]]); wr = Math.max(wr, Math.abs(q2[0]), Math.abs(q2[1])); if (q2[2] <= 0 || Math.abs(q2[0]) > 0.95 || Math.abs(q2[1]) > 0.95) lost++; } }
  ok('11. release, from 3,150 ms (once the scene has eased out to the director\'s camera) to 7,000: both birds inside the picture in every frame, and the top of the dome is in it as the petals open', m > 200 && lost === 0 && domeSeen, lost + ' of ' + m * 2 + ', worst ' + wr.toFixed(2));
})();

/* ---- 12. the ascent ---- */
(function () {
  var A = F.create({ seed: 3, K: K }); A.start('ascent', 0, { state: ST }); var prev = [null, null], pv = [0, 0], worst = [0, 0], at7 = null, worstAt = [0, 0], hid = 0;
  for (var i = 0; i * (1000 / 60) < 7000; i++) { var t = i * (1000 / 60), a = A.tick(t, { state: ST }); if (!a.birds) break;
    for (var s = 0; s < 2; s++) { var r = a.birds[s].root, end = s === 0 ? 6990 : 6190; if (prev[s] && t > (s === 0 ? 420 : 300) + 100 && t <= end && !(t > 3400 && t < 5040)) { var v = Math.hypot(r[0] - prev[s][0], r[1] - prev[s][1], r[2] - prev[s][2]) * 60; if (pv[s] > 4 && v > 4) { var ch = Math.abs(v - pv[s]) / Math.max(v, pv[s]); if (ch > worst[s]) { worst[s] = ch; worstAt[s] = Math.round(t); } } pv[s] = v; } else pv[s] = 0; prev[s] = r.slice(); }
    if (t >= 6980 && !at7) at7 = a.birds[0].root.slice(); }
  var A3 = F.create({ seed: 3, K: K }); A3.start('ascent', 0, { state: ST }); A3.tick(0, { state: ST }); var e = A3.tick(6999.9, { state: ST }); /* one tick is capped at 100 ms: walk there */
  var A4 = F.create({ seed: 3, K: K }); A4.start('ascent', 0, { state: ST }); var last = null; for (var t4 = 0; t4 <= 6999; t4 += 1) { var a4 = A4.tick(t4, { state: ST }); if (a4.birds) last = a4.birds[0].root.slice(); }
  var want = [B.homeX(0, ST), K.PERCH_Y + 5.5, K.PERCH_Z + 6], d = Math.hypot(last[0] - want[0], last[1] - want[1], last[2] - want[2]);
  ok('12. the Robin at 7,000 ms is within 0.05 of the landing start of the cage opening', d < 0.05, d.toFixed(4) + ' from ' + want.map(function (x) { return x.toFixed(2); }).join(' '));
  ok('12. bird speed is continuous from 100 ms after each leap (420 and 300 ms) to the landing, while seen (they are hidden in the cloud from 3,400 to 5,000): no step over 25 per cent between frames', worst[0] <= 0.25 && worst[1] <= 0.25, 'robin ' + (worst[0] * 100).toFixed(1) + ' per cent at ' + worstAt[0] + ' ms, tit ' + (worst[1] * 100).toFixed(1) + ' per cent at ' + worstAt[1] + ' ms');
  var A5 = F.create({ seed: 3, K: K }), veil = [], park = []; A5.start('ascent', 0, { state: ST }); [2900, 3400, 4000, 4950, 5200, 5700].forEach(function (tt) { var a5; for (var q = A5.dbg().t; q <= tt; q += 16) a5 = A5.tick(q, { state: ST }); veil.push(+a5.veil.toFixed(2)); park.push(a5.park); });
  ok('12. one bank of cloud hides the park going at 3,400, thin cloud follows, a second bank hides the cut at 4,900, and it is clear by 5,450; the park is put away at 3,400', veil[0] === 0 && veil[1] >= 0.99 && veil[2] > 0.15 && veil[2] < 0.6 && veil[3] >= 0.97 && veil[4] > 0.2 && veil[4] < 0.8 && veil[5] === 0 && park[0] === 1 && park[2] === 0, veil.join(' ') + ' park ' + park.join(''));
  var A6 = F.create({ seed: 3, K: K }), whole = 0, seen = 0, a6; A6.start('ascent', 0, { state: ST }); for (var q6 = 0; q6 < 8000; q6 += 10) { a6 = A6.tick(q6, { state: ST }); if (a6.mode !== 'ascent') break; if (a6.veil >= 0.97) whole += 10; if (a6.birds && !a6.birds[0].hidden && a6.t > 3440 && a6.t < 4350) seen += 10; }
  ok('12. the veil is whole for 600 ms at most in all, and the pair is seen flying on between the two banks', whole <= 600 && seen >= 800, whole + ' ms whole, seen for ' + seen + ' ms');
})();

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
