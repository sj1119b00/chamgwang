export function deckMaterial(T,biome,origin){
  const loader=new T.TextureLoader(),textures=[],pending=[];
  function load(channel){
    const url=new URL('../../assets/campaign/world/materials/control_deck-'+channel+'.webp',import.meta.url);
    let resolve,reject;
    pending.push(new Promise((ok,fail)=>{resolve=ok;reject=fail;}));
    const tex=loader.load(url.href,resolve,undefined,reject);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
    if(channel==='Diffuse')tex.colorSpace=T.SRGBColorSpace;
    textures.push(tex);return tex;
  }
  const map=load('Diffuse'),normalMap=load('nor_gl'),orm=load('arm');
  const material=new T.MeshStandardMaterial({map,normalMap,roughnessMap:orm,metalnessMap:orm,
    aoMap:orm,roughness:.88,metalness:.85,normalScale:new T.Vector2(.8,.8)});
  if(origin&&biome.indoor)material.onBeforeCompile=s=>{
    s.uniforms.floorOrigin={value:new T.Vector2(origin.x,origin.y/.58)};
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      uniform vec2 floorOrigin; varying vec2 floorXZ;
      attribute vec2 surfaceWeights; varying float routeWear;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        floorXZ=position.xz-floorOrigin;routeWear=surfaceWeights.x;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 floorXZ; varying float routeWear;
      float floorNoise(vec2 v){
        vec2 i=floor(v),t=fract(v);t=t*t*(3.-2.*t);
        vec4 h=fract(sin(dot(i,vec2(11.3,37.1))+vec4(0.,11.3,37.1,48.4))*4375.256);
        return mix(mix(h.x,h.y,t.x),mix(h.z,h.w,t.x),t.y);
      }`)
      .replace('#include <map_fragment>',`#include <map_fragment>
        float wash=.54*floorNoise(floorXZ*.0029)+.30*floorNoise(floorXZ*.0103)+.16*floorNoise(floorXZ*.043);
        float oil=smoothstep(.43,.69,wash+.07*sin(floorXZ.y*.009+wash*3.));
        vec2 seam=abs(mod(floorXZ+vec2(140.,340.),vec2(1740.,2500.))-vec2(870.,1250.));
        float gap=1.-smoothstep(6.,15.,min(seam.x,seam.y));
        diffuseColor.rgb*=mix(vec3(.58,.62,.64),vec3(1.1,1.09,1.03),wash*.92+routeWear*.21)*(1.-.51*gap)*(1.-.25*oil);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor*(1.-oil*.62)+.08*gap,.19,.91);`);
  };
  return {material,ready:Promise.all(pending),dispose(){textures.forEach(t=>t.dispose());material.dispose();}};
}
