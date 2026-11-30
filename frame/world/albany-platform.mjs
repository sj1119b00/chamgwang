// Sheet metal under a station canopy ages differently under the seams and downpipes.
// A small repeating mask supplies both finish colour and roughness for the existing batches.
export function stationMetalwork(T,materials){
  const size=128,data=new Uint8Array(size*size*4);
  let seed=3391;
  const noise=Float32Array.from({length:size*size},()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  });
  function grain(u,v,cols,rows){
    const x=u*cols,y=v*rows,ix=Math.floor(x),iy=Math.floor(y);
    const a=x-ix,b=y-iy,fx=a*a*(3-2*a),fy=b*b*(3-2*b);
    const at=(i,j)=>noise[(j%rows)*size+i%cols];
    return (1-fy)*((1-fx)*at(ix,iy)+fx*at(ix+1,iy))+fy*((1-fx)*at(ix,iy+1)+fx*at(ix+1,iy+1));
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/size,v=j/size,k=4*(j*size+i);
    data[k]=255*(grain(u,v,5,5)*.58+grain(u,v,12,12)*.27+grain(u,v,48,48)*.15);
    data[k+1]=255*(grain(u,v,30,4)*.64+grain(u,v,64,10)*.36);
    data[k+2]=noise[j*size+i]*255;data[k+3]=255;
  }
  const tex=new T.DataTexture(data,size,size,T.RGBAFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  for(const [material,oxidized] of materials){
    material.onBeforeCompile=shader=>{
      shader.uniforms.stationWeather={value:tex};
      shader.uniforms.stationOxide={value:new T.Color(oxidized)};
      shader.vertexShader=shader.vertexShader.replace('#include <common>',
        '#include <common>\nvarying vec2 stationSurface;')
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          vec3 plane=abs(normal);
          stationSurface=(plane.y>max(plane.x,plane.z)?position.xz:(plane.x>plane.z?position.zy:position.xy))/143.;`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
        '#include <common>\nvarying vec2 stationSurface;uniform sampler2D stationWeather;uniform vec3 stationOxide;')
        .replace('#include <map_fragment>',`#include <map_fragment>
          vec3 finish=texture2D(stationWeather,stationSurface).rgb;
          float stain=smoothstep(.41,.73,finish.r*.77+finish.g*.23);
          diffuseColor.rgb=mix(diffuseColor.rgb,stationOxide,.76*stain)*(.87+.22*finish.b);`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor-.13+.25*stain+.08*finish.g,.15,.95);`);
    };
    material.customProgramCacheKey=()=>'albany-station-alloy';
  }
  return tex;
}

export function roofFinishes(zinc,pane,weather){
  function surface(shader){
    shader.uniforms.roofWeather={value:weather};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 roofUV;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nroofUV=uv;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
      '#include <common>\nvarying vec2 roofUV;uniform sampler2D roofWeather;');
  }
  zinc.onBeforeCompile=s=>{
    surface(s);
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec3 film=texture2D(roofWeather,roofUV*vec2(.17,.31)).rgb;
      float oxidation=smoothstep(.32,.74,film.r*.65+film.g*.35);
      float dist=abs(fract(roofUV.x+.5)-.5);
      float seam=1.-smoothstep(0.,max(.035,fwidth(roofUV.x)),dist);
      float sheetTone=.97+.09*sin(floor(roofUV.x)*8.72);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.17,.165),oxidation*.78)*sheetTone*(1.-seam*.34);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(.38+oxidation*.38+film.b*.06,.32,.88);`);
  };
  pane.transparent=true;pane.opacity=.69;pane.depthWrite=false;pane.forceSinglePass=true;
  pane.envMapIntensity=1.6;
  pane.onBeforeCompile=s=>{
    surface(s);
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec3 grime=texture2D(roofWeather,roofUV*vec2(4.,2.)).rgb;
      float tarnish=smoothstep(.31,.69,grime.r*.62+grime.g*.38);
      float bulb=abs(abs(roofUV.x-.5)-.277);
      float underlight=exp(-bulb*bulb*110.-roofUV.y*roofUV.y*4.);
      diffuseColor.rgb*=.64+.39*grime.r;
      diffuseColor.a*=.64+.33*tarnish;`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(.20,.116,.043)*underlight*(1.-tarnish*.56);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=.19+.33*tarnish;`);
  };
}

export function platformCanopy(kit,width,tall,x,y,z){
  const {parts,bar,box,post,panel,iron,black,bronze,copper,wood,stone,opal,amber,signs,bands,timetable,central}=kit;
  const half=width*.56,depth=central?152:109,rise=central?122:64,eave=y+tall-14;
  const bays=central?7:5,span=2*half/bays;
  const roofPoint=(end,t,side)=>[end,eave+rise*Math.cos(t*Math.PI/2),z+side*depth*Math.sin(t*Math.PI/2)];

  for(const sx of [-1,1])for(const sz of [-1,1]){
    const px=x+sx*(half-33),pz=z+sz*(depth-27);
    box(stone,px,y+5,pz,43,16,41);
    post(black,px,y+16,pz,32,40);post(iron,px,y+52,pz,17,tall-62);
    post(bronze,px,y+52,pz,23,9);post(bronze,px,eave-78,pz,23,8);
    // Pairs of cast knees take the load from the eave to each column.
    for(const [dx,dz] of [[-sx*67,0],[0,-sz*52]]){
      const a=[px,eave-76,pz],b=[px+dx*.43,eave-35,pz+dz*.43],c=[px+dx,eave-12,pz+dz];
      bar(iron,a,b,9);bar(iron,b,c,9);bar(bronze,[px+dx*.39,eave-13,pz+dz*.39],b,5);
    }
  }

  // Riveted ribs carry individual panes. Copper covers the weather side of the vault,
  // with a band of honey-coloured wired glass admitting light along the ridge.
  for(const side of [-1,1]){
    for(let i=0;i<bays;i++){
      const left=x-half+i*span,right=left+span;
      for(let j=0;j<4;j++){
        const a=j/4,b=(j+1)/4;
        const sheet=j<2?opal:copper;
        parts.face(sheet,[roofPoint(left,a,side),roofPoint(right,a,side),roofPoint(right,b,side),roofPoint(left,b,side)],
          [[i/bays,a*side],[(i+1)/bays,a*side],[(i+1)/bays,b*side],[i/bays,b*side]]);
        if(i===bays-1)bar(bronze,roofPoint(right,a,side),roofPoint(right,b,side),9);
        bar(i===0?bronze:iron,roofPoint(left,a,side),roofPoint(left,b,side),i===0?9:5);
      }
    }
    bar(bronze,roofPoint(x-half,.49,side),roofPoint(x+half,.49,side),5);
    bar(iron,roofPoint(x-half,1,side),roofPoint(x+half,1,side),15);
    // A gutter with a return elbow drains onto the back corners of the platform.
    if(side<0)for(const sx of [-1,1]){
      const px=x+sx*(half-33);
      bar(copper,[px,eave-2,z-depth],[px,eave-31,z-depth+15],9);
      bar(copper,[px,eave-31,z-depth+15],[px,y+17,z-depth+15],9);
    }
  }
  bar(bronze,roofPoint(x-half-5,0,1),roofPoint(x+half+5,0,1),10);
  for(const sx of [-1,1]){
    const end=x+sx*half;
    bar(iron,[end,eave,z-depth],[end,eave,z+depth],9);
    for(const sz of [-1,0,1]){
      const top=roofPoint(end,Math.abs(sz)*.48,sz||1);
      bar(bronze,[end,eave,z],top,5);
    }
  }
  for(const pos of [-.31,.31]){
    const px=x+pos*width;
    post(black,px,eave-74,z+12,5,85);post(black,px,eave-85,z+12,38,12);
    post(amber,px,eave-106,z+12,24,22);post(bronze,px,eave-111,z+12,16,6);
  }
  // Worn seat slats, kick rail and the backed departure board sit behind the passenger's feet.
  for(const pos of [-.27,.27]){
    const px=x+pos*width;
    post(iron,px,y+15,z-34,13,49);
    bar(iron,[px,y+56,z-49],[px,y+128,z-61],8);
  }
  for(const dz of [-12,0,12])box(wood,x,y+62,z-33+dz,width*.66,8,10);
  for(const h of [93,109])box(wood,x,y+h,z-57,width*.66,10,8);
  box(black,x,y+1,z,width,13,depth*1.64);
  box(stone,x,y+9,z,width-3,8,depth*1.63);
  const signZ=z+depth+7,signW=width*.79;
  box(iron,x,eave-44,signZ-3,signW+12,41,10);
  panel(signs,x,eave-40,signZ+3,signW,32,bands[central?0:5]);
  for(const sx of [-1,1])bar(bronze,[x+sx*signW*.44,eave-6,signZ-3],[x+sx*signW*.44,eave+3,z+depth],5);
  const boardZ=z-depth+19;
  box(wood,x,y+128,boardZ-4,width*.65+12,112,10);
  panel(signs,x,y+134,boardZ+2,width*.65,99,timetable);
}
