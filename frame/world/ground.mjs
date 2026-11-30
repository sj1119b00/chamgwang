import {litterfall,forestFloorColor,forestFloorNormal} from './forest-floor.mjs';

// Tile corners are the same physical vertices used by the walking and collision model.
// Keep borders shared in world space, including normals and texture coordinates.
const CELLS = 12;
const CELL = 100;
const DEPTH = .58;
const SIZE = CELLS*CELL;
const tileUrl = (surface,channel) => new URL('../../assets/campaign/world/materials/'+surface+'-'+channel+'.webp',import.meta.url).href;

function groundMaterial(T,biome,origin,terrain) {
  const loader=new T.TextureLoader(), textures=[],pending=[];
  function load(surface,channel) {
    let resolve,reject;
    pending.push(new Promise((ok,fail)=>{resolve=ok;reject=fail;}));
    const t=loader.load(tileUrl(surface,channel),resolve,undefined,reject);
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.anisotropy=4;
    if(channel==='Diffuse') t.colorSpace=T.SRGBColorSpace;
    textures.push(t);
    return t;
  }
  const sand=load(biome.floor,'Diffuse'),rock=load(biome.face,'Diffuse');
  const sandNormal=load(biome.floor,'nor_gl'),rockNormal=load(biome.face,'nor_gl');
  const sandSurface=load(biome.floor,'arm'),rockSurface=load(biome.face,'arm');
  const material=new T.MeshStandardMaterial({map:sand,normalMap:sandNormal,roughnessMap:sandSurface,roughness:.98,metalness:0});
  material.normalScale.set(.72,.72);
  const basin=terrain?.research?.intake;
  const flood=terrain?.waterBody,river=terrain?.floodplain;
  const cover=flood&&river&&biome.groundCover;
  const leaves=cover&&load(cover,'Diffuse'),leafRelief=cover&&load(cover,'relief');
  const level={value:terrain?.waterLevel};
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{cliffAlbedo:{value:rock},cliffNormal:{value:rockNormal},cliffSurface:{value:rockSurface},
      fieldOrigin:{value:new T.Vector3(origin.x,0,origin.y/DEPTH)},soilTint:{value:new T.Vector3(...(biome.soilTint||[1.45,1.16,.90]))}});
    if(basin){
      const cut=basin.spec.cut;
      s.uniforms.intakeBounds={value:new T.Vector4(cut[0],cut[1],cut[2],cut[3])};
      s.uniforms.intakeWaterline={value:basin.spec.waterline};
    }
    if(flood&&river){
      s.uniforms.floodPlan={value:new T.Vector4(...flood.plan)};
      s.uniforms.floodLevel=level;s.uniforms.riverLevel={value:river.waterHeight};
    }
    if(cover)Object.assign(s.uniforms,{leafColor:{value:leaves},leafRelief:{value:leafRelief}});
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      attribute vec2 surfaceWeights;
      uniform vec3 fieldOrigin;
      ${cover?'attribute float litterfall; varying float dripCover;':''}
      ${flood&&river?'attribute float streamBank; varying float bankDistance;':''}
      varying vec2 strataWeights;
      varying vec3 strataPosition;
      varying vec3 strataNormal;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        strataWeights=surfaceWeights;
        ${cover?'dripCover=litterfall;':''}
        ${flood&&river?'bankDistance=streamBank;':''}
        strataPosition=position-fieldOrigin;
        strataNormal=normal;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D cliffAlbedo;
      uniform vec3 soilTint;
      uniform sampler2D cliffNormal;
      uniform sampler2D cliffSurface;
      ${cover?'uniform sampler2D leafColor,leafRelief; varying float dripCover;':''}
      ${flood&&river?'uniform vec4 floodPlan; uniform float floodLevel,riverLevel; varying float bankDistance;':''}
      ${basin?'uniform vec4 intakeBounds; uniform float intakeWaterline;':''}
      varying vec2 strataWeights;
      varying vec3 strataPosition;
      varying vec3 strataNormal;`)
      .replace('#include <map_fragment>',`
        vec3 wp=strataPosition;
        vec3 n=normalize(strataNormal);
        float road=clamp(strataWeights.x,0.,1.);
        float slope=1.-max(0.,n.y);
        float stone=clamp(strataWeights.y*.86+slope*2.4,0.,1.);
        // Two planar grain scales break up broad stretches of haul road.
        vec2 uv=vMapUv;
        vec3 fine=texture2D(map,uv).rgb;
        vec3 coarse=texture2D(map,mat2(.82,-.57,.57,.82)*uv*.29).rgb;
        vec3 grit=mix(fine,coarse,.27);
        float l=dot(grit,vec3(.2126,.7152,.0722));
        grit=mix(grit,l*soilTint,.50+road*.36);
        float wash=smoothstep(.29,.75,sin(wp.x*.0022+wp.z*.0011+1.1*sin(wp.z*.0017))*.5+.5);
        grit*=mix(1.02,1.24,wash)*mix(1.,1.20,road);
        // The scan is a cliff face. Project each of its tangents onto the corresponding world plane.
        vec3 weights=pow(abs(n),vec3(4.));
        weights/=max(.001,weights.x+weights.y+weights.z);
        vec2 uvX=vec2(-wp.z,wp.y)/550.,uvZ=vec2(wp.x,wp.y)/550.,uvY=wp.xz/735.;
        vec3 face=texture2D(cliffAlbedo,uvX).rgb*weights.x+texture2D(cliffAlbedo,uvY).rgb*weights.y+texture2D(cliffAlbedo,uvZ).rgb*weights.z;
        float band=.5+.5*sin(wp.y*.038+.52*sin(wp.x*.004+wp.z*.0018));
        face*=mix(vec3(.79,.76,.75),vec3(1.09,1.04,.97),smoothstep(.21,.80,band));
        vec4 cliffOrm=texture2D(cliffSurface,uvX)*weights.x+texture2D(cliffSurface,uvY)*weights.y+texture2D(cliffSurface,uvZ)*weights.z;
        vec4 orm=mix(texture2D(roughnessMap,uv),cliffOrm,stone);
        vec3 albedo=mix(grit,face,stone);
        ${flood&&river?`vec2 planAt=vec2(wp.x,wp.z*.58);
        float mainBank=1.-smoothstep(.91,1.42,length((planAt-floodPlan.xy)/floodPlan.zw));
        float stream=1.-smoothstep(.80,1.68,bankDistance);
        float shore=max(mainBank,stream),line=mix(floodLevel,riverLevel,step(mainBank+.001,stream));
        float splash=shore*(1.-smoothstep(line+3.,line+74.,wp.y+16.*(coarse.g-.2)));
        float plants=shore*(1.-smoothstep(.21,.61,slope))*(.43+.57*smoothstep(.025,.13,coarse.g));
        float green=dot(albedo,vec3(.24,.65,.11));
        albedo=mix(albedo,vec3(.022,.046,.018)+green*vec3(.78,1.18,.63),plants*.58);
        albedo=mix(albedo,albedo*vec3(.56,.73,.69),splash*.87);
        float mineral=shore*smoothstep(.15,.64,slope)*(1.-smoothstep(3.,23.,abs(wp.y-line-14.)));
        albedo+=vec3(.055,.070,.046)*mineral;`:''}
        ${cover?forestFloorColor:''}
        ${biome.researchBank?`// Weathered, pale aggregate along the eastern research bank.
        float bank=1.-smoothstep(.58,1.16,length((wp.xz-vec2(2770.,-800.))/vec2(1930.,2390.)));
        float concrete=dot(albedo,vec3(.23,.63,.14));
        albedo=mix(albedo,vec3(.045,.066,.088)+concrete*vec3(.75,.96,1.13),bank*.95);`:''}
        ${basin?`vec2 plan=vec2(wp.x,wp.z*.58);
        vec2 border=max(intakeBounds.xy-plan,plan-intakeBounds.zw);
        float intake=1.-smoothstep(0.,260.,max(border.x,border.y));
        float freshCut=intake*smoothstep(.11,.55,slope);
        float moisture=intake*(1.-smoothstep(intakeWaterline+4.,intakeWaterline+100.,wp.y));
        float lamina=smoothstep(.37,.67,.5+.5*sin(wp.y*.056+.7*sin(wp.x*.003+wp.z*.006)));
        float quartz=dot(face,vec3(.23,.63,.14));
        albedo=mix(albedo,vec3(.036,.057,.071)+quartz*mix(vec3(.49,.60,.62),vec3(.86,.85,.77),lamina),freshCut);
        albedo*=1.-.32*moisture;`:''}
        diffuseColor.rgb*=albedo*mix(.66,1.,orm.r);`)
      .replace('#include <roughnessmap_fragment>',`float roughnessFactor = max(.55, roughness * orm.g);${basin?'roughnessFactor=mix(roughnessFactor,.38,moisture);':''}${flood&&river?'roughnessFactor=mix(roughnessFactor,.38,splash*.89);':''}`)
      .replace('#include <normal_fragment_maps>',`
        vec3 detail=texture2D(normalMap,uv).xyz*2.-1.;
        detail.xy*=normalScale;
        vec3 floorNormal=normalize(tbn*detail);
        vec3 detX=texture2D(cliffNormal,uvX).xyz*2.-1.,detY=texture2D(cliffNormal,uvY).xyz*2.-1.,detZ=texture2D(cliffNormal,uvZ).xyz*2.-1.;
        vec3 relief=weights.x*vec3(0.,detX.y,-detX.x)+weights.y*vec3(detY.x,0.,detY.y)+weights.z*vec3(detZ.x,detZ.y,0.);
        vec3 cliffShading=normalize(normal+mat3(viewMatrix)*relief*.65);
        normal=normalize(mix(floorNormal,cliffShading,stone));
        ${cover?forestFloorNormal:''}`);
  };
  return {material,ready:Promise.all(pending),update:flood?()=>{level.value=terrain.waterLevel;}:null,dispose(){textures.forEach(t=>t.dispose());material.dispose();}};
}

function geometry(T,terrain,grainSize,tx,tz,canopy) {
  const p=[],n=[],uv=[],weights=[],banks=[],fall=[],indices=[];
  const {x:ox,y:oy}=terrain.origin,edge=CELLS+1;
  for(let j=0;j<=CELLS;j++) for(let i=0;i<=CELLS;i++){
    const lx=tx*SIZE+i*CELL,lz=tz*SIZE+j*CELL;
    const x=ox+lx,gy=oy+lz*DEPTH;
    const s=terrain.sample(x,gy);
    const base=terrain.baseHeight||terrain.height;
    const nx=base(x-CELL,gy)-base(x+CELL,gy);
    const nz=base(x,gy-CELL*DEPTH)-base(x,gy+CELL*DEPTH);
    const len=Math.hypot(nx,2*CELL,nz);
    // A separately meshed bridge supplies the walking surface above its lower city block.
    const visibleHeight=terrain.beneathDeck?terrain.beneathDeck(x,gy,s.height):s.height;
    p.push(x,visibleHeight,gy/DEPTH);n.push(nx/len,2*CELL/len,nz/len);
    uv.push(lx/grainSize,lz/grainSize);weights.push(s.road,s.rock);
    if(terrain.floodplain)banks.push(Math.min(2,terrain.floodplain.profile(x,gy)));
    if(canopy)fall.push(canopy(lx,lz));
    if(i<CELLS&&j<CELLS){
      const a=j*edge+i,b=a+1,c=a+edge,d=c+1;
      indices.push(a,c,b,b,c,d);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('surfaceWeights',new T.Float32BufferAttribute(weights,2));
  if(banks.length)g.setAttribute('streamBank',new T.Float32BufferAttribute(banks,1));
  if(fall.length)g.setAttribute('litterfall',new T.Float32BufferAttribute(fall,1));
  g.setIndex(indices);g.computeBoundingSphere();
  return g;
}

// survey: the real terrain painting and river (real-survey.mjs), passed to the biome's material that can show it
export function createGround(T,terrain,biome,design,survey) {
  const surface=(biome.groundMaterial||groundMaterial)(T,biome,terrain.origin,terrain,design,survey),root=new T.Group(),chunks=new Map();
  const canopy=biome.groundCover&&terrain.floodplain?litterfall(design?.wetland):null;
  let windowKey='';
  function follow(x,y,hw,hh) {
    surface.update?.();
    const ox=terrain.origin.x,oy=terrain.origin.y;
    const left=Math.floor((x-ox-hw-150)/SIZE),right=Math.floor((x-ox+hw+150)/SIZE);
    // Tall rock can project into the frustum from well outside its ground footprint.
    const top=Math.floor((y-oy-hh-1050)/(SIZE*DEPTH)),bottom=Math.floor((y-oy+hh+1150)/(SIZE*DEPTH));
    const key=[left,right,top,bottom].join(',');
    if(key===windowKey)return;
    windowKey=key;
    for(const [id,o] of chunks){
      const {tx,tz}=o.userData;
      if(tx<left-1||tx>right+1||tz<top-1||tz>bottom+1){
        root.remove(o);o.geometry.dispose();chunks.delete(id);
      }
    }
    for(let tz=top;tz<=bottom;tz++)for(let tx=left;tx<=right;tx++){
      const id=tx+','+tz;
      if(chunks.has(id))continue;
      const o=new T.Mesh(geometry(T,terrain,biome.grainSize,tx,tz,canopy),surface.material);
      o.userData={tx,tz};o.receiveShadow=true;o.castShadow=true;
      root.add(o);chunks.set(id,o);
    }
  }
  return {root,follow,ready:surface.ready,dispose(){for(const o of chunks.values())o.geometry.dispose();chunks.clear();surface.dispose();}};
}
