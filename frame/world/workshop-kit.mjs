// Build instanced mechanical assemblies in their own local frames.
import {paletteBatches} from './workshop-palette.mjs';
export function workshop(T,{palette=false}={}){
  const root=new T.Group(),assets=new Set(),batches=new Map(),dummy=new T.Object3D();
  const own=o=>(assets.add(o),o),v=(x,y,z)=>new T.Vector3(x,y,z),up=v(0,1,0);
  const mat=(color,metalness=.48,roughness=.51,extra={})=>own(new T.MeshStandardMaterial({color,metalness,roughness,...extra}));
  const cube=own(new T.BoxGeometry()),cylinder=own(new T.CylinderGeometry(.5,.5,1,16)),ring=own(new T.TorusGeometry(1,.08,6,44));
  function group(parent,x=0,y=0,z=0){const out=new T.Group();out.position.set(x,y,z);parent.add(out);return out;}
  function instance(parent,geo,material,x,y,z,w,h,d,rx=0,ry=0,rz=0,q){
    const id=parent.id+':'+geo.id+':'+material.id;
    if(!batches.has(id))batches.set(id,{parent,geo,material,items:[]});
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
    if(q)dummy.quaternion.copy(q);else dummy.rotation.set(rx,ry,rz);
    dummy.updateMatrix();batches.get(id).items.push(dummy.matrix.clone());
  }
  const box=(parent,m,...args)=>instance(parent,cube,m,...args);
  const drum=(parent,m,x,y,z,r,h,rx=0,rz=0)=>instance(parent,cylinder,m,x,y,z,2*r,h,2*r,rx,0,rz);
  const hoop=(parent,m,x,y,z,r,rx=0,ry=0,rz=0)=>instance(parent,ring,m,x,y,z,r,r,r,rx,ry,rz);
  function bar(parent,m,a,b,w,d=w,round=false){
    const axis=v(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=axis.length();if(!len)return;
    instance(parent,round?cylinder:cube,m,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,len,d,0,0,0,new T.Quaternion().setFromUnitVectors(up,axis.divideScalar(len)));
  }
  function finish(){
    const rows=palette?paletteBatches(T,batches.values(),assets,own):batches.values();
    for(const {parent,geo,material,items,colors} of rows){
      const mesh=new T.InstancedMesh(geo,material,items.length);items.forEach((m,i)=>mesh.setMatrixAt(i,m));
      if(colors)mesh.instanceColor=colors;
      mesh.computeBoundingSphere();mesh.castShadow=!material.transparent;mesh.receiveShadow=true;
      parent.add(mesh);assets.add(mesh);
    }
    batches.clear();
  }
  function dispose(){for(const a of assets)a.dispose?.();assets.clear();root.clear();}
  return {root,own,mat,group,instance,box,drum,hoop,bar,finish,dispose};
}
