// The visible stones, walking surface and reduced-gravity volume share this survey.
(function(){
'use strict';
const D=.58,clamp=v=>Math.max(0,Math.min(1,v)),ease=v=>{const k=clamp(v);return k*k*(3-2*k);};
function create(spec,regional){
  const origin=regional.sites.O;
  function survey([id,dx,dy],rise=0){
    const p=regional.sites[id];return {x:p.x+dx,y:p.y+dy,h:regional.design.relief.elevations[id]+rise};
  }
  const start=survey(spec.start),end=survey(spec.end,spec.rise),vault=survey(spec.vault,spec.rise);
  [vault.rx,vault.rz]=spec.vault.slice(3);
  const dx=end.x-start.x,dz=(end.y-start.y)/D,length=Math.hypot(dx,dz),ux=dx/length,uz=dz/length;
  const count=spec.pieces,width=spec.width,pitch=length/count;
  const pieces=Array.from({length:count},(_,i)=>{
    const t=(i+.5)/count;
    return {x:start.x+t*dx,y:start.y+t*dz*D,h:start.h+(end.h-start.h)*t,width,length:pitch,yaw:Math.atan2(ux,uz)};
  });
  const state={phase:0,armed:false,claimed:false};
  const poses=pieces.map(p=>({height:p.h-spec.drop,alpha:.10,solid:false}));
  const held=new Set(),loc=(x,y)=>{const a=x-start.x,b=(y-start.y)/D;return [a*ux+b*uz,-a*uz+b*ux];};
  function restore(stage){
    state.armed=stage===1||stage===2;state.claimed=stage===2;state.phase=0;held.clear();advance(0,[]);
  }
  function pose(i){return poses[i];}
  function locatePiece(x,y){
    const [along,across]=loc(x,y);
    return along<0||along>=length||Math.abs(across)>width*.5?-1:Math.floor(along/pitch);
  }
  function advance(dt,actors){
    // A stone carrying a creature remains level under its feet. The empty spans
    // can withdraw independently, and the next wave opens a way forward again.
    held.clear();
    for(const e of actors){
      if(e.dead)continue;
      const [d,s]=loc(e.x,e.gy??e.y),r=e.d?.r*.5||34;
      if(d<0||d>length||Math.abs(s)>width*.5+r)continue;
      const first=Math.max(0,Math.floor((d-r)/pitch)),last=Math.min(count-1,Math.floor((d+r)/pitch));
      for(let i=first;i<=last;i++)if(poses[i].solid)held.add(i);
    }
    if(state.armed)state.phase=(state.phase+Math.max(0,dt))%spec.period;
    for(let i=0;i<count;i++){
      const t=(state.phase-i*spec.stagger+spec.period)%spec.period;
      const travel=state.armed?Math.min(ease(t/spec.rampSeconds),1-ease((t-spec.openSeconds)/spec.rampSeconds)):0;
      const k=held.has(i)?1:travel,p=poses[i];
      p.height=pieces[i].h-spec.drop*(1-k);p.alpha=.10+.9*k;p.solid=k>=.992;
    }
  }
  function floor(x,y,r=0){
    const vrx=vault.rx-r,vrz=vault.rz-r;
    if(vrx>0&&vrz>0&&Math.hypot((x-vault.x)/vrx,(y-vault.y)/(D*vrz))<=1)return vault.h;
    if(!state.armed)return null;
    const [along,across]=loc(x,y);
    if(along<0||along>length||Math.abs(across)>width*.5-r)return null;
    const i=Math.min(count-1,Math.floor(along/pitch));
    if(!poses[i].solid)return null;
    if(i>0&&along<i*pitch+r&&!poses[i-1].solid)return null;
    if(i<count-1&&along>(i+1)*pitch-r&&!poses[i+1].solid)return null;
    return poses[i].height;
  }
  function mouth(x,z){
    const [d,s]=loc(x,z*D);
    return d>=-80&&d<=pitch&&Math.abs(s)<=width*.5+74;
  }
  function gravity(x,y){
    if(!state.armed)return 1;
    const [d,s]=loc(x,y);
    const longitudinal=ease((d+80)/220)*ease((length+vault.rz-d)/240);
    const lateral=1-ease((Math.abs(s)-width*.5)/185);
    return 1-.68*longitudinal*lateral;
  }
  return {origin,start,end,vault,pieces,pose,state,spec,restore,advance,locatePiece,floor,mouth,gravity,
    lens:survey(spec.lens),record:survey(spec.record,spec.rise),mirror:survey(spec.mirror,spec.rise)};
}
if(typeof module!=='undefined')module.exports={create};
if(typeof window==='undefined')return;
const PF=window.PF;let active=null;
function begin(map){
  stop();
  const bridge=map.terrain?.phaseBridge;if(!bridge)return;
  const spec=bridge.spec;
  bridge.restore(PF.save.data.story.exploration?.[spec.id]);
  active={map,bridge,spots:[]};
}
function say(m,title,detail,ok=true){
  m.msg={t:title,sub:detail,c:ok?'#dfc5ff':'#f4cba2',t0:RT};
  RPG.sv.sfx?.(ok?'bell':'click',ok?.44:.32);
}
function persist(b){
  const s=PF.save.data.story;(s.exploration||(s.exploration={}))[b.spec.id]=b.state.claimed?2:1;PF.save.commit();
}
function install(run){
  const {map,bridge:b}=run;
  function spot(key,p,label,use){
    const id=b.spec.id+'_'+key;run.spots.push(id);
    PF.spots.add({id,kind:'device',x:p.x,y:p.y,r:128,label,act:'phase:'+key,onUse(){
      if(active!==run||RPG.paused||lock||Math.hypot(pl.x-p.x,pl.gy-p.y)>132)return;
      use();
    }});
  }
  spot('lens',b.lens,'기록고 중력 렌즈',()=>{
    if(b.state.armed){say(map,'기록고 렌즈','먼저 밝아지는 돌부터 건너세요. 발을 디딘 돌은 떠 있습니다.');return;}
    if(!PF.save.data.story.exploration?.[b.spec.requires]?.claimed){say(map,'렌즈에 판결 인장이 비어 있습니다','세 증언석을 연결하고 높은 회랑의 봉인대에서 판결 기록을 찾으세요.',false);return;}
    b.restore(1);persist(b);say(map,'중력 렌즈 점등','수정의 빛을 따라 돌계단이 떠오릅니다.');
  });
  spot('record',b.record,'봉인 기록고 · 원본 열람',()=>{
    if(!b.state.armed)return;
    if(b.state.claimed){say(map,'되찾은 서명','“반대했던 사람의 이름도 여기에 남겨 주세요.”');return;}
    b.state.claimed=true;RPG.hub.H.gold+=b.spec.credits;persist(b);
    RPG.sv.burst?.(b.record.x,b.record.y,12,{s0:25,s1:95,vz:210,size:5,c:'#d4baff'});
    say(map,'누락된 서명 복원 · '+b.spec.credits+' 크레딧','옆의 전이경은 높은 회랑으로 이어집니다.');
  });
  spot('mirror',b.mirror,'전이경 · 증언 회랑으로',()=>{
    if(!b.state.armed)return;
    const x=b.lens.x,y=b.lens.y,dx=x-pl.x,dy=y-pl.gy;
    for(const p of [b.mirror,b.lens])RPG.sv.burst?.(p.x,p.y,18,{s0:40,s1:170,vz:235,size:6,c:'#e9d0ff'});
    RPG.sv.V.dash=null;pl.x=pl.home=x;pl.gy=y;
    for(const q of [...pl.scarf,...pl.coat]){q.x+=dx;q.y+=dy;if(Number.isFinite(q.px)){q.px+=dx;q.py+=dy;}}
    cam.x=cam.fx=x;cam.y=cam.fy=y-RPG.sv.BODY*.6;
    say(map,'높은 회랑','전이경의 반대편에 도착했습니다.');
  });
}
function tick(map,dt){
  if(active?.map!==map||!map.terrainVisible||RPG.paused||lock||PF.win?.cur||PF.story?.busy())return;
  if(!active.spots.length)install(active);
  if(active.bridge.state.armed)active.bridge.advance(dt,[pl,...RPG.sv.V.en]);
}
function stop(){if(active){for(const id of active.spots)PF.spots.remove(id);active=null;}}
PF.phaseBridge={create,begin,tick,stop};
})();
