"""Figure 1: the Eagle and the Mole, on four children sorting themselves by height (history B of the four-cell example)."""
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Circle, Arc, FancyArrowPatch

BLUE, ORANGE, INK, MUTED, BODY, EDGE = "#257de0", "#f47230", "#191919", "#666666", "#e9e4d6", "#8a8678"
plt.rcParams.update({"font.family": "STIXGeneral", "mathtext.fontset": "stix", "pdf.fonttype": 42})
steps = [(2, 4, 3, 1), (2, 4, 1, 3), (2, 1, 4, 3), (2, 1, 3, 4), (1, 2, 3, 4)]
swapped = [None, (2, 3), (1, 2), (2, 3), (0, 1)]          # positions exchanged to reach each line
fig, ax = plt.subplots(figsize=(6.3, 3.55)); fig.subplots_adjust(0, 0, 1, 1); ax.set_axis_off()
ax.set_xlim(-6.6, 23.2); ax.set_ylim(-5.9, 6.3); ax.set_aspect("auto")
GAP, W = 5.0, 0.62
for c, line in enumerate(steps):
    x0 = c * GAP
    xs = [x0 + i * 0.95 for i in range(4)]
    for i, v in enumerate(line):                              # a child: body and head, height by value
        h = 0.55 + 0.5 * v
        moved = swapped[c] and i in swapped[c]
        ax.add_patch(FancyBboxPatch((xs[i] - W / 2, 0), W, h, boxstyle="round,pad=0,rounding_size=0.2", facecolor=BODY,
                                    edgecolor=INK if moved else EDGE, linewidth=1.1 if moved else 0.6))
        ax.add_patch(Circle((xs[i], h + 0.42), 0.3, facecolor=BODY, edgecolor=INK if moved else EDGE, linewidth=1.1 if moved else 0.6))
        ax.text(xs[i], 0.3, str(v), ha="center", va="center", fontsize=7.5, color=MUTED)
    eagle = [(i, j) for i in range(4) for j in range(i + 1, 4) if line[i] > line[j]]
    for i, j in eagle:                                        # the Eagle: every wrong pair, however far apart
        w = xs[j] - xs[i]
        ax.add_patch(Arc(((xs[i] + xs[j]) / 2, 3.75), w, 0.55 + 0.7 * (j - i), theta1=0, theta2=180, color=BLUE, linewidth=1.3))
    mole = [i for i in range(3) if line[i] > line[i + 1]]
    for i in mole:                                            # the Mole: wrong neighbours only
        xm = (xs[i] + xs[i + 1]) / 2
        ax.plot([xs[i], xm, xs[i + 1]], [-0.35, -0.8, -0.35], color=ORANGE, linewidth=1.6, solid_capstyle="round")
    xc = x0 + 1.425
    ax.text(xc, -2.55, str(len(eagle)), ha="center", va="center", fontsize=17, color=INK)
    ax.text(xc, -4.35, str(len(mole)), ha="center", va="center", fontsize=17, color=INK)
    if c:                                                     # arrow between lines
        ax.add_patch(FancyArrowPatch((x0 - 1.55, 1.3), (x0 - 0.75, 1.3), arrowstyle="-|>", mutation_scale=8, color=MUTED, linewidth=0.8))
    ax.text(xc, 5.75, "start" if c == 0 else f"after swap {c}", ha="center", fontsize=8.5, color=MUTED)
# score rows
for y, col, name, note in ((-2.55, BLUE, "The Eagle", "counts every wrong pair"), (-4.35, ORANGE, "The Mole", "counts wrong neighbours")):
    ax.plot([-6.3, -6.3], [y - 0.55, y + 0.55], color=col, linewidth=3, solid_capstyle="round")
    ax.text(-6.0, y + 0.22, name, fontsize=9.5, color=INK, va="center"); ax.text(-6.0, y - 0.36, note, fontsize=7.2, color=MUTED, va="center")
    ax.plot([-6.3, 22.9], [y - 1.0, y - 1.0], color="#e6e6e6", linewidth=0.6)
ax.text(2 * GAP + 1.425, -4.35, '2', ha='center', va='center', fontsize=17, color=INK, bbox=dict(boxstyle='circle,pad=0.25', facecolor='none', edgecolor=ORANGE, linewidth=1.5))
ax.annotate("a step back\non this board only", xy=(2 * GAP + 2.2, -4.6), xytext=(2 * GAP + 2.9, -5.3), fontsize=7.8, color=INK, va="center",
            arrowprops=dict(arrowstyle="-", color=MUTED, linewidth=0.6))
ax.text(4 * GAP + 2.1, -2.55, "never\nrises", fontsize=7.8, color=INK, va="center")
fig.savefig("../fig0_children.pdf"); print("ok")
