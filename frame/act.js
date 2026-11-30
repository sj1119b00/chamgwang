// 행동 단추: 대시 단추 곁에 고정된 둥근 단추 하나. 가까이에 말을 걸 사람·누를 것(spots.js의 지점)이 있으면 '대화'·'이동'·'조사',
// 사냥터의 보급 상자·회복 물건·기록 단말이 가까우면 '줍기'·'열기'·'읽기'가 뜬다. 누르면 지점은 E 키와 같고(spots.js use),
// 줍는 것은 영웅이 그 자리까지 걸어간다(dun.js·surv.js가 닿으면 열고 줍는다). 조이스틱을 잡으면 걸어가기를 멈춘다.
// 순수 부분(pickNear, label)은 node 시험(frame/test/act.test.js)에서도 불러 쓴다. 브라우저에서는 boot.js가 minimap 다음에 붙인다
(function(){
'use strict';
// 줍기 단추가 뜨는 거리(바닥 거리, 월드 단위)
const PICK_R=360;
// 가장 가까운 주울 것. list: [{x,y,kind}], fsy: 바닥 납작 비율. 없으면 null
function pickNear(list,x,y,fsy,r=PICK_R){ let best=null,bd=Infinity;
  for(const p of list){ const d=Math.hypot(p.x-x,(p.y-y)/fsy); if(d<=r&&d<bd){ bd=d; best=p; } }
  return best; }
// 단추 글: 지점 종류(npc·portal·trace·mark), 지점의 act, 주울 것 종류(chest·item·log)
function label(o){
  if(o.pick) return {chest:'열기',log:'읽기'}[o.pick]||'줍기';
  if(o.kind==='npc') return '대화';
  if(o.kind==='portal'||/^portal:/.test(o.act||'')) return '이동';
  return '조사';
}
const A={pickNear,label,PICK_R};
if(typeof module!=='undefined') module.exports=A;
if(typeof window==='undefined'||!window.RPG||!window.PF) return;

const G=RPG, PF=window.PF, V=G.sv.V, FSY=G.sv.FSY;
const btn=document.createElement('button');
btn.type='button'; btn.id='pfact'; btn.innerHTML='<b></b><small></small>';
document.getElementById('pfui').appendChild(btn);
const word=btn.querySelector('b'), what=btn.querySelector('small');
const css=document.createElement('style'); css.id='pfactcss'; css.textContent=`
#pfact{position:absolute;left:0;top:0;width:60px;height:60px;display:none;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:0;
  border-radius:50%;border:2px solid #EBA74E;background:rgba(10,16,18,.8);color:#fff;pointer-events:auto;cursor:pointer;touch-action:none;
  -webkit-tap-highlight-color:transparent;box-shadow:0 0 12px #EBA74E99;font-family:"Noto Sans KR","Malgun Gothic",sans-serif;overflow:hidden}
#pfact.on{display:flex}
#pfact b{font:900 14px/1.1 "Malgun Gothic",sans-serif;text-shadow:0 1px 2px #000}
#pfact small{max-width:54px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:700 9px/1.1 "Malgun Gothic",sans-serif;color:#f3dcb6}
#pfact:active{transform:scale(.93)}
body.cine #pfact{display:none}`;
document.head.appendChild(css);

// 사냥터(dun.js 지도)의 주울 것: 열지 않은 상자, 읽지 않은 기록 단말, 떨어진 회복·자석 물건
function pickables(){
  const M=G.dun?.M, L=[];
  if(!M||G.mode!=='surv') return L;
  const apart=p=>G.dun.separateLevels?.(pl,p);
  for(const c of M.chests||[]) if(!c.open&&!apart(c)) L.push({x:c.x,y:c.y,kind:'chest',near:110,ref:c});
  for(const l of M.logs||[]) if(!l.read&&!apart(l)) L.push({x:l.x,y:l.y,kind:'log',near:150,ref:l});
  for(const it of V.items||[]) if(!apart(it)) L.push({x:it.x,y:it.y,kind:'item',near:60,ref:it});
  return L;
}
// 걸어가는 중인 곳(주운 뒤·조이스틱을 잡으면·2.5초가 지나면 그친다)
let walk=null;
function stillThere(p){ const r=p.ref; return p.kind==='spot'?PF.spots.list.includes(r):p.kind==='chest'?!r.open:p.kind==='log'?!r.read:V.items.includes(r); }
const hidden=()=>G.mode!=='surv'||G.paused||lock||!!PF.win?.cur||!!PF.story?.cur||!!PF.story?.busy?.()||!!PF.road?.listOpen||document.body.classList.contains('cine');
let cur=null, key='';
function choose(){
  if(hidden()) return null;
  const s=PF.spots.act;
  if(s) return {spot:s,text:label(s),name:s.label};
  const p=pickNear(pickables(),pl.x,pl.gy,FSY);
  return p?{pick:p,text:label({pick:p.kind}),name:{chest:'보급 상자',log:'기록 단말',item:p.ref.k==='heal'?'회복':'자석'}[p.kind]}:null;
}
// 자리: 대시 단추 위, 막히면 왼쪽, 그도 막히면 왼쪽 위. 단추·스킬 막대·미니맵을 피한다. 자리는 화면 크기·단추 배치가 바뀔 때만 다시 잰다
let spot=null, spotKey='';
function place(){
  const d=document.querySelector('#shud .dsh'), dr=d&&getComputedStyle(d).display!=='none'?d.getBoundingClientRect():null;
  const busy=[...document.querySelectorAll('#shud .ul button,#shud .sk,#shud .pz,#pfminimap,#pfquest.on,#pfui .pf-ico')].map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height);
  const S=60, gap=12, cx=dr?dr.left+dr.width/2:innerWidth-14-S/2-(document.body.classList.contains('pf-field')?96:4), top=dr?dr.top:innerHeight-16-66;
  const tries=[[cx-S/2,top-gap-S],[cx-(dr?dr.width/2:33)-gap-S,top+((dr?dr.height:66)-S)/2],[cx-(dr?dr.width/2:33)-gap-S,top-gap-S]];
  const free=([x,y])=>x>=4&&y>=4&&x+S<=innerWidth-4&&y+S<=innerHeight-4&&!busy.some(r=>x<r.right+4&&x+S>r.left-4&&y<r.bottom+4&&y+S>r.top-4);
  const [x,y]=tries.find(free)||tries[0];
  btn.style.left=Math.round(x)+'px'; btn.style.top=Math.round(y)+'px';
}
function tick(){
  if(walk&&(hidden()||!stillThere(walk.p)||RT>walk.until||V.joy&&V.joy.id!==-7)){ if(V.joy&&V.joy.id===-7) V.joy=null; walk=null; }
  const c=choose();
  cur=c;
  if(!c){ if(btn.classList.contains('on')) btn.classList.remove('on'); key=''; return; }
  const k=c.text+'|'+c.name;
  if(k!==key){ key=k; word.textContent=c.text; what.textContent=c.name||''; }
  if(!btn.classList.contains('on')){ btn.classList.add('on'); spotKey=''; }
  const layout=innerWidth+'x'+innerHeight+'|'+document.body.className+'|'+document.querySelectorAll('#shud .ul button').length;
  if(layout!==spotKey){ spotKey=layout; place(); }
}
// 걸어가기: 조이스틱 입력(V.joy, 진짜 누르기와 겹치지 않는 id -7)을 매 화면 그 자리 쪽으로 넣는다. 그래서 벽·소품 충돌은 걸을 때와 같다
const u0=update; update=function(rdt){
  if(walk&&G.mode==='surv'&&!G.paused){ const p=walk.p, dx=p.x-pl.x, dy=p.y-pl.gy, l=Math.hypot(dx,dy/FSY);
    // 지점(이름표를 눌러 걸어가는 NPC 등)은 누를 수 있는 거리에 들면 멈추고 바로 말을 건다
    if(p.kind==='spot'&&PF.spots.act===p.ref){ if(V.joy?.id===-7) V.joy=null; walk=null; PF.spots.useAct(); }
    else if(l<p.near*.6||!stillThere(p)){ if(V.joy?.id===-7) V.joy=null; walk=null; }
    else if(!V.joy||V.joy.id===-7) V.joy={id:-7,x0:0,y0:0,dx:dx/Math.hypot(dx,dy)*50,dy:dy/Math.hypot(dx,dy)*50}; }
  u0(rdt); tick(); };
function press(){
  const c=cur; if(!c) return;
  if(c.spot){ PF.spots.useAct(); return; }
  walk={p:c.pick,until:RT+2.5};
}
btn.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); press(); });
// 화면에 그린 이름표(spots.js가 s.tagBox에 남긴 CSS px 자리)를 누르면: 가까우면 바로 말을 걸고, 멀면 그 지점까지 걸어가 말을 건다.
// 이름표는 그림이라 예전에는 눌러도 아무 일이 없었다(버튼처럼 보이는데 눌리지 않음)
addEventListener('pointerdown',e=>{
  if(e.button>0||hidden()||PF.story?.inConversation?.()||e.target?.closest?.('button,dialog,#rmenu,#pfminimap')) return;
  const s=PF.spots.list.find(q=>q.tagBox&&q.label&&q.kind!=='road'&&e.clientX>=q.tagBox[0]-6&&e.clientX<=q.tagBox[2]+6&&e.clientY>=q.tagBox[1]-6&&e.clientY<=q.tagBox[3]+6);
  if(!s) return;
  e.preventDefault(); e.stopPropagation();
  if(PF.spots.act===s){ PF.spots.useAct(); return; }
  walk={p:{x:s.x,y:s.y,kind:'spot',near:s.r||170,ref:s},until:RT+5};
},true);
btn.addEventListener('click',e=>e.stopPropagation());
addEventListener('resize',()=>{ spotKey=''; });
PF.act={get cur(){ return cur; },get walking(){ return !!walk; },press};
})();
