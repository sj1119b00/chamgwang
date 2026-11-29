import {workshop} from './workshop-kit.mjs';

const D=.58;
function stone(T,surface,color){
  const pending=[],textures=[],loader=new T.TextureLoader();
  const tile=(channel,srgb=false)=>{
    const url=new URL('../../assets/campaign/world/materials/'+surface+'-'+channel+'.webp',import.meta.url);
    let loaded,failed;pending.push(new Promise((yes,no)=>{loaded=yes;failed=no;}));
    const t=loader.load(url.href,loaded,undefined,failed);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
    if(srgb)t.colorSpace=T.SRGBColorSpace;
    textures.push(t);
    return t;
  };
  const orm=tile('arm'),material=new T.MeshStandardMaterial({color,map:tile('Diffuse',true),normalMap:tile('nor_gl'),roughnessMap:orm,roughness:.9,metalness:.08});
  material.normalScale.set(.67,.67);
  return {material,ready:Promise.all(pending),dispose(){for(const t of textures)t.dispose();material.dispose();}};
}

function wallSurface(T,surface,color){
  const stonework=stone(T,surface,color);
  stonework.material.onBeforeCompile=program=>{
    // Box UVs stretch an entire quarry block onto a wall panel. Project in metres
    // along its local face instead, applying the actual per-instance dimensions.
    program.vertexShader=program.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vec4 masonryPoint=vec4(position,1.0);
      #ifdef USE_INSTANCING
        masonryPoint=instanceMatrix*masonryPoint;
      #endif
      vec3 mp=(modelMatrix*masonryPoint).xyz;
      vec2 stoneUv=abs(normal.y)>.6?mp.xz:(abs(normal.x)>.6?mp.zy:mp.xy);
      vMapUv=stoneUv/360.;vNormalMapUv=stoneUv/360.;vRoughnessMapUv=stoneUv/360.;`);
  };
  return stonework;
}

// Only the polygonal floor inside the actual movement boundary is submitted. The void
// beyond the walls comes from the scene background, including at the closest camera edge.
export function roomFloor(T,terrain,biome){
  const {r:w,b:h}=terrain.bounds,surface=stone(T,biome.floor,biome.floorTint);
  const cols=Math.ceil(w/100),rows=Math.ceil(h/58),positions=[],uv=[],ids=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const x=Math.min(w,i*100),y=Math.min(h,j*58),id=j*(cols+1)+i;
    positions.push(x,terrain.height(x,y),y/D);uv.push(x/480,y/(D*480));
    if(i<cols&&j<rows)ids.push(id,id+cols+1,id+1,id+1,id+cols+1,id+cols+2);
  }
  const geom=new T.BufferGeometry();geom.setIndex(ids);geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.computeVertexNormals();geom.computeBoundingSphere();
  const root=new T.Group(),floor=new T.Mesh(geom,surface.material);floor.receiveShadow=true;root.add(floor);
  return {root,ready:surface.ready,follow(){},dispose(){geom.dispose();surface.dispose();}};
}

export function secretInterior(T,map,terrain){
  const {room}=map,d=room.worldScene,distribution=d.biome==='distributionTunnels',k=workshop(T),{root,mat,group,box,drum,bar,hoop}=k;
  root.name=distribution?'Covered ration distribution tunnels':'Old evacuation ward';
  const masonry=wallSurface(T,distribution?'cliff_side':'mossy_stone_wall',distribution?0x80888a:0x9daca0),wall=masonry.material;
  const stone=mat(distribution?0x5b6564:0x90988a,.05,.9),steel=mat(0x303d43,.63,.61),metal=mat(0x738686,.66,.52);
  const brass=mat(0x9a7c52,.68,.51),rust=mat(0x846247,.28,.87),red=mat(0x884f45,.19,.82),wood=mat(0x7e644c,.03,.93);
  const linen=mat(0xad9f7d,.015,.99),wool=mat(0x677a6c,.015,.99),paper=mat(0xe3d1a7,.02,.91),ink=mat(0x505951,.02,.95);
  const glow=mat(0x9edbd4,.21,.33,{emissive:0x81bfb6,emissiveIntensity:.70}),amber=mat(0xe2b984,.23,.39,{emissive:0xdc9855,emissiveIntensity:.74});
  const h=(x,y)=>terrain.height(x,y),at=(x,y)=>group(root,x,h(x,y),y/D),w=room.w,b=room.h;
  const rail=(x,y,z0,z1,r,m)=>bar(root,m,[x,y,z0],[x,y,z1],r,r,true);
  const head=distribution?345:291,spacing=distribution?280:250;
  // The rear and side walls meet the same outer rectangle that clamps actors. The
  // near wall is cut down to a sill so that the threshold and the player stay visible.
  for(let x=0;x<w;x+=spacing){
    const span=Math.min(spacing,w-x),mid=x+span*.5,base=h(mid,0),z=-28;
    box(root,wall,mid,base+head*.5,z,span+1,head,65);box(root,stone,mid,base+head+5,z,span+1,14,77);
    box(root,steel,x+12,base+head*.5,z+37,28,head,26);
    if(distribution){for(const yy of [80,104,128,152,176])box(root,metal,mid,base+yy,z+34,span*.58,5,8);}
    else{box(root,wool,mid,base+96,z+34,span-30,79,6);box(root,wood,mid,base+145,z+38,span-18,6,8);}
    box(root,steel,mid,h(mid,b)+10,b/D+10,span+1,26,30);
  }
  for(const side of [-1,1]){
    const x=side===1?w:0,interior=-side;
    for(let y=0;y<b;y+=200){
      const step=Math.min(200,b-y),cy=y+step*.5,base=h(x,cy),z=cy/D,depth=step/D+1;
      const roof=distribution?258:199;
      box(root,wall,x,base+roof*.5,z,48,roof,depth);box(root,steel,x+interior*20,base+roof,z,65,14,depth);
      box(root,stone,x+interior*12,base+87,y/D,58,174,34);
      for(const [yy,offset,r,color] of [[135,36,14,rust],[170,35,10,brass],[198,37,6,metal]])rail(x+interior*offset,base+yy,y/D,(y+step)/D,r,color);
      if(Math.floor(y/200)%2===0){box(root,steel,x+interior*38,base+110,z,19,44,92);box(root,amber,x+interior*51,base+111,z,7,24,70);}
    }
  }
  function threshold(p,returning){
    const g=at(p.x,p.y);box(g,steel,0,7,0,176,14,100);box(g,metal,0,18,0,153,9,80);
    for(const x of [-68,68]){box(g,steel,x,89,-20,23,152,39);box(g,metal,x,104,1,10,102,4);box(g,returning?glow:amber,x,107,4,5,67,3);}
    box(g,metal,0,170,-20,153,23,40);box(g,steel,0,186,-20,178,10,51);box(g,returning?glow:amber,0,170,4,49,7,3);
    if(returning){for(const x of [-45,0,45])bar(g,glow,[x-9,24,21],[x,24,10],3);}
  }
  threshold(room.spots.find(s=>s.id==='back'),true);
  function rack(g,rx,rz,closed){
    for(const x of [-rx,rx])for(const z of [-rz,rz])box(g,steel,x,121,z,12,242,13);
    for(const y of [21,124,228])box(g,metal,0,y,0,rx*2+17,12,rz*2+15);
    for(const x of [-1,1])for(const z of [-1,1])for(const level of [0,1]){
      const xx=x*rx*.45,zz=z*rz*.46,ww=rx*.75,dd=rz*.77,yy=level*103+60;
      box(g,level?rust:wood,xx,yy,zz,ww,56,dd);
      for(const side of [-1,1])box(g,metal,xx+side*ww*.28,yy,zz,4,58,dd+2);
      box(g,paper,xx+7,yy+3,zz+dd*.5,19,11,2);
    }
    if(closed){for(let x=-rx;x<=rx;x+=22)box(g,steel,x,126,rz+5,3,210,4);for(let y=28;y<236;y+=22)box(g,steel,0,y,rz+6,rx*2,3,4);}
  }
  function bunk(g,rx,rz){
    for(const x of [-rx,rx])for(const z of [-rz,rz])drum(g,metal,x,98,z,5,196);
    for(const y of [38,138]){
      box(g,steel,0,y,0,rx*2+8,13,rz*2);box(g,linen,0,y+12,0,rx*2-7,17,rz*2-10);
      box(g,wool,0,y+23,rz*.23,rx*2-8,9,rz*1.36);box(g,paper,0,y+27,-rz*.68,rx*1.43,14,rz*.36,-.05);
      for(const z of [-rz,rz])bar(g,metal,[-rx,y+38,z],[rx,y+38,z],7);
      bar(g,metal,[-rx,y+32,-rz],[-rx,y+32,rz],7);
    }
    for(const y of [22,53,84,115])bar(g,metal,[rx-43,y,rz+7],[rx,y,rz+7],5);
  }
  for(const [kind,x,y,rx,ry] of d.fixtures){
    const g=at(x,y),rz=ry/D;
    if(kind==='rack'||kind==='cage')rack(g,rx,rz,kind==='cage');
    else if(kind==='bunk')bunk(g,rx,rz);
    else{
      for(const xx of [-rx+8,rx-8])for(const zz of [-rz+8,rz-8])box(g,wood,xx,53,zz,11,106,11);
      box(g,wood,0,108,0,rx*2,13,rz*2);box(g,wood,0,135,-rz+7,rx*2,56,9);
      box(g,paper,0,118,10,83,5,62,.08);for(let j=0;j<5;j++)box(g,ink,-2,122,32-j*10,61-(j%3)*7,2,2);
      drum(g,brass,rx*.65,121,0,14,10);drum(g,amber,rx*.65,136,0,7,22);
    }
  }
  if(distribution){
    const g=at(w/2,55);box(g,steel,0,117,0,405,234,22);
    for(let i=0;i<14;i++)box(g,i%2?metal:wall,0,14+i*15,15,347,12,9);
    for(let i=-3;i<=3;i++)box(g,i%2?red:rust,i*37,62,22,27,15,4,0,0,-.39);
    for(const side of [-1,1]){box(g,rust,side*191,129,16,19,254,29);box(g,amber,side*191,217,33,9,36,3);}
    for(const side of [-1,1]){
      const x=w/2+side*206;
      for(let y=170;y<b-100;y+=120){const size=Math.min(120,b-100-y),z=(y+size*.5)/D;
        box(root,metal,x,h(x,y)+2,z,6,4,size/D);box(root,rust,x+side*13,h(x,y)+2,z,11,3,size/D);
        box(root,steel,x,h(x,y)+2,y/D,38,5,8);}
    }
    for(const y of [255,735,1220])for(const side of [-1,1]){
      const x=side<0?0:w,dir=-side,base=h(x,y),z=y/D;
      bar(root,steel,[x,base+235,z],[x+dir*185,base+413,z],39,45);
      bar(root,metal,[x+dir*40,base+213,z],[x+dir*205,base+369,z],13,17);
      box(root,steel,x+dir*302,base+405,z,238,25,44);box(root,amber,x+dir*300,base+387,z,113,8,26);
    }
  }else{
    const g=at(w*.50,45);box(g,wood,0,158,0,442,173,22);
    for(let i=0;i<12;i++){
      const x=-178+(i%6)*71,y=114+Math.floor(i/6)*71;
      box(g,i%3?linen:paper,x,y,15,47,57,3,0,0,(i%3-1)*.08);
      box(g,ink,x,y+8,18,27,3,2);box(g,ink,x,y-2,18,20,2,2);
    }
    for(const side of [-1,1]){
      const x=side<0?305:w-305,cab=at(x,49);
      for(let j=0;j<3;j++){const xx=(j-1)*81;box(cab,wool,xx,94,0,79,185,53);box(cab,metal,xx,102,29,67,159,4);
        for(let row=0;row<4;row++)box(cab,steel,xx,150-row*7,32,33,3,2);box(cab,brass,xx+20,89,34,5,12,3);}
      const vent=at(x+side*99,64);hoop(vent,metal,0,221,0,36);for(const ang of [0,1.05,2.09])box(vent,steel,0,221,0,61,6,7,0,0,ang);
    }
    for(const x of [w*.31,w*.69])for(const y of [367,1040]){const g=at(x,y);box(g,wood,0,34,0,108,10,47);
      for(const xx of [-42,42])box(g,metal,xx,16,0,7,34,41);}
  }
  k.finish();map.environmentArtReady=true;
  return {root,ready:masonry.ready,update(){},dispose(){map.environmentArtReady=false;masonry.dispose();k.dispose();}};
}
