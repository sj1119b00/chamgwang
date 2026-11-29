// Only fragments on the eye ray in front of the capsule open. This also applies
// to the depth texture used by the game's original hand-drawn combatants.
export function foundrySightline(T,root,meshes,hold,terrain,threshold,activeAt){
  const D=.58;
  const eye={value:new T.Vector4()};
  function patch(mat,depth){
    const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.onBeforeCompile=function(s,renderer){
      prior.call(this,s,renderer);s.uniforms.gateRunner=eye;
      s.vertexShader='varying vec4 gatePoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
        gatePoint=vec4((modelMatrix*vec4(transformed,1.)).xyz,viewMatrix[1][2]);
        #include <project_vertex>`);
      s.fragmentShader='varying vec4 gatePoint;uniform vec4 gateRunner;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
        #include <alphatest_fragment>
        if(gateRunner.w>.5 && gatePoint.w>.3){
          vec3 offset=gatePoint.xyz-gateRunner.xyz;
          float nearEye=dot(offset.yz,vec2(.58,.8146165));
          float projected=dot(offset.yz,vec2(.8146165,-.58));
          vec2 span=vec2(offset.x/78.,(projected-84.)/124.);
          float radius=dot(span,span);
          if(nearEye>14. && radius<1.){
            ${depth?'if(radius<.97)discard;':`float threshold=fract(dot(mod(floor(gl_FragCoord.xy),vec2(4.)),vec2(.25,.4375)));
            if(threshold+.025>smoothstep(.72,1.,radius))discard;`}
          }
        }`);
    };
    mat.customProgramCacheKey=()=>key+' North foundry '+(depth?'depth':'colour');
  }
  const depth=hold(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,blending:T.NoBlending,side:T.DoubleSide}));
  patch(depth,true);
  for(const m of meshes){patch(m.material,false);m.userData.actorWindowDepth=depth;m.userData.actorWindowActive=false;}
  let active=false;
  return ()=>{
    const p=typeof pl==='undefined'?null:pl;
    const x=p?p.x-threshold.x:Infinity,n=p?(threshold.y-p.gy)/D:Infinity;
    const enabled=!!p&&activeAt(x,n);
    if(enabled)eye.value.set(p.x,terrain.height(p.x,p.gy),p.gy/D,1);else eye.value.w=0;
    if(active===enabled)return;
    active=enabled;root.userData.actorWindowActive=enabled;
    for(const m of meshes)m.userData.actorWindowActive=enabled;
  };
}

