// A single draw for the mist below the galleries. Every card uses the fixed gameplay
// camera normal and is depth-sorted before blending, including when clouds drift past one another.
export function gorgeMist(T,decks,texture,royal){
  const depth=.58,up=Math.sqrt(1-depth*depth),banks=[];
  const palette=(royal?[0xc7d7fc,0xbab7de,0xd8c8e5]:[0xbaa89b,0xac8876,0xc2b7aa]).map(c=>new T.Color(c));
  for(const [index,deck] of decks.entries())for(let k=0;k<5;k++){
    const a=k*2.4+index,span=450+k*97;
    banks.push({x:deck.x+Math.cos(a)*(deck.rx*.85+160),y:deck.h-320-k*85,
      z:deck.z+Math.sin(a)*(deck.rz*.88+162),phase:index*.87+k*.55,
      span,color:palette[k%3],position:new T.Vector3(),order:0});
  }
  const geometry=new T.PlaneGeometry(),material=new T.MeshBasicMaterial({
    map:texture,transparent:true,opacity:royal?.43:.31,depthWrite:false,fog:true
  });
  const mesh=new T.InstancedMesh(geometry,material,banks.length),pose=new T.Object3D();
  mesh.name='Wind across the gorge';mesh.userData.ignoreActorDepth=true;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // Bridges and windows above the mist are blended afterwards; solid terrain still depth-tests it.
  mesh.renderOrder=-1;pose.rotation.x=-Math.asin(depth);
  function update(age){
    for(const b of banks){
      const p=b.position;
      p.set(b.x+80*Math.sin(age*.095+b.phase),b.y+27*Math.cos(age*.10+b.phase),b.z+35*Math.cos(age*.09+b.phase));
      b.order=depth*p.y+up*p.z;
    }
    banks.sort((a,b)=>a.order-b.order);
    for(let i=0;i<banks.length;i++){
      const b=banks[i];pose.position.copy(b.position);pose.scale.set(b.span*2.9,b.span,1);pose.updateMatrix();
      mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,b.color);
    }
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }
  update(0);mesh.instanceColor?.setUsage(T.DynamicDrawUsage);mesh.computeBoundingSphere();mesh.boundingSphere.radius+=194;
  return {mesh,update,dispose(){mesh.dispose();geometry.dispose();material.dispose();}};
}
