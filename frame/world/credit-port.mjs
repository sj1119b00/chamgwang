import {workshop} from './workshop-kit.mjs';
import {harborWater} from './harbor-water.mjs?v=2';
import {rigCreditLighter} from './credit-lighter.mjs';
import {courtTree} from './court-tree.mjs';
const D=.58,TAU=Math.PI*2;
export function createCreditPort(T,map,terrain,Loader){
  const k=workshop(T,{palette:true}),{root,mat,group,instance,box,bar,drum,hoop}=k;
  root.name='Brisbane exchange and cargo quays';
  const d=map.regional.design,port=d.port,o=terrain.origin,service=d.service;
  const world=(x,y)=>[o.x+x,terrain.height(o.x+x,o.y+y),(o.y+y)/D];
  const local=(x,y)=>group(root,...world(x,y));
  const cream=mat(0xd6c5a3,.13,.86),ivory=mat(0xe8d9b8,.16,.69),dark=mat(0x384851,.65,.52),shade=mat(0x56656a,.50,.65);
  const trim=mat(0xc2954d,.76,.38),bright=mat(0xeac875,.71,.31),oxide=mat(0x95704d,.72,.5),roof=mat(0x4d696b,.58,.53);
  const cloth=mat(0xac543a,.03,.85,{side:T.DoubleSide});
  const light=mat(0x72cada,.18,.35,{emissive:0x4ac9d8,emissiveIntensity:.86});
  const cargo=[mat(0xb57c3d,.58,.56),mat(0x458593,.51,.51),mat(0x935c4d,.60,.60)];
  const dome=k.own(new T.SphereGeometry(1,24,10,0,TAU,0,Math.PI/2));
  const boulder=k.own(new T.IcosahedronGeometry(1,1));
  function archBand(outer,inner,depth){
    const path=new T.Shape();path.moveTo(-outer,0);path.absarc(0,0,outer,Math.PI,0,true);
    path.lineTo(inner,0);path.absarc(0,0,inner,0,Math.PI,false);path.closePath();
    return k.own(new T.ExtrudeGeometry(path,{depth,bevelEnabled:true,bevelSize:3,bevelThickness:3,bevelSegments:2,curveSegments:17}));
  }
  const arch=archBand(106,82,44),rim=archBand(100,94,7);
  const place=(g,geo,m,x,y,z,s=1)=>instance(g,geo,m,x,y,z,s,s,s);
  function column(g,x,z,h=282){
    box(g,cream,x,10,z,83,20,81);box(g,ivory,x,27,z,68,15,67);
    drum(g,trim,x,45,z,32,12);drum(g,ivory,x,h*.49,z,25,h-80);
    for(let i=0;i<8;i++){
      const a=i*TAU/8;drum(g,cream,x+Math.cos(a)*23,h*.48,z+Math.sin(a)*23,3.6,h-105);
    }
    drum(g,trim,x,h-28,z,32,9);box(g,ivory,x,h-13,z,70,19,69);box(g,trim,x,h-1,z,78,7,74);
  }
  function domeRoof(g,x,y,z,r){
    instance(g,dome,roof,x,y,z,r,r*.66,r);
    drum(g,trim,x,y+2,z,r+4,9);
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      for(let j=0;j<5;j++){
        const span=t=>[x+r*Math.cos(t)*Math.cos(a),y+r*.66*Math.sin(t),z+r*Math.cos(t)*Math.sin(a)];
        bar(g,trim,span(j*Math.PI/10),span((j+1)*Math.PI/10),4,4,true);
      }
    }
    drum(g,bright,x,y+r*.71,z,4,r*.29);
  }
  for(const [cx,cy,n,yaw] of port.arcades){
    const g=local(cx,cy);g.rotation.y=yaw;
    const w=n*213;
    box(g,dark,0,141,-131,w+59,282,122);
    box(g,cream,0,16,-40,w+135,32,242);box(g,ivory,0,40,-39,w+110,17,198);
    for(let i=0;i<=n;i++)column(g,i*213-w/2,30,293);
    for(let i=0;i<n;i++){
      const x=(i+.5)*213-w/2;place(g,arch,cream,x,211,9);place(g,rim,trim,x,214,58);
      box(g,trim,x,136,-68,98,5,6);box(g,trim,x,162,-67,6,146,6);
      box(g,oxide,x,138,-64,75,54,5);box(g,cloth,x-86,226,66,22,95,3);
    }
    for(const [y,z,h,depth,m] of [[313,-30,22,237,cream],[331,-30,13,258,trim],[345,-30,17,243,ivory],[359,-34,11,255,trim]])
      box(g,m,0,y,z,w+111,h,depth);
    const x=-w*.25;drum(g,ivory,x,400,-81,111,87);domeRoof(g,x,446,-81,119);
    for(const side of [-1,1]){
      box(g,ivory,side*(w*.5+15),408,-79,55,92,60);
      drum(g,trim,side*(w*.5+15),465,-79,19,24);drum(g,trim,side*(w*.5+15),500,-79,6,63);
    }
  }
  const globes=[];
  for(const [cx,cy,scale] of port.orbits){
    const g=local(cx,cy);g.scale.setScalar(scale);
    for(const [r,y,h,m] of [[145,5,10,cream],[129,15,12,ivory],[117,27,10,trim],[98,40,15,ivory],[83,54,9,trim],[63,67,17,dark],[38,117,93,ivory],[25,163,16,trim]])drum(g,m,0,y,0,r,h);
    for(let i=0;i<12;i++){const a=i*TAU/12;drum(g,trim,Math.cos(a)*74,90,Math.sin(a)*74,5,56);}
    const orbit=group(g,0,216,0);globes.push(orbit);
    hoop(orbit,bright,0,0,0,93,.52,.32);hoop(orbit,trim,0,0,0,84,-.62,1.13);
    hoop(orbit,bright,0,0,0,68,1.25,.1);instance(orbit,boulder,light,0,0,0,25,25,25);
    for(const side of [-1,1])bar(g,trim,[side*62,83,0],[side*76,195,0],7);
  }
  const water=k.own(harborWater(T));
  for(const [cx,cy,rx,ry,bed] of d.relief.basins){
    const w=k.own(new T.PlaneGeometry(2*rx,2*ry/D));w.rotateX(-Math.PI/2);
    const surface=new T.Mesh(w,water);surface.position.set(o.x+cx,bed+82,(o.y+cy)/D);root.add(surface);
    const g=group(root,o.x+cx,0,(o.y+cy)/D);
    const quayY=d.relief.foundation.level+cy*d.relief.foundation.grade;
    for(const side of [-1,1]){
      box(g,shade,side*rx,(quayY+bed)/2,0,32,quayY-bed,2*ry/D);
      box(g,cream,side*rx,quayY+4,0,54,11,2*ry/D);box(g,trim,side*(rx-21),quayY-14,0,8,11,2*ry/D);
      for(let z=-ry/D+55;z<ry/D;z+=152){
        box(g,dark,side*(rx-13),quayY-57,z,32,140,29);
        drum(g,trim,side*(rx+17),quayY+24,z,11,30);
      }
      box(g,shade,0,(quayY+bed)/2,side*ry/D,2*rx,quayY-bed,28);
      box(g,cream,0,quayY+4,side*ry/D,2*rx,12,44);
    }
  }
  for(const [cx,cy,rx,ry,level] of d.relief.spans){
    const g=group(root,o.x+cx,level,(o.y+cy)/D),w=ry/D;
    box(g,ivory,0,-11,0,2*rx,22,2*w);
    box(g,dark,0,-129,0,2*rx-90,18,w*1.28);
    for(const side of [-1,1]){
      box(g,trim,0,-15,side*w,2*rx+12,15,12);box(g,trim,0,-129,side*w*.65,2*rx-80,9,10);
      box(g,trim,0,40,side*(w-7),2*rx,5,5);
      for(let x=-rx+17;x<rx;x+=74){
        box(g,trim,x,21,side*(w-7),6,41,6);
        if((Math.round((x+rx-17)/74)%3)===0){
          box(g,ivory,x,-125,side*(w-5),46,222,56);box(g,trim,x,-72,side*w,51,13,62);
          bar(g,shade,[x,-118,side*w*.64],[x+63,-19,side*w],12);
          box(g,trim,x,59,side*w,9,83,9);box(g,light,x,111,side*w,21,15,21);
        }
      }
    }
    // Glazed navigation beacons descend through both decks to the lower landing.
    for(const side of [-1,1])for(const bank of [-1,1]){
      const px=bank*(rx-128),pz=side*(w+12);
      drum(g,dark,px,-83,pz,36,239);drum(g,trim,px,-170,pz,48,14);
      for(const dy of [-147,-61,18,93])drum(g,bright,px,dy,pz,42,9);
      drum(g,light,px,-25,pz,27,213);
      for(let i=0;i<6;i++){
        const a=i*TAU/6;drum(g,trim,px+Math.cos(a)*30,-24,pz+Math.sin(a)*30,4,221);
      }
      drum(g,ivory,px,103,pz,32,16);drum(g,trim,px,118,pz,13,13);
    }
  }
  function crate(parent,x,y,z,w,m){
    const h=w*.70,depth=w*.83;
    box(parent,m,x,y+h/2,z,w,h,depth);
    for(const sx of [-1,1]){
      box(parent,dark,x+sx*(w*.5-3),y+h*.5,z,7,h+4,depth+5);
      box(parent,bright,x+sx*w*.28,y+h+1,z,6,4,depth+3);
    }
    for(let j=0;j<5;j++)box(parent,shade,x-w*.36+j*w*.18,y+h*.47,z+depth*.5,3,h*.7,2);
  }
  for(const [cx,cy,rows] of port.warehouses){
    const g=local(cx,cy);for(let i=0;i<rows;i++)for(let j=0;j<2;j++){
      crate(g,(i-rows*.5)*118,0,j*95,110,cargo[(j+i)%3]);
      if((i+j)%2===0)crate(g,(i-rows*.5)*118,78,j*95,108,cargo[2]);
    }
  }
  const jibs=[];
  for(const [x,y,yaw] of port.jibs){
    const g=local(x,y);g.rotation.y=yaw;
    drum(g,cream,0,14,0,85,28);drum(g,trim,0,37,0,76,17);
    for(const side of [-1,1]){
      bar(g,shade,[side*49,39,-33],[side*41,344,-20],17);
      bar(g,dark,[side*49,39,35],[side*41,344,19],17);
      for(let j=0;j<5;j++)bar(g,trim,[side*45,55+j*56,-29],[side*43,106+j*56,24],6);
      for(let j=0;j<5;j++)bar(g,shade,[-45,50+j*56,side*26],[45,106+j*56,side*26],7);
    }
    drum(g,trim,0,352,0,61,22);
    const main=jibs.length===0,end=main?850:407,truss=end+110;
    const boom=group(g,0,364,0);box(boom,shade,(end-110)/2,17,0,truss,19,39);box(boom,trim,(end-110)/2,65,0,truss+2,11,32);
    for(let j=-110;j<end-40;j+=47)bar(boom,dark,[j,19,0],[j+38,62,0],10);
    box(boom,oxide,-116,35,0,82,68,73);box(boom,dark,37,83,0,70,65,74);
    box(boom,light,47,87,38,47,24,4);
    const carriage=group(boom,325,10,0),ropes=group(carriage),load=group(carriage);
    for(const z of [-15,15])bar(ropes,dark,[0,0,z],[0,-1,z],4);
    crate(load,0,-34,0,main?64:63,cargo[1]);jibs.push({boom,carriage,ropes,load,yaw,g});
  }
  const [[bx,by],[ex,ey]]=port.belt,conveyor=local(bx,by),length=Math.hypot(ex-bx,(ey-by)/D);
  conveyor.rotation.y=-Math.atan2((ey-by)/D,ex-bx);
  box(conveyor,dark,length/2,48,0,length,27,102);
  for(const side of [-1,1])box(conveyor,trim,length/2,64,side*55,length,13,8);
  for(let pos=5;pos<length;pos+=29)drum(conveyor,shade,pos,64,0,8,96,Math.PI/2);
  for(let pos=18;pos<length;pos+=147)for(const side of [-1,1])bar(conveyor,dark,[pos,2,side*58],[pos+16,43,side*42],11);
  const loads=[];for(let i=0;i<3;i++){const piece=group(conveyor);crate(piece,0,0,0,64,cargo[i]);loads.push(piece);}
  for(const [key,p] of Object.entries(service.sites)){
    if(key==='east'||key==='west')continue;
    const g=local(...p);box(g,cream,0,10,0,106,20,74);box(g,dark,0,61,0,74,86,49);box(g,trim,0,107,0,86,10,60);
    box(g,light,0,81,26,45,25,4);if(key==='manifest')hoop(g,trim,0,143,0,26);
  }
  const [sx,sy]=port.ship,ship=group(root,o.x+sx,service.ferry.deck-44,(o.y+sy)/D);
  ship.name='Contracted cross-harbor ferry';
  const lighter=rigCreditLighter(T,map,terrain,Loader,root,ship,water);
  const delivered=group(ship,39,44,-32);crate(delivered,0,0,0,64,cargo[1]);
  for(const shore of ['east','west']){
    const [x,y]=service.sites[shore],from=local(x,y),target=service.ferry[shore],dx=target[0]-x,deck=service.ferry.deck-from.position.y;
    const apron=dx*.66;
    for(let i=0;i<=9;i++)box(from,i%3?cream:ivory,apron*i/9,deck*i/9,0,Math.abs(apron)/9+2,10,73);
    for(const z of [-39,39]){
      bar(from,trim,[0,53,z],[apron,deck+53,z],5,5,true);
      for(let i=0;i<=3;i++)bar(from,dark,[apron*i/3,deck*i/3,z],[apron*i/3,deck*i/3+52,z],5);
    }
  }
  const tree=k.own(courtTree(T,[0x8e7337,0xb4964e,0xbda75b,0xa38245,0xc8a665,0x92773c]));
  const foliage=mat(0xffffff,.025,.83,{vertexColors:true,side:T.DoubleSide});
  for(const [x,y] of port.trees){
    const g=local(x,y);drum(g,ivory,0,13,0,57,26);drum(g,trim,0,27,0,60,8);drum(g,oxide,0,81,0,8,101);
    instance(g,tree,foliage,0,33,0,.71,.82,.71,0,x*.006);
  }
  // Sagged canvas with a sewn scalloped hem belongs to the stall, not the ground plane.
  const canopy=k.own(new T.PlaneGeometry(220,155,22,14));canopy.rotateX(-Math.PI/2);
  const verts=canopy.attributes.position;
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i)/110,z=verts.getZ(i)/77.5;
    verts.setY(i,42*(1-Math.abs(x))+(Math.sin(Math.PI*z*.5)-z)*7-11*(1-x*x)*(1-z*z)+Math.cos(x*12)*2);
  }
  canopy.computeVertexNormals();
  function stall(x,y,turn){
    const g=local(x,y);g.rotation.y=turn;
    for(const sx of [-1,1])for(const sz of [-1,1]){drum(g,trim,sx*99,76,sz*66,4,152);drum(g,bright,sx*99,157,sz*66,5,12);}
    instance(g,canopy,cloth,0,147,0,1,1,1);
    for(let j=0;j<11;j++)box(g,j%2?cloth:oxide,-100+j*20,141,77,21,13+(j%2)*5,3);
    box(g,oxide,0,52,10,192,12,70);box(g,cream,0,28,10,165,44,48);
    for(let i=0;i<6;i++){drum(g,bright,-70+i*26,65,26,8+i%3*3,10);drum(g,trim,-70+i*26,70,26,7+i%3*3,4);}
  }
  for(const [x,y,a] of port.stalls)stall(x,y,a);
  // A second gantry runs perpendicular to the working boom. Its hoist traverses above
  // the bonded sheds, giving the port its overhead skyline without closing the street.
  const maintenance=[];
  for(const [cx,cy] of [[1770,-1140],[-2520,-4520]]){
    const g=local(cx,cy);g.rotation.y=.48;
    for(const x of [-265,265]){
      for(const z of [-49,49]){
        box(g,cream,x,14,z,76,28,69);
        bar(g,shade,[x,20,z],[x*.94,437,z*.72],18);
      }
      for(let j=0;j<5;j++){
        bar(g,trim,[x,39+j*73,-42],[x*.95,108+j*73,37],8);
        bar(g,dark,[x,39+j*73,42],[x*.95,108+j*73,-37],8);
      }
    }
    for(const y of [431,492])for(const z of [-42,42])box(g,trim,0,y,z,575,12,12);
    for(let j=0;j<9;j++)for(const z of [-40,40])bar(g,shade,[-261+j*62,435,z],[-206+j*62,488,z],9);
    const motor=group(g,0,430,0);box(motor,shade,0,0,0,86,36,74);
    for(const z of [-20,20])bar(motor,dark,[0,-12,z],[0,-222,z],3,3,true);
    crate(motor,0,-247,0,62,cargo[2]);maintenance.push(motor);
  }
  function berthGate(x,y,size){
    const g=local(x,y);g.scale.setScalar(size);
    for(const [r,h,m] of [[121,6,cream],[104,13,ivory],[92,19,trim]])drum(g,m,0,h,0,r,11);
    for(const side of [-1,1]){
      column(g,side*94,-19,178);drum(g,trim,side*94,191,-19,14,19);
      const strut=group(g,side*83,105,0);strut.rotation.z=side*-.21;box(strut,trim,0,18,0,11,135,18);
    }
    place(g,arch,ivory,0,149,-35,1.08);place(g,rim,trim,0,151,15,1.08);
    hoop(g,trim,0,113,5,77,.13);hoop(g,light,0,112,6,67,.13);
  }
  const portal=PF.spots.list.find(s=>s.id==='portal_town');
  if(portal)berthGate(portal.x-o.x,portal.y-o.y,1.48);
  for(const shelter of map.regional.shelters){stall(shelter.x-o.x-154,shelter.y-o.y-123,.22);berthGate(shelter.x-o.x+173,shelter.y-o.y-93,.78);}
  const mouth=PF.road.mouths().find(p=>p.exit==='out');
  if(mouth)berthGate(mouth.x-o.x,mouth.y-o.y,1.18);
  const arena=map.arena;
  const court=local(arena.x-o.x,arena.y-o.y);
  for(let i=0;i<24;i++){if(i===5||i===6||i===7)continue;
    const a=i*TAU/24,r=PF.regionMaps.radius(arena,a);
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    drum(court,ivory,x,20,z,45,37);drum(court,trim,x,61,z,26,56);drum(court,light,x,92,z,15,10);
  }
  const balance=group(court,0,0,-arena.r*.73);drum(balance,cream,0,37,0,112,72);drum(balance,trim,0,170,0,19,201);
  box(balance,trim,0,260,0,389,15,18);for(const side of [-1,1]){
    for(const u of [-1,1])bar(balance,trim,[side*150,250,0],[side*150+u*47,156,0],4);
    drum(balance,bright,side*150,151,0,53,6);
  }
  k.finish();let released=false;
  const ready=new Loader().loadAsync(new URL('../../assets/campaign/world/elite/architecture.glb',import.meta.url).href).then(({scene})=>{
    const materials=new Set(),geometries=new Set();scene.traverse(obj=>{if(!obj.isMesh)return;geometries.add(obj.geometry);for(const m of [].concat(obj.material))materials.add(m);});
    if(released){for(const a of [...materials,...geometries])a.dispose();return;}
    for(const a of [...materials,...geometries])k.own(a);
    for(const [label,x,y,scale,ry] of port.landmarks){
      const model=scene.getObjectByName(label).clone();model.position.set(...world(x,y));model.rotation.y=ry;model.scale.setScalar(scale);
      model.traverse(n=>{if(n.isMesh)n.castShadow=n.receiveShadow=true;});root.add(model);
    }
  });
  const artReady=Promise.all([ready,lighter.ready]).then(()=>{if(!released)map.environmentArtReady=true;});
  return {root,ready:artReady,dispose(){released=true;map.environmentArtReady=false;lighter.dispose();k.dispose();},update(dt,time){
    const s=window.PF.serviceMachines?.stateFor(map),clock=s?.clock??time;
    const bt=s?.boatT??1,ferry=service.ferry;
    ship.position.x=o.x+ferry.west[0]+bt*(ferry.east[0]-ferry.west[0]);
    ship.position.z=(o.y+ferry.west[1]+bt*(ferry.east[1]-ferry.west[1]))/D;
    lighter.update();
    water.uniforms.clock.value=time;
    globes.forEach((g,i)=>{g.rotation.y=time*(.14+i*.014);g.rotation.z=.18*Math.sin(time*.22+i);});
    maintenance.forEach((g,i)=>{g.position.x=Math.sin(time*.17+i*2.1)*185;});
    loads.forEach((m,i)=>{const phase=(clock-i*2+6)%6,t=phase<2?1:(phase-2)/4;m.position.set(20+t*(length-40),74,0);m.visible=!(i===service.priority&&s?.stage>=2);});
    jibs.forEach(({boom,carriage,ropes,load,g},i)=>{
      const u=(time*.063+i*.27)%1;
      let drop=156+76*Math.sin(u*TAU+.2);
      if(i){
        boom.rotation.y=-.28+.57*Math.sin(u*TAU);carriage.position.x=164+162*(.5-.5*Math.cos(u*TAU));
      }else{
        const progress=s?.stage>=2?1-(s.transfer||0)/service.transferTime:0;
        const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
        const turn=smooth((progress-.22)/.53),raise=smooth(progress/.22),lower=smooth((progress-.75)/.25);
        const x0=o.x+ex-20-g.position.x,z0=(o.y+ey)/D-g.position.z,x1=ship.position.x+delivered.position.x-g.position.x,z1=ship.position.z+delivered.position.z-g.position.z;
        const angleA=Math.atan2(-z0,x0),angleB=Math.atan2(-z1,x1);
        const arc=Math.atan2(Math.sin(angleB-angleA),Math.cos(angleB-angleA));
        boom.rotation.y=angleA+arc*turn;carriage.position.x=Math.hypot(x0,z0)*(1-turn)+Math.hypot(x1,z1)*turn;
        const pickup=conveyor.position.y+108,top=g.position.y+277,target=ship.position.y+delivered.position.y+34;
        drop=g.position.y+374-(pickup+(top-pickup)*raise+(target-top)*lower);
        load.visible=!!s&&s.stage===2&&s.transfer>0;
      }
      ropes.scale.y=drop;load.position.y=-drop;
    });
    delivered.visible=(s?.stage??0)>=2&&!s?.transfer;
  }};
}
