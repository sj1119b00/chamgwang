import {workshop} from './workshop-kit.mjs';
import {gatherYardFixtures,stackSmoke} from './foundry-batches.mjs';

const D=.58,TAU=Math.PI*2;

export function foundryYard(T,map,terrain){
  const k=workshop(T),{root,group,box,drum,bar,hoop,instance,mat,own}=k;
  root.name='Anarchy · casting bay, flux crusher and furnace house';
  const decks=new Map(terrain.galleries.decks.map(p=>[p.id,p])),obstacles=[],pending=[],vapour=[];
  let disposed=false,elapsed=0;
  const iron=mat(0x50555a,.68,.50),char=mat(0x282e31,.51,.76),rust=mat(0x934e35,.44,.76);
  const umber=mat(0x6d5447,.32,.85),brass=mat(0xc39554,.63,.50),tin=mat(0x949a95,.65,.47);
  const lining=mat(0xb9a087,.08,.95),brick=mat(0x955e45,.09,.91),coke=mat(0x42403f,.09,.93),dust=mat(0x806855,.05,.96);
  const glow=mat(0xff8d36,.10,.45,{emissive:0xff520c,emissiveIntensity:1.42}),hot=mat(0xffcd75,.07,.47,{emissive:0xff9b31,emissiveIntensity:1.13});
  const bathMaterial=mat(0xff9a4d,.13,.56,{emissive:0xff8437,emissiveIntensity:1.3});
  const skins=new T.TextureLoader(),baseUrl=new URL('../../assets/campaign/world/anarchy/',import.meta.url);
  function skin(file,install){
    pending.push(skins.loadAsync(new URL(file,baseUrl).href).then(tex=>{
      if(disposed){tex.dispose();return;}
      tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;install(own(tex));
    },()=>{}));
  }
  skin('oxidised-works.webp',tex=>{
    for(const m of [iron,char,umber,rust,tin]){m.map=tex;m.needsUpdate=true;}
  });
  skin('ladle-surface.webp',tex=>{
    bathMaterial.color.setHex(0xffffff);bathMaterial.emissive.setHex(0xffd4a3);
    bathMaterial.map=bathMaterial.emissiveMap=tex;bathMaterial.needsUpdate=true;
  });
  for(const m of [iron,char,rust,umber,tin,brass,lining,brick,coke,dust])m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 foundryPosition;')
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec4 p=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        foundryPosition=(modelMatrix*p).xyz;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 foundryPosition;
      float yardNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec3 q=fract(vec3(i.x,i.y,i.x)*.1031);
        q+=dot(q,q.yzx+33.33);float a=fract((q.x+q.y)*q.z);
        return .50+.23*sin((i.x+f.x)*2.17+(i.y+f.y)*1.81+.73*sin(p.x*.83))+.27*sin(p.x*.40-p.y*.81+a*.41);}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=foundryPosition;vec2 st=vec2(p.x+.43*p.z,p.y+.41*p.z);
        float weather=.65*yardNoise(st*.065)+.35*yardNoise(st*.219+18.);
        float seam=smoothstep(.62,.88,weather)*(.56+.44*sin(p.y*.036+2.*sin(st.x*.084)));
        diffuseColor.rgb*=.79+.36*weather;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.30,.77,.59),seam*.63);`);
  };
  function floorPatch(id,tag){
    const deck=decks.get(id),v=[],uv=[],indices=[],top=deck.h+1.28;
    v.push(deck.x,top,deck.z);uv.push(.5,.5);
    for(const [x,z] of deck.polygon){
      v.push(deck.x+x*.988,top,deck.z+z*.988);uv.push(.5+.5*x/deck.rx,.5-.5*z/deck.rz);
    }
    for(let i=0;i<deck.polygon.length;i++)indices.push(0,(i+1)%deck.polygon.length+1,i+1);
    const g=own(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    const material=own(new T.MeshStandardMaterial({roughness:.96,metalness:.03,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
    const n=new T.Mesh(g,material);n.name=tag+' floor scars';n.receiveShadow=true;n.visible=false;root.add(n);
    skin('yard-'+tag+'.webp',tex=>{material.map=tex;material.needsUpdate=true;n.visible=true;});
  }
  for(const [id,tag] of [['O','casting'],['F','flux'],['D','kiln']])floorPatch(id,tag);
  function frame(id,dx,dy,a=0){
    const d=decks.get(id),g=group(root,d.x+dx,d.h,d.z+dy/D);
    g.rotation.y=a;return g;
  }
  function solid(g,id,x,z,w,d){
    g.updateWorldMatrix(true,false);
    const p=g.localToWorld(new T.Vector3(x,0,z)),key=Symbol(id);
    terrain.setBarrier(key,{x:p.x,y:p.z*D,rx:w/2,rz:d/2,yaw:g.rotation.y});
    obstacles.push(key);
  }
  function line(g,m,a,b,r){bar(g,m,a,b,r,r,true);}
  const bolt=own(new T.CylinderGeometry(.50,.50,1,6)),axle=own(new T.CylinderGeometry(.50,.50,1,16));
  const bowl=own(new T.LatheGeometry([[0,0],[40,0],[55,9],[67,57],[73,80],[73,86],[66,87],[60,77],[49,30],[0,23]].map(([r,y])=>new T.Vector2(r,y)),32));
  const vent=own(new T.LatheGeometry([[0,0],[39,0],[42,15],[31,21],[27,89],[34,96],[35,103],[29,105],[24,101],[22,89],[21,28]].map(([r,y])=>new T.Vector2(r,y)),20));
  const chipped=own(new T.IcosahedronGeometry(1,0));
  function slab(g,m,x,z,w,d,y=4,h=8,a=0){box(g,m,x,y,z,w,h,d,0,a);}
  function rivet(g,x,y,z,r=3){instance(g,bolt,tin,x,y,z,r*2,r*.7,r*2);}
  function flange(g,x,y,z,r){
    drum(g,iron,x,y,z,r,7);
    for(let j=0;j<8;j++){const a=j*TAU/8;rivet(g,x+Math.cos(a)*r*.84,y+4,z+Math.sin(a)*r*.84,2.9);}
  }
  function grate(g,x,z,w,d,top=7){
    slab(g,char,x,z,w,d,top-2,6);
    const n=Math.floor(w/11);
    for(let i=0;i<n;i++)box(g,i%5?iron:rust,x+(i-(n-1)/2)*w/n,top+2,z,4,5,d-7);
    for(const side of [-1,1])box(g,tin,x,top+3,z+side*(d/2-3),w,4,5);
  }
  function stack(g,x,z,h,r){
    drum(g,brick,x,h*.45,z,r,h*.90);
    for(let i=0;i<7;i++)flange(g,x,15+i*(h-22)/7,z,r*(i%2?1.025:1.068));
    drum(g,char,x,h-10,z,r*.89,28);flange(g,x,h+6,z,r*1.09);
    drum(g,char,x,h+10,z,r*.80,4);drum(g,glow,x,h+12,z,r*.59,3);
    for(const s of [-1,1])line(g,iron,[x+s*8,11,z+r+4],[x+s*8,h-16,z+r+4],3);
    for(let y=30;y<h-10;y+=19)line(g,tin,[x-10,y,z+r+7],[x+10,y,z+r+7],3);
    const p=g.localToWorld(new T.Vector3(x,h+16,z));vapour.push({x:p.x,y:p.y,z:p.z,r:r*2.63,seed:r*.17});
  }
  function rimPlate(g,x,z,w,d,rot=0){
    const pad=group(g,x,0,z);pad.rotation.y=rot;
    slab(pad,iron,0,0,w,d,3.5,5);
    for(const sx of [-1,1])for(const sz of [-1,1])rivet(pad,sx*(w/2-8),6.6,sz*(d/2-8),3);
    for(let j=0;j<3;j++){
      const px=-w*.29+j*w*.30;box(pad,j%2?tin:rust,px,6.7,d*.25,18+j*7,1.2,2,0,-.19+j*.08);
    }
    for(let a=0;a<Math.floor(w/17)-1;a++)for(let b=0;b<Math.floor(d/14)-1;b++){
      box(pad,umber,-w/2+17+a*17,6.2,-d/2+13+b*14,8,1.6,2.3,0,(a+b)%2?.77:-.77);
    }
    box(pad,char,w*.34,6.5,-d*.27,16,1.2,9);box(pad,tin,w*.34,7.3,-d*.27,10,1.4,2.3);
  }
  function furnaceMouth(g,x,y,z,w,h){
    box(g,char,x,y,z,w,h,9);box(g,glow,x,y,z+5,w*.86,h*.73,4);
    for(let j=0;j<7;j++)box(g,char,x+(j-3)*w*.135,y+1,z+9,5,h+2,9);
    box(g,lining,x,y-h*.52,z+11,w+16,7,32);
    for(const side of [-1,1])box(g,rust,x+side*(w*.52),y,z+5,8,h+12,21);
  }
  function basalRubble(g,coords){
    coords.forEach(([x,z,s,a],j)=>{
      instance(g,chipped,j%3?coke:umber,x,s*.31,z,s*1.03,s*.62,s*.83,.35,a,.13*j);
      instance(g,chipped,dust,x+s*.84,s*.13,z+s*.47,s*.38,s*.22,s*.28,.11,a*2,.31);
    });
  }
  // Casting bay: refractory crucible suspended on two trunnion bearings above the ingot runner.
  const cast=frame('O',-405,138,-.37);
  cast.name='Heat one · tilting ladle and permanent moulds';
  solid(cast,'casting cradle',-13,-21,190,171);
  for(const side of [-1,1]){
    box(cast,iron,-11+side*80,13,-20,39,26,164);
    box(cast,rust,-11+side*80,70,-29,24,108,72);
    bar(cast,iron,[-11+side*80,29,39],[-11+side*80,111,-23],16,16);
    for(const z of [-85,39])for(const s of [-1,1])rivet(cast,-11+side*80+s*12,28,z,3.5);
    instance(cast,axle,tin,-11+side*89,111,-28,29,33,29,0,0,Math.PI/2);
    instance(cast,axle,char,-11+side*103,111,-28,35,8,35,0,0,Math.PI/2);
  }
  const pot=group(cast,-11,64,-22);pot.rotation.x=.24;
  instance(pot,bowl,iron,0,0,0,1,1,1);
  for(const [y,r,m] of [[14,55,rust],[50,66,char],[79,72,rust]])hoop(pot,m,0,y,0,r,Math.PI/2);
  for(let i=0;i<12;i++){
    const a=i*TAU/12,co=Math.cos(a),si=Math.sin(a);
    bar(pot,umber,[co*53,10,si*53],[co*72,77,si*72],4.5,5.5);
  }
  const bath=group(pot,0,72.5,0);bath.rotation.x=-pot.rotation.x;
  drum(bath,bathMaterial,0,0,0,60,2);
  for(let j=0;j<6;j++){
    const a=j*2.39996,rad=51+j%3;
    instance(bath,chipped,umber,Math.cos(a)*rad,1.4,Math.sin(a)*rad,4+j,1.1,2+j%3,0,a);
  }
  for(const side of [-1,1])bar(pot,lining,[13+side*11,79,54],[13+side*17,79,82],5,7);
  box(pot,glow,13,76,71,21,3,29);
  const pourPath=new T.CatmullRomCurve3([[2,119,76],[2,110,82],[2.4,72,91],[3,29,94]].map(v=>new T.Vector3(...v)));
  const stream=own(new T.TubeGeometry(pourPath,14,2.8,7,false));
  const ribbon=new T.Mesh(stream,hot);cast.add(ribbon);
  for(let j=0;j<3;j++){
    const x=-42+j*45;box(cast,char,x,13,94,36,22,59);box(cast,lining,x,24.5,94,33,4,56);
    box(cast,j===1?glow:rust,x,27,94,21,2,44);box(cast,iron,x,5,94,41,5,66);
  }
  solid(cast,'ingot moulds',3,94,139,63);
  grate(cast,-15,139,190,24);
  for(let j=0;j<3;j++)rimPlate(cast,-109+j*88,177+(j===2?6:0),83,66,.02*j);
  basalRubble(cast,[[-111,29,18,.3],[-108,-72,22,1.8],[92,35,17,1.6],[81,63,12,.2],[-87,109,13,.8]]);
  // Low blast services shoulder the gate, leaving its opening and the deck connections clear.
  const blower=frame('O',-624,-72,.12);blower.name='Gatehouse blast blower';
  solid(blower,'blast blower',0,-8,120,122);
  box(blower,lining,0,10,-8,136,20,135);box(blower,char,0,46,-20,112,65,90);
  instance(blower,vent,rust,-14,77,-31,.77,1.52,.77);flange(blower,-14,143,-31,25);
  box(blower,iron,0,80,-24,120,10,101);
  instance(blower,axle,iron,19,47,24,69,23,69,Math.PI/2);
  hoop(blower,brass,19,47,37,29);
  for(let j=0;j<8;j++){
    const a=j*TAU/8;box(blower,tin,19+Math.cos(a)*15,47+Math.sin(a)*15,38,20,4,4,0,0,a+.46);
  }
  for(let j=0;j<4;j++)line(blower,iron,[-49,28+13*j,36],[-26,28+13*j,36],3);
  // The shade is cantilevered from the blower housing above its repair shelf.
  const sail=mat(0xb24b35,.01,.93,{side:T.DoubleSide,vertexColors:true});
  const fabric=own(new T.PlaneGeometry(1,1,12,8)),points=fabric.attributes.position,shade=[];
  for(let i=0;i<points.count;i++){
    const u=points.getX(i)+.5,v=points.getY(i)+.5;
    const dip=23*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)+9*Math.sin(v*Math.PI*.93)*u;
    points.setXYZ(i,-45-u*138,126-18*u-dip+2.7*Math.sin(v*17+u*5)*u,-62+v*124);
    const hem=Math.min(u,1-u,v,1-v)<.045,k=hem?.60:.93+.055*Math.cos(v*21);
    shade.push(k,hem?k*.65:k*.91,k*.83);
  }
  fabric.setAttribute('color',new T.Float32BufferAttribute(shade,3));fabric.computeVertexNormals();
  const awning=new T.Mesh(fabric,sail);awning.castShadow=awning.receiveShadow=true;blower.add(awning);
  for(const z of [-62,62]){
    bar(blower,rust,[-46,62,z*.80],[-46,129,z],5,6);line(blower,iron,[-45,127,z],[-185,111,z],5);
    bar(blower,iron,[-49,82,z*.82],[-144,114,z],5,5);rivet(blower,-182,111,z,4);
  }
  // Western flux crusher. The hopper, grizzly bars, discharge chute and worn jaw form a single readable silhouette.
  const crusher=frame('F',-337,-67,-.40);crusher.name='West kiln feed · grizzly and flux crusher';
  solid(crusher,'flux crusher',-7,-15,181,176);
  slab(crusher,lining,-7,-14,196,185,6,12);
  for(const x of [-79,66])for(const z of [-81,50]){
    box(crusher,char,x,70,z,14,131,19);box(crusher,iron,x,17,z,31,10,37);
    for(const s of [-1,1])rivet(crusher,x+s*9,23,z,3);
  }
  for(const x of [-80,67]){
    bar(crusher,rust,[x,30,53],[x,116,-83],11,13);
    bar(crusher,iron,[x,30,-80],[x,116,53],10,14);
  }
  const hopper=own(new T.CylinderGeometry(1,.44,1,4,1,true,Math.PI/4));rust.side=T.DoubleSide;
  instance(crusher,hopper,rust,-7,141,-15,138,90,127);
  for(const s of [-1,1]){
    box(crusher,umber,-7,187,-15+s*91,204,13,13);box(crusher,iron,-7+s*98,186,-15,12,15,194);
  }
  for(let j=0;j<10;j++)bar(crusher,tin,[-91+18*j,181,-96],[-91+18*j,181,66],6,7);
  for(let j=0;j<22;j++){
    const a=j*2.4,r=Math.sqrt(j/22)*75;
    instance(crusher,chipped,j%3?coke:umber,-7+Math.cos(a)*r,153+(j%4)*5,-15+Math.sin(a)*r,13+j%5,13+j%4,10+j%3,.4,j*.78);
  }
  box(crusher,char,-7,60,27,88,49,73);
  for(let i=0;i<7;i++)box(crusher,lining,-40+11*i,66,63,5,28,13,.32);
  box(crusher,rust,-7,42,73,100,9,93,.34);grate(crusher,-8,115,111,44,9);
  solid(crusher,'crusher discharge chute',-7,87,98,63);
  basalRubble(crusher,[[66,109,33,.8],[79,84,25,2.1],[75,130,16,.1],[109,104,18,.6],[-82,30,20,1.7],[-116,-35,11,1.7]]);
  // Eastern cupola is assembled from firebrick courses, a ribbed shell, bustle pipe, charging deck and twin exhausts.
  const kiln=frame('D',342,-72,.19);kiln.name='East gate · hot-blast cupola';
  solid(kiln,'cupola house',-8,10,208,212);
  slab(kiln,lining,-8,-2,218,204,9,18);
  box(kiln,brick,-8,76,-3,185,120,166);box(kiln,iron,-8,145,-3,208,16,182);
  for(const sx of [-1,1])for(const sz of [-1,1]){
    box(kiln,char,-8+sx*86,79,-3+sz*78,16,113,16);box(kiln,rust,-8+sx*86,108,-3+sz*78,24,12,24);
  }
  const cavity=own(new T.CylinderGeometry(.51,.46,1,20));
  instance(kiln,cavity,umber,-16,200,-19,140,103,140);
  for(const y of [154,188,236])flange(kiln,-16,y,-19,73);
  for(let j=0;j<14;j++){
    const a=j*TAU/14;line(kiln,iron,[-16+66*Math.cos(a),157,-19+66*Math.sin(a)],[-16+71*Math.cos(a),236,-19+71*Math.sin(a)],4.5);
  }
  hoop(kiln,rust,-16,174,-19,76,Math.PI/2);
  for(const a of [-.86,.24,1.35,2.45,3.55,4.66]){
    const x=-16+77*Math.cos(a),z=-19+77*Math.sin(a);
    line(kiln,iron,[x,176,z],[x,151,z],10);
    line(kiln,rust,[x,151,z],[-16+64*Math.cos(a),139,-19+64*Math.sin(a)],9);
  }
  stack(kiln,-42,-40,352,29);stack(kiln,45,-51,277,21);
  furnaceMouth(kiln,-9,68,80,97,67);
  for(let i=0;i<5;i++)box(kiln,brick,-66+i*30,114,82,28,14,14,0,0,(2-i)*.11);
  for(const sx of [-1,1]){
    box(kiln,rust,-8+sx*69,46,103,17,58,37);box(kiln,iron,-8+sx*70,81,103,24,9,43);
  }
  grate(kiln,-10,129,135,45,9);
  // Rail-side repair stocks and splashed aprons sit at the edges of existing platforms.
  const racks=frame('D',348,128,-.49);
  solid(racks,'casting stock rack',0,0,128,75);
  for(const x of [-51,51])box(racks,umber,x,12,0,19,23,77);
  for(let i=0;i<5;i++){const z=(i-2)*12;bar(racks,i%2?rust:iron,[-69,32,z],[69,32,z],11,11,true);}
  for(let i=0;i<3;i++)bar(racks,tin,[-65,44,-15+i*14],[67,44,-15+i*14],11,11,true);
  const run=frame('O',-85,102,-.59);rimPlate(run,0,0,168,87,.037);rimPlate(run,154,10,129,78,-.05);grate(run,-102,7,24,88,6);
  const sideRun=frame('F',175,-96,.45);grate(sideRun,0,0,126,30,6);rimPlate(sideRun,24,42,89,42,.03);
  const kRun=frame('D',182,-138,.18);rimPlate(kRun,0,0,99,135,.07);grate(kRun,-67,-8,30,128,7);
  k.finish();
  gatherYardFixtures(T,root,own);
  const N=48,texels=new Uint8Array(N*N*4);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const a=(x+.5)/N*2-1,b=(y+.5)/N*2-1;
    const noise=.83+.14*Math.sin(9*a+1.4*Math.cos(7*b))+.12*Math.cos(11*b+2.1*Math.sin(4*a));
    const alpha=Math.max(0,1-(a*a+b*b)/(noise*noise));const i=(y*N+x)*4;
    texels[i]=texels[i+1]=texels[i+2]=255;texels[i+3]=Math.round(175*alpha*alpha);
  }
  const puffTex=own(new T.DataTexture(texels,N,N));puffTex.needsUpdate=true;puffTex.minFilter=T.LinearFilter;puffTex.magFilter=T.LinearFilter;
  const smoke=stackSmoke(T,vapour,puffTex,own);root.add(smoke.mesh);
  function update(dt){
    elapsed+=dt;
    glow.emissiveIntensity=1.32+.10*Math.sin(elapsed*3.1)+.06*Math.sin(elapsed*8.6);
    smoke.update(elapsed);
  }
  update(0);
  return {root,ready:Promise.all(pending),update,dispose(){disposed=true;obstacles.forEach(id=>terrain.setBarrier(id,null));k.dispose();}};
}
