// The original portal marks the entrance. The stairs and accessible reading platform
// beyond it use the same survey as collision, the public ledger and the map.
const modelUrl=new URL('../../assets/campaign/world/elite/chancery.glb',import.meta.url).href;
const D=.58;

function processionalInlay(T,map,terrain){
  const {O,T:court}=map.regional.sites,c=terrain.galleries.chancery;
  const mouth=c.world(0,c.spec.stair.start),p=[],rgb=[];
  const plum=new T.Color(0x633b70),hem=new T.Color(0xb99a67),inner=new T.Color(0x80588b);
  const shape=[[-72,-66,hem],[-66,-60,inner],[-60,60,plum],[60,66,inner],[66,72,hem]];
  function triangle(a,b,c,tint){p.push(...a,...b,...c);for(let i=0;i<3;i++)rgb.push(tint.r,tint.g,tint.b);}
  function course(a,b){
    const dx=b.x-a.x,dz=(b.y-a.y)/D,length=Math.hypot(dx,dz),nx=-dz/length,nz=dx/length;
    function at(t,n,raise=2.7){
      const x=a.x+t*dx+nx*n,z=a.y/D+t*dz+nz*n;
      return [x,terrain.height(x,D*z)+raise,z];
    }
    const count=Math.ceil(length/42);
    for(let i=0;i<count;i++){
      const u=i/count,v=(i+1)/count,mid=at((u+v)/2,0);
      if(!terrain.walkable(mid[0],mid[2]*D,73))continue;
      for(const [l,r,tint] of shape){
        const A=at(u,l),B=at(v,l),C=at(v,r),E=at(u,r);
        if(Math.max(A[1],B[1],C[1],E[1])-Math.min(A[1],B[1],C[1],E[1])>46)continue;
        triangle(A,C,B,tint);triangle(A,E,C,tint);
      }
      if(i%7===3){
        const center=(u+v)/2,dy=12/length,A=at(center-dy,0,3.3),B=at(center,12,3.3),C=at(center+dy,0,3.3),E=at(center,-12,3.3);
        triangle(A,B,C,hem);triangle(A,C,E,hem);
      }
    }
  }
  // Interrupt the inlay on the landing seal. From there its paler border
  // reappears in the portal throat and meets the woven stair runner.
  const to=(a,b,s)=>({x:a.x+(b.x-a.x)*s,y:a.y+(b.y-a.y)*s});
  course(to(O,court,.11),to(O,court,.78));
  course({x:c.x,y:c.y+108},mouth);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:.12,side:T.DoubleSide});
  const mesh=new T.Mesh(geometry,material);mesh.name='Procession to the public record';mesh.receiveShadow=true;
  return mesh;
}

export function witnessChancery(T,map,terrain,Loader){
  const plan=terrain.galleries.chancery,root=new T.Group(),seals=[],owned=new Set(),textures=new Set();
  root.name='Chancery of public record';
  if(!plan)return {root,update(){},dispose(){}};
  const inlay=processionalInlay(T,map,terrain);root.add(inlay);owned.add(inlay.geometry);owned.add(inlay.material);
  let disposed=false;
  function unload(){
    const images=new Set();
    for(const t of textures){images.add(t.image);t.dispose();}
    for(const x of owned)x.dispose();
    for(const img of images)img?.close?.();
    textures.clear();owned.clear();seals.length=0;root.clear();
  }
  const ready=new Loader().loadAsync(modelUrl).then(({scene})=>{
    scene.traverse(o=>{
      if(!o.isMesh)return;
      owned.add(o.geometry);
      for(const m of [].concat(o.material)){
        owned.add(m);for(const t of Object.values(m))if(t?.isTexture)textures.add(t);
      }
      const seal=/^SealPetals([1-3])$/.exec(o.name);
      o.castShadow=!seal;o.receiveShadow=true;
      if(seal){
        const m=o.material.clone();owned.add(m);o.material=m;
        seals[Number(seal[1])-1]=m;
      }
    });
    if(disposed){unload();return;}
    scene.scale.setScalar(plan.spec.scale);scene.position.set(plan.x,plan.h,plan.y/D);root.add(scene);
    update(0);
  });
  function update(dt){
    const state=PF.relayCircuit.forMap(map)?.state;
    for(const [i,seal] of seals.entries()){
      const target=state?.claimed?2.1:(state?.progress??0)>i?1.46:.21;
      seal.emissiveIntensity=dt?T.MathUtils.damp(seal.emissiveIntensity,target,4,dt):target;
    }
  }
  return {root,ready,update,dispose(){disposed=true;unload();}};
}
