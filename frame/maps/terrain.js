// Regional simulation keeps its established x / foreshortened gy coordinates.
// The rendered ground is a triangulated 100-unit lattice in physical XZ space.
(function(){
'use strict';
const DEPTH=.58, UP=Math.sqrt(1-DEPTH*DEPTH), STEP=100, STEP_Y=STEP*DEPTH;
const clamp01=v=>Math.max(0,Math.min(1,v));
const smooth=(a,b,x)=>{const t=clamp01((x-a)/(b-a));return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
function noise(x,y,seed){
  const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j);
  function random(a,b){
    let n=Math.imul(a,374761393)+Math.imul(b,668265263)+Math.imul(seed,1013904223)|0;
    n=Math.imul(n^(n>>>13),1274126177);
    return ((n^(n>>>16))>>>0)/4294967295;
  }
  return mix(mix(random(i,j),random(i+1,j),u),mix(random(i,j+1),random(i+1,j+1),u),v);
}
// Surveyed elevation (relief.grid): little-endian Int16 heights in base64, rows of `cols` samples
// every `step` physical units from (x0,z0) relative to the entry O.
function decodeGrid(text){
  const bin=atob(text),bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  return new Int16Array(bytes.buffer);
}
function gridSampler(g){
  const data=decodeGrid(g.data),at=(c,r)=>data[Math.max(0,Math.min(g.rows-1,r))*g.cols+Math.max(0,Math.min(g.cols-1,c))];
  return (x,z)=>{
    const u=Math.max(0,Math.min(g.cols-1,(x-g.x0)/g.step)),v=Math.max(0,Math.min(g.rows-1,(z-g.z0)/g.step));
    const c=Math.floor(u),r=Math.floor(v),fu=u-c,fv=v-r;
    return mix(mix(at(c,r),at(c+1,r),fu),mix(at(c,r+1),at(c+1,r+1),fu),fv);
  };
}
function build(regional){
  const spec=regional.design?.relief;
  if(!spec)return null;
  const surveyed=spec.grid&&gridSampler(spec.grid);
  const O=regional.sites.O,seed=spec.seed,cache=new Map();
  // Cross sections of a slumped street or embankment in the regional survey.
  // Depth is vertical. The two lips and the shoulder use plan coordinates.
  const sections=spec.subsidence?.sections;
  function sectionAt(x){
    if(!sections||x<sections[0][0]||x>sections[sections.length-1][0])return null;
    let i=1;while(i<sections.length-1&&x>sections[i][0])i++;
    const a=sections[i-1],b=sections[i],t=(x-a[0])/(b[0]-a[0]);
    return {north:mix(a[1],b[1],t),south:mix(a[2],b[2],t),depth:mix(a[3],b[3],t)};
  }
  const floodSpec=regional.design.wetland?.floodplain;
  const floodplain=floodSpec&&(globalThis.PF?.floodplainSurvey||require('./floodplain-survey')).build(floodSpec,O,regional.design.waterBody,(x,y)=>baseHeight(x,y));
  const galleries=regional.design.galleries&&(globalThis.PF?.galleries||require('./galleries')).build(regional);
  const foundry=regional.design.foundry&&(globalThis.PF?.foundrySurvey||require('./anarchy-foundry-survey')).build(regional.design.foundry,O,galleries,regional.sites);
  const cloister=regional.design.cloister&&(globalThis.PF?.witnessCloister||require('./witness-cloister')).build(regional,galleries);
  const galleryAnnex=foundry||cloister;
  const phaseBridge=regional.design.phaseBridge&&(globalThis.PF?.phaseBridge||require('./phase-bridge')).create(regional.design.phaseBridge,regional);
  const research=regional.design.research&&(globalThis.PF?.researchDecks||require('./research-decks')).build(regional.design.research,O);
  const surveyedWalks=research?.intake?.decks||galleryAnnex?.spans;
  const walkways=surveyedWalks&&(globalThis.PF?.walkwayNav||require('./walkway-nav')).build(surveyedWalks);
  const hallSpec=regional.design.port?.receivingHall;
  const receivingHall=hallSpec&&(globalThis.PF?.guildHallSurvey||require('./receiving-hall-survey')).build(hallSpec,O);
  const quarterSpec=regional.design.port?.merchantQuarter;
  const merchantQuarter=quarterSpec&&(globalThis.PF?.merchantQuarter||require('./merchant-quarter')).build(quarterSpec,O);
  const levels=new Map(Object.entries(spec.elevations).map(([id,h])=>{
    const p=regional.sites[id];return [p.x+','+p.y,h];
  }));
  const arena=regional.arena;
  const roads=regional.roads.map(([ax,ay,bx,by,width])=>{
    const a=levels.get(ax+','+ay)??spec.elevations.G,b=levels.get(bx+','+by)??a;
    const dx=bx-ax,dz=(by-ay)/DEPTH;
    return {ax:ax-O.x,az:(ay-O.y)/DEPTH,dx,dz,len2:dx*dx+dz*dz||1,a,b,width};
  });
  const concourse=regional.design.concourse;
  const stormChannel=concourse?.stormChannel&&(globalThis.PF?.avonStormSurvey||require('./avon-storm-survey')).build(concourse,O,roads);
  const footprints=spec.solids.slice(),installations=[];
  for(const [x,offset] of spec.subsidence?.drains||[]){
    const section=sectionAt(x);
    if(section)footprints.push([x,section.north+offset-11*DEPTH,85,16*DEPTH,0]);
  }
  if(galleryAnnex)footprints.push(...galleryAnnex.walls);
  if(floodplain)footprints.push(...floodplain.walls);
  if(receivingHall)footprints.push(...receivingHall.walls);
  if(merchantQuarter)footprints.push(...merchantQuarter.walls);
  for(const [x,y,w,d] of regional.design.research?.wings||[])footprints.push([x,y,w,d*DEPTH,0]);
  if(galleries){
    const design=regional.design.galleries;
    if(galleries.chancery)footprints.push(...galleries.chancery.walls);
    for(const [site,dx,dy,piece,k,yaw=0] of [...design.landmarks,...(design.sculptures||[])]){
      const p=regional.sites[site],x=p.x-O.x+dx,y=p.y-O.y+dy;
      if(piece==='CourtPortal'||piece==='SmelterGate'){
        const offset=(piece==='CourtPortal'?3.32:3.50)*k;
        for(const side of [-1,1])footprints.push([x+side*offset,y,.86*k,.86*k*DEPTH,0]);
      }else{
        const radius=(piece==='Orrery'?2.20:1.03)*k;
        footprints.push([x,y,radius,radius*DEPTH,yaw]);
      }
    }
    for(const [site,dx,dy,k] of design.trees||[]){
      const p=regional.sites[site];
      footprints.push([p.x-O.x+dx,p.y-O.y+dy,48*k,48*k*DEPTH,0]);
    }
  }
  for(const [x,gy,w,d] of regional.design.concourse?.towers||[])footprints.push([x,gy,w*.48,d*.48*DEPTH,0]);
  const memory=regional.design.concourse?.memory,service=regional.design.lastService;
  const rounds=(spec.roundSolids||[]).slice();
  if(memory)rounds.push([...memory.center,memory.radius]);
  const roundSolids=rounds.map(([x,y,r])=>({x:x+O.x,y:y+O.y,r}));
  if(service)footprints.push([...service.drawerBody,22,15*DEPTH,0]);
  for(const row of regional.design.installation?.runs||[]){
    const [ax,ay]=row.start;
    for(let i=0;i<row.count;i++){
      const x=ax+i*row.spacing*Math.cos(row.yaw),y=ay-i*row.spacing*Math.sin(row.yaw)*DEPTH;
      installations.push({mesh:row.mesh,x:x+O.x,gy:y+O.y,scale:row.scale,yaw:row.yaw});
      if(row.foot)footprints.push([x,y,row.foot[0],row.foot[1]*DEPTH,row.yaw]);
    }
  }
  const solids=footprints.map(([x,y,rx,ry,angle])=>({x:x+O.x,y:y+O.y,rx,rz:ry/DEPTH,c:Math.cos(angle),s:Math.sin(angle)}));
  const barriers=new Map(),navEdges=spec.cacheNavEdges?new Map():null;
  let colliders=solids,barrierRevision=0;
  function setBarrier(id,box){
    if(box){
      const prev=barriers.get(id),yaw=box.yaw||0;
      if(prev&&prev.x===box.x&&prev.y===box.y&&prev.rx===box.rx&&prev.rz===box.rz&&(prev.yaw||0)===yaw)return;
      barriers.set(id,{...box,c:Math.cos(yaw),s:Math.sin(yaw)});
    }
    else if(!barriers.delete(id))return;
    barrierRevision++;
    navEdges?.clear();
    walkways?.clear();
    dispatchHall?.clearRoutes();
    colliders=barriers.size?solids.concat([...barriers.values()]):solids;
  }
  function vertex(i,j){
    // Shifted integer keys preserve uniqueness on both sides of the origin.
    const key=(i+16384)*32768+j+16384;
    let value=cache.get(key);if(value)return value;
    const x=i*STEP,z=j*STEP,y=j*STEP_Y;
    const broad=noise(x/1430,z/1430,seed),grain=noise(x/280,z/280,seed+1);
    const foundation=spec.foundation;
    let height=foundation?foundation.level+y*foundation.grade:
      18-y*.060+95*(broad-.5)+26*(grain-.5)+15*Math.sin(x/380+z/930);
    if(surveyed){
      // Built-up ground is graded back to the authored foundation plane.
      const plane=height;height=surveyed(x,z);
      for(const [cx,cy,rx,ry] of spec.grid.flat||[]){
        const d=Math.max(Math.abs((x-cx)/rx),Math.abs((y-cy)/ry));
        height=mix(height,plane,1-smooth(.85,1.4,d));
      }
    }
    let rock=0;
    for(const [cx,cy,rx,ry,relief] of spec.mesas){
      const dx=(x-cx)/rx,dy=(y-cy)/ry;
      if(Math.abs(dx)>1.38||Math.abs(dy)>1.38)continue;
      const d=Math.pow(Math.abs(dx)**3+Math.abs(dy)**3,1/3)+(grain-.5)*.12+.045*Math.sin(x/180+z/240);
      const shelf=.21*(1-smooth(.93,1.3,d))+.41*(1-smooth(.77,.98,d))+.38*(1-smooth(.59,.76,d));
      height+=relief*shelf;
      rock=Math.max(rock,shelf*.84+.14*(1-smooth(.95,1.26,d)));
    }
    let cut=0;
    for(const [cx,cy,ux,uz,length,width,depth] of spec.cuttings){
      const dx=x-cx,dz=(y-cy)/DEPTH,along=dx*ux+dz*uz,across=dx*(-uz)+dz*ux;
      const rim=Math.abs(across+65*Math.sin(along/410))/width;
      const end=1-smooth(length*.63,length,Math.abs(along));
      const bench=(1-smooth(.59,.99,rim))*.78+(1-smooth(.29,.60,rim))*.22;
      height-=depth*end*bench;cut=Math.max(cut,end*(1-smooth(.86,1.14,rim)));
      rock=Math.max(rock,.8*end*(1-smooth(.94,1.2,rim)));
    }
    // Haul roads follow surveyed grades. Near junctions both alignments contribute
    // the elevation of their shared station and the surface stays continuous.
    let weight=0,grade=0,road=0,gradeBlend=0;
    for(const r of roads){
      const dx=x-r.ax,dz=z-r.az,t=clamp01((dx*r.dx+dz*r.dz)/r.len2);
      const distance=Math.hypot(dx-t*r.dx,dz-t*r.dz),half=r.width*.5;
      const influence=1-smooth(half*.70,half+360,distance);
      if(influence===0)continue;
      const w=influence*influence;
      grade+=mix(r.a,r.b,t)*w;weight+=w;
      gradeBlend=Math.max(gradeBlend,influence);
      road=Math.max(road,1-smooth(half*.65,half*1.08,distance));
    }
    if(weight){
      const blend=gradeBlend*(spec.bridgedRoads?1:1-cut);
      height=mix(height,grade/weight+(foundation?0:6*(grain-.5)),blend);
      if(!spec.bridgedRoads)road*=1-cut;rock*=1-blend;
    }
    if(arena){
      const d=Math.hypot((x+O.x-arena.x)/(arena.r*(arena.design?.aspect||1)),(y+O.y-arena.y)/(arena.r*DEPTH));
      height=mix(height,spec.elevations.G,1-smooth(.95,1.22,d));
    }
    for(const [cx,cy,rx,ry,h] of spec.pads){
      const d=Math.max(Math.abs((x-cx)/rx),Math.abs((y-cy)/ry)),w=1-smooth(.85,1.65,d);
      height=mix(height,h,w);rock*=1-w;
    }
    for(const [cx,cy,rx,ry,depth] of spec.wells||[]){
      const radius=Math.hypot((x-cx)/rx,(y-cy)/ry);
      height-=depth*(1-smooth(.68,1,radius));
    }
    for(const [cx,cy,rx,ry,bed] of spec.basins||[]){
      const r=Math.max(Math.abs((x-cx)/rx),Math.abs((y-cy)/ry));
      if(r<1.04)height=mix(bed,height,smooth(.87,1.04,r));
    }
    if(sections){
      const p=sectionAt(x);
      if(p&&y>p.north&&y<p.south){
        const erosion=smooth(0,spec.subsidence.shoulder,Math.min(y-p.north,p.south-y));
        height-=p.depth*erosion;rock=Math.max(rock,erosion);road*=1-erosion;
      }
    }
    if(research){
      const depth=research.hollow(x+O.x,y+O.y);height-=depth;rock=Math.max(rock,Math.min(1,depth/230));
    }
    if(floodplain){
      const cut=floodplain.hollow(x+O.x,y+O.y);
      height-=cut;rock=Math.max(rock,Math.min(.94,cut/240));
      if(floodplain.outfall)height=floodplain.outfall.bed(x+O.x,y+O.y,height);
    }
    const uncut=height;
    if(stormChannel){
      height=stormChannel.shape(x,z,height);
      const exposed=Math.min(1,Math.max(0,(uncut-height)/75));
      rock=Math.max(rock,exposed*.8);road*=1-exposed;
    }
    value={height,road,rock,sand:Math.max(0,1-road-rock)};
    if(stormChannel)value.uncut=uncut;
    cache.set(key,value);return value;
  }
  function facet(x,y){
    const ix=(x-O.x)/STEP,iy=(y-O.y)/STEP_Y,i=Math.floor(ix+1e-10),j=Math.floor(iy+1e-10),u=clamp01(ix-i),v=clamp01(iy-j);
    if(u+v<=1+1e-10)return [vertex(i,j),vertex(i+1,j),vertex(i,j+1),u,v];
    return [vertex(i+1,j+1),vertex(i,j+1),vertex(i+1,j),1-u,1-v];
  }
  function interpolate(tri,key){const [a,b,c,u,v]=tri;return a[key]+(b[key]-a[key])*u+(c[key]-a[key])*v;}
  const spanAt=(x,y,r=0)=>spec.spans?.find(([cx,cy,rx,ry])=>Math.abs(x-O.x-cx)<=rx&&Math.abs(y-O.y-cy)<=ry-r*DEPTH);
  const flood=regional.design.waterBody;
  let waterLevel=flood?.high;
  function setDrainage(fraction){
    if(!flood)return;
    const next=mix(flood.high,flood.low,clamp01(fraction));
    if(next!==waterLevel){navEdges?.clear();walkways?.clear();}
    waterLevel=next;
  }
  function inWater(x,y,r){
    if(spec.basins?.some(([cx,cy,rx,ry])=>Math.abs(x-O.x-cx)<rx+r*.6&&Math.abs(y-O.y-cy)<ry+r*DEPTH*.6))return true;
    if(!flood)return false;
    const [cx,cy,rx,ry]=flood.plan;
    return Math.hypot((x-O.x-cx)/(rx+r*.5),(y-O.y-cy)/(ry+r*DEPTH*.5))<1&&height(x,y)+flood.wadingDepth<waterLevel;
  }
  const baseHeight=(x,y)=>interpolate(facet(x,y),'height');
  const streetGrade=stormChannel?(x,y)=>interpolate(facet(x,y),'uncut'):null;
  const exchangeSpec=regional.design.dispatchHall;
  const dispatchHall=exchangeSpec&&(globalThis.PF?.dispatchHall||require('./dispatch-hall')).build(regional,exchangeSpec,{baseHeight,walkable,resolve,path,hitsStructure});
  if(merchantQuarter)for(const lot of merchantQuarter.lots)lot.height=baseHeight(lot.x,lot.y);
  const galleryLevel=(x,y,r=0)=>galleries.level(x,y,r)??galleryAnnex?.floor(x,y,r)??phaseBridge?.floor(x,y,r)??null;
  const height=dispatchHall?dispatchHall.streetHeight:galleries?(x,y)=>galleryLevel(x,y)??galleries.bottom:stormChannel?(x,y)=>stormChannel.deck(x,y)?streetGrade(x,y):baseHeight(x,y):(x,y)=>receivingHall?.lowFloor(x,y)??research?.floor(x,y)??floodplain?.floor(x,y)??spanAt(x,y)?.[4]??(baseHeight(x,y)+(merchantQuarter?.pavingLift(x,y)||0));
  function sample(x,y){
    const f=facet(x,y);
    return {height:galleries?height(x,y):interpolate(f,'height'),road:interpolate(f,'road'),rock:interpolate(f,'rock'),sand:interpolate(f,'sand')};
  }
  function slope(x,y){
    if(stormChannel?.deck(x,y))return Math.hypot(streetGrade(x+1,y)-streetGrade(x-1,y),streetGrade(x,y+DEPTH)-streetGrade(x,y-DEPTH))*.5;
    if(dispatchHall?.affected(x,y))return Math.hypot(height(x+1,y)-height(x-1,y),height(x,y+DEPTH)-height(x,y-DEPTH))*.5;
    if(receivingHall?.lowFloor(x,y)!=null)return Math.hypot(height(x+1,y)-height(x-1,y),height(x,y+DEPTH)-height(x,y-DEPTH))*.5;
    if(galleries)return Math.hypot(height(x+1,y)-height(x-1,y),height(x,y+DEPTH)-height(x,y-DEPTH))*.5;
    const [a,b,c]=facet(x,y);return Math.hypot(b.height-a.height,c.height-a.height)/STEP;
  }
  function hitsStructure(x,y,radius=0){
    if(stormChannel?.masonry(x,y,radius))return true;
    for(const circle of roundSolids){
      const dx=x-circle.x,dz=(y-circle.y)/DEPTH,r=circle.r+radius;
      if(dx*dx+dz*dz<r*r)return true;
    }
    for(const q of colliders){
      const dx=x-q.x,dz=(y-q.y)/DEPTH,u=Math.abs(q.c*dx-q.s*dz)-q.rx,v=Math.abs(q.s*dx+q.c*dz)-q.rz;
      if(u<radius&&v<radius&&Math.hypot(Math.max(0,u),Math.max(0,v))<=radius)return true;
    }
    return false;
  }
  function walkable(x,y,r=0){
    if(hitsStructure(x,y,r))return false;
    if(stormChannel){
      if(stormChannel.deck(x,y,r))return true;
      if(stormChannel.blocks(x,y,r,baseHeight))return false;
    }
    if(dispatchHall&&!dispatchHall.streetAllowed(x,y,r))return false;
    if(floodplain){
      if(floodplain.floor(x,y,r)!=null)return true;
      if(floodplain.outfall?.blocks(x,y,r)||floodplain.profile(x,y)<1)return false;
    }
    if(research?.intake?.obstructs(x,y,r,height))return false;
    if(galleries)return galleryLevel(x,y,r)!==null;
    if(receivingHall?.lowFloor(x,y,r)!=null)return true;
    if(research&&research.floor(x,y,r)!==null||spanAt(x,y,r))return true;
    return (!research||research.hollow(x,y)<265)&&!inWater(x,y,r)&&slope(x,y)<=.90;
  }
  function resolve(x0,y0,x1,y1,radius=32){
    const dx=x1-x0,dy=y1-y0,dist=Math.hypot(dx,dy/DEPTH);
    if(dist<1e-7)return {x:x1,y:y1,blocked:false};
    const steps=Math.ceil(dist/34),sx=dx/steps,sy=dy/steps;
    let x=x0,y=y0,blocked=false;
    function canStep(nx,ny){
      if(!walkable(nx,ny,radius))return false;
      if(stormChannel?.near(nx,ny,40)&&Math.abs(height(nx,ny)-height(x,y))>41)return false;
      if(galleryAnnex?.near(nx,ny)&&Math.abs(height(nx,ny)-height(x,y))>41)return false;
      const touchesQuay=receivingHall&&(receivingHall.lowFloor(nx,ny)!=null||receivingHall.lowFloor(x,y)!=null);
      const touchesRoot=floodplain&&(floodplain.floor(nx,ny)!=null||floodplain.floor(x,y)!=null);
      return !research&&!touchesQuay&&!touchesRoot||Math.abs(height(nx,ny)-height(x,y))<54;
    }
    for(let i=0;i<steps;i++){
      if(canStep(x+sx,y+sy)){x+=sx;y+=sy;continue;}
      blocked=true;
      // Preserve tangential motion when brushing a rock face or machine.
      if(sx&&canStep(x+sx,y))x+=sx;
      else if(sy&&canStep(x,y+sy))y+=sy;
      else break;
    }
    return {x,y,blocked};
  }
  function travelScale(x,y,dx,dy,support){
    const span=Math.hypot(dx,dy/DEPTH);
    if(!span)return 1;
    const nx=x+dx/span*50,ny=y+dy/span*50;
    const rise=dispatchHall&&support&&support!=='street'
      ?(dispatchHall.height(support,nx,ny)-dispatchHall.height(support,x,y))/50
      :(height(nx,ny)-height(x,y))/50;
    return 1/Math.hypot(1,rise);
  }
  // Local A* for a chasing creature whose direct move met a scarp or a machine.
  // Edges use the same swept cylinder as gameplay. Only blocked chases request a path.
  function path(x0,y0,x1,y1,radius=32){
    const stride=STEP*1.6,sy=stride*DEPTH,B=regional.B;
    const direct=(a,b)=>!resolve(a.x,a.y,b.x,b.y,radius).blocked;
    const goal={x:x1,y:y1},start={x:x0,y:y0};
    if(!walkable(x1,y1,radius))return [];
    if(direct(start,goal))return [goal];
    if(walkways&&(galleryAnnex?(galleryAnnex.near(x0,y0)||galleryAnnex.near(x1,y1)):(research.intake.floor(x0,y0,radius)!=null||research.intake.floor(x1,y1,radius)!=null))){
      const surveyed=walkways.path(start,goal,radius,{height,resolve});if(surveyed)return surveyed;
    }
    const col=x=>Math.round((x-O.x)/stride),row=y=>Math.round((y-O.y)/sy);
    const gx=col(x1),gy=row(y1),estimate=(i,j)=>Math.hypot(i-gx,j-gy);
    const origin={...start,i:col(x0),j:row(y0),g:0,prev:null};
    const frontier=[origin],scores=new Map(),key=(i,j)=>i*1000+j;
    const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
    let edges=navEdges?.get(radius);
    if(navEdges&&!edges){
      if(navEdges.size>=12)navEdges.delete(navEdges.keys().next().value);
      edges=new Map();navEdges.set(radius,edges);
    }
    // Only surveyed lattice edges repeat across enemies. The initial position
    // and final destination are continuously variable and must be swept live.
    function canTraverse(at,next,direction){
      const probe=()=>walkable(next.x,next.y,radius)&&direct(at,next);
      if(!edges||at===origin||floodplain?.touchesGrowingRoot(at,next,radius))return probe();
      const k=key(at.i,at.j),bit=1<<direction,mask=edges.get(k)||0;
      if(mask&bit)return !!(mask&(bit<<8));
      const clear=probe();
      edges.set(k,mask|bit|(clear?bit<<8:0));return clear;
    }
    origin.f=estimate(origin.i,origin.j);scores.set(key(origin.i,origin.j),0);
    for(let visit=0;frontier.length&&visit<720;visit++){
      let best=0;
      for(let k=1;k<frontier.length;k++)if(frontier[k].f<frontier[best].f)best=k;
      const at=frontier[best];frontier[best]=frontier.at(-1);frontier.pop();
      if(scores.get(key(at.i,at.j))!==at.g)continue;
      if(Math.abs(at.i-gx)<=1&&Math.abs(at.j-gy)<=1&&direct(at,goal)){
        const points=[goal];for(let p=at;p.prev;p=p.prev)points.push({x:p.x,y:p.y});
        return points.reverse();
      }
      for(let direction=0;direction<dirs.length;direction++){
        const [di,dj]=dirs[direction];
        const i=at.i+di,j=at.j+dj,id=key(i,j),g=at.g+Math.hypot(di,dj);
        if(g>=(scores.get(id)??Infinity))continue;
        const x=O.x+i*stride,y=O.y+j*sy;
        if(x<B.l+radius||x>B.r-radius||y<B.t+radius*DEPTH||y>B.b-radius*DEPTH)continue;
        const next={x,y,i,j,g,f:g+estimate(i,j),prev:at};
        if(!canTraverse(at,next,direction))continue;
        scores.set(id,g);frontier.push(next);
      }
    }
    return [];
  }
  function setRootGrowth(i,v){
    if(!floodplain||floodplain.growth[i]===v)return;
    // Edges overlapping any live root always sweep its current tip and load.
    // A cached edge inside this footprint describes only its dormant state.
    floodplain.growth[i]=v;
    if(v===0||v===1)barrierRevision++;
  }
  return {origin:O,bounds:regional.B,height,baseHeight,sample,slope,walkable,hitsStructure,resolve,travelScale,path,installations,basins:spec.basins,sectionAt:sections&&sectionAt,setBarrier,get barrierRevision(){return barrierRevision;},galleries,foundry,cloister,phaseBridge,gravityAt:phaseBridge?.gravity,research,receivingHall,dispatchHall,merchantQuarter,floodplain,stormChannel,streetGrade,setRootGrowth,waterBody:flood,setDrainage,get waterLevel(){return waterLevel;},
    screenY:(x,y,referenceHeight=0)=>y+(referenceHeight-height(x,y))*UP};
}
const models=new WeakMap();
function forMap(map){
  if(map?.terrain?.height)return map.terrain;
  if(!map?.regional?.design?.relief)return null;
  if(!models.has(map))models.set(map,build(map.regional));
  return models.get(map);
}
const api={forMap,build,DEPTH,UP,STEP,STEP_Y};
if(typeof window!=='undefined')window.PF.worldTerrain=api;
if(typeof module!=='undefined')module.exports=api;
})();
