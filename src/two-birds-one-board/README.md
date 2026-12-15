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

`build.py` replaces eleven tags in `page.html` with the eleven scripts, in this order: `core.js`, `shaders.js`, `scene.js`, `birds.js`, `world.js`, `song.js`, `park.js`, `flight.js`, `speech.js`, `sound.js`, `ui.js`. `--stub` also leaves out `park.js` and `flight.js`, so a stub build has no park and no release. Each script is one function that adds one global. A missing part becomes an empty stub with a printed warning, and the page says so in a banner.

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
| `sound.js` | Every sound: eleven small made sounds, two soft beds (park, sky), and the player for the song. Off until the visitor asks for it. No audio context exists before that. |
| `song.js` | The two birds' song as data and a synthesiser: 24 phrase recipes and six syllable classes a bird. Pure, loads in Node. |
| `park.js` | The park of the prologue: the 3D scene part and the four painted plates. |
| `flight.js` | The director (modes park, ascent, cage, release, sky, return), the duet model, the topple, the chase camera. Pure, loads in Node. |
| `mock-core.js` | A stand-in model: one fixed game of twelve moves. For building the page alone. |
| `quotes.json` | The quotations the page may print, each with the downloaded file it was checked against. |
| `test-page.js` | Playwright checks on a built page. |
| `core.js`, `selfplay.js`, `measured.json`, `BETS.md` | The model, its self-play, the measured figures, the bets. |
| `shaders.js`, `scene.js`, `birds.js`, `world.js` | The picture. |

## The page's test handle

`window.BIRDBOARD` holds `K, core, match, scene, speech, sound`, and the functions `state() aux() dbg() setTier(t) setShot(name, opts) setLayers(obj) setFull(on) tab(name) setPaused(b) setSpeed(s) setMode(mode, human) move(uci) next() seek(ply) lesson(n) takeBreak(d) breakNext() guess(seeds) said() numbers() ready`. Added for the tests: `ticks() shot() layers() refresh()`. Added for Act 2: `act()` (the latest `aux.act`, or null in the cage), `actMode()`, `setAct(mode, {t})` (`park`, `release`, `sky`, `return`, `cage`), `actSkip()`, `duet()` (the model's snapshot), `flight` (the director), `setSound(on)`, `io`.

`numbers()` lists every live number on the page as `{ id: { text, value } }`: the words shown and the model's value they were made from.

Query parameters: `q nogl still in nofs tab x shot poster mode side speed seed fen ply birds epi habit dice stakes theory say guess break sound lesson keep from stop`. Added for Act 2: `park=0|1`, `act=release|sky`, `earshot=0`, `att=0`, `hold=1` (the director's clock stands still; tests move it), `sound=1` (sound starts at the first click or key, never before), `gl1` (force the WebGL1 path, for tests).

## Tests

```
node test-page.js <built page> [--only=4,8] [--shots=<folder>] [--quick]
```

Run it on a `--mock --stub` build first, then on the real build. The numbers in the output are the items of the design's test plan. Items A1 to D4 (functions 30 to 38) are Act 2. Every other item opens the page with `park=0`.

```
node test-song.js      node test-flight.js      node test-park.js
node test-birds.js [--browser]      node test-scene.js      node test-world.js
```

## Rules for the words

British English. Short sentences. No dashes used as punctuation and no exclamation marks. Every number on the page is read from the model in the frame it is shown, or comes from `measured.json`. Every quotation is in `quotes.json`. Winnicott is paraphrased, not quoted.

## Still to do before release, by a person

- Read the two sentences `build.py` chooses when one pawn bet failed and the other held. They are new wording.
- Run `selfplay.js` again if `core.js` has changed since `measured.json` was written. `--release` refuses otherwise.
- The CRR sidebar is seven sentences. The house brief allows two. The owner decides.
- Winnicott is paraphrased from memory of Playing and Reality. Check the chapter before release.
- Wine at the break on a page children will read. The owner decides.
- The second look could be made real (search one half-move deeper when the first look finished under its cap). That changes the games, so it is a new bet and a new self-play run. The page now says in words what the second look does and does not do.
- The built page is 958,704 bytes (936 KB counting 1024 bytes to the KB, about 299,824 bytes gzipped). The first design allowed 520 KB and the Act 2 addendum 950 KB. It is close to the figure: the next addition will need something taken out.
- **Listen to the song.** Nobody has yet compared the synthesised song by ear with real recordings of a robin and a blue tit. It was shaped on published measurements and checked on spectrograms only. The page says "synthesised" and "not a recording" and does not claim it sounds real. WAV files for the ear test: run `node test-song.js --wav=<folder>`.
- Act 2 was run in headless Chromium on a software GPU only. Frame rate, a real phone, Firefox and Safari (above all their audio) are unchecked.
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

### Modelled in the sky (in `flight.js`, `BBFlight.duet`)

A small discrete model of two birds singing in turn. It is in the spirit of Friston and Frith's two 2015 papers and it is not their model.

- Each bird holds the same song book: four motifs, each six syllables long, each syllable one of six classes. The motif is the slow state and the syllables are the fast ones.
- Each bird holds a belief over the four motifs. Before each syllable the listener predicts the six classes from that belief, the syllable comes, the surprise is minus log two of the chance it gave, and the belief is updated by Bayes' rule. All of it is exact arithmetic on four numbers.
- Between phrases both beliefs are rolled on by one shared table (the next motif in order with chance 0.8). The birds swap, and the new singer draws its motif from its own belief, so it usually carries on from where the other stopped (0.797 of the time over 1,000 seeds; it repeats the motif 0.067 of the time).
- Two steps are rules and not inference, and the page says so beside the bars: the roll along the song book between phrases, and the commit, in which the bird about to sing overwrites its own belief with 0.99 on the motif it drew.
- The singer hears its own syllables one place late and at low precision (an exponent of e to the minus two on the likelihood; the listener's is one). It sets the late echo (syllable k-1) against column k, as if it were the syllable being sung now. That mistake is designed in: with correct bookkeeping of the delay there would be no failure, so the need for attenuation here is a consequence of our design and not a finding. The two switches on the page take away the listener's hearing or the singer's attenuation.
- Out of earshot the surprise the listener would have felt is still worked out. The page greys those rows and labels them. `D.end` does not make the singer hear its last syllable, though the addendum said it would; the last syllable is the same in every motif.
- The panel shows the beliefs, the guess for each syllable, the surprise in bits and the Jensen-Shannon gap between the two beliefs. Each is read from the model's snapshot in the frame it is drawn. Measured over 1,000 seeds: the listener names the motif 0.999 of the time and the gap falls from 0.621 to 0.011 bits; out of earshot the listener is at chance (0.244); without attenuation the singer keeps its motif 0.472 of the time.

What it is not. Friston and Frith's birds are continuous: coupled Lorenz attractors, a sonogram, what the paper calls generalised predictive coding, and a motor loop. Their result is generalised synchrony of continuous states; ours is two beliefs coming to agree. The error shown is surprise in bits, not their precision-weighted prediction error. Ours is a table. There is no learning, no planning and no expected free energy in the sky: the birds predict, hear and update. The one-syllable delay stands in for their sensorimotor delays and its size is ours. Only the ratio of their attenuation is kept. The turn length, the song book, the 0.8, the 0.97, the 0.99 and the starting beliefs are settings of ours. Real robins and blue tits do not duet with each other, share no song book, and sing mostly from a perch.

### Synthesised (in `song.js` and `sound.js`)

Every sound on the page is made in the browser from tones and noise. Nothing is a recording. The park phrases are made up by us to fit a few published measurements of each species' song (how long a phrase lasts, the band, the count of notes, the trill rate); every note pattern is ours. The sky phrases are the model's six syllable classes in each bird's voice and are wholly ours. In the repair round the Robin's long high notes were given a small uneven waver and a bowed line (sizes chosen on the spectrogram, not measured), three recipes were lifted to touch 8.7 to 8.8 kHz, R1, R2, R4, R7 and R8 were slowed toward 2.2 s, the Blue Tit's B2 and B5 trills were cut to seven notes, the park bed was remade as mostly leaf hiss, and the song is played about 4.6 dB louder (`SONG_GAIN` in `ui.js`). Unverified, from the song engineer's report: the six-class voice mapping, the breath noise and the small room are design values; no ear test against real birds has been done.

### Display (drawn or written; follows the model but is not the model)

- The cage, the gold, the posters, the floor liner, the clouds, the wind. The sky follows the pieces left. The stars are one for each move that could not be undone.
- The birds: their shapes, feathers, hops, head turns, sips. A bird's glance and lean follow the model's thinking beat; nothing else about a bird is computed.
- The Blake pieces. Their shapes carry no rule.
- Speech: every line is written by hand in `speech.js`. A rule picks a line from what just happened and fills its numbers from the model. A line whose number is missing is not said. The birds do not want, enjoy or feel anything.
- The three break plays are written plays. Only their counts are worked out.
- The opening wash, the sounds, the toasts, the camera shots.
- Act 2 display: the park and its two people (one hand-set position, one scripted pawn move, a clock press), the flight up, the wings, the cameras, the opening dome, the cloud between park and cage. Out in the sky the light is set to late afternoon (phase 0.62) whatever hour the game has reached, unless the game is later; the game's own phase is not touched. The falling pieces follow a small rule of ours (each tips about its base at half gravity and may knock its neighbour); it is not the chess model and the game is not touched by it. The park's fourteen lines are written, and their translations are jokes of ours.
- The five chess layers as a picture of the theory, and stairs and windows, are the page's own reading. So is the clock mapping.

### Known weaknesses

- A published active inference chess model exists: D. A. Friedman, Chess as Generative Models (preprint v1, Zenodo, 2026, doi 10.5281/zenodo.24837996). The page was built without it and now cites it. The bird differs: its risk comes from a minimax score and not from an average over predicted replies, it scores risk as a KL distance where Friedman uses expected cost, its trust moves, it samples its move, and its slow layer is read off the board and not inferred. With the page's settings the KL risk falls steadily as the score rises from minus 30 to plus 30 pawns (checked by sum, not by play).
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
- `test-scene.js` has two failures (144 pass): in the over-the-shoulder shots at 1280 by 800 the far bird's box is 59 per cent inside the picture and the test asks for 66. In the built page the far bird is whole. The browser part of `test-birds.js` has one that comes and goes (100 pass): a bird box read in the break shot while the harness is still drawing. `test-world.js`, `test-flight.js`, `test-song.js`, `test-park.js` and `test-page.js` pass in full. `test-core.js` has one timing check (a tick under 12 ms) that fails when other work shares the processor.
- The Blue Tit's eye now sits at the side of the head inside the eye line and the bill is a blade. From dead ahead the eye line still reads as two dashes.
- Act 2. In the sky each bird is about a seventh of the picture's width. On Lite, WebGL1 and the flat board the park is four painted plates that cut from one to the next with no cross-fade, and the flight up is one plate held for 2.5 seconds. On the flat board the birds stay on their perches while the pieces lie toppled and the panel runs. The topple is tuned narrowly (3 to 8 pieces leave through the arch for seeds 1 to 200). Wingbeat rates, wing spans and the bounding flight are right in kind and are not measurements.
- Act 2 differences from the addendum: the button "Back to the cage" has the id `bCage`, because `bBack` was already the game's "go back one move". The letters shown for the Blue Tit's chatter are the same on all three of its lines, because the sound is. With sound turned on in the middle of a park line, that line starts again.
- The thinking slice now grows with the frame time on a slow device (up to 12 ms). This was not measured on a real slow phone.

## The repair round (after the two verifier reports)

What changed, in short. The details are in the sections above.

- **First visit.** A card over the park offers "Begin with sound" and "Begin quietly", and the park clock waits at nought until one is chosen. No sound object is made before the choice. The card is not shown with `park=1`, with reduced motion, or to a returning visitor. "Tap for sound" now stays for the whole park and the flight up. Test handle: `BIRDBOARD.begin(withSound)`, `BIRDBOARD.beginWaiting()`.
- **Flight up.** The birds fly side by side and are filmed from behind and to one side with a lens that narrows as they climb, so the cage grows from a speck to a lantern. Two thin banks of cloud, whole for about 0.4 seconds in all, replace the long white-out.
- **Release.** From 2.25 seconds the camera stands outside the cage, so the dome is seen opening and both birds are seen leaving. `test-page.js` B1b reads both bird boxes every 100 ms of the release.
- **Sky.** The chase camera stands outside the birds' ring, a little below them, 14 to 40 units back (to 96 on a tall screen), and swings slowly. The birds are seen from the side, with the sun, the horizon and the crown of the cage in the picture. The sky's colours are held at late light whatever the hour of the game (`act.sky`); the hour itself is not changed.
- **Park picture.** The players' arms bend at the elbow and end in a hand. The stems of the twig sprays are short. Two more leaf masses cap the limb.
- **Song and sound.** The Robin's long high notes waver, its highs are a little lower, and phrases differ in pace. The park bed is mostly leaf hiss, and the song is 4.6 dB louder against it. Nobody has listened to the result against a real recording: see "Still to do".
- **Duet panel.** Percentages keep one decimal under 1. The label over the syllable bars says "Guess for the syllable that just came". Rows a bird could not hear are grey and say so. The song book both birds carry is shown as a table. On a phone the surprise strip comes first. The words say plainly that the turn-taking and the choice of motif are rules, not inference, that the model is not Friston and Frith's, and that there is no planning and no expected free energy in it.
- **Notes.** Glosses for the terms, the late-light sentence, the paper in Cortex added to the sources, and three meanings kept apart where "B9" was used for one.

Declined, and why.

- Stars and a night zenith above the cloud when the game's hour is night: the sky act now holds late light, so the case no longer shows. Low.
- A moving flight up on Lite: it would need the 3D birds that Lite does not draw. It stays one plate.
- A fore and aft sweep of the wing in `birds.js`: the bird tests are tuned narrowly and the change is display only.
- Far calls of other birds in the park bed: the design says no other birds are heard.
- Moving the two top-right buttons out of the picture during the acts: it made the layout jump. They are smaller and dimmer instead, and still 44 px to touch.
- Changing the first-person sentences in the notes to "we": they are the owner's own claims. The owner decides.

Tests after the repair, on the release build.

| File | Result |
| --- | --- |
| `test-page.js` | 117 pass, 0 fail (run in two parts, items 1 to 31 and 32 to 38, because one run is longer than the half hour allowed here) |
| `test-flight.js` | 65 pass, 0 fail |
| `test-song.js` | 21 of 21 |
| `test-park.js` | 102 pass, 0 fail |
| `test-world.js` | 78 pass, 0 fail |
| `test-birds.js` | 90 pass, 0 fail; `--browser` 101 pass on a quiet machine, with the one that comes and goes (see weaknesses) |
| `test-scene.js` | 144 pass, 2 fail, both from before this round (see weaknesses); `scene.js` was not changed |
| `test-core.js` | 53 named checks pass, 1 fails: C1, the timing check already listed under weaknesses (longest tick 21.7 ms against 12 on this shared machine); `core.js` was not changed |

Flows run by hand in headless Chromium with no console error: first visit to the park, skip, release, sky, earshot, back to the cage, at 1280 by 800 (Full and Standard), iPhone 13 upright and on its side, Lite, `gl1`, `nogl`, and reduced motion.

Tests changed in this round: the veil test in `test-flight.js` was rewritten for the two banks and three sky-camera checks were added; `test-song.js` allows a step of 0.03 where the park bed joins (the bed is now mostly high sound); `test-park.js` has the new arm lengths and a check that the arm is never a straight plank; `test-page.js` has A1a, A1b and B1b, and B2 lets the bars sum to within 1 of 100.
