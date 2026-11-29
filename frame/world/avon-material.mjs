import {deckMaterial} from './deck-material.mjs';

// Silica pavers, rain-darkened bitumen and the sloping river walls share a normal field.
export function avonPaving(T,biome,origin){
  const loaded=deckMaterial(T),m=loaded.material;
  m.roughness=.47;m.metalness=.54;m.normalScale.set(.34,.34);
  m.onBeforeCompile=s=>{
    s.uniforms.origin={value:new T.Vector2(origin.x,origin.y/.58)};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 surfaceWeights;varying vec3 fieldPt;varying vec2 mixWeights;uniform vec2 origin;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nfieldPt=position-vec3(origin.x,0.,origin.y);mixWeights=surfaceWeights;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 fieldPt;varying vec2 mixWeights;')
      .replace('#include <map_fragment>',`
        vec2 tile=fieldPt.xz/vec2(115.,184.);
        tile.x+=.5*mod(floor(tile.y),2.);
        vec2 edge=min(fract(tile),1.-fract(tile));
        float seam=1.-smoothstep(.004,.022,min(edge.x,edge.y));
        float aggregate=dot(texture2D(map,vMapUv).rgb,vec3(.21,.71,.08));
        float pavement=.82+.23*fract(sin(dot(floor(tile),vec2(91.27,38.72)))*8270.);
        vec3 slab=vec3(.118,.165,.194)*pavement*(.82+aggregate*.8)*(1.-seam*.66);
        float road=smoothstep(.08,.91,mixWeights.x);
        vec3 bitumen=vec3(.040,.066,.085)*(.82+aggregate);
        float sheen=.5+.5*sin(fieldPt.x*.006+fieldPt.z*.002+sin(fieldPt.z*.014)*.65);
        diffuseColor.rgb*=mix(slab,bitumen,road*.87)*mix(.8,1.20,sheen);
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(.33+.14*seam+.18*(1.-sheen)+.08*aggregate,.30,.74);');
  };
  return loaded;
}
