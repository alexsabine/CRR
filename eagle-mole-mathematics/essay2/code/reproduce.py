"""Recompute every number and figure in "How the Mole Became the Eagle".

    python3 reproduce.py            # writes results.json, figs/*.pdf|png, tables/*.tex

Run from the paper's folder or anywhere: paths are taken relative to this file.
Takes about three minutes on a laptop. Random parts use fixed seeds.
"""
import json
import pathlib
import random
import statistics as st
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
import surplus_lab as lab  # noqa: E402

import matplotlib  # noqa: E402
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

MOLE, EAGLE, GOLD = "#C0533A", "#00907F", "#B8861E"
INK, MUTED, GRID = "#1B2430", "#6B7280", "#E5E7EB"
plt.rcParams.update({"font.family": "serif", "font.size": 9})
R = {}


def style(ax):
    ax.grid(axis="y", color=GRID, lw=0.8); ax.set_axisbelow(True)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    for s in ("left", "bottom"):
        ax.spines[s].set_color("#D1D5DB")
    ax.tick_params(colors=MUTED, labelsize=8)


def save(fig, name):
    (ROOT / "figs").mkdir(exist_ok=True)
    fig.savefig(ROOT / "figs" / f"{name}.pdf")
    fig.savefig(ROOT / "figs" / f"{name}.png", dpi=200)
    plt.close(fig)


# ------------------------------------------------------------ 1. the lemmas, checked
def check_lemmas():
    out = {}
    # A1/A2: every route of every start (n <= 5) and of the reversed six uses the
    # same moves, and S = 2U on the Mole's ruler.
    from itertools import permutations
    ok_moves = ok_s2u = True; routes_checked = 0
    starts = [p for n in range(2, 6) for p in permutations(range(1, n + 1))] + [tuple(range(6, 0, -1))]
    for p in starts:
        mole, eagle, same = lab.enumerate_routes(p)
        ok_moves &= same
        for t, c in mole.items():
            rises = sum(max(0, b - a) for a, b in zip(t, t[1:]))
            ok_s2u &= lab.surplus(t) == 2 * rises
            routes_checked += c
        ok_moves &= all(lab.surplus(t) == 0 for t in eagle)
    out["A1_same_moves_and_eagle_straight"] = ok_moves
    out["A2_S_equals_2U"] = ok_s2u
    # A3 (unit steps): every move of every line of up to 7 children changes Des by -1, 0 or +1.
    out["unit_steps_n_le_7"] = all(lab.des(q) - lab.des(p) in (-1, 0, 1)
                                   for n in range(2, 8) for p in permutations(range(1, n + 1)) for q in lab.children(p))
    out["routes_checked"] = routes_checked
    # A3: route counts from the reversed line equal Stanley's staircase formula.
    out["A3_route_counts"] = {n: [lab.n_routes(tuple(range(n, 0, -1))), lab.staircase_count(n)] for n in range(2, 9)}
    out["A3_agree"] = all(a == b for a, b in out["A3_route_counts"].values())
    # A6: reversal symmetry of the averaged journey from the reversed line.
    sym = {}
    for n in range(3, 9):
        m, _, _ = lab.averaged_journey(tuple(range(n, 0, -1)))
        L = len(m) - 1
        sym[n] = max(abs(m[k] + m[L - k] - (n - 1)) for k in range(L + 1))
    out["A6_symmetry_max_error"] = sym
    # Conjecture C1: from the reversed line the averaged journey never rises.
    rev = {}
    for n in range(3, 9):
        m, mS, total = lab.averaged_journey(tuple(range(n, 0, -1)))
        rev[n] = dict(routes=total, mean_route_surplus=mS, averaged_surplus=lab.surplus(m),
                      rises_in_average=sum(m[k + 1] > m[k] + 1e-12 for k in range(len(m) - 1)))
    out["C1_reversed_line"] = rev
    # A7/A8: the equanimity tracker, formulas against simulation.
    import math
    kal = []
    for Q, Rn in ((1.0, 1.0), (1.0, 4.0), (3.0, 0.5)):
        Ks = (math.sqrt(Q * Q + 4 * Q * Rn) - Q) / (2 * Rn)
        for K in (0.2, Ks, 0.9):
            rng = random.Random(7); x = xh = 0.0; steps = []; errs = []
            for t in range(400000):
                x += rng.gauss(0, math.sqrt(Q)); y = x + rng.gauss(0, math.sqrt(Rn))
                new = xh + K * (y - xh)
                if t > 1000:
                    steps.append(new - xh); errs.append((x - new) ** 2)
                xh = new
            kal.append(dict(Q=Q, R=Rn, K=K, K_star=Ks,
                            step_var_sim=st.pvariance(steps), step_var_formula=K * (Q + 2 * Rn * K) / (2 - K),
                            err_var_sim=st.mean(errs), err_var_formula=((1 - K) ** 2 * Q + K * K * Rn) / (K * (2 - K))))
    out["A7_A8_tracker"] = kal
    out["A7_golden_gain_when_Q_equals_R"] = (math.sqrt(5) - 1) / 2
    return out


# ------------------------------------------------------------ 2. two starts, every route
def exemplars():
    out = {}
    for name, start in (("2431", (2, 4, 3, 1)), ("654321", (6, 5, 4, 3, 2, 1))):
        mole, eagle, same = lab.enumerate_routes(start)
        total = sum(mole.values())
        mean, mS, _ = lab.averaged_journey(start)
        dist = {}
        for t, c in mole.items():
            s = lab.surplus(t); dist[s] = dist.get(s, 0) + c
        walks = sum(c for t, c in mole.items() if all(abs(a - b) < 1e-9 for a, b in zip(t, mean)))
        out[name] = dict(routes=total, moves=len(mean) - 1, distinct_mole_traces=len(mole),
                         distinct_eagle_traces=len(eagle), mole_surplus_distribution=dict(sorted(dist.items())),
                         mean_route_surplus=mS, averaged_journey=mean, averaged_journey_surplus=lab.surplus(mean),
                         routes_walking_the_average=walks,
                         nearest_route_max_gap=min(max(abs(a - b) for a, b in zip(t, mean)) for t in mole),
                         _traces=mole)
    fig, axes = plt.subplots(1, 2, figsize=(10.5, 4.2), gridspec_kw=dict(width_ratios=[1, 2.1]))
    for ax, key, title, each in ((axes[0], "2431", "Start 2 4 3 1: all 3 routes (two share a line)", True),
                                 (axes[1], "654321", "Start 6 5 4 3 2 1: 292,864 routes (dot area = share of routes)", False)):
        r = out[key]; xs = list(range(r["moves"] + 1))
        if each:
            for t in r["_traces"]:
                ax.plot(xs, t, color=MOLE, lw=1.4, alpha=0.4, zorder=2)
        else:
            cells = {}
            for t, c in r["_traces"].items():
                for k, v in enumerate(t):
                    cells[(k, v)] = cells.get((k, v), 0) + c
            for (k, v), c in cells.items():
                sh = c / r["routes"]
                ax.scatter([k], [v], s=30 + 700 * sh, color=MOLE, alpha=0.18 + 0.6 * sh, edgecolors="white", linewidths=1.2, zorder=2)
        ax.plot(xs, [r["moves"] - k for k in xs], color=EAGLE, lw=2, zorder=3)
        ax.plot(xs, r["averaged_journey"], color=GOLD, lw=2.4, marker="o", ms=4, markeredgecolor="white", markeredgewidth=1, zorder=4)
        ax.set_title(title, loc="left", fontsize=9.5, color=INK); ax.set_xticks(xs)
        ax.set_xlabel("move", color=MUTED); ax.set_ylabel("count (pairs out of order)", color=MUTED); style(ax)
    axes[0].text(2.25, 2.55, "Eagle", color=EAGLE); axes[0].text(0.1, 0.15, "Mole: each route", color=MOLE)
    m = out["654321"]["averaged_journey"]
    axes[1].text(4.2, 12.6, "Eagle: every route, one line", color=EAGLE)
    axes[1].annotate("averaged Mole journey\n(walked by no route)", xy=(5, m[5]), xytext=(2.2, 7.0), color=GOLD,
                     arrowprops=dict(arrowstyle="-", color=GOLD, lw=1))
    axes[1].text(3.4, 0.15, "Mole: real routes", color=MOLE)
    fig.tight_layout(); save(fig, "fig_averaged")
    for v in out.values():
        v.pop("_traces")
    return out


# ------------------------------------------------------------ 3. every start
def every_start():
    out = {n: lab.census(n) for n in range(3, 8)}
    ns = [4, 5, 6, 7]
    kept = [100 * out[n]["mean_share_kept"] for n in ns]
    smooth = [100 * out[n].get("average_smoother_than_every_route", 0) / out[n]["every_route_steps_back"] for n in ns]
    fig, ax = plt.subplots(figsize=(6.6, 3.9))
    ax.plot(ns, kept, color=GOLD, lw=2.2, marker="o", ms=7, markeredgecolor="white", markeredgewidth=1.5)
    ax.plot(ns, smooth, color=MOLE, lw=2.2, marker="o", ms=7, markeredgecolor="white", markeredgewidth=1.5)
    for x, y in zip(ns, kept):
        ax.annotate(f"{y:.0f}%", (x, y), xytext=(0, -15), textcoords="offset points", ha="center", fontsize=8.5)
    for x, y in zip(ns, smooth):
        ax.annotate(f"{y:.0f}%", (x, y), xytext=(0, 8), textcoords="offset points", ha="center", fontsize=8.5)
    ax.text(5.3, 6, "share of a route's Surplus\nthe averaged journey keeps", color=GOLD, fontsize=8.5)
    ax.text(4.15, 86, "starts where every route must step back,\nyet the average is smoother than all of them", color=MOLE, fontsize=8.5)
    ax.set_xticks(ns); ax.set_xlabel("children in the line", color=MUTED)
    ax.set_ylim(-5, 105); ax.set_yticks([0, 25, 50, 75, 100]); ax.set_yticklabels(["0%", "25%", "50%", "75%", "100%"])
    style(ax); fig.tight_layout(); save(fig, "fig_every_start")
    return out


# ------------------------------------------------------------ 4. same start, many routes
def same_start():
    rng = random.Random(20261219)
    spread = {}
    for n, (k, reps) in {10: (12, 400), 25: (12, 400), 50: (10, 300), 100: (10, 300), 200: (8, 200)}.items():
        cvs, rate_r, rate_lr, pct = [], [], [], []
        for _ in range(k):
            s = list(range(n)); rng.shuffle(s); L = lab.inv_fast(s)
            S = []
            for _ in range(reps):
                x, mv = lab.random_route_surplus(s, rng); assert mv == L; S.append(x)
            slr, mv = lab.left_to_right_surplus(s); assert mv == L
            cvs.append(st.pstdev(S) / st.mean(S)); rate_r.append(st.mean(S) / L); rate_lr.append(slr / L)
            pct.append(sum(x < slr for x in S) / len(S))
        spread[n] = dict(starts=k, routes_per_start=reps, cv_within_start=st.mean(cvs),
                         surplus_per_move_random=st.mean(rate_r), surplus_per_move_left_to_right=st.mean(rate_lr),
                         left_to_right_percentile=st.mean(pct))
    rng = random.Random(1912)
    share = {}
    for n in (25, 50, 100, 200):
        groups = []
        for _ in range(40):
            s = list(range(n)); rng.shuffle(s)
            groups.append([lab.random_route_surplus(s, rng)[0] for _ in range(100)])

        def frac(gs):
            return st.mean(st.pvariance(g) for g in gs) / st.pvariance([x for g in gs for x in g])
        boots = sorted(frac([groups[rng.randrange(40)] for _ in range(40)]) for _ in range(1000))
        share[n] = dict(share_from_order=frac(groups), ci95=[boots[25], boots[974]])
    fig, (l, r) = plt.subplots(1, 2, figsize=(10.5, 4.0))
    ns = sorted(spread); cv = [100 * spread[n]["cv_within_start"] for n in ns]
    l.plot(ns, cv, color=MOLE, lw=2.2, marker="o", ms=7, markeredgecolor="white", markeredgewidth=1.5, zorder=3)
    l.plot(ns, [cv[0] * ns[0] / n for n in ns], color=MUTED, lw=1, ls=(0, (4, 3)))
    l.text(55, 7.5, "slope of 1/n\n(1/\u221amoves)", color=MUTED, fontsize=8)
    for n, y in zip(ns, cv):
        l.annotate(f"\u00b1{y:.1f}%", (n, y), xytext=(6, 5), textcoords="offset points", fontsize=8.5)
    l.set_xscale("log"); l.set_yscale("log"); l.set_xticks(ns); l.set_xticklabels(ns); l.minorticks_off()
    l.set_yticks([1, 3, 10, 30]); l.set_yticklabels(["1%", "3%", "10%", "30%"])
    l.set_title("Spread of Surplus across routes of one start", loc="left", fontsize=9.5, color=INK)
    l.set_xlabel("children in the line", color=MUTED)
    n2 = sorted(share); y = [100 * share[n]["share_from_order"] for n in n2]
    r.vlines(n2, [100 * share[n]["ci95"][0] for n in n2], [100 * share[n]["ci95"][1] for n in n2], color=GOLD, lw=2, alpha=0.5)
    r.plot(n2, y, color=GOLD, lw=2.2, marker="o", ms=7, markeredgecolor="white", markeredgewidth=1.5, zorder=3)
    for n, v in zip(n2, y):
        r.annotate(f"{v:.0f}%", (n, v), xytext=(8, -3), textcoords="offset points", fontsize=8.5)
    r.set_xscale("log"); r.set_xticks(n2); r.set_xticklabels(n2); r.minorticks_off(); r.set_ylim(0, 50)
    r.set_yticks([0, 10, 20, 30, 40, 50]); r.set_yticklabels([f"{v}%" for v in (0, 10, 20, 30, 40, 50)])
    r.set_title("Share of run-to-run differences due to order", loc="left", fontsize=9.5, color=INK)
    r.set_xlabel("children in the line", color=MUTED)
    style(l); style(r); fig.tight_layout(); save(fig, "fig_same_start")
    return dict(spread=spread, share=share)


# ------------------------------------------------------------ 5. the October 2026 records, read again
def october():
    def corr(x, y):
        mx, my = st.mean(x), st.mean(y)
        sx = sum((a - mx) ** 2 for a in x) ** .5; sy = sum((b - my) ** 2 for b in y) ** .5
        return sum((a - mx) * (b - my) for a, b in zip(x, y)) / (sx * sy)
    out = {}
    for c in ("cv_movable", "cv_immovable", "cl_movable", "cl_immovable"):
        rows = json.load(open(ROOT / "data" / f"raw_{c}.json"))["rows"]
        for k in range(4):
            r = [x for x in rows if x["frozen"] == k]
            sw = [x["n_swaps"] for x in r]; B = [x["B_adj"] for x in r]; S = [x["S_adj"] for x in r]
            dg = [x["DG_official"] for x in r]; br = [b / w for b, w in zip(B, sw)]
            out[f"{c}|{k}"] = dict(runs=len(r), swaps=st.mean(sw), rises_per_move=st.mean(br),
                                   surplus_per_move=st.mean([s / w for s, w in zip(S, sw)]), score=st.mean(dg),
                                   r_score_rises=corr(dg, br), r_surplus_work=corr(S, sw),
                                   sorted=sum(x["final_inv"] == 0 for x in r),
                                   S_equals_2B=all(x["S_adj"] == 2 * x["B_adj"] for x in r))
    (ROOT / "tables").mkdir(exist_ok=True)
    names = {"cv_movable": "cell-view, pushable", "cv_immovable": "cell-view, stuck",
             "cl_movable": "textbook, pushable", "cl_immovable": "textbook, stuck"}
    lines = [r"\begin{tabular}{lrrrrrr}\toprule",
             r"condition & frozen & moves & rises per move & score & $r$(score, rises) & $r$(Surplus, moves)\\\midrule"]
    for key, v in out.items():
        c, k = key.split("|")
        lines.append(f"{names[c] if k == '0' else ''} & {k} & {v['swaps']:.0f} & {v['rises_per_move']:.3f} & "
                     f"{v['score']:.3f} & {v['r_score_rises']:+.2f} & {v['r_surplus_work']:+.2f}\\\\")
        if k == "3" and c != "cl_immovable":
            lines.append(r"\addlinespace[2pt]")
    lines.append(r"\bottomrule\end{tabular}")
    (ROOT / "tables" / "october.tex").write_text("\n".join(lines) + "\n")
    return out


if __name__ == "__main__":
    R["lemmas"] = check_lemmas(); print("lemmas", R["lemmas"], flush=True)
    R["exemplars"] = exemplars(); print("exemplars done", flush=True)
    R["every_start"] = every_start(); print("every start", R["every_start"], flush=True)
    R["same_start"] = same_start(); print("same start", R["same_start"], flush=True)
    R["october"] = october(); print("october done", flush=True)
    (ROOT / "results.json").write_text(json.dumps(R, indent=1))
