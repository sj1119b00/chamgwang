const depth=.58;
const art=name=>new URL('../../assets/campaign/world/albany/'+name+'.glb',import.meta.url).href;

// Positive X is the serving hatch in the scanned mesh. The newspaper rack
// turns towards the street, and the counter sits just behind the north kerb.
export function placeTeaKiosk(T,model,prop,ground){
  const size=prop.h*400/484,z=(prop.y-83)/depth;
  model.name='Albany tea and newspaper stall';
  model.scale.set(size*.78,size,size*.99);
  model.rotation.y=-1.24;
  model.position.set(prop.x,ground(prop.x,z)+size/2,z);
  model.updateMatrixWorld(true);
  model.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=o.receiveShadow=true;
    const m=o.material;
    if(m.map)m.map.anisotropy=4;
    m.onBeforeCompile=s=>{
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 stallPoint;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nstallPoint=position;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 stallPoint;')
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          float front=smoothstep(.015,.20,stallPoint.x);
          vec2 lampDelta=(stallPoint.yz-vec2(.225,0.))/vec2(.066,.052);
          float lantern=exp(-dot(lampDelta,lampDelta));
          float shelf=(stallPoint.y+.038)/.16;
          float counter=exp(-shelf*shelf)*smoothstep(-.06,.14,stallPoint.x);
          totalEmissiveRadiance+=front*lantern*max(0.,diffuseColor.r-.09)*vec3(2.1,1.15,.39);
          totalEmissiveRadiance+=counter*diffuseColor.rgb*vec3(.68,.42,.21);`);
    };
  });
  return model;
}

function release(model){
  const owned=new Set(),textures=new Set();
  model.traverse(o=>{
    if(!o.isMesh)return;
    owned.add(o.geometry);if(o.skeleton)owned.add(o.skeleton);
    for(const m of [].concat(o.material)){
      owned.add(m);
      for(const value of Object.values(m))if(value?.isTexture)textures.add(value);
    }
  });
  const images=new Set();
  for(const t of textures){images.add(t.source.data);t.dispose();}
  for(const o of owned)o.dispose();
  for(const im of images)im?.close?.();
  model.removeFromParent();
}

function porterRoute(T,model,clips,points,ground){
  const mixer=new T.AnimationMixer(model),actions={};
  for(const clip of clips)actions[clip.name]=mixer.clipAction(clip);
  if(actions.handoff){
    actions.handoff.setLoop(T.LoopOnce,1);
    actions.handoff.clampWhenFinished=true;
  }
  const handoffLength=actions.handoff?.getClip().duration||0;
  const walkSpeed=122,turnSpeed=3.6;
  let goal=1,direction=1,hold=3.05,elapsedAtStop=0,playing='',lastPose=0;
  const xy=[...points[0]];
  model.name='Night mail porter';model.scale.setScalar(141);
  model.rotation.y=-2.8;
  model.traverse(o=>{if(o.isSkinnedMesh){
    o.castShadow=o.receiveShadow=true;
    o.boundingSphere=new T.Sphere(new T.Vector3(0,.91,.04),1.28);
  }});
  function animate(name){
    if(playing===name)return;
    const next=actions[name]||actions.idle;
    if(!next)return;
    const previous=actions[playing];
    next.reset().play();if(previous&&previous!==next)next.crossFadeFrom(previous,.20,false);
    playing=name;
  }
  function turn(angle,dt){
    const d=angle-model.rotation.y;
    model.rotation.y+=Math.max(-turnSpeed*dt,Math.min(turnSpeed*dt,Math.atan2(Math.sin(d),Math.cos(d))));
  }
  function place(){model.position.set(xy[0],ground(xy[0],xy[1]/depth),xy[1]/depth);}
  place();animate('idle');mixer.update(0);
  return {update(dt,hero){
    if(dt<=0)return;
    if(hold>0){
      hold-=dt;elapsedAtStop+=dt;
      animate(elapsedAtStop<handoffLength?'handoff':'idle');
      turn(direction>0?-2.83:1.18,dt);
    }else{
      const target=points[goal],dx=target[0]-xy[0],dz=(target[1]-xy[1])/depth;
      const length=Math.hypot(dx,dz),step=Math.min(walkSpeed*dt,length);
      const f=length?step/length:0,nx=xy[0]+dx*f,ny=xy[1]+dz*depth*f;
      // Give a player crossing the pavement right of way, then resume the round.
      const blocked=hero&&Math.hypot(nx-hero.x,(ny-hero.gy)/depth)<81&&
        dx*(hero.x-xy[0])+dz*(hero.gy-xy[1])/depth>0;
      if(blocked)animate('idle');
      else{
        animate('walk');turn(Math.atan2(dx,dz),dt);
        xy[0]=nx;xy[1]=ny;place();
        if(step>=length){
          if(goal===0||goal===points.length-1){hold=goal===0?3.7:4.4;elapsedAtStop=0;direction*=-1;}
          goal+=direction;
        }
      }
    }
    lastPose+=dt;
    if(lastPose>=1/30){mixer.update(lastPose);lastPose=0;}
  },dispose(){mixer.stopAllAction();mixer.uncacheRoot(model);}};
}

export function stationShift(T,room,ground,Loader){
  const root=new T.Group();root.name='Albany night shift';
  const stall=room.props.find(p=>p.art==='p_tea_kiosk');
  let closed=false,kiosk=null,porter=null;
  const owned=[];
  async function load(name,install){
    if(!Loader)return;
    try{
      const gltf=await new Loader().loadAsync(art(name));
      if(closed){release(gltf.scene);return;}
      owned.push(gltf.scene);install(gltf);root.add(gltf.scene);
    }catch(error){if(!closed)console.warn('Albany '+name,error);}
  }
  const ready=Promise.all([
    stall&&load('tea-kiosk',g=>{kiosk=placeTeaKiosk(T,g.scene,stall,ground);}),
    load('night-porter',g=>{porter=porterRoute(T,g.scene,g.animations,room.worldScene.mailRound,ground);})
  ]);
  return {root,ready,get kiosk(){return kiosk;},update(dt,hero){porter?.update(dt,hero);},
    dispose(){closed=true;porter?.dispose();for(const model of owned)release(model);root.clear();}};
}
