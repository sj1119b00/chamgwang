import {masonry} from './batched-mesh.mjs';

const D=.58,TAU=2*Math.PI;
export function assemblyVillage(T,map,terrain,Loader){
  const room=map.room,design=map.regional.design,royal=design.court==='assembly';
  const root=new T.Group(),batch=masonry(T,root),allocated=[],animated=[];
  root.name=royal?'Witness assembly and ward pavilions':'Challengers’ settlement and salvage works';
  const own=v=>(allocated.push(v),v);
  const material=(color,metalness,roughness,opts={})=>own(new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,...opts}));
  const masonryMat=material(royal?0xc3bdc5:0x815e50,.16,.78),iron=material(royal?0x6c617d:0x483d38,.64,.49);
  const trim=material(royal?0xba9153:0xaf7451,.70,.39),fabric=material(royal?0x68458a:0x984c3b,.03,.85);
  const silkEdge=material(royal?0xae895d:0x784337,.24,.64),light=material(royal?0xc0a0ed:0xffbd72,.12,.43,
    {emissive:royal?0xad7bfc:0xf59957,emissiveIntensity:1.12});
  const lightGem=own(new T.OctahedronGeometry(1)),torus=own(new T.TorusGeometry(1,.032,8,64));
  const point=(x,y,h=0)=>[x,terrain.height(x,y)+h,y/D];
  const lift=([x,y,z],h)=>[x,y+h,z],{face,bar}=batch;
  function round(p,r,h,m,sides=16){
    const edge=(a,k)=>[p[0]+r*Math.cos(a),p[1]+k,p[2]+r*Math.sin(a)];
    for(let i=0;i<sides;i++){
      const a=TAU*i/sides,b=TAU*(i+1)/sides;
      face(m,[edge(a,0),edge(b,0),edge(b,h),edge(a,h)]);
      face(m,[lift(p,h),edge(b,h),edge(a,h)]);
    }
  }
  function beacon(x,y,h){
    const p=point(x,y);
    bar(masonryMat,p,lift(p,13),34,34);bar(trim,lift(p,11),lift(p,h-14),11,11,6);
    bar(light,lift(p,h-16),lift(p,h+8),15,15,6);bar(iron,lift(p,h+7),lift(p,h+14),18,19);
  }
  // Sagging canvas stalls share the authored building contacts and preserve walking gaps.
  function awning(p,r,h){
    const w=r*1.12,d=r*.85;
    const roof=(u,v)=>[p[0]+u*w,p[1]+h*(.74+.24*(1-Math.abs(v))-.09*(1-u*u))+(u*.038)*h,p[2]+v*d];
    for(let i=0;i<8;i++){
      const u=i/4-1,next=(i+1)/4-1;
      for(let j=0;j<4;j++){
        const v=j*.5-1;
        face(i===1||i===6?silkEdge:fabric,[roof(u,v),roof(next,v),roof(next,v+.5),roof(u,v+.5)]);
      }
      const a=roof(u,1),b=roof(next,1);
      face(fabric,[a,b,lift(b,-h*.12),lift(a,-h*.1)]);
    }
    for(const u of [-1,1])for(const v of [-1,1]){
      const tip=roof(u,v);bar(iron,[tip[0],p[1],tip[2]],lift(tip,11),9,10,6);
    }
    for(const v of [-.54,-.14,.26]){
      const a=[p[0]-w*.69,p[1]+h*.25,p[2]+v*d],b=[p[0]+w*.69,a[1],a[2]];
      bar(masonryMat,a,b,16,d*.26);bar(trim,lift(a,-4),lift(b,-4),7,d*.28);
    }
  }
  function kilnhouse(p,r,h){
    round(p,r,h*.18,iron,12);round(lift(p,h*.16),r*.83,h*.52,masonryMat,12);
    round(lift(p,h*.62),r*.89,h*.06,trim,12);round(lift(p,h*.68),r*.59,h*.16,iron,12);
    for(const u of [-.31,.34]){
      const a=[p[0]+u*r,p[1]+h*.7,p[2]];round(a,r*.15,h*(u<0?.43:.60),iron,8);
    }
    const a=[p[0]-r*.39,p[1]+h*.43,p[2]+r*.79],b=[p[0]+r*.39,a[1],a[2]];
    for(let i=0;i<4;i++)bar(i===2?light:iron,lift(a,i*h*.025),lift(b,i*h*.025),h*.017,7);
  }
  for(const [x0,y0,x1,y1,w] of room.streets){
    const dx=x1-x0,dz=(y1-y0)/D,length=Math.hypot(dx,dz),nx=-dz/length,nz=dx/length,count=Math.ceil(length/165);
    for(let i=0;i<count;i++)for(const k of [-1,1]){
      const at=t=>point(x0+dx*t+nx*w*.7*k,y0+(dz*t+nz*w*.7*k)*D,2);
      bar(royal?trim:masonryMat,at(i/count),at((i+1)/count),royal?5:12,4);
    }
  }
  for(const road of [...room.roads,room.returnGate].filter(Boolean)){
    const [dx,dz]=road.dir||[1,0];
    for(const sign of [-1,1])beacon(road.x-dz*sign*174,road.y+dx*sign*174*D,142);
  }
  function seal(site,rad){
    const p=point(site.x,site.y,3);
    for(const [ratio,m] of [[1,trim],[.89,iron]]){
      for(let i=0;i<32;i++){
        const edge=j=>point(site.x+rad*ratio*Math.cos(TAU*j/32),site.y+D*rad*ratio*Math.sin(TAU*j/32),3);
        bar(m,edge(i),edge(i+1),7,5);
      }
    }
    return p;
  }
  for(const id of (royal?['A','D','B']:['A','B'])){
    const c=map.regional.sites[id];seal(c,royal?158:181);
    if(royal){
      for(let i=0;i<7;i++){
        const a=Math.PI*(1.09+i*.13),b=a+.31;
        const seat=t=>point(c.x+Math.cos(t)*173,c.y+Math.sin(t)*D*173,29);
        bar(masonryMat,seat(a),seat(b),34,22);bar(trim,lift(seat(a),11),lift(seat(b),11),6,20);
      }
    }else for(const dy of [-12,12])bar(masonryMat,point(c.x-124,c.y+dy,4),point(c.x+124,c.y+dy,4),6,4);
  }
  const warp=room.spots.find(s=>s.id==='portal_town');
  if(warp){
    const p=seal(warp,112);
    const socket=new T.Mesh(torus,trim);socket.position.set(...lift(p,95));socket.scale.setScalar(84);root.add(socket);
    const gem=new T.Mesh(lightGem,light);gem.position.set(...lift(p,95));gem.scale.set(20,44,20);root.add(gem);
    animated.push(t=>gem.rotation.y=t*.54);
  }
  let model,disposed=false;
  const folder=royal?'elite':'anarchy',url=new URL('../../assets/campaign/world/'+folder+'/architecture.glb',import.meta.url).href;
  const ready=new Loader().loadAsync(url).then(gltf=>{
    model=gltf.scene;if(disposed){freeModel();return;}
    const ids={gate:'SmelterGate',crane:'JibCrane',portal:'CourtPortal',spire:'NeedleTower',witness:'Witness',orrery:'Orrery'};
    for(const prop of room.props){
      const digit=Number((prop.img||'').match(/_(\d+)\./)?.[1]??0);
      const type=prop.art?'awning':design.buildingTypes[digit],radius=prop.base||prop.h*.22;
      const p=point(prop.x,prop.y-radius*.34),h=prop.h;
      if(type==='awning')awning(p,radius,h*.59);
      else if(type==='kiln')kilnhouse(p,radius,h*.60);
      else{
        const source=model.getObjectByName(ids[type]);
        const o=source.clone(),bounds=new T.Box3().setFromObject(o),size=bounds.getSize(new T.Vector3());
        let k=Math.min(h*.89/size.y,radius*2.42/Math.max(size.x,size.z));
        if(type==='spire'||type==='witness')k=Math.min(h*.92/size.y,2.05*radius/Math.max(size.x,size.z));
        o.position.set(...p);o.scale.setScalar(k);o.traverse(n=>{if(n.isMesh)n.castShadow=n.receiveShadow=true;});root.add(o);
        if(type==='orrery'){
          const sphere=new T.Mesh(lightGem,light);sphere.position.set(...lift(p,3.15*k));sphere.scale.set(k*.43,k*.81,k*.43);
          root.add(sphere);animated.push(t=>sphere.rotation.y=t*.34);
        }
      }
    }
    batch.finish();map.environmentArtReady=true;
  });
  function freeModel(){
    if(!model)return;
    const gs=new Set(),ms=new Set(),ts=new Set();
    model.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material);});
    for(const m of ms)for(const t of Object.values(m))if(t?.isTexture)ts.add(t);
    for(const t of ts){t.dispose();t.image?.close?.();}
    for(const a of [...gs,...ms])a.dispose();model=null;
  }
  return {root,ready,update(dt,t){for(const fn of animated)fn(t);},dispose(){
    disposed=true;map.environmentArtReady=false;freeModel();batch.dispose();allocated.forEach(a=>a.dispose());root.clear();
  }};
}
