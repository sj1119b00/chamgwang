import {workshop} from './workshop-kit.mjs';
import {packArchive} from './archive-batches.mjs';

const D=.58,UP=Math.sqrt(1-D*D),TAU=2*Math.PI;
const pressure=(time,s)=>.5+.5*Math.sin(TAU*(time/s.cycle+s.phase));

// Follow the surveyed lower floor to the point where the supply penetrates the
// retaining wall. The same exposed spans set the collision footprint.
function supplyLine(T,k,house,s,siteIndex,terrain,materials,colliders){
  const {iron,alloy,copper}=materials,{own,bar,box}=k,o=terrain.origin;
  const curve=[],V=(x,y,z)=>new T.Vector3(x,y,z),entry=s.supply[0];
  const localTarget=V(entry[0],house.position.y,entry[1]/D).applyMatrix4(house.matrix.clone().invert());
  const side=Math.sign(localTarget.x)||1;
  const inlet=V(68*side,39,-11).applyMatrix4(house.matrix);
  const path=[inlet,V(104*side,39,-11).applyMatrix4(house.matrix)];
  const floorAt=p=>terrain.height(o.x+p.x,o.y+p.z*D);
  let ended=false;
  for(const [x,gy] of s.supply){
    const a=path[path.length-1],b=V(x,inlet.y,gy/D),steps=Math.ceil(a.distanceTo(b)/12);
    for(let j=1;j<=steps;j++){
      const point=a.clone().lerp(b,j/steps);
      if(floorAt(point)>inlet.y+24){path.push(point);ended=true;break;}
    }
    if(ended)break;
    path.push(b);
  }
  // Circular elbows replace sharp mitres. Both return and supply tubes use
  // precisely the same centerline and separate along the local side vector.
  let prev=path[0];
  for(let j=1;j<path.length-1;j++){
    const a=path[j-1],b=path[j],c=path[j+1];
    const r=Math.min(28,a.distanceTo(b)*.35,b.distanceTo(c)*.35);
    const entering=b.clone().addScaledVector(a.clone().sub(b).normalize(),r);
    const leaving=b.clone().addScaledVector(c.clone().sub(b).normalize(),r);
    curve.push(new T.LineCurve3(prev,entering),new T.QuadraticBezierCurve3(entering,b,leaving));prev=leaving;
  }
  curve.push(new T.LineCurve3(prev,path[path.length-1]));
  const run=new T.CurvePath();for(const c of curve)run.add(c);
  const segments=Math.max(18,Math.ceil(run.getLength()/17)),Y=V(0,1,0);
  const pipes=Array.from({length:2},(_,i)=>{
    const pts=[];
    for(let j=0;j<=segments;j++){
      const t=j/segments,p=run.getPointAt(t),horizontal=run.getTangentAt(t).cross(Y).normalize();
      pts.push(p.addScaledVector(horizontal,i?15:-12));
    }
    return new T.CatmullRomCurve3(pts);
  });
  const lines=k.group(k.root);lines.name='Service main '+(siteIndex+1);
  for(const [i,p] of pipes.entries()){
    const tube=new T.Mesh(own(new T.TubeGeometry(p,segments,i?7:12,10,false)),i?copper:alloy);
    tube.castShadow=tube.receiveShadow=true;lines.add(tube);
  }
  const saddles=Math.max(2,Math.floor(run.getLength()/88));
  for(let j=1;j<saddles;j++){
    const t=j/saddles,p=run.getPointAt(t),dir=run.getTangentAt(t),across=dir.clone().cross(Y).normalize();
    const ground=floorAt(p);
    if(ground>=inlet.y-14)continue;
    const under=p.clone();under.y-=14;
    bar(lines,iron,under.clone().addScaledVector(across,-25).toArray(),under.clone().addScaledVector(across,25).toArray(),7,8);
    for(const d of [-19,19]){
      const foot=p.clone().addScaledVector(across,d);
      box(lines,iron,foot.x,(inlet.y-14+ground)/2,foot.z,7,inlet.y-14-ground,8);
    }
    for(const [i,pipe] of pipes.entries()){
      const center=pipe.getPointAt(t),axis=pipe.getTangentAt(t);
      bar(lines,i?alloy:iron,center.clone().addScaledVector(axis,-2).toArray(),center.clone().addScaledVector(axis,2).toArray(),i?18:28,i?18:28,true);
    }
  }
  for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j],mid=a.clone().lerp(b,.5);
    if(floorAt(mid)>inlet.y+10)continue;
    const id='market-main-'+siteIndex+'-'+j;
    colliders.push(id);terrain.setBarrier(id,{x:o.x+mid.x,y:o.y+mid.z*D,rx:a.distanceTo(b)*.5,rz:23,yaw:Math.atan2(a.z-b.z,b.x-a.x)});
  }
  return lines;
}

// Soft, broken-edged condensation. The same small texture is shared by every parcel.
function condensation(T){
  const n=96,bytes=new Uint8Array(n*n*4);
  function noise(x,y){
    const u=Math.floor(x),v=Math.floor(y);
    let a=x-u,b=y-v;a*=a*(3-2*a);b*=b*(3-2*b);
    const sample=(i,j)=>{const h=Math.imul(i+137,374761393)^Math.imul(j+397,668265263);return (Math.imul(h^(h>>>13),1274126177)>>>0)/4294967296;};
    const p=sample(u,v),q=sample(u,v+1);
    return (p+(sample(u+1,v)-p)*a)*(1-b)+(q+(sample(u+1,v+1)-q)*a)*b;
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i+.5)*2/n-1,y=(j+.5)*2/n-1;
    const coarse=noise(x*2.7+4,y*2.7+7),detail=noise(x*8.1+9,y*8.1+12);
    const radius=Math.hypot(x+.17*(coarse-.5),y-.14*(detail-.5));
    const edge=Math.max(0,1-radius*radius*(1.25+.50*coarse));
    const k=(j*n+i)*4;
    bytes[k]=bytes[k+1]=bytes[k+2]=255;
    bytes[k+3]=Math.round(255*edge*edge*Math.min(1,.10+.85*coarse+.24*detail));
  }
  const t=new T.DataTexture(bytes,n,n);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}

export function marketVentilation(T,map,terrain){
  const vents=map.regional.design.ventilation.stations,o=terrain.origin;
  const k=workshop(T),{root,own,mat,group,box,drum,bar,hoop}=k;
  root.name='Night market pressure relief and condensation';
  root.position.set(o.x,0,o.y/D);
  const iron=mat(0x384457,.61,.55),paint=mat(0x32606c,.48,.46);
  const alloy=mat(0x929ca2,.72,.36),copper=mat(0xac6950,.59,.49),inside=mat(0x161d2c,.20,.79);
  const flange=own(new T.LatheGeometry([[27,0],[39,0],[39,6],[33,6],[30,15],[30,44],[34,48],[34,53],[26,53],[26,43],[26,0]].map(([r,y])=>new T.Vector2(r,y)),22));
  const sources=[],colliders=[],pipework=[];
  for(const [i,s] of vents.entries()){
    const h=terrain.height(o.x+s.x,o.y+s.gy),house=group(root,s.x,h,s.gy/D);house.rotation.y=s.yaw;
    const led=mat(s.tint,.12,.36,{emissive:s.tint,emissiveIntensity:1.65});
    const lip=group(house,37,99,4);
    // A pressure riser on a louvered service chest. The annular lip and dark
    // throat leave a real opening around the rotating butterfly valve.
    box(house,iron,0,2,0,168,16,114);
    box(house,paint,-20,47,-7,115,76,82);
    box(house,iron,-21,87,-7,126,7,91);
    box(house,inside,-24,49,35,86,51,5);
    for(let j=0;j<6;j++)box(house,alloy,-24,29+j*8,39,81,3.2,8,-.26);
    for(const side of [-1,1]){
      bar(house,alloy,[side*77,9,-48],[side*77,10,46],4,4,true);
      box(house,copper,side*72,13,42,12,11,13);
      box(house,led,side*72,20,43,8,3,8);
    }
    drum(house,iron,37,37,4,31,65);
    drum(house,copper,37,79,4,27,41);
    for(const y of [17,60,92])drum(house,alloy,37,y,4,35,4);
    k.instance(lip,flange,iron,0,0,0,1,1,1);
    drum(lip,inside,0,8,0,25.8,3);
    hoop(lip,led,0,46,0,32,-Math.PI/2);
    bar(house,copper,[-61,12,-49],[-61,72,-49],8,8,true);
    bar(house,copper,[-61,72,-49],[32,72,-49],8,8,true);
    bar(house,copper,[32,72,-49],[37,72,-18],8,8,true);
    box(house,iron,-22,78,44,92,6,21,-.11);
    box(house,led,-22,74,45,69,3,9);
    house.updateMatrix();lip.updateMatrix();
    const source=new T.Vector3(0,53,0).applyMatrix4(lip.matrix).applyMatrix4(house.matrix);
    const id='market-pressure-'+i;
    terrain.setBarrier(id,{x:o.x+s.x,y:o.y+s.gy,rx:83,rz:56,yaw:s.yaw});
    colliders.push(id);
    sources.push({s,source,house,color:new T.Color(s.tint)});
    pipework.push(supplyLine(T,k,house,s,i,terrain,{iron,alloy,copper},colliders));
  }
  k.finish();root.updateMatrixWorld(true);
  for(const {house} of sources)packArchive(T,house,new Set(),new Set(),own);
  for(const main of pipework)packArchive(T,main,new Set(),new Set(),own);

  const vane=new T.InstancedMesh(own(new T.CylinderGeometry(25,25,2.5,20)),alloy,sources.length);
  own(vane);root.add(vane);vane.name='Pressure-operated butterfly dampers';
  vane.instanceMatrix.setUsage(T.DynamicDrawUsage);vane.receiveShadow=true;
  const perVent=10,parcels=[];
  for(const [index,source] of sources.entries())for(let j=0;j<perVent;j++){
    parcels.push({source,offset:j/perVent+index*.17,seed:j*2.399+index,position:new T.Vector3()});
  }
  const vaporGeo=own(new T.PlaneGeometry()),alpha=new T.InstancedBufferAttribute(new Float32Array(parcels.length),1);
  alpha.setUsage(T.DynamicDrawUsage);vaporGeo.setAttribute('parcelOpacity',alpha);
  const vaporMat=own(new T.MeshBasicMaterial({map:own(condensation(T)),transparent:true,depthWrite:false,opacity:.64}));
  vaporMat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float parcelOpacity; varying float veil;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nveil=parcelOpacity;');
    shader.fragmentShader='varying float veil;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=veil;');
  };
  const plume=own(new T.InstancedMesh(vaporGeo,vaporMat,parcels.length));
  plume.name='Steam caught beneath the market walkways';plume.userData.ignoreActorDepth=true;plume.renderOrder=-1;
  plume.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(plume);
  const pose=new T.Object3D(),billboard=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.asin(D));
  const spin=new T.Quaternion(),normal=new T.Vector3(0,0,1),pale=new T.Color(0xc9bdcf),color=new T.Color();
  function update(dt,age){
    for(let i=0;i<sources.length;i++){
      const {source,s}=sources[i];
      pose.position.copy(source);pose.position.y-=12;
      pose.scale.setScalar(1);pose.rotation.set(0,s.yaw,0);pose.rotateX(.15+1.32*pressure(age,s));
      pose.updateMatrix();vane.setMatrixAt(i,pose.matrix);
    }
    vane.instanceMatrix.needsUpdate=true;
    for(const p of parcels){
      const {s,source}=p.source,f=(age/4.7+p.offset)%1,discharge=pressure(age-4.7*f,s);
      p.position.set(source.x+f*f*186+Math.sin(p.seed+f*6)*f*48,
        source.y+f*(258+96*discharge),source.z-84*f*f+Math.cos(p.seed+f*4)*f*33);
      p.span=39+234*f;p.fade=Math.min(1,f*13)*(1-f)*(.15+.95*discharge*discharge);
      p.turn=p.seed+f*.66;p.light=1-f*.82;
      p.order=D*p.position.y+UP*p.position.z;
    }
    parcels.sort((a,b)=>a.order-b.order);
    for(let i=0;i<parcels.length;i++){
      const p=parcels[i];pose.position.copy(p.position);
      pose.quaternion.copy(billboard).multiply(spin.setFromAxisAngle(normal,p.turn));
      pose.scale.set(p.span*1.16,p.span,1);pose.updateMatrix();plume.setMatrixAt(i,pose.matrix);
      plume.setColorAt(i,color.copy(pale).lerp(p.source.color,p.light*.70));alpha.setX(i,p.fade);
    }
    alpha.needsUpdate=true;plume.instanceMatrix.needsUpdate=true;plume.instanceColor.needsUpdate=true;
  }
  update(0,0);plume.instanceColor.setUsage(T.DynamicDrawUsage);
  // The steam traverses its entire 4.7 s envelope even if the first frame is
  // rendered during a lull. Give the GPU the full swept bounds once.
  plume.computeBoundingSphere();plume.boundingSphere.radius+=500;
  vane.computeBoundingSphere();vane.boundingSphere.radius+=30;
  return {root,update,dispose(){for(const id of colliders)terrain.setBarrier(id,null);k.dispose();}};
}
