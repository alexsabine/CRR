# The mathematics of the Eagle and the Mole

Alexander Sabine. Every definition, lemma and proof behind the bubble-sort claims in three pieces: *The Eagle, the Mole and the Journey to B* ([doi:10.5281/zenodo.25388808](https://doi.org/10.5281/zenodo.25388808)), *How the Mole Became the Eagle* ([doi:10.5281/zenodo.25421250](https://doi.org/10.5281/zenodo.25421250)), and the essay *Meeting at the Edges*. The proofs are elementary and can be checked by hand. The code in this archive checks each one by computer (see `CLAIMS.md` for which file checks what).

In plain words. A line of children sorts itself by swapping neighbours who stand in the wrong order. The **Eagle** measures disorder from above, counting every pair out of order. The **Mole** measures it from inside, counting only neighbours out of order. On the Eagle's ruler every route is the same smooth descent. On the Mole's ruler routes stumble, and the stumbles cost extra distance, the **Surplus**. Averaging all routes cancels stumbles that happen at different moments, so the averaged journey can be smoother than every route that was averaged.

---

## 1. Setting

- A **line** of *n* elements is a permutation *p* = (*p*₁, …, *p*ₙ) of {1, …, *n*}. The sorted line is *e* = (1, …, *n*); the reversed line is *w*₀ = (*n*, …, 1).
- A **move** at position *i* is allowed when *p*ᵢ > *p*ᵢ₊₁, and exchanges the two.
- The **Eagle's ruler** is the inversion count Inv(*p*) = #{(*i*, *j*) : *i* < *j*, *p*ᵢ > *p*ⱼ} (the Kendall tau distance to *e*).
- The **Mole's ruler** is the descent count Des(*p*) = #{*i* : *p*ᵢ > *p*ᵢ₊₁}.
- A **route** from *w* is a sequence of lines *w* = *q*₀, *q*₁, …, *q*_L = *e*, each obtained from the one before by one move. *N*(*w*) is the number of routes from *w*; *N*(*w* → *q*) is the number of move sequences from *w* to *q*.

**Trace, travel, Surplus.** On a ruler *f* a route has trace *t*ₖ = *f*(*q*ₖ). Its **travel** is *C* = Σₖ |*t*ₖ₊₁ − *t*ₖ| (its total variation), its **direct distance** is *C** = |*t*_L − *t*₀| (its net change), and its **Surplus** is *S* = *C* − *C**. Its **rises** total *U* = Σₖ max(0, *t*ₖ₊₁ − *t*ₖ). The same definitions apply to any real sequence, including an averaged trace.

**Averaged journey.** For a probability measure μ on the routes of *w*, the averaged journey on ruler *f* is *m*ₖ = E_μ[*f*(*q*ₖ)]. Unless stated otherwise μ is uniform (every route weighted equally). The **random scheduler** instead picks one of the allowed moves with equal probability at each step, which weights routes differently.

---

## 2. Lemmas and proofs

**Lemma 1 (one move, one inversion).** Every move lowers Inv by exactly one. So every route from *w* has length Inv(*w*), exchanges each pair inverted in *w* exactly once and no other pair, and routes differ only in the order of the same exchanges. The Eagle's trace Inv(*w*), Inv(*w*) − 1, …, 0 is the same for every route.

*Proof.* A move exchanges neighbours *a* > *b*, which puts that pair right. Any other value *c* stands on the same side of both positions before and after the move, so its order against *a* and against *b* is unchanged. Hence Inv falls by exactly one. Moves only exchange inverted neighbours, so a pair once put right is never exchanged again, and a pair can only be put right by exchanging it. A route ends at *e*, where nothing is inverted, so it exchanges each inverted pair of *w* exactly once. ∎

**Lemma 2 (Surplus is twice the rises).** For any real sequence with *t*_L ≤ *t*₀, *S* = 2*U*. So every Mole trace has *S* = 2*U* and every Eagle trace has *S* = 0.

*Proof.* Let *D* be the total of the falls. Then *C* = *U* + *D* and *t*₀ − *t*_L = *D* − *U* ≥ 0, so *S* = (*U* + *D*) − (*D* − *U*) = 2*U*. A Mole trace ends at Des(*e*) = 0; the Eagle trace never rises (Lemma 1). ∎

*In words:* every step up has to be paid back by an extra step down, so each stumble costs twice.

**Lemma 3 (the Mole moves by at most one).** A move changes Des by −1, 0 or +1. So on the Mole's ruler *U* is the number of moves at which the count rises.

*Proof.* A move at *i* removes the descent at *i*. Only the comparisons at *i* − 1 and *i* + 1 can otherwise change. On the left, the neighbour *x* is now compared with the smaller *b* instead of *a*, so a descent can appear there but not disappear; on the right, the neighbour *y* is now compared with the larger *a* instead of *b*, with the same effect. The change is −1 + ε₁ + ε₂ with ε₁, ε₂ ∈ {0, 1}. ∎

By Lemma 1, the set of moves is fixed by the start, so on any ruler the Surplus of a route depends only on the *order* of its moves.

**Lemma 4 (counting routes; Stanley 1984, Edelman & Greene 1987).** Routes from *w*₀ are the reduced words of the longest permutation, and their number is the number of standard Young tableaux of staircase shape (*n* − 1, …, 1):

N(*w*₀) = C(*n*,2)! / ∏ᵢ₌₀ⁿ⁻² ∏ⱼ₌₀ⁿ⁻²⁻ⁱ (2(*n* − 2 − *i* − *j*) + 1).

This gives 1, 2, 16, 768, 292,864, 1,100,742,656 and 48,608,795,688,960 routes for *n* = 2, …, 8. The code checks the formula against direct counting.

**Lemma 5 (averaging never adds Surplus, and removes it where routes disagree).** Let μ be a probability measure on finitely many real sequences of the same length that share their first and last values, let *m*ₖ be their mean, and write Δₖ for a sequence's *k*th step. Then

E_μ[*S*] − *S*(*m*) = Σₖ ( E_μ|Δₖ| − |E_μ Δₖ| ) ≥ 0,

and the *k*th term is zero exactly when, among sequences of positive weight, the *k*th steps do not take both signs.

*Proof.* The sequences and their mean share first and last values, so *C** is the same for all of them. The travel of the mean is Σₖ |E Δₖ| by linearity of expectation, and the mean travel is Σₖ E|Δₖ|. Subtract. Each term is non-negative because |E *X*| ≤ E|*X*| (the triangle inequality), with equality exactly when *X* does not take both signs. ∎

*In words:* at each moment the average step is the average of everyone's steps. If half go up one and half go down one, everyone moved and the average moved by nothing. Only movement shared at the same moment survives.

**Corollary 1 (what averaging removes at each step).** Writing Δ⁺ = max(Δ, 0) and Δ⁻ = max(−Δ, 0), the *k*th term of Lemma 5 is 2 min(E Δₖ⁺, E Δₖ⁻). For sequences that end no higher than they begin, E *S* = 2 Σₖ E Δₖ⁺, which depends only on the joint distribution of consecutive values.

*Proof.* E|Δ| = EΔ⁺ + EΔ⁻ and EΔ = EΔ⁺ − EΔ⁻, and *x* + *y* − |*x* − *y*| = 2 min(*x*, *y*). The second part follows from Lemma 2 and linearity. ∎

**Corollary 2 (a contested comparison under Bradley–Terry).** Suppose a share *p* of comparisons between two answers favours the first, and the chance that the first is preferred is modelled as σ(*d*) = 1/(1 + e^(−*d*)), where *d* is the difference of their rewards. The maximum-likelihood *d* is log(*p*/(1 − *p*)), which is 0 at *p* = ½. A question that splits raters evenly receives the same learned difference as one about which every rater is indifferent.

*Proof.* The log-likelihood *p* log σ(*d*) + (1 − *p*) log(1 − σ(*d*)) is strictly concave, with derivative *p* − σ(*d*), which vanishes exactly when σ(*d*) = *p*. ∎

**Lemma 6 (the averaged journey by counting).** Under the uniform measure,

*m*ₖ = (1/*N*(*w*)) Σ_{Inv(*q*) = Inv(*w*) − *k*} *N*(*w* → *q*) *N*(*q*) Des(*q*),

E[*U*] = (1/*N*(*w*)) Σ_{moves *q* → *r*} *N*(*w* → *q*) *N*(*r*) max(0, Des(*r*) − Des(*q*)).

*Proof.* By Lemma 1 each route passes through exactly one line with Inv = Inv(*w*) − *k* at step *k*, and *N*(*w* → *q*)*N*(*q*) routes pass through *q* there. Each move *q* → *r* is used by *N*(*w* → *q*)*N*(*r*) routes. ∎

This makes exact averages over billions of routes a matter of seconds.

**Lemma 7 (symmetry of the reversed line).** From *w*₀, with *L* = C(*n*,2), the Mole's count after *L* − *k* moves of a uniformly random route has the same distribution as *n* − 1 minus the count after *k* moves. So *m*ₖ + *m*_{L−k} = *n* − 1.

*Proof.* Let *c*(*p*) = (*n* + 1 − *p*₁, …, *n* + 1 − *p*ₙ). Then Des(*c*(*p*)) = *n* − 1 − Des(*p*), and *c* commutes with exchanging positions. Given a route *q*₀, …, *q*_L, set *q*′ₖ = *c*(*q*_{L−k}). If *q*ₖ₊₁ comes from *q*ₖ by exchanging positions *i*, *i* + 1, then *q*ₖ₊₁ has an ascent at *i*, so *c*(*q*ₖ₊₁) has a descent there, and exchanging it gives *c*(*q*ₖ). So *q*′ is a route from *w*₀ to *e*, and *q* ↦ *q*′ is an involution that preserves the uniform measure. ∎

**Forced Surplus.** The forced Surplus of a start is the least Mole Surplus over its routes. A start *forces a step back* if that least Surplus is positive.

---

## 3. The tracker

A quantity takes a random step each moment, *x*ₜ = *x*ₜ₋₁ + *w*ₜ, and is seen through noise, *y*ₜ = *x*ₜ + *v*ₜ, with independent zero-mean noises of variances *Q* (the world's drift) and *R* (the senses' flicker). A tracker updates *x̂*ₜ = *x̂*ₜ₋₁ + *K*(*y*ₜ − *x̂*ₜ₋₁) with a fixed weight 0 < *K* < 1. All statements are in the stationary state.

**Lemma 8 (the best weight; Kalman).** The stationary error variance is

*E*(*K*) = ((1 − *K*)²*Q* + *K*²*R*) / (*K*(2 − *K*)),

minimised at *K** = (√(*Q*² + 4*QR*) − *Q*)/(2*R*), the root in (0, 1) of *RK*² + *QK* − *Q* = 0. When *Q* = *R*, *K** = (√5 − 1)/2 ≈ 0.618, the golden section.

*Proof.* The error satisfies *e*ₜ = (1 − *K*)(*e*ₜ₋₁ + *w*ₜ) − *Kv*ₜ, so *E* = (1 − *K*)²(*E* + *Q*) + *K*²*R*, which rearranges to the formula. Its derivative is 2(*RK*² + *QK* − *Q*)/(*K*(2 − *K*))², and the quadratic is negative at 0, positive at 1 and increasing, so it has one root in (0, 1), where *E* turns from falling to rising. ∎

**Lemma 9 (equanimity: at the best weight the tracker walks as far as the world).** The variance of the tracker's steps is *V*(*K*) = *K*(*Q* + 2*RK*)/(2 − *K*). It increases with *K* and equals *Q*, the variance of the world's steps, exactly when *K* = *K**.

*Proof.* The step is *K*(*e*ₜ₋₁ + *w*ₜ + *v*ₜ), with independent terms, so *V* = *K*²(*E* + *Q* + *R*). Substituting *E*(*K*) gives the formula. *V* = *Q* rearranges to *RK*² + *QK* − *Q* = 0. ∎

**Lemma 10 (a faster world lowers the weight on the past).** *K** depends only on ρ = *Q*/*R*: *K** = 2/(1 + √(1 + 4/ρ)), which rises with ρ and tends to 1. So the weight 1 − *K** that the best tracker keeps on its old estimate tends to 0. At ρ = 1, 10 and 100, 1 − *K** is 0.382, 0.084 and 0.010.

*Proof.* Divide the defining quadratic by *R* and rationalise. ∎

**Lemma 11 (a tracker refilled by its own echo).** Suppose a share *a* of each reading is the tracker's own last estimate played back to it: *y*ₜ = (1 − *a*)(*x*ₜ + *v*ₜ) + *a x̂*ₜ₋₁, with 0 ≤ *a* < 1 and weight 0 < *K* ≤ 1. Then the tracker behaves exactly as in Lemma 8 with weight *K*(1 − *a*). Its least possible error is *E*(*K**) when *a* ≤ 1 − *K**, and *E*(1 − *a*) > *E*(*K**) when *a* > 1 − *K**; it grows without bound as *a* → 1.

*Proof.* *y*ₜ − *x̂*ₜ₋₁ = (1 − *a*)(*x*ₜ + *v*ₜ − *x̂*ₜ₋₁), so the update is Lemma 8's with weight *K*′ = *K*(1 − *a*), which can range only over (0, 1 − *a*]. *E* falls up to *K** and rises after, so its least value on (0, 1 − *a*] is at min(*K**, 1 − *a*). ∎

*In words:* echo is the past disguised as news. With *Q* = *R* the best tracker keeps 38% of its old estimate, so it can absorb up to 38% echo by trusting its readings fully. Beyond that, nothing can trust a reading more than completely. The least error is 1.84 times the echo-free least at 70% echo and about 7 times at 90%. In a world drifting 10 times as fast as the flicker the margin is about 8%; at 100 times, about 1%.

---

## 4. Results computed but not proved

**Conjecture (the reversed line).** For every *n* ≥ 2 the uniform averaged Mole journey from *w*₀ never rises, so its Surplus is 0, while the mean route Surplus is positive for *n* ≥ 4. Verified exactly for *n* = 3, …, 8, where the mean route Surplus is 0, 1.000, 2.615, 4.838, 7.675 and 11.132. Lemma 7 gives the symmetry of the curve, not its monotonicity.

**Every start, uniform measure** (exact, *n* = 4, …, 7):

| | n = 4 | n = 5 | n = 6 | n = 7 |
|---|---:|---:|---:|---:|
| Unsorted starts | 23 | 119 | 719 | 5,039 |
| Starts whose routes differ in Surplus | 6 | 71 | 577 | 4,623 |
| Starts where some route steps back | 8 | 80 | 620 | 4,788 |
| … of which averaged Surplus is 0 | 1 | 17 | 139 | 1,214 |
| … mean share of Surplus kept by averaging | 0.75 | 0.51 | 0.32 | 0.19 |
| Starts that force a step back | 2 | 26 | 265 | 2,603 |
| … of which the average is smoother than every route | 0 | 13 | 213 | 2,410 |

So among starts of seven that force every route to step back, the average is smoother than the smoothest walkable route in 2,410 of 2,603 (93%).

**Every start, random scheduler** (exact, *n* = 4, …, 7). Averaging keeps on average 75%, 47%, 29% and 17% of the routes' mean Surplus; among starts that force a step back, the average is smoother than every route in 0, 15, 231 and 2,508. From the reversed line the average never rises for *n* = 3, 4, 6, 7, 8; for *n* = 5 it rises once, with averaged Surplus 1/27 against a mean route Surplus of 2.64.

**The reversed line of six.** 292,864 routes; 2,320 of them (0.79%) never step back; mean route Surplus 4.838; the averaged journey's Surplus is 0, and some of its values are not whole numbers.

**A spread of moments is not a record of routes.** From the reversed line of six, drawing the Mole's count at each move independently from its distribution over all routes gives walks of mean Surplus 4.690, of which 3.6% never step back (exact). A chain that keeps the distribution of each consecutive pair has mean Surplus 4.838, as Corollary 1 requires, but 1.0% never step back, against 0.79% of real routes.

**Same start, many routes** (random scheduler, simulated). The coefficient of variation of Surplus across routes of one start is 0.274, 0.097, 0.053, 0.028 and 0.016 for *n* = 10, 25, 50, 100 and 200; Surplus per move tends to about 0.51.

**The study of October 2026.** Adding immovable cells raised the delayed-gratification score by 20% (0.387 → 0.465) while backward steps fell by 61% (626 → 243 per run) and moves fell from 2,466 to 975 (exploratory, after the protocol was fixed). On 200 lines of 100, three choosers made 2,490 moves each and finished every line: preferring falls, 337 backward steps and score 0.070; random, 628 and 0.378; preferring rises, 323 and 0.414. The rule "never let the Mole's count rise" can finish from 92% of starts of four (22 of 24) but 25% of starts of nine (89,128 of 362,880), and from none of 200 lines of 100.

---

## References

- Edelman, P., & Greene, C. (1987). Balanced tableaux. *Advances in Mathematics*, 63(1), 42–99.
- Kalman, R. E. (1960). A new approach to linear filtering and prediction problems. *Journal of Basic Engineering*, 82(1), 35–45.
- Stanley, R. P. (1984). On the number of reduced decompositions of elements of Coxeter groups. *European Journal of Combinatorics*, 5(4), 359–372.
- Zhang, T., Goldstein, A., & Levin, M. (2025). Classical sorting algorithms as a model of morphogenesis: Self-sorting arrays reveal unexpected competencies in a minimal model of basal intelligence. *Adaptive Behavior*, 33(1), 25–54.
