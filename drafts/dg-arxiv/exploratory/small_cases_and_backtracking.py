import json, statistics as st, itertools, sys
runs=sys.argv[1]
print("== 1. DG vs amount of backtracking, frozen study (per condition, by frozen count)")
for c in ("cv_immovable","cv_movable","cl_immovable","cl_movable"):
    rows=json.load(open(f"{runs}/raw_{c}.json"))["rows"]
    for k in range(4):
        r=[x for x in rows if x["frozen"]==k]
        print(f"  {c:13s} k={k}  DG {st.mean(x['DG_official'] for x in r):.3f}  S_adj {st.mean(x['S_adj'] for x in r):8.2f}  B_adj {st.mean(x['B_adj'] for x in r):7.2f}"
              f"  swaps {st.mean(x['n_swaps'] for x in r):7.1f}  B/swaps {100*st.mean(x['B_adj']/x['n_swaps'] for x in r):.2f}%")
print("total swaps:",sum(x["n_swaps"] for c in ("cv_immovable","cv_movable","cl_immovable","cl_movable") for x in json.load(open(f"{runs}/raw_{c}.json"))["rows"]))

des=lambda a: sum(a[i]>a[i+1] for i in range(len(a)-1))
inv=lambda a: sum(a[i]>a[j] for i in range(len(a)) for j in range(i+1,len(a)))
print("== 2. four-cell example")
for name,h in (("A",["2431","2341","2314","2134","1234"]),("B",["2431","2413","2143","2134","1234"])):
    h=[tuple(map(int,s)) for s in h]
    for x,y in zip(h,h[1:]):
        d=[i for i in range(4) if x[i]!=y[i]]; assert len(d)==2 and d[1]==d[0]+1 and x[d[0]]>x[d[1]]
    D=[des(a) for a in h]; I=[inv(a) for a in h]
    print(" ",name,"Inv",I,"Des",D,"S_Des",sum(abs(D[i+1]-D[i]) for i in range(4))-abs(D[-1]-D[0]))
a=(2,4,1,3); legal=[i for i in range(3) if a[i]>a[i+1]]; print("  legal swaps from 2413:",legal,"Des before",des(a),"Inv",inv(a))

print("== 3. forbid any swap that raises Des: from how many starting orders can the array still sort? (also: forbid non-decreasing)")
for n in range(3,10):
    perms=list(itertools.permutations(range(n))); tgt=tuple(range(n))
    # reverse BFS from sorted over allowed moves (allowed: swap adjacent inverted pair with Des not rising)
    ok={tgt}; frontier=[tgt]
    while frontier:
        nxt=[]
        for b in frontier:           # predecessors a: a = b with an adjacent in-order pair swapped (making it inverted), and Des(b)<=Des(a)
            for i in range(n-1):
                if b[i]<b[i+1]:
                    a=list(b); a[i],a[i+1]=a[i+1],a[i]; a=tuple(a)
                    if a not in ok and des(b)<=des(a): ok.add(a); nxt.append(a)
        frontier=nxt
    forced=sum(1 for p in perms if p!=tgt and all(des(p[:i]+(p[i+1],p[i])+p[i+2:])>des(p) for i in range(n-1) if p[i]>p[i+1]))
    print(f"  n={n}: sortable without ever raising Des: {len(ok)}/{len(perms)} = {100*len(ok)/len(perms):.1f}%   orders where every legal swap raises Des: {forced}")
