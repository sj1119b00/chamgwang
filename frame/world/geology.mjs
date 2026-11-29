const SOURCES=['namaqualand_boulder_02','namaqualand_boulder_05'];
const DEPTH=.58,UP=Math.sqrt(1-DEPTH*DEPTH);
const LEVELS=['Scree','Talus','Outcrop'];

// The first specimen loses more of its irregular lower silhouette under decimation.
const PIXEL_LIMITS=[[18,105],[36,150]];
function detail(pixels,last,[screeLimit,talusLimit]){
  if(last<0)return pixels<screeLimit?0:pixels<talusLimit?1:2;
  if(pixels<=screeLimit*(last===0?1.12:.88))return 0;
  if(pixels>=talusLimit*(last===2?.88:1.12))return 2;
  return 1;
}
function releaseModel(root){
  const geo=new Set(),materials=new Set(),textures=new Set(),images=new Set();
  root.traverse(o=>{
    if(o.geometry)geo.add(o.geometry);
    if(o.material)for(const m of [].concat(o.material))materials.add(m);
  });
  for(const m of materials){
    for(const t of Object.values(m))if(t?.isTexture){textures.add(t);images.add(t.image);}
    m.dispose();
  }
  for(const a of [...textures,...geo])a.dispose();
  for(const img of images)img?.close?.();
}

export function createGeology(T,map,terrain,Loader){
  const root=new T.Group(),assets=[],batches=[];
  root.name=terrain.galleries?'Barrier Range gorge outcrops':'Hamersley outcrops and creek scree';
  const loader=new Loader(),design=map.regional.design,O=terrain.origin;
  let disposed=false,pixelDensity=0;
  function select(row,scale){
    if(!row.limits)return; // Loose scree is authored at 140 triangles, including at maximum detail.
    const level=detail(row.span*scale,row.level,row.limits);
    if(level===row.level)return;
    row.level=level;row.object.geometry=row.levels[level].geometry;
  }
  function populate(model,type){
    const pose=new T.Object3D(),levels=LEVELS.map(name=>model.getObjectByName(name));
    // An older cached scan still has the two original prototypes.
    levels[1]??=levels[2];
    const union=new T.Box3();
    for(const mesh of levels){mesh.geometry.computeBoundingBox();union.union(mesh.geometry.boundingBox);}
    const size=union.getSize(new T.Vector3()),transformed=new T.Box3();
    const byTile=new Map();
    function add(name,x,y,width,yaw,vertical,embed,datum=terrain.height(x,y),cool=false){
      const mesh=levels[name==='Outcrop'?2:0],bounds=mesh.geometry.boundingBox;
      const original=bounds.max.x-bounds.min.x,base=bounds.min.y;
      const sx=width/original,sy=sx*vertical;
      pose.scale.set(sx,sy,sx);
      pose.rotation.set(0,yaw,0);
      pose.position.set(x,datum-base*sy-embed,y/DEPTH);
      pose.updateMatrix();
      const key=[Math.floor((x-O.x)/1200),Math.floor((y-O.y)/(1200*DEPTH)),name].join(',');
      if(!byTile.has(key))byTile.set(key,{mesh,poses:[],stoneFaces:[]});
      const row=byTile.get(key);
      if(cool)row.stoneFaces.push(row.poses.length);
      row.poses.push(pose.matrix.clone());
    }
    for(const [i,[lx,ly,w,angle]] of (design.stoneBeds||[]).entries())if(i%2===type)
      add('Outcrop',O.x+lx,O.y+ly,w,angle,.90,9);
    // The campus occupies a cut in the existing rock. Each surveyed remnant has
    // a wide toe embedded in the measured bed and a fractured crown below the deck.
    for(const [i,[court,u,v,width,yaw,cap]] of (design.research?.rockFootings||[]).entries()){
      if(i%2!==type)continue;
      const c=terrain.research.courts[court],x=c.x+u*c.rx,y=(c.z+v*c.rz)*DEPTH;
      const bed=terrain.baseHeight(x,y)-27,top=c.h-cap,rise=top-bed;
      if(rise<110)continue;
      const b=levels[2].geometry.boundingBox,aspect=(b.max.y-b.min.y)/(b.max.x-b.min.x);
      const toe=width*1.25;
      add('Outcrop',x,y,toe,yaw+.25,rise*.71/(toe*aspect),0,bed,true);
      add('Outcrop',x+width*.045,y-width*.025*DEPTH,width,yaw,rise*.61/(width*aspect),0,bed+rise*.39,true);
    }
    if(terrain.galleries){
      for(const [j,p] of terrain.galleries.decks.entries()){
        for(let k=type;k<14;k+=2){
          const a=k*2.39996+j*.96,ring=.96+.06*Math.sin(k*.62);
          const x=p.x+Math.cos(a)*p.rx*ring,z=p.z+Math.sin(a)*p.rz*ring;
          const w=328+(j*67+k*41)%314,depth=102+(k%4)*106;
          add('Outcrop',x,z*DEPTH,w,a+.4,1.23,0,p.h-depth-175);
          if(k%3===0)add('Scree',x+Math.sin(a)*55,z*DEPTH+Math.cos(a)*25,w*.4,a-.77,.7,12,p.h-90);
        }
      }
    }
    const door=!terrain.galleries&&PF.road?.surveyDoors?.(map)?.out;
    if(door){
      const [dx,dz]=door.dir;
      const banks=[[-352,220,435,.66],[360,225,460,-.41],[-305,480,455,1.16],[310,540,490,.39],[48,805,550,-.70]];
      for(const [i,[across,behind,w,yaw]] of banks.entries()){
        if(i%2!==type)continue;
        const l=190+behind;
        add('Outcrop',door.x+dx*l-dz*across,door.y+(dz*l+dx*across)*DEPTH,w,yaw,1.4,12);
      }
    }
    // Windrows collect shed rock at the foot of a scarp. The middle of the haul road stays clear.
    for(const [i,path] of (design.screeLines||[]).entries()){
      let seed=(i+1)*5731+type*913;
      const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
      for(let k=1;k<path.length;k++){
        const [ax,ay]=path[k-1],[bx,by]=path[k],dx=bx-ax,dz=(by-ay)/DEPTH;
        const length=Math.hypot(dx,dz),count=Math.ceil(length/38);
        for(let j=0;j<count;j++){
          const t=(j+random())/count,pocket=.5+.5*Math.sin(t*9+k*1.56+type);
          const offset=(random()-.5)*(80+270*pocket);
          const x=O.x+ax+dx*t-dz/length*offset,y=O.y+ay+(dz*t+dx/length*offset)*DEPTH;
          const s=terrain.sample(x,y),r=random();
          if((s.road>.85&&r>.22)||(pocket<.19&&r>.21)||terrain.slope(x,y)>1.1)continue;
          const width=(s.road>.55?10:15)+(s.road>.55?16:66)*r*r;
          add('Scree',x,y,width,Math.atan2(dx,dz)+(random()-.5)*2,.58+random()*.42,width*.10);
        }
      }
    }
    for(const {mesh,poses,stoneFaces} of byTile.values()){
      const o=new T.InstancedMesh(mesh.geometry,mesh.material,poses.length);
      if(stoneFaces.length){
        const cool=new T.Color(.80,.86,.91);
        for(const i of stoneFaces)o.setColorAt(i,cool);
      }
      const isOutcrop=mesh.name==='Outcrop',envelope=isOutcrop?union:mesh.geometry.boundingBox;
      let span=0;o.boundingBox=new T.Box3();
      poses.forEach((m,i)=>{
        o.setMatrixAt(i,m);o.boundingBox.union(transformed.copy(envelope).applyMatrix4(m));
        if(!isOutcrop)return;
        // Orthographic camera right is world X, up is +UP*Y - DEPTH*Z.
        const e=m.elements;
        const width=Math.abs(e[0])*size.x+Math.abs(e[4])*size.y+Math.abs(e[8])*size.z;
        const height=Math.abs(UP*e[1]-DEPTH*e[2])*size.x+Math.abs(UP*e[5]-DEPTH*e[6])*size.y+Math.abs(UP*e[9]-DEPTH*e[10])*size.z;
        span=Math.max(span,width,height);
      });
      o.boundingSphere=o.boundingBox.getBoundingSphere(new T.Sphere());
      o.receiveShadow=true;o.castShadow=isOutcrop;
      const row={object:o,levels,span,limits:isOutcrop?PIXEL_LIMITS[type]:null,level:-1};
      if(pixelDensity>0)select(row,pixelDensity);
      root.add(o);batches.push(row);
    }
  }
  const ready=Promise.all(SOURCES.map(async(id,i)=>{
    const url=new URL('../../assets/campaign/world/pilbara/'+id+'.glb',import.meta.url);
    const {scene}=await loader.loadAsync(url.href);
    if(disposed){releaseModel(scene);return;}
    assets.push(scene);populate(scene,i);
  }));
  return {root,ready,update(dt,elapsed,pxPerWorldUnit){
    if(!Number.isFinite(pxPerWorldUnit)||pxPerWorldUnit<=0||pxPerWorldUnit===pixelDensity)return;
    pixelDensity=pxPerWorldUnit;
    for(const row of batches)select(row,pixelDensity);
  },dispose(){
    if(disposed)return;
    disposed=true;batches.forEach(row=>row.object.dispose());assets.forEach(releaseModel);root.clear();
    batches.length=assets.length=0;
  }};
}
