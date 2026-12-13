# Closest Views of the Sun

The page is `closest-views-of-the-sun.html` at the top of the site. It is built
from the parts in this folder by `python3 build.py`:

- `page.html`: the words, the layout and the styles
- `shaders.js`: the picture (GLSL, written once, rewritten for WebGL 1 at load)
- `engine.js`: the model with no drawing (`Model`, the limb geometry), the renderer and the device tiers
- `ui.js`: controls, overlays, charts and live numbers

Measured from the clip (three stills; no frame of it is used): the limb circle
(centre −0.9687, 0.8942 and radius 1.3263 in picture heights), the colour ramp,
the radial brightness law of the disc (μ^−0.668), the sky level, and the
centreline of the hanging cloud.

Test handle: `window.SUNLIMB`. Useful queries: `?q=0|1|2` (version), `?shot=limb|fibrils|loops`,
`?x=1..6` (X-ray layer), `&whole` (whole picture), `?t=` (minutes of Sun time run before the first frame),
`?still` (start paused), `?in&nofs` (stepped in, without the full-screen request), `?nogl` (the still picture).
