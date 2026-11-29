// Local east/north measurements are shared by the hall model, actors and map.
(function(){
'use strict';
const depth=.58;
function build(spec,origin){
  const x=origin.x+spec.anchor[0],y=origin.y+spec.anchor[1];
  const point=(e,n)=>({x:x+e,y:y-depth*n}),local=(wx,wy)=>({e:wx-x,n:(y-wy)/depth});
  const [left,right,front,back]=spec.gallery,[carEast,carNorth]=spec.car;
  const gallery=[[left,front],[right,front],[right,back],[left,back]];
  // The joined polygon has no edge at the west car door.
  const landed=[[left,front],[right,front],[right,-carNorth],[carEast,-carNorth],
    [carEast,carNorth],[right,carNorth],[right,back],[left,back]];
  const [we,ea,so,no]=spec.apron,slip=spec.slip,[a,b]=slip.start;
  const de=slip.end[0]-a,dn=slip.end[1]-b,length=Math.hypot(de,dn),ue=de/length,un=dn/length;
  function lowFloor(wx,wy,r=0){
    const e=wx-x,n=(y-wy)/depth;
    if(e>=we+r&&e<=ea-r&&n>=so+r&&n<=no-r)return spec.low;
    const along=(e-a)*ue+(n-b)*un,cross=(e-a)*un-(n-b)*ue;
    if(along<0||along>length||Math.abs(cross)>slip.half-r)return null;
    const t=Math.max(0,(along-85)/(length-85));
    return spec.low+(slip.landingHeight-spec.low)*t;
  }
  function upperFloor(wx,wy,r=0,carAtHigh=true){
    const e=wx-x,n=(y-wy)/depth;
    const inGallery=e>=left&&e<=right&&n>=front&&n<=back;
    const inCar=carAtHigh&&Math.abs(e)<=carEast&&Math.abs(n)<=carNorth;
    if(!inGallery&&!inCar)return null;
    const polygon=carAtHigh?landed:gallery;
    for(let i=0;i<polygon.length;i++){
      const [ae,an]=polygon[i],[be,bn]=polygon[(i+1)%polygon.length];
      const nearE=Math.max(Math.min(ae,be),Math.min(e,Math.max(ae,be)));
      const nearN=Math.max(Math.min(an,bn),Math.min(n,Math.max(an,bn)));
      if((e-nearE)**2+(n-nearN)**2<r*r)return null;
    }
    return spec.high;
  }
  const [deskE,deskN]=spec.stampDesk;
  function canStand(wx,wy,r,car){
    if(upperFloor(wx,wy,r,car)==null)return false;
    const e=Math.abs(wx-x-deskE)-27,n=Math.abs((y-wy)/depth-deskN)-18;
    return (e>0||n>0)&&Math.hypot(Math.max(0,e),Math.max(0,n))>=r;
  }
  function resolveUpper(ax,ay,bx,by,r=34,carAtHigh=true){
    const steps=Math.max(1,Math.ceil(Math.hypot(bx-ax,(by-ay)/depth)/24));
    const dx=(bx-ax)/steps,dy=(by-ay)/steps;let blocked=false;
    for(let i=0;i<steps;i++){
      if(canStand(ax+dx,ay+dy,r,carAtHigh)){ax+=dx;ay+=dy;continue;}
      blocked=true;
      if(dx&&canStand(ax+dx,ay,r,carAtHigh))ax+=dx;
      else if(dy&&canStand(ax,ay+dy,r,carAtHigh))ay+=dy;
      else break;
    }
    return {x:ax,y:ay,blocked};
  }
  const boxes=[...spec.piers,spec.rear,...spec.masts,spec.counterweight,[...spec.lowerDesk,30,18]];
  const walls=boxes.map(([e,n,w,d])=>[spec.anchor[0]+e,spec.anchor[1]-n*depth,w,d*depth,0]);
  const [refugeE,refugeN,r]=spec.refuge;
  const refuge={...point(refugeE,refugeN),r,kind:'bondedHall',id:spec.id,label:'보세 화물 접수장'};
  return {x,y,spec,low:spec.low,high:spec.high,point,local,lowFloor,upperFloor,resolveUpper,walls,refuge,lift:point(0,0),
    lowerCall:point(...spec.lowerCall),upperCall:point(...spec.upperCall),lowerDesk:point(...spec.lowerDesk),stampDesk:point(...spec.stampDesk)};
}
const api={build};
if(typeof window!=='undefined')window.PF.guildHallSurvey=api;
if(typeof module!=='undefined')module.exports=api;
})();
