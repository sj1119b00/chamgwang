import {mergeGeometries} from '../vendor/three/BufferGeometryUtils.js';
import {paletteShader} from './workshop-palette.mjs';

// The patrols differ only by their world transform. Their local rotor phase
// is identical, so the five instanced draws share one four-matrix GPU buffer.
export function securityDroneFleet(T,p,cube,ring){
  const parts=[],pose=new T.Object3D(),up=new T.Vector3(0,1,0);
  function bake(geometry,material){
    pose.updateMatrix();
    const g=geometry.clone();g.applyMatrix4(pose.matrix);
    const n=g.attributes.position.count,color=new Float32Array(n*3),finish=new Float32Array(n*2);
    for(let i=0;i<n;i++){
      material.color.toArray(color,i*3);
      finish[i*2]=material.roughness;finish[i*2+1]=material.metalness;
    }
    g.setAttribute('color',new T.BufferAttribute(color,3));
    g.setAttribute('workshopFinish',new T.BufferAttribute(finish,2));
    g.setAttribute('workshopEmission',new T.Uint8BufferAttribute(new Uint8Array(n*3),3,true));
    parts.push(g);
  }
  const hull=new T.SphereGeometry(1,10,8);pose.scale.set(35,16,28);
  bake(hull,p.housing);hull.dispose();
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const inner=new T.Vector3(sx*14,2,sz*12),outer=new T.Vector3(sx*38,6,sz*32);
    const direction=outer.clone().sub(inner);
    pose.position.copy(inner).lerp(outer,.5);pose.scale.set(7,direction.length(),5);
    pose.quaternion.setFromUnitVectors(up,direction.normalize());bake(cube,p.rim);
    pose.position.set(sx*38,7,sz*32);pose.rotation.set(-Math.PI/2,0,0);pose.scale.setScalar(17);
    bake(ring,p.iron);
  }
  const hardware=mergeGeometries(parts);for(const g of parts)g.dispose();
  hardware.computeBoundingBox();hardware.computeBoundingSphere();
  const alloy=new T.MeshStandardMaterial({vertexColors:true,metalness:1,roughness:1});
  alloy.name='Patrol body · original metal finishes';alloy.onBeforeCompile=paletteShader;
  const lens=new T.SphereGeometry(7,8,5),instances=[],matrix=new T.Matrix4();
  let matrices=null;
  function spin(time){
    if(!matrices)return;
    const theta=time*24,c=Math.cos(theta),s=Math.sin(theta);
    let i=0;
    for(let sx=-1;sx<=1;sx+=2)for(let sz=-1;sz<=1;sz+=2){
      const sine=-sz*s;
      matrix.set(32*c,0,4*sine,sx*38, 0,2,0,9, -32*sine,0,4*c,sz*32, 0,0,0,1);
      matrix.toArray(matrices.array,16*i++);
    }
    matrices.needsUpdate=true;
  }
  function create(){
    const body=new T.Group();body.name='Darknet security drone';
    const shell=new T.Mesh(hardware,alloy);shell.name='Patrol hull, arms and four rotor guards';
    const signal=new T.Mesh(lens,p.red);signal.name='Original red patrol signal';signal.position.set(0,-9,25);
    const blades=new T.InstancedMesh(cube,p.rim,4);blades.name='Counter-rotating patrol blades';
    if(!matrices){matrices=blades.instanceMatrix;matrices.setUsage(T.DynamicDrawUsage);spin(0);}
    else blades.instanceMatrix=matrices;
    const reach=Math.hypot(16,2);
    blades.boundingBox=new T.Box3(new T.Vector3(-38-reach,8,-32-reach),new T.Vector3(38+reach,10,32+reach));
    blades.boundingSphere=new T.Sphere(new T.Vector3(0,9,0),Math.hypot(Math.hypot(38,32)+reach,1));
    for(const m of [shell,signal,blades]){m.castShadow=m.receiveShadow=true;body.add(m);}
    instances.push(blades);return body;
  }
  return {create,spin,dispose(){
    for(const blades of instances)blades.dispose();
    instances.length=0;matrices=null;hardware.dispose();alloy.dispose();lens.dispose();
  }};
}
