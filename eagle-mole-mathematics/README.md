# Eagle–Mole mathematics: proofs, code and data

Everything needed to check every bubble-sort claim in three pieces by Alexander Sabine:

1. *The Eagle, the Mole and the Journey to B* (2026). Zenodo, [doi:10.5281/zenodo.25388808](https://doi.org/10.5281/zenodo.25388808).
2. *How the Mole Became the Eagle: Mortal computation, averaged journeys and the view from nowhere* (2026). Zenodo, [doi:10.5281/zenodo.25421250](https://doi.org/10.5281/zenodo.25421250).
3. *Meeting at the Edges* (2026), an essay on democracy, averaging and conformity.

The subject is the self-sorting arrays of Zhang, Goldstein & Levin (2025, *Adaptive Behavior* 33(1), [doi:10.1177/10597123241269740](https://doi.org/10.1177/10597123241269740)): bubble sort with no central controller, watched with two rulers. The **Eagle** counts inversions (every pair out of order); the **Mole** counts descents (neighbours out of order). The **Surplus** of a route is the extra distance its stumbles cost on the Mole's ruler (total variation minus net change, *S* = 2*U*). The central fact: averaging routes never adds Surplus and removes it wherever routes step in opposite directions at the same moment, so an averaged journey can be smoother than every route averaged.

## Contents

| Path | What it is |
|---|---|
| `MATHEMATICS.md` | Definitions, eleven lemmas with proofs, two corollaries, the conjecture and the computed results. |
| `CLAIMS.md` | Every claim, the piece it appears in, and the file and key that check it. |
| `essay1/` | The first essay's code archive, unchanged. `reproduce.py` writes `results.json`; its SHA-256 should be `4b28311b9684ea540969e7701bd79f899a4bb34e7264b1fe646265bd522064f5`. `data/` holds the per-run records of the October 2026 study; `original/` its frozen protocol, runner and scoring. |
| `essay2/` | The second essay's code: `code/surplus_lab.py` (rulers, exact route counting and averaging) and `code/reproduce.py` (Lemmas 1–9, the conjecture, every-start census, same-start simulation, the October records). Writes `results.json`, figures and a table. |
| `extra/` | `extra_checks.py`: Corollary 1 on every start up to six, the random scheduler on every start up to seven, spread of moments versus record of routes, Bradley–Terry, faster drift and echo (Lemmas 10–11). Writes `extra_results.json`. |
| `run_all.sh` | Runs all three and checks the first essay's hash. |
| `SHA256SUMS` | Checksums of every file as shipped. |
| `CITATION.cff` | How to cite this archive. |
| `LICENSE` | CC BY 4.0 for text, data and figures; MIT for code. |

## Running

Requirements: Python 3.9 or later. `essay2/code/reproduce.py` also needs `matplotlib` for its figures; everything else uses the standard library only. All random runs use fixed seeds.

```bash
bash run_all.sh
```

Run times on one laptop core: essay 1 about 25 s, essay 2 about 2 min, extra about 5 s. Each script prints what it checks and stops with an error if an exact claim fails.

## Exact and simulated

Lemmas 1–11 are proved in `MATHEMATICS.md`. Small cases (every start up to seven elements, the reversed line up to eight) are computed exactly, with integer or fraction arithmetic, over every route; for the reversed line of eight that is 48,608,795,688,960 routes, counted rather than listed (Lemma 6). Results for long lines (up to 200 elements) are simulations with fixed seeds, and are labelled as such.

## Licence and citation

Copyright © 2026 Alexander Sabine. Text, data and figures: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Code: MIT. See `LICENSE`. Please cite the essays by their DOIs (see `CITATION.cff`).
