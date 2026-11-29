// Keep each furnace, repair apron and crusher independently frustum cullable.
// The nested jigs only position fixed parts. The material and its world-space
// oxidation shader stay shared after those transforms have been baked.
export function gatherYardFixtures(T,root,own){
  const transform=new T.Matrix4(),instance=new T.Matrix4(),at=new T.Vector3(),normal=new T.Matrix3();
  root.updateMatrixWorld(true);
  for(const bay of root.children.filter(child=>child.isGroup)){
    const bins=new Map(),inverse=bay.matrixWorld.clone().invert();
    bay.traverse(o=>{
      if(!o.isInstancedMesh)return;
      if(!bins.has(o.material))bins.set(o.material,[]);
      bins.get(o.material).push(o);
    });
    for(const [material,rows] of bins){
      if(rows.length<2)continue;
      const parts=[];
      for(const mesh of rows){
        transform.multiplyMatrices(inverse,mesh.matrixWorld);
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,instance);parts.push({g:mesh.geometry,m:instance.clone().premultiply(transform)});
        }
      }
      let batch;
      if(parts.every(p=>p.g===parts[0].g)){
        batch=own(new T.InstancedMesh(parts[0].g,material,parts.length));
        parts.forEach((p,i)=>batch.setMatrixAt(i,p.m));batch.computeBoundingSphere();
      }else{
        const vertices=parts.reduce((s,p)=>s+p.g.attributes.position.count,0);
        const indices=parts.reduce((s,p)=>s+(p.g.index?.count??p.g.attributes.position.count),0);
        const pos=new Float32Array(vertices*3),norm=new Float32Array(vertices*3),uv=new Float32Array(vertices*2);
        const index=vertices>65535?new Uint32Array(indices):new Uint16Array(indices);
        let base=0,offset=0;
        for(const {g,m} of parts){
          const {position,normal:sourceNormal,uv:tex}=g.attributes;
          normal.getNormalMatrix(m);
          for(let j=0;j<position.count;j++){
            const i=base+j;
            at.fromBufferAttribute(position,j).applyMatrix4(m).toArray(pos,i*3);
            at.fromBufferAttribute(sourceNormal,j).applyNormalMatrix(normal).toArray(norm,i*3);
            uv[i*2]=tex.getX(j);uv[i*2+1]=tex.getY(j);
          }
          const count=g.index?.count??position.count;
          for(let j=0;j<count;j++)index[offset++]=base+(g.index?g.index.getX(j):j);
          base+=position.count;
        }
        const g=own(new T.BufferGeometry());
        g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(norm,3));
        g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(index,1));g.computeBoundingSphere();
        batch=new T.Mesh(g,material);
      }
      batch.castShadow=rows[0].castShadow;batch.receiveShadow=rows[0].receiveShadow;
      for(const mesh of rows)mesh.removeFromParent();
      bay.add(batch);
    }
  }
}

// The field camera has fixed, orthographic right/up axes. Emitting the exact
// Sprite quad corners in depth order preserves rotation, fading and soft edges.
export function stackSmoke(T,stacks,texture,own){
  const depth=.58,up=Math.sqrt(1-depth*depth),puffs=[],bounds=new T.Box3();
  const tones=[new T.Color(0x978f85),new T.Color(0xb4a49b)];
  for(const v of stacks){
    const extent=v.r*1.63*Math.hypot(1.22,1)*.5;
    bounds.expandByPoint(new T.Vector3(v.x-10-extent,v.y-extent,v.z-8-extent));
    bounds.expandByPoint(new T.Vector3(v.x+115+extent,v.y+170+v.r*.40+extent,v.z+30+extent));
    for(let i=0;i<6;i++)puffs.push({v,i,tone:tones[i<3?0:1],at:new T.Vector3()});
  }
  const count=puffs.length,vertices=new T.BufferAttribute(new Float32Array(count*12),3).setUsage(T.DynamicDrawUsage);
  const colors=new T.BufferAttribute(new Float32Array(count*16),4).setUsage(T.DynamicDrawUsage),uv=[],indices=[];
  const corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
  for(let i=0;i<count;i++){
    uv.push(0,0,1,0,1,1,0,1);const j=i*4;indices.push(j,j+1,j+2,j,j+2,j+3);
  }
  const geo=own(new T.BufferGeometry());
  geo.setAttribute('position',vertices);geo.setAttribute('color',colors);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
  const material=own(new T.MeshBasicMaterial({map:texture,vertexColors:true,transparent:true,depthWrite:false,fog:true}));
  const mesh=new T.Mesh(geo,material);mesh.name='Cupola stack smoke';mesh.userData.ignoreActorDepth=true;
  bounds.getCenter(mesh.position);bounds.translate(mesh.position.clone().negate());
  geo.boundingBox=bounds;geo.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
  function update(age){
    for(const p of puffs){
      const {v,i}=p,u=(age*.24+i/6+v.seed)%1,drift=(15+u*90)*u,vary=Math.sin(v.seed+u*4.1+i*.42);
      p.at.set(v.x+drift+vary*9*u,v.y+u*(170+v.r*.40),v.z+u*22+vary*8).sub(mesh.position);
      p.order=depth*p.at.y+up*p.at.z;p.size=v.r*(.31+u*1.32);p.angle=v.seed+i*.92+u*.31;
      p.alpha=.30*Math.sin(Math.PI*u)*(.70+.30*(1-u));
    }
    puffs.sort((a,b)=>a.order-b.order);
    for(const [i,p] of puffs.entries()){
      const co=Math.cos(p.angle),si=Math.sin(p.angle);
      for(let j=0;j<4;j++){
        const x=corners[j][0]*p.size*1.22,y=corners[j][1]*p.size,h=x*si+y*co,k=i*4+j;
        vertices.setXYZ(k,p.at.x+x*co-y*si,p.at.y+h*up,p.at.z-h*depth);
        colors.setXYZW(k,p.tone.r,p.tone.g,p.tone.b,p.alpha);
      }
    }
    vertices.needsUpdate=colors.needsUpdate=true;
  }
  return {mesh,update};
}
