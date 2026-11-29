import {darknetStaticPalette} from './darknet-static-palette.mjs';
import {mergeGeometries} from '../vendor/three/BufferGeometryUtils.js';
import {shell} from './avon-facades.mjs';
import {asset} from './darknet-material.mjs';
import {createRouter} from './darknet-router.mjs';
import {createDispatchExchange} from './darknet-exchange.mjs?berth-steel=1';
import {createDarknetRooftops} from './darknet-rooftops.mjs';
import {courierTram} from './darknet-tram.mjs';
import {securityDroneFleet} from './darknet-drones.mjs';
import {relayEmitterKit} from './darknet-emitter.mjs';

const D=.58,TAU=Math.PI*2;
const relayTowers=[
  {x:-1050,gy:-330,w:622,d:380,base:-435,rise:1030,seed:2,mural:true,variant:'relay',yaw:-.17},
  {x:-1610,gy:-530,w:406,d:300,base:-415,rise:1240,seed:1,variant:'relay',yaw:.22},
  {x:1575,gy:-355,w:385,d:386,base:-425,rise:815,seed:2,variant:'intake',yaw:-.05}
];
export function createDarknet(T,map,terrain,Loader){
  const o=terrain.origin,root=new T.Group(),fixed=new T.Group(),moving=new T.Group();
  root.name='Darknet relay markets and aerial dispatch line';root.position.set(o.x,0,o.y/D);root.add(fixed,moving);
  const v=(x,h,z)=>new T.Vector3(x,h,z),up=v(0,1,0),floor=(x,z)=>terrain.height(x+o.x,z*D+o.y);
  const material=(color,roughness=.55,metalness=.55)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const lamp=color=>new T.MeshBasicMaterial({color,toneMapped:false});
  const p={iron:material(0x354056,.47,.64),rim:material(0x738295,.53,.7),wire:material(0x201e31,.85,.28),
    bronze:material(0xb99470,.55,.65),housing:material(0x39334c),tarpaulin:material(0x713a72,.81,.11),
    blue:lamp(0x58d6fd),pink:lamp(0xe575e8),amber:lamp(0xffc38a),red:lamp(0xff5b6e)};
  const geometries=new Set(),materials=new Set(Object.values(p)),textures=new Set(),barriers=[],drones=[],cloths=[],cores=[];
  const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.5,1,12),ring=new T.TorusGeometry(1,.06,6,32);
  // The street unit uses world x/z. Only the conversion at map and simulation boundaries uses gy.
  function mesh(g,m,x,h,z,parent=fixed){
    const a=new T.Mesh(g,m);a.position.set(x,h,z);a.castShadow=a.receiveShadow=true;parent.add(a);
    materials.add(m);geometries.add(g);return a;
  }
  function box(m,x,h,z,w,height,d,parent=fixed){const a=mesh(cube,m,x,h,z,parent);a.scale.set(w,height,d);return a;}
  function col(m,x,h,z,w,height,parent=fixed){const a=mesh(tube,m,x,h,z,parent);a.scale.set(w,height,w);return a;}
  function beam(m,a,b,width,depth=width,parent=fixed){
    const axis=b.clone().sub(a),c=a.clone().lerp(b,.5),obj=box(m,c.x,c.y,c.z,width,axis.length(),depth,parent);
    obj.quaternion.setFromUnitVectors(up,axis.normalize());return obj;
  }
  function halo(m,x,h,z,r,parent=fixed){
    const a=mesh(ring,m,x,h,z,parent);a.rotation.x=-Math.PI/2;a.scale.setScalar(r);return a;
  }
  function curve(m,a,b,sag,width){
    let prev=a;
    for(let k=1;k<=8;k++){
      const t=k/8,pt=a.clone().lerp(b,t);pt.y-=4*sag*t*(1-t);
      beam(m,prev,pt,width);prev=pt;
    }
  }
  const load=name=>new T.TextureLoader().loadAsync(asset(name)).then(t=>{
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=6;textures.add(t);return t;
  });
  const roads=map.roads.map(([ax,ay,bx,by,w])=>[ax-o.x,(ay-o.y)/D,bx-o.x,(by-o.y)/D,w]);
  function roadDistance(x,z,row){
    const [ax,az,bx,bz,w]=row,dx=bx-ax,dz=bz-az;
    const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
    return Math.hypot(x-ax-t*dx,z-az-t*dz)-w/2;
  }
  let state=4908221;
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  let face,facade,deck,network,tramway,archiveDoor,dispatch,disposed=false;
  function tower(x,gy,w,d,bottom,h,seed,mural=false,hasPlant=false){
    const z=gy/D,roof=bottom+h;
    const skin=shell(T,w,d,[[0,1],[h*.52,1],[h*.55,.94],[h*.79,.94],[h*.81,.85],[h,.85]]);
    mesh(skin,facade,x,bottom,z);
    for(const s of [-1,1]){
      box(p.iron,x+s*w*.44,bottom+h*.48,z+d*.49,w*.048,h*.96,26);
      col(p.rim,x+s*w*.414,bottom+h*.44,z+d*.535,w*.021,h*.86);
      for(let k=0;k<3;k++)box(seed%3===0?p.pink:p.blue,x+s*w*.44,bottom+h*(.13+.24*k),z+d*.53,6,h*.15,5);
    }
    for(const level of [.20,.53,.80,1]){
      const scale=level>.8?.85:level>.53?.94:1;
      box(p.iron,x,bottom+h*level,z,w*scale+15,18,d*scale+13);
      if(level===1||level===.53)box(p.rim,x,bottom+h*level+9,z,w*scale+8,4,d*scale+7);
    }
    if(!hasPlant){
      for(let i=-1;i<=1;i++){
        const a=x+i*w*.19;
        box(p.housing,a,roof+20,z,w*.13,40,d*.3);
        for(let j=0;j<3;j++)box(p.rim,a-w*.04+j*11,roof+42,z,4,4,d*.24);
      }
      col(p.iron,x+w*.24,roof+66,z,11,133);col(p.red,x+w*.24,roof+134,z,8,9);
    }
    if(mural){
      const ww=w*.94,hh=ww*.96,cy=roof-hh*.58-16,front=z+d*.575;
      box(p.iron,x,cy,front,ww+21,hh+25,33);
      mesh(new T.PlaneGeometry(ww,hh),face,x,cy,front+18);
      for(const s of [-1,1])box(p.pink,x+s*(ww*.5+6),cy,front+19,5,hh+6,7);
    }
  }
  let emitterKit;
  function antenna(x,gy,w,h){
    const z=gy/D,y=floor(x,z),base=Math.max(-540,y-760);
    mesh(shell(T,w,w,[[0,.72],[h*.55,.78],[h*.63,.96],[h*.71,1],[h*.76,.82],[h,.74]],16,true),facade,x,base,z);
    for(let i=0;i<12;i++){
      const ang=i*TAU/12,rx=Math.cos(ang),rz=Math.sin(ang);
      col(p.iron,x+rx*w*.36,base+h*.82,z+rz*w*.36,26,h*.55);
      col(p.blue,x+rx*w*.36,base+h*1.03,z+rz*w*.36,9,h*.15);
    }
    for(const [y,r,m] of [[.64,.48,p.pink],[.69,.52,p.rim],[.73,.44,p.pink],[1.04,.28,p.rim],[1.15,.19,p.iron]])halo(m,x,base+h*y,z,w*r);
    for(let i=0;i<8;i++){
      const a=(i+.5)*TAU/8,rr=w*.19,top=base+h*1.15;
      beam(i%4===3?p.pink:p.blue,v(x+rr*Math.cos(a-.14),top+2,z+rr*Math.sin(a-.14)),
        v(x+rr*Math.cos(a+.14),top+2,z+rr*Math.sin(a+.14)),3.9,3.9);
      beam(p.rim,v(x+w*.28*Math.cos(a),base+h*1.04,z+w*.28*Math.sin(a)),
        v(x+rr*Math.cos(a),top-1,z+rr*Math.sin(a)),4.3,4.3);
    }
    const group=new T.Group();group.position.set(x,base+h*1.12,z);moving.add(group);
    emitterKit??=relayEmitterKit(T);cores.push(emitterKit.mount(group));
  }
  function blockCity(hasPlant){
    for(const t of relayTowers)tower(t.x,t.gy,t.w,t.d,t.base,t.rise,t.seed,t.mural,hasPlant);
    antenna(1170,-1050,500,1260);
    for(let gy=-8100;gy<700;gy+=710)for(let x=-4700;x<4900;x+=750){
      const px=x+random()*285,py=gy+random()*315,w=250+random()*240,d=265+random()*225;
      if(Math.abs(px)<1950&&py>-1700)continue;
      const a=map.arena;if(Math.hypot(px+o.x-a.x,(py+o.y-a.y)/D)<a.r*1.28)continue;
      if(roads.some(r=>roadDistance(px,py/D,r)<Math.max(w,d)*.62+65))continue;
      const h=430+random()*915,towerY=floor(px,py/D)-50;
      tower(px,py,w,d,towerY,h,Math.floor(random()*9),py<-2300&&random()<.07);
      // A tower occupies its footprint even on the service floor below the streets.
      const id='darknet-block-'+barriers.length;barriers.push(id);
      terrain.setBarrier(id,{x:px+o.x,y:py+o.y,rx:w*.49,rz:d*.49,yaw:0});
    }
  }
  function stall(x,gy,w,d){
    const z=gy/D,h=floor(x,z),roof=h+176,front=z+d*.49;
    box(facade,x,h+47,z-d*.25,w*.92,91,d*.47);
    box(p.bronze,x,h+64,z+d*.13,w*.94,12,d*.26);
    for(const side of [-1,1])for(const back of [-1,1]){
      col(p.iron,x+side*w*.48,h+87,z+back*d*.48,8,174);
      if(back===1)col(p.amber,x+side*w*.48,h+128,front+3,12,19);
    }
    const g=new T.PlaneGeometry(w,d,10,7);g.rotateX(-Math.PI/2);
    const pos=g.attributes.position,original=[];
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i)/w+.5,q=pos.getZ(i)/d+.5,y=-28*Math.sin(u*Math.PI)*(.45+.55*Math.sin(q*Math.PI))+7*Math.sin(u*Math.PI*5)*(q+.15)-q*22;
      pos.setY(i,y);original.push(y);
    }
    g.computeVertexNormals();p.tarpaulin.side=T.DoubleSide;
    const cloth=mesh(g,p.tarpaulin,x,roof,z,moving);
    cloths.push({cloth,original,w,d,phase:random()*TAU});
    for(let k=-1;k<=1;k++){
      box(facade,x+k*w*.22,h+81,z+d*.13,w*.13,30,d*.17);
      box(k===0?p.blue:p.pink,x+k*w*.22,h+98,z+d*.13,w*.09,4,d*.09);
    }
    curve(p.wire,v(x-w*.51,roof+4,z-d*.52),v(x+w*.51,roof+4,z-d*.52),9,3);
  }
  function bridgeStreets(){
    roads.forEach((r,index)=>{
      const [ax,az,bx,bz,w]=r,dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
      if(length<150)return;
      const sx=-dz/length,sz=dx/length,edge=w*.42;
      for(const side of [-1,1]){
        let old=null;
        const n=Math.ceil(length/142);
        for(let k=1;k<n;k++){
          const t=k/n,px=ax+t*dx+sx*edge*side,pz=az+t*dz+sz*edge*side;
          if(index===0&&terrain.dispatchHall&&t*length>=terrain.dispatchHall.deck[0]-74&&t*length<=terrain.dispatchHall.deck[1]+152){old=null;continue;}
          if(roads.some((other,j)=>j!==index&&roadDistance(px,pz,other)<62)||Math.hypot(px,pz)<820){old=null;continue;}
          const h=floor(px,pz),top=v(px,h+58,pz),mid=v(px,h+29,pz),bottom=v(px,h-26,pz);
          if(old){
            beam(p.rim,old.top,top,6);beam(p.iron,old.mid,mid,4);beam(p.housing,old.bottom,bottom,23,31);
            if(k%5===2)beam(p.bronze,old.bottom,mid,5);
          }
          box(p.iron,px,h+23,pz,8,73,8);
          if(k%4===1){
            box(p.bronze,px,h+72,pz,12,108,12);box(p.amber,px,h+130,pz,18,24,18);
            box(p.iron,px,h+146,pz,23,6,23);
          }
          old={top,mid,bottom};
        }
      }
    });
    // Recessed treads follow the terrain facet so movement and visible risers meet at each end.
    for(const [ax,az,bx,bz,w] of [[1130,-628/D,1500,-819/D,333],[-2010,-3490/D,-2010,-3880/D,360],[2350,-4358/D,2465,-4600/D,260]]){
      const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz),n=Math.round(len/30);
      for(let k=0;k<n;k++){
        const t=(k+.5)/n,x=ax+dx*t,z=az+dz*t,y=floor(x,z);
        const step=box(p.iron,x,y+2,z,w,5,len/n+1);step.rotation.y=Math.atan2(dx,dz);
        const edge=box(p.rim,x+dx/n*.45,y+5,z+dz/n*.45,w,3,3);edge.rotation.y=step.rotation.y;
      }
    }
  }
  function suspendedDecks(){
    const specs=map.regional.design.skybridges.map(([start,end,fraction,len,w],i)=>{
      const a=map.regional.sites[start],b=map.regional.sites[end];
      const dx=b.x-a.x,dz=(b.y-a.y)/D,d=Math.hypot(dx,dz),ux=dx/d,uz=dz/d;
      const x=a.x-o.x+dx*fraction,z=(a.y-o.y)/D+dz*fraction;
      const at=(s,t)=>{const px=x+ux*s-uz*t,pz=z+uz*s+ux*t;return v(px,floor(px,pz)+2,pz);};
      const positions=[],uv=[],indices=[],rows=Math.ceil((len+230)/45),cols=10;
      for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
        const q=at((r/rows-.5)*(len+230),(c/cols-.5)*w);
        positions.push(q.x,q.y,q.z);uv.push(q.x/570,q.z/570);
        if(r<rows&&c<cols){const k=r*(cols+1)+c;indices.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);}
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
      mesh(g,deck,0,0,0);
      const n=Math.ceil(len/112),lift=(q,h)=>q.clone().add(v(0,h,0));
      for(const side of [-1,1]){
        const t=side*(w/2-7);let prev=null;
        for(let k=0;k<=n;k++){
          const q=at((k/n-.5)*len,t);
          const top=lift(q,62),foot=lift(q,-96);
          beam(p.iron,q,top,9);beam(p.iron,q,foot,11);
          if(prev){
            beam(p.rim,prev.top,top,7);
            beam(p.iron,prev.q,q,18,15);beam(p.rim,prev.foot,foot,17,16);
            beam(p.iron,prev.foot,q,11,10);
            if(k%4===2)beam(p.pink,lift(prev.q,-7),lift(q,-7),4);
          }
          if(k===0||k===n){
            const pierBase=lift(q,-700);
            beam(facade,pierBase,lift(q,-24),64,75);
          }
          prev={q,top,foot};
        }
        const mid=at(0,side*(w*.5+528)),id='darknet-span-'+i+'-'+side;
        barriers.push(id);terrain.setBarrier(id,{x:mid.x+o.x,y:mid.z*D+o.y,rx:len*.5+66,rz:528,yaw:Math.atan2(-uz,ux)});
      }
      return {x,z,ux,uz,len,w};
    });
    terrain.beneathDeck=(worldX,worldY,h)=>{
      const x=worldX-o.x,z=(worldY-o.y)/D;
      for(const q of specs){
        const dx=x-q.x,dz=z-q.z;
        const along=Math.abs(dx*q.ux+dz*q.uz),across=Math.abs(-dx*q.uz+dz*q.ux);
        const fade=Math.max(0,Math.min(1,(q.len*.5+55-along)/95,(q.w*.5+680-across)/220));
        if(fade)return h+(-545-h)*fade;
      }
      return h;
    };
  }
  function signTexture(){
    const c=document.createElement('canvas');c.width=448;c.height=252;const a=c.getContext('2d');
    a.fillStyle='#071723';a.fillRect(0,0,c.width,c.height);
    a.strokeStyle='#193748';a.lineWidth=1;
    for(let i=0;i<448;i+=16){a.beginPath();a.moveTo(i,0);a.lineTo(i,252);a.stroke();a.beginPath();a.moveTo(0,i);a.lineTo(448,i);a.stroke();}
    a.fillStyle='#96ffff';a.font='bold 21px sans-serif';a.fillText('인편 반송망  /  LINK 05',18,36);
    const nodes=[[39,159],[114,133],[194,175],[264,99],[335,142],[405,89],[177,72]];
    for(const [i,j] of [[0,1],[1,2],[2,3],[3,4],[4,5],[1,6],[3,6]]){
      a.strokeStyle=i<4?'#64edee':'#8a6edb';a.lineWidth=3;a.beginPath();a.moveTo(...nodes[i]);a.lineTo(...nodes[j]);a.stroke();
    }
    for(const q of nodes){a.fillStyle='#0d3043';a.beginPath();a.arc(...q,11,0,TAU);a.fill();a.strokeStyle='#90efff';a.stroke();}
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;textures.add(t);return new T.MeshBasicMaterial({map:t,toneMapped:false});
  }
  function routerTerminal(){
    const [x,y]=map.regional.design.exploration.sites.power,z=y/D,h=floor(x,z);
    const px=x-52,pz=z-48;box(p.iron,px,h+96,pz,20,192,28);box(p.iron,px,h+192,pz,193,120,19);
    mesh(new T.PlaneGeometry(181,106),network,px,h+192,pz+10);box(p.blue,px-96,h+192,pz+8,4,112,6);
    const consoleTop=box(p.rim,px,h+81,pz+27,113,12,32);consoleTop.rotation.x=.18;
  }
  function tram(){
    const route=map.regional.design.exploration;
    tramway=courierTram(T,map,terrain);moving.add(tramway.root);
    const [cx,cy]=route.sites.archive;
    const h=floor(cx,cy/D),z=cy/D;
    box(facade,cx,h+91,z-56,164,180,99);box(p.rim,cx,h+188,z,180,12,98);
    for(const side of [-1,1])box(p.iron,cx+side*85,h+90,z+49,12,180,14);
    archiveDoor=new T.Group();archiveDoor.position.set(cx,h,z+49);moving.add(archiveDoor);
    for(const side of [-1,1])beam(p.red,v(-78,side<0?20:145,0),v(78,side<0?145:20,0),4,4,archiveDoor);
  }
  let fleet=null;
  function securityDrone(cx,gy,r,phase){
    fleet??=securityDroneFleet(T,p,cube,ring);
    const body=fleet.create();moving.add(body);
    drones.push({body,cx,z:gy/D,r,phase,alt:floor(cx,gy/D)+295+random()*70});
  }
  function node(x,gy,i){
    const z=gy/D,h=floor(x,z);
    col(p.iron,x,h+7,z,160,14);halo(p.bronze,x,h+19,z,70);
    col(facade,x,h+53,z,63,88);
    for(let k=0;k<4;k++){const t=k*TAU/4;col(p.rim,x+37*Math.cos(t),h+80,z+37*Math.sin(t),6,125);}
    for(const rise of [42,112,142])halo(p.blue,x,h+rise,z,39);
    const group=new T.Group();moving.add(group);group.position.set(x,h+105,z);
    mesh(new T.OctahedronGeometry(28),i===2?p.red:p.blue,0,0,0,group);cores.push(group);
  }
  function exchangeRoom(){
    const {x,y,r}=map.arena,z=(y-o.y)/D,cx=x-o.x,h=floor(cx,z);
    for(let i=0;i<40;i++){
      const ang=i*TAU/40;if(Math.abs(ang-Math.PI/2)<.36)continue;
      const rr=PF.regionMaps.radius(map.arena,ang),px=cx+Math.cos(ang)*rr,pz=z+Math.sin(ang)*rr;
      const wall=box(facade,px,h+113,pz,180,225,62);wall.rotation.y=Math.PI*.5-ang;
      box(p.red,px,h+227,pz,12,7,12);
    }
    antenna(cx,z*D-r*.5,360,710);
  }
  function batch(){
    const bins=new Map(),paint=darknetStaticPalette(T,p,materials);
    for(const m of [...fixed.children]){
      m.updateMatrix();const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrix);
      const brush=paint(g,m.material);
      const key=[Math.floor(m.position.x/1650),Math.floor(m.position.z/2050),brush.uuid].join('/');
      const b=bins.get(key)||{m:brush,parts:[]};bins.set(key,b);
      b.parts.push(g);fixed.remove(m);
    }
    for(const {m,parts} of bins.values()){
      const g=mergeGeometries(parts);parts.forEach(p=>p.dispose());g.computeBoundingSphere();
      const a=new T.Mesh(g,m);a.castShadow=a.receiveShadow=true;fixed.add(a);geometries.add(g);
    }
  }
  const router=createRouter();
  const roofs=Loader&&createDarknetRooftops(T,Loader,relayTowers.map(t=>({
    x:t.x,gy:t.gy,height:t.base+t.rise+11,width:t.w*.85,depth:t.d*.85,variant:t.variant,yaw:t.yaw
  })));
  if(roofs)root.add(roofs.root);
  const installed=roofs?roofs.ready.then(()=>true,e=>{root.userData.rooftopError=String(e);return false;}):false;
  const berthMap=terrain.dispatchHall?load('berth-steel'):null;
  const ready=Promise.all([...['portrait','tenements','wet-plates'].map(load),berthMap,installed]).then(([photo,wall,slabs,berth,hasPlant])=>{
    if(disposed){for(const t of textures)t.dispose();return;}
    face=new T.MeshBasicMaterial({map:photo,toneMapped:false,color:0xc2c3ff});
    wall.wrapS=wall.wrapT=T.RepeatWrapping;
    facade=new T.MeshStandardMaterial({map:wall,emissiveMap:wall,emissive:0xd4b9ff,emissiveIntensity:.68,roughness:.41,metalness:.37});
    slabs.wrapS=slabs.wrapT=T.RepeatWrapping;deck=new T.MeshStandardMaterial({map:slabs,roughness:.32,metalness:.31});network=signTexture();
    blockCity(hasPlant);bridgeStreets();suspendedDecks();routerTerminal();tram();exchangeRoom();
    if(terrain.dispatchHall){
      const nativeCut=terrain.beneathDeck,exchange=terrain.dispatchHall;
      terrain.beneathDeck=(x,y,h)=>exchange.bed(x,y,nativeCut(x,y,h));
      berth.name='Darknet upper dispatch road / steel and wetness';
      dispatch=createDispatchExchange(T,map,terrain,{wall,slabs,berth});root.add(dispatch.root);
    }
    for(const area of [[-680,-250,292,170],[600,117,211,142],[-1460,-1330,280,158],[2030,-1530,230,159],[-2220,-3170,241,156],[2960,-2540,250,168],[-1300,-5520,289,157]])stall(...area);
    for(const [x,y,r,s] of [[-790,-495,155,.4],[980,-400,166,2.4],[310,-1430,120,5.9],[-1420,-2600,195,2.8],[2300,-4650,180,1.2]])securityDrone(x,y,r,s);
    curve(p.wire,v(-1280,590,-700),v(1240,712,-1300),164,8);curve(p.wire,v(-1280,610,-740),v(1240,732,-1340),146,5);
    map.nodes.forEach((n,i)=>node(n.x-o.x,n.y-o.y,i));batch();
    map.routePower=router.open;map.environmentArtReady=true;
  });
  function update(dt,t){
    if(!tramway||disposed)return;
    dispatch?.update(dt,t);
    fleet?.spin(t);
    for(const d of drones){
      const a=t*.46+d.phase;
      d.body.position.set(d.cx+Math.cos(a)*d.r,d.alt+14*Math.sin(t*1.9+d.phase),d.z+Math.sin(a)*d.r*.64);
      d.body.rotation.set(Math.sin(a)*.08,-a,Math.cos(a)*.1);
    }
    for(const {cloth,original,phase,w,d} of cloths){
      const a=cloth.geometry.attributes.position;
      for(let i=0;i<a.count;i++){
        const x=a.getX(i)/w+.5,z=a.getZ(i)/d+.5;
        a.setY(i,original[i]+(3+7*z)*Math.sin(Math.PI*x)*Math.sin(t*2.3+x*8+z*2+phase));
      }
      a.needsUpdate=true;
    }
    cores.forEach((core,i)=>{core.rotation.y=t*.8+i;core.rotation.z=.28*Math.sin(t+i);});
    const s=PF.exploration.stateFor(map);
    tramway.update(dt,s,s&&PF.exploration.green(s));
    archiveDoor.visible=(s?.stage??0)<2;
  }
  function dispose(){
    emitterKit?.dispose();
    fleet?.dispose();
    disposed=true;router.dispose();dispatch?.dispose();tramway?.dispose();roofs?.dispose();delete map.routePower;map.environmentArtReady=false;
    delete terrain.beneathDeck;for(const id of barriers)terrain.setBarrier(id,null);
    for(const t of textures)t.dispose();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();root.clear();
  }
  return {root,ready,update,dispose};
}


