// The dispatch gantry spans the service lane between two existing masonry blocks.
// Its cast shoes sit inside those surveyed buildings. There are no posts in the lane.
export function dispatchGantry({parts,bar,box,panel,iron,black,bronze,copper,opal,signs,stationSign},spec){
  const {left,right,streetY,deck}=spec,z=streetY/.58,halfDepth=57;
  const bays=9,span=(right-left)/bays;
  const crown=t=>deck+67+108*4*t*(1-t);
  for(const side of [-1,1]){
    const line=z+side*halfDepth;
    box(black,(left+right)/2,deck-11,line,right-left,22,14);
    box(iron,(left+right)/2,deck+3,line,right-left,5,21);
    for(let i=0;i<bays;i++){
      const x=left+i*span,end=x+span,h=crown(i/bays),next=crown((i+1)/bays);
      bar(iron,[x,h,line],[end,next,line],13,14);
      bar(iron,[x,deck+4,line],[x,h,line],10,12);
      bar(iron,[x,deck+7,line],[end,next-4,line],7,8);
      bar(bronze,[x,h-4,line],[end,deck+6,line],5,7);
      box(copper,x,deck-9,line+side*8,15,20,4);
      if(side>0&&i>0&&i<bays-1){
        bar(black,[x,h,line],[x,h-18,line],5);
        box(opal,x,h-26,line,12,9,13);
      }
    }
    for(const x of [left,right])box(iron,x,deck-26,line,57,31,52);
  }
  for(let i=0;i<=bays;i++){
    const x=left+i*span,h=crown(i/bays);
    bar(iron,[x,deck,z-halfDepth],[x,deck,z+halfDepth],10);
    if(i%2===0)bar(iron,[x,h,z-halfDepth],[x,h,z+halfDepth],7);
  }
  // Exposed lagged steam main with flange collars and a narrower oxidised feed line.
  for(const [offset,r,material] of [[-18,23,black],[20,13,copper]]){
    bar(material,[left,deck-24,z+offset],[right,deck-24,z+offset],r,r,8);
    for(let i=1;i<bays;i++){
      const x=left+i*span;
      bar(iron,[x-3,deck-24,z+offset],[x+3,deck-24,z+offset],r+8,r+8,8);
    }
  }
  const mid=(left+right)/2,front=z+halfDepth+11;
  box(iron,mid,deck+10,front,347,38,8);
  panel(signs,mid,deck+14,front+5,333,30,stationSign);
}

// Street-running tram rails sit flush in the paving. Each tongue grows out
// of the main line into the passing loop, with a check rail at the frog.
export function passingLoop({parts,bar,box,iron,black,bronze,ground},spec){
  const [toe,full,end,heel,offset]=spec.loop,z=spec.center/.58;
  const smooth=t=>t*t*(3-2*t);
  function at(x){
    if(x<full)return smooth((x-toe)/(full-toe));
    if(x>end)return smooth((heel-x)/(heel-end));
    return 1;
  }
  function ribbon(x0,x1,side,shift,width,lift,material){
    const count=Math.ceil((x1-x0)/96);
    function edge(x,d){
      const sz=z+side*92+at(x)*offset+shift+d;
      return [x,ground(x,sz)+lift,sz];
    }
    for(let i=0;i<count;i++){
      const a=x0+(x1-x0)*i/count,b=x0+(x1-x0)*(i+1)/count;
      parts.face(material,[edge(a,width),edge(b,width),edge(b,-width),edge(a,-width)]);
    }
  }
  for(const side of [-1,1]){
    ribbon(toe,heel,side,0,8,3,black);
    ribbon(toe,heel,side,0,3.2,5.6,iron);
    for(const [lo,hi] of [[toe+.5*(full-toe),full-60],[end+60,end+.5*(heel-end)]]){
      ribbon(lo,hi,side,-side*11,2.4,4.3,bronze);
    }
  }
  for(const x of [toe+130,heel-130]){
    const sz=z+136,h=ground(x,sz);
    box(black,x,h+2,sz,92,4,35);
    for(const bump of [-25,0,25])bar(iron,[x+bump,h+7,sz-12],[x+bump,h+7,sz+12],3);
  }
}
