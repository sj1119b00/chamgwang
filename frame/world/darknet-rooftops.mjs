const D=.58;
const asset=new URL('../../assets/campaign/world/darknet/relay-headhouses.glb',import.meta.url);
const prototypes={intake:'CentrifugalHeadhouse',relay:'RelayPressureGallery'};

// All positions are local to the district root. height is the finished top of
// the roof coping; width and depth are its usable, unrotated XZ dimensions.
export function createDarknetRooftops(T,Loader,sites){
  const root=new T.Group(),owned=new Set(),images=new Set();
  root.name='Darknet rooftop relay plant';
  let disposed=false;
  function release(){
    for(const item of owned)item.dispose();owned.clear();
    for(const image of images)image.close?.();images.clear();root.clear();
  }
  const ready=new Loader().loadAsync(asset.href).then(({scene})=>{
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{
      if(!o.isMesh)return;
      owned.add(o.geometry);
      for(const material of [].concat(o.material)){
        owned.add(material);
        for(const v of Object.values(material))if(v?.isTexture){
          owned.add(v);v.anisotropy=4;if(v.image)images.add(v.image);
        }
      }
    });
    if(disposed){release();return;}
    for(const [variant,name] of Object.entries(prototypes)){
      const placements=sites.filter(s=>s.variant===variant);
      if(!placements.length)continue;
      const source=scene.getObjectByName(name),g=source.geometry;
      g.computeBoundingBox();const size=g.boundingBox.getSize(new T.Vector3());
      const batch=new T.InstancedMesh(g,source.material,placements.length),pose=new T.Object3D();
      batch.name=name;batch.castShadow=batch.receiveShadow=true;
      for(let i=0;i<placements.length;i++){
        const site=placements[i],yaw=site.yaw||0,c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
        const width=size.x*c+size.z*s,depth=size.x*s+size.z*c;
        const scale=Math.min(site.scale??64,site.width*.92/width,site.depth*.92/depth);
        pose.position.set(site.x,site.height,site.gy/D);pose.rotation.y=yaw;pose.scale.setScalar(scale);
        pose.updateMatrix();batch.setMatrixAt(i,pose.matrix);
      }
      batch.computeBoundingBox();batch.computeBoundingSphere();root.add(batch);owned.add(batch);
    }
  });
  return {root,ready,dispose(){disposed=true;release();}};
}
