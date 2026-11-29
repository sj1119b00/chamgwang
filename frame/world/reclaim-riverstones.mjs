const D=.58;
const asset=new URL('../../assets/campaign/world/daintree/riverstones.glb',import.meta.url).href;

// Fit each submerged bar to bed contours. The cobbles thin out into the current.
function gravelBars(terrain){
  const f=terrain.floodplain,o=terrain.origin,bars=[[],[]];
  for(const [index,station,side] of f.spec.gravelBars||[]){
    const a=f.channel[index],b=f.channel[index+1],dx=b.x-a.x,dz=(b.y-a.y)/D,length=Math.hypot(dx,dz);
    const ux=dx/length,uz=dz/length;
    for(const [j,[offset,depth,width]] of [[-29,28,53],[0,47,45],[21,18,32],[39,32,29],[61,23,19]].entries()){
      const t=station+offset/length,cx=a.x+dx*t,cy=a.y+dz*t*D;
      const at=s=>terrain.baseHeight(cx-uz*s*side,cy+ux*s*side*D);
      let inner=0,outer=(a.width+(b.width-a.width)*t)*1.4;
      const contour=f.waterHeight-depth;
      if(at(inner)>contour||at(outer)<contour)continue;
      for(let i=0;i<9;i++){
        const mid=(inner+outer)*.5;
        if(at(mid)<contour)inner=mid;else outer=mid;
      }
      const s=(inner+outer)*.5,bed=at(s);
      bars[(index+j)%2].push({x:cx-uz*s*side-o.x,z:(cy-o.y)/D+ux*s*side,
        top:Math.min(f.waterHeight-5,bed+width*.37),base:Math.min(bed,at(s-width*.32))-7,
        width,angle:Math.atan2(ux,uz)+side*(.61+j*.42)});
    }
  }
  return bars;
}

// Use the scanned silhouettes with the local wet masonry finish. The stones occupy the
// unwalkable bank below the coping, including where a future living span passes overhead.
export function riverstones(T,parent,terrain,Loader,material){
  const f=terrain.floodplain,o=terrain.origin,sites=[[],[]],meshes=[],geos=new Set(),original=new Set();
  let stopped=false;
  for(let i=1;i<f.channel.length;i++){
    const a=f.channel[i-1],b=f.channel[i],dx=b.x-a.x,dz=(b.y-a.y)/D,length=Math.hypot(dx,dz);
    for(const [j,t] of [.20,.68].entries())for(const side of [-1,1]){
      const w=(a.width+(b.width-a.width)*t)*side*.79;
      const x=a.x+dx*t-dz/length*w,y=a.y+(dz*t+dx/length*w)*D;
      const bed=terrain.baseHeight(x,y),width=96+(i*37+j*23+side*13)%68;
      let top=f.waterHeight+24+(i*31+j*17+side*7)%38;
      for(const r of f.roots){const along=r.projection(x,y,-width*.51);if(along!=null)top=Math.min(top,r.sample(along).h-38);}
      for(const p of f.pads)if(Math.hypot((x-p.x)/(p.rx+width*.55),(y-p.y)/(D*(p.rz+width*.55)))<1)top=Math.min(top,p.h-32);
      if(terrain.walkable(x,y,34)||top-bed<24)continue;
      // The plunge basin was excavated below the old exposed bank. Its loose
      // stones sit on that bed; stretching them to the old crest creates spires.
      const settled=f.outfall?.profile(x,y)<1;
      sites[(i+j+(side>0?1:0))%2].push({x:x-o.x,z:(y-o.y)/D,base:bed-(settled?width*.10:23),top,width,settled,angle:Math.atan2(dx,dz)+side*(.35+.17*j)});
    }
  }
  const gravel=gravelBars(terrain);
  const ready=new Loader().loadAsync(asset).then(({scene})=>{
    scene.traverse(n=>{if(n.isMesh){geos.add(n.geometry);original.add(n.material);}});
    if(stopped){for(const g of geos)g.dispose();for(const m of original)m.dispose();return;}
    function rocks(placements,geometry,small,name,casts){
      if(!placements.length)return;
      geometry.computeBoundingBox();const box=geometry.boundingBox,span=box.getSize(new T.Vector3()),mid=box.getCenter(new T.Vector3());
      const mesh=new T.InstancedMesh(geometry,material,placements.length),transform=new T.Object3D();
      for(const [k,p] of placements.entries()){
        transform.rotation.set(0,p.angle,0);
        const scale=p.width/span.x;
        if(p.settled)transform.scale.setScalar(scale);
        else transform.scale.set(scale,(p.top-p.base)/span.y,p.width*.81/span.z);
        const center=new T.Vector3(mid.x,box.min.y,mid.z).multiply(transform.scale).applyQuaternion(transform.quaternion);
        transform.position.set(p.x-center.x,p.base-center.y,p.z-center.z);transform.updateMatrix();mesh.setMatrixAt(k,transform.matrix);
      }
      mesh.name=name;mesh.computeBoundingSphere();mesh.castShadow=casts;mesh.receiveShadow=true;parent.add(mesh);
      meshes.push({mesh,geometry,small});
    }
    for(const [i,id] of ['02','05'].entries()){
      const geometry=scene.getObjectByName('Talus_'+id).geometry,small=scene.getObjectByName('Scree_'+id).geometry;
      rocks(sites[i],geometry,small,'Scoured riverbank '+id,true);
      rocks(gravel[i],small,small,'Submerged gravel bar '+id,false);
    }
  });
  return {ready,update(pixels){for(const r of meshes)r.mesh.geometry=pixels*135<29?r.small:r.geometry;},
    dispose(){stopped=true;for(const r of meshes)r.mesh.dispose();for(const g of geos)g.dispose();for(const m of original)m.dispose();}};
}
