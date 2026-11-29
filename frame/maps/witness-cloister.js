// The cloister attaches to the south edge of W. u runs west, v runs south.
(function(){
'use strict';
const D=.58,clamp=n=>Math.max(0,Math.min(1,n));
function build(regional,galleries){
  const spec=regional.design.cloister,anchor=regional.sites[spec.anchor],o=regional.sites.O;
  const low=regional.design.relief.elevations[spec.anchor],high=low+spec.rise;
  const point=(u,v)=>({x:anchor.x-u,y:anchor.y+v*D});
  const local=(x,y)=>({u:anchor.x-x,v:(y-anchor.y)/D});
  const [left,start,entrance,lip]=spec.foyer,[,end,near,far]=spec.ramp,[,right,rear,front]=spec.hall;
  const deckHeight=u=>low+spec.rise*clamp((u-start)/(end-start));
  const rectangles=[spec.foyer,spec.ramp,spec.hall];
  const areas=['foyer','ramp','hall'].map(id=>{
    const [a,b,c,d]=spec[id];return {id,outline:[[a,c],[b,c],[b,d],[a,d]]};
  });
  const outline=[[left,entrance],[start,entrance],[start,near],[end,near],[end,rear],[right,rear],
    [right,front],[end,front],[end,far],[start,far],[start,lip],[left,lip]];
  const edges=outline.map(([u,v],i)=>{
    const [u1,v1]=outline[(i+1)%outline.length];
    return [Math.min(u,u1),Math.max(u,u1),Math.min(v,v1),Math.max(v,v1)];
  });
  function floor(x,y,r=0){
    const u=anchor.x-x,v=(y-anchor.y)/D;
    if(u<left||u>right||v<rear||v>front)return null;
    if(!rectangles.some(([a,b,c,d])=>u>=a&&u<=b&&v>=c&&v<=d))return null;
    if(r)for(const [a,b,c,d] of edges){
      const du=Math.max(a-u,0,u-b),dv=Math.max(c-v,0,v-d);
      if(du*du+dv*dv<r*r-1e-6)return null;
    }
    return deckHeight(u);
  }
  const mouth=(x,z)=>x>=anchor.x-start&&x<=anchor.x-left&&z>=anchor.y/D+entrance&&z<=anchor.y/D+lip;
  const sites=Object.fromEntries(Object.entries(spec.sites).map(([id,[u,v]])=>[id,{...point(u,v),u,v,h:deckHeight(u)}]));
  const fixtures={},walls=[];
  for(const [id,[u,v,halfU,halfV]] of Object.entries(spec.fixtures)){
    const p=point(u,v);fixtures[id]={...p,u,v,h:deckHeight(u),halfU,halfV};
    walls.push([p.x-o.x,p.y-o.y,halfU,halfV*D,0]);
  }
  for(const [u,v,halfU,halfV] of spec.jambs){
    const p=point(u,v);walls.push([p.x-o.x,p.y-o.y,halfU,halfV*D,0]);
  }
  const center=(near+far)/2,spans=[];
  const route=[regional.sites.O,anchor,point(0,360),sites.shutter,point(start,center),point(end,center),sites.prism,sites.record];
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],dx=b.x-a.x,dz=(b.y-a.y)/D,length=Math.hypot(dx,dz);
    spans.push({a,ux:dx/length,uz:dz/length,length,height(t){
      const x=a.x+dx*t,y=a.y+dz*t*D;return galleries.level(x,y)??floor(x,y);
    }});
  }
  return {spec,point,local,low,high,deckHeight,areas,outline,floor,mouth,sites,fixtures,walls,spans,
    near:(x,y)=>x>=anchor.x-right-42&&x<=anchor.x-left+42&&y>=anchor.y+(rear-42)*D&&y<=anchor.y+(front+42)*D};
}
function create(survey,saved){
  const {spec,fixtures}=survey,stage=saved?.stage===2?2:saved?.stage===1?1:0;
  const detent=stage===2?2:stage===1&&[0,1,2].includes(saved?.detent)?saved.detent:0;
  const headings=spec.stops.map(u=>Math.atan2(fixtures.prism.u-u,fixtures.record.v-fixtures.prism.v));
  return {stage,detent,headings,angle:headings[detent],from:headings[detent],turn:1,aperture:stage?1:0,
    get turning(){return this.turn<1;},get aligned(){return this.detent===2&&!this.turning&&this.aperture===1;},
    get restored(){return this.stage===2;}};
}
function advance(s,spec,dt){
  if(s.stage)s.aperture=clamp(s.aperture+dt/spec.openingSeconds);
  if(!s.turning)return;
  s.turn=clamp(s.turn+dt/spec.turnSeconds);
  const ease=s.turn*s.turn*(3-2*s.turn);
  s.angle=s.from+(s.headings[s.detent]-s.from)*ease;
}
const api={build,create,advance};
if(typeof module!=='undefined')module.exports=api;
if(typeof window==='undefined')return;
const PF=window.PF,G=window.RPG;PF.witnessCloister=api;
let current=null;
function persist(s,spec){
  const story=PF.save.data.story;
  (story.exploration||(story.exploration={}))[spec.id]={stage:s.stage,detent:s.detent};
  PF.save.commit();
}
function report(run,title,sub,sound){
  run.map.msg={t:title,sub,c:'#e3bfef',t0:RT};G.sv.sfx?.(sound,.45);
}
function available(run,p){
  return current===run&&PF.field.M===run.map&&!lock&&!G.paused&&G.hp>0&&!PF.win?.cur&&!PF.story?.busy?.()&&!run.map.environmentRide&&
    Math.abs(run.map.terrain.height(pl.x,pl.gy)-p.h)<1&&!run.map.terrain.resolve(pl.x,pl.gy,p.x,p.y,12).blocked;
}
function use(run,id){
  const {s,f}=run,p=f.sites[id],spec=f.spec;
  if(Math.hypot(pl.x-p.x,(pl.gy-p.y)/D)>88||!available(run,p))return;
  if(id==='shutter'&&s.stage===0){
    s.stage=1;persist(s,spec);
    report(run,'채광 덧문 개방','서쪽 경사로 끝의 회전경에 햇빛이 닿았습니다. 두 장의 문서가 같은 금빛 봉인에 겹치도록 맞추세요.','rise');
  }else if(id==='prism'&&s.stage===1&&!s.turning&&s.aperture===1){
    s.from=s.angle;s.detent=(s.detent+1)%s.headings.length;s.turn=0;persist(s,spec);
    report(run,'회전경 · '+['왼쪽 납선','오른쪽 납선','가운데 봉인'][s.detent],'유리 너머의 글줄이 움직입니다. 창 앞에서 두 사본을 대조하세요.','railJoint');
  }else if(id==='record'&&s.stage===1&&s.aligned){
    s.stage=2;G.hub.H.gold+=spec.reward;persist(s,spec);
    report(run,'제본공의 공동 증언 · '+spec.reward+' 크레딧','“우리 둘은 같은 증언을 한 부씩 봉했다. 이름을 지워도 이 두 장을 포개면 손도장은 남는다.”','bell');
  }else if(id==='record'&&s.stage===1){
    report(run,'겹쳐지지 않은 사본',s.turning?'회전경이 멈출 때까지 기다리세요.':s.detent===0?'왼쪽 사본만 읽힙니다. 두 손도장이 가운데 봉인에서 만나야 합니다.':'오른쪽 사본만 읽힙니다. 회전경을 한 칸 더 돌리세요.','click');
  }else if(id==='record'&&s.restored){
    report(run,'복원된 공동 증언','서쪽 제본소 노동자 두 사람이 같은 문서를 봉해 서로에게 건네는 모습이다.','click');
  }
  refresh(run);
}
function refresh(run){
  const {s,f}=run,labels={
    shutter:s.stage===0?'채광 손잡이 · 덧문 열기':'',
    prism:s.stage===1?(s.turning?'회전경 · 회전 중':'회전경 · 한 칸 돌리기'):'',
    record:s.restored?'복원된 유리창 · 증언 다시 읽기':s.stage===1?'기록창 · 두 사본 대조':''
  };
  for(const [id,label] of Object.entries(labels)){
    if(run.labels[id]===label)continue;
    run.labels[id]=label;const key=f.spec.id+'_'+id,p=f.sites[id];
    if(label)PF.spots.add({id:key,kind:'device',x:p.x,y:p.y,r:88,radiusInWorld:true,act:'cloister:'+id,
      floorHeight:p.h,holdAutoMove:!s.restored,label,available:()=>available(run,p),onUse:()=>use(run,id)});
    else PF.spots.remove(key);
  }
}
function stop(){
  if(current)for(const id of Object.keys(current.f.sites))PF.spots.remove(current.f.spec.id+'_'+id);
  current=null;
}
function begin(map){
  stop();const f=map.terrain?.cloister;if(!f)return;
  current={map,f,s:create(f,PF.save.data.story.exploration?.[f.spec.id]),labels:{}};refresh(current);
}
function tick(map,dt){
  const r=current;if(!r||r.map!==map||G.paused||lock||PF.win?.cur||PF.story?.busy?.()||PF.road?.frozen)return;
  const turning=r.s.turning;
  advance(r.s,r.f.spec,dt);
  if(turning&&!r.s.turning){
    const p=r.f.fixtures.prism,distance=Math.hypot(pl.x-p.x,(pl.gy-p.y)/D);
    if(distance<500)G.sv.sfx?.(r.s.aligned?'bell':'click',.33*(1-distance/500));
    refresh(r);
  }
}
Object.assign(api,{begin,stop,tick,forMap:map=>current?.map===map?current.s:null});
})();
