"""Mechanism test for the rise of DG with immovable cells: segment length vs interleaving of independent segments.
DG statistic re-implemented from the definition (mean over episodes of (dec-inc)/inc on the de-duplicated trace)."""
import random, statistics as st, sys

def dg(trace):
    t=[trace[0]]
    for x in trace[1:]:
        if x!=t[-1]: t.append(x)
    d=[t[i]-t[i-1] for i in range(1,len(t))]
    if not d: return None,[]
    runs=[d[0]]
    for i in range(1,len(d)):
        if d[i-1]*d[i]>0: runs[-1]+=d[i]
        else: runs.append(d[i])
    i=next((j for j,x in enumerate(runs) if x>0),len(runs))
    eps=[]
    while i+1<len(runs) and runs[i+1]<0:
        eps.append((runs[i],-runs[i+1])); i+=2
    if not eps: return None,[]
    return sum((b-a)/a for a,b in eps)/len(eps), eps

def des(a,lo,hi):  # adjacent descents among positions lo..hi-1
    return sum(1 for i in range(lo,hi-1) if a[i]>a[i+1])

def cellview(a, walls, rng, track_segments=False):
    """random-visit cell-view bubble; walls = set of immovable positions. Returns global Des trace (one entry per swap)
    and, per segment, the segment's own Des trace."""
    n=len(a); wl=sorted(walls); bounds=[]; s=0
    for w in wl+[n]:
        if w>s: bounds.append((s,w))
        s=w+1
    segof={}
    for si,(lo,hi) in enumerate(bounds):
        for p in range(lo,hi): segof[p]=si
    inv=0
    for lo,hi in bounds:
        inv+=sum(1 for i in range(lo,hi) for j in range(i+1,hi) if a[i]>a[j])
    g=des(a,0,n); gt=[g]; st_=[[des(a,lo,hi)] for lo,hi in bounds]
    def local(p,q,lo,hi):
        return sum(1 for i in (p-1,p,q) if lo<=i and i+1<hi and a[i]>a[i+1])
    while inv>0:
        p=rng.randrange(n)
        if p in walls: continue
        q=p+1 if rng.random()<0.5 else p-1
        if q<0 or q>=n or q in walls: continue
        lo_,hi_=min(p,q),max(p,q)
        if a[lo_]>a[hi_]:
            lo,hi=bounds[segof[p]]
            b0=local(lo_,hi_,0,n); s0=local(lo_,hi_,lo,hi)
            a[lo_],a[hi_]=a[hi_],a[lo_]; inv-=1
            g+=local(lo_,hi_,0,n)-b0; gt.append(g)
            tr=st_[segof[p]]; tr.append(tr[-1]+local(lo_,hi_,lo,hi)-s0)
    return gt, st_

def textbook(a, walls):
    n=len(a); g=des(a,0,n); gt=[g]
    def local(i): return sum(1 for j in (i-1,i,i+1) if 0<=j and j+1<n and a[j]>a[j+1])
    while True:
        ch=False
        for i in range(n-1):
            if i in walls or i+1 in walls: continue
            if a[i]>a[i+1]:
                b0=local(i); a[i],a[i+1]=a[i+1],a[i]; g+=local(i)-b0; gt.append(g); ch=True
        if not ch: break
    return gt

def summ(name, dgs, eps):
    dgs=[x for x in dgs if x is not None]
    m=st.mean(dgs); se=st.stdev(dgs)/len(dgs)**.5
    inc=st.mean(e[0] for e in eps); dec=st.mean(e[1] for e in eps)
    print(f"{name:58s} DG {m:.3f} ±{1.96*se:.3f}  episodes/run {len(eps)/len(dgs):6.0f}  setback {inc:.2f}  recovery {dec:.2f}",flush=True)

def main():
    R=int(sys.argv[1]) if len(sys.argv)>1 else 100
    global rng
    rng=random.Random(20261217)
    def perm(n):
        a=list(range(n)); rng.shuffle(a); return a
    def even_walls(m,k): return {m*(j+1)+j for j in range(k)}   # k walls, k+1 segments of length m

    for kind in ("cellview","textbook"):
        print("==",kind)
        run=(lambda a,w: cellview(a,w,rng)[0]) if kind=="cellview" else textbook
        # A: n=100, k random walls (the published design)
        for k in range(4):
            D=[];E=[]
            for _ in range(R):
                a=perm(100); w={rng.randrange(100) for _ in range(k)}
                d,e=dg(run(a,w)); D.append(d);E+=e
            summ(f"A  n=100, {k} random immovable walls",D,E)
        # B: single unwalled arrays of different length (segment length alone)
        for m in (12,25,33,50,100,200):
            D=[];E=[]
            for _ in range(R):
                d,e=dg(run(perm(m),set())); D.append(d);E+=e
            summ(f"B  single array, n={m}, no walls",D,E)
        # C: k walls cutting an array into k+1 full segments of 100 (length held fixed, interleaving varied)
        for k in (1,3):
            D=[];E=[]
            for _ in range(R):
                n=100*(k+1)+k; d,e=dg(run(perm(n),even_walls(100,k))); D.append(d);E+=e
            summ(f"C  {k+1} segments of 100 cut by {k} walls (n={100*(k+1)+k})",D,E)
        # C': same number of walls cutting n=100 evenly
        for k in (1,3):
            m=(100-k)//(k+1); D=[];E=[]
            for _ in range(R):
                n=m*(k+1)+k; d,e=dg(run(perm(n),even_walls(m,k))); D.append(d);E+=e
            summ(f"C' {k+1} segments of {m} cut by {k} walls (n={m*(k+1)+k})",D,E)

    print("== cellview, de-interleaved: the same walled runs, scored segment by segment on each segment's own trace")
    for k,m in ((3,24),(3,100)):
        Dg=[];Eg=[];Ds=[];Es=[];Dc=[];Ec=[]
        for _ in range(R):
            n=m*(k+1)+k; gt,segs=cellview(perm(n),even_walls(m,k),rng)
            d,e=dg(gt); Dg.append(d);Eg+=e
            for s in segs:
                d,e=dg(s); Ds.append(d);Es+=e
            cat=[]; off=0     # the same four traces placed end to end instead of interleaved
            for s in segs:
                cat+= [x+off-s[0] for x in s]; off=cat[-1]
            d,e=dg(cat); Dc.append(d);Ec+=e
        summ(f"D  {k+1} segments of {m}: whole-array trace (interleaved)",Dg,Eg)
        summ(f"D  {k+1} segments of {m}: each segment's own trace",Ds,Es)
        summ(f"D  {k+1} segments of {m}: segment traces end to end",Dc,Ec)


if __name__ == '__main__':
    main()
