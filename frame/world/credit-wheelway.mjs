// The granite wheelway lies flush with the three surveyed cargo bridge decks.
export function creditWheelway(T,map,terrain){
  const root=new T.Group(),textures=[],loader=new T.TextureLoader(),pending=[];
  root.name='Port authority / granite wheelways';
  function texture(kind){
    let resolve,reject;
    pending.push(new Promise((a,b)=>{resolve=a;reject=b;}));
    const path='../../assets/campaign/world/credit/quay-wheelway-'+kind+'.webp';
    const t=loader.load(new URL(path,import.meta.url).href,resolve,undefined,reject);
    t.wrapS=T.RepeatWrapping;t.anisotropy=4;
    if(kind==='color')t.colorSpace=T.SRGBColorSpace;
    textures.push(t);return t;
  }
  const orm=texture('orm'),material=new T.MeshStandardMaterial({map:texture('color'),normalMap:texture('normal'),
    roughnessMap:orm,roughness:.93,metalnessMap:orm,metalness:.85,aoMap:orm,aoMapIntensity:.8});
  material.normalScale.set(.72,.72);
  const o=terrain.origin,parts=[];
  for(const [x,y,half,gyHalf,h] of map.regional.design.relief.spans){
    const length=2*half,geometry=new T.PlaneGeometry(length,2*gyHalf/.58);
    geometry.rotateX(-Math.PI/2);
    const uv=geometry.attributes.uv,bays=Math.max(1,Math.round(length/440));
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*bays);
    const deck=new T.Mesh(geometry,material);
    deck.name='Bonded cargo bridge / granite and drains';deck.receiveShadow=true;
    deck.position.set(o.x+x,h+.7,(o.y+y)/.58);root.add(deck);parts.push(geometry);
  }
  return {root,ready:Promise.all(pending),update(){},dispose(){for(const g of parts)g.dispose();for(const t of textures)t.dispose();material.dispose();}};
}
