const DEPTH=.58;
const ease=value=>{const t=Math.min(1,Math.max(0,value));return t*t*(3-2*t);};

export function rigCreditLighter(T,map,terrain,Loader,root,ferry,water){
  const origin=terrain.origin,basin=map.regional.design.relief.basins[0],datum=basin[4]+82;
  const group=new T.Group();group.name='Municipal lighter and patent hoist';
  group.position.set(origin.x+880,datum,(origin.y-1158)/DEPTH);root.add(group);
  const along=new T.Vector3(192,0,-53/DEPTH),axis=new T.Vector3(0,1,0);
  const heading=Math.atan2(-along.z,along.x),ropeStart=new T.Vector3(),ropeEnd=new T.Vector3(),delta=new T.Vector3();
  const geometries=new Set(),materials=new Set(),textures=new Set(),images=new Set();
  let closed=false,rig=null,previous=null;
  water.uniforms.quayVessels.value.set(group.position.x,group.position.z,ferry.position.x,ferry.position.z);
  function release(){
    for(const resources of [geometries,materials,textures]){for(const value of resources)value.dispose();resources.clear();}
    for(const im of images)im?.close?.();images.clear();
  }
  const ready=new Loader().loadAsync(new URL('../../assets/campaign/world/credit/municipal-lighter.glb',import.meta.url).href).then(({scene})=>{
    scene.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=o.receiveShadow=true;
      geometries.add(o.geometry);materials.add(o.material);
      for(const v of Object.values(o.material))if(v?.isTexture){textures.add(v);images.add(v.image);}
    });
    if(closed){release();return;}
    const object=name=>scene.getObjectByName(name);
    // Capture all named pivots before reparenting the individual glTF meshes.
    const lighter=object('BondedLighter'),boat=object('CrossingFerry'),dock=object('QuaysideHoist');
    const carriage=object('PatentTrolley'),hook=object('CargoSpreader'),caseMesh=object('BondedCase'),wire=object('HoistWire'),lamp=object('CradleLamp');
    const portWire=wire.clone();portWire.name='Second purchase wire';
    lamp.material=new T.MeshStandardMaterial({metalness:.28,roughness:.33,emissiveIntensity:.65});
    materials.add(lamp.material);lamp.position.set(366,322,(-1209+1158)/DEPTH-4);
    lamp.scale.set(1.65,1.4,1.65);
    for(const m of [lighter,dock,carriage,hook,caseMesh,wire,portWire,lamp])group.add(m);
    ferry.add(boat);carriage.rotation.y=heading;
    rig={carriage,hook,caseMesh,wires:[wire,portWire],lamp};
    update();
  });
  function update(){
    const positions=water.uniforms.quayVessels.value;
    positions.z=ferry.position.x;positions.w=ferry.position.z;
    if(!rig)return;
    const state=globalThis.PF?.creditBerth?.stateFor(map),phase=state?.phase;
    const p=Number.isFinite(state?.progress)?Math.min(1,Math.max(0,state.progress)):0;
    const sway=Number.isFinite(state?.sway)?state.sway:0,signal=phase==='spotting'?(state.aligned?1:2):0;
    if(previous&&previous.p===p&&previous.sway===sway&&previous.signal===signal)return;
    previous={p,sway,signal};
    const lift=ease(p/.35),traverse=ease((p-.35)/.35),lower=ease((p-.70)/.24),release=ease((p-.94)/.06);
    const {carriage,hook,caseMesh,wires,lamp}=rig;
    const x=133+along.x*traverse,z=along.z*traverse;
    const caseY=65+(340-65)*lift+(280-340)*lower;
    carriage.position.set(x,275-datum,z);
    caseMesh.position.set(x+sway,caseY,z);hook.position.set(x+sway,caseY+release*39,z);
    wires.forEach((wire,i)=>{
      const side=i===0?-1:1;
      ropeStart.set(x+side*5*Math.sin(heading),carriage.position.y-4,z+side*5*Math.cos(heading));
      ropeEnd.set(hook.position.x,hook.position.y+58,z+side*5);
      delta.subVectors(ropeEnd,ropeStart);
      wire.position.copy(ropeStart);wire.scale.y=delta.length();wire.quaternion.setFromUnitVectors(axis,delta.normalize());
    });
    const color=signal===1?0x58f7c5:signal===2?0xffb342:0x79aeb0;
    lamp.material.color.setHex(color);lamp.material.emissive.setHex(color);
  }
  return {ready,update,dispose(){
    closed=true;group.removeFromParent();group.clear();release();
  }};
}
