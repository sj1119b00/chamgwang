// The two guild landings share the same plan. A walk inside the hall always
// stays on its current floor until the player boards the counterweighted cage.
(function(){
'use strict';
const PF=window.PF,G=window.RPG;
const names=['lowerDesk','lowerCall','upperCall','stampDesk'];
const upper=id=>id==='upperCall'||id==='stampDesk';
const ease=value=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
let current=null;

function freightReady(s){
  const berth=PF.serviceMachines?.stateFor(s.map);
  return berth?.spec.id==='guildSortingBerth'&&(berth.stage===3||berth.stage===2&&berth.transfer<=0);
}
function label(s,id){
  if(upper(id)!==s.onDeck||s.motion)return '';
  if(id==='lowerCall')return s.position===1?'하역 승강차 · 하층 호출':'하역 승강차 · 상층 검인 회랑행';
  if(id==='upperCall')return s.position===0?'하역 승강차 · 상층 호출':'하역 승강차 · 하층 접수장행';
  if(id==='stampDesk'){
    if(s.stage===1)return '상층 화물 원장 · 청색 봉인 대조 및 검인';
    return s.stamped?'상층 화물 원장 · 검인 기록 읽기':'상층 화물 원장 · 반입 규정 열람';
  }
  if(s.stage===3)return '접수 계량대 · 인도증 다시 읽기';
  if(!s.stage&&!freightReady(s))return '접수 계량대 · 청색 봉인 화물 조회';
  if(s.position===1)return s.stage===2?'접수 계량대 · 검인 화물 호출':'접수 계량대 · 승강차 호출';
  if(s.stage===1)return '접수 계량대 · 승차 화물 확인';
  return s.stage===2?'접수 계량대 · 검인 화물 인도':'접수 계량대 · 청색 봉인 상차';
}
function refresh(s){
  for(const id of names){
    const value=label(s,id);
    if(value===s.labels[id])continue;
    s.labels[id]=value;
    const key=s.spec.id+'_'+id;
    if(!value){PF.spots.remove(key);continue;}
    const high=upper(id);
    PF.spots.add({id:key,kind:'device',...s.hall[id],r:id.endsWith('Desk')?108:116,
      label:value,act:'guildLift:'+id,guildFloor:high?1:0,floorHeight:high?s.hall.high:s.hall.low,
      onUse:()=>use(s,id)});
  }
}
function save(s){
  const story=PF.save.data.story;
  (story.exploration||(story.exploration={}))[s.spec.id]={stage:s.stage,visited:s.visited,dock:s.dock};
  PF.save.commit();
}
function notice(s,title,text,sound='click'){
  s.map.msg={t:title,sub:text,t0:RT,c:'#f7d789'};
  G.sv.sfx?.(sound,.42);
}
function loadOrRelease(s){
  if(!s.stage&&!freightReady(s)){
    notice(s,'접수 대기 · 청색 봉인 화물','항구의 선적 증서를 읽고 분류기에서 청색 봉인 상자를 하역선으로 보내세요.');
  }else if(s.stage===3){
    notice(s,'인도 완료 · 부두 수선 조합','갑판 수선공 열두 명의 공구가 보세 창고에서 반출되었다. 인도증에는 수령인 열두 명의 서명이 남아 있다.');
  }else if(s.position===1){
    dispatch(s,0,false);
  }else if(s.stage===1){
    notice(s,'청색 봉인 화물 · 상차 완료','동쪽 승강차에 올라 상층의 황동 인장과 봉인 번호를 대조하세요.');
  }else if(!s.stage){
    s.stage=1;save(s);
    notice(s,'청색 봉인 화물 상차','짐칸에 수선 공구 상자를 실었습니다. 승강차를 타고 상층 검인 회랑으로 올라가세요.','rise');
  }else{
    s.stage=3;G.hub.H.gold+=s.spec.reward;save(s);
    notice(s,'보세 화물 인도 · '+s.spec.reward+' 크레딧','검인된 공구 상자가 부두 수선 조합으로 인도되었습니다. 상층 원장에서 인도 번호를 열람할 수 있습니다.','bell');
  }
}
function readManifest(s){
  if(s.stage===1){
    s.stage=2;save(s);
    notice(s,'상층 원장 · 청색 봉인 검인','원장의 열두 자루와 실물 공구 수량이 일치합니다. 하층 계량대로 내려가 검인된 상자를 인도하세요.','bell');
  }else if(s.stamped){
    notice(s,'검인 원장 · 수선 조합 열두 명',s.registered?'인도 완료. 공구 대여금을 이유로 보류했던 열두 명의 작업 허가가 복원되었다.':'검인 완료. 하층 계량대에서 수령인의 서명을 받아야 한다.');
  }else{
    notice(s,'상층 원장 · 반입 규정','청색 봉인 화물은 하층 계량대에서 짐칸에 적재한 뒤 여기서 실물과 원장을 대조한다.');
  }
}
function dispatch(s,at,rider){
  const to=rider?1-at:at;
  s.motion={from:s.dock,to,rider,elapsed:0};
  if(rider){
    const start={x:pl.x,gy:pl.gy,height:s.surface.height(pl.x,pl.gy)};
    s.motion.board=start;
    G.sv.V.dash=null;anim.seq=null;pl.air=pl.airT=0;
    s.map.environmentRide={...start,guildLift:s.spec.id};
  }
  notice(s,rider?(to?'검인 회랑으로 상승합니다':'접수장으로 하강합니다'):'하역 승강차를 호출했습니다',
    rider?'짐칸의 계류핀이 잠겼습니다. 도착 종이 울리면 하차하세요.':'승강차가 정차하면 승강장 손잡이로 탑승하세요.','rise');
}
function use(s,id){
  if(current!==s||!label(s,id)||s.map.environmentRide||G.paused||lock||G.hp<=0||PF.win?.cur||PF.story?.busy?.())return;
  const p=s.hall[id],r=id.endsWith('Desk')?108:116;
  if(Math.hypot(pl.x-p.x,pl.gy-p.y)>r)return;
  if(id==='lowerDesk')loadOrRelease(s);
  else if(id==='stampDesk')readManifest(s);
  else{const at=upper(id)?1:0;dispatch(s,at,s.dock===at);}
  refresh(s);
}
function seat(s){
  const {motion:m,hall:h}=s,seconds=s.spec.liftSeconds;
  const enter=ease(m.elapsed/.69),exit=ease((m.elapsed-seconds+.65)/.65);
  const gate=m.to?h.upperCall:h.lowerCall,b=m.board;
  const x=mix(mix(b.x,h.lift.x,enter),gate.x,exit);
  const gy=mix(mix(b.gy,h.lift.y,enter),gate.y,exit);
  const height=mix(b.height,mix(h.low,h.high,s.position),enter);
  const dx=x-pl.x,dy=gy-pl.gy;
  pl.x=pl.home=x;pl.gy=gy;pl.groundHeight=height;
  for(const parts of [pl.scarf,pl.coat])for(const p of parts){
    p.x+=dx;p.y+=dy;if(Number.isFinite(p.px)){p.px+=dx;p.py+=dy;}
  }
  s.map.environmentRide={x,gy,height,guildLift:s.spec.id};
}
function tick(map,dt){
  const s=current;if(!s||s.map!==map||G.paused||lock||PF.win?.cur||PF.story?.busy?.())return;
  const m=s.motion;
  if(m){
    const seconds=s.spec.liftSeconds;
    m.elapsed=Math.min(seconds,m.elapsed+dt);
    // Boarding and alighting happen with the cage level with its respective sill.
    s.position=mix(m.from,m.to,ease((m.elapsed-.69)/(seconds-1.34)));
    if(m.rider)seat(s);
    if(m.elapsed>=seconds){
      s.position=s.dock=m.to;
      if(m.rider){
        s.onDeck=!!m.to;s.visited||=s.onDeck;
        map.environmentRide=null;
      }
      s.motion=null;save(s);
      notice(s,m.to?'상층 검인 회랑 도착':'하층 화물 접수장 도착',
        m.rider?(m.to?'서쪽 회랑 끝의 원장을 확인하세요.':'동쪽 계량대에서 화물을 접수하거나 인도하세요.'):'승강장 손잡이에서 탑승할 수 있습니다.','bell');
    }
  }
  refresh(s);
}
function stop(){
  const s=current;if(!s)return;
  current=null;
  if(s.map.environmentRide?.guildLift===s.spec.id)s.map.environmentRide=null;
  if(s.map.walkSurface===s.surface)s.map.walkSurface=null;
  for(const id of names)PF.spots.remove(s.spec.id+'_'+id);
}
function begin(map){
  stop();
  const h=map.terrain?.receivingHall;if(!h)return;
  const record=PF.save.data.story.exploration?.[h.spec.id],dock=record?.dock===1?1:0;
  const s={map,hall:h,spec:h.spec,labels:{},dock,position:dock,onDeck:false,visited:record?.visited===true,
    stage:[1,2,3].includes(record?.stage)?record.stage:0,motion:null,
    get moving(){return !!this.motion;},get riding(){return !!this.motion?.rider;},
    get stamped(){return this.stage>=2;},get registered(){return this.stage===3;},
    get cargo(){return ['waiting','aboard','sealed','released'][this.stage];}};
  s.surface={
    get state(){return s;},
    height(x,y){return (s.onDeck?h.upperFloor(x,y,0,s.position===1):null)??map.terrain.height(x,y);},
    resolve(ax,ay,bx,by,r){return s.onDeck?h.resolveUpper(ax,ay,bx,by,r,s.position===1):map.terrain.resolve(ax,ay,bx,by,r);},
    allowsSpot(spot){return !s.riding&&(s.onDeck?spot.guildFloor===1:spot.guildFloor!==1&&!(spot.guildFloor===0&&map.environmentRide));}
  };
  current=s;map.walkSurface=s.surface;refresh(s);
}
PF.guildLift={begin,tick,stop,forMap:map=>current?.map===map?current:null};
})();
