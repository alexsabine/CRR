#!/bin/sh
# Builds arxiv_submission.tar.gz: the TeX source, only the figures the paper uses,
# and an anc/ directory of ancillary files (code, records, protocol, notes).
# arXiv shows the contents of anc/ on the abstract page; it does not run TeX on them.
set -e
cd "$(dirname "$0")"
rm -rf _arxiv && mkdir -p _arxiv/figs _arxiv/code _arxiv/anc
cp eagle_mole_journey.tex _arxiv/
cp code/reproduce.py _arxiv/code/
for f in $(grep -o 'figs/[A-Za-z0-9_]*\.\(pdf\|jpg\)' eagle_mole_journey.tex | sort -u); do cp "$f" _arxiv/figs/; done
unzip -q ../../eagle-mole/eagle_mole_materials.zip -d _arxiv/anc
tar -czf arxiv_submission.tar.gz -C _arxiv .
rm -rf _arxiv
tar -tzf arxiv_submission.tar.gz
