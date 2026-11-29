// Coordinates inside each parcel are physical X, height, Z. Positive Z faces the square.
const front=(u,v,d)=>[u,v,d];
const right=(u,v,d)=>[d,v,-u];
const left=(u,v,d)=>[-d,v,u];
const top=(u,v,d)=>[u,d,-v];
const limestone=0xc9c1b4, ash=0x98958f, mortar=0xbab8b1;
const brick=0x9d6554, iron=0x515459, patina=0x607d76, brass=0xc79b65;
// Pixel rectangles in the shared field atlas. Each building projects a complete
// elevation once; separate cut ends, reveals and roofs retain their own scale.
const finishes={
  stone:['stone',0,0,256,256],brick:['stone',256,0,256,256],dress:['dress',0,256,256,128],
  concrete:['stone',0,384,256,128],metal:['metal',256,256,256,128],
  glass:['metal',256,384,64,128],lamp:['metal',320,384,64,128],
  copper:['metal',384,384,64,128],tile:['stone',448,384,64,128],
  garnet:['garnet',0,0,256,256]
};

function masonry(T,materials){
  const parts=new Map(),colors=new Map();
  const a=new T.Vector3(),b=new T.Vector3(),origin=new T.Vector3(),n=new T.Vector3();
  function triangle(finish,tint,p,q,r,pane){
    origin.fromArray(p);
    n.crossVectors(a.fromArray(q).sub(origin),b.fromArray(r).sub(origin));
    if(n.lengthSq()<1e-7)return;
    n.normalize();
    const nx=Math.abs(n.x),ny=Math.abs(n.y),nz=Math.abs(n.z);
    if(finish==='stone'&&ny>.85)finish='concrete';
    const [material,tx,ty,tw,th]=finishes[finish];
    let part=parts.get(material);
    if(!part){part={p:[],n:[],uv:[],c:[]};parts.set(material,part);}
    if(!colors.has(tint))colors.set(tint,new T.Color(tint));
    const color=colors.get(tint);
    for(const point of [p,q,r]){
      part.p.push(...point);part.n.push(n.x,n.y,n.z);
      // Cool low light under the surviving floors; the exposed tops catch the sky.
      const depth=Math.max(0,Math.min(1,(125-point[2])/265));
      const low=Math.max(0,Math.min(1,(190-point[1])/155));
      const cover=depth*(1-Math.min(1,Math.max(0,point[1]-410)/210));
      const sheltered=cover*(1-.48*Math.max(0,n.y))+.28*low*Math.min(1,Math.max(0,(171-point[2])/65));
      part.c.push(color.r*(1-.61*sheltered),color.g*(1-.53*sheltered),color.b*(1-.35*sheltered));
      const u=pane?(point[0]-pane.x)/pane.w:.5+(nx>nz&&nx>ny?point[2]:point[0])/610;
      const v=pane?(point[1]-pane.y)/pane.h:ny>nx&&ny>nz?.5-point[2]/410:(point[1]+48)/749;
      part.uv.push((tx+2+u*(tw-4))/512,1-(ty+th-2-v*(th-4))/512);
    }
  }
  // All faces, reveals, intrados and soffits have thickness. Preserve concave break lines.
  function solid(frame,outline,back,face,material,tint){
    const outline2=outline.map(([u,v])=>new T.Vector2(u,v));
    if(T.ShapeUtils.isClockWise(outline2))outline2.reverse();
    const f=outline2.map(p=>frame(p.x,p.y,face)),r=outline2.map(p=>frame(p.x,p.y,back));
    for(const [i,j,k] of T.ShapeUtils.triangulateShape(outline2,[])){
      triangle(material,tint,f[i],f[j],f[k]);triangle(material,tint,r[k],r[j],r[i]);
    }
    for(let i=0;i<f.length;i++){
      const j=(i+1)%f.length;
      triangle(material,tint,r[i],r[j],f[j]);triangle(material,tint,r[i],f[j],f[i]);
    }
  }
  function rect(frame,u0,y0,u1,y1,back,face,material,tint){
    solid(frame,[[u0,y0],[u1,y0],[u1,y1],[u0,y1]],back,face,material,tint);
  }
  function box(x0,y0,z0,x1,y1,z1,material,tint){
    rect(front,x0,y0,x1,y1,z0,z1,material,tint);
  }
  function panel(points,finish,tint){
    let pane;
    if(points.length===4&&(finish==='lamp'||finish==='glass')){
      const [x,y]=points[0];
      pane={x,y,w:points[1][0]-x,h:points[3][1]-y};
    }
    for(let i=1;i<points.length-1;i++)triangle(finish,tint,points[0],points[i],points[i+1],pane);
  }
  function slab(plan,y,thickness,material,tint){
    solid(top,plan.map(([x,z])=>[x,-z]),y-thickness,y,material,tint);
  }
  function arch(frame,c,spring,rx,ry,band,back,face,count,tints=[limestone,mortar,ash],embedded=false){
    for(let i=0;i<count;i++){
      const angle0=i*Math.PI/count+.0035,angle1=(i+1)*Math.PI/count-.0035;
      const point=(angle,dr)=>[c+(rx+dr)*Math.cos(angle),spring+(ry+dr)*Math.sin(angle)];
      const key=i===Math.floor(count/2),outer=band+(key?6:0);
      const path=[point(angle0,0),point(angle0,outer),point(angle1,outer),point(angle1,0)];
      const f=path.map(([x,y])=>frame(x,y,face+(key?3:0))),r=path.map(([x,y])=>frame(x,y,back));
      const tint=tints[(i*7+i%3)%tints.length];
      triangle('dress',tint,f[0],f[1],f[2]);triangle('dress',tint,f[0],f[2],f[3]);
      if(!embedded){triangle('dress',tint,r[2],r[1],r[0]);triangle('dress',tint,r[3],r[2],r[0]);}
      for(let j=0;j<4;j++){
        // Adjacent stones bury their radial beds. Preserve exposed end beds and keystones.
        if(j===0&&i!==0&&!key||j===2&&i!==count-1&&!key)continue;
        const k=(j+1)%4;
        triangle('dress',tint,r[j],r[k],f[k]);triangle('dress',tint,r[j],f[k],f[j]);
      }
    }
  }
  function strut(p,q,width,depth,tint=iron){
    const along=new T.Vector3(...q).sub(new T.Vector3(...p)).normalize();
    const side=new T.Vector3().crossVectors(along,Math.abs(along.z)>.9?new T.Vector3(0,1,0):new T.Vector3(0,0,1)).normalize().multiplyScalar(width*.5);
    const normal=new T.Vector3().crossVectors(along,side).normalize().multiplyScalar(depth*.5);
    const section=center=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,d])=>new T.Vector3(...center).addScaledVector(side,s).addScaledVector(normal,d).toArray());
    const f=section(q),r=section(p);
    triangle('metal',tint,...f.slice(0,3));triangle('metal',tint,f[0],f[2],f[3]);
    triangle('metal',tint,r[2],r[1],r[0]);triangle('metal',tint,r[3],r[2],r[0]);
    for(let i=0;i<4;i++){const j=(i+1)%4;triangle('metal',tint,r[i],r[j],f[j]);triangle('metal',tint,r[i],f[j],f[i]);}
  }
  function shard(heel,tip,radius){
    const [x,y,z]=heel,colors=[0x69334a,0xac445b,0x7e253e,0x9a394b,0x542937];
    const ring=colors.map((_,i)=>[x+radius*Math.cos(i*2*Math.PI/5),y+radius*(i%2)*.34,z+radius*Math.sin(i*2*Math.PI/5)]);
    for(let i=0;i<ring.length;i++)triangle('garnet',colors[i],ring[(i+1)%5],ring[i],tip);
  }
  function finish(place){
    for(const [key,part] of parts){
      const geo=new T.BufferGeometry();
      for(const [name,array,size] of [['position',part.p,3],['normal',part.n,3],['uv',part.uv,2],['color',part.c,3]])
        geo.setAttribute(name,new T.Float32BufferAttribute(array,size));
      geo.computeBoundingBox();geo.computeBoundingSphere();place(geo,materials[key]);
    }
  }
  return {rect,box,slab,solid,arch,strut,shard,panel,finish};
}

function bellHall(g){
  const {box,solid,slab,arch,strut,panel}=g;
  // The low sill and ironwork close off the condemned arcade at the existing parcel edge.
  box(-297,-46,-194,297,16,198,'stone',mortar);
  for(const x of [-276,-92,92,276]){
    box(x-19,12,105,x+19,143,171,'stone',limestone);
    box(x-23,19,101,x+23,39,175,'dress',ash);
    box(x-24,133,98,x+24,151,178,'dress',limestone);
    box(x-7,42,170,x+7,130,173,'dress',mortar);
  }
  for(const c of [-184,0,184]){
    arch(front,c,147,72,63,20,109,171,11);
    // Spandrels follow the extrados; daylight passes between pillars and the nave behind.
    for(const sign of [-1,1]){
      const p=[[0,229],[93,229],[93,148],[83,178],[61,208],[30,226]];
      solid(front,p.map(([x,y])=>[c+x*sign,y]),119,160,'stone',mortar);
    }
    box(c-70,15,131,c+70,36,145,'stone',ash);
    // Surviving lower railing in the front arcade, with the central gate displaced.
    const dz=c===0?-10:0;
    strut([c-67,71,139],[c+67,71,139+dz],4,6,patina);
    for(const dx of [-39,-13,13,39])
      panel([[c+dx-1.7,35,141+dz],[c+dx+1.7,35,141+dz],[c+dx+1.7,71,141+dz],[c+dx-1.7,71,141+dz]],'metal',iron);
  }
  // A broken cornice reveals the ends of the floor joists at the east bay.
  const floorPlan=[[-289,-186],[287,-186],[287,58],[261,67],[257,93],[225,88],[215,132],[196,121],[157,158],[126,153],[105,180],[-289,180]];
  slab(floorPlan,245,17,'stone',mortar); box(-289,226,163,98,238,182,'dress',limestone);
  box(-291,237,155,103,246,185,'dress',ash);
  // Back wall with true two-storey return. The inner arcade reads across the front openings.
  solid(front,[[-283,15],[279,15],[279,320],[239,329],[233,300],[201,310],[190,291],[133,327],[110,351],[107,418],[-282,418]],-183,-151,'stone',limestone);
  solid(left,[[-183,15],[156,15],[156,242],[108,275],[66,271],[55,294],[-35,290],[-51,350],[-91,354],[-96,421],[-183,421]],251,280,'stone',mortar);
  for(const x of [-189,-99,-9,81]){
    box(x-5,35,-147,x+5,159,-132,'dress',ash);
    arch(front,x+40,121,34,39,7,-151,-136,5,[ash,mortar],true);
  }
  // Curved cast-iron fanlights in the side vestibules. Staggered skins and jamb
  // returns let the player's elevated camera see past the brick and into the nave.
  for(const c of [-184,184]){
    const back=76,z=85;
    const archPoint=(a,r)=>[c+Math.cos(a)*r,107+Math.sin(a)*r*.87,back];
    const center=[c,107,back];
    for(let i=0;i<6;i++){
      const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
      if(c>0&&i===4)continue;
      panel([center,archPoint(a,62),archPoint(b,62)],'glass',0xd4dfdd);
      const r=archPoint(b,62);
      if(i<5)strut([c,107,z],[r[0],r[1],z],3.4,5,patina);
    }
    for(const dx of [-63,0,63])box(c+dx-3,20,z-6,c+dx+3,110,z+3,'metal',iron);
    box(c-66,104,z-5,c+66,110,z+5,'copper',patina);
    for(const dx of [-59,3]){
      const xx=c+dx;
      panel([[xx,16,back],[xx+55,16,back],[xx+55,48,back],[xx,48,back]],'copper',0x53625a);
      panel([[xx,48,back],[xx+55,48,back],[xx+55,103,back],[xx,103,back]],
        c<0&&dx>0?'lamp':'glass',0xcad6cf);
    }
  }
  // Upper loggia and a fractured pediment. Its rafters meet surviving seats in the side walls.
  for(const x of [-269,-143,-17]){
    box(x-12,245,98,x+12,358,130,'stone',mortar);box(x-17,342,94,x+17,359,134,'dress',limestone);
  }
  for(const c of [-206,-80])arch(front,c,350,50,31,11,101,129,7);
  solid(front,[[-285,375],[-18,375],[-44,402],[-75,398],[-111,434],[-148,450],[-187,425],[-219,423]],101,133,'stone',mortar);
  solid(front,[[-286,378],[-148,457],[-103,430],[-111,423],[-148,442],[-278,369]],96,137,'dress',limestone);
  strut([-265,381,100],[-150,440,-110],9,12);strut([-150,440,-110],[-45,389,99],9,12);
  // Civic clock tower rises independently from the rear return; the small belfry is open on four sides.
  box(17,245,-153,166,450,-8,'stone',mortar);
  for(const [x,z] of [[27,-142],[155,-142],[27,-19],[155,-19]]){
    box(x-13,441,z-13,x+13,607,z+13,'stone',limestone);
    box(x-15,582,z-15,x+15,601,z+15,'dress',ash);
  }
  box(12,441,-159,170,461,-2,'dress',limestone);
  arch(front,91,552,49,40,13,-27,-6,9);
  arch(right,81,552,45,40,12,146,165,7);
  box(13,598,-159,169,619,-1,'dress',mortar);
  // The diagonal break exposes the timber seats of a torn copper lantern roof.
  // The two remaining slopes end above the louvred belfry instead of filling it.
  solid(front,[[15,618],[166,618],[142,644],[113,637],[79,662],[52,651],[42,671],[17,677]],-150,-129,'brick',0xb8b7ad);
  solid(front,[[12,618],[109,618],[112,628],[82,629],[73,644],[46,644],[46,657],[16,659]],-27,-11,'concrete',limestone);
  panel([[11,618,-157],[83,694,-90],[83,694,-74],[11,618,-3]],'copper',patina);
  panel([[11,618,-3],[83,694,-74],[113,666,-40],[90,649,-28],[95,637,-22],[75,640,-15],[64,618,-3]],'copper',0x7d8e87);
  strut([10,619,-2],[83,694,-76],4,5,brass);
  strut([83,694,-76],[154,627,-9],5,6,iron);
  strut([159,608,-18],[82,673,-76],5,6);
  for(const [y,w] of [[590,73],[577,64],[565,49]]){
    box(91-w/2,y,-43,91+w/2,y+5,-30,'copper',0x7d8481);
  }
  const dial=Array.from({length:20},(_,i)=>[91+48*Math.cos(i*Math.PI/10),387+48*Math.sin(i*Math.PI/10)]);
  solid(front,dial,-9,1,'metal',patina);
  for(let i=0;i<12;i++){
    const theta=i*Math.PI/6,x=Math.sin(theta),y=Math.cos(theta);
    strut([91+35*x,387+35*y,3],[91+43*x,387+43*y,3],i%3?2.8:5,3,brass);
  }
  strut([91,387,6],[72,405,6],5,4,brass);strut([91,387,7],[115,397,7],4,4,brass);
  // Balustrade interrupted by the collapse at the right end.
  for(const x of [-273,-225,-177,-129,-81,-33,15,63])box(x-4,245,163,x+4,283,173,'dress',ash);
  box(-282,281,161,67,290,176,'dress',limestone);
}

function municipalArchive(g){
  const {box,solid,slab,arch,strut,shard,panel}=g;
  box(-271,-46,-184,271,16,186,'stone',mortar);
  // Staggered, exposed floor diaphragms; the intact northeast corner carries the upper roof.
  const first=[[-268,-178],[265,-178],[265,170],[96,170],[74,144],[57,150],[36,121],[5,130],[-31,100],[-51,109],[-63,81],[-119,97],[-135,83],[-182,132],[-205,125],[-235,158],[-268,154]];
  const second=[[-216,-175],[264,-175],[264,155],[116,155],[107,134],[94,140],[80,109],[47,115],[32,83],[7,71],[-9,46],[-51,56],[-83,35],[-106,40],[-125,0],[-165,12],[-169,-18],[-216,-8]];
  const third=[[-45,-174],[262,-174],[262,120],[201,120],[185,98],[168,101],[144,68],[123,77],[95,61],[78,28],[42,39],[21,13],[-3,15],[-12,-12],[-45,-7]];
  slab(first,206,22,'concrete',mortar);slab(second,368,21,'concrete',mortar);slab(third,524,23,'concrete',mortar);
  // Deep masonry spine, with a terraced, torn wall section at each lost floor.
  solid(front,[[-267,12],[261,12],[261,645],[237,653],[227,627],[208,633],[196,616],[150,636],[145,600],[104,592],[93,557],[57,549],[64,527],[25,531],[6,492],[-29,497],[-34,459],[-58,462],[-68,406],[-106,410],[-117,368],[-154,378],[-149,333],[-181,330],[-192,289],[-224,302],[-237,263],[-267,264]],-178,-148,'stone',limestone);
  solid(right,[[-152,14],[172,14],[172,625],[130,625],[118,610],[100,623],[74,599],[49,606],[38,564],[-1,568],[-12,530],[-47,536],[-59,483],[-115,493],[-119,427],[-152,435]],237,263,'stone',mortar);
  for(const [x,z,height] of [[-242,-104,313],[-85,-112,396],[85,-110,553],[244,89,479],[102,110,364],[-237,102,188]]){
    box(x-12,14,z-15,x+12,height,z+15,'stone',ash);
    box(x-15,22,z-18,x+15,46,z+18,'dress',limestone);
    for(const y of [181,344,499])if(y<height)box(x-18,y,z-20,x+18,y+14,z+20,'dress',mortar);
  }
  // A ground-floor service arch and loading shutter sit well behind the projecting galleries.
  for(const x of [-69,83])box(x-13,16,-45,x+13,116,-5,'stone',brick);
  arch(front,7,109,62,45,13,-46,-5,9,[brick,limestone,ash]);
  box(-53,15,-71,67,127,-65,'metal',iron);
  for(let y=36;y<123;y+=16)box(-51,y,-65,65,y+3,-61,'metal',patina);
  for(const y of [206,368]){
    for(const x of [105,192]){
      box(x-10,y,-146,x+10,y+99,-129,'dress',ash);
      arch(front,x+38,y+81,26,27,8,-148,-129,5,[ash,limestone],true);
    }
    box(108,y+100,-146,260,y+110,-131,'dress',limestone);
  }
  // Archive partitions survive in the cross-section. Their tiled dados and
  // recessed iron glazing are visible above the torn edge of each slab.
  for(const [x,y,z,lit] of [[-113,206,24,false],[28,368,21,true],[103,524,24,false]]){
    const w=96,h=85;
    // A transverse partition stays on its two side returns; blown-out panes
    // expose the shelving depth and the masonry spine farther back.
    box(x-8,y,z-31,x,y+h+9,z+4,'brick',mortar);
    box(x+w,y,z-28,x+w+7,y+h+9,z+4,'brick',mortar);
    panel([[x,y+4,z],[x+w,y+4,z],[x+w,y+39,z],[x,y+39,z]],'tile',0xd1d4bc);
    for(let i=0;i<3;i++){
      const a=x+i*31+3,b=a+27;
      if(!lit&&i===1)continue;
      const chipped=i===2&&lit;
      panel([[a,y+43,z-4],[b,y+43,z-4],[b,y+h-(chipped?12:0),z-4],[a,y+h,z-4]],lit&&i===0?'lamp':'glass',0xd1d3c5);
    }
    box(x-3,y+37,z-10,x+w+2,y+43,z+4,'concrete',ash);
    box(x-3,y+h,z-9,x+w+3,y+h+7,z+4,'metal',iron);
    for(const dx of [0,32,63,94])box(x+dx-2,y+43,z-4,x+dx+2,y+h,z+1,'metal',iron);
  }
  // Steel joist ends show the true diaphragm thickness along its sheared stair.
  for(const [x,y,z] of [[-112,190,98],[-37,190,106],[84,351,117],[156,351,157],[101,507,62],[193,507,116]]){
    box(x-7,y,z-10,x+7,y+3,z+12,'metal',iron);
    panel([[x-4,y+3,z+10],[x+4,y+3,z+10],[x+4,y+12,z+10],[x-4,y+12,z+10]],'metal',0x946c58);
  }
  // Bent gallery cantilevers tied back into the floor, with lower ends exposed at the sheared edge.
  slab([[116,105],[267,105],[267,181],[172,181],[157,171],[142,177],[119,161],[98,165]],371,12,'dress',ash);
  for(const x of [137,186,244]){
    strut([x,322,101],[x,358,168],7,9);
    strut([x,371,172],[x+(x===137?-9:0),412,172],5,6,patina);
  }
  strut([129,412,172],[244,412,172],6,7,patina);
  strut([244,412,172],[244,412,112],6,7,patina);
  for(const [x,y,z,dx,drop] of [[-134,199,88,23,31],[-46,201,103,-17,41],[8,358,65,22,25],[68,513,31,-8,47]]){
    strut([x,y,z-16],[x+dx,y-drop,z+17],4,5);
  }
  // Crystalline material fills a jagged fracture in the brick return; its roots sit inside masonry.
  const breakLine=[[-257,33],[-215,63],[-226,91],[-188,113],[-192,142],[-149,159],[-151,187],[-116,198],[-126,227],[-84,254],[-89,282],[-57,302]];
  const end=breakLine.at(-1);
  solid(front,[[-266,15],[-266,233],[-244,237],[-232,269],[-206,257],[-194,289],[-161,278],[-146,306],[-104,301],[-96,322],end,...breakLine.slice(0,-1).reverse()],64,104,'brick',0xcbbcad);
  solid(front,[...breakLine,...breakLine.map(([x,y],i)=>[x+9+(i%3)*4,y-7]).reverse()],78,106,'garnet',0x743448);
  for(const [x,y,length,lean,rad] of [[-230,62,41,-22,10],[-216,88,76,25,15],[-190,119,52,7,12],[-176,147,88,37,18],[-154,177,63,28,13],[-114,222,57,23,10],[-88,263,38,14,8]]){
    shard([x,y,103],[x+lean,y+length,112+rad*1.6],rad);
  }
  // A section of floor rests diagonally against the foot of the fracture.
  solid(front,[[-248,18],[-196,16],[-108,84],[-124,94],[-182,62],[-200,57]],106,155,'stone',ash);
  box(-262,15,167,-147,31,181,'dress',ash);
}

export function civicBlocks(T,rows,art,stoneTexture){
  const make=(name,params)=>new T.MeshStandardMaterial({name,vertexColors:true,...params});
  const materials={
    stone:make('Avon / weathered masonry',{map:stoneTexture,roughness:.96}),
    dress:make('Avon / dressed limestone',{map:stoneTexture,roughness:.88}),
    metal:make('Avon / oxidized metal',{map:stoneTexture,roughness:.65,metalness:.40}),
    garnet:make('Avon / garnet fault',{roughness:.41,metalness:.23,emissive:0x38070f,emissiveIntensity:.38})
  };
  for(const material of [materials.stone,materials.dress,materials.metal]){
    // Alpha is a finish mask in an opaque atlas. Its reserved high interval
    // turns the surviving practical panes amber without a separate draw/light.
    material.customProgramCacheKey=()=>'avon-civic-masonry/2';
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <map_fragment>',`
          vec4 civicFinish=texture2D(map,vMapUv);
          diffuseColor.rgb*=civicFinish.rgb;
          float practical=smoothstep(.92,.97,civicFinish.a);
        `)
        .replace('#include <roughnessmap_fragment>',
          'float roughnessFactor=mix(clamp(civicFinish.a,.36,.91),.39,practical);')
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          totalEmissiveRadiance+=civicFinish.rgb*vec3(.54,.58,.46)*practical;
        `);
    };
  }
  const blocks=[[bellHall,600,400,'Bell hall'],[municipalArchive,548,380,'Municipal archive']];
  for(const [i,[construct,width,depth,name]] of blocks.entries()){
    const [x,gy,w,d]=rows[i];
    const g=masonry(T,materials);construct(g);
    g.finish((geo,material)=>{
      const mesh=art.mesh(geo,material,x,art.floor(x,gy),gy/.58);
      mesh.scale.set(w*.96/width,1,d*.96/depth);mesh.name=name;
    });
  }
}
