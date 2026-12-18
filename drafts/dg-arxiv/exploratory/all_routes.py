"""Is 2431 special? Every route by adjacent out-of-order swaps from a to sorted is a reduced word of the permutation.
For each a, collect the adjacent-descent surplus S_Des over all its routes."""
import itertools
from functools import lru_cache
des=lambda a: sum(a[i]>a[i+1] for i in range(len(a)-1))
inv=lambda a: sum(a[i]>a[j] for i in range(len(a)) for j in range(i+1,len(a)))
def routes(a):
    """all routes as (word, des-trace)"""
    if inv(a)==0: return [((),(des(a),))]
    out=[]
    for i in range(len(a)-1):
        if a[i]>a[i+1]:
            b=a[:i]+(a[i+1],a[i])+a[i+2:]
            for w,t in routes(b): out.append(((i+1,)+w,(des(a),)+t))
    return out
surplus=lambda t: sum(abs(t[i+1]-t[i]) for i in range(len(t)-1))-abs(t[-1]-t[0])
for n in (3,4,5,6):
    vary=[];allzero=0;nozero=0;tot=0
    for a in itertools.permutations(range(1,n+1)):
        R=routes(a); S=sorted({surplus(t) for _,t in R}); tot+=1
        if len(S)>1: vary.append((inv(a),a,S,len(R)))
        if S==[0]: allzero+=1
        if S[0]>0: nozero+=1
    vary.sort()
    print(f"n={n}: {tot} orders; every route has zero surplus: {allzero}; surplus depends on the route: {len(vary)}; no zero-surplus route exists: {nozero}")
    if n<=4:
        for l,a,S,k in vary: print("   ",''.join(map(str,a)),"inversions",l,"routes",k,"surplus values",S)
    else:
        print("    shortest examples:",[(''.join(map(str,a)),l,S) for l,a,S,k in vary[:4]])
# which elementary relation changes the surplus? compare routes of the same order differing by one move
n=5; comm=[0,0]; braid=[0,0]
for a in itertools.permutations(range(1,n+1)):
    R=routes(a); d={w:surplus(t) for w,t in R}
    for w in d:
        for k in range(len(w)-1):
            if abs(w[k]-w[k+1])>1:
                v=w[:k]+(w[k+1],w[k])+w[k+2:]
                if v in d: comm[d[v]!=d[w]]+=1
        for k in range(len(w)-2):
            if w[k]==w[k+2] and abs(w[k]-w[k+1])==1:
                v=w[:k]+(w[k+1],w[k],w[k+1])+w[k+3:]
                if v in d: braid[d[v]!=d[w]]+=1
print("n=5 commutation moves: surplus unchanged / changed:",comm," braid moves: unchanged / changed:",braid)
# the full reversal: range of surplus over all routes
for n in (4,5,6):
    a=tuple(range(n,0,-1)); S=[surplus(t) for _,t in routes(a)]
    print(f"reversal n={n}: {len(S)} routes, surplus min {min(S)} max {max(S)}, share with zero surplus {S.count(0)/len(S):.3f}")
