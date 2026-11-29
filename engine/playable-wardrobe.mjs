import {Group,Skeleton} from '../frame/vendor/three/three.module.min.js';

function release(group) {
  if (!group) return;
  group.removeFromParent();
  const geometry=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
  group.traverse(o=>{
    if(o.geometry) geometry.add(o.geometry);
    if(o.skeleton) skeletons.add(o.skeleton);
    if(o.material) for(const m of [].concat(o.material)) materials.add(m);
  });
  for(const m of materials) {
    for(const value of Object.values(m)) if(value?.isTexture) textures.add(value);
    m.dispose();
  }
  for(const g of geometry) g.dispose();
  for(const s of skeletons) s.dispose();
  for(const t of textures){t.dispose();t.source?.data?.close?.();}
}

export function attachWardrobe(model,id,base,quality,loader,read,changed) {
  const originals=[],wardrobeBodies=[],bodyKeys=new Map(),coveredLegs=new Set();
  model.root.traverse(o=>{
    // glTF keeps node extras on the parent group for a multi-material mesh.
    if(o.userData.wardrobeBody===true){wardrobeBodies.push(o);o.visible=false;}
    if(o.userData.slot==='outfit'||o.userData.slot==='headwear'||o.userData.kit!=null) originals.push(o);
    if(!o.isSkinnedMesh) return;
    for (const mat of [].concat(o.material)) {
      if (mat?.userData?.coveredSkin==='long-trousers') coveredLegs.add(mat);
    }
    if(o.name==='Body'||o.parent?.name==='Body') for(const [name,index] of Object.entries(o.morphTargetDictionary||{}))
      bodyKeys.set(name,{o,index});
  });
  function showLegs(exposed) {
    for(const mat of coveredLegs) {
      mat.visible=exposed;
      if(exposed && mat.transparent) {
        mat.opacity=1;mat.transparent=false;mat.depthWrite=true;mat.needsUpdate=true;
      }
    }
  }
  showLegs(model.root.userData.uncoveredLegs===true);
  let displayed=id,wanted=id,alternative=null,controller=null,revision=0,disposed=false;
  let weights=[],issue=null,nextRetry=0;
  function apply(group,key,links) {
    for(const o of originals) o.visible=key===id;
    for(const o of wardrobeBodies) o.visible=key!==id;
    showLegs((group||model.root).userData.uncoveredLegs===true);
    if(alternative) release(alternative);
    alternative=group;displayed=key;weights=links;
    if(group) model.root.add(group);
    changed();
  }
  async function swap(key,ticket,signal) {
    const url=new URL('wardrobe/'+quality+'/'+id+'/'+key+'.glb',base);
    const response=await fetch(url,{signal});
    if(!response.ok) throw Error(response.status+' '+url.pathname);
    const data=await response.arrayBuffer();
    if(disposed||ticket!==revision) return;
    const donor=await loader.parseAsync(data,new URL('.',url).href);
    if(disposed||ticket!==revision){release(donor.scene);return;}
    donor.scene.updateMatrixWorld(true);
    const pieces=[],skeletons=new Map(),links=[];
    donor.scene.traverse(o=>{if(o.isSkinnedMesh) pieces.push(o);});
    if(!pieces.length){release(donor.scene);throw Error('Empty outfit '+key);}
    for(const o of pieces) {
      if(skeletons.has(o.skeleton)) continue;
      const bones=o.skeleton.bones.map(b=>model.joints[b.name.replace(/[._]/g,'')]);
      if(bones.some(b=>!b)){release(donor.scene);throw Error('Incompatible outfit skeleton '+key);}
      skeletons.set(o.skeleton,new Skeleton(bones,o.skeleton.boneInverses.map(m=>m.clone())));
    }
    const group=new Group();group.name='Outfit · '+key;
    group.userData.uncoveredLegs=donor.scene.userData.uncoveredLegs===true;
    for(const o of pieces) {
      o.matrixWorld.decompose(o.position,o.quaternion,o.scale);
      const skeleton=skeletons.get(o.skeleton);
      o.bind(skeleton,o.bindMatrix.clone());o.frustumCulled=false;
      o.name='Outfit_'+key+'_'+o.name;
      for(const [name,index] of Object.entries(o.morphTargetDictionary||{})) {
        const source=bodyKeys.get(name);
        if(source) links.push({source,o,index});
      }
      group.add(o);
    }
    for(const skeleton of skeletons.keys()) skeleton.dispose();
    issue=null;apply(group,key,links);
  }
  return {
    update() {
      const key=read(id);
      if(key!==wanted||(issue&&performance.now()>=nextRetry)) {
        wanted=key;issue=null;revision++;controller?.abort();
        if(key===id) apply(null,id,[]);
        else if(key!==displayed) {
          const ticket=revision;controller=new AbortController();
          swap(key,ticket,controller.signal).catch(error=>{
            if(disposed||ticket!==revision) return;
            issue=String(error.message||error);nextRetry=performance.now()+15000;changed();
          });
        }
      }
      for(const {source,o,index} of weights) o.morphTargetInfluences[index]=source.o.morphTargetInfluences[source.index];
    },
    status(){return {requested:wanted,displayed,error:issue,parts:alternative?.children.length||0,
      correctiveLinks:weights.length,coveredLegMaterials:coveredLegs.size,legSkinVisible:[...coveredLegs].some(m=>m.visible)};},
    dispose(){disposed=true;revision++;controller?.abort();release(alternative);alternative=null;}
  };
}
