import {workshop} from './workshop-kit.mjs';
import {batchCastingTools} from './workshop-casting-batches.mjs';

const D=.58,TAU=Math.PI*2;
export const FORGE_LOCATION=Object.freeze({x:5300,y:1755});
export const FORGE_STRIKES=Object.freeze([1,2.67,4.34]);
export const FORGE_PERIOD=6;

// A slow lift and a short, weighted drop. The flash and the strike sound use
// the same instant the moving tool reaches the steel.
function forgingPhase(time){
  const cycle=time%FORGE_PERIOD;
  const next=FORGE_STRIKES.find(t=>t>cycle)??FORGE_STRIKES[0]+FORGE_PERIOD;
  const previous=FORGE_STRIKES.filter(t=>t<=cycle).pop()??FORGE_STRIKES[2]-FORGE_PERIOD;
  const until=next-cycle,age=cycle-previous;
  const lift=Math.max(0,Math.min(1,(1.06-until)/.71));
  const raised=lift*lift*(3-2*lift);
  const drop=Math.min(1,until/.17);
  return {travel:raised*(1-(1-drop)**2),age};
}

// Municipal drop hammer in the former freight pile and a riveted cooling
// receiver on the existing gate plinth. Their mechanisms share five batches.
export function albanyWorkshop(T,{room,root,ground}){
  const k=workshop(T),{own,mat,group,box,bar,drum,instance}=k;
  k.root.name='Rail workshop and gate services';root.add(k.root);
  const iron=mat(0x48535a,.62,.47),gunmetal=mat(0x293138,.62,.55),bright=mat(0xacb1a6,.78,.32);
  const enamel=mat(0x416e66,.38,.53),lip=mat(0x829486,.52,.44),oxide=mat(0x81523e,.38,.77);
  const brass=mat(0xb89961,.62,.43),copper=mat(0xb87d57,.59,.48),ceramic=mat(0xdbd2ab,.16,.63),rubber=mat(0x342f30,.09,.85);
  const cherry=mat(0xc25125,.22,.61,{emissive:0xe4470d,emissiveIntensity:.70});
  const bloom=mat(0xffbe68,.15,.69,{emissive:0xff7f27,emissiveIntensity:1.42});

  function pipe(parent,material,points,r){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal');
    instance(parent,own(new T.TubeGeometry(curve,Math.max(8,points.length*2),r,7,false)),material,0,0,0,1,1,1);
  }
  function ring(parent,material,x,y,z,r,tube){
    const geometry=own(new T.TorusGeometry(r,tube,6,24));
    instance(parent,geometry,material,x,y,z,1,1,1);
  }
  function turning(parent,material,profile,segments,x,y,z,rz=0){
    const geo=own(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),segments));
    instance(parent,geo,material,x,y,z,1,1,1,0,0,rz);
  }
  function casting(parent,material,shape,depth,z,bevel=3){
    const profile=own(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:6,steps:1}));
    instance(parent,profile,material,0,0,z,1,1,1);
  }
  const {x,y}=FORGE_LOCATION,z=y/D;
  const press=group(k.root,x,ground(x,z),z);press.name='Working forge drop hammer';
  const wheel=group(press,-46,202,36);wheel.name='Belt driven flywheel';
  const ram=group(press,39,91,0);ram.name='Forge sliding ram';

  // Continuous C-shaped casting. The empty throat exposes the tool path.
  const cheek=new T.Shape();
  cheek.moveTo(-66,20);cheek.lineTo(22,20);cheek.lineTo(33,46);cheek.lineTo(33,60);
  cheek.quadraticCurveTo(-18,69,-26,104);cheek.lineTo(-14,182);
  cheek.quadraticCurveTo(-8,211,15,215);cheek.lineTo(68,215);cheek.lineTo(73,252);
  cheek.quadraticCurveTo(70,282,42,285);cheek.lineTo(-18,285);
  cheek.quadraticCurveTo(-61,283,-66,243);cheek.lineTo(-59,100);cheek.lineTo(-69,45);cheek.closePath();
  casting(press,enamel,cheek,45,-24);
  box(press,oxide,0,4,0,173,7,70);box(press,gunmetal,0,13,0,166,15,67);box(press,lip,0,23,0,159,6,60);
  for(const ax of [-70,69])for(const az of [-21,21])drum(press,bright,ax,29,az,5,7);
  for(const ay of [55,102,147,244,271])drum(press,brass,-47,ay,26,4.5,5,Math.PI/2);
  bar(press,lip,[-51,39,25],[-43,170,25],8,6);
  box(press,iron,27,254,25,72,20,5);box(press,brass,27,254,28,56,11,2);
  for(const dx of [-1,1])drum(press,bright,27+dx*31,254,29,2.3,2,Math.PI/2);
  for(const dx of [-6,2,10])box(press,iron,24+dx,254,30,2.4,6,2,0,0,-.43);
  for(let i=0;i<4;i++)box(press,gunmetal,-10+i*10,235,23.5,6,11,2.6,0,0,-.26);
  box(press,gunmetal,42,45,1,76,39,59);
  box(press,iron,40,66,1,66,13,53);
  box(press,bright,40,76,2,57,9,47);
  // The billet sticks out past the tool. Cooling ends and oxide flecks remain dark.
  bar(press,cherry,[4,85,-5],[82,85,12],13,12);
  bar(press,bloom,[24,86,-.7],[67,86,8.6],12.5,12);
  for(const [dx,dz] of [[10,-3],[21,-2],[48,5],[70,9]])box(press,oxide,dx,92,dz,6,1.5,4);
  drum(ram,bright,0,93,0,13,163);box(ram,gunmetal,0,29,0,54,47,44);
  box(ram,iron,0,7,0,52,8,49);box(ram,bright,0,2,0,44,5,45);
  turning(press,iron,[[0,0],[30,0],[32,6],[23,12],[23,40],[30,44],[30,48],[0,48]],20,39,207,0);
  turning(press,enamel,[[0,0],[29,0],[31,8],[25,18],[19,28],[0,29]],20,39,280,0);
  for(const ax of [-1,1])bar(press,brass,[39+ax*25,217,12],[39+ax*25,294,12],5,5,true);
  // Articulated task lamp illuminates the tool as it descends.
  pipe(press,gunmetal,[[57,267,21],[71,275,29],[82,299,40],[102,300,45],[109,290,46]],3.3);
  turning(press,iron,[[0,0],[19,0],[20,3],[15,7],[8,12],[6,18],[0,18]],20,109,272,46);
  drum(press,mat(0xffeec1,.07,.37,{emissive:0xffbb69,emissiveIntensity:2.3}),109,272,46,15,3);

  ring(wheel,gunmetal,0,0,0,59,7);
  ring(wheel,bright,0,0,6,60,2.9);
  for(let i=0;i<6;i++){
    const a=TAU*i/6,at=(r,twist)=>[r*Math.cos(a+twist),r*Math.sin(a+twist),2];
    bar(wheel,enamel,at(9,0),at(34,.18),9,7);
    bar(wheel,enamel,at(34,.18),at(55,.19),7.5,7);
  }
  drum(wheel,iron,0,0,3,14,24,Math.PI/2);drum(wheel,brass,0,0,17,8,5,Math.PI/2);
  drum(wheel,brass,33,9,8,6,7,Math.PI/2);
  // Steam header returns into the wall above head height. The unions mark
  // where the fixed supply can be disconnected for overhaul.
  pipe(press,oxide,[[41,308,-4],[40,335,-12],[14,346,-34],[-19,346,-56],[30,350,-91],[171,350,-167],[211,326,-176]],7);
  for(const t of [.19,.54,.88]){
    const px=30+141*t,pz=-91-76*t;
    bar(press,brass,[px-3,350,pz+1.6],[px+3,350,pz-1.6],19,19,true);
  }

  const gate=room.spots.find(s=>s.id==='portal_map'),gz=(gate.y-240)/D;
  const receiver=group(k.root,gate.x+277,ground(gate.x,gz)+48,gz+90);receiver.name='Gate cooling receiver';
  // Drawn-steel pressure vessel, two saddles, riveted flanges, pressure dial
  // and the outlet feeding the right-hand transit coil.
  for(const dx of [-56,52]){
    box(receiver,gunmetal,dx,8,0,26,15,67);
    for(const dz of [-21,21])bar(receiver,iron,[dx,12,dz],[dx,49,dz*.67],13,12);
  }
  turning(receiver,enamel,[[0,-95],[15,-94],[28,-87],[34,-77],[36,-65],[36,65],[34,77],[28,87],[15,94],[0,95]],
    20,0,54,0,Math.PI/2);
  for(const dx of [-68,-52,52,68])drum(receiver,dx===-68||dx===68?brass:iron,dx,54,0,37.5,5,0,Math.PI/2);
  box(receiver,brass,-7,56,36,40,11,3);
  for(const dx of [-21,7])drum(receiver,iron,dx,56,38,2,2,Math.PI/2);
  drum(receiver,brass,-29,94,0,9,20);
  drum(receiver,gunmetal,-29,120,2,24,12,Math.PI/2);
  drum(receiver,ceramic,-29,120,9,19.5,3,Math.PI/2);
  ring(receiver,brass,-29,120,12,20.5,2.6);
  for(let i=0;i<7;i++){
    const a=(.80+i*1.4/6)*Math.PI;
    const tick=r=>[-29+r*Math.cos(a),120-r*Math.sin(a),12.5];
    bar(receiver,gunmetal,tick(13.5),tick(17.5),1.9);
  }
  bar(receiver,oxide,[-30,119,13],[-20,131,13],2.5);
  pipe(receiver,copper,[[89,53,0],[104,53,-2],[109,63,-12],[108,87,-39],[93,104,-59],[62,108,-80]],4.8);
  pipe(receiver,rubber,[[-80,40,22],[-94,16,31],[-84,3,44],[-48,4,46],[-29,4,56],[-31,5,73],[-76,6,69]],4.5);
  const valve=group(receiver,37,103,1);
  drum(receiver,brass,37,93,0,6,23);ring(valve,oxide,0,4,0,15,3);
  for(let j=0;j<3;j++){const a=TAU*j/3;bar(valve,oxide,[0,4,0],[15*Math.cos(a),4+15*Math.sin(a),0],3);}
  k.finish();batchCastingTools(T,[press,wheel,ram,receiver],new Set(),own);
  // The casting pockets collect scale, with vertical mineral traces in the
  // paint and polished die. A single linear finish tile serves all batches.
  const size=64,bytes=new Uint8Array(size*size*4);let state=539;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    const nx=i*TAU/size,ny=j*TAU/size,index=(j*size+i)*4,noise=state/4294967296;
    bytes[index]=Math.min(255,Math.max(0,128+46*Math.sin(3*nx+2*Math.sin(ny))+27*Math.cos(7*nx-2*ny)+58*(noise-.5)));
    bytes[index+1]=144+62*Math.sin(21*nx+1.3*Math.sin(2*ny));bytes[index+2]=255*noise;bytes[index+3]=255;
  }
  const finish=own(new T.DataTexture(bytes,size,size));
  finish.wrapS=finish.wrapT=T.RepeatWrapping;finish.generateMipmaps=true;finish.minFilter=T.LinearMipmapLinearFilter;finish.magFilter=T.LinearFilter;finish.needsUpdate=true;
  const surface=press.children.find(node=>node.isMesh).material,finishShader=surface.onBeforeCompile;
  surface.customProgramCacheKey=()=>'albany-working-castings';
  surface.onBeforeCompile=shader=>{
    finishShader(shader);shader.uniforms.ironScale={value:finish};
    shader.uniforms.workLamp={value:new T.Vector3(x+109,press.position.y+272,z+46)};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 workLamp;varying vec2 castingUV;varying vec3 lightToIron;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 face=abs(normal);
        lightToIron=(modelMatrix*vec4(position,1.)).xyz-workLamp;
        castingUV=(face.y>max(face.x,face.z)?position.xz:(face.x>face.z?position.zy:position.xy))/88.;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D ironScale;varying vec2 castingUV;varying vec3 lightToIron;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 pores=texture2D(ironScale,castingUV).rgb;
        float finishWear=smoothstep(.52,.77,.82*pores.r+.18*pores.g);
        float paint=smoothstep(.002,.024,diffuseColor.g-diffuseColor.r);
        diffuseColor.rgb*=.86+.26*pores.b;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.132,.066,.032),finishWear*(.29+.49*paint));`)
      .replace('roughnessFactor=vWorkshopFinish.x;','roughnessFactor=clamp(vWorkshopFinish.x+.19*finishWear-.04,.08,.95);')
      .replace('totalEmissiveRadiance=vWorkshopEmission;',`totalEmissiveRadiance=vWorkshopEmission;
        float lampRange=length(lightToIron);
        float cone=smoothstep(-.12,.66,dot(lightToIron/max(1.,lampRange),vec3(-.43,-.89,-.15)));
        vec3 incident=mat3(viewMatrix)*(-lightToIron/max(1.,lampRange));
        float workLampIrradiance=cone*(.27+.73*max(0.,dot(normal,incident)))/(1.+lampRange*lampRange*.000031);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(2.1,1.34,.62)*workLampIrradiance;`);
  };

  // Hot scale is ejected on contact. A single short-lived line draw holds all
  // flecks and the tooling stays visible between strikes.
  const count=18,positions=new Float32Array(count*6),colors=[],seeds=[];
  for(let i=0;i<count;i++){
    const a=i*2.39996,speed=120+((i*71)%154);
    seeds.push([Math.cos(a)*speed,72+(i*51)%155,Math.abs(Math.sin(a))*speed*.9]);
    colors.push(1,.66,.21,.71,.092,.012);
  }
  const particles=own(new T.BufferGeometry());
  const attr=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
  particles.setAttribute('position',attr);particles.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  particles.boundingSphere=new T.Sphere(new T.Vector3(40,112,45),148);
  const sparks=new T.LineSegments(particles,own(new T.LineBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false})));
  sparks.name='Ejected hot mill scale';sparks.visible=false;sparks.userData.ignoreActorDepth=true;press.add(sparks);
  return {update(time){
    const {travel,age}=forgingPhase(time);
    wheel.rotation.z=-4.3*time;ram.position.y=91+travel*64;
    sparks.visible=age>=0&&age<.34;
    if(!sparks.visible)return;
    sparks.material.opacity=1-age/.34;
    for(let i=0;i<count;i++){
      const [vx,vy,vz]=seeds[i];
      for(let end=0;end<2;end++){
        const t=Math.max(0,age-end*.042);
        attr.setXYZ(2*i+end,39+vx*t,92+vy*t-410*t*t,14+vz*t);
      }
    }
    attr.needsUpdate=true;
  },dispose(){k.root.removeFromParent();k.dispose();}};
}
