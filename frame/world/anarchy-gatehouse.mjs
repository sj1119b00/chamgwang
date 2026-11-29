import {foundrySightline} from './foundry-sightline.mjs';

// Hand-sectioned castings, firebrick courses and the inhabited maintenance loft.
// The portal's local positive Z faces out toward the casting yard.
const D=.58,TAU=Math.PI*2;
const fieldTextures=new WeakMap();
export function gateMeshes(T,root,map){
  const rows=new Map(),resources=new Set(),parts=[];
  const hold=a=>(resources.add(a),a);
  const material=(metalness,roughness,extra={})=>hold(new T.MeshStandardMaterial({vertexColors:true,metalness,roughness,...extra}));
  const metal=material(.61,.66),stone=material(.04,.96),canvas=material(.02,.92,{side:T.DoubleSide,alphaTest:.15});
  const heat=material(.12,.68,{emissive:0xff791d,emissiveIntensity:1.5});
  let disposed=false;
  const library=fieldTextures.get(map)||{users:0,maps:new Map()};
  fieldTextures.set(map,library);library.users++;
  const tasks=[],cache=new Map(),v=(x,y,z)=>new T.Vector3(x,y,z);
  function load(m,path,grain){
    if(typeof document==='undefined')return;
    let entry=library.maps.get(path);
    if(!entry){
      entry={texture:null};
      entry.ready=new T.TextureLoader().loadAsync(new URL('../../assets/campaign/world/'+path,import.meta.url).href).then(t=>{
        if(!library.users){t.dispose();return null;}
        t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
        if(grain)t.wrapS=t.wrapT=T.RepeatWrapping;
        entry.texture=t;return t;
      },()=>null);
      library.maps.set(path,entry);
    }
    tasks.push(entry.ready.then(t=>{if(t&&!disposed){m.map=t;m.needsUpdate=true;}}));
    if(grain){
      m.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
          #ifdef USE_MAP
          vec3 grain=texture2D(map,vMapUv).rgb;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.34)+grain*${grain},.51);
          #endif`);
      };
      m.customProgramCacheKey=()=>'gatehouse grain '+grain;
    }
  }
  load(metal,'anarchy/oxidised-works.webp',1.75);load(stone,'materials/dark_rock-Diffuse.webp',5.1);load(canvas,'anarchy/standard.webp',0);
  function face(m,col,p,uv=undefined){
    let r=rows.get(m);
    if(!r){r={pos:[],col:[],uv:[]};rows.set(m,r);}
    if(!cache.has(col))cache.set(col,new T.Color(col));const tint=cache.get(col);
    const n=v().subVectors(p[1],p[0]).cross(v().subVectors(p[2],p[0]));
    const axis=Math.abs(n.y)>Math.abs(n.x)&&Math.abs(n.y)>Math.abs(n.z)?0:Math.abs(n.z)>Math.abs(n.x)?1:2;
    for(let k=1;k<p.length-1;k++)for(const i of [0,k,k+1]){
      const pt=p[i];r.pos.push(pt.x,pt.y,pt.z);r.col.push(tint.r,tint.g,tint.b);
      if(uv)r.uv.push(...uv[i]);else r.uv.push((axis===2?pt.z:pt.x)/140,(axis===0?pt.z:pt.y)/140);
    }
  }
  // A clipped-corner octagon extruded between any number of moulding profiles.
  function pier(m,tints,x,z,rings){
    const ring=(w,d,y,c,dx=0,dz=0)=>{
      const a=w/2,b=d/2;return [[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]].map(([px,pz])=>v(x+dx+px,y,z+dz+pz));
    };
    const rr=rings.map(row=>ring(...row));
    for(let i=1;i<rr.length;i++)for(let j=0;j<8;j++){
      const k=(j+1)%8;face(m,tints[(i-1)%tints.length],[rr[i-1][j],rr[i][j],rr[i][k],rr[i-1][k]]);
    }
    face(m,tints.at(-1),rr.at(-1).slice().reverse());face(m,tints[0],rr[0]);
  }
  function box(m,col,x,y,z,w,h,d,bevel=0){
    if(bevel>.01){
      const s=Math.min(bevel,w*.18,h*.22,d*.18),cap=.35*s;
      pier(m,[col],x,z,[[w-2*s,d-2*s,y-h/2,cap],[w,d,y-h/2+s,s],[w,d,y+h/2-s,s],[w-2*s,d-2*s,y+h/2,cap]]);
      return;
    }
    const a=w/2,b=h/2,c=d/2;
    const p=[[-a,-b,-c],[a,-b,-c],[a,-b,c],[-a,-b,c],[-a,b,-c],[a,b,-c],[a,b,c],[-a,b,c]].map(([i,j,k])=>v(x+i,y+j,z+k));
    for(const f of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])face(m,col,f.map(i=>p[i]));
  }
  function bar(m,col,a,b,w,d=w,sides=4){
    const A=v(...a),B=v(...b),dir=B.clone().sub(A).normalize(),side=dir.clone().cross(Math.abs(dir.y)>.92?v(1,0,0):v(0,1,0)).normalize(),up=side.clone().cross(dir);
    const ring=Array.from({length:sides},(_,i)=>{
      const angle=TAU*(i+.5)/sides,f=sides===4?Math.SQRT1_2:.5;
      return side.clone().multiplyScalar(f*w*Math.cos(angle)).addScaledVector(up,f*d*Math.sin(angle));
    });
    const a1=ring.map(r=>A.clone().add(r)),b1=ring.map(r=>B.clone().add(r));
    for(let i=0;i<sides;i++){const j=(i+1)%sides;face(m,col,[a1[i],b1[i],b1[j],a1[j]]);}
    face(m,col,b1.slice().reverse());face(m,col,a1);
  }
  // An extruded cast profile on the south face. Section points follow the contour CCW in XY.
  function section(m,col,points,z0,z1){
    const a=points.map(([x,y])=>v(x,y,z0)),b=points.map(([x,y])=>v(x,y,z1));
    const path=points.map(([x,y])=>new T.Vector2(x,y));
    for(const [i,j,k] of T.ShapeUtils.triangulateShape(path,[])){face(m,col,[b[i],b[j],b[k]]);face(m,col,[a[k],a[j],a[i]]);}
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;face(m,col,[a[i],a[j],b[j],b[i]]);}
  }
  function finish(){
    const names=new Map([[metal,'Cast plates, brackets and chains'],[stone,'Stepped clinker foundation and refractory vaults'],[heat,'Furnace sight ports and watch lamps'],[canvas,'Ash-dyed field standards']]);
    for(const [m,r] of rows){
      const g=hold(new T.BufferGeometry());for(const [k,a,s] of [['position',r.pos,3],['color',r.col,3],['uv',r.uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,s));
      g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
      const mesh=new T.Mesh(g,m);mesh.name=names.get(m);mesh.castShadow=m!==heat;mesh.receiveShadow=true;root.add(mesh);parts.push(mesh);
    }
    rows.clear();cache.clear();
  }
  function dispose(){
    if(disposed)return;
    disposed=true;for(const p of resources)p.dispose();resources.clear();root.clear();
    if(--library.users===0){
      fieldTextures.delete(map);
      for(const entry of library.maps.values())entry.texture?.dispose();
      library.maps.clear();
    }
  }
  return {v,hold,metal,stone,heat,canvas,parts,face,pier,box,bar,section,ready:Promise.all(tasks),finish,dispose};
}

export function anarchyGatehouse(T,map,terrain){
  const h=terrain.foundry,root=new T.Group();root.name='Anarchy · north-bank furnace gate and pattern loft';
  if(!h)return {root,update(){},dispose(){root.clear();}};
  const threshold=h.point(0,0),base=terrain.height(threshold.x,threshold.y);
  root.position.set(threshold.x,base,threshold.y/D);
  const kit=gateMeshes(T,root,map),{v,metal,stone,heat,canvas,face,pier,box,bar,section}=kit;
  const charcoal=0x252831,iron=0x474751,blue=0x55606a,rust=0x945740,edge=0x998a76;
  const basalt=0x55484c,brick=0xa56f54,lining=0xc09776,brass=0xd0a06a,dark=0x29252c;
  const south=Math.min(...h.spec.terrace.map(p=>p[1])),apronZ=-south;
  // Four raking buttresses transfer the recessed brick arcade to the actual
  // ravine bench. At the east end the bench is well behind the court, so the
  // counterfort leans back into rock rather than dropping into empty space.
  // Toe datums are the surveyed tops of the native canyon triangles.
  const supports=[
    {e:-210,back:9,w:59,toe:[-140,-142,-233],deep:163},
    {e:29,back:1,w:63,toe:[60,-202,-260],deep:119},
    {e:254,back:14,w:69,toe:[230,-202,-203],deep:103},
    {e:471,back:5,w:67,toe:[320,0,-426],deep:250}
  ];
  for(const [i,s] of supports.entries()){
    const [tx,tn,rock]=s.toe,z=apronZ-44-s.back,dx=tx-s.e,dz=-tn-z,foot=rock-base;
    const row=(w,d,y,b,k)=>[w,d,y,b,k*dx,k*dz],sw=s.w;
    pier(stone,[0x685950,0x8d6654,0x9e8069,0x665f5b,0x95806e,0x786d64,0xb28b6f,0x987058],s.e,z,[
      row(sw+74,138,foot-s.deep,13,1),row(sw+65,130,foot-21,15,1),
      row(sw+49,126,foot+14,13,.98),row(sw+52,123,foot+29,13,.94),
      row(sw+16,108,-314,10,.25),row(sw+8,111,-292,9,.20),
      row(sw+2,104,-232,8,.03),row(sw+12,108,-222,10,0),row(sw+12,108,-213,9,0)]);
    // Cast-nosed repair stones, patinated collar and central drip channel.
    pier(stone,[0x75635c,0xad8b71,0x9a775e],s.e,z,[[sw+6,101,-222,9],[sw+12,111,-210,10],[sw+8,104,-197,8],[sw+5,103,-190,8]]);
    box(metal,0x7d6560,s.e,-216,z+55,sw-11,5,5);
    const b0=v(tx,foot+38,-tn+55),b1=v(s.e,-224,z+51);
    for(const side of [-1,1]){
      const a=b0.clone(),b=b1.clone();a.x+=side*sw*.26;b.x+=side*sw*.29;
      bar(stone,side>0?0x93806f:0x776e65,a.toArray(),b.toArray(),10,13);
    }
    // Individual torn clinker pieces break up the foot where the casting meets rock.
    for(let j=0;j<4;j++){
      const side=j%2?1:-1,ox=tx+side*(sw*.35+4*j),oz=-tn+21-j*12,oy=foot+8-j*5;
      pier(stone,j%2?[0x715344,0x9a6a51]:[0x715e54,0x846a58],ox,oz,[[41+j*5,41,oy-29,7],[38+j*3,44,oy+2,10],[26,29,oy+17-j,6,side*5,3]]);
    }
  }
  const frontZ=apronZ+2;
  for(let i=0;i<3;i++){
    const a=supports[i],b=supports[i+1],cx=(a.e+b.e)*.5,half=(b.e-a.e)/2;
    const z=frontZ-[0,10,4][i],sill=-224+[0,9,-6][i],rise=[95,81,96][i],radius=half-[30,32,31][i];
    const outline=[[cx-half,sill]];
    for(let j=0;j<=12;j++){
      const angle=Math.PI*(1-j/12);
      outline.push([cx+(radius+16)*Math.cos(angle),sill+(rise+16)*Math.sin(angle)]);
    }
    outline.push([cx+half,sill],[cx+half,-65],[cx-half,-65]);
    section(stone,[0x94745f,0x937963,0xa47a60][i],outline,z-83,z-7);
    for(let j=0;j<11;j++){
      const t=j*Math.PI/11+.009,u=(j+1)*Math.PI/11-.009,key=j===5,band=key?24:19;
      const arc=(k,w,y)=>[cx+w*Math.cos(k),sill+y*Math.sin(k)];
      const p=[arc(t,radius,rise),arc(t,radius+band,rise+band),arc(u,radius+band,rise+band),arc(u,radius,rise)];
      section(stone,[0xbe9372,0xa87b60,0xbd9e80,0x98745f,0xb18e70][(j+i*3)%5],p,z-93,z+(key?7:0));
    }
    const span=half*2;
    box(stone,0xb19278,cx,-86,z-28,span+1,10,70,3);
    box(stone,0x7e7169,cx,-69,z-27,span+1,13,71,3);
    for(const dir of [-1,1]){
      const x=cx+dir*(half-36);
      // Glazed inspection bricks in the inner jambs leave the hot-gas throat open.
      box(metal,0x635851,x,-186,z-16,12,37,20,2);
      box(heat,0xdf9b5c,x,-185,z-5,4,23,2);
    }
  }
  for(const [x,w] of [[-228,34],[490,36]]){
    pier(stone,[0x78685a,0x9e8068,0xb19171],x,apronZ-40,[[w,84,-213,4],[w,84,-152,5],[w,85,-72,5],[w,85,-65,5]]);
  }
  const beam=(col,a,b,w,d=w,sides=4)=>bar(metal,col,a,b,w,d,sides);
  function ringBand(x,y,z,r,profile,sides=10){
    for(let i=1;i<profile.length;i++){
      const [y0,r0,c]=profile[i-1],[y1,r1]=profile[i];
      for(let j=0;j<sides;j++){
        const point=(j,dy,rr)=>v(x+r*rr*Math.cos(TAU*j/sides),y+dy,z+r*rr*Math.sin(TAU*j/sides));
        face(metal,c,[point(j,y0,r0),point(j,y1,r1),point(j+1,y1,r1),point(j+1,y0,r0)]);
      }
    }
  }
  function archRing(z,depth,spring,rx,ry,width,mat,tints,count,recess){
    for(let i=0;i<count;i++){
      const a=Math.PI*i/count+.005,b=Math.PI*(i+1)/count-.005,key=i===(count-1)/2;
      const rim=width+(key?8:0),front=z+(key?3:0),back=z-depth;
      const p=(a,x,y)=>[x*Math.cos(a),spring+y*Math.sin(a)];
      const contour=[p(a,rx,ry),p(a,rx+rim,ry+rim),p(b,rx+rim,ry+rim),p(b,rx,ry)];
      section(mat,tints[i%tints.length],contour,back,front);
      if(recess){
        const lip=[p(a+.012,rx+rim-5,ry+rim-5),p(a+.012,rx+rim+2,ry+rim+2),p(b-.012,rx+rim+2,ry+rim+2),p(b-.012,rx+rim-5,ry+rim-5)];
        section(metal,i%3?iron:rust,lip,front,front+4);
      }
    }
  }
  function pins(x0,x1,y,z,step){
    for(let x=x0;x<=x1+.001;x+=step)beam(edge,[x,y,z],[x,y,z+3],6.2,6.2,6);
  }
  function chain(x,y,z,count,scale,lean=0){
    for(let j=0;j<count;j++){
      const c=v(x+lean*j,y-j*12.6*scale,z),turn=j%2?.33:1.12,a=[];
      for(let i=0;i<8;i++){
        const angle=TAU*i/8,dx=Math.cos(angle)*4.9*scale;
        a.push([c.x+dx*Math.cos(turn),c.y+Math.sin(angle)*8.7*scale,c.z+dx*Math.sin(turn)]);
      }
      for(let i=0;i<8;i++)beam(j%3?charcoal:rust,a[i],a[(i+1)%8],2.3*scale);
    }
  }
  function flag(x,y,z,w,length,bias){
    const rows=10,cols=7,grid=[];
    beam(edge,[x-w*.56,y+3,z],[x+w*.55,y+3,z],5.4,5.4,8);
    for(let j=0;j<=rows;j++){
      const row=[],t=j/rows;
      for(let i=0;i<=cols;i++){
        const u=i/cols,worn=t===1?(i===4?20:i===2?9:i%2?1:5):0;
        row.push(v(x+(u-.5)*w+bias*t*t+3*Math.sin(t*5+u*1.3)*t,
          y-length*t+7*Math.cos(u*6.28)*t*t+worn,z+2.4+Math.sin(u*11+t*2.6)*2.2+7.8*Math.sin(t*2.7+u*4.5)*t));
      }
      grid.push(row);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const u=i/cols,q=(i+1)/cols,a=1-j/rows,b=1-(j+1)/rows;
      face(canvas,0xe4d4c5,[grid[j][i],grid[j+1][i],grid[j+1][i+1],grid[j][i+1]],[[u,a],[u,b],[q,b],[q,a]]);
    }
  }
  function spike(x,y,z,tall,dx){
    const pts=[v(x-5,y,z-7),v(x+7,y,z-6),v(x+7,y,z+7),v(x-6,y,z+6)],tip=v(x+dx,y+tall,z+1);
    for(let i=0;i<4;i++)face(metal,i%2?iron:charcoal,[pts[i],tip,pts[(i+1)%4]]);
  }
  // Tapered abutments and their battered toes actually run beneath the survey deck.
  // Each impost has two bearing seats, one beneath each arch, with exposed return faces.
  for(const side of [-1,1]){
    const x=side*185;
    pier(stone,[basalt,0x71544a,basalt,0x6c5552],x,-95,[[132,190,-329,10],[132,190,-64,10],[129,186,-39,11],[127,185,-31,12],[121,175,9,12]]);
    for(const [i,z] of [-36,-153].entries()){
      pier(stone,[basalt,brick,0x765349,lining],x,z,[[128,70,0,9],[130,72,17,9],[123,66,25,8],[104,59,86,7],[99,58,92,7]]);
      pier(metal,[charcoal,rust,iron,blue,iron],x,z,[[106,61,80,7],[107,63,97,8],[95,59,104,7],
        [85,52,224,7,side*1.5],[102,59,235,7],[108,66,246,8]]);
      for(const k of [-1,1]){
        const px=x+36*k;beam(blue,[px+k*5,101,z+24],[px,223,z+24],6,7);
      }
      for(const yy of [108,166,224])box(metal,yy===166?rust:iron,x,yy,z,97,7,62,2);
      if(i===0){
        for(let j=0;j<5;j++)box(stone,j%2?brick:0x8b6353,x+(j%2?2:-1),29+j*10,z+33,86,7,3,1);
        const si=side,baseX=x+si*17;
        beam(charcoal,[baseX+si*20,94,z+32],[baseX-si*13,222,z+32],15,8);
        pins(x-34,x+34,100,z+33,17);
      }
      pier(stone,[brick,lining,0x88644f],x,z,[[105,61,245,8],[117,65,253,9],[122,66,274,9],[130,69,289,9]]);
    }
    // Sidewall and arched inspection slot between the outer and inner arch.
    pier(stone,[basalt,0x73524a,lining],x,-95,[[108,80,0,8],[108,80,39,8],[94,76,53,8],[86,73,219,6]]);
    box(metal,charcoal,x,230,-94,105,18,169,4);
  }
  archRing(-8,54,288,121,75,37,stone,[0x9c6c54,lining,0x8d6454,0xae7f63],15,true);
  archRing(-3,10,288,121,75,13,metal,[iron,blue,0x55494b],15,false);
  archRing(-133,45,285,123,72,33,stone,[0xa17c62,0x76625a,0x976d56],13,true);
  // A curved upper gallery, carried over the opening by the arches rather than a blank wall.
  for(const z of [-47,-145]){
    const baseY=z===-47?385:369;
    for(const side of [-1,1])beam(charcoal,[side*187,282,z],[side*124,baseY,z],17,24);
    box(metal,iron,0,baseY,z,372,10,31,3);
    box(metal,edge,0,baseY+6,z+10,366,4,9,1);
    for(const side of [-1,1]){
      for(let j=0;j<3;j++){
        const x=side*(45+j*42);beam(blue,[x,baseY+3,z],[x,baseY+33,z],4,5);
      }
      beam(rust,[side*16,baseY+31,z],[side*159,baseY+31,z],5,6);
    }
  }
  for(let j=-5;j<=5;j++){
    const y=348+32*Math.cos(j*.27);
    section(metal,j%2?charcoal:iron,[[j*16-3,y+4],[j*16,y-9],[j*16+4,y+5],[j*16+4,388],[j*16-3,388]],-30,-20);
  }
  // The raised shutter's enclosing drum has a jagged lower profile. Its side
  // cheeks receive the trunnions; the centre stays well above the firing lane.
  section(metal,iron,[[-152,346],[-128,348],[-93,377],[-53,392],[-16,399],[18,399],
    [62,391],[99,375],[132,347],[152,344],[152,406],[128,423],
    [65,423],[38,436],[-46,436],[-68,424],[-131,425],[-152,405]],-71,-21);
  section(metal,0x79716b,[[-146,405],[-125,419],[-69,418],[-45,430],[37,430],[64,417],[124,417],
    [148,402],[148,408],[127,425],[65,425],[39,438],[-47,438],[-70,426],[-129,427],[-146,414]],-75,-16);
  for(const x of [-113,-77,75,110]){
    const sign=Math.sign(x);
    beam(charcoal,[x+sign*5,389,-15],[x,418,-15],7.5,10);
  }
  box(metal,charcoal,-4,414,-17,74,28,9,3);
  for(const x of [-26,-14,-2,10,22])box(metal,edge,x,414,-11,5,17,5,1);
  pins(-100,110,411,-18,21);
  function tower(side,tall){
    const x=side*185,z=-70;
    pier(metal,[rust,charcoal,blue,iron],x,z,[[120,113,237,9],[123,115,250,11],[103,104,262,9],[100,102,tall-48,9]]);
    // Forge-light reveals are surrounded by canted deep cast frames.
    box(metal,charcoal,x,tall-70,z+53,79,44,7,3);
    for(const off of [-24,-8,8,24]){
      box(heat,0xffbd6c,x+off,tall-69,z+58,8,25,2);
      beam(iron,[x+off-3,tall-79,z+61],[x+off+2,tall-62,z+61],3);
    }
    pier(metal,[rust,0x7f7772,charcoal,iron],x,z,[[109,108,tall-50,8],[127,126,tall-42,10],[130,127,tall-34,11],[114,113,tall-26,9],[116,115,tall-19,9]]);
    for(const k of [-1,1])for(const dz of [-43,43])spike(x+k*44,tall-20,z+dz,k===side?47:32,k*8);
    flag(x,tall-104,z+82,73,92,side*4);
  }
  tower(-1,440);tower(1,397);
  // Taller western flue with an open scalloped crown and rings that expose the liner.
  ringBand(-192,415,-86,32,[[0,1.25,iron],[12,1.3,rust],[18,1.12,iron],[87,.9,charcoal],[90,.97,edge],
    [95,.98,iron],[101,.88,iron],[155,.78,rust],[158,.98,edge],[165,.97,charcoal],[169,.70,iron],[148,.64,dark]]);
  for(let i=0;i<5;i++){
    const a=TAU*i/5;beam(i%2?rust:iron,[-192+33*Math.cos(a),427,-86+33*Math.sin(a)],[-192+23*Math.cos(a),568,-86+23*Math.sin(a)],4,5);
  }
  chain(-202,357,-3,13,.94,.75);chain(164,339,-9,9,.95,-.5);
  // The annex is an open-sided pattern shop. The weighing position below can be approached
  // from either side through real openings. Only the four posts and the annealing hearth touch the floor.
  for(const x of [310,494])for(const n of [35,160]){
    const z=-n;
    pier(stone,[basalt,lining],x,z,[[18,18,0,2],[18,18,14,2],[16,16,18,2]]);
    box(metal,iron,x,123,z,15,213,16,2);box(metal,rust,x,209,z,18,7,18,1);
  }
  for(const z of [-35,-160]){
    box(metal,charcoal,404,229,z,205,19,18,3);box(metal,rust,402,239,z,208,4,21,1);
    for(const side of [-1,1])beam(iron,[402+side*91,169,z],[402+side*58,223,z],8,9);
  }
  for(const x of [310,494])box(metal,iron,x,227,-97,17,17,140,2);
  // The recuperator is physically connected to the loft. Its pipe and insulated
  // gantry bridge the two buildings overhead; there are no new ground supports.
  box(metal,charcoal,278,244,-102,82,13,40,3);
  for(const z of [-119,-85]){
    beam(iron,[232,231,z],[313,245,z],7,9);
    beam(blue,[238,266,z],[312,266,z],5,6);
    for(const x of [246,277,303])beam(rust,[x,247,z],[x,266,z],3.8,4);
  }
  beam(iron,[227,306,-111],[312,291,-111],32,32,12);
  for(const x of [240,274,300]){
    const y=306-(x-227)*15/85;
    beam(x===274?edge:rust,[x-2,y+.35,-111],[x+3,y-.53,-111],38,38,12);
  }
  for(let j=0;j<10;j++)box(metal,j%3===0?0x746151:0x5b514d,314+j*19,241,-98,18,7,131);
  // Occupied loft facing the yard: a deep open bay, rail, bench and a patternmaker in a hide apron.
  box(metal,iron,402,258,-159,193,31,10,2);box(metal,rust,402,306,-158,193,15,12,2);
  for(const x of [311,403,491])for(const z of [-158,-37])beam(charcoal,[x,244,z],[x,329-(z+158)*.16,z],8,10);
  for(const [x0,x1] of [[312,381],[421,493]]){
    box(metal,iron,(x0+x1)*.5,265,-37,x1-x0,6,5);
    beam(iron,[x0,247,-37],[x0,266,-37],4);beam(blue,[x1,247,-37],[x1,266,-37],4);
  }
  box(metal,0x746659,391,264,-99,75,9,22,2);
  for(const x of [361,419])box(metal,iron,x,253,-98,5,19,16);
  function patternmaker(x,z){
    for(const s of [-1,1])beam(charcoal,[x+s*5,246,z+s*2],[x+s*4,266,z],6,7);
    pier(metal,[0x634e48,0x847162],x,z,[[15,11,263,2],[18,12,275,3],[21,13,283,3]]);
    box(metal,0xa78768,x,290,z+1,13,15,12,3);box(metal,blue,x-1,297,z+1,17,4,16,1.5);
    for(const s of [-1,1]){
      beam(0x847363,[x+s*8,281,z],[x+s*11,273,z+6],6,6);
      beam(0xb48a6b,[x+s*11,273,z+6],[x+s*5,272,z+14],5,5);
    }
  }
  patternmaker(383,-115);
  for(let j=0;j<6;j++){
    const xa=297+j*36,xb=xa+35;const frontY=309+(j===4?2:0),backY=332+(j===2?2:0);
    face(metal,j%3?blue:0x6f6861,[v(xa,backY,-177),v(xa,frontY,-23),v(xb,frontY,-23),v(xb,backY,-177)]);
    beam(iron,[xa,backY+1,-177],[xa,frontY+1,-23],4.5,5);
  }
  box(metal,iron,404,305,-24,220,10,9,2);flag(459,299,-19,34,51,-3);
  // Dark firebrick recess with luminous lining, not a flat luminous front plate.
  pier(stone,[basalt,brick,lining],475,-96,[[44,90,0,4],[44,90,19,4],[42,85,24,3],[39,82,137,3]]);
  box(metal,charcoal,475,139,-96,43,8,88,2);
  for(const z of [-124,-68])box(stone,brick,455,84,z,4,65,18,1);
  box(metal,charcoal,454,84,-96,3,55,42);
  for(const z of [-108,-96,-84])box(heat,0xffcd83,452.9,81,z,3,37,5);
  ringBand(470,141,-117,12,[[0,1.3,rust],[7,1.32,iron],[12,1,iron],[108,1,iron],[113,1.2,rust],[118,1.03,charcoal],[205,.86,blue],[213,1.08,rust],[218,.84,charcoal],[216,.61,iron]]);
  kit.finish();
  const window=foundrySightline(T,root,kit.parts,kit.hold,terrain,threshold,
    (e,n)=>e> -320&&e<590&&n> -22&&n<1020);
  return {root,ready:kit.ready,update(){window();},dispose:kit.dispose};
}

