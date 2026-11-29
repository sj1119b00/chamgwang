// Platform footprints are shared by the terrain, bridge meshes and actor navigation.
(function(){
'use strict';
const D=.58,TAU=2*Math.PI;
function build(regional){
  const design=regional.design,spec=design.galleries,decks=[],spans=[],lookup=new Map();
  function platform(id,x,y,h,rx,rz,sides=8,rotation=Math.PI/8,outline){
    const z=y/D,polygon=Array.from({length:sides},(_,i)=>{
      const a=rotation+i*TAU/sides,r=outline?.(a);
      return [Math.cos(a)*(r??rx),Math.sin(a)*(r??rz)];
    });
    const edges=polygon.map(([px,pz],i)=>{
      const [qx,qz]=polygon[(i+1)%sides],l=Math.hypot(qx-px,qz-pz);
      return {x:px,z:pz,nx:-(qz-pz)/l,nz:(qx-px)/l};
    });
    const p={id,x,z,h,rx,rz,polygon,edges};
    decks.push(p);lookup.set(x+','+y,p);return p;
  }
  for(const [id,p] of Object.entries(regional.sites))platform(id,p.x,p.y,design.relief.elevations[id],...(spec.courts[id]||[540,540]));
  const ar=regional.arena;
  const regionMaps=globalThis.PF?.regionMaps||require('./regions');
  const arena=platform('arena',ar.x,ar.y,design.relief.elevations.G,ar.r*ar.design.aspect+65,ar.r+65,64,0,a=>regionMaps.radius(ar,a)+55);
  const chancery=spec.chancery&&surveyChancery(regional,spec.chancery);
  function limit(p,ux,uz){
    let reach=Infinity;
    for(const e of p.edges){
      const rate=ux*e.nx+uz*e.nz;
      if(rate<-.00001)reach=Math.min(reach,(e.x*e.nx+e.z*e.nz)/rate);
    }
    return reach;
  }
  for(const [ax,ay,bx,by,w] of regional.roads){
    const a=lookup.get(ax+','+ay);
    if(!a)continue;
    const b=lookup.get(bx+','+by)||(Math.abs(bx-ar.x)<5&&by<ar.y+ar.r*D+75?arena:platform('approach',bx,by,a.h,435,460));
    if(a===b||spans.some(s=>s.a===b&&s.b===a||s.a===a&&s.b===b))continue;
    const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz),ux=dx/l,uz=dz/l;
    spans.push({a,b,ux,uz,l,start:Math.min(limit(a,ux,uz)*.98,l*.49),end:Math.max(l-limit(b,-ux,-uz)*.98,l*.51),
      half:w*(spec.widthRatio??.36),minX:Math.min(a.x,b.x)-w,maxX:Math.max(a.x,b.x)+w,minZ:Math.min(a.z,b.z)-w,maxZ:Math.max(a.z,b.z)+w});
  }
  function margin(p,x,z){
    const dx=x-p.x,dz=z-p.z;
    if(Math.abs(dx)>p.rx+1||Math.abs(dz)>p.rz+1)return -Infinity;
    let d=Infinity;
    for(const e of p.edges)d=Math.min(d,(dx-e.x)*e.nx+(dz-e.z)*e.nz);
    return d;
  }
  function deckHeight(s,distance){
    const t=Math.max(0,Math.min(1,(distance-s.start)/(s.end-s.start)));
    return s.a.h+(s.b.h-s.a.h)*t;
  }
  function level(x,y,r=0){
    const step=chancery?.floor(x,y,r);
    if(step!=null)return step;
    const z=y/D;
    for(const p of decks)if(margin(p,x,z)>=r)return p.h;
    for(const s of spans){
      if(x<s.minX||x>s.maxX||z<s.minZ||z>s.maxZ)continue;
      const dx=x-s.a.x,dz=z-s.a.z,t=dx*s.ux+dz*s.uz;
      if(t>=0&&t<=s.l&&Math.abs(-dx*s.uz+dz*s.ux)<=s.half-r)return deckHeight(s,t);
    }
    return null;
  }
  return {decks,spans,margin,level,deckHeight,chancery,lowerWards:spec.lowerWards,bottom:spec.bottom+Math.min(...decks.map(p=>p.h))};
}
// The chancery stairs, stone parapets, reading desk and chart share the architect's survey.
// Local north runs up the stairs, away from the front of the existing witness portal.
function surveyChancery(regional,spec){
  const [id,dx,dy]=spec.anchor,p=regional.sites[id],x=p.x+dx,y=p.y+dy,h=regional.design.relief.elevations[id];
  const {scale,stair,landing}=spec,world=(east,north)=>({x:x+east*scale,y:y-north*scale*D});
  function floor(px,py,radius=0){
    const n=(y-py)/(scale*D),e=Math.abs(px-x)/scale,r=radius/scale;
    if(n<stair.start||n>landing.end-r||e>(n<stair.end?stair.half:landing.half)-r)return null;
    const step=Math.min(stair.steps,1+Math.floor((n-stair.start)*stair.steps/(stair.end-stair.start)));
    return h+scale*stair.rise*step/stair.steps;
  }
  function mouth(px,z){
    const n=(y/D-z)/scale;
    return n>=stair.start-.48&&n<=landing.end&&Math.abs(px-x)<(stair.half+.83)*scale;
  }
  function box(e,n,rx,rz){
    const c=world(e,n);
    return [c.x-regional.sites.O.x,c.y-regional.sites.O.y,rx*scale,rz*scale*D,0];
  }
  const walls=[];
  for(const [start,end,half] of [[stair.start,stair.end,stair.half],[stair.end,landing.end,landing.half]]){
    for(const side of [-1,1])walls.push(box(side*(half+.16),(start+end)*.5,.16,(end-start)*.5));
  }
  walls.push(box(0,landing.end+.25,landing.half,.25),box(...spec.readingDesk,.50,.27));
  return {x,y,h,world,floor,mouth,walls,spec,desk:world(...spec.readingDesk)};
}
// The plan uses horizontal world coordinates. Applying the game's depth factor here
// keeps the hero, gates, and both maps in the same survey as swept collision.
function drawPlan(ctx,terrain,design,scale){
  const gallery=terrain.galleries,royal=design.galleries.style==='royal';
  const stone=royal?'#716981':'#805c4c',trim=royal?'#bbae97':'#bc8b65',deep=royal?'#302e40':'#392d2d';
  const depths=gallery.decks.map(p=>p.h),lowest=Math.min(...depths),highest=Math.max(...depths);
  ctx.save();ctx.scale(1,D);ctx.lineJoin='round';ctx.lineWidth=1.35/scale;
  function outline(points){
    ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);
    ctx.closePath();
  }
  for(const s of gallery.spans){
    const extent=(distance,side)=>[s.a.x+s.ux*distance-side*s.uz*s.half,s.a.z+s.uz*distance+side*s.ux*s.half];
    outline([extent(0,-1),extent(s.l,-1),extent(s.l,1),extent(0,1)]);
    ctx.fillStyle=deep;ctx.fill();ctx.strokeStyle=trim;ctx.stroke();
    if(Math.abs(s.b.h-s.a.h)>45){
      const mid=(s.start+s.end)*.5,sign=Math.sign(s.b.h-s.a.h);
      for(const offset of [-21,21]){
        const x=s.a.x+s.ux*(mid+offset),z=s.a.z+s.uz*(mid+offset);
        ctx.beginPath();ctx.moveTo(x-s.uz*35,z+s.ux*35);
        ctx.lineTo(x+s.ux*28*sign,z+s.uz*28*sign);ctx.lineTo(x+s.uz*35,z-s.ux*35);ctx.stroke();
      }
    }
  }
  for(const p of gallery.decks){
    outline(p.polygon.map(([x,z])=>[p.x+x,p.z+z]));
    ctx.fillStyle=stone;ctx.fill();ctx.strokeStyle=trim;ctx.stroke();
    const elevation=(p.h-lowest)/Math.max(1,highest-lowest);
    ctx.fillStyle='rgba(240,216,188,'+(elevation*.24)+')';ctx.fill();
  }
  if(gallery.chancery){
    const c=gallery.chancery,{stair,landing}=c.spec;
    const pt=(e,n)=>{const p=c.world(e,n);return [p.x,p.y/D];};
    outline([pt(-stair.half,stair.start),pt(stair.half,stair.start),pt(stair.half,stair.end),
      pt(landing.half,stair.end),pt(landing.half,landing.end),pt(-landing.half,landing.end),pt(-landing.half,stair.end),pt(-stair.half,stair.end)]);
    ctx.fillStyle=stone;ctx.fill();ctx.strokeStyle=trim;ctx.stroke();
  }
  if(terrain.foundry){
    const f=terrain.foundry;
    for(const area of f.areas){
      outline(area.outline.map(([e,n])=>{const p=f.point(e,n);return [p.x,p.y/D];}));
      ctx.fillStyle=area.id==='ramp'?'#a27a61':'#8b6452';ctx.fill();ctx.strokeStyle=trim;ctx.stroke();
    }
  }
  if(terrain.cloister){
    const f=terrain.cloister;
    for(const area of f.areas){
      outline(area.outline.map(([u,v])=>{const p=f.point(u,v);return [p.x,p.y/D];}));
      ctx.fillStyle=area.id==='hall'?'#9685a7':area.id==='ramp'?'#82718c':stone;
      ctx.fill();ctx.strokeStyle=trim;ctx.stroke();
    }
  }
  const machine=design.exploration;
  if(machine?.sites.lower&&machine.sites.upper){
    const points=[machine.sites.lower,machine.sites.upper].map(([x,y])=>[terrain.origin.x+x,(terrain.origin.y+y)/D]);
    ctx.setLineDash([32,20]);ctx.lineWidth=2/scale;ctx.strokeStyle='#efd18c';
    ctx.beginPath();ctx.moveTo(...points[0]);ctx.lineTo(...points[1]);ctx.stroke();ctx.setLineDash([]);
    for(const [x,z] of points){ctx.fillStyle='#f1d29b';ctx.fillRect(x-26,z-26,52,52);}
  }
  const bridge=terrain.phaseBridge;
  if(bridge?.state.armed){
    ctx.strokeStyle='#c9a4ef';ctx.lineWidth=2/scale;
    for(const p of bridge.pieces){
      ctx.save();ctx.translate(p.x,p.y/D);ctx.rotate(-p.yaw);
      ctx.fillStyle='#72618d';ctx.fillRect(-p.width*.45,-p.length*.4,p.width*.9,p.length*.8);
      ctx.strokeRect(-p.width*.45,-p.length*.4,p.width*.9,p.length*.8);ctx.restore();
    }
    const v=bridge.vault;
    ctx.beginPath();ctx.ellipse(v.x,v.y/D,v.rx,v.rz,0,0,TAU);
    ctx.fillStyle=stone;ctx.fill();ctx.stroke();
  }
  ctx.restore();
}
if(typeof window!=='undefined')window.PF.galleries={build,drawPlan};
if(typeof module!=='undefined')module.exports={build,drawPlan};
})();
