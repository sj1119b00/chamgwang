// The original bank tree grows in front of the herbarium. Its surveyed landing supplies the area
// where a leaned or moving character needs a clear window through the trunk and wind-blown sprays.
export function herbariumCanopy(T,root,landing){
  const uniform={value:new T.Vector4()},world=new T.Vector3(),materials=[],pieces=[];
  const D=.58;
  function patch(shader,depth){
    shader.uniforms.herbariumActor=uniform;
    shader.vertexShader='varying vec4 herbariumPosition;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec4 bankVertex=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        bankVertex=instanceMatrix*bankVertex;
      #endif
      herbariumPosition=vec4((modelMatrix*bankVertex).xyz,viewMatrix[1][2]);
      #include <project_vertex>`);
    shader.fragmentShader='varying vec4 herbariumPosition; uniform vec4 herbariumActor;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      if(herbariumActor.w>.5 && herbariumPosition.w>.30){
        vec3 d=herbariumPosition.xyz-herbariumActor.xyz;
        float forward=dot(d.yz,vec2(.58,.8146165));
        float up=dot(d.yz,vec2(.8146165,-.58));
        float edge=length(vec2(d.x/91.,(up-73.)/137.));
        if(forward>12. && edge<1.){
          ${depth?'if(edge<.96)discard;':`
            float pattern=fract(dot(mod(floor(gl_FragCoord.xy),vec2(4.)),vec2(.25,.4375)));
            if(pattern+.025>smoothstep(.76,1.,edge))discard;`}
        }
      }`);
  }
  function register(mesh,label){
    const base=mesh.material,colour=base.clone(),baseCompile=base.onBeforeCompile;
    // Wind bends and masks in the colour shader also apply to the native packed-depth pass.
    const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,blending:T.NoBlending,
      side:base.side,map:base.map,alphaMap:base.alphaMap,alphaTest:base.alphaTest});
    for(const [mat,isDepth] of [[colour,false],[depth,true]]){
      mat.onBeforeCompile=function(shader,renderer){
        baseCompile.call(this,shader,renderer);patch(shader,isDepth);
      };
      mat.customProgramCacheKey=()=>base.customProgramCacheKey()+' / herbarium '+(isDepth?'depth':'colour');
    }
    materials.push(colour,depth);pieces.push(mesh);
    mesh.name='Herbarium bank tree / '+label;mesh.material=colour;
    mesh.userData.actorWindowDepth=depth;mesh.userData.actorWindowActive=false;
  }
  function update(x,h,z){
    let active=false;
    if(Number.isFinite(x)&&Number.isFinite(h)&&Number.isFinite(z)){
      world.set(x,h,z).applyMatrix4(root.matrixWorld);
      const dx=(world.x-landing.x)/(landing.rx+112),dz=(world.z-landing.y/D)/(landing.rz+105);
      active=dx*dx+dz*dz<1;
    }
    if(active)uniform.value.set(world.x,world.y,world.z,1);else uniform.value.w=0;
    for(const mesh of pieces)mesh.userData.actorWindowActive=active;
  }
  return {register,update,dispose(){for(const m of materials)m.dispose();pieces.length=materials.length=0;}};
}
