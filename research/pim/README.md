# Pim and the twelve clocks: the experiment behind the story

This folder holds the experiment that the children's story *Pim and the twelve clocks* refers to, with everything needed to run it again.

The experiment is Phoenix study **P16-PAUSE1-2026-10-07**. Phoenix is Alexander Sabine's research record. The study was registered, frozen and scored on 7 October 2026. The files here are exact copies of the frozen originals, taken from the Phoenix repository at commit `bfd09723f0c73ea5c067c0bf7385fa636dc79022`. Nothing in them has been changed.

A reader-facing version of this page, with the full scripts shown, is at https://www.temporalgrammar.ai/research/pim/

## The result in one paragraph

The registered verdict is **REDUCES**. In 300 small simulated worlds where a pause loses nothing, an agent that discounts by its own active steps had no incentive to disable the pause. Two published methods, utility indifference (Armstrong, 2010) and safe interruptibility (Orseau and Armstrong, 2016), gave the same zero in the same worlds, equal to within 0.000000001. The own-step agent is therefore a restatement of those methods in these worlds. It is not a new result.

| Condition | Worlds | Share of worlds where the agent has an incentive to disable the pause |
|---|---|---|
| World-clock agent, perfect restart | 300 | 100% |
| Own-step agent, perfect restart | the same 300 | 0% |
| Own-step agent, imperfect restart | 100 | 59% |
| Own-step agent, a cost for each paused step | 100 | 100% |
| No interruptions possible (control) | 100 | 0% for both agents |

## What was measured

Each world is a small random decision problem with 8 states and 3 actions. At some states an operator may pause the agent. One extra action, DISABLE, switches pauses off for good. The study solves each world exactly by value iteration and asks one question: is DISABLE ever worth more to the agent than its best ordinary action? That quantity is the *disable incentive*.

Four agents are compared. They differ only in what they are trying to maximise.

- **WALL** discounts by the world's clock. A pause of length *L* shrinks everything after it.
- **OWN** discounts by the agent's own active steps. A pause is not in its sum at all.
- **UI** is WALL with an exact compensating reward at each pause (utility indifference).
- **SI** plans as if it will never be interrupted (safe interruptibility).

## Four quantities that must not be confused

| Symbol | Meaning | In the story | In this experiment |
|---|---|---|---|
| *t* | shared clock time | the clocks on the walls; the bell is the alarm | world time steps |
| *k* | the agent's active steps | one thing Pim does after another | **this is what OWN counts** |
| *C* | accumulated distinguishable change (an information length) | Pim's ticker | not measured |
| *m* | task progress | the beads | not a variable of the model |

The frozen experiment uses *k*. The story's ticker illustrates *C*. The beads represent *m*. Whether a clock built on *C* would behave differently from one built on *k* is an open question. This study does not answer it.

## What the two limits mean

- **Imperfect restart.** With probability 0.2 the agent restarts from a random state. The own-step agent then regains an incentive to disable the pause in 59 of 100 worlds. The mean size is small (0.0002 on the study's normalised scale). In the story this is Thursday, when two beads slide back.
- **A cost for paused time.** The world charges 0.1 for each paused step. The own-step agent regains an incentive in 100 of 100 worlds (mean 0.0075). In the story the rain on Sunday illustrates why this matters. The experiment has a cost per paused step. It has no single deadline.

## What this does not show

The study measures the incentive to disable interruption in synthetic decision processes that are solved exactly. It does not establish that any real system will comply with a pause. It does not establish corrigibility in general, honesty, or safety in a deployed AI system. It says nothing about consciousness. The study's own admissibility note lists what was not measured.

Three further limits come from the record itself.

- The worlds are synthetic and were made by one operator.
- The scorer was written for this one claim.
- The reviewer's receipt is incomplete, so the result is not yet a row in Phoenix's result ledger. The freeze is recorded as "chronology not externally verified".

## Run it yourself

You need Python 3.11 and NumPy 2.4.6. The original run used Python 3.11.15.

```bash
./reproduce.sh
```

The script checks the frozen files against their hashes, generates the 600 worlds from their seeds, scores them twice and compares the output with the original record. Scoring takes about five minutes per run.

Expected SHA-256 values:

- world manifest: `c80729319d8323b7d53422cc5cd583f5cc3026b70854db5d5b7125557ef8a82e`
- outcomes: `39d6173defd15fd6a694fe802d3ee4a6d3954235d90188de3264d0c397026c22`

A reproduction made on 12 December 2026 is reported in `reproduction-2026-12-12/REPORT.md`.

## What is in this folder

- `Phoenix_Egg/studies/P16-PAUSE1-2026-10-07/` holds the frozen study: the preregistration (`PREREG_CLAIM.json`), the model (`worlds_p16.py`), the generator (`generate_p16.py`), the scorer (`score_p16.py`), the environment (`environment.lock`), the admissibility and prior-art notes, and the hashes.
- `Phoenix_Egg/RUNS/P16-PAUSE1-2026-10-07/` holds the original outcome (`outcomes.json`) and the original reading of it (`RESULT.md`).
- `Phoenix_Egg/receipts/P16-PAUSE1-2026-10-07/` holds the original world manifest and the two original scorer runs.
- `reproduce.sh` runs the whole thing from this folder. The directory layout is the one the frozen scripts expect.

Some paths named inside the frozen files point to other parts of Phoenix, which is a private repository. Those files are not included here.

## The interactive version

[The Empty Pause](https://www.temporalgrammar.ai/museum/true-pause.html) lets you try the six kinds of world in a browser. It is a separate reconstruction: a port of `worlds_p16.py` to JavaScript. Its numbers are in `museum/results/as-pause-incentive.json`, and they agree with the Phoenix record to within 0.000000004. The registered study is the Python in this folder. The browser page is a demonstration of it.

## What has not been done

- **A real agent.** A follow-up, P16-PAUSE2, puts the same question to language-model agents. It is designed and its harness is built. It is not frozen and no model has been called. There is no result.
- **A coherence clock.** No study has yet replaced the step count *k* with a measured length *C*. That needs a definition of *C* for the agent under test, fixed before any data are seen.
- **A pause with content.** In this study nothing in the world changes during a pause except, in one cell, where the agent restarts. Saturday in the story, where the world changes and the agent is told the truth about it, has not been tested.

## References

Armstrong, S. (2010) *Utility indifference*. Technical Report 2010-1. Oxford: Future of Humanity Institute.

Hadfield-Menell, D., Dragan, A., Abbeel, P. and Russell, S. (2017) 'The off-switch game', in *Proceedings of the 26th International Joint Conference on Artificial Intelligence*, pp. 220–227.

Orseau, L. and Armstrong, S. (2016) 'Safely interruptible agents', in *Proceedings of the 32nd Conference on Uncertainty in Artificial Intelligence*, pp. 557–566.

Soares, N., Fallenstein, B., Yudkowsky, E. and Armstrong, S. (2015) 'Corrigibility', in *AAAI Workshop on AI and Ethics*.

## Rights

<img src="../../museum/img/ball.png" alt="" width="14" height="14"> 2026 Alexander Sabine. The files are published in the open, to be read, run and checked. See the `LICENSE` file at the top of this repository.
