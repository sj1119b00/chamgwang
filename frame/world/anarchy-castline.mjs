import {masonry} from './batched-mesh.mjs';
import {workshop} from './workshop-kit.mjs';
import {batchCastingTools} from './workshop-casting-batches.mjs';
import {foundrySightline} from './foundry-sightline.mjs';

const depth=.58,tau=Math.PI*2;
const asset=file=>new URL('../../assets/campaign/world/anarchy/'+file,import.meta.url).href;

export function anarchyCastline(T,map,terrain){
  const yard=terrain.foundry,k=workshop(T,{palette:true});
  const {root,own,mat,group,instance,bar,box,drum,hoop}=k;
  root.name='Ashchain · ore scale and casting line';
  if(!yard)return {root,dispose:k.dispose};
  const o=yard.point(0,0),high=yard.deckHeight(0);
  const [from,to,railN]=yard.spec.rail,railZ=-railN;
  const [potX,potN]=yard.spec.vessel,potZ=-potN;
  root.position.set(o.x,high,o.y/depth);
  const ground=(e)=>yard.deckHeight(e)-high;
  const steel=mat(0x585a57,.66,.62),dark=mat(0x343737,.57,.75),rust=mat(0x92533c,.44,.78),
    clay=mat(0xbb9f80,.03,.91),stone=mat(0x85736a,.12,.88),brass=mat(0xce9860,.57,.46),
    slag=mat(0x3e3436,.27,.83),handles=mat(0xa33d2a,.25,.67);
  const paving=own(new T.MeshStandardMaterial({color:0xbdb1a2,roughness:.91,metalness:.035,side:T.DoubleSide}));
  const textures=[],pending=[];let disposed=false;
  function texture(file,target,color=true){
    const job=new T.TextureLoader().loadAsync(asset(file)).then(t=>{
      if(disposed){t.dispose();return;}
      t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
      if(color)t.colorSpace=T.SRGBColorSpace;
      textures.push(t);target(t);
    });
    pending.push(job);
  }
  texture('casthouse-firebrick.webp',t=>{paving.map=t;paving.needsUpdate=true;});
  texture('casthouse-relief.png',t=>{paving.normalMap=t;paving.normalScale.set(.73,.73);paving.needsUpdate=true;},false);
  const rampGuard=group(root),frontRail=masonry(T,rampGuard),[west,east,near]=yard.spec.ramp;
  rampGuard.name='Fore rail of the inclined casting approach';
  const flat=masonry(T,root),v=(e,n,dy=0)=>[e,ground(e)+dy,-n];
  // The game's collision survey supplies every vertex on the ramp and apron.
  // A vaulted back wall supports the landing. Keep the open edge at the F court.
  for(const area of yard.areas){
    const outline=area.outline.map(([x,y])=>new T.Vector2(x,y));
    for(const tri of T.ShapeUtils.triangulateShape(outline,[])){
      const pts=tri.map(i=>area.outline[i]),verts=pts.map(([e,n])=>v(e,n,.45));
      flat.face(paving,verts,pts.map(([e,n])=>[e/440,n/440]));
    }
    for(let j=0;j<outline.length;j++){
      const a=outline[j],b=outline[(j+1)%outline.length],dx=b.x-a.x,dn=b.y-a.y,len=Math.hypot(dx,dn);
      if(len<1)continue;
      const me=(a.x+b.x)*.5,mn=(a.y+b.y)*.5;
      const arcade=area.id==='terrace'&&Math.abs(a.y-b.y)<.001&&a.y===Math.min(...area.outline.map(p=>p[1]));
      const exterior=(e,n)=>{
        const pt=yard.point(e,n);return yard.floor(pt.x,pt.y)==null;
      };
      const ns=exterior(me+dn/len*10,mn-dx/len*10)?1:exterior(me-dn/len*10,mn+dx/len*10)?-1:0;
      if(!ns)continue;
      const ne=ns*dn/len,nn=-ns*dx/len;
      const count=Math.ceil(len/139);
      const at=(f,out,y)=>v(a.x+dx*f+ne*out,a.y+dn*f+nn*out,y);
      for(let i=0;i<count;i++){
        const s=i/count,t=(i+1)/count,c=(s+t)*.5;
        const abs=yard.point(a.x+dx*c+ne*28,a.y+dn*c+nn*28);
        const adj=terrain.galleries.level(abs.x,abs.y);
        if(adj!=null&&adj>=yard.deckHeight(a.x+dx*c)-5)continue;
        for(const [top,bottom,edge,base,m] of [[0,-15,0,1,steel],[-15,-68,1,-5,stone],[-68,-80,-5,-1,rust],[-80,-323,-1,-6,dark]]){
          if(arcade&&top<=-68)continue;
          flat.face(m,[at(s,edge,top),at(t,edge,top),at(t,base,bottom),at(s,base,bottom)]);
        }
        if(!arcade){
          flat.bar(rust,at(s,3,-12),at(s,13,-280),10,14);
          flat.bar(dark,at(s,10,-207),at(t,1,-62),13,16);
        }
        if(!arcade&&i%3===0){
          flat.bar(stone,at(s,-4,-282),at(s,-10,-510),29,39);
          flat.bar(steel,at(s,3,-91),at(s,14,-99),22,21);
        }
        // The original court's railing has a matching opening onto this terrace.
        const exit=yard.mouth(abs.x,abs.y/depth);
        if(exit)continue;
        const guard=area.id==='ramp'&&a.y===near&&b.y===near?frontRail:flat;
        guard.bar(steel,at(s,-3,3),at(s,-3,56),6,7);
        guard.bar(rust,at(s,-3,55),at(t,-3,55),4,5);
        guard.bar(dark,at(s,-3,26),at(t,-3,26),3,4);
      }
    }
  }
  flat.finish();frontRail.finish();
  const machine=group(root);machine.name='Furnace casting tools';
  const pot=group(root,potX,89,potZ);pot.name='Bearing-mounted teapot ladle';
  const wagon=group(root,from,0,railZ);wagon.name='Traveling scale wagon';
  const movingIron=mat(0x4e504f,.62,.63);
  const incandescent=own(new T.MeshStandardMaterial({color:0xffce75,emissive:0xff790e,emissiveIntensity:1.32,roughness:.58}));
  // Fireclay inside an eccentric iron shell. Spout and bath rotate around a fixed axle.
  const shell=own(new T.LatheGeometry([[0,-52],[34,-52],[41,-45],[51,-6],[52,27],[46,36],[39,36],[35,28],[34,-7],[25,-32],[0,-32]]
    .map(([r,y])=>new T.Vector2(r,y)),32));
  instance(pot,shell,movingIron,0,0,0,1,1,.78);
  const collar=group(pot);for(const [y,r] of [[-40,40],[-9,51],[25,51]])hoop(collar,rust,0,y,0,r,Math.PI/2);
  collar.scale.z=.78;
  const bath=new T.Mesh(own(new T.CircleGeometry(37,32)),incandescent);bath.rotation.x=-Math.PI/2;bath.position.y=26;bath.scale.y=.78;pot.add(bath);
  const lipSection=([x,width,y])=>[[x,y+9,-width],[x,y+9,width],[x,y+3,width+3],[x,y-2,width],[x,y-2,-width],[x,y+3,-width-3]];
  const pieces=[[39,18,21],[56,16,20],[73,12,18]].map(lipSection),lip=masonry(T,pot);
  for(let r=1;r<pieces.length;r++)for(let side=0;side<6;side++){
    const b=(side+1)%6;
    lip.face(side===0?clay:movingIron,[pieces[r-1][side],pieces[r-1][b],pieces[r][b],pieces[r][side]]);
  }
  lip.finish();
  for(const side of [-1,1]){
    const z=potZ+side*47;
    box(machine,dark,potX,9,z,106,18,21);box(machine,rust,potX,48,z,27,78,20);
    bar(machine,steel,[potX-45,18,z],[potX,85,z],14,15);
    bar(machine,steel,[potX+40,18,z],[potX,85,z],14,15);
    drum(machine,brass,potX,89,z,16,20,Math.PI/2);
  }
  const mid=(from+to)/2,trackLength=Math.abs(from-to)+77;
  for(const z of [railZ-24,railZ+24]){
    box(machine,dark,mid,5,z,trackLength,8,10);box(machine,steel,mid,10,z,trackLength,5,7);
  }
  for(let x=to-32;x<=from+45;x+=32)box(machine,stone,x,2,railZ,10,4,71);
  // A pair of wheel stops and the striped semaphore share a cross-shaft.
  // When raised, both stops bear against the leading wheels below the pour spout.
  const brakeX=to-56,brake=group(root,brakeX,13,railZ);
  brake.name='Caster wheel stops and mechanical semaphore';
  for(const side of [-1,1]){
    const z=side*24;
    box(machine,dark,brakeX,7,railZ+side*32,23,12,9);
    drum(machine,brass,brakeX,13,railZ+side*32,6,11,Math.PI/2);
    bar(brake,steel,[0,0,z],[17,0,z],7,6);
    box(brake,rust,16,1,z,9,8,10,0,0,-.13);
  }
  drum(brake,steel,0,0,0,4,78,Math.PI/2);
  const flagZ=38;
  bar(brake,brass,[-7,-9,flagZ],[33,47,flagZ],5,3);
  bar(brake,clay,[14,21,flagZ],[39,57,flagZ],13,4);
  bar(brake,handles,[22,32,flagZ+.5],[28,41,flagZ+.5],13.2,5);
  box(brake,dark,-6,-8,flagZ,12,9,7);
  // Rolled hopper walls and four real flanged wheels, with a visibly depressed spring saddle.
  const hopper=masonry(T,wagon);
  const low=[[-34,29,-19],[34,29,-19],[34,29,19],[-34,29,19]],rim=[[-48,59,-29],[48,59,-29],[48,59,29],[-48,59,29]];
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    hopper.face(rust,[low[i],low[j],rim[j],rim[i]]);
    hopper.face(dark,[rim[i],rim[j],[rim[j][0]*.65,35,rim[j][2]*.6],[rim[i][0]*.65,35,rim[i][2]*.6]]);
    hopper.bar(steel,rim[i],rim[j],5,5);
  }
  hopper.face(slag,low);hopper.finish();
  const wheels=[];
  for(const x of [-29,29]){
    const axle=group(wagon,x,23,0);wheels.push(axle);
    drum(wagon,dark,x,23,0,4,59,Math.PI/2);
    for(const sign of [-1,1]){
      drum(axle,steel,0,0,sign*24,12,8,Math.PI/2);drum(axle,rust,0,0,sign*22,14,3,Math.PI/2);
      for(let j=0;j<3;j++)box(axle,dark,0,0,sign*28.5,2.8,20,2,0,0,j*Math.PI/3);
      box(wagon,dark,x,28,sign*17,27,6,7);
    }
  }
  box(wagon,steel,0,29,0,93,7,36);
  const lumps=group(wagon),lump=own(new T.IcosahedronGeometry(1,0));
  for(let i=0;i<16;i++){
    const x=(i%5-2)*13+(i%2)*3,z=(Math.floor(i/5)-1)*10;
    instance(lumps,lump,i%4===1?rust:slag,x,45+5*Math.sin(i),z,11+i%4,9+i%3,9,0,i*.86,.3);
  }
  // A shallow runner in the portal floor with three pedestrian grates.
  const [sealX,sealN]=yard.spec.equipment.stamp;
  const toe=railN+16,runLength=sealN-toe,runNorth=(sealN+toe)/2;
  box(machine,steel,-82,1.9,-runNorth,15,2.2,runLength);
  box(machine,steel,(sealX-82)/2,2,-sealN,Math.abs(sealX+82),3,10);
  const runner=new T.Mesh(own(new T.PlaneGeometry(6,runLength)),incandescent);
  runner.rotation.x=-Math.PI/2;runner.position.set(-82,3.15,-runNorth);root.add(runner);
  bar(machine,clay,[to-43,39,railZ-10],[-82,4,-toe],11,9);
  for(const n of [9,75,148]){
    for(let i=0;i<7;i++)box(machine,dark,-82,4,-n-i*4,20,3,2.2);
  }
  const seal=new T.Mesh(own(new T.CylinderGeometry(10,9,4,12)),incandescent.clone());own(seal.material);
  seal.position.set(sealX,33,-sealN);root.add(seal);
  box(machine,stone,sealX,13,-sealN,38,26,24);
  for(const side of [-1,1]){
    box(machine,clay,sealX+side*13,28,-sealN,5,7,25);
    box(machine,steel,sealX,28,-sealN+side*11,29,7,4);
  }
  // The controls occupy the edge of their surveyed interaction discs, facing the player.
  const [scaleX,scaleN]=yard.spec.equipment.weigh,[tapX,tapN]=yard.spec.equipment.tap;
  const scale=group(root,scaleX,0,-scaleN),lever=group(root,tapX,0,-tapN);
  for(const station of [scale,lever]){
    box(station,steel,0,4,0,station===scale?36:24,8,24);box(station,dark,0,30,0,18,49,15);
    box(station,brass,0,56,0,35,9,25,0,0,-.05);
  }
  const dial=new T.Mesh(own(new T.CylinderGeometry(22,22,7,24)),clay);
  dial.rotation.x=Math.PI/2;dial.position.set(0,77,-2);scale.add(dial);
  const needle=group(scale,0,77,2);
  box(needle,handles,0,7,0,3,16,2);
  const tap=group(lever,0,57,0);
  bar(tap,steel,[0,0,0],[0,23,9],4,4);bar(tap,handles,[-8,23,9],[8,23,9],5,5,true);
  // The operator and the track crew see the same interlock. Both lenses share
  // a draw; the semaphore also makes the two positions readable in silhouette.
  const lampX=to-19,lampZ=railZ+34;
  bar(machine,steel,[lampX,5,lampZ],[lampX,83,lampZ],5,6);
  box(machine,dark,lampX,84,lampZ,25,26,10);
  box(machine,dark,lampX,97,lampZ+4,30,3,19);
  const signal=own(new T.InstancedMesh(own(new T.SphereGeometry(1,12,8)),
    own(new T.MeshStandardMaterial({color:0xffc653,emissive:0xd36818})),2));
  signal.name='Paired caster interlock lamps';
  for(const [i,x,y,z,r] of [[0,tapX+10,72,-tapN,7],[1,lampX,84,lampZ+6,11]]){
    const place=new T.Matrix4().makeScale(r,r,r*.65);place.setPosition(x,y,z);
    signal.setMatrixAt(i,place);
  }
  signal.computeBoundingSphere();root.add(signal);
  k.finish();
  const separate=new Set([runner,seal,signal,bath,rampGuard,...root.children.filter(o=>o.material===paving)]);
  batchCastingTools(T,[root,pot,wagon,lumps,needle,tap,brake,...wheels],separate,own);
  batchCastingTools(T,[rampGuard],new Set(),own);
  const railWindow=foundrySightline(T,rampGuard,rampGuard.children,own,terrain,yard,
    (e,n)=>e>=west-30&&e<=east+30&&n>=near&&n<=near+125);
  const jet=new T.Mesh(own(new T.CylinderGeometry(3.1,2.1,1,8)),incandescent);
  jet.name='Live metal stream';root.add(jet);
  const up=new T.Vector3(0,1,0),tip=new T.Vector3(),target=new T.Vector3(),axis=new T.Vector3();
  let lastSignal;
  function update(){
    railWindow();
    const s=globalThis.PF?.anarchyFoundry?.forMap(map);
    if(!s){jet.visible=runner.visible=seal.visible=false;return;}
    wagon.position.x=from+(to-from)*s.wagon;
    for(const wheel of wheels)wheel.rotation.z=(from-wagon.position.x)/12;
    // The counterweight raises the stops in the last few units of wheel travel.
    const stroke=Math.max(0,Math.min(1,(s.wagon-.975)/.025));
    brake.rotation.z=.61*stroke*stroke*(3-2*stroke);
    needle.rotation.z=1.05-s.wagon*1.84;
    const t=s.pour,tilt=s.tilt;
    pot.rotation.z=-.53*tilt;tap.rotation.x=-.70*tilt;
    lumps.visible=s.stage===0;
    const aspect=s.aligned?'ready':s.stage===1?'travel':'off';
    if(lastSignal!==aspect){
      lastSignal=aspect;
      signal.material.emissive.setHex(s.aligned?0x69e172:aspect==='travel'?0xf18c21:0x35231d);
      signal.material.color.setHex(s.aligned?0xc7ffa1:aspect==='travel'?0xffbf68:0x79675a);
    }
    jet.visible=s.flow>.02;
    if(jet.visible){
      tip.set(73,20,0).applyQuaternion(pot.quaternion).add(pot.position);target.set(to-3,38,railZ-3);
      axis.subVectors(tip,target);jet.position.copy(target).addScaledVector(axis,.5);
      jet.scale.set(s.flow,axis.length(),s.flow);jet.quaternion.setFromUnitVectors(up,axis.normalize());
    }
    runner.visible=s.stage===2&&t>.2&&(s.cool||0)<.90;
    seal.visible=s.stage===2&&t>.66;
    if(seal.visible){const c=s.cool||0;seal.material.emissiveIntensity=1.45*(1-c);seal.material.color.setRGB(1-.55*c,.57-.31*c,.21-.08*c);}
  }
  update();
  return {root,update,ready:Promise.all(pending),dispose(){
    disposed=true;flat.dispose();frontRail.dispose();lip.dispose();hopper.dispose();textures.forEach(t=>t.dispose());k.dispose();
  }};
}
