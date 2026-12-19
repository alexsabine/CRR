import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
n = [4, 5, 6, 7]
kept = [75.0, 51.3, 32.1, 19.5]                       # mean averaged_S / mean route S
smoother = [100*a/b for a, b in [(None or 0, 1)]] if False else None
# starts (with some Surplus) where the averaged journey has less Surplus than every route could
below = {4: (0, 2), 5: (13, 26), 6: (213, 265), 7: (2410, 2603)}
GOLD, MOLE, INK, MUTED = "#B8861E", "#C0533A", "#1B2430", "#6B7280"
fig, ax = plt.subplots(figsize=(7.5, 4.4))
ax.plot(n, kept, color=GOLD, lw=2.4, marker="o", ms=8, markeredgecolor="white", markeredgewidth=2)
nb = sorted(below); vb = [100*below[k][0]/below[k][1] for k in nb]
ax.plot(nb, vb, color=MOLE, lw=2.4, marker="o", ms=8, markeredgecolor="white", markeredgewidth=2)
for x, y in zip(n, kept): ax.annotate(f"{y:.0f}%", (x, y), xytext=(0, -18), textcoords="offset points", ha="center", fontsize=9, color=INK)
for x, y in zip(nb, vb): ax.annotate(f"{y:.0f}%", (x, y), xytext=(0, 10), textcoords="offset points", ha="center", fontsize=9, color=INK)
ax.text(5.35, 6, "share of a route's Surplus\nthe averaged journey keeps", color=GOLD, fontsize=9)
ax.text(4.2, 88, "starts where every route must step back,\nyet the average is smoother than all of them", color=MOLE, fontsize=9)
ax.set_xticks(n); ax.set_xlabel("children in the line", color=MUTED, fontsize=9)
ax.set_ylim(-4, 105); ax.set_yticks([0, 25, 50, 75, 100]); ax.set_yticklabels(["0%", "25%", "50%", "75%", "100%"])
ax.grid(axis="y", color="#E5E7EB", lw=0.8); ax.set_axisbelow(True)
for s in ("top", "right"): ax.spines[s].set_visible(False)
for s in ("left", "bottom"): ax.spines[s].set_color("#D1D5DB")
ax.tick_params(colors=MUTED, labelsize=8)
ax.set_title("Every start, every route: averaging erases more as the line grows", loc="left", fontsize=11.5, color=INK, fontweight="bold", pad=12)
fig.text(0.01, 0.01, "Exact, over every route of every start.\nGold: starts where some route steps back (n = 7: 4,788). Red: starts where every route does (n = 7: 2,603).", fontsize=8, color=MUTED)
fig.tight_layout(rect=(0, 0.07, 1, 1)); fig.savefig("every_start.png", dpi=200)
