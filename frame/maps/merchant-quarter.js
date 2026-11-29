(function(){
'use strict';
const D=.58;
function build(spec,origin){
  const lots=[],walls=[];
  for(const [block,first,front,entries] of spec.blocks){
    let west=first;
    for(const [id,kind] of entries){
      const [width,depth]=spec.types[kind],east=west+width,mid=(west+east)/2;
      const lot={id,kind,block,x:origin.x+mid,y:origin.y+front,width,depth};
      lots.push(lot);
      // Both bonded sheds have a real cart vault. Their side masonry belongs
      // to the same survey as the visible facades and the navigation mesh.
      const pier=(a,b)=>walls.push([(a+b)/2,front-depth*.5*D,(b-a)/2,depth*.5*D,0]);
      if(kind==='BondedWarehouse'){
        pier(west,mid-spec.passage.clearWidth/2);pier(mid+spec.passage.clearWidth/2,east);
      }else pier(west,east);
      west=east;
    }
  }
  const passage=lots.find(l=>l.id===spec.passage.id);
  function at(e,n){return {x:passage.x+e,y:passage.y-n*D};}
  function local(x,y){return {e:x-passage.x,n:(passage.y-y)/D};}
  const stops=[spec.passage.shutterInset,passage.depth-spec.passage.shutterInset];
  const chains=[at(-65,-58),at(65,passage.depth+58)];
  const gates=stops.map(n=>({...at(0,n),rx:spec.passage.clearWidth/2,rz:6}));
  const wire=spec.dispatchWire.map(([dx,dy])=>{
    walls.push([dx,dy,12,12*D,0]);return {x:origin.x+dx,y:origin.y+dy};
  });
  const [west,east,cy,half]=spec.crossStreet;
  const street={left:origin.x+west,right:origin.x+east,y:origin.y+cy,half};
  const bounds={l:Math.min(...lots.map(l=>l.x-l.width/2),street.left),r:Math.max(...lots.map(l=>l.x+l.width/2),street.right),
    t:Math.min(...lots.map(l=>l.y-(l.depth+88)*D)),b:Math.max(...lots.map(l=>l.y+170*D))};
  function pavingLift(x,y){
    if(x<bounds.l||x>bounds.r||y<bounds.t||y>bounds.b)return 0;
    const inStreet=x>=street.left&&x<=street.right&&Math.abs(y-street.y)<=street.half*D;
    let lift=inStreet ? .8 : 0;
    for(const l of lots){
      if(Math.abs(x-l.x)>l.width/2)continue;
      const z=(y-l.y)/D;
      if(z>=0&&z<=170)return z<53?5.6:z<58?5.6-(z-53)*.82:1.5;
      if(z<0&&z>=-l.depth&&l.kind==='BondedWarehouse'&&Math.abs(x-l.x)<=83)return 5.6+4.1*z/l.depth;
      if(z<=-l.depth&&z>=-l.depth-88)lift=1.5;
    }
    return lift;
  }
  return {spec,lots,walls,passage,at,local,stops,chains,gates,street,wire,pavingLift};
}
const api={build};
if(typeof window!=='undefined')window.PF.merchantQuarter=api;
if(typeof module!=='undefined')module.exports=api;
})();
