const asset=name=>new URL('../../assets/campaign/world/avon/'+name,import.meta.url).href;

export function fallenPaving(T,biome,origin,terrain,design){
  const loader=new T.TextureLoader(),textures=[],waiting=[];
  function load(name,color=true){
    let done,fail;waiting.push(new Promise((ok,no)=>{done=ok;fail=no;}));
    const tex=loader.load(asset(name),done,undefined,fail);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
    if(color)tex.colorSpace=T.SRGBColorSpace;
    textures.push(tex);return tex;
  }
  const setts=load('civic-setts.webp'),asphalt=load('civic-asphalt.webp'),earth=load('fractured-paving.webp');
  const relief=load('civic-relief.png',false);
  const cut=design?.relief?.subsidence,ballast=cut&&load('tram-ballast.webp');
  const material=new T.MeshStandardMaterial({map:setts,normalMap:relief,roughness:.88,metalness:.035});
  material.customProgramCacheKey=()=>cut?'avon-paving-ballast':'avon-paving';
  material.onBeforeCompile=s=>{
    s.uniforms.origin={value:new T.Vector2(origin.x,origin.y/.58)};
    s.uniforms.asphaltTile={value:asphalt};s.uniforms.earthTile={value:earth};
    if(cut){
      s.uniforms.ballastTile={value:ballast};
      const f=design.relief.foundation;
      s.uniforms.laneGrade={value:new T.Vector2(f.level,f.grade)};
    }
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      attribute vec2 surfaceWeights; varying vec2 pt; varying vec2 route; uniform vec2 origin;
      ${cut?'varying vec2 cutSurface;uniform vec2 laneGrade;':''}`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        pt=position.xz-origin; route=surfaceWeights;
        ${cut?'cutSurface=vec2(smoothstep(7.,53.,laneGrade.x+pt.y*.58*laneGrade.y-position.y)*step(0.,pt.y),smoothstep(.58,.92,normal.y));':''}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 pt; varying vec2 route; uniform sampler2D asphaltTile; uniform sampler2D earthTile;
      ${cut?'varying vec2 cutSurface;uniform sampler2D ballastTile;':''}`)
      .replace('#include <map_fragment>',`
        vec2 uvStone=pt/328.,uvRoad=pt/486.;
        vec3 setts=texture2D(map,uvStone).rgb;
        vec3 macadam=texture2D(asphaltTile,uvRoad).rgb;
        // The forecourt interrupts both roads. Beyond it the carriageways follow
        // their actual terrain grade mask, including junctions further into town.
        float court=1.-smoothstep(298.,332.,length((pt-vec2(-40.,44.))*vec2(.84,1.)));
        float wear=dot(macadam,vec3(.23,.63,.14));
        float lane=smoothstep(.38,.65,route.x+(wear-.12)*.36)*(1.-court);
        float roadside=(1.-smoothstep(.035,.34,route.x))*(1.-court);
        vec3 sediment=texture2D(earthTile,pt/590.+vec2(.32,.17)).rgb;
        float soil=dot(sediment,vec3(.25,.57,.18));
        float broken=roadside*(.10+.58*smoothstep(.07,.31,soil)+.26*route.y);
        vec3 base=mix(setts*vec3(1.34,1.36,1.47),macadam*vec3(.68,.72,.80),lane);
        vec3 ash=mix(vec3(.042,.041,.050),vec3(.23,.202,.185),clamp(soil*2.1,0.,1.));
        vec3 roadColor=mix(base,ash,clamp(broken,0.,.93));
        ${cut?`vec3 chips=texture2D(ballastTile,pt/269.).rgb;
          chips=mix(chips,vec3(dot(chips,vec3(.22,.66,.12))),.46)*.76;
          vec3 face=mix(vec3(.052,.045,.040),sediment*vec3(.71,.63,.59),.64);
          roadColor=mix(roadColor,mix(face,chips,.15+.85*cutSurface.y),cutSurface.x);`:''}
        diffuseColor.rgb*=roadColor;`)
      .replace('#include <normal_fragment_maps>',`
        vec2 masonry=texture2D(normalMap,uvStone).rg*2.-1.;
        vec2 aggregate=texture2D(normalMap,uvRoad).ba*2.-1.;
        vec2 slopeXY=mix(masonry,aggregate,lane)*mix(.66,.28,broken);
        normal=normalize(tbn*vec3(slopeXY,sqrt(max(.08,1.-dot(slopeXY,slopeXY)))));`)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=clamp(.77+broken*.16+lane*.07+wear*.13,.70,.98);`);
  };
  return {material,ready:Promise.all(waiting),dispose(){for(const t of textures)t.dispose();material.dispose();}};
}
