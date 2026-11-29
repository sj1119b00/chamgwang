const D=.58,segments=28;

// The fluted buttresses fuse into a flat-backed living bridge. Both its tip and
// its load-bearing spine use the survey sampled by the movement controller.
export function livingSpan(T,parent,root,origin,bark,rootMeshes){
  // Twin ridges taper into the abutments. The worn strip between them stays
  // within two units of the collision surface under the player's feet.
  const shape=[[-1,-6],[-.97,1],[-.86,8],[-.75,12],[-.67,7],[-.58,-2],[-.51,2],
    [-.36,1],[-.16,0],[.12,-.5],[.32,.2],[.46,1],[.55,4],[.61,8],[.69,6],
    [.76,-1],[.83,2],[.9,9],[.97,4],[1,-8],
    [.91,-22],[.73,-34],[.64,-24],[.45,-43],[.22,-52],[.07,-35],[-.17,-57],[-.46,-45],[-.57,-29],[-.74,-39],[-.88,-26],[-1,-6]];
  const stride=shape.length,positions=new Float32Array((segments+1)*stride*3),uv=[],indices=[];
  const offsets=new Float32Array((segments+1)*stride),around=[0];
  // Accumulate length around the section so the folds underneath the bridge
  // do not stretch the bark grain on the walking strip.
  for(let j=1;j<stride;j++){
    const a=shape[j-1],b=shape[j];
    around[j]=around[j-1]+Math.hypot((b[0]-a[0])*root.half,b[1]-a[1])/205;
  }
  for(let i=0;i<=segments;i++)for(let j=0;j<stride;j++){
    uv.push(around[j],i*root.length/(segments*205));
    if(i<segments&&j+1<stride){
      const k=i*stride+j;indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride);
    }
  }
  const geo=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3);
  attr.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',attr);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
  const wood=new T.Mesh(geo,bark);wood.name='Living crossing / '+root.id;wood.castShadow=wood.receiveShadow=true;parent.add(wood);rootMeshes.push(wood);
  let priorGrowth=-1,priorLoad=-1;
  function update(growth,load){
    if(growth===priorGrowth&&Math.abs(load-priorLoad)<.009)return;
    const reshaped=growth!==priorGrowth;
    priorGrowth=growth;priorLoad=load;wood.visible=growth>.001;
    if(!wood.visible)return;
    const end=Math.min(segments,Math.ceil(segments*growth));
    for(let i=0;i<=segments;i++){
      const t=Math.min(i/segments,growth),s=root.sample(t);
      if(!reshaped){
        for(let j=0;j<stride;j++)attr.setY(i*stride+j,s.h+offsets[i*stride+j]);
        continue;
      }
      const tip=growth<.999?Math.min(1,Math.max(0,(growth-t)*12)):1;
      const phase=Math.atan2(s.uz,s.ux);
      const abutment=1-Math.sin(t*Math.PI);
      const flare=1+.11*abutment*abutment;
      for(let j=0;j<stride;j++){
        const [side,drop]=shape[j];
        const grain=Math.sin(t*8.4+phase+side*4.6);
        const bend=.09*Math.sin(Math.PI*Math.abs(side))*grain;
        const rib=drop<-8?1+.09*Math.sin(t*11+j*.91):1;
        const w=root.half*(side+bend)*rib*flare*tip;
        const relief=drop>2?drop*(1+.42*grain+.30*abutment):drop;
        const index=i*stride+j;offsets[index]=1.5+relief*tip;
        attr.setXYZ(index,s.x-origin.x-s.uz*w,s.h+offsets[index],(s.y-origin.y)/D+s.ux*w);
      }
    }
    attr.needsUpdate=true;geo.setDrawRange(0,end*(stride-1)*6);geo.computeVertexNormals();geo.computeBoundingSphere();
  }
  update(0,0);
  return {update,dispose:()=>geo.dispose()};
}
