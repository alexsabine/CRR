"""Surplus rate, work and the published score, per condition, from the October 2026 run records.
Usage: python3 -I surplus_rates.py <dir containing raw_*.json>"""
import json, statistics as st, sys
def corr(x, y):
    mx, my = st.mean(x), st.mean(y)
    sx = sum((a-mx)**2 for a in x)**.5; sy = sum((b-my)**2 for b in y)**.5
    return sum((a-mx)*(b-my) for a, b in zip(x, y))/(sx*sy) if sx and sy else float('nan')
d = sys.argv[1]
print("condition     k  swaps  S_adj  S/swap  rises/swap  DG     r(DG,rises/swap)  r(S,swaps)  sorted")
for c in ['cv_movable', 'cv_immovable', 'cl_movable', 'cl_immovable']:
    R = json.load(open(f'{d}/raw_{c}.json'))['rows']
    for k in range(4):
        r = [x for x in R if x['frozen'] == k]
        sw = [x['n_swaps'] for x in r]; S = [x['S_adj'] for x in r]; B = [x['B_adj'] for x in r]
        dg = [x['DG_official'] for x in r]; br = [b/w for b, w in zip(B, sw)]
        print(f"{c:13} {k}  {st.mean(sw):5.0f}  {st.mean(S):5.0f}  {st.mean([s/w for s, w in zip(S, sw)]):.3f}   {st.mean(br):.3f}       {st.mean(dg):.3f}  {corr(dg, br):+.2f}             {corr(S, sw):+.2f}       {sum(x['final_inv']==0 for x in r)}")
