/* ---------- the model: numbers only, no drawing. Exposed on window.SUNLIMB for tests. ---------- */
var K = {
  RSUN_KM: 695700, EARTH_KM: 12742, G: 274.0,           // m/s^2 at the surface
  SUNC: [-0.9687, 0.8942], SUNR: 1.3263, TILT: -0.29,   // the limb circle fitted to the clip, in picture heights
  REFA: 450 / 801, KERN: 0.171,
  SHELL_KM: 2000
};
K.KM_PER_UNIT = K.RSUN_KM / K.SUNR;                      // one picture height in km
K.G_UNITS = K.G * 3600 / (K.RSUN_KM * 1000);             // solar radii per minute^2
K.KMS = K.RSUN_KM / 60;                                  // (solar radii per minute) to km/s

function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* loops of field above the kernel: foot angle, span along the edge, height (solar radii), brightness */
var LOOPS = [
  [K.KERN + .002, .360, .053, 1.0], [K.KERN + .004, .300, .044, .22], [K.KERN, .250, .036, .32], [K.KERN - .002, .170, .028, .25],
  [K.KERN - .003, .120, .020, .45], [K.KERN - .001, .075, .0125, .5], [K.KERN + .003, .045, .008, .6], [K.KERN + .006, -.030, .008, .6],
  [K.KERN + .008, -.052, .014, .4], [K.KERN + .001, .026, .005, .7]
];
function loopH(L, s) { s = Math.min(1, Math.max(0, s)); return L[2] * Math.pow(Math.sin(Math.PI * Math.pow(s, .62)), .8); }

function Model(seed) {
  var rnd = mulberry(seed || 20261213);
  var rndC = mulberry((seed || 20261213) ^ 0x9E3779B9);   // thresholds draw from their own stream, so the flare sequence does not depend on the frame rate
  var M = this;
  M.t = 0;                       // solar minutes
  /* the count, the threshold and the restart */
  M.C = 0; M.rate = 0; M.alpha = 1.6; M.Cmin = .3; M.Cmax = 3.2;
  M.drawThreshold = function () { var a = 1 - M.alpha, lo = Math.pow(M.Cmin, a), hi = Math.pow(M.Cmax, a); return Math.pow(lo + rndC() * (hi - lo), 1 / a); };
  M.Cstar = 1.1; M.flares = []; M.history = [];
  M.kern = 0; M.flash = 0; M.hot = .12;
  M.blobs = []; M.landed = [];
  M.ev = [];                     // things that just happened, for the sound to mark. No random draw is made for them.
  M.spawnAcc = 0;
  /* five sample spicules for the height chart: the same parabola as the shader's forest, with their own random draws */
  M.spic = []; for (var i = 0; i < 5; i++) { var r3 = .25 + .75 * rnd(); M.spic.push({ T: 7 + 5 * rnd(), ph: rnd(), hm: .0045 + .0062 * (.3 + 1.4 * r3 * r3) }); }
  M.spicH = function (k, t) { var s = M.spic[k], x = ((t / s.T + s.ph) % 1 + 1) % 1; return s.hm * 4 * x * (1 - x) * K.RSUN_KM; };   // km
  M.spicV0 = function (k) { var s = M.spic[k]; return 4 * s.hm * K.RSUN_KM / (s.T * 60); };                               // km/s
  M.spicDecel = function (k) { var s = M.spic[k]; return 8 * s.hm * K.RSUN_KM * 1000 / Math.pow(s.T * 60, 2); };          // m/s^2

  M.release = function (forced) {
    var size = M.C; if (size < .02) return 0;
    M.flares.push({ t: M.t, size: size, forced: !!forced });
    M.ev.push({ k: 'flare', size: size, forced: !!forced }); if (M.ev.length > 64) M.ev.shift();
    if (M.flares.length > 40) M.flares.shift();
    M.kern += .55 * Math.min(size, 3); M.flash += .6 * Math.min(size, 2.2); M.hot += .5 * Math.min(size, 3);
    var n = Math.round(4 + 7 * size); for (var i = 0; i < n; i++) M.spawn(true);
    M.history.push({ t: M.t, C: size, Cs: M.Cstar }); M.C = 0; M.Cstar = M.drawThreshold(); M.history.push({ t: M.t, C: 0, Cs: M.Cstar });
    return size;
  };
  M.spawn = function (burst) {
    if (M.blobs.length >= 20) return;
    var i = Math.floor(rnd() * 7); if (rnd() < .2) i = 7 + Math.floor(rnd() * 3);
    M.blobs.push({ loop: i, s: .30 + .35 * rnd(), v: 0, b: (burst ? .9 : .55) * (.6 + .6 * rnd()), len: .018 + .022 * rnd(), age: 0, vmax: 0, h0: 0 });
    var b = M.blobs[M.blobs.length - 1]; b.h0 = loopH(LOOPS[b.loop], b.s) * K.RSUN_KM;
  };
  M.step = function (dt) {       // dt in solar minutes
    if (dt <= 0) return;
    var n = Math.max(1, Math.ceil(dt / .25)), h = dt / n;
    for (var k = 0; k < n; k++) {
      M.t += h;
      /* coherence: a non-negative driving rate, integrated */
      M.rate = .0105 * (1 + .45 * Math.sin(M.t / 37) + .3 * Math.sin(M.t / 11.3 + 1.7));
      M.C += M.rate * h;
      if (M.C >= M.Cstar) M.release(false);
      M.kern *= Math.exp(-h / 25); M.flash *= Math.exp(-h / 3.5); M.hot = .12 + (M.hot - .12) * Math.exp(-h / 45);
      /* rain: gravity along the loop, and a drag that stands for the gas pressure underneath */
      M.spawnAcc += h * (.05 + .25 * M.kern); while (M.spawnAcc > 1) { M.spawnAcc -= 1; M.spawn(false); }
      for (var j = M.blobs.length - 1; j >= 0; j--) {
        var b = M.blobs[j], L = LOOPS[b.loop], span = Math.abs(L[1]);
        var dh = (loopH(L, b.s + .004) - loopH(L, b.s - .004)) / (.008 * span);    // slope: height per horizontal distance along the edge (tan of the slope angle)
        var sin = dh / Math.sqrt(1 + dh * dh);
        var a = -K.G_UNITS * sin - b.v / 8;                                         // solar radii per minute^2
        if (Math.abs(dh) < .02 && Math.abs(b.v) < 2e-4) a = (b.s < .327 ? -1 : 1) * 1e-4; // a nudge off the flat top (the apex is at s = 0.5^(1/0.62) = 0.327), kept up until the blob creeps at about 2 km/s
        b.v += a * h; b.s += b.v * h / (span * Math.sqrt(1 + dh * dh)); b.age += h;
        var sp = Math.abs(b.v) * K.KMS; if (sp > b.vmax) b.vmax = sp;
        if (b.s <= 0 || b.s >= 1 || b.age > 240) { if (b.age <= 240) { M.landed.push({ h0: b.h0, v: sp }); if (M.landed.length > 60) M.landed.shift(); M.ev.push({ k: 'land', v: sp, h0: b.h0, loop: b.loop }); if (M.ev.length > 64) M.ev.shift(); } M.blobs.splice(j, 1); }
      }
      if (!M.history.length || M.t - M.history[M.history.length - 1].t > 1.5) { M.history.push({ t: M.t, C: M.C, Cs: M.Cstar }); if (M.history.length > 400) M.history.shift(); }
    }
  };
}

/* geometry shared by the picture and the overlays */
function limbPoint(theta, hgt) {   // angle along the edge, height in solar radii -> picture units
  var a = theta - K.TILT, r = (1 + hgt) * K.SUNR; return [K.SUNC[0] + r * Math.cos(a), K.SUNC[1] - r * Math.sin(a)];
}
function limbCoords(px, py) {      // picture units -> [angle, height in solar radii]
  var x = (px - K.SUNC[0]) / K.SUNR, y = -(py - K.SUNC[1]) / K.SUNR; return [Math.atan2(y, x) + K.TILT, Math.hypot(x, y) - 1];
}
function pathLengthKm(hRad) {      // line of sight through a 2,000 km shell at height h (solar radii; negative = on the disk)
  var sh = K.SHELL_KM / K.RSUN_KM, r = 1 + hRad, top = (1 + sh) * (1 + sh) - r * r; if (top <= 0) return 0;
  return (hRad < 0 ? Math.sqrt(top) - Math.sqrt(Math.max(0, 1 - r * r)) : 2 * Math.sqrt(top)) * K.RSUN_KM;
}

/* ---------- the renderer ---------- */
var SHOTS = {
  limb:    { cen: [K.REFA / 2, .5], scale: 1, roll: 0, proc: [1, 0, 0, .37], see: 1, name: 'The edge' },
  fibrils: { cen: [.215, .93], scale: .80, roll: 0, proc: [1, 1, 1, .30], see: .6, name: 'The fur' },
  loops:   { cen: [.305, .345], scale: .30, roll: 1.1, proc: [0, .55, 2, .07], see: .8, name: 'True light' }
};
var TIERS = [
  { name: 'Lite', TAPS: 1, SPL: 1, NL: 6, NB: 8, noise: 512, dpr: 1, px: .62, bloom: 0, see: 0, half: 0 },
  { name: 'Standard', TAPS: 2, SPL: 2, NL: 8, NB: 12, noise: 1024, dpr: 1.5, px: .85, bloom: 1, see: 1, half: 0 },
  { name: 'Full', TAPS: 3, SPL: 3, NL: 10, NB: 20, noise: 1024, dpr: 2, px: 1, bloom: 1, see: 1, half: 1 }
];
var RAMPS = [
    [[0, 0, 0, 0], [0.06, 40, 12, 3], [0.125, 72, 26, 4], [0.175, 89, 35, 6], [0.225, 115, 49, 2], [0.275, 132, 58, 1], [0.325, 144, 70, 2], [0.375, 158, 84, 5], [0.425, 171, 98, 16], [0.475, 183, 112, 25], [0.525, 195, 126, 29], [0.575, 207, 140, 33], [0.625, 218, 154, 41], [0.675, 226, 168, 51], [0.725, 235, 182, 63], [0.775, 243, 196, 77], [0.825, 251, 210, 94], [0.875, 255, 225, 122], [0.925, 255, 236, 140], [0.975, 255, 250, 209], [1, 255, 253, 245]],
  [[0, 0, 0, 0], [.06, 14, 9, 2], [.18, 58, 38, 4], [.30, 104, 70, 6], [.42, 150, 108, 12], [.55, 192, 150, 26], [.68, 224, 190, 50], [.80, 244, 220, 84], [.90, 252, 238, 130], [1, 255, 250, 220]],
  [[0, 6, 1, 0], [.07, 44, 13, 4], [.16, 84, 26, 5], [.28, 140, 52, 8], [.42, 200, 92, 14], [.56, 240, 140, 30], [.70, 255, 184, 62], [.82, 255, 216, 112], [.92, 255, 238, 170], [1, 255, 250, 228]],
  [[0, 0, 0, 0], [1, 255, 255, 255]]
];

function Renderer(canvas, opts) {
  var R = this, gl = null, v2 = true;
  var attrs = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.keep };
  try { gl = canvas.getContext('webgl2', attrs); } catch (e) { }
  if (!gl) { v2 = false; try { gl = canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs); } catch (e) { } }
  R.gl = gl; R.ok = !!gl; R.v2 = v2; if (!gl) return;
  R.info = (function () { var s = ''; try { var e = gl.getExtension('WEBGL_debug_renderer_info'); s = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (_) { } return String(s || ''); })();
  var halfOK = false, HF = null;
  /* extensions have to be asked for again after a lost context comes back */
  function exts() {
    if (v2) halfOK = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    else { HF = gl.getExtension('OES_texture_half_float'); var HFL = gl.getExtension('OES_texture_half_float_linear'); halfOK = !!(HF && HFL && gl.getExtension('EXT_color_buffer_half_float')); }   // without linear filtering a half-float target samples as black
    R.halfOK = halfOK;
  }
  exts();
  /* two floors WebGL 1 does not promise: high precision in the fragment shader, and room for the uniforms.
     Lite needs about 30 uniform vectors, Standard about 36, Full about 46. Too few for Lite: R.ok is false and the page shows the still picture. */
  R.maxTier = 2;
  try {
    var hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT), nu = gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) || 0;
    if (!gl.isContextLost()) { R.maxTier = nu >= 48 ? 2 : nu >= 40 ? 1 : nu >= 32 ? 0 : -1; if (!hp || !hp.precision || R.maxTier < 0) { R.ok = false; return; } }
  } catch (e) { }

  function conv(src, frag) {
    if (v2) return '#version 300 es\n' + src;
    src = src.replace(/\btexture\(/g, 'texture2D(');
    if (frag) src = src.replace(/\bin vec2 v;/, 'varying vec2 v;').replace(/out vec4 o;/, '').replace(/\bo=/g, 'gl_FragColor=');
    else src = src.replace(/\bin vec2 a;/, 'attribute vec2 a;').replace(/out vec2 v;/, 'varying vec2 v;');
    return src;
  }
  var VS = 'in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
  function program(name, defs) {
    var p = gl.createProgram(), ok = true, shs = [];
    [[gl.VERTEX_SHADER, conv(VS, false)], [gl.FRAGMENT_SHADER, conv((defs || '') + GLSL.common + GLSL[name], true)]].forEach(function (s) {
      var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { ok = false; console.error(name + ': ' + gl.getShaderInfoLog(sh)); }
      gl.attachShader(p, sh); shs.push(sh);
    });
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    shs.forEach(function (sh) { gl.detachShader(p, sh); gl.deleteShader(sh); });   // the linked program keeps what it needs
    if (ok && !gl.getProgramParameter(p, gl.LINK_STATUS)) { ok = false; console.error(name + ': ' + gl.getProgramInfoLog(p)); }
    var cache = {}; p.u = function (n) { return n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n)); }; p.ok = ok; return p;
  }
  function target(w, h, half, repeat) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (half && halfOK) { if (v2) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, HF.HALF_FLOAT_OES, null); }
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    var wr = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    var okf = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t: t, f: f, w: w, h: h, ok: okf };
  }
  function free(t) { if (t) { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); } }

  var buf, pBake, pScene, pPost, pBlur, noise, lut, sceneT, bA, bB, pScenes = [];   // one scene program is kept for each version
  R.tier = -1; R.T = null; R.pixels = 0; R.scale = 1;
  function tri() { gl.drawArrays(gl.TRIANGLES, 0, 3); }

  /* after a lost context every old object is dead: forget them all, so that build makes new ones */
  R.reset = function () { buf = pBake = pScene = pPost = pBlur = noise = lut = sceneT = bA = bB = null; pScenes = []; R.tier = -1; R.T = null; R.pixels = 0; exts(); };

  R.build = function (tier) {
    R.tier = tier; var T = R.T = TIERS[tier];
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    if (!buf) { buf = gl.createBuffer(); }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var defs = '#define TIER ' + tier + '\n#define TAPS ' + T.TAPS + '\n#define SPL ' + T.SPL + '\n#define NL ' + T.NL + '\n#define NB ' + T.NB + '\n';
    pBake = pBake || program('bake'); pScene = pScenes[tier] || (pScenes[tier] = program('scene', defs)); pPost = pPost || program('finish'); pBlur = pBlur || program('blur');
    if (!(pBake.ok && pScene.ok && pPost.ok && pBlur.ok)) { R.ok = false; return false; }
    if (!noise || noise.w !== T.noise) {
      free(noise); noise = target(T.noise, T.noise, false, true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, noise.f); gl.viewport(0, 0, T.noise, T.noise); gl.useProgram(pBake); tri();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, noise.t); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    if (!lut) {
      var data = new Uint8Array(256 * 4 * 4);                 // three colour rows and a plain grey one
      for (var row = 0; row < 4; row++) { var st = RAMPS[row]; for (var i = 0; i < 256; i++) { var x = i / 255, k = 0; while (k < st.length - 2 && st[k + 1][0] < x) k++; var a = st[k], b = st[k + 1], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); for (var c = 0; c < 3; c++) data[(row * 256 + i) * 4 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * t; data[(row * 256 + i) * 4 + 3] = 255; } }
      lut = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, lut); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    free(sceneT); sceneT = null; return true;
  };

  /* A timed trial: how long does a 256 by 256 patch of the real shader take on this machine? */
  R.trial = function () {
    var w = 256, h = 256, t = target(w, h, false), px = new Uint8Array(4);
    function once() { gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, w, h); R.drawScene({ cen: [K.REFA / 2, .5], scale: 1, roll: 0, asp: 1, proc: [1, .5, 0, .385], xray: 0, lens: [0, 0, 0, 0], time: 0, model: null, px: 1 / h }); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    once(); var t0 = performance.now(), n = 0; while (n < 6 && performance.now() - t0 < 160) { once(); n++; }
    var ms = (performance.now() - t0) / Math.max(1, n); free(t); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return ms * (1e6 / (w * h));                              // milliseconds per megapixel
  };

  var loopArr = new Float32Array(40), blobArr = new Float32Array(80);
  R.drawScene = function (S) {
    var T = R.T, p = pScene, m = S.model; gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, noise.t); gl.uniform1i(p.u('uN'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lut); gl.uniform1i(p.u('uLut'), 1); gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(p.u('uCen'), S.cen[0], S.cen[1]); gl.uniform1f(p.u('uScale'), S.scale); gl.uniform1f(p.u('uAsp'), S.asp); gl.uniform1f(p.u('uRoll'), S.roll); gl.uniform1f(p.u('uPx'), S.px);
    gl.uniform1f(p.u('uT'), S.time % 9240);                  // wrapped short, for the terms that repeat exactly
    gl.uniform1f(p.u('uTs'), S.time % 2500000);              // wrapped long, for the slow drifts, so nothing jumps (no effect if the shader does not use it)
    gl.uniform4f(p.u('uProc'), S.proc[0], S.proc[1], S.proc[2], S.proc[3]);
    var kern = m ? m.kern : 0, flash = m ? m.flash : 0, hot = m ? m.hot : .12;
    gl.uniform4f(p.u('uFl'), .55 + kern, .55 + .9 * kern, flash, hot);
    for (var i = 0; i < 10; i++) { var L = LOOPS[i]; loopArr[i * 4] = L[0]; loopArr[i * 4 + 1] = L[1]; loopArr[i * 4 + 2] = L[2]; loopArr[i * 4 + 3] = i < T.NL ? L[3] : 0; }
    gl.uniform4fv(p.u('uLoop[0]'), loopArr.subarray(0, T.NL * 4));
    blobArr.fill(0); for (var j = 0; j < T.NB; j++) blobArr[j * 4] = -9;
    if (m) for (var b = 0, n = 0; b < m.blobs.length && n < T.NB; b++) { var B = m.blobs[b]; if (B.loop >= T.NL) continue; blobArr[n * 4] = B.loop; blobArr[n * 4 + 1] = B.s; blobArr[n * 4 + 2] = B.b * Math.min(1, B.age / 2); blobArr[n * 4 + 3] = B.len; n++; }
    gl.uniform4fv(p.u('uBlob[0]'), blobArr.subarray(0, T.NB * 4));
    gl.uniform4f(p.u('uX'), S.lens[0], S.lens[1], S.lens[2], S.lens[3]); gl.uniform1f(p.u('uXm'), S.xray);
    tri();
  };

  R.resize = function (cssW, cssH, quality) {
    var T = R.T, dpr = Math.min(window.devicePixelRatio || 1, T.dpr) * T.px * (quality || 1);
    var w = Math.max(64, Math.round(cssW * dpr)), h = Math.max(64, Math.round(cssH * dpr));
    var cap = 3.4e6; if (w * h > cap) { var k = Math.sqrt(cap / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (!sceneT || sceneT.w !== w || sceneT.h !== h) {
      free(sceneT); sceneT = target(w, h, T.half); if (!sceneT.ok) { free(sceneT); sceneT = target(w, h, false); }
      free(bA); free(bB); bA = bB = null;
      if (T.bloom) { var bw = Math.max(16, w >> 2), bh = Math.max(16, h >> 2); bA = target(bw, bh, T.half); bB = target(bw, bh, T.half); if (!bA.ok || !bB.ok) { free(bA); free(bB); bA = target(bw, bh, false); bB = target(bw, bh, false); } }
    }
    R.pixels = w * h; R.w = w; R.h = h;
  };

  R.frame = function (S) {
    var T = R.T; if (!sceneT) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneT.f); gl.viewport(0, 0, sceneT.w, sceneT.h); R.drawScene(S);
    if (T.bloom && bA) {
      gl.useProgram(pBlur); gl.uniform1i(pBlur.u('uS'), 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, bA.f); gl.viewport(0, 0, bA.w, bA.h); gl.bindTexture(gl.TEXTURE_2D, sceneT.t); gl.uniform2f(pBlur.u('uD'), 1 / bA.w, 0); gl.uniform1f(pBlur.u('uFirst'), 1); tri();
      gl.bindFramebuffer(gl.FRAMEBUFFER, bB.f); gl.bindTexture(gl.TEXTURE_2D, bA.t); gl.uniform2f(pBlur.u('uD'), 0, 1 / bA.h); gl.uniform1f(pBlur.u('uFirst'), 0); tri();
      gl.bindFramebuffer(gl.FRAMEBUFFER, bA.f); gl.bindTexture(gl.TEXTURE_2D, bB.t); gl.uniform2f(pBlur.u('uD'), 2.2 / bA.w, 0); tri();
      gl.bindFramebuffer(gl.FRAMEBUFFER, bB.f); gl.bindTexture(gl.TEXTURE_2D, bA.t); gl.uniform2f(pBlur.u('uD'), 0, 2.2 / bA.h); tri();
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(pPost);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sceneT.t); gl.uniform1i(pPost.u('uS'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.bloom && bB ? bB.t : sceneT.t); gl.uniform1i(pPost.u('uB'), 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, noise.t); gl.uniform1i(pPost.u('uN'), 2); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(pPost.u('uT'), S.wall % 600); gl.uniform1f(pPost.u('uSee'), T.see ? S.see : 0); gl.uniform1f(pPost.u('uGrain'), S.grain); gl.uniform1f(pPost.u('uBloom'), T.bloom ? 1 : 0);
    gl.uniform2f(pPost.u('uRes'), canvas.width, canvas.height); tri();
  };
}

/* Which version of the picture can this machine draw at speed? A first guess from what the browser tells us; the timed trial decides. */
function guessTier(info) {
  var nav = navigator, cores = nav.hardwareConcurrency || 4, mem = nav.deviceMemory || 4;
  var coarse = window.matchMedia && matchMedia('(pointer:coarse)').matches, s = (info || '').toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(s)) return 0;
  var score = 1;
  if (cores >= 8 && mem >= 8) score = 2; if (cores <= 4 && mem <= 2) score = 0;
  if (/mali-[4t]|mali-g5[127]|adreno \(tm\) [2345]|adreno [2345]\d\d|powervr|intel.*hd graphics [2345]|videocore/.test(s)) score = Math.min(score, 0);
  if (/apple (m\d|a1[4-9])|apple gpu|adreno \(tm\) 7|adreno 7|rtx|radeon rx|geforce gtx 1[06]|arc\b|mali-g7[1-9]\d|immortalis|xclipse/.test(s)) score = Math.max(score, coarse && mem < 6 ? 1 : 2);
  return score;
}
