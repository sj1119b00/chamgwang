// 참광 RPG layer: loaded by index.html?rpg. It reuses the showcase engine (rendering, VFX, frame sequences, ultimates)
// and adds a controllable character, enemy waves, a skill table, levels and saves on top of it.
// The engine was built around one target E; here E becomes an aim point (or the boss), and hit() is redirected onto the enemy list.
'use strict';
(()=>{
const update0=update;
const G={mode:'menu',keys:{},en:[],proj:[],mk:[],ftx:[],cd:{},wave:-1,waveT:0,spawnQ:[],si:0,ug:0,hp:100,inv:0,jz:0,jv:0,
  dodgeCd:0,allowDash:false,pose:null,landT:0,runT:0,counter:0,boss:false,mul:1,hurtF:0,lastX:0,paused:false,stats:null,contentPending:true};
window.RPG=G;

// ============================================================ save
const SAVE_KEY='chamgwang_rpg_v1';
function freshSave(){ return {v:1,cls:'sword',lv:1,exp:0,sp:0,sl:{},slots:['sw_dash','sw_rise',null,null],ult:null,clear:0}; }
let SV=(()=>{ try{ const s=JSON.parse(localStorage.getItem(SAVE_KEY)); if(s&&s.v===1) return s; }catch(e){} return freshSave(); })();
let pendingSave=false;
function save(){
  if(G.noSave) return;
  if(G.contentPending){ pendingSave=true; return; }
  try{ localStorage.setItem(SAVE_KEY,JSON.stringify(SV)); }catch(e){}
}
G.save=()=>SV;
const CH_KEYS=['lv','exp','sp','sl','slots','ult'];
function swapClass(c){ if(SV.cls===c) return; SV.chars=SV.chars||{}; const o={}; for(const k of CH_KEYS) o[k]=SV[k]; SV.chars[SV.cls]=o;
  const n=SV.chars[c]||{lv:1,exp:0,sp:0,sl:{},slots:[null,null,null,null],ult:null}; for(const k of CH_KEYS) SV[k]=n[k]; SV.cls=c;
  if(G.firstSkills&&!SV.slots.some(Boolean)) G.firstSkills(c); save(); }
G.reset=()=>{ SV=freshSave(); save(); menuRender(); };

// ============================================================ skill table (one row per skill; 200 skills later = more rows, not more engine code)
// type: basic (J) · skill (K L U I slots, cooldown) · ult (O, one equipped, needs the full gauge). tmp: painted frames are stand-ins until its own GIF arrives.
const SK={
  sw_basic:{cls:'sword',type:'basic',name:'슬래시',lv:1,desc:'칼집에서 뽑아 베는 3연타. 누르고 있으면 계속 이어진다.'},
  sw_dash:{cls:'sword',type:'skill',name:'대시',lv:1,cd:4,dmg:2200,desc:'앞으로 순간 돌진해 지나간 자리의 적을 모두 벤다. 제로 슬래시의 첫걸음.'},
  sw_rise:{cls:'sword',type:'skill',name:'어퍼',lv:1,cd:5,dmg:1800,desc:'앞의 적을 베어 공중으로 띄운다. 띄운 적은 잠시 반격하지 못한다.'},
  sw_wave:{cls:'sword',type:'skill',name:'웨이브',lv:2,cd:6,dmg:2000,desc:'초승달 모양 참격을 날려 일직선 위의 적을 모두 관통한다.'},
  sw_spin:{cls:'sword',type:'skill',name:'스핀',lv:3,cd:8,dmg:2600,desc:'허리를 틀어 크게 휘둘러 주변의 적을 모두 밀어낸다.'},
  sw_fly:{cls:'sword',type:'skill',name:'플라잉 소드',lv:5,cd:7,dmg:3400,desc:'빛의 검 한 자루를 띄워 가장 가까운 적에게 꽂는다. 소드 레인의 바탕.'},
  sw_plunge:{cls:'sword',type:'skill',name:'크래쉬',lv:6,cd:9,dmg:3600,desc:'뛰어올라 땅을 내려찍어 주변에 충격파를 일으킨다.'},
  sw_thrust:{cls:'sword',type:'skill',name:'러시',lv:8,cd:7,dmg:750,desc:'앞을 빠르게 여섯 번 찌른다. 맞은 적은 계속 움찔한다.'},
  sw_counter:{cls:'sword',type:'skill',name:'카운터',lv:10,cd:10,dmg:5200,desc:'0.8초 동안 자세를 잡는다. 그 사이 공격받으면 막아 내고 큰 반격을 넣는다.'},
  sw_ult1:{cls:'sword',type:'ult',name:'제로 슬래시',lv:3,desc:'궁극기. 거합으로 전장을 X자로 가른 뒤 그림자 난무가 이어진다. 붉은 테두리의 검은 그림자 열둘로 갈라져 하나씩, 점점 빠르게 전장 끝에서 끝까지 가로지르며 모든 적에게 표식을 새기고, 분신이 돌아와 납도하는 순간 시간이 멎었다가 X자 검기 벽이 솟으며 모든 표식이 한꺼번에 터진다.'},
  sw_ult2:{cls:'sword',type:'ult',name:'천검 낙하',lv:12,desc:'궁극기. 하늘의 검들이 전장 전체에 꽂히고, 탑만 한 대검이 떨어져 화면의 모든 적을 날려 버린다.'},
  sw_ult3:{cls:'sword',type:'ult',name:'월식 검무',lv:5,desc:'궁극기. 영웅 뒤에 핏빛 달이 떠오르고, 베어 낸 적의 붉은 빛을 삼키며 검은 해가 달을 가린다. 납도와 함께 개기월식이 깨지며 거대한 진홍 초승달이 서고, 화면의 모든 적 위로 달빛이 내리꽂힌 뒤 초승달 바퀴가 화면 전체를 쓸어 모든 표식이 한꺼번에 터진다.'},
};
const ORDER={sword:['sw_basic','sw_dash','sw_rise','sw_wave','sw_spin','sw_fly','sw_plunge','sw_thrust','sw_counter','sw_ult1','sw_ult2','sw_ult3']};
const SLOT_KEYS=['K','L','U','I'];
const MAXSL=5;
const unlocked=id=>SV.lv>=SK[id].lv;
const sLv=id=>SV.sl[id]||1;
function mul(id){ return (1+.06*(SV.lv-1))*(1+.15*(sLv(id)-1)); }
function cdOf(id){ return SK[id].cd*(1-.05*(sLv(id)-1)); }
const maxHp=()=>100+12*(SV.lv-1);
const needExp=lv=>30+lv*25;

// ============================================================ enemies & stages
const ET={
  shard:{name:'크리스탈 솔저',hp:3200,spd:125,range:150,wind:.55,dmg:9,exp:10,h:300,w:110},
  archer:{name:'크리스탈 캐스터',hp:2400,spd:110,range:640,wind:.8,dmg:10,exp:14,h:290,w:100,ranged:true},
  brute:{name:'크리스탈 골렘',hp:12000,spd:62,range:230,wind:1.05,dmg:22,exp:40,h:440,w:230,heavy:true},
};
// enemy animation frames: [game w, game h, anchor x fraction] per frame; this line is rewritten by _gen/enemy_export.py
const EFR={"archer":{"attack":[[205.3,292.4,0.46],[183.7,291.6,0.492],[189.3,292.4,0.494],[194.1,291.6,0.499],[223.7,291.6,0.483],[254.8,294.0,0.49],[262.0,293.2,0.494],[213.3,293.2,0.488],[192.5,293.2,0.499],[204.5,293.2,0.458]],"hurt":[[210.2,291.8,0.442],[224.2,282.1,0.512],[244.3,296.1,0.52],[236.4,286.3,0.489],[217.5,284.5,0.517],[209.6,291.8,0.443]],"walk":[[214.3,291.5,0.449],[213.6,290.0,0.45],[229.3,287.0,0.462],[239.8,284.8,0.464],[249.5,283.3,0.455],[257.8,283.3,0.42],[252.5,284.0,0.431],[237.5,289.3,0.443],[219.6,290.7,0.448]]},"brute":{"attack":[[432.7,443.7,0.464],[432.7,436.3,0.489],[421.7,436.3,0.534],[381.5,460.7,0.533],[351.0,460.7,0.607],[401.0,449.8,0.422],[374.2,425.4,0.409],[387.6,421.7,0.436],[410.7,440.0,0.471],[433.9,446.1,0.474]],"hurt":[[430.0,441.8,0.453],[419.1,437.3,0.456],[430.0,430.9,0.463],[420.9,431.8,0.452],[415.5,440.9,0.458],[418.2,440.9,0.461]],"walk":[[446.2,442.5,0.48],[445.0,440.0,0.478],[500.0,440.0,0.473],[507.5,447.5,0.486],[473.8,447.5,0.52],[490.0,443.8,0.518],[487.5,443.8,0.5],[481.2,437.5,0.504],[451.2,445.0,0.471]]},"shard":{"attack":[[186.5,301.4,0.505],[193.0,335.4,0.465],[193.0,347.0,0.473],[177.1,326.7,0.466],[196.6,308.0,0.483],[212.5,266.0,0.47],[208.9,246.5,0.475],[200.2,276.9,0.467],[187.2,296.4,0.503],[186.5,300.7,0.505]],"hurt":[[197.0,301.3,0.529],[247.2,294.1,0.541],[271.3,286.3,0.524],[269.3,296.7,0.528],[236.1,303.9,0.519],[195.0,302.0,0.525]],"walk":[[179.2,302.0,0.519],[180.5,301.3,0.53],[195.0,294.1,0.514],[198.2,296.1,0.506],[201.5,291.5,0.501],[198.2,289.5,0.463],[196.9,299.3,0.443],[191.0,301.3,0.463],[183.8,302.0,0.478]]}};
if(/[?&]gifs(=|&|$)/.test(location.search)) for(const [t,A] of Object.entries(EFR)) for(const [a,L] of Object.entries(A)) L.forEach((_,i)=>loadSpr(`enemy_${t}_${a}${String(i+1).padStart(2,'0')}`));
const STAGES=[
  {name:'1-1 크리스탈 필드',waves:[[['shard',3]],[['shard',5]],[['shard',4],['archer',1]]]},
  {name:'1-2 브로큰 힐',waves:[[['shard',4],['archer',2]],[['brute',1],['shard',3]],[['shard',6],['archer',2]]]},
  {name:'1-3 보이드 게이트',waves:[[['shard',6],['archer',2]],[['brute',2],['archer',2]],[['shard',8],['brute',1],['archer',2]]]},
  {name:'1-4 보이드 타이탄',boss:{hp:320000,name:'보이드 타이탄'},waves:[[['shard',4]]]},
  {name:'2-1 블러드 문',waves:[[['shard',8],['archer',3]],[['brute',3]],[['shard',8],['brute',2],['archer',3]]]},
  {name:'2-2 루인 포트리스',waves:[[['archer',6]],[['brute',3],['shard',6]],[['shard',10],['brute',2],['archer',4]]]},
  {name:'2-3 스타폴',waves:[[['shard',10],['archer',4]],[['brute',4],['archer',3]],[['shard',12],['brute',3],['archer',4]]]},
  {name:'2-4 타이탄 리턴즈',boss:{hp:900000,name:'보이드 타이탄 리턴즈'},waves:[[['shard',6],['archer',2]]]},
];
// ============================================================ combat core
// the side-view stage drew these; the field shows its own numbers (kept for callers of the api)
function floatTxt(){}

function gainExp(n,x,y){
  const previousLevel=SV.lv, showLevelUp=G.mode==='surv'&&G.frame?.onLevelUp;
  SV.exp+=n; G.stats.exp+=n; if(x!=null) floatTxt(x,y-60,'+'+n+' EXP','#bfe6ff',22);
  while(SV.exp>=needExp(SV.lv)){ SV.exp-=needExp(SV.lv); SV.lv++; SV.sp++; G.hp=Math.min(maxHp(),G.hp+maxHp()*.3);
    if(!showLevelUp){
      const J=pl.j||joints(pl); add({k:'pillar',x:pl.x,w:120,life:.9,c:'#ffcf4a'}); ring(pl.x,GROUND,1200,'#ffcf4a',.6,{w:6,sy:.16});
      stamp('LEVEL UP',{x:.5,y:.3,size:.1,life:1.3,c:'#ffcf4a'}); SFX.rise(.5,.4);
      floatTxt(pl.x,J.hd[1]-80,'Lv '+SV.lv,'#ffcf4a',44);
    }
    for(const id of ORDER[SV.cls]) if(SK[id].lv===SV.lv){ toast('새 스킬 해금 · '+SK[id].name); autoEquip(id); } }
  if(showLevelUp&&SV.lv>previousLevel) showLevelUp(SV.lv);
  save();
}
function autoEquip(id){ const s=SK[id]; if(s.type==='skill'){ const i=SV.slots.indexOf(null); if(i>=0&&!SV.slots.includes(id)) SV.slots[i]=id; }
  else if(s.type==='ult'&&!SV.ult) SV.ult=id; save(); }

// ============================================================ skills
const done=()=>{ pl.target=IDLE(); pl.ps=12; };
// ============================================================ locomotion frames (ChatGPT GIF sets; any set not loaded falls back to the idle loop)
// run sword_gr02-11 loop · jump sword_gj03 rise, 04-08 airborne loop, 09-10 fall, 11 landing · hurt sword_gh02-08
const fr2=n=>String(n).padStart(2,'0');
const rangedClass=c=>c==='archer'||c==='gunner';
const rangedFrames=['a','b','c','d','e',...Array.from({length:10},(_,i)=>'gr'+fr2(i+2))];
const rangedSprite={wh:312,ax:204/512,ay:374/384,oy:0,rigid:true,version:'stick1'};
let rangedPose=null;
let impactBeat=null;
const cueBuffers=new Map(), cueLoads=new Set();
function warmCues(c){
  if(!AC||!rangedClass(c)) return;
  for(const key of c==='archer'?['sonic']:['lock','breach']){
    if(cueLoads.has(key)||cueBuffers.has(key)) continue;
    cueLoads.add(key);
    fetch('assets/ranged/'+key+'.mp3').then(r=>{
      if(!r.ok) throw new Error(r.status);
      return r.arrayBuffer();
    }).then(data=>AC.decodeAudioData(data)).then(buf=>cueBuffers.set(key,buf))
      .catch(()=>{}).finally(()=>cueLoads.delete(key));
  }
}
window.RangedHero={
  prepare(c){
    rangedPose=null;
    impactBeat=null;
    warmCues(c);
    G.sv?.CLS[c]?.preload?.();
    const sprites=GameCharacters.profiles[c]?.sprites;
    if(sprites) for(const [frame,src] of Object.entries(sprites)){
      const key=c+'_'+frame;
      if(!SPR[key]) loadSpr(key,{src,rigid:true});
    }
    if(!rangedClass(c)||SPR[c+'_a']) return;
    for(const frame of rangedFrames) loadSpr(c+'_'+frame,rangedSprite);
  },
  pose(name,seconds=.22){
    rangedPose={cls:pl.cls,name,start:RT,duration:Math.max(.02,seconds)};
    window.MK?.ranged?.(name);
  },
  impact(kind,duration){
    if(G.mode==='surv'&&pl.cls==='archer'&&!SV.opt?.calm) impactBeat={kind,start:RT,duration};
  },
  impactLevel(){
    if(!impactBeat||!lock||G.mode!=='surv'||pl.cls!=='archer'||SV.opt?.calm) return 0;
    const t=(RT-impactBeat.start)/impactBeat.duration;
    if(t>=1){ impactBeat=null; return 0; }
    return impactBeat.kind==='ink'?1:-.95*(1-t)*(1-t);
  },
  cue(key,{pan=0,gain=1,rate=1,length}={}){
    const buf=cueBuffers.get(key);
    if(!buf||!AC||AC.state!=='running') return false;
    const voice=AC.createBufferSource(), level=AC.createGain();
    voice.buffer=buf; voice.playbackRate.value=rate; level.gain.value=gain;
    voice.connect(level);
    const stereo=AC.createStereoPanner?.();
    if(stereo){ stereo.pan.value=clamp(pan,-1,1); level.connect(stereo); stereo.connect(master); }
    else level.connect(master);
    voice.onended=()=>{ voice.disconnect(); level.disconnect(); stereo?.disconnect(); };
    const now=AC.currentTime;
    voice.start(now);
    if(length>0&&length<buf.duration/rate){
      level.gain.setValueAtTime(gain,now+Math.max(0,length-.027));
      level.gain.linearRampToValueAtTime(0,now+length);
      voice.stop(now+length);
    }
    return true;
  }
};
const plFrame0=plFrame;
plFrame=function(){
  if(rangedPose&&rangedPose.cls===pl.cls&&G.mode==='surv'){
    const p=(RT-rangedPose.start)/rangedPose.duration;
    if(p>=0&&p<1){
      const f=rangedPose.name==='draw'?'c':rangedPose.name==='dash'?'gr05':p<.42?'b':p<.76?'d':'e';
      const s=spr(pl.cls+'_'+f); if(s) return s;
    }
  }
  if((G.mode==='play'||G.mode==='surv')&&!anim.seq&&G.pose){ const s=spr(pl.cls+'_'+G.pose); if(s) return s; } return plFrame0();
};
function locoPose(rdt,moving){
  if(G.landT>0){ G.landT-=rdt; return 'gj11'; }
  if(G.jz>0){ if(G.jv>350) return 'gj03'; if(G.jv>-350) return 'gj'+fr2(4+Math.floor(RT/.08)%5); return G.jv>-900?'gj09':'gj10'; }
  if(moving){ G.runT+=rdt; return 'gr'+fr2(2+Math.floor(G.runT/.08)%10); }
  G.runT=0; return null;
}
// ============================================================ stickman mode (the showcase's original skeleton figure instead of the painted frames)
// The painted sequences still run (same timing, hits and effects); each step maps its frame to a skeleton pose: wind-up, strike (trail/forward kick steps), recovery.
const STK=()=>{ if(G.frame)return true; if(rangedClass(pl.cls)||GameCharacters.profiles[pl.cls]?.sprites) return false; if(G.mode!=='surv') return SV.stick!==false; if(!SV.opt) SV.opt={}; if(SV.opt.stick===undefined) SV.opt.stick=true; return !!SV.opt.stick; };
const STICK={gs:'slash1',gm:'slash2',gw:'slash3',gu:'slash3',gt:'slashU',gp:'slash2',gk:'slash3',gc:'iaiDone'};
const plSprites0=plSprites; plSprites=function(){
  return STK()?null:plSprites0();
};
const plSeqNext0=plSeqNext; plSeqNext=function(){ plSeqNext0(); if(!STK()) return; const q=anim.seq;
  if(!q){ pl.target=IDLE(); pl.ps=12; return; }
  const st=q.steps[q.i], o=st[2]||{}, k=String(st[0]).replace(/\d+$/,''), p=q.i/Math.max(1,q.steps.length-1);
  if(k==='gh'){ pl.target=p<.5?'charge':IDLE(); pl.ps=30; return; }
  if(o.tr||(o.kick&&o.kick[0]>1)){ pl.target=STICK[k]||'slash3'; pl.ps=60; q.struck=true; }
  else if(!q.struck){ pl.target='iaiReady'; pl.ps=30; }
  else if(p>.7){ pl.target='sheath'; pl.ps=14; } };
// painted-pose afterimages (ultimates) become skeleton afterimages at the same spot
const add0=add; add=function(p){ if(STK()&&p&&p.k==='ghost'&&p.fr&&pl.j) return add0({k:'ghost',j:shiftJ(pl.j,(p.x??pl.x)-pl.x,0),life:p.life,c:p.c}); return add0(p); };
POSES.stWalk=clonePose(POSES.idle);
function stickLoco(rdt,moving){ if(anim.seq) return;
  if(G.jz>0){ pl.target='air'; pl.ps=20; return; }
  if(!moving){ pl.target=IDLE(); pl.ps=12; return; }
  const W=POSES.stWalk, a=.55*Math.sin(G.runT*11); W.t=.16; W.rl=[a,a*.4+.1]; W.ll=[-a,-a*.4+.1]; W.ra=[.35-a*.5,1.1]; W.la=[-.25+a*.5,.25];
  pl.target='stWalk'; pl.ps=22; }
function hurtAnim(){ if(anim.seq||!spr(pl.cls+'_gh02')) return;
  plSeq([['gh02',.05],['gh03',.08],['gh04',.06],['gh05',.06],['gh06',.05],['gh07',.05],['gh08',.04,{on:done}]]); }

// ============================================================ actions
// ============================================================ input
addEventListener('keydown',e=>{
  if(e.target instanceof Element&&e.target.closest('#rmenu .hero-model, #rmenu [data-outfit]')) return;
  e.stopImmediatePropagation();
  if(G.mode==='surv'&&G.survKey) G.survKey(e,true); },true);
addEventListener('keyup',e=>{ if(G.mode==='surv'&&G.survKey) G.survKey(e,false); },true);
addEventListener('blur',()=>{ G.keys={}; });
addEventListener('resize',()=>{ if(G.mode==='surv') return; touchCam(); pl.x=pl.home=VW*.62; });

// ============================================================ per-frame
update=function(rdt){ if(G.paused) return; update0(rdt); };

// ============================================================ drawing (world space, called where the engine draws its enemy)
drawHUD=function(){
  ctx.setTransform(1,0,0,1,0,0);
  const u=Math.max(H/900,Math.min(devicePixelRatio||1,RS)*.8);
  if(ov.lb>.01){ ctx.fillStyle='#000'; const b=H*.11*ov.lb; ctx.fillRect(0,0,W,b); ctx.fillRect(0,H-b,W,b); }
  if(combo>1){ const s=1+comboPop*.5, x=W-60*u, y=H*.36;
    ctx.save(); ctx.translate(x,y); ctx.scale(s,s); ctx.rotate(-.08); ctx.textAlign='right';
    ctx.font=`italic 900 ${86*u}px "Arial Black",Impact,sans-serif`; ctx.lineJoin='round'; ctx.lineWidth=10*u; ctx.strokeStyle='#000'; ctx.strokeText(combo,0,0);
    const g=ctx.createLinearGradient(0,-80*u,0,0); g.addColorStop(0,'#fff'); g.addColorStop(1,combo>30?'#ff2a4a':'#55ddff'); ctx.fillStyle=g; ctx.fillText(combo,0,0);
    ctx.font=`italic 900 ${26*u}px "Arial Black",sans-serif`; ctx.fillStyle='#fff'; ctx.strokeText('HITS',0,34*u); ctx.fillText('HITS',0,34*u); ctx.restore(); }
};

// ============================================================ stage flow
function toMenu(){ if(G.mode==='surv'&&G.survEnd) G.survEnd(); G.mode='menu'; G.paused=false; G.en=[]; G.proj=[]; G.mk=[]; lock=false; E.dead=true; anim.seq=null; done(); pl.x=VW*.3; pl.f=1;
  pl.x=pl.home=VW*.62; hudR.classList.remove('on'); resEl.classList.remove('on'); pauseEl.classList.remove('on'); menuRender(); menuEl.classList.add('on'); }
function setPause(p){ G.paused=p; pauseEl.classList.toggle('on',p); }

// ============================================================ DOM: menu, HUD, results
const css=document.createElement('style'); css.textContent=`
#hud,#cls,#start,#toast{display:none!important}
.rp{position:fixed;z-index:20;font-family:"Pretendard","Malgun Gothic",sans-serif;color:#fff;display:none}
.rp.on{display:flex}
.rp button{font:inherit;cursor:pointer;border:1px solid rgba(255,255,255,.3);background:rgba(20,14,34,.85);color:#fff;padding:8px 14px;border-radius:4px}
.rp button:hover{background:rgba(255,60,90,.35)}
.rp button:disabled{opacity:.35;cursor:default;background:rgba(20,14,34,.6)}
#rmenu{inset:0;background:linear-gradient(90deg,rgba(5,3,10,.92) 0%,rgba(5,3,10,.75) 46%,rgba(5,3,10,0) 70%);flex-direction:column;padding:4vh 4vw;box-sizing:border-box;overflow:auto}
#rmenu h1{margin:0;font:900 64px ${FONT_K};letter-spacing:.06em;color:#fff}
#rmenu .sub{color:#8f88a8;letter-spacing:.5em;font-size:11px;margin:4px 0 18px}
#rmenu .chars{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap}
#rmenu .ch{padding:8px 14px;border:1px solid rgba(255,255,255,.2);border-radius:4px;font-size:13px;color:#8f88a8}
#rmenu .ch.on{border-color:#ff3355;color:#fff;background:rgba(255,51,85,.18)}
#rmenu .me{font-size:14px;margin-bottom:10px;color:#e8dcff}
#rmenu .bar{width:min(420px,40vw);height:6px;background:rgba(255,255,255,.12);margin:6px 0 16px}
#rmenu .bar i{display:block;height:100%;background:linear-gradient(90deg,#55ddff,#b48cff)}
#rmenu .tabs{display:flex;gap:6px;margin-bottom:12px}
#rmenu .tabs button.on{background:rgba(255,51,85,.45);border-color:#ff3355}
#rmenu .stages{display:grid;grid-template-columns:repeat(2,minmax(160px,220px));gap:8px}
#rmenu .stages button{text-align:left;padding:12px 14px}
#rmenu .stages button small{display:block;color:#ffcf4a;font-size:11px;margin-top:3px}
#rmenu .skills{display:flex;flex-direction:column;gap:6px;max-width:min(640px,58vw)}
#rmenu .sk{display:grid;grid-template-columns:150px 1fr auto;gap:10px;align-items:center;padding:8px 10px;border:1px solid rgba(255,255,255,.12);border-radius:4px;background:rgba(15,10,26,.7)}
#rmenu .sk.lock{opacity:.4}
#rmenu .sk b{font:900 16px ${FONT_K}}
#rmenu .sk .t{font-size:10px;color:#ffcf4a;display:block}
#rmenu .sk .t.u{color:#ff6a85}
#rmenu .sk p{margin:0;font-size:12px;color:#b9b3d0;line-height:1.45}
#rmenu .sk .tmp{color:#8a84a8;font-size:10px}
#rmenu .sk .bt{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}
#rmenu .sk .bt button{padding:5px 8px;font-size:12px}
#rmenu .sk .bt button.on{background:#ff3355;border-color:#ff3355}
#rmenu .help{margin-top:18px;color:#8a84a8;font-size:12px;line-height:1.9}
#rmenu .help kbd{display:inline-block;padding:0 6px;border:1px solid #555;border-radius:3px;color:#ddd;font-size:11px;margin:0 2px}
#rhud{left:20px;top:16px;flex-direction:column;gap:6px;pointer-events:none;width:min(360px,40vw)}
#rhud .nm{font:900 17px ${FONT_K}}
#rhud .hb,#rhud .xb,#rhud .ub{height:12px;background:rgba(0,0,0,.6);border:1px solid rgba(255,255,255,.3)}
#rhud .xb{height:5px} #rhud .ub{height:8px}
#rhud .hb i,#rhud .xb i,#rhud .ub i{display:block;height:100%}
#rhud .hb{position:relative} #rhud .hb b{position:absolute;left:0;top:0;height:100%;background:#fff2b8} #rhud .hb i{position:relative;background:linear-gradient(90deg,#ff1d3d,#ff6a85)}
#rhud.low .hb{animation:lowb .7s infinite} @keyframes lowb{50%{box-shadow:0 0 12px #ff1d3d;border-color:#ff1d3d}}
#rlow{inset:0;z-index:15;pointer-events:none;box-shadow:inset 0 0 120px 30px rgba(255,0,30,.55);animation:lowp 1s infinite} @keyframes lowp{50%{opacity:.35}} #rhud .xb i{background:#55ddff} #rhud .ub i{background:#fff}
#rhud .ub.full{box-shadow:0 0 0 2px #fff}
#rhud .lb{font-size:11px;color:#cfc8e8}
#rbar{left:50%;bottom:18px;transform:translateX(-50%);gap:8px;pointer-events:none}
#rbar.on{display:flex}
.sl{position:relative;width:74px;height:74px;border:1px solid rgba(255,255,255,.3);border-radius:6px;background:rgba(10,6,20,.75);display:flex;align-items:center;justify-content:center;text-align:center;font:800 12px "Malgun Gothic",sans-serif;overflow:hidden;word-break:keep-all;line-height:1.15;padding:4px;box-sizing:border-box}
.sl kbd{position:absolute;left:4px;top:3px;font-size:10px;color:#000;background:#fff;border-radius:2px;padding:0 4px;font-weight:900}
.sl .cd{position:absolute;inset:0;background:rgba(0,0,0,.65);transform-origin:bottom;display:flex;align-items:center;justify-content:center;font-size:18px;color:#fff}
.sl.ult{border-color:rgba(255,255,255,.55)} .sl.ult.ready{border-color:#fff;box-shadow:0 0 0 2px #fff;--uc:#fff}
.sl.empty{opacity:.3}
#rres{inset:0;align-items:center;justify-content:center;background:rgba(0,0,0,.55)}
#rres .box,#rpause .box{background:rgba(12,8,22,.92);border:1px solid rgba(255,255,255,.2);padding:26px 34px;border-radius:6px;text-align:center;min-width:320px}
#rres h2{margin:0;font:900 54px ${FONT_K}} #rres h2.w{color:#ffcf4a} #rres h2.l{color:#ff4a5a}
#rres .st{display:flex;gap:16px;justify-content:center;margin:14px 0;font-size:13px;color:#b9b3d0} #rres .st b{color:#fff}
#rres .lv{color:#55ddff;margin-bottom:16px} #rres .row,#rpause .row{display:flex;gap:8px;justify-content:center}
#rpause{inset:0;align-items:center;justify-content:center;background:rgba(0,0,0,.5)}
#rtoast{left:50%;top:22%;transform:translateX(-50%);flex-direction:column;gap:6px;align-items:center;pointer-events:none}
#rtoast div{background:rgba(0,0,0,.7);border:1px solid #ffcf4a;color:#ffe9a0;padding:8px 16px;border-radius:18px;font-size:14px;animation:rtf 2.6s forwards}
@keyframes rtf{0%{opacity:0;transform:translateY(8px)}10%,80%{opacity:1;transform:none}100%{opacity:0}}`;
document.head.appendChild(css);
const mk=(id)=>{ const d=document.createElement('div'); d.id=id; d.className='rp'; document.body.appendChild(d); return d; };
const lowEl=mk('rlow'), menuEl=mk('rmenu'), hudR=mk('rhud'), barEl=mk('rbar'), resEl=mk('rres'), pauseEl=mk('rpause'), toastEl=mk('rtoast'); toastEl.classList.add('on');
hudR.innerHTML='<div class="nm"></div><div class="hb"><b></b><i></i></div><div class="xb"><i></i></div><div class="lb">궁극기 게이지</div><div class="ub"><i></i></div>';
pauseEl.innerHTML='<div class="box"><h2 style="margin:0 0 16px;font:900 36px '+FONT_K+'">일시정지</h2><div class="row"><button data-p="go">계속</button><button data-p="quit">포기하고 메뉴로</button></div></div>';
pauseEl.querySelector('[data-p=go]').onclick=()=>setPause(false);
pauseEl.querySelector('[data-p=quit]').onclick=()=>toMenu();
function toast(t,host=toastEl){ const d=document.createElement(host===toastEl?'div':'span'); d.textContent=t; host.appendChild(d); setTimeout(()=>d.remove(),2700); }

let tab='stage';
function menuRender(){ if(G.menuOverride) return G.menuOverride(menuEl);
  const need=needExp(SV.lv), ids=ORDER[SV.cls];
  let h=`<h1>참광</h1><div class="sub">CHAMGWANG · RPG</div>
  <button data-stick style="margin-bottom:10px;align-self:flex-start">졸라맨 모드: ${STK()?'켜짐':'꺼짐'}</button>
  <div class="chars"><span class="ch on">소드맨</span><span class="ch">메이지 · 준비 중</span><span class="ch">파이터 · 준비 중</span><span class="ch">샤먼 · 준비 중</span><span class="ch">파이로 · 준비 중</span></div>
  <div class="me">소드맨 · Lv ${SV.lv} · 스킬 포인트 ${SV.sp} · HP ${maxHp()}</div><div class="bar"><i style="width:${SV.exp/need*100}%"></i></div>
  <div class="tabs"><button data-t="stage" class="${tab==='stage'?'on':''}">스테이지</button><button data-t="skill" class="${tab==='skill'?'on':''}">스킬 · 장착</button></div>`;
  if(tab==='stage'){ h+='<div class="stages">'+STAGES.map((s,i)=>`<button data-s="${i}" ${i>SV.clear?'disabled':''}>${s.name}<small>${i<SV.clear?'클리어':i===SV.clear?'도전 가능':'잠김'}${s.boss?' · 보스':''}</small></button>`).join('')+'</div>'; }
  else { h+='<div class="skills">'+ids.map(id=>{ const s=SK[id], un=unlocked(id), lvl=sLv(id);
      let bt='';
      if(un&&s.type==='skill'){ bt+=SLOT_KEYS.map((k,i)=>`<button data-eq="${id}" data-i="${i}" class="${SV.slots[i]===id?'on':''}">${k}</button>`).join(''); }
      if(un&&s.type==='ult') bt+=`<button data-ult="${id}" class="${SV.ult===id?'on':''}">${SV.ult===id?'장착 중':'장착'}</button>`;
      if(un&&s.type!=='ult') bt+=`<button data-up="${id}" ${SV.sp<1||lvl>=MAXSL?'disabled':''}>강화 ${lvl}/${MAXSL}</button>`;
      const tag=s.type==='ult'?'<span class="t u">궁극기 · O</span>':s.type==='basic'?'<span class="t">평타 · J</span>':`<span class="t">스킬 · 쿨 ${cdOf(id).toFixed(1)}초</span>`;
      return `<div class="sk ${un?'':'lock'}"><div><b>${s.name}</b>${tag}</div><p>${un?s.desc:'Lv '+s.lv+'에 해금'}${s.tmp?' <span class="tmp">(임시 동작 그림)</span>':''}</p><div class="bt">${bt}</div></div>`; }).join('')+'</div>'; }
  h+=`<div class="help"><kbd>A</kbd><kbd>D</kbd> 또는 방향키 이동 · <kbd>Space</kbd> 점프 · <kbd>Shift</kbd> 회피 · <kbd>J</kbd> 평타 · <kbd>K</kbd><kbd>L</kbd><kbd>U</kbd><kbd>I</kbd> 스킬 · <kbd>O</kbd> 궁극기 · <kbd>Esc</kbd> 일시정지</div>`;
  menuEl.innerHTML=h; if(G.survMenu) G.survMenu(menuEl,tab);
  menuEl.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{ tab=b.dataset.t; menuRender(); });
  menuEl.querySelector('[data-stick]').onclick=()=>{ SV.stick=!STK(); save(); pl.target=IDLE(); menuRender(); };
  menuEl.querySelectorAll('[data-eq]').forEach(b=>b.onclick=()=>{ const id=b.dataset.eq, i=+b.dataset.i, j=SV.slots.indexOf(id);
    if(SV.slots[i]===id) SV.slots[i]=null; else { if(j>=0) SV.slots[j]=SV.slots[i]; SV.slots[i]=id; } save(); menuRender(); });
  menuEl.querySelectorAll('[data-ult]').forEach(b=>b.onclick=()=>{ SV.ult=b.dataset.ult; save(); menuRender(); });
  menuEl.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{ const id=b.dataset.up; if(SV.sp<1||sLv(id)>=MAXSL) return; SV.sp--; SV.sl[id]=sLv(id)+1; save(); menuRender(); });
}
// ============================================================ touch (phones): move pad on the left, the skill bar turns into buttons on the right
function isTouch(){ return document.body.classList.contains('touch'); }
function enableTouch(){ if(isTouch()) return; document.body.classList.add('touch'); touchCam(); }
function touchCam(){ if(!isTouch()||PORTRAIT) return; CY=VH/2+190; if(!lock&&cam.ft<=0){ cam.y=cam.fy=CY; } }
const tcss=document.createElement('style'); tcss.textContent=`
html,body{touch-action:none;-webkit-tap-highlight-color:transparent}
#rmenu{touch-action:pan-y}
body.touch .rp{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#rpad{left:max(16px,env(safe-area-inset-left));bottom:16px;width:200px;height:112px;border-radius:56px;background:rgba(10,6,20,.45);border:1px solid rgba(255,255,255,.25);align-items:center;justify-content:center;touch-action:none}
#rpad i{width:72px;height:72px;border-radius:50%;background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.55);pointer-events:none}
#rpad i::before,#rpad i::after{content:'◀';position:absolute;left:-46px;top:50%;transform:translateY(-50%);color:rgba(255,255,255,.45);font-size:18px}
#rpad i{position:relative} #rpad i::after{content:'▶';left:auto;right:-46px}
#rpbt{right:max(14px,env(safe-area-inset-right));top:12px;width:46px;height:46px;border-radius:12px;background:rgba(10,6,20,.6);border:1px solid rgba(255,255,255,.35);align-items:center;justify-content:center;font-size:15px;touch-action:none}
#rrot{inset:0;z-index:60;background:#05030a;align-items:center;justify-content:center;font:800 18px "Malgun Gothic",sans-serif;text-align:center;padding:20px}
@media (orientation:portrait){ body.touch #rrot{display:flex} }
body.touch #rbar{left:auto;right:max(12px,env(safe-area-inset-right));bottom:12px;transform:none;pointer-events:auto;touch-action:none;display:none;gap:7px;
  grid-template-columns:repeat(4,60px) 84px;grid-template-rows:60px 60px;grid-template-areas:"s0 s1 ult jump basic" "s2 s3 . dodge basic"}
body.touch #rbar.on{display:grid} body.touch.cine #rbar{display:none}
body.touch .sl{width:auto;height:auto;font-size:11px;border-radius:12px;background:rgba(10,6,20,.38)}
body.touch .sl kbd{display:none}
body.touch .sl.press{background:rgba(255,60,90,.45)}
body.touch .sl[data-a="0"]{grid-area:s0} body.touch .sl[data-a="1"]{grid-area:s1} body.touch .sl[data-a="2"]{grid-area:s2} body.touch .sl[data-a="3"]{grid-area:s3}
body.touch .sl[data-a=ult]{grid-area:ult} body.touch .sl[data-a=jump]{grid-area:jump} body.touch .sl[data-a=dodge]{grid-area:dodge}
body.touch .sl[data-a=basic]{grid-area:basic;height:84px;align-self:center;font-size:15px;border-color:rgba(255,255,255,.6)}
body.touch .sl.tb{background:rgba(40,30,70,.42)}
body.touch #rmenu .help{display:none}
body.touch #rhud{width:min(280px,32vw);gap:4px} body.touch #rhud .hb{height:9px} body.touch #rhud .nm{font-size:14px} body.touch #rhud .lb{display:none}
@media (max-height:520px){ #rmenu{padding:3vh 3vw} #rmenu h1{font-size:38px} #rmenu .sub{margin:2px 0 8px} #rmenu .chars{margin-bottom:8px} #rmenu .ch{padding:5px 10px;font-size:12px}
  #rmenu .bar{margin:4px 0 8px} #rmenu .me{margin-bottom:6px} #rmenu .stages{grid-template-columns:repeat(4,minmax(120px,180px))} #rmenu .stages button{padding:9px 10px;font-size:13px}
  #rmenu .skills{max-width:min(760px,92vw)} #rmenu .sk{grid-template-columns:110px 1fr auto;padding:6px 8px} #rmenu .sk .bt button{padding:8px 10px}
  #rhud{top:10px;left:14px} #rres .box,#rpause .box{padding:16px 22px} #rres h2{font-size:38px} }`;
document.head.appendChild(tcss);
const rotEl=mk('rrot');
rotEl.textContent='휴대폰을 가로로 돌려 주세요';
// phones: go fullscreen and landscape when a stage starts (browsers that refuse just keep the page as it is)
menuEl.addEventListener('click',e=>{ if(!isTouch()||!e.target.closest('[data-s]')) return; const d=document.documentElement;
  if(!document.fullscreenElement&&d.requestFullscreen) d.requestFullscreen().then(()=>screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})).catch(()=>{}); },true);
// iOS Safari ignores user-scalable=no: rapid taps zoom and pinches zoom, so swallow those gestures (menu scrolling still works)
let lastTap=0;
document.addEventListener('touchend',e=>{ const n=performance.now(); if(n-lastTap<350&&!e.target.closest('#rmenu,dialog[open]')) e.preventDefault(); lastTap=n; },{passive:false});
document.addEventListener('touchstart',e=>{ if(e.touches.length>1&&!e.target.closest('[data-a],#rpad')) e.preventDefault(); },{passive:false});
['gesturestart','gesturechange','dblclick'].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
if(matchMedia('(pointer:coarse)').matches) enableTouch();
addEventListener('touchstart',enableTouch,{passive:true});

// ============================================================ boot
// survival mode (surv.js) works on the same save, levels and skill table
G.api={get SV(){ return SV; },SK,ORDER,SLOT_KEYS,save,mul,cdOf,maxHp,needExp,gainExp,unlocked,sLv,stickLoco,STK,toMenu,menuRender,setPause,toast,floatTxt,EFR,ET,menuEl,isTouch,fr2,swapClass,locoPose,hurtAnim};
const linkedClass=location.hash.slice(1);
if(linkedClass==='assassin'||rangedClass(linkedClass)){
  swapClass(linkedClass);
  history.replaceState(history.state,'',location.pathname+location.search);
}
// Content packs register after the combat modules. Keep their saved class intact until then.
started=true; setClass(Object.hasOwn(CLASSES,SV.cls)?SV.cls:'sword',true); E.dead=true; E.respawn=1e9; pl.x=pl.home=VW*.62;
function openMenu(){
  G.contentPending=false;
  const route=new URLSearchParams(location.search);
  if(route.has('sim')&&!route.has('frame')&&G.hub&&G.survStart){
    pendingSave=false;
    const chapter=Math.min(G.hub.ZONES.length-1,SV.chClear||0);
    G.survStart(chapter,{practice:true,linked:true});
    return;
  }
  if(pendingSave){ pendingSave=false; save(); }
  menuEl.classList.add('on');
}
function contentError(error){
  console.error('콘텐츠를 불러오지 못했습니다.',error);
  const notice=document.createElement('div');
  notice.id='content-error'; notice.setAttribute('role','alert');
  notice.textContent='콘텐츠를 불러오지 못했습니다. '+error.message;
  const retry=document.createElement('button');
  retry.textContent='다시 불러오기'; retry.onclick=()=>location.reload();
  notice.append(retry); document.body.append(notice);
}
{ const s=document.createElement('script'); s.src='surv.js?v=64';
  s.onload=()=>G.contentReady?G.contentReady.then(openMenu,contentError):contentError(new Error('surv.js'));
  s.onerror=()=>{
    if(typeof GAME_CONTENT_PACKS==='undefined'||GAME_CONTENT_PACKS.length) return contentError(new Error('surv.js'));
    menuRender(); openMenu();
  };
  document.body.appendChild(s); }
})();
