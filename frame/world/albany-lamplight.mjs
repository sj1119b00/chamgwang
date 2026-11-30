// Only rain crossing a working lamp is bright enough to catch the station camera.
// The shafts are in world space and depth tested against the buildings and canopies.
export function rainInLamplight(T,room,ground,root){
  const streaks=[],cycles=[],halos=[],uvs=[],up=Math.sqrt(1-.58*.58);
  let state=1917;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  for(const p of room.props.filter(p=>p.light)){
    const z=(p.y-12)/.58,base=ground(p.x,z),h=p.h*.74-38;
    const glow=110;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      const a=(u*2-1)*glow,b=(v*2-1)*glow;
      halos.push(p.x+a,base+h+b*up+4,z-b*.58+7);
      uvs.push(u,v);
    }
    for(let i=0;i<19;i++){
      const a=random()*Math.PI*2,r=Math.sqrt(random())*113;
      const x=p.x+r*Math.cos(a),sz=z+r*Math.sin(a),phase=random(),rate=.92+.31*random();
      for(const tip of [0,1]){
        streaks.push(x-3*tip,base+tip*15,sz-1.1*tip);
        cycles.push(phase,rate,h,1-r/155);
      }
    }
  }
  const coronaGeo=new T.BufferGeometry();
  coronaGeo.setAttribute('position',new T.Float32BufferAttribute(halos,3));
  coronaGeo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  const coronaMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 halo;
      void main(){halo=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 halo;
      void main(){float r=length(halo);float veil=pow(max(0.,1.-r),3.6);
        gl_FragColor=vec4(1.,.64,.31,.205*veil);}`});
  const corona=new T.Mesh(coronaGeo,coronaMat);corona.name='Station lantern halation';root.add(corona);
  const rainGeo=new T.BufferGeometry();
  rainGeo.setAttribute('position',new T.Float32BufferAttribute(streaks,3));
  rainGeo.setAttribute('cycle',new T.Float32BufferAttribute(cycles,4));
  const rainMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:{value:0}},
    vertexShader:`attribute vec4 cycle;uniform float time;varying float light;
      void main(){float f=fract(cycle.x+time*cycle.y);vec3 p=position;
        p.y+=cycle.z*(1.-f);p.x+=f*47.;p.z+=f*15.;
        light=cycle.w*smoothstep(0.,.10,f)*(1.-smoothstep(.22,.99,f));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying float light;void main(){gl_FragColor=vec4(.94,.77,.54,.23*light);}`});
  const rain=new T.LineSegments(rainGeo,rainMat);rain.name='Drizzle in the lamplight';rain.frustumCulled=false;root.add(rain);
  return {update(time){rainMat.uniforms.time.value=time;},
    dispose(){coronaGeo.dispose();coronaMat.dispose();rainGeo.dispose();rainMat.dispose();}};
}
