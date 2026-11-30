import {createGround} from './ground.mjs';

const texelSize=14,depth=.58;
const terminus=new URL('../../assets/campaign/world/albany/',import.meta.url);
const library=new URL('../../assets/campaign/world/materials/',import.meta.url);

// Bake the surveyed pools, lamplight, reflections and contact into a small linear
// data map once. It follows the same plan coordinates as the town's lamps.
function rainSurvey(T,room){
  const width=Math.ceil(room.w/texelSize),height=Math.ceil(room.h/texelSize);
  const data=new Uint8Array(width*height*4);
  function stamp(channel,cx,cy,rx,ry,gain){
    const left=Math.max(0,Math.floor((cx-rx)/texelSize)),right=Math.min(width,Math.ceil((cx+rx)/texelSize));
    const top=Math.max(0,Math.floor((cy-ry)/texelSize)),bottom=Math.min(height,Math.ceil((cy+ry)/texelSize));
    for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
      const dx=((i+.5)*texelSize-cx)/rx,dy=((j+.5)*texelSize-cy)/ry;
      const weight=Math.max(0,1-dx*dx-dy*dy),k=4*(j*width+i)+channel;
      data[k]=Math.max(data[k],Math.round(255*gain*weight*weight));
    }
  }
  for(const [x,y,rx,ry] of room.puddles)stamp(0,x,y,rx*1.15,ry*1.2,1);
  // The open aprons receive rain beyond the individual deep pools. Shallow
  // films follow the kerb instead of spreading a mirror over the whole road.
  for(const [x,y,rx,ry] of room.plazas)stamp(0,x,y+36,rx*.92,ry*.35,.40);
  function contactEdge(points,radius,gain){
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i],[bx,by]=points[(i+1)%points.length];
      const n=Math.max(1,Math.ceil(Math.hypot(bx-x,(by-y)/depth)/(.44*radius)));
      for(let j=0;j<n;j++)stamp(3,x+(bx-x)*j/n,y+(by-y)*j/n,radius,radius*depth,gain);
    }
  }
  function platform(x,y,halfW,halfD,radius){
    const h=halfD*depth;
    contactEdge([[x-halfW,y-h],[x+halfW,y-h],[x+halfW,y+h],[x-halfW,y+h]],radius,.94);
  }
  for(const p of room.props){
    if(p.light){
      stamp(1,p.x,p.y-12,318,169,.94);
      stamp(2,p.x,p.y+105,72,189,1);
      stamp(3,p.x,p.y-12,48,31,.81);
    }else if(p.art==='p_tramstop'){
      const central=p.x===4460;
      platform(p.x,p.y-.13*p.h,(central?535:p.h*.78)/2,(central?152:109)*.82,77);
    }else if(p.art==='p_kiosk'){
      platform(p.x,p.y-.085*p.h,p.h*.23,54.5,58);
    }else if(p.art==='p_tea_kiosk'){
      // Light spills from the serving hatch towards the open pavement.
      stamp(1,p.x+29,p.y-12,163,86,.71);
      stamp(2,p.x+33,p.y+43,39,89,.46);
    }else if(p.art==='p_forge_press'){
      stamp(1,p.x+39,p.y-36,96,46,.56);
      stamp(2,p.x+39,p.y+9,21,49,.37);
    }else if(p.art==='p_crates'){
      stamp(3,p.x,p.y-28,p.h*.64,p.h*.38,.96);
    }
  }
  const gate=room.spots.find(s=>s.id==='portal_map');
  if(gate){
    platform(gate.x,gate.y-240+23*depth,405.5,182.5,92);
    stamp(0,gate.x+96,gate.y+95,297,98,.97);
  }
  const texture=new T.DataTexture(data,width,height);
  texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
  function foundations(){
    const {art,room:runtime}=globalThis.PF;
    const contactRadii={p_tea_kiosk:35,p_parcel_motor:31,p_forge_press:23};
    for(const p of room.props){
      const meta=art?.M?.[p.art];
      const radius=p.art.startsWith('b_') ? .125*p.h : contactRadii[p.art];
      if(!radius||!meta?.foot)continue;
      for(const polygon of runtime.polys(meta.foot,p.x,p.y,p.h*meta.w/meta.h,p.h,p.flip)){
        contactEdge(polygon,radius,.96);
      }
    }
    texture.needsUpdate=true;
  }
  return {texture,span:new T.Vector2(width*texelSize,height*texelSize),foundations};
}

// Keep all three channels registered even when an installation has an older
// asset cache. In that case use one complete stone scan from the shipped library.
async function loadSet(loader,base,names){
  const results=await Promise.allSettled(names.map(n=>loader.loadAsync(new URL(n+'.webp',base).href)));
  const failed=results.find(r=>r.status==='rejected');
  if(!failed)return results.map(r=>r.value);
  for(const r of results)if(r.status==='fulfilled')r.value.dispose();
  throw failed.reason;
}

// The orthographic camera keeps the viewing angle fixed. Store a slightly
// wider reflected view and reproject from its original camera as the player
// moves. Touch devices use the baked lamp streaks and sky instead.
function rainMirror(T){
  if(globalThis.matchMedia?.('(pointer:coarse)').matches)return null;
  const target=new T.WebGLRenderTarget(384,216,{type:T.UnsignedByteType,depthBuffer:true});
  target.texture.generateMipmaps=true;target.texture.minFilter=T.LinearMipmapLinearFilter;
  const mirror=new T.OrthographicCamera(),transform=new T.Matrix4(),look=new T.Vector3();
  const previous=new T.Vector3(Infinity,Infinity,Infinity);
  let lastCapture=-Infinity,halfWidth=0,halfHeight=0;
  function capture(gpu,scene,camera,ground){
    if(gpu.getRenderTarget()||scene.overrideMaterial)return;
    const now=performance.now();
    const moved=previous.distanceToSquared(camera.position);
    if(camera.right===halfWidth&&camera.top===halfHeight&&moved<650*650&&
      (now-lastCapture<280||(moved<120*120&&now-lastCapture<1100)))return;
    previous.copy(camera.position);halfWidth=camera.right;halfHeight=camera.top;
    lastCapture=now;
    mirror.copy(camera,false);
    mirror.left*=1.25;mirror.right*=1.25;mirror.top*=1.25;mirror.bottom*=1.25;
    mirror.updateProjectionMatrix();
    mirror.position.y=-camera.position.y;
    camera.getWorldDirection(look);look.y*=-1;look.add(mirror.position);
    mirror.up.set(0,-1,0);mirror.lookAt(look);mirror.updateMatrixWorld(true);
    transform.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const dirty=gpu.shadowMap.needsUpdate,visible=ground.visible;
    ground.visible=false;gpu.shadowMap.needsUpdate=false;
    try{gpu.setRenderTarget(target);gpu.clear();gpu.render(scene,mirror);}
    finally{gpu.setRenderTarget(null);gpu.shadowMap.needsUpdate=dirty;ground.visible=visible;}
  }
  return {texture:target.texture,transform,capture,dispose:()=>target.dispose()};
}

function wetStone(T,mirror){
  const room=globalThis.PF.TOWN,survey=rainSurvey(T,room),loader=new T.TextureLoader();
  const material=new T.MeshStandardMaterial({color:0xffffff,metalness:.055,roughness:.91});
  material.normalScale.set(.72,.72);
  material.onBeforeCompile=s=>{
    s.uniforms.rainSurvey={value:survey.texture};
    s.uniforms.planSize={value:survey.span};
    s.uniforms.trackLine={value:room.rails[0][1]/depth};
    const gutterLines=room.curbs.filter(([x,y,bx,by])=>y===by&&x!==bx).map(row=>row[1]/depth);
    s.uniforms.gutters={value:new T.Vector2(Math.min(...gutterLines),Math.max(...gutterLines))};
    if(mirror){
      s.uniforms.reflectedStreet={value:mirror.texture};s.uniforms.reflectedView={value:mirror.transform};
    }
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      attribute vec2 surfaceWeights;
      varying vec2 pavingXZ;
      ${mirror?'uniform mat4 reflectedView;varying vec2 reflectedUV;':''}
      varying float streetWear;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        pavingXZ=position.xz;
        ${mirror?'reflectedUV=(reflectedView*vec4(position,1.)).xy*.5+.5;':''}
        streetWear=surfaceWeights.x;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D rainSurvey;
      uniform vec2 planSize;
      uniform vec2 gutters;
      uniform float trackLine;
      varying vec2 pavingXZ;
      ${mirror?'uniform sampler2D reflectedStreet;varying vec2 reflectedUV;':''}
      varying float streetWear;`)
      .replace('#include <map_fragment>',`
        vec2 p=pavingXZ;
        bool trackPavers=p.y>gutters.x&&p.y<gutters.y;
        vec2 settUV=trackPavers?vMapUv:p/vec2(408.,443.)+vec2(.24,.61);
        ${T.ShaderChunk.map_fragment.replaceAll('vMapUv','settUV')}
        vec4 survey=texture2D(rainSurvey,p*vec2(1.,.58)/planSize);
        float stoneLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        float mottle=sin(.0029*p.x+.0051*p.y+.62*sin(.012*p.y))*
                     sin(.0017*p.y-.0021*p.x);
        float railDistance=abs(abs(p.y-trackLine)-92.);
        float flange=1.-smoothstep(3.,24.,railDistance);
        float tramBed=1.-smoothstep(65.,133.,abs(p.y-trackLine));
        float pore=clamp(.65-2.8*stoneLuma,-.24,.53);
        float gutter=1.-smoothstep(8.,57.,min(abs(p.y-gutters.x),abs(p.y-gutters.y)));
        float rain=survey.r*(1.+.62*mottle+pore)+gutter*(.13+.18*mottle);
        float pool=smoothstep(.045,.53,rain);
        float damp=clamp(.26+.19*mottle+.13*streetWear+.11*tramBed+.61*pool,0.,1.);
        vec3 slate=mix(vec3(stoneLuma),diffuseColor.rgb,.39)*vec3(.31,.361,.402);
        diffuseColor.rgb=slate*mix(.86,1.16,streetWear)*(1.+.16*mottle)*
                         (1.-.45*damp)*(1.-.29*flange)*(1.-.32*survey.a);
        totalEmissiveRadiance+=vec3(.28,.126,.042)*survey.g*(.06+.47*stoneLuma);`)
      .replace('#include <roughnessmap_fragment>',`${T.ShaderChunk.roughnessmap_fragment.replaceAll('vRoughnessMapUv','settUV')}
        roughnessFactor=mix(clamp(roughnessFactor+.08,.36,.91),.18+.055*(1.-pool),damp);`)
      .replace('#include <normal_fragment_maps>',`${T.ShaderChunk.normal_fragment_maps.replaceAll('vNormalMapUv','settUV')}
        normal=normalize(mix(normal,nonPerturbedNormal,.77*pool));`)
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
        reflectedLight.indirectDiffuse*=1.-.49*survey.a;
        reflectedLight.indirectSpecular*=1.-.66*survey.a;`)
      .replace('#include <opaque_fragment>',`
        float ridge=clamp(1.29-2.8*stoneLuma,.18,1.);
        vec2 ripple=vec2(sin(.15*p.y+.018*p.x+2.7*mottle),sin(.048*p.y+.038*p.x+1.9*mottle));
        vec3 reflection=vec3(.062,.094,.14)*(.78+.19*mottle);
        ${mirror?`vec2 reflectedCoord=reflectedUV+ripple*vec2(.0012,.002)*(.4+.6*ridge);
          float blur=mix(2.7,1.2,pool);
          reflection=textureLod(reflectedStreet,clamp(reflectedCoord,.001,.999),blur).rgb*vec3(.94,.97,1.01);`:''}
        float film=(.035+.14*damp*damp+.38*pool)*(.48+.52*ridge);
        outgoingLight=mix(outgoingLight,reflection,film*(1.-.56*survey.a));
        float glint=clamp(.64+.17*ripple.x+.16*sin(.39*p.y+.02*p.x)-.77*stoneLuma,.09,1.);
        outgoingLight+=vec3(.36,.168,.047)*survey.b*(.20+.49*damp+.31*pool)*glint;
        #include <opaque_fragment>`);
  };
  let disposed=false,textures=[];
  const ready=loadSet(loader,terminus,['terminus-setts-color','terminus-setts-normal','terminus-setts-roughness'])
    .catch(()=>loadSet(loader,library,['monastery_stone_floor-Diffuse','monastery_stone_floor-nor_gl','monastery_stone_floor-arm']))
    .then(maps=>{
      if(disposed){for(const t of maps)t.dispose();return;}
      survey.foundations();
      textures=maps;
      for(const t of maps){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=5;}
      maps[0].colorSpace=T.SRGBColorSpace;
      [material.map,material.normalMap,material.roughnessMap]=maps;
      material.needsUpdate=true;
    });
  return {material,ready,dispose(){disposed=true;for(const t of textures)t.dispose();survey.texture.dispose();material.dispose();}};
}

export function albanyGround(T,terrain,biome){
  // About two metres per repeat, calibrated against the 184-unit tram gauge.
  const mirror=rainMirror(T);
  const ground=createGround(T,terrain,{...biome,grainSize:264,groundMaterial:()=>wetStone(T,mirror)});
  if(!mirror)return ground;
  return {...ground,beforeRender:(gpu,scene,camera)=>mirror.capture(gpu,scene,camera,ground.root),
    dispose(){ground.dispose();mirror.dispose();}};
}
