# Reproduction report, 12 December 2026

Study: Phoenix P16-PAUSE1-2026-10-07, from the Phoenix repository at commit `bfd09723f0c73ea5c067c0bf7385fa636dc79022`.

The frozen files were copied to a temporary folder with the original directory layout and run there. Nothing in the Phoenix record was changed. No code was adjusted.

Environment: Python 3.11.15 and NumPy 2.4.6, as in `environment.lock`. The platform was Linux 6.18.44 on x86-64. The interpreter was a different build of 3.11.15 from the original.

| Check | Result |
|---|---|
| Seven frozen files against `HASHES.sha256` | all OK |
| World manifest, 600 worlds regenerated from seeds | identical bytes to the original, SHA-256 `c80729319d8323b7d53422cc5cd583f5cc3026b70854db5d5b7125557ef8a82e` |
| Scorer, run a | identical bytes to the original `outcomes.json`, SHA-256 `39d6173defd15fd6a694fe802d3ee4a6d3954235d90188de3264d0c397026c22` |
| Scorer, run b | identical bytes to the original `outcomes.json`, same SHA-256 |

Discrepancies: none.

Verdict as printed by the frozen scorer: REDUCES (natural-time valuation = utility indifference = safe interruptibility in exact perfect-restart worlds).

This is a rerun of the same code on the same seeds by an assistant working for the author. It shows the record is reproducible. It is not an independent replication, and it does not complete the reviewer's receipt.
