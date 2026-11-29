// A weighed charge dispatches the wheeled mould to the trunnion. The operator
// can tip it only while the wheels sit against the mechanical stop.
(function(){
'use strict';
const D=.58,clamp=v=>Math.max(0,Math.min(1,v));
function ease(v){const x=clamp(v);return x*x*(3-2*x);}
function create(spec,saved){
  const stage=[1,2,3].includes(saved?.stage)?saved.stage:0;
  const heat=stage===3||stage===2&&saved.cured?spec.pourSeconds+spec.coolSeconds:0;
  return {spec,stage,clock:0,heat,
    get phase(){return this.clock/spec.period;},
    get aligned(){return this.stage===1&&this.phase>=.44&&this.phase<=.68;},
    get pour(){return this.stage<2?0:clamp(this.heat/spec.pourSeconds);},
    get cool(){return this.stage<2?0:clamp((this.heat-spec.pourSeconds)/spec.coolSeconds);},
    get tilt(){const t=this.pour;return ease(t/.25)*(1-ease((t-.73)/.27));},
    get flow(){const t=this.pour;return ease((t-.17)/.13)*(1-ease((t-.70)/.13));},
    get wagon(){
      if(this.stage===0||this.stage===3)return 0;
      if(this.stage===2)return 1-ease((this.cool-.10)/.65);
      return ease((this.phase-.07)/.37)*(1-ease((this.phase-.68)/.27));
    }};
}
function advance(s,dt){
  if(s.stage===1){s.clock=(s.clock+dt)%s.spec.period;return;}
  if(s.stage!==2||s.cool===1)return;
  const end=s.spec.pourSeconds+s.spec.coolSeconds;
  s.heat=Math.min(end,s.heat+dt);
  if(s.heat===end)return 'cooled';
}
function action(s,id){
  if(id==='weigh'&&s.stage===0){s.stage=1;s.clock=0;return 'weighed';}
  if(id==='tap'&&s.stage===1){
    if(!s.aligned)return 'wait';
    s.stage=2;s.heat=0;return 'poured';
  }
  if(id==='stamp'){
    if(s.stage===3)return 'read';
    if(s.stage!==2)return;
    if(s.cool<1)return 'hot';
    s.stage=3;return 'awarded';
  }
}
const api={create,advance,action};
if(typeof module!=='undefined')module.exports=api;
if(typeof window==='undefined'||!window.RPG)return;
const PF=window.PF,G=window.RPG;
let current=null;
function save(s){
  const story=PF.save.data.story;
  (story.exploration||(story.exploration={}))[s.spec.id]={stage:s.stage,cured:s.cool===1};
  PF.save.commit();
}
function label(s,id){
  if(id==='weigh'&&s.stage===0)return '광석 저울 · 한 차분 계량';
  if(id==='tap'&&s.stage===1)return s.aligned?'광차 고정 · 용탕 붓기':'탕구 손잡이 · 광차 대기';
  if(id==='stamp'&&s.stage===2)return s.cool===1?'식은 주형 · 주물공 인장 꺼내기':'냉각대 · 주형 식는 중';
  if(id==='stamp'&&s.stage===3)return '주물공의 주조 기록';
  return '';
}
const reports={
  weighed:['광석 한 차분 계량','빈 주형을 실은 광차가 출발했습니다. 성문 안 손잡이에서 도착 신호에 맞춰 용탕을 부으세요.','railJoint'],
  wait:['광차 이동 중','선로 옆 줄무늬 팔이 위로 서고 손잡이와 선로의 등이 초록색이 되면 부을 수 있습니다.','click'],
  poured:['용탕 주입','쇳물이 주형에 찹니다. 성문을 지나 뒤쪽 냉각대에서 식은 인장을 꺼내세요.','railJoint'],
  hot:['주형 냉각 중','붉은 기운이 사라지면 집게로 인장을 꺼낼 수 있습니다.','click'],
  read:['주물공의 기록','“셋째 교대. 이 인장은 성문을 떠나지 않은 작업자들의 것이다.”','click']
};
function canOperate(run,p){
  return run===current&&run.map===PF.field.M&&!G.paused&&!lock&&G.hp>0&&!run.map.environmentRide&&!PF.win?.cur&&!PF.story?.busy?.()&&
    run.map.terrain.height(pl.x,pl.gy)===run.state.spec.high&&!run.map.terrain.resolve(pl.x,pl.gy,p.x,p.y,12).blocked;
}
function use(run,id){
  const s=run.state,p=run.hall.sites[id];
  if(Math.hypot(pl.x-p.x,(pl.gy-p.y)/D)>91||!canOperate(run,p))return;
  const result=action(s,id);if(!result)return;
  if(result==='awarded')G.hub.H.gold+=s.spec.reward;
  if(result==='weighed'||result==='poured'||result==='awarded')save(s);
  const [title,sub,sound]=result==='awarded'?['주물공의 인장 · '+s.spec.reward+' 크레딧','쇳물에 새긴 옛 작업반의 표식을 회수했습니다.','bell']:reports[result];
  run.map.msg={t:title,sub,c:'#ffbc82',t0:RT};
  G.sv.sfx?.(sound,.4);refresh(run);
}
function refresh(run){
  const s=run.state;
  for(const [id,p] of Object.entries(run.hall.sites)){
    const next=label(s,id);if(run.labels[id]===next)continue;
    run.labels[id]=next;const key=s.spec.id+'_'+id;
    if(next)PF.spots.add({id:key,kind:'device',x:p.x,y:p.y,r:91,radiusInWorld:true,act:'foundry:'+id,
      floorHeight:s.spec.high,label:next,holdAutoMove:s.stage<3,available:()=>canOperate(run,p),onUse:()=>use(run,id)});
    else PF.spots.remove(key);
  }
}
function stop(){
  if(!current)return;
  for(const id of Object.keys(current.hall.sites))PF.spots.remove(current.state.spec.id+'_'+id);
  current=null;
}
function begin(map){
  stop();const hall=map.terrain?.foundry;if(!hall)return;
  const state=create(hall.spec,PF.save.data.story.exploration?.[hall.spec.id]);
  current={map,hall,state,labels:{},nextPourSound:0};refresh(current);
}
function tick(map,dt){
  const r=current;if(!r||r.map!==map||G.paused||lock||PF.win?.cur||PF.story?.busy?.()||PF.road?.frozen)return;
  const s=r.state,wasAligned=s.aligned;
  const event=advance(s,dt);
  if(s.flow>.02&&s.heat>=r.nextPourSound){
    const [east,north]=s.spec.vessel,source=r.hall.point(east,north);
    const distance=Math.hypot(pl.x-source.x,(pl.gy-source.y)/D);
    if(distance<680)G.sv.sfx?.('moltenFlow',.55*s.flow*(1-distance/680));
    r.nextPourSound=s.heat+.15;
  }
  if(event==='cooled')save(s);
  if(event==='cooled'||!wasAligned&&s.aligned){
    const p=r.hall.sites[event==='cooled'?'stamp':'tap'],d=Math.hypot(pl.x-p.x,(pl.gy-p.y)/D);
    if(d<600)G.sv.sfx?.(event==='cooled'?'bell':'railJoint',.36*(1-d/600));
  }
  if(event||wasAligned!==s.aligned)refresh(r);
}
PF.anarchyFoundry={begin,tick,stop,forMap:map=>current?.map===map?current.state:null};
})();
