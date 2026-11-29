import {masonry} from './batched-mesh.mjs';

const D=.58,TAU=Math.PI*2;
export function createLostCityVillage(T,map,terrain){
  const room=map.room,market=room.no===5,root=new T.Group(),parts=masonry(T,root),moving=new T.Group();
  root.name=market?'No-wire courier quarter':'Square of empty chairs';root.add(moving);
  const mats=new Set(),textures=new Set(),geos=new Set(),actors=[],times=[];
  const mat=(c,rough=.75,metal=.29)=>{const m=new T.MeshStandardMaterial({color:c,roughness:rough,metalness:metal,side:T.DoubleSide});mats.add(m);return m;};
  const glow=c=>{const m=new T.MeshBasicMaterial({color:c,toneMapped:false,side:T.DoubleSide});mats.add(m);return m;};
  const iron=mat(market?0x4d5266:0x5a4a4d,.61,.63),sill=mat(market?0x7c8094:0xa09a8c,.72,.28);
  const black=mat(market?0x202337:0x362c33),brass=mat(0xa48a68,.57,.63),cyan=glow(market?0x71daee:0xe4be92);
  const pink=glow(market?0xda82e6:0xcd5777),amber=glow(0xffca8f),canvas=mat(market?0x6d416b:0xb29c8b,.95,.04);
  const ground=(x,z)=>terrain.height(x,z*D);
  const sideUV=(w,h)=>[[0,0],[w/500,0],[w/500,h/500],[0,h/500]],full=[[0,0],[1,0],[1,1],[0,1]];
  function front(m,x,y,z,w,h,uv=sideUV(w,h)){parts.face(m,[[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]],uv);}
  function block(m,x,y,z,w,h,d){
    const xa=x-w/2,xb=x+w/2,za=z-d/2,zb=z+d/2;
    front(m,x,y,zb,w,h);
    parts.face(m,[[xb,y,za],[xa,y,za],[xa,y+h,za],[xb,y+h,za]],sideUV(w,h));
    parts.face(m,[[xa,y,za],[xa,y,zb],[xa,y+h,zb],[xa,y+h,za]],sideUV(d,h));
    parts.face(m,[[xb,y,zb],[xb,y,za],[xb,y+h,za],[xb,y+h,zb]],sideUV(d,h));
    parts.face(m,[[xa,y+h,zb],[xb,y+h,zb],[xb,y+h,za],[xa,y+h,za]]);
  }
  const beam=(m,a,b,w,d=w,n=4)=>parts.bar(m,a,b,w,d,n);
  function post(m,x,y,z,w,h){beam(m,[x,y,z],[x,y+h,z],w,w,8);}
  function cable(m,a,b,sag,w){
    let last=a;for(let k=1;k<=10;k++){
      const t=k/10,q=a.map((val,i)=>val+(b[i]-val)*t);q[1]-=4*sag*t*(1-t);beam(m,last,q,w);last=q;
    }
  }
  function hoop(m,x,h,z,r,tilt=0,width=6){
    const n=44,p=a=>[x+r*Math.cos(a),h+r*Math.sin(a)*Math.cos(tilt),z+r*Math.sin(a)*Math.sin(tilt)];
    for(let j=0;j<n;j++)beam(m,p(TAU*j/n),p(TAU*(j+1)/n),width);
  }
  function movingMesh(g,m,x,h,z,parent=moving){
    const a=new T.Mesh(g,m);a.position.set(x,h,z);parent.add(a);geos.add(g);a.castShadow=a.receiveShadow=true;return a;
  }
  function roofFabric(x,y,z,w,d){
    const g=new T.PlaneGeometry(w,d,10,6);g.rotateX(-Math.PI/2);const a=g.attributes.position,rest=[];
    for(let i=0;i<a.count;i++){
      const u=a.getX(i)/w+.5,v=a.getZ(i)/d+.5;
      const h=-25*Math.sin(Math.PI*u)*(.5+.5*Math.sin(Math.PI*v))-v*17+2*Math.sin(19*u);
      a.setY(i,h);rest.push(h);
    }
    g.computeVertexNormals();movingMesh(g,canvas,x,y,z);times.push((dt,t)=>{
      for(let i=0;i<a.count;i++){
        const u=a.getX(i)/w+.5,v=a.getZ(i)/d+.5;
        a.setY(i,rest[i]+5*Math.sin(u*Math.PI)*Math.sin(t*2.4+u*6+v+x*.1));
      }a.needsUpdate=true;
    });
  }
  const loader=new T.TextureLoader();
  async function skin(file,emissive=false){
    const t=await loader.loadAsync(new URL('../../assets/campaign/world/'+file+'.webp',import.meta.url).href);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=5;textures.add(t);
    const m=mat(0xffffff,emissive?.49:.89,emissive?.30:.07);m.map=t;
    if(emissive){m.emissive.set(0xdfb5eb);m.emissiveMap=t;m.emissiveIntensity=.50;}
    return m;
  }
  let wall,portrait,stone,disposed=false;
  let seed=7433;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  function apartment(x,z,w,height,depth,faceAd){
    const h=ground(x,z),frontZ=z+depth/2;
    block(wall,x,h,z,w,height*.71,depth);block(wall,x-w*.038,h+height*.71,z,w*.88,height*.29,depth*.9);
    for(const k of [.24,.51,.72,.98]){
      const e=k>.72?.9:1;block(iron,x,h+height*k,z,w*e+14,10,depth*e+10);
    }
    for(const side of [-1,1]){
      post(iron,x+side*w*.43,h,frontZ+6,14,height*.88);
      block(side<0?pink:cyan,x+side*w*.43,h+height*.2,frontZ+13,4,height*.44,4);
    }
    for(let i=-1;i<=1;i++){block(black,x+i*w*.19,h+height,z,w*.115,26,depth*.22);block(sill,x+i*w*.19,h+height+25,z,w*.12,4,depth*.24);}
    if(faceAd){
      const ss=Math.min(w*.90,height*.69),bottom=h+height*.07;
      block(black,x,bottom-5,frontZ+10,ss+14,ss+12,14);
      front(portrait,x,bottom,frontZ+19,ss,ss,full);
    }else{
      block(iron,x,h+65,frontZ+10,w*.65,12,50);
      block(brass,x,h+54,frontZ+15,w*.62,5,58);
    }
  }
  function kiosk(x,z,size){
    const y=ground(x,z),w=size,d=size*.57;
    block(wall,x,y,z,w*.94,108,d*.81);block(sill,x,y+63,z+d*.535,w,12,d*.38);
    for(const s of [-1,1])for(const k of [-1,1]){
      post(iron,x+s*w*.48,y,z+k*d*.48,7,207);if(k===1)post(amber,x+w*.48*s,y+156,z+d*.48,10,14);
    }
    roofFabric(x,y+208,z,w*1.09,d*1.28);
    for(const i of [-1,0,1]){block(black,x+i*w*.23,y+79,z+d*.44,w*.15,20,23);block(i%2?pink:cyan,x+i*w*.23,y+100,z+d*.44,w*.13,2,18);}
  }
  function ruin(x,z,w,height,d){
    const h=ground(x,z),frontZ=z+d*.5;
    for(let i=0;i<4;i++){
      const bay=w*.25,px=x-w*.5+bay*(i+.5),level=height*(.45+rnd()*.5),xa=px-bay*.5,xb=px+bay*.5;
      parts.face(wall,[[xa,h,frontZ],[xb,h,frontZ],[xb,h+level*.91,frontZ],[px,h+level*(1.08+rnd()*.16),frontZ],[xa,h+level*.84,frontZ]],[[i*.25,0],[(i+1)*.25,0],[(i+1)*.25,level*.91/530],[(i+.5)*.25,level*1.12/530],[i*.25,level*.84/530]]);
      block(stone,px,h,z,bay*.95,level*.22,d*.87);
      for(let f=86;f<level;f+=102)block(stone,px,h+f,z,bay*.95,8,d*(.55+rnd()*.4));
      beam(brass,[xa,h,frontZ],[xa+4,h+level+40,frontZ-4],5);beam(iron,[xb,h+level*.7,frontZ],[xb+17,h+level+24,frontZ-9],3);
      if(i===0||i===3)parts.face(wall,[[px,h,z-d*.47],[px,h,z+d*.45],[px,h+level*.92,z+d*.45],[px,h+level*.61,z-d*.47]],sideUV(d,level));
    }
  }
  function chair(x,z,dir=1){
    const h=ground(x,z);block(brass,x,h+43,z,65,7,64);
    for(const s of [-1,1])for(const k of [-1,1])block(iron,x+s*25,h,z+k*24,6,k===dir?92:43,6);
    for(const f of [63,80])block(sill,x,h+f,z+dir*24,61,8,7);
  }
  function coppice(x,z,s){
    const y=ground(x,z);
    function fork(a,dx,dy,dz,len,width,depth){
      const b=[a[0]+dx*len,a[1]+dy*len,a[2]+dz*len];beam(black,a,b,width,width,6);
      if(depth&&width>5)beam(pink,[a[0]+3,a[1],a[2]+width*.45],[b[0],b[1],b[2]+width*.24],2.3,2.3,4);
      if(depth>0)for(const k of [-1,1])fork(b,dx*.44+k*(.43+rnd()*.49),.51+rnd()*.36,dz*.54+(rnd()-.5)*.99,len*.69,width*.64,depth-1);
    }
    fork([x,y,z],.12,1,.06,s*.28,s*.09,4);
  }
  function observationWheel(x,gy){
    const z=gy/D,h=ground(x,z),r=289,y=h+326,position=(a,d)=>[x+Math.cos(a)*r+Math.sin(a)*36,y+Math.sin(a)*r,z+d+Math.cos(a)*87];
    for(const d of [-20,20])for(let i=0;i<40;i++){
      if(i===33||i===34)continue;
      const a=i*TAU/40,b=(i+1)*TAU/40,pa=position(a,d),pb=position(b,d);
      beam(iron,pa,pb,11);if(i%2===0)beam(brass,pa,position(b,-d),4);
      if(i%4===0&&d===20){beam(iron,pa,[x,y,z-17],4);block(black,pa[0],pa[1]-33,pa[2],27,18,23);}
    }
    for(const u of [-1,1])for(const k of [-1,1])beam(iron,[x+u*165,h,z+k*63],[x,y,z+k*19],15);
  }
  function mail(x,z,west){
    const h=ground(x,z);block(iron,x,h,z,80,83,53);block(sill,x,h+83,z,95,7,63);
    block(black,x,h+59,z+28,55,11,4);block(west?cyan:pink,x,h+62,z+32,39,3,3);
    const display=movingMesh(new T.OctahedronGeometry(13),west?cyan:pink,x,h+116,z);actors.push({m:display,y:h+116});
  }
  function portal(x,gy){
    const z=gy/D,y=ground(x,z);block(stone,x,y,z,166,10,112);
    hoop(iron,x,y+112,z,98,-.07,10);hoop(market?cyan:pink,x,y+112,z+2,89,-.07,3);
  }
  function arrivalGate(p){
    const z=p.y/D,y=ground(p.x,z),along=Math.abs(p.dir[0])>=Math.abs(p.dir[1]);
    for(const s of [-1,1]){
      const x=p.x+(along?0:142*s),sz=z+(along?142*s:0);block(iron,x,y,sz,28,120,30);block(amber,x,y+116,sz,28,7,31);
      if(!market)block(stone,x,y,sz,47,19,49);
    }
  }
  function streets(){
    const pat=mat(market?0x9faebb:0xb3aaa1,market?.40:.88,market?.32:.03);
    pat.map=stone.map;
    for(const [roadIndex,row] of room.streets.entries()){
      const [ax,ay,bx,by,r]=row,az=ay/D,bz=by/D,dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
      if(!len)continue;
      const ux=dx/len,uz=dz/len,width=r*(roadIndex<3?1.02:.96),n=Math.ceil(len/82),point=(t,w,rise)=>{
        const x=ax+dx*t-uz*w,z=az+dz*t+ux*w;return [x,ground(x,z)+rise,z];
      };
      for(let k=0;k<n;k++){
        const t=k/n,next=(k+1)/n,pts=[point(t,-width,3),point(t,width,3),point(next,width,3),point(next,-width,3)];
        parts.face(pat,pts,pts.map(v=>[v[0]/495,v[2]/495]));
        for(const side of [-1,1]){
          const edge=side*(width+8),rim=side*(width+30);
          const q=[point(t,edge,5),point(t,rim,5),point(next,rim,5),point(next,edge,5)];
          parts.face(market?iron:stone,q,q.map(v=>[v[0]/375,v[2]/375]));
          if(k%6===2&&roadIndex%2===0){
            const a=point(t+.10/n,side*width,8),b=point(t+.73/n,side*width,8);
            beam(market?(side<0?pink:cyan):brass,a,b,3);
          }
          if(k%8===4&&(k+roadIndex)%2===(side<0?1:0)){
            const [x,y,z]=point(t,side*(width+45),0);post(iron,x,y,z,9,109);
            block(black,x,y+96,z,22,22,19);block(amber,x,y+113,z,23,8,21);
          }
        }
      }
    }
  }
  function crumbs(x,z,w,count){
    for(let i=0;i<count;i++){
      const a=rnd()*TAU,dist=w*(.28+.67*rnd()),px=x+Math.cos(a)*dist,pz=z+Math.sin(a)*dist,h=ground(px,pz);
      const len=8+23*rnd(),vx=Math.cos(a)*len,vz=Math.sin(a)*len;
      const points=[[px-vx,h+1,pz-vz],[px+vz*.5,h+1,pz-vx*.5],[px+vx,h+2,pz+vz],[px-vz*.5,h+1,pz+vx*.5]];
      const cap=[px+vx*.11,h+len*(.29+rnd()*.46),pz];
      for(let j=0;j<4;j++)parts.face(i%5?stone:iron,[points[j],points[(j+1)%4],cap]);
    }
  }
  function antenna(x,gy){
    const z=gy/D,y=ground(x,z),r=168,h=412;
    for(let i=0;i<14;i++){
      const a=TAU*i/14,b=TAU*(i+1)/14;
      const point=(angle,rad,level)=>[x+rad*Math.cos(angle),y+level,z+rad*Math.sin(angle)];
      parts.face(wall,[point(a,r*.79,0),point(b,r*.79,0),point(b,r*.79,h),point(a,r*.79,h)],[[i/9,0],[(i+1)/9,0],[(i+1)/9,.91],[i/9,.91]]);
      for(const [rr,hh,m] of [[r*.82,17,iron],[r*.98,262,iron],[r,275,pink],[r*.83,405,sill],[r*.46,489,cyan]])beam(m,point(a,rr,hh),point(b,rr,hh),hh===275?6:12);
      if(i%2===0)post(iron,x+r*.78*Math.cos(a),y+h-29,z+r*.78*Math.sin(a),11,136);
    }
    const q=movingMesh(new T.OctahedronGeometry(43),cyan,x,y+488,z);actors.push({m:q,y:y+488});
  }
  function brokenArcade(x,gy){
    const z=gy/D,base=ground(x,z),radius=168,height=154;
    for(const side of [-1,1]){block(stone,x+side*radius,base,z,70,height,85);block(sill,x+side*radius,base+height-12,z,87,18,91);}
    for(let i=0;i<16;i++){
      if(i===5||i===6)continue;
      const a=Math.PI*i/16,b=Math.PI*(i+1)/16;const p=(t,r,off)=>[x+Math.cos(t)*r,base+height+Math.sin(t)*r,z+off];
      parts.face(stone,[p(a,radius-13,38),p(a,radius+26,38),p(b,radius+26,38),p(b,radius-13,38)]);
      parts.face(stone,[p(a,radius+26,-32),p(b,radius+26,-32),p(b,radius+26,38),p(a,radius+26,38)]);
    }
    crumbs(x+130,z+41,176,23);
  }
  function buildMarket(){
    const s=room.sites;
    room.props.forEach((p,i)=>{
      const z=p.y/D,w=Math.max(82,p.h*(p.base ? .52 : .43)),d=Math.max(65,w*.58);
      if(i%4===2||p.h<340)kiosk(p.x,z,Math.max(205,w));
      else apartment(p.x,z,w,p.h*(i%3===1?.65:.82),d,i===0||i===7);
    });
    const I=s.I;apartment(I.x-510,(I.y-186)/D,417,555,204,true);
    kiosk(I.x+153,(I.y+312)/D,285);antenna(I.x-144,I.y-737);
    for(const [x,y,h] of [[-150,3750,720],[5020,3000,1000],[4650,1100,600],[1300,140,770],[-80,2240,670]])apartment(x,y/D,390,h,270,false);
    const A=s.A,B=s.B;mail(A.x,A.y/D,true);mail(B.x,B.y/D,false);
    for(const [p,next] of [[I,s.C],[s.A,s.D],[s.H,s.B],[s.D,s.S]]){
      const ax=p.x-204,az=(p.y-160)/D,bx=next.x+238,bz=(next.y-165)/D;
      const a=[ax,ground(ax,az)+264,az],b=[bx,ground(bx,bz)+288,bz];
      post(iron,ax,ground(ax,az),az,11,264);post(iron,bx,ground(bx,bz),bz,11,287);
      cable(black,a,b,74,5);cable(brass,[ax,a[1]-7,az-12],[bx,b[1]-7,bz-12],84,3);
    }
    for(const n of [s.I,s.S,s.H]){
      const pivot=new T.Group();moving.add(pivot);const geo=new T.SphereGeometry(1,8,6);
      movingMesh(geo,iron,0,0,0,pivot).scale.set(22,9,14);movingMesh(geo,pink,0,-3,11,pivot).scale.setScalar(5);
      for(const k of [-1,1])for(const j of [-1,1]){const rotor=movingMesh(new T.TorusGeometry(10,2,5,12),sill,k*23,5,j*16,pivot);rotor.rotation.x=Math.PI/2;}
      const x=n.x+240,z=n.y/D-270,y=ground(x,z)+240;
      times.push((dt,t)=>{pivot.position.set(x+99*Math.cos(t*.65),y+11*Math.sin(t*2),z+83*Math.sin(t*.65));pivot.rotation.y=-t*.65;});
    }
  }
  function buildMemorial(){
    const s=room.sites;
    room.props.forEach((p,i)=>{
      const z=p.y/D,w=p.h*.46;
      if(p.h<320)coppice(p.x,z,p.h*.86);else ruin(p.x,z,w,p.h*.77,w*.65);
    });
    observationWheel(s.I.x-478,s.I.y-251);brokenArcade(s.I.x-121,s.I.y+276);
    for(const p of room.props)crumbs(p.x,p.y/D,Math.max(82,p.h*.40),p.h>400?21:8);
    for(const [x,y] of [[570,3030],[1380,2880],[1740,1210],[2510,3060],[4370,2420],[5110,1210]])coppice(x,y/D,236+rnd()*100);
    for(const [x,y] of [[60,1950],[720,620],[2250,280],[5020,450],[5880,2170]])ruin(x,y/D,380,530+rnd()*220,248);
    for(let i=0;i<8;i++){
      const a=-.18*Math.PI+i*.18*Math.PI,x=s.C.x+Math.cos(a)*366,z=s.C.y/D+Math.sin(a)*274;chair(x,z,Math.sin(a)>0?1:-1);
    }
    const A=s.A,B=s.B,K=s.D;chair(A.x,A.y/D,-1);
    block(brass,A.x,ground(A.x,A.y/D)+52,A.y/D,36,22,30);block(pink,A.x,ground(A.x,A.y/D)+73,A.y/D,28,3,18);
    const bz=B.y/D,h=ground(B.x,bz);block(sill,B.x,h+57,bz,136,8,65);
    for(const q of [-1,1])block(iron,B.x+q*53,h,bz,8,57,45);
    for(const q of [-34,8,47]){const bowl=movingMesh(new T.SphereGeometry(1,12,8,0,TAU,Math.PI*.5,Math.PI*.5),brass,B.x+q,h+74,bz);bowl.scale.set(13,8,13);}
    const kz=K.y/D,kh=ground(K.x,kz);
    for(const f of [-1,1])post(iron,K.x+f*56,kh,kz,6,130);
    beam(brass,[K.x-65,kh+130,kz],[K.x+65,kh+130,kz],6);
    parts.face(canvas,[[K.x-29,kh+113,kz],[K.x-7,kh+126,kz],[K.x+6,kh+125,kz],[K.x+34,kh+100,kz],[K.x+27,kh+42,kz+8],[K.x-36,kh+52,kz+5]]);
  }
  const ready=Promise.all([skin(market?'darknet/tenements':'avon/civic-ruins',market),skin(market?'darknet/wet-plates':'avon/fractured-paving'),market?loader.loadAsync(new URL('../../assets/campaign/world/darknet/portrait.webp',import.meta.url).href):Promise.resolve(null)]).then(([walls,slabs,ad])=>{
    if(ad){ad.colorSpace=T.SRGBColorSpace;textures.add(ad);portrait=glow(0xe2ddff);portrait.map=ad;}
    if(disposed){for(const t of textures)t.dispose();for(const m of mats)m.dispose();return;}
    wall=walls;stone=slabs;streets();if(market)buildMarket();else buildMemorial();
    portal(room.sites.P.x,room.sites.P.y);room.roads.forEach(arrivalGate);
    if(room.returnGate)arrivalGate(room.returnGate);
    parts.finish();map.environmentArtReady=true;
  });
  return {root,ready,update(dt,t){for(const f of times)f(dt,t);for(const a of actors){a.m.rotation.y=t;a.m.position.y=a.y+4*Math.sin(t*2);}},
    dispose(){disposed=true;map.environmentArtReady=false;parts.dispose();geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());root.clear();}};
}


