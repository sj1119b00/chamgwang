import {workshop} from './workshop-kit.mjs';
import {packArchive} from './archive-batches.mjs';

const D=.58,TAU=Math.PI*2,rows=32;
const clamp=v=>Math.min(1,Math.max(0,v));

// The paper is punched from a continuous, curled strip. Advancing the drum
// feeds complete rows through the slot, preserving the ruling's real spacing.
function recordingStrip(T,own,parent){
  const positions=[],colours=[],rowEnds=[],traces=[];
  const base=new T.Color(0xd3c294),alternate=new T.Color(0xdfcfa8);
  const ruling=new T.Color(0x958c6f),ink=new T.Color(0x633b3d),holes=new T.Color(0x574d41);
  function vertex(x,t,bias=0){
    return [x,-40*t-.75*Math.sin(t*3.5+x*.018),2+11*t*t+bias];
  }
  function quad(points,colour){
    for(const i of [0,1,2,0,2,3]){
      positions.push(...points[i]);colours.push(colour.r,colour.g,colour.b);
    }
  }
  function band(l,r,t,u,d,c){quad([vertex(l,t,d),vertex(l,u,d),vertex(r,u,d),vertex(r,t,d)],c);}
  for(let i=0;i<rows;i++){
    const t=i/rows,u=(i+1)/rows;
    band(-18,18,t,u,0,i%5===0?alternate:base);
    for(const x of [-12,-6,0,6,12])band(x-.12,x+.12,t,u,.12,ruling);
    if(i%4===0)band(-15,15,t,t+.005,.13,ruling);
    if(i%3===1)for(const x of [-16,16])band(x-.65,x+.65,t+.005,u-.004,.13,holes);
    traces.push(positions.length/3);
    band(-.5,.5,t,u,.23,ink);
    rowEnds.push(positions.length/3);
  }
  const g=own(new T.BufferGeometry()),attr=new T.Float32BufferAttribute(positions,3);
  g.setAttribute('position',attr);g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  const paint=own(new T.MeshStandardMaterial({vertexColors:true,roughness:.89,side:T.DoubleSide}));
  const sheet=new T.Mesh(g,paint);sheet.receiveShadow=true;parent.add(sheet);
  let source=null;
  return function update(motion,duration){
    const loaded=motion&&['paper','testing','inked'].includes(motion.phase);
    parent.visible=!!loaded;
    if(!loaded)return;
    if(source!==motion){
      source=motion;
      for(let i=0;i<rows;i++){
        // First four rows are the unprinted leader. The table is reconstructed
        // from the controller even when loading a half-completed water test.
        const u=clamp((i-4)/(rows-4)),v=clamp((i+1-4)/(rows-4));
        const a=motion.pressureAt?.(u*duration)??motion.pressure;
        const b=motion.pressureAt?.(v*duration)??motion.pressure;
        const left=-12+24*a,right=-12+24*b,spread=i<4?0:.70;
        const xs=[left-spread,right-spread,right+spread,left-spread,right+spread,left+spread];
        for(let j=0;j<6;j++)attr.setX(traces[i]+j,xs[j]);
      }
      attr.needsUpdate=true;
    }
    const printed=4+Math.round((rows-4)*clamp(motion.chart));
    g.setDrawRange(0,rowEnds[printed-1]);
  };
}

export function avonStormHatch(T,map,terrain){
  const k=workshop(T),{root,mat,group,box,bar,drum,hoop,own}=k;
  const s=terrain.stormChannel,rig=s?.cfg.testRig,o=terrain.origin;
  root.name='Avon / municipal stilling well';
  root.position.set(o.x,0,o.y/D);
  if(!rig)return {root,update(){},dispose(){k.dispose();root.removeFromParent();}};
  const fixed=group(root),anchors=[fixed],protectedNodes=new Set();
  function moving(parent,name,x=0,y=0,z=0){
    const node=group(parent,x,y,z);node.name=name;anchors.push(node);protectedNodes.add(node);return node;
  }
  const cast=mat(0x3b625d,.51,.61),rim=mat(0x78958a,.58,.46),iron=mat(0x414748,.64,.61);
  const dark=mat(0x252b2a,.32,.76),brass=mat(0xb49456,.68,.46),bright=mat(0xcfb47b,.51,.42);
  const leather=mat(0x665044,.18,.78),enamel=mat(0xc8c4a4,.18,.55);
  const red=mat(0x843e36,.27,.59),graphite=mat(0x41413a,.14,.8),wood=mat(0x896a50,.07,.78);
  const ceramic=mat(0xe4c789,.14,.43,{emissive:0xefad60,emissiveIntensity:.20});
  const yAt=([x,gy])=>terrain.height(o.x+x,o.y+gy);
  const out=s.cfg.outfall,front=-s.at(out).half-15,plane=s.point(out,front-20);
  const water=s.water(out),left=s.point(out-1,front-20),right=s.point(out+1,front-20);
  const slope=(right.z-left.z)/2;
  const arch=group(fixed,out,water,plane.z);arch.rotation.y=-Math.atan(slope);
  const frameWidth=94*Math.hypot(1,slope);
  const gate=moving(arch,'Storm hatch / gate plate');
  box(gate,cast,0,46,0,frameWidth*2-11,97,7);
  box(gate,iron,0,0,0,frameWidth*2-7,7,10);
  for(const y of [10,46,88]){
    box(gate,iron,0,y,4,frameWidth*2-16,4,4);
    for(const x of [-.83,-.43,0,.43,.83])drum(gate,brass,x*frameWidth,y,7,1.9,2,Math.PI/2);
  }
  for(const flip of [-1,1]){
    bar(gate,rim,[flip*(frameWidth-12),11,5],[flip*8,83,5],4.5,3);
    box(arch,iron,flip*(frameWidth+1),87,-2,6,207,12);
    box(arch,brass,flip*(frameWidth+1),92,5,2,196,2);
    box(arch,iron,flip*(frameWidth+13),140,0,17,116,12);
    box(gate,iron,flip*(frameWidth-1),86,5,14,6,6);
  }
  box(arch,cast,0,191,0,frameWidth*2+42,13,16);
  box(arch,brass,0,197,0,frameWidth*2+47,3.4,20);
  for(const flip of [-1,1])bar(arch,cast,[flip*(frameWidth+13),168,0],[flip*(frameWidth-17),191,0],6,9);
  const screw=moving(gate,'Storm hatch / rising screw',0,96,0);
  drum(screw,iron,0,67,0,3.8,137);drum(screw,brass,0,135,0,5.3,3);
  for(let i=0;i<35;i++){
    const a=i*Math.PI/3,b=a+Math.PI/3;
    bar(screw,bright,[4*Math.cos(a),2+i*3.75,4*Math.sin(a)],
      [4*Math.cos(b),2+(i+1)*3.75,4*Math.sin(b)],2.4,2.4);
  }
  drum(arch,brass,0,199,0,10,12);drum(arch,iron,0,207,0,7,4);
  const weights=moving(arch,'Storm hatch / counterweights');
  for(const flip of [-1,1]){
    const x=flip*(frameWidth+13);
    drum(arch,iron,x,192,22,3.6,49,Math.PI/2);
    for(const z of [6,43])drum(arch,brass,x,192,z,8,5,Math.PI/2);
    drum(arch,dark,x,192,46,4,2,Math.PI/2);
    box(weights,iron,x,0,43,14,32,12);box(weights,brass,x,0,50,12,5,2);
    box(weights,iron,x,18,43,5,6,8);
    bar(arch,leather,[x,200,6],[x,200,43],1.8,1.8);
  }
  const cords=group(arch);protectedNodes.add(cords);
  const wire=own(new T.InstancedMesh(own(new T.CylinderGeometry(.95,.95,1,6)),leather,4));
  wire.boundingSphere=new T.Sphere(new T.Vector3(0,133,25),frameWidth+84);
  wire.instanceMatrix.setUsage(T.DynamicDrawUsage);cords.add(wire);
  const transform=new T.Object3D();
  let wireOpening=-1;
  function suspend(open){
    if(wireOpening===open)return;
    wireOpening=open;
    for(const [i,flip] of [-1,1].entries())for(let j=0;j<2;j++){
      const lower=j?weights.position.y+20:gate.position.y+86,upper=192;
      const x=flip*(frameWidth+(j?13:5));
      transform.position.set(x,(upper+lower)/2,j?43:6);transform.scale.set(1,upper-lower,1);transform.updateMatrix();
      wire.setMatrixAt(2*i+j,transform.matrix);
    }
    wire.instanceMatrix.needsUpdate=true;
  }
  // A fixed enamel stage staff, separate from the moving gate edge.
  const staffX=frameWidth+32;
  box(arch,brass,staffX,38,16,11,109,3);
  box(arch,enamel,staffX,38,18,8.5,103,2);
  for(let i=0;i<12;i++)box(arch,i%3===0?red:graphite,staffX-1.2,-7+i*8,19.6,i%3===0?7:4,2.1,.7);

  const [wx,wgy]=rig.wheelBody,wy=yAt(rig.wheelBody),wz=wgy/D;
  const post=group(fixed,wx,wy,wz);
  post.name='Storm hatch / geared pedestal';
  box(post,iron,0,3,0,44,6,39);box(post,cast,0,9,0,34,7,32);
  drum(post,cast,0,31,0,12.5,39);drum(post,brass,0,48,0,14,5);
  box(post,cast,0,63,0,26,26,24);
  // Offset the handwheel from the tall center screw, keeping both silhouettes
  // readable from the north crest. The angle gearbox carries the offset load.
  bar(post,cast,[-1,62,0],[26,89,0],14,18);
  drum(post,brass,26,89,4,10,20,Math.PI/2);
  const dialFrame=group(post,26,89,16);dialFrame.rotation.x=-.21;
  const wheel=moving(dialFrame,'Storm hatch / operating wheel');
  const wheelPaint=mat(0xc9744e,.32,.48);
  hoop(wheel,wheelPaint,0,0,0,31);
  for(let i=0;i<5;i++){
    const a=TAU*i/5;
    bar(wheel,bright,[4*Math.cos(a),4*Math.sin(a),-2],[30*Math.cos(a+.19),30*Math.sin(a+.19),0],3.9,3.9);
    bar(wheel,enamel,[31*Math.cos(a-.09),31*Math.sin(a-.09),0],[31*Math.cos(a+.09),31*Math.sin(a+.09),0],4.8,4.8);
  }
  drum(wheel,brass,0,0,0,7,9,Math.PI/2);drum(wheel,wood,22,21,6,4.3,14,Math.PI/2);
  box(post,brass,0,49,13,22,8,2);box(post,dark,0,49,14.5,17,4,.8);
  const stemEnd=arch.localToWorld(new T.Vector3(0,195,-5));
  // localToWorld already includes the field origin
  const a=[wx,wy+65,wz+7],b=[stemEnd.x-o.x,stemEnd.y,stemEnd.z-o.y/D];
  bar(fixed,iron,a,b,6.8,6.8,true);
  for(const u of [.12,.54,.9]){
    const at=t=>a.map((c,i)=>c+(b[i]-c)*t);
    bar(fixed,brass,at(u-.014),at(u+.014),9.5,9.5,true);
  }

  const [gx,ggy]=rig.gaugeBody;
  const gauge=group(fixed,gx,yAt(rig.gaugeBody),ggy/D);gauge.rotation.y=.12;
  gauge.name='Stilling well / recorder case';
  box(gauge,iron,-3,3,0,61,6,45);
  for(const x of [-25,20])for(const z of [-15,14]){
    box(gauge,cast,x,16,z,8,26,9);box(gauge,brass,x,7,z,11,3,12);
  }
  box(gauge,iron,-3,32,0,57,8,40);
  box(gauge,cast,-3,72,-13,55,79,13);box(gauge,wood,-3,53,2,48,31,26);
  for(const x of [-29,23]){
    box(gauge,cast,x,79,0,6,78,34);box(gauge,brass,x,78,17,2.5,72,2.5);
    box(gauge,rim,x,119,0,10,7,38);
  }
  box(gauge,cast,-3,133,-2,60,8,39);box(gauge,iron,-3,138,-1,65,3.6,42);
  box(gauge,brass,-3,135,20,61,2.5,3);box(gauge,enamel,-3,120,1,49,16,6);
  for(const z of [2,19])for(const x of [-27,21])drum(gauge,bright,x,131,z,1.9,3);
  const meter=group(gauge,-3,102,12);meter.rotation.x=-.16;
  drum(meter,brass,0,0,2,21.8,7,Math.PI/2);
  drum(meter,enamel,0,0,6.1,18.7,1.8,Math.PI/2);
  for(let i=0;i<13;i++){
    const ang=(i-6)*.198,top=16.7,bottom=i%3===0?11.5:14;
    bar(meter,i>9?red:graphite,[bottom*Math.sin(ang),bottom*Math.cos(ang),7.5],
      [top*Math.sin(ang),top*Math.cos(ang),7.5],i%3===0?1.6:.8,.6);
  }
  const needle=moving(meter,'Stilling well / gauge needle',0,0,8);
  bar(needle,red,[0,-4,0],[0,15,0],1.9,1.2);drum(needle,iron,0,0,.8,2.6,3,Math.PI/2);
  const roller=moving(gauge,'Stilling well / chart drum',-3,76,5);
  drum(roller,enamel,0,0,0,11.5,36,0,Math.PI/2);
  for(const side of [-1,1]){
    drum(roller,brass,side*19,0,0,13,4,0,Math.PI/2);
    drum(roller,iron,side*22.2,0,0,5,3.4,0,Math.PI/2);
  }
  for(let i=0;i<9;i++){
    const ang=i*TAU/9;
    bar(roller,leather,[-17,11.55*Math.cos(ang),11.55*Math.sin(ang)],[17,11.55*Math.cos(ang),11.55*Math.sin(ang)],.65,.65);
  }
  box(gauge,dark,-3,63,19,44,4,7);box(gauge,brass,-3,66,21,44,2.5,4);
  const pen=moving(gauge,'Stilling well / ink stylus',-3,63.8,21);
  bar(pen,brass,[-2,12,-3],[0,2,2],2,2);drum(pen,graphite,0,.8,2.4,1.7,3.5);
  const carriage=group(gauge,-3,63,20);
  // The strip owns its geometry and uses a separate draw range.
  protectedNodes.add(carriage);carriage.name='Stilling well / chart sheet';
  const paper=recordingStrip(T,own,carriage);
  const lamp=group(gauge,-28,118,13);drum(lamp,brass,0,0,0,5.1,5);
  drum(lamp,ceramic,0,6,0,3.8,8);drum(lamp,iron,0,11,0,5.4,2.5);
  // Exposed copper line running down the outside of the stilling cabinet.
  bar(gauge,brass,[-36,9,-4],[-36,92,-4],3.8,3.8,true);
  bar(gauge,brass,[-36,91,-4],[-21,100,-4],3.8,3.8,true);
  for(const h of [22,56,84])box(gauge,iron,-33,h,-4,10,3,6);
  k.finish();root.updateMatrixWorld(true);
  const stones=new Set();let finish=null;
  for(const owner of anchors){
    const packed=packArchive(T,owner,stones,protectedNodes,own);
    if(!finish)finish=packed[0];
    // Surface finish and surviving indicator light are stored per vertex.
    for(const mesh of owner.children)if(packed.includes(mesh.material))mesh.material=finish;
  }
  const duration=2*rig.stroke+rig.bleed;
  function update(){
    const state=map.stormHatch,open=clamp(state?.opening??1),pressure=clamp(state?.pressure??1),chart=clamp(state?.chart??0);
    gate.position.y=-19+94*open;screw.rotation.y=open*TAU*2.5;
    weights.position.y=155-94*open;wheel.rotation.z=(1-open)*TAU*1.55;suspend(open);
    needle.rotation.z=(.5-pressure)*2.30;
    roller.rotation.x=-chart*3.65;pen.position.x=-3-12+24*pressure;
    paper(state,duration);
  }
  update();
  return {root,update,dispose(){k.dispose();root.removeFromParent();}};
}
