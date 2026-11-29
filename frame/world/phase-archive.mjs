import {workshop} from './workshop-kit.mjs';
import {packArchive} from './archive-batches.mjs';

const DEPTH=.58,TAU=Math.PI*2;
const clamp=n=>Math.max(0,Math.min(1,n));

// Every top face is anchored to a simulation pose. The carved supports hang below it.
export function createPhaseArchive(T,map,terrain,Loader){
  const k=workshop(T),{root,own,mat,group,box,drum,hoop,bar,instance}=k;
  root.name='Elite · suspended archive and return mirror';
  const b=terrain.phaseBridge;
  if(!b)return {root,update(){},dispose:k.dispose};
  const ivory=mat(0xe8dfd2,.09,.56),grey=mat(0xaba4ac,.12,.71),slate=mat(0x635c72,.15,.79);
  const gold=mat(0xc8a05f,.70,.39),oldGold=mat(0x977849,.67,.51),nickel=mat(0x69647b,.59,.51);
  const purple=mat(0x775ca5,.32,.41),opal=mat(0xbba4ed,.30,.33,{emissive:0x8d62c7,emissiveIntensity:.66});
  const jewel=mat(0x9470cd,.49,.23,{emissive:0x6a4799,emissiveIntensity:.47,flatShading:true});
  const chip=own(new T.OctahedronGeometry(1)),oct=own(new T.CylinderGeometry(.5,.55,1,8,1,false,Math.PI/8));
  const lancet=own(new T.CylinderGeometry(.035,.5,1,8)),flute=own(new T.CylinderGeometry(.44,.50,1,12));
  const wallMats=[ivory,grey,slate];
  for(const m of wallMats)m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 archiveStone;')
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec4 p=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        p=instanceMatrix*p;
        #endif
        archiveStone=(modelMatrix*p).xyz;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 archiveStone;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=archiveStone*.039;
        float stria=p.y*.29+p.x*.18+p.z*.13+1.2*sin(p.z*.17+.45*sin(p.x*.48))+.24*sin(p.y*1.1+p.x*.48);
        float vein=pow(.5+.5*cos(stria),27.);
        diffuseColor.rgb*=vec3(1.-.15*vein,1.-.17*vein,1.-.09*vein)*(.98+.022*sin(dot(p,vec3(1.4,2.7,1.91))));`);
  };
  const stages=[],clocks={value:0},charge={value:0};
  const mesh=(parent,g,m,x=0,h=0,z=0)=>{
    const n=new T.Mesh(g,m);n.position.set(x,h,z);n.castShadow=!m.transparent;n.receiveShadow=true;parent.add(n);return n;
  };
  function lathe(parent,rings,segments,stone,tightness=0){
    const positions=[],shade=[],indices=[];
    for(const [level,[h,rx,rz,offset=0]] of rings.entries())for(let j=0;j<=segments;j++){
      const angle=j*TAU/segments,k=j%segments;
      const texture=1+tightness*(.5*Math.sin(k*1.83+level*.98)+.27*Math.cos(k*1.17-level*.71));
      positions.push(rx*texture*Math.cos(angle+offset),h,rz*texture*Math.sin(angle+offset));
      const light=.83+.12*Math.sin(k*1.37+.5*level);shade.push(light,light*.99,Math.min(1,light*1.045));
      if(level&&j<segments){const i=level*(segments+1)+j;indices.push(i-segments-1,i,i-segments,i-segments,i,i+1);}
    }
    const g=own(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(shade,3));g.setIndex(indices);g.computeVertexNormals();
    // Rings are listed from the exposed top down so their outward faces remain authoritative.
    stone.side=T.DoubleSide;return mesh(parent,g,stone);
  }
  function band(parent,r1,r2,z2,h,m,steps=64){
    const g=own(new T.RingGeometry(r1,r2,steps));g.rotateX(-Math.PI/2);
    const n=mesh(parent,g,m,0,h,0);n.scale.z=z2/r2;return n;
  }
  function prism(g,m,x,y,z,w,h,d){instance(g,oct,m,x,y,z,w,h,d);}
  function diamond(g,m,x,y,z,sx,sy,sz){instance(g,chip,m,x,y,z,sx,sy,sz);}
  function spine(g,m,x,y,z,w,h,d){instance(g,lancet,m,x,y,z,w,h,d);}
  function talon(g,x,y,z,s){
    prism(g,grey,x,y+8*s,z,40*s,16*s,40*s);prism(g,gold,x,y+19*s,z,42*s,6*s,42*s);
    instance(g,flute,ivory,x,y+64*s,z,28*s,89*s,28*s);
    prism(g,oldGold,x,y+110*s,z,34*s,10*s,34*s);
    diamond(g,opal,x,y+126*s,z,11*s,17*s,11*s);spine(g,gold,x,y+150*s,z,15*s,29*s,15*s);
  }
  const {vault}=b,rx=vault.rx,rz=vault.rz,r=Math.min(rx,rz),base=group(root,vault.x,vault.h,vault.y/DEPTH);
  base.name='Vault · walkable ellipse';
  const deep=Math.max(210,r*.96),rock=mat(0x8e8798,.16,.77,{vertexColors:true,flatShading:true});
  lathe(base,[[ -48,rx*.93,rz*.93],[ -deep*.26,rx*.88,rz*.88,.029],[-deep*.62,rx*.52,rz*.61,.079],
    [-deep*.81,rx*.39,rz*.37,.12],[-deep*1.11,rx*.13,rz*.12,.18],[-deep*1.29,1,1,.17]],32,rock,.13);
  lathe(base,[[-2,rx,rz],[-13,rx,rz],[-18,rx*.965,rz*.965],[-32,rx*.96,rz*.96],[-37,rx*.975,rz*.975],[-54,rx*.94,rz*.94]],64,grey);
  lathe(base,[[-11,rx*1.001,rz*1.001],[-15,rx*.99,rz*.99]],64,gold);
  lathe(base,[[-35,rx*.975,rz*.975],[-40,rx*.968,rz*.968]],64,oldGold);
  const face=own(new T.CircleGeometry(1,80));face.rotateX(-Math.PI/2);
  const walk=mesh(base,face,ivory);walk.scale.set(rx,1,rz);walk.name='Archive dais walk surface';
  band(base,rx*.94,rx*.958,rz*.958,.55,gold);
  band(base,rx*.735,rx*.750,rz*.750,.70,oldGold);
  band(base,r*.256,r*.27,r*.27,.85,nickel);
  for(let j=0;j<24;j++){
    const a=j*TAU/24,c=Math.cos(a),s=Math.sin(a);
    bar(base,j%3?grey:oldGold,[rx*.752*c,.6,rz*.752*s],[rx*.933*c,.6,rz*.933*s],2.5,2);
    diamond(base,j%2?gold:nickel,c*rx*.86,2,s*rz*.86,4.6,2,4.6);
    if(j%3===0){
      const x=rx*.86*c,z=rz*.86*s;
      bar(base,slate,[x,-44,z],[rx*.62*c,-deep*.64,rz*.62*s],r*.115,r*.13);
      bar(base,oldGold,[x*1.016,-45,z*1.016],[rx*.68*c,-deep*.61,rz*.68*s],r*.025,r*.025);
      diamond(base,j%2?gold:jewel,rx*.58*c,-deep*.76,rz*.58*s,r*.035,r*.12,r*.035);
    }
  }
  const dir=new T.Vector2(b.start.x-vault.x,(b.start.y-vault.y)/DEPTH).normalize();
  const bearing=Math.atan2(dir.x,dir.y),hall=group(base);hall.rotation.y=bearing;
  const usable=1/Math.sqrt((dir.x/rx)**2+(dir.y/rz)**2);
  const cross=1/Math.sqrt((dir.y/rx)**2+(dir.x/rz)**2);
  const gate=group(root,b.mirror.x,b.mirror.h,b.mirror.y/DEPTH),span=Math.min(175,cross*.37),apex=span*1.94,sill=span*.08;
  gate.rotation.y=bearing;
  gate.name='Mirror of return';
  function pointed(t,side,w,h,z){
    const u=Math.max(0,(t-.36)/.64);
    return [side*w*(1-Math.pow(u,1.58)),sill+h*t,z];
  }
  for(const side of [-1,1]){
    const x=side*span;
    prism(gate,slate,x,9,0,span*.41,18,span*.55);prism(gate,gold,x,21,0,span*.38,8,span*.53);
    for(const [nest,w,h,m,depth] of [[0,1,1,ivory,.19],[1,1.09,1.055,gold,.069],[2,.91,.95,oldGold,.048]]){
      for(let i=0;i<12;i++){
        const start=pointed(i/12,side,span*w,apex*h,nest===1?-2:0);
        const end=pointed((i+1)/12,side,span*w,apex*h,nest===1?-2:0);
        bar(gate,m,start,end,span*depth,span*(nest===0?.44:.49));
      }
    }
    instance(gate,flute,grey,x*1.16,span*.75,-span*.12,span*.22,span*1.48,span*.30);
    prism(gate,gold,x*1.16,span*1.50,-span*.12,span*.28,span*.09,span*.33);
    spine(gate,ivory,x*1.16,span*1.84,-span*.12,span*.19,span*.64,span*.22);
    spine(gate,gold,x*1.16,span*2.18,-span*.12,span*.072,span*.20,span*.08);
    talon(hall,side*cross*.70,0,-usable*.22,Math.min(1.15,r/290));
    for(let i=0;i<3;i++){
      const z=usable*(.375-i*.20),x=side*cross*Math.sqrt(Math.max(.1,1-(z/usable)**2))*.92;
      talon(hall,x,0,z,Math.min(.74,r/440));
    }
  }
  const shape=new T.Shape();shape.moveTo(-span*.875,sill);
  for(let i=0;i<=20;i++){const [x,y]=pointed(i/20,-1,span*.875,apex*.925,0);shape.lineTo(x,y);}
  for(let i=20;i>=0;i--){const [x,y]=pointed(i/20,1,span*.875,apex*.925,0);shape.lineTo(x,y);}
  shape.closePath();
  const membrane=own(new T.ShapeGeometry(shape)),p=membrane.attributes.position,uv=membrane.attributes.uv;
  for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/(span*1.75)+.5,(p.getY(i)-sill)/(apex*.925));
  const mirrorMat=own(new T.ShaderMaterial({uniforms:{clock:clocks,restored:charge},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 st;uniform float clock;uniform float restored;
      float hash(vec2 v){return fract(sin(dot(v,vec2(32.2,81.7)))*4375.47);}
      void main(){vec2 p=st-vec2(.5,.45);float r=length(p*vec2(1.18,.82)),a=atan(p.y,p.x);
        vec2 q=p+vec2(sin(12.*r-clock*.87),cos(11.*r-clock*.63))*(.018+.017*restored);
        float star=pow(max(0.,1.-length(fract(q*43.)-.5)*3.3),4.)*step(.89,hash(floor(q*43.)));
        float wave=.5+.5*sin(r*38.-clock*.70+sin(a*2.7+clock*.12)*.89);
        float rim=pow(wave,8.)*(.18+.32*smoothstep(.08,.68,r));
        vec3 c=mix(vec3(.032,.018,.096),vec3(.174,.13,.34),.55+.39*sin(4.*a-8.*r+clock*.21));
        c+=vec3(.31,.16,.49)*rim+vec3(.52,.57,.84)*star;
        gl_FragColor=vec4(c,.51+.22*wave+.12*restored);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
  const veil=mesh(gate,membrane,mirrorMat,0,0,-5);veil.castShadow=false;veil.userData.ignoreActorDepth=true;
  const lens=group(gate,0,apex*1.15,-4),orbit=group(lens);
  lens.name='Mirror crown';orbit.name='Mirror crown orbit';
  const lensR=Math.max(16,span*.205);
  diamond(lens,jewel,0,0,0,lensR*.77,lensR*1.19,lensR*.77);
  const hoops=[];
  for(const [i,n] of [1,1.17,1.32].entries()){
    const rim=group(orbit);hoop(rim,i===1?nickel:gold,0,0,0,lensR*n);
    rim.rotation.set(i*.60,i*.83,i*.56);hoops.push(rim);
  }
  const crystal=group(hall,0,-deep*1.11,0);
  crystal.name='Suspended archive crystal';
  diamond(crystal,jewel,0,-r*.105,0,r*.073,r*.26,r*.073);
  for(let i=0;i<5;i++){
    const a=i*TAU/5;diamond(crystal,opal,Math.cos(a)*r*.15,-r*(.04+i%2*.12),Math.sin(a)*r*.15,r*.024,r*.085,r*.024);
  }
  const mechanism=group(root,b.lens.x,b.lens.h,b.lens.y/DEPTH);mechanism.name='Gravity lens · trigger';
  prism(mechanism,grey,0,7,0,79,14,71);prism(mechanism,gold,0,17,0,66,6,59);
  prism(mechanism,ivory,0,33,0,46,29,42);prism(mechanism,nickel,0,51,0,60,9,55);
  for(let i=0;i<3;i++){
    const a=i*TAU/3,x=Math.cos(a)*25,z=Math.sin(a)*25;
    bar(mechanism,gold,[x,53,z],[x*1.15,84,z*1.15],6,6);
  }
  const spindle=group(mechanism,0,95,0);
  spindle.name='Gravity lens spindle';
  diamond(spindle,jewel,0,0,0,19,31,19);
  hoop(spindle,oldGold,0,0,0,32,.43,.26,-.39);hoop(spindle,gold,0,0,0,35,-.70,.68,.18);
  const desk=group(root,b.record.x,b.record.h,b.record.y/DEPTH);desk.name='Archive · suppressed signature';
  desk.rotation.y=bearing;
  prism(desk,grey,0,8,0,72,16,62);prism(desk,oldGold,0,20,0,56,8,45);
  box(desk,ivory,0,44,0,37,47,30);box(desk,gold,0,70,0,68,8,49,-.23);
  const folio=group(desk,0,78,0);folio.rotation.x=-.23;
  folio.name='Archive folio';
  for(const sign of [-1,1]){
    box(folio,slate,sign*14,2,0,29,4,39,0,0,-sign*.10);
    box(folio,ivory,sign*14,5,0,26,3,36,0,0,-sign*.10);
    for(let j=0;j<5;j++)box(folio,j===3?opal:oldGold,sign*14,8,-12+j*5,13+j%2*5,1.2,1.2);
  }
  const cut=(width,length)=>{ // Clockwise in elevation after rotating into the walking plane.
    const x=width*.5,z=length*.5,bevel=Math.min(width*.12,length*.20);
    return [[-x+bevel,-z],[x-bevel,-z],[x,-z+bevel],[x,z-bevel],[x-bevel,z],[-x+bevel,z],[-x,z-bevel],[-x,-z+bevel]];
  };
  function tablet(w,d,h){
    const outline=cut(w,d),p=[],idx=[];
    for(const [height,f] of [[0,1],[-4,1],[-h*.78,.925],[-h,.80]]){
      for(const [x,z] of outline)p.push(x*f,height,z*f);
    }
    for(let i=1;i<7;i++)idx.push(0,i+1,i);
    for(let k=0;k<3;k++)for(let i=0;i<8;i++){
      const a=k*8+i,q=k*8+(i+1)%8;idx.push(a,q,a+8,q,q+8,a+8);
    }
    for(let i=1;i<7;i++)idx.push(24,24+i,25+i);
    const g=own(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);
    const flat=own(g.toNonIndexed());flat.computeVertexNormals();return flat;
  }
  for(const [index,row] of b.pieces.entries()){
    const w=row.width,d=row.length,g=group(root,row.x,row.h,row.y/DEPTH);
    g.name='Phase stair '+(index+1);g.rotation.y=row.yaw;
    const floor=ivory.clone(),rim=gold.clone(),dark=slate.clone(),inlay=opal.clone();
    for(const m of [floor,rim,dark,inlay]){own(m);m.transparent=true;}
    floor.onBeforeCompile=ivory.onBeforeCompile;
    const h=Math.min(42,d*.31);mesh(g,tablet(w,d,h),floor);
    const outline=cut(w*.93,d*.87);
    for(let i=0;i<outline.length;i++){
      const [ax,az]=outline[i],[bx,bz]=outline[(i+1)%outline.length];
      bar(g,rim,[ax,.45,az],[bx,.45,bz],3.4,2.4);
      bar(g,dark,[ax,-h*.64,az],[bx,-h*.64,bz],4.2,3.7);
    }
    for(const side of [-1,1])for(let j=0;j<3;j++){
      const s=side*(.20+j*.084)*w;
      bar(g,rim,[s-4,-h*.49,d*.471],[s+3,-h*.22,d*.486],2.5,2.5);
      bar(g,inlay,[s-5,.9,side*7],[s+4,.9,-side*7],2,1.5);
    }
    diamond(g,rim,0,1,0,11,1.6,14);diamond(g,inlay,0,2,0,6,1.1,8);
    const mark=group(root,row.x,row.h+.3,row.y/DEPTH);mark.rotation.y=row.yaw;mark.name='Unformed stair outline '+(index+1);
    const hint=own(new T.MeshBasicMaterial({color:0xbca6f0,transparent:true,opacity:.20,depthWrite:false,side:T.DoubleSide}));
    for(const side of [-1,1]){
      for(const sign of [-1,1]){
        const x=side*w*.44,z=sign*d*.39;
        bar(mark,hint,[x,0,z],[x-side*w*.115,0,z],2.1,2.1);
        bar(mark,hint,[x,0,z],[x,0,z-sign*d*.17],2.1,2.1);
      }
    }
    stages.push({g,mark,hint,mats:[floor,rim,dark,inlay],width:w,length:d});
  }
  k.finish();
  root.updateMatrixWorld(true);
  const stones=new Set(wallMats),moving=new Set([lens,orbit,...hoops,crystal,spindle,folio]);
  for(const stage of stages)stones.add(stage.mats[0]);
  for(const anchor of [base,gate,mechanism,desk,lens,...hoops,crystal,spindle,folio])packArchive(T,anchor,stones,moving,own);
  const tabletShapes=new Map();
  for(const stage of stages){
    const key=stage.width+':'+stage.length,template=tabletShapes.get(key);
    if(!template){
      stage.mats=packArchive(T,stage.g,stones,moving,own);tabletShapes.set(key,stage.g.children.slice());
    }else{
      stage.g.clear();stage.mats=[];
      for(const original of template){
        const m=own(original.material.clone());m.onBeforeCompile=original.material.onBeforeCompile;
        const instance=new T.Mesh(original.geometry,m);instance.castShadow=original.castShadow;instance.receiveShadow=true;instance.matrixAutoUpdate=false;
        stage.g.add(instance);stage.mats.push(m);
      }
    }
  }

  // Convert a swept world bound into the same orthographic screen plane used by
  // world/view.mjs. Overscan keeps near-offscreen shadow casters and animated tips.
  root.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(root);bounds.max.y+=b.spec.drop+50;bounds.min.y-=b.spec.drop+50;
  let view=null;
  function nearView(box,margin,ref){
    if(!view)return true;
    const y0=box.min.z*DEPTH+(ref-box.max.y)*.814616474,y1=box.max.z*DEPTH+(ref-box.min.y)*.814616474;
    return box.max.x>=cam.x-view.hw-margin&&box.min.x<=cam.x+view.hw+margin&&y1>=cam.y-view.hh-margin&&y0<=cam.y+view.hh+margin;
  }
  const vaultBounds=new T.Box3().setFromObject(base).union(new T.Box3().setFromObject(gate)).union(new T.Box3().setFromObject(desk));
  const lensBounds=new T.Box3().setFromObject(mechanism);
  let elapsed=0,firstFrame=true;
  function update(dt){
    elapsed+=dt;clocks.value=elapsed;charge.value=b.state.claimed?1:b.state.armed?.62:.14;
    view=typeof cam!=='undefined'&&typeof pl!=='undefined'&&globalThis.RPG?.sv?.view?.();
    const ref=view?(map.environmentRide?.height??(map.walkSurface||terrain).height(pl.x,pl.gy)):0;
    root.visible=nearView(bounds,1250,ref);if(!root.visible&&!firstFrame)return;
    for(let i=0;i<stages.length;i++){
      const state=b.pose(i),stage=stages[i],{g,mark,hint,mats}=stage,alpha=clamp(state.alpha);
      if(g.position.y!==state.height)g.position.y=state.height;
      if(stage.alpha!==alpha||stage.solid!==state.solid){
        g.visible=alpha>.015;mark.visible=alpha<.92;
        for(const m of mats){m.opacity=alpha;m.depthWrite=!!state.solid;}
        stage.alpha=alpha;stage.solid=state.solid;
      }
      if(mark.visible)hint.opacity=(1-alpha)*(.17+.08*Math.sin(elapsed*1.51+i*.62));
    }
    if(firstFrame||nearView(vaultBounds,700,ref)){
      orbit.rotation.y=.38*elapsed;
      hoops.forEach((n,i)=>{n.rotation.z=i*.56+elapsed*(i%2?-.19:.15);});
      lens.position.y=apex*1.15+2.9*Math.sin(elapsed*.91);crystal.rotation.y=elapsed*.17;
      folio.position.y=78+(b.state.claimed?0:4+3*Math.sin(elapsed*.91));
    }
    if(firstFrame||nearView(lensBounds,630,ref)){
      spindle.rotation.y=elapsed*(b.state.armed?.57:.22);spindle.position.y=95+Math.sin(elapsed*1.4)*3.8;
    }
    firstFrame=false;
  }
  update(0);
  return {root,update,dispose:k.dispose};
}
