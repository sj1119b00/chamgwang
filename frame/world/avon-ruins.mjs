import {observationWheel} from './avon-observation-wheel.mjs';
import {civicBlocks} from './avon-civic-block.mjs?v=2';
import {mergeGeometries} from '../vendor/three/BufferGeometryUtils.js';
import {damagedTramway} from './avon-tramcut.mjs';
const D=.58,TAU=2*Math.PI;
export async function fallenCity(T,map,art){
  const {mesh,bar,post,beam,v,P,floor,moving}=art;
  const loader=new T.TextureLoader();
  const textures=await Promise.all(['civic-ruins','fractured-paving','civic-masonry'].map(name=>loader.loadAsync(new URL('../../assets/campaign/world/avon/'+name+'.webp',import.meta.url).href)));
  if(art.isDisposed()){for(const t of textures)t.dispose();return null;}
  const [facadeTex,stoneTex,masonryTex]=textures;
  for(const t of textures){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=6;t.colorSpace=T.SRGBColorSpace;}
  const weathered=new T.MeshStandardMaterial({map:facadeTex,roughness:.95,metalness:.03});
  const slabMat=new T.MeshStandardMaterial({map:stoneTex,color:0xb7abb0,roughness:.89,metalness:.04});
  const rust=new T.MeshStandardMaterial({color:0x614747,roughness:.86,metalness:.36});
  const bark=new T.MeshStandardMaterial({map:facadeTex,color:0x592d40,roughness:.93});
  const vein=new T.MeshBasicMaterial({color:0xe94d79,toneMapped:false});
  const memory=new T.MeshBasicMaterial({color:0xae71e1,toneMapped:false});
  const magenta=new T.MeshBasicMaterial({color:0xeb9bfa,toneMapped:false});
  const rubble=new T.IcosahedronGeometry(1,0),branches=new T.CylinderGeometry(.28,.58,1,7),thorn=new T.ConeGeometry(1,1,5);
  const panelG=new T.PlaneGeometry(1,1);weathered.side=T.DoubleSide;
  // Original generator state at the third parcel keeps the outer district and vegetation stable.
  let seed=675615123;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  function segment(a,b,diam,mat){
    const d=b.clone().sub(a),mid=a.clone().lerp(b,.5);
    const m=mesh(branches,mat,mid.x,mid.y,mid.z);m.scale.set(diam,d.length(),diam);
    m.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());
  }
  function stones(x,gy,r,n,scale=1){
    for(let i=0;i<n;i++){
      const a=random()*TAU,d=r*(.12+random()*.88),sx=x+Math.cos(a)*d,sy=gy+Math.sin(a)*d*D;
      const len=(13+random()*63)*scale;
      const stone=mesh(rubble,i%7===0?rust:slabMat,sx,floor(sx,sy)+len*.17,sy/D);
      stone.scale.set(len*(1.1+random()),len*(.24+.37*random()),len*(.48+.52*random()));stone.rotation.set(random(),random()*TAU,random()*.8);
    }
  }
  function tower(row,i){
    const [x,gy,w,d,oldH]=row,z=gy/D,base=floor(x,gy),h=oldH*(.33+random()*.26);
    const levels=Math.max(2,Math.round(h/130)),bay=w/4;
    for(let j=0;j<4;j++){
      const height=Math.max(80,h*(.43+random()*.55)),cx=x+(j-1.5)*bay;


      // Adjacent piers share the full texture atlas across their front elevation.
      const g=new T.PlaneGeometry(1,1,5,3),uv=g.attributes.uv,verts=g.attributes.position;
      for(let u=0;u<uv.count;u++){
        const y=uv.getY(u);
        uv.setXY(u,(uv.getX(u)+j)*.25,y*height/520);
        if(y>.99)verts.setY(u,.5+(random()-.5)*.29);
      }
      g.computeVertexNormals();
      const panel=mesh(g,weathered,cx,base+height*.5,z+d*.47);panel.scale.set(bay+2,height,1);
      for(const side of [-1,1]){
        const px=cx+side*bay*.47;
        bar(P.concrete,px,base+height*.52,z+d*.44,19,height*1.04,26);
        const tip=v(px+(random()-.5)*33,base+height+48+random()*60,z+d*.43-17);
        beam(rust,v(px,base+height-30,z+d*.44),tip,3);
      }
      if(j===0||j===3){
        const side=mesh(panelG,weathered,cx+(j===0?-1:1)*bay*.5,base+height*.47,z);side.rotation.y=Math.PI/2;side.scale.set(d,height*.94,1);
      }
      for(let k=1;k<=levels;k++){
        const level=128*k;if(level>height+35)break;
        if(random()<.24&&k>1)continue;
        const slab=bar(slabMat,cx,base+level,z,bay*.97,10,d*(.55+random()*.43));
        slab.rotation.set((random()-.5)*.19,(random()-.5)*.16,k>1?(random()-.5)*.14:0);
      }
    }
    stones(x,gy+d*.31,Math.max(w,d)*.67,20);
  }
  function wheel(){
    observationWheel(T,art);
    stones(-704,8,190,16,.76);
  }
  function thicket(x,gy,size){
    const z=gy/D,h=floor(x,gy),base=v(x,h,z);
    function limb(start,dir,len,width,depth){
      const end=start.clone().addScaledVector(dir,len);
      segment(start,end,width,bark);
      if(depth>0&&random()>.14){
        const d=v(width*.15,0,width*.56);
        segment(start.clone().add(d),end.clone().addScaledVector(d,.46),Math.max(3,width*.16),vein);
      }
      if(depth===0){
        const tip=mesh(thorn,random()>.62?vein:bark,end.x+dir.x*len*.34,end.y+dir.y*len*.34,end.z+dir.z*len*.34);
        tip.scale.set(Math.max(2,width*.5),len*.8,Math.max(2,width*.46));tip.quaternion.setFromUnitVectors(v(0,1,0),dir);return;
      }
      const a=random()*TAU;
      for(const side of [-1,1]){
        const dx=Math.cos(a+side*1.28),dz=Math.sin(a+side*1.28);
        const nd=v(dir.x*.56+dx*(.6+random()*.27),dir.y*.55+.22+random()*.48,dir.z*.56+dz*.65).normalize();
        limb(end,nd,len*(.62+.15*random()),width*.67,depth-1);
      }
      if(depth===1&&random()<.36){
        const crystal=mesh(new T.OctahedronGeometry(1),memory,end.x,end.y,end.z);crystal.scale.set(4,15,5);
      }
    }
    limb(base,v((random()-.5)*.35,1,(random()-.5)*.3).normalize(),size*.28,size*.115,5);
    for(let j=0;j<5;j++){
      const a=j*TAU/5+random()*.4,vx=Math.cos(a),vz=Math.sin(a);
      segment(base.clone().add(v(vx*size*.43,4,vz*size*.43)),base.clone().add(v(0,size*.10,0)),size*.058,bark);
    }
    for(let j=0;j<7;j++){
      const a=random()*TAU,r=size*.45*random(),cx=x+Math.cos(a)*r,cz=z+Math.sin(a)*r;
      const q=mesh(rubble,j%3?rust:vein,cx,floor(cx,cz*D)+10,cz);q.scale.set(7+random()*13,15+random()*40,7+random()*14);
    }
  }
  function brain(){
    const [x,gy]=map.regional.design.concourse.memory.center,z=gy/D,base=floor(x,gy),g=new T.Group();moving.add(g);
    g.position.set(x,base+180,z);g.rotation.y=-.4;g.scale.setScalar(1.43);
    const project=new T.MeshBasicMaterial({color:0xae58d4,transparent:true,opacity:.35,depthWrite:false});
    const ridge=new T.MeshBasicMaterial({color:0xf5b6ff,toneMapped:false});
    const lobe=(a,b,side)=>{
      const cb=Math.cos(b),u=Math.cos(a)*cb,f=Math.sin(a)*cb,w=Math.sin(b);
      const scallop=1+.044*Math.sin(10*a+5*b)+.03*Math.sin(17*b-2*a);
      return v(u*76*scallop,w*49*scallop+5*u,side*(5+Math.max(0,f)*45)*scallop);
    };
    const folds=[];
    for(const side of [-1,1]){
      const blob=mesh(new T.SphereGeometry(1,30,21),project,0,1,side*20,g);blob.scale.set(77,47,30);
      for(let i=1;i<12;i++){
        const a=i*Math.PI/12,pts=[];
        for(let j=0;j<27;j++){
          const b=-1.34+j*(2.7/26);
          pts.push(lobe(a+.10*Math.sin(b*7+i)+.056*Math.sin(b*11-i),b,side));
        }
        folds.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts),28,1.45,4,false));
      }
    }
    // The low-resolution view keeps every traced sulcus and skips alternate
    // rings along each thin stroke. Both passes share the same vertex buffer.
    const ridges=mergeGeometries(folds),indices=Array.from(ridges.index.array),full=indices.length;
    let offset=0;
    for(const tube of folds){
      const {tubularSegments:along,radialSegments:around}=tube.parameters,width=around+1;
      for(let j=0;j<along;j+=2)for(let k=0;k<around;k++){
        const a=offset+j*width+k,b=a+2*width;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
      offset+=tube.attributes.position.count;tube.dispose();
    }
    const reduced=indices.length-full;
    ridges.setIndex(indices);ridges.setDrawRange(0,full);
    mesh(ridges,ridge,0,0,0,g).name='Avon memory / cortical ridges';
    let low=false;
    function setResolution(pixelsPerUnit){
      if(!(pixelsPerUnit>0))return;
      const next=1.43*3*pixelsPerUnit<(low?1:.77);
      if(next!==low){low=next;ridges.setDrawRange(low?full:0,low?reduced:full);}
    }
    for(const [r,h,m] of [[91,10,P.frame],[80,22,P.brass],[67,39,memory]]){
      const tor=mesh(new T.TorusGeometry(r,4,6,40),m,x,base+h,z);tor.rotation.x=-Math.PI/2;
    }
    post(P.ink,x,base,z,146,28);post(P.frame,x,base+29,z,98,19);
    const trace=mesh(new T.TorusGeometry(99,2,6,48),magenta,x,base+46,z,moving);trace.rotation.x=-Math.PI/2;
    for(let j=0;j<3;j++){
      const a=j*TAU/3+.4,px=x+Math.cos(a)*85,pz=z+Math.sin(a)*85;
      post(P.frame,px,base,pz,13,77);post(memory,px,base+77,pz,9,13);
    }
    return {g,trace,base,setResolution,x:x+map.regional.sites.O.x,y:gy+map.regional.sites.O.y};
  }
  const towers=map.regional.design.concourse.towers;
  civicBlocks(T,towers,art,masonryTex);
  damagedTramway(T,art.terrain,art,masonryTex,map.regional.design.relief.subsidence);
  towers.slice(2).forEach(tower);wheel();
  const b=brain(),saveId='avonMemoryPhases',spotId='avon_memory_synchronizer';
  const reading=map.regional.design.concourse.memory,o=map.regional.sites.O;
  const reader={x:o.x+reading.reader[0],y:o.y+reading.reader[1]};
  let clock=0,started=false,progress=Math.min(3,Number(PF.save.data.story.exploration?.[saveId])||0),label='';
  const words=['광장의 종은 첫 피난 열차가 떠난 뒤에도 울렸다.','홀로 남은 검표원은 마지막 승객의 이름을 불렀다.','사라진 시민들의 기억이 강 건너 보행교에 다시 모였다.'];
  function sync(){
    if(PF.field.M!==map||RPG.paused||lock||map.walkSurface?.state.onDeck||Math.hypot(pl.x-reader.x,(pl.gy-reader.y)/D)>reading.reach)return;
    let msg='';
    if(!started&&progress<3){started=true;clock=0;msg='두 고리가 겹칠 때 다시 동기화하세요.';}
    else if(progress>=3)msg=words[2];
    else if(clock%2.8<.89||clock%2.8>2.45){
      msg=words[progress++];const story=PF.save.data.story;(story.exploration||(story.exploration={}))[saveId]=progress;PF.save.commit();
      clock=1.3;RPG.sv.sfx('bell',.32);
    }else msg='위상 불일치 · 투영 고리가 보랏빛 원에 겹칠 때 입력하세요.';
    map.msg={t:'기억 동기화 '+progress+'/3',sub:msg,c:'#edb1f5',t0:RT};refresh();
  }
  function refresh(){
    const next=progress>=3?'복원된 시민 기억 열람':!started?'피난민 기억 · 동기화 시작':clock%2.8<.89||clock%2.8>2.45?'고리 정렬 · 기억 동기화':'기억 파형 대기';
    if(next===label)return;label=next;PF.spots.add({id:spotId,kind:'device',...reader,r:reading.reach,radiusInWorld:true,
      holdAutoMove:true,available:()=>!map.walkSurface?.state.onDeck,label:next,act:'avon:memory',onUse:sync});
  }
  refresh();
  for(const [x,gy,h] of [[-575,117,355],[975,-197,470],[-1250,-605,565],[1810,-490,510],[-780,-1160,479],[-1920,-1350,480],[-2550,-1690,520],[1720,-3240,460],[2390,-3600,540],[-1565,-4630,490],[-1070,-4890,505],[-3550,-3000,560],[1440,-5150,475],[380,-5800,445]])thicket(x,gy,h);
  for(const [x,y,r,n] of [[-482,140,238,18],[678,120,292,22],[445,-830,215,12],[-1190,-540,388,24],[-1800,-1450,315,23],[-2270,-1730,375,20],[2150,-3250,296,22],[-1410,-4550,318,21]])stones(x,y,r,n,.63);
  return {update(dt,t,pixelsPerUnit){
    b.setResolution(pixelsPerUnit);
    if(!RPG.paused&&started)clock+=dt;
    b.g.rotation.y=-.45+.36*Math.sin(t*.52);b.g.position.y=b.base+175+6*Math.sin(t*1.4);
    const phase=started?clock:t,k=(phase%2.8)/2.8;b.trace.scale.setScalar(.55+.95*k);
    b.trace.position.y=b.base+46+125*k;refresh();
  },dispose(){PF.spots.remove(spotId);}};
}

