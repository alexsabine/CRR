"""Family of rulers: I_w = number of out-of-order pairs at distance <= w (w=1: adjacent descents; w=n-1: inversions).
Random-visit cell-view bubble sort, n=100, no frozen cells. Reports mean total rise B_w per run and the DG statistic."""
import random, statistics as st
from mech import dg
rng=random.Random(7)
n=100; R=60; W=[1,2,3,5,10,20,50,99]
B={w:[] for w in W}; D={w:[] for w in W}; RUNS_UP={w:0 for w in W}
for _ in range(R):
    a=list(range(n)); rng.shuffle(a)
    cur={w:sum(1 for i in range(n) for j in range(i+1,min(n,i+w+1)) if a[i]>a[j]) for w in W}
    tr={w:[cur[w]] for w in W}
    inv=cur[99]
    while inv>0:
        p=rng.randrange(n); q=p+1 if rng.random()<0.5 else p-1
        if q<0 or q>=n: continue
        p,q=min(p,q),max(p,q)
        if a[p]>a[q]:
            x,y=a[p],a[q]   # x>y ; swapping changes only pairs at distance exactly w+1 -> w and w -> w+1 relative to window edge
            for w in W:
                d=-1
                # element x moves from p to q: pair with position p-w (enters? no: leaves window), pair with q+w (enters)
                i=p-w
                if i>=0:    # (i,p) was within w for x; now x at q is distance w+1: lose pair (a[i],x); y at p gains nothing new (was at dist w+1, now w): gain (a[i],y)
                    d+= (1 if a[i]>y else 0) - (1 if a[i]>x else 0)
                j=q+w
                if j<n:     # (q,j) was within w for y; now y at p is w+1 away: lose (y,a[j]); x at q gains (x,a[j])
                    d+= (1 if x>a[j] else 0) - (1 if y>a[j] else 0)
                cur[w]+=d; tr[w].append(cur[w])
            a[p],a[q]=y,x; inv-=1
    for w in W:
        t=tr[w]; B[w].append(sum(max(t[i]-t[i-1],0) for i in range(1,len(t))))
        d,_=dg(t); D[w].append(0.0 if d is None else d)
    assert tr[99][-1]==0 and all(tr[w][-1]==0 for w in W)
for w in W:
    print(f"w={w:3d}  mean total rise B_w per run = {st.mean(B[w]):8.1f}   runs with any rise: {sum(1 for b in B[w] if b>0)}/{R}   DG = {st.mean(D[w]):.3f}")
