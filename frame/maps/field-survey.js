// Native field plan in the engine's world x / foreshortened gy coordinates. Height
// affects ink and hillshade only. Markers and the player's position use exactly the
// same horizontal projection as collision, the local display and the full map.
(function(){
'use strict';
const D=.58,models=new WeakMap(),drafts=new WeakMap(),sat=x=>Math.max(0,Math.min(1,x)),lerp=(a,b,t)=>a+(b-a)*t;
const themes={
  control:[[23,32,42],[91,106,109],[99,156,160],[171,201,185]],
  creditPort:[[25,41,47],[144,131,98],[147,143,109],[221,204,141]],
  daintree:[[27,51,48],[135,151,108],[135,151,108],[208,196,140]],
  darknet:[[27,35,54],[108,99,131],[102,132,152],[150,210,213]],
  pilbara:[[44,30,32],[153,102,72],[153,119,89],[222,175,123]],
  avon:[[32,37,45],[119,109,107],[141,122,116],[207,181,143]]
};
function waterBand(m){const w=m.regional.design.waterBody;return w?Math.ceil(sat((m.terrain.waterLevel-w.low)/(w.high-w.low))*12):0;}
function version(m){return 'relief/'+(m.terrain.barrierRevision||0)+'/'+waterBand(m)+'/'+(m.walkSurface?.state?.unlocked?1:0)+'/'+(m.terrain.riverSections?.length||0);}
function segment(ax,ay,bx,by,width){
  const dx=bx-ax,dz=(by-ay)/D,r=width*.55;
  return {ax,ay,dx,dz,l2:dx*dx+dz*dz||1,width,left:Math.min(ax,bx)-r,right:Math.max(ax,bx)+r,top:Math.min(ay,by)-r*D,bottom:Math.max(ay,by)+r*D};
}
function density(x,y,line){
  const dx=x-line.ax,dz=(y-line.ay)/D,t=sat((dx*line.dx+dz*line.dz)/line.l2);
  return sat((line.width*.55-Math.hypot(dx-line.dx*t,dz-line.dz*t))/(line.width*.18));
}
function bridgeSpec(m){
  const d=m.regional.design,o=m.terrain.origin,sites=m.regional.sites,deck=[],lines=[],ferry=[];
  for(const [x,y,rx,ry] of d.relief.spans||[])deck.push(segment(o.x+x-rx,o.y+y,o.x+x+rx,o.y+y,2*ry/D));
  for(const [a,b,at,length,width] of d.skybridges||[]){
    const p=sites[a],q=sites[b],dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy/D),cx=p.x+dx*at,cy=p.y+dy*at;
    const span=(length+230)/(2*len);deck.push(segment(cx-dx*span,cy-dy*span,cx+dx*span,cy+dy*span,width));
  }
  const concourse=d.concourse;
  if(m.terrain.stormChannel)for(const b of m.terrain.stormChannel.bridges){
    deck.push(segment(o.x+b.x+b.start*b.ux,o.y+(b.z+b.start*b.uz)*D,
      o.x+b.x+b.end*b.ux,o.y+(b.z+b.end*b.uz)*D,2*b.half));
  }
  if(concourse&&m.walkSurface){const t=m.walkSurface;deck.push({...segment(t.foot,t.uy,t.ux+130,t.uy,2*concourse.halfDepth/D),raised:true});ferry.push([[t.lx,t.ly],[t.ux,t.uy]]);}
  if(m.walkSurface?.platform){
    const bay=m.walkSurface.platform,st=concourse.station;
    const q=(st.across[0]+st.across[1])*.5,s=(st.stair[0]+st.stair[1])*.5;
    const span=(a,b,width)=>deck.push({...segment(o.x+a.x,o.y+a.z*D,o.x+b.x,o.y+b.z*D,width),raised:true});
    span(bay.point(st.along[0],q),bay.point(st.along[1],q),st.across[1]-st.across[0]);
    span(bay.stairPoint(s,0),bay.stairPoint(s,1),st.stair[1]-st.stair[0]);
  }
  for(const [i,walk] of (d.wetland?.walks||[]).entries())for(let j=1;j<walk.length;j++){
    const a=walk[j-1],b=walk[j];lines.push(segment(o.x+a[0],o.y+a[1],o.x+b[0],o.y+b[1],i===2?177:i===3?338:228));
  }
  const plain=m.terrain.floodplain;
  if(plain){
    for(const span of [...plain.shore,...plain.roots.filter((_,i)=>plain.growth[i]===1)]){
      let a=span.sample(0);
      for(let j=1;j<=8;j++){
        const b=span.sample(j/8);lines.push(segment(a.x,a.y,b.x,b.y,2*span.half));a=b;
      }
    }
  }
  const quarter=m.terrain.merchantQuarter;
  const research=m.terrain.research;
  if(research?.intake){
    for(const span of research.intake.decks)lines.push(segment(span.a.x,span.a.y,span.b.x,span.b.y,span.half*2));
  }
  if(quarter){
    const {left,right,y,half}=quarter.street;
    lines.push(segment(left,y,right,y,half*2));
    for(const lot of quarter.lots){
      const front=lot.y+90*D;
      lines.push(segment(lot.x-lot.width/2,front,lot.x+lot.width/2,front,150));
      if(lot.kind!=='BondedWarehouse')continue;
      const shut=lot===quarter.passage&&quarter.gates.some(g=>m.terrain.hitsStructure(g.x,g.y,1));
      if(!shut)lines.push(segment(lot.x,front,lot.x,lot.y-(lot.depth+70)*D,quarter.spec.passage.clearWidth));
    }
  }
  const route=d.exploration||globalThis.PF?.explorationRoutes?.find(r=>r.sector===m.regional.no);
  const vehicle=d.service?.ferry||route?.sites;
  if(vehicle){const a=vehicle.west||vehicle.lower,b=vehicle.east||vehicle.upper;if(a&&b)ferry.push([[o.x+a[0],o.y+a[1]],[o.x+b[0],o.y+b[1]]]);}
  const river=(m.terrain.riverSections||[]).slice(1).map((b,i)=>{
    const a=m.terrain.riverSections[i],pad=Math.max(a[2],b[2]);
    return {...segment(a[0],a[1],b[0],b[1],pad),left:Math.min(a[0],b[0])-pad,right:Math.max(a[0],b[0])+pad,
      top:Math.min(a[1],b[1])-pad*D,bottom:Math.max(a[1],b[1])+pad*D,ar:a[2],br:b[2],ah:a[3],bh:b[3]};
  });
  return {deck,lines,ferry,river};
}
function* build(m,draft){
  const t=m.terrain,d=m.regional.design,B=m.B||t.bounds,w=B.r-B.l,h=B.b-B.t,max=Math.max(w,h/D);
  const resolution=draft?64:198,nx=Math.ceil(resolution*w/max)+1,ny=Math.ceil(resolution*h/(D*max))+1,dx=w/(nx-1),dy=h/(ny-1),size=nx*ny;
  const heights=new Float32Array(size),walkHeights=new Float32Array(size),roads=new Float32Array(size),lanes=new Float32Array(size),decks=new Float32Array(size),blocked=new Uint8Array(size),walkable=new Uint8Array(size),wet=new Uint8Array(size);
  const revision=t.barrierRevision||0,wetIndices=[],routes=bridgeSpec(m),o=t.origin,flood=d.waterBody,hall=t.receivingHall;let lo=Infinity,hi=-Infinity;
  for(let j=0;j<ny;j++){
   const rowY=B.t+j*dy,river=routes.river.filter(r=>rowY>=r.top&&rowY<=r.bottom),lanesHere=routes.lines.filter(r=>rowY>=r.top&&rowY<=r.bottom);
   for(let i=0;i<nx;i++){
    const k=j*nx+i,x=B.l+i*dx,y=rowY,s=t.sample(x,y),garden=t.floodplain?.floor(x,y,10);
    const roadHeight=garden??(t.research||t.stormChannel||d.relief.spans?t.height(x,y):s.height);
    const h0=t.beneathDeck?t.beneathDeck(x,y,s.height):s.height;heights[k]=h0;walkHeights[k]=roadHeight;
    lo=Math.min(lo,h0);hi=Math.max(hi,roadHeight);
    const can=t.walkable(x,y,12);blocked[k]=!can&&t.hitsStructure(x,y,12)?1:0;walkable[k]=can?1:0;
    roads[k]=s.road;
    for(const line of lanesHere)if(x>=line.left&&x<=line.right)lanes[k]=Math.max(lanes[k],density(x,y,line));
    let onDeck=garden!=null||t.research?.floor(x,y,10)!=null?1:0;
    for(const v of routes.deck){const xx=x-v.ax,zz=(y-v.ay)/D,p=(xx*v.dx+zz*v.dz)/v.l2;
      if(p>=0&&p<=1&&Math.abs(xx*v.dz-zz*v.dx)/Math.sqrt(v.l2)<v.width*.5){
        onDeck=1;
        if(v.raised){walkHeights[k]=m.walkSurface.deckHeight(x);hi=Math.max(hi,walkHeights[k]);}
      }}
    if(hall?.lowFloor(x,y)!=null)onDeck=1;
    if(hall?.upperFloor(x,y,0,false)!=null){onDeck=1;walkHeights[k]=hall.high;hi=Math.max(hi,hall.high);}
    decks[k]=onDeck;
    if(d.relief.basins?.some(([cx,cy,rx,ry])=>Math.abs(x-o.x-cx)<rx&&Math.abs(y-o.y-cy)<ry))wet[k]=2;
    if(t.research?.intake&&h0<t.research.intake.spec.waterline&&t.research.hollow(x,y)>0)wet[k]=2;
    if(t.floodplain&&h0<t.floodplain.waterHeight&&t.floodplain.profile(x,y)<1)wet[k]=2;
    if(t.stormChannel){
      if(t.stormChannel.wet(x,y,t.baseHeight))wet[k]=walkable[k]?1:2;
    }else for(const reach of river){
      if(x<reach.left||x>reach.right)continue;
      const xx=x-reach.ax,zz=(y-reach.ay)/D,f=sat((xx*reach.dx+zz*reach.dz)/reach.l2);
      if(Math.hypot(xx-f*reach.dx,zz-f*reach.dz)<lerp(reach.ar,reach.br,f)&&h0<lerp(reach.ah,reach.bh,f)){wet[k]=walkable[k]?1:2;break;}
    }
    if(flood){const [cx,cy,rx,ry]=flood.plan;if(Math.hypot((x-o.x-cx)/rx,(y-o.y-cy)/ry)<1)wetIndices.push(k);}
    if((i&15)===15)yield;
   }
   yield;
  }
  return {B,nx,ny,dx,dy,lo,hi,heights,walkHeights,roads,lanes,decks,blocked,walkable,wet,wetIndices,routes,revision,band:-1,unlocked:!!m.walkSurface?.state?.unlocked,river:t.riverSections};
}
function* surveyModel(m,draft=false){
  const store=draft?drafts:models;
  let s=store.get(m);if(!s||s.revision!==(m.terrain.barrierRevision||0)||s.unlocked!==!!m.walkSurface?.state?.unlocked||s.river!==m.terrain.riverSections){s=yield* build(m,draft);store.set(m,s);}
  const band=waterBand(m);
  if(s.band!==band){
    s.band=band;s.previous=s.cached||s.previous;s.cached=null;
    const w=m.regional.design.waterBody;
    if(w){const level=lerp(w.low,w.high,band/12);for(const k of s.wetIndices){
      const x=s.B.l+(k%s.nx)*s.dx,y=s.B.t+Math.floor(k/s.nx)*s.dy;
      s.wet[k]=s.walkHeights[k]+w.wadingDepth<level?2:s.walkHeights[k]<level?1:0;
      s.walkable[k]=s.wet[k]!==2&&m.terrain.walkable(x,y,12)?1:0;
    }}
  }
  return s;
}
function* drawSurvey(m,draft=false){
  const requested=version(m),s=yield* surveyModel(m,draft);if(s.cached&&s.readyVersion===requested)return s.cached;
  const B=s.B,w=B.r-B.l,h=B.b-B.t,scale=(draft?162:548)/Math.max(w,h),width=Math.ceil(w*scale),height=Math.ceil(h*scale);
  const pixels=s.previous?s.previous.pixels.slice():new Uint8ClampedArray(width*height*4);
  const theme=themes[m.regional.design.biome]||themes.pilbara,[low,high,trail,deck]=theme;
  const {heights:H,roads:R,lanes:C,decks:E,blocked:L,walkable:A,wet:W,nx,ny,dx,dy}=s,range=Math.max(100,s.hi-s.lo),interval=range>900?100:range>450?60:40;
  const water=[32,89,103],bank=[78,123,118],urban=m.regional.design.biome==='darknet',hasLanes=!!s.routes.lines.length;
  const concourse=!!(m.regional.design.concourse&&m.walkSurface),hall=m.terrain.receivingHall;
  const px=(x,y)=>[(x-B.l)/w*width,(y-B.t)/h*height];
  let left=0,top=0,right=width,bottom=height;
  if(s.previous){
    // Drainage changes only the authored flood ellipse. Preserve the rest of
    // the last valid chart and repaint its shoreline, including a sample halo.
    const [x,y,rx,ry]=m.regional.design.waterBody.plan,o=m.terrain.origin;
    const a=px(o.x+x-rx-dx,o.y+y-ry-dy),b=px(o.x+x+rx+dx,o.y+y+ry+dy);
    left=Math.max(0,Math.floor(a[0]));top=Math.max(0,Math.floor(a[1]));
    right=Math.min(width,Math.ceil(b[0]));bottom=Math.min(height,Math.ceil(b[1]));
  }
  for(let j=top;j<bottom;j++){
    const v=(j+.5)*(ny-1)/height,row=Math.min(ny-2,Math.floor(v)),ry=v-row;
    for(let i=left;i<right;i++){
      const u=(i+.5)*(nx-1)/width,col=Math.min(nx-2,Math.floor(u)),rx=u-col,k=row*nx+col,q=k+(rx>=.5?1:0)+(ry>=.5?nx:0);
      const a=H[k],b=H[k+1],c=H[k+nx],d=H[k+nx+1];
      const z=lerp(lerp(a,b,rx),lerp(c,d,rx),ry),slopeX=lerp(b-a,d-c,ry)/dx,slopeZ=lerp(c-a,d-b,rx)*D/dy;
      const light=Math.max(-.31,Math.min(.32,.56*slopeX+.71*slopeZ)),alt=sat(.15+.78*(z-s.lo)/range+light);
      const slope=Math.hypot(slopeX,slopeZ),step=Math.abs(z/interval-Math.round(z/interval))*interval;
      const ink=sat(1-step/(.08+Math.min(9,slope*12)))*Math.min(1,slope*15);
      const route=lerp(lerp(R[k],R[k+1],rx),lerp(R[k+nx],R[k+nx+1],rx),ry);
      const lane=hasLanes?lerp(lerp(C[k],C[k+1],rx),lerp(C[k+nx],C[k+nx+1],rx),ry):0;
      const platform=lerp(lerp(E[k],E[k+1],rx),lerp(E[k+nx],E[k+nx+1],rx),ry),can=A[q],wet=W[q];
      const structure=lerp(lerp(L[k],L[k+1],rx),lerp(L[k+nx],L[k+nx+1],rx),ry);
      const overhead=platform>.35&&(concourse||s.walkHeights[q]===hall?.high),wantsDeck=platform>.5&&(can||overhead);
      const sea=wet&&!wantsDeck,road=can&&wet!==2?sat((route-.20)/.60):0;
      const atlasEdge=platform>.35&&platform<.64&&(can||overhead),roof=urban&&s.walkHeights[q]-z<160;
      const idx=(j*width+i)*4;
      for(let ch=0;ch<3;ch++){
        let val=lerp(low[ch],high[ch],alt)*(1-.31*ink);
        if(!can&&!wet&&structure<.5)val*=.73;
        if(sea)val=wet===2?water[ch]+Math.min(10,(s.walkHeights[q]-s.lo)/22):bank[ch];
        else if(structure>0){
          const edge=1-Math.abs(structure-.5)*2,face=roof?lerp(low[ch],high[ch],.31):low[ch]*.72;
          val=lerp(val,face,structure*.88)+edge*(roof?17:4);
        }
        if(road)val=lerp(val,trail[ch]+light*25,road*.83)*(1-.25*(1-road));
        if(lane&&can&&wet!==2)val=lerp(val,deck[ch],lane*.85);
        if(wantsDeck)val=lerp(val,deck[ch],overhead&&concourse&&!s.unlocked?.51:.82);
        if(atlasEdge)val=lerp(val,deck[ch]+26,.80);
        pixels[idx+ch]=val;
      }
      pixels[idx+3]=255;
      if((i&255)===255)yield;
    }
    yield;
  }
  // A dashed transit line is deliberately distinct from continuous pedestrian ink.
  // Its endpoints share the existing vehicle's boarding coordinates.
  // Small canopy symbols locate the field's actual mature trees. Their screen
  // footprint is cartographic and makes no changes to the walking mask.
  const forest=m.regional.design.wetland;
  if(forest)for(const [x,y,height,angle] of forest.forest.concat(forest.foreground)){
    const [cx,cy]=px(m.terrain.origin.x+x,m.terrain.origin.y+y),r=(draft?1.6:3.3)*height/1000;
    for(let j=Math.floor(-r);j<=Math.ceil(r);j++)for(let i=Math.floor(-r);i<=Math.ceil(r);i++){
      const X=Math.round(cx+i),Y=Math.round(cy+j);if(X<left||X>=right||Y<top||Y>=bottom)continue;
      const d=Math.hypot(i,j*1.15),radius=r*(.83+.16*Math.cos(5*Math.atan2(j,i)+angle));
      if(d>radius+.35)continue;const k=(Y*width+X)*4,edge=d>radius-.80,c=edge?[38,67,52]:[89,126,78];
      for(let ch=0;ch<3;ch++)pixels[k+ch]=lerp(pixels[k+ch],c[ch],.83);
    }
  }
  for(const [a,b] of s.routes.ferry){const A=px(...a),B=px(...b),length=Math.hypot(A[0]-B[0],A[1]-B[1]);
    for(let i=0;i<=Math.ceil(length);i++){
      if(i>2&&i<length-2&&i%9>4)continue;const t=sat(i/(length||1)),x=Math.round(lerp(A[0],B[0],t)),y=Math.round(lerp(A[1],B[1],t));
      for(let j=0;j<2;j++)if(x>=0&&x<width&&y+j>=0&&y+j<height){const k=((y+j)*width+x)*4;pixels[k]=222;pixels[k+1]=173;pixels[k+2]=102;}
    }
  }
  s.previous=null;s.readyVersion=requested;return s.cached={width,height,pixels,draft};
}
function finish(iterator){let r;do{r=iterator.next();}while(!r.done);return r.value;}
const model=m=>finish(surveyModel(m)),render=m=>finish(drawSurvey(m));
const jobs=new WeakMap();
function peek(m){
  const v=version(m),full=models.get(m),draft=drafts.get(m);
  if(full?.readyVersion===v)return full.cached;
  return draft?.readyVersion===v?draft.cached:null;
}
function prepare(m,ready){
  const existing=jobs.get(m);if(existing){existing.ready=ready;return;}
  if(peek(m)?.draft===false)return;
  const job={ready};jobs.set(m,job);
  function begin(){
    job.requested=version(m);job.draft=!peek(m);job.iter=drawSurvey(m,job.draft);
    job.started=performance.now();job.steps=0;job.slices=0;job.cpu=0;
  }
  // Busy software-rendered WebViews may have no idle deadlines for minutes.
  // Timer tasks yield to input/painting between slices and make progress under load.
  function schedule(){setTimeout(run,job.draft?0:8);}
  function run(){
    if(typeof window!=='undefined'&&window.PF.field.M!==m){jobs.delete(m);return;}
    if(job.requested!==version(m))begin();
    const started=performance.now(),budget=job.draft?2.6:2.1;job.slices++;
    do{
      const p=job.iter.next();job.steps++;
      if(p.done){
        job.cpu+=performance.now()-started;
        const profile={steps:job.steps,slices:job.slices,cpuMs:job.cpu,wallMs:performance.now()-job.started};
        if(!job.draft)jobs.delete(m);
        job.ready(p.value,profile);
        if(job.draft){begin();schedule();}
        return;
      }
    }while(performance.now()-started<budget);
    job.cpu+=performance.now()-started;
    schedule();
  }
  begin();schedule();
}
const api={version,model,render,peek,prepare};
if(typeof window!=='undefined')window.PF.fieldSurvey=api;
if(typeof module!=='undefined')module.exports=api;
})();
