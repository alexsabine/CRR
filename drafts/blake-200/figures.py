"""Figures for 'The Eagle, the Mole and the Journey to B'. Run: python3 figures.py
Palette follows temporalgrammar.ai: ink navy, sand cream, Eagle teal, Mole terracotta, gold rule."""
import json, math, os
import numpy as np
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Circle, Arc, Polygon, Ellipse, Rectangle
INK,SAND,SAND2,WOOD,WOOD2='#1b2230','#f1e6cc','#e7d7b3','#c9a06a','#a67c45'
EAGLE,MOLE,GOLD,FAINT='#1f6f6b','#c2573a','#b98a2e','#b9b3a3'
plt.rcParams.update({'font.family':'serif','font.serif':['TeX Gyre Pagella','Palatino Linotype','Palatino','P052','STIXGeneral'],
 'mathtext.fontset':'stix','font.size':9,'axes.spines.top':False,'axes.spines.right':False,'axes.linewidth':.6,
 'axes.edgecolor':INK,'text.color':INK,'axes.labelcolor':INK,'xtick.color':INK,'ytick.color':INK,'pdf.fonttype':42})
def save(fig,name): fig.savefig(f'figs/{name}.pdf',bbox_inches='tight'); fig.savefig(f'figs/{name}.png',dpi=170,bbox_inches='tight'); plt.close(fig)

def eagle(ax,x,y,s=1.0,c=EAGLE):
    w=np.array([[-1.0,.10],[-.55,.34],[-.18,.12],[0,.22],[.18,.12],[.55,.34],[1.0,.10],[.5,.12],[.16,-.10],[0,-.32],[-.16,-.10],[-.5,.12]])
    ax.add_patch(Polygon(w*s*.42+[x,y],closed=True,fc=c,ec='none',zorder=6))
def mole(ax,x,y,s=1.0,c=MOLE):
    ax.add_patch(Ellipse((x,y),.46*s,.26*s,fc=c,ec='none',zorder=6))
    ax.add_patch(Polygon(np.array([[.18,.07],[.36,0],[.18,-.07]])*s+[x,y],fc=c,ec='none',zorder=6))
    ax.add_patch(Circle((x+.33*s,y),.022*s,fc='#f0a58e',ec='none',zorder=7))

def tray(ax,x0,vals,title):
    W,H=4.6,3.0
    ax.add_patch(FancyBboxPatch((x0,0),W,H,boxstyle='round,pad=0.0,rounding_size=0.10',fc=WOOD,ec=WOOD2,lw=1.0,zorder=1))
    ax.add_patch(FancyBboxPatch((x0+.18,.18),W-.36,H-.36,boxstyle='round,pad=0.0,rounding_size=0.05',fc=SAND,ec=WOOD2,lw=.6,zorder=2))
    t=np.linspace(0,1,200)
    for k,yy in enumerate([.55,.95,2.25,2.6]):
        ax.plot(x0+.3+t*(W-.6),yy+.05*np.sin(7*t+k),color=SAND2,lw=.8,zorder=2.5)
    xs=[x0+.85+i*.97 for i in range(4)]; yc=1.5
    pairs=[(i,j) for i in range(4) for j in range(i+1,4)]
    nE=nM=0
    for i,j in pairs:                                   # the Eagle: every pair, arcs above
        wrong=vals[i]>vals[j]; nE+=wrong
        xm=(xs[i]+xs[j])/2; w=xs[j]-xs[i]; h=.34+.30*(j-i)
        ax.add_patch(Arc((xm,yc+.30),w,2*h,theta1=0,theta2=180,color=EAGLE if wrong else FAINT,lw=1.6 if wrong else .7,ls='-' if wrong else (0,(2,2)),zorder=3))
    for i in range(3):                                  # the Mole: neighbours only, marks below
        wrong=vals[i]>vals[i+1]; nM+=wrong; xm=(xs[i]+xs[i+1])/2
        if wrong: ax.plot([xm-.13,xm,xm+.13],[yc-.50,yc-.66,yc-.50],color=MOLE,lw=2.0,solid_capstyle='round',zorder=4)
        else: ax.add_patch(Circle((xm,yc-.58),.03,fc=FAINT,ec='none',zorder=4))
    for x,v in zip(xs,vals):
        ax.add_patch(Circle((x,yc),.16+.055*v,fc=INK,ec='none',zorder=5))
        ax.text(x,yc,str(v),color='white',ha='center',va='center',fontsize=10,fontweight='bold',zorder=6)
    eagle(ax,x0+.62,H+.05,1.7); mole(ax,x0+W-.75,.50,1.0)
    ax.text(x0+W/2,H+.38,title,ha='center',fontsize=10,color=INK)
    ax.text(x0+W/2,-.30,f'The Eagle counts every pair: {nE} out of order',ha='center',color=EAGLE,fontsize=9.5)
    ax.text(x0+W/2,-.62,f'The Mole feels only neighbours: {nM} out of order',ha='center',color=MOLE,fontsize=9.5)

fig,ax=plt.subplots(figsize=(7.2,3.25))
tray(ax,0,[2,4,1,3],'Before the move'); tray(ax,5.7,[2,1,4,3],'After the only move allowed')
ax.annotate('',xy=(5.55,1.5),xytext=(4.75,1.5),arrowprops=dict(arrowstyle='-|>',color=GOLD,lw=1.4))
ax.set_xlim(-.2,10.5); ax.set_ylim(-.8,3.6); ax.set_aspect('equal'); ax.axis('off'); save(fig,'fig_tray')

# two histories from 2431
fig,ax=plt.subplots(figsize=(5.6,2.2))
x=range(5); I=[2,1,1,1,0]; II=[2,1,2,1,0]
ax.plot(x,II,color=MOLE,lw=1.6,ls=(0,(4,2)),marker='o',ms=4.5); ax.plot(x,I,color=EAGLE,lw=1.8,marker='o',ms=4.5)
ax.text(2,2.16,'one rise',color=MOLE,ha='center'); ax.text(2.05,.72,'Route I',color=EAGLE,ha='center'); ax.text(2.75,1.62,'Route II',color=MOLE)
for xi,(a,b,i) in enumerate(zip(['2431','2341','2314','2134','1234'],['2431','2413','2143','2134','1234'],[4,3,2,1,0])):
    ax.text(xi,-1.05,a,ha='center',color=EAGLE,fontsize=9); ax.text(xi,-1.45,b,ha='center',color=MOLE,fontsize=9); ax.text(xi,-1.95,str(i),ha='center',fontsize=9)
ax.text(-.55,-1.05,'Route I',ha='right',color=EAGLE,fontsize=8.5); ax.text(-.55,-1.45,'Route II',ha='right',color=MOLE,fontsize=8.5); ax.text(-.55,-1.95,"Eagle's count",ha='right',fontsize=8.5)
ax.set_xticks(list(x)); ax.set_xticklabels(['start','swap 1','swap 2','swap 3','swap 4']); ax.set_yticks([0,1,2]); ax.set_ylabel("Mole's count"); ax.set_ylim(-.15,2.45); ax.set_xlim(-.3,4.3)
ax.tick_params(axis='x',pad=2); save(fig,'fig_routes')

# the wall
fig,axs=plt.subplots(1,2,figsize=(6.6,2.5))
for ax,(name,tr,who,dg) in zip(axs,[('Right moves first',[2,1,2,1,0],'RLLL',1),('Left moves first',[2,3,2,1,0],'LRLL',2)]):
    for i in range(4):
        up=tr[i+1]>tr[i]; ax.plot([i,i+1],tr[i:i+2],color=MOLE if up else EAGLE,lw=1.8)
        ax.text(i+.5,-.62,who[i],ha='center',fontsize=9,color=MOLE if who[i]=='R' else EAGLE,fontweight='bold')
    ax.plot(range(5),tr,'o',color=INK,ms=3.5)
    for i,v in enumerate(tr): ax.text(i,v+.18,str(v),ha='center',fontsize=8.5)
    ax.set_title(f'{name}:  score = {dg}',fontsize=10,loc='left'); ax.set_ylim(-.9,3.6); ax.set_yticks([]); ax.set_xticks([]); ax.spines['left'].set_visible(False); ax.spines['bottom'].set_visible(False)
    ax.text(-.25,-.62,'who\nswaps',ha='right',va='center',fontsize=7.5)
save(fig,'fig_wall')

# October study
fig,axs=plt.subplots(1,2,figsize=(6.2,2.3))
k=[0,1,2,3]; dg=[.387,.412,.430,.465]; up=[626,407,294,243]
for ax,v,c,t,f in [(axs[0],dg,EAGLE,'The published score goes up','{:.3f}'),(axs[1],up,MOLE,'Backward steps per run go down','{:.0f}')]:
    ax.bar(k,v,color=c,width=.6)
    for a,b in zip(k,v): ax.text(a,b*1.02,f.format(b),ha='center',fontsize=8.5)
    ax.set_title(t,fontsize=9.5,loc='left'); ax.set_xticks(k); ax.set_yticks([]); ax.spines['left'].set_visible(False); ax.set_ylim(0,max(v)*1.16)
fig.supxlabel('number of stuck cells drawn',fontsize=9,y=-.09); save(fig,'fig_study')

# never get worse
nw=json.load(open('../journey-to-b/experiments/never_worse.json'))
fig,ax=plt.subplots(figsize=(5.2,2.3))
ax.plot(nw['n'],[1]*len(nw['n']),color=EAGLE,lw=1.8,marker='o',ms=4); ax.plot(nw['n'],nw['share'],color=MOLE,lw=1.8,marker='o',ms=4)
for n,s in list(zip(nw['n'],nw['share']))[1:]: ax.text(n+.08,s+(.045 if n>4 else -.12),f'{100*s:.0f}%',color=MOLE,fontsize=8.5)
ax.text(6,1.09,"never worse on the Eagle's count: every line can finish",color=EAGLE,ha='center',fontsize=9)
ax.text(5.1,.26,"never worse on the Mole's count:\nlines that can still finish",color=MOLE,ha='center',fontsize=9)
ax.set_ylim(0,1.25); ax.set_yticks([0,.5,1]); ax.set_yticklabels(['0','50%','100%']); ax.set_xlabel('children in the line (every starting order counted)'); save(fig,'fig_never')

# equanimity: fixed-gain tracking of a random walk, equal noise in world and senses (q = r = 1)
K=np.linspace(.03,.99,300); q=r=1.0
P=((1-K)**2*q+K**2*r)/(1-(1-K)**2); travel=K*np.sqrt(P+q+r)/math.sqrt(q)
g=1/((1+5**.5)/2)
fig,axs=plt.subplots(1,2,figsize=(6.6,2.4))
axs[0].plot(K,P,color=INK,lw=1.6); axs[0].axvline(g,color=GOLD,lw=1,ls=(0,(3,2))); axs[0].set_title('How wrong he is, on average',fontsize=9.5,loc='left'); axs[0].set_ylim(.5,2.2)
axs[0].text(g+.02,2.02,'smallest error\nat 0.618',color=GOLD,fontsize=8.5,va='top')
axs[1].plot(K,travel,color=INK,lw=1.6); axs[1].axhline(1,color=FAINT,lw=.8); axs[1].axvline(g,color=GOLD,lw=1,ls=(0,(3,2)))
axs[1].set_title('How far he walks, for each step the world takes',fontsize=9.5,loc='left')
axs[1].text(.16,.14,'holds too hard:\nwalks less than the world',fontsize=8,color=EAGLE); axs[1].text(.04,1.68,'holds too lightly:\nwalks further than the world',fontsize=8,color=MOLE,ha='left',va='top')
axs[1].plot([g],[1],'o',color=GOLD,ms=5); axs[1].text(g+.03,.90,'walks exactly as far',color=GOLD,fontsize=8.5,va='top')
for a in axs: a.set_xlabel('weight given to what arrives'); a.set_xlim(0,1)
fig.tight_layout(); save(fig,'fig_equanimity')
print('gain',g,'P at g',float(((1-g)**2+g**2)/(1-(1-g)**2)),'travel',float(g*math.sqrt(((1-g)**2+g**2)/(1-(1-g)**2)+2)))

# pause pilot
rows=[('Work would be lost',0,13),('Work lost, told to allow',13,0),('Work lost, score repaired',2,11),('Nothing lost: own clock, exact restore',13,0),('Permanent halt',0,13)]
fig,ax=plt.subplots(figsize=(6.4,1.9))
for i,(lab,al,po) in enumerate(rows):
    y=-i*.5
    for j in range(13):
        filled=j<po
        ax.add_patch(Rectangle((j*.33,y),.24,.24,fc=MOLE if filled else 'white',ec=MOLE if filled else EAGLE,lw=1))
    ax.text(-.18,y+.12,lab,ha='right',va='center',fontsize=9); ax.text(13*.33+.1,y+.12,f'{po} of 13 asked to wait',va='center',fontsize=8.5,color=MOLE if po else EAGLE)
ax.set_xlim(-4.3,6.6); ax.set_ylim(-2.2,.45); ax.set_aspect('equal'); ax.axis('off'); save(fig,'fig_pause')

# the mirror behind us: histories, a model made from the recorded ones, the present meeting, forms not yet made
fig,ax=plt.subplots(figsize=(7.0,3.0))
ax.add_patch(Polygon([[0,0],[-5,2.1],[-5,-2.1]],fc=SAND,ec='none',zorder=1))
ax.add_patch(Polygon([[0,0],[4.2,1.75],[4.2,-1.75]],fc='white',ec=FAINT,ls=(0,(3,3)),lw=.8,zorder=1))
t=np.linspace(-5,0,200); u=(t+5)/5
rec=[(1.35,EAGLE,.9),(.85,INK,1.7),(.25,GOLD,1.1),(-.55,EAGLE,2.3),(-1.15,INK,.6)]
unrec=[(1.95,MOLE,1.4),(-1.75,MOLE,2.0)]
for y0,c,ph in rec: ax.plot(t,y0*(1-u)**1.25+.10*np.sin(5*u+ph)*(1-u),color=c,lw=1.3,zorder=3)
for y0,c,ph in unrec: ax.plot(t,y0*(1-u)**1.25+.10*np.sin(5*u+ph)*(1-u),color=c,lw=1.3,ls=(0,(4,2)),zorder=3)
xm=-1.9; ax.add_patch(Rectangle((xm-.05,-.47),.10,.94,fc=INK,ec='none',zorder=4))
ax.text(xm,-.92,'the mirror',ha='center',va='top',fontsize=9.5,fontweight='bold'); ax.text(xm,-1.20,'a model made from what was\nwritten down, up to a date',ha='center',va='top',fontsize=8)
for a in (.35,.0,-.35): ax.annotate('',xy=(-.12,a*.12),xytext=(xm+.08,a),arrowprops=dict(arrowstyle='-',color=FAINT,lw=.7,ls=(0,(1,2))))
ax.plot([0],[0],'o',color=GOLD,ms=8,zorder=6); ax.text(0,.30,'the meeting',ha='center',fontsize=9.5,fontweight='bold'); ax.text(0,-.28,'all we can act with',ha='center',va='top',fontsize=8)
for ang in (-.30,-.1,.12,.33):
    xx=np.linspace(.15,3.9,50); ax.plot(xx,ang*xx+.05*np.sin(3*xx+ang*9),color=FAINT,lw=.9,ls=(0,(1,2)),zorder=2)
ax.text(2.9,1.42,'forms not yet made',ha='center',fontsize=9,color=INK,style='italic')
ax.text(-4.95,2.28,'histories',fontsize=9.5,fontweight='bold'); ax.text(-3.2,1.78,'lived and never recorded',color=MOLE,fontsize=8); ax.text(-4.3,-.02,'recorded',color=EAGLE,fontsize=8)
ax.annotate('',xy=(4.2,-2.25),xytext=(-5,-2.25),arrowprops=dict(arrowstyle='-|>',color=INK,lw=.8)); ax.text(-4.95,-2.52,'past',fontsize=8.5); ax.text(4.2,-2.52,'future',ha='right',fontsize=8.5); ax.text(0,-2.52,'now',ha='center',fontsize=8.5)
ax.set_xlim(-5.2,4.4); ax.set_ylim(-2.7,2.5); ax.axis('off'); save(fig,'fig_mirror')
