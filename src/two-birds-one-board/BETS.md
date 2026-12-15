# Two Birds, One Board: the model's bets (engineer A)

Every bet here was written before the run that tests it. The result is added under the bet after the run, as it came out. Failed runs are kept in `test-output/`.

Files: `core.js` (the model), `test-core.js` (Node tests), `selfplay.js` (300 seeded games at the shipped settings, writes `measured.json`).

Written 15 December 2026, before the first run of `test-core.js` and of `selfplay.js`. A short smoke run of one game was made first, only to see that the code ran. Nothing was tuned on it.

---

## 1. Rules

R1. Perft equals the published table on all six positions (7,804,515 leaf positions). One wrong count is a fail.

R2. The prototype's named cases hold: Fool's mate; a stalemate; the third standing of a position, and not the second; the same placement with a lost castling right does not count as a repetition; the counter at 100 and its reset by a pawn move; en passant; castling; promotion; the three kinds of SAN disambiguation; the SAN round trip over 200 random games.

R3. The quick SAN function added in `core.js` gives the same text as the engine's own on every legal move of 200 random games. One difference is a fail.

## 2. Search

S-A. With the table and the null move off and no margin, the search gives exactly the score of a plain minimax for every root move, at depths 1 to 3, on 12 positions.

S-B. Slicing changes nothing: `step(137)` repeated gives the same table and the same count of positions as one run.

S-C. With the margin at 300, every kept line has its exact score, and every dropped line is truly at least 300 worse than the best.

S-D. Mate in one is found three times and a mate in two once.

S-E. At depth 4 the shipped search is within 50 centipawns of the exact search in at least 10 of 12 positions. (The null move is a shortcut. This is reported, not proved.)

S-F. The policy `softmax(ln E - gamma G)` sums to 1 within 1e-9 and its entropy is not below 0.

## 3. Observables (expected to hold with 0 exceptions, after every move of at least 100 seeded games)

1. For every pawn still a pawn: `travel === net`.
2. For every piece: `surplus === travel - net >= 0`.
3. `totals` equal the sums over `pieces`.
4. `layers.counter` is 0 exactly after a pawn move or a capture, and otherwise one more than before.
5. `occasions` sums to the number of moves.
6. `lifetimes` means obey position <= pawn layout, and position <= material <= pieces left <= band.
7. `fields.closed` changes only when `layers.pawnKey` changes.
8. `fields.withPawns <= fields.withoutPawns`.
9. `shelf[0].length + shelf[1].length` equals the number of captures.

These are checked inside `selfplay.js` on all 300 games, and in `test-core.js` on 6 games.

## 4. Beliefs

10. Every `think.lines[].p` list, and every `guess.top` plus `rest`, sums to 1 within 1e-9.
11. Every surprise is finite and at least 0.
12. Each `about` table sums to 1. With forgetting at 0.05 no entry is exactly 0 or 1.
13. Pass mark set first: the watcher's top opinion of depth equals the mover's true depth after 40 of the mover's moves in at least 8 of 12 seeded games, for each true depth 1, 2 and 3. The mover is a real bird (preset depth, precision 16, every switch on). The other bird is careful. I expect this to come out lower than the prototype's 11 of 12, because the real bird is no longer one of the fifteen kinds. Whatever comes out is printed.
14. After `setPreset` from careful to wild as move 41 begins, the watcher's `about.meanGamma` is below 11 by move 100 in at least 8 of 12 games.
15. Mean surprise of a watcher "with the right idea" is within 15 per cent of the mean entropy of its guess. Here: the watchers of the 12 careful-against-careful games of bet 13, over all their moves.

## 5. The match

16. The same seed, presets and switches give the same game (the same record, and the same surprise, risk and precision on every row) at `fixedNodes` 500 and 50,000, at speeds instant, brisk and calm, and with pauses put in.
17. `seek(k)` shows a state equal to the state as it stood at the end of `settle` of move k, in every field except `rev`, `beat`, `view`, `live`, `paused`, `perf`, and also `head` and `history` (which belong to the whole game, not to move k: the specification's list left these two out, and they cannot be equal).
18. Play 60 moves, `seek(30)`, `branch()`, play 30 more: the record equals the first 60 moves of the unbranched game (the same later random draws).
19. Mode play: `legalFrom` agrees with `Position.legalMoves` on every square of 200 positions; `play` refuses each of the four kinds of bad move with the right `why`; a visitor's move produces a `surprise` event with finite bits.
20. No beat reads a clock: with `fixedNodes` set, `performance.now` and `Date.now` are never called during a whole game.
21. The state survives `JSON.stringify` and holds no functions.
22. Snapshots of a 400-move game take under 8 MB (typed arrays by their byte length, the rest by its length as text).

## 6. The agent (each expected to hold with 0 exceptions unless a pass mark is given)

23. For every line of every thinking bird: `G === risk - (epi || 0)`; `risk >= 0`; `epi === null || epi >= 0`; `q` sums to 1 with no entry below 0; `p` sums to 1.
24. `util.risk(v, C)` falls as v rises, for each of the three sets of `K.PREFS`, over v from -3000 to 3000 in steps of 50.
25. With the mover's belief forced to a point mass, every `epi` that is worked out is 0 within 1e-12. With a flat belief, in at least 30 of 50 fixed middle-game positions some `epi` is above 0.01 nats.
26. With `agent: { epi: false, habit: false, act: 'top' }` the move played is the main search's best move at every move of 20 games.
26b. The pure policy function with gamma = 10^6 puts more than 0.999 on the search's best move at each of 50 fixed positions (exact ties aside). And every setting that fixed copy restates is as `K` has it: fifteen kinds, lapse a fiftieth, forgetting a twentieth, four seeds, every sixth move, twice the positions, 1.6 times the time, 0.75 and 1.5, clamp 4, one take-back.
26c. In beat `ask`, `think.chosen` is null and no `chosen` event has been sent; both come with `commit`.
26d. `setBreak(true)` while a piece is in the air: the move lands first, and the `interval` start comes after its `settle`.
27. On 50 fixed positions the policy's entropy with `gammaBase` 32 is lower than with 2, every time.
28. `util.trustUpdate`: a stored choice whose played move was forecast at +50, with `found` = -250, gives `gamma < gamma0`; `found` = +50 gives `gamma >= gamma0`; beta never leaves its clamp at any of the 16 steps, also with err forced to -5 and to +5; 16 steps bring beta within 1e-3 of `beta0 + err` when the clamp is not reached. `util.infoGain` equals the mutual information worked out the long way within 1e-12 on 50 random tables, and is never below 0.
29. `trust.factor` equals `clamp(0.75 + fixity, 0.75, 1.5)` at every move, and `fixity` equals a count made independently from the FEN.
30. `scene.prefs` changes exactly when `material` crosses `K.PREF_GAP`.
31. `stakes.extended` is true exactly when the first look's best move cannot be undone and `agent.stakes` is on; then `think.nodes > stakes.nodesFirst`. With `stakes: false` it is never true.
32. `think.probe` is set only when the move played is not the lowest-risk move and, with every `epi` put to 0, would not have been the likeliest.
33. `freeBits === bits` within 1e-9 at every move; `shiftBits >= 0`; `accuracyBits <= 0`.
34. `stars.length === counts.cannotUndo === clocks.cuts` at every move, after `seek`, after `branch` and after `takeBack`; `Star.h` is the same for the same seed and moves.
35. Guess my move: `guess()` refuses seeds that do not sum to 4; each `AskRow.bitsYou === -log2((seeds + 1/n) / 5)`; the move played is the same with and without a guess.
36. The break: `setBreak(true)` at each beat, 500 ticks, `setBreak(false)`: the game that follows is the game with no break. `clocks.seconds` did not move during the break.
37. `takeBack()` equals `seek(head - 2)` then `branch()`, works once, and is refused the second time.
38. A bird's `about` table changes only at a `belief` event for the other's move, never during its own `think`.

## 7. Self-play at the shipped settings (300 games, seeds 20261215 + g, both birds careful, every switch at its default, stopped at 600 moves)

39a. At least 70 per cent of the games end in checkmate, and fewer than 10 per cent reach move 300.
39b. The bird plays its lowest-risk move on 40 to 80 per cent of its moves.
39c. Probes are between 2 and 25 per cent of moves. (A probe, as built: the move played leads the policy, is not the lowest-risk move, and would not lead with every `epi` put to 0.)
39d. **The trust bet (specification 4.6.2).** The mean size of the forecast miss, |found - forecast|, is at least 15 per cent smaller on moves made with more than half the pawns blocked than on moves made with fewer than a quarter blocked. If it fails the rule stays and the page says so. `K.TRUST` is not to be retuned after the result is seen.
39e. Mean positions looked at before a move that cannot be undone is at least 1.3 times the mean before one that can.

SP1. Piece travel that was out and back is above 30 per cent of all piece travel.
SP2. Pawn exceptions (travel not equal to distance from home): 0.
SP3. Piece moves held back by the pawns: above 20 per cent on average.
SP4. The share of played piece moves landing on squares closed by the other bird's pawns is under half the share among legal piece moves.
SP5 (failed in the prototype; run again as written). A quiet pawn move changes a bird's landing field (now against its previous turn, Jensen-Shannon divergence) more than two piece moves that can be undone do.
SP6 (failed in the prototype; run again as written). Over 8 moves with no capture, the landing field drifts further when the pawn layout changed than when it did not.
SP7. The order of mean lifetimes over all games: position < pawn layout < material < pieces left < band.

What I expect, said before the run: SP1 to SP4 and SP7 pass as they did in the prototype. SP5 and SP6 fail again. 39e passes for a dull reason: the second look repeats the search, so it must cost more. 39d I cannot call. 39a is at risk: the smoke game was a checkmate in 184 moves, and the designer's throwaway run had games of 53 to 169 moves.

Measured but not bet on: the curve's share of wins at one pawn up against the share won in play; mean epistemic value; the 5th and 95th centile of the precision in force; how often the second look changed the best move; how often the trust dial sat on its clamp.

Definitions fixed before the run (they are not bets; they say how the figures are counted):

- 39d. A forecast is counted under the share of blocked pawns that stood when the forecast was made, at the bird's previous choice. With fewer than 100 forecasts made with more than half the pawns blocked, the bet counts as failed: it was not shown to hold. The same figure by the pawns as they stood when the forecast was checked is reported beside it.
- "One pawn up" is a choice at which the bird's best line stood between +75 and +125 centipawns by its own count.
- A probe (bet 32, 39c) with ties: the move chosen leads the policy, has more risk than the least risk, and with every epi put to 0 would score less than the leader. Two moves that tie do not make a probe.
- A game is stopped at 600 moves and counted as not finished.

## 8. Cost

C1. One move at the default presets takes under 120 ms of search in Node on the test machine (about 30,000 to 50,000 positions). With a 4 ms slice no tick takes more than 12 ms of search after the first.

---

## Results

Written after the runs. Outputs are kept in `test-output/`. Failed runs are kept too.

Tests (`node test-core.js`, final run: `final-rules-search-pure-mock-match-agent.txt`, `final-beliefs-top.txt`, `run2-invariants-cost.txt`): every bet passes.

- R1 perft: 7,804,515 leaves. R2: 68,539 moves and 1,540,298 round trips. R3: 0 differences.
- 13: the watcher named the true depth in 12, 11 and 12 of 12 games. 14: 11 of 12. 15: mean surprise 2.471 bits against a mean guess entropy of 2.717 bits.
- 22: under 8 MB for 400 moves (about 12 KB a move). 26: 1,200 of 1,200 moves. 26b: 48 of 48.
- C1: 67 ms of search a move in Node; longest tick 10.9 ms with a 4 ms slice. With three other jobs running on the same machine the same test failed once (16.4 ms): `run1-top-invariants-cost.txt`.

Runs that failed first, and why:

- `run1-match-agent.txt`: bet 36 failed at beat `wait`. The test was wrong: it paused inside a beat, and a pause freezes the beat, so `wait` never came. The test now pauses and presses Next. No change to the model.
- The first self-play game gave 2 exceptions to bet 32. Two moves tied for the lead with every epi at 0, and the model and the test broke the tie differently. The probe rule now says ties never make a probe (written in section 7 before the 300 games ran).
- `run1-top-invariants-cost.txt`: 1 exception to bet 4. The test did not reset its counter between two games. No change to the model.

Self-play (300 games, 51,272 moves, `test-output/selfplay-pool.txt`, shards in `test-output/shards/`): 0 exceptions to the invariants on every move.

- 39a passed: 84.7 per cent checkmate; 9.7 per cent reached move 300 (the mark was under 10, so only just).
- 39b passed: 49.3 per cent. 39c passed: 6.0 per cent probes, 0.25 pawns given up on average.
- **39d failed. The trust bet failed, and in the wrong direction.** Forecast miss with more than half the pawns blocked: 0.73 pawns (1,083 forecasts). With fewer than a quarter blocked: 0.51 pawns (39,717). The rule stays as shipped and `K.TRUST` is untouched. `M_TRUST_BET` is "failed" and the page must say so.
- 39e passed: 29,482 positions against 18,769 (1.57 times). I said the second look could not change the best move. That was wrong: of 18,432 second looks, 925 changed it, and 3,973 followed a first look stopped by the cap.
- SP1 77.3 per cent, SP2 0 exceptions, SP3 28.5 per cent, SP4 2.7 per cent played against 11.8 per cent legal, SP7 1.00 < 5.09 < 7.23 < 13.23 < 57.62: all passed.
- **SP5 failed again**: 0.424 after a quiet pawn move against 0.455 after piece moves only.
- SP6 passed this time (it failed in the prototype): 0.532 against 0.509. The gap is small. I expected it to fail.
- Not bet on: mean epistemic value 0.105 bits. Precision in force: 5th centile 11.7, 95th 19.4, least 3.0, most 38.5. The trust dial sat on a clamp at 0.93 per cent of choices. One pawn up: the bird went on to win 44.1 per cent of the time; the curve says 45.8 per cent.
