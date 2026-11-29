// The mapper follows the player's pace. Its simulation position also drives the
// native moving model, so reaching a relay without the robot cannot advance it.
(function(){
'use strict';
const depth=.58,targets=[['dispatch'],['post'],['fork'],['double','clock'],['clock']];
const starts=['dispatch','dispatch','post','fork','clock'];
const markers=['dispatch','post','single','double','clock'];
function mount(map,rail){
  const PF=window.PF,G=window.RPG,spec=rail.route.guide.trace,guide=rail.route.guide,o=map.regional.sites.O;
  const sites=Object.fromEntries(Object.entries(spec.sites).map(([id,[x,y]])=>[id,{x:o.x+x,y:o.y+y}]));
  const hover={...sites};
  for(const [key,[dx,dy]] of Object.entries(spec.hover||{}))hover[key]={x:sites[key].x+dx,y:sites[key].y+dy};
  const equipment=Object.entries(spec.equipment||{});
  for(const [key,[rx,rz]] of equipment)map.terrain?.setBarrier(spec.id+'_'+key,{...sites[key],rx,rz});
  const stored=PF.save.data.story.exploration?.[spec.id];
  const stage=Number.isInteger(stored)&&stored>=0&&stored<=4?stored:0;
  const s=rail.guideTrace={stage,sites,x:hover[starts[stage]].x,y:hover[starts[stage]].y,yaw:0,leg:0,arrived:stage===0||stage===4,
    enabled:false,scan:-1,clock:0,dug:stage===4?1:0};
  const labels=new Map(),locator={id:spec.id+'_mapper',kind:'device',r:0,label:'',x:s.x,y:s.y};
  let live=true,read=false,tracking=false;
  const sound=(id,gain)=>G.sv.sfx?.(id,gain);
  function notify(t,sub){map.msg={t,sub,c:'#9be6cf',t0:RT};}
  function save(next){
    s.stage=next;s.leg=0;s.arrived=next===4;s.scan=-1;
    const story=PF.save.data.story;
    (story.exploration||(story.exploration={}))[spec.id]=next;
    if(next===4)G.hub.H.gold+=spec.reward;
    PF.save.commit();
  }
  function label(id){
    if(!s.enabled)return '';
    if(s.stage===0&&id==='dispatch')return '탐사기 · 마지막 교대 신호 추적';
    if(s.stage===1&&id==='post')return !s.arrived?'청음기 · 탐사기 대기':s.scan<0?'청음기 · 갱내 신호 채록':'교대 신호 채록 중';
    if(s.stage===2&&(id==='single'||id==='double'))return (id==='single'?'외줄':'두 줄')+' 도관 · 반향 확인';
    if(id==='clock'&&s.stage===3)return !s.arrived?'매몰 교대계 · 탐사기 대기':s.dug<1?'탐사기 인양 중':'교대계 · 마지막 천공표 회수';
    if(id==='clock'&&s.stage===4&&!read)return '마지막 교대 천공표 읽기';
    return '';
  }
  function refresh(){
    const show=s.enabled&&s.stage<4;
    if(show!==tracking){tracking=show;if(show)PF.spots.add(locator);else PF.spots.remove(locator.id);}
    for(const key of markers){
      const value=label(key);if((labels.get(key)||'')===value)continue;
      const id=spec.id+'_'+key;labels.set(key,value);
      if(!value){PF.spots.remove(id);continue;}
      PF.spots.add({id,...sites[key],r:key==='double'||key==='single'?103:135,kind:'device',act:'mine-guide:'+key,label:value,onUse:()=>use(key)});
    }
  }
  function use(id){
    const p=sites[id],r=id==='double'||id==='single'?103:135;
    if(!live||!s.enabled||PF.field.M!==map||G.paused||lock||G.hp<=0||PF.win?.cur||PF.road?.frozen||rail.motion?.rider||Math.hypot(pl.x-p.x,pl.gy-p.y)>r||!label(id))return;
    if(!s.arrived){
      const from=['측량 원본 봉인함','노란 충전대','삼각 청음기','두 줄 도관'][s.stage];
      notify('탐사기가 아직 도착하지 않았습니다',from+' 쪽으로 돌아가 청록색 회전등 가까이에서 함께 이동하세요.');
    }else if(s.stage===0){
      save(1);sound('rise',.35);notify('탐사기가 교대 주파수를 찾았습니다','청록색 탐침을 따라 청음기로 가세요. 멀어지면 탐사기가 기다립니다.');
    }else if(s.stage===1&&s.scan<0){
      s.scan=0;sound('click',.4);notify('탐침을 지면에 내렸습니다','청음기 곁에 서서 불빛과 갱관의 울림을 세세요.');
    }else if(s.stage===2){
      if(id==='single'){sound('railJoint',.32);notify('한 번 울리고 멎었습니다','이 관은 폐기된 배수관입니다. 채록한 두 번의 신호와 같은 관을 찾으세요.');}
      else{save(3);sound('bell',.35);notify('두 번의 반향이 일치합니다','탐사기가 도관 끝을 찾았습니다. 절개면까지 뒤따라가세요.');}
    }else if(s.stage===3&&s.dug>=1){
      save(4);read=true;sound('bell',.4);
      notify('마지막 교대 천공표 · '+spec.reward+' 크레딧','마지막 열에는 퇴근 구멍이 없다. 대신 세 공방의 작업자들이 같은 시각에 구조 종을 두 번 쳤다.');
    }else if(s.stage===4){
      read=true;notify('상부 갱도 · 마지막 교대','“기계가 멈추면 두 번. 누구든 이 소리를 들으면 교대 명부를 가져가 줘.”');
    }
    refresh();
  }
  function tick(dt){
    if(!s.enabled&&rail.stage===3){s.enabled=true;s.x=rail.sites.archive.x;s.y=rail.sites.archive.y;s.arrived=false;}
    if(!s.enabled){refresh();return;}
    if(rail.motion?.rider)return;
    s.clock+=dt;
    const close=Math.hypot(pl.x-s.x,(pl.gy-s.y)/depth)<=guide.waitRadius;
    if(!s.arrived&&close){
      const goal=hover[targets[s.stage][s.leg]],dx=goal.x-s.x,dz=(goal.y-s.y)/depth,d=Math.hypot(dx,dz);
      const step=Math.min(d,dt*guide.speed);if(d>0){s.x+=dx*step/d;s.y+=dz*depth*step/d;s.yaw=Math.atan2(dx,dz);}
      if(step>=d){s.x=goal.x;s.y=goal.y;s.leg++;s.arrived=s.leg===targets[s.stage].length;}
    }
    if(s.arrived&&s.stage===1&&s.scan>=0&&Math.hypot(pl.x-sites.post.x,pl.gy-sites.post.y)<=150){
      const last=s.scan;s.scan+=dt;for(const beat of [.42,1.05])if(last<beat&&s.scan>=beat)sound('railJoint',.48);
      if(s.scan>=2.05){save(2);notify('교대 신호 · 두 번의 울림','탐사기와 분기관으로 가서 같은 두 번의 반향을 내는 도관을 확인하세요.');}
    }
    if(s.arrived&&s.stage===3&&close){const old=s.dug;s.dug=Math.min(1,s.dug+dt/1.65);if(old<1&&s.dug===1){sound('bell',.29);notify('교대계 인양 완료','열린 서랍에서 마지막 근무표를 꺼내세요.');}}
    if(read&&Math.hypot(pl.x-sites.clock.x,pl.gy-sites.clock.y)>160)read=false;
    locator.x=s.x;locator.y=s.y;
    refresh();
  }
  s.enabled=rail.stage===3;refresh();
  return {tick,dispose(){
    live=false;PF.spots.remove(locator.id);for(const key of markers)PF.spots.remove(spec.id+'_'+key);
    for(const [key] of equipment)map.terrain?.setBarrier(spec.id+'_'+key,null);
    delete rail.guideTrace;
  }};
}
if(typeof window!=='undefined')window.PF.mineGuide={mount};
})();
