// The sorting drum keeps turning while the courier walks to the street.
(function(){
'use strict';
function create(spec,saved){
  return {stage:saved==='carrying'||saved==='delivered'?saved:'ready',phase:0,aligned:false,spec};
}
function advance(s,dt){
  s.phase=(s.phase+dt/s.spec.period)%1;
  s.aligned=s.phase>=s.spec.greenFrom;
}
function operate(s,stop){
  if(stop==='station'&&s.stage==='ready'){
    if(!s.aligned)return 'wait';
    s.stage='carrying';return 'collect';
  }
  if(stop==='delivery'&&s.stage==='carrying'){
    s.stage='delivered';return 'stamp';
  }
}
const api={create,advance,operate};
if(typeof module!=='undefined')module.exports=api;
if(typeof window==='undefined'||!window.RPG)return;
const PF=window.PF,G=window.RPG;
let current=null;
function stop(){
  if(!current)return;
  for(const id of ['station','delivery'])PF.spots.remove(current.state.spec.id+'_'+id);
  delete current.map.dispatch;
  current=null;
}
function begin(map){
  stop();
  const hall=map.terrain?.dispatchHall,spec=map.regional?.design.dispatchHall?.service;
  if(!hall||!spec)return;
  const state=create(spec,PF.save.data.story.exploration?.[spec.id]);
  current={map,state,hall,labels:{}};
  map.dispatch=state;
  refresh(current);
}
function use(run,id){
  if(run!==current||run.map!==PF.field.M||lock||G.paused||G.hp<=0||run.map.environmentRide)return;
  const s=run.state,p=run.hall[id],support=id==='station'?'hall':'street';
  if((pl.groundSupport||'street')!==support||Math.hypot(pl.x-p.x,(pl.gy-p.y)/G.sv.FSY)>98)return;
  const result=operate(s,id);
  if(!result)return;
  if(result==='wait'){
    run.map.msg={t:'배차표 인쇄 중',sub:'회전통의 초록등이 켜지면 배차표를 뽑을 수 있습니다.',c:'#f3b060',t0:RT};
    G.sv.sfx?.('click');return;
  }
  const story=PF.save.data.story;
  (story.exploration||(story.exploration={}))[s.spec.id]=s.stage;
  if(result==='stamp')G.hub.H.gold+=s.spec.reward;
  PF.save.commit();
  if(result==='collect'){
    run.map.msg={t:'야간 배차표 수령',sub:'승강장 쪽 계단을 올라가 주황색 검표기에 배차표를 넣으세요.',c:'#83f3d4',t0:RT};
    G.sv.sfx?.('railJoint',.4);
  }else{
    run.map.msg={t:'배차표 검표 완료 · '+s.spec.reward+' 크레딧',sub:'다음 화물편에 지하 시장의 우편 자루가 실립니다.',c:'#f2bf74',t0:RT};
    G.sv.sfx?.('bell',.42);
  }
  G.sv.burst?.(p.x,p.y,5,{s0:8,s1:42,vz:95,size:3,c:result==='collect'?'#82f4db':'#f4b45a'});
  refresh(run);
}
function refresh(run){
  const s=run.state;
  for(const id of ['station','delivery']){
    const station=id==='station';
    const label=station?(s.stage==='ready'?(s.aligned?'배차표 뽑기':'배차 회전통 · 인쇄 중'):''):(s.stage==='carrying'?'야간 배차표 검표':'');
    if(run.labels[id]===label)continue;
    run.labels[id]=label;
    const key=s.spec.id+'_'+id;
    if(!label){PF.spots.remove(key);continue;}
    PF.spots.add({id:key,kind:'device',...run.hall[id],groundSupport:station?'hall':'street',radiusInWorld:true,
      r:98,label,onUse:()=>use(run,id)});
  }
}
function tick(map,dt){
  if(!current||current.map!==map||G.paused||lock||PF.win?.cur||PF.story?.cur||PF.road?.frozen)return;
  const wasAligned=current.state.aligned;
  advance(current.state,dt);
  if(!wasAligned&&current.state.aligned&&pl.groundSupport==='hall'){
    const p=current.hall.station,d=Math.hypot(pl.x-p.x,(pl.gy-p.y)/G.sv.FSY);
    if(d<620)G.sv.sfx?.('railJoint',.26*(1-d/620));
  }
  refresh(current);
}
PF.dispatchService={...api,begin,tick,stop};
})();
