# Schema: A–B / Surplus as immortal / mortal computation

Working frame from conversation, 19 Dec 2026. Source essay: *The Eagle, the Mole and the Journey to B* (A. Sabine).

## Core mapping

| Map / A–B | Journey / Surplus |
|---|---|
| immortal computation (Hinton) | mortal computation |
| transport (Ingold) | wayfaring |
| photograph | footprints |
| Eagle: from above, every pair | Mole: in the tray, neighbours only |
| can be given / specified | can only be kept, met, or taught |
| ΔInv = −1: the same on every route | S = C − C* = 2U: depends on the route and the ruler |

## Sharpening: two senses of "can't be copied"

1. **Epistemic:** it can't be worked out from the endpoints (path-dependence). The sorting toy proves this.
2. **Ontic:** it can't be separated from what carries it (substrate-binding). This is Hinton's strong sense, and the toy does *not* show it.

These join when the history is written into the substrate itself. The *record* of the Surplus can be copied; the Surplus *as lived* cannot.

## Three threads

1. **Immortality = a ruler that hides the Surplus.** Digital design imposes an Eagle's ruler on the hardware: every clock tick throws away the analogue drift. Immortality isn't the absence of Surplus; it is Surplus paid off continuously in energy and never written down (Landauer). *Speculative; the thread to test.*
2. **Dark knowledge = Surplus leaking into the map.** Distillation passes on B with the texture of the journey still on it (soft targets, near-misses). Teaching passes on not the route but a B that still shows where the route went.
3. **Writing the Surplus down turns it back into a map.** A log is immortal but becomes a new A–B object, read again with a ruler. Every record of mortal knowledge is a distillation of it, never a copy. (This is the language-model mirror.)

## Corollaries

- When agents are specified, give A and B. The Surplus can't be targeted (Goodhart); it can only be recorded.
- Forked sub-agents share history up to the fork, then each builds its own Surplus. Their differences are the mortal part, not noise.
- The Surplus is visible only to the local, embedded ruler, much as mortal knowledge exists only inside a particular body.

## Links from the literature (see research summary)

- Kleiner (2024) separates a weak, epistemic sense of mortal from a strong, formal sense. This matches senses 1 and 2 above.
- Hinton's 2024 turn: immortal digital weight-sharing is a much higher-bandwidth way to share knowledge than mortal distillation. The A–B side wins on pooling knowledge.
- Friston (2026, BBS) on the thermodynamics of mortal computation bears on thread 1.
- Milinkovic & Aru (2025): "the algorithm is the substrate"; metabolically grounded.
- Momeni et al. (2025): in-situ training gives device-specific models that don't transfer across fabrication variations. This is mortality appearing in practice.

## Result: the averaged journey (computed 19 Dec 2026)

Files: `/home/user/averaged_journey/` (script, figure, JSON).

- **Start 6 5 4 3 2 1:** 292,864 routes, all using the same 15 moves.
  - Eagle: one path, Surplus 0 on every route.
  - Mole: 5,117 distinct paths. Surplus 0/2/4/6/8/10 on 2,320 / 36,708 / 115,304 / 113,772 / 24,024 / 736 routes; mean 4.84.
  - **The averaged Mole journey has Surplus 0.** It falls steadily (5, 4, 3.50, 3.21, … 1, 0), and no route walks it (the closest is 0.5 away at some step).
  - Averaging the order of the moves turns the Mole's crooked roads into a straight one: it makes the Mole look like an Eagle.
- **Start 2 4 3 1** (3 routes): the averaged journey keeps a bump (Surplus 1.33 = the mean). With few routes, averaging doesn't erase the order effect.

## Result: every start, n = 4–7 (computed 19 Dec 2026)

Files: `every_start.py`, `decompose.py`, `forced_count.py`, `every_start.png`, `every_start_results.json` in `/home/user/averaged_journey/`.

- **Always true (theorem):** the averaged journey never has *more* Surplus than the mean route (triangle inequality). Checked on every start.
- **Share of a route's Surplus the averaged journey keeps** (mean over starts where some route steps back): 75% (n=4), 51%, 32%, 20% (n=7). It falls steadily as the line grows.
- **Complete erasure is not universal:** at n=7 the averaged Surplus is 0 for 1,214 of 4,788 starts (25%). The fully reversed line is one of those; its symmetry makes it a special case.
- **Forced vs order Surplus:** where *every* route must step back (n=7: 2,603 starts), the average is smoother than the smoothest real route in 2,410 of them (93%; n=5: 50%, n=6: 80%). Averaging erases even rises no route can avoid, because they happen at different moments.
- Correction to my earlier framing: averaging doesn't keep the forced part and erase only the order part. It erases both, as long as the rises are spread across different moments.
- Cross-check: 577 of 720 starts at n=6 have routes that differ in Surplus, matching the essay.

## Extension: archetypes and handing knowledge between generations (conversation, 19 Dec 2026)

- Pooling keeps what is synchronised and erases what is not. Averages are true at A and B and misleading in between.
- Archetype ≈ averaged journey: a pattern distilled from many routes, never walked as such (cf. Jung's archetype-as-such vs archetypal image).
- **Certain in the toy:** (1) an average of differing routes is, in practice, walked by none of them (0 of 292,864); (2) the average can't be turned back into a route, because many routes give the same average; (3) the average is often smoother than any walkable route, so the child will stumble where the inherited map shows none.
- **Not certain:** that the child walks differently. A route can be repeated exactly. Divergence is near-certain by probability (1 in 292,864 at n = 6) and by mortality (a different body and world), not by the toy's mathematics alone.
- Refinement: a parent can pass on more than the centre line: the spread ("everyone stumbles around here") and their own story (one route, as a record). Patterns plus stories; neither is a copy.

## Three layers (conversation) and the check against Ingold and Bateson (19 Dec 2026)

First version: containers copy; patterns distil; paths are walked. Imposing the pattern as the path makes a false self (Winnicott). Divergent paths, held by a stable container, are how the new enters (paths → patterns → containers → new paths).

Revised after Ingold and N. Bateson:
- **Containers are re-grown, not copied** (Ingold: education of attention, not transmission of representations). They look copied because each generation re-performs them with correction. This matches thread 1: stability is paid for continuously.
- **Patterns come after paths, not before** (Ingold's critique of hylomorphism; the toy proves the averaged journey is derived from routes and generates none of them).
- **Passing knowledge on happens in the overlap.** Generations twist like fibres in a rope, not stacked layers (Ingold, *The Rise and Fall of Generation Now*). The parent gives the cone, the story, and company: walking alongside, guiding attention. This links to the Kalman tracker keeping company with the world (essay §7).
- **Averages are cold data; the Surplus is warm data**, "transcontextual information about the interrelationships that integrate a complex system" (N. Bateson). Learning happens at the meeting: symmathesy. The averaged journey hides where unseen coalescence (aphanipoiesis) would happen.
- **Layers are combined, not stacked** (N. Bateson, *Combining*): the play reshapes the tray. Life has many rulers at once; the toy has one.

## Result: same start, many routes (computed 19 Dec 2026)

Files: `/home/user/sorting_study_checks/` (`same_start_many_routes.py`, `variance_share.py`, outputs, figure). Random scheduler, no frozen cells.

- **Within one journey, the order's mark shrinks.** Spread of Surplus across routes of the same start: ±27% (n=10), ±9.7%, ±5.3%, ±2.8% (n=100), ±1.6% (n=200). It falls like 1/n, i.e. 1/√moves (law of large numbers). Surplus per move settles near 0.50.
- **Between journeys, the order still accounts for a stable share.** Fraction of run-to-run variance in Surplus that comes from order rather than the start: 23%, 15%, 20%, 14% for n = 25–200 (95% intervals roughly 11–33%). Perhaps slowly falling; no sign of vanishing. This agrees with the October data: work explains r² ≈ 0.85 of Surplus at n=100, leaving about 15%.
- Left-to-right passes sit slightly below the random-route median (around the 21st–42nd percentile).
- **For the schema:** in long journeys the Surplus is mostly given by A (nearly ergodic as a total). Yet among journeys from similar starts, a stable fraction of what makes them differ is order: the mortal residue is small relative to the whole but not negligible in distinguishing one life from another.

## The author's own statement (19 Dec 2026), and the key link for writing

- Interiority of experience can't be seen. It is like the Surplus: the mortal part, and it can't be copied off.
- Everyone walks their own path and meets what already exists in their own way. Interiority can be shared through language, but only ever as a map, from one interiority to another. Even art, the highest-resolution shared experience, is a map the other person will make something of (Lévi-Strauss; later work on ritual).
- Slower light cones (parents, holding structures) create the conditions for the child to become, but the child never walks the map as given. Compliance can only be feigned from within (false self; Goodhart in curriculum design).
- Each person's use of a computer, an immortal substrate, is still their own mortal path. This bears on AI use over time, how knowledge transforms, the Platonic-space question, and the widening of the light cone where edges touch (N. Bateson, Ingold, Haraway: there is no view from nowhere).
- **Key link:** averaging the Mole's situated routes produces a journey that looks like the Eagle's: smooth, never stepping back, and walked by nobody. **The view from nowhere can be manufactured by averaging views from somewhere** (Haraway's "god trick").
- Ritual and the correction dial (to check): Rappaport (invariant liturgical order vs each performer's own message); Whitehouse (frequent doctrinal repetition gives copyable semantic memory; rare imagistic rites give unique episodic memory).

## Paper draft (19 Dec 2026)
`/home/user/paper2/`: *How the Mole Became the Eagle*. LaTeX and PDF (26 pp.), Appendix A (lemmas A1–A6, conjecture C1, results R1–R3), Appendix B (code), and `CHECK_BEFORE_SUBMITTING.md`. Archive: `/home/user/paper2_mole_becomes_eagle.tar.gz`.
