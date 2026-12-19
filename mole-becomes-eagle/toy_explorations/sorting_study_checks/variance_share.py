"""Order's share of between-run Surplus differences, with more starts and a bootstrap interval.
Usage: python3 -I variance_share.py <outdir>"""
import json, random, statistics as st, sys
sys.path.insert(0, ".")
from same_start_many_routes import random_route_surplus, inversions
rng = random.Random(1912)
out = {}
for n, starts, R in [(25, 40, 100), (50, 40, 100), (100, 40, 100), (200, 40, 100)]:
    groups = []
    for _ in range(starts):
        s = list(range(n)); rng.shuffle(s)
        groups.append([random_route_surplus(s, rng)[0] for _ in range(R)])
    def share(gs):
        allS = [x for g in gs for x in g]
        return st.mean(st.pvariance(g) for g in gs) / st.pvariance(allS)
    boots = sorted(share([groups[rng.randrange(starts)] for _ in range(starts)]) for _ in range(1000))
    cv = st.mean(st.pstdev(g) / st.mean(g) for g in groups)
    out[n] = dict(share=share(groups), ci95=[boots[25], boots[974]], cv_within=cv)
    print(f"n={n:3}  order's share {out[n]['share']:.2f}  (95% bootstrap {boots[25]:.2f}-{boots[974]:.2f})  cv within start {cv:.3f}", flush=True)
json.dump(out, open(sys.argv[1] + "/variance_share.json", "w"), indent=1)
