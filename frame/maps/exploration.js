(function(){
'use strict';
const ids=['power','lower','upper','archive'];
const ease=t=>t*t*(3-2*t);
function create(route,origin,progress=0){
  const sites={};
  for(const id of ids){
    const [x,y]=route.sites[id];
    sites[id]={x:origin.x+x,y:origin.y+y};
  }
  return {route,sites,stage:progress===3?3:progress===2?2:progress===1?1:0,
    startup:0,clock:0,at:0,position:0,motion:null};
}
function green(s){
  return s.stage>0&&s.startup===0&&(s.stage>=2||s.clock%s.route.signalPeriod>=s.route.signalPeriod-s.route.signalWindow);
}
function action(s,id){
  if(s.motion) return;
  if(id==='power'){
    if(s.stage!==0) return;
    s.stage=1;s.startup=s.route.startSeconds;return 'power';
  }
  if(id==='archive'){
    if(s.stage===3) return 'read';
    if(s.stage!==2) return;
    s.stage=3;return 'archive';
  }
  const here=id==='lower'?0:id==='upper'?1:null;
  if(here===null||here===1&&s.stage<2) return;
  if(s.stage===0) return 'off';
  if(s.startup||!green(s)) return 'wait';
  const rider=here===s.at;
  s.motion={from:s.at,to:rider?1-here:here,time:0,rider};
  return rider?'depart':'call';
}
function advance(s,dt){
  if(s.startup>0){
    const charge=Math.min(s.startup,dt);
    s.startup-=charge;dt-=charge;
  }
  s.clock=(s.clock+dt)%s.route.signalPeriod;
  const m=s.motion;
  if(!m) return;
  m.time=Math.min(s.route.travelSeconds,m.time+dt);
  s.position=m.from+(m.to-m.from)*ease(m.time/s.route.travelSeconds);
  if(m.time<s.route.travelSeconds) return;
  s.at=m.to;s.position=m.to;s.motion=null;
  if(m.rider&&s.stage===1&&s.at===1){s.stage=2;return 'arrive';}
  return 'dock';
}
function sample(s,t,height){
  const a=s.sites.lower,b=s.sites.upper;
  return {x:a.x+(b.x-a.x)*t,gy:a.y+(b.y-a.y)*t,
    height:s.route.deckLift+(1-t)*height(a.x,a.y)+t*height(b.x,b.y)};
}
function label(s,id){
  const l=s.route.labels;
  if(s.motion) return '';
  if(id==='power') return s.stage===0?l.power:'';
  if(id==='archive') return s.stage===2?l.archive:s.stage===3?l.read:'';
  if(id==='upper'&&s.stage<2) return '';
  if(!s.stage) return l.off;
  if(s.stage===1) return green(s)?l.ready:l.wait;
  return (id==='lower')===(s.at===0)?(id==='lower'?l.upper:l.lower):l.call;
}
const api={create,green,action,advance,sample,label};
if(typeof module!=='undefined') module.exports=api;
if(typeof window==='undefined'||!window.RPG) return;
const PF=window.PF,G=RPG,V=G.sv.V;
let current=null;
function stop(){
  if(!current) return;
  current.map.environmentRide=null;
  current.mapper?.dispose();
  current.letter?.dispose();
  current.map.terrain?.setBarrier('survey-shutter',null);
  for(const key of ids) PF.spots.remove(current.state.route.id+'_'+key);
  current=null;
}
function begin(map){
  stop();
  const route=map.regional?.design.exploration||PF.explorationRoutes.find(r=>r.sector===map.regional?.no);
  if(!route) return;
  const state=create(route,map.regional.sites.O,PF.save.data.story.exploration?.[route.id]);
  current={map,state,labels:{},height:(x,y)=>PF.worldTerrain?.forMap(map)?.height(x,y)||0};
  if(route.guide?.trace)current.mapper=PF.mineGuide?.mount(map,state);
  if(route.letter)current.letter=PF.tramLetter.mount(map,state);
  if(state.stage<2&&route.shutter){
    const a=state.sites.archive,{yaw,forward,halfWidth}=route.shutter;
    map.terrain?.setBarrier('survey-shutter',{x:a.x+Math.sin(yaw)*forward,y:a.y+Math.cos(yaw)*forward*G.sv.FSY,rx:halfWidth,rz:6,yaw});
  }
  refresh(current);
}
function persist(s){
  const story=PF.save.data.story;
  (story.exploration||(story.exploration={}))[s.route.id]=s.stage;
  if(s.stage===3) G.hub.H.gold+=s.route.reward;
  PF.save.commit();
}
function notify(run,event){
  const s=run.state,lines=s.route.messages[event];
  if(lines) run.map.msg={t:lines[0]+(event==='archive'?' · '+s.route.reward+' 크레딧':''),
    sub:lines[1],c:event==='wait'||event==='off'?'#f0b44b':'#96efce',t0:RT};
  const audio=G.sv.sfx;
  if(event==='power') audio?.('rise',1,.32);
  if(event==='depart'||event==='call') audio?.('rumble',.6);
  if(event==='dock'||event==='arrive'||event==='archive') audio?.('bell',.36);
  if(event==='wait'||event==='off') audio?.('click');
  if(event==='power'||event==='archive') G.sv.burst?.(pl.x,pl.gy,7,{s0:20,s1:70,vz:180,size:4,c:'#dbab64'});
}
function seat(run){
  const pos=sample(run.state,run.state.position,run.height);
  if(run.boarding){
    const k=ease(Math.min(1,(run.state.motion?.time??1)/.38));
    pos.x=run.boarding.x+(pos.x-run.boarding.x)*k;
    pos.gy=run.boarding.gy+(pos.gy-run.boarding.gy)*k;
    pos.height=run.boarding.height+(pos.height-run.boarding.height)*k+Math.sin(k*Math.PI)*12;
    if(k===1) run.boarding=null;
  }
  run.map.environmentRide=pos;
  const dx=pos.x-pl.x,dy=pos.gy-pl.gy;
  pl.x=pl.home=pos.x;pl.gy=pos.gy;
  for(const p of [...pl.scarf,...pl.coat]){
    p.x+=dx;p.y+=dy;
    if(Number.isFinite(p.px)){p.px+=dx;p.py+=dy;}
  }
}
function use(run,id,connected=false){
  if(run!==current||PF.field.M!==run.map||lock||G.paused||G.hp<=0) return;
  const p=run.state.sites[id];
  if(G.dun?.separateLevels?.(pl,p))return;
  if(Math.hypot(pl.x-p.x,pl.gy-p.y)>190) return;
  if(id==='power'&&run.state.stage===0&&!connected&&run.map.routePower){
    run.map.routePower(()=>use(run,id,true));return;
  }
  const event=action(run.state,id);
  if(!event) return;
  if(event==='depart'){
    run.boarding={x:pl.x,gy:pl.gy,height:run.height(pl.x,pl.gy)};
    V.dash=null;anim.seq=null;pl.air=pl.airT=0;seat(run);
  }
  if(event==='power'||event==='archive') persist(run.state);
  notify(run,event);
  if(event==='archive') run.readOnExit=true;
  refresh(run);
}
function refresh(run){
  const s=run.state;
  for(const id of ids){
    const name=id==='archive'&&run.readOnExit?'':label(s,id);
    if(name===run.labels[id]) continue;
    run.labels[id]=name;
    const spotId=s.route.id+'_'+id;
    if(!name){PF.spots.remove(spotId);continue;}
    PF.spots.add({id:spotId,kind:'device',...s.sites[id],r:190,label:name,act:'explore:'+id,onUse:()=>use(run,id)});
  }
}
function tick(map,dt){
  if(!current||map!==current.map||G.paused||lock||PF.win?.cur||PF.story?.cur||PF.story?.inConversation?.()||PF.road?.frozen) return;
  const s=current.state,riding=!!s.motion?.rider,lastJoint=Math.floor(s.position*11),event=advance(s,dt);
  if(G.hp>0)current.mapper?.tick(dt);
  if(current.readOnExit&&Math.hypot(pl.x-s.sites.archive.x,pl.gy-s.sites.archive.y)>190) current.readOnExit=false;
  if(riding) seat(current);
  if(lastJoint!==Math.floor(s.position*11)){
    const pos=sample(s,s.position,current.height),distance=Math.hypot(pl.x-pos.x,(pl.gy-pos.gy)/G.sv.FSY);
    if(distance<1200) G.sv.sfx?.('railJoint',.32*(1-distance/1200));
  }
  if(event){
    current.map.environmentRide=null;
    if(event==='arrive'){current.map.terrain?.setBarrier('survey-shutter',null);persist(s);}
    notify(current,event);
  }
  if(G.hp>0)current.letter?.tick(dt);
  refresh(current);
}
PF.exploration=Object.assign(api,{begin,stop,tick,stateFor:map=>current?.map===map?current.state:null});
})();
