// Surveyed in horizontal world units about the casting house. Each third ordinate is
// the intact rock cap. The noses under the works are lower than their steel floors.
const banks=[
  ['Casting-house bench',[
    [-1970,-1450,130],[-1390,-1210,-72],[-1200,-865,-84],[-690,-650,-115],[-420,-300,-125],
    [190,-145,-103],[548,88,-116],[762,420,-153],[646,641,-113],[350,728,-90],[124,686,-105],
    [-54,758,-109],[-440,723,-124],[-655,554,-116],[-912,520,-117],[-1142,288,-75],
    [-1349,345,-21],[-1548,635,52],[-1980,680,126],[-2510,240,196],[-2545,-555,243]
  ]],
  ['West iron escarpment',[
    [-5300,-7800,720],[-3880,-7770,580],[-3680,-6940,418],[-4050,-6120,513],
    [-3700,-5420,430],[-3320,-5160,282],[-3580,-4700,147],[-3790,-4200,202],
    [-3280,-3840,176],[-2880,-3450,92],[-3040,-3090,150],[-2580,-2740,69],
    [-2610,-2390,72],[-2090,-1970,56],[-2130,-1540,113],[-1680,-1330,58],
    [-1750,-945,124],[-2260,-838,209],[-2530,-1080,240],[-3070,-1180,283],[-4820,-1590,635]
  ]],
  ['East gate headland',[
    [2960,-5900,280],[4100,-5910,680],[4670,-4490,723],[4420,-3300,510],
    [4260,-1880,620],[3810,-710,507],[3230,-62,333],[2680,-215,226],
    [2410,-131,184],[2130,-375,210],[1740,-344,104],[1520,-602,111],
    [1320,-624,53],[1090,-846,36],[868,-900,4],[905,-1230,29],
    [1190,-1434,67],[1330,-1792,164],[1580,-1860,242],[1420,-2290,218],
    [1670,-2620,299],[1895,-2620,357],[2000,-3020,318],[1800,-3430,237],
    [1870,-3880,306],[2260,-4000,362],[2400,-4510,305]
  ]],
  ['Ravine between the terminals',[
    [-1250,-3410,105],[-777,-3880,123],[-382,-3670,114],[-472,-3150,91],
    [-235,-2770,46],[-357,-2340,18],[-220,-2080,-7],[-285,-1770,-84],
    [-121,-1530,-135],[-211,-1260,-205],[-98,-1120,-258],[-287,-1005,-306],
    [-523,-1285,-213],[-500,-1585,-110],[-735,-1890,-24],[-687,-2370,25],[-950,-2730,64]
  ]],
  ['Sintered north wall',[
    [-6480,-15060,720],[-4690,-15330,621],[-3670,-14850,516],[-2930,-14560,427],
    [-2140,-15040,445],[-1340,-15000,405],[-870,-15430,492],[1820,-16120,510],
    [2330,-17010,794],[-6920,-16920,774]
  ]],
  ['Western arena abutments',[
    [-5990,-14640,713],[-4050,-14590,535],[-3770,-13620,379],[-4170,-12950,521],
    [-3400,-12270,328],[-3505,-11740,412],[-3060,-11540,302],[-3270,-10930,265],
    [-3660,-10650,91],[-3740,-9870,165],[-4120,-9520,270],[-3670,-9000,320],
    [-3780,-8360,285],[-3280,-7870,169],[-3510,-7540,256],[-4450,-7350,419],[-5830,-8400,659]
  ]],
  ['Eastern arena escarpment',[
    [2950,-15600,607],[4630,-15380,768],[4620,-5590,597],[2970,-5510,435],
    [2680,-5830,209],[2600,-6160,210],[2860,-6960,309],[2450,-7260,317],
    [2650,-7740,454],[2200,-8300,337],[2460,-9040,465],[1540,-9710,355],
    [1680,-10380,438],[1060,-10840,358],[1210,-11580,341],[535,-12110,327],
    [401,-12680,203],[1025,-13180,357],[780,-13630,305],[1150,-14240,447],[2130,-14570,509]
  ]]
];

// Successive bedding contacts. Thick sandstone forms ledges above softer, recessed shale.
// Offsets grow at the base where fragments accumulate in the talus fan.
const beds=[
  [0,0,0x965e4f],[.037,9,0x99604f],[.071,-12,0x805040],[.13,6,0x965846],
  [.19,38,0xab6e52],[.219,35,0x985e4d],[.265,8,0x805244],[.39,18,0x965b48],
  [.415,63,0xac7457],[.46,49,0x9c644f],[.56,34,0x815242],[.66,110,0x95604e],
  [.75,137,0x885848],[1,260,0x715045]
];

function hash(i,seed){
  let n=Math.imul(i+1,1597334677)^Math.imul(seed+1,3812015801);
  n=Math.imul(n^(n>>>16),2246822507);
  return ((n^(n>>>13))>>>0)/4294967296;
}
function noise(t,seed){
  const i=Math.floor(t),f=t-i;
  return hash(i,seed)+(hash(i+1,seed)-hash(i,seed))*f*f*(3-2*f);
}
function outlineSurvey(points,seed){
  const ring=[];
  // Positive area in XZ keeps the exterior on the right when walking the contour.
  if(points.reduce((v,[x,z],i)=>{const q=points[(i+1)%points.length];return v+x*q[1]-z*q[0];},0)<0)points=[...points].reverse();
  let length=0;
  points.forEach(([x,z,h],i)=>{
    const [bx,bz,bh]=points[(i+1)%points.length],dx=bx-x,dz=bz-z,l=Math.hypot(dx,dz);
    const count=Math.max(1,Math.round(l/(seed>80?245:161)));
    for(let j=0;j<count;j++){
      const t=j/count,s=length+l*t;
      // Jointed faces break into long spurs and narrower incised gullies.
      const cut=(noise(s/286,seed)-.5)*113+(noise(s/101,seed+4)-.5)*43;
      const stratum=noise(s/730,seed+9)-.5;
      ring.push({x:x+t*dx+cut*dz/l,z:z+t*dz-cut*dx/l,h:h+(bh-h)*t+stratum*57,
        s,tilt:stratum,split:noise(s/390,seed+6),fan:noise(s/530,seed+2)});
    }
    length+=l;
  });
  ring.forEach((p,i)=>{
    const prev=ring[(i+ring.length-1)%ring.length],next=ring[(i+1)%ring.length];
    const dx=next.x-prev.x,dz=next.z-prev.z,l=Math.hypot(dx,dz);
    p.nx=dz/l;p.nz=-dx/l;
  });
  return ring;
}

function makeBank(T,points,seed,bottom){
  const ring=outlineSurvey(points,seed),n=ring.length;
  const pos=[],uv=[],colors=[],indices=[],ink=new T.Color(),iron=new T.Color(0x955a48);
  function point(v,st,col,gain,wash=0){
    pos.push(...v);uv.push(...st);ink.setHex(col).lerp(iron,wash).multiplyScalar(gain);colors.push(ink.r,ink.g,ink.b);
  }
  const rows=beds.map(([f,step],k)=>ring.map(p=>{
    const depth=p.h-bottom+86;
    const seam=Math.sin(Math.PI*f);
    const thickness=k>0&&k<beds.length-1?Math.min(f-beds[k-1][0],beds[k+1][0]-f):0;
    const heave=seam*(p.tilt*157+(p.split-.5)*80)+(noise(p.s/379,seed+k*13)-.5)*1.45*thickness*depth;
    const spur=step*(.37+1.38*p.fan)+seam*((p.split-.5)*258+(noise(p.s/161,seed+23)-.5)*114);
    return [p.x+p.nx*spur,p.h-f*depth+heave,p.z+p.nz*spur];
  }));
  for(let b=0;b<beds.length-1;b++){
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=rows[b][i],c=rows[b][j],d=rows[b+1][j],e=rows[b+1][i];
      const from=ring[i].s/385,to=from+Math.hypot(c[0]-a[0],c[2]-a[2])/385;
      const v=pos.length/3,gain=.75+.24*ring[i].split+.11*hash(i+b*19,seed);
      // Use the same horizontal fracture coordinates on adjacent exposed beds.
      const stain=q=>.16+.72*noise(q.s/350,seed+37*b);
      point(a,[from,a[1]/410],beds[b+1][2],gain,stain(ring[i]));point(c,[to,c[1]/410],beds[b+1][2],gain,stain(ring[j]));
      point(d,[to,d[1]/410],beds[b+1][2],gain*.95,stain(ring[j]));point(e,[from,e[1]/410],beds[b+1][2],gain*.95,stain(ring[i]));
      indices.push(v,v+1,v+2,v,v+2,v+3);
    }
  }
  const cap=rows[0],start=pos.length/3;
  cap.forEach((p,i)=>point(p,[p[0]/470,p[2]/470],beds[0][2],.79+.25*ring[i].fan));
  const faces=T.ShapeUtils.triangulateShape(cap.map(p=>new T.Vector2(p[0],p[2])),[]);
  for(const [a,b,c] of faces)indices.push(start+c,start+b,start+a);
  // Fractured beds daylight as slanted, partly buried blocks. Groups sit directly on
  // the triangulated crown, including its surveyed grade at the outer canyon walls.
  function crown(x,z){
    for(const [ai,bi,ci] of faces){
      const a=cap[ai],b=cap[bi],c=cap[ci];
      const bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2],det=bx*cz-bz*cx;
      const u=((x-a[0])*cz-(z-a[2])*cx)/det,v=(bx*(z-a[2])-bz*(x-a[0]))/det;
      if(u>=0&&v>=0&&u+v<=1)return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
    }
  }
  function block(x,z,y,length,width,height,yaw,key){
    const outline=[[-.53,-.22],[-.31,-.5],[.37,-.46],[.56,-.15],[.46,.36],[-.18,.49],[-.50,.26]];
    const A=[],B=[],ca=Math.cos(yaw),sa=Math.sin(yaw);
    for(const [j,[lx,lz]] of outline.entries()){
      const w=.86+.23*hash(key+j*19,seed),dx=lx*length*w,dz=lz*width*w;
      A.push([x+dx*ca-dz*sa,y-14,z+dx*sa+dz*ca]);
      const inset=.76+.18*hash(key+j*5,seed+1);
      B.push([x+(dx*inset+length*.045)*ca-dz*inset*sa,y+height*(.64+.37*lx+.22*hash(key+j,seed+2)),z+(dx*inset+length*.045)*sa+dz*inset*ca]);
    }
    const peak=[x+ca*length*.10,y+height,z+sa*length*.10],color=hash(key,seed+3)<.37?0x824e40:0x9e6553;
    for(let i=0;i<A.length;i++){
      const j=(i+1)%A.length,k=pos.length/3;
      for(const a of [A[i],B[i],A[j],B[j],peak])point(a,[(a[0]+a[1]*.41)/312,(a[2]+a[1]*.71)/312],color,1);
      indices.push(k,k+1,k+2,k+1,k+3,k+2,k+1,k+4,k+3);
    }
  }
  const stride=seed>80?9:4;
  for(let i=1;i<n;i+=stride){
    const p=ring[i],yaw=Math.atan2(p.nx,-p.nz)+.47*(hash(i,seed)-.5);
    const inset=34+hash(i,seed+3)**1.8*370,count=2+Math.floor(hash(i,seed+13)*3);
    const spread=60+115*hash(i,seed+6);
    for(let j=0;j<count;j++){
      const a=(hash(i*19+j,seed+8)-.5)*spread*1.8,b=inset+(hash(i+j*23,seed+3)-.5)*spread*.95;
      const x=p.x-p.nx*b-p.nz*a,z=p.z-p.nz*b+p.nx*a,y=crown(x,z);
      if(y===undefined)continue;
      const key=i*31+j*517,size=(.46+hash(key,seed+2)*.76)*spread;
      block(x,z,y-8,size*(1.1+hash(key,seed+12)*.8),size*(.48+.32*hash(key,seed+11)),size*(.16+.32*hash(key,seed+9)),yaw+.31*hash(key,seed+14),key);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
  return geometry;
}

export function anarchyCanyon(T,map,terrain){
  const root=new T.Group(),url=new URL('../../assets/campaign/world/materials/cliff_side-Diffuse.webp',import.meta.url);
  root.name='Barrier Range · ironstone escarpments';
  root.position.set(terrain.origin.x,0,terrain.origin.y/.58);
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:0});
  let texture,disposed=false;
  // Use the grain of the existing cliff scan within the distinct ironstone bedding colours.
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 ironPoint;varying float crownUp;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nironPoint=position;crownUp=normal.y;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 ironPoint;varying float crownUp;')
      .replace('#include <map_fragment>',`
      #ifdef USE_MAP
        float mineral=dot(texture2D(map,vMapUv).rgb,vec3(.25,.6,.15));
        float grit=texture2D(map,vMapUv*2.9+vec2(.16,.71)).r;
        vec2 joint=mat2(.95,.31,-.31,.95)*ironPoint.xz;
        float warp=.17*sin(joint.y*.009)+.065*sin(joint.x*.025+joint.y*.027);
        float first=abs(fract(joint.x/231.+warp+mineral*.24)-.5);
        float second=abs(fract((joint.y+joint.x*.34)/278.+.14*sin(joint.x*.012)+grit*.27)-.5);
        float crack=(1.-smoothstep(.009,.033,min(first,second)))*smoothstep(.35,.78,crownUp);
        float orePatch=.50+.31*sin(joint.x*.0067+.9*sin(joint.y*.0082))+.19*sin(joint.y*.0103);
        diffuseColor.rgb*=(.31+min(1.15,mineral*3.5)+min(.36,grit*.99))*(1.-crack*(.14+.38*orePatch));
        diffuseColor.rgb*=mix(vec3(.89,.78,.75),vec3(1.09,1.02,.94),orePatch);
      #endif`);
  };
  const ready=new Promise(resolve=>{
    texture=new T.TextureLoader().load(url.href,t=>{
      if(!disposed){t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;material.map=t;material.needsUpdate=true;}
      resolve();
    },undefined,()=>resolve());
  });
  banks.forEach(([name,points],i)=>{
    const rock=new T.Mesh(makeBank(T,points,i*19+14,terrain.galleries.bottom),material);
    rock.name=name;rock.castShadow=true;rock.receiveShadow=true;root.add(rock);
  });
  return {root,ready,update(){},dispose(){
    if(disposed)return;
    disposed=true;root.children.forEach(o=>o.geometry.dispose());texture?.dispose();material.dispose();root.clear();
  }};
}
