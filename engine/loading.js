// Loading curtain: an opaque screen that is up from the first paint and whenever the real picture is not ready.
// While it is up the game loop draws (so the 3D world and the hero keep loading) but game time does not move.
//   ENG.load.hold(key,text) / release(key)   an explicit wait (the page start holds 'boot')
//   ENG.load.gate(fn)                        fn() returns null when ready, a text while loading, {fail:text} when it cannot load
//   ENG.load.busy                            read by the frame loop in engine/core.js
(function(){
'use strict';
const ENG=window.ENG=window.ENG||{};
const el=document.getElementById('engload'), text=el&&el.querySelector('.engload-t'), retry=el&&el.querySelector('button');
const holds=new Map(), gates=[];
// frames in a row with nothing left to wait for before the curtain lifts: the real picture has been presented by then
const SETTLE=3;
let shown=true, calm=0, ticks=0, failed=false;
function reason(){
  for(const t of holds.values()) return t;
  for(const g of gates){ const r=g(); if(r) return r; }
  return null;
}
function show(r){
  const fail=typeof r==='object';
  if(text) text.textContent=fail?r.fail:r;
  if(el){ el.classList.remove('off'); el.classList.toggle('fail',fail); }
  failed=fail; shown=true; calm=0;
}
function tick(){
  requestAnimationFrame(tick); ticks++;
  const r=reason();
  if(r) return show(r);
  if(!shown) return;
  if(++calm<SETTLE) return;
  shown=false; if(el) el.classList.add('off');
}
const load=ENG.load={
  hold(key,t){ holds.set(key,t||'불러오는 중'); show(reason()); },
  release(key){ holds.delete(key); },
  gate(fn){ gates.push(fn); },
  get busy(){ return shown; },
  // called by the frame loop right after it drew: raises the curtain in the same frame the missing picture was asked for
  sync(){ if(!shown){ const r=reason(); if(r) show(r); } },
  get failed(){ return failed; },
  // a counter that only advances while the page is running: gates use it to tell "asked for this frame" from "asked long ago"
  get ticks(){ return ticks; },
  status(){ return {shown,failed,holds:[...holds.keys()],reason:reason()}; }
};
if(retry) retry.onclick=()=>location.reload();
// keys must not reach the game under the curtain (key-up still does, so nothing stays held)
addEventListener('keydown',e=>{ if(shown){ e.stopImmediatePropagation(); if(e.key!=='F5'&&e.key!=='F12') e.preventDefault(); } },true);

// page start: up until every game file has run and the menu can be shown
load.hold('boot','불러오는 중');
const journey=/[?&]frame(=|&|$)/.test(location.search);
addEventListener('load',()=>{
  const done=()=>{ (function wait(){
    // frame/boot.js keeps #pfwait up until the journey files and the save are in
    if(journey&&document.getElementById('pfwait')) return setTimeout(wait,50);
    load.release('boot'); })(); };
  const ready=window.RPG&&RPG.contentReady;
  if(ready) ready.then(done,done); else done();
});
requestAnimationFrame(tick);
})();
