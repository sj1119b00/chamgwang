// A surveyed outlet supplies the lip, the receiving water and the pressure-driven throw.
// The columns follow the same free-fall curve as the ripple and acoustic sources.
export function gravityOutfall(T,parent,terrain,ripples){
  const f=terrain.floodplain,o=terrain.origin,survey=f.outfall;
  const clock={value:0},columns=10,rows=12;
  const material=new T.MeshStandardMaterial({color:0xffffff,metalness:.06,roughness:.26,
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{fallClock:clock,waterDetail:{value:ripples}});
    shader.vertexShader=shader.vertexShader.replace('#include <common>',
      '#include <common>\nattribute float pressure;varying vec3 fallCoord;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nfallCoord=vec3(uv,pressure);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
      '#include <common>\nuniform float fallClock;uniform sampler2D waterDetail;varying vec3 fallCoord;')
      .replace('#include <map_fragment>',`
        vec2 p=fallCoord.xy;
        float flow=fallCoord.z;
        float run=p.y-fallClock*(1.12+.47*flow);
        vec2 ridges=texture2D(waterDetail,vec2(p.x*.62,run*.24)).rg-.5;
        float fine=texture2D(waterDetail,vec2(p.x*1.37,run*.76)+ridges*.14).g;
        float ribPhase=p.x*mix(19.,38.,flow)+1.30*sin(p.x*9.+p.y*1.8)+ridges.x*2.;
        float ribs=mix(.35,pow(.5+.5*cos(ribPhase),2.5),1.-smoothstep(.8,2.8,fwidth(ribPhase)));
        float beads=smoothstep(.42,.73,fine+.34*ridges.x+.10*sin(10.*run+p.x*8.));
        float edge=min(p.x,1.-p.x);
        float veil=smoothstep(.013,.105,edge+(ridges.y*.15+beads*.044-.04)*(.28+.72*p.y));
        if(veil<.012)discard;
        float rope=ribs*(.71+.29*sin(12.*run-9.*p.x))+.15*beads;
        float foam=clamp(.06+.78*rope+.34*beads*p.y,0.,1.);
        diffuseColor.rgb=mix(vec3(.08,.27,.29),vec3(.90,.97,.91),foam);
        diffuseColor.a=veil*(.24+.73*foam)*(.77+.23*flow);`);
  };
  const impacts=[],meshes=[];
  for(const port of survey?.ports||[]){
    const geometry=new T.BufferGeometry(),positions=new T.Float32BufferAttribute(new Float32Array((rows+1)*(columns+1)*3),3);
    const pressures=new T.Float32BufferAttribute(new Float32Array(positions.count),1),uv=[],indices=[];
    for(let r=0;r<=rows;r++)for(let c=0;c<=columns;c++){
      uv.push(c/columns,r/rows);
      if(r<rows&&c<columns){
        const i=r*(columns+1)+c;
        indices.push(i,i+columns+1,i+1,i+1,i+columns+1,i+columns+2);
      }
    }
    positions.setUsage(T.DynamicDrawUsage);pressures.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position',positions);geometry.setAttribute('pressure',pressures);
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
    const mesh=new T.Mesh(geometry,material);mesh.name='Gravity outfall / '+port.id;
    mesh.renderOrder=1;mesh.receiveShadow=true;mesh.visible=false;parent.add(mesh);meshes.push(mesh);
    impacts.push(new T.Vector4());
  }
  let lastLevel;
  function update(time,level){
    clock.value=time;
    if(lastLevel===level)return;
    lastLevel=level;
    meshes.forEach((mesh,i)=>{
      const {mouth,landing,flow,width}=survey.sample(i,level);
      mesh.visible=flow>0&&width>0&&mouth.h>landing.h;
      const x=mouth.x-o.x,z=(mouth.y-o.y)/.58;
      const dx=landing.x-mouth.x,dz=(landing.y-mouth.y)/.58;
      const drop=mouth.h-landing.h;
      // The wet footprint scales with the open lip and the energy at the landing.
      impacts[i].set(x+dx,z+dz,Math.max(5,width*.73+Math.sqrt(Math.max(0,drop))*1.3),mesh.visible?flow:0);
      if(!mesh.visible)return;
      mesh.position.set(x,mouth.h,z);
      const [tx,tz]=survey.tangent,attr=mesh.geometry.attributes.position,head=mesh.geometry.attributes.pressure;
      for(let r=0;r<=rows;r++){
        const t=r/rows;
        for(let c=0;c<=columns;c++){
          const u=c/columns,span=(u-.5)*width*(1+.10*t*t);
          const flute=Math.sin(u*22.4+.4)*Math.min(width*.022,1.4)*(.22+.78*t);
          const spread=flute*t;
          const j=r*(columns+1)+c;
          attr.setXYZ(j,dx*t+tx*span+survey.out[0]*spread,
            -drop*t*t+flute*(1-t),dz*t+tz*span+survey.out[1]*spread);
          head.setX(j,flow);
        }
      }
      attr.needsUpdate=true;head.needsUpdate=true;
      mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();
    });
  }
  update(0,terrain.waterLevel);
  return {impacts,update,dispose(){for(const mesh of meshes){parent.remove(mesh);mesh.geometry.dispose();}material.dispose();}};
}
