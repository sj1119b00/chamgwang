import {workshop} from './workshop-kit.mjs';

const D=.58,TAU=Math.PI*2;
const dialAngle=p=>(.64-p*1.28)*Math.PI;

// A live, graduated pressure face on each end of the same cooling line.
// Coordinates come from the fixture footprints swept by the player capsule.
export function intakeApparatus(T,map,terrain){
  const s=terrain.research.intake,kit=workshop(T,{palette:true});
  const {root,group,mat,bar,drum,box,hoop}=kit;
  root.name='Condenser instruments and service elevator';
  const steel=mat(0x526573,.72,.37),graphite=mat(0x23353d,.65,.56);
  const bronze=mat(0xb39a68,.72,.31),ivory=mat(0xece3c9,.45,.34);
  const blue=mat(0x7dd4f3,.23,.27,{emissive:0x59bbd6,emissiveIntensity:1.2});
  const fluid=mat(0x81dbdb,.21,.23,{emissive:0x42c6cd,emissiveIntensity:1.1});
  const red=mat(0xb95638,.53,.37);
  const needles=[];
  for(const id of ['meter','gauge']){
    const p=s.fixtures[id],g=group(root,p.x,p.h,p.y/D);
    const radius=id==='meter'?27:34;
    drum(g,graphite,0,5,0,p.rx,10);
    box(g,steel,0,44,0,34,78,26);
    for(const x of [-12,12]){
      bar(g,bronze,[x,10,10],[x,74,10],4,4,true);
      box(g,ivory,x,20,12,6,4,3);
    }
    const face=group(g,0,81,6);
    face.rotation.x=-.34;
    drum(face,bronze,0,0,0,radius+3,10,Math.PI/2);
    drum(face,graphite,0,0,5,radius,4,Math.PI/2);
    hoop(face,steel,0,0,8,radius);
    for(let i=0;i<=16;i++){
      const theta=dialAngle(i/16),long=i%4===0,inside=radius-(long?9:5);
      const X=-Math.sin(theta),Y=Math.cos(theta);
      bar(face,i>=10&&i<=13?blue:ivory,[inside*X,inside*Y,8],[radius*X,radius*Y,8],long?2.5:1.4,2);
    }
    const target=group(face,0,0,10);
    target.rotation.z=dialAngle(.73);
    bar(target,blue,[0,radius*.43,0],[0,radius*.85,0],3.5,3);
    const needle=group(face,0,0,12);
    bar(needle,ivory,[0,-5,0],[0,radius*.83,0],2.8,3);
    drum(face,bronze,0,0,14,4,3,Math.PI/2);
    needles.push(needle);
    if(id==='gauge'){
      const wheel=group(g,-14,43,21);wheel.rotation.x=-.25;
      hoop(wheel,red,0,0,0,13);
      for(let i=0;i<3;i++){
        const a=i*TAU/3;bar(wheel,bronze,[0,0,0],[Math.cos(a)*13,Math.sin(a)*13,0],2.6);
      }
    }
  }
  const p=s.fixtures.sample,stand=group(root,p.x,p.h,p.y/D);
  box(stand,graphite,0,10,0,57,17,32);
  for(const x of [-21,21]){
    bar(stand,steel,[x,16,-5],[x,78,-5],6,6,true);
    box(stand,bronze,x,43,-6,11,7,10);
  }
  bar(stand,bronze,[-24,77,-5],[24,77,-5],8);
  drum(stand,steel,0,23,2,15,8);drum(stand,ivory,0,72,2,15,7);
  for(let i=0;i<5;i++)box(stand,ivory,17,33+7*i,3,6,1.5,2);
  const vial=group(stand,0,26,2);
  drum(vial,fluid,0,20,0,9,40);
  const a=s.nodes.shaft,upper=s.nodes.upper,rails=group(root,a.x,a.h,a.y/D);
  const carH=upper.h-a.h,[rx,rz]=s.spec.car;
  const car=group(rails),counter=group(rails);
  for(const x of [-rx,rx]){
    const z=-rz;
    box(rails,graphite,x,(carH+132)/2,z,9,carH+132,11);
    box(rails,bronze,x+Math.sign(x)*5,(carH+120)/2,z+4,3,carH+120,3);
    for(let y=32;y<carH+110;y+=62)box(rails,steel,x,y,z-5,18,9,18);
    box(car,steel,x*.88,46,z+4,5,90,7);
    box(car,ivory,x*.88,46,z+6,2.5,23,3);
    bar(car,bronze,[x*.88,50,-rz+5],[x*.88,50,rz*.70],4);
    bar(car,steel,[x*.88,0,rz*.70],[x*.88,50,rz*.70],5);
  }
  box(rails,steel,0,carH+123,-rz,rx*2+22,19,27);
  drum(rails,bronze,rx,carH+135,-rz,18,20,0,Math.PI/2);
  box(car,graphite,0,-7,0,rx*2,14,rz*2);
  for(let x=-rx+7;x<rx;x+=12)box(car,steel,x,1,0,9,3,rz*2-7);
  for(const y of [31,54])bar(car,bronze,[-rx*.88,y,-rz+5],[rx*.88,y,-rz+5],5);
  for(let i=0;i<6;i++)box(counter,graphite,rx+12,10+i*7,-rz,14,6,24);
  kit.finish();
  return {root,update(){
    const state=globalThis.PF?.intakeCircuit?.forMap(map);
    const pressure=state?.pressure??.5;
    needles[0].rotation.z=dialAngle(state?.stage ? .73 : pressure);
    needles[1].rotation.z=dialAngle(pressure);
    vial.scale.y=Math.max(.04,state?.fill||0);
    car.position.y=carH*(state?.position||0);
    counter.position.y=carH-car.position.y;
  },dispose:kit.dispose};
}
