// Shared cross-sections for the steelwork, navigation surface and player camera.
(function(){
'use strict';
const D=.58,clamp=v=>Math.max(0,Math.min(1,v));
function build(spec,o){
  const nodes={},sites={},decks=[],pads=[];
  for(const [id,[x,y,h]] of Object.entries(spec.nodes))nodes[id]={id,x:o.x+x,y:o.y+y,h};
  for(const [id,key] of Object.entries(spec.sites))sites[id]=nodes[key];
  for(const [id,layer,rx,rz] of spec.landings)pads.push({...nodes[id],layer,rx,rz});
  for(const [layer,half,...path] of spec.paths)for(let i=1;i<path.length;i++){
    const a=nodes[path[i-1]],b=nodes[path[i]],dx=b.x-a.x,dz=(b.y-a.y)/D,length=Math.hypot(dx,dz);
    const ux=dx/length,uz=dz/length;
    const apron=id=>{const p=pads.find(v=>v.id===id);return p?Math.hypot(ux*p.rx,uz*p.rz):0;};
    const start=layer==='ramp'?apron(a.id)/length:0,end=layer==='ramp'?1-apron(b.id)/length:1;
    const height=t=>a.h+(b.h-a.h)*clamp((t-start)/(end-start));
    decks.push({id:a.id+'-'+b.id,layer,a,b,half,length,ux,uz,height,stops:layer==='ramp'?[0,start,end,1]:[0,1]});
  }
  const lower=pads.filter(p=>p.layer==='lower'),upper=pads.filter(p=>p.layer==='upper');
  const lowRuns=decks.filter(p=>p.layer==='lower'),highRuns=decks.filter(p=>p.layer==='upper'),ramp=decks.find(p=>p.layer==='ramp');
  const [left,top,right,bottom,fadeX,fadeY,cutDepth]=spec.cut;
  function hollow(x,y){
    const u=Math.min(x-o.x-left,right-x+o.x)/fadeX,v=Math.min(y-o.y-top,bottom-y+o.y)/fadeY;
    const q=clamp(Math.min(u,v));return cutDepth*q*q*(3-2*q);
  }
  function spanHeight(s,x,y,r){
    const dx=x-s.a.x,dz=(y-s.a.y)/D,t=(dx*s.ux+dz*s.uz)/s.length;
    if(t<0||t>1||Math.abs(dx*s.uz-dz*s.ux)>s.half-r)return null;
    return s.height(t);
  }
  function flat(landings,runs,x,y,r){
    for(const p of landings)if(p.rx>r&&p.rz>r&&((x-p.x)/(p.rx-r))**2+((y-p.y)/(D*(p.rz-r)))**2<=1)return p.h;
    for(const s of runs){const h=spanHeight(s,x,y,r);if(h!=null)return h;}
    return null;
  }
  function upperFloor(x,y,r=0){return flat(upper,highRuns,x,y,r);}
  function rampFloor(x,y,r=0){return spanHeight(ramp,x,y,r);}
  function lowerFloor(x,y,r=0){return flat(lower,lowRuns,x,y,r)??rampFloor(x,y,r);}
  function floor(x,y,r=0){return upperFloor(x,y,r)??lowerFloor(x,y,r);}
  const fixtures=Object.fromEntries(spec.fixtures.map(([id,layer,dx,dz,rx,rz])=>{
    const p=sites[id];return [id,{id,layer,x:p.x+dx,y:p.y+dz*D,h:p.h,rx,rz}];
  }));
  const bodies=Object.values(fixtures);
  function obstructs(x,y,r,elevation){
    for(const f of bodies){
      const dx=Math.abs(x-f.x)-f.rx,dz=Math.abs((y-f.y)/D)-f.rz;
      if(dx>r||dz>r)continue;
      if((dx<=0&&dz<=0||Math.hypot(Math.max(dx,0),Math.max(dz,0))<r)&&
          Math.abs((typeof elevation==='number'?elevation:elevation(x,y))-f.h)<75)return true;
    }
    return false;
  }
  return {spec,nodes,sites,decks,pads,hollow,floor,upperFloor,lowerFloor,rampFloor,ramp,fixtures,obstructs};
}
const api={build};
if(typeof window!=='undefined')window.PF.intakeSurvey=api;
if(typeof module!=='undefined')module.exports=api;
})();
