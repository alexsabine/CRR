# Two Birds, One Board: the source folder

The page `two-birds-one-board.html` at the site root is built from the parts in this folder. Nothing is fetched at run time except the two house fonts.

## Build

```
python3 build.py              join the parts into ../../two-birds-one-board.html
python3 build.py --mock       use mock-core.js for the model (the page shows a DEV banner)
python3 build.py --stub       leave the picture parts out (ui.js draws a plain board; DEV banner)
python3 build.py --release    refuse unless every part is real and measured.json is complete and newer than core.js
python3 build.py --out PATH   write to another place (the tests use this)
```

`build.py` replaces eight tags in `page.html` with the eight scripts, in this order: `core.js`, `shaders.js`, `scene.js`, `birds.js`, `world.js`, `speech.js`, `sound.js`, `ui.js`. Each script is one function that adds one global. A missing part becomes an empty stub with a printed warning, and the page says so in a banner.

It then fills the tokens:

- house tokens (`SOCIAL`, `ICONS`, `GOLD`, `HOME_HREF`, `HOME_TEXT`, `FOOT_LINKS`, `SITE_MARK`) for the one site variant;
- every `{{M_...}}` figure from `measured.json`, which `selfplay.js` writes from the shipped model. No figure is typed;
- seven pieces of wording chosen by what was measured: `TRUST_BET_SENTENCE`, `CURVE_SENTENCE`, `PAWN_BETS_SENTENCE`, `PAWN_BETS_RUNNING`, and the three short notes `TRUST_BET_STEP5`, `TRUST_BET_MINE`, `TRUST_BET_HIS`, which say at each place the dial rule is taught whether its test held or failed. The last of these sits in `ui.js`.

The build stops if any `{{token}}` is left.

## Who owns what

| File | Does |
|---|---|
| `page.html` | All fixed words, the layout and the styles. |
| `ui.js` | Controls, deck, charts, lesson path, announcements, the frame loop, the page side of the break. Defines `window.BIRDBOARD`. |
| `speech.js` | The birds' lines and the three plays as data, and the rule that picks a line and fills its numbers. Loads in Node. |
| `sound.js` | Four small made sounds. Off until the visitor ticks the box. |
| `mock-core.js` | A stand-in model: one fixed game of twelve moves. For building the page alone. |
| `quotes.json` | The quotations the page may print, each with the downloaded file it was checked against. |
| `test-page.js` | Playwright checks on a built page. |
| `core.js`, `selfplay.js`, `measured.json`, `BETS.md` | The model, its self-play, the measured figures, the bets. |
| `shaders.js`, `scene.js`, `birds.js`, `world.js` | The picture. |

## The page's test handle

`window.BIRDBOARD` holds `K, core, match, scene, speech, sound`, and the functions `state() aux() dbg() setTier(t) setShot(name, opts) setLayers(obj) setFull(on) tab(name) setPaused(b) setSpeed(s) setMode(mode, human) move(uci) next() seek(ply) lesson(n) takeBreak(d) breakNext() guess(seeds) said() numbers() ready`. Added for the tests: `ticks() shot() layers() refresh()`.

`numbers()` lists every live number on the page as `{ id: { text, value } }`: the words shown and the model's value they were made from.

Query parameters: `q nogl still in nofs tab x shot poster mode side speed seed fen ply birds epi habit dice stakes theory say guess break sound lesson keep from stop`.

## Tests

```
node test-page.js <built page> [--only=4,8] [--shots=<folder>] [--quick]
```

Run it on a `--mock --stub` build first, then on the real build. The numbers in the output are the items of the design's test plan.

## Rules for the words

British English. Short sentences. No dashes used as punctuation and no exclamation marks. Every number on the page is read from the model in the frame it is shown, or comes from `measured.json`. Every quotation is in `quotes.json`. Winnicott is paraphrased, not quoted.

## Still to do before release, by a person

- Read the two sentences `build.py` chooses when one pawn bet failed and the other held. They are new wording.
- Run `selfplay.js` again if `core.js` has changed since `measured.json` was written. `--release` refuses otherwise.
- The CRR sidebar is seven sentences. The house brief allows two. The owner decides.
- Winnicott is paraphrased from memory of Playing and Reality. Check the chapter before release.
- Wine at the break on a page children will read. The owner decides.
- The second look could be made real (search one half-move deeper when the first look finished under its cap). That changes the games, so it is a new bet and a new self-play run. The page now says in words what the second look does and does not do.
- The built page is larger than the 520 KB the design allowed.
- Not made here: the entries in `workshop.html`, `index.html` and `sitemap.xml`, and the social card picture.

## What is modelled, what is display, and known weaknesses

### Modelled (in `core.js`; every number on the page comes from here or from `measured.json`)

- The rules of chess: legal moves, check, mate, stalemate, castling, taking in passing, promotion, three repetitions, the hundred-move counter, too few pieces to mate. Checked by perft on six positions.
- Looking ahead: a standard alpha-beta search, 1 to 3 half-moves, 20,000 positions at most. The evaluation is Michniewski's piece values and square tables, plus this model's own terms for pawn shape, room to move, the bishop pair and king shelter.
- From score to chances: a logistic curve turns a score into win, draw and lose chances. The curve is a setting.
- Risk: how far those chances lie from the results the bird wants. What it wants changes with the material (level, ahead, behind).
- Curiosity: the expected gain about the other bird, worked out for the four safest moves only.
- Habit: a small lean towards kinds of move made before.
- The choice: drawn by chance from habit times e to the power of minus trust times cost. Cost is counted in nats inside the model and shown in bits.
- Trust (precision): starts at the bird's setting times a factor from the share of blocked pawns (the author's rule; its one test failed). After each reply it is moved by a hindsight check against all the lines the bird scored.
- The second look: when the first look's best move cannot be undone, the search runs again with twice the cap. If the first look finished under its cap the second is a repeat.
- The watching bird: a Bayesian mix over fifteen kinds of player (three depths, five trust values), each allowed a slip one time in fifty, forgetting a twentieth before each update. Surprise is minus the log of the chance it gave the move.
- The layer counts: travel and distance from home for every piece, moves that cannot be undone, the counter and its restarts, repetitions, pieces left by weight and the three bands, squares closed by pawns, moves held back by pawns.
- The counts on the break table in the three plays are worked out from the play's own steps.

### Display (drawn or written; follows the model but is not the model)

- The cage, the gold, the posters, the floor liner, the clouds, the wind. The sky follows the pieces left. The stars are one for each move that could not be undone.
- The birds: their shapes, feathers, hops, head turns, sips. A bird's glance and lean follow the model's thinking beat; nothing else about a bird is computed.
- The Blake pieces. Their shapes carry no rule.
- Speech: every line is written by hand in `speech.js`. A rule picks a line from what just happened and fills its numbers from the model. A line whose number is missing is not said. The birds do not want, enjoy or feel anything.
- The three break plays are written plays. Only their counts are worked out.
- The opening wash, the sounds, the toasts, the camera shots.
- The five chess layers as a picture of the theory, and stairs and windows, are the page's own reading. So is the clock mapping.

### Known weaknesses

- The second look changes nothing in most cases (about four in five in the verifier's sample). The page says so.
- The one test of the dial rule failed, in the wrong direction. The rule is still in the birds and the page says so at each place it is taught.
- A bird far ahead dawdles: every forced mate is clipped to the same score, so a quick mate and a slow win look alike. Games are long (about 171 moves on average, about one in ten stopped at move 300).
- The hindsight check compares what was found with every line the bird scored, so trust can fall after a forecast that came true. The Minds tab now reports only which way the trust went.
- When the reply was a line the watcher's search had dropped, "found" is a bound, not an exact score (about 1 move in 100). The Minds tab prints it as if exact.
- Each term of a printed sum is rounded on its own, so a sum can be out by one in the last place. The page says so once.
- In play mode with `ply=N` the game may stand one move past N, because the change of mode waits for the gap between two moves.
- The opening wash is timed by drawn frames (250 ms at most each), so on a very slow device it lasts longer than three seconds. After 6.5 seconds the wash is ended and the game starts whatever happens.
- From the break camera the table top is seen at a low angle. The snapped cracker and the bites of cheese are small; the counts in the panel carry the proof.
- The Robin's bill was made thinner but not longer: a longer bill reached the glass in the wrong cue (`test-birds.js` item 6).
- On a phone, stepped in, the break panel covers the lower 44 per cent of the screen and the deck the lower 58 per cent.
- Some of the birds' lines say "window" before the visitor has met the picture of stairs and windows. The invitation and the ladder now gloss it, and the first pawn line explains it, but another line can come first.
- The built page is about 700 KB, over the 520 KB the design allowed.
- `test-scene.js` has two failures: in the over-the-shoulder shots at 1280 by 800 the far bird's box is 59 per cent inside the picture and the test asks for 66. In the built page the far bird is whole. The browser part of `test-birds.js` has three: a bird box crosses the picture edge in the break shot. `test-world.js` has one: 3 pairs of stars in 1,000 stand closer than half a degree.
- The Blue Tit seen face on still shows both eyes and a dot of a bill, and reads more like a toy than the Robin does.
- The thinking slice now grows with the frame time on a slow device (up to 12 ms). This was not measured on a real slow phone.

