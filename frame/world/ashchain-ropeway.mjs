import {masonry} from './batched-mesh.mjs';

const DEPTH=.58,SCALE=50,WIRE_HEIGHT=(3.50-.46)*SCALE,GAUGE=.49*SCALE;
const source=new URL('../../assets/campaign/world/anarchy/ropeway.glb',import.meta.url).href;

export function ashchainRopeway(T,map,terrain,Loader){
  const route=map.regional.design.exploration,origin=terrain.origin;
  const station=id=>({x:origin.x+route.sites[id][0],y:origin.y+route.sites[id][1]});
  const lower=station('lower'),upper=station('upper');
  const dx=upper.x-lower.x,dz=(upper.y-lower.y)/DEPTH,length=Math.hypot(dx,dz);
  const root=new T.Group(),car=new T.Group(),cables=masonry(T,root);
  root.name='Ashchain freight ropeway';car.name='Suspended cargo deck';
  root.position.set(lower.x,0,lower.y/DEPTH);root.rotation.y=-Math.atan2(dz,dx);root.add(car);
  const base=[terrain.height(lower.x,lower.y)+route.deckLift,terrain.height(upper.x,upper.y)+route.deckLift];
  // The east bearing stands beyond the unloading berth and clears the road to the duel court.
  const stations=[0,length+175];
  const at=(x,z)=>{
    const c=dx/length,s=dz/length;
    return {x:lower.x+c*x-s*z,y:lower.y+(s*x+c*z)*DEPTH};
  };
  const steel=new T.MeshStandardMaterial({color:0x5a5350,metalness:.72,roughness:.56,side:T.DoubleSide});
  const brass=new T.MeshStandardMaterial({color:0xa47b45,metalness:.57,roughness:.51,side:T.DoubleSide});
  const lantern=new T.SphereGeometry(1,12,8),lights=[],owned=[steel,brass,lantern];
  const wire=(x,sag=0)=>base[0]+(base[1]-base[0])*x/length+WIRE_HEIGHT-4*sag*(x/length)*(1-x/length);
  for(const z of [-GAUGE,GAUGE]){
    cables.bar(steel,[0,wire(0),z],[length,wire(length),z],6,6,8);
    cables.bar(steel,[length,wire(length),z],[stations[1],wire(length),z],6,6,8);
    cables.bar(steel,[length,wire(length)+48,z+11],[stations[1],wire(length)+48,z+11],3.2,3.2,6);
    // The slack return line dips between its retaining collars; the loaded carrying ropes stay taut.
    for(let i=0;i<24;i++){
      const a=length*i/24,b=length*(i+1)/24;
      cables.bar(steel,[a,wire(a,24)+48,z+11],[b,wire(b,24)+48,z+11],3.2,3.2,6);
    }
  }
  function signal(x,h){
    const z=135;
    cables.bar(steel,[x,h+173,z],[x,h+210,z],18,18,8);
    cables.bar(brass,[x,h+209,z],[x,h+218,z],34,34,8);
    const lamps=[0xe97641,0x82e3a5].map((color,i)=>{
      const mat=new T.MeshStandardMaterial({color,emissive:color,roughness:.28,metalness:.10});
      owned.push(mat);const orb=new T.Mesh(lantern,mat);orb.scale.set(10,13,10);
      orb.position.set(x+(i?13:-13),h+222,z);root.add(orb);return mat;
    });
    lights.push(lamps);
  }
  for(let i=0;i<2;i++){
    signal(stations[i],base[i]);
    for(const side of [-1,1])for(const dx of [-.69*SCALE,.69*SCALE]){
      const x=stations[i]+dx,z=side*3.34*SCALE,p=at(x,z);
      cables.bar(steel,[x,terrain.height(p.x,p.y)-6,z],[x,base[i]-5,z],32,33);
    }
  }
  cables.finish();
  const wheels=[],barriers=[];
  let loaded,drum,disposed=false;
  function forgetModel(scene){
    const resources=new Set(),textures=new Set();
    scene.traverse(o=>{
      if(!o.isMesh)return;
      resources.add(o.geometry);
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        resources.add(m);
        for(const prop of Object.values(m))if(prop?.isTexture)textures.add(prop);
      }
    });
    for(const tex of textures){tex.dispose();tex.image?.close?.();}
    for(const r of resources)r.dispose();
  }
  function update(){
    const s=PF.exploration.stateFor(map);
    const t=s?.position||0;
    car.position.set(length*t,base[0]+(base[1]-base[0])*t,0);
    const angle=-t*Math.hypot(length,base[1]-base[0])/(.46*SCALE);
    for(const wheel of wheels)wheel.rotation.z=angle;
    if(drum)drum.rotation.z=angle*.46/.55;
    const ready=s&&PF.exploration.green(s);
    for(const [i,[amber,green]] of lights.entries()){
      const boarding=ready&&!s.motion&&i===s.at;
      amber.emissiveIntensity=s?.stage&&!boarding?1.8:.03;
      green.emissiveIntensity=boarding?2.3:.03;
      amber.color.setHex(amber.emissiveIntensity>.1?0xec7945:0x57362e);
      green.color.setHex(boarding?0x9af3af:0x294638);
    }
  }
  const ready=new Loader().loadAsync(source).then(({scene})=>{
    if(disposed){forgetModel(scene);return;}
    loaded=scene;
    function prop(name,parent,x,y,z){
      const m=scene.getObjectByName(name).clone();m.position.set(x,y,z);m.scale.setScalar(SCALE);
      m.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});parent.add(m);return m;
    }
    prop('FreightDeck',car,0,0,0);
    for(const x of [-.9*SCALE,.9*SCALE]){
      const axleHeight=3.50*SCALE+(base[1]-base[0])*x/length;
      for(const z of [-GAUGE,GAUGE])wheels.push(prop('GroovedWheel',car,x,axleHeight,z));
    }
    for(let i=0;i<2;i++){
      const x=stations[i],height=base[i];
      prop('Trestle',root,x,height,0);
      for(const side of [-1,1]){
        const foot=at(x,side*3.34*SCALE);
        const id=route.id+'-trestle-'+i+'-'+side;
        terrain.setBarrier(id,{x:foot.x,y:foot.y,rx:51,rz:15,yaw:root.rotation.y});
        barriers.push(id);
      }
    }
    // High return drum shares the runway centre; the grounded freight lane stays open beneath it.
    const driveY=base[0]+WIRE_HEIGHT+48+.55*SCALE,driveZ=GAUGE+11;
    prop('Gearbox',root,-.42*SCALE,driveY,driveZ);
    drum=prop('WindingDrum',root,-.42*SCALE,driveY,driveZ);
    update();
  });
  update();
  return {root,ready,update,dispose(){
    disposed=true;
    for(const key of barriers)terrain.setBarrier(key,null);
    if(loaded)forgetModel(loaded);
    cables.dispose();for(const r of owned)r.dispose();root.clear();
  }};
}
