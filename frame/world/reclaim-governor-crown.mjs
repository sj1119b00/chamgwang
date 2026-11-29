// Only the overhead voussoirs may withdraw. The imposts, lamps and columns stay in the street.
const D=.58,UP=Math.sqrt(1-D*D);
export function governorCrown(T,parent,brick,material,center,scale,stone,sandstone){
  const rig=new T.Group();rig.name='Governor arch crown';parent.add(rig);
  const blocks=new T.InstancedMesh(brick,material,11);
  blocks.name='Governor arch / vault stones';blocks.castShadow=blocks.receiveShadow=true;
  blocks.userData.dynamicActorDepth=true;rig.add(blocks);
  const a=new T.Vector3(),b=new T.Vector3(),up=new T.Vector3(0,1,0),dir=new T.Vector3();
  const pose=new T.Object3D(),world=new T.Matrix4(),inverse=[],radius=119*scale;
  const focus={value:new T.Vector4()},ray=new T.Ray(),localRay=new T.Ray(),axis=new T.Vector3(0,D,UP);
  const tint=new T.Color();
  parent.updateWorldMatrix(true,false);
  for(let i=0;i<11;i++){
    const start=i*Math.PI/11,end=(i+1)*Math.PI/11;
    a.set(center.x+Math.cos(start)*radius,center.y+127*scale+Math.sin(start)*radius,center.z);
    b.set(center.x+Math.cos(end)*radius,center.y+127*scale+Math.sin(end)*radius,center.z);
    dir.subVectors(b,a);const len=dir.length();
    pose.position.copy(a).lerp(b,.5);pose.scale.set(41*scale,len,71*scale);
    pose.quaternion.setFromUnitVectors(up,dir.divideScalar(len));pose.updateMatrix();
    blocks.setMatrixAt(i,pose.matrix);blocks.setColorAt(i,tint.copy(i%3?stone:sandstone));
    inverse.push(world.multiplyMatrices(parent.matrixWorld,pose.matrix).clone().invert());
  }
  blocks.computeBoundingBox();blocks.computeBoundingSphere();brick.computeBoundingBox();
  const bounds=blocks.boundingBox.clone().applyMatrix4(parent.matrixWorld);
  const lo=bounds.min,hi=bounds.max,eyeBottom=UP*lo.y-D*hi.z,eyeTop=UP*hi.y-D*lo.z;
  const baseCompile=material.onBeforeCompile;
  material.onBeforeCompile=function(shader,renderer){
    baseCompile.call(this,shader,renderer);
    shader.uniforms.governorHero=focus;
    shader.vertexShader='varying vec3 crownPosition;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      crownPosition=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>`);
    shader.fragmentShader='varying vec3 crownPosition; uniform vec4 governorHero;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      if(governorHero.w>.5){
        vec3 d=crownPosition-governorHero.xyz;
        float front=dot(d.yz,vec2(.58,.8146165)),rise=dot(d.yz,vec2(.8146165,-.58));
        float edge=length(vec2(d.x/74.,(rise-72.)/115.));
        if(front>10. && edge<1.){
          float grid=fract(dot(mod(floor(gl_FragCoord.xy),vec2(4.)),vec2(.25,.4375)));
          if(grid+.025>smoothstep(.66,1.,edge))discard;
        }
      }`);
  };
  function hits(x,y,z){
    const screen=UP*y-D*z;
    if(x<lo.x-31||x>hi.x+31||screen>eyeTop+8||screen+150<eyeBottom||z>hi.z+5)return false;
    // Real camera rays from the feet, torso and head are tested in each rotated block's own box.
    for(const dx of [-24,0,24])for(const h of [14,55,98,151]){
      ray.origin.set(x+dx,y+h,z);ray.direction.copy(axis);
      for(const matrix of inverse){
        localRay.copy(ray).applyMatrix4(matrix);
        if(localRay.intersectsBox(brick.boundingBox))return true;
      }
    }
    return false;
  }
  return {update(hero,height){
    const show=!!hero&&hits(hero.x,height,hero.gy/D);
    blocks.userData.skipActorDepth=show;
    if(show)focus.value.set(hero.x,height,hero.gy/D,1);else focus.value.w=0;
  },dispose(){blocks.dispose();rig.removeFromParent();}};
}
