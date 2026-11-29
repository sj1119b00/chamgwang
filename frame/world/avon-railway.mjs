import {workshop} from './workshop-kit.mjs';
import {packArchive} from './archive-batches.mjs?v=2';
import {coachAudio} from './avon-coach-audio.mjs';
import {stationmaster} from './avon-stationmaster.mjs';

// Coach floors and the station edge share the same surveyed rail elevation.
// The window openings, vestibule and undercarriage remain open in the depth pass.
export function civicRailway(T,map,terrain,track,surface){
  const kit=workshop(T),{root,group,box,bar,drum,mat,own}=kit;
  const station=map.regional.design.concourse.station,pf=surface.platform;
  const sound=coachAudio(terrain.origin,station);
  root.name='Avon / Bay 03 return service';
  const steel=mat(0x434a49,.66,.60),oxide=mat(0x794f3a,.42,.80),skin=mat(0x345d5a,.48,.52);
  const cream=mat(0xc2b79a,.34,.57),charcoal=mat(0x292a2a,.36,.74),brass=mat(0xb3955c,.65,.47);
  const timber=mat(0x84674e,.05,.83),seat=mat(0x784741,.13,.78),stone=mat(0x8c8576,.07,.84);
  const warm=mat(0xe7c68d,.08,.44,{emissive:0xffc979,emissiveIntensity:.62});
  const glass=mat(0x466063,.43,.28),red=mat(0xb85348,.2,.49,{emissive:0xb64638,emissiveIntensity:.45});
  const frames=new Set(),cars=[],lod={details:new Set(),ranges:[]};
  function trim(parent){const node=group(parent);lod.details.add(node);return node;}
  function assembly(name,parent){
    const g=group(parent);g.name=name;frames.add(g);return g;
  }
  function model(parent,geometry,m){
    const o=new T.Mesh(own(geometry),m);o.castShadow=o.receiveShadow=true;parent.add(o);
  }
  function curveWindow(shape,x0,x1,low,top,corner){
    shape.moveTo(x0,low);shape.lineTo(x0,top-corner);
    shape.quadraticCurveTo(x0,top,x0+corner,top);shape.lineTo(x1-corner,top);
    shape.quadraticCurveTo(x1,top,x1,top-corner);shape.lineTo(x1,low);shape.closePath();
  }
  function sidewall(car,details,near,from,to){
    const face=new T.Shape(),z=near?98:-101;
    face.moveTo(from,14);face.lineTo(to,14);face.lineTo(to,175);face.lineTo(from,175);face.closePath();
    const pitch=(to-from-12)/3;
    for(let j=0;j<3;j++){
      const left=from+9+j*pitch,right=left+pitch-9,window=new T.Path();
      curveWindow(window,left,right,72,157,8);face.holes.push(window);
      const railZ=near?101:-102;
      box(car,brass,(left+right)/2,71,railZ,right-left+4,3,5);
      box(car,steel,(left+right)/2,128,railZ,right-left,4,3);
      if(!near)box(car,glass,(left+right)/2,116,z+5,right-left,79,2);
    }
    const sheet=new T.ExtrudeGeometry(face,{depth:3,bevelEnabled:false,curveSegments:3});sheet.translate(0,0,z);
    model(car,sheet,cream);
    box(car,skin,(from+to)/2,42,z+(near?4:-1),to-from,54,3);
    box(car,brass,(from+to)/2,62,z+(near?6:-3),to-from,3,4);
    for(let i=1;i<9;i++)box(details,steel,from+(to-from)*i/10,33,z+(near?6:-3),2,31,2);
  }
  function roof(car,details){
    const xs=[-252,-234,-207,207,234,252],widths=[67,92,103,103,92,67],heights=[163,180,190,190,180,163];
    const verts=[],idx=[];
    const section=[[-1,0],[-.98,.28],[-.8,.70],[-.46,.95],[.46,.95],[.8,.70],[.98,.28],[1,0]];
    for(let i=0;i<xs.length;i++)for(const [w,h] of section)verts.push(xs[i],heights[i]+h*19,w*widths[i]);
    for(let i=1;i<xs.length;i++)for(let j=1;j<section.length;j++){
      const a=(i-1)*section.length+j-1,b=a+section.length;idx.push(a,a+1,b,a+1,b+1,b);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();model(car,g,steel);
    for(const x of [-181,-111,-44,44,111,181]){
      for(const side of [-1,1]){
        bar(details,oxide,[x,191,side*100],[x,205,side*78],3,4);
        bar(details,oxide,[x,205,side*78],[x,209,side*44],3,4);
      }
      box(details,oxide,x,209,0,3,2,91);
    }
    box(car,skin,0,212,0,164,10,48);
    for(const x of [-69,-48,-27,-6,15,36,57])box(details,charcoal,x,219,0,12,3,35);
  }
  function endFrame(car,sign,leading){
    const x=sign*237;
    box(car,skin,x,40,0,12,64,167);
    box(car,cream,x,83,0,10,24,168);box(car,cream,x,160,0,11,14,165);
    for(const z of [-80,-27,27,80])box(car,cream,x,125,z,11,70,5);
    for(const z of [-52,0,52])box(car,glass,x-sign*3,126,z,4,51,43);
    for(const z of [-66,66]){
      drum(car,steel,x+sign*9,64,z,12,10,0,Math.PI/2);
      drum(car,leading?warm:red,x+sign*15,64,z,8,3,0,Math.PI/2);
    }
    box(car,charcoal,x+sign*12,-8,0,19,14,161);
    box(car,steel,x+sign*23,-18,0,21,13,23);
  }
  function coach(i){
    const car=assembly(i?'Trailing railway coach':'Bay 03 municipal motor coach',root);
    const cabin=group(car),bodyTrim=trim(cabin),bogieTrim=trim(car);cabin.scale.y=1.67;
    box(car,steel,0,-6,0,474,18,194);box(car,charcoal,0,3,0,468,5,195);
    for(const sign of [-1,1]){
      const a=sign<0?-233:56,b=sign<0?-56:233;
      for(const near of [false,true])sidewall(cabin,bodyTrim,near,a,b);
      endFrame(cabin,sign,i===0&&sign>0);
      const x=sign*153;
      box(car,charcoal,x,-24,0,104,22,141);
      for(const ax of [x-34,x+34])for(const z of [-70,70]){
        drum(car,charcoal,ax,-14,z,18,11,Math.PI/2);
        drum(bogieTrim,oxide,ax,-14,z+Math.sign(z)*6,11,3,Math.PI/2);
      }
      for(const ax of [x-39,x+38])for(const z of [-51,51]){
        box(cabin,timber,ax,27,z,15,42,49);box(cabin,seat,ax+9,38,z,26,7,45);
      }
      for(const z of [-103,103])box(car,brass,sign*140,13,z,194,4,4);
    }
    box(cabin,cream,0,168,100,114,18,5);
    box(car,brass,0,5,100,109,4,12);
    for(const z of [-53,-5,44])box(car,steel,0,6,z,105,3,3);
    box(cabin,charcoal,0,79,-96,114,151,5);
    for(const x of [-29,29])box(cabin,glass,x,121,-91,45,42,3);
    box(cabin,warm,0,151,-89,26,6,2);
    for(const x of [-57,57]){
      bar(cabin,brass,[x,14,99],[x,147,99],4,4,true);
      box(cabin,warm,x,162,101,9,6,3);
      bar(cabin,steel,[x,158,99],[x,158,-93],4,5);
    }
    const leaves=[-1,1].map(side=>{
      const door=assembly(i?'Trailer sliding door':'Motor coach sliding door',cabin);
      box(door,skin,0,81,94,55,155,5);
      box(door,cream,0,117,98,50,60,3);
      box(door,glass,0,118,100,38,48,2);
      box(door,brass,-side*14,82,101,2,18,3);
      for(const y of [33,40,47])box(door,steel,0,y,98,30,2,2);
      return door;
    });
    roof(cabin,bodyTrim);return {car,leaves};
  }
  cars.push(coach(0),coach(1));

  const decks=assembly('Bay 03 / stone platform and stair',root),stair=map.regional.design.concourse.station.stair;
  const [s0,s1]=station.along,[q0,q1]=station.across;
  const xyz=(s,q,off=0)=>{const p=pf.point(s,q);return [p.x,pf.level(s)+off,p.z];};
  // Timber ties and bolted fishplates follow the surveyed rail on the approach.
  const curveLength=track.getLength();
  function trackPoint(s,q,h){
    const t=station.stopAt+s/curveLength,p=track.getPointAt(t),axis=track.getTangentAt(t);
    const norm=Math.hypot(axis.x,axis.z);
    return [p.x-q*axis.z/norm,p.y+h,p.z+q*axis.x/norm];
  }
  const fasteners=trim(decks);
  for(let s=-1184;s<=1184;s+=32){
    bar(decks,timber,trackPoint(s,-82,10),trackPoint(s,82,10),9,10);
    for(const q of [-70,70]){
      if(s%128===0)bar(fasteners,oxide,trackPoint(s-8,q-4,21),trackPoint(s+8,q-4,21),3,6);
    }
  }
  for(let s=-1184;s<1216;s+=128)for(const q of [-70,70]){
    bar(decks,steel,trackPoint(s,q,25.8),trackPoint(Math.min(s+128,1216),q,25.8),7,3);
  }
  function face(parent,m,corners){
    const g=new T.BufferGeometry(),positions=corners.flat();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();model(parent,g,m);
  }
  function slab(a,b,c,d,top,bottom,chips){
    const pts=[xyz(a,c,top),xyz(a,d,top),xyz(b,d,top),xyz(b,c,top)],low=pts.map(([x,y,z])=>[x,y-bottom,z]);
    face(decks,chips,pts);for(let i=0;i<4;i++)face(decks,steel,[pts[i],low[i],low[(i+1)%4],pts[(i+1)%4]]);
    face(decks,charcoal,low.reverse());
  }
  slab(s0,s1,q0,q1,0,24,stone);
  for(let a=s0+2;a<s1-4;a+=44){
    slab(a,Math.min(a+42,s1),q0+1,q0+13,1.5,4,cream);
    if((a-s0)%88===2)bar(decks,brass,xyz(a,q0+21,1),xyz(a+27,q0+21,1),2,3);
  }
  for(const s of [s0+41,-13,s1-30]){
    const a=xyz(s,158,-22),b=xyz(s,224,-22),p=pf.point(s,202);
    const low=terrain.height(terrain.origin.x+p.x,terrain.origin.y+p.z*.58);
    bar(decks,stone,[p.x,low,p.z],[p.x,pf.level(s)-88,p.z],34,40);
    for(const top of [a,b])bar(decks,steel,[p.x,pf.level(s)-102,p.z],top,16,13);
  }
  for(let i=0;i<9;i++){
    const to=t=>stair.map(s=>pf.stairPoint(s,t));
    const [a,b]=to(i/9),[c,d]=to((i+1)/9),h1=a.h,h2=b.h;
    const v=(p,h)=>[p.x,h,p.z];
    face(decks,stone,[v(a,h1),v(c,h1),v(d,h2),v(b,h2)]);
    face(decks,steel,[v(c,h1),v(c,c.h),v(d,d.h),v(d,h2)]);
    bar(decks,brass,v(a,h1+.8),v(b,h2+.8),2.5,3);
  }
  function fence(a,b,n){
    function lerp(t,up){return [0,1,2].map(i=>a[i]+(b[i]-a[i])*t+(i===1?up:0));}
    for(let i=0;i<=n;i++)bar(decks,steel,lerp(i/n,0),lerp(i/n,68),5,6);
    bar(decks,brass,lerp(0,68),lerp(1,68),5,7);
    bar(decks,steel,lerp(0,29),lerp(1,29),3,4);
  }
  fence(xyz(s0,q0+12),xyz(s0,q1),2);fence(xyz(s1,q0+12),xyz(s1,q1),2);
  fence(xyz(s0,q1),xyz(stair[0],q1),4);fence(xyz(stair[1],q1),xyz(s1,q1),1);
  for(const s of stair){
    const f=pf.stairPoint(s,1);fence(xyz(s,q1),[f.x,f.h,f.z],3);
  }
  // The board stands at the west end, away from the ticket punch and the car door.
  const board=assembly('Bay 03 / departure indicator',root);
  const anchor=xyz(s0+42,q0+19,0);board.position.set(...anchor);
  board.rotation.y=-Math.atan2(station.tangent[1],station.tangent[0]);
  for(const x of [-52,52]){
    box(board,steel,x,66,0,9,132,11);box(board,brass,x,5,0,20,10,22);
  }
  box(board,skin,0,136,0,152,66,15);box(board,brass,0,170,0,156,4,17);
  box(board,charcoal,0,136,8,144,56,2);
  kit.finish();root.updateMatrixWorld(true);
  for(const f of frames)packArchive(T,f,new Set(),frames,own,lod);
  const attendant=stationmaster(T,terrain,pf,station);root.add(attendant.root);
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;
  const ctx=canvas.getContext('2d'),texture=own(new T.CanvasTexture(canvas));texture.colorSpace=T.SRGBColorSpace;
  const print=own(new T.MeshBasicMaterial({map:texture,toneMapped:false}));
  const plate=new T.Mesh(own(new T.PlaneGeometry(138,52)),print);plate.position.set(0,136,10.5);board.add(plate);
  let oldText='';
  function show(word){
    if(oldText===word)return;oldText=word;
    ctx.fillStyle='#182324';ctx.fillRect(0,0,512,192);ctx.fillStyle='#edc98b';
    ctx.textAlign='left';ctx.font='bold 43px "Malgun Gothic", sans-serif';ctx.fillText('시민 철도',22,53);
    ctx.font='bold 83px "Malgun Gothic", sans-serif';ctx.fillText(word,20,153);
    ctx.fillStyle='#c19b62';ctx.fillRect(19,69,474,3);texture.needsUpdate=true;
  }
  const v=new T.Vector3(),axis=new T.Vector3();
  let coarse=false;
  function update(dt=0,time,pixelsPerUnit){
    if(pixelsPerUnit>0){
      const next=4*pixelsPerUnit<(coarse?1:.79);
      if(next!==coarse){
        coarse=next;
        for(const r of lod.ranges)r.geometry.setDrawRange(0,coarse?r.coarse:r.full);
      }
    }
    const train=map.lastServiceTrain;
    for(const {car} of cars)car.visible=Boolean(train);
    if(!train){
      attendant.update(dt,null,null,null);sound.update(null,null,null);show('03 운휴');return;
    }
    for(let i=0;i<cars.length;i++){
      const {car,leaves}=cars[i],p=(train.position-i*.0528+1)%1;
      track.getPointAt(p,v);track.getTangentAt(p,axis);
      car.position.set(v.x,v.y+54,v.z);
      car.rotation.y=Math.atan2(-axis.z,axis.x);
      for(let j=0;j<2;j++)leaves[j].position.x=(j?1:-1)*(27.5+54*train.doors);
    }
    const service=globalThis.PF?.avonLastService?.forMap(map),stage=service?.stage||0;
    const hero=typeof pl==='undefined'?null:pl;
    attendant.update(dt,train,service,hero,cars[0].car);
    show(stage===3?'귀환 1명':train.atBay?'03 도착':stage===2?'03 접근':'03 운휴');
    sound.update(train,cars[0].car.position,hero);
  }
  update();
  return {root,update,dispose(){attendant.dispose();sound.dispose();kit.dispose();}};
}
