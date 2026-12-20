#!/usr/bin/env bash
# Reproduce every bubble-sort number in the three pieces. See README.md.
set -euo pipefail
cd "$(dirname "$0")"
echo "== Essay 1: The Eagle, the Mole and the Journey to B"
( cd essay1 && python3 reproduce.py >/dev/null )
h=$(python3 -c "import hashlib;print(hashlib.sha256(open('essay1/results.json','rb').read()).hexdigest())")
if [ "$h" = "4b28311b9684ea540969e7701bd79f899a4bb34e7264b1fe646265bd522064f5" ]; then echo "   results.json hash matches the published one"; else echo "   HASH MISMATCH: $h"; exit 1; fi
echo "== Essay 2: How the Mole Became the Eagle (about 2 minutes)"
( cd essay2 && python3 code/reproduce.py >/dev/null ) && echo "   wrote essay2/results.json"
echo "== Extra checks: corollary, random scheduler, Bradley-Terry, drift and echo"
python3 extra/extra_checks.py
echo "All done."
