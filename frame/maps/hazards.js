(function(){
'use strict';
const states=new WeakMap();
function create(map){
  const origin=map.regional.sites.O;
  return (map.regional.design.hazards||[]).map(spec=>({
    spec,x:origin.x+spec.center[0],y:origin.y+spec.center[1],clock:0,cycle:0,
    phase:'idle',progress:0,hit:new Set()
  }));
}
function forMap(map){
  if(!map?.regional?.design?.hazards)return [];
  if(!states.has(map))states.set(map,create(map));
  return states.get(map);
}
function advance(h,dt){
  const {period,warning,active}=h.spec,stamp=h.clock+dt;
  const cycles=Math.floor(stamp/period);
  if(cycles){h.cycle+=cycles;h.hit.clear();}
  h.clock=stamp%period;
  const warningAt=period-active-warning,fireAt=period-active;
  const previous=h.phase;
  if(h.clock>=fireAt){h.phase='release';h.progress=(h.clock-fireAt)/active;}
  else if(h.clock>=warningAt){h.phase='warning';h.progress=(h.clock-warningAt)/warning;}
  else{h.phase='idle';h.progress=h.clock/warningAt;}
  return previous!==h.phase;
}
function contact(h,id,x,gy,height){
  if(h.phase!=='release'||height>220||h.hit.has(id))return false;
  if(Math.hypot(x-h.x,(gy-h.y)/.58)>h.spec.radius)return false;
  h.hit.add(id);return true;
}
function tick(map,dt){
  if(!map.terrainVisible||RPG.paused||lock||PF.win?.cur||PF.story?.cur||PF.story?.inConversation?.()||PF.story?.busy?.()||PF.road?.frozen)return;
  for(const h of forMap(map)){
    const changed=advance(h,dt),distance=Math.hypot(pl.x-h.x,(pl.gy-h.y)/.58);
    if(changed&&distance<1450){
      const gain=.28*Math.max(0,1-distance/1450);
      if(h.phase==='warning')RPG.sv.sfx('bell',gain);
      if(h.phase==='release')RPG.sv.sfx('rumble',gain);
    }
    if(h.phase!=='release'||distance>2500)continue;
    if(!map.environmentRide&&contact(h,pl,pl.x,pl.gy,pl.air||0))
      RPG.sv.hurt(RPG.api.maxHp()*h.spec.heroDamage,{x:h.x,y:h.y,environment:h.spec.id});
    for(const e of RPG.sv.V.en){
      if(e.dead||e.d.node||e.d.boss||e.acceptDamage||!contact(h,e,e.x,e.y,e.z||0))continue;
      RPG.sv.dmg(e,Math.max(1,e.max*h.spec.enemyDamage),{sx:h.x,sy:h.y,stun:.55,kb:.2});
    }
  }
}
const api={create,forMap,advance,contact,tick};
if(typeof window!=='undefined')window.PF.environmentHazards=api;
if(typeof module!=='undefined')module.exports=api;
})();
