import {workshop} from './workshop-kit.mjs';
import {packArchive} from './archive-batches.mjs';
import {shell} from './avon-facades.mjs';

// The window, desk tops, car and envelopes all use the same surveyed world space.
const D=.58,UP=Math.sqrt(1-D*D);
const keeperUrl=new URL('../../assets/campaign/world/darknet/signal-keeper.glb',import.meta.url);

function enamelSigns(T,own){
  if(typeof document==='undefined')return null;
  const c=document.createElement('canvas');c.width=512;c.height=512;
  const g=c.getContext('2d');
  function band(row,ground,ink,heading,sub){
    const y=row*64;
    g.fillStyle=ground;g.fillRect(0,y,512,64);
    g.fillStyle=ink;g.fillRect(4,y+5,5,54);g.fillRect(16,y+52,473,1);
    g.font='bold 35px "Malgun Gothic",sans-serif';g.fillText(heading,22,y+40);
    g.font='bold 17px sans-serif';g.textAlign='right';g.fillText(sub,495,y+39);g.textAlign='left';
    for(let j=0;j<9;j++)g.fillRect(440+j*6,y+55,3,3);
  }
  band(0,'#16282d','#ffdf99','야간 우편','NIGHT POST');
  band(1,'#155367','#b2f7ec','미배달 우편','DEAD LETTERS');
  band(2,'#884825','#fff1b6','수령 확인','RETURN SLIPS');
  band(3,'#242337','#e0b8ed','거주동  05','BLOCK 05');
  const face=g.createLinearGradient(0,256,94,491);
  face.addColorStop(0,'#69404e');face.addColorStop(.52,'#31253d');face.addColorStop(1,'#403546');
  g.fillStyle=face;g.fillRect(0,256,96,256);
  g.strokeStyle='#d189a7';g.lineWidth=3;g.strokeRect(4,260,88,247);
  g.fillStyle='#fbe8bc';g.textAlign='center';g.font='bold 43px "Malgun Gothic",sans-serif';
  for(const [j,char] of [...'야간우편'].entries())g.fillText(char,48,325+j*47);
  g.font='bold 14px sans-serif';g.fillStyle='#c4fcf4';g.fillText('K  ·  05',48,283);g.textAlign='left';
  const atlas=own(new T.CanvasTexture(c));atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=2;
  const m=own(new T.MeshBasicMaterial({map:atlas,color:0xe0e4de,toneMapped:false}));
  return (parent,row,x,y,z,w,h)=>{
    const geo=own(new T.PlaneGeometry(w,h)),uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++){
      if(row===4)uv.setXY(i,(1+94*uv.getX(i))/512,(1+254*uv.getY(i))/512);
      else uv.setY(i,1-(row+1)/8+(.004+.992*uv.getY(i))/8);
    }
    const mesh=new T.Mesh(geo,m);mesh.position.set(x,y,z);parent.add(mesh);
  };
}

// Powder coat is chipped below projecting sills. Across the large flat service
// shells the scale of the fine finish is independent of the dimension of a panel.
function weathered(material){
  const original=material.onBeforeCompile;
  material.customProgramCacheKey=()=>'night-post-metalwork-1';
  material.onBeforeCompile=function(s,r){
    original.call(this,s,r);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 postPoint;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\npostPoint=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 postPoint;
      float postHash(vec2 q){vec3 a=fract(q.xyx*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}
      float postNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(postHash(i),postHash(i+vec2(1.,0.)),f.x),mix(postHash(i+vec2(0.,1.)),postHash(i+1.),f.x),f.y);}
    `).replace('#include <color_fragment>',`#include <color_fragment>
      vec2 grain=vec2(postPoint.x+.77*postPoint.z,postPoint.y+.22*postPoint.z);
      float film=postNoise(grain*vec2(.042,.009));
      float wear=postNoise(grain*.19);
      diffuseColor.rgb*=.78+.26*film+.12*wear;
      diffuseColor.rgb+=vec3(.052,.021,.009)*max(film*.9+wear*.43-.78,0.);`);
  };
}

export function darknetPostHouse(T,map,terrain,Loader){
  const k=workshop(T),{root,own,mat,box,bar,drum,hoop,group,instance}=k;
  root.name='Darknet · night post and occupied signal window';
  const spec=map.regional?.design?.exploration?.letter;
  if(map.regional?.no!==5||map.room||!spec||!terrain.origin)return {root,update(){},dispose:k.dispose};
  const o=terrain.origin;
  root.position.set(o.x,0,o.y/D);
  const floor=([x,y])=>terrain.height(o.x+x,o.y+y);
  const coated=mat(0x293e4e,.55,.49),iron=mat(0x192837,.62,.55),rim=mat(0x87939a,.69,.39);
  const teal=mat(0x20606c,.48,.49),ochre=mat(0xa56c37,.5,.44),plum=mat(0x624b68,.46,.58);
  const rubber=mat(0x151d27,.12,.83),linen=mat(0xd3a787,.08,.89),paper=mat(0xffe7ae,.06,.71);
  const lit=(color,power)=>mat(color,.16,.35,{emissive:color,emissiveIntensity:power});
  const glass=lit(0x446c80,.46),rose=lit(0xb06a97,.78),room=lit(0xe9b37d,.68),tube=lit(0xa4efed,.95);
  const signs=enamelSigns(T,own);
  const [wx,wy]=spec.sites.window;
  const block=group(root,wx,spec.sill,wy/D);block.rotation.y=.12;
  const tower=group(block),fixtures=[],dynamic=[],barrierIds=[];
  tower.name='Occupied night-post apartment';
  const registerBarrier=(name,x,z,rx,rz,yaw=0)=>{
    terrain.setBarrier(name,{x:o.x+x,y:o.y+z*D,rx,rz,yaw});barrierIds.push(name);
  };
  function chamfer(parent,m,x,y,z,w,d,rings){
    const geometry=own(shell(T,w,d,rings));const obj=new T.Mesh(geometry,m);
    obj.position.set(x,y,z);obj.castShadow=obj.receiveShadow=true;parent.add(obj);
  }
  function wire(parent,m,a,b,sag,thickness){
    let last=a;
    for(let i=1;i<=7;i++){
      const t=i/7,now=a.map((p,idx)=>p+(b[idx]-p)*t-(idx===1?4*sag*t*(1-t):0));
      bar(parent,m,last,now,thickness,thickness,true);last=now;
    }
  }
  function blower(parent,x,y,z,r){
    box(parent,coated,x,y,z-3,r*2.65,r*2.3,15);
    drum(parent,rubber,x,y,z+5,r,5,Math.PI/2);hoop(parent,rim,x,y,z+8,r);
    for(let j=-2;j<=2;j++)bar(parent,iron,[x-r*.82,y+j*r*.28,z+10],[x+r*.82,y+j*r*.28,z+10],2);
    drum(parent,rim,x,y,z+10,r*.23,3,Math.PI/2);
  }
  // The podium is a cut-and-set stack built from the service basin to the rail.
  // Setbacks expose the balcony edges and leave the route to the upper roof open.
  const depth=spec.sill-floor(spec.sites.window)+58;
  chamfer(tower,coated,-26,-depth,-107,237,153,[[0,1.16],[42,1.16],[56,1.05],[depth-161,1.05],[depth-145,1.0],[depth-39,1]]);
  chamfer(tower,iron,-29,-39,-113,231,149,[[0,1],[126,1],[138,.91]]);
  chamfer(tower,teal,-27,99,-118,216,141,[[0,1],[15,1],[20,.94]]);
  registerBarrier('night-post-house',wx-38,wy/D-109,115,73,.12);
  for(let n=0;n<7;n++){
    const y=-depth+81+n*119;
    box(tower,iron,-28,y-3,-30,235,13,15);
    for(let bay=0;bay<4;bay++){
      const x=-109+bay*52,z=-27;
      box(tower,n%2?coated:teal,x,y+45,z,49,69,8);
      box(tower,rubber,x,y+54,z+5,39,34,4);
      const tint=(bay+n)%5===0?room:(2*bay+n)%5===0?rose:glass;
      box(tower,tint,x-8.8,y+54,z+8,14.8,25,2);
      box(tower,(bay+2*n)%4?tint:iron,x+8.8,y+54,z+8,14.8,25,2);
      box(tower,rim,x,y+36,z+10,44,3,10);
      for(let j=0;j<(bay+n)%3;j++)box(tower,iron,x,y+60-j*6,z+11,37,3,3);
      if((n+bay)%4===0)blower(tower,x,y+15,z+4,8);
    }
    for(const x of [-146,95]){
      box(tower,iron,x,y+44,-92,11,104,23);
      box(tower,glass,x,y+49,-130,12,32,37);
    }
  }
  for(const x of [-143,92]){
    bar(tower,rim,[x,-depth+22,-20],[x,-144,-20],8,8,true);
    bar(tower,teal,[x,-144,-20],[x+11,-117,-13],9,9,true);
    bar(tower,rim,[x+11,-117,-13],[x+11,95,-13],8,8,true);
    for(let y=-depth+44;y<88;y+=89)box(tower,ochre,x,y,-21,17,4,16);
  }
  // Open the front wall to the room; wardrobe, shutters and the citizen sit in
  // different depth planes. The sill catches the letter at the end of its arc.
  box(tower,iron,-26,-40,-5,232,13,79);
  box(tower,room,-33,20,-29,174,99,5);
  for(let j=0;j<8;j++)box(tower,j%3?linen:room,-103+j*19,25,-25,3,82,4);
  box(tower,teal,-126,23,-20,21,117,47);box(tower,coated,67,22,-20,25,114,48);
  for(const y of [-24,-4,16,36,56])box(tower,ochre,65,y,-1,27,2.5,10);
  box(tower,ochre,-71,34,-19,63,4,14);
  for(let j=0;j<8;j++)box(tower,[plum,iron,paper,teal][j%4],-97+j*7,46,-16,4.5,18+(j%3)*5,7,0,0,j===3?.18:0);
  box(tower,iron,-30,79,-14,209,6,27);
  box(tower,room,-40,75,1,125,3,4);
  box(tower,teal,-52,-9,23,161,16,21);box(tower,rim,-54,-.5,24,170,3.8,24);
  for(const x of [-131,-112,31,48])bar(tower,coated,[x,-32,-11],[x,-4,30],4.5);
  for(let i=0;i<7;i++){
    const a=group(tower,-132+i*28,86,-10);a.rotation.x=.16;
    box(a,i%3?teal:coated,0,0,0,29,4,35);box(a,i%3?teal:coated,0,-3,17,29,6,3);
  }
  for(const x of [-132,58])bar(tower,rim,[x,51,-17],[x,78,31],3.1);
  signs?.(tower,0,-38,95,13,133,18);
  const blade=group(tower,-156,20,8);blade.rotation.y=.19;
  box(blade,iron,0,0,0,39,122,11);box(blade,rose,-19,0,2,2.5,118,7);
  box(blade,tube,18,0,2,1.8,118,7);signs?.(blade,4,0,0,6,35,116);
  for(const y of [-25,66])bar(tower,coated,[-119,y,-23],[-156,y,7],5,7);
  const unit=group(tower,-108,120,-108);unit.rotation.y=.19;
  chamfer(unit,iron,0,0,0,62,55,[[0,.91],[4,1],[25,1],[30,.88]]);
  hoop(unit,rim,0,31,0,21,Math.PI/2);
  for(let j=-2;j<=2;j++)box(unit,rim,0,32,j*6,33-Math.abs(j)*4,2,2);
  drum(tower,coated,36,153,-112,22,55);drum(tower,rim,36,182,-112,24,4);
  bar(tower,rim,[58,148,-116],[78,148,-116],5,5,true);
  bar(tower,rim,[78,148,-116],[78,121,-128],5,5,true);
  wire(tower,rubber,[-137,99,-22],[60,101,-17],12,2.6);
  signs?.(tower,3,-25,-66,-18,116,16);

  function counter(id,row){
    const site=spec.fixtures[id],base=group(root,site[0],floor(site),site[1]/D);
    base.rotation.y=id==='tray'?.23:-.35;fixtures.push(base);
    base.name=id==='tray'?'Upper dead-letter sorting tray':'Lower return-slip registry';
    registerBarrier('night-post-'+id,site[0],site[1]/D,site[2],site[3],base.rotation.y);
    chamfer(base,iron,0,-5,0,48,35,[[0,1],[5,1],[10,.76],[48,.76],[53,.91]]);
    chamfer(base,id==='tray'?teal:ochre,0,41,-1,53,41,[[0,.91],[6,1],[34,1],[37,.94]]);
    for(let n=0;n<3;n++){
      box(base,rubber,0,52+6*n,20,32,3,3);
      box(base,rim,0,51+6*n,20,34,1.5,3);
    }
    box(base,coated,0,78,-15,50,5,15);
    for(const x of [-20,20])box(base,iron,x,89,-17,3,25,4);
    box(base,coated,0,101,-17,65,17,4);signs?.(base,row,0,101,-14.8,60,12);
    box(base,ochre,0,77,7,39,2,21);box(base,iron,0,79,-.7,38,5,4);
    return base;
  }
  const tray=counter('tray',1),receipt=counter('receipt',2);
  function envelope(parent,x,y,z,scale=1){
    const part=group(parent,x,y,z);part.scale.setScalar(scale);
    box(part,paper,0,0,0,24,2,15);
    bar(part,ochre,[-11,1.3,-6],[0,1.3,1.5],.9);bar(part,ochre,[0,1.3,1.5],[11,1.3,-6],.9);
    box(part,plum,7,1.3,4,3.5,.7,2.5);
    dynamic.push(part);return part;
  }
  const waiting=envelope(tray,-1,79,8),answer=envelope(receipt,0,79,8);
  waiting.name='Unsorted night letter';answer.name='Return slip in the market registry';
  const moving=envelope(root,0,0,0,1.32);moving.name='Letter passing from the aerial car to the sill';
  const kept=envelope(tower,-16,2,13);kept.name='Letter on the resident sill';
  const lamp=group(tower,0,spec.lampHeight-spec.sill,38);dynamic.push(lamp);
  lamp.name='Resident shutter signal';
  bar(tower,iron,[0,82,-4],[0,74,35],5,5,true);
  box(tower,iron,0,74,38,38,30,11);box(tower,ochre,0,90,41,43,3,14);
  const signalMat=lit(0xffbe6f,1.35);
  box(lamp,signalMat,0,0,7,28,20,5);
  // The soft light around the lens breaks into two short flashes and a long
  // open interval. Transparent falloff leaves the casing and citizen visible.
  const size=32,rgba=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const d=Math.hypot((x+.5)/size-.5,(y+.5)/size-.5)*2,at=(y*size+x)*4;
    rgba[at]=rgba[at+1]=rgba[at+2]=255;rgba[at+3]=Math.round(255*Math.pow(Math.max(0,1-d),2.1));
  }
  const lensTexture=own(new T.DataTexture(rgba,size,size));lensTexture.magFilter=T.LinearFilter;lensTexture.needsUpdate=true;
  const glowMaterial=own(new T.SpriteMaterial({map:lensTexture,color:0x68eff3,transparent:true,opacity:0,
    blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
  const halo=new T.Sprite(glowMaterial);halo.name='Light from apartment semaphore';halo.position.set(0,1,15);
  halo.scale.set(97,72,1);halo.userData.ignoreActorDepth=true;lamp.add(halo);
  const anchors=new Set(dynamic);
  k.finish();root.updateMatrixWorld(true);
  for(const part of [tower,...fixtures,...dynamic]){
    packArchive(T,part,new Set(),anchors,own);
    for(const m of part.children)if(m.material?.isMeshStandardMaterial&&!anchors.has(part))weathered(m.material);
  }
  let model=null,mix=null,clipDuration=1,arm=null,head=null,lastTime=-Infinity,observedTime=0,request=0,received=0,closed=false;
  const baseArm=new T.Quaternion(),baseHead=new T.Quaternion();
  const ready=new Loader().loadAsync(keeperUrl.href).then(gltf=>{
    const person=gltf.scene;
    person.traverse(obj=>{
      if(!obj.isSkinnedMesh)return;
      obj.castShadow=obj.receiveShadow=true;
      own(obj.geometry);own(obj.material);own(obj.skeleton);
      if(obj.material.map){
        own(obj.material.map);
        obj.material.emissive.setHex(0x9a7151);obj.material.emissiveIntensity=.64;obj.material.emissiveMap=obj.material.map;
      }
    });
    if(closed){person.traverse(obj=>{if(obj.isSkinnedMesh)obj.material.map?.image?.close?.();});k.dispose();return;}
    model=person;person.name='Night post · apartment resident';
    person.position.set(-38,-33.5,7);person.scale.setScalar(57);tower.add(person);
    mix=new T.AnimationMixer(person);
    mix.clipAction(gltf.animations[0]).play();
    arm=person.getObjectByName('resident_UpperArmR');head=person.getObjectByName('resident_Head');
    clipDuration=gltf.animations[0].duration;
    if(arm)baseArm.copy(arm.quaternion);
    if(head)baseHead.copy(head.quaternion);
  });
  const {lower,upper}=map.regional.design.exploration.sites;
  const axis=new T.Vector2(upper[0]-lower[0],(upper[1]-lower[1])/D).normalize();
  const start=new T.Vector3(),end=new T.Vector3(),lampIdle=new T.Color(0x422d29);
  const amber=new T.Color(0xffb34e),green=new T.Color(0x6cffe4),read=new T.Color(0xffd594);
  const light=lamp.children.find(a=>a.isMesh).geometry.attributes;
  function lampColor(c,strength){
    for(let i=0;i<light.color.count;i++){
      light.color.setXYZ(i,c.r,c.g,c.b);light.archiveGlow.setXYZ(i,c.r*strength,c.g*strength,c.b*strength);
    }
    light.color.needsUpdate=light.archiveGlow.needsUpdate=true;
  }
  let lastSignal='';
  function update(dt,time){
    observedTime=time;
    const s=globalThis.PF?.exploration?.stateFor(map),l=s?.letter,signal=l?.signal||'off',stage=l?.stage||0;
    if(signal!==lastSignal){
      const lit=signal==='open'||signal==='received'||signal==='first'||signal==='second';
      const color=signal==='open'?green:signal==='received'?read:lit?amber:lampIdle;
      lampColor(color,lit?.95:.03);halo.visible=lit;
      glowMaterial.color.copy(color);glowMaterial.opacity=signal==='received'?.34:.78;
      lastSignal=signal;
    }
    waiting.visible=s?.stage===3&&stage===0;kept.visible=stage>=2&&(l?.flight??1)>=1;answer.visible=stage===2&&kept.visible;
    moving.visible=!!l?.launch&&l.flight>=0&&l.flight<1&&stage>=2;
    if(moving.visible){
      const t=l.flight;
      start.set(l.launch.x-o.x+52*axis.y,l.launch.height+91,(l.launch.gy-o.y)/D-52*axis.x);
      end.set(-16,3,13).applyMatrix4(block.matrix);
      moving.position.lerpVectors(start,end,t);moving.position.y+=72*Math.sin(Math.PI*t);
      moving.rotation.set(.25*Math.sin(Math.PI*t),-.6+.68*t,.44*Math.sin(Math.PI*2*t));
    }
    request=signal==='open'||signal==='first'||signal==='second'?1:0;
    received=stage>=2?1:0;
  }
  function beforeRender(gpu,scene,camera){
    if(!mix||observedTime-lastTime<1/24)return;
    const dx=wx+o.x-camera.position.x;
    const dy=(540-camera.position.y)*UP-((wy+o.y)/D-camera.position.z)*D;
    if(Math.abs(dx)>camera.right+190||Math.abs(dy)>camera.top+140)return;
    if(arm)arm.quaternion.copy(baseArm);
    if(head)head.quaternion.copy(baseHead);
    mix.setTime(observedTime%clipDuration);
    // Head turns to follow the carriage. The resident raises a hand at the
    // window, then brings it to the chest to acknowledge the delivered letter.
    if(head){baseHead.copy(head.quaternion);head.rotateY(.2+request*.30);}
    if(arm){baseArm.copy(arm.quaternion);arm.rotateZ(-.16-request*.67-received*.2);arm.rotateX(-request*.36-received*.16);}
    lastTime=observedTime;
  }
  function dispose(){
    if(closed)return;closed=true;
    for(const id of barrierIds)terrain.setBarrier(id,null);
    if(mix){mix.stopAllAction();mix.uncacheRoot(model);}
    if(model)model.traverse(obj=>{if(obj.isSkinnedMesh)obj.material.map?.image?.close?.();});
    k.dispose();
  }
  update(0,0);
  return {root,ready,update,beforeRender,dispose};
}
