"""The sandtray in four stages (drawn in 3D by hand-projected polygons) and the A-to-B / Surplus diagram.
Run: python3 figures3d.py"""
import numpy as np
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon, Ellipse, Circle, PathPatch, FancyArrowPatch
from matplotlib.path import Path as MPath
from matplotlib.colors import to_rgb
INK,SAND,SAND2,SAND3='#1b2230','#f3e8cf','#e4d3ad','#d9c69b'
W1,W2,W3,W4='#d9b27c','#c39a61','#a87f48','#8a6535'      # pine: top, front, side, inner shade
EAGLE,MOLE,GOLD,FAINT='#1f6f6b','#c2573a','#c9982f','#b3ab98'
plt.rcParams.update({'font.family':'serif','font.serif':['TeX Gyre Pagella','Palatino','P052','STIXGeneral'],'mathtext.fontset':'stix','font.size':9,'text.color':INK,'pdf.fonttype':42})
A_,B_=0.36,0.46                                           # cabinet projection: depth recedes up and to the right
def P(x,y,z,o=(0,0)): return (o[0]+x+A_*y, o[1]+z+B_*y)
def mix(c,d,t): c,d=np.array(to_rgb(c)),np.array(to_rgb(d)); return tuple(c+(d-c)*t)
def poly(ax,pts,fc,ec='none',lw=0,z=1,alpha=1): ax.add_patch(Polygon(pts,closed=True,fc=fc,ec=ec,lw=lw,zorder=z,alpha=alpha,joinstyle='round'))

TW,TD,TH,TT,SL=5.2,3.5,0.62,0.16,0.40                     # tray width, depth, height, wall thickness, sand level
def tray_back(ax,o):
    p=lambda x,y,z: P(x,y,z,o)
    poly(ax,[p(TT,TD-TT,SL),p(TW-TT,TD-TT,SL),p(TW-TT,TD-TT,TH),p(TT,TD-TT,TH)],mix(W4,W2,.35),z=2)          # inner back
    poly(ax,[p(TT,TT,SL),p(TT,TD-TT,SL),p(TT,TD-TT,TH),p(TT,TT,TH)],W4,z=2)                                   # inner left
    poly(ax,[p(TT,TT,SL),p(TW-TT,TT,SL),p(TW-TT,TD-TT,SL),p(TT,TD-TT,SL)],SAND,z=2)                           # sand
    poly(ax,[p(TT,TT,SL),p(TT+.9,TT,SL),p(TT+.5,TD-TT,SL),p(TT,TD-TT,SL)],SAND2,z=2.1,alpha=.45)              # shade by the left wall
    t=np.linspace(0,1,120)                                                                                  # raked ripples
    for k,(y0,amp) in enumerate([(.50,.05),(.80,.07),(2.85,.06),(3.12,.04)]):
        xs=TT+.25+t*(TW-2*TT-.5); ys=y0+amp*np.sin(5.5*t+1.3*k)
        ax.plot(*zip(*[p(x,y,SL) for x,y in zip(xs,ys)]),color=SAND3,lw=.7,zorder=2.2,solid_capstyle='round')
    # top rims of back and left walls
    poly(ax,[p(0,TD-TT,TH),p(TW,TD-TT,TH),p(TW,TD,TH),p(0,TD,TH)],W1,ec=W3,lw=.4,z=2.5)
    poly(ax,[p(0,0,TH),p(TT,0,TH),p(TT,TD,TH),p(0,TD,TH)],W1,ec=W3,lw=.4,z=2.5)
def tray_front(ax,o):
    p=lambda x,y,z: P(x,y,z,o)
    poly(ax,[p(TW-TT,TT,SL),p(TW-TT,TD-TT,SL),p(TW-TT,TD-TT,TH),p(TW-TT,TT,TH)],mix(W4,W2,.6),z=2.3)           # inner right (thin sliver)
    poly(ax,[p(TW-TT,0,TH),p(TW,0,TH),p(TW,TD,TH),p(TW-TT,TD,TH)],W1,ec=W3,lw=.4,z=8)                         # right rim
    poly(ax,[p(TW,0,0),p(TW,TD,0),p(TW,TD,TH),p(TW,0,TH)],W3,ec=W4,lw=.4,z=8)                                 # outer right
    poly(ax,[p(0,0,TH),p(TW,0,TH),p(TW,TT,TH),p(0,TT,TH)],W1,ec=W3,lw=.4,z=8)                                 # front rim
    poly(ax,[p(0,0,0),p(TW,0,0),p(TW,0,TH),p(0,0,TH)],W2,ec=W4,lw=.4,z=8)                                     # outer front
    for zz in (.14,.30,.47):                                                                                # wood grain
        t=np.linspace(0,1,60); ax.plot(*zip(*[p(.1+s*(TW-.2),0,zz+.015*np.sin(9*s+zz*20)) for s in t]),color=W3,lw=.45,alpha=.7,zorder=8.1)
    ax.add_patch(Ellipse(p(1.25,0,.33),.16,.09,fc=W3,ec=W4,lw=.3,zorder=8.2))                                 # a knot, as in the photograph

def peg(ax,o,x,y,v,ring=False):
    """a turned wooden figure: body cylinder and round head; height grows with v (1..4)"""
    r=.27; h=.55+.30*v; ry=r*B_*.9; bx,by=P(x,y,SL,o); tx,ty=P(x,y,SL+h,o)
    ax.add_patch(Ellipse((bx+.22,by+.02),2.3*r,2.2*ry,fc='#7a6a45',ec='none',alpha=.28,zorder=3))             # shadow on the sand
    if ring: ax.add_patch(Ellipse((bx,by),2*r+.22,2*ry+.12,fc='none',ec=GOLD,lw=1.6,zorder=3.1))
    body=INK; lite=mix(INK,'#ffffff',.22); dark=mix(INK,'#000000',.25)
    for (x0,x1,c) in [(-r,-.45*r,lite),(-.45*r,.5*r,body),(.5*r,r,dark)]:
        poly(ax,[(bx+x0,by),(bx+x1,by),(tx+x1,ty),(tx+x0,ty)],c,z=5)
    ax.add_patch(Ellipse((bx,by),2*r,2*ry,fc=body,ec='none',zorder=4.9))
    ax.add_patch(Ellipse((tx,ty),2*r,2*ry,fc=mix(INK,'#ffffff',.30),ec='none',zorder=5.1))
    hr=.23; hx,hy=tx,ty+hr*.85
    ax.add_patch(Circle((hx,hy),hr,fc=mix(INK,'#ffffff',.10),ec='none',zorder=5.2))
    ax.add_patch(Circle((hx-.07,hy+.07),hr*.38,fc=mix(INK,'#ffffff',.38),ec='none',zorder=5.3))
    ax.text(bx,by+(ty-by)*.48,str(v),color='white',ha='center',va='center',fontsize=11,fontweight='bold',zorder=5.4)
    return (hx,hy+hr)

def eagle(ax,c,s=1.0):
    x,y=c
    wing=np.array([[0,.10],[.28,.34],[.62,.46],[1.02,.40],[.78,.30],[.92,.20],[.66,.16],[.74,.06],[.46,.06],[.20,-.06],[0,-.12]])
    for sg in (1,-1):
        poly(ax,[(x+sg*a*s,y+b*s) for a,b in wing],EAGLE,z=9.5)
        poly(ax,[(x+sg*a*s,y+b*s) for a,b in [[.30,.30],[.62,.40],[.92,.36],[.70,.27],[.44,.20]]],mix(EAGLE,'#ffffff',.22),z=9.6)
    ax.add_patch(Ellipse((x,y-.02*s),.30*s,.46*s,fc=mix(EAGLE,'#000000',.15),ec='none',zorder=9.7))
    ax.add_patch(Circle((x,y+.22*s),.115*s,fc='#f7f3e8',ec='none',zorder=9.8))
    poly(ax,[(x-.05*s,y+.17*s),(x+.05*s,y+.17*s),(x,y+.05*s)],GOLD,z=9.9)
    poly(ax,[(x-.10*s,y-.24*s),(x+.10*s,y-.24*s),(x+.06*s,y-.40*s),(x-.06*s,y-.40*s)],mix(EAGLE,'#000000',.25),z=9.4)
    for dx in (-.05,.05): ax.add_patch(Circle((x+dx*s,y+.24*s),.016*s,fc=INK,ec='none',zorder=10))
def mole(ax,c,s=1.0):
    x,y=c
    ax.add_patch(Ellipse((x-.05*s,y-.03*s),.95*s,.34*s,fc=SAND3,ec='none',zorder=6))                           # molehill
    ax.add_patch(Ellipse((x-.05*s,y+.02*s),.80*s,.26*s,fc=SAND2,ec='none',zorder=6.1))
    ax.add_patch(Ellipse((x,y+.10*s),.56*s,.34*s,fc=MOLE,ec='none',zorder=6.3))
    poly(ax,[(x+.18*s,y+.20*s),(x+.42*s,y+.10*s),(x+.18*s,y+.01*s)],MOLE,z=6.3)
    ax.add_patch(Circle((x+.40*s,y+.10*s),.035*s,fc='#f0a58e',ec='none',zorder=6.4))
    ax.add_patch(Ellipse((x+.12*s,y-.03*s),.16*s,.07*s,fc='#f0a58e',ec='none',zorder=6.4)); ax.add_patch(Ellipse((x-.14*s,y-.03*s),.16*s,.07*s,fc='#f0a58e',ec='none',zorder=6.4))
    ax.add_patch(Ellipse((x-.06*s,y+.17*s),.22*s,.10*s,fc=mix(MOLE,'#ffffff',.25),ec='none',zorder=6.4))

def stage(ax,o,vals,num,title,ring=()):
    tray_back(ax,o)
    xs=[1.02+i*1.02 for i in range(4)]; yrow=2.15
    tops=[peg(ax,o,x,yrow,v,ring=(i in ring)) for i,(x,v) in enumerate(zip(xs,vals))]
    nE=nM=0
    for i in range(4):
        for j in range(i+1,4):
            wrong=vals[i]>vals[j]; nE+=wrong
            (x0,y0),(x1,y1)=tops[i],tops[j]; lift=.50+.42*(j-i)
            path=MPath([(x0,y0+.04),(x0+.02,max(y0,y1)+lift),(x1-.02,max(y0,y1)+lift),(x1,y1+.04)],[1,4,4,4])
            ax.add_patch(PathPatch(path,fc='none',ec=EAGLE if wrong else FAINT,lw=1.9 if wrong else .7,ls='-' if wrong else (0,(1.5,2.5)),zorder=7 if wrong else 6.8,capstyle='round'))
    for i in range(3):
        wrong=vals[i]>vals[i+1]; nM+=wrong; cx,cy=P((xs[i]+xs[i+1])/2,1.30,SL,o)
        if wrong: ax.plot([cx-.17,cx,cx+.17],[cy+.10,cy-.07,cy+.10],color=MOLE,lw=2.6,solid_capstyle='round',solid_joinstyle='round',zorder=6.5)
        else: ax.add_patch(Ellipse((cx,cy),.09,.05,fc=FAINT,ec='none',zorder=6.5))
    mole(ax,P(TW-1.25,.62,SL,o),1.25)
    tray_front(ax,o)
    eagle(ax,P(TW-.42,TD-TT/2,TH+.42,o),1.0)
    cx=o[0]+(TW+A_*TD)/2
    ax.add_patch(Circle((o[0]+.25,o[1]-.45),.25,fc=GOLD,ec='none',zorder=11)); ax.text(o[0]+.25,o[1]-.46,str(num),color='white',ha='center',va='center',fontsize=10,fontweight='bold',zorder=12)
    ax.text(o[0]+.65,o[1]-.46,title,ha='left',va='center',fontsize=10)
    ax.text(o[0]+.65,o[1]-1.02,f'Eagle  {nE}',color=EAGLE,ha='left',va='center',fontsize=11.5,fontweight='bold')
    ax.text(o[0]+2.45,o[1]-1.02,f'Mole  {nM}',color=MOLE,ha='left',va='center',fontsize=11.5,fontweight='bold')
    return nE,nM

fig,ax=plt.subplots(figsize=(7.3,7.2))
GX,GY=7.75,6.9
states=[((2,4,1,3),'Start. Only one move is allowed.',()),((2,1,4,3),'The tallest and shortest change places.',(1,2)),
        ((2,1,3,4),'Then 4 and 3.',(2,3)),((1,2,3,4),'Then 2 and 1. The line is in order.',(0,1))]
for k,(v,t,ring) in enumerate(states):
    stage(ax,((k%2)*GX,-(k//2)*GY),v,k+1,t,ring)
ar=dict(arrowstyle='-|>',color=GOLD,lw=1.6,mutation_scale=13)
ax.add_patch(FancyArrowPatch((6.75,1.4),(7.55,1.4),**ar)); ax.add_patch(FancyArrowPatch((6.75,1.4-GY),(7.55,1.4-GY),**ar))
ax.add_patch(FancyArrowPatch((GX+2.6,-1.45),(3.9,-1.75),connectionstyle='arc3,rad=-.10',**ar))
ax.set_xlim(-.3,2*GX-.2); ax.set_ylim(-GY-1.4,5.0); ax.set_aspect('equal'); ax.axis('off')
fig.savefig('figs/fig_tray3d.pdf',bbox_inches='tight'); fig.savefig('figs/fig_tray3d.png',dpi=170,bbox_inches='tight'); plt.close(fig)

# ---------- A to B: travel, direct distance and Surplus as a thread along each ruler ----------
# Each ruler is drawn with its count falling from left to right, so that A is on the left and B (count 0) on the right.
# Small numbered beads on a thread show where the count stands after move 1, 2 and 3.
fig,ax=plt.subplots(figsize=(7.0,3.5))
X=lambda v:3-v
def ruler(y,vmax,label,sub,col):
    ax.plot([X(vmax)-.25,3.25],[y,y],color=INK,lw=1.0,zorder=1)
    for v in range(vmax+1): ax.plot([X(v),X(v)],[y-.07,y+.07],color=INK,lw=1.0); ax.text(X(v),y-.28,str(v),ha='center',fontsize=9)
    ax.text(-.55,y+.07,label,color=col,fontsize=10.5,fontweight='bold',va='center',ha='right')
    ax.text(-.55,y-.2,sub,color=INK,fontsize=8,va='center',ha='right')
def end(x,y,t,dx,dy):
    ax.plot([x],[y],'o',color=INK,ms=7,zorder=5); ax.text(x+dx,y+dy,t,ha='center',va='center',fontsize=9.5,fontweight='bold')
def bead(x,y,k,col):
    ax.plot([x],[y],'o',color='white',mec=col,mew=1.3,ms=11,zorder=6); ax.text(x,y-.005,str(k),ha='center',va='center',fontsize=7.5,color=col,fontweight='bold',zorder=7)
# the Mole: starts at 1, out to 2 (away from B), back to 1, on to 0
yM=2.25; ruler(yM,2,"the Mole's count","neighbours out of order",MOLE); lo,hi=yM+.42,yM+.74
th=np.linspace(np.pi/2,3*np.pi/2,40)
ax.plot([X(1),X(2)],[lo,lo],color=GOLD,lw=2.6,solid_capstyle='round',zorder=3)
ax.plot(X(2)+.16*np.cos(th),(lo+hi)/2+.16*np.sin(th),color=GOLD,lw=2.6,zorder=3)
ax.plot([X(2),X(1)],[hi,hi],color=GOLD,lw=2.6,solid_capstyle='round',zorder=3)
ax.plot([X(1),X(0)-.22],[hi,hi],color=MOLE,lw=2.6,solid_capstyle='round',zorder=3)
ax.add_patch(FancyArrowPatch((X(0)-.34,hi),(X(0)-.06,hi),arrowstyle='-|>',color=MOLE,lw=0,mutation_scale=14,zorder=4))
end(X(1),lo,'A  (starts at 1)',.0,-.2); end(X(0),hi,'B',.2,0)
bead(X(2)-.16,(lo+hi)/2,1,GOLD); bead(X(1),hi,2,GOLD)
ax.text(X(2)-.42,(lo+hi)/2,'Surplus = 2\none step out,\none step back',color=GOLD,fontsize=9,va='center',ha='right')
ax.text((X(1)+X(0))/2,hi+.15,'direct distance = 1',color=MOLE,fontsize=9,ha='center')
ax.text(3.6,yM+.2,'travelled 3\n= direct 1 + Surplus 2',color=INK,fontsize=9,va='center',ha='left')
# the Eagle: 3, 2, 1, 0
yE=.62; ruler(yE,3,"the Eagle's count","all pairs out of order",EAGLE); y=yE+.42
ax.plot([X(3),X(0)-.22],[y,y],color=EAGLE,lw=2.6,solid_capstyle='round',zorder=3)
ax.add_patch(FancyArrowPatch((X(0)-.34,y),(X(0)-.06,y),arrowstyle='-|>',color=EAGLE,lw=0,mutation_scale=14,zorder=4))
end(X(3),y,'A  (starts at 3)',.0,.22); end(X(0),y,'B',.2,0)
bead(X(2),y,1,EAGLE); bead(X(1),y,2,EAGLE)
ax.text(2.0,y+.17,'direct distance = 3',color=EAGLE,fontsize=9,ha='center')
ax.text(3.6,yE+.2,'travelled 3\n= direct 3 + Surplus 0',color=INK,fontsize=9,va='center',ha='left')
ax.text(1.5,-.02,'Same four children, same three moves.  1  2  = where the count stands after the first and second move;  the third move reaches B.',fontsize=7.8,ha='center',va='center',color=INK)
ax.set_xlim(-2.5,5.5); ax.set_ylim(-.2,3.35); ax.axis('off')
fig.savefig('figs/fig_surplus.pdf',bbox_inches='tight'); fig.savefig('figs/fig_surplus.png',dpi=170,bbox_inches='tight'); plt.close(fig)

# ---------- the four stages as frames from the sandtray simulation (eagle-mole/index.html?film=1) ----------
# The frames are screenshots; pass their folder as FRAMES=... to rebuild this figure.
import os
from PIL import Image
FR=os.environ.get('FRAMES')
if FR:
    caps=[('Start. Only one move is open.',3,1),('The tallest and shortest change places.',2,2),('Then 4 and 3.',1,1),('Then 2 and 1. The Eagle lands.',0,0)]
    fig,axs=plt.subplots(2,2,figsize=(7.3,5.9)); fig.patch.set_facecolor('white')
    for k,ax in enumerate(axs.flat):
        im=Image.open(f'{FR}/f{k+1}.png').convert('RGB'); W,H=im.size; im=im.crop((0,int(H*.07),W,int(H*.90)))
        ax.imshow(im); ax.axis('off')
        for sp in ax.spines.values(): sp.set_visible(False)
        t,nE,nM=caps[k]
        ax.text(.035,-.06,str(k+1),transform=ax.transAxes,ha='center',va='center',color='white',fontsize=10,fontweight='bold',bbox=dict(boxstyle='circle,pad=.25',fc=GOLD,ec='none'))
        ax.text(.09,-.06,t,transform=ax.transAxes,ha='left',va='center',fontsize=9.5)
        ax.text(.09,-.17,f'Eagle  {nE}',transform=ax.transAxes,color=EAGLE,fontsize=11,fontweight='bold',ha='left',va='center')
        ax.text(.34,-.17,f'Mole  {nM}',transform=ax.transAxes,color=MOLE,fontsize=11,fontweight='bold',ha='left',va='center')
    fig.subplots_adjust(left=.01,right=.99,top=.995,bottom=.07,wspace=.03,hspace=.24)
    fig.savefig('figs/fig_trayfilm.pdf',dpi=220); fig.savefig('figs/fig_trayfilm.png',dpi=150); plt.close(fig)
