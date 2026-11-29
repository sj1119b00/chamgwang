// Inhabited rock terraces at the bottom of the witness gorge. Local X follows
// the frontage and Z runs across the quay. Each precinct has its own bounds.
const D=.58,TAU=Math.PI*2;
const ink=0x494553,shadow=0x655e6c,limestone=0xb8a998,pale=0xd3c4af,cap=0xc5aa78,
  slate=0x575b78,metal=0x878492,plum=0x775f77,glass=0x8179ac,light=0xf1cf99;
const plans={
  quay:{outline:[[-690,-270],[-260,-383],[522,-318],[673,-110],[650,234],[362,330],[-472,364],[-728,138]],
    row:[[-470,-73,231,202,190,0],[-192,-113,245,240,246,1],[100,-97,247,203,210,0],[421,-94,215,190,188,2]],
    garden:[[-585,185],[-286,214],[270,203]],tower:[493,118,66,315]},
  close:{outline:[[-530,-404],[94,-440],[554,-299],[642,38],[528,351],[240,441],[-301,388],[-573,151]],
    row:[[-354,-121,205,276,232,1],[-86,-234,254,207,252,0],[209,-191,243,232,204,2],[369,74,204,231,194,0]],
    garden:[[-401,174],[-186,226],[62,179]],tower:[-42,70,111,218]},
  lantern:{outline:[[-581,-236],[-343,-391],[191,-429],[508,-218],[567,190],[239,389],[-379,322],[-646,89]],
    row:[[-374,-89,202,234,214,2],[-147,-181,194,190,170,0],[292,-79,223,213,241,1]],
    garden:[[-368,171],[257,184]],tower:[24,20,129,330]}
};

function precinct(T,ward,bottom){
  const positions=[],colors=[],glow=[],surfaces=[],uv=[],indices=[],palette=new Map(),stone=ward.stone==='pale'?limestone:0xa6968d;
  const {outline,row,garden,tower}=plans[ward.plan];
  function face(points,tint,lux=0){
    if(!palette.has(tint))palette.set(tint,new T.Color(tint).toArray());
    const first=positions.length/3;
    const [a,b,c]=points,dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const nx=Math.abs(dy*(c[2]-a[2])-dz*(c[1]-a[1])),ny=Math.abs(dz*(c[0]-a[0])-dx*(c[2]-a[2])),nz=Math.abs(dx*(c[1]-a[1])-dy*(c[0]-a[0]));
    const horizontal=ny>=Math.max(nx,nz);
    const surface=lux||tint===cap?0:tint===slate||tint===plum||tint===metal?2:[pale,limestone,stone,shadow,0x928a91].includes(tint)?1:0;
    for(const p of points){
      positions.push(...p);colors.push(...palette.get(tint));glow.push(lux);surfaces.push(surface);
      uv.push(horizontal||nz>=nx?p[0]:p[2],horizontal?p[2]:p[1]);
    }
    for(let i=1;i<points.length-1;i++)indices.push(first,first+i,first+i+1);
  }
  // Upper plans are ordered clockwise when seen from below. Top faces are reversed.
  function shell(rings,tints,top){
    for(let k=1;k<rings.length;k++)for(let i=0;i<rings[k].length;i++){
      const j=(i+1)%rings[k].length;
      face([rings[k-1][j],rings[k-1][i],rings[k][i],rings[k][j]],tints[(k-1)%tints.length]);
    }
    face(rings.at(-1).slice().reverse(),top);
  }
  function box(x,z,w,d,lo,hi,wall,lid=wall){
    const ring=y=>[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]];
    shell([ring(lo),ring(hi)],[wall],lid);
  }
  const shore=(y,s,offset)=>outline.map(([x,z],i)=>[x*s+offset*Math.sin(i*2.1),y,z*s+offset*Math.cos(i*1.7)]);
  shell([shore(bottom-15,1.16,39),shore(-145,1.04,20),shore(-77,1.012,8),shore(-66,.99,0),shore(-50,1,0),
    shore(-10,1,0),shore(-6,1.008,0),shore(0,1.003,0)],[0x74717c,0x8d8991,shadow,stone,0x928a91,cap,stone],stone);
  // Limestone quay with an inlaid alignment strip and down-stairs to the water table.
  box(0,152,857,113,.2,2.2,pale);
  for(const z of [106,193])box(0,z,865,3,2.2,3.5,cap);
  for(let i=0;i<8;i++)box(-170,266+i*14,117,14,-96,-i*9,stone,pale);

  function lancet(x,z,sill,w,h){
    const s=sill+h*.65;
    face([[x-w*.5,sill,z],[x-w*.5,s,z],[x,sill+h,z],[x+w*.5,s,z],[x+w*.5,sill,z]],shadow);
    face([[x-w*.34,sill+4,z+.8],[x-w*.34,s,z+.8],[x,sill+h*.89,z+.8],[x+w*.34,s,z+.8],[x+w*.34,sill+4,z+.8]],glass,.20);
    face([[x-1.7,sill+4,z+1],[x-1.7,s+3,z+1],[x+1.7,s+3,z+1],[x+1.7,sill+4,z+1]],cap);
  }
  function roof(x,z,w,d,eave,rise,tint){
    const a=[x-w/2,eave,z-d/2],b=[x+w/2,eave,z-d/2],c=[x+w/2,eave,z+d/2],e=[x-w/2,eave,z+d/2];
    const l=[x-w*.31,eave+rise,z],r=[x+w*.31,eave+rise,z];
    face([a,l,r,b],tint);face([b,r,c],metal);face([c,r,l,e],tint);face([e,l,a],shadow);
    box(x,z,w*.64,5,eave+rise-2,eave+rise+3,cap);
  }
  function drum(x,z,n,levels,tints,top){
    shell(levels.map(([y,r])=>Array.from({length:n},(_,i)=>{const a=(i+.5)*TAU/n;return [x+r*Math.cos(a),y,z+r*Math.sin(a)];})),tints,top);
  }
  for(const [x,z,w,d,h,style] of row){
    box(x,z,w+16,d+13,0,13,shadow,pale);box(x,z,w,d,13,h,stone);
    box(x,z,w+4,d+5,h*.43,h*.43+7,cap);box(x,z,w+14,d+14,h-8,h+3,pale);
    const front=z+d*.5+1;
    for(let i=-1;i<=1;i++)lancet(x+i*w*.29,front,h*.55,w*.16,h*.34);
    const door=x+(style===2?w*.21:-w*.19);lancet(door,front,13,w*.23,h*.35);
    for(const sign of [-1,1])box(x+sign*w*.47,front-4,10,17,13,h-8,pale);
    roof(x,z,w+17,d+17,h+3,d*.39,style===2?plum:slate);
    if(style===1){
      drum(x-w*.25,z,8,[[h+22,28],[h+76,24],[h+86,27],[h+128,3]],[pale,cap,slate],cap);
    }else{
      const dx=x+w*.22;
      face([[dx-25,h+17,front-11],[dx,h+52,front-11],[dx+25,h+17,front-11]],pale);
      face([[dx,h+52,front-11],[dx-25,h+17,front-11],[dx,h+62,front-64]],slate);
      face([[dx+25,h+17,front-11],[dx,h+52,front-11],[dx,h+62,front-64]],metal);
    }
  }
  const [x,z,r,h]=tower;
  drum(x,z,8,[[0,r*1.18],[18,r*1.18],[29,r],[h*.69,r*.87],[h*.73,r*.97],[h*.78,r*.85]],
    [shadow,pale,stone,cap,pale],shadow);
  // A genuinely open bell lantern shelters the vertical chime.
  for(let i=0;i<8;i++){
    const a=(i+.5)*TAU/8;
    const u=x+r*.68*Math.cos(a),v=z+r*.68*Math.sin(a);
    box(u,v,r*.16,r*.15,h*.77,h*1.05,pale);
  }
  drum(x,z,8,[[h*.81,r*.24],[h*.85,r*.30],[h*.99,r*.13]],[cap,metal],cap);
  drum(x,z,8,[[h*1.035,r*.80],[h*1.085,r],[h*1.17,r*.78],[h*1.28,r*.55],[h*1.48,5],[h*1.50,1]],
    [pale,cap,slate,slate,cap],cap);
  for(const [u,v] of garden){
    drum(u,v,8,[[1,32],[10,36],[17,30]],[shadow,pale],shadow);
    drum(u,v,7,[[17,7],[32,7],[42,36],[79,29],[109,15],[128,1]],[cap,0x627060,0x53685e,0x688379,0x798778],0x87a196);
  }
  for(let i=1;i<7;i++){
    const u=-412+i*112;
    box(u,209,6,6,0,39,shadow);box(u,209,11,11,39,45,cap);
    face([[u-3,45,213],[u-3,56,213],[u+3,56,213],[u+3,45,213]],light,.8);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('lamp',new T.Float32BufferAttribute(glow,1));
  g.setAttribute('stoneCourse',new T.Float32BufferAttribute(surfaces,1));g.setAttribute('masonryUv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();return g;
}

export function lowerBorough(T,map,terrain){
  const root=new T.Group(),material=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:.12,side:T.DoubleSide});
  root.name='Lower city of the witnesses';root.userData.ignoreActorDepth=true;
  material.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float lamp,stoneCourse;attribute vec2 masonryUv;varying float windowLight,surfaceType;varying vec2 courseUv;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nwindowLight=lamp;surfaceType=stoneCourse;courseUv=masonryUv;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float windowLight,surfaceType;varying vec2 courseUv;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 tile=courseUv/mix(vec2(64.,27.),vec2(39.,22.),step(1.5,surfaceType));
        tile.x+=.50*mod(floor(tile.y),2.);
        vec2 ink=abs(fract(tile)-.5);
        vec2 aa=clamp(fwidth(tile),.022,.23);
        vec2 seam=smoothstep(.475-aa,.475+aa,ink);
        float patina=sin(courseUv.x*.018+.8*sin(courseUv.y*.022))*cos(courseUv.y*.013);
        diffuseColor.rgb*=mix(1.,.91+.051*patina-.24*max(seam.x,seam.y),step(.5,surfaceType));`)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor*windowLight;');
  };
  const O=terrain.origin;
  for(const ward of map.regional.design.galleries.lowerWards||[]){
    const [x,y,h]=ward.at;
    const g=precinct(T,ward,terrain.galleries.bottom-h),mesh=new T.Mesh(g,material);
    mesh.position.set(O.x+x,h,(O.y+y)/D);mesh.rotation.y=ward.yaw;
    mesh.name=ward.name;mesh.receiveShadow=mesh.castShadow=true;root.add(mesh);
  }
  return {root,update(){},dispose(){for(const m of root.children)m.geometry.dispose();material.dispose();root.clear();}};
}
