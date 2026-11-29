// All dimensions are in field units. The two barrels spring from piers on the
// surveyed bank. Their interior volumes stay open from the face to the rear.
export function createReclaimTerrace(T,parent,terrain,palette,stoneReady){
  const survey=terrain.floodplain?.outfall,root=new T.Group();
  root.name='Eastern floodplain · twin scour arches';
  if(!survey)return {root,ready:Promise.resolve(),dispose(){}};
  const o=terrain.origin,D=.58,a=survey.origin,tangent=survey.tangent;
  root.position.set(a.x-o.x,0,(a.y-o.y)/D);
  root.rotation.y=Math.atan2(survey.out[0],survey.out[1]);parent.add(root);
  const colors=new Map(),groups=[],materials=[],geometries=[];
  const water=terrain.floodplain.waterHeight,crest=survey.crestHeight??128;
  let seed=82391,disposed=false;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function color(hex,shade=1){
    if(!colors.has(hex))colors.set(hex,new T.Color(hex));
    const c=colors.get(hex);return [c.r*shade,c.g*shade,c.b*shade];
  }
  function batch(label,params){
    const material=new T.MeshStandardMaterial({...params,vertexColors:true});
    materials.push(material);
    const b={label,material,vertices:[],uv:[],rgb:[],indices:[]};groups.push(b);return b;
  }
  const stone=batch('Salt-marked voussoirs and rubble courses',{roughness:.87,metalness:.025});
  const iron=batch('Bronze gauge, anchors and parapet iron',{roughness:.52,metalness:.55});
  const plants=batch('Moss shelves, hanging stems and sword ferns',{roughness:.92,side:T.DoubleSide});
  const normalScale=.53;stone.material.normalScale.setScalar(normalScale);
  stone.material.aoMapIntensity=.45;
  // A single mapped material shades all the ashlar. World-scale UVs preserve
  // the size of the scanned lichen across front blocks, joints and vault intrados.
  stone.material.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 rock=texture2D(map,vMapUv).rgb;
        float grain=dot(rock,vec3(.26,.60,.14));
        float moss=clamp((rock.g-rock.b)*6.+(rock.g-rock.r)*3.,0.,.85);
        diffuseColor.rgb*=clamp(.42+2.8*grain,.42,1.4)*mix(vec3(1.),vec3(.73,.88,.63),moss);
      #endif`);
  };
  const ready=Promise.resolve(stoneReady).then(()=>{
    if(disposed)return;
    const source=palette.stone,m=stone.material;
    m.map=source.map;m.normalMap=source.normalMap;m.roughnessMap=source.roughnessMap;m.aoMap=source.roughnessMap;
    m.needsUpdate=true;
  });
  function face(b,points,c){
    const start=b.vertices.length/3;
    const [p,q,r]=points,dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2];
    const ex=r[0]-p[0],ey=r[1]-p[1],ez=r[2]-p[2];
    const signedY=dz*ex-dx*ez,nx=Math.abs(dy*ez-dz*ey),ny=Math.abs(signedY),nz=Math.abs(dx*ey-dy*ex);
    for(const v of points){
      b.vertices.push(...v);
      if(b===stone&&v[1]<crest-2&&mouths.some(m=>Math.abs(v[0]-m.c)<inner+3)){
        // Darken the unlit soffit toward the back of each barrel. The forward
        // bevel on the keystone catches daylight while the ribs behind it stay wet.
        const recess=Math.max(0,Math.min(1,(10-v[2])/63));
        const underside=signedY < -Math.hypot(nx,nz)*.65?.74:1;
        const shade=(1-.52*recess)*underside;
        b.rgb.push(c[0]*shade*(1-.2*recess),c[1]*shade,c[2]*shade*(1+.13*recess));
      }else b.rgb.push(...c);
      if(ny>=nx&&ny>=nz)b.uv.push((v[0]+96)/141,(v[2]-73)/141);
      else b.uv.push((nx>nz?v[2]+31:v[0]+125)/146,v[1]/146);
    }
    for(let i=1;i<points.length-1;i++)b.indices.push(start,start+i,start+i+1);
  }
  const lerp=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
  const mid=pts=>pts.reduce((a,p)=>a.map((v,i)=>v+p[i]/pts.length),pts[0].map(()=>0));
  // Chipped corners and a backed front bevel leave a narrow real joint between
  // neighbouring stones. Cut face, back and all reveals belong to one closed block.
  function ashlar(profile,back,front,tint,chip=2.1){
    const c=color(tint,.9+.15*rand()),clipped=[];
    for(let i=0;i<profile.length;i++){
      const p=profile[i],l=profile[(i+profile.length-1)%profile.length],r=profile[(i+1)%profile.length];
      const cut=(q)=>Math.min(.18,chip*(.45+rand())/Math.max(1,Math.hypot(q[0]-p[0],q[1]-p[1])));
      clipped.push(lerp(p,l,cut(l)),lerp(p,r,cut(r)));
    }
    const center=mid(clipped);
    const loops=[clipped.map(p=>[...p,back]),clipped.map(p=>[...p,front-chip*.49]),
      clipped.map(p=>[...lerp(p,center,.037),front])];
    face(stone,loops[0].slice().reverse(),c);face(stone,loops[2],c);
    for(let k=0;k<2;k++)for(let i=0;i<clipped.length;i++){
      const j=(i+1)%clipped.length;
      face(stone,[loops[k][i],loops[k][j],loops[k+1][j],loops[k+1][i]],c);
    }
  }
  function block(l,r,b,t,back,front,tint,chip=2){
    if(r-l<1||t-b<1||front<=back)return;
    ashlar([[l,b],[r,b],[r,t],[l,t]],back,front,tint,chip);
  }
  const ochres=[0xacb2a0,0xc3c4ad,0xa9af9e,0x9fa99a,0xb5b9a5],wet=[0x607d74,0x587069,0x758b7d];
  const choose=a=>a[Math.floor(rand()*a.length)];
  const mouths=survey.ports.map(p=>({
    id:p.id,lip:p.lipHeight,wetWidth:p.clearWidth,c:(p.x-a.x)*tangent[0]+(p.y-a.y)/D*tangent[1]
  })).sort((p,q)=>p.c-q.c);
  const distance=mouths[1].c-mouths[0].c,inner=Math.min(48,distance*.42),ringWidth=Math.min(13,distance*.103);
  const spring=crest-73,rise=crest-17-spring,back=-53,front=4;
  const lo=mouths[0].c-inner-31,hi=mouths[1].c+inner+31;
  const piers=[[lo,mouths[0].c-inner],[mouths[0].c+inner,mouths[1].c-inner],[mouths[1].c+inner,hi]];
  for(const [i,[l,r]] of piers.entries()){
    let bottom=water-57;
    for(const top of [water-14,water+4,spring-14,spring-3]){
      if(top<=bottom)continue;
      const puff=top<=water?4:0;
      block(l-(i===0?puff:0)+.65,r+(i===2?puff:0)-.65,bottom+.65,top-.65,back-4,front+(puff||rand()*3),choose(top<=water+4?wet:ochres));
      bottom=top;
    }
    block(l-(i===0?3.8:0),r+(i===2?3.8:0),spring-5,spring+1,back-1,front+6.2,0xc8c1a5,1);
    if(i===1){
      const x=(l+r)*.5,b=water-39,h=water+27,c=color(0x819288);
      const base=[[l+1,b,front+3],[r-1,b,front+3],[x,b,front+38]];
      const lip=base.map(p=>[p[0],h,p[2]]);lip[2][1]-=11;
      face(stone,lip.slice().reverse(),c);
      for(let j=0;j<3;j++)face(stone,[base[j],lip[j],lip[(j+1)%3],base[(j+1)%3]],c);
    }
  }
  // Concentric voussoirs follow a segmental elliptical barrel, rather than a
  // black painted aperture. Each opening has a second ring recessed in shadow.
  for(const [index,mouth] of mouths.entries()){
    const cx=mouth.c;
    const point=(angle,r,h)=>[cx+Math.cos(angle)*r,spring+Math.sin(angle)*h];
    const count=15;
    for(let i=0;i<count;i++){
      const low=i*Math.PI/count,high=(i+1)*Math.PI/count,alpha=low+.003,beta=high-.003;
      const key=i===7,salient=ringWidth+(key?2:0);
      const polygon=(r,thick)=>[point(alpha,r,rise),point(alpha,r+thick,rise+thick*.82),
        point(beta,r+thick,rise+thick*.82),point(beta,r,rise)];
      ashlar(polygon(inner,ringWidth),back,-8,choose([0x4e645f,0x5b7166,0x53695d]),1);
      ashlar(polygon(inner,salient),-9,front+(key?10:3)+rand()*1.6,key?0xb9bca5:choose([0x8d9d91,0x85988d,0x9ca898]),1.45);
      const outside0=point(low,inner+ringWidth+1,rise+ringWidth*.82+1),
        outside1=point(high,inner+ringWidth+1,rise+ringWidth*.82+1);
      if(crest-2-Math.max(outside0[1],outside1[1])>1)
        ashlar([outside1,outside0,[outside0[0],crest-2],[outside1[0],crest-2]],back+1,front-2.5,choose(ochres),.65);
    }
    const joint=index?hi-4:lo+6;
    block(joint-4,joint+4,spring+3,crest-3,back+10,front+1,choose(wet),1.3);
    // Carried on the outside haunch, the higher chute can discharge above an
    // open lower vault. The surveyed ballistic sheet begins at outward=0.
    const lip=mouth.lip-.28,half=mouth.wetWidth/2+1.4,side=index?1:-1;
    for(const [rear,nose] of [[-64,-35.5],[-36,-9],[-9.5,0]]){
      block(cx-half-3.3,cx+half+3.3,lip-6,lip,rear,nose,0x718880,.6);
      for(const bank of [-1,1]){
        const line=cx+bank*(half+2);
        block(line-1.7,line+1.7,lip-.8,lip+3.4,rear,nose-.6,0x8a9991,.45);
      }
    }
    const bearing=cx+side*(inner+4),toe=cx-side*half*.56;
    for(const z of [-45,-19]){
      const shape=[[toe,lip-6],[toe+side*2.5,lip-10],[bearing,lip-23],[bearing,lip-5.3]];
      ashlar(side>0?shape:shape.reverse(),z-3.6,z+3.6,0x788880,.75);
    }
  }
  // The spandrels stop at the outer voussoirs. Bond the three spaces between
  // adjacent lobes without putting a single vertical wall through an opening.
  const ext=inner+ringWidth+1;
  for(const [l,r] of [[lo,mouths[0].c-ext],[mouths[0].c+ext,mouths[1].c-ext],[mouths[1].c+ext,hi]])
    for(const [b,h] of [[spring+1,crest-39],[crest-38,crest-2]])block(l+.4,r-.4,b,h,back,front-1.5,choose(ochres),1.2);
  // The actual walking surface runs from the hillside to the face. Grade each
  // pavement vertex to the same survey as the capsule, including the two returns.
  const deck=survey.deck,halfAt=n=>survey.deckHalf?.(n)??deck.half;
  const topAt=(u,n)=>survey.deckHeight(u,n,terrain.baseHeight);
  const bedAt=(u,n)=>{const p=survey.point(u,n);return terrain.baseHeight(p.x,p.y);};
  const knots=[deck.rear,deck.rear+26,deck.rear+56,deck.rear+87,deck.ledge,-81,-55,-27,deck.front];
  for(let k=1;k<knots.length;k++){
    const a=knots[k-1],b=knots[k],approach=b<=deck.ledge;
    const cuts=[-1];let u=-deck.half+(k%2?21:38);
    while(u<deck.half-13){cuts.push(u/deck.half);u+=35+rand()*13;}cuts.push(1);
    for(let j=1;j<cuts.length;j++){
      const l=cuts[j-1],r=cuts[j];
      const corner=(f,z,lift)=>{const x=f*halfAt(z);return [x,topAt(x,z)+lift,z];};
      const paving=(left,right,z0,z1,lift)=>[
        corner(left,z0,lift),corner(left,z1,lift),corner(right,z1,lift),corner(right,z0,lift)];
      // Thin bedding remains visible in open seams. The approach's outer
      // stones are lichen-stained where the forest floor meets its loose edge.
      face(stone,paving(l,r,a,b,-1.15),color(0x66705e));
      const courseMid=(l+r)*.5,edge=Math.abs(courseMid);
      const track=Math.abs(courseMid-.17*Math.sin(k*.65))<.35;
      const dark=k===1||edge>.76||approach&&rand()<.20;
      const surface=dark?[0x71836e,0x82917a,0x728273]:track?[0x9fa69b,0xa8aca0,0x969f95]:[0x8b9889,0x828f84,0x929e92];
      face(stone,paving(l+.48/deck.half,r-.48/deck.half,a+.55,b-.55,.02+rand()*.28),color(choose(surface),.86+rand()*.13));
    }
    for(const side of [-1,1]){
      const xa=side*halfAt(a),xb=side*halfAt(b);
      const ta=topAt(xa,a),tb=topAt(xb,b),ba=Math.min(ta-3,bedAt(xa,a)-5),bb=Math.min(tb-3,bedAt(xb,b)-5);
      const layers=Math.max(1,Math.ceil(Math.max(ta-ba,tb-bb)/27));
      for(let i=0;i<layers;i++){
        const p=i/layers,q=(i+1)/layers;
        const points=[[xa,ba+(ta-ba)*p,a],[xb,bb+(tb-bb)*p,b],
          [xb,bb+(tb-bb)*q,b],[xa,ba+(ta-ba)*q,a]];
        face(stone,side<0?points:points.reverse(),color(choose(p<.28?wet:ochres),.82+.1*rand()));
      }
    }
  }
  const run=hi-lo,slabs=10;
  for(let i=0;i<slabs;i++){
    const l=lo+run*i/slabs,r=lo+run*(i+1)/slabs,broken=i===0||i===1;
    block(l+.5,r-.5,crest-1.7,crest+1.3+(broken?-.8:0),-9,front+5-(broken?4:0),choose([0x95a291,0x849688,0xa7ad9a]),1.4);
  }
  // A parapet with its missing centre exposes both crowns to the field camera.
  for(const [x,breadth,height] of [[lo+2,18,13],[lo+24,18,7],[hi-20,27,9],[hi+3,22,25]]){
    block(x-breadth/2,x+breadth/2,crest+3,crest+height+4,-39,-19,choose(ochres),2);
    if(height>10)block(x-breadth/2-1.8,x+breadth/2+1.8,crest+height+4.2,crest+height+8,-42,-17,0xc8bea2,1);
  }
  const central=(mouths[0].c+mouths[1].c)*.5;
  function strip(b,a,v,w,c){
    const axis=new T.Vector3(v[0]-a[0],v[1]-a[1],v[2]-a[2]).normalize();
    const right=new T.Vector3().crossVectors(axis,Math.abs(axis.y)>.9?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize().multiplyScalar(w*.5);
    const up=new T.Vector3().crossVectors(axis,right).normalize().multiplyScalar(w*.5);
    const offset=(p,s,t)=>[p[0]+s*right.x+t*up.x,p[1]+s*right.y+t*up.y,p[2]+s*right.z+t*up.z];
    const corners=[[1,1],[-1,1],[-1,-1],[1,-1]];
    for(let i=0;i<4;i++){const j=(i+1)%4;face(b,[offset(a,...corners[i]),offset(a,...corners[j]),offset(v,...corners[j]),offset(v,...corners[i])],c);}
  }
  // One battered bronze survey scale pinned to the cutwater. Slim tie-bars
  // belong on the crest; the dark space below the spring line stays uninterrupted.
  const gauge=color(0x7e6250),highlight=color(0xb9a47c);
  strip(iron,[central,spring+4,front+4],[central,crest-7,front+4],4.5,gauge);
  for(let i=0;i<7;i++){
    const y=spring+9+i*7.8;strip(iron,[central-1,y,front+6.5],[central+(i%3?4:7),y,front+6.5],1.4,highlight);
  }
  for(const [u,span] of [[lo+4,27],[hi-40,38]]){
    const p=[u,crest+13,-29],q=[u+span,crest+13,-29],c=color(0x646e61);
    strip(iron,[u,crest+4,-29],p,3.2,c);strip(iron,p,q,2.5,c);
    strip(iron,[u+span,crest+4,-29],q,3.2,c);
  }
  // Opaque moss shelves and individual blades give the failed joints readable
  // silhouettes without extra alpha layers over the water.
  const greens=[0x527443,0x667f43,0x7f8b46,0x476a41];
  for(const [x,size,h] of [[lo+8,1,crest+4],[lo+33,.86,crest+4],[central+5,.65,crest+4],[hi-19,1.05,crest+4]]){
    for(let i=0;i<8;i++){
      const rad=i*2.39996,span=(9+rand()*12)*size,dx=Math.cos(rad)*span,dz=Math.sin(rad)*span;
      const p=[x+rand()*5,h+1,-5+rand()*5],length=(5+rand()*13)*size,b=2.1*size;
      const q=[p[0]+dx*.58,p[1]+length,p[2]+dz*.58],end=[p[0]+dx,p[1]+length*.55,p[2]+dz];
      const l=[q[0]-Math.sin(rad)*b,q[1]-1,q[2]+Math.cos(rad)*b],r=[q[0]+Math.sin(rad)*b,q[1]-1,q[2]-Math.cos(rad)*b];
      const c=color(choose(greens));face(plants,[p,l,q],c);face(plants,[l,end,q],c);face(plants,[p,q,r],c);face(plants,[q,end,r],c);
    }
    const drop=(14+rand()*22)*size,p=[x+2,h,front+4],q=[x-.6,h-drop*.5,front+7],end=[x+2,h-drop,front+7.3];
    strip(plants,p,q,1.3,color(0x546047));strip(plants,q,end,.9,color(0x546047));
    for(let j=0;j<5;j++){
      const b=lerp(q,end,j/5),sign=j%2?1:-1;face(plants,[b,[b[0]+sign*4,b[1]+1,b[2]+.3],[b[0]+sign*6,b[1]-4.5,b[2]+1]],color(choose(greens)));
    }
  }
  for(const b of groups){
    const g=new T.BufferGeometry();geometries.push(g);
    g.setIndex(b.indices);g.setAttribute('position',new T.Float32BufferAttribute(b.vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(b.rgb,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
    g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new T.Mesh(g,b.material);mesh.name=b.label;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  }
  return {root,ready,dispose(){
    disposed=true;root.removeFromParent();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();
  }};
}
