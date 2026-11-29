import {workshop} from './workshop-kit.mjs';
import {packArchive} from './archive-batches.mjs';
import {witnessMasonry} from './witness-masonry.mjs';

const D=.58,TAU=Math.PI*2;

export function witnessCloister(T,map,terrain,Loader,ground){
  const survey=terrain.cloister;
  const k=workshop(T),{root,own,mat,group,instance,box,bar}=k;
  root.name='Elite · west witness cloister and chapel';
  if(!survey||map.room||map.regional?.no!==4)return {root,update(){},dispose:k.dispose};
  const W=survey.point(0,0),upper=survey.deckHeight(1100);
  root.position.set(W.x,0,W.y/D);root.scale.x=-1;
  const marble=mat(0xdfd6d8,.07,.69),pale=mat(0xf2e2d4,.09,.53),lilac=mat(0xb9acc3,.07,.72);
  const violetStone=mat(0x817891,.12,.77),base=mat(0x6a6679,.09,.84),dark=mat(0x494453,.06,.82);
  const bronze=mat(0xab824b,.68,.42),gold=mat(0xe0b873,.62,.36),roof=mat(0x615077,.36,.58);
  const plum=mat(0x75578d,.20,.69),ink=mat(0x433a51,.10,.75),wood=mat(0x835f4e,.11,.69);
  const pages=mat(0xe9ceab,.06,.64),lamp=mat(0xffcf90,.17,.37,{emissive:0xffb66b,emissiveIntensity:.67});
  const blueGlass=mat(0x787198,.13,.34,{emissive:0x5c517d,emissiveIntensity:.18});
  const stones=new Set([marble,pale,lilac,violetStone,base]);
  const oct=own(new T.CylinderGeometry(.5,.5,1,8,1,false,Math.PI/8)),diamond=own(new T.OctahedronGeometry(1));
  const wings=[];
  function wing(name,y=0){const w=group(root,0,y,0);w.name=name;wings.push(w);return w;}
  const pave=wing('West witness steps, rail and pietra dura'),arches=wing('Valley arcade foundations'),
    chapel=wing('Chapel loggia and registrar canopy',upper),tower=wing('Bell lantern and manuscript apse',upper);
  function geometry(parent,m,positions){
    const g=own(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.computeVertexNormals();
    const mesh=new T.Mesh(g,m);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  }
  function quad(parent,m,a,b,c,d){geometry(parent,m,[...a,...b,...c,...a,...c,...d]);}
  function section(parent,m,points,z0,z1){
    const loop=T.ShapeUtils.isClockWise(points.map(([x,y])=>new T.Vector2(x,y)))?points.slice().reverse():points;
    const pos=[],end=[z0,z1],verts=end.map(z=>loop.map(([x,h])=>[x,h,z]));
    const indices=T.ShapeUtils.triangulateShape(loop.map(([x,h])=>new T.Vector2(x,h)),[]);
    for(const [i,j,k] of indices)pos.push(...verts[1][i],...verts[1][j],...verts[1][k],...verts[0][k],...verts[0][j],...verts[0][i]);
    for(let i=0;i<loop.length;i++){
      const j=(i+1)%loop.length;
      pos.push(...verts[0][i],...verts[0][j],...verts[1][j],...verts[0][i],...verts[1][j],...verts[1][i]);
    }
    geometry(parent,m,pos);
  }
  function pin(g,m,x,y,z,w,h,d=w){instance(g,oct,m,x,y,z,w,h,d);}
  function profile(g,x,z,rings,facets=8){
    for(let j=1;j<rings.length;j++){
      const [lo,r0]=rings[j-1],[hi,r1,m]=rings[j],p=[];
      for(let i=0;i<facets;i++){
        const a=TAU*(i+.5)/facets,b=TAU*(i+1.5)/facets;
        const corner=(t,r,y)=>[x+r*Math.cos(t),y,z+r*Math.sin(t)];
        const A=corner(a,r0,lo),B=corner(a,r1,hi),C=corner(b,r1,hi),E=corner(b,r0,lo);
        p.push(...A,...B,...C,...A,...C,...E);
        if(j===1)p.push(...A,...E,x,lo,z);
        if(j===rings.length-1)p.push(...B,x,hi,z,...C);
      }
      geometry(g,m,p);
    }
  }
  function spire(g,x,z,y,r,h){
    profile(g,x,z,[[y,r],[y+.075*h,r*1.08,pale],[y+.10*h,r*1.06,gold],[y+.18*h,r*.79,violetStone],
      [y+.66*h,r*.27,roof],[y+.75*h,r*.19,gold],[y+.80*h,r*.22,bronze],[y+h,1,gold]]);
  }
  function column(g,x,z,lo,hi,r){
    const h=hi-lo;
    profile(g,x,z,[[lo,r*1.46],[lo+7,r*1.46,base],[lo+13,r*1.52,pale],[lo+18,r*1.19,bronze],
      [lo+30,r*1.07,marble],[lo+h*.64,r*.85,lilac],[hi-29,r*.87,pale],[hi-24,r*1.05,bronze],
      [hi-15,r*1.42,marble],[hi-7,r*1.56,pale],[hi,r*1.53,gold]]);
    for(let i=0;i<4;i++){
      const a=TAU*i/4;
      pin(g,marble,x+Math.cos(a)*r*.81,(lo+hi-2)/2,z+Math.sin(a)*r*.81,r*.46,h-42);
    }
  }
  // Opposed circular arcs have a real pointed crown. Each arch moulding is
  // a solid extruded fillet, including its inner and outer return surfaces.
  function point(t,side,w,h){
    const c=(h*h-w*w)/(2*w),r=w+c,a=t*Math.atan2(h,c);
    return [side*(r*Math.cos(a)-c),r*Math.sin(a)];
  }
  function ogive(g,m,x,y,z,w,h,band,d,steps=8){
    const pts=[];
    for(const side of [-1,1]){
      const arc=[];
      for(let i=0;i<=steps;i++){
        const p=point(i/steps,side,w,h);arc.push([x+p[0],y+p[1]]);
      }
      for(let i=steps;i>=0;i--){
        const p=point(i/steps,side,w+band,h+band);arc.push([x+p[0],y+p[1]]);
      }
      pts.push(arc);
    }
    for(const curve of pts)section(g,m,curve,z-d,z);
  }
  function ceiling(g,x,y,z0,z1,w,h){
    for(const side of [-1,1])for(let i=0;i<7;i++){
      const a=point(i/7,side,w,h),b=point((i+1)/7,side,w,h);
      const p=[[x+a[0],y+a[1],z0],[x+b[0],y+b[1],z0],[x+b[0],y+b[1],z1],[x+a[0],y+a[1],z1]];
      if(side===1)p.reverse();
      quad(g,i%3?lilac:marble,...p);
    }
  }
  function lancet(g,x,y,z,w,jamb,h,back=true){
    if(back){
      const shape=[[x-w,y],[x+w,y]];
      for(const side of [1,-1])for(let i=0;i<=7;i++){
        const p=point((side===1?i:7-i)/7,side,w,h);shape.push([x+p[0],y+jamb+p[1]]);
      }
      section(g,blueGlass,shape,z-17,z-13);
    }
    ogive(g,pale,x,y+jamb,z,w,h,6,11);
    ogive(g,bronze,x,y+jamb,z+2,w+6,h+6,3,5);
    for(const sign of [-1,1])box(g,pale,x+sign*(w+3),y+jamb/2,z-3,6,jamb,9);
    box(g,gold,x,y-2,z,w*2+20,5,15);
  }
  function lampStand(g,x,y,z,scale){
    pin(g,bronze,x,y+6*scale,z,24*scale,12*scale);
    pin(g,gold,x,y+28*scale,z,7*scale,43*scale);
    pin(g,bronze,x,y+51*scale,z,19*scale,5*scale);
    instance(g,diamond,lamp,x,y+65*scale,z,9*scale,16*scale,9*scale);
    for(const side of [-1,1])bar(g,gold,[x+side*9*scale,y+51*scale,z],[x+side*6*scale,y+78*scale,z],3*scale);
  }
  // The same graded surface serves movement and the sloping marble treads.
  // Horizontal bands follow the grade exactly and never introduce a step lip.
  const surface=(u,v,dy=0)=>[u,survey.deckHeight(u)+dy,v];
  function floorStrip(u0,u1,v0,v1,dy,m){
    quad(pave,m,surface(u0,v0,dy),surface(u0,v1,dy),surface(u1,v1,dy),surface(u1,v0,dy));
  }
  for(const a of survey.areas){
    const xs=a.outline.map(p=>p[0]),zs=a.outline.map(p=>p[1]),l=Math.min(...xs),r=Math.max(...xs),n=Math.min(...zs),s=Math.max(...zs);
    floorStrip(l,r,n,s,.35,marble);
    for(let i=0;i<4;i++){
      const [u,v]=a.outline[i],[u1,v1]=a.outline[(i+1)%4];
      quad(pave,violetStone,surface(u,v,-28),surface(u,v,.3),surface(u1,v1,.3),surface(u1,v1,-28));
      bar(pave,pale,surface(u,v,-8),surface(u1,v1,-8),12,12);
      bar(pave,bronze,surface(u,v,-19),surface(u1,v1,-19),5,6);
    }
    const pitch=a.id==='ramp'?29:79;
    for(let u=l+pitch;u<r-2;u+=pitch)floorStrip(u-.8,u+1,n,s,.9,lilac);
    for(let v=n+67;v<s-3;v+=67)floorStrip(l,r,v-.7,v+.7,.82,lilac);
  }
  for(const [n,s,m] of [[561,647,plum],[557,561,gold],[647,651,gold]]){
    for(const [l,r] of [[126,230],[230,730],[730,915]])floorStrip(l,r,n,s,1.35,m);
  }
  for(let u=165;u<911;u+=71){
    const v=604;
    quad(pave,gold,surface(u-6,v,1.62),surface(u,v+7,1.62),surface(u+6,v,1.62),surface(u,v-7,1.62));
  }
  // Beaded rails stay outside the caps. There are no end bars across the
  // climb; the north foyer and its overlap with the old court remain open.
  function rail(a,b){
    const ground=(i,n)=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n];
    const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/112));
    for(let i=0;i<n;i++){
      const [u,v]=ground(i,n),[x,z]=ground(i+1,n);
      const mid=survey.point((u+x)/2,(v+z)/2);
      if(terrain.galleries.level(mid.x,mid.y,0)!==null)continue;
      for(const [h,w,m] of [[8,10,base],[30,4,bronze],[48,7,gold]])bar(pave,m,surface(u,v,h),surface(x,z,h),w);
      for(const t of [0,.5,1]){
        const px=u+(x-u)*t,pz=v+(z-v)*t,py=survey.deckHeight(px);
        if(t===0&&i>0)continue;
        pin(pave,t===.5?bronze:pale,px,py+23,pz,t===.5?6:13,48);
        if(t!==.5)pin(pave,gold,px,py+51,pz,16,7);
      }
    }
  }
  for(const [a,b] of [[[-114,332],[-114,720]],[[-110,724],[230,724]],[[235,332],[235,496]],
    [[230,493],[730,493]],[[230,719],[730,719]],[[725,283],[725,496]],[[725,717],[725,754]],
    [[730,758],[1355,758]],[[1360,752],[1360,284]],[[730,276],[873,276]]])rail(a,b);

  // Beneath each actual floor, the rib springs from a stepped clustered pier.
  // The lowest plinths extend below the alluvial terrace of the existing ward.
  const toe=terrain.galleries.bottom-153;
  function bearing(u,v,top,r){
    profile(arches,u,v,[[toe,r*2.03],[toe+142,r*1.94,base],[top-635,r*1.03,violetStone],
      [top-598,r*1.15,lilac],[top-582,r*1.14,bronze],[top-285,r*.89,base],
      [top-237,r*1.07,marble],[top-228,r*1.17,bronze],[top-112,r*1.09,lilac],[top-84,r*1.42,pale],
      [top-68,r*1.49,bronze],[top-28,r*1.35,marble]]);
  }
  for(const [u,v,r] of [[-60,673,36],[202,676,34],[494,682,29],[756,696,38],[1040,699,37],
    [1330,695,43],[1319,190,61],[761,327,31],[382,521,27]]){
    bearing(u,v,survey.deckHeight(u),r);
  }
  function viaduct(u0,u1,z){
    const a=survey.deckHeight(u0),b=survey.deckHeight(u1),mid=(u0+u1)/2;
    const r=(u1-u0)/2-27,h=165,w=15,lo=Math.min(a,b)-244;
    const wall=[[u0,lo]];
    for(const side of [-1,1])for(let i=0;i<=9;i++){
      const p=point((side===-1?i:9-i)/9,side,r+w,h+w);
      wall.push([mid+p[0],lo+p[1]]);
    }
    wall.push([u1,lo],[u1,b-14],[u0,a-14]);
    section(arches,violetStone,wall,z-38,z);
    ogive(arches,marble,mid,lo,z+2,r,h,w,42);
    ogive(arches,bronze,mid,lo,z+5,r+w,h+w,4,8);
  }
  for(const [u0,u1,z] of [[-66,204,685],[205,494,678],[494,756,678],[756,1040,710],[1040,1332,710]]){
    viaduct(u0,u1,z);
  }

  // Three deep western bays, seen from the service floor. The principal
  // opening is reserved for the relay's working stained-glass leaf at v333.
  // The clerks' aisles behind the flanks are visible through real lancets.
  box(chapel,base,1078,-7,168,645,26,208);
  box(chapel,pale,1078,8,168,647,9,216);
  box(chapel,lilac,1076,151,76,631,278,23);
  for(const [x,w] of [[844,93],[949,48],[1150,99],[1309,43]]){
    const central=x===1150,z=central?312:273,h=central?214:155,spring=central?213:115;
    ceiling(chapel,x,spring,87,z,w,h);
    ogive(chapel,marble,x,spring,z,w,h,16,40);
    ogive(chapel,gold,x,spring,z+3,w+15,h+15,4,10);
    if(!central){
      for(const sign of [-1,1])lancet(chapel,x+sign*w*.43,44,108,w*.26,61,55);
      ogive(chapel,pale,x,spring,113,w,h,10,24);
      box(chapel,wood,x,48,172,w,9,30);
      for(const sign of [-1,1])box(chapel,ink,x+sign*w*.39,29,173,7,39,19);
      for(let j=0;j<3;j++)box(chapel,j%2?plum:pages,x-15+j*12,55+j%2,169,10,4,13);
    }else{
      box(chapel,ink,x,129,290,205,215,12);
      // A celure sits above the mechanical glass. Both capped wrong-angle
      // bosses attach to genuine stone on either side of the working panel.
      box(chapel,marble,x,232,307,218,23,33);
      box(chapel,gold,x,220,321,207,5,12);
    }
  }
  for(const [x,v,r,h] of [[740,244,20,132],[922,247,16,126],[1008,244,19,163],[1043,255,22,231],
    [1257,253,21,230],[1360,243,19,139]]){
    column(chapel,x,v,9,h,r);
  }
  for(const x of [1010,1284]){
    box(chapel,marble,x,122,326,18,244,14);
    box(chapel,bronze,x,117,330,19,26,6);
    box(chapel,pale,x,4,325,21,8,16);
    box(chapel,gold,x,242,325,21,7,17);
    bar(chapel,marble,[x,230,323],[x,263,275],13);
  }
  function tiles(g,x0,x1,z0,z1,eave,ridge){
    const mid=(x0+x1)/2;
    section(g,ink,[[x0,eave-8],[x1,eave-8],[mid,ridge]],z0,z1);
    for(const side of [-1,1]){
      const x=side<0?x0:x1;
      for(let i=0;i<6;i++){
        const n=z0+(z1-z0)*i/6,s=z0+(z1-z0)*(i+1)/6;
        const p=[[x,eave,n],[x,eave,s],[mid,ridge+2,s],[mid,ridge+2,n]];
        if(side===1)p.reverse();quad(g,i%3?roof:plum,...p);
        bar(g,bronze,[x,eave+1,s],[mid,ridge+2,s],4);
      }
      box(g,gold,x,eave-5,(z0+z1)/2,9,9,z1-z0+8);
    }
    box(g,bronze,mid,ridge+2,(z0+z1)/2,8,7,z1-z0+7);
  }
  tiles(chapel,731,1007,48,276,298,357);
  tiles(chapel,1028,1270,49,290,445,535);
  tiles(chapel,1267,1363,44,258,270,308);
  // Trefoil and rose tracery are open stone and gilt webs on the gable,
  // visibly moulded on both sides. There is no opaque disk in their centre.
  function rosette(g,x,y,z,r){
    const orbit=(m,cx,cy,cz,rx,ry,count,w,turn=0)=>{
      for(let i=0;i<count;i++){
        const p=t=>[cx+rx*Math.cos(t)*Math.cos(turn)-ry*Math.sin(t)*Math.sin(turn),
          cy+rx*Math.cos(t)*Math.sin(turn)+ry*Math.sin(t)*Math.cos(turn),cz];
        bar(g,m,p(i*TAU/count),p((i+1)*TAU/count),w,w);
      }
    };
    orbit(pale,x,y,z,r,r,20,r*.125);orbit(gold,x,y,z+2,r*.89,r*.89,20,r*.053);
    for(let i=0;i<6;i++){
      const a=TAU*i/6;orbit(marble,x+Math.cos(a)*r*.50,y+Math.sin(a)*r*.50,z,r*.32,r*.14,8,r*.075,a);
    }
    orbit(gold,x,y,z+1,r*.19,r*.19,10,r*.055);
  }
  rosette(chapel,1150,401,325,43);rosette(chapel,844,245,279,27);
  for(const x of [1032,1266]){
    spire(chapel,x,254,240,19,x===1032?140:104);
    lampStand(chapel,x,14,257,.87);
  }
  // A separate choir tower rises behind the western landing. Its octagonal
  // lantern shelters an actual bell, with air between each pair of columns.
  const tx=1335,tz=121;
  profile(tower,tx,tz,[[-10,91],[17,90,base],[27,96,pale],[39,85,gold],[202,78,lilac],
    [220,87,marble],[230,90,bronze],[246,77,pale],[358,72,lilac],[373,83,pale],[380,87,gold]]);
  for(let i=0;i<8;i++){
    const a=TAU*i/8+Math.PI/8,x=tx+71*Math.cos(a),z=tz+71*Math.sin(a);
    column(tower,x,z,379,499,8);
    if(i%2===0)spire(tower,x,z,489,12,67);
  }
  profile(tower,tx,tz,[[399,30],[404,32,bronze],[411,32,gold],[439,18,bronze],[448,14,gold]]);
  pin(tower,bronze,tx,476,tz,8,64);
  profile(tower,tx,tz,[[498,84],[513,86,marble],[520,83,gold],[531,76,roof],
    [566,62,plum],[592,51,roof],[630,48,lilac],[638,52,gold]]);
  spire(tower,tx,tz,637,47,157);
  for(const x of [1311,1359])lancet(tower,x,259,tz+72,13,46,33);
  for(const [x,v] of [[752,198],[1042,166],[1249,164]]){
    bar(chapel,marble,[x,71,v],[x+14,248,v-84],24,27);
    pin(chapel,pale,x,33,v,34,66);
  }
  for(const x of [787,982,1319])lampStand(chapel,x,15,229,1.1);
  // The folded royal cloth and embroidered lozenge are 3-D surfaces; their
  // panels hang on solid piers, away from the projection of the restored glass.
  for(const [x,w,h,y,z] of [[1011,45,111,236,273],[1283,43,104,237,273],[851,46,74,301,276]]){
    bar(chapel,bronze,[x-w*.61,y+4,z],[x+w*.61,y+4,z],5);
    for(let i=0;i<5;i++)for(let j=0;j<6;j++){
      const corner=(u,t)=>[x+(u-.5)*w+4*t*t,y-h*t-8*t*(1-Math.abs(2*u-1)),z+4+4*Math.sin(2+u*7+t)*t];
      const pts=[corner(i/5,j/6),corner(i/5,(j+1)/6),corner((i+1)/5,(j+1)/6),corner((i+1)/5,j/6)];
      quad(chapel,i===0||i===4?bronze:plum,...pts);
    }
    const yy=y-h*.37;
    for(const sign of [-1,1]){
      bar(chapel,gold,[x,yy+11,z+9],[x+sign*8,yy,z+9],2);
      bar(chapel,gold,[x+sign*8,yy,z+9],[x,yy-11,z+9],2);
    }
  }
  k.finish();root.updateMatrixWorld(true);
  const masonry=ground?.cloisterStone??own(witnessMasonry(T));
  const parts=new Map([[pave,'paving'],[arches,'foundations'],[chapel,'chapel'],[tower,'tower']]);
  for(const wing of wings){
    packArchive(T,wing,stones,new Set(),own);
    for(const mesh of wing.children){
      mesh.name=wing.name+' · carved finish';
      masonry.apply(mesh,parts.get(wing));
    }
  }
  return {root,ready:masonry.ready,update(){},dispose:k.dispose};
}
