// Ground level on the condenser ramp changes continuously. Only the lower
// maintenance gallery passes beneath the existing arrival court.
(function(){
'use strict';
const PF=window.PF,G=window.RPG,D=.58,lowKeys=new Set(['gauge','sample','lower']);
const ease=v=>{const x=Math.max(0,Math.min(1,v));return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
let current=null;
function save(s){
  const story=PF.save.data.story;
  (story.exploration||(story.exploration={}))[s.data.spec.id]={stage:s.stage,dock:s.dock};
  PF.save.commit();
}
function message(s,t,sub,sound='click'){
  s.map.msg={t,sub,t0:RT,c:'#85ede8'};G.sv.sfx?.(sound,.42);
}
function label(s,id){
  if(s.motion||s.lower!==lowKeys.has(id))return '';
  if(id==='meter')return s.stage===0?'취수 계기반 · 기준 압력 채취':'취수 계기반 · 교정 압력 읽기';
  if(id==='gauge')return s.stage===1?s.matched?'차압계 · 두 바늘 일치 · 밸브 고정':'차압계 · 압력차 측정':'응축기 · 환수 밸브';
  if(id==='sample')return s.stage===2?(s.fill<1?'채수기 · 응축수 유입 중':'채수기 · 최초 응축수 회수'):s.stage===3?'채수기 · 마지막 보존 기록':'채수기 · 시료실 점검';
  if(s.stage<3)return '정비 승강차 · 냉각 압력 대기';
  const here=id==='upper'?1:0;
  return s.dock!==here?'정비 승강차 호출':here?'정비 승강차 · 하부 취수로행':'정비 승강차 · 연구 정거장행';
}
function refresh(s){
  for(const [id,p] of Object.entries(s.data.sites)){
    const text=label(s,id);if(s.labels[id]===text)continue;s.labels[id]=text;
    const key=s.data.spec.id+'_'+id;
    if(!text){PF.spots.remove(key);continue;}
    PF.spots.add({id:key,x:p.x,y:p.y,r:105,kind:'device',act:'intake:'+id,label:text,floorHeight:p.h,intakeLow:lowKeys.has(id),
      onUse:()=>use(s,id)});
  }
}
function use(s,id){
  if(current!==s||!label(s,id)||s.map.environmentRide||G.paused||lock||G.hp<=0||PF.win?.cur||PF.story?.busy?.())return;
  const p=s.data.sites[id];if(Math.hypot(p.x-pl.x,p.y-pl.gy)>105)return;
  if(id==='meter'){
    if(!s.stage){s.stage=1;s.clock=0;save(s);}
    message(s,'취수 기준압 · 0.73','동쪽 경사로를 내려가 차압계의 흰 바늘이 청록색 기준 바늘과 겹칠 때 환수 밸브를 고정하세요.','rise');
  }else if(id==='gauge'){
    if(s.stage===1&&s.matched){
      s.stage=2;s.fill=0;save(s);
      message(s,'환수 압력 고정','하부 배관이 차오릅니다. 남쪽 관을 따라 서쪽 채수기로 가세요.','bell');
    }else if(s.stage===1)message(s,'두 관의 압력이 다릅니다','흰 바늘이 청록색 눈금에 들어오면 다시 손잡이를 누르세요.','railJoint');
    else message(s,s.stage?'환수 압력 유지 중':'기준압이 비어 있습니다',s.stage?'냉각수가 서쪽 채수기로 흐릅니다.':'정거장 앞 상부 계기반에서 기준압을 채취하세요.');
  }else if(id==='sample'){
    if(s.stage===2&&s.fill===1){
      s.stage=3;G.hub.H.gold+=s.data.spec.reward;save(s);
      message(s,'최초 응축수 보존 · '+s.data.spec.reward+' 크레딧','표본병에 최초 배양실의 냉각수가 담겼습니다. 서쪽 정비 승강차의 압력 잠금이 풀렸습니다.','bell');
    }else if(s.stage===3)message(s,'보존 기록 · 배양실 첫날','“생체 신호가 돌아올 때까지 환수 펌프를 멈추지 말 것.” 표본병의 봉인 옆에 첫 교대자의 시간이 새겨져 있다.');
    else message(s,'응축수 시료실',s.stage===2?'냉각수가 격막을 지나고 있습니다.':'동쪽 차압계에서 환수 압력을 먼저 맞추세요.');
  }else if(s.stage<3){
    message(s,'승강차 압력 잠금','응축수 표본을 회수하면 정비 승강차를 쓸 수 있습니다. 동쪽 경사로는 양방향으로 열려 있습니다.');
  }else{
    const at=id==='upper'?1:0,rider=s.dock===at,to=rider?1-at:at;
    s.motion={from:s.dock,to,rider,time:0,board:{x:pl.x,gy:pl.gy,h:s.surface.height(pl.x,pl.gy)}};
    if(rider){
      G.sv.V.dash=null;anim.seq=null;pl.air=pl.airT=0;
      s.map.environmentRide={x:pl.x,gy:pl.gy,height:s.motion.board.h,intake:s.data.spec.id};
    }
    message(s,rider?(to?'상부 연구 정거장으로 상승':'하부 취수로로 하강'):'정비 승강차 호출',rider?'도착 종이 울리면 승강장에서 내립니다.':'정차한 뒤 승강장 손잡이로 탑승하세요.','rise');
  }
  refresh(s);
}
function advanceCar(s,dt){
  const m=s.motion,h=s.data.nodes,seconds=s.data.spec.liftSeconds;
  m.time=Math.min(seconds,m.time+dt);
  s.position=mix(m.from,m.to,ease((m.time-.55)/(seconds-1.1)));
  if(m.rider){
    const on=ease(m.time/.55),off=ease((m.time-seconds+.55)/.55),exit=m.to?h.upper:h.lower;
    const x=mix(mix(m.board.x,h.shaft.x,on),exit.x,off),gy=mix(mix(m.board.gy,h.shaft.y,on),exit.y,off);
    const height=mix(m.board.h,mix(h.shaft.h,h.upper.h,s.position),on),dx=x-pl.x,dy=gy-pl.gy;
    pl.x=pl.home=x;pl.gy=gy;pl.groundHeight=height;
    for(const pieces of [pl.scarf,pl.coat])for(const p of pieces){
      p.x+=dx;p.y+=dy;if(Number.isFinite(p.px)){p.px+=dx;p.py+=dy;}
    }
    s.map.environmentRide={x,gy,height,intake:s.data.spec.id};
  }
  if(m.time===seconds){
    s.dock=s.position=m.to;s.motion=null;
    if(m.rider){s.lower=!m.to;s.map.environmentRide=null;}
    save(s);message(s,m.to?'상부 승강장 도착':'취수로 승강장 도착',m.rider?'승강차에서 내렸습니다.':'정비 승강차가 정차했습니다.','bell');
  }
}
function walkSurface(s){
  const data=s.data,terrain=s.map.terrain;
  function resolve(ax,ay,bx,by,r=34){
    if(s.lower&&data.lowerFloor(ax,ay)==null)s.lower=false;
    if(!s.lower){
      const result=terrain.resolve(ax,ay,bx,by,r),low=data.lowerFloor(result.x,result.y,r);
      if(low!=null&&low<-120&&Math.abs(terrain.height(result.x,result.y)-low)<2)s.lower=true;
      return result;
    }
    const n=Math.max(1,Math.ceil(Math.hypot(bx-ax,(by-ay)/D)/22)),dx=(bx-ax)/n,dy=(by-ay)/n;
    let blocked=false;
    function allowed(x,y){
      const h=data.lowerFloor(x,y,r);
      return h!=null&&!data.obstructs(x,y,r,h);
    }
    for(let i=0;i<n;i++){
      if(allowed(ax+dx,ay+dy)){ax+=dx;ay+=dy;}
      else{blocked=true;if(dx&&allowed(ax+dx,ay))ax+=dx;else if(dy&&allowed(ax,ay+dy))ay+=dy;else break;}
    }
    const ramp=data.rampFloor(ax,ay,r);
    if(ramp!=null&&ramp>-80)s.lower=false;
    return {x:ax,y:ay,blocked};
  }
  return {state:s,resolve,
    height:(x,y)=>(s.lower?data.lowerFloor(x,y):null)??terrain.height(x,y),
    allowsSpot:p=>!s.riding&&(s.lower?p.intakeLow===true:p.intakeLow!==true)};
}
function begin(map){
  stop();const data=map.terrain?.research?.intake;if(!data)return;
  const stored=PF.save.data.story.exploration?.[data.spec.id],stage=[1,2,3].includes(stored?.stage)?stored.stage:0;
  const dock=stage===3&&stored.dock===1?1:0;
  const s={map,data,stage,lower:false,clock:0,fill:stage>=2?1:0,position:dock,dock,motion:null,labels:{},
    get pressure(){return this.stage>=2?.73:.50-.32*Math.cos(2*Math.PI*this.clock/data.spec.period);},
    get matched(){return Math.abs(this.pressure-.73)<=.095;},get moving(){return !!this.motion;},
    get riding(){return !!this.motion?.rider;},get onDeck(){return this.lower;}};
  current=s;s.surface=walkSurface(s);map.walkSurface=s.surface;refresh(s);
}
function tick(map,dt){
  const s=current;if(!s||s.map!==map||G.paused||lock||PF.win?.cur||PF.story?.busy?.())return;
  s.clock=(s.clock+dt)%s.data.spec.period;
  if(s.stage===2)s.fill=Math.min(1,s.fill+dt/2.85);
  if(s.motion)advanceCar(s,dt);
  refresh(s);
}
function stop(){
  const s=current;if(!s)return;current=null;
  if(s.map.walkSurface===s.surface)s.map.walkSurface=null;
  if(s.map.environmentRide?.intake===s.data.spec.id)s.map.environmentRide=null;
  for(const id of Object.keys(s.data.sites))PF.spots.remove(s.data.spec.id+'_'+id);
}
PF.intakeCircuit={begin,tick,stop,forMap:map=>current?.map===map?current:null};
})();
