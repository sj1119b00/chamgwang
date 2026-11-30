// 화면 줌: 플레이어가 고르는 카메라 배율. 두 손가락 벌리기·오므리기(빈 화면에서), 마우스 휠, 키(+ −), 구석 아이콘 줄 왼쪽의 '배율' 단추(누를 때마다 100→125→150→80%).
// surv.js가 정하는 카메라 배율(cam.fz: 기본 배율 × 연출 배율 V.zk × 구역 카메라)에 곱하기만 한다. 궁극기·컷신처럼 카메라를 쥔 동안(lock, V.camT)에는 곱하지 않는다.
// 고른 배율은 이 기기에만 남긴다(localStorage 'prometheus_zoom'). 순수 부분(clampZoom, nextStep)은 node 시험(frame/test/zoom.test.js)에서도 불러 쓴다
(function(){
'use strict';
const MIN=.75, MAX=1.6, STEPS=[1,1.25,1.5,.8];
const clampZoom=z=>Math.max(MIN,Math.min(MAX,Number.isFinite(z)?z:1));
// 단추를 누를 때 다음 배율: 차례(100→125→150→80%)의 다음 칸. 차례에 없는 배율(손가락·휠로 고른 값)이면 100%로
function nextStep(z){ const i=STEPS.findIndex(s=>Math.abs(s-z)<.02); return STEPS[(i+1)%STEPS.length]; }
const Z={clampZoom,nextStep,MIN,MAX,STEPS};
if(typeof module!=='undefined') module.exports=Z;
if(typeof window==='undefined'||!window.RPG||!window.PF) return;

const G=RPG, PF=window.PF, V=G.sv.V, KEY='prometheus_zoom';
let zoom=1;
try{ zoom=clampZoom(parseFloat(localStorage.getItem(KEY)||'1')); }catch(e){}
let keepT=0;
function set(z,show=true){ zoom=clampZoom(z); try{ localStorage.setItem(KEY,String(Math.round(zoom*100)/100)); }catch(e){} if(show) flash(); label(); }

// 카메라: surv.js가 이번 화면에 정한 값(base)에 곱한다. 멈춘 화면에서는 surv.js가 값을 다시 정하지 않으므로 이미 곱한 값을 또 곱하지 않는다
let base=null, mine=null;
const u0=update; update=function(rdt){ u0(rdt);
  if(G.mode!=='surv'){ base=mine=null; return; }
  if(cam.fz!==mine) base=cam.fz;
  cam.fz=lock||V.camT?base:base*zoom; mine=cam.fz; };

// 배율 단추와 바뀔 때 잠깐 뜨는 글
const btn=document.createElement('button'); btn.type='button'; btn.className='btn'; btn.id='pfzoom'; btn.setAttribute('aria-label','화면 배율');
btn.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="14" cy="14" r="8"/><path d="M20 20l7 7M10 14h8M14 10v8"/></svg><span></span>';
document.getElementById('pfui').appendChild(btn);
const tag=document.createElement('div'); tag.id='pfzoomtag'; document.body.appendChild(tag);
const css=document.createElement('style'); css.id='pfzoomcss'; css.textContent=`
#pfui #pfzoom{position:absolute;left:0;top:0;width:44px;height:44px;min-height:0;padding:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:1px;pointer-events:auto;touch-action:manipulation}
#pfui #pfzoom.on{display:flex}
#pfui #pfzoom svg{width:20px;height:20px;fill:none;stroke:#7FF3FF;stroke-width:2;stroke-linecap:round;filter:drop-shadow(0 0 4px rgba(127,243,255,.7))}
#pfui #pfzoom span{font:600 9.5px "Noto Sans KR","Malgun Gothic",sans-serif;color:#DDFBFF}
#pfzoomtag{position:fixed;left:50%;top:22%;z-index:30;transform:translateX(-50%);padding:5px 12px;border:1px solid rgba(127,243,255,.5);background:rgba(4,12,14,.85);
  color:#E4FBFF;font:700 13px "Noto Sans KR","Malgun Gothic",sans-serif;pointer-events:none;opacity:0;transition:opacity .3s}
#pfzoomtag.on{opacity:1}`;
document.head.appendChild(css);
const text=btn.querySelector('span');
function label(){ text.textContent=Math.round(zoom*100)+'%'; }
function flash(){ tag.textContent='화면 배율 '+Math.round(zoom*100)+'%'; tag.classList.add('on'); clearTimeout(keepT); keepT=setTimeout(()=>tag.classList.remove('on'),900); }
label();
btn.addEventListener('pointerdown',e=>e.stopPropagation());
btn.addEventListener('click',e=>{ e.stopPropagation(); set(nextStep(zoom)); });

// 자리: 구석 아이콘 줄의 왼쪽(아이콘 줄이 없으면 화면 오른쪽 위). 전투·마을에서만 보인다
let lay='';
function place(){
  const show=G.mode==='surv'&&!PF.win?.cur&&!document.body.classList.contains('cine');
  btn.classList.toggle('on',show); if(!show){ lay=''; return; }
  const bar=document.querySelector('#pfui .pf-ico'), pz=document.querySelector('#shud .pz');
  const k=innerWidth+'x'+innerHeight+'|'+document.body.className+'|'+(bar?bar.children.length:0); if(k===lay) return; lay=k;
  const rs=[bar,pz].filter(e=>e&&getComputedStyle(e).display!=='none').map(e=>e.getBoundingClientRect()).filter(r=>r.width);
  const left=rs.length?Math.min(...rs.map(r=>r.left)):innerWidth-10, top=rs.length?Math.min(...rs.map(r=>r.top)):8;
  btn.style.left=Math.round(left-6-44)+'px'; btn.style.top=Math.round(top)+'px';
}
const r0=render; render=function(){ const r=r0.apply(this,arguments); place(); return r; };

// 두 손가락: 빈 화면(#sjoy)에 두 손가락이 닿으면 조이스틱을 놓고 벌린 만큼 배율을 바꾼다
const P=new Map(); let pinch=null;
const bare=e=>e.target&&e.target.id==='sjoy';
const dist=()=>{ const [a,b]=[...P.values()]; return Math.hypot(a[0]-b[0],a[1]-b[1]); };
addEventListener('pointerdown',e=>{ if(G.mode!=='surv'||e.pointerType!=='touch'||!bare(e)) return;
  P.set(e.pointerId,[e.clientX,e.clientY]);
  if(P.size===2){ pinch={d:Math.max(1,dist()),z:zoom}; V.joy=null; document.getElementById('sjoy')?.classList.remove('act'); e.stopPropagation(); e.preventDefault(); } },true);
addEventListener('pointermove',e=>{ if(!P.has(e.pointerId)) return; P.set(e.pointerId,[e.clientX,e.clientY]);
  if(pinch&&P.size>=2){ V.joy=null; set(pinch.z*dist()/pinch.d); e.stopPropagation(); } },true);
const up=e=>{ if(!P.delete(e.pointerId)) return; if(P.size<2) pinch=null; };
addEventListener('pointerup',up,true); addEventListener('pointercancel',up,true);
// 휠(전투·마을 화면 위에서만. 창·지도 안의 휠은 그쪽이 쓴다)
addEventListener('wheel',e=>{ if(G.mode!=='surv'||G.paused||PF.win?.cur||!bare(e)) return; e.preventDefault(); set(zoom*(e.deltaY<0?1.08:1/1.08)); },{passive:false});
// 키: + − (= 와 -), 0은 100%
const k0=G.survKey; G.survKey=function(e,down){
  if(down&&/^(Equal|NumpadAdd|Minus|NumpadSubtract|Digit0|Numpad0)$/.test(e.code)&&!e.ctrlKey&&!e.metaKey){ e.preventDefault();
    set(/Equal|Add/.test(e.code)?zoom*1.12:/Minus|Subtract/.test(e.code)?zoom/1.12:1); return; }
  return k0.apply(this,arguments); };
PF.zoom={get value(){ return zoom; },set};
})();
