import sys
from itertools import permutations
sys.path.insert(0, ".")
from every_start import analyse, min_max_S, inv
for n in range(4, 8):
    forced = below = 0
    for p in permutations(range(1, n+1)):
        if inv(p) == 0: continue
        lo, hi = min_max_S(p)
        if lo > 0:
            forced += 1
            below += analyse(p)["averaged_S"] < lo - 1e-7
    print(n, forced, below)
