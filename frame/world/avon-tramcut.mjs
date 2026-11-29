// The ground mesh carries the rider, including both approaches to the sunken tramway.
// The exposed concrete, sleepers and rails sit on the same triangulated survey.
export function damagedTramway(T,terrain,art,atlas,spec){
  if(!terrain?.sectionAt)return;
  const D=.58,o=terrain.origin,ground=(x,y)=>terrain.baseHeight(o.x+x,o.y+y);
  const V=(x,h,z)=>new T.Vector3(x,h,z),up=V(0,1,0);
  const surface=new T.MeshStandardMaterial({map:atlas,vertexColors:true,roughness:.86,metalness:.12});
  surface.name='Avon / sunken tramway masonry and fittings';
  const colors=new Map(),cells=new Map();
  const finishes={stone:[0,384,256,128,0xa69e99],cut:[256,0,256,256,0xb4a699],
    brick:[256,0,256,256,0xb6aba3],timber:[384,384,64,128,0x806c60],
    rail:[256,256,256,128,0xafabab],iron:[256,256,256,128,0x785b4a]};
  function tri(key,style,a,b,c,away){
    if(!cells.has(key))cells.set(key,{p:[],uv:[],color:[]});
    const g=cells.get(key),n=b.clone().sub(a).cross(c.clone().sub(a));
    if(n.lengthSq()<.00001)return;
    if(n.dot(away)<0){[b,c]=[c,b];n.negate();}n.normalize();
    const [tx,ty,w,h,tint]=finishes[style];
    if(!colors.has(tint))colors.set(tint,new T.Color(tint));
    const shade=colors.get(tint),baseX=key*640;
    const flat=Math.abs(n.y)>.67,side=Math.abs(n.x)>Math.abs(n.z);
    // Each broken slab gets its own projection into the atlas without sampling an adjacent trim.
    const span=style==='brick'?690:800;
    const u0=Math.floor((side&&!flat?a.z:a.x)/span),v0=Math.floor((flat?a.z:a.y)/span);
    const clamp=t=>Math.max(0,Math.min(1,t));
    for(const p of [a,b,c]){
      g.p.push(p.x-baseX,p.y,p.z-650);
      const damp=.64+.36*clamp((p.y+200)/238);
      g.color.push(shade.r*damp,shade.g*damp,shade.b*(.10+.90*damp));
      const u=clamp((side&&!flat?p.z:p.x)/span-u0),v=clamp((flat?p.z:p.y)/span-v0);
      g.uv.push((tx+2+(w-4)*u)/512,1-(ty+h-2-(h-4)*v)/512);
    }
  }
  function solid(key,top,bottom,cap='stone',edge='cut'){
    const middle=new T.Vector3();for(const p of top.concat(bottom))middle.add(p);middle.divideScalar(top.length*2);
    const face=(m,a,b,c)=>tri(key,m,a,b,c,a.clone().add(b).add(c).multiplyScalar(1/3).sub(middle));
    for(let i=1;i<top.length-1;i++){
      face(cap,top[0],top[i],top[i+1]);face(edge,bottom[0],bottom[i+1],bottom[i]);
    }
    for(let i=0;i<top.length;i++){
      const j=(i+1)%top.length;
      face(edge,top[i],bottom[i],bottom[j]);face(edge,top[i],bottom[j],top[j]);
    }
  }
  function member(key,a,b,w,h,style){
    const axis=b.clone().sub(a).normalize(),cross=axis.clone().cross(up);
    if(cross.lengthSq()<.000001)cross.set(1,0,0);
    cross.normalize();const normal=cross.clone().cross(axis).normalize();
    const side=(scale,ends)=>ends.map(([pt,sgn])=>pt.clone().addScaledVector(cross,sgn*w/2).addScaledVector(normal,scale*h/2));
    const ends=[[a,-1],[b,-1],[b,1],[a,1]];
    solid(key,side(1,ends),side(-1,ends),style,style);
  }
  const center=(x)=>{const p=terrain.sectionAt(x);return p.north+.38*(p.south-p.north);};
  function track(x,d,lift){
    const y=center(x)+d*D;return V(x,ground(x,y)+lift,y/D);
  }
  // Track survives in three long sections. Between them broken pairs continue out of line.
  for(let x=-1612,j=0;x<1580;x+=38,j++){
    const cell=Math.floor(x/640),curled=(x>=-360&&x<80)||(x>=705&&x<830);
    if(j%13!==6){
      const skew=j%17===3?17:Math.sin(j*3.4)*3;
      member(cell,track(x-skew,-98,3),track(x+skew,98,3),14,9,'timber');
    }
    for(const side of [-1,1]){
      if(curled&&side===1&&(x>0||x< -216))continue;
      const displacement=u=>curled&&side===1?29*Math.sin((u+362)/95):0;
      const q=x=>side*69+displacement(x);
      const run=x=>curled&&side===1?16+Math.max(0,32*Math.sin((x+360)/122)):16;
      const a=track(x,q(x),run(x)),b=track(x+38,q(x+38),run(x+38));
      member(cell,a,b,4,10,'iron');
      member(cell,a.clone().addScaledVector(up,5),b.clone().addScaledVector(up,5),9,4,'rail');
      if(j%4===1)member(cell,track(x-6,q(x),9),track(x+6,q(x),9),17,4,'iron');
    }
  }
  // The retaining courses face the rails. Their finished edge ends abruptly in
  // exposed ballast, reinforcement and cantilevered pieces of the former street.
  const drains=spec.drains,slabs=[-1114,-961,-848,-744,-560,-388,-301,-155,-71,96,257,344,552,732,863,994,1087,1208];
  for(let j=0;j<slabs.length-1;j++){
    const x=slabs[j],key=Math.floor(x/640),p=terrain.sectionAt(x),end=slabs[j+1]-2-(j%3)*1.4,r=terrain.sectionAt(end);
    if(drains.some(([center])=>Math.abs((x+end)/2-center)<88))continue;
    const lift=(u,y,d)=>V(u,ground(u,y)+d,y/D);
    const backY=p.north-9,frontY=p.north+44+(j%4)*5,otherY=r.north+38+(j%3)*8;
    const h=ground(x,backY),h2=ground(end,r.north-9);
    const settle=[2,11,5,29,1,15,34][j%7];
    const corners=[lift(x,backY,1),lift(end,r.north-9,1),V(end,h2-4-settle,otherY/D),
      V(end-33,h2-(j%4)*3-settle,(otherY+7)/D),V(x+18,h-8-settle*.54,(frontY+4)/D),V(x,h-5-settle*.5,frontY/D)];
    solid(key,corners,corners.map((v,k)=>v.clone().addScaledVector(up,-(k<2?20:27+(j+k)%11))));
    const left=V(x+3,h-29-settle*.5,(frontY-5)/D),right=V(end-5,h2-29-settle,(otherY-4)/D);
    if(j%5!==1&&j%7!==2){
      const bottomA=ground(left.x,frontY+6),bottomB=ground(right.x,otherY+6);
      const f=[left,right,right.clone().add(V(0,0,-18)),left.clone().add(V(0,0,-18))];
      const lo=f.map((v,i)=>V(v.x,(i===0||i===3?bottomA:bottomB)-4,v.z));
      solid(key,f,lo,'cut','brick');
      const low=V(left.x+10,bottomA,left.z+6),hi=V(left.x+10,h-32,left.z+6);
      member(key,low,hi,16,18,'cut');
    }else{
      for(const delta of [17,47,77]){
        const start=left.clone().lerp(right,delta/103),elbow=start.clone().add(V(3,-5,28));
        member(key,start,elbow,4,4,'iron');member(key,elbow,elbow.clone().add(V(10,-15,13)),4,4,'iron');
      }
    }
  }
  for(const [index,[x,offset]] of drains.entries()){
    const key=Math.floor(x/640),p=terrain.sectionAt(x),y=p.north+offset,faceZ=y/D;
    const bed=ground(x,y)-8,spring=bed+55,outer=85,inner=62;
    // The ring is voussoired in twelve tapered blocks. Gaps between grille bars
    // expose the actual hillside and the shadowed back of the brick conduit.
    const edge=(angle,r,z)=>V(x+r*Math.cos(angle),spring+r*Math.sin(angle),z);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/12+.009,b=(i+1)*Math.PI/12-.009;
      const cross=z=>[edge(a,outer,z),edge(b,outer,z),edge(b,inner,z),edge(a,inner,z)];
      solid(key,cross(faceZ+3),cross(faceZ-26),i%3?'brick':'cut','cut');
    }
    for(const sign of [-1,1]){
      const a=V(x+sign*(inner+10),bed-4,faceZ-10);
      member(key,a,V(a.x,spring+3,a.z),24,32,'brick');
    }
    for(let k=-2;k<=2;k++){
      const dx=k*21,z=faceZ-12,foot=V(x+dx,bed+3,z);
      const crown=V(foot.x,spring+Math.sqrt(inner*inner-dx*dx),z);
      if(index===0&&k===1){member(key,foot,V(foot.x+10,spring-9,z+7),5,5,'iron');
        member(key,V(foot.x-3,spring+29,z),crown,5,5,'iron');}
      else member(key,foot,crown,5,5,'iron');
    }
    for(const h of [spring-16,spring+21])member(key,V(x-60,h,faceZ-9),V(x+60,h,faceZ-9),6,6,'iron');
  }
  for(const [cell,row] of cells){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(row.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(row.color,3));g.setAttribute('uv',new T.Float32BufferAttribute(row.uv,2));
    g.computeVertexNormals();art.mesh(g,surface,cell*640,0,650);
  }
}
