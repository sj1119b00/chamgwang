import * as T from '../vendor/three/three.module.min.js';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {createGround} from './ground.mjs?v=2';
import {reflectionProbe} from './reflections.mjs';
import {createOcclusion} from './occlusion.mjs';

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
  const gpu=new T.WebGLRenderer({antialias:!compact,alpha:false,powerPreference:'high-performance'});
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
  const ground=groundFactory(T,terrain,biome,map.regional.design);
  const art=layers.map(create=>create(T,map,terrain,GLTFLoader,ground));
  scene.add(ground.root,...art.map(a=>a.root));
  const occlusion=createOcclusion(T,gpu,scene,camera,compact);
  const target=new T.Vector3();
  let lastTime=null,elapsed=0,frames=0,draws=0,triangles=0,ready=false,disposed=false;
  const born=performance.now();
  let firstFrameMs=null,readyMs=null,lastW=0,lastH=0;
  const widths=[960,800,672];
  let tier=0,sampleStart=0,sampleFrames=0,fastSamples=0;
  let shadowX,shadowZ,shadowY,shadowExtent,shadowAt=-Infinity,shadowUpdates=0;
  const assetsReady=Promise.all([ground.ready,...art.map(a=>a.ready)]).then(()=>{
    if(disposed)return;
    for(const a of art)if(a.root.userData.error)throw new Error(a.root.userData.error);
    occlusion.prepare();ready=true;readyMs=Math.round(performance.now()-born);
  });
  function draw(g,view,x,y,time){
    if(disposed||!ready||gpu.getContext().isContextLost())return false;
    const {hw,hh,referenceHeight}=view;
    const now=performance.now();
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
    const width=Math.max(1,Math.min(g.canvas.width,compact?widths[tier]:1536));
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
    for(const layer of art)layer.beforeRender?.(gpu,scene,camera);
    gpu.render(scene,camera);
    g.drawImage(gpu.domElement,x-hw,y-hh,hw*2,hh*2);
    if(!frames) firstFrameMs=Math.round(performance.now()-born);
    frames++;draws=gpu.info.render.calls;triangles=gpu.info.render.triangles;
    occlusion.capture(view,x,y,time);
    return true;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    occlusion.dispose();
    for(const layer of art)layer.dispose?.();
    ground.dispose();sun.shadow.dispose();probe.dispose();gpu.dispose();gpu.forceContextLoss();
  }
  return {draw,dispose,assetsReady,actorMask:occlusion.mask,status:()=>({ready,frames,draws,triangles,firstFrameMs,readyMs,occlusion:occlusion.status(),
    width:lastW,height:lastH,shadowUpdates,chunks:ground.root.children.length,geometry:gpu.info.memory.geometries,
    textures:gpu.info.memory.textures,models:art.map(a=>a.root.name)})};
}
