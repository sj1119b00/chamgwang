// Ground-following tyre impressions. Beziers through the survey marks give the outer tyre
// a longer turning radius. Broken tread and faded edges leave the native soil visible.
export function createTracks(T,map,terrain){
  const root=new T.Group();root.name='Vehicle approaches';
  const O=terrain.origin,pos=[],uv=[],colors=[],indices=[];
  const rows=map.regional.design.haulTracks||[];
  for(const [id,row] of rows.entries()){
    const path=new T.CatmullRomCurve3(row.points.map(([x,y])=>new T.Vector3(x,0,y/.58)));
    const length=path.getLength(),steps=Math.ceil(length/25);
    for(const side of [-1,1]){
      const first=pos.length/3;
      for(let i=0;i<=steps;i++){
        const t=i/steps,p=path.getPointAt(t),d=path.getTangentAt(t);
        const shift=side*row.width*.5,wear=Math.min(1,t*14,(1-t)*14);
        const shade=.91+.075*Math.sin(i*.36+side*.8+id),fade=wear*(.61+.29*Math.sin(t*19+side*.72)**2);
        for(const edge of [-1,1]){
          const dist=shift+edge*row.tread*.5;
          const x=O.x+p.x-d.z*dist,y=O.y+(p.z+d.x*dist)*.58;
          pos.push(x,terrain.height(x,y)+1.6,y/.58);uv.push((edge+1)*.5,t*length/76);
          colors.push(shade,shade,shade,fade);
        }
        if(i){const a=first+(i-1)*2;indices.push(a,a+1,a+2,a+2,a+1,a+3);}
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const w=96,h=256,bytes=new Uint8Array(w*h*4);
  let state=91273;
  const grain=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=(i+.5)/w-.5,v=j/h,noise=grain();
    const along=(v*7+Math.abs(u)*1.48+(u<0?.28:0))%1;
    const edge=Math.max(0,Math.min(1,(.5-Math.abs(u))/.15));
    const groove=along>.21&&along<.62&&Math.abs(u)>.044;
    const ridge=along>=.62&&along<.73&&Math.abs(u)>.044;
    const at=(j*w+i)*4;
    const color=groove?[102,76,56]:ridge?[215,182,144]:[145,115,88];
    for(let c=0;c<3;c++)bytes[at+c]=color[c]*(.91+noise*.11);
    bytes[at+3]=255*edge*(groove?.47:ridge?.35:.12)*(.44+.56*noise);
  }
  const tex=new T.DataTexture(bytes,w,h);
  tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  const mat=new T.MeshStandardMaterial({map:tex,transparent:true,vertexColors:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,roughness:1,side:T.DoubleSide});
  const floor=new T.Mesh(geometry,mat);floor.receiveShadow=true;root.add(floor);
  return {root,update(){},dispose(){geometry.dispose();mat.dispose();tex.dispose();}};
}
