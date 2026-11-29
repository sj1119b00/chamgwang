// Upper-yard induction cradle, geophone, steel fork and the buried time clock.
// Local positions follow the same survey controls as the walking simulation.
export function mineGuideArt(T,spec,drone,kit){
  const {root,site,batch,build,box,strut,cylinder,v,colors:C,own}=kit;
  const stations={},lights=[];
  function station(id,name){
    const g=new T.Group();g.name=name;g.position.copy(site(spec.sites[id]));root.add(g);stations[id]=g;return g;
  }
  function lamp(g,x,y,z,id){
    const mat=own(new T.MeshStandardMaterial({color:0xd6f7da,emissive:id==='single'?0xffa343:0x4ef0cc,emissiveIntensity:.08,roughness:.26}));
    const shell=batch();cylinder(shell,x,y,z,7,17,C.ivory);build(shell,g,mat);lights.push({id,mat});
  }
  const base=station('dispatch','Upper yard mapper inductive cradle'),dock=batch();
  for(const x of [-60,60]){
    box(dock,x,9,0,21,16,112,C.yellow);box(dock,x,19,0,12,6,88,C.edge);
    strut(dock,v(x,13,-35),v(x*.68,60,-27),6,6,C.blue);
    box(dock,x*.68,61,-27,17,8,26,C.yellow);
  }
  box(dock,0,8,0,118,10,78,C.iron);for(let x=-36;x<=36;x+=12)box(dock,x,15,0,6,3,60,C.bolts);
  box(dock,-56,64,-47,15,104,16,C.iron);box(dock,-56,105,-47,22,9,23,C.yellow);build(dock,base);
  lamp(base,-56,119,-47,'dispatch');
  const post=station('post','Contact geophone and graduated seismograph'),tripod=batch();
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3,x=Math.cos(a)*42,z=Math.sin(a)*42;
    strut(tripod,v(x,3,z),v(x*.18,93,z*.18),6,6,C.yellow);cylinder(tripod,x,3,z,12,6,C.iron);
  }
  cylinder(tripod,0,43,0,13,62,C.blue);cylinder(tripod,0,10,0,7,18,C.edge);
  box(tripod,0,100,0,58,22,35,C.ivory);box(tripod,0,101,19,48,13,3,C.shadow);
  const [px,py]=spec.sites.post,[hx,hy]=spec.hover?.post||[0,0],head=site([px+hx,py+hy]).sub(post.position);
  strut(tripod,v(0,8,0),v(head.x,head.y+4,head.z),2,2,C.shadow,true);
  cylinder(tripod,head.x,head.y+2,head.z,16,4,C.edge);
  cylinder(tripod,head.x,head.y+5,head.z,8,4,C.yellow);
  for(const x of [-15,-7,1,9,17])box(tripod,x,102,22,2,8,2,C.edge);
  build(tripod,post);lamp(post,23,117,0,'post');
  const fork=station('fork','Shift signal pipe junction'),junction=batch();
  const center=site(spec.sites.fork);
  for(const [id,ribs] of [['single',1],['double',2]]){
    const g=station(id,ribs===1?'One-rib drain':'Two-rib rescue signal conduit'),valve=batch();
    const endpoint=g.position.clone().sub(center);
    strut(junction,v(0,7,0),v(endpoint.x,endpoint.y+9,endpoint.z),7,7,C.rust,true);
    cylinder(valve,0,22,0,19,43,C.blue);cylinder(valve,0,44,0,24,7,C.edge);
    box(valve,0,60,0,69,21,34,C.iron);box(valve,0,73,0,62,5,31,C.yellow);
    for(let i=0;i<ribs;i++){const x=(i-(ribs-1)*.5)*21;box(valve,x,84,0,7,17,35,C.ivory);}
    build(valve,g);lamp(g,28,88,-6,id);
  }
  cylinder(junction,0,13,0,32,20,C.iron);cylinder(junction,0,25,0,21,7,C.yellow);build(junction,fork);
  const clock=station('clock','Buried crew time clock'),housing=batch();
  box(housing,0,4,12,134,8,100,C.rust);box(housing,0,10,10,112,7,85,C.shadow);
  for(const sign of [-1,1]){
    box(housing,sign*56,26,0,12,45,79,C.iron);strut(housing,v(sign*55,13,-28),v(sign*74,109,-27),6,6,C.yellow);
  }
  strut(housing,v(-74,109,-27),v(74,109,-27),8,9,C.iron);
  cylinder(housing,0,104,-27,14,31,C.edge,Math.PI/2);build(housing,clock);
  const drawer=new T.Group();drawer.name='Lifting timecard rack';clock.add(drawer);
  const cards=batch();box(cards,0,37,0,81,66,45,C.blue);box(cards,0,54,24,69,24,4,C.shadow);
  for(let i=0;i<5;i++)box(cards,-24+i*12,66,26,10,21+(i%2)*5,4,C.ivory);
  cylinder(cards,0,29,25,15,6,C.edge,Math.PI/2);cylinder(cards,0,29,29,12,3,C.ivory,Math.PI/2);
  strut(cards,v(0,29,32),v(-5,33,32),2.2,2.2,C.shadow);strut(cards,v(0,29,32),v(1,39,32),1.5,1.5,C.red);
  box(cards,0,15,25,53,8,11,C.yellow);build(cards,drawer);lamp(clock,65,97,-29,'clock');
  const probe=new T.Group();probe.name='Retractable contact stylus';drone.add(probe);const pin=batch();
  cylinder(pin,0,-46,0,2,73,C.edge);cylinder(pin,0,-82,0,7,7,C.yellow);build(pin,probe);
  function update(s){
    const active=!!s?.enabled,scan=active&&s.stage===1&&s.scan>=0,winch=active&&s.stage===3&&s.arrived;
    const fraction=active?s.dug:0;drawer.position.y=-68+fraction*77;
    probe.visible=scan||winch;probe.scale.y=scan?.2+.8*Math.min(1,s.scan*3):.22+.78*(1-fraction);
    const t=(s?.clock||0)%2.65;
    for(const {id,mat} of lights){
      let power=.08;
      if(active&&id==='dispatch'&&s.stage===0)power=1.05+.65*Math.sin(t*3.3);
      if(active&&id==='post'&&s.stage===1){const p=s.scan;power=scan&&((p>=.42&&p<.68)||(p>=1.05&&p<1.31))?3.1:.48;}
      if(active&&s.stage===2&&(id==='single'||id==='double'))power=t<.24||id==='double'&&t>.61&&t<.85?2.9:.17;
      if(active&&id==='clock'&&s.stage>=3)power=.2+fraction*1.55;
      mat.emissiveIntensity=power;
    }
  }
  return {update};
}
