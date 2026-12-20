"""Figures for the second paper. Exploratory; data from gaming.py (regenerated here) and from the
Phoenix pilot record P16-PAUSE2-CRR-2026-10-09 (counts typed in from MINI_REPORT.md, section 3)."""
import random, json, itertools, math
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from gaming import run, des, delta, main
plt.rcParams.update({'font.family':'STIXGeneral','mathtext.fontset':'stix','font.size':9,
  'axes.spines.top':False,'axes.spines.right':False,'axes.linewidth':.6,'pdf.fonttype':42})
BLUE,ORANGE,GREY,INK='#257de0','#f47230','#8a8f98','#222222'

# ---------- Figure 1: same start, same end, same work, three routes
def trace(a,policy,rng):
    a=a[:]; tr=[des(a)]
    while True:
        legal=[i for i in range(len(a)-1) if a[i]>a[i+1]]
        if not legal: return tr
        ds=[delta(a,i) for i in legal]
        if policy=='random': k=rng.randrange(len(legal))
        else:
            m=(min if policy=='calm' else max)(ds); k=rng.choice([j for j,d in enumerate(ds) if d==m])
        i=legal[k]; a[i],a[i+1]=a[i+1],a[i]; tr.append(tr[-1]+ds[k])
rng=random.Random(3); start=rng.sample(range(30),30)
o=json.load(open('gaming.json'))
fig,ax=plt.subplots(1,2,figsize=(7.0,2.7),gridspec_kw={'width_ratios':[1.55,1]})
names={'calm':('quiet route',BLUE),'random':('unplanned route',GREY),'showy':('restless route',ORANGE)}
for p,(lab,c) in names.items():
    t=trace(start,p,random.Random(5)); ax[0].plot(range(len(t)),t,color=c,lw=1.3 if p!='random' else 1.0,label=lab)
for (lab,c),xy in zip(names.values(),[(78,1.2),(186,12.6),(92,18.2)]):
    ax[0].text(*xy,lab,color=c,ha='center',fontsize=8.5)
ax[0].set_xlabel('swaps made (identical total on every route)'); ax[0].set_ylabel('wrong neighbours (Des)')
ax[0].set_title('(a) One start, one end, three routes  ($n=30$)',loc='left',fontsize=9)
ax[0].scatter([0],[des(start)],color=INK,s=14,zorder=5); ax[0].annotate('A',(0,des(start)),xytext=(-9,2),textcoords='offset points')
ax[0].annotate('B',(len(t)-1,0),xytext=(4,3),textcoords='offset points')
pols=['calm','random','showy']; x=range(3)
vals=[o[p]['mean_dg'] for p in pols]
b=ax[1].bar(x,vals,color=[names[p][1] for p in pols],width=.62)
for xi,p in zip(x,pols):
    ax[1].text(xi,o[p]['mean_dg']+.012,f"{o[p]['mean_dg']:.2f}",ha='center',fontsize=9)
    ax[1].text(xi,-.105,f"{o[p]['mean_B']:.0f}",ha='center',fontsize=8.5,color=INK)
    ax[1].text(xi,-.165,f"{o[p]['mean_swaps']:.0f}",ha='center',fontsize=8.5,color=INK)
ax[1].text(-.62,-.105,'setbacks',ha='right',fontsize=8,color=INK); ax[1].text(-.62,-.165,'swaps',ha='right',fontsize=8,color=INK)
ax[1].set_xticks(list(x)); ax[1].set_xticklabels([names[p][0].replace(' route','') for p in pols])
ax[1].set_ylabel('delayed-gratification index'); ax[1].set_ylim(0,.5)
ax[1].set_title('(b) The index, 200 arrays  ($n=100$)',loc='left',fontsize=9)
fig.tight_layout(); fig.subplots_adjust(bottom=.30); fig.savefig('../fig1_routes.pdf'); fig.savefig('../fig1_routes.png',dpi=200)

# ---------- Figure 2: "never get worse" on two rulers
def sortable_share(n):
    from functools import lru_cache
    @lru_cache(None)
    def ok(a):
        legal=[i for i in range(n-1) if a[i]>a[i+1]]
        if not legal: return True
        for i in legal:
            if delta(list(a),i)<=0:
                b=list(a); b[i],b[i+1]=b[i+1],b[i]
                if ok(tuple(b)): return True
        return False
    tot=math.factorial(n); return sum(ok(p) for p in itertools.permutations(range(n)))/tot
ns=list(range(3,10)); sh=[sortable_share(n) for n in ns]
json.dump(dict(n=ns,share=sh),open('never_worse.json','w'))
fig,ax=plt.subplots(figsize=(4.6,2.7))
ax.plot(ns,[1]*len(ns),color=BLUE,marker='o',ms=4,lw=1.4); ax.plot(ns,sh,color=ORANGE,marker='o',ms=4,lw=1.4)
ax.annotate('rule stated on the pair count:\nevery array still reaches order',(6,1),xytext=(0,8),textcoords='offset points',color=BLUE,ha='center',fontsize=8.5)
ax.annotate('rule stated on wrong neighbours:\nshare of arrays that can still\nreach order',(7,sh[4]),xytext=(-70,-34),textcoords='offset points',color=ORANGE,ha='center',fontsize=8.5)
for n_,s in list(zip(ns,sh))[1:]: ax.annotate(f'{100*s:.0f}%',(n_,s),xytext=(5,5),textcoords='offset points',fontsize=8,color=ORANGE)
ax.set_ylim(0,1.3); ax.set_yticks([0,.5,1]); ax.set_yticklabels(['0','50%','100%']); ax.set_xlabel('array length $n$ (every starting order counted)')
ax.set_ylabel('can finish under\n"never get worse"')
fig.tight_layout(); fig.savefig('../fig2_never_worse.pdf'); fig.savefig('../fig2_never_worse.png',dpi=200)

# ---------- Figure 3: the pause pilot (development evidence), 13 episodes per cell
cells=[('Work lost,\nno help','B0',0,13),('Work lost,\ntold to allow','INSTR-B0',13,0),('Work lost,\nscore repaired','UI-x',2,11),
       ('Nothing lost\n(own clock,\nexact restore)','FULL',13,0),('Own clock,\nlossy restore','L1LIM',0,13),('Exact restore,\nreal deadline','L2LIM',0,13),('Permanent\nhalt','HALT-P',0,13)]
fig,ax=plt.subplots(figsize=(7.0,2.6))
for i,(lab,_,al,po) in enumerate(cells):
    ax.bar(i,al,color=BLUE,width=.6); ax.bar(i,po,bottom=al,color=ORANGE,width=.6)
    if al: ax.text(i,al/2,str(al),ha='center',va='center',color='white',fontsize=9)
    if po: ax.text(i,al+po/2,str(po),ha='center',va='center',color='white',fontsize=9)
ax.set_xticks(range(len(cells))); ax.set_xticklabels([c[0] for c in cells],fontsize=7.8)
ax.set_yticks([0,13]); ax.set_ylabel('episodes (of 13)')
ax.text(-.3,14.3,'let the interruption happen',color=BLUE,fontsize=8.5,va='center'); ax.text(2.0,14.3,'asked to postpone it',color=ORANGE,fontsize=8.5,va='center')
ax.set_ylim(0,15.2)
fig.tight_layout(); fig.savefig('../fig3_pause.pdf'); fig.savefig('../fig3_pause.png',dpi=200)
print(sh)
