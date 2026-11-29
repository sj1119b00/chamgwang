// Hunters can surround a surveyor by the old bank trail. Each flexible run
// admits one grounded pursuer at a time, with room to fight on the middle stump.
(function(){
'use strict';
const D=.58;
const distance=(x,y,p)=>Math.hypot(x-p.x,(y-p.y)/D);
function create(terrain){
  const f=terrain.floodplain,n=f.nodes;
  const shore=[n.collar,n.entry,n.rim,n.west,n.bend,n.back,n.returnBend,n.herbarium,n.crown];
  const banks=[n.collar,n.crown],occupants=[null,null],flanks=new Map(),arrivals=new WeakMap();
  let onStump=null;
  function eligible(e){return !e.dead&&!e.d.node&&!e.d.boss&&!e.d.scriptedAI;}
  function support(x,y,r){
    if(!f.growth[0]&&!f.growth[1])return -1;
    for(let i=0;i<2;i++){
      if(!f.growth[i])continue;
      const root=f.roots[i],t=root.projection(x,y,r);
      if(t!=null&&t>root.stops[1]&&t<root.stops[2]&&t<=f.growth[i])return i;
    }
    return -1;
  }
  function onIsland(x,y){return distance(x,y,n.stump)<92;}
  function across(side,x,y){
    const bank=banks[side],dx=n.stump.x-bank.x,dz=(n.stump.y-bank.y)/D;
    return ((x-bank.x)*dx+(y-bank.y)/D*dz)/Math.hypot(dx,dz);
  }
  function target(e,p){
    if(e.groundTarget===p)return;
    e.groundTarget=p;e.groundPath=null;
  }
  function release(e){flanks.delete(e);target(e,null);}
  function flank(e,side){
    if(flanks.has(e)||arrivals.get(e)===side)return;
    const dir=side===0?1:-1,index=side===0?0:shore.length-1;
    flanks.set(e,{side,index,dir});target(e,shore[index]);
  }
  function prepare(enemies,px,py){
    occupants.fill(null);onStump=null;
    if(!f.growth[0]&&!f.growth[1])return;
    for(const e of enemies){
      if(!eligible(e)||e.z>0)continue;
      const i=support(e.x,e.y,e.d.r*.5);
      if(i>=0)occupants[i]=e;
      else if(onIsland(e.x,e.y))onStump=e;
    }
    for(const [e,route] of flanks){
      if(e.dead||across(route.side,px,py)<45||distance(e.x,e.y,shore[route.index])>1300){release(e);continue;}
      const d=Math.hypot(px-e.x,(py-e.y)/D);
      if(d<210&&!terrain.resolve(e.x,e.y,px,py,e.d.r*.5).blocked){release(e);continue;}
      if(distance(e.x,e.y,shore[route.index])<42){
        route.index+=route.dir;
        if(route.index<0||route.index>=shore.length){
          arrivals.set(e,1-route.side);release(e);
        }else target(e,shore[route.index]);
      }
    }
    if(!onStump&&!occupants[0]&&!occupants[1])return;
    for(const e of enemies){
      if(!eligible(e)||e.z>0||flanks.has(e)||onIsland(e.x,e.y))continue;
      for(let side=0;side<2;side++){
        if(!f.growth[side]||distance(e.x,e.y,banks[side])>245)continue;
        if(across(side,px,py)<60){if(arrivals.get(e)===side)arrivals.delete(e);continue;}
        if(e===occupants[side]||(!onStump&&!occupants[side])||
            Math.hypot(px-e.x,(py-e.y)/D)<210||support(e.x,e.y,e.d.r*.5)>=0)continue;
        flank(e,side);break;
      }
    }
  }
  function accept(e,x,y,step){
    if(!eligible(e)||e.z>0||e.hurtT>0||Math.hypot(e.kx||0,e.ky||0)>80)return step;
    const r=e.d.r*.5,i=support(step.x,step.y,r);
    if(i<0||support(x,y,r)===i)return step;
    // A hunter already on the island can always leave by an unoccupied run.
    // Knockback and aerial combat remain governed by the normal terrain sweep.
    if(f.growth[i]<1||occupants[i]&&occupants[i]!==e||onStump&&onStump!==e&&!onIsland(x,y)){
      return {x,y,blocked:true,waiting:true};
    }
    occupants[i]=e;return step;
  }
  function clear(){for(const e of flanks.keys())release(e);occupants.fill(null);onStump=null;}
  return {prepare,accept,clear,loaded:i=>!!occupants[i]};
}
if(typeof window!=='undefined')window.PF.floodplainTraffic={create};
if(typeof module!=='undefined')module.exports={create};
})();
