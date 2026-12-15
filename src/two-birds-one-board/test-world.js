/* Two Birds, One Board: test-world.js (engineer D). Specification 12.4.
   Run:  node test-world.js [--node] [--quick]      Output folder: $BB_OUT, or ./test-output/world
   --node runs only the pure tests (no browser). --quick leaves out the long sweep and the stills.
   The poster texts are checked against section 9.18 of the specification when $BB_SPEC names the file (or it sits beside this file as chess_design.md).
   Prints raw results. A line that starts FAIL is a failure. SwiftShader is slow, so speed is not judged here. */
const path = require('path'), fs = require('fs');
const HERE = __dirname, OUT = process.env.BB_OUT || path.join(HERE, 'test-output', 'world');
const NODE_ONLY = process.argv.includes('--node'), QUICK = process.argv.includes('--quick');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const fails = [];
function ok(c, name, detail) { if (c) { pass++; console.log('ok    ' + name + (detail ? '  ' + detail : '')); } else { fail++; fails.push(name); console.log('FAIL  ' + name + (detail ? '  ' + detail : '')); } }

/* ------------------------------------------------------------------ the pure parts, in Node */
global.window = global.window || {};
require(path.join(HERE, 'mock-state.js'));
const M = global.window.BBMock, K = M.K;
const W = require(path.join(HERE, 'world.js'));
const clone = o => JSON.parse(JSON.stringify(o));
const hx = c => '#' + c.map(x => ('0' + Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16)).slice(-2)).join('');
const toLin = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4), toS = c => c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
const hex3 = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
function stateAt(phase, extra) { const s = clone(M.states.middle); s.slow.phase = phase; return Object.assign(s, extra || {}); }

(function node() {
  /* 1. the table of 5.11 */
  const nightKey = hx(hex3('#9fb0c8').map(c => toS(toLin(c) * 0.35)));
  const TABLE = [[0, '#a9c4d6', '#f3c9a8', '#fff3e2', '#c9a9b4', '#ffe9c4', '#6a6f9a'], [0.35, '#5f93b8', '#e9efe6', '#fffdf8', '#b9c6cf', '#fff6e0', '#6a6f9a'],
    [0.7, '#3e7f86', '#f0c988', '#f6dca6', '#8f7f8c', '#ffc89a', '#5a4636'], [1, '#131e17', '#2c4a4a', '#5d7474', '#1d2a2a', nightKey, '#1d2a2a']];
  const KEYS = ['zenith', 'horizon', 'cloudLit', 'cloudShade', 'key', 'shadowTint'];
  for (const row of TABLE) { const e = W.env(stateAt(row[0]), 0, {}, {}); const got = KEYS.map(k => hx(e[k]));
    ok(got.join() === row.slice(1).join(), '1 env colours at phase ' + row[0], got.join(' ') + (row[0] === 1 ? '  (key is #9fb0c8 at 0.35 strength in linear light)' : '')); }
  let between = true, worst = '';
  for (let i = 0; i < 3; i++) for (let t = 0.05; t < 1; t += 0.05) { const p = TABLE[i][0] + (TABLE[i + 1][0] - TABLE[i][0]) * t, e = W.env(stateAt(p), 0, {}, {}), a = W.env(stateAt(TABLE[i][0]), 0, {}, {}), b = W.env(stateAt(TABLE[i + 1][0]), 0, {}, {});
    for (const k of KEYS) for (let c = 0; c < 3; c++) { const lo = Math.min(a[k][c], b[k][c]) - 1e-9, hi = Math.max(a[k][c], b[k][c]) + 1e-9; if (e[k][c] < lo || e[k][c] > hi) { between = false; worst = k + ' at ' + p.toFixed(3); } } }
  ok(between, '1 every channel lies between its neighbours', worst);
  let nightOK = true, sunOK = true, minEl = 99;
  for (let p = 0; p <= 1.0001; p += 0.01) { const e = W.env(stateAt(Math.min(1, p)), 0, {}, {}); if (p <= 0.7 && e.night !== 0) nightOK = false; if (p < 0.999) { const el = Math.asin(e.sun.dir[1]) * 180 / Math.PI; minEl = Math.min(minEl, el); if (!(el > 0)) sunOK = false; } }
  ok(nightOK && W.env(stateAt(1), 0, {}, {}).night === 1, '1 night is 0 up to 0.7 and 1 at 1');
  ok(sunOK, '1 the light stands above the horizon for every phase below 1', 'lowest elevation ' + minEl.toFixed(1) + ' degrees');
  let maxWind = 0; for (const n of M.names) for (const bits of [null, 0, 2, 4, 9, 1e9]) { const s = clone(M.states[n]); if (bits !== null && s.think) s.think.entropyBits = bits; maxWind = Math.max(maxWind, W.env(s, 0, M.aux[n], {}).wind); }
  ok(maxWind <= 0.6 + 1e-12, '1 wind never exceeds 0.6', 'greatest seen ' + maxWind.toFixed(4));
  { const mem = {}; let s = clone(M.states.middle); s.think.entropyBits = 4; W.env(s, 0, {}, mem); let w0 = W.env(s, 5000, {}, mem).wind, zero = true;
    const o = clone(M.states.middle); o.beat = { name: 'over', ply: o.head, t: 0, ms: 0, dur: 0 }; o.think.entropyBits = 4;
    for (let ms = 0; ms < 2000; ms += 100) { o.beat.ms = ms; o.rev++; if (W.env(o, 5001 + ms, {}, mem).wind !== 0) zero = false; }
    ok(w0 > 0.59 && zero, '1 wind is 0 for 2 s after over', 'before ' + w0.toFixed(3)); }
  /* 2. easing */
  { const mem = {}, s = stateAt(0.2); W.env(s, 0, {}, mem); s.slow.phase = 0.6; s.rev++; W.env(s, 1, {}, mem); const mid = W.env(s, 600, {}, mem).phase, end = W.env(s, 1201, {}, mem).phase;
    ok(mid > 0.25 && mid < 0.55 && Math.abs(end - 0.6) <= 0.004, '2 phase eases from 0.2 to 0.6 in 1.2 s', 'at 0.6 s ' + mid.toFixed(3) + ', at 1.2 s ' + end.toFixed(4));
    const mem2 = {}, s2 = stateAt(0.2); W.env(s2, 0, {}, mem2); s2.slow.phase = 0.6; mem2.jumped = true; const snap = W.env(s2, 1, {}, mem2).phase;
    const mem3 = {}, s3 = stateAt(0.2); W.env(s3, 0, {}, mem3); s3.slow.phase = 0.6; s3.view += 5; s3.head += 5; const snap2 = W.env(s3, 1, {}, mem3).phase;
    ok(snap === 0.6 && snap2 === 0.6, '2 a jump snaps', 'jumped flag ' + snap + ', view moved by 5 ' + snap2); }
  /* 3. stars */
  { let a = 0x9e3779b9; const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) >>> 0; };
    const hs = []; for (let i = 0; i < 1000; i++) hs.push(rnd());
    let same = true, lo = 99, hi = 0; for (const h of hs) { const p = W.starPlace(h), q = W.starPlace(h); if (p.az !== q.az || p.alt !== q.alt) same = false; lo = Math.min(lo, p.alt); hi = Math.max(hi, p.alt); }
    for (let i = 0; i < 20000; i++) { const p = W.starPlace(rnd()); lo = Math.min(lo, p.alt); hi = Math.max(hi, p.alt); if (!(p.az >= 0 && p.az < 360)) same = false; }
    ok(same, '3 starPlace is the same for the same h');
    ok(lo >= 25 && hi <= 80, '3 alt from 25 to 80 degrees', lo.toFixed(2) + ' to ' + hi.toFixed(2));
    const D = Math.PI / 180, v = hs.map(h => { const p = W.starPlace(h); return [Math.cos(p.az * D) * Math.cos(p.alt * D), Math.sin(p.alt * D), Math.sin(p.az * D) * Math.cos(p.alt * D)]; }), lim = Math.cos(0.5 * D); let close = 0;
    for (let i = 0; i < 1000; i++) for (let j = i + 1; j < 1000; j++) if (v[i][0] * v[j][0] + v[i][1] * v[j][1] + v[i][2] * v[j][2] > lim) close++;
    ok(close <= 12, '3 of 1,000 stars, pairs within 0.5 degrees', close + ' (at most 12 allowed). No placement can meet this every time: at most about 53,500 places 0.5 degrees apart fit between 25 and 80 degrees, so 1,000 hashes share a place about 9 times on average at best. See the note below and DEVIATIONS-D.');
    { const places = new Map(); for (let h = 0; h < 4294967296; h += 2147.483648) { const p = W.starPlace(Math.floor(h)); places.set(p.az + '|' + p.alt, p); }
      const a2 = Array.from(places.values()).sort((x, y) => x.alt - y.alt || x.az - y.az); let gap = 9, rowGap = 9;
      for (let i = 1; i < a2.length; i++) { if (a2[i].alt === a2[i - 1].alt) gap = Math.min(gap, 2 * Math.asin(Math.cos(a2[i].alt * D) * Math.sin((a2[i].az - a2[i - 1].az) * D / 2)) / D); else rowGap = Math.min(rowGap, a2[i].alt - a2[i - 1].alt); }
      ok(gap >= 0.5 && rowGap >= 0.5, '3 two stars are either in one place or at least 0.5 degrees apart', places.size + ' places found; least gap along a row ' + gap.toFixed(4) + ', between rows ' + rowGap.toFixed(4) + ' degrees');
      console.log('note  3 a long game of 150 stars: expected pairs that share a place ' + (150 * 149 / 2 / places.size).toFixed(2)); }
    let sum = 0, sets = 20, worstSet = 0; for (let s = 0; s < sets; s++) { const seen = new Map(); let c = 0; for (let i = 0; i < 1000; i++) { const p = W.starPlace(rnd()), k = p.az + '|' + p.alt, n = seen.get(k) || 0; c += n; seen.set(k, n + 1); } sum += c; worstSet = Math.max(worstSet, c); }
    console.log('note  3 over ' + sets + ' more sets of 1,000 hashes, stars that share a place: mean ' + (sum / sets).toFixed(1) + ' pairs, most ' + worstSet + '. Places are at least 0.5 degrees apart, so only shared places count.');
    const game = M.states.night.stars.map(s => W.starPlace(s.h)); let gc = 0; for (let i = 0; i < game.length; i++) for (let j = i + 1; j < game.length; j++) if (game[i].az === game[j].az && game[i].alt === game[j].alt) gc++;
    ok(gc === 0, '3 the 41 stars of mock state night all have their own place'); }
  /* 4. the live posters */
  { let p2 = true, p10 = true, p12 = true, p3 = true, never4 = true, seen = {};
    for (const n of M.names) { const s = M.states[n], f = W.feed(s, M.aux[n]);
      if (f.P2.n !== ((s.layers && s.layers.counter) | 0)) p2 = false; if (f.P10.tally !== s.stars.length) p10 = false;
      const b = s.beat.name, lit = f.P12.lit; seen[b] = lit; if (lit === 4) never4 = false;
      if (b === 'think' && lit !== 0) p12 = false;
      if ((b === 'sense' || b === 'settle') && s.last) { const k = s.last.kinds || [], want = k.includes('capture') ? 3 : (k.includes('pawn move') || k.includes('promotion')) ? 2 : 1; if (lit !== want) p12 = false; }
      const all = new Set(); if (s.think && s.think.lines) for (const l of s.think.lines) for (const m of (l.pv || [])) if (m && m.san) all.add(m.san);
      for (const row of f.P3.rows) for (const m of row) if (!all.has(m)) p3 = false; }
    ok(p2, '4 P2 n equals layers.counter in all ' + M.names.length + ' mock states'); ok(p10, '4 P10 tally equals stars.length');
    ok(p12 && never4, '4 P12 lit by beat and kind, never 4', JSON.stringify(seen)); ok(p3, '4 P3 rows hold only moves from think.lines[].pv');
    for (const kind of [['capture'], ['pawn move'], ['promotion', 'pawn move'], ['castling'], []]) { const s = clone(M.states.middle); s.beat = { name: 'sense', ply: s.head, t: 0, ms: 10, dur: 600 }; s.last = Object.assign({}, s.last || {}, { kinds: kind });
      const want = kind.includes('capture') ? 3 : kind.length && kind[0] !== 'castling' ? 2 : 1; ok(W.feed(s, {}).P12.lit === want, '4 P12 after a move of kind [' + kind + '] lights row ' + want); }
    const a = clone(M.aux['break-2']); let t0 = W.feed(M.states.middle, a).P5.ticks.join(); a.brk.counts.sips = [1, 0]; a.brk.counts.bites = 2; const t1 = W.feed(M.states.middle, a).P5.ticks.join();
    a.brk.counts = { nudged: [0, 0], sips: [0, 0], snapped: 0, bites: 0, clinks: 0 }; const t2 = W.feed(M.states.middle, a).P5.ticks.join();
    ok(t0 === 'Crackers' && t1 === 'House red,Cheese,Crackers' && t2 === '', '4 P5 ticks follow aux.brk.counts', '[' + t0 + '] [' + t1 + '] [' + t2 + ']'); }
  /* 5. the table over a run of BreakViews */
  { const brk = clone(M.aux['break-2'].brk); brk.counts = { nudged: [0, 0], sips: [0, 0], snapped: 0, bites: 0, clinks: 0 }; brk.wine = [1, 1]; brk.cheese = 4; brk.cue = null; brk.lid = false; brk.screen = false;
    const first = W.table(brk, 0); let now = 0, prev = first, wineOK = true, mend = true, crumbOK = true, cheeseOK = true, steps = 0, back = null;
    const C = K.CUES, script = [['nudge', 1], ['sip', 0], ['snap', 0], ['nudge', 1], ['bite', 1], ['sip', 1], ['clink', 0], ['snap', 1], ['sip', 0], ['bite', 0], ['nudge', 0], ['snap', 0], ['nudge', 0], ['lid', 0]];
    for (const [name, side] of script) {
      brk.cue = { name: name, side: side, t0: now, n: 1 }; const ms = C[name].ms, at = C[name].sound || ms; let done = false;
      const look = t => { const T = W.table(brk, now + t); steps++;
        if (T.wine[0] > prev.wine[0] + 1e-12 || T.wine[1] > prev.wine[1] + 1e-12) wineOK = false; if (T.crumbs < prev.crumbs) crumbOK = false; if (T.cheese > prev.cheese) cheeseOK = false;
        for (let k = 0; k < 3; k++) if (prev.cracker[k] && !T.cracker[k]) mend = false; prev = T; return T; };
      for (let t = 0; t <= ms; t += 50) {
        if (!done && t >= at) { done = true;   // the cue has happened (3.7.4): at this moment and not before, the counts change
          if (name === 'nudge') brk.counts.nudged[side]++; if (name === 'sip') { brk.counts.sips[side]++; brk.wine[side] = Math.max(0, brk.wine[side] - 0.125); }
          if (name === 'snap') brk.counts.snapped++; if (name === 'bite') { brk.counts.bites++; brk.cheese--; } if (name === 'clink') brk.counts.clinks++; if (name === 'lid') brk.lid = true; }
        look(t); }
      now += ms; brk.cue = null; const T2 = look(1);
      if (name === 'nudge' && brk.counts.nudged[side] === 2) back = (back === null ? true : back) && T2.glass[side].x === first.glass[side].x && T2.glass[side].z === first.glass[side].z;
      if (name === 'nudge' && brk.counts.nudged[side] === 1) ok(T2.glass[side].z !== first.glass[side].z, '5 a nudged glass stands off its place (side ' + side + ')', 'by ' + Math.abs(T2.glass[side].z - first.glass[side].z).toFixed(2));
    }
    ok(wineOK, '5 wine levels never rise', steps + ' steps, ends at ' + prev.wine.map(x => x.toFixed(3)).join(' and ')); ok(back === true, '5 a glass nudged twice is back at exactly its first place');
    ok(mend, '5 snapped crackers never mend', prev.cracker.join()); ok(crumbOK, '5 crumbs never fall in number', 'ends at ' + prev.crumbs); ok(cheeseOK, '5 cheese never grows', 'ends at ' + prev.cheese + ' of 4'); ok(prev.lid === 1, '5 the lid is off at the end'); }
  /* 6. the poster texts */
  { ok(W.POSTERS.length === 12 && W.POSTERS.map(p => p.id).join() === K.POSTERS.join(), '6 POSTERS holds exactly the twelve ids of K.POSTERS', W.POSTERS.map(p => p.id).join(' '));
    ok(W.POSTERS.filter(p => p.live).map(p => p.id).sort().join() === K.POSTERS_LIVE.slice().sort().join(), '6 the live ones are K.POSTERS_LIVE');
    const specPath = [process.env.BB_SPEC, path.join(HERE, 'chess_design.md')].find(p => p && fs.existsSync(p));
    if (!specPath) console.log('note  6 the specification file was not found (set BB_SPEC): texts not compared');
    else { const txt = fs.readFileSync(specPath, 'utf8'), at = txt.indexOf('### 9.18'), block = txt.slice(at).split('```')[1], spec = {}; let cur = null;
      for (const raw of block.split('\n')) { const m = /^(P\d+|bottle label)\s{2,}(.*)$/.exec(raw); let rest; if (m) { cur = m[1]; spec[cur] = []; rest = m[2]; } else rest = raw.trim(); if (!cur || !rest) continue;
        for (const f of rest.split(/\s{2,}/)) if (f && !/^\((rows of|the word|tear-off|pencilled)/.test(f)) spec[cur].push(f); }
      let bad = [];
      for (const p of W.POSTERS) { const mine = [p.title].concat(p.lines, [p.small, p.credit, p.pencil], p.tabs || []).filter(Boolean); if (JSON.stringify(mine) !== JSON.stringify(spec[p.id])) bad.push(p.id + ': ' + JSON.stringify(mine) + ' against ' + JSON.stringify(spec[p.id])); }
      ok(bad.length === 0, '6 each poster text equals section 9.18 character for character', bad.join(' ; ') || '12 posters, ' + Object.values(spec).reduce((a, b) => a + b.length, 0) + ' strings');
      ok(spec['bottle label'] && spec['bottle label'][0] === W.LABEL, '6 the bottle label equals 9.18', W.LABEL);
      const struck = W.POSTERS.find(p => p.id === 'P2').struck; ok(struck === 'DAYS', '6 the struck word on P2 is DAYS'); }
    let altOK = true; for (const p of W.POSTERS) if (!p.alt || /[!–—]/.test(p.alt + p.title + p.lines.join(' '))) altOK = false; ok(altOK, '6 every poster has an alt text; no dashes or exclamation marks in any text'); }
  /* 13. the only words drawn are data */
  { const src = fs.readFileSync(path.join(HERE, 'world.js'), 'utf8'), calls = src.match(/fillText\(([^,]+),/g) || [], lit = calls.filter(c => /fillText\(\s*['"`]/.test(c));
    ok(lit.length === 0, '13 no fillText call in world.js is given a string of its own', calls.length + ' calls: ' + Array.from(new Set(calls.map(c => c.slice(9, -1)))).join(' '));
    ok(!/\b(door|lock|key\b.*hole|hinge)\b/i.test(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/SKY_KEYS|P5_KEYS|KEYS|key:|\.key\b|'key'|, key\b|var key|key =|key\]|\(key|key,|key \+|uKey/g, '')), '13 no door, lock or hinge is built (source search outside comments)'); }
})();
if (NODE_ONLY) { console.log('\n' + pass + ' passed, ' + fail + ' failed' + (fail ? ': ' + fails.join('; ') : '')); process.exit(fail ? 1 : 0); }

/* ------------------------------------------------------------------ the picture, through the harness */
let chromium; try { chromium = require('playwright').chromium; } catch (e) { chromium = require('/opt/node-tools/node_modules/playwright').chromium; }
const URL = 'file://' + path.join(HERE, 'scene-harness.html');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const SHOTS = ['arch', 'robin', 'tit', 'above', 'posters', 'break', 'sky'];
const BUDGET = [{ calls: 16, tris: 12000 }, { calls: 30, tris: 40000 }, { calls: 44, tris: 90000 }];
(async () => {
  const browser = await chromium.launch({ args: ARGS });
  async function open(q, w, h) {
    const page = await browser.newPage({ viewport: { width: w || 640, height: h || 480 }, deviceScaleFactor: 1 }); page.errs = [];
    page.on('console', m => { if (m.type() === 'error') page.errs.push(m.text()); }); page.on('pageerror', e => page.errs.push('PAGEERROR ' + e.message));
    await page.goto(URL + '?bar=0&parts=world&' + q); await page.waitForFunction(() => window.HARNESS && HARNESS.frames > 1, null, { timeout: 90000 }); return page;
  }
  const noErr = async (page, name, detail) => { const he = await page.evaluate(() => HARNESS.errors.slice(0, 3)); ok(page.errs.length === 0 && he.length === 0, name, page.errs.concat(he).slice(0, 2).join(' | ') || detail); page.errs.length = 0; };
  const wd = page => page.evaluate(() => HARNESS.scene.dbg().parts.world);
  const settle = (page, ms) => page.waitForTimeout(ms || 500);
  const phase = (page, ph) => page.evaluate(p => { const s = HARNESS.state(); s.slow.phase = p; s.rev++; }, ph);

  /* 7. zero errors on every tier and flat, in every shot, with every mock state */
  for (const q of QUICK ? [1] : [0, 1, 2]) {
    const page = await open('still&q=' + q + '&state=middle&shot=arch'); let n = 0;
    for (const shot of SHOTS) for (const st of (QUICK ? ['middle', 'night', 'break-2'] : M.names)) { await page.evaluate(([a, b]) => { HARNESS.setState(b); HARNESS.scene.setShot(a, { instant: true }); HARNESS.drawOnce(); }, [shot, st]); n++; }
    const d = await page.evaluate(() => { const s = HARNESS.scene.dbg(); return { calls: s.callsByPart && s.callsByPart.world, tris: s.parts.world.tris, tier: s.tier }; });
    await noErr(page, '7 tier ' + q + ': no errors in ' + n + ' draws (every shot with every state)');
    await page.evaluate(() => { HARNESS.setState('break-2'); HARNESS.scene.setShot('arch', { instant: true }); HARNESS.drawOnce(); });
    const d2 = await page.evaluate(() => { const s = HARNESS.scene.dbg(); return { calls: s.callsByPart && s.callsByPart.world, tris: s.parts.world.tris }; });
    ok(d2.tris <= BUDGET[q].tris, '10.x tier ' + q + ': triangles the world builds', d2.tris + ' (share ' + BUDGET[q].tris + ')');
    ok(d2.calls <= BUDGET[q].calls, '10.x tier ' + q + ': draw calls for the world in the arch shot', d2.calls + ' (share ' + BUDGET[q].calls + ')');
    await page.close();
  }
  { const page = await open('nogl&state=middle', 640, 480); for (const st of M.names) await page.evaluate(b => { HARNESS.setState(b); HARNESS.drawOnce(); }, st);
    const d = await wd(page); await noErr(page, '7 flat board: no errors in ' + M.names.length + ' states', 'dbg phase ' + d.phase + ', intro done ' + d.intro.done); await page.screenshot({ path: path.join(OUT, 'flat-over.png') });
    await page.evaluate(() => { HARNESS.setState('night'); HARNESS.drawOnce(); }); await settle(page, 300); await page.screenshot({ path: path.join(OUT, 'flat-night.png') }); await page.close(); }

  /* 8. stars */
  { const page = await open('still&q=1&state=night&shot=sky', 800, 600); await settle(page); let d = await wd(page);
    ok(d.stars === 41 && d.night === 1, '8 mock state night shows 41 stars', 'stars ' + d.stars + ', night ' + d.night); await page.screenshot({ path: path.join(OUT, 'stars-night-sky-shot.png') });
    let all = true, list = [];
    for (const st of M.names) { await page.evaluate(b => { HARNESS.setState(b); HARNESS.drawOnce(); }, st); d = await wd(page); const want = await page.evaluate(() => HARNESS.state().stars.length); list.push(st + ':' + d.stars + '/' + want + (d.night > 0 ? '' : ' day')); if (d.night > 0 ? d.stars !== want : d.stars !== 0) all = false; }
    ok(all, '8 stars drawn equals stars.length when night > 0, and 0 by day', list.join(' ')); await noErr(page, '8 no errors'); await page.close(); }

  /* 9. the opening */
  { const page = await open('q=1&state=start-think&shot=arch&intro', 720, 450);
    const t0 = await page.evaluate(() => { HARNESS.setNow(5e6); HARNESS.drawOnce(5e6); return 5e6 - HARNESS.scene.dbg().parts.world.intro.t; }); const seen = [];
    let was = 0;   /* the opening clock counts drawn frames, 250 ms at most each, so the test walks the clock in 100 ms frames */
    for (const t of [300, 1100, 1900, 2600, 3050, 3100]) { await page.evaluate(([a, b, t0]) => { for (let x = a + 100; x < b; x += 100) { HARNESS.setNow(t0 + x); HARNESS.state().rev++; HARNESS.drawOnce(t0 + x); } HARNESS.setNow(t0 + b); HARNESS.state().rev++; }, [was, t, t0]); was = t; await settle(page, 700); const r = await page.evaluate(() => [HARNESS.scene.dbg().parts.world.intro.done, HARNESS.last.introDone]); seen.push(t + ':' + r[0]);
      if (t < 3000) await page.screenshot({ path: path.join(OUT, 'opening-' + t + 'ms.png') }); if (t === 3050) ok(r[0] === true && r[1] === true, '9 the opening has ended by 3.05 s', seen.join(' ')); }
    await noErr(page, '9 no errors during the opening'); await page.close();
    const p2 = await open('q=1&state=start-think&shot=arch&intro', 720, 450);
    const t1 = await p2.evaluate(() => { HARNESS.setNow(5e6); HARNESS.drawOnce(5e6); return 5e6 - HARNESS.scene.dbg().parts.world.intro.t; });
    await p2.evaluate(x => { HARNESS.setNow(x); HARNESS.state().rev++; }, t1 + 1000); await settle(p2, 600); const before = (await wd(p2)).intro.done;
    const sq = await p2.evaluate(() => { const c = document.querySelector('canvas').getBoundingClientRect(), p = HARNESS.scene.project(12), s = HARNESS.scene.pick(c.left + p.x, c.top + p.y); HARNESS.scene.setSelection(s, []); HARNESS.state().rev++; return s; });
    await settle(p2, 700); const after = (await wd(p2)).intro.done; ok(before === false && after === true && sq === 12, '9 a tap at 1 s reaches the board and ends the opening', 'square picked ' + sq + ', done before ' + before + ', after ' + after); await p2.close();
    for (const q of ['reduce&intro', 'still']) { const p3 = await open('q=1&state=start-think&shot=arch&' + q, 480, 360); const d = await p3.evaluate(() => HARNESS.last.introDone); ok(d === true, '9 no opening under ' + q.replace('&intro', ''), 'introDone on the first frames: ' + d); await p3.close(); } }

  /* 10. posters */
  { const page = await open('still&q=1&state=middle&shot=posters', 390, 488); await settle(page);
    const r = await page.evaluate(() => { const S = HARNESS.scene, c = document.querySelector('canvas').getBoundingClientRect(), out = [];
      for (const id of HARNESS.K.POSTERS) { const b = BBWorld.part.box(id); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { const q = S.projectPoint([i & 1 ? b.max[0] : b.min[0], i & 2 ? b.max[1] : b.min[1], i & 4 ? b.max[2] : b.min[2]]); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
        const hit = S.pickThing(c.left + (x0 + x1) / 2, c.top + (y0 + y1) / 2); out.push({ id: id, w: Math.round(x1 - x0), h: Math.round(y1 - y0), hit: hit && hit.id }); } return out; });
    ok(r.every(o => o.w >= 44 && o.h >= 44), '10 each of the twelve pick boxes is at least 44 CSS px in the posters shot at 390 wide', r.map(o => o.id + ' ' + o.w + 'x' + o.h).join(', '));
    ok(r.every(o => o.hit === o.id), '10 a tap on a poster returns its id', r.filter(o => o.hit !== o.id).map(o => o.id + '>' + o.hit).join(' ') || 'all twelve');
    await page.screenshot({ path: path.join(OUT, 'posters-390.png') });
    const hashes = () => page.evaluate(() => { const o = {}; for (const id of HARNESS.K.POSTERS) o[id] = BBWorld.cellHash(id); return o; });
    const feedOf = () => page.evaluate(() => JSON.stringify(BBWorld.feed(HARNESS.state(), HARNESS.aux())));
    let h0 = await hashes(), f0 = JSON.parse(await feedOf()), good = true, notes = [];
    await page.evaluate(() => { HARNESS.state().rev++; HARNESS.drawOnce(); }); let h1 = await hashes(); if (JSON.stringify(h0) !== JSON.stringify(h1)) { good = false; notes.push('changed with no change of feed'); }
    for (const st of ['night', 'over', 'break-2', 'sense-big', 'start-think', 'middle']) { await page.evaluate(b => { HARNESS.setState(b); HARNESS.drawOnce(); HARNESS.drawOnce(); }, st); const h = await hashes(), f = JSON.parse(await feedOf());
      for (const id of K.POSTERS) { const live = K.POSTERS_LIVE.includes(id), fch = live && JSON.stringify(f[id]) !== JSON.stringify(f0[id]), hch = h[id] !== h0[id]; if (fch !== hch) { good = false; notes.push(st + ' ' + id + (fch ? ' feed changed, cell did not' : ' cell changed, feed did not')); } }
      h0 = h; f0 = f; }
    ok(good, '10 live cells change when their feed changes and only then (hash of each cell, six changes of state)', notes.join('; ')); await noErr(page, '10 no errors'); await page.close(); }

  /* 11. the trust gauges */
  { const page = await open('still&q=1&state=trust-low&shot=arch', 640, 480); await settle(page); const g = (await wd(page)).gauge, m = M.states['trust-low'].minds;
    ok(g[0] === -2, '11 with trust-low the needle stands at -2 for that bird', 'gauge ' + JSON.stringify(g) + '; gamma ' + m[0].trust.gamma + ' of ' + m[0].gammaBase);
    await page.evaluate(() => { HARNESS.state().human = 1; HARNESS.state().rev++; HARNESS.drawOnce(); }); const g2 = (await wd(page)).gauge; ok(g2[1] === null && g2[0] === -2, '11 with a visitor on a perch the needle hangs down (null)', JSON.stringify(g2));
    await page.screenshot({ path: path.join(OUT, 'gauge-trust-low.png') }); await page.close(); }

  /* 12. stills to read */
  if (!QUICK) {
    for (const [w, h, tag] of [[1280, 800, 'wide'], [390, 488, 'phone']]) for (const ph of [0, 0.35, 0.7, 1]) { const page = await open('still&q=' + (w > 500 ? 2 : 1) + '&state=' + (ph === 1 ? 'night' : 'middle') + '&shot=arch', w, h); if (ph < 1) await phase(page, ph); await settle(page, 900); await page.screenshot({ path: path.join(OUT, 'arch-' + ph + '-' + tag + '.png') }); await page.close(); }
    { const page = await open('still&q=1&state=middle&shot=arch&x=think,trails', 1280, 800); await settle(page, 900); await page.screenshot({ path: path.join(OUT, 'xray.png') }); await page.close(); }
    { const page = await open('still&q=2&state=middle&shot=posters', 1280, 800); await settle(page, 700); await page.screenshot({ path: path.join(OUT, 'posters-1280.png') });
      for (const id of K.POSTERS) { await page.evaluate(i => { HARNESS.setState(i === 'P10' ? 'night' : i === 'P5' ? 'break-2' : i === 'P2' ? 'over' : 'middle'); HARNESS.scene.setShot('posters', { instant: true, poster: i }); HARNESS.drawOnce(); }, id); await settle(page, 500); await page.screenshot({ path: path.join(OUT, 'poster-' + id + '.png') }); }
      await page.close(); }
    { const page = await open('still&q=2&state=break-2&shot=break', 1280, 800);
      const stages = { before: b => { b.cue = null; b.counts = { nudged: [0, 0], sips: [0, 0], snapped: 0, bites: 0, clinks: 0 }; b.wine = [1, 1]; b.cheese = 4; }, during: b => { b.cue = { name: 'snap', side: 0, t0: -400, n: 1 }; b.counts.snapped = 1; b.counts.nudged = [1, 0]; b.wine = [0.75, 0.875]; },
        after: b => { b.cue = null; b.counts = { nudged: [1, 0], sips: [3, 2], snapped: 2, bites: 2, clinks: 1 }; b.wine = [0.625, 0.75]; b.cheese = 2; b.lid = true; } };
      for (const k of Object.keys(stages)) { await page.evaluate(src => { const b = HARNESS.aux().brk; (new Function('b', 'return (' + src + ')(b)'))(b); HARNESS.state().rev++; HARNESS.drawOnce(0); }, stages[k].toString()); await settle(page, 600); const T = (await wd(page)).table; console.log('note  12 break ' + k + ': wine ' + T.wine + ', crackers ' + T.cracker + ', cheese ' + T.cheese + ', crumbs ' + T.crumbs + ', lid ' + T.lid); await page.screenshot({ path: path.join(OUT, 'break-' + k + '.png') }); }
      await page.close(); }
    console.log('note  12 stills are in ' + OUT + ' : read them');
  }
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed' + (fail ? ': ' + fails.join('; ') : ''));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FAIL  the test run itself: ' + (e && e.stack || e)); process.exit(1); });
