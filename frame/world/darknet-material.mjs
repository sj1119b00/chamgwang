const asset=name=>new URL('../../assets/campaign/world/darknet/'+name+'.webp',import.meta.url).href;
export {asset};
export function darknetPaving(T,biome,origin,terrain,design){
  const pending=[],textures=[],loader=new T.TextureLoader();
  const basin=design?.ventilation;
  function load(name,color=true){
    let done,fail;pending.push(new Promise((a,b)=>{done=a;fail=b;}));
    const t=loader.load(asset(name),done,undefined,fail);
    t.wrapS=t.wrapT=T.RepeatWrapping;if(color)t.colorSpace=T.SRGBColorSpace;t.anisotropy=6;textures.push(t);return t;
  }
  const plates=load('wet-plates'),wall=load('tenements');
  const material=new T.MeshStandardMaterial({map:plates,roughness:.31,metalness:.24});
  if(basin)material.normalMap=load('wet-plate-relief',false);
  material.onBeforeCompile=s=>{
    s.uniforms.skywall={value:wall};
    s.uniforms.districtOrigin={value:new T.Vector2(origin.x,origin.y/.58)};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec2 districtOrigin;varying vec3 street;varying float tilt;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nstreet=position-vec3(districtOrigin.x,0.,districtOrigin.y);tilt=normal.y;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 street;varying float tilt;uniform sampler2D skywall;
      float rainGlow(vec2 p,vec2 light,float width,float run){vec2 d=(p-light)/vec2(width,run);return exp(-dot(d,d)*1.8);}
    `).replace('#include <map_fragment>',`
      vec3 panel=texture2D(map,vMapUv).rgb;
      float rough=dot(panel,vec3(.25,.62,.13));
      float breakup=clamp(rough*5.+.10,0.,1.);
      vec2 f=street.xz;
      vec2 bay=mod(f+vec2(207.,611.),vec2(933.,1360.))-vec2(466.,680.);
      float cyan=rainGlow(bay,vec2(-100.,-10.),48.,610.)*.38+rainGlow(f,vec2(730.,-670.),245.,770.);
      float purple=rainGlow(bay,vec2(193.,120.),89.,710.)*.53+rainGlow(f,vec2(-920.,-210.),350.,710.);
      float gold=rainGlow(bay,vec2(-240.,-190.),39.,640.)*.65;
      vec3 reflection=cyan*vec3(.009,.20,.29)+purple*vec3(.22,.016,.27)+gold*vec3(.30,.12,.028);
      // Project each retaining wall in elevation. A single diagonal planar
      // projection collapses to a horizontal smear on the diagonal cut faces.
      vec3 slope=abs(normalize(cross(dFdx(street),dFdy(street))));
      float side=1.-smoothstep(.50,.86,min(slope.y,tilt+.16));
      vec2 elevation=vec2(slope.x>slope.z?street.z:street.x,street.y);
      vec3 facadeTex=texture2D(skywall,elevation/vec2(990.,875.)).rgb;
      float storey=fract((street.y+38.)/129.);
      float lintel=1.-smoothstep(.03,.11,min(storey,1.-storey));
      float pilaster=1.-smoothstep(.018,.044,abs(fract(elevation.x/243.)-.5));
      vec3 shaft=mix(facadeTex*.72,vec3(.025,.039,.059),max(lintel,pilaster)*.76);
      diffuseColor.rgb*=mix(panel*1.36,shaft*.66,side);
    `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=mix(reflection*breakup,shaft*vec3(.26,.16,.48),side);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(.25+rough*.78+side*.16,.24,.66);');
    if(basin){
      const stations=basin.stations;
      s.uniforms.ventPositions={value:stations.map(v=>new T.Vector2(v.x,v.gy/.58))};
      s.uniforms.ventColors={value:stations.map(v=>new T.Color(v.tint))};
      s.uniforms.airDepth={value:new T.Vector2(basin.floor,basin.ceiling)};
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
        uniform vec2 ventPositions[${stations.length}]; uniform vec3 ventColors[${stations.length}];
        uniform vec2 airDepth;`)
        .replace('float breakup=',`// Preserve the source's water pattern as a wetness mask. Compress the
          // strongest painted glints so they do not repeat as white squares across the skyline.
          vec3 steelRelief=texture2D(normalMap,vNormalMapUv).rgb;
          float rainFilm=1.-smoothstep(.20,.52,steelRelief.b);
          panel=mix(panel,panel*vec3(.54,.63,.70),rainFilm*.86);
          float breakup=`)
        .replace('float roughnessFactor=clamp(.25+rough*.78+side*.16,.24,.66);',
          'float roughnessFactor=mix(steelRelief.b,.57,side);')
        .replace('#include <normal_fragment_maps>',`
          vec2 bevel=(steelRelief.rg*2.-1.)*.72;
          vec3 plateNormal=normalize(tbn*vec3(bevel,sqrt(max(.001,1.-dot(bevel,bevel)))));
          normal=normalize(mix(plateNormal,normal,side));`)
        .replace('#include <opaque_fragment>',`
          float lowerAir=1.-smoothstep(airDepth.x,airDepth.y,street.y);
          if(lowerAir>.001){
            // Local exhaust light falls across the damp lower pavement. Height is in
            // world units, so a bridge stays legible when the car moves above it.
            vec3 lightPool=vec3(0.);
            for(int i=0;i<${stations.length};i++){
              vec2 offset=(street.xz-ventPositions[i])/vec2(265.,380.);
              float reach=max(0.,1.-dot(offset,offset));
              lightPool+=ventColors[i]*reach*reach;
            }
            vec3 air=vec3(.018,.010,.038)+lightPool*(.038+.08*breakup);
            outgoingLight=mix(outgoingLight,air,lowerAir*.80);
          }
          #include <opaque_fragment>`);
    }
  };
  material.customProgramCacheKey=()=>'darknet-paving-3/'+(basin?.stations.length??0);
  return {material,ready:Promise.all(pending),dispose(){textures.forEach(t=>t.dispose());material.dispose();}};
}
