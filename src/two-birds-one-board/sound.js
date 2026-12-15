/* Two Birds, One Board: sound.js (engineer E)
   Four small sounds made in the page from noise and tones (specification 7.7). Nothing is a recording and there is no birdsong.
   Off until asked for: no AudioContext exists before enable(true) is called from inside a tap or a key press.
   The recipes are from memory and want tuning by ear. Defines window.BBSound. */
(function () {
'use strict';
function create() {
  var S = { enabled: false, failed: false, played: { set: 0, snap: 0, glass: 0, wing: 0 } };
  var ac = null, out = null, noise = null;
  function ctx() {
    if (ac) return ac;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ac = new AC();
      out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
      var n = Math.floor(ac.sampleRate * 0.5), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0), s = 22222;
      for (var i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
      noise = buf;
    } catch (e) { ac = null; }
    return ac;
  }
  /* one burst of filtered noise */
  function burst(t, type, freq, q, attack, decay, gain) {
    var src = ac.createBufferSource(); src.buffer = noise;
    var f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    var g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    src.connect(f); f.connect(g); g.connect(out); src.start(t, Math.random() * 0.3); src.stop(t + attack + decay + 0.02);
  }
  function tone(t, freq, decay, gain) {
    var o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    var g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + decay + 0.02);
  }
  var RECIPE = {
    /* a piece set down: a short knock and a low thump */
    set: function (t, o) { burst(t, 'bandpass', 900, 1.2, 0.002, 0.06, 0.5 * o.gain); tone(t, 140, 0.04, 0.35 * o.gain); },
    /* a pawn move, and a cracker: the same dry snap, on purpose */
    snap: function (t, o) { burst(t, 'bandpass', 600, 1.6, 0.001, 0.035, 0.6 * o.gain); },
    /* two glasses: four quiet partials. A fuller glass sounds a little lower. */
    glass: function (t, o) {
      var k = 1 - 0.06 * Math.max(0, Math.min(1, o.fill === undefined ? 0.5 : o.fill)), f = [2090, 3340, 4610, 6280], d = [0.9, 0.7, 0.45, 0.3];
      for (var i = 0; i < 4; i++) tone(t, f[i] * k, d[i], 0.05 * o.gain / (i + 1));
    },
    /* a bird lands: three or four soft beats of low noise, dying away */
    wing: function (t, o) { for (var i = 0; i < 4; i++) burst(t + i * 0.05, 'lowpass', 600, 0.7, 0.008, 0.035, 0.3 * o.gain * Math.pow(0.7, i)); }
  };
  S.enable = function (on) {
    if (!on) { S.enabled = false; if (ac && ac.state === 'running' && ac.suspend) ac.suspend(); return false; }
    var c = ctx();
    if (!c) { S.enabled = false; S.failed = true; return false; }
    if (c.state === 'suspended' && c.resume) c.resume();
    S.enabled = true; S.failed = false; return true;
  };
  S.play = function (name, opts) {
    S.played[name] = (S.played[name] || 0) + 1;       /* counted whether or not it can be heard, for the tests */
    if (!S.enabled || !ac || !RECIPE[name]) return false;
    var o = { gain: opts && opts.gain !== undefined ? opts.gain : 1, fill: opts ? opts.fill : undefined };
    try { RECIPE[name](ac.currentTime + 0.005, o); } catch (e) { return false; }
    return true;
  };
  S.context = function () { return ac; };
  return S;
}
window.BBSound = { create: create };
})();
