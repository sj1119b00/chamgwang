// Lower cloisters hang from the original court polygons and viaduct piers. The
// surface and phase-bridge simulation never receives these decorative meshes.
const DEPTH=.58,STEP=1750;
const ink=0x29263c,basalt=0x454157,lead=0x595369,limestone=0xa9a0af,edge=0xcfc1bc,
  gilt=0xb09a70,bronze=0x827254,amethyst=0x935dd0,glass=0xbda0e7;

export function underCourt(T,map,terrain){
  const yard=terrain.galleries,phase=terrain.phaseBridge,root=new T.Group(),chunks=new Map(),colors=new Map();
  root.name='Lower witness cloisters';
  const mat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.82,metalness:.16,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float illumination;varying float lightInside;varying vec3 ashlar;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nlightInside=illumination;ashlar=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float lightInside;varying vec3 ashlar;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float course=abs(fract((ashlar.y+.8)/45.)-.5),row=floor((ashlar.y+.8)/45.);
        float grout=smoothstep(.461,.496,course);
        float joint=smoothstep(.477,.497,abs(fract((ashlar.x*.77+ashlar.z*.59+53.*mod(row,2.))/135.)-.5));
        float age=sin(ashlar.x*.014+ashlar.z*.017+1.6*sin(ashlar.y*.026));
        diffuseColor.rgb*=mix(.94+.035*age-.16*max(grout,joint),1.,step(.01,lightInside));`)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor*lightInside;');
  };
  const stats={facades:0,panes:0,viaductBays:0,halls:0,lowWalks:0},overhead=new Map();
  const ref=terrain.origin;
  function face(color,pts,lux=0){
    const [x,,z]=pts[0],key=Math.floor((x-ref.x)/STEP)+','+Math.floor((z-ref.y/DEPTH)/STEP);
    if(!chunks.has(key))chunks.set(key,{p:[],c:[],e:[]});
    const q=chunks.get(key);if(!colors.has(color))colors.set(color,new T.Color(color).toArray());
    const rgb=colors.get(color);
    // Two neighbouring courts may overlap in plan while standing at different heights.
    // Lower the projecting cornice below the lower walking surface at that position.
    for(const p of pts){const xy=p[0]+' '+p[2];if(!overhead.has(xy))overhead.set(xy,yard.level(p[0],p[2]*DEPTH)??Infinity);p[1]=Math.min(p[1],overhead.get(xy)-78);}
    for(let i=1;i<pts.length-1;i++)for(const j of [0,i,i+1]){q.p.push(...pts[j]);q.c.push(...rgb);q.e.push(lux);}
  }
  // u runs along a front, n points from its masonry into the air, y is relative to the deck.
  function facade(x,z,height,tx,tz,nx,nz){return (u,y,n)=>[x+u*tx+n*nx,height+y,z+u*tz+n*nz];}
  function reserved(x,z,r){
    if(!phase)return false;
    const a=phase.start,b=phase.end,dx=b.x-a.x,dz=(b.y-a.y)/DEPTH,xx=x-a.x,zz=z-a.y/DEPTH;
    const t=Math.max(0,Math.min(1,(xx*dx+zz*dz)/(dx*dx+dz*dz)));
    return Math.hypot(xx-t*dx,zz-t*dz)<phase.spec.width*.5+r+66||
      Math.abs(x-phase.vault.x)<phase.vault.rx+r+46&&Math.abs(z-phase.vault.y/DEPTH)<phase.vault.rz+r+46;
  }
  function block(F,l,r,lo,hi,back,front,color,cap=color){
    const a=F(l,lo,back),b=F(r,lo,back),c=F(r,lo,front),d=F(l,lo,front),A=F(l,hi,back),B=F(r,hi,back),C=F(r,hi,front),D=F(l,hi,front);
    face(color,[d,c,C,D]);face(color,[a,d,D,A]);face(color,[c,b,B,C]);face(cap,[D,C,B,A]);face(color,[A,B,b,a]);
  }
  // Two circular arcs meet at the apex. The spring remains vertical at either jamb.
  function profile(radius,base,spring,peak){
    const left=[[-radius,base]];
    for(let i=0;i<=6;i++){
      const a=Math.PI-i*Math.PI/18;
      left.push([radius*(1+2*Math.cos(a)),spring+(peak-spring)*Math.sin(a)/.8660254038]);
    }
    return left.concat(left.slice(0,-1).reverse().map(([x,y])=>[-x,y]));
  }
  function ring(F,c,base,spring,peak,r,thick,front,back,color){
    const outer=profile(r,base,spring,peak),inner=profile(r-thick,base,spring-3,peak-thick*1.41);
    for(let i=0;i<outer.length-1;i++){
      const p=(line,index,n)=>F(c+line[index][0],line[index][1],n);
      face(i===6||i===7?edge:color,[p(outer,i,front),p(outer,i+1,front),p(inner,i+1,front),p(inner,i,front)]);
      face(basalt,[p(inner,i,front),p(inner,i+1,front),p(inner,i+1,back),p(inner,i,back)]);
    }
  }
  function opening(F,c,base,spring,peak,r,n,color,lux){
    const boundary=profile(r,base,spring,peak),middle=F(c,(base+peak)*.5,n);
    for(let i=0;i<boundary.length;i++){
      const a=boundary[i],b=boundary[(i+1)%boundary.length];
      face(color,[middle,F(c+a[0],a[1],n),F(c+b[0],b[1],n)],lux);
    }
  }
  function windowPair(F,span,base,spring,peak,n){
    for(const side of [-1,1]){
      const center=side*span*.205,r=span*.124,head=peak-31,sill=base+28,shoulder=spring-14;
      opening(F,center,sill,shoulder,head,r,n,side<0?glass:amethyst,.71);
      ring(F,center,sill,shoulder,head,r+5,6,n+4,n,lead);
      block(F,center-2,center+2,sill,head-11,n+3,n+7,bronze);
      block(F,center-r+4,center+r-4,sill+(shoulder-sill)*.50,sill+(shoulder-sill)*.50+4,n+4,n+7,bronze);
    }
    stats.panes+=2;
  }
  function buttress(F,u,base,top,w,n){
    const profile=[[base,w*1.42,n+70],[base+42,w*1.42,n+70],[base+63,w*1.13,n+48],
      [top-164,w*.84,n+34],[top-137,w*.96,n+38],[top-124,w*.79,n+21],[top,w*.61,n+12]];
    for(let i=0;i<profile.length-1;i++){
      const [y0,r0,d0]=profile[i],[y1,r1,d1]=profile[i+1];
      const a=F(u-r0,y0,d0),b=F(u+r0,y0,d0),c=F(u+r1,y1,d1),d=F(u-r1,y1,d1),color=i===1||i===4?bronze:i%2?limestone:lead;
      face(color,[a,b,c,d]);face(basalt,[a,d,F(u-r1,y1,n-31),F(u-r0,y0,n-31)]);face(color,[b,F(u+r0,y0,n-31),F(u+r1,y1,n-31),c]);
    }
    block(F,u-w*.80,u+w*.80,top-9,top+1,n-19,n+24,limestone,edge);
  }
  function bay(F,width,seed){
    const r=width*.44,base=-548-(seed%3)*22,spring=-287,peak=-127;
    opening(F,0,base,spring,peak,r+2,7,ink,0);
    ring(F,0,base,spring,peak,r+9,13,47,6,limestone);
    ring(F,0,base+5,spring-10,peak-23,r-8,7,29,7,gilt);
    windowPair(F,r*1.63,base+25,spring-19,peak-44,10);
    block(F,-width*.5,width*.5,base-28,base-14,-21,53,basalt,limestone);
    block(F,-width*.5,width*.5,base-14,base-7,-13,61,gilt);
    buttress(F,-width*.48,Math.max(base-393,-1030),-101,20,36);
    const deep=base-400;
    opening(F,0,deep,deep+157,base-53,r*.68,-14,ink,0);
    ring(F,0,deep,deep+157,base-53,r*.70,11,8,-18,lead);
    if(seed%3!==1)windowPair(F,r*1.14,deep+12,deep+151,base-73,-11);
    stats.facades++;
  }
  const halls=new Set(['O','W','T','A','B','C','M','K','G']);
  const lowerRoutes=new Set(['O/W','O/approach','A/M','B/K','C/G','X/C']);
  function chapel(F,width){
    const span=Math.min(260,width*.83),rw=span*.5,seat=-805,roof=-569,depth=305;
    block(F,-rw-9,rw+9,seat-35,seat-18,10,depth+22,basalt,limestone);
    block(F,-rw,rw,seat-17,roof,13,depth,lead);
    const left=F(-rw-8,roof-2,4),right=F(rw+8,roof-2,4),lf=F(-rw-8,roof-52,depth+14),rf=F(rw+8,roof-52,depth+14),ridge=F(0,roof+63,4),end=F(0,roof+9,depth+14);
    face(basalt,[left,ridge,end,lf]);face(lead,[ridge,right,rf,end]);face(limestone,[lf,end,rf]);
    const front=(u,y,n)=>F(u,y,n+depth);
    opening(front,0,seat-4,seat+97,roof-10,rw*.74,1,ink,0);
    ring(front,0,seat-4,seat+97,roof-10,rw*.79,11,15,3,limestone);
    windowPair(front,rw*1.22,seat+10,seat+89,roof-24,5);
    for(const side of [-1,1])buttress(front,side*(rw-4),seat-81,roof-32,13,2);
    stats.halls++;
  }
  for(const p of yard.decks){
    if(p.id==='arena')continue;
    let added=false;
    for(let i=0;i<p.polygon.length;i++){
      const a=p.polygon[i],b=p.polygon[(i+1)%p.polygon.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),tx=dx/l,tz=dz/l,nx=tz,nz=-tx;
      // The fixed south-facing gameplay camera cannot see a north wall through the
      // full-depth central rock core. Keep the east, west and visible front returns.
      if(nz<-.28)continue;
      const count=Math.max(1,Math.floor(l/236)),width=l/count;
      for(let j=0;j<count;j++){
        const u=(j+.5)/count,x=p.x+a[0]+dx*u,z=p.z+a[1]+dz*u;
        if(reserved(x,z,width*.53+85))continue;
        const F=facade(x,z,p.h,tx,tz,nx,nz);bay(F,width,i*3+j);
        // A single projecting gabled hall gives each landing a lower roofline.
        if(halls.has(p.id)&&!added&&nz>.42&&!reserved(x+nx*160,z+nz*160,width*.5+230)){
          chapel(F,width);added=true;
        }
      }
    }
  }
  for(const s of yard.spans){
    const from=Math.max(0,s.start-s.half*.76),to=Math.min(s.l,s.end+s.half*.76),length=to-from,count=Math.max(1,Math.ceil(length/720)),step=length/count;
    if(step<265)continue;
    for(let i=0;i<count;i++){
      const d=from+(i+.5)*step,x=s.a.x+s.ux*d,z=s.a.z+s.uz*d;
      if(reserved(x,z,step/2+s.half+120))continue;
      const height=yard.deckHeight(s,d),side=s.ux>=0?1:-1,nx=-s.uz*side,nz=s.ux*side;
      const F=facade(x+nx*(s.half+7),z+nz*(s.half+7),height,s.ux,s.uz,nx,nz),r=step*.485;
      ring(F,0,-779,-565,-268,r,25,27,-32,lead);
      ring(F,0,-775,-575,-301,r-27,9,16,-22,gilt);
      buttress(F,-step*.5,-984,-123,22,13);
      block(F,-step*.5-21,-step*.5+21,-524,-369,-31,33,basalt,limestone);
      stats.viaductBays++;
    }
    // An older service level curves between selected abutments. Its outer apron
    // is visible through the open viaduct arches; the two ends enter the rock.
    if(!lowerRoutes.has(s.a.id+'/'+s.b.id)||length<470)continue;
    const begin=Math.max(0,s.start-62),finish=Math.min(s.l,s.end+62),div=Math.ceil((finish-begin)/168),side=s.ux>=0?1:-1;
    const nx=-s.uz*side,nz=s.ux*side;
    function ledge(t,n=0,h=0){
      const d=begin+(finish-begin)*t,bow=Math.sin(Math.PI*t),out=bow*(s.half+330)+n;
      return [s.a.x+s.ux*d+nx*out,yard.deckHeight(s,d)-845-bow*61+h,s.a.z+s.uz*d+nz*out];
    }
    if(Array.from({length:div+1},(_,i)=>ledge(i/div)).some(([x,,z])=>reserved(x,z,153)))continue;
    for(let i=0;i<div;i++){
      const u=i/div,v=(i+1)/div,a=ledge(u),b=ledge(v);
      face(limestone,[ledge(u,-72),ledge(u,72),ledge(v,72),ledge(v,-72)]);
      for(const j of [-72,72]){
        face(basalt,[ledge(u,j),ledge(v,j),ledge(v,j,-39),ledge(u,j,-39)]);
        face(gilt,[ledge(u,j,-7),ledge(v,j,-7),ledge(v,j,-11),ledge(u,j,-11)]);
        face(bronze,[ledge(u,j,39),ledge(v,j,39),ledge(v,j,44),ledge(u,j,44)]);
      }
      const dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz),F=facade(a[0],a[2],a[1],dx/l,dz/l,nx,nz);
      for(const j of [-72,72]){block(F,-6,6,0,45,j-7,j+7,edge);block(F,-9,9,38,47,j-9,j+9,gilt);}
      if(i%3===1){buttress(F,0,-343,-43,17,42);}
    }
    stats.lowWalks++;
  }
  const geometries=[];
  for(const [key,q] of chunks){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(q.p,3));g.setAttribute('color',new T.Float32BufferAttribute(q.c,3));
    g.setAttribute('illumination',new T.Float32BufferAttribute(q.e,1));g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();
    const m=new T.Mesh(g,mat);m.name='Cloister '+key;m.castShadow=m.receiveShadow=true;root.add(m);geometries.push(g);
  }
  chunks.clear();overhead.clear();root.userData.bays=stats;
  return {root,update(){},dispose(){for(const g of geometries)g.dispose();geometries.length=0;mat.dispose();root.clear();}};
}
