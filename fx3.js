// 참광 survival - FX3: the lit ground and the mesh effect renderer.
//  * the floor is no longer a canvas pattern: it is a painted, normal-mapped surface lit every frame by the effect lights
//    (GFX.lights / GFX.amb), so a skill visibly lights the stone it happens on
//  * effects are real geometry in the world (rings, cones, domes, pillars, tilted arcs, ribbons, walls) carrying
//    scrolling noise materials (mask x panning noise -> erosion -> colour ramp), drawn in HDR
//  * two layers: 'g' is drawn into the ground target (under every character), 'o' over the scene, 'd' into the refraction buffer
// Loaded by surv.js before gfx.js; everything hangs off window.FX3. Without WebGL every call is a no-op.
'use strict';
(()=>{
const FSY=.58;
const F={on:false,hdr:false,ground:false,q:[],tex:{},tile:1300,gtint:[1,1,1],gk:.95,stats:{draws:0}};
window.FX3=F;

// ---------------------------------------------------------------- shaders
const VS=`attribute vec3 p;attribute vec2 uv;
uniform mat4 M;uniform vec3 org;uniform vec4 camP;uniform vec2 hf;uniform vec4 la;uniform vec4 lb;uniform vec2 lh;
varying vec2 v;varying vec2 vd;varying vec3 vW;varying vec3 vT;varying vec3 vB;varying vec3 vNn;
void main(){vec3 q=p;vd=vec2(0.,1.);
 if(lb.w>.5){float a=mix(lb.x,lb.y,p.x);float t=p.y;float r=mix(la.x,la.y,t);float h=mix(la.z,la.w,t);
  if(lb.z>.5){float e=t*1.5707963;r=la.x*cos(e)+la.y*(1.-cos(e));h=la.z+(la.w-la.z)*sin(e);}
  h*=mix(lh.x,lh.y,.5+.5*sin(a));q=vec3(cos(a)*r,sin(a)*r,h);vd=vec2(cos(a),sin(a)*${FSY});}
 vec3 w=(M*vec4(q,1.)).xyz;
 vW=vec3(org.x+w.x,org.y/${FSY}+w.y,org.z+w.z);vT=normalize(M[0].xyz);vB=normalize(M[2].xyz);vNn=normalize(M[1].xyz);
 float wx=org.x+w.x;float wy=org.y+w.y*${FSY}-(org.z+w.z);
 float px=(wx+camP.x)*camP.z;float py=(wy+camP.y)*camP.z;float c=cos(camP.w);float s=sin(camP.w);
 gl_Position=vec4((px*c-py*s)/hf.x,-(px*s+py*c)/hf.y,0.,1.);v=uv;}`;
const FS=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;varying vec2 vd;varying vec3 vW;varying vec3 vT;varying vec3 vB;varying vec3 vNn;
uniform sampler2D tex,nzA,nzB,nrmT;uniform vec4 lit;uniform vec3 lamb;uniform vec4 llp[4];uniform vec3 llc[4];
uniform float kind,time;
uniform vec4 uvT,n1,n2,ch1,ch1b,pr,fd,pw,pm,rv;
uniform vec3 cA,cB,cC,cM;uniform vec3 rk;uniform vec4 msk;uniform vec2 gn;uniform vec4 aw,aw2;
void main(){
 vec2 d=(texture2D(nzA,v*n2.xy+time*n2.zw).rg-.5)*pr.x;
 vec2 q1=v*n1.xy+time*n1.zw+d;
 float nz=dot(texture2D(nzA,q1),ch1)+dot(texture2D(nzB,q1),ch1b);
 vec2 mu=v*uvT.xy+uvT.zw+d*rk.z;
 vec4 tx=texture2D(tex,mu);
 float m=dot(tx,msk);
 // built-in profiles across the strip: 1 lead edge at v=1, 2 centre band, 3 radial dot, 4 lead edge at v=0
 if(pm.x>.5&&pm.x<1.5)m*=pow(clamp(v.y,0.,1.),pm.y)*smoothstep(1.,1.-pm.z,v.y);
 else if(pm.x<2.5&&pm.x>1.5)m*=pow(max(1.-abs(v.y*2.-1.),0.),pm.y);
 else if(pm.x<3.5&&pm.x>2.5)m*=pow(max(1.-length(v*2.-1.),0.),pm.y);
 else if(pm.x>3.5&&pm.x<4.5)m*=pow(clamp(1.-v.y,0.,1.),pm.y)*smoothstep(0.,pm.z,v.y);
 else if(pm.x>4.5){
  // 5 crescent: thick in the middle of the arc, pointed at both ends, razor outer edge (v=1), feathered inner side
  float th=pow(max(sin(3.14159*clamp(v.x,0.,1.)),0.),pm.y);float inner=1.-th;
  m*=smoothstep(inner,inner+th*pm.z+.001,v.y)*pow(clamp((v.y-inner)/max(th,.001),0.,1.),pm.w);}
 float val=m*(1.-pr.y+pr.y*nz*2.);
 if(fd.x>0.)val*=smoothstep(0.,fd.x,v.x);
 if(fd.y>0.)val*=smoothstep(1.,1.-fd.y,v.x);
 if(fd.z>0.)val*=smoothstep(0.,fd.z,v.y);
 if(fd.w>0.)val*=smoothstep(1.,1.-fd.w,v.y);
 if(aw2.w>.5){vec2 q=v-aw.xy;float ang=atan(q.y,q.x);float tt=fract((ang-aw.z)*aw.w/6.2831853+1.);val*=(1.-smoothstep(aw2.x-aw2.z,aw2.x,tt))*smoothstep(aw2.y-aw2.z,aw2.y,tt+.0001);}
 if(rv.x>0.){float r=length(v*2.-1.);val*=1.-smoothstep(rv.x-rv.y,rv.x,r);val*=smoothstep(rv.z-rv.w,rv.z,r+.0001);}
 val=pow(max(val,0.),pw.x);
 float a=smoothstep(pr.z,pr.z+pr.w,val);
 float heat=clamp((val-pr.z)/max(1.-pr.z,.001),0.,1.);
 if(kind<.5){
  float mk=mix(rk.x,rk.y,.42);vec3 col=mix(cA,cB*gn.x,smoothstep(0.,rk.x,heat));col=mix(col,cM*gn.x*1.12,smoothstep(rk.x,mk,heat));col=mix(col,cC*pw.y,smoothstep(mk,rk.y,heat));
  if(lit.x>0.){vec3 nt=texture2D(nrmT,mu).xyz*2.-1.;vec3 N=normalize(vT*nt.x+vB*nt.y+vNn*max(nt.z,.25));vec3 Vd=vec3(0.,.8146,.58);
   vec3 Lk=normalize(vec3(-.5,.3,.82));float kd=max(dot(N,Lk),0.);vec3 lt=lamb*(.28+.85*kd);vec3 sp=vec3(0.);
   for(int i=0;i<4;i++){vec4 L=llp[i];if(L.w<=0.)continue;vec3 dl=vec3(L.x,L.y/${FSY},L.z)-vW;float d2=dot(dl,dl);vec3 l=dl/sqrt(d2);float at=clamp(1.-d2/(L.w*L.w),0.,1.);at*=at;float nd=max(dot(N,l),0.);
    lt+=llc[i]*at*(nd*1.4+.1);vec3 Hh=normalize(l+Vd);sp+=llc[i]*at*pow(max(dot(N,Hh),0.),26.);}
   col=mix(col,col*lt+sp*lit.y*(.4+col),lit.x);}
  gl_FragColor=vec4(col*a*pw.w,a*pw.z*pw.w);
 }else if(kind<1.5){
  // refraction: push along the mesh's outward direction (lathe) by the field's value
  gl_FragColor=vec4(.5+vd.x*.5*pw.y,.5-vd.y*.5*pw.y,0.,a*pw.w);
 }else{
  // painted colour texture: tint, dissolve by the noise field, hot dissolve edge
  float keep=smoothstep(pr.z,pr.z+pr.w,nz+.001);float e=smoothstep(pr.z-.08,pr.z,nz)-keep;
  // fd.z: the foot of a standing picture melts into the floor (kit update 12; 0 = off, as before)
  float fb=fd.z>0.?smoothstep(0.,fd.z,v.y):1.;float al=tx.a*keep*pw.w*fb;
  gl_FragColor=vec4((tx.rgb*cB*pw.y*keep+cC*e*tx.a*pw.y)*pw.w*fb,al*pw.z);
 }}`;
const GVS=`attribute vec3 p;varying vec2 v;void main(){v=p.xy*.5+.5;gl_Position=vec4(p.xy,0.,1.);}`;
const GFS=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;
uniform sampler2D alb,nrm,nzA;
uniform vec2 res;uniform vec4 camU;uniform vec4 gOff;uniform vec3 amb,tint;uniform vec4 lp[8];uniform vec3 lc[8];uniform float time,gk;uniform vec3 hp;
vec2 toWorld(vec2 uv){vec2 s=vec2(uv.x*res.x,(1.-uv.y)*res.y)-res*.5;float c=cos(camU.w),sn=sin(camU.w);s=vec2(c*s.x+sn*s.y,-sn*s.x+c*s.y);return camU.xy+s/camU.z;}
void main(){
 vec2 w=toWorld(v);
 // true floor coordinates (the camera squashes depth by ${FSY})
 vec2 g=vec2(w.x-gOff.x,(w.y-gOff.y)/${FSY});
 vec2 uv=vec2(g.x,-g.y)/gOff.z;
 vec3 a=texture2D(alb,uv).rgb;vec3 nt=texture2D(nrm,uv).rgb*2.-1.;
 float big=texture2D(nzA,g/5200.).r;float big2=texture2D(nzA,g/1900.+.37).r;
 a*=.72+.5*big;a=mix(a,a*vec3(.86,.94,1.08),big2*.5);
 vec3 N=normalize(vec3(nt.xy*1.25,max(nt.z,.05)));
 vec3 Vd=vec3(0.,.8146,.58);
 // resting light: the chapter's ambient plus a low key from the upper left so the relief always reads
 vec3 Lk=normalize(vec3(-.55,-.62,.56));
 float rel=max(dot(N,Lk),0.);vec3 lit=amb*(.25+.82*rel*rel);
 vec3 spc=vec3(0.);
 // the hero carries a soft pool of light, so the eye has a centre even when nothing is happening
 {vec2 dh=(w-hp.xy)*vec2(1.,1./.58);float ah=clamp(1.-dot(dh,dh)/(hp.z*hp.z),0.,1.);lit+=amb*vec3(.34,.31,.3)*ah*ah*(.35+.65*N.z);}
 vec3 P=vec3(w.x,w.y/${FSY},0.);
 for(int i=0;i<8;i++){vec4 L=lp[i];if(L.w<=0.)continue;vec3 dl=vec3(L.x,L.y/${FSY},L.z)-P;float d2=dot(dl,dl);float dist=sqrt(d2);vec3 l=dl/dist;
  float at=clamp(1.-d2/(L.w*L.w),0.,1.);at*=at;float nd=max(dot(N,l),0.);
  lit+=lc[i]*at*(nd*1.25+.12);
  vec3 Hh=normalize(l+Vd);spc+=lc[i]*at*pow(max(dot(N,Hh),0.),22.)*.55;}
 float rough=.35+.65*dot(a,vec3(.33));
 vec3 col=a*tint*lit*gk+spc*rough*(.4+a);
 gl_FragColor=vec4(col,1.);}`;

// solid meshes: p, face normal, uv (x = a random tone per face, y = height 0..1 in the model)
const SVS=`attribute vec3 p;attribute vec3 n;attribute vec2 uv;attribute vec3 bc;
uniform mat4 M;uniform mat3 Nm;uniform vec3 org;uniform vec4 camP;uniform vec2 hf;uniform vec4 shd;uniform vec2 dz;
varying vec3 vN;varying vec3 vW;varying vec2 v;varying vec3 vE;varying vec3 vP;varying vec3 vMn;
void main(){vec3 w=(M*vec4(p,1.)).xyz;vN=Nm*n;vE=bc;vP=p;vMn=n;
 if(shd.z>.5){float h=max(org.z+w.z,0.);w.x+=shd.x*h;w.y+=shd.y*h;w.z=-org.z;}
 vW=vec3(org.x+w.x,org.y/${FSY}+w.y,org.z+w.z);
 float wx=org.x+w.x;float wy=org.y+w.y*${FSY}-(org.z+w.z);
 float px=(wx+camP.x)*camP.z;float py=(wy+camP.y)*camP.z;float c=cos(camP.w);float s=sin(camP.w);
 float zd=dz.x>.5?clamp(-((vW.y*.8146+vW.z*.58)-dz.y)/9000.,-1.,1.):0.;
 gl_Position=vec4((px*c-py*s)/hf.x,-(px*s+py*c)/hf.y,zd,1.);v=uv;}`;
const SFS=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vN;varying vec3 vW;varying vec2 v;varying vec3 vE;varying vec3 vP;varying vec3 vMn;
uniform sampler2D nzA,nzB;
uniform vec3 alb,amb,emis,rimC;uniform vec4 pr;uniform vec4 pr2;uniform vec4 lp[4];uniform vec3 lc[4];uniform float shadow,bmp;
uniform vec4 dt,dt2,dsd;uniform vec3 dmc;
uniform vec4 xm,xp,xq;uniform vec3 xc;
// kit update 10: triplanar noise in model space (the grain rides with the rock), one sample per axis plane
vec4 tA(vec3 p,vec3 w){return texture2D(nzA,p.yz)*w.x+texture2D(nzA,p.xz)*w.y+texture2D(nzA,p.xy)*w.z;}
vec4 tB(vec3 p,vec3 w){return texture2D(nzB,p.yz)*w.x+texture2D(nzB,p.xz)*w.y+texture2D(nzB,p.xy)*w.z;}
vec3 lights(vec3 N,vec3 Vd,float pw_,out vec3 spc){vec3 lt=vec3(0.);spc=vec3(0.);
 for(int i=0;i<4;i++){vec4 L=lp[i];if(L.w<=0.)continue;vec3 dl=vec3(L.x,L.y/${FSY},L.z)-vW;float d2=dot(dl,dl);vec3 l=dl/sqrt(d2);
  float at=clamp(1.-d2/(L.w*L.w),0.,1.);at*=at;float nd=max(dot(N,l),0.);
  lt+=lc[i]*at*(nd*1.3+.08);vec3 Hh=normalize(l+Vd);spc+=lc[i]*at*pow(max(dot(N,Hh),0.),pw_);}
 return lt;}
// xm: mode (1 stone, 2 ice, 3 molten), dust on top, glow in the cracks, strata | xp: a model-space direction (ice: toward the eye; molten: travel) + front heat
// xq: ice clarity, frost, -, - | xc: dust colour (stone) / deep colour (ice). Vertex uv.x = baked cavity (stone) or facet tone (ice); uv.y = model height.
void deepSolid(){
 vec3 N=normalize(vN);vec3 Vd=vec3(0.,.8146,.58);
 vec3 Pm=vP*2.2+dsd.xyz*7.;vec3 an=abs(normalize(vMn));vec3 wt=an*an*an*an;wt/=wt.x+wt.y+wt.z+1e-4;
 float crd=tA(Pm*.35,wt).g;if(crd<pr2.x)discard;
 float hgt=v.y;float e=min(vE.x,min(vE.y,vE.z));vec3 Lk=normalize(vec3(-.5,.3,.82));
 float edge=smoothstep(pr2.x+.07,pr2.x,crd)*step(.001,pr2.x);
 if(xm.x>1.5&&xm.x<2.5){
  // ice: faceted, see-through, darker and bluer where the eye looks deep into it, cracks and bubbles inside at different depths
  vec4 nb=tA(Pm*.8,wt);N=normalize(N+(nb.rgb-.5)*.22*bmp);
  float ndv=clamp(dot(N,Vd),0.,1.);float fr=pow(1.-ndv,2.2);float kd=max(dot(N,Lk),0.);
  vec3 Vm=normalize(xp.xyz);float cr=0.,bb=0.;
  for(int i=0;i<3;i++){float dd=.05+.08*float(i);vec3 q=(vP-Vm*dd)*2.2+dsd.xyz*7.;
   float c=tB(q*.8,wt).r;cr+=smoothstep(.74,.9,c)*(1.-smoothstep(.9,.97,c))*(1.-.28*float(i));
   float g=tB(q*3.2,wt).b;bb+=smoothstep(.93,.985,g)*(1.-.3*float(i));}
  float deep=clamp(ndv*1.35-.2+(.35-hgt)*.3,0.,1.);
  vec3 base=mix(alb*1.1,xc,deep*.92)*(.7+.6*v.x);
  // the sky caught at grazing angles, and light scattered inside (it glows a little from within)
  vec3 sky=mix(alb,vec3(.92,.98,1.),.5)*fr*1.1;
  float fn=tA(Pm*1.6,wt).g;float frost=xq.y*max((1.-smoothstep(0.,.006+.022*fn,e))*smoothstep(.32,.6,fn),smoothstep(.22,-.12,hgt)*smoothstep(.35,.6,fn));
  vec3 spc;vec3 lt=lights(N,Vd,70.,spc);vec3 lit=amb*(.35+.75*kd)+lt*.8;
  vec3 Hk=normalize(Lk+Vd);float spk=pow(max(dot(N,Hk),0.),60.);
  float gl1=smoothstep(.975,.996,tB(Pm*4.+vec3(0.,0.,floor(dsd.w*2.)),wt).b)*(.3+kd);
  vec3 col=base*(lit+amb*.35)+sky*(amb+lt*.4)+alb*(1.-deep)*.18*amb+(vec3(.75,.92,1.)*cr*.85+vec3(.9,1.,1.)*bb*.6)*(amb+lt*.5)+rimC*fr*pr.y*1.2+(amb+lt)*spk*1.3+spc*1.2+vec3(1.)*gl1*1.6*amb
   +mix(vec3(.8,.9,1.),vec3(1.),fn)*frost*(amb*.85+lt*.6)+emis*pr.z*(cr*1.4+.35*(1.-deep)+bb)+emis*edge*1.5;
  float A=mix(xq.x,1.,max(fr*.9,frost))*pr.w;
  gl_FragColor=vec4(col*A,A);return;}
 // stone and molten stone
 vec4 nb=tA(Pm*.55,wt);vec4 nf=tB(Pm*2.3,wt);vec4 nff=tA(Pm*5.5,wt);
 float n1=nb.r;float n2=nf.g;float gr=nf.b;
 float sv=vP.z*xm.w+n1*.9+vP.x*.45+vP.y*.2;float bi=floor(sv);float bf=fract(sv);float bt=fract(sin(bi*91.7+dsd.x*13.1)*437.58);
 float seam=xm.w>0.?(1.-smoothstep(0.,.07,bf)*smoothstep(1.,.9,bf)):0.;
 N=normalize(N+(vec3(nb.r,nb.g,nf.g)-.5)*bmp*.42+(vec3(nf.r,nf.g,nff.g)-.5)*bmp*.3+(vec3(nff.r,nff.g,nf.b)-.5)*bmp*.18-vec3(0.,0.,seam*.3));
 float ew=dt2.y*(.5+n2);float edg=1.-smoothstep(0.,ew,e);
 float chip=smoothstep(.5,.6,tB(Pm*1.1,wt).g);float notch=edg*chip;float wear=edg*(1.-chip)*(1.-smoothstep(0.,ew*.45,e)*.5);
 float ck=tB(Pm*.42,wt).r;float crk=smoothstep(.66,.86,ck);float crkC=smoothstep(.74,.92,ck);
 float kd=max(dot(N,Lk),0.);vec3 spc;vec3 lt=lights(N,Vd,18.,spc);vec3 lit=amb*(.24+.95*kd*kd+.12*max(N.y,0.))+lt;
 float dm=xm.y*smoothstep(.62,.92,N.z+(n1-.5)*.8)*smoothstep(.4,.66,n2*.8+n1*.4);
 vec3 a=alb*(1.-pr2.z+pr2.z*2.*n1)*(xm.w>0.?mix(.72,1.28,bt):1.)*(.84+.32*n2)*(1.-seam*.5)*(1.-crk*.55);
 a=mix(a,xc*(.8+.4*n2),dm);
 float form=mix(.5,1.2,smoothstep(-.3,.85,N.z));
 float ao=mix(.22,1.,v.x*v.x)*mix(.4,1.,smoothstep(-.06,.32,hgt))*(1.-notch*.7);
 float fr=pow(1.-max(dot(N,Vd),0.),2.5);
 float glw=xm.z*crkC*(.75+.25*sin(dsd.w*3.1+n1*9.));
 vec3 col=a*lit*form*ao+a*wear*kd*amb*.6+spc*pr.x*(.3+a)*(1.-notch)*(1.-dm*.7)+rimC*fr*pr.y*(1.-notch*.6)*ao+emis*(edge*1.5+glw*2.4)+emis*glw*glw*.6;
 if(xm.x>2.5){
  // molten: the crust is cut by seams of white-hot rock, and the face meeting the air is a sheet of plasma
  float mc=tB(Pm*.6+vec3(0.,0.,dsd.w*.05),wt).r;float seamH=smoothstep(.6,.8,mc)*(1.-smoothstep(.9,.98,mc)*.4);
  float fd=dot(normalize(vMn),xp.xyz);float hotF=xp.w*pow(clamp(fd,0.,1.),1.6);float warm=xp.w*smoothstep(-.3,.4,fd);
  col=col*(1.-hotF*.8)+emis*seamH*xm.z*(.5+.8*n1)*(1.4+1.6*warm)+mix(emis,rimC,.35+.65*hotF)*hotF*2.4+emis*glw;}
 gl_FragColor=vec4(col*pr.w,pr.w);}
void main(){
 // pr: spec, rim, vein glow, alpha | pr2: dissolve threshold, heat at the foot, tone variation, clip at the floor
 // dt: detail amount, strata bands per model height, glow in the cracks, moss | dt2: ore glints, chipped edge width, -, - | dsd: seed xyz, time
 if(shadow>.5){float cs=texture2D(nzA,vW.xy/240.).g;if(cs<pr2.x)discard;gl_FragColor=vec4(0.,0.,0.,pr.w);return;}
 if(pr2.w>.5&&vW.z<0.)discard;
 if(xm.x>.5){deepSolid();return;}
 vec3 N=normalize(vN);vec3 Vd=vec3(0.,.8146,.58);
 if(dt.x>0.){
  // detailed stone: every texture lookup is in the rock's own model space, so the grain rides with the rock as it rises and turns
  vec3 Pm=vP+dsd.xyz;vec3 an=abs(normalize(vMn));
  vec2 pq=an.z>.62?Pm.xy:(an.x>an.y?Pm.yz:Pm.xz);
  float crd=texture2D(nzA,pq*.55+dsd.yx).g;if(crd<pr2.x)discard;
  if(dot(N,Vd)<-.03)discard;
  float n1=texture2D(nzA,pq*.5+dsd.xz).r;float n2=texture2D(nzA,pq*1.1+dsd.zy).r;float gr=texture2D(nzB,pq*1.3+dsd.xy).b;
  // strata: bands up the height, bent by the broad noise; each band its own tone, a dark seam between bands
  float sv=Pm.z*dt.y+n1*1.1+(Pm.x+Pm.y)*.35;float bi=floor(sv);float bf=fract(sv);float bt=fract(sin(bi*91.7+dsd.x*13.1)*437.58);
  float seam=1.-smoothstep(.0,.09,bf)*smoothstep(1.,.86,bf);
  // relief: the normal tilts with the noise and drops into each seam
  {vec2 bq=pq*1.2;float b0=texture2D(nzA,bq).r;float bx=texture2D(nzA,bq+vec2(.03,0.)).r;float bz=texture2D(nzA,bq+vec2(0.,.03)).r;
   N=normalize(N+vec3(b0-bx,b0-bz,(b0-bx+b0-bz)*.5)*bmp*1.6*dt.x+vec3(0.,0.,-seam*.25*dt.x));}
  // chipped edges: distance to the facet's real edges (model units); notches bitten out are dark, the worn lip between them catches light
  float e=min(vE.x,min(vE.y,vE.z));float ew=dt2.y*(.5+n2);float edg=1.-smoothstep(0.,ew,e);
  float chip=smoothstep(.5,.6,texture2D(nzB,pq*1.1+dsd.zx).g);float notch=edg*chip;float wear=edg*(1.-chip)*(1.-smoothstep(0.,ew*.45,e)*.5);
  // cracks: thin dark lines, glowing with the class colour when asked
  float ck=texture2D(nzB,pq*.42+dsd.zy*.7).r;float crk=smoothstep(.45,.8,ck);float crkC=smoothstep(.62,.9,ck);
  vec3 Lk=normalize(vec3(-.5,.3,.82));float kd=max(dot(N,Lk),0.);
  vec3 lit=amb*(.16+1.05*kd*kd);vec3 spc=vec3(0.);
  for(int i=0;i<4;i++){vec4 L=lp[i];if(L.w<=0.)continue;vec3 dl=vec3(L.x,L.y/${FSY},L.z)-vW;float d2=dot(dl,dl);vec3 l=dl/sqrt(d2);
   float at=clamp(1.-d2/(L.w*L.w),0.,1.);at*=at;float nd=max(dot(N,l),0.);
   lit+=lc[i]*at*(nd*1.3+.08);vec3 Hh=normalize(l+Vd);spc+=lc[i]*at*pow(max(dot(N,Hh),0.),18.);}
  vec3 a=alb*(1.-pr2.z+pr2.z*2.*n1)*mix(.7,1.3,bt)*(.9+.2*gr)*(1.-seam*.55)*(1.-crk*.6);
  float mo=dt.w*smoothstep(.42,.72,n2+N.z*.4)*smoothstep(.15,.55,N.z);a=mix(a,dmc*(.55+.7*n1),mo);
  // form: tops lit, flanks in shade, the foot and the hollows dark
  float form=mix(.5,1.22,smoothstep(-.25,.8,N.z));
  float ao=mix(.32,1.,smoothstep(0.,.4,v.y))*mix(.6,1.,smoothstep(.12,.55,n1))*(1.-notch*.72);
  float fr=pow(1.-max(dot(N,Vd),0.),2.5);
  float gl=dt.z*crkC*(.75+.25*sin(dsd.w*3.1+n1*9.));
  float vein=smoothstep(.6,.78,texture2D(nzA,pq*.6+dsd.xy).a);
  float foot=smoothstep(.42,0.,v.y);
  float edge=smoothstep(pr2.x+.07,pr2.x,crd)*step(.001,pr2.x);
  float glint=dt2.x*smoothstep(.93,.99,gr)*pow(kd,3.);
  vec3 col=a*lit*form*ao+a*wear*kd*amb*.55+spc*pr.x*(.3+a)*(1.-notch)+vec3(glint)*amb*.9+rimC*fr*pr.y*(1.-notch*.6)+emis*(vein*pr.z+foot*pr2.y+edge*1.5+gl*2.4)+emis*gl*gl*.6;
  gl_FragColor=vec4(col*pr.w,pr.w);return;}
 float cr=texture2D(nzA,vW.xz/240.+vW.y/380.).g;
 if(cr<pr2.x)discard;
 if(dot(N,Vd)<-.03)discard;
 // the facet is rough stone, not glass: the noise field tilts the normal a little
 {vec2 bq=vW.xz/85.+vW.y/130.;float b0=texture2D(nzA,bq).r;float bx=texture2D(nzA,bq+vec2(.06,0.)).r;float bz=texture2D(nzA,bq+vec2(0.,.06)).r;N=normalize(N+vec3(b0-bx,(b0-bx+b0-bz)*.5,b0-bz)*bmp);}
 float nz=texture2D(nzA,vW.xz/170.+vec2(v.x*3.1,vW.y/230.)).r;
 vec3 Lk=normalize(vec3(-.5,.3,.82));
 float kd=max(dot(N,Lk),0.);
 vec3 lit=amb*(.2+.9*kd*kd);vec3 spc=vec3(0.);
 for(int i=0;i<4;i++){vec4 L=lp[i];if(L.w<=0.)continue;vec3 dl=vec3(L.x,L.y/${FSY},L.z)-vW;float d2=dot(dl,dl);vec3 l=dl/sqrt(d2);
  float at=clamp(1.-d2/(L.w*L.w),0.,1.);at*=at;float nd=max(dot(N,l),0.);
  lit+=lc[i]*at*(nd*1.3+.08);vec3 Hh=normalize(l+Vd);spc+=lc[i]*at*pow(max(dot(N,Hh),0.),18.);}
 float fr=pow(1.-max(dot(N,Vd),0.),2.5);
 vec3 a=alb*(1.-pr2.z+pr2.z*2.*nz)*(.82+.36*fract(v.x*7.13))*(.5+.5*smoothstep(-.02,.3,v.y));
 float vein=smoothstep(.6,.78,texture2D(nzA,vW.xz/150.+vW.y/260.).a);
 float foot=smoothstep(.42,0.,v.y);
 float edge=smoothstep(pr2.x+.07,pr2.x,cr)*step(.001,pr2.x);
 vec3 col=a*lit+spc*pr.x*(.3+a)+rimC*fr*pr.y+emis*(vein*pr.z+foot*pr2.y+edge*1.5);
 gl_FragColor=vec4(col*pr.w,pr.w);}`;

// ---------------------------------------------------------------- state
let Ps=null, Us={}, solidVB=null, MESH={};
let Pm=null, Pg=null, Um={}, Ug={}, lathe=null, quadF=null, quadU=null, dyn=null, dynData=null, dynN=0, fsb=null, white=null, nzA=null, nzB=null, HF=null;
const LN=96, LT=10, DYN_MAX=24000;
const IDENT=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);

function prog(vs,fs,attrs){ const mk=(t,src)=>{ const o=gl.createShader(t); gl.shaderSource(o,src); gl.compileShader(o); if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const P=gl.createProgram(); gl.attachShader(P,mk(gl.VERTEX_SHADER,vs)); gl.attachShader(P,mk(gl.FRAGMENT_SHADER,fs)); attrs.forEach((n,i)=>gl.bindAttribLocation(P,i,n)); gl.linkProgram(P);
  if(!gl.getProgramParameter(P,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P)); return P; }
function uni(P,names){ const U={}; for(const n of names) U[n]=gl.getUniformLocation(P,n); return U; }

function init(){ if(typeof gl==='undefined'||!gl||!GLX) return;
  try{
    Pm=prog(VS,FS,['p','uv']); Um=uni(Pm,['M','org','camP','hf','la','lb','lh','tex','nzA','nzB','kind','time','uvT','n1','n2','ch1','ch1b','pr','fd','pw','pm','rv','cA','cB','cC','cM','rk','msk','gn','aw','aw2','nrmT','lit','lamb','llp','llc']);
    try{ Ps=prog(SVS,SFS,['p','n','uv','bc']); Us=uni(Ps,['M','Nm','org','camP','hf','shd','nzA','nzB','alb','amb','emis','rimC','pr','pr2','lp','lc','shadow','bmp','dt','dt2','dsd','dmc','dz','xm','xp','xq','xc']); buildSolids(); }catch(e){ console.error('FX3 solid',e); Ps=null; }
    Pg=prog(GVS,GFS,['p']); Ug=uni(Pg,['alb','nrm','nzA','res','camU','gOff','amb','tint','lp','lc','time','gk','hp']);
    // lathe grid: p = (u around 0..1, t along the profile 0..1, 0), uv = (u, t)
    { const vtx=new Float32Array((LN+1)*(LT+1)*5), idx=new Uint16Array(LN*LT*6); let o=0;
      for(let j=0;j<=LT;j++) for(let i=0;i<=LN;i++){ vtx[o++]=i/LN; vtx[o++]=j/LT; vtx[o++]=0; vtx[o++]=i/LN; vtx[o++]=j/LT; }
      o=0; for(let j=0;j<LT;j++) for(let i=0;i<LN;i++){ const a=j*(LN+1)+i, b=a+1, c=a+LN+1, d=c+1; idx[o++]=a; idx[o++]=b; idx[o++]=c; idx[o++]=c; idx[o++]=b; idx[o++]=d; }
      lathe={vb:gl.createBuffer(),ib:gl.createBuffer(),n:idx.length}; gl.bindBuffer(gl.ARRAY_BUFFER,lathe.vb); gl.bufferData(gl.ARRAY_BUFFER,vtx,gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,lathe.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW); }
    const mkQuad=arr=>{ const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW); return b; };
    // floor quad (local x, y on the floor) and upright quad (local x, height z), uv 0..1 with v=1 at the top / far side
    quadF=mkQuad([-1,-1,0,0,1, 1,-1,0,1,1, -1,1,0,0,0, 1,1,0,1,0]);
    quadU=mkQuad([-1,0,-1,0,0, 1,0,-1,1,0, -1,0,1,0,1, 1,0,1,1,1]);
    dynData=new Float32Array(DYN_MAX*5); dyn=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,dyn); gl.bufferData(gl.ARRAY_BUFFER,dynData.byteLength,gl.DYNAMIC_DRAW);
    fsb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,fsb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),gl.STATIC_DRAW);
    white=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,white); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    // HDR targets when the device can render to and filter half floats
    const hf=gl.getExtension('OES_texture_half_float'), hfl=gl.getExtension('OES_texture_half_float_linear'), cb=gl.getExtension('EXT_color_buffer_half_float')||gl.getExtension('WEBGL_color_buffer_float');
    if(hf&&hfl&&cb&&!/[?&]ldr=1/.test(location.search)){ HF=hf.HALF_FLOAT_OES; const t=F.mkRT(4,4,true); F.hdr=t.hdr; gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); }
    nzA=loadTex('v3_nzA','png',{repeat:true,raw:true}); nzB=loadTex('v3_nzB','png',{repeat:true,raw:true});
    F.gAlb=loadTex('v3_gnd','webp',{repeat:true,raw:true,mip:true}); F.gNrm=loadTex('v3_gnd_n','webp',{repeat:true,raw:true,mip:true});
    F.on=true;
  }catch(e){ console.error('FX3',e); F.on=false; } }

// ---------------------------------------------------------------- solid meshes (flat shaded, a few variants of each kind)
function rng(seed){ let t=(seed*9301+49297)%233280; return ()=>{ t=(t*9301+49297)%233280; return t/233280; }; }
// each vertex also carries its distance to the opposite edge (model units, one component per corner), so the shader knows how far a pixel
// is from the facet's real edges; sk lists corners whose opposite edge is only a split diagonal (never drawn as an edge)
function tri(out,a,b,c,ctr,u,sk){ const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2], vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2]; let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx; const l=Math.hypot(nx,ny,nz)||1; nx/=l; ny/=l; nz/=l;
  const mx=(a[0]+b[0]+c[0])/3-ctr[0], my=(a[1]+b[1]+c[1])/3-ctr[1], mz=(a[2]+b[2]+c[2])/3-ctr[2]; if(nx*mx+ny*my+nz*mz<0){ nx=-nx; ny=-ny; nz=-nz; }
  const P=[a,b,c], ed=i=>{ const p=P[(i+1)%3], q=P[(i+2)%3]; return Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])||1; }, hgt=[0,1,2].map(i=>l/ed(i));
  P.forEach((q,i)=>{ const e=[0,0,0]; e[i]=hgt[i]; if(sk) for(const s of sk) e[s]=9; out.push(q[0],q[1],q[2],nx,ny,nz,u,q[2],e[0],e[1],e[2]); }); }
// a faceted spike: a ring below the floor, a shoulder, a point that leans
function mSpike(seed,sides,rad,sh){ const R=rng(seed), out=[], ctr=[0,0,.4], base=[], mid=[], zs=.5+R()*.2, ax=(R()-.5)*.34, ay=(R()-.5)*.34, top=[ax,ay,1];
  for(let i=0;i<sides;i++){ const a=i/sides*6.2832+R()*.3, r0=rad*(.85+R()*.3), r1=rad*sh*(.8+R()*.4); base.push([Math.cos(a)*r0,Math.sin(a)*r0,-.3]); mid.push([Math.cos(a)*r1+ax*.5,Math.sin(a)*r1+ay*.5,zs*(.9+R()*.2)]); }
  for(let i=0;i<sides;i++){ const j=(i+1)%sides, u=R(); tri(out,base[i],base[j],mid[j],ctr,u,[1]); tri(out,base[i],mid[j],mid[i],ctr,u,[2]); tri(out,mid[i],mid[j],top,ctr,R()); }
  return out; }
// a sheared flagstone standing on edge
function mSlab(seed){ const R=rng(seed), out=[], w=.26+R()*.12, t=.07+R()*.05, h2=.6+R()*.28, sk=(R()-.5)*.3, ctr=[0,0,.35], P=(x,y,z)=>[x+sk*z,y,z];
  const f=[P(-w,-t,-.3),P(w,-t,-.3),P(w*.9,-t*.8,h2),P(-w*.8,-t*.8,1)], b=[P(-w,t,-.3),P(w,t,-.3),P(w*.9,t*.8,h2),P(-w*.8,t*.8,1)], qd=(a,b2,c,d)=>{ const u=R(); tri(out,a,b2,c,ctr,u,[1]); tri(out,a,c,d,ctr,u,[2]); };
  qd(f[0],f[1],f[2],f[3]); qd(b[1],b[0],b[3],b[2]); qd(f[1],b[1],b[2],f[2]); qd(b[0],f[0],f[3],b[3]); qd(f[3],f[2],b[2],b[3]); return out; }
// a boulder: a knocked-about icosahedron
function mBoulder(seed){ const R=rng(seed), out=[], t=1.618, ctr=[0,0,.4], V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(q=>{ const k=.5*(.8+R()*.4)/1.902; return [q[0]*k*1.08,q[1]*k*.92,q[2]*k*.86+.4]; }),
    Fc=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  for(const f of Fc) tri(out,V[f[0]],V[f[1]],V[f[2]],ctr,R()); return out; }
// a thin jagged plate of volcanic glass
function mPlate(seed){ const R=rng(seed), out=[], w=.42+R()*.14, t=.035+R()*.03, sk=(R()-.5)*.3, ctr=[0,0,.3], O=[[-w,-.3],[w,-.3],[w*(.7+R()*.3),.35+R()*.25],[w*(R()*.4-.1),.75+R()*.25],[-w*(.5+R()*.4),.5+R()*.3]].map(q=>[q[0]+sk*q[1],q[1]]), n=O.length;
  for(let i=1;i<n-1;i++){ const u=R(), s1=[...(i>1?[2]:[]),...(i+1<n-1?[1]:[])], s2=[...(i>1?[1]:[]),...(i+1<n-1?[2]:[])]; tri(out,[O[0][0],-t,O[0][1]],[O[i][0],-t,O[i][1]],[O[i+1][0],-t,O[i+1][1]],ctr,u,s1); tri(out,[O[0][0],t,O[0][1]],[O[i+1][0],t,O[i+1][1]],[O[i][0],t,O[i][1]],ctr,u,s2); }
  for(let i=1;i<n;i++){ const j=(i+1)%n, u=R(), a=[O[i][0],-t,O[i][1]], b=[O[j][0],-t,O[j][1]], c=[O[j][0],t,O[j][1]], d=[O[i][0],t,O[i][1]]; tri(out,a,b,c,ctr,u,[1]); tri(out,a,c,d,ctr,u,[2]); }
  return out; }
// a rock: a subdivided, knocked-about sphere with a flattened bed, so it has many facets of different sizes and no ball silhouette
function mRock(seed,flat){ const R=rng(seed), t=1.618, ctr=[0,0,.42], out=[];
  let V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(q=>{ const l=Math.hypot(...q); return q.map(c=>c/l); });
  let Fc=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  const mid={}, mp=(a,b)=>{ const k=a<b?a+'_'+b:b+'_'+a; if(mid[k]!=null) return mid[k]; const p=[(V[a][0]+V[b][0])/2,(V[a][1]+V[b][1])/2,(V[a][2]+V[b][2])/2], l=Math.hypot(...p); V.push(p.map(c=>c/l)); return mid[k]=V.length-1; };
  const F2=[]; for(const [a,b,c] of Fc){ const ab=mp(a,b), bc=mp(b,c), ca=mp(c,a); F2.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]); }
  // a few big planar cuts (the faces of a broken stone) and lumpy noise on top
  const cuts=[]; for(let i=0;i<5;i++){ const a=R()*6.283, b=(R()-.3)*1.6; cuts.push([Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b),.62+R()*.3]); }
  V=V.map(q=>{ let r=.86+R()*.22; for(const c of cuts){ const d=q[0]*c[0]+q[1]*c[1]+q[2]*c[2]; if(d*r>c[3]) r=c[3]/d; } return [q[0]*r*.5*(1.1+R()*.1),q[1]*r*.5*(.85+R()*.1),Math.max(q[2]*r*.5*.9,-flat)]; });
  const zmin=Math.min(...V.map(q=>q[2])), zmax=Math.max(...V.map(q=>q[2])), sz=1.3/(zmax-zmin); V=V.map(q=>[q[0]*sz,q[1]*sz,(q[2]-zmin)*sz-.3]);
  // edges between two faces of the same cut are not edges: tell the shader to skip them
  const nf=f=>{ const a=V[f[0]], b=V[f[1]], c=V[f[2]], u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]], n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]], l=Math.hypot(...n)||1; return n.map(x=>x/l); }, FN=F2.map(nf), EM={};
  F2.forEach((f,fi)=>{ for(let i=0;i<3;i++){ const a=f[(i+1)%3], b=f[(i+2)%3], k=a<b?a+'_'+b:b+'_'+a; (EM[k]=EM[k]||[]).push(fi); } });
  F2.forEach((f,fi)=>{ const sk=[]; for(let i=0;i<3;i++){ const a=f[(i+1)%3], b=f[(i+2)%3], k=a<b?a+'_'+b:b+'_'+a, o=EM[k].find(x=>x!==fi); if(o!=null){ const q=FN[o], m=FN[fi]; if(Math.abs(q[0]*m[0]+q[1]*m[1]+q[2]*m[2])>.975) sk.push(i); } } tri(out,V[f[0]],V[f[1]],V[f[2]],ctr,R(),sk); });
  return out; }
// a crag: a leaning stone column in three tiers with a broken top
function mCrag(seed,sides){ const R=rng(seed), out=[], ctr=[0,0,.45], ax=(R()-.5)*.22, ay=(R()-.5)*.22, tiers=[-.3,.25,.62], rad=[.27,.23,.17], rings=tiers.map((z,k)=>{ const ring=[]; for(let i=0;i<sides;i++){ const a=i/sides*6.2832+R()*.35, r=rad[k]*(.78+R()*.4); ring.push([Math.cos(a)*r+ax*(z+.3),Math.sin(a)*r+ay*(z+.3),z+(R()-.5)*.08]); } return ring; }),
    top=[]; for(let i=0;i<sides;i++){ const p=rings[2][i]; top.push([p[0]*.7+ax*.4,p[1]*.7+ay*.4,.82+R()*.22]); } rings.push(top);
  for(let k=0;k<3;k++) for(let i=0;i<sides;i++){ const j=(i+1)%sides, a=rings[k][i], b=rings[k][j], c=rings[k+1][j], d=rings[k+1][i], u=R(); tri(out,a,b,c,ctr,u,[1]); tri(out,a,c,d,ctr,u,[2]); }
  const tc=[ax*.5,ay*.5,1]; for(let i=0;i<sides;i++){ const j=(i+1)%sides; tri(out,top[i],top[j],tc,ctr,R()); }
  return out; }
// ---------------------------------------------------------------- kit update 10: real stone and ice (new kinds; the meshes above are untouched)
// 3D value noise for shaping meshes once at load
function vnoise(seed){ const h=(i,j,k)=>{ let n=(Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(k,1274126177)+Math.imul(seed,1442695041))|0; n=Math.imul(n^(n>>>13),1274126177); n^=n>>>16; return (n>>>0)/4294967296; }, sm=t=>t*t*(3-2*t), L=(a,b,t)=>a+(b-a)*t;
  return (x,y,z)=>{ const i=Math.floor(x), j=Math.floor(y), k=Math.floor(z), u=sm(x-i), v=sm(y-j), w=sm(z-k);
    return L(L(L(h(i,j,k),h(i+1,j,k),u),L(h(i,j+1,k),h(i+1,j+1,k),u),v),L(L(h(i,j,k+1),h(i+1,j,k+1),u),L(h(i,j+1,k+1),h(i+1,j+1,k+1),u),v),w); }; }
function ico(lv){ const t=1.618; let V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(q=>{ const l=Math.hypot(...q); return q.map(c=>c/l); });
  let Fc=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  for(let s=0;s<lv;s++){ const mid={}, mp=(a,b)=>{ const k=a<b?a+'_'+b:b+'_'+a; if(mid[k]!=null) return mid[k]; const p=[(V[a][0]+V[b][0])/2,(V[a][1]+V[b][1])/2,(V[a][2]+V[b][2])/2], l=Math.hypot(...p); V.push(p.map(c=>c/l)); return mid[k]=V.length-1; };
    const F2=[]; for(const [a,b,c] of Fc){ const ab=mp(a,b), bc=mp(b,c), ca=mp(c,a); F2.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]); } Fc=F2; }
  return {V,F:Fc}; }
// STONE: an icosphere pushed about by several octaves of noise, bitten by hollows, stacked into ledges (strata) when asked, and split by
//  planar cleaves (the faces of a broken stone stay flat and meet the rest at a real edge). Smooth normals on the weathered skin, flat on the cleaves,
//  a baked cavity term in uv.x for the hollows. st: {sx,sy,sz shape, amp, freq, dents, dr (dent size), dd (dent depth), cuts, cf:[lo,hi] (how deep each cleave bites,
//  as a fraction of the support), cutB (how far the cleaves may tilt off vertical), layers, lsh (ledge shift), ridge}
function mStone(seed,st){ const R=rng(seed), nz=vnoise(seed), {V,F:Fc}=ico(st.lv??3), fq=st.freq||1.6, amp=st.amp??.16;
  const fb=(x,y,z)=>{ let s=0,a=.5,f=1; for(let i=0;i<4;i++){ s+=a*nz(x*f+i*17.3,y*f+i*5.1,z*f+i*9.7); a*=.5; f*=2.03; } return s; };
  const dents=[]; for(let i=0;i<(st.dents||0);i++){ const a=R()*6.283, b=(R()-.35)*1.6; dents.push([Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos((st.dr||.42)*(.6+R()*.8)),(st.dd||.12)*(.6+R()*.7)]); }
  const AX=.82+R()*.36, AY=.82+R()*.36, SH=[(R()-.5)*(st.lean??.4),(R()-.5)*(st.lean??.4)*.6], lay=st.layers||0, LS=[]; for(let i=0;i<=lay;i++) LS.push([.62+R()*.5,(R()-.5)*(st.lsh||.12),(R()-.5)*(st.lsh||.12)]);
  const P=V.map(q=>{ let r=1+amp*(fb(q[0]*fq+3,q[1]*fq,q[2]*fq)-.5)*2.4+(st.lump??.22)*(nz(q[0]*.9+11,q[1]*.9,q[2]*.9)-.5)*2+amp*(st.ridge??.4)*(.5-Math.abs(nz(q[0]*fq*3.1,q[1]*fq*3.1+7,q[2]*fq*3.1)*2-1));
    for(const d of dents){ const c=q[0]*d[0]+q[1]*d[1]+q[2]*d[2]; if(c>d[3]){ const u=(c-d[3])/(1-d[3]); r-=d[4]*Math.sin(Math.min(1,u*1.7)*1.5708); } }
    const p=[q[0]*r*st.sx*AX,q[1]*r*st.sy*AY,q[2]*r*st.sz]; p[0]+=SH[0]*(p[2]+st.sz); p[1]+=SH[1]*(p[2]+st.sz);
    if(lay){ const zz=(p[2]/st.sz+1)/2, li=Math.min(lay,Math.max(0,Math.floor(zz*lay+(nz(q[0]*2,q[1]*2,5)-.5)*.5))), L=LS[li]; p[0]=p[0]*L[0]+L[1]; p[1]=p[1]*L[0]+L[2]; }
    return p; });
  // cleaves: project everything beyond the plane onto it
  const cuts=[]; for(let i=0;i<(st.cuts||0);i++){ const a=R()*6.283, b=(R()-.3)*(st.cutB??1.3), n=[Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b)], cf=st.cf||[.6,.85];
    let s=-1e9; for(const p of P) s=Math.max(s,p[0]*n[0]+p[1]*n[1]+p[2]*n[2]); const d=s*(cf[0]+R()*(cf[1]-cf[0])); cuts.push({n,d});
    for(const p of P){ const t=p[0]*n[0]+p[1]*n[1]+p[2]*n[2]; if(t>d){ p[0]-=(t-d)*n[0]; p[1]-=(t-d)*n[1]; p[2]-=(t-d)*n[2]; } } }
  let zmin=1e9, zmax=-1e9; for(const p of P){ zmin=Math.min(zmin,p[2]); zmax=Math.max(zmax,p[2]); } const k=1.3/(zmax-zmin); for(const p of P){ p[0]*=k; p[1]*=k; p[2]=(p[2]-zmin)*k-.3; } for(const c of cuts) c.d=c.d*k-(zmin*k+.3)*c.n[2];
  // which faces lie on a cleave
  const FC=Fc.map(f=>{ for(let ci=cuts.length-1;ci>=0;ci--){ const c=cuts[ci]; if(f.every(i=>Math.abs(P[i][0]*c.n[0]+P[i][1]*c.n[1]+P[i][2]*c.n[2]-c.d)<.004)) return ci; } return -1; });
  const ctr=[0,0,.35], FN=Fc.map(f=>{ const a=P[f[0]], b=P[f[1]], c=P[f[2]], u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]]; let n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]; const m=[(a[0]+b[0]+c[0])/3-ctr[0],(a[1]+b[1]+c[1])/3-ctr[1],(a[2]+b[2]+c[2])/3-ctr[2]]; if(n[0]*m[0]+n[1]*m[1]+n[2]*m[2]<0) n=n.map(x=>-x); return n; });
  // smooth normals from the weathered faces only (so a cleave keeps a crisp edge), and the cavity term from the umbrella operator
  const VN=P.map(()=>[0,0,0]), VA=P.map(()=>[0,0,0]), NB=P.map(()=>new Set());
  Fc.forEach((f,fi)=>{ const n=FN[fi]; for(const i of f){ const T=FC[fi]<0?VN:VA; T[i][0]+=n[0]; T[i][1]+=n[1]; T[i][2]+=n[2]; } for(let j=0;j<3;j++){ NB[f[j]].add(f[(j+1)%3]); NB[f[j]].add(f[(j+2)%3]); } });
  const nrm=a=>{ const l=Math.hypot(...a)||1; return a.map(x=>x/l); }; const VS=VN.map((n,i)=>Math.hypot(...n)>1e-6?nrm(n):nrm(VA[i]));
  let AO=P.map((p,i)=>{ let ax=0,ay=0,az=0,el=0; for(const j of NB[i]){ ax+=P[j][0]; ay+=P[j][1]; az+=P[j][2]; el+=Math.hypot(P[j][0]-p[0],P[j][1]-p[1],P[j][2]-p[2]); } const n=NB[i].size||1, l=[ax/n-p[0],ay/n-p[1],az/n-p[2]], c=(l[0]*VS[i][0]+l[1]*VS[i][1]+l[2]*VS[i][2])/((el/n)||1); return 1-Math.min(.75,Math.max(0,c*2.2)); });
  for(let s=0;s<2;s++) AO=AO.map((a,i)=>{ let t=a; for(const j of NB[i]) t+=AO[j]; return t/(NB[i].size+1); });
  // real edges: where a cleave meets the skin or another cleave
  const EM={}; Fc.forEach((f,fi)=>{ for(let j=0;j<3;j++){ const a=f[(j+1)%3], b=f[(j+2)%3], kk=a<b?a+'_'+b:b+'_'+a; (EM[kk]=EM[kk]||[]).push(fi); } });
  const out=[]; Fc.forEach((f,fi)=>{ const pl=FC[fi], n=FN[fi], nl=nrm(n), A=f.map(i=>P[i]), area2=Math.hypot(...n)||1, ed=j=>{ const p=A[(j+1)%3], q=A[(j+2)%3]; return Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])||1; };
    const real=[0,1,2].map(j=>{ const a=f[(j+1)%3], b=f[(j+2)%3], kk=a<b?a+'_'+b:b+'_'+a, o=EM[kk].find(x=>x!==fi); return o!=null&&FC[o]!==pl; });
    f.forEach((vi,j)=>{ const nn=pl>=0?cuts[pl].n:VS[vi], e=[9,9,9]; for(let q=0;q<3;q++) if(real[q]) e[q]=q===j?area2/ed(q):0; out.push(P[vi][0],P[vi][1],P[vi][2],nn[0],nn[1],nn[2],AO[vi],P[vi][2],e[0],e[1],e[2]); }); });
  return out; }
// ICE: a faceted crystal - an irregular prism (each side its own width), a shoulder ring, and a point or a chisel. Flat facets.
//  type 0 hex column, 1 chisel-topped, 2 thin blade, 3 stubby with a two-tier point
function mIce(seed,type){ const R=rng(seed), out=[], ctr=[0,0,.35], n=[6,5,4,7][type], rad=[.2,.21,.25,.25][type], sy=type===2?.42:1, tw=(R()-.5)*.5, zb=[.6,.66,.55,.42][type]+R()*.08, ax=(R()-.5)*.08, ay=(R()-.5)*.08;
  const ring=(z,k)=>{ const r=[]; for(let i=0;i<n;i++){ const a=i/n*6.2832+tw*z+(R()-.5)*.25, rr=rad*k*(.72+R()*.5); r.push([Math.cos(a)*rr+ax*(z+.3),Math.sin(a)*rr*sy+ay*(z+.3),z+(R()-.5)*.04]); } return r; };
  const rs=[ring(-.3,1.02),ring(.12+R()*.1,1.08),ring(zb,.94)];
  if(type===3) rs.push(ring(zb+.2,.55));
  const qd=(a,b,c,d)=>{ const u=R(); tri(out,a,b,c,ctr,u,[1]); tri(out,a,c,d,ctr,u,[2]); };
  for(let k=0;k<rs.length-1;k++) for(let i=0;i<n;i++){ const j=(i+1)%n; qd(rs[k][i],rs[k][j],rs[k+1][j],rs[k+1][i]); }
  const top=rs[rs.length-1], tx=ax*1.3+(R()-.5)*.06, ty=ay*1.3+(R()-.5)*.06;
  if(type===1){ const i0=(R()*n)|0, A=[tx-.05,ty,.92+R()*.08], B=[tx+.05,ty,.84+R()*.06]; for(let i=0;i<n;i++){ const j=(i+1)%n, P=(i-i0+n)%n<n/2?A:B; tri(out,top[i],top[j],P,ctr,R()); } tri(out,top[i0],A,B,ctr,R()); tri(out,top[(i0+Math.floor(n/2))%n],B,A,ctr,R()); }
  else { const ap=[tx,ty,1]; for(let i=0;i<n;i++) tri(out,top[i],top[(i+1)%n],ap,ctr,R()); }
  return out; }
// ICE SHARD: a small broken splinter (a bipyramid with an uneven waist) for what flies when ice breaks
function mShard(seed){ const R=rng(seed), out=[], ctr=[0,0,.35], n=3+((R()*2)|0), w=[]; for(let i=0;i<n;i++){ const a=i/n*6.2832+R()*.6, r=.12+R()*.16; w.push([Math.cos(a)*r,Math.sin(a)*r*(.5+R()*.5),.3+R()*.15]); }
  const T=[(R()-.5)*.15,(R()-.5)*.1,1], B=[(R()-.5)*.1,(R()-.5)*.1,-.3]; for(let i=0;i<n;i++){ const j=(i+1)%n; tri(out,w[i],w[j],T,ctr,R()); tri(out,w[j],w[i],B,ctr,R()); } return out; }
const STONE={stone:{sx:1,sy:.85,sz:.85,amp:.17,dents:3,dd:.16,cuts:6,cf:[.38,.7],cutB:1},cobble:{sx:1,sy:.86,sz:.66,amp:.08,lump:.12,freq:1.2,dents:2,dd:.07,cuts:1,cf:[.78,.9],ridge:.15,lean:.2},
  shard:{sx:.62,sy:.44,sz:1.3,amp:.1,lump:.1,dents:1,cuts:8,cf:[.3,.62],cutB:.7,lean:.6},flag:{sx:1.15,sy:.95,sz:.55,amp:.06,lump:.12,dents:1,cuts:3,cf:[.5,.78],layers:5,lsh:.3,lean:.25},
  meteor:{sx:1,sy:.95,sz:.95,amp:.13,lump:.12,dents:9,dr:.36,dd:.19,cuts:2,cf:[.66,.85],freq:1.9,lean:0}};
function buildSolids(){ const all=[]; MESH={}; const add=(k,arr)=>{ (MESH[k]=MESH[k]||[]).push([all.length/11,arr.length/11]); for(const x of arr) all.push(x); };
  for(let i=0;i<4;i++){ add('spike',mSpike(11+i*7,5+(i&1),.3,.62)); add('crystal',mSpike(101+i*5,4+(i&1),.13,.85)); add('slab',mSlab(31+i*3)); add('boulder',mBoulder(57+i*9)); add('plate',mPlate(73+i*11)); add('rock',mRock(201+i*13,.1+.08*i)); add('crag',mCrag(307+i*17,6+(i&1)*2)); }
  solidVB=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,solidVB); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(all),gl.STATIC_DRAW); }
// kit update 10: the new kinds live in their own buffer, built the first time one is asked for (about 0.1 s), so loading and every older
// effect stay exactly as they were. Call FX3.prepDeep() early (e.g. when a run starts) to take that cost before it is needed.
let deepVB=null; const DEEPK={stone:1,cobble:1,shard:1,flag:1,meteor:3,ice:2,iceshard:2};
F.prepDeep=()=>{ if(deepVB||!Ps) return; const all=[], add=(k,arr)=>{ (MESH[k]=MESH[k]||[]).push([all.length/11,arr.length/11]); for(const x of arr) all.push(x); };
  for(const k in STONE) for(let i=0;i<4;i++) add(k,mStone(401+i*29+k.length*7,STONE[k]));
  for(let i=0;i<4;i++){ add('ice',mIce(503+i*31,i)); add('iceshard',mShard(607+i*13)); }
  for(const k in DEEPK) MESH[k].deep=DEEPK[k];
  const prev=gl.getParameter(gl.ARRAY_BUFFER_BINDING); deepVB=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,deepVB); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(all),gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER,prev); curVB=null; };
// F.solid(kind, variant, x, y, z, {s | M, rx, ry, rz, alb, emis, rimC, spec, rim, vein, heat, tone, ero, a, clip, shadow:[dx,dy,alpha], ord})
//   kind: spike | crystal | slab | boulder | plate | rock (many-faceted broken stone) | crag (leaning stone column). The model is 1 tall with its foot .3 below 0 (hidden by the floor unless clip:0).
//   detail (kit update 9): {detail:1, strata (bands per height, 6), glow (light in the cracks, emis colour, 0..2), moss:'#rrggbb', mossK, ore (glints 0..1), edge (chipped edge width, .05), seed}
//   shadow: how far the shadow slides per unit of height, in floor units (true depth), and its darkness.
const SOLID={layer:'o',ord:0};
F.solids=()=>!!Ps;
F.solid=(kind,vi,x,y,z,o={})=>{ if(F.on&&Ps&&!MESH[kind]&&DEEPK[kind]) F.prepDeep(); if(!F.on||!Ps||!MESH[kind]) return null; const r=MESH[kind][(vi|0)%MESH[kind].length], M=o.M||F.xf({sx:o.sx??o.s??100,sy:o.sy??o.s??100,sz:o.sz??o.s??100,rx:o.rx||0,ry:o.ry||0,rz:o.rz||0});
  if(o.shadow&&F.ground&&!F.low) F.q.push({geo:'solid',mat:SOLID,org:[x,y,z||0],M,first:r[0],count:r[1],ov:o,L:0,ord:-5,sh:1,kd:kind});
  const q={geo:'solid',mat:SOLID,org:[x,y,z||0],M,first:r[0],count:r[1],ov:o,L:1,ord:o.ord??0,sh:0,kd:kind}; if(MESH[kind].deep) q.dp=MESH[kind].deep; F.q.push(q); return q; };

// a render target; half float when asked for and available. Whether a format can be drawn into is asked of the GPU
// once per format: checkFramebufferStatus waits for the GPU (30~50ms when a resolution change remakes the targets mid-fight)
const rtOk={};
F.mkRT=(w,h,hdr)=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); const type=hdr&&HF?HF:gl.UNSIGNED_BYTE; gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,type,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
  let ok=rtOk[type]??(rtOk[type]=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE); gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  if(!ok&&type!==gl.UNSIGNED_BYTE){ gl.deleteTexture(t); gl.deleteFramebuffer(f); return F.mkRT(w,h,false); }
  return {t,f,w,h,hdr:type!==gl.UNSIGNED_BYTE}; };

// ---------------------------------------------------------------- textures
// assets/<name>.<ext>; raw = data texture (no premultiply), repeat needs a power-of-two image
function loadTex(name,ext,o={}){ const s={im:new Image(),ok:false,t:null,o,name}; s.im.onload=()=>{ s.ok=true; }; s.im.onerror=()=>{ s.bad=true; }; s.im.src='assets/'+name+'.'+ext+'?v='+(typeof ASSET_V!=='undefined'?ASSET_V:'')+'3'; return s; }
function glTex(s){ if(!s) return white; if(s.t) return s.t; if(!s.ok) return null;
  // always create on unit 0: mid-pass the active unit is one of the noise atlases, and binding there would replace it for the frame
  gl.activeTexture(gl.TEXTURE0); const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); if(s.o.raw){ gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE); }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,s.im);
  if(s.o.raw){ gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.BROWSER_DEFAULT_WEBGL); }
  const pot=v=>(v&(v-1))===0, rep=s.o.repeat&&pot(s.im.naturalWidth)&&pot(s.im.naturalHeight);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  if(s.o.mip&&rep){ gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); } else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,rep?gl.REPEAT:gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,rep?gl.REPEAT:gl.CLAMP_TO_EDGE);
  s.t=t; return t; }
// named effect texture (cached). o: {ext, repeat, raw}
F.img=(name,o={})=>F.tex[name]||(F.tex[name]=loadTex(name,o.ext||'webp',o));
F.ready=name=>{ const s=F.tex[name]; return !!(s&&s.ok); };

// ---------------------------------------------------------------- materials
const rgbC={}; function rgb(h){ if(typeof h!=='string') return h; return rgbC[h]||(rgbC[h]=[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255]); }
F.rgb=rgb;
// channel names of the two noise atlases
const CH={fbm:[1,0,0,0, 0,0,0,0],billow:[0,1,0,0, 0,0,0,0],streak:[0,0,1,0, 0,0,0,0],veins:[0,0,0,1, 0,0,0,0],crack:[0,0,0,0, 1,0,0,0],cells:[0,0,0,0, 0,1,0,0],grain:[0,0,0,0, 0,0,1,0],wisp:[0,0,0,0, 0,0,0,1]};
const DEF={kind:0,tex:null,msk:[0,1,0,0],uvT:[1,1,0,0],n1:[1,1,0,0],n2:[1,1,0,0],nz:'fbm',dist:0,mdist:1,nk:1,ero:.1,soft:.2,fd:[0,0,0,0],pw:1,gain:1,bgain:1,op:0,a:1,pm:[0,1,.06,0],rv:[0,.1,0,.1],
  cA:[0,0,0],cB:[1,1,1],cC:[1,1,1],rk:[.35,.8],layer:'o',ord:0,nrm:null,lit:0,lspec:.6};
// F.mat({...}): a material is a plain parameter set; colours may be '#rrggbb'
F.mat=o=>{ const m={...DEF,...o}; m.cA=rgb(m.cA); m.cB=rgb(m.cB); m.cC=rgb(m.cC); m.cM=m.cM?rgb(m.cM):null; if(typeof m.tex==='string') m.tex=F.img(m.tex,m.texO||{}); if(typeof m.nrm==='string') m.nrm=F.img(m.nrm,{raw:true}); if(typeof m.nz==='string') m.nz=CH[m.nz]||CH.fbm; return m; };

// ---------------------------------------------------------------- transforms
// scale, then tilt about x (lean away from the camera), about y (roll), then turn about the vertical axis
F.xf=(o={})=>{ const sx=o.sx??o.s??1, sy=o.sy??o.s??1, sz=o.sz??o.s??1, rx=o.rx||0, ry=o.ry||0, rz=o.rz||0;
  const cx=Math.cos(rx), s1=Math.sin(rx), cy=Math.cos(ry), s2=Math.sin(ry), cz=Math.cos(rz), s3=Math.sin(rz);
  // R = Rz * Ry * Rx
  const r00=cz*cy, r01=cz*s2*s1-s3*cx, r02=cz*s2*cx+s3*s1, r10=s3*cy, r11=s3*s2*s1+cz*cx, r12=s3*s2*cx-cz*s1, r20=-s2, r21=cy*s1, r22=cy*cx;
  return new Float32Array([r00*sx,r10*sx,r20*sx,0, r01*sy,r11*sy,r21*sy,0, r02*sz,r12*sz,r22*sz,0, o.tx||0,o.ty||0,o.tz||0,1]); };

// the same in view order: turn about the vertical axis first (rz), then roll about the screen's depth axis (ry), then lean about
// the screen's horizontal axis (rx). lean<0 raises the far side toward the camera (a floor shape reads fuller); +0.53 is edge-on.
F.xfw=(o={})=>{ const sx=o.sx??o.s??1, sy=o.sy??o.s??1, sz=o.sz??o.s??1, a=o.rx||0, b=o.ry||0, c=o.rz||0, cx=Math.cos(a), s1=Math.sin(a), cy=Math.cos(b), s2=Math.sin(b), cz=Math.cos(c), s3=Math.sin(c);
  const r00=cy*cz, r01=-cy*s3, r02=s2, r10=cx*s3+s1*s2*cz, r11=cx*cz-s1*s2*s3, r12=-s1*cy, r20=s1*s3-cx*s2*cz, r21=s1*cz+cx*s2*s3, r22=cx*cy;
  return new Float32Array([r00*sx,r10*sx,r20*sx,0, r01*sy,r11*sy,r21*sy,0, r02*sz,r12*sz,r22*sz,0, o.tx||0,o.ty||0,o.tz||0,1]); };

// ---------------------------------------------------------------- submission (immediate: call every frame the thing is alive)
function sub(geo,mat,x,y,z,o){ if(!F.on) return null; const q={geo,mat,org:[x,y,z||0],M:o.M||IDENT,la:o.la||null,lb:o.lb||null,first:o.first||0,count:o.count||0,ov:o,L:(o.layer||mat.layer)==='g'?0:(o.layer||mat.layer)==='d'?2:1,ord:o.ord??mat.ord}; F.q.push(q); return q; }
// a surface of revolution about the vertical axis at (x, floor y, height z):
//   r0,r1 radius at the two ends of the profile, h0,h1 heights; a0,a1 the arc in radians (default the full turn); dome:true bends it into a cap
//   flat ring: h0=h1=0 | pillar: r0=r1 | cone / funnel: r0!=r1 with height | tilted slash arc: a flat ring with o.M=F.xf({rx,ry,rz})
F.lathe=(mat,x,y,z,o={})=>sub('lathe',mat,x,y,z,{...o,la:[o.r0??0,o.r1??100,o.h0||0,o.h1||0],lb:[o.a0||0,o.a1??6.2831853,o.dome?1:0,1]});
F.ring=(mat,x,y,r0,r1,o={})=>F.lathe(mat,x,y,o.z||0,{...o,r0,r1});
// a quad lying on the floor (half sizes rx, ry in floor units, turned by rot) / an upright quad facing the camera (half sizes hw, hh, centre height z)
F.quad=(mat,x,y,rx,ry,rot=0,o={})=>sub('quadF',mat,x,y,o.z||0,{...o,M:o.M||F.xf({sx:rx,sy:ry??rx,rz:rot})});
F.bill=(mat,x,y,z,hw,hh,rot=0,o={})=>sub('quadU',mat,x,y,z,{...o,M:o.M||F.xf({sx:hw,sz:hh,ry:rot})});
// a ribbon through world points [{x,y,z,w}] that always faces the camera (w = half width; u runs 0..1 along it, or by distance / o.ulen)
const NOLB=[0,0,0,0];
F.ribbon=(mat,pts,o={})=>{ if(!F.on||pts.length<2||dynN+pts.length*2>DYN_MAX) return null; const first=dynN, n=pts.length, x0=pts[0].x, y0=pts[0].y; let len=0; const L=[0];
  for(let i=1;i<n;i++){ len+=Math.hypot(pts[i].x-pts[i-1].x,(pts[i].y-(pts[i].z||0))-(pts[i-1].y-(pts[i-1].z||0))); L.push(len); }
  for(let i=0;i<n;i++){ const a=pts[Math.max(0,i-1)], b=pts[Math.min(n-1,i+1)], p=pts[i], dx=b.x-a.x, dy=(b.y-(b.z||0))-(a.y-(a.z||0)), l=Math.hypot(dx,dy)||1, w=p.w??o.w??20, nx=-dy/l*w, ny=dx/l*w, sx=p.x-x0, sy=p.y-(p.z||0)-y0, u=o.ulen?L[i]/o.ulen:L[i]/(len||1);
    let k=dynN*5; dynData[k]=sx+nx; dynData[k+1]=(sy+ny)/FSY; dynData[k+2]=0; dynData[k+3]=u; dynData[k+4]=1; dynN++; k=dynN*5; dynData[k]=sx-nx; dynData[k+1]=(sy-ny)/FSY; dynData[k+2]=0; dynData[k+3]=u; dynData[k+4]=0; dynN++; }
  return sub('dyn',mat,x0,y0,0,{...o,lb:NOLB,first,count:n*2}); };
// a wall standing on a floor path [{x,y,h}] (h = height there, default o.h), from height z0; u along the base, v 0 at the floor .. 1 at the top
F.wall=(mat,pts,o={})=>{ if(!F.on||pts.length<2||dynN+pts.length*2>DYN_MAX) return null; const first=dynN, n=pts.length, x0=pts[0].x, y0=pts[0].y, z0=o.z0||0; let len=0; const L=[0];
  for(let i=1;i<n;i++){ len+=Math.hypot(pts[i].x-pts[i-1].x,(pts[i].y-pts[i-1].y)/FSY); L.push(len); }
  for(let i=0;i<n;i++){ const p=pts[i], u=o.ulen?L[i]/o.ulen:L[i]/(len||1), sx=p.x-x0, sy=(p.y-y0)/FSY, h=p.h??o.h??300;
    let k=dynN*5; dynData[k]=sx; dynData[k+1]=sy; dynData[k+2]=z0+h; dynData[k+3]=u; dynData[k+4]=1; dynN++; k=dynN*5; dynData[k]=sx; dynData[k+1]=sy; dynData[k+2]=z0; dynData[k+3]=u; dynData[k+4]=0; dynN++; }
  return sub('dyn',mat,x0,y0,0,{...o,lb:NOLB,first,count:n*2}); };

// ---------------------------------------------------------------- frame
let cur=null, litOn=0;
function bindGeo(geo){ if(cur===geo) return; cur=geo; const b=geo==='lathe'?lathe.vb:geo==='quadF'?quadF:geo==='quadU'?quadU:dyn; gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0); gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12); if(geo==='lathe') gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,lathe.ib); }
const v4=(u,a)=>gl.uniform4f(u,a[0],a[1],a[2],a[3]);
function drawOne(q){ const m=q.mat, o=q.ov; let t=m.tex?glTex(m.tex):white; if(!t) return;
  bindGeo(q.geo); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,t);
  gl.uniformMatrix4fv(Um.M,false,q.M); gl.uniform3f(Um.org,q.org[0],q.org[1],q.org[2]); v4(Um.la,q.la||NOLB); v4(Um.lb,q.lb||NOLB); { const lh=q.ov.lh; gl.uniform2f(Um.lh,lh?lh[0]:1,lh?lh[1]:1); }
  gl.uniform1f(Um.kind,q.L===2?1:m.kind); gl.uniform1f(Um.time,(o.time??RT)+(o.t0||0));
  const uvT=o.uvT||m.uvT, n1=o.n1||m.n1, n2=o.n2||m.n2, fd=o.fd||m.fd, pm=o.pm||m.pm, rv=o.rv||m.rv, rk=o.rk||m.rk, nz=m.nz;
  v4(Um.uvT,uvT); v4(Um.n1,n1); v4(Um.n2,n2); gl.uniform4f(Um.ch1,nz[0],nz[1],nz[2],nz[3]); gl.uniform4f(Um.ch1b,nz[4],nz[5],nz[6],nz[7]);
  gl.uniform4f(Um.pr,o.dist??m.dist,o.nk??m.nk,o.ero??m.ero,o.soft??m.soft); v4(Um.fd,fd); gl.uniform4f(Um.pw,o.pw??m.pw,o.gain??m.gain,o.op??m.op,(o.a??1)*m.a); v4(Um.pm,pm); v4(Um.rv,rv);
  const cA=o.cA?rgb(o.cA):m.cA, cB=o.cB?rgb(o.cB):m.cB, cC=o.cC?rgb(o.cC):m.cC;
  const cM=o.cM?rgb(o.cM):(m.cM||cB); gl.uniform3f(Um.cA,cA[0],cA[1],cA[2]); gl.uniform3f(Um.cB,cB[0],cB[1],cB[2]); gl.uniform3f(Um.cC,cC[0],cC[1],cC[2]); gl.uniform3f(Um.cM,cM[0],cM[1],cM[2]); gl.uniform3f(Um.rk,rk[0],rk[1],o.mdist??m.mdist); v4(Um.msk,m.msk); gl.uniform2f(Um.gn,o.bgain??m.bgain,0); if(o.aw){ v4(Um.aw,o.aw); v4(Um.aw2,o.aw2); } else gl.uniform4f(Um.aw2,0,0,0,0);
  { const lk=(o.lit??m.lit)||0, nt=lk>0&&m.nrm?glTex(m.nrm):null; if(nt){ gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,nt); gl.activeTexture(gl.TEXTURE0); gl.uniform4f(Um.lit,lk,o.lspec??m.lspec,0,0); litOn=1; } else if(litOn){ gl.uniform4f(Um.lit,0,0,0,0); litOn=0; } }
  if(q.geo==='lathe') gl.drawElements(gl.TRIANGLES,lathe.n,gl.UNSIGNED_SHORT,0); else if(q.geo==='dyn') gl.drawArrays(gl.TRIANGLE_STRIP,q.first,q.count); else gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  F.stats.draws++; }
const LP=new Float32Array(32), LC=new Float32Array(24);
const NM=new Float32Array(9);
let curVB=null;
function drawSolid(q){ const o=q.ov, m=q.M, vb=MESH[q.kd]&&MESH[q.kd].deep?deepVB:solidVB; if(vb!==curVB){ curVB=vb; gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.vertexAttribPointer(0,3,gl.FLOAT,false,44,0); gl.vertexAttribPointer(1,3,gl.FLOAT,false,44,12); gl.vertexAttribPointer(2,2,gl.FLOAT,false,44,24); gl.vertexAttribPointer(3,3,gl.FLOAT,false,44,32); }
  gl.uniformMatrix4fv(Us.M,false,m);
  for(let c=0;c<3;c++){ const a=m[c*4], b=m[c*4+1], d=m[c*4+2], l2=a*a+b*b+d*d||1; NM[c*3]=a/l2; NM[c*3+1]=b/l2; NM[c*3+2]=d/l2; } gl.uniformMatrix3fv(Us.Nm,false,NM);
  gl.uniform3f(Us.org,q.org[0],q.org[1],q.org[2]); gl.uniform1f(Us.bmp,o.bump??2.2); gl.uniform4f(Us.pr2,o.ero||0,o.heat||0,o.tone??.35,o.clip===0?0:1);
  if(q.sh){ const sd=o.shadow; gl.uniform4f(Us.shd,sd[0],sd[1],1,0); gl.uniform1f(Us.shadow,1); gl.uniform4f(Us.pr,0,0,0,(sd[2]??.5)*(o.a??1)); }
  else { gl.uniform4f(Us.shd,0,0,0,0); gl.uniform1f(Us.shadow,0); gl.uniform4f(Us.pr,o.spec??.5,o.rim??.25,o.vein??0,o.a??1);
    const al=rgb(o.alb||'#4a4650'), em=rgb(o.emis||'#000000'), rc=rgb(o.rimC||o.emis||'#ffffff'); gl.uniform3f(Us.alb,al[0],al[1],al[2]); gl.uniform3f(Us.emis,em[0],em[1],em[2]); gl.uniform3f(Us.rimC,rc[0],rc[1],rc[2]); }
  // detail (kit update 9): 0 = the old flat-faceted stone
  const dk=o.detail===true?1:(o.detail||0);
  if(dk>0&&!q.sh){ const mc=rgb(o.moss||'#3e5a2a'), sd=o.seed??(q.first*.0137); gl.uniform4f(Us.dt,dk,o.strata??6,o.glow||0,o.moss?(o.mossK??.6):0); gl.uniform4f(Us.dt2,o.ore||0,o.edge??.05,0,0); gl.uniform4f(Us.dsd,sd*.731%1,sd*.377%1,sd*.913%1,RT); gl.uniform3f(Us.dmc,mc[0],mc[1],mc[2]); }
  else gl.uniform4f(Us.dt,0,0,0,0);
  // kit update 10: the new kinds (real stone, ice, molten) - own shader branch, and a depth test so a hollow or overhang hides what is behind it
  const dpt=q.dp&&!q.sh&&F._dep;
  if(q.dp&&!q.sh){ const md=o.mode||q.dp, hot=md===3&&o.hot, sd=o.seed??(q.first*.0137), w=(x,y,z)=>{ const a=(m[0]*x+m[1]*y+m[2]*z)/(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]||1), b=(m[4]*x+m[5]*y+m[6]*z)/(m[4]*m[4]+m[5]*m[5]+m[6]*m[6]||1), c=(m[8]*x+m[9]*y+m[10]*z)/(m[8]*m[8]+m[9]*m[9]+m[10]*m[10]||1), l=Math.hypot(a,b,c)||1; return [a/l,b/l,c/l]; },
      d=hot?w(hot[0],hot[1],hot[2]):w(0,.8146,.58), xc=rgb(o.dustC||(md===2?'#05304a':'#8a7c66'));
    gl.uniform4f(Us.xm,md,o.dust??(md===2?0:.5),o.glow||0,o.strata??0); gl.uniform4f(Us.xp,d[0],d[1],d[2],hot?(hot[3]??1):0); gl.uniform4f(Us.xq,o.clear??.74,o.frost??1,0,0); gl.uniform3f(Us.xc,xc[0],xc[1],xc[2]);
    gl.uniform4f(Us.dt2,o.ore||0,o.edge??.05,0,0); gl.uniform4f(Us.dsd,sd*.731%1,sd*.377%1,sd*.913%1,RT); gl.uniform2f(Us.dz,dpt?1:0,cam.y/FSY*.8146);
    if(dpt){ gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); } }
  else { gl.uniform4f(Us.xm,0,0,0,0); gl.uniform2f(Us.dz,0,0); }
  gl.drawArrays(gl.TRIANGLES,q.first,q.count); F.stats.draws++; if(dpt) gl.disable(gl.DEPTH_TEST); }
function beginSolid(){ gl.useProgram(Ps); gl.bindBuffer(gl.ARRAY_BUFFER,solidVB); curVB=solidVB; gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(0,3,gl.FLOAT,false,44,0); gl.vertexAttribPointer(1,3,gl.FLOAT,false,44,12); gl.vertexAttribPointer(2,2,gl.FLOAT,false,44,24); gl.vertexAttribPointer(3,3,gl.FLOAT,false,44,32);
  gl.uniform4f(Us.camP,-cam.x+cam.sx,-cam.y+cam.sy,S*cam.z,cam.rot); gl.uniform2f(Us.hf,W/2,H/2); gl.uniform1i(Us.nzA,1); gl.uniform1i(Us.nzB,2);
  const A=window.GFX?GFX.amb:[1,1,1]; gl.uniform3f(Us.amb,A[0],A[1],A[2]); gl.uniform4fv(Us.lp,LP.subarray(0,16)); gl.uniform3fv(Us.lc,LC.subarray(0,12)); cur=null; }
// draw queued items of one layer, switching between the effect shader and the solid shader as the order demands
function resumeMesh(L){
  gl.disableVertexAttribArray(2);gl.disableVertexAttribArray(3);beginMesh();
  if(L===2)gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE);
}
function drawLayer(L){ let mode=0; for(const q of F.q){ if(q.L!==L) continue;
    if(q.render){ q.render(q,LP,LC); mode=2; continue; }
    const sld=q.geo==='solid';
    if(sld&&mode!==1){ beginSolid(); mode=1; } else if(!sld&&mode!==0){ resumeMesh(L); mode=0; }
    if(sld) drawSolid(q); else drawOne(q); }
  if(mode!==0) resumeMesh(L); }
function beginMesh(){ gl.useProgram(Pm); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); cur=null;
  gl.uniform4f(Um.camP,-cam.x+cam.sx,-cam.y+cam.sy,S*cam.z,cam.rot); gl.uniform2f(Um.hf,W/2,H/2);
  gl.uniform1i(Um.tex,0); gl.uniform1i(Um.nzA,1); gl.uniform1i(Um.nzB,2); gl.uniform1i(Um.nrmT,3); gl.uniform4f(Um.lit,0,0,0,0); litOn=0; { const A=window.GFX?GFX.amb:[1,1,1]; gl.uniform3f(Um.lamb,A[0],A[1],A[2]); gl.uniform4fv(Um.llp,LP.subarray(0,16)); gl.uniform3fv(Um.llc,LC.subarray(0,12)); } gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,glTex(nzA)||white); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,glTex(nzB)||white);
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA); }
function endMesh(){ gl.disable(gl.BLEND); gl.disableVertexAttribArray(1); gl.bindBuffer(gl.ARRAY_BUFFER,GLX_fs()); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0); gl.activeTexture(gl.TEXTURE0); }
// the engine's own fullscreen triangle (2 floats a vertex) must be bound again when we hand the context back
let _fs2=null; function GLX_fs(){ if(!_fs2){ _fs2=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,_fs2); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW); } return _fs2; }

// is the lit floor ready to stand in for the canvas floor this frame?
F.groundReady=()=>F.on&&!F.noGround&&!!(glTex(F.gAlb)&&glTex(F.gNrm)&&glTex(nzA));
// 1) the floor and everything lying on it -> G.gGround. Called first in glFrame (survival only).
F.renderGround=G=>{ if(!F.on) return false; F.stats.draws=0;
  // upload one waiting effect texture a frame while nothing is at stake, so the first big skill does not hitch
  for(const k in F.tex){ const t=F.tex[k]; if(t.ok&&!t.w){ t.w=1; if(!F._wrt){ F._wrt=F.mkRT(4,4,false); F._wm=F.mat({}); } F._wm.tex=t; beginMesh(); gl.bindFramebuffer(gl.FRAMEBUFFER,F._wrt.f); gl.viewport(0,0,4,4); drawOne({geo:'quadF',mat:F._wm,org:[cam.x,cam.y,0],M:IDENT,la:null,lb:null,ov:{},L:1}); endMesh(); break; } }
  if(dynN){ gl.bindBuffer(gl.ARRAY_BUFFER,dyn); gl.bufferSubData(gl.ARRAY_BUFFER,0,dynData.subarray(0,dynN*5)); }
  F.q.sort((a,b)=>a.L-b.L||a.ord-b.ord);
  if(!F.groundReady()){ F.ground=false; return false; }
  if(!G.gGround||G.gGround.w!==W||G.gGround.h!==H){ if(G.gGround){ gl.deleteTexture(G.gGround.t); gl.deleteFramebuffer(G.gGround.f); } G.gGround=F.mkRT(W,H,true); }
  gl.bindFramebuffer(gl.FRAMEBUFFER,G.gGround.f); gl.viewport(0,0,W,H);
  gl.useProgram(Pg); gl.bindBuffer(gl.ARRAY_BUFFER,fsb); gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,glTex(F.gAlb)); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,glTex(F.gNrm)); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,glTex(nzA));
  gl.uniform1i(Ug.alb,0); gl.uniform1i(Ug.nrm,1); gl.uniform1i(Ug.nzA,2); gl.uniform2f(Ug.res,W,H); gl.uniform4f(Ug.camU,cam.x-cam.sx,cam.y-cam.sy,S*cam.z,cam.rot);
  const V=RPG.surv; gl.uniform4f(Ug.gOff,V.ox||0,V.oy||0,F.tile,0); gl.uniform1f(Ug.time,RT); gl.uniform1f(Ug.gk,F.gk); gl.uniform3f(Ug.hp,pl.x,pl.gy??pl.y,1150);
  const A=window.GFX?GFX.amb:[1,1,1]; gl.uniform3f(Ug.amb,A[0],A[1],A[2]); gl.uniform3f(Ug.tint,F.gtint[0],F.gtint[1],F.gtint[2]);
  LP.fill(0); LC.fill(0); if(window.GFX){ const Ls=GFX.lights.map(l=>{ const k=l.t<l.hold?1:Math.max(0,1-(l.t-l.hold)/l.life); return [l,l.a*k*k*(l.flick?1-l.flick*Math.random():1)]; }).filter(e=>e[1]>.01).sort((a,b)=>b[1]*b[0].r-a[1]*a[0].r).slice(0,F.low?4:8);
    Ls.forEach(([l,a],i)=>{ LP.set([l.x,l.y,(l.z||0)+90,l.r*1.5],i*4); LC.set([l.c[0]*a*1.7,l.c[1]*a*1.7,l.c[2]*a*1.7],i*3); }); }
  gl.uniform4fv(Ug.lp,LP); gl.uniform3fv(Ug.lc,LC);
  gl.drawArrays(gl.TRIANGLES,0,3);
  let n=0; for(const q of F.q) if(q.L===0) n++;
  if(n){ beginMesh(); drawLayer(0); endMesh(); } else { gl.bindBuffer(gl.ARRAY_BUFFER,GLX_fs()); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0); gl.activeTexture(gl.TEXTURE0); }
  F.ground=true; return true; };
// 2) everything above the scene -> G.gVfx (and refraction -> G.gDist). Called after GFX.render; gfxDrew says whether it left quads in the target.
F.renderOver=(G,gfxDrew)=>{ if(!F.on) return false; let n=0, nd=0, ng=0; for(const q of F.q){ if(q.L===1) n++; else if(q.L===2) nd++; else ng++; }
  const nv=!!(window.VOL&&VOL.pending());
  if(!n&&!nd&&!nv){ if(ng&&!F.ground){ /* ground layer without a ground target: drop it */ } F.q.length=0; dynN=0; return false; }
  if(!G.gVfx) return (F.q.length=0,dynN=0,window.VOL&&(VOL.q.length=0),false);
  // volumes (fire, smoke, plasma) go in first: sparks drawn by GFX stay under them, mesh slashes and cores go over them
  if(nv){ VOL.render(G,G.gVfx); gl.activeTexture(gl.TEXTURE0); }
  beginMesh();
  if(n){ gl.bindFramebuffer(gl.FRAMEBUFFER,G.gVfx.f); gl.viewport(0,0,G.gVfx.w,G.gVfx.h);
    // kit update 10: a depth buffer for the new solid kinds only (nothing else tests or writes it)
    if(F.q.some(q=>q.dp&&q.L===1)){ const T=G.gVfx; if(!T.db){ T.db=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,T.db); gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,T.w,T.h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,T.db); }
      gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); F._dep=1; }
    drawLayer(1); F._dep=0; }
  if(nd){ gl.bindFramebuffer(gl.FRAMEBUFFER,G.gDist.f); gl.viewport(0,0,G.gDist.w,G.gDist.h); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE); drawLayer(2); }
  endMesh(); F.q.length=0; dynN=0; if(window.GFX) GFX.wasClear=false; return true; };
F.pending=()=>F.q.length>0;
init();
})();
