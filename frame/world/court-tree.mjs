// A single crown mesh carries branching wood, petioles and overlapping sprays of lilac leaves.
export function courtTree(T,bloom=[0x887397,0xc593c4,0xbf94cd,0xa57eb6,0xd6a7cc,0x8c839e]){
  let seed=419260;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const p=[],colors=[],c=new T.Color(),wood=[0x705b61,0x6e5e64,0x817077];
  const up=new T.Vector3(0,1,0);
  function tri(a,b,d,shade){
    c.setHex(shade);p.push(...a.toArray(),...b.toArray(),...d.toArray());
    for(let i=0;i<3;i++)colors.push(c.r,c.g,c.b);
  }
  function limb(a,b,w,t){
    const dir=b.clone().sub(a).normalize(),q=new T.Quaternion().setFromUnitVectors(up,dir);
    for(let k=0;k<6;k++){
      const rad=i=>new T.Vector3(Math.cos(i*Math.PI/3),0,Math.sin(i*Math.PI/3)).applyQuaternion(q);
      const n=rad(k),m=rad(k+1),aa=a.clone().addScaledVector(n,w),bb=a.clone().addScaledVector(m,w);
      const cc=b.clone().addScaledVector(n,t),dd=b.clone().addScaledVector(m,t);
      tri(aa,cc,bb,wood[k%3]);tri(bb,cc,dd,wood[k%3]);
    }
  }
  function spray(tip){
    for(let j=0;j<38;j++){
      const a=rand()*6.28,r=Math.sqrt(rand())*53,dx=Math.cos(a)*r,dz=Math.sin(a)*r;
      const y=tip.y+17*(1-r*r/2809)+rand()*11;
      const bud=new T.Vector3(tip.x+dx,y,tip.z+dz),u=new T.Vector3(Math.cos(a),.22+rand()*.28,Math.sin(a)),
        v=new T.Vector3(-Math.sin(a),.28,Math.cos(a)),size=8+rand()*7;
      const h=bud.clone().addScaledVector(u,size),l=bud.clone().addScaledVector(v,size*.55),r2=bud.clone().addScaledVector(v,-size*.55);
      const tail=bud.clone().addScaledVector(u,-size*.76);h.y+=size*.16;
      const shade=bloom[Math.floor(rand()*bloom.length)];
      tri(tail,h,l,shade);tri(r2,h,tail,shade);
    }
  }
  const base=new T.Vector3(),fork=new T.Vector3(7,115,-6);
  limb(base,fork,19,12);
  for(let i=0;i<9;i++){
    const a=i*2.4,aim=new T.Vector3(Math.cos(a)*(44+rand()*67),174+rand()*53,Math.sin(a)*(45+rand()*66));
    limb(fork,aim,11-i*.46,5);
    for(let j=0;j<5;j++){
      const turn=a+(j-2)*.59+.14*rand(),length=45+rand()*53;
      const b=aim.clone().add(new T.Vector3(length*Math.cos(turn),25+rand()*46,length*Math.sin(turn)));
      limb(aim,b,4.5,2.0);spray(b);
      const tip=b.clone().add(new T.Vector3(23*Math.cos(turn+.7),12+rand()*16,23*Math.sin(turn+.7)));spray(tip);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  return geo;
}
