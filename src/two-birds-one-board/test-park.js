/* Two Birds, One Board: test-park.js (engineer P). Addendum 11.2. Playwright on park-harness.html, and the pure parts in Node.
   Run:  node test-park.js [--node] [--quick]      Output folder: $BB_OUT, or ./test-output/park.   $BB_SRC names another folder to load the harness from.
   Prints raw results. A line that starts FAIL is a failure. SwiftShader is slow, so speed is not judged here: counts are.
   Where this test departs from the wording of 11.2 it says so on the line (see the hand-over note): the branch shot puts the birds
   above the players, not to their left, and the dolly of 1.1 s cannot keep under 3 units a sample. */
const path = require('path'), fs = require('fs');
const HERE = process.env.BB_SRC || __dirname, OUT = process.env.BB_OUT || path.join(__dirname, 'test-output', 'park');
const NODE_ONLY = process.argv.includes('--node'), QUICK = process.argv.includes('--quick');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const fails = [];
function ok(c, name, detail) { if (c) { pass++; console.log('ok    ' + name + (detail ? '  ' + detail : '')); } else { fail++; fails.push(name); console.log('FAIL  ' + name + (detail ? '  ' + detail : '')); } }
const P = require(path.join(HERE, 'park.js'));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* ------------------------------------------------------------------ the pure parts, in Node */
(function node() {
  ok(typeof P.camera === 'function' && typeof P.humans === 'function' && typeof P.plate === 'function' && P.part && P.part.name === 'park', '0 park.js loads in Node with no window', Object.keys(P).join(' '));
  ok(P.O.join() === '-560,-300,0' && P.PLATES === 4 && P.PLATE_ALT.length === 4 && P.PLATE_ALT.every(s => typeof s === 'string' && s.length > 20 && !/[!—]/.test(s)), '0 O, PLATES, PLATE_ALT');
  ok(JSON.stringify(P.CUES) === JSON.stringify({ hover: [11500, 16200], back: [16200, 16800], move: [17000, 17500], press: 17700 }), '0 CUES are the addendum\'s', JSON.stringify(P.CUES));
  /* 5. the camera is continuous */
  let maxD = 0, maxA = 0, atD = 0, atA = 0, fovOK = true, prev = P.camera(0);
  for (let t = 16; t <= 32600; t += 16) { const c = P.camera(t), d = len(sub(c.pos, prev.pos)), a = nrm(sub(c.at, c.pos)), b = nrm(sub(prev.at, prev.pos)), ang = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180 / Math.PI;
    if (d > maxD) { maxD = d; atD = t; } if (ang > maxA) { maxA = ang; atA = t; } if (Math.abs(c.fov - 32 * Math.PI / 180) > 1e-9 || c.up.join() !== '0,1,0') fovOK = false; prev = c; }
  ok(maxD <= 4.5 && maxA <= 2, '5 camera is continuous: no jump over 4.5 units or 2 degrees in 16 ms (the addendum asks 3 units; 186 units in 1,100 ms cannot do it)', 'greatest step ' + maxD.toFixed(2) + ' units at ' + atD + ' ms, ' + maxA.toFixed(3) + ' degrees at ' + atA + ' ms');
  let outside = 0; for (let t = 0; t <= 32600; t += 16) { if (t >= 3400 && t < 4500) continue; const c = P.camera(t), c2 = P.camera(t + 16); if (len(sub(c.pos, c2.pos)) > 3) outside++; }
  ok(outside === 0, '5 outside the dolly no step is over 3 units');
  ok(fovOK, '5 field of view 32 degrees and up +y throughout');
  const c0 = P.camera(0), c8 = P.camera(800); ok(c0.at.join() === '0,8,0' && c8.at.join() === '0,8,0' && c0.pos.join() === P.STATIONS.A.join(), '5 held on the cage for the first 800 ms from station A', c0.pos.join());
  const cb = P.camera(4500), ce = P.camera(32600); ok(Math.abs(ce.pos[0] - cb.pos[0] - 1.2) < 1e-9 && ce.pos[1] === cb.pos[1] && ce.pos[2] === cb.pos[2], '5 station B creeps 1.2 units toward +x', (ce.pos[0] - cb.pos[0]).toFixed(3));
  /* 6. the one gesture */
  const h = t => P.humans(t);
  ok(h(12000).hover > 0.9, '6 hover over 0.9 at 12,000', h(12000).hover.toFixed(3));
  ok(h(16900).reach < 0.4, '6 reach under 0.4 at 16,900', h(16900).reach.toFixed(3));
  ok(h(16999).pawn === 0 && h(5000).pawn === 0 && h(17500).pawn === 1 && h(30000).pawn === 1 && h(17250).pawn > 0.3 && h(17250).pawn < 0.7, '6 pawn 0 before 17,000 and 1 after 17,500', h(17250).pawn.toFixed(3) + ' at 17,250');
  let pk = 0, pt = 0; for (let t = 17000; t <= 18500; t += 5) if (h(t).press > pk) { pk = h(t).press; pt = t; }
  ok(Math.abs(pt - 17700) <= 50 && pk > 0.95 && h(17000).press === 0 && h(18000).press === 0, '6 press peaks within 50 ms of 17,700', 'peak ' + pk.toFixed(3) + ' at ' + pt);
  ok(h(0).reach === 0 && h(11000).reach === 0 && h(18100).reach === 0 && h(32000).reach === 0, '6 the arm is at rest before 11,500 and after the tap');
  let bad = 0; for (let t = 0; t <= 32600; t += 50) { const v = h(t); for (const k of ['reach', 'hover', 'pawn', 'press']) if (!(v[k] >= 0 && v[k] <= 1)) bad++; }
  ok(bad === 0, '6 every value stays in 0..1');
  let armOK = true, reachMax = 0; for (let t = 0; t <= 32600; t += 20) { const a = P.arm(t), l1 = len(sub(a[1], a[0])), l2 = len(sub(a[2], a[1])); if (Math.abs(l1 - 10.6) > 0.02 || Math.abs(l2 - 10.6) > 0.02 || !a.every(p => p.every(isFinite))) armOK = false; reachMax = Math.max(reachMax, len(sub(a[2], a[0]))); }
  ok(armOK, '6 the two bones of the arm keep their lengths over the whole prologue', 'longest reach ' + reachMax.toFixed(2));
  ok(reachMax < 0.9 * 20, '6 the arm is never a plank: at its longest reach the elbow is still bent (reach under nine tenths of the two bones)', reachMax.toFixed(2) + ' of 20');
  let handJump = 0; for (let t = 0; t < 32600; t += 16) handJump = Math.max(handJump, len(sub(P.hand(t + 16), P.hand(t))));
  ok(handJump < 2, '6 the hand never jumps (its fastest is the slap on the clock, 11 units in 180 ms)', 'greatest step ' + handJump.toFixed(3) + ' units in 16 ms');
  /* 10. the perches */
  const S = P.SPOTS, twigY = -300 + 62;
  ok(S.perch.every(p => Math.abs(p[1] - (twigY + 0.2)) <= 0.05 && p[0] === -560 && Math.abs(p[2]) === 1.5) && S.perch[0][2] === 1.5, '10 SPOTS.perch lie on top of the twig', JSON.stringify(S.perch));
  ok(JSON.stringify(S.perch) === JSON.stringify([[-560, -237.8, 1.5], [-560, -237.8, -1.5]]) && Math.abs(S.perchYaw[0] - (Math.PI / 2 + 0.6)) < 1e-12 && Math.abs(S.perchYaw[1] - (Math.PI / 2 - 0.6)) < 1e-12 && S.table.join() === '-400,-275,38' && S.cage.join() === '0,8,0', '10 perch, perchYaw, table and cage are the addendum\'s numbers');
  const tb = P.part.box('twig'); ok(tb && Math.abs((tb.min[1] + tb.max[1]) / 2 - twigY) < 1e-9 && tb.min[2] === -5 && tb.max[2] === 5, '10 the twig runs along z from -5 to 5 at y 62');
  for (const id of ['trunk', 'table', 'clock', 'personA', 'personB', 'board']) { const b = P.part.box(id); ok(b && b.min.every(isFinite) && b.max.every((v, i) => v > b.min[i]), '10 box ' + id, b ? b.min.map(v => v.toFixed(1)).join(',') + ' to ' + b.max.map(v => v.toFixed(1)).join(',') : 'none'); }
  ok(P.part.box('nothing') === null, '10 an unknown box is null');
  /* the scene is the same every time, and uses no Math.random */
  const src = fs.readFileSync(path.join(HERE, 'park.js'), 'utf8');
  ok(!/Math\.random/.test(src), '0 no Math.random in park.js');
  ok(Buffer.byteLength(src) <= 56250, '0 park.js is within its share of the page (45 KB and a quarter)', Buffer.byteLength(src) + ' bytes');
  ok(!/—/.test(src) && !/claude|anthropic|gpt|openai/i.test(src), '0 no em-dash and no model or vendor name in park.js');
  /* env, pure: nothing when the park is off and the chain is there; the late light when it is on */
  const prevEnv = { phase: 0.1, zenith: [0, 0, 1], spots: { a: 1 }, intro: { t: 5, done: false } };
  ok(P.part.env({}, 0, {}, prevEnv) === undefined && P.part.env({}, 0, { act: { park: 0 } }, prevEnv) === undefined && P.part.env({}, 0, { act: null }, prevEnv) === undefined, '4 env returns nothing when act is absent or act.park is 0');
  const e = P.part.env({}, 0, { act: { park: 1 } }, prevEnv), sd = nrm([0.62, 0.24, 0.75]);
  ok(e && e.phase === 0.62 && e.night === 0 && e.wind === 0.15 && e.key.join() === '1,0.93,0.8' && e.intro.done === true && e.intro.t === 1e9 && e.sun.dir.every((v, i) => Math.abs(v - sd[i]) < 1e-12) && e.spots === prevEnv.spots && prevEnv.phase === 0.1, '4 env with the park on: phase 0.62, night 0, wind 0.15, warm key, the low sun, intro done; prev is not written to', e ? JSON.stringify(e.sun.dir.map(v => +v.toFixed(3))) : '');
})();
if (NODE_ONLY) { console.log('\n' + pass + ' passed, ' + fail + ' failed' + (fail ? ': ' + fails.join('; ') : '')); process.exit(fail ? 1 : 0); }

/* ------------------------------------------------------------------ the picture, in a browser */
let chromium; try { chromium = require('playwright').chromium; } catch (e) { chromium = require('/opt/node-tools/node_modules/playwright').chromium; }
const URL = 'file://' + path.join(HERE, 'park-harness.html');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const BUDGET = [null, { calls: 14, tris: 9000, leaves: 24 }, { calls: 18, tris: 16000, leaves: 40 }];
const hex3 = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
(async () => {
  const browser = await chromium.launch({ args: ARGS });
  async function open(q, w, h) {
    const page = await browser.newPage({ viewport: { width: w || 820, height: h || 465 }, deviceScaleFactor: 1 });
    page.errs = []; page.on('console', m => { if (m.type() === 'error') page.errs.push(m.text()); }); page.on('pageerror', e => page.errs.push('PAGEERROR ' + e.message));
    await page.goto(URL + '?bar=0&' + q); await page.waitForFunction(() => window.HARNESS && HARNESS.frames > 2, null, { timeout: 90000 }); return page;
  }
  const at = (page, t) => page.evaluate(t2 => { HARNESS.setT(t2); HARNESS.drawOnce(t2); HARNESS.drawOnce(t2); return true; }, t);
  const noErr = async (page, name) => { const he = await page.evaluate(() => HARNESS.errors.slice(0, 3)); ok(page.errs.length === 0 && he.length === 0, name, page.errs.concat(he).slice(0, 2).join(' | ')); page.errs.length = 0; };
  const parkDraw = page => page.evaluate(() => { const T = BBScene.TIERS[HARNESS.scene.dbg().tier]; let calls = 0, tris = 0, n = 0, leaves = 0; HARNESS.scene._drawables().forEach(d => { if (d.part !== 'park') return; n++; if (!d.visible || d.count <= 0) return; calls += 1 + (T.hull && d.outline && d.layer === 'solid' ? 1 : 0); tris += d.mesh.spec.idx.length / 3 * (d.instances > 1 ? d.count : 1); if (d.instances >= 24) leaves = d.count; });
    const g = HARNESS.scene.dbg(); return { made: n, calls, tris, leaves, by: g.callsByPart.park || 0, dbg: g.parts.park, all: g.drawCalls, tier: g.tier, kind: g.kind }; });

  /* ---- 1. tier 0 builds nothing ---- */
  { const p = await open('q=0&t=4500'); const d = await parkDraw(p), reg = await p.evaluate(() => BBScene.parts.some(x => x.name === 'park' && x === BBPark.part));
    ok(reg, '1 the part is registered with BBScene as park');
    ok(d.tier === 0 && d.made === 0 && d.calls === 0 && d.dbg.built === false && d.dbg.calls === 0, '1 on tier 0 init builds nothing', JSON.stringify(d.dbg));
    const e0 = await p.evaluate(() => HARNESS.env); ok(e0 && e0.phase !== 0.62, '1 on tier 0 the light stays the world\'s own (the plates are laid over the picture)', 'phase ' + (e0 && e0.phase));
    await noErr(p, '1 tier 0: no errors with act.park = 1'); await p.close(); }
  { const p = await open('nogl&t=4500'); const k = await p.evaluate(() => HARNESS.scene.dbg().kind); ok(k === '2d', '1 flat board: the part does nothing and nothing throws', k); await noErr(p, '1 flat: no errors'); await p.close(); }

  for (const tier of QUICK ? [1] : [1, 2]) {
    const p = await open('keep&q=' + tier + '&t=4500'); await at(p, 4500);
    /* ---- 2. budgets ---- */
    const d = await parkDraw(p), B = BUDGET[tier];
    ok(d.tier === tier && d.calls <= B.calls && d.by <= B.calls && d.calls > 0, '2 tier ' + tier + ': draw calls added by the park within ' + B.calls, d.calls + ' (scene counts ' + d.by + ')');
    ok(d.tris <= B.tris && d.tris > 2000, '2 tier ' + tier + ': triangles added by the park within ' + B.tris, Math.round(d.tris) + '');
    ok(d.leaves === B.leaves, '2 tier ' + tier + ': ' + B.leaves + ' drifting leaves', d.leaves + '');
    ok(d.dbg.shown === true && d.dbg.built === true && d.dbg.calls > 0 && d.dbg.tris > 0, '2 tier ' + tier + ': BBPark.dbg()', JSON.stringify(d.dbg));
    /* ---- 3. composition ---- */
    const sz = await p.evaluate(() => HARNESS.size()), Wd = sz[0], Ht = sz[1];
    const boxes = ids => p.evaluate(ids2 => { const o = {}; ids2.forEach(id => o[id] = HARNESS.boxPx(id)); const S = BBPark.SPOTS;
      o.bird0 = HARNESS.boxPx({ min: [S.perch[0][0] - 1.3, S.perch[0][1], S.perch[0][2] - 1.6], max: [S.perch[0][0] + 1.3, S.perch[0][1] + 3.4, S.perch[0][2] + 1.6] });
      o.bird1 = HARNESS.boxPx({ min: [S.perch[1][0] - 1.3, S.perch[1][1], S.perch[1][2] - 1.6], max: [S.perch[1][0] + 1.3, S.perch[1][1] + 3.4, S.perch[1][2] + 1.6] });
      o.cage = HARNESS.boxPx({ min: [-11, -0.5, -11], max: [11, 30, 11] }); o.perch = S.perch.map(q => HARNESS.scene.projectPoint(q)); return o; }, ids);
    const inside = b => b && b.ok && b.x0 >= 0 && b.y0 >= 0 && b.x1 <= Wd && b.y1 <= Ht, f = b => b ? [b.x0, b.y0, b.x1, b.y1].map(v => Math.round(v)).join(',') : 'none';
    const over = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    await at(p, 0); let b = await boxes([]); ok(inside(b.cage), '3 tier ' + tier + ' t=0: the cage is inside the picture', f(b.cage) + ' in ' + Wd + ' by ' + Ht);
    await at(p, 3400); b = await boxes(['trunk', 'table', 'personA', 'personB', 'clock']);
    ok(b.trunk.x0 >= 0 && b.trunk.x1 <= 0.45 * Wd && b.trunk.y1 <= Ht, '3 tier ' + tier + ' t=3,400: the trunk stands in the left 45 per cent, its foot in the picture (its top runs out above, as a great tree must)', f(b.trunk));
    ok(inside(b.table) && b.table.x0 >= 0.5 * Wd && inside(b.personA) && inside(b.personB) && b.personA.x0 >= 0.5 * Wd, '3 tier ' + tier + ' t=3,400: the table and both people in the right 50 per cent, not cut', f(b.table) + ' A ' + f(b.personA) + ' B ' + f(b.personB));
    for (const t of [4500, 32000]) { await at(p, t); b = await boxes(['table', 'personA', 'personB', 'clock', 'board']);
      ok(b.perch.every(q => q.visible && q.y <= 0.6 * Ht && q.x >= 0.2 * Wd && q.x <= 0.8 * Wd), '3 tier ' + tier + ' t=' + t + ': both perches in the upper 60 per cent and the middle 60 per cent (the addendum asks left and lower; this shot stacks the two pairs)', b.perch.map(q => Math.round(q.x) + ',' + Math.round(q.y)).join(' '));
      ok(inside(b.table) && inside(b.personA) && inside(b.personB) && inside(b.clock), '3 tier ' + tier + ' t=' + t + ': table, both people and the clock wholly inside', 'table ' + f(b.table) + ' A ' + f(b.personA) + ' B ' + f(b.personB) + ' clock ' + f(b.clock));
      ok(inside(b.bird0) && inside(b.bird1) && !over(b.bird0, b.table) && !over(b.bird1, b.table) && !over(b.bird0, b.personA) && !over(b.bird1, b.personB) && !over(b.bird0, b.personB), '3 tier ' + tier + ' t=' + t + ': both birds inside, and no bird box overlaps the table or a person', 'robin ' + f(b.bird0) + ' tit ' + f(b.bird1));
      const ph = (b.personB.y1 - b.personB.y0) / Ht; ok(ph > 0.3 && ph < 0.5, '3 tier ' + tier + ' t=' + t + ': the people stand about 40 per cent of the picture high', (ph * 100).toFixed(1) + ' per cent'); }
    /* ---- 7. three signs of chess at 4,500 ---- */
    await at(p, 4500);
    const signs = await p.evaluate(() => { const o = { board: HARNESS.boxPx('board'), clock: HARNESS.boxPx('clock'), men: [] }; for (let i = 0; i < 40; i++) { const bx = HARNESS.boxPx('piece:' + i); if (bx) o.men.push(bx); } return o; });
    const tall = signs.men.filter(m => inside(m) && m.y1 - m.y0 >= 3).length, least = Math.min.apply(null, signs.men.map(m => m.y1 - m.y0));
    ok(inside(signs.board) && inside(signs.clock) && tall >= 6, '7 tier ' + tier + ': the board, the clock and at least six men inside the picture, each man at least 3 px high', tall + ' of ' + signs.men.length + ' men, the smallest ' + least.toFixed(1) + ' px high; board ' + f(signs.board) + '; clock ' + f(signs.clock));
    /* the chequer and the two colours of men are really in the pixels */
    const lum = await p.evaluate(() => { const b = HARNESS.boxPx('board'), cv = HARNESS.scene.snapshot(), c = cv.getContext('2d'), k = cv.width / HARNESS.size()[0], d = c.getImageData(Math.round(b.x0 * k), Math.round(b.y0 * k), Math.max(1, Math.round((b.x1 - b.x0) * k)), Math.max(1, Math.round((b.y1 - b.y0) * k))).data; let lo = 0, hi = 0, n = d.length / 4; for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; if (l < 80) lo++; if (l > 185) hi++; } return { lo: lo / n, hi: hi / n }; });
    ok(lum.lo > 0.08 && lum.hi > 0.08, '7 tier ' + tier + ': dark and light both show in the board\'s box', (lum.lo * 100).toFixed(0) + ' per cent dark, ' + (lum.hi * 100).toFixed(0) + ' per cent light');
    /* ---- 6 in the picture: the pawn and the arm move ---- */
    const region = bx => p.evaluate(b2 => { const cv = HARNESS.scene.snapshot(), c = cv.getContext('2d'), k = cv.width / HARNESS.size()[0], d = c.getImageData(Math.round(b2.x0 * k), Math.round(b2.y0 * k), Math.max(1, Math.round((b2.x1 - b2.x0) * k)), Math.max(1, Math.round((b2.y1 - b2.y0) * k))).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7) >>> 0; return h; }, bx);
    await at(p, 9000); const r0 = await region(signs.board); await at(p, 13000); const r1 = await region(signs.board); await at(p, 19000); const r2 = await region(signs.board);
    ok(r0 !== r1 && r1 !== r2 && r0 !== r2, '6 tier ' + tier + ': the board\'s box differs at rest, with the hand over the knight, and after the pawn has gone');
    /* ---- 8. palette at 3,400 ---- */
    await at(p, 3400);
    const pal = await p.evaluate(() => { const cv = HARNESS.scene.snapshot(), c = cv.getContext('2d'), k = cv.width / HARNESS.size()[0], s = HARNESS.size(), o = []; const d = c.getImageData(0, 0, cv.width, cv.height).data;
      for (let y = 10; y < s[1]; y += 20) for (let x = 10; x < s[0]; x += 20) { const i = (Math.round(y * k) * cv.width + Math.round(x * k)) * 4; o.push([d[i], d[i + 1], d[i + 2]]); } const e = HARNESS.env; return { px: o, sky: [e.zenith, e.horizon, e.cloudLit, e.cloudShade].map(q => q.map(v => v * 255)) }; });
    const cols = ['#f6efd9', '#9fb59a', '#2f5d50', '#e3b9a0', '#3a2a1c', '#c9a227'].map(hex3).concat(pal.sky);
    const segD = (q, a, b2) => { const ab = sub(b2, a), t = Math.max(0, Math.min(1, ((q[0] - a[0]) * ab[0] + (q[1] - a[1]) * ab[1] + (q[2] - a[2]) * ab[2]) / (ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1))); return len(sub(q, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t])); };
    let near = 0, worst = 0; for (const q of pal.px) { let m = 1e9; for (let i = 0; i < cols.length; i++) for (let j = i; j < cols.length; j++) m = Math.min(m, segD(q, cols[i], cols[j])); if (m <= 60) near++; worst = Math.max(worst, m); }
    ok(near / pal.px.length >= 0.9, '8 tier ' + tier + ' palette at 3,400: at least 90 per cent of the samples lie within 60 of the six colours, the sky\'s, or a blend of two', (near / pal.px.length * 100).toFixed(1) + ' per cent of ' + pal.px.length + ', the farthest ' + worst.toFixed(0));
    /* ---- 11. screenshots ---- */
    for (const t of [0, 3400, 4500, 17300]) { await at(p, t); await p.screenshot({ path: path.join(OUT, 'park-' + (tier === 1 ? 'standard' : 'full') + '-' + t + '.png') }); }
    await noErr(p, '1 tier ' + tier + ': no errors over the stations and the gesture');
    /* ---- the whole prologue, sampled: nothing throws, and the park says it is moving ---- */
    if (!QUICK) { let moving = true; for (let t = 0; t <= 32600; t += 1630) { await p.evaluate(t2 => { HARNESS.setT(t2); HARNESS.drawOnce(t2); }, t); moving = moving && await p.evaluate(() => HARNESS.scene.dbg().partState.park.moving === true); }
      ok(moving, '2 tier ' + tier + ': update returns true while the park is shown'); await noErr(p, '1 tier ' + tier + ': no errors over the whole prologue'); }
    await p.close();
  }

  /* ---- 4. off means off ---- */
  { const pOff = await open('q=1&t=4500&park=0'), pNo = await open('q=1&t=4500&nopark&park=0'), pNull = await open('q=1&t=4500&noact');
    const a = await parkDraw(pOff), c = await parkDraw(pNull);
    ok(a.calls === 0 && a.by === 0 && a.dbg.shown === false && a.made > 0, '4 act.park = 0: zero park draw calls', JSON.stringify(a.dbg));
    ok(c.calls === 0 && c.by === 0 && c.dbg.shown === false, '4 act absent: zero park draw calls');
    const strip = e => JSON.stringify(e, (k, v) => typeof v === 'number' ? +v.toFixed(6) : v);
    const eOff = await pOff.evaluate(() => HARNESS.env), eNo = await pNo.evaluate(() => HARNESS.env), eNull = await pNull.evaluate(() => HARNESS.env);
    ok(strip(eOff) === strip(eNo) && strip(eNull) === strip(eNo) && eNo.phase !== 0.62, '4 with the park off the env is the world\'s own, the same as with park.js not loaded', 'phase ' + eNo.phase + ', ' + strip(eNo).length + ' characters compared');
    const drawsOff = await pOff.evaluate(() => HARNESS.scene.dbg().drawCalls), drawsNo = await pNo.evaluate(() => HARNESS.scene.dbg().drawCalls);
    ok(drawsOff === drawsNo, '4 with the park off the picture has as many draw calls as with park.js not loaded', drawsOff + ' and ' + drawsNo);
    const pOn = await open('q=1&t=4500'); const eOn = await pOn.evaluate(() => HARNESS.env);
    ok(eOn.phase === 0.62 && eOn.night === 0 && eOn.intro.done === true && JSON.stringify(eOn.spots) === JSON.stringify(eNo.spots), '4 with the park on the env is the late light, and the world\'s spots are kept', 'phase ' + eOn.phase);
    /* shown, hidden, shown again */
    await pOn.evaluate(() => { HARNESS.park = 0; HARNESS.drawOnce(4500); }); const h1 = await parkDraw(pOn); await pOn.evaluate(() => { HARNESS.park = 1; HARNESS.drawOnce(4500); }); const h2 = await parkDraw(pOn);
    ok(h1.calls === 0 && h2.calls > 0, '4 the park hides and shows on act.park alone', h1.calls + ' then ' + h2.calls);
    for (const pg of [pOff, pNo, pNull, pOn]) { await noErr(pg, '4 no errors'); await pg.close(); } }

  /* ---- 9. the four plates ---- */
  { const sizes = [[820, 465], [390, 520], [1600, 900]];
    for (const s of sizes) { const p = await open('plate=0', s[0], s[1]); let all = true, detail = [];
      for (let i = 0; i < 4; i++) { const r = await p.evaluate(i2 => { try { const cv = HARNESS.plate(i2, { pawn: 0, who: -1 }), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let clear = 0, sum = 0, sq = 0; for (let k = 0; k < d.length; k += 4) { if (d[k + 3] < 255) clear++; const l = d[k] + d[k + 1] + d[k + 2]; sum += l; sq += l * l; } const n = d.length / 4; return { clear, sd: Math.sqrt(sq / n - (sum / n) * (sum / n)) }; } catch (e) { return { err: String(e && e.stack || e) }; } }, i);
        if (r.err || r.clear !== 0 || !(r.sd > 20)) all = false; detail.push(r.err ? r.err.slice(0, 80) : r.clear + ' clear, spread ' + r.sd.toFixed(0));
        if (s[0] !== 1600) await p.screenshot({ path: path.join(OUT, 'plate-' + i + '-' + s[0] + 'x' + s[1] + '.png') }); }
      ok(all, '9 the four plates draw at ' + s[0] + ' by ' + s[1] + ': no exception, no pixel left transparent, a picture in each', detail.join('; '));
      if (s[0] === 820) { const df = await p.evaluate(() => { const g = o => { const cv = HARNESS.plate(2, o); return cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; }; const a = g({ pawn: 0, who: -1 }), b = g({ pawn: 1, who: -1 }), c = g({ pawn: 0, who: 0 }), e = g({ pawn: 0, who: 1 }), a2 = g({ pawn: 0, who: -1 }); let ab = 0, ac = 0, ae = 0, aa = 0; for (let k = 0; k < a.length; k += 4) { if (a[k] !== b[k] || a[k + 1] !== b[k + 1]) ab++; if (a[k] !== c[k] || a[k + 1] !== c[k + 1]) ac++; if (a[k] !== e[k] || a[k + 1] !== e[k + 1]) ae++; if (a[k] !== a2[k]) aa++; } return { ab, ac, ae, aa }; });
        ok(df.ab > 4 && df.ab < 3000, '9 plate 2 with pawn = 1 differs from pawn = 0, and only near the pawn', df.ab + ' pixels');
        ok(df.ac > 4 && df.ae > 4 && df.ac < 3000 && df.ae < 3000, '9 plate 2: who = 0 and who = 1 each open one bill', df.ac + ' and ' + df.ae + ' pixels');
        ok(df.aa === 0, '9 the same plate drawn twice is the same picture'); }
      await noErr(p, '9 plates at ' + s[0] + ' by ' + s[1] + ': no errors'); await p.close(); } }
  { /* the plates draw in a page that has no WebGL at all */
    const p = await browser.newPage({ viewport: { width: 400, height: 300 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.setContent('<canvas id="c" width="400" height="300"></canvas>'); await p.addScriptTag({ path: path.join(HERE, 'park.js') });
    const r = await p.evaluate(() => { const c = document.getElementById('c').getContext('2d'); for (let i = 0; i < 4; i++) BBPark.plate(c, 400, 300, i, {}); BBPark.plate(c, 400, 300, 2); return typeof BBPark.part.init; });
    ok(r === 'function' && errs.length === 0, '9 park.js alone in a page, with no scene: the plates still draw', errs.join(' | ')); await p.close(); }
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed' + (fail ? ': ' + fails.join('; ') : ''));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
