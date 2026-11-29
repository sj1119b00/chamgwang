// The screened well feeds the buried culvert. Both its inlet windows and its
// guide rod are fixed; the copper float rises on the rod with the reservoir.
export function culvertStrainer(T,parent,kit,terrain,P){
  const intake=terrain.floodplain.outfall?.intake;
  if(!intake)return null;
  const x=intake.x-terrain.origin.x,z=(intake.y-terrain.origin.y)/.58;
  const high=terrain.waterBody.high,low=terrain.waterBody.low;
  const bottom=low-23,cap=high+10,radius=30,segments=12;
  const point=(angle,r,h)=>[x+Math.sin(angle)*r,h,z+Math.cos(angle)*r];
  // A thick stone shoe follows the actual bed, even on the steep pool wall.
  const foot=(angle,r)=>{
    const p=point(angle,r,0);
    p[1]=terrain.baseHeight(p[0]+terrain.origin.x,p[2]*.58+terrain.origin.y)-5;
    return p;
  };
  function ring(mat,r,inside,y,height){
    for(let i=0;i<segments;i++){
      const a=i*Math.PI*2/segments,b=(i+1)*Math.PI*2/segments;
      const p=point(a,r,y),q=point(b,r,y),P=point(a,r,y+height),Q=point(b,r,y+height);
      kit.face(mat,[p,q,Q,P]);
      kit.face(mat,[P,Q,point(b,inside,y+height),point(a,inside,y+height)]);
      kit.face(mat,[point(a,inside,y),point(a,inside,y+height),point(b,inside,y+height),point(b,inside,y)]);
    }
  }
  for(let i=0;i<segments;i++){
    const a=i*Math.PI*2/segments,b=(i+1)*Math.PI*2/segments;
    kit.face(P.wet,[foot(a,radius+8),foot(b,radius+8),point(b,radius+3,bottom),point(a,radius+3,bottom)]);
    // Paired strakes leave real apertures under the corbelled coping.
    for(const theta of [a+.055,b-.055]){
      kit.bar(P.iron,point(theta,radius,bottom+1),point(theta,radius,cap),3.4,3.4,5);
    }
  }
  ring(P.wet,radius+6,radius-7,bottom,7);
  ring(P.bronze,radius+2,radius-2,low+16,3);
  ring(P.sandstone,radius+6,radius-7,cap,7);
  kit.bar(P.iron,[x-22,cap+9,z],[x+22,cap+9,z],5,5);
  kit.bar(P.bronze,[x+40,bottom,z],[x+40,cap+13,z],3,3,6);
  kit.bar(P.bronze,[x+24,cap+9,z],[x+40,cap+9,z],3,3);
  const section=[[2,-4],[4,-4],[9,0],[9,1.5],[5.6,5],[2,5],[2,-4]].map(([r,h])=>new T.Vector2(r,h));
  const shell=new T.LatheGeometry(section,12),float=new T.Mesh(shell,P.bronze);
  float.name='Reservoir intake · copper level float';float.castShadow=float.receiveShadow=true;
  float.position.set(x+40,terrain.waterLevel,z);parent.add(float);
  return {update(level){float.position.y=level;},dispose(){shell.dispose();float.removeFromParent();}};
}
