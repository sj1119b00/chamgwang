import * as T from '../frame/vendor/three/three.module.min.js';
import {GLTFLoader} from '../frame/vendor/three/GLTFLoader.js';
import {mergeGeometries} from '../frame/vendor/three/BufferGeometryUtils.js';
import {attachWardrobe} from './playable-wardrobe.mjs?v=2';

function batchBattleSurfaces(root) {
  const groups=new Map(),users=new Map();
  root.updateMatrixWorld(true);
  root.traverse(obj=>{
    if(!obj.isSkinnedMesh)return;
    users.set(obj.geometry,(users.get(obj.geometry)||0)+1);
    // Animated corrective targets must keep their named node binding. Alpha
    // blended surfaces must keep their original transparency sorting order.
    if(obj.children.length||obj.morphTargetInfluences?.length||Array.isArray(obj.material)||obj.material.transparent)return;
    const geometry=obj.geometry,attributes=Object.entries(geometry.attributes).map(([k,v])=>
      [k,v.itemSize,v.array.constructor.name,v.normalized].join(':')).sort().join(',');
    const key=[obj.parent.uuid,obj.skeleton.bones.map(b=>b.uuid).join(','),obj.bindMatrix.elements.join(','),
      obj.matrix.elements.join(','),obj.material.uuid,obj.userData.slot,obj.userData.owner,obj.userData.kit,obj.userData.role,obj.userData.wardrobeBody,
      /held|knuckles/i.test(obj.name),attributes,!!geometry.index].join('|');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(obj);
  });
  for(const batch of groups.values()){
    if(batch.length<2)continue;
    const first=batch[0],merged=mergeGeometries(batch.map(s=>s.geometry));
    if(!merged)continue;
    const original=batch.map(s=>s.geometry);
    first.geometry=merged;
    first.userData.members=batch.map(s=>s.name);
    for(const ob of batch.slice(1))ob.removeFromParent();
    for(const geo of original){
      const n=users.get(geo)-1;users.set(geo,n);if(!n)geo.dispose();
    }
  }
}

function disposeModel(model) {
  if (!model) return;
  model.wardrobe?.dispose();
  model.mixer.stopAllAction();model.mixer.uncacheRoot(model.root);
  const geometry=new Set(), materials=new Set(), textures=new Set(), skeletons=new Set();
  model.root.traverse(obj=>{
    if (obj.geometry) geometry.add(obj.geometry);
    if (obj.skeleton) skeletons.add(obj.skeleton);
    if (obj.material) for (const m of [].concat(obj.material)) materials.add(m);
  });
  for (const m of materials) {
    for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
    m.dispose();
  }
  for (const g of geometry) g.dispose();
  for (const s of skeletons) s.dispose();
  for (const t of textures) {t.dispose();t.source?.data?.close?.();}
  model.root.removeFromParent();
}

function lighting(scene) {
  scene.add(new T.HemisphereLight(0xe5efff,0xae9083,1.85));
  for (const [color,power,x,y,z] of [[0xffe7d3,2.1,-3,4,4],[0xd4e4ff,.85,3,2,-2]]) {
    const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
  }
}

function configurePresentation(slot,model) {
  const revised=model.clips.has('design.turnaround');
  const sky=slot.scene.children.find(light=>light.isHemisphereLight);
  sky.intensity=revised?2.05:1.85;
  sky.groundColor.setHex(revised?0xc8bba8:0xae9083);
  slot.localLight.color.setHex(0xf4f7ff);
  slot.localLight.position.set(2.8,2.1,4.8);
  slot.localLight.intensity=revised?.82:0;
  slot.studioExposure=revised?1.18:1.06;
  if(!revised)return;
  model.root.traverse(mesh=>{
    const material=mesh.material;
    if(!material||!['cornea','tear'].includes(material.userData?.role))return;
    // Screen-space refraction blurs the iris in the small menu render target.
    // A clear specular film keeps the authored pupil and limbus visible.
    material.transmission=0;
    material.transparent=true;
    material.opacity=.07;
    material.depthWrite=false;
    material.side=T.FrontSide;
    material.needsUpdate=true;
  });
}

function newSlot() {
  const scene=new T.Scene();lighting(scene);
  const localLight=new T.DirectionalLight(0xffffff,0);
  scene.add(localLight);
  const image=document.createElement('canvas');
  image.width=image.height=1;
  return {id:null,model:null,ticket:0,abort:null,error:null,retry:0,frames:0,paints:0,
    last:-Infinity,key:null,scene,camera:new T.OrthographicCamera(-1,1,1,-1,.01,40),
    image,context:image.getContext('2d'),width:1,height:1,resizes:0,projection:null,localLight};
}

function makeModel(gltf) {
  const root=gltf.scene, mixer=new T.AnimationMixer(root);
  const clips=new Map(gltf.animations.map(c=>[c.name,c]));
  const bones=[],gear=[],morphs=[];
  const rest=new Map(),matrix=new T.Matrix4(),at=new T.Vector3();
  root.updateMatrixWorld(true);
  root.traverse(obj=>{
    if (obj.isBone) bones.push({obj,position:obj.position.clone(),quaternion:obj.quaternion.clone()});
    if (!obj.isMesh) return;
    obj.frustumCulled=false;
    if (obj.userData.slot==='gear' && /held|knuckles/i.test(obj.name)) gear.push(obj);
    if (obj.morphTargetInfluences) morphs.push({obj,weights:obj.morphTargetInfluences.slice()});
    if (obj.skeleton&&!rest.size) obj.skeleton.bones.forEach((bone,i)=>{
      at.setFromMatrixPosition(matrix.copy(obj.skeleton.boneInverses[i]).invert());
      rest.set(bone.name,at.clone());
    });
  });
  // Three sanitises dots in glTF node names to keep animation property binding unambiguous.
  const getBone=name=>rest.get(name)||rest.get(name.replace('.',''))||rest.get(name.replace('.','_'));
  const thigh=getBone('Thigh.R'),foot=getBone('Foot.R'),head=getBone('Head');
  const scale=thigh&&foot?(thigh.y-foot.y)/.49:1.74;
  const joints=Object.fromEntries(bones.map(b=>[b.obj.name.replace(/[._]/g,''),b.obj]));
  const arms=['R','L'].map(side=>{
    const chain=['UpperArm','Forearm','Hand','Grip'].map(n=>joints[n+side]);
    if(chain.some(b=>!b)||!getBone('Grip.'+side)||!getBone('Hand.'+side))return null;
    return {side,chain,offset:getBone('Grip.'+side).clone().sub(getBone('Hand.'+side)),
      saved:chain.map(b=>({p:b.position.clone(),q:b.quaternion.clone()}))};
  }).filter(Boolean);
  return {root,mixer,clips,bones,morphs,gear,joints,scale,headHeight:head?.y||1.64,
    action:null,actionName:null,sampleTime:0,blendFrom:false,arms,corrected:false};
}

function sample(model,name,time,blend=1,loop=false) {
  const clip=model.clips.get(name);
  if (!clip) return false;
  if(model.corrected){
    // Mixer tracks that are constant at both samples need no write. Restore
    // their authored values before evaluating another frame or clip transition.
    for(const arm of model.arms)arm.chain.forEach((b,i)=>{
      b.position.copy(arm.saved[i].p);b.quaternion.copy(arm.saved[i].q);
    });
    model.corrected=false;
  }
  if (model.actionName!==name) {
    model.blendFrom=!!model.action&&blend<1;
    if (model.blendFrom) {
      for (const b of model.bones) {b.position.copy(b.obj.position);b.quaternion.copy(b.obj.quaternion);}
      for (const m of model.morphs) m.weights=m.obj.morphTargetInfluences.slice();
    }
    model.action?.stop();
    model.action=model.mixer.clipAction(clip);model.action.reset();
    model.action.setLoop(T.LoopOnce,1);model.action.clampWhenFinished=true;
    model.action.play();model.actionName=name;
  }
  model.sampleTime=loop&&clip.duration>0?T.MathUtils.euclideanModulo(time,clip.duration):
    T.MathUtils.clamp(time,0,clip.duration);
  model.action.time=model.sampleTime;model.mixer.update(0);
  if (model.blendFrom && blend<1) {
    for (const b of model.bones) {b.obj.position.lerp(b.position,1-blend);b.obj.quaternion.slerp(b.quaternion,1-blend);}
    for (const m of model.morphs) for (let i=0;i<m.weights.length;i++)
      m.obj.morphTargetInfluences[i]=T.MathUtils.lerp(m.weights[i],m.obj.morphTargetInfluences[i],blend);
  } else model.blendFrom=false;
  return true;
}

const work=Array.from({length:17},()=>new T.Vector3());
const rotations=Array.from({length:4},()=>new T.Quaternion());
function worldQuaternion(bone,world) {
  bone.parent.getWorldQuaternion(rotations[3]);
  bone.quaternion.copy(rotations[3].invert()).multiply(world);
  bone.updateWorldMatrix(true,true);
}
function swing(bone,from,to) {
  if(from.lengthSq()<1e-9||to.lengthSq()<1e-9)return;
  rotations[1].setFromUnitVectors(from.normalize(),to.normalize());
  bone.getWorldQuaternion(rotations[2]);
  worldQuaternion(bone,rotations[2].premultiply(rotations[1]));
}
function fitContacts(model,state,id) {
  const joints=state.J;
  if(!joints||!model.arms.length)return;
  model.root.updateWorldMatrix(true,true);
  const target=(p,out)=>out.set(-p[1],p[2],p[0]).multiplyScalar(model.scale).applyMatrix4(model.root.matrixWorld);
  const vector=(p,out)=>out.set(-p[1],p[2],p[0]).transformDirection(model.root.matrixWorld);
  for(const arm of model.arms){
    const [upper,forearm,hand,grip]=arm.chain,side=arm.side.toLowerCase();
    const tip=joints['h'+side],pole=joints['e'+side];
    if(!tip||!pole)continue;
    arm.chain.forEach((b,i)=>{arm.saved[i].p.copy(b.position);arm.saved[i].q.copy(b.quaternion);});
    const [a,b,c,axis,poleDir,wrist,nextB,newC,end,one,two,dir,axisWorld,handle,gripTarget]=work;
    target(tip,end);target(pole,poleDir);
    upper.getWorldPosition(a);forearm.getWorldPosition(b);hand.getWorldPosition(c);
    hand.getWorldQuaternion(rotations[0]);
    wrist.copy(end).sub(one.copy(arm.offset).applyQuaternion(rotations[0]));
    const upperLength=a.distanceTo(b),lowerLength=b.distanceTo(c);
    axis.subVectors(wrist,a);
    const distance=T.MathUtils.clamp(axis.length(),Math.abs(upperLength-lowerLength)+1e-5,upperLength+lowerLength-1e-5);
    if(distance<1e-5||axis.lengthSq()<1e-9)continue;
    axis.normalize();poleDir.sub(a).addScaledVector(axis,-poleDir.dot(axis));
    if(poleDir.lengthSq()<1e-8)poleDir.subVectors(b,a).addScaledVector(axis,-one.subVectors(b,a).dot(axis));
    if(poleDir.lengthSq()<1e-8)poleDir.crossVectors(axis,Math.abs(axis.y)<.85?one.set(0,1,0):one.set(1,0,0));
    poleDir.normalize();
    const along=(upperLength*upperLength-lowerLength*lowerLength+distance*distance)/(2*distance);
    nextB.copy(a).addScaledVector(axis,along).addScaledVector(poleDir,Math.sqrt(Math.max(0,upperLength*upperLength-along*along)));
    newC.copy(a).addScaledVector(axis,distance);
    swing(upper,one.subVectors(b,a),two.subVectors(nextB,a));
    forearm.getWorldPosition(b);hand.getWorldPosition(c);
    swing(forearm,one.subVectors(c,b),two.subVectors(newC,b));
    worldQuaternion(hand,rotations[0]);
    if(side==='r'&&id==='sword'){
      target(joints.sb,gripTarget);vector(joints.sdir,dir);
      gripTarget.addScaledVector(dir,-.04*model.scale);
    }else gripTarget.copy(end);
    grip.position.copy(grip.parent.worldToLocal(handle.copy(gripTarget)));
    grip.updateWorldMatrix(true,false);
    if((side==='r' && id!=='fist' && id!=='pyro')||(id==='assassin'&&side==='l')){
      if(side==='l'){
        target(joints.lt,dir);target(joints.lb,one);dir.sub(one).normalize();
      } else vector(joints.sdir,dir);
      if(id==='gunner')axisWorld.set(0,0,1);
      else if(id==='sword')axisWorld.set(-.07,-1,.12);
      else if(id==='assassin')axisWorld.set(0,-1,.1);
      else axisWorld.set(0,1,0);
      grip.getWorldQuaternion(rotations[2]);axisWorld.applyQuaternion(rotations[2]);
      swing(grip,axisWorld,dir);
    }
  }
  model.corrected=true;
}

export function openStudio(base,files,readOutfit=id=>id) {
  // Render detail comes from the engine's quality table (engine/quality.js).
  const sharp=globalThis.ENG?.q?.view||{heroScale:1,heroWidth:544};
  const gpu=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  gpu.setClearColor(0,0);gpu.outputColorSpace=T.SRGBColorSpace;
  gpu.toneMapping=T.ACESFilmicToneMapping;gpu.toneMappingExposure=1.06;
  const loader=new GLTFLoader(),menu=newSlot(),battle=newSlot();
  let live=true,lost=false,lastWidth=0,lastHeight=0,viewWidth=0,viewHeight=0,resizes=0;
  gpu.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;});
  gpu.domElement.addEventListener('webglcontextrestored',()=>{
    lost=false;menu.key=battle.key=null;lastWidth=lastHeight=viewWidth=viewHeight=0;
  });

  function clear(slot) {
    slot.ticket++;slot.abort?.abort();slot.abort=null;
    disposeModel(slot.model);slot.model=null;slot.id=null;slot.key=null;
    slot.last=-Infinity;slot.error=null;slot.retry=0;
    slot.image.width=slot.image.height=slot.width=slot.height=1;
  }
  function select(slot,id,prefix) {
    slot.used=performance.now();
    if (slot.id===id&&(!slot.error||performance.now()<slot.retry)) return slot.model;
    clear(slot);slot.id=id;
    const task=slot.ticket,abort=slot.abort=new AbortController();
    const actorBase=typeof base==='function'?base(id):base;
    const url=new URL(prefix+files[id]+'.glb',actorBase);
    url.search=new URL(actorBase,import.meta.url).search;
    (async()=>{
      const res=await fetch(url,{signal:abort.signal});
      if (!res.ok) throw Error(res.status+' '+url.pathname);
      const bytes=await res.arrayBuffer();
      if (!live||task!==slot.ticket) return;
      const asset=await loader.parseAsync(bytes,new URL('.',url).href);
      if(slot===battle)batchBattleSurfaces(asset.scene);
      const model=makeModel(asset);
      if(slot===menu) configurePresentation(slot,model);
      if (!live||task!==slot.ticket) {disposeModel(model);return;}
      const wardrobeBase=typeof base==='function'?base(id,'wardrobe'):base;
      model.wardrobe=attachWardrobe(model,id,wardrobeBase,slot===battle?'combat':'selection',loader,readOutfit,()=>{slot.key=null;model.root.userData.surfaceChanged=true;});
      // Link the model's shaders before its first frame so that frame does not freeze the game.
      try{await gpu.compileAsync(model.root,slot.camera,slot.scene);}catch{}
      if (!live||task!==slot.ticket) {disposeModel(model);return;}
      slot.model=model;slot.scene.add(model.root);slot.abort=null;
    })().catch(err=>{
      if (task!==slot.ticket||abort.signal.aborted) return;
      slot.error=String(err.message||err);slot.retry=performance.now()+15000;slot.abort=null;
    });
    return null;
  }
  function raster(slot,w,h) {
    if (lost||!live) return false;
    slot.model.wardrobe.update();
    // A moving blade changes the crop almost every frame. Keep its render
    // resolution exact and grow the backing stores only when the crop outgrows them.
    const image=slot.image;
    // The battle surface is allocated once at its largest size: growing it mid-swing reallocates GPU buffers and drops frames.
    const capacityW=slot===battle?sharp.heroWidth:w;
    const capacityH=slot===battle?Math.ceil(sharp.heroWidth*1.25):h;
    if(image.width!==capacityW||image.height!==capacityH){
      if(image.width!==capacityW)image.width=capacityW;
      if(image.height!==capacityH)image.height=capacityH;
      slot.resizes++;
    }
    const gpuW=Math.max(menu.image.width,battle.image.width),gpuH=Math.max(menu.image.height,battle.image.height);
    if(lastWidth!==gpuW||lastHeight!==gpuH){
      gpu.setSize(gpuW,gpuH,false);lastWidth=gpuW;lastHeight=gpuH;viewWidth=0;resizes++;
    }
    if(viewWidth!==w||viewHeight!==h){
      // Anchor to WebGL's original pixel grid, including fragment coordinates.
      gpu.setViewport(0,0,w,h);gpu.setScissor(0,0,w,h);gpu.setScissorTest(true);
      viewWidth=w;viewHeight=h;
    }
    gpu.toneMappingExposure=slot.studioExposure||1.06;
    gpu.render(slot.scene,slot.camera);
    // Canvas2D's origin is the upper left of the shared surface.
    slot.context.globalCompositeOperation='copy';slot.context.drawImage(gpu.domElement,0,gpuH-h,w,h,0,0,w,h);
    slot.width=w;slot.height=h;
    slot.frames++;slot.last=performance.now();
    return true;
  }
  function portrait(g,id,time,size,yaw,close) {
    const m=select(menu,id,'');
    if (!m||lost) return false;
    if (battle.id&&performance.now()-battle.used>4500) clear(battle);
    const aspect=g.canvas.width/g.canvas.height;
    const h=Math.min(768,Math.max(200,g.canvas.height)),w=Math.round(h*aspect);
    const key=[id,w,h,yaw,close].join('/');
    if (menu.key!==key || performance.now()-menu.last>=65) {
      const sourceFace=close && id==='sword' && m.clips.has('design.turnaround');
      if (!close && m.clips.has('design.turnaround')) sample(m,'design.turnaround',0);
      else if(sourceFace) sample(m,'reference',0);
      else if (close && m.clips.has('portrait')) sample(m,'portrait',0);
      else if (!sample(m,'idle',time,1,true)) sample(m,'reference',0);
      // The sword portrait was photographed at 0.679 rad from the frontal camera.
      m.root.rotation.y=sourceFace?yaw-.20-.679:yaw;
      const height=sourceFace?.46:close?.57:2.35,cy=close?m.headHeight-.038:1.00;
      const center=work[0].set(0,cy,0);
      if(close&&m.joints.Head){
        m.joints.Head.getWorldPosition(center);
        center.x+=Math.sin(m.root.rotation.y)*.035;center.z+=Math.cos(m.root.rotation.y)*.035;center.y=cy;
      }
      const c=menu.camera;c.position.set(center.x,cy+.27,center.z+6);c.lookAt(center);
      Object.assign(c,{left:-height*aspect/2,right:height*aspect/2,top:height/2,bottom:-height/2});c.updateProjectionMatrix();
      if (!raster(menu,w,h)) return false;
      menu.key=key;menu.framing=close?'face':'full';
    }
    g.drawImage(menu.image,0,0,size,g.canvas.height);menu.paints++;return true;
  }
  function actor(g,id,state,x,y,phase,sc,depth,clock,light) {
    const m=select(battle,id,'lod/');
    if (!m||lost) return false;
    if (menu.id&&performance.now()-menu.used>4500) clear(menu);
    let clip='game.'+state.name;
    if (!m.clips.has(clip)) clip=state.loco?'game.idle':'attack';
    const data=m.clips.get(clip);
    if (!data) return false;
    const movement=state.name==='run',idle=state.name==='idle';
    const time=movement?phase*data.duration:idle?clock:state.t;
    const blend=state.blend>0?Math.min(1,state.bt/state.blend):1;
    const scale=sc/m.scale;
    // Match the existing oblique projection exactly: lateral metres have the
    // same scale as height and ground depth is compressed by the game's FSY.
    // Keep airborne finishers, thrusts and long weapons in the transparent raster.
    // Locomotion normally uses the fixed frame, avoiding camera jitter.
    let halfW=1.9,lo=-.52,hi=2.60;
    const cos=Math.cos(state.yaw),sin=Math.sin(state.yaw);
    for (const k of ['hd','hr','hl','ar','al','sp','st','lt']) {
      const v=state.J?.[k];if (!v) continue;
      const sx=(v[0]*cos-v[1]*sin)*m.scale;
      const sy=(v[2]-(v[0]*sin+v[1]*cos)*depth)*m.scale;
      halfW=Math.max(halfW,Math.abs(sx)+.28);lo=Math.min(lo,sy-.22);hi=Math.max(hi,sy+.32);
    }
    const width=2*halfW,height=hi-lo,center=(hi+lo)/2;
    const matrix=g.getTransform();
    const px=Math.max(.5,Math.hypot(matrix.a,matrix.b));
    // Draw more pixels than the screen shows and shrink them: edges, the face and the blade stay crisp at game size.
    const w=Math.max(160,Math.min(sharp.heroWidth,Math.round(width*scale*px*sharp.heroScale/16)*16));
    const h=Math.min(sharp.heroWidth*1.25,Math.max(96,Math.round(w*height/width)));
    // On a 3D map the world's renderer draws him: its lights, its depth, no second renderer and no extra copy.
    const host=globalThis.PF?.worldView?.stage?.();
    if (host) {
      const stamp=[clip,time,state.yaw,blend,state.hideW,x,y,host.frame()].join('/'),fresh=stamp!==battle.hostKey;
      if (fresh) {
        if (m.root.parent!==host.group) host.group.add(m.root);
        host.rest();
        if (!sample(m,clip,time,blend,movement||idle)) return false;
        for (const obj of m.gear) obj.visible=!(id==='axe'&&state.hideW);
        m.root.rotation.y=Math.PI*.5-state.yaw;
        fitContacts(m,state,id);
      }
      // (x,y) is his spot on the ground; a jump is part of the pose
      if (!host.draw(g,{x,gy:y,drawX:x,drawY:y,scale,halfW,lo,hi,light},fresh)) return false;
      battle.hostKey=stamp;battle.key=null;battle.hosted=true;
      battle.world={x,y,scale,depth};battle.paints++;if(fresh)battle.frames++;
      return true;
    }
    if (battle.hosted||m.root.parent!==battle.scene) {
      // back in the engine's own studio (no 3D map on screen)
      battle.scene.add(m.root);
      battle.hosted=false;battle.key=battle.hostKey=null;
    }
    const key=[clip,time,state.yaw,blend,state.hideW,w,h,width,center].join('/');
    if (key!==battle.key) {
      if (!sample(m,clip,time,blend,movement||idle)) return false;
      for (const obj of m.gear) obj.visible=!(id==='axe'&&state.hideW);
      if (light) {
        battle.localLight.color.setRGB(light.c[0]/255,light.c[1]/255,light.c[2]/255,T.SRGBColorSpace);
        battle.localLight.intensity=Math.max(0,light.s-.25)*1.8;
        battle.localLight.position.set(light.dx*2,1.4,-light.dy*2);
      }
      m.root.rotation.y=Math.PI*.5-state.yaw;
      fitContacts(m,state,id);
      const c=battle.camera;
      const projection=[depth,width,height,center].join('/');
      if (battle.projection!==projection) {
        c.position.set(0,center+depth*8,8);c.lookAt(0,center,0);
        const half=height*.5/Math.sqrt(1+depth*depth);
        Object.assign(c,{left:-width*.5,right:width*.5,top:half,bottom:-half});c.updateProjectionMatrix();
        battle.projection=projection;
      }
      if (!raster(battle,w,h)) return false;
      battle.key=key;
    }
    const smooth=g.imageSmoothingQuality;g.imageSmoothingQuality='high';
    g.drawImage(battle.image,0,0,w,h,x-width*.5*scale,y-(height*.5+center)*scale,width*scale,height*scale);
    g.imageSmoothingQuality=smooth;
    battle.world={x,y,scale,depth};battle.paints++;return true;
  }
  const detail=s=>({id:s.id,loaded:!!s.model,error:s.error,frames:s.frames,paints:s.paints,
    outfit:s.model?.wardrobe?.status(),
    action:s.model?.actionName,time:s.model?.sampleTime,actions:s.model?.clips.size,
    width:s.width,height:s.height,bufferWidth:s.image.width,bufferHeight:s.image.height,resizes:s.resizes,scale:s.model?.scale});
  function sockets(){
    if (!battle.model||!battle.world) return null;
    const result={},p=new T.Vector3(),w=battle.world;
    for(const key of ['GripR','GripL','FootR','FootL','Head']){
      const bone=battle.model.joints[key];if(!bone)continue;
      bone.getWorldPosition(p);
      result[key]=[w.x+p.x*w.scale,w.y+p.z*w.depth*w.scale,p.y*w.scale];
    }
    return result;
  }
  return {actor,portrait,status:()=>({lost,menu:{...detail(menu),framing:menu.framing,yaw:menu.model?.root.rotation.y},battle:{...detail(battle),sockets:sockets()},
    gpu:{draws:gpu.info.render.calls,triangles:gpu.info.render.triangles,geometries:gpu.info.memory.geometries,textures:gpu.info.memory.textures,
      width:lastWidth,height:lastHeight,resizes}}),
    dispose(){live=false;clear(menu);clear(battle);gpu.dispose();gpu.forceContextLoss();}};
}
