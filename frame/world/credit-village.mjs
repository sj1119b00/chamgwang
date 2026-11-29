import {workshop} from './workshop-kit.mjs';
import {courtTree} from './court-tree.mjs';
import {harborWater} from './harbor-water.mjs';
const D=.58,TAU=Math.PI*2;

export function createCreditVillage(T,map,terrain,Loader){
  const {room}=map,design=room.worldScene,sites=room.sites,k=workshop(T);
  const {root,mat,group,instance,box,drum,bar,hoop}=k;
  root.name='Customs arcade and weigh market';
  const at=(x,y)=>group(root,x,terrain.height(x,y),y/D);
  const ivory=mat(0xdcc8aa,.14,.79),edge=mat(0xf0dfba,.16,.64),brass=mat(0xb68a49,.7,.39);
  const gilt=mat(0xe6bc68,.74,.32),steel=mat(0x465559,.6,.54),dark=mat(0x313939,.45,.7),roof=mat(0x547275,.65,.44);
  const lamp=mat(0x8bd8da,.23,.25,{emissive:0x49c6d2,emissiveIntensity:.72}),wood=mat(0x85543b,.04,.85);
  const drape=mat(0xa4503d,.03,.86,{side:T.DoubleSide}),greens=mat(0xffffff,.03,.86,{vertexColors:true,side:T.DoubleSide});
  const crown=k.own(courtTree(T,[0xc4a554,0x99a05b,0x8c8039,0xc6ad6c,0xb19b61,0x938747]));
  const dome=k.own(new T.SphereGeometry(1,22,10,0,TAU,0,Math.PI/2));
  const jewel=k.own(new T.OctahedronGeometry(1));
  function vault(outer,inner,depth){
    const p=new T.Shape();p.moveTo(-outer,0);p.absarc(0,0,outer,Math.PI,0,true);
    p.lineTo(inner,0);p.absarc(0,0,inner,0,Math.PI,false);p.closePath();
    return k.own(new T.ExtrudeGeometry(p,{depth,bevelEnabled:true,bevelThickness:1.9,bevelSize:1.9,bevelSegments:2,curveSegments:20}));
  }
  const arch=vault(54,42,14),inlay=vault(52,49,3);
  const motions=[];
  function column(g,x,z,h){
    box(g,edge,x,5,z,37,10,36);drum(g,brass,x,15,z,15,9);drum(g,ivory,x,h*.5,z,11.8,h-26);
    for(let i=0;i<6;i++){const a=i*TAU/6;drum(g,edge,x+Math.cos(a)*11,h*.50,z+Math.sin(a)*11,1.8,h-41);}
    drum(g,brass,x,h-9,z,15,8);box(g,edge,x,h-2,z,32,8,31);
  }
  function hemRoof(g,color,width,length,height){
    const shell=k.own(new T.PlaneGeometry(width,length,12,8));shell.rotateX(-Math.PI/2);
    const pos=shell.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=Math.abs(pos.getX(i)/(width*.5)),z=Math.abs(pos.getZ(i)/(length*.5));
      pos.setY(i,height+(.34*(1-x)+.055*(z*z-1))*width);
    }
    shell.computeVertexNormals();instance(g,shell,color,0,0,0,1,1,1);
    for(const side of [-1,1])bar(g,brass,[side*width*.48,12,-length*.46],[side*width*.48,height,length*.46],3);
    for(let i=0;i<9;i++)box(g,i%2?drape:wood,-width*.45+i*width*.112,height*(1.26-Math.abs(i-4)*.068)-4,length*.5,width*.115,11+i%2*3,3);
  }
  function pavilion(g,variant){
    box(g,ivory,0,7,0,249,14,137);box(g,edge,0,17,0,233,8,126);
    box(g,steel,0,88,-36,213,134,42);
    for(const side of [-1,1])box(g,brass,side*103,93,-15,9,139,8);
    for(let i=0;i<3;i++)column(g,(i-1)*105,42,144);
    for(const x of [-51,51]){
      instance(g,arch,ivory,x,106,36,1,1,1);instance(g,inlay,gilt,x,108,52,1,1,1);
      box(g,roof,x,75,-11,63,93,7);
      for(const yy of [40,64,88,111])box(g,brass,x,yy,-5,65,3,3);
      for(const xx of [-25,-8,8,25])box(g,brass,x+xx,78,-4,2,80,2);
    }
    for(const [y,w,h,depth,m] of [[166,235,12,122,ivory],[174,247,6,127,brass],[182,238,10,121,edge]])box(g,m,0,y,0,w,h,depth);
    drum(g,ivory,-28,206,-9,53,40);drum(g,brass,-28,230,-9,57,8);
    instance(g,dome,roof,-28,233,-9,54,39,54);
    for(let rib=0;rib<10;rib++){
      const a=rib*TAU/10;
      const pt=t=>[-28+54*Math.cos(t)*Math.cos(a),233+39*Math.sin(t),-9+54*Math.cos(t)*Math.sin(a)];
      for(let j=0;j<5;j++)bar(g,brass,pt(j*Math.PI/10),pt((j+1)*Math.PI/10),2.8);
    }
    for(const x of [-92,93]){box(g,brass,x,121,55,17,4,11);box(g,drape,x,92,57,12,55,2);box(g,gilt,x,70,59,13,3,2);}
    drum(g,brass,-28,280,-9,3,28);
    if(variant===5){box(g,ivory,75,232,-16,32,92,35);drum(g,brass,75,297,-16,5,40);}
    for(let j=0;j<8;j++)box(g,brass,-100+j*28,160,56,10,7,6);
  }
  function balances(g,count,scale=1){
    const body=group(g);body.scale.setScalar(scale);
    box(body,edge,0,5,0,125,10,76);drum(body,brass,0,19,0,29,18);
    drum(body,steel,0,65,0,7,85);drum(body,gilt,0,106,0,10,8);
    const beam=group(body,0,105,0);box(beam,brass,0,0,0,136,5,7);
    for(const side of [-1,1]){
      for(const x of [-12,12])bar(beam,gilt,[side*51,0,0],[side*51+x,-28,0],2);
      drum(beam,brass,side*51,-30,0,19,3);
    }
    for(let i=0;i<count;i++)drum(beam,gilt,48+(i%2)*7,-24+(i>1?8:0),0,5,8);
    motions.push(t=>beam.rotation.z=.045*Math.sin(t*1.07+g.position.x*.007));
  }
  function stall(g){
    for(const x of [-55,55])for(const z of [-35,35])drum(g,brass,x,55,z,3.5,110);
    box(g,wood,0,29,0,106,47,67);box(g,edge,0,57,0,119,8,75);
    hemRoof(g,drape,133,91,111);for(const x of [-38,-22,8,24,39])drum(g,gilt,x,64,12,6+Math.abs(x%4),6);
  }
  // Original prop locations also define the room's collision rings. Each replacement
  // has a narrow plinth at that contact and uses upper storeys for its silhouette.
  for(const p of room.props){
    const g=at(p.x,p.y),kind=Number(/_(\d)\.webp/.exec(p.img||'')?.[1]??1),radius=p.base??p.h*.16;
    const hall=kind===5||kind===0,scale=Math.max(.41,Math.min(2.25,radius/(hall?117:62)));
    g.scale.set(scale,hall?Math.max(scale,p.h/320):scale,scale);g.rotation.y=kind===5?-.10:kind===0?.12:-.18;
    if(kind===0||kind===5)pavilion(g,kind);
    else if(kind===1)balances(g,3,1.3);
    else if(kind===2)stall(g);
    else if(kind===3){
      drum(g,edge,0,9,0,65,18);drum(g,brass,0,29,0,51,20);drum(g,ivory,0,81,0,24,85);
      const ring=group(g,0,157,0);hoop(ring,gilt,0,0,0,47,.38,.14);hoop(ring,brass,0,0,0,36,1.18,.28);
      instance(ring,jewel,lamp,0,0,0,12,16,12);motions.push(t=>ring.rotation.y=t*.24);
    }else{for(let i=0;i<3;i++)box(g,i%2?wood:roof,(i%2)*53-27,22+Math.floor(i/2)*42,0,48,40,46);}
  }
  for(const [x,y] of design.trees){
    const g=at(x,y);drum(g,edge,0,9,0,48,18);drum(g,brass,0,20,0,50,6);
    instance(g,crown,greens,0,24,0,.70,.70,.70,0,x*.008);
  }
  const water=k.own(harborWater(T));
  const sailCloth=mat(0xd7c09a,.015,.94,{side:T.DoubleSide});
  for(const [cx,cy,rx,ry,bed,level] of design.basins){
    const plane=k.own(new T.PlaneGeometry(2*rx,2*ry/D));plane.rotateX(-Math.PI/2);
    const tide=new T.Mesh(plane,water);tide.position.set(cx,level,cy/D);root.add(tide);
    for(const side of [-1,1]){
      const x=cx+side*rx,g=group(root,x,0,cy/D);
      for(let y=cy-ry;y<cy+ry;y+=152){
        const h=terrain.height(x+side*30,y),z=(y-cy)/D,span=153/D;
        box(g,steel,0,(bed+h)*.5,z,29,h-bed,span);box(g,edge,0,h+4,z,61,12,span);
        box(g,ivory,0,h+31,z,24,54,28);drum(g,brass,0,h+63,z,12,10);
        box(g,brass,0,h+44,z+span*.5,5,5,span);box(g,brass,0,h+25,z+span*.5,4,4,span);
        box(g,wood,-side*22,h-72,z,21,143,18);
      }
    }
    for(const [x,y,yaw] of design.boats){
      const s=group(root,x,level+12,y/D);s.rotation.y=yaw;
      const hull=new T.Shape();hull.moveTo(-60,-159);hull.quadraticCurveTo(-107,10,-61,128);
      hull.quadraticCurveTo(-34,176,0,193);hull.quadraticCurveTo(63,146,72,72);hull.quadraticCurveTo(89,-66,60,-159);hull.closePath();
      const shell=k.own(new T.ExtrudeGeometry(hull,{depth:32,bevelEnabled:true,bevelSize:7,bevelThickness:8,bevelSegments:2,curveSegments:15}));shell.rotateX(-Math.PI/2);
      instance(s,shell,roof,0,0,0,1,1,1);box(s,wood,0,36,26,115,6,183);bar(s,wood,[0,30,0],[0,301,0],9,9,true);
      bar(s,brass,[-64,242,0],[74,278,0],5);bar(s,brass,[0,297,0],[0,41,177],3);
      const sail=k.own(new T.PlaneGeometry(1,1,10,9)),v=sail.attributes.position;
      for(let n=0;n<v.count;n++){
        const u=v.getX(n)+.5,t=v.getY(n)+.5;
        v.setXYZ(n,(u-.5)*(171-36*t),80+142*t+39*u+17*u*t,4+38*Math.sin(Math.PI*u)*Math.sin(Math.PI*t));
      }
      sail.computeVertexNormals();instance(s,sail,sailCloth,0,0,0,1,1,1);
      for(const side of [-1,1])bar(s,steel,[side*57,35,52],[0,297,0],2);
      motions.push(t=>{s.position.y=level+12+2.5*Math.sin(t*.69+y);s.rotation.z=.018*Math.sin(t*.86+x);});
    }
    for(const y of [850,1830,2780]){const g=at(cx-rx-137,y);g.scale.setScalar(2.4);g.rotation.y=.19;pavilion(g,5);}
  }
  function gateway(p,mult){
    const g=at(p.x,p.y);g.scale.setScalar(mult);
    drum(g,edge,0,5,0,103,10);drum(g,brass,0,12,0,93,5);
    for(const x of [-77,77])column(g,x,-17,165);
    instance(g,arch,edge,0,135,-23,1.58,1.52,1.7);instance(g,inlay,gilt,0,138,3,1.58,1.52,1.6);
    hoop(g,lamp,0,104,0,60,.09);drum(g,gilt,0,225,0,6,18);
  }
  gateway(sites.P,1.18);
  for(const p of room.roads)gateway(p,.91);
  const ret=room.returnGate;if(ret)gateway(ret,.84);
  for(const [id,count] of [['A',0],['B',3],['D',2]]){
    const p=sites[id],g=at(p.x,p.y-40);
    if(count)balances(g,count,1.12);
    else{
      box(g,wood,0,42,0,86,82,49);box(g,ivory,0,86,8,82,9,52,-.26);
      for(let j=0;j<5;j++)box(g,brass,0,92+j*1.4,23-j*7,52-j*2,2,2,-.26);
    }
  }
  for(const [ax,ay,bx,by,width] of room.streets){
    const len=Math.hypot(bx-ax,(by-ay)/D),n=Math.max(1,Math.floor(len/510));
    for(let i=1;i<n;i++){
      const u=i/n,x=ax+(bx-ax)*u,y=ay+(by-ay)*u,side=i%2?1:-1,zoff=(width*.58+37)*side;
      const tx=x-(by-ay)/D/len*zoff,ty=y+(bx-ax)/len*zoff*D;
      const g=at(tx,ty);drum(g,edge,0,11,0,22,22);drum(g,brass,0,72,0,5,112);drum(g,steel,0,127,0,14,8);drum(g,lamp,0,141,0,9,22);
    }
  }
  k.finish();let gone=false;
  const ready=new Loader().loadAsync(new URL('../../assets/campaign/world/elite/architecture.glb',import.meta.url).href).then(({scene})=>{
    const assets=new Set();scene.traverse(n=>{if(n.isMesh){assets.add(n.geometry);for(const m of [].concat(n.material))assets.add(m);}});
    if(gone){for(const a of assets)a.dispose();return;}
    for(const a of assets)k.own(a);
    for(const [x,y,size,yaw] of design.statues){
      const model=scene.getObjectByName('Witness').clone();model.position.set(x,terrain.height(x,y),y/D);model.rotation.y=yaw;model.scale.setScalar(size);
      model.traverse(n=>{if(n.isMesh)n.castShadow=n.receiveShadow=true;});root.add(model);
    }
    map.environmentArtReady=true;
  });
  return {root,ready,update(dt,time){water.uniforms.clock.value=time;for(const f of motions)f(time);},dispose(){gone=true;map.environmentArtReady=false;k.dispose();}};
}
