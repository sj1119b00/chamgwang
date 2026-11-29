import {paletteShader} from './workshop-palette.mjs';

// Only the known opaque, untextured city finishes enter these batches. The
// courtyard's posters, baked facade and deck maps keep their own materials.
export function darknetStaticPalette(T,p,owned){
  const family=new Map(),sources=new Map();
  function palette(source,others,name){
    const combined=source.clone();
    combined.name=name;combined.color.setRGB(1,1,1);combined.vertexColors=true;
    if(combined.isMeshStandardMaterial){
      combined.metalness=1;combined.roughness=1;
      combined.emissive.setRGB(0,0,0);combined.emissiveIntensity=1;combined.onBeforeCompile=paletteShader;
    }
    owned.add(combined);
    for(const m of [source,...others]){
      family.set(m,combined);
      sources.set(m,{color:m.color.toArray(),finish:[m.roughness,m.metalness],
        glow:m.emissive?.clone().multiplyScalar(m.emissiveIntensity).toArray()});
    }
  }
  palette(p.iron,[p.rim,p.bronze,p.wire,p.housing],'Fixed city metalwork · original PBR finishes');
  palette(p.blue,[p.pink,p.amber,p.red],'Fixed city signal tubes · original unlit colours');
  function constant(geometry,name,values,zero=false){
    const n=geometry.getAttribute('position').count,size=values.length;
    if(zero){geometry.setAttribute(name,new T.Uint8BufferAttribute(new Uint8Array(n*size),size,true));return;}
    const attr=new Float32Array(n*size);
    for(let i=0;i<n;i++)attr.set(values,i*size);
    geometry.setAttribute(name,new T.BufferAttribute(attr,size));
  }
  return function apply(geo,material){
    const combined=family.get(material);if(!combined)return material;
    const data=sources.get(material);
    constant(geo,'color',data.color);
    if(combined.isMeshStandardMaterial){
      constant(geo,'workshopFinish',data.finish);
      constant(geo,'workshopEmission',data.glow,data.glow.every(x=>x===0));
    }
    return combined;
  };
}
