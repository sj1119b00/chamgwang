// Municipal kerbstones, inset storm grates and remnants of the two original
// pedestrian crossings. Every vertex follows the surveyed streets out of O.
export function civicStreetEdges(T,map,terrain){
  const D=.58,o=terrain.origin,positions=[],colors=[],indices=[],c=new T.Color();
  const root=new T.Group();root.name='Avon / evacuation square street edges';
  let frame;
  function surfaceVertex(x,z,lift,tint){
    positions.push(x,terrain.height(o.x+x,o.y+z*D)+lift,z);
    c.setHex(tint);colors.push(c.r,c.g,c.b);
    return positions.length/3-1;
  }
  function vertex(s,q,lift,tint){
    return surfaceVertex(frame.ux*s-frame.uz*q,frame.uz*s+frame.ux*q,lift,tint);
  }
  function ribbon(start,end,inner,outer,a,b,tint){
    const i=vertex(start,inner,a,tint),j=vertex(end,inner,a,tint);
    const k=vertex(end,outer,b,tint),l=vertex(start,outer,b,tint);
    indices.push(i,l,j,j,l,k);
  }
  function grate(s,q){
    ribbon(s,s+80,q-10,q+10,1.9,1.9,0x343438);
    for(let a=0;a<79;a+=9)ribbon(s+a,s+a+3.5,q-9,q+9,2.5,2.5,0x706b62);
    ribbon(s,s+80,q-10,q-8,2.6,2.6,0x948d7e);
    ribbon(s,s+80,q+8,q+10,2.6,2.6,0x948d7e);
  }
  const approaches=map.roads.filter(([ax,ay])=>ax===o.x&&ay===o.y).slice(0,2);
  // The original tram plaza has a segmented stone margin. Flush breaks give
  // access from both streets, the wheel and the old station forecourt.
  const mouths=approaches.map(([ax,ay,bx,by])=>Math.atan2((by-ay)/D,bx-ax));
  mouths.push(.56,Math.PI);
  const circular=(a,r,h,col)=>surfaceVertex(-40+Math.cos(a)*r/.84,44+Math.sin(a)*r,h,col);
  const pieces=55,step=Math.PI*2/pieces;
  for(let i=0;i<pieces;i++){
    const a=i*step,b=(i+1)*step,mid=(a+b)*.5;
    if(mouths.some(t=>Math.abs(Math.atan2(Math.sin(mid-t),Math.cos(mid-t)))<.26)||i===12)continue;
    const tone=[0x8c8884,0xa0998a,0x827a75][i%3],rise=i%9===2?2.4:4.3;
    const j=circular(a+.004,307,rise,tone),k=circular(b-.004,307,rise,tone);
    const l=circular(b-.004,322,rise-.9,tone),m=circular(a+.004,322,rise-.9,tone);
    indices.push(j,k,l,j,l,m);
  }
  for(const [sideIndex,[ax,ay,bx,by,width]] of approaches.entries()){
    const x=bx-ax,z=(by-ay)/D,len=Math.hypot(x,z);
    frame={ux:x/len,uz:z/len};
    const crossing=sideIndex?785:910,verge=width*.44;
    for(const side of [-1,1]){
      const q=side*verge;
      for(let i=0,s=458;s<Math.min(len-520,1730);i++,s+=68){
        if(Math.abs(s+32-crossing)<65||i%13===8&&side<0)continue;
        const l=s+1,r=s+65,inner=q-9,outer=q+9;
        const broken=i%7===3,top=broken?3.4:6.2;
        const grey=[0x847f78,0x969088,0xa39d91,0x8d8a83][(i+sideIndex)%4];
        ribbon(l,r,inner-2,inner+2,.9,top,0x716e6b);
        ribbon(l,r,inner+2,outer-2,top,top,grey);
        ribbon(l,r,outer-2,outer+2,top,.9,0x77746f);
      }
      for(const s of [crossing-170,crossing+183,1450])grate(s,q-side*23);
    }
    // The old crossing breaks up where wheel paths wore through its thermoplastic.
    const stripes=Math.floor((width*.8)/42);
    for(let i=0;i<stripes;i++){
      const q=(i-(stripes-1)*.5)*42;
      const l=crossing-40+(i*7%12),r=crossing+36-(i*9%14);
      const tone=[0xa29d8b,0xc2b99e,0x948f83][(i+sideIndex)%3];
      if(i%4===1){ribbon(l,l+20,q-12,q+12,1.5,1.5,tone);ribbon(l+31,r,q-11,q+12,1.5,1.5,tone);}
      else ribbon(l,r,q-12,q+12,1.5,1.5,tone);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.9,metalness:.06});
  const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;root.add(mesh);
  return {root,dispose(){g.dispose();mat.dispose();root.clear();}};
}
