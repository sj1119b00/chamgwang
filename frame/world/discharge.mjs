// Overrun markings, trip lamps and the intermittent oversize discharge beneath the washery belt.
export function createDischarge(T,map,terrain){
  const root=new T.Group(),resources=[],units=[];
  root.name='Washery reject bay';
  const own=x=>(resources.push(x),x);
  for(const h of PF.environmentHazards?.forMap(map)||[]){
    if(h.spec.effect!=='ore')continue;
    const bay=new T.Group(),z0=h.y/.58,base=terrain.height(h.x,h.y);
    bay.position.set(h.x,base,z0);root.add(bay);
    const level=(x,z)=>terrain.height(h.x+x,h.y+z*.58)-base;
    const radius=h.spec.radius;
    const rail=[],dark=own(new T.MeshStandardMaterial({color:0x4c4439,metalness:.45,roughness:.72}));
    const amber=own(new T.MeshStandardMaterial({color:0xffd23e,emissive:0xff720c,roughness:.45}));
    const paint=own(new T.MeshStandardMaterial({color:0xdbc589,roughness:.99,side:T.DoubleSide}));
    const pole=own(new T.CylinderGeometry(5,7,87,8)),lens=own(new T.CylinderGeometry(11,13,19,10));
    for(let i=0;i<28;i++){
      const a=i*Math.PI/14,b=a+.12;
      const c=[[a,radius],[a,radius+12],[b,radius+12],[b,radius]];
      for(const k of [0,2,1,0,3,2]){
        const [angle,r]=c[k],x=r*Math.cos(angle),z=r*Math.sin(angle);
        rail.push(x,level(x,z)+3,z);
      }
    }
    const stripe=own(new T.BufferGeometry());
    stripe.setAttribute('position',new T.Float32BufferAttribute(rail,3));stripe.computeVertexNormals();
    const decals=new T.Mesh(stripe,paint);decals.receiveShadow=true;bay.add(decals);
    for(const a of [-2.65,.86]){
      const x=Math.cos(a)*(radius+22),z=Math.sin(a)*(radius+22),y=level(x,z);
      const post=new T.Mesh(pole,dark);post.position.set(x,y+43,z);post.castShadow=true;
      const bulb=new T.Mesh(lens,amber);bulb.position.set(x,y+97,z);bay.add(post,bulb);
    }
    const lumps=new T.InstancedMesh(own(new T.DodecahedronGeometry(1,0)),own(new T.MeshStandardMaterial({
      color:0x87543d,roughness:.96})),36);
    lumps.instanceMatrix.setUsage(T.DynamicDrawUsage);lumps.castShadow=true;
    lumps.boundingSphere=new T.Sphere(new T.Vector3(0,125,0),490);
    bay.add(lumps);
    const pose=new T.Object3D();
    units.push(()=>{
      amber.emissiveIntensity=h.phase==='release'?2.25:h.phase==='warning'?.6+1.2*(.5+.5*Math.sin(h.progress*24)):.06;
      lumps.visible=h.phase==='release';
      if(!lumps.visible)return;
      for(let i=0;i<lumps.count;i++){
        const t=Math.max(0,Math.min(1,(h.progress-(i%9)*.037)*1.5));
        const a=i*2.39996+h.cycle*.59,r=(.12+.8*((i*13)%31)/30)*radius;
        const x=Math.cos(a)*r*t,z=Math.sin(a)*r*t,y=level(x,z);
        const size=(8+(i%5)*2.1)*(t>.85?Math.max(.001,(1-t)/.15):t===0?.001:1);
        pose.position.set(x-18*(1-t),y+225*(1-t*t)+Math.sin(Math.PI*t)*34,z);
        pose.rotation.set(a+t*2,t*4,i*.52);pose.scale.set(size,size*.76,size*.68);pose.updateMatrix();
        lumps.setMatrixAt(i,pose.matrix);
      }
      lumps.instanceMatrix.needsUpdate=true;
    });
    resources.push(lumps);
  }
  return {root,update(){for(const update of units)update();},dispose(){for(const asset of resources)asset.dispose();}};
}
