/* ---------- the page: controls, overlays, charts ---------- */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var QS = new URLSearchParams(location.search);
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pic = $('pic'), glc = $('gl'), ov = $('ov'), stage = $('stage'), deck = $('deck');
  var fmt = function (n) { return Math.round(n).toLocaleString('en-GB'); };
  var clamp = function (x, a, b) { return Math.min(b, Math.max(a, x)); };

  var tq = parseFloat(QS.get('t')), model = new Model(20261213); model.step(tq >= 0 && tq <= 1e5 ? tq : 95); model.ev.length = 0;
  /* ?nogl tests the still picture: no WebGL context is made at all */
  var R = QS.has('nogl') ? { ok: false, pixels: 0, info: '', gl: null } : new Renderer(glc, { keep: QS.has('keep') });

  var SPEEDS = [1 / 60, 1, 4, 15], SPEEDNAMES = ['1 second (real time)', '1 minute', '4 minutes', '15 minutes'];
  var st = {
    shot: 'loops', cam: null, user: { dx: 0, dy: 0, zoom: 1 },
    proc: [1, 0, 0, .37], procT: [1, 0, 0, .37], see: 1, seeT: 1, neg: true, colour: 0, air: true,
    xray: 0, xmode: 'lens', lens: [.43, .47], xAmt: 0,
    speed: 2, paused: reduce || QS.has('still'), full: false,
    auto: true, tier: 0, autoTier: 2, raised: false, quality: 1, trial: 0, trialRaw: -1, trialTier: 0, fps: 0, frames: 0, wall: 0, still: false   // fps is 0 until it has been measured
  };
  function shotCam(name) { var s = SHOTS[name]; return { cen: s.cen.slice(), scale: s.scale, roll: s.roll }; }
  st.cam = shotCam('limb');

  /* ----- view geometry ----- */
  var view = { w: 1, h: 1, asp: K.REFA, scale: 1 };
  function measure() { var r = pic.getBoundingClientRect(); view.w = Math.max(1, r.width); view.h = Math.max(1, r.height); view.asp = view.w / view.h; view.scale = st.cam.scale * Math.max(1, K.REFA / view.asp) * st.user.zoom; }
  function cen() { return [st.cam.cen[0] + st.user.dx, st.cam.cen[1] + st.user.dy]; }
  function toPic(u, v) { var c = Math.cos(st.cam.roll), s = Math.sin(st.cam.roll), x = (u - .5) * view.asp * view.scale, y = (v - .5) * view.scale, o = cen(); return [o[0] + c * x + s * y, o[1] - s * x + c * y]; }
  function toScreen(px, py) { var c = Math.cos(st.cam.roll), s = Math.sin(st.cam.roll), o = cen(), dx = px - o[0], dy = py - o[1]; return [((c * dx - s * dy) / (view.asp * view.scale) + .5) * view.w, ((s * dx + c * dy) / view.scale + .5) * view.h]; }
  function lensRadius() { return .115 * view.scale; }

  /* ----- where is a point of the picture? ----- */
  var SPINE = [[.328, .588], [.352, .586], [.384, .572], [.410, .538], [.428, .497], [.444, .445], [.441, .375], [.437, .300], [.428, .232]];
  function region(px, py) {
    var lc = limbCoords(px, py), h = lc[1], th = lc[0];
    if (Math.hypot((th - K.KERN) * .72, h - .0075) < .012) return 'flare';
    if (h < -.004) return 'disc';
    if (h < .009) return 'rim';
    var best = 9; for (var i = 0; i < SPINE.length - 1; i++) { var a = SPINE[i], b = SPINE[i + 1], t = clamp(((px - a[0]) * (b[0] - a[0]) + (py - a[1]) * (b[1] - a[1])) / (Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)), 0, 1); best = Math.min(best, Math.hypot(px - a[0] - t * (b[0] - a[0]), py - a[1] - t * (b[1] - a[1]))); }
    if (best < .022) return 'cloud';
    var s = (LOOPS[0][0] - th) / LOOPS[0][1]; if (s > 0 && s < .6 && h < loopH(LOOPS[0], s) * 1.15) return 'loops';
    return 'corona';
  }
  var REGION = {
    disc: ['the disc', 'chromosphere, about 6,000 to 10,000 K'], rim: ['the rim', 'spicules, about 10,000 K'], cloud: ['the hanging cloud', 'prominence, about 8,000 K'],
    flare: ['the bright knot', 'flare, above 10,000,000 K at its hottest'], loops: ['the loops', 'hot loops with cool rain falling through them'], corona: ['open sky', 'corona, about 1,000,000 K, invisible in this light']
  };

  /* ----- x-ray words ----- */
  var XS = [null,
    { n: 'Magnetism', say: '<b>Red and blue are the two poles of the field</b>, north and south, where it comes up through the surface. The streaks follow the field from one to the other. Everything in the picture takes its shape from this: the fur lies along it, the cloud rests in it, and the loops are it.', key: '<span><i class="sw" style="background:#f23828"></i>field pointing out</span><span><i class="sw" style="background:#1f5cf2"></i>field pointing in</span><span><i class="sw" style="background:#33e6d9"></i>loops above the edge</span>', note: 'The field here is invented to make the picture. On the real Sun it is measured at the surface, from the way it splits the light of iron atoms. Higher up it is mostly worked out from that.' },
    { n: 'Motion', say: '<b>Above the edge, blue is rising and red is falling.</b> The rim flickers as each jet climbs and drops in about ten minutes. The cloud drains slowly downwards. On the loops, blobs of cooled gas rain back to the surface. The disc is left grey.', key: '<span><i class="sw" style="background:#4088ff"></i>rising</span><span><i class="sw" style="background:#ff4d38"></i>falling</span><span><i class="sw" style="background:#777"></i>nearly still</span>', note: 'Astronomers measure motion towards or away from us from the Doppler shift, a small change in the colour of light from moving gas. Gas moving at 20 km/s shifts the red line by 0.044 nanometres. At the edge the gas moves across our view, so they follow it from one frame to the next instead.' },
    { n: 'Heat', say: '<b>The dark cloud is as cool as the chromosphere, and the empty sky around it is a hundred times hotter.</b> The chromosphere, the layer on the disc, is 6,000 to 10,000 K. The cloud is about 8,000 K. The corona around it is about a million. The flare loops pass ten million.', grad: 'linear-gradient(90deg,#210047,#5900b7 10%,#7e00d3 20%,#8c0084 30%,#b00368 40%,#d93343 50%,#ff630e 60%,#ff9400 70%,#ffc41a 80%,#fff566 90%,#ffffb3)', gl: ['4,000 K', '280,000 K', '20,000,000 K'], note: 'A sketch from textbook temperatures for each kind of region. Nothing here was measured.' },
    { n: 'X-rays', say: '<b>This is roughly what a real X-ray telescope sees.</b> Gas has to be hotter than about a million degrees to glow in X-rays. So the surface goes dark and the cloud vanishes. The corona glows faintly and the flare loops blaze.', grad: 'linear-gradient(90deg,#000,#16303f,#59bfff,#fff)', gl: ['no X-rays', '', 'bright'], note: 'A sketch. Press Release the stress and watch the loops light up, then fade over about an hour of Sun time.' },
    { n: 'Depth', say: '<b>Brighter green means a longer path through the red-glowing layer.</b> Looking straight down you cross 2,000 km of it. At the edge you look along it for more than 100,000 km. That is the main reason the rim is a bright line.', grad: 'linear-gradient(90deg,#05100f,#1c6e57,#4dffbf)', gl: ['0 km', '26,000 km', fmt(pathLengthKm(0)) + ' km'], note: 'Computed exactly from the geometry of a 2,000 km shell on a ball 695,700 km in radius.' },
    { n: 'Scale', say: '<b>The blue dot is the Earth, drawn to scale.</b> The jets on the rim are about half as tall as the Earth is wide. The tallest come close. The bright body of the hanging cloud is about 115,000 km long, nine Earths. Its faint top reaches about 185,000 km, nearly fifteen Earths. The Earth is drawn here only for size. It is really 150 million km away, about 108 times the width of the whole Sun.', note: 'Sizes follow from the circle fitted to the Sun’s edge and the Sun’s radius of 695,700 km.' }
  ];
  function xWords() {
    var el = $('xSay'), x = XS[st.xray];
    if (st.still) { el.innerHTML = '<p class="say">The X-ray layers need the live picture, which this browser cannot draw.</p>'; return; }
    if (!x) { el.innerHTML = '<p class="say">Choose a layer. A round lens appears on the picture. Drag it, or tap where you want it. Inside the lens the picture is replaced by what is going on underneath.</p>'; return; }
    var h = '<p class="say">' + x.say + '</p>';
    if (x.key) h += '<div class="key">' + x.key + '</div>';
    if (x.grad) h += '<div class="grad" style="background:' + x.grad + '"></div><div class="gradl"><span>' + x.gl[0] + '</span><span>' + x.gl[1] + '</span><span>' + x.gl[2] + '</span></div>';
    h += '<p class="say" style="color:var(--soft);font-size:14.5px">' + x.note + '</p>'; el.innerHTML = h;
  }
  function setXray(n, mode) {
    n = n >= 1 && n <= 6 && !st.still ? Math.floor(n) : 0;   // a layer that does not exist, or a still picture, means no layer
    if (mode === 'lens' || mode === 'full') st.xmode = mode; st.xray = n;
    document.querySelectorAll('.layers .btn[data-x]').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.x === n ? 'true' : 'false'); });
    $('xLens').setAttribute('aria-pressed', st.xmode === 'lens' ? 'true' : 'false'); $('xFull').setAttribute('aria-pressed', st.xmode === 'full' ? 'true' : 'false');
    $('bX').setAttribute('aria-pressed', n ? 'true' : 'false');
    pic.classList.toggle('lens', !!n && n !== 6 && st.xmode === 'lens');
    xWords(); dirty = true;
  }

  /* ----- darkroom ----- */
  function darkWords() {
    var a = st.neg ? 'The disc is printed as a negative, so the dark fibrils show bright and the faint cloud beyond the edge is turned up.' : 'True light. The disc is bright, the fibrils are dark, the sky is black and the cloud is as faint as it really is.';
    var b = st.colour === 3 ? ' No colour: this is what the black and white camera recorded.' : ' The colour is a choice. The real light is one deep red.';
    var c = !TIERS[st.tier].see ? ' The Lite version leaves out the shimmer of the Earth’s air.' : st.air ? ' The slight shimmer stands for the Earth’s air. Shimmer like this in the clip is one sign it was taken from the ground.' : ' With the air switched off the picture holds still, as it would from space.';
    $('dSay').textContent = st.still ? 'The darkroom needs the live picture, which this browser cannot draw.' : a + b + c;
    $('dNeg').setAttribute('aria-pressed', st.neg ? 'true' : 'false'); $('dAir').setAttribute('aria-pressed', st.air ? 'true' : 'false');
    document.querySelectorAll('[data-c]').forEach(function (b2) { b2.setAttribute('aria-pressed', +b2.dataset.c === st.colour ? 'true' : 'false'); });
  }
  function applyDark() { var s = SHOTS[st.shot]; st.procT = [st.neg ? 1 : 0, s.proc[1], st.colour, st.neg ? (s.proc[0] ? s.proc[3] : .34) : .07]; st.seeT = st.air ? s.see : 0; darkWords(); dirty = true; }
  var SHOTSAY = { limb: 'The edge. The disc as a negative, a flare on the rim and a cloud hanging beside it.', fibrils: 'The fur. A sharper print, lower down. The dark patches are bright on the real Sun. They mark places where the magnetic field is bunched together.', loops: 'True light. Close in on the bright knot, with nothing inverted. Rain falls along the loops.' };
  function setShot(name, quiet) {
    st.shot = name; var s = SHOTS[name]; st.camT = shotCam(name); st.user = { dx: 0, dy: 0, zoom: 1 };
    st.neg = !!s.proc[0]; st.colour = s.proc[2]; st.air = true;
    st.lens = name === 'limb' ? [.43, .47] : name === 'fibrils' ? [.19, .86] : [.30, .335];
    ['limb', 'fibrils', 'loops'].forEach(function (k) { $('s-' + k).setAttribute('aria-pressed', k === name ? 'true' : 'false'); });
    applyDark(); if (reduce || quiet) { st.cam = shotCam(name); st.proc = st.procT.slice(); st.see = st.seeT; }
    if (!quiet) toast(SHOTSAY[name]);
  }
  st.camT = shotCam('limb');

  var snd = null;                                          // the Listen tab, once it is attached
  var toastT = 0;
  function toast(msg, ms) { var t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, ms || 3600); }

  /* ----- which version can this machine draw? ----- */
  var COST = [.42, .7, 1];
  function pixelsFor(t) { var T = TIERS[t], d = Math.min(window.devicePixelRatio || 1, T.dpr) * T.px; return Math.min(3.4e6, view.w * d * view.h * d); }
  function pickAuto() {
    var guess = Math.min(guessTier(R.info), R.maxTier), t;
    if (!R.build(guess)) return -1;
    st.trialRaw = R.trial(); st.trialTier = guess;         // what was timed (ms per megapixel), and the version it was timed in
    st.trial = st.trialRaw / COST[guess];                  // an estimate of the cost at Full, from the assumed ratios in COST
    for (t = 2; t > 0; t--) { if (st.trial * COST[t] * pixelsFor(t) / 1e6 < 13) break; }
    return Math.min(t, R.maxTier);
  }
  function tierWords() {
    var T = TIERS[st.tier], w = st.still ? 'Still' : T.name;
    var tr = st.trialRaw < 0 ? '' : ' The trial drawing, done in the ' + TIERS[st.trialTier].name + ' version, took ' + (st.trialRaw >= .05 ? st.trialRaw.toFixed(1) : 'under 0.1') + ' thousandths of a second for each million pixels' + (R.info ? ' on “' + R.info.replace(/ANGLE \(|\)$/g, '').slice(0, 70) + '”' : '') + '.';
    var why = st.still ? 'This browser cannot draw with the graphics chip, so one still picture was worked out instead. The version buttons are switched off.' :
      (st.auto ? 'Chosen for this device: ' : 'Chosen by you: ') + w + '.' + tr + ' Now drawing ' + fmt(R.pixels) + ' pixels a frame' + (st.quality < .99 ? ', trimmed to ' + Math.round(st.quality * st.quality * 100) + '% of the pixels to keep it smooth.' : '.');
    SunSound.setTier(st.still ? 2 : st.tier);                 // the sound follows the version drawn, and its own trial. With a still picture only the sound trial decides.
    if (snd) why += snd.trialWords();
    $('qSay').textContent = why; $('devSay').textContent = why;
    document.querySelectorAll('[data-q]').forEach(function (b) { b.setAttribute('aria-pressed', !st.still && (st.auto ? -1 : st.tier) === +b.dataset.q ? 'true' : 'false'); });
    $('dAir').disabled = st.still || !T.see; darkWords();    // Lite draws no shimmer, so its button is switched off and the words say so
  }
  function setTier(t, auto) {
    if (lost || st.still) return; st.auto = auto; if (!R.ok) return;
    if (auto) { measure(); t = pickAuto(); if (t < 0) { noGL(); return; } st.autoTier = t; st.raised = false; }
    else t = Math.min(clamp(Math.round(+t) || 0, 0, 2), R.maxTier);
    st.tier = t; st.quality = 1; if (!R.build(t)) { noGL(); return; }
    resize(); tierWords(); dirty = true;
  }

  /* ----- the still picture, for browsers with no WebGL: a shortened set of the same rules, on the processor ----- */
  var stillDone = false, KEYHINT = ' Arrow keys move the X-ray lens when a layer is on.';
  function noGL() {
    if (stillDone) return; stillDone = true; st.still = true; if (st.full) setFull(false);
    setXray(0); tierWords();
    document.querySelectorAll('.layers .btn[data-x], #xLens, #xFull, #xOff, [data-q], #dNeg, #dAir, [data-c]').forEach(function (b) { b.disabled = true; });
    $('bX').hidden = true; $('bFull').hidden = true; document.querySelector('.chrome.bl').hidden = true;
    ['goLook', 'goX', 'goIn'].forEach(function (k) { $(k).disabled = true; }); $('goLookSay').textContent = 'This browser shows one still shot, so there is no next one.';
    /* a canvas that has given out a WebGL context cannot give a 2D one, so the still goes on a fresh canvas */
    var W = 180, H = 320, c = document.createElement('canvas'), ctx = null; c.width = W; c.height = H; try { ctx = c.getContext('2d'); } catch (e) { }
    if (!ctx) { $('fail').style.display = 'grid'; return; }
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', (glc.getAttribute('aria-label') || '').replace(KEYHINT, '').replace('A live drawing', 'A still drawing'));
    glc.parentNode.insertBefore(c, glc); glc.style.display = 'none'; if ($('grip')) $('grip').style.display = 'none';
    var img = ctx.createImageData(W, H), d = img.data, ramp = RAMPS[0];
    function hash(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
    function vn(x, y) { var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); return (hash(i, j) * (1 - fx) + hash(i + 1, j) * fx) * (1 - fy) + (hash(i, j + 1) * (1 - fx) + hash(i + 1, j + 1) * fx) * fy; }
    function colour(I, o) { I = clamp(I, 0, 1); var k = 0; while (k < ramp.length - 2 && ramp[k + 1][0] < I) k++; var a = ramp[k], b = ramp[k + 1], t = clamp((I - a[0]) / (b[0] - a[0]), 0, 1); for (var cc = 0; cc < 3; cc++) d[o + cc] = a[cc + 1] + (b[cc + 1] - a[cc + 1]) * t; d[o + 3] = 255; }
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var px = (x + .5) / H, py = (y + .5) / H, lc = limbCoords(px, py), h = lc[1], I;
      if (h < 0) { var r = 1 + h, mu = Math.sqrt(Math.max(1e-4, 1 - r * r)), lon = Math.atan2((px - K.SUNC[0]) / K.SUNR, mu), g = vn(lon * 150, py * 190) * .6 + vn(lon * 330, py * 420) * .5; I = .155 * Math.pow(Math.max(mu, .045), -.668) * (.75 + .5 * g) * clamp(.5 + .75 * py, .42, 1.3); I = I + (.89 - I) * Math.pow(clamp((h + .0085) / .0075, 0, 1), 2.2); }
      else { I = .37 * (.635 + .2 * Math.exp(-h / .15) + .165 * Math.exp(-h / .014)); I += (.9 - I) * Math.exp(-Math.pow(h / .003, 1.6)); var rg = region(px, py); if (rg === 'cloud') I += .3 * vn(px * 160, py * 60) * vn(px * 60, py * 40); if (rg === 'flare') I = 1; }
      colour(I, (y * W + x) * 4);
    }
    ctx.putImageData(img, 0, 0); c.style.imageRendering = 'auto'; $('scaleTxt').textContent = 'A still picture. This browser cannot run the live one.';
  }

  /* ----- sizing ----- */
  var dirty = true, ovDpr = 1, lost = false;               // lost: the browser has taken the WebGL context away for now
  function resize() { measure(); if (st.still || !R.ok || !R.T || lost) return; R.resize(view.w, view.h, st.quality); ovDpr = Math.min(window.devicePixelRatio || 1, 2); var w = Math.round(view.w * ovDpr), h = Math.round(view.h * ovDpr); if (ov.width !== w || ov.height !== h) { ov.width = w; ov.height = h; } dirty = true; tierWords(); }

  /* ----- overlay: labels and the scale layer ----- */
  var ox = ov.getContext('2d');
  /* Labels are queued while the layer is drawn and printed afterwards, whole or not at all: half a label is worse than none.
     A label is dropped when the thing it names is out of the frame (or outside the lens), or when it would sit on another label.
     It is moved clear of the buttons and the caption. keep: always print (the name over the lens). */
  var labQ = [], chromeEls = null;
  function label(txt, x, y, col, size, align, keep) { labQ.push([txt, x, y, col, size || 13, align || 'left', !!keep]); }
  function hit(a, b) { return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }
  function flushLabels(lensOn, L, rad) {
    var q = labQ; labQ = []; if (!q.length) return;
    if (!chromeEls) chromeEls = [$('scaleTxt')].concat([].slice.call(stage.querySelectorAll('.chrome > *')));
    var pr = pic.getBoundingClientRect(), busy = [], placed = [], m = 6 * ovDpr;
    chromeEls.forEach(function (el) { if (!el) return; var r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0) busy.push([(r.left - pr.left - 3) * ovDpr, (r.top - pr.top - 3) * ovDpr, (r.right - pr.left + 3) * ovDpr, (r.bottom - pr.top + 3) * ovDpr]); });
    q.sort(function (a, b) { return (b[6] ? 1 : 0) - (a[6] ? 1 : 0); });
    q.forEach(function (o) {
      var txt = o[0], x = o[1], y = o[2], fs = o[4] * ovDpr, keep = o[6];
      if (!keep) { if (x < 0 || x > view.w || y < 0 || y > view.h) return; if (lensOn && Math.hypot(x - L[0], y - L[1]) > rad) return; }
      ox.font = '600 ' + fs + 'px "Source Serif 4",Georgia,serif'; ox.textAlign = o[5]; ox.lineJoin = 'round'; ox.lineWidth = 3.4 * ovDpr; ox.strokeStyle = 'rgba(2,3,4,.82)';
      var tw = ox.measureText(txt).width, X = x * ovDpr, Y = y * ovDpr; if (tw + 2 * m > ov.width && !keep) return;
      if (o[5] === 'left') X = Math.max(m, Math.min(X, ov.width - tw - m)); else if (o[5] === 'right') X = Math.max(tw + m, Math.min(X, ov.width - m)); else X = Math.max(tw / 2 + m, Math.min(X, ov.width - tw / 2 - m));
      Y = Math.max(fs + m, Math.min(Y, ov.height - m));
      var x0 = o[5] === 'left' ? X : o[5] === 'right' ? X - tw : X - tw / 2, box = function () { return [x0, Y - fs, x0 + tw, Y + .25 * fs]; }, bx = box(), i, tries = 0;
      for (i = 0; i < busy.length && tries < 4; i++) if (hit(bx, busy[i])) { Y = busy[i][1] + busy[i][3] < ov.height ? busy[i][3] + fs + 1 : busy[i][1] - .25 * fs - 1; bx = box(); tries++; i = -1; }   // below a thing in the top half, above a thing in the bottom half
      if (!keep) { if (bx[1] < 0 || bx[3] > ov.height) return; for (i = 0; i < busy.length; i++) if (hit(bx, busy[i])) return; for (i = 0; i < placed.length; i++) if (hit(bx, placed[i])) return; }
      placed.push(bx); ox.strokeText(txt, X, Y); ox.fillStyle = o[3] || 'rgba(241,238,233,.95)'; ox.fillText(txt, X, Y);
    });
  }
  function at(p) { return toScreen(p[0], p[1]); }
  function drawOverlay() {
    ox.clearRect(0, 0, ov.width, ov.height); labQ = []; if (!st.xray) return;
    var lensOn = st.xmode === 'lens' && st.xray !== 6, L = at(st.lens), rad = lensRadius() / view.scale * view.h;
    ox.save();
    if (lensOn) { ox.beginPath(); ox.arc(L[0] * ovDpr, L[1] * ovDpr, rad * ovDpr, 0, 7); ox.clip(); }
    var unit = view.h / view.scale;                        // css pixels per picture height
    if (st.xray === 6) {
      var er = K.EARTH_KM / K.KM_PER_UNIT / 2 * unit;      // Earth radius in css px
      var e = at([.36, .36]), g = ox.createRadialGradient((e[0] - er * .3) * ovDpr, (e[1] - er * .3) * ovDpr, 0, e[0] * ovDpr, e[1] * ovDpr, er * ovDpr);
      g.addColorStop(0, '#cfe9ff'); g.addColorStop(.6, '#3f7fd6'); g.addColorStop(1, '#173a78');
      ox.fillStyle = g; ox.beginPath(); ox.arc(e[0] * ovDpr, e[1] * ovDpr, Math.max(er, 1.5) * ovDpr, 0, 7); ox.fill(); ox.strokeStyle = 'rgba(255,255,255,.9)'; ox.lineWidth = 1 * ovDpr; ox.stroke();
      if (e[0] + er + 8 + 130 < view.w) label('The Earth, to scale', e[0] + er + 8, e[1] + 4, '#cfe9ff'); else label('The Earth, to scale', e[0] - er - 8, e[1] + 4, '#cfe9ff', 13, 'right');   // on a narrow picture the words go to the left, so they do not cover the Earth
      // a ruler beside the cloud: nine Earths
      var a = at([.492, .588]), b = at([.492, .588 - 9 * K.EARTH_KM / K.KM_PER_UNIT]);
      ox.strokeStyle = 'rgba(241,238,233,.9)'; ox.lineWidth = 1.5 * ovDpr; ox.beginPath(); ox.moveTo(a[0] * ovDpr, a[1] * ovDpr); ox.lineTo(b[0] * ovDpr, b[1] * ovDpr);
      for (var i = 0; i <= 9; i++) { var tx = a[0] + (b[0] - a[0]) * i / 9, ty = a[1] + (b[1] - a[1]) * i / 9, nx = (b[1] - a[1]), ny = -(b[0] - a[0]), nl = Math.hypot(nx, ny) || 1; ox.moveTo(tx * ovDpr, ty * ovDpr); ox.lineTo((tx + nx / nl * 6) * ovDpr, (ty + ny / nl * 6) * ovDpr); } ox.stroke();
      label('9 Earths', (a[0] + b[0]) / 2 + 12, (a[1] + b[1]) / 2, null, 13);
      var j = at(limbPoint(-.26, .012)); label('jets: 4,000 to 10,000 km', j[0] + 10, j[1], null, 13);
      var f = at(limbPoint(K.KERN, .03)); label('knot: about 10,000 km across', f[0] + 12, f[1] - 6, null, 13);
    } else if (st.xray === 1) {
      // hammock lines through the cloud: the field sags under its weight (a sketch after Kippenhahn and Schlüter)
      ox.strokeStyle = 'rgba(80,235,225,.85)'; ox.lineWidth = 1.3 * ovDpr;
      for (var k = 0; k < 5; k++) { var cy = .50 - k * .045, cx = .44 - k * .002; ox.beginPath(); for (var q = -1; q <= 1.001; q += .1) { var pt = at([cx + q * .07, cy - .018 * q * q]); if (q === -1) ox.moveTo(pt[0] * ovDpr, pt[1] * ovDpr); else ox.lineTo(pt[0] * ovDpr, pt[1] * ovDpr); } ox.stroke(); }
      var c1 = at([.515, .40]); label('the field sags like a hammock', c1[0] - 4, c1[1], '#8ff0e8', 12.5);
    } else if (st.xray === 2) {
      var c2 = at([.47, .52]); label('draining at 4 to 11 km/s', c2[0], c2[1], '#ffb0a0', 12.5);
      var shown = 0; model.blobs.forEach(function (bb) { if (shown > 3 || Math.abs(bb.v) * K.KMS < 12) return; var Lp = LOOPS[bb.loop], th = Lp[0] - bb.s * Lp[1], p = at(limbPoint(th, loopH(Lp, bb.s))); label(Math.round(Math.abs(bb.v) * K.KMS) + ' km/s', p[0] + 8, p[1] - 6, '#ffb0a0', 12.5); shown++; });
    } else if (st.xray === 3) {
      var a3 = at([.47, .30]); label('1,000,000 K', a3[0], a3[1], '#fff2c8'); var b3 = at([.44, .47]); label('8,000 K', b3[0] + 14, b3[1], '#f0b0ff');
      var d3 = at(limbPoint(K.KERN, .012)); label('10,000,000 K', d3[0] + 14, d3[1] - 8, '#fff'); var e3 = at([.12, .62]); label('about 10,000 K', e3[0], e3[1], '#f0b0ff');
    } else if (st.xray === 4) {
      var a4 = at([.46, .47]); label('the cloud is too cool to show', a4[0] - 30, a4[1], '#bfe6ff', 12.5);
    } else if (st.xray === 5) {
      var a5 = at(limbPoint(-.2, .0)); label(fmt(pathLengthKm(0)) + ' km', a5[0] + 10, a5[1], '#aaffdd'); var b5p = [.1, .6], b5 = at(b5p); label(fmt(pathLengthKm(limbCoords(b5p[0], b5p[1])[1])) + ' km', b5[0], b5[1], '#aaffdd', 12.5);
    }
    ox.restore();
    if (lensOn) label(XS[st.xray].n, L[0], L[1] - rad - 8, null, 13, 'center', true);
    flushLabels(lensOn, L, rad);
  }

  /* ----- charts ----- */
  var GOLD = '#e7c75a', GREEN = '#7fd6a4', RED = '#ff8a66', BLUE = '#8fc4ff', INKC = 'rgba(241,238,233,.92)', DIMC = 'rgba(241,238,233,.62)', FAINT = 'rgba(241,238,233,.16)';
  function chart(id) { var c = $(id), d = Math.min(window.devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight; if (!w) return null; if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } var g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.font = '600 12px "Source Serif 4",Georgia,serif'; g.lineJoin = 'round'; return { g: g, w: w, h: h, l: 44, r: 10, t: 12, b: 24 }; }
  function axes(c, xl, yl, xt, yt) { var g = c.g; g.strokeStyle = FAINT; g.lineWidth = 1; g.fillStyle = DIMC; g.textAlign = 'right'; yt.forEach(function (t) { g.beginPath(); g.moveTo(c.l, t[0]); g.lineTo(c.w - c.r, t[0]); g.stroke(); g.fillText(t[1], c.l - 5, t[0] + 4); }); var xw = g.measureText(xl).width + 46; g.textAlign = 'center'; xt.forEach(function (t) { if (t[0] < c.w - c.r - xw) g.fillText(t[1], t[0], c.h - 7); }); g.textAlign = 'left'; g.fillStyle = INKC; g.fillText(yl, c.l + 4, c.t + 4); g.textAlign = 'right'; g.fillText(xl, c.w - c.r, c.h - 7); }
  function drawCharts() {
    if ($('p-inst').hidden) return;
    var c = chart('g1'), g, i;
    if (c) {
      g = c.g; var span = 360, t1 = model.t, t0 = t1 - span, X = function (t) { return c.l + (t - t0) / span * (c.w - c.l - c.r); }, ymax = 3.4, Y = function (v) { return c.h - c.b - v / ymax * (c.h - c.b - c.t); };
      axes(c, 'hours of Sun time', 'stored stress', [[X(t1 - 300), '5 h ago'], [X(t1 - 180), '3 h ago'], [X(t1 - 60), '1 h ago']], [[Y(0), '0'], [Y(1), '1'], [Y(2), '2'], [Y(3), '3']]);
      g.setLineDash([5, 4]); g.strokeStyle = RED; g.lineWidth = 1.2; g.beginPath(); var first = true; model.history.forEach(function (p) { if (p.t < t0) return; if (first) { g.moveTo(X(p.t), Y(p.Cs)); first = false; } else g.lineTo(X(p.t), Y(p.Cs)); }); g.lineTo(X(t1), Y(model.Cstar)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = GOLD; g.lineWidth = 2; g.beginPath(); first = true; var prev = 0; model.history.forEach(function (p) { if (p.t < t0) return; if (first) { g.moveTo(X(p.t), Y(p.C)); first = false; } else { if (p.C < prev) g.lineTo(X(p.t), Y(prev + (p.C - prev) * 0)); g.lineTo(X(p.t), Y(p.C)); } prev = p.C; }); g.lineTo(X(t1), Y(model.C)); g.stroke();
      model.flares.forEach(function (f) { if (f.t < t0) return; g.fillStyle = f.forced ? BLUE : '#fff'; g.beginPath(); g.arc(X(f.t), Y(f.size), 3.2, 0, 7); g.fill(); });
      g.fillStyle = RED; g.textAlign = 'right'; g.fillText('threshold', c.w - c.r - 2, Y(model.Cstar) - 5);
    }
    c = chart('g2');
    if (c) {
      g = c.g; var sp = 24, tA = model.t - sp, X2 = function (t) { return c.l + (t - tA) / sp * (c.w - c.l - c.r); }, ym = 16000, Y2 = function (v) { return c.h - c.b - v / ym * (c.h - c.b - c.t); };
      axes(c, 'minutes of Sun time', 'height, km', [[X2(model.t - 20), '20 min ago'], [X2(model.t - 10), '10 min ago']], [[Y2(0), '0'], [Y2(5000), '5,000'], [Y2(10000), '10,000'], [Y2(15000), '15,000']]);
      g.setLineDash([5, 4]); g.strokeStyle = BLUE; g.lineWidth = 1.2; g.beginPath(); g.moveTo(c.l, Y2(K.EARTH_KM)); g.lineTo(c.w - c.r, Y2(K.EARTH_KM)); g.stroke(); g.setLineDash([]); g.fillStyle = BLUE; g.textAlign = 'right'; g.fillText('width of the Earth', c.w - c.r - 2, Y2(K.EARTH_KM) - 5);
      var cols = [GOLD, GREEN, RED, '#fff', '#d9a6ff'];
      for (i = 0; i < 5; i++) { g.strokeStyle = cols[i]; g.lineWidth = 1.8; g.beginPath(); for (var k = 0; k <= 120; k++) { var t = tA + sp * k / 120, y = Y2(model.spicH(i, t)); if (k) g.lineTo(X2(t), y); else g.moveTo(X2(t), y); } g.stroke(); g.fillStyle = cols[i]; g.beginPath(); g.arc(X2(model.t), Y2(model.spicH(i, model.t)), 3, 0, 7); g.fill(); }
    }
    c = chart('g3');
    if (c) {
      g = c.g; var hm = 40000, vm = 180, X3 = function (h) { return c.l + h / hm * (c.w - c.l - c.r); }, Y3 = function (v) { return c.h - c.b - v / vm * (c.h - c.b - c.t); };
      axes(c, 'height fallen from, km', 'speed, km/s', [[X3(10000), '10,000'], [X3(20000), '20,000'], [X3(30000), '30,000']], [[Y3(0), '0'], [Y3(50), '50'], [Y3(100), '100'], [Y3(150), '150']]);
      g.strokeStyle = RED; g.lineWidth = 1.6; g.beginPath(); for (i = 0; i <= 80; i++) { var hh = hm * i / 80, v = Math.sqrt(2 * K.G * hh * 1000) / 1000; if (i) g.lineTo(X3(hh), Y3(v)); else g.moveTo(X3(hh), Y3(v)); } g.stroke(); g.fillStyle = RED; g.textAlign = 'right'; g.fillText('a dropped stone', X3(15500) - 4, Y3(Math.sqrt(2 * K.G * 15500 * 1000) / 1000) - 8);   // ends where the curve is, so the rising curve does not strike it through
      g.fillStyle = GOLD; model.landed.forEach(function (p) { g.beginPath(); g.arc(X3(p.h0), Y3(p.v), 3, 0, 7); g.fill(); });
      g.fillStyle = 'rgba(231,199,90,.45)'; model.blobs.forEach(function (bb) { g.beginPath(); g.arc(X3(bb.h0), Y3(Math.abs(bb.v) * K.KMS), 2.5, 0, 7); g.fill(); });
    }
  }

  /* ----- live numbers ----- */
  function sunClock(m) { var h = Math.floor(m / 60); return (h ? fmt(h) + ' h ' : '') + Math.floor(m % 60) + ' min'; }
  var t0min = model.t;
  function numbers() {
    var kB = 1.380649e-23, mH = 1.67356e-27, H = function (T, mu) { return kB * T / (mu * mH * K.G) / 1000; };
    var sh = K.SHELL_KM, Lrim = pathLengthKm(0);
    $('e1').textContent = 'R = ' + fmt(K.RSUN_KM) + ' km, h = ' + fmt(sh) + ' km. Sideways path at the rim: ' + fmt(Lrim) + ' km, ' + Math.round(Lrim / sh) + ' times the path straight down.';
    var S = .10, tau = 1.7; $('e2').textContent = 'A worked example: S = ' + S.toFixed(2) + ' of the disc’s brightness. A cloud of τ = ' + tau + ' on the disc: I = ' + (Math.exp(-tau) + S * (1 - Math.exp(-tau))).toFixed(2) + ', dark. The same cloud beyond the edge: I = ' + (S * (1 - Math.exp(-tau))).toFixed(2) + ', the only light there.';
    $('e3').textContent = 'The gold jet on the chart now: v₀ = ' + Math.round(model.spicV0(0)) + ' km/s, a = ' + Math.round(model.spicDecel(0)) + ' m/s², top at ' + fmt(model.spic[0].hm * K.RSUN_KM) + ' km, height now ' + fmt(model.spicH(0, model.t)) + ' km. Average climbing speed ' + Math.round(model.spicV0(0) / 2) + ' km/s.';
    var best = null; model.blobs.forEach(function (b) { if (!best || Math.abs(b.v) > Math.abs(best.v)) best = b; });
    $('e4').textContent = 't_d = 8 minutes. Blobs in flight: ' + model.blobs.length + (best ? '. Fastest now: ' + Math.round(Math.abs(best.v) * K.KMS) + ' km/s, from ' + fmt(best.h0) + ' km up. A stone dropped from there would land at ' + Math.round(Math.sqrt(2 * K.G * best.h0 * 1000) / 1000) + ' km/s.' : '.');
    $('e5').textContent = 'At 6,000 K: ' + fmt(H(6000, 1.3)) + ' km. At 10,000 K: ' + fmt(H(1e4, 1.3)) + ' km. At 1,000,000 K: ' + fmt(H(1e6, .6)) + ' km. The cool layer is a skin. The hot corona is vast.';
    var lf = model.flares[model.flares.length - 1];
    $('e6').textContent = 'C = ' + model.C.toFixed(2) + ', threshold C* = ' + model.Cstar.toFixed(2) + ', rate L = ' + model.rate.toFixed(4) + ' a minute. Flares so far: ' + model.flares.length + (lf ? ', the last of size ' + lf.size.toFixed(2) + ', ' + sunClock(model.t - lf.t) + ' ago.' : '.');
    var fpsNow = st.still || st.paused ? 0 : st.fps;         // nothing is drawn while paused; 0 with frames coming means not measured yet
    var pps = R.pixels * fpsNow;
    $('strip').innerHTML = '<dt>Version drawn</dt><dd>' + (st.still ? 'Still' : TIERS[st.tier].name + (st.auto ? ' (auto)' : '')) + '</dd><dt>Frames each second</dt><dd>' + (st.still || st.paused ? '0' : fpsNow ? Math.round(fpsNow) : 'measuring') + '</dd><dt>Stress stored (model)</dt><dd>' + Math.round(100 * model.C / model.Cstar) + '% of the threshold</dd><dt>Flares since you arrived</dt><dd>' + model.flares.filter(function (f) { return f.t > t0min; }).length + '</dd>'
      + '<dt>Frames drawn since you arrived</dt><dd id="cFrames">' + fmt(st.frames) + '</dd><dt>Pixels worked out each second</dt><dd id="cPix">' + (!pps ? '0' : pps > 1e6 ? (pps / 1e6).toFixed(1) + ' million' : fmt(pps / 1e3) + ' thousand') + '</dd><dt>Time gone by on the Sun</dt><dd id="cSun">' + sunClock(model.t - t0min) + '</dd>';
    $('scaleTxt').textContent = st.still ? $('scaleTxt').textContent : SHOTS[st.shot].name + ' · frame ' + fmt(view.scale * K.KM_PER_UNIT / 1000) + ',000 km tall';
    if (st.xray) {
      var lc = limbCoords(st.lens[0], st.lens[1]), hk = lc[1] * K.RSUN_KM, rg = REGION[region(st.lens[0], st.lens[1])];
      var rows = '<dt>Under the lens</dt><dd>' + rg[0] + '</dd><dt>What is there</dt><dd>' + rg[1] + '</dd>';
      rows += hk >= 0 ? '<dt>Height above the edge</dt><dd>' + fmt(hk) + ' km, ' + (hk / K.EARTH_KM).toFixed(1) + ' Earths</dd>' : '<dt>Seen in from the edge</dt><dd>' + fmt(-hk) + ' km</dd>';
      rows += '<dt>Path through the red layer</dt><dd>' + fmt(pathLengthKm(lc[1])) + ' km</dd>';
      $('xRead').innerHTML = st.xmode === 'lens' && st.xray !== 6 ? rows : '';
    } else $('xRead').innerHTML = '';
  }

  /* ----- the loop ----- */
  var last = 0, shown = true, onscreen = true, raf = 0, acc = { n: 0, t: 0, slow: 0, fast: 0, min: 9, max: 0, up: 0 }, numT = 0, chartT = 0, gripCss = '';
  function approach(a, b, k, eps) { return Math.abs(b - a) < (eps || 1e-4) ? b : a + (b - a) * k; }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    var raw = last ? (now - last) / 1000 : 0, dt = last ? Math.min(.1, raw) : 1 / 60; last = now;   // raw: the true gap, for the frame counter
    var moving = !st.paused; if (!moving && !dirty && Math.abs(st.xAmt - (st.xray && st.xray !== 6 ? 1 : 0)) < .01) { tick(now); return; }
    st.wall += st.paused ? 0 : dt;
    if (moving) { model.step(dt * SPEEDS[st.speed]); SunSound.events(model.ev, model); model.ev.length = 0; }
    var k = reduce ? 1 : Math.min(1, dt * 3.2), C = st.cam, T = st.camT, settled = true;
    ['scale', 'roll'].forEach(function (p) { var n = approach(C[p], T[p], k); if (n !== T[p]) settled = false; C[p] = n; });
    for (var i = 0; i < 2; i++) { var n2 = approach(C.cen[i], T.cen[i], k); if (n2 !== T.cen[i]) settled = false; C.cen[i] = n2; }
    for (i = 0; i < 4; i++) { var n3 = approach(st.proc[i], st.procT[i], k); if (n3 !== st.procT[i]) settled = false; st.proc[i] = n3; }
    var see2 = approach(st.see, st.seeT, k); if (see2 !== st.seeT) settled = false; st.see = see2;   // so the air fades all the way even while paused
    var xt = st.xray && st.xray !== 6 ? 1 : 0; st.xAmt = reduce ? xt : approach(st.xAmt, xt, Math.min(1, dt * 6), .02); if (st.xAmt !== xt) settled = false;
    measure();
    if (grip && lensActive()) {                             // the grip sits on the lens: it is the only part of the picture that takes a drag when not stepped in
      var gp = at(st.lens), gr = Math.max(22, lensPx()), css = 'left:' + (gp[0] - gr).toFixed(1) + 'px;top:' + (gp[1] - gr).toFixed(1) + 'px;width:' + (2 * gr).toFixed(1) + 'px;height:' + (2 * gr).toFixed(1) + 'px';
      if (css !== gripCss) { gripCss = css; grip.style.cssText = css; }
    }
    if (!st.still && R.ok) {
      var o = cen(), full = st.xmode === 'full' ? st.xAmt : 0, lr = st.xmode === 'lens' ? lensRadius() * st.xAmt : 0;   // the lens grows from nothing and shrinks back to nothing
      R.frame({ cen: o, scale: view.scale, roll: C.roll, asp: view.asp, px: view.scale / glc.height, proc: st.proc, xray: st.xray && st.xray !== 6 ? st.xray : (st.lastX || 1), lens: [st.lens[0], st.lens[1], lr, full], time: model.t, model: model, see: st.see, grain: st.proc[0] > .5 ? .009 : .03, wall: st.wall });
      if (st.xray && st.xray !== 6) st.lastX = st.xray;
      st.frames++;
    }
    drawOverlay(); dirty = !settled;
    /* keep it smooth: if frames come slowly, draw fewer pixels, then a simpler version */
    if (raw > 0 && raw < 1) { acc.n++; acc.t += raw; if (raw > .026) acc.slow++; else if (raw < .0185) acc.fast++; if (raw < acc.min) acc.min = raw; if (raw > acc.max) acc.max = raw; }
    if (!st.fps && acc.n >= 12) st.fps = acc.n / acc.t;     // a first reading after 12 frames
    if (acc.n >= 90) {
      st.fps = acc.n / acc.t;
      /* every frame near 1/30 s and none much longer: the screen itself is held at 30 a second (a battery saver, say). Fewer pixels would not help, so do not trim. */
      var capped = acc.min > .030 && acc.max < .045;
      if (st.auto && !st.paused && !st.still && !lost && st.frames > 120) {
        if (acc.slow > 55 && !capped) { acc.up = 0; if (st.quality > .55) { st.quality *= .84; resize(); } else if (st.tier > 0) { st.tier--; st.quality = 1; if (!R.build(st.tier)) { noGL(); return; } resize(); } }
        else if (acc.fast > 85 && st.quality < .99) { acc.up = 0; st.quality = Math.min(1, st.quality * 1.08); resize(); }
        else if (acc.fast > 85 && st.tier < st.autoTier && !st.raised) { if (++acc.up >= 3) { acc.up = 0; st.raised = true; st.tier++; if (!R.build(st.tier)) { noGL(); return; } resize(); } }   // one step back up, once, after three fast spells
        else acc.up = 0;
      }
      acc.n = 0; acc.t = 0; acc.slow = 0; acc.fast = 0; acc.min = 9; acc.max = 0;
    }
    tick(now);
  }
  function tick(now) { if (now - numT > 450) { numT = now; numbers(); } if (now - chartT > 240) { chartT = now; drawCharts(); } }
  function run() { var on = shown && (onscreen || st.full) && !lost; if (on && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }

  /* ----- controls ----- */
  document.querySelectorAll('.layers .btn[data-x]').forEach(function (b) { b.addEventListener('click', function () { var n = +b.dataset.x; setXray(st.xray === n ? 0 : n); }); });
  $('xLens').addEventListener('click', function () { setXray(st.xray || 1, 'lens'); });
  $('xFull').addEventListener('click', function () { setXray(st.xray || 1, 'full'); });
  $('xOff').addEventListener('click', function () { setXray(0); });
  $('bX').addEventListener('click', function () { setXray(st.xray ? 0 : (st.lastX || 3)); if (st.xray) { tab('xray'); if (st.full) toast('X-ray: ' + XS[st.xray].n + '. Drag the lens. Open Dials for more.'); } });
  ['limb', 'fibrils', 'loops'].forEach(function (k) { $('s-' + k).addEventListener('click', function () { setShot(k); }); });
  $('dNeg').addEventListener('click', function () { st.neg = !st.neg; applyDark(); });
  $('dAir').addEventListener('click', function () { st.air = !st.air; applyDark(); });
  document.querySelectorAll('[data-c]').forEach(function (b) { b.addEventListener('click', function () { st.colour = +b.dataset.c; applyDark(); }); });
  $('spd').addEventListener('input', function () { st.speed = +this.value; $('spdTxt').textContent = SPEEDNAMES[st.speed]; if (snd) snd.refresh(); });
  /* Pause also silences the sound, and so does a hidden tab */
  function setPaused(p) { st.paused = !!p; var b = $('pause'); b.setAttribute('aria-pressed', st.paused ? 'true' : 'false'); b.textContent = st.paused ? 'Play' : 'Pause'; SunSound.setGate(!st.paused && shown); if (snd) snd.refresh(); }
  $('pause').addEventListener('click', function () { setPaused(!st.paused); });
  $('fire').addEventListener('click', function () { var cs = model.Cstar, s = model.release(true); toast(s ? 'Released at ' + Math.round(100 * s / cs) + '% of the threshold. A ' + (s < .4 ? 'small' : s < 1.2 ? 'middling' : 'large') + ' flare.' : 'Nothing stored yet. Wait a little.'); SunSound.events(model.ev, null); model.ev.length = 0; dirty = true; });   // the bell is rung now, even if the picture is out of view and the model is not being stepped
  document.querySelectorAll('[data-q]').forEach(function (b) { b.addEventListener('click', function () { var q = +b.dataset.q; if (q < 0) setTier(0, true); else setTier(q, false); }); });
  var TABS = ['xray', 'dark', 'inst', 'snd'];
  function tab(name) { if (TABS.indexOf(name) < 0) return; TABS.forEach(function (k) { var on = k === name; $('t-' + k).setAttribute('aria-selected', on ? 'true' : 'false'); $('p-' + k).hidden = !on; }); if (name === 'inst') drawCharts(); if (name === 'snd' && snd) snd.refresh(); }
  TABS.forEach(function (k) { $('t-' + k).addEventListener('click', function () { tab(k); }); });
  var lastFocus = null;
  function setDeck(open) { deck.classList.toggle('open', open); $('bDeck').setAttribute('aria-expanded', open ? 'true' : 'false'); }
  /* while stepped in, the page behind the picture cannot be reached by the keyboard or a screen reader */
  function hush(on) {
    for (var el = stage; el && el.parentNode && el !== document.body; el = el.parentNode) Array.prototype.forEach.call(el.parentNode.children, function (sib) { if (sib !== el && sib !== deck && !sib.contains(deck) && sib.tagName !== 'SCRIPT') sib.inert = on; });
    Array.prototype.forEach.call(stage.children, function (ch) { if (ch !== pic) ch.inert = on; });
  }
  function setFull(on) {
    on = !!on && !st.still; if (on === st.full) return;
    st.full = on; stage.classList.toggle('full', on); document.body.classList.toggle('lock', on); document.documentElement.classList.toggle('lock', on); document.documentElement.style.overflow = on ? 'hidden' : ''; hush(on); $('bFull').setAttribute('aria-pressed', on ? 'true' : 'false'); $('bFull').textContent = on ? 'Step out' : 'Step in';   // the page scrolls on html, so the lock has to sit there
    $('bDeck').hidden = !on; setDeck(!on); if (!on) st.user = { dx: 0, dy: 0, zoom: 1 };
    try { var de = document.documentElement; if (on && de.requestFullscreen && !QS.has('nofs')) de.requestFullscreen().catch(function () { }); else if (!on && document.fullscreenElement) document.exitFullscreen().catch(function () { }); } catch (e) { }
    if (on) { lastFocus = document.activeElement; $('bFull').focus(); } else { if (lastFocus && lastFocus !== document.body && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus(); lastFocus = null; }
    resize(); run(); if (on) toast('Drag to look around. Pinch or scroll to zoom. Dials opens the controls.', 4200);
  }
  $('bFull').addEventListener('click', function () { setFull(!st.full); });
  /* the four things to do, under the picture. Each does the same as the control it is named after. */
  function showPic() { if (stage.scrollIntoView) stage.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); }
  var ORDER = ['limb', 'fibrils', 'loops'];
  $('goLook').addEventListener('click', function () { setShot(ORDER[(ORDER.indexOf(st.shot) + 1) % 3]); showPic(); });
  $('goX').addEventListener('click', function () { if (!st.xray) setXray(st.lastX || 3); tab('xray'); showPic(); });
  $('goSnd').addEventListener('click', function () { var b = $('bSnd'); if (b.getAttribute('aria-pressed') !== 'true' && !b.disabled) b.click(); tab('snd'); if (deck.scrollIntoView) deck.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); });
  $('goIn').addEventListener('click', function () { setFull(true); });
  function shutDeck() { var had = deck.contains(document.activeElement); setDeck(false); if (st.full && had) $('bDeck').focus(); }
  $('bDeck').addEventListener('click', function () { setDeck(!deck.classList.contains('open')); });
  $('deckClose').addEventListener('click', shutDeck);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (st.full && deck.classList.contains('open')) shutDeck(); else if (st.full) setFull(false); } });
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && st.full) setFull(false); });

  /* pointer. Not stepped in: only the round grip on the lens takes a drag, and a tap on the picture moves the lens there,
     so a swipe up or down the picture still scrolls the page. Stepped in: a drag looks around unless it starts on the lens,
     and two fingers zoom. */
  var ptrs = new Map(), pinch = 0, lensPtr = null, lensOff = [0, 0], downAt = null, moved = 0, grip = $('grip');
  function lensActive() { return st.xray && st.xray !== 6 && st.xmode === 'lens'; }
  function lensPx() { return lensRadius() / view.scale * view.h; }                 // the lens radius in css pixels
  function rel(e) { var r = pic.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
  function clampUser() { var o = cen(); st.user.dx += clamp(o[0], -.3, 1.0) - o[0]; st.user.dy += clamp(o[1], -.15, 1.4) - o[1]; st.user.zoom = clamp(st.user.zoom, .3, 1.8); }
  function capture(el, e) { try { el.setPointerCapture(e.pointerId); } catch (_) { } }
  function onLens(e) { var L = at(st.lens), r = pic.getBoundingClientRect(); return Math.hypot(e.clientX - r.left - L[0], e.clientY - r.top - L[1]) < lensPx() * 1.15; }
  function lensDown(e, el) {
    if (st.still || !lensActive()) return false; var u = rel(e), L = at(st.lens);
    lensPtr = e.pointerId; lensOff = [L[0] / view.w - u[0], L[1] / view.h - u[1]]; moved = 99; capture(el, e); e.preventDefault(); return true;
  }
  function lensMove(e) { if (e.pointerId !== lensPtr) return false; var u = rel(e); st.lens = toPic(clamp(u[0] + lensOff[0], 0, 1), clamp(u[1] + lensOff[1], 0, 1)); dirty = true; return true; }
  function lensUp(e) { if (e.pointerId === lensPtr) lensPtr = null; }
  if (grip) { grip.addEventListener('pointerdown', function (e) { lensDown(e, grip); }); grip.addEventListener('pointermove', lensMove); grip.addEventListener('pointerup', lensUp); grip.addEventListener('pointercancel', lensUp); }
  glc.addEventListener('pointerdown', function (e) {
    if (st.still) return; downAt = [e.clientX, e.clientY]; moved = 0;
    if ((st.full || !grip) && lensActive() && onLens(e) && lensDown(e, glc)) return;   // with no grip in the page, the lens itself is the handle
    if (!st.full) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); capture(glc, e);
    if (ptrs.size === 2) { var a = Array.from(ptrs.values()); pinch = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); moved = 99; }
  });
  glc.addEventListener('pointermove', function (e) {
    if (lensMove(e)) return; var p = ptrs.get(e.pointerId); if (!p) return;
    if (downAt) moved = Math.max(moved, Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]));
    if (ptrs.size === 1) { var c = Math.cos(st.cam.roll), s = Math.sin(st.cam.roll), dx = -(e.clientX - p.x) / view.h * view.scale, dy = -(e.clientY - p.y) / view.h * view.scale; st.user.dx += c * dx + s * dy; st.user.dy += -s * dx + c * dy; }
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2) { var a = Array.from(ptrs.values()), d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); if (pinch > 0 && d > 0) st.user.zoom *= pinch / d; pinch = d; }
    clampUser(); dirty = true;
  });
  function up(e) { lensUp(e); ptrs.delete(e.pointerId); pinch = 0; }
  glc.addEventListener('pointerup', up); glc.addEventListener('pointercancel', up);
  /* a tap or click that did not travel: the lens jumps there */
  glc.addEventListener('click', function (e) {
    if (st.still || !lensActive() || moved > 8 || (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 8)) return;
    var u = rel(e); st.lens = toPic(clamp(u[0], 0, 1), clamp(u[1], 0, 1)); dirty = true;
  });
  pic.addEventListener('wheel', function (e) { if (!st.full) return; e.preventDefault(); st.user.zoom *= Math.exp(e.deltaY * .0012); clampUser(); dirty = true; }, { passive: false });
  glc.tabIndex = 0;
  if ((glc.getAttribute('aria-label') || '').indexOf('Arrow keys') < 0) glc.setAttribute('aria-label', (glc.getAttribute('aria-label') || '') + KEYHINT);
  /* arrows move the lens when a lens is on. Shift and arrows, or arrows with no lens, look around when stepped in. */
  document.addEventListener('keydown', function (e) {
    var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || st.still || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target !== glc && !(st.full && !deck.contains(e.target))) return;       // on the picture, or anywhere but the controls when stepped in
    var s = .03 * view.scale, c = Math.cos(st.cam.roll), sn = Math.sin(st.cam.roll), v = [(c * d[0] + sn * d[1]) * s, (-sn * d[0] + c * d[1]) * s];
    if (lensActive() && !e.shiftKey) { var u = toScreen(st.lens[0] + v[0], st.lens[1] + v[1]); st.lens = toPic(clamp(u[0] / view.w, 0, 1), clamp(u[1] / view.h, 0, 1)); }   // kept inside the frame
    else if (st.full) { st.user.dx += v[0]; st.user.dy += v[1]; clampUser(); }
    else return;
    e.preventDefault(); dirty = true;
  });

  /* ----- start ----- */
  document.addEventListener('visibilitychange', function () { shown = !document.hidden; SunSound.setGate(!st.paused && shown); run(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { onscreen = en[0].isIntersecting; run(); }, { threshold: .02 }).observe(pic);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(pic); else window.addEventListener('resize', resize);
  /* phones take the context away when the tab is hidden or memory is short. Every old texture and program is dead when it comes back. */
  glc.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; run(); });
  glc.addEventListener('webglcontextrestored', function () { lost = false; if (st.still || !R.reset) return; R.reset(); R.ok = true; if (!R.build(st.tier)) { noGL(); return; } resize(); dirty = true; run(); });

  measure();
  /* the address can set things for testing. Anything that does not make sense is ignored. */
  var q0 = parseInt(QS.get('q'), 10);
  if (!R.ok) noGL(); else if (q0 >= 0 && q0 <= 2) setTier(q0, false); else setTier(0, true);   // ?q= counts as chosen by you
  var sh0 = QS.get('shot'); setShot(Object.prototype.hasOwnProperty.call(SHOTS, sh0) ? sh0 : 'loops', true);
  var x0 = parseInt(QS.get('x'), 10); if (x0 >= 1 && x0 <= 6) setXray(x0, QS.has('whole') ? 'full' : 'lens'); else xWords();
  var fl0 = parseFloat(QS.get('flare')); if (fl0 > 0) { model.C = Math.min(fl0, 10); model.release(true); model.step(1.5); }
  model.ev.length = 0;                                     // nothing that happened before the page opened is marked in sound
  /* the Listen tab. Sound does not need the picture, so it also works beside the still one. */
  snd = SunSound.attach({ QS: QS, fmt: fmt, reduce: reduce, model: model, chart: chart, tab: tab, toast: toast,
    gate: function () { return !st.paused && shown; }, paused: function () { return st.paused; }, still: function () { return st.still; }, speed: function () { return SPEEDS[st.speed] * 60; }, play: function () { setPaused(false); }, said: tierWords });
  tierWords();
  var tab0 = QS.get('tab'); if (TABS.indexOf(tab0) >= 0) tab(tab0);
  if (st.paused) { $('pause').setAttribute('aria-pressed', 'true'); $('pause').textContent = 'Play'; }
  $('spdTxt').textContent = SPEEDNAMES[st.speed];
  if (QS.has('in')) setFull(true);
  numbers(); if (!st.still) run();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { dirty = true; drawCharts(); });

  /* arrived from the frame in the Museum (?from=blake&stop=sun): the way back is that frame. Only where the home link is the workshop, so not on the Honami copy */
  (function () { var q = new URLSearchParams(location.search), stop = q.get('stop') || '', a = document.querySelector('a.home'); if (q.get('from') !== 'blake' || !/^[a-z0-9_:\-]{1,40}$/.test(stop) || !a || a.getAttribute('href') !== 'workshop.html') return; a.setAttribute('href', 'museum/index.html#' + stop); a.innerHTML = '&larr; The Museum'; })();
  window.SUNLIMB = { K: K, Model: Model, model: model, LOOPS: LOOPS, limbCoords: limbCoords, limbPoint: limbPoint, pathLengthKm: pathLengthKm, region: region, renderer: R,
    state: function () { return { shot: st.shot, tier: st.tier, auto: st.auto, quality: st.quality, fps: st.fps, frames: st.frames, pixels: R.pixels, xray: st.xray, xmode: st.xmode, paused: st.paused, still: st.still, full: st.full, trial: st.trial, trialRaw: st.trialRaw, trialTier: st.trialTier, lost: lost, t: model.t, C: model.C, Cstar: model.Cstar, flares: model.flares.length, blobs: model.blobs.length }; },
    dbg: function () { return { user: { dx: st.user.dx, dy: st.user.dy, zoom: st.user.zoom }, lens: st.lens.slice(), lensScreen: at(st.lens), view: { w: view.w, h: view.h }, see: st.see, xAmt: st.xAmt }; },
    setShot: setShot, setXray: setXray, setTier: setTier, setFull: setFull, tab: tab, setPaused: setPaused,
    /* sound: state() says what is on; render(o) and renderPlace(place, seconds, o) work it out offline; modes is the table */
    sound: SunSound, audio: SunSound.state, renderSound: SunSound.render };
})();
