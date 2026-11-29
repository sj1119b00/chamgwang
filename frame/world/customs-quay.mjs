import {workshop} from './workshop-kit.mjs';

// The receiving apron is laid in staggered courses. Real joints, darker cut
// faces and worn bevels catch the low port sun on both sides of the crane.
export function customsQuay(T,map,terrain){
  const h=terrain.receivingHall,k=workshop(T),{root,mat,box,bar,drum,group}=k;
  root.name='Customs quay, tally cart and western mooring';
  root.position.set(h.x,h.low,h.y/.58);
  const bronze=mat(0xae8652,.70,.49),iron=mat(0x485854,.54,.69),wood=mat(0x966a44,.08,.83);
  const blue=mat(0x417c85,.46,.58),signal=mat(0xa7e1db,.29,.39,{emissive:0x439b9e,emissiveIntensity:.41});
  const shell=mat(0xffffff,.09,.81,{vertexColors:true}),pos=[],cols=[];
  const stone=[0xbba886,0xb3a386,0xc0b396,0xa99e89,0xc9b99b,0xb1a996].map(c=>new T.Color(c));
  function tri(a,b,c,color,shade){
    for(const [e,n,y] of [a,b,c]){pos.push(e,y,-n);cols.push(color.r*shade,color.g*shade,color.b*shade);}
  }
  function flagstone(outline,top,pigment,thick){
    const cx=outline.reduce((s,p)=>s+p[0],0)/4,cn=outline.reduce((s,p)=>s+p[1],0)/4;
    const rim=outline.map(([e,n])=>[e,n,top(e,n)-2.2]);
    const face=outline.map(([e,n])=>[e+(cx-e)*.031,n+(cn-n)*.046,top(e,n)]);
    tri(face[0],face[1],face[2],pigment,1);tri(face[0],face[2],face[3],pigment,1);
    for(let i=0;i<4;i++){
      const j=(i+1)%4,a=rim[i],b=rim[j],loA=[a[0],a[1],a[2]-thick],loB=[b[0],b[1],b[2]-thick];
      tri(face[i],rim[i],rim[j],pigment,.84);tri(face[i],rim[j],face[j],pigment,.84);
      tri(a,loA,loB,pigment,.58);tri(a,loB,b,pigment,.58);
    }
  }
  const [west,east,south,north]=h.spec.apron;
  let count=0;
  for(let n=south;n<north;n+=40){
    const back=Math.min(n+40,north),offset=(((n-south)/40)%2)*42;
    for(let e=west-offset;e<east;e+=84){
      const a=Math.max(west,e)+.65,b=Math.min(e+84,east)-.65;
      if(b<=a)continue;
      flagstone([[a,n+.50],[b,n+.50],[b,back-.50],[a,back-.50]],()=>-.9,stone[(count++*17+Math.floor(n*.13)+60)%6],19);
    }
  }
  const slip=h.spec.slip,[ae,an]=slip.start,[be,bn]=slip.end;
  const length=Math.hypot(be-ae,bn-an),de=(be-ae)/length,dn=(bn-an)/length;
  const along=(s,v)=>[ae+de*s-dn*v,an+dn*s+de*v];
  const top=s=>(slip.landingHeight-h.low)*Math.max(0,(s-85)/(length-85));
  const apronExit=Math.min((south-an)/dn,(west-ae)/de);
  const Z=(s,v,y)=>{const [e,n]=along(s,v);return [e,y,-n];};
  for(let i=0;i<10;i++){
    const a=length*i/10,b=length*(i+1)/10;
    // Where both surveys overlap, pave the passage beneath the main coping.
    flagstone([along(a,-slip.half),along(b,-slip.half),along(b,slip.half),along(a,slip.half)],
      (e,n)=>top((e-ae)*de+(n-an)*dn)-2,stone[(i+1)%6],15);
  }
  for(const side of [-1,1]){
    const v=side*(slip.half-6),start=apronExit+((side>0)?62:29),end=length-65;
    for(let s=start;s<=end;s+=38){
      const p=Z(s,v,top(s)+16);box(root,iron,...p,4,38,4);
    }
    for(const y of [18,34])bar(root,bronze,Z(start,v,top(start)+y),Z(end,v,top(end)+y),4);
    for(const s of [130,205]){
      const [e,n]=along(s,side*(slip.half-14));
      box(root,iron,e,-108,-n,16,214,16);box(root,bronze,e,-41,-n,21,8,21);
    }
  }
  const geo=k.own(new T.BufferGeometry());
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  geo.computeVertexNormals();geo.computeBoundingSphere();const paving=new T.Mesh(geo,shell);
  paving.name='Limestone apron and stone-set mooring slip';paving.castShadow=paving.receiveShadow=true;root.add(paving);
  // Stations are identifiable across the water by the same blue seal painted
  // on the trolley and on the intake's approach lines.
  for(const e of [-281,-216,-151,184,236,288,340]){
    for(const sign of [-1,1])bar(root,bronze,[e,1,47+sign*10],[e+12,1,47],2.4,3.2);
  }
  for(const e of [-483,-270,376,488]){
    box(root,iron,e,-81,123,25,183,27);box(root,bronze,e,-27,125,37,9,34);
    drum(root,iron,e,7,120,10,16);drum(root,bronze,e,16,120,13,5);
  }
  // A ledger clerk and a short rail trolley share a raised loading island.
  const cart=group(root,367,3,-143),clerk=group(root,465,0,-150);
  const canvas=mat(0x855c36,.05,.86),uniform=mat(0x44525b,.07,.79),skin=mat(0x986c4e,.02,.83);
  for(const n of [129,157])box(root,iron,343,.8,-n,233,2.5,3.4);
  box(cart,wood,0,14,0,55,6,38);box(cart,blue,0,29,0,42,25,29);
  for(const e of [-17,17]){
    box(cart,bronze,e,29,0,3.4,27,31);
    for(const z of [-14,14])drum(cart,iron,e,7.5,z,7.6,4,Math.PI/2);
  }
  const form=k.own(new T.SphereGeometry(1,9,6));
  function rounded(parent,m,x,y,z,w,dy,d){k.instance(parent,form,m,x,y,z,w,dy,d);}
  for(const e of [-6,6]){bar(clerk,uniform,[e,1,0],[e*.85,26,0],7,8);rounded(clerk,iron,e,3,1,5,3.5,7);}
  rounded(clerk,canvas,0,37,0,12,15,8);rounded(clerk,skin,0,58,0,7.2,9,6.8);
  drum(clerk,uniform,0,64,0,9,3);rounded(clerk,uniform,0,65,0,7.3,4,7.1);
  bar(clerk,uniform,[-8,45,0],[-11,30,1],5.5);rounded(clerk,skin,-11,28,1,3.1,3.6,3.1);
  const arm=group(clerk,8,46,0);bar(arm,canvas,[0,0,0],[7,-7,0],6);
  bar(arm,uniform,[7,-7,0],[15,-1,0],5);rounded(arm,skin,16,0,0,3.4,3.6,3.1);
  box(arm,iron,16,8,0,2.2,22,2.2);box(arm,signal,22,16,0,14,8,2);
  k.finish();
  return {root,update(dt,time){
    const phase=(time%16)/16,cycle=.5-.5*Math.cos(phase*2*Math.PI);
    cart.position.x=244+185*cycle;arm.rotation.z=.13+.62*Math.sin(Math.PI*2*phase+.52);
  },dispose:k.dispose};
}
