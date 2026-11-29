// The return envelope rides the existing courier car. Empty summons never
// operate the mail hook. Progress is saved separately from the route ledger.
(function(){
'use strict';
function create(spec,origin,saved){
  const sites=Object.fromEntries(Object.entries(spec.sites).map(([id,[x,y]])=>[id,{x:origin.x+x,y:origin.y+y}]));
  const stage=[1,2,3].includes(saved)?saved:0;
  return {spec,sites,stage,signal:stage>=2?'received':'off',flight:stage>=2?1:0,launch:null};
}
function signal(s,rail){
  if(s.stage>=2)return s.flight<1?'open':'received';
  if(s.stage!==1||!rail.motion?.rider)return 'off';
  const t=rail.motion.time/rail.route.travelSeconds;
  const inside=([a,b])=>t>=a&&t<b;
  if(inside(s.spec.hold))return 'open';
  if(inside(s.spec.flashes[0]))return 'first';
  if(inside(s.spec.flashes[1]))return 'second';
  return 'off';
}
function mount(map,rail){
  const PF=window.PF,G=window.RPG,spec=rail.route.letter,story=PF.save.data.story;
  const s=rail.letter=create(spec,map.regional.sites.O,story.exploration?.[spec.id]);
  const spots=new Map(),r=spec.contactRadius;
  let live=true,attempted=null,lastRide=null;
  const names={
    off:'창가 신호 기다리기 · 우편 갈고리',first:'창 불빛 한 번 · 우편 갈고리',
    second:'창 불빛 두 번 · 우편 갈고리',open:'불이 켜졌다 · 우편 갈고리 보내기'
  };
  function save(stage){
    s.stage=stage;
    (story.exploration||(story.exploration={}))[spec.id]=stage;
    if(stage===3)G.hub.H.gold+=spec.reward;
    PF.save.commit();
  }
  function tell(t,sub,c='#ffd299'){map.msg={t,sub,c,t0:RT};}
  function label(id){
    if(rail.stage!==3)return '';
    if(id==='hook')return s.stage===1&&rail.motion?.rider&&rail.motion!==attempted?names[s.signal]:'';
    if(rail.motion?.rider)return '';
    if(id==='tray')return s.stage===0?'주소가 지워진 봉투 살펴보기':s.stage===1?'봉투 뒷면 · 창가 신호 다시 읽기':'';
    return s.stage===2&&s.flight>=1?'수신 확인함 · 창가에서 온 답장':s.stage===3?'등지기의 답장 다시 읽기':'';
  }
  function refresh(){
    for(const key of ['tray','hook','receipt']){
      const value=label(key),id=spec.id+'_'+key;
      let spot=spots.get(key);
      if(!value){
        if(spot){PF.spots.remove(id);spots.delete(key);}
        continue;
      }
      if(!spot){
        spot={id,kind:'device',r:key==='hook'?99:r,radiusInWorld:true,holdAutoMove:true,
          onUse:()=>use(key)};
        if(key!=='hook')Object.assign(spot,s.sites[key],{groundSupport:'street'});
        spots.set(key,spot);
      }
      if(key==='hook'){
        const deck=map.environmentRide;
        if(!deck)continue;
        spot.x=deck.x;spot.y=deck.gy;spot.floorHeight=deck.height;
      }
      const fresh=!spot.label;
      spot.label=value;
      if(fresh)PF.spots.add(spot);
    }
  }
  function use(id){
    const p=spots.get(id);
    if(!live||!p||!label(id)||PF.field.M!==map||G.hp<=0||G.paused||lock||PF.win?.cur||PF.story?.busy?.()||PF.road?.frozen)return;
    if(Math.hypot(pl.x-p.x,(pl.gy-p.y)/G.sv.FSY)>p.r||G.dun?.separateLevels?.(pl,p))return;
    if(id==='tray'){
      if(map.environmentRide)return;
      const first=s.stage===0;
      if(first)save(1);
      tell(first?'반송함 밑에서 찾은 봉투':'봉투 뒷면의 메모','“창을 두 번 깜박이고 불을 켜 둘게.” 셔틀에서 그 불을 보고 우편 갈고리를 보내세요.');
      G.sv.sfx?.('click',.35);
    }else if(id==='hook'){
      if(!map.environmentRide||!rail.motion?.rider)return;
      attempted=rail.motion;
      if(signal(s,rail)==='open'){
        const {x,gy,height}=map.environmentRide;
        s.launch={x,gy,height};s.flight=0;save(2);
        tell('우편 갈고리를 보냈습니다','봉투가 창가로 건너갑니다. 시장 승강장의 수신 확인함에서 답장을 받으세요.');
        G.sv.sfx?.('railJoint',.48);
      }else{
        tell('빈 갈고리가 돌아왔습니다','봉투는 차 안에 남았습니다. 다음 편에서 불이 두 번 깜박인 뒤 계속 켜질 때 보내세요.');
        G.sv.sfx?.('click',.32);
      }
    }else{
      if(map.environmentRide)return;
      if(s.stage===2){
        save(3);
        tell('등지기의 답장 · '+spec.reward+' 크레딧','“동생 글씨네요. 돌아오는 날 이 창을 찾을 수 있게, 오늘부터 매일 불을 켜 둘게요.”');
        G.sv.sfx?.('bell',.45);
      }else{
        tell('창가에서 온 답장','“주소는 지워졌어도 이 창은 그대로예요. 불이 보이면 편히 돌아오세요.”');
      }
    }
    s.signal=signal(s,rail);refresh();
  }
  function tick(dt){
    const motion=rail.motion,previous=s.signal;
    if(s.stage===2&&s.flight<1)s.flight=Math.min(1,s.flight+dt/spec.flightSeconds);
    s.signal=signal(s,rail);
    if(previous!==s.signal){
      if(s.signal==='first'||s.signal==='second')G.sv.sfx?.('click',.32);
      if(s.signal==='open'&&s.stage===1)G.sv.sfx?.('bell',.29);
      if(s.signal==='received'&&s.launch)G.sv.sfx?.('bell',.39);
    }
    if(lastRide?.rider&&!motion&&s.stage===1&&attempted!==lastRide)
      tell('봉투가 다음 편을 기다립니다','건너편 창이 두 번 깜박였습니다. 셔틀로 돌아갈 때도 갈고리를 보낼 수 있습니다.');
    if(!motion)attempted=null;
    lastRide=motion;refresh();
  }
  refresh();
  return {tick,dispose(){
    live=false;
    for(const p of spots.values())PF.spots.remove(p.id);
    spots.clear();delete rail.letter;
  }};
}
const api={create,signal,mount};
if(typeof module!=='undefined')module.exports=api;
if(typeof window!=='undefined')window.PF.tramLetter=api;
})();
