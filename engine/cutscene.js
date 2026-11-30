// Cutscene player: a scene written as a timetable of steps (camera, hero walk and motion, effects, sounds, subtitles,
// painted panels, titles, letterbox and fade) and played inside the running game.
//   ENG.cut.define(id,def)   add a scene (data only: engine/cutscenes.js). An id like 'ep1.intro' replaces that story scene
//   ENG.cut.direct(id,dir)   stage a story scene by hand (fromStory's dir) while its words stay in the story data
//   ENG.cut.play(id|def,o)   -> Promise 'done' | 'skipped' | 'left' (the place changed) | 'busy' | 'fallback' (o.need3d and no 3D map)
//                            Waits for the loading curtain, an ultimate or a story scene to end. o.can(): checked just before it starts
//   ENG.cut.next()           show the next subtitle now (a tap, Space, Enter, →, E)
//   ENG.cut.skip()           end the running scene as the player would (Esc, the skip button)
//   ENG.cut.cur              id of the running scene, or null
// Story scenes (frame/story.js PF.story.play) play as cutscenes while a 3D map is on screen: fromStory() directs one
// from the scene's cuts (title, painted panels with subtitles, effects, a last beat in the world). Without a 3D map the
// old slideshow plays.
// A scene: {kind:'story'|'battle', skip:true, tail:.5, steps:[{t, do, ...}]}. Any step may repeat: n (times), every (seconds)
//   t   seconds from the start. Steps fire in time order; a walk runs until the hero arrives (the scene waits for it)
//   cam    {to, zoom, dur, ease, sway}  to: [dx,dy] from where the hero stood at the start | 'hero' (follows him) | {x,y};
//                                       zoom 1 = the game's own; sway: a slow handheld drift of that many units
//   walk   {to, speed}            speed 0..1 of his running speed
//   anim   {name, face}           a clip of the hero (mk.js CLIPS, the 3D model plays game.<name>); face 1 right, -1 left
//   fx     {name, pos, z, scale, color, dir}   an effect from engine/effects-library.js or engine/cutscenes.js; pos as `to`, default the hero
//   sfx    {name, args}           an engine synth sound (SFX in engine/core.js)
//   shake  {amp}                  0..1
//   flash  {a, dur, color}        a burst of light over the screen that fades in dur
//   title  {text, sub, dur}       a chapter title in the middle of the screen
//   say    {who, text, dur}       a subtitle; dur defaults to the length of the text
//   bars   {on, dur}              letterbox                               }
//   fade   {to, dur, color}       0 clear .. 1 black                      } story scenes only: the user ruled out
//   img    {src, dur, dir}        a painted panel over the world (src null: back to the world), slowly pushed in } darkness and letterbox
//   tint   {color, a, dur}        a colour grade and vignette (color null: off)                                    } in a fight (2026-11-30)
// While a scene runs the hero takes no input and no damage, auto attacks and the auto ultimate wait, enemies hold
// where they stand and cannot strike, and the DOM HUD is hidden. Skipping puts the hero where the scene would leave him.
// The pure part (compile, player, steer, fromStory) is loaded by the node tests (frame/test/cutscene.test.js).
(function(){
'use strict';
const KIND={story:{screen:true},battle:{screen:false}};
const SCREEN=new Set(['bars','fade','img','tint']);
const EASE={lin:k=>k,io:k=>k*k*(3-2*k),out:k=>1-(1-k)*(1-k)*(1-k),in:k=>k*k*k};
const NEED={cam:[],walk:['to'],anim:['name'],fx:['name'],sfx:['name'],shake:['amp'],flash:[],title:['text'],say:['text'],bars:['on'],fade:['to'],img:[],tint:[]};
const sayDur=text=>Math.max(2.2,1.2+text.length*.075);
const isPos=p=>p==='hero'||Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)||!!p&&typeof p==='object'&&Number.isFinite(p.x)&&Number.isFinite(p.y);

function compile(def){
  const name='컷신 '+(def&&def.id||'');
  if(!def||!Array.isArray(def.steps)) throw new Error(name+': steps 배열이 없다');
  const kind=def.kind||'story';
  if(!KIND[kind]) throw new Error(name+': 모르는 종류 "'+kind+'" (story 또는 battle)');
  const steps=[];
  def.steps.forEach((s,i)=>{
    const at=name+' '+i+'번';
    if(!s||!(s.do in NEED)) throw new Error(at+': 모르는 동작 "'+(s&&s.do)+'"');
    if(!(Number.isFinite(s.t)&&s.t>=0)) throw new Error(at+': t(초)가 없다');
    for(const k of NEED[s.do]) if(s[k]==null) throw new Error(at+': '+s.do+'에 '+k+'가 없다');
    if(SCREEN.has(s.do)&&!KIND[kind].screen) throw new Error(at+': 전투 컷신에는 '+s.do+'(암전·레터박스·화면 덮기)를 쓸 수 없다');
    if(s.ease&&!EASE[s.ease]) throw new Error(at+': 모르는 ease "'+s.ease+'"');
    const k=s.do==='fx'?'pos':s.do==='cam'||s.do==='walk'?'to':null;
    if(k&&s[k]!=null&&!isPos(s[k])) throw new Error(at+': '+k+'는 [dx,dy], "hero", {x,y} 중 하나');
    if(s.dur!=null&&!(s.dur>=0)) throw new Error(at+': dur은 0 이상');
    const n=s.n??1;
    if(!(Number.isInteger(n)&&n>=1)||n>1&&!(s.every>0)) throw new Error(at+': n은 1 이상의 정수, 반복하면 every(초)가 필요하다');
    for(let r=0;r<n;r++){
      const o=Object.assign({},s,{i,t:s.t+r*(s.every||0)}); delete o.n; delete o.every;
      if(o.do==='say'&&o.dur==null) o.dur=sayDur(o.text);
      steps.push(o);
    }
  });
  steps.sort((a,b)=>a.t-b.t||a.i-b.i);
  const length=steps.reduce((m,s)=>Math.max(m,s.t+(s.do==='walk'?0:s.dur||0)),0);
  return {id:def.id||'',kind,steps,length,tail:def.tail??.5,skip:def.skip!==false,says:steps.filter(s=>s.do==='say').length};
}
// p: [dx,dy] from the origin (the hero at the start), 'hero' (where he is now), {x,y}
function where(p,origin,hero){
  if(p==='hero') return [hero[0],hero[1]];
  if(Array.isArray(p)) return [origin[0]+p[0],origin[1]+p[1]];
  return [p.x,p.y];
}
// a stick for the hero from where he is toward a goal; null once he is there. Slows down over the last 80 units
function steer(from,to,speed=1,near=14){
  const dx=to[0]-from[0], dy=to[1]-from[1], l=Math.hypot(dx,dy);
  if(l<=near) return null;
  const m=Math.min(1,Math.max(.15,speed))*Math.max(.35,Math.min(1,l/80));
  return [dx/l*m,dy/l*m];
}

// ---- the story director: a cutscene made from a story scene's cuts ({who,text,img}).
// It opens on the world under a chapter title, tells the cuts over their paintings, and comes back to the hero for a last
// beat of light and sound. The mood (colour grade, the drifting particles, the opening sound, the last effect) is the slot's.
const MOOD={
  intro:{tint:'#2b6b84',ta:.3,amb:'cine-motes',ac:'#a8ecff',open:['rise',[2.4,.45]],beat:'cine-pillar',bp:'hero',bc:'#9fe8ff',hit:['bell',[.7]]},
  confront:{tint:'#7a1c12',ta:.34,amb:'cine-embers',ac:'#ff8a3a',open:['rumble',[3.5]],beat:'cine-blast',bp:[360,-50],bc:'#ffa050',hit:['boom',[1.8,1]]},
  interlude:{tint:'#3d2c78',ta:.3,amb:'cine-motes',ac:'#cdb2ff',open:['choir',[4]],beat:'cine-shock',bp:'hero',bc:'#c9a6ff',hit:['sub',[.9]]},
  ending:{tint:'#7a6020',ta:.28,amb:'cine-embers',ac:'#ffd27a',open:['choir',[5]],beat:'cine-pillar',bp:'hero',bc:'#ffe3a0',hit:['bell',[1]]},
};
// where the drifting particles rise, around the hero
const AMB=[[-340,-70],[280,-130],[60,110],[-150,150],[400,40],[-40,-200]];
// sc: {id, slot, title, sub, cuts}. dir: a hand-written direction for this scene (ENG.cut.direct, engine/cutscenes.js); the words
// always come from the story data, the direction only stages them:
//   mood {tint,ta,amb,ac,...}   over the slot's mood (MOOD)        title false: no chapter title
//   open [steps]                 extra steps at the start (t: seconds from the start)
//   cuts [{img, pan, hold, cam, steps}]   by cut index. img: another painting, or null to tell that line over the world
//                                 (cam {to, zoom, dur, sway} frames it, default ahead of the hero); hold: seconds more on
//                                 the line; steps: extra steps, at: seconds from the line's start
//   beat {steps, cam, len}       the last beat in the world: these steps instead of the slot's effect (at: from the beat)
function fromStory(sc,dir={}){
  const M=Object.assign({},MOOD[sc.slot]||MOOD.intro,dir.mood||{}), steps=[], put=(t,o)=>steps.push(Object.assign({t},o));
  const add=(t,list)=>{ for(const s of list||[]){ const o=Object.assign({},s); const at=o.at||0; delete o.at; put(Math.max(0,t+at),o); } };
  const cuts=sc.cuts||[], D=cuts.map((_,i)=>(dir.cuts||[])[i]||{});
  put(0,{do:'fade',to:1,dur:0}); put(0,{do:'bars',on:true,dur:0}); put(0,{do:'cam',to:[-90,-230],zoom:.8,dur:0});
  put(.1,{do:'fade',to:0,dur:1.4}); put(.1,{do:'tint',color:M.tint,a:M.ta,dur:1.6});
  put(.2,{do:'sfx',name:M.open[0],args:M.open[1]});
  put(.3,{do:'cam',to:[0,-70],zoom:.95,dur:3.4,sway:8});
  if(dir.title!==false) put(.5,{do:'title',text:sc.title,sub:sc.sub||'',dur:2.4});
  add(0,dir.open);
  let t=dir.title===false?1.8:3.6;
  // each line's time, then the paintings: a painting kept over several lines is one slow push across all of them
  const len=cuts.map((c,i)=>sayDur(c.text)+.5+(D[i].hold||0));
  const img=cuts.map((c,i)=>'img' in D[i]?D[i].img:c.img||null);
  let shown=null;
  cuts.forEach((c,i)=>{
    const d=len[i], im=img[i];
    if(im&&im!==shown){ let span=d; for(let k=i+1;k<cuts.length&&img[k]===im;k++) span+=len[k]; put(t-.4,{do:'img',src:im,dur:span+.8,dir:D[i].pan||(i%2?-1:1)}); }
    if(!im){
      if(shown) put(t-.4,{do:'img',src:null,dur:.6});
      const C=D[i].cam||{};
      put(t-.4,{do:'cam',to:C.to||[0,-160],zoom:C.zoom??1.1,dur:C.dur??d,ease:C.ease||'io',sway:C.sway??5});
    }
    shown=im;
    put(t,{do:'say',who:c.who||'',text:c.text,dur:d-.2});
    add(t,D[i].steps);
    t+=d;
  });
  if(shown) put(t-.3,{do:'img',src:null,dur:.8});
  const B=dir.beat||{}, BC=B.cam||{};
  put(t,{do:'cam',to:BC.to||'hero',zoom:BC.zoom??1.18,dur:BC.dur??1.3,ease:'out',sway:BC.sway??4});
  if(B.steps) add(t+.5,B.steps);
  else {
    put(t+.5,{do:'fx',name:M.beat,pos:M.bp,color:M.bc,scale:1.3});
    put(t+.55,{do:'fx',name:'cine-shock',pos:'hero',color:M.bc,scale:.8});
    put(t+.5,{do:'flash',a:.45,dur:.7});
    put(t+.5,{do:'shake',amp:.32});
    put(t+.5,{do:'sfx',name:M.hit[0],args:M.hit[1]});
  }
  const end=t+(B.len??2.2);
  if(M.amb){ put(.4,{do:'fx',name:M.amb,pos:AMB[0],color:M.ac}); for(let k=1;.4+k*1.3<end-.2;k++) put(.4+k*1.3,{do:'fx',name:M.amb,pos:AMB[k%AMB.length],color:M.ac}); }
  put(end,{do:'bars',on:false,dur:.7}); put(end,{do:'tint',color:null,dur:.8}); put(end,{do:'cam',to:'hero',zoom:1,dur:.9});
  return {id:sc.id||'',kind:'story',steps};
}

// host: hero() -> [x,gy], move([sx,sy]|null), place(x,gy), anim(name,step), fx(name,[x,y],step), sfx(name,args), shake(amp),
//       flash(a,dur,color), title(text,sub) / title(null), say(who,text) / say(null), bars(on,dur), fade(to,dur,color),
//       img(src,dur,dir) / img(null,dur), tint(color,a,dur) / tint(null,dur), end(skipped,stay)
function player(plan,host){
  const origin=host.hero(), cam={x:origin[0],gy:origin[1],zoom:1};
  const lastSay=plan.steps.reduce((m,s,k)=>s.do==='say'?k:m,-1);
  let t=0, i=0, over=false, tw=null, walk=null, say=null, title=null, sway=0;
  function fire(s){
    switch(s.do){
      case 'cam': view(); tw={from:{x:cam.x,gy:cam.gy,zoom:cam.zoom},to:s.to??null,zoom:s.zoom??null,dur:s.dur||0,ease:EASE[s.ease||'io'],t0:s.t}; if(s.sway!=null) sway=s.sway; break;
      case 'walk': walk={to:where(s.to,origin,host.hero()),speed:s.speed??.6,best:Infinity,still:0}; break;
      case 'anim': host.anim(s.name,s); break;
      case 'fx': host.fx(s.name,where(s.pos||'hero',origin,host.hero()),s); break;
      case 'sfx': host.sfx(s.name,s.args||[]); break;
      case 'shake': host.shake(s.amp); break;
      case 'flash': host.flash(s.a??.6,s.dur??.5,s.color); break;
      case 'title': title={end:s.t+(s.dur??2.5)}; host.title(s.text,s.sub||''); break;
      case 'say': say={end:s.t+s.dur}; host.say(s.who||'',s.text); break;
      case 'bars': host.bars(!!s.on,s.dur??.5); break;
      case 'fade': host.fade(s.to,s.dur??.5,s.color); break;
      case 'img': host.img(s.src||null,s.dur??4,s.dir||1); break;
      case 'tint': host.tint(s.color||null,s.a??.3,s.dur??1); break;
    }
  }
  // where the camera looks this frame, with the hero where he is now (read it after he has moved): {x,gy,zoom}
  function view(){
    if(tw&&!over){
      const k=tw.dur>0?Math.min(1,(t-tw.t0)/tw.dur):1, e=tw.ease(k);
      if(tw.to!=null){ const p=where(tw.to,origin,host.hero()); cam.x=tw.from.x+(p[0]-tw.from.x)*e; cam.gy=tw.from.gy+(p[1]-tw.from.gy)*e; }
      if(tw.zoom!=null) cam.zoom=tw.from.zoom+(tw.zoom-tw.from.zoom)*e;
    }
    if(!sway) return cam;
    return {x:cam.x+sway*Math.sin(t*.71),gy:cam.gy+sway*.6*Math.sin(t*.53+1.3),zoom:cam.zoom};
  }
  // stay: leave the hero where he is (the place changed under the scene)
  function finish(skipped,stay){
    if(over) return; over=true;
    if(skipped&&!stay){
      // the hero ends where the scene would have left him: the walk he is on, or the last one still to come
      let goal=walk&&walk.to;
      for(;i<plan.steps.length;i++){ const s=plan.steps[i]; if(s.do==='walk') goal=where(s.to,origin,goal||host.hero()); }
      if(goal) host.place(goal[0],goal[1]);
    }
    walk=null; host.move(null); host.say(null); host.title(null); host.img(null,.4); host.tint(null,.5); host.bars(false,.4); host.fade(0,.45);
    host.end(skipped,!!stay);
  }
  function step(dt){
    if(over) return false;
    t+=dt;
    while(i<plan.steps.length&&plan.steps[i].t<=t) fire(plan.steps[i++]);
    if(say&&t>=say.end){ say=null; host.say(null); }
    if(title&&t>=title.end){ title=null; host.title(null); }
    if(walk){
      const h=host.hero(), d=Math.hypot(walk.to[0]-h[0],walk.to[1]-h[1]);
      if(d<walk.best-2){ walk.best=d; walk.still=0; } else walk.still+=dt;
      // a wall in the way: he gives up after standing still for a while rather than holding the scene forever
      const v=walk.still>1.2?null:steer(h,walk.to,walk.speed);
      if(v) host.move(v); else { walk=null; host.move(null); }
    }
    if(!walk&&i>=plan.steps.length&&t>=plan.length+plan.tail){ finish(false); return false; }
    return true;
  }
  return {
    plan,
    get t(){ return t; },
    get over(){ return over; },
    // a subtitle is still to come (a tap has somewhere to go)
    get more(){ return !over&&i<=lastSay; },
    view, step,
    // jump to the next subtitle (everything on the way fires). False when no subtitle is left to jump to
    next(){
      if(over) return false;
      let j=i; while(j<plan.steps.length&&plan.steps[j].do!=='say') j++;
      if(j>=plan.steps.length) return false;
      step(Math.max(0,plan.steps[j].t-t));
      return true;
    },
    skip(stay=false){ finish(true,stay); },
  };
}
const S={compile,player,steer,where,fromStory,EASE,MOOD};

// ---------------------------------------------------------------- browser: the running game (engine/core.js globals, surv.js state)
if(typeof window!=='undefined'&&window.document){
  const ENG=window.ENG=window.ENG||{};
  const lib=new Map(), directions=new Map();
  const FONT='"Pretendard","Malgun Gothic",sans-serif';
  const st=document.createElement('style');
  st.textContent=
    '#engcut{position:fixed;inset:0;z-index:2147483000;display:none;pointer-events:none;color:#fff;overflow:hidden;cursor:pointer;-webkit-user-select:none;user-select:none}'+
    '#engcut.on{display:block;pointer-events:auto}'+
    '#engcut>*{position:absolute}'+
    // colour grade: a soft-light wash and a vignette over the world
    // layers, bottom to top: grade, vignette, panels, flash, letterbox, title and subtitles, veil, buttons
    '#engcut .tint{z-index:1}#engcut .vig{z-index:2}#engcut .pic{z-index:3}#engcut .picv{z-index:5}#engcut .flash{z-index:6}#engcut .bar{z-index:7}'+
    '#engcut .ttl,#engcut .sub{z-index:8}#engcut .veil{z-index:9}#engcut .skip,#engcut .hint{z-index:10}'+
    '#engcut .tint{inset:0;opacity:0;mix-blend-mode:soft-light;transition-property:opacity}'+
    '#engcut .vig{inset:0;opacity:0;background:radial-gradient(ellipse at 50% 46%,rgba(0,0,0,0) 48%,rgba(0,0,0,.62) 100%);transition-property:opacity}'+
    // painted panels: two layers that cross-fade, each pushed in slowly
    '#engcut .pic{inset:0;opacity:0;background:#000 center/cover no-repeat;transition-property:opacity,transform;will-change:opacity,transform}'+
    '#engcut .picv{inset:0;opacity:0;transition:opacity .8s;background:radial-gradient(ellipse at 50% 50%,rgba(0,0,0,0) 55%,rgba(0,0,0,.55) 100%),'+
      'linear-gradient(to bottom,rgba(0,0,0,.25),rgba(0,0,0,0) 30%,rgba(0,0,0,0) 62%,rgba(0,0,0,.55))}'+
    '#engcut.picon .picv{opacity:1}'+
    '#engcut .flash{inset:0;opacity:0;background:#fff;mix-blend-mode:screen}'+
    '#engcut .bar{left:0;right:0;height:11vh;background:#000;transition:transform .5s cubic-bezier(.2,.7,.2,1)}'+
    '#engcut .bar.t{top:0;transform:translateY(-101%)}#engcut .bar.b{bottom:0;transform:translateY(101%)}'+
    '#engcut.bars .bar{transform:none}'+
    // chapter title
    '#engcut .ttl{left:50%;top:44%;transform:translate(-50%,-50%);text-align:center;opacity:0;transition:opacity .6s;text-shadow:0 2px 18px rgba(0,0,0,.9)}'+
    '#engcut .ttl small{display:block;font:700 clamp(11px,1.3vw,14px)/1 '+FONT+';letter-spacing:.42em;margin-right:-.42em;color:#7FF3FF;opacity:.9}'+
    '#engcut .ttl b{display:block;margin:14px 0;font:900 clamp(28px,5vw,58px)/1.1 "Black Han Sans",'+FONT+';letter-spacing:.5em;margin-right:-.5em;color:#f4fbfc;'+
      'transition:letter-spacing 1.6s cubic-bezier(.15,.8,.2,1),margin-right 1.6s cubic-bezier(.15,.8,.2,1);white-space:nowrap}'+
    '#engcut .ttl i{display:block;height:2px;width:0;margin:0 auto;background:linear-gradient(90deg,rgba(127,243,255,0),#7FF3FF,rgba(127,243,255,0));transition:width 1.4s cubic-bezier(.2,.8,.2,1)}'+
    '#engcut .ttl.on{opacity:1}#engcut .ttl.on b{letter-spacing:.14em;margin-right:-.14em}#engcut .ttl.on i{width:min(46vw,460px)}'+
    // subtitles
    '#engcut .sub{left:50%;bottom:calc(11vh + 14px);width:max-content;max-width:min(86vw,760px);text-align:center;opacity:0;'+
      'transform:translate(-50%,6px);transition:opacity .25s,transform .25s;text-shadow:0 2px 10px #000,0 0 3px #000;'+
      'padding:10px 48px;background:radial-gradient(closest-side,rgba(0,0,0,.5),rgba(0,0,0,0))}'+
    '#engcut .sub.on{opacity:1;transform:translate(-50%,0)}'+
    '#engcut .sub b{display:block;margin-bottom:6px;font:700 13px/1.2 '+FONT+';letter-spacing:.18em;color:#7FF3FF}'+
    '#engcut .sub b:empty{display:none}'+
    '#engcut .sub p{margin:0;font:500 clamp(15px,2.2vw,22px)/1.5 '+FONT+';color:#f1f6f7;word-break:keep-all}'+
    '#engcut .veil{inset:0;background:#000;opacity:0;transition-property:opacity;transition-timing-function:linear}'+
    // skip: a large target in the top bar, shown a moment after the scene starts so a tap meant for the game does not hit it
    '#engcut .skip{top:max(10px,calc(5.5vh - 22px));right:14px;display:flex;align-items:center;gap:8px;min-height:44px;padding:0 16px 0 18px;'+
      'border:1px solid rgba(127,243,255,.45);border-radius:22px;background:rgba(4,14,18,.62);color:#E4FBFF;font:700 14px/1 '+FONT+';letter-spacing:.1em;'+
      'cursor:pointer;opacity:0;transition:opacity .35s,background .15s,border-color .15s;touch-action:manipulation}'+
    '#engcut .skip svg{width:18px;height:18px;fill:#7FF3FF}'+
    '#engcut .skip:hover,#engcut .skip:focus-visible{background:rgba(18,52,60,.85);border-color:#7FF3FF;outline:none}'+
    '#engcut .skip.show{opacity:1}#engcut .skip[hidden]{display:none}'+
    '#engcut .hint{right:18px;bottom:calc(11vh - 30px);font:500 12px/1 '+FONT+';letter-spacing:.12em;color:rgba(228,251,255,.6);opacity:0;transition:opacity .5s}'+
    '#engcut .hint.show{opacity:1}'+
    // the game's own DOM (HUD, buttons, joystick, toasts) is out of the picture while a scene plays
    'body.eng-cut>:not(canvas):not(#engcut):not(#engload):not(#content-error),body.eng-cut>canvas#top{visibility:hidden!important}';
  document.head.appendChild(st);
  const el=document.createElement('div'); el.id='engcut';
  el.innerHTML='<div class="tint"></div><div class="vig"></div><div class="pic"></div><div class="pic"></div><div class="picv"></div><div class="flash"></div>'+
    '<i class="bar t"></i><i class="bar b"></i><div class="ttl"><small></small><b></b><i></i></div><div class="sub"><b></b><p></p></div><div class="veil"></div>'+
    '<button class="skip" type="button" aria-label="컷신 건너뛰기">건너뛰기<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5l8 7-8 7zM12 5l8 7-8 7z"/></svg></button>'+
    '<div class="hint">화면을 누르면 다음 대사</div>';
  document.body.appendChild(el);
  const $=q=>el.querySelector(q);
  const sub=$('.sub'), who=sub.querySelector('b'), txt=sub.querySelector('p'), veil=$('.veil'), skipBtn=$('.skip'), hint=$('.hint');
  const ttl=$('.ttl'), tint=$('.tint'), vig=$('.vig'), flash=$('.flash'), pics=[...el.querySelectorAll('.pic')];
  let picCur=0;

  let run=null, hooked=false, offT=0, showT=0, tapAt=0;
  // painting url -> its Image, kept so the decoded picture stays in memory for the scene
  const decoded=new Map();
  const frozen=new Map();
  const G=()=>window.RPG, V=()=>RPG.sv&&RPG.sv.V;
  const lift=()=>(RPG.sv&&RPG.sv.BODY||170)*.6;
  const calm=()=>!!(RPG.sv&&RPG.sv.A&&RPG.sv.A.SV&&RPG.sv.A.SV.opt&&RPG.sv.A.SV.opt.calm);
  const host={
    hero:()=>[pl.x,pl.gy],
    move(v){ const s=V(); if(!v){ s.joy=null; return; } const m=Math.hypot(v[0],v[1])||1, l=6+28*m; s.joy={dx:v[0]/m*l,dy:v[1]/m*l,cut:true}; },
    place(x,gy){ pl.x=pl.home=x; pl.gy=gy; },
    anim(name,s){ const M=window.MK; if(!M||!M.CLIPS[name]) return console.warn('컷신: 주인공 동작 "'+name+'"이 없다');
      M.play(name,{blend:s.blend??.2,yaw:s.face==null?undefined:s.face>0?0:Math.PI}); if(s.face) pl.f=s.face>0?1:-1; },
    fx(name,p,s){ if(ENG.fx&&ENG.fx.play) ENG.fx.play(name,{x:p[0],y:p[1],z:s.z||0,scale:s.scale,color:s.color,dir:s.dir}); },
    sfx(name,args){ const f=window.SFX&&SFX[name]; if(typeof f!=='function') return console.warn('컷신: 소리 "'+name+'"가 없다'); try{ f(...args); }catch(err){ console.warn('컷신: 소리 "'+name+'"',err); } },
    shake(a){ trauma=Math.min(1,Math.max(trauma,calm()?a*.4:a)); },
    flash(a,dur,color){ if(calm()) a*=.35; flash.style.transition='none'; flash.style.background=color||'#fff'; flash.style.opacity=String(a); void flash.offsetWidth;
      flash.style.transition='opacity '+dur+'s cubic-bezier(.1,.6,.3,1)'; flash.style.opacity='0'; },
    title(text,small){ if(text==null){ ttl.classList.remove('on'); return; } ttl.querySelector('small').textContent=small; ttl.querySelector('b').textContent=text;
      ttl.classList.remove('on'); void ttl.offsetWidth; ttl.classList.add('on'); },
    say(w,text){ if(text==null){ sub.classList.remove('on'); return; } who.textContent=w; txt.textContent=text; sub.classList.remove('on'); void sub.offsetWidth; sub.classList.add('on'); },
    bars(on,dur){ el.querySelectorAll('.bar').forEach(b=>{ b.style.transitionDuration=dur+'s'; }); el.classList.toggle('bars',on); },
    fade(to,dur,color){ veil.style.transitionDuration=dur+'s'; if(color) veil.style.background=color; veil.style.opacity=String(Math.max(0,Math.min(1,to))); },
    // a new panel fades in over the last one, starting a little large and drifting while it pushes in
    img(src,dur,dir){
      // the panel going away fades out while it keeps drifting (its push-in time is kept in data-push)
      const old=pics[picCur], out=d=>{ old.style.transitionDuration=d+'s,'+(old.dataset.push||'0')+'s'; old.style.opacity='0'; };
      if(!src){ out(Math.min(dur,.8)); el.classList.remove('picon'); return; }
      picCur^=1; const p=pics[picCur];
      p.style.transition='none'; p.style.opacity='0'; p.style.backgroundImage='url("'+src+'")';
      p.style.transform='scale(1.06) translate('+(-1.6*dir)+'%,.6%)'; void p.offsetWidth;
      p.dataset.push=String(dur); p.style.transition='opacity .8s ease,transform '+dur+'s linear';
      p.style.opacity='1'; p.style.transform='scale(1.15) translate('+(1.6*dir)+'%,-.6%)';
      p.style.zIndex='4'; old.style.zIndex='3'; out(.8);
      el.classList.add('picon'); },
    tint(color,a,dur){ for(const n of [tint,vig]) n.style.transitionDuration=dur+'s';
      if(!color){ tint.style.opacity=vig.style.opacity='0'; return; } tint.style.background=color; tint.style.opacity=String(a); vig.style.opacity='1'; },
    end(skipped,stay){ const r=run; run=null; const s=V();
      if(s){ s.joy=null; s.keys={}; s.autoUlt=r.autoUlt; s.camT=r.camT; }
      frozen.clear(); document.body.classList.remove('eng-cut'); clearTimeout(showT); skipBtn.classList.remove('show'); hint.classList.remove('show');
      // the overlay stays up until the bars and the veil have gone, then lets the game have the screen and the pointer back
      el.style.pointerEvents='none'; clearTimeout(offT); offT=setTimeout(()=>{ if(!run){ el.classList.remove('on'); el.style.pointerEvents=''; veil.style.background=''; } },500);
      r.res(stay?'left':skipped?'skipped':'done'); },
  };
  const next=()=>{ if(!run||performance.now()-tapAt<300) return; tapAt=performance.now(); run.p.next(); };
  const skip=()=>{ if(run&&run.p.plan.skip) run.p.skip(); };
  function hook(){
    if(hooked) return; hooked=true;
    const up0=update;
    update=function(rdt){
      // left the fight screen (menu, results) in the middle: the scene ends as if skipped
      if(run&&G().mode!=='surv') run.p.skip(true);
      if(!run||G().paused) return up0(rdt);
      const s=V();
      // V.camT marks the camera as held by a scene: surv.js leaves out the district lens and frame/zoom.js the player's zoom,
      // so a scene frames the same on every device and setting (surv.js only aims at V.camT itself during an ultimate's lock)
      s.camT={x:cam.x,y:cam.y};
      s.keys={}; s.bcd=Math.max(s.bcd||0,.4); s.gcd=Math.max(s.gcd||0,.4); s.autoUlt=false; G().inv=Math.max(G().inv||0,.3);
      for(const e of s.en) if(!e.dead){ if(!frozen.has(e)) frozen.set(e,[e.x,e.y]); e.kx=e.ky=0; e.hitCd=Math.max(e.hitCd||0,1); e.contactWindup=0; }
      const p=run.p;
      p.step(rdt);
      up0(rdt);
      for(const [e,q] of frozen){ e.x=q[0]; e.y=q[1]; }
      // the scene's camera over the game's: position as it is, zoom as a multiple of what the game wants this frame
      if(run&&run.p===p&&!p.more) hint.classList.remove('show');
      if(run&&run.p===p){ const c=p.view(); const nat=cam.fz; cam.x=cam.fx=c.x; cam.y=cam.fy=c.gy-lift(); cam.z=cam.fz=nat*c.zoom; }
    };
    if(window.PF&&PF.place&&PF.place.on) PF.place.on(()=>{ if(run) run.p.skip(true); });
    // a scene counts as a story beat in progress: frame/ files hold their own events on PF.story.busy() (the quest arrow and markers,
    // the king, roads, raids, story scenes and barks wait for it)
    if(window.PF&&PF.story&&PF.story.busy){ const b0=PF.story.busy; PF.story.busy=function(){ return !!run||b0.apply(this,arguments); }; }
    // the hero's floor ring and health bar under him (surv.js mark, bar) are gameplay marks: not drawn in a scene
    const dun=G().dun;
    if(dun&&dun.drawActor){ const d0=dun.drawActor; dun.drawActor=function(o,draw){ if(run&&o===pl&&draw&&(draw.name==='mark'||draw.name==='bar')) return; return d0.apply(this,arguments); }; }
    // keys never reach the game during a scene: Esc skips, Space Enter → E show the next subtitle (rpg.js hands every key in a fight to survKey first)
    const k0=G().survKey;
    G().survKey=function(e,down){
      if(!run) return k0.apply(this,arguments);
      e.preventDefault();
      if(!down||e.repeat) return;
      if(e.code==='Escape') skip(); else if(/^(Space|Enter|NumpadEnter|ArrowRight|KeyE)$/.test(e.code)) next();
    };
  }
  el.addEventListener('pointerdown',e=>e.stopPropagation());
  el.addEventListener('click',e=>{ e.stopPropagation(); if(e.target.closest('.skip')) skip(); else next(); });

  const ready=()=>G()&&G().mode==='surv'&&!!V()&&!lock&&!(ENG.load&&ENG.load.busy)&&!(window.PF&&(PF.story&&PF.story.cur||PF.town&&PF.town.entry));
  const present=()=>!!(window.PF&&PF.worldView&&PF.worldView.present);
  function start(plan,res){
    hook();
    const s=V();
    if(plan.kind==='story'&&window.PF&&PF.win&&PF.win.cur) PF.win.close();
    run={plan,res,autoUlt:s.autoUlt,camT:s.camT||null};
    s.joy=null; s.keys={};
    // paintings are decoded off the main thread now, well before their turn (a first paint would decode them in the frame: ~50ms)
    for(const x of plan.steps) if(x.do==='img'&&x.src&&!decoded.has(x.src)){ const im=new Image(); im.src=x.src; decoded.set(x.src,im); im.decode().catch(()=>{}); }
    clearTimeout(offT); el.style.pointerEvents=''; skipBtn.hidden=!plan.skip; skipBtn.classList.remove('show'); hint.classList.remove('show');
    clearTimeout(showT); showT=setTimeout(()=>{ if(run&&run.plan===plan){ skipBtn.classList.add('show'); if(plan.says>1) hint.classList.add('show'); } },600);
    sub.classList.remove('on'); ttl.classList.remove('on'); el.classList.remove('bars','picon'); veil.style.transitionDuration='0s'; veil.style.opacity='0';
    for(const p of pics){ p.style.transition='none'; p.style.opacity='0'; }
    for(const n of [tint,vig,flash]){ n.style.transition='none'; n.style.opacity='0'; }
    el.classList.add('on'); document.body.classList.add('eng-cut');
    tapAt=performance.now();
    run.p=player(plan,host);
  }
  ENG.cut={
    define(id,def){ lib.set(id,compile(Object.assign({id},def))); },
    has:id=>lib.has(id),
    // a hand-written direction for a story scene (fromStory dir): the words stay the story's own
    direct(id,dir){ directions.set(id,dir); },
    directed:id=>directions.has(id),
    // the compiled cutscene a story scene would play (tools, tests); null when there is no such scene
    storyPlan:id=>{ const f=storyScene(id); return f&&f.plan; },
    play(what,o={}){
      let plan;
      try{ plan=typeof what==='string'?lib.get(what):compile(what); }catch(err){ console.error(err); return Promise.resolve('skipped'); }
      if(!plan){ console.error('컷신 "'+what+'"이 없다'); return Promise.resolve('skipped'); }
      return new Promise(res=>{
        const until=performance.now()+(o.wait??30000);
        const go=()=>{
          if(run) return res('busy');
          if(ready()){
            if(o.can&&!o.can()) return res('skipped');
            if(o.need3d&&!present()) return res('fallback');
            return start(plan,res);
          }
          if(performance.now()>until) return res('skipped');
          setTimeout(go,150);
        };
        go();
      });
    },
    next,
    skip,
    get cur(){ return run?run.plan.id:null; },
    get t(){ return run?run.p.t:0; },
    list:()=>[...lib.keys()],
    ...S,
  };

  // ---- story scenes (frame/story.js) as cutscenes. PF.story.play is wrapped from here so story.js keeps its own slideshow,
  // queueing and records; this side only takes a scene when a 3D map is on screen (else, or on 'fallback', the slideshow plays).
  // As story.js does: one scene at a time, the same promise for a repeated call, an intro or confront called in one run
  // is dropped if the run changed before it could open, and a scene seen to its end or skipped is written to the save.
  const SLOT_KR={intro:'도입',confront:'대면',interlude:'마지막 문',ending:'마무리'};
  function storyScene(id){
    const m=/^ep(\d+)\.(intro|confront|interlude|ending)$/.exec(id);
    const e=m&&window.PF&&PF.EP&&PF.EP.find(x=>x.ep===Number(m[1]));
    const cuts=e&&e.scenes[m[2]];
    if(!cuts||!cuts.length) return null;
    return {e,slot:m[2],plan:lib.get(id)||compile(fromStory({id,slot:m[2],title:e.head||e.title,sub:'EPISODE '+e.ep+' · '+SLOT_KR[m[2]],cuts},directions.get(id)))};
  }
  function wrapStory(){
    const SP=window.PF&&PF.story;
    if(!SP||SP.cutWrapped) return !!SP;
    SP.cutWrapped=true;
    const p0=SP.play, want={};
    let chain=Promise.resolve();
    SP.play=function(id){
      if(!present()||ENG.q&&ENG.q.view&&ENG.q.view.cutscenes===false) return p0.apply(this,arguments);
      let f; try{ f=storyScene(id); }catch(err){ console.error('컷신: 이야기 장면 '+id,err); }
      if(!f) return p0.apply(this,arguments);
      if(want[id]) return want[id];
      const r0=RPG.frame&&RPG.frame.run, self=this, args=arguments;
      const p=want[id]=chain.then(()=>ENG.cut.play(f.plan,{need3d:true,can:()=>f.slot==='ending'||!RPG.frame||RPG.frame.run===r0}))
        .then(r=>{
          if(r==='fallback'||r==='busy') return p0.apply(self,args);
          if(r==='done'||r==='skipped'){ try{ PF.save.data.story.seen[id]=1; PF.save.commit(); }catch(err){ console.error('컷신: 본 장면 저장',err); } }
          return r==='done'?'done':'skipped';
        });
      const done=()=>{ delete want[id]; };
      chain=p.then(done,done);
      return p;
    };
    return true;
  }
  addEventListener('load',()=>{ let n=0; const t=()=>{ if(!wrapStory()&&++n<100) setTimeout(t,200); }; t(); });

  // dev: ?frame&cut=<id> plays a scene once a 3D map is on screen (an id like ep1.intro plays that story scene)
  const q=/[?&]cut=([\w.-]+)/.exec(location.search);
  if(q){ const at=performance.now(), wait=()=>{
      if(present()&&ready()){ if(lib.has(q[1])) ENG.cut.play(q[1]); else if(window.PF&&PF.story) PF.story.play(q[1]); }
      else if(performance.now()-at<90000) setTimeout(wait,300); };
    addEventListener('load',()=>setTimeout(wait,300)); }
}

if(typeof module!=='undefined') module.exports=S;
})();
