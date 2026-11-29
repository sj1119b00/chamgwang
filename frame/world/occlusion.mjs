// The combat sprites render in the original canvas. Sample the actual scene depth
// in a separate, reduced-resolution pass and clip those sprites in their own draw order.
const DEPTH=.58,UP=Math.sqrt(1-DEPTH*DEPTH);
export function createOcclusion(T,gpu,scene,camera,compact){
  const material=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,blending:T.NoBlending});
  const white=new T.Color(0xffffff);
  const target=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,stencilBuffer:false});
  let sample=null,spare=null,reading=false,disposed=false,last=-Infinity,reads=0,masks=0;
  const hidden=[],dynamic=[],apertures=[],drawables=[],previous=[];
  function prepare(){
    scene.traverse(o=>{
      const m=o.material;
      if(o.userData.actorWindowDepth)apertures.push(o);
      if(o.userData.dynamicActorDepth)dynamic.push(o);
      else if(o.userData.ignoreActorDepth||(o.isMesh||o.isLine||o.isSprite||o.isPoints)&&(m?.depthWrite===false||m?.transparent&&m.opacity<.75))hidden.push(o);
    });
  }
  function swapDepth(o){
    if(!o.material||!(o.isMesh||o.isLine||o.isSprite||o.isPoints))return;
    drawables.push(o);previous.push(o.material);
    o.material=o.userData.actorWindowActive?o.userData.actorWindowDepth:material;
  }
  function capture(view,x,y,time){
    if(reading||disposed)return;
    const moved=sample&&(Math.abs(x-sample.x)>view.hw*.18||Math.abs(y-sample.y)>view.hh*.18||sample.hw!==view.hw);
    if(!moved&&time-last<(compact?.12:.085))return;
    const {hw,hh,referenceHeight}=view,width=compact?240:400,height=Math.max(1,Math.round(width*hh/hw));
    if(target.width!==width||target.height!==height)target.setSize(width,height);
    const background=scene.background,override=scene.overrideMaterial,auto=gpu.shadowMap.autoUpdate;
    // An active canopy window must also exist in the sampled depth. Keep the tree's depth
    // everywhere else, so enemies and geometry outside the hero's aperture remain occluded.
    const windowed=apertures.some(o=>o.userData.actorWindowActive);
    const visible=hidden.filter(o=>o.visible);
    for(const o of dynamic)if(o.visible&&o.userData.skipActorDepth)visible.push(o);
    const size=width*height*4,bytes=spare?.length===size?spare:new Uint8Array(size);
    spare=null;
    const next={x,y,hw,hh,referenceHeight,width,height,bytes,near:camera.near,far:camera.far};
    last=time;reading=true;
    try{
      scene.background=white;scene.overrideMaterial=windowed?null:material;gpu.shadowMap.autoUpdate=false;
      for(const o of visible)o.visible=false;
      // Terrain chunks stream as the camera moves, including after prepare(). Take
      // the live set or an incoming ground tile would paint albedo into packed depth.
      if(windowed)scene.traverseVisible(swapDepth);
      gpu.setRenderTarget(target);gpu.render(scene,camera);
      const pending=gpu.readRenderTargetPixelsAsync(target,0,0,width,height,bytes);
      pending.then(()=>{if(!disposed){spare=sample?.bytes;sample=next;reads++;}}).catch(()=>{}).finally(()=>{reading=false;});
    }finally{
      for(const o of visible)o.visible=true;
      if(windowed){for(let i=0;i<previous.length;i++)drawables[i].material=previous[i];drawables.length=previous.length=0;}
      scene.background=background;scene.overrideMaterial=override;gpu.shadowMap.autoUpdate=auto;
      gpu.setRenderTarget(null);
    }
  }
  function mask(x,gy,elevation,halfWidth,above,below){
    const s=sample;
    if(!s)return null;
    const stepX=2*s.hw/s.width,stepY=2*s.hh/s.height,left=s.x-s.hw;
    const yShift=(s.referenceHeight-elevation)*UP,top=s.y-s.hh-yShift;
    const x0=Math.max(0,Math.floor((x-halfWidth-left)/stepX)),x1=Math.min(s.width,Math.ceil((x+halfWidth-left)/stepX));
    const y0=Math.max(0,Math.floor((gy-above-top)/stepY)),y1=Math.min(s.height,Math.ceil((gy+below-top)/stepY));
    if(x1<=x0||y1<=y0)return null;
    // For an upright actor, the sample at its head is physically closer to the camera
    // than one at its feet. A small depth bias keeps a contact shadow on its own floor.
    const footDepth=11000+(s.referenceHeight-elevation)*DEPTH+(s.y-gy)*UP/DEPTH;
    const bias=18,range=s.far-s.near;
    let clip=null;
    for(let j=y0;j<y1;j++){
      const by=top+j*stepY,dy=by+stepY*.5-gy;
      const d=footDepth+(dy<0?dy*DEPTH/UP:-dy*UP/DEPTH)-bias;
      let run=-1,offset=((s.height-j-1)*s.width+x0)*4;
      for(let i=x0;i<=x1;i++,offset+=4){
        let obscured=false;
        if(i<x1){
          const fraction=s.bytes[offset]/256+s.bytes[offset+1]/65536+s.bytes[offset+2]/16777216;
          obscured=s.near+range*fraction<d;
        }
        if(obscured&&run<0)run=i;
        if(!obscured&&run>=0){
          if(!clip){
            clip=new Path2D();
            clip.rect(x-halfWidth-4096,gy-above-4096,halfWidth*2+8192,above+below+8192);
          }
          clip.rect(left+run*stepX,by,(i-run)*stepX,stepY);
          run=-1;
        }
      }
    }
    if(clip)masks++;
    return clip;
  }
  return {prepare,capture,mask,status:()=>({reads,masks,width:target.width,height:target.height}),
    dispose(){disposed=true;sample=spare=null;target.dispose();material.dispose();}};
}
