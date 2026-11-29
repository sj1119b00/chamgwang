import {masonry} from './batched-mesh.mjs';
import {deckMaterial} from './deck-material.mjs';
import {researchHalls} from './research-halls.mjs';

const D=.58,TAU=2*Math.PI;
const glb=new URL('../../assets/campaign/world/genesis/research-campus.glb',import.meta.url).href;
export function genesisResearch(T,map,surface,Loader){
  const config=map.regional.design.research,O=surface.origin;
  const root=new T.Group(),assets=[],own=x=>(assets.push(x),x),batch=masonry(T,root);
  root.name='Genesis research complex';
  const metal=(color,metalness,roughness,extra)=>own(new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,...extra}));
  const trim=metal(0xacb7c1,.79,.35),iron=metal(0x586470,.71,.46),bronze=metal(0xbe9f76,.71,.40);
  const blue=own(new T.MeshBasicMaterial({color:0x439efa,toneMapped:false,side:T.DoubleSide}));
  const white=metal(0xd8e8ed,.24,.29,{emissive:0x87cced,emissiveIntensity:1.25});
  const deck=deckMaterial(T);deck.material.color.setHex(0xd5dee0);deck.material.roughness=.69;
  const wall=metal(0x688091,.54,.53);
  const dome=own(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,
    uniforms:{glow:{value:0}},vertexShader:`varying vec3 n;varying vec3 eye;varying vec3 p;
      void main(){vec4 loc=vec4(position,1.);vec3 norm=normal;
        #ifdef USE_INSTANCING
          loc=instanceMatrix*loc;norm=mat3(instanceMatrix)*norm;
        #endif
        vec4 v=modelViewMatrix*loc;n=normalize(normalMatrix*norm);eye=-v.xyz;p=position;gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec3 n;varying vec3 eye;varying vec3 p;uniform float glow;
      void main(){float fres=pow(1.-abs(dot(normalize(n),normalize(eye))),2.1);
      float bands=pow(.5+.5*cos(atan(p.z,p.x)*11.+p.y*.09+glow*.65),19.);
      gl_FragColor=vec4(.22+fres*.4,.58+fres*.28,.97,.075+.29*fres+bands*.085);}
    `}));
  const pos=(x,y,h=0)=>[O.x+x,surface.height(O.x+x,O.y+y)+h,(O.y+y)/D];
  function pivot(coords){
    const o=new T.Group();o.position.set(...coords);root.add(o);return o;
  }
  const cyl=own(new T.CylinderGeometry(1,1,1,32)),rim=own(new T.TorusGeometry(1,.026,8,80)),orb=own(new T.IcosahedronGeometry(1,3));
  function part(g,geom,m,x,y,z,sx,sy=sx,sz=sx){
    const o=new T.Mesh(geom,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);
    o.receiveShadow=true;o.castShadow=m!==blue&&m!==white&&m!==dome;g.add(o);return o;
  }
  function band(g,y,r,h,m){return part(g,cyl,m,0,y,0,r,h,r);}
  function glowingRing(g,y,r,m=blue){
    const t=part(g,rim,m,0,y,0,r);t.rotation.x=Math.PI/2;return t;
  }
  const steel=surface.research;
  const intake=steel.intake,cutGroup=new T.Group(),cut=masonry(T,cutGroup);
  cutGroup.name='Arrival court utility hatch';root.add(cutGroup);
  function arrivalBatch(i,p){
    if(!intake||i!==0)return batch;
    const q=intake.nodes.pocket;
    return Math.abs(p[0]-q.x)<198&&p[2]*D>q.y-98?cut:batch;
  }
  function overSpan(x,z){
    return intake?.upperFloor(x,z*D)!=null||steel.bridges.some(b=>{
      const dx=x-b.A.x,dz=z-b.A.z,d=dx*b.ux+dz*b.uz;
      return d>=0&&d<=b.l&&Math.abs(dx*b.uz-dz*b.ux)<b.w+56;
    });
  }
  for(const [courtIndex,[cx,cy,rx,rz,height]] of config.islands.entries()){
    const outline=Array.from({length:8},(_,i)=>{
      const a=(i+.5)*TAU/8;
      return [cx+rx*Math.cos(a),cy+rz*D*Math.sin(a)];
    });
    // Each metal deck is independent of the excavated ground beneath it.
    for(let edge=0;edge<8;edge++){
      const a=outline[edge],b=outline[(edge+1)%8],segments=7;
      const sample=(t,r)=>{
        const x=cx+((a[0]+(b[0]-a[0])*t)-cx)*r,y=cy+((a[1]+(b[1]-a[1])*t)-cy)*r;
        return [O.x+x,height+3.5+courtIndex*.5,(O.y+y)/D];
      };
      for(let j=0;j<segments;j++)for(let k=0;k<6;k++){
        const u=j/segments,v=(j+1)/segments,r=k/6,s=(k+1)/6;
        arrivalBatch(courtIndex,sample((u+v)/2,(r+s)/2)).face(deck.material,[sample(v,r),sample(v,s),sample(u,s),sample(u,r)]);
      }
      const pa=sample(0,1),down=(p,h)=>[p[0],p[1]-h,p[2]];
      const rimSections=courtIndex===0&&intake?7:1;
      for(let k=0;k<rimSections;k++){
        const p=sample(k/rimSections,1),q=sample((k+1)/rimSections,1);
        const section=arrivalBatch(courtIndex,sample((k+.5)/rimSections,1));
        section.face(wall,[p,q,down(q,71),down(p,71)]);
        section.bar(trim,down(p,8),down(q,8),13,10);section.bar(iron,down(p,66),down(q,66),23,22);
      }
      const piling=arrivalBatch(courtIndex,pa);
      piling.bar(iron,down(pa,64),down(pa,670),61,65,8);
      piling.bar(bronze,down(pa,102),down(pa,123),69,72,8);
      piling.bar(blue,down(pa,143),down(pa,400),16,15,6);
      for(let i=0;i<4;i++){
        const p=sample(i/4,1),q=sample((i+1)/4,1);
        if(overSpan((p[0]+q[0])/2,(p[2]+q[2])/2)||steel.hollow(p[0],p[2]*D)<240)continue;
        const rail=arrivalBatch(courtIndex,sample((i+.5)/4,1));
        rail.bar(trim,down(p,-57),down(q,-57),8,8);
        rail.bar(bronze,down(p,-32),down(q,-32),4,4);
        rail.bar(iron,p,down(p,-60),11,10);
      }
    }
  }
  for(const b of steel.bridges){
    const at=(t,s,h=0)=>{
      const x=b.A.x+t*b.ux*b.l-s*b.uz,z=b.A.z+t*b.uz*b.l+s*b.ux;
      return [x,(steel.floor(x,z*D)??b.A.h+(b.B.h-b.A.h)*t)+h,z];
    };
    for(let i=0;i<12;i++){
      const a=i/12,c=(i+1)/12,pa=at(a,-b.w,2),pb=at(a,b.w,2),pc=at(c,b.w,2),pd=at(c,-b.w,2);
      batch.face(deck.material,[pa,pb,pc,pd]);
      if(i<3||i>8)continue;
      for(const k of [-1,1]){
        batch.bar(iron,at(a,k*b.w,-32),at(c,k*b.w,-32),21,54);
        batch.bar(bronze,at(a,k*b.w,55),at(c,k*b.w,55),8,8);
        batch.bar(trim,at(a,k*b.w),at(a,k*b.w,56),9,9);
      }
    }
  }
  // Service lamps along the eastern quay are placed outside its pedestrian opening.
  for(const [x,y] of [[1970,294],[2480,308],[2857,164],[1930,-317],[3120,-638],[3605,-620],[3310,-200],[1290,-366],[1463,-383]]){
    if((steel.floor(O.x+x,O.y+y,15)??-Infinity)<95||intake?.upperFloor(O.x+x,O.y+y)!=null)continue;
    const p=pos(x,y),at=h=>[p[0],p[1]+h,p[2]];
    batch.bar(iron,at(0),at(17),44,44,8);batch.bar(bronze,at(14),at(138),16,16,8);
    batch.bar(white,at(132),at(183),17,17,8);batch.bar(trim,at(182),at(193),26,26,8);
  }
  const glazing=metal(0x54849e,.60,.18,{emissive:0x154261,emissiveIntensity:.72});
  researchHalls(T,surface,config,batch,{iron,trim,bronze,white,blue,wall,glass:glazing});
  function wallLevel(x){return steel.courts[x<config.core[0]?1:2].h;}
  for(const [x,y,yaw,s] of config.walls){
    const h=wallLevel(x),wx=O.x+x,wz=(O.y+y)/D,base=surface.baseHeight(wx,O.y+y);
    if(h-base<25)continue;
    const at=(u,v,k)=>[wx+u*Math.cos(yaw)+v*Math.sin(yaw),k,wz-u*Math.sin(yaw)+v*Math.cos(yaw)];
    batch.bar(iron,at(-3.84*s,0,h-16),at(3.84*s,0,h-16),s*1.18,34);
    for(const side of [-1,1]){
      const u=side*3.1*s;
      batch.bar(iron,at(u,0,base-35),at(u,0,h-10),35,43,8);
      batch.bar(trim,at(u,0,h-62),at(u,0,h-44),46,51,8);
      batch.bar(iron,at(u,0,h-83),at(u+side*42,0,h-16),19,19);
    }
  }
  // The inland buildings have their own air handlers and pipe gantries.
  // Front service glazing is recessed behind the cantilevered crane rail.
  for(const [cx,cy,w,d,high,tier] of config.wings){
    const wx=O.x+cx,wz=(O.y+cy)/D,base=surface.height(wx,O.y+cy);
    const at=(u,v,z)=>[wx+u,base+z,wz+v];
    batch.bar(iron,at(-w*.77,d*.94,high*.40),at(w*.77,d*.94,high*.40),38,25);
    for(const sign of [-1,1]){
      const x=w*.64*sign;
      batch.bar(iron,at(x,d*.90,13),at(x,d*.90,high*.76),33,43,6);
      batch.bar(trim,at(x*.998,d*.98,high*.22),at(x*.998,d*.98,high*.66),14,18,4);
      batch.bar(bronze,at(x,d*.99,high*.40),at(x,d*.99,high*.45),20,24,6);
      batch.bar(trim,at(x,d*.92,high*.76),at(x-sign*w*.24,d*.92,high*.92),21,22);
    }
    const ridges=tier===2?3:2;
    for(let i=0;i<ridges;i++){
      const x=(i-(ridges-1)/2)*w*.48;
      batch.bar(wall,at(x,-d*.40,high+12),at(x,d*.41,high+12),40,36,6);
      for(let j=0;j<4;j++){
        const z=(-.29+j*.18)*d;
        batch.bar(iron,at(x-32,z,high+33),at(x+32,z,high+33),8,8);
      }
    }
  }
  batch.finish();cut.finish();
  const viewDir=new T.Vector3(0,D,Math.sqrt(1-D*D)),toActor=viewDir.clone().negate();
  const eye=new T.Vector3(),ray=new T.Raycaster(),hits=[];
  let lastX=Infinity,lastGy=Infinity,lastH=Infinity;
  function updateHatch(){
    if(!intake||typeof pl==='undefined')return;
    const pocket=intake.nodes.pocket;
    if(Math.abs(pl.x-pocket.x)>195||Math.abs(pl.gy-pocket.y)>142){cutGroup.visible=true;lastX=Infinity;return;}
    const h=map.walkSurface?.height(pl.x,pl.gy)??surface.height(pl.x,pl.gy);
    if(h>=steel.courts[0].h-70){cutGroup.visible=true;lastX=Infinity;return;}
    if(Math.abs(lastX-pl.x)<2&&Math.abs(lastGy-pl.gy)<1.2&&Math.abs(lastH-h)<2)return;
    lastX=pl.x;lastGy=pl.gy;lastH=h;
    cutGroup.updateWorldMatrix(true,true);
    for(let i=0;i<5;i++){
      const dx=i<2?0:i===2?-15:15,rise=i===0?23:i===1?75:i===2?82:i===3?119:152;
      eye.set(pl.x+dx,h+rise,pl.gy/D).addScaledVector(viewDir,1300);
      ray.set(eye,toActor);ray.far=1294;hits.length=0;
      ray.intersectObjects(cutGroup.children,false,hits);
      if(hits.length){cutGroup.visible=false;return;}
    }
    cutGroup.visible=true;
  }
  // The public equipment sits at the existing spots. Only the record station
  // needs a separate wall terminal, on its surveyed footing north of the reader.
  const cube=own(new T.BoxGeometry(1,1,1));
  for(const [id,coords] of Object.entries(map.regional.design.service.sites)){
    const g=pivot(pos(...coords));band(g,5,48,10,iron);band(g,15,41,12,trim);
    const pillar=part(g,cube,iron,0,37,0,37,38,32);pillar.rotation.z=-.07;
    part(g,cube,bronze,0,57,0,70,9,46).rotation.x=.21;
    part(g,cube,trim,0,64,0,75,10,47).rotation.x=.21;
    part(g,cube,blue,0,70,1,60,3,32).rotation.x=.21;
    if(id==='analyzer')glowingRing(g,91,21);
  }
  const [cx,cy]=config.core,base=steel.courts[3].h,scale=64;
  const machine=pivot([O.x+cx,base,(O.y+cy)/D]);
  const center=4.82*scale;
  const plasma=own(new T.ShaderMaterial({
    toneMapped:false,uniforms:{phase:{value:0},charge:{value:.75}},
    vertexShader:`varying vec3 p;varying vec3 normalV;varying vec3 eye;
      void main(){p=position;vec4 v=modelViewMatrix*vec4(position,1.);normalV=normalize(normalMatrix*normal);eye=-v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec3 p;varying vec3 normalV;varying vec3 eye;uniform float phase;uniform float charge;
      void main(){vec3 q=normalize(p);float facing=max(0.,dot(normalize(normalV),normalize(eye)));
        float a=sin(5.*q.x+5.*q.y+1.7*sin(q.z*6.+phase)+phase*.61);
        float b=sin(-4.*q.y+5.*q.z+1.3*sin(q.x*9.-phase*.8)-phase*.46);
        float threads=pow(max(0.,1.-abs(a+b)*.77),8.);
        float light=clamp((.065+1.4*pow(facing,5.)+.88*threads)*charge,0.,1.);
        gl_FragColor=vec4(mix(vec3(.045,.32,.98),vec3(1.,1.,1.),light),1.);}`
  }));
  const pulse=part(machine,orb,plasma,0,center,0,51);pulse.castShadow=false;
  const column=own(new T.ShaderMaterial({
    uniforms:{phase:{value:0}},toneMapped:false,blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 p;varying vec3 n;varying vec3 eye;
      void main(){p=position;vec4 v=modelViewMatrix*vec4(position,1.);eye=-v.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec3 p;varying vec3 n;varying vec3 eye;uniform float phase;
      void main(){float a=atan(p.z,p.x);float side=max(0.,dot(normalize(n),normalize(eye)));
        float jet=pow(.5+.5*sin(3.*a+15.*p.y-phase*2.4),5.);
        float envelope=.38+.57*side*side;float energy=.18+.76*jet;
        gl_FragColor=vec4(mix(vec3(.035,.29,1.),vec3(.72,.92,1.),energy),envelope*energy);}`
  }));
  const beam=part(machine,own(new T.CylinderGeometry(1,1,1,20,1,true)),column,0,327,0,26,429,26);
  beam.castShadow=false;
  const flux=own(new T.MeshBasicMaterial({color:0x9ce6ff,toneMapped:false}));
  // The four paths have different eccentricities and inclinations and draw as
  // one indexed mesh; the pitch of the core shaft remains readable through them.
  const paths=masonry(T,machine);
  for(let j=0;j<4;j++){
    const rx=100+j*9,ry=32+j*9,inc=.42+j*.74,roll=.17+j*.69;
    function position(i){
      const a=i*TAU/54,x=rx*Math.cos(a),y=ry*Math.sin(a)*Math.cos(inc),z=ry*Math.sin(a)*Math.sin(inc);
      return [x*Math.cos(roll)-y*Math.sin(roll),center+x*Math.sin(roll)+y*Math.cos(roll),z];
    }
    for(let i=0;i<54;i++)paths.bar(flux,position(i),position(i+1),2.05,2.05,4);
  }
  paths.finish();
  const glow=new T.PointLight(0x85caff,275000,930,2);glow.position.y=center;machine.add(glow);
  const screen=own(new T.ShaderMaterial({
    toneMapped:false,uniforms:{phase:{value:0},complete:{value:0}},
    vertexShader:`varying vec2 coords;void main(){coords=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coords;uniform float phase;uniform float complete;
      float line(float v,float width){return 1.-smoothstep(width,width+.013,abs(v));}
      void main(){vec2 p=coords;p.x*=1.64;
        float r=length(p);float grid=.16*max(line(fract(p.x*3.+.5)-.5,.017),line(fract(p.y*3.+.5)-.5,.017));
        float wave=atan(p.y,p.x)-phase*.18;float scope=.47*line(r-.61,.014)+.34*line(r-.38,.014);
        scope+=.62*line(r-.50-.07*cos(wave*6.),.017)+.32*line(p.y,.012)*smoothstep(.69,.76,r);
        float beam=pow(max(0.,cos(wave)),20.)*.29*step(r,.62);
        float v=clamp(grid+scope+beam,0.,1.);
        gl_FragColor=vec4(mix(vec3(.045,.19,.29),mix(vec3(.40,.78,1.),vec3(.56,.99,.85),complete),v),1.);}`
  }));
  const record=map.regional.design.service.sites.record;
  const uplinkPos=pos(record[0],record[1]-51);
  const uplink=pivot(uplinkPos);uplink.scale.setScalar(scale);
  const panel=part(uplink,own(new T.PlaneGeometry(2.40,1.48)),screen,0,1.13,.161,1);panel.castShadow=false;
  let model,carousel,echo,disposed=false;
  const instanceBatches=[];
  const ready=Promise.all([deck.ready,new Loader().loadAsync(glb).then(gltf=>{
    model=gltf.scene;if(disposed){freeModel();return;}
    const proto=name=>model.getObjectByName(name);
    function mount(name,parent,units){
      const p=proto(name),mesh=new T.Mesh(p.geometry,p.material);mesh.name=name;
      mesh.scale.setScalar(units);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
    }
    mount('AcceleratorYoke',machine,scale);
    const inserts=mount('QuenchStrips',machine,scale);
    inserts.material.color.setHex(0x07121a);inserts.material.emissive.setHex(0x57b9f7);
    inserts.material.emissiveIntensity=1;inserts.material.toneMapped=false;inserts.castShadow=false;
    carousel=mount('InjectorCarousel',machine,scale);carousel.position.y=center+12;carousel.rotation.x=.11;carousel.rotation.z=-.12;
    mount('ArchiveUplink',uplink,1);
    echo=proto('EchoSpecimen').material;echo.color.setHex(0x7199b7);echo.emissive.setHex(0x74bbeb);echo.emissiveIntensity=.60;
    const pose=new T.Object3D();
    function instances(name,geometry,material,items,casts=true){
      const mesh=new T.InstancedMesh(geometry,material,items.length);
      mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=casts;
      items.forEach(([x,y,z,sx,sy,sz,yaw=0],i)=>{
        pose.position.set(x,y,z);pose.rotation.set(0,yaw,0);pose.scale.set(sx,sy,sz);pose.updateMatrix();
        mesh.setMatrixAt(i,pose.matrix);
      });
      mesh.computeBoundingBox();mesh.computeBoundingSphere();root.add(mesh);instanceBatches.push(mesh);
    }
    const glazingCylinder=own(new T.CylinderGeometry(1,1,1,20,1,true));
    // West and east labs cull their instanced cases, specimens and glass independently.
    for(const side of [-1,1]){
      const raw=config.pods.filter(item=>(item[0]<cx?-1:1)===side);
      if(!raw.length)continue;
      const housings=[],figures=[],glass=[];
      raw.forEach(([x,y,size],i)=>{
        const [wx,h,wz]=pos(x,y),s=scale*size/100;
        housings.push([wx,h,wz,s,s,s,0]);figures.push([wx,h+.51*s,wz,s,s,s,i?.39:-.22]);
        glass.push([wx,h+2.34*s,wz,.715*s,2.89*s,.715*s]);
      });
      const group=side<0?'West ':'East ';
      for(const [name,rows] of [['CryostatShell',housings],['EchoSpecimen',figures]]){
        const src=proto(name);instances(group+name,src.geometry,src.material,rows,name==='CryostatShell');
      }
      instances(group+'vessel glass',glazingCylinder,dome,glass,false);
      const walls=[],figs=[];
      for(const [x,y,yaw,s] of config.walls.filter(row=>(row[0]<cx?-1:1)===side)){
        const wx=O.x+x,h=wallLevel(x),wz=(O.y+y)/D;walls.push([wx,h,wz,s*.84,s,s,yaw]);
        // The culture bench is inside the existing wall end, in front of the
        // rear glazing, so its roots do not intrude into the navigable gallery.
        const local=side*2.20*s,z=.96*s;
        figs.push([wx+local*Math.cos(yaw)+z*Math.sin(yaw),h+4,wz-local*Math.sin(yaw)+z*Math.cos(yaw),s*1.22,s*1.22,s*1.22,yaw]);
      }
      if(walls.length){
        const bay=proto('ColdRoomBay'),tree=proto('CultureFig');
        instances(group+'cold rooms',bay.geometry,bay.material,walls);
        instances(group+'cultured figs',tree.geometry,tree.material,figs);
      }
    }
  })]);
  function freeModel(){
    if(!model)return;
    const gs=new Set(),ms=new Set(),ts=new Set(),images=new Set();
    model.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material);});
    for(const m of ms)for(const t of Object.values(m))if(t?.isTexture){ts.add(t);images.add(t.image);}
    for(const t of ts)t.dispose();for(const image of images)image?.close?.();
    for(const a of [...gs,...ms])a.dispose();model=null;
  }
  return {root,ready,update(dt,t){
    updateHatch();
    const station=globalThis.PF?.serviceMachines?.stateFor(map),completed=station?.stage===3;
    dome.uniforms.glow.value=t;column.uniforms.phase.value=t;plasma.uniforms.phase.value=t;plasma.uniforms.charge.value=completed?1:.92;
    screen.uniforms.phase.value=t;screen.uniforms.complete.value=+completed;
    pulse.scale.setScalar(51+1.7*Math.sin(t*1.7));glow.intensity=(completed?345000:275000)+17000*Math.sin(t*1.7);
    if(carousel)carousel.rotation.y+=dt*(completed?.17:.105);
    if(echo)echo.emissiveIntensity=.61+.085*Math.sin(t*1.35);
  },dispose(){
    if(disposed)return;disposed=true;instanceBatches.forEach(m=>m.dispose());freeModel();
    deck.dispose();batch.dispose();cut.dispose();paths.dispose();assets.forEach(a=>a.dispose());root.clear();
  }};
}
