import {gorgeMist} from './gorge-mist.mjs';

// Volumetric-looking banks are layered through the gorge so moving across a bridge reveals parallax.
export function gorgeAir(T,map,terrain){
  const root=new T.Group(),royal=map.regional.design.galleries.style==='royal',n=96,bytes=new Uint8Array(n*n*4);
  root.name=royal?'Mists below the arcades':'Canyon furnace vapour';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=(x+.5)/n*2-1,v=(y+.5)/n*2-1,i=(y*n+x)*4;
    const f=.70+.14*Math.sin(u*9+2*Math.sin(v*6))+.10*Math.cos(v*17+Math.cos(u*6)*3)+.06*Math.sin(u*24-v*14);
    const d=(u*u+v*v)*2.5;
    bytes[i]=bytes[i+1]=bytes[i+2]=255;bytes[i+3]=Math.round(255*f*Math.max(0,Math.exp(-d*2.5)-.025));
  }
  const t=new T.DataTexture(bytes,n,n);t.needsUpdate=true;t.minFilter=t.magFilter=T.LinearFilter;
  const mist=gorgeMist(T,terrain.galleries.decks,t,royal);root.add(mist.mesh);
  const materials=[];
  const vents=[];
  for(const h of PF.environmentHazards.forMap(map)){
    if(h.spec.effect!=='vent')continue;
    const z=h.y/.58,y=terrain.height(h.x,h.y),mat=new T.SpriteMaterial({map:t,blending:T.AdditiveBlending,
      color:0xffa648,transparent:true,depthWrite:false,opacity:.78});
    materials.push(mat);
    const group=new T.Group();group.position.set(h.x,y+8,z);root.add(group);
    for(let k=0;k<11;k++)group.add(new T.Sprite(mat));
    vents.push({group,h,mat});
  }
  return {root,update(dt,age){
    mist.update(age);
    for(const {group,h,mat} of vents){
      group.visible=h.phase!=='idle';if(!group.visible)continue;
      mat.color.setHex(h.phase==='warning'?0xf29949:0xffdc89);
      const size=h.phase==='release'?1:.24;
      group.children.forEach((m,i)=>{
        const a=i*2.40,phase=(age*1.82+i*.097)%1;
        m.position.set(Math.cos(a)*49*phase,phase*362*size,Math.sin(a)*49*phase);
        const s=(1-phase*.76)*136*size;m.scale.set(s*1.1,s*1.5,1);
      });
    }
  },dispose(){mist.dispose();materials.forEach(m=>m.dispose());t.dispose();root.clear();}};
}
