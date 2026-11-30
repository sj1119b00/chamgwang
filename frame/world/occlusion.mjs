// The combat sprites render in the original canvas. Sample the actual scene depth
// in a separate, reduced-resolution pass and clip those sprites in their own draw order.
//
// Reading a GPU picture back to the page makes the page wait for the GPU (40-50ms in a busy fight, by any
// route: getBufferSubData, readPixels, VideoFrame.copyTo). So the depth of the whole map is surveyed once,
// behind the loading curtain, and play reads nothing back. Only the few places that change what hides an actor
// while the hero stands in them (a canopy window, a see-through hall) still take a live picture.
const DEPTH=.58,UP=Math.sqrt(1-DEPTH*DEPTH),WIDE=2,DISTANCE=11000;
export function createOcclusion(T,gpu,scene,camera,compact){
  const wide=new T.OrthographicCamera();
  const material=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,blending:T.NoBlending});
  const white=new T.Color(0xffffff);
  const target=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,stencilBuffer:false});
  let sample=null,spare=null,reading=false,disposed=false,last=-Infinity,reads=0,masks=0;
  let pack=null,packSize=0,queued=null;
  // the surveyed map: depth pictures that together cover every place an actor can stand
  let tiles=[],movers=[];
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
  // Draw packed depth through `lens` into the target. `skip` are extra objects left out of the picture.
  function renderDepth(lens,width,height,skip){
    if(target.width!==width||target.height!==height)target.setSize(width,height);
    const background=scene.background,override=scene.overrideMaterial,auto=gpu.shadowMap.autoUpdate;
    // An active canopy window must also exist in the sampled depth. Keep the tree's depth
    // everywhere else, so enemies and geometry outside the hero's aperture remain occluded.
    const windowed=apertures.some(o=>o.userData.actorWindowActive);
    const visible=hidden.filter(o=>o.visible);
    for(const o of dynamic)if(o.visible&&o.userData.skipActorDepth)visible.push(o);
    if(skip)for(const o of skip)if(o.visible)visible.push(o);
    try{
      scene.background=white;scene.overrideMaterial=windowed?null:material;gpu.shadowMap.autoUpdate=false;
      for(const o of visible)o.visible=false;
      // Terrain chunks stream as the camera moves, including after prepare(). Take
      // the live set or an incoming ground tile would paint albedo into packed depth.
      if(windowed)scene.traverseVisible(swapDepth);
      gpu.setRenderTarget(target);gpu.render(scene,lens);
    }finally{
      for(const o of visible)o.visible=true;
      if(windowed){for(let i=0;i<previous.length;i++)drawables[i].material=previous[i];drawables.length=previous.length=0;}
      scene.background=background;scene.overrideMaterial=override;gpu.shadowMap.autoUpdate=auto;
    }
  }
  // Run a draw with only what blocks the view left visible (no glass, glow sheets or see-through parts).
  function solid(run){
    const visible=hidden.filter(o=>o.visible);
    for(const o of dynamic)if(o.visible&&o.userData.skipActorDepth)visible.push(o);
    for(const o of visible)o.visible=false;
    try{return run();}finally{for(const o of visible)o.visible=true;}
  }
  function aim(lens,x,y,referenceHeight,hw,hh){
    const z=y/DEPTH;
    lens.near=camera.near;lens.far=camera.far;
    lens.left=-hw;lens.right=hw;lens.top=hh;lens.bottom=-hh;lens.updateProjectionMatrix();
    lens.position.set(x,referenceHeight+DEPTH*DISTANCE,z+UP*DISTANCE);
    lens.lookAt(x,referenceHeight,z);lens.updateMatrixWorld(true);
  }
  // Once per map, behind the loading curtain. `follow(x,y,hw,hh,height)` loads the ground under a tile and
  // `advance(seconds)` runs the scenery's own animation, which shows which objects travel.
  function survey(terrain,follow,advance){
    const b=terrain?.bounds;
    if(!b||disposed)return;
    // Travelling objects (trams, lifts) would be frozen into the picture where they stood while loading and hide
    // actors there for the whole visit. They are left out: an actor is drawn over a passing tram instead.
    const spots=[],at=new T.Vector3();
    scene.traverse(o=>{if(o.isMesh&&o.visible)spots.push([o,o.getWorldPosition(new T.Vector3())]);});
    for(let i=0;i<6;i++)advance(.35);
    scene.updateMatrixWorld(true);
    movers=spots.filter(([o,was])=>o.getWorldPosition(at).distanceTo(was)>40).map(([o])=>o);
    // Screen space: x runs along the ground, y is ground depth squeezed by the view angle, and height lifts a point up
    // the screen. The margins take in tall buildings above the top edge and actors standing at the border.
    const left=b.l-900,right=b.r+900,top=b.t-2600,bottom=b.b+900;
    let density=compact?.125:.21;
    const area=(right-left)*(bottom-top)*density*density;
    if(area>20e6)density*=Math.sqrt(20e6/area);
    const limit=Math.min(2048,gpu.capabilities.maxTextureSize),lap=900;
    const spanX=limit/density,spanY=Math.min(limit/density,5200);
    const columns=Math.max(1,Math.ceil((right-left-lap)/(spanX-lap))),rows=Math.max(1,Math.ceil((bottom-top-lap)/(spanY-lap)));
    const hw=Math.min(spanX,(right-left+(columns-1)*lap)/columns)/2,hh=Math.min(spanY,(bottom-top+(rows-1)*lap)/rows)/2;
    const width=Math.max(1,Math.round(2*hw*density)),height=Math.max(1,Math.round(2*hh*density));
    const made=[];
    try{
      for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){
        const x=columns>1?left+hw+c*(right-left-2*hw)/(columns-1):(left+right)/2;
        const y=rows>1?top+hh+r*(bottom-top-2*hh)/(rows-1):(top+bottom)/2;
        const cx=Math.max(b.l,Math.min(b.r,x)),cy=Math.max(b.t,Math.min(b.b,y));
        const referenceHeight=terrain.height(cx,cy)||0;
        follow(x,y,hw,hh,referenceHeight);
        aim(wide,x,y,referenceHeight,hw,hh);
        renderDepth(wide,width,height,movers);
        const bytes=new Uint8Array(width*height*4);
        gpu.readRenderTargetPixels(target,0,0,width,height,bytes);
        made.push({x,y,hw,hh,referenceHeight,width,height,bytes,near:wide.near,far:wide.far});
      }
      tiles=made;
    }catch(cause){
      console.warn('3D field depth survey:',cause?.message||cause);tiles=[];
    }finally{gpu.setRenderTarget(null);}
  }
  // Something near the hero is see-through right now, which the surveyed picture does not know.
  // (PF_OCCLUSION_LIVE is a test switch: _gen/engine/occl_check.js compares the survey with a live picture.)
  const special=()=>globalThis.PF_OCCLUSION_LIVE||apertures.some(o=>o.userData.actorWindowActive)||dynamic.some(o=>o.userData.skipActorDepth);
  function capture(view,x,y,time){
    if(disposed)return;
    if(tiles.length&&!special()){sample=null;return;}
    if(reading)return;
    // The live picture covers more ground than the screen (WIDE), and stays valid for the buildings and terrain in it
    // while the camera moves inside that margin. Each one makes the page wait for the GPU, so take a new one only when
    // the camera nears the edge, or now and then for whatever changed.
    const moved=sample&&(Math.abs(x-sample.x)+view.hw>sample.hw*.9||Math.abs(y-sample.y)+view.hh>sample.hh*.9);
    if(sample&&!moved&&time-last<(tiles.length?.4:2.5))return;
    const referenceHeight=view.referenceHeight,hw=view.hw*WIDE,hh=view.hh*WIDE;
    const width=Math.round((compact?240:400)*WIDE),height=Math.max(1,Math.round(width*hh/hw));
    aim(wide,x,y,referenceHeight,hw,hh);
    const size=width*height*4,bytes=spare?.length===size?spare:new Uint8Array(size);
    spare=null;
    const next={x,y,hw,hh,referenceHeight,width,height,bytes,near:wide.near,far:wide.far};
    last=time;reading=true;
    try{
      renderDepth(wide,width,height,null);
      // Copy the picture into a GPU buffer and collect it at the start of a later frame (collect()).
      const gl=gpu.getContext();
      if(!pack)pack=gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack);
      if(packSize!==size){gl.bufferData(gl.PIXEL_PACK_BUFFER,size,gl.STREAM_READ);packSize=size;}
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
      queued={next,fence:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)};
      gl.flush();
    }finally{gpu.setRenderTarget(null);}
  }
  // Called before the frame issues any draw.
  function collect(){
    if(!queued||disposed)return;
    const gl=gpu.getContext(),state=gl.clientWaitSync(queued.fence,0,0);
    if(state===gl.TIMEOUT_EXPIRED)return;
    const {next,fence}=queued;queued=null;reading=false;
    gl.deleteSync(fence);
    if(state===gl.WAIT_FAILED)return;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,next.bytes);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
    spare=sample?.bytes;sample=next;reads++;
  }
  // The picture that holds this actor: the live one while it is in use, otherwise the surveyed tile with the most room around it.
  function pictureFor(x,gy,elevation,halfWidth,above,below){
    if(sample)return sample;
    let best=null,room=-Infinity;
    for(const t of tiles){
      const shift=(t.referenceHeight-elevation)*UP,top=t.y-t.hh-shift,bottom=t.y+t.hh-shift;
      const fit=Math.min(x-halfWidth-(t.x-t.hw),t.x+t.hw-(x+halfWidth),gy-above-top,bottom-(gy+below));
      if(fit>room){room=fit;best=t;}
    }
    return best;
  }
  function mask(x,gy,elevation,halfWidth,above,below){
    const s=pictureFor(x,gy,elevation,halfWidth,above,below);
    if(!s)return null;
    const stepX=2*s.hw/s.width,stepY=2*s.hh/s.height,left=s.x-s.hw;
    const yShift=(s.referenceHeight-elevation)*UP,top=s.y-s.hh-yShift;
    const x0=Math.max(0,Math.floor((x-halfWidth-left)/stepX)),x1=Math.min(s.width,Math.ceil((x+halfWidth-left)/stepX));
    const y0=Math.max(0,Math.floor((gy-above-top)/stepY)),y1=Math.min(s.height,Math.ceil((gy+below-top)/stepY));
    if(x1<=x0||y1<=y0)return null;
    // For an upright actor, the sample at its head is physically closer to the camera
    // than one at its feet. A small depth bias keeps a contact shadow on its own floor.
    const footDepth=DISTANCE+(s.referenceHeight-elevation)*DEPTH+(s.y-gy)*UP/DEPTH;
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
  return {prepare,survey,capture,collect,mask,solid,
    status:()=>({reads,masks,tiles:tiles.length,movers:movers.length,live:!!sample,
      width:tiles[0]?.width??target.width,height:tiles[0]?.height??target.height}),
    dispose(){
      disposed=true;sample=spare=null;tiles=[];movers=[];
      const gl=gpu.getContext();
      if(queued){gl.deleteSync(queued.fence);queued=null;}
      if(pack)gl.deleteBuffer(pack);
      target.dispose();material.dispose();
    }};
}
