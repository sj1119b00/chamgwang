// 이어진 전체 지도의 배치: 실제로 걷는 장소 지도(마을 기지, 구역 마을, 사냥터·왕의 방)를 한 좌표계에 놓고 길 끝끼리 길로 잇는다.
// 장소마다 게임 좌표를 그대로 쓴다(돌리지 않는다): 지도의 내 화살표·북쪽이 미니맵·구역 지도와 같다.
// 놓는 방향은 길이 나가는 방향 그대로다: 동쪽 길로 나가면 동쪽에, 남쪽 길로 나가면 남쪽에 다음 장소가 있다.
//   기지 동쪽 길 → 1번째 마을(서쪽 길로 들어옴), 마을 동쪽 길(field) → 사냥터(남쪽 입구로 들어옴), 마을 남쪽 길(next) → 다음 마을(서쪽 길로 들어옴),
//   왕의 방 너머 귀환 터널(out) → 그 마을의 귀환 문(return, 점선).
// 다음 장소는 나가는 길 방향으로 겹치지 않을 때까지 민다. 마을을 놓을 때는 그 마을의 사냥터 자리까지 함께 비워 둔다.
// 순수 함수(node 시험 frame/test/world-layout.test.js). 브라우저에서는 PF.worldLayout
(function(){
'use strict';
const GAP=1600, BEND=800, STEP=400;
// 사냥터 입구(지도 아래쪽 가장자리)로 들어오는 길은 남쪽에서 올라온다: 바깥 방향 [0,1]
const FIELD_IN=[0,1];
const rectOf=(B,ox,oy)=>({l:B.l+ox,t:B.t+oy,r:B.r+ox,b:B.b+oy});
const hit=(a,b,g)=>a.l<b.r+g&&a.r+g>b.l&&a.t<b.b+g&&a.b+g>b.t;
// 나가는 길 끝 S(전체 좌표, 바깥 방향 dS)에서 들어갈 길 끝 T(장소 좌표 q, 바깥 방향 dT)까지: 마주 보면 곧은 길, 직각이면 한 번 꺾는다.
// a: 나가는 방향으로 간 거리. T가 놓일 전체 좌표와 길 꺾임점들
function join(S,dS,q,dT,a){
  if(dS[0]*dT[0]+dS[1]*dT[1]<-.5){ const T=[S[0]+dS[0]*a,S[1]+dS[1]*a]; return {T,pts:[S,T]}; }
  const C=[S[0]+dS[0]*a,S[1]+dS[1]*a], T=[C[0]-dT[0]*BEND,C[1]-dT[1]*BEND];
  return {T,pts:[S,C,T]};
}
// town: {w,h,roads:[{exit:'east',x,y,dir?}]}, districts: [{zone, village:{w,h,roads:[{exit,x,y,dir}],returnGate:{x,y}}, field:{B,entry:{x,y},arena:{x,y,r}}}] (구역 차례)
// 돌려주는 것: places [{id,kind,zone,ox,oy,B(장소 좌표의 경계),rect(전체 좌표)}], links [{from,to,kind:'road'|'tunnel',pts:[[x,y],…]}], bounds
function layout(town,districts){
  const places=[], links=[];
  const put=(id,kind,zone,B,ox,oy)=>{ const p={id,kind,zone,ox,oy,B,rect:rectOf(B,ox,oy)}; places.push(p); return p; };
  const clear=(...rs)=>rs.every(r=>places.every(p=>!hit(r,p.rect,GAP)));
  const at=(p,q)=>[q.x+p.ox,q.y+p.oy];
  // 장소 하나를 S에서 나가는 길 방향으로 겹치지 않을 때까지 밀어 놓는다. extra(o): 함께 비워 둘 자리
  function fit(S,dS,B,q,dT,extra){
    for(let a=BEND;;a+=STEP){ const j=join(S,dS,q,dT,a), ox=j.T[0]-q.x, oy=j.T[1]-q.y;
      if(clear(rectOf(B,ox,oy),...(extra?extra(ox,oy):[]))) return {ox,oy,pts:j.pts}; } }
  // 사냥터 자리(마을 사냥터 길 끝 V에서, 그 길 방향 dV. 자료에 없으면 동쪽): 마을 자신만 피해서 놓은 자리(마을을 놓기 전 미리 볼 때도 같은 규칙)
  function fieldSpot(V,F,avoid,dV=[1,0]){ for(let a=BEND;;a+=STEP){ const j=join(V,dV,F.entry,FIELD_IN,a), ox=j.T[0]-F.entry.x, oy=j.T[1]-F.entry.y, r=rectOf(F.B,ox,oy);
    if(!hit(r,avoid,GAP)) return {ox,oy,pts:j.pts,r}; } }
  const T=put('town','town','town',{l:0,t:0,r:town.w,b:town.h},0,0);
  const east=town.roads.find(r=>r.exit==='east');
  let from={id:'town',S:at(T,east),d:east.dir||[1,0]};
  for(const d of districts){
    const V=d.village, F=d.field, road=e=>V.roads.find(r=>r.exit===e), vin=road('in'), vf=road('field'), vn=road('next');
    const VB={l:0,t:0,r:V.w,b:V.h};
    // 마을: 앞 장소의 길 방향으로, 그 마을의 사냥터 자리까지 비도록
    const v0=fit(from.S,from.d,VB,vin,vin.dir||[-1,0],(ox,oy)=>[fieldSpot([vf.x+ox,vf.y+oy],F,rectOf(VB,ox,oy),vf.dir).r]);
    const v=put('v'+d.zone,'village',d.zone,VB,v0.ox,v0.oy);
    links.push({from:from.id,to:v.id,kind:'road',pts:v0.pts});
    // 사냥터: 마을 사냥터 길 방향(남쪽 입구로 들어오게: 북쪽 길이면 곧게, 동·서쪽 길이면 한 번 꺾어 북쪽으로)
    const fs=fieldSpot(at(v,vf),F,v.rect,vf.dir), f=put('z'+d.zone,'field',d.zone,F.B,fs.ox,fs.oy);
    links.push({from:v.id,to:f.id,kind:'road',pts:fs.pts});
    // 왕의 방 너머(입구 반대쪽) → 귀환 문
    if(V.returnGate){ const A=F.arena, dy=A.y-F.entry.y, dx=A.x-F.entry.x, l=Math.hypot(dx,dy)||1;
      links.push({from:f.id,to:v.id,kind:'tunnel',pts:[at(f,{x:A.x+dx/l*A.r*1.05,y:A.y+dy/l*A.r*1.05}),at(v,V.returnGate)]}); }
    if(!vn) break;
    from={id:v.id,S:at(v,vn),d:vn.dir||[0,1]};
  }
  const bounds=places.reduce((b,p)=>({l:Math.min(b.l,p.rect.l),t:Math.min(b.t,p.rect.t),r:Math.max(b.r,p.rect.r),b:Math.max(b.b,p.rect.b)}),{l:Infinity,t:Infinity,r:-Infinity,b:-Infinity});
  for(const k of links) for(const [x,y] of k.pts){ bounds.l=Math.min(bounds.l,x); bounds.r=Math.max(bounds.r,x); bounds.t=Math.min(bounds.t,y); bounds.b=Math.max(bounds.b,y); }
  return {places,links,bounds};
}
// 그 점이 보이는 장소(넓힌 경계) 안인가. 아니면 가장 가까운 장소 경계 위의 점으로 옮긴다(지도가 없는 곳으로 화면 가운데가 가지 않게)
function snap(rects,x,y,pad=0){
  let best=null, bd=Infinity;
  for(const r of rects){
    const cx=Math.max(r.l-pad,Math.min(r.r+pad,x)), cy=Math.max(r.t-pad,Math.min(r.b+pad,y)), d=Math.hypot(cx-x,cy-y);
    if(d===0) return {x,y};
    if(d<bd){ bd=d; best={x:cx,y:cy}; }
  }
  return best||{x,y};
}
const W={layout,snap,GAP};
if(typeof module!=='undefined') module.exports=W;
if(typeof window!=='undefined'&&window.PF) window.PF.worldLayout=W;
})();
