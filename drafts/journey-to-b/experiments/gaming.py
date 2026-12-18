"""Exploratory (not pre-registered). Three checks on the self-sorting array, used in the second paper.

1. Gaming at zero cost. Every route made of adjacent swaps that each remove one inversion has the same
   length (the number of inversions). A policy that only chooses WHICH legal swap to make can therefore
   move the delayed-gratification index and the backtracking count B without doing any more or less work.
2. A "never let the measure get worse" rule. A policy that refuses any swap raising Des can strand the array.
3. Lost history. The final state is identical under every policy.
"""
import random, statistics as st, json, sys

def dg(trace):
    t=[trace[0]]
    for x in trace[1:]:
        if x!=t[-1]: t.append(x)
    d=[t[i]-t[i-1] for i in range(1,len(t))]
    if not d: return None
    runs=[d[0]]
    for i in range(1,len(d)):
        if d[i-1]*d[i]>0: runs[-1]+=d[i]
        else: runs.append(d[i])
    i=next((j for j,x in enumerate(runs) if x>0),len(runs))
    eps=[]
    while i+1<len(runs) and runs[i+1]<0:
        eps.append((runs[i],-runs[i+1])); i+=2
    if not eps: return None
    return sum((b-a)/a for a,b in eps)/len(eps)

def des(a): return sum(1 for i in range(len(a)-1) if a[i]>a[i+1])

def delta(a,i):
    """change in Des if a[i],a[i+1] (an inversion) are swapped"""
    n=len(a); x,y=a[i],a[i+1]; d=-1
    if i>0: d+=(a[i-1]>y)-(a[i-1]>x)
    if i+2<n: d+=(x>a[i+2])-(y>a[i+2])
    return d

def run(a,policy,rng):
    a=a[:]; n=len(a); D=des(a); tr=[D]; rises=0; swaps=0
    while True:
        legal=[i for i in range(n-1) if a[i]>a[i+1]]
        if not legal: return dict(sorted=True,swaps=swaps,B=rises,dg=dg(tr),final=a)
        ds=[delta(a,i) for i in legal]
        if policy=='random': k=rng.randrange(len(legal))
        elif policy=='calm':   # prefer swaps that lower Des, never raise unless forced
            m=min(ds); k=rng.choice([j for j,d in enumerate(ds) if d==m])
        elif policy=='showy':  # prefer swaps that raise Des
            m=max(ds); k=rng.choice([j for j,d in enumerate(ds) if d==m])
        elif policy=='never_worse':
            ok=[j for j,d in enumerate(ds) if d<=0]
            if not ok: return dict(sorted=False,swaps=swaps,B=rises,dg=dg(tr),final=a)
            k=rng.choice(ok)
        i=legal[k]; d=ds[k]; a[i],a[i+1]=a[i+1],a[i]; D+=d; tr.append(D); swaps+=1; rises+=(d>0)

def main(n=100,reps=200,seed=20261217):
    rng=random.Random(seed); out={}
    starts=[rng.sample(range(n),n) for _ in range(reps)]
    for pol in ['calm','random','showy','never_worse']:
        r=[run(s,pol,rng) for s in starts]
        dgs=[x['dg'] for x in r if x['dg'] is not None]
        out[pol]=dict(sorted_share=sum(x['sorted'] for x in r)/reps,
                      mean_swaps=st.mean(x['swaps'] for x in r),
                      mean_B=st.mean(x['B'] for x in r),
                      mean_dg=st.mean(dgs) if dgs else None, n_dg=len(dgs),
                      all_final_sorted=all(x['final']==sorted(x['final']) for x in r))
    same=all(run(s,'calm',rng)['swaps']==run(s,'showy',rng)['swaps'] for s in starts)
    out['same_swaps_calm_vs_showy_every_start']=same
    out['params']=dict(n=n,reps=reps,seed=seed)
    return out

if __name__=='__main__':
    o=main(); json.dump(o,open('gaming.json','w'),indent=1)
    for k,v in o.items(): print(k,v)
    o2=main(n=20,reps=2000,seed=7); print('n=20',{k:(v['sorted_share'],round(v['mean_B'],2)) for k,v in o2.items() if isinstance(v,dict) and 'sorted_share' in v})
