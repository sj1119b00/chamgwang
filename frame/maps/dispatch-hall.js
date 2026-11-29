// The market road and the sorting hall share plan coordinates. An actor keeps
// its support until its swept footprint actually passes a stair landing.
(function(){
'use strict';
const D=.58,street='street',hall='hall',clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)/D);
function sectionDistance(rect,s,q){
  return Math.max(rect[0]-s,s-rect[1],rect[2]-q,q-rect[3]);
}
function build(regional,spec,terrain){
  const origin=regional.sites.O,axis=regional.sites[spec.axis],dx=axis.x-origin.x,dz=(axis.y-origin.y)/D;
  const len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,{deck,aprons,court,low,half}=spec;
  const point=(s,q)=>({x:origin.x+ux*s-uz*q,y:origin.y+D*(uz*s+ux*q)});
  const local=(x,y)=>({s:ux*(x-origin.x)+uz*(y-origin.y)/D,q:-uz*(x-origin.x)+ux*(y-origin.y)/D});
  const upperHeight=terrain.baseHeight;
  function buildStair({id,topFirst,curve}){
    const points=[],sections=[];
    for(let k=0;k+3<curve.length;k+=3){
      const [a,b,c,d]=curve.slice(k,k+4);
      const count=Math.ceil((Math.hypot(a[0]-b[0],a[1]-b[1])+Math.hypot(b[0]-c[0],b[1]-c[1])+Math.hypot(c[0]-d[0],c[1]-d[1]))/30);
      for(let i=k?1:0;i<=count;i++){
        const t=i/count,v=1-t;
        const at=j=>v**3*a[j]+3*v*v*t*b[j]+3*v*t*t*c[j]+t**3*d[j];
        const along=j=>v*v*(b[j]-a[j])+2*v*t*(c[j]-b[j])+t*t*(d[j]-c[j]);
        const s=at(0),q=at(1),ts=along(0),tq=along(1),dl=Math.hypot(ts,tq);
        points.push({s,q,...point(s,q),ns:-tq/dl,nq:ts/dl});
      }
    }
    let run=0;
    points[0].run=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],ds=b.s-a.s,dq=b.q-a.q,l=Math.hypot(ds,dq);
      // Profile is measured on the inner edge of each bend as well as its centre.
      run+=l-half*Math.abs((b.ns-a.ns)*ds/l+(b.nq-a.nq)*dq/l);
      b.run=run;sections.push({a,b,ds,dq,l2:l*l});
    }
    const top=topFirst?points[0]:points.at(-1),bottom=topFirst?points.at(-1):points[0],topH=upperHeight(top.x,top.y);
    for(const p of points)p.h=low+(topH-low)*(topFirst?1-p.run/run:p.run/run);
    const ss=points.map(p=>p.s),qs=points.map(p=>p.q);
    const bounds=[Math.min(...ss),Math.max(...ss),Math.min(...qs),Math.max(...qs)];
    return {id,topFirst,half,points,sections,top,bottom,bounds};
  }
  const stairs=spec.stairs.map(buildStair),byId=new Map(stairs.map(r=>[r.id,r]));
  const walls=[];
  for(const sign of [-1,1]){
    for(const s of spec.pierS)walls.push({kind:'pier',s,q:sign*372,halfS:9,halfQ:9});
    for(const s of spec.kioskS)walls.push({kind:'kiosk',s,q:sign*344,halfS:40,halfQ:24});
    for(const s of spec.lintelS)walls.push({kind:'lintel',s,q:sign*375,halfS:34,halfQ:20});
  }
  const [s,q,halfS,halfQ]=spec.fixture,fixture={s,q,halfS,halfQ},station=point(...spec.station);
  const [rs,rq,rw,rd]=spec.reader,reader={s:rs,q:rq,halfS:rw,halfQ:rd};
  const solids=[...walls,fixture];
  const portals=[];
  for(const stair of stairs)for(const upper of [true,false]){
    const node=upper?stair.top:stair.bottom,first=node===stair.points[0],t=first?1:-1;
    const ds=node.nq*t,dq=-node.ns*t,outer=upper?street:hall;
    portals.push({node,ds,dq,stair,outer,waypoint:{...point(node.s-44*ds,node.q-44*dq),support:outer}});
  }
  // Distances and interpolation all use the same sampled, curved stair strips as the steelwork.
  function nearest(stair,s,q){
    let best=null,score=Infinity;
    for(const k of stair.sections){
      const u=clamp(((s-k.a.s)*k.ds+(q-k.a.q)*k.dq)/k.l2,0,1);
      const e=s-k.a.s-u*k.ds,n=q-k.a.q-u*k.dq,d2=e*e+n*n;
      if(d2<score){score=d2;best={p:k.a,u,h:k.a.h+u*(k.b.h-k.a.h),run:k.a.run+u*(k.b.run-k.a.run)};}
    }
    return {...best,dist:Math.sqrt(score)};
  }
  function overlaps(v,s,q,r){
    const xs=Math.abs(s-v.s)-v.halfS,ys=Math.abs(q-v.q)-v.halfQ;
    return xs<=r&&ys<=r&&(xs<=0&&ys<=0||Math.hypot(Math.max(0,xs),Math.max(0,ys))<r);
  }
  function insideBounds(s,q,r=0){return s>45-r&&s<1460+r&&q>-955-r&&q<1060+r;}
  const plates=[deck,...aprons],onPlate=(s,q)=>plates.some(rect=>sectionDistance(rect,s,q)<=1e-5);
  function landing(stair,s,q,r){
    const p=stair.top,dir=p===stair.points[0]?1:-1;
    const along=((s-p.s)*p.nq-(q-p.q)*p.ns)*dir,cross=(s-p.s)*p.ns+(q-p.q)*p.nq;
    return along>=-75-r&&along<=2&&Math.abs(cross)<=half-r;
  }
  function streetAllowed(x,y,r=0){
    const {s,q}=local(x,y);
    if(overlaps(reader,s,q,r))return false;
    if(!insideBounds(s,q,r))return true;
    if(onPlate(s,q)){
      if(!r||[[s-r,q],[s+r,q],[s,q-r],[s,q+r]].every(([a,b])=>onPlate(a,b)||sectionDistance(court,a,b)>145))return true;
      return false;
    }
    if(stairs.some(k=>landing(k,s,q,r)))return true;
    if(sectionDistance(court,s,q)<r+8)return false;
    for(const stair of stairs){
      if(sectionDistance(stair.bounds,s,q)>half+r)continue;
      const near=nearest(stair,s,q);
      if(near.dist<half+r-1&&Math.abs(upperHeight(x,y)-near.h)>13)return false;
    }
    return true;
  }
  function bed(x,y,nativeH){
    const {s,q}=local(x,y);
    if(!insideBounds(s,q,160))return nativeH;
    const edge=sectionDistance(court,s,q);
    let h=nativeH+clamp((145-edge)/82,0,1)*(Math.min(nativeH,low-42)-nativeH);
    for(const k of stairs){
      if(sectionDistance(k.bounds,s,q)>half+133)continue;
      const n=nearest(k,s,q),amount=clamp((half+133-n.dist)/63,0,1);
      // The first vertex at a street mouth must still meet the original soil.
      const depth=clamp((k.topFirst?n.run:k.points.at(-1).run-n.run)/120,0,1);
      h=Math.min(h,nativeH+depth*amount*(Math.min(nativeH,n.h-85)-nativeH));
    }
    return h;
  }
  // The background mesh uses 100-unit XZ cells split along their negative
  // diagonal. Sample those same shaped vertices on the unpaved shoulders.
  const earthVertices=new Map();
  function soil(i,j){
    const key=i+','+j;
    if(!earthVertices.has(key)){
      const x=origin.x+i*100,y=origin.y+j*100*D;
      earthVertices.set(key,bed(x,y,upperHeight(x,y)));
    }
    return earthVertices.get(key);
  }
  function streetHeight(x,y){
    const {s,q}=local(x,y);
    if(!insideBounds(s,q,240)||onPlate(s,q)||stairs.some(k=>landing(k,s,q,0)))return upperHeight(x,y);
    const fx=(x-origin.x)/100,fz=(y-origin.y)/(100*D);
    let i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,sign=1;
    if(u+v>1){i++;j++;u=1-u;v=1-v;sign=-1;}
    const a=soil(i,j);return a+u*(soil(i+sign,j)-a)+v*(soil(i,j+sign)-a);
  }
  function floor(support,x,y,r=0){
    if(!support||support===street)return terrain.walkable(x,y,r)?streetHeight(x,y):null;
    if(terrain.hitsStructure(x,y,r))return null;
    const {s,q}=local(x,y);
    if(support===hall){
      if(sectionDistance(court,s,q)>-r||solids.some(v=>overlaps(v,s,q,r)))return null;
      // Under the curling steps the hall floor remains useful only where there is headroom.
      for(const k of stairs){
        if(sectionDistance(k.bounds,s,q)>half+r)continue;
        const n=nearest(k,s,q),p=k.bottom,dir=p===k.points[0]?1:-1;
        const into=((s-p.s)*p.nq-(q-p.q)*p.ns)*dir;
        if(n.dist<half+r&&n.h-low<215&&into>1&&n.run!==p.run)return null;
      }
      return low;
    }
    const k=byId.get(support);if(!k||r>=half||sectionDistance(k.bounds,s,q)>half-r)return null;
    for(const m of portals)if(m.stair===k&&
      (s-m.node.s)*m.ds+(q-m.node.q)*m.dq<-.001&&Math.hypot(s-m.node.s,q-m.node.q)<half+1)return null;
    const n=nearest(k,s,q);
    return n.dist<=half-r+1e-6?n.h:null;
  }
  function height(support,x,y){
    if(support===hall)return low;
    const k=byId.get(support);if(!k)return streetHeight(x,y);
    const p=local(x,y);return nearest(k,p.s,p.q).h;
  }
  function transition(support,a,b,r){
    for(const m of portals){
      if(support!==m.outer&&support!==m.stair.id)continue;
      const p=m.node,bs=b.s-p.s,bq=b.q-p.q,along=bs*m.ds+bq*m.dq;
      if(Math.abs(along)>24||Math.abs(bs*m.dq-bq*m.ds)>half-r)continue;
      const prev=(a.s-p.s)*m.ds+(a.q-p.q)*m.dq;
      if(support===m.outer&&prev<=.001&&along>0)return m.stair.id;
      if(support===m.stair.id&&prev>=-.001&&along<0)return m.outer;
    }
    return support;
  }
  function resolve(support,ax,ay,bx,by,r=34){
    support=support||street;
    const start=local(ax,ay),end=local(bx,by);
    if(support===street&&!insideBounds(start.s,start.q,170)&&!insideBounds(end.s,end.q,170)&&
        (Math.max(start.s,end.s)<0||Math.min(start.s,end.s)>1550||Math.max(start.q,end.q)<-1050||Math.min(start.q,end.q)>1150))
      return {...terrain.resolve(ax,ay,bx,by,r),support};
    const steps=Math.max(1,Math.ceil(Math.hypot(bx-ax,(by-ay)/D)/18)),dx=(bx-ax)/steps,dy=(by-ay)/steps;
    let blocked=false;
    function step(x,y){
      const a=local(ax,ay),b=local(x,y),to=transition(support,a,b,r);
      const target=floor(to,x,y,r);
      if(target==null||to===street&&support===street&&Math.abs(target-streetHeight(ax,ay))>25)return false;
      ax=x;ay=y;support=to;return true;
    }
    for(let i=0;i<steps;i++){
      if(step(ax+dx,ay+dy))continue;
      blocked=true;if(dx&&step(ax+dx,ay))continue;if(dy&&step(ax,ay+dy))continue;break;
    }
    return {x:ax,y:ay,blocked,support};
  }
  // Navigation is a small surveyed graph. Long-range street routes keep the
  // regional A*; only the two physical doorways join the lower graph to it.
  const nav=[];
  function node(p,support){const n={...p,support,edges:[]};nav.push(n);return n;}
  const link=(a,b)=>{a.edges.push(b);b.edges.push(a);};
  const gates=[],lowerNodes=[];
  for(const k of stairs){
    const ends=portals.filter(m=>m.stair===k),chain=[];
    const ordered=[...k.points];if(!k.topFirst)ordered.reverse();
    for(let i=0;i<ordered.length;i++){
      if(i&&i+1<ordered.length&&distance(ordered[i],chain.at(-1))<77)continue;
      chain.push(node(ordered[i],k.id));
    }
    for(let j=1;j<chain.length;j++)link(chain[j-1],chain[j]);
    for(const m of ends){
      const n=node(m.waypoint,m.outer);link(n,m.outer===street?chain[0]:chain.at(-1));
      (m.outer===street?gates:lowerNodes).push(n);
    }
  }
  for(const [s,q] of [[850,-590],[852,-430],[850,0],[850,435],[720,495],spec.station,[968,495],[958,-505],[850,-690]])
    lowerNodes.push(node(point(s,q),hall));
  for(let i=0;i<lowerNodes.length;i++)for(let j=0;j<i;j++)link(lowerNodes[i],lowerNodes[j]);
  const clearCache=new Map();
  function path(from,ax,ay,to,bx,by,r=34,allowsMouth){
    from=from||street;to=to||street;
    if(from===street&&to===street)return terrain.path(ax,ay,bx,by,r);
    const start={x:ax,y:ay,support:from},goal={x:bx,y:by,support:to};
    if(floor(to,bx,by,r)==null)return [];
    const straight=(a,b)=>{
      const st=resolve(a.support,a.x,a.y,b.x,b.y,r);
      // A point exactly on the stair seam belongs to both touching pieces.
      const seam=portals.some(m=>distance(m.node,b)<.01&&(m.outer===st.support&&m.stair.id===b.support||m.outer===b.support&&m.stair.id===st.support));
      return !st.blocked&&distance(st,b)<.02&&(st.support===b.support||seam);
    };
    if(from===to&&straight(start,goal))return [goal];
    const directNav=(a,b)=>{
      const ak=nav.indexOf(a),bk=nav.indexOf(b);
      if(ak<0||bk<0||a.support===street||b.support===street)return straight(a,b);
      const key=ak+','+bk+','+r;
      if(!clearCache.has(key)){if(clearCache.size>8192)clearCache.clear();clearCache.set(key,straight(a,b));}
      return clearCache.get(key);
    };
    const upperConnections=(a,b)=>terrain.path(a.x,a.y,b.x,b.y,r).map(p=>({...p,support:street}));
    const candidates=(p)=>p.support===street?gates.filter(n=>!allowsMouth||allowsMouth(byId.get(n.edges[0].support).top)):nav.filter(n=>n.support===p.support);
    const fromSet=candidates(start),toSet=new Set(candidates(goal)),previous=new Map(),cost=new Map(),queue=[];
    function push(n,g,parent,steps){
      if(g>=(cost.get(n)??Infinity))return;
      cost.set(n,g);previous.set(n,{parent,steps});queue.push({n,g});
    }
    function connect(a,b){
      if(a.support===street&&b.support===street)return upperConnections(a,b);
      return directNav(a,b)?[{x:b.x,y:b.y,support:b.support}]:[];
    }
    const length=(a,points)=>points.reduce((total,p,i)=>total+distance(i?points[i-1]:a,p),0);
    for(const n of fromSet){const steps=connect(start,n);if(steps.length)push(n,length(start,steps),null,steps);}
    while(queue.length){
      queue.sort((a,b)=>b.g-a.g);
      const {n,g}=queue.pop();if(g!==cost.get(n))continue;
      if(n===goal){
        const legs=[];for(let p=n;p;p=previous.get(p).parent)legs.push(previous.get(p).steps);
        return legs.reverse().flat();
      }
      if(toSet.has(n)){const steps=connect(n,goal);if(steps.length)push(goal,g+length(n,steps),n,steps);}
      for(const b of n.edges)if(g+distance(n,b)<(cost.get(b)??Infinity)){
        const steps=connect(n,b);if(steps.length)push(b,g+length(n,steps),n,steps);
      }
    }
    return [];
  }
  const affected=(x,y)=>{const {s,q}=local(x,y);return insideBounds(s,q,240);};
  return {origin,point,local,spec,deck,aprons,court,low,upperHeight,stairs,walls,fixture,reader,station,delivery:point(...spec.delivery),
    floor,height,resolve,path,bed,streetAllowed,streetHeight,affected,clearRoutes:()=>clearCache.clear()};
}
const api={build};
if(typeof window!=='undefined')window.PF.dispatchHall=api;
if(typeof module!=='undefined')module.exports=api;
})();
