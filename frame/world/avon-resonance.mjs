// A west-side pavement fault. Coordinates within the mesh use the bell as XZ origin.
const DEPTH=.58;
const TAU=2*Math.PI;

export function createAvonResonance(T,map,terrain){
  const root=new T.Group(),bell=map.nodes?.[0],survey=map.regional?.design?.resonance;
  root.name='Avon · western bell memory fault';
  if(!bell||!survey)return {root,update(){},dispose(){root.clear();}};
  const o=terrain.origin;
  root.position.set(bell.x-o.x,0,(bell.y-o.y)/DEPTH);
  const ground=(x,z)=>terrain.height(bell.x+x,bell.y+z*DEPTH);
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const floor=(x,z,dy=0)=>v(x,ground(x,z)+dy,z);
  const spine=survey.spine,firstDistance=Math.hypot(...spine[0]);
  function branchDistance(x,z){
    let walked=firstDistance,nearest=Infinity,distance=firstDistance;
    for(let i=1;i<spine.length;i++){
      const [ax,az]=spine[i-1],[bx,bz]=spine[i],dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
      const fraction=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(len*len)));
      const gap=Math.hypot(x-ax-fraction*dx,z-az-fraction*dz);
      if(gap<nearest){nearest=gap;distance=walked+fraction*len+gap;}
      walked+=len;
    }
    return distance;
  }
  const rock={positions:[],colors:[]},mineral={positions:[],colors:[]},cores={positions:[],signal:[]};
  const colorCache=new Map();
  function face(batch,a,b,c,tint,gain=1){
    batch.positions.push(...a.toArray(),...b.toArray(),...c.toArray());
    if(!colorCache.has(tint))colorCache.set(tint,new T.Color(tint));
    const col=colorCache.get(tint);
    for(let i=0;i<3;i++)batch.colors.push(col.r*gain,col.g*gain,col.b*gain);
  }
  function quad(batch,a,b,c,d,tint,gain=1){
    face(batch,a,b,c,tint,gain);face(batch,a,c,d,tint,gain);
  }
  // Numbered wave coordinates are travelled lengths in world units. They run
  // continuously from the bell out onto the mineral faces, including along forks.
  function lightTriangle(a,b,c,da,db,dc,weight){
    cores.positions.push(...a.toArray(),...b.toArray(),...c.toArray());
    cores.signal.push(da,weight,db,weight,dc,weight);
  }
  function lightRibbon(a,b,c,d,da,db,weight){
    lightTriangle(a,b,c,da,db,db,weight);lightTriangle(a,c,d,da,db,da,weight);
  }
  function rings(batch,rims,palette){
    const count=rims[0].length;
    for(let k=1;k<rims.length;k++)for(let i=0;i<count;i++){
      const j=(i+1)%count;
      quad(batch,rims[k-1][i],rims[k][i],rims[k][j],rims[k-1][j],palette(k,i));
    }
  }
  const pavement=[0x3c3b4a,0x44404b,0x50414b,0x57434a,0x444653];
  const contour=[[-1,-.25],[-.72,-.84],[.34,-.96],[.94,-.42],[.83,.56],[.26,.94],[-.57,.78]];
  function faultPlate(x,z,rx,rz,turn,rise,pitch,index){
    const cs=Math.cos(turn),sn=Math.sin(turn),g=ground(x,z);
    function rim(k,h){
      return contour.map(([u,w])=>{
        const px=x+k*(u*rx*cs-w*rz*sn),pz=z+k*(u*rx*sn+w*rz*cs);
        return v(px,h===null?ground(px,pz)-6:g+h+u*pitch+w*3,pz);
      });
    }
    const stack=[rim(.90,null),rim(1,rise-10),rim(.97,rise-6),rim(.91,rise)];
    rings(rock,stack,k=>[0,0x282431,0x795058,0x50454d][k]);
    const top=stack[3],middle=v(x,g+rise+1,z);
    for(let i=0;i<top.length;i++)face(rock,middle,top[(i+1)%top.length],top[i],pavement[(index+i)%5]);
    // Worn paving aggregate concentrated at the torn rims.
    const a=top[index%7],b=top[(index+1)%7],c=a.clone().lerp(middle,.035);
    face(rock,a.clone().lerp(b,.11).add(v(0,.6,0)),c.clone().add(v(0,.6,0)),a.clone().lerp(b,.62).add(v(0,.6,0)),0x90818a);
  }
  const plates=[
    [-493,231,97,59,.06,22,9],[-530,272,60,43,-.32,39,-16],[-442,196,65,36,-.58,28,-10],
    [-403,245,39,31,.37,11,6],[-532,185,52,32,.20,19,11],[-452,293,50,26,-.15,18,-8],
    [-651,339,53,39,.10,15,6],[-671,352,34,27,.31,23,-8],[-630,316,30,22,-.39,12,5]
  ];
  plates.forEach(([x,z,rx,rz,turn,rise,pitch],i)=>faultPlate(x,z,rx,rz,turn,rise,pitch,i));

  const facets=[0x512b3f,0x91394e,0x613044,0x342f42,0x502c44,0x8b3e54];
  const tips=[0xad4e61,0x663347,0x594056,0xba6170,0x602b44,0x843446];
  function blade(x,z,r,w,h,leanX,leanZ,spin,seed){
    const base=ground(x,z),offset=branchDistance(x,z),ring=[];
    for(let i=0;i<6;i++){
      const a=TAU*i/6,ca=Math.cos(a),sa=Math.sin(a),wear=1+.10*Math.sin(i*16.4+seed);
      ring.push([(r*ca*Math.cos(spin)-w*sa*Math.sin(spin))*wear,
        (r*ca*Math.sin(spin)+w*sa*Math.cos(spin))*wear]);
    }
    const make=(k,f,tilt)=>ring.map(([dx,dz],i)=>v(x+leanX*f+dx*k,base+h*f+tilt*Math.sin(i*1.2+seed),z+leanZ*f+dz*k));
    const stack=[make(.72,-.045,2),make(1,.16,h*.018),make(.80,.62,h*.07),make(.49,.82,h*.042)];
    rings(mineral,stack,(k,i)=>k===1?facets[(i+3+seed)%6]:facets[(i+seed)%6]);
    const tip=v(x+leanX*1.22+r*.18,base+h,z+leanZ*1.22-w*.12);
    for(let i=0;i<6;i++)face(mineral,stack[3][i],tip,stack[3][(i+1)%6],tips[(i+seed)%6]);
    // Inclusions are a carved longitudinal seam on two outward-facing facets.
    for(const i of [1,4]){
      const j=(i+1)%6,mix=[.48,.58,.31,.46],line=[],left=[],right=[];
      for(let k=0;k<4;k++){
        const a=stack[k][i],b=stack[k][j],normal=b.clone().sub(a).cross(v(0,-1,0)).normalize().multiplyScalar(.58);
        const center=a.clone().lerp(b,mix[k]).add(normal);line.push(center);
        const half=b.clone().sub(a).normalize().multiplyScalar((k===2?.105:.060)*r);
        left.push(center.clone().sub(half));right.push(center.clone().add(half));
      }
      for(let k=0;k<3;k++){
        lightRibbon(left[k],left[k+1],right[k+1],right[k],offset+line[k].y-base,offset+line[k+1].y-base,.7+.3*(i===1));
      }
      lightTriangle(left[3],tip,right[3],offset+h*.82,offset+h,offset+h*.82,.65);
    }
  }
  // An inclined cleaver through the upturned road, flanked by its broken splinters.
  const blades=[
    [-492,235,43,28,274,-52,13,.28,1],[-505,257,31,19,186,-81,42,-.6,2],
    [-471,222,33,18,175,45,-49,.17,3],[-446,250,29,16,130,59,32,-.7,1],
    [-529,207,26,16,107,-49,-29,.34,4],[-529,263,18,11,136,-51,23,-.22,3],
    [-419,210,15,11,75,25,-22,.76,5],[-403,238,12,8,57,17,11,.18,2],
    [-650,335,25,18,149,-33,22,-.3,1],[-669,350,18,12,92,-24,16,.76,5],
    [-628,335,15,10,74,18,-21,-.7,2],[-651,362,10,7,48,3,17,.10,4]
  ];
  blades.forEach(args=>blade(...args));

  // Ruptured municipal conduits: continuous sag, crimped sleeves, copper escaping
  // from the sheared ends. All their feet remain on the two solid landforms.
  function cable(coords,r,tint){
    const path=coords.map(([x,z,h])=>floor(x,z,h)),rims=path.map((p,i)=>{
      const dir=path[Math.min(path.length-1,i+1)].clone().sub(path[Math.max(0,i-1)]).normalize();
      const side=dir.clone().cross(v(0,1,0)).normalize(),up=side.clone().cross(dir);
      return Array.from({length:7},(_,j)=>p.clone().addScaledVector(side,r*Math.cos(TAU*j/7)).addScaledVector(up,r*Math.sin(TAU*j/7)));
    });
    rings(rock,rims,()=>tint);
  }
  const sleeve=0x73665e;
  cable([[-568,270,12],[-553,274,40],[-542,278,62],[-516,287,68],[-505,293,50],[-499,294,35]],5.9,0x464752);
  cable([[-508,291,56],[-505,293,50]],7.4,sleeve);
  for(const [d,a] of [[-2,-6],[1,4],[3,9]])cable([[-499+d,294,36],[-497+d,296,28],[-489+d,297+a,24]],1.4,0xac714c);
  cable([[-439,190,14],[-433,178,27],[-412,175,35],[-396,182,20],[-391,188,8]],4.3,0x626578);

  function fissure(points,width,weight){
    // Intermediate samples preserve the terrain tessellation through the depression.
    let travel=branchDistance(...points[0]);
    for(let i=1;i<points.length;i++){
      const [ax,az]=points[i-1],[bx,bz]=points[i],dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz),steps=Math.ceil(length/15);
      const nx=-dz/length,nz=dx/length;
      for(let k=0;k<steps;k++){
        const t=k/steps,q=(k+1)/steps;
        const at=(s,side,lift)=>floor(ax+s*dx+side*nx,az+s*dz+side*nz,lift);
        const outer=width*1.4;
        quad(rock,at(t,-outer,2.6),at(t,outer,2.6),at(q,outer,2.6),at(q,-outer,2.6),0x342834);
        lightRibbon(at(t,-width*.40,3.1),at(q,-width*.40,3.1),at(q,width*.40,3.1),at(t,width*.40,3.1),travel+t*length,travel+q*length,weight);
      }
      travel+=length;
    }
  }
  fissure(spine,6.8,1);
  fissure([[-233,87],[-234,125],[-270,151],[-264,179],[-291,199]],3.0,.53);
  fissure([[-377,151],[-397,127],[-430,112],[-435,88]],3.4,.65);
  fissure([[-567,282],[-572,319],[-596,345],[-589,369]],3.0,.60);
  fissure([[-631,323],[-659,301],[-688,299],[-705,276]],3.2,.66);

  const sceneMeshes=[];
  function add(name,batch,material,lit){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(batch.positions,3));
    if(lit){
      geo.setAttribute('color',new T.Float32BufferAttribute(batch.colors,3));geo.computeVertexNormals();
    }else geo.setAttribute('signal',new T.Float32BufferAttribute(batch.signal,2));
    geo.computeBoundingBox();geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.castShadow=lit;mesh.receiveShadow=lit;root.add(mesh);sceneMeshes.push(mesh);
  }
  add('Interlocked pavement strata and severed conduits',rock,new T.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:.12}),true);
  add('Cleaved garnet splinters',mineral,new T.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.38}),true);
  const fronts=new T.Vector3(-2000,-2000,-2000);
  const uniforms={clock:{value:0},fronts:{value:fronts},heat:{value:bell.done?.035:1}};
  const light=new T.ShaderMaterial({uniforms,side:T.DoubleSide,depthWrite:false,toneMapped:false,
    vertexShader:`attribute vec2 signal;varying vec2 sig;void main(){sig=signal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float clock,heat;uniform vec3 fronts;varying vec2 sig;
    void main(){
      float ember=.65+.35*sin(sig.x*.049+clock*2.)*sin(sig.x*.013-clock*.6);
      vec3 gap=abs(vec3(sig.x)-fronts);
      float resonant=1.-smoothstep(8.,102.,min(gap.x,min(gap.y,gap.z)));
      vec3 c=vec3(.27,.011,.044)*heat+vec3(.14,.014,.004)*ember*(.17+.55*heat);
      c+=vec3(1.,.31,.14)*resonant;
      gl_FragColor=vec4(c*sig.y,1.);
      #include <colorspace_fragment>
    }`});
  add('Bell-linked inclusions and ground fissures',cores,light,false);
  const ages=[3,3,3];
  let next=0,completionSlot=-1,lastEmission=-9,lastHit=bell.e?.hitT,completed=!!bell.done,settled=completed?9:0,clock=0;
  function update(dt){
    const step=Math.max(0,Math.min(.15,dt)),hit=bell.e?.hitT,nowDone=!!bell.done;
    clock+=step;
    for(let i=0;i<ages.length;i++)ages[i]+=step;
    const struck=!completed&&Number.isFinite(hit)&&hit!==lastHit;
    if((struck&&clock-lastEmission>=.48)||(!completed&&nowDone)){
      if(nowDone)completionSlot=next;
      ages[next]=0;next=(next+1)%ages.length;lastEmission=clock;
    }
    if(completionSlot>=0&&map.resonancePulse)ages[completionSlot]=map.resonancePulse.distance/survey.speed;
    if(nowDone)settled+=step;
    completed=nowDone;lastHit=hit;
    uniforms.clock.value=clock;
    for(let i=0;i<ages.length;i++)fronts.setComponent(i,ages[i]<1.7?ages[i]*survey.speed:-2000);
    uniforms.heat.value=completed?.035+.965*Math.exp(-settled*1.3):1;
  }
  function dispose(){for(const m of sceneMeshes){m.geometry.dispose();m.material.dispose();}root.clear();}
  return {root,update,dispose};
}
