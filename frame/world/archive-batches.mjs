// Pack fixed components of one moving assembly in its local frame. Material response,
// individual facet normals and source-sidedness survive the merge. Transparent stairs
// keep their own material uniforms so two adjacent stones may fade independently.
export function packArchive(T,owner,stones,anchors,own,lod){
  const groups=new Map(),objects=[];
  const detailObjects=[];
  const inverse=owner.matrixWorld.clone().invert(),transform=new T.Matrix4(),single=new T.Matrix4(),normalMatrix=new T.Matrix3();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),flat=new T.Vector3(),p=new T.Vector3(),n=new T.Vector3(),color=new T.Color();
  function visit(o,detail=false){
    if(anchors.has(o))return;
    detail=detail||Boolean(lod?.details.has(o));
    if(o.isMesh&&o.material.isMeshStandardMaterial&&o.name!=='Archive dais walk surface')(detail?detailObjects:objects).push(o);
    for(const ch of o.children)visit(ch,detail);
  }
  for(const child of owner.children)visit(child);
  const firstDetail=objects.length;objects.push(...detailObjects);
  for(const [objectIndex,o] of objects.entries()){
    const m=o.material,key=[m.side,m.transparent,o.castShadow].join(':'),g=o.geometry,pos=g.attributes.position,norm=g.attributes.normal,vc=m.vertexColors&&g.attributes.color;
    if(!groups.has(key))groups.set(key,{m,shadow:o.castShadow,p:[],n:[],index:[],color:[],finish:[],glow:[]});
    const dst=groups.get(key),count=g.index?.count??pos.count,em=m.emissive.clone().multiplyScalar(m.emissiveIntensity);
    if(objectIndex>=firstDetail&&dst.coarse===undefined)dst.coarse=dst.index.length;
    const element=j=>g.index?g.index.getX(j):j;
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
      if(o.isInstancedMesh)o.getMatrixAt(i,single);else single.identity();
      transform.multiplyMatrices(inverse,o.matrixWorld).multiply(single);normalMatrix.getNormalMatrix(transform);
      const reused=g.index&&!m.flatShading?new Int32Array(pos.count).fill(-1):null;
      for(let j=0;j<count;j+=3){
        if(m.flatShading){
          a.fromBufferAttribute(pos,element(j));b.fromBufferAttribute(pos,element(j+1));c.fromBufferAttribute(pos,element(j+2));
          flat.crossVectors(b.sub(a),c.sub(a)).normalize().applyNormalMatrix(normalMatrix);
        }
        for(let k=0;k<3;k++){
          const index=element(j+k);
          if(reused&&reused[index]>=0){dst.index.push(reused[index]);continue;}
          const next=dst.p.length/3;dst.index.push(next);if(reused)reused[index]=next;
          p.fromBufferAttribute(pos,index).applyMatrix4(transform);
          if(m.flatShading)n.copy(flat);else n.fromBufferAttribute(norm,index).applyNormalMatrix(normalMatrix);
          color.copy(m.color);if(vc){color.r*=vc.getX(index);color.g*=vc.getY(index);color.b*=vc.getZ(index);}
          dst.p.push(p.x,p.y,p.z);dst.n.push(n.x,n.y,n.z);dst.color.push(color.r,color.g,color.b);
          dst.finish.push(m.metalness,m.roughness,stones.has(m)?1:0);dst.glow.push(em.r,em.g,em.b);
        }
      }
    }
    o.removeFromParent();
  }
  const materials=[];
  for(const v of groups.values()){
    const g=own(new T.BufferGeometry());
    g.setIndex(v.index);g.setAttribute('position',new T.Float32BufferAttribute(v.p,3));
    g.setAttribute('normal',new T.Int16BufferAttribute(v.n.map(n=>Math.round(32767*n)),3,true));
    for(const [name,values] of [['color',v.color],['archiveFinish',v.finish],['archiveGlow',v.glow]]){
      // Preserve HDR emission if a future material exceeds the existing palette.
      const a=values.some(x=>x>1||x<0)?new T.Float32BufferAttribute(values,3):new T.Uint16BufferAttribute(values.map(x=>Math.round(65535*x)),3,true);
      g.setAttribute(name,a);
    }
    g.computeBoundingSphere();g.computeBoundingBox();
    if(v.coarse!==undefined)lod.ranges.push({geometry:g,coarse:v.coarse,full:v.index.length});
    const m=own(new T.MeshStandardMaterial({vertexColors:true,metalness:1,roughness:1,side:v.m.side,transparent:v.m.transparent,depthWrite:v.m.depthWrite}));
    m.onBeforeCompile=s=>{
      s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
        attribute vec3 archiveFinish;attribute vec3 archiveGlow;varying vec3 finish;varying vec3 glow;varying vec3 archiveStone;`)
        .replace('#include <begin_vertex>','#include <begin_vertex>\nfinish=archiveFinish;glow=archiveGlow;archiveStone=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 finish;varying vec3 glow;varying vec3 archiveStone;')
        .replace('#include <color_fragment>',`#include <color_fragment>
          if(finish.z>.5){vec3 p=archiveStone*.039;float stria=p.y*.29+p.x*.18+p.z*.13+1.2*sin(p.z*.17+.45*sin(p.x*.48))+.24*sin(p.y*1.1+p.x*.48);
            float vein=pow(.5+.5*cos(stria),27.);diffuseColor.rgb*=vec3(1.-.15*vein,1.-.17*vein,1.-.09*vein)*(.98+.022*sin(dot(p,vec3(1.4,2.7,1.91))));}`)
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=finish.y;')
        .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=finish.x;')
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glow;');
    };
    const draw=new T.Mesh(g,m);draw.castShadow=v.shadow;draw.receiveShadow=true;draw.matrixAutoUpdate=false;owner.add(draw);materials.push(m);
  }
  return materials;
}
