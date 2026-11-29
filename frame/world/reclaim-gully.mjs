import {masonry} from './batched-mesh.mjs';
import {livingSpan} from './reclaim-root-span.mjs';
import {backwater} from './reclaim-backwater.mjs';
import {riverstones} from './reclaim-riverstones.mjs';
import {capillaryNormals} from './capillary-normals.mjs';
import {gravityOutfall} from './gravity-outfall.mjs';
import {culvertStrainer} from './reclaim-strainer.mjs';

const D=.58,TAU=Math.PI*2;

export function floodplainWorks(T,parent,map,terrain,P,rootMeshes,Loader){
  const f=terrain.floodplain,o=terrain.origin,root=new T.Group();root.name='Lower floodplain and field herbarium';parent.add(root);
  const kit=masonry(T,root),{face,bar}=kit,owned=[];
  const local=p=>[p.x-o.x,p.h,(p.y-o.y)/D];
  const ripples=capillaryNormals(T);
  const outfall=gravityOutfall(T,root,terrain,ripples);
  const strainer=culvertStrainer(T,root,kit,terrain,P);
  const wet=backwater(T,root,terrain,ripples,outfall.impacts);
  const rock=riverstones(T,root,terrain,Loader,P.wet);
  const roots=f.roots.map(r=>livingSpan(T,root,r,o,P.vine,rootMeshes));
  function path(run,t,w,dy){
    const p=run.sample(t);return [p.x-o.x-p.uz*w,p.h+dy,(p.y-o.y)/D+p.ux*w];
  }
  // Each stone has its own coping and broken heel. Nothing spans the channel until the roots grow.
  for(const run of f.shore){
    const stations=new Set([0,1,...run.stops.filter(t=>t>0&&t<1)]);
    const n=Math.ceil(run.length/67);
    for(let i=1;i<n;i++)stations.add(i/n);
    const cuts=[...stations].sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i];if((b-a)*run.length<1)continue;
      for(let j=0;j<3;j++){
        const l=-run.half+j*run.half*2/3,r=l+run.half*2/3,mat=(i*7+j*3)%9<2?P.sandstone:P.stone;
        const L=l+1,R=r-1,lo=a+.002*(b-a),hi=b-.002*(b-a);
        face(mat,[path(run,lo,L,1.6),path(run,lo,R,1.6),path(run,hi,R,1.6),path(run,hi,L,1.6)]);
        face(P.wet,[path(run,lo,L,-12),path(run,lo,R,-12),path(run,lo,R,1.6),path(run,lo,L,1.6)]);
      }
      for(const side of [-1,1]){
        const w=side*(run.half-3);
        bar(P.wet,path(run,a,w,-16),path(run,b,w,-16),13,30);
        if(i%4===1&&run.length>180){
          const x=path(run,a,w,0),foot=terrain.baseHeight(o.x+x[0],o.y+x[2]*D);
          if(x[1]-foot>40)bar(P.wet,[x[0],foot-14,x[2]],x,25,28);
        }
      }
    }
  }
  function landing(p){
    const [x,h,z]=local(p),edges=16;
    for(let i=0;i<edges;i++){
      const point=(j,elev,shrink=1)=>[x+p.rx*shrink*Math.cos(j*TAU/edges),h+elev,z+p.rz*shrink*Math.sin(j*TAU/edges)];
      face(i%4===1?P.sandstone:P.stone,[[x,h+1.5,z],point(i+1,1.5),point(i,1.5)]);
      face(P.wet,[point(i,0),point(i+1,0),point(i+1,-21,.96),point(i,-21,.96)]);
    }
  }
  for(const p of f.pads)if(p.id!=='stump')landing(p);
  // The old tree survived around a gravel island. Its flanges continue below water to solid ground.
  const [sx,sh,sz]=local(f.nodes.stump),floor=terrain.baseHeight(f.nodes.stump.x,f.nodes.stump.y);
  const stemPos=[],stemUV=[],idx=[],rings=8,sides=48;
  for(let i=0;i<=rings;i++)for(let j=0;j<=sides;j++){
    const t=i/rings,a=j/sides*TAU,flute=Math.pow(.5+.5*Math.cos(a*7+t*.84),4);
    const radius=(54+Math.pow(1-t,2)*53+(15+35*(1-t))*flute)*(1+.035*Math.sin(3*a));
    const top=sh+1.2+(i===rings?2.2*Math.sin(5*a):0);
    stemPos.push(sx+Math.cos(a)*radius,floor-15+(top-floor+15)*t,sz+Math.sin(a)*radius*.96);
    stemUV.push(j/sides*2.4,t*1.6);
    if(i<rings&&j<sides){const k=i*(sides+1)+j;idx.push(k,k+sides+1,k+1,k+1,k+sides+1,k+sides+2);}
  }
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(stemPos,3));geom.setAttribute('uv',new T.Float32BufferAttribute(stemUV,2));geom.setIndex(idx);geom.computeVertexNormals();
  const stump=new T.Mesh(geom,P.vine);stump.name='Flooded buttress stump';stump.castShadow=stump.receiveShadow=true;root.add(stump);rootMeshes.push(stump);owned.push(geom);
  landing(f.pads.find(p=>p.id==='stump'));
  const vx=sx-16,vz=sz-84,vane=new T.Group();vane.name='Flood vane';vane.position.set(vx,sh+51,vz);root.add(vane);
  const gaugeMark=new T.MeshStandardMaterial({color:0x71b399,metalness:.39,roughness:.35,emissive:0x46b69b,emissiveIntensity:.64});
  owned.push(gaugeMark);
  const dialPoint=(theta,r)=>[vx-Math.sin(theta)*r,sh+51+Math.cos(theta)*r,vz-5];
  for(let i=0;i<19;i++){
    const a=-.79+i*.086,b=a+.08,target=a>=.41;
    bar(target?gaugeMark:P.bronze,dialPoint(a,42),dialPoint(b,42),target?5:3);
    if(i%3===0)bar(target?gaugeMark:P.sandstone,dialPoint(a,34),dialPoint(a,42),2.5);
  }
  const rocker=masonry(T,vane);
  for(const sign of [-1,1]){
    bar(P.iron,[vx+sign*15,sh-21,sz-52],[vx+sign*15,sh,vz],7,9);
    bar(P.bronze,[vx+sign*15,sh,vz],[vx+sign*15,sh+52,vz],6,6,8);
    rocker.bar(P.bronze,[0,0,0],[0,sign*28,0],4,4,6);
    const fin=[[0,sign*11,-2],[-10,sign*22,-1],[0,sign*38,0],[10,sign*22,-1]];
    rocker.face(sign>0?P.lamp:P.sandstone,fin);rocker.face(sign>0?P.lamp:P.sandstone,fin.slice().reverse());
  }
  rocker.finish();
  const [cx,ch,cz]=local(f.nodes.collar),px=cx-46,pz=cz-56;
  for(let i=0;i<10;i++){
    const a=i*TAU/10,b=a+TAU/10;
    const at=(v,r,h)=>[px+Math.cos(v)*r,ch+h,pz+Math.sin(v)*r*.70];
    face(P.bronze,[at(a,13,19),at(b,13,19),at(b,23,42),at(a,23,42)]);
    face(P.wet,[at(a,23,42),at(b,23,42),at(b,15,31),at(a,15,31)]);
    bar(P.iron,at(a,15,5),at(a,18,39),4);
  }
  const [hx,hh,hz]=local(f.nodes.herbarium);
  // Only the north half of the herbarium survived. Roof ribs spring from the rear wall,
  // leaving the public landing and the east approach open.
  for(let i=0;i<4;i++){
    const x=hx-76+i*51;
    bar(P.wet,[x,hh-20,hz-110],[x,hh+36+(i%2)*19,hz-110],42,22);
    for(let j=0;j<4;j++){
      const t0=j/4,t1=(j+1)/4;
      const point=t=>[x,hh+52+84*Math.sin(t*1.42),hz-124+71*(1-Math.cos(t*1.42))];
      bar(P.bronze,point(t0),point(t1),5,7,6);
    }
    bar(P.iron,[x-7,hh+15,hz-115],[x+2,hh+105,hz-100],4);
  }
  for(const side of [-1,1])bar(P.iron,[hx+side*76,hh,hz-77],[hx+side*76,hh+130,hz-65],7,8,6);
  bar(P.bronze,[hx-84,hh+135,hz-62],[hx+84,hh+135,hz-62],7);
  for(const z of [-82,-121])bar(P.bronze,[hx-82,hh+92,hz+z],[hx+82,hh+92,hz+z],4);
  for(let j=0;j<3;j++){
    const z=hz-76+j*10;
    face(P.iron,[[hx-35,hh+34,z+5],[hx+35,hh+34,z+5],[hx+35,hh+36,z-3],[hx-35,hh+36,z-3]]);
    bar(P.bronze,[hx-35,hh+38,z-3],[hx+35,hh+38,z-3],2.8);
  }
  for(const sign of [-1,1])bar(P.iron,[hx+sign*29,hh,hz-64],[hx+sign*29,hh+34,hz-64],5);
  const flower=new T.Group();flower.position.set(hx,hh+35,hz-66);root.add(flower);
  const plant=masonry(T,flower);
  for(let i=0;i<13;i++){
    const a=i*2.39996,r=9+(i%3)*6,h=16+i%5*6,x=Math.cos(a)*r,z=Math.sin(a)*r;
    plant.bar(P.vine,[x*.12,0,z*.12],[x,h*.8,z],2.5,2.5,6);
    const leaf=i>8?P.red:P.moss;
    plant.face(leaf,[[x*.58,h*.44,z*.58],[x*.72-Math.sin(a)*4,h*.89,z*.72+Math.cos(a)*4],[x*1.52,h,z*1.52]]);
    plant.face(leaf,[[x*.58,h*.44,z*.58],[x*1.52,h,z*1.52],[x*.72+Math.sin(a)*4,h*.79,z*.72-Math.cos(a)*4]]);
  }
  plant.finish();kit.finish();
  // Spores collect under the pollinating root and rise off the player's actual crossing.
  const count=28,grainGeo=new T.BufferGeometry(),grainPos=new T.Float32BufferAttribute(new Float32Array(count*3),3);
  grainPos.setUsage(T.DynamicDrawUsage);grainGeo.setAttribute('position',grainPos);
  const dust=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{fade:{value:0},pointSize:{value:2}},
    vertexShader:`uniform float pointSize;void main(){gl_PointSize=pointSize;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float fade;void main(){float k=length(gl_PointCoord-.5)*2.;if(k>1.)discard;
      gl_FragColor=vec4(mix(vec3(.71,.59,.13),vec3(1.,.93,.63),1.-k),(1.-k*k)*fade);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const seeds=new T.Points(grainGeo,dust);seeds.name='River fig pollen';seeds.userData.ignoreActorDepth=true;
  seeds.frustumCulled=false;seeds.visible=false;root.add(seeds);owned.push(grainGeo,dust);
  let prior=null,pollenTime=-Infinity,bloom=0,lastTime=null,emitter=null;
  return {ready:rock.ready,impacts:outfall.impacts,update(t,pixels){
    const s=globalThis.PF?.floodplain?.forMap(map);outfall.update(t,terrain.waterLevel);strainer?.update(terrain.waterLevel);wet.update(t);rock.update(pixels);
    roots.forEach((r,i)=>r.update(f.growth[i],f.load[i]));
    vane.rotation.z=(s?.vane??0)*.77;
    if(s&&prior==null){prior=s.pollen;bloom=s.stage>=3?1:0;}
    if(s?.pollen&&!prior){
      emitter=f.roots[1].sample(.73);pollenTime=t;
    }
    if(s)prior=s.pollen;
    const age=t-pollenTime;seeds.visible=age>=0&&age<2.5;
    if(seeds.visible){
      const [x,y,z]=local(emitter),spread=1-Math.exp(-age*1.8);
      for(let i=0;i<count;i++){
        const a=i*2.39996,r=(12+(i*17)%59)*spread;
        grainPos.setXYZ(i,x+Math.cos(a+age*.34)*r+age*13,y+9+age*(16+i%9*3)+Math.sin(a+age)*4,z+Math.sin(a)*r);
      }
      grainPos.needsUpdate=true;dust.uniforms.fade.value=.83*Math.min(1,age*5)*Math.min(1,(2.5-age)*1.8);
      dust.uniforms.pointSize.value=Math.min(5,Math.max(1.8,(pixels||.3)*10));
    }
    const dt=lastTime==null?0:Math.max(0,Math.min(.2,t-lastTime));lastTime=t;
    if(s?.stage>=3)bloom=Math.min(1,bloom+dt*.65);
    flower.scale.setScalar(.22+.78*bloom*bloom*(3-2*bloom));
  },dispose(){for(const r of roots)r.dispose();for(const g of owned)g.dispose();kit.dispose();plant.dispose();rocker.dispose();wet.dispose();outfall.dispose();strainer?.dispose();ripples.dispose();rock.dispose();}};
}
