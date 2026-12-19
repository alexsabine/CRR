"""Same start, many routes: how much of the Mole's Surplus does the order decide?

For each line length n, draw several random starts. Walk each start
  - once with textbook left-to-right bubble passes (one fixed order), and
  - R times with a random scheduler (at each step, swap a uniformly chosen
    out-of-order neighbour pair).
Every route makes the same number of moves (the start's inversions); only the
order differs. Surplus on the Mole's ruler is S = travel - direct = 2 * rises.

Reports, per n:
  share_order  = within-start variance / total variance of S (random routes)
  cv_within    = typical spread of S across routes of one start, relative to its mean
  S per move   for random routes and for left-to-right passes
Usage: python3 -I same_start_many_routes.py <outdir>
"""
import json
import random
import statistics as st
import sys


def inversions(a):
    # merge-sort count
    def rec(x):
        if len(x) < 2:
            return x, 0
        m = len(x) // 2
        l, a1 = rec(x[:m]); r, a2 = rec(x[m:])
        out, i, j, c = [], 0, 0, a1 + a2
        while i < len(l) and j < len(r):
            if l[i] <= r[j]:
                out.append(l[i]); i += 1
            else:
                out.append(r[j]); j += 1; c += len(l) - i
        out += l[i:]; out += r[j:]
        return out, c
    return rec(list(a))[1]


def random_route_surplus(start, rng):
    a = list(start); n = len(a)
    desc = [i for i in range(n - 1) if a[i] > a[i + 1]]
    pos = {i: k for k, i in enumerate(desc)}           # index into desc list
    d0 = len(desc); rises = 0; moves = 0

    def add(i):
        if i not in pos and 0 <= i < n - 1 and a[i] > a[i + 1]:
            pos[i] = len(desc); desc.append(i)

    def drop(i):
        k = pos.pop(i, None)
        if k is not None:
            last = desc.pop()
            if last != i:
                desc[k] = last; pos[last] = k

    while desc:
        i = desc[rng.randrange(len(desc))]
        before = len(desc)
        for j in (i - 1, i, i + 1):
            drop(j)
        a[i], a[i + 1] = a[i + 1], a[i]
        for j in (i - 1, i, i + 1):
            add(j)
        if len(desc) > before:
            rises += len(desc) - before
        moves += 1
    return 2 * rises, moves, d0


def left_to_right_surplus(start):
    a = list(start); n = len(a)
    d = sum(a[i] > a[i + 1] for i in range(n - 1)); rises = 0; moves = 0
    swapped = True
    while swapped:
        swapped = False
        for i in range(n - 1):
            if a[i] > a[i + 1]:
                before = sum(a[j] > a[j + 1] for j in range(max(0, i - 1), min(n - 1, i + 2)))
                a[i], a[i + 1] = a[i + 1], a[i]
                after = sum(a[j] > a[j + 1] for j in range(max(0, i - 1), min(n - 1, i + 2)))
                if after > before:
                    rises += after - before
                moves += 1; swapped = True
    return 2 * rises, moves


def main(outdir):
    rng = random.Random(20261219)
    plan = {10: (12, 400), 25: (12, 400), 50: (10, 300), 100: (10, 300), 200: (8, 200)}
    results = {}
    for n, (n_starts, R) in plan.items():
        per_start = []
        for s in range(n_starts):
            start = list(range(n)); rng.shuffle(start)
            L = inversions(start)
            Ss = []
            for _ in range(R):
                S, moves, _d0 = random_route_surplus(start, rng)
                assert moves == L
                Ss.append(S)
            Slr, mlr = left_to_right_surplus(start)
            assert mlr == L
            per_start.append(dict(inversions=L, S_random=Ss, S_left_to_right=Slr))
        allS = [x for p in per_start for x in p["S_random"]]
        total_var = st.pvariance(allS)
        within_var = st.mean(st.pvariance(p["S_random"]) for p in per_start)
        cv_within = st.mean(st.pstdev(p["S_random"]) / st.mean(p["S_random"]) for p in per_start if st.mean(p["S_random"]) > 0)
        rate_random = st.mean(st.mean(p["S_random"]) / p["inversions"] for p in per_start)
        rate_lr = st.mean(p["S_left_to_right"] / p["inversions"] for p in per_start)
        # where does the left-to-right route fall within its own start's random routes?
        pct = st.mean(sum(x < p["S_left_to_right"] for x in p["S_random"]) / len(p["S_random"]) for p in per_start)
        results[n] = dict(starts=n_starts, routes_per_start=R,
                          share_of_variance_from_order=within_var / total_var if total_var else None,
                          cv_within_start=cv_within,
                          surplus_per_move_random=rate_random, surplus_per_move_left_to_right=rate_lr,
                          left_to_right_percentile_among_random=pct,
                          per_start=[dict(inversions=p["inversions"], S_mean=st.mean(p["S_random"]), S_sd=st.pstdev(p["S_random"]),
                                          S_min=min(p["S_random"]), S_max=max(p["S_random"]), S_left_to_right=p["S_left_to_right"])
                                     for p in per_start])
        r = results[n]
        print(f"n={n:3}  order's share of variance {r['share_of_variance_from_order']:.2f}  "
              f"cv within start {r['cv_within_start']:.3f}  S/move random {rate_random:.3f}  "
              f"S/move left-to-right {rate_lr:.3f}  L-to-R percentile {pct:.2f}", flush=True)
    with open(f"{outdir}/same_start_many_routes.json", "w") as f:
        json.dump(results, f, indent=1)


if __name__ == "__main__":
    main(sys.argv[1])
