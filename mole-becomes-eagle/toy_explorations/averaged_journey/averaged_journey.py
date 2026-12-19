"""The averaged journey: what order does to a fixed set of moves.

For a start permutation, enumerate every route of adjacent swaps (taller on the
left) to the sorted line. For each route record the Mole's count (descents) and
the Eagle's count (inversions) after every move. Then:
  1. check every route uses the same set of moves (each inversion pair once),
  2. compute each route's Surplus on each ruler (S = travel - direct = 2U),
  3. average the Mole's count across routes and measure the averaged journey's
     own Surplus, and whether any real route walks it.
"""
import json
import sys
from collections import Counter
from functools import lru_cache

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

MOLE, EAGLE, GOLD = "#C0533A", "#00907F", "#B8861E"
INK, MUTED = "#1B2430", "#6B7280"


def des(p):
    return sum(p[i] > p[i + 1] for i in range(len(p) - 1))


def inv(p):
    return sum(p[i] > p[j] for i in range(len(p)) for j in range(i + 1, len(p)))


def moves(p):
    return [i for i in range(len(p) - 1) if p[i] > p[i + 1]]


def swap(p, i):
    q = list(p)
    q[i], q[i + 1] = q[i + 1], q[i]
    return tuple(q)


def surplus(traj):
    travel = sum(abs(b - a) for a, b in zip(traj, traj[1:]))
    return travel - abs(traj[-1] - traj[0])


def analyse(start):
    start = tuple(start)
    target = tuple(sorted(start))
    inversion_pairs = frozenset(
        (start[i], start[j]) for i in range(len(start)) for j in range(i + 1, len(start)) if start[i] > start[j]
    )
    routes = 0
    same_moves = True
    mole_S, eagle_S = Counter(), Counter()
    traj_counter = Counter()          # distinct Mole trajectories with multiplicity
    eagle_trajs = set()

    def dfs(p, mtraj, etraj, used):
        nonlocal routes, same_moves
        ms = moves(p)
        if not ms:
            assert p == target
            routes += 1
            if frozenset(used) != inversion_pairs or len(used) != len(inversion_pairs):
                same_moves = False
            mole_S[surplus(mtraj)] += 1
            eagle_S[surplus(etraj)] += 1
            traj_counter[tuple(mtraj)] += 1
            eagle_trajs.add(tuple(etraj))
            return
        for i in ms:
            q = swap(p, i)
            used.append((p[i], p[i + 1]))
            dfs(q, mtraj + [des(q)], etraj + [inv(q)], used)
            used.pop()

    dfs(start, [des(start)], [inv(start)], [])
    steps = inv(start)
    mean = [sum(t[k] * c for t, c in traj_counter.items()) / routes for k in range(steps + 1)]
    mean_travel = sum(abs(b - a) for a, b in zip(mean, mean[1:]))
    mean_surplus = mean_travel - abs(mean[-1] - mean[0])
    exp_surplus = sum(s * c for s, c in mole_S.items()) / routes
    walks_mean = sum(c for t, c in traj_counter.items() if all(abs(a - b) < 1e-9 for a, b in zip(t, mean)))
    nearest = min(max(abs(a - b) for a, b in zip(t, mean)) for t in traj_counter)
    return dict(
        start=list(start), routes=routes, moves_per_route=steps, same_moves_every_route=same_moves,
        eagle_surplus=dict(eagle_S), eagle_distinct_trajectories=len(eagle_trajs),
        mole_surplus_distribution=dict(sorted(mole_S.items())), mole_expected_surplus=exp_surplus,
        mole_distinct_trajectories=len(traj_counter),
        averaged_journey=mean, averaged_journey_surplus=mean_surplus,
        routes_that_walk_the_average=walks_mean, nearest_route_max_gap=nearest,
        _trajs=traj_counter,
    )


def panel(ax, r, title, draw_each):
    steps = r["moves_per_route"]
    xs = list(range(steps + 1))
    trajs = r["_trajs"]
    total = r["routes"]
    if draw_each:
        for t, c in trajs.items():
            ax.plot(xs, t, color=MOLE, lw=1.4, alpha=0.35, solid_capstyle="round", zorder=2)
    else:
        # density of routes through each (move, count) cell
        cells = Counter()
        for t, c in trajs.items():
            for k, v in enumerate(t):
                cells[(k, v)] += c
        for (k, v), c in cells.items():
            share = c / total
            ax.scatter([k], [v], s=40 + 900 * share, color=MOLE, alpha=0.18 + 0.6 * share,
                       edgecolors="white", linewidths=1.5, zorder=2)
    eagle = [r["start"] and None]  # placeholder
    n_inv = steps
    ax.plot(xs, [n_inv - k for k in xs], color=EAGLE, lw=2, zorder=3)
    ax.plot(xs, r["averaged_journey"], color=GOLD, lw=2.6, zorder=4, marker="o", ms=4.5,
            markeredgecolor="white", markeredgewidth=1)
    ax.set_title(title, loc="left", fontsize=11, color=INK, pad=10)
    ax.set_xlabel("move", color=MUTED, fontsize=9)
    ax.set_ylabel("count (out-of-order pairs)", color=MUTED, fontsize=9)
    ax.set_xticks(xs)
    ax.grid(axis="y", color="#E5E7EB", lw=0.8)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    for s in ("left", "bottom"):
        ax.spines[s].set_color("#D1D5DB")
    ax.tick_params(colors=MUTED, labelsize=8)
    ax.set_axisbelow(True)


def main(outdir):
    small = analyse([2, 4, 3, 1])
    big = analyse([6, 5, 4, 3, 2, 1])

    fig, axes = plt.subplots(1, 2, figsize=(12.5, 5.4), gridspec_kw=dict(width_ratios=[1, 2.1]))
    panel(axes[0], small, f"Start 2 4 3 1: all {small['routes']} routes (two share a line)", True)
    panel(axes[1], big, f"Start 6 5 4 3 2 1: {big['routes']:,} routes (dot size = share of routes)", False)

    a0, a1 = axes
    a0.text(4.05, 0, "B", color=INK, fontsize=10, va="center", fontweight="bold")
    a0.annotate("Eagle", xy=(0.5, 3.5), xytext=(2.25, 2.55), color=EAGLE, fontsize=9)
    a0.annotate("Mole: each route", xy=(2, 2), xytext=(0.15, 0.15), color=MOLE, fontsize=9)
    a1.annotate("Eagle: every route, one line", xy=(3, 12), xytext=(4.2, 12.6), color=EAGLE, fontsize=9)
    m = big["averaged_journey"]
    a1.annotate("averaged journey\n(walked by no route)", xy=(5, m[5]), xytext=(2.2, 7.0), color=GOLD,
                fontsize=9, arrowprops=dict(arrowstyle="-", color=GOLD, lw=1))
    a1.annotate("Mole: real routes", xy=(4, 1), xytext=(3.4, 0.15), color=MOLE, fontsize=9)

    fig.suptitle("Averaging the routes keeps the moves and erases their order", x=0.02, ha="left",
                 fontsize=14, color=INK, fontweight="bold")
    note = (f"Six children: every one of {big['routes']:,} routes uses the same 15 moves. "
            f"Mean Mole Surplus per route = {big['mole_expected_surplus']:.2f}; "
            f"Surplus of the averaged journey = {big['averaged_journey_surplus']:.2f}; Eagle Surplus = 0 on every route.")
    fig.text(0.02, 0.01, note, fontsize=9, color=MUTED)
    fig.tight_layout(rect=(0, 0.04, 1, 0.94))
    fig.savefig(f"{outdir}/averaged_journey.png", dpi=200)

    out = {k: {kk: vv for kk, vv in r.items() if not kk.startswith("_")} for k, r in (("2431", small), ("654321", big))}
    with open(f"{outdir}/averaged_journey_results.json", "w") as f:
        json.dump(out, f, indent=2)
    print(json.dumps(out, indent=2))


if __name__ == "__main__":
    main(sys.argv[1])
