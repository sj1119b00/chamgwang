// Opening film: plays once, on top of everything, before the title screen (the game keeps loading underneath).
//   ?intro    play it again even if it was already seen
//   ?nointro  never play it
// Automated browsers (tests, capture tools) skip it unless ?intro is given.
(function(){
'use strict';
const SRC='assets/frame/intro/intro.mp4?v=2', SEEN='prometheus_intro_seen';
const q=new URLSearchParams(location.search);
let seen=false;
try{ seen=localStorage.getItem(SEEN)!=null; }catch(e){}
if(q.has('nointro')) return;
if(!q.has('intro')&&(seen||navigator.webdriver)) return;

const box=document.createElement('div');
box.id='pfintro';
box.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#000;transition:opacity .45s';
const video=document.createElement('video');
video.src=SRC;
video.playsInline=true;
video.preload='auto';
video.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000';
const skip=document.createElement('button');
skip.type='button';
skip.textContent='건너뛰기 ›';
skip.style.cssText='position:absolute;right:max(18px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));padding:10px 18px;'+
  'border:1px solid rgba(127,243,255,.45);background:rgba(5,8,10,.55);color:#E4FBFF;font:600 13px/1 "Malgun Gothic","Apple SD Gothic Neo",sans-serif;letter-spacing:.08em;cursor:pointer';
const hint=document.createElement('div');
hint.textContent='화면을 누르면 소리가 켜집니다';
hint.style.cssText='position:absolute;left:0;right:0;bottom:max(24px,env(safe-area-inset-bottom));text-align:center;pointer-events:none;display:none;'+
  'color:#cfeef2;font:600 13px/1 "Malgun Gothic","Apple SD Gothic Neo",sans-serif;letter-spacing:.08em;text-shadow:0 0 8px #000';
box.append(video,skip,hint);
document.body.appendChild(box);

let done=false, stall=0;
function end(){
  if(done) return;
  done=true;
  clearTimeout(stall);
  try{ localStorage.setItem(SEEN,'1'); }catch(e){}
  video.pause();
  box.style.opacity='0';
  setTimeout(()=>{
    box.remove();
    for(const type of INPUT) removeEventListener(type,guard,true);
  },450);
}
// frame/boot.js keeps a transparent wall above the page while it loads, so taps are read here on the window instead of on the button.
function guard(e){
  e.stopImmediatePropagation();
  if(e.type==='keydown'){
    if(e.key==='F5'||e.key==='F12') return;
    e.preventDefault();
    if(e.key==='Escape'||e.key==='Enter'||e.key===' ') end();
    return;
  }
  if(e.cancelable) e.preventDefault();
  if(e.type!=='pointerdown') return;
  const r=skip.getBoundingClientRect();
  if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom) return end();
  if(video.muted){
    video.muted=false;
    hint.style.display='none';
  }
}
const INPUT=['pointerdown','pointerup','mousedown','mouseup','click','touchstart','touchend','keydown'];
for(const type of INPUT) addEventListener(type,guard,{capture:true,passive:false});

video.addEventListener('ended',end);
video.addEventListener('error',end);
video.addEventListener('playing',()=>clearTimeout(stall));
// a film that cannot start (offline, blocked, unsupported) must not hold the game
stall=setTimeout(end,10000);
// browsers refuse sound before the first tap: fall back to a silent start and turn sound on at that tap
video.play().catch(()=>{
  video.muted=true;
  hint.style.display='block';
  return video.play();
}).catch(end);
window.PFIntro={end,get active(){ return !done; }};
})();
