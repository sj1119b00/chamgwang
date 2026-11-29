// A nursery graft grows in two runs. The seed case opens only after the
// second root bears the surveyor across and releases its pollen.
(function(){
'use strict';
const PF=window.PF,G=window.RPG;
const keys=['collar','stump','herbarium'];
let current=null;
function ready(s){
  const old=PF.serviceMachines?.stateFor(s.map);
  return old?.spec.id==='daintreeSeedBank'&&old.stage===3;
}
function save(s){
  const story=PF.save.data.story;
  (story.exploration||(story.exploration={}))[s.f.spec.id]={stage:s.stage,pollen:s.pollen};
  PF.save.commit();
}
function message(s,t,sub,cue='click'){
  s.map.msg={t,sub,c:'#a6e7a3',t0:RT};G.sv.sfx?.(cue,.42);
}
function label(s,id){
  if(id==='collar')return s.stage?'접목대 · 왕복 뿌리길 안내':ready(s)?'접목대 · 보존 종자 심기':'접목대 · 보존 종자 조회';
  if(id==='stump'){
    if(s.stage!==1)return s.stage>=2?'그루터기 · 수로 날개 확인':'';
    if(s.growth[0]<1)return '그루터기 · 뿌리 도착 대기';
    return s.matched?'물살 일치 · 수로 날개 열기':'그루터기 · 물살 눈금 확인';
  }
  if(s.stage===3)return '온실 표본함 · 복원 기록 읽기';
  if(s.stage===2)return s.pollen?'온실 표본함 · 꽃가루 봉인':'온실 표본함 · 꽃가루 대기';
  return '범람원 온실 · 휴면 표본 기록';
}
function refresh(s){
  for(const key of keys){
    const value=label(s,key);if(value===s.labels[key])continue;s.labels[key]=value;
    const id=s.f.spec.id+'_'+key;
    if(!value){PF.spots.remove(id);continue;}
    const p=s.f.sites[key];
    PF.spots.add({id,kind:'device',act:'floodplain:'+key,x:p.x,y:p.y,r:100,label:value,floorHeight:p.h,onUse:()=>use(s,key)});
  }
}
function use(s,key){
  if(current!==s||s.map.environmentRide||G.paused||lock||G.hp<=0||PF.win?.cur||PF.story?.busy?.())return;
  const p=s.f.sites[key];if(!label(s,key)||Math.hypot(pl.x-p.x,pl.gy-p.y)>100||Math.abs(s.map.terrain.height(pl.x,pl.gy)-p.h)>58)return;
  if(key==='collar'){
    if(!s.stage&&ready(s)){
      s.stage=1;save(s);
      message(s,'범람원 종자 접목','뿌리가 물속 그루터기까지 뻗습니다. 끝이 닿으면 건너가 수로 날개를 여세요.','rise');
    }else if(!s.stage){
      message(s,'물에 잠긴 종자가 필요합니다','기존 취수구와 수차를 조작한 뒤 중앙 종자 보관소에서 표본을 회수하세요.');
    }else message(s,'범람원 왕복 뿌리길','그루터기에서 서쪽 온실로 건너면 발밑에서 꽃가루가 묻습니다. 온실 뒤 돌계단은 옛 서쪽 둑길로 이어집니다.');
  }else if(key==='stump'){
    if(s.stage===1&&s.growth[0]===1&&s.matched){
      s.stage=2;save(s);
      message(s,'그루터기 곁수로 개방','서쪽 뿌리에 물이 오릅니다. 온실 쪽으로 뿌리를 걸어 꽃가루를 나르세요.','bell');
    }else if(s.stage===1)message(s,'물살이 날개를 밀고 있습니다','노란 날개가 청록 눈금을 지날 때 손잡이를 다시 누르세요.','railJoint');
    else message(s,'곁수로가 열려 있습니다','물이 두 뿌리 사이를 지나 온실로 흐릅니다.');
  }else if(s.stage===2&&s.pollen){
    s.stage=3;G.hub.H.gold+=s.f.spec.reward;save(s);
    message(s,'범람원 종자원 복원 · '+s.f.spec.reward+' 크레딧','건너온 뿌리의 꽃가루를 표본함에 봉인했습니다. 서쪽 계단으로 둑길에 돌아갈 수 있습니다.','bell');
  }else if(s.stage===3){
    message(s,'범람원 온실 · 복원 기록','“물길 둘을 다 건넌 씨앗만 다음 범람을 기억한다.” 뿌리와 서쪽 계단 모두 다시 걸을 수 있습니다.');
  }else message(s,'범람원 온실의 빈 표본함','그루터기에서 서쪽 뿌리를 끝까지 걸어 살아 있는 꽃가루를 가져오세요.');
  refresh(s);
}
function tick(map,dt){
  const s=current;if(!s||s.map!==map||G.paused||lock||PF.win?.cur||PF.story?.busy?.())return;
  s.phase=(s.phase+dt/s.f.spec.period)%1;
  for(let i=0;i<2;i++)if(s.stage>i&&s.growth[i]<1){
    map.terrain.setRootGrowth(i,Math.min(1,s.growth[i]+dt/s.f.spec.growSeconds[i]));
  }
  const root=map.environmentRide?null:s.f.rootAt(pl.x,pl.gy,0);
  for(let i=0;i<2;i++){
    const weight=root?.index===i&&root.t>.09&&root.t<.91||map.rootTraffic.loaded(i)?1:0;
    s.load[i]+=(weight-s.load[i])*(1-Math.exp(-dt*5));
  }
  if(s.stage===2&&!s.pollen&&root?.index===1){
    if(root.t<.41)s.crossing=true;
    if(s.crossing&&root.t>=.73){
      s.pollen=true;save(s);message(s,'발밑에서 꽃가루가 묻었습니다','서쪽 온실 표본함까지 가져가세요.','bell');
    }
  }else if(!root&&s.stage===2&&!s.pollen)s.crossing=false;
  refresh(s);
}
function stop(){
  const s=current;if(!s)return;current=null;
  s.map.rootTraffic.clear();delete s.map.rootTraffic;
  for(const k of keys)PF.spots.remove(s.f.spec.id+'_'+k);
  s.load.fill(0);
}
function begin(map){
  stop();const f=map.terrain?.floodplain;if(!f)return;
  const record=PF.save.data.story.exploration?.[f.spec.id],stage=[1,2,3].includes(record?.stage)?record.stage:0;
  const s={map,f,stage,growth:f.growth,load:f.load,phase:0,labels:{},crossing:false,pollen:stage===3||stage===2&&record?.pollen===true,
    get matched(){return this.phase>=.30&&this.phase<=.61;},get vane(){return Math.cos(2*Math.PI*(this.phase-.455));}};
  current=s;f.load.fill(0);
  map.rootTraffic=PF.floodplainTraffic.create(map.terrain);
  for(let i=0;i<2;i++)map.terrain.setRootGrowth(i,stage>i?1:0);
  refresh(s);
}
PF.floodplain={begin,tick,stop,forMap:map=>current?.map===map?current:null};
})();
