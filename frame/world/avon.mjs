import {civicStormChannel} from './avon-storm-channel.mjs';
import {mergeGeometries} from '../vendor/three/BufferGeometryUtils.js';
import {boards,shell} from './avon-facades.mjs';
import {fallenCity} from './avon-ruins.mjs?v=4';
import {civicRailway} from './avon-railway.mjs?v=2';
import {avonTicketApparatus} from './avon-ticket-apparatus.mjs';
import {civicStreetEdges} from './avon-square.mjs';
import {createAvonResonance} from './avon-resonance.mjs';
const D=.58,TAU=2*Math.PI;
export function createAvon(T,map,terrain){
  const data=map.regional.design.concourse,o=terrain.origin;
  const root=new T.Group();root.name='Avon civic rail and river terraces';root.position.set(o.x,0,o.y/D);
  const fixed=new T.Group(),moving=new T.Group(),streetEdges=civicStreetEdges(T,map,terrain);
  root.add(fixed,moving,streetEdges.root);
  const fault=map.regional.design.resonance&&map.nodes[0]?createAvonResonance(T,map,terrain):null;
  if(fault)root.add(fault.root);
  const mats=new Set(),textures=new Set(),geometries=new Set(),bells=[];
  const surface=(color,roughness=.58,metalness=.48)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const P={frame:surface(0x645957),concrete:surface(0xa49989,.78,.13),ink:surface(0x172635,.37),glass:surface(0x235269,.18,.75),
    silver:surface(0x999394,.35,.67),teal:surface(0x20888b,.45,.56),brass:surface(0xc39b66,.38,.72),
    cyan:new T.MeshBasicMaterial({color:0xae92ca,toneMapped:false}),rose:new T.MeshBasicMaterial({color:0xee70ac,toneMapped:false}),
    ivory:new T.MeshBasicMaterial({color:0xf3dfab,toneMapped:false}),black:surface(0x1c2830,.85,.12)};
  const floor=(x,y)=>terrain.height(x+o.x,y+o.y);
  const box=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(.5,.5,1,12),orb=new T.SphereGeometry(1,12,8);
  function mesh(geo,mat,x,y,z,parent=fixed){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);
    geometries.add(geo);mats.add(mat);if(mat.map)textures.add(mat.map);return m;
  }
  function bar(mat,x,y,z,w,h,d,parent=fixed){const m=mesh(box,mat,x,y,z,parent);m.scale.set(w,h,d);return m;}
  function post(mat,x,y,z,w,h,parent=fixed){const m=mesh(cyl,mat,x,y+h*.5,z,parent);m.scale.set(w,h,w);return m;}
  function beam(mat,a,b,w,d=w,parent=fixed){
    const direction=new T.Vector3().subVectors(b,a),mid=a.clone().add(b).multiplyScalar(.5);
    const m=bar(mat,mid.x,mid.y,mid.z,w,direction.length(),d,parent);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());return m;
  }
  const v=(x,h,z)=>new T.Vector3(x,h,z);
  // Group the fixed mesh by street block and material so whole districts can be culled.
  function batch(){
    const bins=new Map();
    for(const m of [...fixed.children]){
      const k=[Math.floor(m.position.x/1500),Math.floor(m.position.z/1600),m.material.uuid].join('/');
      if(!bins.has(k))bins.set(k,{mat:m.material,pieces:[]});
      m.updateMatrix();const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrix);
      if(!g.getAttribute('uv'))g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2));
      bins.get(k).pieces.push(g);fixed.remove(m);
    }
    for(const b of bins.values()){
      const g=mergeGeometries(b.pieces);b.pieces.forEach(p=>p.dispose());
      if(g){const m=new T.Mesh(g,b.mat);m.castShadow=m.receiveShadow=true;g.computeBoundingSphere();geometries.add(g);fixed.add(m);}
    }
  }
  function quay(){
    const channel=civicStormChannel(T,terrain);
    root.add(channel.root);terrain.riverSections=terrain.stormChannel.sections;return channel;
  }
  const track=new T.CatmullRomCurve3(data.transitLine.map(([x,y,h])=>v(x,h,y/D)));
  function viaduct(){
    const steps=40;let previous=null;
    for(let i=0;i<=steps;i++){
      const t=i/steps,c=track.getPointAt(t),d=track.getTangentAt(t),side=v(-d.z,0,d.x).normalize();
      const cross=(offset,lift)=>c.clone().addScaledVector(side,offset).add(v(0,lift,0));
      const set=[cross(0,-27),cross(-89,10),cross(89,10),cross(-70,23),cross(70,23)];
      if(previous)for(let k=0;k<set.length;k++)beam([P.frame,P.silver,P.silver,P.cyan,P.rose][k],previous[k],set[k],k===0?178:k<3?14:6,k===0?67:k<3?21:6);
      if(i%4===1){
        const base=floor(c.x,c.z*D),foot=c.clone();foot.y=base;foot.z+=48;
        post(P.concrete,foot.x,base,foot.z,65,Math.max(30,c.y-135-base));
        for(const s of [-1,1])beam(P.concrete,v(foot.x,c.y-139,foot.z),cross(s*68,-64),35,32);
      }
      previous=set;
    }
  }
  function platform(){
    const {lower:[lx,ly],upper:[ux,uy],west,foot,deck,halfDepth}=data,z=uy/D;
    const width=(2*halfDepth)/D,s=map.walkSurface||PF.elevatedTransit.create(data,o,terrain,false,map.regional.design.lastService);
    const level=x=>s.deckHeight(o.x+x),end=ux+127;
    const rail=(x0,x1,py,d,mat)=>beam(mat,v(x0,level(x0)+py,z+d),v(x1,level(x1)+py,z+d),8,8);
    bar(P.frame,(end+west)/2,deck-27,z,end-west,50,width+14);
    bar(P.black,(end+west)/2,deck-.9,z,end-west,3,width-14);
    bar(P.concrete,(end+west)/2,deck+2,z,end-west,6,15);
    const stair=data.station?.stair,opening=s.platform&&stair.map(u=>s.platform.stairPoint(u,1).x);
    for(const side of [-1,1])for(const [a,b] of side<0&&opening
      ?[[foot,west],[west,opening[0]-6],[opening[1]+6,end]]:[[foot,west],[west,end]]){
      const count=Math.ceil((b-a)/164);
      for(let i=0;i<count;i++){
        const x=a+(b-a)*i/count,h=level(x);bar(P.silver,x,h+39,z+side*(width*.5-9),7,78,7);
      }
      for(const elevation of [32,80])rail(a,b,elevation,side*(width*.5-9),elevation===80?P.cyan:P.silver);
    }
    for(let i=0;i<18;i++){
      const x=foot+(west-foot)*(i+.5)/18,y=level(x);
      bar(P.concrete,x,y-8,z,(west-foot)/18+1,16,width);bar(P.ivory,x-(west-foot)/36,y+.5,z,4,3,width-24);
    }
    for(let x=west+155;x<end;x+=460){
      const h=floor(x,uy);bar(P.concrete,x,(deck+h)*.5-18,z,54,deck-h-36,68);
      for(const side of [-1,1])beam(P.frame,v(x,deck-120,z),v(x,deck-26,z+side*width*.39),29,36);
    }
    const slats=new T.InstancedMesh(box,P.silver,84);slats.frustumCulled=false;slats.name='Reversing passenger walks';moving.add(slats);
    const lowerZ=ly/D,low=floor(lx,ly),lift=new T.Group();lift.name='Civic incline lift';moving.add(lift);
    for(const side of [-1,1]){
      beam(P.frame,v(lx+side*85,low,lowerZ),v(ux+side*85,deck,z),21,25);
      beam(P.rose,v(lx+side*98,low+9,lowerZ),v(ux+side*98,deck+9,z),6,7);
      bar(P.silver,side*89,57,0,6,115,6,lift);bar(P.glass,side*86,46,0,9,70,120,lift);
      bar(P.cyan,side*89,89,0,6,6,132,lift);
    }
    bar(P.frame,0,-7,0,195,16,167,lift);bar(P.silver,0,116,0,191,9,160,lift);
    for(const [x,y,h] of [[lx,ly,low],[ux,uy,deck]]){
      bar(P.ink,x+134,h+48,y/D,30,96,33);bar(P.cyan,x+134,h+90,y/D+19,20,18,4);bar(P.ivory,x,h+2,y/D+105,180,3,9);
    }
    return {s,slats,lift,west,end,width};
  }
  function bellStation(n,i){
    const x=n.x-o.x,y=n.y-o.y,z=y/D,h=floor(x,y);
    mesh(shell(T,330,270,[[0,1],[24,1],[32,.92]],12,true),P.concrete,x,h,z);
    for(const s of [-1,1]){bar(P.frame,x+s*106,h+135,z,23,219,45);bar(P.cyan,x+s*108,h+147,z+25,7,147,4);}
    bar(P.silver,x,h+252,z,267,33,74);
    const pivot=new T.Group();moving.add(pivot);pivot.position.set(x,h+235,z);
    const profile=[[0,0],[29,-8],[39,-31],[46,-68],[55,-92],[71,-104],[68,-113],[53,-107],[42,-88],[30,-47],[13,-18],[0,-16]].map(([a,b])=>new T.Vector2(a,b));
    mesh(new T.LatheGeometry(profile,32),P.brass,0,0,0,pivot);
    const clapper=mesh(orb,P.ink,0,-92,0,pivot);clapper.scale.setScalar(15);bells.push({node:n,pivot,i});
  }
  function amenities(ads){
    const placeSign=(x,y,h,w,mat)=>{
      const base=floor(x,y),z=y/D;
      bar(P.frame,x,base+h*.48,z,17,h*.96,22);bar(P.ink,x,base+h,z,w+13,w*.42+12,19);
      mesh(new T.PlaneGeometry(w,w*.42),mat,x,base+h,z+10.5);
    };
    placeSign(-505,-255,205,245,ads[0]);placeSign(940,-820,230,345,ads[1]);
    for(const [id,dx,dy] of [['A',356,-145],['B',-330,-145],['C',330,-145],['M',-300,-170],['K',315,-155]]){
      const p=map.regional.sites[id];placeSign(p.x-o.x+dx,p.y-o.y+dy,183,270,ads[id==='M'?2:1]);
    }
    for(const [ri,r] of map.roads.entries()){
      const [ax,ay,bx,by,width]=r,x0=ax-o.x,y0=ay-o.y,dx=bx-ax,dz=(by-ay)/D,len=Math.hypot(dx,dz);
      const n=Math.floor(len/570);
      for(let i=1;i<=n;i++){
        const t=i/(n+1),sgn=i%2?1:-1,x=x0+dx*t-dz/len*(width*.48+34)*sgn,z=y0/D+dz*t+dx/len*(width*.48+34)*sgn,h=floor(x,z*D);
        const neon=ri%3?P.cyan:P.rose;
        bar(P.frame,x,h+67,z,11,134,13);bar(neon,x,h+132,z,16,8,37);
        if(i%3===1){
          bar(P.silver,x+77,h+22,z,100,12,29);bar(P.frame,x+77,h+50,z-15,100,35,7);
          for(const k of [-1,1])bar(P.ink,x+77+k*36,h+10,z,8,20,26);
        }
      }
    }
    

  }
  let water,liftData,ruins,railway,ticketMachines,disposed=false;
  const ready=Promise.all([boards(T),fallenCity(T,map,{mesh,bar,post,beam,v,P,floor,moving,terrain,isDisposed:()=>disposed})]).then(([ads,memorial])=>{
    if(disposed){for(const m of ads){m.map?.dispose();m.dispose();}memorial?.dispose();return;}
    ruins=memorial;
    water=quay();viaduct();liftData=platform();map.nodes.forEach(bellStation);amenities(ads);
    if(liftData.s.platform){
      railway=civicRailway(T,map,terrain,track,liftData.s);
      ticketMachines=avonTicketApparatus(T,map,terrain);
      root.add(railway.root,ticketMachines.root);
    }
    batch();map.environmentArtReady=true;
  });
  const pose=new T.Object3D();
  function update(dt,time,pixelsPerUnit){
    fault?.update(dt,time);
    if(!liftData)return;
    ruins.update(dt,time,pixelsPerUnit);
    railway?.update(dt,time,pixelsPerUnit);ticketMachines?.update(dt,time);
    const {slats,lift,s,west,end,width}=liftData;
    for(let i=0;i<84;i++){
      const side=i<42?-1:1,t=((i%42)/42+side*time*.101)%1;
      pose.position.set(west+(end-west)*(t<0?t+1:t),s.high+3,(s.uy-o.y)/D+side*width*.24);
      pose.scale.set(5,2,width*.40);pose.updateMatrix();slats.setMatrixAt(i,pose.matrix);
    }
    slats.instanceMatrix.needsUpdate=true;
    const pos=s.seat();lift.position.set(pos.x-o.x,pos.height,(pos.gy-o.y)/D);
    for(const b of bells)b.pivot.rotation.z=Math.sin(time*(b.node.done?.6:2.8)+b.i)*((b.node.e?.flash||0)*.6+(b.node.done?.015:.11));
    water.update(time,map.stormHatch?.opening??1);
  }
  function dispose(){
    disposed=true;water?.dispose();railway?.dispose();ticketMachines?.dispose();ruins?.dispose();streetEdges.dispose();fault?.dispose();map.environmentArtReady=false;delete terrain.riverSections;root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    for(const g of geometries)g.dispose();for(const m of new Set([...mats,...Object.values(P)]))m.dispose();
    for(const t of textures)t.dispose();root.clear();
  }
  return {root,ready,update,dispose};
}

