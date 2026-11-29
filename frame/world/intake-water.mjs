import {capillaryNormals} from './capillary-normals.mjs';

// The sump occupies only the submerged triangles of the physical quarry lattice.
// The depth at the waterline also drives the wet edge in the surface shader.
const D=.58,cell=100;
function shoreline(triangle){
  const loop=[];
  for(let i=0;i<3;i++){
    const a=triangle[i],b=triangle[(i+1)%3];
    if(a.depth>0)loop.push(a);
    if((a.depth>0)===(b.depth>0))continue;
    const t=a.depth/(a.depth-b.depth);
    loop.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,depth:0});
  }
  return loop;
}
function waterMesh(T,terrain,spec){
  const level=spec.intake.waterline;
  const {x,y}=terrain.origin,[cx,cy,rx,ry]=spec.basin,[left,top,right,bottom]=spec.intake.cut;
  const west=Math.floor(Math.min(cx-rx*1.1,left)/cell),east=Math.ceil(Math.max(cx+rx*1.1,right)/cell);
  const north=Math.floor(Math.min(cy-ry*1.1,top)/(D*cell)),south=Math.ceil(Math.max(cy+ry*1.1,bottom)/(D*cell));
  const vertices=[],depths=[];
  function corner(i,j){
    const wx=x+i*cell,gy=y+j*cell*D;
    return {x:i*cell,z:j*cell,depth:level-terrain.baseHeight(wx,gy)};
  }
  for(let j=north;j<south;j++)for(let i=west;i<east;i++){
    const a=corner(i,j),b=corner(i+1,j),c=corner(i,j+1),d=corner(i+1,j+1);
    for(const tri of [[a,c,b],[b,c,d]]){
      const loop=shoreline(tri);
      for(let k=2;k<loop.length;k++)for(const v of [loop[0],loop[k-1],loop[k]]){
        vertices.push(v.x,level,v.z);depths.push(v.depth);
      }
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('waterDepth',new T.Float32BufferAttribute(depths,1));geo.computeVertexNormals();geo.computeBoundingSphere();
  return geo;
}
const shaderEnd=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function sumpMaterial(T,clock,outlets,texture){
  const m=new T.MeshStandardMaterial({metalness:.15,roughness:.32,envMapIntensity:.72});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{clock,outlets:{value:outlets},ripples:{value:texture}});
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      attribute float waterDepth; varying vec2 sumpXZ; varying float column;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        sumpXZ=position.xz; column=waterDepth;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      uniform float clock;uniform vec2 outlets[3];uniform sampler2D ripples;
      varying vec2 sumpXZ;varying float column;`)
      .replace('#include <map_fragment>',`vec2 p=sumpXZ;
        vec2 coarse=texture2D(ripples,p/420.+vec2(clock*.012,-clock*.003)).rg-.5;
        vec2 fine=texture2D(ripples,mat2(.82,-.57,.57,.82)*p/166.+vec2(.43,clock*.019)+coarse*.095).gr-.5;
        vec2 slope=coarse*.44+fine*.23;
        float foam=0.;
        for(int i=0;i<3;i++){
          vec2 delta=p-outlets[i];float radius=length(delta),jitter=coarse.y*8.+fine.x*5.;
          float strength=exp(-radius*.012);
          slope+=delta/max(1.,radius)*strength*.19*cos(radius*.155-clock*4.9+jitter);
          foam+=exp(-radius*.042)*clamp(.62+coarse.x+fine.y,0.,1.);
        }
        vec3 deep=vec3(.019,.057,.079),shallows=vec3(.050,.123,.139);
        diffuseColor.rgb=mix(deep,shallows,exp(-column*.013))*(.98+coarse.y*.16)
          +vec3(.15,.24,.24)*(foam+.075*exp(-column*.09));`)
      .replace('#include <normal_fragment_maps>',`normal=normalize(mat3(viewMatrix)*vec3(slope.x,1.,slope.y));`);
  };
  return m;
}
const fallVertex=`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fallFrag=`varying vec2 v;uniform float time;void main(){
    float edge=smoothstep(0.,.15,v.x)*smoothstep(0.,.15,1.-v.x);
    float stripe=.5+.5*sin(v.x*41.+v.y*2.1+sin(v.y*11.-time*6.2)+sin(v.x*19.+time*1.8));
    float line=pow(stripe,4.);
    gl_FragColor=vec4(mix(vec3(.13,.37,.43),vec3(.75,.91,.94),line*.84+v.y*.1),edge*(.48+.33*line)*smoothstep(0.,.035,v.y));
  `+shaderEnd;

export function intakeWater(T,kit,terrain,spec){
  const {root,mat,bar,group,drum}=kit,o=terrain.origin,level=spec.intake.waterline;
  const water=waterMesh(T,terrain,spec),clock={value:0};
  const outlets=Array.from({length:3},()=>new T.Vector2(-1e5,-1e5));
  const ripples=capillaryNormals(T),surface=sumpMaterial(T,clock,outlets,ripples);
  const pool=new T.Mesh(water,surface);pool.position.set(o.x,0,o.y/D);pool.name='Intake sump at surveyed waterline';pool.receiveShadow=true;root.add(pool);
  const fallPositions=[],fallUv=[],fallIndices=[];
  const shell=mat(0x536774,.68,.40),lip=mat(0xb5afa1,.82,.29),throat=mat(0x253646,.35,.64);
  const work=group(root,o.x,0,o.y/D);
  // Outlets are bolted to the outside of three octagonal deck edges. They face the hollow.
  const locations=[[0,1,.75],[2,2,.53],[1,0,.58]];
  for(const [index,[courtIndex,edge,t]] of locations.entries()){
    const c=terrain.research.courts[courtIndex],angle=(edge+.5)*Math.PI/4;
    const pt=a=>[c.x-o.x+c.rx*Math.cos(a),c.z-o.y/D+c.rz*Math.sin(a)];
    const a=pt(angle),b=pt(angle+Math.PI/4),len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const tx=(b[0]-a[0])/len,tz=(b[1]-a[1])/len,nx=tz,nz=-tx;
    const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,head=c.h-76;
    const p=(s,n,h)=>[x+tx*s+nx*n,h,z+tz*s+nz*n];
    const impact=p(0,85,level),bed=terrain.baseHeight(o.x+impact[0],o.y+impact[2]*D);
    if(head-Math.max(level,bed)<160)continue;
    for(const xOffset of [-23,23]){
      bar(work,shell,p(xOffset,-24,head),p(xOffset,42,head),35,35,true);
      bar(work,lip,p(xOffset,27,head),p(xOffset,40,head),40,40,true);
      bar(work,throat,p(xOffset,40,head),p(xOffset,41,head),31,31,true);
    }
    for(const s of [-38,38])bar(work,lip,p(s,-8,c.h-33),p(s,28,head-10),6,7);
    drum(work,throat,x,head-31,z,17,6);
    const foot=Math.max(level,bed)+1;
    if(bed<level+1)outlets[index].set(impact[0],impact[2]);
    for(const s of [-23,23]){
      const base=fallPositions.length/3;
      for(let j=0;j<=12;j++){
        const u=j/12;
        for(const side of [-1,1]){
          const v=p(s+side*(14+7*u*u),42+43*u,head-9-(head-9-foot)*u*u);
          fallPositions.push(...v);fallUv.push((side+1)/2,1-u);
        }
        if(j){const k=base+j*2;fallIndices.push(k-2,k-1,k,k,k-1,k+1);}
      }
    }
  }
  const streams=new T.BufferGeometry();
  streams.setAttribute('position',new T.Float32BufferAttribute(fallPositions,3));
  streams.setAttribute('uv',new T.Float32BufferAttribute(fallUv,2));streams.setIndex(fallIndices);streams.computeBoundingSphere();
  const sheet=new T.ShaderMaterial({vertexShader:fallVertex,fragmentShader:fallFrag,uniforms:{time:clock},
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true});
  const discharge=new T.Mesh(streams,sheet);discharge.name='Paired cooling-water outfalls';
  discharge.userData.ignoreActorDepth=true;work.add(discharge);
  const mistMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:clock},
    vertexShader:`varying vec2 v;varying float phase;void main(){v=uv;phase=dot(instanceMatrix[3].xz,vec2(.025,.017));
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;varying float phase;uniform float time;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.55);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){vec2 p=v*2.-1.,wind=vec2(time*.16+phase,-time*.22);
        float turbulence=.64*noise(v*4.+wind)+.36*noise(v*11.-wind*.7);
        float fade=1.-smoothstep(0.,1.,dot(p,p));
        gl_FragColor=vec4(.61,.76,.82,fade*smoothstep(.20,.77,turbulence)*.39);
      `+shaderEnd});
  const vaporGeo=new T.PlaneGeometry(),banks=[];
  for(const a of outlets)if(a.x> -50000){
    banks.push([a.x+16,level+34,a.y+4,168,102],[a.x+114,level+56,a.y+23,266,94]);
  }
  // Cold discharge carries vapor into the lee of the support islands. Confine
  // these low banks to the surveyed water surface so dry ground stays clear.
  for(const c of terrain.research.courts){
    const x=c.x-o.x+c.rx*.54,z=c.z-o.y/D+c.rz*.70;
    if(terrain.baseHeight(o.x+x,o.y+z*D)<level-35)banks.push([x,level+56,z,Math.min(730,c.rx*1.45),142]);
  }
  banks.sort((a,b)=>(a[1]-b[1])*D+(a[2]-b[2])*Math.sqrt(1-D*D));
  const fog=new T.InstancedMesh(vaporGeo,mistMat,banks.length),pose=new T.Object3D();
  pose.rotation.x=-Math.asin(D);
  banks.forEach(([x,y,z,w,h],i)=>{
    pose.position.set(x,y,z);pose.scale.set(w,h,1);pose.updateMatrix();fog.setMatrixAt(i,pose.matrix);
  });
  fog.computeBoundingSphere();fog.name='Cold discharge vapor';fog.userData.ignoreActorDepth=true;work.add(fog);
  return {update(time){clock.value=time;},dispose(){
    water.dispose();surface.dispose();ripples.dispose();streams.dispose();sheet.dispose();fog.dispose();vaporGeo.dispose();mistMat.dispose();
  }};
}
