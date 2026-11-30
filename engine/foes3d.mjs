// Field enemies as live 3D models, drawn by the world's renderer (frame/world/view.mjs: actors.drawFoes / copyFoe).
// engine/field-enemies.js asks draw() for each enemy; the first ask of a frame poses and renders every enemy on
// screen in one pass, and each ask then copies that enemy's part of the picture at its turn in the 2D draw order.
// An enemy whose model is not in yet, or beyond the budget, falls back to its baked sprite (draw() returns false).
import * as T from '../frame/vendor/three/three.module.min.js';
import {GLTFLoader} from '../frame/vendor/three/GLTFLoader.js';
import {mergeGeometries} from '../frame/vendor/three/BufferGeometryUtils.js';

const loader=new GLTFLoader(),root='assets/campaign/foes/';
// The baked sprites were photographed from this side of the model; the same turn keeps their familiar three-quarter view.
const TURN=Math.atan2(.79,.58);
const models=new Map(),bodies=new WeakMap(),shown=new Set(),at=new T.Vector3();
let stamp=-1,pose=null;

// A skinned model shares its skeleton when cloned. Give the copy bones of its own.
function cloneRig(source){
  const copy=source.clone(true),twin=new Map(),rigs=new Map();
  (function pair(a,b){twin.set(a,b);for(let i=0;i<a.children.length;i++)pair(a.children[i],b.children[i]);})(source,copy);
  for(const [a,b] of twin){
    if(!a.isSkinnedMesh)continue;
    // surfaces of one body share one skeleton, so its bones are worked out and sent to the GPU once a frame, not once per surface
    let rig=rigs.get(a.skeleton);
    if(!rig){rig=a.skeleton.clone();rig.bones=a.skeleton.bones.map(bone=>twin.get(bone));rigs.set(a.skeleton,rig);}
    b.skeleton=rig;b.bindMatrix.copy(a.bindMatrix);b.bind(rig,b.bindMatrix);b.frustumCulled=false;
  }
  return copy;
}
// A body arrives as eleven surfaces (skin, cloth, boots, face, hair ...) that all read the same texture sheet and
// differ only in a roughness number. Each surface is a draw: join the ones that can share a material.
// The inside of the mouth is never seen from the field camera and is a fifth of the triangles: leave it out.
function simplify(scene){
  const groups=new Map();
  scene.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    const m=o.material;
    if(/^mouth/i.test(m.name)){o.userData.drop=true;return;}
    const kind=[o.parent.uuid,o.skeleton.uuid,m.map?.uuid,m.normalMap?.uuid,m.transparent?'blend':'solid',m.metalness>.5?'metal':'plain',
      m.emissive.getHex()?'lit':'unlit',m.side,Object.keys(o.geometry.attributes).sort().join()].join('|');
    if(!groups.has(kind))groups.set(kind,[]);
    groups.get(kind).push(o);
  });
  scene.traverse(o=>{if(o.userData.drop)queueMicrotask(()=>o.removeFromParent());});
  for(const o of [...scene.children])(function prune(node){for(const c of [...node.children]){if(c.userData.drop)node.remove(c);else prune(c);}})(scene);
  for(const group of groups.values()){
    if(group.length<2)continue;
    let joined=null;
    try{joined=mergeGeometries(group.map(o=>o.geometry),false);}catch{}
    if(!joined)continue;
    const keep=group[0],weight=group.reduce((sum,o)=>sum+o.geometry.index.count,0);
    keep.geometry=joined;keep.material=keep.material.clone();
    keep.material.roughness=group.reduce((sum,o)=>sum+o.material.roughness*o.geometry.index.count,0)/weight;
    for(const o of group.slice(1))o.removeFromParent();
  }
}
function load(key){
  let entry=models.get(key);
  if(entry)return entry.ready?entry:null;
  entry={ready:false,failed:false,scene:null,clips:new Map(),spare:[]};
  models.set(key,entry);
  loader.loadAsync(root+'lod/'+key+'.glb').catch(()=>loader.loadAsync(root+key+'.glb')).then(gltf=>{
    // Faces are a few pixels tall in the field: drop the expression shapes and their animation tracks.
    // The film-grade surface model (sheen of cloth fibres, tinted highlights) is not visible at that size either
    // and costs every draw: keep colour, relief, roughness and metal.
    const plain=new Map(),shapes=[];
    gltf.scene.traverse(o=>{
      if(!o.isMesh)return;
      o.geometry.morphAttributes={};o.morphTargetInfluences=undefined;o.morphTargetDictionary=undefined;
      const m=o.material;
      if(!plain.has(m))plain.set(m,new T.MeshStandardMaterial({name:m.name,color:m.color,map:m.map,normalMap:m.normalMap,normalScale:m.normalScale,
        roughness:m.roughness,roughnessMap:m.roughnessMap,metalness:m.metalness,metalnessMap:m.metalnessMap,emissive:m.emissive,emissiveMap:m.emissiveMap,
        emissiveIntensity:m.emissiveIntensity,transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest,side:m.side}));
      o.material=plain.get(m);
      if(o.isSkinnedMesh){
        const g=new T.BufferGeometry();
        for(const k of ['position','skinIndex','skinWeight'])g.setAttribute(k,o.geometry.attributes[k]);
        g.setIndex(o.geometry.index);shapes.push(g);
      }
    });
    simplify(gltf.scene);
    const worn=new Set();
    gltf.scene.traverse(o=>{if(o.isMesh)worn.add(o.material);});
    entry.sets={base:[...worn],flash:null,fade:[]};
    // the whole body as one shape: its shadow costs one draw instead of one per surface
    try{entry.shade=shapes.length?mergeGeometries(shapes,false):null;}catch{entry.shade=null;}
    for(const clip of gltf.animations){
      clip.tracks=clip.tracks.filter(track=>!track.name.endsWith('.morphTargetInfluences')&&!/\.morphTargetInfluences\[/.test(track.name));
      entry.clips.set(clip.name,clip);
    }
    entry.scene=gltf.scene;entry.ready=true;
  }).catch(()=>{entry.failed=true;});
  return null;
}
function body(e,key,entry){
  let b=bodies.get(e);
  if(b&&b.key===key)return b;
  b=entry.spare.pop();
  if(!b){
    const rig=cloneRig(entry.scene),turn=new T.Group(),holder=new T.Group();
    turn.rotation.y=TURN;turn.add(rig);holder.add(turn);
    const skins=[];let caster=null;
    rig.traverse(o=>{if(o.isMesh)skins.push([o,entry.sets.base.indexOf(o.material)]);});
    const first=skins.find(([o])=>o.isSkinnedMesh)?.[0];
    if(first&&entry.shade){
      caster=new T.SkinnedMesh(entry.shade,unseen);
      caster.bind(first.skeleton,first.bindMatrix);caster.frustumCulled=false;caster.castShadow=true;
      first.parent.add(caster);
    }
    // his shadow lands on a small sheet lying on the ground at his own feet, so it is right on slopes and upper floors
    const pad=caster?new T.Mesh(padShape,padLook):null;
    if(pad)pad.receiveShadow=true;
    b={key,holder,rig,skins,caster,pad,look:entry.sets.base,mixer:new T.AnimationMixer(rig),actions:new Map(),playing:null};
  }
  bodies.set(e,b);
  return b;
}
const padShape=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
// it writes depth so that two sheets lying over each other do not darken the same shadow twice
const padLook=new T.ShadowMaterial({opacity:.5,depthWrite:true,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
// drawn into the sun's shadow map only
const unseen=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});
// Looks shared by every body of a model, so equal neighbours still draw without re-sending their surface:
// 'flash' is the white of a blow landing, fade[0..3] the steps of a body dissolving.
const FADE=[.78,.52,.3,.12];
function lookOf(entry,flash,fade){
  const sets=entry.sets;
  if(fade>=0)return sets.fade[fade]||(sets.fade[fade]=sets.base.map(m=>{const c=m.clone();c.transparent=true;c.opacity=FADE[fade]*m.opacity;return c;}));
  if(flash)return sets.flash||(sets.flash=sets.base.map(m=>{const c=m.clone();c.emissive=new T.Color(1,1,1);c.emissiveMap=null;c.emissiveIntensity=.8;return c;}));
  return sets.base;
}
function wear(b,look){
  if(b.look===look)return;
  b.look=look;
  for(const [mesh,i] of b.skins)if(i>=0)mesh.material=look[i];
}
function play(b,entry,name,progress){
  let action=b.actions.get(name);
  if(!action){
    const clip=entry.clips.get(name)||entry.clips.get('idle');
    if(!clip)return;
    action=b.mixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;
    b.actions.set(name,action);
  }
  if(b.playing!==action){b.playing?.stop();action.play();b.playing=action;}
  action.time=action.getClip().duration*progress;b.mixer.update(0);
}
// Pose and place one enemy. death is the game's dying record (surv.js V.dying) or null.
function stage(host,e,death,key,entry){
  const b=body(e,key,entry),state=pose(e,death,RT),game=RPG.dun;
  play(b,entry,state.name,state.progress);
  let x=e.x,y=e.y,lift=e.z||0,fade=-1,lean=0;
  if(death){
    const t=death.t,k=Math.min(1,t/death.life);
    // he dissolves over the second half of his fall
    if(k>.5)fade=Math.min(FADE.length-1,Math.floor((k-.5)/.5*FADE.length));
    if(death.vx!=null){x+=death.vx*t;y+=death.vy*t;lift+=Math.max(0,death.vz*t-1400*t*t);lean=death.spin*t*.48;}
  }else{
    const hit=Math.max(0,1-(RT-(e.hitT??-9))/.16);
    lean=(e.hdx||0)*.12*hit*hit;
    if(e.z>15)lean-=(e.f||1)*Math.min(.65,e.z/550);
  }
  const offset=game?.groundOffset(x,y,e)||0,size=(e.h||e.d.h*e.d.sc)*(e.sv||1)/2.02,facing=e.f||1;
  host.spot(x,y,offset,lift,b.holder.position);
  b.holder.scale.set(size*facing,size/host.UP,size);
  wear(b,lookOf(entry,!death&&e.flash>.45,fade));
  if(b.pad){
    const reach=size*4.6;
    b.caster.visible=fade<2;
    b.pad.position.copy(b.holder.position);b.pad.position.y+=5-lift/host.UP;b.pad.scale.set(reach,1,reach);
    if(b.pad.parent!==host.foes)host.foes.add(b.pad);
    b.pad.visible=true;
  }
  // tells surv.js not to draw its own dark ellipse under him
  e.shade3d=b.pad?RT:-1;
  b.holder.rotation.z=-lean;
  if(b.holder.parent!==host.foes)host.foes.add(b.holder);
  b.holder.visible=true;b.x=x;b.y=y;b.lift=lift;b.offset=offset;b.frame=stamp;
  shown.add(b);
}
function build(host,sector,identity){
  const V=RPG.sv.V,{hw,hh}=RPG.sv.view(),budget=globalThis.ENG?.q?.view?.foes??0;
  for(const b of shown)if(b.frame!==stamp){b.holder.visible=false;if(b.pad)b.pad.visible=false;}
  let count=0;
  const consider=(e,death)=>{
    if(count>=budget||e.d.node)return;
    const form=identity(sector,e.type,e.finalStage);
    if(!form)return;
    const reach=(e.h||200)*1.4;
    if(Math.abs(e.x-cam.x)>hw+reach||Math.abs(e.y-cam.y)>hh+reach*1.6)return;
    const entry=load(form.key);
    if(!entry)return;
    stage(host,e,death,form.key,entry);count++;
  };
  for(const q of V.dying)consider(q.e,q);
  for(const e of V.en)if(!e.dead)consider(e,null);
  // give the bodies of enemies that left back to their model's pool
  for(const b of shown)if(b.frame!==stamp){
    shown.delete(b);b.holder.removeFromParent();b.pad?.removeFromParent();b.playing?.stop();b.playing=null;models.get(b.key)?.spare.push(b);
  }
  return count>0&&host.drawFoes();
}
// True when this enemy has been drawn as a 3D body (the caller then skips its sprite).
export function draw(host,sector,g,e,death,poseOf,identity){
  if(g!==ctx)return false;
  pose=poseOf;
  const frame=host.frame();
  if(frame!==stamp){
    stamp=frame;
    if(!build(host,sector,identity))stamp=-frame-2;
  }
  if(stamp!==frame)return false;
  const b=bodies.get(e);
  if(!b||b.frame!==stamp)return false;
  const side=(e.h||e.d.h*e.d.sc)*(e.sv||1)*1.45;
  // the caller has already moved the canvas by the ground offset for (e.x,e.y)
  // (a dying enemy is drawn without that move, except in the two-level hall)
  const moved=death&&!RPG.dun?.M?.terrain?.dispatchHall?0:RPG.dun?.groundOffset(e.x,e.y,e)||0;
  return host.copyFoe(g,b.x,b.y+b.offset-moved,side*.62,side*1.05+b.lift,side*.2,moved);
}
// A district asks for its enemies on entry. While true the loading curtain stays up: the models are still coming in,
// or their shaders are not linked for the map on screen yet (a first enemy would freeze the fight otherwise).
let wanted=[];
export function preload(keys){wanted=keys;for(const key of keys)load(key);}
// The shadow pass has shaders of its own, which only a real draw links: draw one body, too small to see, behind the curtain.
function prime(host,key,entry){
  const ghost={},b=body(ghost,key,entry);
  host.spot(cam.x,cam.y,0,0,b.holder.position);b.holder.scale.setScalar(.001);
  host.foes.add(b.holder);
  if(b.pad){b.pad.position.copy(b.holder.position);b.pad.scale.setScalar(.001);host.foes.add(b.pad);}
  // once in each look: the dissolving one is see-through, which is a different shader
  for(const look of [entry.sets.base,lookOf(entry,true,-1),lookOf(entry,false,0)]){wear(b,look);host.drawFoes();}
  wear(b,entry.sets.base);
  b.holder.removeFromParent();b.pad?.removeFromParent();
  bodies.delete(ghost);entry.spare.push(b);
}
export function pending(host){
  let waiting=false;
  for(const key of wanted){
    const entry=models.get(key);
    if(!entry||entry.failed)continue;
    if(!entry.ready){waiting=true;continue;}
    if(!host||entry.linkedFor===host)continue;
    waiting=true;
    if(!entry.linking){
      entry.linking=true;
      host.warm(entry.scene).catch(()=>{}).finally(()=>{
        try{prime(host,key,entry);}catch(cause){console.warn('3D enemies:',cause?.message||cause);}
        entry.linkedFor=host;entry.linking=false;
      });
    }
  }
  return waiting;
}
export function release(){
  for(const b of shown){b.holder.removeFromParent();b.pad?.removeFromParent();b.playing?.stop();}
  shown.clear();stamp=-1;
}
export function status(){
  return {models:[...models].map(([k,v])=>k+(v.ready?'':v.failed?'!':'…')),shown:shown.size,shadows:[...shown].filter(b=>b.pad).length};
}
