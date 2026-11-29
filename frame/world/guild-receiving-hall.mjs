const SCALE=64,DEPTH=.58;

// The clerk desks share one baked primitive with the ironwork. During a
// cutaway their own triangles still render and still mask actors normally.
function shaftAndFurniture(T,source){
  const x=source.getAttribute('position'),idx=source.index,shaft=[],desks=[];
  for(let i=0;i<idx.count;i+=3){
    const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
    (Math.abs(x.getX(a))<2.5?shaft:desks).push(a,b,c);
  }
  return [shaft,desks].map(indices=>{
    const g=new T.BufferGeometry();
    for(const [k,attr] of Object.entries(source.attributes))g.setAttribute(k,attr);
    g.setIndex(indices);g.boundingBox=source.boundingBox;g.boundingSphere=source.boundingSphere;
    return g;
  });
}

function rigCutaway(T,model,map,terrain,h){
  const fixed=['ReceivingArcade','GuildLoggia'],parts=[];
  model.traverse(o=>{if(o.isMesh&&!fixed.includes(o.name))parts.push(o);});
  const head=model.getObjectByName('LiftHeadframe'),source=head.geometry;
  const [iron,office]=shaftAndFurniture(T,source);
  const desks=new T.Mesh(office,head.material);
  desks.name='Independent clerk desks';desks.receiveShadow=desks.castShadow=true;
  desks.visible=false;model.add(desks);
  const solids=parts.map(o=>o.material),faded=new Map();
  for(const o of parts)o.userData.dynamicActorDepth=true;
  const direction=new T.Vector3(0,DEPTH,Math.sqrt(1-DEPTH*DEPTH)),towardActor=direction.clone().negate();
  const ray=new T.Raycaster(),eye=new T.Vector3(),hits=[];
  let active=false,lastX=Infinity,lastY=Infinity,lastGround=Infinity,lastP=-1;
  function set(activeNow){
    if(activeNow===active)return;
    active=activeNow;head.geometry=active?iron:source;desks.visible=active;
    parts.forEach((o,i)=>{
      const solid=solids[i];
      if(active&&!faded.has(solid)){
        const ghost=solid.clone();ghost.transparent=true;ghost.opacity=.21;ghost.depthWrite=false;
        faded.set(solid,ghost);
      }
      o.material=active?faded.get(solid):solid;
      o.userData.skipActorDepth=active;
    });
  }
  function step(lift){
    if(typeof pl==='undefined'||(globalThis.PF?.field&&PF.field.M!==map)||lift?.riding||lift?.onDeck||map.environmentRide){
      lastX=Infinity;set(false);return;
    }
    const x=pl.x,y=pl.gy,e=x-h.x,n=(h.y-y)/DEPTH;
    // Both call handles and the car are on or south of the apron rear edge.
    if(Math.abs(e)>142||n<190||n>1060||[h.lowerCall,h.upperCall].some(c=>Math.hypot(x-c.x,y-c.y)<=116)){
      lastX=Infinity;set(false);return;
    }
    const ground=terrain.height(x,y),p=lift?.position??0;
    if(Math.abs(lastX-x)<3&&Math.abs(lastY-y)<2&&Math.abs(lastGround-ground)<3&&Math.abs(lastP-p)<.03)return;
    lastX=x;lastY=y;lastGround=ground;lastP=p;
    model.updateWorldMatrix(true,true);
    // Cast *from* the real orthographic camera toward three torso points so
    // back-face culling matches the visible front of the castings and beams.
    for(const [dx,rise] of [[0,72],[-13,53],[13,94]]){
      eye.set(x+dx,ground+rise,y/DEPTH).addScaledVector(direction,1650);
      ray.set(eye,towardActor);ray.far=1644;hits.length=0;
      for(const o of parts){
        if(o.visible)ray.intersectObject(o,false,hits);
        if(hits.length){set(true);return;}
      }
    }
    set(false);
  }
  return {step,syncLamp(solid){
    const ghost=faded.get(solid);
    if(ghost){ghost.color.copy(solid.color);ghost.emissive.copy(solid.emissive);}
  },dispose(){
    set(false);model.remove(desks);iron.dispose();office.dispose();
    for(const ghost of faded.values())ghost.dispose();
  }};
}

function release(model){
  const geometries=new Set(),materials=new Set(),textures=new Set(),images=new Set();
  model.traverse(o=>{
    if(o.geometry)geometries.add(o.geometry);
    if(o.material)for(const m of [].concat(o.material))materials.add(m);
  });
  for(const m of materials){
    for(const t of Object.values(m))if(t?.isTexture){textures.add(t);images.add(t.image);}
    m.dispose();
  }
  for(const a of [...geometries,...textures])a.dispose();
  for(const image of images)image?.close?.();
}

// The two telescoping grilles park over the boarding aperture. The cables run
// between their four fixed sheaves and the crossheads of the moving car.
function liftHardware(T,assembly,car,rise){
  const cube=new T.BoxGeometry(1,1,1),round=new T.CylinderGeometry(.019,.019,1,6);
  const gateMat=new T.MeshStandardMaterial({color:0xa0824e,metalness:.65,roughness:.42});
  const cableMat=new T.MeshStandardMaterial({color:0x4d514d,metalness:.61,roughness:.61});
  const shutters=new T.InstancedMesh(cube,gateMat,28),cables=new T.InstancedMesh(round,cableMat,5);
  shutters.name='East and west telescoping security grilles';cables.name='Suspension and counterweight ropes';
  // Both bounds enclose the full mechanism travel, including its retracted state.
  shutters.boundingSphere=new T.Sphere(new T.Vector3(0,1.23,0),2.55);
  cables.boundingSphere=new T.Sphere(new T.Vector3(0,(rise+5.2)*.5,0),rise*.5+2.65);
  for(const o of [shutters,cables]){o.castShadow=o.receiveShadow=true;o.instanceMatrix.setUsage(T.DynamicDrawUsage);}
  car.add(shutters);assembly.add(cables);
  const pose=new T.Object3D();
  function set(o,i,x,y,z,w,h,d){
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.updateMatrix();o.setMatrixAt(i,pose.matrix);
  }
  function move(p,weightY){
    const y=p*rise,top=rise+2.94,base=y+2.28,len=Math.max(.04,top-base);
    let i=0,j=0;
    for(const side of [-1,1]){
      for(const z of [-.89,.89])set(cables,j++,side*1.38,base+len/2,z,1,len,1);
      // An east landing at the apron and a west landing at the upper gallery.
      const travel=side>0?p:1-p;
      const parked=Math.max(0,Math.min(1,1-travel/.075));
      const lift=parked*parked*(3-2*parked);
      for(let k=0;k<2;k++){
        const low=.105+k*.57,lifted=low+(1.87+.065*k-low)*lift,x=side*(1.443+.044*k);
        for(const z of [-1.34,-.66,0,.66,1.34])set(shutters,i++,x,lifted+.265,z,.048,.53,.041);
        for(const h of [0,.53])set(shutters,i++,x,lifted+h,0,.064,.067,2.75);
      }
    }
    const weightTop=weightY+.99,returnHead=rise+2.17;
    set(cables,4,18/SCALE,(returnHead+weightTop)/2,-122/SCALE,1,returnHead-weightTop,1);
    cables.instanceMatrix.needsUpdate=shutters.instanceMatrix.needsUpdate=true;
  }
  return {move,dispose(){car.remove(shutters);assembly.remove(cables);cables.dispose();shutters.dispose();
    round.dispose();cube.dispose();cableMat.dispose();gateMat.dispose();}};
}

export function guildReceivingHall(T,map,terrain,Loader){
  const h=terrain.receivingHall,root=new T.Group(),rise=(h.high-h.low)/SCALE;
  root.name='Guild receiving hall and bonded lift';
  root.position.set(h.x,h.low,h.y/DEPTH);root.scale.setScalar(SCALE);
  let model,car,cargo,seal,signalMaterial,needle,weight,hardware,cutaway,disposed=false;
  let lastPosition=-1,lastMoving=null,lastAspect='';
  function update(){
    if(!car)return;
    const lift=globalThis.PF?.guildLift?.forMap(map);
    const p=Math.max(0,Math.min(1,lift?.position??0)),moving=!!lift?.moving;
    if(lastPosition!==p||lastMoving!==moving){
      car.position.y=rise*p;weight.position.y=.32+rise*(1-p);
      hardware.move(p,weight.position.y);lastPosition=p;lastMoving=moving;
    }
    const state=lift?.cargo??'waiting';
    cargo.visible=state==='aboard'||state==='sealed';
    seal.visible=state==='sealed';
    const aspect=moving?'amber':lift?.registered?'blue':'green';
    if(aspect!==lastAspect){
      const color=aspect==='amber'?0xffa34e:aspect==='blue'?0x72d9ff:0x7aedb4;
      signalMaterial.color.setHex(color);signalMaterial.emissive.setHex(color);
      cutaway.syncLamp(signalMaterial);lastAspect=aspect;
    }
    const freight=globalThis.PF?.serviceMachines?.stateFor(map);
    const active=freight?.stage===2;
    const progress=active?1-(freight.transfer||0)/freight.spec.transferTime:freight?.stage>=3?1:0;
    needle.rotation.z=1.04-2.08*Math.max(0,Math.min(1,progress));
    cutaway.step(lift);
  }
  const url=new URL('../../assets/campaign/world/credit/receiving-hall.glb',import.meta.url);
  const ready=new Loader().loadAsync(url.href).then(({scene})=>{
    if(disposed){release(scene);return;}
    model=scene;root.add(model);
    const part=name=>model.getObjectByName(name);
    car=part('OpenCar');cargo=part('BondedChest');seal=part('BlueWaxSeal');
    signalMaterial=part('LandingSignal').material;needle=part('BerthNeedle');
    weight=part('Counterpoise');weight.add(part('CounterpoiseGlass'));
    // These small glazing inserts are internally illuminated. Direct sun on the
    // brass and limestone should not bleach the tube's blue phosphor at quay scale.
    const tube=part('GuideLights').material;
    tube.color.setHex(0x000000);tube.emissive.setHex(0x009ce9);
    tube.emissiveIntensity=1;tube.toneMapped=false;tube.metalness=0;tube.roughness=1;
    car.add(cargo,seal);
    model.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
    hardware=liftHardware(T,model,car,rise);
    cutaway=rigCutaway(T,model,map,terrain,h);
    update();
  });
  return {root,ready,update,dispose(){
    if(disposed)return;
    disposed=true;cutaway?.dispose();hardware?.dispose();if(model)release(model);root.clear();car=null;
  }};
}
