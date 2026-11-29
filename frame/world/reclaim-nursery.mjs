import {workshop} from './workshop-kit.mjs';
import {weatheredStone} from './wet-masonry.mjs';
import {createRainforest,rosetteBlade} from './rainforest.mjs';

const D=.58,TAU=2*Math.PI;
export function createNursery(T,map,terrain,Loader){
  const k=workshop(T),{root,own,mat,group,box,drum,hoop,bar,instance}=k;
  root.name='Reclaim · reed embankment nursery';
  const {room}=map,sites=map.regional.sites,ground=(x,y)=>terrain.height(x,y);
  const stone=mat(0xb3b8a6,.05,.90),lime=mat(0xd3c9b2,.04,.82),wet=mat(0x627c78,.08,.63);
  const metal=mat(0x52635f,.60,.56),bronze=mat(0xb79662,.61,.48),wood=mat(0x716654,.11,.85),dark=mat(0x263d38,.1,.92);
  const glass=mat(0x759c91,.33,.32,{transparent:true,opacity:.46,depthWrite:false});
  const flame=mat(0xffda9e,.18,.36,{emissive:0xffc285,emissiveIntensity:1.05});
  const tracer=mat(0x5baead,.27,.39,{emissive:0x389aab,emissiveIntensity:.64});
  const moss=mat(0x526037,.03,.94),blue=mat(0x407ba7,.20,.48,{emissive:0x0e5992,emissiveIntensity:.32});
  const trim=weatheredStone(T,[stone,lime,wet]),piers=own(new T.CylinderGeometry(.47,.53,1,8,1,false,Math.PI/8));
  const roadBlock=own(new T.BoxGeometry()),mushroom=own(new T.SphereGeometry(1,10,5,0,TAU,0,1.6));
  const blade=own(rosetteBlade(T));
  const verdant=mat(0x658058,.12,.65,{vertexColors:true,side:T.DoubleSide}),scarlet=mat(0xc46849,.12,.64,{vertexColors:true,side:T.DoubleSide});
  const ferns=[],wheels=[],waterMeshes=[],gates=[];
  function frame(x,y,angle=0){
    const g=group(root,x,ground(x,y),y/D);g.rotation.y=angle;return g;
  }
  function plant(x,y,size,red=false){
    const g=frame(x,y,x*.002);g.position.y+=3;
    for(let j=0;j<11;j++)instance(g,blade,red&&j>5?scarlet:verdant,0,0,0,size,size*(.86+j%3*.17),size,0,j*2.39996,(j%3-1)*.14);
  }
  function lamps(g,x,y,z,s=1){
    box(g,wet,x,y+6*s,z,38*s,12*s,38*s);
    drum(g,metal,x,y+41*s,z,8*s,74*s);box(g,flame,x,y+93*s,z,14*s,33*s,15*s);
    for(const side of [-1,1])box(g,bronze,x+side*11*s,y+94*s,z,4*s,38*s,20*s);
    box(g,bronze,x,y+115*s,z,30*s,7*s,28*s);
  }
  function round(g,m,x,y,z,w,h,d){instance(g,piers,m,x,y,z,w,h,d);}
  function arch(g,x,y,z,r,thick,deep,broken=false){
    for(const s of [-1,1]){
      box(g,wet,x+s*r,y+r*.55,z,thick*1.23,r*1.10,deep*1.18);
      box(g,lime,x+s*r,y+r*1.09,z,thick*1.4,thick*.4,deep*1.31);
    }
    for(let i=0;i<15;i++){
      if(broken&&i===11)continue;
      const q1=i*Math.PI/15,q2=(i+.96)*Math.PI/15;
      bar(g,i%4?stone:lime,[x+r*Math.cos(q1),y+r*(1.10+Math.sin(q1)),z],[x+r*Math.cos(q2),y+r*(1.10+Math.sin(q2)),z],thick,deep);
    }
  }
  function wheel(g,x,y,z,r){
    const shaft=group(g,x,y,z);
    for(const zz of [-r*.18,r*.18]){
      hoop(shaft,bronze,0,0,zz,r);hoop(shaft,metal,0,0,zz,r*.73);
    }
    for(let j=0;j<12;j++){
      const a=j*TAU/12,c=Math.cos(a),s=Math.sin(a);
      box(shaft,wood,c*r,s*r,0,r*.34,r*.12,r*.48,0,0,a);
      if(j<6)box(shaft,metal,0,0,-r*.11,r*1.84,r*.065,r*.10,0,0,a);
      drum(shaft,bronze,r*.81*c,r*.81*s,r*.23,r*.050,r*.065,Math.PI/2);
    }
    drum(shaft,bronze,0,0,0,r*.13,r*.66,Math.PI/2);
    for(const side of [-1,1])box(g,stone,x+side*r*.76,y-r*.66,z-r*.37,r*.27,r*.94,r*.37);
    wheels.push(shaft);
  }
  const water=own(new T.MeshStandardMaterial({color:0x427d77,roughness:.27,metalness:.32}));
  const time={value:0},flow={value:0};
  water.onBeforeCompile=shader=>{
    shader.uniforms.nurseryTime=time;shader.uniforms.nurseryFlow=flow;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 rillPosition;').replace('#include <project_vertex>',`#include <project_vertex>
      vec4 p=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;
      #endif
      rillPosition=(modelMatrix*p).xyz;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float nurseryTime;uniform float nurseryFlow;varying vec3 rillPosition;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 p=rillPosition.xz*.037;float t=nurseryTime*(.22+.62*nurseryFlow);
        float w=sin(p.y*1.2-t+1.7*sin(.41*p.x+.23*p.y))+sin(2.04*p.y+t*.52+.7*sin(p.x*.66-t*.40));
        float sparkle=smoothstep(1.72,1.97,w)*(.45+.55*sin(.04*p.x-.29*p.y)*sin(.04*p.x-.29*p.y));
        diffuseColor.rgb*=.70+.12*w;diffuseColor.rgb+=vec3(.18,.27,.24)*sparkle;`);
  };
  function channel(g,x,z,w,d,h,mutable=false){
    box(g,wet,x,h-14,z,w+28,36,d+23);
    const liquid=group(g,x,h+5,z);
    box(liquid,water,0,0,0,w,4,d);if(mutable)waterMeshes.push(liquid);
    for(const side of [-1,1])box(g,lime,x+side*(w*.5+12),h+11,z,23,25,d+34);
    for(const side of [-1,1])box(g,stone,x,h+7,z+side*(d*.5+9),w+47,21,19);
  }
  function seedHall(g,s){
    g.scale.setScalar(s);
    box(g,wet,0,11,0,436,34,248);
    for(let j=-2;j<=2;j++){
      box(g,wood,j*82,92,-91,74,132,19);
      for(const z of [-90,91]){
        round(g,stone,j*83,88,z,30,159,38);round(g,lime,j*83,162,z,44,15,48);
      }
      box(g,glass,j*82,197,-49,78,5,113,-.35);
      box(g,glass,j*82,197,49,78,5,113,.35);
      for(const side of [-1,1])bar(g,bronze,[j*83,166,side*111],[j*83,230,0],8,9);
    }
    for(const z of [-107,0,107])box(g,metal,0,z?168:230,z,461,13,13);
    for(const x of [-130,122]){
      box(g,wood,x,62,12,124,13,60);
      for(let j=0;j<4;j++)for(const z of [-4,20])drum(g,j%2?moss:dark,x-43+28*j,75,z,11,17);
    }
    lamps(g,221,0,94,.78);
  }
  function tower(g,s){
    g.scale.setScalar(s);
    round(g,wet,0,22,0,245,48,201);round(g,stone,0,150,0,146,232,137);
    for(const q of [-1,1])for(const z of [-1,1]){
      round(g,lime,q*63,154,z*59,26,263,30);
      round(g,metal,q*63,274,z*59,34,14,34);
    }
    for(const z of [-71,71]){box(g,dark,0,158,z,57,116,10);box(g,tracer,0,164,z*1.08,8,68,5);}
    round(g,wet,0,285,0,197,28,177);round(g,lime,0,305,0,214,15,195);round(g,moss,0,317,0,179,12,160);
    lamps(g,0,310,0,.80);
  }
  function floodworks(g,s){
    g.scale.setScalar(s);
    channel(g,0,0,134,217,21);
    for(const q of [-1,1]){box(g,stone,q*95,79,0,53,153,186);box(g,lime,q*95,160,0,65,13,216);}
    box(g,metal,0,151,-34,191,36,31);box(g,tracer,0,149,-15,94,8,6);
    for(const q of [-1,1])drum(g,bronze,q*65,110,63,8,121);
    wheel(g,0,95,65,77);
  }
  function nurseryBeds(g,s){
    g.scale.setScalar(s);
    for(let i=-1;i<=1;i++){
      box(g,wet,i*88,14,0,78,29,183);box(g,moss,i*88,33,0,65,12,168);
      for(let j=0;j<5;j++)for(let side=-1;side<=1;side+=2)instance(g,blade,verdant,i*88+side*16,35,-62+j*31,31,45,38,0,(i+j+side)*2.4);
    }
    box(g,bronze,0,45,-103,304,10,8);
  }
  function canopy(g,s){
    g.scale.setScalar(s);
    for(const x of [-142,142])for(const z of [-77,77]){
      round(g,wet,x,19,z,41,38,47);drum(g,bronze,x,92,z,8,118);
    }
    for(const side of [-1,1]){
      box(g,wood,0,168,side*46,329,9,107,side*.24);
      box(g,metal,0,156,side*91,338,13,14);
      box(g,bronze,0,148,side*91,340,4,14);
    }
    for(let i=-1;i<=1;i++){box(g,wood,i*91,66,0,78,12,71);round(g,moss,i*91,81,0,56,20,48);}
  }
  function court(g,s){
    g.scale.setScalar(s);arch(g,0,0,-22,98,27,59,true);
    for(const x of [-138,147]){box(g,wet,x,32,-59,77,68,119);box(g,moss,x,71,-59,72,15,118);}
    lamps(g,129,0,57,.74);
  }
  const builders=[seedHall,floodworks,nurseryBeds,tower,court,canopy];
  for(const [index,p] of room.props.entries()){
    const id=p.art?5:Number(/_(\d+)\.webp$/.exec(p.img)?.[1]||0),s=p.h/(id===3?570:id===0?620:575);
    const g=frame(p.x,p.y-(p.base||p.h*.13)*.38,(index%3-1)*.12);
    builders[id](g,s);
    for(const side of [-1,1]){
      const px=p.x+side*Math.min(230,p.h*.24),py=p.y-p.h*.1;
      ferns.push([px,py,Math.min(185,p.h*.27),index+side]);if(index%3===0)plant(px,py,85,side>0);
    }
  }
  function station(key,upper){
    const p=sites[key],g=frame(p.x,p.y);
    channel(g,58,-106,134,151,5,true);
    box(g,wet,0,24,-32,112,48,55);
    for(const side of [-1,1]){
      round(g,stone,side*78,72,-76,46,141,65);box(g,lime,side*78,148,-76,54,15,82);
    }
    box(g,bronze,0,149,-76,173,16,26);
    const gate=group(g,0,0,0);box(gate,metal,0,72,-76,115,97,13);
    for(const side of [-1,1])box(gate,bronze,side*40,75,-66,7,104,7);
    box(gate,tracer,0,92,-66,66,7,5);gates.push(gate);
    if(upper)wheel(g,-3,77,-4,52);else nurseryBeds(group(g,120,0,33),.51);
    lamps(g,-100,0,12,.82);
  }
  station('A',true);station('D',false);
  const P=sites.P,portal=frame(P.x,P.y-24);
  drum(portal,wet,0,8,0,154,18);drum(portal,lime,0,25,0,128,13);drum(portal,dark,0,34,0,105,6);
  arch(portal,0,32,-46,94,25,39);
  const halo=group(portal,0,121,-46);hoop(halo,bronze,0,0,0,76);hoop(halo,tracer,0,0,0,68);
  for(let j=0;j<12;j++){const a=j*TAU/12;box(halo,lime,Math.cos(a)*77,Math.sin(a)*77,0,12,17,14,0,0,a);}
  // The inhabited terraces rise above the western river and its southern reed beds.
  const lakeSurface=own(new T.PlaneGeometry(1,1,1,1));
  for(const [cx,cy,rx,ry,bed,top] of room.worldScene.basins){
    instance(root,lakeSurface,water,cx,top,cy/D,rx*2-12,ry*2/D-12,1,-Math.PI/2);
    // Submerged gates and stone steps continue down to the waterline.
    const margin=.83;
    for(let i=0;i<9;i++){
      const x=cx-rx*margin+i*rx*margin/4,z=(cy+ry*.7)/D;
      round(root,wet,x,(bed+top)*.5,z,25+(i%3)*12,top-bed+7,34+(i%3)*17);
    }
  }
  const weir=group(root,-560,-153,3430/D);
  for(const [i,x] of [-335,-100,135,370].entries()){
    box(weir,wet,x,46,-42,242,226,209);
    box(weir,lime,x,164,-42,241,25,218);
    const splash=group(weir,x,0,53);
    box(splash,water,0,71,13,153,143,16,-.13);box(splash,tracer,0,147,8,151,6,15);
    for(const side of [-1,1]){
      box(weir,stone,x+side*99,79,46,35,178,81);box(weir,lime,x+side*99,177,46,43,15,94);
    }
    if(i%2===0){
      round(weir,wet,x,214,-83,47,96,50);lamps(weir,x,278,-83,.79);
    }
  }
  wheel(weir,-344,92,115,117);
  for(const x of [-578,-465,-223,460]){
    for(let j=0;j<3;j++)round(weir,j%2?stone:moss,x+j*16,9-j*3,166+j*49,38+j*12,13,45);
  }
  // A supported, disused aqueduct wraps the riverbank. Its open spans keep the cut visible.
  function aqueduct(ax,ay,bx,by,floor,span){
    const dx=bx-ax,dz=(by-ay)/D,len=Math.hypot(dx,dz),n=Math.ceil(len/span);
    const mid=group(root,(ax+bx)/2,floor,(ay+by)/(2*D));mid.rotation.y=Math.atan2(-dz,dx);
    const pitch=len/n,r=(pitch-33)/2;
    for(let i=0;i<n;i++){
      const x=-len*.5+(i+.5)*pitch;
      for(const z of [-38,38])arch(mid,x,0,z,r,32,27);
      box(mid,wet,x,2.1*r+18,0,pitch+2,25,125);
      box(mid,water,x,2.1*r+34,0,pitch+1,7,89);
      for(const z of [-58,58])box(mid,lime,x,2.1*r+46,z,pitch+1,27,19);
    }
  }
  aqueduct(-507,2800,-628,3405,-177,228);
  aqueduct(-160,4140,-880,4200,-190,240);
  // Original entrance and resident plaza receive garden terraces with a sheltered working quay.
  for(let i=0;i<5;i++){
    const py=3420+i*133,x=66+Math.sin(i*.70)*35;
    const g=frame(x,py);
    box(g,wet,-39,-53,0,89,121,218);box(g,lime,-37,11,0,108,16,224);
    if(i%2===0){round(g,stone,-38,42,-69,40,62,44);lamps(g,-38,75,-69,.57);}
    ferns.push([x+51,py-43,106+i*8,i]);if(i%2===1)plant(x+74,py,80,true);
  }
  for(let i=0;i<12;i++){
    const px=220+i*200,py=4460-33*Math.sin(i*.62),g=frame(px,py);
    box(g,wet,0,-56,0,202,120,75);box(g,lime,0,9,0,203,16,86);
    if(i%3===1)lamps(g,-40,17,0,.72);
    ferns.push([px+28,py-58,116+i%4*20,i]);
  }
  for(const [x,y,s] of [[130,3160,.81],[860,4260,.70],[1820,3625,.78],[2950,2120,.65],[4280,2820,.71]]){
    const g=frame(x,y,.31);nurseryBeds(g,s);
    for(const dir of [-1,1])ferns.push([x+dir*130*s,y-66*s,102*s,dir]);
  }
  // Continuous stone streets follow the village terrain under the original NPC anchors.
  const near=[];
  for(const [ax,ay,bx,by,width] of room.streets){
    const dx=bx-ax,dz=(by-ay)/D,len=Math.hypot(dx,dz),count=Math.ceil(len/121),nx=dz/len,nz=-dx/len;
    const yaw=Math.atan2(dx,dz);
    for(let j=0;j<count;j++){
      const t=(j+.5)/count,x=ax+t*dx,gy=ay+t*(by-ay),h=ground(x,gy),z=gy/D;
      const gh=(ground(x+dx/count*.46,gy+(by-ay)/count*.46)-ground(x-dx/count*.46,gy-(by-ay)/count*.46));
      const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw)
        .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.atan2(gh,len/count*.92)));
      for(let b=-1;b<2;b++)instance(root,roadBlock,(b+j)%5?stone:lime,x+nx*b*width*.33,h-2,z+nz*b*width*.33,
        width*.331-2,11,len/count-2,0,0,0,turn);
      if(j%6===2){
        const side=j%12===2?1:-1,px=x+side*nx*(width*.59+32),py=gy+side*nz*(width*.59+32)*D;
        if(!near.some(q=>Math.hypot(x-q[0],gy-q[1])<340)){
          lamps(frame(px,py),0,0,0,.67);
          ferns.push([px+side*nx*64,py+side*nz*64*D,96+j%5*12,j]);near.push([x,gy]);
        }
      }
    }
  }
  for(const ex of room.roads){
    const g=frame(ex.x,ex.y,Math.atan2(ex.dir[0],ex.dir[1]));
    for(const sign of [-1,1]){
      round(g,wet,sign*128,46,0,49,92,59);round(g,lime,sign*128,100,0,58,15,68);lamps(g,sign*128,106,0,.66);
    }
  }
  const groves=room.worldScene.groves;
  for(const [x,gy,height,angle] of groves){
    for(let i=0;i<7;i++){
      const a=i*TAU/7+angle,r=height*(.17+.04*(i%3));
      const px=x+Math.cos(a)*r,py=gy+Math.sin(a)*r*D;
      ferns.push([px,py,120+(i%4)*28,a]);
      if(i===3){plant(px,py,97,true);for(let k=0;k<4;k++){
        const g=frame(px+13*k,py-9*k);drum(g,stone,0,16+k*2,0,3,33+k*5);instance(g,mushroom,blue,0,34+k*5,0,14+k,8,11+k);
      }}
    }
  }
  k.finish();
  // House frames share materials. Collapse the static parts into local spatial batches
  // without capturing any rotating wheel, aperture, gate or changing water level.
  root.updateMatrixWorld(true);
  const moving=new Set([...wheels,...waterMeshes,...gates,halo]),fixed=[];
  root.traverse(n=>{
    if(!n.isInstancedMesh)return;
    for(let o=n.parent;o;o=o.parent)if(moving.has(o))return;
    fixed.push(n);
  });
  const groups=new Map(),matrix=new T.Matrix4(),center=new T.Vector3();
  for(const mesh of fixed){
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);matrix.premultiply(mesh.matrixWorld);center.setFromMatrixPosition(matrix);
      const id=mesh.geometry.id+'/'+mesh.material.id+'/'+Math.floor(center.x/1700)+'/'+Math.floor(center.z/1700);
      if(!groups.has(id))groups.set(id,{g:mesh.geometry,m:mesh.material,items:[]});
      groups.get(id).items.push(matrix.clone());
    }
    mesh.removeFromParent();
  }
  for(const {g,m,items} of groups.values()){
    const n=own(new T.InstancedMesh(g,m,items.length));items.forEach((p,i)=>n.setMatrixAt(i,p));
    n.computeBoundingSphere();n.castShadow=!m.transparent;n.receiveShadow=true;root.add(n);
  }
  const forest=createRainforest(T,root,ground,groves,ferns,Loader);
  let disposed=false,irrigation=0,elapsed=0;
  const ready=Promise.all([trim.ready,forest.ready]).then(()=>{if(!disposed)map.environmentArtReady=true;});
  return {root,ready,update(dt){
    if(globalThis.RPG?.paused)return;
    elapsed+=dt;time.value=elapsed;forest.update(elapsed);
    const record=globalThis.PF?.save.data.story.localWork?.[room.no]||[],open=record.includes('A'),watered=record.includes('D');
    irrigation=Math.min(1,Math.max(0,irrigation+(open?dt*.35:-dt)));
    flow.value=irrigation;wheels.forEach((w,i)=>w.rotation.z-=dt*(.09+.44*irrigation)*(1+i%3*.15));
    gates[0].position.y=irrigation*48;gates[1].position.y=watered?54:irrigation*18;
    waterMeshes.forEach((b,i)=>b.position.y=7+(i===0?irrigation:watered?1:irrigation*.6)*19);
    halo.rotation.z=elapsed*.17;
  },dispose(){disposed=true;map.environmentArtReady=false;forest.dispose();trim.dispose();k.dispose();}};
}
