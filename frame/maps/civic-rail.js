// Arc-length timetable and the raised surfaces of a request-stop platform.
(function(){
'use strict';
const D=.58;
function createTrain(spec){
  const speed=spec.cruise,brake=spec.brakeSeconds,stop=spec.stopAt;
  const distance=speed*brake*.5,brakeAt=stop-distance;
  const door=spec.doorSeconds,hold=spec.dwellSeconds;
  const s={position:.21,phase:'coast',elapsed:0,speed,doors:0,atBay:false};
  function phase(name){s.phase=name;s.elapsed=0;}
  s.step=function(dt,stopRequested){
    let left=Math.max(0,dt);
    while(left>1e-7){
      if(s.phase==='coast'){
        const until=(brakeAt-s.position+1)%1/speed;
        if(!stopRequested||until>left){s.position=(s.position+left*speed)%1;return;}
        left-=until;s.position=brakeAt;phase('brake');
        continue;
      }
      const duration=s.phase==='dwell'?hold:brake;
      const advance=Math.min(left,duration-s.elapsed);
      left-=advance;s.elapsed+=advance;
      const t=s.elapsed/duration;
      if(s.phase==='brake'){
        s.position=brakeAt+distance*t*(2-t);s.speed=speed*(1-t);
        if(t>=1){phase('dwell');s.position=stop;s.speed=0;s.atBay=true;}
      }else if(s.phase==='dwell'){
        const f=Math.max(0,Math.min(1,s.elapsed/door,(hold-s.elapsed)/door));
        s.doors=f*f*(3-2*f);
        if(t>=1){phase('depart');s.atBay=false;s.doors=0;}
      }else{
        s.position=stop+distance*t*t;s.speed=speed*t;
        if(t>=1){phase('coast');s.speed=speed;}
      }
    }
  };
  return s;
}

function createPlatform(spec,origin,service){
  const st=spec.station,[cx,cy,trackLevel]=st.anchor;
  const len=Math.hypot(...st.tangent),ux=st.tangent[0]/len,uz=st.tangent[1]/len;
  const [s0,s1]=st.along,[q0,q1]=st.across,[a,b]=st.stair;
  const edgeZ=(spec.upper[1]-spec.halfDepth)/D;
  const level=s=>trackLevel+st.sill+s*st.grade;
  const footQ=s=>(edgeZ-cy/D-uz*s)/ux;
  const point=(s,q)=>({x:cx+ux*s-uz*q,z:cy/D+uz*s+ux*q});
  function local(x,y){
    const dx=x-origin.x-cx,dz=(y-origin.y-cy)/D;
    return {s:ux*dx+uz*dz,q:-uz*dx+ux*dz};
  }
  function stairPoint(s,t){
    const p=point(s,q1+(footQ(s)-q1)*t);
    return {...p,h:level(s)+(spec.deck-level(s))*t};
  }
  const hi=spec.upper[0]+130,lo=spec.foot-75,backZ=(spec.upper[1]+spec.halfDepth)/D;
  const outline=[
    {x:lo,z:backZ},{x:hi,z:backZ},{x:hi,z:edgeZ},point(b,footQ(b)),point(b,q1),
    point(s1,q1),point(s1,q0),point(s0,q0),point(s0,q1),point(a,q1),point(a,footQ(a)),{x:lo,z:edgeZ}
  ];
  const edges=outline.map((p,i)=>{
    const n=outline[(i+1)%outline.length],dx=n.x-p.x,dz=n.z-p.z;
    return {...p,dx,dz,nextZ:n.z,len2:dx*dx+dz*dz};
  });
  function contains(x,y,r=0,fixtures=true){
    const px=x-origin.x,pz=(y-origin.y)/D;
    if(service&&fixtures){
      const dx=Math.max(0,Math.abs(px-service.pressBody[0])-17);
      const dz=Math.max(0,Math.abs(pz-service.pressBody[1]/D)-14);
      if(dx*dx+dz*dz<=r*r)return false;
    }
    let inside=false;
    for(const e of edges){
      const dx=px-e.x,dz=pz-e.z;
      if((e.z>pz)!==(e.nextZ>pz)&&dx<e.dx*dz/e.dz)inside=!inside;
      if(r>0){
        const t=Math.max(0,Math.min(1,(dx*e.dx+dz*e.dz)/e.len2));
        const hx=dx-e.dx*t,hz=dz-e.dz*t;
        if(hx*hx+hz*hz<r*r)return false;
      }
    }
    return inside;
  }
  function heightAt(x,y,deckHeight){
    if(!contains(x,y,0,false))return null;
    if(y>=origin.y+edgeZ*D)return deckHeight(x);
    const {s,q}=local(x,y);
    if(q<=q1)return level(s);
    return level(s)+(spec.deck-level(s))*Math.min(1,(q-q1)/(footQ(s)-q1));
  }
  function resolve(ax,ay,bx,by,r){
    const n=Math.max(1,Math.ceil(Math.hypot(bx-ax,(by-ay)/D)/20));
    const dx=(bx-ax)/n,dy=(by-ay)/n;
    let x=ax,y=ay,blocked=false;
    for(let i=0;i<n;i++){
      if(contains(x+dx,y+dy,r)){x+=dx;y+=dy;continue;}
      blocked=true;
      if(dx&&contains(x+dx,y,r))x+=dx;
      else if(dy&&contains(x,y+dy,r))y+=dy;
      else break;
    }
    return {x,y,blocked};
  }
  return {point,local,footQ,stairPoint,level,heightAt,contains,resolve,outline};
}
const api={createPlatform,createTrain};
if(typeof module!=='undefined')module.exports=api;
if(typeof window!=='undefined')window.PF.civicRail=api;
})();
