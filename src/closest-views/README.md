# Closest Views of the Sun

The page is `closest-views-of-the-sun.html` at the top of the site. It is built
from the parts in this folder by `python3 build.py`. The same run writes a second
copy for honami.co.uk (see Two variants below). The parts:

- `page.html`: the words, the layout and the styles
- `shaders.js`: the picture (GLSL, written once, rewritten for WebGL 1 at load)
- `engine.js`: the model with no drawing (`Model`, the limb geometry), the renderer and the device tiers
- `sound.js`: the Listen tab. The table of the Sun's measured tones (`SUNMODES`, BiSON, Broomhall et al. 2009, Table 1 raw), the synthesiser (`SunSound`, Web Audio only, no audio file) and the tab's words, dials and chart. Joined in at `/*SOUND*/`, after the engine and before `ui.js`
- `ui.js`: controls, overlays, charts and live numbers

## Two variants

`build.py` writes two files from the same parts:

- temporalgrammar: `closest-views-of-the-sun.html` at the top of this repository
- honami: `../../../honami/closest-views-of-the-sun/index.html`, which assumes the two repositories sit side by side

They differ only in the tokens that `page.html` marks with double curly brackets. `build.py` holds the value of each
in `VARIANTS`, and stops if a token is left unfilled.

| Token | temporalgrammar | honami |
| --- | --- | --- |
| `HOME_HREF`, `HOME_TEXT` | `workshop.html`, The workshop | `/`, Honami |
| `FOOT_LINKS` | Back to the Workshop | Honami, and "More simulations at temporalgrammar.ai" |
| `SITE_MARK` | the ball, the year, the name, the cost link | the Honami line from that site's footer |
| `ICONS` | `favicon.ico` beside the page | `/favicon.ico`, `/icon-32.png`, `/icon-180.png` |
| `SOCIAL` | `og:url` is the page itself, `og:image` is `museum/img/closest-views-of-the-sun.jpg` | `og:url` is `https://www.honami.co.uk/closest-views-of-the-sun/`, `og:image` is `og.jpg` beside the page |
| `GOLD` | `#8a6410` | `#8f6610`, the gold Honami uses for small text |

Both copies carry the same `<link rel="canonical">`, pointing at the temporalgrammar page, so search engines count
them as one page. Every link in the Honami copy starts with `/`, `#`, `https://` or `mailto:`, so none depends on a file
beside it. The link image is one frame of the simulation at 1200 by 630. It is not made by `build.py`: the two copies
are `museum/img/closest-views-of-the-sun.jpg` here and `closest-views-of-the-sun/og.jpg` in the Honami repository.

The credit. The page says it was inspired by a clip shared on Substack and names no channel. Two HTML comments in
`page.html` that begin `CREDIT:` mark where to add the channel's name and link, in the first section and in Sources.

Ways in and back. Shown inside any frame (the Honami home page opens its copy in one), the page hides its own home and back
links, because the page outside provides the way back. Opened from its frame in the Museum (`?from=blake&stop=sun`), the
temporalgrammar copy's home link becomes "The Museum" and returns to that frame. The Museum's picture is one still frame,
stored inside `museum/index.html` (`IMG.sun`); the window on the front page is `museum/img/w-sun.jpg`; the Honami tile is `ex/sun.jpg`.

Under the picture are four buttons (`goLook`, `goX`, `goSnd`, `goIn`). Each does the same as the control it is named
after: the next of the three shots, the X-ray lens and its tab, sound and the Listen tab, Step in. The live counts
(`cFrames`, `cPix`, `cSun`) are rows of the Live numbers list (`strip`).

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

A third copy is built for albionrose.ai (`../../../albionrose/closest-views-of-the-sun/index.html`), with its own back link, icons and footer mark. The build needs the three repositories side by side.
