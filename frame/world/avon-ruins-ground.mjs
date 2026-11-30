import {surveyTextures} from './real-survey.mjs?v=19';
const asset=name=>new URL('../../assets/campaign/world/avon/'+name,import.meta.url).href;

// survey (real-survey.mjs surveyFor): on a place rebuilt on its real terrain the painted survey is the broad colour of the
// ground outside the authored civic core and the roads, and the real river runs through it as a wet, dark band.
export function fallenPaving(T,biome,origin,terrain,design,survey){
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
  let real=null;
  if(survey){ real=surveyTextures(T,survey); waiting.push(real.loaded); textures.push(real.map,real.cover,...real.albedo,...real.normals); }
  // the ground mask (river and footprints, real-survey.mjs contactMask), drawn by the layers as they load
  const mask=survey?.contact;
  // a field with an authored civic core keeps its start forecourt paved
  const plaza=!!survey?.core?.length;
  const material=new T.MeshStandardMaterial({map:setts,normalMap:relief,roughness:.88,metalness:.035});
  material.customProgramCacheKey=()=>(cut?'avon-paving-ballast':'avon-paving')+(real?'-land'+(plaza?'p':'')+(mask?'m':''):'');
  material.onBeforeCompile=s=>{
    s.uniforms.origin={value:new T.Vector2(origin.x,origin.y/.58)};
    s.uniforms.asphaltTile={value:asphalt};s.uniforms.earthTile={value:earth};
    if(cut){
      s.uniforms.ballastTile={value:ballast};
      const f=design.relief.foundation;
      s.uniforms.laneGrade={value:new T.Vector2(f.level,f.grade)};
    }
    if(real){
      Object.assign(s.uniforms,{realMap:{value:real.map},realRect:{value:real.rect},landCover:{value:real.cover},
        pasture:{value:real.albedo[0]},redSoil:{value:real.albedo[1]},trackDirt:{value:real.albedo[2]},
        landNormalA:{value:real.normals[0]},landNormalB:{value:real.normals[1]}});
      if(mask)s.uniforms.groundMask={value:mask.texture};
    }
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      attribute vec2 surfaceWeights; varying vec2 pt; varying vec2 route; uniform vec2 origin;
      ${cut?'varying vec2 cutSurface;uniform vec2 laneGrade;':''}
      ${real?'uniform vec4 realRect; varying vec2 realUv; varying vec2 realPlan;':''}`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        pt=position.xz-origin; route=surfaceWeights;
        ${real?'realPlan=vec2(position.x,position.z*.58); realUv=(realPlan-realRect.xy)*realRect.zw;':''}
        ${cut?'cutSurface=vec2(smoothstep(7.,53.,laneGrade.x+pt.y*.58*laneGrade.y-position.y)*step(0.,pt.y),smoothstep(.58,.92,normal.y));':''}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 pt; varying vec2 route; uniform sampler2D asphaltTile; uniform sampler2D earthTile;
      ${cut?'varying vec2 cutSurface;uniform sampler2D ballastTile;':''}
      ${real?`uniform sampler2D realMap,landCover,pasture,redSoil,trackDirt,landNormalA,landNormalB; uniform vec4 realRect;
        varying vec2 realUv; varying vec2 realPlan;${mask?' uniform sampler2D groundMask;':''}
        // a tiled surface read twice, at two scales and turned, mixed by slow noise: no visible repeat
        vec3 untiled(sampler2D t,vec2 p,float n){ return mix(texture2D(t,p/430.).rgb,texture2D(t,mat2(.80,-.60,.60,.80)*p/1170.+.37).rgb,.35+.3*n); }`:''}`)
      .replace('#include <map_fragment>',`
        float drape=0.,water=0.,wetBank=0.;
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
        ${real?`// The land: tiled surfaces (pasture, red soil, scrub, track) laid by the land cover drawn from the real painting,
        // the painting itself only for broad tone. Paving stays only under the roads${plaza?' and the start forecourt':''}.
        vec2 outside=max(-realUv,realUv-1.)/realRect.zw;
        float beyond=length(max(outside,0.));
        float rag=(soil-.18)*.9+(wear-.12)*.5;
        float pave=smoothstep(.30,.62,route.x+rag*.35);
        ${plaza?'pave=max(pave,smoothstep(.15,.55,1.-smoothstep(250.,380.,length((pt-vec2(-40.,44.))*vec2(.84,1.)))+rag*.4));':''}
        drape=1.-pave;
        vec2 edgeUv=clamp(realUv,0.,1.);
        vec4 cover=texture2D(landCover,edgeUv);
        cover=cover.r+cover.g+cover.b+cover.a<.05?vec4(1.,0.,0.,0.):cover/(cover.r+cover.g+cover.b+cover.a);
        // break the cover's soft edges with the sediment grain, so pasture meets soil in tufts, not in a blur
        vec4 sharp=pow(max(cover+vec4(rag,-rag,rag*.5,-rag*.6)*.45,0.),vec4(2.2));
        cover=sharp/max(.001,sharp.r+sharp.g+sharp.b+sharp.a);
        float landNoise=soil*2.2-.2;
        vec3 grassC=untiled(pasture,realPlan,landNoise);
        // summer wheatbelt: the scan's green pasture dried to straw
        float straw=dot(grassC,vec3(.2126,.7152,.0722));
        grassC=mix(grassC,straw*vec3(1.30,1.20,.80),.58);
        vec3 soilC=untiled(redSoil,realPlan,landNoise);
        soilC=mix(soilC,dot(soilC,vec3(.2126,.7152,.0722))*vec3(1.18,.98,.84),.38);
        vec3 trackC=untiled(trackDirt,realPlan*1.15,landNoise)*vec3(1.08,1.02,.95);
        vec3 scrubC=mix(grassC*vec3(.78,.80,.66),soilC*.8,.35);
        vec3 land=grassC*cover.r+soilC*cover.g+scrubC*cover.b+trackC*cover.a;
        // the painting's broad tone (a small mip: no roofs, no lots), as a gentle multiplier around its own mean
        vec3 tone=texture2D(realMap,edgeUv,5.).rgb;
        land*=mix(vec3(1.),tone/max(vec3(.08),vec3(dot(tone,vec3(.2126,.7152,.0722))))*.98,.12)*mix(.9,1.12,smoothstep(.15,.45,dot(tone,vec3(.2126,.7152,.0722))));
        // a country road on real land: worn bitumen gone warm with red dust, red gravel at its shoulders (the forecourt keeps its setts)
        float forecourt=${plaza?'1.-smoothstep(250.,380.,length((pt-vec2(-40.,44.))*vec2(.84,1.)))':'0.'};
        vec3 bitumen=mix(macadam*vec3(.80,.74,.68),trackC*.82,.30+.45*(1.-smoothstep(.45,.75,route.x)));
        roadColor=mix(roadColor,bitumen,1.-forecourt);
        roadColor=mix(roadColor,land,drape);
        ${mask?`vec3 gm=texture2D(groundMask,edgeUv).rgb;
        water=gm.r; wetBank=gm.g;
        // shade and trodden earth at the foot of what stands here
        roadColor=mix(roadColor,roadColor*vec3(.58,.54,.50),clamp(gm.b,0.,1.)*.7);
        roadColor=mix(roadColor,roadColor*vec3(.52,.60,.58),wetBank*.65);
        roadColor=mix(roadColor,vec3(.028,.050,.058)+soilC*vec3(.10,.14,.15),water*.92);`:''}`:''}
        diffuseColor.rgb*=roadColor;`)
      .replace('#include <normal_fragment_maps>',`
        vec2 masonry=texture2D(normalMap,uvStone).rg*2.-1.;
        vec2 aggregate=texture2D(normalMap,uvRoad).ba*2.-1.;
        vec2 slopeXY=mix(masonry,aggregate,lane)*mix(.66,.28,broken);
        ${real?`// the land's own relief: pasture and soil packed in one normal texture, the track in the other
        vec4 na=texture2D(landNormalA,realPlan/430.)*2.-1.;
        vec2 nb=texture2D(landNormalB,realPlan*1.15/430.).rg*2.-1.;
        vec2 landXY=(na.rg*(cover.r+cover.b)+na.ba*cover.g+nb*cover.a)*.85;
        slopeXY=mix(slopeXY,landXY,drape);`:''}
        normal=normalize(tbn*vec3(slopeXY,sqrt(max(.08,1.-dot(slopeXY,slopeXY)))));`)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=clamp(.77+broken*.16+lane*.07+wear*.13,.70,.98);
        ${real?'roughnessFactor=mix(mix(mix(roughnessFactor,.93-.05*cover.a,drape),.52,wetBank*.55),.10,water*.95);':''}`);
  };
  return {material,ready:Promise.all(waiting),dispose(){for(const t of textures)t.dispose();material.dispose();}};
}
