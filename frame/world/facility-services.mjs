// Raceway, barrier and floor markings are surveyed in the same physical XZ plane as the actors.
const DEPTH=.58,TAU=2*Math.PI;

export function createFacilityServices(T,map,terrain){
  const root=new T.Group(),batches=new Map(),assets=[],O=terrain.origin;
  root.name='Isolation galleries and service raceways';
  const own=obj=>(assets.push(obj),obj);
  const mat=(color,roughness,metalness,extra={})=>own(new T.MeshStandardMaterial({color,roughness,metalness,...extra}));
  const iron=mat(0x45515b,.48,.78),steel=mat(0x89979d,.31,.78),harness=mat(0x232c34,.72,.23);
  const brass=mat(0xac8753,.43,.65),paint=mat(0xb9a17a,.88,.09);
  const cold=mat(0xb5edff,.36,.18,{emissive:0x71d5fc,emissiveIntensity:1.8});
  const signal=mat(0xff936c,.42,.25,{emissive:0xff4425,emissiveIntensity:.94});
  const box=own(new T.BoxGeometry()),round=own(new T.CylinderGeometry(.5,.5,1,8));
  const pose=new T.Object3D(),up=new T.Vector3(0,1,0);
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  function mesh(geo,material,p,q,scale){
    const key=[geo.id,material.id,Math.floor(p.x/2700),Math.floor(p.z/2700)].join(',');
    if(!batches.has(key))batches.set(key,{geo,material,poses:[]});
    pose.position.copy(p);pose.quaternion.copy(q);pose.scale.copy(scale);pose.updateMatrix();
    batches.get(key).poses.push(pose.matrix.clone());
  }
  function segment(a,b,w,d,material,geo=box){
    const axis=b.clone().sub(a),length=axis.length();
    if(length<.1)return;
    mesh(geo,material,a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(up,axis.divideScalar(length)),v(w,length,d));
  }
  const point=(x,z,lift=0)=>v(x,terrain.height(x,z*DEPTH)+lift,z);
  const design=map.regional.design.installation;
  for(const run of design.raceways){
    const path=new T.CatmullRomCurve3(run.map(([x,y])=>v(O.x+x,0,(O.y+y)/DEPTH)),false,'centripetal');
    const n=Math.ceil(path.getLength()/76);
    let previous;
    for(let i=0;i<=n;i++){
      const r=path.getPointAt(i/n),t=path.getTangentAt(i/n);
      const cross=(s,h)=>point(r.x-t.z*s,r.z+t.x*s,h);
      const row=[cross(-27,6),cross(-11,8),cross(5,7),cross(24,7)];
      if(previous)row.forEach((p,j)=>segment(previous[j],p,j===2?12:9,j===2?12:9,[iron,harness,brass,harness][j],round));
      if(i%3===0)segment(cross(-35,10),cross(34,10),5,7,steel);
      if(i%9===0){segment(cross(-38,3),cross(38,3),28,9,iron);segment(cross(-33,6),cross(-21,6),11,5,paint);}
      previous=row;
    }
  }
  // Painted exclusion ring and flush maintenance lights mark the open well at floor level.
  const [lx,ly]=design.core,rx=O.x+lx,rz=(O.y+ly)/DEPTH;
  for(let i=0;i<72;i++){
    const a=i*TAU/72,b=a+TAU/72*.80;
    const rim=(a,r,h)=>point(rx+r*Math.cos(a),rz+r*Math.sin(a),h);
    segment(rim(a,432,3),rim(b,432,3),7,7,i%6===0?cold:paint);
    if(i%2===0)segment(rim(a,458,3),rim(b,480,3),12,6,paint);
  }
  // The interlocked shutter follows the very same angular opening used by swept arena collision.
  const arena=map.arena,entry=Math.PI/2,half=.32;
  function boundary(a,h){
    const r=PF.regionMaps.radius(arena,a);
    return point(arena.x+r*Math.cos(a),arena.y/DEPTH+r*Math.sin(a),h);
  }
  const start=entry+half,arc=TAU-2*half,count=88;
  for(let i=0;i<count;i++){
    const a=start+arc*i/count,b=start+arc*(i+1)/count;
    const front=Math.sin(a)>.20,tall=front?75:181;
    segment(boundary(a,7),boundary(b,7),31,22,iron);
    segment(boundary(a,tall*.58),boundary(b,tall*.58),8,8,brass,round);
    segment(boundary(a,tall),boundary(b,tall),13,13,steel,round);
    segment(boundary(a,0),boundary(a,tall+2),11,11,iron);
    if(i%4===0)segment(boundary(a,tall+4),boundary(a+(b-a)*.54,tall+4),6,6,cold);
  }
  const left=boundary(entry+half,0),right=boundary(entry-half,0),span=right.distanceTo(left);
  for(const p of [left,right]){
    segment(p,p.clone().add(v(0,202,0)),48,51,iron);
    segment(p.clone().add(v(0,173,0)),p.clone().add(v(0,192,0)),53,55,signal);
  }
  const shutter=new T.Group();root.add(shutter);
  const leaves=[];
  for(const [side,end] of [[-1,left],[1,right]]){
    const leaf=new T.Group();shutter.add(leaf);
    leaf.position.copy(end);leaf.position.x-=side*span*.25;
    for(let i=0;i<3;i++){
      const panel=new T.Mesh(box,i===2?signal:steel);
      panel.castShadow=true;panel.receiveShadow=true;
      panel.scale.set(span*.5, i===2?6:28,18);panel.position.y=39+i*46;leaf.add(panel);
    }
    leaves.push({leaf,side,home:leaf.position.x});
  }
  for(const {geo,material,poses} of batches.values()){
    const inst=own(new T.InstancedMesh(geo,material,poses.length));
    poses.forEach((m,i)=>inst.setMatrixAt(i,m));
    inst.computeBoundingSphere();inst.castShadow=material!==paint&&material!==cold;inst.receiveShadow=true;root.add(inst);
  }
  let open=0;
  return {root,update(dt){
    const allowed=!!((map.gate||map.free)&&!map.king);
    open=T.MathUtils.damp(open,allowed?1:0,6,dt);
    for(const {leaf,home,side} of leaves)leaf.position.x=home+side*span*.47*open;
    signal.emissive.setHex(allowed?0x35dcac:0xff4425);
    root.userData.shutterOpen=open;
  },dispose(){assets.forEach(a=>a.dispose());root.clear();}};
}
