import {createGround} from './ground.mjs';

function wetStone(T){
  const tiles=new T.TextureLoader(),pending=[],textures=[];
  function load(channel){
    let done,fail;pending.push(new Promise((a,b)=>{done=a;fail=b;}));
    const name=channel==='Diffuse'?'../../assets/frame/floor_plain.webp':'../../assets/campaign/world/materials/monastery_stone_floor-'+channel+'.webp';
    const t=tiles.load(new URL(name,import.meta.url).href,done,undefined,fail);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=5;
    if(channel==='Diffuse')t.colorSpace=T.SRGBColorSpace;
    textures.push(t);return t;
  }
  const material=new T.MeshStandardMaterial({map:load('Diffuse'),normalMap:load('nor_gl'),roughnessMap:load('arm'),
    color:0xffffff,roughness:.43,metalness:.18});
  material.normalScale.set(.33,.33);
  material.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 surfaceWeights;varying float railBed;varying vec2 pavingXZ;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nrailBed=surfaceWeights.x;pavingXZ=position.xz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float railBed;varying vec2 pavingXZ;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        diffuseColor.rgb=diffuseColor.rgb*1.65+vec3(.014,.018,.020);
        float aggregate=dot(diffuseColor.rgb,vec3(.28,.58,.14));
        vec2 seam=abs(fract((pavingXZ+vec2(floor(pavingXZ.y/39.)*26.,0.))/vec2(78.,39.))-.5);
        float joint=smoothstep(.443,.498,max(seam.x,seam.y));
        vec3 brick=(vec3(.044,.052,.057)+aggregate*vec3(.56,.66,.74))*(1.-joint*.48);
        diffuseColor.rgb=mix(diffuseColor.rgb,brick,.76*railBed);`);
  };
  return {material,ready:Promise.all(pending),dispose(){textures.forEach(t=>t.dispose());material.dispose();}};
}
export function albanyGround(T,terrain,biome){return createGround(T,terrain,{...biome,groundMaterial:wetStone});}
