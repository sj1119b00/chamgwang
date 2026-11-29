import {GLTFLoader} from '../vendor/three/GLTFLoader.js';

const asset=new URL('../../assets/campaign/world/avon/stationmaster.glb',import.meta.url).href;
const stops=[[0,0,47],[.12,0,84],[.24,0,123],[.35,0,170],[.54,0,170],[.65,39,163],[.77,92,163],[1,221,174]];
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};

// The conductor uses the centre vestibule and the east side of the bay.
// These are along/across station coordinates, in the platform's local survey.
function landing(u){
  const i=stops.findIndex((b,i)=>i>0&&u<=b[0]);
  const a=stops[(i<0?stops.length-1:i)-1],b=stops[i<0?stops.length-1:i];
  const t=clamp((u-a[0])/(b[0]-a[0]));
  return [a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
}

export function stopChoreography(station){
  let lastStage=null,paidAt=null,start=0,aboard=false,lastDwell=-1,visited=false,holdDoor=null;
  function update(train,service,occupied=false){
    const stage=service?.stage,was=lastStage;lastStage=stage;
    const at=!!train?.atBay&&train.phase==='dwell';
    if(!at){
      lastDwell=-1;paidAt=null;holdDoor=null;
      if(train?.phase!=='depart')aboard=false;
      else if(visited)aboard=true;
      visited=false;
      return {visible:false,aboard,clip:'idle'};
    }
    const t=train.elapsed;
    if(t<lastDwell){paidAt=null;aboard=false;visited=false;holdDoor=null;}
    lastDwell=t;
    if(stage===2&&service.restored)visited=true;
    if(!visited)return {visible:false,aboard:false,clip:'idle'};
    const open=station.doorSeconds,close=station.dwellSeconds-open;
    // When a player takes the middle of the narrow landing the conductor
    // presents the ticket through the open vestibule for this stop.
    if(holdDoor===null&&train.doors>=.68)holdDoor=occupied;
    const outward=ease((t-open*.75)/2.45);
    const homeward=1-ease((t-(close-2.58))/2.42);
    const trip=Math.min(outward,homeward);
    if(stage===3&&was===2){paidAt=t;start=trip;}
    if(stage!==2&&paidAt===null)return {visible:false,aboard:false,clip:'idle'};
    let u=trip,clip='board',returning=t>close-2.58;
    if(paidAt!==null){
      const age=t-paidAt,hold=Math.min(.74,Math.max(0,(close-paidAt)*.23));
      const duration=Math.max(.12,Math.min(2.15,close-paidAt-hold-.1));
      u=Math.min(trip,start*(1-ease((age-hold)/duration)));
      returning=age>=hold;
      const canSalute=holdDoor||start<.035||start>.965;
      clip=age<hold&&canSalute?'acknowledge':u>.01?'board':'idle';
    }else if(u>.996)clip=service.canValidate?'offer':'idle';
    else if(u<.002)clip='idle';
    const [s,q]=holdDoor?[0,47+14*u]:landing(u);
    const facing=holdDoor||u<.35?0:clip==='board'||u<.86?Math.PI/2:-.76;
    aboard=u<.05;
    return {visible:train.doors>=.68,aboard,clip,s,q,u,facing,returning};
  }
  return {update};
}

function release(scene){
  const objects=new Set(),textures=new Set();
  scene.traverse(o=>{
    if(!o.isMesh)return;
    objects.add(o.geometry);if(o.skeleton)objects.add(o.skeleton);
    for(const m of [].concat(o.material)){
      objects.add(m);
      for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
    }
  });
  for(const o of objects)o.dispose();
  const images=new Set();
  for(const t of textures){images.add(t.source.data);t.dispose();}
  for(const image of images)image?.close?.();
  scene.removeFromParent();
}

export function stationmaster(T,terrain,platform,station,Loader=GLTFLoader){
  const root=new T.Group();root.name='Bay 03 / stationmaster';root.visible=false;
  const cue=stopChoreography(station),actions=new Map(),origin=terrain.origin;
  const angle=-Math.atan2(station.tangent[1],station.tangent[0]);
  const point=new T.Vector3();
  let pending=null,model=null,mixer=null,skin=null,playing='',closed=false,heading=0,shown=false,retryAfter=0;
  function load(){
    if(pending||performance.now()<retryAfter)return;
    pending=new Loader().loadAsync(asset).then(gltf=>{
      if(closed){release(gltf.scene);return;}
      model=gltf.scene;model.scale.setScalar(126);root.add(model);
      mixer=new T.AnimationMixer(model);
      for(const clip of gltf.animations)actions.set(clip.name,mixer.clipAction(clip));
      model.traverse(o=>{
        if(!o.isSkinnedMesh)return;
        skin=o;
        o.castShadow=o.receiveShadow=true;
        o.boundingSphere=new T.Sphere(new T.Vector3(0,.97,.07),1.09);
      });
    }).catch(error=>{
      pending=null;retryAfter=performance.now()+10000;
      if(!closed)console.warn('Bay 03 stationmaster could not load',error);
    });
  }
  function update(dt,train,service,hero,car){
    if(closed)return;
    if(service?.stage===2&&service.restored)load();
    let occupied=false;
    if(hero&&train?.atBay){
      const h=platform.local(hero.x,hero.gy);
      occupied=Math.abs((hero.groundHeight??platform.level(0))-platform.level(0))<188&&h.s> -64&&h.s<92&&h.q>79&&h.q<234;
    }
    const pose=cue.update(train,service,occupied);
    root.visible=false;
    if(!model||!pose.visible){
      if(model&&pose.aboard&&car){
        root.position.set(car.position.x+47*Math.sin(car.rotation.y),car.position.y+4,
          car.position.z+47*Math.cos(car.rotation.y));
        root.rotation.y=car.rotation.y;
      }
      shown=false;return;
    }
    const p=platform.point(pose.s,pose.q),floor=platform.level(pose.s);
    root.position.set(p.x,floor,p.z);
    const ground=hero?.groundHeight;
    if(hero&&Math.abs((ground??floor)-floor)<188){
      const clearance=Math.hypot(origin.x+p.x-hero.x,origin.y/.58+p.z-hero.gy/.58);
      if(clearance<65){shown=false;return;}
    }
    let target=angle+pose.facing;
    if(!shown)heading=target;
    else heading+=Math.atan2(Math.sin(target-heading),Math.cos(target-heading))*(1-Math.exp(-9*Math.max(0,dt)));
    root.rotation.y=heading;root.visible=true;shown=true;
    if(playing!==pose.clip){
      const next=actions.get(pose.clip);
      next.reset().play();
      if(playing)actions.get(playing).crossFadeTo(next,.16,false);
      playing=pose.clip;
    }
    if(playing==='board')actions.get(playing).timeScale=pose.returning?-1:1;
    mixer.update(Math.max(0,dt));
    // A blended turn can put the planted heel under the platform even when
    // both source clips are grounded. Only the sole's support vertices matter.
    root.updateMatrixWorld(true);
    let bottom=Infinity;
    for(const i of skin.userData.soleVertices)bottom=Math.min(bottom,skin.getVertexPosition(i,point).y);
    model.position.y=-bottom*model.scale.y;
  }
  function dispose(){
    if(closed)return;
    closed=true;root.visible=false;
    if(mixer){mixer.stopAllAction();mixer.uncacheRoot(model);actions.clear();}
    if(model)release(model);
    root.removeFromParent();
  }
  return {root,update,dispose,get ready(){return pending;}};
}
