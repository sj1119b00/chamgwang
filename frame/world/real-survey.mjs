// Places rebuilt on their real terrain (map data `real`, frame/maps/<no>-field.js and -village.js): the painted survey of
// exactly that crop (assets/campaign/atlas/real-<no>-field.webp / -village.webp) lies on the 3D ground as its broad colour,
// the real river (relief.river) runs through it as a wet, dark band, and the 3D landmarks (landmarks3d) stand on it.
// The 2D maps draw the same painting over the same bounds (frame/maps/australia.js), so both views agree.
const DEPTH=.58;
// Human scale: the hero stands about 260 units tall in this world (1.8 m), so a metre is 145 units. Buildings, trees and
// props are sized in real metres against him (map data `metres`: height above the ground), so a house is a house to him
// and a gum tree towers over him. Only what is tied to the terrain (a bridge's length, the wall's line) follows the map.
export const HUMAN=145;
// raise PAINT_V when the paintings are replaced under the same names (the browser keeps the old ones otherwise)
const PAINT_V=3;
const atlas=name=>new URL('../../assets/campaign/atlas/'+name+'?v='+PAINT_V,import.meta.url).href;
const asset=path=>new URL('../../'+path+(/\.webp$/.test(path)?'?v='+PAINT_V:''),import.meta.url).href;

// {url, l,t,r,b (game x and ground y the painting covers), core [[cx,cy,rx,ry]] (absolute: kept as authored paving),
//  river [[[x,gy],...]] (absolute), landmarks [{glb, x, gy, height|length, yaw}]} or null
export function surveyFor(map){
  const R=globalThis.PF?.regionMaps,no=map?.regional?.no;
  if(!R||no==null)return null;
  if(map.room){
    const d=R.read(no,'village');
    if(!d?.real)return null;
    return {url:atlas('real-'+no+'-village.webp'),l:0,t:0,r:map.room.w,b:map.room.h,core:[],river:[],apron:apron(d.real.apron,0,0),
      landmarks:(d.landmarks3d||[]).map(m=>({...m,x:m.at[0],gy:m.at[1]})),scenery:(d.scenery3d||[]).map(m=>({...m,x:m.at[0],gy:m.at[1]})),
      wall:wallSpec(d.zoneWall,0,0)};
  }
  const d=map.regional.design,B=map.B,O=map.regional.sites.O;
  if(!d?.real||!B||!O)return null;
  const relief=d.relief||{};
  return {url:atlas('real-'+no+'-field.webp'),l:B.l,t:B.t,r:B.r,b:B.b,apron:apron(d.real.apron,O.x,O.y),
    // flat rectangles are O-relative, x and ground y (frame/maps/terrain.js)
    core:(relief.grid?.flat||[]).map(([cx,cy,rx,ry])=>[O.x+cx,O.y+cy,rx,ry]),
    // the river centreline is O-relative physical x and z
    river:(relief.river||[]).map(line=>line.map(([x,z])=>[O.x+x,O.y+z*DEPTH])),
    landmarks:(d.landmarks3d||[]).map(m=>({...m,x:O.x+m.at[0],gy:O.y+m.at[1]})),scenery:(d.scenery3d||[]).map(m=>({...m,x:O.x+m.at[0],gy:O.y+m.at[1]})),
    wall:wallSpec(d.zoneWall,O.x,O.y)};
}
// zoneWall {segment, gatehouse, height, segmentLength, gateWidth, line: closed polygon, gates: [{at, dir, exit}]} in map
// coordinates (field: O-relative), made absolute
function wallSpec(w,ox,oy){
  if(!w?.segment||!w.line?.length)return null;
  return {...w,line:w.line.map(([x,y])=>[ox+x,oy+y]),gates:(w.gates||[]).map(g=>({...g,at:[ox+g.at[0],oy+g.at[1]]}))};
}

// real.apron {img, rect:[l,t,r,b]}: the real land about 2km past the map's edge (its middle is the map's own painting),
// in the same coordinates as the place (field: O-relative), so the ground outside the map is not bare paving
function apron(a,ox,oy){
  if(!a?.img||!a.rect)return null;
  const [l,t,r,b]=a.rect;
  return {url:asset(a.img),l:ox+l,t:oy+t,r:ox+r,b:oy+b};
}

// The ground mask, one picture over the same bounds as the painting (apron or the place's own): R = the river's water,
// G = its wet banks (relief.river), B = a soft dark footprint under each model that stands here (walls, gatehouses,
// landmarks, scenery), so a building sits in the land with shade and trodden earth at its foot instead of floating on it.
// stamp(x, z, halfX, halfZ, yaw): physical units.
export function contactMask(T,s){
  const p=s.apron||s,w=p.r-p.l,h=(p.b-p.t)/DEPTH,scale=1024/Math.max(w,h);
  const c=document.createElement('canvas');c.width=Math.max(8,Math.round(w*scale));c.height=Math.max(8,Math.round(h*scale));
  const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);
  if(s.river.length){
    g.lineCap=g.lineJoin='round';g.globalCompositeOperation='lighter';
    const path=line=>{g.beginPath();line.forEach(([x,gy],i)=>{const px=(x-p.l)*scale,py=(gy-p.t)/DEPTH*scale;i?g.lineTo(px,py):g.moveTo(px,py);});g.stroke();};
    g.filter='blur('+Math.max(1,170*scale/3)+'px)';g.strokeStyle='#00ff00';g.lineWidth=340*scale;for(const l of s.river)path(l);
    g.filter='blur('+Math.max(.6,24*scale)+'px)';g.strokeStyle='#ff0000';g.lineWidth=95*scale;for(const l of s.river)path(l);
    g.filter='none';g.globalCompositeOperation='source-over';
  }
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.NoColorSpace;texture.flipY=false;
  return {texture,canvas:c,stamp(x,z,hx,hz,yaw=0,strength=.75){
    const px=(x-p.l)*scale,py=(z-p.t/DEPTH)*scale,ex=Math.max(1.5,hx*scale),ez=Math.max(1.5,hz*scale),soft=Math.max(2,.45*Math.min(ex,ez)+3);
    g.save();g.globalCompositeOperation='lighter';g.filter='blur('+soft+'px)';g.fillStyle='rgba(0,0,255,'+strength+')';
    g.translate(px,py);g.rotate(-yaw);g.fillRect(-ex-soft*.4,-ez-soft*.4,2*ex+soft*.8,2*ez+soft*.8);g.restore();
    texture.needsUpdate=true;}};
}

// What the material ground reads (avon-ruins-ground.mjs): the painting for the land's broad colour (map, rect), its land
// cover (cover: R pasture, G bare red soil, B scrub, A track; _gen/engine/landcover.py writes <painting>-cover.webp), and
// the tiled surfaces: CC0 Poly Haven scans (assets/campaign/world/materials/sources.json), two normal maps per texture.
// loaded: a promise when they are all in (the loading curtain waits for it).
const MATERIALS=['grass_ground','red_laterite_soil_stones','red_dirt_mud_01'];
export function surveyTextures(T,s){
  const p=s.apron||s,got=[],loader=new T.TextureLoader();
  const load=(url,color,wrap)=>{ let ok;got.push(new Promise(r=>{ok=r;}));
    const t=loader.load(url,ok,undefined,ok);
    t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=8;
    if(wrap)t.wrapS=t.wrapT=T.RepeatWrapping;else{t.flipY=false;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;}
    return t; };
  const surface=name=>new URL('../../assets/campaign/world/materials/'+name,import.meta.url).href;
  const rect=q=>new T.Vector4(q.l,q.t,1/(q.r-q.l),1/(q.b-q.t));
  return {map:load(p.url,true,false),rect:rect(p),cover:load(p.url.replace(/\.webp(\?|$)/,'-cover.webp$1'),false,false),
    albedo:MATERIALS.map(n=>load(surface(n+'-Diffuse.webp'),true,true)),
    normals:[load(surface('wheatbelt-normals-a.webp'),false,true),load(surface('wheatbelt-normals-b.webp'),false,true)],
    loaded:Promise.all(got)};
}

// The landmarks as an art layer (view.mjs): each model stands on the ground at its spot, scaled to its height (or to its
// length along its long glTF z axis), turned by yaw or toward axis (physical x,z).
export function landmarkLayer(T,s,terrain,GLTFLoader){
  const root=new T.Group();root.name='real-landmarks';
  const loader=new GLTFLoader(),owned=[];
  const ready=Promise.all(s.landmarks.map(m=>loader.loadAsync(asset(m.glb)).then(gltf=>{
    const model=gltf.scene;
    model.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;owned.push(o);s.reveal?.apply(o.material);}});
    const box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3());
    const k=m.metres?m.metres*HUMAN/Math.max(size.y,1e-6):m.length?m.length/Math.max(size.z,1e-6):m.height?m.height/Math.max(size.y,1e-6):1;
    // the model's foot at its origin, centred on its spot
    model.position.set(-(box.min.x+box.max.x)/2,-box.min.y,-(box.min.z+box.max.z)/2);
    const holder=new T.Group();holder.add(model);holder.scale.setScalar(k);
    holder.rotation.y=m.axis?Math.atan2(m.axis[0],m.axis[1]):(m.yaw||0);
    const ground=terrain.sample(m.x,m.gy).height;
    holder.position.set(m.x,ground,m.gy/DEPTH);
    root.add(holder);
    s.contact?.stamp(m.x,m.gy/DEPTH,size.x*k*.55,size.z*k*.55,holder.rotation.y);
  }).catch(cause=>{console.warn('3D landmark '+m.glb+':',cause?.message||cause);})));
  return {root,ready,update(){},dispose(){for(const o of owned){o.geometry.dispose();for(const mat of [].concat(o.material)){for(const k in mat)if(mat[k]?.isTexture)mat[k].dispose();mat.dispose();}}}};
}

// Seeing the hero through what stands between him and the camera: at real size a gum tree's crown or a house's roof would
// hide him. Every pixel of a tree, building or wall that is nearer the camera than the hero and close to him on screen is
// thinned out with an ordered dither (no blending, so nothing needs sorting), fully open within REVEAL_IN units of him,
// closed again past REVEAL_OUT. heroView: his chest in view space, set every frame by view.mjs.
const REVEAL_IN=230,REVEAL_OUT=480;
export function seeThrough(T){
  const uniforms={revealHero:{value:new T.Vector3(0,0,-1e9)}};
  const done=new WeakSet();
  // dev: ?frame&noreveal leaves every material as it was (to measure what this costs)
  const off=/[?&]noreveal(&|$)/.test(globalThis.location?.search||'');
  return {uniforms,apply(material){
    if(off)return;
    for(const m of [].concat(material)){
      if(!m||done.has(m))continue;done.add(m);
      const before=m.onBeforeCompile,key=m.customProgramCacheKey;
      m.onBeforeCompile=(sh,r)=>{before?.call(m,sh,r);sh.uniforms.revealHero=uniforms.revealHero;
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 revealHero;')
          .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
          { vec3 here=-vViewPosition;
            if(here.z>revealHero.z+40.){
              float keep=smoothstep(${REVEAL_IN}.,${REVEAL_OUT}.,length((here.xy-revealHero.xy)*vec2(1.,1.15)));
              ivec2 c=ivec2(mod(gl_FragCoord.xy,4.));
              const float bayer[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
              if((bayer[c.x+4*c.y]+.5)/16.>keep)discard;
            } }`);};
      m.customProgramCacheKey=()=>(key?key.call(m):'')+'|reveal';
      m.needsUpdate=true;
    }
  }};
}

// Copies of one model spread over the land, split into tiles of TILE units: each tile is one instanced draw with its own
// bounds, so three.js skips the tiles off screen (one draw for all of them drew every copy, 2.5 million triangles).
const TILE=2400;
function tiled(list,keyOf){const tiles=new Map();list.forEach((q,i)=>{const k=keyOf(q);if(!tiles.has(k))tiles.set(k,[]);tiles.get(k).push(i);});return [...tiles.values()];}
function instanced(T,geometry,material,matrices,colors){
  const inst=new T.InstancedMesh(geometry,material,matrices.length);
  matrices.forEach((m,i)=>inst.setMatrixAt(i,m));inst.instanceMatrix.needsUpdate=true;
  if(colors){colors.forEach((c,i)=>inst.setColorAt(i,c));inst.instanceColor.needsUpdate=true;}
  inst.computeBoundingBox();inst.computeBoundingSphere();inst.frustumCulled=true;
  return inst;
}

// ---- The zone wall: the barrier that divides the continent into zones, along the place's edge (map data zoneWall).
// Straight sections repeat along every edge (one instanced draw for all of them), a gatehouse stands at each gate with its
// passage (the model's x axis) along the gate's direction. Edges on the camera's side are built low: a full-height wall there would stand
// between the camera and the hero whenever he walks along it.
const NEAR_HEIGHT=.36;
export function wallLayer(T,s,terrain,GLTFLoader){
  const W=s.wall,root=new T.Group();root.name='zone-wall';
  const loader=new GLTFLoader(),owned=[];
  const load=url=>loader.loadAsync(asset(url)).then(g=>{
    g.scene.updateMatrixWorld(true);
    const meshes=[];g.scene.traverse(o=>{if(o.isMesh)meshes.push(o);});
    return {scene:g.scene,meshes,box:new T.Box3().setFromObject(g.scene)};
  });
  const ground=(x,z)=>terrain.sample(x,z*DEPTH).height;
  const ready=Promise.all([load(W.segment),W.gatehouse?load(W.gatehouse):null]).then(([seg,gate])=>{
    const H=W.metres?W.metres*HUMAN:W.height||650,segLen=W.segmentLength||1100,gap=W.gateWidth||640;
    // physical plan (x, z): the map's ground y is foreshortened by DEPTH
    const P=W.line.map(([x,gy])=>[x,gy/DEPTH]),n=P.length;
    const cx=P.reduce((a,p)=>a+p[0],0)/n,cz=P.reduce((a,p)=>a+p[1],0)/n;
    const gates=W.gates.map(g=>{const d=[g.dir[0],g.dir[1]/DEPTH],l=Math.hypot(d[0],d[1])||1;return {p:[g.at[0],g.at[1]/DEPTH],d:[d[0]/l,d[1]/l]};});
    const segSize=seg.box.getSize(new T.Vector3()),thick=segSize.x*(H/segSize.y);
    const pieces=[];
    for(let i=0;i<n;i++){
      const a=P[i],b=P[(i+1)%n],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
      if(L<1)continue;
      const ux=dx/L,uz=dz/L;
      // outward normal: away from the middle of the place
      let nx=uz,nz=-ux;
      if(nx*((a[0]+b[0])/2-cx)+nz*((a[1]+b[1])/2-cz)<0){nx=-nx;nz=-nz;}
      const near=nz>.5;
      const cuts=gates.map(g=>{const rx=g.p[0]-a[0],rz=g.p[1]-a[1],t=rx*ux+rz*uz,off=Math.abs(rx*uz-rz*ux);return off<250&&t>-gap&&t<L+gap?t:null;})
        .filter(t=>t!=null).sort((p,q)=>p-q);
      let from=0;const spans=[];
      for(const t of cuts){spans.push([from,t-gap/2]);from=t+gap/2;}
      spans.push([from,L]);
      for(const [t0,t1] of spans){
        const len=t1-t0;if(len<60)continue;
        const k=Math.ceil(len/segLen),piece=len/k;
        for(let j=0;j<k;j++){
          const t=t0+piece*(j+.5),x=a[0]+ux*t+nx*(thick/2+12),z=a[1]+uz*t+nz*(thick/2+12);
          // its foot on the lowest of its ends and middle, a little sunk, so no end hangs in the air
          const y=Math.min(ground(x-ux*piece/2,z-uz*piece/2),ground(x,z),ground(x+ux*piece/2,z+uz*piece/2))-14;
          pieces.push({x,y,z,yaw:Math.atan2(ux,uz),len:piece,h:near?H*NEAR_HEIGHT:H});
          s.contact?.stamp(x,z,thick*.9,piece*.52,Math.atan2(ux,uz),near?.55:.8);
        }
      }
    }
    // the section's foot centred at its origin
    const foot=new T.Matrix4().makeTranslation(-(seg.box.min.x+seg.box.max.x)/2,-seg.box.min.y,-(seg.box.min.z+seg.box.max.z)/2);
    const place=new T.Matrix4(),turn=new T.Quaternion(),up=new T.Vector3(0,1,0),scale=new T.Vector3(),at=new T.Vector3();
    for(const m of seg.meshes){
      s.reveal?.apply(m.material);
      const inst=new T.InstancedMesh(m.geometry,m.material,pieces.length);
      inst.castShadow=inst.receiveShadow=true;inst.frustumCulled=false;
      pieces.forEach((q,i)=>{
        turn.setFromAxisAngle(up,q.yaw);
        const ky=q.h/segSize.y;
        scale.set(H/segSize.y,ky,q.len/segSize.z);
        place.compose(at.set(q.x,q.y,q.z),turn,scale).multiply(foot).multiply(m.matrixWorld);
        inst.setMatrixAt(i,place);
      });
      inst.instanceMatrix.needsUpdate=true;
      root.add(inst);owned.push(inst);
    }
    if(gate){
      const size=gate.box.getSize(new T.Vector3());
      for(const g of gates){
        const holder=new T.Group(),model=gate.scene.clone(true);
        model.position.set(-(gate.box.min.x+gate.box.max.x)/2,-gate.box.min.y,-(gate.box.min.z+gate.box.max.z)/2);
        holder.add(model);
        // as tall as the wall and a half, or as the low wall where the gate faces the camera
        const near=g.d[1]>.5;
        holder.scale.setScalar((near?H*NEAR_HEIGHT*1.6:H*1.35)/size.y);
        // the passage runs along the model's x axis (its long z side is the width along the wall): turn x onto the gate's direction
        holder.rotation.y=Math.atan2(-g.d[1],g.d[0]);
        holder.position.set(g.p[0],ground(g.p[0],g.p[1])-10,g.p[1]);
        s.contact?.stamp(g.p[0],g.p[1],size.x*holder.scale.x*.55,size.z*holder.scale.x*.55,holder.rotation.y);
        model.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;owned.push(o);s.reveal?.apply(o.material);}});
        root.add(holder);
      }
    }
  }).catch(cause=>{console.warn('zone wall:',cause?.message||cause);});
  return {root,ready,update(){},dispose(){const seen=new Set();for(const o of owned){if(!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.dispose();}for(const mat of [].concat(o.material)){if(seen.has(mat))continue;seen.add(mat);for(const k in mat)if(mat[k]?.isTexture)mat[k].dispose();mat.dispose();}}}};
}

// ---- Scenery (map data scenery3d, same form as landmarks3d): many of a few kinds of model. Each model file is loaded once
// and every copy of it is one instanced draw; each copy stands on the ground at its spot with its own size and turn.
export function sceneryLayer(T,s,terrain,GLTFLoader){
  const root=new T.Group();root.name='real-scenery';
  const loader=new GLTFLoader(),owned=[],kinds=new Map();
  for(const m of s.scenery){ if(!kinds.has(m.glb))kinds.set(m.glb,[]); kinds.get(m.glb).push(m); }
  const place=new T.Matrix4(),turn=new T.Quaternion(),up=new T.Vector3(0,1,0),scale=new T.Vector3(),at=new T.Vector3();
  const ready=Promise.all([...kinds].map(([glb,items])=>loader.loadAsync(asset(glb)).then(gltf=>{
    gltf.scene.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(gltf.scene),size=box.getSize(new T.Vector3());
    const foot=new T.Matrix4().makeTranslation(-(box.min.x+box.max.x)/2,-box.min.y,-(box.min.z+box.max.z)/2);
    const meshes=[];gltf.scene.traverse(o=>{if(o.isMesh){meshes.push(o);s.reveal?.apply(o.material);}});
    const spots=items.map(m=>{
      const k=m.metres?m.metres*HUMAN/Math.max(size.y,1e-6):m.length?m.length/Math.max(size.z,1e-6):m.height?m.height/Math.max(size.y,1e-6):1;
      const yaw=m.axis?Math.atan2(m.axis[0],m.axis[1]):(m.yaw||0),z=m.gy/DEPTH;
      s.contact?.stamp(m.x,z,size.x*k*.55,size.z*k*.55,yaw,.65);
      return {x:m.x,y:terrain.sample(m.x,m.gy).height-6,z,k,yaw};
    });
    for(const group of tiled(spots,q=>Math.floor(q.x/TILE)+','+Math.floor(q.z/TILE)))for(const mesh of meshes){
      const ms=group.map(i=>{const q=spots[i];turn.setFromAxisAngle(up,q.yaw);return place.compose(at.set(q.x,q.y,q.z),turn,scale.setScalar(q.k)).multiply(foot).multiply(mesh.matrixWorld).clone();});
      const inst=instanced(T,mesh.geometry,mesh.material,ms);
      inst.castShadow=inst.receiveShadow=true;root.add(inst);owned.push(inst);
    }
  }).catch(cause=>{console.warn('3D scenery '+glb+':',cause?.message||cause);})));
  return {root,ready,update(){},dispose(){const seen=new Set();for(const o of owned){if(!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.dispose();}for(const mat of [].concat(o.material)){if(seen.has(mat))continue;seen.add(mat);for(const k in mat)if(mat[k]?.isTexture)mat[k].dispose();mat.dispose();}}}};
}

// ---- Ground cover: thousands of small things on the land — dry grass tufts, fallen branches, stones — so the ground is not
// a bare surface and buildings and walls stand in it, not on it. Low shrubs (didelta_spinosa) stand in the scrub. Each is an impostor: a scanned model (CC0 Poly Haven) baked
// from this world's own camera angle (_gen/blend/groundcover_bake.py, _gen/engine/groundcover_pack.py) on a card facing the
// camera, lit by the world's sun and shadows like the ground. Placed by the land cover (grass on pasture and scrub, stones
// on bare soil and tracks, branches under scrub), thickest around the feet of walls and buildings, never on roads, water
// or inside a building. Drawn after every other layer has stamped its footprint (after: their ready promises).
const UNITS_PER_METRE=HUMAN;
const smooth01=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};                       // the hero (BODY 170 units) is about 1.8 m
const VIEW=new Float32Array([0,.58,Math.sqrt(1-.58*.58)]);
export function groundCoverLayer(T,s,terrain,after){
  const root=new T.Group();root.name='ground-cover';
  const owned=[],base=new URL('../../assets/campaign/world/groundcover/',import.meta.url).href,time={value:0};
  const p=s.apron||s,coarse=globalThis.matchMedia?.('(pointer:coarse)').matches;
  const image=url=>new Promise(ok=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>ok(null);im.src=url;});
  const pixels=(src,w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(src,0,0,w,h);return g.getImageData(0,0,w,h).data;};
  const ready=Promise.all([fetch(base+'atlas.json?v='+PAINT_V).then(r=>r.json()),image(p.url.replace(/\.webp(\?|$)/,'-cover.webp$1')),
    new T.TextureLoader().loadAsync(base+'atlas.webp?v='+PAINT_V),Promise.resolve(after)]).then(([atlas,coverImg,tex])=>{
    if(!coverImg)return;
    tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.anisotropy=4;
    const CW=256,CH=Math.max(8,Math.round(256*coverImg.height/coverImg.width)),cover=pixels(coverImg,CW,CH);
    const mc=s.contact?.canvas,mask=mc&&mc.getContext('2d').getImageData(0,0,mc.width,mc.height).data;
    const look=(data,w,h,u,v)=>{const i=4*(Math.min(h-1,Math.max(0,Math.floor(v*h)))*w+Math.min(w-1,Math.max(0,Math.floor(u*w))));return data?[data[i]/255,data[i+1]/255,data[i+2]/255,data[i+3]/255]:[0,0,0,0];};
    const kinds={grass:[],branch:[],stone:[],scrub:[]};
    for(const sp of atlas.sprites)kinds[sp.kind]?.push(sp);
    const placed={grass:[],branch:[],stone:[],scrub:[]};
    // a seeded scatter, so the land looks the same every visit
    let seed=97531;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
    // the whole painting: with an apron that is the land outside the zone wall too, where the farms and trees now stand
    const cell=coarse?150:105,x0=p.l,x1=p.r,y0=p.t,y1=p.b;
    for(let gy=y0;gy<y1;gy+=cell*DEPTH)for(let x=x0;x<x1;x+=cell){
      const px=x+rnd()*cell,py=gy+rnd()*cell*DEPTH,u=(px-p.l)/(p.r-p.l),v=(py-p.t)/(p.b-p.t);
      const [pasture,soil,scrub,track]=look(cover,CW,CH,u,v),[water,bank,foot]=mask?look(mask,mc.width,mc.height,u,v):[0,0,0];
      if(water>.2||foot>.55)continue;
      const road=terrain.sample(px,py).road;if(road>.32)continue;
      // the ring just outside a footprint: grass and twigs gather at the feet of what stands here
      const edge=foot>.06?1:0;
      // tussocks gather in clumps: a slow field of chance over the land, so pasture has thick and thin patches
      const clump=.55+.45*Math.sin(px*.0021+Math.sin(py*.0017)*2.1)*Math.sin(py*.0029+px*.0008);
      const want={grass:(pasture*1.3+scrub*.9+soil*.15+bank*.8+edge*1.1)*(coarse?.6:1),branch:scrub*.3+edge*.15,stone:soil*.3+track*.3+edge*.06,
        // a shrub every few metres in scrub, a lone one now and then on pasture or at a wall's foot
        scrub:scrub*.05+pasture*.003+edge*.01};
      for(const k in want){
        let n=want[k];
        if(k==='grass'){
          // grass grows in mats: a few tufts overlapping round one spot, many mats where the clump field is high, bare
          // ground between them
          const mats=n*2*smooth01((clump-.25)/.5);
          for(let m=mats;m>0;m-=1){
            if(rnd()>=Math.min(1,m))continue;
            const cx=px+(rnd()-.5)*cell*.7,cy=py+(rnd()-.5)*cell*.7*DEPTH,r=26+rnd()*34,count=3+Math.floor(rnd()*6);
            for(let t=0;t<count;t++){const a=rnd()*6.2832,d=r*Math.sqrt(rnd());placed.grass.push([cx+Math.cos(a)*d,cy+Math.sin(a)*d*DEPTH,false]);}
          }
          continue;
        }
        while(n>0){ if(rnd()<Math.min(1,n))placed[k].push([px+(rnd()-.5)*cell*.6,py+(rnd()-.5)*cell*.6*DEPTH,k==='stone'&&rnd()<.25]); n-=1; }
      }
    }
    // the card: a unit square in the camera's plane (right, and the camera's up), its uv rect per copy
    const up=new T.Vector3(0,VIEW[2],-VIEW[1]);
    const card=(u,v)=>{const g=new T.BufferGeometry(),q=[[0,0],[1,0],[1,1],[0,1]];
      g.setAttribute('position',new T.Float32BufferAttribute(q.flatMap(([a,b])=>[a-u,(b-v)*up.y,(b-v)*up.z]),3));
      g.setAttribute('normal',new T.Float32BufferAttribute(q.flatMap(()=>[0,1,0]),3));
      g.setAttribute('uv',new T.Float32BufferAttribute(q.flat(),2));g.setIndex([0,1,2,0,2,3]);return g;};
    const toward=new T.Vector3(...VIEW),at=new T.Vector3(),m=new T.Matrix4(),one=new T.Quaternion(),size=new T.Vector3(),tint=new T.Color();
    for(const k in placed){
      const list=placed[k],sprites=kinds[k];if(!list.length||!sprites.length)continue;
      // one card shape per kind (anchors differ little within a kind); the sprite's cell is chosen per copy
      const u=sprites.reduce((a,b)=>a+b.u,0)/sprites.length,v=sprites.reduce((a,b)=>a+b.v,0)/sprites.length;
      const geo=card(u,v),cells=new Float32Array(list.length*4);
      const mat=new T.MeshStandardMaterial({map:tex,alphaTest:.42,roughness:.95,metalness:0});
      mat.customProgramCacheKey=()=>'ground-cover-'+k;
      mat.onBeforeCompile=sh=>{
        sh.uniforms.coverTime=time;
        sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 spriteCell; uniform float coverTime;')
          .replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=vec2(spriteCell.x+uv.x*spriteCell.z,spriteCell.y+(1.-uv.y)*spriteCell.w);')
          .replace('#include <begin_vertex>',`#include <begin_vertex>
            ${k==='scrub'?'float sway=uv.y*uv.y; vec3 root=vec3(instanceMatrix[3]); transformed.x+=sway*.012*sin(coverTime*1.1+root.x*.009+root.z*.006);':''}
            ${k==='grass'?'float sway=uv.y*uv.y; vec3 root=vec3(instanceMatrix[3]); transformed.x+=sway*.05*sin(coverTime*1.6+root.x*.011+root.z*.007)+sway*.02*sin(coverTime*3.7+root.z*.02);':''}`);
      };
      const ms=[],cs=[];
      list.forEach(([x,gy,big],i)=>{
        const sp=sprites[Math.floor(rnd()*sprites.length)];
        const S=sp.size*UNITS_PER_METRE*(k==='stone'?(big?2.9:1.45)+rnd()*.8:k==='grass'?1.55+rnd()*.85:k==='scrub'?.55+rnd()*.4:.9+rnd()*.4);
        const ground=terrain.sample(x,gy).height;
        // lifted toward the camera (no change on screen) so the part of the card below its foot clears the ground
        at.set(x,ground,gy/DEPTH).addScaledVector(toward,S*(v+.35));
        ms.push(m.compose(at,one,size.setScalar(S)).clone());
        cells.set(sp.cell,i*4);
        // grass: from the scan's green to summer straw, each tuft its own; branches and stones: a little light and dark
        if(k==='grass'){const r=rnd(),l=.72+.24*rnd();tint.setRGB(l*(1.02+.10*r),l*(.92+.05*r),l*(.62+.14*rnd()),T.SRGBColorSpace);}
        // shrubs: the scan's spring green dulled toward the wheatbelt's grey-olive summer leaves
        else if(k==='scrub'){const l=.6+.16*rnd();tint.setRGB(l*1.12,l*.86,l*.6,T.SRGBColorSpace);}
        else if(k==='stone'){const r=.52+rnd()*.22;tint.setRGB(r*1.08,r*.92,r*.80);}
        else{const r=.75+rnd()*.25;tint.setRGB(r,r*.96,r*.9);}
        cs.push(tint.clone());
      });
      for(const group of tiled(list,([x,gy])=>Math.floor(x/TILE)+','+Math.floor(gy/DEPTH/TILE))){
        const g=geo.clone(),sub=new Float32Array(group.length*4);
        group.forEach((i,j)=>sub.set(cells.subarray(i*4,i*4+4),j*4));
        g.setAttribute('spriteCell',new T.InstancedBufferAttribute(sub,4));
        const inst=instanced(T,g,mat,group.map(i=>ms[i]),group.map(i=>cs[i]));
        inst.receiveShadow=true;inst.castShadow=false;
        // the occlusion survey and the skills' depth picture would see these cards as solid squares
        inst.userData.ignoreActorDepth=true;
        root.add(inst);owned.push(inst);
      }
      geo.dispose();
    }
  }).catch(cause=>{console.warn('ground cover:',cause?.message||cause);});
  return {root,ready,update(dt,elapsed){time.value=elapsed;},dispose(){for(const o of owned){o.geometry.dispose();o.material.map?.dispose();o.material.dispose();}}};
}
