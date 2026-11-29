// The two asymmetrical figs and the three surviving gate bays share one baked stone/bark atlas.
const D=.58,UP=Math.sqrt(1-D*D),UNIT=64;
const ASSET=new URL('../../assets/campaign/world/daintree/reclaim-headworks.glb',import.meta.url).href;

// Bake a coarse front-depth lookup from the source silhouette once. This accounts for
// the actual openings underneath roots and between branches even on the depth-only pass.
function frontDepth(T,geometry,matrix){
  const pos=geometry.attributes.position,indices=geometry.index;
  const gridStep=29,projected=new Float32Array(pos.count*3),p=new T.Vector3();
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(matrix);
    const h=UP*p.y-D*p.z,d=D*p.y+UP*p.z,k=i*3;
    projected[k]=p.x;projected[k+1]=h;projected[k+2]=d;
    left=Math.min(left,p.x);right=Math.max(right,p.x);bottom=Math.min(bottom,h);top=Math.max(top,h);
  }
  const cols=Math.ceil((right-left)/gridStep)+1,rows=Math.ceil((top-bottom)/gridStep)+1;
  const depth=new Float32Array(cols*rows);depth.fill(-Infinity);
  for(let i=0;i<indices.count;i+=3){
    const a=3*indices.getX(i),b=3*indices.getX(i+1),c=3*indices.getX(i+2);
    const ax=(projected[a]-left)/gridStep,ay=(projected[a+1]-bottom)/gridStep;
    const bx=(projected[b]-left)/gridStep,by=(projected[b+1]-bottom)/gridStep;
    const cx=(projected[c]-left)/gridStep,cy=(projected[c+1]-bottom)/gridStep;
    const area=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if(Math.abs(area)<1e-6)continue;
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5));
    const x1=Math.min(cols-1,Math.floor(Math.max(ax,bx,cx)-.5)),y1=Math.min(rows-1,Math.floor(Math.max(ay,by,cy)-.5));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const k=(by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy);
      const u=k/area,v=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/area;
      if(u<0||v<0||u+v>1)continue;
      const d=u*projected[a+2]+v*projected[b+2]+(1-u-v)*projected[c+2];
      const j=y*cols+x;if(d>depth[j])depth[j]=d;
    }
  }
  return function overlapsPlayer(x,h,z){
    const py=UP*h-D*z,front=D*h+UP*z;
    const x0=Math.max(0,Math.floor((x-left-54)/gridStep)),x1=Math.min(cols-1,Math.ceil((x-left+54)/gridStep));
    const y0=Math.max(0,Math.floor((py-bottom-20)/gridStep)),y1=Math.min(rows-1,Math.ceil((py-bottom+161)/gridStep));
    for(let yy=y0;yy<=y1;yy++)for(let xx=x0;xx<=x1;xx++){
      if(depth[yy*cols+xx]>front+26)return true;
    }
    return false;
  };
}

export function reclaimHeadworks(T,map,terrain,Loader){
  const root=new T.Group();root.name='Daintree · strangler figs and spillway headworks';
  const origin=terrain.origin,batches=[],figs=[],focus={value:new T.Vector4(0,0,0,0)};
  let model=null,treeMaterial=null,disposed=false,density=0;
  const ground=(x,gy)=>terrain.height(origin.x+x,origin.y+gy);
  function setDetail(batch){
    const pixels=batch.span*density,limit=batch.threshold;
    const far=batch.far?pixels<limit*1.11:pixels<limit*.90;
    batch.far=far;batch.object.geometry=far?batch.lo:batch.hi;
  }
  function releaseModel(){
    if(!model)return;
    const geometries=new Set(),materials=new Set(),textures=new Set(),images=new Set();
    model.traverse(n=>{if(n.geometry)geometries.add(n.geometry);if(n.material)materials.add(n.material);});
    for(const m of materials)for(const value of Object.values(m))if(value?.isTexture){textures.add(value);images.add(value.image);}
    for(const g of geometries)g.dispose();for(const m of materials)m.dispose();
    for(const t of textures)t.dispose();for(const i of images)i?.close?.();
    model=null;
  }
  const ready=new Loader().loadAsync(ASSET).then(({scene})=>{
    model=scene;if(disposed){releaseModel();return;}
    treeMaterial=scene.getObjectByName('GateFig').material.clone();
    treeMaterial.onBeforeCompile=shader=>{
      shader.uniforms.headworksHero=focus;
      shader.vertexShader='varying vec3 vHeadworksWorld;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        vHeadworksWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        #include <project_vertex>`);
      shader.fragmentShader='uniform vec4 headworksHero; varying vec3 vHeadworksWorld;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
        #include <alphatest_fragment>
        if(headworksHero.w>.5){
          vec3 r=vHeadworksWorld-headworksHero.xyz;
          float towards=dot(r.yz,vec2(.58,.8146165));
          float rise=dot(r.yz,vec2(.8146165,-.58));
          float radius=length(vec2(r.x/77.,(rise-69.)/122.));
          if(towards>18. && radius<1.){
            float pattern=fract(dot(mod(floor(gl_FragCoord.xy),vec2(4.)),vec2(.25,.4375)));
            if(pattern>smoothstep(.65,1.,radius))discard;
          }
        }`);
    };
    const pose=new T.Object3D(),size=new T.Vector3(),box=new T.Box3();
    // x, game y, absolute elevation, world units per metre, yaw. Both figs grow
    // away from the wheel and gully approach with only their boughs above paving.
    function batch(name,placements,threshold,botanical=false){
      const hi=scene.getObjectByName(name),lo=scene.getObjectByName(name+'Distant');
      hi.geometry.computeBoundingBox();lo.geometry.computeBoundingBox();
      const envelope=hi.geometry.boundingBox.clone().union(lo.geometry.boundingBox);
      const object=new T.InstancedMesh(hi.geometry,botanical?treeMaterial:hi.material,placements.length);
      object.name=name;object.castShadow=object.receiveShadow=true;object.boundingBox=new T.Box3();
      object.userData.dynamicActorDepth=botanical;
      let span=0;
      for(const [i,[x,gy,h,s,yaw,vertical=s]] of placements.entries()){
        pose.position.set(origin.x+x,h,(origin.y+gy)/D);pose.rotation.set(0,yaw,0);pose.scale.set(s,vertical,s);pose.updateMatrix();
        object.setMatrixAt(i,pose.matrix);box.copy(envelope).applyMatrix4(pose.matrix);object.boundingBox.union(box);
        box.getSize(size);span=Math.max(span,size.x,UP*size.y+D*size.z);
        if(botanical)figs.push({object,overlaps:frontDepth(T,hi.geometry,pose.matrix)});
      }
      object.boundingSphere=object.boundingBox.getBoundingSphere(new T.Sphere());
      const row={object,hi:hi.geometry,lo:lo.geometry,span,threshold,far:false};
      batches.push(row);if(density>0)setDetail(row);root.add(object);
    }
    batch('GateFig',[[-1130,-430,ground(-1130,-430)-8,UNIT,.035]],242,true);
    batch('BankBough',[[-1780,460,ground(-1780,460)-7,86,.16,117]],295,true);
    const piers=[],crests=[];
    for(const [i,x] of [375,646,915,1165].entries())piers.push([x,-816,40+6*i,UNIT,0]);
    for(const [i,x] of [500,770,1040].entries())crests.push([x,-861,42+8*i,UNIT,0]);
    batch('CutwaterPier',piers,109);batch('SluiceCrest',crests,95);
  });
  return {root,ready,update(dt,t,pxPerWorldUnit){
    if(Number.isFinite(pxPerWorldUnit)&&pxPerWorldUnit>0&&density!==pxPerWorldUnit){
      density=pxPerWorldUnit;for(const batch of batches)setDetail(batch);
    }
    const p=typeof pl==='undefined'?null:pl;
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.gy)){
      focus.value.w=0;for(const f of figs)f.object.userData.skipActorDepth=false;return;
    }
    const h=map.walkSurface?.height(p.x,p.gy)??terrain.height(p.x,p.gy),z=p.gy/D;
    let cover=false;
    for(const f of figs){
      const masks=f.overlaps(p.x,h,z);f.object.userData.skipActorDepth=masks;cover||=masks;
    }
    focus.value.set(p.x,h,z,cover?1:0);
  },dispose(){
    if(disposed)return;disposed=true;
    for(const b of batches)b.object.dispose();
    treeMaterial?.dispose();releaseModel();root.clear();batches.length=figs.length=0;
  }};
}
