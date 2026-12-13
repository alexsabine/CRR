# Closest Views of the Sun

The page is `closest-views-of-the-sun.html` at the top of the site. It is built
from the parts in this folder by `python3 build.py`:

- `page.html`: the words, the layout and the styles
- `shaders.js`: the picture (GLSL, written once, rewritten for WebGL 1 at load)
- `engine.js`: the model with no drawing (`Model`, the limb geometry), the renderer and the device tiers
- `sound.js`: the Listen tab. The table of the Sun's measured tones (`SUNMODES`, BiSON, Broomhall et al. 2009, Table 1 raw), the synthesiser (`SunSound`, Web Audio only, no audio file) and the tab's words, dials and chart. Joined in at `/*SOUND*/`, after the engine and before `ui.js`
- `ui.js`: controls, overlays, charts and live numbers

Measured from the clip (three stills; no frame of it is used): the limb circle
(centre −0.9687, 0.8942 and radius 1.3263 in picture heights), the colour ramp,
the radial brightness law of the disc (μ^−0.668), the sky level, and the
centreline of the hanging cloud.

Test handle: `window.SUNLIMB`. Useful queries: `?q=0|1|2` (version), `?shot=limb|fibrils|loops`,
`?x=1..6` (X-ray layer), `&whole` (whole picture), `?t=` (minutes of Sun time run before the first frame),
`?still` (start paused), `?in&nofs` (stepped in, without the full-screen request), `?nogl` (the still picture).

Sound. Nothing audio-related runs until a click on Listen, Sound or Play our guess. Every solar oscillator is made by
`voice(l, n)` from the table, and every model accent by `mark(l, n, octaves)`; no function takes a pitch in hertz.
One speed-up `S` multiplies every tone (default 100,000). The limiter is the last shaping node; `TRIM` and `GUESSGAIN`
at the top of `sound.js` were set by measurement in Chromium and should be measured again if the graph changes.
The guess is cut below 40 Hz and its lowest shelf is at 45 Hz (`GUESSF0`); change either and `GUESSGAIN` must be measured again.
A change of version rebuilds Measured only. Harmonised keeps its eight voices and swaps its echo, faded down first, when the change is to or from Lite. The guess is not touched.
The limiter works only above half of full strength; two-minute offline renders of every place peaked at 0.36.
Pause and a hidden tab suspend the sound. `model.ev` (in `engine.js`) lists flares and rain landings for the optional accents.

Sound test handle: `window.SUNLIMB.sound` (the same object as `SunSound`).

- `sound.state()` (also `SUNLIMB.audio()`): `ctx` is `null` until the first click, then the context's state. Also `on`, `audible`,
  `mode`, `S`, `vol`, `count`, `tier`, `trialMs`, `seed`, `level`, and `live`, the registry of sounding tones (`l`, `n`, `oct`, `f`, `f2`).
- `sound.render({ mode, seconds, tier, S, seed, d, dry, count, guess, volume, from, accents, sampleRate })` (also `SUNLIMB.renderSound`):
  the same graph on an `OfflineAudioContext`. Resolves with `{ L, R, peak, rms, sampleRate, live }`. `mode` is `space`, `surface`,
  `measured` or `harm`. Defaults: 5 s, Standard, 100,000, seed 20261213, volume 100, 44,100 samples a second. `d: 0` holds every tone
  steady for pitch tests. `from` renders leaving another place. The same seed gives the same samples.
- `sound.renderPlace(place, seconds, options)`: the same, resolving with one `Float32Array` (left and right averaged).
- `sound.modes` is the table. `sound.order` is the 79 tones by the loudness rule, `sound.harm` the eight Harmonised voices,
  `sound.nu(l, n)`, `sound.rule(l, n)`, `sound.weight(l, n)`, `sound.share(k)`, `sound.tones(mode, tier, count)`, `sound.walker(seed, tau, dt)`.
- `sound.setOn`, `setMode`, `setS`, `setCount`, `setDry`, `setGuess`, `setAccents`, `setVol` drive it from a test. `setOn(true)` needs a click
  unless the browser is started with `--autoplay-policy=no-user-gesture-required`.

Sound queries: `?tab=snd`, `?snd=space|surface|measured|harm`, `?S=20000..300000`, `?aseed=` (the seed). None of them starts sound.
