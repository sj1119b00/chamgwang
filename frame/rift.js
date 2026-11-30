// 균열 몬스터: 왕을 제압한 사냥터(dun.js M.free)에 새로 나오는 적은 사람이 아니라 균열에서 나온 수정 괴물이다.
// 왕을 잡기 전에는 그 구역의 사람(지역 병력, engine/field-enemies.js)이 나온다. 싸움 값(체력·속도·공격)은 같은 역할 그대로이고 모습과 이름만 바뀐다.
// 그림은 옛 서바이벌의 수정 괴물 동작 그림(assets/enemy_<shard|archer|brute>_<walk|attack|hurt>NN.webp, 크기 표는 rpg.js EFR)을 쓴다.
// 순수 부분(riftOf, frameOf)은 node 시험(frame/test/rift.test.js)에서도 불러 쓴다. 브라우저에서는 boot.js가 act 다음에 붙인다
(function(){
'use strict';
const NAMES={shard:'균열 수정병',archer:'균열 술사',brute:'균열 거상'};
// 그 적이 균열 몬스터가 되는가: 제압한 사냥터에서 새로 나온 보통 적(왕·노드 아님)이고 그 역할의 그림이 있을 때
function riftOf(run,M,d,efr){ return !!(run&&run.kind==='field'&&M&&M.free&&d&&!d.boss&&!d.node&&efr&&efr[d.img]); }
// 동작 그림 고르기(surv.js eFrame과 같은 규칙): 맞거나 띄워진 동안 hurt, 시전 중 attack, 그 밖에는 걸음(첫 칸은 서 있는 칸이라 건너뛴다)
function frameOf(F,e){ let a='walk', i=0;
  if(F.hurt&&(e.z>0||e.stun>0||e.hurtT>0)){ a='hurt'; const n=F.hurt.length; i=e.z>0?2:Math.min(n-1,Math.floor((1-Math.max(0,e.hurtT)/.3)*n)); }
  else if(F.attack&&(e.castT>0||e.swing>0)){ a='attack'; const n=F.attack.length, k=e.castT>0?1-e.castT/(e.d.ranged?.55:.55):1-e.swing/.32; i=Math.max(0,Math.min(n-1,Math.floor(k*n))); }
  else { const n=F.walk.length-1; i=1+Math.floor((e.walkT||0)/(e.d.heavy?.14:.1))%n; }
  return {a,i}; }
const R={riftOf,frameOf,NAMES};
if(typeof module!=='undefined') module.exports=R;
if(typeof window==='undefined'||!window.RPG||!window.PF) return;

const G=RPG, PF=window.PF, EFR=G.api.EFR, fr2=G.api.fr2;
// 역할마다 하나씩 만든 균열용 몹 자료(원래 자료를 그대로 베끼고 rift 표시·이름만 더한다). 쓰러지는 그림(G.foeDying)은 e.d를 받으므로 거기서도 알아본다
const RD=new Map();
function riftData(d){ let r=RD.get(d); if(!r){ r={...d,rift:true,name:NAMES[d.img]||d.name}; RD.set(d,r); } return r; }
// 그림은 처음 필요할 때(제압한 사냥터에 들어설 때) 한 번 불러 둔다(세 역할 75장, 약 2.8MB)
let loaded=false;
function preload(){ if(loaded) return; loaded=true;
  for(const t of Object.keys(NAMES)) for(const [a,L] of Object.entries(EFR[t]||{})) for(let i=0;i<L.length;i++){ const n='enemy_'+t+'_'+a+fr2(i+1); if(!SPR[n]) loadSpr(n); } }
const sp0=G.sv.spawn;
G.sv.spawn=function(){ const e=sp0.apply(this,arguments);
  if(e&&riftOf(G.frame.run,G.dun?.M,e.d,EFR)){ preload(); e.d=riftData(e.d); e.rift=true; e.displayName=e.d.name;
    G.sv.fring?.(e.x,e.y,520,'#b06bff',.45,5); }
  return e; };
PF.field.onEvent((n,c)=>{ if(n==='enter'&&!c.first&&c.zone<PF.field.COUNT) preload(); });
PF.field.onEvent(n=>{ if(n==='kingCleared') preload(); });

// 그리기: 지역 적 그림(PF.bestiary.draw) 대신 수정 괴물. 영웅과 같은 바닥 가림(drawActor)은 surv.js drawE가 이미 감싼다
function paint(g,e,death){ const D=e.d, F=EFR[D.img]; if(!F) return false;
  const q=death?{...e,hurtT:.3*(1-Math.min(1,death.t/death.life)),stun:0,castT:0}:e, {a,i}=frameOf(F,q);
  let s=spr('enemy_'+D.img+'_'+a+fr2(i+1)), meta=F[a][i];
  if(!s){ s=spr('enemy_'+D.img+'_walk02'); meta=F.walk[1]; }
  if(!s) return false;
  const [fw,fh,fa]=meta, sc=D.sc*(e.sv||1);
  let x=e.x, y=e.y-(e.z||0)+4;
  g.save();
  if(death){ const t=death.t, k=Math.min(1,t/death.life); g.globalAlpha*=1-k*k;
    if(death.vx!=null){ x+=death.vx*t; y+=death.vy*t-death.vz*t+1400*t*t; } }
  g.translate(x,y);
  if(death?.vx!=null) g.rotate((death.spin||0)*death.t*.5);
  else { const hit=Math.max(0,1-(RT-(e.hitT??-9))/.16); if(hit>0){ const k=hit*hit; g.rotate((e.hdx||0)*.3*k); g.scale(1+.3*k,1+.22*k); } }
  g.scale((e.f||1)*sc,sc);
  g.drawImage(s.im,-fa*fw,-fh,fw,fh);
  if(e.flash>.35){ g.globalCompositeOperation='lighter'; g.globalAlpha*=Math.min(1,(e.flash-.35)*2.2); g.drawImage(s.im,-fa*fw,-fh,fw,fh); }
  g.restore();
  // 균열의 보랏빛: 발밑과 몸
  if(!death&&typeof glow==='function') glow(fx,e.x,e.y-(e.h||200)*.45,(e.h||200)*.42,'#a35cff',.12+.04*Math.sin(RT*4+(e.id||0)));
  return true; }
const B=PF.bestiary, draw0=B.draw;
B.draw=function(g,e,death){ return e&&e.d&&e.d.rift?paint(g,e,death):draw0.apply(this,arguments); };
PF.rift={paint,get loaded(){ return loaded; }};
})();
