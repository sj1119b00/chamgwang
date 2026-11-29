const ASSET=new URL('../../assets/campaign/world/elite/folio-clerks.glb',import.meta.url).href;
const DEPTH=.58,UP=Math.sqrt(1-DEPTH*DEPTH);

// The folio registrar and survey clerk stand on the inset loggia paving,
// behind their own desks. u runs west while the characters face south (+Z).
const DESKS=[
  {role:'archive',u:830,v:139,yaw:-.24,scale:52,phase:.48},
  {role:'map',u:953,v:134,yaw:.35,scale:54,phase:3.45}
];

function release(scene){
  const geometries=new Set(),materials=new Set(),skeletons=new Set(),textures=new Set();
  scene.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    geometries.add(o.geometry);materials.add(o.material);skeletons.add(o.skeleton);
    if(o.material.map)textures.add(o.material.map);
  });
  for(const skeleton of skeletons)skeleton.dispose();
  for(const geometry of geometries)geometry.dispose();
  for(const material of materials)material.dispose();
  for(const texture of textures){texture.dispose();texture.source.data?.close?.();}
  scene.removeFromParent();
}

export function folioClerks(T,map,terrain,GLTFLoader){
  const root=new T.Group();root.name='Elite · folio registrar and survey clerk';
  const f=terrain.cloister;
  if(!f||map.room||map.regional?.no!==4)return {root,update(){},dispose(){}};
  const w=f.point(0,0),center=f.point(891.5,137);
  const floor=f.high+12.5;
  root.position.set(w.x,floor,w.y/DEPTH);
  let disposed=false,model=null,mixer=null,elapsed=0,lastPose=-Infinity,pixels=1;
  const ready=new GLTFLoader().loadAsync(ASSET).then(gltf=>{
    if(disposed){release(gltf.scene);return;}
    model=gltf.scene;root.add(model);mixer=new T.AnimationMixer(model);
    for(const {role,u,v,yaw,scale,phase} of DESKS){
      const worker=model.getObjectByName(role+'_worker');
      worker.position.set(-u,0,v);worker.rotation.y=yaw;worker.scale.setScalar(scale);
      const mesh=worker.getObjectByProperty('isSkinnedMesh',true);
      mesh.castShadow=mesh.receiveShadow=true;
      // Covers the complete book/caliper gesture as well as the standing body.
      mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.97,.05),1.18);
      const clip=T.AnimationClip.findByName(gltf.animations,role+'_at_work');
      const action=mixer.clipAction(clip).play();action.time=phase;
    }
    mixer.update(0);
  });
  function update(dt,time,pixelsPerUnit){elapsed=time;pixels=pixelsPerUnit;}
  function beforeRender(gpu,scene,camera){
    if(!mixer)return;
    const screenX=center.x-camera.position.x;
    const screenY=(floor+52-camera.position.y)*UP-(center.y/DEPTH-camera.position.z)*DEPTH;
    if(Math.abs(screenX)>camera.right+112||Math.abs(screenY)>camera.top+85)return;
    const interval=pixels*100<25?1/12:1/30;
    if(elapsed-lastPose<interval)return;
    // Catch up with the field clock after re-entry without ticking offscreen rigs.
    mixer.update(elapsed-(Number.isFinite(lastPose)?lastPose:0));lastPose=elapsed;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    if(mixer){mixer.stopAllAction();mixer.uncacheRoot(model);mixer=null;}
    if(model){release(model);model=null;}
  }
  return {root,ready,update,beforeRender,dispose};
}
