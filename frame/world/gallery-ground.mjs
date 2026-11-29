import {masonry} from './batched-mesh.mjs';
import {witnessValley} from './witness-valley.mjs';
import {foundryRevetments} from './anarchy-revetments.mjs';
import {witnessMasonry} from './witness-masonry.mjs';
import {royalPavement} from './royal-pavement.mjs';

// PlaneGeometry stores the canyon bed in consecutive west–east rows. Cull rows
// against both vertical extremes of the bed using the gameplay camera projection.
const bedWidth=27000,bedRows=95,viewDepth=.58,viewUp=Math.sqrt(1-viewDepth*viewDepth);
export function visibleBedRows(centerZ,bottom,viewY,halfHeight,focusHeight){
  const offset=viewDepth*centerZ-viewY+viewUp*(focusHeight-bottom);
  const minY=(offset-halfHeight-viewUp*324)/viewDepth,maxY=(offset+halfHeight)/viewDepth;
  const row=y=>(.5-y/bedWidth)*bedRows;
  const first=Math.max(0,Math.min(bedRows,Math.floor(row(maxY))-1));
  const end=Math.max(0,Math.min(bedRows,Math.ceil(row(minY))+1));
  return [first,end];
}

const materials=new URL('../../assets/campaign/world/materials/',import.meta.url);
export function galleryGround(T,terrain,biome){
  const root=new T.Group(),geo=masonry(T,root),pending=[],assets=[],yard=terrain.galleries;
  root.name='Walkable courts and bridge spans';
  const royal=biome.galleryStyle==='royal',wallDepth=royal?1510:1210;
  const own=x=>(assets.push(x),x);
  function mat(color,metalness=.1,roughness=.7){
    return own(new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide}));
  }
  function texture(name,channel){
    const url=new URL(name+'-'+channel+'.webp',materials);
    let ok,fail;pending.push(new Promise((a,b)=>{ok=a;fail=b;}));
    const tex=own(new T.TextureLoader().load(url.href,ok,undefined,()=>fail(new Error(url.pathname))));
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
    if(channel==='Diffuse'||channel==='emit')tex.colorSpace=T.SRGBColorSpace;
    return tex;
  }
  function surface(name,tint){
    const m=mat(tint);
    m.map=texture(name,'Diffuse');m.normalMap=texture(name,'nor_gl');m.roughnessMap=texture(name,'arm');
    m.normalScale.set(.69,.69);return m;
  }
  const cloisterStone=royal&&terrain.cloister?witnessMasonry(T):null;
  const floor=cloisterStone?own(royalPavement(T,cloisterStone.sampler)):surface(royal?'marble_tiles':'red_sand',royal?0xf0edf8:0xffeee0);
  if(cloisterStone){
    pending.push(cloisterStone.ready);
  }else if(royal){
    floor.roughness=.66;floor.metalness=.07;
  }else{
    const stone=texture('cliff_side','Diffuse');
    floor.onBeforeCompile=shader=>{
      shader.uniforms.slagRock={value:stone};
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D slagRock;')
        .replace('#include <map_fragment>',`#include <map_fragment>
          vec3 gravel=texture2D(slagRock,vMapUv*.69).rgb;
          float wash=.5+.5*sin(vMapUv.x*2.1+sin(vMapUv.y*1.9))*cos(vMapUv.y*1.44+vMapUv.x*.8);
          diffuseColor.rgb=mix(diffuseColor.rgb,gravel*(vec3(.78,.85,1.03)+wash*.18),.29+wash*.37);
        `);
    };
  }
  const scree=surface('cliff_side',royal?0xffffff:0xf6c0aa);
  if(royal)scree.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float stoneValue=dot(diffuseColor.rgb,vec3(.26,.64,.1));
      diffuseColor.rgb=vec3(.088,.081,.106)+vec3(.77,.78,.86)*stoneValue;`);
  };
  const coping=mat(royal?0xcfc6ba:0x795e52,.24,.60),rim=mat(royal?0xbba06d:0xad8063,.62,.39);
  const fence=mat(royal?0x655766:0x513e3a,.64,.51),trim=mat(royal?0xb9955b:0x8c6852,.67,.43);
  const lamp=mat(royal?0xffecd3:0xffb16b,.06,.44);
  lamp.emissive.setHex(royal?0xffca85:0xff862c);lamp.emissiveIntensity=1.9;
  const {face,bar}=geo;
  const lift=(p,h)=>[p[0],p[1]+h,p[2]];
  function baluster(p,tall,lit){
    bar(fence,p,lift(p,11),tall?34:21,tall?34:21);
    bar(trim,lift(p,10),lift(p,tall?86:53),tall?15:8,tall?15:8);
    if(tall){bar(coping,lift(p,78),lift(p,88),26,26);bar(lamp,lift(p,90),lift(p,lit?135:102),13,13,6);bar(trim,lift(p,lit?134:101),lift(p,lit?144:111),19,19);}
  }
  function railing(a,b,i){
    const length=Math.hypot(b[0]-a[0],b[2]-a[2]);
    for(const [h,d,material] of [[7,18,fence],[34,5,trim],[60,7,rim]])bar(material,lift(a,h),lift(b,h),d,d);
    baluster(a,i%3===0,i%6===0);
    if(length>164)baluster(a.map((n,i)=>(n+b[i])*.5),false,false);
  }
  function inSpan(x,z){
    if(terrain.phaseBridge?.mouth(x,z)||yard.chancery?.mouth(x,z)||terrain.foundry?.mouth(x,z)||terrain.cloister?.mouth(x,z))return true;
    return yard.spans.some(s=>{
      const dx=x-s.a.x,dz=z-s.a.z,along=dx*s.ux+dz*s.uz;
      return along>=0&&along<=s.l&&Math.abs(-s.uz*dx+s.ux*dz)<s.half+45;
    });
  }
  for(const p of yard.decks){
    const retained=!royal&&['O','F','D'].includes(p.id);
    const top=(pt,h,scale=1)=>[p.x+pt[0]*scale,p.h+h,p.z+pt[1]*scale];
    const center=[p.x,p.h,p.z],n=p.polygon.length;
    for(let i=0;i<n;i++){
      const a=p.polygon[i],b=p.polygon[(i+1)%n],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      face(floor,[center,top(b,0),top(a,0)]);
      const rings=[[0,1],[-13,1.012],[-43,1.013],[-56,.978],[-96,.983]];
      for(let k=0;!retained&&k<rings.length-1;k++){
        const [h,r]=rings[k],[j,s]=rings[k+1];
        face([rim,coping,rim,fence][k],[top(a,h,r),top(b,h,r),top(b,j,s),top(a,j,s)]);
      }
      const div=Math.max(1,Math.ceil(length/195));
      for(let j=0;j<div;j++){
        const knot=k=>[a[0]+(b[0]-a[0])*k/div,a[1]+(b[1]-a[1])*k/div];
        const left=knot(j),right=knot(j+1),ap=top(left,0,.984),bp=top(right,0,.984);
        if(!inSpan((ap[0]+bp[0])*.5,(ap[2]+bp[2])*.5)&&p.id!=='arena')railing(ap,bp,i+j);
        if(!retained&&j===0&&i%2===0&&p.id!=='arena'){
          const pillar=top(left,0,1.005);
          for(const [from,to,width,material] of [[-58,-120,56,coping],[-120,-470,38,fence],[-162,-178,65,trim],[-474,-520,68,rim],[-520,-810,46,coping]]){
            bar(material,lift(pillar,from),lift(pillar,to),width,width*.94,royal?8:4);
          }
          const end=top(right,-330,.99);
          bar(trim,lift(pillar,-141),end,18,19);
        }
        const rough=k=>.90+.045*Math.sin((left[0]+k*(right[0]-left[0]))*.032+ (left[1]+k*(right[1]-left[1]))*.015);
        const profile=retained?[[0,-347,1.048],[1,-412,1.065],[2,-566,.971],[3,-wallDepth,.83]]:
          [[0,-94,.982],[1,-237,.966],[2,-482,.91],[3,-wallDepth,.83]];
        for(let band=0;band<3;band++){
          const [,h,r]=profile[band],[,hh,rr]=profile[band+1];
          const rock=(q,h,r,k)=>top(q,h,r*(band?rough(k):1));
          const u=(i+j/div)*length/380,du=length/div/380;
          face(scree,[rock(left,h,r,0),rock(right,h,r,1),top(right,hh,rr*rough(1)),top(left,hh,rr*rough(0))],
            [[u,h/425],[u+du,h/425],[u+du,hh/425],[u,hh/425]]);
        }
      }
    }
  }
  for(const s of yard.spans){
    const a=Math.max(0,s.start-s.half*.76),b=Math.min(s.l,s.end+s.half*.76),len=b-a;
    const at=(d,side,dh=0)=>[s.a.x+d*s.ux-side*s.uz,yard.deckHeight(s,d)+dh,s.a.z+d*s.uz+side*s.ux];
    const n=Math.max(1,Math.ceil(len/147)),w=s.half,stairs=Math.abs(s.b.h-s.a.h)>68;
    for(let i=0;i<n;i++){
      const d=a+len*i/n,e=a+len*(i+1)/n;
      face(floor,[at(d,-w),at(d,w),at(e,w),at(e,-w)]);
      if(stairs)for(let k=0;k<3;k++){
        const v=d+(e-d)*(k+.18)/3;
        face(coping,[at(v,-w+9,1.7),at(v,w-9,1.7),at(v+6,w-9,1.7),at(v+6,-w+9,1.7)]);
      }
      for(const sign of [-1,1]){
        const edge=w*sign;
        face(fence,[at(d,edge,0),at(e,edge,0),at(e,edge,-53),at(d,edge,-53)]);
        bar(rim,at(d,edge,-15),at(e,edge,-15),11,12);
        railing(at(d,sign*(w-9)),at(e,sign*(w-9)),i);
      }
    }
    // Real open spans below the carriageway: segmented stone arches or a braced steel truss.
    const piers=Math.max(1,Math.ceil(len/(royal?720:545)));
    for(let j=0;j<piers;j++){
      const start=a+len*j/piers,end=a+len*(j+1)/piers;
      if(end-start<140)continue;
      for(const side of [-1,1]){
        const z=side*(w-16);
        for(let i=0;i<10;i++){
          const u=i/10,t=(i+1)/10,ha=-388+325*Math.sin(u*Math.PI)**.72,hb=-388+325*Math.sin(t*Math.PI)**.72;
          const d=start+(end-start)*u,e=start+(end-start)*t;
          if(royal){
            face(coping,[at(d,z,-45),at(e,z,-45),at(e,z,hb),at(d,z,ha)]);
            bar(rim,at(d,z,ha),at(e,z,hb),15,14);
          }else if(i%2===0)bar(trim,at(d,z,-150),at(e,z,-48),15,18);
        }
        bar(fence,at(start,z,-45),at(start,z,royal?-920:-710),royal?70:49,royal?86:44);
        if(!royal)bar(trim,at(start,z,-152),at(end,z,-152),17,18);
      }
    }
  }
  geo.finish();
  const skyMat=royal?mat(0xa6afca,0,.98):mat(0x864a3c,.04,.93);
  if(!royal){
    skyMat.map=texture('furnace_crust','Diffuse');skyMat.emissiveMap=texture('furnace_crust','emit');
    skyMat.emissive.setHex(0xe66b31);skyMat.emissiveIntensity=.50;
    for(const tex of [skyMat.map,skyMat.emissiveMap])tex.repeat.set(27,27);
    const shale=texture('dark_rock','Diffuse');
    skyMat.onBeforeCompile=s=>{
      s.uniforms.shale={value:shale};
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 canyonXZ;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\ncanyonXZ=position.xy;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 canyonXZ;uniform sampler2D shale;')
        .replace('#include <map_fragment>',`#include <map_fragment>
          float channel=abs(sin(canyonXZ.x*.0008+canyonXZ.y*.00067+1.47*sin(canyonXZ.y*.00043)+.17*sin(canyonXZ.x*.0042)));
          float flow=1.-smoothstep(.18,.43,channel);
          vec3 cooled=texture2D(shale,vMapUv*.74).rgb;
          diffuseColor.rgb=mix(cooled*vec3(2.3,1.65,1.35)+vec3(.041,.022,.018),diffuseColor.rgb,flow);`)
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=flow;');
    };
  }
  const bed=own(new T.PlaneGeometry(bedWidth,bedWidth,royal?1:bedRows,royal?1:bedRows));
  if(!royal){
    const p=bed.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),d=Math.abs(Math.sin(x*.0008+y*.00067+1.47*Math.sin(y*.00043)+.17*Math.sin(x*.0042)));
      p.setZ(i,Math.pow(d,1.45)*(215+109*Math.sin(x*.0034+y*.0017)));
    }
    bed.computeVertexNormals();
  }
  const bottom=new T.Mesh(bed,skyMat);bottom.rotation.x=-Math.PI/2;
  const valley=royal&&yard.lowerWards?.length?witnessValley(T,terrain,scree):null;
  if(valley)root.add(valley.root);
  const retaining=royal?null:foundryRevetments(T,yard,scree.map,scree.map);
  if(retaining)root.add(retaining.root);
  bottom.position.set(terrain.origin.x,yard.bottom-(valley?255:0),terrain.origin.y/.58-5000);root.add(bottom);
  function follow(x,y,hw,hh,focusHeight,time,pixelsPerUnit){
    const changed=retaining?.update(pixelsPerUnit);
    if(valley){valley.update(time);return;}
    if(royal||!Number.isFinite(focusHeight))return;
    const [first,end]=visibleBedRows(bottom.position.z,yard.bottom,y,hh,focusHeight);
    bed.setDrawRange(first*bedRows*6,(end-first)*bedRows*6);
    return changed;
  }
  return {root,follow,cloisterStone,ready:Promise.all(pending),dispose(){retaining?.dispose();valley?.dispose();cloisterStone?.dispose();geo.dispose();assets.forEach(a=>a.dispose());root.clear();}};
}
