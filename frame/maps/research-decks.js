// The laboratory bridges sit above a natural basin in the same physical field as the quarry.
(function(){
'use strict';
const D=.58;
function build(spec,origin){
  const intake=spec.intake&&(globalThis.PF?.intakeSurvey||require('./intake-survey')).build(spec.intake,origin);
  const courts=spec.islands.map(([x,y,rx,rz,h])=>({x:x+origin.x,z:(y+origin.y)/D,rx,rz,h}));
  const bridges=spec.bridges.map(([a,b,w])=>{
    const A=courts[a],B=courts[b],dx=B.x-A.x,dz=B.z-A.z,l=Math.hypot(dx,dz);
    return {A,B,l,ux:dx/l,uz:dz/l,w};
  });
  let left=Infinity,right=-Infinity,back=Infinity,front=-Infinity;
  function include(x,z,rx,rz){
    left=Math.min(left,x-rx);right=Math.max(right,x+rx);back=Math.min(back,z-rz);front=Math.max(front,z+rz);
  }
  for(const c of courts)include(c.x,c.z,c.rx,c.rz);
  for(const b of bridges){
    include(b.A.x,b.A.z,b.w,b.w);include(b.B.x,b.B.z,b.w,b.w);
  }
  for(const p of intake?.pads||[])include(p.x,p.y/D,p.rx,p.rz);
  for(const s of intake?.decks||[]){
    include(s.a.x,s.a.y/D,s.half,s.half);include(s.b.x,s.b.y/D,s.half,s.half);
  }
  function floor(x,y,r=0){
    const z=y/D;
    if(x<left||x>right||z<back||z>front)return null;
    for(const p of courts){
      const u=Math.abs((x-p.x)/p.rx),v=Math.abs((z-p.z)/p.rz),pad=r/Math.min(p.rx,p.rz);
      if(u+pad<=.92388&&v+pad<=.92388&&u+v+pad*1.415<=1.30656)return p.h;
    }
    for(const b of bridges){
      const dx=x-b.A.x,dz=z-b.A.z,t=(dx*b.ux+dz*b.uz)/b.l;
      if(t>=0&&t<=1&&Math.abs(dx*b.uz-dz*b.ux)<=b.w-r)return b.A.h+(b.B.h-b.A.h)*Math.max(0,Math.min(1,(t-.33)/.34));
    }
    return intake?.floor(x,y,r)??null;
  }
  const [cx,cy,rx,ry,depth]=spec.basin;
  function hollow(x,y){
    const d=Math.hypot((x-origin.x-cx)/rx,(y-origin.y-cy)/ry),q=Math.max(0,Math.min(1,(1.05-d)/.29));
    const west=Math.max(0,Math.min(1,(x-origin.x-1280)/260));
    return Math.max(depth*q*q*(3-2*q)*west*west*(3-2*west),intake?.hollow(x,y)||0);
  }
  return {courts,bridges,floor,hollow,intake};
}
if(typeof window!=='undefined')window.PF.researchDecks={build};
if(typeof module!=='undefined')module.exports={build};
})();
