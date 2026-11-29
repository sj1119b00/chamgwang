import {herbariumCanopy} from './herbarium-canopy.mjs';

// A scanned specimen supplies physical bark and branching, windblown leaf sprays and bank ferns.
export function createRainforest(T,root,ground,trees,understory,Loader,rootMeshes=[],herbarium,fernBed=ground){
  const D=.58,own=new Set(),textures=new Set(),instances=[],pose=new T.Object3D(),sway={value:0};
  const nearFoot={value:new T.Vector4(0,0,0,0)};
  const asset=id=>new URL('../../assets/campaign/world/daintree/'+id,import.meta.url).href;
  const v=(x,y,z)=>new T.Vector3(x,y,z),keep=o=>(own.add(o),o);
  const woody=[];
  const bank=herbarium&&herbariumCanopy(T,root,herbarium.landing);
  let disposed=false,lastDensity=0;
  const ready=Promise.all([new Loader().loadAsync(asset('canopy.glb')),new T.TextureLoader().loadAsync(asset('broadleaf.webp')),
    new Loader().loadAsync(asset('canopy-distance.glb'))]).then(([{scene},leafMap,distant])=>{
    textures.add(leafMap);leafMap.colorSpace=T.SRGBColorSpace;leafMap.anisotropy=4;
    scene.traverse(n=>{if(n.geometry)own.add(n.geometry);if(n.material){own.add(n.material);for(const a of Object.values(n.material))if(a?.isTexture)textures.add(a);}});
    distant.scene.traverse(n=>{if(n.isMesh){own.add(n.geometry);own.add(n.material);}});
    const trunk=distant.scene.getObjectByName('Trunk').geometry,branches=distant.scene.getObjectByName('Branches').geometry;
    if(disposed){release();return;}
    const bounds=new T.Box3().setFromObject(scene),size=bounds.getSize(v(0,0,0));
    scene.updateMatrixWorld(true);

    const canopyMat=keep(new T.MeshStandardMaterial({map:leafMap,side:T.DoubleSide,alphaTest:.51,roughness:.86,color:0x8d9c8c}));
    canopyMat.onBeforeCompile=shader=>{
      shader.uniforms.gust=sway;shader.vertexShader='uniform float gust;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float bend=sin(gust*.82+instanceMatrix[3].x*.003+instanceMatrix[3].z*.002);
        transformed.x+=position.y*.047*bend;transformed.z+=position.y*.038*sin(gust*1.17+bend);`);
    };
    const leaves=keep(new T.PlaneGeometry(1,1,2,2));
    const vertices=leaves.attributes.position;
    for(let i=0;i<vertices.count;i++){
      const x=vertices.getX(i),y=vertices.getY(i)+.5;
      vertices.setXYZ(i,x,y,.20*y*y-.16*x*x);
    }
    leaves.computeVertexNormals();
    const under=[];
    for(const [x,gy,r,seed] of understory){
      for(let j=0;j<17;j++){
        const a=j*2.39996+seed,rr=r*Math.sqrt(j/17)*.48;
        const px=x+Math.cos(a)*rr,pz=gy/D+Math.sin(a)*rr;
        const size=r*(.28+(j*7%9)*.045),tilt=.68+(j%4)*.13;
        const soil=fernBed(px,pz*D);
        if(soil==null)continue;
        pose.position.set(px,soil-4,pz);
        pose.rotation.set(0,a,0);pose.rotateX(tilt);pose.scale.set(size*.72,size,size);pose.updateMatrix();
        under.push(pose.matrix.clone());
      }
    }
    if(under.length){
      const fernMat=keep(canopyMat.clone());
      fernMat.onBeforeCompile=shader=>{
        canopyMat.onBeforeCompile(shader);shader.uniforms.fernFoot=nearFoot;
        shader.vertexShader='uniform vec4 fernFoot;\n'+shader.vertexShader;
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
          vec3 stem=instanceMatrix[3].xyz;vec2 away=stem.xz-fernFoot.xz;
          float d=length(away);
          float touch=fernFoot.w*(1.-smoothstep(18.,95.,d))*(1.-smoothstep(43.,112.,abs(stem.y-fernFoot.y)));
          vec3 bendWorld=vec3(away.x,-.24*max(1.,d),away.y)/max(9.,d)*touch*31.*position.y*position.y;
          vec3 axisX=instanceMatrix[0].xyz,axisY=instanceMatrix[1].xyz,axisZ=instanceMatrix[2].xyz;
          transformed+=vec3(dot(bendWorld,axisX)/max(.001,dot(axisX,axisX)),
                            dot(bendWorld,axisY)/max(.001,dot(axisY,axisY)),
                            dot(bendWorld,axisZ)/max(.001,dot(axisZ,axisZ)));
          #include <project_vertex>`);
      };
      // A grove on the far side of the region must leave the shadow and reflection passes too.
      const groves=new Map();
      for(const m of under){
        const k=Math.floor(m.elements[12]/1250)+','+Math.floor(m.elements[14]/1250);
        if(!groves.has(k))groves.set(k,[]);
        groves.get(k).push(m);
      }
      for(const cards of groves.values()){
        const ferns=new T.InstancedMesh(leaves,fernMat,cards.length);
        ferns.name='Daintree · understory ferns';ferns.userData.ignoreActorDepth=true;
        cards.forEach((m,i)=>ferns.setMatrixAt(i,m));ferns.computeBoundingSphere();
        ferns.castShadow=ferns.receiveShadow=true;root.add(ferns);instances.push(ferns);
      }
    }
    scene.traverse(node=>{
      if(!node.isMesh)return;
      if(!/leaves|branches/i.test(node.material.name))for(const m of rootMeshes)m.material=node.material;
      if(node.material.name.includes('leaves')){
        node.material.side=T.DoubleSide;
        node.material.onBeforeCompile=shader=>{
          shader.uniforms.windTime=sway;shader.vertexShader='uniform float windTime;\n'+shader.vertexShader;
          shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
            transformed.x += .025*sin(windTime*.91+position.x*2.+position.z)*smoothstep(.8,3.7,position.y);`);
        };
      }
      for(const tree of trees){
        const [x,gy,height,angle]=tree,atDesk=bank&&tree===herbarium.tree;
        const s=height/size.y,z=gy/D;
        if(node.material.name.includes('branches')){
          // Place real leaf sprays at sampled junctions of the scanned crown.
          const branch=node.geometry.attributes.position,sprays=[];
          const localPoint=new T.Vector3();
          for(let i=0;i<260;i++){
            const idx=(i*4583+31)%branch.count;
            localPoint.fromBufferAttribute(branch,idx).applyMatrix4(node.matrixWorld);
            if(localPoint.y<bounds.min.y+size.y*.47)continue;
            const cs=Math.cos(angle),sn=Math.sin(angle);
            const px=x+(localPoint.x*cs+localPoint.z*sn)*s,pz=z+(localPoint.z*cs-localPoint.x*sn)*s;
            const y=ground(x,gy)+(localPoint.y-bounds.min.y)*s-9;
            pose.position.set(px,y,pz);
            pose.rotation.set((i%3)*.27+.29,angle+i*2.3999,Math.sin(i*1.77)*.72);
            const span=height*(.14+((i*17)%27)/180);
            pose.scale.set(span*.94,span,span);pose.updateMatrix();sprays.push(pose.matrix.clone());
          }
          const crown=new T.InstancedMesh(leaves,canopyMat,sprays.length);
          sprays.forEach((m,j)=>crown.setMatrixAt(j,m));
          crown.computeBoundingSphere();crown.castShadow=crown.receiveShadow=true;root.add(crown);instances.push(crown);
          if(atDesk)bank.register(crown,'windblown leaf sprays');
        }
        const obj=node.clone();obj.matrixAutoUpdate=false;
        pose.position.set(x,ground(x,gy)-bounds.min.y*s-9,z);pose.rotation.set(0,angle,0);pose.scale.set(s,s,s);
        pose.updateMatrix();obj.matrix.multiplyMatrices(pose.matrix,node.matrixWorld);
        obj.castShadow=obj.receiveShadow=true;root.add(obj);
        if(atDesk)bank.register(obj,node.material.name);
        if(!node.material.name.includes('leaves'))woody.push({obj,near:node.geometry,
          far:node.material.name.includes('branches')?branches:trunk,span:height*.84,small:false});
      }
    });
  });
  function release(){for(const o of own)o.dispose();for(const t of textures)t.dispose();own.clear();textures.clear();}
  return {ready,update(time,x,y,z,pixels){
    sway.value=time;
    if(pixels>0&&pixels!==lastDensity){
      lastDensity=pixels;
      for(const part of woody){
        const size=part.span*pixels;
        if(size<(part.small?284:253))part.small=true;else if(size>=284)part.small=false;
        part.obj.geometry=part.small?part.far:part.near;
      }
    }
    if(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z))nearFoot.value.set(x,y,z,1);
    else nearFoot.value.w=0;
    bank?.update(x,y,z);
  },dispose(){disposed=true;bank?.dispose();instances.forEach(o=>o.dispose());release();}};
}

export function rosetteBlade(T){
  const blade=new T.PlaneGeometry(1,1,4,10),a=blade.attributes.position,colors=[];
  for(let i=0;i<a.count;i++){
    const x=a.getX(i)*2,u=a.getY(i)+.5,w=.135*Math.pow(Math.max(0,Math.sin(u*Math.PI)),.69)+.012*(1-u);
    a.setXYZ(i,x*w,.11+.72*u-.51*u*u+.10*(1-Math.abs(x))*Math.sin(u*Math.PI),.40*u+.51*u*u+.04*x*x);
    const light=.46+.28*Math.sin(u*Math.PI)+.19*(1-Math.abs(x))+.10*Math.sin(u*29+x);
    colors.push(light*.93,light,light*.82);
  }
  blade.setAttribute('color',new T.Float32BufferAttribute(colors,3));blade.computeVertexNormals();
  return blade;
}
