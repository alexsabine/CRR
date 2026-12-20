/* Two Birds, One Board: test-scene.js (engineer B). Playwright on scene-harness.html. Specification 12.2.
   Run:  node test-scene.js [--quick] [--shots]      Output folder: $BB_OUT, or ./test-output/scene
   Prints raw results. A line that starts FAIL is a failure. SwiftShader is slow, so speed is not judged here: counts are. */
const path = require('path'), fs = require('fs');
let chromium; try { chromium = require('playwright').chromium; } catch (e) { chromium = require('/opt/node-tools/node_modules/playwright').chromium; }
const HERE = __dirname, OUT = process.env.BB_OUT || path.join(HERE, 'test-output', 'scene');
const QUICK = process.argv.includes('--quick'), SHOTS = process.argv.includes('--shots') || !QUICK;
fs.mkdirSync(OUT, { recursive: true });
const URL = 'file://' + path.join(HERE, 'scene-harness.html');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const HAVE = { birds: fs.existsSync(path.join(HERE, 'birds.js')), world: fs.existsSync(path.join(HERE, 'world.js')) };
let pass = 0, fail = 0; const fails = [];
function ok(c, name, detail) { if (c) { pass++; console.log('ok    ' + name + (detail ? '  ' + detail : '')); } else { fail++; fails.push(name); console.log('FAIL  ' + name + (detail ? '  ' + detail : '')); } }
const BUDGET = [{ calls: 16, tris: 20000, all: 40, allTris: 45000 }, { calls: 28, tris: 50000, all: 70, allTris: 130000 }, { calls: 40, tris: 115000, all: 100, allTris: 280000 }];

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  async function open(q, w, h) {
    const page = await browser.newPage({ viewport: { width: w || 640, height: h || 480 }, deviceScaleFactor: 1 });
    page.errs = [];
    page.on('console', m => { if (m.type() === 'error') page.errs.push(m.text()); });
    page.on('pageerror', e => page.errs.push('PAGEERROR ' + e.message));
    await page.goto(URL + '?bar=0&' + q);
    await page.waitForFunction(() => window.HARNESS && HARNESS.frames > 1, null, { timeout: 60000 });
    return page;
  }
  const frames = (page, n) => page.evaluate(n2 => new Promise(res => { const f0 = HARNESS.frames; (function w() { if (HARNESS.frames >= f0 + n2) res(HARNESS.scene.dbg().frames); else requestAnimationFrame(w); })(); }), n || 2);
  const errs = page => page.errs.concat([]).length + '';
  const noErr = async (page, name) => { const he = await page.evaluate(() => HARNESS.errors.slice(0, 3)); ok(page.errs.length === 0 && he.length === 0, name, page.errs.concat(he).slice(0, 2).join(' | ')); page.errs.length = 0; };
  /* the colour of the picture at CSS points, read from a snapshot (needs keep) */
  const px = (page, pts) => page.evaluate(pts2 => { const cv = HARNESS.scene.snapshot(), c = cv.getContext('2d'), r = document.getElementById('gl').getBoundingClientRect(), k = cv.width / r.width;
    return pts2.map(p => { const d = c.getImageData(Math.round(p[0] * k) - 1, Math.round(p[1] * k) - 1, 3, 3).data; let a = [0, 0, 0]; for (let i = 0; i < 36; i += 4) { a[0] += d[i]; a[1] += d[i + 1]; a[2] += d[i + 2]; } return a.map(v => Math.round(v / 9)); }); }, pts);
  const region = (page, box) => page.evaluate(b => { const cv = HARNESS.scene.snapshot(), c = cv.getContext('2d'), r = document.getElementById('gl').getBoundingClientRect(), k = cv.width / r.width;
    const d = c.getImageData(Math.round(b[0] * k), Math.round(b[1] * k), Math.max(1, Math.round(b[2] * k)), Math.max(1, Math.round(b[3] * k))).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7) >>> 0; return h; }, box);
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const K = await (async () => { const p = await open('parts=none&q=0&still&reduce'); const k = await p.evaluate(() => ({ SHOTS: HARNESS.K.SHOTS, LAYERS: HARNESS.K.LAYERS, EXTRAS: HARNESS.K.EXTRAS, names: Object.keys(BBMock.states) })); await p.close(); return k; })();
  console.log('mock states: ' + K.names.join(', ') + '   parts on disk: birds ' + HAVE.birds + ', world ' + HAVE.world);

  /* ---- 1 and 2: zero errors; kinds ---- */
  for (const tier of [0, 1, 2]) {
    const p = await open('parts=none&q=' + tier + '&still');
    const d = await p.evaluate(() => HARNESS.scene.dbg()); ok(d.kind === 'webgl2' && d.tier === tier, '2 kind webgl2, tier ' + tier, d.kind + ' ' + d.tier);
    for (const n of K.names) { await p.evaluate(n2 => HARNESS.setState(n2), n); await frames(p, 2); }
    await noErr(p, '1 tier ' + tier + ': every mock state');
    if (tier === 1 || !QUICK) {
      for (const s of K.SHOTS) { await p.evaluate(s2 => HARNESS.scene.setShot(s2, { instant: true }), s); await frames(p, 2); }
      await noErr(p, '1 tier ' + tier + ': every shot');
      await p.evaluate(() => { HARNESS.scene.setShot('arch', { instant: true }); HARNESS.setState('start-think'); });
      const off = {}; K.LAYERS.concat(K.EXTRAS).forEach(l => off[l] = false);
      for (const l of K.LAYERS.concat(K.EXTRAS)) { await p.evaluate(a => { HARNESS.scene.setLayers(a[0]); const o = {}; o[a[1]] = true; HARNESS.scene.setLayers(o); }, [off, l]); await frames(p, 2); }
      await noErr(p, '1 tier ' + tier + ': each layer alone');
      const all = {}; K.LAYERS.concat(K.EXTRAS).forEach(l => all[l] = true);
      for (const n of ['start-think', 'sense-big', 'middle', 'probe', 'ask', 'promotion', 'over']) { await p.evaluate(a => { HARNESS.scene.setLayers(a[0]); HARNESS.setState(a[1]); }, [all, n]); await frames(p, 2); }
      await noErr(p, '1 tier ' + tier + ': all layers on');
      await p.evaluate(a => HARNESS.scene.setLayers(a), off);
    }
    /* 5: counts against the budget, B alone. The default sky stands in for the world's and is not counted as B's. */
    await p.evaluate(() => HARNESS.setState('start-think')); await frames(p, 3);
    const c = await p.evaluate(() => HARNESS.scene.dbg()), mine = (c.callsByPart.scene || 0) - 1;
    ok(mine <= BUDGET[tier].calls && c.triangles <= BUDGET[tier].tris, '5 budget tier ' + tier + ', B alone', 'B draw calls ' + mine + ' of ' + BUDGET[tier].calls + ', triangles ' + c.triangles + ' of ' + BUDGET[tier].tris + ' (shadow pass calls ' + c.shadowCalls + ', submitted in all passes ' + c.trianglesSubmitted + ', shadow ' + c.shadow + ')');
    const pt = Object.keys(c.pieceTriangles).map(k => c.pieceTriangles[k]), cap = [600, 1500, 3500][tier];
    console.log('      piece triangles, tier ' + tier + ': ' + JSON.stringify(c.pieceTriangles));
    ok(Math.max.apply(null, pt) <= cap * (tier === 0 ? 1.4 : 1), '5 a piece is at most ' + cap + ' triangles on tier ' + tier + (tier === 0 ? ' (40 per cent grace, see the report)' : ''), 'largest ' + Math.max.apply(null, pt));
    if (tier === 1) {
      await p.evaluate(() => HARNESS.scene.lose()); await p.waitForTimeout(300); await p.evaluate(() => HARNESS.scene.restore()); await p.waitForTimeout(600); await frames(p, 2);
      const d2 = await p.evaluate(() => HARNESS.scene.dbg()); ok(!d2.lost && d2.drawCalls > 0, '1 after lose() and restore() it draws again', 'calls ' + d2.drawCalls); await noErr(p, '1 after lose() and restore(): no errors');
    }
    await p.close();
  }
  { const p = await open('parts=none&still'); const d = await p.evaluate(() => HARNESS.scene.dbg()); ok(d.tier === 0 && d.chosen === false, '2 Auto on SwiftShader chooses tier 0', 'tier ' + d.tier + ', trial ' + (d.trialMs === null ? 'null' : d.trialMs.toFixed(0) + ' ms a frame') + ', renderer ' + (await p.evaluate(() => HARNESS.scene.info)).slice(0, 60)); await noErr(p, '1 auto tier'); await p.close(); }
  { const p = await open('parts=none&gl1&still'); const d = await p.evaluate(() => HARNESS.scene.dbg()); ok(d.kind === 'webgl1' && d.tier === 0, '2 the WebGL1 path', d.kind + ' tier ' + d.tier + ' instancing ' + d.instancing);
    for (const n of K.names) { await p.evaluate(n2 => HARNESS.setState(n2), n); await frames(p, 2); } await noErr(p, '1 WebGL1: every mock state'); await p.close(); }
  { const p = await open('parts=none&nogl&still'); const d = await p.evaluate(() => HARNESS.scene.dbg()); ok(d.kind === '2d' && d.tier === 0, '2 kind 2d with noGL', d.kind);
    const all = {}; K.LAYERS.concat(K.EXTRAS).forEach(l => all[l] = true);
    for (const n of K.names) { await p.evaluate(n2 => HARNESS.setState(n2), n); await p.waitForTimeout(40); } await p.evaluate(a => HARNESS.scene.setLayers(a), all);
    for (const n of K.names) { await p.evaluate(n2 => HARNESS.setState(n2), n); await p.waitForTimeout(40); } await noErr(p, '1 flat board: every mock state, layers off and on'); await p.close(); }
  for (const parts of ['stub'].concat(HAVE.birds ? ['birds'] : [], HAVE.world ? ['world'] : [], HAVE.birds && HAVE.world ? ['birds,world'] : [])) {
    const p = await open('parts=' + parts + '&q=1&still'); for (const n of K.names) { await p.evaluate(n2 => HARNESS.setState(n2), n); await frames(p, 2); }
    const d = await p.evaluate(() => HARNESS.scene.dbg()); await noErr(p, '1 parts registered: ' + parts, 'parts ' + Object.keys(d.parts).join(',') + ' calls by part ' + JSON.stringify(d.callsByPart)); await p.close();
  }

  /* ---- 3 and 4: pick and project ---- */
  for (const size of [[1280, 800], [390, 488]]) {
    const p = await open('parts=none&q=0&still&reduce', size[0], size[1]);
    for (const shot of ['arch', 'robin', 'tit', 'above']) {
      const r = await p.evaluate(s => { const sc = HARNESS.scene; sc.setShot(s, { instant: true }); HARNESS.drawOnce(); const rect = document.getElementById('gl').getBoundingClientRect(); let bad = [], minW = 1e9;
        for (let q = 0; q < 64; q++) { const pr = sc.project(q), got = sc.pick(rect.left + pr.x, rect.top + pr.y); if (got !== q || !pr.visible) bad.push(q); }
        for (let f = 0; f < 7; f++) { const near = s === 'tit' ? 56 : 0, a = sc.project(near + f), b = sc.project(near + f + 1); minW = Math.min(minW, Math.hypot(a.x - b.x, a.y - b.y)); }
        return { bad, minW, a1: sc.project(0), h8: sc.project(63), b0: sc.birdBox(0), b1: sc.birdBox(1), w: rect.width, h: rect.height }; }, shot);
      ok(r.bad.length === 0, '3 pick(project(sq)) = sq for 64 squares, ' + shot + ' at ' + size.join('x'), r.bad.length ? 'wrong: ' + r.bad.join(',') : 'near-rank square ' + r.minW.toFixed(1) + ' px wide');
      ok(r.a1.visible && r.h8.visible, '4 a1 and h8 inside the canvas, ' + shot + ' at ' + size.join('x'));
      /* [integration] over a shoulder the eye now stays inside the cage: the near bird is below the picture and the far bird must be mostly in it (two thirds of its box) */
      const mostly = b => b.visible && Math.max(0, Math.min(r.w, b.x + b.w) - Math.max(0, b.x)) * Math.max(0, Math.min(r.h, b.y + b.h) - Math.max(0, b.y)) >= 0.66 * b.w * b.h;
      if (shot === 'robin' || shot === 'tit') { const far = shot === 'robin' ? r.b1 : r.b0; if (size[0] > size[1]) ok(mostly(far), '4 the far bird box is mostly inside the canvas, ' + shot + ' at ' + size.join('x'), JSON.stringify([far.x, far.y, far.w, far.h].map(Math.round))); }
      else if (shot === 'arch' || (shot !== 'above' && size[0] > size[1])) { const inb = b => b.visible && b.x >= -1 && b.y >= -1 && b.x + b.w <= r.w + 1 && b.y + b.h <= r.h + 1; ok(inb(r.b0) && inb(r.b1), '4 both bird boxes inside the canvas, ' + shot + ' at ' + size.join('x'), JSON.stringify([r.b0, r.b1].map(b => [b.x, b.y, b.w, b.h].map(Math.round)))); }
      if (size[0] === 390 && (shot === 'robin' || shot === 'tit')) { ok(r.minW >= 40, '5.7 near-rank square on a 390 px picture is at least 40 px, ' + shot, r.minW.toFixed(1) + ' px');
        const far = shot === 'robin' ? r.b1 : r.b0; ok(far.visible && far.y + far.h * 0.5 >= 0 && far.x >= -1 && far.x + far.w <= r.w + 1, '4 at least half the far bird box is inside a tall picture, ' + shot + ' (the near bird may crop: see DEVIATIONS-B)', JSON.stringify([far.x, far.y, far.w, far.h].map(Math.round))); }
    }
    for (const shot of ['sky']) { const v = await p.evaluate(s => { HARNESS.scene.setShot(s, { instant: true }); HARNESS.drawOnce(); return HARNESS.scene.dbg().shot; }, shot); ok(v === shot, '4 shot ' + shot + ' is taken'); }
    await p.close();
  }

  /* ---- the flat board can be played without a pointer: cursor, selection and pick all work there ---- */
  for (const size of [[1280, 800], [390, 488]]) { const p = await open('parts=none&nogl&keep&state=start-think', size[0], size[1]); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const sc = HARNESS.scene, rect = document.getElementById('gl').getBoundingClientRect(); let bad = 0, minW = 1e9; for (let q = 0; q < 64; q++) { const pr = sc.project(q); if (sc.pick(rect.left + pr.x, rect.top + pr.y) !== q || !pr.visible) bad++; }
      const a = sc.project(0), b = sc.project(1), c = sc.project(8); minW = Math.max(Math.hypot(a.x - b.x, a.y - b.y), 0); const e2 = sc.project(12), e4 = sc.project(28); return { bad, minW, e2: [e2.x, e2.y], e4: [e4.x, e4.y], off: sc.pick(rect.left + 1, rect.top + 1) }; });
    ok(r.bad === 0 && r.off === -1, 'flat board ' + size.join('x') + ': pick(project(sq)) = sq for 64 squares, and -1 off the board', 'a square is ' + r.minW.toFixed(1) + ' px');
    const box = [r.e4[0] - r.minW / 2, r.e4[1] - r.minW / 2, r.minW, r.minW]; const h0 = await region(p, box);
    await p.evaluate(() => { HARNESS.scene.setCursor(28); HARNESS.state().rev++; }); await p.waitForTimeout(150); const h1 = await region(p, box);
    await p.evaluate(() => { HARNESS.scene.setCursor(12); HARNESS.scene.setSelection(12, [{ to: 20, capture: false }, { to: 28, capture: false }]); HARNESS.state().rev++; }); await p.waitForTimeout(150); const h2 = await region(p, box);
    await p.evaluate(() => { HARNESS.scene.setSelection(-1, []); HARNESS.scene.setCursor(-1); HARNESS.state().rev++; }); await p.waitForTimeout(150); const h3 = await region(p, box);
    ok(h0 !== h1 && h1 !== h2 && h2 !== h0 && h3 === h0, 'flat board ' + size.join('x') + ': the cursor and the move dots draw, and clear again', [h0, h1, h2, h3].join(' ')); await noErr(p, 'flat board ' + size.join('x') + ': no errors'); await p.close(); }

  /* ---- 6: nothing is drawn when nothing changes ---- */
  { const p = await open('parts=none&q=1&t=1000'); await p.evaluate(() => { HARNESS.scene.setPaused(true); }); await frames(p, 3); const f0 = (await p.evaluate(() => HARNESS.scene.dbg())).frames; await p.waitForTimeout(2000);
    const d = await p.evaluate(() => ({ f: HARNESS.scene.dbg().frames, last: HARNESS.last, hf: HARNESS.frames })); ok(d.f === f0 && d.last.animating === false && d.last.drew === false, '6 paused, nothing changed: frames do not rise over 2 s', 'frames ' + f0 + ' then ' + d.f + ', draw() called ' + d.hf + ' times'); await p.close(); }

  /* ---- 7: the registry ---- */
  for (const tier of [0, 1, 2]) {
    const p = await open('parts=stub&q=' + tier + '&keep&still&reduce&t=500', 800, 600); await frames(p, 3); await noErr(p, '7 stub part with twelve materials, tier ' + tier);
    if (tier !== 1) { await p.close(); continue; }
    const where = k => p.evaluate(k2 => { const i = ['wash', 'gold', 'feather', 'quill', 'eye', 'glass', 'cloth', 'paper', 'wire', 'glow', 'flat'].indexOf(k2), q = HARNESS.scene.projectPoint([5.4, 3.2, -5.5 + i]); return [q.x, q.y]; }, k);
    const change = async (name, k, fn, arg) => { const at = arg && arg.at ? arg.at : await where(k); const a = (await px(p, [at]))[0]; await p.evaluate(fn, arg); await p.evaluate(() => { HARNESS.state().rev++; }); await frames(p, 2); const b = (await px(p, [at]))[0]; ok(dist(a, b) > 12, '7 ' + name + ' changes pixels', a + ' -> ' + b); };
    await change('setTint', 'wash', () => STUB.d.wash.setTint(0, [0.2, 0.6, 1, 1]));
    await change('setMatrix', 'gold', () => STUB.d.gold.setMatrix(0, STUB.ctx.mat4.translation(5.4, 6.5, 3)));
    await change('setUniform', 'cloth', () => STUB.d.cloth.setUniform('uA', [0.9, 0.1, 0.1]));
    await change('visible', 'eye', () => { STUB.d.eye.visible = false; });
    const upAt = await p.evaluate(() => { const q = HARNESS.scene.projectPoint([5.4, 4.2, -5.5]); return [q.x, q.y]; });
    await change('count', 'wash', () => { STUB.d.wash.count = 3; }, { at: upAt });
    await change('setJoints', 'feather', () => { const j = new Float32Array(24); j.set([1, 0, 0, 0, 0, 1, 0, 2.5, 0, 0, 1, 0]); j.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], 12); STUB.d.feather.setJoints(j); });
    /* texture.update(rect) uploads only that rectangle */
    const tp = await p.evaluate(() => { const a = HARNESS.scene.projectPoint([5.4, 3.2 + 0.2, -5.5 + 7 + 0.2]), b = HARNESS.scene.projectPoint([5.4, 3.2 - 0.2, -5.5 + 7 - 0.2]); return [[a.x, a.y], [b.x, b.y]]; });
    const t0 = await px(p, tp); await p.evaluate(() => { const c = STUB.tc.c2d; c.fillStyle = '#103070'; c.fillRect(0, 0, 64, 64); STUB.tex.update({ x: 32, y: 32, w: 32, h: 32 }); }); await frames(p, 2); const t1 = await px(p, tp);
    const ch = [dist(t0[0], t1[0]), dist(t0[1], t1[1])]; ok((ch[0] > 30) !== (ch[1] > 30), '7 texture.update(rect) changes only that rectangle', 'change at two points of the quad: ' + ch.join(' and '));
    const pk = await p.evaluate(() => { const sc = HARNESS.scene, r = document.getElementById('gl').getBoundingClientRect(), c = sc.projectPoint([5.4, 3.2, -5.5]); return { hit: sc.pickThing(r.left + c.x, r.top + c.y), miss: sc.pickThing(r.left + c.x - 60, r.top + c.y - 90) }; });
    ok(pk.hit && pk.hit.part === 'world' && pk.hit.id === 'stubbox' && pk.miss === null, '7 pickThing finds the stub box and nothing beside it', JSON.stringify(pk));
    const an = await p.evaluate(() => { HARNESS.setState('middle'); const a = HARNESS.drawOnce(); STUB.moving = true; HARNESS.state().rev++; const b = HARNESS.drawOnce(); STUB.moving = false; return [a.animating, b.animating]; });
    ok(an[0] === false && an[1] === true, '7 update returning false leaves animating false (and true makes it true)', an.join(','));
    const m0 = await p.evaluate(() => STUB.made); await p.evaluate(() => HARNESS.scene.lose()); await p.waitForTimeout(300); await p.evaluate(() => HARNESS.scene.restore()); await p.waitForTimeout(700);
    const m1 = await p.evaluate(() => STUB.made); ok(m1 === m0 + 1, '7 init is called again after restore()', m0 + ' then ' + m1); await noErr(p, '7 no errors through the registry tests'); await p.close();
  }
  { const p = await open('parts=stub&nogl&still'); const n = await p.evaluate(() => STUB.flatCalls); ok(n >= 1, '7 the stub part\'s flat() is called on the flat board', n + ' calls'); await noErr(p, '7 stub on the flat board'); await p.close(); }

  /* ---- 8: a jump snaps ---- */
  { const p = await open('parts=stub&q=0&keep&still&t=500'); await p.evaluate(() => HARNESS.setState('knight-flight')); await frames(p, 2);
    const r = await p.evaluate(() => { const s = HARNESS.state(); s.view += 20; s.head += 20; s.flight = null; s.beat = { name: 'review', ply: s.view, t: 0, ms: 0, dur: Infinity }; s.rev++; HARNESS.drawOnce(); const j = STUB.frame.jumped, dt = STUB.frame.dt; s.rev++; HARNESS.drawOnce(); return [j, dt, STUB.frame.jumped]; });
    ok(r[0] === true && r[1] === 0 && r[2] === false, '8 frame.jumped is true on the frame after a view jump of 20, with dt 0, and false on the next', r.join(',')); await p.close(); }

  /* ---- 9: the X-ray eases over 600 ms; keep and drain ---- */
  { const p = await open('parts=stub&q=1&keep&still&t=1000', 800, 600); await frames(p, 2);
    const at = await p.evaluate(() => ['wash', 'gold'].map((k, i) => { const q = HARNESS.scene.projectPoint([5.4, 3.2, -5.5 + i]); return [q.x, q.y]; }));
    const a = await px(p, at);
    const xs = await p.evaluate(() => { const sc = HARNESS.scene, out = []; sc.setLayers({ clock: true }); for (const t of [1000, 1150, 1300, 1450, 1600, 1700]) { HARNESS.setNow(t); HARNESS.drawOnce(t); out.push(+sc.dbg().xray.toFixed(3)); } return out; });
    ok(xs[0] === 0 && xs[2] === 0.5 && xs[4] === 1 && xs[5] === 1, '9 frame.xray runs 0 to 1 in 600 ms', xs.join(' '));
    await frames(p, 2); const b = await px(p, at);
    /* the last frame of the ease is drawn even when frames are slow: no rev bump here */
    const fin = await p.evaluate(() => { const sc = HARNESS.scene; sc.setLayers({ clock: false }); HARNESS.drawOnce(3000); const r = HARNESS.drawOnce(3900); const x0 = sc.dbg().xray; sc.setLayers({ clock: true }); HARNESS.drawOnce(5000); const r2 = HARNESS.drawOnce(5900); return [r.drew, x0, r2.drew, sc.dbg().xray]; });
    ok(fin[0] === true && fin[1] === 0 && fin[2] === true && fin[3] === 1, '9 the end frame of the ease is drawn when the frame before it was 900 ms earlier', fin.join(','));
    ok(dist(a[1], b[1]) <= 6, '9 a keep drawable has the same pixels at xray 0 and 1', a[1] + ' and ' + b[1]); ok(dist(a[0], b[0]) > 25, '9 a drain drawable does not', a[0] + ' and ' + b[0]); await p.close();
    const p2 = await open('parts=none&q=0&reduce&still&t=1000'); const x = await p2.evaluate(() => { HARNESS.scene.setLayers({ think: true }); HARNESS.drawOnce(1000); return HARNESS.scene.dbg().xray; }); ok(x === 1, '9 under reduce the X-ray is 1 at once', String(x)); await p2.close(); }

  /* ---- 10: pixels ---- */
  { const p = await open('parts=none&q=1&keep&still&reduce&state=start-think&shot=above&t=1000', 800, 800); await frames(p, 3);
    const pts = await p.evaluate(() => [27, 28].map(s => { const q = HARNESS.scene.project(s); return [q.x, q.y]; })); const c = await px(p, pts);
    ok(dist(c[0], c[1]) > 60, '10 a light square and a dark square differ', 'd4 ' + c[0] + '  e4 ' + c[1]);
    const box = await p.evaluate(() => { const a = HARNESS.scene.project(32), b = HARNESS.scene.project(31); return [a.x - 20, a.y - 20, b.x - a.x + 40, b.y - a.y + 40]; });
    const h0 = await region(p, box); await p.evaluate(() => HARNESS.scene.setLayers({ pawns: true })); await frames(p, 2); const h1 = await region(p, box);
    ok(h0 !== h1, '10 turning on pawns changes pixels on the board'); await p.evaluate(() => HARNESS.scene.setLayers({ pawns: false })); await frames(p, 2); const h2 = await region(p, box);
    await p.evaluate(() => HARNESS.scene.setLayers({ think: true })); await frames(p, 2); const h3 = await region(p, box);
    ok(h2 !== h3, '10 turning on think with start-think changes pixels over the board'); await p.close();
    const p2 = await open('parts=none&q=0&keep&reduce&state=middle', 640, 480); await frames(p2, 3); const a = await region(p2, [0, 0, 640, 480]); await p2.waitForTimeout(1000); await p2.evaluate(() => { HARNESS.state().rev++; }); await frames(p2, 2); const b = await region(p2, [0, 0, 640, 480]);
    ok(a === b, '10 Lite, reduced motion, layers off: two frames a second apart are identical', a + ' ' + b); await p2.close(); }

  /* ---- 12: B draws no words ---- */
  { const src = fs.readFileSync(path.join(HERE, 'scene.js'), 'utf8') + fs.readFileSync(path.join(HERE, 'shaders.js'), 'utf8');
    const calls = src.match(/(fillText|strokeText)\(([^,]+),/g) || [], bad = calls.filter(c => /['"][^'"]{2,}['"]/.test(c) && !/abcdefgh/.test(c));
    ok(bad.length === 0, '12 fillText draws only values, digits and square names (' + calls.length + ' calls read)', bad.join(' ; ')); }

  /* ---- 11: screenshots to read ---- */
  if (SHOTS) {
    const shot = async (name, q, w, h, wait) => { const p = await open(q, w, h); await p.waitForTimeout(wait || 1200); await frames(p, 2); await p.screenshot({ path: path.join(OUT, name + '.png') }); await noErr(p, '11 screenshot ' + name); await p.close(); };
    const parts = HAVE.birds && HAVE.world ? 'auto' : 'none';
    for (const size of [[1280, 800], [390, 844]]) for (const s of K.SHOTS) await shot('shot-' + s + '-' + size[0], 'parts=' + parts + '&still&q=1&state=middle&shot=' + s, size[0], size[1]);
    for (const l of K.LAYERS.concat(K.EXTRAS)) await shot('layer-' + l, 'parts=' + parts + '&still&q=1&shot=robin&x=' + l + '&state=' + ({ think: 'start-think', guess: 'sense-big', land: 'start-think', arrows: 'probe', clock: 'middle', crr: 'middle' }[l] || 'middle'), 900, 700);
    await shot('xray-drawing', 'parts=' + parts + '&still&q=1&shot=arch&x=think,trails,pawns&state=start-think', 1280, 800);
    await shot('pieces-sheet', 'parts=none&still&q=2&shot=arch&sheet&zoom=0.6&state=start-think', 1400, 800);
    await shot('pieces-sheet-lite', 'parts=none&still&q=0&shot=arch&sheet&zoom=0.6&state=start-think', 1400, 800);
    await shot('flat-1280', 'parts=' + parts + '&nogl&state=middle&box', 1280, 800); await shot('flat-390', 'parts=' + parts + '&nogl&state=middle&box&x=pawns,trails', 390, 844);
    await shot('webgl1-390', 'parts=' + parts + '&gl1&still&state=middle&shot=robin&box', 390, 844);
    console.log('screenshots are in ' + OUT);
  }
  /* ---- Act 2 (addendum 11.3, items 14 and 16): the free camera, the env chain, pieces by matrix, act.moving, budgets in release and sky ---- */
  {
    const p = await browser.newPage({ viewport: { width: 640, height: 480 }, deviceScaleFactor: 1 }); p.errs = [];
    p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); }); p.on('pageerror', e => p.errs.push('PAGEERROR ' + e.message));
    /* a part registered after the world's, whose env answers null unless asked: the chain must keep the world's env then */
    await p.addInitScript(() => { let w; Object.defineProperty(window, 'BBWorld', { configurable: true, get() { return w; }, set(v) { w = v; Promise.resolve().then(() => { window.BBScene.register({ name: 'chain', init() { }, update() { return false; },
      env(state, now, aux, prev) { window.CHAIN = { prev: prev ? { wind: prev.wind, phase: prev.phase, keys: Object.keys(prev).length } : null, n: (window.CHAIN ? window.CHAIN.n : 0) + 1 }; if (!(aux && aux.chain)) return null; const e = {}; for (const k in prev) e[k] = prev[k]; e.zenith = [1, 0, 0]; e.horizon = [1, 0, 0]; return e; } }); }); } }); });
    await p.goto(URL + '?bar=0&keep&still&q=2&state=middle&shot=arch'); await p.waitForFunction(() => window.HARNESS && HARNESS.frames > 1, null, { timeout: 60000 }); await p.evaluate(() => HARNESS.setNow(50000));
    const draw = (aux) => p.evaluate(a => { const A = HARNESS.aux(); delete A.act; delete A.chain; if (a) Object.assign(A, a); HARNESS.state().rev++; HARNESS.drawOnce(); const r = HARNESS.drawOnce(), d = HARNESS.scene.dbg(); return { cam: d.camera, act: d.act, second: r.drew, anim: r.animating, calls: d.drawCalls, tris: d.triangles, shadow: d.shadowOn, poses: d.poses, chain: window.CHAIN }; }, aux || null);
    const ACT = o => ({ act: Object.assign({ mode: 'release', t: 0, park: 0, veil: 0, camera: null, birds: null, pieces: null, dome: 0, line: -1, sing: null, duet: null, noShadow: false, moving: false }, o) });
    const base = await draw(null);
    const fc = { pos: [30, 20, 5], at: [0, 3, 0], up: [0, 1, 0], fov: 0.5, k: 1 }, f1 = await draw(ACT({ camera: fc, cut: true })), back = await draw(ACT({ camera: null, cut: true }));
    ok(dist(f1.cam.pos, fc.pos) < 1e-6 && dist(f1.cam.at, fc.at) < 1e-6 && Math.abs(f1.cam.fov - 0.5) < 1e-6 && f1.cam.free === true, '14 the free camera is used when given', JSON.stringify(f1.cam.pos));
    ok(dist(back.cam.pos, base.cam.pos) < 1e-6 && back.cam.free === false, '14 and ignored when null: the shot stands again', JSON.stringify(back.cam.pos));
    const half = await draw(ACT({ camera: Object.assign({}, fc, { k: 0.5 }), cut: true })), mid = [0, 1, 2].map(i => (base.cam.pos[i] + fc.pos[i]) / 2);
    ok(dist(half.cam.pos, mid) < 1e-6, '14 camera.k blends the free camera with the shot (0.5 is half way)', JSON.stringify(half.cam.pos)); await draw(ACT({ camera: null, cut: true }));
    /* orbit and zoom are ignored while the camera is free */
    const orb = await p.evaluate(a => { HARNESS.aux().act = a.act; HARNESS.state().rev++; HARNESS.drawOnce(); HARNESS.scene.orbit(200, 50); HARNESS.scene.zoom(1.3); HARNESS.drawOnce(); const c1 = HARNESS.scene.dbg().camera.pos; delete HARNESS.aux().act; HARNESS.aux().act = { mode: 'cage', cut: true, camera: null }; HARNESS.state().rev++; HARNESS.drawOnce(); const c2 = HARNESS.scene.dbg().camera.pos; delete HARNESS.aux().act; return [c1, c2]; }, ACT({ camera: fc, cut: true }));
    ok(dist(orb[0], fc.pos) < 1e-6 && dist(orb[1], base.cam.pos) < 1e-6, '14 orbit and zoom do nothing while the camera is free');
    /* the env chain */
    const c0 = await draw(null); const pxA = (await px(p, [[20, 20]]))[0]; const c1 = await draw({ chain: true }); const pxB = (await px(p, [[20, 20]]))[0]; const c2 = await draw(null); const pxC = (await px(p, [[20, 20]]))[0];
    ok(c0.chain && c0.chain.prev && c0.chain.prev.keys > 5 && typeof c0.chain.prev.phase === 'number', '14 env chain: a later part is handed the earlier env', JSON.stringify(c0.chain));
    ok(dist(pxA, pxC) <= 2 && dist(pxA, pxB) > 40, '14 env chain: a null return keeps the earlier env, and a returned env stands', pxA + ' ' + pxB + ' ' + pxC);
    /* pieces by matrix */
    const ids = await p.evaluate(() => HARNESS.state().pieces.filter(x => x.alive).slice(0, 3).map(x => x.id)), m = new Array(32).fill(undefined), M4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0.5, 3.2, 0.5, 1];
    const at = await p.evaluate(() => { const q = HARNESS.scene.projectPoint([0.5, 3.8, 0.5]); return [q.x, q.y]; }), before = (await px(p, [at]))[0];
    const withM = await p.evaluate(a => { const mm = new Array(32); mm[a.ids[0]] = new Float32Array(a.M4); mm[a.ids[1]] = null; HARNESS.aux().act = Object.assign(a.act.act, { pieces: { m: mm, k: 0 } }); HARNESS.state().rev++; HARNESS.drawOnce(); const d = HARNESS.scene.dbg(); return { a: d.poses[a.ids[0]], b: d.poses[a.ids[1]], c: d.poses[a.ids[2]] }; }, { ids, M4, act: ACT({}) });
    const after = (await px(p, [at]))[0]; await draw(null); const again = (await px(p, [at]))[0];
    ok(Math.abs(withM.a.x - 0.5) < 1e-6 && Math.abs(withM.a.z - 0.5) < 1e-6 && dist(before, after) > 25 && dist(before, again) <= 2, '14 a piece with a matrix is drawn there (3.2 units above the board, where nothing was)', before + ' then ' + after + ' then ' + again);
    ok(withM.b.gone === true && !withM.c.gone && !withM.c.lying, '14 a null entry is not drawn, and a piece with no entry stands on its square');
    /* act.moving */
    const ns = await draw(ACT({ noShadow: true })); await draw(null);
    ok(ns.act && ns.act.noShadow === true && ns.shadow === false && base.shadow === true, '14 act.noShadow leaves the shadow pass out', 'shadow pass ' + ns.shadow + ' (without the act ' + base.shadow + ')');
    await noErr(p, '14 no errors with an act'); await p.close();
    const TB = await (async () => { const q = await open('still&parts=none&q=1&state=middle'); await q.evaluate(() => HARNESS.setNow(50000)); const mvd = await q.evaluate(() => { const A = HARNESS.aux(); HARNESS.state().rev++; HARNESS.drawOnce(); const a = HARNESS.drawOnce().drew; A.act = { mode: 'sky', moving: true, camera: null, birds: null, pieces: null }; HARNESS.drawOnce(); const b = HARNESS.drawOnce(), c = [b.drew, b.animating]; delete A.act; return [a].concat(c); });
      ok(mvd[0] === false && mvd[1] === true && mvd[2] === true, '14 act.moving forces a draw (a still scene with nothing moving does not draw twice)', mvd.join(' '));
      const r = await q.evaluate(() => [BBScene.PIECE_H, BBScene.PIECE_R, BBScene.BOARD]); await q.addScriptTag({ path: path.join(HERE, 'flight.js') }); const f = await q.evaluate(() => [BBFlight.topple.PIECE_H, BBFlight.topple.PIECE_R, BBFlight.topple.BOARD]); await q.close(); return [r, f]; })();
    ok(JSON.stringify(TB[0]) === JSON.stringify(TB[1]), '14 the piece heights, base radii and the board edge are the same in scene.js and flight.js');
  }
  for (const tier of QUICK ? [1] : [0, 1, 2]) {
    const p = await open('still&q=' + tier + '&state=start-think&shot=arch', 820, 465); await p.addScriptTag({ path: path.join(HERE, 'flight.js') });
    const run = (mode, t) => p.evaluate(a => { const A = window.DIR = (window.DIR && a[0] === 'sky' ? window.DIR : BBFlight.create({ seed: 5, K: HARNESS.K })), st = HARNESS.state(); if (a[0] !== 'sky' || A.mode !== 'sky') { window.T0 = (window.T0 || 60000) + 30000; A.start(a[0], window.T0, { state: st }); }
      let act = null, worst = { calls: 0, tris: 0 }, n = 0; for (let now = window.T0; now <= window.T0 + a[1]; now += 16) { act = A.tick(now, { state: st, aspect: 820 / 465 }); A.events(); if (now > window.T0 + a[1] - 2500 || (n++ % 12) === 0) { HARNESS.aux().act = act; HARNESS.setNow(now); HARNESS.drawOnce(now); const d = HARNESS.scene.dbg(); worst.calls = Math.max(worst.calls, d.drawCalls); worst.tris = Math.max(worst.tris, d.triangles); } }
      window.T0 += a[1]; const d = HARNESS.scene.dbg(); return { mode: A.mode, worst, wings: d.parts.birds.wingTriangles, shadow: d.shadow, noShadow: d.act && d.act.noShadow, free: d.camera.free, birds: d.parts.birds.birds.map(b => b.wings) }; }, [mode, t]);
    const rel = await run('release', 6900), sky = await run('sky', 6000), B2 = BUDGET[tier], WB = [200, 500, 800];
    ok(rel.worst.calls <= B2.all && rel.worst.tris <= B2.allTris, '16 budget in release, tier ' + tier, 'most draw calls ' + rel.worst.calls + ' of ' + B2.all + ', triangles ' + rel.worst.tris + ' of ' + B2.allTris);
    ok(sky.mode === 'sky' && sky.worst.calls <= B2.all && sky.worst.tris <= B2.allTris && sky.noShadow === true && sky.free === true, '16 budget in sky, tier ' + tier + ' (no shadow pass, the camera is the director\'s)', 'most draw calls ' + sky.worst.calls + ' of ' + B2.all + ', triangles ' + sky.worst.tris + ' of ' + B2.allTris);
    ok(sky.wings[0] <= WB[tier] && sky.wings[1] <= WB[tier] && sky.birds[0] !== undefined, '16 flight wings within the budget, tier ' + tier, sky.wings.join(' and ') + ' of ' + WB[tier]);
    await p.evaluate(() => { delete HARNESS.aux().act; }); await noErr(p, '16 no errors in release and sky, tier ' + tier); await p.close();
  }
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed' + (fail ? ': ' + fails.join(' ; ') : ''));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('TEST RUN FAILED', e); process.exit(2); });
