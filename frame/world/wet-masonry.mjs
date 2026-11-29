const url=key=>new URL('../../assets/campaign/world/materials/mossy_stone_wall-'+key+'.webp',import.meta.url).href;

// Project the scanned masonry at a consistent physical size on both walls and coping.
export function weatheredStone(T,materials){
  const maps=[],loader=new T.TextureLoader();let disposed=false;
  for(const m of materials)m.onBeforeCompile=s=>{
    if(!m.map||!m.normalMap||!m.roughnessMap)return;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wetPosition;')
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec4 masonry=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          masonry=instanceMatrix*masonry;
        #endif
        wetPosition=(modelMatrix*masonry).xyz;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wetPosition;')
      .replace('#include <map_fragment>',`
        vec3 wn=normalize(cross(dFdx(wetPosition),dFdy(wetPosition)));
        vec3 wt=pow(abs(wn),vec3(6.));wt/=max(dot(wt,vec3(1.)),.00001);
        vec2 rx=wetPosition.zy/126.,ry=wetPosition.xz/135.,rz=wetPosition.xy/126.;
        vec3 rock=wt.x*texture2D(map,rx).rgb+wt.y*texture2D(map,ry).rgb+wt.z*texture2D(map,rz).rgb;
        float grain=dot(rock,vec3(.26,.60,.14));
        float moss=clamp((rock.g-rock.b)*6.+(rock.g-rock.r)*3.,0.,.9);
        diffuseColor.rgb*=mix(vec3(.63,.68,.66)*(.32+2.5*grain),rock*1.5,moss);`)
      .replace('#include <roughnessmap_fragment>',`float roughnessFactor=roughness*clamp(wt.x*texture2D(roughnessMap,rx).g+wt.y*texture2D(roughnessMap,ry).g+wt.z*texture2D(roughnessMap,rz).g,.60,1.);`)
      .replace('#include <normal_fragment_maps>',`
        vec3 sx=texture2D(normalMap,rx).xyz*2.-1.,sy=texture2D(normalMap,ry).xyz*2.-1.,sz=texture2D(normalMap,rz).xyz*2.-1.;
        vec3 detail=wt.x*vec3(0.,sx.y,sx.x)+wt.y*vec3(sy.x,0.,sy.y)+wt.z*vec3(sz.x,sz.y,0.);
        normal=normalize(normal+mat3(viewMatrix)*detail*.37);`);
  };
  const ready=Promise.all(['Diffuse','nor_gl','arm'].map(async(key,i)=>{
    const t=await loader.loadAsync(url(key));if(disposed){t.dispose();return;}
    if(i===0)t.colorSpace=T.SRGBColorSpace;
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;maps.push(t);
    for(const m of materials){m[['map','normalMap','roughnessMap'][i]]=t;m.needsUpdate=true;}
  }));
  return {ready,dispose(){disposed=true;maps.forEach(t=>t.dispose());}};
}
