import * as T from '../vendor/three/three.module.min.js';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {createGround} from './ground.mjs?v=3';
import {reflectionProbe} from './reflections.mjs';
import {createOcclusion} from './occlusion.mjs?v=5';
import {surveyFor,landmarkLayer,wallLayer,sceneryLayer,contactMask,groundCoverLayer,seeThrough} from './real-survey.mjs?v=19';

const DEPTH=.58,UP=Math.sqrt(1-DEPTH*DEPTH);
const biomeLibrary=import('./biomes.mjs'+new URL(import.meta.url).search);

export async function openField(map,isCurrent) {
  const {biomes}=await biomeLibrary;
  const biome=biomes[map.regional.design.biome];
  if(!biome)throw new Error('Unknown biome '+map.regional.design.biome);
  const [layers,groundFactory]=await Promise.all([biome.loadLayers(),biome.loadGround?.()||createGround]);
  if(!isCurrent())return null;
  const terrain=window.PF.worldTerrain.forMap(map);
  const compact=matchMedia('(pointer:coarse)').matches;
  // alpha: the same canvas also carries the actors, drawn alone over a clear background (drawActor below)
  const gpu=new T.WebGLRenderer({antialias:!compact,alpha:true,powerPreference:'high-performance'});
  gpu.outputColorSpace=T.SRGBColorSpace;
  gpu.toneMapping=T.ACESFilmicToneMapping;
  gpu.toneMappingExposure=biome.exposure;
  gpu.shadowMap.enabled=true;gpu.shadowMap.type=T.PCFSoftShadowMap;
  gpu.shadowMap.autoUpdate=false;
  const scene=new T.Scene();
  scene.background=new T.Color(biome.sky);
  if(biome.fog)scene.fog=new T.Fog(biome.fog.color,biome.fog.near,biome.fog.far);
  const probe=reflectionProbe(T,biome);
  scene.environment=probe;scene.environmentIntensity=biome.indoor?.58:.32;
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,23000);
  const sky=new T.HemisphereLight(biome.skylight,biome.bounce,biome.skyIntensity);
  const sun=new T.DirectionalLight(biome.sun,biome.sunIntensity);
  sun.castShadow=true;sun.shadow.mapSize.setScalar(compact?1024:2048);
  sun.shadow.camera.near=400;sun.shadow.camera.far=15000;
  sun.shadow.bias=-.00026;sun.shadow.normalBias=2.4;
  scene.add(sky,sun,sun.target);
  // a place rebuilt on its real terrain: its painted survey and river on the ground, its 3D landmarks on top (real-survey.mjs)
  const survey=surveyFor(map);
  if(survey){survey.contact=contactMask(T,survey);survey.reveal=seeThrough(T);}
  // where the hero stood last frame (drawActor), for seeing him through what stands in front of him
  const heroAt=new T.Vector3(0,-1e9,0);
  // real land under a clear sky: a strong warm sun, a weaker blue sky filling the shade, light bounced off red earth
  if(survey){sun.intensity=biome.sunIntensity*1.45;sun.color.set(0xfff0dc);sky.intensity=biome.skyIntensity*.58;sky.color.set(0xbcd3f0);sky.groundColor.set(0x8f6b4c);}
  const ground=groundFactory(T,terrain,biome,map.regional.design,survey);
  const art=layers.map(create=>create(T,map,terrain,GLTFLoader,ground));
  if(survey?.landmarks.length)art.push(landmarkLayer(T,survey,terrain,GLTFLoader));
  if(survey?.wall)art.push(wallLayer(T,survey,terrain,GLTFLoader));
  if(survey?.scenery.length)art.push(sceneryLayer(T,survey,terrain,GLTFLoader));
  // ground cover goes last: it reads the footprints the layers above stamp as they load
  if(survey)art.push(groundCoverLayer(T,survey,terrain,Promise.all(art.map(a=>a.ready))));
  scene.add(ground.root,...art.map(a=>a.root));
  const occlusion=createOcclusion(T,gpu,scene,camera,compact);
  // ---- Actors (the hero) are drawn by this renderer, after the world, into the same canvas: they are lit like the
  // world, tested against the world's depth, and need no renderer or copy of their own.
  // They have a scene of their own (no background, so the world's depth stays) that carries the world's sky and sun.
  const actorScene=new T.Scene(),actorGroup=new T.Group();actorGroup.name='actors';
  actorScene.environment=probe;actorScene.environmentIntensity=scene.environmentIntensity;actorScene.fog=scene.fog;
  const worldSky=new T.HemisphereLight(),worldSun=new T.DirectionalLight();
  // The night streets are dark. A soft studio fill keeps a character readable without washing out the world's light.
  const actorSky=new T.HemisphereLight(0xe5efff,0xae9083,.9),actorKey=new T.DirectionalLight(0xffe7d3,1.0),actorGlow=new T.DirectionalLight(0xffffff,0);
  actorKey.position.set(-3,4,4);
  actorScene.add(actorGroup,worldSky,worldSun,worldSun.target,actorSky,actorKey,actorGlow);
  // His shadow is the sun's: a small shadow map of his own, redrawn with him (only he is in it, so it is cheap; redrawing
  // the whole world's shadows every frame is not), caught by an invisible sheet lying on the ground under his feet.
  const SHADE=380;
  worldSun.castShadow=true;worldSun.shadow.mapSize.setScalar(compact?256:512);
  Object.assign(worldSun.shadow.camera,{left:-SHADE,right:SHADE,top:SHADE,bottom:-SHADE,near:200,far:4200});
  worldSun.shadow.camera.updateProjectionMatrix();worldSun.shadow.bias=-.0006;
  const shadeSheet=new T.Mesh(new T.PlaneGeometry(2*SHADE,2*SHADE).rotateX(-Math.PI/2),
    new T.ShadowMaterial({opacity:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
  shadeSheet.receiveShadow=true;actorScene.add(shadeSheet);
  let shadeFor=null;
  // Enemies (engine/foes3d.mjs) are drawn together, once a frame, before the hero: they sort among themselves and
  // against him by real depth. Each one is then copied to the 2D canvas at its own turn in the game's draw order.
  // They have their own scene with a fixed set of lights (changing a scene's lights between passes makes three.js
  // re-check every material), and their own sun shadow over the whole screen (each enemy brings a sheet that catches it).
  const foeScene=new T.Scene(),foeGroup=new T.Group();foeGroup.name='foes';
  foeScene.environment=probe;foeScene.environmentIntensity=scene.environmentIntensity;foeScene.fog=scene.fog;
  const foeSky=new T.HemisphereLight(),foeSun=new T.DirectionalLight();
  const foeFill=new T.HemisphereLight(0xe5efff,0xae9083,.9),foeKey=new T.DirectionalLight(0xffe7d3,1.0);
  foeKey.position.set(-3,4,4);
  foeSun.castShadow=true;foeSun.shadow.mapSize.setScalar(2048);foeSun.shadow.bias=-.0006;
  foeScene.add(foeGroup,foeSky,foeSun,foeSun.target,foeFill,foeKey);
  let foeReach=0;
  let layerFrame=-1,heroPasses=0;
  function lightActors(){
    worldSky.color.copy(sky.color);worldSky.groundColor.copy(sky.groundColor);worldSky.intensity=sky.intensity;
    worldSun.color.copy(sun.color);worldSun.intensity=sun.intensity;
  }
  // where a point of the 2D game stands in the 3D world. offset is the game's ground offset there (dun.js groundOffset), lift its height off the ground
  function spot(x,gy,offset,lift,into){
    return into.set(x,seen.referenceHeight-offset/UP+lift/UP,gy/DEPTH);
  }
  function drawFoes(){
    if(disposed||!ready||!frames||!seen||gpu.getContext().isContextLost())return false;
    foeSky.color.copy(sky.color);foeSky.groundColor.copy(sky.groundColor);foeSky.intensity=sky.intensity;
    foeSun.color.copy(sun.color);foeSun.intensity=sun.intensity;
    // the sun's shadow covers the ground on screen, centred where the camera looks
    const {hw,hh,referenceHeight}=seen,reach=Math.ceil((Math.hypot(hw,hh/DEPTH)+320)/64)*64;
    if(reach!==foeReach){
      foeReach=reach;
      Object.assign(foeSun.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach,near:200,far:9000});
      foeSun.shadow.camera.updateProjectionMatrix();
    }
    foeSun.target.position.set(seenX,referenceHeight,seenY/DEPTH);
    foeSun.position.copy(sun.position).sub(sun.target.position).setLength(4500).add(foeSun.target.position);
    foeSun.target.updateMatrixWorld();
    const auto=gpu.autoClear;
    gpu.autoClear=false;gpu.shadowMap.needsUpdate=true;
    gpu.setClearColor(0x000000,0);gpu.clear(true,false,false);
    try{gpu.render(foeScene,camera);}
    finally{gpu.autoClear=auto;}
    layerFrame=frames;patch=null;
    return true;
  }
  // copy the part of the actor picture around a foe: (x,y) its feet on the 2D canvas, the rest its reach in game units
  function copyFoe(g,x,y,halfWidth,above,below,offset){
    if(layerFrame!==frames)return false;
    const {hw,hh}=seen,ppu=lastW/(2*hw),fromX=seenX-hw,fromY=seenY-hh;
    const left=Math.max(0,Math.floor((x-halfWidth-fromX)*ppu)),right=Math.min(lastW,Math.ceil((x+halfWidth-fromX)*ppu));
    const top=Math.max(0,Math.floor((y+offset-above-fromY)*ppu)),bottom=Math.min(lastH,Math.ceil((y+offset+below-fromY)*ppu));
    if(right<=left||bottom<=top)return true;
    g.drawImage(gpu.domElement,left,top,right-left,bottom-top,fromX+left/ppu,fromY+top/ppu-offset,(right-left)/ppu,(bottom-top)/ppu);
    return true;
  }
  // ---- The frame's depth as a picture, for the skills' shape layer (gfx.js), which has a graphics context of its
  // own and cannot see this one's depth buffer. World, enemies and hero are drawn once more with a material that
  // writes how far each point is (three bytes), at half size, and that picture is laid in a corner of the canvas.
  const depthTarget=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,stencilBuffer:false});
  const depthLook=new T.ShaderMaterial({side:T.DoubleSide,toneMapped:false,
    vertexShader:`#include <common>
#include <batching_pars_vertex>
#include <skinning_pars_vertex>
varying float along;
void main(){
  #include <batching_vertex>
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  along=gl_Position.z*.5+.5;
}`,
    fragmentShader:`varying float along;
void main(){float d=clamp(along,0.,.999999);vec3 e=fract(d*vec3(1.,256.,65536.));e.xy-=e.yz/256.;gl_FragColor=vec4(e,1.);}`});
  const depthShow=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{map:{value:depthTarget.texture}},depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform sampler2D map;varying vec2 at;void main(){gl_FragColor=texture2D(map,at);}'}));
  depthShow.frustumCulled=false;
  const depthScene=new T.Scene(),depthCamera=new T.Camera(),far=new T.Color(0xffffff);
  depthScene.add(depthShow);
  // depthDue: a depth picture should be drawn once behind the loading curtain. Linking is not all of it: the graphics
  // driver (ANGLE on D3D11) finishes each program on its first real draw, ~20ms apiece, so the first skill froze anyway.
  let depthFrame=-1,depthInfo=null,heroLinking=false,depthDue=true,depthPrimed=false;
  // The depth picture draws everything with the one material above, and three.js links a program for each kind of
  // surface it meets (plain, instanced, batched, skinned, with face shapes) on the first frame it draws one: a 300ms
  // freeze at the first skill of a fight. Link them ahead, in parallel, as the map and each model arrive (into: the stage it is drawn in).
  function warmDepth(object,into=object){
    const swapped=[];
    object.traverse(o=>{if((o.isMesh||o.isPoints||o.isLine)&&o.material){swapped.push([o,o.material]);o.material=depthLook;}});
    if(!swapped.length)return Promise.resolve();
    gpu.setRenderTarget(depthTarget);
    let set;
    try{set=gpu.compile(object,camera,into);}
    finally{gpu.setRenderTarget(null);for(const [o,m] of swapped)o.material=m;}
    return settle(set);
  }
  // three's compileAsync keeps polling its materials after the map has been left and they are disposed, and then throws
  // (reading 'isReady' of undefined). Link with compile() and wait here, giving up once this renderer is gone.
  function settle(materials){
    return new Promise(done=>{const check=()=>{
      if(disposed)return done();
      for(const m of materials){const p=gpu.properties.get(m)?.currentProgram;if(!p||p.isReady())materials.delete(m);}
      if(materials.size)setTimeout(check,10);else done();};check();});
  }
  const linkAll=(object,into)=>settle(gpu.compile(object,camera,into));
  function depthPicture(){
    if(disposed||!ready||!frames||!seen||gpu.getContext().isContextLost())return null;
    if(depthFrame===frames)return depthInfo;
    const width=Math.max(1,lastW>>1),height=Math.max(1,lastH>>1);
    if(depthTarget.width!==width||depthTarget.height!==height)depthTarget.setSize(width,height);
    const auto=gpu.autoClear,background=scene.background;
    try{
      gpu.setRenderTarget(depthTarget);gpu.setClearColor(far,1);gpu.autoClear=false;gpu.clear(true,true,false);
      scene.background=null;
      for(const stage of [scene,foeScene,actorScene]){
        const override=stage.overrideMaterial;
        stage.overrideMaterial=depthLook;
        try{occlusion.solid(()=>gpu.render(stage,camera));}finally{stage.overrideMaterial=override;}
      }
      gpu.setRenderTarget(null);
      gpu.setViewport(0,0,width,height);
      gpu.render(depthScene,depthCamera);
    }finally{
      scene.background=background;gpu.setRenderTarget(null);gpu.setViewport(0,0,lastW,lastH);gpu.autoClear=auto;
    }
    layerFrame=-1;depthFrame=frames;
    const {hw,hh}=seen;
    // slack: an effect on a fighter is drawn although the fighter's body is a little nearer than the effect's own spot
    depthInfo={canvas:gpu.domElement,left:seenX-hw,top:seenY-hh,invWidth:1/(2*hw),invHeight:1/(2*hh),scaleX:width/lastW,scaleY:height/lastH,
      base:11000+seenY*UP/DEPTH-camera.near,range:camera.far-camera.near,slack:70};
    return depthInfo;
  }
  let seen=null,seenX=0,seenY=0,patch=null;
  const kept=document.createElement('canvas').getContext('2d');
  // place: {x,gy} ground position, {drawX,drawY} where that point is on the 2D canvas, scale (world units per model unit),
  // halfW/lo/hi the model's extent in model units, light an optional coloured skill light. fresh=false repeats the last picture.
  function drawActor(g,place,fresh){
    if(disposed||!ready||!frames||!seen||gpu.getContext().isContextLost())return false;
    const {hw,hh,referenceHeight}=seen,ppu=lastW/(2*hw);
    if(fresh||!patch){
      const cx=(place.x-(seenX-hw))*ppu,cy=(place.gy-(seenY-hh))*ppu,reach=place.scale*ppu;
      const fall=SHADE*ppu;
      const left=Math.max(0,Math.floor(cx-Math.max(place.halfW*reach,fall))),right=Math.min(lastW,Math.ceil(cx+Math.max(place.halfW*reach,fall)));
      const top=Math.max(0,Math.floor(cy-Math.max(place.hi*reach,fall*DEPTH))),bottom=Math.min(lastH,Math.ceil(cy+Math.max(-place.lo*reach,fall*DEPTH)));
      patch={left,top,width:right-left,height:bottom-top,cx,cy};
      if(patch.width<=0||patch.height<=0)return true;
      // Heights are drawn at full size by the game (its floor is squeezed, its figures are not): stretch to match.
      actorGroup.position.set(place.x,referenceHeight,place.gy/DEPTH);
      heroAt.set(place.x,terrain.sample(place.x,place.gy).height+150,place.gy/DEPTH);
      actorGroup.scale.set(place.scale,place.scale/UP,place.scale);
      actorGroup.updateMatrixWorld(true);
      const glow=place.light;
      if(glow){
        actorGlow.color.setRGB(glow.c[0]/255,glow.c[1]/255,glow.c[2]/255,T.SRGBColorSpace);
        actorGlow.intensity=Math.max(0,glow.s-.25)*1.8;actorGlow.position.set(glow.dx*2,1.4,-glow.dy*2);
      }else actorGlow.intensity=0;
      lightActors();
      // the sun stands where the world's sun stands, aimed at his feet
      worldSun.target.position.copy(actorGroup.position);
      worldSun.position.copy(sun.position).sub(sun.target.position).setLength(2200).add(actorGroup.position);
      worldSun.target.updateMatrixWorld();
      shadeSheet.position.copy(actorGroup.position);shadeSheet.position.y+=9;
      const figure=actorGroup.children[0];
      if(figure&&(shadeFor!==figure||figure.userData.surfaceChanged)){
        // the first figure on this map keeps the loading curtain up until its depth programs are linked (world-view.js)
        const first=!shadeFor;
        shadeFor=figure;figure.userData.surfaceChanged=false;
        figure.traverse(o=>{if(o.isMesh)o.castShadow=true;});
        const linked=warmDepth(figure,actorScene).catch(()=>{});
        if(first){heroLinking=true;linked.finally(()=>{heroLinking=false;});}
      }
      gpu.shadowMap.needsUpdate=true;
      const auto=gpu.autoClear;
      gpu.autoClear=false;
      gpu.setScissor(left,lastH-bottom,patch.width,patch.height);gpu.setScissorTest(true);
      // Over this frame's enemies he is simply added (depth sorts them); otherwise his part of the canvas is cleared first.
      if(layerFrame!==frames||heroPasses){gpu.setClearColor(0x000000,0);gpu.clear(true,false,false);}
      heroPasses++;
      try{gpu.render(actorScene,camera);}
      finally{gpu.setScissorTest(false);gpu.autoClear=auto;}
    }
    if(patch.width<=0||patch.height<=0)return true;
    // The canvas is reused for the effects later in the frame. Keep his picture, so drawing him again over the
    // effects (the hero is shown on top of his own skill) is a copy and not a second render.
    if(!patch.kept){
      if(kept.canvas.width<patch.width||kept.canvas.height<patch.height){
        kept.canvas.width=Math.max(kept.canvas.width,Math.ceil(patch.width/64)*64);kept.canvas.height=Math.max(kept.canvas.height,Math.ceil(patch.height/64)*64);
      }
      kept.globalCompositeOperation='copy';
      kept.drawImage(gpu.domElement,patch.left,patch.top,patch.width,patch.height,0,0,patch.width,patch.height);
      patch.kept=true;
    }
    g.drawImage(kept.canvas,0,0,patch.width,patch.height,
      place.drawX+(patch.left-patch.cx)/ppu,place.drawY+(patch.top-patch.cy)/ppu,patch.width/ppu,patch.height/ppu);
    // only while the curtain is up: the depth pass reuses this canvas, so enemies copied after it would miss this frame
    if(depthDue&&!heroLinking&&globalThis.ENG?.load?.busy){depthDue=false;depthPicture();depthPrimed=true;}
    return true;
  }
  // The pose is solved with the model at the origin, then the group carries it to its place.
  function restActors(){
    actorGroup.position.set(0,0,0);actorGroup.scale.set(1,1,1);actorGroup.updateMatrixWorld(true);
  }
  const actors={group:actorGroup,draw:drawActor,rest:restActors,frame:()=>frames,shadows:true,
    foes:foeGroup,spot,drawFoes,copyFoe,UP,T,depthPicture,
    // Draw a scene of the engine's (effects: engine/effects.js) over this frame's depth and lay the whole picture on a 2D layer.
    // It takes the canvas the actors were drawn in, so it comes after every enemy and hero has been copied out.
    drawOver(g,layer,mode){
      if(disposed||!ready||!frames||!seen||!g||gpu.getContext().isContextLost())return false;
      const auto=gpu.autoClear;
      gpu.autoClear=false;gpu.setClearColor(0x000000,0);gpu.clear(true,false,false);
      try{gpu.render(layer,camera);}finally{gpu.autoClear=auto;}
      layerFrame=-1;
      const {hw,hh}=seen,mixing=g.globalCompositeOperation;
      g.globalCompositeOperation=mode;
      g.drawImage(gpu.domElement,0,0,lastW,lastH,seenX-hw,seenY-hh,2*hw,2*hh);
      g.globalCompositeOperation=mixing;
      return true;
    },
    // link a model's shaders for this renderer ahead of its first frame
    warm(object){
      // textures too: their first upload is as slow as a shader link
      object.traverse(o=>{for(const m of [].concat(o.material||[]))for(const k of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','aoMap']){
        if(m[k]?.isTexture)gpu.initTexture(m[k]);}});
      return Promise.all([linkAll(object,foeScene),warmDepth(object,foeScene)]).then(r=>{depthDue=true;return r;});
    }};
  const target=new T.Vector3();
  let lastTime=null,elapsed=0,frames=0,draws=0,triangles=0,ready=false,disposed=false;
  const born=performance.now();
  let firstFrameMs=null,readyMs=null,lastW=0,lastH=0;
  // Render detail comes from the engine's quality table (engine/quality.js).
  const detail=globalThis.ENG?.q?.view||{worldWidth:compact?960:1536,aniso:4};
  const widths=[detail.worldWidth,800,672];
  let tier=0,sampleStart=0,sampleFrames=0,fastSamples=0;
  let shadowX,shadowZ,shadowY,shadowExtent,shadowAt=-Infinity,shadowUpdates=0;
  // Link every material's shader before the first frame. With parallel compilation the page stays responsive
  // (the loading curtain keeps animating) instead of freezing inside the first draw.
  async function warmShaders(){
    scene.updateMatrixWorld(true);
    const waits=[linkAll(scene)];
    // Reflection and mirror passes draw the same materials into a texture, which is a second set of programs.
    if(ground.beforeRender||art.some(a=>a.beforeRender)){
      const probeTarget=new T.WebGLRenderTarget(4,4);
      gpu.setRenderTarget(probeTarget);
      try{waits.push(linkAll(scene));}finally{gpu.setRenderTarget(null);}
      waits.push(waits[1].finally(()=>probeTarget.dispose()));
    }
    waits.push(warmDepth(scene));
    await Promise.all(waits);
  }
  // Surfaces are seen at a shallow angle: raise every colour map to the quality table's anisotropy before its first upload.
  function sharpenTextures(){
    const level=Math.min(detail.aniso,gpu.capabilities.getMaxAnisotropy());
    scene.traverse(o=>{
      for(const m of [].concat(o.material||[]))for(const k of ['map','normalMap','roughnessMap','emissiveMap']){
        const t=m[k];
        if(t?.isTexture&&t.anisotropy<level){t.anisotropy=level;t.needsUpdate=true;}
      }
    });
  }
  const assetsReady=Promise.all([ground.ready,...art.map(a=>a.ready)]).then(async()=>{
    if(disposed)return;
    for(const a of art)if(a.root.userData.error)throw new Error(a.root.userData.error);
    occlusion.prepare();
    sharpenTextures();
    try{await warmShaders();}catch(cause){console.warn('3D field shaders:',cause?.message||cause);}
    if(disposed)return;
    // What hides an actor is surveyed for the whole map now, so play never reads the GPU back (occlusion.mjs).
    occlusion.survey(terrain,(x,y,hw,hh,height)=>ground.follow(x,y,hw,hh,height,0,.21),
      seconds=>{elapsed+=seconds;for(const layer of art)layer.update(seconds,elapsed,.21);});
    ready=true;readyMs=Math.round(performance.now()-born);
  });
  function draw(g,view,x,y,time){
    if(disposed||!ready||gpu.getContext().isContextLost())return false;
    const {hw,hh,referenceHeight}=view;
    const now=performance.now();
    occlusion.collect();
    if(compact){
      if(!sampleStart||document.hidden||now-sampleStart>4500){sampleStart=now;sampleFrames=0;}
      if(now-sampleStart>=2000){
        const ms=(now-sampleStart)/Math.max(sampleFrames,1);
        if(ms>49&&tier<widths.length-1){tier++;fastSamples=0;}
        else if(ms<36&&tier>0){if(++fastSamples>=6){tier--;fastSamples=0;}}
        else fastSamples=0;
        sampleStart=now;sampleFrames=0;
      }
      sampleFrames++;
    }
    const width=Math.max(1,Math.min(g.canvas.width,compact?widths[tier]:detail.worldWidth));
    const height=Math.max(1,Math.round(width*hh/hw));
    if(width!==lastW||height!==lastH){
      gpu.setSize(width,height,false);lastW=width;lastH=height;
    }
    const pixelsPerUnit=width/(2*hw);
    const groundChanged=ground.follow(x,y,hw,hh,referenceHeight,time,pixelsPerUnit);
    const dt=lastTime===null?0:Math.max(0,Math.min(.12,time-lastTime));
    lastTime=time;elapsed+=dt;
    for(const layer of art)layer.update(dt,elapsed,pixelsPerUnit);
    if(camera.right!==hw||camera.top!==hh){
      camera.left=-hw;camera.right=hw;camera.top=hh;camera.bottom=-hh;
      camera.updateProjectionMatrix();
    }
    target.set(x,referenceHeight,y/DEPTH);
    camera.position.set(x,referenceHeight+DEPTH*11000,target.z+UP*11000);
    camera.lookAt(target);
    if(survey){camera.updateMatrixWorld();survey.reveal.uniforms.revealHero.value.copy(heroAt).applyMatrix4(camera.matrixWorldInverse);}
    // Snap shadow focus to a coarse grid; subpixel camera motion leaves the map stable.
    const cx=Math.round(x/128)*128,cz=Math.round(target.z/128)*128;
    const extent=Math.ceil(Math.max(2200,hw+650,hh/DEPTH+620)/128)*128;
    if(extent!==shadowExtent){
      Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent});
      sun.shadow.camera.updateProjectionMatrix();
    }
    if(groundChanged||cx!==shadowX||cz!==shadowZ||extent!==shadowExtent||Math.abs(referenceHeight-shadowY)>48||now-shadowAt>(compact?420:150)){
      sun.target.position.set(cx,referenceHeight,cz);
      sun.position.set(cx-3400,referenceHeight+4900,cz-2300);
      shadowX=cx;shadowZ=cz;shadowY=referenceHeight;shadowExtent=extent;shadowAt=now;shadowUpdates++;
      gpu.shadowMap.needsUpdate=true;
    }
    // Complete planar reflections before Three prepares the camera's transparent
    // draw list. Each camera pass gets its own clipping and material state.
    ground.beforeRender?.(gpu,scene,camera);
    for(const layer of art)layer.beforeRender?.(gpu,scene,camera);
    gpu.render(scene,camera);
    g.drawImage(gpu.domElement,x-hw,y-hh,hw*2,hh*2);
    if(!frames) firstFrameMs=Math.round(performance.now()-born);
    seen=view;seenX=x;seenY=y;patch=null;heroPasses=0;
    frames++;draws=gpu.info.render.calls;triangles=gpu.info.render.triangles;
    occlusion.capture(view,x,y,time);
    return true;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    // actor models belong to the engine (playable-human.mjs): hand them back untouched
    actorGroup.clear();foeGroup.clear();
    worldSun.shadow.dispose();shadeSheet.geometry.dispose();shadeSheet.material.dispose();
    foeSun.shadow.dispose();depthTarget.dispose();depthLook.dispose();depthShow.geometry.dispose();depthShow.material.dispose();
    occlusion.dispose();
    for(const layer of art)layer.dispose?.();
    ground.dispose();sun.shadow.dispose();probe.dispose();gpu.dispose();gpu.forceContextLoss();
  }
  return {draw,dispose,assetsReady,actors,actorMask:occlusion.mask,linking:()=>heroLinking||!depthPrimed,status:()=>({ready,frames,draws,triangles,firstFrameMs,readyMs,occlusion:occlusion.status(),
    width:lastW,height:lastH,shadowUpdates,chunks:ground.root.children.length,geometry:gpu.info.memory.geometries,
    textures:gpu.info.memory.textures,models:art.map(a=>a.root.name)})};
}
