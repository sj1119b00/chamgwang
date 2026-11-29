import {capillaryNormals} from './capillary-normals.mjs';

// Interpolate the bed using exactly the same triangles that ground the player's feet.
// The sluice changes the water plane continuously over this fixed bed.
function floodBed(T,terrain,spec){
  const D=.58,cell=100,[cx,cy,rx,ry]=spec.plan,o=terrain.origin;
  const left=Math.floor((cx-rx)/cell),right=Math.ceil((cx+rx)/cell);
  const top=Math.floor((cy-ry)/(cell*D)),bottom=Math.ceil((cy+ry)/(cell*D));
  const pos=[],local=[],height=[],idx=[],stride=right-left+1;
  for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
    const x=i*cell,z=j*cell;
    pos.push(x,0,z);local.push((x-cx)/rx,(z*D-cy)/ry);
    height.push(terrain.baseHeight(o.x+x,o.y+z*D));
    if(i<right&&j<bottom){
      const a=(j-top)*stride+i-left;idx.push(a,a+stride,a+1,a+1,a+stride,a+stride+1);
    }
  }
  const g=new T.BufferGeometry();g.setIndex(idx);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('poolPlan',new T.Float32BufferAttribute(local,2));
  g.setAttribute('bedHeight',new T.Float32BufferAttribute(height,1));g.computeBoundingSphere();return g;
}

export function createFloodwater(T,root,spec,contact,terrain) {
  const {high}=spec,D=.58;
  const tick={value:0},level={value:high};
  const mirror=new T.OrthographicCamera(),transform={value:new T.Matrix4()},reflection={value:null};
  const compact=typeof matchMedia!=='undefined'&&matchMedia('(pointer:coarse)').matches;
  const target=new T.WebGLRenderTarget(compact?256:480,compact?144:270,{type:T.UnsignedByteType,depthBuffer:true});
  const plane=new T.Plane(new T.Vector3(0,1,0),-high),direction=new T.Vector3(),look=new T.Vector3();
  reflection.value=target.texture;
  const ripple=capillaryNormals(T),owned=[ripple];
  const waveCount={value:0};
  const surface=new T.ShaderMaterial({uniforms:{clock:tick,mirrorMap:reflection,mirrorMatrix:transform,rippleMap:{value:ripple},waveCount,heroWaves:{value:contact.waves}},transparent:true,depthWrite:false,
    vertexShader:`uniform mat4 mirrorMatrix;attribute float bedHeight;attribute vec2 poolPlan;
      varying vec4 projection;varying vec2 p;varying vec2 plan;varying float depth;
      void main(){vec4 wp=modelMatrix*vec4(position,1.);p=wp.xz;plan=poolPlan;depth=wp.y-bedHeight;projection=mirrorMatrix*wp;gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader:`uniform float clock;uniform sampler2D mirrorMap,rippleMap;uniform int waveCount;uniform vec4 heroWaves[6];varying vec4 projection;varying vec2 p;varying vec2 plan;varying float depth;
      void main(){
        if(dot(plan,plan)>1.||depth<-.15)discard;
        vec2 swell=texture2D(rippleMap,p/440.+clock*vec2(.008,-.006)).rg-.5;
        vec2 fine=texture2D(rippleMap,mat2(.78,-.63,.63,.78)*p/195.+clock*vec2(-.011,.017)+swell*.13).gr-.5;
        vec2 slope=swell*.35+fine*.18;
        float wake=0.;
        for(int i=0;i<6;i++){
          if(i>=waveCount)break;
          vec4 pulse=heroWaves[i];float age=max(0.,clock-pulse.z);
          vec2 delta=p-pulse.xy;float dist=length(delta);
          float spread=7.+age*94.,width=5.5+2.5*age;
          float leading=(dist-spread)/width,trailing=(dist-spread+13.)/(width*.8);
          float decay=pulse.w*(1.-smoothstep(.07,1.25,age));
          float response=(exp(-leading*leading)-.56*exp(-trailing*trailing))*decay;
          slope+=delta/max(1.,dist)*response*.26;
          wake+=response;
        }
        float shallow=exp(-max(0.,depth)*.015);
        float turbid=exp(-max(0.,depth)*.005);
        vec3 bed=mix(vec3(.018,.109,.137),vec3(.119,.295,.221),shallow);
        vec2 uv=projection.xy/projection.w*.5+.5;
        vec3 scene=texture2D(mirrorMap,clamp(uv+slope*.043,.002,.998)).rgb;
        vec3 col=mix(bed,scene*vec3(.84,.98,1.03),.28+.13*(1.-turbid)+swell.y*.19);
        float glint=smoothstep(.070,.14,slope.y+.43*slope.x);
        col+=vec3(.13,.18,.17)*glint+wake*vec3(.06,.13,.13);
        col+=vec3(.12,.16,.13)*exp(-abs(depth-2.)*.26)*(.5+swell.x);
        gl_FragColor=vec4(col,mix(.90,.50,shallow));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const basin=new T.Mesh(floodBed(T,terrain,spec),surface);
  basin.name='Daintree · reflecting flood basin';
  basin.position.y=high;
  root.add(basin);owned.push(basin.geometry,surface);
  const frustum=new T.Frustum(),projection=new T.Matrix4();
  let lastReflection=-Infinity;
  function reflect(renderer,scene,camera){
    if(!basin.visible||scene.overrideMaterial||renderer.getRenderTarget()||tick.value-lastReflection<(compact?.24:.13))return;
    camera.updateMatrixWorld();basin.updateWorldMatrix(true,false);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(!frustum.intersectsObject(basin))return;
    lastReflection=tick.value;
    const clip=renderer.clippingPlanes,shadows=renderer.shadowMap.autoUpdate,dirty=renderer.shadowMap.needsUpdate;
    basin.visible=false;
    try {
      mirror.copy(camera,false);mirror.position.copy(camera.position);mirror.position.y=2*level.value-camera.position.y;
      camera.getWorldDirection(direction);direction.y*=-1;
      look.copy(mirror.position).add(direction);mirror.up.set(0,-1,0);mirror.lookAt(look);mirror.updateMatrixWorld(true);
      transform.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      plane.constant=-level.value+.3;renderer.clippingPlanes=[plane];
      renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,mirror);
    } finally{
      renderer.setRenderTarget(null);renderer.clippingPlanes=clip;
      renderer.shadowMap.autoUpdate=shadows;renderer.shadowMap.needsUpdate=dirty;
      basin.visible=true;
    }
  }
  const fallsMat=new T.ShaderMaterial({uniforms:{clock:tick},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float clock;varying vec2 p;
    void main(){float x=p.x;float y=p.y;float run=sin(x*143.+sin(x*44.)*3.+y*1.4);
      float lace=pow(.5+.5*sin(31.*y-clock*6.7+sin(x*47.)*3.+x*33.),3.);
      float w=.47+.24*run+.2*lace;float side=smoothstep(0.,.07,x)*smoothstep(0.,.10,1.-x);
      vec3 c=mix(vec3(.09,.39,.38),vec3(.80,.97,.84),w+.19*pow(y,4.));
      gl_FragColor=vec4(c,clamp((.30+.63*w)*side,0.,1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const falls=[],impacts=[];
  for(const [i,x] of [500,770,1040].entries()){
    const pos=[],uv=[],indices=[],left=x-88,width=176,crest=282+i*9;
    for(let y=0;y<=12;y++)for(let u=0;u<=16;u++){
      const h=y/12,k=u/16;
      pos.push(left+width*k+Math.sin(k*31+i)*h*4,crest*(1-h)+high*h,
        -825/D+Math.sqrt(h)*82+Math.sin(k*28+i)*h*4);
      uv.push(k,h);
      const a=y*17+u;if(y<12&&u<16)indices.push(a,a+1,a+17,a+1,a+18,a+17);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
    const mesh=new T.Mesh(geo,fallsMat);root.add(mesh);falls.push({geo,pos});owned.push(geo);
    impacts.push([x,-825/D+90]);
  }
  const splashMat=new T.ShaderMaterial({uniforms:{clock:tick,rippleMap:{value:ripple}},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 place;void main(){place=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 place;uniform float clock;uniform sampler2D rippleMap;
      void main(){vec2 v=place;float d=length(v);if(d>=1.)discard;
        vec2 n=texture2D(rippleMap,v*.37+vec2(.13,-.04)*clock).rg-.5;
        float churn=texture2D(rippleMap,v*1.7+n*.18-vec2(.027,.064)*clock).r;
        float lobe=1.-smoothstep(.07,.67,d+n.y*.40);
        float ring=pow(.5+.5*cos(d*23.-clock*3.4+n.x*3.),5.)*(1.-smoothstep(.30,.99,d));
        float veil=lobe*(.3+.66*smoothstep(.16,.70,churn))+ring*.22;
        gl_FragColor=vec4(mix(vec3(.34,.63,.58),vec3(.82,.95,.91),churn),veil);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const planeGeo=new T.PlaneGeometry(1,1),foam=new T.InstancedMesh(planeGeo,splashMat,impacts.length);
  const pose=new T.Object3D();pose.rotation.x=-Math.PI/2;
  impacts.forEach(([x,z],i)=>{pose.position.set(x,3,z);pose.scale.set(225,153,1);pose.updateMatrix();foam.setMatrixAt(i,pose.matrix);});
  foam.name='Aerated water at the three sluice outlets';foam.position.y=high;foam.userData.ignoreActorDepth=true;
  foam.computeBoundingSphere();root.add(foam);owned.push(foam,planeGeo,splashMat);
  owned.push(fallsMat);
  return {reflect,
    update(time,h){
      tick.value=time;waveCount.value=contact.count;
      const delta=h-level.value;
      basin.position.y=h;
      if(Math.abs(delta)>.35){
        level.value=h;
        for(const {geo,pos} of falls){
          const points=geo.attributes.position;
          for(let v=0;v<points.count;v++)points.setY(v,pos[v*3+1]+(h-high)*Math.floor(v/17)/12);
          points.needsUpdate=true;
        }
      }
      foam.position.y=h;
      return h;
    },
    dispose(){target.dispose();for(const a of owned)a.dispose();}
  };
}
