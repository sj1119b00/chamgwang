import {workshop} from './workshop-kit.mjs';
import {intakeWater} from './intake-water.mjs';
import {deckMaterial} from './deck-material.mjs';
import {intakeAudio} from './intake-audio.mjs';

const D=.58,UP=Math.sqrt(1-D*D),TAU=2*Math.PI;

// Straight bays and their oval junctions are the very same sections the walker uses.
// Keep the upper spans over the lower culvert independently removable from the sightline.
export function intakeWorks(T,map,terrain){
  const q=terrain.research.intake,o=terrain.origin,kit=workshop(T,{palette:true});
  const {root,mat,group,box,bar,drum}=kit;root.name='Genesis cooling-water galleries';
  const steel=mat(0x405564,.63,.47),edge=mat(0xa3a7a0,.78,.32),brass=mat(0xb9925d,.72,.36);
  const chalk=mat(0xbaaf92,.48,.55),cable=mat(0x233542,.50,.69);
  const pilot=mat(0xa2dbed,.34,.23,{emissive:0x60b4d9,emissiveIntensity:1.45});
  const upper=group(root),lower=group(root),ramp=group(root),removable=[];
  const floors=new Map(),geos=[];
  const deck=deckMaterial(T);deck.material.color.setHex(0xedede4);deck.material.roughness=.77;
  const galleries=q.decks.filter(s=>s.layer==='lower').map(s=>({
    left:Math.min(s.a.x,s.b.x)-s.half,right:Math.max(s.a.x,s.b.x)+s.half,
    back:Math.min(s.a.y,s.b.y)/D-s.half,front:Math.max(s.a.y,s.b.y)/D+s.half,h:s.a.h
  }));
  function walkwayGroup(id,layer,xmin,xmax,zmin,zmax,h){
    if(layer!=='upper')return layer==='ramp'?ramp:lower;
    const inView=galleries.some(s=>s.right>=xmin-35&&s.left<=xmax+35&&
      s.back+(h-s.h-260)*UP/D<=zmax&&s.front+(h-s.h+30)*UP/D>=zmin);
    if(!inView)return upper;
    const bay=group(root);bay.name='Upper inspection bay / '+id;
    removable.push({bay,xmin,xmax,zmin,zmax,h});return bay;
  }
  function triangle(parent,a,b,c){
    let geo=floors.get(parent);
    if(!geo){geo={pos:[],uv:[]};floors.set(parent,geo);}
    for(const p of [a,b,c]){
      geo.pos.push(...p);geo.uv.push((p[0]-o.x)/310,(p[2]-o.y/D)/310);
    }
  }
  function hasWalk(x,z,h){
    // Check the lower network separately where the high court covers the same plan.
    for(const y of [q.lowerFloor(x,z*D),terrain.research.floor(x,z*D)])
      if(y!=null&&Math.abs(y-h)<28)return true;
    return Math.abs(terrain.baseHeight(x,z*D)-h)<24;
  }
  function rail(g,a,b,normal,height){
    const x=(a[0]+b[0])/2,z=(a[2]+b[2])/2,y=(a[1]+b[1])/2;
    if(hasWalk(x+normal[0]*13,z+normal[1]*13,y))return;
    const shift=(p,h)=>[p[0],p[1]+h,p[2]];
    bar(g,edge,shift(a,height),shift(b,height),6,7);
    bar(g,brass,shift(a,height*.61),shift(b,height*.61),3.6,4);
    bar(g,steel,shift(a,-2),shift(b,-2),10,12);
    bar(g,steel,shift(a,-5),shift(a,height+2),8,9);
  }
  function pier(g,x,z,h){
    const bed=terrain.baseHeight(x,z*D);
    if(h-bed<50)return;
    const under=q.lowerFloor(x,z*D);
    if(under!=null&&h-under>80||Math.hypot(x-q.nodes.shaft.x,z-q.nodes.shaft.y/D)<115)return;
    const top=h-34,length=top-bed+8;
    // Piers bear on stepped caissons, including the columns hidden by the water.
    box(g,steel,x,bed+length*.5-8,z,36,length,38);
    box(g,edge,x,top-17,z,58,21,60);box(g,chalk,x,bed+11,z,75,37,80);
    box(g,brass,x,top-55,z,40,9,42);
    if(length>160)box(g,pilot,x,top-106,z+20,8,63,3.5);
  }
  for(const s of q.decks){
    const {a,b,ux,uz,length,half}=s,tx=-uz,tz=ux;
    const g=walkwayGroup(s.id,s.layer,Math.min(a.x,b.x)-half,Math.max(a.x,b.x)+half,
      Math.min(a.y,b.y)/D-half,Math.max(a.y,b.y)/D+half,Math.max(a.h,b.h));
    function at(t,l,h=0){return [a.x+ux*length*t+tx*l,s.height(t)+h,a.y/D+uz*length*t+tz*l];}
    const cuts=new Set(s.stops);
    const divisions=Math.max(1,Math.ceil(length/95));
    for(let i=1;i<divisions;i++)cuts.add(i/divisions);
    const ts=[...cuts].sort((a,b)=>a-b);
    for(let i=1;i<ts.length;i++){
      const u=ts[i-1],v=ts[i],mid=(u+v)*.5;
      const A=at(u,-half,1),B=at(u,half,1),C=at(v,half,1),E=at(v,-half,1);
      triangle(g,A,B,C);triangle(g,A,C,E);
      for(const side of [-1,1]){
        const l=side*half;
        bar(g,steel,at(u,l,-13),at(v,l,-13),13,25);
        bar(g,edge,at(u,l,-25),at(v,l,-25),12,6);
        rail(g,at(u,l),at(v,l),[side*tx,side*tz],49);
      }
      if((v-u)*length<22)continue;
      bar(g,steel,at(mid,-half-4,-27),at(mid,half+4,-27),15,18);
      if(s.layer!=='lower'){
        const side=half*.91;
        bar(g,steel,at(u,side,-68),at(v,side,-68),13,11);
        bar(g,edge,at(u,side,i%2?-31:-64),at(v,side,i%2?-64:-31),9,10);
      }
      if(i%3===1){
        const l=half*.87;
        for(const side of [-1,1])bar(g,brass,at(mid-.012,side*l,-11),at(mid+.012,side*l,-11),10,12);
      }
    }
    // The return pipe runs under the ramp, following its changing grade.
    if(s.layer==='ramp')for(let i=1;i<s.stops.length;i++){
      const a=s.stops[i-1],b=s.stops[i];
      bar(g,cable,at(a,-half*.88,-47),at(b,-half*.88,-47),23,23,true);
      for(const f of [.25,.75]){
        const c=a+(b-a)*f,k=Math.min(.004,(b-a)*.14);
        bar(g,brass,at(c-k,-half*.88,-47),at(c+k,-half*.88,-47),28,28,true);
      }
    }
    if(length>280){
      const [x,h,z]=at(.54,-half*.77);
      pier(g,x,z,h);
    }
  }
  for(const p of q.pads){
    const {x,h,rx,rz}=p,z=p.y/D;
    const g=walkwayGroup(p.id,p.layer,x-rx,x+rx,z-rz,z+rz,h);
    const at=(a,offset=0)=>[x+Math.cos(a)*(rx+offset),h+2.2,z+Math.sin(a)*(rz+offset)];
    const center=[x,h+2.2,z],sides=24;
    for(let i=0;i<sides;i++){
      const a=i*TAU/sides,b=(i+1)*TAU/sides;
      const A=at(a),B=at(b);triangle(g,center,B,A);
      const m=(a+b)/2;
      bar(g,steel,[A[0],h-14,A[2]],[B[0],h-14,B[2]],13,26);
      if(i%2===0)rail(g,at(a),at(a+TAU/sides*2),[Math.cos(a+TAU/sides),Math.sin(a+TAU/sides)],48);
      if(i%6===1&&!hasWalk(x+Math.cos(m)*(rx+21),z+Math.sin(m)*(rz+21),h)){
        const v=at(m,-4);box(g,brass,v[0],h+5,v[2],14,11,14);
        box(g,pilot,v[0],h+17,v[2],7,15,7);
      }
    }
    if(p.id!=='pocket')pier(g,x,z,h);
  }
  // The visible front edges are pile-supported galleries. Each has an inspection
  // window above a recessed drain arch and a hanging insulated return manifold.
  for(const [court,edgeIndex] of [[0,0],[0,1],[0,2],[1,0],[1,1],[2,1],[2,2],[3,0]]){
    const c=terrain.research.courts[court],a=(edgeIndex+.5)*TAU/8,b=a+TAU/8;
    const ax=c.x+c.rx*Math.cos(a),az=c.z+c.rz*Math.sin(a),bx=c.x+c.rx*Math.cos(b),bz=c.z+c.rz*Math.sin(b);
    const length=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/length,uz=(bz-az)/length;
    const g=walkwayGroup('arch '+court+'-'+edgeIndex,'upper',Math.min(ax,bx)-35,Math.max(ax,bx)+35,
      Math.min(az,bz)-40,Math.max(az,bz)+40,c.h);
    function at(s,down,out=0){return [ax+ux*s+uz*out,c.h-down,az+uz*s-ux*out];}
    const count=Math.max(1,Math.round(length/214)),width=length/count;
    for(let k=0;k<count;k++){
      const m=(k+.5)*width,p=at(m,0),depth=c.h-terrain.baseHeight(p[0],p[2]*D);
      if(depth<135)continue;
      const hi=Math.min(210,depth-26);
      const clear=q.lowerFloor(p[0],p[2]*D);
      if(clear!=null&&c.h-hi-clear<210)continue;
      // Chamfered arch shoulders carry the slab onto paired side posts.
      const profile=[[-.44,hi],[-.44,hi*.67],[-.28,82],[.28,82],[.44,hi*.67],[.44,hi]];
      for(let n=1;n<profile.length;n++){
        const [s0,d0]=profile[n-1],[s1,d1]=profile[n];
        bar(g,chalk,at(m+s0*width,d0,3),at(m+s1*width,d1,3),20,30);
        bar(g,steel,at(m+s0*width,d0,-13),at(m+s1*width,d1,-13),29,28);
      }
      bar(g,cable,at(m-width*.49,53,6),at(m+width*.49,53,6),25,26);
      bar(g,edge,at(m-width*.48,66,10),at(m+width*.48,66,10),7,11);
      for(const s of [-.32,-.17,.04,.19]){
        bar(g,s>0?chalk:pilot,at(m+width*s,52,19),at(m+width*(s+.095),52,19),7,4);
      }
      if(k%2===0){
        const s=m+width*.47;
        bar(g,steel,at(s,68,4),at(s,hi+15,4),28,31,true);
        for(const d of [82,hi-12])bar(g,brass,at(s,d,4),at(s,d+8,4),35,35,true);
        bar(g,brass,at(s-width*.15,74,7),at(s-width*.15,hi-14,7),6,6,true);
      }
    }
  }
  for(const [g,data] of floors){
    const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(data.pos,3));
    geom.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));geom.computeVertexNormals();geom.computeBoundingSphere();geos.push(geom);
    const mesh=new T.Mesh(geom,deck.material);mesh.castShadow=mesh.receiveShadow=true;mesh.name='Checker plate';g.add(mesh);
  }
  const water=intakeWater(T,kit,terrain,map.regional.design.research),pump=intakeAudio(q.nodes.gauge);kit.finish();
  return {root,ready:deck.ready,update(dt,time){
    water.update(time);
    if(typeof pl==='undefined')return;
    const h=map.environmentRide?.height??(map.walkSurface||terrain).height(pl.x,pl.gy),z=pl.gy/D;
    pump.update(pl.x,pl.gy,h,globalThis.PF?.intakeCircuit?.forMap(map)?.pressure??.5);
    for(const p of removable){
      // Camera points along +Z and up. Include the hero's body and rail height in the sightline.
      const low=z+(p.h-70-h-190)*UP/D,high=z+(p.h+65-h-35)*UP/D;
      p.bay.visible=h>p.h-125||pl.x<p.xmin-35||pl.x>p.xmax+35||low>p.zmax||high<p.zmin;
    }
  },dispose(){pump.dispose();water.dispose();for(const geo of geos)geo.dispose();kit.dispose();deck.dispose();}};
}
