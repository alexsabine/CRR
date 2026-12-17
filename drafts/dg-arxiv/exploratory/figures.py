"""Draws the paper's three figures as vector PDFs.
usage: python3 figures.py /path/to/DG_ruler_note/frozen_study/runs   (figdata.json must exist: run figdata.py first)"""
import json, sys, statistics as st
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt

BLUE, ORANGE, INK, MUTED, GRID = "#257de0", "#f47230", "#191919", "#666666", "#e6e6e6"
plt.rcParams.update({"font.family": "STIXGeneral", "mathtext.fontset": "stix", "font.size": 9, "axes.labelsize": 9,
    "xtick.labelsize": 8, "ytick.labelsize": 8, "axes.edgecolor": MUTED, "axes.linewidth": 0.6, "xtick.color": MUTED,
    "ytick.color": MUTED, "axes.labelcolor": INK, "text.color": INK, "axes.spines.top": False, "axes.spines.right": False,
    "xtick.major.width": 0.6, "ytick.major.width": 0.6, "pdf.fonttype": 42})
W = 6.3
D = json.load(open("figdata.json"))
def panel(ax, letter, title):
    ax.set_title(f"({letter})  {title}", loc="left", fontsize=9, color=INK, pad=6)
def ygrid(ax):
    ax.grid(axis="y", color=GRID, linewidth=0.6); ax.set_axisbelow(True)
def series(ax, xs, pts, color, filled=True, dashed=False, marker="o"):
    ys = [p["mean"] for p in pts]; es = [p["ci"] for p in pts]
    ax.errorbar(xs, ys, yerr=es, color=color, linewidth=1.6, linestyle=(0, (4, 2.5)) if dashed else "-", marker=marker,
        markersize=5.5, markerfacecolor=color if filled else "white", markeredgecolor=color, markeredgewidth=1.3,
        capsize=2, elinewidth=0.8, zorder=3)

# ---------------- Figure 1: the same swaps on two rulers; the rulers in between
fig = plt.figure(figsize=(W, 3.0))
gs = fig.add_gridspec(2, 2, width_ratios=[1.15, 1], hspace=0.28, wspace=0.34, left=0.085, right=0.985, top=0.9, bottom=0.15)
a1, a2, b = fig.add_subplot(gs[0, 0]), fig.add_subplot(gs[1, 0]), fig.add_subplot(gs[:, 1])
N = 120; inv, des = D["trace"]["inv"][:N + 1], D["trace"]["des"][:N + 1]; x = range(N + 1)
a1.plot(x, inv, color=BLUE, linewidth=1.6); panel(a1, "a", "One run, the first 120 swaps, on two rulers")
a1.set_ylabel("inversions"); a1.set_xticklabels([]); ygrid(a1)
a1.text(N * 0.42, inv[int(N * 0.42)] + 22, "the Eagle: falls by one at every swap", fontsize=8, color=INK)
a2.plot(x, des, color=ORANGE, linewidth=1.6, drawstyle="steps-post"); a2.set_ylabel("adjacent descents"); a2.set_xlabel("swaps"); ygrid(a2)
a2.set_ylim(min(des) - 1.2, max(des) + 3.2)
a2.text(N * 0.42, max(des) + 1.2, "the Mole: rises and falls", fontsize=8, color=INK)
# mark one setback and its recovery: first rise of >= 2 followed by a fall, after swap 15
i = next(t for t in range(15, N - 8) if des[t + 2] - des[t] == 2 and des[t + 1] - des[t] == 1)
r0 = i + 2
while des[r0 + 1] >= des[r0]: r0 += 1          # plateaus are de-duplicated by the index; the recovery starts at the next fall
j = r0
while des[j + 1] < des[j]: j += 1
a2.axvspan(i, r0, color=ORANGE, alpha=0.16, linewidth=0); a2.axvspan(r0, j, color=MUTED, alpha=0.28, linewidth=0)
a2.annotate("setback", xy=((i + r0) / 2, des[i] + 0.9), xytext=(i - 17, min(des) - 0.7), fontsize=7.5, color=INK,
            arrowprops=dict(arrowstyle="-", color=MUTED, linewidth=0.6))
a2.annotate("recovery", xy=((r0 + j) / 2, (des[r0] + des[j]) / 2), xytext=(j + 5, min(des) - 0.7), fontsize=7.5, color=INK,
            arrowprops=dict(arrowstyle="-", color=MUTED, linewidth=0.6))
for ax in (a1, a2): ax.set_xlim(0, N)
ws = [int(w) for w in D["window"]]; series(b, ws, [D["window"][str(w)] for w in ws], INK)
panel(b, "b", "Total setback against the ruler's reach"); b.set_xlabel("reach $w$ of the ruler (pairs up to $w$ apart)")
b.set_ylabel("total rise per run, $B_w$"); ygrid(b); b.set_ylim(-25, 700); b.set_xlim(-3, 102)
b.annotate("adjacent\ndescents", xy=(1, 620), xytext=(9, 655), fontsize=7.5, va="center")
b.annotate("inversions", xy=(99, 0), xytext=(99, 60), fontsize=7.5, ha="right")
b.axvline(49.5, color=MUTED, linewidth=0.6, linestyle=(0, (2, 2)))
b.text(52, 330, "no setback is possible\nonce $2w+1\\geq n$\n(Lemma 6)", fontsize=7.5, va="center")
fig.savefig("../fig1_rulers.pdf"); plt.close(fig)

# ---------------- Figure 2: the pre-registered study
runs = sys.argv[1]
def cond(name):
    rows = json.load(open(f"{runs}/raw_{name}.json"))["rows"]; pts = []
    for k in range(4):
        v = [r["DG_official"] for r in rows if r["frozen"] == k]
        pts.append({"mean": st.mean(v), "ci": 1.96 * st.stdev(v) / len(v) ** 0.5})
    return pts
fig, ax = plt.subplots(figsize=(W, 3.1)); fig.subplots_adjust(left=0.085, right=0.60, top=0.95, bottom=0.15)
X = [0, 1, 2, 3]; C = {n: cond(n) for n in ("cv_movable", "cv_immovable", "cl_movable", "cl_immovable")}
series(ax, X, C["cv_immovable"], BLUE); series(ax, X, C["cv_movable"], BLUE, filled=False, dashed=True)
series(ax, X, C["cl_immovable"], ORANGE); series(ax, X, C["cl_movable"], ORANGE, filled=False, dashed=True)
pub = [0.24, 0.29, 0.32, 0.37]
ax.plot(X, pub, color=MUTED, linewidth=1.3, linestyle=(0, (1, 1.6)), marker="s", markersize=5, markerfacecolor=MUTED, zorder=2)
ax.set_xticks(X); ax.set_xlim(-0.15, 3.12); ax.set_ylim(0, 0.52); ygrid(ax)
ax.set_xlabel("number of frozen cells"); ax.set_ylabel("delayed gratification (authors' index)")
lab = [(C["cv_immovable"][3]["mean"] + 0.008, "Authors' cells, frozen cells immovable", "+0.025 per frozen cell"),
       (C["cv_movable"][3]["mean"] + 0.012, "Authors' cells as committed (movable)", "flat"),
       (0.37 - 0.03, "Published, cell-view bubble sort", "+0.043"),
       (C["cl_immovable"][3]["mean"], "Textbook bubble sort, immovable", "+0.043"),
       (C["cl_movable"][3]["mean"], "Textbook bubble sort, movable", "+0.008")]
for y, name, slope in lab:
    ax.text(3.2, y, name, fontsize=8.5, va="center", color=INK, clip_on=False)
    ax.text(3.2, y - 0.03, slope, fontsize=7.5, va="center", color=MUTED, clip_on=False)
fig.savefig("../fig2_study.pdf"); plt.close(fig)

# ---------------- Figure 3: two sources of the rise
fig, (a, b) = plt.subplots(1, 2, figsize=(W, 2.9), sharey=True); fig.subplots_adjust(left=0.085, right=0.985, top=0.9, bottom=0.16, wspace=0.1)
L = [25, 33, 50, 100, 200]
series(a, L, [D["length"]["cellview"][str(n)] for n in L], BLUE); series(a, L, [D["length"]["textbook"][str(n)] for n in L], ORANGE)
a.set_xscale("log"); a.set_xticks(L); a.set_xticklabels([str(n) for n in L]); a.minorticks_off(); a.invert_xaxis()
a.set_xlabel("array length (no frozen cells)"); a.set_ylabel("delayed gratification"); panel(a, "a", "Length alone"); ygrid(a)
a.text(150, 0.43, "random-visit cells", fontsize=8); a.text(190, 0.15, "textbook bubble sort", fontsize=8)
S = [1, 2, 3, 4]; G = D["segments"]
series(b, S, [G["cellview_whole"][str(s)] for s in S], BLUE)
series(b, S, [G["cellview_each"][str(s)] for s in S], BLUE, filled=False, dashed=True)
series(b, S, [G["textbook_whole"][str(s)] for s in S], ORANGE)
b.set_xticks(S); b.set_xlim(0.8, 4.2); b.set_ylim(0, 0.56); ygrid(b)
b.set_xlabel("independent segments of 100 (cut by immovable cells)"); panel(b, "b", "Interleaving alone")
b.text(2.05, 0.475, "cells, whole-array trace", fontsize=8); b.text(2.05, 0.315, "cells, each segment scored alone", fontsize=8)
b.text(2.05, 0.115, "textbook, whole-array trace", fontsize=8)
fig.savefig("../fig3_mechanism.pdf"); plt.close(fig)
print("ok")
