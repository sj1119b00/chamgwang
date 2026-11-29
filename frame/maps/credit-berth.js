// A shore crew receives a single sling of pilot lamps from the moored lighter.
// Progress measures the whole hoist cycle, including the return of the empty hook.
(function(){
'use strict';
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const ranges={idle:[0,0],booked:[0,0],crossing:[0,.70],spotting:[.70,.70],lowering:[.70,1],landed:[1,1],claimed:[1,1]};
function create(spec,record){
  const phase=Object.hasOwn(ranges,record?.phase)?record.phase:'idle';
  const [lo,hi]=ranges[phase];
  const s={phase,progress:clamp(Number.isFinite(record?.progress)?record.progress:lo,lo,hi),
    hold:Math.max(0,Number.isFinite(record?.hold)?record.hold:0),
    catchOffset:clamp(Number.isFinite(record?.catchOffset)?record.catchOffset:0,-7,7),
    get sway(){
      if(this.phase==='crossing')return 24*Math.sin(Math.PI*.5*clamp((this.progress-.48)/.22,0,1));
      if(this.phase==='spotting')return 24*Math.exp(-this.hold*.27)*Math.cos(this.hold*2.45);
      if(this.phase==='lowering')return this.catchOffset*(1-clamp((this.progress-.70)/.21,0,1));
      return 0;
    },
    get aligned(){return this.phase==='spotting'&&Math.abs(this.sway)<=7;}
  };
  function act(site){
    if(s.phase==='idle'&&site==='receipt')s.phase='booked';
    else if(s.phase==='booked'&&site==='winch')s.phase='crossing';
    else if(s.phase==='spotting'&&site==='receipt'&&s.aligned){
      s.catchOffset=s.sway;s.phase='lowering';
    }else if(s.phase==='landed'&&site==='receipt')s.phase='claimed';
    else return false;
    return true;
  }
  function step(dt){
    if(!(dt>0)||!Number.isFinite(dt))return false;
    if(s.phase==='spotting'){s.hold+=dt;return false;}
    if(s.phase!=='crossing'&&s.phase!=='lowering')return false;
    const end=s.phase==='crossing'?.70:1;
    s.progress=Math.min(end,s.progress+dt/spec.hoistSeconds);
    if(s.progress!==end)return false;
    s.phase=end===1?'landed':'spotting';return true;
  }
  const recordNow=()=>({phase:s.phase,progress:s.progress,hold:s.hold,catchOffset:s.catchOffset});
  return {state:s,act,step,recordNow};
}
if(typeof module!=='undefined')module.exports={create};
if(typeof window==='undefined')return;
const PF=window.PF,G=window.RPG;
let run=null;
const labels={
  idle:{receipt:'도선 등화 세트 · 하역표 받기'},
  booked:{winch:'부두 권양기 · 등화 상자 인양'},
  crossing:{receipt:'유도대 · 화물 접근 중'},
  spotting:{receipt:'유도대 · 흔들림 확인'},
  lowering:{receipt:'유도대 · 등화 상자 착상 중'},
  landed:{receipt:'도선 등화 · 수령인 서명'},
  claimed:{receipt:'도선 조합 · 수령증 읽기'}
};
function live(r){
  return run===r&&PF.field.M===r.map&&!G.paused&&G.hp>0&&!lock&&!PF.story?.busy?.()&&!PF.win?.cur&&!PF.road?.frozen;
}
function onApron(r){
  return !r.map.environmentRide&&!r.map.walkSurface?.state?.onDeck&&!r.map.walkSurface?.state?.riding;
}
function write(r,commit){
  const story=PF.save.data.story;
  (story.exploration||(story.exploration={}))[r.spec.id]=r.machine.recordNow();
  if(commit)PF.save.commit();
}
function notice(r,title,sub,sound){
  r.map.msg={t:title,sub,t0:RT,c:'#ffe0a1'};
  if(sound)G.sv.sfx?.(sound,.43);
}
function use(r,site){
  const p=r[site];
  if(!live(r)||!onApron(r)||Math.hypot(pl.x-p.x,(pl.gy-p.y)/G.sv.FSY)>r.radius)return;
  const s=r.machine.state,changed=r.machine.act(site);
  if(changed){
    if(s.phase==='claimed')G.hub.H.gold+=r.spec.reward;
    write(r,true);
  }
  if(s.phase==='booked')notice(r,'제4선창 · 등화 세트 인수','밤도선의 항로등 여섯 개입니다. 왼쪽 권양기에서 선창에 걸린 상자를 들어 올리세요.','click');
  else if(s.phase==='crossing')notice(r,'권양기가 등화를 들어 올립니다','오른쪽 유도대로 가세요. 화물이 받침 위에 오면 중심선에 맞춰 내릴 수 있습니다.',changed?'rise':'click');
  else if(s.phase==='spotting')notice(r,'상자가 받침 중심을 지나갑니다','초록등이 켜질 때 유도줄을 걸어 주세요. 다음 왕복에도 걸 수 있습니다.','click');
  else if(s.phase==='lowering')notice(r,'유도줄 고정','받침에 상자가 닿고 빈 갈고리가 올라가면 수령증에 서명하세요.',changed?'railJoint':'click');
  else if(s.phase==='claimed')notice(r,changed?'도선 등화 인도 · '+r.spec.reward+' 크레딧':'제4선창 수령증', '도선사 여섯 명이 등화를 하나씩 찾아갔다. 맨 아래에 야간 당직자의 기름 묻은 지장이 남았다.',changed?'bell':'click');
  refresh(r);
}
function refresh(r){
  const s=r.machine.state;
  for(const site of ['receipt','winch']){
    const label=site==='receipt'&&s.aligned?'초록등 · 유도줄 걸기':labels[s.phase][site];
    const old=r.spots[site],id=r.spec.id+'_'+site;
    if(old&&label===old.label)continue;
    if(!label){if(old){PF.spots.remove(id);delete r.spots[site];}continue;}
    if(old){old.label=label;old.holdAutoMove=s.phase!=='claimed';continue;}
    const spot={id,...r[site],r:r.radius,radiusInWorld:true,kind:'device',act:id,label,
      floorHeight:r.map.terrain.receivingHall.low,guildFloor:0,holdAutoMove:s.phase!=='claimed',
      available:()=>run===r&&onApron(r),onUse:()=>use(r,site)};
    r.spots[site]=spot;PF.spots.add(spot);
  }
}
function stop(){
  if(!run)return;
  const s=run.machine.state;
  if(s.phase==='crossing'||s.phase==='spotting'||s.phase==='lowering')write(run,true);
  for(const p of Object.values(run.spots))PF.spots.remove(p.id);
  run=null;
}
function begin(map){
  stop();
  const spec=map.regional?.design.port?.lighterBerth;
  if(!spec||!map.terrain?.receivingHall)return;
  const o=map.regional.sites.O,point=([x,y])=>({x:o.x+x,y:o.y+y});
  run={map,spec,receipt:point(spec.receipt),winch:point(spec.winch),spots:{},radius:62,
    machine:create(spec,PF.save.data.story.exploration?.[spec.id])};
  refresh(run);
}
function tick(map,dt){
  if(!run||run.map!==map||!live(run))return;
  const s=run.machine.state,oldAlign=s.aligned;
  if(run.machine.step(dt)){
    write(run,true);refresh(run);
    const p=run.receipt,near=Math.hypot(pl.x-p.x,(pl.gy-p.y)/G.sv.FSY)<460;
    if(near&&onApron(run)){
      if(s.phase==='landed')notice(run,'등화 상자 착상 완료','유도대에서 수령증에 서명하세요.','railJoint');
      else notice(run,'화물이 유도대에 도착했습니다','상자의 흔들림과 초록등을 보며 유도줄을 거세요.','bell');
    }
  }else if(s.aligned!==oldAlign)refresh(run);
}
PF.creditBerth={begin,tick,stop,stateFor:map=>run?.map===map?run.machine.state:null};
})();
