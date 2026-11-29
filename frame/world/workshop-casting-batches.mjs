import {paletteShader} from './workshop-palette.mjs';

// Each independently articulated casting tool remains a movable object. Its
// static faces share a draw even where the mechanic used different prototypes.
export function batchCastingTools(T,anchors,separate,own){
  const standard=own(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}));
  standard.name='Cast iron and refractory finishes';standard.onBeforeCompile=paletteShader;
  const anchorSet=new Set(anchors);
  const p=new T.Vector3(),n=new T.Vector3(),c=new T.Color(),normal=new T.Matrix3(),inst=new T.Matrix4(),matrix=new T.Matrix4();
  for(const anchor of anchors){
    const pos=[],norm=[],colors=[],finish=[],emission=[],sources=[];
    function visit(node,parentMatrix){
      if(anchorSet.has(node)||separate.has(node))return;
      node.updateMatrix();const local=parentMatrix.clone().multiply(node.matrix);
      if(node.isMesh){
        const {geometry:g,material:m}=node;
        if(!m.isMeshStandardMaterial||m.map||m.transparent||Array.isArray(m))return;
        const positions=g.attributes.position,normals=g.attributes.normal;
        const enc=g.attributes.workshopFinish,light=g.attributes.workshopEmission,vc=g.attributes.color;
        for(let i=0;i<(node.isInstancedMesh?node.count:1);i++){
          matrix.copy(local);
          if(node.isInstancedMesh){node.getMatrixAt(i,inst);matrix.multiply(inst);}
          normal.getNormalMatrix(matrix);
          c.copy(m.color);
          if(node.instanceColor)c.fromBufferAttribute(node.instanceColor,i);
          const rough=enc?enc.getX(i):m.roughness,metal=enc?enc.getY(i):m.metalness;
          const glow=light?[light.getX(i),light.getY(i),light.getZ(i)]:m.emissive.toArray().map(v=>v*m.emissiveIntensity);
          const length=g.index?.count??positions.count;
          for(let j=0;j<length;j++){
            const index=g.index?g.index.getX(j):j;
            p.fromBufferAttribute(positions,index).applyMatrix4(matrix);
            n.fromBufferAttribute(normals,index).applyNormalMatrix(normal);
            pos.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);
            colors.push(c.r*(vc?vc.getX(index):1),c.g*(vc?vc.getY(index):1),c.b*(vc?vc.getZ(index):1));
            finish.push(rough,metal);emission.push(...glow);
          }
        }
        sources.push(node);
      }
      for(const child of node.children)visit(child,local);
    }
    for(const child of anchor.children)visit(child,new T.Matrix4());
    if(!sources.length)continue;
    const g=own(new T.BufferGeometry());
    for(const [name,array,size] of [['position',pos,3],['normal',norm,3],['color',colors,3],['workshopFinish',finish,2],['workshopEmission',emission,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(array,size));
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,standard);mesh.castShadow=mesh.receiveShadow=true;mesh.name='Baked '+(anchor.name||'machine parts');
    for(const node of sources)node.removeFromParent();
    anchor.add(mesh);
  }
}
