import json, matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
a = json.load(open("same_start_many_routes.json")); b = json.load(open("variance_share.json"))
MOLE, GOLD, INK, MUTED, GRID = "#C0533A", "#B8861E", "#1B2430", "#6B7280", "#E5E7EB"
fig, (l, r) = plt.subplots(1, 2, figsize=(12, 4.8))
ns = [10, 25, 50, 100, 200]; cv = [100 * a[str(n)]["cv_within_start"] for n in ns]
l.plot(ns, cv, color=MOLE, lw=2.2, marker="o", ms=8, markeredgecolor="white", markeredgewidth=2, zorder=3)
ref = [cv[0] * 10 / n for n in ns]
l.plot(ns, ref, color=MUTED, lw=1, ls=(0, (4, 3)), zorder=2)
l.text(60, ref[2] * 1.25 + 0.6, "falls like 1 / n\n(1 / √moves)", color=MUTED, fontsize=8.5)
for n, y in zip(ns, cv): l.annotate(f"±{y:.1f}%", (n, y), xytext=(6, 6), textcoords="offset points", fontsize=9, color=INK)
l.set_xscale("log"); l.set_yscale("log"); l.set_xticks(ns); l.set_xticklabels(ns); l.set_yticks([1, 3, 10, 30]); l.set_yticklabels(["1%", "3%", "10%", "30%"])
l.set_title("How much the order moves one journey's Surplus", loc="left", fontsize=11, color=INK, pad=10)
l.set_xlabel("children in the line", color=MUTED, fontsize=9); l.set_ylabel("spread across routes of one start", color=MUTED, fontsize=9)
ns2 = [25, 50, 100, 200]; sh = [100 * b[str(n)]["share"] for n in ns2]
lo = [100 * b[str(n)]["ci95"][0] for n in ns2]; hi = [100 * b[str(n)]["ci95"][1] for n in ns2]
r.vlines(ns2, lo, hi, color=GOLD, lw=2, alpha=0.5)
r.plot(ns2, sh, color=GOLD, lw=2.2, marker="o", ms=8, markeredgecolor="white", markeredgewidth=2, zorder=3)
for n, y in zip(ns2, sh): r.annotate(f"{y:.0f}%", (n, y), xytext=(8, -3), textcoords="offset points", fontsize=9, color=INK)
r.set_xscale("log"); r.set_xticks(ns2); r.set_xticklabels(ns2); r.set_ylim(0, 50); r.set_yticks([0, 10, 20, 30, 40, 50]); r.set_yticklabels([f"{v}%" for v in [0, 10, 20, 30, 40, 50]])
r.set_title("…but it stays about a sixth to a fifth of why journeys differ", loc="left", fontsize=11, color=INK, pad=10)
r.set_xlabel("children in the line", color=MUTED, fontsize=9); r.set_ylabel("share of between-run variance due to order", color=MUTED, fontsize=9)
for ax in (l, r):
    ax.grid(axis="y", color=GRID, lw=0.8, which="major"); ax.set_axisbelow(True); ax.minorticks_off()
    for s in ("top", "right"): ax.spines[s].set_visible(False)
    for s in ("left", "bottom"): ax.spines[s].set_color("#D1D5DB")
    ax.tick_params(colors=MUTED, labelsize=8)
fig.suptitle("Same start, many routes: the order's mark shrinks within a journey, but still separates journeys", x=0.02, ha="left", fontsize=13, fontweight="bold", color=INK)
fig.text(0.02, 0.01, "Random scheduler, no frozen cells. Left: 8–12 starts × 200–400 routes per length. Right: 40 starts × 100 routes, bars = 95% bootstrap intervals.", fontsize=8, color=MUTED)
fig.tight_layout(rect=(0, 0.04, 1, 0.93)); fig.savefig("same_start_many_routes.png", dpi=200)
