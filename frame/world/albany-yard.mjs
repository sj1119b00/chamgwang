import {masonry} from './batched-mesh.mjs';

const DEPTH=.58,TAU=Math.PI*2;
// The same 704 × 416 orthographic projection is used for the flat-renderer sprite.
// Its bottom edge is 84 plan units south of the centre of the straight siding.
const cells={
  driver:[0,0,512,256],freight:[512,0,512,256],oak:[0,256,512,256],steel:[512,256,512,256],
  teal:[0,512,256,256],brass:[256,512,256,256],canvas:[512,512,256,256],umber:[768,512,256,256],
  reel:[0,768,256,256],waybill:[256,768,256,256],roof:[512,768,256,256],zinc:[768,768,256,256]
};
function skinUV(cell,u,v){
  const [x,y,w,h]=cells[cell];
  return [(x+3+(w-6)*u)/1024,1-(y+3+(h-6)*(1-v))/1024];
}

export function createParcelMotor(T,prop,ground,texture){
  const root=new T.Group(),parts=masonry(T,root);
  root.name='Albany harbour parcel motor No. 07';
  const z=(prop.y-84)/DEPTH,scale=prop.h/416;
  root.position.set(prop.x-400*scale,ground(prop.x,z),z-230*scale);root.scale.setScalar(scale);
  const coat=new T.MeshStandardMaterial({map:texture,color:0xffffff,roughness:.62,metalness:.19,side:T.DoubleSide});
  const iron=new T.MeshStandardMaterial({color:0x444c4e,roughness:.56,metalness:.60,side:T.DoubleSide});
  const copper=new T.MeshStandardMaterial({color:0xba9764,roughness:.48,metalness:.63,side:T.DoubleSide});
  const glass=new T.MeshStandardMaterial({color:0x99b9ba,emissive:0x4c4836,emissiveIntensity:.38,roughness:.22,metalness:.13,
    transparent:true,opacity:.43,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const bulb=new T.MeshBasicMaterial({color:0xffe2a1,side:T.DoubleSide,toneMapped:false});
  // Positive batch coordinates keep the whole motor in a single culling cell.
  const local=([x,y,z])=>[x+400,y,z+230];
  function face(points,cell,mat=coat,uv=[[0,0],[1,0],[1,1],[0,1]]){
    parts.face(mat,points.map(local),uv.map(([u,v])=>skinUV(cell,u,v)));
  }
  function rod(mat,a,b,w,d=w,sides=6){parts.bar(mat,local(a),local(b),w,d,sides);}
  function box(x,y,z,w,h,d,cell='steel',front=cell){
    const l=x-w/2,r=x+w/2,f=z+d/2,b=z-d/2,t=y+h;
    face([[l,y,f],[r,y,f],[r,t,f],[l,t,f]],front);
    face([[r,y,b],[l,y,b],[l,t,b],[r,t,b]],cell);
    face([[r,y,f],[r,y,b],[r,t,b],[r,t,f]],cell);
    face([[l,y,b],[l,y,f],[l,t,f],[l,t,b]],cell);
    face([[l,t,f],[r,t,f],[r,t,b],[l,t,b]],cell);
  }
  function disc(x,y,z,r,cell,side=1){
    const count=20,points=[],uv=[];
    for(let j=0;j<count;j++){
      const a=side*TAU*j/count,u=Math.cos(a),v=Math.sin(a);
      points.push([x+r*u,y+r*v,z]);uv.push([.5+.49*u,.5+.49*v]);
    }
    face(points,cell,coat,uv);
  }
  // Steel axles sit on the original 184-unit gauge. Outside journals and leaf packs 
  // hang below the footboards, so the load reads above the wheels from the game camera.
  box(0,63,0,593,17,205,'steel');box(0,80,0,607,11,227,'oak');
  for(const ax of [-177,178]){
    rod(iron,[ax,39,-107],[ax,39,107],19,19,10);
    for(const side of [-1,1]){
      const rail=side*92;
      rod(iron,[ax,39,rail-7],[ax,39,rail+7],68,68,16);
      rod(iron,[ax,39,rail-side*11],[ax,39,rail-side*4],75,75,18);
      disc(ax,39,rail+side*7.5,28,'steel',side);
      rod(copper,[ax,39,rail+side*8],[ax,39,rail+side*17],18,18,10);
      for(let k=0;k<3;k++){
        const w=55-8*k,rz=side*106;
        rod(iron,[ax-w,57-k*2,rz],[ax,49-k*3,rz],6,7,4);
        rod(iron,[ax,49-k*3,rz],[ax+w,57-k*2,rz],6,7,4);
      }
      box(ax,35,side*111,21,17,8,'zinc');
    }
  }
  for(const side of [-1,1]){
    box(0,57,side*103,583,15,9,'teal');
    for(const end of [-1,1]){
      const ex=end*303;
      rod(iron,[ex,69,side*76],[end*322,68,side*76],14,17);
      rod(iron,[end*323,49,side*76],[end*323,85,side*76],15,23);
    }
  }
  // Chocks clamp the depot end of the front wheel while the cable and cases are being loaded.
  for(const dx of [-1,1]){
    const ax=-177+dx*34;
    face([[ax-10,7,104],[ax+10,7,104],[ax-dx*9,25,104]],'oak');
    face([[ax+10,7,82],[ax-10,7,82],[ax-dx*9,25,82]],'oak');
    face([[ax-dx*9,25,104],[ax+dx*10,7,104],[ax+dx*10,7,82],[ax-dx*9,25,82]],'oak');
  }
  // The driving saloon has a half-open window, separate bench and controller.
  box(-158,91,0,240,85,214,'teal','driver');
  box(-158,169,0,248,8,223,'brass');
  box(-145,179,-38,65,17,54,'umber');box(-118,194,-39,10,44,56,'umber');
  box(-241,178,13,29,46,118,'teal');box(-239,224,13,37,7,119,'zinc');
  rod(copper,[-237,225,43],[-217,249,43],5);rod(iron,[-222,249,43],[-209,249,43],8);
  rod(iron,[-264,179,84],[-264,202,84],6);
  for(const dx of [-1,1])for(const side of [-1,1]){
    const x=-158+dx*117,d=side*101;
    box(x,175,d,11,93,11,'oak');box(x,175,d,11,13,12,'brass');
  }
  for(const side of [-1,1]){
    const f=side*102;
    face([[-265,181,f],[-175,181,f],[-175,258,f],[-265,258,f]],'zinc',glass);
    if(side<0)face([[-166,181,f],[-51,181,f],[-51,258,f],[-166,258,f]],'zinc',glass);
    box(-170,175,f,8,89,8,'oak');
    box(-158,257,f,235,14,11,'teal');
    box(-158,250,f,236,6,12,'brass');
    for(const x of [-259,-181]){
      rod(iron,[x,183,f+side*2],[x+6,247,f+side*2],2.5);
    }
  }
  for(const x of [-275,-41]){
    face([[x,181,-95],[x,181,95],[x,257,95],[x,257,-95]],'zinc',glass);
    box(x,175,0,9,84,7,'oak');box(x,258,0,10,11,211,'teal');
  }
  // A cambered sheet-metal canopy, folded seams and gutter rails.
  const capZ=k=>-124+248*k;
  const capY=k=>269+24*Math.sin(Math.PI*k);
  const corner=k=>17*Math.max(0,1-Math.min(k,1-k)*8);
  for(let i=0;i<8;i++){
    const a=i/8,b=(i+1)/8;
    const la=-300+corner(a),lb=-300+corner(b),ra=-21-corner(a),rb=-21-corner(b);
    face([[la,capY(a),capZ(a)],[lb,capY(b),capZ(b)],[rb,capY(b),capZ(b)],[ra,capY(a),capZ(a)]],
      'roof',coat,[[0,1-a],[0,1-b],[1,1-b],[1,1-a]]);
    for(const x of [-250,-205,-156,-107,-61])rod(iron,[x,capY(a)+1,capZ(a)],[x,capY(b)+1,capZ(b)],3.5,3,4);
    for(const [pa,pb] of [[la,lb],[ra,rb]]){
      face([[pa,264,capZ(a)],[pb,264,capZ(b)],[pb,capY(b),capZ(b)],[pa,capY(a),capZ(a)]],'teal');
      rod(copper,[pa,capY(a)+1,capZ(a)],[pb,capY(b)+1,capZ(b)],3.5,3.5,4);
    }
  }
  for(const side of [-1,1])rod(copper,[-283,267,side*124],[-38,267,side*124],5,6);
  // The collector is locked down while the motor is on its unelectrified siding.
  for(const side of [-1,1]){
    const sz=side*36-26;
    for(const x of [-259,-177]){
      box(x,288,sz,15,8,14,'brass');
      for(let i=0;i<3;i++)box(x,296+i*3,sz,12-i,2.5,13,'zinc');
    }
    rod(iron,[-259,303,sz],[-215,330,sz],7);
    rod(copper,[-215,330,sz],[-170,313,sz],4.5);
    rod(iron,[-177,303,sz],[-219,328,sz],6);
    rod(copper,[-219,328,sz],[-260,316,sz],4.5);
    rod(copper,[-215,329,sz-3],[-215,329,sz+4],11,11,10);
  }
  rod(iron,[-215,331,-80],[-215,331,30],6,11);
  box(-252,236,110,33,17,6,'brass');
  face([[-263,240,114],[-241,240,114],[-241,249,114],[-263,249,114]],'brass',bulb);
  // The caged headlamp faces along the siding; a small marker remains visible broadside.
  rod(iron,[-277,150,0],[-295,150,0],44,44,12);
  rod(copper,[-295,150,0],[-301,150,0],41,41,12);
  rod(bulb,[-301,150,0],[-303,150,0],31,31,12);
  for(const side of [-1,1]){
    rod(copper,[-282,93,side*110],[-282,223,side*110],5);
    box(-109,54,side*122,76,6,33,'oak');
    rod(iron,[-136,59,side*125],[-136,82,side*106],5);
    rod(iron,[-81,59,side*125],[-81,82,side*106],5);
  }
  // The open well carries a cable drum, bound consignments and a waxed cover.
  box(134,90,0,339,7,215,'oak');
  for(const side of [-1,1]){
    box(132,96,side*107,330,37,8,'teal');
    box(132,132,side*108,332,5,10,'brass');
    for(const x of [-26,58,231,290])box(x,95,side*111,6,43,6,'zinc');
    const panelZ=side*113;
    face([[84,100,panelZ],[201,100,panelZ],[201,129,panelZ],[84,129,panelZ]],'freight');
  }
  box(296,96,0,8,43,219,'oak');
  for(const x of [49,99])box(x,98,6,17,28,158,'oak');
  const reelX=73,reelY=161;
  rod(iron,[reelX,reelY,-54],[reelX,reelY,70],83,83,20);
  for(let j=0;j<14;j++){
    const p=-48+j*8;
    rod(j%3===0?copper:iron,[reelX,reelY,p],[reelX,reelY,p+5],91,91,20);
  }
  for(const side of [-1,1]){
    const f=side*62+7;
    rod(copper,[reelX,reelY,f-5],[reelX,reelY,f+5],123,123,20);
    disc(reelX,reelY,f+6*side,61,'reel',side);
    rod(iron,[reelX,reelY,f+7*side],[reelX,reelY,f+15*side],18,18,12);
    for(let j=0;j<4;j++){
      const a=TAU*(j+.5)/4,px=reelX+32*Math.cos(a),py=reelY+32*Math.sin(a);
      rod(iron,[px,py,f+6.2*side],[px,py,f+7.3*side],11,11,12);
    }
  }
  box(213,97,-3,120,76,136,'oak');
  for(const x of [175,247])box(x,99,-3,8,76,138,'steel');
  box(216,173,-18,91,9,108,'umber');
  const cover=[[148,167,68],[290,163,68],[282,189,43],[154,196,43],
    [162,197,-53],[279,188,-53],[285,154,-70],[152,161,-70]];
  face(cover.slice(0,4),'canvas');face([cover[3],cover[2],cover[5],cover[4]],'canvas');
  face([cover[4],cover[5],cover[6],cover[7]],'canvas');
  for(const x of [179,252]){
    rod(copper,[x,124,72],[x,191,43],3);rod(copper,[x,191,43],[x,192,-53],3);rod(copper,[x,192,-53],[x,130,-74],3);
  }
  face([[242,131,65.6],[265,133,65.6],[263,161,65.6],[241,159,65.6]],'waybill');
  // A low roof ventilator turns above its own screen. The exposed rotor is a separate draw.
  const fanX=-104,fanY=299;
  rod(iron,[fanX,289,0],[fanX,298,0],51,51,16);
  const fanGeo=new T.BufferGeometry(),verts=[];
  for(let j=0;j<4;j++){
    const a=j*TAU/4;
    for(const [angle,r,y] of [[a,3,1],[a+.62,22,0],[a+.16,23,3]]){
      verts.push(r*Math.cos(angle),y,r*Math.sin(angle));
    }
  }
  fanGeo.setAttribute('position',new T.Float32BufferAttribute(verts,3));fanGeo.computeVertexNormals();
  const fan=new T.Mesh(fanGeo,copper);
  fan.position.set(...local([fanX,fanY,0]));root.add(fan);
  for(const x of [-16,-8,0,8,16]){
    const end=Math.sqrt(23*23-x*x);
    rod(iron,[fanX+x,fanY+5,-end],[fanX+x,fanY+5,end],2,2,4);
  }
  parts.finish();
  const materials=[coat,iron,copper,glass,bulb];
  root.children.filter(o=>o.material===glass).forEach(o=>{o.castShadow=false;});
  return {root,update(t){fan.rotation.y=t*4.2;},dispose(){
    parts.dispose();fanGeo.dispose();materials.forEach(m=>m.dispose());root.clear();
  }};
}
