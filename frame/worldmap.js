// 이어진 전체 지도(지도 창의 '전체 지도' 탭): 마을 기지 → 구역 마을 → 사냥터·왕의 방 → 다음 구역… 실제 장소 지도들을 길 끝끼리 이은 한 장.
// 배치는 frame/maps/world-layout.js, 장소 한 판의 그림은 구역 지도와 같은 map.paintPlan(바닥 사진·길·건물·지형·왕의 방)이다.
// 멀리서는 장소마다 미리 그린 작은 그림을, 가까이서는 그 자리에서 실제 평면도를 그린다(확대할수록 정밀). 지금 있는 장소는 살아 있는 지도(3D 사냥터는 측량 그림)로 그린다.
// 확대·이동은 지도가 있는 곳(들어갈 수 있는 장소의 경계) 안으로만. 아직 못 가는 구역은 어둡게 '???'로 가린다.
// 내 위치(고리·화살표)·메인 목표·지금 장소의 표식은 구역 지도와 같은 모양(DOM 표식). boot.js가 map 다음에 붙인다
(function(){
'use strict';
const PF=window.PF, G=window.RPG, WL=PF.worldLayout;
// CHIPS: 위쪽 구역 단추 줄의 높이(그 아래로 열이 들어오게)
const PAD=14, MAX_SCALE=.16, LOD_PX=320, THUMB=360, CHIPS=34;
const el=(tag,cls,txt)=>{ const n=document.createElement(tag); if(cls) n.className=cls; if(txt!=null) n.textContent=txt; return n; };
const story=()=>PF.save.data.story;
const zoneName=z=>G.hub.ZONES[z]?.name||'남부 관제시설';
const prefix=z=>G.hub.ZONES[z]?G.hub.ZONES[z].no+'구역':'';
// ---- 배치(한 번만): 장소마다 그릴 판(area 모양: room 또는 사냥터 지도 자료)과 이름
let L=null;
const compiled=new Map();
function fieldData(z){ if(!compiled.has(z)){ const c=PF.regionMaps.field(PF.regionMaps.number(z),0,0), e=c.roads.at(-2);
  const M={regional:c,B:c.B,roads:c.roads,arena:c.arena,props:[],nodes:c.nodes,chests:[],logs:[],Z:{no:c.no},
    plazas:[{x:0,y:0,r:900,k:'start'},...c.nodes.map(n=>({x:n.x,y:n.y,r:760,k:'node'}))]};
  compiled.set(z,{c,M,entry:{x:e[2],y:e[3]}}); } return compiled.get(z); }
function build(){
  if(L) return L;
  const ds=[];
  for(let z=0;z<PF.field.COUNT;z++){ const v=PF.village.definition(z), f=fieldData(z); ds.push({zone:z,village:v,field:{B:f.c.B,entry:f.entry,arena:f.c.arena}}); }
  L=WL.layout(PF.TOWN,ds);
  for(const p of L.places){
    if(p.kind==='town') Object.assign(p,{a:{room:PF.TOWN,B:p.B,place:'town',zone:'town'},name:'마을 기지'});
    else if(p.kind==='village'){ const room=PF.village.definition(p.zone); Object.assign(p,{a:{room,B:p.B,place:'village',zone:p.zone},name:room.name}); }
    else { const f=fieldData(p.zone), no=PF.regionMaps.number(p.zone);
      Object.assign(p,{a:{field:true,M:f.M,B:p.B,place:'field',zone:p.zone},name:PF.regionMaps.read(no,'field')?.name||'사냥터',arena:f.c.arena,king:PF.regionMaps.read(no,'boss')?.name||'왕의 방'}); }
  }
  return L;
}
// 장소의 상태: open(갈 수 있음) · cleared(제압) · locked(아직 못 감). 마을 기지는 늘 open. seen: 들른 곳
function state(p){ if(p.zone==='town') return 'open'; return PF.field.state(story().cleared||0,p.zone); }
const seen=p=>p.zone==='town'||!!story().visited?.['z'+p.zone]||state(p)==='cleared';
// 지금 있는 장소와 그 장소 좌표 → 전체 좌표 옮김(사냥터는 실제 지도의 시작점이 지도 자료의 원점이다)
function here(){
  const a=PF.map.area(); if(!a) return null;
  const id=a.place==='town'?'town':a.place==='village'?'v'+a.zone:a.field?'z'+a.zone:null;
  const p=id&&build().places.find(q=>q.id===id); if(!p) return null;
  const O=a.field?a.M.regional?.sites?.O||a.start:{x:0,y:0};
  return {p,a,dx:p.ox-O.x,dy:p.oy-O.y};
}
// ---- 그리기
let board=null, cv=null, g=null, pins=null, opts=null, view=null, frame=0, W=0, H=0;
const thumbs=new Map();
let artRev=0;
function thumb(p){
  // 그림이 하나씩 도착할 때마다(artRev) 다시 그리되, 0.5초에 한 번까지만(도착이 몰리면 작은 그림을 계속 새로 그리지 않게)
  const t=thumbs.get(p.id); if(t&&(t.rev===artRev||performance.now()-t.at<500)){ if(t.rev!==artRev) repaint(); return t.c; }
  const w=p.B.r-p.B.l, h=p.B.b-p.B.t, k=THUMB/Math.max(w,h), c=t?.c||document.createElement('canvas');
  c.width=Math.ceil(w*k); c.height=Math.ceil(h*k); const x=c.getContext('2d');
  x.setTransform(k,0,0,k,-p.B.l*k,-p.B.t*k); try{ PF.map.paintPlan(x,p.a,k); }catch(e){ console.error('frame/worldmap.js: 장소 그림',p.id,e); }
  thumbs.set(p.id,{c,rev:artRev,at:performance.now()}); return c;
}
// 화면 배율: 전체가 들어오는 배율 × k. 가운데는 지도가 있는 곳(열린 장소의 경계) 안으로 붙잡는다
function fitScale(){ const B=build().bounds; return Math.min((W-PAD*2)/(B.r-B.l),(H-PAD*2-CHIPS)/(B.b-B.t)); }
const kMax=()=>Math.max(1,MAX_SCALE/fitScale());
function shown(){ return build().places.filter(p=>state(p)!=='locked'); }
function clampView(){
  const B=build().bounds; view.k=Math.max(1,Math.min(kMax(),view.k));
  if(view.k<=1.001){ view.cx=(B.l+B.r)/2; view.cy=(B.t+B.b)/2-CHIPS/2/fitScale(); return; }
  const s=fitScale()*view.k, hw=W/2/s, hh=H/2/s;
  // 열린 장소들의 경계 안쪽(화면 반 폭까지 넉넉히)으로. 전체 경계도 넘지 않는다
  const q=WL.snap(shown().map(p=>p.rect),view.cx,view.cy,Math.min(hw,hh)*.5);
  view.cx=Math.max(B.l+Math.min(hw,(B.r-B.l)/2),Math.min(B.r-Math.min(hw,(B.r-B.l)/2),q.x));
  view.cy=Math.max(B.t+Math.min(hh,(B.b-B.t)/2),Math.min(B.b-Math.min(hh,(B.b-B.t)/2),q.y));
}
const tr=()=>{ const s=fitScale()*view.k; return {s,ox:W/2-view.cx*s,oy:H/2-view.cy*s}; };
function paint(){
  frame=0; if(!board||!g) return;
  const lay=build(), t=tr(), s=t.s, cur=here(), d=Math.min(devicePixelRatio||1,2);
  g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,W,H);
  g.fillStyle='#0b171c'; g.fillRect(0,0,W,H);
  g.setTransform(d*s,0,0,d*s,d*t.ox,d*t.oy);
  const vis=r=>r.r*s+t.ox>-40&&r.l*s+t.ox<W+40&&r.b*s+t.oy>-40&&r.t*s+t.oy<H+40;
  // 길(장소 사이): 열린 쪽 길은 장소 사이 길, 귀환 터널은 점선
  g.lineJoin='round'; g.lineCap='round';
  for(const k of lay.links){
    const a=lay.places.find(p=>p.id===k.from), b=lay.places.find(p=>p.id===k.to), off=state(a)==='locked'||state(b)==='locked';
    g.beginPath(); k.pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    if(k.kind==='tunnel'){ g.setLineDash([10/s,8/s]); g.strokeStyle=off?'#2c3a3c':'#8f78b8'; g.lineWidth=Math.max(120,2/s); g.stroke(); g.setLineDash([]); continue; }
    g.strokeStyle=off?'#24302f':'#7d8f86'; g.lineWidth=Math.max(520,7/s); g.stroke();
    g.strokeStyle=off?'#18211f':'#3c4d4b'; g.lineWidth=Math.max(380,4.5/s); g.stroke();
    if(!off){ const dash=Math.max(200,8/s); g.setLineDash([dash,dash]); g.strokeStyle='#c9b97b'; g.lineWidth=Math.max(40,1/s); g.stroke(); g.setLineDash([]); }
  }
  // 장소: 멀면 작은 그림, 가까우면 실제 평면도. 지금 장소는 살아 있는 지도
  for(const p of lay.places){
    if(!vis(p.rect)) continue;
    const st=state(p), wpx=(p.rect.r-p.rect.l)*s;
    g.save(); g.beginPath(); g.rect(p.rect.l,p.rect.t,p.rect.r-p.rect.l,p.rect.b-p.rect.t); g.clip();
    if(st==='locked'){ g.fillStyle='#111c20'; g.fillRect(p.rect.l,p.rect.t,p.rect.r-p.rect.l,p.rect.b-p.rect.t); }
    else if(cur&&cur.p===p){
      g.translate(cur.dx,cur.dy);
      const a=cur.a, native=a.field&&a.M?.terrainVisible;
      if(native){ const im=PF.map.terrain(a); g.drawImage(im,a.B.l,a.B.t,a.B.r-a.B.l,a.B.b-a.B.t); }
      else PF.map.paintPlan(g,a,s);
    }
    else if(wpx<LOD_PX) g.drawImage(thumb(p),p.rect.l,p.rect.t,p.rect.r-p.rect.l,p.rect.b-p.rect.t);
    else { g.translate(p.ox,p.oy); PF.map.paintPlan(g,p.a,s); }
    g.restore();
    if(st!=='locked'&&!seen(p)){ g.fillStyle='rgba(8,16,20,.55)'; g.fillRect(p.rect.l,p.rect.t,p.rect.r-p.rect.l,p.rect.b-p.rect.t); }
    // 고른 구역·메인 목표 구역 테두리
    const zid=p.zone==='town'?'town':'z'+p.zone;
    g.lineWidth=Math.max(30,(zid===opts.selection?2.4:1)/s);
    g.strokeStyle=zid===opts.selection?'#c1f4ef':zid===opts.goal?'#efb45f':'#46636a';
    g.strokeRect(p.rect.l,p.rect.t,p.rect.r-p.rect.l,p.rect.b-p.rect.t);
  }
  // 글: 화면 픽셀 크기로. 구역 이름은 열 위, 장소 이름은 가까울 때, 왕의 방은 그 자리
  g.setTransform(d,0,0,d,0,0);
  const P=(x,y)=>[x*s+t.ox,y*s+t.oy];
  const text=(str,x,y,size,color,bg)=>{ g.font='700 '+size+'px "Malgun Gothic","Noto Sans KR",sans-serif'; const w=g.measureText(str).width;
    if(bg){ g.fillStyle=bg; g.fillRect(x-w/2-4,y-size/2-3,w+8,size+6); } g.fillStyle=color; g.textAlign='center'; g.textBaseline='middle'; g.fillText(str,x,y); };
  for(const p of lay.places){
    if(!vis(p.rect)) continue;
    const st=state(p), [cx,top]=P((p.rect.l+p.rect.r)/2,p.rect.t), [,mid]=P(0,(p.rect.t+p.rect.b)/2), wpx=(p.rect.r-p.rect.l)*s;
    if(st==='locked'){ text('???',cx,mid,Math.max(10,Math.min(16,wpx/6)),'#5d7378'); continue; }
    if(p.kind==='field'){
      // 구역 머리글: 열 맨 위
      text((wpx<110?prefix(p.zone)||'관제':[prefix(p.zone),zoneName(p.zone)].filter(Boolean).join(' · '))+(st==='cleared'?' ✓':''),cx,Math.max(10,top-9),wpx<60?9:11,st==='cleared'?'#cfa8ff':'#e8f4ef','#0d1b21d9');
      const [ax,ay]=P(p.ox+p.arena.x,p.oy+p.arena.y);
      if(wpx>90){ text('♛',ax,ay,Math.min(22,Math.max(11,wpx/14)),st==='cleared'?'#cfa8ff':'#ffce77'); if(wpx>220) text(p.king,ax,ay+16,10,'#e7d9c9','#0d1b21c0'); }
      if(wpx>160) text(p.name+(st==='cleared'?' · 균열':''),cx,P(0,p.rect.b)[1]-10,10,st==='cleared'?'#e0ccff':'#d9ece9','#0d1b21c8');
    }else if(p.kind==='town'||wpx>70) text(p.name,cx,P(0,p.rect.b)[1]+9,wpx<90?9:10.5,'#d9ece9','#0d1b21c8');
  }
  marks(cur,t);
}
function marks(cur,t){
  pins.replaceChildren();
  const pin=(kind,x,y,label,angle)=>{ const n=el('i','pf-map-mark'); n.dataset.mark=kind; n.style.left=x+'px'; n.style.top=y+'px'; n.title=label;
    if(angle!=null) n.style.transform='translate(-50%, -50%) rotate('+angle+'rad)'; pins.appendChild(n); return n; };
  if(!cur) return;
  const at=(x,y)=>[(x+cur.dx)*t.s+t.ox,(y+cur.dy)*t.s+t.oy];
  const inside=([x,y])=>x>=0&&x<=W&&y>=0&&y<=H;
  // 지금 장소의 표식(가까울 때만: 멀면 겹친다)
  if((cur.p.rect.r-cur.p.rect.l)*t.s>220) for(const q of PF.map.points(cur.a)){ const xy=at(q.x,q.y); if(!inside(xy)) continue; const n=pin(q.kind,...xy,q.label); if(q.done!=null) n.dataset.done=q.done; if(q.open!=null) n.dataset.open=q.open; }
  const q=PF.quest.view(); if(q.has){ const xy=at(q.x,q.y); if(inside(xy)) pin('target',...xy,q.label); }
  const me=at(pl.x,pl.gy), ok=inside(me);
  const ring=pin('me',Math.max(14,Math.min(W-14,me[0])),Math.max(14,Math.min(H-14,me[1])),'현재 위치'); ring.dataset.inside=String(ok); ring.appendChild(el('b','','나'));
  if(ok) pin('player',...me,'현재 위치',PF.map.heading());
}
function repaint(){ if(!frame&&board) frame=requestAnimationFrame(paint); }
// ---- 조작: 휠·두 손가락 확대, 끌어서 옮기기, 두 번 누르면 확대/전체, 짧게 누르면 그 구역 고르기
function zoomAt(k,px=W/2,py=H/2){ const t=tr(), wx=(px-t.ox)/t.s, wy=(py-t.oy)/t.s; view.k=k; const s=fitScale()*Math.max(1,Math.min(kMax(),k));
  view.cx=wx-(px-W/2)/s; view.cy=wy-(py-H/2)/s; clampView(); repaint(); }
function centerMe(){ const cur=here(); if(!cur) return false; const c=cur.p.rect, col=build().places.filter(p=>p.zone===cur.p.zone).map(p=>p.rect);
  const r=col.reduce((b,q)=>({l:Math.min(b.l,q.l),t:Math.min(b.t,q.t),r:Math.max(b.r,q.r),b:Math.max(b.b,q.b)}),c);
  view.k=Math.min((W-PAD*2)/(r.r-r.l),(H-PAD*2-CHIPS)/(r.b-r.t))/fitScale();
  view.cx=pl.x+cur.dx; view.cy=pl.gy+cur.dy-CHIPS/2/(fitScale()*view.k); clampView(); repaint(); return true; }
function pick(px,py){ const t=tr(), x=(px-t.ox)/t.s, y=(py-t.oy)/t.s;
  const p=build().places.find(q=>x>=q.rect.l&&x<=q.rect.r&&y>=q.rect.t&&y<=q.rect.b); if(!p) return;
  const id=p.zone==='town'?'town':'z'+p.zone; opts.selection=id; opts.select(id);
  board.querySelectorAll('.pf-world-chips [data-place]').forEach(q=>q.setAttribute('aria-pressed',String(q.dataset.place===id))); repaint(); }
const wired=new WeakSet();
function input(b){
  if(wired.has(b)) return; wired.add(b);
  const on=()=>b.id==='pf-world-map'&&view, P=new Map(); let pinch=null, moved=0;
  b.addEventListener('wheel',e=>{ if(!on()) return; e.preventDefault(); const r=b.getBoundingClientRect(); zoomAt(view.k*(e.deltaY<0?1.25:.8),e.clientX-r.left,e.clientY-r.top); },{passive:false});
  b.addEventListener('pointerdown',e=>{ if(!on()||e.target.closest('button')) return; P.set(e.pointerId,[e.clientX,e.clientY]); moved=P.size>1?99:0; try{ b.setPointerCapture(e.pointerId); }catch(_){}
    if(P.size===2){ const [p,q]=[...P.values()]; pinch={d:Math.hypot(p[0]-q[0],p[1]-q[1]),k:view.k}; } });
  b.addEventListener('pointermove',e=>{ const last=P.get(e.pointerId); if(!last||!on()) return; const r=b.getBoundingClientRect();
    if(P.size>=2&&pinch){ P.set(e.pointerId,[e.clientX,e.clientY]); const [p,q]=[...P.values()];
      zoomAt(pinch.k*Math.hypot(p[0]-q[0],p[1]-q[1])/Math.max(1,pinch.d),(p[0]+q[0])/2-r.left,(p[1]+q[1])/2-r.top); return; }
    const s=tr().s, dx=e.clientX-last[0], dy=e.clientY-last[1]; moved+=Math.abs(dx)+Math.abs(dy);
    view.cx-=dx/s; view.cy-=dy/s; P.set(e.pointerId,[e.clientX,e.clientY]); clampView(); repaint(); });
  const up=e=>{ if(!P.delete(e.pointerId)) return; if(P.size<2) pinch=null;
    if(on()&&!P.size&&moved<8){ const r=b.getBoundingClientRect(); pick(e.clientX-r.left,e.clientY-r.top); } };
  b.addEventListener('pointerup',up); b.addEventListener('pointercancel',e=>{ P.delete(e.pointerId); pinch=null; });
  b.addEventListener('dblclick',e=>{ if(!on()) return; const r=b.getBoundingClientRect(); if(view.k>1.05){ view.k=1; clampView(); repaint(); } else zoomAt(6,e.clientX-r.left,e.clientY-r.top); });
}
// 지도 창이 판을 다시 만들 때마다(탭 바꾸기·크기 바뀜) 부른다. 처음 열면 내 위치의 구역 열이 보이게
function draw(b,o){
  const fresh=board!==b||!view; board=b; opts=o; W=b.clientWidth; H=b.clientHeight; if(!W||!H) return;
  const d=Math.min(devicePixelRatio||1,2);
  cv=el('canvas','pf-map-surface'); cv.width=Math.round(W*d); cv.height=Math.round(H*d); g=cv.getContext('2d');
  pins=el('div','pf-world-pins'); b.append(cv,pins);
  const bar=el('div','pf-map-zoom');
  for(const [txt,label,fn] of [['+','확대',()=>zoomAt(view.k*1.6)],['−','축소',()=>zoomAt(view.k/1.6)],['내 위치','내 위치로',()=>{ if(!centerMe()) zoomAt(1); }],['전체','전체 보기',()=>{ view.k=1; clampView(); repaint(); }]]){
    const n=el('button','',txt); n.type='button'; n.setAttribute('aria-label',label); n.onclick=e=>{ e.stopPropagation(); fn(); }; bar.appendChild(n); }
  bar.addEventListener('pointerdown',e=>e.stopPropagation()); b.appendChild(bar);
  chips(b);
  input(b);
  if(fresh){ view={k:1,cx:0,cy:0}; if(!centerMe()) clampView(); } else clampView();
  paint();
}
// 구역 단추 줄(판 위쪽): 기지·각 구역. 누르면 그 구역을 고르고 그 열로 옮겨 간다. 상태(열림·제압·잠김)·현재·메인 목표를 data-*로 단다
function chips(b){
  const nav=el('nav','pf-world-chips'); nav.setAttribute('aria-label','구역 바로 가기');
  const cur=here(), lay=build();
  for(const id of ['town',...Array.from({length:PF.field.COUNT},(_,z)=>'z'+z)]){
    const z=id==='town'?'town':Number(id.slice(1)), p=lay.places.find(q=>q.zone===z&&q.kind!=='village'), st=state(p), D=G.hub.ZONES[z];
    const n=el('button','pf-world-node'); n.type='button';
    Object.assign(n.dataset,{place:id,state:st,current:String(!!cur&&cur.p.zone===z),visited:String(seen(p)),goal:String(id===opts.goal)});
    n.style.setProperty('--region',D?.acc||'#87c6bc'); n.setAttribute('aria-pressed',String(id===opts.selection));
    const dot=el('i','pf-world-dot'); dot.style.backgroundImage='url("assets/menu/'+(D?'v_z'+D.no:id==='town'?'m_base':'m_arcadia')+'.webp")';
    n.append(dot,el('b','pf-world-label',D?D.no+'구역':id==='town'?'기지':'관제'),el('span','pf-world-sr',st==='locked'?'???':p.name));
    n.onclick=e=>{ e.stopPropagation(); opts.selection=id; nav.querySelectorAll('[data-place]').forEach(q=>q.setAttribute('aria-pressed',String(q===n))); opts.select(id); focus(z); };
    nav.appendChild(n);
  }
  nav.addEventListener('pointerdown',e=>e.stopPropagation());
  b.appendChild(nav);
}
// 그 구역 열(사냥터·마을)이 화면에 들어오게. 잠긴 구역은 고르기만 하고 옮기지 않는다
function focus(z){ const col=build().places.filter(p=>p.zone===z); if(!col.length||state(col[0])==='locked'){ repaint(); return; }
  const r=col.reduce((b,q)=>({l:Math.min(b.l,q.rect.l),t:Math.min(b.t,q.rect.t),r:Math.max(b.r,q.rect.r),b:Math.max(b.b,q.rect.b)}),{l:Infinity,t:Infinity,r:-Infinity,b:-Infinity});
  view.k=Math.min((W-PAD*2)/(r.r-r.l),(H-PAD*2-CHIPS)/(r.b-r.t))/fitScale(); view.cx=(r.l+r.r)/2; view.cy=(r.t+r.b)/2-CHIPS/2/(fitScale()*view.k); clampView(); repaint(); }
function stop(){ if(frame) cancelAnimationFrame(frame); frame=0; board=null; view=null; }
PF.map.onArt=()=>{ artRev++; if(board&&board.id==='pf-world-map') repaint(); };
PF.worldMap={draw,stop,repaint,layout:build,get view(){ return view&&{...view}; },zoomAt,centerMe,toScreen:(x,y)=>{ const t=tr(); return [x*t.s+t.ox,y*t.s+t.oy]; },here};
})();
