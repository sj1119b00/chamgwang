import {masonry} from './batched-mesh.mjs';

const D=.58,UP=Math.sqrt(1-D*D),TAU=Math.PI*2;
const bands=Array.from({length:8},(_,i)=>{
  const top=1-(512+i*64+2)/1024,bottom=top-60/1024;
  return [[.005,bottom],[.995,bottom],[.995,top],[.005,top]];
});
const timetable=[[.005,.504],[.995,.504],[.995,.995],[.005,.995]];
const asset=file=>new URL('../../assets/campaign/world/'+file+'.webp',import.meta.url).href;

export function createAlbanyTerminus(T,map,terrain){
  const room=map.room,root=new T.Group(),parts=masonry(T,root),materials=[],textures=[],geometry=[];
  const updates=[],loader=new T.TextureLoader(),footArt=window.PF.art;
  root.name='Albany Central Terminus';
  const mat=(c,r=.70,m=.16)=>{const q=new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,side:T.DoubleSide});materials.push(q);return q;};
  const lamp=c=>{const q=new T.MeshBasicMaterial({color:c,side:T.DoubleSide,toneMapped:false});materials.push(q);return q;};
  const stone=mat(0x8e8d81),iron=mat(0x3a4348,.59,.66),black=mat(0x252b2d,.77,.41);
  const copper=mat(0x798c80,.52,.58),bronze=mat(0xa48763,.53,.60),roof=mat(0x4a555a,.61,.46);
  const glass=mat(0x829998,.34,.48),wood=mat(0x765744,.91,.06);
  const amber=lamp(0xffce91),mint=lamp(0xb2e5ce),ivory=lamp(0xffe6ac);
  const routes=[0xd97d67,0xe2ac6c,0x97bd6d,0x92bfad,0xd28ad8,0x67b9d9,0xd0718a].map(lamp);
  const ground=(x,z)=>terrain.height(x,z*D);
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
  const streetFronts={};
  let wall,signs,splash,cloud,manifest,stopped=false;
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
    shell(stone,0,1,39,1);shell(black,39,1.015,50,1.015);
    shell(wall,50,.985,height,.985,true);
    // The original hand-painted doors, furnaces and stonework sit on their own
    // physical walls. The same footprint projection places each door by its NPC.
    const front=streetFronts[p.art],meta=manifest[p.art],levels=[scale(.994,23),scale(.994,height+1)];
    const originalUV=row=>row.map(([px,py,pz])=>[.5+(px-p.x)*(p.flip?-1:1)/(p.h*meta.w/meta.h),((py-y)*UP+p.y-pz*D)/p.h]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;if(pts[j][0]>=pts[i][0])continue;
      const row=[levels[0][j],levels[0][i],levels[1][i],levels[1][j]];
      parts.face(front,row,originalUV(row));
    }
    for(let i=0;i<n;i++){
      const [px,pz]=pts[i],q=pts[(i+1)%n],length=Math.hypot(q[0]-px,q[1]-pz);
      post(stone,px,y+20,pz,25,height-18);
      if(!p.dim&&length>390)for(let j=1,k=Math.max(2,Math.round(length/245));j<k;j++){
        const a=j/k;post(stone,px+(q[0]-px)*a,y+36,pz+(q[1]-pz)*a,18,height-25);
      }
    }
    shell(stone,height*.51,1.005,height*.51+11,1.015);
    shell(bronze,height,1.015,height+12,1.035);
    shell(stone,height+12,1.035,height+29,1.04);
    const cap=shell(roof,height+29,1.03,height+97,.82);parts.face(roof,cap.slice().reverse());
    const eaves=scale(1.033,height+31);
    const capSkin=cap.slice().reverse().map(([cx,h,cz])=>[cx,h+1.4,cz]);
    parts.face(front,capSkin,originalUV(capSkin));
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      const edgeSkin=[eaves[j],eaves[i],cap[i],cap[j]].map(([cx,h,cz])=>[cx,h+1.2,cz]);
      parts.face(front,edgeSkin,originalUV(edgeSkin));
      bar(bronze,eaves[i],eaves[j],7);bar(black,cap[i],cap[j],7);
      const count=Math.ceil(Math.hypot(cap[j][0]-cap[i][0],cap[j][2]-cap[i][2])/110);
      for(let a=0;a<count;a++){
        const k=a/count,edge=eaves[i].map((v,d)=>v+(eaves[j][d]-v)*k),ridge=cap[i].map((v,d)=>v+(cap[j][d]-v)*k);
        bar(iron,edge,ridge,4);
      }
    }
    const active=!p.dim,kind=p.art,wide=kind==='b_sim';
    if(kind==='b_map'){
      const r=p.h*(active?.177:.115);
      post(stone,x,y+height+77,z,r*1.88,47,16);
      dome(x,y+height+122,z,r,r*.89);spire(x,y+height+r*.89+120,z,r*.34);
    }else if(kind==='b_forge'){
      for(const j of [-1,1]){
        const px=x+j*p.h*.16,pz=z-p.h*.048;
        post(stone,px,y+height+84,pz,52,p.h*(j<0?.34:.23));
        const t=y+height+84+p.h*(j<0?.34:.23);
        post(bronze,px,t-16,pz,59,18);post(black,px,t+2,pz,47,5);
        if(active)steamVents.push([px,t+12,pz]);
      }
    }else{
      const span=(wide?.58:.31)*p.h,w=wide?71:57;
      for(let i=0;i<3;i++){
        const px=x+span*(i-1)/3;
        box(iron,px,y+height+89,z,w+12,17,111);
        for(const side of [-1,1]){
          parts.face(glass,[[px-w/2,y+height+106,z+54*side],[px+w/2,y+height+106,z+54*side],[px+w/2,y+height+155,z],[px-w/2,y+height+155,z]]);
          for(const dx of [-.49,0,.49])bar(bronze,[px+dx*w,y+height+106,z+54*side],[px+dx*w,y+height+155,z],5);
        }
      }
      if(!wide&&active)spire(x,y+height+116,z,136);
    }
    if(!active)return;
    const npc=room.spots.find(s=>s.art===({b_map:'npc_map',b_sim:'npc_sim',b_archive:'npc_archive',b_forge:'npc_forge'}[kind]));
    const doorX=npc.x,frontZ=(p.y-42)/D,doorH=y+height*.25;
    box(iron,doorX,doorH-14,frontZ-25,247,12,65);
    panel(signs,doorX,doorH,frontZ+9,221,30,bands[{b_sim:1,b_forge:2,b_map:3,b_archive:4}[kind]]);
    for(const dx of [-1,1]){box(bronze,doorX+dx*125,doorH-17,frontZ,14,37,16);box(amber,doorX+dx*125,doorH-8,frontZ+4,9,15,11);}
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
    const width=central?482:p.h*.77,tall=central?340:256;
    for(const side of [-1,1])for(const end of [-1,1]){
      const px=x+side*width*.45,pz=z+end*68;
      post(black,px,y,pz,19,tall);post(bronze,px,y+14,pz,24,15);
      bar(iron,[px,y+tall-56,pz],[px-side*51,y+tall,pz],7);
    }
    box(stone,x,y+2,z,width,10,181);box(wood,x,y+61,z-26,width*.65,10,32);
    for(const q of [-.27,.27])post(iron,x+q*width,y+10,z-26,10,51);
    for(const side of [-1,1]){
      const point=(px,k)=>[px,y+tall-22+68*Math.cos(k*Math.PI/2),z+side*112*Math.sin(k*Math.PI/2)];
      for(let j=0;j<4;j++){
        const a=j/4,b=(j+1)/4;
        parts.face(j===0?glass:copper,[point(x-width*.55,a),point(x+width*.55,a),point(x+width*.55,b),point(x-width*.55,b)]);
        for(let i=-4;i<=4;i++)bar(iron,point(x+i*width*.123,a),point(x+i*width*.123,b),5);
      }
      bar(bronze,[x-width*.55,y+tall-11,z+side*109],[x+width*.55,y+tall-11,z+side*109],10);
    }
    for(const px of [-.33,0,.33]){
      post(black,x+px*width,y+tall-56,z,6,72);
      post(amber,x+px*width,y+tall-72,z,27,16,8);
    }
    panel(signs,x,y+tall-30,z+111,width*.77,29,bands[central?0:5]);
    panel(signs,x-47,y+97,z-55,width*.56,105,timetable);
    if(central){
      const px=x-width*.46,pz=z-19,ph=y+tall+95;
      post(iron,px,y+tall,pz,28,100);
      const clock=mesh(new T.CylinderGeometry(56,56,17,36),bronze,px,ph,pz);clock.rotation.x=Math.PI/2;
      panelClock(px,ph,pz+11,52);spire(px,ph+54,pz,33);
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
    panel(signs,x,y+h*.50,z+56,w*.83,h*.40,timetable);
    for(const side of [-1,1])post(bronze,x+side*w*.49,y,z+56,12,h+8);
    box(copper,x,y+h,z,w*1.17,21,152);box(bronze,x,y+h+20,z,w*1.22,6,158);
    const bottom=[[x-w*.61,y+h+26,z-80],[x+w*.61,y+h+26,z-80],[x+w*.61,y+h+26,z+80],[x-w*.61,y+h+26,z+80]];
    const top=bottom.map(([px,ph,pz])=>[x+(px-x)*.53,ph+52,z+(pz-z)*.36]);
    for(let i=0;i<4;i++){const j=(i+1)%4;parts.face(copper,[bottom[i],bottom[j],top[j],top[i]]);bar(bronze,bottom[i],top[i],4);}
    parts.face(iron,top);post(bronze,x,y+h+78,z,17,16);post(amber,x,y+h+93,z,13,14);
    panel(signs,x,y+h*.98,z+79,w*1.12,27,bands[7]);
    for(const dx of [-.31,0,.31])box(amber,x+w*dx,y+h-5,z+72,9,5,7);
  }
  function lamppost(p){
    const x=p.x,z=(p.y-12)/D,h=ground(x,z),height=p.h*.74;
    post(black,x,h,z,47,22);post(bronze,x,h+21,z,31,18);post(iron,x,h+38,z,14,height-111);
    post(bronze,x,h+height-73,z,27,11);post(amber,x,h+height-63,z,37,52,6);
    for(let i=0;i<6;i++){const a=TAU*i/6;bar(black,[x+12*Math.cos(a),h+height-67,z+12*Math.sin(a)],[x+22*Math.cos(a),h+height-11,z+22*Math.sin(a)],4);}
    post(black,x,h+height-11,z,53,9,6);post(bronze,x,h+height-1,z,31,9,6);post(black,x,h+height+8,z,6,15);
    const wide=86,long=354;parts.face(splash,[[x-wide,h+4,z+long],[x+wide,h+4,z+long],[x+wide,h+4,z-95],[x-wide,h+4,z-95]],[[0,0],[1,0],[1,1],[0,1]]);
  }
  function crates(p){
    const x=p.x,z=(p.y-28)/D,h=ground(x,z),w=p.h*.46;
    for(const [dx,dz,k] of [[0,0,1],[-.6,-.19,.68],[.44,-.47,.72]]){
      const px=x+w*dx,pz=z+w*dz,t=w*k;box(wood,px,h,pz,t,t*.85,t*.81);
      for(const q of [-.37,.37])box(iron,px+q*t,h+t*.85,pz,5,3,t*.84);
      bar(bronze,[px-t*.47,h+4,pz+t*.41],[px+t*.47,h+t*.82,pz+t*.41],5);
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
    }
    const pt=(a,size,depth)=>[x+Math.cos(a)*size,cy+Math.sin(a)*size/UP,z+depth];
    const segments=56;
    for(let i=0;i<segments;i++){
      const a=i*TAU/segments,b=(i+1)*TAU/segments;
      parts.face(i%7===0?bronze:iron,[pt(a,r+26,30),pt(b,r+26,30),pt(b,r-2,30),pt(a,r-2,30)]);
      parts.face(black,[pt(a,r+26,-38),pt(b,r+26,-38),pt(b,r+26,30),pt(a,r+26,30)]);
      parts.face(bronze,[pt(a,r-2,30),pt(b,r-2,30),pt(b,r-2,-38),pt(a,r-2,-38)]);
      bar(mint,pt(a,r-8,11),pt(b,r-8,11),4);
      if(i%8===0){bar(bronze,pt(a,r-1,36),pt(a,r+39,36),16,15);bar(routes[(i/8)%7],pt(a,r+6,46),pt(a,r+24,46),6);}
    }
    const field=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{time:{value:0}},
      vertexShader:'varying vec2 localUV;void main(){localUV=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform float time;varying vec2 localUV;
        void main(){vec2 p=localUV;float r=length(p);float a=atan(p.y,p.x);float edge=pow(r,3.);
          float mist=.5+.5*sin(r*29.-time*1.4+1.4*sin(a*3.+time*.28));mist*=mist;
          vec3 col=mix(vec3(.055,.16,.17),vec3(.41,.86,.68),edge*.7+mist*.33);
          gl_FragColor=vec4(col,.49+edge*.30+mist*.12);}`});
    materials.push(field);const veil=mesh(new T.CircleGeometry(r-12,64),field,x,cy,z-2);veil.scale.y=1/UP;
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
    updates.push(t=>{tram.position.x=-600+(t*108+4050)%15700;});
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
      const v=steamVents[(i/6)|0],f=(i%6/6+t*.23)%1,size=43+f*105;
      temp.position.set(v[0]+f*f*73,v[1]+f*221,v[2]+Math.sin(f*3+i)*8);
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
  const ready=Promise.all([loader.loadAsync(asset('albany/civic-frontage')),loader.loadAsync(asset('albany/station-enamel')),
    footArt.M?Promise.resolve(footArt.M):fetch(new URL('../../assets/frame/manifest.json',import.meta.url)).then(r=>r.json()),
    loader.loadAsync(asset('materials/control_deck-Diffuse')),
    Promise.all(['b_sim','b_forge','b_map','b_archive'].map(async k=>[k,await loader.loadAsync(new URL('../../assets/frame/'+k+'.webp',import.meta.url).href)]))
  ]).then(([facade,enamel,footprints,cladding,buildings])=>{
    if(stopped){for(const t of [facade,enamel,cladding,...buildings.map(b=>b[1])])t.dispose();return;}
    manifest=footprints;
    for(const t of [facade,enamel]){t.colorSpace=T.SRGBColorSpace;t.anisotropy=5;textures.push(t);}
    facade.wrapS=facade.wrapT=T.RepeatWrapping;
    cladding.colorSpace=T.SRGBColorSpace;cladding.wrapS=cladding.wrapT=T.RepeatWrapping;textures.push(cladding);
    roof.map=cladding;roof.color.set(0xa0afb3);
    for(const [k,t] of buildings){
      t.colorSpace=T.SRGBColorSpace;t.anisotropy=5;textures.push(t);
      const m=mat(0xdbd9ce,.76,.13);m.map=t;m.alphaTest=.55;m.emissive.set(0xa08d71);m.emissiveMap=t;m.emissiveIntensity=.37;streetFronts[k]=m;
    }
    wall=mat(0xc9ccc7,.81,.11);wall.map=facade;wall.emissiveMap=facade;wall.emissive.set(0x746756);wall.emissiveIntensity=.26;
    signs=mat(0xffffff,.58,.22);signs.map=enamel;signs.emissiveMap=enamel;signs.emissive.set(0x9a8d71);signs.emissiveIntensity=.35;
    splash=lightTexture(false);cloud=lightTexture(true);
    for(const p of room.props){
      if(p.art.startsWith('b_'))building(p);
      else if(p.art==='p_tramstop')shelter(p);
      else if(p.art==='p_kiosk')kiosk(p);
      else if(p.art==='p_lamp')lamppost(p);
      else if(p.art==='p_crates')crates(p);
    }
    gateway(room.spots.find(s=>s.id==='portal_map'));railways();eastSignal();atmosphere();
    parts.finish();
    for(const m of root.children)if(m.material===splash){m.castShadow=false;m.receiveShadow=false;}
    map.environmentArtReady=true;
  });
  return {root,ready,update(dt,t){
    for(const next of updates)next(t);
    for(const {needle,rate} of clocks)needle.rotation.z=-(t*.003+1.86)*rate;
  },dispose(){
    stopped=true;map.environmentArtReady=false;
    parts.dispose();auxiliary.forEach(q=>q.dispose());geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
    root.clear();
  }};
}
