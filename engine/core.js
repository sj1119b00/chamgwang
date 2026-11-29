'use strict';
// ============================================================ utils
const TAU=Math.PI*2, rand=(a,b)=>a+Math.random()*(b-a), clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const pick=a=>a[(Math.random()*a.length)|0];
const easeOut=t=>1-Math.pow(1-t,3), easeBack=t=>{const c=1.9;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2);};
const FONT_K='"Black Han Sans","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
function hexA(h,a){const n=parseInt(h.slice(1),16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`;}

// ============================================================ canvases
let out=document.getElementById('out'); const topc=document.getElementById('top'), tctx=topc.getContext('2d');
const sc=document.createElement('canvas'), ctx=sc.getContext('2d');
const fxc=document.createElement('canvas'), fx=fxc.getContext('2d');
const blc=document.createElement('canvas'), bl=blc.getContext('2d');
const blc2=document.createElement('canvas'), bl2=blc2.getContext('2d');
let W=0,H=0,S=1,VW=1600,CY=450,PORTRAIT=false,lastVW=0; const VH=900; let GROUND=770;
// A laptop can report touch points while its mouse or trackpad is the primary pointer.
const COARSE=!matchMedia('(pointer:fine)').matches && (matchMedia('(pointer:coarse)').matches ||
  (navigator.maxTouchPoints>0 && Math.min(screen.width,screen.height)<900));
if(COARSE) document.documentElement.classList.add('touch');
let RS=COARSE?1.5:2;
let lastBuzz=0; function buzz(v){ if(!navigator.vibrate||(navigator.userActivation&&!navigator.userActivation.hasBeenActive)) return; if(!Array.isArray(v)){ if(RT-lastBuzz<.06) return; lastBuzz=RT; } try{navigator.vibrate(v);}catch(e){} }
function skyTop(){ return Math.min(-260, cam.y-H/S/2/cam.z-80); }
let gl=null, ctxOut=null;

const spriteCache={};
function sprite(c){
  if(spriteCache[c]) return spriteCache[c];
  const cv=document.createElement('canvas'); cv.width=cv.height=128; const g=cv.getContext('2d');
  const gr=g.createRadialGradient(64,64,0,64,64,64);
  gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.12,hexA(c,1)); gr.addColorStop(.4,hexA(c,.32));
  gr.addColorStop(.7,hexA(c,.08)); gr.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=gr; g.fillRect(0,0,128,128); return spriteCache[c]=cv;
}
function glow(g,x,y,r,c,a=1){ if(r<=0||a<=0) return; g.globalAlpha=Math.min(1,a); g.drawImage(sprite(c),x-r,y-r,r*2,r*2); g.globalAlpha=1; }

// ============================================================ WebGL pipeline: sky & terrain, volumetric fire, bloom, film grade
const BG_DIV=COARSE?3:2;
const VS=`attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const GLH=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;
uniform vec2 res;uniform vec4 camU;uniform float time;
float h12(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1.,0.)),f.x),mix(h12(i+vec2(0.,1.)),h12(i+vec2(1.,1.)),f.x),f.y);}
const mat2 RM=mat2(1.6,1.2,-1.2,1.6);
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=RM*p;a*=.5;}return s;}
float fbm3(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*vn(p);p=RM*p;a*=.5;}return s;}
vec2 toWorld(vec2 uv){vec2 s=vec2(uv.x*res.x,(1.-uv.y)*res.y)-res*.5;float c=cos(camU.w),sn=sin(camU.w);s=vec2(c*s.x+sn*s.y,-sn*s.x+c*s.y);return camU.xy+s/camU.z;}
`;
const BGFS=`uniform vec4 lp[6];uniform vec3 lc[6];uniform float red,ground,vw,camx,pxw;uniform vec3 moonP;uniform vec4 chole;
vec3 lightAt(vec2 w,float sp){vec3 s=vec3(0.);for(int i=0;i<6;i++){vec4 L=lp[i];if(L.w<=0.)continue;vec2 d=w-L.xy;float r=L.z*sp;s+=lc[i]*(L.w/(1.+dot(d,d)/(r*r)));}return s;}
float lx(vec2 w,float f){return w.x-(camx-vw*.5)*(1.-f);}
float ridge(float x,float sd){float a=.55,s=0.,f=1.;for(int i=0;i<4;i++){float n=vn(vec2(x*f,sd+float(i)*7.3));n=1.-abs(n*2.-1.);s+=a*n*n;f*=2.05;a*=.4;}return s*1.05;}
float mtop(int i,float x){float base=ground-(i==0?150.:i==1?70.:18.);float amp=i==0?200.:i==1?150.:80.;float fr=i==0?.0017:i==1?.0026:.0042;return base-amp*(.2+ridge(x*fr,float(i)*31.+3.)*1.25);}
void main(){
 vec2 w=toWorld(v);
 float hy=clamp((w.y-(ground-1150.))/1150.,0.,1.);
 vec3 zen=mix(vec3(.008,.010,.03),vec3(.045,.004,.008),red);
 vec3 mid=mix(vec3(.05,.042,.10),vec3(.2,.02,.03),red);
 vec3 hor=mix(vec3(.24,.115,.18),vec3(.5,.09,.05),red);
 vec3 col=mix(zen,mid,smoothstep(0.,.75,hy));col=mix(col,hor,smoothstep(.62,1.,hy));
 vec3 mcol=mix(vec3(.93,.92,1.),vec3(1.,.42,.36),red);
 vec3 dyn=lightAt(w,2.2);
 col+=dyn*.03;
 if(w.y<ground){
  vec2 sp=vec2(lx(w,.05),w.y);
  vec2 cell=floor(sp/7.);float hs=h12(cell);
  if(hs>.972){vec2 c=(cell+vec2(h12(cell+3.1),h12(cell+7.7)))*7.;float d=length(sp-c);float sz=max(.6,pxw*.8);
   col+=vec3(.88,.9,1.)*(1.-smoothstep(0.,sz*1.6,d))*((hs-.972)/.028*.7+.3)*(.6+.4*sin(time*(1.+hs*4.)+hs*60.))*(1.-hy*.9);}
  vec2 mo=sp-moonP.xy;float md=length(mo),MR=moonP.z;
  if(md<MR+2.*pxw){float limb=sqrt(max(0.,1.-md*md/(MR*MR)));float ma=fbm(mo/MR*2.3+4.);float disc=1.-smoothstep(MR-pxw*1.5,MR+pxw*1.5,md);
   col=mix(col,mcol*(.75+.45*limb)*(1.45-ma*.6),disc);}
  float hl=max(0.,md-MR);col+=mcol*(exp(-hl/24.)*.2+exp(-hl/150.)*.14+exp(-hl/560.)*.07)*smoothstep(MR-pxw*1.5,MR+pxw*1.5,md);
  for(int L=0;L<2;L++){float f=L==0?.08:.16;vec2 cp=vec2(lx(w,f)+time*(L==0?6.:11.),w.y);
   float band=L==0?smoothstep(-300.,20.,w.y)*(1.-smoothstep(230.,470.,w.y)):smoothstep(260.,420.,w.y)*(1.-smoothstep(540.,680.,w.y));
   if(band<=0.)continue;
   vec2 sc2=L==0?vec2(.0021,.0058):vec2(.003,.0085);
   vec2 q=cp*sc2+float(L)*13.;q+=.7*vec2(fbm3(q*1.3+1.7),fbm3(q*1.3+9.2));
   vec2 tm=moonP.xy-sp;float tl=length(tm);tm/=max(tl,1.);
   float dn=smoothstep(.4,.76,fbm(q))*band*(1.-.65*exp(-tl/(moonP.z*1.8)));{float hd=length(w-chole.xy);dn*=1.-chole.w*(1.-smoothstep(chole.z*.72,chole.z,hd));}if(dn<.002)continue;
   float dl=smoothstep(.4,.76,fbm(q+tm*sc2*70.));
   float lit=clamp(dn-dl*.9,0.,1.);float prox=exp(-tl/650.);
   vec3 cc=vec3(.03,.026,.05)*(L==0?1.:.75)+mcol*(lit*.7+.06)*prox*(L==0?1.:.55)+hor*.22*smoothstep(.35,1.,hy)+dyn*(.16+lit*.3)+mcol*chole.w*.5*exp(-abs(length(w-chole.xy)-chole.z)/70.);
   col=mix(col,cc,dn*.93);}
  for(int i=0;i<3;i++){float f=i==0?.12:i==1?.28:.5;float x=lx(w,f);float base=ground-(i==0?150.:i==1?70.:18.);
   float hz=i==0?.6:i==1?.36:.12;
   if(w.y>base-(i==0?200.:i==1?150.:80.)*1.4){float top=mtop(i,x);
    float cov=smoothstep(top-pxw*.9,top+pxw*.9,w.y);
    if(cov>0.){float dep=max(0.,w.y-top);float t2=mtop(i,x+5.);float slope=(t2-top)/5.;
     float tx=fbm(vec2(x,w.y)*(i==0?.011:i==1?.017:.028));
     vec3 rock=vec3(.026,.023,.038)*(.5+tx);
     float rim=exp(-dep/(2.5+pxw*1.5))*(.5+.5*clamp(.5+slope*1.5,0.,1.));
     vec3 mc=rock+(mcol*(.22-.06*float(i))+dyn*.35)*rim+mcol*.03*(1.-smoothstep(0.,120.,dep))+dyn*(.1+.15*float(i))*(.6+tx);
     mc=mix(mc,hor*.7,hz*(1.-smoothstep(0.,300.,dep)*.5));
     col=mix(col,mc,cov);}}
   float mb=exp(-abs(w.y-(base+6.))/50.);if(mb>.02){float mist=fbm(vec2(x*.0035+time*.015,w.y*.011+float(i)*5.));col=mix(col,hor*.75+dyn*.25,mist*mb*(.4-.09*float(i)));}
  }
 } else {
  float z=w.y-ground;float pr=1./(1.+z*.012);
  float t1=fbm(vec2(w.x*.03*pr,z*.07));float st=vn(vec2(w.x*.012*pr,z*.3));
  vec3 gc=vec3(.03,.026,.034)*(.4+t1*.9+st*.3);gc*=1.-smoothstep(30.,380.,z)*.6;
  float rip=.5+vn(vec2(w.x*.04,z*.45-time*.5));
  vec3 rf=vec3(0.);
  for(int i=0;i<6;i++){vec4 L=lp[i];if(L.w<=0.)continue;float wd=L.z*.16+26.;float dx=(w.x-L.x)/wd;rf+=lc[i]*L.w*exp(-dx*dx)*exp(-z/(120.+L.z*.2));}
  float mwx=moonP.x+(camx-vw*.5)*.95;float mdx=(w.x-mwx)/60.;rf+=mcol*.16*exp(-mdx*mdx)*exp(-z/240.);
  gc+=rf*rip*.7+lightAt(w,1.)*.32*(.5+t1);
  gc+=hor*.4*exp(-z/9.);
  col=gc;}
 gl_FragColor=vec4(col,1.);}`;
const FIREFS=`uniform vec4 fa[16];uniform vec4 fb[16];
vec3 bb(float t){vec3 c=vec3(.42,.03,0.)*smoothstep(.1,.4,t);c=mix(c,vec3(.95,.28,.02),smoothstep(.35,.75,t));c=mix(c,vec3(1.,.6,.12),smoothstep(.7,1.05,t));c=mix(c,vec3(1.,.86,.5),smoothstep(1.05,1.45,t));c=mix(c,vec3(1.,.97,.9),smoothstep(1.45,2.,t));return c;}
vec3 palC(float k){return k<1.5?vec3(.33,.86,1.):k<2.5?vec3(.7,.55,1.):k<3.5?vec3(.24,1.,.69):k<4.5?vec3(1.,.2,.33):vec3(1.,.85,.29);}
void main(){vec2 w=toWorld(v);float qa[16];float ws=0.,rs=0.,sm=0.;
 for(int i=0;i<16;i++){qa[i]=9.;vec4 A=fa[i];if(A.w<=0.)continue;vec4 B=fb[i];float ty=mod(B.w,3.);
  vec2 pa=w-A.xy,ba=B.xy-A.xy;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-3),0.,1.);vec2 d=pa-ba*h;float r=mix(A.z,B.z,h);
  if(ty<1.5&&B.w<2.5){vec2 ds=d;float ab=1.-smoothstep(-1.3*r,.1*r,ds.y);if(ds.y<0.)ds.y*=.3;float s=A.w*max(0.,1.-length(ds)/(r*1.8))*ab;sm+=s;ws+=s*.4;rs+=s*.4*r*1.6;}
  if(ty<1.5&&d.y<0.)d.y*=.36;float q=length(d)/r;qa[i]=q;float wt=max(0.,2.4-q);ws+=wt;rs+=wt*r;}
 if(ws<=0.){gl_FragColor=vec4(0.);return;}
 float R=rs/ws;float rise=time*1.5;
 vec2 wp=w/70.;wp.y+=rise*.8;vec2 wq=.7*vec2(fbm3(wp+vec2(0.,time*.4)),fbm3(wp+vec2(5.2,1.3+time*.4)));
 vec2 np=w/26.+wq*2.6;np.y+=rise*2.2;vec2 nq=w/95.+wq*.9;nq.y+=rise*.75;
 float n=mix(fbm(np),fbm(nq),smoothstep(22.,140.,R))-.47;
 float tf=0.,tp=0.;vec3 tint=vec3(0.);
 float n2=vn(w/9.+wq*6.+vec2(0.,time*3.));
 for(int i=0;i<16;i++){vec4 A=fa[i];if(A.w<=0.)continue;float q=qa[i];if(q>2.6)continue;vec4 B=fb[i];float pl=floor((B.w+.5)/3.);
  float t=max(0.,A.w*(.9*(1.-q)+n*(1.7+q*.9))*(.78+.44*n2));
  if(pl<.5)tf=max(tf,t)+.25*min(tf,t);else{tp=max(tp,t)+.25*min(tp,t);tint+=palC(pl)*t;}}
 vec3 e=bb(tf)*smoothstep(.1,.32,tf)*(.72+tf*.22);
 if(tp>0.){vec3 tc=normalize(tint+1e-4)*1.2;e+=mix(tc*.45,mix(tc,vec3(1.),.6),smoothstep(.5,1.3,tp))*smoothstep(.1,.3,tp)*(.8+tp*.35);}
 float sn=fbm(nq*.8+vec2(3.,-time*.1));
 float soot=(smoothstep(.02,.22,tf)-smoothstep(.22,.55,tf))*.45;
 float sa=clamp(sm*(sn*2.6-.7)*1.15+soot,0.,.78)*(1.-clamp(tf*1.5,0.,1.));
 vec3 scol=vec3(.03,.026,.025)+vec3(.45,.14,.03)*clamp(tf*2.5,0.,1.)*.5;
 gl_FragColor=vec4((e+scol*sa)*.5,sa);}`;
const DOWNFS=`uniform sampler2D a,b,c,d,e;
uniform float ck,dk;
uniform vec2 bloomGrid;
// Canvas2D used floor-sized quarter resolution, while the blur target rounds up.
// Reconstruct that grid on the GPU so thin strokes keep their original brightness.
vec3 effectBloom(){
  vec2 pos=v*bloomGrid-.5,cell=floor(pos),f=fract(pos);
  vec2 lo=(clamp(cell,vec2(0.),bloomGrid-1.)+.5)/bloomGrid;
  vec2 hi=(clamp(cell+1.,vec2(0.),bloomGrid-1.)+.5)/bloomGrid;
  vec3 lower=mix(texture2D(a,lo).rgb,texture2D(a,vec2(hi.x,lo.y)).rgb,f.x);
  vec3 upper=mix(texture2D(a,vec2(lo.x,hi.y)).rgb,texture2D(a,hi).rgb,f.x);
  return mix(lower,upper,f.y);
}
void main(){
  vec3 cc=texture2D(c,v).rgb;
  float cm=max(cc.r,max(cc.g,cc.b));
  if(cm>1.)cc=cc/cm*min(cm,2.4);
  vec3 o=effectBloom()+texture2D(b,v).rgb*1.2+cc*ck;
  if(dk>0.)o+=max(texture2D(d,v).rgb-vec3(.85),0.)*dk*(1.-texture2D(e,v).a);
  gl_FragColor=vec4(o*.5,1.);
}`;
const BLURFS=`uniform sampler2D a;uniform vec2 dir;void main(){vec3 c=texture2D(a,v).rgb*.227027;c+=(texture2D(a,v+dir*1.384615).rgb+texture2D(a,v-dir*1.384615).rgb)*.316216;c+=(texture2D(a,v+dir*3.230769).rgb+texture2D(a,v-dir*3.230769).rgb)*.07027;gl_FragColor=vec4(c,1.);}`;
const FINFS=`uniform sampler2D tex,bgT,fireT,b1,b2,b3,vfxT,dstT;uniform vec4 glp[4];uniform vec3 glc[4];uniform vec3 amb;uniform float vfxK,dstK;uniform float gndK;uniform vec4 hero;
uniform float ca,inv,flash,blur,gray,vig,grain,bloomK,lbox,tilt,arrowImpact;uniform vec3 ray;uniform vec2 bc;uniform vec4 sh[4];uniform vec4 cut;uniform vec3 inkA,inkB;uniform vec4 tintC;
vec3 hup(vec3 c,float cap){float m=max(c.r,max(c.g,c.b));return m>1.?mix(c/m*min(m,cap),vec3(cap),smoothstep(6.,20.,m)):c;}
void main(){vec2 p=v;float asp=res.x/res.y;
 if(tilt>.001){float tm=(1.+tilt*(1.-2.*p.y))/(1.-tilt);p=vec2(.5+(p.x-.5)/tm,.5+(p.y-.56)/tm+.06*(1.-tilt));}
 vec2 pw=p;
 if(dstK>0.){vec2 dd=texture2D(dstT,p).rg-.5;p+=dd*step(.006,abs(dd.x)+abs(dd.y))*.14*dstK;}
 for(int i=0;i<4;i++){vec4 s=sh[i];if(s.w>.001){vec2 d=p-s.xy;d.x*=asp;float r=length(d);float x=(r-s.z)/.055;
  float f=exp(-x*x)*s.w*smoothstep(.08,.16,v.y)*smoothstep(.92,.84,v.y);vec2 n=d/(r+1e-4);n.x/=asp;p-=n*f*.045;}}
 float seam=0.,gap=0.;
 if(cut.w>.0001){vec2 tn=vec2(cos(cut.z),sin(cut.z));vec2 nn=vec2(-tn.y,tn.x);vec2 d=(p-cut.xy)*vec2(asp,1.);float sd=dot(d,nn);
  p-=sign(sd)*(tn*cut.w)*vec2(1./asp,1.);seam=exp(-abs(sd)/.006)*min(1.,cut.w*50.);gap=1.-smoothstep(cut.w*.18,cut.w*.22,abs(sd));}
 vec3 hf=texture2D(fireT,p-vec2(0.,.03)).rgb;float hz=min(1.,(hf.r+hf.g)*1.6);
 if(hz>.02){vec2 hp=v*res/26.;p+=(vec2(vn(hp+vec2(0.,time*5.)),vn(hp+vec2(9.,time*5.)))-.5)*.0038*hz;}
 vec3 lit=vec3(1.);vec3 hzv=vec3(0.);
 if(vfxK>0.){lit=amb;for(int i=0;i<4;i++){if(glp[i].w>.001){vec2 d=(pw-glp[i].xy)*vec2(asp,1.);float f=glp[i].w/(1.+dot(d,d)/(glp[i].z*glp[i].z));f*=f;lit+=glc[i]*min(f,.9)*.75;hzv+=glc[i]*f*.02;}}}
 vec3 sl=mix(vec3(1.),lit*.62+.38,gndK);
 vec2 dir=p-bc;vec3 col=vec3(0.);float nn=0.;
 for(int i=0;i<8;i++){if(i>0&&blur<.002)break;float k=float(i)/7.;vec2 q=p-dir*blur*k;
  vec4 s0=texture2D(tex,q);vec4 sr=texture2D(tex,q+dir*ca);vec4 sb=texture2D(tex,q-dir*ca);
  vec3 bg=texture2D(bgT,q).rgb;if(gndK>0.)bg=hup(bg,1.25);vec4 fr=texture2D(fireT,q);
  vec3 c=vec3(bg.r*(1.-sr.a)+sr.r*sl.r,bg.g*(1.-s0.a)+s0.g*sl.g,bg.b*(1.-sb.a)+sb.b*sl.b);
  col+=c*(1.-fr.a)+fr.rgb*2.;nn+=1.;}
 col/=nn;
 vec4 vx=vec4(0.);vec3 scn=col;
 if(vfxK>0.){col=mix(col*lit,col,gndK)+hzv;
  if(gndK>0.){vec4 c0=texture2D(tex,p);float a0=c0.a*smoothstep(.0,.07,max(c0.r,max(c0.g,c0.b))/max(c0.a,.01));if(a0>.05){for(int i=0;i<2;i++){if(glp[i].w>.001){vec2 d=(glp[i].xy-pw)*vec2(asp,1.);float f=glp[i].w/(1.+dot(d,d)/(glp[i].z*glp[i].z));f*=f;vec2 o=normalize(d*res.y+1e-4)*2.4/res;float rim=max(a0-texture2D(tex,p+o).a,0.);col+=glc[i]*rim*min(f,1.2)*.6;}}}}
  scn=col;vx=texture2D(vfxT,p);vx.rgb=hup(vx.rgb,1.18);if(hero.z>0.){vec2 hd=(pw-hero.xy)*vec2(asp,1.)/hero.zw;float hm=texture2D(tex,p).a*(1.-smoothstep(.5,1.,dot(hd,hd)));vx*=1.-.88*hm;col*=1.+.45*hm*min(1.,vx.a+max(vx.r,max(vx.g,vx.b)));}col=col*(1.-min(vx.a,1.))+vx.rgb*vfxK;}
 vec3 B3=texture2D(b3,p).rgb;
 vec3 bloom=(texture2D(b1,p).rgb*.32+texture2D(b2,p).rgb*.3+B3*.26)*2.*bloomK;
 vec3 st=vec3(0.);for(int i=-2;i<=2;i++){st+=max(texture2D(b3,vec2(p.x+float(i)*.05,p.y)).rgb*2.-.3,0.);}
 bloom+=st*vec3(.4,.6,1.)*.05*bloomK;
 if(ray.z>.01){vec2 rd=(ray.xy-p)/7.;vec2 rp=p;vec3 gr=vec3(0.);for(int i=0;i<7;i++){rp+=rd*.75;gr+=texture2D(b2,rp).rgb;}bloom+=gr*ray.z*.11;}
 float avg=0.;for(int i=0;i<2;i++)for(int j=0;j<2;j++){avg+=dot(texture2D(b3,vec2(.3+.4*float(i),.3+.4*float(j))).rgb,vec3(.3,.5,.2));}avg*=.5;
 col=(col+bloom)/(1.+max(avg-.12,0.)*1.2);
 vec3 kk=vec3(.58);col=mix(col,kk+(1.-kk)*(1.-exp(-max(col-kk,0.)/(1.-kk))),step(kk,col));
 col=max(col-.012,0.)*1.012;
 float l=dot(col,vec3(.299,.587,.114));
 col=mix(col*vec3(.9,.97,1.1),col*vec3(1.06,1.,.92),smoothstep(.08,.6,l));
 col=max(mix(vec3(l),col,1.1),0.);
 col=mix(col,vec3(l)*vec3(1.08,1.,1.12),gray);
 if(tintC.a>.001){float tl=dot(col,vec3(.299,.587,.114));col=mix(col,tintC.rgb*(tl*1.3+.05)+col*.22,tintC.a);}
 float li=vfxK>0.?dot(scn,vec3(.299,.587,.114)):l;vec3 ifr=mix(inkA,inkB,smoothstep(.14,.24,li));col=mix(col,ifr*(1.-vx.a)+vx.rgb*vfxK,inv);
 col=col*(1.+flash*2.6)+flash*.1;
 col=mix(col,vec3(1.,.93,.96),gap);col+=seam*vec3(1.,.75,.85);
 float vd=length((v-.5)*vec2(asp,1.));col*=1.-vig*smoothstep(.4,1.2,vd);
 float gn=h12(gl_FragCoord.xy+fract(time*7.31)*vec2(131.7,71.3))-.5;col+=gn*grain*(1.15-l);
 if(arrowImpact>0.){
   float value=dot(col,vec3(.299,.587,.114));
   float ink=1.-smoothstep(.105,.21,value);
   col=mix(col,vec3(.014+.94*ink),arrowImpact);
 }else if(arrowImpact<0.){
   col=mix(col,vec3(1.,.981,.90),-arrowImpact);
 }
 col*=step(lbox,v.y)*step(v.y,1.-lbox);
 gl_FragColor=vec4(col,1.);}`;
let GLX=null; const RPG_SURV=()=>typeof RPG!=='undefined'&&RPG.mode==='surv';
function mkRT(w,h){ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null); texParams();
  const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); gl.bindFramebuffer(gl.FRAMEBUFFER,null); return {t,f,w,h}; }
function texParams(){ gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); }
// a tap on the canvas is the basic attack. The engine has none of its own any more: rpg.js assigns act
function act(a){}
function tapOut(e){ e.preventDefault(); if(started) act('basic'); }
function initGL(){
  gl=out.getContext('webgl',{antialias:false,alpha:false,premultipliedAlpha:false});
  if(gl){ try{
    const mk=(t,src)=>{ const o=gl.createShader(t); gl.shaderSource(o,src); gl.compileShader(o); if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const prog=fs=>{ const p=gl.createProgram(); gl.attachShader(p,mk(gl.VERTEX_SHADER,VS)); gl.attachShader(p,mk(gl.FRAGMENT_SHADER,GLH+fs)); gl.bindAttribLocation(p,0,'p'); gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return {p,u:{}}; };
    GLX={pBg:prog(BGFS),pFire:prog(FIREFS),pDown:prog(DOWNFS),pBlur:prog(BLURFS),pFin:prog(FINFS)};
    const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    for(const k of ['tScene','tFx']){ GLX[k]=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,GLX[k]); texParams(); }
    return;
  }catch(e){ console.error(e); gl=null; GLX=null; } }
  if(out.getContext('2d')===null){ const n=document.createElement('canvas'); n.id='out'; out.replaceWith(n); out=n; out.addEventListener('pointerdown',tapOut); }
  ctxOut=out.getContext('2d');
}
function glResize(){ const G=GLX; if(!G) return;
  for(const k of ['bg','fire','b1a','b1b','b2a','b2b','b3a','b3b']) if(G[k]){ gl.deleteTexture(G[k].t); gl.deleteFramebuffer(G[k].f); }
  const d=n=>Math.max(1,Math.ceil(W/n)), e=n=>Math.max(1,Math.ceil(H/n));
  G.bg=mkRT(d(BG_DIV),e(BG_DIV)); G.fire=mkRT(d(2),e(2)); G.b1a=mkRT(d(4),e(4)); G.b1b=mkRT(d(4),e(4));
  G.b2a=mkRT(d(8),e(8)); G.b2b=mkRT(d(8),e(8)); G.b3a=mkRT(d(16),e(16)); G.b3b=mkRT(d(16),e(16)); G.fClr=false; }
const colCache={};
function rgbOf(h){ return colCache[h]||(colCache[h]=[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255]); }
let LIGHTS=[]; const LPA=new Float32Array(24), LCA=new Float32Array(18), FAA=new Float32Array(64), FBA=new Float32Array(64);
function U_(P,n){ return P.u[n]!==undefined?P.u[n]:(P.u[n]=gl.getUniformLocation(P.p,n)); }
function rtTarget(rt){ gl.bindFramebuffer(gl.FRAMEBUFFER,rt.f); gl.viewport(0,0,rt.w,rt.h); }
function bindTex(u,t){ gl.activeTexture(gl.TEXTURE0+u); gl.bindTexture(gl.TEXTURE_2D,t); }
function blurPass(src,dst,x,y){ const P=GLX.pBlur; rtTarget(dst); gl.useProgram(P.p); bindTex(0,src.t); gl.uniform1i(U_(P,'a'),0); gl.uniform2f(U_(P,'dir'),x/dst.w,y/dst.h); gl.drawArrays(gl.TRIANGLES,0,3); }
function gatherLights(){ const c=[];
  for(const p of parts){ const a=Math.max(0,p.life/p.max);
    if(p.k==='light'){ const v=p.a*a*a*2; if(v>.03) c.push([p.x,p.y,p.r*.5,v,p.c]); }
    else if(p.k==='dome') c.push([p.x,p.y,p.r1*.4,a*1.3,p.c]);
    else if(p.k==='pillar') c.push([p.x,GROUND-320,520,Math.pow(a,.7)*1.1,p.c]);
    else if(p.k==='bolt'&&p.lines[0]){ const q=p.lines[0].pts; c.push([q[q.length-1][0],q[q.length-1][1]-200,700,Math.min(1,a*2)*1.3,p.c]); }
    else if(p.k==='glyph') c.push([p.x,p.y,p.r*1.4,Math.min(1,p.age/.4)*Math.min(1,p.life/.4)*.8,p.c]); }
  for(const f of fires){ const v=fireI(f); if(v>.05) c.push([(f.x+f.x2)/2,(f.y+f.y2)/2-f.r*.6,Math.max(f.r,f.r2)*3.2+Math.hypot(f.x2-f.x,f.y2-f.y)*.4,v*.75,PALHEX[f.pal]]); }
  if(sun) c.push([sun.x,sun.y,sun.r*3.5,1.4,'#ffb347']);
  if(beam&&beam.x0) c.push([(beam.x0+beam.x1)/2,beam.y0,900,beam.env*1.2,'#55ddff']);
  if(deity) c.push([deity.x,GROUND+30-deity.H+300,1300,deity.alpha*Math.min(1,deity.rev)*.9,'#3dffb0']);
  c.sort((a,b)=>b[3]*b[2]-a[3]*a[2]); LIGHTS=c.slice(0,6); }
function packFires(){ FAA.fill(0); FBA.fill(0); const hw=W/2/(S*cam.z)+260, hh=H/2/(S*cam.z)+260, c=[];
  for(const f of fires){ const v=fireI(f); if(v<=.01) continue; const m=Math.max(f.r,f.r2)*3;
    if(Math.max(f.x,f.x2)+m<cam.x-hw||Math.min(f.x,f.x2)-m>cam.x+hw||Math.max(f.y,f.y2)+m<cam.y-hh||Math.min(f.y,f.y2)-m*3>cam.y+hh) continue; c.push([f,v]); }
  if(c.length>16) c.sort((a,b)=>b[1]*Math.max(b[0].r,b[0].r2)-a[1]*Math.max(a[0].r,a[0].r2));
  const n=Math.min(16,c.length); for(let i=0;i<n;i++){ const [f,v]=c[i]; FAA.set([f.x,f.y,Math.max(1,f.r),v/(1+Math.max(0,Math.max(f.r,f.r2)-120)/300)],i*4); FBA.set([f.x2,f.y2,Math.max(1,f.r2),f.type+3*f.pal],i*4); } return n; }
function glFrame(){
  const G=GLX, cx=cam.x-cam.sx, cy=cam.y-cam.sy, sz=S*cam.z;
  bindTex(0,G.tScene); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sc);
  if(!window.PF_LITE){
    bindTex(0,G.tFx); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,fxc);
  }
  const common=P=>{ gl.useProgram(P.p); gl.uniform2f(U_(P,'res'),W,H); gl.uniform4f(U_(P,'camU'),cx,cy,sz,cam.rot); gl.uniform1f(U_(P,'time'),RT); };
  if(window.GFX&&GFX.on&&RPG_SURV()) GFX.build();
  const f3=window.FX3&&FX3.on&&RPG_SURV(), gnd=!!(f3&&FX3.renderGround(G)); if(gnd){ gl.viewport(0,0,W,H); }
  let P=G.pBg; if(!gnd){ rtTarget(G.bg); common(P);
  gl.uniform1f(U_(P,'red'),ov.red); gl.uniform1f(U_(P,'ground'),GROUND); gl.uniform1f(U_(P,'vw'),VW); gl.uniform1f(U_(P,'camx'),cam.x); gl.uniform1f(U_(P,'pxw'),BG_DIV/sz);
  gl.uniform3f(U_(P,'moonP'),VW*.48,175,78*(1+ov.red*.7)); gl.uniform4f(U_(P,'chole'),cloudHole.x,cloudHole.y,cloudHole.r,cloudHole.s);
  LPA.fill(0); LCA.fill(0); LIGHTS.forEach((L,i)=>{ LPA.set([L[0],L[1],Math.max(10,L[2]),L[3]],i*4); LCA.set(rgbOf(L[4]),i*3); });
  gl.uniform4fv(U_(P,'lp'),LPA); gl.uniform3fv(U_(P,'lc'),LCA); gl.drawArrays(gl.TRIANGLES,0,3); }
  const nf=packFires();
  if(nf){ P=G.pFire; rtTarget(G.fire); common(P); gl.uniform4fv(U_(P,'fa'),FAA); gl.uniform4fv(U_(P,'fb'),FBA); gl.drawArrays(gl.TRIANGLES,0,3); G.fClr=false; }
  else if(!G.fClr){ rtTarget(G.fire); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); G.fClr=true; }
  const gfx0=!!(window.GFX&&GFX.on&&RPG_SURV()&&GFX.render(G)), f3o=!!(f3&&FX3.renderOver(G,gfx0)), gfxOn=gfx0||f3o, gfxLit=gfxOn||gnd||!!(window.GFX&&GFX.on&&RPG_SURV()&&GFX.active());
  // PF_LITE (phone simplification, frame/heat.js): skip the bloom passes that build b1/b2/b3; bloomK goes to 0 below,
  // and the three targets are cleared once so the light rays (b2) and exposure (b3) do not keep reading a stale blur
  if(!window.PF_LITE){ G.bClr=false;
  P=G.pDown; rtTarget(G.b1a); gl.useProgram(P.p);
  gl.uniform2f(U_(P,'bloomGrid'),Math.max(1,W>>2),Math.max(1,H>>2));
  bindTex(0,G.tFx); bindTex(1,G.fire.t); bindTex(2,gfxOn?G.gVfx.t:G.fire.t); bindTex(3,gnd?G.gGround.t:G.fire.t); bindTex(4,G.tScene); gl.uniform1i(U_(P,'a'),0); gl.uniform1i(U_(P,'b'),1); gl.uniform1i(U_(P,'c'),2); gl.uniform1i(U_(P,'d'),3); gl.uniform1i(U_(P,'e'),4); gl.uniform1f(U_(P,'ck'),gfxOn?(window.VBK??.55):0); gl.uniform1f(U_(P,'dk'),gnd?(window.GBK??.9):0); gl.drawArrays(gl.TRIANGLES,0,3);
  blurPass(G.b1a,G.b1b,1,0); blurPass(G.b1b,G.b1a,0,1);
  blurPass(G.b1a,G.b2a,1,0); blurPass(G.b2a,G.b2b,0,1);
  blurPass(G.b2b,G.b3a,1,0); blurPass(G.b3a,G.b3b,0,1);
  } else if(!G.bClr){ gl.clearColor(0,0,0,0); for(const rt of [G.b1a,G.b2b,G.b3b]){ rtTarget(rt); gl.clear(gl.COLOR_BUFFER_BIT); } G.bClr=true; }
  P=G.pFin; gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,W,H); common(P);
  [G.tScene,gnd?G.gGround.t:G.bg.t,G.fire.t,G.b1a.t,G.b2b.t,G.b3b.t].forEach((t,i)=>bindTex(i,t)); gl.uniform1f(U_(P,'gndK'),gnd?1:0); gl.uniform1f(U_(P,'tilt'),RPG_SURV()?(post.tilt||0):0);
  ['tex','bgT','fireT','b1','b2','b3'].forEach((n,i)=>gl.uniform1i(U_(P,n),i));
  bindTex(6,gfxLit&&G.gVfx?G.gVfx.t:G.fire.t); bindTex(7,gfxLit&&G.gDist?G.gDist.t:G.fire.t); gl.uniform1i(U_(P,'vfxT'),6); gl.uniform1i(U_(P,'dstT'),7);
  if(gfxLit) GFX.finUniforms(P,U_); else { gl.uniform1f(U_(P,'vfxK'),0); gl.uniform1f(U_(P,'dstK'),0); }
  gl.uniform1f(U_(P,'ca'),Math.min(post.caMax||.0018,post.ca)); gl.uniform1f(U_(P,'inv'),post.inv); gl.uniform1f(U_(P,'flash'),Math.min(1,post.flash)); gl.uniform1f(U_(P,'blur'),post.blur*.5);
  gl.uniform1f(U_(P,'gray'),post.gray); gl.uniform1f(U_(P,'vig'),.5+ov.dim*.3); gl.uniform1f(U_(P,'grain'),.028); gl.uniform1f(U_(P,'bloomK'),window.PF_LITE?0:(window.BLOOMK??1)); { const L0=LIGHTS[0]; if(L0){ const [rx,ry]=w2s(L0[0],L0[1]); gl.uniform3f(U_(P,'ray'),rx/W,1-ry/H,clamp(L0[3]-.4,0,1)*.9); } else gl.uniform3f(U_(P,'ray'),.5,.5,0); } gl.uniform1f(U_(P,'lbox'),ov.lb>.01?(window.LBK??.11)*ov.lb:0); gl.uniform2f(U_(P,'bc'),post.bc[0],post.bc[1]); { const tc=post.tint; gl.uniform4f(U_(P,'tintC'),tc?tc[0]:0,tc?tc[1]:0,tc?tc[2]:0,tc?tc[3]:0); }
  gl.uniform3fv(U_(P,'inkA'),post.inkA); gl.uniform3fv(U_(P,'inkB'),post.inkB);
  gl.uniform1f(U_(P,'arrowImpact'),window.RangedHero?.impactLevel()||0);
  const shk=new Float32Array(16); shocks.forEach((s,i)=>{ const [x,y]=w2s(s.x,s.y); shk[i*4]=x/W; shk[i*4+1]=1-y/H; shk[i*4+2]=s.r; shk[i*4+3]=s.s*(s.life/s.max); });
  gl.uniform4fv(U_(P,'sh'),shk);
  const c=post.cut; if(c){ const [x,y]=w2s(c.x,c.y), k=c.t<.06?c.t/.06:c.t<c.hold?1:Math.max(0,1-(c.t-c.hold)/.08); gl.uniform4f(U_(P,'cut'),x/W,1-y/H,-c.a,c.amt*k); } else gl.uniform4f(U_(P,'cut'),0,0,0,0);
  gl.drawArrays(gl.TRIANGLES,0,3);
}

// ============================================================ audio (all synthesized)
let AC=null, master, dist, rev, droneG, noiseBuf, crackBuf;
function initAudio(){
  try{ AC=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ AC=null; return; }
  const comp=AC.createDynamicsCompressor(); comp.threshold.value=-16; comp.knee.value=12; comp.ratio.value=7; comp.attack.value=.002; comp.release.value=.25;
  master=AC.createGain(); master.gain.value=.85; master.connect(comp); comp.connect(AC.destination);
  const curve=new Float32Array(1024); for(let i=0;i<1024;i++){const x=i/512-1; curve[i]=(1+9)*x/(1+9*Math.abs(x));}
  dist=AC.createWaveShaper(); dist.curve=curve; const dg=AC.createGain(); dg.gain.value=.55; dist.connect(dg); dg.connect(master);
  const len=AC.sampleRate*3, ir=AC.createBuffer(2,len,AC.sampleRate);
  for(let c=0;c<2;c++){const d=ir.getChannelData(c); for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6);}
  rev=AC.createConvolver(); rev.buffer=ir; const rg=AC.createGain(); rg.gain.value=.45; rev.connect(rg); rg.connect(master);
  noiseBuf=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate); const nd=noiseBuf.getChannelData(0); for(let i=0;i<nd.length;i++) nd[i]=Math.random()*2-1;
  crackBuf=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate); { const cd=crackBuf.getChannelData(0); for(let i=0;i<cd.length;i++) if(Math.random()<.0016){ const a=Math.random()*.9+.1, L=20+Math.random()*120|0; for(let k=0;k<L&&i+k<cd.length;k++) cd[i+k]+=(Math.random()*2-1)*a*Math.exp(-k/(L*.25)); } }
  // ambient drone
  const t=AC.currentTime; droneG=AC.createGain(); droneG.gain.setValueAtTime(.0001,t); droneG.gain.exponentialRampToValueAtTime(.07,t+4);
  const lp=AC.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=240; lp.Q.value=3;
  for(const f of [41.2,61.8,82.6,123.5]){const o=AC.createOscillator(); o.type='sawtooth'; o.frequency.value=f*(1+Math.random()*.004); o.connect(lp); o.start();}
  const lfo=AC.createOscillator(); lfo.frequency.value=.06; const lg=AC.createGain(); lg.gain.value=130; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
  lp.connect(droneG); toOut(droneG,.7);
}
function toOut(n,wet=.3){ n.connect(master); if(wet>0){const g=AC.createGain(); g.gain.value=wet; n.connect(g); g.connect(rev);} }
function env(g,t,a,peak,d){ g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(Math.max(.0002,peak),t+a); g.gain.exponentialRampToValueAtTime(.0001,t+a+d); }
function noiseSrc(t,dur){ const s=AC.createBufferSource(); s.buffer=noiseBuf; s.loop=true; s.start(t,Math.random()*1.5); if(dur) s.stop(t+dur+.05); return s; }
function filt(type,f,q=1){ const b=AC.createBiquadFilter(); b.type=type; b.frequency.value=f; b.Q.value=q; return b; }
function osc(type,f){ const o=AC.createOscillator(); o.type=type; o.frequency.value=f; return o; }
function duck(level,dur){ if(!AC) return; const t=AC.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value,t);
  master.gain.linearRampToValueAtTime(level,t+.03); master.gain.setValueAtTime(level,t+dur); master.gain.linearRampToValueAtTime(.85,t+dur+.02); }
const NOP={stop(){}};
const SFX={
  slash(p=1,v=1){ if(!AC) return; const t=AC.currentTime;
    const n=noiseSrc(t,.35), bp=filt('bandpass',7000*p,1.1); bp.frequency.setValueAtTime(8000*p,t); bp.frequency.exponentialRampToValueAtTime(500,t+.22);
    const g=AC.createGain(); env(g,t,.006,.9*v,.24); n.connect(bp); bp.connect(g); toOut(g,.25);
    [3150,4720,6230,8100,9870].forEach((f,i)=>{const o=osc('sine',f*p*(1+Math.random()*.012)); const gg=AC.createGain();
      env(gg,t+.012,.003,.13*v/(i+1),.45+Math.random()*.4); o.connect(gg); toOut(gg,.5); o.start(t); o.stop(t+1.2);}); },
  whoosh(p=1,v=.6){ if(!AC) return; const t=AC.currentTime; const n=noiseSrc(t,.4), bp=filt('bandpass',400,2);
    bp.frequency.setValueAtTime(300*p,t); bp.frequency.exponentialRampToValueAtTime(2600*p,t+.12); bp.frequency.exponentialRampToValueAtTime(500,t+.3);
    const g=AC.createGain(); env(g,t,.05,v,.25); n.connect(bp); bp.connect(g); toOut(g,.2); },
  boom(s=1,v=1){ if(!AC) return; const t=AC.currentTime;
    const o=osc('sine',150); o.frequency.setValueAtTime(170,t); o.frequency.exponentialRampToValueAtTime(26,t+.25+.4*s);
    const g=AC.createGain(); env(g,t,.004,Math.min(1.3,(.45+.35*s)*v),.35+.6*s); o.connect(g); g.connect(dist); o.start(t); o.stop(t+2+s);
    const n=noiseSrc(t,.8+s), lp=filt('lowpass',3500); lp.frequency.setValueAtTime(4000,t); lp.frequency.exponentialRampToValueAtTime(90,t+.4+.7*s);
    const g2=AC.createGain(); env(g2,t,.003,.75*v,.45+.8*s); n.connect(lp); lp.connect(g2); toOut(g2,.55);
    const n2=noiseSrc(t,.1), hp=filt('highpass',2200), g3=AC.createGain(); env(g3,t,.001,.7*v,.07); n2.connect(hp); hp.connect(g3); toOut(g3,.2); },
  thunder(v=1){ if(!AC) return; const t=AC.currentTime;
    for(let i=0;i<5;i++){ const tt=t+Math.random()*.14; const n=noiseSrc(tt,.2), hp=filt('highpass',1600), g=AC.createGain(); env(g,tt,.001,.8*v,.09+Math.random()*.1); n.connect(hp); hp.connect(g); toOut(g,.6); }
    const n=noiseSrc(t,3.5), lp=filt('lowpass',380,1.5), g=AC.createGain(); env(g,t+.05,.08,.95*v,2.8); n.connect(lp); lp.connect(g); g.connect(dist); toOut(g,.6);
    SFX.boom(1.6,.8*v); },
  railJoint(v=.3){ if(!AC||v<=0)return;
    const t=AC.currentTime;
    for(const [delay,pitch,level] of [[0,147,.48],[.052,191,.32]]){
      const start=t+delay,wheel=osc('triangle',pitch),body=AC.createGain();
      wheel.frequency.exponentialRampToValueAtTime(pitch*.54,start+.11);
      env(body,start,.003,v*level,.18);wheel.connect(body);toOut(body,.14);
      wheel.start(start);wheel.stop(start+.21);
    }
    const grit=noiseSrc(t,.11),band=filt('bandpass',860,.8),contact=AC.createGain();
    env(contact,t,.002,.22*v,.10);grit.connect(band);band.connect(contact);toOut(contact,.10);
  },
  moltenFlow(v=.35){ if(!AC||v<=0)return;
    const t=AC.currentTime,grain=noiseSrc(t,.23);
    const body=filt('bandpass',410,.85),hiss=filt('bandpass',2180,.9);
    body.frequency.linearRampToValueAtTime(320,t+.21);
    const mix=AC.createGain(),air=AC.createGain();
    // Short overlapping grains follow the visible stream and decay immediately
    // when the ladle rights itself or the game stops advancing.
    mix.gain.setValueAtTime(.0001,t);mix.gain.linearRampToValueAtTime(.72*v,t+.05);
    mix.gain.setValueAtTime(.66*v,t+.13);mix.gain.linearRampToValueAtTime(.0001,t+.23);
    air.gain.value=.27;grain.connect(body);grain.connect(hiss);
    body.connect(mix);hiss.connect(air);air.connect(mix);toOut(mix,.16);
  },
  click(){ if(!AC) return; const t=AC.currentTime;
    [[0,2900],[.055,4300]].forEach(([d,f])=>{const o=osc('square',f), g=AC.createGain(); env(g,t+d,.001,.22,.05); const hp=filt('highpass',1500);
      o.connect(hp); hp.connect(g); toOut(g,.7); o.start(t+d); o.stop(t+d+.12);
      const o2=osc('sine',f*1.51), g2=AC.createGain(); env(g2,t+d,.001,.1,.6); o2.connect(g2); toOut(g2,.8); o2.start(t+d); o2.stop(t+d+.8);}); },
  rise(dur=1.2,v=.5){ if(!AC) return; const t=AC.currentTime;
    const o=osc('sawtooth',120), lp=filt('lowpass',600,6); o.frequency.exponentialRampToValueAtTime(1400,t+dur); lp.frequency.setValueAtTime(400,t); lp.frequency.exponentialRampToValueAtTime(6000,t+dur);
    const g=AC.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(v,t+dur); g.gain.linearRampToValueAtTime(0,t+dur+.03);
    o.connect(lp); lp.connect(g); toOut(g,.6); o.start(t); o.stop(t+dur+.1);
    const n=noiseSrc(t,dur), bp=filt('bandpass',500,4); bp.frequency.exponentialRampToValueAtTime(7000,t+dur); const g2=AC.createGain();
    g2.gain.setValueAtTime(.0001,t); g2.gain.exponentialRampToValueAtTime(v*.8,t+dur); g2.gain.linearRampToValueAtTime(0,t+dur+.03); n.connect(bp); bp.connect(g2); toOut(g2,.6); },
  shatter(v=1){ if(!AC) return; const t=AC.currentTime;
    for(let i=0;i<26;i++){ const tt=t+Math.random()*.6, o=osc('sine',rand(1800,7500)), g=AC.createGain(); env(g,tt,.001,.09*v,rand(.15,.6)); o.connect(g); toOut(g,.6); o.start(tt); o.stop(tt+.8); }
    const n=noiseSrc(t,.6), hp=filt('highpass',3000), g=AC.createGain(); env(g,t,.002,.6*v,.5); n.connect(hp); hp.connect(g); toOut(g,.5); },
  siren(dur=2){ if(!AC) return; const t=AC.currentTime;
    const o=osc('square',660), lp=filt('lowpass',2200), g=AC.createGain(); for(let k=0;k*0.28<dur;k++) o.frequency.setValueAtTime(k%2?880:620,t+k*.28);
    g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.16,t+.05); g.gain.setValueAtTime(.16,t+dur-.1); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(lp); lp.connect(g); toOut(g,.5); o.start(t); o.stop(t+dur+.05);
    const n=noiseSrc(t,dur), nl=filt('lowpass',110,2), ng=AC.createGain(); ng.gain.setValueAtTime(.0001,t); ng.gain.exponentialRampToValueAtTime(.9,t+dur*.8); ng.gain.exponentialRampToValueAtTime(.0001,t+dur);
    n.connect(nl); nl.connect(ng); ng.connect(dist); },
  bell(v=1){ if(!AC) return; const t=AC.currentTime;
    [[523,.3,3],[1054,.18,2.2],[1571,.14,1.8],[2350,.1,1.2],[3140,.06,.9]].forEach(([f,a,d])=>{ const o=osc('sine',f*(1+Math.random()*.004)), g=AC.createGain(); env(g,t,.003,a*v,d); o.connect(g); toOut(g,.8); o.start(t); o.stop(t+d+.1); }); },
  choir(dur=4){ if(!AC) return; const t=AC.currentTime; const b1=filt('bandpass',720,2.5), b2=filt('bandpass',1150,4), g=AC.createGain();
    g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.4,t+dur*.45); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    for(const f of [110,138.6,165,220,277.2]) for(const d of [-1,1]){ const o=osc('sawtooth',f*(1+d*.004)), v=osc('sine',4.5+Math.random()), vg=AC.createGain(); vg.gain.value=f*.006;
      v.connect(vg); vg.connect(o.frequency); o.connect(b1); o.connect(b2); o.start(t); o.stop(t+dur+.1); v.start(t); v.stop(t+dur+.1); }
    b1.connect(g); b2.connect(g); toOut(g,.9); },
  rumble(dur=2){ if(!AC) return; const t=AC.currentTime;
    const n=noiseSrc(t,dur+.3), lp=filt('lowpass',90,1.5), g=AC.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(1.1,t+dur); g.gain.exponentialRampToValueAtTime(.0001,t+dur+.25);
    n.connect(lp); lp.connect(g); g.connect(dist); toOut(g,.4);
    const o=osc('sine',34), og=AC.createGain(); og.gain.setValueAtTime(.0001,t); og.gain.exponentialRampToValueAtTime(.6,t+dur); og.gain.exponentialRampToValueAtTime(.0001,t+dur+.2); o.connect(og); og.connect(dist); o.start(t); o.stop(t+dur+.3); },
  charge(){ if(!AC) return NOP; const t=AC.currentTime;
    const o1=osc('sawtooth',70), o2=osc('sawtooth',70.8); [o1,o2].forEach((o,i)=>o.frequency.exponentialRampToValueAtTime(420+i*5,t+3.2));
    const lp=filt('lowpass',200,8); lp.frequency.exponentialRampToValueAtTime(3800,t+3.2);
    const n=noiseSrc(t,0), bp=filt('bandpass',300,3); bp.frequency.exponentialRampToValueAtTime(4500,t+3.2); const ng=AC.createGain(); ng.gain.value=.7;
    const g=AC.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.3,t+.3); g.gain.linearRampToValueAtTime(.55,t+3.2);
    const tr=osc('sine',6); tr.frequency.linearRampToValueAtTime(30,t+3.2); const tg=AC.createGain(); tg.gain.value=.2; tr.connect(tg); tg.connect(g.gain);
    o1.connect(lp); o2.connect(lp); lp.connect(g); n.connect(bp); bp.connect(ng); ng.connect(g); toOut(g,.35); [o1,o2,tr].forEach(o=>o.start(t));
    return {stop(){const t=AC.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(.4,t); g.gain.linearRampToValueAtTime(0,t+.06);
      [o1,o2,tr,n].forEach(o=>{try{o.stop(t+.08)}catch(e){}});}}; },
  beam(lv=1){ if(!AC) return NOP; const t=AC.currentTime;
    const os=[osc('sawtooth',55),osc('sawtooth',82.7),osc('square',41.2),osc('sawtooth',110.6)];
    const lp=filt('lowpass',1400,2); const lf=osc('sine',9); const lfg=AC.createGain(); lfg.gain.value=600; lf.connect(lfg); lfg.connect(lp.frequency);
    const n=noiseSrc(t,0), nl=filt('lowpass',2600), ng=AC.createGain(); ng.gain.value=.9;
    const n2=noiseSrc(t,0), nh=filt('highpass',6000), nh2=AC.createGain(); nh2.gain.value=.18;
    const g=AC.createGain(); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.5+.3*lv,t+.05);
    os.forEach(o=>o.connect(lp)); lp.connect(g); n.connect(nl); nl.connect(ng); ng.connect(g); n2.connect(nh); nh.connect(nh2); nh2.connect(g);
    g.connect(dist); toOut(g,.4); [...os,lf].forEach(o=>o.start(t));
    return {stop(){const t=AC.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(.6,t); g.gain.exponentialRampToValueAtTime(.0001,t+.35);
      [...os,lf,n,n2].forEach(o=>{try{o.stop(t+.4)}catch(e){}});}}; },
  fire(dur=2,v=.7){ if(!AC) return; const t=AC.currentTime;
    const n=noiseSrc(t,dur+.6), bp=filt('bandpass',520,.6), lp=filt('lowpass',1800), g=AC.createGain();
    g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.55*v,t+.25); g.gain.setValueAtTime(.55*v,t+dur); g.gain.exponentialRampToValueAtTime(.0001,t+dur+.6);
    const lf=osc('sine',3.3), lg=AC.createGain(); lg.gain.value=.25*v; lf.connect(lg); lg.connect(g.gain); lf.start(t); lf.stop(t+dur+.7);
    n.connect(bp); bp.connect(lp); lp.connect(g); toOut(g,.35);
    const r=noiseSrc(t,dur+.6), rl=filt('lowpass',140,1.2), rg=AC.createGain(); env(rg,t,.3,.9*v,dur+.3); r.connect(rl); rl.connect(rg); rg.connect(dist);
    const c=AC.createBufferSource(); c.buffer=crackBuf; c.loop=true; c.start(t,Math.random()*1.5); c.stop(t+dur+.6);
    const ch=filt('highpass',1200), cg=AC.createGain(); cg.gain.setValueAtTime(.0001,t); cg.gain.exponentialRampToValueAtTime(.7*v,t+.2); cg.gain.setValueAtTime(.7*v,t+dur); cg.gain.exponentialRampToValueAtTime(.0001,t+dur+.5);
    c.connect(ch); ch.connect(cg); toOut(cg,.2); },
  fireball(v=1){ if(!AC) return; const t=AC.currentTime; const n=noiseSrc(t,.7), bp=filt('bandpass',300,.8), g=AC.createGain();
    bp.frequency.setValueAtTime(220,t); bp.frequency.exponentialRampToValueAtTime(1400,t+.25); bp.frequency.exponentialRampToValueAtTime(400,t+.6);
    env(g,t,.04,.8*v,.55); n.connect(bp); bp.connect(g); toOut(g,.3); SFX.fire(.25,.45*v); },
  heart(v=1){ if(!AC) return; const t=AC.currentTime; for(const d of [0,.3]){ const o=osc('sine',62), g=AC.createGain(); o.frequency.setValueAtTime(62,t+d); o.frequency.exponentialRampToValueAtTime(34,t+d+.22); env(g,t+d,.012,(d?.75:1)*v,.28); o.connect(g); g.connect(dist); o.start(t+d); o.stop(t+d+.4); } },
  sub(v=1){ if(!AC) return; const t=AC.currentTime; const o=osc('sine',95), g=AC.createGain(); o.frequency.exponentialRampToValueAtTime(26,t+1.3); env(g,t,.02,1.1*v,1.5); o.connect(g); g.connect(master); o.start(t); o.stop(t+1.8); },
  roar(dur=2,v=1){ if(!AC) return; const t=AC.currentTime;
    const b1=filt('bandpass',480,2.2), b2=filt('bandpass',1150,3), g=AC.createGain();
    g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.8*v,t+.18); g.gain.exponentialRampToValueAtTime(.35*v,t+dur*.6); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    for(const f of [62,93,124]){ const o=osc('sawtooth',f*1.25); o.frequency.exponentialRampToValueAtTime(f*.8,t+dur); const vb=osc('sine',7.5), vg=AC.createGain(); vg.gain.value=f*.05; vb.connect(vg); vg.connect(o.frequency);
      o.connect(b1); o.connect(b2); o.start(t); o.stop(t+dur+.1); vb.start(t); vb.stop(t+dur+.1); }
    const n=noiseSrc(t,dur), nb=filt('bandpass',800,1.2); n.connect(nb); nb.connect(b2);
    b1.connect(g); b2.connect(g); g.connect(dist); toOut(g,.6); },
};

// ============================================================ world state
let T=0, RT=0;                 // sim time, real time
let hitstop=0, timeScale=1, slowHold=0;
let trauma=0;
const cam={x:800,y:450,z:1,fx:800,fy:450,fz:1,zp:0,ft:0,sx:0,sy:0,rot:0,roll:0,rollT:0}; const cloudHole={x:0,y:0,r:1,s:0};
const post={cut:null,ca:0,inv:0,invT:0,inkA:[1,1,1],inkB:[0,0,0],flash:0,blur:0,gray:0,grayT:0,bc:[.5,.5]};
const ov={lb:0,lbT:0,focus:0,focusT:0,dim:0,dimT:0,red:0,redT:0,dark:0};
let cutin=null, warn=null;
function cutScreen(x,y,a,amt,hold){ post.cut={x,y,a,amt,hold,t:0}; buzz(140); }
let lock=false, combo=0, comboT=0, comboPop=0, totalDmg=0, chain=0, chainT=0;
let chargeSnd=NOP;
let beam=null, beamSnd=NOP;
let started=false;
const shocks=[];
const timers=[];
function after(s,fn){ timers.push({t:s,fn}); }

// ---------- background
let mountains=[], stars=[], pebbles=[];
function genBackground(){
  mountains=[{f:.12,c:'#170e28',amp:170,base:GROUND-150},{f:.28,c:'#100a1c',amp:120,base:GROUND-70},{f:.5,c:'#09060f',amp:70,base:GROUND-18}].map(L=>{
    const ph=[rand(0,9),rand(0,9),rand(0,9)], pts=[];
    for(let x=-VW;x<=VW*2;x+=14){ const y=L.base-L.amp*(.55+.25*Math.sin(x*.0021+ph[0])+.15*Math.sin(x*.0063+ph[1])+.07*Math.sin(x*.019+ph[2])+(Math.random()-.5)*.03); pts.push([x,y]); }
    return {...L,pts};});
  stars=Array.from({length:340},()=>({x:rand(-VW*.5,VW*1.5),y:rand(-1000,GROUND-220),r:Math.random()<.08?rand(1.6,2.4):rand(.5,1.3),ph:rand(0,TAU)}));
  pebbles=Array.from({length:80},()=>({x:rand(-VW*.3,VW*1.3),y:GROUND+rand(6,150),r:rand(2,9)}));
}

// ---------- player
const PS=2.0; const BK=PS/1.55;
const POSES={
  idle:{t:.12,h:0,ra:[.35,1.1],la:[-.25,.25],rl:[.3,.05],ll:[-.25,-.05],sw:2.3},
  slash1:{t:.55,h:.2,ra:[1.3,1.0],la:[-.6,-.2],rl:[.85,.1],ll:[-.6,-.4],sw:.7},
  slash2:{t:-.15,h:-.2,ra:[2.7,2.9],la:[.3,.6],rl:[.4,0],ll:[-.4,-.2],sw:3.0},
  slash3:{t:.45,h:.1,ra:[1.65,1.6],la:[-.9,-.6],rl:[.9,.2],ll:[-.5,-.5],sw:1.62},
  slashU:{t:-.25,h:-.3,ra:[3.0,3.1],la:[.6,1.0],rl:[.2,.6],ll:[-.2,-.9],sw:3.2},
  charge:{t:.3,h:.1,ra:[-.7,.6],la:[-.55,.7],rl:[.75,.15],ll:[-.7,-.3],sw:null},
  fire:{t:.32,h:0,ra:[1.5,1.56],la:[1.4,1.52],rl:[.85,.2],ll:[-.6,-.4],sw:null},
  cast:{t:-.08,h:-.3,ra:[3.05,3.1],la:[.4,.8],rl:[.35,.05],ll:[-.3,-.1],sw:3.12},
  iaiReady:{t:.7,h:.35,ra:[.6,1.5],la:[.35,1.35],rl:[1.05,.05],ll:[-.9,-.9],sw:null},
  iaiDone:{t:.5,h:.15,ra:[1.75,1.95],la:[-1.0,-.6],rl:[1.0,.15],ll:[-.8,-.8],sw:1.85},
  sheath:{t:.2,h:.05,ra:[.7,1.6],la:[.4,1.4],rl:[.45,.05],ll:[-.4,-.1],sw:null},
  air:{t:.05,h:-.25,ra:[2.9,3.05],la:[.9,.4],rl:[1.2,-.3],ll:[.5,-.6],sw:null},
  mIdle:{t:.08,h:0,ra:[.25,.65],la:[-.2,.3],rl:[.2,.05],ll:[-.2,-.05],sw:3.1},
  mCast:{t:-.06,h:-.25,ra:[2.7,3.0],la:[.9,1.4],rl:[.3,.05],ll:[-.3,-.1],sw:3.12},
  mFwd:{t:.22,h:0,ra:[1.45,1.5],la:[-.3,.4],rl:[.65,.1],ll:[-.45,-.25],sw:2.1},
  stance:{t:.25,h:0,ra:[1.0,2.3],la:[.6,2.1],rl:[.7,.1],ll:[-.5,-.3],sw:null},
  punchR:{t:.45,h:.1,ra:[1.57,1.57],la:[.3,2.4],rl:[.9,.15],ll:[-.6,-.5],sw:null},
  punchL:{t:.45,h:.1,ra:[.2,2.3],la:[1.57,1.57],rl:[.9,.15],ll:[-.6,-.5],sw:null},
  upper:{t:-.2,h:-.3,ra:[2.8,3.1],la:[.4,1.8],rl:[.3,-.2],ll:[-.2,-.8],sw:null},
  sIdle:{t:.06,h:0,ra:[.75,2.55],la:[.55,2.45],rl:[.22,.05],ll:[-.22,-.05],sw:null},
  sCast:{t:-.1,h:-.3,ra:[2.5,2.9],la:[2.2,2.6],rl:[.38,.05],ll:[-.38,-.1],sw:null},
  sThrow:{t:.3,h:0,ra:[1.5,1.6],la:[-.4,.3],rl:[.7,.1],ll:[-.45,-.25],sw:null},
  pIdle:{t:.1,h:.05,ra:[.55,1.45],la:[.3,1.25],rl:[.28,.05],ll:[-.25,-.05],sw:null},
  pCast:{t:-.05,h:-.2,ra:[2.2,2.7],la:[1.9,2.5],rl:[.45,.05],ll:[-.4,-.15],sw:null},
  pThrow:{t:.32,h:.05,ra:[1.6,1.6],la:[-.5,.5],rl:[.8,.12],ll:[-.5,-.3],sw:null},
  pPush:{t:.28,h:0,ra:[1.5,1.55],la:[1.4,1.5],rl:[.85,.15],ll:[-.6,-.4],sw:null},
  pRaise:{t:-.12,h:-.35,ra:[2.95,3.05],la:[2.8,3.0],rl:[.4,.05],ll:[-.4,-.1],sw:null},
};
const clonePose=p=>({t:p.t,h:p.h,ra:[...p.ra],la:[...p.la],rl:[...p.rl],ll:[...p.ll],sw:p.sw??2.3,swOn:p.sw!=null});
const pl={cls:'sword',x:300,y:770,f:1,pose:clonePose(POSES.idle),target:'idle',ps:14,visible:true,aura:0,auraT:0,auraC:'#55ddff',eyeC:'#bff6ff',
  home:300,air:0,airT:0,scarf:null,coat:null,j:null,trail:[]};
function lerpPose(c,t,k){ c.t=lerp(c.t,t.t,k); c.h=lerp(c.h,t.h,k);
  for(const key of ['ra','la','rl','ll']) for(let i=0;i<2;i++) c[key][i]=lerp(c[key][i],t[key][i],k);
  if(t.sw==null) c.swOn=false; else { if(!c.swOn){c.swOn=true; c.sw=t.sw+(t.sw>1.5?.8:-.8);} c.sw=lerp(c.sw,t.sw,k); } }
function joints(p){
  const P=p.pose,f=p.f,s=PS, seg=(a,l)=>[Math.sin(a)*l*s*f,Math.cos(a)*l*s], ad=(a,b)=>[a[0]+b[0],a[1]+b[1]];
  const rk=seg(P.rl[0],40), rf=ad(rk,seg(P.rl[1],41)), lk=seg(P.ll[0],40), lf=ad(lk,seg(P.ll[1],41));
  const breath=p.target===CLASSES[p.cls].idle?Math.sin(T*2.6)*2.2:0;
  const hx=p.x, hy=p.y-Math.max(rf[1],lf[1])-p.air+breath;
  const J={hip:[hx,hy]}; J.rk=[hx+rk[0],hy+rk[1]]; J.rf=[hx+rf[0],hy+rf[1]-breath]; J.lk=[hx+lk[0],hy+lk[1]]; J.lf=[hx+lf[0],hy+lf[1]-breath];
  J.nk=[hx+Math.sin(P.t)*46*s*f, hy-Math.cos(P.t)*46*s]; const ha=P.t+P.h;
  J.hd=[J.nk[0]+Math.sin(ha)*17*s*f, J.nk[1]-Math.cos(ha)*17*s];
  const sh=[lerp(hx,J.nk[0],.92),lerp(hy,J.nk[1],.92)];
  J.re=ad(sh,seg(P.ra[0],30)); J.rh=ad(J.re,seg(P.ra[1],28)); J.le=ad(sh,seg(P.la[0],30)); J.lh=ad(J.le,seg(P.la[1],28));
  J.cb=ad(J.hip,seg(1.25,10)); J.ce=ad(J.cb,seg(-1.2,62));
  if(P.swOn){ J.sb=J.rh; J.st=ad(J.rh,seg(P.sw,p.cls==='mage'?78:80)); if(p.cls==='mage') J.sbt=ad(J.rh,seg(P.sw,-42)); }
  J.ha=ha; return J;
}
function shiftJ(J,dx,dy=0){ const o={}; for(const k in J) o[k]=Array.isArray(J[k])?[J[k][0]+dx,J[k][1]+dy]:J[k]; return o; }
function handPos(){ const J=pl.j; return [(J.rh[0]+J.lh[0])/2+8*pl.f,(J.rh[1]+J.lh[1])/2]; }
function mkChain(n){ return Array.from({length:n},()=>({x:0,y:0,px:0,py:0,init:false})); }
pl.scarf=mkChain(13); pl.coat=mkChain(7);
function updChain(ch,ax,ay,len,dt,windX,grav,flut){
  if(dt<=0) return; const d2=dt*dt;
  for(let i=0;i<ch.length;i++){ const p=ch[i]; if(!p.init){p.x=p.px=ax-i*len*pl.f; p.y=p.py=ay; p.init=true;} }
  ch[0].x=ax; ch[0].y=ay;
  for(let i=1;i<ch.length;i++){ const p=ch[i], vx=(p.x-p.px)*.95, vy=(p.y-p.py)*.95; p.px=p.x; p.py=p.y;
    p.x+=vx+(windX+Math.sin(RT*7+i*.7)*flut)*d2; p.y+=vy+(grav+Math.cos(RT*9+i)*flut*.6)*d2; }
  for(let it=0;it<3;it++) for(let i=1;i<ch.length;i++){ const a=ch[i-1], b=ch[i]; const dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy)||1, k=(d-len)/d;
    if(i===1){ b.x-=dx*k; b.y-=dy*k; } else { a.x+=dx*k*.5; a.y+=dy*k*.5; b.x-=dx*k*.5; b.y-=dy*k*.5; } }
  for(const p of ch) if(p.y>GROUND) p.y=GROUND;
}

// ---------- enemy
const CORE=[[0,-165],[88,-55],[72,78],[0,170],[-72,78],[-88,-55]];
const E={x:1100,y:490,by:490,hp:60000,max:60000,lag:60000,kx:0,vkx:0,ky:0,vky:0,flash:0,dead:true,respawn:1e9,lift:0,liftT:0,cracks:[],split:null,rot:0,form:1};

// ============================================================ particles
const parts=[]; const MAXP=COARSE?2000:3200;
function add(p){ if(parts.length>=MAXP && p.k!=='text' && p.k!=='stamp') return p; if(p.max==null) p.max=p.life; p.age=0;
  if(p.k==='spark'||(p.k==='glow'&&p.r<34&&p.tx==null)){ const z=Math.random(); if(z<.45){ p.zb=true; if(p.k==='glow'){ p.r*=.75; p.a*=.8; } } else if(z>.9&&p.k==='glow'){ p.r*=2.4; p.a*=.45; } }
  parts.push(p); return p; }
function spark(x,y,a,spd,o={}){ return add({k:'spark',x,y,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd,life:o.life??rand(.2,.5),c:o.c||'#ffe4a0',w:o.w??2.5,len:o.len??.035,drag:o.drag??.04,g:o.g??500}); }
function gl0(x,y,r,c,life,o={}){ const a0=o.a??1; return add({k:'glow',x,y,r,c,life,vx:o.vx||0,vy:o.vy||0,grow:o.grow||0,a:gl&&r>60?a0*.5:a0,drag:o.drag??1,g:o.g||0,tx:o.tx,ty:o.ty,sway:o.sway}); }
function ring(x,y,vr,c,life,o={}){ return add({k:'ring',x,y,r:o.r0||8,vr,c,life,w:(o.w||5)*(gl&&(o.w||5)>10?.65:1),sy:o.sy||1,dec:o.dec??.06}); }
function light(x,y,r,c,life,a=.6){ return add({k:'light',x,y,r,c,life,a}); }
function flare(x,y,w,h,c,life){ return add({k:'flare',x,y,w,h,c,life}); }
function smoke(x,y,r,o={}){ return add({k:'smoke',x,y,r,vx:o.vx??rand(-60,60),vy:o.vy??rand(-90,-20),grow:o.grow??rand(30,80),life:o.life??rand(1.2,2.4),a:o.a??.5,c:o.c||'34,28,44',v:Math.random()*4|0,rot:rand(0,TAU),vr:rand(-.35,.35)}); }
function debris(x,y,o={}){ const n=5+(Math.random()*3|0), pts=[]; for(let i=0;i<n;i++){const a=i/n*TAU+rand(-.3,.3); pts.push([Math.cos(a)*rand(.5,1),Math.sin(a)*rand(.5,1)]);}
  return add({k:'deb',x,y,vx:o.vx??rand(-400,400),vy:o.vy??rand(-900,-300),rot:rand(0,TAU),vr:rand(-12,12),s:o.s??rand(4,14),pts,life:o.life??rand(1.5,3),crystal:!!o.crystal,g:o.g??1500}); }
function fissure(x,len,c){ const sides=[]; for(const d of [-1,1]){ const pts=[[x,GROUND+2]]; let y=GROUND+2;
    for(let k=22;k<len;k+=rand(14,30)){ y=clamp(y+rand(-6,6),GROUND,GROUND+16); pts.push([x+d*k,y]); } sides.push(pts); }
  add({k:'fiss',sides,life:3.2,c}); ring(x,GROUND,len*2.2,c,.5,{w:6,sy:.12}); }
function shock(x,y,s=1,spd=1.1){ shocks.push({x,y,r:0,s,life:.7,max:.7,spd}); if(shocks.length>4) shocks.shift(); }
function stamp(txt,o={}){ const sz=o.size??.42; return add({k:'stamp',txt,x:o.x??.5,y:o.y??.45,size:sz>.3?sz*.6:sz,life:o.life??1.1,c:o.c||'#ff1d3d',sub:o.sub}); }
let lastTxt=0;
let dmgN=0;
function dmgText(x,y,d,crit){ if((lock&&d<100000&&RT-lastTxt<.26)||(!crit&&d<3000&&RT-lastTxt<.12)) return; lastTxt=RT; dmgN=(dmgN+1)%6; add({k:'text',x:x+rand(-110,110),y:y-dmgN*34+60,vy:-140,life:1.1,txt:d.toLocaleString(),crit}); }

// ============================================================ volumetric fire / plasma emitters (drawn by the WebGL fire pass)
const fires=[]; const PALHEX=['#ff7a2a','#55ddff','#b48cff','#3dffb0','#ff3355','#ffd84a'];
function fire(o){ const f=Object.assign({x:0,y:0,r:40,i:1,type:0,pal:0,life:1,fin:.1,fade:.3,vx:0,vy:0,vd:1,gr:0,drag:1,age:0},o);
  if(f.x2==null){ f.x2=f.x; f.y2=f.y; } if(f.r2==null) f.r2=f.r; fires.push(f); return f; }
function rel(f){ if(f){ f.hold=false; f.life=Math.min(f.life,f.fade); } }
function fireI(f){ return f.i*Math.min(1,f.age/f.fin)*clamp(f.life/f.fade,0,1); }
function updFires(dt){ for(let i=fires.length-1;i>=0;i--){ const f=fires[i]; f.age+=dt; if(!f.hold) f.life-=dt;
    f.x+=f.vx*dt; f.y+=f.vy*dt; f.x2+=f.vx*dt; f.y2+=f.vy*dt;
    if(f.vd!==1){ const d=Math.pow(f.vd,dt); f.vx*=d; f.vy*=d; }
    if(f.gr){ f.r+=f.gr*dt; f.r2+=f.gr*dt; f.gr*=Math.pow(f.drag,dt); }
    if(f.upd) f.upd(f,dt);
    if(gl&&dt>0&&f.pal===0&&Math.random()<Math.min(.9,fireI(f)*Math.max(f.r,f.r2)/90)*.6){ const u=Math.random(), ex=lerp(f.x,f.x2,u)+rand(-f.r,f.r)*.6, ey=lerp(f.y,f.y2,u)-rand(0,f.r);
      add({k:'spark',x:ex,y:ey,vx:rand(-90,90),vy:-rand(120,420),life:rand(.6,1.5),c:pick(['#ffb347','#ffd28a','#ff7a2a']),w:rand(1.2,2.6),len:.018,drag:.5,g:-60}); }
    if(f.life<=0){ f.dead=true; fires.splice(i,1); if(f.onEnd) f.onEnd(f); } } }
function palOf(c){ const [r,g,b]=rgbOf(c); if(r>.8&&g<.75&&b<.4) return 0; let bi=1,bd=9;
  for(let k=1;k<PALHEX.length;k++){ const q=rgbOf(PALHEX[k]), d=(q[0]-r)**2+(q[1]-g)**2+(q[2]-b)**2; if(d<bd){bd=d;bi=k;} } return bi; }
function fireBurst(x,y,s=1,pal=0){ const sq=Math.sqrt(s);
  fire({x,y,r:45*s,gr:380*s,drag:.08,i:1,type:pal?2:1,pal,life:.6*sq,fin:.03,fade:.5*sq});
  for(let k=0;k<4;k++){ const a=rand(0,TAU); fire({x:x+Math.cos(a)*60*s,y:y+Math.sin(a)*40*s,r:34*s,gr:230*s,drag:.15,i:.95,type:pal?2:0,pal,life:rand(1,1.5)*sq,fin:.06,fade:.9*sq,vx:Math.cos(a)*160*s,vy:-rand(140,280)*s,vd:.5}); } }

// ============================================================ image assets — painted sprites replace the procedural shapes; anything whose file is missing keeps its procedural fallback
const SPR={}, ASSET_V='g11';   // bump when sprite files are regenerated, so a cached old image is never drawn with new frame numbers
// The deployed archive contains each original WebP verbatim. A file remains
// individually accessible at its original URL if a pack or image cannot load.
const publicSpriteArchive = (() => {
  const base = new URL('../assets/sprite-archive/', document.currentScript.src);
  const files = [["sprites-a27ed3ff2dfee46b.bin",5231918,"sha256-on7T/y3+5Gt03+WXHhReGPb1CJnhMcBYQ14+I3f5h1E="],["sprites-932759bc27390d28.bin",5222724,"sha256-kydZvCc5DSiVbNACxSxszD210QKGdhXrqn43/ZA8ucI="],["sprites-ce12b868d9aa2f71.bin",5230128,"sha256-zhK4aNmqL3E5o0QxsOHAoFG/nBK/g0/g1r02JVIvtk4="],["sprites-78b41dcecd9d28ed.bin",5227430,"sha256-eLQdzs2dKO13RMeFt81i5KhIJw/+5ExVxfXjStvUTDs="],["sprites-db1a05751201d65e.bin",5216024,"sha256-2xoFdRIB1l5UO1HhRRSzjspDZv6ntNik+ejrcAzMWU8="],["sprites-ab4192cf6fcab209.bin",5210454,"sha256-q0GSz2/KsgnE1xj16a8QOUkjgigBmmlVehtSQ7Ro5tg="],["sprites-d15db93345ba4e50.bin",3951034,"sha256-0V25M0W6TlBNaHfJ8c0fZC+vvErGM88uUDH2IL1BoeU="]];
  const entries = {"enemy_archer_attack01":[0,0,26574],"enemy_archer_attack02":[0,26574,25780],"enemy_archer_attack03":[0,52354,27228],"enemy_archer_attack04":[0,79582,27950],"enemy_archer_attack05":[0,107532,27856],"enemy_archer_attack06":[0,135388,29270],"enemy_archer_attack07":[0,164658,29714],"enemy_archer_attack08":[0,194372,27556],"enemy_archer_attack09":[0,221928,27342],"enemy_archer_attack10":[0,249270,26572],"enemy_archer_hurt01":[0,275842,37688],"enemy_archer_hurt02":[0,313530,40836],"enemy_archer_hurt03":[0,354366,42864],"enemy_archer_hurt04":[0,397230,40576],"enemy_archer_hurt05":[0,437806,38840],"enemy_archer_hurt06":[0,476646,37530],"enemy_archer_walk01":[0,514176,28650],"enemy_archer_walk02":[0,542826,28156],"enemy_archer_walk03":[0,570982,29518],"enemy_archer_walk04":[0,600500,30778],"enemy_archer_walk05":[0,631278,31668],"enemy_archer_walk06":[0,662946,32824],"enemy_archer_walk07":[0,695770,33712],"enemy_archer_walk08":[0,729482,31992],"enemy_archer_walk09":[0,761474,30054],"enemy_brute_attack01":[0,791528,40498],"enemy_brute_attack02":[0,832026,35200],"enemy_brute_attack03":[0,867226,32412],"enemy_brute_attack04":[0,899638,31122],"enemy_brute_attack05":[0,930760,31756],"enemy_brute_attack06":[0,962516,31150],"enemy_brute_attack07":[0,993666,36604],"enemy_brute_attack08":[0,1030270,37632],"enemy_brute_attack09":[0,1067902,37500],"enemy_brute_attack10":[0,1105402,41104],"enemy_brute_hurt01":[0,1146506,68508],"enemy_brute_hurt02":[0,1215014,62338],"enemy_brute_hurt03":[0,1277352,60878],"enemy_brute_hurt04":[0,1338230,64498],"enemy_brute_hurt05":[0,1402728,67320],"enemy_brute_hurt06":[0,1470048,67462],"enemy_brute_walk01":[0,1537510,42874],"enemy_brute_walk02":[0,1580384,38748],"enemy_brute_walk03":[0,1619132,38738],"enemy_brute_walk04":[0,1657870,40792],"enemy_brute_walk05":[0,1698662,40114],"enemy_brute_walk06":[0,1738776,39918],"enemy_brute_walk07":[0,1778694,38608],"enemy_brute_walk08":[0,1817302,37086],"enemy_brute_walk09":[0,1854388,42956],"enemy_shard_attack01":[0,1897344,34538],"enemy_shard_attack02":[0,1931882,34332],"enemy_shard_attack03":[0,1966214,33400],"enemy_shard_attack04":[0,1999614,33284],"enemy_shard_attack05":[0,2032898,30512],"enemy_shard_attack06":[0,2063410,31436],"enemy_shard_attack07":[0,2094846,29022],"enemy_shard_attack08":[0,2123868,31818],"enemy_shard_attack09":[0,2155686,33266],"enemy_shard_attack10":[0,2188952,33394],"enemy_shard_hurt01":[0,2222346,38254],"enemy_shard_hurt02":[0,2260600,40302],"enemy_shard_hurt03":[0,2300902,43800],"enemy_shard_hurt04":[0,2344702,42896],"enemy_shard_hurt05":[0,2387598,41224],"enemy_shard_hurt06":[0,2428822,37438],"enemy_shard_walk01":[0,2466260,35346],"enemy_shard_walk02":[0,2501606,34902],"enemy_shard_walk03":[0,2536508,32184],"enemy_shard_walk04":[0,2568692,33962],"enemy_shard_walk05":[0,2602654,35106],"enemy_shard_walk06":[0,2637760,34520],"enemy_shard_walk07":[0,2672280,34736],"enemy_shard_walk08":[0,2707016,33264],"enemy_shard_walk09":[0,2740280,33436],"fist_a":[0,2773716,72888],"fist_b":[0,2846604,98716],"fist_c":[0,2945320,84634],"fist_cut1":[0,3029954,215060],"fist_cut2":[0,3245014,127974],"fist_d":[0,3372988,69438],"fist_e":[0,3442426,87984],"fist_gb01":[0,3530410,21560],"fist_gb02":[0,3551970,21382],"fist_gb03":[0,3573352,22412],"fist_gb04":[0,3595764,19818],"fist_gb05":[0,3615582,21126],"fist_gb06":[0,3636708,20692],"fist_gb07":[0,3657400,22390],"fist_gb08":[0,3679790,21834],"fist_gb09":[0,3701624,21598],"fist_gb10":[0,3723222,20834],"fist_gb11":[0,3744056,19818],"fist_gb12":[0,3763874,21796],"fist_gb13":[0,3785670,22278],"fist_gb14":[0,3807948,20756],"fist_gh01":[0,3828704,40730],"fist_gh02":[0,3869434,38348],"fist_gh03":[0,3907782,38142],"fist_gh04":[0,3945924,36998],"fist_gh05":[0,3982922,39536],"fist_gh06":[0,4022458,38826],"fist_gh07":[0,4061284,40276],"fist_gh08":[0,4101560,40444],"fist_gi01":[0,4142004,26236],"fist_gi02":[0,4168240,26364],"fist_gi03":[0,4194604,26534],"fist_gi04":[0,4221138,26846],"fist_gi05":[0,4247984,27062],"fist_gi06":[0,4275046,26706],"fist_gi07":[0,4301752,26270],"fist_gi08":[0,4328022,26658],"fist_gi09":[0,4354680,26640],"fist_gi10":[0,4381320,26374],"fist_gi11":[0,4407694,26734],"fist_gi12":[0,4434428,26446],"fist_gr01":[0,4460874,30986],"fist_gr02":[0,4491860,24490],"fist_gr03":[0,4516350,26896],"fist_gr04":[0,4543246,23788],"fist_gr05":[0,4567034,24612],"fist_gr06":[0,4591646,25848],"fist_gr07":[0,4617494,24098],"fist_gr08":[0,4641592,23008],"fist_gr09":[0,4664600,23406],"fist_gr10":[0,4688006,26438],"fist_gr11":[0,4714444,23256],"fist_gx01":[0,4737700,23936],"fist_gx02":[0,4761636,23432],"fist_gx03":[0,4785068,22010],"fist_gx04":[0,4807078,21234],"fist_gx05":[0,4828312,21272],"fist_gx06":[0,4849584,21388],"fist_gx07":[0,4870972,20400],"fist_gx08":[0,4891372,22566],"fist_gx09":[0,4913938,22734],"fist_gx10":[0,4936672,22712],"fist_gx11":[0,4959384,23164],"fist_gx12":[0,4982548,23476],"fist_gx13":[0,5006024,23378],"fist_gx14":[0,5029402,22884],"fist_gy01":[0,5052286,20694],"fist_gy02":[0,5072980,19960],"fist_gy03":[0,5092940,19500],"fist_gy04":[0,5112440,20724],"fist_gy05":[0,5133164,20750],"fist_gy06":[0,5153914,18862],"fist_gy07":[0,5172776,19396],"fist_gy08":[0,5192172,20100],"fist_gy09":[0,5212272,19646],"fist_gy10":[1,0,20430],"fist_gy11":[1,20430,20166],"fist_gy12":[1,40596,19656],"fist_gy13":[1,60252,20592],"fist_gy14":[1,80844,19720],"fist_gy15":[1,100564,20380],"fist_gy16":[1,120944,20394],"mage_a":[1,141338,71364],"mage_b":[1,212702,84638],"mage_c":[1,297340,90136],"mage_cut1":[1,387476,209044],"mage_cut2":[1,596520,177964],"mage_d":[1,774484,58804],"mage_e":[1,833288,73098],"mage_gb01":[1,906386,20082],"mage_gb02":[1,926468,19940],"mage_gb03":[1,946408,20838],"mage_gb04":[1,967246,21956],"mage_gb05":[1,989202,23192],"mage_gb06":[1,1012394,24180],"mage_gb07":[1,1036574,24370],"mage_gb08":[1,1060944,23702],"mage_gb09":[1,1084646,25770],"mage_gb10":[1,1110416,23990],"mage_gb11":[1,1134406,21644],"mage_gb12":[1,1156050,20824],"mage_gh01":[1,1176874,31060],"mage_gh02":[1,1207934,33466],"mage_gh03":[1,1241400,36110],"mage_gh04":[1,1277510,36680],"mage_gh05":[1,1314190,39212],"mage_gh06":[1,1353402,35878],"mage_gh07":[1,1389280,33366],"mage_gh08":[1,1422646,31672],"mage_gi01":[1,1454318,22078],"mage_gi02":[1,1476396,22352],"mage_gi03":[1,1498748,22898],"mage_gi04":[1,1521646,23284],"mage_gi05":[1,1544930,24048],"mage_gi06":[1,1568978,24218],"mage_gi07":[1,1593196,23660],"mage_gi08":[1,1616856,22910],"mage_gi09":[1,1639766,23278],"mage_gi10":[1,1663044,22804],"mage_gi11":[1,1685848,22010],"mage_gi12":[1,1707858,21822],"mage_gr01":[1,1729680,23108],"mage_gr02":[1,1752788,24940],"mage_gr03":[1,1777728,24212],"mage_gr04":[1,1801940,24952],"mage_gr05":[1,1826892,25514],"mage_gr06":[1,1852406,24480],"mage_gr07":[1,1876886,22354],"mage_gr08":[1,1899240,25078],"mage_gr09":[1,1924318,24570],"mage_gr10":[1,1948888,24164],"mage_gr11":[1,1973052,24018],"mage_gx01":[1,1997070,16150],"mage_gx02":[1,2013220,16812],"mage_gx03":[1,2030032,17168],"mage_gx04":[1,2047200,18044],"mage_gx05":[1,2065244,19516],"mage_gx06":[1,2084760,19286],"mage_gx07":[1,2104046,18898],"mage_gx08":[1,2122944,19146],"mage_gx09":[1,2142090,20408],"mage_gx10":[1,2162498,20046],"mage_gx11":[1,2182544,19728],"mage_gx12":[1,2202272,18974],"mage_gx13":[1,2221246,18742],"mage_gx14":[1,2239988,16752],"mage_gy01":[1,2256740,15282],"mage_gy02":[1,2272022,15732],"mage_gy03":[1,2287754,17092],"mage_gy04":[1,2304846,17918],"mage_gy05":[1,2322764,18898],"mage_gy06":[1,2341662,20438],"mage_gy07":[1,2362100,20836],"mage_gy08":[1,2382936,19946],"mage_gy09":[1,2402882,20034],"mage_gy10":[1,2422916,19540],"mage_gy11":[1,2442456,19818],"mage_gy12":[1,2462274,19168],"mage_gy13":[1,2481442,18222],"mage_gy14":[1,2499664,18716],"pyro_a":[1,2518380,62582],"pyro_b":[1,2580962,84982],"pyro_c":[1,2665944,92746],"pyro_cut1":[1,2758690,199262],"pyro_cut2":[1,2957952,204802],"pyro_d":[1,3162754,92322],"pyro_e":[1,3255076,68470],"pyro_gb01":[1,3323546,27156],"pyro_gb02":[1,3350702,27016],"pyro_gb03":[1,3377718,27672],"pyro_gb04":[1,3405390,27902],"pyro_gb05":[1,3433292,30488],"pyro_gb06":[1,3463780,31884],"pyro_gb07":[1,3495664,32474],"pyro_gb08":[1,3528138,31328],"pyro_gb09":[1,3559466,30950],"pyro_gb10":[1,3590416,28998],"pyro_gb11":[1,3619414,26636],"pyro_gb12":[1,3646050,26226],"pyro_gh01":[1,3672276,30376],"pyro_gh02":[1,3702652,32906],"pyro_gh03":[1,3735558,37296],"pyro_gh04":[1,3772854,35950],"pyro_gh05":[1,3808804,34926],"pyro_gh06":[1,3843730,33188],"pyro_gh07":[1,3876918,31408],"pyro_gh08":[1,3908326,30670],"pyro_gi01":[1,3938996,21422],"pyro_gi02":[1,3960418,21966],"pyro_gi03":[1,3982384,22272],"pyro_gi04":[1,4004656,23290],"pyro_gi05":[1,4027946,23846],"pyro_gi06":[1,4051792,23848],"pyro_gi07":[1,4075640,23578],"pyro_gi08":[1,4099218,22118],"pyro_gi09":[1,4121336,21802],"pyro_gi10":[1,4143138,21412],"pyro_gi11":[1,4164550,21248],"pyro_gi12":[1,4185798,21432],"pyro_gr01":[1,4207230,20622],"pyro_gr02":[1,4227852,22726],"pyro_gr03":[1,4250578,23042],"pyro_gr04":[1,4273620,22942],"pyro_gr05":[1,4296562,23650],"pyro_gr06":[1,4320212,24140],"pyro_gr07":[1,4344352,22934],"pyro_gr08":[1,4367286,23818],"pyro_gr09":[1,4391104,24142],"pyro_gr10":[1,4415246,22930],"pyro_gr11":[1,4438176,22258],"pyro_gx01":[1,4460434,17514],"pyro_gx02":[1,4477948,17808],"pyro_gx03":[1,4495756,17328],"pyro_gx04":[1,4513084,16584],"pyro_gx05":[1,4529668,17290],"pyro_gx06":[1,4546958,19648],"pyro_gx07":[1,4566606,19906],"pyro_gx08":[1,4586512,22434],"pyro_gx09":[1,4608946,21586],"pyro_gx10":[1,4630532,20732],"pyro_gx11":[1,4651264,21196],"pyro_gx12":[1,4672460,19674],"pyro_gx13":[1,4692134,19266],"pyro_gx14":[1,4711400,18892],"pyro_gy01":[1,4730292,16696],"pyro_gy02":[1,4746988,16922],"pyro_gy03":[1,4763910,15766],"pyro_gy04":[1,4779676,15388],"pyro_gy05":[1,4795064,18462],"pyro_gy06":[1,4813526,19354],"pyro_gy07":[1,4832880,20730],"pyro_gy08":[1,4853610,20642],"pyro_gy09":[1,4874252,21696],"pyro_gy10":[1,4895948,21840],"pyro_gy11":[1,4917788,22418],"pyro_gy12":[1,4940206,21272],"pyro_gy13":[1,4961478,20202],"pyro_gy14":[1,4981680,19546],"shaman_a":[1,5001226,61010],"shaman_b":[1,5062236,81408],"shaman_c":[1,5143644,79080],"shaman_cut1":[2,0,174916],"shaman_cut2":[2,174916,174756],"shaman_d":[2,349672,90474],"shaman_e":[2,440146,58428],"shaman_gb01":[2,498574,19860],"shaman_gb02":[2,518434,19728],"shaman_gb03":[2,538162,22126],"shaman_gb04":[2,560288,22590],"shaman_gb05":[2,582878,22462],"shaman_gb06":[2,605340,22280],"shaman_gb07":[2,627620,21148],"shaman_gb08":[2,648768,21332],"shaman_gb09":[2,670100,21000],"shaman_gb10":[2,691100,20376],"shaman_gb11":[2,711476,19298],"shaman_gb12":[2,730774,19536],"shaman_gh01":[2,750310,26668],"shaman_gh02":[2,776978,29556],"shaman_gh03":[2,806534,33936],"shaman_gh04":[2,840470,32358],"shaman_gh05":[2,872828,30446],"shaman_gh06":[2,903274,28666],"shaman_gh07":[2,931940,27528],"shaman_gh08":[2,959468,26914],"shaman_gi01":[2,986382,20210],"shaman_gi02":[2,1006592,20502],"shaman_gi03":[2,1027094,20982],"shaman_gi04":[2,1048076,21500],"shaman_gi05":[2,1069576,22288],"shaman_gi06":[2,1091864,22724],"shaman_gi07":[2,1114588,22030],"shaman_gi08":[2,1136618,20696],"shaman_gi09":[2,1157314,20364],"shaman_gi10":[2,1177678,20248],"shaman_gi11":[2,1197926,20278],"shaman_gi12":[2,1218204,20394],"shaman_gr01":[2,1238598,19790],"shaman_gr02":[2,1258388,22244],"shaman_gr03":[2,1280632,21878],"shaman_gr04":[2,1302510,22444],"shaman_gr05":[2,1324954,23410],"shaman_gr06":[2,1348364,21946],"shaman_gr07":[2,1370310,22330],"shaman_gr08":[2,1392640,22194],"shaman_gr09":[2,1414834,22118],"shaman_gr10":[2,1436952,22632],"shaman_gr11":[2,1459584,21080],"shaman_gx01":[2,1480664,16664],"shaman_gx02":[2,1497328,16890],"shaman_gx03":[2,1514218,17508],"shaman_gx04":[2,1531726,17332],"shaman_gx05":[2,1549058,18410],"shaman_gx06":[2,1567468,17956],"shaman_gx07":[2,1585424,17814],"shaman_gx08":[2,1603238,17996],"shaman_gx09":[2,1621234,18128],"shaman_gx10":[2,1639362,19094],"shaman_gx11":[2,1658456,18434],"shaman_gx12":[2,1676890,18142],"shaman_gx13":[2,1695032,18532],"shaman_gx14":[2,1713564,17852],"shaman_gy01":[2,1731416,16538],"shaman_gy02":[2,1747954,16694],"shaman_gy03":[2,1764648,15670],"shaman_gy04":[2,1780318,15356],"shaman_gy05":[2,1795674,15194],"shaman_gy06":[2,1810868,16660],"shaman_gy07":[2,1827528,18852],"shaman_gy08":[2,1846380,21590],"shaman_gy09":[2,1867970,21758],"shaman_gy10":[2,1889728,21612],"shaman_gy11":[2,1911340,20894],"shaman_gy12":[2,1932234,20092],"shaman_gy13":[2,1952326,19052],"shaman_gy14":[2,1971378,17930],"sword_a":[2,1989308,83360],"sword_b":[2,2072668,56258],"sword_c":[2,2128926,100262],"sword_cut1":[2,2229188,167508],"sword_cut2":[2,2396696,148720],"sword_d":[2,2545416,81142],"sword_e":[2,2626558,89626],"sword_gc01":[2,2716184,25944],"sword_gc02":[2,2742128,22960],"sword_gc03":[2,2765088,21928],"sword_gc04":[2,2787016,21676],"sword_gc05":[2,2808692,23548],"sword_gc06":[2,2832240,24088],"sword_gc07":[2,2856328,24012],"sword_gc08":[2,2880340,23586],"sword_gc09":[2,2903926,24186],"sword_gc10":[2,2928112,23808],"sword_gc11":[2,2951920,23662],"sword_gc12":[2,2975582,25842],"sword_gh01":[2,3001424,37214],"sword_gh02":[2,3038638,37790],"sword_gh03":[2,3076428,39244],"sword_gh04":[2,3115672,36076],"sword_gh05":[2,3151748,36634],"sword_gh06":[2,3188382,34702],"sword_gh07":[2,3223084,36424],"sword_gh08":[2,3259508,37562],"sword_gi01":[2,3297070,23102],"sword_gi02":[2,3320172,23750],"sword_gi03":[2,3343922,24396],"sword_gi04":[2,3368318,24114],"sword_gi05":[2,3392432,24476],"sword_gi06":[2,3416908,23676],"sword_gi07":[2,3440584,24116],"sword_gi08":[2,3464700,23400],"sword_gi09":[2,3488100,23586],"sword_gi10":[2,3511686,23810],"sword_gi11":[2,3535496,23638],"sword_gi12":[2,3559134,23720],"sword_gj01":[2,3582854,26024],"sword_gj02":[2,3608878,23456],"sword_gj03":[2,3632334,21876],"sword_gj04":[2,3654210,23284],"sword_gj05":[2,3677494,22046],"sword_gj06":[2,3699540,19256],"sword_gj07":[2,3718796,18210],"sword_gj08":[2,3737006,17960],"sword_gj09":[2,3754966,20804],"sword_gj10":[2,3775770,23178],"sword_gj11":[2,3798948,23912],"sword_gj12":[2,3822860,25428],"sword_gk01":[2,3848288,23908],"sword_gk02":[2,3872196,25138],"sword_gk03":[2,3897334,24968],"sword_gk04":[2,3922302,23812],"sword_gk05":[2,3946114,25494],"sword_gk06":[2,3971608,24898],"sword_gk07":[2,3996506,24736],"sword_gk08":[2,4021242,24612],"sword_gk09":[2,4045854,24456],"sword_gk10":[2,4070310,24518],"sword_gk11":[2,4094828,24672],"sword_gk12":[2,4119500,24380],"sword_gm01":[2,4143880,20894],"sword_gm02":[2,4164774,21004],"sword_gm03":[2,4185778,19910],"sword_gm04":[2,4205688,19254],"sword_gm05":[2,4224942,17402],"sword_gm06":[2,4242344,17774],"sword_gm07":[2,4260118,18270],"sword_gm08":[2,4278388,17008],"sword_gm09":[2,4295396,16452],"sword_gm10":[2,4311848,18084],"sword_gm11":[2,4329932,17136],"sword_gm12":[2,4347068,17376],"sword_gm13":[2,4364444,18594],"sword_gm14":[2,4383038,19136],"sword_gm15":[2,4402174,19526],"sword_gm16":[2,4421700,20746],"sword_gp01":[2,4442446,19584],"sword_gp02":[2,4462030,18170],"sword_gp03":[2,4480200,17452],"sword_gp04":[2,4497652,18722],"sword_gp05":[2,4516374,18966],"sword_gp06":[2,4535340,16426],"sword_gp07":[2,4551766,15852],"sword_gp08":[2,4567618,17202],"sword_gp09":[2,4584820,19312],"sword_gp10":[2,4604132,19750],"sword_gp11":[2,4623882,20318],"sword_gp12":[2,4644200,20004],"sword_gp13":[2,4664204,20180],"sword_gp14":[2,4684384,19910],"sword_gr01":[2,4704294,24202],"sword_gr02":[2,4728496,24488],"sword_gr03":[2,4752984,23010],"sword_gr04":[2,4775994,23578],"sword_gr05":[2,4799572,23932],"sword_gr06":[2,4823504,22104],"sword_gr07":[2,4845608,23052],"sword_gr08":[2,4868660,22834],"sword_gr09":[2,4891494,22072],"sword_gr10":[2,4913566,25336],"sword_gr11":[2,4938902,24560],"sword_gs01":[2,4963462,25676],"sword_gs02":[2,4989138,25762],"sword_gs03":[2,5014900,25518],"sword_gs04":[2,5040418,26412],"sword_gs05":[2,5066830,26438],"sword_gs06":[2,5093268,25604],"sword_gs07":[2,5118872,27850],"sword_gs08":[2,5146722,27284],"sword_gs09":[2,5174006,28776],"sword_gs10":[2,5202782,27346],"sword_gs11":[3,0,26870],"sword_gs12":[3,26870,26652],"sword_gt01":[3,53522,28224],"sword_gt02":[3,81746,26672],"sword_gt03":[3,108418,25902],"sword_gt04":[3,134320,25326],"sword_gt05":[3,159646,24948],"sword_gt06":[3,184594,27338],"sword_gt07":[3,211932,27190],"sword_gt08":[3,239122,27110],"sword_gt09":[3,266232,27052],"sword_gt10":[3,293284,27914],"sword_gt11":[3,321198,26928],"sword_gt12":[3,348126,28626],"sword_gu01":[3,376752,16458],"sword_gu02":[3,393210,17846],"sword_gu03":[3,411056,17498],"sword_gu04":[3,428554,19172],"sword_gu05":[3,447726,18208],"sword_gu06":[3,465934,18922],"sword_gu07":[3,484856,18106],"sword_gu08":[3,502962,17864],"sword_gu09":[3,520826,18352],"sword_gu10":[3,539178,18490],"sword_gu11":[3,557668,18874],"sword_gu12":[3,576542,16898],"sword_gu13":[3,593440,17098],"sword_gu14":[3,610538,17248],"sword_gw01":[3,627786,21656],"sword_gw02":[3,649442,21364],"sword_gw03":[3,670806,21766],"sword_gw04":[3,692572,21618],"sword_gw05":[3,714190,23006],"sword_gw06":[3,737196,22932],"sword_gw07":[3,760128,22066],"sword_gw08":[3,782194,21756],"sword_gw09":[3,803950,22620],"sword_gw10":[3,826570,22516],"sword_gw11":[3,849086,22618],"sword_gw12":[3,871704,22564],"sword_m01":[3,894268,77130],"sword_m02":[3,971398,73828],"sword_m03":[3,1045226,70864],"sword_m04":[3,1116090,71426],"sword_m05":[3,1187516,95034],"sword_m06":[3,1282550,79470],"sword_m07":[3,1362020,80638],"sword_m08":[3,1442658,74498],"sword_m09":[3,1517156,85810],"sword_m10":[3,1602966,85396],"sword_m11":[3,1688362,83846],"sword_m12":[3,1772208,81822],"sword_m13":[3,1854030,65804],"sword_m14":[3,1919834,64474],"sword_m15":[3,1984308,59470],"sword_m16":[3,2043778,65304],"sword_s01":[3,2109082,84720],"sword_s02":[3,2193802,85692],"sword_s03":[3,2279494,93038],"sword_s04":[3,2372532,93108],"sword_s05":[3,2465640,93596],"sword_s06":[3,2559236,83628],"sword_s07":[3,2642864,89056],"sword_s08":[3,2731920,80990],"sword_s09":[3,2812910,85974],"sword_s10":[3,2898884,86180],"sword_s11":[3,2985064,82010],"sword_s12":[3,3067074,84364],"vfx_cleave01":[3,3151438,3680],"vfx_cleave02":[3,3155118,32660],"vfx_cleave03":[3,3187778,48152],"vfx_cleave04":[3,3235930,44642],"vfx_cleave05":[3,3280572,40324],"vfx_cleave06":[3,3320896,27210],"vfx_cleave07":[3,3348106,17990],"vfx_cleave08":[3,3366096,8820],"vfx_colossal01":[3,3374916,35418],"vfx_colossal02":[3,3410334,38972],"vfx_colossal03":[3,3449306,45928],"vfx_colossal04":[3,3495234,51470],"vfx_colossal05":[3,3546704,51100],"vfx_colossal06":[3,3597804,48592],"vfx_colossal07":[3,3646396,38708],"vfx_colossal08":[3,3685104,36180],"vfx_fist_beam01":[3,3721284,38408],"vfx_fist_beam02":[3,3759692,38538],"vfx_fist_beam03":[3,3798230,41372],"vfx_fist_beam04":[3,3839602,41922],"vfx_fist_beam05":[3,3881524,45100],"vfx_fist_beam06":[3,3926624,41862],"vfx_fist_beam07":[3,3968486,42316],"vfx_fist_beam08":[3,4010802,39232],"vfx_fist_impact01":[3,4050034,7418],"vfx_fist_impact02":[3,4057452,22706],"vfx_fist_impact03":[3,4080158,46208],"vfx_fist_impact04":[3,4126366,66618],"vfx_fist_impact05":[3,4192984,58132],"vfx_fist_impact06":[3,4251116,37138],"vfx_fist_impact07":[3,4288254,17998],"vfx_fist_impact08":[3,4306252,6590],"vfx_fx_fist_aura01":[3,4312842,17358],"vfx_fx_fist_aura02":[3,4330200,20888],"vfx_fx_fist_aura03":[3,4351088,23356],"vfx_fx_fist_aura04":[3,4374444,26230],"vfx_fx_fist_aura05":[3,4400674,28936],"vfx_fx_fist_aura06":[3,4429610,33058],"vfx_fx_fist_aura07":[3,4462668,30530],"vfx_fx_fist_aura08":[3,4493198,25808],"vfx_fx_fist_aura09":[3,4519006,25738],"vfx_fx_fist_aura10":[3,4544744,24238],"vfx_fx_fist_aura11":[3,4568982,19678],"vfx_fx_fist_aura12":[3,4588660,17788],"vfx_fx_fist_barrage01":[3,4606448,10040],"vfx_fx_fist_barrage02":[3,4616488,21500],"vfx_fx_fist_barrage03":[3,4637988,39824],"vfx_fx_fist_barrage04":[3,4677812,56728],"vfx_fx_fist_barrage05":[3,4734540,66774],"vfx_fx_fist_barrage06":[3,4801314,73146],"vfx_fx_fist_barrage07":[3,4874460,70534],"vfx_fx_fist_barrage08":[3,4944994,66632],"vfx_fx_fist_barrage09":[3,5011626,71982],"vfx_fx_fist_barrage10":[3,5083608,59488],"vfx_fx_fist_barrage11":[3,5143096,33840],"vfx_fx_fist_barrage12":[3,5176936,21418],"vfx_fx_fist_kiball01":[3,5198354,29076],"vfx_fx_fist_kiball02":[4,0,29510],"vfx_fx_fist_kiball03":[4,29510,31402],"vfx_fx_fist_kiball04":[4,60912,33392],"vfx_fx_fist_kiball05":[4,94304,33528],"vfx_fx_fist_kiball06":[4,127832,35066],"vfx_fx_fist_kiball07":[4,162898,37014],"vfx_fx_fist_kiball08":[4,199912,34900],"vfx_fx_fist_kiball09":[4,234812,34916],"vfx_fx_fist_kiball10":[4,269728,33334],"vfx_fx_fist_kiball11":[4,303062,29952],"vfx_fx_fist_kiball12":[4,333014,29816],"vfx_fx_fist_shock01":[4,362830,3170],"vfx_fx_fist_shock02":[4,366000,6588],"vfx_fx_fist_shock03":[4,372588,12962],"vfx_fx_fist_shock04":[4,385550,20468],"vfx_fx_fist_shock05":[4,406018,36604],"vfx_fx_fist_shock06":[4,442622,48472],"vfx_fx_fist_shock07":[4,491094,56324],"vfx_fx_fist_shock08":[4,547418,59398],"vfx_fx_fist_shock09":[4,606816,58256],"vfx_fx_fist_shock10":[4,665072,35452],"vfx_fx_fist_shock11":[4,700524,18650],"vfx_fx_fist_shock12":[4,719174,10936],"vfx_fx_fist_sunblast01":[4,730110,11424],"vfx_fx_fist_sunblast02":[4,741534,19748],"vfx_fx_fist_sunblast03":[4,761282,30338],"vfx_fx_fist_sunblast04":[4,791620,35550],"vfx_fx_fist_sunblast05":[4,827170,32314],"vfx_fx_fist_sunblast06":[4,859484,39732],"vfx_fx_fist_sunblast07":[4,899216,43672],"vfx_fx_fist_sunblast08":[4,942888,45718],"vfx_fx_fist_sunblast09":[4,988606,42530],"vfx_fx_fist_sunblast10":[4,1031136,48476],"vfx_fx_fist_sunblast11":[4,1079612,52420],"vfx_fx_fist_sunblast12":[4,1132032,53326],"vfx_fx_fist_sunblast13":[4,1185358,51534],"vfx_fx_fist_sunblast14":[4,1236892,42532],"vfx_fx_fist_tornado01":[4,1279424,32220],"vfx_fx_fist_tornado02":[4,1311644,35868],"vfx_fx_fist_tornado03":[4,1347512,39164],"vfx_fx_fist_tornado04":[4,1386676,41204],"vfx_fx_fist_tornado05":[4,1427880,42734],"vfx_fx_fist_tornado06":[4,1470614,49006],"vfx_fx_fist_tornado07":[4,1519620,49358],"vfx_fx_fist_tornado08":[4,1568978,50868],"vfx_fx_fist_tornado09":[4,1619846,51412],"vfx_fx_fist_tornado10":[4,1671258,49192],"vfx_fx_fist_tornado11":[4,1720450,41908],"vfx_fx_fist_tornado12":[4,1762358,36532],"vfx_fx_mage_field01":[4,1798890,50258],"vfx_fx_mage_field02":[4,1849148,51734],"vfx_fx_mage_field03":[4,1900882,53058],"vfx_fx_mage_field04":[4,1953940,55350],"vfx_fx_mage_field05":[4,2009290,59052],"vfx_fx_mage_field06":[4,2068342,55626],"vfx_fx_mage_field07":[4,2123968,52076],"vfx_fx_mage_field08":[4,2176044,51776],"vfx_fx_mage_field09":[4,2227820,52400],"vfx_fx_mage_field10":[4,2280220,51150],"vfx_fx_mage_field11":[4,2331370,51514],"vfx_fx_mage_field12":[4,2382884,50064],"vfx_fx_mage_megabolt01":[4,2432948,4824],"vfx_fx_mage_megabolt02":[4,2437772,16340],"vfx_fx_mage_megabolt03":[4,2454112,24074],"vfx_fx_mage_megabolt04":[4,2478186,31436],"vfx_fx_mage_megabolt05":[4,2509622,24492],"vfx_fx_mage_megabolt06":[4,2534114,12114],"vfx_fx_mage_megabolt07":[4,2546228,28756],"vfx_fx_mage_megabolt08":[4,2574984,36820],"vfx_fx_mage_megabolt09":[4,2611804,32726],"vfx_fx_mage_megabolt10":[4,2644530,33548],"vfx_fx_mage_megabolt11":[4,2678078,30764],"vfx_fx_mage_megabolt12":[4,2708842,27876],"vfx_fx_mage_megabolt13":[4,2736718,17224],"vfx_fx_mage_megabolt14":[4,2753942,6196],"vfx_fx_mage_meteor01":[4,2760138,5340],"vfx_fx_mage_meteor02":[4,2765478,16428],"vfx_fx_mage_meteor03":[4,2781906,24040],"vfx_fx_mage_meteor04":[4,2805946,22008],"vfx_fx_mage_meteor05":[4,2827954,26388],"vfx_fx_mage_meteor06":[4,2854342,28688],"vfx_fx_mage_meteor07":[4,2883030,14808],"vfx_fx_mage_meteor08":[4,2897838,22010],"vfx_fx_mage_meteor09":[4,2919848,32928],"vfx_fx_mage_meteor10":[4,2952776,43484],"vfx_fx_mage_meteor11":[4,2996260,50110],"vfx_fx_mage_meteor12":[4,3046370,49734],"vfx_fx_mage_meteor13":[4,3096104,47100],"vfx_fx_mage_meteor14":[4,3143204,33222],"vfx_fx_mage_nova01":[4,3176426,4838],"vfx_fx_mage_nova02":[4,3181264,10478],"vfx_fx_mage_nova03":[4,3191742,17576],"vfx_fx_mage_nova04":[4,3209318,24552],"vfx_fx_mage_nova05":[4,3233870,46880],"vfx_fx_mage_nova06":[4,3280750,63396],"vfx_fx_mage_nova07":[4,3344146,74856],"vfx_fx_mage_nova08":[4,3419002,78884],"vfx_fx_mage_nova09":[4,3497886,76960],"vfx_fx_mage_nova10":[4,3574846,62444],"vfx_fx_mage_nova11":[4,3637290,31662],"vfx_fx_mage_nova12":[4,3668952,16742],"vfx_fx_mage_orb01":[4,3685694,41680],"vfx_fx_mage_orb02":[4,3727374,43608],"vfx_fx_mage_orb03":[4,3770982,44634],"vfx_fx_mage_orb04":[4,3815616,43334],"vfx_fx_mage_orb05":[4,3858950,40916],"vfx_fx_mage_orb06":[4,3899866,43510],"vfx_fx_mage_orb07":[4,3943376,45886],"vfx_fx_mage_orb08":[4,3989262,43876],"vfx_fx_mage_orb09":[4,4033138,44386],"vfx_fx_mage_orb10":[4,4077524,43684],"vfx_fx_mage_orb11":[4,4121208,42784],"vfx_fx_mage_orb12":[4,4163992,41600],"vfx_fx_mage_star01":[4,4205592,3586],"vfx_fx_mage_star02":[4,4209178,5848],"vfx_fx_mage_star03":[4,4215026,8870],"vfx_fx_mage_star04":[4,4223896,12204],"vfx_fx_mage_star05":[4,4236100,17004],"vfx_fx_mage_star06":[4,4253104,22268],"vfx_fx_mage_star07":[4,4275372,39752],"vfx_fx_mage_star08":[4,4315124,46430],"vfx_fx_mage_star09":[4,4361554,43070],"vfx_fx_mage_star10":[4,4404624,29026],"vfx_fx_mage_star11":[4,4433650,12200],"vfx_fx_mage_star12":[4,4445850,4304],"vfx_fx_mage_vortex01":[4,4450154,19744],"vfx_fx_mage_vortex02":[4,4469898,23454],"vfx_fx_mage_vortex03":[4,4493352,30236],"vfx_fx_mage_vortex04":[4,4523588,31744],"vfx_fx_mage_vortex05":[4,4555332,33218],"vfx_fx_mage_vortex06":[4,4588550,35064],"vfx_fx_mage_vortex07":[4,4623614,36018],"vfx_fx_mage_vortex08":[4,4659632,34872],"vfx_fx_mage_vortex09":[4,4694504,35552],"vfx_fx_mage_vortex10":[4,4730056,34474],"vfx_fx_mage_vortex11":[4,4764530,34914],"vfx_fx_mage_vortex12":[4,4799444,33400],"vfx_fx_mage_vortex13":[4,4832844,32364],"vfx_fx_mage_vortex14":[4,4865208,29854],"vfx_fx_mage_vortex15":[4,4895062,25222],"vfx_fx_mage_vortex16":[4,4920284,24886],"vfx_fx_pyro_breath01":[4,4945170,8582],"vfx_fx_pyro_breath02":[4,4953752,14308],"vfx_fx_pyro_breath03":[4,4968060,18790],"vfx_fx_pyro_breath04":[4,4986850,27740],"vfx_fx_pyro_breath05":[4,5014590,30486],"vfx_fx_pyro_breath06":[4,5045076,40802],"vfx_fx_pyro_breath07":[4,5085878,44424],"vfx_fx_pyro_breath08":[4,5130302,44262],"vfx_fx_pyro_breath09":[4,5174564,41460],"vfx_fx_pyro_breath10":[5,0,34720],"vfx_fx_pyro_breath11":[5,34720,20348],"vfx_fx_pyro_breath12":[5,55068,13752],"vfx_fx_pyro_dragon01":[5,68820,28838],"vfx_fx_pyro_dragon02":[5,97658,33596],"vfx_fx_pyro_dragon03":[5,131254,34070],"vfx_fx_pyro_dragon04":[5,165324,35736],"vfx_fx_pyro_dragon05":[5,201060,35766],"vfx_fx_pyro_dragon06":[5,236826,36220],"vfx_fx_pyro_dragon07":[5,273046,35640],"vfx_fx_pyro_dragon08":[5,308686,34868],"vfx_fx_pyro_dragon09":[5,343554,34676],"vfx_fx_pyro_dragon10":[5,378230,32710],"vfx_fx_pyro_dragon11":[5,410940,30996],"vfx_fx_pyro_dragon12":[5,441936,33518],"vfx_fx_pyro_nova01":[5,475454,5328],"vfx_fx_pyro_nova02":[5,480782,9800],"vfx_fx_pyro_nova03":[5,490582,17172],"vfx_fx_pyro_nova04":[5,507754,27074],"vfx_fx_pyro_nova05":[5,534828,35080],"vfx_fx_pyro_nova06":[5,569908,37624],"vfx_fx_pyro_nova07":[5,607532,49154],"vfx_fx_pyro_nova08":[5,656686,49682],"vfx_fx_pyro_nova09":[5,706368,51666],"vfx_fx_pyro_nova10":[5,758034,48246],"vfx_fx_pyro_nova11":[5,806280,43448],"vfx_fx_pyro_nova12":[5,849728,31690],"vfx_fx_pyro_nova13":[5,881418,29690],"vfx_fx_pyro_nova14":[5,911108,15142],"vfx_fx_pyro_pillar01":[5,926250,7402],"vfx_fx_pyro_pillar02":[5,933652,14402],"vfx_fx_pyro_pillar03":[5,948054,21802],"vfx_fx_pyro_pillar04":[5,969856,30278],"vfx_fx_pyro_pillar05":[5,1000134,34108],"vfx_fx_pyro_pillar06":[5,1034242,39836],"vfx_fx_pyro_pillar07":[5,1074078,55086],"vfx_fx_pyro_pillar08":[5,1129164,59452],"vfx_fx_pyro_pillar09":[5,1188616,57726],"vfx_fx_pyro_pillar10":[5,1246342,41592],"vfx_fx_pyro_pillar11":[5,1287934,26476],"vfx_fx_pyro_pillar12":[5,1314410,15304],"vfx_fx_pyro_ring01":[5,1329714,4990],"vfx_fx_pyro_ring02":[5,1334704,10858],"vfx_fx_pyro_ring03":[5,1345562,20328],"vfx_fx_pyro_ring04":[5,1365890,31762],"vfx_fx_pyro_ring05":[5,1397652,49038],"vfx_fx_pyro_ring06":[5,1446690,57620],"vfx_fx_pyro_ring07":[5,1504310,50686],"vfx_fx_pyro_ring08":[5,1554996,36594],"vfx_fx_pyro_ring09":[5,1591590,29500],"vfx_fx_pyro_ring10":[5,1621090,15674],"vfx_fx_pyro_ring11":[5,1636764,7372],"vfx_fx_pyro_ring12":[5,1644136,2322],"vfx_fx_pyro_tornado01":[5,1646458,30790],"vfx_fx_pyro_tornado02":[5,1677248,36292],"vfx_fx_pyro_tornado03":[5,1713540,45666],"vfx_fx_pyro_tornado04":[5,1759206,50092],"vfx_fx_pyro_tornado05":[5,1809298,50280],"vfx_fx_pyro_tornado06":[5,1859578,52266],"vfx_fx_pyro_tornado07":[5,1911844,51574],"vfx_fx_pyro_tornado08":[5,1963418,54656],"vfx_fx_pyro_tornado09":[5,2018074,53916],"vfx_fx_pyro_tornado10":[5,2071990,47396],"vfx_fx_pyro_tornado11":[5,2119386,43054],"vfx_fx_pyro_tornado12":[5,2162440,37768],"vfx_fx_shaman_palm01":[5,2200208,6126],"vfx_fx_shaman_palm02":[5,2206334,9748],"vfx_fx_shaman_palm03":[5,2216082,16064],"vfx_fx_shaman_palm04":[5,2232146,25254],"vfx_fx_shaman_palm05":[5,2257400,32454],"vfx_fx_shaman_palm06":[5,2289854,36188],"vfx_fx_shaman_palm07":[5,2326042,29680],"vfx_fx_shaman_palm08":[5,2355722,37342],"vfx_fx_shaman_palm09":[5,2393064,41274],"vfx_fx_shaman_palm10":[5,2434338,44102],"vfx_fx_shaman_palm11":[5,2478440,42812],"vfx_fx_shaman_palm12":[5,2521252,35612],"vfx_fx_shaman_palm13":[5,2556864,33812],"vfx_fx_shaman_palm14":[5,2590676,23766],"vfx_fx_shaman_rock01":[5,2614442,7154],"vfx_fx_shaman_rock02":[5,2621596,11826],"vfx_fx_shaman_rock03":[5,2633422,15840],"vfx_fx_shaman_rock04":[5,2649262,20982],"vfx_fx_shaman_rock05":[5,2670244,24510],"vfx_fx_shaman_rock06":[5,2694754,28674],"vfx_fx_shaman_rock07":[5,2723428,36632],"vfx_fx_shaman_rock08":[5,2760060,43124],"vfx_fx_shaman_rock09":[5,2803184,33118],"vfx_fx_shaman_rock10":[5,2836302,12436],"vfx_fx_shaman_rock11":[5,2848738,4732],"vfx_fx_shaman_rock12":[5,2853470,1614],"vfx_fx_shaman_seal01":[5,2855084,52426],"vfx_fx_shaman_seal02":[5,2907510,51844],"vfx_fx_shaman_seal03":[5,2959354,50242],"vfx_fx_shaman_seal04":[5,3009596,49908],"vfx_fx_shaman_seal05":[5,3059504,49720],"vfx_fx_shaman_seal06":[5,3109224,50084],"vfx_fx_shaman_seal07":[5,3159308,50520],"vfx_fx_shaman_seal08":[5,3209828,49786],"vfx_fx_shaman_seal09":[5,3259614,49756],"vfx_fx_shaman_seal10":[5,3309370,51492],"vfx_fx_shaman_seal11":[5,3360862,51134],"vfx_fx_shaman_seal12":[5,3411996,50234],"vfx_fx_shaman_seal13":[5,3462230,49864],"vfx_fx_shaman_seal14":[5,3512094,50464],"vfx_fx_shaman_seal15":[5,3562558,50526],"vfx_fx_shaman_seal16":[5,3613084,50446],"vfx_fx_shaman_spike01":[5,3663530,3812],"vfx_fx_shaman_spike02":[5,3667342,12278],"vfx_fx_shaman_spike03":[5,3679620,19560],"vfx_fx_shaman_spike04":[5,3699180,30124],"vfx_fx_shaman_spike05":[5,3729304,34890],"vfx_fx_shaman_spike06":[5,3764194,40954],"vfx_fx_shaman_spike07":[5,3805148,40370],"vfx_fx_shaman_spike08":[5,3845518,36966],"vfx_fx_shaman_spike09":[5,3882484,38076],"vfx_fx_shaman_spike10":[5,3920560,28050],"vfx_fx_shaman_spike11":[5,3948610,15766],"vfx_fx_shaman_spike12":[5,3964376,8444],"vfx_fx_shaman_wisp01":[5,3972820,12736],"vfx_fx_shaman_wisp02":[5,3985556,14578],"vfx_fx_shaman_wisp03":[5,4000134,16450],"vfx_fx_shaman_wisp04":[5,4016584,16628],"vfx_fx_shaman_wisp05":[5,4033212,17466],"vfx_fx_shaman_wisp06":[5,4050678,18516],"vfx_fx_shaman_wisp07":[5,4069194,21280],"vfx_fx_shaman_wisp08":[5,4090474,22120],"vfx_fx_shaman_wisp09":[5,4112594,20818],"vfx_fx_shaman_wisp10":[5,4133412,17018],"vfx_fx_shaman_wisp11":[5,4150430,16118],"vfx_fx_shaman_wisp12":[5,4166548,15176],"vfx_fx_shaman_wolf01":[5,4181724,29366],"vfx_fx_shaman_wolf02":[5,4211090,30088],"vfx_fx_shaman_wolf03":[5,4241178,32178],"vfx_fx_shaman_wolf04":[5,4273356,32080],"vfx_fx_shaman_wolf05":[5,4305436,31364],"vfx_fx_shaman_wolf06":[5,4336800,30510],"vfx_fx_shaman_wolf07":[5,4367310,31308],"vfx_fx_shaman_wolf08":[5,4398618,32404],"vfx_fx_shaman_wolf09":[5,4431022,33192],"vfx_fx_shaman_wolf10":[5,4464214,30358],"vfx_fx_shaman_wolf11":[5,4494572,29768],"vfx_fx_shaman_wolf12":[5,4524340,29864],"vfx_goldsword01":[5,4554204,30682],"vfx_goldsword02":[5,4584886,33492],"vfx_goldsword03":[5,4618378,34048],"vfx_goldsword04":[5,4652426,35854],"vfx_goldsword05":[5,4688280,37566],"vfx_goldsword06":[5,4725846,34158],"vfx_goldsword07":[5,4760004,29962],"vfx_goldsword08":[5,4789966,28516],"vfx_impact01":[5,4818482,3290],"vfx_impact02":[5,4821772,25758],"vfx_impact03":[5,4847530,46556],"vfx_impact04":[5,4894086,42094],"vfx_impact05":[5,4936180,34938],"vfx_impact06":[5,4971118,18556],"vfx_impact07":[5,4989674,5812],"vfx_impact08":[5,4995486,2620],"vfx_mage_bolt01":[5,4998106,36300],"vfx_mage_bolt02":[5,5034406,35088],"vfx_mage_bolt03":[5,5069494,35502],"vfx_mage_bolt04":[5,5104996,35568],"vfx_mage_bolt05":[5,5140564,35090],"vfx_mage_bolt06":[5,5175654,34800],"vfx_mage_bolt07":[6,0,34254],"vfx_mage_bolt08":[6,34254,36094],"vfx_mage_lightning01":[6,70348,15772],"vfx_mage_lightning02":[6,86120,49280],"vfx_mage_lightning03":[6,135400,66560],"vfx_mage_lightning04":[6,201960,45052],"vfx_mage_lightning05":[6,247012,29040],"vfx_mage_lightning06":[6,276052,11184],"vfx_mage_lightning07":[6,287236,4854],"vfx_mage_lightning08":[6,292090,1366],"vfx_pyro_explosion01":[6,293456,14204],"vfx_pyro_explosion02":[6,307660,23478],"vfx_pyro_explosion03":[6,331138,37412],"vfx_pyro_explosion04":[6,368550,55824],"vfx_pyro_explosion05":[6,424374,56288],"vfx_pyro_explosion06":[6,480662,36620],"vfx_pyro_explosion07":[6,517282,20436],"vfx_pyro_explosion08":[6,537718,7820],"vfx_pyro_fireball01":[6,545538,25222],"vfx_pyro_fireball02":[6,570760,27864],"vfx_pyro_fireball03":[6,598624,30098],"vfx_pyro_fireball04":[6,628722,31998],"vfx_pyro_fireball05":[6,660720,30604],"vfx_pyro_fireball06":[6,691324,28238],"vfx_pyro_fireball07":[6,719562,27162],"vfx_pyro_fireball08":[6,746724,26030],"vfx_shaman_burst01":[6,772754,14800],"vfx_shaman_burst02":[6,787554,46656],"vfx_shaman_burst03":[6,834210,59922],"vfx_shaman_burst04":[6,894132,91392],"vfx_shaman_burst05":[6,985524,89648],"vfx_shaman_burst06":[6,1075172,54278],"vfx_shaman_burst07":[6,1129450,26858],"vfx_shaman_burst08":[6,1156308,9592],"vfx_shaman_talisman01":[6,1165900,24646],"vfx_shaman_talisman02":[6,1190546,28860],"vfx_shaman_talisman03":[6,1219406,29000],"vfx_shaman_talisman04":[6,1248406,29062],"vfx_shaman_talisman05":[6,1277468,28304],"vfx_shaman_talisman06":[6,1305772,27384],"vfx_shaman_talisman07":[6,1333156,24342],"vfx_shaman_talisman08":[6,1357498,24346],"vfx_slash01":[6,1381844,3868],"vfx_slash02":[6,1385712,10968],"vfx_slash03":[6,1396680,19958],"vfx_slash04":[6,1416638,26646],"vfx_slash05":[6,1443284,30310],"vfx_slash06":[6,1473594,31140],"vfx_slash07":[6,1504734,20382],"vfx_slash08":[6,1525116,12376],"vfx_slash09":[6,1537492,6856],"vfx_slash10":[6,1544348,3056],"vfx_td_circle01":[6,1547404,69402],"vfx_td_circle02":[6,1616806,69144],"vfx_td_circle03":[6,1685950,68946],"vfx_td_circle04":[6,1754896,68924],"vfx_td_circle05":[6,1823820,69646],"vfx_td_circle06":[6,1893466,71046],"vfx_td_circle07":[6,1964512,71050],"vfx_td_circle08":[6,2035562,70868],"vfx_td_circle09":[6,2106430,71034],"vfx_td_circle10":[6,2177464,70936],"vfx_td_circle11":[6,2248400,71374],"vfx_td_circle12":[6,2319774,70426],"vfx_td_circle13":[6,2390200,70590],"vfx_td_circle14":[6,2460790,69962],"vfx_td_circle15":[6,2530752,69928],"vfx_td_circle16":[6,2600680,69924],"vfx_td_colossal01":[6,2670604,8144],"vfx_td_colossal02":[6,2678748,13262],"vfx_td_colossal03":[6,2692010,24162],"vfx_td_colossal04":[6,2716172,34414],"vfx_td_colossal05":[6,2750586,44482],"vfx_td_colossal06":[6,2795068,46888],"vfx_td_colossal07":[6,2841956,53222],"vfx_td_colossal08":[6,2895178,47860],"vfx_td_colossal09":[6,2943038,49860],"vfx_td_colossal10":[6,2992898,52258],"vfx_td_colossal11":[6,3045156,52862],"vfx_td_colossal12":[6,3098018,49078],"vfx_td_colossal13":[6,3147096,40456],"vfx_td_colossal14":[6,3187552,32170],"vfx_td_cutline01":[6,3219722,832],"vfx_td_cutline02":[6,3220554,2448],"vfx_td_cutline03":[6,3223002,3458],"vfx_td_cutline04":[6,3226460,7406],"vfx_td_cutline05":[6,3233866,18706],"vfx_td_cutline06":[6,3252572,27782],"vfx_td_cutline07":[6,3280354,30764],"vfx_td_cutline08":[6,3311118,35446],"vfx_td_cutline09":[6,3346564,30446],"vfx_td_cutline10":[6,3377010,21368],"vfx_td_cutline11":[6,3398378,12456],"vfx_td_cutline12":[6,3410834,5150],"vfx_td_swordfall01":[6,3415984,3258],"vfx_td_swordfall02":[6,3419242,8022],"vfx_td_swordfall03":[6,3427264,9706],"vfx_td_swordfall04":[6,3436970,13588],"vfx_td_swordfall05":[6,3450558,31442],"vfx_td_swordfall06":[6,3482000,27480],"vfx_td_swordfall07":[6,3509480,30482],"vfx_td_swordfall08":[6,3539962,22262],"vfx_td_swordfall09":[6,3562224,17692],"vfx_td_swordfall10":[6,3579916,12558],"vfx_td_swordfall11":[6,3592474,10692],"vfx_td_swordfall12":[6,3603166,6824],"vfx_td_zeroburst01":[6,3609990,1344],"vfx_td_zeroburst02":[6,3611334,4514],"vfx_td_zeroburst03":[6,3615848,13064],"vfx_td_zeroburst04":[6,3628912,28474],"vfx_td_zeroburst05":[6,3657386,47668],"vfx_td_zeroburst06":[6,3705054,59656],"vfx_td_zeroburst07":[6,3764710,63936],"vfx_td_zeroburst08":[6,3828646,48698],"vfx_td_zeroburst09":[6,3877344,39750],"vfx_td_zeroburst10":[6,3917094,21018],"vfx_td_zeroburst11":[6,3938112,9552],"vfx_td_zeroburst12":[6,3947664,3370]};
  const downloads = new Map();
  const fallbackQueue = [];
  let activeFallbacks = 0;

  function startFallbacks() {
    while (activeFallbacks < 4 && fallbackQueue.length) {
      const {im, src} = fallbackQueue.shift();
      activeFallbacks++;
      const done = () => {
        im.removeEventListener('load', done);
        im.removeEventListener('error', done);
        activeFallbacks--;
        startFallbacks();
      };
      im.addEventListener('load', done);
      im.addEventListener('error', done);
      im.src = src;
    }
  }

  function fallback(im, src) {
    fallbackQueue.push({im, src});
    startFallbacks();
  }

  function fetchPack(index) {
    if (!downloads.has(index)) {
      const [file, size, integrity] = files[index];
      const promise = fetch(new URL(file, base), {integrity})
        .then(response => {
          if (!response.ok) throw new Error(String(response.status));
          return response.blob();
        })
        .then(blob => {
          if (blob.size !== size) throw new Error('Incomplete sprite archive');
          return blob;
        });
      downloads.set(index, promise);
    }
    return downloads.get(index);
  }

  return function load(im, name, src, custom) {
    const entry = !custom && Object.hasOwn(entries, name) && entries[name];
    if (!entry) {
      im.src = src;
      return;
    }
    const [index, start, length] = entry;
    fetchPack(index).then(blob => {
      const url = URL.createObjectURL(blob.slice(start, start + length, 'image/webp'));
      function finish(event) {
        im.removeEventListener('load', finish);
        im.removeEventListener('error', finish);
        URL.revokeObjectURL(url);
        if (event.type === 'error') fallback(im, src);
      }
      im.addEventListener('load', finish);
      im.addEventListener('error', finish);
      im.src = url;
    }).catch(() => fallback(im, src));
  };
})();

function loadSpr(name,o){ const im=new Image(), s=SPR[name]=Object.assign({im,ok:false},o); im.onload=()=>{ s.ok=true; s.w=im.naturalWidth; s.h=im.naturalHeight; }; publicSpriteArchive(im,name,s.src||'assets/'+name+'.webp?v='+(s.version||ASSET_V),s.src); return s; }
const spr=n=>SPR[n]&&SPR[n].ok?SPR[n]:null;
// grey stone variant of the meteor painting, used for the falling boulders
function rockSpr(){ const m=spr('meteor'); if(!m) return null; if(!SPR.rock){ const cv=document.createElement('canvas'); cv.width=m.w; cv.height=m.h; const g=cv.getContext('2d'); g.filter='grayscale(1) brightness(.62) contrast(1.15)'; g.drawImage(m.im,0,0); SPR.rock={im:cv,ok:true,w:m.w,h:m.h}; } return SPR.rock; }
const litC=document.createElement('canvas'), litX=litC.getContext('2d');
// strongest scene light at a world point: sprites are washed with its colour so they sit in the same light as the effects
function lightAt(x,y){ let best=null, bs=.1; for(const L of LIGHTS){ const v=L[3]/(1+((L[0]-x)**2+(L[1]-y)**2)/(L[2]*L[2])); if(v>bs){ bs=v; best=L; } } return best?{c:best[4],a:Math.min(1,bs),dx:best[0]-x,dy:best[1]-y}:null; }
// draw a sprite about the current origin on the scene layer, punch its silhouette out of the additive layer (so particles drawn earlier pass behind it), then add the light wash
function drawSpr(s,w,h,o={}){ const im=s.im, x=-w*(o.ax??.5), y=-h*(o.ay??.5), al=o.a??1;
  ctx.globalAlpha=al; ctx.drawImage(im,x,y,w,h); ctx.globalAlpha=1;
  fx.globalCompositeOperation='destination-out'; fx.globalAlpha=al*(o.cut??1); fx.drawImage(im,x,y,w,h); fx.globalAlpha=1; fx.globalCompositeOperation='lighter';
  const L=o.light; if(L&&L.a>.05){ const cw=litC.width=Math.min(s.w,320), ch=litC.height=Math.max(1,Math.round(cw*s.h/s.w)); litX.drawImage(im,0,0,cw,ch); litX.globalCompositeOperation='source-in';
    const l=Math.hypot(L.dx,L.dy)||1, gx=cw/2+L.dx/l*cw*.7, gy=ch/2+L.dy/l*ch*.7, gr=litX.createRadialGradient(gx,gy,0,gx,gy,Math.max(cw,ch)*1.15); gr.addColorStop(0,hexA(L.c,.95)); gr.addColorStop(1,hexA(L.c,0)); litX.fillStyle=gr; litX.fillRect(0,0,cw,ch); litX.globalCompositeOperation='source-over';
    fx.globalAlpha=Math.min(.75,L.a*(o.lk??.6))*al; fx.drawImage(litC,x,y,w,h); fx.globalAlpha=1; } }
function sprGlow(s,x,y,rot,w,h,al,o={}){ fx.save(); fx.translate(x,y); if(rot) fx.rotate(rot); fx.globalAlpha=al; fx.drawImage(s.im,-w*(o.ax??.5),-h*(o.ay??.5),w,h); fx.restore(); fx.globalAlpha=1; }
function sprAt(s,x,y,rot,w,h,o={}){ for(const G of [ctx,fx]){ G.save(); G.translate(x,y); if(rot) G.rotate(rot); if(o.sx||o.sy) G.scale(o.sx||1,o.sy||1); } drawSpr(s,w,h,o); ctx.restore(); fx.restore(); }
// ChatGPT-animated effect sprites (black-background GIFs turned into glow frames by _gen/vfx_export.py: brightness = alpha). Played additively on the fx layer.
// ring = the circle the slash crescent sweeps along on its brightest frame (_gen/vfx_fit.py), so it can be laid on a painted blade swing.
const VFX={slash:{n:10,ms:50,w:392,h:383,cx:.5,cy:.488,ring:{cx:.47,cy:.432,r:.424,a0:-.59,a1:2.42}},
  impact:{n:8,ms:50,w:437,h:427,cx:.498,cy:.5},
  cleave:{n:8,ms:60,w:396,h:438,cx:.494,cy:.5},
  goldsword:{n:8,ms:80,w:429,h:182,cx:.488,cy:.541},   // looping: blade to the right
  colossal:{n:8,ms:80,w:286,h:439,cx:.502,cy:.5},      // looping: point down
  mage_bolt:{n:8,ms:60,w:421,h:194,cx:.93,cy:.508},     // looping: head (pivot) on the right, tail to the left
  mage_lightning:{n:8,ms:50,w:362,h:439,cx:.497,cy:.96},   // pivot at the bottom flash
  fist_impact:{n:8,ms:50,w:439,h:435,cx:.5,cy:.505},
  fist_beam:{n:8,ms:60,w:439,h:213,cx:.5,cy:.523},       // looping, tiles end to end along the beam
  shaman_talisman:{n:8,ms:70,w:423,h:214,cx:.75,cy:.484}, // looping: the paper (pivot) to the right, its trail to the left
  shaman_burst:{n:8,ms:50,w:439,h:439,cx:.5,cy:.5},
  pyro_fireball:{n:8,ms:60,w:373,h:247,cx:.88,cy:.55},   // looping: the hot head (pivot) on the right
  pyro_explosion:{n:8,ms:60,w:438,h:408,cx:.5,cy:.56}};
for(const [k,v] of Object.entries(VFX)){ v.f=[]; for(let i=1;i<=v.n;i++) v.f.push(loadSpr('vfx_'+k+String(i).padStart(2,'0'),{})); }
function vfx(name,x,y,o={}){ const v=VFX[name]; if(!v||!v.f[0].ok) return null; const fd=o.fd??v.ms/1000;
  return add({k:'vfx',name,x,y,rot:o.rot||0,sc:o.sc||1,sx:o.sx??1,sy:o.sy??1,wy:o.wy??1,px:o.px??v.cx,py:o.py??v.cy,fd,life:o.life??fd*v.n,hue:o.hue||0,a:o.a??1,zb:o.zb,follow:o.follow,loop:o.loop}); }
// the slash crescent laid on a swing {x,y,r,a0,a1}: pivot on the swing's centre, radius matched, the crescent's start on the swing's start,
// mirrored for a counter-clockwise swing; wy squashes it in world space (a horizontal cut seen from the side)
function vfxSwing(B,o={}){ const v=VFX.slash, R=v.ring, d=Math.sign(B.a1-B.a0)||1;   // the crescent starts where the swing starts; whatever it has beyond the swing runs on past the end, as follow-through
  return vfx('slash',B.x,B.y,{px:R.cx,py:R.cy,sc:(B.r*(o.k??1.3))/(R.r*v.w),sy:d,rot:d>0?B.a0-R.a0:B.a0+R.a0,hue:o.hue,wy:o.wy,fd:o.fd,a:o.a}); }

for(const [n,o] of Object.entries({deity:{},palm:{},dragon_head:{},dragon_body:{},crystal:{},meteor:{},sword:{},
  sword_a:{wh:335,ax:.65},sword_b:{wh:218,ax:.42,oy:4,anch:{st:[.99,.28],sb:[.72,.33]}},
  mage_a:{wh:405,ax:.45,anch:{st:[.86,.13]}},mage_b:{wh:470,ax:.56,anch:{st:[.9,.04]}},
  fist_a:{wh:300,ax:.56,anch:{rh:[.93,.22],lh:[.42,.3]}},fist_b:{wh:292,ax:.5,anch:{rh:[.95,.2],lh:[.93,.27]}},
  shaman_a:{wh:372,ax:.5,anch:{rh:[.86,.2]}},shaman_b:{wh:412,ax:.5,anch:{rh:[.93,.04],lh:[.1,.05]}},
  pyro_a:{wh:352,ax:.45,anch:{rh:[.95,.36],lh:[.8,.4]}},pyro_b:{wh:400,ax:.5,anch:{rh:[.95,.26],lh:[.3,.02]}}})) loadSpr(n,o);
const FRAME_CFG={sword_c:{wh:300,ax:.55},sword_d:{wh:215,ax:.5,oy:4},sword_e:{wh:305,ax:.5},mage_c:{wh:360,ax:.5},mage_d:{wh:250,ax:.35},mage_e:{wh:405,ax:.45},
  fist_c:{wh:300,ax:.5},fist_d:{wh:240,ax:.45},fist_e:{wh:300,ax:.5},shaman_c:{wh:372,ax:.5},shaman_d:{wh:345,ax:.45},shaman_e:{wh:372,ax:.5},pyro_c:{wh:310,ax:.5},pyro_d:{wh:250,ax:.4},pyro_e:{wh:352,ax:.5}};
// 멸천일섬 frame set (sword_m01..m16): sliced from four 4-pose sheets by _gen/slice_metten.py, which also derives these numbers from measured anchor points —
// one pixel scale for every frame; ground frames are pinned on the rear-foot contact (ox = that foot's x from pl.x), airborne frames on the sash (oy); anch = blade guard/tip.
Object.assign(FRAME_CFG,{
  sword_m01:{wh:332.6,ax:.338,ox:-103,oy:3},
  sword_m02:{wh:307.2,ax:.275,ox:-103,oy:3},
  sword_m03:{wh:247.9,ax:.158,ox:-103,oy:3},
  sword_m04:{wh:251.2,ax:.11,ox:-103,oy:3},
  sword_m05:{wh:279.5,ax:.727,oy:-42.3,anch:{sb:[.517,.03],st:[.062,.185]}},
  sword_m06:{wh:352.7,ax:.673,oy:-19.2,anch:{sb:[.946,.263],st:[.85,.012]}},
  sword_m07:{wh:232.2,ax:.38,oy:-47.6,anch:{sb:[.74,.431],st:[1.0,.363]}},
  sword_m08:{wh:222.7,ax:.191,ox:-81,oy:3,anch:{sb:[.611,.825],st:[.994,.991]}},
  sword_m09:{wh:254.5,ax:.37,ox:-103,oy:3},
  sword_m10:{wh:325.7,ax:.433,ox:-103,oy:3},
  sword_m11:{wh:325.7,ax:.414,ox:-103,oy:3},
  sword_m12:{wh:325.7,ax:.445,ox:-103,oy:3},
  sword_m13:{wh:322.1,ax:.884,oy:44.6,anch:{sb:[.462,.438],st:[.013,.669]}},
  sword_m14:{wh:246.9,ax:.555,oy:-39.1,anch:{sb:[.73,.649],st:[.989,.95]}},
  sword_m15:{wh:187.1,ax:.187,ox:-81,oy:3,anch:{sb:[.611,.862],st:[.993,.926]}},
  sword_m16:{wh:273.7,ax:.194,ox:-103,oy:3,anch:{sb:[.632,.42],st:[.978,.407]}}});
for(let i=1;i<=16;i++){ const n='sword_m'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// in-place slash frame set (sword_s01..s12), numbers printed by _gen/slice_slash.py: scale from the poses of known size on each sheet, both boots found on the
// bottom rows and the frame centred on the ready stance (ox), so the feet stay on their marks; anch = blade guard/tip.
Object.assign(FRAME_CFG,{
  sword_s01:{wh:335,ax:.254,ox:-103.1,oy:3},
  sword_s02:{wh:335,ax:.24,ox:-103.0,oy:3},
  sword_s03:{wh:370.7,ax:.255,ox:-103.1,oy:3,anch:{sb:[.845,.314],st:[.987,.007]}},
  sword_s04:{wh:377.1,ax:.229,ox:-106.6,oy:3,anch:{sb:[.6,.123],st:[.179,.006]}},
  sword_s05:{wh:377.1,ax:.241,ox:-103.2,oy:3,anch:{sb:[.686,.116],st:[.409,.006]}},
  sword_s06:{wh:306.5,ax:.183,ox:-114.3,oy:3,anch:{sb:[.705,.205],st:[.995,.169]}},
  sword_s07:{wh:293.2,ax:.157,ox:-119.8,oy:3,anch:{sb:[.758,.453],st:[.992,.695]}},
  sword_s08:{wh:284.6,ax:.157,ox:-120.8,oy:3,anch:{sb:[.497,.651],st:[.149,.868]}},
  sword_s09:{wh:334.5,ax:.244,ox:-102.7,oy:3,anch:{sb:[.383,.56],st:[.76,.852]}},
  sword_s10:{wh:336.6,ax:.243,ox:-101.7,oy:3},
  sword_s11:{wh:335.5,ax:.259,ox:-101.8,oy:3},
  sword_s12:{wh:335,ax:.257,ox:-100.2,oy:3}});
for(let i=1;i<=12;i++){ const n='sword_s'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// ChatGPT-animated frame sets (sword_gs01..12 basic slash, sword_gm01..16 멸천일섬, sword_gw01..12 천검난무): one fixed-camera GIF each, chroma-keyed by _gen/gif_export.py,
// which prints these numbers - one pixel scale per set calibrated on frame 1 against sword_a, hip at the same distance from the rear boot as in sword_a,
// each frame trimmed and pinned to the ground. No blade anchors, so the skeleton sword glow is off while they play. index.html?gif=0 plays the previous sets.
const GIFSEQ=!/[?&]gif=0/.test(location.search);
Object.assign(FRAME_CFG,{
  sword_gs01:{"wh":337.1,"ax":0.702,"ox":0,"oy":6},
  sword_gs02:{"wh":336.0,"ax":0.704,"ox":0,"oy":6},
  sword_gs03:{"wh":334.0,"ax":0.707,"ox":0,"oy":6},
  sword_gs04:{"wh":324.6,"ax":0.707,"ox":0,"oy":6},
  sword_gs05:{"wh":316.3,"ax":0.704,"ox":0,"oy":6},
  sword_gs06:{"wh":319.4,"ax":0.715,"ox":0,"oy":6,"anch":{"sb":[0.561,0.322],"st":[0.85,0.412]}},
  sword_gs07:{"wh":326.7,"ax":0.682,"ox":0,"oy":6,"anch":{"sb":[0.448,0.29],"st":[0.302,0.574]}},
  sword_gs08:{"wh":334.0,"ax":0.665,"ox":0,"oy":6,"anch":{"sb":[0.436,0.577],"st":[0.064,0.869]}},
  sword_gs09:{"wh":338.1,"ax":0.675,"ox":0,"oy":6,"anch":{"sb":[0.408,0.572],"st":[0.107,0.893]}},
  sword_gs10:{"wh":327.7,"ax":0.703,"ox":0,"oy":6,"anch":{"sb":[0.483,0.407],"st":[0.316,0.579]}},
  sword_gs11:{"wh":337.1,"ax":0.7,"ox":0,"oy":6},
  sword_gs12:{"wh":338.1,"ax":0.703,"ox":0,"oy":6},
  sword_gm01:{"wh":336.1,"ax":0.654,"ox":0,"oy":6},
  sword_gm02:{"wh":336.1,"ax":0.655,"ox":0,"oy":6},
  sword_gm03:{"wh":315.8,"ax":0.658,"ox":0,"oy":6},
  sword_gm04:{"wh":279.7,"ax":0.634,"ox":0,"oy":6},
  sword_gm05:{"wh":258.3,"ax":0.623,"ox":0,"oy":6,"anch":{"sb":[0.523,0.469],"st":[0.835,0.502]}},
  sword_gm06:{"wh":284.2,"ax":0.618,"ox":0,"oy":6,"anch":{"sb":[0.514,0.436],"st":[0.82,0.445]}},
  sword_gm07:{"wh":280.9,"ax":0.644,"ox":0,"oy":6,"anch":{"sb":[0.67,0.434],"st":[0.986,0.339]}},
  sword_gm08:{"wh":335.0,"ax":0.663,"ox":0,"oy":6,"anch":{"sb":[0.56,0.06],"st":[0.31,0.005]}},
  sword_gm09:{"wh":338.4,"ax":0.691,"ox":0,"oy":6,"anch":{"sb":[0.69,0.075],"st":[0.51,0.005]}},
  sword_gm10:{"wh":300.0,"ax":0.61,"ox":0,"oy":6,"anch":{"sb":[0.825,0.654],"st":[0.994,0.93]}},
  sword_gm11:{"wh":293.3,"ax":0.663,"ox":0,"oy":6,"anch":{"sb":[0.793,0.852],"st":[0.991,1.005]}},
  sword_gm12:{"wh":292.1,"ax":0.623,"ox":0,"oy":6,"anch":{"sb":[0.73,0.846],"st":[0.995,0.98]}},
  sword_gm13:{"wh":297.8,"ax":0.619,"ox":0,"oy":6,"anch":{"sb":[0.733,0.677],"st":[0.997,0.725]}},
  sword_gm14:{"wh":297.8,"ax":0.65,"ox":0,"oy":6,"anch":{"sb":[0.703,0.502],"st":[0.969,0.62]}},
  sword_gm15:{"wh":326.0,"ax":0.644,"ox":0,"oy":6},
  sword_gm16:{"wh":335.0,"ax":0.652,"ox":0,"oy":6}});
for(let i=1;i<=12;i++){ const n='sword_gs'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
for(let i=1;i<=16;i++){ const n='sword_gm'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// 천검난무 set (sword_gw01..12), same pipeline
Object.assign(FRAME_CFG,{
  sword_gw01:{"wh":338.1,"ax":0.667,"ox":0,"oy":6},
  sword_gw02:{"wh":337.1,"ax":0.642,"ox":0,"oy":6,"anch":{"sb":[0.711,0.375],"st":[0.99,0.48]}},
  sword_gw03:{"wh":353.8,"ax":0.671,"ox":0,"oy":6,"anch":{"sb":[0.544,0.327],"st":[0.892,0.012]}},
  sword_gw04:{"wh":370.5,"ax":0.67,"ox":0,"oy":6,"anch":{"sb":[0.67,0.04],"st":[0.665,0.33]}},
  sword_gw05:{"wh":370.5,"ax":0.659,"ox":0,"oy":6,"anch":{"sb":[0.859,0.103],"st":[0.975,-0.002]}},
  sword_gw06:{"wh":336.0,"ax":0.584,"ox":0,"oy":6,"anch":{"sb":[0.853,0.193],"st":[0.998,0.166]}},
  sword_gw07:{"wh":358.0,"ax":0.658,"ox":0,"oy":6,"anch":{"sb":[0.721,0.132],"st":[0.897,0.001]}},
  sword_gw08:{"wh":370.5,"ax":0.669,"ox":0,"oy":6,"anch":{"sb":[0.502,0.036],"st":[0.313,-0.007]}},
  sword_gw09:{"wh":344.4,"ax":0.65,"ox":0,"oy":6,"anch":{"sb":[0.723,0.601],"st":[0.995,0.815]}},
  sword_gw10:{"wh":323.5,"ax":0.619,"ox":0,"oy":6,"anch":{"sb":[0.712,0.589],"st":[0.993,0.781]}},
  sword_gw11:{"wh":331.9,"ax":0.674,"ox":0,"oy":6},
  sword_gw12:{"wh":340.2,"ax":0.67,"ox":0,"oy":6}});
for(let i=1;i<=12;i++){ const n='sword_gw'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// idle loop set (sword_gi01..12), same pipeline
Object.assign(FRAME_CFG,{
  sword_gi01:{"wh":337.0,"ax":0.615,"ox":0,"oy":6},
  sword_gi02:{"wh":337.0,"ax":0.614,"ox":0,"oy":6},
  sword_gi03:{"wh":337.0,"ax":0.611,"ox":0,"oy":6},
  sword_gi04:{"wh":337.0,"ax":0.609,"ox":0,"oy":6},
  sword_gi05:{"wh":339.0,"ax":0.618,"ox":0,"oy":6},
  sword_gi06:{"wh":339.9,"ax":0.628,"ox":0,"oy":6},
  sword_gi07:{"wh":339.9,"ax":0.626,"ox":0,"oy":6},
  sword_gi08:{"wh":339.9,"ax":0.62,"ox":0,"oy":6},
  sword_gi09:{"wh":339.9,"ax":0.621,"ox":0,"oy":6},
  sword_gi10:{"wh":339.9,"ax":0.619,"ox":0,"oy":6},
  sword_gi11:{"wh":338.0,"ax":0.615,"ox":0,"oy":6},
  sword_gi12:{"wh":338.0,"ax":0.613,"ox":0,"oy":6}});
for(let i=1;i<=12;i++){ const n='sword_gi'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// basic slash 2 (rising) set (sword_gt01..12), same pipeline
Object.assign(FRAME_CFG,{
  sword_gt01:{"wh":336.9,"ax":0.625,"ox":0,"oy":6},
  sword_gt02:{"wh":315.1,"ax":0.63,"ox":0,"oy":6},
  sword_gt03:{"wh":288.5,"ax":0.645,"ox":0,"oy":6,"anch":{"sb":[0.506,0.448],"st":[0.897,0.576]}},
  sword_gt04:{"wh":274.3,"ax":0.646,"ox":0,"oy":6,"anch":{"sb":[0.473,0.555],"st":[0.864,0.896]}},
  sword_gt05:{"wh":278.1,"ax":0.64,"ox":0,"oy":6,"anch":{"sb":[0.548,0.438],"st":[0.924,0.555]}},
  sword_gt06:{"wh":294.2,"ax":0.654,"ox":0,"oy":6,"anch":{"sb":[0.589,0.298],"st":[0.922,0.184]}},
  sword_gt07:{"wh":312.2,"ax":0.65,"ox":0,"oy":6,"anch":{"sb":[0.769,0.117],"st":[0.953,0.004]}},
  sword_gt08:{"wh":338.8,"ax":0.626,"ox":0,"oy":6,"anch":{"sb":[0.629,0.027],"st":[0.997,-0.005]}},
  sword_gt09:{"wh":318.9,"ax":0.62,"ox":0,"oy":6,"anch":{"sb":[0.642,0.032],"st":[0.997,0.009]}},
  sword_gt10:{"wh":312.2,"ax":0.635,"ox":0,"oy":6},
  sword_gt11:{"wh":322.7,"ax":0.63,"ox":0,"oy":6},
  sword_gt12:{"wh":335.9,"ax":0.627,"ox":0,"oy":6}});
for(let i=1;i<=12;i++){ const n='sword_gt'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// basic slash 3 (spinning finisher) set (sword_gu01..14), same pipeline
Object.assign(FRAME_CFG,{
  sword_gu01:{"wh":337.6,"ax":0.639,"ox":0,"oy":6},
  sword_gu02:{"wh":339.0,"ax":0.538,"ox":0,"oy":6},
  sword_gu03:{"wh":339.0,"ax":0.509,"ox":0,"oy":6,"anch":{"sb":[0.549,0.387],"st":[0.994,0.487]}},
  sword_gu04:{"wh":337.6,"ax":0.44,"ox":0,"oy":6,"anch":{"sb":[0.752,0.35],"st":[0.996,0.414]}},
  sword_gu05:{"wh":339.0,"ax":0.569,"ox":0,"oy":6,"anch":{"sb":[0.269,0.188],"st":[-0.001,0.233]}},
  sword_gu06:{"wh":335.0,"ax":0.517,"ox":0,"oy":6,"anch":{"sb":[0.751,0.338],"st":[0.442,0.464]}},
  sword_gu07:{"wh":335.0,"ax":0.46,"ox":0,"oy":6,"anch":{"sb":[0.633,0.257],"st":[0.996,0.281]}},
  sword_gu08:{"wh":333.7,"ax":0.468,"ox":0,"oy":6,"anch":{"sb":[0.73,0.184],"st":[0.997,0.168]}},
  sword_gu09:{"wh":340.3,"ax":0.535,"ox":0,"oy":6,"anch":{"sb":[0.38,0.13],"st":[0.02,0.17]}},
  sword_gu10:{"wh":331.0,"ax":0.541,"ox":0,"oy":6,"anch":{"sb":[0.76,0.519],"st":[0.991,0.722]}},
  sword_gu11:{"wh":337.6,"ax":0.533,"ox":0,"oy":6},
  sword_gu12:{"wh":340.3,"ax":0.563,"ox":0,"oy":6},
  sword_gu13:{"wh":339.0,"ax":0.585,"ox":0,"oy":6},
  sword_gu14:{"wh":344.2,"ax":0.634,"ox":0,"oy":6}});
for(let i=1;i<=14;i++){ const n='sword_gu'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// mage_gb set (mage_gb01..12), same pipeline
Object.assign(FRAME_CFG,{
  mage_gb01:{"wh":407.5,"ax":0.454,"ox":0,"oy":6,"anch":{"st":[0.904,0.151]}},
  mage_gb02:{"wh":407.5,"ax":0.451,"ox":0,"oy":6,"anch":{"st":[0.906,0.144]}},
  mage_gb03:{"wh":401.3,"ax":0.445,"ox":0,"oy":6,"anch":{"st":[0.915,0.178]}},
  mage_gb04:{"wh":385.2,"ax":0.48,"ox":0,"oy":6,"anch":{"st":[0.915,0.111]}},
  mage_gb05:{"wh":390.2,"ax":0.527,"ox":0,"oy":6,"anch":{"st":[0.918,0.063]}},
  mage_gb06:{"wh":396.4,"ax":0.508,"ox":0,"oy":6,"anch":{"st":[0.939,0.053]}},
  mage_gb07:{"wh":391.4,"ax":0.435,"ox":0,"oy":6,"anch":{"st":[0.95,0.146]}},
  mage_gb08:{"wh":391.4,"ax":0.456,"ox":0,"oy":6,"anch":{"st":[0.952,0.193]}},
  mage_gb09:{"wh":405.0,"ax":0.501,"ox":0,"oy":6,"anch":{"st":[0.947,0.178]}},
  mage_gb10:{"wh":407.5,"ax":0.519,"ox":0,"oy":6,"anch":{"st":[0.923,0.181]}},
  mage_gb11:{"wh":409.9,"ax":0.539,"ox":0,"oy":6,"anch":{"st":[0.913,0.146]}},
  mage_gb12:{"wh":411.2,"ax":0.493,"ox":0,"oy":6,"anch":{"st":[0.914,0.142]}}});
for(let i=1;i<=12;i++){ const n='mage_gb'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// mage_gi set (mage_gi01..12), same pipeline
Object.assign(FRAME_CFG,{
  mage_gi01:{"wh":407.4,"ax":0.444,"ox":0,"oy":6,"anch":{"st":[0.904,0.139]}},
  mage_gi02:{"wh":408.5,"ax":0.453,"ox":0,"oy":6,"anch":{"st":[0.906,0.138]}},
  mage_gi03:{"wh":408.5,"ax":0.462,"ox":0,"oy":6,"anch":{"st":[0.909,0.139]}},
  mage_gi04:{"wh":408.5,"ax":0.477,"ox":0,"oy":6,"anch":{"st":[0.909,0.141]}},
  mage_gi05:{"wh":407.4,"ax":0.48,"ox":0,"oy":6,"anch":{"st":[0.916,0.137]}},
  mage_gi06:{"wh":407.4,"ax":0.482,"ox":0,"oy":6,"anch":{"st":[0.914,0.135]}},
  mage_gi07:{"wh":408.5,"ax":0.477,"ox":0,"oy":6,"anch":{"st":[0.914,0.136]}},
  mage_gi08:{"wh":407.4,"ax":0.477,"ox":0,"oy":6,"anch":{"st":[0.913,0.136]}},
  mage_gi09:{"wh":408.5,"ax":0.471,"ox":0,"oy":6,"anch":{"st":[0.906,0.138]}},
  mage_gi10:{"wh":407.4,"ax":0.465,"ox":0,"oy":6,"anch":{"st":[0.91,0.137]}},
  mage_gi11:{"wh":408.5,"ax":0.444,"ox":0,"oy":6,"anch":{"st":[0.907,0.136]}},
  mage_gi12:{"wh":408.5,"ax":0.444,"ox":0,"oy":6,"anch":{"st":[0.902,0.139]}}});
for(let i=1;i<=12;i++){ const n='mage_gi'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// mage_gx set (mage_gx01..14), same pipeline
Object.assign(FRAME_CFG,{
  mage_gx01:{"wh":407.8,"ax":0.453,"ox":0,"oy":6,"anch":{"st":[0.906,0.137]}},
  mage_gx02:{"wh":403.6,"ax":0.447,"ox":0,"oy":6,"anch":{"st":[0.923,0.099]}},
  mage_gx03:{"wh":407.8,"ax":0.427,"ox":0,"oy":6,"anch":{"st":[0.93,0.047]}},
  mage_gx04:{"wh":420.6,"ax":0.479,"ox":0,"oy":6,"anch":{"st":[0.9,0.01]}},
  mage_gx05:{"wh":420.6,"ax":0.571,"ox":0,"oy":6,"anch":{"st":[0.91,0.0]}},
  mage_gx06:{"wh":420.6,"ax":0.603,"ox":0,"oy":6,"anch":{"st":[0.92,0.0]}},
  mage_gx07:{"wh":420.6,"ax":0.536,"ox":0,"oy":6,"anch":{"st":[0.94,0.0]}},
  mage_gx08:{"wh":386.6,"ax":0.437,"ox":0,"oy":6,"anch":{"st":[0.949,0.052]}},
  mage_gx09:{"wh":371.0,"ax":0.43,"ox":0,"oy":6,"anch":{"st":[0.954,0.158]}},
  mage_gx10:{"wh":365.3,"ax":0.453,"ox":0,"oy":6,"anch":{"st":[0.954,0.223]}},
  mage_gx11:{"wh":366.8,"ax":0.456,"ox":0,"oy":6,"anch":{"st":[0.957,0.228]}},
  mage_gx12:{"wh":365.3,"ax":0.457,"ox":0,"oy":6,"anch":{"st":[0.954,0.248]}},
  mage_gx13:{"wh":368.2,"ax":0.487,"ox":0,"oy":6,"anch":{"st":[0.95,0.203]}},
  mage_gx14:{"wh":392.3,"ax":0.529,"ox":0,"oy":6,"anch":{"st":[0.931,0.162]}}});
for(let i=1;i<=14;i++){ const n='mage_gx'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// mage_gy set (mage_gy01..14), same pipeline
Object.assign(FRAME_CFG,{
  mage_gy01:{"wh":407.9,"ax":0.462,"ox":0,"oy":6,"anch":{"st":[0.895,0.112]}},
  mage_gy02:{"wh":407.9,"ax":0.414,"ox":0,"oy":6,"anch":{"st":[0.903,0.184]}},
  mage_gy03:{"wh":407.9,"ax":0.397,"ox":0,"oy":6,"anch":{"st":[0.914,0.049]}},
  mage_gy04:{"wh":421.1,"ax":0.414,"ox":0,"oy":6,"anch":{"st":[0.97,0.0]}},
  mage_gy05:{"wh":421.1,"ax":0.506,"ox":0,"oy":6,"anch":{"st":[0.99,0.0]}},
  mage_gy06:{"wh":421.1,"ax":0.541,"ox":0,"oy":6,"anch":{"st":[0.98,0.0]}},
  mage_gy07:{"wh":421.1,"ax":0.549,"ox":0,"oy":6,"anch":{"st":[0.98,0.0]}},
  mage_gy08:{"wh":422.6,"ax":0.484,"ox":0,"oy":6,"anch":{"st":[0.99,0.0]}},
  mage_gy09:{"wh":421.1,"ax":0.454,"ox":0,"oy":6,"anch":{"st":[0.945,0.047]}},
  mage_gy10:{"wh":421.1,"ax":0.429,"ox":0,"oy":6,"anch":{"st":[0.949,0.193]}},
  mage_gy11:{"wh":421.1,"ax":0.425,"ox":0,"oy":6,"anch":{"st":[0.956,0.325]}},
  mage_gy12:{"wh":419.7,"ax":0.39,"ox":0,"oy":6,"anch":{"st":[0.952,0.381]}},
  mage_gy13:{"wh":422.6,"ax":0.386,"ox":0,"oy":6,"anch":{"st":[0.947,0.363]}},
  mage_gy14:{"wh":424.1,"ax":0.468,"ox":0,"oy":6,"anch":{"st":[0.924,0.207]}}});
for(let i=1;i<=14;i++){ const n='mage_gy'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// fist_gi set (fist_gi01..12), same pipeline
Object.assign(FRAME_CFG,{
  fist_gi01:{"wh":302.0,"ax":0.631,"ox":0,"oy":6},
  fist_gi02:{"wh":311.9,"ax":0.631,"ox":0,"oy":6},
  fist_gi03:{"wh":317.8,"ax":0.631,"ox":0,"oy":6},
  fist_gi04:{"wh":321.8,"ax":0.631,"ox":0,"oy":6},
  fist_gi05:{"wh":324.8,"ax":0.629,"ox":0,"oy":6},
  fist_gi06:{"wh":324.8,"ax":0.631,"ox":0,"oy":6},
  fist_gi07:{"wh":314.9,"ax":0.631,"ox":0,"oy":6},
  fist_gi08:{"wh":311.9,"ax":0.631,"ox":0,"oy":6},
  fist_gi09:{"wh":307.9,"ax":0.631,"ox":0,"oy":6},
  fist_gi10:{"wh":305.0,"ax":0.631,"ox":0,"oy":6},
  fist_gi11:{"wh":301.0,"ax":0.631,"ox":0,"oy":6},
  fist_gi12:{"wh":300.0,"ax":0.631,"ox":0,"oy":6}});
for(let i=1;i<=12;i++){ const n='fist_gi'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// fist_gb set (fist_gb01..14), same pipeline
Object.assign(FRAME_CFG,{
  fist_gb01:{"wh":303.6,"ax":0.609,"ox":0,"oy":6},
  fist_gb02:{"wh":301.2,"ax":0.599,"ox":0,"oy":6},
  fist_gb03:{"wh":301.2,"ax":0.601,"ox":0,"oy":6,"anch":{"rh":[0.968,0.263],"lh":[0.968,0.263]}},
  fist_gb04:{"wh":300.0,"ax":0.605,"ox":0,"oy":6},
  fist_gb05:{"wh":302.4,"ax":0.603,"ox":0,"oy":6},
  fist_gb06:{"wh":304.8,"ax":0.587,"ox":0,"oy":6},
  fist_gb07:{"wh":306.0,"ax":0.599,"ox":0,"oy":6,"anch":{"rh":[0.968,0.251],"lh":[0.968,0.251]}},
  fist_gb08:{"wh":297.6,"ax":0.61,"ox":0,"oy":6},
  fist_gb09:{"wh":301.2,"ax":0.612,"ox":0,"oy":6},
  fist_gb10:{"wh":301.2,"ax":0.608,"ox":0,"oy":6,"anch":{"rh":[0.906,0.191],"lh":[0.906,0.191]}},
  fist_gb11:{"wh":285.6,"ax":0.602,"ox":0,"oy":6},
  fist_gb12:{"wh":304.8,"ax":0.605,"ox":0,"oy":6,"anch":{"rh":[0.476,0.004],"lh":[0.476,0.004]}},
  fist_gb13:{"wh":310.8,"ax":0.611,"ox":0,"oy":6,"anch":{"rh":[0.675,0.004],"lh":[0.675,0.004]}},
  fist_gb14:{"wh":301.2,"ax":0.609,"ox":0,"oy":6}});
for(let i=1;i<=14;i++){ const n='fist_gb'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// fist_gx set (fist_gx01..14), same pipeline
Object.assign(FRAME_CFG,{
  fist_gx01:{"wh":302.4,"ax":0.577,"ox":0,"oy":6},
  fist_gx02:{"wh":289.4,"ax":0.575,"ox":0,"oy":6},
  fist_gx03:{"wh":287.0,"ax":0.572,"ox":0,"oy":6},
  fist_gx04:{"wh":294.1,"ax":0.575,"ox":0,"oy":6,"anch":{"rh":[0.26,0.42],"lh":[0.26,0.42]}},
  fist_gx05:{"wh":295.3,"ax":0.578,"ox":0,"oy":6,"anch":{"rh":[0.26,0.42],"lh":[0.26,0.42]}},
  fist_gx06:{"wh":294.1,"ax":0.587,"ox":0,"oy":6,"anch":{"rh":[0.26,0.42],"lh":[0.26,0.42]}},
  fist_gx07:{"wh":297.6,"ax":0.604,"ox":0,"oy":6,"anch":{"rh":[0.26,0.42],"lh":[0.26,0.42]}},
  fist_gx08:{"wh":304.7,"ax":0.597,"ox":0,"oy":6,"anch":{"rh":[0.87,0.26],"lh":[0.87,0.26]}},
  fist_gx09:{"wh":304.7,"ax":0.597,"ox":0,"oy":6,"anch":{"rh":[0.888,0.225],"lh":[0.888,0.225]}},
  fist_gx10:{"wh":307.1,"ax":0.602,"ox":0,"oy":6,"anch":{"rh":[0.889,0.235],"lh":[0.889,0.235]}},
  fist_gx11:{"wh":295.3,"ax":0.597,"ox":0,"oy":6,"anch":{"rh":[0.888,0.2],"lh":[0.888,0.2]}},
  fist_gx12:{"wh":290.6,"ax":0.597,"ox":0,"oy":6,"anch":{"rh":[0.855,0.264],"lh":[0.855,0.264]}},
  fist_gx13:{"wh":285.8,"ax":0.595,"ox":0,"oy":6,"anch":{"rh":[0.798,0.595],"lh":[0.798,0.595]}},
  fist_gx14:{"wh":296.5,"ax":0.585,"ox":0,"oy":6}});
for(let i=1;i<=14;i++){ const n='fist_gx'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// fist_gy set (fist_gy01..16), same pipeline
Object.assign(FRAME_CFG,{
  fist_gy01:{"wh":303.7,"ax":0.59,"ox":0,"oy":6},
  fist_gy02:{"wh":301.2,"ax":0.592,"ox":0,"oy":6,"anch":{"rh":[0.814,0.219],"lh":[0.814,0.219]}},
  fist_gy03:{"wh":302.4,"ax":0.59,"ox":0,"oy":6},
  fist_gy04:{"wh":301.2,"ax":0.592,"ox":0,"oy":6,"anch":{"rh":[0.942,0.223],"lh":[0.942,0.223]}},
  fist_gy05:{"wh":301.2,"ax":0.59,"ox":0,"oy":6},
  fist_gy06:{"wh":263.4,"ax":0.592,"ox":0,"oy":6},
  fist_gy07:{"wh":284.1,"ax":0.59,"ox":0,"oy":6},
  fist_gy08:{"wh":315.9,"ax":0.592,"ox":0,"oy":6,"anch":{"rh":[0.663,0.0],"lh":[0.663,0.0]}},
  fist_gy09:{"wh":289.0,"ax":0.59,"ox":0,"oy":6,"anch":{"rh":[0.445,0.004],"lh":[0.445,0.004]}},
  fist_gy10:{"wh":317.1,"ax":0.592,"ox":0,"oy":6,"anch":{"rh":[0.729,0.0],"lh":[0.729,0.0]}},
  fist_gy11:{"wh":317.1,"ax":0.59,"ox":0,"oy":6,"anch":{"rh":[0.726,0.012],"lh":[0.726,0.012]}},
  fist_gy12:{"wh":273.2,"ax":0.592,"ox":0,"oy":6,"anch":{"rh":[0.914,0.268],"lh":[0.914,0.268]}},
  fist_gy13:{"wh":269.5,"ax":0.59,"ox":0,"oy":6,"anch":{"rh":[0.945,0.262],"lh":[0.945,0.262]}},
  fist_gy14:{"wh":284.1,"ax":0.592,"ox":0,"oy":6},
  fist_gy15:{"wh":301.2,"ax":0.59,"ox":0,"oy":6},
  fist_gy16:{"wh":301.2,"ax":0.592,"ox":0,"oy":6}});
for(let i=1;i<=16;i++){ const n='fist_gy'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// shaman_gi set (shaman_gi01..12), same pipeline
Object.assign(FRAME_CFG,{
  shaman_gi01:{"wh":374.2,"ax":0.512,"ox":0,"oy":6},
  shaman_gi02:{"wh":374.2,"ax":0.507,"ox":0,"oy":6},
  shaman_gi03:{"wh":374.2,"ax":0.499,"ox":0,"oy":6},
  shaman_gi04:{"wh":374.2,"ax":0.536,"ox":0,"oy":6},
  shaman_gi05:{"wh":374.2,"ax":0.512,"ox":0,"oy":6},
  shaman_gi06:{"wh":374.2,"ax":0.516,"ox":0,"oy":6},
  shaman_gi07:{"wh":374.2,"ax":0.541,"ox":0,"oy":6},
  shaman_gi08:{"wh":374.2,"ax":0.519,"ox":0,"oy":6},
  shaman_gi09:{"wh":374.2,"ax":0.501,"ox":0,"oy":6},
  shaman_gi10:{"wh":374.2,"ax":0.498,"ox":0,"oy":6},
  shaman_gi11:{"wh":374.2,"ax":0.504,"ox":0,"oy":6},
  shaman_gi12:{"wh":374.2,"ax":0.504,"ox":0,"oy":6}});
for(let i=1;i<=12;i++){ const n='shaman_gi'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// shaman_gb set (shaman_gb01..12), same pipeline
Object.assign(FRAME_CFG,{
  shaman_gb01:{"wh":374.2,"ax":0.51,"ox":0,"oy":6},
  shaman_gb02:{"wh":374.2,"ax":0.496,"ox":0,"oy":6},
  shaman_gb03:{"wh":374.2,"ax":0.482,"ox":0,"oy":6},
  shaman_gb04:{"wh":369.8,"ax":0.517,"ox":0,"oy":6},
  shaman_gb05:{"wh":369.8,"ax":0.534,"ox":0,"oy":6},
  shaman_gb06:{"wh":368.7,"ax":0.47,"ox":0,"oy":6,"anch":{"rh":[0.955,0.27],"lh":[0.955,0.27]}},
  shaman_gb07:{"wh":368.7,"ax":0.44,"ox":0,"oy":6,"anch":{"rh":[0.907,0.234],"lh":[0.907,0.234]}},
  shaman_gb08:{"wh":368.7,"ax":0.399,"ox":0,"oy":6,"anch":{"rh":[0.918,0.234],"lh":[0.918,0.234]}},
  shaman_gb09:{"wh":372.0,"ax":0.428,"ox":0,"oy":6,"anch":{"rh":[0.921,0.238],"lh":[0.921,0.238]}},
  shaman_gb10:{"wh":372.0,"ax":0.473,"ox":0,"oy":6},
  shaman_gb11:{"wh":372.0,"ax":0.504,"ox":0,"oy":6},
  shaman_gb12:{"wh":372.0,"ax":0.513,"ox":0,"oy":6}});
for(let i=1;i<=12;i++){ const n='shaman_gb'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// shaman_gx set (shaman_gx01..14), same pipeline
Object.assign(FRAME_CFG,{
  shaman_gx01:{"wh":374.5,"ax":0.506,"ox":0,"oy":6},
  shaman_gx02:{"wh":374.5,"ax":0.43,"ox":0,"oy":6},
  shaman_gx03:{"wh":374.5,"ax":0.341,"ox":0,"oy":6,"anch":{"rh":[0.958,0.189],"lh":[0.958,0.189]}},
  shaman_gx04:{"wh":380.8,"ax":0.393,"ox":0,"oy":6,"anch":{"rh":[0.859,0.0],"lh":[0.859,0.0]}},
  shaman_gx05:{"wh":379.6,"ax":0.41,"ox":0,"oy":6,"anch":{"rh":[0.86,0.02],"lh":[0.86,0.02]}},
  shaman_gx06:{"wh":373.3,"ax":0.435,"ox":0,"oy":6},
  shaman_gx07:{"wh":373.3,"ax":0.432,"ox":0,"oy":6},
  shaman_gx08:{"wh":373.3,"ax":0.458,"ox":0,"oy":6},
  shaman_gx09:{"wh":372.0,"ax":0.453,"ox":0,"oy":6},
  shaman_gx10:{"wh":372.0,"ax":0.441,"ox":0,"oy":6},
  shaman_gx11:{"wh":382.1,"ax":0.464,"ox":0,"oy":6},
  shaman_gx12:{"wh":344.3,"ax":0.402,"ox":0,"oy":6},
  shaman_gx13:{"wh":340.5,"ax":0.41,"ox":0,"oy":6},
  shaman_gx14:{"wh":370.7,"ax":0.47,"ox":0,"oy":6}});
for(let i=1;i<=14;i++){ const n='shaman_gx'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// shaman_gy set (shaman_gy01..14), same pipeline
Object.assign(FRAME_CFG,{
  shaman_gy01:{"wh":373.2,"ax":0.516,"ox":0,"oy":6},
  shaman_gy02:{"wh":372.0,"ax":0.522,"ox":0,"oy":6},
  shaman_gy03:{"wh":368.3,"ax":0.476,"ox":0,"oy":6},
  shaman_gy04:{"wh":367.1,"ax":0.475,"ox":0,"oy":6},
  shaman_gy05:{"wh":367.1,"ax":0.498,"ox":0,"oy":6},
  shaman_gy06:{"wh":365.9,"ax":0.442,"ox":0,"oy":6},
  shaman_gy07:{"wh":359.7,"ax":0.418,"ox":0,"oy":6},
  shaman_gy08:{"wh":363.4,"ax":0.454,"ox":0,"oy":6},
  shaman_gy09:{"wh":362.2,"ax":0.505,"ox":0,"oy":6},
  shaman_gy10:{"wh":367.1,"ax":0.538,"ox":0,"oy":6},
  shaman_gy11:{"wh":368.3,"ax":0.475,"ox":0,"oy":6},
  shaman_gy12:{"wh":369.5,"ax":0.46,"ox":0,"oy":6},
  shaman_gy13:{"wh":372.0,"ax":0.481,"ox":0,"oy":6},
  shaman_gy14:{"wh":373.2,"ax":0.533,"ox":0,"oy":6}});
for(let i=1;i<=14;i++){ const n='shaman_gy'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// pyro_gi set (pyro_gi01..12), same pipeline
Object.assign(FRAME_CFG,{
  pyro_gi01:{"wh":355.0,"ax":0.475,"ox":0,"oy":6,"anch":{"rh":[0.946,0.369],"lh":[0.946,0.369]}},
  pyro_gi02:{"wh":355.0,"ax":0.5,"ox":0,"oy":6,"anch":{"rh":[0.953,0.366],"lh":[0.953,0.366]}},
  pyro_gi03:{"wh":355.0,"ax":0.522,"ox":0,"oy":6,"anch":{"rh":[0.956,0.355],"lh":[0.956,0.355]}},
  pyro_gi04:{"wh":356.0,"ax":0.553,"ox":0,"oy":6,"anch":{"rh":[0.959,0.34],"lh":[0.959,0.34]}},
  pyro_gi05:{"wh":356.0,"ax":0.584,"ox":0,"oy":6,"anch":{"rh":[0.962,0.312],"lh":[0.962,0.312]}},
  pyro_gi06:{"wh":355.0,"ax":0.589,"ox":0,"oy":6,"anch":{"rh":[0.963,0.284],"lh":[0.963,0.284]}},
  pyro_gi07:{"wh":355.0,"ax":0.538,"ox":0,"oy":6,"anch":{"rh":[0.953,0.31],"lh":[0.953,0.31]}},
  pyro_gi08:{"wh":354.0,"ax":0.52,"ox":0,"oy":6,"anch":{"rh":[0.955,0.359],"lh":[0.955,0.359]}},
  pyro_gi09:{"wh":353.0,"ax":0.509,"ox":0,"oy":6,"anch":{"rh":[0.95,0.366],"lh":[0.95,0.366]}},
  pyro_gi10:{"wh":354.0,"ax":0.485,"ox":0,"oy":6,"anch":{"rh":[0.947,0.365],"lh":[0.947,0.365]}},
  pyro_gi11:{"wh":353.0,"ax":0.485,"ox":0,"oy":6,"anch":{"rh":[0.947,0.369],"lh":[0.947,0.369]}},
  pyro_gi12:{"wh":353.0,"ax":0.478,"ox":0,"oy":6,"anch":{"rh":[0.946,0.366],"lh":[0.946,0.366]}}});
for(let i=1;i<=12;i++){ const n='pyro_gi'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// pyro_gb set (pyro_gb01..12), same pipeline
Object.assign(FRAME_CFG,{
  pyro_gb01:{"wh":353.1,"ax":0.469,"ox":0,"oy":6},
  pyro_gb02:{"wh":324.6,"ax":0.527,"ox":0,"oy":6},
  pyro_gb03:{"wh":306.7,"ax":0.523,"ox":0,"oy":6},
  pyro_gb04:{"wh":294.0,"ax":0.516,"ox":0,"oy":6},
  pyro_gb05:{"wh":301.4,"ax":0.481,"ox":0,"oy":6},
  pyro_gb06:{"wh":304.6,"ax":0.442,"ox":0,"oy":6,"anch":{"rh":[0.971,0.097],"lh":[0.971,0.097]}},
  pyro_gb07:{"wh":309.8,"ax":0.432,"ox":0,"oy":6,"anch":{"rh":[0.971,0.228],"lh":[0.971,0.228]}},
  pyro_gb08:{"wh":312.0,"ax":0.43,"ox":0,"oy":6,"anch":{"rh":[0.97,0.22],"lh":[0.97,0.22]}},
  pyro_gb09:{"wh":316.2,"ax":0.443,"ox":0,"oy":6,"anch":{"rh":[0.97,0.193],"lh":[0.97,0.193]}},
  pyro_gb10:{"wh":312.0,"ax":0.475,"ox":0,"oy":6},
  pyro_gb11:{"wh":326.7,"ax":0.495,"ox":0,"oy":6},
  pyro_gb12:{"wh":348.8,"ax":0.462,"ox":0,"oy":6}});
for(let i=1;i<=12;i++){ const n='pyro_gb'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// pyro_gx set (pyro_gx01..14), same pipeline
Object.assign(FRAME_CFG,{
  pyro_gx01:{"wh":354.4,"ax":0.464,"ox":0,"oy":6},
  pyro_gx02:{"wh":343.7,"ax":0.487,"ox":0,"oy":6},
  pyro_gx03:{"wh":315.4,"ax":0.506,"ox":0,"oy":6},
  pyro_gx04:{"wh":272.9,"ax":0.499,"ox":0,"oy":6},
  pyro_gx05:{"wh":275.2,"ax":0.481,"ox":0,"oy":6},
  pyro_gx06:{"wh":291.8,"ax":0.479,"ox":0,"oy":6},
  pyro_gx07:{"wh":304.8,"ax":0.478,"ox":0,"oy":6},
  pyro_gx08:{"wh":349.6,"ax":0.511,"ox":0,"oy":6},
  pyro_gx09:{"wh":352.0,"ax":0.521,"ox":0,"oy":6},
  pyro_gx10:{"wh":350.8,"ax":0.511,"ox":0,"oy":6},
  pyro_gx11:{"wh":327.2,"ax":0.511,"ox":0,"oy":6},
  pyro_gx12:{"wh":309.5,"ax":0.503,"ox":0,"oy":6},
  pyro_gx13:{"wh":307.1,"ax":0.515,"ox":0,"oy":6},
  pyro_gx14:{"wh":331.9,"ax":0.523,"ox":0,"oy":6}});
for(let i=1;i<=14;i++){ const n='pyro_gx'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// pyro_gy set (pyro_gy01..14), same pipeline
Object.assign(FRAME_CFG,{
  pyro_gy01:{"wh":354.4,"ax":0.472,"ox":0,"oy":6},
  pyro_gy02:{"wh":352.0,"ax":0.503,"ox":0,"oy":6},
  pyro_gy03:{"wh":349.6,"ax":0.55,"ox":0,"oy":6},
  pyro_gy04:{"wh":344.9,"ax":0.497,"ox":0,"oy":6},
  pyro_gy05:{"wh":346.1,"ax":0.492,"ox":0,"oy":6},
  pyro_gy06:{"wh":347.3,"ax":0.498,"ox":0,"oy":6},
  pyro_gy07:{"wh":344.9,"ax":0.491,"ox":0,"oy":6},
  pyro_gy08:{"wh":356.7,"ax":0.572,"ox":0,"oy":6},
  pyro_gy09:{"wh":356.7,"ax":0.573,"ox":0,"oy":6},
  pyro_gy10:{"wh":342.5,"ax":0.516,"ox":0,"oy":6},
  pyro_gy11:{"wh":344.9,"ax":0.467,"ox":0,"oy":6},
  pyro_gy12:{"wh":348.4,"ax":0.481,"ox":0,"oy":6},
  pyro_gy13:{"wh":350.8,"ax":0.512,"ox":0,"oy":6},
  pyro_gy14:{"wh":352.0,"ax":0.492,"ox":0,"oy":6}});
for(let i=1;i<=14;i++){ const n='pyro_gy'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// gr set (sword_gr01..11), same pipeline
Object.assign(FRAME_CFG,{
  sword_gr01:{"wh":337.0,"ax":0.715,"ox":0,"oy":6},
  sword_gr02:{"wh":321.7,"ax":0.762,"ox":0,"oy":6},
  sword_gr03:{"wh":315.6,"ax":0.742,"ox":0,"oy":6},
  sword_gr04:{"wh":316.6,"ax":0.71,"ox":0,"oy":6},
  sword_gr05:{"wh":297.2,"ax":0.691,"ox":0,"oy":6},
  sword_gr06:{"wh":296.2,"ax":0.7,"ox":0,"oy":6},
  sword_gr07:{"wh":317.6,"ax":0.755,"ox":0,"oy":6},
  sword_gr08:{"wh":315.6,"ax":0.753,"ox":0,"oy":6},
  sword_gr09:{"wh":315.6,"ax":0.751,"ox":0,"oy":6},
  sword_gr10:{"wh":319.7,"ax":0.747,"ox":0,"oy":6},
  sword_gr11:{"wh":315.6,"ax":0.707,"ox":0,"oy":6}});
for(let i=1;i<=11;i++){ const n='sword_gr'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// gj set (sword_gj01..12), same pipeline
Object.assign(FRAME_CFG,{
  sword_gj01:{"wh":337.0,"ax":0.632,"ox":0,"oy":6},
  sword_gj02:{"wh":304.5,"ax":0.674,"ox":0,"oy":6},
  sword_gj03:{"wh":265.2,"ax":0.669,"ox":0,"oy":6},
  sword_gj04:{"wh":322.2,"ax":0.696,"ox":0,"oy":6},
  sword_gj05:{"wh":314.4,"ax":0.698,"ox":0,"oy":6},
  sword_gj06:{"wh":257.4,"ax":0.714,"ox":0,"oy":6},
  sword_gj07:{"wh":231.8,"ax":0.717,"ox":0,"oy":6},
  sword_gj08:{"wh":226.0,"ax":0.716,"ox":0,"oy":6},
  sword_gj09:{"wh":278.0,"ax":0.696,"ox":0,"oy":6},
  sword_gj10:{"wh":318.3,"ax":0.7,"ox":0,"oy":6},
  sword_gj11:{"wh":298.7,"ax":0.694,"ox":0,"oy":6},
  sword_gj12:{"wh":337.0,"ax":0.634,"ox":0,"oy":6}});
for(let i=1;i<=12;i++){ const n='sword_gj'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// gp set (sword_gp01..14), same pipeline
Object.assign(FRAME_CFG,{
  sword_gp01:{"wh":337.4,"ax":0.657,"ox":0,"oy":6},
  sword_gp02:{"wh":288.2,"ax":0.699,"ox":0,"oy":6,"anch":{"sb":[0.703,0.457],"st":[0.848,0.505]}},
  sword_gp03:{"wh":300.2,"ax":0.67,"ox":0,"oy":6,"anch":{"sb":[0.544,0.549],"st":[0.989,0.824]}},
  sword_gp04:{"wh":326.6,"ax":0.737,"ox":0,"oy":6,"anch":{"sb":[0.229,0.472],"st":[0.56,0.182]}},
  sword_gp05:{"wh":357.8,"ax":0.658,"ox":0,"oy":6,"anch":{"sb":[0.246,0.171],"st":[0.494,0.086]}},
  sword_gp06:{"wh":335.0,"ax":0.689,"ox":0,"oy":6},
  sword_gp07:{"wh":318.2,"ax":0.72,"ox":0,"oy":6,"anch":{"sb":[0.726,0.577],"st":[0.673,0.997]}},
  sword_gp08:{"wh":306.2,"ax":0.648,"ox":0,"oy":6,"anch":{"sb":[0.662,0.695],"st":[0.634,0.997]}},
  sword_gp09:{"wh":293.0,"ax":0.664,"ox":0,"oy":6,"anch":{"sb":[0.677,0.681],"st":[0.655,0.997]}},
  sword_gp10:{"wh":273.8,"ax":0.685,"ox":0,"oy":6,"anch":{"sb":[0.694,0.663],"st":[0.679,0.996]}},
  sword_gp11:{"wh":297.8,"ax":0.681,"ox":0,"oy":6,"anch":{"sb":[0.694,0.686],"st":[0.678,0.997]}},
  sword_gp12:{"wh":314.6,"ax":0.686,"ox":0,"oy":6,"anch":{"sb":[0.653,0.621],"st":[0.579,0.944]}},
  sword_gp13:{"wh":312.2,"ax":0.685,"ox":0,"oy":6,"anch":{"sb":[0.601,0.452],"st":[0.427,0.793]}},
  sword_gp14:{"wh":341.0,"ax":0.676,"ox":0,"oy":6}});
for(let i=1;i<=14;i++){ const n='sword_gp'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// gk set (sword_gk01..12), same pipeline
Object.assign(FRAME_CFG,{
  sword_gk01:{"wh":337.0,"ax":0.722,"ox":0,"oy":6},
  sword_gk02:{"wh":332.0,"ax":0.623,"ox":0,"oy":6,"anch":{"sb":[0.63,0.279],"st":[0.997,0.241]}},
  sword_gk03:{"wh":306.0,"ax":0.712,"ox":0,"oy":6,"anch":{"sb":[0.481,0.396],"st":[0.842,0.431]}},
  sword_gk04:{"wh":305.0,"ax":0.582,"ox":0,"oy":6,"anch":{"sb":[0.806,0.202],"st":[0.997,0.205]}},
  sword_gk05:{"wh":306.0,"ax":0.714,"ox":0,"oy":6,"anch":{"sb":[0.554,0.345],"st":[0.958,0.286]}},
  sword_gk06:{"wh":314.0,"ax":0.607,"ox":0,"oy":6,"anch":{"sb":[0.583,0.173],"st":[0.997,0.102]}},
  sword_gk07:{"wh":305.0,"ax":0.713,"ox":0,"oy":6,"anch":{"sb":[0.532,0.365],"st":[0.926,0.294]}},
  sword_gk08:{"wh":298.0,"ax":0.585,"ox":0,"oy":6,"anch":{"sb":[0.714,0.297],"st":[0.997,0.292]}},
  sword_gk09:{"wh":288.0,"ax":0.588,"ox":0,"oy":6,"anch":{"sb":[0.763,0.168],"st":[0.997,0.171]}},
  sword_gk10:{"wh":323.0,"ax":0.715,"ox":0,"oy":6,"anch":{"sb":[0.614,0.334],"st":[0.908,0.302]}},
  sword_gk11:{"wh":334.0,"ax":0.713,"ox":0,"oy":6,"anch":{"sb":[0.688,0.326],"st":[0.973,0.2]}},
  sword_gk12:{"wh":338.0,"ax":0.724,"ox":0,"oy":6}});
for(let i=1;i<=12;i++){ const n='sword_gk'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// gc set (sword_gc01..12), same pipeline
Object.assign(FRAME_CFG,{
  sword_gc01:{"wh":336.9,"ax":0.647,"ox":0,"oy":6},
  sword_gc02:{"wh":309.2,"ax":0.645,"ox":0,"oy":6},
  sword_gc03:{"wh":278.7,"ax":0.645,"ox":0,"oy":6},
  sword_gc04:{"wh":254.8,"ax":0.652,"ox":0,"oy":6},
  sword_gc05:{"wh":275.8,"ax":0.646,"ox":0,"oy":6,"anch":{"sb":[0.449,0.369],"st":[0.909,0.421]}},
  sword_gc06:{"wh":303.5,"ax":0.61,"ox":0,"oy":6,"anch":{"sb":[0.579,0.266],"st":[0.995,0.079]}},
  sword_gc07:{"wh":334.0,"ax":0.61,"ox":0,"oy":6,"anch":{"sb":[0.683,0.088],"st":[0.996,-0.005]}},
  sword_gc08:{"wh":310.2,"ax":0.61,"ox":0,"oy":6,"anch":{"sb":[0.653,0.353],"st":[0.999,0.256]}},
  sword_gc09:{"wh":310.2,"ax":0.653,"ox":0,"oy":6,"anch":{"sb":[0.599,0.422],"st":[0.994,0.576]}},
  sword_gc10:{"wh":316.9,"ax":0.65,"ox":0,"oy":6},
  sword_gc11:{"wh":322.6,"ax":0.645,"ox":0,"oy":6},
  sword_gc12:{"wh":335.0,"ax":0.647,"ox":0,"oy":6}});
for(let i=1;i<=12;i++){ const n='sword_gc'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// gh set (sword_gh01..08), same pipeline
Object.assign(FRAME_CFG,{
  sword_gh01:{"wh":336.6,"ax":0.616,"ox":0,"oy":6},
  sword_gh02:{"wh":336.6,"ax":0.614,"ox":0,"oy":6},
  sword_gh03:{"wh":328.8,"ax":0.614,"ox":0,"oy":6},
  sword_gh04:{"wh":325.7,"ax":0.684,"ox":0,"oy":6},
  sword_gh05:{"wh":324.9,"ax":0.694,"ox":0,"oy":6},
  sword_gh06:{"wh":332.7,"ax":0.732,"ox":0,"oy":6},
  sword_gh07:{"wh":338.1,"ax":0.7,"ox":0,"oy":6},
  sword_gh08:{"wh":337.3,"ax":0.661,"ox":0,"oy":6}});
for(let i=1;i<=8;i++){ const n='sword_gh'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// mage_gr set (mage_gr01..11), same pipeline
Object.assign(FRAME_CFG,{
  mage_gr01:{"wh":407.3,"ax":0.445,"ox":0,"oy":6},
  mage_gr02:{"wh":395.6,"ax":0.482,"ox":0,"oy":6},
  mage_gr03:{"wh":381.6,"ax":0.469,"ox":0,"oy":6},
  mage_gr04:{"wh":382.8,"ax":0.462,"ox":0,"oy":6},
  mage_gr05:{"wh":381.6,"ax":0.45,"ox":0,"oy":6},
  mage_gr06:{"wh":357.0,"ax":0.457,"ox":0,"oy":6},
  mage_gr07:{"wh":333.6,"ax":0.432,"ox":0,"oy":6},
  mage_gr08:{"wh":393.3,"ax":0.43,"ox":0,"oy":6},
  mage_gr09:{"wh":391.0,"ax":0.45,"ox":0,"oy":6},
  mage_gr10:{"wh":388.6,"ax":0.463,"ox":0,"oy":6},
  mage_gr11:{"wh":401.5,"ax":0.482,"ox":0,"oy":6}});
for(let i=1;i<=11;i++){ const n='mage_gr'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// mage_gh set (mage_gh01..08), same pipeline
Object.assign(FRAME_CFG,{
  mage_gh01:{"wh":406.9,"ax":0.45,"ox":0,"oy":6},
  mage_gh02:{"wh":398.2,"ax":0.462,"ox":0,"oy":6},
  mage_gh03:{"wh":401.1,"ax":0.536,"ox":0,"oy":6},
  mage_gh04:{"wh":396.3,"ax":0.585,"ox":0,"oy":6},
  mage_gh05:{"wh":407.9,"ax":0.532,"ox":0,"oy":6},
  mage_gh06:{"wh":411.8,"ax":0.543,"ox":0,"oy":6},
  mage_gh07:{"wh":408.9,"ax":0.486,"ox":0,"oy":6},
  mage_gh08:{"wh":408.9,"ax":0.44,"ox":0,"oy":6}});
for(let i=1;i<=8;i++){ const n='mage_gh'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// fist_gr set (fist_gr01..11), same pipeline
Object.assign(FRAME_CFG,{
  fist_gr01:{"wh":301.9,"ax":0.651,"ox":0,"oy":6},
  fist_gr02:{"wh":300.0,"ax":0.717,"ox":0,"oy":6},
  fist_gr03:{"wh":297.2,"ax":0.68,"ox":0,"oy":6},
  fist_gr04:{"wh":302.8,"ax":0.699,"ox":0,"oy":6},
  fist_gr05:{"wh":310.4,"ax":0.668,"ox":0,"oy":6},
  fist_gr06:{"wh":295.3,"ax":0.695,"ox":0,"oy":6},
  fist_gr07:{"wh":300.9,"ax":0.71,"ox":0,"oy":6},
  fist_gr08:{"wh":293.4,"ax":0.675,"ox":0,"oy":6},
  fist_gr09:{"wh":297.2,"ax":0.704,"ox":0,"oy":6},
  fist_gr10:{"wh":302.8,"ax":0.668,"ox":0,"oy":6},
  fist_gr11:{"wh":307.6,"ax":0.691,"ox":0,"oy":6}});
for(let i=1;i<=11;i++){ const n='fist_gr'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// fist_gh set (fist_gh01..08), same pipeline
Object.assign(FRAME_CFG,{
  fist_gh01:{"wh":301.5,"ax":0.628,"ox":0,"oy":6},
  fist_gh02:{"wh":296.9,"ax":0.629,"ox":0,"oy":6},
  fist_gh03:{"wh":298.5,"ax":0.631,"ox":0,"oy":6},
  fist_gh04:{"wh":293.8,"ax":0.631,"ox":0,"oy":6},
  fist_gh05:{"wh":300.8,"ax":0.629,"ox":0,"oy":6},
  fist_gh06:{"wh":300.0,"ax":0.625,"ox":0,"oy":6},
  fist_gh07:{"wh":300.0,"ax":0.626,"ox":0,"oy":6},
  fist_gh08:{"wh":300.0,"ax":0.626,"ox":0,"oy":6}});
for(let i=1;i<=8;i++){ const n='fist_gh'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// shaman_gr set (shaman_gr01..11), same pipeline
Object.assign(FRAME_CFG,{
  shaman_gr01:{"wh":374.2,"ax":0.495,"ox":0,"oy":6},
  shaman_gr02:{"wh":366.6,"ax":0.504,"ox":0,"oy":6},
  shaman_gr03:{"wh":360.2,"ax":0.519,"ox":0,"oy":6},
  shaman_gr04:{"wh":354.8,"ax":0.484,"ox":0,"oy":6},
  shaman_gr05:{"wh":340.8,"ax":0.462,"ox":0,"oy":6},
  shaman_gr06:{"wh":327.9,"ax":0.485,"ox":0,"oy":6},
  shaman_gr07:{"wh":355.9,"ax":0.496,"ox":0,"oy":6},
  shaman_gr08:{"wh":353.7,"ax":0.496,"ox":0,"oy":6},
  shaman_gr09:{"wh":362.3,"ax":0.496,"ox":0,"oy":6},
  shaman_gr10:{"wh":365.5,"ax":0.517,"ox":0,"oy":6},
  shaman_gr11:{"wh":368.8,"ax":0.525,"ox":0,"oy":6}});
for(let i=1;i<=11;i++){ const n='shaman_gr'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// shaman_gh set (shaman_gh01..08), same pipeline
Object.assign(FRAME_CFG,{
  shaman_gh01:{"wh":373.8,"ax":0.5,"ox":0,"oy":6},
  shaman_gh02:{"wh":370.2,"ax":0.472,"ox":0,"oy":6},
  shaman_gh03:{"wh":354.4,"ax":0.484,"ox":0,"oy":6},
  shaman_gh04:{"wh":358.8,"ax":0.477,"ox":0,"oy":6},
  shaman_gh05:{"wh":365.8,"ax":0.487,"ox":0,"oy":6},
  shaman_gh06:{"wh":368.5,"ax":0.519,"ox":0,"oy":6},
  shaman_gh07:{"wh":374.6,"ax":0.531,"ox":0,"oy":6},
  shaman_gh08:{"wh":374.6,"ax":0.495,"ox":0,"oy":6}});
for(let i=1;i<=8;i++){ const n='shaman_gh'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// pyro_gr set (pyro_gr01..11), same pipeline
Object.assign(FRAME_CFG,{
  pyro_gr01:{"wh":354.1,"ax":0.455,"ox":0,"oy":6},
  pyro_gr02:{"wh":345.8,"ax":0.56,"ox":0,"oy":6},
  pyro_gr03:{"wh":331.2,"ax":0.575,"ox":0,"oy":6},
  pyro_gr04:{"wh":329.1,"ax":0.498,"ox":0,"oy":6},
  pyro_gr05:{"wh":329.1,"ax":0.484,"ox":0,"oy":6},
  pyro_gr06:{"wh":324.9,"ax":0.502,"ox":0,"oy":6},
  pyro_gr07:{"wh":284.3,"ax":0.494,"ox":0,"oy":6},
  pyro_gr08:{"wh":345.8,"ax":0.529,"ox":0,"oy":6},
  pyro_gr09:{"wh":339.5,"ax":0.548,"ox":0,"oy":6},
  pyro_gr10:{"wh":343.7,"ax":0.512,"ox":0,"oy":6},
  pyro_gr11:{"wh":344.7,"ax":0.547,"ox":0,"oy":6}});
for(let i=1;i<=11;i++){ const n='pyro_gr'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
// pyro_gh set (pyro_gh01..08), same pipeline
Object.assign(FRAME_CFG,{
  pyro_gh01:{"wh":353.7,"ax":0.465,"ox":0,"oy":6},
  pyro_gh02:{"wh":347.0,"ax":0.474,"ox":0,"oy":6},
  pyro_gh03:{"wh":336.3,"ax":0.512,"ox":0,"oy":6},
  pyro_gh04:{"wh":347.0,"ax":0.517,"ox":0,"oy":6},
  pyro_gh05:{"wh":350.3,"ax":0.554,"ox":0,"oy":6},
  pyro_gh06:{"wh":352.0,"ax":0.547,"ox":0,"oy":6},
  pyro_gh07:{"wh":352.8,"ax":0.484,"ox":0,"oy":6},
  pyro_gh08:{"wh":354.5,"ax":0.46,"ox":0,"oy":6}});
for(let i=1;i<=8;i++){ const n='pyro_gh'+String(i).padStart(2,'0'); loadSpr(n,FRAME_CFG[n]); }
for(const c of ['sword','mage','fist','shaman','pyro']) for(const k of 'cde') loadSpr(c+'_'+k,(typeof FRAME_CFG!=='undefined'&&FRAME_CFG[c+'_'+k])||{});

// ============================================================ combat helpers
function addCrack(lx,ly){
  if(E.cracks.length>18) E.cracks.shift();
  const pts=[[clamp(lx,-60,60),clamp(ly,-140,140)]]; let a=rand(0,TAU);
  for(let i=0;i<6;i++){ a+=rand(-.9,.9); const p=pts[pts.length-1]; pts.push([p[0]+Math.cos(a)*rand(14,34),p[1]+Math.sin(a)*rand(14,34)]); }
  E.cracks.push({pts,t:1});
}
function hit(d,x,y,o={}){
  combo++; comboT=2.4; comboPop=1;
  if(E.dead) return false;
  const crit=o.crit||Math.random()<.14; if(crit&&!o.crit) d=Math.round(d*1.9);
  d=Math.round(d*rand(.92,1.08)); E.hp-=d; E.flash=1; E.vkx+=(o.kb??1)*260; E.vky+=(o.kby??0)*260; totalDmg+=d;
  dmgText(x,y-30,d,crit);
  if(o.crack||Math.random()<.45) addCrack(x-E.x+rand(-20,20),y-E.y+rand(-20,20));
  if(E.hp<=0 && !o.noKill){ E.hp=0; after(.06,kill); }
  if(E.hp<0) E.hp=0;
  return true;
}
let impactHeat=0;
function impact(x,y,pw=1,c='#ffd27a',o={}){
  const hk=1/(1+impactHeat*.6); impactHeat+=pw;
  const n=Math.round(16*pw+8);
  for(let i=0;i<n;i++){ const a=o.dir!=null?o.dir+rand(-.9,.9):rand(0,TAU); spark(x,y,a,rand(300,1300)*(.6+pw*.4),{c:Math.random()<.45?'#ffffff':c,life:rand(.15,.45)*(.7+pw*.3),w:rand(1.5,3.5)*Math.sqrt(pw)}); }
  const ia=gl?.5:1; gl0(x,y,70*pw,'#ffffff',.14,{a:hk*ia}); gl0(x,y,150*pw,c,.35,{grow:200*pw,a:hk*ia});
  ring(x,y,900*pw,c,.32,{w:5*pw});
  light(x,y,380*pw,c,.35,.3*hk);
  if(pw>=1.4){ ring(x,y,1500*pw,'#ffffff',.22,{w:3}); flare(x,y,900*pw,26*pw,c,.3); shock(x,y,.5*Math.min(pw,2)); for(let i=0;i<pw*3;i++) smoke(x+rand(-30,30),y+rand(-30,30),rand(20,40)); }
  trauma=Math.min(1.25,trauma+.13*pw); hitstop=Math.max(hitstop,Math.min(.16,.03*pw)); post.ca=Math.min(.05,post.ca+.006*pw); cam.zp+=.012*pw;
  if(!o.silent) SFX.boom(pw*.65,o.vol??.8);
  buzz(Math.round(Math.min(60,10+pw*15)));
}
function explode(x,y,s=1,c1='#ffb347',c2='#ff3b30',o={}){ const r=Math.min(s,1.6); fireBurst(x,y,Math.min(s,2.6),o.pal??palOf(c1));
  for(let i=0;i<60*s;i++) spark(x,y,rand(0,TAU),rand(400,2200)*Math.sqrt(s),{c:pick(['#ffffff',c1,c2,'#fff3c4']),life:rand(.3,.9),w:rand(2,5)*Math.sqrt(s),len:.04});
  const ga=gl?.35:1; gl0(x,y,110*r,'#ffffff',.18,{grow:380*r,a:.8*ga}); gl0(x,y,260*r,c1,.6,{grow:240*r,a:.55*ga}); gl0(x,y,180*r,c2,1.0,{grow:220*r,a:.55*ga});
  if(!gl) for(let i=0;i<14*s;i++){ const a=rand(0,TAU), r=rand(20,120)*s; gl0(x+Math.cos(a)*r,y+Math.sin(a)*r,rand(40,110)*s,pick([c1,c2,'#ffe08a']),rand(.4,.9),{vx:Math.cos(a)*rand(100,500)*s,vy:Math.sin(a)*rand(100,500)*s-100,drag:.15,a:.8*ga}); }
  ring(x,y,1300*s,c1,.5,{w:10*s}); if(!gl) ring(x,y,2400*s,'#ffffff',.3,{w:4*s}); ring(x,y,700*s,c2,.8,{w:16*s,dec:.15});
  ring(x,GROUND,1800*s,c1,.6,{w:7*s,sy:.16});
  for(let i=0;i<12*s;i++) smoke(x+rand(-80,80)*s,y+rand(-60,60)*s,rand(30,70)*s,{vx:rand(-200,200)*s,vy:rand(-260,-40),grow:rand(60,140),a:.55,life:rand(1.6,3.2)});
  const gy=Math.min(GROUND,y+200);
  for(let i=0;i<10*s;i++) debris(x+rand(-80,80),gy-5,{vx:rand(-700,700)*s,vy:rand(-1400,-400)*Math.sqrt(s),s:rand(5,16)});
  add({k:'decal',x,y:GROUND,r:150*s,life:14}); light(x,y,900*r,c1,.8,.4); flare(x,y,2400*s,40*s,c1,.5);
  shock(x,y,Math.min(1.6,.7*s),1.2); post.flash=Math.min(.6,post.flash+.2*s); trauma=Math.min(1.3,trauma+.45*s);
  hitstop=Math.max(hitstop,Math.min(.2,.07*s)); post.ca=Math.min(.06,post.ca+.02*s); cam.zp+=.03*s;
  if(!o.silent) SFX.boom(1.2*s,1);
  buzz([Math.round(Math.min(200,60*s)),40,Math.round(Math.min(300,90*s))]);
}
function setInv(dur,mode='inv'){ post.invT=dur; if(mode==='inv'){post.inkA=[1,1,1];post.inkB=[0,0,0];} else if(mode==='red'){post.inkA=[.05,0,.02];post.inkB=[1,.95,.9];} else {post.inkA=[0,0,0];post.inkB=[1,1,1];} }
function focus(x,y,z,t){ cam.fx=x; cam.fy=y; cam.fz=z; cam.ft=t; }
function slow(s,hold){ timeScale=s; slowHold=hold; }
function dashTo(x,c='#55ddff'){
  const x0=pl.x; const J=pl.j||joints(pl);
  for(let i=0;i<7;i++){ const k=i/7; add({k:'ghost',j:shiftJ(J,(x-x0)*k),life:.18+k*.14,c}); }
  const y=J.hip[1];
  for(let i=0;i<16;i++){ const yy=y+rand(-120,90), xa=Math.min(x0,x)+rand(-60,40), xb=Math.max(x0,x)+rand(-40,60); add({k:'line',x1:xa,y1:yy,x2:xb,y2:yy,life:rand(.12,.3),c:'#bdf3ff',w:rand(1,3)}); }
  for(let i=0;i<10;i++) smoke(x0+rand(-20,20),GROUND-8,rand(10,22),{vx:-Math.sign(x-x0)*rand(80,300),vy:rand(-60,-10),a:.4,life:rand(.6,1.2)});
  pl.x=x; for(const p of [...pl.scarf,...pl.coat]){ p.px=p.x; p.x+=x-x0; } SFX.whoosh(1.3,.7);
}

// ============================================================ moves
function enemyPt(rx=0,ry=0){ return [E.x+E.kx+rx, E.y+E.ky+ry]; }
function lerpAng(a,b,k){ let d=b-a; while(d>Math.PI) d-=TAU; while(d<-Math.PI) d+=TAU; return a+d*k; }
const IDLE=()=>CLASSES[pl.cls].idle;
let orb=null, sun=null, orbF=null;

// ---------- basic attacks (tap)
// basic slash as one authored in-place attack (12 frames): ready - draw - raise - wind-up | cut | impact | follow-through - recoil - re-sheath - ready.
// The slash arc starts on the mid-cut frame and the hit, sparks and shake fire on the impact frame. index.html?slash=old plays the previous 4-hit chain instead.
const SLASH_OLD=/[?&]slash=old/.test(location.search);
function slashSeq(){
  const q=anim.seq; if(q&&q.slash&&q.i<(q.commit??8)) return;     // committed until the recoil starts
  chain++; chainT=1.3; const tx=E.x-250; if(Math.abs(pl.x-tx)>30) dashTo(tx);
  pl.ps=42; pl.target='slash1';
  const A={a0:-2.0,a1:.7,r:265,sy:1,rot:0,c:'#ff6a85'}; let sx, sy;
  const arcs=()=>{ sx=pl.x+20; sy=pl.j.nk[1]+10;
    add({k:'arc',x:sx,y:sy,...A,th:70,life:.34,sw:.05}); add({k:'arc',x:sx,y:sy,...A,r:A.r*.82,th:30,c:'#ffffff',life:.22,sw:.045}); SFX.slash(1,.8); };
  const strike=()=>{ const [ex,ey]=enemyPt(rand(-40,0),sy-E.y+rand(-20,30)-E.ky);
    hit(rand(900,1500),ex,ey,{kb:1,kby:0}); impact(ex,ey,1.05,'#ff6a85',{dir:.6}); vfx('impact',ex,ey,{sc:.55,rot:rand(0,TAU)});
    for(let i=0;i<10;i++) spark(ex,ey,.6+rand(-.25,.25),rand(900,2000),{c:'#ffffff',w:2,len:.05,life:rand(.15,.3)}); };
  if(GIFSEQ&&spr('sword_gs08')){
    // three ChatGPT GIF sets as a 3-hit chain: diagonal cut, rising cut, spinning horizontal finisher. Each GIF starts and ends sheathed;
    // a hit chained in while the previous one recoils skips its sheathed opening (skip) so the blade does not pop back into the scabbard.
    // commit = step index from which the next tap may cut in. Arcs are laid on the painted swing; the hit lands as the blade crosses in front.
    const n=(chain-1)%3, chained=!!(q&&q.slash);
    const cut=(names,c,o,hitFn)=>()=>{ SFX.whoosh(1.1+n*.1,.7); const B=swingArcs(names,c,o); if(B){ sx=B.x; sy=B.y; } else arcs(); SFX.slash(1+n*.06,n===2?1.1:.8); after(.025,hitFn||strike); };
    const rise=()=>{ const [ex,ey]=enemyPt(rand(-40,0),sy-E.y+rand(-30,10)-E.ky); hit(rand(1000,1600),ex,ey,{kb:.8,kby:-.8}); impact(ex,ey,1.15,'#ff9aa8',{dir:-1.1}); vfx('impact',ex,ey,{sc:.6,rot:rand(0,TAU)});
      for(let i=0;i<10;i++) spark(ex,ey,-1.1+rand(-.25,.25),rand(900,2000),{c:'#ffffff',w:2,len:.05,life:rand(.15,.3)}); };
    const spin=()=>{ const G=bladeW('gu07'); if(!G) return; const [gx,gy]=G.b, r=Math.hypot(G.t[0]-gx,G.t[1]-gy)*.95, f=pl.f;   // horizontal cut seen from the side: a flat ellipse, behind -> in front -> ahead
      const A={x:gx+r*.25*f,y:gy-r*.2,sy:.34,rot:0,a0:f>0?Math.PI+.35:-.35,a1:f>0?-.2:Math.PI+.2}; sx=gx; sy=gy;
      if(!vfxSwing({x:A.x,y:A.y,r,a0:A.a0,a1:A.a1},{k:1.1,wy:.4,hue:45})){ add({k:'arc',...A,r,th:95,c:'#ffd36a',life:.36,sw:.06}); add({k:'arc',...A,r:r*.82,th:40,c:'#ffffff',life:.24,sw:.055}); } SFX.whoosh(1.3,.8); SFX.slash(1.18,1.1);
      after(.03,()=>{ const [ex,ey]=enemyPt(rand(-40,0),sy-E.y+rand(-20,20)-E.ky); hit(3200,ex,ey,{kb:2,kby:-.4,crack:true}); impact(ex,ey,2,'#ffd36a',{dir:0}); vfx('impact',ex,ey,{sc:1,rot:0});
        for(let i=0;i<14;i++) spark(ex,ey,rand(-.3,.3),rand(1100,2400),{c:'#ffffff',w:2.4,len:.06,life:rand(.15,.35)});
        cutScreen(ex,ey,0,.015,.12); focus(lerp(pl.x,E.x,.5),CY-20,1.08,.5); post.blur=.06; ring(ex,ey,600,'#ffd36a',.6,{w:12}); }); };
    const done=()=>{ pl.target=IDLE(); pl.ps=12; };
    const SETS=[
      {skip:2,commit:8,steps:[                               // 1 · diagonal cut (gs) - t from the tap
        ['gs01',.04],                                        // 0.00  ready
        ['gs02',.05],                                        // 0.04  ANTICIPATION  hand to the hilt
        ['gs03',.05],                                        // 0.09                grips
        ['gs04',.06],                                        // 0.14                sinks into the draw
        ['gs05',.06,{kick:[-1,.8]}],                         // 0.20                drawing
        ['gs06',.12],                                        // 0.26                blade out level, held (slowest beat)
        ['gs07',.04,{tr:1,on:cut(['gs06','gs07'],'#ff6a85',{dir:1}),kick:[2.2,-2]}],   // 0.38  ATTACK+IMPACT
        ['gs08',.10,{tr:1,kick:[1.2,-1.2]}],                      // 0.42                blade carried through to the back
        ['gs09',.16,{kick:[.6,1]}],                          // 0.52  FOLLOW-THROUGH
        ['gs10',.11,{kick:[-.9,.6]}],                        // 0.68  RECOIL        blade lifts
        ['gs11',.12],                                        // 0.79  RECOVERY      re-sheath
        ['gs12',.08,{on:done}]]},                            // 0.91  ready (ends 0.99)
      {skip:2,commit:8,steps:[                               // 2 · rising cut (gt)
        ['gt01',.04],                                        // 0.00  ready
        ['gt02',.05],                                        // 0.04  ANTICIPATION  draws
        ['gt03',.06,{kick:[-.8,.6]}],                        // 0.09                blade out low
        ['gt04',.07,{kick:[-.6,.5]}],                        // 0.15                blade to the ground (short hold: in a chain it follows a held recoil)
        ['gt05',.04,{tr:1,kick:[2,-1.8]}],                   // 0.27  ATTACK        sweeps up
        ['gt06',.04,{tr:1,on:cut(['gt04','gt05','gt06'],'#ff9aa8',{dir:-1,ext:.1},rise)}],   // 0.31  IMPACT  the arc covers the upward sweep to where the blade is now
        ['gt07',.06,{tr:1,kick:[1,-1]}],                          // 0.35
        ['gt08',.16,{kick:[.5,.9]}],                         // 0.41  FOLLOW-THROUGH blade high, held
        ['gt09',.12],                                        // 0.57
        ['gt10',.10,{kick:[-.8,.6]}],                        // 0.69  RECOVERY      down to the scabbard
        ['gt11',.10],                                        // 0.79
        ['gt12',.08,{on:done}]]},                            // 0.89  ready (ends 0.97)
      {skip:4,commit:9,steps:[                               // 3 · horizontal finisher (gu) - blade in hand on every drawn frame; chained in, it starts at the wind-up
        ['gu01',.04],                                        // 0.00  ready
        ['gu02',.05],                                        // 0.04  ANTICIPATION  draws
        ['gu03',.05],                                        // 0.09                blade out
        ['gu04',.06,{kick:[-.6,.5]}],                        // 0.14                levels it at the enemy
        ['gu05',.12,{kick:[-1,.8]}],                         // 0.20                pulled back left, hips twisted, held (slowest beat)
        ['gu06',.04,{tr:1,on:spin,kick:[2.6,-2.4]}],         // 0.32  ATTACK+IMPACT  sweeps across in front
        ['gu07',.06,{tr:1,kick:[1.2,-1.2]}],                 // 0.36                blade out ahead
        ['gu08',.24,{kick:[.4,.8]}],                         // 0.42  FOLLOW-THROUGH full extension, held (gu09, a flick back behind him, is left out: it read as the cut rewinding)
        ['gu10',.10,{kick:[-.8,.6]}],                        // 0.68  RECOVERY      blade down
        ['gu11',.10],                                        // 0.78                to the scabbard
        ['gu12',.08],                                        // 0.88
        ['gu13',.06],                                        // 0.96
        ['gu14',.06,{on:done}]]}];                           // 1.02  ready (ends 1.08)
    const S=SETS[n]; plSeq(chained?S.steps.slice(S.skip):S.steps); anim.seq.slash=true; anim.seq.commit=S.commit-(chained?S.skip:0); return; }
  plSeq([                                                    // t     beat
    ['s01',.04],                                             // 0.00  ready
    ['s02',.07],                                             // 0.04  ANTICIPATION  draw
    ['s03',.08],                                             // 0.11                blade rises
    ['s04',.17,{kick:[-1,.8]}],                              // 0.19                full wind-up, held (slowest beat)
    ['s05',.04,{on:()=>SFX.whoosh(1.1,.7),kick:[1.5,-1]}],   // 0.36  ATTACK        cut begins
    ['s06',.03,{on:arcs}],                                   // 0.40                mid-cut, fastest frame - the slash arc starts here
    ['s07',.10,{on:strike,kick:[2.6,-2.4]}],                 // 0.43  IMPACT        hit, sparks, shake; held
    ['s08',.17,{kick:[.6,1]}],                               // 0.53  FOLLOW-THROUGH blade past the front leg
    ['s09',.11,{kick:[-.9,.6]}],                             // 0.70  RECOIL        torso rebounds
    ['s10',.08],                                             // 0.81  RECOVERY      blade to the scabbard
    ['s11',.07],                                             // 0.89                sliding in
    ['s12',.06,{on:()=>{ pl.target=IDLE(); pl.ps=12; }}]]);  // 0.96                ready (ends 1.02); the skeleton drops its sword pose with the sheathed frame
  anim.seq.slash=true;
}
function moveSlash(){
  if(lock) return; if(!SLASH_OLD&&spr('sword_s07')) return slashSeq();
  const n=chain%4; chain++; chainT=1.05;
  const tx=E.x-250; if(Math.abs(pl.x-tx)>30) dashTo(tx);
  pl.ps=42; pl.target=['slash1','slash2','slash3','slashU'][n];
  const J=pl.j||joints(pl), sx=pl.x+20, sy=J.nk[1]+10;
  const A=[{a0:-2.0,a1:.7,r:265,sy:1,rot:0,c:'#ff6a85'},{a0:1.0,a1:-1.9,r:265,sy:1,rot:.15,c:'#ff9aa8'},
           {a0:-.9,a1:.9,r:330,sy:.33,rot:.12,c:'#ff6a85'},{a0:1.4,a1:-2.4,r:300,sy:1,rot:0,c:'#ffd36a'}][n];
  add({k:'arc',x:sx,y:sy,...A,th:n===3?95:70,life:.34,sw:.07});
  add({k:'arc',x:sx,y:sy,...A,r:A.r*.82,th:30,c:'#ffffff',life:.22,sw:.06});
  SFX.whoosh(1.1+n*.1,.7); SFX.slash(1+n*.06,n===3?1.1:.8);
  after(.05,()=>{
    const [ex,ey]=enemyPt(rand(-40,0),sy-E.y+rand(-20,30)-E.ky);
    const dir=n===1||n===3?-1.1:n===2?0:.6;
    hit(n===3?3200:rand(900,1500),ex,ey,{kb:n===3?2:1,kby:n===3?-1.5:0,crack:n===3});
    impact(ex,ey,n===3?2:1.05,n===3?'#ffd36a':'#ff6a85',{dir});
    for(let i=0;i<10;i++) spark(ex,ey,dir+rand(-.25,.25),rand(900,2000),{c:'#ffffff',w:2,len:.05,life:rand(.15,.3)});
    if(n===3){ cutScreen(ex,ey,-1.1,.015,.12); focus(lerp(pl.x,E.x,.5),CY-20,1.08,.5); post.blur=.06; ring(ex,ey,600,'#ffd36a',.6,{w:12}); }
  });
}

// ---------- shared ultimate beats
function ultBegin(col){
  if(lock) return false; lock=true; chain=0; chainT=0; anim.seq=null;
  if(E.dead) E.respawn=0;
  if(Math.abs(pl.x-pl.home)>30) dashTo(pl.home,col);
  pl.auraC=col; pl.visible=true; return true;
}
function opening(){ ov.lbT=1; ov.dimT=.72; ov.focusT=.6; SFX.rise(1.5,.45); duck(.85,.1); stamp('얼티밋',{x:.24,y:.24,size:.1,life:1.3,c:'#ffcf4a'}); }
function tension(){ const c=pl.auraC, J=pl.j; SFX.heart(1); after(.75,()=>SFX.heart(.8)); cam.rollT=(Math.random()<.5?-1:1)*.045;
  for(let i=0;i<22;i++) debris(pl.x+rand(-380,380),GROUND-4,{vx:rand(-20,20),vy:rand(-260,-90),g:-90,s:rand(3,11),life:rand(1.4,2.4)});
  for(let i=0;i<5;i++) after(i*.14,()=>{ const x=pl.x+rand(-260,260); add({k:'bolt',lines:genBolt(pl.x+rand(-30,30),GROUND-rand(20,200),x,GROUND,36,2.5,[],2),life:.22,c}); });
  ring(pl.x,GROUND,1500,c,.7,{w:5,sy:.16}); light(pl.x,J.nk[1],700,c,.9,.55); }
function ultCut(i){ tension(); const C=CLASSES[pl.cls], u=C.ults[i]; cutin={t:0,dur:1.5,...C.cut,title:u.name,sub:u.en}; SFX.click(); SFX.whoosh(.7,1); SFX.boom(1.2,.6); }
function banner(i){ const u=CLASSES[pl.cls].ults[i]; add({k:'banner',name:u.name,en:u.en,c:CLASSES[pl.cls].cut.subc,life:2.8}); }
function camCut(x,y,z,hold=99){ cam.x=cam.fx=x; cam.y=cam.fy=y; cam.z=cam.fz=z; cam.ft=hold; }
function resetChains(){ for(const p of [...pl.scarf,...pl.coat]) p.init=false; }
function ultEnd(t){
  after(t,()=>{ pl.target=IDLE(); pl.ps=10; pl.auraT=0; pl.airT=0; pl.visible=true; pl.eyeC=CLASSES[pl.cls].eye; pl.auraC=CLASSES[pl.cls].aura;
    ov.lbT=0; ov.dimT=0; ov.redT=0; ov.focusT=0; post.grayT=0; focus(VW/2,CY,1,0); E.liftT=0; cam.rollT=0; });
  after(t+.4,()=>{ lock=false; });
}
// degrees to hue-rotate the red slash / gold impact art onto a colour
function hueTo(c){ const [r,g,b]=rgbOf(c), mx=Math.max(r,g,b), mn=Math.min(r,g,b); if(mx-mn<.05) return 0; let h=mx===r?((g-b)/(mx-mn))%6:mx===g?(b-r)/(mx-mn)+2:(r-g)/(mx-mn)+4; h=h*60; if(h<0) h+=360; return h-350; }
function megaFinish(ex,ey,c1,c2,s){
  { const pal=palOf(c1), top=skyTop()-240; SFX.sub(1); cam.roll=(Math.random()<.5?-1:1)*.07; cam.rollT=0; cloudHole.x=ex; cloudHole.y=ey-200; cloudHole.r=120; cloudHole.s=1;
    after(.1,()=>setInv(.05,'black')); after(.17,()=>setInv(.04,'inv'));
    fire({x:ex,y:GROUND+20,x2:ex,y2:top,r:105,r2:60,i:1.15,type:pal?2:1,pal,life:1.5,fin:.03,fade:1.1});
    fire({x:ex,y:GROUND,r:38,i:1.1,type:pal?2:0,pal,life:2.1,fin:.02,fade:1.2,upd:(f,dt)=>{ f.x-=1750*dt; f.x2+=1750*dt; }});
    for(let i=0;i<16;i++){ const sd=i%2?1:-1, d=rand(70,760); after(d/2800,()=>add({k:'spike',x:ex+sd*d,h:rand(70,260)*(1-d/1000)+40,w:rand(20,48),lean:sd*rand(10,80),life:rand(3,4.6),c:c1})); }
    for(let i=0;i<26;i++){ const sd=i%2?1:-1; smoke(ex+sd*rand(40,160),GROUND-rand(10,60),rand(50,110),{c:'46,40,38',a:.5,vx:sd*rand(700,1700),vy:rand(-120,-20),grow:rand(60,130),life:rand(1.6,2.8)}); }
    for(let i=0;i<3;i++) after(.05+i*.09,()=>add({k:'bolt',lines:genBolt(ex+rand(-600,600),skyTop()-60,ex+rand(-220,220),ey+rand(-80,120),150,6,[]),life:.4,c:c1}));
    // two painted crescents turned to the ultimate's colours (the slash art is red; its hue is rotated to c1 / c2), and a big painted burst
    if(!(vfx('slash',ex,ey,{sc:2.6,rot:-.6,hue:hueTo(c1),fd:.06})&&vfx('slash',ex,ey,{sc:2.3,rot:2.4,sy:-1,hue:hueTo(c2),fd:.07}))){
    add({k:'arc',x:ex,y:ey,a0:-2.5,a1:.8,r:560,sy:.75,rot:.25,th:250,c:c1,life:.7,sw:.09}); add({k:'arc',x:ex,y:ey,a0:.6,a1:3.9,r:520,sy:.7,rot:-.3,th:220,c:c2,life:.75,sw:.11}); }
    vfx('impact',ex,ey,{sc:1.7,hue:hueTo(c1)-50});
    for(let i=0;i<30;i++) debris(ex+rand(-500,500),GROUND-4,{vx:rand(-80,80),vy:rand(-520,-160),g:120,s:rand(4,14),life:rand(2,3.2)}); }
  if(gl) after(.35,()=>{ for(let i=0;i<34;i++) smoke(ex+rand(-450,450),ey+rand(-260,220),rand(80,170),{c:'26,22,24',a:.62,vx:rand(-380,380),vy:rand(-260,-30),grow:rand(90,190),life:rand(2.6,4.2)}); });
  explode(ex,ey,s,c1,c2,{silent:true}); SFX.boom(4,1); SFX.thunder(1); SFX.shatter(.8);
  after(.12,()=>{ shock(ex,ey,1.4,.9); ring(ex,ey,2600,c1,.5,{w:10}); ring(ex,GROUND,2200,c2,.7,{w:8,sy:.16}); });
  after(.26,()=>shock(ex,ey,1.2,1.4));
  post.flash=gl?.24:.4; trauma=1.4; slow(.3,.6); ov.focusT=.6; post.grayT=0;
  for(let i=0;i<40;i++) debris(ex+rand(-300,300),GROUND-5,{vx:rand(-1200,1200),vy:rand(-2200,-600),s:rand(6,22)});
}
function embers(c,n=80){ for(let i=0;i<n;i++) gl0(rand(-100,VW+100),skyTop()+rand(0,500),rand(3,7),pick([c,'#ffffff']),rand(2.5,4.5),{vy:rand(60,160),a:rand(.5,.9),sway:rand(0,TAU)}); }

// ================= 검사: 멸천일섬
function ultMetten(){
  if(!ultBegin('#ff3355')) return;
  pl.target='charge'; pl.ps=10; pl.auraT=1.3; pl.eyeC='#ffcf4a';
  opening(); ov.redT=1; post.grayT=.35;
  camCut(pl.x+30,CY+70,1.7,1.4); ring(pl.x,GROUND,1400,'#ff3355',.8,{w:6,sy:.16});
  add({k:'pillar',x:pl.x-30,w:90,life:2.4,c:'#ff3355',zb:true});   // behind him: the frames must stay readable
  after(.6,()=>ultCut(0));
  // the character's beats run as the `on` of the frame they belong to (timeline at the end of this function)
  const vanish=()=>{
    pl.visible=false; SFX.slash(.7,1.2); post.flash=.6; focus(E.x,CY-10,1.15,99); ov.focusT=1; post.grayT=.2;
    for(let i=0;i<10;i++) add({k:'ghost',j:shiftJ(pl.j,i*(E.x-pl.x)/10),life:.2+i*.03,c:'#ff3355'});
  };
  const N=26, D=.25;   // D: extra beat of the held crouch after the cut-in clears, before the launch
  for(let i=0;i<N;i++) after(2.2+D+i*.05,()=>{
    let [ex,ey]=enemyPt(rand(-60,60),rand(-120,120)), a=rand(0,Math.PI);
    // GIF frames: a swing pose flashes beside the enemy (alternating sides, some in the air) and the cut comes off ITS blade:
    // the crescent ends at that pose's blade tip and the hit lands there
    const G=GIFSEQ&&spr('sword_gu06')?(()=>{ const f=i%2?-1:1, fr=pick(['gs07','gt06','gu06','gm10','gs08','gt07']), up=i%3===2?rand(120,320):0, x=E.x-f*rand(150,210), base=GROUND+6-up;
      add({k:'ghost',fr,x,base,f,life:.16,c:'#ffcf4a'}); return frameBlade(fr,x,base,f); })():null;
    if(G){ const [gx,gy]=G.b, ta=Math.atan2(G.t[1]-gy,G.t[0]-gx), r=Math.hypot(G.t[0]-gx,G.t[1]-gy), d=Math.random()<.5?-1:1;
      vfxSwing({x:gx,y:gy,r,a0:ta-d*1.5,a1:ta+d*.25},{k:1.25,hue:i%3===1?50:0,fd:.03}); ex=G.t[0]; ey=G.t[1]; a=ta+d*Math.PI/2; }
    else if(!vfx('slash',ex,ey,{rot:rand(0,TAU),sc:rand(.55,.85),sy:Math.random()<.5?-1:1,hue:i%3===1?50:0,fd:.03}))
      add({k:'arc',x:ex,y:ey,a0:a-1.2,a1:a+1.2,r:rand(160,300)*(gl?1.25:1),sy:rand(.3,1),rot:rand(0,TAU),th:rand(40,70)*(gl?1.5:1),c:pick(['#ff4a6a','#ffcf4a','#ff8aa0']),life:.25,sw:.04});
    const L=rand(700,1300), dx=Math.cos(a)*L, dy=Math.sin(a)*L;
    if(!gl||i%3===0) add({k:'line',x1:ex-dx,y1:ey-dy,x2:ex+dx,y2:ey+dy,life:.35,c:pick(['#ffffff','#ff4a6a','#ffcf4a']),w:rand(4,10)*(gl?.8:1),grow:true});
    if(i%4===0) vfx('impact',ex,ey,{sc:.45,rot:rand(0,TAU)});
    hit(rand(1400,2600),ex,ey,{noKill:true,kb:rand(-.6,.6)});
    impact(ex,ey,.55,pick(['#ff4a6a','#ffcf4a']),{silent:true,dir:a});
    if(!G) add({k:'ghost',j:shiftJ(pl.j,ex-pl.j.hip[0]+rand(-80,80),ey-pl.j.hip[1]+rand(-40,120)),life:.12,c:'#ffcf4a'});
    SFX.slash(rand(.85,1.3),.55); if(i%3===0) SFX.boom(.6,.5);
    post.ca=Math.min(.05,post.ca+.008); post.blur=Math.max(post.blur,.05);
  });
  // phase 2 - heaven cleave from above
  after(3.6+D,()=>{ setInv(.14,'red'); stamp('제로',{x:.72,y:.36,size:.3,life:.8}); slow(.05,.35); duck(.1,.4); ov.focusT=1; });
  const reappear=()=>{
    pl.visible=true; pl.x=E.x-METTEN_REACH-80; pl.air=pl.airT=300; pl.target='slashU'; pl.ps=30; resetChains();
    camCut(E.x-110,CY-130,.9,99); SFX.rise(.55,.5);
    const J=pl.j||joints(pl); const ry=GROUND-pl.air-170; if(GIFSEQ&&vfx('impact',pl.x+20*pl.f,ry,{sc:.8})) light(pl.x,ry,700,'#ffcf4a',.6,.5);   // reappears in a burst of light, where he now is (pl.j is still the old pose here)
    else { add({k:'line',x1:pl.x+10,y1:J.nk[1]-20,x2:pl.x+10,y2:skyTop()-200,life:.35,c:'#ffcf4a',w:26,grow:true,zb:true});
    light(pl.x,J.nk[1]-200,900,'#ffcf4a',.6,.6); ring(pl.x,J.nk[1]-60,900,'#ffcf4a',.5,{w:6}); }
  };
  const cleave=()=>{
    const [ex,ey]=enemyPt(0,0); pl.target='slash1'; pl.ps=60;
    // the blade's path from overhead to the ground, in front of him - on the painted swing when the GIF frames play
    if(!(GIFSEQ&&swingArcs(['gm09','gm10','gm11'],'#ff3355',{dir:1,k:1.6,th:130,life:.3,sw:.012,ext:.2}))){
    add({k:'arc',x:pl.x+70,y:GROUND-250,a0:-1.75,a1:1.15,r:240,sy:1.15,rot:0,th:34,c:'#ffffff',life:.22,sw:.012});
    add({k:'arc',x:pl.x+70,y:GROUND-250,a0:-1.9,a1:1.15,r:250,sy:1.15,rot:0,th:130,c:'#ff3355',life:.3,sw:.012}); }
    { const top=skyTop()-100, bot=GROUND+80, V=VFX.cleave; vfx('cleave',ex,(top+bot)/2,{sc:(bot-top)/V.h*1.05}); }   // ChatGPT vertical cut beam
    add({k:'line',x1:ex,y1:skyTop()-100,x2:ex,y2:GROUND+80,life:.9,c:'#ffffff',w:40,grow:true});
    add({k:'line',x1:ex,y1:skyTop()-100,x2:ex,y2:GROUND+80,life:.6,c:'#ff3355',w:120,grow:true});
    cutScreen(ex,ey,Math.PI/2,.045,.35); hit(rand(30000,40000),ex,ey,{crit:true,noKill:true,kb:0,kby:2,crack:true});
    impact(ex,ey,2.4,'#ffcf4a',{silent:true}); vfx('impact',ex,ey,{sc:1.5}); SFX.slash(.5,1.3); SFX.boom(2.6,1);
    fissure(ex,900,'#ff4a6a'); ring(ex,GROUND,2000,'#ff3355',.6,{w:8,sy:.14}); slow(.25,.4); trauma=1.1;
  };
  const dashHome=()=>{ pl.airT=pl.air=0; dashTo(pl.home,'#ff3355'); pl.target='sheath'; pl.ps=12; resetChains(); camCut(VW/2,CY,1.05,0); ov.dimT=.8; post.grayT=.6; };
  const click=()=>{ SFX.click(); duck(.15,.35); stamp('슬래시',{x:.5,y:.45,size:.3,life:1}); };
  after(6.15+D,()=>{
    const [ex,ey]=enemyPt(0,0); E.split={ang:.42,t:0}; post.grayT=0;
    hit(999999,ex,ey,{crit:true,noKill:true,kb:0}); setInv(.06,'red'); SFX.slash(.55,1.3); SFX.boom(2,.9); shock(ex,ey,1.1); trauma+=.6; slow(.25,.45); cutScreen(ex,ey,.42,.06,.5);
    for(let i=0;i<50;i++) spark(ex+rand(-220,220)*Math.cos(.42),ey+rand(-220,220)*Math.sin(.42),rand(0,1)<.5?.42:Math.PI+.42,rand(1200,3400),{c:pick(['#ffffff','#ffcf4a']),w:3,len:.06,g:0,life:rand(.3,.6)});
  });
  after(6.7+D,()=>{ const [ex,ey]=enemyPt(0,0); add({k:'pillar',x:ex,w:300,life:1.8,c:'#ff3355'}); fissure(ex,1500,'#ffcf4a'); setInv(.06,'inv'); megaFinish(ex,ey,'#ffcf4a','#ff1d3d',2.3); ov.redT=.6; });
  after(6.85+D,()=>kill(true));
  after(7.3+D,()=>{ banner(0); embers('#ff6a3a'); });
  ultEnd(9.4+D);
  // comparison switch: index.html?metten=old plays the same ultimate on the previous 5-key-frame state machine (no authored timeline)
  if(METTEN_OLD){ after(2.1+D,vanish); after(4.05+D,()=>{ reappear(); pl.x=E.x-30; pl.air=pl.airT=430; }); after(4.65+D,cleave); after(5.39+D,dashHome); after(5.79+D,click); return; }
  const out=k=>1-(1-k)*(1-k), acc=k=>k*k;
  const dive=()=>focus(E.x-80,CY+20,.95,99);
  if(GIFSEQ&&spr('sword_gm12')){ plSeq([                    // ChatGPT GIF set on the same beats
    ['gm02',.30,{kick:[-.5,.4]}],                            // 0.00   ANTICIPATION  hand over the hilt
    ['gm03',.28,{kick:[.5,.3]}],                             // 0.30                 sinks, grips
    ['gm04',1.62,{kick:[1.1,-.8]}],                          // 0.58                 deep draw crouch, held through the cut-in
    ['gm07',.15,{dx:70,ease:acc,kick:[3,-2.4]}],             // 2.20   LAUNCH        blade forward off the rear foot
    ['gm07',1.95,{on:vanish}],                               // 2.35                 gone - the 26-cut flurry plays
    ['gm06',.14,{on:reappear,air:[300,440],ease:out}],       // 4.30   RISE          blade low
    ['gm08',.30,{air:[440,455],ease:out,kick:[-1,.8]}],      // 4.44   ANTICIPATION  blade raised over the head
    ['gm09',.07,{tr:1,on:dive,air:[455,420],dx:20,ease:acc,kick:[1.4,-1]}],   // 4.74   ATTACK   blade behind the head, the cut starts
    ['gm10',.09,{tr:1,air:[420,-40],dx:60,on:()=>{ ['gm09','gm10'].forEach((fr,i)=>add({k:'ghost',fr,x:pl.x+(10+30*i)*pl.f,base:GROUND+6-300+i*170,f:pl.f,life:.1+i*.05,c:'#ff3355'})); }}],   // 4.81   dives with the blade - afterimages of the cut's own poses (overhead, mid-cut, landing) mark the path down
    ['gm11',.10,{tr:1,on:cleave,air:[0,0],kick:[2.6,-2.6]}],      // 4.90   IMPACT        lands, blade on the ground
    ['gm12',.50,{kick:[.8,1.2]}],                            // 5.00   FOLLOW-THROUGH blade flat on the ground; held
    ['gm13',.14,{kick:[-.8,.6]}],                            // 5.50   RECOVERY      rises
    ['gm14',.14,{on:dashHome}],                              // 5.64                 back home, blade level
    ['gm15',.26],                                            // 5.78   SHEATH
    ['gm16',3.61,{on:click,kick:[.3,-.3]}],                  // 6.04                 home (click) - held while the enemy splits
    ['gm01',.22]]); return; }                                // 9.65   back to ready
  plSeq([                                                    // t      beat
    ['m01',.30,{kick:[-.5,.4]}],                             // 0.00   ANTICIPATION  draws himself up, hand over the hilt
    ['m02',.28,{kick:[.5,.3]}],                              // 0.30                 sinks, grips
    ['m03',1.62,{kick:[1.1,-.8]}],                           // 0.58                 deep draw crouch, held through the cut-in and a beat after it
    ['m04',.15,{dx:70,ease:acc,kick:[3,-2.4]}],              // 2.20   LAUNCH        off the rear foot
    ['m04',1.95,{on:vanish}],                                // 2.35                 gone - the 26-cut flurry plays
    ['m13',.14,{on:reappear,air:[300,440],ease:out}],        // 4.30   RISE          shoots up, blade low
    ['m05',.30,{air:[440,455],ease:out,kick:[-1,.8]}],       // 4.44   ANTICIPATION  hangs at the top, blade behind the head
    ['m06',.07,{on:dive,air:[455,420],dx:20,ease:acc,kick:[1.4,-1]}],   // 4.74   ATTACK   the cut starts
    ['m07',.05,{air:[420,200],dx:40}],                       // 4.81                 dives with the blade, fastest frames
    ['m14',.04,{air:[200,-40],dx:20}],                       // 4.86                 feet reach the ground, blade past 45 degrees
    ['m08',.10,{on:cleave,air:[0,0],kick:[2.6,-2.6]}],       // 4.90   IMPACT        lands, blade on the ground - hit, flash, shake fire on this frame
    ['m15',.50,{kick:[.8,1.2]}],                             // 5.00   FOLLOW-THROUGH sinks under his own weight, blade flat; held
    ['m09',.14,{ox:-81,kick:[-.8,.6]}],                      // 5.50   RECOVERY      rises, blade flicked low
    ['m16',.14,{on:dashHome}],                               // 5.64                 back home, blade level
    ['m10',.13],                                             // 5.78   SHEATH        blade to the scabbard mouth
    ['m11',.13],                                             // 5.91                 sliding in
    ['m12',3.61,{on:click,kick:[.3,-.3]}],                   // 6.04                 home (click) - held while the enemy splits
    ['m01',.22]]);                                           // 9.65   back to ready
}
const METTEN_OLD=/[?&]metten=old/.test(location.search), METTEN_REACH=/[?&]gif=0/.test(location.search)?180:126;   // 126: hip-to-blade-tip of the GIF landing frame (gm12)   // hip-to-blade-tip distance of the landing frame: the blade comes down on the enemy's centre line

// ================= 검사: 천검난무
function swordAt(x,y,o){ return add({k:'fsw',x,y,hx:x,hy:y,ang:o.ang??-Math.PI/2,len:o.len||120,c:o.c||'#ffcf4a',mode:'hover',tx:o.tx??E.x,ty:o.ty??E.y,v:o.v||1800,acc:o.acc||5200,ph:rand(0,TAU),life:14,onHit:o.onHit}); }
function ultSwords(){
  if(!ultBegin('#ffcf4a')) return;
  pl.target='cast'; pl.ps=12; pl.auraT=1; pl.eyeC='#ffcf4a'; opening(); post.grayT=.2;
  camCut(pl.x+60,CY+30,1.35,1.6);
  const fan=[], cx=pl.x+20, cyy=GROUND-300;
  for(let i=0;i<26;i++) after(.1+i*.035,()=>{
    const a=Math.PI*(1.08+.84*(i/25)), r=230+(i%3)*75, x=cx+Math.cos(a)*r, y=cyy+Math.sin(a)*r*.75;
    const s=swordAt(x,y,{ang:-Math.PI/2,len:rand(110,150)}); fan.push(s);
    const B=GIFSEQ&&(bladeW('gw04')||bladeW('gw03')); if(B){ s.x=B.b[0]; s.y=B.b[1]-20; }   // born at the raised blade, then glides out to its place in the fan
    gl0(x,y,60,'#ffcf4a',.3); ring(x,y,300,'#fff3c4',.25,{w:2}); if(i%2===0) SFX.slash(2.2,.12);
  });
  after(1.1,()=>ultCut(1));
  after(2.7,()=>{ focus(lerp(pl.x,E.x,.55),CY,1.02,99); ov.focusT=.8; pl.target='slash3'; pl.ps=30; SFX.whoosh(.6,1);
    fan.forEach((s,j)=>after(j*.045,()=>{ const [tx,ty]=enemyPt(rand(-70,50),rand(-130,130)); s.tx=tx; s.ty=ty; s.mode='fly';
      s.onHit=p=>{ hit(rand(1200,1900),p.x,p.y,{noKill:true,kb:.4}); impact(p.x,p.y,.95,'#ffcf4a',{silent:j%2===1,vol:.4,dir:p.ang}); if(j%3===0) vfx('impact',p.x,p.y,{sc:.4,rot:rand(0,TAU)}); if(j%2===0) SFX.slash(rand(1,1.4),.4); }; })); });
  // wave 2 - a ring of blades around the colossus
  const ringS=[];
  after(4.25,()=>{ const [ex,ey]=enemyPt(0,0); ov.dimT=.85; post.grayT=.55; SFX.rise(.75,.45); camCut(lerp(pl.x,ex,.6),ey-20,.86,99); ov.focusT=.5;   // wide enough to keep him in shot while the ring forms
    add({k:'glyph',x:ex,y:GROUND-4,r:420,life:4,c:'#ffcf4a'});
    for(let i=0;i<36;i++) after(i*.012,()=>{ const a=i/36*TAU, x=ex+Math.cos(a)*440, y=ey+Math.sin(a)*360; ringS.push(swordAt(x,y,{len:140,tx:ex,ty:ey,ang:a+Math.PI,c:i%2?'#ffcf4a':'#ffe7a0'})); if(i%4===0) SFX.slash(2.4,.1); }); });
  after(5.1,()=>{ let first=true; SFX.whoosh(.5,1);
    ringS.forEach(s=>{ s.mode='fly'; s.v=2600; s.acc=9000; s.onHit=p=>{ if(first){ first=false; const [ex,ey]=enemyPt(0,0);
      setInv(.08,'black'); hit(rand(40000,50000),ex,ey,{crit:true,noKill:true,kb:0}); impact(ex,ey,2.6,'#ffcf4a',{silent:true}); SFX.boom(2.5,1); SFX.shatter(.6);
      cutScreen(ex,ey,-.6,.035,.25); shock(ex,ey,1.2); post.grayT=0; slow(.3,.35); } gl0(p.x,p.y,90,'#ffcf4a',.25); }; }); });
  // finale - the colossal blade
  let big=null;
  after(5.8,()=>{ const [ex,ey]=enemyPt(0,0); ov.dimT=.6; focus(lerp(pl.x,ex,.62),ey-360,.56,99); SFX.rise(.8,.55);   // him and the falling blade both in shot
    big=swordAt(ex,ey-690,{len:640,ang:Math.PI/2,tx:ex,ty:ey,c:'#ffe58a'});   // high enough that its point hangs clear of the enemy until it falls big.big=true;
    add({k:'glyph',x:ex,y:ey-640,r:380,life:2,c:'#ffe58a'}); light(ex,ey-700,1400,'#ffe58a',1,.5); ring(ex,ey-700,1600,'#ffffff',.5,{w:6,sy:.3}); });
  after(6.6,()=>{ if(!big) return; big.mode='fly'; big.v=3800; big.acc=12000; SFX.whoosh(.4,1.2);
    big.onHit=p=>{ const [ex,ey]=enemyPt(0,0); E.split={ang:Math.PI/2,t:0};
      vfx('impact',ex,ey,{sc:1.6}); hit(999999,ex,ey,{crit:true,noKill:true,kb:0}); setInv(.1,'red'); stamp('레인',{x:.5,y:.45,size:.4,life:1});
      cutScreen(ex,ey,Math.PI/2,.06,.45); add({k:'pillar',x:ex,w:260,life:1.6,c:'#ffcf4a'}); fissure(ex,1500,'#ffcf4a');
      after(.35,()=>{ megaFinish(ex,ey,'#ffe58a','#ff8a1d',2.4); kill(true); }); after(1,()=>{ banner(1); embers('#ffcf4a'); }); }; });
  // the blade calls and commands the swords: a light column rises from the raised hand while they form, a flash runs off the tip when they fly
  const summon=()=>{ const B=bladeW('gw04'); if(!B) return; const [hx,hy]=B.b;
    add({k:'line',x1:hx,y1:hy,x2:hx,y2:skyTop()-200,life:.7,c:'#ffcf4a',w:18,grow:true,zb:true}); add({k:'line',x1:hx,y1:hy,x2:hx,y2:skyTop()-200,life:.45,c:'#ffffff',w:5,grow:true,zb:true});
    ring(hx,hy,700,'#ffe7a0',.45,{w:4}); gl0(hx,hy,90,'#ffcf4a',.5); light(hx,hy-120,700,'#ffcf4a',.7,.5); SFX.rise(1.4,.3); };
  const command=()=>{ const B=bladeW('gw06'); if(!B) return; const [tx,ty]=B.t, [ex,ey]=enemyPt(-60,0);
    add({k:'line',x1:tx,y1:ty,x2:ex,y2:ey,life:.28,c:'#ffcf4a',w:10,grow:true}); add({k:'line',x1:tx,y1:ty,x2:ex,y2:ey,life:.18,c:'#ffffff',w:3,grow:true});
    gl0(tx,ty,70,'#ffffff',.25); ring(tx,ty,500,'#ffcf4a',.3,{w:3}); for(let i=0;i<10;i++) spark(tx,ty,Math.atan2(ey-ty,ex-tx)+rand(-.3,.3),rand(600,1500),{c:'#fff3c4',w:2,life:rand(.15,.3)}); };
  if(GIFSEQ&&spr('sword_gw10')) plSeq([                      // ChatGPT GIF set on the ultimate's beats; t is the ultimate's clock
    ['gw01',.08],                                            // 0.00   ready
    ['gw02',.12,{kick:[-.6,.5]}],                            // 0.08   draws
    ['gw03',.12],                                            // 0.20   blade rising, sword-seal hand
    ['gw04',2.30,{on:summon,kick:[.8,-.6]}],                 // 0.32   SUMMON        blade raised while the fan of swords forms - held through the cut-in
    ['gw05',.08],                                            // 2.62                 blade tips forward
    ['gw06',1.55,{on:command,kick:[1.6,-1.2]}],              // 2.70   COMMAND       points at the enemy as the fan flies
    ['gw04',.85,{on:summon,kick:[-.6,.5]}],                  // 4.25   SUMMON        the ring of blades forms
    ['gw06',.70,{on:command,kick:[1.4,-1]}],                 // 5.10   COMMAND       the ring fires
    ['gw07',.20],                                            // 5.80                 the colossal blade appears
    ['gw08',.60,{kick:[-1,.8]}],                             // 6.00   ANTICIPATION  both hands overhead
    ['gw09',.07,{tr:1,on:()=>swingArcs(['gw09','gw10'],'#ffcf4a',{dir:1,k:1.2,th:90,hue:50,ext:.7}),kick:[1.5,-1.2]}],   // 6.60   ATTACK   cuts down along the painted swing - the colossal blade falls
    ['gw10',.50,{tr:1,kick:[2.2,-2]}],                            // 6.67                 blade low, held as it lands
    ['gw11',.40],                                            // 7.17   SHEATH
    ['gw12',.60]]);                                          // 7.57   ready
  ultEnd(9.6);
}

// ================= 마법사: 성멸뇌제

// ================= 마법사: 천붕운석

// ================= 권사: 극광기공포
function chargeFx(lv,hx,hy){
  const n=2+Math.round(lv*7);
  for(let i=0;i<n;i++){ const a=rand(0,TAU), r=rand(160,420); gl0(hx+Math.cos(a)*r,hy+Math.sin(a)*r,rand(4,11),pick(['#55ddff','#9ff7ff','#4a7dff','#ffffff']),.9,{tx:hx,ty:hy}); }
  if(Math.random()<.5+lv*.5){ const a=rand(0,TAU), r=rand(200,500); add({k:'spark',x:hx+Math.cos(a)*r,y:hy+Math.sin(a)*r,vx:-Math.cos(a)*r*3.2,vy:-Math.sin(a)*r*3.2,life:.3,c:'#bff4ff',w:1.6,len:.05,drag:1,g:0}); }
  if(Math.random()<.25+lv*.4) debris(pl.x+rand(-300,300),GROUND-4,{vx:rand(-20,20),vy:rand(-160,-60),g:-60,s:rand(3,10),life:rand(1.2,2.2)});
  if(Math.random()<.3) smoke(pl.x+rand(-120,120),GROUND-6,rand(10,20),{vx:rand(-200,200),vy:rand(-20,0),a:.25});
  trauma=Math.max(trauma,.1+lv*.45); post.ca=Math.max(post.ca,.004+lv*.012);
}
function beamFinish(ix,iy){
  hit(999999,ix+40,iy,{crit:true,noKill:true,kb:3,crack:true}); setInv(.1,'inv');
  add({k:'pillar',x:ix+40,w:260,life:1.6,c:'#55ddff'}); fissure(ix+40,1400,'#55ddff'); add({k:'dome',x:ix+40,y:iy,r0:60,r1:1000,life:1.2,c:'#9ff7ff'});
  megaFinish(ix+40,iy,'#9ff7ff','#3b6bff',2.5); camCut(VW/2,CY,1.04,0);
  after(.4,()=>kill(true)); after(1.1,()=>{ banner(0); embers('#9ff7ff'); }); ultEnd(3);
}

// ================= 권사: 태양구
function sunHit(){
  const [ex,ey]=enemyPt(0,0); if(sun&&sun.fe) sun.fe.forEach(rel); sun=null; setInv(.12,'inv'); stamp('태양',{x:.5,y:.44,size:.44,life:1.1,c:'#ffb21d'});
  hit(999999,ex,ey,{crit:true,noKill:true,kb:0}); E.liftT=0; camCut(VW/2,CY,1.05,0);
  after(.12,()=>{ add({k:'dome',x:ex,y:ey,r0:120,r1:1400,life:1.6,c:'#ffd84a'}); fissure(ex,1700,'#ffb21d'); megaFinish(ex,ey,'#fff3c4','#ff5a1d',3); kill(true); });
  after(1.1,()=>{ banner(1); embers('#ffb21d',110); }); ultEnd(3.2);
}
function updSun(dt){
  const s=sun, J=pl.j; s.t+=dt;
  if(s.mode==='grow'){ s.r=Math.min(320,s.r+dt*170); s.x=(J.rh[0]+J.lh[0])/2; s.y=Math.min(J.rh[1],J.lh[1])-s.r-30;
    for(let i=0;i<5;i++){ const a=rand(0,TAU), r=s.r+rand(150,450); gl0(s.x+Math.cos(a)*r,s.y+Math.sin(a)*r,rand(5,12),pick(['#ffd84a','#ff8a1d','#ffffff']),1,{tx:s.x,ty:s.y}); }
    if(Math.random()<.08) shock(s.x,s.y,.3,.9); trauma=Math.max(trauma,.15+s.r/320*.5);
    if(Math.random()<.4) debris(rand(0,VW),GROUND-4,{vx:rand(-30,30),vy:rand(-200,-80),g:-80,s:rand(3,10),life:2}); }
  else { const k=Math.min(1,s.t/.6), [ex,ey]=enemyPt(0,0), e=k*k; s.x=lerp(s.sx,ex,e); s.y=lerp(s.sy,ey,e); trauma=Math.max(trauma,.6);
    if(!gl) for(let i=0;i<4;i++) gl0(s.x+rand(-s.r,s.r)*.5,s.y+rand(-s.r,s.r)*.5,s.r*.4,pick(['#ff8a1d','#ffd84a']),.5,{vy:-100,grow:s.r*.3,a:.5});
    if(k>=1) sunHit(); }
  if(sun===s){ if(!s.fe) s.fe=Array.from({length:8},()=>fire({hold:true,type:2,pal:0,r:20,i:1,life:1,fin:.2,fade:.3}));
    s.fe.forEach((f,k)=>{ const a0=k/8*TAU+RT*.25, a1=a0+TAU/8; f.x=s.x+Math.cos(a0)*s.r; f.y=s.y+Math.sin(a0)*s.r; f.x2=s.x+Math.cos(a1)*s.r; f.y2=s.y+Math.sin(a1)*s.r; f.r=f.r2=s.r*.15+5; f.i=1.05; }); }
}
let _sunTex=null;
function sunTex(){ if(_sunTex) return _sunTex; const N=256, cv=document.createElement('canvas'); cv.width=cv.height=N; const g=cv.getContext('2d'), id=g.createImageData(N,N), d=id.data;
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const u=x/N*10, v=y/N*10, n=fbmJS(u,v,3.3,10), cell=Math.pow(Math.abs(fbmJS(u*2,v*2,7.1,20)-.5)*2,.6), t=clamp(n*.55+cell*.6,0,1), i=(y*N+x)*4;
    d[i]=255; d[i+1]=60+t*175; d[i+2]=6+t*t*150; d[i+3]=255; }
  g.putImageData(id,0,0); return _sunTex=cv; }
function drawSun(){
  if(!sun) return; const s=sun, r=s.r*(1+.02*Math.sin(RT*30)), g=ctx, tex=sunTex();
  // photosphere: boiling granulation, sunspots, limb darkening
  g.save(); g.beginPath(); g.arc(s.x,s.y,r,0,TAU); g.clip();
  g.fillStyle='#ff9a1d'; g.fillRect(s.x-r,s.y-r,2*r,2*r);
  for(const [rot,al,sc] of [[RT*.12,1,1.45],[-RT*.08+2,.5,2]]){ g.save(); g.translate(s.x,s.y); g.rotate(rot); g.globalAlpha=al; const k=r*sc; g.drawImage(tex,-k,-k,k*2,k*2); g.restore(); }
  g.globalAlpha=1;
  for(const [a,d,q] of [[.6,.45,.15],[2.9,.6,.1],[4.4,.3,.08]]){ const an=a+RT*.12, px=s.x+Math.cos(an)*r*d, py=s.y+Math.sin(an)*r*d, rg=g.createRadialGradient(px,py,0,px,py,r*q);
    rg.addColorStop(0,'rgba(60,8,0,.85)'); rg.addColorStop(.5,'rgba(150,30,0,.5)'); rg.addColorStop(1,'rgba(200,60,0,0)'); g.fillStyle=rg; g.beginPath(); g.arc(px,py,r*q,0,TAU); g.fill(); }
  const lg=g.createRadialGradient(s.x-r*.15,s.y-r*.15,r*.1,s.x,s.y,r); lg.addColorStop(0,'rgba(255,250,220,.5)'); lg.addColorStop(.45,'rgba(255,200,90,.08)'); lg.addColorStop(.8,'rgba(220,60,0,.28)'); lg.addColorStop(1,'rgba(140,16,0,.8)');
  g.fillStyle=lg; g.fillRect(s.x-r,s.y-r,2*r,2*r); g.restore();
  // corona: rim, streamers, prominence loops
  fx.lineCap='round';
  { const ring=(tilt,a0,a1)=>{ for(const [lw,col,al] of [[r*.09,'#ff6a1a',.35],[r*.035,'#ffd070',.7],[2,'#fffbe6',.9]]){ fx.strokeStyle=hexA(col,al); fx.lineWidth=lw; fx.beginPath(); fx.ellipse(s.x,s.y,r*1.8,r*.4,tilt,a0,a1); fx.stroke(); }
      for(let i=0;i<5;i++){ const an=RT*(tilt>0?1.7:-1.3)+i*TAU/5; if((Math.sin(an)>0)!==(a0===0)) continue; const ex=Math.cos(an)*r*1.8, ey=Math.sin(an)*r*.4, c=Math.cos(tilt), sn=Math.sin(tilt); glow(fx,s.x+ex*c-ey*sn,s.y+ex*sn+ey*c,r*.16,'#fff0c0',.9); } };
    ring(.38,Math.PI,TAU); ring(-.5,Math.PI,TAU); fx.globalCompositeOperation='destination-out'; fx.beginPath(); fx.arc(s.x,s.y,r*.99,0,TAU); fx.fill(); fx.globalCompositeOperation='lighter'; ring(.38,0,Math.PI); ring(-.5,0,Math.PI);
    for(let i=0;i<3;i++){ const u=(RT*.5+i/3)%1; fx.strokeStyle=hexA('#ffb347',.5*(1-u)); fx.lineWidth=3+6*(1-u); fx.beginPath(); fx.arc(s.x,s.y,r*(1.15+u*1.5),0,TAU); fx.stroke(); } }
  glow(fx,s.x,s.y,r*(gl?2.4:3),'#ff5a1d',gl?.4:.8); glow(fx,s.x,s.y,r*1.5,'#ffb21d',gl?.22:.9); if(!gl) glow(fx,s.x,s.y,r*1.15,'#fff3c4',.6);
  fx.strokeStyle=hexA('#fff0c0',.8); fx.lineWidth=3; fx.beginPath(); fx.arc(s.x,s.y,r,0,TAU); fx.stroke();
  for(let i=0;i<40;i++){ const a=i/40*TAU+RT*.2+Math.sin(i*5.1)*.05, big=i%4===0, l=r*(1.12+(big?.95:.3)*(.6+.4*Math.sin(RT*3+i*1.7))), wd=r*(big?.05:.025), ca=Math.cos(a), sa=Math.sin(a);
    fx.fillStyle=rad(fx,s.x,s.y,r,r*(big?2.1:1.45),0,big?'rgba(255,244,190,.8)':'rgba(255,190,70,.6)',1,'rgba(255,90,10,0)'); fx.beginPath(); fx.moveTo(s.x+ca*r-sa*wd,s.y+sa*r+ca*wd); fx.lineTo(s.x+ca*l,s.y+sa*l); fx.lineTo(s.x+ca*r+sa*wd,s.y+sa*r-ca*wd); fx.closePath(); fx.fill(); }
  for(let i=0;i<5;i++){ const a=i*1.31+RT*.12, ph=(RT*.35+i*.37)%1, en=Math.sin(ph*Math.PI), h=r*(.16+.24*en), wd=r*.22;
    fx.save(); fx.translate(s.x+Math.cos(a)*r*.98,s.y+Math.sin(a)*r*.98); fx.rotate(a+Math.PI/2); fx.beginPath(); fx.ellipse(0,0,wd,h,0,Math.PI,TAU);
    fx.strokeStyle=hexA('#ff7a1a',.75*en); fx.lineWidth=r*.035+2; fx.stroke(); fx.strokeStyle=hexA('#ffe0a0',.6*en); fx.lineWidth=2; fx.stroke(); fx.restore(); }
  light(s.x,s.y,r*5,'#ff8a1d',.05,.25);
}
// ================= 도사
let deity=null;
function deityHand(D){
  const sy=GROUND+30-D.H+230, rest=[D.x+300,sy+300], up=[D.x+430,GROUND+30-D.H-60];
  if(D.st>0){ const [ex,ey]=enemyPt(0,-30), e=D.st*D.st; return [lerp(up[0],ex,e),lerp(up[1],ey,e)]; }
  return [lerp(rest[0],up[0],D.hand),lerp(rest[1],up[1],D.hand)];
}
function deityHit(){
  const [ex,ey]=enemyPt(0,0); setInv(.1,'black'); stamp('강림',{x:.5,y:.44,size:.4,life:1.1,c:'#3dffb0'});
  hit(999999,ex,ey,{crit:true,noKill:true,kb:0}); add({k:'dome',x:ex,y:ey,r0:100,r1:1300,life:1.5,c:'#3dffb0'}); fissure(ex,1700,'#3dffb0'); cutScreen(ex,ey,-.3,.05,.4);
  after(.12,()=>{ megaFinish(ex,ey,'#e8fff4','#3dffb0',2.8); kill(true); });
  after(.9,()=>{ if(deity) deity.alphaT=0; focus(VW/2,CY,1,0); }); after(1.2,()=>{ banner(1); embers('#3dffb0',110); }); ultEnd(3.4);
}
function updDeity(dt){
  const D=deity, k=x=>1-Math.exp(-dt*x), base=GROUND+30;
  if(!D.fe){ D.fe=[2,1,0,0,0,0,0].map(t=>fire({hold:true,type:t,pal:3,r:60,i:0,life:1,fin:.6,fade:.6})); }
  { const hy=base-D.H, hd=deityHand(D), rv=Math.min(1,D.rev*1.2), al=D.alpha*rv, [b,c,f2]=D.fe;
    b.x=b.x2=hd[0]; b.y=b.y2=hd[1]; b.r=b.r2=30+D.hand*22; b.i=(.25+.5*D.hand)*al;
    c.x=c.x2=D.x; c.y=base-330; c.y2=base-50; c.r=190; c.r2=380; c.i=.34*al;
    f2.x=f2.x2=D.x; f2.y=hy-150; f2.y2=hy-330; f2.r=30; f2.r2=5; f2.i=spr('deity')?0:.5*al;
    D.fe.slice(3).forEach((w,k)=>{ const a0=Math.PI*(1.08+k*.21), a1=a0+Math.PI*.21, cy=hy+150; w.x=D.x+Math.cos(a0)*575; w.y=cy+Math.sin(a0)*575; w.x2=D.x+Math.cos(a1)*575; w.y2=cy+Math.sin(a1)*575; w.r=w.r2=24; w.i=spr('deity')?0:.5*al*(.4+.6*D.eyes); }); }
  D.rev=lerp(D.rev,D.revT,k(1.5)); D.eyes=lerp(D.eyes,D.eyesT,k(8)); D.hand=lerp(D.hand,D.handT,k(3)); D.alpha=lerp(D.alpha,D.alphaT,k(2));
  if(D.strike){ D.st=Math.min(1,D.st+dt/.3); if(D.st>=1&&!D.hit){ D.hit=true; deityHit(); } }
  if(D.revT>0&&D.rev<.97) for(let i=0;i<5;i++) gl0(D.x+rand(-450,450),base-(D.H+400)*D.rev,rand(6,14),pick(['#3dffb0','#c8ffe8','#ffffff']),.6,{vy:rand(-300,-120),a:.8});
  if(D.handT>0&&!D.strike){ const h=deityHand(D); for(let i=0;i<4;i++){ const a=rand(0,TAU), r=rand(150,400); gl0(h[0]+Math.cos(a)*r,h[1]+Math.sin(a)*r,rand(5,12),pick(['#3dffb0','#ffffff']),.8,{tx:h[0],ty:h[1]}); } }
  if(D.alphaT===0){ for(let i=0;i<8;i++) gl0(D.x+rand(-400,400),base-rand(0,D.H),rand(6,16),pick(['#3dffb0','#c8ffe8']),rand(.8,1.6),{vy:rand(-200,-60),vx:rand(-60,60),a:.7*D.alpha});
    if(D.alpha<.03){ D.fe.forEach(rel); deity=null; } }
}
function gLimb(g,a,b,w1,w2){ const q=Math.atan2(b[1]-a[1],b[0]-a[0])+Math.PI/2, c=Math.cos(q), s=Math.sin(q);
  g.beginPath(); g.moveTo(a[0]+c*w1,a[1]+s*w1); g.lineTo(b[0]+c*w2,b[1]+s*w2); g.arc(b[0],b[1],w2,q,q-Math.PI,true); g.lineTo(a[0]-c*w1,a[1]-s*w1); g.arc(a[0],a[1],w1,q-Math.PI,q-TAU,true); g.closePath(); }
function gPoly(g,P,sm){ const n=P.length; g.beginPath();
  if(sm){ g.moveTo((P[n-1][0]+P[0][0])/2,(P[n-1][1]+P[0][1])/2); for(let i=0;i<n;i++){ const a=P[i], b=P[(i+1)%n]; g.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2); } }
  else P.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])); g.closePath(); }
function mirP(P){ return P.concat(P.slice().reverse().map(q=>[-q[0],q[1]])); }
function lin(g,x0,y0,x1,y1,...st){ const q=g.createLinearGradient(x0,y0,x1,y1); for(let i=0;i<st.length;i+=2) q.addColorStop(st[i],st[i+1]); return q; }
function rad(g,x,y,r0,r1,...st){ const q=g.createRadialGradient(x,y,r0,x,y,r1); for(let i=0;i<st.length;i+=2) q.addColorStop(st[i],st[i+1]); return q; }
function godHand(g,x,y,an,s,m,paint){ g.save(); g.translate(x,y); g.rotate(an); g.scale(1,m);
  for(const [o,l,w] of [[-.42,.78,.105],[-.15,1,.115],[.13,1.04,.115],[.4,.86,.105]]){ gLimb(g,[s*.25,o*s],[s*(.45+l*.8),o*s*1.35],s*w*1.1,s*w*.8); paint(); }
  gLimb(g,[-s*.05,s*.42],[s*.5,s*.98],s*.14,s*.1); paint();
  g.beginPath(); g.moveTo(-s*.5,-s*.4); g.quadraticCurveTo(s*.1,-s*.66,s*.46,-s*.5); g.lineTo(s*.5,s*.5); g.quadraticCurveTo(0,s*.68,-s*.5,s*.36); g.closePath(); paint(); g.restore(); }
const GOD={robe:mirP([[62,160],[150,192],[252,214],[304,300],[264,420],[228,520],[262,640],[340,800],[430,940],[500,1040]]),
  panel:mirP([[0,196],[66,204],[92,330],[78,520],[118,760],[170,1040]]),
  chest:mirP([[0,190],[150,196],[232,300],[238,516]]),
  face:mirP([[0,-40],[54,-32],[86,8],[92,62],[80,116],[50,160],[0,184]]),
  crown:mirP([[0,-212],[24,-74],[52,-156],[70,-66],[122,-128],[98,-34],[86,0]]),
  beard:mirP([[0,150],[44,158],[30,250],[0,338]])};
let _godPat=null;
function godPats(){ if(_godPat) return _godPat; const mk=(w,h,fn)=>{ const cv=document.createElement('canvas'); cv.width=w; cv.height=h; fn(cv.getContext('2d')); return ctx.createPattern(cv,'repeat'); };
  const brocade=mk(72,72,q=>{ q.strokeStyle='rgba(110,240,190,.22)'; q.lineWidth=2; for(const [cx,cy] of [[36,36],[0,0],[72,0],[0,72],[72,72]]){ q.beginPath(); q.moveTo(cx,cy-24); q.lineTo(cx+24,cy); q.lineTo(cx,cy+24); q.lineTo(cx-24,cy); q.closePath(); q.stroke(); q.beginPath(); q.arc(cx,cy,8,0,TAU); q.stroke(); } });
  const scale=mk(44,32,q=>{ for(const [cx,cy] of [[0,0],[44,0],[22,16],[0,32],[44,32]]){ const gr=q.createLinearGradient(0,cy,0,cy+26); gr.addColorStop(0,'rgba(130,244,200,.95)'); gr.addColorStop(.45,'rgba(30,130,100,.95)'); gr.addColorStop(1,'rgba(4,34,27,.98)');
      q.fillStyle=gr; q.beginPath(); q.moveTo(cx-21,cy); q.lineTo(cx+21,cy); q.lineTo(cx+21,cy+12); q.quadraticCurveTo(cx,cy+30,cx-21,cy+12); q.closePath(); q.fill(); q.strokeStyle='rgba(255,232,160,.6)'; q.lineWidth=1.5; q.stroke(); } });
  return _godPat={brocade,scale}; }
function drawDeitySpr(){
  const D=deity, s=spr('deity'), pm=spr('palm'), H=D.H, base=GROUND+30, x=D.x, a=D.alpha, e=D.eyes, c='#3dffb0', h=1520*(1+.006*Math.sin(RT*1.1)), w=h*s.w/s.h, top=base+90-h+Math.sin(RT*.8)*8, hw=deityHand(D);
  for(const G of [ctx,fx]){ G.save(); G.beginPath(); G.rect(x-1900,base-(H+760)*D.rev,3800,(H+760)*D.rev+300); G.clip(); }
  // light pouring out from behind the god
  { const cy=top+h*.2; fx.fillStyle=rad(fx,x,cy,160,1600,0,hexA('#c8ffe8',.24*(.3+.7*e)*a),1,hexA('#c8ffe8',0));
    for(let i=0;i<18;i++){ const an=i/18*TAU+RT*.05+Math.sin(i*3)*.1, hwd=.03+.03*(i%3), r1=1600; fx.beginPath(); fx.moveTo(x+Math.cos(an-hwd)*200,cy+Math.sin(an-hwd)*200); fx.lineTo(x+Math.cos(an-hwd*1.6)*r1,cy+Math.sin(an-hwd*1.6)*r1); fx.lineTo(x+Math.cos(an+hwd*1.6)*r1,cy+Math.sin(an+hwd*1.6)*r1); fx.lineTo(x+Math.cos(an+hwd)*200,cy+Math.sin(an+hwd)*200); fx.closePath(); fx.fill(); }
    glow(fx,x,top+h*.42,h*.62,c,(gl?.1:.4)*a); }
  sprAt(s,x,top+h/2,0,w,h,{a,light:lightAt(x,top+h*.4),lk:.12}); sprGlow(s,x,top+h/2,0,w,h,(.04+.06*e)*a);
  for(const sd of [-1,1]) glow(fx,x+sd*w*.017,top+h*.172,(gl?16:30)+e*26,'#ffffff',e*a);
  glow(fx,x,top+h*.305,gl?46:150,'#eafff7',(.08+.2*e)*a);
  // the palm of heaven: appears above, then falls on the enemy
  if(pm&&D.hand>.02){ const [ex,ey]=enemyPt(0,-30), up=[x+430,base-H-60], ph=430, pw=ph*pm.w/pm.h, tgt=Math.atan2(ey-up[1],ex-up[0])+Math.PI/2, rot=lerp(.25,tgt,Math.min(1,D.st*1.6)), al=a*Math.min(1,D.hand*1.6);
    if(D.st>0) for(let k=4;k>=1;k--){ const st=D.st-k*.1; if(st<=0) continue; const q=st*st; sprGlow(pm,lerp(up[0],ex,q),lerp(up[1],ey,q),rot,pw,ph,(.3-k*.055)*a); }
    glow(fx,hw[0],hw[1],ph*.9,c,(gl?.14:.5)*al); sprAt(pm,hw[0],hw[1],rot,pw,ph,{a:al}); sprGlow(pm,hw[0],hw[1],rot,pw,ph,.1*al);
    fx.save(); fx.translate(hw[0],hw[1]); fx.rotate(RT*1.2); fx.strokeStyle=hexA('#fff0b0',.7*al); fx.lineWidth=3; for(const r of [ph*.62,ph*.7]){ fx.beginPath(); fx.arc(0,0,r,0,TAU); fx.stroke(); }
    for(let i=0;i<24;i++){ const an=i/24*TAU; fx.beginPath(); fx.moveTo(Math.cos(an)*ph*.7,Math.sin(an)*ph*.7); fx.lineTo(Math.cos(an)*ph*(i%2?.74:.8),Math.sin(an)*ph*(i%2?.74:.8)); fx.stroke(); } fx.restore(); }
  // sea of cloud at his feet
  for(let i=0;i<18;i++){ const px=x+(i-8.5)*118+Math.sin(RT*.3+i)*34, py=base-70+((i*53)%120), r=180+((i*37)%100), im=puffT(i%4,i%3?'46,150,118':'150,240,205');
    ctx.globalAlpha=a*(i%3?.75:.5); ctx.drawImage(im,px-r,py-r*.62,r*2,r*1.24); fx.globalCompositeOperation='destination-out'; fx.globalAlpha=.8*a; fx.drawImage(im,px-r,py-r*.62,r*2,r*1.24); fx.globalAlpha=1; fx.globalCompositeOperation='lighter'; }
  ctx.globalAlpha=1; ctx.restore(); fx.restore();
}
function drawDeity(){
  if(deity&&spr('deity')){ drawDeitySpr(); return; }
  const D=deity; if(!D) return; const H=D.H, base=GROUND+30, hy=base-H, x=D.x, a=D.alpha, e=D.eyes, c='#3dffb0', hw=deityHand(D), hd=[hw[0]-x,hw[1]-hy], PT=godPats(), g=ctx, f=fx;
  const S0=[262,252], dx=hd[0]-S0[0], dy=hd[1]-S0[1], dl=Math.hypot(dx,dy)||1, bk=clamp(1.3-dl/600,0,1), el=[S0[0]+dx/2+70*bk,S0[1]+dy/2+80*bk];
  const han=Math.atan2(hd[1]-el[1],hd[0]-el[0]), HS=108, wr=[hd[0]-Math.cos(han)*HS*.45,hd[1]-Math.sin(han)*HS*.45], sw=k=>Math.sin(RT*.9+k)*28;
  for(const G of [g,f]){ G.save(); G.beginPath(); G.rect(x-1900,base-(H+680)*D.rev,3800,(H+680)*D.rev+300); G.clip(); G.translate(x,hy); G.lineJoin=G.lineCap='round'; }
  g.globalAlpha=a;
  const cut=()=>{ f.globalCompositeOperation='destination-out'; f.globalAlpha=Math.min(1,a*1.5); f.fill(); f.globalAlpha=1; f.globalCompositeOperation='lighter'; };
  const S=(pf,style,rim=.45,lw=2.5,rc='#d8fff0')=>{ pf(g); g.fillStyle=style; g.fill(); pf(f); cut(); if(rim>0){ f.strokeStyle=hexA(rc,rim*a); f.lineWidth=lw; f.stroke(); } };
  const P=(pts,sm)=>G=>gPoly(G,pts,sm), LB=(A,B,w1,w2)=>G=>gLimb(G,A,B,w1,w2), EL=(cx,cy,rx,ry,rot=0)=>G=>{ G.beginPath(); G.ellipse(cx,cy,rx,ry,rot,0,TAU); };
  const GOLD=(x0,y0,x1,y1)=>lin(g,x0,y0,x1,y1,0,'#fff6c4',.3,'#e8b848',.65,'#8a5a14',1,'#dcae40'), GR='#fff0b0';
  const JADE=(x0,x1)=>lin(g,x0,0,x1,0,0,'#031a14',.22,'#0a4636',.5,'#15755a',.78,'#0a4636',1,'#031a14');
  const SKIN=s=>lin(g,0,-s,0,s,0,'#eafff7',.5,'#9aecc9',1,'#3aa07e');
  const gl2=(col,lw,pf)=>{ pf(g); g.strokeStyle=col; g.lineWidth=lw; g.stroke(); };
  const fl=(col,al,lw,pf)=>{ pf(f); f.strokeStyle=hexA(col,al*a); f.lineWidth=lw; f.stroke(); };
  const hand=(X,Y,an,s,m)=>{ godHand(g,X,Y,an,s,m,()=>{ g.fillStyle=SKIN(s); g.fill(); g.strokeStyle='rgba(8,70,54,.55)'; g.lineWidth=2; g.stroke(); }); godHand(f,X,Y,an,s,m,()=>{ cut(); f.strokeStyle=hexA('#eafff7',.5*a); f.lineWidth=2; f.stroke(); }); };
  // ---- wheel of law turning behind the god, crowned with flame tongues
  { const cy=150, R=560; g.fillStyle=rad(g,0,cy,60,640,0,'rgba(44,180,138,.46)',.55,'rgba(10,74,58,.34)',1,'rgba(4,30,24,0)'); g.beginPath(); g.arc(0,cy,640,0,TAU); g.fill();
    const k=(.45+.55*e)*a; f.save(); f.translate(0,cy);
    f.fillStyle=rad(f,0,-90,200,1500,0,hexA('#c8ffe8',.22*(.3+.7*e)*a),1,hexA('#c8ffe8',0));
    for(let i=0;i<16;i++){ const an=i/16*TAU+RT*.05+Math.sin(i*3)*.1, hwd=.03+.03*(i%3), r1=1500; f.beginPath(); f.moveTo(Math.cos(an-hwd)*230,-90+Math.sin(an-hwd)*230); f.lineTo(Math.cos(an-hwd*1.6)*r1,-90+Math.sin(an-hwd*1.6)*r1); f.lineTo(Math.cos(an+hwd*1.6)*r1,-90+Math.sin(an+hwd*1.6)*r1); f.lineTo(Math.cos(an+hwd)*230,-90+Math.sin(an+hwd)*230); f.closePath(); f.fill(); }
    f.rotate(RT*.08); f.strokeStyle=hexA(GR,.75*k); f.lineWidth=7; f.beginPath(); f.arc(0,0,R,0,TAU); f.stroke(); f.lineWidth=2.5; f.beginPath(); f.arc(0,0,R-38,0,TAU); f.stroke(); f.strokeStyle=hexA('#d8fff0',.6*k); f.lineWidth=3; f.beginPath(); f.arc(0,0,330,0,TAU); f.stroke();
    for(let i=0;i<24;i++){ const an=i/24*TAU, ca=Math.cos(an), sa=Math.sin(an); f.strokeStyle=hexA('#d8fff0',(i%2?.22:.45)*k); f.lineWidth=i%2?2:4; f.beginPath(); f.moveTo(ca*334,sa*334); f.lineTo(ca*(R-40),sa*(R-40)); f.stroke();
      if(i%2===0){ f.strokeStyle=hexA(GR,.6*k); f.lineWidth=2.5; f.beginPath(); f.arc(ca*(R-19),sa*(R-19),13,0,TAU); f.stroke(); f.beginPath(); f.ellipse(ca*430,sa*430,62,24,an,0,TAU); f.stroke(); }
      const tl=70+40*Math.sin(RT*5+i*2.1), an2=an+.13; f.fillStyle=hexA(i%2?c:'#c8ffe8',.3*k); f.beginPath(); f.moveTo(Math.cos(an-.07)*(R+4),Math.sin(an-.07)*(R+4)); f.quadraticCurveTo(Math.cos(an)*(R+tl*.5),Math.sin(an)*(R+tl*.5),Math.cos(an2)*(R+tl),Math.sin(an2)*(R+tl)); f.quadraticCurveTo(Math.cos(an+.1)*(R+tl*.35),Math.sin(an+.1)*(R+tl*.35),Math.cos(an+.07)*(R+4),Math.sin(an+.07)*(R+4)); f.closePath(); f.fill(); }
    f.restore();
    f.save(); f.translate(0,60); f.rotate(-RT*.15); f.strokeStyle=hexA('#eafff7',.8*a); f.lineWidth=6; f.beginPath(); f.arc(0,0,178,0,TAU); f.stroke(); f.lineWidth=2; f.beginPath(); f.arc(0,0,206,0,TAU); f.stroke();
    for(let i=0;i<36;i++){ const an=i/36*TAU, r2=i%2?238:284; f.beginPath(); f.moveTo(Math.cos(an)*210,Math.sin(an)*210); f.lineTo(Math.cos(an)*r2,Math.sin(an)*r2); f.stroke(); } f.restore(); }
  // ---- heavenly sashes
  const sash=(p0,c1,c2,p3)=>{ const pf=G=>{ G.beginPath(); G.moveTo(p0[0],p0[1]); G.bezierCurveTo(c1[0],c1[1],c2[0],c2[1],p3[0],p3[1]); };
    gl2('rgba(8,70,54,.75)',40,pf); gl2('rgba(50,180,138,.7)',28,pf); gl2('rgba(170,250,220,.5)',9,pf); fl(GR,.45,2,pf); };
  sash([-290,250],[-600+sw(0),-470+sw(1)],[600+sw(2),-470+sw(3)],[290,250]);
  for(const s of [-1,1]) sash([s*250,230],[s*(470+sw(s)),-10],[s*(730+sw(s+2)),330+sw(4)],[s*(520+sw(s+5)),780+sw(6)]);
  // ---- three arms behind: the sword, the pearl, the lotus
  const backArm=(sh,eb,hp)=>{ S(LB(sh,eb,50,40),lin(g,sh[0],sh[1]-50,sh[0],sh[1]+60,0,'#0e5c48',1,'#042018'),.3,2); S(LB(eb,hp,40,28),lin(g,eb[0],eb[1]-40,eb[0],eb[1]+50,0,'#127056',1,'#052a20'),.3,2);
    S(LB([lerp(eb[0],hp[0],.7),lerp(eb[1],hp[1],.7)],hp,31,28),GOLD(hp[0],hp[1]-30,hp[0],hp[1]+30),.5,2,GR); S(EL(hp[0],hp[1],32,30),SKIN(30),.4,2); };
  { const hp=[-486,-20], an=-1.92, ca=Math.cos(an), sa=Math.sin(an), nx=-sa, ny=ca, Lb=600, bob=Math.sin(RT*1.3)*6, q=(t,w)=>[hp[0]+ca*t+nx*w,hp[1]+bob+sa*t+ny*w];
    S(P([q(46,26),q(Lb-70,22),q(Lb,0),q(Lb-70,-22),q(46,-26)],false),lin(g,q(0,-26)[0],q(0,-26)[1],q(0,26)[0],q(0,26)[1],0,'#3aa07e',.42,'#f4fffb',.5,'#ffffff',.58,'#bff5e0',1,'#2a8a6a'),.8,2.5,'#ffffff');
    gl2('rgba(8,70,54,.5)',2,G=>{ G.beginPath(); G.moveTo(q(50,0)[0],q(50,0)[1]); G.lineTo(q(Lb-30,0)[0],q(Lb-30,0)[1]); });
    S(P([q(30,62),q(48,58),q(48,-58),q(30,-62)],false),GOLD(q(30,-60)[0],q(30,-60)[1],q(30,60)[0],q(30,60)[1]),.6,2,GR); S(P([q(-70,14),q(30,16),q(30,-16),q(-70,-14)],false),GOLD(0,hp[1]-20,0,hp[1]+20),.4,2,GR); S(EL(q(-84,0)[0],q(-84,0)[1],20,20),GOLD(0,hp[1]-20,0,hp[1]+20),.5,2,GR);
    glow(f,q(Lb*.55,0)[0],q(Lb*.55,0)[1],gl?150:240,'#c8ffe8',(.25+.25*e)*a); backArm([-190,246],[-410,150],[hp[0],hp[1]+bob]); }
  { const hp=[540,470], oy=hp[1]-74+Math.sin(RT*1.7)*8; backArm([190,250],[430,330],hp);
    S(EL(hp[0],oy,46,46),rad(g,hp[0]-14,oy-14,2,50,0,'#ffffff',.35,'#b8ffe4',.75,'#1f9a74',1,'#06382b'),.9,3,'#ffffff'); glow(f,hp[0],oy,gl?110:170,c,(.4+.3*e)*a);
    for(let i=0;i<2;i++){ f.strokeStyle=hexA('#eafff7',.6*a); f.lineWidth=2; f.beginPath(); f.ellipse(hp[0],oy,78,24,RT*1.4*(i?-1:1)+i*1.2,0,TAU); f.stroke(); } }
  { const hp=[-548,520]; backArm([-190,262],[-430,400],hp);
    for(const o of [-.9,.9,-.45,.45,0]){ const an=-Math.PI/2+o, tip=[hp[0]+Math.cos(an)*96,hp[1]-34+Math.sin(an)*96], bx=hp[0], by=hp[1]-34, n=[-Math.sin(an)*26,Math.cos(an)*26];
      S(G=>{ G.beginPath(); G.moveTo(bx,by); G.quadraticCurveTo(bx+Math.cos(an)*50+n[0],by+Math.sin(an)*50+n[1],tip[0],tip[1]); G.quadraticCurveTo(bx+Math.cos(an)*50-n[0],by+Math.sin(an)*50-n[1],bx,by); G.closePath(); },lin(g,bx,by,tip[0],tip[1],0,'#8a5a14',.5,'#e8b848',1,'#fff6c4'),.6,2,GR); } }
  // ---- robe: woven brocade, deep folds, gold-bordered apron
  S(P(GOD.robe,false),JADE(-320,320),.5,3);
  g.save(); gPoly(g,GOD.robe,false); g.clip(); g.fillStyle=PT.brocade; g.fillRect(-520,150,1040,900); g.fillStyle=lin(g,0,160,0,1040,0,'rgba(0,0,0,0)',1,'rgba(0,8,6,.6)'); g.fillRect(-520,150,1040,900);
  for(const kk of [-.86,-.58,-.3,.3,.58,.86]){ const pf=o=>G=>{ G.beginPath(); G.moveTo(kk*236+o,566); G.quadraticCurveTo(kk*300+sw(kk*5)*.5+o,800,kk*520+o,1040); }; gl2('rgba(0,10,8,.5)',26,pf(0)); gl2('rgba(90,220,172,.2)',7,pf(kk>0?-15:15)); }
  g.restore();
  S(P(GOD.panel,false),lin(g,-170,0,170,0,0,'#0b4c3a',.5,'#34b88e',1,'#0b4c3a'),0);
  g.save(); gPoly(g,GOD.panel,false); g.clip(); g.fillStyle=PT.brocade; g.fillRect(-200,190,400,860); g.fillStyle=lin(g,0,196,0,1040,0,'rgba(0,0,0,0)',1,'rgba(0,10,8,.55)'); g.fillRect(-200,190,400,860); g.restore();
  for(const s of [-1,1]){ const pf=G=>{ G.beginPath(); [[66,204],[92,330],[78,520],[118,760],[170,1040]].forEach((q,i)=>i?G.lineTo(s*q[0],q[1]):G.moveTo(s*q[0],q[1])); }; gl2('#5a3a0c',11,pf); gl2(GOLD(0,200,0,1040),7,pf); fl(GR,.5,1.5,pf); }
  for(const my of [650,800,945]){ const mr=my===800?40:32; S(EL(0,my,mr,mr),GOLD(0,my-mr,0,my+mr),.5,2,GR); S(EL(0,my,mr-9,mr-9),rad(g,-6,my-6,2,mr,0,'#b8ffe4',.6,'#1f9a74',1,'#06382b'),0);
    for(let i=0;i<8;i++){ const an=i/8*TAU+RT*.3; fl('#eafff7',.5,1.5,G=>{ G.beginPath(); G.moveTo(Math.cos(an)*8,my+Math.sin(an)*8); G.lineTo(Math.cos(an)*(mr-12),my+Math.sin(an)*(mr-12)); }); } }
  // ---- lamellar cuirass, gold collar
  S(P(GOD.chest,false),PT.scale,.4,2.5); g.save(); gPoly(g,GOD.chest,false); g.clip(); g.fillStyle=lin(g,-240,0,240,0,0,'rgba(0,10,8,.75)',.3,'rgba(0,0,0,0)',.5,'rgba(190,255,230,.14)',.7,'rgba(0,0,0,0)',1,'rgba(0,10,8,.75)'); g.fillRect(-250,180,500,350); g.fillStyle=lin(g,0,190,0,516,0,'rgba(0,0,0,0)',1,'rgba(0,10,8,.5)'); g.fillRect(-250,180,500,350); g.restore();
  { const pf=G=>{ G.beginPath(); G.moveTo(-64,160); G.lineTo(0,296); G.lineTo(64,160); }; gl2('#5a3a0c',24,pf); gl2(GOLD(0,160,0,296),17,pf); gl2('rgba(255,250,210,.7)',3,pf); fl(GR,.6,2,pf); }
  // ---- belt, beast-buckle, tassels
  S(P([[-232,512],[232,512],[240,570],[-240,570]],false),GOLD(0,512,0,570),.6,2,GR);
  for(let i=-4;i<=4;i++) if(i){ S(EL(i*48,541,9,9),rad(g,i*48-2,539,1,10,0,'#fffbe0',1,'#6a4410'),0); }
  for(const s of [-1,1]){ const pf=G=>{ G.beginPath(); G.moveTo(s*10,566); G.quadraticCurveTo(s*(52+sw(s)*.4),670,s*(30+sw(s+1)*.6),800); }; gl2('#5a3a0c',15,pf); gl2(GOLD(0,566,0,800),10,pf); fl(GR,.5,1.5,pf); S(EL(s*(30+sw(s+1)*.6),812,17,22),rad(g,s*26,804,2,24,0,'#eafff7',.5,'#34b88e',1,'#06382b'),.6,2); }
  S(EL(0,541,44,40),rad(g,-10,530,2,48,0,'#fffbe0',.45,'#e8b848',1,'#6a4410'),.8,3,GR); S(EL(0,541,20,20),rad(g,-5,536,1,22,0,'#ffffff',.5,'#9dffd8',1,'#0f5a45'),.8,2,'#ffffff');
  // ---- breast mirror
  S(EL(0,412,58,58),GOLD(0,354,0,470),.8,3,GR); S(EL(0,412,43,43),rad(g,-12,400,2,48,0,'#ffffff',.35,'#b8ffe4',.8,'#1f9a74',1,'#06382b'),.6,2,'#ffffff');
  f.fillStyle=hexA('#ffffff',(.5+.4*e)*a); for(const an of [0,Math.PI/2]){ f.save(); f.translate(0,412); f.rotate(an+Math.PI/4*0); f.beginPath(); f.moveTo(-120,0); f.lineTo(0,-6); f.lineTo(120,0); f.lineTo(0,6); f.closePath(); f.fill(); f.restore(); } glow(f,0,412,gl?70:120,'#c8ffe8',(.35+.4*e)*a);
  // ---- hair falling behind the shoulders
  for(const s of [-1,1]) S(P([[s*84,-14],[s*132,90],[s*158,214],[s*104,206],[s*86,110]],true),lin(g,0,-14,0,214,0,'#f4fffb',1,'#58c8a0'),.3,1.5);
  // ---- pauldrons: three gilded plates each
  for(const s of [-1,1]) for(let k=2;k>=0;k--){ const ox=236+k*24, oy=214+k*40, z=1-k*.08, pts=[[-78,14],[-44,-36],[22,-50],[92,-24],[116,30],[66,18],[10,8],[-34,22]].map(q=>[s*(ox+q[0]*z),oy+q[1]*z]);
    S(P(pts,true),lin(g,0,oy-50,0,oy+30,0,'#7af0c4',.35,'#1f8a6a',1,'#052a20'),.4,2); gl2(GOLD(0,oy-50,0,oy+30),5,P(pts,true)); fl(GR,.45,1.5,P(pts,true));
    for(const rx of [-30,24,78]) S(EL(s*(ox+rx*z),oy-8*z,6,6),rad(g,s*(ox+rx*z)-2,oy-10*z,1,7,0,'#fffbe0',1,'#6a4410'),0); }
  // ---- left arm: flowing sleeve, hand raised in a mudra
  { const sl=[[-206,232],[-304,262],[-324,380],[-298,490],[-258,610],[-190,690],[-128,566],[-100,474],[-150,424],[-192,372]]; S(P(sl,true),lin(g,-330,0,-100,0,0,'#031a14',.4,'#0f5c47',.75,'#16785c',1,'#062e24'),.45,2.5);
    g.save(); gPoly(g,sl,true); g.clip(); g.fillStyle=PT.brocade; g.fillRect(-340,220,260,480);
    for(const [p0,p1,p2] of [[[-296,300],[-290,440],[-214,640]],[[-250,300],[-246,430],[-176,600]],[[-206,330],[-196,420],[-140,520]]]){ const pf=o=>G=>{ G.beginPath(); G.moveTo(p0[0]+o,p0[1]); G.quadraticCurveTo(p1[0]+o,p1[1],p2[0]+o,p2[1]); }; gl2('rgba(0,10,8,.5)',18,pf(0)); gl2('rgba(90,220,172,.22)',6,pf(12)); } g.restore();
    gl2(GOLD(-260,600,-120,560),8,G=>{ G.beginPath(); G.moveTo(-262,604); G.quadraticCurveTo(-196,700,-128,566); });
    S(LB([-176,474],[-108,474],35,31),GOLD(0,440,0,508),.5,2,GR); hand(-92,452,-Math.PI/2,64,-1); }
  // ---- beard
  S(P(GOD.beard,true),lin(g,0,150,0,338,0,'#f6fffb',.6,'#bdf5e0',1,'#5cc8a2'),.35,1.5);
  for(const s of [-.6,-.3,0,.3,.6]) gl2('rgba(20,110,84,.45)',1.5,G=>{ G.beginPath(); G.moveTo(s*56,168); G.quadraticCurveTo(s*44+sw(s*3)*.2,250,s*8,328); });
  // ---- head
  for(const s of [-1,1]){ S(EL(s*95,76,13,40),lin(g,0,36,0,116,0,'#bdf5e0',1,'#2e9a78'),.35,2); S(EL(s*97,134,12,12),GOLD(0,122,0,146),.6,2,GR); S(EL(s*97,160,7,14),rad(g,s*97,156,1,14,0,'#ffffff',1,'#1f9a74'),.5,1.5);
    const wg=[[s*90,-16],[s*170,-58],[s*226,-176],[s*160,-112],[s*112,-44]]; S(P(wg,true),GOLD(s*90,-20,s*226,-176),.55,2,GR);
    for(const t of [.35,.6,.82]) gl2('rgba(90,58,12,.7)',2,G=>{ G.beginPath(); G.moveTo(s*lerp(100,150,t),lerp(-26,-84,t)); G.lineTo(s*lerp(130,214,t),lerp(-50,-160,t)); }); }
  S(P(GOD.face,true),rad(g,-14,26,10,160,0,'#f2fff9',.5,'#a4f0d0',1,'#2e9a78'),.5,3);
  g.save(); gPoly(g,GOD.face,true); g.clip();
  for(const s of [-1,1]){ g.fillStyle='rgba(6,70,54,.34)'; gPoly(g,[[s*96,-10],[s*62,36],[s*68,118],[s*42,170],[s*90,130],[s*100,60]],true); g.fill();
    g.fillStyle='rgba(4,44,34,.62)'; g.beginPath(); g.ellipse(s*42,52,31,13,-s*.25,0,TAU); g.fill(); }
  g.fillStyle='rgba(6,70,54,.3)'; gPoly(g,[[2,54],[17,104],[0,114]],false); g.fill(); g.fillStyle='rgba(6,70,54,.3)'; g.beginPath(); g.ellipse(0,150,26,9,0,0,TAU); g.fill(); g.restore();
  for(const s of [-1,1]){ S(P([[s*8,36],[s*44,6],[s*94,20],[s*48,22]],true),'#f6fffb',.5,1.5,'#ffffff');
    gl2('#f6fffb',9,G=>{ G.beginPath(); G.moveTo(s*8,124); G.quadraticCurveTo(s*50,126,s*74,170); }); gl2('#f6fffb',4,G=>{ G.beginPath(); G.moveTo(s*70,164); G.quadraticCurveTo(s*84,186,s*80,206); }); }
  gl2('rgba(10,84,64,.8)',3,G=>{ G.beginPath(); G.moveTo(-3,62); G.lineTo(-13,104); G.lineTo(0,112); G.lineTo(13,104); }); gl2('rgba(10,84,64,.85)',3.5,G=>{ G.beginPath(); G.moveTo(-26,138); G.quadraticCurveTo(0,129,26,138); });
  S(P(GOD.crown,false),GOLD(0,-212,0,0),.7,2.5,GR); S(P([[-94,-38],[94,-38],[90,4],[-90,4]],false),lin(g,0,-38,0,4,0,'#fff6c4',.5,'#c8922a',1,'#6a4410'),.5,2,GR);
  for(const [jx,jy,jr] of [[-62,-17,10],[62,-17,10],[-32,-17,7],[32,-17,7],[-52,-118,7],[52,-118,7],[0,-150,10]]) S(EL(jx,jy,jr,jr),rad(g,jx-2,jy-2,1,jr,0,'#ffffff',.5,'#7af0c4',1,'#0f5a45'),.6,1.5,'#ffffff');
  S(P([[0,-70],[19,-38],[0,-6],[-19,-38]],false),rad(g,-4,-44,2,30,0,'#ffffff',.5,'#b8ffe4',1,'#1f9a74'),1,2.5,'#ffffff'); glow(f,0,-38,gl?28:50,'#ffffff',(.5+.5*e)*a);
  S(G=>{ G.beginPath(); G.moveTo(0,-16); G.quadraticCurveTo(12,6,0,28); G.quadraticCurveTo(-12,6,0,-16); },lin(g,0,-16,0,28,0,'#fff6c4',1,'#e8b848'),.3+.7*e,2.5,'#ffffff'); glow(f,0,6,gl?12+e*10:24+e*30,'#ffffff',e*a);
  f.strokeStyle=hexA('#ffffff',(.25+.75*e)*a); f.lineWidth=5+e*4;
  for(const s of [-1,1]){ f.beginPath(); f.moveTo(s*20,58); f.lineTo(s*64,46); f.stroke(); glow(f,s*42,52,gl?14+e*20:30+e*60,'#ffffff',e*a); }
  // ---- right arm: the striking palm
  if(D.st>0) for(let k=1;k<=4;k++){ const st=D.st-k*.11; if(st<=0) break; const [ex,ey]=enemyPt(0,-30), q=st*st, gx=lerp(x+430,ex,q)-x, gy=lerp(hy-60,ey,q)-hy;
    godHand(f,gx,gy,han,HS,1,()=>{ f.strokeStyle=hexA('#9dffd8',(.4-k*.08)*a); f.lineWidth=3; f.stroke(); }); }
  S(LB(S0,el,64,54),lin(g,S0[0]-64,0,S0[0]+64,0,0,'#062e24',.5,'#16785c',1,'#031a14'),.45,2.5);
  { const dr=[[el[0],el[1]-30],[wr[0],wr[1]-10],[wr[0]-14,wr[1]+150*bk+30],[el[0]+10,el[1]+120*bk+40]]; S(P(dr,true),lin(g,el[0],el[1]-30,el[0],el[1]+160,0,'#0f5c47',1,'#021410'),.4,2.5); gl2(GOLD(0,wr[1],0,wr[1]+180),6,G=>{ G.beginPath(); G.moveTo(dr[2][0],dr[2][1]); G.lineTo(dr[3][0],dr[3][1]); }); }
  S(LB(el,wr,50,36),lin(g,el[0],el[1]-50,el[0],el[1]+50,0,'#1a8466',1,'#052a20'),.45,2.5);
  S(LB([lerp(el[0],wr[0],.72),lerp(el[1],wr[1],.72)],wr,39,35),GOLD(wr[0],wr[1]-36,wr[0],wr[1]+36),.5,2,GR);
  hand(hd[0],hd[1],han,HS,1);
  glow(f,hd[0],hd[1],(gl?90:140)+D.hand*60,c,(.3+.3*D.hand)*a);
  f.save(); f.translate(hd[0]+Math.cos(han)*8,hd[1]+Math.sin(han)*8); f.rotate(RT*1.5); f.strokeStyle=hexA('#ffffff',.85*a); f.lineWidth=3; f.beginPath(); f.arc(0,0,40,0,TAU); f.stroke();
  f.beginPath(); for(let i=0;i<=5;i++){ const an=i*4*Math.PI/5-Math.PI/2; i?f.lineTo(Math.cos(an)*37,Math.sin(an)*37):f.moveTo(Math.cos(an)*37,Math.sin(an)*37); } f.stroke(); f.restore();
  // ---- sea of cloud the god rises from
  for(let i=0;i<18;i++){ const px=(i-8.5)*118+Math.sin(RT*.3+i)*34, py=950+((i*53)%120), r=170+((i*37)%100), im=puffT(i%4,i%3?'46,150,118':'150,240,205');
    g.globalAlpha=a*(i%3?.75:.5); g.drawImage(im,px-r,py-r*.62,r*2,r*1.24); f.globalCompositeOperation='destination-out'; f.globalAlpha=.8*a; f.drawImage(im,px-r,py-r*.62,r*2,r*1.24); f.globalAlpha=1; f.globalCompositeOperation='lighter'; }
  g.globalAlpha=1; g.restore(); f.restore(); fx.globalAlpha=1;
}
function gatPath(g,J,extra){ const r=13*PS, hx=J.hd[0], hy=J.hd[1];
  g.beginPath(); g.ellipse(hx,hy-r*.75,r*2.5+extra,r*.32+extra*.3,0,0,TAU); g.fill();
  g.beginPath(); g.moveTo(hx-r*.8-extra,hy-r*.75); g.lineTo(hx-r*.62-extra,hy-r*1.9-extra); g.lineTo(hx+r*.62+extra,hy-r*1.9-extra); g.lineTo(hx+r*.8+extra,hy-r*.75); g.closePath(); g.fill(); }
function talisShape(g,x,y,rot,s=1){ g.save(); g.translate(x,y); g.rotate(rot); g.scale(s,s); g.fillStyle='#efe0a0'; g.fillRect(-8,-20,16,40);
  g.strokeStyle='#c4122a'; g.lineWidth=2; g.beginPath(); g.moveTo(0,-15); g.lineTo(0,15); g.moveTo(-5,-8); g.lineTo(5,-8); g.moveTo(-5,4); g.lineTo(5,4); g.stroke(); g.restore(); }

// ================= 화염술사
let torn=null, dragon=null; const handF=[null,null];
// on painted frames the flames follow the painted hand (anch rh/lh); a frame without hand anchors shows none rather than flames floating off the skeleton's hands
function updHandFire(){ const SF=plSprites()&&plFrame(), on=pl.cls==='pyro'&&pl.visible&&(!SF||!!(SF.anch&&SF.anch.rh)), J=pl.j;
  if(gl&&pl.visible&&pl.aura>.08){
    if(Math.random()<pl.aura*.3) add({k:'spark',x:J.hip[0]+rand(-55,55)*BK,y:J.hip[1]+rand(-90,50)*BK,vx:rand(-20,20),vy:-rand(300,700),life:rand(.3,.6),c:pl.auraC,w:rand(1,2),len:.018,drag:1,g:-100}); }

  for(let i=0;i<2;i++){ let h=handF[i];
    if(!on){ if(h){ rel(h); handF[i]=null; } continue; }
    if(!h||h.dead) h=handF[i]=fire({hold:true,type:0,pal:0,life:1,fin:.25,fade:.25});
    const p=i?J.lh:J.rh; h.x=h.x2=p[0]; h.y=p[1]+4; h.y2=p[1]-6; h.r=h.r2=11+pl.aura*7; h.i=.85+pl.aura*.25; }
  if(on&&Math.random()<.35+pl.aura*.5){ const p=Math.random()<.5?J.rh:J.lh; gl0(p[0]+rand(-8,8),p[1]-rand(5,20),rand(2,4),pick(['#ffb347','#fff0c0']),rand(.5,1),{vy:rand(-260,-120),vx:rand(-40,40),a:.9}); } }
function updTornado(dt){ const T_=torn; T_.t+=dt; T_.cmp=lerp(T_.cmp,T_.cmpT,1-Math.exp(-dt*9));
  const [ex,ey]=enemyPt(0,0); T_.x=lerp(T_.x,ex,1-Math.exp(-dt*3));
  const top=skyTop()-120, hgt=(GROUND-top)*Math.min(1,T_.t/1.3), R=lerp(40,200,Math.min(1,T_.t/2))*(1-T_.cmp*.78), n=T_.segs.length, pts=[];
  for(let k=0;k<=n;k++){ const u=k/n; pts.push([T_.x+Math.sin(T_.t*5.2+u*4.4)*R*.45*(.3+u),GROUND-hgt*u,R*(.45+u*.95)]); }
  T_.segs.forEach((s,k)=>{ s.x=pts[k][0]; s.y=pts[k][1]; s.x2=pts[k+1][0]; s.y2=pts[k+1][1]; s.r=pts[k][2]; s.r2=pts[k+1][2]; s.i=.92+T_.cmp*.45; });
  trauma=Math.max(trauma,.25+T_.cmp*.5);
  T_.acc+=dt; while(T_.acc>.09){ T_.acc-=.09; if(!E.dead) hit(rand(600,1000),ex+rand(-60,60),ey+rand(-100,100),{noKill:true,kb:rand(-.3,.3)}); }
  if(Math.random()<.7){ const a=rand(0,TAU), r=rand(300,700), y=GROUND-rand(0,hgt); gl0(T_.x+Math.cos(a)*r,y+Math.sin(a)*r*.3,rand(4,9),pick(['#ffb347','#ff6a1a','#fff0c0']),1,{tx:T_.x,ty:y}); }
  if(Math.random()<.35) debris(T_.x+rand(-300,300),GROUND-4,{vx:rand(-200,200),vy:rand(-1700,-900),g:250,s:rand(4,12),life:2});
  if(Math.random()<.25) ring(T_.x,GROUND-rand(60,hgt*.8),rand(300,500),'#ffb347',.35,{w:3,sy:.18,r0:R});
}
function dragonHead(t){ const D=dragon, mx=lerp(D.sx,E.x,.5), [ex,ey]=enemyPt(0,0);
  if(t<1.9){ const u=t/1.9, e=u*u*(3-2*u); return [lerp(D.sx,mx,e)+Math.sin(u*Math.PI*2)*190*(1-u*.3),lerp(D.sy,0,e)-Math.sin(u*Math.PI)*60]; }
  if(t<3.5){ const a=-Math.PI/2+(t-1.9)/1.6*TAU; return [mx+Math.cos(a)*250,250+Math.sin(a)*250]; }
  const u=Math.min(1,(t-3.5)/.55), e=u*u; return [lerp(mx,ex,e),lerp(0,ey,e)]; }
function dragW(u){ return u<.14?lerp(40,62,u/.14):u<.5?62:lerp(62,4,Math.pow((u-.5)/.5,.85)); }
const DRG_HS=1.55, DRG_ROT=.62, DRG_PIV=[.14,.8], DRG_HW=500;
function updDragon(dt){ const D=dragon; D.t+=dt;
  if(D.t>=4.05){ dragonHit(); return; }
  const [hx,hy]=dragonHead(D.t); D.hx=hx; D.hy=hy; D.hist.unshift([hx,hy]); if(D.hist.length>600) D.hist.pop();
  const sp=46, N=28, pts=[[hx,hy]]; let acc=0, need=sp;
  for(let i=1;i<D.hist.length&&pts.length<=N;i++){ const a=D.hist[i-1], b=D.hist[i], l=Math.hypot(b[0]-a[0],b[1]-a[1]); if(l<1e-3) continue; acc+=l;
    while(acc>=need&&pts.length<=N){ const k=(acc-need)/l; pts.push([lerp(b[0],a[0],k),lerp(b[1],a[1],k)]); need+=sp; } }
  D.len=pts.length-1; while(pts.length<=N) pts.push(pts[pts.length-1]);
  const fr=[]; let lt=[0,-1];
  for(let i=0;i<=N;i++){ const a=pts[Math.max(0,i-1)], b=pts[Math.min(N,i+1)], tx=a[0]-b[0], ty=a[1]-b[1], l=Math.hypot(tx,ty); if(l>1e-3) lt=[tx/l,ty/l]; fr.push([lt[0],lt[1],dragW(i/N)]); }
  D.pts=pts; D.fr=fr; D.an=Math.atan2(fr[0][1],fr[0][0]);
  const dive=D.t>3.45, jt=dive?1:(D.t>2.45&&D.t<3.1)?.9:.22+.12*Math.sin(D.t*6); D.jaw=lerp(D.jaw||0,jt,1-Math.exp(-dt*10));
  // flames: along the spine, in the maw, the mane and the tail tip — the body itself is drawn, not burnt out
  const dhS=spr('dragon_head'), ra=D.an+(dhS?DRG_ROT:0), ca=Math.cos(ra), sa=Math.sin(ra), Wp=dhS?(lx,ly)=>{ const u=.9+(lx-150)/DRG_HW, v=.6+(ly-10)/400, px=(u-DRG_PIV[0])*DRG_HW, py=(v-DRG_PIV[1])*DRG_HW*dhS.h/dhS.w; return [hx+ca*px-sa*py,hy+sa*px+ca*py]; }:(lx,ly)=>[hx+(ca*lx-sa*ly)*DRG_HS,hy+(sa*lx+ca*ly)*DRG_HS];
  D.segs.forEach((s,k)=>{ const i0=3+k*4, i1=Math.min(N,i0+4), a=pts[i0], b=pts[i1], fa=fr[i0], fb=fr[i1];
    s.x=a[0]+fa[1]*fa[2]*.95; s.y=a[1]-fa[0]*fa[2]*.95; s.x2=b[0]+fb[1]*fb[2]*.95; s.y2=b[1]-fb[0]*fb[2]*.95; s.r=24*(1-i0/N*.5)+4; s.r2=24*(1-i1/N*.5)+4; s.i=i0<D.len?.95:0; });
  const [m,mn,tl]=D.head;
  { const p=Wp(150,10), q=Wp(150+(dive?320:40)*D.jaw,10); m.x=p[0]; m.y=p[1]; m.x2=q[0]; m.y2=q[1]; m.r=(9+D.jaw*15)*DRG_HS; m.r2=(9+D.jaw*(dive?44:15))*DRG_HS; m.i=.45+D.jaw*.75; }
  { const p=Wp(-34,-36), q=Wp(-190,-56); mn.x=p[0]; mn.y=p[1]; mn.x2=q[0]; mn.y2=q[1]; mn.r=26*DRG_HS; mn.r2=7*DRG_HS; mn.i=dhS?0:.95; }
  { const p=pts[N], q=pts[N-1]; tl.x=p[0]; tl.y=p[1]; tl.x2=p[0]+(p[0]-q[0])*1.5; tl.y2=p[1]+(p[1]-q[1])*1.5; tl.r=22; tl.r2=7; tl.i=D.len>=N?1:0; }
  if(Math.random()<.8){ const p=pick(pts); gl0(p[0]+rand(-30,30),p[1]+rand(-30,30),rand(4,9),pick(['#ffb347','#fff0c0','#ff6a1a']),rand(.6,1.2),{vy:rand(-200,-60),vx:rand(-60,60),a:.9}); }
  trauma=Math.max(trauma,.3);
  if(D.t>3.5) focus(lerp(hx,E.x,.5),lerp(hy,E.y,.5),.9,99);
}
function dragonHit(){ const [ex,ey]=enemyPt(0,0); dragon.segs.forEach(rel); dragon.head.forEach(rel); dragon=null;
  setInv(.12,'inv'); stamp('화룡',{x:.5,y:.44,size:.42,life:1.1,c:'#ffb347'}); hit(999999,ex,ey,{crit:true,noKill:true,kb:0}); camCut(VW/2,CY-80,.88,0);
  fireBurst(ex,ey,3.6);
  fire({x:ex,y:GROUND,x2:ex,y2:GROUND-520,r:110,r2:70,i:1.05,type:0,life:3,fin:.05,fade:1.8});
  fire({x:ex,y:ey-150,r:220,gr:600,drag:.35,i:1.1,type:0,life:3,fin:.05,fade:1.9,vy:-300,vd:.7});
  fire({x:ex,y:GROUND,r:40,i:1.25,type:0,life:2.6,fin:.02,fade:1.3,upd:(f,dt)=>{ f.x-=2000*dt; f.x2+=2000*dt; }});
  cutScreen(ex,ey,-1.1,.05,.35); SFX.fire(3,1);
  after(.1,()=>{ megaFinish(ex,ey,'#ffd28a','#ff4a10',3); kill(true); fissure(ex,1800,'#ff6a1a'); add({k:'dome',x:ex,y:ey,r0:120,r1:1300,life:1.3,c:'#ff8a2a'}); });
  for(let i=0;i<50;i++) smoke(ex+rand(-400,400),ey+rand(-250,200),rand(70,150),{c:'40,30,26',a:.55,vx:rand(-500,500),vy:rand(-320,-40),grow:rand(80,170),life:rand(2.4,4)});
  after(1,()=>{ banner(1); embers('#ff8a2a',120); }); ultEnd(3.4);
}
function drawDragon(){ const D=dragon; if(!D||!D.fr) return; const P=D.pts, Fr=D.fr, N=P.length-1, g=ctx, OL='#2a0400';
  const pt=(i,k)=>[P[i][0]+Fr[i][1]*Fr[i][2]*k,P[i][1]-Fr[i][0]*Fr[i][2]*k];
  const quad=(G,i,k0,k1)=>{ const a=pt(i,k0), b=pt(i+1,k0), c=pt(i+1,k1), d=pt(i,k1); G.beginPath(); G.moveTo(a[0],a[1]); G.lineTo(b[0],b[1]); G.lineTo(c[0],c[1]); G.lineTo(d[0],d[1]); G.closePath(); };
  const cut=G=>{ G.globalCompositeOperation='destination-out'; G.fill(); G.globalCompositeOperation='lighter'; };
  g.lineJoin=g.lineCap=fx.lineJoin=fx.lineCap='round';
  // the flaming pearl the dragon coils around, then swallows on the dive
  if(D.t>1.3&&D.t<3.9){ const mx=lerp(D.sx,E.x,.5), al=Math.min(1,(D.t-1.3)/.5)*Math.min(1,(3.9-D.t)/.3); fx.save(); fx.translate(mx,250); fx.lineJoin='round';
    for(const [R,sp,n] of [[395,.5,12],[330,-.8,8]]){ fx.save(); fx.rotate(RT*sp); fx.strokeStyle=hexA('#ffb347',.55*al); fx.lineWidth=R>350?5:3; fx.beginPath(); fx.arc(0,0,R,0,TAU); fx.stroke(); fx.lineWidth=2; fx.beginPath(); fx.arc(0,0,R-22,0,TAU); fx.stroke();
      fx.fillStyle=hexA('#ff7a1a',.3*al); for(let i=0;i<n;i++){ const an=i/n*TAU; fx.beginPath(); fx.moveTo(Math.cos(an-.09)*R,Math.sin(an-.09)*R); fx.lineTo(Math.cos(an+.12)*(R+60+20*Math.sin(RT*6+i)),Math.sin(an+.12)*(R+60+20*Math.sin(RT*6+i))); fx.lineTo(Math.cos(an+.09)*R,Math.sin(an+.09)*R); fx.closePath(); fx.fill(); }
      fx.beginPath(); for(let i=0;i<=n;i++){ const an=i*((n>>1)-1)/n*TAU; i?fx.lineTo(Math.cos(an)*(R-22),Math.sin(an)*(R-22)):fx.moveTo(R-22,0); } fx.strokeStyle=hexA('#ffd28a',.3*al); fx.stroke(); fx.restore(); }
    fx.restore(); }
  if(D.t>1.5){ const mx=lerp(D.sx,E.x,.5), al=Math.min(1,(D.t-1.5)/.4), k=clamp((D.t-3.5)/.25,0,1);
    if(k<1){ const px=lerp(mx,P[0][0],k), py=lerp(250,P[0][1],k), r=32*(1-k*.5), rg=g.createRadialGradient(px-r*.3,py-r*.3,2,px,py,r);
      rg.addColorStop(0,'#fffbe0'); rg.addColorStop(.5,'#ffc23a'); rg.addColorStop(1,'#c8300a'); g.globalAlpha=al; g.fillStyle=rg; g.beginPath(); g.arc(px,py,r,0,TAU); g.fill(); g.globalAlpha=1;
      glow(fx,px,py,r*(gl?3:4.5),'#ffd28a',.6*al); fx.strokeStyle=hexA('#fff0c0',.7*al); fx.lineWidth=2.5;
      for(let i=0;i<3;i++){ fx.beginPath(); fx.ellipse(px,py,r*1.9,r*.6,RT*2.2+i*TAU/3,0,TAU); fx.stroke(); } } }
  const dh=spr('dragon_head'), db=spr('dragon_body');
  if(dh&&db){ const L=lightAt(P[0][0],P[0][1]);
    for(let i=Math.min(N,D.len)-1;i>=0;i--){ const a=P[i], b=P[i+1], w=(Fr[i][2]+Fr[i+1][2])/2, an=Math.atan2(a[1]-b[1],a[0]-b[0]), len=Math.hypot(a[0]-b[0],a[1]-b[1]); if(len<1) continue;
      const hh=2*w/.84, tl=hh*db.w/db.h, need=(len+12)/tl, u=Math.min((((N-1-i)*46)%tl)/tl,1-need), sw=db.w*need, dw=len+12;
      for(const G of [ctx,fx]){ G.save(); G.translate((a[0]+b[0])/2,(a[1]+b[1])/2); G.rotate(an); }
      ctx.drawImage(db.im,u*db.w,0,sw,db.h,-len/2-6,-w-hh*.15,dw,hh);
      fx.globalCompositeOperation='destination-out'; fx.drawImage(db.im,u*db.w,0,sw,db.h,-len/2-6,-w-hh*.15,dw,hh); fx.globalCompositeOperation='lighter'; fx.globalAlpha=.2; fx.drawImage(db.im,u*db.w,0,sw,db.h,-len/2-6,-w-hh*.15,dw,hh); fx.globalAlpha=1;
      ctx.restore(); fx.restore(); }
    const hs=DRG_HW, hh2=hs*dh.h/dh.w, rot=D.an+DRG_ROT; sprAt(dh,P[0][0],P[0][1],rot,hs,hh2,{ax:DRG_PIV[0],ay:DRG_PIV[1],light:L,lk:.35}); sprGlow(dh,P[0][0],P[0][1],rot,hs,hh2,.22+.2*(D.jaw||0),{ax:DRG_PIV[0],ay:DRG_PIV[1]});
    return; }
  const leg=(i,far)=>{ if(i>=D.len) return; const n=[Fr[i][1],-Fr[i][0]], w=Fr[i][2], kk=far?.2:.55, hip=[P[i][0]-n[0]*w*kk,P[i][1]-n[1]*w*kk];
    const sw=Math.sin(RT*7+i+(far?2:0))*.35, th=Math.atan2(-n[1],-n[0]), a1=th+.85+sw, a2=th-.45+sw*.6, kn=[hip[0]+Math.cos(a1)*62,hip[1]+Math.sin(a1)*62], ft=[kn[0]+Math.cos(a2)*56,kn[1]+Math.sin(a2)*56];
    g.fillStyle=far?'#5a0c02':'#a81c08'; g.strokeStyle=OL; g.lineWidth=3; gLimb(g,hip,kn,far?20:24,13); g.fill(); g.stroke(); gLimb(g,kn,ft,13,9); g.fill(); g.stroke();
    if(!far){ gLimb(fx,hip,kn,24,13); cut(fx); gLimb(fx,kn,ft,13,9); cut(fx); }
    for(const o of [-.55,0,.55,2.6]){ const c2=a2+o, tip=[ft[0]+Math.cos(c2)*34,ft[1]+Math.sin(c2)*34], cq=[ft[0]+Math.cos(c2-.5)*22,ft[1]+Math.sin(c2-.5)*22];
      g.beginPath(); g.moveTo(ft[0],ft[1]); g.quadraticCurveTo(cq[0],cq[1],tip[0],tip[1]); g.strokeStyle=OL; g.lineWidth=far?7:9; g.stroke(); g.strokeStyle=far?'#c89a50':'#ffe7a0'; g.lineWidth=far?4:5.5; g.stroke();
      if(!far){ fx.beginPath(); fx.moveTo(ft[0],ft[1]); fx.quadraticCurveTo(cq[0],cq[1],tip[0],tip[1]); fx.strokeStyle=hexA('#ffe7a0',.5); fx.lineWidth=2; fx.stroke(); } } };
  // tail tuft
  if(D.len>=N){ const t=Fr[N], bx=-t[0], by=-t[1], a0=Math.atan2(by,bx);
    for(const o of [-.55,.5,0]){ const an=a0+o+Math.sin(RT*9+o*4)*.18, L=o?72:104, tip=[P[N][0]+Math.cos(an)*L,P[N][1]+Math.sin(an)*L];
      g.beginPath(); g.moveTo(P[N][0],P[N][1]); g.quadraticCurveTo(P[N][0]+Math.cos(an-.5)*L*.5,P[N][1]+Math.sin(an-.5)*L*.5,tip[0],tip[1]); g.quadraticCurveTo(P[N][0]+Math.cos(an+.5)*L*.5,P[N][1]+Math.sin(an+.5)*L*.5,P[N][0],P[N][1]);
      g.fillStyle=o?'#ff7a1a':'#ffc23a'; g.fill(); g.strokeStyle='#5a0c00'; g.lineWidth=2; g.stroke(); } }
  for(let i=Math.min(N,D.len)-1;i>=0;i--){ const w=Fr[i][2], tx=Fr[i][0], ty=Fr[i][1];
    if(i===7||i===17) leg(i+1,true);
    if(i%2===0&&i>1&&i<N-2){ const a=pt(i,1), b=pt(i+1,1), fl=.62+.1*Math.sin(RT*10+i), tip=[(a[0]+b[0])/2+ty*w*fl-tx*w*1.25,(a[1]+b[1])/2-tx*w*fl-ty*w*1.25], c1=[a[0]+ty*w*fl*.9,a[1]-tx*w*fl*.9], c2=[b[0]-tx*w*.5+ty*w*.12,b[1]-ty*w*.5-tx*w*.12];
      g.beginPath(); g.moveTo(a[0],a[1]); g.quadraticCurveTo(c1[0],c1[1],tip[0],tip[1]); g.quadraticCurveTo(c2[0],c2[1],b[0],b[1]); g.closePath(); g.fillStyle=i%4?'#ff8a1a':'#ffb21d'; g.fill(); g.strokeStyle='#5a0c00'; g.lineWidth=2; g.stroke();
      fx.beginPath(); fx.moveTo(a[0],a[1]); fx.quadraticCurveTo(c1[0],c1[1],tip[0],tip[1]); fx.strokeStyle=hexA('#ffd28a',.5); fx.lineWidth=2; fx.stroke(); }
    { const A=pt(i,1), B=pt(i,-1), bg=lin(g,A[0],A[1],B[0],B[1],0,'#2a0300',.13,'#7a1206',.3,'#c42a0a',.41,'#ff8a34',.5,'#d2380c',.685,'#7a1206',.7,'#fff0b0',.84,'#ffb347',1,'#b8501a');
      quad(g,i,1,-1); g.fillStyle=bg; g.fill(); g.strokeStyle=bg; g.lineWidth=1.5; g.stroke(); }
    quad(fx,i,1,-1); cut(fx);
    { const th=Math.atan2(ty,tx)+Math.PI, j=Math.min(N,i+1), sr=w*.27;
      for(let r=0;r<4;r++) for(const h of [.25,.75]){ const k=.84-r*.36, hh=(h+(r%2?.25:0))%1, a=pt(i,k), b=pt(j,k), cx=lerp(a[0],b[0],hh), cy=lerp(a[1],b[1],hh);
        g.beginPath(); g.arc(cx,cy,sr,th-1.25,th+1.25); g.strokeStyle='rgba(26,2,0,.62)'; g.lineWidth=2.2; g.stroke();
        g.beginPath(); g.arc(cx+tx*3.5,cy+ty*3.5,sr*.8,th-.9,th+.9); g.strokeStyle=r<2?'rgba(255,150,70,.55)':'rgba(255,214,140,.6)'; g.lineWidth=1.5; g.stroke(); } }
    { const c=pt(i,-.44), d=pt(i,-.98); g.beginPath(); g.moveTo(c[0]-tx*4,c[1]-ty*4); g.lineTo(d[0]-tx*4,d[1]-ty*4); g.strokeStyle='rgba(255,246,200,.7)'; g.lineWidth=2; g.stroke(); }
    { const c=pt(i,-.4), d=pt(i,-1); g.beginPath(); g.moveTo(c[0],c[1]); g.lineTo(d[0],d[1]); g.strokeStyle='rgba(150,60,10,.85)'; g.lineWidth=2; g.stroke(); }
    for(const k of [1,-1]){ const a=pt(i,k), b=pt(i+1,k); g.beginPath(); g.moveTo(a[0],a[1]); g.lineTo(b[0],b[1]); g.strokeStyle=OL; g.lineWidth=3.5; g.stroke();
      fx.beginPath(); fx.moveTo(a[0],a[1]); fx.lineTo(b[0],b[1]); fx.strokeStyle=hexA(k>0?'#ff8a2a':'#ffe0a0',k>0?.55:.4); fx.lineWidth=2.5; fx.stroke(); }
    if(i===7||i===17) leg(i,false);
  }
  // head
  const jaw=D.jaw||0, ja=.08+jaw*.62, wv=k=>Math.sin(RT*8+k);
  for(const G of [g,fx]){ const F=G===g; G.save(); G.translate(P[0][0],P[0][1]); G.rotate(D.an); G.scale(DRG_HS,DRG_HS);
    const pa=(fill,sa=.5,lw=2.5)=>{ if(F){ G.fillStyle=fill; G.fill(); G.strokeStyle=OL; G.lineWidth=3; G.stroke(); } else { cut(G); if(sa>0){ G.strokeStyle=hexA('#ff9a3a',sa); G.lineWidth=lw; G.stroke(); } } };
    gPoly(G,[[24,-46],[-26,-92],[-106,-136],[-164,-146],[-106,-122],[-34,-70],[2,-32]],true); pa('#b07a30',.25);
    for(let k=0;k<9;k++){ const y0=-52+k*12, L=130+((k*37)%70)+wv(k)*16, yy=y0*1.7+wv(k+2)*18-10; G.beginPath(); G.moveTo(-16,y0-9); G.quadraticCurveTo(-L*.6,yy-24,-L,yy); G.quadraticCurveTo(-L*.5,yy+14,-16,y0+9); G.closePath(); pa(F?lin(g,-16,0,-L,0,0,'#fff0a0',.35,k%2?'#ff8a1a':'#ffb21d',1,'#b81a04'):0,.5); }
    gPoly(G,[[-4,8],[150,0],[4+150*Math.cos(ja),14+150*Math.sin(ja)],[-10,30]],false); if(F){ G.fillStyle='#3a0000'; G.fill(); } else cut(G);
    G.save(); G.translate(4,14); G.rotate(ja);
    gPoly(G,[[0,-2],[60,2],[120,0],[152,-6],[158,8],[122,22],[52,30],[-18,26],[-44,4]],true); pa(F?lin(g,0,-6,0,30,0,'#5a0c02',.5,'#a81c08',1,'#e0501a'):0);
    if(jaw>.3){ G.beginPath(); G.moveTo(10,2); G.quadraticCurveTo(70,-8+wv(1)*5,128,-16+wv(2)*8); if(F){ G.strokeStyle='#4a0006'; G.lineWidth=11; G.stroke(); G.strokeStyle='#ff5a6a'; G.lineWidth=7; G.stroke(); } }
    if(F){ gPoly(G,[[10,14],[60,20],[124,14],[150,6],[120,22],[52,30],[-10,24]],true); G.fillStyle='#ffb347'; G.fill(); }
    for(const tx of [58,82,106,130]){ G.beginPath(); G.moveTo(tx-6,2); G.lineTo(tx,-13-(tx===130?6:0)); G.lineTo(tx+6,2); G.closePath(); pa('#fff6dc',.6,1.5); }
    for(let k=0;k<3;k++){ G.beginPath(); G.moveTo(60+k*22,26); G.quadraticCurveTo(40+k*20+wv(k)*6,58,14+k*18+wv(k+1)*10,70+k*6); G.quadraticCurveTo(52+k*20,50,78+k*22,26); G.closePath(); pa('#ffb21d',.4); }
    G.restore();
    if(!F) glow(G,96,16+jaw*22,(gl?40:70)*(.4+jaw),'#ffb347',.5+.4*jaw);
    gPoly(G,[[-46,-40],[6,-58],[50,-52],[74,-36],[122,-32],[160,-40],[180,-24],[174,-2],[122,4],[62,10],[12,16],[-46,30]],true); pa(F?lin(g,0,-58,0,16,0,'#3a0500',.3,'#9a1806',.62,'#d8441a',1,'#ff9a3a'):0,.6,3);
    for(const tx of [66,92,118,144,166]){ G.beginPath(); G.moveTo(tx-6,5-(tx-66)*.07); G.lineTo(tx+1,20+(tx>140?8:0)); G.lineTo(tx+7,4-(tx-66)*.07); G.closePath(); pa('#fff6dc',.6,1.5); }
    if(F){ gPoly(G,[[20,-6],[70,-14],[124,-12],[168,-14],[172,-3],[122,3],[62,9],[16,13]],true); G.fillStyle=lin(g,0,-14,0,12,0,'#f0702a',1,'#ffc060'); G.fill();
      for(const [sx,sy] of [[4,-22],[24,-28],[-14,-12],[8,-6],[-26,6],[-4,8],[96,-22],[118,-24],[140,-28]]){ G.beginPath(); G.arc(sx,sy,10,Math.PI-1.2,Math.PI+1.2); G.strokeStyle='rgba(26,2,0,.6)'; G.lineWidth=2; G.stroke(); G.beginPath(); G.arc(sx+3,sy,8,Math.PI-.9,Math.PI+.9); G.strokeStyle='rgba(255,170,90,.6)'; G.lineWidth=1.3; G.stroke(); }
      G.fillStyle='rgba(30,2,0,.7)'; G.beginPath(); G.ellipse(60,-32,30,15,-.15,0,TAU); G.fill();
      G.fillStyle=OL; G.beginPath(); G.ellipse(164,-26,6,3.5,-.4,0,TAU); G.fill();
      G.fillStyle=rad(g,60,-32,1,22,0,'#ffffff',.4,'#ffe060',1,'#ff7a10'); G.beginPath(); G.moveTo(40,-30); G.quadraticCurveTo(58,-45,80,-32); G.quadraticCurveTo(60,-22,40,-30); G.fill(); G.strokeStyle=OL; G.lineWidth=2.5; G.stroke(); G.fillStyle=OL; G.beginPath(); G.ellipse(61,-32,3,7,0,0,TAU); G.fill(); }
    else { glow(G,60,-32,gl?26:44,'#ffffff',.9); glow(G,60,-32,gl?60:90,'#ffd28a',.5); }
    gPoly(G,[[28,-57],[84,-45],[98,-34],[56,-43],[30,-41]],false); pa('#6e1004',.5,2);
    gPoly(G,[[12,-52],[-40,-100],[-122,-146],[-182,-156],[-122,-130],[-48,-78],[-10,-38]],true); pa(F?lin(g,12,-52,-182,-156,0,'#9a6a24',.45,'#ffe7a0',1,'#fffdf0'):0,.6,2.5);
    gPoly(G,[[-58,-102],[-74,-170],[-44,-110]],true); pa(F?lin(g,-50,-100,-74,-170,0,'#c89a50',1,'#fffdf0'):0,.6,2);
    gPoly(G,[[-96,-128],[-128,-196],[-84,-138]],true); pa(F?lin(g,-90,-130,-128,-196,0,'#c89a50',1,'#fffdf0'):0,.6,2);
    for(const [bx,bh] of [[96,22],[124,18],[148,14]]){ gPoly(G,[[bx-9,-33],[bx-4,-33-bh],[bx+9,-34]],false); pa('#ffe7a0',.5,1.5); }
    gPoly(G,[[-8,2],[-72,34],[-40,2],[-84,-12],[-30,-22]],true); pa('#ff7a1a',.5);
    for(const [sy,ey,k] of [[-14,-120,0],[2,96,2]]){ G.beginPath(); G.moveTo(160,sy); G.bezierCurveTo(240,sy+ey*.35,170+wv(k)*20,ey+wv(k+1)*18,40+wv(k+3)*26,ey*1.15+wv(k+2)*26);
      if(F){ G.strokeStyle=OL; G.lineWidth=7; G.stroke(); G.strokeStyle='#ffe7a0'; G.lineWidth=4; G.stroke(); } else { G.strokeStyle=hexA('#ffe7a0',.6); G.lineWidth=2; G.stroke(); } }
    G.restore(); }
}
// ---------- classes
const CLASSES={
  sword:{name:'소드맨',en:'SWORDMAN',aura:'#ff3355',eye:'#bff6ff',idle:'idle',basic:'베기',
    ults:[{name:'제로 슬래시',en:'ZERO SLASH'},{name:'소드 레인',en:'SWORD RAIN'}],
    cut:{bg:'#3a0010',box:'#d0102a',iris:['#fff6b0','#ffb21d','#c0300a'],subc:'#ffcf4a'}},
  mage:{name:'마법사',en:'ARCHMAGE',aura:'#b48cff',eye:'#e6d4ff',idle:'mIdle',basic:'마탄',
    ults:[{name:'성멸뇌제',en:'SEONGMYEOL · NOEJE'},{name:'천붕운석',en:'CHEONBUNG · UNSEOK'}],
    cut:{bg:'#1a0636',box:'#6a2cff',iris:['#f6eaff','#c08cff','#4a1a8a'],subc:'#d8c0ff'}},
  fist:{name:'권사',en:'KI MASTER',aura:'#55ddff',eye:'#ffe08a',idle:'stance',basic:'연권',
    ults:[{name:'극광기공포',en:'GEUKGWANG · GIGONGPO'},{name:'태양구',en:'TAEYANGGU · SUNFALL'}],
    cut:{bg:'#00263a',box:'#0a8acc',iris:['#ffffff','#ffd84a','#c05a0a'],subc:'#9ff7ff'}},
  shaman:{name:'도사',en:'SPIRIT SAGE',aura:'#3dffb0',eye:'#e8fff4',idle:'sIdle',basic:'부적',
    ults:[{name:'천암낙하',en:'CHEONAM · NAKHA'},{name:'신령강림',en:'SINRYEONG · GANGNIM'}],
    cut:{bg:'#002a1c',box:'#0f8a5c',iris:['#ffffff','#3dffb0','#0a5a3a'],subc:'#a8ffd8'}},
  pyro:{name:'화염술사',en:'PYROMANCER',aura:'#ff6a1a',eye:'#ffe9b0',idle:'pIdle',basic:'화염구',
    ults:[{name:'겁화폭풍',en:'GEOPHWA · FIRESTORM'},{name:'화룡승천',en:'HWARYONG · ASCENSION'}],
    cut:{bg:'#2a0800',box:'#c43a0a',iris:['#fff6d0','#ff9a2a','#8a1a00'],subc:'#ffc48a'}},
  assassin:{name:'암살자',en:'ASSASSIN',aura:'#a9afff',eye:'#e5f0ff',idle:'idle',basic:'쌍단도',
    ults:[{name:'흑무연참',en:'BLACK MIST'}],cut:{bg:'#090b18',box:'#353354',iris:['#eff8ff','#a9afff','#353354'],subc:'#cddaff'}},
  axe:{name:'액스',en:'AXE',aura:'#ff5a14',eye:'#ffe2b0',idle:'idle',basic:'도끼질',
    ults:[{name:'신부강림',en:'DIVINE AXE'}],cut:{bg:'#1a0602',box:'#8a1a06',iris:['#fff4d8','#ffc24a','#8a1a06'],subc:'#ffd27a'}},
  archer:{name:'궁수',en:'ARCHER',aura:'#9ce4ad',eye:'#ffe5a6',idle:'idle',basic:'깃시위',
    ults:[{name:'천궁일선'},{name:'별자리 장송곡'},{name:'일식의 대궁'}]},
  gunner:{name:'거너',en:'GUNNER',aura:'#77e5e4',eye:'#e6ffff',idle:'idle',basic:'강선탄',
    ults:[{name:'영점 붕괴'},{name:'황혼 편대'},{name:'사건의 지평선'}]},
};
function setClass(c,quiet){
  if(lock&&!quiet) return;
  if(!Object.hasOwn(CLASSES,c)) throw new Error('Unknown character: '+c);
  const C=CLASSES[c]; pl.cls=c; pl.target=C.idle; pl.auraC=C.aura; pl.eyeC=C.eye; chain=0; chainT=0; resetChains();
  if(window.RangedHero) RangedHero.prepare(c);
  if(Math.abs(pl.x-pl.home)>30) pl.x=pl.home;
  if(quiet) return;
  const J=pl.j||joints(pl); add({k:'pillar',x:pl.x,w:110,life:.8,c:C.aura}); ring(pl.x,GROUND,1100,C.aura,.6,{w:6,sy:.16}); light(pl.x,J.nk[1],600,C.aura,.5,.6);
  for(let i=0;i<30;i++) spark(pl.x+rand(-40,40),GROUND-rand(0,200),-Math.PI/2+rand(-.4,.4),rand(400,1100),{c:pick([C.aura,'#ffffff']),g:-200,life:rand(.3,.7)});
  shock(pl.x,J.nk[1],.5); SFX.rise(.35,.3); after(.35,()=>SFX.boom(1,.6)); stamp(C.name,{x:.22,y:.32,size:.14,life:.9,c:C.aura});
}

function updBeam(dt,rdt){
  const b=beam; b.t+=rdt; const [hx,hy]=handPos(); b.x0=hx; b.y0=hy;
  b.x1=E.dead?pl.x+VW*1.4:E.x+E.kx-70; const L=b.x1-b.x0;
  b.grow=Math.min(1,b.t/.12); const fin=clamp((b.dur-b.t)/.25,0,1); b.env=Math.min(1,b.t/.06)*(.35+.65*fin);
  if(!b.fe) b.fe=fire({hold:true,type:2,pal:1,r:10,i:.6,life:1,fin:.05,fade:.25}); b.fe.x=b.x0; b.fe.y=b.fe.y2=b.y0; b.fe.x2=b.x0+L*b.grow; b.fe.r=b.w*b.env*.28; b.fe.r2=b.w*b.env*.4;
  pl.x=Math.max(pl.home-90,pl.x-40*rdt);
  trauma=Math.max(trauma,.35+b.lv*.35); post.ca=Math.max(post.ca,.012); post.blur=Math.max(post.blur,.025);
  for(let i=0;i<4;i++) gl0(b.x0+rand(0,L*b.grow),b.y0+rand(-b.w,b.w)*.8,rand(6,16),pick(['#bff4ff','#55ddff','#ffffff']),.25,{vx:rand(1500,3000),a:.7});
  if(b.grow>=1){
    b.acc+=rdt;
    while(b.acc>.06){ b.acc-=.06;
      const ix=b.x1, iy=b.y0+rand(-b.w,b.w)*.5;
      if(!E.dead) hit(rand(380,620)*(.6+b.lv*.6),ix+40,iy,{kb:.5,noKill:true}); buzz(30);
      for(let i=0;i<10;i++){ const a=Math.PI+rand(-1.2,1.2); spark(ix,iy,a,rand(600,1800),{c:pick(['#ffffff','#9ff7ff','#55ddff']),w:rand(2,4),life:rand(.2,.5),g:300}); }
      gl0(ix,iy,rand(60,130),'#9ff7ff',.2,{vx:rand(-500,-100),vy:rand(-300,300),a:.8});
      if(Math.random()<.25) shock(ix,iy,.35,1.4);
      if(Math.random()<.4) debris(ix+rand(-100,100),GROUND-4,{vx:rand(-300,500),vy:rand(-900,-300)});
      if(Math.random()<.3) smoke(ix+rand(-60,60),iy+rand(-60,60),rand(20,40),{vx:rand(-100,300),a:.35});
    }
    if(Math.random()<.5) debris(b.x0+rand(0,L),GROUND-2,{vx:rand(-50,150),vy:rand(-500,-150),s:rand(3,8)});
  }
  if(b.t>=b.dur){ rel(b.fe); beamSnd.stop(); const ix=b.x1, iy=b.y0; beam=null; pl.ps=10; beamFinish(ix,iy); }
}
function genBolt(x1,y1,x2,y2,disp,w,lines,depth=0){
  let arr=[[x1,y1],[x2,y2]], d=disp;
  for(let it=0;it<6;it++){ const n=[]; for(let i=0;i<arr.length-1;i++){ const a=arr[i], b=arr[i+1], dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1, off=rand(-1,1)*d;
      n.push(a,[(a[0]+b[0])/2-dy/l*off,(a[1]+b[1])/2+dx/l*off]); } n.push(arr[arr.length-1]); arr=n; d*=.55; }
  lines.push({pts:arr,w});
  if(depth<2) for(let i=3;i<arr.length-3;i++) if(Math.random()<.05){ const a=arr[i], ang=Math.atan2(y2-y1,x2-x1)+rand(-1,1), L=Math.hypot(x2-x1,y2-y1)*rand(.12,.3);
    genBolt(a[0],a[1],a[0]+Math.cos(ang)*L,a[1]+Math.sin(ang)*L,disp*.35,w*.5,lines,depth+1); }
  return lines;
}
function strike(x,y,pw=1,c='#b48cff'){
  const lines=genBolt(x+rand(-140,140),skyTop(),x,y,160*pw,(5+pw*3),[]);
  add({k:'bolt',lines,life:.32+pw*.08,c});
  { const V=VFX.mage_lightning; if(c!=='#ffd84a') vfx('mage_lightning',x,y+20,{sc:Math.min(2.2,(y+20-skyTop())/V.h),sx:(Math.random()<.5?-1:1)*(.32+.12*Math.min(pw,2)),a:.75}); }
  light(x,y,900*pw,c,.3,gl?.25:.4); light(x,-100,800,gl?'#c8b8ff':'#ffffff',.15,gl?.2:.35); post.flash=Math.min(gl?.16:.3,post.flash+.08*pw);
  impact(x,y,1.1*pw,c,{silent:true}); SFX.thunder(.55+pw*.3);
  for(let i=0;i<6;i++) add({k:'bolt',lines:genBolt(x,y,x+rand(-180,180),y+rand(-120,160),40,2,[],2),life:.2,c});
}
function kill(fromUlt){
  if(E.dead) return; E.dead=true; E.respawn=2.8; E.hp=0;
  const [cx,cy]=enemyPt(0,0); const sp=E.split;
  for(let i=0;i<46;i++){ const a=rand(0,TAU), r=rand(0,120); debris(cx+Math.cos(a)*r*.6,cy+Math.sin(a)*r,{crystal:true,vx:Math.cos(a)*rand(200,1300),vy:Math.sin(a)*rand(200,1300)-500,s:rand(8,26),life:rand(2,3.5)}); }
  explode(cx,cy,sp?1.4:2,'#d08cff','#7a1dff',{silent:true}); SFX.shatter(1); SFX.boom(2,.9);
  if(!sp&&!fromUlt) stamp('파',{x:.7,y:.38,size:.34,c:'#c06bff',life:.9});
  E.split=null; E.cracks=[];
}
function respawn(){
  E.dead=false; E.hp=E.max; E.lag=E.max; E.form=0; E.kx=E.ky=E.vkx=E.vky=0; E.cracks=[];
  for(let i=0;i<120;i++){ const a=rand(0,TAU), r=rand(220,520); gl0(E.x+Math.cos(a)*r,E.by+Math.sin(a)*r,rand(4,10),pick(['#d08cff','#ff4a8a','#ffffff']),1.1,{tx:E.x,ty:E.by}); }
  ring(E.x,E.by,-1100,'#d08cff',.6,{r0:700,w:4,dec:1}); SFX.rise(.9,.25);
  after(.9,()=>{ ring(E.x,E.by,1200,'#d08cff',.5,{w:8}); shock(E.x,E.by,.6); SFX.boom(1.4,.6); light(E.x,E.by,800,'#d08cff',.5,.6); });
}

// ============================================================ update
function update(rdt){
  RT+=rdt;
  let dt; if(hitstop>0){ hitstop-=rdt; dt=0; } else dt=rdt*timeScale;
  if(slowHold>0) slowHold-=rdt; else timeScale=lerp(timeScale,1,1-Math.exp(-rdt*6));
  T+=dt;
  // timers (real time)
  const ready=[]; for(let i=timers.length-1;i>=0;i--){ timers[i].t-=rdt; if(timers[i].t<=0){ ready.push(timers[i]); timers.splice(i,1);} }
  ready.reverse().forEach(t=>t.fn());
  if(orb){ orb.lv=Math.min(1,orb.lv+rdt/3.4); const [hx,hy]=handPos(); chargeFx(orb.lv,hx,hy);
    if(gl){ if(!orbF) orbF=fire({hold:true,type:2,pal:1,life:1,fin:.2,fade:.2}); orbF.x=orbF.x2=hx; orbF.y=orbF.y2=hy; orbF.r=orbF.r2=(26+orb.lv*70)*.9; orbF.i=.9+orb.lv*.4; } }
  else if(orbF){ rel(orbF); orbF=null; }
  if(sun) updSun(dt);
  if(deity) updDeity(dt);
  if(beam) updBeam(dt,rdt);
  if(torn) updTornado(dt);
  if(dragon) updDragon(dt);
  updFires(dt);
  // chain
  if(chainT>0){ chainT-=rdt; if(chainT<=0){ chain=0; if(!lock&&Math.abs(pl.x-pl.home)>30){ dashTo(pl.home); } pl.target=IDLE(); pl.ps=12; focus(VW/2,CY,1,0);} }
  if(comboT>0){ comboT-=rdt; if(comboT<=0){ combo=0; totalDmg=0; } } comboPop*=Math.exp(-rdt*9);
  // player
  const k=1-Math.exp(-pl.ps*dt); lerpPose(pl.pose,POSES[pl.target],k);
  pl.air=lerp(pl.air,pl.airT,1-Math.exp(-7*dt)); pl.y=pl.gy??GROUND; pl.aura=lerp(pl.aura,pl.auraT,1-Math.exp(-5*rdt));
  plSeqStep(rdt); pl.j=joints(pl); plAnim(dt); plSprAnchors(); const J=pl.j;
  if(pl.cls==='fist') updChain(pl.scarf,J.hd[0]-14*pl.f,J.hd[1]-4,10,dt,-pl.f*(700+pl.aura*900),200-pl.aura*500,900+pl.aura*1600); else updChain(pl.scarf,J.nk[0]-4*pl.f,J.nk[1]+6,10,dt,-pl.f*(700+pl.aura*900),260-pl.aura*500,900+pl.aura*1600);
  updChain(pl.coat,J.hip[0]-6*pl.f,J.hip[1]-6,11,dt,-pl.f*(260+pl.aura*700),700-pl.aura*900,300+pl.aura*900);
  // in a frame sequence only the cutting steps (tr) leave a blade trail
  if(J.st&&pl.visible&&(!anim.seq||(anim.seq.steps[anim.seq.i][2]||{}).tr)){ pl.trail.unshift({b:[...J.sb],t:[...J.st]}); } else pl.trail.unshift(null); if(pl.trail.length>9) pl.trail.pop();
  updHandFire();
  if(pl.aura>.05&&pl.visible&&dt>0){
    const n=gl?0:Math.round(pl.aura*5);
    for(let i=0;i<n;i++){ const b=pick([J.hip,J.nk,J.hd,J.rk,J.lk,J.re,J.le]), sd=Math.random()<.5?-1:1; gl0(b[0]+sd*rand(18,40),b[1]+rand(-10,20),rand(6,16)*pl.aura,pl.auraC,rand(.35,.7),{vy:rand(-420,-180)*(.5+pl.aura*.6),vx:sd*rand(10,60),grow:-20,a:(gl?.32:.5)*pl.aura}); }
    if(Math.random()<pl.aura*(gl?.2:.5)) add({k:'spark',x:J.hip[0]+rand(-60,60),y:J.hip[1]+rand(-80,60),vx:0,vy:-rand(500,900),life:.3,c:gl?pl.auraC:'#ffffff',w:1.5,len:.04,drag:1,g:0});
  }
  // enemy
  if(E.dead){ E.respawn-=rdt; if(E.respawn<=0) respawn(); }
  E.form=Math.min(1,E.form+rdt*1.1);
  E.rot+=dt*.6; E.lift=lerp(E.lift,E.liftT,1-Math.exp(-dt*4)); E.y=E.by-E.lift+Math.sin(T*1.3)*14;
  E.vkx+=(-E.kx*110-E.vkx*13)*dt; E.kx+=E.vkx*dt; E.vky+=(-E.ky*110-E.vky*13)*dt; E.ky+=E.vky*dt;
  E.flash=Math.max(0,E.flash-rdt*7); E.lag=lerp(E.lag,E.hp,1-Math.exp(-rdt*2.2));
  if(E.split) E.split.t+=dt;
  for(const c of E.cracks) c.t=Math.max(.35,c.t-rdt*.8);
  // ambient
  if(Math.random()<.5) gl0(rand(-100,VW+100),GROUND+rand(-20,60),rand(2,5),pick(['#ff7a3a','#ff9a4a','#8a6bff']),rand(4,7),{vy:rand(-50,-20),a:rand(.4,.9),sway:rand(0,TAU)});
  // particles
  for(let i=parts.length-1;i>=0;i--){ const p=parts[i]; if(updPart(p,dt,rdt)===false){ parts[i]=parts[parts.length-1]; parts.pop(); } }
  for(let i=shocks.length-1;i>=0;i--){ const s=shocks[i]; s.life-=rdt; s.r+=s.spd*rdt*(.4+s.life/s.max); if(s.life<=0) shocks.splice(i,1); }
  // camera & post
  if(cam.ft>0){ cam.ft-=rdt; if(cam.ft<=0&&cam.ft>-1){ cam.fx=VW/2; cam.fy=CY; cam.fz=1; } }
  cam.zp*=Math.exp(-rdt*5); const kc=1-Math.exp(-rdt*7);
  cam.x=lerp(cam.x,cam.fx,kc); cam.y=lerp(cam.y,cam.fy,kc); cam.z=lerp(cam.z,cam.fz+cam.zp,1-Math.exp(-rdt*10));
  trauma=Math.max(0,trauma-rdt*1.3); const sh=trauma*trauma;
  cam.sx=sh*38*(Math.sin(RT*61.3)+.6*Math.sin(RT*97.1+1.3)); cam.sy=sh*38*(Math.sin(RT*73.7+2.1)+.6*Math.sin(RT*121.3)); cam.roll=lerp(cam.roll,cam.rollT,1-Math.exp(-rdt*4)); cam.rot=cam.roll+sh*.035*Math.sin(RT*41.9); cloudHole.r+=1500*rdt; cloudHole.s*=Math.exp(-rdt*.3);
  impactHeat*=Math.exp(-rdt*3); post.ca*=Math.exp(-rdt*4); post.flash*=Math.exp(-rdt*9); post.blur*=Math.exp(-rdt*5);
  post.gray=lerp(post.gray,post.grayT,1-Math.exp(-rdt*6));
  if(post.invT>0){ post.invT-=rdt; post.inv=1; } else post.inv=0;
  for(const key of ['lb','focus','dim','red']) ov[key]=lerp(ov[key],ov[key+'T'],1-Math.exp(-rdt*7));
  if(cutin){ cutin.t+=rdt; if(cutin.t>cutin.dur) cutin=null; }
  if(warn){ warn.t+=rdt; trauma=Math.max(trauma,.2); if(warn.t>warn.dur) warn=null; }
  if(post.cut){ post.cut.t+=rdt; if(post.cut.t>post.cut.hold+.08) post.cut=null; }
  const [bx,by]=w2s(lerp(cam.x,E.x,.0),cam.y); post.bc=[bx/W,1-by/H];
}
function updPart(p,dt,rdt){
  p.life-=dt; p.age+=dt; if(p.life<=0) return false;
  switch(p.k){
    case 'spark': p.x+=p.vx*dt; p.y+=p.vy*dt; { const d=Math.pow(p.drag,dt); p.vx*=d; p.vy*=d; } p.vy+=p.g*dt;
      if(p.y>GROUND&&p.vy>0){ p.y=GROUND; p.vy*=-.35; p.vx*=.6; } break;
    case 'glow':
      if(p.tx!=null){ const f=Math.min(1,dt*(3+p.age*14)); p.x+=(p.tx-p.x)*f; p.y+=(p.ty-p.y)*f; if(Math.abs(p.tx-p.x)+Math.abs(p.ty-p.y)<8) return false; }
      else { p.x+=p.vx*dt; p.y+=p.vy*dt; if(p.drag!==1){ const d=Math.pow(p.drag,dt); p.vx*=d; p.vy*=d; } p.vy+=p.g*dt; }
      if(p.sway!=null) p.x+=Math.sin(T*1.7+p.sway)*22*dt;
      p.r=Math.max(0,p.r+p.grow*dt); break;
    case 'ring': p.r+=p.vr*dt; p.vr*=Math.pow(p.dec,dt); if(p.r<0) return false; break;
    case 'smoke': p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=Math.pow(.3,dt); p.vy*=Math.pow(.5,dt); p.r+=p.grow*dt; p.rot+=p.vr*dt; break;
    case 'deb': p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=p.g*dt; p.rot+=p.vr*dt;
      if(p.y>GROUND-p.s*.5&&p.vy>0){ p.y=GROUND-p.s*.5; p.vy*=-.32; p.vx*=.55; p.vr*=.5; } break;
    case 'text': p.y+=p.vy*rdt; p.vy*=Math.pow(.08,rdt); p.life+=dt-rdt; p.age+=rdt-dt; break;
    case 'stamp': p.life+=dt-rdt; p.age+=rdt-dt; break;
    case 'spear': {
      p.x+=p.vx*dt; p.y+=p.vy*dt;
      if((p.tx-p.x)*p.vx+(p.ty-p.y)*p.vy<=0){ const x=p.tx,y=p.ty;
        if(p.big){ hit(12000,x,y,{crit:true,kb:2,kby:2,crack:true}); explode(x,y,2.4,'#ffe58a','#ff8a1d'); setInv(.08,'black'); stamp('천',{x:.72,y:.28,size:.3,c:'#ffcf4a',life:.9});
          add({k:'pillar',x,w:180,life:.9,c:'#ffcf4a'}); fissure(x,650,'#ffcf4a'); }
        else { const onE=!E.dead&&Math.abs(x-E.x)<110&&Math.abs(y-E.y)<170;
          if(onE) hit(rand(700,1100),x,y,{kb:.3,kby:.4}); impact(x,y,.85,p.c,{vol:.35,dir:Math.atan2(-p.vy,-p.vx)});
          if(y>=GROUND-20){ ring(x,GROUND,600,p.c,.4,{w:4,sy:.18}); add({k:'decal',x,y:GROUND,r:50,life:8}); for(let i=0;i<3;i++) debris(x,GROUND-4,{vy:rand(-700,-300)}); } }
        return false; }
      if(Math.random()<.6) gl0(p.x,p.y,rand(6,12),p.c,.25,{a:.6});
      break; }
    case 'fsw':
      if(p.mode==='hover'){ const k=1-Math.exp(-dt*7); p.x+=(p.hx-p.x)*k; p.y+=(p.hy+Math.sin(T*3+p.ph)*6-p.y)*k; p.ang=lerpAng(p.ang,Math.atan2(p.ty-p.y,p.tx-p.x),k); }
      else { p.v+=p.acc*dt; const dx=p.tx-p.x, dy=p.ty-p.y, d=Math.hypot(dx,dy), st=p.v*dt; p.ang=Math.atan2(dy,dx);
        if(d<=st){ p.x=p.tx; p.y=p.ty; if(p.onHit) p.onHit(p); return false; }
        p.x+=dx/d*st; p.y+=dy/d*st; if(Math.random()<.7) gl0(p.x,p.y,p.len*.1,p.c,.22,{a:.6}); }
      break;
    case 'meteor': { p.t+=dt; const k=Math.min(1,p.t/p.dur), e=k*k; p.x=lerp(p.sx,p.tx,e); p.y=lerp(p.sy,p.ty,e); p.rot+=dt*.8;
      if(!p.fe){ const mk=(t,i)=>fire({hold:true,type:t,pal:0,r:p.r*.2,i,life:1,fin:.08,fade:.25}); p.fe=mk(2,1.1); p.ft=mk(1,1.1); p.fs=[mk(2,1.1),mk(2,1),mk(2,1)]; }
      { const dx=p.tx-p.sx, dy=p.ty-p.sy, dl=Math.hypot(dx,dy)||1, ux=dx/dl, uy=dy/dl, R=p.r, at=(f,a,b,r1,r2)=>{ f.x=p.x+(ux*a[0]-uy*a[1])*R; f.y=p.y+(uy*a[0]+ux*a[1])*R; f.x2=p.x+(ux*b[0]-uy*b[1])*R; f.y2=p.y+(uy*b[0]+ux*b[1])*R; f.r=r1*R; f.r2=r2*R; };
        at(p.fe,[1.05,0],[.45,.92],.16,.2); at(p.fs[0],[1.05,0],[.45,-.92],.16,.2); at(p.fs[1],[.45,1],[-2.2,.8],.16,.3); at(p.fs[2],[.45,-1],[-2.2,-.8],.16,.3); at(p.ft,[-1.15,0],[-6,0],.66,.12); }
      if(!gl) for(let i=0;i<4;i++) gl0(p.x+rand(-p.r,p.r)*.6,p.y+rand(-p.r,p.r)*.6,rand(.3,.7)*p.r,pick(['#ff8a1d','#ff5a1d','#ffd84a']),rand(.4,.9),{vx:rand(-80,80)-(p.tx-p.sx)*.12,vy:-rand(40,160),grow:p.r*.4,a:.5});
      if(Math.random()<.5) smoke(p.x+rand(-p.r,p.r)*.5,p.y+rand(-p.r,p.r)*.5,p.r*.5,{vx:rand(-60,60),vy:rand(-80,-20),a:.45,grow:p.r*.6,life:rand(1.5,2.5)});
      trauma=Math.max(trauma,.15+k*.6);
      if(k>=1){ rel(p.fe); rel(p.ft); p.fs.forEach(rel); if(p.onHit) p.onHit(p); return false; } break; }
    case 'talis':
      if(p.mode==='fly'){ p.sp+=2600*dt; const dx=p.tx-p.x, dy=p.ty-p.y, d=Math.hypot(dx,dy)||1, f=Math.min(1,dt*5); p.vx=lerp(p.vx,dx/d*p.sp,f); p.vy=lerp(p.vy,dy/d*p.sp,f);
        if(d<Math.max(40,p.sp*dt*1.2)){ if(p.onHit) p.onHit(p); return false; } if(Math.random()<.6) gl0(p.x,p.y,10,'#3dffb0',.25,{a:.6}); }
      if(p.mode==='orbit'){ p.a+=dt*p.w; p.x=p.cx+Math.cos(p.a)*p.r; p.y=p.cy+Math.sin(p.a)*p.r*.4; }
      else { p.x+=p.vx*dt; p.y+=p.vy*dt; if(p.mode==='free') p.vy+=(p.g||0)*dt; }
      p.rot+=dt*(p.mode==='orbit'?2:10); break;
    case 'boulder': { p.vy+=p.g*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.rot+=p.vr*dt;
      if(Math.random()<.5) smoke(p.x,p.y,p.r*.4,{vx:rand(-30,30),vy:rand(-40,0),a:.25,c:'70,60,48',life:rand(.8,1.4),grow:p.r*.5});
      if(!gl&&Math.random()<.5) gl0(p.x,p.y,p.r*.5,'#3dffb0',.25,{a:.3});
      if(p.big) trauma=Math.max(trauma,.5);
      const nearE=!E.dead&&Math.hypot(p.x-E.x,p.y-E.y)<p.r+120;
      if((p.big&&p.y>=E.y-p.r*.3)||(!p.big&&(nearE||p.y+p.r*.5>=GROUND))){ if(p.onHit) p.onHit(p,nearE); return false; }
      break; }
    case 'banner': p.life+=dt-rdt; p.age+=rdt-dt; break;
  }
}

// ============================================================ render
function w2s(x,y){ return [W/2+(x-cam.x+cam.sx)*S*cam.z, H/2+(y-cam.y+cam.sy)*S*cam.z]; }
function applyCam(g){ g.setTransform(1,0,0,1,0,0); g.translate(W/2,H/2); g.rotate(cam.rot); g.scale(S*cam.z,S*cam.z); g.translate(-cam.x+cam.sx,-cam.y+cam.sy); }
function drawBackground(){
  ctx.setTransform(1,0,0,1,0,0);
  const sky=ctx.createLinearGradient(0,0,0,H);
  const r=ov.red;
  sky.addColorStop(0,`rgb(${5+r*40|0},${4+r*2|0},${12+r*4|0})`); sky.addColorStop(.55,`rgb(${26+r*90|0},${15+r*6|0},${46-r*20|0})`); sky.addColorStop(1,`rgb(${70+r*120|0},${24+r*12|0},${52-r*20|0})`);
  ctx.fillStyle=sky; ctx.fillRect(0,0,W,H);
  applyCam(ctx);
  const pxo=f=>(cam.x-VW/2)*(1-f);
  ctx.save(); ctx.translate(pxo(.05),0);
  for(const s of stars){ const a=.35+.65*Math.abs(Math.sin(RT*1.3+s.ph)); ctx.globalAlpha=a*(1-ov.dim*.5); ctx.fillStyle='#fff'; ctx.fillRect(s.x,s.y,s.r,s.r); }
  ctx.globalAlpha=1;
  const mx=VW*.48, my=175;
  const MR=78*(1+ov.red*.7); const mg=ctx.createRadialGradient(mx-18,my-18,10,mx,my,MR); mg.addColorStop(0,r>.3?'#ffd6d6':'#fbf6ff'); mg.addColorStop(.8,r>.3?'#ff8a8a':'#d9cdf5'); mg.addColorStop(1,r>.3?'#d03a4a':'#a497d4');
  ctx.fillStyle=mg; ctx.beginPath(); ctx.arc(mx,my,MR,0,TAU); ctx.fill();
  ctx.fillStyle='rgba(120,100,170,.18)'; for(const [a,b,c] of [[-20,-10,16],[24,18,11],[6,34,8],[-30,26,7]]){ ctx.beginPath(); ctx.arc(mx+a,my+b,c,0,TAU); ctx.fill(); }
  for(let i=0;i<3;i++){ const cx=((RT*(8+i*5)+i*700)%(VW*1.6))-VW*.3, cy=150+i*60; const cg=ctx.createRadialGradient(cx,cy,0,cx,cy,380);
    cg.addColorStop(0,'rgba(20,10,30,.55)'); cg.addColorStop(1,'rgba(20,10,30,0)'); ctx.fillStyle=cg; ctx.save(); ctx.translate(cx,cy); ctx.scale(1,.12); ctx.translate(-cx,-cy); ctx.beginPath(); ctx.arc(cx,cy,380,0,TAU); ctx.fill(); ctx.restore(); }
  ctx.restore();
  for(const L of mountains){ ctx.save(); ctx.translate(pxo(L.f),0); ctx.fillStyle=L.c; ctx.beginPath(); ctx.moveTo(L.pts[0][0],GROUND+10);
    for(const p of L.pts) ctx.lineTo(p[0],p[1]); ctx.lineTo(L.pts[L.pts.length-1][0],GROUND+10); ctx.fill(); ctx.restore(); }
  const hz=ctx.createLinearGradient(0,GROUND-140,0,GROUND); hz.addColorStop(0,'rgba(120,40,90,0)'); hz.addColorStop(1,`rgba(${120+r*100|0},40,90,.35)`);
  ctx.fillStyle=hz; ctx.fillRect(-VW,GROUND-140,VW*3,140);
  const gg=ctx.createLinearGradient(0,GROUND,0,GROUND+400); gg.addColorStop(0,'#120c1c'); gg.addColorStop(.3,'#07050c'); gg.addColorStop(1,'#020203');
  ctx.fillStyle=gg; ctx.fillRect(-VW,GROUND,VW*3,600);
  ctx.fillStyle='#1b1428'; for(const p of pebbles){ ctx.beginPath(); ctx.ellipse(p.x,p.y,p.r,p.r*.35,0,0,TAU); ctx.fill(); }
  // moon reflection on fx
  fx.save(); fx.translate(pxo(.05),0); glow(fx,mx,my,300,'#9d86ff',.2); fx.restore();
  fx.globalAlpha=.35; fx.strokeStyle=r>.3?'#ff3355':'#7a4cff'; fx.lineWidth=2; fx.beginPath(); fx.moveTo(-VW,GROUND); fx.lineTo(VW*2,GROUND); fx.stroke(); fx.globalAlpha=1;
}
const BONES=[['hip','lk',14],['lk','lf',12],['nk','le',10],['le','lh',9],['hip','nk',20],['hip','rk',14],['rk','rf',12],['nk','re',10],['re','rh',9]];
function boneStroke(g,J,extra,col){
  g.strokeStyle=col; g.lineCap='round'; g.lineJoin='round';
  for(const [a,b,w] of BONES){ g.lineWidth=w+extra; g.beginPath(); g.moveTo(J[a][0],J[a][1]); g.lineTo(J[b][0],J[b][1]); g.stroke(); }
  g.fillStyle=col; g.beginPath(); g.arc(J.hd[0],J.hd[1],13*PS+extra/2,0,TAU); g.fill();
}
function hairPath(g,J,f,extra=0){
  const r=13*PS;
  for(let i=0;i<5;i++){ const a=-Math.PI/2-f*(.35+i*.33)+(f<0?0:0), base=Math.atan2(Math.sin(a),Math.cos(a));
    const tipL=r+22-i*2.5+extra+Math.sin(RT*8+i)*2*pl.aura;
    const ax=J.hd[0]+Math.cos(base-.28)*r, ay=J.hd[1]+Math.sin(base-.28)*r, bx=J.hd[0]+Math.cos(base+.28)*r, by=J.hd[1]+Math.sin(base+.28)*r;
    const tx=J.hd[0]+Math.cos(base-f*.35)*tipL*1.15, ty=J.hd[1]+Math.sin(base-f*.35)*tipL*1.15;
    g.beginPath(); g.moveTo(ax,ay); g.lineTo(tx,ty); g.lineTo(bx,by); g.closePath(); g.fill(); }
}
function ribbon(g,ch,w0,col){
  g.strokeStyle=col; g.lineCap='round';
  for(let i=1;i<ch.length;i++){ g.lineWidth=Math.max(1,w0*(1-i/ch.length)); g.beginPath(); g.moveTo(ch[i-1].x,ch[i-1].y); g.lineTo(ch[i].x,ch[i].y); g.stroke(); }
}
const SCARF={sword:'#c40c28',mage:'#5a22c8',fist:'#ff7a1d',shaman:'#1aa878',pyro:'#6a1608',assassin:'#514e83',axe:'#8a1a06',archer:'#6d9958',gunner:'#a66c42'};
function limb(g,a,b,w1,w2){ w1*=BK; w2*=BK; const an=Math.atan2(b[1]-a[1],b[0]-a[0]), n=an+Math.PI/2, c=Math.cos(n), s=Math.sin(n);
  g.beginPath(); g.moveTo(a[0]+c*w1,a[1]+s*w1); g.lineTo(b[0]+c*w2,b[1]+s*w2); g.arc(b[0],b[1],w2,n,n-Math.PI,true); g.lineTo(a[0]-c*w1,a[1]-s*w1); g.arc(a[0],a[1],w1,n-Math.PI,n-TAU,true); g.closePath(); g.fill(); }
function smoothPoly(g,P){ const n=P.length; g.beginPath(); g.moveTo((P[n-1][0]+P[0][0])/2,(P[n-1][1]+P[0][1])/2);
  for(let i=0;i<n;i++){ const a=P[i], b=P[(i+1)%n]; g.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2); } g.closePath(); g.fill(); }
const TORSO=[[0,10],[.22,9],[.42,10.5],[.62,13.5],[.8,12.5],[.93,7.5],[.97,-5],[.86,-11],[.62,-12],[.42,-9],[.2,-11.5],[0,-10.5]];
const HEAD=[[.92,-.62],[.5,-.8],[-.2,-.72],[-.75,-.36],[-.98,.15],[-.85,.65],[-.4,.98],[.15,1.08],[.65,.88],[.92,.5],[.98,.26],[.9,.1],[1.12,-.1],[.97,-.27],[1.01,-.4],[.95,-.5]];
function torsoShape(g,J,f){ const ax=J.nk[0]-J.hip[0], ay=J.nk[1]-J.hip[1], L=Math.hypot(ax,ay)||1, ux=ax/L, uy=ay/L, nx=-uy*f, ny=ux*f;
  smoothPoly(g,TORSO.map(([t,sd])=>[J.hip[0]+ux*L*t+nx*sd*BK*1.25,J.hip[1]+uy*L*t+ny*sd*BK*1.25])); }
function headShape(g,J,f){ const ux=Math.sin(J.ha)*f, uy=-Math.cos(J.ha), nx=-uy*f, ny=ux*f, R=16.5*BK;
  smoothPoly(g,HEAD.map(([sd,t])=>[J.hd[0]+nx*sd*R+ux*t*R,J.hd[1]+ny*sd*R+uy*t*R])); }
const PRF={ua:[[0,7.6,7.6],[.25,8.4,7.4],[.6,6.8,6.4],[1,5.2,5.2]],fa:[[0,5.6,5.6],[.22,6.6,6],[.7,4.6,4.3],[1,3.8,3.8]],
  th:[[0,13,12],[.35,12.8,11.6],[.8,8.6,8.2],[1,7.6,7.6]],cf:[[0,7.6,7.6],[.28,8,9.8],[.75,5,4.8],[1,4.2,4.2]],hd:[[0,4.2,4.2],[.45,5,4],[1,2.6,2.2]]};
function organ(g,a,b,prof,f,k=1){ const dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy)||1, ux=dx/L, uy=dy/L, nx=-uy*f, ny=ux*f, P=[];
  const pt=(t,w)=>[a[0]+ux*L*t+nx*w*BK*k,a[1]+uy*L*t+ny*w*BK*k];
  const w0=prof[0], w1=prof[prof.length-1];
  P.push(pt(-w0[1]*BK*k/L*.7,0));
  for(const q of prof) P.push(pt(q[0],q[1]));
  P.push(pt(1+w1[1]*BK*k/L*.7,0));
  for(let i=prof.length-1;i>=0;i--) P.push(pt(prof[i][0],-prof[i][2]));
  smoothPoly(g,P); }
function handShape(g,e,h,f){ const dx=h[0]-e[0], dy=h[1]-e[1], L=Math.hypot(dx,dy)||1; organ(g,[h[0]-dx/L*3,h[1]-dy/L*3],[h[0]+dx/L*15*BK,h[1]+dy/L*15*BK],PRF.hd,f); }
function bodyShape(g,J,f,cFar,cNear){
  const bg_=pl.cls==='sword'||pl.cls==='fist'?1.3:1;
  const sh=[lerp(J.hip[0],J.nk[0],.92),lerp(J.hip[1],J.nk[1],.92)], ch=[lerp(J.hip[0],J.nk[0],.6),lerp(J.hip[1],J.nk[1],.6)];
  const foot=p=>{ g.beginPath(); g.ellipse(p[0]+f*7*BK,p[1]-2.5*BK,12*BK,4.6*BK,0,0,TAU); g.fill(); };
  g.fillStyle=cFar; organ(g,J.hip,J.lk,PRF.th,f,bg_*.95); organ(g,J.lk,J.lf,PRF.cf,f,bg_>1?1.2:.95); foot(J.lf);
  organ(g,sh,J.le,PRF.ua,f,.95); organ(g,J.le,J.lh,PRF.fa,f,.95); handShape(g,J.le,J.lh,f);
  g.fillStyle=cNear; torsoShape(g,J,f); limb(g,sh,J.nk,7.5,6.5); headShape(g,J,f);
  organ(g,J.hip,J.rk,PRF.th,f,bg_); organ(g,J.rk,J.rf,PRF.cf,f,bg_>1?1.25:1); foot(J.rf);
  organ(g,sh,J.re,PRF.ua,f); organ(g,J.re,J.rh,PRF.fa,f); handShape(g,J.re,J.rh,f); }
function hoodPath(g,J,f,e){ const r=13*PS*.8, hx=J.hd[0], hy=J.hd[1], X=k=>hx+f*k;
  g.beginPath(); g.moveTo(X(r*1.05+e),hy+r*.15);
  g.quadraticCurveTo(X(r*1.25+e),hy-r*.9,X(r*.55),hy-r*1.45-e);
  g.quadraticCurveTo(X(-r*.6),hy-r*1.75-e,X(-r*1.6-e),hy-r*.9);
  g.quadraticCurveTo(X(-r*1.6-e),hy+r*.4,X(-r*1.9-e),hy+r*1.7);
  g.quadraticCurveTo(X(-r*.4),hy+r*1.55,X(r*.75+e),hy+r*1.35);
  g.quadraticCurveTo(X(r*.5),hy+r*.6,X(r*1.05+e),hy+r*.15); g.closePath(); g.fill();
  if(g===ctx){ g.fillStyle='#000'; g.beginPath(); g.ellipse(X(r*.62),hy+r*.1,r*.42,r*.72,0,0,TAU); g.fill(); g.fillStyle='#05050a'; } }
// ---------- character animation: hand-posed key frames per class, played as a sequence, each frame drawn through a spring-driven mesh
// frames: a ready · c anticipation (wind-up) · b strike/cast · d follow-through · e recovery. A missing frame falls back (c,e→a · d→b), so the game still runs without it.
const A_STRIKE=new Set(['slash1','slash2','slash3','slashU','iaiDone','fire','mFwd','punchR','punchL','upper','sThrow','pThrow','pPush']);
const A_CAST=new Set(['cast','air','mCast','sCast','pCast','pRaise']), A_WIND=new Set(['charge','iaiReady']);
const anim={seq:null,fr:'a',t:0,tgt:'',last:-9,bx:0,bv:0,cx:0,cv:0,cy:0,cyv:0,px:null};
const SEQ_FB={m02:'c',m03:'c',m04:'b',m05:'c',m06:'c',m07:'b',m08:'d',m09:'e',m13:'c',m14:'b',m15:'d',m16:'e'};   // stand-ins when a sequence frame's file is missing
function plFrame(){ const c=pl.cls, f=anim.fr, g=k=>spr(c+'_'+k);
  if(f==='a'&&!anim.seq&&GIFSEQ){ const s=g('gi'+String(1+Math.floor(anim.t/.12)%12).padStart(2,'0')); if(s) return s; }   // ChatGPT idle loop (breathing, cloth in the wind)
  return g(f)||(SEQ_FB[f]&&g(SEQ_FB[f]))||(f==='d'?g('b'):null)||g('a'); }
// authored frame timeline: steps of [frame, seconds, {on, air:[from,to], dx, ox, ease, kick:[trunk,cloth]}]. It runs on real time like the effect timers;
// `on` fires on the tick the frame is first shown, so an effect put there lands on exactly that frame. `air` moves the character's height across the step, `dx` carries him that far forward, `ox` overrides the frame's foot offset for that step.
function plSeq(steps){ anim.seq={steps,i:-1,t:0,cls:pl.cls}; pl.trail.length=0; plSeqNext(); }   // a new sequence starts with no blade trail, so no smear joins it to the last one
function plSeqNext(){ const q=anim.seq, s=q.steps[++q.i]; q.t=0; q.k=0; if(!s){ anim.seq=null; anim.fr='a'; anim.t=0; anim.tgt=pl.target; return; }
  anim.fr=s[0]; anim.t=0; const o=s[2]; if(o){ if(o.kick){ anim.bv+=o.kick[0]; anim.cv+=o.kick[1]; } if(o.on) o.on(); } }
function plSeqStep(rdt){ const q=anim.seq; if(!q) return; if(pl.cls!==q.cls){ anim.seq=null; anim.fr='a'; return; } q.t+=rdt;   // a class switch drops the running sequence
  while(q.t>=q.steps[q.i][1]){ const over=q.t-q.steps[q.i][1]; plSeqNext(); if(anim.seq!==q) return; q.t=over; }
  const s=q.steps[q.i], o=s[2]; if(o&&(o.air||o.dx)){ let k=clamp(q.t/s[1],0,1); if(o.ease) k=o.ease(k);
    if(o.air) pl.air=pl.airT=lerp(o.air[0],o.air[1],k); if(o.dx){ pl.x+=o.dx*(k-q.k)*pl.f; q.k=k; } } }
function plSprites(){ return spr(pl.cls+'_a')?plFrame():null; }
function plAnim(dt){ const t=pl.target, A=anim, kick=(b,c)=>{ A.bv+=b; A.cv+=c; };
  if(A.seq) A.tgt=t; else if(t!==A.tgt){ A.tgt=t;
    if(A_STRIKE.has(t)){ if(RT-A.last<.3){ A.fr=A.fr==='b'?'d':'b'; A.t=0; kick(A.fr==='b'?2.2:-1.2,-1.5); } else { A.fr='c'; A.t=0; kick(-1.6,1.2); } A.last=RT; }
    else if(A_CAST.has(t)){ A.fr=A.fr==='c'?'b':'c'; A.t=0; kick(-1,1); }
    else if(A_WIND.has(t)){ A.fr='c'; A.t=0; kick(-1.2,.8); }
    else if(A.fr!=='a'){ A.fr='e'; A.t=0; kick(-.9,1.4); } }
  A.t+=dt;
  if(A.seq){}
  else if(A.fr==='c'&&(A_STRIKE.has(t)||A_CAST.has(t))&&A.t>.06){ A.fr='b'; A.t=0; kick(A_STRIKE.has(t)?3.2:1.4,-2.4); }      // release
  else if(A.fr==='b'&&A_STRIKE.has(t)&&A.t>.14&&RT-A.last>.14){ A.fr='d'; A.t=0; kick(.9,-1); }                          // follow-through
  else if(A.fr==='e'&&A.t>.17){ A.fr='a'; A.t=0; kick(.4,-.5); }                                                          // settle
  // springs: the trunk overshoots and settles (weight shift), cloth and hair trail it on a softer, slower spring
  const vx=A.px==null||dt<=0?0:clamp((pl.x-A.px)/dt,-3000,3000)*pl.f; A.px=pl.x; const h=Math.min(dt,.033);
  A.bv+=(-(A.bx+vx*.00002)*260-A.bv*17)*h; A.bx=clamp(A.bx+A.bv*h,-.3,.3);
  A.cv+=((-A.bx*1.6-vx*.00011-A.cx)*70-A.cv*6.5)*h; A.cx=clamp(A.cx+A.cv*h,-.5,.5);
  A.cyv+=((Math.abs(vx)*.00005+Math.abs(A.bv)*.02-A.cy)*60-A.cyv*8)*h; A.cy=clamp(A.cy+A.cyv*h,0,.3); }
// affine-map one source triangle of an image onto a destination triangle
function triMap(g,im,x0,y0,x1,y1,x2,y2,u0,v0,u1,v1,u2,v2){ const den=x0*(y1-y2)+x1*(y2-y0)+x2*(y0-y1); if(!den) return;
  const a=(u0*(y1-y2)+u1*(y2-y0)+u2*(y0-y1))/den, b=(v0*(y1-y2)+v1*(y2-y0)+v2*(y0-y1))/den, c=(u0*(x2-x1)+u1*(x0-x2)+u2*(x1-x0))/den, d=(v0*(x2-x1)+v1*(x0-x2)+v2*(x1-x0))/den;
  const mx=(u0+u1+u2)/3, my=(v0+v1+v2)/3, k=1.04, q=(u,m)=>m+(u-m)*k;
  g.save(); g.beginPath(); g.moveTo(q(u0,mx),q(v0,my)); g.lineTo(q(u1,mx),q(v1,my)); g.lineTo(q(u2,mx),q(v2,my)); g.closePath(); g.clip(); g.setTransform(a,b,c,d,u0-a*x0-c*y0,v0-b*x0-d*y0); g.drawImage(im,0,0); g.restore(); }
const plC=document.createElement('canvas'), plX=plC.getContext('2d'), PL_PAD=.2, PL_GX=6, PL_GY=10; let plCkey='';
// deform the current frame: feet pinned, trunk sheared by the weight-shift spring, chest breathing, trailing cloth/hair lagging and fluttering
function plMesh(s){ const key=s.im.src+RT; if(key===plCkey) return; plCkey=key; const w=s.w, h=s.h, A=anim, ox=w*PL_PAD, oy=h*PL_PAD, bk=s.bk??.42;
  plC.width=Math.round(w*(1+PL_PAD*2)); plC.height=Math.round(h*(1+PL_PAD)); const P=[], fl=1+pl.aura*1.6;
  for(let j=0;j<=PL_GY;j++) for(let i=0;i<=PL_GX;i++){ const u=i/PL_GX, v=j/PL_GY, wy=Math.pow(1-v,1.25), back=clamp((bk-u)/bk,0,1), cl=back*(.3+.7*wy), ch=clamp(1-Math.abs(v-.32)/.22,0,1);
    const dx=A.bx*wy*w*.45+A.cx*cl*w*.5+Math.sin(RT*5.2+v*6.5+u*2.5)*cl*w*.014*fl+(u-.5)*ch*w*.028*Math.sin(RT*2.4);
    const dy=-ch*h*.013*Math.sin(RT*2.4)-A.cy*cl*h*.35+Math.cos(RT*4.3+u*5+v*3)*cl*h*.008*fl+Math.abs(A.bx)*wy*h*.06;
    P.push(ox+u*w+dx,oy+v*h+dy); }
  const cw=w/PL_GX, chh=h/PL_GY, at=(i,j)=>(j*(PL_GX+1)+i)*2;
  for(let j=0;j<PL_GY;j++) for(let i=0;i<PL_GX;i++){ const p0=at(i,j), p1=at(i+1,j), p2=at(i,j+1), p3=at(i+1,j+1), x=i*cw, y=j*chh;
    triMap(plX,s.im,x,y,x+cw,y,x,y+chh,P[p0],P[p0+1],P[p1],P[p1+1],P[p2],P[p2+1]); triMap(plX,s.im,x+cw,y,x+cw,y+chh,x,y+chh,P[p1],P[p1+1],P[p3],P[p3+1],P[p2],P[p2+1]); } }
function plSprBox(s){ 
  const J=pl.j, h=s.wh||330, q=anim.seq, so=q&&q.steps[q.i][2], ox=so&&so.ox!=null?so.ox:s.ox||0; return {h,w:h*s.w/s.h,cx:J.hip[0]+ox*pl.f,base:Math.max(J.rf[1],J.lf[1])+(s.oy??6)}; }
function drawPlSpr(g,mul=1){ const s=plFrame(), b=plSprBox(s);
  if(s.rigid){
    g.save(); g.translate(b.cx,b.base); g.scale(pl.f,1); g.globalAlpha=mul;
    g.drawImage(s.im,-b.w*s.ax,-b.h*s.ay,b.w,b.h);
    g.restore(); return;
  }
  plMesh(s);
  g.save(); g.translate(b.cx,b.base); g.scale(pl.f,1); g.globalAlpha=mul; g.drawImage(plC,-b.w*(s.ax??.5)-b.w*PL_PAD,-b.h*(1+PL_PAD),b.w*(1+PL_PAD*2),b.h*(1+PL_PAD)); g.restore(); g.globalAlpha=1; }
// an idle-loop frame with its own anchors uses them; otherwise the class's a/b sprite, or the sequence frame
function plSprAnchors(){ if(!plSprites()) return; const f0=plFrame(), s=(anim.seq||(anim.fr==='a'&&f0.anch)?null:spr(pl.cls+(anim.fr==='b'||anim.fr==='d'?'_b':'_a')))||f0, A=s.anch; if(!A){ delete pl.j.st; return; } const b=plSprBox(s), J=pl.j;

  for(const k in A) J[k]=[b.cx+(A[k][0]-(s.ax??.5))*b.w*pl.f,b.base-(1-A[k][1])*b.h]; }
// painted blade of a frame drawn standing at x (hip) / base (ground) facing f - for afterimages placed away from the player
function frameBlade(fr,x,base,f){ const s=spr(pl.cls+'_'+fr), A=s&&s.anch; if(!A||!A.st) return null; const h=s.wh||330, w=h*s.w/s.h, ax=s.ax??.5, P=k=>[x+(A[k][0]-ax)*w*f,base-(1-A[k][1])*h]; return {b:P('sb'),t:P('st')}; }
// painted blade of a frame in world space ({b: guard, t: tip}), placed where that frame would stand now
function bladeW(n){ const s=spr(pl.cls+'_'+n), A=s&&s.anch; if(!A||!A.st) return null; const b=plSprBox(s), P=k=>[b.cx+(A[k][0]-(s.ax??.5))*b.w*pl.f,b.base-(1-A[k][1])*b.h]; return {b:P('sb'),t:P('st')}; }
// the swing those frames paint: pivot = mean guard, radius = mean blade length, angles = first and last tip, unwrapped along the swing
// (dir +1 = clockwise on screen when facing right, -1 = counter-clockwise, 0 = the shorter way - a big overhead cut needs its direction given)
function bladeArc(names,dir=0){ const L=names.map(bladeW).filter(Boolean); if(L.length<2) return null;
  const x=L.reduce((v,l)=>v+l.b[0],0)/L.length, y=L.reduce((v,l)=>v+l.b[1],0)/L.length; let prev=null;
  const an=L.map(l=>{ let a=Math.atan2(l.t[1]-y,l.t[0]-x); if(prev!=null){ const d=dir*pl.f; if(d>0){ while(a<prev-.6) a+=TAU; while(a-prev>=TAU-.6) a-=TAU; } else if(d<0){ while(a>prev+.6) a-=TAU; while(prev-a>=TAU-.6) a+=TAU; } else { while(a-prev>Math.PI) a-=TAU; while(a-prev<-Math.PI) a+=TAU; } } return prev=a; });
  return {x,y,a0:an[0],a1:an[an.length-1],r:L.reduce((v,l)=>v+Math.hypot(l.t[0]-x,l.t[1]-y),0)/L.length,tip:L[L.length-1].t}; }
// slash arcs laid on a painted swing, a little wider than the blade and running a little past both ends of it
function swingArcs(names,c,o={}){ const B=bladeArc(names,o.dir||0); if(!B) return null; const d=Math.sign(B.a1-B.a0)||1, ex=o.ext??.3, k=o.k??1.35;
  const A={x:B.x,y:B.y,a0:B.a0-d*ex*.5,a1:B.a1+d*ex,sy:1,rot:0};
  if(vfxSwing({...B,a0:B.a0-d*ex*.5,a1:B.a1+d*ex},{k:k*.95,hue:o.hue})) return B;
  add({k:'arc',...A,r:B.r*k,th:o.th??70,c,life:o.life??.34,sw:o.sw??.012,zb:o.zb}); add({k:'arc',...A,r:B.r*k*.82,th:(o.th??70)*.43,c:'#ffffff',life:(o.life??.34)*.65,sw:(o.sw??.012)*.9,zb:o.zb});   // sw small: the arc is the path the blade has already travelled, so it appears at once
  return B; }
function drawPlayerBody(g){
  if(plSprites()){ drawPlSpr(g); return; }
  const J=pl.j, f=pl.f, C=pl.cls, scarfC=SCARF[C], robed=C==='mage'||C==='shaman'||C==='pyro', main=g===ctx;
  ribbon(g,pl.coat,robed?34:22,C==='pyro'?'#0d0707':'#06060a');
  if(robed){ const by=Math.max(J.rk[1],J.lk[1])+18, mx=(J.rk[0]+J.lk[0])/2, wd=C==='pyro'?40:48;
    g.fillStyle=C==='pyro'?'#0d0808':'#07060c'; const P_=[[J.hip[0]-16*BK,J.hip[1]-38*BK],[J.hip[0]+16*BK,J.hip[1]-38*BK],[J.hip[0]+22*BK,J.hip[1]],[mx+wd*BK*.9,by-10]];
    for(let k=0;k<=6;k++){ const u=k/6; P_.push([lerp(mx+wd*BK,mx-wd*BK,u)-f*Math.sin(RT*2.2+k)*6,by+Math.sin(RT*3+k*1.7)*5+(k%2?6:0)]); }
    P_.push([mx-wd*BK*.95,by-10],[J.hip[0]-22*BK,J.hip[1]]); smoothPoly(g,P_);
    if(main){ g.strokeStyle='rgba(120,130,170,.12)'; g.lineWidth=2; for(const u of [-.45,-.1,.3]){ g.beginPath(); g.moveTo(J.hip[0]+u*20*BK,J.hip[1]-10); g.quadraticCurveTo(mx+u*wd*BK*.6,(J.hip[1]+by)/2,mx+u*wd*BK*1.1,by); g.stroke(); } } }
  if(C==='sword'){ g.strokeStyle='#0a0a10'; g.lineWidth=8; g.lineCap='round'; g.beginPath(); g.moveTo(J.cb[0],J.cb[1]); g.lineTo(J.ce[0],J.ce[1]); g.stroke(); }
  let cN='#06060b'; if(main&&gl){ cN=g.createLinearGradient(0,J.hd[1]-40,0,GROUND); cN.addColorStop(0,'#151720'); cN.addColorStop(.45,'#08090e'); cN.addColorStop(1,'#030304'); }
  bodyShape(g,J,f,gl?'#0c0d14':'#11121b',cN); g.fillStyle='#05050a';
  if(main){ const bt=[lerp(J.hip[0],J.nk[0],.14),lerp(J.hip[1],J.nk[1],.14)], ang=Math.atan2(J.nk[1]-J.hip[1],J.nk[0]-J.hip[0])+Math.PI/2;
    g.strokeStyle=SCARF[C]; g.globalAlpha=.55; g.lineWidth=7*BK; g.beginPath(); g.moveTo(bt[0]-Math.cos(ang)*13*BK,bt[1]-Math.sin(ang)*13*BK); g.lineTo(bt[0]+Math.cos(ang)*13*BK,bt[1]+Math.sin(ang)*13*BK); g.stroke(); g.globalAlpha=1; }
  if(C==='mage') hatPath(g,J,f,0); else if(C==='shaman') gatPath(g,J,0); else if(C==='pyro') hoodPath(g,J,f,0); else hairPath(g,J,f,C==='fist'?9:0);
  if(C==='sword'||C==='fist'){ g.strokeStyle=C==='fist'?'#ff7a1d':'#d0102a'; g.lineWidth=5; g.beginPath(); g.arc(J.hd[0],J.hd[1],13*PS,-Math.PI*.95+J.ha,-Math.PI*.05+J.ha); g.stroke(); }
  ribbon(g,pl.scarf,C==='fist'?8:C==='pyro'?14:11,scarfC);
  if(C==='sword'){
    g.strokeStyle='#d8c07a'; g.lineWidth=3; g.beginPath(); g.moveTo(J.cb[0],J.cb[1]); g.lineTo(lerp(J.cb[0],J.ce[0],.08),lerp(J.cb[1],J.ce[1],.08)); g.stroke();
    if(!pl.pose.swOn){ const dx=J.cb[0]-J.ce[0], dy=J.cb[1]-J.ce[1], l=Math.hypot(dx,dy); g.strokeStyle='#14141c'; g.lineWidth=6;
      g.beginPath(); g.moveTo(J.cb[0],J.cb[1]); g.lineTo(J.cb[0]+dx/l*26,J.cb[1]+dy/l*26); g.stroke(); }
    if(J.st){ g.strokeStyle='#0d0d14'; g.lineWidth=5; g.beginPath(); g.moveTo(J.sb[0],J.sb[1]); g.lineTo(J.st[0],J.st[1]); g.stroke(); }
  }
  if(C==='mage'&&J.st){ g.strokeStyle='#1a1024'; g.lineWidth=6; g.lineCap='round'; g.beginPath(); g.moveTo(J.sbt[0],J.sbt[1]); g.lineTo(J.st[0],J.st[1]); g.stroke(); }
  if(C==='fist'){ g.fillStyle='#d8c07a'; for(const h of [J.rh,J.lh]){ g.beginPath(); g.arc(h[0],h[1],8,0,TAU); g.fill(); } }
  if(C==='shaman'){ g.strokeStyle='#05050a'; g.lineCap='round'; g.lineWidth=20*BK; for(const [a,b] of [[J.re,J.rh],[J.le,J.lh]]){ g.beginPath(); g.moveTo(a[0],a[1]); g.lineTo(b[0],b[1]); g.stroke(); }
    for(let i=0;i<3;i++){ const an=RT*1.5+i*TAU/3, tx=J.nk[0]-f*30+Math.cos(an)*70, ty=J.nk[1]-10+Math.sin(an)*26; talisShape(g,tx,ty,Math.sin(RT*2+i)*.4,.8); if(main) glow(fx,tx,ty,24,'#3dffb0',.45); } }
}
let _shSpr=null; function shadowSpr(){ if(_shSpr) return _shSpr; const cv=document.createElement('canvas'); cv.width=cv.height=64; const g=cv.getContext('2d'), gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(0,0,0,.9)'); gr.addColorStop(.5,'rgba(0,0,0,.45)'); gr.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); return _shSpr=cv; }
const rimC=document.createElement('canvas'), rimX=rimC.getContext('2d'); const keyL={dx:-.4,dy:-.9,c:'#aab8ff',a:.45}, moonL={dx:0,dy:-1,c:'#b9c6ff',a:.42};
function pickKey(){ const J=pl.j; if(!J) return; const cx=J.nk[0], cy=J.nk[1]+30; let best=null, bs=.2;
  for(const L of LIGHTS){ const s=L[3]/(1+((L[0]-cx)**2+(L[1]-cy)**2)/(L[2]*L[2])); if(s>bs){ bs=s; best=L; } }
  let dx,dy; if(best){ dx=best[0]-cx; dy=best[1]-cy; keyL.c=best[4]; } else { dx=VW*.48+(cam.x-VW/2)*.95-cx; dy=175-cy; keyL.c='#aab8ff'; }
  const l=Math.hypot(dx,dy)||1; keyL.dx=dx/l; keyL.dy=dy/l; keyL.a=clamp(best?bs*1.1:.5,.5,1);
  { const mx=VW*.48+(cam.x-VW/2)*.95-cx, my=175-cy, ml=Math.hypot(mx,my)||1; moonL.dx=mx/ml; moonL.dy=my/ml; moonL.a=.2*(1-ov.dim*.6); } }
function rimPass(L){ const J=pl.j, [ax,ay]=w2s(J.hip[0]-260,J.hd[1]-220), [bx,by]=w2s(J.hip[0]+260,GROUND+30);
  const x0=clamp(Math.floor(Math.min(ax,bx))-40,0,W), y0=clamp(Math.floor(Math.min(ay,by))-40,0,H), x1=clamp(Math.ceil(Math.max(ax,bx))+40,0,W), y1=clamp(Math.ceil(Math.max(ay,by))+40,0,H), w=x1-x0, h=y1-y0;
  if(w<2||h<2) return; const g=rimX;
  g.setTransform(1,0,0,1,0,0); g.globalCompositeOperation='source-over'; g.globalAlpha=1; g.clearRect(x0,y0,w,h);
  applyCam(g); drawPlayerBody(g); g.globalCompositeOperation='destination-out'; g.translate(-L.dx*(L===moonL?2.2:3.8),-L.dy*(L===moonL?2.2:3.8)); drawPlayerBody(g);
  g.setTransform(1,0,0,1,0,0); g.globalCompositeOperation='source-in'; g.fillStyle=L.c; g.fillRect(x0,y0,w,h);
  fx.save(); fx.setTransform(1,0,0,1,0,0); fx.globalAlpha=Math.min(1,L.a*1.1); fx.drawImage(rimC,x0,y0,w,h,x0,y0,w,h); fx.restore();
  if(L===keyL&&L.c!=='#aab8ff'){ g.setTransform(1,0,0,1,0,0); g.globalCompositeOperation='source-over'; g.clearRect(x0,y0,w,h); applyCam(g); drawPlayerBody(g);
    const cx=J.nk[0]+L.dx*150, cy=J.nk[1]+40+L.dy*150, gr=g.createRadialGradient(cx,cy,10,cx,cy,280); gr.addColorStop(0,hexA(L.c,.24)); gr.addColorStop(.6,hexA(L.c,.08)); gr.addColorStop(1,hexA(L.c,0));
    g.globalCompositeOperation='source-in'; g.fillStyle=gr; g.fillRect(cx-400,cy-400,800,800);
    fx.save(); fx.setTransform(1,0,0,1,0,0); fx.globalAlpha=Math.min(.6,L.a*.6); fx.drawImage(rimC,x0,y0,w,h,x0,y0,w,h); fx.restore(); } }
function drawPlayer(){
  if(!pl.visible) return; const J=pl.j, f=pl.f, C=pl.cls, scarfC=SCARF[C];
  ctx.globalAlpha=.7; ctx.drawImage(shadowSpr(),J.hip[0]-85,pl.y-12,170,26); ctx.globalAlpha=1;
  drawPlayerBody(ctx); const SP=plSprites(); if(SP){ fx.globalCompositeOperation='destination-out'; drawPlSpr(fx); fx.globalCompositeOperation='lighter'; }
  if(gl){ rimPass(moonL); if(keyL.c!=='#aab8ff') rimPass(keyL); }
  // ---- FX layer: rim + aura + weapon + eyes
  if(!gl) boneStroke(fx,J,4+pl.aura*8,hexA(pl.auraC,.05+pl.aura*.2));
  if(!gl){ fx.fillStyle=hexA(pl.auraC,.05+pl.aura*.18); if(C==='mage') hatPath(fx,J,f,3); else if(C==='shaman') gatPath(fx,J,3); else if(C==='pyro') hoodPath(fx,J,f,3); else hairPath(fx,J,f,(C==='fist'?9:0)+3); }
  if(!SP){ ribbon(fx,pl.scarf,5,hexA(scarfC,.4));
  const ex=J.hd[0]+Math.sin(J.ha+1.2)*8*f, ey=J.hd[1]-Math.cos(J.ha+1.2)*8+2;
  fx.strokeStyle=pl.eyeC; fx.lineWidth=3; fx.beginPath(); fx.moveTo(ex-5*f,ey-1); fx.lineTo(ex+6*f,ey-3); fx.stroke();
  glow(fx,ex,ey,gl?7+pl.aura*5:18+pl.aura*14,pl.eyeC,.8); }
  if(C==='sword'&&J.st){
    if(!SP) for(let i=1;i<pl.trail.length;i++){ const a=pl.trail[i-1], b=pl.trail[i]; if(!a||!b) continue;   // painted frames jump between poses, so a trail would fill flat quads - their swing is shown by the painted crescents instead
      const mv=Math.hypot(a.t[0]-b.t[0],a.t[1]-b.t[1]); if(mv<6||mv>200) continue;   // >200 between samples: a frame jump or teleport, not a swing - it would fill a flat block
      const SPt=!!SP, k0=SPt?.6:.25; fx.globalAlpha=(1-i/pl.trail.length)*(SPt?.38:.7); fx.fillStyle=i<3?'#ffffff':pl.auraC;   // painted frames: a faint sweep of the outer blade only, so it reads as motion, not a block
      fx.beginPath(); fx.moveTo(lerp(a.b[0],a.t[0],k0),lerp(a.b[1],a.t[1],k0)); fx.lineTo(a.t[0],a.t[1]); fx.lineTo(b.t[0],b.t[1]); fx.lineTo(lerp(b.b[0],b.t[0],k0),lerp(b.b[1],b.t[1],k0)); fx.fill(); }
    fx.globalAlpha=1;
    fx.lineCap='round'; fx.strokeStyle=hexA(pl.auraC,SP?.25:.45); fx.lineWidth=10; fx.beginPath(); fx.moveTo(J.sb[0],J.sb[1]); fx.lineTo(J.st[0],J.st[1]); fx.stroke();
    fx.strokeStyle=SP?'rgba(255,255,255,.35)':'#ffffff'; fx.lineWidth=2.2; fx.beginPath(); fx.moveTo(lerp(J.sb[0],J.st[0],.15),lerp(J.sb[1],J.st[1],.15)); fx.lineTo(J.st[0],J.st[1]); fx.stroke();
    glow(fx,J.st[0],J.st[1],26,pl.auraC,.6);
  }
  if(C==='mage'&&J.st){ const r=10+pl.aura*8+Math.sin(RT*6)*2; glow(fx,J.st[0],J.st[1],r*5,pl.auraC,.8); glow(fx,J.st[0],J.st[1],r*1.6,'#ffffff',1);
    fx.strokeStyle=hexA(pl.auraC,.7); fx.lineWidth=2.5; fx.beginPath(); fx.arc(J.st[0],J.st[1],r*2,RT*3,RT*3+Math.PI*1.3); fx.stroke(); }
  if(C==='fist') for(const h of [J.rh,J.lh]) glow(fx,h[0],h[1],18+pl.aura*30,pl.auraC,.55+pl.aura*.3);
  if(orb){ const [hx,hy]=handPos(), lv=orb.lv, R=26+lv*70+Math.sin(RT*40)*4;
    const ok=gl?.5:1; glow(fx,hx,hy,R*4.5,'#3b6bff',.8*ok); glow(fx,hx,hy,R*2.4,'#55ddff',ok); glow(fx,hx,hy,R*1.1,'#ffffff',ok);
    fx.strokeStyle='#dffaff'; fx.lineWidth=1.6; fx.globalAlpha=.9;
    for(let i=0;i<(gl?1+lv*2:3+lv*6);i++){ let a=rand(0,TAU), x=hx+Math.cos(a)*R*.6, y=hy+Math.sin(a)*R*.6; fx.beginPath(); fx.moveTo(x,y);
      for(let k=0;k<5;k++){ a+=rand(-.8,.8); x+=Math.cos(a)*R*.35; y+=Math.sin(a)*R*.35; fx.lineTo(x,y);} fx.stroke(); }
    fx.globalAlpha=1;
    fx.strokeStyle=hexA('#9ff7ff',gl?.25:.6); fx.lineWidth=2; for(let i=0;i<2;i++){ fx.beginPath(); fx.ellipse(hx,hy,R*(1.6+i*.5+Math.sin(RT*6+i)*.1),R*.45,RT*(i?-2:3),0,TAU); fx.stroke(); }
  }
}
function hatPath(g,J,f,extra){
  const r=13*PS, hx=J.hd[0], hy=J.hd[1];
  g.beginPath(); g.ellipse(hx-2*f,hy-r*.55,r*1.9+extra,r*.42+extra*.3,-.12*f,0,TAU); g.fill();
  g.beginPath(); g.moveTo(hx-r*1.05-extra,hy-r*.6); g.lineTo(hx+r*1.0+extra,hy-r*.65);
  g.quadraticCurveTo(hx-r*.2*f,hy-r*2.2,hx-f*r*2.6,hy-r*3.4-extra+Math.sin(RT*3)*3); g.quadraticCurveTo(hx-r*.6*f,hy-r*2.1,hx-r*1.05-extra,hy-r*.6); g.fill();
}
function corePath(g,s=1){ g.beginPath(); CORE.forEach((p,i)=>i?g.lineTo(p[0]*s,p[1]*s):g.moveTo(p[0]*s,p[1]*s)); g.closePath(); }
function drawCoreBody(g){
  const cs=spr('crystal'); if(cs){ const h=410, w=h*cs.w/cs.h; g.drawImage(cs.im,-w/2,-h/2-8,w,h); return; }
  const gr=g.createLinearGradient(-90,-170,90,170); gr.addColorStop(0,'#2b0f45'); gr.addColorStop(.45,'#5d1a74'); gr.addColorStop(.55,'#2a0b3a'); gr.addColorStop(1,'#0e0415');
  corePath(g); g.fillStyle=gr; g.fill();
  const FS=[.13,.24,.05,-.2,-.32,-.08];
  for(let i=0;i<CORE.length;i++){ const a=CORE[i], b=CORE[(i+1)%CORE.length], k=FS[i]; g.fillStyle=k>0?`rgba(235,200,255,${k})`:`rgba(0,0,0,${-k})`;
    g.beginPath(); g.moveTo(0,-10); g.lineTo(a[0],a[1]); g.lineTo(b[0],b[1]); g.closePath(); g.fill(); }
  const ig=g.createRadialGradient(0,-10,4,0,-10,130); ig.addColorStop(0,'rgba(255,80,150,.4)'); ig.addColorStop(1,'rgba(255,80,150,0)'); g.fillStyle=ig; corePath(g); g.fill();
  g.strokeStyle='rgba(210,150,255,.2)'; g.lineWidth=1.5; for(const p of CORE){ g.beginPath(); g.moveTo(0,-10); g.lineTo(p[0],p[1]); g.stroke(); }
  g.strokeStyle='rgba(215,170,255,.55)'; g.lineWidth=2; corePath(g); g.stroke();
  g.strokeStyle='rgba(255,255,255,.6)'; g.lineWidth=3; g.lineCap='round'; g.beginPath(); g.moveTo(-72,-62); g.lineTo(-10,-142); g.stroke();
  g.strokeStyle='rgba(255,255,255,.25)'; g.lineWidth=2; g.beginPath(); g.moveTo(80,-48); g.lineTo(66,70); g.stroke();
  if(E.flash>0){ g.globalAlpha=E.flash*(gl?.25:1); corePath(g); g.fillStyle='#ffffff'; g.fill(); g.globalAlpha=1; }
}
function drawCoreFx(g){
  const cs=spr('crystal'); if(cs){ const h=410, w=h*cs.w/cs.h, L=lightAt(E.x,E.y);
    g.globalCompositeOperation='destination-out'; g.drawImage(cs.im,-w/2,-h/2-8,w,h); g.globalCompositeOperation='lighter';
    g.globalAlpha=.16+E.flash*.6; g.drawImage(cs.im,-w/2,-h/2-8,w,h); g.globalAlpha=1;
    if(L){ const cw=litC.width=160, ch=litC.height=Math.round(160*cs.h/cs.w); litX.drawImage(cs.im,0,0,cw,ch); litX.globalCompositeOperation='source-in'; const l=Math.hypot(L.dx,L.dy)||1, gx=cw/2+L.dx/l*cw*.8, gy=ch/2+L.dy/l*ch*.6, gr=litX.createRadialGradient(gx,gy,0,gx,gy,ch); gr.addColorStop(0,hexA(L.c,.95)); gr.addColorStop(1,hexA(L.c,0)); litX.fillStyle=gr; litX.fillRect(0,0,cw,ch); litX.globalCompositeOperation='source-over'; g.globalAlpha=Math.min(.7,L.a*.6); g.drawImage(litC,-w/2,-h/2-8,w,h); g.globalAlpha=1; }
    glow(g,0,-8,60+Math.sin(T*5)*8,'#ff2a8a',.55); g.save(); corePath(g); g.clip(); g.lineCap='round';
    for(const c of E.cracks){ g.globalAlpha=c.t; g.strokeStyle='#ffc4ff'; g.lineWidth=3.5; g.beginPath(); c.pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.stroke(); g.strokeStyle='#ffffff'; g.lineWidth=1.2; g.stroke(); }
    g.globalAlpha=1; g.restore(); return; }
  glow(g,0,-12,70+Math.sin(T*5)*8,'#ff2a4a',.9);
  g.fillStyle='#fff2f4'; g.beginPath(); g.ellipse(0,-12,26,5+Math.abs(Math.sin(T*.7))*4,0,0,TAU); g.fill();
  g.save(); corePath(g); g.clip();
  g.lineCap='round';
  for(const c of E.cracks){ g.globalAlpha=c.t; g.strokeStyle='#ffc4ff'; g.lineWidth=3.5; g.beginPath(); c.pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.stroke();
    g.strokeStyle='#ffffff'; g.lineWidth=1.2; g.stroke(); }
  g.globalAlpha=1; g.restore();
  g.strokeStyle=hexA('#d08cff',.35+E.flash*.5); g.lineWidth=6; corePath(g,1.02); g.stroke();
}
function shardPath(g,x,y,s,rot){ g.save(); g.translate(x,y); g.rotate(rot); g.beginPath(); g.moveTo(0,-s); g.lineTo(s*.45,0); g.lineTo(0,s); g.lineTo(-s*.45,0); g.closePath(); g.restore(); }
function drawEnemy(){
  if(E.dead) return;
  const ex=E.x+E.kx, ey=E.y+E.ky, sc_=easeBack(E.form);
  // shadow
  ctx.fillStyle='rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(ex,GROUND+4,150*sc_,18,0,0,TAU); ctx.fill();
  glow(fx,ex,GROUND,220,'#7a2cff',.25);
  // rune ring (fx)
  fx.save(); fx.translate(ex,ey); fx.scale(sc_,sc_);
  fx.strokeStyle=hexA('#b06bff',.4); fx.lineWidth=2;
  for(const [r,sp] of [[215,1],[240,-.6]]){ fx.save(); fx.rotate(T*.3*sp); fx.beginPath(); fx.arc(0,0,r,0,TAU); fx.stroke();
    for(let i=0;i<36;i++){ const a=i/36*TAU; fx.beginPath(); fx.moveTo(Math.cos(a)*r,Math.sin(a)*r); fx.lineTo(Math.cos(a)*(r+(i%3?6:16)),Math.sin(a)*(r+(i%3?6:16))); fx.stroke(); } fx.restore(); }
  fx.restore();
  // shards
  const shards=[]; for(let i=0;i<6;i++){ const a=E.rot+i*TAU/6; shards.push({x:ex+Math.cos(a)*195*sc_,y:ey+Math.sin(a)*65*sc_-10,z:Math.sin(a),a}); }
  const drawShard=s=>{ const cs=spr('crystal'); if(cs){ const sh=78*sc_*(.8+.2*s.z), sw_=sh*cs.w/cs.h; ctx.save(); ctx.translate(s.x,s.y); ctx.rotate(s.a*.5); ctx.globalAlpha=s.z<0?.7:1; ctx.drawImage(cs.im,-sw_/2,-sh/2,sw_,sh); ctx.restore(); ctx.globalAlpha=1; glow(fx,s.x,s.y,34*sc_,'#b06bff',.3+.25*s.z); return; }
    shardPath(ctx,s.x,s.y,30*sc_*(.8+.2*s.z),s.a*.5); ctx.fillStyle=s.z<0?'#1c0a2a':'#3d1458'; ctx.fill(); ctx.strokeStyle='#b77bff'; ctx.lineWidth=2; ctx.stroke();
    glow(fx,s.x,s.y,34*sc_,'#b06bff',.4+.3*s.z); };
  shards.filter(s=>s.z<0).forEach(drawShard);
  const sp=E.split;
  if(sp){
    const off=Math.min(1,sp.t*2.5)*70+sp.t*90, nx=-Math.sin(sp.ang), ny=Math.cos(sp.ang), ca=Math.cos(sp.ang), sa=Math.sin(sp.ang);
    for(const side of [-1,1]){
      for(const g of [ctx,fx]){ g.save(); g.translate(ex+nx*off*side+ca*off*.35*side,ey+ny*off*side); g.rotate(sp.t*.25*side); g.scale(sc_,sc_);
        g.beginPath(); g.moveTo(-ca*600,-sa*600); g.lineTo(ca*600,sa*600); g.lineTo(ca*600+nx*600*side,sa*600+ny*600*side); g.lineTo(-ca*600+nx*600*side,-sa*600+ny*600*side); g.closePath(); g.clip();
        if(g===ctx) drawCoreBody(g); else drawCoreFx(g); g.restore(); }
    }
    fx.save(); fx.translate(ex,ey); const sa2=Math.max(0,1-sp.t*1.4);
    fx.globalAlpha=sa2; fx.strokeStyle='#ffffff'; fx.lineWidth=6+sa2*14; fx.beginPath(); fx.moveTo(-ca*900,-sa*900); fx.lineTo(ca*900,sa*900); fx.stroke();
    fx.strokeStyle='#ff4a6a'; fx.lineWidth=30*sa2; fx.stroke(); fx.globalAlpha=1; fx.restore();
  } else {
    ctx.save(); ctx.translate(ex,ey); ctx.scale(sc_,sc_); drawCoreBody(ctx); ctx.restore();
    fx.save(); fx.translate(ex,ey); fx.scale(sc_,sc_); drawCoreFx(fx); fx.restore();
  }
  shards.filter(s=>s.z>=0).forEach(drawShard);
}
function hashJS(x,y,s){ const t=Math.sin(x*127.1+y*311.7+s*74.7)*43758.5453; return t-Math.floor(t); }
function vnJS(x,y,s,P){ const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi, u=xf*xf*(3-2*xf), w=yf*yf*(3-2*yf), m=a=>P?((a%P)+P)%P:a;
  return lerp(lerp(hashJS(m(xi),m(yi),s),hashJS(m(xi+1),m(yi),s),u),lerp(hashJS(m(xi),m(yi+1),s),hashJS(m(xi+1),m(yi+1),s),u),w); }
function fbmJS(x,y,s,P){ let a=.5,t=0; for(let i=0;i<5;i++){ t+=a*vnJS(x,y,s+i,P); x*=2; y*=2; if(P) P*=2; a*=.5; } return t; }
let _puffs=null; const puffCache={};
function makePuffs(){ const outA=[]; for(let v=0;v<4;v++){ const N=128, cv=document.createElement('canvas'); cv.width=cv.height=N; const g=cv.getContext('2d'), id=g.createImageData(N,N), d=id.data;
    for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const dx=(x-N/2)/(N/2), dy=(y-N/2)/(N/2), r=Math.hypot(dx,dy), n=fbmJS(x/16+v*7.3,y/16,v*3.1);
      let al=clamp((1-r)*1.7+(n-.5)*1.6-.2,0,1); al=al*al*(3-2*al); const sh=clamp(.6-dy*.32+(n-.5)*.55,0,1), i=(y*N+x)*4;
      d[i]=d[i+1]=d[i+2]=Math.round(sh*255); d[i+3]=Math.round(al*255); }
    g.putImageData(id,0,0); outA.push(cv); } return outA; }
function puffT(v,c){ const key=c+'|'+v; if(puffCache[key]) return puffCache[key]; if(!_puffs) _puffs=makePuffs();
  const src=_puffs[v], cv=document.createElement('canvas'); cv.width=cv.height=src.width; const g=cv.getContext('2d');
  g.drawImage(src,0,0); g.globalCompositeOperation='multiply'; g.fillStyle='rgb('+c.split(',').map(n=>Math.min(255,Math.round(+n*1.5))).join(',')+')'; g.fillRect(0,0,cv.width,cv.height);
  g.globalCompositeOperation='destination-in'; g.drawImage(src,0,0); return puffCache[key]=cv; }
let _rockPat=null; function rockPat(){ if(_rockPat) return _rockPat; const N=160, cv=document.createElement('canvas'); cv.width=cv.height=N; const g=cv.getContext('2d'), id=g.createImageData(N,N);
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const n=fbmJS(x/N*6,y/N*6,5.1,6)*.7+fbmJS(x/N*24,y/N*24,9.3,24)*.3, cr=Math.abs(fbmJS(x/N*4,y/N*4,2.2,4)-.5)<.02?.5:1, v=(22+n*125)*cr, i=(y*N+x)*4;
    id.data[i]=v*1.05; id.data[i+1]=v*.96; id.data[i+2]=v*.84; id.data[i+3]=255; }
  g.putImageData(id,0,0); return _rockPat=ctx.createPattern(cv,'repeat'); }
function drawParts(pass){
  for(const p of parts){
    const a=Math.max(0,p.life/p.max);
    if(pass===0){ if(p.k==='decal'){ const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r); g.addColorStop(0,`rgba(0,0,0,${.75*Math.min(1,a*3)})`); g.addColorStop(1,'rgba(0,0,0,0)');
        ctx.fillStyle=g; ctx.save(); ctx.translate(p.x,p.y); ctx.scale(1,.18); ctx.translate(-p.x,-p.y); ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,TAU); ctx.fill(); ctx.restore();
        const ea=Math.pow(a,6); if(ea>.01){ fx.save(); fx.translate(p.x,p.y); fx.scale(1,.18); glow(fx,0,0,p.r*.9,'#ff6a1a',ea*.9); fx.restore(); } } continue; }
    if(p.k==='fiss'&&(pass===0||pass===2)){ const rv=Math.min(1,p.age/.3), fa=Math.min(1,a*1.5), g=pass===0?ctx:fx;
      for(const pts of p.sides){ const n=Math.max(2,Math.ceil(pts.length*rv));
        g.lineJoin='round'; g.lineCap='round';
        const lay=pass===0?[['#000000',7]]:[[p.c,5],['#ffffff',1.6]];
        for(const [col,w] of lay){ g.globalAlpha=fa; g.strokeStyle=col; g.lineWidth=w*(pass===0?1:(.4+.6*a)); g.beginPath(); for(let i=0;i<n;i++) i?g.lineTo(pts[i][0],pts[i][1]):g.moveTo(pts[i][0],pts[i][1]); g.stroke(); }
        if(pass===2){ for(let i=1;i<n;i+=3){ const q=pts[i], hgt=(160+((i*37)%90))*a*(1-i/pts.length*.6); fx.globalAlpha=.55*fa; fx.drawImage(sprite(p.c),q[0]-16,q[1]-hgt,32,hgt*1.1); } }
        g.globalAlpha=1; }
      continue; }
    if(pass===1){
      if(p.k==='smoke'){ ctx.globalAlpha=p.a*Math.min(1,a*1.6)*Math.min(1,p.age*6); ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot||0); ctx.drawImage(puffT(p.v||0,p.c),-p.r*1.3,-p.r*1.3,p.r*2.6,p.r*2.6); ctx.restore(); ctx.globalAlpha=1; }
      else if(p.k==='spike'){ const e=easeOut(Math.min(1,p.age/.12))*Math.min(1,p.life/.6), ty=GROUND-p.h*e, tx=p.x+p.lean*e;
        ctx.beginPath(); ctx.moveTo(p.x-p.w,GROUND+8); ctx.lineTo(tx-p.w*.12,ty+p.h*e*.12); ctx.lineTo(tx,ty); ctx.lineTo(p.x+p.w*.35,GROUND-p.h*e*.45); ctx.lineTo(p.x+p.w,GROUND+8); ctx.closePath();
        ctx.fillStyle=rockPat(); ctx.fill(); const sg=ctx.createLinearGradient(p.x-p.w,0,p.x+p.w,0); sg.addColorStop(0,'rgba(0,0,0,.25)'); sg.addColorStop(1,'rgba(0,0,0,.82)'); ctx.fillStyle=sg; ctx.fill();
        fx.globalAlpha=.55*Math.min(1,p.life/1.2); fx.strokeStyle=p.c; fx.lineWidth=2.5; fx.beginPath(); fx.moveTo(p.x-p.w,GROUND+8); fx.lineTo(tx-p.w*.12,ty+p.h*e*.12); fx.lineTo(tx,ty); fx.stroke(); fx.globalAlpha=1;
        if(p.age<.12) for(let i=0;i<2;i++) debris(p.x+rand(-p.w,p.w),GROUND-6,{vy:rand(-900,-300),s:rand(4,10)}); }
      else if(p.k==='talis'){ const V=VFX.shaman_talisman, f=V.f[Math.floor((p.age+(p.ph||0))/(V.ms/1000))%V.n];   // ChatGPT talisman loop, turned along its flight
        if(f&&f.ok){ if(p.ph==null) p.ph=rand(0,1); const an=p.vx!=null&&(p.vx||p.vy)?Math.atan2(p.vy,p.vx):p.rot, w=105, h=w*V.h/V.w; fx.save(); fx.translate(p.x,p.y); fx.rotate(an); fx.drawImage(f.im,-w*V.cx,-h*V.cy,w,h); fx.restore(); }
        else talisShape(ctx,p.x,p.y,p.rot); }
      else if(p.k==='boulder'&&rockSpr()){ const rs=rockSpr(), d=p.r*2.1; sprAt(rs,p.x,p.y,p.rot,d,d*rs.h/rs.w,{light:lightAt(p.x,p.y),lk:.5}); }
      else if(p.k==='boulder'){ ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot); ctx.beginPath(); p.pts.forEach((q,i)=>i?ctx.lineTo(q[0]*p.r,q[1]*p.r):ctx.moveTo(q[0]*p.r,q[1]*p.r)); ctx.closePath();
        ctx.fillStyle=rockPat(); ctx.fill(); { const c=Math.cos(-p.rot), sn=Math.sin(-p.rot), gx=(-.35*c+.4*sn)*p.r, gy=(-.35*sn-.4*c)*p.r, sg=ctx.createRadialGradient(gx,gy,p.r*.08,0,0,p.r*1.05);
          sg.addColorStop(0,'rgba(255,236,210,.18)'); sg.addColorStop(.55,'rgba(0,0,0,.25)'); sg.addColorStop(1,'rgba(0,0,0,.8)'); ctx.fillStyle=sg; ctx.fill(); }
        ctx.strokeStyle='rgba(150,135,110,.3)'; ctx.lineWidth=Math.max(1.5,p.r*.02); ctx.stroke(); ctx.restore(); }
      else if(p.k==='meteor'&&spr('meteor')){ const ms=spr('meteor'), d=p.r*2.15; sprAt(ms,p.x,p.y,Math.atan2(p.ty-p.sy,p.tx-p.sx)+Math.sin(p.rot)*.12,d,d*ms.h/ms.w,{cut:.6}); sprGlow(ms,p.x,p.y,Math.atan2(p.ty-p.sy,p.tx-p.sx)+Math.sin(p.rot)*.12,d,d*ms.h/ms.w,.22); }
      else if(p.k==='meteor'){ const r=p.r, ld=Math.atan2(p.ty-p.sy,p.tx-p.sx)-p.rot, poly=q=>{ ctx.beginPath(); q.forEach((v,i)=>i?ctx.lineTo(v[0]*r,v[1]*r):ctx.moveTo(v[0]*r,v[1]*r)); };
        ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot); ctx.lineCap=ctx.lineJoin='round'; ctx.save(); poly(p.pts); ctx.closePath(); ctx.clip();
        ctx.fillStyle=rockPat(); ctx.fillRect(-r,-r,2*r,2*r);
        ctx.fillStyle='rgba(0,0,0,.28)'; for(const f of p.facets){ poly(f); ctx.closePath(); ctx.fill(); }
        for(const [a,d,q] of p.craters){ const cx=Math.cos(a)*d*r, cy=Math.sin(a)*d*r, cr=q*r; ctx.fillStyle='rgba(8,4,2,.6)'; ctx.beginPath(); ctx.ellipse(cx,cy,cr,cr*.8,a,0,TAU); ctx.fill(); ctx.strokeStyle='rgba(200,170,140,.4)'; ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(cx,cy,cr,cr*.8,a,.3,2.6); ctx.stroke(); }
        { const hx=Math.cos(ld)*r, hy=Math.sin(ld)*r, hg=ctx.createLinearGradient(-hx,-hy,hx,hy); hg.addColorStop(0,'rgba(0,0,0,.72)'); hg.addColorStop(.5,'rgba(20,6,0,.3)'); hg.addColorStop(.8,'rgba(255,90,20,.3)'); hg.addColorStop(1,'rgba(255,190,90,.8)'); ctx.fillStyle=hg; ctx.fillRect(-r,-r,2*r,2*r); }
        for(const c of p.cracks2){ poly(c); ctx.strokeStyle='#4a1000'; ctx.lineWidth=r*.05; ctx.stroke(); ctx.strokeStyle='#ff8a1d'; ctx.lineWidth=r*.024; ctx.stroke(); ctx.strokeStyle='#ffe7a0'; ctx.lineWidth=r*.009; ctx.stroke(); }
        ctx.restore(); poly(p.pts); ctx.closePath(); ctx.strokeStyle='rgba(20,6,2,.9)'; ctx.lineWidth=r*.03; ctx.stroke(); ctx.restore(); }
      else if(p.k==='deb'){ ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot); ctx.globalAlpha=Math.min(1,a*4);
        ctx.beginPath(); p.pts.forEach((q,i)=>i?ctx.lineTo(q[0]*p.s,q[1]*p.s):ctx.moveTo(q[0]*p.s,q[1]*p.s)); ctx.closePath();
        ctx.fillStyle=p.crystal?'#4a1a6a':'#17131f'; ctx.fill(); ctx.strokeStyle=p.crystal?'#e0a8ff':'#3e3552'; ctx.lineWidth=1.5; ctx.stroke(); ctx.restore(); ctx.globalAlpha=1;
        if(p.crystal) glow(fx,p.x,p.y,p.s*2.2,'#b06bff',.5*a); }
      continue; }
    if(pass===2||pass===5){ if((pass===5)!==!!p.zb) continue;
      switch(p.k){
        case 'spark': fx.globalAlpha=Math.min(1,a*1.6); fx.strokeStyle=p.c; fx.lineWidth=p.w*(.4+a*.6); fx.lineCap='round'; fx.beginPath(); fx.moveTo(p.x,p.y); fx.lineTo(p.x-p.vx*p.len,p.y-p.vy*p.len); fx.stroke(); break;
        case 'glow': glow(fx,p.x,p.y,p.r,p.c,p.a*(p.tx!=null?1:Math.min(1,a*1.5))); break;
        case 'light': glow(fx,p.x,p.y,p.r,p.c,p.a*a*a*(gl?.4:1)); break;
        case 'flare': fx.globalAlpha=a*(gl?.6:1); fx.drawImage(sprite(p.c),p.x-p.w/2,p.y-p.h/2,p.w,p.h); fx.drawImage(sprite('#ffffff'),p.x-p.w/5,p.y-p.h/5,p.w/2.5,p.h/2.5); break;
        case 'ring': fx.globalAlpha=Math.min(1,a*1.3)*(gl?.38:1); fx.strokeStyle=p.c; fx.lineWidth=p.w*a+.5; fx.beginPath(); fx.ellipse(p.x,p.y,Math.max(0,p.r),Math.max(0,p.r*p.sy),0,0,TAU); fx.stroke(); break;
        case 'line': { const pr=p.grow?Math.min(1,p.age/.06):1, mx=(p.x1+p.x2)/2, my=(p.y1+p.y2)/2, hx=(p.x2-p.x1)/2*pr, hy=(p.y2-p.y1)/2*pr;
          fx.globalAlpha=Math.min(1,a*1.4); fx.strokeStyle=p.c; fx.lineCap='round'; fx.lineWidth=p.w*Math.pow(a,.6);
          if(p.grow){ fx.beginPath(); fx.moveTo(p.x1,p.y1); fx.lineTo(p.x1+hx*2,p.y1+hy*2); fx.stroke(); } else { fx.beginPath(); fx.moveTo(mx-hx,my-hy); fx.lineTo(mx+hx,my+hy); fx.stroke(); } break; }
        case 'arc': drawArc(p,a); break;
        case 'vfx': { const v=VFX[p.name], fi=Math.floor(p.age/p.fd), s=v.f[p.loop?fi%v.n:Math.min(v.n-1,fi)]; if(!s.ok) break; const w=v.w*p.sc, h=v.h*p.sc;
          if(p.follow){ p.x=p.follow.x; p.y=p.follow.y; }
          fx.save(); fx.translate(p.x,p.y); if(p.wy!==1) fx.scale(1,p.wy); fx.rotate(p.rot); fx.scale(p.sx,p.sy); fx.globalAlpha=p.a; if(p.hue) fx.filter=`hue-rotate(${p.hue}deg)`;
          fx.drawImage(s.im,-p.px*w,-p.py*h,w,h); fx.filter='none'; fx.restore(); fx.globalAlpha=1; break; }
        case 'fsw': { const V=VFX[p.big?'colossal':'goldsword'], s=V&&V.f[Math.floor(p.age/(V.ms/1000))%V.n];   // ChatGPT light-sword loop
          if(s&&s.ok){ const L=p.len*(p.big?.95:1.5), al=Math.min(1,p.age/.2); let w,h,ro; if(p.big){ h=L; w=h*V.w/V.h; ro=p.ang-Math.PI/2; } else { w=L; h=w*V.h/V.w; ro=p.ang; }
            fx.save(); fx.translate(p.x,p.y); fx.rotate(ro); fx.globalAlpha=al; fx.drawImage(s.im,-w*V.cx,-h*V.cy,w,h); fx.restore(); fx.globalAlpha=1; glow(fx,p.x,p.y,L*.22,p.c,(gl?.1:.25)*al); break; } }
          if(spr('sword')){ const ss=spr('sword'), h=p.len*1.45, w=h*ss.w/ss.h, al=Math.min(1,p.age/.2), ro=p.ang+Math.PI/2; sprAt(ss,p.x,p.y,ro,w,h,{a:al,cut:.5}); sprGlow(ss,p.x,p.y,ro,w,h,.45*al); glow(fx,p.x,p.y,h*.3,p.c,(gl?.16:.4)*al); break; }
        case 'fsw': { const L=p.len, w=L*.07, al=Math.min(1,p.age/.2); fx.save(); fx.translate(p.x,p.y); fx.rotate(p.ang); fx.globalAlpha=al;
          fx.fillStyle=hexA(p.c,.45); fx.beginPath(); fx.moveTo(L*.64,0); fx.lineTo(-L*.3,-w*1.7); fx.lineTo(-L*.3,w*1.7); fx.fill();
          fx.fillStyle='#ffffff'; fx.beginPath(); fx.moveTo(L*.6,0); fx.lineTo(-L*.28,-w*.5); fx.lineTo(-L*.28,w*.5); fx.fill();
          fx.strokeStyle=p.c; fx.lineCap='round'; fx.lineWidth=w*.8; fx.beginPath(); fx.moveTo(-L*.3,-w*2.4); fx.lineTo(-L*.3,w*2.4); fx.stroke();
          fx.lineWidth=w; fx.beginPath(); fx.moveTo(-L*.3,0); fx.lineTo(-L*.46,0); fx.stroke(); fx.restore(); glow(fx,p.x,p.y,L*.45,p.c,.3*al); break; }
        case 'meteor': { const r=p.r, dir=Math.atan2(p.ty-p.sy,p.tx-p.sx); if(gl){ glow(fx,p.x,p.y,r*2.4,'#ff5a1d',.3); fx.save(); fx.translate(p.x,p.y); fx.lineCap=fx.lineJoin='round'; fx.save(); fx.rotate(p.rot); const pu=.6+.4*Math.sin(RT*9);
            if(!spr('meteor')) for(const c of p.cracks2){ fx.beginPath(); c.forEach((q,i)=>i?fx.lineTo(q[0]*r,q[1]*r):fx.moveTo(q[0]*r,q[1]*r)); fx.strokeStyle=hexA('#ff8a1d',.5*pu); fx.lineWidth=r*.03; fx.stroke(); } fx.restore();
            fx.rotate(dir); for(let j=0;j<3;j++){ fx.beginPath(); fx.arc(-r*.25*j,0,r*(1.12+j*.22),-1.05+j*.12,1.05-j*.12); fx.strokeStyle=hexA(j?'#ff8a1d':'#fff0c0',.7-j*.2); fx.lineWidth=r*(.05-j*.012); fx.stroke(); }
            for(const sd of [-1,1]) for(const [wd,al] of [[2.7,.4],[1.75,.25]]){ const cg=fx.createLinearGradient(r*1.2,0,-r*5.5,0); cg.addColorStop(0,hexA('#fff0c0',al)); cg.addColorStop(1,hexA('#ff5a1d',0)); fx.strokeStyle=cg; fx.lineWidth=r*.035; fx.beginPath(); fx.moveTo(r*1.25,0); fx.quadraticCurveTo(r*.6,sd*r*1.05,-r*5.5,sd*r*wd); fx.stroke(); }
            for(let j=0;j<9;j++){ const u=(RT*.9+j*.37)%1, fxp=-r*(.9+u*4.2), fyp=(j%2?1:-1)*r*(1.05+((j*.31)%1)*.9+u*.5), fr=r*(.09-u*.05); fx.fillStyle=hexA('#ffcf7a',.9*(1-u)); fx.beginPath(); fx.arc(fxp,fyp,fr,0,TAU); fx.fill();
              fx.strokeStyle=hexA('#ff8a1d',.6*(1-u)); fx.lineWidth=fr*1.2; fx.beginPath(); fx.moveTo(fxp,fyp); fx.lineTo(fxp-r*.7,fyp+(j%2?1:-1)*r*.08); fx.stroke(); }
            fx.restore(); break; } glow(fx,p.x,p.y,r*3.3,'#ff5a1d',.8); glow(fx,p.x,p.y,r*1.9,'#ffb347',.9);
          fx.save(); fx.translate(p.x,p.y); fx.rotate(dir); fx.globalAlpha=.85; fx.drawImage(sprite('#ff8a1d'),-r*7,-r*1.1,r*7.6,r*2.2); fx.globalAlpha=1; fx.restore();
          fx.save(); fx.translate(p.x,p.y); fx.rotate(p.rot); fx.strokeStyle='#ffd84a'; fx.lineWidth=r*.09; fx.beginPath(); fx.arc(0,0,r*.95,dir-p.rot+Math.PI*.4,dir-p.rot+Math.PI*1.6); fx.stroke();
          fx.strokeStyle='#ff8a1d'; fx.lineWidth=4; for(const [a,l] of p.cracks){ fx.beginPath(); fx.moveTo(0,0); fx.lineTo(Math.cos(a)*r*l*.5,Math.sin(a)*r*l*.5); fx.lineTo(Math.cos(a+.3)*r*l,Math.sin(a+.3)*r*l); fx.stroke(); } fx.restore(); break; }
        case 'talis': glow(fx,p.x,p.y,26,'#3dffb0',.55); break;
        case 'boulder': glow(fx,p.x,p.y,p.r*1.5,'#3dffb0',gl?.07:.22); break;
        case 'dome': { const e=easeOut(Math.min(1,p.age/p.max)), r=lerp(p.r0,p.r1,e); glow(fx,p.x,p.y,r*1.25,p.c,a*(gl?.45:.9)); glow(fx,p.x,p.y,r*.7,'#ffffff',a*a*(gl?.22:.9));
          fx.globalAlpha=a; fx.strokeStyle='#ffffff'; fx.lineWidth=24*a+2; fx.beginPath(); fx.arc(p.x,p.y,r,0,TAU); fx.stroke(); break; }
        case 'bolt': { const fl=Math.random()<.78?1:.25; fx.globalAlpha=Math.min(1,a*2)*fl; fx.lineJoin='round'; fx.lineCap='round';
          for(const [wm,col] of [[4,p.c],[1.6,p.c],[.55,'#ffffff']]){ fx.strokeStyle=col; for(const L of p.lines){ fx.lineWidth=L.w*wm*(wm===4?(gl?.4:.6):1); fx.globalAlpha=Math.min(1,a*2)*fl*(gl?.7:1)*(wm===4?.35:1);
            fx.beginPath(); L.pts.forEach((q,i)=>i?fx.lineTo(q[0],q[1]):fx.moveTo(q[0],q[1])); fx.stroke(); } } break; }
        case 'ghost': fx.globalAlpha=1; if(p.fr&&spr(pl.cls+'_'+p.fr)){ const s=spr(pl.cls+'_'+p.fr), h=s.wh||330, w=h*s.w/s.h;   // a painted swing pose flashed where a cut lands - mostly light, so it reads bright, not a muddy grey copy
            for(const [G,al] of [[ctx,.22*a],[fx,.7*a]]){ G.save(); G.translate(p.x,p.base); G.scale(p.f,1); G.globalAlpha=al; if(G===fx) G.filter='brightness(1.9) saturate(1.3)'; G.drawImage(s.im,-w*(s.ax??.5),-h,w,h); G.filter='none'; G.restore(); } fx.globalAlpha=1; ctx.globalAlpha=1; }
          else if(plSprites()){ fx.save(); fx.translate(p.j.hip[0]-pl.j.hip[0],p.j.hip[1]-pl.j.hip[1]); fx.filter='brightness(2.3) saturate(1.3)'; drawPlSpr(fx,.32*a); fx.filter='none'; fx.restore(); } else if(gl){ const gc=hexA(p.c,.2*a); bodyShape(fx,p.j,pl.f,gc,gc); } else boneStroke(fx,p.j,2,hexA(p.c,.55*a)); break;
        case 'spear': { const V=p.vfx&&VFX[p.vfx], vs=V&&V.f[Math.floor(p.age/(V.ms/1000))%V.n];
          if(vs&&vs.ok){ const w=p.len*3.4*(p.vs||1), h=w*V.h/V.w; fx.save(); fx.translate(p.x,p.y); fx.rotate(Math.atan2(p.vy,p.vx)); fx.drawImage(vs.im,-w*V.cx,-h*V.cy,w,h); fx.restore(); glow(fx,p.x,p.y,p.w*5,p.c,.6); break; }
          const sp=Math.hypot(p.vx,p.vy), ux=p.vx/sp, uy=p.vy/sp; fx.globalAlpha=1; fx.lineCap='round';
          fx.strokeStyle=hexA(p.c,.5); fx.lineWidth=p.w*2.6; fx.beginPath(); fx.moveTo(p.x,p.y); fx.lineTo(p.x-ux*p.len*1.4,p.y-uy*p.len*1.4); fx.stroke();
          fx.strokeStyle='#ffffff'; fx.lineWidth=p.w; fx.beginPath(); fx.moveTo(p.x,p.y); fx.lineTo(p.x-ux*p.len,p.y-uy*p.len); fx.stroke();
          glow(fx,p.x,p.y,p.w*7,p.c,1); break; }
        case 'pillar': { const e=Math.min(1,p.age/.1)*Math.pow(a,.7), w=p.w*e*(1+.05*Math.sin(RT*60));
          const tp=skyTop()-200, hh=GROUND+200-tp;
          fx.globalAlpha=gl?.45:.75; fx.drawImage(sprite(p.c),p.x-w*1.6,tp,w*3.2,hh); fx.globalAlpha=gl?.2:.4; fx.drawImage(sprite('#ffffff'),p.x-w*.5,tp,w*1.0,hh);
          fx.fillStyle='#ffffff'; fx.globalAlpha=e*(gl?.55:.9); fx.fillRect(p.x-w*.07,tp,w*.14,GROUND-tp); break; }
        case 'glyph': { const e=Math.min(1,p.age/.4)*Math.min(1,p.life/.4); fx.save(); fx.translate(p.x,p.y); fx.scale(1,.28); fx.rotate(RT*.8);
          fx.globalAlpha=e; fx.strokeStyle=p.c; fx.lineWidth=4; fx.beginPath(); fx.arc(0,0,p.r,0,TAU); fx.stroke(); fx.lineWidth=2; fx.beginPath(); fx.arc(0,0,p.r*.82,0,TAU); fx.stroke();
          for(let k=0;k<2;k++){ fx.beginPath(); for(let i=0;i<=3;i++){ const an=i/3*TAU+k*Math.PI/3; i?fx.lineTo(Math.cos(an)*p.r*.82,Math.sin(an)*p.r*.82):fx.moveTo(Math.cos(an)*p.r*.82,Math.sin(an)*p.r*.82);} fx.stroke(); }
          for(let i=0;i<24;i++){ const an=i/24*TAU; fx.beginPath(); fx.moveTo(Math.cos(an)*p.r,Math.sin(an)*p.r); fx.lineTo(Math.cos(an)*(p.r+18),Math.sin(an)*(p.r+18)); fx.stroke(); }
          fx.restore(); glow(fx,p.x,p.y,p.r*1.3,p.c,.35*e); break; }
      }
      fx.globalAlpha=1; continue; }
    if(pass===3&&p.k==='text'){
      const pop=p.age<.09?1+(1-p.age/.09)*1.4:1, sz=(p.crit?54:34)*pop; ctx.globalAlpha=Math.min(1,a*3);
      ctx.font=`italic 900 ${sz}px "Arial Black",Impact,sans-serif`; ctx.textAlign='center'; ctx.lineJoin='round';
      ctx.lineWidth=7; ctx.strokeStyle=p.crit?'#4a0010':'#000'; ctx.strokeText(p.txt,p.x,p.y);
      const g=ctx.createLinearGradient(0,p.y-sz,0,p.y); if(p.crit){g.addColorStop(0,'#fff6b0');g.addColorStop(1,'#ff8a1d');} else {g.addColorStop(0,'#ffffff');g.addColorStop(1,'#9fe8ff');}
      ctx.fillStyle=g; ctx.fillText(p.txt,p.x,p.y);
      if(p.crit){ ctx.font=`italic 900 16px "Arial Black",sans-serif`; ctx.fillStyle='#ffdd55'; ctx.fillText('CRITICAL',p.x,p.y-sz*.9); }
      ctx.globalAlpha=1; }
    if(pass===4&&p.k==='banner'){
      const t=p.age, al=Math.min(1,t/.2)*Math.min(1,p.life/.5), fs=Math.min(H*.085,W*.075), x0=W*.06, y=H*.76, lw=Math.min(1,t/.4)*fs*6;
      tctx.globalAlpha=al; tctx.textAlign='left'; tctx.textBaseline='alphabetic'; tctx.fillStyle=p.c; tctx.fillRect(x0,y+fs*.28,lw,Math.max(2,fs*.05));
      tctx.font=`900 ${fs*.26}px "Arial Black",sans-serif`; tctx.fillText(p.en,x0+(1-Math.min(1,t/.3))*40,y-fs*1.02);
      tctx.font=`900 ${fs}px ${FONT_K}`; tctx.lineJoin='round'; tctx.lineWidth=fs*.1; tctx.strokeStyle='#000'; tctx.strokeText(p.name,x0,y); tctx.fillStyle='#ffffff'; tctx.fillText(p.name,x0,y);
      tctx.globalAlpha=1; }
    if(pass===4&&p.k==='stamp'){
      const t=p.age, sz=Math.min(H,W*1.1)*p.size, s=t<.1?1+(1-t/.1)*2.2:1+(t-.1)*.05, al=Math.min(1,p.life/.25);
      const x=W*p.x+(t<.25?rand(-8,8):0), y=H*p.y+(t<.25?rand(-8,8):0);
      tctx.save(); tctx.translate(x,y); tctx.scale(s,s); tctx.rotate(-.06); tctx.globalAlpha=al;
      tctx.font=`900 ${sz}px ${FONT_K}`; tctx.textAlign='center'; tctx.textBaseline='middle'; tctx.lineJoin='round';
      tctx.lineWidth=sz*.09; tctx.strokeStyle='#000'; tctx.strokeText(p.txt,0,0);
      tctx.lineWidth=sz*.03; tctx.strokeStyle='#fff'; tctx.strokeText(p.txt,0,0);
      tctx.fillStyle=p.c; tctx.fillText(p.txt,0,0); tctx.restore(); tctx.globalAlpha=1; }
  }
}
function drawArc(p,a){
  const prog=Math.min(1,p.age/p.sw), fade=clamp(p.life/(p.max-p.sw),0,1), aEnd=p.a0+(p.a1-p.a0)*prog, steps=30;
  const path=(g,tk,off)=>{ g.beginPath();
    for(let i=0;i<=steps;i++){ const u=i/steps, an=p.a0+(aEnd-p.a0)*u; g.lineTo(Math.cos(an)*(p.r+off),Math.sin(an)*(p.r+off)); }
    for(let i=steps;i>=0;i--){ const u=i/steps, an=p.a0+(aEnd-p.a0)*u, w=p.th*tk*Math.pow(Math.sin(Math.PI*u),.8)*Math.pow(fade,.5)*(.4+.6*u); g.lineTo(Math.cos(an)*(p.r-w),Math.sin(an)*(p.r-w)); }
    g.closePath(); g.fill(); };
  if(gl){ ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot||0); ctx.scale(1,p.sy||1); ctx.globalAlpha=.78*Math.min(1,fade*1.6); ctx.fillStyle='#0c0408'; path(ctx,1.3,p.th*.07); ctx.restore(); ctx.globalAlpha=1; }
  fx.save(); fx.translate(p.x,p.y); fx.rotate(p.rot||0); fx.scale(1,p.sy||1);
  for(const [col,tk,al] of [[p.c,1,.85],['#ffffff',.36,1]]){ fx.globalAlpha=al*Math.min(1,fade*1.4); fx.fillStyle=col; path(fx,tk,0); }
  if(gl&&p.th>34){ fx.strokeStyle='#ffffff'; fx.lineCap='round'; fx.globalAlpha=.8*Math.min(1,fade*1.5); const n=Math.max(3,Math.round(Math.abs(aEnd-p.a0)*p.r/(p.th*1.1)));
    for(let k=0;k<n;k++){ const u=(k+.5)/n, an=p.a0+(aEnd-p.a0)*u, cr=p.th*.2*Math.sin(Math.PI*u)*(.6+.4*fade), dir=Math.sign(p.a1-p.a0)||1;
      fx.lineWidth=Math.max(1.5,cr*.28); fx.beginPath(); fx.arc(Math.cos(an)*(p.r+cr*.4),Math.sin(an)*(p.r+cr*.4),cr,an-dir*2.6,an+dir*.7,dir<0); fx.stroke(); } }
  fx.restore(); fx.globalAlpha=1;
}
function drawBeam(){
  const g=fx; g.lineCap=g.lineJoin='round';
  if(orb&&!beam&&pl.j){ // charging: gyroscope rings and converging spokes around the orb
    const [hx,hy]=handPos(), lv=orb.lv, R=50+lv*95;
    for(let k=0;k<3;k++){ g.save(); g.translate(hx,hy); g.rotate(RT*(1.6+k*.7)*(k%2?-1:1)+k*1.1); g.strokeStyle=hexA(k===1?'#ffffff':'#7fe9ff',.45+.4*lv); g.lineWidth=2.5+lv*2;
      g.beginPath(); g.ellipse(0,0,R*(1+k*.22),R*(.28+k*.1),0,0,TAU); g.stroke(); g.restore(); }
    for(let i=0;i<12;i++){ const an=i/12*TAU+RT*.8, u=(RT*1.8+i*.37)%1, r0=R*(3.2-2.2*u), r1=r0-R*.5; g.strokeStyle=hexA('#bff4ff',.6*u*(.4+.6*lv)); g.lineWidth=2;
      g.beginPath(); g.moveTo(hx+Math.cos(an)*r0,hy+Math.sin(an)*r0); g.lineTo(hx+Math.cos(an)*r1,hy+Math.sin(an)*r1); g.stroke(); }
    return; }
  const b=beam; if(!b||!b.x0) return; const L=(b.x1-b.x0)*b.grow, w0=b.w*b.env*(1+.05*Math.sin(RT*70)), y=b.y0, x0=b.x0; if(L<4) return;
  // ChatGPT beam loop tiled end to end along the beam, under the procedural aurora and core
  { const V=VFX.fist_beam, f=V&&V.f[Math.floor(RT/(V.ms/1000))%V.n]; if(f&&f.ok){ const h=w0*2.4, tw=h*V.w/V.h; g.save(); g.globalAlpha=.9;
    for(let x=x0;x<x0+L;x+=tw*.9){ const ww=Math.min(tw,x0+L-x); g.drawImage(f.im,0,0,V.w*ww/tw,V.h,x,y-h*V.cy,ww,h); } g.restore(); g.globalAlpha=1; } }
  // aurora curtains shed above and below the beam
  for(let k=0;k<26;k++){ const u=(k*.6180339+RT*.22)%1, x=x0+u*L, h=w0*(2.3+1.6*Math.sin(k*2.1+RT*1.3))*Math.sqrt(Math.sin(u*Math.PI)), sway=Math.sin(RT*2+k)*18, col=['#3dffb0','#55ddff','#b48cff'][k%3];
    for(const d of [-1,1]){ const lg=g.createLinearGradient(0,y,0,y+d*h); lg.addColorStop(0,hexA(col,.2)); lg.addColorStop(1,hexA(col,0)); g.fillStyle=lg;
      g.beginPath(); g.moveTo(x-22,y); g.quadraticCurveTo(x+sway,y+d*h*.6,x+sway*1.6,y+d*h); g.lineTo(x+sway*1.6+26,y+d*h); g.quadraticCurveTo(x+sway+30,y+d*h*.6,x+22,y); g.closePath(); g.fill(); } }
  // body: deep-blue sheath, cyan mid, thin white-hot core
  const edge=(m,ph)=>{ g.beginPath();
    for(let x=0;x<=L;x+=24){ const tp=Math.min(1,.4+x/140); g.lineTo(x0+x,y-w0*m*tp*(1+.12*Math.sin(x*.028-RT*55+ph)+.05*Math.sin(x*.11+RT*30))); }
    for(let x=Math.floor(L/24)*24;x>=0;x-=24){ const tp=Math.min(1,.4+x/140); g.lineTo(x0+x,y+w0*m*tp*(1+.12*Math.sin(x*.031-RT*49+ph*1.4)+.05*Math.sin(x*.13+RT*27))); } g.closePath(); };
  edge(1.5,0); g.fillStyle=hexA('#1f45ff',gl?.22:.35); g.fill();
  edge(1,1.7); g.fillStyle=hexA('#1e8cff',gl?.3:.6); g.fill();
  edge(.55,3.4); g.fillStyle=hexA('#7fe9ff',gl?.26:.8); g.fill();
  edge(.13,5.1); g.fillStyle='#ffffff'; g.fill();
  for(let k=0;k<14;k++){ const yy=y+(((k*.37)%1)-.5)*w0*1.7, x=(RT*2600+k*331)%L, ln=120+((k*53)%160); g.strokeStyle=hexA('#dffaff',.5); g.lineWidth=2; g.beginPath(); g.moveTo(x0+x,yy); g.lineTo(x0+Math.min(L,x+ln),yy); g.stroke(); }
  // double helix wound around the beam (back strands dim, front strands bright)
  for(const s of [0,Math.PI]) for(const front of [0,1]){ g.beginPath(); let pen=false;
    for(let x=0;x<=L;x+=10){ const ph=x*.014-RT*16+s, amp=w0*1.25*Math.min(1,.3+x/200); if((Math.cos(ph)>0)!==!!front){ pen=false; continue; } const px=x0+x, py=y+Math.sin(ph)*amp; pen?g.lineTo(px,py):g.moveTo(px,py); pen=true; }
    g.strokeStyle=hexA(front?'#eaffff':'#4aa8ff',front?.85:.35); g.lineWidth=front?4:2.5; g.stroke(); }
  for(let k=0;k<7;k++){ const u=(RT*1.6+k/7)%1, rr=w0*(1.25+.9*u); g.strokeStyle=hexA('#bff4ff',.7*(1-u)); g.lineWidth=3; g.beginPath(); g.ellipse(x0+u*L,y,rr*.2,rr,0,0,TAU); g.stroke(); }
  for(let k=0;k<5;k++){ const xa=x0+rand(0,L*.85), ya=y+rand(-1,1)*w0*1.5; for(const ln of genBolt(xa,ya,xa+rand(140,380),y+rand(-1,1)*w0*1.5,40,2,[],2)){ g.beginPath(); ln.pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])); g.strokeStyle=hexA('#3b8bff',.5); g.lineWidth=7; g.stroke(); g.strokeStyle=hexA('#f0fdff',.9); g.lineWidth=2.2; g.stroke(); } }
  { const R=w0*3.4; g.save(); g.translate(x0-36,y); g.scale(.26,1); for(const [rr,sp,lw] of [[R,1,5],[R*.86,-1.6,2.5],[R*.6,2.2,3]]){ g.save(); g.rotate(RT*sp); g.strokeStyle=hexA('#9ff7ff',.7); g.lineWidth=lw; g.beginPath(); g.arc(0,0,rr,0,TAU); g.stroke();
      for(let i=0;i<12;i++){ const an=i/12*TAU; g.beginPath(); g.moveTo(Math.cos(an)*rr,Math.sin(an)*rr); g.lineTo(Math.cos(an)*rr*.9,Math.sin(an)*rr*.9); g.stroke(); } g.restore(); }
    g.strokeStyle=hexA('#ffffff',.6); g.lineWidth=3; g.beginPath(); for(let i=0;i<=3;i++){ const an=i/3*TAU+RT; i?g.lineTo(Math.cos(an)*R*.86,Math.sin(an)*R*.86):g.moveTo(Math.cos(an)*R*.86,Math.sin(an)*R*.86); } g.stroke();
    g.beginPath(); for(let i=0;i<=3;i++){ const an=i/3*TAU-RT+Math.PI; i?g.lineTo(Math.cos(an)*R*.86,Math.sin(an)*R*.86):g.moveTo(Math.cos(an)*R*.86,Math.sin(an)*R*.86); } g.stroke(); g.restore(); }
  // muzzle: stacked seal discs and a star flare
  for(let k=0;k<3;k++){ const rr=w0*(1.9-k*.35); g.save(); g.translate(x0+18+k*46,y); g.scale(.22,1); g.rotate(RT*(k%2?-2:2)); g.strokeStyle=hexA(k?'#7fe9ff':'#ffffff',.8-k*.15); g.lineWidth=4;
    g.beginPath(); g.arc(0,0,rr,0,TAU); g.stroke(); g.beginPath(); for(let i=0;i<=6;i++){ const an=i/6*TAU; i?g.lineTo(Math.cos(an)*rr,Math.sin(an)*rr):g.moveTo(rr,0); } g.stroke(); g.restore(); }
  glow(g,x0,y,w0*(gl?1.6:2.6),'#55ddff',.7); glow(g,x0,y,w0*(gl?.7:1.2),'#ffffff',gl?.7:1);
  g.fillStyle=hexA('#ffffff',.8); for(const an of [0,Math.PI/2]){ g.save(); g.translate(x0,y); g.rotate(an); g.beginPath(); g.moveTo(-w0*3.2,0); g.lineTo(0,-w0*.09); g.lineTo(w0*3.2,0); g.lineTo(0,w0*.09); g.closePath(); g.fill(); g.restore(); }
  // impact: a crown of jets deflecting off the target
  if(b.grow>=1){ const x1=b.x1; glow(g,x1,y,w0*(gl?2:3.6),'#55ddff',.6); glow(g,x1,y,w0*(gl?.9:1.8),'#ffffff',gl?.6:.9);
    for(let k=0;k<12;k++){ const d=k<6?-1:1, j=k%6, an=(.5+j*.2+.08*Math.sin(RT*22+k))*d, ln=w0*(2.6+1.3*Math.sin(RT*17+k*2.3))*(1-j*.07);
      g.strokeStyle=hexA(j%2?'#7fe9ff':'#ffffff',.75-j*.08); g.lineWidth=w0*(.16-j*.018)+1.5; g.beginPath(); g.moveTo(x1+10,y+d*w0*.3); g.quadraticCurveTo(x1+10+w0*.5,y+Math.sin(an)*ln*.5,x1+10-Math.cos(an)*ln,y+Math.sin(an)*ln*1.15); g.stroke(); }
    g.strokeStyle=hexA('#bff4ff',.8); g.lineWidth=4; g.beginPath(); g.ellipse(x1+6,y,w0*.5,w0*(2+.2*Math.sin(RT*30)),0,Math.PI/2,Math.PI*1.5); g.stroke(); }
  light(x0+L*.5,y,700,'#3b8bff',.05,.2);
}
function drawFocusLines(){
  const k=ov.focus; if(k<.02) return;
  ctx.setTransform(1,0,0,1,0,0); const cx=W*post.bc[0], cy=H*(1-post.bc[1]), R=Math.hypot(W,H);
  ctx.fillStyle='#ffffff'; ctx.globalAlpha=.55*k; const n=110;
  for(let i=0;i<n;i++){ const a=rand(0,TAU), w=rand(.002,.009), r0=R*rand(.28,.5)*(1.3-k*.4);
    ctx.beginPath(); ctx.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0); ctx.lineTo(cx+Math.cos(a-w)*R,cy+Math.sin(a-w)*R); ctx.lineTo(cx+Math.cos(a+w)*R,cy+Math.sin(a+w)*R); ctx.fill(); }
  ctx.globalAlpha=1;
}
function drawCutin(){
  const c=cutin; if(!c) return; ctx.setTransform(1,0,0,1,0,0);
  const inK=easeOut(clamp(c.t/.16,0,1)), outK=clamp((c.t-(c.dur-.16))/.16,0,1), h=PORTRAIT?Math.min(H*.36,W*.62):H*.36, cy=H*.5, sl=h*.39;
  const off=(1-inK)*W*1.3-easeOut(outK)*W*1.3;
  ctx.save(); ctx.translate(off,0);
  ctx.beginPath(); ctx.moveTo(-60+sl,cy-h/2); ctx.lineTo(W+60+sl,cy-h/2); ctx.lineTo(W+60-sl,cy+h/2); ctx.lineTo(-60-sl,cy+h/2); ctx.closePath();
  ctx.save(); ctx.clip();
  const bg=ctx.createLinearGradient(0,cy-h/2,0,cy+h/2); bg.addColorStop(0,c.bg); bg.addColorStop(.5,'#06030a'); bg.addColorStop(1,c.bg); ctx.fillStyle=bg; ctx.fillRect(-200,cy-h,W+400,h*2);
  ctx.fillStyle='rgba(255,255,255,.5)'; for(let i=0;i<70;i++){ const y=cy-h/2+Math.random()*h, x=((c.t*5000+i*397)%(W*1.6))-W*.3, l=rand(80,400); ctx.fillRect(W-x,y,l,rand(1,3)); }
  // face band
  const fxc_=PORTRAIT?W*.5:W*.33, fy=PORTRAIT?cy-h*.13:cy+h*.03, s=PORTRAIT?h*.17:h*.2;
  const fg=ctx.createLinearGradient(0,cy-h/2,0,cy+h/2); fg.addColorStop(0,'#1a0b10'); fg.addColorStop(1,'#050204');
  ctx.fillStyle=fg; ctx.beginPath(); ctx.ellipse(fxc_,cy+h*.1,PORTRAIT?W*.48:W*.25,h*.8,0,0,TAU); ctx.fill();
  for(const side of [-1,1]){
    const ex=fxc_+side*s*1.55, ey=fy;
    ctx.save(); ctx.translate(ex,ey); ctx.scale(side,1);
    ctx.fillStyle='#000'; ctx.beginPath(); ctx.moveTo(-s*1.4,-s*.95); ctx.lineTo(s*1.25,-s*1.35); ctx.lineTo(s*1.3,-s*1.05); ctx.lineTo(-s*1.2,-s*.62); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-s,0); ctx.quadraticCurveTo(-s*.1,-s*.62,s*1.05,-s*.28); ctx.quadraticCurveTo(s*.1,s*.42,-s,0); ctx.closePath();
    ctx.fillStyle='#f2e6d8'; ctx.fill(); ctx.save(); ctx.clip();
    const ig=ctx.createRadialGradient(s*.1,-s*.08,0,s*.1,-s*.08,s*.5); ig.addColorStop(0,c.iris[0]); ig.addColorStop(.4,c.iris[1]); ig.addColorStop(.85,c.iris[2]); ig.addColorStop(1,'#300');
    ctx.fillStyle=ig; ctx.beginPath(); ctx.arc(s*.1,-s*.08,s*.46,0,TAU); ctx.fill();
    ctx.fillStyle='#000'; ctx.beginPath(); ctx.ellipse(s*.1,-s*.08,s*.07,s*.34,0,0,TAU); ctx.fill();
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(s*.24,-s*.24,s*.07,0,TAU); ctx.fill();
    ctx.restore();
    ctx.strokeStyle='#000'; ctx.lineWidth=s*.16; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(-s*1.05,s*.02); ctx.quadraticCurveTo(-s*.1,-s*.68,s*1.2,-s*.3); ctx.stroke();
    ctx.restore();
    ctx.globalCompositeOperation='lighter'; glow(ctx,ex+side*s*.1,ey-s*.08,s*1.3,c.iris[1],.55+.3*Math.sin(RT*30)); ctx.globalCompositeOperation='source-over';
  }
  // text
  const n=c.title.length, bw=n*1.05+.6, tx=PORTRAIT?W*.5:W*.74, ty=PORTRAIT?cy+h*.2:cy-h*.06, fs=Math.min(PORTRAIT?h*.22:h*.38,(PORTRAIT?W*.9:W*.46)/bw); ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillStyle=c.box; ctx.save(); ctx.translate(tx,ty); ctx.rotate(-.05); ctx.fillRect(-fs*bw/2,-fs*.55,fs*bw,fs*1.1); ctx.restore();
  ctx.font=`900 ${fs}px ${FONT_K}`; ctx.lineJoin='round'; ctx.lineWidth=fs*.1; ctx.strokeStyle='#000'; ctx.strokeText(c.title,tx,ty);
  ctx.fillStyle='#ffffff'; ctx.fillText(c.title,tx,ty);
  ctx.font=`900 ${Math.min(fs*.2,W/(c.sub.length*1.6))}px "Arial Black",sans-serif`; ctx.fillStyle=c.subc; ctx.fillText(c.sub.split('').join(' '),tx,ty+fs*.85);
  ctx.restore();
  ctx.strokeStyle='#fff'; ctx.lineWidth=6; ctx.beginPath(); ctx.moveTo(-60+sl,cy-h/2); ctx.lineTo(W+60+sl,cy-h/2); ctx.moveTo(-60-sl,cy+h/2); ctx.lineTo(W+60-sl,cy+h/2); ctx.stroke();
  ctx.restore();
}
function drawWarn(){
  const w=warn; if(!w) return; ctx.setTransform(1,0,0,1,0,0);
  const al=Math.min(1,w.t/.15)*Math.min(1,(w.dur-w.t)/.25), blink=.55+.45*Math.sign(Math.sin(w.t*TAU*2.5));
  ctx.globalAlpha=al*.22*(.5+.5*Math.sin(w.t*TAU*2.5)); ctx.fillStyle='#ff0022'; ctx.fillRect(0,0,W,H);
  const bh=Math.min(W,H)*.075, fsz=Math.min(W*.2,H*.2);
  for(const [y,dir] of [[H*.5-fsz*.95,1],[H*.5+fsz*.95,-1]]){
    ctx.globalAlpha=al; ctx.save(); ctx.beginPath(); ctx.rect(0,y-bh/2,W,bh); ctx.clip(); ctx.fillStyle='#120003'; ctx.fillRect(0,y-bh/2,W,bh);
    ctx.fillStyle='#ff1d3d'; const off=(w.t*260*dir)%(bh*2);
    for(let x=-bh*3+off;x<W+bh*3;x+=bh*2){ ctx.beginPath(); ctx.moveTo(x,y+bh/2); ctx.lineTo(x+bh,y-bh/2); ctx.lineTo(x+bh*1.8,y-bh/2); ctx.lineTo(x+bh*.8,y+bh/2); ctx.fill(); }
    ctx.restore(); }
  ctx.globalAlpha=al*blink; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.font=`900 ${fsz}px ${FONT_K}`; ctx.lineJoin='round'; ctx.lineWidth=fsz*.08; ctx.strokeStyle='#000'; ctx.strokeText('경 고',W/2,H*.5);
  ctx.fillStyle='#ff1d3d'; ctx.fillText('경 고',W/2,H*.5);
  ctx.globalAlpha=al; ctx.font=`900 ${Math.min(fsz*.16,W/30)}px ${FONT_K}`; ctx.fillStyle='#ffd0d8'; ctx.fillText(window.BOSS_WARN||'보이드 타이탄 출현 · VOID TITAN APPROACHING',W/2,H*.5+fsz*.62);
  ctx.globalAlpha=1;
}
function drawHUD(){
  ctx.setTransform(1,0,0,1,0,0);
  const u=Math.max(H/900,Math.min(devicePixelRatio||1,RS)*.8);
  // letterbox
  if(ov.lb>.01){ ctx.fillStyle='#000'; const b=H*.11*ov.lb; ctx.fillRect(0,0,W,b); ctx.fillRect(0,H-b,W,b); }
  // HP bar
  const bw=Math.min(W*(PORTRAIT?.86:.42),620*u), bx=PORTRAIT?(W-bw)/2:W-bw-40*u, by=(PORTRAIT&&COARSE?96:34)*u, bh=14*u;
  ctx.font=`900 ${15*u}px ${FONT_K}`; ctx.textAlign='right'; ctx.fillStyle='#e8d8ff'; ctx.fillText('보이드 타이탄 · VOID TITAN',bx+bw,by-8*u);
  ctx.fillStyle='rgba(0,0,0,.6)'; ctx.fillRect(bx-3,by-3,bw+6,bh+6);
  ctx.fillStyle='#ffffff'; ctx.fillRect(bx,by,bw*(E.lag/E.max),bh);
  const hg=ctx.createLinearGradient(bx,0,bx+bw,0); hg.addColorStop(0,'#ff1d3d'); hg.addColorStop(1,'#b06bff'); ctx.fillStyle=hg; ctx.fillRect(bx,by,bw*(E.hp/E.max),bh);
  ctx.strokeStyle='rgba(255,255,255,.5)'; ctx.lineWidth=1; ctx.strokeRect(bx-3,by-3,bw+6,bh+6);
  // combo
  if(combo>1){
    const s=(1+comboPop*.5)*(COARSE?.8:1), x=W-(PORTRAIT?24:60)*u, y=PORTRAIT?H*.2:H*.36;
    ctx.save(); ctx.translate(x,y); ctx.scale(s,s); ctx.rotate(-.08); ctx.textAlign='right';
    ctx.font=`italic 900 ${86*u}px "Arial Black",Impact,sans-serif`; ctx.lineJoin='round'; ctx.lineWidth=10*u; ctx.strokeStyle='#000'; ctx.strokeText(combo,0,0);
    const g=ctx.createLinearGradient(0,-80*u,0,0); g.addColorStop(0,'#fff'); g.addColorStop(1,combo>30?'#ff2a4a':'#55ddff'); ctx.fillStyle=g; ctx.fillText(combo,0,0);
    ctx.font=`italic 900 ${26*u}px "Arial Black",sans-serif`; ctx.fillStyle='#fff'; ctx.strokeText('HITS',0,34*u); ctx.fillText('HITS',0,34*u);
    ctx.font=`italic 700 ${18*u}px "Arial Black",sans-serif`; ctx.fillStyle='#ffcf4a'; ctx.fillText(totalDmg.toLocaleString()+' DMG',0,62*u);
    ctx.restore(); }
}
function render(){
  gatherLights(); pickKey();
  // scene
  drawBackground_prep();
  if(!gl) drawBackground();
  applyCam(ctx); applyCam(fx);
  drawParts(0);
  if(ov.dim>.01){ ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.fillStyle=`rgba(0,0,0,${ov.dim*(gl?.5:.75)})`; ctx.fillRect(0,0,W,H); ctx.restore(); }
  drawParts(5); drawDeity(); drawEnemy(); drawPlayer(); drawBeam(); drawSun(); drawDragon();
  drawParts(1); drawParts(2);
  // composite fx (+ 2D bloom only without WebGL)
  ctx.setTransform(1,0,0,1,0,0); fx.setTransform(1,0,0,1,0,0);
  if(gl){
    ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=.78; ctx.drawImage(fxc,0,0);
  }
  else {
    bl.globalCompositeOperation='copy'; bl.filter='blur(3px)'; bl.drawImage(fxc,0,0,blc.width,blc.height); bl.filter='none';
    bl2.globalCompositeOperation='copy'; bl2.filter='blur(4px)'; bl2.drawImage(blc,0,0,blc2.width,blc2.height); bl2.filter='none';
    ctx.globalCompositeOperation='lighter'; ctx.drawImage(fxc,0,0); ctx.globalAlpha=.6; ctx.drawImage(blc,0,0,W,H); ctx.globalAlpha=.5; ctx.drawImage(blc2,0,0,W,H); }
  ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
  applyCam(ctx); drawParts(3);
  ctx.setTransform(1,0,0,1,0,0);
  drawFocusLines(); drawCutin(); drawWarn(); drawHUD(); tctx.clearRect(0,0,W,H); drawParts(4);
  if(gl) glFrame(); else {
    const strength=window.RangedHero?.impactLevel()||0;
    ctxOut.save();
    if(strength>0) ctxOut.filter='grayscale(1) brightness(2.8) contrast(5) invert(1)';
    ctxOut.drawImage(sc,0,0);
    if(strength<0){ ctxOut.fillStyle='rgba(255,250,230,'+(-strength)+')'; ctxOut.fillRect(0,0,W,H); }
    ctxOut.restore();
  }
}
function drawBackground_prep(){ ctx.setTransform(1,0,0,1,0,0); ctx.globalCompositeOperation='source-over'; ctx.globalAlpha=1; ctx.clearRect(0,0,W,H);
  fx.setTransform(1,0,0,1,0,0); fx.globalCompositeOperation='source-over'; fx.clearRect(0,0,W,H); fx.globalCompositeOperation='lighter'; applyCam(fx); }

// ============================================================ loop / input
function resize(){
  if(!innerWidth||!innerHeight) return;   // opened hidden (0x0): a zero scale would turn positions and the cloth springs into NaN for good
  const r=Math.min(devicePixelRatio||1,RS); W=Math.round(innerWidth*r); H=Math.round(innerHeight*r);
  for(const c of [sc,fxc,out,topc,rimC]){ c.width=W; c.height=H; } blc.width=Math.max(1,W>>2); blc.height=Math.max(1,H>>2); blc2.width=Math.max(1,W>>3); blc2.height=Math.max(1,H>>3);
  S=Math.min(H/VH,W/950); VW=W/S; PORTRAIT=VW<1100; if(gl){ gl.viewport(0,0,W,H); glResize(); }
  GROUND=770; CY=PORTRAIT?GROUND-.2*H/S:VH/2;
  pl.home=Math.max(PORTRAIT?150:240,VW*.2); if(!lock) pl.x=pl.home;
  E.x=Math.max(pl.home+(PORTRAIT?430:520),VW*(COARSE&&!PORTRAIT?.6:.7)); E.by=GROUND-285;
  if(Math.abs(VW-lastVW)>2){ lastVW=VW; genBackground(); cam.x=cam.fx=VW/2; cam.y=cam.fy=CY; }
}
let last=performance.now();
let perfT=0, perfN=0;
function frame(now){ const raw=(now-last)/1000, rdt=clamp(raw,0,.05); last=now; requestAnimationFrame(frame); update(rdt); render();
  if(started&&!document.hidden){ perfT+=raw; perfN++; if(perfT>2.5){ if(perfT/perfN>1/42&&RS>(COARSE?1:1.25)){ const r0=Math.min(devicePixelRatio||1,RS); RS=Math.max(COARSE?1:1.25,RS-.25); if(Math.min(devicePixelRatio||1,RS)!==r0) resize(); } else if(perfT/perfN>1/38&&window.FX3&&!FX3.auto){ FX3.auto=1; if(window.K3&&K3.tune) K3.tune(); }   /* still slow at the lowest resolution: thin the effect layers too */ perfT=0; perfN=0; } } }
out.addEventListener('pointerdown',tapOut);
addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&AC&&AC.state!=='running') AC.resume(); });
initGL(); addEventListener('resize',resize); resize(); requestAnimationFrame(frame);
