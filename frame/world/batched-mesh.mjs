// Bake static parts into spatial batches so the game camera can cull an entire bay at a time.
export function masonry(T,root){
  const batches=new Map(),built=[];
  function face(mat,points,uv){
    const [x,,z]=points[0],key=mat.id+':'+Math.floor(x/2200)+','+Math.floor(z/2200);
    if(!batches.has(key))batches.set(key,{mat,p:[],uv:[]});
    const row=batches.get(key);
    for(let i=1;i<points.length-1;i++)for(const j of [0,i,i+1]){
      row.p.push(...points[j]);row.uv.push(...(uv?.[j]??[points[j][0]/490,points[j][2]/490]));
    }
  }
  function bar(mat,a,b,width,depth=width,sides=4){
    const A=new T.Vector3(...a),B=new T.Vector3(...b),axis=B.clone().sub(A).normalize();
    const across=new T.Vector3().crossVectors(axis,Math.abs(axis.y)>.9?new T.Vector3(0,0,1):new T.Vector3(0,1,0)).normalize();
    const up=new T.Vector3().crossVectors(across,axis).normalize();
    const pts=[];
    for(let i=0;i<sides;i++){
      const rad=(i+.5)*2*Math.PI/sides,f=sides===4?Math.SQRT1_2:.5;
      pts.push(across.clone().multiplyScalar(Math.cos(rad)*width*f).addScaledVector(up,Math.sin(rad)*depth*f));
    }
    for(let i=0;i<sides;i++){
      const c=pts[i],d=pts[(i+1)%sides];
      face(mat,[A.clone().add(c).toArray(),A.clone().add(d).toArray(),B.clone().add(d).toArray(),B.clone().add(c).toArray()]);
    }
    face(mat,pts.map(p=>A.clone().add(p).toArray()));face(mat,pts.map(p=>B.clone().add(p).toArray()).reverse());
  }
  function finish(){
    for(const {mat,p,uv} of batches.values()){
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();geo.computeBoundingSphere();
      const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;root.add(m);built.push(geo);
    }
    batches.clear();
  }
  return {face,bar,finish,dispose(){built.forEach(g=>g.dispose());}};
}
