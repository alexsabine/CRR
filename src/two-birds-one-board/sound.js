/* Two Birds, One Board: sound.js (engineers E and S)
   Everything heard on the page is made in the page from tones and noise. Nothing is a recording. The birdsong comes from song.js
   (BBSong) and is played here; the small sounds, the two beds of air and the room are made here.
   Off until asked for: no AudioContext exists before enable(true) is called from inside a tap or a key press.
   S.render() is the test hook: it makes the same graph on an OfflineAudioContext, with sound off and no live context.
   No call to the random-number built-in: every offset and every noise sample comes from the seed. The recipes are DESIGN and want tuning by ear.
   Defines window.BBSound. */
(function () {
'use strict';
var NAMES = ['set', 'snap', 'glass', 'wing', 'tick', 'knock', 'topple', 'drop', 'flap', 'takeoff', 'dome'];
function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

/* A bed of air: 8 s of noise at 32 kHz that joins its own start. Pure. name: 'park' | 'sky'.
   park: far air (low, broad) and a leaf hiss that swells and falls; nothing tonal and no other birds, so the two voices are alone.
   sky: wind, noise through a band that wanders between 300 and 900 Hz, with slow gusts. */
var BED_RATE = 32000, BED_S = 8, BED_RMS = { park: 0.022, sky: 0.027 };
function bed(name, seed) {
  var n = BED_RATE * BED_S, F = 2048, y = new Float32Array(n + F), R = rng((seed | 0) ^ (name === 'sky' ? 0x51ED : 0x9A4C)), i, s = (R() * 4294967295) | 1, T = 2 * Math.PI, w = T / n;
  var p = [R() * T, R() * T, R() * T, R() * T], lo = 0, lo2 = 0, hp = 0, hp2 = 0, bl = 0, bb = 0, sq = 0, pre = 4000;
  for (i = -pre; i < n + F; i++) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; var v = (s | 0) / 2147483648, o;
    if (name === 'sky') {
      var fc = 560 + 230 * Math.sin(w * i + p[0]) + 90 * Math.sin(3 * w * i + p[1]), f = 2 * Math.sin(Math.PI * fc / BED_RATE);    /* a state-variable band-pass, far below a sixth of the rate, so stable */
      bl += f * bb; bb += f * (v - bl - 0.7 * bb);
      lo += 0.2 * (bb - lo); lo2 += 0.2 * (lo - lo2); o = lo2 * (0.62 + 0.22 * Math.sin(2 * w * i + p[2]) + 0.16 * Math.sin(5 * w * i + p[3]));       /* slow gusts */
    } else {
      lo += 0.035 * (v - lo); lo2 += 0.035 * (lo - lo2);                                               /* far air, under about 200 Hz, soft */
      hp += 0.55 * (v - hp); hp2 += 0.3 * (hp - hp2);                                                  /* leaf hiss, roughly 2 to 6 kHz */
      var leaf = 0.5 + 0.3 * Math.sin(w * i + p[0]) + 0.2 * Math.sin(3 * w * i + p[1]);
      o = 0.5 * lo2 + 0.6 * (hp - hp2) * (0.25 + leaf * leaf);   /* mostly leaves: the far air alone is under 400 Hz, which a phone's speaker does not give */
    }
    if (i >= 0) y[i] = o;
  }
  /* fold the extra F samples over the start, so the end runs into the beginning without a step (every slow change above has a period that divides 8 s) */
  var x = y.subarray(0, n); for (i = 0; i < F; i++) { var a = i / F * Math.PI / 2; x[i] = y[i] * Math.sin(a) + y[n + i] * Math.cos(a); }
  for (i = 0; i < n; i++) sq += x[i] * x[i];
  var g = BED_RMS[name] / Math.sqrt(sq / n), out = new Float32Array(n); for (i = 0; i < n; i++) out[i] = x[i] * g;
  return out;
}

function create(opt) {
  var seed = (opt && opt.seed) | 0 || 20261215, R = rng(seed);
  var S = { enabled: false, failed: false, played: { song: 0 } };
  NAMES.forEach(function (k) { S.played[k] = 0; });
  var ac = null, G = null, voices = [], want = { name: null, wings: null }, cache = [], beds = {}, hidden = false, offTimer = 0;

  /* The whole graph on any context, live or offline: bus -> master (0.5) -> limiter -> trim -> ceiling -> out; song and effects also feed a small room. */
  function rig(c, r) {
    var g = { c: c, R: r }, sr = c.sampleRate, i;
    g.bus = c.createGain(); g.master = c.createGain(); g.master.gain.value = 0.5;
    g.lim = c.createDynamicsCompressor(); g.lim.threshold.value = -6; g.lim.knee.value = 0; g.lim.ratio.value = 20; g.lim.attack.value = 0.003; g.lim.release.value = 0.12;
    /* browsers add make-up gain to this node (the full-range gain to the power 0.6): take it off again, so that quiet sound passes at unity */
    g.trim = c.createGain(); g.trim.gain.value = Math.pow(10, -0.6 * (6 - 6 / 20) / 20);
    g.ceil = c.createWaveShaper(); var cv = new Float32Array(1025); for (i = 0; i < 1025; i++) { var x = i / 512 - 1, a = Math.abs(x); cv[i] = (x < 0 ? -1 : 1) * (a <= 0.6 ? a : 0.6 + 0.28 * (1 - Math.exp(-(a - 0.6) / 0.28))); } g.ceil.curve = cv;   /* never above 0.83 */
    g.bus.connect(g.master); g.master.connect(g.lim); g.lim.connect(g.trim); g.trim.connect(g.ceil); g.ceil.connect(c.destination);
    /* the room: one early reflection on each side and a short dark tail (DESIGN, chess_song.md 3.2 item 10) */
    var n = Math.floor(sr * 0.62), ir = c.createBuffer(2, n, sr), rr = rng(seed ^ 0x77A1);
    for (var ch = 0; ch < 2; ch++) { var d = ir.getChannelData(ch), lp = 0, e = 0, t0 = Math.floor(sr * (ch ? 0.031 : 0.021)); for (i = t0; i < n; i++) { var k = Math.max(0.08, 0.6 * Math.exp(-(i - t0) / sr / 0.1)); lp += k * (rr() * 2 - 1 - lp); d[i] = lp * Math.exp(-(i - t0) / sr / 0.11); e += d[i] * d[i]; } e = Math.sqrt(0.016 / e); for (i = t0; i < n; i++) d[i] *= e; d[t0] += 0.25; d[Math.floor(t0 * 1.9)] -= 0.12; }
    g.room = c.createConvolver(); g.room.normalize = false; g.room.buffer = ir; g.songSend = c.createGain(); g.fxSend = c.createGain(); g.songSend.gain.value = 0.5; g.fxSend.gain.value = 0.12;
    g.songSend.connect(g.room); g.fxSend.connect(g.room); g.room.connect(g.bus);
    var nn = Math.floor(sr * 2), nb = c.createBuffer(1, nn, sr), nd = nb.getChannelData(0), s = 22222; for (i = 0; i < nn; i++) { s = (s * 16807) % 2147483647; nd[i] = s / 1073741823.5 - 1; } g.noise = nb;
    return g;
  }
  function ctx() {
    if (ac) return ac;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ac = new AC(); G = rig(ac, R); G.master.gain.value = 0; } catch (e) { ac = null; G = null; }
    return ac;
  }
  /* a voice: its own gain and pan, into the bus and the room */
  function voice(g, kind, o, t) {
    var c = g.c, v = { kind: kind, g: c.createGain(), src: [], end: t + 1, t: t }, last = v.g;
    v.g.gain.value = 1;
    if (o.pan && c.createStereoPanner) { var p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); v.g.connect(p); last = p; }
    last.connect(g.bus); last.connect(kind === 'song' ? g.songSend : g.fxSend);
    return v;
  }
  function burst(g, v, t, type, freq, q, attack, decay, gain, f1) {
    var c = g.c, src = c.createBufferSource(); src.buffer = g.noise;
    var f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + attack + decay); f.Q.value = q;
    var a = c.createGain(); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(gain, t + attack); a.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    src.connect(f); f.connect(a); a.connect(v.g); src.start(t, g.R() * 1.3); src.stop(t + attack + decay + 0.02); v.src.push(src); v.end = Math.max(v.end, t + attack + decay + 0.05);
  }
  function tone(g, v, t, freq, decay, gain, type, f1) {
    var c = g.c, o = c.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + decay);
    var a = c.createGain(); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(gain, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(a); a.connect(v.g); o.start(t); o.stop(t + decay + 0.02); v.src.push(o); v.end = Math.max(v.end, t + decay + 0.05);
    return a;
  }
  function knock(g, v, t, o, k, r) { tone(g, v, t, 180 * r, 0.06, 0.2 * k * o.gain); tone(g, v, t, 1100 * r, 0.018, 0.09 * k * o.gain); burst(g, v, t, 'bandpass', 1100 * r, 2, 0.001, 0.02, 0.12 * k * o.gain); }
  function flap(g, v, t, o, k) { burst(g, v, t, 'bandpass', 850, 0.7, 0.012, 0.058, 0.56 * k * o.gain); }
  var RECIPE = {
    /* a piece set down: a short knock and a low thump */
    set: function (g, v, t, o) { burst(g, v, t, 'bandpass', 900, 1.2, 0.002, 0.06, 0.5 * o.gain); tone(g, v, t, 140, 0.04, 0.35 * o.gain); },
    /* a pawn move, and a cracker: the same dry snap, on purpose */
    snap: function (g, v, t, o) { burst(g, v, t, 'bandpass', 600, 1.6, 0.001, 0.035, 0.6 * o.gain); },
    /* two glasses: four quiet partials. A fuller glass sounds a little lower. */
    glass: function (g, v, t, o) {
      var k = 1 - 0.06 * clamp(o.fill === undefined ? 0.5 : o.fill, 0, 1), f = [2090, 3340, 4610, 6280], d = [0.9, 0.7, 0.45, 0.3];
      for (var i = 0; i < 4; i++) tone(g, v, t, f[i] * k, d[i], 0.05 * o.gain / (i + 1));
    },
    /* a bird lands: three or four soft beats of low noise, dying away */
    wing: function (g, v, t, o) { for (var i = 0; i < 4; i++) burst(g, v, t + i * 0.05, 'lowpass', 600, 0.7, 0.008, 0.035, 0.3 * o.gain * Math.pow(0.7, i)); },
    /* the chess clock pressed: two clicks 35 ms apart */
    tick: function (g, v, t, o) { tone(g, v, t, 2200 * o.rate, 0.008, 0.21 * o.gain); burst(g, v, t, 'bandpass', 2200 * o.rate, 3, 0.0005, 0.008, 0.35 * o.gain); tone(g, v, t + 0.035, 1400 * o.rate, 0.008, 0.25 * o.gain); burst(g, v, t + 0.035, 'bandpass', 1400 * o.rate, 3, 0.0005, 0.008, 0.35 * o.gain); },
    /* wing on wood: a thump with a click on it. rate sets the pitch: a small piece is higher. */
    knock: function (g, v, t, o) { knock(g, v, t, o, 1, o.rate); },
    /* a piece rolling on the board: three quick knocks, falling */
    topple: function (g, v, t, o) { knock(g, v, t, o, 0.9, 1.15 * o.rate); knock(g, v, t + 0.09, o, 0.62, 0.98 * o.rate); knock(g, v, t + 0.165, o, 0.4, 0.84 * o.rate); },
    /* a piece going into the cloud: a soft falling whistle of filtered noise, very quiet */
    drop: function (g, v, t, o) { burst(g, v, t, 'bandpass', 2100 * o.rate, 9, 0.06, 0.44, 0.7 * o.gain, 520 * o.rate); },
    /* one wing beat */
    flap: function (g, v, t, o) { flap(g, v, t, o, 1); },
    /* five beats quickening */
    takeoff: function (g, v, t, o) { var at = [0, 0.125, 0.235, 0.33, 0.412]; for (var i = 0; i < 5; i++) flap(g, v, t + at[i] / o.rate, o, 0.7 + 0.075 * i); },
    /* the dome opening: a low wire creak, two detuned saws through a narrow band */
    dome: function (g, v, t, o) {
      var c = g.c, f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 9; f.frequency.setValueAtTime(620, t); f.frequency.linearRampToValueAtTime(930, t + 0.5);
      var a = c.createGain(); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(0.75 * o.gain, t + 0.09); a.gain.setValueAtTime(0.75 * o.gain, t + 0.3); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      [71, 74.3].forEach(function (hz) { var s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(hz, t); s.frequency.linearRampToValueAtTime(hz * 1.5, t + 0.5); s.connect(f); s.start(t); s.stop(t + 0.52); v.src.push(s); });
      f.connect(a); a.connect(v.g); v.end = t + 0.56;
    }
  };
  function opts(o) { o = o || {}; return { gain: o.gain !== undefined ? o.gain : 1, fill: o.fill, pan: o.pan || 0, rate: o.rate || 1, when: Math.max(0, o.when || 0) / 1000 }; }
  /* at most 8 voices: the oldest effect goes first, and song is never dropped */
  function admit(v) {
    var t = ac.currentTime; voices = voices.filter(function (x) { return x.end > t; });
    for (var i = 0; voices.length >= 8 && i < voices.length; i++) if (voices[i].kind !== 'song') { hush(voices[i], 0.015); voices.splice(i, 1); i--; }
    voices.push(v);
  }
  function hush(v, s) {
    var c = ac, t = c.currentTime; try { v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + s); v.src.forEach(function (x) { try { x.stop(t + s + 0.01); } catch (e) {} }); } catch (e) {}
    v.end = t + s;
  }
  function songBuffer(c, plan, keep) {
    var key = plan.id + ':' + plan.seed, i;
    if (keep) for (i = 0; i < cache.length; i++) if (cache[i].k === key) return cache[i].b;
    /* made at the context's own rate: the browser's resampling of a 32 kHz buffer is linear and leaves false tones under the high notes (seen in the spectrogram) */
    var sr = c.sampleRate > 50000 ? c.sampleRate / 2 : c.sampleRate, d = window.BBSong.render(plan, sr), b = c.createBuffer(1, d.length, sr);
    if (b.copyToChannel) b.copyToChannel(d, 0); else b.getChannelData(0).set(d);
    if (keep) { cache.push({ k: key, b: b }); if (cache.length > 40) cache.shift(); }
    return b;
  }
  function sing(g, plan, o, t, keep) {
    var v = voice(g, 'song', o, t), src = g.c.createBufferSource(); src.buffer = songBuffer(g.c, plan, keep); v.g.gain.value = o.gain;
    src.connect(v.g); src.start(t); v.src.push(src); v.end = t + plan.dur / 1000 + 0.8; return v;
  }
  /* a bed and, in the sky, the two birds' wings: a soft flutter at the displayed rates. A display of a sound, not a model of one. */
  function startBed(g, name, o, t, sd) {
    var c = g.c, b = { name: name, g: c.createGain(), src: [], wing: [] }, d = bed(name, sd), buf = c.createBuffer(1, d.length, BED_RATE), m = c.createChannelMerger(2);
    buf.getChannelData(0).set(d);
    for (var ch = 0; ch < 2; ch++) { var s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(m, 0, ch); s.start(t, ch * BED_S / 2); b.src.push(s); }   /* the same loop half a turn apart in each ear */
    m.connect(b.g); b.g.connect(g.bus);
    if (name === 'sky') for (var i = 0; i < 2; i++) {
      var n = c.createBufferSource(); n.buffer = g.noise; n.loop = true;
      var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = i ? 1050 : 800; f.Q.value = 0.8;
      var a = c.createGain(); a.gain.value = 0;
      var l = c.createOscillator(), sh = c.createWaveShaper(), cv = new Float32Array(257); l.frequency.value = 12; for (var k = 0; k < 257; k++) { var x = k / 128 - 1; cv[k] = x > 0 ? x * x : 0; } sh.curve = cv;
      var lv = c.createGain(); lv.gain.value = 0; l.connect(sh); sh.connect(lv); lv.connect(a.gain);
      n.connect(f); f.connect(a);
      if (c.createStereoPanner) { var p = c.createStereoPanner(); p.pan.value = i ? -0.25 : 0.25; a.connect(p); p.connect(b.g); } else a.connect(b.g);
      n.start(t, i * 0.7); l.start(t); b.src.push(n, l); b.wing.push({ l: l, lv: lv });
    }
    wings(b, o && o.wings, t, 0);
    return b;
  }
  function wings(b, w, t, tc) { b.wing.forEach(function (x, i) { var r = w && w[i] > 0 ? w[i] : 0; if (r) x.l.frequency.setTargetAtTime(r, t, tc || 0.001); x.lv.gain.setTargetAtTime(r ? 0.2 : 0, t, tc || 0.001); }); }
  function sends(g, name, t, tc) { var a = name === 'park' ? 0.6 : name === 'sky' ? 0.3 : 0.4, f = name === 'park' ? 0.35 : name === 'sky' ? 0.12 : 0; g.songSend.gain.setTargetAtTime(a, t, tc); g.fxSend.gain.setTargetAtTime(f, t, tc); }
  function applyBed(ms) {
    if (!ac || !S.enabled) return;
    var t = ac.currentTime, s = Math.max(0.02, (ms === undefined ? 1200 : ms) / 1000), cur = beds.now;
    sends(G, want.name, t, s / 3);
    if (cur && cur.name === want.name) { wings(cur, want.wings, t, 0.15); return; }
    if (cur) { cur.g.gain.cancelScheduledValues(t); cur.g.gain.setValueAtTime(cur.g.gain.value, t); cur.g.gain.linearRampToValueAtTime(0, t + s); cur.src.forEach(function (x) { try { x.stop(t + s + 0.05); } catch (e) {} }); beds.now = null; }
    if (want.name === 'park' || want.name === 'sky') { var b = startBed(G, want.name, want, t, seed); b.g.gain.setValueAtTime(0, t); b.g.gain.linearRampToValueAtTime(1, t + s); beds.now = b; }
  }
  function level(to, s) { if (!ac) return; var t = ac.currentTime, m = G.master.gain; try { m.cancelScheduledValues(t); m.setValueAtTime(m.value, t); m.linearRampToValueAtTime(to, t + s); } catch (e) {} }

  S.enable = function (on) {
    clearTimeout(offTimer);
    if (!on) { S.enabled = false; if (ac) { level(0, 0.03); offTimer = setTimeout(function () { if (!S.enabled && ac && ac.state === 'running' && ac.suspend) ac.suspend(); }, 60); } return false; }
    var c = ctx();
    if (!c) { S.enabled = false; S.failed = true; return false; }
    if (c.state === 'suspended' && c.resume) c.resume();
    S.enabled = true; S.failed = false; if (!hidden) level(0.5, 0.08); applyBed(600); return true;
  };
  S.play = function (name, o) {
    S.played[name] = (S.played[name] || 0) + 1;       /* counted whether or not it can be heard, for the tests */
    if (!S.enabled || !ac || !RECIPE[name]) return false;
    try { o = opts(o); var t = ac.currentTime + 0.005 + o.when, v = voice(G, 'fx', o, t); RECIPE[name](G, v, t, o); admit(v); } catch (e) { return false; }
    return true;
  };
  /* plays BBSong.render(plan). Returns { stop(ms), at, latency }: at is the context time in seconds at which the first sample sounds. */
  S.song = function (side, plan, o) {
    var none = { stop: function () {}, at: 0, latency: 0 };
    S.played.song++;
    if (!S.enabled || !ac || !window.BBSong || !plan) return none;
    try {
      o = opts(o); if (!o.pan) o.pan = side ? -0.25 : 0.25;                                            /* the Robin a little to the right, the Blue Tit to the left */
      var t = ac.currentTime + 0.005 + o.when, v = sing(G, plan, o, t, true); admit(v);
      return { stop: function (ms) { hush(v, (ms === undefined ? 30 : ms) / 1000); }, at: t, latency: ((ac.outputLatency || 0) + (ac.baseLatency || 0)) * 1000 };
    } catch (e) { return none; }
  };
  S.ambience = function (name, o) { want.name = name === 'park' || name === 'sky' ? name : null; want.wings = o && o.wings ? o.wings.slice(0, 2) : null; applyBed(o && o.ms); };
  S.stopAll = function (ms) { if (!ac) return; voices.forEach(function (v) { hush(v, (ms === undefined ? 30 : ms) / 1000); }); voices = []; };
  S.state = function () {
    var t = ac ? ac.currentTime : 0;
    return { enabled: S.enabled, ctx: !ac ? 'none' : ac.state === 'running' ? 'running' : 'suspended', ambience: want.name, voices: voices.filter(function (v) { return v.end > t; }).length, limiter: !!(G && G.lim) };
  };
  S.context = function () { return ac; };

  /* Offline. o: { what: 'song' | 'play' | 'ambience' | 'scene', id, side, plan, name, ms, seed, gain, pan, rate, wings, sampleRate }.
     song: a phrase by id (and seed) or a given plan. play: one named sound. ambience: a bed, o.ms long. scene: a bed with eight voices piled up, the limiter's test. */
  S.render = function (o) {
    o = o || {}; var Song = window.BBSong, sd = o.seed === undefined ? seed : o.seed | 0, sr = o.sampleRate || 44100, plan = o.plan || (o.what === 'song' && Song ? Song.phrase(o.id, sd) : null);
    var ms = o.ms || (o.what === 'song' ? (plan ? plan.dur : 0) + 900 : o.what === 'play' ? 1100 : o.what === 'ambience' ? BED_S * 1000 : 4000), lead = 0.25, n = Math.ceil(ms * sr / 1000), n0 = Math.round(lead * sr);   /* the limiter needs a moment to settle, so the first quarter second is rendered and thrown away */
    function sum(L, Rr, live) { var pk = 0, sq = 0; for (var i = 0; i < L.length; i++) { var a = Math.abs(L[i]), b = Math.abs(Rr[i]); if (a > pk) pk = a; if (b > pk) pk = b; sq += L[i] * L[i] + Rr[i] * Rr[i]; } return { L: L, R: Rr, peak: pk, rms: Math.sqrt(sq / (2 * L.length || 1)), sampleRate: live ? sr : (Song ? Song.RATE : BED_RATE), live: live }; }
    var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) {                                       /* no offline context: mix the pure buffers at their own rate. No room, no limiter, no small sounds. */
      var d = o.what === 'song' && plan && Song ? Song.render(plan) : o.what === 'ambience' ? bed(o.name, sd) : new Float32Array(1), out = new Float32Array(d.length);
      for (var i = 0; i < d.length; i++) out[i] = d[i] * 0.5 * (o.gain === undefined ? 1 : o.gain);
      return Promise.resolve(sum(out, out, false));
    }
    return new Promise(function (res, rej) {
      try {
        var c = new OAC(2, n + n0, sr), g = rig(c, rng(sd)), q = opts(o), v, t0 = lead + 0.02, T = lead + ms / 1000;
        if (o.what === 'ambience' || o.what === 'scene') { var nm = o.name === 'sky' || o.name === 'park' ? o.name : o.what === 'scene' ? 'park' : null; sends(g, nm, 0, 0.001); if (nm) startBed(g, nm, o, 0, sd); }
        if (o.what === 'song' && plan) { if (!q.pan) q.pan = plan.side ? -0.25 : 0.25; sing(g, plan, q, t0, false); }
        if (o.what === 'play' && RECIPE[o.name]) { v = voice(g, 'fx', q, t0); RECIPE[o.name](g, v, t0, q); }
        if (o.what === 'scene') {
          var ids = ['R7', 'B3', 'R1', 'B1'];
          if (Song) ids.forEach(function (id, i) { var p = Song.phrase(id, sd + i), w = opts({ pan: p.side ? -0.25 : 0.25 }); for (var t = lead + 0.3 + i * 0.02; t < T - 0.2; t += p.dur / 1000 + 0.15) sing(g, p, w, t, false); });
          ['topple', 'takeoff', 'knock', 'glass'].forEach(function (nm2, i) { for (var t = lead + 0.3 + i * 0.03; t < T - 0.7; t += 0.45) { var w = opts({ gain: 1.6 }), vv = voice(g, 'fx', w, t); RECIPE[nm2](g, vv, t, w); } });
        }
        var done = function (b) { res(sum(b.getChannelData(0).slice(n0), b.getChannelData(1).slice(n0), true)); };
        c.oncomplete = function (e) { done(e.renderedBuffer); };
        var pr = c.startRendering(); if (pr && pr.catch) pr.catch(rej);
      } catch (e) { rej(e); }
    });
  };
  /* a hidden page is a quiet page; a suspended context wakes on the next gesture */
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', function () { hidden = document.hidden; if (ac && S.enabled) level(hidden ? 0 : 0.5, 0.2); });
    var wake = function () { if (S.enabled && ac && ac.state === 'suspended' && ac.resume) ac.resume(); };
    window.addEventListener('pointerdown', wake, true); window.addEventListener('keydown', wake, true);
  }
  return S;
}
window.BBSound = { create: create, bed: bed, NAMES: NAMES };
})();
