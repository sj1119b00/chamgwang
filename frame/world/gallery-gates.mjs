// The front grille follows the encounter lock. Rear waystones indicate story travel.
export function galleryGates(T,map,terrain,stamp,materials,element,root,cube){
  const {iron,gild,stone,light,royal}=materials,arena=map.arena,depth=.58;
  const lift=([x,y,z],h)=>[x,y+h,z];
  function at(angle){
    const r=PF.regionMaps.radius(arena,angle);
    const x=arena.x+Math.cos(angle)*r,y=arena.y+Math.sin(angle)*r*depth;
    return [x,terrain.height(x,y),y/depth];
  }
  const entry=Math.PI/2,half=.32,start=entry+half,range=2*Math.PI-2*half;
  const post=(p,h)=>{
    stamp.bar(stone,p,lift(p,16),46,46);
    stamp.bar(iron,lift(p,15),lift(p,h),21,21,royal?8:4);
    stamp.bar(gild,lift(p,h-10),lift(p,h+4),31,31);
  };
  for(let i=0;i<64;i++){
    const angle=start+range*i/64,a=at(angle),b=at(angle+range/64),h=Math.sin(angle)>.27?49:105;
    stamp.bar(stone,lift(a,8),lift(b,8),22,21);
    stamp.bar(gild,lift(a,h),lift(b,h),7,8);
    stamp.bar(iron,lift(a,13),lift(b,h-3),6,6);
    if(i%2===0)post(a,h+11);
  }
  const west=at(entry+half),east=at(entry-half),line=new T.Vector3(...east).sub(new T.Vector3(...west));
  const width=Math.hypot(line.x,line.z),yaw=-Math.atan2(line.z,line.x),leaves=[];
  for(const [p,side] of [[west,1],[east,-1]]){
    post(p,176);stamp.bar(light,lift(p,146),lift(p,169),25,25,6);
    const rail=new T.Group();rail.position.set(...p);rail.rotation.y=yaw;root.add(rail);
    const leaf=new T.Group();rail.add(leaf);leaves.push({leaf,side});
    for(let i=0;i<6;i++)element(leaf,cube,iron,[side*(i+.5)*width/12,64,0],[9,119,12]);
    for(const h of [21,102])element(leaf,cube,gild,[side*width*.25,h,0],[width*.5,10,16]);
  }
  const doors=PF.road.surveyDoors(map);
  for(const d of [doors?.in,doors?.out].filter(Boolean)){
    const [dx,dz]=d.dir;
    const p=(across,along)=>{
      const x=d.x-dz*across+dx*along,y=d.y+(dx*across+dz*along)*depth;
      return [x,terrain.height(d.x,d.y)+4,y/depth];
    };
    for(const side of [-1,1]){
      const a=p(side*132,0);post(a,96);stamp.bar(light,lift(a,95),lift(a,118),17,17,6);
    }
    for(const offset of [-48,24]){
      stamp.bar(gild,p(-46,offset),p(0,offset+38),8,9);
      stamp.bar(gild,p(0,offset+38),p(46,offset),8,9);
    }
  }
  let open=map.free||map.gate?1:0;
  return function animate(t,dt){
    open=T.MathUtils.damp(open,(map.gate||map.free)&&!map.king?1:0,9,dt);
    for(const {leaf,side} of leaves)leaf.position.x=-side*width*.51*open;
  };
}
