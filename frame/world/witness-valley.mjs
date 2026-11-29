// The lower city follows a floodplain rather than an empty horizon plane.
// The channel edges are vertices in both meshes, including along chunk seams.
const D=.58,rows=144,dz=176,startZ=-19400,columns=[-14000,-8700,-6400,-4900,-3650,-2750,-2090,-1550,-1110,-751,-480,-270,-130,-48,0];
const clamp=x=>Math.max(0,Math.min(1,x));
function ease(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t);}
function river(z){return 420+1150*Math.sin(z*.00042+1.32)+476*Math.sin(z*.00089+.17);}
function breadth(z){return 236+64*Math.cos(z*.00069+.71)+31*Math.sin(z*.00113);}

export function witnessValley(T,terrain,rock){
  const root=new T.Group(),yard=terrain.galleries,waterLine=yard.bottom-76;
  root.name='River below the witness courts';root.position.set(terrain.origin.x,0,terrain.origin.y/D);root.userData.ignoreActorDepth=true;
  const wards=yard.lowerWards.map(w=>({x:w.at[0],z:w.at[1]/D,h:w.at[2],c:Math.cos(w.yaw),s:Math.sin(w.yaw)}));
  const bankMaterial=new T.MeshStandardMaterial({map:rock.map,normalMap:rock.normalMap,roughness:.96,metalness:0,vertexColors:true});
  bankMaterial.normalScale.set(.47,.47);
  // The same scan supplies the cliff grain above. Preserve its value variation,
  // and give the valley the blue limestone of the witness district.
  bankMaterial.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float stone=dot(diffuseColor.rgb,vec3(.26,.65,.09));
      diffuseColor.rgb=vec3(.053,.068,.099)+vec3(.64,.72,.86)*sqrt(max(stone,.001));`);
  };
  const time={value:0},waterMaterial=new T.MeshStandardMaterial({vertexColors:true,metalness:.36,roughness:.27});
  waterMaterial.onBeforeCompile=s=>{
    s.uniforms.valleyTime=time;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 streamPos;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nstreamPos=position.xz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 streamPos;uniform float valleyTime;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float current=sin(streamPos.y*.026+4.2*sin(streamPos.x*.009+streamPos.y*.005)-valleyTime*.80);
        float ripple=sin(streamPos.y*.073+streamPos.x*.008+2.*current-valleyTime*1.32);
        diffuseColor.rgb+=vec3(.038,.062,.071)*smoothstep(.51,.96,current*.58+ripple*.42);`);
  };
  const colors=[0x869899,0xc8b8a5,0xa6a3ac,0x777d83,0x456974,0x668d95,0x97aaa3].map(c=>new T.Color(c));
  function height(x,z){
    const beyond=Math.abs(x-river(z))-breadth(z);
    if(beyond<0)return waterLine-Math.min(88,-beyond*.49);
    const folded=Math.sin(z*.00129+1.6*Math.sin(x*.0012))+.43*Math.sin(x*.0032-z*.0021);
    let h=waterLine+ease(0,145,beyond)*55+ease(45,920,beyond)*(87+34*folded)
      +ease(380,2200,beyond)*(43+44*Math.sin(z*.0011+x*.00064));
    for(const w of wards){
      const xx=x-w.x,zz=z-w.z;
      if(Math.abs(xx)>1600||Math.abs(zz)>1600)continue;
      const u=(w.c*xx-w.s*zz)/847,v=(w.s*xx+w.c*zz)/636;
      const shoulder=1-ease(.46,1.74,Math.hypot(u,v)+.065*folded);
      h+=(Math.max(h,w.h-67+18*folded)-h)*shoulder*ease(40,250,beyond);
    }
    return h;
  }
  const offsets=columns.concat([.25,.5,.75,1],columns.slice().reverse().map(n=>2-n));
  // 0..2 is the channel itself. Negative and >2 entries are bank distances in world units.
  function east(offset,z){
    const w=breadth(z);
    return river(z)+(offset<0?-w+offset:offset>2?w+offset-2:(offset-1)*w);
  }
  function build(row0,row1,cs,wet){
    const pos=[],norm=[],uv=[],rgb=[],indices=[],n=cs.length,color=new T.Color(),normal=new T.Vector3();
    for(let j=row0;j<=row1;j++){
      const z=startZ+j*dz;
      for(let i=0;i<n;i++){
        const off=cs[i],x=east(off,z),y=wet?waterLine:height(x,z);
        pos.push(x,y,z);uv.push(x/465,z/465);
        if(wet){
          normal.set(0,1,0);
          color.copy(colors[4]).lerp(colors[5],.20+.37*(.5+.5*Math.cos(z*.00043)));
          color.lerp(colors[6],.7*ease(.70,1,Math.abs(off-1)));
        }else{
          normal.set(height(x-9,z)-height(x+9,z),18,height(x,z-9)-height(x,z+9)).normalize();
          const ledge=1-normal.y,grain=.5+.5*Math.sin(x*.005+Math.sin(z*.002)*1.4+z*.0011);
          color.copy(colors[0]).lerp(colors[1],.24+grain*.39).lerp(colors[2],clamp(ledge*2.6));
          color.lerp(colors[3],.30*(1-ease(9,77,y-waterLine)));
        }
        norm.push(normal.x,normal.y,normal.z);rgb.push(color.r,color.g,color.b);
        if(j>row0&&i){const k=(j-row0)*n+i;indices.push(k-n-1,k-1,k,k-n-1,k,k-n);}
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(indices);g.computeBoundingSphere();
    const m=new T.Mesh(g,wet?waterMaterial:bankMaterial);m.name=wet?'River reach':'Alluvial terraces';m.receiveShadow=true;root.add(m);
  }
  for(let j=0;j<rows;j+=12){
    build(j,j+12,offsets.slice(0,10),false);
    build(j,j+12,offsets.slice(9,-9),false);
    build(j,j+12,offsets.slice(-10),false);
    build(j,j+12,[0,.13,.49,1,1.55,1.87,2],true);
  }
  return {root,height,waterLine,update(t){time.value=Number.isFinite(t)?t:0;},
    dispose(){for(const m of root.children)m.geometry.dispose();root.clear();bankMaterial.dispose();waterMaterial.dispose();}};
}
