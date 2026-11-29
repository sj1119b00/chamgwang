import {magneticField} from './induction-field.mjs';
const DEPTH=.58;
const atlas=new URL('../../assets/campaign/world/control/induction-hall.glb',import.meta.url);

function fieldPlasma(T){
  const material=new T.ShaderMaterial({
    uniforms:{clock:{value:0},charge:{value:0}},
    vertexShader:`varying vec3 pos;varying vec3 norm;varying vec3 eye;
      void main(){pos=position;vec4 p=modelViewMatrix*vec4(position,1.);norm=normalize(normalMatrix*normal);eye=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform float clock;uniform float charge;varying vec3 pos;varying vec3 norm;varying vec3 eye;
      void main(){
        vec3 p=normalize(pos);float a=atan(p.z,p.x),t=clock*(.72+charge*.21);
        float ripple=sin(a*3.+p.y*8.-t*2.+sin(p.y*6.+t));
        float fibres=pow(max(0.,cos(p.y*22.+ripple*4.-t*3.)),13.);
        float filament=pow(max(0.,cos(a*5.+sin(p.y*14.-t*2.)+t*1.7)),26.);
        float edge=pow(1.-max(0.,dot(normalize(norm),normalize(eye))),2.);
        vec3 c=mix(vec3(.008,.095,.37),vec3(.017,.65,1.55),.48+ripple*.32);
        c+=vec3(.75,2.2,3.85)*(fibres*.95+.72*filament+edge*.84);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  return new T.Mesh(new T.SphereGeometry(1,48,28),material);
}

export function createControlHall(T,map,terrain,Loader){
  const root=new T.Group(),O=terrain.origin;
  root.name='South control induction hall';
  const ownAssets=[],copies=[],emitters=[];
  const own=a=>(ownAssets.push(a),a);
  const ground=(x,gy)=>terrain.height(x,gy);
  let released=false,model,age=0;
  const [lx,ly]=map.regional.design.installation.core;
  const cx=O.x+lx,cy=O.y+ly,h=ground(cx+370,cy);
  const base=new T.Group();base.position.set(cx,h,cy/DEPTH);root.add(base);
  const pivot=new T.Group();pivot.position.y=398;base.add(pivot);
  const core=fieldPlasma(T);core.scale.setScalar(158);pivot.add(core);own(core.geometry);own(core.material);
  const field=magneticField(T,pivot);
  const cold=new T.PointLight(0x69dfff,355000,1520,2);
  cold.position.y=412;base.add(cold);
  const service=new T.PointLight(0xffb75f,130000,1150,2);
  service.position.set(cx-590,h+262,cy/DEPTH+525);root.add(service);
  const metal=own(new T.MeshStandardMaterial({color:0x36424b,metalness:.73,roughness:.40}));
  const strip=own(new T.MeshStandardMaterial({color:0xc7edff,emissive:0x77ddff,emissiveIntensity:2.0,roughness:.30}));
  const amber=own(new T.MeshStandardMaterial({color:0xfeca81,emissive:0xff9944,emissiveIntensity:1.28}));
  function beam(parent,a,b,r,mat=metal,sides=8){
    const axis=b.clone().sub(a);
    const geo=own(new T.CylinderGeometry(r,r,axis.length(),sides));
    const mesh=new T.Mesh(geo,mat);
    mesh.position.copy(a).addScaledVector(axis,.5);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
    mesh.castShadow=mesh.receiveShadow=mat===metal;parent.add(mesh);
  }
  // Rear crane frame carries the hanging bus. Keep the forward side open to sightlines.
  for(const x of [-372,372]){
    for(const z of [-374,-261]){
      beam(base,new T.Vector3(x,0,z),new T.Vector3(x*.92,865,z),13);
      beam(base,new T.Vector3(x,55,z),new T.Vector3(x*.84,310,z),8);
    }
  }
  for(const z of [-375,-258]){
    for(const y of [781,850])beam(base,new T.Vector3(-351,y,z),new T.Vector3(351,y,z),11);
    for(let i=0;i<7;i++){
      const ax=-350+i*100;
      beam(base,new T.Vector3(ax,781,z),new T.Vector3(ax+50,849,z),7);
      beam(base,new T.Vector3(ax+50,849,z),new T.Vector3(ax+100,781,z),7);
    }
  }
  for(const x of [-190,-94,92,187]){
    const path=new T.CatmullRomCurve3([new T.Vector3(x,792,-315),new T.Vector3(x*.99,601,-246),
      new T.Vector3(x*.82,557,-172),new T.Vector3(x*.75,555,-111)]);
    base.add(new T.Mesh(own(new T.TubeGeometry(path,22,4.8,7,false)),metal));
  }
  const sharedLightBar=own(new T.BoxGeometry(1,1,1));
  function bar(parent,x,y,z,w,depth,color){
    const obj=new T.Mesh(sharedLightBar,color);obj.scale.set(w,5,depth);obj.position.set(x,y,z);parent.add(obj);
  }
  const groups=new Map();
  for(const instance of terrain.installations){
    const groundY=ground(instance.x,instance.gy),z=instance.gy/DEPTH;
    if(!groups.has(instance.mesh))groups.set(instance.mesh,[]);
    groups.get(instance.mesh).push({...instance,groundY});
    if(instance.mesh==='PressureWall'){
      const lamp=new T.Group();lamp.position.set(instance.x,groundY,z);lamp.rotation.y=instance.yaw;
      root.add(lamp);bar(lamp,0,instance.scale*6.71,instance.scale*.91,instance.scale*2.85,8,strip);
    }
  }
  const ready=new Loader().loadAsync(atlas.href).then(gltf=>{
    model=gltf.scene;
    if(released){freeSource();return;}
    function clone(name,parent,scale){
      const o=model.getObjectByName(name).clone();o.scale.setScalar(scale);
      o.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true;});parent.add(o);return o;
    }
    clone('ContainmentWell',base,76);
    clone('FieldCradle',base,76);
    for(const side of [0,Math.PI]){
      const bearing=clone('FluxPole',pivot,89);bearing.rotation.y=side+.13;
    }
    for(const [name,tilt,roll,speed] of [['GyroOuter',.56,.39,.17],['GyroMiddle',-.63,1.22,-.30],['GyroInner',1.05,2.1,.45]]){
      const hinge=new T.Group();hinge.rotation.set(tilt,roll,0);pivot.add(hinge);
      const rotor=clone(name,hinge,80);copies.push({rotor,speed,hinge,tilt});
    }
    const pose=new T.Object3D();
    for(const [name,items] of groups){
      const source=model.getObjectByName(name);
      // Each bank has one draw per 2,400 physical units to retain frustum culling.
      const tiles=new Map();
      for(const item of items){
        const key=[Math.floor(item.x/2400),Math.floor(item.gy/(2400*DEPTH))].join(',');
        if(!tiles.has(key))tiles.set(key,[]);
        tiles.get(key).push(item);
      }
      for(const tile of tiles.values()){
        const mesh=own(new T.InstancedMesh(source.geometry,source.material,tile.length));
        tile.forEach(({x,gy,scale,yaw,groundY},i)=>{
          pose.position.set(x,groundY,gy/DEPTH);pose.rotation.set(0,yaw,0);pose.scale.setScalar(scale);
          pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
        });
        mesh.computeBoundingSphere();mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
      }
    }
    for(const node of map.nodes){
      const station=new T.Group();
      station.position.set(node.x,ground(node.x,node.y),node.y/DEPTH);root.add(station);
      clone('RelayRack',station,47);
      const indicator=own(new T.MeshStandardMaterial({color:0xbfdae1,emissive:0x62e6ff}));
      bar(station,0,122,40,57,8,indicator);emitters.push({node,indicator});
    }
    // At an armed checkpoint the ordinary travel pad still uses the existing portal action and hit area.
    const portal=PF.spots.list.find(s=>s.id==='portal_town');
    const gateX=portal?.x??O.x+280,gateY=portal?.y??O.y+150;
    const gate=new T.Group();gate.position.set(gateX,ground(gateX,gateY),gateY/DEPTH);root.add(gate);
    const rim=new T.Mesh(own(new T.CylinderGeometry(102,114,18,24)),metal);rim.position.y=8;gate.add(rim);
    const disk=new T.Mesh(own(new T.TorusGeometry(81,3.0,8,48)),strip);disk.rotation.x=Math.PI/2;disk.position.y=20;gate.add(disk);
    for(const a of [-.82,.82]){
      beam(gate,new T.Vector3(90*Math.sin(a),14,90*Math.cos(a)),new T.Vector3(90*Math.sin(a),115,90*Math.cos(a)),6);
    }
    // Rails and lit thresholds identify the keeping room and the returning arena passage.
    for(const id of ['M','K','G']){
      const p=map.regional.sites[id],rack=new T.Group();rack.position.set(p.x-210,ground(p.x-210,p.y),p.y/DEPTH-155);root.add(rack);
      clone('TransferBus',rack,35);bar(rack,0,139,0,150,8,id==='G'?amber:strip);
    }
    map.environmentArtReady=true;
  });
  function freeSource(){
    if(!model)return;
    const gs=new Set(),ms=new Set(),ts=new Set(),images=new Set();
    model.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material);});
    for(const m of ms)for(const t of Object.values(m))if(t?.isTexture){ts.add(t);images.add(t.image);}
    for(const a of [...gs,...ms,...ts])a.dispose();
    for(const img of images)img?.close?.();model=null;
  }
  return {root,ready,update(dt){
    age+=dt;core.material.uniforms.clock.value=age;
    const charge=map.nodes.filter(n=>n.done).length/Math.max(1,map.nodes.length);
    field.update(age,charge,cx-pl.x,(cy-pl.gy)/DEPTH);
    core.material.uniforms.charge.value=charge;
    cold.intensity=315000+38000*Math.sin(age*1.8)+65000*charge;
    for(const {rotor,speed,hinge,tilt} of copies){rotor.rotation.z+=speed*dt;hinge.rotation.x=tilt+.06*Math.sin(age*.37+tilt);}
    for(const {node,indicator} of emitters)indicator.emissive.setHex(node.done?0x55efba:0x6ad8ee);
  },dispose(){released=true;map.environmentArtReady=false;field.dispose();freeSource();ownAssets.forEach(a=>a.dispose());root.clear();}};
}
