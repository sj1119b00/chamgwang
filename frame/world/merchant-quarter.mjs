const UNITS=64,DEPTH=.58,VIEW_RISE=DEPTH/Math.sqrt(1-DEPTH*DEPTH);

function releasePack(model){
  const geometries=new Set(),materials=new Set(),textures=new Set(),images=new Set();
  model.traverse(o=>{
    if(o.geometry)geometries.add(o.geometry);
    if(o.material)for(const material of [].concat(o.material))materials.add(material);
  });
  for(const material of materials){
    for(const value of Object.values(material))if(value?.isTexture){textures.add(value);images.add(value.image);}
    material.dispose();
  }
  for(const part of [...geometries,...textures])part.dispose();
  for(const image of images)image?.close?.();
}

export function merchantQuarter(T,map,terrain,Loader){
  const root=new T.Group(),q=terrain.merchantQuarter,batches=[];
  root.name='Ropewalk and bonded exchange';
  let model,cover,roofSkyline=-Infinity,disposed=false;
  function update(){
    if(!cover)return;
    const state=globalThis.PF?.quayPassage?.forMap(map);
    cover.visible=!state?.inside;
    if(!cover.visible||typeof pl==='undefined'||(globalThis.PF?.field&&PF.field.M!==map))return;
    const {e,n}=q.local(pl.x,pl.gy);
    if(Math.abs(e)>=q.spec.passage.clearWidth/2||n<=0)return;
    if(n<q.passage.depth){
      if(!state)cover.visible=false;
      return;
    }
    // Beyond the north sill the camera still sees the walker through this same
    // roof. Restore it when the torso projects above the actual baked roofline.
    const torso=terrain.height(pl.x,pl.gy)-q.passage.height+55;
    cover.visible=torso+n*VIEW_RISE>roofSkyline;
  }
  function build(scene){
    const groups=new Map(),pose=new T.Object3D(),tint=new T.Color();
    function put(name,lot){
      const key=lot.block+'/'+name;
      if(!groups.has(key))groups.set(key,{name,block:lot.block,lots:[]});
      groups.get(key).lots.push(lot);
    }
    function locate(o,lot){
      // The Blender origin is the south sill, and inland is local -Z after glTF export.
      o.position.set(lot.x,lot.height,lot.y/DEPTH);
      o.scale.setScalar(UNITS);o.updateMatrix();
    }
    for(const lot of q.lots){
      put(lot.kind,lot);
      if(lot.kind!=='BondedWarehouse')continue;
      if(lot.id===q.passage.id){
        const src=scene.getObjectByName('BondedVaultCover');
        cover=new T.Mesh(src.geometry,src.material);cover.name='BondedVaultCover';
        cover.castShadow=cover.receiveShadow=true;locate(cover,lot);root.add(cover);
        const pos=src.geometry.getAttribute('position');
        for(let i=0;i<pos.count;i++){
          roofSkyline=Math.max(roofSkyline,UNITS*(pos.getY(i)-VIEW_RISE*pos.getZ(i)));
        }
      }else put('BondedVaultCover',lot);
    }
    // Each block has its own fixed culling bounds. A nearby shop cannot bring
    // all matching roofs across the port into the shadow or colour pass.
    for(const {name,block,lots} of groups.values()){
      const src=scene.getObjectByName(name);
      const row=new T.InstancedMesh(src.geometry,src.material,lots.length);
      row.name=block+'/'+name;row.castShadow=row.receiveShadow=true;
      lots.forEach((lot,i)=>{
        locate(pose,lot);row.setMatrixAt(i,pose.matrix);
        const key=Array.from(lot.id).reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0,0);
        const weather=lot.id===q.passage.id?1:(key%17)/16;
        tint.setRGB(.93+.07*weather,.92+.08*weather,.90+.10*weather);row.setColorAt(i,tint);
      });
      row.computeBoundingBox();row.computeBoundingSphere();
      batches.push(row);root.add(row);
    }
    update();
  }
  const url=new URL('../../assets/campaign/world/credit/merchant-quarter.glb',import.meta.url);
  const ready=new Loader().loadAsync(url.href).then(({scene})=>{
    if(disposed){releasePack(scene);return;}
    model=scene;build(scene);
  });
  return {root,ready,update,dispose(){
    if(disposed)return;
    disposed=true;for(const row of batches)row.dispose();
    if(model)releasePack(model);batches.length=0;cover=null;root.clear();
  }};
}
