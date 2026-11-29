// The stilling well records the pressure in the outlet, independently of the river level.
(function(){
'use strict';
const phases=['empty','paper','testing','inked','filed'];
function cycle(spec,record){
  const phase=phases.includes(record?.phase)?record.phase:'empty';
  const {stroke,bleed}=spec,total=2*stroke+bleed;
  const time=phase==='testing'&&Number.isFinite(record.time)?Math.max(0,Math.min(total,record.time)):
    phases.indexOf(phase)>2?total:0;
  const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  const motion={phase,time,
    get opening(){return 1-ease(this.time/stroke)+ease((this.time-(stroke+bleed))/stroke);},
    pressureAt(t){return 1-ease(t/(stroke+bleed*.78))+ease((t-(stroke+bleed))/stroke);},
    get pressure(){return this.pressureAt(this.time);},
    get chart(){return this.time/total;},
    record(){return {phase:this.phase,time:this.time};},
    operate(site){
      if(this.phase==='empty'&&site==='gauge')this.phase='paper';
      else if(this.phase==='paper'&&site==='wheel')this.phase='testing';
      else if(this.phase==='inked'&&site==='gauge')this.phase='filed';
      else return false;
      return true;
    },
    step(dt){
      if(this.phase!=='testing'||!(dt>0)||!Number.isFinite(dt))return false;
      this.time=Math.min(total,this.time+dt);
      if(this.time<total)return false;
      this.phase='inked';return true;
    }};
  return motion;
}
if(typeof module!=='undefined')module.exports={cycle};
if(typeof window==='undefined')return;
const PF=window.PF,G=window.RPG;let run=null;
const labels={empty:{gauge:'수위기록계 · 새 기록지 끼우기'},paper:{wheel:'검정 수문 · 한 주기 시험'},
  testing:{wheel:'검정 수문 · 압력 확인',gauge:'수위기록계 · 펜촉 관찰'},
  inked:{gauge:'수위기록계 · 기록지 회수'},filed:{gauge:'보관한 검정 기록 읽기'}};
function live(r){
  return run===r&&PF.field.M===r.map&&!G.paused&&G.hp>0&&!lock&&!PF.win?.cur&&!PF.road?.frozen&&!PF.story?.busy?.();
}
function ground(r){return !r.map.environmentRide&&!r.map.walkSurface?.state?.onDeck;}
function write(r){
  const story=PF.save.data.story;(story.exploration||(story.exploration={}))[r.spec.id]=r.motion.record();PF.save.commit();
}
function announce(r,t,sub,sound){
  r.map.msg={t,sub,t0:RT,c:'#c1e0d9'};if(sound)G.sv.sfx?.(sound,.39);
}
function refresh(r){
  for(const site of ['gauge','wheel']){
    const id=r.spec.id+'_'+site,label=labels[r.motion.phase][site],old=r.spots[site];
    if(!label){if(old){PF.spots.remove(id);delete r.spots[site];}continue;}
    if(old){old.label=label;old.holdAutoMove=r.motion.phase!=='filed';continue;}
    const p=r[site],spot={id,...p,kind:'device',act:id,label,r:75,radiusInWorld:true,holdAutoMove:r.motion.phase!=='filed',
      floorHeight:r.map.terrain.height(p.x,p.y),available:()=>run===r&&ground(r),onUse:()=>use(r,site)};
    r.spots[site]=spot;PF.spots.add(spot);
  }
}
function use(r,site){
  if(!live(r)||!ground(r))return;
  const p=r[site];if(Math.hypot(pl.x-p.x,(pl.gy-p.y)/G.sv.FSY)>75)return;
  const m=r.motion,changed=m.operate(site);
  if(changed){write(r);refresh(r);}
  if(m.phase==='paper')announce(r,'기록지가 드럼에 물렸습니다','서쪽 다리를 건너 맞은편 석조 배수구 위의 손바퀴에서 수문 시험을 시작하세요.','click');
  if(m.phase==='testing'){
    if(changed)announce(r,'4호 배수구 · 수문 시험','강물은 계속 흐릅니다. 문이 닫히면 배출구의 물살이 잦아들고, 수압이 빠지면 추가 문을 다시 엽니다.','railJoint');
    else announce(r,'4호 배수구 · 검정 중','수문 개방 '+Math.round(m.opening*100)+'% · 배출관 압력 '+Math.round(m.pressure*100)+'%.','click');
  }
  if(m.phase==='filed')announce(r,changed?'탐험 기록 획득 · 4호 배수구 검정지':'4호 배수구 · 보관 기록',
    '잉크 선이 바닥까지 내려갔다가 원래 눈금으로 돌아왔다. 오래된 당직표에 오늘의 시험 결과를 덧붙였다.',changed?'bell':'click');
}
function stop(){
  if(!run)return;
  if(run.motion.phase==='testing')write(run);
  for(const p of Object.values(run.spots))PF.spots.remove(p.id);
  if(run.map.stormHatch===run.motion)delete run.map.stormHatch;
  run=null;
}
function begin(map){
  stop();const spec=map.terrain?.stormChannel?.cfg.testRig;if(!spec)return;
  const o=map.terrain.origin,point=([x,y])=>({x:o.x+x,y:o.y+y});
  const motion=cycle(spec,PF.save.data.story.exploration?.[spec.id]);
  run={map,spec,motion,gauge:point(spec.gauge),wheel:point(spec.wheel),spots:{}};
  map.stormHatch=motion;refresh(run);
}
function tick(map,dt){
  if(!run||run.map!==map||!live(run))return;
  if(run.motion.step(dt)){
    write(run);refresh(run);
    if(Math.hypot(pl.x-run.wheel.x,(pl.gy-run.wheel.y)/G.sv.FSY)<550)
      announce(run,'수압 복귀 · 검정 완료','다리를 건너 남쪽 강변 기록계에서 잉크가 마른 기록지를 꺼내세요.','bell');
  }
}
PF.avonStormHatch={begin,tick,stop};
})();
