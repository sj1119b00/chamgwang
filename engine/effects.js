// Effects as data. An effect is a list of parts (sparks, glows, rings, smoke) described by numbers in
// engine/effects/library.js; nothing about it is code. The particles are moved by the graphics card: the page writes
// each one's start (place, speed, colours, birth time) once, and the vertex shader works out where it is at any time.
//   ENG.fx.define(name,def)          add or replace an effect
//   ENG.fx.play(name,{x,y,z,dir,scale,color})   x,y: spot on the ground (game units), z: height, dir: heading on the ground (radians)
//   ENG.fx.draw()                    called by the frame loop (engine/core.js render): draws them over the 3D world
// (ctx and fx below are the engine's two 2D layers from engine/core.js: the scene and the additive glow.)
// They are drawn by the world's renderer (frame/world/view.mjs actors.drawOver), so buildings and bodies hide them.
// Off a 3D map nothing is drawn: the older 2D effects still cover every skill.
(function(){
'use strict';
const ENG=window.ENG=window.ENG||{};
const defs=new Map(),DEPTH=.58,UP=Math.sqrt(1-DEPTH*DEPTH);
const KIND={dot:0,spark:1,ring:2,smoke:3,flare:4};
// floats per particle: place 3, speed 3, birth, life, size 2, colour 4 + 4, gravity, drag, kind, stretch
const STRIDE=22;
const VERT=`
uniform float now;
attribute vec3 born; attribute vec3 speed; attribute vec2 span; attribute vec2 size; attribute vec4 tint0; attribute vec4 tint1; attribute vec4 how;
varying vec2 at; varying vec4 tint; varying float kind; varying float age;
void main(){
  float t=now-span.x, k=t/span.y;
  if(t<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float drag=how.y;
  vec3 travel=drag>0.?speed*(1.-exp(-drag*t))/drag:speed*t;
  vec3 moving=drag>0.?speed*exp(-drag*t):speed;
  // (as in the older particles) what falls under gravity is not slowed on its way up and down
  if(how.x!=0.){ travel.y=speed.y*t; moving.y=speed.y; }
  vec3 where=born+travel+vec3(0.,-.5*how.x*t*t,0.);
  moving.y-=how.x*t;
  float grow=1.-(1.-k)*(1.-k), s=mix(size.x,size.y,grow);
  vec4 eye=viewMatrix*vec4(where,1.);
  vec2 corner=position.xy;
  if(how.w>0.){
    // a streak lies along its own flight on the screen and is as long as it is fast
    vec2 fly=(viewMatrix*vec4(moving,0.)).xy; float pace=length(fly);
    vec2 along=pace>1e-3?fly/pace:vec2(0.,1.), across=vec2(-along.y,along.x);
    float reach=s*(1.+how.w*pace*.004);
    eye.xy+=along*corner.y*reach+across*corner.x*s*.42;
  }else eye.xy+=corner*s;
  gl_Position=projectionMatrix*eye;
  at=position.xy; kind=how.z; age=k;
  tint=mix(tint0,tint1,k);
  tint.a*=smoothstep(0.,.06,k)*(1.-k*k);
}`;
const FRAG=`
precision highp float;
uniform float additive;
varying vec2 at; varying vec4 tint; varying float kind; varying float age;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float cloud(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
void main(){
  float r=length(at), a;
  if(kind<.5) a=exp(-r*r*4.5);                                   // soft glow
  else if(kind<1.5) a=exp(-at.x*at.x*5.)*(1.-smoothstep(.45,1.,abs(at.y)))*2.2;   // streak
  else if(kind<2.5){ float w=.10+.25*(1.-age); a=smoothstep(w,0.,abs(r-.86+w))*step(r,1.); }   // ring that thins as it opens
  else if(kind<3.5){ float n=cloud(at*2.3+age*1.7)*.6+cloud(at*5.1-age)*.4; a=smoothstep(1.,.25,r)*smoothstep(.25,.75,n+.35*(1.-age)); }   // smoke
  else { float ray=max(exp(-abs(at.x)*22.)*(1.-abs(at.y)),exp(-abs(at.y)*22.)*(1.-abs(at.x))); a=exp(-r*r*7.)+ray*.9; }   // four-point flare
  a*=tint.a;
  if(a<.004) discard;
  // the canvas keeps colour already multiplied by its opacity
  gl_FragColor=additive>.5?vec4(tint.rgb*a*1.9,a*.5):vec4(tint.rgb*a,a);
}`;
function hex(c,a,out,o){ const n=parseInt(c.slice(1),16); out[o]=((n>>16)&255)/255; out[o+1]=((n>>8)&255)/255; out[o+2]=(n&255)/255; out[o+3]=a; }
const pick=v=>Array.isArray(v)?v[0]+Math.random()*(v[1]-v[0]):v;
// One pool of particles for one way of mixing with the picture ('add' light, 'alpha' smoke and dust).
function pool(T,capacity,additive){
  const data=new Float32Array(capacity*STRIDE),store=new T.InstancedInterleavedBuffer(data,STRIDE);
  store.setUsage(T.DynamicDrawUsage);
  const shape=new T.InstancedBufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  shape.setIndex([0,1,2,0,2,3]);
  const field=(name,items,offset)=>shape.setAttribute(name,new T.InterleavedBufferAttribute(store,items,offset));
  field('born',3,0);field('speed',3,3);field('span',2,6);field('size',2,8);field('tint0',4,10);field('tint1',4,14);field('how',4,18);
  shape.instanceCount=capacity;
  const look=new T.ShaderMaterial({uniforms:{now:{value:0},additive:{value:additive?1:0}},vertexShader:VERT,fragmentShader:FRAG,
    transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,blending:T.CustomBlending,blendEquation:T.AddEquation,
    blendSrc:T.OneFactor,blendDst:additive?T.OneFactor:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:additive?T.OneFactor:T.OneMinusSrcAlphaFactor});
  const mesh=new T.Mesh(shape,look);mesh.frustumCulled=false;
  const scene=new T.Scene();scene.add(mesh);
  return {data,store,look,scene,capacity,next:0,alive:0,until:0,low:capacity,high:-1};
}
// Ribbons: a band between two moving points (the path a blade's edge swept), given anew every frame it should show.
const BAND=192;
function bands(T){
  const place=new Float32Array(BAND*3),shade=new Float32Array(BAND*4),shape=new T.BufferGeometry();
  shape.setAttribute('position',new T.BufferAttribute(place,3).setUsage(T.DynamicDrawUsage));
  shape.setAttribute('shade',new T.BufferAttribute(shade,4).setUsage(T.DynamicDrawUsage));
  const order=[];
  for(let i=0;i+3<BAND;i+=2)order.push(i,i+1,i+2,i+1,i+3,i+2);
  shape.setIndex(order);shape.setDrawRange(0,0);
  const look=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,
    vertexShader:'attribute vec4 shade;varying vec4 tint;void main(){tint=shade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'precision highp float;varying vec4 tint;void main(){gl_FragColor=vec4(tint.rgb*tint.a*1.6,tint.a*.5);}',
    blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor});
  const mesh=new T.Mesh(shape,look);mesh.frustumCulled=false;
  return {place,shade,shape,mesh,used:0,drawn:0};
}
let pools=null,made=null;
function ready(host){
  if(pools&&made===host.T)return pools;
  made=host.T;
  const many=window.COARSE?.5:1;
  pools={add:pool(host.T,Math.round(6144*many),true),alpha:pool(host.T,Math.round(2048*many),false)};
  pools.bands=bands(host.T);pools.add.scene.add(pools.bands.mesh);
  return pools;
}
function emit(P,part,o,now,place){
  const budget=window.ENG.q?window.ENG.q.qk:1,count=Math.max(1,Math.round(pick(part.count||1)*budget*(o.amount||1)));
  // slow: play it this many times slower (for looking at an effect while tuning it)
  const scale=o.scale||1,heading=o.dir||0,kind=KIND[part.kind]??0,d=P.data,slow=o.slow||1;
  const c0=o.color&&part.recolor!==false?o.color:(part.color?.[0]||'#ffffff'),c1=part.recolor===false||!o.color?(part.color?.[1]||c0):(part.color?.[1]||c0);
  for(let i=0;i<count;i++){
    const slot=P.next,at=slot*STRIDE;P.next=(slot+1)%P.capacity;
    if(slot<P.low)P.low=slot;
    if(slot>P.high)P.high=slot;
    // where it starts: on a disc around the spot, at some height
    const ring=part.radius?pick(part.radius)*scale:0,turn=Math.random()*6.2832;
    const gx=o.x+Math.cos(turn)*ring,gy=o.y+Math.sin(turn)*ring*DEPTH,gz=(o.z||0)+(part.height?pick(part.height)*scale:0);
    place(gx,gy,gz,d,at);
    // which way it flies: 'out' over the ground, 'up' in a cone, 'aim' along the caller's heading
    const pace=pick(part.speed||0)*scale,spread=(part.spread??180)*Math.PI/180;
    let vx,vy,vz;
    if(part.fly==='up'){ const tilt=Math.random()*spread*.5,a=Math.random()*6.2832; vx=Math.sin(tilt)*Math.cos(a);vy=Math.sin(tilt)*Math.sin(a);vz=Math.cos(tilt); }
    else if(part.fly==='aim'){ const a=heading+(Math.random()-.5)*spread,lift=(Math.random()-.3)*(part.rise??.5); vx=Math.cos(a);vy=Math.sin(a);vz=lift; }
    else { const a=ring?turn:Math.random()*6.2832,lift=part.rise??0; vx=Math.cos(a);vy=Math.sin(a);vz=lift*(.4+Math.random()*.6); }
    // game units to world units: ground depth is squeezed on screen, height is not
    d[at+3]=vx*pace/slow;d[at+4]=vz*pace/UP/slow;d[at+5]=vy*pace/DEPTH/slow;
    d[at+6]=now+(part.delay?pick(part.delay):0)*slow;d[at+7]=pick(part.life||.4)*slow;
    const size=part.size||[10,0];
    d[at+8]=pick(size[0])*scale;d[at+9]=pick(size[1])*scale;
    hex(c0,part.alpha??1,d,at+10);hex(c1,part.fade??0,d,at+14);
    d[at+18]=(part.gravity||0)/UP/(slow*slow);d[at+19]=(part.drag||0)/slow;d[at+20]=kind;d[at+21]=(part.stretch||0)*slow;
    P.until=Math.max(P.until,d[at+6]+d[at+7]);
  }
}
const api=ENG.fx={
  define(name,def){ defs.set(name,def); },
  names(){ return [...defs.keys()]; },
  // false when the effect cannot be shown here (no 3D map, unknown name): the caller keeps its own effect
  play(name,o){
    const def=defs.get(name),host=window.PF?.worldView?.stage?.();
    if(!def||!host||!host.drawOver)return false;
    const P=ready(host),now=RT,offset=window.RPG?.dun?.groundOffset?.(o.x,o.y)||0;
    const place=(x,y,z,d,at)=>{ const p=host.spot(x,y,offset,z,spot); d[at]=p.x;d[at+1]=p.y;d[at+2]=p.z; };
    if(!spot)spot=new host.T.Vector3();
    for(const part of def.parts||[])emit(part.blend==='alpha'?P.alpha:P.add,part,o,now,place);
    if(def.light&&window.GFX?.light){ const L=def.light; GFX.light(o.x,o.y,(L.r||300)*(o.scale||1),o.color||L.c||'#ffffff',L.a??.7,L.life??.12,{z:o.z||0}); }
    return true;
  },
  // One particle given outright, in the older particle call's terms (gfx.js GFX.pt): x,y on the 2D ground, z height,
  // vx,vy,vz, g gravity, drag, life, s half size, c [r,g,b], a opacity, m 3 = streak (len seconds of flight) or 8 = glow.
  // False when it cannot be shown this way; the caller then keeps it as before.
  one(o){
    const host=window.PF?.worldView?.stage?.();
    if(!host||!host.drawOver)return false;
    const P=ready(host).add,d=P.data,slot=P.next,at=slot*STRIDE,streak=o.m===3;
    P.next=(slot+1)%P.capacity;
    if(slot<P.low)P.low=slot;
    if(slot>P.high)P.high=slot;
    if(!spot)spot=new host.T.Vector3();
    const p=host.spot(o.x,o.y,window.RPG?.dun?.groundOffset?.(o.x,o.y)||0,o.z||0,spot);
    d[at]=p.x;d[at+1]=p.y;d[at+2]=p.z;
    d[at+3]=o.vx||0;d[at+4]=(o.vz||0)/UP;d[at+5]=(o.vy||0)/DEPTH;
    const life=o.life||1,size=o.s||10,c=o.c||WHITE,a=(o.a??1)*(streak?1:.8);
    d[at+6]=RT;d[at+7]=life;
    // a streak was a line as long as its flight in `len` seconds and as wide as s
    const body=streak?size*1.5:size*1.15;
    d[at+8]=body;d[at+9]=streak?body:Math.max(0,body+(o.grow||0)*life*1.15);
    d[at+10]=d[at+14]=Math.min(1,c[0]);d[at+11]=d[at+15]=Math.min(1,c[1]);d[at+12]=d[at+16]=Math.min(1,c[2]);d[at+13]=a;d[at+17]=a*.55;
    d[at+18]=(o.g||0)/UP;d[at+19]=o.drag||0;d[at+20]=streak?1:0;d[at+21]=streak?125*(o.len||.04)/body:0;
    P.until=Math.max(P.until,RT+life);
    return true;
  },
  // A ribbon for this frame. rows: [[ax,ay,az, bx,by,bz, opacity], ...] from the newest edge to the oldest, in game units
  // (x, spot on the ground, height). inner and outer are the colours of the a side and the b side.
  strip(rows,inner,outer){
    const host=window.PF?.worldView?.stage?.();
    if(!host||!host.drawOver||rows.length<2)return false;
    const B=ready(host).bands,start=B.used;
    if(start+rows.length*2+2>BAND)return false;
    if(!spot)spot=new host.T.Vector3();
    const a=[0,0,0,0],b=[0,0,0,0];hex(inner,1,a,0);hex(outer,1,b,0);
    const offset=window.RPG?.dun?.groundOffset?.(rows[0][0],rows[0][1])||0;
    // a zero-size row in front and behind keeps this ribbon from joining the one before it in the buffer
    const put=(x,y,z,c,alpha)=>{ const p=host.spot(x,y,offset,z,spot),i=B.used++; B.place[i*3]=p.x;B.place[i*3+1]=p.y;B.place[i*3+2]=p.z;
      B.shade[i*4]=c[0];B.shade[i*4+1]=c[1];B.shade[i*4+2]=c[2];B.shade[i*4+3]=alpha; };
    const first=rows[0],last=rows[rows.length-1];
    put(first[0],first[1],first[2],a,0);put(first[0],first[1],first[2],a,0);
    for(const r of rows){put(r[0],r[1],r[2],a,r[6]*.35);put(r[3],r[4],r[5],b,r[6]);}
    put(last[3],last[4],last[5],b,0);put(last[3],last[4],last[5],b,0);
    return true;
  },
  draw(){
    adopt();
    const host=window.PF?.worldView?.stage?.();
    if(!pools||!host||!host.drawOver||made!==host.T)return;
    const B=pools.bands;
    if(B.used||B.drawn){
      B.shape.attributes.position.needsUpdate=B.shape.attributes.shade.needsUpdate=true;
      B.shape.setDrawRange(0,Math.max(0,(B.used-2)/2)*6);
    }
    for(const key of ['alpha','add']){
      const P=pools[key];
      if(P.high>=P.low){
        // send only the particles written since the last frame
        P.store.clearUpdateRanges();P.store.addUpdateRange(P.low*STRIDE,(P.high-P.low+1)*STRIDE);P.store.needsUpdate=true;
        P.low=P.capacity;P.high=-1;
      }
      if(RT>P.until&&!(key==='add'&&B.used))continue;
      P.look.uniforms.now.value=RT;
      // smoke and dust go over the scene, light is added to the glow layer
      if(key==='add')host.drawOver(fx,P.scene,'lighter');else host.drawOver(ctx,P.scene,'source-over');
    }
    B.drawn=B.used;B.used=0;
  },
  // the definition as written (the lab edits a copy and defines it again)
  get(name){ return defs.get(name); },
  status(){ return pools?{add:pools.add.next,alpha:pools.alpha.next,live:RT<=Math.max(pools.add.until,pools.alpha.until)}:null; }
};
let spot=null,linkedFor=null,scratch=null;
const WHITE=[1,1,1];
// The skills of all nine classes make their sparks through one call, GFX.pt (gfx.js), which moved and drew every
// particle on the page. Its plain ones (a streak or a glow that only flies, falls and fades, added as light) go to
// the pool above instead: the graphics card moves them and the 3D world hides them behind what stands in front.
// The special ones (orbiting, homing, bouncing, shadowed, smoke) stay where they were.
let adopted=null;
function adopt(){
  const G=window.GFX;
  if(!G||!G.pt||G.pt===adopted)return;
  const older=G.pt;
  adopted=G.pt=function(o){
    if(G.on&&(o.m===3||o.m===8||o.m==null)&&(o.b==null||o.b==='add')&&!o.oc&&o.tx==null&&!o.bounce&&!o.shadow&&!o.vr&&o.fade!=='in'&&
       window.ENG.q?.view?.gpuParticles!==false&&api.one(o.m==null?{...o,m:8}:o))return;
    return older(o);
  };
}
// link the particle shaders for a new map while its loading curtain is still up
ENG.load?.gate(()=>{
  const host=window.PF?.worldView?.stage?.();
  if(host&&host.drawOver&&linkedFor!==host){
    linkedFor=host;
    const P=ready(host);
    // a real (empty) draw of each pool: that is what links its shader
    scratch=scratch||document.createElement('canvas').getContext('2d');
    host.drawOver(scratch,P.add.scene,'source-over');host.drawOver(scratch,P.alpha.scene,'source-over');
  }
  return null;
});
})();
