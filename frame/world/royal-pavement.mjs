// The old processional bridges and the new bindery draw stone from the same quarry.
// Their world-plan UVs remain continuous across culling batches and sloping spans.
export function royalPavement(T,sampler){
  const material=new T.MeshStandardMaterial({color:0xe8e2e7,roughness:.65,metalness:.07,side:T.DoubleSide});
  material.name='Royal courts · worn processional flagstone';
  material.onBeforeCompile=s=>{
    s.uniforms.quarrySheet=sampler;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 courtUV;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ncourtUV=uv*1.72;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D quarrySheet;varying vec2 courtUV;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 tile=(vec2(8.)+fract(courtUV)*240.)/512.;
        vec4 stone=textureGrad(quarrySheet,tile,dFdx(courtUV)*(240./512.),dFdy(courtUV)*(240./512.));
        float wear=clamp((stone.a-.14)/.84,0.,1.);
        diffuseColor.rgb*=mix(vec3(.91,.88,.95),vec3(.57,.48,.65),wear)*(.10+1.10*stone.r*stone.r);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=.72+.30*wear+.21*(1.-stone.r);')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 slope=stone.gb*2.-1.;
        vec3 relief=mat3(viewMatrix)*vec3(slope.x,0.,slope.y)*.62;
        normal=normalize(normal+relief-normal*dot(relief,normal));`);
  };
  return material;
}
