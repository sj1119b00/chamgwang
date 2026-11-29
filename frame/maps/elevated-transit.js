// Two walkable elevations share the same plan coordinates. A rider changes level
// at a lift or the foot of an open stair, never merely by walking under the deck.
(function(){
'use strict';
const D=.58,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=t=>t*t*(3-2*t);
const rail=typeof module!=='undefined'?require('./civic-rail.js'):window.PF.civicRail;
function create(spec,origin,ground,unlocked=false,service=null){
  const x0=origin.x,y0=origin.y,lx=x0+spec.lower[0],ly=y0+spec.lower[1],ux=x0+spec.upper[0],uy=y0+spec.upper[1];
  const foot=x0+spec.foot,west=x0+spec.west,low=ground.height(lx,ly),high=spec.deck,base=ground.height(foot,uy);
  const state={unlocked,onDeck:false,position:0,motion:null};
  const platform=spec.station?rail.createPlatform(spec,origin,service):null;
  function deckHeight(x){return base+(high-base)*clamp((x-foot)/(west-foot),0,1);}
  function deckHeightAt(x,y){
    if(platform)return platform.heightAt(x,y,deckHeight);
    return x>=foot-65&&x<=ux+155&&Math.abs(y-uy)<=spec.halfDepth+35?deckHeight(x):null;
  }
  function height(x,y){
    if(state.onDeck){const floor=deckHeightAt(x,y);if(floor!=null)return floor;}
    return ground.height(x,y);
  }
  function resolve(ax,ay,bx,by,r){
    if(state.onDeck&&(platform?!platform.contains(ax,ay):ax<foot-100||ax>ux+190||Math.abs(ay-uy)>spec.halfDepth+80))state.onDeck=false;
    if(!state.onDeck&&state.unlocked&&ax<=foot+24&&bx>ax&&bx>=foot-8&&Math.abs(by-uy)<spec.halfDepth-r*D)state.onDeck=true;
    if(!state.onDeck)return ground.resolve(ax,ay,bx,by,r);
    if(bx<foot-28){
      if(platform&&ax>foot-28){
        const exit=foot-28,edgeY=ay+(by-ay)*(exit-ax)/(bx-ax);
        const approach=platform.resolve(ax,ay,exit,edgeY,r);
        if(approach.blocked)return approach;
        ax=exit;ay=edgeY;
      }
      state.onDeck=false;return ground.resolve(ax,ay,bx,by,r);
    }
    if(platform)return platform.resolve(ax,ay,bx,by,r);
    const x=clamp(bx,foot-30,ux+130-r),y=clamp(by,uy-spec.halfDepth+r*D,uy+spec.halfDepth-r*D);
    return {x,y,blocked:x!==bx||y!==by};
  }
  function action(at){
    if(state.motion||at===1&&!state.onDeck||at===0&&state.onDeck)return null;
    const rider=at===state.position;
    state.motion={from:state.position,to:rider?1-at:at,time:0,rider};
    return rider?'board':'call';
  }
  function seat(){const t=state.position;return {x:lx+(ux-lx)*t,gy:ly+(uy-ly)*t,height:low+(high-low)*t+8};}
  function step(dt){
    const m=state.motion;if(!m)return null;
    m.time=Math.min(m.time+dt,spec.liftSeconds);
    // Doors close before the counterweighted lift moves and reopen at its landing.
    const t=ease(clamp((m.time-.4)/(spec.liftSeconds-.82),0,1));
    state.position=m.from+(m.to-m.from)*t;
    if(m.time<spec.liftSeconds)return null;
    state.position=m.to;state.motion=null;
    if(m.rider){state.onDeck=m.to===1;if(state.onDeck&&!state.unlocked){state.unlocked=true;return 'opened';}}
    return 'dock';
  }
  return {state,low,high,lx,ly,ux,uy,foot,west,height,deckHeight,deckHeightAt,platform,resolve,action,seat,step};
}
if(typeof module!=='undefined')module.exports={create};
if(typeof window==='undefined')return;
const PF=window.PF;
let current=null;
function stop(){
  if(!current)return;
  current.map.environmentRide=null;current.map.walkSurface=null;delete current.map.lastServiceTrain;
  PF.spots.remove('avon_east_lift');PF.spots.remove('avon_high_lift');current=null;
}
function begin(map){
  stop();const spec=map.regional?.design.concourse;
  if(!spec||!map.terrain)return;
  const s=map.walkSurface=create(spec,map.regional.sites.O,map.terrain,!!PF.save.data.story.exploration?.[spec.id],map.regional.design.lastService);
  if(spec.station)map.lastServiceTrain=rail.createTrain(spec.station);
  current={map,s,spec};
  for(const upper of [0,1]){
    const x=upper?s.ux:s.lx,y=upper?s.uy:s.ly;
    PF.spots.add({id:upper?'avon_high_lift':'avon_east_lift',kind:'device',x,y,r:150,
      label:upper?'고가 승강장 · 강변 광장행':'시민 승강기 · 대피 보행교행',act:'avon:lift',
      onUse(){
        if(current?.map!==map||RPG.paused||lock||Math.hypot(pl.x-x,pl.gy-y)>155)return;
        const result=s.action(upper);if(!result)return;
        RPG.sv.sfx('bell',.32);
        if(result==='board'){
          RPG.sv.V.dash=null;pl.air=pl.airT=0;anim.seq=null;
          map.environmentRide=s.seat();
          current.board={x:pl.x,gy:pl.gy,height:s.height(pl.x,pl.gy)};
        }
        map.msg={t:result==='call'?'승강기를 호출했습니다':upper?'강변 광장으로 하강합니다':'대피 보행교로 상승합니다',sub:'',c:'#88e5f6',t0:RT};
      }});
  }
}
function tick(map,dt){
  if(current?.map!==map||RPG.paused||PF.story?.busy())return;
  const service=PF.avonLastService?.forMap(map);
  map.lastServiceTrain?.step(dt,service?.stage>=2);
  if(lock)return;
  const {s,spec}=current,riding=s.state.motion?.rider,time=s.state.motion?.time||0,event=s.step(dt);
  if(riding){
    const q=s.seat(),k=ease(clamp((time+dt)/.38,0,1));
    if(current.board&&k<1){q.x=current.board.x+(q.x-current.board.x)*k;q.gy=current.board.gy+(q.gy-current.board.gy)*k;q.height=current.board.height+(q.height-current.board.height)*k;}
    const dx=q.x-pl.x,dy=q.gy-pl.gy;
    pl.x=pl.home=q.x;pl.gy=q.gy;
    for(const part of [...pl.scarf,...pl.coat]){part.x+=dx;part.y+=dy;if(Number.isFinite(part.px)){part.px+=dx;part.py+=dy;}}
    map.environmentRide=event?null:q;
    if(event)current.board=null;
  }
  if(event==='opened'){
    const story=PF.save.data.story;(story.exploration||(story.exploration={}))[spec.id]=1;
    PF.save.commit();map.msg={t:'대피 보행교 개방',sub:'서쪽 이동 보도를 따라 내려가면 첫 대피 종에 닿습니다.',c:'#83ecdf',t0:RT};
  }
  if(event)RPG.sv.sfx('bell',.44);
  if(s.state.onDeck&&!s.state.motion&&pl.x>s.west+65&&pl.x<s.ux-130&&Math.abs(pl.gy-s.uy)<spec.halfDepth-22){
    const direction=pl.gy>=s.uy?1:-1;
    pl.x=pl.home=s.resolve(pl.x,pl.gy,pl.x+direction*spec.travelatorSpeed*dt,pl.gy,34).x;
  }
}
PF.elevatedTransit={begin,stop,tick,create};
})();
