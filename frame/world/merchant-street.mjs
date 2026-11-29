const D=.58;

// A seamless granite sett material. Colour and tangent relief use the same
// staggered joints, including a recessed mortar bed and rounded cut edges.
function settPaving(T){
  const size=256,albedo=new Uint8Array(size*size*4),normal=new Uint8Array(albedo.length),relief=new Float32Array(size*size);
  const hash=(x,y)=>{let h=Math.imul(x+43,1664525)^Math.imul(y+191,668265263);h=Math.imul(h^(h>>>13),1274126177);return (h>>>0)/4294967296;};
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const row=y>>5,offset=x+32*(row%2),tile=(offset>>6)%4;
    const u=offset%64,v=y%32,edge=Math.min(u,63-u,v,31-v);
    const grain=hash(x,y),vein=hash(x>>2,y>>2),stone=hash(tile,row);
    const bevel=Math.min(1,edge*.43+grain*.13);
    const shade=77+bevel*(37+24*stone)+grain*14+vein*7;
    const i=y*size+x;relief[i]=bevel*2.35+grain*.28+vein*.40;
    albedo.set([shade+7,shade+5,shade-3,255],i*4);
  }
  const z=(x,y)=>relief[((y+size)%size)*size+(x+size)%size];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const nx=z(x-1,y)-z(x+1,y),ny=z(x,y-1)-z(x,y+1),len=Math.hypot(nx,ny,2);
    normal.set([128+127*nx/len,128+127*ny/len,128+254/len,255],(y*size+x)*4);
  }
  function texture(p,color){
    const t=new T.DataTexture(p,size,size);t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;if(color)t.colorSpace=T.SRGBColorSpace;
    t.needsUpdate=true;return t;
  }
  const map=texture(albedo,true),normalMap=texture(normal,false);
  const mat=new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(.42,.42),vertexColors:true,metalness:.08,roughness:.82});
  return {mat,dispose(){map.dispose();normalMap.dispose();mat.dispose();}};
}
function pavements(T,root,t,q,material){
  const blocks=new Map(),geometries=[];
  for(const lot of q.lots){if(!blocks.has(lot.block))blocks.set(lot.block,[]);blocks.get(lot.block).push(lot);}
  blocks.set('market-crossing',[]);
  for(const [block,lots] of blocks){
    const pos=[],uv=[],rgb=[],idx=[];
    function strip(a,b,z0,z1,h0,h1,tone){
      // Keep the original surveyed ground under both the new stone and its kerb.
      const slices=Math.ceil((b-a)/85),base=pos.length/3;
      const color=new T.Color(tone);
      for(let i=0;i<=slices;i++){
        const x=a+(b-a)*i/slices;
        for(const [z,h] of [[z0,h0],[z1,h1]]){
          pos.push(x,t.baseHeight(x,z*D)+h,z);uv.push((x-t.origin.x)/250,(z-t.origin.y/D)/250);rgb.push(color.r,color.g,color.b);
        }
        if(i){const a0=base+(i-1)*2;idx.push(a0,a0+1,a0+2,a0+2,a0+1,a0+3);}
      }
    }
    if(block==='market-crossing'){
      const {left,right,y,half}=q.street,center=y/D;
      strip(left,right,center-half,center+half,.8,.8,0xa79f8b);
    }
    for(const l of lots){
      const a=l.x-l.width/2,b=l.x+l.width/2,z=l.y/D,rear=z-l.depth;
      strip(a,b,z,z+53,5.6,5.6,0xe9dabd);
      strip(a,b,z+53,z+58,5.6,1.5,0xc2ab81);
      strip(a,b,z+58,z+70,1.5,1.5,0x8b8274);
      strip(a,b,z+70,z+170,1.5,1.5,0xcfbfa5);
      strip(a,b,rear-88,rear,1.5,1.5,0xaeb3a8);
      if(l.kind==='BondedWarehouse')strip(l.x-83,l.x+83,rear,z,1.5,5.6,0xa59e8e);
    }
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geometry.setIndex(idx);geometry.computeVertexNormals();geometry.computeBoundingSphere();geometries.push(geometry);
    const mesh=new T.Mesh(geometry,material);mesh.receiveShadow=true;mesh.name=block+' carriage setts';root.add(mesh);
  }
  return ()=>geometries.forEach(g=>g.dispose());
}

// Each grille carries its own instanced ironwork. Hoist drums, weight shoes
// and semaphore glass remain independent so the apparatus reads from the street.
export function merchantStreet(T,map,terrain){
  const q=terrain.merchantQuarter,l=q.passage,root=new T.Group(),floor=settPaving(T);
  root.name='Merchant carriage streets and bonded weigh lock';
  const freePaving=pavements(T,root,terrain,q,floor.mat);
  const local=new T.Group();local.position.set(l.x,l.height,l.y/D);root.add(local);
  const box=new T.BoxGeometry(),roller=new T.CylinderGeometry(.5,.5,1,12);
  const metal=new T.MeshStandardMaterial({color:0xffffff,metalness:.56,roughness:.53});
  const batches=[],groups=new Map(),pose=new T.Object3D(),color=new T.Color();
  const iron=0x40535a,brass=0xc69747,edge=0xd9ba75,timber=0x845a3d;
  function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;}
  function part(parent,geo,x,y,z,w,h,d,tone,rx=0,ry=0,rz=0){
    const key=parent.id+':'+geo.id;
    if(!groups.has(key))groups.set(key,{parent,geo,parts:[]});
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,ry,rz);pose.updateMatrix();
    groups.get(key).parts.push([pose.matrix.clone(),tone]);
  }
  const beam=(p,...args)=>part(p,box,...args);
  const panel=group(local,0,4,-l.depth/2);
  beam(panel,0,1,0,144,4,94,brass);
  for(let e=-56;e<=56;e+=16)beam(panel,e,3.3,0,9,2.4,79,iron);
  // The document cable runs between the real guild blocks, high enough for
  // loaded carts. It dwells at each dispatch desk before reversing direction.
  const towers=q.wire.map(p=>[p.x-l.x,terrain.baseHeight(p.x,p.y)-l.height,(p.y-l.y)/D]);
  const cablePoint=(bay,t)=>{
    const a=towers[bay],b=towers[bay+1];
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+292-112*t*(1-t),a[2]+(b[2]-a[2])*t+22];
  };
  for(const [x,y,z] of towers){
    beam(local,x,y+8,z,25,16,25,brass);beam(local,x,y+148,z,14,279,14,iron);
    beam(local,x,y+283,z+11,12,12,45,brass);beam(local,x,y+268,z+10,7,37,6,edge,-.62);
  }
  for(let i=0;i<towers.length-1;i++)for(let n=0;n<8;n++){
    const a=cablePoint(i,n/8),b=cablePoint(i,(n+1)/8);
    beam(local,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,Math.hypot(b[0]-a[0],b[1]-a[1]),3.6,3.6,iron,0,0,Math.atan2(b[1]-a[1],b[0]-a[0]));
  }
  const mail=group(local);mail.name='Guild post cable carriage';
  part(mail,roller,0,0,0,18,8,18,iron,Math.PI/2);
  for(const x of [-12,12])beam(mail,x,-16,0,3,30,3,brass,0,0,x>0?-.26:.26);
  beam(mail,0,-34,0,51,23,29,0x36656b);beam(mail,0,-22,0,54,3,33,brass);
  for(const x of [-17,17])beam(mail,x,-34,0,4,24,30,edge);
  const lights=[],lightGeometry=new T.OctahedronGeometry(1),motors=[];
  for(let i=0;i<2;i++){
    const side=i===0?1:-1,z=-q.stops[i],gate=group(local,0,0,z),wheel=group(local,0,183,z+side*13);
    // Fully opened, the folding leaves stack inside the lintel housing.
    const leaves=[group(gate),group(gate)];
    leaves.forEach((leaf,k)=>{
      for(let e=-72;e<=72;e+=18)beam(leaf,e,48+k*91,2*k,5,90,4,iron);
      for(const y of [5,50,93])beam(leaf,0,y+k*91,2*k,165,5,6,y===50?edge:brass);
      for(const e of [-43,43])beam(leaf,e,49+k*91,4+2*k,5,109,4,brass,0,0,e<0?-.57:.57);
    });
    for(const e of [-84,84]){
      beam(local,e,101,z,9,200,9,iron);beam(local,e,193,z,15,11,17,brass);
    }
    beam(local,0,201,z,178,11,20,iron);
    part(wheel,roller,0,0,0,30,11,30,brass,Math.PI/2);
    for(let a=0;a<Math.PI;a+=Math.PI/3)beam(wheel,0,0,side*7,3,32,4,iron,0,0,a);
    const chainX=i===0?-65:65,chainZ=i===0?58:-l.depth-58;
    beam(local,chainX,27,chainZ,12,55,12,timber);beam(local,chainX,54,chainZ,17,6,16,brass);
    beam(local,chainX,58,chainZ+side*4,4,30,4,iron,side*.38);
    const lightMaterial=new T.MeshBasicMaterial({color:0xdd8a36,toneMapped:false});
    const light=new T.Mesh(lightGeometry,lightMaterial);light.scale.set(7,10,7);
    light.position.set(chainX,72,chainZ);local.add(light);lights.push(lightMaterial);
    const weight=group(local,chainX*1.12,0,z-side*12);
    for(let j=0;j<4;j++)beam(weight,0,13+j*6,0,15,5.4,11,j%2?brass:iron);
    motors.push({leaves,wheel,weight});
  }
  for(const {parent,geo,parts} of groups.values()){
    const mesh=new T.InstancedMesh(geo,metal,parts.length);
    parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.setHex(c));});
    mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();parent.add(mesh);batches.push(mesh);
  }
  const travel=q.spec.passage.gateTravel;
  return {root,update(dt,time){
    const state=globalThis.PF?.quayPassage?.forMap(map);
    const leg=(time%28)/14,t=Math.min(1,Math.max(0,(leg%1-.09)/.80));
    const eased=t*t*(3-2*t),along=(leg<1?eased:1-eased)*(towers.length-1),bay=Math.min(towers.length-2,Math.floor(along));
    const [cx,cy,cz]=cablePoint(bay,along-bay);
    mail.position.set(cx,cy,cz);mail.rotation.z=.035*Math.sin(t*Math.PI*4)*Math.sin(t*Math.PI);
    motors.forEach(({leaves,wheel,weight},i)=>{
      const up=state?.position[i]??0;
      leaves[0].position.y=up*travel;leaves[1].position.y=up*(travel-90);
      wheel.rotation.z=up*6.8;weight.position.y=(1-up)*128;
      lights[i].color.setHex(up>.89?0x00cdd2:up>.04?0xffc45c:0xbe6745);
    });
    panel.position.y=state?.phase==='seal'||state?.phase==='release'?1:4;
  },dispose(){
    freePaving();floor.dispose();batches.forEach(m=>m.dispose());lights.forEach(m=>m.dispose());
    lightGeometry.dispose();box.dispose();roller.dispose();metal.dispose();root.clear();
  }};
}
