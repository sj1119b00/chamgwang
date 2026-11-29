(function(){
'use strict';
const D=.58,clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
function build(spec,o,reservoir,readBed){
  const nodes={},sites={},shore=[],growth=[0,0],load=[0,0];
  for(const [id,[x,y,h]] of Object.entries(spec.nodes))nodes[id]={id,x:o.x+x,y:o.y+y,h};
  for(const id of ['collar','stump','herbarium'])sites[id]=nodes[id];
  const pads=spec.landings.map(([id,rx,rz])=>({...nodes[id],rx,rz}));
  const walls=spec.equipment.map(([id,dx,dz,rx,rz])=>[nodes[id].x-o.x+dx,nodes[id].y-o.y+dz*D,rx,rz*D,0]);
  const outfall=spec.outfall&&(globalThis.PF?.floodplainOutfall||require('./floodplain-outfall')).build(spec.outfall,o,spec.waterHeight,reservoir,readBed);
  const channel=spec.channel.map(([x,y,width])=>({x:o.x+x,y:o.y+y,width}));
  const bounds={l:Math.min(...channel.map(p=>p.x-p.width*1.21)),r:Math.max(...channel.map(p=>p.x+p.width*1.21)),
    t:Math.min(...channel.map(p=>p.y-p.width*D*1.21)),b:Math.max(...channel.map(p=>p.y+p.width*D*1.21))};
  const channels=channel.slice(1).map((b,i)=>{
    const a=channel[i],dx=b.x-a.x,dz=(b.y-a.y)/D;return {a,b,dx,dz,len2:dx*dx+dz*dz};
  });
  function naturalProfile(x,y){
    if(x<bounds.l||x>bounds.r||y<bounds.t||y>bounds.b)return Infinity;
    let best=Infinity;
    for(const {a,b,dx,dz,len2} of channels){
      const ex=x-a.x,ez=(y-a.y)/D,t=clamp((ex*dx+ez*dz)/len2),width=mix(a.width,b.width,t);
      best=Math.min(best,Math.hypot(ex-t*dx,ez-t*dz)/width);
    }
    return best;
  }
  function profile(x,y){return Math.min(naturalProfile(x,y),outfall?.profile(x,y)??Infinity);}
  function hollow(x,y){
    const t=clamp((1.21-naturalProfile(x,y))/.65);return spec.depth*t*t*(3-2*t);
  }
  function limb(from,to,half,bow=0,dip=0,index=-1){
    const a=nodes[from],b=nodes[to],dx=b.x-a.x,dz=(b.y-a.y)/D,length=Math.hypot(dx,dz),ux=dx/length,uz=dz/length;
    const radius=id=>{const p=pads.find(v=>v.id===id);return p?Math.hypot(p.rx*ux,p.rz*uz):0;};
    const start=radius(from)/length,end=1-radius(to)/length;
    function sample(fraction){
      const t=clamp(fraction),wave=Math.sin(Math.PI*t),offset=wave*bow,delta=Math.PI*bow*Math.cos(Math.PI*t);
      const tx=dx-uz*delta,tz=dz+ux*delta,norm=Math.hypot(tx,tz);
      const level=clamp((t-start)/(end-start)),curve=Math.sin(level*Math.PI);
      return {x:a.x+t*dx-uz*offset,y:a.y+(t*dz+ux*offset)*D,h:mix(a.h,b.h,level)+curve*curve*(dip-(index<0?0:load[index]*16)),
        ux:tx/norm,uz:tz/norm};
    }
    const samples=Array.from({length:13},(_,i)=>sample(i/12));
    const sections=samples.slice(1).map((p,i)=>{
      const prev=samples[i],x=p.x-prev.x,z=(p.y-prev.y)/D;return {a:prev,x,z,l2:x*x+z*z};
    });
    const slack=half+Math.abs(bow)+2;
    const bounds={l:Math.min(a.x,b.x)-slack,r:Math.max(a.x,b.x)+slack,
      t:Math.min(a.y,b.y)-slack*D,b:Math.max(a.y,b.y)+slack*D};
    function projection(x,y,r){
      if(x<bounds.l||x>bounds.r||y<bounds.t||y>bounds.b)return null;
      let best=(half-r)**2,tFound=null;
      for(let i=0;i<sections.length;i++){
        const s=sections[i],ex=x-s.a.x,ez=(y-s.a.y)/D,t=(ex*s.x+ez*s.z)/s.l2;
        if(t<0&&i===0||t>1&&i===sections.length-1)continue;
        const v=clamp(t),d2=(ex-s.x*v)**2+(ez-s.z*v)**2;
        if(d2<=best){best=d2;tFound=(i+v)/sections.length;}
      }
      return tFound;
    }
    return {id:from+'-'+to,a,b,half,length,bounds,sample,projection,stops:[0,start,end,1]};
  }
  for(const [half,...trail] of spec.trails)for(let i=1;i<trail.length;i++)shore.push(limb(trail[i-1],trail[i],half));
  const roots=spec.roots.map(([a,b,half,bow,dip],i)=>limb(a,b,half,bow,dip,i));
  function touchesGrowingRoot(a,b,r){
    for(let i=0;i<roots.length;i++){
      if(!growth[i])continue;
      const box=roots[i].bounds;
      if(Math.max(a.x,b.x)+r>=box.l&&Math.min(a.x,b.x)-r<=box.r&&
         Math.max(a.y,b.y)+r*D>=box.t&&Math.min(a.y,b.y)-r*D<=box.b)return true;
    }
    return false;
  }
  function rootAt(x,y,r=0){
    for(let i=0;i<roots.length;i++){
      if(growth[i]===0)continue;
      const root=roots[i],t=root.projection(x,y,r);
      if(t==null||growth[i]<1&&t+r/root.length>growth[i])continue;
      return {index:i,t,h:root.sample(t).h};
    }
    return null;
  }
  function floor(x,y,r=0){
    if(x<o.x-1820||x>o.x-350||y<o.y-150||y>o.y+435)return null;
    for(const p of pads)if(p.rx>r&&p.rz>r&&((x-p.x)/(p.rx-r))**2+((y-p.y)/(D*(p.rz-r)))**2<=1)return p.h;
    for(const s of shore){const t=s.projection(x,y,r);if(t!=null)return s.sample(t).h;}
    return rootAt(x,y,r)?.h??outfall?.floor(x,y,r)??null;
  }
  return {spec,nodes,sites,pads,shore,roots,channel,growth,load,walls,outfall,profile,hollow,floor,rootAt,touchesGrowingRoot,waterHeight:spec.waterHeight};
}
const api={build};
if(typeof window!=='undefined')window.PF.floodplainSurvey=api;
if(typeof module!=='undefined')module.exports=api;
})();
