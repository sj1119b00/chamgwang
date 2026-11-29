const DEPTH=.58,MAX_WAVES=6,LIFETIME=1.25,STEP=56;

// The shader receives absolute physical XZ positions, matching its modelMatrix * vertex.
// Sampling the rendered walking surface also distinguishes raised decks from submerged stone.
export function shallowContact(terrain,spec){
  const {plan:[cx,cy,rx,ry],wadingDepth}=spec,o=terrain.origin;
  const waves=new Float32Array(MAX_WAVES*4);
  let count=0,tracked=false,previousX=0,previousZ=0,previousAir=0,wasWet=false,travel=0,stepSide=1;
  function add(x,z,time,power){
    if(count===MAX_WAVES){waves.copyWithin(0,4);count--;}
    const i=count++*4;waves[i]=x;waves[i+1]=z;waves[i+2]=time;waves[i+3]=power;
  }
  function update(time,dt,actor,waterLevel,surface=terrain,suspended=false){
    if(suspended||!actor||!Number.isFinite(actor.x)||!Number.isFinite(actor.gy)){
      tracked=false;travel=0;return;
    }
    let expired=0;
    while(expired<count&&time-waves[expired*4+2]>=LIFETIME)expired++;
    if(expired){waves.copyWithin(0,expired*4,count*4);count-=expired;}
    const x=actor.x,y=actor.gy,z=y/DEPTH,air=Math.max(0,actor.air||0);
    const dx=x-previousX,dz=z-previousZ,d=Math.hypot(dx,dz);
    const inside=Math.hypot((x-o.x-cx)/rx,(y-o.y-cy)/ry)<1;
    const waterDepth=inside?waterLevel-surface.height(x,y):-Infinity;
    // Coping and walk tiles can stand four units above the terrain triangle.
    const wet=waterDepth>=4.1&&waterDepth<=wadingDepth+.05&&air<=waterDepth-2&&terrain.walkable(x,y,34);
    if(tracked&&d>Math.max(68,dt*1750)){count=0;travel=0;tracked=false;}
    if(tracked&&dt>0&&wet){
      if(!wasWet&&previousAir>air+1.5){
        add(x,z,time,1.28);travel=0;
      }else if(d>.25){
        if(!wasWet){add(x,z,time,.78);travel=0;}
        else{
          const start=STEP-travel;
          for(let along=start;along<=d;along+=STEP){
            const side=stepSide*6,frac=along/d;
            add(previousX+dx*frac+dz/d*side,previousZ+dz*frac-dx/d*side,time-(1-frac)*dt,.70+.18*Math.min(1,d/(dt*560)));
            stepSide*=-1;
          }
          travel=(travel+d)%STEP;
        }
      }
    }else if(!tracked||!wet)travel=0;
    previousX=x;previousZ=z;previousAir=air;wasWet=wet;tracked=true;
  }
  return {waves,get count(){return count;},update};
}
