# CRR: Coherence, Rupture, Regeneration

## Axioms, mathematics and commitments

This file states the framework and nothing else. It gives the axioms, the
definitions, the mathematics that follows from them under stated assumptions,
what is left open, and the metaphysical commitments. It makes no empirical
claim. Hypotheses and the record of their tests are kept with the sources:

- canonical statement, v3.1 (September 2026): https://github.com/alexsabine/ashes_crr/blob/main/theory/CRR.md
- the commitments: https://github.com/alexsabine/ashes_crr/blob/main/ontology/02_commitments.md
- the conditional mathematical core (Part II below): the Phoenix record `CORE/MATHEMATICS.md`

Every line carries a status.

| tag | meaning |
|---|---|
| **A** | axiom: a commitment, not derived |
| **D** | definition |
| **P** | proposition: standard mathematics, labelled so that nobody mistakes it for a discovery |
| **O** | open: the theory does not yet fix this |
| **C** | metaphysical commitment |
| **BASE / ASSUMPTION / RESULT / ONTOLOGY / OPEN** | the labels of Part II |

CRR is a process theory of how a finite system moves through time. It has one
state function (coherence, an arc length), one kind of event (the cut), and
one rule for what comes after a cut (regeneration from what has settled). It
is shaped like thermodynamics and not like mechanics: it supplies a unit, a
state function, an inequality that is an equality in a limiting case, and
maximum-entropy forms for what it cannot derive. It has no equations of
motion.

---

# Part I. The canonical statement

Axiom numbers follow the source; the gaps are the source's own.

## 1. Carrier, metric, unit

**[A1] Carrier and metric.** A finite system's state is a point x on a
statistical manifold, and its history is a curve x(t) on that manifold. The
manifold carries the Fisher–Rao metric g. (Čencov's theorem fixes g up to a
positive scale; CRR fixes the scale by A1′.)

**[A1′] The unit is the system's own resolvable step.** Lengths on the
manifold are counted in units of σ, where σ is the smallest change the system
itself resolves. For a point process, one event is one step, and time is
natural time: the event count. For a continuous trace, one occasion statistic
is chosen in advance and σ is estimated from its residual across occasions.
The recording instrument's sample-level noise is not the unit.

**[D1] Resolution.** ρ := (extent of one monotone half-turn) / σ, the number
of resolvable steps in a half-turn. ρ is a measured property of a system
under an instrument. CRR does not predict ρ.

**[D2] Coherence.** Since the last cut at time t_n,

    C(t) = ∫_{t_n}^{t} √( ẋ(τ)ᵀ g(x(τ)) ẋ(τ) ) dτ

the Fisher–Rao arc length travelled, measured in units of σ. C is real-valued.

**[D3] Chord.** C*(t) = d_FR( x(t_n), x(t) ), the geodesic distance from the
last cut to the present state, in units of σ.

**[P1] Arc dominates chord.** C ≥ C*, with equality iff the path is a
geodesic (in one dimension: iff the segment is monotone). This is the
triangle inequality for a length metric and holds in every metric space; it
is not a result of CRR.

**[D4] Lived surplus.** S := C − C* ≥ 0 (by P1). S = 0 iff the occasion was
traversed without backtracking at resolution σ. Everything a system does
beyond the shortest route between where it was and where it is, is S.

## 2. The cut

**[A3] The cut is the oriented antipode on the carrier.** Where the system is
cyclic, its carrier is a rotor u ∈ ℝ/Lℤ (intrinsic phase, a circle of
circumference L). The cut fires when the phase has advanced half a turn from
the last cut:

    δ(Now) = δ( u(t) − u(t_n) − L/2 )

The cut has no duration and no content. It does four things: it partitions
the history into settled past and open future; it settles the occasion just
completed, with its C_m, C*_m and S_m; it resets C to zero; it orients the
next half-turn.

**[D5] Occasion.** The interval between consecutive cuts. Each completed
occasion m carries (C_m, C*_m, S_m). For a point process, the cut is the
event itself and an occasion is one inter-event interval.

**[O3] Cut without a rotor.** For non-cyclic becoming nothing yet sets L.
Natural time gives the unit for point processes but not the cut.

## 3. Regeneration

**[A6] The next occasion is seeded from the settled past at bounded
strength.** The successor state is the Fisher–Rao Fréchet mean of past
occasion contents Φ_m under weights π_m, at a fixed strength κ:

    X_{n+1} = argmin_y Σ_m π_m · d²_FR( y, Φ_m )

The weights are a maximum-entropy distribution over occasions subject to one
history constraint. The strength is bounded: regeneration returns a
reweighted content, never an accumulated count.

**[P2] Surplus weights.** MaxEnt over occasions with ⟨S⟩ fixed gives the
Gibbs form π_m ∝ exp(β S_m), β set by the constraint value. Standard
(Jaynes). CRR does not fix β.

**[P3] Age weights.** MaxEnt with mean age fixed gives geometric weights
π_k ∝ q^k over age k, with ⟨k⟩ = q/(1−q). Standard. CRR does not fix q.

**[O2] Which constraint.** Surplus (P2) and age (P3) do not coarse-grain into
each other. Which of them holds is open.

## 4. Path length in a parametric model

**[D6] Arc for a parametric model.** For a model with predictive distribution
p_θ(y|x) and a fixed probe set, the Fisher–Rao length of one update is, to
second order, √(2·KL(p_{θ_{t−1}} ‖ p_{θ_t})) averaged over the probe. So

    C  = Σ_t √( 2·KL_t ),
    E  = KL( p_{θ_0} ‖ p_{θ_T} )   (endpoint displacement),
    C* = √(2E),   S = C − C*.

## 5. Retention

CRR supplies the unit; the amount of past a system carries is a property of
the system's own dynamics.

**[P4] Kalman identity.** For a scalar random-walk state with process
variance q and observation variance r, the steady-state Kalman gain depends
on the data only through the Fisher speed v = √(q/r):

    K(v) = (v/2)·( √(v² + 4) − v ),   K(1) = 1/φ = (√5 − 1)/2,   K → 1 as v → ∞.

Standard (textbook steady-state Riccati). CRR's reading is that √(q/r) is a
speed in Fisher units; the formula itself is not CRR's.

**[O1] Retention depth.** Whether the memory depth of a system follows from
its own state model, with no other parameter, is open.

## 6. Natural time

**[P5] Exponential retention in natural time is a power law in shifted clock
time iff p = 1.** If events arrive at rate λ(t) = K·(t + c)^{−p} and the
system retains with e^{−A(t)/ρ}, A(t) = ∫λ, then retention is
((t + c)/c)^{−K/ρ} exactly when p = 1, and a stretched or compressed
exponential otherwise. Standard calculus. This is a consistency relation.

## 7. Prohibitions

**[A7] Relational tense.** What is future for a system can only be fed by
what is already past for something. Nothing is fed by a future.

**[A8] No valence, no certainty.** Persistence proves regeneratability, not
truth. CRR supposes ontologically that the future has no content. It does
not prohibit predicting the future of a finite system from its settled past;
such a forecast is a prediction with an error distribution, and never
knowledge of the future. CRR makes no claim that the content or clock time
of a future occasion is fixed.

## 8. The six commitments

These are metaphysical in the plain sense: they say what a system is, what
time is, and what memory is.

**[C1] Change is distinguishability** (A1). A system's carrier is a
statistical manifold with the Fisher–Rao metric: two states are as far apart
as they are distinguishable. Distance is the difficulty of telling one state
from another.

> Two things are "far apart" if you could easily tell them apart, and "close" if you could not.

**[C2] The unit is the system's own** (A1′, D1). One resolvable step of the
system's own change, with no external ruler.

> Measure each thing with its own ruler, not ours.

**[C3] Time is occasioned** (A3, D5, O3). The Now is a cut with no duration
and no content, at the antipode of the last cut on the system's intrinsic
phase. What exists is a sequence of settled occasions, each with its arc,
chord and surplus. Where there is no rotor there is no cut.

> Time comes in chunks, and each chunk ends at a line that is nothing.

**[C4] The past has content; the future has none** (A7, A8). Nothing is fed
by a future. The future has no content, no valence and no certainty. A
forecast is a comparison, never knowledge.

> What has happened is real; what has not happened is blank; and nothing blank can push on now.

**[C5] Regeneration is re-weighting, never accumulation** (A6, P2, P3, O2).
The next occasion is seeded from the settled past as a Fréchet mean under
maximum-entropy weights over occasions, at bounded strength.

> Each new moment is made from a blend of old moments, and the blend never just adds them up.

**[C6] Change keeps its own clock.** A quantity that CRR names (the arc
between a system's own events, the antipode, path length) is to be compared
with the conventional quantity (clock time, the extremum, the endpoint) as a
predictor of what the system does. This is the commitment that is open to
test.

> CRR bets that its own way of counting time says more than a stopwatch.

---

# Part II. A conditional mathematical core

Part I leaves several things unfixed. This part chooses one explicit carrier
and adds assumptions one at a time, so that each result can be seen to rest
on what was assumed. `BASE` is a baseline definition or commitment from
Part I. `ASSUMPTION` is added here. `RESULT` follows under the stated
assumptions. `ONTOLOGY` is an interpretation. `OPEN` needs another rule.

## I. Statistical carrier and two different distances

**BASE A1/D2/D3.** The carrier is statistical, coherence is accumulated
Fisher–Rao arc in independently fixed units `sigma`, and the chord is the
Fisher–Rao geodesic distance on the chosen carrier. The baseline does not
determine the velocity in that integral.

**ASSUMPTION R1.** Select an identifiable *embedded circle* of strictly
positive distributions `p(z|theta)` with `theta` modulo `2pi` and induced
Fisher metric

```text
g(theta) = E_theta[(d log p(z|theta)/dtheta)^2] > 0,
s(theta) = integral[0,theta] sqrt(g(v)) dv,
ell = integral[0,2pi] sqrt(g(v)) dv,    a = ell/2.
```

The circle's **intrinsic** geodesic distance is
`d_circle(s1,s2) = min(r, ell-r)` where `r=(s2-s1) mod ell`.
Only with this choice does an intrinsic half-turn have chord `a`.
The geodesic in the *ambient* probability simplex can be strictly shorter:
if the baseline intended that distance, the next surplus proposition changes.

This is a real, checkable ambiguity. For
`p_j(theta)=[1+0.6 cos(theta-2pi j/3)]/3`, `j=0,1,2`,
the first Fourier component is `sum_j p_j exp(2pi i j/3)=0.3 exp(i theta)`:
the circle is identifiable. Its circumference is about `2.794018`.
From `theta=0.4`, the Fisher cut is `3.637349`, whereas the physical angular
antipode is `3.541593`. The intrinsic half-chord is `1.397009`; the
full-simplex Fisher–Rao distance `2 arccos(sum_j sqrt(p_j q_j))` is `0.880169`.
A monotone Fisher half-turn therefore has **positive** surplus if D3 uses the
ambient simplex distance. `S=0 iff monotone` requires the *intrinsic* carrier.

The resolution `sigma>0` has **Fisher-length units** and must be calibrated on
training data independently of the cut/event tested. In baseline A1′, a
continuous occasion statistic's residual may be in raw amplitude units;
that value cannot directly divide a Fisher arc. Either push it through the
predeclared statistical carrier and choose a *fixed* reference calibration,
or explicitly model state-dependent detectability and rederive the claims.
For Bernoulli `p`, `g(p)=1/[p(1-p)]`: a raw increase of `0.01` has Fisher
length about `0.03263` at `p=0.1` and `0.02000` at `p=0.5`.
Scaling both the metric length and `sigma` by the same constant leaves
dimensionless coherence unchanged. It does not fix a physical rate or an
instrument bandwidth.

## II. The cut is a first passage, not a distributional equation of motion

**ASSUMPTION R2.** Lift `s` to a continuous unwrapped path `s_t` and, if the
next occasion occurs, define

```text
t_(n+1) = inf { t > t_n : s_t - s_(t_n) = a }.
```

For an adapted continuous path this is a stopping time. It may be infinite if
the system stalls. A rotor cut is local; the Growing Block's boundary of now
would exist between cuts as well.

Define the right-continuous counting process with unit *clock-time* atoms:

```text
N_t = sum[k>=1] 1_{t_k <= t} = sum[k>=1] Theta(t-t_k),
dN_t = sum[k>=1] delta_(t_k)(dt).
```

`Theta(0)=1` is only a chosen event-order convention. Where `s` is smooth,
has exactly one crossing of a fixed phase target and `ds/dt != 0` there,
`delta(t-t_k) = |ds/dt(t_k)| delta(s(t)-s(t_k))`. The bare phase delta has
clock-time mass `1/|ds/dt(t_k)|`; recrossings make even the flux expression
count the wrong events. If speed is zero at the root, the simple delta
change-of-variables rule fails. The first-passage measure `dN` is primary.

Discrete recordings can miss a complete crossing and return between samples.
Interpolation in `first_passages` checks only the *piecewise-linear measured
path*. Sampling adequacy is an empirical obligation.

## III. Exact path geometry and its limitation

**RESULT R3, within the intrinsic one-dimensional circle.** On a completed
half-turn, let `B_n = integral[t_n,t_(n+1)] max(-ds/dt,0) dt`. Forward travel
`P_n` obeys `P_n - B_n = a`. Therefore

```text
C_n = (a + 2 B_n)/sigma,
C*_n = a/sigma,
S_n = C_n - C*_n = 2 B_n/sigma >= 0.
```

A monotone half-turn has `S=0` whatever its clock duration. This identity is
standard path-length arithmetic, not evidence for a new physical law. On an
augmented state space with radial/amplitude excursions, calculate the full
Fisher arc and intrinsic chord; `S=2B/sigma` need not hold.

Time reparameterization `s(t) -> s(ct)` preserves `C`, `C*`, `S`, and the
cut sequence but divides clock intervals by `c`. Information geometry alone
cannot determine physical seconds.

## IV. Physical laws are constitutive additions

**ASSUMPTION R4 (overdamped).** Independently measure positive physical
friction `zeta(s,m)` and specify a continuous periodic potential `U`:

```text
zeta(s,m_n) ds/dt = tau - dU(s;m_n)/ds + eta_t,
U(s+ell;m) = U(s;m),        t_n < t < t_(n+1).
```

`tau ds` is a nonconservative driving one-form on the circle with circulation
`tau ell`; no periodic scalar potential produces that circulation. A constant
`tau` *in Fisher arc* is an explicit idealization, not generally a constant
mechanical torque in physical angle. The Fisher metric and `zeta` are distinct;
`zeta=constant` is a special case, not a universal CRR identity.

If `eta=0`, `|U_s|<=A<tau`, and `0<zeta_min<=zeta<=zeta_max`, then

```text
T_n = integral[s_n,s_n+a] zeta(s,m_n)/(tau-U_s(s;m_n)) ds,
zeta_min a/(tau+A) <= T_n <= zeta_max a/(tau-A).
```

With locally Lipschitz `U_s` and `zeta`, bounded occasion contents (or an
otherwise closed, unique seed update), these conditions give a unique
forward deterministic hybrid path by solving each ODE interval, applying
the unique event update, and repeating. The positive lower bound on `T_n`
rules out infinitely many cuts in finite time. This is a standard hybrid-ODE
argument; it does not prove objective openness.

An explicit statistical carrier with `g=1` and `ell=2pi` is the family of
two-dimensional Gaussians with unit covariance and mean
`(cos(s), sin(s))`: the Fisher metric of the mean is the Euclidean metric,
so the mean's tangent has unit Fisher norm. This specifies the carrier used
in the next example; its *intrinsic* circle chord is `pi` even though a
shorter route exists in the full Gaussian mean plane.

`DrivenRotor` implements the periodic family
`U=A(m)cos(2pi s/ell)` and permits any positive Fisher circumference;
the bound on `|U_s|` is then `2pi|A|/ell`.

For `U=A(m) cos(s)`, `zeta=1`, `tau=2`, `A=1`, `ell=2pi`, the `0->pi` and
`pi->2pi` occasions last `1.209200` and `2.418399`. Both have `C=pi/sigma`
and `S=0`. A predeclared bounded coupling such as
`A(m)=A0+kappa*tanh(m)` with independently fixed `kappa` allows settled
memory to change later durations while retaining a uniform rotation bound
when `tau>2pi(|A0|+|kappa|)/ell`. Age decay `q` and coupling strength
`kappa` are distinct parameters.

For an inertial rotor originally measured in physical angle, transforming
`I_theta theta_ddot + Gamma_theta theta_dot = tau_theta - V_theta`
to the Fisher coordinate requires

```text
M(s) s_ddot + (1/2) M'(s) s_dot^2 + zeta(s) s_dot = F_s,
M(s)=I_theta/g(theta(s)),  zeta(s)=Gamma_theta/g(theta(s)),
F_s=(tau_theta-V_theta)/sqrt(g(theta(s))).
```

The extra connection term is forced by coordinate covariance. Taking a
constant inertia in both coordinates would generally be inconsistent.

An **optional stochastic** extension uses
`d eta_t = -lambda eta_t dt + nu dW_t` as external correlated force.
`eta` is continuous, so `s` remains absolutely continuous on compact
intervals under the stated regularity and its Fisher variation remains
finite. Feeding white noise directly into `ds` gives Brownian paths of
infinite continuous variation. A stochastic law gives conditional outcomes;
interpreting future innovations as ontically new is a further `ONTOLOGY`
commitment, not a theorem of stochastic notation.

## V. Regeneration: past-only but not automatically unique

**ASSUMPTION R5 (one chosen history constraint).** Let `Phi_j` be measurable
content of the *completed* occasion `j`; choose age weights `q^(n-j)` with
`0<=q<1`. On a separately specified content space `Y`, the literal
Fréchet proposal after `t_(n+1)` is

```text
m_(n+1) in argmin_{y in Y} sum[j=0,n] q^(n-j) d_Y(y,Phi_j)^2.
```

Normalization does not affect the argmin. On finite age support, these
geometric weights uniquely maximize Shannon entropy given normalization and
a specified mean age. **There is no universal value of `q`.** If `Y` is a
circle, uniqueness can fail even with strictly decaying geometric weights:
three contents `(0,0,pi)` with `q=(sqrt(5)-1)/2` put equal total weight at
`0` and `pi`; the two means `pi/2` and `3pi/2` tie. This algebraic `q` is
a counterexample, not a prediction of a golden-ratio constant. Use a
geodesically convex content domain with a verified unique mean or declare an
independently fixed tie-break rule.

For a *flat scalar* content coordinate and an explicit prior `m_0`, a
convex averaging closure is

```text
m_(n+1) = q m_n + (1-q) Phi_n
```

It is the exact minimizer of
`q^(n+1)(y-m_0)^2+(1-q) sum[j=0,n] q^(n-j)(y-Phi_j)^2`.
On a curved manifold this recursion is not generally the full Fréchet mean.
It remains within the convex hull of `m_0` and the `Phi_j` **when those
contents are bounded**. Weights alone do not bound its magnitude: for
`Phi_j=j`, the seed grows without bound as `j` grows. It also cannot turn
an accumulated input count into a nonaccumulated physical memory by fiat.
The Heaviside gate is equivalent to including only event marks whose cut
time is `<=t`; a future mark cannot contribute before its cut. Finite memory
changes *causal influence*, not the Growing Block claim that the past exists.

The old A6 calls the successor **state** a Fréchet mean. Here the seed `m`
is distinct from continuous phase `s`: that is an **explicit revision**.
To insist on an instantaneous jump of the entire phase to the mean requires
an independently specified reset/impulse, length, and energy budget.

## VI. Conditional energy and length bounds

With fixed `m_n` and no external fluctuating force, frictional dissipation is

```text
Q_n = integral[t_n,t_(n+1)] zeta(s,m_n) (ds/dt)^2 dt
    = tau a - [ U(s_(n+1);m_n) - U(s_n;m_n) ] >= 0.
```

With correlated drive add `integral eta_t ds_t` to the energy balance.
If the potential changes at the cut, include the **event intervention work**
`W_cut=U(s_cut;m_(n+1))-U(s_cut;m_n)` and any cost of physical memory itself.

**RESULT R6.** The Cauchy–Schwarz inequality and `zeta>=zeta_min` give

```text
Q_n T_n >= zeta_min (integral |ds|)^2
         = zeta_min (a+2B_n)^2
         = zeta_min sigma^2 (C*_n+S_n)^2.
```

This is a conditional *lower bound at fixed duration*. Positive `S` is not
entropy; a bursty path with `S=0` can dissipate more than a slow path with
`S>0`. The physically relevant minimum-energy metric is friction, not
necessarily Fisher. The bound is existing thermodynamic-length mathematics
applied to this occasion; the CRR naming is not a new thermodynamic result.

## VII. Open scope and metaphysics

`ONTOLOGY`: the user's Growing Block view says actual history accumulates,
the present is an empty boundary carrying conditions inherited from that
history, and future content is not actual. Mathematics only makes the
regeneration **adapted** to past data. An entirely deterministic R4 can still
fix its future uniquely. Objective openness requires a separate commitment
that at least some full-past conditional continuations remain nonunique.
An antipodal rotor cut occurs at selected local events; it is not the sole
moment at which history becomes real and supplies no global spacetime now.

`OPEN`: no global phase on an arbitrary noncyclic carrier; no universal
mobility, potential, thermal bath, resolution or memory kernel; no physical
event identified independently of the statistical phase.
