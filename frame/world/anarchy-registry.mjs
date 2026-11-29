import {gateMeshes} from './anarchy-gatehouse.mjs';

const DEPTH=.58,TAU=2*Math.PI;

// East is +X; the open windows look west down the arrival court and south to
// the scale. The origin is the existing east gate pillar, not the cable trestle.
export function anarchyRegistry(T,map,terrain){
  const root=new T.Group(),regional=map?.regional,design=regional?.design;
  root.name='Ashchain · east receiving gallery and toll house';
  const landmark=design?.galleries?.landmarks.find(([site,,,piece])=>site==='D'&&piece==='SmelterGate');
  if(regional?.no!==1||map.room||!terrain.foundry||!landmark)return {root,dispose(){}};
  const [,dx,dy,,scale]=landmark,D=regional.sites.D;
  root.position.set(D.x+dx+3.5*scale,terrain.height(D.x,D.y),(D.y+dy)/DEPTH);
  const k=gateMeshes(T,root,map),{v,stone,metal,heat,canvas,face,pier,box,bar,section}=k;
  const soot=0x394044,iron=0x58616a,strap=0x82776a,oxide=0x9a5440,bronze=0xbd8a58;
  const brick=0x99654f,clinker=0x765a51,sand=0xc5a184,rim=0xac896e,slate=0x505966;
  const beam=(color,a,b,w,d=w,sides=4)=>bar(metal,color,a,b,w,d,sides);
  const plate=(color,...args)=>box(metal,color,...args);
  const block=(color,...args)=>box(stone,color,...args);

  // Four battered caissons intersect the true east headland at different
  // elevations. The gallery above is a hollow building with ledges and flues.
  for(const [x,z,w,d,foot] of [[269,48,66,104,-146],[492,54,80,105,-122],
    [272,408,70,109,-179],[499,410,85,111,-146]]){
    pier(stone,[clinker,brick,rim,clinker,sand],x,z,[
      [w+23,d+15,foot,12,8,1],[w+19,d+12,foot+43,11,5,0],
      [w,d,-29,9],[w+4,d+4,-18,8],[w-7,d-4,54,7],[w+6,d+9,67,8]]);
  }
  block(clinker,388,15,69,301,80,69,4);
  block(brick,499,12,228,76,82,309,4);
  // Cut through each relieving arch, including its intrados. There is no
  // closing polygon in the opening. Slightly proud wedge stones catch the sun.
  function vault(cx,half,spring,rise,z,depth){
    const radius=half-18,pts=[[cx-half,spring]];
    for(let j=0;j<=12;j++){
      const t=Math.PI*(1-j/12);pts.push([cx+(radius+7)*Math.cos(t),spring+(rise+7)*Math.sin(t)]);
    }
    pts.push([cx+half,spring],[cx+half,80],[cx-half,80]);
    section(stone,brick,pts,z-depth,z-2);
    for(let j=0;j<11;j++){
      const a=j*Math.PI/11+.009,b=(j+1)*Math.PI/11-.009,band=j===5?17:12;
      const p=(t,r,h)=>[cx+r*Math.cos(t),spring+h*Math.sin(t)];
      section(stone,[rim,clinker,sand,brick][j%4],[p(a,radius,rise),p(a,radius+band,rise+band),
        p(b,radius+band,rise+band),p(b,radius,rise)],z-depth,z+(j===5?5:1));
    }
  }
  vault(330,67,-53,90,429,46);vault(458,61,-53,80,429,46);
  block(rim,390,76,238,292,19,402,5);
  plate(soot,389,89,235,321,15,427,5);
  plate(strap,389,101,235,325,9,431,4);
  // Clerk's bay: the shaded end wall and west service window face different
  // parts of the route. Shutters, desks, and figures lie behind real apertures.
  block(brick,389,189,51,264,165,23,3);
  block(clinker,509,192,231,18,171,347,3);
  for(const z of [55,160,283,402]){
    pier(metal,[soot,oxide,iron,strap],254,z,[[24,32,102,3],[26,33,122,4],
      [20,22,133,2],[17,20,237,2],[30,32,261,3]]);
    beam(iron,[254,215,z],[254,256,z+24],7,9);
  }
  for(const x of [254,380,511]){
    pier(metal,[soot,oxide,iron,bronze],x,407,[[23,27,103,3],[24,28,120,3],
      [16,19,130,2],[18,19,246,2],[29,28,261,3]]);
  }
  // Set back the lit panes so figures and mullions cast real shadows inside.
  plate(soot,390,178,327,218,117,12,3);
  for(const x of [318,351,430,463]){
    box(heat,0xe9aa61,x,200,335,22,40,3);
    plate(bronze,x,192,338,24,3,3);
  }
  block(0x7e6255,447,148,150,117,85,59,3);
  for(const z of [129,157,186])box(heat,0xde9558,387,171,z,3,23,19);
  plate(oxide,386,140,155,5,10,102,1);
  // A sorting counter with bound folios, date stamp, and two shift clerks.
  plate(soot,377,134,380,151,53,30,3);plate(bronze,377,164,380,171,7,35,2);
  for(let i=0;i<4;i++)plate(i%2?oxide:strap,406-i*2,169+i*3,380,20+i*2,3,15,1);
  plate(iron,319,175,378,9,25,10,1);beam(bronze,[319,185,378],[331,193,379],4);
  function clerk(x,z,y,turn){
    const p=(l,h,f)=>[x+Math.cos(turn)*l+Math.sin(turn)*f,y+h,z-Math.sin(turn)*l+Math.cos(turn)*f];
    for(const side of [-1,1]){
      beam(soot,p(side*6,3,0),p(side*5,36,-1),9,10,6);
      beam(oxide,p(side*11,62,0),p(side*17,48,6),8,8,6);
      beam(bronze,p(side*17,48,6),p(side*11,48,16),6,7,6);
    }
    pier(metal,[0x735649,0xa76549,strap],x,z,[[22,14,y+34,3],[17,15,y+42,2],[25,17,y+61,4],[17,13,y+68,3]]);
    pier(metal,[0xa5785d,0xdfb18a,soot],x,z,[[12,12,y+67,3],[13,14,y+78,3],[16,16,y+80,3],[13,14,y+85,3]]);
  }
  clerk(354,356,107,.04);clerk(306,172,107,-1.23);
  plate(bronze,258,169,175,32,8,134,2);
  for(const z of [129,183,218]){
    plate(iron,258,142,z,20,46,7,2);plate(rim,258,176,z,21,6,18,1);
  }
  for(const x of [310,446]){
    const hinge=x<350?-1:1;
    plate(oxide,x+hinge*30,226,410,26,43,8,2);
    for(let i=0;i<4;i++)plate(strap,x+hinge*30,211+i*9,415,22,2,3);
  }
  // The shutter and counterweight each bake to one drawable; their tracks
  // remain attached to the opening. Both reuse the fixed building's finish.
  const shutterFinish=k.hold(metal.clone()),weightFinish=k.hold(metal.clone());
  for(const x of [269,376]){
    plate(strap,x,240,411,9,155,11,2);
    plate(soot,x,284,416,12,12,16,2);
  }
  for(let i=0;i<5;i++){
    const y=176+i*15;
    box(shutterFinish,i%2?0x94604b:0x7e584b,322,y,414,98,15,6,1);
    box(shutterFinish,strap,322,y+5,418,99,3,3);
  }
  box(shutterFinish,bronze,322,168,418,103,7,8,2);
  box(shutterFinish,iron,322,204,419,18,26,5,1);
  for(const x of [278,365])box(shutterFinish,iron,x,207,419,4,73,4);
  plate(oxide,393,233,412,12,129,12,2);
  box(weightFinish,iron,393,264,422,15,44,13,2);
  box(weightFinish,bronze,393,267,429,16,7,3);
  beam(soot,[375,294,419],[393,294,419],8,6);
  // Saw-cut slates with two opposing pitches and a separate lantern roof.
  function roof(x0,x1,z0,z1,eave,ridge){
    const mid=(x0+x1)/2;
    section(metal,soot,[[x0,eave-8],[x1,eave-8],[mid,ridge]],z0,z1);
    for(const side of [-1,1]){
      const ex=side<0?x0:x1,extent=z1-z0;
      for(let i=0;i<8;i++){
        const front=z1-i*extent/8,back=z1-(i+1)*extent/8,tint=[slate,0x647078,0x59616b,0x737471][(i+(side===1?2:0))%4];
        const points=[v(ex,eave,back),v(ex,eave,front),v(mid,ridge+2,front),v(mid,ridge+2,back)];
        face(metal,tint,side<0?points:points.reverse());
        beam(strap,[ex,eave+2,front],[mid,ridge+4,front],3.4,3.4);
      }
      plate(oxide,ex,eave-6,(z0+z1)/2,12,14,extent+9,2);
    }
    plate(strap,mid,ridge+3,(z0+z1)/2,12,7,z1-z0+10,2);
    for(const z of [z0-2,z1+2])for(const x of [x0,x1])beam(bronze,[x,eave,z],[mid,ridge,z],7,6);
  }
  plate(iron,386,264,232,301,19,388,3);
  roof(222,553,17,431,278,365);
  // Tall processing stack and a vented lantern break the long roof line.
  pier(stone,[clinker,brick,rim],465,106,[[89,82,267,8],[92,84,350,9],[72,66,362,8],[66,64,437,7]]);
  for(let i=0;i<4;i++)box(metal,i%2?iron:oxide,465,370+i*22,106,73,7,73,2);
  plate(soot,465,439,106,91,19,87,4);
  for(const side of [-1,1])for(const j of [-1,1])plate(iron,465+side*28,471,106+j*27,8,52,8,1);
  box(heat,0xe5ab73,465,464,107,36,23,33,3);
  roof(414,518,57,155,494,530);
  const cx=320,cz=74;
  for(const [w,y,top,tint] of [[43,299,370,oxide],[36,370,433,iron],[32,433,499,oxide],[37,499,522,soot]]){
    pier(metal,[tint],cx,cz,[[w,w,y,9],[w-3,w-3,top,8]]);
    plate(strap,cx,top-4,cz,w+6,5,w+6,4);
  }
  // Enclosed transfer walk bridges directly off the old east pillar. Its
  // lowest on-deck steel clears 280 above the street even at the arch jamb.
  const west=24,east=292,czWalk=15;
  plate(soot,(west+east)/2,315,czWalk,east-west+10,26,88,4);
  plate(rim,(west+east)/2,331,czWalk,east-west+17,8,95,2);
  for(const z of [-22,52]){
    for(let i=0;i<4;i++){
      const x=west+i*(east-west)/3;
      beam(iron,[x,332,z],[x,439,z],11,11);
      if(i<3){
        const next=west+(i+1)*(east-west)/3;
        beam(oxide,[x+4,334,z],[next-4,380,z],6,6);
        beam(iron,[x+3,378,z],[next-3,378,z],5);
      }
    }
    plate(oxide,(west+east)/2,424,z,east-west+12,13,11);
  }
  plate(soot,158,446,13,285,17,112,4);
  for(const z of [-37,66])plate(strap,158,446,z,282,7,6);
  for(const x of [57,170,247]){
    plate(soot,x,393,1,39,42,12,2);box(heat,0xf3aa5c,x,395,9,23,22,3);
    plate(bronze,x,391,11,28,3,4);
  }
  // Bracketed sloping gallery returns continue down to the kiln-side wall;
  // all new full-height footings are outside the public paving.
  for(const x of [256,473])beam(iron,[x,105,94],[x,319,39],18,20);
  const clothX=391,clothZ=431;
  beam(bronze,[clothX-35,271,clothZ],[clothX+35,271,clothZ],5);
  for(let i=0;i<5;i++)for(let j=0;j<6;j++){
    function corner(q,p){
      const u=q/5,t=p/6;
      return v(clothX+(u-.5)*62+6*t,269-t*(76+12*(1-Math.abs(2*u-1))),
        clothZ+2+4.5*Math.sin(u*7+t*2.1)*t);
    }
    const a=i/5,b=(i+1)/5,c=1-j/6,d=1-(j+1)/6;
    face(canvas,0xeee0c6,[corner(i,j),corner(i,j+1),corner(i+1,j+1),corner(i+1,j)],[[a,c],[a,d],[b,d],[b,c]]);
  }
  k.finish();
  const names=new Map([[metal,'Iron toll bridge, roofs and staffed counters'],[stone,'Refractory receiving house on east headland'],
    [heat,'Recessed tally windows and vent beacon'],[canvas,'Registry seal above the receiving windows']]);
  let shutter,weight;
  for(const m of root.children){
    if(m.material===shutterFinish){shutter=m;m.name='Receiving window steel shutter';m.material=metal;}
    else if(m.material===weightFinish){weight=m;m.name='Registry shutter counterweight';m.material=metal;}
    else m.name=names.get(m.material);
  }
  let last=-1;
  function update(){
    const state=globalThis.PF?.exploration?.stateFor(map);
    const approaching=state?.motion?.rider&&state.motion.to===1;
    const t=state?.stage>=2?1:approaching?Math.min(1,Math.max(0,(state.position-.44)/.49)):0;
    const open=t*t*(3-2*t);
    if(open===last)return;
    shutter.position.y=87*open;weight.position.y=-79*open;
    root.userData.shutterOpen=open;last=open;
  }
  update();
  return {root,ready:k.ready,update,dispose:k.dispose};
}
