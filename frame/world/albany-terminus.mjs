import {masonry} from './batched-mesh.mjs';
import {platformCanopy,roofFinishes,stationMetalwork} from './albany-platform.mjs';
import {streetElevation} from './albany-facades.mjs';
import {dispatchGantry,passingLoop} from './albany-trackwork.mjs';
import {rainInLamplight} from './albany-lamplight.mjs';
import {createParcelMotor} from './albany-yard.mjs';
import {albanyWorkshop} from './albany-workshop.mjs';
import {terminusSound} from './albany-sound.mjs';
import {stationShift} from './albany-night-shift.mjs';

const D=.58,UP=Math.sqrt(1-D*D),TAU=Math.PI*2;
const bands=Array.from({length:8},(_,i)=>{
  const top=1-(512+i*64+2)/1024,bottom=top-60/1024;
  return [[.005,bottom],[.995,bottom],[.995,top],[.005,top]];
});
const timetable=[[.005,.504],[.995,.504],[.995,.995],[.005,.995]];
const asset=file=>new URL('../../assets/campaign/world/'+file+'.webp',import.meta.url).href;

export function createAlbanyTerminus(T,map,terrain,GLTFLoader){
  const room=map.room,root=new T.Group(),parts=masonry(T,root),materials=[],textures=[],geometry=[];
  const updates=[],loader=new T.TextureLoader(),footArt=window.PF.art;
  root.name='Albany Central Terminus';
  const mat=(c,r=.70,m=.16)=>{const q=new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,side:T.DoubleSide});materials.push(q);return q;};
  const lamp=c=>{const q=new T.MeshBasicMaterial({color:c,side:T.DoubleSide,toneMapped:false});materials.push(q);return q;};
  const stone=mat(0x696861,.88,.055),iron=mat(0x3a4348,.59,.66),black=mat(0x252b2d,.77,.41);
  const copper=mat(0x798c80,.52,.58),bronze=mat(0xa48763,.53,.60),roof=mat(0x4a555a,.61,.46);
  const glass=mat(0x829998,.34,.48),wood=mat(0x765744,.91,.06);
  const opal=mat(0x82958f,.32,.22),zinc=mat(0x626f75,.57,.48);
  const weather=stationMetalwork(T,[[copper,0x577e79],[bronze,0x6e674f],[iron,0x654f40]]);
  textures.push(weather);roofFinishes(zinc,opal,weather);
  const amber=lamp(0xffce91),mint=lamp(0xb2e5ce),ivory=lamp(0xffe6ac);
  const routes=[0xd97d67,0xe2ac6c,0x97bd6d,0x92bfad,0xd28ad8,0x67b9d9,0xd0718a].map(lamp);
  const ground=(x,z)=>terrain.height(x,z*D);
  const shift=stationShift(T,room,ground,GLTFLoader),sound=terminusSound(room);
  root.add(shift.root);
  const bar=(m,a,b,w,d=w,n=4)=>parts.bar(m,a,b,w,d,n);
  function box(m,x,h,z,w,t,d){
    const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,y=h+t;
    parts.face(m,[[a,h,e],[b,h,e],[b,y,e],[a,y,e]]);
    parts.face(m,[[b,h,c],[a,h,c],[a,y,c],[b,y,c]]);
    parts.face(m,[[a,h,c],[a,h,e],[a,y,e],[a,y,c]]);
    parts.face(m,[[b,h,e],[b,h,c],[b,y,c],[b,y,e]]);
    parts.face(m,[[a,y,e],[b,y,e],[b,y,c],[a,y,c]]);
  }
  const post=(m,x,h,z,width,height,sides=8)=>bar(m,[x,h,z],[x,h+height,z],width,width,sides);
  function panel(m,x,h,z,w,t,uv){
    parts.face(m,[[x-w/2,h,z],[x+w/2,h,z],[x+w/2,h+t,z],[x-w/2,h+t,z]],uv);
  }
  function mesh(geo,material,x,h,z){
    const object=new T.Mesh(geo,material);object.position.set(x,h,z);root.add(object);geometry.push(geo);return object;
  }
  let wall,streetFront,backStreet,passage,signs,splash,cloud,manifest,stopped=false;
  function footprint(p){
    const entry=manifest[p.art];
    if(!entry?.foot?.length)throw Error('Missing Albany building footprint '+p.art);
    const w=p.h*entry.w/entry.h;
    const pts=entry.foot[0].map(([u,v])=>[p.x+(u-.5)*w*(p.flip?-1:1),(p.y-(1-v)*p.h)/D]);
    // A counterclockwise x/z boundary gives consistent outward-facing walls.
    if(pts.reduce((a,[x,z],i)=>{const next=pts[(i+1)%pts.length];return a+x*next[1]-next[0]*z;},0)<0)pts.reverse();
    return pts;
  }
  function building(p){
    const pts=footprint(p),n=pts.length,x=pts.reduce((a,v)=>a+v[0],0)/n,z=pts.reduce((a,v)=>a+v[1],0)/n;
    const y=ground(x,z),height=p.h*(p.dim?.50:.64),scale=(k,h)=>pts.map(([a,b])=>[x+(a-x)*k,y+h,z+(b-z)*k]);
    function shell(m,h1,k1,h2,k2,textured=false){
      const lo=scale(k1,h1),hi=scale(k2,h2);
      for(let i=0;i<n;i++){
        const j=(i+1)%n,length=Math.hypot(lo[i][0]-lo[j][0],lo[i][2]-lo[j][2]);
        const tile=Math.max(1,Math.round(length/(p.h*.49)));
        parts.face(m,[lo[j],lo[i],hi[i],hi[j]],textured?[[0,0],[tile,0],[tile,1],[0,1]]:undefined);
      }
      return hi;
    }
    shell(stone,0,1,15,1);shell(black,15,1.009,21,1.009);
    shell(wall,20,.985,height,.985,true);
    const doorway=streetElevation(parts,p,room.spots,scale(.994,21),scale(.994,height),p.dim?backStreet:streetFront);
    for(let i=0;i<n;i++){
      const [px,pz]=pts[i];
      post(stone,px,y+12,pz,17,height-12);
      post(stone,px,y+3,pz,24,24);
    }
    shell(bronze,height,1.015,height+12,1.035);
    shell(stone,height+12,1.035,height+29,1.04);
    const eaves=scale(1.035,height+30),fold=scale(.78,height+97);
    // Run the ridge along the long axis of the original irregular footprint.
    // The lower apron and upper pans each drain to a real eave, including both hips.
    let xx=0,zz=0,xz=0;
    for(const [px,pz] of pts){xx+=(px-x)**2;zz+=(pz-z)**2;xz+=(px-x)*(pz-z);}
    const heading=.5*Math.atan2(2*xz,xx-zz),ux=Math.cos(heading),uz=Math.sin(heading);
    const along=fold.map(([px,,pz])=>(px-x)*ux+(pz-z)*uz);
    const west=.54*Math.min(...along),east=.54*Math.max(...along);
    const peak=k=>[x+k*ux,y+height+125,z+k*uz];
    const ridge=along.map(k=>peak(Math.max(west,Math.min(east,k))));
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=eaves[i],b=eaves[j],dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);
      // U follows the bay in individual sheet widths. V follows the fall of the roof.
      function pan(points){
        const uv=points.map(([px,ph,pz])=>[((px-a[0])*dx+(pz-a[2])*dz)/(len*72),
          Math.hypot(((pz-a[2])*dx-(px-a[0])*dz)/len,ph-a[1])/130]);
        parts.face(zinc,points,uv);
        // Fold each long side of a sheet up together. Clip the folds at the hip
        // instead of running a rectangular grid through the sloped roof corners.
        const across=uv.map(row=>row[0]),last=Math.max(...across)-.02;
        for(let u=Math.ceil(Math.min(...across)+.02);u<last;u++){
          const cuts=[];
          for(let k=0;k<points.length;k++){
            const next=(k+1)%points.length,start=across[k],end=across[next];
            if((start<=u)===(end<=u))continue;
            const t=(u-start)/(end-start);
            cuts.push(points[k].map((v,d)=>v+t*(points[next][d]-v)));
          }
          if(cuts.length!==2)continue;
          const [p0,p1]=cuts,tips=cuts.map(([sx,sy,sz])=>[sx,sy+3.8,sz]);
          for(const side of [-1,1]){
            const off=side*1.7/len;
            parts.face(roof,[[p0[0]+dx*off,p0[1],p0[2]+dz*off],[p1[0]+dx*off,p1[1],p1[2]+dz*off],tips[1],tips[0]]);
          }
        }
      }
      pan([b,a,fold[i],fold[j]]);
      const sameEnd=ridge[i][0]===ridge[j][0]&&ridge[i][2]===ridge[j][2];
      pan(sameEnd?[fold[j],fold[i],ridge[i]]:[fold[j],fold[i],ridge[i],ridge[j]]);
      bar(iron,a,b,9);bar(iron,a,fold[i],6);bar(iron,fold[i],ridge[i],6);
      bar(roof,fold[i],fold[j],7);
    }
    bar(roof,peak(west),peak(east),11,8);
    const active=!p.dim,kind=p.art,wide=kind==='b_sim';
    if(kind==='b_map'){
      const r=p.h*(active?.177:.115);
      post(iron,x,y+height+91,z,r*2.07,40,16);
      post(stone,x,y+height+127,z,r*1.94,23,16);
      dome(x,y+height+150,z,r,r*.89);spire(x,y+height+r*.89+148,z,r*.34);
    }else if(kind==='b_forge'){
      for(const j of [-1,1]){
        const px=x+j*p.h*.16,pz=z-p.h*.048;
        post(iron,px,y+height+90,pz,85,42,8);post(bronze,px,y+height+129,pz,65,9,8);
        post(stone,px,y+height+133,pz,52,p.h*(j<0?.34:.23));
        const t=y+height+133+p.h*(j<0?.34:.23);
        post(bronze,px,t-16,pz,59,18);post(black,px,t+2,pz,47,5);
        if(active)steamVents.push([px,t+12,pz]);
      }
    }else{
      const span=(wide?.58:.31)*p.h,w=wide?71:57;
      for(let i=0;i<3;i++){
        const px=x+span*(i-1)/3;
        box(iron,px,y+height+91,z,w+20,40,122);
        box(roof,px,y+height+128,z,w+12,6,116);
        for(const side of [-1,1]){
          parts.face(glass,[[px-w/2,y+height+134,z+54*side],[px+w/2,y+height+134,z+54*side],[px+w/2,y+height+177,z],[px-w/2,y+height+177,z]]);
          for(const dx of [-.49,0,.49])bar(bronze,[px+dx*w,y+height+134,z+54*side],[px+dx*w,y+height+177,z],5);
        }
      }
      if(!wide&&active)spire(x,y+height+133,z,136);
    }
    if(!active)return;
    const signH=y+height*({b_map:.53,b_sim:.63,b_archive:.55,b_forge:.69}[kind]);
    for(const dx of [-104,104]){
      bar(bronze,doorway(dx,signH+34,2),doorway(dx,signH+34,42),7);
      bar(iron,doorway(dx,signH+2,2),doorway(dx,signH+32,39),5);
    }
    parts.face(signs,[doorway(-118,signH,42),doorway(118,signH,42),doorway(118,signH+32,42),doorway(-118,signH+32,42)],
      bands[{b_sim:1,b_forge:2,b_map:3,b_archive:4}[kind]]);
    bar(bronze,doorway(-124,signH+33,42),doorway(124,signH+33,42),8);
    bar(amber,doorway(-60,signH-2,42),doorway(60,signH-2,42),3);
  }
  function dome(x,h,z,r,rise){
    const segments=20,slices=7;
    function pt(i,j){const a=TAU*i/segments,b=Math.PI*.5*j/slices;return [x+r*Math.cos(a)*Math.cos(b),h+rise*Math.sin(b),z+r*Math.sin(a)*Math.cos(b)];}
    for(let j=0;j<slices;j++)for(let i=0;i<segments;i++){
      parts.face(copper,[pt(i+1,j),pt(i,j),pt(i,j+1),pt(i+1,j+1)]);
      if(i%2===0)bar(bronze,pt(i,j),pt(i,j+1),5);
    }
  }
  function spire(x,h,z,s){
    post(iron,x,h,z,s*.20,s*.63);post(bronze,x,h+s*.62,z,s*.11,s*.41);
    bar(copper,[x,h+s,z],[x,h+s*1.65,z],s*.035,undefined,6);
  }
  const steamVents=[],clocks=[];
  function shelter(p){
    const x=p.x,z=(p.y-p.h*.13)/D,y=ground(x,z),central=x===4460;
    const width=central?535:p.h*.78,tall=central?344:265;
    platformCanopy({parts,bar,box,post,panel,iron,black,bronze,copper,wood,stone,opal,amber,signs,bands,timetable,central},width,tall,x,y,z);
    if(central){
      // The sorter collects the night mail at the west column, clear of the bench.
      const mailX=x-width*.451,mailZ=z-62;
      const oxblood=mat(0x794337,.63,.32);
      post(iron,mailX,y+12,mailZ,69,18,12);
      post(oxblood,mailX,y+29,mailZ,63,117,12);
      post(bronze,mailX,y+141,mailZ,71,8,12);
      post(oxblood,mailX,y+149,mailZ,62,13,12);
      post(bronze,mailX,y+162,mailZ,46,5,12);
      box(black,mailX,y+118,mailZ+31,38,7,4);
      box(bronze,mailX,y+124,mailZ+34,42,3,10);
      box(iron,mailX,y+48,mailZ+30,32,47,3);
      box(ivory,mailX,y+73,mailZ+33,18,10,2);
      // A bracket clock projects from the western end above the boarding side.
      const px=x-width*.49,pz=z+129,ph=y+tall+130;
      post(iron,px,y+tall-29,pz,19,158);
      bar(bronze,[px,y+tall+52,pz],[px,y+tall+99,pz-56],10);
      const clock=mesh(new T.CylinderGeometry(63,63,24,40),bronze,px,ph,pz);clock.rotation.x=Math.PI/2;
      panelClock(px,ph,pz+14,55);spire(px,ph+61,pz,28);
    }
  }
  function panelClock(x,h,z,r){
    const circle=mesh(new T.CircleGeometry(r,36),ivory,x,h,z);
    for(let i=0;i<12;i++){const a=TAU*i/12;bar(black,[x+Math.sin(a)*r*.77,h+Math.cos(a)*r*.77,z+2],[x+Math.sin(a)*r*.91,h+Math.cos(a)*r*.91,z+2],i%3?2:4);}
    for(const [l,w,rate] of [[r*.63,4,1],[r*.81,2,12]]){
      const hand=new T.BoxGeometry(w,l,3);hand.translate(0,l/2,0);
      const needle=mesh(hand,black,x,h,z+5);clocks.push({needle,rate});
    }
    circle.userData.ignoreActorDepth=true;
  }
  function kiosk(p){
    const x=p.x,z=(p.y-p.h*.085)/D,y=ground(x,z),w=p.h*.46,h=p.h*.42;
    box(iron,x,y,z,w,h,109);box(wood,x,y+h*.42,z+57,w+15,10,26);
    box(black,x,y+3,z,w+18,14,123);
    for(const dx of [-.32,0,.32]){
      const px=x+w*dx;
      panel(wood,px,y+24,z+55,w*.29,h*.24);
      bar(bronze,[px-w*.14,y+25,z+56],[px-w*.14,y+h*.34,z+56],4);
    }
    panel(signs,x,y+h*.50,z+56,w*.83,h*.40,timetable);
    for(const side of [-1,1])post(bronze,x+side*w*.49,y,z+56,12,h+8);
    box(copper,x,y+h,z,w*1.17,21,152);box(bronze,x,y+h+20,z,w*1.22,6,158);
    const bottom=[[x-w*.61,y+h+26,z-80],[x+w*.61,y+h+26,z-80],[x+w*.61,y+h+26,z+80],[x-w*.61,y+h+26,z+80]];
    const top=bottom.map(([px,ph,pz])=>[x+(px-x)*.53,ph+52,z+(pz-z)*.36]);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      parts.face(copper,[bottom[i],bottom[j],top[j],top[i]]);
      for(let seam=0;seam<4;seam++){
        const f=seam/4,tip=top[i].map((v,d)=>v+(top[j][d]-v)*f),edge=bottom[i].map((v,d)=>v+(bottom[j][d]-v)*f);
        bar(seam?iron:bronze,edge,tip,seam?3:5);
      }
    }
    parts.face(iron,top);post(bronze,x,y+h+78,z,17,16);post(amber,x,y+h+93,z,13,14);
    // The ticket awning projects just beyond the counter, on two brass stays.
    for(const side of [-1,1]){
      const px=x+side*w*.46;
      bar(bronze,[px,y+h*.67,z+57],[px,y+h-14,z+107],6);
      bar(black,[px,y+h+4,z+55],[px,y+h-14,z+109],8);
    }
    const left=x-w*.56,right=x+w*.56;
    parts.face(copper,[[left,y+h+5,z+54],[right,y+h+5,z+54],[right,y+h-14,z+109],[left,y+h-14,z+109]]);
    bar(bronze,[left,y+h-14,z+109],[right,y+h-14,z+109],7);
    panel(signs,x,y+h*.98,z+79,w*1.12,27,bands[7]);
    for(const dx of [-.31,0,.31])box(amber,x+w*dx,y+h-5,z+72,9,5,7);
  }
  function lamppost(p){
    const x=p.x,z=(p.y-12)/D,h=ground(x,z),height=p.h*.74;
    post(black,x,h,z,47,22);post(bronze,x,h+21,z,31,18);post(iron,x,h+38,z,19,46);
    post(bronze,x,h+81,z,24,7);post(iron,x,h+88,z,14,height-163);
    const top=h+height;
    post(bronze,x,top-77,z,28,12);post(iron,x,top-65,z,35,8,6);
    const corner=(i,r,py)=>[x+r*Math.cos(i*TAU/6),py,z+r*Math.sin(i*TAU/6)];
    for(let i=0;i<6;i++){
      const low=corner(i,16,top-58),high=corner(i,28,top-9);
      parts.face(i%3===0?ivory:amber,[low,corner(i+1,16,top-58),corner(i+1,28,top-9),high]);
      bar(iron,low,high,4);
      parts.face(iron,[corner(i,33,top-5),corner(i+1,33,top-5),corner(i+1,9,top+13),corner(i,9,top+13)]);
    }
    post(bronze,x,top-12,z,61,7,6);post(bronze,x,top+11,z,11,16,6);
    const wide=86,long=354;parts.face(splash,[[x-wide,h+4,z+long],[x+wide,h+4,z+long],[x+wide,h+4,z-95],[x-wide,h+4,z-95]],[[0,0],[1,0],[1,1],[0,1]]);
  }
  let packingBoards,canvasDuck;
  function crates(p){
    if(!packingBoards){
      const size=128,bytes=new Uint8Array(size*size*4);
      const lumber=[[136,118,94],[153,137,108],[118,106,87],[145,126,99]];
      for(let j=0;j<size;j++)for(let i=0;i<size;i++){
        const u=i/size,v=j/size,bay=j>>5,t=(j%32)/32;
        const bend=.042*Math.sin(TAU*u+bay)+.016*Math.sin(TAU*3*u-bay);
        const rings=Math.sin(TAU*(v+bend)*46+1.8*Math.sin(TAU*(v+bend)*17));
        const knot=Math.hypot((u-(bay%2?.73:.28))*4,(t-.48)*1.8);
        const grit=Math.sin((i*41+j*71)*12.371)*.5;
        const fiber=.89+.08*rings+.035*grit+.065*Math.sin(TAU*(v+bend*.53)*87);
        const end=knot<.72?1-(.72-knot)*(.34+.16*Math.cos(knot*31)):1;
        const bevel=j%32===0?.40:j%32===1?1.18:j%32===31?.73:1;
        const index=(j*size+i)*4;
        for(let c=0;c<3;c++)bytes[index+c]=lumber[bay][c]*fiber*end*bevel;
        bytes[index+3]=255;
      }
      const timber=new T.DataTexture(bytes,size,size,T.RGBAFormat);
      timber.wrapS=timber.wrapT=T.RepeatWrapping;timber.generateMipmaps=true;timber.anisotropy=3;
      timber.magFilter=T.LinearFilter;timber.minFilter=T.LinearMipmapLinearFilter;timber.colorSpace=T.SRGBColorSpace;timber.needsUpdate=true;
      textures.push(timber);packingBoards=mat(0xffffff,.88,.035);packingBoards.map=timber;
      canvasDuck=mat(0x666b58,.94,.02);
    }
    const x=p.x,z=(p.y-34)/D,h=ground(x,z),w=p.h*.46,dir=p.flip?-1:1;
    // Both feet of the pallet sit on the paving; the lid of the long case carries a smaller trunk.
    for(const dx of [-.62,.59])box(wood,x+dx*w,h,z,w*.16,9,w*.93);
    for(const dz of [-.31,0,.31])box(wood,x,h+8,z+dz*w,w*1.68,6,w*.26);
    const covered=Math.round(p.x/100)%3===1;
    const cases=[[-.32,.02,1,.78,.65,0],[.52,.04,.60,.62,.54,0],[-.37,-.016,.70,.55,.37,.65]];
    for(const [dx,dz,sw,sd,sh,lift] of cases){
      const px=x+dir*dx*w,pz=z+dz*w,base=h+14+lift*w,cw=w*sw,cd=w*sd,ch=w*sh;
      const l=px-cw/2,r=px+cw/2,b=pz-cd/2,f=pz+cd/2,top=base+ch;
      const off=(px*.013)%1;
      function boards(points,width,height){
        parts.face(packingBoards,points,[[off,0],[off+width/120,0],[off+width/120,height/96],[off,height/96]]);
      }
      boards([[l,base,f],[r,base,f],[r,top,f],[l,top,f]],cw,ch);
      boards([[r,base,b],[l,base,b],[l,top,b],[r,top,b]],cw,ch);
      boards([[r,base,f],[r,base,b],[r,top,b],[r,top,f]],cd,ch);
      boards([[l,base,b],[l,base,f],[l,top,f],[l,top,b]],cd,ch);
      boards([[l,top,f],[r,top,f],[r,top,b],[l,top,b]],cw,cd);
      if(lift&&covered){
        // Waxed cover hung over the front lip, with a heavier drop between the two straps.
        for(let i=0;i<6;i++){
          const cloth=(j,section)=>{
            const q=j/6,sag=6+3*Math.cos(q*TAU*2)+4*Math.sin(q*Math.PI);
            return [l-2+(cw+4)*q,section===2?top-sag:top+2.6,section===0?b+3:f+(section===2?2:0)];
          };
          for(let k=0;k<2;k++)parts.face(canvasDuck,[cloth(i,k),cloth(i+1,k),cloth(i+1,k+1),cloth(i,k+1)]);
        }
      }
      for(const side of [-1,1]){
        const strapX=px+side*cw*.345;
        box(iron,strapX,top+(lift&&covered?2.8:.5),pz,5.3,2,cd+1);
        box(iron,strapX,base+1,f+1,5.3,ch,2.8);
        box(bronze,strapX,top-ch*.34,f+3.1,7.8,6,3);
        const edge=px+side*(cw*.5-4);
        box(roof,edge,base+1,f,8,10,4);box(roof,edge,top-8,f,8,8,4);
      }
      if(sw===1)bar(wood,[l+8,base+5,f+3],[r-8,top-6,f+3],11,4);
      if(sw<1)box(black,px,top-ch*.36,f+2,cw*.23,4,4);
    }
  }
  function gateway(s){
    const x=s.x,z=(s.y-240)/D,y=ground(x,z),cy=y+368,r=255;
    for(let j=0;j<4;j++)box(j%2?stone:iron,x,y+j*12,z+23,811-j*37,12,365-j*40);
    for(const side of [-1,1]){
      const px=x+side*303;
      box(black,px,y+48,z,115,32,155);
      bar(iron,[px,y+81,z],[x+side*237,cy-101,z],89,117);
      bar(bronze,[px+side*25,y+82,z+65],[x+side*246,cy-99,z+56],12);
      for(let k=0;k<4;k++)box(copper,px,y+87+k*19,z+64,52,5,11);
      // Ceramic feed-throughs and copper bus bars tie both magnet yokes into the plinth.
      const coilX=px+side*27,coilZ=z-38;
      post(copper,coilX,y+76,coilZ,17,130);
      for(let i=0;i<5;i++)post(stone,coilX,y+93+i*19,coilZ,38,9,8);
      const socket=[x+side*272,cy-8,z-18],elbow=[coilX,y+223,coilZ];
      bar(bronze,[coilX,y+191,coilZ],elbow,13,13,6);bar(copper,elbow,socket,12,12,6);
    }
    const pt=(a,size,depth)=>[x+Math.cos(a)*size,cy+Math.sin(a)*size/UP,z+depth];
    const segments=56;
    for(let i=0;i<segments;i++){
      const a=i*TAU/segments,b=(i+1)*TAU/segments;
      parts.face(i%7===0?bronze:iron,[pt(a,r+26,30),pt(b,r+26,30),pt(b,r-2,30),pt(a,r-2,30)]);
      parts.face(black,[pt(a,r+26,-38),pt(b,r+26,-38),pt(b,r+26,30),pt(a,r+26,30)]);
      parts.face(bronze,[pt(a,r-2,30),pt(b,r-2,30),pt(b,r-2,-38),pt(a,r-2,-38)]);
      bar(mint,pt(a,r-8,11),pt(b,r-8,11),4);
      if(i%8===0){
        for(const angle of [a-.038,a+.038])bar(black,pt(angle,r-5,31),pt(angle,r+39,31),10,28);
        bar(bronze,pt(a,r-1,36),pt(a,r+39,36),16,15);
        bar(routes[(i/8)%7],pt(a,r+6,46),pt(a,r+24,46),6);
      }
    }
    const field=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{time:{value:0},passage:{value:passage}},
      vertexShader:`varying vec2 localUV;varying float sightline;
        void main(){localUV=uv*2.-1.;sightline=clamp((cameraPosition.x-modelMatrix[3].x)/1200.,-1.,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float time;uniform sampler2D passage;varying vec2 localUV;varying float sightline;
        void main(){vec2 p=localUV;float r=length(p);float a=atan(p.y,p.x),t=time*.19;
          vec2 q=p+vec2(.23*sin(p.y*3.6+t),.17*cos(p.x*4.-t));
          float haze=.5+.5*sin(q.x*5.-q.y*3.+2.3*sin(q.y*3.+q.x+t));
          float fold=sin(q.x*8.+haze*3.+sin(q.y*6.-t)*.6);
          float silk=pow(max(0.,1.-abs(fold)),3.)*smoothstep(.08,.85,haze);
          float edge=smoothstep(.68,1.,r),rim=smoothstep(.93,.993,r);
          float glints=.55+.45*sin(a*5.-t+1.5*sin(3.*a+t));
          vec2 viewUV=.5+p*.462+vec2(sightline*.021,.0)*(1.-edge);
          viewUV+=.0022*vec2(sin(19.*p.y+t),cos(14.*p.x-t))*(.2+edge);
          vec3 col=texture2D(passage,viewUV).rgb*vec3(.95,1.10,1.13);
          col+=vec3(.012,.040,.038)*silk+vec3(.013,.073,.063)*edge*glints+vec3(.28,.56,.38)*rim;
          gl_FragColor=vec4(col,.995);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
    materials.push(field);const veil=mesh(new T.CircleGeometry(r-12,64),field,x,cy,z-2);veil.name='Transit aperture';veil.scale.y=1/UP;
    updates.push(t=>{field.uniforms.time.value=t;});
  }
  function railways(){
    const z=2000/D,min=-1200,max=14900;
    for(const v of [-1,1])for(let x=min;x<max;x+=420){
      const z0=z+v*92;bar(iron,[x,ground(x,z0)+2,z0],[x+420,ground(x+420,z0)+2,z0],15,4);
      bar(bronze,[x,ground(x,z0)+5,z0],[x+420,ground(x+420,z0)+5,z0],5,3);
    }
    for(const [x,next] of [[700,2400],[2400,3700],[3700,5150],[5150,6450],[6450,8860],[8860,10980],[10980,13600]]){
      const streetZ=1888/D,h=492,n=12;
      for(const k of [-1,1]){
        const offset=45*k;
        for(let i=0;i<n;i++){
          const pt=a=>[x+(next-x)*a,h-46*4*a*(1-a),streetZ+offset];
          bar(black,pt(i/n),pt((i+1)/n),3);
          if(i%3===0){const p=pt(i/n);bar(iron,[p[0],h-64,p[2]],p,2);}
        }
        bar(iron,[x,h-64,streetZ+offset],[next,h-64,streetZ+offset],3);
      }
      const pz=1820/D;post(iron,x,ground(x,pz),pz,13,h+8);
      bar(iron,[x,h+1,pz],[x,h+1,streetZ+51],9);
      bar(iron,[x,h-73,pz],[x,h+1,streetZ+32],6);
    }
    for(const [x1,y1,x2,y2,side] of room.curbs){
      const n=Math.ceil(Math.hypot(x2-x1,(y2-y1)/D)/118),vertical=x1===x2;
      for(let i=0;i<n;i++){
        const t=(i+.5)/n,x=x1+(x2-x1)*t,sz=(y1+(y2-y1)*t)/D;
        box(stone,x,ground(x,sz)+1,sz,vertical?19:Math.abs(x2-x1)/n-3,7,vertical?Math.abs(y2-y1)/D/n-3:17);
        if(i%4===1)box(black,x+(vertical?side*19:0),ground(x,sz)+3,sz+(vertical?0:side*17),vertical?17:38,2,vertical?39:16);
      }
    }
    const gy=385,rz=gy/D,h=180;
    for(let x=-900;x<15000;x+=590){
      const end=x+590;
      for(const side of [-1,1]){
        const sz=rz+side*78;
        box(black,x,h-15,sz,592,17,14);
        bar(iron,[x,h-100,sz],[end,h-100,sz],11);bar(iron,[x,h-94,sz],[x+295,h-13,sz],9);
        bar(iron,[x+295,h-13,sz],[end,h-94,sz],9);
        post(stone,x,h-178,sz,36,80);post(iron,x,h-99,sz,17,84);
      }
      box(roof,x,h-14,rz,592,14,168);
    }
    const tram=new T.Group();tram.name='Eastern line elevated tram';root.add(tram);
    const tramParts=masonry(T,tram);
    // Build the tram in its own spatial batch so it moves as a single vehicle.
    function coachFace(m,pts){tramParts.face(m,pts);}
    for(const cx of [-126,126]){
      const lo=cx-118,hi=cx+118;
      for(const side of [-1,1]){
        const tz=side*43;coachFace(copper,[[lo,19,tz],[hi,19,tz],[hi,105,tz],[lo,105,tz]]);
        coachFace(bronze,[[lo,29,tz+side],[hi,29,tz+side],[hi,34,tz+side],[lo,34,tz+side]]);
        for(let i=0;i<7;i++){
          const ax=lo+7+i*32;coachFace(amber,[[ax,64,tz+side],[ax+23,64,tz+side],[ax+23,94,tz+side],[ax,94,tz+side]]);
        }
        for(const px of [lo+33,hi-33])tramParts.bar(black,[px,15,tz-5],[px,15,tz+5],27,27,10);
      }
      coachFace(roof,[[lo,107,45],[hi,107,45],[hi,107,-45],[lo,107,-45]]);
      for(const ex of [lo,hi])coachFace(copper,[[ex,19,-43],[ex,19,43],[ex,105,43],[ex,105,-43]]);
    }
    tramParts.finish();auxiliary.push(tramParts);tram.position.set(3450,h,rz);
    updates.push(t=>{
      tram.position.x=-600+(t*108+4050)%15700;
      sound.update(typeof pl==='undefined'?null:pl,tram.position,t);
    });
  }
  const auxiliary=[];
  function eastSignal(){
    const x=room.roads[0].x,z=room.roads[0].y/D;
    for(const side of [-1,1]){
      const p=z+side*365,h=ground(x,p);
      box(stone,x,h,p,90,25,72);post(iron,x,h+25,p,21,258);
      box(black,x,h+208,p,56,81,39);box(mint,x,h+246,p+22,27,23,4);box(bronze,x,h+217,p+22,27,17,4);
      panel(signs,x,h+142,p+19,138,25,bands[5]);
    }
  }
  function atmosphere(){
    if(!steamVents.length)return;
    const n=steamVents.length*6,g=new T.PlaneGeometry(1,1);geometry.push(g);
    const m=new T.InstancedMesh(g,cloud,n);m.frustumCulled=false;m.userData.ignoreActorDepth=true;root.add(m);
    const temp=new T.Object3D();temp.rotation.x=-.47;
    updates.push(t=>{for(let i=0;i<n;i++){
      const v=steamVents[(i/6)|0],scale=v[3]||1,f=(i%6/6+t*.23)%1,size=(43+f*105)*scale;
      temp.position.set(v[0]+f*f*73*scale,v[1]+f*221*scale,v[2]+Math.sin(f*3+i)*8*scale);
      temp.scale.set(size,size*(.78+.18*Math.sin(i)),1);temp.updateMatrix();m.setMatrixAt(i,temp.matrix);
    }m.instanceMatrix.needsUpdate=true;});
  }
  function lightTexture(steam){
    const size=96,a=new Uint8Array(size*size*4);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const x=(i+.5)/size*2-1,v=(j+.5)/size,k=(j*size+i)*4;
      const noise=(Math.sin(i*3.13+j*1.90)+Math.cos(i*.33-j*1.8)+2)*.25;
      let alpha;
      if(steam){
        const y=v*2-1,r=Math.hypot(x,y);
        alpha=(1-Math.min(1,r))**1.45*(.53+noise*.25+.19*Math.sin(x*15+y*6));
      }else{
        const spread=.13+.40*(1-v),xw=x+.07*Math.sin(v*83);
        alpha=Math.exp(-xw*xw/(spread*spread))*Math.sin(Math.PI*v)**1.25*(.13+noise*.72);
      }
      a[k]=steam?177:255;a[k+1]=steam?190:177;a[k+2]=steam?193:89;a[k+3]=Math.max(0,Math.min(255,Math.round(alpha*255)));
    }
    const t=new T.DataTexture(a,size,size,T.RGBAFormat);t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;t.magFilter=t.minFilter=T.LinearFilter;textures.push(t);
    const q=new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:T.DoubleSide,opacity:steam?.26:.52,blending:steam?T.NormalBlending:T.AdditiveBlending});
    materials.push(q);return q;
  }
  function loadArt(name){
    return loader.loadAsync(asset('albany/'+name)).then(t=>{
      if(stopped)t.dispose();
      else{t.colorSpace=T.SRGBColorSpace;t.anisotropy=5;textures.push(t);}
      return t;
    });
  }
  const ready=Promise.all([loadArt('civic-frontage'),loadArt('station-enamel'),
    footArt.M?Promise.resolve(footArt.M):fetch(new URL('../../assets/frame/manifest.json',import.meta.url)).then(r=>r.json()),
    loadArt('terminus-facades'),loadArt('terminus-windows'),loadArt('transit-passage'),loadArt('parcel-motor'),shift.ready
  ]).then(([facade,enamel,footprints,elevations,windows,tunnel,motorSkin])=>{
    if(stopped)return;
    manifest=footprints;
    facade.wrapS=facade.wrapT=T.RepeatWrapping;
    passage=tunnel;
    streetFront=mat(0xe0ded6,.80,.05);streetFront.map=elevations;
    streetFront.emissive.set(0xffedce);streetFront.emissiveMap=windows;streetFront.emissiveIntensity=1.03;
    backStreet=streetFront.clone();backStreet.emissiveIntensity=.53;materials.push(backStreet);
    wall=mat(0xc9ccc7,.81,.11);wall.map=facade;wall.emissiveMap=facade;wall.emissive.set(0x746756);wall.emissiveIntensity=.26;
    signs=mat(0xffffff,.58,.22);signs.map=enamel;signs.emissiveMap=enamel;signs.emissive.set(0x9a8d71);signs.emissiveIntensity=.35;
    splash=lightTexture(false);cloud=lightTexture(true);
    for(const p of room.props){
      if(p.art.startsWith('b_'))building(p);
      else if(p.art==='p_tramstop')shelter(p);
      else if(p.art==='p_kiosk')kiosk(p);
      else if(p.art==='p_tea_kiosk'){
        if(shift.kiosk){
          const urn=shift.kiosk.localToWorld(new T.Vector3(.20,.053,.225));
          steamVents.push([urn.x,urn.y,urn.z,.43]);
        }else kiosk(p);
      }else if(p.art==='p_parcel_motor'){
        const motor=createParcelMotor(T,p,ground,motorSkin);
        root.add(motor.root);auxiliary.push(motor);updates.push(motor.update);
      }else if(p.art==='p_lamp')lamppost(p);
      else if(p.art==='p_crates')crates(p);
    }
    gateway(room.spots.find(s=>s.id==='portal_map'));railways();eastSignal();atmosphere();
    dispatchGantry({parts,bar,box,panel,iron,black,bronze,copper,opal,signs,stationSign:bands[0]},room.worldScene.gantry);
    passingLoop({parts,bar,box,iron,black,bronze,ground},room.worldScene.trackwork);
    const workshop=albanyWorkshop(T,{room,root,ground});auxiliary.push(workshop);updates.push(workshop.update);
    const rain=rainInLamplight(T,room,ground,root);auxiliary.push(rain);updates.push(rain.update);
    parts.finish();
    for(const m of root.children){
      if(m.material===splash){m.castShadow=false;m.receiveShadow=false;}
      if(m.material===opal)m.castShadow=false;
    }
    map.environmentArtReady=true;
  });
  return {root,ready,update(dt,t){
    for(const next of updates)next(t);
    shift.update(dt,typeof pl==='undefined'?null:pl);
    for(const {needle,rate} of clocks)needle.rotation.z=-(t*.003+1.86)*rate;
  },dispose(){
    stopped=true;map.environmentArtReady=false;sound.dispose();shift.dispose();
    parts.dispose();auxiliary.forEach(q=>q.dispose());geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
    root.clear();
  }};
}
