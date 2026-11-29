import {mineGuideArt} from './mine-guide-art.mjs';
// Survey railway, painted equipment and cut-and-cover archive. Coordinates are in field units.
export function createTransportArt(T,map,terrain){
  const root=new T.Group();
  root.name='Pilbara west survey line';
  const exploration=window.PF.exploration;
  const route=window.PF.explorationRoutes?.find(r=>r.sector===map.regional?.no);
  if(!route||!exploration) return {root,update(){},dispose(){}};
  const origin=map.regional.sites.O,fsy=RPG.sv.FSY;
  root.position.set(origin.x,0,origin.y/fsy);
  const height=(x,gy)=>terrain.height(x,gy);
  const layout=exploration.create(route,origin);
  const ground=id=>{
    const site=layout.sites[id];
    return new T.Vector3(site.x-origin.x,height(site.x,site.y),(site.y-origin.y)/fsy);
  };
  const low=ground('lower'),high=ground('upper'),power=ground('power'),archive=ground('archive');
  // Each subassembly has one vertex-coloured draw, even the rivets and tread plates.
  const resources=[],own=x=>(resources.push(x),x);
  const metal=own(new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.38}));
  const stone=own(new T.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:.08}));
  // Periodic rolled-steel grain and small oxide pits, sampled in field units.
  const tile=64,relief=new Float32Array(tile*tile),normals=new Uint8Array(tile*tile*4),surface=new Uint8Array(tile*tile*4);
  let seed=0x2e9b81;
  function grain(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  for(let y=0;y<tile;y++)for(let x=0;x<tile;x++){
    const i=y*tile+x,noise=grain(),pit=noise>.968?1:0;
    relief[i]=(Math.sin((y*6+x)*Math.PI*2/tile)*.075+noise*.14-pit*.42);
    surface.set([255,160+Math.round(noise*60)+pit*22,185+Math.round(grain()*51)-pit*60,255],i*4);
  }
  for(let y=0;y<tile;y++)for(let x=0;x<tile;x++){
    const i=y*tile+x,nx=relief[y*tile+(x+63)%tile]-relief[y*tile+(x+1)%tile];
    const ny=relief[((y+63)%tile)*tile+x]-relief[((y+1)%tile)*tile+x],len=Math.hypot(nx,ny,1);
    normals.set([Math.round(127.5+127.5*nx/len),Math.round(127.5+127.5*ny/len),Math.round(127.5+127.5/len),255],i*4);
  }
  function texture(bytes){
    const t=own(new T.DataTexture(bytes,tile,tile));
    t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;
    return t;
  }
  metal.normalMap=texture(normals);metal.normalScale.set(.44,.44);
  metal.roughnessMap=metal.metalnessMap=texture(surface);
  stone.normalMap=metal.normalMap;stone.normalScale.set(.64,.64);
  const lamp=own(new T.MeshStandardMaterial({color:0xadc1bb,emissive:0xfcb44b,emissiveIntensity:.8,roughness:.35}));
  const vaultLamp=own(new T.MeshStandardMaterial({color:0xb5d3c0,emissive:0x81e0c0,emissiveIntensity:0,roughness:.38}));
  const colors={iron:0x45555a,edge:0x829292,rust:0x8f5944,shadow:0x293438,ivory:0xd4c6a9,
    yellow:0xe1a94a,red:0x9f503a,blue:0x657c83,bolts:0xa7b3ad,rock:0x93846a};
  const unitBox=new T.BoxGeometry(1,1,1).toNonIndexed();
  const unitCylinder=new T.CylinderGeometry(1,1,1,12).toNonIndexed();
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const up=v(0,1,0),p=new T.Vector3(),n=new T.Vector3(),c=new T.Color();
  const rotation=new T.Quaternion(),matrix=new T.Matrix4(),normal=new T.Matrix3();
  const quat=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
  const batch=()=>({positions:[],normals:[],colors:[],uvs:[]});
  function shape(b,geom,position,size,q,tint){
    matrix.compose(position,q,size);normal.getNormalMatrix(matrix);
    const ps=geom.attributes.position,ns=geom.attributes.normal;
    c.setHex(tint);
    for(let i=0;i<ps.count;i++){
      p.fromBufferAttribute(ps,i).applyMatrix4(matrix);
      n.fromBufferAttribute(ns,i).applyNormalMatrix(normal);
      b.positions.push(p.x,p.y,p.z);b.normals.push(n.x,n.y,n.z);b.colors.push(c.r,c.g,c.b);
      const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z);
      if(ay>ax&&ay>az)b.uvs.push(p.x/78,p.z/78);
      else if(ax>az)b.uvs.push(p.z/78,p.y/78);
      else b.uvs.push(p.x/78,p.y/78);
    }
  }
  function box(b,x,y,z,w,h,d,tint,rx=0,ry=0,rz=0){
    shape(b,unitBox,v(x,y,z),v(w,h,d),quat(rx,ry,rz),tint);
  }
  function strut(b,start,end,width,depth,tint,round=false){
    const dir=end.clone().sub(start),length=dir.length();
    if(!length) return;
    rotation.setFromUnitVectors(up,dir.divideScalar(length));
    shape(b,round?unitCylinder:unitBox,start.clone().lerp(end,.5),v(width,length,depth),rotation,tint);
  }
  function cylinder(b,x,y,z,r,h,tint,rx=0,rz=0){
    shape(b,unitCylinder,v(x,y,z),v(r,h,r),quat(rx,0,rz),tint);
  }
  function build(b,parent,material=metal){
    if(!b.positions.length) return;
    const geometry=own(new T.BufferGeometry());
    geometry.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));
    geometry.setAttribute('normal',new T.Float32BufferAttribute(b.normals,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(b.colors,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(b.uvs,2));
    geometry.computeBoundingSphere();
    const obj=new T.Mesh(geometry,material);obj.castShadow=true;obj.receiveShadow=true;parent.add(obj);
    return obj;
  }
  function attached(point,name,heading=0){
    const group=new T.Group();group.name=name;group.position.copy(point);group.rotation.y=heading;
    root.add(group);return group;
  }
  // The track frame pairs a pair of flanged rails with a narrow fishbelly truss.
  // There is no foot deck across the cutting. A rider stands on the travelling carriage.
  const heading=Math.atan2(high.x-low.x,high.z-low.z);
  const distance=Math.hypot(high.x-low.x,high.z-low.z);
  const track=attached(low,'West cutting rail',heading),fixed=batch();
  const at=(x,t,lift)=>v(x,(high.y-low.y)*t+route.deckLift+lift,distance*t);
  for(const side of [-1,1]){
    for(const [offset,w,h,tint] of [[-35,19,9,colors.edge],[-47,7,17,colors.iron],[-58,26,9,colors.rust]]){
      strut(fixed,at(side*61,0,offset),at(side*61,1,offset),w,h,tint);
    }
  }
  const bays=Math.ceil(distance/109);
  const under=(x,t)=>at(x,t,-72-72*Math.sin(t*Math.PI));
  for(let i=0;i<=bays;i++){
    const t=i/bays;
    strut(fixed,at(-89,t,-64),at(89,t,-64),18,16,colors.shadow);
    if(i===bays) break;
    const end=(i+1)/bays;
    for(const side of [-1,1]){
      strut(fixed,under(side*54,t),under(side*54,end),13,10,colors.iron);
      strut(fixed,at(side*54,t,-65),under(side*54,end),9,8,colors.rust);
      strut(fixed,under(side*54,t),at(side*54,end,-65),8,7,colors.iron);
    }
  }
  build(fixed,track);
  function dock(point,far){
    const group=attached(point,far?'Archive platform':'Haulage platform',heading+(far?Math.PI:0));
    const body=batch(),base=batch(),lens=batch();
    // A short stepped access apron meets the rail at floor level.
    box(base,0,-27,-66,260,70,266,colors.rock);
    box(base,0,6,-65,266,14,268,colors.blue);
    for(let j=0;j<3;j++) box(base,0,9-j*6,-196-j*20,202,8,25,colors.rock);
    for(let j=0;j<9;j++) box(body,-112+j*28,15,-167,16,4,24,colors.yellow,0,.39);
    for(const side of [-1,1]){
      for(const z of [-154,-72,8]){
        box(body,side*121,46,z,8,69,8,colors.edge);
        box(body,side*121,18,z,22,6,22,colors.shadow);
      }
      box(body,side*121,80,-73,8,8,171,colors.yellow);
      box(body,side*121,48,-73,5,6,170,colors.rust);
    }
    box(body,106,125,18,13,213,14,colors.iron);
    box(body,106,218,18,53,78,28,colors.shadow);
    box(body,106,257,13,65,7,45,colors.blue);
    for(const z of [1,35]) cylinder(lens,106,222,z,16,4,colors.ivory,Math.PI/2);
    build(body,group);build(base,group,stone);build(lens,group,lamp);
  }
  dock(low,false);dock(high,true);
  const cabinet=attached(power,'Traction power breaker',-.26),panel=batch(),foundation=batch();
  box(foundation,0,4,0,138,18,109,colors.rock);
  box(panel,0,91,0,98,163,75,colors.iron);
  box(panel,0,97,40,92,139,5,colors.ivory);
  box(panel,0,172,1,113,10,89,colors.blue);
  box(panel,-17,124,45,43,42,6,colors.shadow);
  for(let i=0;i<4;i++) box(panel,-33+i*10,120+i%2*5,50,5,13,4,colors.yellow);
  for(let i=0;i<5;i++) box(panel,-9,51+i*7,47,58,3,5,colors.shadow);
  for(const x of [-38,38]) for(const y of [34,157]) cylinder(panel,x,y,47,3,3,colors.bolts,Math.PI/2);
  const breaker=new T.Group();breaker.position.set(30,105,48);cabinet.add(breaker);
  const handle=batch();box(handle,0,14,9,8,30,8,colors.shadow);box(handle,0,31,9,24,11,10,colors.red);
  build(handle,breaker);build(panel,cabinet);build(foundation,cabinet,stone);
  // The power feeder follows the terrain instead of taking a chord through the slope.
  const cable=batch();
  for(let i=0;i<12;i++){
    const ends=[i,i+1].map(j=>{
      const f=j/12,x=power.x+(low.x-power.x)*f+Math.sin(f*Math.PI)*56;
      const z=power.z+(low.z-power.z)*f+Math.sin(f*Math.PI*2)*38;
      return v(x,height(x+origin.x,z*fsy+origin.y)+6,z);
    });
    strut(cable,ends[0],ends[1],5,5,colors.yellow,true);
  }
  build(cable,root);
  const cart=attached(low,'Survey trolley',heading),car=batch();
  // A steel chassis with riveted folded side plates and open footwell, visible rider.
  for(const side of [-1,1]){
    box(car,side*56,-19,0,15,23,160,colors.shadow);
    for(const z of [-52,52]){
      cylinder(car,side*61,-22,z,17,16,colors.edge,0,Math.PI/2);
      cylinder(car,side*52,-22,z,20,5,colors.shadow,0,Math.PI/2);
      cylinder(car,side*71,-22,z,7,4,colors.rust,0,Math.PI/2);
    }
    box(car,side*82,17,0,5,33,170,colors.ivory,0,0,-side*.11);
    box(car,side*85,38,-1,8,9,172,colors.yellow);
    for(let j=0;j<8;j++) cylinder(car,side*86,24,-74+j*21,2.4,3,colors.rust,0,Math.PI/2);
    for(const z of [-66,52]) strut(car,v(side*79,34,z),v(side*79,82,z-7),4,4,colors.edge,true);
    strut(car,v(side*79,82,-73),v(side*79,82,45),4,4,colors.yellow,true);
  }
  box(car,0,-4,0,165,9,176,colors.blue);
  for(let j=0;j<12;j++) box(car,0,1,-79+j*14,150,2,3,colors.edge);
  for(const z of [-84,84]){
    box(car,0,-14,z,160,22,13,colors.iron);
    for(const x of [-49,49]) cylinder(car,x,-19,z*1.13,9,16,colors.shadow,Math.PI/2);
    for(let i=0;i<6;i++) box(car,-65+i*26,-9,z*1.08,13,7,2,colors.yellow,0,0,.34);
  }
  box(car,-44,30,67,45,60,30,colors.red);box(car,-44,62,67,48,6,34,colors.edge);
  build(car,cart);
  // Portal cut into a shallow sloped retaining berm. The rolling shutter actually lifts.
  const vault=attached(archive,'Abandoned survey vault',-.16),masonry=batch(),trim=batch();
  for(const side of [-1,1]){
    box(masonry,side*110,56,-34,46,112,154,colors.rock);
    box(masonry,side*145,38,-56,40,76,140,colors.rock);
    box(masonry,side*172,18,-62,36,36,126,colors.rock);
    box(trim,side*86,60,45,13,121,17,colors.edge);
    for(let i=0;i<3;i++) box(trim,side*112,25+i*31,47,21,12,6,colors.yellow,0,0,side*.45);
  }
  box(masonry,0,133,-36,266,46,163,colors.rock);
  box(trim,0,116,50,195,15,20,colors.iron);
  box(trim,0,49,-80,166,94,19,colors.shadow);
  box(trim,0,8,1,172,12,119,colors.rust);
  box(trim,-23,31,-26,66,44,38,colors.yellow);
  for(const x of [-45,-2]) box(trim,x,31,-26,7,47,42,colors.shadow);
  build(masonry,vault,stone);build(trim,vault);
  const door=new T.Group();vault.add(door);
  const slats=batch();for(let i=0;i<8;i++){
    box(slats,0,13+i*13,50,158,14,10,i%2?colors.iron:colors.blue);
    box(slats,0,10+i*13,57,154,3,4,colors.edge);
  }
  build(slats,door);
  const lampGeometry=batch();box(lampGeometry,0,123,62,59,8,8,colors.ivory);build(lampGeometry,vault,vaultLamp);
  // An autonomous mapping drone flies out ahead of boot traffic and waits by working machinery.
  const drone=new T.Group();drone.name='Surveyor twin-duct mapper';root.add(drone);
  const hull=batch(),rotors=[],rings=new T.TorusGeometry(1,.18,5,18).toNonIndexed();
  const approach=v(route.guide.approach[0],0,route.guide.approach[1]/fsy);
  approach.y=height(approach.x+origin.x,approach.z*fsy+origin.y)+route.guide.altitude;
  drone.position.copy(approach);
  box(hull,0,0,-2,48,23,52,colors.blue);
  box(hull,0,13,-6,42,7,40,colors.ivory);
  for(const side of [-1,1]){
    box(hull,side*23,4,3,11,19,43,colors.yellow,0,0,side*.18);
    box(hull,side*58,4,-3,50,6,9,colors.iron);
    shape(hull,rings,v(side*53,9,-2),v(24,24,18),quat(Math.PI/2,0,0),colors.ivory);
    cylinder(hull,side*53,9,-2,5,11,colors.iron);
    for(const z of [-16,16]) strut(hull,v(side*14,-10,z),v(side*23,-24,z),2.5,2.5,colors.iron,true);
    strut(hull,v(side*23,-24,-23),v(side*23,-24,23),3,3,colors.edge,true);
    const rotor=new T.Group();rotor.position.set(side*53,10,-2);drone.add(rotor);
    const blades=batch();
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3;
      box(blades,Math.sin(a)*10,0,Math.cos(a)*10,4,2,18,colors.shadow,0,a);
    }
    build(blades,rotor);rotors.push(rotor);
  }
  strut(hull,v(-14,14,-13),v(-20,38,-18),1.4,1.4,colors.iron,true);
  box(hull,0,-11,24,23,19,14,colors.shadow);
  const optic=own(new T.MeshStandardMaterial({color:0x99fff1,emissive:0x46dec6,emissiveIntensity:1.2,roughness:.22}));
  const glass=batch();cylinder(glass,0,-11,33,7,5,colors.ivory,Math.PI/2);build(glass,drone,optic);
  build(hull,drone);rings.dispose();
  const traceArt=route.guide.trace&&mineGuideArt(T,route.guide.trace,drone,{root,batch,build,box,strut,cylinder,v,colors,own,
    site:([x,y])=>v(x,height(x+origin.x,y+origin.y),y/fsy)});
  unitBox.dispose();unitCylinder.dispose();
  let doorAmount=0,guideProgress=.02,lastLeg=-1;
  const guideTarget=new T.Vector3();
  function updateGuide(s,dt,time){
    const spec=route.guide;
    const trace=s.guideTrace;traceArt?.update(trace);
    if(trace?.enabled){
      const floor=height(trace.x,trace.y),dip=trace.stage===1&&trace.scan>=0?28:trace.stage===3&&trace.arrived?19:0;
      drone.position.set(trace.x-origin.x,floor+spec.altitude-dip+Math.sin(time*2.5)*5,(trace.y-origin.y)/fsy);
      const turn=trace.yaw-drone.rotation.y;drone.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*5);
      drone.rotation.z=.025*Math.sin(time*2.2);rotors[0].rotation.y=time*19;rotors[1].rotation.y=-time*19;
      optic.emissiveIntensity=1.2+.5*Math.sin(time*4);return;
    }
    const leg=s.motion?.rider?2:s.stage>=3?4:s.stage>=2?3:s.stage;
    if(leg!==lastLeg){
      guideProgress=leg===0?.02:0;lastLeg=leg;
    }
    const from=leg===0?approach:leg===1?power:leg===2?low:high;
    const to=leg===0?power:leg===1?low:leg===2?high:archive;
    const dx=to.x-from.x,dz=to.z-from.z,span=Math.hypot(dx,dz)||1;
    if(leg===2){
      guideProgress=s.position;
    }else if(leg===4){
      guideProgress=.45+.45*Math.sin(time*.20);
    }else{
      const playerX=pl.x-origin.x,playerZ=(pl.gy-origin.y)/fsy;
      if(Math.hypot(playerX-drone.position.x,playerZ-drone.position.z)<spec.waitRadius){
        guideProgress=Math.min(1,guideProgress+spec.speed*dt/span);
      }
    }
    guideTarget.copy(from).lerp(to,guideProgress);
    // Offset the hover lane from the passenger and from the contextual buttons.
    guideTarget.x+=dz/span*78;guideTarget.z-=dx/span*78;
    const groundY=height(guideTarget.x+origin.x,guideTarget.z*fsy+origin.y);
    const railY=low.y+(high.y-low.y)*guideProgress;
    guideTarget.y=(leg===2?Math.max(groundY,railY):groundY)+spec.altitude+7*Math.sin(time*2.5);
    const delta=guideTarget.distanceTo(drone.position);
    drone.position.lerp(guideTarget,Math.min(1,dt*(leg===2?spec.speed*2:spec.speed*1.4)/Math.max(delta,1)));
    const facing=Math.atan2(dx,dz)+Math.sin(time*.9)*.12;
    const turn=Math.atan2(Math.sin(facing-drone.rotation.y),Math.cos(facing-drone.rotation.y));
    drone.rotation.y+=turn*Math.min(1,dt*4);
    drone.rotation.z=Math.sin(time*2.2)*.035;
    rotors[0].rotation.y=time*19;rotors[1].rotation.y=-time*19;
    optic.emissiveIntensity=1.15+.35*Math.sin(time*3.5);
  }
  function update(dt,time){
    const s=exploration.stateFor(map)||layout,t=s.position;
    const pose=exploration.sample(s,t,height);
    cart.position.set(pose.x-origin.x,pose.height,(pose.gy-origin.y)/fsy);
    breaker.rotation.x=s.stage>0?.68:-.68;
    const go=exploration.green(s)&&!s.motion;
    lamp.emissive.setHex(s.stage===0?0x50261e:go?0x6ffee4:0xffae33);
    lamp.emissiveIntensity=s.stage===0?.16:go?1.4:.65+.3*Math.sin(time*6);
    const goal=s.stage>=2?1:0;
    doorAmount+=Math.min(1,Math.max(0,dt)*2.4)*(goal-doorAmount);
    door.scale.y=1-doorAmount*.93;door.position.y=doorAmount*102;
    vaultLamp.emissiveIntensity=doorAmount*1.25;
    updateGuide(s,dt,time);
  }
  update(0,0);
  return {root,update,dispose(){for(const asset of resources) asset.dispose();root.clear();}};
}
