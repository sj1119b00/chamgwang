// Local north is unsquashed world distance away from the south-facing fortress gate.
(function(){
'use strict';
const D=.58;
function build(spec,o,galleries,sitesById){
  const [dx,dy]=spec.anchor,x=o.x+dx,y=o.y+dy;
  const point=(e,n)=>({x:x+e,y:y-n*D});
  const local=(px,py)=>({e:px-x,n:(y-py)/D});
  const [west,start,south,north]=spec.landing,[,end,near,far]=spec.ramp;
  const rect=(l,r,b,t)=>[[l,b],[r,b],[r,t],[l,t]];
  const areas=[
    {id:'landing',outline:rect(west,start,south,north)},
    {id:'ramp',outline:rect(start,end,near,far)},
    {id:'terrace',outline:spec.terrace}
  ];
  // Only the external plan edges reduce cylinder clearance. The two shared
  // joins admit a full-sized actor even when its centre lies exactly on the seam.
  const [sw,...eastern]=spec.terrace;
  const outline=[[west,south],[start,south],[start,near],[end,near],sw,...eastern,
    [end,far],[start,far],[start,north],[west,north]];
  const east=Math.max(...outline.map(p=>p[0])),back=Math.max(...outline.map(p=>p[1])),front=Math.min(...outline.map(p=>p[1]));
  const edges=outline.map(([e,n],i)=>{
    const [u,v]=outline[(i+1)%outline.length],de=u-e,dn=v-n;
    return {e,n,u,v,de,dn,len2:de*de+dn*dn};
  });
  function deckHeight(e){
    const t=Math.max(0,Math.min(1,(e-start)/(end-start)));
    return spec.low+(spec.high-spec.low)*t;
  }
  function floor(px,py,r=0){
    const e=px-x,n=(y-py)/D;
    if(e<west||e>east||n<front||n>back)return null;
    let inside=false,onEdge=false;
    for(const v of edges){
      if((v.n>n)!==(v.v>n)&&e<v.e+(n-v.n)*v.de/v.dn)inside=!inside;
      const along=Math.max(0,Math.min(1,((e-v.e)*v.de+(n-v.n)*v.dn)/v.len2));
      const u=e-v.e-along*v.de,w=n-v.n-along*v.dn,d=u*u+w*w;
      if(r&&d<r*r-1e-6)return null;
      if(d<1e-10)onEdge=true;
    }
    return inside||onEdge?deckHeight(e):null;
  }
  function mouth(px,z){
    const e=px-x,n=y/D-z;
    return e>=west-33&&e<=start+20&&n>=south-20&&n<near+30;
  }
  const boxes=[...spec.piers,...spec.workshop,spec.railBed,spec.vessel,...Object.values(spec.equipment)];
  const walls=boxes.map(([e,n,re,rn])=>[dx+e,dy-n*D,re,rn*D,0]);
  const sites=Object.fromEntries(Object.entries(spec.sites).map(([id,p])=>[id,point(...p)]));
  // The regular 160-unit nav lattice can pass between the narrow ramp and
  // the arch mouths. These centre lines use the same sweep as ordinary pursuit.
  const [pierE,pierN,pierHalfE,pierHalfN]=spec.piers[0];
  const machineEdge=Math.max(spec.vessel[1]+spec.vessel[3],spec.railBed[1]+spec.railBed[3]);
  const aisles={west:(end+pierE-pierHalfE)/2,front:(machineEdge+pierN-pierHalfN)/2,rear:(back+pierN+pierHalfN)/2};
  const turn=point(aisles.west,115),frontTurn=point(aisles.west,aisles.front),backLane=point(aisles.west,aisles.rear);
  const eastLane=point(365,aisles.rear),throat=point(0,aisles.rear),frontGate=point(0,aisles.front);
  const routes=[[sitesById.O,sitesById.F,point(-680,south),point(-680,115),point(start,115),point(end,115),
    turn,backLane,throat,eastLane,sites.weigh],[throat,point(0,30),sites.tap],[throat,sites.stamp],
    [turn,frontTurn,frontGate,point(365,aisles.front),sites.weigh],[frontGate,point(0,30)]];
  const spans=[];
  for(const route of routes)for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],dx=b.x-a.x,dz=(b.y-a.y)/D,length=Math.hypot(dx,dz);
    spans.push({a,ux:dx/length,uz:dz/length,length,height(t){
      const px=a.x+dx*t,py=a.y+dz*t*D;
      return galleries.level(px,py)??floor(px,py);
    }});
  }
  return {spec,x,y,point,local,outline,areas,deckHeight,floor,walls,mouth,sites,spans,aisles,
    near:(px,py)=>px>=x+west-54&&px<=x+east+54&&py>=y-(back+54)*D&&py<=y-(front-54)*D};
}
const api={build};
if(typeof window!=='undefined')window.PF.foundrySurvey=api;
if(typeof module!=='undefined')module.exports=api;
})();
