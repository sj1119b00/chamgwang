const elevations={b_sim:0,b_forge:1,b_map:2,b_archive:3};
const operators={b_sim:'npc_sim',b_forge:'npc_forge',b_map:'npc_map',b_archive:'npc_archive'};

// Each atlas cell is a complete measured elevation. Face coordinates follow the
// masonry around the footprint, with a single street entrance nearest its operator.
function atlasUV(cell,u,v){
  const inset=.003;
  return [((cell%2)+inset+(1-2*inset)*u)*.5,
    (1-Math.floor(cell/2)+inset+(1-2*inset)*v)*.5];
}

export function streetElevation(parts,p,spots,base,top,material){
  const cell=elevations[p.art],operator=!p.dim&&spots.find(s=>s.art===operators[p.art]);
  const faces=[];
  for(let i=0;i<base.length;i++){
    const j=(i+1)%base.length,a=base[j],b=base[i];
    if(b[0]<=a[0])continue;
    const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);
    const t=operator?Math.max(.18,Math.min(.82,(operator.x-a[0])/dx)):.5;
    const score=operator?Math.hypot(a[0]+t*dx-operator.x,(a[2]+t*dz)*.58-operator.y):-len;
    faces.push({a,b,c:top[i],d:top[j],dx,dz,len,t,score});
  }
  const height=top[0][1]-base[0][1];
  const candidates=faces.filter(f=>f.len>height*.38);
  const door=(candidates.length?candidates:faces).reduce((best,f)=>!best||f.score<best.score?f:best,null);
  for(const f of faces){
    const point=(a,b,k)=>a.map((n,i)=>n+(b[i]-n)*k);
    const lay=(lo,hi,u,v,index)=>{
      parts.face(material,[point(f.a,f.b,lo),point(f.a,f.b,hi),point(f.d,f.c,hi),point(f.d,f.c,lo)],
        [atlasUV(index,u,0),atlasUV(index,v,0),atlasUV(index,v,1),atlasUV(index,u,1)]);
    };
    if(f===door){
      const span=Math.min(1,f.len/(height*1.32));
      const start=Math.max(0,Math.min(1-span,.5-span*f.t));
      lay(0,1,start,start+span,cell);
      f.t=(.5-start)/span;
    }else if(f.len<height*.21){
      lay(0,1,.002,.054,cell);
    }else{
      // Continue the windows around corners without introducing a second door.
      const sideCell=cell===2?0:cell;
      const bays=Math.max(1,Math.round(f.len/(height*.49)));
      for(let i=0;i<bays;i++){
        const flipped=(i+(p.flip?1:0))%2;
        const lo=sideCell===3?.014:.008,hi=sideCell===3?.383:.389;
        lay(i/bays,(i+1)/bays,flipped?hi:lo,flipped?lo:hi,sideCell);
      }
    }
  }
  const x=door.a[0]+door.t*door.dx,z=door.a[2]+door.t*door.dz;
  const ux=door.dx/door.len,uz=door.dz/door.len;
  return (across,h,out)=>[x+across*ux-out*uz,h,z+across*uz+out*ux];
}
