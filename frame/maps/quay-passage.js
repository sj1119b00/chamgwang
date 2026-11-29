// At the bonded scale the operator admits one cart, weighs it with the gates
// interlocked, then releases it on the opposite street. Feet can trip the same
// mechanical platform. Opening the public right of way is saved per campaign.
(function(){
'use strict';
const clamp=t=>Math.max(0,Math.min(1,t));
function create(quarter,terrain,opened=false){
  const {spec,passage,stops,gates}=quarter,gate=spec.passage,half=gate.clearWidth/2;
  const s={phase:opened?'open':'shut',entry:0,position:[+opened,+opened],inside:false,opened,recovery:false};
  const ids=gates.map((_,i)=>gate.id+'_gate_'+i);
  const blocked=[null,null];
  let previous=null,idleTime=0,armed=false;
  function synchronize(i){
    const next=s.position[i]*gate.gateTravel<180;
    if(blocked[i]===next)return;
    terrain.setBarrier(ids[i],next?gates[i]:null);blocked[i]=next;
  }
  synchronize(0);synchronize(1);
  function call(side){
    if(s.opened)return;
    if(s.phase==='shut'||s.phase==='admit'&&!s.inside){
      s.entry=side;s.phase='admit';idleTime=0;s.recovery=false;armed=false;
    }
  }
  function step(dt,actor){
    const {e,n}=quarter.local(actor.x,actor.y),underRoof=Math.abs(e)<half&&n>0&&n<passage.depth;
    s.inside=underRoof;
    const end=1-s.entry,along=s.entry===0?n:passage.depth-n;
    let event=null;
    if(s.phase==='shut'&&underRoof){
      // Returning from a saved side room or respawning in the bay must leave
      // an escape. An unweighed recovery trip cannot issue a crossing record.
      s.entry=n<passage.depth/2?1:0;s.recovery=true;s.phase='release';idleTime=0;
    }else if(s.phase==='admit'){
      if(s.position[s.entry]>.99&&underRoof&&along>=passage.depth*.40&&along<=passage.depth*.69){
        s.phase='seal';armed=true;event='weigh';idleTime=0;
      }else if(underRoof)idleTime=0;
      else if((idleTime+=dt)>18){s.phase='shut';idleTime=0;}
    }else if(s.phase==='seal'&&s.position[s.entry]===0){
      s.phase='release';event='release';idleTime=0;
    }else if(s.phase==='release'){
      const prevAlong=s.entry===0?previous?.n:previous&&passage.depth-previous.n;
      const exit=passage.depth+28;
      if(armed&&!s.recovery&&s.position[end]>.90&&prevAlong!=null&&prevAlong<exit&&along>=exit&&Math.abs(e)<half
          &&Math.hypot(e-previous.e,n-previous.n)<135){
        s.opened=true;s.phase='open';event='record';
      }else if(underRoof)idleTime=0;
      else if((idleTime+=dt)>15){s.phase='shut';idleTime=0;armed=false;}
    }
    if(armed&&(along<0||Math.abs(e)>half+34))armed=false;
    for(let i=0;i<2;i++){
      const up=s.phase==='open'||s.phase==='admit'&&s.entry===i||s.phase==='release'&&s.entry!==i;
      // A safety shoe stops the gate before the grate touches a passing actor.
      const shoe=Math.abs(e)<half+33&&Math.abs(n-stops[i])<=43;
      if(!up&&shoe&&s.position[i]>.01)continue;
      s.position[i]=clamp(s.position[i]+(up?1:-1)*dt/gate.liftSeconds);synchronize(i);
    }
    previous={e,n};return event;
  }
  function dispose(){for(const id of ids)terrain.setBarrier(id,null);}
  return {state:s,call,step,dispose};
}
if(typeof module!=='undefined')module.exports={create};
if(typeof window==='undefined')return;
const PF=window.PF;let run=null;
function notice(m,title,sub,sound='click'){
  m.msg={t:title,sub,t0:RT,c:'#ecc88a'};RPG.sv.sfx?.(sound,.46);
}
function available(m){return !RPG.paused&&!lock&&RPG.hp>0&&!PF.win?.cur&&!PF.story?.busy?.()&&!m.environmentRide&&!m.walkSurface?.state?.onDeck;}
function begin(map){
  stop();const quarter=map.terrain?.merchantQuarter;if(!quarter)return;
  const id=quarter.spec.passage.id,opened=PF.save.data.story.exploration?.[id]?.publicWay===true;
  const machine=create(quarter,map.terrain,opened);
  run={map,machine,id,sides:[]};
  for(let i=0;i<2;i++){
    const key=id+'_chain_'+i,point=quarter.chains[i];run.sides.push(key);
    PF.spots.add({id:key,...point,r:98,kind:'device',guildFloor:0,
      label:opened?'상인 골목 · 통행종':'계량창고 · '+(i===0?'부두':'시장')+' 쪽 도르래 사슬',act:key,
      onUse:()=>{
        if(run?.map!==map||!available(map)||Math.hypot(pl.x-point.x,pl.gy-point.y)>98)return;
        if(machine.state.opened){notice(map,'상인 골목의 통행종','종소리가 건너편 지붕에서 되돌아온다. 양쪽 통로가 열려 있다.','bell');return;}
        machine.call(i);
        notice(map,'계량창고 · 반입 신호','청록등이 켜지면 창살을 지나 가운데 황동 저울판을 밟으세요.','rise');
      }});
  }
}
function tick(map,dt){
  if(run?.map!==map||!available(map))return;
  const ev=run.machine.step(dt,{x:pl.x,y:pl.gy});
  if(ev==='weigh')notice(map,'계량판이 내려갔습니다','뒤쪽 창살이 닫힌 뒤 맞은편 출구가 열립니다.');
  if(ev==='release')notice(map,'맞은편 계류핀 해제','초록빛 창살 너머의 바닥 이음매를 건너세요.','rise');
  if(ev==='record'){
    const story=PF.save.data.story;(story.exploration||(story.exploration={}))[run.id]={publicWay:true};
    PF.save.commit();
    for(const id of run.sides){
      const spot=PF.spots.list.find(p=>p.id===id);if(spot)spot.label='상인 골목 · 통행종';
    }
    notice(map,'보세 통행로 개방','검량을 마쳤습니다. 이제 창고 아래로 두 거리를 자유롭게 오갈 수 있습니다.','bell');
  }
}
function stop(){
  if(!run)return;
  for(const key of run.sides)PF.spots.remove(key);
  run.machine.dispose();run=null;
}
PF.quayPassage={begin,tick,stop,forMap:map=>run?.map===map?run.machine.state:null};
})();
