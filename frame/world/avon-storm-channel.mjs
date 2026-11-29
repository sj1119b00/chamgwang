// Water is clipped against the same two terrain triangles used for each
// 100-unit walking cell. A graded road bridge has a separate top and riverbed.
const D=.58,CELL=100;

function clip(poly,distance){
  const out=[];
  let a=poly.at(-1),da=distance(a);
  for(const b of poly){
    const db=distance(b);
    if((da>0)!==(db>0)){
      const t=da/(da-db);
      out.push(a.map((v,i)=>v+(b[i]-v)*t));
    }
    if(db>0)out.push(b);
    a=b;da=db;
  }
  return out;
}

function channelWater(T,survey,clock,opening){
  const make=new T.MeshStandardMaterial({color:0x526e69,roughness:.36,metalness:.12,
    transparent:true,opacity:.89,depthWrite:false});
  make.name='Avon storm channel / moving water';
  make.customProgramCacheKey=()=>'avon-storm-water/1';
  make.onBeforeCompile=shader=>{
    shader.uniforms.avonTime=clock;
    shader.uniforms.avonOutletOpening=opening;
    shader.uniforms.avonOutlet={value:new T.Vector2(survey.cfg.outfall,survey.point(survey.cfg.outfall,-survey.at(survey.cfg.outfall).half).z)};
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      attribute float channelDepth; varying vec2 flowXZ; varying float waterDepth;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      flowXZ=position.xz;waterDepth=channelDepth;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      uniform float avonTime;uniform float avonOutletOpening;uniform vec2 avonOutlet;varying vec2 flowXZ;varying float waterDepth;
      float flowHash(vec2 p){return fract(sin(dot(p,vec2(17.1,41.7)))*4375.3);}
      float flowNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(flowHash(i),flowHash(i+vec2(1,0)),f.x),mix(flowHash(i+vec2(0,1)),flowHash(i+1.),f.x),f.y);}
    `).replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=flowXZ;float time=avonTime;
      float reach=flowNoise(p*vec2(.0027,.0052)+vec2(-time*.032,.0));
      float flowPatch=flowNoise(p*vec2(.007,.009)+vec2(-time*.071,.013*time));
      vec2 jet=p-avonOutlet;
      float drain=exp(-pow((jet.x-max(0.,jet.y)*.28)/(43.+max(0.,jet.y)*.17),2.))
          *smoothstep(-22.,24.,jet.y)*(1.-smoothstep(210.,430.,jet.y))*avonOutletOpening;
      float surge=.20+.80*smoothstep(.20,.80,.5+.5*sin(time*.77+1.3*sin(time*.21)));
      float drift=flowNoise(p*vec2(.019,.026)+vec2(-time*.13,time*.03));
      float chop=flowNoise(p*vec2(.034,.055)+vec2(-time*.105,.0));
      float ripples=.52*sin(p.y*.149+drift*4.+p.x*.027-time*(1.4+drain))+
          .32*sin(p.y*.087-p.x*.065+flowPatch*7.-time*.84)+.16*sin(p.x*.102+p.y*.15-time*.91);
      float glints=smoothstep(.33,.83,ripples)*smoothstep(.29,.79,chop)*(.3+.7*reach);
      float eddy=sin(length(jet*vec2(.86,1.))*.205-time*3.6+drift*3.);
      float shoal=1.-smoothstep(1.,49.,waterDepth);
      diffuseColor.rgb*=mix(vec3(.44,.59,.62),vec3(1.24,1.02,.78),shoal);
      diffuseColor.rgb*=.79+.42*reach;
      diffuseColor.rgb+=vec3(.039,.057,.055)*glints+
          vec3(.077,.088,.084)*drain*surge*smoothstep(.14,.94,eddy)*smoothstep(.25,.82,chop);
      diffuseColor.a=mix(.86,.63,shoal);
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor+=flowPatch*.12+drain*surge*.11;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      normal=normalize(normal+mat3(viewMatrix)*vec3(.018*cos(p.x*.047+p.y*.016-time)*drift,
          0.,ripples*(.031+.075*drain*surge)));`);
  };
  return make;
}

export function civicStormChannel(T,terrain){
  const survey=terrain.stormChannel,origin=terrain.origin,root=new T.Group();
  root.name='Avon / municipal storm channel';
  const clock={value:0},opening={value:1},water=channelWater(T,survey,clock,opening);
  const structure=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.16,side:T.DoubleSide});
  structure.name='Avon storm channel / wet steel, dressed stone and old concrete';
  structure.customProgramCacheKey=()=>'avon-storm-fabric/1';
  structure.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 deckSurvey;varying vec3 wallP;varying vec3 civicDeck;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nwallP=position;civicDeck=deckSurvey;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 wallP;varying vec3 civicDeck;
      float avonHash(vec2 p){return fract(sin(dot(p,vec2(17.3,83.61)))*7567.4);}
      float avonGrain(vec2 p){vec2 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(avonHash(cell),avonHash(cell+vec2(1.,0.)),f.x),
                   mix(avonHash(cell+vec2(0.,1.)),avonHash(cell+1.),f.x),f.y);}
    `)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float fleck=fract(sin(dot(floor(wallP*1.31),vec3(3.19,16.51,7.23)))*617.9);
        float weather=sin(wallP.x*.09+.35*sin(wallP.z*.10)+.23*sin(wallP.y*.058));
        diffuseColor.rgb*=.90+.075*fleck+.049*weather;
        if(civicDeck.z>0.){
          float s=civicDeck.x,q=civicDeck.y,edge=civicDeck.z-abs(q);
          vec2 pos=civicDeck.xy;
          float coarse=avonGrain(pos*.019),aggregate=avonGrain(pos*.17);
          float runoff=avonGrain(pos*vec2(.018,.004))*.48+coarse*.52;
          vec2 seam=abs(fract(vec2((s+43.)/291.,q/158.+.5))-.5)*vec2(291.,158.);
          float margin=step(47.,edge), joint=1.-smoothstep(.9,3.4,min(seam.x,seam.y));
          float apron=1.-smoothstep(43.,49.,edge);
          vec3 surface=mix(vec3(.65,.69,.72),vec3(1.07,1.09,1.06),coarse);
          diffuseColor.rgb*=surface*(.76+.42*aggregate)*(.9+.18*runoff);
          diffuseColor.rgb*=1.-joint*(.47+.16*coarse);
          diffuseColor.rgb*=mix(.67+.32*runoff,1.,smoothstep(3.,28.,edge));
          diffuseColor.rgb+=vec3(.035,.03,.018)*apron;
          diffuseColor.rgb*=mix(1.,.60,1.-smoothstep(1.5,3.7,abs(edge-45.)));
          float stripe=(1.-smoothstep(1.5,4.,abs(q)))*step(.59,fract((s+31.)/198.))*margin;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.275,.215,.124),stripe*smoothstep(.20,.70,runoff)*.74);
          float grateS=abs(fract((s+67.)/414.)-.5)*414.;
          float grate=1.-smoothstep(0.,2.,max(grateS-19.,abs(edge-33.)-10.));
          diffuseColor.rgb*=mix(1.,.16+.52*smoothstep(.34,.64,fract((s+q*.16)/7.)),grate);
        }`);
  };
  const geos=[],bins=new Map(),pigments=new Map();
  const grade=(x,z)=>terrain.streetGrade(origin.x+x,origin.y+z*D);
  const bed=(x,z)=>terrain.baseHeight(origin.x+x,origin.y+z*D);
  function face(poly,tint,bridge=null){
    if(poly.length<3)return;
    const liquid=tint===null,column=Math.floor(poly[0][0]/1400),key=(liquid?'water':'works')+column;
    let bin=bins.get(key);if(!bin){bin={liquid,p:[],c:[],depth:[],deck:[]};bins.set(key,bin);}
    let c;
    if(!liquid){if(!pigments.has(tint))pigments.set(tint,new T.Color(tint));c=pigments.get(tint);}
    for(let i=1;i<poly.length-1;i++)for(const v of [poly[0],poly[i],poly[i+1]]){
      bin.p.push(v[0],v[1],v[2]);
      if(liquid)bin.depth.push(v[3]);else{
        bin.c.push(c.r,c.g,c.b);
        if(bridge){
          const dx=v[0]-bridge.x,dz=v[2]-bridge.z;
          bin.deck.push(dx*bridge.ux+dz*bridge.uz,-dx*bridge.uz+dz*bridge.ux,bridge.half);
        }else bin.deck.push(0,0,0);
      }
    }
  }
  const rows=(lo,hi,visit)=>{for(let n=Math.floor(lo/CELL)*CELL;n<hi;n+=CELL)visit(n);};
  // Use the production ground triangulation's diagonal. The boundary is the
  // exact linear zero of water height minus bed elevation inside each facet.
  rows(survey.first,survey.last,x=>{
    const s=survey.at(x),next=survey.at(x+CELL);
    const pad=Math.max(s.scale*s.outer,next.scale*next.outer)+200;
    rows(Math.min(s.z,next.z)-pad,Math.max(s.z,next.z)+pad,z=>{
      const v=(a,b)=>[a,survey.water(a),b,survey.water(a)-bed(a,b)];
      const a=v(x,z),b=v(x+CELL,z),c=v(x,z+CELL),d=v(x+CELL,z+CELL);
      for(const tri of [[a,c,b],[b,c,d]])face(clip(tri,v=>v[3]),null);
    });
  });
  function prism(a,b,c,d,drop,top,side,under=side){
    face([a,b,c,d],top);
    const lo=[a,b,c,d].map(([x,h,z])=>[x,h-drop,z]),hi=[a,b,c,d];
    for(let i=0;i<4;i++)face([hi[i],lo[i],lo[(i+1)%4],hi[(i+1)%4]],side);
    face(lo.reverse(),under);
  }
  function upright(x,z,y0,y1,w,d,tint){
    prism([x-w/2,y1,z-d/2],[x-w/2,y1,z+d/2],[x+w/2,y1,z+d/2],[x+w/2,y1,z-d/2],y1-y0,tint,tint);
  }
  function beam(a,b,w,h,tint){
    const dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz);
    if(l<.01)return;
    const corner=(p,v)=>[p[0]-dz/l*w*v,p[1],p[2]+dx/l*w*v];
    prism(corner(a,-.5),corner(a,.5),corner(b,.5),corner(b,-.5),h,tint,tint);
  }
  const brick=[0x94745d,0x8b7260,0xa18f75,0x8b7e6b],steel=[0x61645e,0x716957,0x596561,0x766c59];
  for(const bridge of survey.bridges){
    const {x,z,ux,uz,start,end,half}=bridge;
    const p=(s,q)=>[x+s*ux-q*uz,z+s*uz+q*ux];
    const xyz=(s,q,dy)=>{const [a,b]=p(s,q);return [a,grade(a,b)+dy,b];};
    const boundary=(v,k)=>k===0?(v[0]-x)*ux+(v[2]-z)*uz-start:k===1?end-(v[0]-x)*ux-(v[2]-z)*uz:
      k===2?half+(v[0]-x)*(-uz)+(v[2]-z)*ux:half-(v[0]-x)*(-uz)-(v[2]-z)*ux;
    const corners=[p(start,-half),p(start,half),p(end,-half),p(end,half)];
    rows(Math.min(...corners.map(p=>p[0])),Math.max(...corners.map(p=>p[0])),a=>{
      rows(Math.min(...corners.map(p=>p[1])),Math.max(...corners.map(p=>p[1])),b=>{
        const v=(x,z)=>[x,grade(x,z)+.70,z],A=v(a,b),B=v(a+CELL,b),C=v(a,b+CELL),E=v(a+CELL,b+CELL);
        for(let tri of [[A,C,B],[B,C,E]]){
          for(let k=0;k<4&&tri.length;k++)tri=clip(tri,v=>boundary(v,k));
          face(tri,0x666c6c,bridge);
          face(tri.map(([x,h,z])=>[x,h-22,z]).reverse(),0x535450);
        }
      });
    });
    // Load-bearing outer girders, guide kerbs and a pair of weathered concrete
    // footings sit above/below the actual waterline on each campaign road.
    const intervals=Math.ceil((end-start)/92);
    for(const f of [-1,1])for(let j=0;j<intervals;j++){
      const a=start+(end-start)*j/intervals,b=start+(end-start)*(j+1)/intervals,q=f*(half-6);
      beam(xyz(a,q,.4),xyz(b,q,.4),17,31,0x656661);
      beam(xyz(a,q,-26),xyz(b,q,-26),22,5,0x545956);
      if((a+b)*.5<bridge.railStart||(a+b)*.5>bridge.railEnd)continue;
      const top=xyz(a,q,43);
      upright(top[0],top[2],top[1]-42,top[1],5,5,0x535d59);
      beam(top,xyz(b,q,43),5,5,0x777663);
    }
    for(const s of [-138,138])for(const f of [-1,1]){
      const [a,b]=p(s,f*(half-46)),low=bed(a,b),deck=grade(a,b);
      if(low>=deck-37)continue;
      upright(a,b,low-9,deck-31,32,45,0x787970);
      upright(a,b,low-11,Math.max(low+6,Math.min(survey.water(a)-4,deck-33)),66,79,0x605e50);
    }
  }
  // Interlocking steel sheets, lug bolts, a high-water stain and a coping beam
  // form the northern municipal bank. The outfall replaces a real wall section.
  const mouth=survey.cfg.outfall,[west,east]=survey.cfg.piling;
  const edge=(x,d,dy)=>{const s=survey.at(x),p=survey.point(x,-s.half-29+d);return [x,survey.water(x)+dy,p.z];};
  for(let x=west,i=0;x<east;x+=26,i++){
    if(x<mouth+158&&x+26>mouth-158)continue;
    const end=Math.min(x+26,east),mid=(x+end)*.5,crest=edge(mid,-29,0);
    const crossing=survey.deck(origin.x+mid,origin.y+crest[2]*D);
    const upper=grade(mid,crest[2])-survey.water(mid)+(crossing?-34:5);
    for(const [ax,bx,ad,bd] of [[x,x+5,0,9],[x+5,end-5,9,9],[end-5,end,9,0]]){
      const color=steel[(i*3)%steel.length];
      face([edge(ax,ad,-47),edge(bx,bd,-47),edge(bx,bd,9),edge(ax,ad,9)],0x4d5349);
      face([edge(ax,ad,9),edge(bx,bd,9),edge(bx,bd,upper),edge(ax,ad,upper)],color);
    }
    beam(edge(x,3,upper+4),edge(end,3,upper+4),17,8,0x777669);
    if(i%4===1){
      const a=edge(mid,12,upper*.59);
      upright(a[0],a[2],a[1]-5,a[1]+5,11,4,0xa29172);
    }
  }
  const center=survey.at(mouth),front=-center.half-15;
  const arch=(x,h,d)=>{const p=survey.point(mouth+x,front+d);return [p.x,survey.water(p.x)+h,p.z];};
  // The clear barrel is set below the masonry headwall and cut back into
  // the bank. Its inner grille remains visible over the wet invert.
  for(const sign of [-1,1]){
    const a=sign*100,b=sign*159;
    prism(arch(a,108,-64),arch(a,108,13),arch(b,108,13),arch(b,108,-64),143,0x978d78,0x786e5e);
    for(let j=0;j<4;j++){
      const h=4+j*23;
      beam(arch(a,h+2,13),arch(b,h+2,13),3.5,2.5,0x675b4f);
    }
  }
  const arc=(i,r,ry,d)=>arch(Math.cos(i*Math.PI/15)*r,22+Math.sin(i*Math.PI/15)*ry,d);
  for(let i=0;i<15;i++){
    const j=i+1;
    face([arc(i,96,58,10),arc(j,96,58,10),arc(j,96,58,-90),arc(i,96,58,-90)],0x544c45);
    const keystone=i===7?5:0,d=17+keystone;
    face([arc(i,96,58,d),arc(i,119,82+keystone,d),arc(j,119,82+keystone,d),arc(j,96,58,d)],brick[i%4]);
    face([arc(i,119,82+keystone,d),arc(i,119,82+keystone,-56),arc(j,119,82+keystone,-56),arc(j,119,82+keystone,d)],0x847864);
    face([arc(i,96,58,-3),arc(i,96,58,d),arc(j,96,58,d),arc(j,96,58,-3)],0x726451);
    const x0=Math.cos(i*Math.PI/15)*118,x1=Math.cos(j*Math.PI/15)*118;
    face([arc(i,118,82,9),arch(x0,111,9),arch(x1,111,9),arc(j,118,82,9)],0x8c7f68);
  }
  beam(arch(-161,118,9),arch(161,118,9),38,12,0xa29886);
  for(let i=0;i<8;i++){
    const x=-158+i*39.5;
    prism(arch(x,111,-79),arch(x,111,-6),arch(x+39,111,-6),arch(x+39,111,-79),13,
      brick[(i+2)%4],0x786f62);
    const a=arch(x,100,-79),b=arch(x+39.5,100,-79);
    face([a,b,[b[0],bed(b[0],b[2])-12,b[2]],[a[0],bed(a[0],a[2])-12,a[2]]],0x796f5d);
  }
  face([arch(-98,-28,-77),arch(98,-28,-77),arch(98,88,-77),arch(-98,88,-77)],0x303935);
  for(let i=-4;i<=4;i++){
    const h=21+58*Math.sqrt(1-(i/5)**2),v=arch(i*19,h,-49);
    upright(v[0],v[2],v[1]-h-14,v[1],4,5,0x444d47);
  }
  beam(arch(-92,33,-44),arch(92,33,-44),5,5,0x575b50);
  for(const sign of [-1,1]){
    // Toe of the tapered wing wall is visible below the sheet of flowing water.
    const a=arch(sign*104,46,10),b=arch(sign*154,12,89);
    beam(a,b,14,51,0x777765);
  }
  for(const [key,part] of bins){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(part.p,3));
    if(part.liquid)g.setAttribute('channelDepth',new T.Float32BufferAttribute(part.depth,1));
    else{
      g.setAttribute('color',new T.Float32BufferAttribute(part.c,3));
      g.setAttribute('deckSurvey',new T.Float32BufferAttribute(part.deck,3));
    }
    g.computeVertexNormals();g.computeBoundingSphere();geos.push(g);
    const m=new T.Mesh(g,part.liquid?water:structure);m.name=key;
    m.receiveShadow=true;m.castShadow=!part.liquid;if(part.liquid)m.renderOrder=1;
    root.add(m);
  }
  return {root,update(time,gate=1){clock.value=time;opening.value=Math.max(0,Math.min(1,gate));},
    dispose(){for(const g of geos)g.dispose();structure.dispose();water.dispose();root.clear();}};
}
