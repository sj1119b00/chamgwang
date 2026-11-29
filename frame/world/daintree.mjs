import {weatheredStone} from './wet-masonry.mjs';
import {createRainforest,rosetteBlade} from './rainforest.mjs';
import {createFloodwater} from './daintree-water.mjs';
import {shallowContact} from './daintree-contact.mjs';
import {governorCrown} from './reclaim-governor-crown.mjs';
import {floodplainWorks} from './reclaim-gully.mjs';
import {createReclaimTerrace} from './reclaim-terrace.mjs';
import {mergeGeometries} from '../vendor/three/BufferGeometryUtils.js';
import {spillwayAudio} from './spillway-audio.mjs';

const D=.58, TAU=Math.PI*2;
export function createDaintree(T,map,terrain,Loader) {
  const o=terrain.origin,spec=map.regional.design.wetland,root=new T.Group();
  root.name='Daintree reclamation spillway';root.position.set(o.x,0,o.y/D);
  const own=new Set(),textures=new Set(),batches=new Map(),instances=[];
  const keep=a=>{own.add(a);return a;}, v=(x,y,z)=>new T.Vector3(x,y,z);
  const mat=(color,roughness=.78,metalness=.12)=>keep(new T.MeshStandardMaterial({color,roughness,metalness}));
  const ground=(x,gy)=>terrain.height(o.x+x,o.y+gy);
  const P={stone:mat(0xbac1b7,.90),wet:mat(0x788c8a,.62),sandstone:mat(0xc6c4ae,.83),
    iron:mat(0x59645d,.62,.58),bronze:mat(0xaf936a,.53,.59),shadow:mat(0x33423f),
    moss:mat(0x526c42),vine:mat(0x60694a),red:mat(0xb84c3d,.58),leaf:mat(0x3e7152,.56),
    lily:mat(0x325642,.66),lamp:mat(0xffda98),blue:mat(0x1958c8,.45),gill:mat(0x73c2fa,.50)};
  P.lamp.emissive.setHex(0xffc37d);P.lamp.emissiveIntensity=1.18;
  P.blue.emissive.setHex(0x1476d3);P.blue.emissiveIntensity=.42;
  P.gill.emissive.setHex(0x2587dc);P.gill.emissiveIntensity=.36;
  const crownStone=mat(0xffffff,.90);
  const stoneMaps=weatheredStone(T,[P.stone,P.wet,P.sandstone,crownStone]);
  const box=keep(new T.BoxGeometry(1,1,1)),cyl=keep(new T.CylinderGeometry(.5,.5,1,16));
  const slim=keep(new T.CylinderGeometry(.38,.50,1,8));
  const stone=keep(new T.CylinderGeometry(.47,.50,1,8,1,false,Math.PI/8));
  const ring=keep(new T.TorusGeometry(1,.058,7,34)),cap=keep(new T.SphereGeometry(1,12,5,0,TAU,0,1.56));
  const waterSpec=map.regional.design.waterBody,contact=shallowContact(terrain,waterSpec);
  const water=createFloodwater(T,root,waterSpec,contact,terrain),rootMeshes=[],trees=spec.forest.concat(spec.foreground);
  const tributary=terrain.floodplain&&floodplainWorks(T,root,map,terrain,P,rootMeshes,Loader);
  const terrace=createReclaimTerrace(T,root,terrain,P,stoneMaps.ready);
  const sound=spillwayAudio(o);
  const pose=new T.Object3D(),up=v(0,1,0),identity=new T.Quaternion();
  const leafGeometry=keep(rosetteBlade(T));
  P.leaf.side=P.red.side=T.DoubleSide;P.leaf.vertexColors=P.red.vertexColors=true;
  let wheel,governorLamp,disposed=false,clock=0;
  function piece(g,m,x,h,z,w,y,d,orientation=identity){
    pose.position.set(x,h,z);pose.scale.set(w,y,d);pose.quaternion.copy(orientation);pose.updateMatrix();
    const key=[g.uuid,m.uuid,Math.floor(x/1600),Math.floor(z/1600)].join('/');
    if(!batches.has(key))batches.set(key,{g,m,list:[]});batches.get(key).list.push(pose.matrix.clone());
  }
  const yaw=a=>new T.Quaternion().setFromAxisAngle(up,a);
  function slab(m,x,h,z,w,height,depth,rotation=0){piece(box,m,x,h,z,w,height,depth,yaw(rotation));}
  function beam(m,a,b,w,d=w,g=box){
    const dir=b.clone().sub(a),len=dir.length();if(!len)return;
    const center=a.clone().lerp(b,.5);
    piece(g,m,center.x,center.y,center.z,w,len,d,new T.Quaternion().setFromUnitVectors(up,dir.divideScalar(len)));
  }
  function lamp(x,h,z,size=1) {
    slab(P.iron,x,h+31*size,z,19*size,62*size,19*size);
    slab(P.lamp,x,h+76*size,z,12*size,29*size,12*size);
    slab(P.bronze,x,h+94*size,z,23*size,7*size,23*size);
  }
  function cluster(x,gy,s,red=false){
    const h=ground(x,gy)+2,z=gy/D;
    for(let i=0;i<11;i++){
      const angle=i*2.39996+.14*x, q=(i%3)/3;
      piece(leafGeometry,red&&i>5?P.red:P.leaf,x,h,z,s*(.57+.5*q),s*(1.02-.37*q),s*(.80+.28*q),yaw(angle));
    }
  }
  function fungi(x,gy,s){
    const h=ground(x,gy)+3,z=gy/D;
    for(let i=0;i<5;i++){
      const size=s*(.43+(i%3)*.22),px=x+Math.cos(i*2.38)*i*13,pz=z+Math.sin(i*2.38)*i*12;
      piece(slim,P.gill,px,h+size*.52,pz,size*.14,size,size*.14);
      piece(cap,P.blue,px,h+size,pz,size*.55,size*.32,size*.43);
    }
  }
  // Raised causeways have individual coping stones, movement-aligned grades and broken rail bays.
  for(const [lane,walk] of spec.walks.entries()) for(let i=1;i<walk.length;i++){
    const [ax,ay]=walk[i-1],[bx,by]=walk[i],az=ay/D,bz=by/D,dx=bx-ax,dz=bz-az;
    const distance=Math.hypot(dx,dz),count=Math.ceil(distance/90),nx=dz/distance,nz=-dx/distance;
    const width=lane===2?177:lane===3?338:228, head=Math.atan2(dx,dz),floorY=t=>ground(ax+dx*t,(az+dz*t)*D);
    for(let j=0;j<count;j++){
      const t=(j+.5)/count,x=ax+dx*t,z=az+dz*t,h=floorY(t);
      for(let k=0;k<3;k++){
        const w=width/3-3, off=(k-1)*width/3;
        slab((j*3+k)%7?P.stone:P.sandstone,x+nx*off,h-5,z+nz*off,w,18,distance/count-2,head);
      }
      if(lane===2)continue;
      for(const sign of [-1,1]){
        const px=x+nx*sign*width*.477,pz=z+nz*sign*width*.477;
        slab(P.wet,px,h-41,pz,23,99,distance/count+3,head);
        if((i+j+lane)%3!==1){
          const delta=.47/count,ha=floorY(t-delta),hb=floorY(t+delta);
          beam(P.iron,v(px-dx*delta,ha+35,pz-dz*delta),v(px+dx*delta,hb+35,pz+dz*delta),6);
          slab(P.bronze,px-dx*delta,ha+16,pz-dz*delta,9,41,9,head);
        }
        if(sign===1&&j===0&&i%2)lamp(px,h,pz,.82);
        if(sign===-1&&j%3===1){
          const h2=ground(px+nx*65,pz*D+nz*65*D);
          piece(slim,P.vine,px+nx*12,Math.min(h,h2)+20,pz+nz*12,7,Math.min(95,Math.abs(h-h2)+30),7);
        }
      }
    }
  }
  // The spillway fascia sits behind the main pool. Three independently inset throats feed it.
  const dz=-871/D;
  for(const [i,x] of [500,770,1040].entries()){
    const crest=282+i*9;
    slab(P.wet,x,118,dz,274,346,174);slab(P.shadow,x,crest+2,dz+86,187,78,19);
    slab(P.bronze,x,crest+35,dz+96,203,16,28);
    slab(P.blue,x,crest+45,dz+99,117,7,15);
    slab(P.stone,x,crest+85,dz,282,41,201);
    for(const sign of [-1,1]){
      const ix=x+sign*124;
      slab(P.wet,ix,138,dz+98,55,354,113);
      slab(P.sandstone,ix,crest+18,dz+92,76,23,141);
      slab(P.bronze,ix,crest+69,dz+72,30,82,32);
    }
    lamp(x+106,crest+105,dz-61,.86);
    cluster(x+126,-911,71,i!==1);
  }
  // An optional foot crossing reaches the octagonal seed bank when the pool is drained.
  const deckX=270,deckZ=-532/D,deckH=ground(deckX,-532);
  piece(stone,P.wet,deckX,deckH-33,deckZ,348,78,311);
  piece(stone,P.sandstone,deckX,deckH+4,deckZ,333,12,299);
  piece(stone,P.iron,deckX,deckH+14,deckZ,192,8,173);
  for(const sign of [-1,1]){
    slab(P.bronze,deckX+sign*132,deckH+93,deckZ-57,19,174,29);
    slab(P.blue,deckX+sign*132,deckH+54,deckZ-40,8,34,7);
  }
  slab(P.iron,deckX,deckH+182,deckZ-57,286,24,34);
  slab(P.iron,deckX,deckH+35,deckZ,69,37,45);slab(P.lamp,deckX,deckH+56,deckZ,42,6,19);

  // High arch with a true opening, root columns and ruined masonry frames.
  let westernCrown;
  function arch(x,gy,scale,broken=false,governor=false){
    const z=gy/D,h=ground(x,gy),r=119*scale;
    for(const side of [-1,1]){
      slab(P.wet,x+side*r,h+63*scale,z,44*scale,128*scale,72*scale);
      slab(P.stone,x+side*r,h+124*scale,z,62*scale,21*scale,86*scale);
      lamp(x+side*(r+35*scale),h+4,z+35*scale,.67*scale);
    }
    if(governor){
      westernCrown=governorCrown(T,root,box,crownStone,v(x,h,z),scale,P.stone.color,P.sandstone.color);
      return;
    }
    for(let i=0;i<11;i++){
      if(broken&&i===8)continue;
      const a=i*Math.PI/11,b=(i+1)*Math.PI/11;
      beam(i%3?P.stone:P.sandstone,v(x+Math.cos(a)*r,h+127*scale+Math.sin(a)*r,z),
        v(x+Math.cos(b)*r,h+127*scale+Math.sin(b)*r,z),41*scale,71*scale);
    }
  }
  arch(-880,-410,1.38,false,true);arch(-590,-979,1.1,true);arch(1095,-226,1.05,true);
  arch(280,150,.86);arch(-2220,-1310,1.13,true);arch(-3250,-3600,1.28);arch(1820,-5500,1.26);
  for(const [x,gy,size] of [[-810,-300,92],[-1070,-655,118],[-575,-874,89],[878,-746,105],[1140,-220,91],
    [730,40,87],[-290,163,75],[125,-544,58],[-2170,-1190,78],[-2960,-3590,98],[1580,-5300,93],
    [-1220,330,118],[-555,445,98],[875,360,111],[1180,540,135],[458,298,81],[-1200,-55,88]]){
    cluster(x,gy,size,true);cluster(x+72,gy-26,size*.74);fungi(x-85,gy+19,size*.68);
  }
  // Upper-bank fig roots are fluted and dive into the paving at different elevations.
  for(const [i,[x,gy,span,angle]] of trees.entries()){
    const z=gy/D,h=ground(x,gy),k=span/1000;
    const flanges=[];
    for(let j=0;j<(i<4?7:3);j++){
      const a=angle+j*TAU/7,c=Math.cos(a),s=Math.sin(a),reach=k*(148+(j%3)*58);
      const x1=x+c*reach,z1=z+s*reach;
      const points=[v(x+26*c,h+220*k,z+26*s),v(x+40*c,h+96*k,z+43*s),v(x+reach*.45*c,h+33*k,z+reach*.41*s),v(x1,ground(x1,z1*D)+2,z1)];
      const path=new T.CatmullRomCurve3(points);
      const geo=new T.TubeGeometry(path,10,(15+j%3*4)*k,7,false);
      const attr=geo.attributes.position;
      for(let n=0;n<attr.count;n++){
        const t=Math.floor(n/8)/10,mid=path.getPointAt(t);
        const f=1.58-1.50*t+.08*Math.cos(n%8*2.5+t*3.);
        attr.setXYZ(n,mid.x+(attr.getX(n)-mid.x)*f,mid.y+(attr.getY(n)-mid.y)*f*1.26,mid.z+(attr.getZ(n)-mid.z)*f);
      }
      geo.computeVertexNormals();
      flanges.push(geo);
    }
    const cluster=keep(mergeGeometries(flanges));for(const piece of flanges)piece.dispose();
    const obj=new T.Mesh(cluster,P.vine);obj.castShadow=obj.receiveShadow=true;root.add(obj);rootMeshes.push(obj);
  }
  // Red and blue banks frame the descent; lily pads pick up the changing surface height.
  const lilies=new T.Group();root.add(lilies);
  const lilyGeo=keep(new T.BufferGeometry()),lp=[],lc=[],li=[];
  for(let r=0;r<=3;r++)for(let j=0;j<=24;j++){
    const a=.14+j/24*(TAU-.34),off=r/3*(1+.035*Math.sin(a*9));
    lp.push(Math.cos(a)*off,r===3?.085+.048*Math.cos(a*7):.022*off,Math.sin(a)*off);
    const vein=j%3===0?.11:0;
    lc.push(.63+.10*off+vein,.72+.13*off+vein,.55+.08*off);
    if(r<3&&j<24){const k=r*25+j;li.push(k,k+1,k+25,k+1,k+26,k+25);}
  }
  lilyGeo.setAttribute('position',new T.Float32BufferAttribute(lp,3));lilyGeo.setAttribute('color',new T.Float32BufferAttribute(lc,3));
  lilyGeo.setIndex(li);lilyGeo.computeVertexNormals();P.lily.vertexColors=true;P.lily.color.setHex(0x73985d);
  const lilyPositions=[];
  for(const [kx,ky] of [[-272,-323],[97,-685],[600,-620],[820,-494],[-505,-651],[-196,-804]])for(let i=0;i<11;i++){
    const a=i*2.3999,r=Math.sqrt(i)*31;
    lilyPositions.push([kx+Math.cos(a)*r,ky/D+Math.sin(a)*r,15+(i*13%24),a]);
  }
  const pads=new T.InstancedMesh(lilyGeo,P.lily,lilyPositions.length);instances.push(pads);lilies.add(pads);
  const lilyBeds=lilyPositions.map(([x,z])=>terrain.baseHeight(x+o.x,o.y+z*D));
  let lilyLevel=Infinity;
  function floatLeaves(level){
    if(Math.abs(lilyLevel-level)<.15)return;lilyLevel=level;
    for(const [i,[x,z,r,a]] of lilyPositions.entries()){
      const bed=lilyBeds[i],exposed=bed>level;
      pose.position.set(x,Math.max(bed,level)+1+i%3*.36,z);pose.rotation.set(exposed?.14:.03*Math.sin(a),a,0);
      pose.scale.set(r,r*(exposed?1.45:.70),r*.86);pose.updateMatrix();pads.setMatrixAt(i,pose.matrix);
    }
    pads.instanceMatrix.needsUpdate=true;pads.computeBoundingSphere();
  }
  floatLeaves(terrain.waterLevel);
  const wheelPos=[-760,-545],wheelY=ground(...wheelPos)+108;
  wheel=new T.Group();wheel.name='Daintree sluice waterwheel';wheel.position.set(wheelPos[0],wheelY,wheelPos[1]/D-90);root.add(wheel);
  function part(g,m,x,y,z,sx,sy,sz,angle=0){const n=new T.Mesh(g,m);n.position.set(x,y,z);n.scale.set(sx,sy,sz);n.rotation.z=angle;wheel.add(n);n.castShadow=n.receiveShadow=true;}
  for(const z of [-27,27])part(ring,P.bronze,0,0,z,98,98,98);
  for(let i=0;i<10;i++){
    const a=i*TAU/10;part(box,P.wet,Math.cos(a)*98,Math.sin(a)*98,0,34,16,68,a);
    if(i<5)part(box,P.iron,0,0,-6,177,9,10,a);
  }
  for(const x of [-870,-650])slab(P.stone,x,wheelY-42,wheelPos[1]/D-101,34,155,65);
  governorLamp=new T.Mesh(keep(new T.SphereGeometry(12,10,8)),mat(0xedbf5f));
  governorLamp.position.set(-744,wheelY+117,wheelPos[1]/D-63);root.add(governorLamp);
  // The genuine restoration objectives receive distinctive, legible plant beds.
  for(const [i,node] of (map.nodes||[]).entries()){
    const x=node.x-o.x,gy=node.y-o.y,h=ground(x,gy),z=gy/D;
    piece(stone,P.wet,x,h+10,z,190,22,177);piece(stone,P.moss,x,h+25,z,155,18,146);
    for(let j=0;j<5;j++)cluster(x+Math.cos(j*1.4)*58,gy+Math.sin(j*1.4)*34,50+i*17,j===i);
    lamp(x+98,h,z+23,.81);
  }
  for(const refuge of map.regional.shelters||[]){
    const x=refuge.x-o.x,gy=refuge.y-o.y;
    arch(x-325,gy-99,1.08);cluster(x+220,gy-151,125,true);fungi(x+300,gy-138,105);
  }
  function batch(){
    for(const {g,m,list} of batches.values()){
      const obj=new T.InstancedMesh(g,m,list.length);list.forEach((matrix,i)=>obj.setMatrixAt(i,matrix));
      obj.computeBoundingSphere();obj.castShadow=obj.receiveShadow=true;root.add(obj);instances.push(obj);
    }
    batches.clear();
  }
  batch();
  const understory=[];
  for(const [x,gy,span,a] of trees){
    for(let j=0;j<6;j++){
      const angle=a+j*TAU/6,r=span*(.17+.07*(j%3));
      understory.push([x+Math.cos(angle)*r,gy+Math.sin(angle)*r*D,span*(.13+.028*(j%4)),angle]);
    }
  }
  for(const [x,y] of [[-1150,-360],[-896,-740],[-660,-885],[520,-910],[860,-920],[1230,-345],[950,75],[670,450],[-454,415],[-1180,120],[-890,-25],[460,80],[-610,567],[980,570],[-970,350]]){
    for(let j=0;j<6;j++)understory.push([x+65*Math.cos(j*1.4)*Math.sqrt(j),y+39*Math.sin(j*1.4)*Math.sqrt(j),110+j*16,j*.8]);
  }
  const landing=terrain.floodplain?.pads.find(p=>p.id==='herbarium');
  const outfall=terrain.floodplain?.outfall;
  function fernBed(x,gy){
    const wx=o.x+x,wy=o.y+gy;
    if(outfall&&(outfall.floor(wx,wy,0)!=null||outfall.profile(wx,wy)<1))return null;
    return ground(x,gy);
  }
  const forest=createRainforest(T,root,ground,trees,understory,Loader,rootMeshes,
    landing&&{landing,tree:spec.foreground[0]},fernBed);
  const ready=Promise.all([forest.ready,stoneMaps.ready,tributary?.ready,terrace.ready]).then(()=>{if(!disposed)map.environmentArtReady=true;});
  return {root,ready,beforeRender:water.reflect,update(dt,elapsed,pixels){
    const state=globalThis.PF?.serviceMachines?.stateFor(map);
    const paused=!!globalThis.RPG?.paused,hero=typeof pl==='undefined'?null:pl;
    if(!paused)clock+=dt;
    tributary?.update(clock,pixels);
    const f=(state?.stage??0)>=2?1-Math.min(1,(state.transfer||0)/state.spec.transferTime):0;
    sound.tick(hero,f,paused,tributary?.impacts);
    const walking=map.walkSurface||terrain;
    westernCrown.update(hero,hero?walking.height(hero.x,hero.gy)+(hero.air||0):0);
    contact.update(clock,dt,hero,terrain.waterLevel,walking,paused||!!map.environmentRide);
    const h=water.update(clock,terrain.waterLevel);floatLeaves(h);
    if(!paused){
      wheel.rotation.z-=dt*(.56-.38*f);
      if(hero&&Number.isFinite(hero.gy)&&!map.environmentRide){
        forest.update(clock,hero.x-o.x,walking.height(hero.x,hero.gy)+(hero.air||0),(hero.gy-o.y)/D,pixels);
      }else forest.update(clock,undefined,undefined,undefined,pixels);
    }
    const green=state?.stage===1&&state.clock%3.8>1.55&&state.clock%3.8<3.12;
    governorLamp.material.emissive.setHex(green||f>.95?0x5ae9a8:0xf9ab56);
    governorLamp.material.emissiveIntensity=1;
  },dispose(){
    disposed=true;map.environmentArtReady=false;sound.dispose();water.dispose();tributary?.dispose();terrace.dispose();stoneMaps.dispose();
    westernCrown.dispose();instances.forEach(a=>a.dispose());forest.dispose();
    for(const a of own)a.dispose();for(const t of textures)t.dispose();
    root.clear();
  }};
}
