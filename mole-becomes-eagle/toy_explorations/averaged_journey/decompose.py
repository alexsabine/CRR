"""Split each start's Surplus into a forced part (min over routes) and an order part (the rest).
How much of each does averaging remove?"""
import sys, json
from itertools import permutations
sys.path.insert(0, ".")
from every_start import analyse, min_max_S, inv
n = int(sys.argv[1]); eps = 1e-9
rows = []
for p in permutations(range(1, n+1)):
    if inv(p) == 0: continue
    a = analyse(p); lo, hi = min_max_S(p)
    if a["mean_route_S"] < eps: continue
    rows.append((lo, a["mean_route_S"], a["averaged_S"], a["routes"]))
order = [r for r in rows if r[1] - r[0] > eps]
forced0 = [r for r in rows if r[0] == 0]
print("starts with some Surplus:", len(rows))
print("averaged >= forced (min) on", sum(r[2] >= r[0]-1e-7 for r in rows), "of", len(rows))
print("averaged <= forced on", sum(r[2] <= r[0]+1e-7 for r in rows))
tot_forced = sum(r[0] for r in rows); tot_mean = sum(r[1] for r in rows); tot_avg = sum(r[2] for r in rows)
print(f"totals: forced {tot_forced:.1f}  mean route {tot_mean:.1f}  averaged {tot_avg:.1f}")
print("starts where no route is forced to rise:", len(forced0), " of which averaged_S = 0:", sum(r[2] < eps for r in forced0))
print(" mean ratio averaged/mean among those:", sum(r[2]/r[1] for r in forced0)/len(forced0))
fo = [r for r in rows if r[0] > 0]
print("starts where every route rises:", len(fo), " averaged/forced mean ratio:", sum(r[2]/r[0] for r in fo)/len(fo))
