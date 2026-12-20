# Claims and where each is checked

Pieces: **E1** *The Eagle, the Mole and the Journey to B*; **E2** *How the Mole Became the Eagle*; **ME** *Meeting at the Edges*; **F** further results that support them, not stated in the three pieces. "Proof" points to `MATHEMATICS.md`. A key such as `choosers.low.mean_score` is a path in the named `results.json`.

## The two rulers and the Surplus

| Claim | In | Proof | Checked by |
|---|---|---|---|
| Every move lowers the Eagle's count by exactly one; every route from a start makes the same swaps in a different order | E1, E2, ME | Lemma 1 | `essay1` `lemma_checks_n2_to_8.eagle_always_minus_one`; `essay2` `lemmas.A1_same_moves_and_eagle_straight` |
| A move changes the Mole's count by −1, 0 or +1 | E1, E2 | Lemma 3 | `essay1` `lemma_checks_n2_to_8.mole_change_in_minus1_0_plus1`; `essay2` `lemmas.unit_steps_n_le_7` |
| Surplus = total variation minus net change = twice the rises (S = 2U) | E2, ME | Lemma 2 | `essay2` `lemmas.A2_S_equals_2U`; `october.*.S_equals_2B` |
| 2 4 1 3 → 2 1 4 3: the Eagle's count goes 3 → 2, the Mole's 1 → 2 | E1, ME | Lemmas 1, 3 | `essay1` `four_stage_2413`; `extra` `one_move_two_stories` |
| Six children reversed: 292,864 routes, each of 15 swaps | E2, ME | Lemmas 1, 4 | `essay2` `lemmas.A3_route_counts`, `exemplars.654321.routes` |
| Route counts 1, 2, 16, 768, 292,864, 1,100,742,656, 48,608,795,688,960 for n = 2…8 | E2 | Lemma 4 | `essay2` `lemmas.A3_route_counts`, `lemmas.A3_agree` |
| Mean route Surplus from six reversed is 4.84 ("nearly five"); 2,320 routes (fewer than 1 in 100) have none | E2, ME | Lemma 6 | `essay2` `exemplars.654321.mean_route_surplus`, `.mole_surplus_distribution`; `essay1` `census.6.reversed_routes_without_a_rise` |

## Averaging

| Claim | In | Proof | Checked by |
|---|---|---|---|
| Averaging never adds Surplus and removes it exactly where routes step in opposite directions | E2, ME | Lemma 5 | `extra` `corollary1_every_start_n3_to_6` (the identity, exactly, uniform measure, every start n ≤ 6); `extra` `random_scheduler` (the inequality, asserted on every start n ≤ 7) |
| Averaging removes 2·min(E rise, E fall) at each move | F | Corollary 1 | `extra` `corollary1_every_start_n3_to_6` (exact, 866 starts) |
| Half up one, half down one: everyone moved, the average did not | ME | Lemma 5 | `extra` `back_of_envelope` |
| The averaged journey from the reversed line never rises (n = 3…8); its Surplus is 0 | E2, ME | Conjecture (verified) | `essay2` `lemmas.C1_reversed_line` |
| Its values need not be whole numbers; no route walks it | E2, ME | — | `essay2` `exemplars.654321.averaged_journey`, `.routes_walking_the_average` |
| Symmetry m_k + m_{L−k} = n − 1 | E2 | Lemma 7 | `essay2` `lemmas.A6_symmetry_max_error` |
| Every-start table, n = 4…7; average smoother than the smoothest route in 2,410 of 2,603 forcing starts of seven (93%) | E2, ME | Lemma 6 | `essay2` `every_start` |
| Random scheduler: shares kept 75/47/29/17%; smoother in 0/15/231/2,508; n = 5 reversed rises once (1/27) | F | Lemma 5 | `extra` `random_scheduler` |
| Independent moments: mean Surplus 4.69, 3.6% never step back; pair chain: 4.84, 1.0% | F | Corollary 1 | `extra` `spread_vs_record_reversed6` |
| Dee and Eli: 3 and 8, then 8 and 3; the average is 5.5 both times | ME | Lemma 5 | `extra` `dee_and_eli` |

## The ruler is chosen (the October 2026 study and the choosers)

| Claim | In | Checked by |
|---|---|---|
| Adding stuck cells: score +20% (0.387 → 0.465), backward steps −61% (626 → 243), moves 2,466 → 975 | E1, E2, ME | `essay1` `october_study."cv_immovable,k=0"` and `"cv_immovable,k=3"`; `essay2` `october.cv_immovable|0`, `|3` |
| Three choosers on 200 lines of 100, about 2,490 moves each: 0.070 / 337; 0.378 / 628; 0.414 / 323 | E1, ME | `essay1` `choosers.low`, `.random`, `.high` |
| "Never let the Mole's count rise": 92% of starts of four can finish (22/24), 25% of nine (89,128/362,880), 0 of 200 lines of 100 | E1, ME | `essay1` `census.*.can_finish_without_a_rise`, `choosers.veto.finished` |
| Same start, many routes: CV 0.274 … 0.016 for n = 10 … 200; Surplus per move about 0.51 | E2 | `essay2` `same_start.spread` (simulated) |

## Machines, holding and echo

| Claim | In | Proof | Checked by |
|---|---|---|---|
| 50 of 100 raters split: Bradley–Terry learns a difference of exactly 0, as for indifference | ME | Corollary 2 | `extra` `bradley_terry` |
| Best weight 0.618 when world and senses are equally uncertain | E1, E2, ME | Lemma 8 | `essay1` `equanimity."q=1,r=1"`; `extra` `tracker.K_star_Q_eq_R` |
| At that weight, and only there, the tracker walks as far as the world | E1, E2, ME | Lemma 9 | `essay1` `equanimity.*.simulated_steps_relative_to_world`; `extra` `tracker.step_variance_at_K_star_equals_Q` |
| Echo up to 38% can be absorbed; best error 1.84× at 70% echo, about 7× at 90% | ME | Lemma 11 | `extra` `tracker.echo_best_error_relative_to_no_echo_Q_eq_R`, `tracker.echo_simulation_vs_formula` |
| Drift 10× the flicker: margin about 8%; 100×: about 1% | ME | Lemma 10 | `extra` `tracker.drift` |

## Not included

*Meeting at the Edges* also reports a toy simulation in which a new generation regrows a culture from a stored memory (Surplus 3.87 against 2.54; ten kept routes better than the average of five hundred; replacing versus adding). That simulation belongs to work still in review, and its code will be added here when the review is finished.
