"""Check every start: does averaging the routes erase the Mole's Surplus?

For every start permutation of n = 3..N, without listing routes:
  f(q)   = number of routes from q to the sorted line (reduced words; memoised)
  fwd(q) = number of route prefixes from the start to q (forward DP)
A route is uniformly chosen among f(start). The averaged journey at move k is
  sum over q at depth k of fwd(q) f(q) des(q) / f(start).
Mean per-route Surplus = 2 * E[sum of rises], computed edge by edge.
"""
import json
import sys
from collections import Counter, defaultdict
from functools import lru_cache
from itertools import permutations


def des(p):
    return sum(p[i] > p[i + 1] for i in range(len(p) - 1))


def inv(p):
    return sum(p[i] > p[j] for i in range(len(p)) for j in range(i + 1, len(p)))


def children(p):
    out = []
    for i in range(len(p) - 1):
        if p[i] > p[i + 1]:
            q = list(p)
            q[i], q[i + 1] = q[i + 1], q[i]
            out.append(tuple(q))
    return out


@lru_cache(maxsize=None)
def f(p):
    ch = children(p)
    return 1 if not ch else sum(f(q) for q in ch)


def analyse(start):
    L = inv(start)
    total = f(start)
    layer = {start: 1}
    mean = [float(des(start))]
    exp_rises = 0.0
    min_S_possible = None
    for _ in range(L):
        nxt = defaultdict(int)
        for q, w in layer.items():
            dq = des(q)
            for r in children(q):
                nxt[r] += w
                rise = des(r) - dq
                if rise > 0:
                    exp_rises += w * f(r) * rise / total
        layer = nxt
        mean.append(sum(w * f(q) * des(q) for q, w in layer.items()) / total)
    travel = sum(abs(b - a) for a, b in zip(mean, mean[1:]))
    avg_S = travel - abs(mean[-1] - mean[0])
    return dict(routes=total, mean_route_S=2 * exp_rises, averaged_S=avg_S, mean=mean)


def min_max_S(start):
    """Smallest and largest route Surplus (DP over states; Surplus = 2 * rises)."""
    @lru_cache(maxsize=None)
    def best(q):
        ch = children(q)
        if not ch:
            return (0, 0)
        lo, hi = 10**9, -1
        for r in ch:
            rise = max(0, des(r) - des(q))
            a, b = best(r)
            lo, hi = min(lo, rise + a), max(hi, rise + b)
        return (lo, hi)
    lo, hi = best(start)
    return 2 * lo, 2 * hi


def main(N, outpath):
    eps = 1e-9
    report = {}
    examples_kept = {}
    for n in range(3, N + 1):
        c = Counter()
        ratios = []
        kept = []
        for p in permutations(range(1, n + 1)):
            if inv(p) == 0:
                continue
            a = analyse(p)
            lo, hi = min_max_S(p)
            varying = hi > lo
            mean_pos = a["mean_route_S"] > eps
            avg_pos = a["averaged_S"] > eps
            c["starts"] += 1
            c["routes_vary_in_S"] += varying
            c["some_route_steps_back"] += mean_pos
            if mean_pos:
                c["averaged_S_zero"] += not avg_pos
                c["averaged_S_positive"] += avg_pos
                ratios.append(a["averaged_S"] / a["mean_route_S"])
                if avg_pos:
                    kept.append((round(a["averaged_S"], 4), round(a["mean_route_S"], 4), a["routes"], lo, "".join(map(str, p))))
            # averaging can never add Surplus beyond the mean (triangle inequality)
            assert a["averaged_S"] <= a["mean_route_S"] + 1e-7
        report[n] = dict(c, mean_ratio_averaged_to_route=sum(ratios) / len(ratios) if ratios else None)
        kept.sort(key=lambda t: -t[0] / t[1])
        examples_kept[n] = kept[:8]
        # who keeps a bump? every route forced to rise (min S > 0) vs not
        forced = sum(1 for k in kept if k[3] > 0)
        report[n]["kept_and_every_route_rises"] = forced
        print(n, report[n], flush=True)
    rev = {n: analyse(tuple(range(n, 0, -1))) for n in range(3, N + 1)}
    out = dict(summary=report, strongest_survivors=examples_kept,
               reversed_line={n: dict(routes=r["routes"], mean_route_S=r["mean_route_S"], averaged_S=r["averaged_S"]) for n, r in rev.items()})
    with open(outpath, "w") as fh:
        json.dump(out, fh, indent=2)


if __name__ == "__main__":
    main(int(sys.argv[1]), sys.argv[2])
