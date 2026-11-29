// One linear, mipmapped lookup for the cut flagstone, ashlar, slate and gilding.
// UVs and finish IDs are baked into the four existing culling batches at mount.
const asset=new URL('../../assets/campaign/world/elite/witness-masonry.webp',import.meta.url);

export function witnessMasonry(T){
  const fallback=new T.DataTexture(new Uint8Array([211,128,128,36]),1,1);
  fallback.needsUpdate=true;
  const sampler={value:fallback};
  let loaded=null,closed=false,ready=Promise.resolve();
  if(typeof document!=='undefined'&&document.createElementNS){
    ready=new Promise((resolve,reject)=>{
      loaded=new T.TextureLoader().load(asset.href,texture=>{
        if(!closed)sampler.value=texture;
        resolve();
      },undefined,()=>closed?resolve():reject(new Error('Chapel finish texture failed: '+asset.href)));
      loaded.name='Chapel · flagstone, ashlar, slate and gilding';
      loaded.colorSpace=T.NoColorSpace;
      loaded.anisotropy=2;
    });
  }
  function apply(mesh,part){
    const geometry=mesh.geometry;
    const {position,normal,archiveFinish}=geometry.attributes;
    const stream=new Int16Array(position.count*4);
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      const nx=Math.abs(normal.getX(i)),ny=normal.getY(i),nz=Math.abs(normal.getZ(i));
      const metal=archiveFinish.getX(i);
      const flag=part==='paving'&&ny>.85;
      const slate=part==='chapel'&&y>=268||part==='tower'&&y>=515;
      let family=0;
      if(archiveFinish.getZ(i)>.5)family=flag?1:2;
      else if(metal>.58)family=4;
      else if(slate&&metal>=.19&&metal<=.37)family=3;
      let u=x,v=y;
      if(Math.abs(ny)>.72){u=x;v=z;}
      else if(nx>nz)u=z;
      // The inclined blue slate runs downhill, independent of roof azimuth.
      if(family===3&&ny>.48){u=z;v=x;}
      const scaleU=family===1?316:family===2?259:family===3?203:125;
      const scaleV=family===1?268:family===2?218:family===3?161:111;
      // Recesses at the back of the loggia stay cool. A bright cornice or an
      // exposed roof should not inherit the shadow at the feet of the piers.
      let exposure=1;
      if(part==='chapel'&&y<300){
        const depth=Math.max(0,Math.min(1,(270-z)/164));
        exposure=1-depth*.22-.13*Math.max(0,1-Math.abs(y-17)/43);
      }else if(part==='foundations')exposure=.84+.16*Math.max(0,Math.min(1,(y+205)/425));
      const j=i*4;
      stream[j]=Math.round(u*1024/scaleU);stream[j+1]=Math.round(v*1024/scaleV);
      stream[j+2]=family;stream[j+3]=Math.round(255*exposure);
    }
    geometry.setAttribute('chapelSurface',new T.Int16BufferAttribute(stream,4));
    const m=mesh.material;
    m.customProgramCacheKey=()=>'elite-cloister-cut-stone-1';
    m.onBeforeCompile=s=>{
      s.uniforms.chapelSheet=sampler;
      s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
        attribute vec4 chapelSurface;
        attribute vec3 archiveFinish,archiveGlow;
        varying vec4 chapelFinish;varying vec3 chapelUV,chapelGlow;`)
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          chapelFinish=vec4(archiveFinish,chapelSurface.z);chapelGlow=archiveGlow;
          chapelUV=vec3(chapelSurface.xy/1024.0,chapelSurface.w/255.0);`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
        uniform sampler2D chapelSheet;
        varying vec4 chapelFinish;varying vec3 chapelUV,chapelGlow;`)
        .replace('#include <color_fragment>',`#include <color_fragment>
          float kind=chapelFinish.w;
          vec4 grain=vec4(.83,.5,.5,.14);
          vec2 uv=chapelUV.xy;
          vec2 gx=dFdx(uv),gy=dFdy(uv);
          if(kind>.5){
            vec2 tile=vec2(mod(kind-1.,2.),floor((kind-1.)*.5));
            vec2 at=tile*.5+(vec2(8.)+fract(uv)*240.)/512.;
            grain=textureGrad(chapelSheet,at,gx*(240./512.),gy*(240./512.));
            float patina=clamp((grain.a-.14)/.84,0.,1.);
            // Violet mineral bands in the stone; its polished face catches
            // the shared environment probe between weathered seams.
            if(kind<2.5){
              vec3 cool=mix(vec3(.91,.87,.94),vec3(.46,.34,.59),patina);
              diffuseColor.rgb*=cool*(.095+1.08*grain.r*grain.r);
            }else if(kind<3.5){
              diffuseColor.rgb*=mix(vec3(.44,.65,.93),vec3(.84,.78,1.03),patina)*(.21+grain.r);
            }else{
              diffuseColor.rgb*=mix(vec3(1.14,.91,.64),vec3(.46,.57,.49),patina)*(.27+.86*grain.r);
            }
            diffuseColor.rgb*=chapelUV.z;
          }`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          float surfaceRough=chapelFinish.y;
          if(kind>.5){
            float weather=clamp((grain.a-.14)/.84,0.,1.);
            if(kind<1.5)surfaceRough=.34+.29*(1.-grain.r)+.13*weather;
            else if(kind<2.5)surfaceRough=.58+.29*(1.-grain.r)+.05*weather;
            else if(kind<3.5)surfaceRough=.40+.29*weather;
            else surfaceRough=.27+.39*weather;
          }
          roughnessFactor*=surfaceRough;`)
        .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
          metalnessFactor*=chapelFinish.x;`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          if(kind>.5){
            vec3 dp0=dFdx(-vViewPosition),dp1=dFdy(-vViewPosition);
            vec3 across=cross(dp1,normal),along=cross(normal,dp0);
            vec3 tanU=across*gx.x+along*gy.x,tanV=across*gx.y+along*gy.y;
            float weight=inversesqrt(max(max(dot(tanU,tanU),dot(tanV,tanV)),1.e-10));
            vec2 bump=(grain.gb*2.-1.)*(kind<2.5?.69:.87);
            normal=normalize(normal+weight*(bump.x*tanU+bump.y*tanV));
          }`)
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=chapelGlow;');
    };
  }
  return {apply,ready,sampler,dispose(){closed=true;loaded?.dispose();fallback.dispose();}};
}
