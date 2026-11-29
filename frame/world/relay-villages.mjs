import {masonry} from './batched-mesh.mjs';
import {researchHalls} from './research-halls.mjs';

const D=.58,TAU=2*Math.PI;
export function relayVillage(T,map,terrain,Loader){
  const room=map.room,laboratory=room.no===6,sites=map.regional.sites;
  const root=new T.Group(),batch=masonry(T,root),resources=[],owned=x=>(resources.push(x),x);
  root.name=laboratory?'Genesis inventors’ terraces':'Southern isolation watch station';
  const mat=(c,r,m,options={})=>owned(new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,side:T.DoubleSide,...options}));
  const wall=mat(laboratory?0x8499a8:0x626868,.58,.54),iron=mat(0x39454f,.47,.72),trim=mat(0xb2bbc0,.36,.72);
  const bronze=mat(laboratory?0xc6a780:0xb28c62,.44,.66),glass=mat(0x47708b,.23,.49,{emissive:0x16334a,emissiveIntensity:.58});
  const white=mat(0xc1eafe,.29,.10,{emissive:0x82c6e6,emissiveIntensity:1.13});
  const blue=mat(laboratory?0x6fc9ff:0xd3a462,.30,.15,{emissive:laboratory?0x399eef:0xf3953c,emissiveIntensity:1.34});
  const cover=mat(0xa7dff7,.18,.14,{transparent:true,opacity:.18,depthWrite:false});
  const cyl=owned(new T.CylinderGeometry(1,1,1,24)),rim=owned(new T.TorusGeometry(1,.04,6,36)),crystal=owned(new T.OctahedronGeometry(1));
  const pt=(x,y,h=0)=>[x,terrain.height(x,y)+h,y/D],up=(p,h)=>[p[0],p[1]+h,p[2]];
  const motions=[],signals=[],objects=[],wings=[];
  function group(p){const g=new T.Group();g.position.set(...p);root.add(g);return g;}
  function part(g,geo,m,xyz,scale){
    const o=new T.Mesh(geo,m);o.position.set(...xyz);o.scale.set(...scale);o.castShadow=o.receiveShadow=m!==blue&&m!==white&&m!==cover;g.add(o);return o;
  }
  function chamber(p,r,h){
    const g=group(p);
    for(const [k,w,d,m] of [[.065,1,.13,iron],[.14,1.02,.07,trim],[.20,.86,.08,blue],[.82,.91,.07,trim],[.89,1,.09,iron],[.955,.94,.045,bronze]])
      part(g,cyl,m,[0,h*k,0],[r*w,d*h,r*w]);
    part(g,cyl,cover,[0,.51*h,0],[r*.79,h*.62,r*.79]);
    const holder=new T.Group();g.add(holder);
    if(laboratory){
      for(let side=0;side<2;side++){
        const path=Array.from({length:33},(_,i)=>{const a=side*Math.PI+i*TAU/23;
          return new T.Vector3(r*Math.cos(a)*.36,h*(.25+i*.016),r*Math.sin(a)*.36);});
        holder.add(new T.Mesh(owned(new T.TubeGeometry(new T.CatmullRomCurve3(path),32,Math.max(2,r*.038),5,false)),side?white:blue));
      }
    }else{
      const lens=part(holder,rim,bronze,[0,h*.50,0],[r*.61,r*.61,r*.61]);lens.rotation.y=.45;
      part(holder,crystal,blue,[0,h*.50,0],[r*.22,h*.2,r*.22]);
    }
    motions.push(t=>holder.rotation.y=t*(laboratory?.28:.16));
  }
  for(const prop of room.props){
    const digit=Number((prop.img||'').match(/_(\d+)\./)?.[1]??0);
    const name=prop.art==='b_sim'?'chamber':prop.art?'laboratory':map.regional.design.buildingTypes[digit];
    const r=prop.base||prop.h*.21,y=prop.y-r*.34,p=pt(prop.x,y);
    if(name==='chamber')chamber(p,r*.74,prop.h*.72);
    else if(name==='laboratory')wings.push([prop.x-terrain.origin.x,y-terrain.origin.y,r*1.11,r*.84,prop.h*.62,laboratory?2:1]);
    else objects.push({name,p,r,h:prop.h});
  }
  researchHalls(T,terrain,{wings},batch,{iron,trim,bronze,white,blue,wall,glass});
  for(const [a,b] of [['A','B'],['B','D']]){
    const p=sites[a],q=sites[b],count=Math.ceil(Math.hypot(q.x-p.x,(q.y-p.y)/D)/120);
    const xy=t=>[p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t];
    for(let i=0;i<count;i++){
      const u=xy(i/count),v=xy((i+1)/count);
      for(const n of [-8,8])batch.bar(n<0?bronze:iron,pt(u[0]+n,u[1],3),pt(v[0]+n,v[1],3),5,6);
    }
  }
  for(const key of ['A','B','D']){
    const c=sites[key],g=group(pt(c.x,c.y));
    part(g,cyl,iron,[0,6,0],[67,12,67]);part(g,cyl,trim,[0,16,0],[58,14,58]);
    const halo=part(g,rim,blue,[0,30,0],[42,42,42]);halo.rotation.x=Math.PI/2;
    const bulb=part(g,crystal,glass,[0,54,0],[15,26,15]);signals.push({id:key,bulb});
  }
  const warp=room.spots.find(s=>s.id==='portal_town');
  if(warp){
    const g=group(pt(warp.x,warp.y));
    part(g,cyl,trim,[0,9,0],[111,16,111]);
    const loop=part(g,rim,blue,[0,102,0],[90,90,90]);motions.push(t=>loop.rotation.y=.7*Math.sin(t*.30));
  }
  for(const d of [...room.roads,room.returnGate].filter(Boolean)){
    const [dx,dz]=d.dir||[1,0];
    for(const k of [-1,1]){
      const p=pt(d.x-dz*k*148,d.y+dx*k*148*D);
      batch.bar(wall,p,up(p,94),25,25,8);batch.bar(white,up(p,94),up(p,135),15,16,6);
      batch.bar(trim,up(p,136),up(p,145),21,21,6);
    }
  }
  batch.finish();
  let model,disposed=false;
  const url=new URL('../../assets/campaign/world/control/induction-hall.glb',import.meta.url).href;
  const ready=new Loader().loadAsync(url).then(gltf=>{
    model=gltf.scene;if(disposed){release();return;}
    for(const {name,p,r,h} of objects){
      const copy=model.getObjectByName(name).clone(),size=new T.Box3().setFromObject(copy).getSize(new T.Vector3());
      const k=Math.min(r*2.15/Math.max(size.x,size.z),h*.87/size.y);
      copy.position.set(...p);copy.scale.setScalar(k);copy.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});root.add(copy);
    }
    map.environmentArtReady=true;
  });
  function release(){
    if(!model)return;
    const geometries=new Set(),mats=new Set(),textures=new Set();
    model.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)mats.add(o.material);});
    for(const m of mats)for(const t of Object.values(m))if(t?.isTexture)textures.add(t);
    for(const t of textures){t.dispose();t.image?.close?.();}for(const a of [...mats,...geometries])a.dispose();model=null;
  }
  return {root,ready,update(dt,t){
    for(const animate of motions)animate(t);
    const done=PF.save.data.story.localWork?.[room.no]||[];
    for(const s of signals){s.bulb.material=done.includes(s.id)?white:glass;s.bulb.rotation.y=.32*t;}
  },dispose(){disposed=true;map.environmentArtReady=false;release();batch.dispose();resources.forEach(a=>a.dispose());root.clear();}};
}
