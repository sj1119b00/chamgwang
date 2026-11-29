const instanceProperties=new Set(['uuid','version','color','roughness','metalness','emissive','emissiveIntensity']);

// Any non-default render state beyond the encoded finish keeps the original draw.
function supportsMaterial(m,defaults){
  if(m.constructor!==defaults.constructor||m.onBeforeCompile!==defaults.onBeforeCompile||
      m.onBeforeRender!==defaults.onBeforeRender||m.customProgramCacheKey!==defaults.customProgramCacheKey)return false;
  for(const key of Object.keys(defaults)){
    if(instanceProperties.has(key)||m[key]===defaults[key])continue;
    const value=m[key],base=defaults[key];
    if(base?.equals&&value?.constructor===base.constructor&&base.equals(value))continue;
    if(key==='defines'&&value&&Object.keys(value).length===1&&value.STANDARD===base.STANDARD)continue;
    if(key==='userData'&&value&&Object.keys(value).length===0)continue;
    return false;
  }
  return true;
}

export function paletteShader(shader){
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
attribute vec2 workshopFinish;
attribute vec3 workshopEmission;
varying vec2 vWorkshopFinish;
varying vec3 vWorkshopEmission;`)
    .replace('#include <begin_vertex>',`#include <begin_vertex>
vWorkshopFinish=workshopFinish;
vWorkshopEmission=workshopEmission;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vWorkshopFinish;
varying vec3 vWorkshopEmission;`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=vWorkshopFinish.x;')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=vWorkshopFinish.y;')
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance=vWorkshopEmission;');
}

function bundle(T,rows,material,own){
  const {parent,geo}=rows[0],geometry=own(new T.BufferGeometry());
  geometry.setIndex(geo.index);
  for(const [name,attribute] of Object.entries(geo.attributes))geometry.setAttribute(name,attribute);
  for(const group of geo.groups)geometry.addGroup(group.start,group.count,group.materialIndex);
  geometry.setDrawRange(geo.drawRange.start,geo.drawRange.count);
  geometry.boundingBox=geo.boundingBox?.clone()??null;
  geometry.boundingSphere=geo.boundingSphere?.clone()??null;
  const count=rows.reduce((n,r)=>n+r.items.length,0);
  const colors=new T.InstancedBufferAttribute(new Float32Array(count*3),3);
  const finish=new T.InstancedBufferAttribute(new Float32Array(count*2),2);
  const emission=new T.InstancedBufferAttribute(new Float32Array(count*3),3);
  const items=[];
  for(const row of rows){
    const m=row.material,c=m.color,e=m.emissive,k=m.emissiveIntensity;
    for(const matrix of row.items){
      const i=items.length;items.push(matrix);
      colors.setXYZ(i,c.r,c.g,c.b);
      finish.setXY(i,m.roughness,m.metalness);
      emission.setXYZ(i,e.r*k,e.g*k,e.b*k);
    }
  }
  geometry.setAttribute('workshopFinish',finish);geometry.setAttribute('workshopEmission',emission);
  return {parent,geo:geometry,material,items,colors};
}

export function paletteBatches(T,rows,assets,own){
  const groups=new Map(),result=[],defaults=new T.MeshStandardMaterial(),eligible=new Map();
  for(const row of rows){
    const {geo,material,parent}=row;
    if(!eligible.has(material))eligible.set(material,supportsMaterial(material,defaults));
    // BufferGeometry disposal releases its attribute buffers. Only sibling
    // views of an owned geometry can safely end their GPU lifetime together.
    if(!assets.has(geo)||!assets.has(material)||!eligible.get(material)||geo.isInstancedBufferGeometry||Object.keys(geo.morphAttributes).length||
        Object.values(geo.attributes).some(a=>a.isInstancedBufferAttribute||a.data?.isInstancedInterleavedBuffer)||
        geo.hasAttribute('workshopFinish')||geo.hasAttribute('workshopEmission')){
      result.push(row);continue;
    }
    const key=parent.id+':'+geo.id;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(row);
  }
  let palette=null;
  for(const matching of groups.values()){
    if(matching.length===1){result.push(matching[0]);continue;}
    if(!palette){palette=own(defaults);palette.name='Workshop linear PBR palette';palette.onBeforeCompile=paletteShader;}
    result.push(bundle(T,matching,palette,own));
  }
  if(!palette)defaults.dispose();
  return result;
}
