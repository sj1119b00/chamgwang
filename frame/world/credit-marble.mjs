export function creditMarble(T,biome,origin,terrain){
  const loader=new T.TextureLoader(),p=[],textures=[];
  const tile=(ch,color=false)=>{
    let done,fail;p.push(new Promise((a,b)=>{done=a;fail=b;}));
    const tex=loader.load(new URL('../../assets/campaign/world/materials/marble_tiles-'+ch+'.webp',import.meta.url).href,done,undefined,fail);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=6;if(color)tex.colorSpace=T.SRGBColorSpace;
    textures.push(tex);return tex;
  };
  const material=new T.MeshStandardMaterial({map:tile('Diffuse',true),normalMap:tile('nor_gl'),roughnessMap:tile('arm'),roughness:.8,metalness:.075});
  material.normalScale.set(.47,.47);
  material.onBeforeCompile=s=>{
    s.uniforms.quayOrigin={value:new T.Vector3(origin.x,0,origin.y/.58)};
    if(biome.bondedQuays){
      s.uniforms.workingBasins={value:terrain.basins.map(([x,gy,w,d])=>new T.Vector4(x,gy/.58,w,d/.58))};
    }
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 quayOrigin;varying vec2 quayXZ;attribute vec2 surfaceWeights;varying float street;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nquayXZ=position.xz-quayOrigin.xz;street=surfaceWeights.x;');
    const quayMask=biome.bondedQuays?'uniform vec4 workingBasins['+terrain.basins.length+'];':'';
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 quayXZ;varying float street;'+quayMask)
      .replace('#include <map_fragment>',`#include <map_fragment>
      vec3 source=diffuseColor.rgb;float v=dot(source,vec3(.28,.60,.12));
      vec2 p=quayXZ;float plaza=length(p*vec2(1.,.84));
      float brass=1.-smoothstep(2.,6.,min(min(abs(plaza-450.),abs(plaza-416.)),abs(plaza-174.)));
      float border=1.-smoothstep(11.,17.,abs(plaza-434.));
      float inset=step(.0,cos(atan(p.y*.84,p.x)*32.));
      diffuseColor.rgb=(vec3(.26,.233,.186)+v*vec3(.95,.91,.78))*mix(1.,.67,border);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.28,.096),max(brass,border*inset*.62));
      ${biome.bondedQuays?`// Salt-darkened jointed granite follows the three rectangular wet basins.
        float shore=1.e5;
        for(int i=0;i<${terrain.basins.length};i++){
          vec2 q=abs(p-workingBasins[i].xy)-workingBasins[i].zw;
          shore=min(shore,length(max(q,0.))+min(max(q.x,q.y),0.));
        }
        float yard=1.-smoothstep(225.,495.,shore);
        vec2 stoneUV=p/vec2(87.,48.);stoneUV.x+=.5*mod(floor(stoneUV.y),2.);
        vec2 face=abs(fract(stoneUV)-.5);
        float mortar=smoothstep(.455,.497,max(face.x,face.y));
        float variation=fract(sin(dot(floor(stoneUV),vec2(34.27,91.33)))*567.24);
        vec3 bonded=(vec3(.157,.176,.166)+v*vec3(.54,.52,.43))*(.85+.26*variation)*mix(1.,.42,mortar);
        float wetSalt=1.-smoothstep(-25.,110.,shore+14.*sin(p.x*.019)+17.*sin(p.y*.009));
        diffuseColor.rgb=mix(diffuseColor.rgb,bonded*mix(1.,.68,wetSalt),yard);
        float lip=1.-smoothstep(2.,6.,abs(shore-62.));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.47,.32,.14),lip*.8);`:''}
      ${biome.pavedStreets?`vec2 tile=abs(fract((mat2(.707,-.707,.707,.707)*p)/vec2(93.,62.))-.5);
        float joint=smoothstep(.45,.50,max(tile.x,tile.y));
        vec3 slate=mix(vec3(.121,.171,.175)+v*vec3(.18,.25,.25),vec3(.085,.108,.104),joint*.7);
        diffuseColor.rgb=mix(diffuseColor.rgb,slate,smoothstep(.25,.74,street)*.91);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.292,.11),(1.-smoothstep(.03,.095,abs(street-.52)))*.88);`:''}
      `);
  };
  return {material,ready:Promise.all(p),dispose(){textures.forEach(t=>t.dispose());material.dispose();}};
}
