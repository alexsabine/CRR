/* Two Birds, One Board: test-song.js (engineer S). The song engine and the sound module.
   node test-song.js [--only=4,11] [--quick] [--wav=<folder>]
   Items 1 to 8 run in Node on song.js alone. Items 9 to 17 run in Chromium (Playwright) on song.js and sound.js, with no page.
   The numbers are those of section 11.1 of the addendum; 14 to 17 are added here. Exit code 1 if any check fails. */
'use strict';
const fs = require('fs'), path = require('path');
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const ONLY = arg('only') ? arg('only').split(',') : null, QUICK = process.argv.includes('--quick'), WAV = arg('wav');
const results = [];
function ok(id, name, pass, detail) { results.push({ id, pass: !!pass }); console.log((pass ? 'PASS ' : 'FAIL ') + id + '  ' + name + (detail !== undefined ? '  [' + String(detail).slice(0, 600) + ']' : '')); }
const want = id => !ONLY || ONLY.includes(String(id));
const db = x => x > 0 ? +(20 * Math.log10(x)).toFixed(1) : -Infinity;
const med = a => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };

/* the slots of the park script (addendum 4.1), copied */
const SLOTS = [['B9', 2000], ['R9a', 2300], ['B9', 1900], ['R1', 2600], ['B1', 2000], ['B7', 1700], ['R8', 2300], ['B9', 1800], ['R6', 2200], ['B3', 2000], ['R7', 2000], ['B1', 1900], ['R9b', 2100], ['B10', 1300]];
const MOTIFS = [[0, 1, 3, 5, 4, 1], [0, 3, 1, 2, 4, 1], [0, 1, 5, 3, 5, 1], [0, 3, 5, 1, 2, 1]];

/* The classifier of item 4. It sees only analyse() of one syllable's samples: the count of onsets, the slope of the pitch track,
   how far the pitch strays from a straight line, and the centroid. */
function classify(side, A) {
  const n = A.onsets.length, s = A.slope;
  if (side === 0) { if (n >= 4) return 4; if (Math.abs(s) > 4000) return s < 0 ? 2 : 3; if (A.devHz > 250 || A.highHz - A.lowHz > 1000) return 5; return A.centroidHz > 4500 ? 0 : 1; }
  if (n >= 5) return 4; if (Math.abs(s) > 6000) return s < 0 ? 2 : 3; if (A.devHz > 200) return 5; return A.centroidHz > 6000 ? 0 : 1;
}

function nodeTests() {
  let S = null;
  if (want(1)) {
    const hadW = typeof window !== 'undefined', hadA = typeof AudioContext !== 'undefined';
    try { S = require('./song.js'); } catch (e) { ok(1, 'song.js loads in Node', false, e.message); return; }
    ok(1, 'song.js loads in Node with no window and no AudioContext', !hadW && !hadA && S.RATE === 32000 && typeof S.phrase === 'function' && Object.keys(S.PHRASES).length === 24, Object.keys(S.PHRASES).join(' '));
  } else S = require('./song.js');
  const ids = Object.keys(S.PHRASES), R = S.RATE;

  if (want(2)) {
    const bad = [];
    ids.forEach(id => { const b = S.render(S.phrase(id, 7)); let pk = 0, dc = 0, fin = true; for (let i = 0; i < b.length; i++) { if (!isFinite(b[i])) fin = false; pk = Math.max(pk, Math.abs(b[i])); dc += b[i]; } dc /= b.length;
      if (!fin || pk > 0.5 || pk < 0.05 || Math.abs(dc) > 0.002 || Math.abs(b[0]) > 0.001 || Math.abs(b[b.length - 1]) > 0.001) bad.push(id + ' pk ' + pk.toFixed(3) + ' dc ' + dc.toExponential(1) + ' ends ' + b[0].toFixed(4) + ' ' + b[b.length - 1].toFixed(4)); });
    ok(2, 'every phrase renders: finite, peak at most 0.5, no DC, starts and ends at zero', !bad.length, bad.join('; ') || ids.length + ' phrases');
  }
  if (want(3)) {
    const bad = []; let worst = 0;
    ids.forEach(id => { const a = S.render(S.phrase(id, 11)), b = S.render(S.phrase(id, 11)), p2 = S.phrase(id, 12), c = S.render(p2), p1 = S.phrase(id, 11);
      let same = a.length === b.length; for (let i = 0; same && i < a.length; i++) if (a[i] !== b[i]) same = false;
      let diff = a.length !== c.length; for (let i = 0; !diff && i < a.length; i++) if (a[i] !== c[i]) diff = true;
      const r = Math.abs(p2.dur / p1.dur - 1); worst = Math.max(worst, id === 'R12' ? 0 : r);
      if (!same || !diff || (id !== 'R12' && r > 0.15)) bad.push(id + ' same ' + same + ' diff ' + diff + ' dur ' + r.toFixed(3)); });
    /* R12 is left out of the length rule: its recipe gives a length of 600 to 900 ms, drawn afresh each time */
    ok(3, 'same seed, same samples; another seed, other samples, length within 15 per cent', !bad.length, bad.join('; ') || 'worst length change ' + (worst * 100).toFixed(1) + '%');
  }
  if (want(4)) {
    const N = QUICK ? 40 : 200, out = [];
    [0, 1].forEach(side => { const rnd = S.rng(4040 + side); let right = 0, all = 0; const conf = {};
      for (let n = 0; n < N; n++) { const cl = []; for (let k = 0; k < 6; k++) cl.push(Math.floor(rnd() * 6)); const pl = S.fromClasses(side, cl, 1000 + n), buf = S.render(pl);
        pl.marks.forEach(m => { const a = Math.max(0, Math.round((m.t - 4) * R / 1000)), b = Math.min(buf.length, Math.round((m.t + m.d + 4) * R / 1000)), got = classify(side, S.analyse(buf.subarray(a, b), R)); all++; if (got === m.c) right++; else { const k = 'HLDUTW'[m.c] + '>' + 'HLDUTW'[got]; conf[k] = (conf[k] || 0) + 1; } }); }
      out.push({ side, rate: right / all, conf }); });
    ok(4, 'the six classes can be told apart from the samples alone, at least 97 per cent (' + N + ' phrases a side)', out.every(o => o.rate >= 0.97), out.map(o => (o.side ? 'tit ' : 'robin ') + (o.rate * 100).toFixed(2) + '% ' + JSON.stringify(o.conf)).join('  '));
  }
  if (want(5)) {
    const bad = [], rows = [];
    ids.forEach(id => { const P = S.PHRASES[id], A = S.analyse(S.render(S.phrase(id, 5)), R, { n: 1024 }), lo = P.band ? P.band[0] : P.side ? 4000 : 2000, hi = P.band ? P.band[1] : P.side ? 10000 : 9000, inb = S.band(A, lo, hi), low = S.band(A, 0, 1200), lowDb = low > 0 ? 10 * Math.log10(low) : -200;
      rows.push(id + ' ' + (inb * 100).toFixed(0) + '% ' + lowDb.toFixed(0)); if (inb < 0.9 || lowDb > -50) bad.push(id + ' in band ' + inb.toFixed(3) + ' below 1.2 kHz ' + lowDb.toFixed(1) + ' dB'); });
    /* songs: Robin 2 to 9 kHz, Blue Tit 4 to 10 kHz. The six calls (tic, tsi, the two alarms, the scold, the twitter) have their own stated bands in PHRASES[id].band. */
    ok(5, 'band: 90 per cent of the energy inside the stated band, and less than -50 dB below 1.2 kHz', !bad.length, bad.join('; ') || rows.join(', '));
  }
  if (want(6)) {
    const cen = [[], []], types = [new Set(), new Set()];
    ids.forEach(id => { const P = S.PHRASES[id], pl = S.phrase(id, 5); cen[P.side].push(S.analyse(S.render(pl), R).centroidHz);
      P.rows.forEach(r => { const q = r[6] || {}; types[P.side].add([Math.round(Math.log2(r[0]) * 3), Math.round(Math.log2(r[1]) * 3), r[3], q.fm ? 'fm' : '', q.b ? 'b' : '', q.src || '', r[2] < 60 ? 's' : r[2] < 200 ? 'm' : 'l'].join(':')); }); });
    const d = med(cen[1]) - med(cen[0]);
    ok(6, 'the two birds differ: the Blue Tit sits at least 1.5 kHz higher, the Robin has at least twice the note types', d >= 1500 && types[0].size >= 2 * types[1].size, 'median centroid robin ' + med(cen[0]).toFixed(0) + ' tit ' + med(cen[1]).toFixed(0) + ' Hz; note types ' + types[0].size + ' against ' + types[1].size);
  }
  if (want(7)) {
    const bad = [], rows = [], N = QUICK ? 60 : 400;
    SLOTS.forEach(([id, slot], i) => { let mn = 1e9, mx = 0; for (let s = 0; s < N; s++) { const d = S.phrase(id, s * 7919 + i).dur; mn = Math.min(mn, d); mx = Math.max(mx, d); }
      rows.push((i + 1) + ' ' + id + ' ' + mn.toFixed(0) + '-' + mx.toFixed(0) + '/' + slot); if (mn < slot * 0.5 || mx > slot - 250) bad.push('line ' + (i + 1) + ' ' + id + ' ' + mn.toFixed(0) + ' to ' + mx.toFixed(0) + ' ms in a slot of ' + slot); });
    ok(7, 'each park line lasts between half its slot and the slot less 250 ms, over ' + N + ' seeds', !bad.length, bad.join('; ') || rows.join(', '));
  }
  if (want(8)) {
    const bad = []; let mn = 1e9, mx = 0, count = 0;
    const seqs = MOTIFS.slice(); MOTIFS.forEach(m => { for (let k = 1; k < 5; k++) for (let c = 0; c < 6; c++) if (c !== m[k]) { const s = m.slice(); s[k] = c; seqs.push(s); } });   /* the four motifs and every one-syllable slip */
    [0, 1].forEach(side => seqs.forEach((cl, n) => { const pl = S.fromClasses(side, cl, 300 + n), m = pl.marks; count++; let good = m.length === 6 && pl.side === side;
      for (let k = 0; good && k < 6; k++) { if (m[k].c !== cl[k] || m[k].d !== S.SYLLABLES.len[side][cl[k]]) good = false; if (k && m[k].t < m[k - 1].t + m[k - 1].d) good = false; }
      mn = Math.min(mn, pl.dur); mx = Math.max(mx, pl.dur); if (!good || pl.dur < 1200 || pl.dur > 2600) bad.push(side + ':' + cl.join('') + ' ' + pl.dur.toFixed(0)); }));
    ok(8, 'fromClasses: six marks, in order, not overlapping, classes as given, 1.2 to 2.6 s', !bad.length, bad.slice(0, 6).join('; ') || count + ' phrases, ' + mn.toFixed(0) + ' to ' + mx.toFixed(0) + ' ms');
  }
  if (want(14)) {
    /* the picture's proof: sound begins where the mark says it does */
    let worst = 0, quiet = 0, n = 0;
    [0, 1].forEach(side => MOTIFS.forEach((cl, i) => { const pl = S.fromClasses(side, cl, 50 + i), buf = S.render(pl), A = S.analyse(buf, R);
      pl.marks.forEach(m => { const o = A.onsets.filter(t => t > m.t - 15 && t < m.t + m.d); n++; if (!o.length) quiet++; else worst = Math.max(worst, Math.abs(o[0] - m.t)); }); }));
    let out = 0, tot = 0;
    Object.keys(S.PHRASES).forEach(id => { const pl = S.phrase(id, 3), buf = S.render(pl); for (let i = 0; i < buf.length; i++) { const t = i / R * 1000, e = buf[i] * buf[i]; tot += e; if (!pl.marks.some(m => t >= m.t - 2 && t <= m.t + m.d + 12)) out += e; } });
    ok(14, 'marks and samples agree: each syllable sounds within 40 ms of its mark, and the energy lies inside the marks', quiet === 0 && worst <= 40 && out / tot < 0.01, n + ' syllables, worst onset ' + worst.toFixed(1) + ' ms after its mark; energy outside marks ' + (out / tot * 100).toFixed(3) + '%');
  }
  if (want(15)) {
    /* measured against the research numbers (chess_song.md): trill rates and note counts */
    const rate = (id, a, b) => { const pl = S.phrase(id, 5), A = S.analyse(S.render(pl), R), o = A.onsets.filter(t => t >= a && t <= b), gaps = []; for (let i = 1; i < o.length; i++) gaps.push(o[i] - o[i - 1]); return 1000 / med(gaps); };
    const b1 = rate('B1', 500, 1300), b3 = rate('B3', 500, 1300), r1 = rate('R1', 1150, 1800), b5 = rate('B5', 450, 1700);
    const notes = ['R1', 'R2', 'R3', 'R4', 'R5', 'R7', 'R8'].map(id => S.phrase(id, 5)), nn = notes.map(p => p.notes.length), dd = notes.map(p => p.dur);
    ok(15, 'against the measured numbers: Blue Tit trill near 8.6 a second, Robin phrases of 9 to 18 notes in 1.4 to 3 s', Math.abs(b1 - 8.6) < 0.8 && Math.abs(b5 - 8.6) < 0.8 && b3 > 19 && b3 < 25 && r1 > 16 && r1 < 20 && nn.every(x => x >= 9 && x <= 18) && dd.every(x => x >= 1400 && x <= 3000),
      'B1 ' + b1.toFixed(1) + ' B5 ' + b5.toFixed(1) + ' B3 ' + b3.toFixed(1) + ' R1 trill ' + r1.toFixed(1) + ' a second; robin notes ' + nn.join(' ') + '; lengths ' + dd.map(x => x.toFixed(0)).join(' '));
  }
  if (want(16)) {
    for (let r = 0; r < 3; r++) ids.forEach(id => S.render(S.phrase(id, r)));
    let worst = 0, w = '', tot = 0; ids.forEach(id => { const pl = S.phrase(id, 9); let best = 1e9; for (let r = 0; r < 5; r++) { const t = process.hrtime.bigint(); S.render(pl); best = Math.min(best, Number(process.hrtime.bigint() - t) / 1e6); } tot += best; if (best > worst) { worst = best; w = id; } });
    ok(16, 'speed: any phrase renders in under 25 ms here (the phone budget; the desktop aim is 6)', worst < 25, 'worst ' + w + ' ' + worst.toFixed(1) + ' ms, mean ' + (tot / ids.length).toFixed(1) + ' ms at 32 kHz');
  }
  if (want(13)) {
    const a = fs.readFileSync(path.join(__dirname, 'song.js'), 'utf8'), b = fs.readFileSync(path.join(__dirname, 'sound.js'), 'utf8');
    ok('13a', 'no Math.random in song.js or sound.js', !/Math\s*\.\s*random/.test(a) && !/Math\s*\.\s*random/.test(b));
  }
  if (WAV) {
    fs.mkdirSync(WAV, { recursive: true });
    const wav = (file, buf, rate) => { const n = buf.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i])) * 32767), 44 + i * 2); fs.writeFileSync(file, b); };
    ids.forEach(id => wav(path.join(WAV, id + '.wav'), S.render(S.phrase(id, 1), 44100), 44100));
    [0, 1].forEach(side => MOTIFS.forEach((m, i) => wav(path.join(WAV, 'duet-' + (side ? 'tit' : 'robin') + '-' + 'ABCD'[i] + '.wav'), S.render(S.fromClasses(side, m, 1), 44100), 44100)));
    console.log('wrote WAV files to ' + WAV);
  }
}

async function browserTests() {
  if (ONLY && !ONLY.some(x => +x >= 9 && +x !== 14 && +x !== 15 && +x !== 16)) return;
  const { chromium, devices } = require('playwright');
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  async function open(phone) {
    const ctx = await browser.newContext(phone ? devices['iPhone 13'] : { viewport: { width: 1280, height: 800 } }), p = await ctx.newPage();
    p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await p.addInitScript(() => { window.__ac = 0; ['AudioContext', 'webkitAudioContext'].forEach(k => { const A = window[k]; if (!A) return; const W = function (o) { window.__ac++; return new A(o); }; W.prototype = A.prototype; window[k] = W; }); });
    await p.goto('about:blank');
    await p.addScriptTag({ path: path.join(__dirname, 'song.js') }); await p.addScriptTag({ path: path.join(__dirname, 'sound.js') });
    p.done = () => ctx.close(); return p;
  }
  try {
    let p = await open(false);
    if (want(9)) {
      const r = await p.evaluate(async () => { const S = BBSound.create({ seed: 5 }), a = window.__ac; S.play('set'); S.play('tick'); S.song(0, BBSong.phrase('R1', 1)); S.ambience('park'); S.stopAll(); const st0 = S.state(); await S.render({ what: 'play', name: 'tick' }); const b = window.__ac;
        const on = S.enable(true), c = window.__ac; await new Promise(r => setTimeout(r, 150)); const st1 = S.state(), h = S.song(1, BBSong.phrase('B1', 1)), pl = S.play('knock'); await new Promise(r => setTimeout(r, 60)); const st2 = S.state();
        S.enable(false); await new Promise(r => setTimeout(r, 200)); const st3 = S.state(), pl2 = S.play('knock'); S.enable(true); S.enable(true); const d = window.__ac;
        return { a, b, c, d, on, st0, st1, st2, st3, pl, pl2, at: h.at > 0, played: S.played }; });
      ok(9, 'no AudioContext before enable(true); exactly one after; off means suspended and play() returns false', r.a === 0 && r.b === 0 && r.c === 1 && r.d === 1 && r.on && r.st0.ctx === 'none' && r.st1.ctx === 'running' && r.st1.ambience === 'park' && r.st2.voices === 2 && r.pl === true && r.pl2 === false && r.st3.ctx === 'suspended' && !r.st3.enabled && r.at, JSON.stringify(r));
      ok('13b', 'the old names and the new all count in S.played, heard or not', r.played.set === 1 && r.played.tick === 1 && r.played.knock === 2 && r.played.song === 2 && ['set', 'snap', 'glass', 'wing', 'tick', 'knock', 'topple', 'drop', 'flap', 'takeoff', 'dome'].every(k => k in r.played), JSON.stringify(r.played));
    }
    if (want(10)) {
      const r = await p.evaluate(async () => { const S = BBSound.create({ seed: 5 }), a = window.__ac, o = await S.render({ what: 'song', id: 'R1' }), o2 = await S.render({ what: 'song', id: 'R1' }), pure = BBSong.render(BBSong.phrase('R1', 5), 44100); let pk = 0, same = true; pure.forEach(v => { pk = Math.max(pk, Math.abs(v)); }); for (let i = 0; i < o.L.length; i += 7) if (o.L[i] !== o2.L[i]) same = false;
        const q = await S.render({ what: 'song', plan: BBSong.fromClasses(1, [0, 1, 5, 3, 5, 1], 9) });
        return { ac: window.__ac - a, peak: o.peak, rms: o.rms, live: o.live, sr: o.sampleRate, n: o.L.length, pure: pk, same, st: S.state().ctx, qpk: q.peak, lr: o.L !== o.R }; });
      /* rms is taken over the whole render, which includes the silence after the phrase: over 0.01 is the addendum's figure */
      ok(10, 'render of R1 with sound off: peak under 0.9, rms over 0.01, no live context, the same twice', r.ac === 0 && r.peak < 0.9 && r.rms > 0.01 && r.live && r.same && r.st === 'none' && r.qpk > 0.05, 'peak ' + db(r.peak) + ' dBFS, rms ' + db(r.rms) + ' dBFS, ' + r.n + ' samples at ' + r.sr);
      const lim = db(r.peak) - db(r.pure * 0.5 * Math.sin(1.25 * Math.PI / 4));
      ok('10b', 'in ordinary play the limiter does nothing: R1 comes out within 1.5 dB of half its buffer (pan and room apart), near -14 dBFS', Math.abs(lim) < 1.5 && db(r.peak) < -11 && db(r.peak) > -17, 'out ' + db(r.peak) + ' dBFS, against the plain sum ' + lim.toFixed(2) + ' dB');
    }
    if (want(11)) {
      const r = await p.evaluate(async () => { const S = BBSound.create({ seed: 5 }), o = await S.render({ what: 'scene', ms: 4000 }), q = await S.render({ what: 'scene', ms: 4000, name: 'sky', wings: [17, 22] }); S.enable(true); const lim = S.state().limiter; S.enable(false); return { peak: o.peak, rms: o.rms, peak2: q.peak, lim }; });
      ok(11, 'eight voices piled up: peak at most 0.89, and it is the limiter that holds it', r.peak <= 0.89 && r.peak2 <= 0.89 && r.peak > 0.3 && r.lim, 'peak ' + r.peak.toFixed(3) + ' (' + db(r.peak) + ' dBFS), sky ' + r.peak2.toFixed(3) + ', rms ' + db(r.rms));
    }
    if (want(12)) {
      const r = await p.evaluate(async () => { const S = BBSound.create({ seed: 5 }), out = {};
        for (const nm of ['park', 'sky']) { const o = await S.render({ what: 'ambience', name: nm, wings: nm === 'sky' ? [17, 22] : null }), x = BBSound.bed(nm, 5), y = BBSound.bed(nm, 5); let mx = 0, same = true; for (let i = 1; i < x.length; i++) { mx = Math.max(mx, Math.abs(x[i] - x[i - 1])); if (x[i] !== y[i]) same = false; }
          /* tonal? the loudest 1/3 octave band against the mean of the bands */
          out[nm] = { rms: o.rms, peak: o.peak, join: Math.abs(x[0] - x[x.length - 1]), step: mx, n: x.length, same }; }
        const q = await S.render({ what: 'ambience', name: null, ms: 500 }); out.cage = q.peak; return out; });
      const pr = db(r.park.rms), sr = db(r.sky.rms);
      ok(12, 'the beds: park at most -38 dBFS, sky at most -34 (with wings), cage silent; each loop joins without a step', pr <= -38 && pr > -50 && sr <= -34 && sr > -46 && r.cage === 0 && r.park.join <= 0.03 && r.sky.join <= 0.01 && r.park.join <= r.park.step && r.sky.join <= r.sky.step && r.park.same && r.park.n === 256000,
        'park ' + pr + ' dBFS, sky ' + sr + ' dBFS; join step park ' + r.park.join.toExponential(1) + ' (largest inside ' + r.park.step.toExponential(1) + '), sky ' + r.sky.join.toExponential(1) + ' (' + r.sky.step.toExponential(1) + ')');
    }
    if (want(17)) {
      const r = await p.evaluate(async () => { const S = BBSound.create({ seed: 5 }), out = {}; for (const nm of BBSound.NAMES) { const o = await S.render({ what: 'play', name: nm }); let last = 0; for (let i = 0; i < o.L.length; i++) if (Math.abs(o.L[i]) > 0.002 || Math.abs(o.R[i]) > 0.002) last = i; out[nm] = { peak: o.peak, ms: Math.round(last / o.sampleRate * 1000 - 20) }; }
        const k1 = await S.render({ what: 'play', name: 'knock', rate: 1.5 }), none = await S.render({ what: 'play', name: 'nothing' }); out.none = none.peak; out.k15 = BBSong.analyse(k1.L, 44100, { n: 1024 }).centroidHz; out.k10 = BBSong.analyse((await S.render({ what: 'play', name: 'knock' })).L, 44100, { n: 1024 }).centroidHz; return out; });
      const nw = ['tick', 'knock', 'topple', 'drop', 'flap', 'takeoff', 'dome'], bad = nw.filter(k => r[k].ms > 600 || db(r[k].peak) > -15 || db(r[k].peak) < -30);
      ok(17, 'the small sounds: each new one at most 600 ms and between -30 and -15 dBFS at its peak; rate raises the knock; an unknown name is silent', !bad.length && r.none === 0 && r.k15 > r.k10 * 1.15, BBSoundNames(r));
    }
    await p.done();
    if (want(18)) {
      p = await open(true);
      const r = await p.evaluate(async () => { const S = BBSound.create({ seed: 5 }), o = await S.render({ what: 'song', id: 'B1' }); const t = performance.now(); for (let i = 0; i < 5; i++) BBSong.render(BBSong.phrase('R5', i), 44100); return { peak: o.peak, ms: (performance.now() - t) / 5, ac: window.__ac }; });
      ok(18, 'the same on a phone profile (iPhone 13): renders offline, no live context', r.peak > 0.05 && r.peak < 0.9 && r.ac === 0, 'B1 peak ' + db(r.peak) + ' dBFS; R5 at 44.1 kHz in ' + r.ms.toFixed(1) + ' ms'); await p.done();
    }
    ok('E', 'no console errors and no page errors', !errs.length, errs.join(' | '));
  } finally { await browser.close(); }
}
function BBSoundNames(r) { return Object.keys(r).filter(k => r[k] && r[k].ms !== undefined).map(k => k + ' ' + db(r[k].peak) + ' dBFS ' + r[k].ms + ' ms').join(', '); }

(async () => {
  nodeTests();
  await browserTests();
  const f = results.filter(r => !r.pass);
  console.log('\n' + (results.length - f.length) + ' of ' + results.length + ' checks pass' + (f.length ? '; FAILED: ' + f.map(r => r.id).join(', ') : ''));
  process.exit(f.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
