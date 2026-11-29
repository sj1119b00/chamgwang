(function(){
'use strict';
const loader=new URL(document.currentScript.src),src=new URL('world/view.mjs',loader);
src.search=loader.search;
let current=null,world=null,ticket=0,error=null,present=false;
function release(){
  ticket++;world?.dispose();world=null;current=null;error=null;present=false;
}
function attach(map){
  release();current=map;
  const id=ticket;
  import(src).then(async({openField})=>{
    if(id!==ticket)return;
    const pending=await openField(map,()=>id===ticket);
    if(id!==ticket){pending?.dispose();return;}
    world=pending;
    return world.assetsReady;
  }).catch(cause=>{
    if(id!==ticket)return;
    error=String(cause?.message||cause);
    console.warn('3D field:',error);
    world?.dispose();world=null;present=false;
  });
}
function draw(g,map,view){
  if(current!==map)attach(map);
  present=!!world?.draw(g,view,cam.x,cam.y,RT);
  return present;
}
function cameraScale(){
  const spec=present&&current?.regional?.design.camera;
  if(!spec)return 1;
  const profile=matchMedia('(pointer:coarse)').matches?'touch':'wide',base=spec[profile];
  const terrain=current.terrain,site=terrain?.cloister||terrain?.foundry;
  const lens=terrain?.cloister?spec.cloister:spec.casting;
  if(!site||!lens||current.environmentRide||!site.near(pl.x,pl.gy))return base;
  const h=site.floor(pl.x,pl.gy);
  if(h==null||Math.abs(h-current.terrain.height(pl.x,pl.gy))>1)return base;
  const low=site.low??site.spec.low,high=site.high??site.spec.high;
  const u=Math.max(0,Math.min(1,(h-low)/(high-low)));
  return base+(lens[profile]-base)*u*u*(3-2*u);
}
window.PF.worldView={draw,cameraScale,releaseMap:map=>{if(current===map)release();},actorMask:(...args)=>present?world.actorMask(...args):null,active:(map=RPG.dun.M)=>present&&current===map,
  status:()=>({active:present,sector:current?.regional?.no,error,...world?.status()})};
PF.place.on(()=>{if(current)release();});
addEventListener('pagehide',release);
})();
