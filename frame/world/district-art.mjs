import {courtTree} from './court-tree.mjs';
import {masonry} from './batched-mesh.mjs';
import {galleryGates} from './gallery-gates.mjs';
import {foundrySightline} from './foundry-sightline.mjs';

const TAU=Math.PI*2,D=.58;
export function districtArt(T,map,terrain,Loader){
  const spec=map.regional.design.galleries,royal=spec.style==='royal',key=royal?'elite':'anarchy';
  const root=new T.Group(),assets=[],own=a=>(assets.push(a),a),motions=[];
  root.name=royal?'Elite witness court':'Anarchy furnace citadel';
  const stamp=masonry(T,root),O=terrain.origin,sites=map.regional.sites;
  const mat=(color,metalness,roughness,prop={})=>own(new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,...prop}));
  const gild=mat(royal?0xc79c58:0xad704b,.70,.37),iron=mat(royal?0x5d526a:0x4d4041,.63,.48);
  const stone=mat(royal?0xd3ceca:0x805c4a,.16,.70),cloth=mat(royal?0x603780:0x9e3f30,.01,.93);
  let model,disposed=false;
  const directory=new URL('../../assets/campaign/world/'+key+'/',import.meta.url);
  const clothReady=new T.TextureLoader().loadAsync(new URL('standard.webp',directory).href).then(texture=>{
    if(disposed){texture.dispose();return;}
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    cloth.map=own(texture);cloth.color.setHex(0xffffff);cloth.needsUpdate=true;
  },()=>{}); // The district dye remains visible if its optional woven insignia cannot load.
  const light=mat(royal?0xa88efc:0xffc77b,.22,.26,{emissive:royal?0x976efa:0xff761f,emissiveIntensity:1.46});
  const fire=mat(0xffc44c,.02,.66,{emissive:0xff861e,emissiveIntensity:2.1});
  const cylinder=own(new T.CylinderGeometry(1,1,1,16)),ring=own(new T.TorusGeometry(1,.039,8,80));
  const crystal=own(new T.OctahedronGeometry(1)),cube=own(new T.BoxGeometry());
  function element(parent,geo,material,position,scale){
    const o=new T.Mesh(geo,material);o.position.set(...position);o.scale.set(...scale);
    o.castShadow=material!==light&&material!==fire;o.receiveShadow=true;parent.add(o);return o;
  }
  function site(id,dx=0,dy=0){
    const {x,y}=sites[id],a=x+dx,b=y+dy;
    return [a,terrain.height(a,b),b/D];
  }
  function point(x,y){return [O.x+x,terrain.height(O.x+x,O.y+y),(O.y+y)/D];}
  function groupAt(xyz){
    const g=new T.Group();g.position.set(...xyz);root.add(g);return g;
  }
  function courtInstances(geometry,material,transforms,label){
    // Each renderer pass tests its own camera against these static bounds.
    // The sun can therefore retain an offscreen tree that casts into the court.
    const groups=new Map(),cell=1150;
    for(const matrix of transforms){
      const p=matrix.elements;
      const key=Math.floor((p[12]-O.x)/cell)+','+Math.floor((p[14]-O.y/D)/cell);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(matrix);
    }
    for(const [key,matrices] of groups){
      const batch=own(new T.InstancedMesh(geometry,material,matrices.length));
      batch.name=label+' '+key;
      matrices.forEach((matrix,i)=>batch.setMatrixAt(i,matrix));
      batch.computeBoundingSphere();batch.castShadow=batch.receiveShadow=true;root.add(batch);
    }
  }
  function plinth(g,r,h){
    element(g,cylinder,iron,[0,5,0],[r,10,r]);
    element(g,cylinder,stone,[0,h*.5+7,0],[r*.91,h,r*.91]);
    element(g,cylinder,gild,[0,h+8,0],[r*.94,7,r*.94]);
  }
  function jewel(g,scale,h){
    const fac=element(g,crystal,light,[0,h,0],[scale*.36,scale,scale*.36]);
    const a=element(g,ring,gild,[0,h,0],[scale*.91,scale*.91,scale*.91]);a.rotation.set(.39,.28,.3);
    const b=element(g,ring,gild,[0,h,0],[scale*1.04,scale*1.04,scale*1.04]);b.rotation.set(-.72,.86,1.12);
    motions.push((t)=>{fac.rotation.y=t*.38;fac.position.y=h+5*Math.sin(t*1.06);a.rotation.y=.28+t*.19;b.rotation.y=.86-t*.13;});
  }
  function standard(x,y,z,side,s){
    const h=185*s,w=68*s;
    stamp.bar(gild,[x,y,z],[x,y+h,z],6*s,6*s,6);
    stamp.bar(gild,[x-side*6*s,y+h-8*s,z],[x+side*(w+5*s),y+h-8*s,z],5*s,5*s);
    const positions=[],uv=[],idx=[],nx=6,ny=9;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny;
      positions.push(side*w*u,-(v*(h*.61+(1-Math.abs(2*u-1))*24*s)),0);uv.push(side>0?u:1-u,1-v);
      if(i<nx&&j<ny){
        const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
        if(side>0)idx.push(a,c,b,b,c,d);else idx.push(a,b,c,b,d,c);
      }
    }
    const flag=own(new T.BufferGeometry());flag.setAttribute('position',new T.Float32BufferAttribute(positions,3));flag.setAttribute('uv',new T.Float32BufferAttribute(uv,2));flag.setIndex(idx);flag.computeVertexNormals();
    flag.computeBoundingSphere();flag.boundingSphere.radius+=26*s;
    const banner=new T.Mesh(flag,cloth);banner.name=royal?'Witness court standard':'Anarchy yard standard';
    banner.position.set(x,y+h-13*s,z);banner.castShadow=banner.receiveShadow=true;root.add(banner);
    const attr=flag.attributes.position;
    attr.setUsage(T.DynamicDrawUsage);flag.attributes.normal.setUsage(T.DynamicDrawUsage);
    motions.push(t=>{
      if(Math.abs(x-cam.x)>2400||Math.abs(z*D-cam.y)>1820)return;
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
        const k=j*(nx+1)+i,v=j/ny,u=i/nx;
        attr.setZ(k,s*v*(13*Math.sin(t*1.6+u*4.1+x*.008)+v*13*Math.sin(t*2.53+v*4-u*7.1)));
      }
      attr.needsUpdate=true;flag.computeVertexNormals();
    });
  }
  function pavementSeal(x,y,z,r){
    const g=groupAt([x,y+3,z]);
    for(const [radius,m] of [[r,iron],[r*.91,gild],[r*.57,gild]]){
      const band=new T.Mesh(own(new T.RingGeometry(radius-3.8,radius,80)),m);
      band.rotation.x=-Math.PI/2;g.add(band);
    }
    for(let i=0;i<8;i++){
      const a=i*TAU/8,b=(i+3)*TAU/8,c=(i+4)*TAU/8;
      const pt=(a,k)=>[x+Math.cos(a)*r*k,y+5,z+Math.sin(a)*r*k];
      stamp.bar(gild,pt(a,.75),pt(b,.75),3.5,3.5);
      stamp.face(i%2?iron:gild,[pt(a,.87),pt(a+.10,.67),pt(c,.06)]);
    }
  }
  if(royal){
    const treeGeo=own(courtTree(T)),leaves=mat(0xffffff,.01,.83,{vertexColors:true});
    const trees=[],pose=new T.Object3D();
    spec.trees.forEach(([id,dx,dy,k],i)=>{
      const pos=site(id,dx,dy),g=groupAt(pos);plinth(g,62*k,22);
      pose.position.set(pos[0],pos[1]+26,pos[2]);pose.rotation.y=i*2.18;pose.scale.setScalar(k);pose.updateMatrix();trees.push(pose.matrix.clone());
    });
    courtInstances(treeGeo,leaves,trees,'Court trees');
    for(const [id,dx,dy] of spec.circuit.pads){const g=groupAt(site(id,dx,dy));plinth(g,62,28);jewel(g,43,100);}
    const s=PF.relayCircuit.forMap(map);
    if(s){
      const receivers=s.spec.order.map(i=>s.pads[i]).concat(s.receiver);
      const beamMat=own(new T.MeshBasicMaterial({color:0xa77bff,transparent:true,opacity:.75,depthWrite:false,toneMapped:false}));
      const beams=[];
      for(let i=1;i<receivers.length;i++){
        const a=receivers[i-1],b=receivers[i],A=new T.Vector3(a.x,terrain.height(a.x,a.y)+108,a.y/D),B=new T.Vector3(b.x,terrain.height(b.x,b.y)+108,b.y/D);
        const d=B.clone().sub(A),ray=new T.Mesh(cylinder,beamMat);
        ray.position.copy(A).lerp(B,.5);ray.scale.set(3.3,d.length(),3.3);
        ray.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());root.add(ray);beams.push(ray);
      }
      motions.push(t=>{beams.forEach((o,i)=>o.visible=s.state.progress>i);beamMat.opacity=.53+.27*Math.sin(t*2.1)**2;});
      const p=s.receiver,desk=groupAt([p.x,terrain.height(p.x,p.y),p.y/D]);
      plinth(desk,62,23);element(desk,cube,stone,[0,53,0],[76,40,48]);const book=element(desk,cube,gild,[0,82,4],[84,8,54]);book.rotation.x=.25;
    }
  }
  if(royal)for(const [id,dx,dy,r] of [['O',-245,-305,255],['W',0,0,225],['T',0,55,266],['A',0,0,390],['B',0,0,390],['C',0,0,437]]){
    const [x,y,z]=site(id,dx,dy);pavementSeal(x,y,z,r);
  }
  const source=new URL('architecture.glb',directory).href;
  const architectureReady=new Loader().loadAsync(source).then(gltf=>{
    model=gltf.scene;
    if(disposed){releaseModel();return;}
    for(const [id,dx,dy,piece,scale] of spec.landmarks){
      const pos=site(id,dx,dy),g=groupAt(pos),m=model.getObjectByName(piece).clone();
      m.scale.setScalar(scale);m.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});g.add(m);
      if(piece==='Orrery')jewel(g,scale*1.88,scale*3.03);
      else if(piece==='CourtPortal'){
        const door=element(g,crystal,light,[0,scale*6.66,-scale*.1],[scale*.31,scale*.53,scale*.23]);motions.push(t=>door.rotation.y=t*.19);
        standard(pos[0]-scale*3.62,pos[1],pos[2]+scale*.68,-1,1.28);standard(pos[0]+scale*3.62,pos[1],pos[2]+scale*.68,1,1.28);
      }else if(piece==='SmelterGate'){
        standard(pos[0]-scale*3.46,pos[1],pos[2]+scale*1.56,1,1.68);
        standard(pos[0]+scale*3.46,pos[1],pos[2]+scale*1.56,-1,1.68);
      }else if(piece==='JibCrane'){
        if(id==='F'&&terrain.foundry){
          // Only the west crane crosses the rising ramp in the fixed camera.
          // Other copies use the original GLB material and cast a full shadow.
          const yard=terrain.foundry,[west,east,near,far]=yard.spec.ramp,parts=[];
          m.traverse(o=>{
            if(!o.isMesh)return;
            o.material=own(o.material.clone());parts.push(o);
          });
          const aperture=foundrySightline(T,m,parts,own,terrain,yard,
            (e,n)=>e>=west-35&&e<=east+35&&n>=near-35&&n<=far+35);
          motions.push(aperture);
        }
        const hook=new T.Group();hook.position.set(scale*4.26,scale*6.1,0);g.add(hook);
        element(hook,cylinder,iron,[0,-64,0],[3,132,3]);element(hook,cube,iron,[0,-147,0],[65,47,46]);
        for(const x of [-23,22])element(hook,cube,gild,[x,-147,0],[5,48,48]);
        motions.push(t=>{hook.position.y=scale*6.1+7*Math.sin(t*.8);hook.rotation.z=.035*Math.sin(t*.62);});
      }
    }
    if(royal){
      for(const [id,dx,dy,name,k,angle] of spec.sculptures){
        const m=model.getObjectByName(name)?.clone();if(!m)continue;
        const g=groupAt(site(id,dx,dy));m.scale.setScalar(k);m.rotation.y=angle;
        m.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});g.add(m);
      }
      // Lower colonnades recede under the playable bridges. Keep their crowns below the walking surface.
      const source=model.getObjectByName('NeedleTower');
      if(source){
        const spires=[],pose=new T.Object3D();
        terrain.galleries.decks.forEach((d,i)=>{
          for(let j=0;j<2;j++){
            const a=(i*.81+j*2.05+.48),scale=39+((i*13+j)%12);
            pose.position.set(d.x+Math.cos(a)*(d.rx+222+210*j),d.h-650-190*j,d.z+Math.sin(a)*(d.rz+310));
            pose.rotation.y=a;pose.scale.setScalar(scale);pose.updateMatrix();spires.push(pose.matrix.clone());
          }
        });
        courtInstances(source.geometry,source.material,spires,'Lower court spires');
      }
    }
    motions.push(galleryGates(T,map,terrain,stamp,{iron,gild,stone,light,royal},element,root,cube));
    stamp.finish();
  });
  const ready=Promise.all([architectureReady,clothReady]).then(()=>{if(!disposed)map.environmentArtReady=true;});
  for(const [id,dx,dy] of spec.braziers||[]){
    const g=groupAt(site(id,dx,dy));plinth(g,66,67);
    for(let i=0;i<7;i++){
      const a=i*2.399,r=i?23:0,flame=element(g,crystal,fire,[r*Math.cos(a),115,r*Math.sin(a)],[14,45,15]);
      motions.push(t=>{flame.scale.y=44+16*Math.sin(t*4+i)*Math.sin(t*2.7+i);flame.rotation.z=.17*Math.sin(t*3+i);});
    }
  }
  for(const node of map.nodes){
    const g=groupAt([node.x,terrain.height(node.x,node.y),node.y/D]);plinth(g,104,11);
    if(royal)jewel(g,56,108);
    else{
      const [x,y,z]=g.position.toArray();standard(x-117,y,z-51,1,.9);standard(x+114,y,z-51,-1,.86);
      const rim=element(g,ring,gild,[0,17,0],[137,137,137]);rim.rotation.x=Math.PI/2;
    }
  }
  const portal=PF.spots.list.find(s=>s.id==='portal_town');
  if(portal){
    const g=groupAt([portal.x,terrain.height(portal.x,portal.y),portal.y/D]);plinth(g,103,8);
    const r=element(g,ring,light,[0,16,0],[83,83,83]);r.rotation.x=Math.PI/2;
  }
  if(!royal){
    const data=map.regional.design.exploration.sites;
    for(const [id,[x,y]] of Object.entries(data)){
      const g=groupAt(point(x,y));
      if(id==='lower'||id==='upper'){plinth(g,97,12);continue;}
      plinth(g,id==='power'?42:54,18);
      element(g,cube,iron,[0,51,0],[53,61,48]);
      if(id==='power')element(g,ring,gild,[0,81,24],[32,32,32]);
      else element(g,cube,gild,[0,82,0],[58,9,50]);
    }
  }
  function releaseModel(){
    if(!model)return;
    const geometry=new Set(),mats=new Set(),textures=new Set();
    model.traverse(o=>{if(o.geometry)geometry.add(o.geometry);if(o.material)mats.add(o.material);});
    for(const m of mats)for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
    for(const t of textures){t.dispose();t.image?.close?.();}
    for(const o of [...mats,...geometry])o.dispose();model=null;
  }
  return {root,ready,update(dt,t){
    for(const fn of motions)fn(t,dt);
  },dispose(){disposed=true;map.environmentArtReady=false;releaseModel();stamp.dispose();assets.forEach(a=>a.dispose());root.clear();}};
}
