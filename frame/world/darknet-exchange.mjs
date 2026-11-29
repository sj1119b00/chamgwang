import {workshop} from './workshop-kit.mjs';

const D=.58,TAU=2*Math.PI;
const mix=(a,b,u)=>a+(b-a)*u;

// The deck stays solid for actors on the street. The sightline opens only on
// fragments physically in front of a courier below. Its packed-depth pass uses
// the same aperture, so the original sprite and its boots remain visible.
function inspectionWindow(T,root){
  const uniform={value:new T.Vector4()},meshes=[],depth=new T.MeshDepthMaterial({
    depthPacking:T.RGBADepthPacking,blending:T.NoBlending,side:T.DoubleSide
  });
  function patch(m,depthPass){
    const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer);
      shader.uniforms.dispatchActor=uniform;
      shader.vertexShader='varying vec3 exchangeWorld;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        vec4 exchangeVertex=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          exchangeVertex=instanceMatrix*exchangeVertex;
        #endif
        exchangeWorld=(modelMatrix*exchangeVertex).xyz;
        #include <project_vertex>`);
      shader.fragmentShader='varying vec3 exchangeWorld; uniform vec4 dispatchActor;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
        #include <alphatest_fragment>
        if(dispatchActor.w>.5){
          vec3 delta=exchangeWorld-dispatchActor.xyz;
          float closer=dot(delta.yz,vec2(.58,.8146165));
          float up=dot(delta.yz,vec2(.8146165,-.58));
          // A distant street panel opens far enough to read the route. A desk
          // beside the actor loses only fragments crossing the body itself.
          float distant=smoothstep(85.,210.,closer);
          vec2 r=abs(vec2(delta.x/mix(34.,153.,distant),(up-92.)/mix(106.,192.,distant)));
          float edge=pow(pow(r.x,4.)+pow(r.y,4.),.25);
          if(delta.y>8.&&closer>18.&&edge<1.){
            ${depthPass?'if(edge<.97)discard;':`
              float dither=fract(dot(mod(floor(gl_FragCoord.xy),vec2(4.)),vec2(.25,.4375)));
              if(dither+.02>smoothstep(.85,1.,edge))discard;`}
          }
        }`);
    };
    m.customProgramCacheKey=()=>key+' dispatch aperture '+(depthPass?'depth':'colour');
  }
  const materials=new Set();patch(depth,true);
  root.traverse(o=>{
    if(!o.isMesh)return;
    if(!materials.has(o.material)){materials.add(o.material);patch(o.material,false);}
    o.userData.actorWindowDepth=depth;o.userData.actorWindowActive=false;meshes.push(o);
  });
  let active=false;
  return {update(hero,h,enabled){
    if(enabled)uniform.value.set(hero.x,h,hero.gy/D,1);
    else uniform.value.w=0;
    if(active===enabled)return;
    active=enabled;root.userData.actorWindowActive=active;
    for(const mesh of meshes)mesh.userData.actorWindowActive=active;
  },dispose(){depth.dispose();}};
}

// Positive s follows the existing O→A street, positive q faces the market.
// The survey and both simulation floors use this same unsquashed coordinate frame.
export function createDispatchExchange(T,map,terrain,textures){
  const h=terrain.dispatchHall,kit=workshop(T,{palette:true}),{root,mat,box,bar,drum,hoop,group}=kit;
  root.name='Darknet / lower cable dispatch exchange';
  const o=terrain.origin,zero=h.point(0,0),east=h.point(1,0);
  root.position.set(zero.x-o.x,0,(zero.y-o.y)/D);
  root.rotation.y=Math.atan2((zero.y-east.y)/D,east.x-zero.x);
  const low=h.low,[s0,s1,q0,q1]=h.deck,[c0,c1,back,front]=h.court;
  const upper=group(root),lower=group(root),flight=group(root),transit=group(root);
  upper.name='Retained router street / glazed stringers';
  lower.name='Lower dispatch bays and switching court';
  flight.name='Two open dispatch stairways';transit.name='Suspended dispatch carrier';
  const steel=mat(0x344050,.63,.49),steelBlue=mat(0x48576a,.67,.47),edge=mat(0x9ca4a5,.71,.36);
  const bronze=mat(0x9a7048,.65,.43),rubber=mat(0x212531,.19,.78),paint=mat(0xbe925d,.52,.52);
  const shell=mat(0x63516e,.51,.55),linen=mat(0x895969,.11,.84),navy=mat(0x33434d,.17,.76);
  const skin=mat(0xa98879,.10,.72),white=mat(0xb4b3ab,.43,.49);
  const glow=(base,c)=>mat(base,.27,.35,{emissive:c,emissiveIntensity:1.35});
  const cyan=glow(0x468b9a,0x08c1de),amber=glow(0xd4a05a,0xed8635),violet=glow(0x865685,0xc32eaa);
  const plate=kit.own(new T.MeshStandardMaterial({map:textures.slabs,color:0xa6aab4,
    vertexColors:true,roughness:.49,metalness:.36,side:T.DoubleSide}));
  // Recess lighting falls on the wet metal around the same dispatch windows,
  // guide lamps and selector mast the player can see. Retain the wet-plate
  // grain even in the complete directional shadow of the upper street.
  plate.onBeforeCompile=shader=>{
    shader.uniforms.exchangeDesk={value:new T.Vector2(h.fixture.s,h.fixture.q)};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 exchangePlate;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nexchangePlate=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 exchangePlate;uniform vec2 exchangeDesk;
      float relayPool(vec2 delta,vec2 extent){vec2 v=delta/extent;return exp(-dot(v,v));}`)
      .replace('#include <map_fragment>',`
        vec3 wetPrint=texture2D(map,vMapUv).rgb;
        float grain=clamp(dot(wetPrint,vec3(.25,.58,.17))*3.4,0.,1.);
        diffuseColor.rgb*=mix(vec3(.43,.46,.54),vec3(1.),grain);
        float groove=min(abs(mod(exchangePlate.x+16.,98.)-49.),abs(mod(exchangePlate.z+21.,126.)-63.));
        diffuseColor.rgb*=.71+.29*smoothstep(.7,2.2,groove);`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float under=1.-smoothstep(-150.,45.,exchangePlate.y);
        vec2 p=exchangePlate.xz;
        float amberPool=relayPool(vec2(p.x-1033.,abs(p.y)-410.),vec2(79.,137.));
        float bluePool=relayPool(vec2(p.x-680.,abs(p.y)-410.),vec2(88.,141.));
        float deskPool=relayPool(p-exchangeDesk,vec2(146.,96.));
        float linearLamp=exp(-abs(abs(p.y)-363.)/60.);
        vec3 light=mix(vec3(.042,.050,.072),vec3(.046,.077,.103),under);
        light+=under*(amberPool*vec3(.25,.092,.027)+bluePool*vec3(.012,.18,.27)+deskPool*vec3(.015,.155,.19));
        light+=linearLamp*vec3(.028,.032,.041);
        totalEmissiveRadiance+=light*mix(.51,1.4,grain);`);
  };
  const wall=kit.own(new T.MeshStandardMaterial({map:textures.wall,color:0x8d8a9c,
    emissiveMap:textures.wall,emissive:0x8d7fa7,emissiveIntensity:.23,vertexColors:true,roughness:.68,metalness:.27,side:T.DoubleSide}));
  const shade=kit.own(new T.MeshStandardMaterial({vertexColors:true,roughness:.64,metalness:.33,side:T.DoubleSide}));
  // One continuous, surveyed sheet plan across the avenue and its two aprons.
  // Alpha stores roughness, including worn joints and patches of retained water.
  const streetPlate=kit.own(new T.MeshStandardMaterial({map:textures.berth,roughness:1,metalness:.36,side:T.DoubleSide}));
  streetPlate.name='Darknet upper dispatch road / steel';
  streetPlate.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 servicePlate=texture2D(map,vMapUv);
      diffuseColor.rgb*=servicePlate.rgb;`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=servicePlate.a;');
  };
  const batches=new Map(),tone=new T.Color();
  function face(parent,m,verts,tint,scale=205){
    const id=parent.id+':'+m.id;
    if(!batches.has(id))batches.set(id,{parent,m,positions:[],colors:[],uv:[]});
    const g=batches.get(id),p=verts[0],a=new T.Vector3(...verts[1]).sub(new T.Vector3(...p));
    const n=a.cross(new T.Vector3(...verts[2]).sub(new T.Vector3(...p)));
    const flat=Math.abs(n.y)>=Math.max(Math.abs(n.x),Math.abs(n.z)),side=Math.abs(n.x)>Math.abs(n.z);
    tone.set(tint);
    for(let i=1;i+1<verts.length;i++)for(const j of [0,i,i+1]){
      const v=verts[j];g.positions.push(...v);g.colors.push(tone.r,tone.g,tone.b);
      if(m===streetPlate)g.uv.push((v[0]-335)/1095,1-(v[2]+365)/730);
      else g.uv.push((flat||!side?v[0]:v[2])/scale,(flat?v[2]:v[1])/scale);
    }
  }
  function top(s,q){const p=h.point(s,q);return h.upperHeight(p.x,p.y);}
  function cap(parent,m,s,q,y,w,d,height){box(parent,m,s,y+height*.5,q,w,height,d);}
  function rope(g,m,from,to,droop,width){
    let prev=from;
    for(let i=1;i<=8;i++){const f=i/8,next=from.map((v,k)=>mix(v,to[k],f)-(k===1?4*droop*f*(1-f):0));
      bar(g,m,prev,next,width,width,true);prev=next;}
  }
  const pal=[0xabc0c7,0xbfcbd1,0xa2aebc,0xb2b5bf];
  // Keep the original top grade. Narrow, framed plates and a distinct rim
  // expose the opening below without drawing a false path across either stair.
  function upperSlab([s0,s1,q0,q1]){
    const ns=Math.ceil((s1-s0)/52),nq=Math.ceil((q1-q0)/49);
    for(let i=0;i<ns;i++)for(let j=0;j<nq;j++){
      const l=mix(s0,s1,i/ns),r=mix(s0,s1,(i+1)/ns),b=mix(q0,q1,j/nq),f=mix(q0,q1,(j+1)/nq);
      const p=[[l,b],[l,f],[r,f],[r,b]].map(([s,q])=>[s,top(s,q)+2.1,q]);
      face(upper,streetPlate,p,0xffffff);
      face(upper,shade,p.map(v=>[v[0],v[1]-18.5,v[2]]).reverse(),0x343844);
      for(const [k,outer] of [[0,i===0],[1,j===nq-1],[2,i===ns-1],[3,j===0]])if(outer){
        const a=p[k],b=p[(k+1)%4];face(upper,shade,[a,b,[b[0],b[1]-18.5,b[2]],[a[0],a[1]-18.5,a[2]]],0x565363);
      }
    }
  }
  upperSlab(h.deck);for(const apron of h.aprons||[])upperSlab(apron);
  for(const side of [-1,1]){
    const q=side<0?q0:q1,spans=8;
    for(let i=0;i<spans;i++){
      const l=mix(s0,s1,i/spans),r=mix(s0,s1,(i+1)/spans),y=top(l,q),z=top(r,q);
      const at=(s,height)=>[s,(s===l?y:z)+height,q];
      bar(upper,steel,at(l,-12),at(r,-12),18,17);bar(upper,steelBlue,at(l,-47),at(r,-47),12,18);
      bar(upper,bronze,at(l,-45),at(r,-15),6,6);bar(upper,rubber,at(l,-10),at(l,-50),9,16);
      bar(upper,edge,at(l,56),at(r,56),6,7);bar(upper,steelBlue,at(l,29),at(r,29),4,5);
      cap(upper,steel,l,q,y-6,9,11,65);
      if(i%2===0){
        cap(upper,bronze,l,q,y+55,14,15,10);cap(upper,amber,l,q,y+65,10,10,13);
        const m=side>0?cyan:violet;bar(upper,m,at(l+0,-22),at(r,-22),3.2,4);
      }
    }
  }
  // Octagonal apron corners and dark aggregate beneath the floor carry its
  // weight to the city foundation. The lower walk follows the surveyed top.
  for(let i=0;i<6;i++)for(let j=0;j<14;j++){
    const l=mix(c0,c1,i/6),r=mix(c0,c1,(i+1)/6),b=mix(back,front,j/14),f=mix(back,front,(j+1)/14);
    face(lower,plate,[[l,low,b],[l,low,f],[r,low,f],[r,low,b]],pal[(i+Math.floor(j/2))%4],255);
    if(i===0||i===5){const s=i===0?l:r;face(lower,wall,[[s,low,b],[s,low-70,b],[s,low-70,f],[s,low,f]],0x697686,180);}
    if(j===0||j===13){const q=j===0?b:f;face(lower,shade,[[l,low,q],[r,low,q],[r,low-38,q],[l,low-38,q]],0x586578);}
  }
  for(const s of [c0+13,c1-13])for(let q=back+41;q<front-96;q+=136){
    bar(lower,rubber,[s,low+.4,q],[s,low+.4,q+99],11,3);
    bar(lower,steelBlue,[s,low+1.9,q],[s,low+1.9,q+99],6,2);
    if(Math.abs(q)>365)bar(lower,cyan,[s,low+2.8,q+10],[s,low+2.8,q+33],3.6,2);
  }
  // Braced caissons appear only where the slab projects over the excavated
  // foundation. Four waist-high guard runs frame the open public sorting court.
  for(const q of [back+3,front-3])for(const s of [c0+5,c1-5]){
    const at=h.point(s,q),bed=h.bed(at.x,at.y,h.upperHeight(at.x,at.y));
    if(bed<low-26){
      cap(lower,steelBlue,s,q,bed-3,33,33,low-bed-10);
      cap(lower,bronze,s,q,low-29,41,40,8);
      bar(lower,edge,[s,bed+4,q],[s+(s<c0+40?35:-35),low-16,q],8,8);
    }
  }
  for(const q of [back+3,front-3])for(let i=0;i<7;i++){
    const l=mix(c0+4,c1-4,i/7),r=mix(c0+4,c1-4,(i+1)/7);
    if(h.stairs.some(k=>k.points.some(p=>p.h<low+150&&Math.hypot(p.s-(l+r)*.5,p.q-q)<k.half+42)))continue;
    cap(lower,steelBlue,l,q,low,7,8,47);
    bar(lower,edge,[l,low+44,q],[r,low+44,q],5,5);
    bar(lower,bronze,[l,low+21,q],[r,low+21,q],3,3);
    if(i%2===0)cap(lower,violet,l,q,low+42,8,8,6);
  }
  function rail(run,side){
    const path=run.points,last=path.length-1;
    let previous=null,stations=0;
    for(let i=0;i<=last;i++){
      const p=path[i];
      if(i<last&&previous&&Math.hypot(p.s-previous.s,p.q-previous.q)<85)continue;
      const w=side*(run.half-3),foot=[p.s+p.ns*w,p.h,p.q+p.nq*w],raise=(v,r)=>[v[0],v[1]+r,v[2]];
      bar(flight,steel,raise(foot,-9),raise(foot,46),6,7);
      if(previous){
        bar(flight,edge,raise(previous.foot,44),raise(foot,44),5.5,5.5);
        bar(flight,rubber,raise(previous.foot,21),raise(foot,21),3.3,3.3);
        if(stations%3===2)bar(flight,amber,raise(foot,33),raise(foot,47),6,6);
      }
      previous={s:p.s,q:p.q,foot};stations++;
    }
  }
  for(const run of h.stairs){
    // Use real riser noses every ~29 units. Their bearing surfaces deviate
    // from the walk grade by at most half a tread's rise.
    const row=run.points,stops=[row[0]];let dist=0;
    const p=run.top,dir=run.topFirst?-1:1,w=run.half;
    const landing=(reach,side)=>{
      const s=p.s+p.nq*dir*reach+p.ns*side*w,q=p.q-p.ns*dir*reach+p.nq*side*w;
      return [s,top(s,q)+2.2,q];
    };
    face(flight,plate,[landing(0,-1),landing(0,1),landing(75,1),landing(75,-1)],0xb3bcc2);
    for(let i=1;i<row.length;i++){
      const p=row[i];dist+=Math.hypot(p.s-row[i-1].s,p.q-row[i-1].q);
      if(dist>=27||i===row.length-1){stops.push(p);dist=0;}
    }
    for(let i=1;i<stops.length;i++){
      const a=stops[i-1],b=stops[i],y=(a.h+b.h)/2+.25;
      const vertex=(p,k,rise)=>[p.s+p.ns*k,rise,p.q+p.nq*k],w=run.half;
      const l=vertex(a,-w,y),r=vertex(a,w,y),u=vertex(b,w,y),v=vertex(b,-w,y);
      face(flight,plate,[l,r,u,v],pal[i%4],235);
      const lip=b.h>a.h?[v,u]:[l,r];
      face(flight,shade,[...lip,[lip[1][0],y-Math.abs(b.h-a.h)-3,lip[1][2]],[lip[0][0],y-Math.abs(b.h-a.h)-3,lip[0][2]]],0x687784);
      bar(flight,i%5===0?paint:edge,lip[0],lip[1],2.5,4);
      for(const k of [-w,w]){
        const u=vertex(a,k,a.h),v=vertex(b,k,b.h);
        face(flight,shade,[u,v,[v[0],v[1]-21,v[2]],[u[0],u[1]-21,u[2]]],0x354151);
      }
    }
    for(const side of [-1,1])rail(run,side);
  }
  function post(s,q){
    const y=top(s,Math.sign(q)*354)-19;
    cap(lower,steel,s,q,low,20,18,y-low);
    for(const x of [-7,7])bar(lower,edge,[s+x,low+5,q-5],[s+x,y,q-5],4,4);
    for(const ht of [low+11,low+101,y-38])cap(lower,bronze,s,q,ht,23,21,6);
    cap(lower,steelBlue,s,q,y-23,27,24,19);
    const side=Math.sign(q);bar(lower,side>0?amber:violet,[s,low+66,q+side*10],[s,low+118,q+side*10],4.8,3.6);
  }
  // Closed volumes and lintels use the survey footprints. The service stalls
  // have back walls, occupied recesses and a glazed, projecting weather hood.
  function operator(s,q,facing,coat,sitting){
    const y=low+(sitting?23:0),scale=sitting?.84:.96;
    const body=(x,dy,z)=>[s+x*scale,y+dy*scale,q+z*scale*facing];
    const beam=(m,a,b,w)=>bar(lower,m,body(...a),body(...b),w*scale,w*scale,true);
    beam(navy,[-6,6,0],[-5,41,0],9);beam(navy,[7,6,2],[6,42,0],9);
    const ring=(ht,rx,rz)=>Array.from({length:8},(_,i)=>body(Math.cos(i*TAU/8)*rx,ht,Math.sin(i*TAU/8)*rz));
    const skirt=ring(38,14,8),chest=ring(76,13,8),neck=ring(88,11,6);
    for(let i=0;i<8;i++){const j=(i+1)%8;for(const [a,b] of [[skirt,chest],[chest,neck]])face(lower,shade,[a[i],a[j],b[j],b[i]],coat);}
    const helmet=ring(105,11.5,9),base=ring(89,9.5,8),crown=ring(110,7,4.5);
    for(let i=0;i<8;i++){const j=(i+1)%8;face(lower,shade,[base[i],base[j],helmet[j],helmet[i]],0x9b897a);
      face(lower,shade,[helmet[i],helmet[j],crown[j],crown[i]],0x434652);}
    beam(steel,[-11,101,6],[11,101,6],4);beam(cyan,[-6,101,8],[7,101,8],2);
    beam(linen,[-12,76,0],[-18,61,6],8);beam(navy,[-18,61,6],[-8,62,14],6);
    beam(linen,[12,77,1],[15,64,9],8);beam(skin,[15,64,9],[11,66,16],5);
  }
  function kiosk(w,index){
    const {s,q,halfS:ws,halfQ:wq}=w,side=Math.sign(q),outer=q+side*wq,inner=q-side*wq;
    const y=low,l=s-ws,r=s+ws;
    face(lower,wall,[[l,y,inner],[r,y,inner],[r,y+138,inner],[l,y+138,inner]],0x9c83aa,150);
    for(const x of [l+3,r-3]){
      cap(lower,steel,x,q,y,5,wq*2,145);cap(lower,bronze,x,outer-side*4,y+20,6,6,95);
      bar(lower,edge,[x,y+114,inner],[x,y+145,outer],5);
    }
    cap(lower,steelBlue,s,q,y+140,ws*2+4,wq*2+2,9);
    const m=index%2?amber:cyan;
    box(lower,rubber,s,y+101,inner+side*2,ws*1.78,54,4);
    box(lower,m,s,y+99,inner+side*5,ws*1.49,29,3);
    for(const offset of [-17,0,17])box(lower,steel,s+offset,y+99,inner+side*7,3.5,31,5);
    for(let i=0;i<4;i++){
      const x=s-ws+12+i*(ws*2-22)/3;
      bar(lower,steel,[x,y+145,inner],[x,y+153,outer],4.5);
    }
    cap(lower,steelBlue,s,outer-side*4,y,ws*2-6,10,55);
    cap(lower,bronze,s,outer-side*4,y+55,ws*2-4,12,4);
    cap(lower,rubber,s-18,outer-side*9,y+59,26,10,15);
    cap(lower,m,s-18,outer-side*3,y+68,21,2,4);
    for(let i=0;i<4;i++)cap(lower,index%2?violet:edge,s+10+i*5,inner+side*3,y+83+i%3*5,3,2,25);
    operator(s+7,q-side*3,side,index%2?0x8b6357:0x4f7176,index%2===0);
    cap(lower,m,s,outer,y+125,ws*2-7,5,5);
  }
  let n=0;
  for(const w of h.walls){
    if(w.kind==='pier')post(w.s,w.q);
    if(w.kind==='kiosk')kiosk(w,n++);
    if(w.kind==='lintel'){
      const s=w.s,q=w.q,side=Math.sign(q);
      cap(lower,steelBlue,s,q,low+142,2*w.halfS,2*w.halfQ,17);
      cap(lower,side>0?amber:violet,s,q+side*w.halfQ,low+145,2*w.halfS-11,4,4);
      for(const k of [-1,1])bar(lower,bronze,[s+k*(w.halfS-3),low+144,q],[s+k*(w.halfS-3),low+122,q-side*9],4);
    }
  }
  // Parallel signal conduits with ceramic cable shoes and suspended messenger.
  // Keep the car to the side of the usable aisle and its hoist above the stalls.
  for(const side of [-1,1]){
    const s=side<0?659:1060;
    const high=low+176;for(let i=0;i<5;i++){
      const b=mix(-358,358,i/5),f=mix(-358,358,(i+1)/5);
      for(const lift of [0,10])rope(lower,lift?bronze:rubber,[s,high+lift,b],[s,high+lift,f],7,4);
      box(lower,edge,s,high+11,b,18,7,7);bar(lower,steel,[s,high+11,b],[s,top(s,b)-19,b],5);
    }
  }
  box(transit,steelBlue,0,0,0,35,27,47);box(transit,paint,0,7,0,36,5,48);
  for(const x of [-13,13]){bar(transit,rubber,[x,12,-15],[0,31,-15],4);bar(transit,rubber,[x,12,15],[0,31,15],4);}
  box(transit,amber,0,-8,24,23,3,3);
  // The public line selector faces the surveyed prompt, with a round physical
  // carrier-phase dial, toggle throw and two socket lamps inside the desk.
  const {s:cs,q:cq,halfS:hs,halfQ:hq}=h.fixture;
  cap(lower,steel,cs,cq,low,hs*2,hq*2,12);
  cap(lower,shell,cs,cq,low+12,hs*2-5,hq*2-8,54);
  cap(lower,bronze,cs,cq,low+65,hs*2,hq*2,5);
  cap(lower,steelBlue,cs-hs+5,cq,low+70,9,hq*2-2,46);
  const dial=group(root,cs-hs+11,low+96,cq);dial.name='Live carrier phase / switching desk';
  hoop(lower,edge,cs-hs+10,low+96,cq,14,0,Math.PI/2);
  for(let i=0;i<8;i++){const rad=i*TAU/8,y=low+96+Math.cos(rad)*16,z=cq+Math.sin(rad)*16;
    box(lower,i===2||i===3?cyan:bronze,cs-hs+11,y,z,2,3.5,3.5);}
  box(dial,amber,0,6,0,3,13,2.8);
  const signal=group(root,cs+hs-2,low+83,cq+17);signal.name='Dispatch / ledger signal';
  drum(signal,cyan,0,0,0,4,13);
  const {s:ds,q:dq}=h.reader;
  const reader=h.point(ds,dq),dh=terrain.height(reader.x,reader.y);
  cap(upper,steelBlue,ds,dq,dh,21,20,12);cap(upper,steel,ds,dq,dh+12,11,12,70);
  cap(upper,bronze,ds,dq,dh+82,27,18,25);cap(upper,rubber,ds,dq-9,dh+86,20,2.6,12);
  const handoff=group(root,ds,dh+103,dq);handoff.name='Upper berth / packet accepted';
  cap(handoff,cyan,0,0,0,21,10,6);
  const receipt=group(root,cs+4,low+70,cq-13);receipt.name='Uncollected line packet';
  box(receipt,white,0,3,0,13,5,22);box(receipt,linen,0,5.8,0,5,1.3,22);
  // Transparent gaps between the four protective ribs expose the actual
  // illuminated relay drum from the street, making the lower station legible.
  const mastS=cs-hs+7,mastQ=cq-hq+8,mastBase=low+113;
  drum(lower,rubber,mastS,mastBase,mastQ,10,13);
  drum(lower,cyan,mastS,mastBase+27,mastQ,7,43);
  for(let i=0;i<4;i++){
    const angle=i*TAU/4,s=mastS+12*Math.cos(angle),q=mastQ+12*Math.sin(angle);
    bar(lower,edge,[s,mastBase+2,q],[s,mastBase+60,q],3,3);
    hoop(lower,i%2?cyan:bronze,mastS,mastBase+9+i*13,mastQ,12,Math.PI/2);
  }
  drum(lower,steelBlue,mastS,mastBase+60,mastQ,14,6);
  const placards=signs(T,kit,lower);
  for(const sign of [[680,146,371,'relay'],[1033,146,371,'sort'],[680,146,-371,'sort'],[cs,117,cq,'desk']]){
    const [s,y,q,text]=sign;placards(s,low+y,q,text,q<0?-1:1);
  }
  kit.finish();
  for(const b of batches.values()){
    const g=kit.own(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(b.colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
    g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.Mesh(g,b.m);m.castShadow=m.receiveShadow=true;m.name=b.m===streetPlate?'Market upper road / service steel':b.m===plate?'Oil-streaked walking plates':'Riveted exchange construction';b.parent.add(m);
  }
  batches.clear();
  const window=inspectionWindow(T,root);
  function update(dt,time){
    const state=map.dispatch;
    dial.rotation.x=(state?.phase??(time*.17)%1)*TAU;
    signal.visible=!!state?.aligned||state?.stage==='delivered';receipt.visible=!state||state.stage==='ready';
    handoff.visible=!!state&&state.stage!=='ready';
    const cycle=(.5-.5*Math.cos(time*.32));
    transit.position.set(1060,low+141,mix(-332,332,cycle));
    const p=typeof pl!=='undefined'?pl:null;
    const active=!!(p&&p.groundSupport&&p.groundSupport!=='street'&&!map.environmentRide);
    window.update(p,active?h.height(p.groundSupport,p.x,p.gy):0,active);
  }
  return {root,update,dispose(){window.dispose();root.removeFromParent();kit.dispose();}};
}

function signs(T,kit,parent){
  if(typeof document==='undefined')return ()=>{};
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=384;
  const c=canvas.getContext('2d'),labels=[['수신 배차','INCOMING   /   DISPATCH'],['중계 분류','ROUTING   /   05'],['회선 계량','CARRIER PHASE']];
  for(let i=0;i<labels.length;i++){
    const y=i*128;c.fillStyle='#111b29';c.fillRect(0,y,512,128);
    c.fillStyle=i===1?'#edb580':'#72dcec';c.fillRect(9,y+11,6,105);c.font='bold 53px sans-serif';c.fillText(labels[i][0],31,y+65);
    c.font='bold 23px sans-serif';c.fillStyle='#d6ccd7';c.fillText(labels[i][1],32,y+104);
    c.fillStyle='#58636d';for(let j=0;j<7;j++)c.fillRect(415+j*11,y+20,3+(j%3),82);
  }
  const t=kit.own(new T.CanvasTexture(canvas));t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  const m=kit.own(new T.MeshBasicMaterial({map:t,toneMapped:false,side:T.DoubleSide}));
  const vertices=[],uv=[];
  function draw(s,y,q,label,side){
    const index=['relay','sort','desk'].indexOf(label),w=label==='desk'?42:79,h=label==='desk'?11:20;
    const left=s-side*w*.5,right=s+side*w*.5;
    const verts=[[left,y,q],[right,y,q],[right,y+h,q],[left,y+h,q]];
    const lo=1-(index+1)/3,hi=1-index/3;
    for(const k of [0,1,2,0,2,3]){vertices.push(...verts[k]);uv.push([0,1,1,0][k],k<2?lo:hi);}
    if(label==='desk'){
      const g=kit.own(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();g.computeBoundingSphere();
      const o=new T.Mesh(g,m);o.name='Work order and carrier placards';parent.add(o);
    }
  }
  return draw;
}
