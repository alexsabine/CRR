/* ---------- shaders. Written once in GLSL ES 3.00 and rewritten for WebGL 1 at load. ---------- */
var GLSL = {};
GLSL.common = `
precision highp float;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n=h21(p); return vec2(n,h21(p+n*37.1+17.1)); }
float h11(float x){ return fract(sin(x*127.1+1.7)*43758.5453); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
`;
/* The noise sheet: computed once, tileable. R flecks, G slow cloud, B fine flecks, A fine cloud. */
GLSL.bake = `
in vec2 v; out vec4 o;
float vn(vec2 x,float per){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 float a=h21(mod(i,per)),b=h21(mod(i+vec2(1,0),per)),c=h21(mod(i+vec2(0,1),per)),d=h21(mod(i+vec2(1,1),per));
 return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float fbm(vec2 u,float per,float seed){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*vn(u*per+seed,per); per*=2.; a*=.5; seed+=7.3;} return s; }
float flecks(vec2 u,float per,float seed){ vec2 x=u*per; vec2 i=floor(x),f=fract(x); float s=0.;
 for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){ vec2 g=vec2(float(a),float(b)); vec2 id=mod(i+g,per)+seed; vec2 r=h22(id);
  float rad=.32+.38*h21(id+3.7); float d=length(g+.15+.7*r-f)/rad; float br=.25+.75*h21(id+9.1); br*=br;
  s=max(s,br*pow(max(0.,1.-d*d),1.5)); }
 return s; }
void main(){ vec2 u=v;
 vec2 uw=u+0.012*vec2(fbm(u,8.,11.),fbm(u,8.,23.));
 o=vec4(flecks(uw,64.,0.), fbm(u,4.,1.), flecks(uw,128.,50.), fbm(u,16.,41.));
}`;

GLSL.scene = `
in vec2 v; out vec4 o;
uniform sampler2D uN,uLut;
uniform vec2 uCen; uniform float uScale,uAsp,uRoll,uPx;
uniform float uT;            // solar minutes
uniform vec4 uProc;          // negative 0..1, fibril sharpness 0..1, colour row 0..2, sky level
uniform vec4 uFl;            // kernel glow, loop glow, flash, hot-loop glow
uniform vec4 uLoop[NL];      // foot angle, span, height, brightness
uniform vec4 uBlob[NB];      // loop index, place along loop 0..1, brightness, length
uniform vec4 uX;             // lens centre (picture units), lens radius, whole-picture amount
uniform float uXm;           // layer: 1 magnetism 2 motion 3 heat 4 x-rays 5 depth
#define TEX(u) texture(uN,u)
const vec2 SUNC=vec2(-0.9687,0.8942); const float SUNR=1.3263; const float TILT=-0.29; const float S=2.857;
const float KERN=0.171;     // angle of the bright kernel along the limb
vec2 sdSeg(vec2 p,vec2 a,vec2 b){ vec2 pa=p-a,ba=b-a; float t=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return vec2(length(pa-ba*t),t); }

/* Magnetic potential on the surface: a slow random part and a few strong poles. */
float psi(vec2 u){
  float n=(TEX(u*.13+vec2(.11,.37)).g-.5)*1.5;
#if TIER>0
  n+=(TEX(u*.41+.5).g-.5)*.5;
#endif
  vec2 d;
  d=u-vec2(2.95,-1.42); n+=.95*.11/sqrt(dot(d,d)+.0121);
  d=u-vec2(3.34,-1.78); n-=1.0*.13/sqrt(dot(d,d)+.0169);
  d=u-vec2(2.55,-1.86); n+=.6*.09/sqrt(dot(d,d)+.0081);
  d=u-vec2(2.44,-.16);  n+=.5*.05/sqrt(dot(d,d)+.0025);
  d=u-vec2(3.62,-1.25); n-=.45*.07/sqrt(dot(d,d)+.0049);
  return n; }

/* The filament: a long cool cloud lying along the line where the field changes sign. Returns distance, place along, tangent. */
vec4 filament(vec2 u){
  vec2 P[9]; P[0]=vec2(2.575,.380);P[1]=vec2(2.765,.308);P[2]=vec2(2.879,.197);P[3]=vec2(2.975,.096);P[4]=vec2(3.081,-.038);P[5]=vec2(3.284,-.120);P[6]=vec2(3.557,-.171);P[7]=vec2(3.910,-.198);P[8]=vec2(4.488,-.216);
  float best=1e9,bs=0.; vec2 tg=vec2(1,0);
  for(int i=0;i<8;i++){ vec2 r=sdSeg(u,P[i],P[i+1]); if(r.x<best){ best=r.x; bs=(float(i)+r.y)/8.; tg=normalize(P[i+1]-P[i]); } }
  return vec4(best,bs,tg); }

/* The prominence: the same cloud, where it stands beyond the edge. Picture units. Returns thickness and downward speed. */
vec2 prom(vec2 p,float t){
  vec2 P[9];
  P[0]=vec2(.328,.588);P[1]=vec2(.352,.586);P[2]=vec2(.384,.572);P[3]=vec2(.410,.538);P[4]=vec2(.428,.497);P[5]=vec2(.444,.445);P[6]=vec2(.441,.375);P[7]=vec2(.437,.312);P[8]=vec2(.421,.272);
  float best=1e9,bs=0.,side=1.; vec2 dir=vec2(0,-1);
  for(int i=0;i<8;i++){ vec2 r=sdSeg(p,P[i],P[i+1]); if(r.x<best){ best=r.x; bs=(float(i)+r.y)/8.; dir=normalize(P[i+1]-P[i]); vec2 w=p-P[i]; side=sign(dir.x*w.y-dir.y*w.x);} }
  if(best>.12) return vec2(0.);
  float n=best*side;
  float drift=t*.0016;                                   // plasma drains down the threads
  vec2 c=vec2(n*6.,bs*1.9);
  vec2 wv=vec2(TEX(c*.45+vec2(.3,.1+drift*.25)).g,TEX(c*.45+vec2(.7,.5+drift*.25)).g)-.5;
  vec2 w2=vec2(TEX(p*3.1+vec2(.1,drift*.5)).a,TEX(p*3.1+vec2(.6,.3+drift*.5)).a)-.5;
  // width along the spine: a foot on the edge, a broad knotted body, a thin faint column on top
  float wdt=.009+.019*smoothstep(.0,.16,bs)*(1.-.78*smoothstep(.52,.78,bs));
  float sway=n+wv.x*.05*smoothstep(.1,.5,bs)+w2.x*.012;
  float env=exp(-pow(abs(sway)/wdt,1.6))*smoothstep(-.01,.015,bs)*(1.-smoothstep(.9,1.,bs));
  float body=mix(mix(.7,1.7,smoothstep(.03,.13,bs)),.6,smoothstep(.26,.42,bs)); body=mix(body,.17,smoothstep(.5,.68,bs));
  vec2 q2=p*vec2(1.,.62)+w2*.02+wv*.012;                 // threads hang nearly straight down
  float a=TEX(q2*9.+vec2(0.,-drift*2.)).a;
  float b=TEX(q2*4.3+vec2(.37,-drift*1.3)).g;
  float c2=TEX(q2*17.+vec2(.11,-drift*3.)).a;
  float st=TEX(vec2(q2.x*21.,q2.y*10.-drift*5.)+wv*.12).a; st=1.-abs(2.*st-1.);
  float st2=TEX(vec2(q2.x*43.,q2.y*19.-drift*8.)+.21+wv*.2).a; st2=1.-abs(2.*st2-1.);
  float clump=smoothstep(.42,.66,a*.45+b*.65);
  float brk=smoothstep(.40,.60,c2);                    // threads are short and broken
  float strands=(pow(st,7.)*1.0+pow(st2,8.)*.6)*brk;
  float kn=TEX(q2*13.+vec2(.5,-drift*4.)).r; float kn3=TEX(q2*27.+vec2(.2,-drift*6.)).b;
  float low=smoothstep(.0,.14,bs)*(1.-smoothstep(.40,.58,bs));
  float knots=(smoothstep(.2,.75,kn)*1.5+smoothstep(.3,.8,kn3)*.9)*smoothstep(.46,.66,b*.6+a*.5)*low;
  float d=env*body*(.10+clump*(.50+.8*c2*a*2.+strands*.5)+knots*2.2+strands*.05)*1.25;
  // a thin veil beside the upper column
  float veil=exp(-pow(length((p-vec2(.452,.41))/vec2(.022,.085)),2.))*.10*smoothstep(.4,.62,b)*(.5+strands);
  return vec2(d+veil,(.35+.65*st)*sign(st2-.42)); }

/* One loop of field above the kernel, in limb coordinates (angle along the edge, height above it). */
float loopH(vec4 L,float s){ return L.z*pow(sin(3.14159*pow(clamp(s,0.,1.),.62)),.8); }

vec3 heat(float x){ // dark violet, magenta, orange, pale yellow
  x=clamp(x,0.,1.); return clamp(vec3(1.6*x+.05, 1.9*x-.75, .45*sin(3.14159*min(x*1.6,1.))+max(0.,3.*x-2.3)),0.,1.); }

void main(){
  vec2 sc=rot(uRoll)*((v-.5)*vec2(uAsp,-1.)*uScale); vec2 p=uCen+sc;
  vec2 q=(p-SUNC)/SUNR; q.y=-q.y; q=rot(-TILT)*q;
  float r=length(q), h=r-1., th=atan(q.y,q.x); float px=uPx/SUNR;
  float neg=uProc.x, sharp=uProc.y;
  float lensD=length(p-uX.xy); float xw=max(uX.w, uX.z>0.? 1.-smoothstep(uX.z-uPx*1.5,uX.z,lensD):0.);
  float I=0.; vec3 xc=vec3(0.); float vel=0., temp=0., xr=0., depth=0., pol=0., lic=0.;
  float disk=1.-smoothstep(-px,px,h);

  // ================= the disk =================
  if(h<px){
    float rr=min(r,.9995); float mu=sqrt(1.-rr*rr); float lon=atan(q.x,mu),lat=asin(clamp(q.y,-1.,1.));
    vec2 uv=vec2(lon,lat)*S;
    float ps=psi(uv); vec2 e=vec2(.012,0.);
    vec2 g=vec2(psi(uv+e.xy)-ps,psi(uv+e.yx)-ps)/e.x;
    vec4 F=filament(uv);
    float chan=exp(-F.x*F.x/.02);                       // the filament channel: fibrils run along it
    float sw=TEX(uv*.09+.3).a-.5;
    vec2 d=normalize(mix(rot(sw*2.2)*normalize(g+1e-4),F.zw*sign(dot(F.zw,g)+1e-4),chan*.85)+1e-5);
    // fibrils: noise smeared along the field (a line integral convolution), moving slowly along it
    float cph=TEX(uv*.31).g; float ph=fract(uT/11.+cph), ph2=fract(ph+.5); float w1=1.-abs(2.*ph-1.), w2=1.-w1; float wn=1./sqrt(w1*w1+w2*w2);
    float fs=0.,fl=0.,ws=0.;
    for(int k=-TAPS;k<=TAPS;k++){ float fk=float(k); float w=1.-abs(fk)/(float(TAPS)+1.);
      vec2 o1=d*(fk*.011/float(TAPS)), o2=d*(fk*.0062);
      if(sharp<.99) fs+=w*(TEX(uv*.5+o1*.5+d*(ph-.5)*.008).r*w1+TEX(uv*.5+o1*.5+d*(ph2-.5)*.008+.31).r*w2);
      if(sharp>.01||xw>.001) fl+=w*(TEX(uv*1.25+o2+d*(ph-.5)*.02).b*w1+TEX(uv*1.25+o2+d*(ph2-.5)*.02+.57).b*w2);
      ws+=w; }
    fs=(fs/ws-.2)*wn+.2; fl=(fl/ws-.16)*wn+.16; lic=fl;
    vec2 ld=vec2(.0030,.0021);
    vec2 l2=ld*1.7; float em=1.7*(TEX(uv*.5+ld*.8).r-TEX(uv*.5-ld*.8).r)+1.0*(TEX(uv*.8+ld*.7+.3).r-TEX(uv*.8-ld*.7+.3).r)+.35*(TEX(uv*.9+ld*.5).b-TEX(uv*.9-ld*.5).b)+.6*(TEX(uv*.8+l2).a-TEX(uv*.8-l2).a)+.5*(TEX(uv*2.6+l2*.6).g-TEX(uv*2.6-l2*.6).g);
    float net=TEX(uv*.21+.6).g, net2=TEX(uv*.07+.2).g, fine=TEX(uv*1.1).b, mid=TEX(uv*.72+.13).r;
    em=max(em,0.)+.3*min(em,0.); float soft=.20+fs*.75+mid*.36+fine*.16+em*1.15+(TEX(uv*.8).a-.5)*.6;           // bright grains on a dark ground
    float crisp=smoothstep(.05,.42,fl)*2.1+fine*.2;
    float gr=mix(soft,crisp,sharp);
    float plage=smoothstep(.42,.70,abs(ps));           // strong field: bright in true light, dark in the negative
    float act=.55+.9*smoothstep(.36,.66,net);
    // absorption grows toward the edge, where the line of sight runs through more fibrils: fitted law mu^-0.67
    float base=.155*pow(max(mu,.045),-.668);
    float In=base*(.84+.40*gr*act)*(1.-.8*plage*(.5+.6*fine));
    // the filament cloud: I = I0 e^-tau + S (1 - e^-tau)
    float fw=TEX(vec2(F.y*3.1+uT*.0006,F.x*7.)+.2).a; float fw2=TEX(uv*.9+d*.01+.4).g;
    float wid=mix(.030,.085,smoothstep(.40,.60,F.y))*(1.-.80*smoothstep(.72,1.,F.y));
    float lane=exp(-pow((F.x-wid*.25)/(wid*.16),2.))*smoothstep(.45,.6,F.y)*(1.-smoothstep(.75,.9,F.y));
    float ft=smoothstep(.0,.15,F.y)*(.45+.55*smoothstep(.42,.56,F.y))*exp(-pow(F.x/wid,2.))*smoothstep(.16,.52,fw*.55+fw2*.55)*(1.-.8*lane)*3.2*(.55+gr*.6);
    ft+=1.2*exp(-pow((length((uv-vec2(2.43,-.15))/vec2(.05,.045))-1.)/.28,2.))*(.5+gr);
    float Tf=exp(-ft);
    float core=exp(-pow((F.x-wid*.12)/(wid*.2+.004),2.))*smoothstep(.5,.72,F.y)*(.6+.5*fw);
    In=mix(In,(.60+.28*smoothstep(.7,1.,F.y)+.38*core)*(.78+.34*gr),clamp(1.-Tf+core*.7,0.,1.));
    In*=.84+.55*(net2-.5);
    In*=clamp(.50+.75*p.y,.42,1.3);                     // the clip is unevenly lit: darker at the top
    In=mix(In,(In-.27)*2.1+.26,sharp*.8);               // the crisper print has more contrast
    In=clamp(max(In,.05+.18*base),0.,.98);
    float G=gr*act;
    float Ip=clamp(.93-.30*G-.10*(1.-mu),0.,1.)*(1.+.12*plage)*mix(1.,.45,1.-Tf);
    I=mix(Ip,In,neg);
    // x-ray quantities
    pol=ps; vel=(fract(fs*5.+uT*.05)-.5)*.3; temp=.30+.05*plage-.06*(1.-Tf); xr=.05+.45*plage*plage*(.6+.5*fine); depth=min(1./max(mu,.02),40.)/40.;
  }
  // ================= beyond the edge =================
  float hh=max(h,0.);
  float sky=uProc.w*(.635+.20*exp(-hh/.15)+.165*exp(-hh/.014));
  float E=0.;                                           // emission, in units of the processed print
  // the spicule forest, seen edge on
  float ring=0.; float rv=0.;
  if(h>-.02&&h<.09){
    for(int L=0;L<SPL;L++){ float fr=L==0?620.:(L==1?1300.:2500.); float hs=L==0?.0062:(L==1?.0045:.0034);
      float x=th*fr; float i0=floor(x);
      for(int j=-1;j<=1;j++){ float id=i0+float(j)+float(L)*91.7; float r1=h11(id),r2=h11(id+.37);
        float T=7.+5.*r1; float life=uT/T+r2; float s=fract(life); float r3=h11(id+.71+floor(life)*.173), r4=h11(id+.19+floor(life)*.311);
        float hm=.0045+hs*(.3+1.4*r3*r3)*(1.+2.5*step(.975,r4)); float top=hm*4.*s*(1.-s);
        float tilt=(r4-.5)*1.5+.25*sin(th*37.); float bend=(r3-.5)*14.;
        float dx=(x-(i0+float(j)+.2+.6*r2))/fr-tilt*hh-bend*hh*hh; float wd=(.00042+px*.55)*(1.-.5*hh/(top+1e-4));
        float c=exp(-dx*dx/(wd*wd))*smoothstep(top+px,top-px*2.,h)*(.45+.55*r3)*smoothstep(0.,.12,s)*smoothstep(1.,.88,s);
        ring+=c; rv+=c*(1.-2.*s); } }
    float base=exp(-pow(hh/.0021,1.6));
    E=(base+ring*.34*exp(-hh/.012))*step(-.002,h);
    vel=mix(vel,clamp(rv/max(ring,.02),-1.,1.),step(0.,h)*clamp(ring*2.,0.,1.));
  }
  float ringI=clamp(E,0.,1.);
  // the bright kernel and the loops above it
  vec2 kq=vec2((th-KERN)*.72,h-.0075); float kd=length(kq); float kern=0., loopsI=0., hot=0., lv=0.;
  if(abs(th-KERN+.13)<.34&&h>-.012&&h<.2){
    float tuft=exp(-pow(length(vec2((th-KERN-.012)*.9,h-.013))/.006,2.))*.8*TEX(vec2(th*9.,h*30.+uT*.004)).a*2.;
    float kn2=TEX(vec2(th*14.+uT*.002,h*40.)).g; kern=uFl.x*(exp(-pow(kd/(.0058*(.8+.5*kn2)),2.4))*1.15+.10*exp(-kd/.010)+tuft)+uFl.z*(exp(-kd*kd/(.0085*.0085))*1.6+.22*exp(-kd/.02));
    for(int i=0;i<NL;i++){ vec4 L=uLoop[i]; float s=(L.x-th)/L.y; if(s<=-.02||s>=1.02||L.w<=0.) continue;
      float wob=(TEX(vec2(s*.9+float(i)*.13,float(i)*.071+uT*.0004)).g-.5)*.16;
      float y=loopH(L,s)*(1.+wob); float dy=(loopH(L,s+.01)-loopH(L,s-.01))/(.02*L.y);
      float dd=abs(h-y)/sqrt(1.+dy*dy); float wd=.0010+px*.7;
      float line=exp(-dd*dd/(wd*wd)); float wide=exp(-dd*dd/(wd*wd*30.));
      float bl=0.;
      for(int k=0;k<NB;k++){ vec4 B=uBlob[k]; if(abs(B.x-float(i))<.5){ float ds=(s-B.y)/B.w; bl+=B.z*exp(-ds*ds); } }
      float bead=.2+.8*smoothstep(.36,.7,TEX(vec2(s*2.3-uT*.0011+float(i)*.37,float(i)*.19)).a);   // threads are broken into beads
      float fade=L.w*smoothstep(.62,.10,s)*smoothstep(-.02,.02,s);
      loopsI+=line*(fade*bead*.42*uFl.y+bl*(.35+.65*smoothstep(.75,.3,s))*smoothstep(1.02,.9,s))*step(0.,h);
      hot+=wide*L.w*uFl.w*smoothstep(1.,.8,s)*smoothstep(0.,.1,s);
      lv+=line*bl; }
    vel=mix(vel,-1.,clamp(lv*2.,0.,1.));
  }
  // the prominence
  vec2 pr=vec2(0.); if(p.x>.28&&p.x<.56&&p.y>.2&&p.y<.72) pr=prom(p,uT);
  float pt=pr.x; float Tp=exp(-pt);
  if(h>=0.){
    float off=sky+(1.-Tp)*.74*mix(.55,1.,neg)+loopsI;
    off=mix(off,mix(.62,.9,neg),ringI);
    I=mix(off,I,disk);
    vel=mix(vel,-pr.y*.6,clamp(pt*2.,0.,1.));
  } else {
    I=I*mix(1.,Tp,.6);                                  // in front of the disk the same cloud absorbs
    I=mix(I,mix(I*1.05+.03,.89,neg),pow(smoothstep(-.0085,-.001,h),2.2));
  }
  I+=kern; I=min(I,1.6);
  // ================= the x-ray layers =================
  vec3 col=texture(uLut,vec2(clamp(I,0.,1.),(uProc.z+.5)/4.)).rgb;
  col+=vec3(1.,.95,.8)*max(I-1.,0.)*.6;
  if(xw>.001){
    float off=1.-disk; vec3 m=vec3(0.);
    if(uXm<1.5){        // magnetism
      float s=smoothstep(-.35,.35,pol); vec3 pc=mix(vec3(.12,.36,.95),vec3(.95,.22,.16),s); pc=mix(vec3(.42),pc,smoothstep(.04,.26,abs(pol)));
      float stripes=.35+.9*smoothstep(.10,.34,lic); m=pc*stripes;
      vec3 oc=vec3(.03,.05,.09)+vec3(.2,.9,.85)*(clamp(loopsI*3.,0.,1.)+.5*clamp(hot,0.,1.))+vec3(.95,.8,.3)*(1.-Tp)*.8+vec3(.5)*ringI;
      m=mix(oc,m,disk);
    } else if(uXm<2.5){ // motion along the line of sight and up or down
      float a=clamp(abs(vel)*1.6,0.,1.); vec3 vc=vel>0.?vec3(.25,.55,1.):vec3(1.,.3,.22);
      float lum=mix(.10+.5*clamp(ringI+(1.-Tp)+loopsI*3.,0.,1.),.16+.5*I,disk);
      m=mix(vec3(lum),vc*(.4+.9*lum),a);
    } else if(uXm<3.5){ // heat: log temperature from 4,000 K to 20 million K
      float t=mix(.66+.03*sin(th*40.),temp,disk);       // the corona: about a million degrees
      t=mix(t,.33,clamp(ringI*1.2,0.,1.)*off); t=mix(t,.31,clamp(pt*1.4,0.,1.)*off);
      t=mix(t,.97,clamp(hot*1.2+kern*.8,0.,1.)); m=heat(t)*(disk>.5?.75+.5*I:1.);
    } else if(uXm<4.5){ // what an x-ray telescope would record
      float c=mix(.10*exp(-hh/.072)+.02,xr*.55,disk); c*=mix(1.,.25+.75*Tp,off);
      c+=hot*1.3+kern*1.2; m=vec3(.35,.75,1.)*c+vec3(1.)*max(c-.7,0.);
    } else {            // depth: how much chromosphere the line of sight crosses
      float sh=.0029; float Lp=h<sh? sqrt(max((1.+sh)*(1.+sh)-r*r,0.))*(h<0.?1.:2.)-(h<0.?sqrt(max(1.-r*r,0.)):0.):0.;
      float dn=clamp(Lp/.152,0.,1.); float iso=.75+.25*smoothstep(.0,.08,abs(fract(dn*8.)-.5));
      m=mix(vec3(.02,.05,.08),vec3(.3,1.,.75),pow(dn,.6))*iso;
    }
    col=mix(col,m,xw);
    if(uX.z>0.&&uX.w<.5){ float edge=smoothstep(uPx*2.2,0.,abs(lensD-uX.z)); col=mix(col,vec3(.96,.93,.85),edge*.9); }
  }
  o=vec4(col,max(I-.8,0.)*(1.-xw));
}`;

GLSL.blur = `
in vec2 v; out vec4 o; uniform sampler2D uS; uniform vec2 uD; uniform float uFirst;
void main(){ vec3 s=vec3(0.);
 for(int i=-4;i<=4;i++){ float a=float(i); float ww=exp(-a*a/6.)/4.30; vec4 t=texture(uS,v+uD*a*1.5); s+=ww*(uFirst>.5? t.rgb*t.a*3.:t.rgb); }
 o=vec4(s,1.); }`;

GLSL.post = `
in vec2 v; out vec4 o; uniform sampler2D uS,uB,uN; uniform float uT,uSee,uGrain,uBloom; uniform vec2 uRes;
void main(){ vec2 u=v;
  // the Earth's air: a slow sub-pixel shimmer of the whole picture
  vec2 w=vec2(texture(uN,v*.6+vec2(uT*.11,uT*.07)).g,texture(uN,v*.6+vec2(-uT*.09,uT*.13)+.5).g)-.5;
  u+=w*uSee*2.2/uRes.y*8.;
  vec3 c=texture(uS,u).rgb;
  if(uSee>0.){ vec2 px=1./uRes; c=mix(c,.25*(texture(uS,u+px*vec2(1.2,0)).rgb+texture(uS,u-px*vec2(1.2,0)).rgb+texture(uS,u+px*vec2(0,1.2)).rgb+texture(uS,u-px*vec2(0,1.2)).rgb),.35*uSee); }
  c+=texture(uB,v).rgb*uBloom;
  float g=h21(v*uRes+fract(uT*7.)*91.)-.5; c+=g*uGrain*(.6+c.r);
  vec2 d=v-.5; c*=1.-.22*dot(d,d);
  o=vec4(c,1.); }`;
