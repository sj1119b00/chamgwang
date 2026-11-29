import {workshop} from './workshop-kit.mjs';
import {packArchive} from './archive-batches.mjs';

const D=.58,TAU=2*Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t);};

// Route frame: +X uphill, +Z across the track toward the cantilever bearings.
// The car floor remains horizontal while its bogie runs on the inclined rail.
export function courierTram(T,map,terrain){
  const k=workshop(T),{root,own,group,box,bar,drum,mat,instance}=k;
  root.name='Darknet · K-05 aerial courier';
  const cfg=map.regional.design.exploration,o=terrain.origin;
  const [ax,ay]=cfg.sites.lower,[bx,by]=cfg.sites.upper;
  const dx=bx-ax,dz=(by-ay)/D,length=Math.hypot(dx,dz),ux=dx/length,uz=dz/length;
  const at=(s,z)=>({x:o.x+ax+ux*s-uz*z,y:o.y+ay+(uz*s+ux*z)*D});
  const low=terrain.height(o.x+ax,o.y+ay)+cfg.deckLift;
  const high=terrain.height(o.x+bx,o.y+by)+cfg.deckLift,rise=(high-low)/length;
  const pitch=Math.atan(rise),railZ=83,railHeight=395,wheelR=14;
  root.position.set(ax,0,ay/D);root.rotation.y=-Math.atan2(uz,ux);
  const frames=[];
  function assembly(parent,name,x=0,y=0,z=0){
    const g=group(parent,x,y,z);g.name=name;frames.push(g);return g;
  }
  const iron=mat(0x253449,.70,.46),alloy=mat(0x798998,.69,.37);
  const ivory=mat(0xb8c0bb,.49,.37),enamel=mat(0x246575,.47,.36),black=mat(0x242330,.30,.68);
  const bronze=mat(0xb18153,.63,.51),brass=mat(0xdbc082,.65,.38),red=mat(0xa04b57,.39,.51);
  const light=(color,intensity)=>mat(color,.12,.37,{emissive:color,emissiveIntensity:intensity});
  const cyan=light(0x3cd9ff,1.48),amber=light(0xffa259,1.00),violet=light(0xba74fb,.78);
  const rivet=own(new T.CylinderGeometry(.5,.5,1,6));
  function bolt(g,m,x,y,z,w=5){instance(g,rivet,m,x,y,z,w,2.3,w,Math.PI/2);}
  function solid(g,m,geometry){
    const obj=new T.Mesh(own(geometry),m);obj.castShadow=obj.receiveShadow=true;g.add(obj);
  }
  // Hand-cut cheek/bulkhead outlines with narrow machined edges at each face.
  function cut(g,m,points,z,depth,bevel=1.5){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    const geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSegments:1,steps:1,
      bevelSize:bevel,bevelThickness:bevel,curveSegments:1});
    geometry.translate(0,0,z);solid(g,m,geometry);
  }
  function sill(g,m,x,y,z,w,d,h,corner){
    const a=w/2,b=d/2,c=corner;
    const pts=[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]];
    const shape=new T.Shape(pts.map(([u,v])=>new T.Vector2(u,-v)));
    const geom=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:1});
    geom.rotateX(-Math.PI/2);geom.translate(x,y,z);solid(g,m,geom);
  }
  function roller(g,m,x,y,z,r,depth){drum(g,m,x,y,z,r,depth,Math.PI/2);}
  function line(g,m,a,b,width,d=width){bar(g,m,a,b,width,d);}
  function pipe(g,m,points,r){for(let i=1;i<points.length;i++)bar(g,m,points[i-1],points[i],r,r,true);}
  function number05(g,x,y,z,h){
    const segments=[[0,1,0],[-.37,.50,1],[.37,.50,1],[0,0,0],[-.37,-.50,1],[.37,-.50,1],[0,-1,0]];
    for(const [i,lit] of [[0,[0,1,2,4,5,6]],[1,[0,1,3,5,6]]]){
      for(const j of lit){
        const [a,b,vertical]=segments[j];
        box(g,ivory,x+(i-.5)*h*.57+a*h*.45,y+b*h*.45,z,vertical?h*.08:h*.37,vertical?h*.43:h*.08,1.6);
      }
    }
  }
  const car=assembly(root,'Courier cable car',0,low);
  sill(car,iron,0,-29,0,222,148,13,21);
  sill(car,enamel,0,-17,0,247,163,10,23);
  sill(car,alloy,0,-7,0,249,164,5,22);
  sill(car,black,0,-2,0,239,154,2,18);
  for(const x of [-90,-54,-18,18,54,90]){
    box(car,iron,x,.4,0,31,.8,139);
    for(const side of [-1,1])box(car,alloy,x,.9,side*65,22,.7,2.5);
  }
  for(const side of [-1,1]){
    const xs=[[-119,-16],[-109,-37],[-70,-42],[-53,-17],[51,-17],[75,-41],[103,-37],[119,-15],[106,-6],[-105,-6]];
    cut(car,iron,xs,side===1?66:-77,10);
    for(const x of [-86,86]){
      box(car,bronze,x,-26,side*76,24,8,5);
      for(const ax of [-5,5])bolt(car,brass,x+ax,-26,side*80,3);
    }
    box(car,cyan,0,-9,side*82,108,3,2.5);
  }
  // Roof and hanging spine stop at the far side of the open passenger deck.
  // The faceted nose returns show the cabin outline without a ceiling over the rider.
  cut(car,enamel,[[-119,0],[-118,30],[-100,65],[-68,77],[66,77],[99,66],[118,32],[119,0]],64,13,2.8);
  cut(car,ivory,[[-113,21],[-97,51],[-69,64],[65,64],[96,52],[111,28],[101,21]],60,4);
  cut(car,iron,[[-107,29],[-93,46],[-66,56],[66,56],[93,47],[104,32],[94,29]],58,3);
  for(const x of [-65,-32,0,32,65])box(car,cyan,x,41,57,22,4,2);
  for(const x of [-95,95]){
    const side=Math.sign(x);
    cut(car,ivory,[[x-side*17,0],[x+side*20,0],[x+side*18,23],[x+side*7,44],[x-side*13,49]],-62,17,2);
    box(car,red,x,21,-65,24,8,4);bolt(car,brass,x,37,-65);
    line(car,alloy,[x-side*8,22,63],[x+side*13,45,45],7);
    line(car,alloy,[x+side*13,45,45],[x+side*14,37,-50],6);
  }
  box(car,iron,0,32,48,119,8,21);
  for(const x of [-40,0,40])box(car,black,x,39,49,33,8,22);
  for(const side of [-1,1]){
    // Forward-set wishbones keep the west sorting clerk's line to the car
    // open when she is standing under the upper berth at street elevation.
    const x=side>0?89:31;
    cut(car,iron,[[x-10,65],[x+10,65],[x+7,139],[x+1,151],[x-7,146]],69,12);
    line(car,ivory,[x,124,77],[side*27,196,railZ],10,12);
    line(car,bronze,[x,129,69],[side*25,199,76],4,5);
    roller(car,brass,x,126,72,9,20);
    box(car,amber,x,70,61,13,4,4);
  }
  sill(car,iron,0,142,74,193,34,6,11);
  sill(car,enamel,0,148,74,181,35,5,11);
  box(car,cyan,0,149,56,116,3.7,3);
  cut(car,alloy,[[-29,190],[29,190],[20,207],[8,214],[-11,214],[-22,207]],75,15);
  pipe(car,black,[[35,72,90],[43,132,89],[20,177,91],[9,204,88]],5);
  const swivel=assembly(car,'Suspension kingpin',0,203,railZ);
  roller(swivel,bronze,0,0,0,13,26);roller(swivel,alloy,0,0,12,8,6);
  const anchor=[-Math.sin(pitch)*wheelR,railHeight+Math.cos(pitch)*wheelR,railZ];
  line(car,iron,[0,204,railZ],anchor,12,15);
  for(const side of [-1,1]){
    line(car,alloy,[side*12,209,railZ],[side*9,267,railZ],4.5,6);
    line(car,enamel,[side*9,267,railZ],[anchor[0]+side*6,anchor[1]-15,railZ],5,6);
  }
  for(const y of [247,310,370])box(car,bronze,(y-204)/(anchor[1]-204)*anchor[0],y,railZ,21,6,20);
  const trolley=assembly(car,'Articulated grip trolley',...anchor);trolley.rotation.z=pitch;
  cut(trolley,ivory,[[-63,-10],[-59,10],[-46,17],[-24,14],[-15,7],[17,7],[28,15],[47,16],[61,7],[60,-10],[45,-13],[25,-5],[-24,-5],[-42,-13]],-14,5);
  cut(trolley,iron,[[-62,-11],[-56,13],[-36,14],[-24,6],[25,7],[40,15],[57,12],[61,-10]],10,6);
  box(trolley,bronze,0,-8,0,37,10,29);
  pipe(trolley,alloy,[[-19,13,11],[-12,25,11],[13,25,11],[20,11,11]],3.5);
  const wheels=[];
  for(const x of [-43,43]){
    const axle=assembly(trolley,'Traction wheel '+(x<0?'downhill':'uphill'),x,0,0);wheels.push(axle);
    roller(axle,black,0,0,0,wheelR,16);
    for(const s of [-1,1]){
      roller(axle,alloy,0,0,s*9,wheelR+1.25,3);
      roller(axle,iron,0,0,s*11,10,2);roller(axle,bronze,0,0,s*13,5,3);
      for(let i=0;i<4;i++){
        const a=i*TAU/4+.3;
        bolt(axle,ivory,Math.cos(a)*8,Math.sin(a)*8,s*13,3);
      }
    }
  }
  const leaves=[-1,1].map(side=>{
    const leaf=assembly(car,'West sliding gate · '+(side<0?'aft':'fore'),side*24,0,-71);
    cut(leaf,enamel,[[-23,5],[23,5],[23,37],[13,44],[-23,44]],-2,6);
    cut(leaf,iron,[[-20,16],[19,16],[19,30],[11,35],[-20,35]],-4,2,.5);
    box(leaf,cyan,0,38,-4,32,2.8,2.4);number05(leaf,0,24,-6,11);
    return leaf;
  });
  const threshold=assembly(car,'West boarding threshold',0,-5,-62);
  sill(threshold,alloy,0,-2,0,90,44,4,4);
  for(let i=-3;i<=3;i++)box(threshold,i%2?brass:iron,i*11,2,-15,9,1.8,8);
  const hook=assembly(car,'Mail delivery hook',0,0,-52);
  // A narrow fork to the side of the courier, clear above it for a letter cast.
  pipe(hook,bronze,[[-37,2,-7],[-37,60,-7],[-32,75,-7],[-26,84,-7]],5);
  line(hook,alloy,[-26,84,-7],[-8,91,0],4);
  line(hook,alloy,[-8,91,0],[-5,96,-3],3);
  box(hook,amber,-27,72,-7,7,6,7);

  const track=assembly(root,'Inclined conductor rail and return cable');
  const rail=(s,h,z)=>[s,low+rise*s+h,z];
  const end0=-145,end1=length+145;
  // Rolled cap and web share the same grade as the art and gameplay carriage.
  for(const [z,h,w,d,m] of [[railZ,railHeight-4,9,12,alloy],[railZ,railHeight-15,17,5,iron],
    [railZ,railHeight-25,5,15,enamel],[railZ+17,railHeight-17,4,4,bronze]]){
    line(track,m,rail(end0,h,z),rail(end1,h,z),w,d);
  }
  for(let i=0;i<20;i++){
    const a=end0+(end1-end0)*i/20,b=end0+(end1-end0)*(i+1)/20;
    if(i%2===0)line(track,cyan,rail(a+6,railHeight-23,railZ-7),rail(b-6,railHeight-23,railZ-7),2.9,2.9);
    const sag=t=>31*4*t*(1-t);
    line(track,black,rail(a,railHeight+36-sag(i/20),railZ+42),rail(b,railHeight+36-sag((i+1)/20),railZ+42),5,5);
  }
  const lamps=[],barriers=[];
  const signalLens=own(new T.CylinderGeometry(7,8,4,12));
  for(const [i,end,offset] of [[0,0,146],[1,length,-146]]){
    const base=low+rise*end,sideZ=146,post=at(end+offset,sideZ),foot=terrain.height(post.x,post.y)-base;
    const station=assembly(root,i?'Archive berth cantilever':'Market berth cantilever',end,base,0);
    // Each grounded foot has exactly one fixed collision footprint. The crew
    // approach beside the car and the sender/recipient spaces remain open.
    const barrier='darknet-courier-mast-'+i;
    terrain.setBarrier(barrier,{...post,rx:25,rz:29,yaw:root.rotation.y});barriers.push(barrier);
    const cap=railHeight+rise*offset+35;
    sill(station,iron,offset,foot-10,sideZ,49,56,18,7);
    sill(station,bronze,offset,foot+8,sideZ,42,49,6,6);
    cut(station,enamel,[[offset-18,foot+12],[offset+18,foot+12],[offset+12,cap-17],[offset+5,cap+5],[offset-11,cap+3]],sideZ-13,26,2);
    for(const a of [-1,1]){
      line(station,alloy,[offset+a*14,foot+27,sideZ-14],[offset+a*8,cap-29,sideZ-14],4);
      for(let n=0;n<5;n++)bolt(station,bronze,offset+a*10,foot+34+(cap-foot-68)*n/4,sideZ-15,4);
    }
    line(station,iron,[offset,cap-8,sideZ],[offset,cap-8,railZ-10],15,19);
    line(station,alloy,[offset,cap-63,sideZ],[offset,cap-10,railZ+1],9,9);
    for(const dz of [-1,1])line(station,alloy,[offset,cap-9,railZ+dz*10],[offset,cap-35,railZ+dz*10],5,6);
    box(station,iron,offset,cap+1,railZ+38,39,16,26);
    for(let j=-2;j<=2;j++)box(station,alloy,offset+j*6,cap+10,railZ+37,3,3,20);
    // Rocker clamps actually meet the loaded line; a dropper carries the return at that location.
    const t=(end+offset-end0)/(end1-end0);
    line(station,bronze,[offset,cap+6,railZ+39],[offset,railHeight+rise*offset+36-124*t*(1-t),railZ+42],4);
    for(const side of [-1,1]){
      box(station,iron,side*72,-12,-90,37,8,12);
      box(station,brass,side*72,-7,-91,31,3,4);
    }
    // A low, perforated edge and a signal board face the market approach.
    box(station,iron,offset,91,sideZ-23,45,38,13);
    cut(station,ivory,[[offset-22,110],[offset-16,117],[offset+17,117],[offset+23,110]],sideZ-32,13,1);
    number05(station,offset-5,90,sideZ-31,20);
    const m=own(new T.MeshStandardMaterial({color:0x543d34,metalness:.22,roughness:.32,emissive:0x6c3927}));
    const orb=new T.Mesh(signalLens,m);orb.name=(i?'Upper':'Lower')+' platform signal';
    orb.rotation.x=Math.PI/2;orb.position.set(offset+13,93,sideZ-32);station.add(orb);lamps.push(orb);
  }
  k.finish();root.updateMatrixWorld(true);
  const anchors=new Set([...frames,...lamps]);
  for(const g of frames){
    packArchive(T,g,new Set(),anchors,own);
    for(const obj of g.children)if(obj.isMesh&&!anchors.has(obj))obj.name=g.name+' · fittings';
  }
  let gate=0,step=0,previousLight=-1;
  function update(dt,s,green){
    const position=s?.position??0;
    car.position.set(length*position,low+(high-low)*position,0);
    for(const wheel of wheels)wheel.rotation.z=-position*Math.hypot(length,high-low)/wheelR;
    const dock=s?.at??0,canOpen=!!s&&!s.motion&&green;
    const target=canOpen?1:0;
    const speed=Math.min(1,Math.max(0,dt)*3.7);
    gate+=Math.max(-speed,Math.min(speed,target-gate));
    const stepTarget=canOpen?ease((gate-.16)/.73):0,stepSpeed=Math.min(1,Math.max(0,dt)*5.7);
    step+=Math.max(-stepSpeed,Math.min(stepSpeed,stepTarget-step));
    leaves[0].position.x=-24-46*ease(gate);leaves[1].position.x=24+46*ease(gate);
    threshold.position.z=-62-32*ease(step);
    const code=(s?.stage?1:0)+(canOpen?(dock?4:2):0);
    if(code!==previousLight){
      for(let i=0;i<2;i++){
        const active=canOpen&&i===dock,mat=lamps[i].material;
        mat.color.setHex(active?0x62fff4:0xbd7452);mat.emissive.setHex(active?0x04cde2:0xf37635);
        mat.emissiveIntensity=active?1.62:(s?.stage ? .68 : .17);
      }
      previousLight=code;
    }
  }
  update(0,null,false);
  return {root,car,update,dispose(){
    for(const id of barriers)terrain.setBarrier(id,null);
    k.dispose();root.removeFromParent();
  }};
}
