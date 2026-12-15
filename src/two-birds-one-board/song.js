/* Two Birds, One Board: song.js (engineer S)
   The two voices. Every sound here is synthesised from sine tones and noise: nothing is a recording, and nothing was
   transcribed from one. Pure JavaScript: no window, no DOM, no AudioContext, and the random-number built-in is never called. Loads in Node with require().
   A phrase is data (a recipe) -> a plan (seeded, with exact times) -> samples. The picture reads plan.marks; the ear gets render(plan).

   Where the numbers come from (marks as in chess_song.md):
   VERIFIED   Robin: a phrase lasts about 2.2 to 2.4 s, 9 to 17 notes, lowest about 2.3 to 2.7 kHz, highest about 8.9 kHz,
              high and low elements alternate, slur cascades, trills, "unique within and between individuals".
              Blue Tit: a few high notes then a trill, peak near 5.0 kHz, trill 8.6 notes a second for 0.5 to 0.7 s,
              "repeat the same song type many times". Robin "tsi": median 86 ms, two bands under 1 kHz apart.
   SECONDARY  Robin "tic" 30 to 40 ms at 8 to 10 kHz; hawk alarm up to a second; "tee, tee, tee"; nine phrases in ten end low.
   UNVERIFIED (memory) the Blue Tit's introductory pitches, churr rate and band, fast trill types, Robin subsong.
   VERIFIED ranges only. The published figures give the envelope (how long, how high and low, how many notes, how fast the trill). No note pattern here is taken from any bird.
   DESIGN     every row of every recipe below (R1 to R12, B1 to B10), the six class syllables, all jitter. Ours, not measured. */
(function () {
'use strict';
var RATE = 32000, TAU = 6.283185307179586, PI = Math.PI;
function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash(s) { var h = 2166136261 | 0; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; }

/* A row: [start Hz, end Hz, ms, curve, level, gap ms, options].
   curve: l linear, e exponential, f flat, a arch (o.arch Hz up and back), v inverted V (to o.mid in o.up ms, then down).
   level: a number, or [from, to]: a swell inside one note, or a fade across the notes of a repeat.
   options: n repeats, step Hz added each repeat, alt (every other repeat backwards), att and rel ms, h (2nd harmonic at -24 dB),
   b [start, end, level, curve, lead ms, trail ms] (the second voice), fm [rate Hz, deviation Hz], bfm (the same for b),
   sq (square-ish FM), am depth, wander Hz, src 'tic' or 'churr', dr [min, max] ms, end2 (level of the last two repeats). */
function I(f0, f1, ms, gap) { return [f0, f1, ms, 'l', 0.7, gap, { att: 12, rel: 25, b: [f0 - 700, f1 - 620, 0.25] }]; }   /* the Blue Tit's "tsee": a thin note with a second voice under it for the sibilance (DESIGN) */
var W9 = [[4500, 4500, 400, 'f', 0.25, 30, { fm: [30, 500], am: 0.4, wander: 600 }], [6000, 4500, 60, 'e', 0.25, 30, { n: 4 }], [3400, 3400, 350, 'f', 0.2, 30, { fm: [24, 350], am: 0.3 }],
  [7000, 6800, 160, 'l', 0.2, 40], [3900, 5200, 50, 'e', 0.25, 20, { n: 5, alt: 1 }], [3000, 2700, 200, 'l', 0.2, 0]];
var CH = { src: 'churr' };
var PHRASES = {
  /* ---- Robin. All DESIGN (chess_song.md section 5). ---- */
  R1: { side: 0, tm: 1.13, say: 'tseee, tsee, tloo-tloo, tirrrrl, loo', is: 'up-down, the commonest shape', rows: [   /* up-downs were 63% of songs: VERIFIED. The rows: DESIGN */
    [7400, 7000, 300, 'l', [0.35, 0.6], 90, { att: 40 }], [7900, 7600, 180, 'l', 0.7, 70], [3000, 2800, 150, 'l', 0.9, 50, { h: 1 }], [3300, 2700, 110, 'e', 1, 60],
    [6800, 3600, 80, 'e', 0.9, 40], [6800, 3600, 80, 'e', 0.9, 60], [5200, 3900, 35, 'e', [0.8, 0.5], 15, { n: 9 }], [2900, 2500, 200, 'e', 0.9, 0, { rel: 40 }]] },
  R2: { side: 0, tm: 1.3, say: 'tseee, tyu-tyu-tyu-tyu-tyu, wirrrl, tloo, loo', is: 'slur cascade', rows: [                /* "a cascade of slurring notes (often descending)": VERIFIED. Rows DESIGN */
    [8800, 8300, 260, 'l', 0.6, 80, { att: 40 }], [7600, 4200, 100, 'e', 0.9, 35], [7000, 3900, 95, 'e', 0.9, 35], [6400, 3600, 90, 'e', 1, 35], [5800, 3300, 85, 'e', 1, 35], [5200, 3000, 80, 'e', 0.9, 60],
    [4300, 4300, 260, 'f', 0.85, 50, { fm: [32, 600], am: 0.4 }], [3100, 2600, 180, 'e', 0.9, 40], [2800, 2500, 160, 'e', 0.7, 0, { rel: 40 }]] },
  R3: { side: 0, say: 'tseeee, tseee, twee-tirrrrrrl, tyoo, loo, looo', is: 'long thin opening, then a liquid trill', rows: [
    [6900, 6700, 350, 'l', [0.3, 0.7], 120, { att: 45 }], [6900, 6500, 300, 'l', 0.7, 100, { att: 35 }], [3200, 5800, 70, 'e', 0.9, 30], [5800, 4300, 32, 'e', [1, 0.6], 13, { n: 12, step: -40 }],
    [3400, 3000, 140, 'e', 0.9, 50], [2700, 2700, 190, 'a', 0.9, 60, { arch: 250, h: 1 }], [2500, 2300, 200, 'l', 0.6, 0, { rel: 50 }]] },
  R4: { side: 0, tm: 1.28, say: 'tseee, tloong, tswee, tloong, tsiu, tu-tu-tu, loong', is: 'two voices, glassy', rows: [     /* two unrelated tones at once. That robins use both sides this way: UNVERIFIED */
    [7600, 7300, 240, 'l', 0.6, 90, { att: 35 }], [3100, 3100, 200, 'f', 1, 60, { b: [4350, 4350, 0.5] }], [6600, 6900, 120, 'l', 0.7, 40], [2900, 2900, 220, 'f', 0.9, 60, { b: [4100, 3700, 0.5, 'e'] }],
    [7200, 3800, 85, 'e', 0.9, 40], [3300, 3300, 60, 'f', 0.9, 30, { n: 3 }], [2700, 2700, 260, 'f', 0.8, 0, { b: [3750, 3750, 0.45], rel: 50 }]] },
  R5: { side: 0, say: 'tsee, wirrrrl, ti-ti-ti-ti-ti, wurrrl, tsee, tswi-tsiu, wirrrl, loo', is: 'twitter and warble, the mix shape', rows: [   /* "often sort of a twitter or a warble": VERIFIED. Rows DESIGN */
    [7000, 6600, 200, 'l', 0.6, 60, { att: 30 }], [5000, 5000, 300, 'f', 0.8, 40, { fm: [38, 800], am: 0.45 }], [6400, 4800, 45, 'e', 0.8, 18, { n: 5 }], [3600, 3600, 250, 'f', 0.8, 50, { fm: [28, 450], am: 0.35 }],
    [7800, 7500, 150, 'l', 0.6, 50], [4400, 6200, 50, 'e', 0.8, 20], [6200, 4400, 50, 'e', 0.8, 40], [4000, 3300, 280, 'l', 0.8, 50, { fm: [34, 700], am: 0.4 }], [2800, 2500, 200, 'e', 0.8, 0, { rel: 40 }]] },
  R6: { side: 0, say: 'tseee, tseee, tyoo, loo', is: 'winter evening, thin and plaintive', rows: [                 /* "more plaintive": SECONDARY. The rendering: DESIGN */
    [7200, 6800, 380, 'l', [0.25, 0.5], 160, { att: 60 }], [7500, 6900, 320, 'l', 0.5, 140, { att: 40 }], [6200, 3800, 120, 'e', 0.6, 70], [3200, 2900, 220, 'l', 0.6, 80], [2700, 2500, 300, 'l', [0.5, 0.04], 0, { rel: 120 }]] },
  R7: { side: 0, tm: 1.1, say: 'tsee-tloo-tsiu, tirrrrrl, loo-loo', is: 'fast answer, for countersinging', rows: [
    [8700, 8300, 140, 'l', 0.7, 50], [3100, 2800, 110, 'e', 1, 35], [7400, 3900, 70, 'e', 1, 30], [3000, 6200, 60, 'e', 0.9, 30], [5600, 4000, 30, 'e', 1, 12, { n: 10 }],
    [7800, 7600, 120, 'l', 0.7, 40], [3300, 2600, 150, 'e', 1, 35], [2900, 2400, 180, 'e', 0.9, 0, { rel: 30 }]] },
  R8: { side: 0, tm: 1.12, say: 'tsee, loo, tsee, tloo, tsip, tirrl, tsee, looo', is: 'high, low, high, low', rows: [        /* "defined alternating high (up) and low (down) elements": VERIFIED. Rows DESIGN */
    [7700, 7400, 220, 'l', 0.6, 70, { att: 35 }], [2900, 2900, 160, 'a', 0.9, 60, { arch: 300 }], [8750, 8350, 130, 'l', 0.6, 50], [3300, 2800, 130, 'e', 1, 50], [6900, 7300, 100, 'l', 0.7, 40],
    [3600, 3100, 45, 'e', 0.9, 26, { n: 4 }], [7500, 7000, 110, 'l', 0.6, 40], [3000, 2500, 240, 'e', 0.9, 0, { rel: 50 }]] },
  /* whisper song, for chatting in the tree. Robin subsong is UNVERIFIED (memory). Played 6 dB above the recipe's level so that it carries on a phone. */
  R9: { side: 0, lv: 2, say: 'tswee-wirrl, tirrr-loo, tsee, twi-tyu-twi, loo', is: 'whisper song', rows: W9 },
  R9a: { side: 0, lv: 2, say: 'tswee-wirrl, tirrr-loo', is: 'whisper song, first half', rows: W9.slice(0, 4) },
  R9b: { side: 0, lv: 2, say: 'wirrl-tsee, tirr-tirr, loo', is: 'whisper song, second half', rows: W9.slice(2) },
  R10: { side: 0, call: 1, band: [4500, 12000], say: 'tic', is: 'the tic', rows: [[9500, 7000, 36, 'e', 0.9, 0, { src: 'tic' }]] },       /* 30 to 40 ms at 8 to 10 kHz: SECONDARY */
  R11: { side: 0, call: 1, band: [5000, 9600], say: 'tsi', is: 'the thin tsi', rows: [[8400, 7300, 86, 'e', 0.6, 0, { att: 8, rel: 15, b: [7500, 6500, 0.5, 'l', 8, 8] }]] },   /* VERIFIED: median 86 ms, two bands under 1 kHz apart, falling (measured on the night flight call) */
  R12: { side: 0, call: 1, band: [6500, 9000], say: 'seee', is: 'the high alarm', rows: [[7800, 7600, 750, 'l', 0.4, 0, { att: 150, rel: 250, dr: [600, 900] }]] },             /* length SECONDARY, pitch UNVERIFIED */
  /* ---- Blue Tit. All DESIGN inside the VERIFIED envelope (chess_song.md section 6). Introductory pitches UNVERIFIED. ---- */
  B1: { side: 1, say: 'tsee-tsee-tsu-hu-hu-hu-hu', is: 'the textbook song', rows: [I(7900, 7500, 130, 90), I(7900, 7500, 130, 90), [6400, 6100, 90, 'l', 0.8, 70], [5600, 4600, 70, 'e', 1, 46, { n: 6, att: 5, rel: 15, h: 1 }]] },   /* trill at 8.6 a second: VERIFIED rate */
  B2: { side: 1, say: 'tsee-tsee-hu-hu-hu-hu-hu-hu-hu', is: 'two notes and a trill of seven', rows: [I(8100, 7600, 140, 100), I(8100, 7600, 140, 110), [5300, 4500, 65, 'e', 1, 46, { n: 7, att: 5, rel: 15, h: 1, end2: 0.8 }]] },
  B3: { side: 1, say: 'tsee-tsee-tsee-sirrrrr', is: 'three notes and a fast silvery trill', rows: [I(7600, 7300, 110, 70), I(7600, 7300, 110, 70), I(7600, 7300, 110, 60), [6200, 5200, 26, 'e', [0.9, 0.6], 20, { n: 14, att: 3, rel: 8 }]] },   /* fast trill types: UNVERIFIED (memory) */
  B4: { side: 1, say: 'tswee-tswee-chu-chu-chu-chu', is: 'inverted V trill notes', rows: [I(7400, 7800, 120, 90), I(7400, 7800, 120, 100), [4800, 4700, 75, 'v', 1, 50, { n: 7, mid: 5700, up: 25, att: 5, rel: 15 }]] },
  B5: { side: 1, jit: 0.003, say: 'tsee-tsee-hu-hu-hu-hu-hu-hu-hu', is: 'an older bird in spring: lower, very even', rows: [I(7300, 7000, 140, 100), I(7300, 7000, 140, 100), [5200, 4300, 70, 'e', 1, 46, { n: 7, att: 5, rel: 15, h: 1 }]] },   /* lower with age and season, more consistent towards spring: VERIFIED */
  B6: { side: 1, jit: 0.02, gj: 0.12, say: 'tsee-tsee-hu-hu-hu', is: 'a first-winter bird: higher, shorter, a little uneven', rows: [I(8200, 7800, 110, 80), I(8200, 7700, 120, 90), [5900, 5000, 65, 'e', 0.9, 55, { n: 4, att: 5, rel: 15 }]] },
  B7: { side: 1, call: 1, band: [2000, 10000], say: 'tsee-tsee-tserrrrr', is: 'the scold', rows: [                 /* "noisy rather than tonal": VERIFIED. Pulse rate, band, lengths: UNVERIFIED (memory) */
    [8000, 7700, 80, 'l', 0.6, 50], [8000, 7700, 80, 'l', 0.6, 50], [4500, 4000, 420, 'f', [1, 0.7], 240, CH], [4500, 4000, 378, 'f', [0.9, 0.6], 0, CH]] },
  B8: { side: 1, call: 1, band: [7000, 9500], say: 'tsee, tsee, tseee', is: 'the thin alarm', rows: [[8300, 8100, 220, 'l', 0.5, 250, { att: 40, rel: 60 }], [8300, 8100, 220, 'l', 0.5, 250, { att: 40, rel: 60 }], [8300, 8000, 260, 'l', 0.5, 0, { att: 40, rel: 60 }]] },   /* "high-pitched tsee calls": VERIFIED. Numbers UNVERIFIED */
  /* contact chatter. "tee, tee, tee" SECONDARY, the rest UNVERIFIED. The pauses are longer than the recipe's so that a rendition fills half its subtitle slot. */
  B9: { side: 1, lv: 1.3, say: 'tsi-tsi-tsit, tee-tee-tee', is: 'contact chatter', rows: [[7800, 7200, 65, 'e', 0.5, 65], [7800, 7200, 65, 'e', 0.5, 65], [7000, 5600, 40, 'e', 0.6, 320, { att: 2 }], [6600, 6300, 100, 'l', 0.5, 90, { n: 3 }]] },
  /* an excited twitter: "an upward frequency sweep followed by quick frequency modulations between 8 and 12 kHz" (VERIFIED description of another call). Rows DESIGN */
  B10: { side: 1, call: 1, band: [6500, 12500], say: 'tsit-sirrrr, tsi-tsi', is: 'an excited twitter', rows: [[8000, 10500, 60, 'e', 0.6, 10], [10000, 10000, 300, 'f', 0.6, 100, { fm: [45, 1500], am: 0.4 }], [7900, 7500, 90, 'l', 0.6, 60, { n: 2 }]] }
};
/* The six classes of the duet in each voice (addendum 8.2). DESIGN: our mapping. Not a real song of either bird. */
var SYLLABLES = {
  len: [[240, 300, 260, 240, 340, 320], [170, 160, 160, 160, 300, 220]], gap: [55, 54],   /* the Blue Tit's fall, rise and gap are a little longer than the addendum's start values, so that no phrase with one slip is under 1.2 s */
  robin: {
    H: [[6250, 6150, 240, 'l', [0.5, 0.65], 0, { att: 30, rel: 30 }]],
    L: [[2980, 2820, 300, 'l', 0.95, 0, { h: 1, att: 12, rel: 30 }]],
    D: [[5500, 3000, 260, 'e', 0.9, 0, { att: 8, rel: 25 }]],
    U: [[3000, 5600, 240, 'e', 0.9, 0, { att: 8, rel: 25 }]],
    T: [[4700, 4100, 48, 'e', [1, 0.75], 23.43, { n: 5, att: 4, rel: 12 }]],                       /* 14 notes a second, 600 Hz deep */
    W: [[3400, 3400, 320, 'f', 0.85, 0, { fm: [31, 260], am: 0.3, wander: 120, b: [4900, 4900, 0.6], bfm: [39, 330], att: 10, rel: 25 }]]
  },
  tit: {
    H: [[7700, 7500, 170, 'l', 0.7, 0, { att: 12, rel: 25, b: [7000, 6850, 0.2] }]],
    L: [[4700, 4500, 160, 'l', 0.9, 0, { h: 1, att: 8, rel: 20 }]],
    D: [[7800, 5200, 160, 'e', 0.85, 0, { att: 6, rel: 18 }]],
    U: [[5000, 7600, 160, 'e', 0.85, 0, { att: 6, rel: 18 }]],
    T: [[5700, 5100, 30, 'e', 1, 20, { n: 6, att: 3, rel: 8 }]],                                   /* 20 notes a second */
    W: [[6900, 6900, 220, 'f', 0.8, 0, { fm: [18, 500], sq: 1, am: 0.2, att: 6, rel: 18 }]]        /* steps between 6.4 and 7.4 kHz */
  }
};
var LET = 'HLDUTW';
/* Variation, per side (chess_song.md 3.2 item 8, DESIGN): whole-phrase transpose, tempo, per-note pitch, length and level. The Robin is loose and the Blue Tit is exact, which is true of the two birds. */
var JIT = [{ tr: 0.04, tp: 0.03, p: 0.01, d: 0.06, l: 0.16, g: 0.08, rep: 0.006 }, { tr: 0.012, tp: 0.025, p: 0.004, d: 0.03, l: 0.1, g: 0.05, rep: 0.002 }];

/* rows -> notes with times. fix: syllable mode (lengths exact, one mark a syllable, set by the caller). */
function expand(rows, side, R, J, o) {
  var notes = [], marks = [], t = o.t || 0, tr = o.tr, tp = o.tp, lv = o.lv || 1;
  rows.forEach(function (r) {
    var q = r[6] || {}, n = q.n || 1, pj = 1 + (R() * 2 - 1) * J.p, dj = 1 + (R() * 2 - 1) * J.d, lj = 1 + (R() * 2 - 1) * J.l, t0 = t, per = (r[2] + r[5]) * tp, each = n === 1 || per >= 100;
    if (q.dr) dj = (q.dr[0] + R() * (q.dr[1] - q.dr[0])) / r[2];
    for (var j = 0; j < n; j++) {
      var k = n > 1 ? j / (n - 1) : 0, rj = 1 + (R() * 2 - 1) * J.rep, f = tr * pj * rj * (1 + o.drift * t / 2000), st = (q.step || 0) * j, back = q.alt && (j & 1);
      var d = r[2] * tp * dj, L = r[4], a0, a1;
      if (typeof L === 'number') a0 = a1 = L; else if (n > 1) a0 = a1 = L[0] + (L[1] - L[0]) * k; else { a0 = L[0]; a1 = L[1]; }
      if (q.end2 && j >= n - 2) { a0 *= q.end2; a1 *= q.end2; }
      var hi = r[0] > 6000 && r[1] > 6000 && side === 0;
      var N = { t: t, d: d, k: q.src === 'tic' ? 1 : q.src === 'churr' ? 2 : 0, f0: ((back ? r[1] : r[0]) + st) * f, f1: ((back ? r[0] : r[1]) + st) * f, cv: r[3], x: (q.arch || 0) * f, mid: (q.mid || 0) * f, up: q.up ? q.up / r[2] : 0,
        a0: a0 * lj * lv, a1: a1 * lj * lv, att: q.att || (d < 60 ? 4 : d < 120 ? 6 : d < 200 ? (hi ? 18 : 10) : (hi ? 32 : 14)), rel: q.rel || (d < 60 ? 9 : d < 120 ? 15 : 25), h: q.h ? 0.063 : 0.03,
        sk: r[3] === 'e' && d <= 130 && r[0] > r[1] * 1.3 && n === 1 ? 0.35 : 0, fr: 0, fd: 0, sq: q.sq || 0, am: q.am || 0, w: (q.wander || 0), b: null, z: (R() * 4294967296) | 0 };
      if (q.fm) { N.fr = q.fm[0] * (1 + (R() * 2 - 1) * 0.05); N.fd = q.fm[1] * f; }
      if (q.b) N.b = { f0: q.b[0] * f * (1 + (R() * 2 - 1) * J.rep), f1: q.b[1] * f, a: q.b[2], cv: q.b[3] || 'l', lead: q.b[4] || 0, trail: q.b[5] || 0, fr: q.bfm ? q.bfm[0] : 0, fd: q.bfm ? q.bfm[1] * f : 0 };
      else if (q.fm && side === 0 && !q.sq && r[0] * 1.37 < 7000) N.b = { f0: N.f0 * 1.37, f1: N.f1 * 1.37, a: 0.36, cv: r[3], lead: 6, trail: 4, fr: N.fr * 1.19, fd: N.fd * 0.8 };   /* the Robin's warble: a second voice at an unrelated ratio, as the two halves of a syrinx can give (SECONDARY for songbirds in general) */
      /* A real robin's high whistle is not ruler straight. Each long high note gets a small uneven waver (80 to 200 Hz, at 15 to 40 a second) and a bowed line,
         different every note. Taken from the note's own seed, so no other draw moves. DESIGN: the sizes are ours, chosen by eye on the spectrogram, not measured. */
      if (o.wob && hi && !q.fm && N.k === 0 && d >= 110) { var zz = N.z >>> 0; N.q = [15 + 25 * ((zz & 1023) / 1023), (80 + 120 * (((zz >>> 10) & 1023) / 1023)) * f, (((zz >>> 20) & 1) ? 1 : -1) * (70 + 130 * (((zz >>> 21) & 511) / 511)) * f]; }
      if (N.k === 2) N.fr = 34 * (1 + (R() * 2 - 1) * 0.08);                                        /* churr pulses a second: UNVERIFIED (memory), 28 to 40 */
      notes.push(N);
      if (each && !o.fix) marks.push({ t: t, d: d, c: -1 });
      t += d + (j < n - 1 || r[5] ? r[5] * tp * (1 + (R() * 2 - 1) * (n > 1 ? J.rep * 2 : J.g)) : 0);
    }
    if (!each && !o.fix) marks.push({ t: t0, d: notes[notes.length - 1].t + notes[notes.length - 1].d - t0, c: -1 });
  });
  var last = notes[notes.length - 1];
  return { notes: notes, marks: marks, end: last.t + last.d, t: t };
}
function phrase(id, seed) {
  var P = PHRASES[id]; if (!P) return null;
  seed = seed | 0; var R = rng(seed ^ hash(id)), J0 = JIT[P.side], J = J0;
  if (P.jit || P.gj) { J = {}; for (var k in J0) J[k] = J0[k]; if (P.jit) { J.p = P.jit; J.rep = P.jit; } if (P.gj) J.g = P.gj; }
  var e = expand(P.rows, P.side, R, J, { tr: 1 + (R() * 2 - 1) * J.tr, tp: (1 + (R() * 2 - 1) * J.tp) * (P.tm || 1), drift: (R() * 2 - 1) * 0.01, lv: P.lv, wob: P.side === 0 });
  return { side: P.side, id: id, seed: seed, dur: e.end, marks: e.marks, notes: e.notes };
}
function fromClasses(side, classes, seed) {
  side = side ? 1 : 0; seed = seed | 0;
  var id = 'D' + side + ':' + classes.join(''), R = rng(seed ^ hash(id)), J0 = JIT[side], J = { tr: 0.015, tp: 0, p: J0.p * 0.6, d: 0, l: 0.1, g: 0, rep: J0.rep }, S = SYLLABLES[side ? 'tit' : 'robin'], len = SYLLABLES.len[side];
  var tr = 1 + (R() * 2 - 1) * J.tr, t = 0, notes = [], marks = [];
  for (var i = 0; i < classes.length; i++) {
    var c = classes[i], e = expand(S[LET[c]], side, R, J, { t: t, tr: tr, tp: 1, drift: 0, fix: 1 });
    Array.prototype.push.apply(notes, e.notes); marks.push({ t: t, d: len[c], c: c });
    t += len[c]; if (i < classes.length - 1) t += SYLLABLES.gap[side] * (1 + (R() * 2 - 1) * 0.1);
  }
  return { side: side, id: id, seed: seed, dur: t, marks: marks, notes: notes };
}

/* ---- the voice ---- */
function biquad(x, type, f, q, rate) {             /* in place; RBJ forms */
  var w = TAU * f / rate, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, b0, b1, b2;
  if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; } else if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
  b0 /= a0; b1 /= a0; b2 /= a0; var a1 = -2 * c / a0, a2 = (1 - al) / a0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (var i = 0; i < x.length; i++) { var v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  return x;
}
/* One sine voice with a frequency contour, FM, coupled AM, weak harmonics and a little breath. v: the note or its second voice. */
function tone(out, i0, n, rate, N, v, lvl, R) {
  var f0 = v.f0, f1 = v.f1, cv = v.cv, dt = 1 / rate, T = n * dt, att = N.att / 1000, rel = N.rel / 1000, main = v === N;
  var fr = v.fr, fd = v.fd, am = fd ? N.am : 0, w = main ? N.w : 0, p1 = R() * TAU, p2 = R() * TAU, p3 = R() * TAU, p4 = R() * TAU, ph = R() * TAU, bp = R() * TAU, bc = 0.75 * Math.cos(bp), bs = 0.75 * Math.sin(bp);
  var x = (R() * 4294967295) | 1, lp = 0, lq = 0, kb = 1 - Math.exp(-TAU * 300 / rate), up = N.up, mid = main && cv === 'v' ? N.mid : 0, h = N.h, sk = N.sk, sq = N.sq, a0 = N.a0 * lvl, da = (N.a1 - N.a0) * lvl, arch = main ? N.x : 0;
  var nu = Math.max(1, Math.round(up * n)), g = cv === 'e' ? Math.pow(f1 / f0, 1 / n) : mid ? Math.pow(mid / f0, 1 / nu) : 1, g2 = mid ? Math.pow(f1 / mid, 1 / Math.max(1, n - nu)) : 1, fc = f0, slow = 1, wn = 0, k = TAU * dt;
  if (att + rel > T) { att = T * 0.35; rel = T * 0.5; }
  var qv = main && N.q ? N.q : null; function ee(x) { return x < 0.15 ? x / 0.15 : 1; }   /* the waver grows in over the first of the note */
  var ia = att * rate, ir = n - rel * rate, ka = PI / ia, kr = PI / (rel * rate), tf = TAU * fr * dt, th = p1;
  for (var i = 0; i < n; i++) {
    var u = i / n, f, e = a0 + da * u;
    if (cv === 'e' || mid) { f = fc; fc *= mid && i >= nu ? g2 : g; } else f = f0 + (f1 - f0) * u + (arch ? arch * Math.sin(PI * u) : 0);
    if ((i & 15) === 0) { var ts = i * dt; slow = 1 + 0.0015 * Math.sin(TAU * 13 * ts + p4); if (w) wn = w * (0.6 * Math.sin(TAU * 3.1 * ts + p2) + 0.4 * Math.sin(TAU * 5.3 * ts + p3));
      if (qv) wn = qv[1] * ee(u) * (0.62 * Math.sin(TAU * qv[0] * ts + p2) + 0.38 * Math.sin(TAU * qv[0] * 1.63 * ts + p3)) + qv[2] * Math.sin(PI * u); }   /* a slight unsteadiness, and the slow wander of the whisper song */
    if (fd) { var m = Math.sin(th); e *= 1 - am * (0.5 + 0.5 * Math.cos(th)); th += tf; if (sq) { m *= 3; m = m / Math.sqrt(1 + m * m) * 1.054; } f += fd * m; }   /* AM a quarter turn from the FM: the note dims as it leaves the tract's tuning (DESIGN, after the tracking filter, SECONDARY) */
    f = (f + wn) * slow;
    ph += k * f;
    if (i < ia) e *= 0.5 - 0.5 * Math.cos(ka * i);
    if (i > ir) e *= 0.5 - 0.5 * Math.cos(kr * (n - i));
    if (sk) e *= 1 - sk * u;
    var sn = Math.sin(ph), cs = Math.cos(ph), s = sn;
    if (f < 5200) { s += h * (f > 4500 ? (5200 - f) / 700 : 1) * 2 * sn * cs; if (f < 3600) s += 0.016 * (f > 3100 ? (3600 - f) / 500 : 1) * sn * (3 - 4 * sn * sn); }   /* overtones stay weak: the tract "suppresses overtones" (SECONDARY) */
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5; lp += kb * ((x | 0) / 2147483648 - lp); lq += kb * (lp - lq);
    s += lq * (bc * sn + bs * cs);                                                                   /* breath: narrow noise riding on the tone, about 30 dB down */
    out[i0 + i] += e * s;
  }
}
function noise(n, R) { var a = new Float32Array(n), x = (R() * 4294967295) | 1; for (var i = 0; i < n; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; a[i] = (x | 0) / 2147483648; } return a; }
function render(plan, rate) {
  rate = rate || RATE;
  var n = Math.ceil((plan.dur + 45) * rate / 1000), out = new Float32Array(n), i, j;
  for (j = 0; j < plan.notes.length; j++) {
    var N = plan.notes[j], R = rng(N.z ^ plan.seed), i0 = Math.round(N.t * rate / 1000), nn = Math.round(N.d * rate / 1000), a, e, ts;
    if (N.k === 1) {                                 /* tic: a click of noise near 8.5 kHz with a falling chirp inside it; nearly all its energy in the first 8 ms */
      a = biquad(biquad(biquad(noise(nn, R), 'bp', 8500, 1.5, rate), 'hp', 3200, 0.7, rate), 'hp', 3200, 0.7, rate);
      var ph = 0; for (i = 0; i < nn; i++) { ts = i / rate; e = N.a0 * Math.min(1, ts / 0.0006) * Math.exp(-ts / 0.006) * Math.min(1, (nn - i) / 32); ph += TAU * N.f0 * Math.pow(N.f1 / N.f0, i / nn) / rate; out[i0 + i] += e * (2.6 * a[i] + 0.6 * Math.sin(ph)); }
    } else if (N.k === 2) {                          /* churr: pulses of band noise with a weak tone near 4 kHz. No pitch contour. */
      a = biquad(biquad(biquad(biquad(noise(nn, R), 'bp', N.f0, 0.8, rate), 'hp', 2300, 0.8, rate), 'hp', 2300, 0.8, rate), 'lp', 8000, 0.8, rate);
      var per = rate / N.fr, on = per * 0.35, ed = rate * 0.0015, p2 = 0;
      for (i = 0; i < nn; i++) { var q = i % per, g = q < ed ? q / ed : q < on ? 1 : q < on + ed ? 1 - (q - on) / ed : 0; g *= g * (3 - 2 * g); e = (N.a0 + (N.a1 - N.a0) * i / nn) * g * Math.min(1, (nn - i) / 64); p2 += TAU * N.f1 / rate; out[i0 + i] += e * (2.2 * a[i] + 0.2 * Math.sin(p2)); }
    } else {
      tone(out, i0, nn, rate, N, N, 1, R);
      if (N.b) { var l = Math.round(N.b.lead * rate / 1000), tr = Math.round(N.b.trail * rate / 1000); tone(out, i0 + l, nn - l - tr, rate, N, N.b, N.b.a, R); }
    }
  }
  biquad(out, 'hp', 1500, 0.707, rate); if (rate > 26000) biquad(out, 'lp', 11000, 0.707, rate);   /* the gentle band-pass */
  var pk = 0, k = 0.36; for (i = 0; i < n; i++) { var v = Math.abs(out[i]); if (v > pk) pk = v; }
  if (pk * k > 0.5) k = 0.5 / pk;
  var fa = Math.round(rate * 0.006); for (i = 0; i < n; i++) out[i] *= k * (i > n - fa ? (n - 1 - i) / fa : 1);
  return out;
}

/* ---- analysis, for the tests: the same samples the visitor hears ---- */
var FT = {};
function fft(re, im) {
  var n = re.length, T = FT[n], i, j, k;
  if (!T) { T = FT[n] = { c: new Float64Array(n / 2), s: new Float64Array(n / 2), r: new Uint32Array(n) }; for (i = 0; i < n / 2; i++) { T.c[i] = Math.cos(TAU * i / n); T.s[i] = -Math.sin(TAU * i / n); } var b = Math.round(Math.log(n) / Math.LN2); for (i = 0; i < n; i++) { var x = 0; for (j = 0; j < b; j++) x |= ((i >> j) & 1) << (b - 1 - j); T.r[i] = x; } }
  for (i = 0; i < n; i++) { j = T.r[i]; if (j > i) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (var sz = 2; sz <= n; sz <<= 1) { var hf = sz >> 1, st = n / sz; for (i = 0; i < n; i += sz) for (j = i, k = 0; j < i + hf; j++, k += st) { var c = T.c[k], s = T.s[k], xr = re[j + hf] * c - im[j + hf] * s, xi = re[j + hf] * s + im[j + hf] * c; re[j + hf] = re[j] - xr; im[j + hf] = im[j] - xi; re[j] += xr; im[j] += xi; } }
}
/* o: { n: FFT size (256), frames: true to get the spectrogram columns back } */
function analyse(buf, rate, o) {
  rate = rate || RATE; o = o || {};
  var N = o.n || 256, hop = N >> 2, len = buf.length, i, k, pk = 0, sq = 0, win = new Float64Array(N), re = new Float64Array(N), im = new Float64Array(N), half = N >> 1, bin = rate / N;
  for (i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(TAU * i / N);
  for (i = 0; i < len; i++) { var v = Math.abs(buf[i]); if (v > pk) pk = v; sq += buf[i] * buf[i]; }
  var spec = new Float64Array(half), fr = [], emax = 0, cols = o.frames ? [] : null;
  for (var p = 0; p + N <= len; p += hop) {
    for (i = 0; i < N; i++) { re[i] = buf[p + i] * win[i]; im[i] = 0; }
    fft(re, im);
    var e = 0, bm = 0, bk = 0, P = cols ? new Float32Array(half) : null;
    for (k = 1; k < half; k++) { var pw = re[k] * re[k] + im[k] * im[k]; spec[k] += pw; e += pw; if (P) P[k] = pw; if (pw > bm) { bm = pw; bk = k; } }
    var hz = bk * bin;
    if (bk > 1 && bk < half - 1) { var a = Math.log(re[bk - 1] * re[bk - 1] + im[bk - 1] * im[bk - 1] + 1e-30), b = Math.log(bm + 1e-30), c = Math.log(re[bk + 1] * re[bk + 1] + im[bk + 1] * im[bk + 1] + 1e-30), dn = a - 2 * b + c; if (dn < 0) hz = (bk + 0.5 * (a - c) / dn) * bin; }
    if (e > emax) emax = e; fr.push({ t: (p + N / 2) / rate * 1000, e: e, hz: hz }); if (cols) cols.push(P);
  }
  var tot = 0, cen = 0; for (k = 1; k < half; k++) { tot += spec[k]; cen += spec[k] * k * bin; }
  var acc = 0, lo = 0, hi = 0; for (k = 1; k < half; k++) { acc += spec[k]; if (!lo && acc >= 0.05 * tot) lo = k * bin; if (!hi && acc >= 0.95 * tot) { hi = k * bin; break; } }
  var track = []; fr.forEach(function (f) { if (f.e > 0.06 * emax) track.push({ t: f.t, hz: f.hz }); });
  /* onsets: 3 ms power envelope every 1 ms, with hysteresis */
  var st = Math.round(rate / 1000), wn = 3 * st, env = [], em = 0;
  for (p = 0; p + wn <= len; p += st) { var s = 0; for (i = 0; i < wn; i++) s += buf[p + i] * buf[p + i]; s = Math.sqrt(s / wn); env.push(s); if (s > em) em = s; }
  var onsets = [], up = false; for (i = 0; i < env.length; i++) { if (!up && env[i] > 0.3 * em) { up = true; onsets.push(i * st / rate * 1000); } else if (up && env[i] < 0.1 * em) up = false; }
  /* slope of the pitch track (least squares), and how fast it wobbles about that line */
  var slope = 0, mod = 0, dev = 0, n = track.length;
  if (n > 2) { var mt = 0, mh = 0; track.forEach(function (q) { mt += q.t; mh += q.hz; }); mt /= n; mh /= n; var sxy = 0, sxx = 0; track.forEach(function (q) { sxy += (q.t - mt) * (q.hz - mh); sxx += (q.t - mt) * (q.t - mt); }); slope = sxx ? sxy / sxx * 1000 : 0;
    var zc = 0, prev = 0; track.forEach(function (q) { var r = q.hz - mh - slope / 1000 * (q.t - mt); dev += r * r; if (prev && r * prev < 0) zc++; if (r) prev = r; }); dev = Math.sqrt(dev / n); mod = zc / 2 / ((track[n - 1].t - track[0].t) / 1000 || 1); }
  return { dur: len / rate * 1000, peak: pk, rms: Math.sqrt(sq / (len || 1)), centroidHz: tot ? cen / tot : 0, lowHz: lo, highHz: hi, onsets: onsets, pitchTrack: track,
    slope: slope, modHz: mod, devHz: dev, spec: spec, binHz: bin, hopMs: hop / rate * 1000, frames: cols };
}
/* share of the energy between two frequencies, from analyse().spec */
function band(A, lo, hi) { var t = 0, s = 0; for (var k = 1; k < A.spec.length; k++) { t += A.spec[k]; var f = k * A.binHz; if (f >= lo && f < hi) s += A.spec[k]; } return t ? s / t : 0; }

var BBSong = { RATE: RATE, PHRASES: PHRASES, SYLLABLES: SYLLABLES, LETTERS: LET, phrase: phrase, fromClasses: fromClasses, render: render,
  say: function (id) { return PHRASES[id] ? PHRASES[id].say : ''; }, analyse: analyse, band: band, rng: rng };
if (typeof module !== 'undefined' && module.exports) module.exports = BBSong;
if (typeof window !== 'undefined') window.BBSong = BBSong;
})();
