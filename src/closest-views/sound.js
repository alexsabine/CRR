/* ---------- the sound: the Sun's measured tones, built on the device. No audio file, no library. ---------- */
/* Broomhall et al. 2009, MNRAS 396, L100, arXiv:0903.5219, Table 1: raw best-fitting frequencies, BiSON, 8640 days. microhertz. Index = n - first n. */
var SUNMODES = {
  0: { n0: 8, f: [1263.162, 1407.481, 1548.336, 1686.601, 1822.203, 1957.431, 2093.535, 2228.774, 2362.823, 2496.226, 2629.724, 2764.211, 2899.101, 3033.845, 3168.726, 3303.652, 3439.152, 3575.083, 3710.938, 3847.250, 3984.507] },
  1: { n0: 8, f: [1329.629, 1472.836, 1612.723, 1749.285, 1885.091, 2020.810, 2156.812, 2292.032, 2425.650, 2559.235, 2693.437, 2828.258, 2963.447, 3098.287, 3233.321, 3368.689, 3504.397, 3640.791, 3777.436, 3913.995] },
  2: { n0: 8, f: [1394.680, 1535.861, 1674.540, 1810.314, 1945.816, 2082.131, 2217.698, 2352.280, 2485.948, 2619.761, 2754.551, 2889.708, 3024.839, 3159.997, 3295.275, 3431.006, 3567.248, 3703.388, 3840.118, 3977.388] },
  3: { n0: 9, f: [1591.575, 1729.092, 1865.307, 2001.265, 2137.821, 2273.563, 2407.707, 2541.754, 2676.252, 2811.440, 2947.075, 3082.439, 3217.881, 3353.580, 3489.699, 3626.408, 3762.917, 3900.029] }
};
/* NUMAX and DNU: Huber et al. 2011. SIGMA: Karoff et al. 2013 (brightness data). LIFE_DAYS and VIS: Kjeldsen et al. 2008. EPS: fitted here to the table. */
var SUNSOUND = { NUMAX: 3090, SIGMA: 316, DNU: 135.1, EPS: 1.454, LIFE_DAYS: 2.88, VIS: [1, 1.37, 1.08, 0.58] };

var SunSound = (function () {
  'use strict';
  var AC = window.AudioContext || window.webkitAudioContext || null, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext || null;
  var Q = SUNSOUND, TIERN = [12, 28, 48], POLY = [4, 8, 12], TIERNAME = ['Lite', 'Standard', 'Full'];
  /* RBUS: the aimed-for strength of a set of tones before the limiter. TRIM and GUESSGAIN were set by measurement (offline renders in Chromium),
     so that Measured, Standard, volume 100 comes out at 0.070 and the guess at 0.050. GUESSF0 and GUESSLOW place the lowest shelf of the guess, also by measurement, so that from 63 Hz up each octave has a quarter of the power of the one below. The guess starts at 40 Hz: lower than that, small speakers and ears give nothing back.
     WET and STEADY are two of the four declared changes. */
  var RBUS = .07, TRIM = .689, GUESSGAIN = 2.929, WET = .35, STEADY = .35, GUESSF0 = 45, GUESSLOW = 9, SEED0 = 20261213, SDEF = 100000, SMIN = 20000, SMAX = 300000;
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }

  /* ----- the table and the rules ----- */
  function nu(l, n) { var T = SUNMODES[l]; if (!T) return NaN; var i = n - T.n0; return i >= 0 && i < T.f.length && i === Math.floor(i) ? T.f[i] : NaN; }   // microhertz; the only way to a pitch
  function rule(l, n) { return Q.DNU * (n + l / 2 + Q.EPS); }
  function weight(l, n) { var x = nu(l, n) - Q.NUMAX; return Q.VIS[l] * Math.exp(-x * x / (4 * Q.SIGMA * Q.SIGMA)); }
  var ALL = [], ORDER, POWER = 0;
  (function () { for (var l = 0; l < 4; l++) SUNMODES[l].f.forEach(function (f, i) { var n = SUNMODES[l].n0 + i, w = weight(l, n); ALL.push({ l: l, n: n, nu: f, w: w }); POWER += w * w; }); ORDER = ALL.slice().sort(function (a, b) { return b.w - a.w; }); })();
  function share(k) { var s = 0; for (var i = 0; i < k; i++) s += ORDER[i].w * ORDER[i].w; return s / POWER; }
  /* the Harmonised voices: every row is a measured tone. lev and pan are ours. */
  var HARM = [
    { role: 'Root', l: 1, n: 16, lev: 1, pan: -.15 }, { role: 'Third', l: 0, n: 21, lev: 1, pan: .15 }, { role: 'Fifth', l: 1, n: 25, lev: 1, pan: 0 }, { role: 'Low tone', l: 0, n: 12, lev: .8, pan: 0 },
    { role: 'Neighbour of the root', l: 3, n: 15, lev: .4, pan: .6 }, { role: 'Neighbour of the third', l: 2, n: 20, lev: .4, pan: -.6 }, { role: 'Neighbour of the fifth', l: 3, n: 24, lev: .4, pan: .4 }, { role: 'Neighbour of the low tone', l: 2, n: 11, lev: .32, pan: -.4 }
  ];
  function tones(mode, tier, count) {
    if (mode === 'harm') return HARM.map(function (h) { return { l: h.l, n: h.n, w: h.lev, pan: h.pan, role: h.role }; });
    if (mode !== 'measured') return [];
    var pick = count === 'one' ? [[1, 20]] : count === 'three' ? [[0, 21], [1, 20], [2, 20]] : null;
    if (pick) return pick.map(function (p) { return { l: p[0], n: p[1], w: weight(p[0], p[1]), pan: null }; });
    return ORDER.slice(0, TIERN[clamp(tier | 0, 0, 2)]).map(function (m) { return { l: m.l, n: m.n, w: m.w, pan: null }; });
  }
  function gauss(rnd) { var spare = null; return function () { if (spare !== null) { var s = spare; spare = null; return s; } var u = 0, v = rnd(); while (u < 1e-12) u = rnd(); var r = Math.sqrt(-2 * Math.log(u)); spare = r * Math.sin(2 * Math.PI * v); return r * Math.cos(2 * Math.PI * v); }; }
  function seedFor(seed, l, n) { return (seed ^ Math.imul(l * 131 + n + 1, 0x9E3779B1)) | 0; }
  /* the random kicks, with no sound: used by the graph and by the tests. One step of a complex random walk that forgets its past after tau. */
  function walker(seed, tau, dt) { var g = gauss(mulberry(seed)), rho = Math.exp(-dt / tau), s = Math.sqrt((1 - rho * rho) / 2), z = { r: g() / Math.SQRT2, i: g() / Math.SQRT2 }; z.step = function () { z.r = rho * z.r + s * g(); z.i = rho * z.i + s * g(); return z; }; return z; }

  /* ----- one graph, the same for the live context and for an offline render ----- */
  function Graph(ctx, o) {
    var G = this, has = function (k) { return typeof ctx[k] === 'function'; };
    G.ctx = ctx; G.S = o.S; G.seed = o.seed | 0; G.tier = clamp(o.tier | 0, 0, 2); G.live = []; G.sets = {}; G.mode = null; G.dry = !!o.dry; G.count = o.count || 'all'; G.guessOn = false; G.offline = !!o.offline;
    var cosW = ctx.createPeriodicWave(new Float32Array([0, 1]), new Float32Array([0, 0])), sinW = ctx.createPeriodicWave(new Float32Array([0, 0]), new Float32Array([0, 1]));
    function gain(v) { var g = ctx.createGain(); g.gain.value = v; return g; }
    G.sum = gain(1); G.trim = gain(TRIM); G.vol = gain(0);
    /* the limiter is the last thing that shapes the sound. After it come two plain gains at or below one: the trim and the volume. */
    if (has('createDynamicsCompressor')) { var lim = ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .003; lim.release.value = .25; G.sum.connect(lim); lim.connect(G.trim); G.lim = lim; } else G.sum.connect(G.trim);
    G.trim.connect(G.vol); G.vol.connect(ctx.destination);
    G.an = null; G.meter = null;
    if (!G.offline && has('createAnalyser')) { G.meter = ctx.createAnalyser(); G.meter.fftSize = 1024; G.vol.connect(G.meter); G.an = ctx.createAnalyser(); G.an.smoothingTimeConstant = .6; G.vol.connect(G.an); }
    function sizeAn() { if (G.an) try { G.an.fftSize = G.tier === 2 ? 32768 : G.tier === 1 ? 16384 : 2048; } catch (e) { } }
    sizeAn();
    /* faders: one for each thing that can be heard. Nothing but plain gains lies between them and the limiter. */
    G.F = { measured: gain(0), harm: gain(0), guess: gain(0) }; G.wet = gain(0); G.conv = null;
    G.F.measured.connect(G.sum); G.F.harm.connect(G.sum); G.F.guess.connect(G.sum); G.wet.connect(G.sum);
    function hold(p, t) { if (p.cancelAndHoldAtTime) { try { p.cancelAndHoldAtTime(t); return; } catch (e) { } } var v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); }
    function fade(node, to, t, tc) { hold(node.gain, ctx.currentTime); node.gain.setTargetAtTime(to, t, tc); }
    function timing() { var tau = Q.LIFE_DAYS * 86400 / G.S, dt = clamp(tau / 8, .1, .5), rho = Math.exp(-dt / tau); return { tau: tau, dt: dt, rho: rho, s: Math.sqrt((1 - rho * rho) / 2) }; }
    G.tm = timing();

    /* the room: a made-up echo, built from seeded noise. Harmonised only. */
    G.room = function () {
      if (!has('createConvolver')) return; if (G.conv) { try { G.F.harm.disconnect(G.conv); G.conv.disconnect(); } catch (e) { } }
      var lite = G.tier === 0, RT = lite ? 1.2 : 2.2, sr = ctx.sampleRate, len = Math.round((lite ? 1.3 : 2.4) * sr), chs = lite ? 1 : 2, buf = ctx.createBuffer(chs, len, sr);
      for (var c = 0; c < chs; c++) { var d = buf.getChannelData(c), rnd = mulberry((G.seed ^ 0x5bd1e995) + c * 7919), lp = 0, e = 0, i, t, v; for (i = 0; i < len; i++) { t = i / sr; lp += ((rnd() * 2 - 1) - lp) * (1 - Math.min(.9, .08 + .35 * t)); v = lp * Math.exp(-6.9 * t / RT) * Math.min(1, t / .004); d[i] = v; e += v * v; } e = 1 / Math.sqrt(e || 1); for (i = 0; i < len; i++) d[i] *= e; }
      G.conv = ctx.createConvolver(); G.conv.normalize = false; G.conv.buffer = buf; G.F.harm.connect(G.conv); G.conv.connect(G.wet);
    };

    /* every solar oscillator is made here, from (l, n). No function in this file takes a pitch in hertz. */
    function voice(l, n, pan) {
      var f = nu(l, n) * 1e-6 * G.S; if (!(f > 0)) return null;
      var oc = ctx.createOscillator(), os = ctx.createOscillator(), gc = gain(0), gs = gain(0), pair = gain(1), pn = null;
      oc.setPeriodicWave(cosW); os.setPeriodicWave(sinW); oc.frequency.value = f; os.frequency.value = f;
      if (pan !== null && has('createStereoPanner')) { pn = ctx.createStereoPanner(); pn.pan.value = pan; pair.connect(pn); }
      oc.connect(gc); os.connect(gs); gc.connect(pair); gs.connect(pair);
      var v = { kind: 'solar', l: l, n: n, oct: 0, oc: oc, os: os, gc: gc, gs: gs, pair: pair, pn: pn, out: pn || pair, acc: null }; G.live.push(v); return v;
    }
    /* voices are added up two at a time, in a fixed order. A browser may add many inputs to one node in any order,
       and then two renders from the same seed could differ in the last digit. */
    function link(nodes, out) { var prev = null, made = []; nodes.forEach(function (nd) { if (!prev) { prev = nd; return; } var a = gain(1); prev.connect(a); nd.connect(a); made.push(a); prev = a; }); if (prev) prev.connect(out); return made; }
    function drop(v, at) { var i = G.live.indexOf(v); if (i >= 0) G.live.splice(i, 1); try { v.oc.stop(at || 0); if (v.os) v.os.stop(at || 0); } catch (e) { } if (!at) { try { v.oc.disconnect(); if (v.os) v.os.disconnect(); if (v.gc) v.gc.disconnect(); if (v.gs) v.gs.disconnect(); if (v.pn) v.pn.disconnect(); if (v.g) v.g.disconnect(); if (v.pair) v.pair.disconnect(); } catch (e2) { } } }
    /* a panned voice is shared between two speakers and each gets 0.71 of it, so Harmonised is made up by the same factor to sit level with Measured */
    function build(name, t0) {
      var items = tones(name, G.tier, G.count), d = typeof o.d === 'number' ? clamp(o.d, 0, 1) : name === 'harm' ? STEADY : 1, sw = 0;
      items.forEach(function (it) { sw += it.w * it.w; });
      var k = RBUS * Math.SQRT2 / Math.sqrt(sw || 1) / Math.sqrt((1 - d) * (1 - d) + d * d) * (name === 'harm' && has('createStereoPanner') ? Math.SQRT2 : 1), set = { name: name, d: d, voices: [], relT: 0 };
      items.forEach(function (it) {
        var v = voice(it.l, it.n, name === 'harm' ? (G.dry ? 0 : it.pan) : null); if (!v) return;
        v.c = k * it.w; v.pan0 = it.pan; v.z = walker(seedFor(G.seed, it.l, it.n), 1, 1);          // tau and dt are set at each step, below
        v.lastC = v.c * ((1 - d) + d * v.z.r); v.lastS = v.c * d * v.z.i; v.g0 = gauss(mulberry(seedFor(G.seed ^ 0x2545F491, it.l, it.n)));
        v.gc.gain.value = v.lastC; v.gs.gain.value = v.lastS; set.voices.push(v);
      });
      set.adds = link(set.voices.map(function (v) { return v.out; }), G.F[name]);
      /* the nodes are all made before the starting time is chosen, so a slow device cannot start a pair of oscillators at two different moments */
      var ts = Math.max(t0, ctx.currentTime + .03); set.voices.forEach(function (v) { v.oc.start(ts); v.os.start(ts); v.gc.gain.setValueAtTime(v.lastC, ts); v.gs.gain.setValueAtTime(v.lastS, ts); v.tNext = ts; });
      G.sets[name] = set; return set;
    }
    function kill(name, at) { var set = G.sets[name]; if (!set) return; clearTimeout(set.relT); set.voices.forEach(function (v) { drop(v, at); }); if (!at) { set.adds.forEach(function (a) { try { a.disconnect(); } catch (e) { } }); delete G.sets[name]; } else set.ends = at; }
    /* the random kicks: schedule each tone's strength a little way ahead */
    G.pump = function (horizon) {
      var now = ctx.currentTime, tm = G.tm, name, set, i, v, d;
      for (name in G.sets) {
        set = G.sets[name]; d = set.d;
        for (i = 0; i < set.voices.length; i++) {
          v = set.voices[i];
          if (!G.offline && v.tNext < now + .02) {            // the timer was late: carry on from here without a click
            hold(v.gc.gain, now); hold(v.gs.gain, now); v.gc.gain.linearRampToValueAtTime(v.lastC, now + .05); v.gs.gain.linearRampToValueAtTime(v.lastS, now + .05); v.tNext = now + .05;
          }
          while (v.tNext < now + horizon && !(set.ends && v.tNext > set.ends)) {
            v.z.r = tm.rho * v.z.r + tm.s * v.g0(); v.z.i = tm.rho * v.z.i + tm.s * v.g0();
            v.lastC = v.c * ((1 - d) + d * v.z.r); v.lastS = v.c * d * v.z.i;
            v.gc.gain.linearRampToValueAtTime(v.lastC, v.tNext + tm.dt); v.gs.gain.linearRampToValueAtTime(v.lastS, v.tNext + tm.dt); v.tNext += tm.dt;
          }
        }
      }
    };
    G.setS = function (S) { G.S = S; G.tm = timing(); var now = ctx.currentTime; G.live.forEach(function (v) { var f = nu(v.l, v.n) * 1e-6 * S * Math.pow(2, v.oct); v.oc.frequency.setTargetAtTime(f, now, .05); if (v.os) v.os.frequency.setTargetAtTime(f, now, .05); }); };
    G.setVol = function (v100, tc) { var g = Math.pow(clamp(v100, 0, 100) / 100, 2); if (G.offline) G.vol.gain.value = g; else { hold(G.vol.gain, ctx.currentTime); G.vol.gain.setTargetAtTime(g, ctx.currentTime, tc || .05); } };
    G.setDry = function (dry) { G.dry = !!dry; var now = ctx.currentTime; if (G.mode === 'harm') { hold(G.wet.gain, now); G.wet.gain.setTargetAtTime(G.dry ? 0 : WET, now, .08); } var set = G.sets.harm; if (set) set.voices.forEach(function (v) { if (v.pn) v.pn.pan.setTargetAtTime(G.dry ? 0 : v.pan0, now, .08); }); };
    var zeroT = 0;
    function zero(at) { [G.F.measured, G.F.harm, G.F.guess, G.wet].forEach(function (g) { if (at) g.gain.setValueAtTime(0, at); else { g.gain.cancelScheduledValues(0); g.gain.value = 0; } }); }
    G.setMode = function (mode) {
      var now = ctx.currentTime; G.mode = mode; clearTimeout(zeroT);
      ['measured', 'harm'].forEach(function (k) {
        var set = G.sets[k];
        if (k === mode) {
          if (set) { clearTimeout(set.relT); set.relT = 0; } else { if (k === 'harm' && !G.conv) G.room(); build(k, now + .05); }
          if (k === 'harm') { G.wet.gain.cancelScheduledValues(0); G.wet.gain.value = G.dry ? 0 : WET; }
          fade(G.F[k], 1, now + .15, .35);
        } else if (set) {
          fade(G.F[k], 0, now, .12);                          // a tone not heard for two seconds is stopped and let go
          if (G.offline) kill(k, now + 2); else if (!set.relT) set.relT = setTimeout(function () { kill(k); }, 2000);
        }
      });
      if (mode !== 'surface') G.setGuess(false);
      /* in space the faders are put to exactly nought, so every sample sent out is exactly nought */
      if (mode === 'space') { if (G.offline) zero(now + 1); else zeroT = setTimeout(function () { if (G.mode === 'space') zero(0); }, 1000); }
    };
    /* change how many tones, or which version, while playing: a short dip, then the new set */
    var rbT = 0;
    G.rebuild = function () {
      var m = G.mode; if (m !== 'measured' && m !== 'harm') { ['measured', 'harm'].forEach(function (k) { kill(k); }); return; }
      fade(G.F[m], 0, ctx.currentTime, .04); clearTimeout(rbT);
      rbT = setTimeout(function () { kill(m); if (G.mode !== m) return; if (m === 'harm') G.room(); build(m, ctx.currentTime + .05); fade(G.F[m], 1, ctx.currentTime + .08, .25); G.pump(.6); }, 220);
    };
    /* a change of version: Measured gets its new set of tones. Harmonised has the same eight in every version, so only its echo is swapped,
       with the echo faded down first. The guess is left alone: it keeps its row of filters until it is next started. */
    var roomT = 0;
    G.setTier = function (t) {
      t = clamp(t | 0, 0, 2); if (t === G.tier) return; var wasLite = G.tier === 0; G.tier = t; sizeAn();
      if (G.mode === 'measured') G.rebuild(); else if (G.sets.measured) kill('measured');
      if (G.conv && wasLite !== (t === 0)) { var now = ctx.currentTime; hold(G.wet.gain, now); G.wet.gain.setTargetAtTime(0, now, .05); clearTimeout(roomT); roomT = setTimeout(function () { G.room(); if (G.mode === 'harm') G.wet.gain.setTargetAtTime(G.dry ? 0 : WET, ctx.currentTime, .08); }, 400); }
    };
    G.setCount = function (c) { if (c === G.count) return; G.count = c; if (G.sets.measured) { if (G.mode === 'measured') G.rebuild(); else kill('measured'); } };

    /* the guess at the surface: seeded noise with no pitch, each octave a quarter of the power of the one below */
    var gz = null;
    G.setGuess = function (on) {
      on = !!on && G.mode === 'surface'; if (on === G.guessOn) return; G.guessOn = on; var now = ctx.currentTime;
      if (on) {
        if (gz) { clearTimeout(gz.relT); gz.relT = 0; }
        else {
          var sr = ctx.sampleRate, len = Math.round(6 * sr), buf = ctx.createBuffer(2, len, sr), c, i;
          for (c = 0; c < 2; c++) { var d = buf.getChannelData(c), rnd = mulberry((G.seed ^ 0x1B873593) + c * 104729); for (i = 0; i < len; i++) d[i] = rnd() * 2 - 1; }
          /* white noise is tilted by a row of low-shelf filters, one for each octave, each lifting everything below it by 9 on the usual
             logarithmic scale. Noise through that row has a quarter of the power in each octave that it has in the octave below.
             A low-pass ends the row. The filters are in a row, not side by side, so nothing can cancel. */
          var src = ctx.createBufferSource(), n = G.tier === 0 ? 6 : 8, mix = gain(GUESSGAIN * Math.pow(10, -(9 * (n - 1) + GUESSLOW) / 20)), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), prev = src, j, sh;
          src.buffer = buf; src.loop = true; hp.type = 'highpass'; hp.frequency.value = 40; hp.Q.value = .707;
          for (j = 0; j < n; j++) { sh = ctx.createBiquadFilter(); sh.type = 'lowshelf'; sh.frequency.value = GUESSF0 * Math.pow(2, j); sh.gain.value = j ? 9 : GUESSLOW; prev.connect(sh); prev = sh; }
          lp.type = 'lowpass'; lp.frequency.value = GUESSF0 * Math.pow(2, n - .5); lp.Q.value = .707; prev.connect(lp); lp.connect(mix);
          mix.connect(hp); hp.connect(G.F.guess); src.start(now + .02); gz = { src: src, hp: hp, relT: 0 };
        }
        fade(G.F.guess, 1, now + .05, .35);
      } else if (gz) {
        fade(G.F.guess, 0, now, .12); var z = gz;
        if (G.offline) { try { z.src.stop(now + 2); } catch (e) { } gz = null; }
        else if (!z.relT) z.relT = setTimeout(function () { try { z.src.stop(); z.hp.disconnect(); } catch (e) { } if (gz === z) gz = null; }, 2000);
      }
    };

    /* marks for this page's model. An accent is a table tone moved up by whole octaves, and is made only here. */
    var lastRain = -9;
    function mark(l, n, octaves, e, at) {
      var f = nu(l, n) * 1e-6 * G.S * Math.pow(2, octaves); if (!(f > 0) || octaves !== Math.floor(octaves)) return null;
      var t = Math.max(at || 0, ctx.currentTime) + .01, oc = ctx.createOscillator(), g = gain(0), pn = null, dest = G.F.harm;
      oc.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(e.peak, t + e.att); g.gain.setTargetAtTime(0, t + e.att, e.tc); g.gain.setTargetAtTime(0, t + e.len - .1, .02);   // the last tenth of a second takes what is left down to nothing
      if (e.pan && has('createStereoPanner')) { pn = ctx.createStereoPanner(); pn.pan.value = clamp(e.pan, -1, 1); pn.connect(dest); dest = pn; }
      oc.connect(g); g.connect(dest); oc.start(t); oc.stop(t + e.len);
      var v = { kind: 'accent', what: e.what, l: l, n: n, oct: octaves, oc: oc, g: g, pn: pn }; G.live.push(v);
      oc.onended = function () { drop(v); };
      return v;
    }
    G.accents = function () { var k = 0; G.live.forEach(function (v) { if (v.kind === 'accent') k++; }); return k; };
    G.accent = function (ev, at) {
      if (G.mode !== 'harm') return 0; var cap = POLY[G.tier], n = G.accents();
      if (ev.k === 'flare') { if (n + 3 > cap) return 0; var pk = (.02 + .05 * Math.min(ev.size || 0, 3) / 3) / 3; [[1, 16], [0, 21], [1, 25]].forEach(function (m) { mark(m[0], m[1], 1, { what: 'flare', peak: pk, att: .008, tc: 1.2, len: 4, pan: 0 }, at); }); return 3; }
      if (ev.k === 'land') { var now = Math.max(at || 0, ctx.currentTime); if (n + 1 > cap || now - lastRain < .06) return 0; lastRain = now; var m2 = ev.v < 35 ? [1, 16] : ev.v <= 50 ? [0, 21] : [1, 25]; mark(m2[0], m2[1], 2, { what: 'rain', peak: .012, att: .003, tc: .12, len: 1, pan: -.6 + 1.2 * (ev.loop || 0) / 9 }, at); return 1; }
      if (ev.k === 'jet') { if (n + 1 > cap) return 0; mark(0, 12, 0, { what: 'jet', peak: .02, att: .08, tc: .5, len: 4, pan: -.6 + 1.2 * (ev.i || 0) / 4 }, at); return 1; }
      return 0;
    };
    /* the strength of each tone at this moment, for the chart: 1 is its average */
    G.amps = function () { var out = {}, set = G.sets[G.mode]; if (set) set.voices.forEach(function (v) { out[v.l + '.' + v.n] = v.c ? Math.sqrt(v.lastC * v.lastC + v.lastS * v.lastS) / v.c : 0; }); return out; };
  }

  /* ----- offline: the same graph, rendered to numbers. For the tests and the sound trial. ----- */
  function render(o) {
    o = o || {};
    return new Promise(function (res, rej) {
      if (!OAC) { rej(new Error('no OfflineAudioContext')); return; }
      var sr = o.sampleRate || 44100, secs = o.seconds > 0 ? +o.seconds : 5, mode = o.mode || 'measured', ctx, G;
      try { ctx = new OAC(2, Math.round(secs * sr), sr); G = new Graph(ctx, { offline: true, S: o.S > 0 ? +o.S : SDEF, seed: o.seed === undefined ? SEED0 : o.seed, tier: o.tier === undefined ? 1 : o.tier, d: o.d, dry: o.dry, count: o.count }); } catch (e) { rej(e); return; }
      G.setVol(o.volume === undefined ? 100 : o.volume);
      if (o.from === 'measured' || o.from === 'harm') { G.setMode(o.from); G.F[o.from].gain.cancelScheduledValues(0); G.F[o.from].gain.value = 1; }   // as if that place had been playing, then left at the start
      G.setMode(mode); if (mode === 'surface' && o.guess) G.setGuess(true);
      (o.accents || []).forEach(function (e) { G.accent(e, e.at || 0); });
      G.pump(secs + 1);
      G.live.forEach(function (v) { try { v.oc.stop(secs); if (v.os) v.os.stop(secs); } catch (e) { } });   // so the browser can let the offline graph go
      var reg = G.live.map(function (v) { return { kind: v.kind, l: v.l, n: v.n, oct: v.oct, f: v.oc.frequency.value, f2: v.os ? v.os.frequency.value : null }; });
      function done(buf) { ctx.oncomplete = null; var Lc = buf.getChannelData(0), Rc = buf.numberOfChannels > 1 ? buf.getChannelData(1) : Lc, pk = 0, e = 0, i, a; for (i = 0; i < Lc.length; i++) { a = Math.abs(Lc[i]); if (a > pk) pk = a; e += a * a; a = Math.abs(Rc[i]); if (a > pk) pk = a; e += a * a; } res({ L: Lc, R: Rc, peak: pk, rms: Math.sqrt(e / (2 * Lc.length)), sampleRate: sr, live: reg }); }
      var p; ctx.oncomplete = function (ev) { if (!p) done(ev.renderedBuffer); };   // older browsers hand the result over this way
      try { p = ctx.startRendering(); } catch (e3) { rej(e3); return; }
      if (p && p.then) p.then(done, rej);
    });
  }
  /* N seconds of one place, as one Float32Array (left and right averaged) */
  function renderPlace(place, seconds, o) { o = o || {}; var q = {}; for (var k in o) q[k] = o[k]; q.mode = place; q.seconds = seconds; return render(q).then(function (r) { var m = new Float32Array(r.L.length); for (var i = 0; i < m.length; i++) m[i] = .5 * (r.L[i] + r.R[i]); return m; }); }

  /* ----- the live sound. Nothing here runs until a click. ----- */
  var L = { ok: !!AC, ctx: null, G: null, on: false, open: true, needTap: false, mode: 'measured', S: SDEF, vol: 70, count: 'all', dry: false, guess: false, acc: false, accF: true, accR: true, accJ: false, pageTier: 1, cap: 2, trialMs: -1, seed: SEED0, timer: 0, susT: 0, jets: null };
  var onChange = function () { }, onTrial = function () { };
  function tier() { return Math.min(L.pageTier, L.cap); }
  function trial() {
    if (!OAC) { L.cap = Math.min(L.cap, 1); return; }
    var t0 = performance.now();
    render({ mode: 'measured', tier: 0, seconds: 1, sampleRate: L.ctx.sampleRate }).then(function () {
      var c = performance.now() - t0; L.trialMs = c; L.cap = 4 * c <= 80 ? 2 : 2.3 * c <= 80 ? 1 : 0;   // the dearest version whose guessed cost is at most 8% of real time
      if (L.G) L.G.setTier(tier()); onChange(); onTrial();
    }, function () { L.cap = Math.min(L.cap, 1); });
  }
  function ensure() {
    if (L.ctx) return true; if (!AC) { L.ok = false; return false; }
    try { L.ctx = new AC({ latencyHint: 'playback' }); } catch (e) { try { L.ctx = new AC(); } catch (e2) { L.ctx = null; L.ok = false; return false; } }
    try { var b = L.ctx.createBuffer(1, 1, L.ctx.sampleRate), s = L.ctx.createBufferSource(); s.buffer = b; s.connect(L.ctx.destination); s.start(0); } catch (e3) { }   // one silent sample: older iPhones need it
    try { L.G = new Graph(L.ctx, { S: L.S, seed: L.seed, tier: tier(), dry: L.dry, count: L.count }); } catch (e4) { try { L.ctx.close(); } catch (e5) { } L.ctx = null; L.G = null; L.ok = false; return false; }
    L.timer = setInterval(function () { if (L.G && L.ctx.state === 'running' && L.on && L.open) L.G.pump(.6); }, 100);
    trial(); return true;
  }
  function apply(click) {
    var G = L.G, ctx = L.ctx; if (!ctx || !G) return; clearTimeout(L.susT);
    if (L.on && L.open) {
      try { var p = ctx.resume && ctx.resume(); if (p && p.catch) p.catch(function () { }); } catch (e) { }
      if (G.mode !== L.mode) G.setMode(L.mode); G.setGuess(L.guess); G.pump(.6); G.setVol(L.vol, .25);
      if (!click) setTimeout(function () { if (L.on && L.open && ctx.state !== 'running') { L.needTap = true; onChange(); } }, 300);
    } else {
      G.setVol(0, .07); L.susT = setTimeout(function () { try { if (ctx.suspend) ctx.suspend(); } catch (e) { } }, 700);
    }
  }
  /* setOn(true) must be called from inside a click: that is where the context is made and woken */
  function setOn(on) { if (on && !ensure()) { L.on = false; onChange(); return false; } L.on = !!on; L.needTap = false; apply(true); onChange(); return L.on; }
  function setGate(open) { open = !!open; if (open === L.open) return; L.open = open; apply(false); onChange(); }
  function setMode(m) { if (['space', 'surface', 'measured', 'harm'].indexOf(m) < 0) return; L.mode = m; L.guess = false; if (L.G) { L.G.setGuess(false); L.G.setMode(m); L.G.pump(.6); } onChange(); }
  function setS(S) { S = clamp(+S || SDEF, SMIN, SMAX); L.S = S; if (L.G) L.G.setS(S); onChange(); }
  function setVol(v) { L.vol = clamp(+v || 0, 0, 100); if (L.G && L.on && L.open) L.G.setVol(L.vol, .05); }
  function setCount(c) { if (['one', 'three', 'all'].indexOf(c) < 0) return; L.count = c; if (L.G) L.G.setCount(c); onChange(); }
  function setDry(d) { L.dry = !!d; if (L.G) L.G.setDry(L.dry); onChange(); }
  function setGuess(g) { L.guess = !!g && L.mode === 'surface'; if (L.G) L.G.setGuess(L.guess); onChange(); }
  function setAccents(a) { for (var k in a) if (k in { acc: 1, accF: 1, accR: 1, accJ: 1 }) L[k] = !!a[k]; onChange(); }
  function setTier(t) { t = clamp(t | 0, 0, 2); if (t === L.pageTier) return; L.pageTier = t; if (L.G) L.G.setTier(tier()); onChange(); }
  function audible() { return !!(L.ctx && L.on && L.open && !L.needTap); }
  /* things that happen in the page's model, handed over once a frame */
  function events(ev, model) {
    var use = audible() && L.mode === 'harm' && L.acc && L.ctx.state === 'running', i;
    if (use) for (i = 0; i < ev.length; i++) { if (ev[i].k === 'flare' ? L.accF : ev[i].k === 'land' ? L.accR : false) L.G.accent(ev[i]); }
    if (model && model.spic) {                                // a sample jet sets off when its cycle starts again
      var now = model.spic.map(function (s) { return Math.floor(model.t / s.T + s.ph); });
      if (use && L.accJ && L.jets) for (i = 0; i < now.length; i++) if (now[i] > L.jets[i] && now[i] - L.jets[i] < 3) L.G.accent({ k: 'jet', i: i });
      L.jets = now;
    }
  }
  function level() { var G = L.G; if (!G || !G.meter || L.ctx.state !== 'running') return 0; var a = level.buf || (level.buf = new Float32Array(1024)), e = 0, i; if (G.meter.getFloatTimeDomainData) G.meter.getFloatTimeDomainData(a); else { var b = level.b8 || (level.b8 = new Uint8Array(1024)); G.meter.getByteTimeDomainData(b); for (i = 0; i < 1024; i++) a[i] = (b[i] - 128) / 128; } for (i = 0; i < 1024; i++) e += a[i] * a[i]; return Math.sqrt(e / 1024); }
  function state() {
    var G = L.G;
    return { ok: L.ok, ctx: L.ctx ? L.ctx.state : null, on: L.on, open: L.open, audible: audible(), needTap: L.needTap, mode: L.mode, S: L.S, vol: L.vol, count: L.count, dry: L.dry, guess: L.guess, accents: L.acc, flares: L.accF, rain: L.accR, jets: L.accJ,
      tier: tier(), pageTier: L.pageTier, cap: L.cap, trialMs: L.trialMs, seed: L.seed, sampleRate: L.ctx ? L.ctx.sampleRate : 0, level: level(), playing: tones(L.mode, tier(), L.count).length,
      live: G ? G.live.map(function (v) { return { kind: v.kind, what: v.what || '', l: v.l, n: v.n, oct: v.oct, f: v.oc.frequency.value, f2: v.os ? v.os.frequency.value : null }; }) : [] };
  }

  /* ----- the Listen tab: words, dials and the chart ----- */
  var COL = ['#e7c75a', '#8fc4ff', '#7fd6a4', '#ff8a66'], NOTES = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'];
  function note(f) { var m = 69 + 12 * Math.log(f / 440) / Math.LN2, k = Math.round(m), c = Math.round(100 * (m - k)); return NOTES[((k % 12) + 12) % 12] + ' ' + (Math.floor(k / 12) - 1) + (c ? ', ' + Math.abs(c) + (Math.abs(c) === 1 ? ' cent ' : ' cents ') + (c < 0 ? 'flat' : 'sharp') : ', on the note'); }
  function attach(H) {
    function $(id) { return document.getElementById(id); }
    var fmt = H.fmt, f3 = function (x) { return x.toLocaleString('en-GB', { minimumFractionDigits: 3, maximumFractionDigits: 3 }); }, f2 = function (x) { return x.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }, f1 = function (x) { return x.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); };
    var press = function (el, on) { if (el) el.setAttribute('aria-pressed', on ? 'true' : 'false'); };
    var QS = H.QS, q;
    q = QS.get('snd'); if (['space', 'surface', 'measured', 'harm'].indexOf(q) >= 0) L.mode = q;
    q = parseFloat(QS.get('S')); if (q >= SMIN && q <= SMAX) L.S = q;
    q = parseInt(QS.get('aseed'), 10); if (q === q) L.seed = q | 0;
    L.open = H.gate();

    function chord() { var r = nu(1, 16), t = nu(0, 21), f = nu(1, 25), gaps = [nu(0, 21) - nu(2, 20), nu(1, 16) - nu(3, 15), nu(1, 25) - nu(3, 24), nu(0, 12) - nu(2, 11)]; return { c3: 1200 * Math.log(t / r / 1.25) / Math.LN2, c5: 1200 * Math.log(f / r / 1.5) / Math.LN2, lo: Math.min.apply(0, gaps), hi: Math.max.apply(0, gaps) }; }
    function words() {
      var S = fmt(L.S), tau = f2(Q.LIFE_DAYS * 86400 / L.S), n = ALL.length, m = L.mode, h, c;
      if (m === 'space') h = '<p class="say"><b>Silence.</b> Sound is a wave of pressure moving through gas. It needs enough gas to carry it. The space between the Sun and you is very nearly empty, so no sound from the Sun can cross it. The Sun’s sound waves are also trapped inside it. The meter reads zero. That is the true reading.</p><p class="say">Everything else in this tab is made from light. Telescopes watch the Sun’s surface rise and fall, and the numbers are turned into sound.</p><p class="chip">Known.</p>';
      else if (m === 'surface') h = '<p class="say"><b>Too low to hear.</b> There is gas at the Sun’s surface, at about one eighth of the pressure of the air around you. So sound can exist there. Each patch of the surface rises and falls at about 0.4 km/s, once every five minutes or so. The pressure swings with it, by up to a few per cent. That figure is an estimate.</p><p class="say">This is real sound, but its pitch is about 0.003 hertz. A hertz is one swing a second. The lowest note an ear can hear is about 20 hertz. The Sun’s note is more than 6,000 times too low to hear.</p><p class="say">The needle shows the swing. It adds up the ' + TIERN[0] + ' strongest measured tones and runs at the picture’s speed. It is a sketch with no scale, not a reading.</p><p class="chip">Known: too low to hear. The rest: unknown.</p>';
      else if (m === 'measured') h = '<p class="say"><b>The Sun’s own tones, ' + S + ' times faster.</b> The Sun rings like a bell, with many tones at once. The Birmingham Solar Oscillations Network measured them for 23 years by watching the surface move. Each tone here is one measured frequency multiplied by ' + S + '. Nothing else is done to the pitch. No tone is moved to fit a scale.</p><p class="say">Frequency is how many swings a tone makes each second. One hertz (Hz) is one swing a second. A μHz is a millionth of a hertz.</p><p class="say">The sound is built on your device from the published table. It is not a recording. The table gives the pitches only. How loud each tone is comes from a rule, set out in the notes lower down.</p><p class="say">Each tone swells and fades at random, as on the Sun, where churning gas keeps knocking the tones into life. There, a tone rings for about three days. Here that is ' + tau + ' seconds.</p>' + (L.count === 'all' ? '<p class="say">With all the tones playing you hear a rough, beating cluster, not a chord. The tones are evenly spaced, like the upper rungs of a ladder whose bottom rungs are missing. Most neighbours are less than half a piano step apart. A piano step is the step from one key to the next.</p>' : '') + '<p class="chip">Measured, sped up.</p>';
      else { c = chord(); h = '<p class="say"><b>A chord chosen from the measured tones.</b> Tones from the same table at the same speed, ' + S + ' times faster. ' + (L.acc ? 'We changed four things. You switched on a fifth.' : 'We changed four things and nothing else.') + '</p><ol class="say four"><li><b>Choice.</b> We play ' + HARM.length + ' of the ' + n + '. Three of them happen to stand in the ratio 4 : 5 : 6. While the first makes 4 swings, the second makes 5 and the third makes 6. Musicians call that a major chord. It is right to about ' + (Math.round(Math.max(Math.abs(c.c3), Math.abs(c.c5))) === 1 ? 'one cent' : Math.round(Math.max(Math.abs(c.c3), Math.abs(c.c5))) + ' cents') + ', a hundredth of a piano step. The Sun does not favour these three. It sounds all its tones at once.</li><li><b>Loudness.</b> We set how loud each of the ' + (HARM.length === 8 ? 'eight' : HARM.length) + ' is. On the Sun the outer chord tones are fainter than the middle one. The low tone and its neighbour are fainter still, too faint to be among the tones that Measured plays. We made the three chord tones equal, lifted the low pair a long way, and set the neighbours quieter than the chord. The room then makes each a little louder or quieter. Press Dry to hear the chord tones equal.</li><li><b>Steadiness.</b> Real tones swell and fade at random. Here about two thirds of each tone is held steady.</li><li><b>Room.</b> An echo is added, as in a large hall, and the tones are spread left and right. There is no room. It is there to please the ear. Press Dry to take it away.</li></ol><p class="say">' + (L.acc ? 'No solar tone has been moved in pitch. The model sounds you switched on are a fifth change, listed below.' : 'No tone has been moved in pitch.') + ' The table lists every one. The slow beats come from real neighbours, tones ' + Math.round(c.lo) + ' to ' + Math.round(c.hi) + ' μHz apart.</p><p class="chip">Our choice.</p>'; }
      $('sSay').innerHTML = h;
    }
    function hms(sec) { var mn = Math.floor(sec / 60), s = Math.round(sec - 60 * mn); if (s === 60) { mn++; s = 0; } return mn + ' min ' + s + ' s'; }
    function tableHtml() {
      var m = L.mode, list = tones(m, tier(), L.count), S = L.S, rows = '', head = '<table class="tiers"><thead><tr><th>Tone</th><th>Measured (μHz)</th><th>Heard (Hz)</th><th>Nearest note</th><th>Moved by us</th></tr></thead><tbody>';
      if (!list.length) return '';
      function row(name, l, n, oct) { var f = nu(l, n) * 1e-6 * S * Math.pow(2, oct); return '<tr><td>' + name + '</td><td>' + f3(nu(l, n)) + '</td><td>' + f2(f) + '</td><td>' + note(f) + '</td><td>' + (oct ? 'up ' + oct + (oct === 1 ? ' octave' : ' octaves') : '0') + '</td></tr>'; }
      list.forEach(function (t) { rows += row((t.role ? t.role + '<br>' : '') + 'l = ' + t.l + ', n = ' + t.n, t.l, t.n, 0); });
      if (m === 'harm' && L.acc) {
        if (L.accF) [['root', 1, 16], ['third', 0, 21], ['fifth', 1, 25]].forEach(function (a) { rows += row('Model flare bell, on the ' + a[0], a[1], a[2], 1); });
        if (L.accR) [['root', 1, 16], ['third', 0, 21], ['fifth', 1, 25]].forEach(function (a) { rows += row('Model rain ping, on the ' + a[0], a[1], a[2], 2); });
        if (L.accJ) rows += row('Model jet, on the low tone', 0, 12, 0);
      }
      var cap = '<p class="small">Heard is measured times ' + fmt(S) + '. The nearest note is on a piano tuned to A = 440 Hz. It is given only for comparison. A cent is a hundredth of the step between two piano keys.</p>', key = '<p class="small">n counts the still shells inside the Sun, between the centre and the surface. l counts the still lines across the surface. With l = 0 the whole Sun swells and shrinks together.</p>';
      if (m === 'harm') return '<p class="label">Every tone in the chord</p><div class="tscroll">' + head + rows + '</tbody></table></div>' + cap + key;
      return '<details class="tdet"><summary>The ' + (list.length === 1 ? 'one tone' : list.length + ' tones') + ' playing, as a table</summary><div class="tscroll">' + head + rows + '</tbody></table></div>' + cap + '</details>' + key;
    }
    function strongest() { var list = tones(L.mode === 'harm' ? 'harm' : 'measured', tier(), L.count), best = null; list.forEach(function (t) { var w = weight(t.l, t.n); if (!best || w > best.w) best = { l: t.l, n: t.n, w: w }; }); return best; }
    function refresh() {
      var m = L.mode, paused = H.paused(), list = tones(m, tier(), L.count), S = L.S, tonal = m === 'measured' || m === 'harm', el;
      press($('sOn'), L.on); press($('bSnd'), L.on); $('sOn').disabled = !L.ok; $('bSnd').disabled = !L.ok;
      var say = !L.ok ? 'This browser cannot make sound here.' : !L.on ? 'Sound is off. Nothing plays until you press Sound.' : L.needTap ? 'Tap Sound to carry on.' : paused ? 'Sound is ready, but the page is paused. Press Play to hear it.' : 'Sound is on.';
      if ($('sState').textContent !== say) $('sState').textContent = say;
      $('sPlay').hidden = !(L.ok && L.on && paused && !L.needTap);
      document.querySelectorAll('[data-m]').forEach(function (b) { press(b, b.dataset.m === m); });
      words();
      $('sSurf').hidden = m !== 'surface'; press($('sGuess'), L.guess); $('sGuessSay').hidden = !L.guess;
      $('sNeedleC').textContent = H.still() ? 'Pressure, a little above and below its average. The picture is still on this device, so the needle is still too.' : 'Pressure, a little above and below its average. Slow it to real time in the Darkroom and one swing takes five minutes.';
      /* the read-out */
      $('sRead').hidden = !tonal; $('sDiffer').hidden = !tonal;
      if (tonal) {
        var sp = H.speed();
        $('sRead').innerHTML = '<dt>Tones playing</dt><dd>' + list.length + ' of ' + ALL.length + (m === 'harm' ? ', chosen by us' : L.count === 'all' ? ', the strongest' : '') + '</dd><dt>Speed-up</dt><dd>' + fmt(S) + ' times</dd><dt>' + fmt(Q.NUMAX) + ' μHz becomes</dt><dd>' + f1(Q.NUMAX * 1e-6 * S) + ' Hz</dd><dt>One second of sound</dt><dd>' + f1(S / 3600) + ' hours on the Sun</dd><dt>The picture’s speed</dt><dd>' + (H.still() ? 'a still picture' : sp === 1 ? 'real time' : fmt(sp) + ' times') + '</dd>';
      }
      $('sCount').hidden = m !== 'measured';
      document.querySelectorAll('[data-n]').forEach(function (b) { press(b, b.dataset.n === L.count); });
      var t1 = nu(1, 20);
      $('sCountSay').textContent = L.count === 'one' ? 'One tone alone: l = 1, n = 20, measured at ' + f3(t1) + ' μHz. Stanford University put a single tone online in 1997.' : L.count === 'three' ? 'Three neighbours: l = 0, n = 21; l = 1, n = 20; l = 2, n = 20. Stanford’s second sample names the same three.' : '';
      $('sSpeed').hidden = !tonal; $('sSTxt').textContent = fmt(S) + ' times';
      el = $('sS'); var pos = Math.round(1000 * Math.log(S / SMIN) / Math.log(SMAX / SMIN)); if (document.activeElement !== el || Math.abs(+el.value - pos) > 12) el.value = pos;
      el.setAttribute('aria-valuetext', fmt(S) + ' times');
      document.querySelectorAll('[data-s]').forEach(function (b) { press(b, +b.dataset.s === S); if (b.dataset.s === '90697') b.hidden = m !== 'harm'; });
      $('sHarm').hidden = m !== 'harm'; press($('sDry'), L.dry); press($('sAcc'), L.acc); $('sAccBox').hidden = !L.acc; $('sAccF').checked = L.accF; $('sAccR').checked = L.accR; $('sAccJ').checked = L.accJ;
      $('sTable').innerHTML = tableHtml();
      /* the chart's words */
      var lo = Infinity, hi = 0; list.forEach(function (t) { var f = nu(t.l, t.n) * 1e-6 * S; lo = Math.min(lo, f); hi = Math.max(hi, f); });
      $('g4').setAttribute('aria-label', tonal ? 'A comb of ' + list.length + (list.length === 1 ? ' line at ' + Math.round(lo) : ' lines between ' + Math.round(lo) + ' and ' + Math.round(hi)) + ' hertz, the Sun’s measured tones ' + fmt(S) + ' times faster. Fainter lines mark the tones in the table that are not playing.' : 'A comb of ' + ALL.length + ' faint lines, the Sun’s measured tones ' + fmt(S) + ' times faster. None is playing.');
      $('g4c').textContent = 'Each coloured line is a measured tone, placed at its frequency times the speed-up, ' + fmt(S) + '. ' + (audible() && tonal ? 'Its height is how strong the tone is at this moment.' : tonal ? 'Sound is not playing, so each height shows the tone’s average strength under the rule.' : L.guess && m === 'surface' ? 'The guess is playing. It has no pitch, so it has no lines here. The faint lines are the measured tones, which are silent in this place.' : 'Nothing is playing here, so the lines are faint.') + ' The dashes along the top show where the simple rule puts them: close, not exact.' + (tier() > 0 ? ' The pale line is what your device is sending to the speaker. It is blurred, because a quick measurement cannot tell close tones apart.' : ' The Lite version leaves out the pale line that shows what is sent to the speaker.');
      /* the worked line under the equation */
      var b = strongest(), e7 = $('e7');
      if (e7 && b) { var v = nu(b.l, b.n); e7.textContent = 'l = ' + b.l + ', n = ' + b.n + '. Measured: ' + f3(v) + ' μHz, one swing every ' + hms(1e6 / v) + '. Rule: ' + Q.DNU + ' × (' + b.n + ' + ' + (b.l / 2) + ' + ' + Q.EPS + ') = ' + f1(rule(b.l, b.n)) + ' μHz. Times ' + fmt(S) + ': ' + f2(v * 1e-6 * S) + ' Hz. Ringing time ' + Q.LIFE_DAYS + ' days becomes ' + f2(Q.LIFE_DAYS * 86400 / S) + ' s. One second of sound is ' + f1(S / 3600) + ' hours on the Sun.'; }
      el = $('sndTiers'); if (el && !el.textContent) el.textContent = 'Sound has versions too. Lite plays the ' + TIERN[0] + ' strongest of the ' + ALL.length + ' tones in the table, which carry ' + Math.round(100 * share(TIERN[0])) + '% of the power the rule gives them all. Standard plays ' + TIERN[1] + ' (' + Math.round(100 * share(TIERN[1])) + '%) and Full plays ' + TIERN[2] + ' (' + f1(100 * share(TIERN[2])) + '%). Harmonised always plays ' + HARM.length + '. Lite uses a shorter echo and draws no pale line on the chart. Its guess at the surface fades faster above 2,000 Hz.';
      draw();
    }
    onChange = refresh; onTrial = function () { if (H.said) H.said(); };
    function trialWords() { return (L.trialMs >= 0 ? ' The sound trial took ' + (L.trialMs >= .5 ? Math.round(L.trialMs) : 'under 1') + ' thousandths of a second for one second of ' + TIERN[0] + ' tones.' : '') + (L.ctx ? ' Sound version: ' + TIERNAME[tier()] + '.' : ' The sound is timed when you first turn it on.'); }

    /* drawing: the meter, the needle and the chart */
    var ph = null, lastLev = -1, freq = null;
    function drawMeter() {
      var c = $('sMeter'), w = c.clientWidth, h = c.clientHeight; if (!w) return; var d = Math.min(window.devicePixelRatio || 1, 2); if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
      var g = c.getContext('2d'), lev = audible() ? Math.round(100 * Math.min(1, level() / .15)) : 0; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.fillStyle = COL[0]; g.fillRect(0, 0, w * lev / 100, h);
      if (lev !== lastLev) { lastLev = lev; $('sMeterC').textContent = 'Level sent to your speaker: ' + lev + ' of 100.'; }
    }
    function drawNeedle() {
      var c = $('sNeedle'), w = c.clientWidth, h = c.clientHeight; if (!w) return; var d = Math.min(window.devicePixelRatio || 1, 2); if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
      var g = c.getContext('2d'), list = tones('measured', 0, 'all'), sw = 0, P = 0, t = H.model.t * 60, i;
      if (!ph) { var r = mulberry(L.seed ^ 0x3C6EF372); ph = list.map(function () { return 2 * Math.PI * r(); }); }
      list.forEach(function (m) { sw += m.w * m.w; }); for (i = 0; i < list.length; i++) P += list[i].w / Math.sqrt(sw) * Math.cos(2 * Math.PI * nu(list[i].l, list[i].n) * 1e-6 * t + ph[i]);
      var a = clamp(P / 2.2, -1, 1) * .95, cx = w / 2, cy = h - 14, R = Math.min(h - 30, w / 2 - 14);
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.lineWidth = 1; g.strokeStyle = 'rgba(241,238,233,.62)'; g.beginPath(); g.arc(cx, cy, R, Math.PI * 1.5 - 1, Math.PI * 1.5 + 1); g.stroke();
      for (i = -4; i <= 4; i++) { var b = i * .25, s = Math.sin(b), co = Math.cos(b), r0 = i === 0 ? R - 12 : R - 6; g.beginPath(); g.moveTo(cx + s * r0, cy - co * r0); g.lineTo(cx + s * R, cy - co * R); g.stroke(); }
      g.strokeStyle = COL[0]; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a) * (R - 3), cy - Math.cos(a) * (R - 3)); g.stroke(); g.fillStyle = COL[0]; g.beginPath(); g.arc(cx, cy, 4, 0, 7); g.fill();
      g.font = '600 12px "Source Serif 4",Georgia,serif'; g.fillStyle = 'rgba(241,238,233,.62)'; g.textAlign = 'left'; g.fillText('below', 8, h - 8); g.textAlign = 'right'; g.fillText('above', w - 8, h - 8);
    }
    function drawChart() {
      var c = H.chart('g4'); if (!c) return; var g = c.g, S = L.S, lo = 1200, hi = 4100, x0 = 12, x1 = c.w - 12, yb = c.h - 22, yt = 34, G = L.G, i;
      var X = function (v) { return x0 + (v - lo) / (hi - lo) * (x1 - x0); };
      var on = {}, m = L.mode, tonal = m === 'measured' || m === 'harm', list = tones(m, tier(), L.count), amps = audible() && G && tonal ? G.amps() : null, wmax = 0;
      list.forEach(function (t) { wmax = Math.max(wmax, t.w); }); list.forEach(function (t) { on[t.l + '.' + t.n] = t.w / (wmax || 1); });
      g.strokeStyle = 'rgba(241,238,233,.16)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, yb + .5); g.lineTo(x1, yb + .5); g.stroke();
      g.fillStyle = 'rgba(241,238,233,.62)'; var marks = c.w < 420 ? [2500, 3500] : [2000, 2500, 3000, 3500, 4000];
      g.textAlign = 'left'; g.fillText('μHz on the Sun', x0, 13); g.fillText('Hz as heard', x0, c.h - 6); g.textAlign = 'center';
      marks.forEach(function (v) { g.fillText(fmt(v), X(v), 13); g.fillText(fmt(v * 1e-6 * S), X(v), c.h - 6); g.beginPath(); g.moveTo(X(v) + .5, yb); g.lineTo(X(v) + .5, yb + 4); g.stroke(); });
      /* what is being sent to the speaker */
      if (amps && G.an && tier() > 0 && L.ctx.state === 'running') {
        var nb = G.an.frequencyBinCount; if (!freq || freq.length !== nb) freq = new Float32Array(nb); G.an.getFloatFrequencyData(freq);
        var hz = L.ctx.sampleRate / G.an.fftSize; g.strokeStyle = 'rgba(241,238,233,.5)'; g.lineWidth = 1; g.beginPath();
        for (i = 0; i <= x1 - x0; i++) { var f = (lo + (hi - lo) * i / (x1 - x0)) * 1e-6 * S, k = Math.min(nb - 1, Math.round(f / hz)), lev = freq[k], y; if (!(lev > -200)) lev = -200; y = yb - clamp((lev + 100) / 80, 0, 1) * (yb - yt); if (i) g.lineTo(x0 + i, y); else g.moveTo(x0 + i, y); }
        g.stroke();
      }
      /* the measured comb */
      ALL.forEach(function (t) {
        var key = t.l + '.' + t.n, x = Math.round(X(t.nu)) + .5, hgt, a;
        if (key in on) { if (amps) { hgt = clamp((amps[key] || 0) / 2.5, .02, 1); a = 1; } else { hgt = .5 * on[key]; a = .7; } } else { hgt = .06; a = .32; }
        g.globalAlpha = a; g.strokeStyle = COL[t.l]; g.lineWidth = key in on ? 2 : 1; g.beginPath(); g.moveTo(x, yb); g.lineTo(x, yb - hgt * (yb - yt)); g.stroke();
      });
      /* where the rule puts l = 0 and l = 1 */
      g.globalAlpha = .9; g.lineWidth = 1; g.setLineDash([2, 2]);
      ALL.forEach(function (t) { if (t.l > 1) return; var v = rule(t.l, t.n); if (v < lo || v > hi) return; var x = Math.round(X(v)) + .5; g.strokeStyle = COL[t.l]; g.beginPath(); g.moveTo(x, 20); g.lineTo(x, 30); g.stroke(); });
      g.setLineDash([]); g.globalAlpha = 1;
    }
    function visible() { return !$('p-snd').hidden && !document.hidden && $('p-snd').offsetParent !== null; }
    function draw() { if (!visible()) return; drawMeter(); if (L.mode === 'surface') drawNeedle(); drawChart(); }
    setInterval(draw, H.reduce ? 250 : 100);

    /* controls. Every one that can start sound does so inside its own click. */
    function toggle(fromPicture) {
      var was = L.on; if (L.on && L.needTap) setOn(true); else setOn(!L.on);
      if (fromPicture && L.on && !was) { H.tab('snd'); H.toast('Sound on. Not a recording. ' + (L.mode === 'space' ? 'Now in space: silence.' : L.mode === 'surface' ? 'Now at the surface: too low to hear.' : 'Now playing: ' + (L.mode === 'harm' ? 'Harmonised' : 'Measured tones') + ', ' + fmt(L.S) + ' times faster.') + (H.paused() ? ' The page is paused, so press Play to hear it.' : ''), 4600); }
    }
    $('sOn').addEventListener('click', function () { toggle(false); });
    $('bSnd').addEventListener('click', function () { toggle(true); });
    $('sPlay').addEventListener('click', function () { H.play(); });
    $('sVol').addEventListener('input', function () { setVol(+this.value); });
    document.querySelectorAll('[data-m]').forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.m); }); });
    document.querySelectorAll('[data-n]').forEach(function (b) { b.addEventListener('click', function () { setCount(b.dataset.n); }); });
    document.querySelectorAll('[data-s]').forEach(function (b) { b.addEventListener('click', function () { setS(+b.dataset.s); }); });
    $('sS').addEventListener('input', function () { setS(clamp(Math.round(SMIN * Math.pow(SMAX / SMIN, +this.value / 1000) / 1000) * 1000, SMIN, SMAX)); });
    $('sGuess').addEventListener('click', function () { var want = !L.guess; if (want && !L.on) setOn(true); setGuess(want); });
    $('sDry').addEventListener('click', function () { setDry(!L.dry); });
    $('sAcc').addEventListener('click', function () { setAccents({ acc: !L.acc }); });
    [['sAccF', 'accF'], ['sAccR', 'accR'], ['sAccJ', 'accJ']].forEach(function (p) { $(p[0]).addEventListener('change', function () { var a = {}; a[p[1]] = this.checked; setAccents(a); }); });
    if ($('sGo')) $('sGo').addEventListener('click', function () { H.tab('snd'); var d = $('deck'); if (d && d.scrollIntoView) d.scrollIntoView({ block: 'start', behavior: H.reduce ? 'auto' : 'smooth' }); $('t-snd').focus({ preventScroll: true }); });
    refresh();
    return { refresh: refresh, draw: draw, trialWords: trialWords };
  }

  return {
    attach: attach, render: render, renderPlace: renderPlace, state: state, events: events, level: level,
    setOn: setOn, setGate: setGate, setMode: setMode, setS: setS, setVol: setVol, setCount: setCount, setDry: setDry, setGuess: setGuess, setAccents: setAccents, setTier: setTier,
    modes: SUNMODES, consts: SUNSOUND, order: ORDER, harm: HARM, tiers: TIERN, nu: nu, rule: rule, weight: weight, share: share, tones: tones, note: note, walker: walker,
    level0: { RBUS: RBUS, TRIM: TRIM, GUESSGAIN: GUESSGAIN, WET: WET, STEADY: STEADY }
  };
})();
