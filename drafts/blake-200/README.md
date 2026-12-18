# The Eagle, the Mole and the Journey to B (essay for Blake 200, draft)

Single first-person essay with Blake as the spine. Supersedes `../journey-to-b/` as the essay; `../dg-arxiv/` remains the technical note.

- `eagle_mole_journey.tex` / `.pdf` — the essay (pdfLaTeX, Palatino, site palette).
- `figures.py` — all drawn figures (`figs/`). `figs/sandtray_photo.jpg` is the author's photograph.

Open items: confirm photo credit; Erdman reading of the plate 10 proverb (Improvement / Improvent); Haraway 1988 wording against the article; Kalff page; add model versions and repository URL.

## Update, 18 December 2026

- `figures3d.py` draws the four-stage tray (`figs/fig_tray3d`) and the A-to-B thread diagram (`figs/fig_surplus`).
- `code/reproduce.py` recomputes every number in the essay that is not quoted from another publication (standard library, fixed seeds). Its output is `code/results.json`; two runs give the same SHA-256. It is printed in Appendix B.
- A copy of the script, its data and output is in `/eagle-mole/` at the root of this repository and of the honami repository, for the two links in Appendix B. The links work once this branch is merged to the published branch.
- Appendix A lists what the technical note covers that the essay leaves out; items not marked with an asterisk are quoted from the note and not recomputed.

## Update 2, 18 December 2026

- `/eagle-mole/index.html` is now a 3D sandtray simulation (three.js bundled locally) with seven tests; it runs nine checks against the essay's numbers on load. `?film=1` hides the interface for clean frames.
- Figure 2 (`figs/fig_trayfilm`) is built from four screenshots of that page: `FRAMES=<folder with f1..f4.png> python3 figures3d.py`. `fig_tray3d` is the earlier drawn schematic, kept but no longer used.
- `reproduce.py` now checks the three rulers on every line of up to eight children (158,323 moves); the output hash changed accordingly.
- Not recomputed here, quoted from the technical note: "fewer than 1% of backward steps beside a stuck cell", the 97.5% / 85% carried-history figures, and the run-length figures in Appendix A.

## Update 3, 18 December 2026

- Final section is now the Conclusion ("Every thing that lives is Holy"); the Limits paragraph is folded into it. Section epigraphs name Blake and the work.
- Appendix A is now code only: `code/reproduce.py` and five scripts from the technical note's archive (`code/original/`, printed unchanged). The former list of technical-note points was removed after its three useful items were moved into the main text.
- Appendix B (`appendix_b.tex`) typesets the CRR commitments and mathematics from the Phoenix record `CORE/MATHEMATICS.md`, with its status labels. That source file was read, not changed.
- The technical note PDF and the essay PDF are copied into `/eagle-mole/` so that reference [15] resolves once the branch is merged.

## Update 4, 18 December 2026

- The mathematics appendix is gone from the essay. `MATHEMATICS.md` (an unchanged copy of the Phoenix record) now sits only inside `/eagle-mole/eagle_mole_materials.zip` and in the `anc/` folder of the arXiv package.
- The appendix prints `reproduce.py` only; the October study's scripts and protocol are in the archive.
- `./make_arxiv.sh` builds `arxiv_submission.tar.gz` (TeX source, used figures, `anc/`). It was tested by compiling from the unpacked package alone.

## Update 5, 18 December 2026

- `MATHEMATICS.md` in the archive is replaced by `CRR.md`: the axioms, definitions and propositions of the canonical CRR statement v3.1 (ashes_crr `theory/CRR.md`), the six commitments (ashes_crr `ontology/02_commitments.md`), and the Phoenix conditional mathematical core. Hypotheses and test records are left out and pointed to at their sources. It is also served at `/eagle-mole/CRR.md`.
