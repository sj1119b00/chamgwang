const D=.58;

// Distance along the channel and signed distance from its centre, in physical world units.
// Compute this on the mesh once so waves turn with the river without a per-pixel spline search.
function streamCoordinates(channel,o){
  let distance=0;
  const reaches=channel.slice(1).map((point,i)=>{
    const a=channel[i],dx=point.x-a.x,dz=(point.y-a.y)/D,length=Math.hypot(dx,dz);
    const reach={x:a.x-o.x,z:(a.y-o.y)/D,ux:dx/length,uz:dz/length,length,start:distance};
    distance+=length;return reach;
  });
  return (x,z)=>{
    let best=Infinity,along=0,across=0,reach=reaches[0];
    for(const r of reaches){
      const dx=x-r.x,dz=z-r.z,station=Math.min(r.length,Math.max(0,dx*r.ux+dz*r.uz));
      const error=(dx-r.ux*station)**2+(dz-r.uz*station)**2;
      if(error>=best)continue;
      best=error;reach=r;along=r.start+station;across=dz*r.ux-dx*r.uz;
    }
    return [along,across,reach.ux,reach.uz];
  };
}

// Fixed low water below the sediment weir, independent of the upper reservoir.
export function backwater(T,parent,terrain,tex,impacts){
  const {origin:o,floodplain:f}=terrain,cell=100,h=f.waterHeight;
  const xs=f.channel.map(p=>p.x-o.x),zs=f.channel.map(p=>(p.y-o.y)/D),r=Math.max(...f.channel.map(p=>p.width))*1.25;
  const fromX=Math.floor((Math.min(...xs)-r)/cell),toX=Math.ceil((Math.max(...xs)+r)/cell);
  const fromZ=Math.floor((Math.min(...zs)-r)/cell),toZ=Math.ceil((Math.max(...zs)+r)/cell);
  const positions=[],depths=[],flowUV=[],survey=streamCoordinates(f.channel,o);
  function point(i,j){
    const x=i*cell,z=j*cell;return {x,z,d:h-terrain.baseHeight(o.x+x,o.y+z*D),edge:f.profile(o.x+x,o.y+z*D)};
  }
  function triangle(corners){
    if(corners.every(c=>c.edge>1.21))return;
    const loop=[];
    for(let i=0;i<3;i++){
      const a=corners[i],b=corners[(i+1)%3];
      if(a.d>=0)loop.push(a);
      if((a.d>=0)!==(b.d>=0)){
        const t=a.d/(a.d-b.d);loop.push({x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z),d:0});
      }
    }
    for(let i=2;i<loop.length;i++)for(const c of [loop[0],loop[i-1],loop[i]]){
      positions.push(c.x,h,c.z);depths.push(c.d);flowUV.push(...survey(c.x,c.z));
    }
  }
  for(let j=fromZ;j<toZ;j++)for(let i=fromX;i<toX;i++){
    const a=point(i,j),b=point(i+1,j),c=point(i,j+1),d=point(i+1,j+1);
    triangle([a,c,b]);triangle([b,c,d]);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('streamCoord',new T.Float32BufferAttribute(flowUV,4));
  geo.setAttribute('column',new T.Float32BufferAttribute(depths,1));geo.computeVertexNormals();geo.computeBoundingSphere();
  const clock={value:0},travel={value:0},discharge={value:0};
  const outlets=[impacts[0]||new T.Vector4(0,0,1,0),impacts[1]||new T.Vector4(0,0,1,0)];
  const stump=f.nodes.stump,stumpST=survey(stump.x-o.x,(stump.y-o.y)/D);
  const pulse={value:new T.Vector4(0,0,-10,0)};
  const mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.28,metalness:.08,transparent:true,depthWrite:false});
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{rippleMap:{value:tex},flowClock:clock,flowTravel:travel,discharge,
      stumpST:{value:new T.Vector2(stumpST[0],stumpST[1])},rootPulse:pulse,outletImpacts:{value:outlets}});
    const varying='varying float riverDepth; varying vec2 bedXZ; varying vec4 riverST;';
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+varying+' attribute float column; attribute vec4 streamCoord;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nriverDepth=column;bedXZ=position.xz;riverST=streamCoord;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+varying+
      ' uniform sampler2D rippleMap; uniform float flowClock,flowTravel,discharge; uniform vec2 stumpST; uniform vec4 rootPulse,outletImpacts[2];')
      .replace('#include <map_fragment>',`
        vec2 travelUV=vec2(riverST.x-flowTravel,riverST.y);
        vec2 swell=texture2D(rippleMap,travelUV*vec2(.0017,.0036)).rg-.5;
        vec2 fine=texture2D(rippleMap,bedXZ*.0055+swell*.13+vec2(.002,-.012)*flowClock).gr-.5;
        vec2 axis=normalize(riverST.zw),across=vec2(-axis.y,axis.x);
        vec2 slope=(axis*swell.x+across*swell.y)*.50+fine*.22;
        float depth=max(0.,riverDepth);
        float transmission=exp(-depth*.0105);
        // The real submerged banks and boulders show through on the gravel shelf.
        vec3 water=mix(vec3(.010,.063,.088),vec3(.095,.235,.148),transmission);
        vec2 lee=riverST.xy-stumpST;
        float behind=smoothstep(-8.,52.,lee.x)*(1.-smoothstep(110.,405.,lee.x));
        float crest=abs(abs(lee.y)-(53.+.19*max(0.,lee.x)+swell.x*21.));
        float split=behind*(1.-smoothstep(2.,19.,crest));
        float lace=smoothstep(-.12,.29,swell.y+fine.x*.55);
        float wake=split*(.32+.68*lace)*(.40+.60*discharge);
        float age=flowClock-rootPulse.z;
        vec2 radial=bedXZ-rootPulse.xy;
        float front=(length(radial)-(25.+age*93.))/8.;
        float ring=exp(-front*front)*rootPulse.w*(1.-smoothstep(.50,1.65,age));
        float aeration=0.;
        for(int i=0;i<2;i++){
          vec4 outlet=outletImpacts[i];
          vec2 dist=bedXZ-outlet.xy;
          if(outlet.w<=0.||dot(dist,dist)>outlet.z*outlet.z*4.)continue;
          vec2 local=vec2(dot(dist,axis),dot(dist,across))/outlet.z;
          float radius=length(vec2((local.x-.23)*.85,local.y*1.20));
          float churn=1.-smoothstep(.08,.83,radius+.18*swell.y);
          float front=fract(radius*2.-flowClock*1.55+.16*swell.x);
          float crests=(1.-smoothstep(.06,.30,abs(front-.5)))*(1.-smoothstep(.35,1.36,radius));
          aeration+=outlet.w*(churn*(.54+.46*lace)+crests*.31);
          slope+=dist/max(1.,length(dist))*crests*outlet.w*.16;
        }
        float glint=smoothstep(.11,.26,slope.x-.55*slope.y);
        water+=vec3(.058,.091,.082)*glint+vec3(.16,.24,.20)*wake+vec3(.065,.13,.12)*ring;
        float shallow=(1.-smoothstep(4.,27.,depth))*smoothstep(0.,3.,depth);
        water+=vec3(.07,.10,.066)*shallow*lace;
        water=mix(water,vec3(.56,.75,.65),clamp(aeration,0.,.93));
        slope+=.15*ring*radial/max(1.,length(radial));
        diffuseColor.rgb=water;
        diffuseColor.a=clamp(.95-.65*transmission+.14*wake+.11*shallow*lace+.46*aeration,.22,.97);`)
      .replace('#include <normal_fragment_maps>','normal=normalize(mat3(viewMatrix)*vec3(slope.x,1.,slope.y));');
  };
  const river=new T.Mesh(geo,mat);river.name='Lower river at the surveyed waterline';river.receiveShadow=true;parent.add(river);
  // The lowest flute hangs 55.5 units below the walking surface. A loaded span
  // displaces water where that flute reaches it, well away from the dry abutment.
  const contact=f.roots.map(root=>{
    let station=.5,error=Infinity;
    for(let i=5;i<=15;i++){
      const t=i/20,p=root.sample(t),gap=Math.abs(p.h-55.5-h);
      if(gap<error&&terrain.baseHeight(p.x,p.y)<h){error=gap;station=t;}
    }
    return {station,loaded:false};
  });
  return {update(t){
    const dt=Math.max(0,t-clock.value);clock.value=t;
    discharge.value=f.growth[1];travel.value+=dt*(14+36*discharge.value);
    for(let i=0;i<contact.length;i++){
      const c=contact[i];
      if(f.load[i]<.12)c.loaded=false;
      if(c.loaded||f.load[i]<.38||f.growth[i]<c.station)continue;
      const p=f.roots[i].sample(c.station);
      if(p.h-55.5<=h){pulse.value.set(p.x-o.x,(p.y-o.y)/D,t,1);c.loaded=true;}
    }
  },dispose(){mat.dispose();geo.dispose();}};
}
