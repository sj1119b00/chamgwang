(function(){
'use strict';
const channel=s=>Math.floor(s.clock/.95)%3, lane=s=>Math.floor(s.clock/2)%3;
const liveLaser=s=>s.stage<2&&s.clock%4.2>=3.25;
const types={
  spectrometer:{
    label(s,id){
      if(id==='console')return s.stage===0?'배양 기록 · 투영기 기동':'';
      if(id==='analyzer')return s.stage===1?'분광 렌즈 · '+(Math.cos(s.clock*2.1)>.25?'청색 파형 일치':'위상 회전 중'):'';
      return s.stage===2&&!s.transfer?'연구 보관대 · 에코 기록 회수':'';
    },
    use(s,id){
      if(id==='console'&&s.stage===0){s.stage=1;s.clock=0;return ['배양 기록 투영','서쪽 배양 기둥에서 두 가닥의 청색 빛이 겹칠 때 렌즈를 고정하세요.'];}
      if(id==='analyzer'&&s.stage===1){
        if(Math.cos(s.clock*2.1)<=.25)return ['파형이 분리돼 있습니다','푸른 고리와 흰 고리가 맞물리는 순간을 기다리세요.'];
        s.stage=2;s.transfer=2.4;return ['분광 파형 고정','동쪽 보관대에서 원본 에코를 인수하세요.'];
      }
      if(id==='record'&&s.stage===2&&!s.transfer){s.stage=3;return ['배양 에코 기록 복원','투영은 마지막 연구원의 출입 시간을 가리킨다.'];}
    }
  },
  sluice:{
    label(s,id){
      if(id==='intake')return s.stage===0?'취수구 · 우회 수로 개방':'';
      if(id==='governor')return s.stage===1?'수차 제동 · '+(s.clock%3.8>1.55&&s.clock%3.8<3.12?'녹색 부표':'부표가 오르는 중'):'';
      return s.stage===2&&!s.transfer?'종자 보관함 · 침수 전 표본 회수':'';
    },
    use(s,id){
      if(id==='intake'&&!s.stage){s.stage=1;s.clock=0;return ['우회 수로 개방','왼쪽 조속기에서 녹색 부표와 수차의 홈을 맞추세요.'];}
      if(id==='governor'&&s.stage===1){
        const cycle=s.clock%3.8;
        if(cycle<=1.55||cycle>=3.12)return ['수차가 부하를 받고 있습니다','부표가 녹색 눈금에 닿을 때 제동하세요.'];
        s.stage=2;s.transfer=s.spec.transferTime;return ['감압 수문 개방','물이 빠지는 동안 석축을 따라 남쪽 징검길로 돌아가세요.'];
      }
      if(id==='seed'&&s.stage===2&&!s.transfer){s.stage=3;return ['침수 전 종자 표본 회수','갈대와 작은 나무의 첫 종자를 둑지기에게 돌려줍니다.'];}
    }
  },
  circuit:{
    label(s,id){
      if(id==='feeder')return s.stage===0?'보조 회로 · 기준 파형 채취':'';
      if(id==='selector')return s.stage===1?s.spec.phases[s.order[s.index]]+' '+(s.order[s.index]+1)+'번 · 현재 접점 '+(channel(s)+1):'';
      return s.stage===2&&!s.transfer?'회선실 · 보정 원본 복원':'';
    },
    use(s,id){
      if(id==='feeder'&&!s.stage){
        s.order=[...s.map.nodes].sort((a,b)=>Number(a.done)-Number(b.done)||a.index-b.index).map(n=>n.index);
        s.stage=1;s.clock=0;return ['기준 파형을 채취했습니다','서쪽 분배기의 세 접점을 순서대로 동기화하세요.'];
      }
      if(id==='selector'&&s.stage===1){
        if(channel(s)!==s.order[s.index]){s.index=0;return ['위상 불일치','중성선으로 복귀했습니다. 첫 번째 접점부터 다시 동기화하세요.'];}
        s.index++;
        if(s.index<3)return ['접점 '+s.index+' 연결',s.spec.phases[s.order[s.index]]+' 채널을 기다리세요.'];
        s.stage=2;s.transfer=1.6;return ['잔류 전하 방전','차폐막이 해제되면 서쪽 회선실에 진입하세요.'];
      }
      if(id==='vault'&&s.stage===2&&!s.transfer){
        s.stage=3;return ['관제실 보정 원본 복원','“사람의 기억을 떼어 내도 신호는 스스로를 사람이라 불렀다.”'];
      }
    }
  },
  freight:{
    label(s,id){
      if(id==='east'||id==='west'){
        if(s.stage!==3||s.voyage)return '';
        return s.side===id?'도선 승선 · '+(id==='east'?'서안행':'동안행'):'도선 호출';
      }
      if(id==='manifest')return !s.stage?'화물 증서 · 선적 대조':'';
      if(id==='sorter')return s.stage===1?'분기 개방 · '+s.spec.cargo[lane(s)]:'';
      return s.stage===2&&!s.transfer?'인수증 회수 · 선박 인도':'';
    },
    use(s,id){
      if((id==='east'||id==='west')&&s.stage===3&&!s.voyage){
        const rider=s.side===id,to=rider?(id==='east'?'west':'east'):id;
        s.voyage={from:s.side,to,rider,elapsed:0};
        return [rider?'부두 도선 출항':'도선 호출',to==='east'?'동쪽 계류장으로 이동합니다.':'서쪽 계류장으로 이동합니다.'];
      }
      if(id==='manifest'&&!s.stage){s.stage=1;s.clock=0;return ['부두 화물 대조','청색 봉인 상자가 분류기를 지날 때 하역선으로 분기하세요.'];}
      if(id==='sorter'&&s.stage===1){
        if(lane(s)!==s.spec.priority)return ['다른 행선지의 화물','통과시킨 뒤 청색 봉인을 기다리세요.'];
        s.stage=2;s.transfer=s.spec.transferTime;return ['청색 봉인 · 우현 선적','크레인이 선박에 화물을 내려놓으면 부두 끝의 인수증을 받으세요.'];
      }
      if(id==='delivery'&&s.stage===2&&!s.transfer){s.stage=3;return ['선적 인수증 회수','장부 한 행에서 하역 인부들의 압류가 말소되었습니다.'];}
    }
  }
};
function create(map,entry){
  const spec=map.regional?.design.service;
  if(!spec||!types[spec.kind])return null;
  const o=map.regional.sites.O,sites={};
  for(const [k,[dx,dy]] of Object.entries(spec.sites))sites[k]={x:o.x+dx,y:o.y+dy};
  const stage=[1,2,3].includes(entry?.stage)?entry.stage:0;
  const order=Array.isArray(entry?.order)&&[0,1,2].every(i=>entry.order.includes(i))?entry.order:[0,1,2];
  return {map,spec,sites,stage,order,index:0,clock:0,transfer:0,side:'east',boatT:1,voyage:null,labels:{},hits:new Set()};
}
function use(s,id){return types[s.spec.kind].use(s,id);}
function advance(s,dt){s.clock+=dt;s.transfer=Math.max(0,s.transfer-dt);}
function distanceToLine(x,z,a,b){
  const dx=b.x-a.x,dz=b.z-a.z,f=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-a.x-dx*f,z-a.z-dz*f);
}
const api={create,use,advance,channel,lane,liveLaser,distanceToLine};
if(typeof module!=='undefined')module.exports=api;
if(typeof window==='undefined'||!window.RPG)return;
const PF=window.PF,G=RPG;
let state=null;
function gate(s,closed){
  if(!s.spec.gate)return;
  const [dx,dy]=s.spec.gate,o=s.map.regional.sites.O;
  const [rx,rz]=s.spec.gateRadius||[125,12];
  s.map.terrain?.setBarrier(s.spec.id,closed?{x:o.x+dx,y:o.y+dy,rx,rz}:null);
}
function stop(){
  if(!state)return;
  if(state.map.environmentRide?.service===state.spec.id)state.map.environmentRide=null;
  for(const id in state.sites)PF.spots.remove(state.spec.id+'_'+id);
  gate(state,false);state=null;
}
function begin(map){
  stop();const spec=map.regional?.design.service;
  if(!spec)return;
  state=create(map,PF.save.data.story.services?.[spec.id]);if(!state)return;
  if(spec.beam){const o=map.regional.sites.O;state.beam=spec.beam.map(([x,y])=>({x:o.x+x,z:(o.y+y)/G.sv.FSY}));}
  if(spec.kind==='sluice')map.terrain?.setDrainage?.(state.stage>=2?1:0);
  gate(state,state.stage<2);refresh(state);
}
function activate(s,id){
  if(state!==s||G.paused||lock||PF.story?.cur||PF.win?.cur||PF.story?.inConversation?.())return;
  const point=s.sites[id];if(Math.hypot(point.x-pl.x,point.y-pl.gy)>172)return;
  const before=s.stage,result=use(s,id);if(!result)return;
  if(s.voyage?.rider&&!s.voyage.board){
    s.voyage.board={x:pl.x,gy:pl.gy,h:s.map.terrain.height(pl.x,pl.gy)};
    anim.seq=null;G.sv.V.dash=null;pl.air=pl.airT=0;
    seatFerry(s,0);
  }
  if(s.stage!==before){
    const story=PF.save.data.story,entries=story.services||(story.services={});
    entries[s.spec.id]={stage:s.stage,order:s.order};
    if(s.stage===3)G.hub.H.gold+=s.spec.reward;
    PF.save.commit();
  }
  const payout=s.stage===3&&before!==s.stage?' · '+s.spec.reward+' 크레딧':'';
  s.map.msg={t:result[0]+payout,sub:result[1],t0:RT,c:'#a9e7e4'};
  G.sv.sfx?.(s.stage===3?'bell':s.transfer?'rise':'click',.42,.36);
  refresh(s);
}
function refresh(s){
  for(const [id,p] of Object.entries(s.sites)){
    const label=types[s.spec.kind].label(s,id);
    if(label===s.labels[id])continue;
    s.labels[id]=label;const spot=s.spec.id+'_'+id;
    if(!label){PF.spots.remove(spot);continue;}
    PF.spots.add({id:spot,kind:'device',...p,r:172,act:'service:'+id,label,onUse:()=>activate(s,id)});
  }
}
const easeStep=n=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t);};
function seatFerry(s,k){
  const o=s.map.regional.sites.O,f=s.spec.ferry,trip=s.voyage;
  const bx=o.x+f.west[0]+(f.east[0]-f.west[0])*s.boatT;
  const by=o.y+f.west[1]+(f.east[1]-f.west[1])*s.boatT;
  const b=trip.board,port=s.sites[trip.to],on=easeStep(k/.12),off=easeStep((k-.85)/.15);
  const blend=(a,b,t)=>a+(b-a)*t;
  const x=blend(blend(b.x,bx,on),port.x,off),gy=blend(blend(b.gy,by,on),port.y,off);
  const height=blend(blend(b.h,f.deck,on),s.map.terrain.height(port.x,port.y),off);
  s.map.environmentRide={x,gy,height,service:s.spec.id};
  const dx=x-pl.x,dy=gy-pl.gy;pl.x=pl.home=x;pl.gy=gy;
  for(const n of [...pl.scarf,...pl.coat]){n.x+=dx;n.y+=dy;if(Number.isFinite(n.px)){n.px+=dx;n.py+=dy;}}
}
function tick(map,dt){
  const s=state;if(!s||s.map!==map||G.paused||lock||PF.story?.cur||PF.win?.cur)return;
  const old=s.transfer;advance(s,dt);
  if(old&&s.spec.kind==='sluice')map.terrain?.setDrainage?.(1-s.transfer/s.spec.transferTime);
  if(s.voyage){
    const trip=s.voyage,k=Math.min(1,(trip.elapsed+=dt)/s.spec.ferry.seconds),u=easeStep((k-.12)/.73);
    s.boatT=trip.from==='east'?1-u:u;
    if(trip.rider)seatFerry(s,k);
    if(k===1){if(trip.rider)s.map.environmentRide=null;s.side=trip.to;s.voyage=null;G.sv.sfx?.('bell',.3);}
  }
  if(old&&!s.transfer)gate(s,false);
  if(s.beam){
    if(!liveLaser(s))s.hits.clear();
    else{
      const [a,b]=s.beam;
      if(!s.hits.has(pl)&&distanceToLine(pl.x,pl.gy/G.sv.FSY,a,b)<42&&(pl.air||0)<80){
        s.hits.add(pl);G.sv.hurt(G.api.maxHp()*.08,{x:a.x,y:a.z*G.sv.FSY,environment:s.spec.id});
      }
      for(const e of G.sv.V.en)if(!e.dead&&!e.d.node&&!e.d.boss&&!e.acceptDamage&&!s.hits.has(e)&&distanceToLine(e.x,e.y/G.sv.FSY,a,b)<50&&(e.z||0)<80){
        s.hits.add(e);G.sv.dmg(e,e.max*.34,{sx:a.x,sy:a.z*G.sv.FSY,stun:.32});
      }
    }
  }
  refresh(s);
}
function stateFor(map){return state?.map===map?state:null;}
PF.serviceMachines=Object.assign(api,{begin,stop,tick,stateFor});
PF.controlCircuit={stateFor:map=>stateFor(map)?.spec.kind==='circuit'?state:null};
})();
