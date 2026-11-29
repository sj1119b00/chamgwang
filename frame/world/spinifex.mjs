// Folded, sun-bleached leaf blades on the dry shoulders of the Pilbara roads.
// Runners and the young center shoots stay low around the outside of each hummock.
const STANDS = [
  [[-850,-120],[-990,-172],[-1050,-302],[-1150,-393]],
  [[670,-423],[800,-523],[906,-730],[1095,-839]],
  [[-2480,-1258],[-2330,-1340],[-2225,-1470]],
  [[-2970,-2220],[-3160,-2310],[-3320,-2560]],
  [[1270,-2440],[1430,-2480],[1710,-2610]],
  [[-715,-3230],[-780,-3430],[-850,-3620]],
  [[2280,-4070],[2475,-4210],[2670,-4260]],
  [[540,-5950],[720,-6100],[830,-6220]]
];

function hummock(T) {
  const p=[], rgb=[], faces=[];
  const colors = ['#574d2f','#857747','#aa955b','#c4af73','#a7a071'].map(c=>new T.Color(c));
  function v(x,y,z,c) { p.push(x,y,z);rgb.push(c.r,c.g,c.b);return p.length/3-1; }
  for(let i=0;i<25;i++){
    const a=i*2.399963, ca=Math.cos(a),sa=Math.sin(a);
    const r=.16+.46*((i*19%23)/23);
    const h=.46+.54*((i*17%19)/19)+(1-r)*.16;
    const lean=.15+(i%7)*.095, w=.060+(i%4)*.008;
    const tone=colors[1+i%3],base=colors[0],tip=colors[3+(i%2)];
    const x=ca*r,z=sa*r;
    const a0=v(x+sa*w,0,z-ca*w,base), b0=v(x-sa*w,0,z+ca*w,base);
    const a1=v(x+ca*lean*.28+sa*w*.64,h*.61,z+sa*lean*.28-ca*w*.64,tone);
    const b1=v(x+ca*lean*.28-sa*w*.64,h*.61,z+sa*lean*.28+ca*w*.64,tone);
    const ridge=v(x+ca*(lean*.28+.048),h*.65,z+sa*(lean*.28+.048),tip);
    const end=v(x+ca*lean,h,z+sa*lean,tip);
    faces.push(a0,b0,ridge,b0,b1,ridge,a1,a0,ridge,a1,ridge,end,ridge,b1,end);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

export function createSpinifex(T,parent,origin,ground) {
  const geometry=hummock(T),wind={value:0};
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.97});
  material.onBeforeCompile = shader => {
    shader.uniforms.gust=wind;
    shader.vertexShader='uniform float gust;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float wave = gust*1.22 + dot(instanceMatrix[3].xz,vec2(0.0031,0.002));
      transformed.x += position.y*position.y*(0.067*sin(wave) + 0.023*sin(wave*2.35));
      transformed.z += position.y*position.y*0.025*cos(wave*1.08);
    `);
  };
  const pose=new T.Object3D(), patches=[];
  // Paired and triplet hummocks follow dry creek banks; leave every road center clear.
  for(const anchors of STANDS){
    const instances=new T.InstancedMesh(geometry,material,anchors.length*4);
    instances.name='Spinifex on dry creek bank';
    for(const [i,[ax,ay]] of anchors.entries()){
      for(let j=0;j<4;j++){
        const angle=(j*2.3999+i)*1.1, rad=j*18;
        const wx=origin.x+ax+Math.cos(angle)*rad, gy=origin.y+ay+Math.sin(angle)*rad*.58;
        const scale=14+(i*7+j*9)%16;
        pose.position.set(wx,ground(wx,gy)-1.5,gy/.58);
        pose.rotation.y=angle;
        pose.scale.set(scale,scale*.84,scale);
        pose.updateMatrix();
        instances.setMatrixAt(i*4+j,pose.matrix);
      }
    }
    instances.receiveShadow=true;
    instances.computeBoundingSphere();
    parent.add(instances);
    patches.push(instances);
  }
  return {
    update(t){wind.value=t;},
    dispose(){for(const p of patches)p.dispose();geometry.dispose();material.dispose();}
  };
}
