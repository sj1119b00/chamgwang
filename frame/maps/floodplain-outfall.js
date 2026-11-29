// X and gy are game coordinates. Distances in the facade frame and elevations
// are physical world units. Both mouths draw from the original sluice pool.
(function(){
'use strict';
const D=.58,clamp=x=>Math.max(0,Math.min(1,x));
function build(spec,o,tail,reservoir,readBed){
  const absolute=([x,y])=>({x:o.x+x,y:o.y+y});
  const origin=absolute(spec.origin),intake=absolute(spec.intake),deck=spec.deck;
  const length=Math.hypot(...spec.out),out=spec.out.map(n=>n/length),tangent=[out[1],-out[0]];
  function point(u,n){
    return {x:origin.x+tangent[0]*u+out[0]*n,y:origin.y+(tangent[1]*u+out[1]*n)*D};
  }
  function axes(x,y){
    const dx=x-origin.x,dz=(y-origin.y)/D;
    return {u:dx*tangent[0]+dz*tangent[1],n:dx*out[0]+dz*out[1]};
  }
  const nearby=(x,y)=>Math.abs(x-origin.x)<335&&Math.abs(y-origin.y)<206;
  // Lower the actual 100-unit ground lattice beneath and just behind the arch
  // barrels. Their dry roof remains a separate walk surface above the water.
  function bed(x,y,h){
    if(!nearby(x,y))return h;
    const {u,n}=axes(x,y);
    const w=clamp((195-Math.abs(u))/55)*clamp((n+175)/50)*clamp((220-n)/60);
    return h+Math.min(0,tail-48-h)*w;
  }
  function profile(x,y){
    if(!nearby(x,y))return Infinity;
    const {u,n}=axes(x,y);
    return Math.max(Math.abs(u)/158,n<0?-n/118:n/206);
  }
  function deckHeight(u,n,baseHeight=readBed){
    if(n>=deck.ledge)return spec.crestHeight;
    const p=point(u,deck.rear),land=baseHeight(p.x,p.y);
    const f=clamp((deck.ledge-n)/(deck.ledge-deck.rear)),grade=f*f*(3-2*f);
    return spec.crestHeight+(land-spec.crestHeight)*grade;
  }
  const deckHalf=n=>deck.half+(deck.rearHalf-deck.half)*clamp((deck.ledge-n)/40);
  function floor(x,y,r){
    if(!nearby(x,y))return null;
    const {u,n}=axes(x,y);
    return Math.abs(u)<=deckHalf(n)-r&&n>=deck.rear&&n<=deck.front-r?deckHeight(u,n):null;
  }
  function blocks(x,y,r){
    if(!nearby(x,y))return false;
    const {u,n}=axes(x,y);
    return Math.abs(u)<deck.half+r&&n>=deck.ledge-r&&n<=deck.front+r||
      Math.abs(u)<15+r&&n>=deck.front&&n<=42+r;
  }
  const ports=spec.ports.map(p=>({...p,...point(p.along,0)}));
  const feeder=[intake,...spec.feeder.map(absolute)];
  function sample(index,level){
    const p=ports[index],head=Math.max(0,level-p.lipHeight);
    // The lower port opens with the original drawdown; the high sill can
    // freely overflow while the basin still stands above it.
    const opening=p.id==='drawdown'?clamp((reservoir.high-level)/(reservoir.high-reservoir.low)):1;
    const submerged=clamp(level-p.inletHeight);
    const flow=clamp(opening*submerged*Math.sqrt(head/(reservoir.high-p.lipHeight)));
    const reach=flow?Math.min(p.maxThrow,2*Math.sqrt(head*(p.lipHeight-tail))):0;
    return {flow,width:p.clearWidth*Math.sqrt(flow),throw:reach,
      mouth:{x:p.x,y:p.y,h:p.lipHeight},landing:{...point(p.along,reach),h:tail}};
  }
  function conduit(index){
    const p=ports[index],line=[...feeder,point(p.along,deck.rear),point(p.along,0)];
    const lengths=[0];
    for(let i=1;i<line.length;i++)lengths.push(lengths[i-1]+Math.hypot(line[i].x-line[i-1].x,(line[i].y-line[i-1].y)/D));
    return line.map((q,i)=>({...q,h:p.inletHeight+(p.lipHeight-p.inletHeight)*lengths[i]/lengths.at(-1)}));
  }
  return {origin,intake,out,tangent,point,axes,deck,crestHeight:spec.crestHeight,ports,feeder,conduit,sample,bed,profile,deckHeight,deckHalf,floor,blocks};
}
if(typeof window!=='undefined')window.PF.floodplainOutfall={build};
if(typeof module!=='undefined')module.exports={build};
})();
