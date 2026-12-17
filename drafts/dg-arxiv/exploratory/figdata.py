"""Generates figdata.json for the paper's figures (exploratory simulations; fixed seeds).
Run:  python3 figdata.py      (a few minutes)"""
import json, random, statistics as st
from mech import dg, des, cellview, textbook

rng = random.Random(20261218)
R = 100
def perm(n):
    a = list(range(n)); rng.shuffle(a); return a
def even_walls(m, k): return {m * (j + 1) + j for j in range(k)}
def ms(xs):
    xs = [x for x in xs if x is not None]
    return {"mean": st.mean(xs), "ci": 1.96 * st.stdev(xs) / len(xs) ** 0.5, "n": len(xs)}

out = {}

# Fig 1a: one run of random-visit bubble cells, n = 100, both rulers after every swap
r1 = random.Random(3)
a = list(range(100)); r1.shuffle(a)
inv = sum(1 for i in range(100) for j in range(i + 1, 100) if a[i] > a[j])
tr_inv, tr_des = [inv], [des(a, 0, 100)]
while inv > 0:
    p = r1.randrange(100); q = p + 1 if r1.random() < 0.5 else p - 1
    if q < 0 or q >= 100: continue
    p, q = min(p, q), max(p, q)
    if a[p] > a[q]:
        a[p], a[q] = a[q], a[p]; inv -= 1
        tr_inv.append(inv); tr_des.append(des(a, 0, 100))
out["trace"] = {"inv": tr_inv, "des": tr_des}

# Fig 1b: total rise B_w on the window rulers I_w (pairs at most w apart), n = 100
W = [1, 2, 3, 5, 10, 20, 30, 40, 45, 49, 50, 60, 80, 99]
B = {w: [] for w in W}
for _ in range(60):
    a = perm(100)
    inv = sum(1 for i in range(100) for j in range(i + 1, 100) if a[i] > a[j])
    b = {w: 0 for w in W}
    while inv > 0:
        p = rng.randrange(100); q = p + 1 if rng.random() < 0.5 else p - 1
        if q < 0 or q >= 100: continue
        p, q = min(p, q), max(p, q)
        if a[p] > a[q]:
            x, y = a[p], a[q]
            for w in W:
                i, j = p - w, q + w
                if i >= 0 and j < 100 and y < a[i] < x and y < a[j] < x:   # Lemma 6: the only way I_w rises
                    b[w] += 1
            a[p], a[q] = y, x; inv -= 1
    for w in W: B[w].append(b[w])
out["window"] = {str(w): ms(B[w]) for w in W}

# Fig 3a: DG against array length, no frozen cells
out["length"] = {"cellview": {}, "textbook": {}}
for n in (25, 33, 50, 100, 200):
    out["length"]["cellview"][str(n)] = ms([dg(cellview(perm(n), set(), rng)[0])[0] for _ in range(R)])
    out["length"]["textbook"][str(n)] = ms([dg(textbook(perm(n), set()))[0] for _ in range(R)])

# Fig 3b: k immovable walls cutting an array into k+1 full segments of 100
out["segments"] = {"cellview_whole": {}, "cellview_each": {}, "textbook_whole": {}}
for k in (0, 1, 2, 3):
    n = 100 * (k + 1) + k; whole, each = [], []
    for _ in range(R):
        gt, segs = cellview(perm(n), even_walls(100, k), rng)
        whole.append(dg(gt)[0]); each += [dg(s)[0] for s in segs]
    out["segments"]["cellview_whole"][str(k + 1)] = ms(whole)
    out["segments"]["cellview_each"][str(k + 1)] = ms(each)
    out["segments"]["textbook_whole"][str(k + 1)] = ms([dg(textbook(perm(n), even_walls(100, k)))[0] for _ in range(R)])

json.dump(out, open("figdata.json", "w"))
for key in ("window", "length", "segments"):
    print(key, json.dumps(out[key])[:900])
