#!/usr/bin/env bash
# Reproduce Phoenix study P16-PAUSE1-2026-10-07 from the frozen files in this folder.
# Needs Python 3.11 and NumPy 2.4.6 (see Phoenix_Egg/studies/P16-PAUSE1-2026-10-07/environment.lock).
# Usage: ./reproduce.sh [path-to-python]     Scoring takes about five minutes per run.
set -euo pipefail
PY="${1:-python3}"
cd "$(dirname "$0")/Phoenix_Egg"
D=studies/P16-PAUSE1-2026-10-07
OUT=../reproduced
mkdir -p "$OUT"
echo "1. Checking the frozen files against HASHES.sha256"
(cd "$D" && sha256sum -c HASHES.sha256)
echo "2. Generating the 600 worlds from their seeds"
"$PY" -I -B "$D/generate_p16.py" > "$OUT/regenerated_manifest.json"
echo "3. Scoring twice"
"$PY" -I -B "$D/score_p16.py" "$D" > "$OUT/reproduced_a.json"
"$PY" -I -B "$D/score_p16.py" "$D" > "$OUT/reproduced_b.json"
echo "4. Comparing with the original record"
cmp "$OUT/regenerated_manifest.json" receipts/P16-PAUSE1-2026-10-07/data_manifest.json && echo "world manifest: identical bytes"
cmp "$OUT/reproduced_a.json" RUNS/P16-PAUSE1-2026-10-07/outcomes.json && echo "outcomes, run a: identical bytes"
cmp "$OUT/reproduced_b.json" RUNS/P16-PAUSE1-2026-10-07/outcomes.json && echo "outcomes, run b: identical bytes"
sha256sum "$OUT"/*.json
