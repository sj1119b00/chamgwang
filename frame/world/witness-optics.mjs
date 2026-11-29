import {workshop} from './workshop-kit.mjs';
import {packArchive} from './archive-batches.mjs';

const glassUrl=new URL('../../assets/campaign/world/elite/witness-glazing.webp',import.meta.url);
const halfPi=Math.PI/2;

export function witnessOptics(T,map,terrain){
  const k=workshop(T),{root,own,group,mat,box,bar,hoop,drum}=k;
  const f=terrain.cloister;
  root.name='Elite · bindery light instruments';
  if(!f||map.regional?.no!==4||map.room)return {root,update(){},dispose:k.dispose};
  const origin=f.point(0,0);
  root.position.set(origin.x,0,origin.y/.58);
  const cream=mat(0xe1d3bd,.08,.62),enamel=mat(0x514158,.24,.37);
  const bronze=mat(0x956b43,.58,.46),brass=mat(0xe2b977,.64,.3),steel=mat(0x535867,.64,.39);
  const lapis=mat(0x5c65aa,.27,.27,{emissive:0x39356d,emissiveIntensity:.37});
  function fixture(id,name){
    const p=f.fixtures[id],a=group(root,-p.u,p.h,p.v);a.name=name;return a;
  }
  const base=fixture('shutter','Bindery solar shutter'),table=fixture('prism','Bindery prism table'),windowFrame=fixture('record','Bindery painted-glass register');
  function solid(parent,g,m){
    const o=new T.Mesh(own(g),m);o.castShadow=o.receiveShadow=true;parent.add(o);return o;
  }
  function turned(parent,m,profile){
    return solid(parent,new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),24),m);
  }
  function colonnette(parent,height,r){
    turned(parent,cream,[[0,r],[4,r],[6,r*.9],[10,r*.94],[13,r*.71],[18,r*.46],[height-16,r*.35],[height-11,r*.49],[height-7,r*.71],[height,r*.68]]);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=Math.cos(a),z=Math.sin(a);
      bar(parent,bronze,[x*r*.47,17,z*r*.47],[x*r*.38,height-15,z*r*.38],2.4,2.4,true);
    }
    drum(parent,brass,0,7,0,r*.95,2.1);drum(parent,brass,0,height-5,0,r*.75,2.7);
  }
  colonnette(base,74,29);colonnette(table,62,34);
  const source=new T.Vector3(base.position.x,base.position.y+107,base.position.z);
  const relay=new T.Vector3(table.position.x,table.position.y+117,table.position.z);
  const forward=relay.clone().sub(source).normalize();
  const head=group(base,0,107,0);head.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),forward);
  for(const side of [-1,1]){
    bar(base,bronze,[side*12,69,0],[side*22,108,0],5,7);
    bar(base,brass,[side*12,77,0],[side*22,91,0],2.4,3);
  }
  drum(head,steel,0,0,-8,18,20,halfPi);drum(head,enamel,0,0,6,15,16,halfPi);
  for(const z of [-19,-13,3,15])hoop(head,brass,0,0,z,z>10?16:19);
  const leafGeo=own(new T.CircleGeometry(14.5,16,-halfPi,Math.PI));
  const doors=[-1,1].map(side=>{
    const leaf=group(head,0,0,16.2);leaf.name=side<0?'West shutter leaf':'East shutter leaf';
    const disc=new T.Mesh(leafGeo,bronze);disc.rotation.z=side<0?Math.PI:0;leaf.add(disc);
    bar(leaf,brass,[0,-14,0],[0,14,0],1.6);return leaf;
  });
  drum(head,lapis,0,0,13.7,13.8,1.8,halfPi);
  turned(table,bronze,[[59,19],[62,31],[66,32],[69,27],[74,26],[76,22]]);
  hoop(table,brass,0,68,0,30,halfPi);
  // Three bearing lines on a flush marble compass use the same headings as the swivel.
  function tessera(inside,outside,from,to,m){
    const tile=solid(table,new T.RingGeometry(inside,outside,Math.max(3,Math.ceil((to-from)*12)),1,from,to-from),m);
    tile.rotation.x=-halfPi;tile.position.y=2.3;tile.castShadow=false;
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    tessera(39,64,a+.018,a+Math.PI/6-.018,i%2?lapis:enamel);
  }
  tessera(64.5,67,0,Math.PI*2,brass);
  for(const heading of f.spec.stops.map(u=>Math.atan2(f.fixtures.prism.u-u,f.fixtures.record.v-f.fixtures.prism.v))){
    const sn=Math.sin(heading),cs=Math.cos(heading);
    bar(table,cream,[sn*25,70,cs*25],[sn*32,70,cs*32],2.4,3);
    bar(table,brass,[sn*40,3,cs*40],[sn*73,3,cs*73],1.8,1.6);
  }
  const rotor=group(table,0,0,0);rotor.name='Bindery rotary crystal fork';
  drum(rotor,enamel,0,77,0,22,8);drum(rotor,brass,0,81,0,20,2.4);
  for(const side of [-1,1]){
    bar(rotor,bronze,[side*13,81,0],[side*23,101,0],5,7);
    bar(rotor,brass,[side*23,101,0],[side*20,124,0],4,5);
    drum(rotor,steel,side*20,117,0,7,7,0,halfPi);
    hoop(rotor,brass,side*23.5,117,0,6,0,halfPi);
  }
  bar(rotor,brass,[0,82,14],[0,74,31],3,4);
  const crown=new T.Shape();crown.moveTo(-14,-8);crown.lineTo(14,-8);crown.lineTo(0,17);crown.closePath();
  const gemGeo=new T.ExtrudeGeometry(crown,{depth:30,bevelEnabled:true,bevelSize:3,bevelThickness:4,bevelSegments:1});
  gemGeo.rotateX(halfPi);gemGeo.translate(0,132,0);
  // The two polished edges catch different colours as the reading face turns.
  const colours=[],normals=gemGeo.attributes.normal,positions=gemGeo.attributes.position,tint=new T.Color();
  for(let i=0;i<normals.count;i++){
    const ny=normals.getY(i),nx=normals.getX(i);
    tint.setHex(ny>.35?0xe8dfff:ny<-.35?0x635389:nx>.35?0x739fda:nx<-.35?0xa38be6:0x7356b8);
    tint.multiplyScalar(.74+.26*Math.min(1,Math.abs(positions.getY(i)-116)/16));
    colours.push(tint.r,tint.g,tint.b);
  }
  gemGeo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  const crystal=mat(0xffffff,.20,.12,{vertexColors:true,emissive:0x4d438a,emissiveIntensity:.34,flatShading:true});
  solid(rotor,gemGeo,crystal);
  for(const y of [99,135])drum(rotor,brass,0,y,0,10,3);
  const outline=new T.Shape();
  outline.moveTo(-87,39);outline.lineTo(87,39);outline.lineTo(87,171);
  outline.quadraticCurveTo(81,188,57,194);outline.quadraticCurveTo(22,198,0,207);
  outline.quadraticCurveTo(-22,198,-57,194);outline.quadraticCurveTo(-81,188,-87,171);outline.closePath();
  const border=outline.getPoints(7);
  for(let i=1;i<border.length;i++){
    const a=border[i-1],b=border[i];
    bar(windowFrame,bronze,[a.x,a.y,0],[b.x,b.y,0],5,5,true);
    bar(windowFrame,brass,[a.x*.978,a.y,2],[b.x*.978,b.y,2],1.8,1.8,true);
  }
  for(const [u,v] of f.spec.jambs){
    const boss=group(windowFrame,f.fixtures.record.u-u,117,v-f.fixtures.record.v+10);
    drum(boss,bronze,0,0,0,10,4,halfPi);hoop(boss,brass,0,0,3,8);
    for(let i=0;i<4;i++){
      const a=(i+.5)*halfPi;bar(boss,brass,[0,0,2.4],[10*Math.cos(a),10*Math.sin(a),3],1.5);
    }
  }
  // A binder's open-book floor inlay marks the oblique reading position.
  // From its spine a standing reader can see both portraits beside their shoulder.
  const reading=f.sites.record;
  const inlay=group(windowFrame,f.fixtures.record.u-reading.u,2.1,reading.v-f.fixtures.record.v);
  inlay.rotation.y=Math.atan2(-inlay.position.x,-inlay.position.z);
  for(const side of [-1,1]){
    const page=group(inlay,side*10,0,0);page.rotation.y=-side*.16;
    box(page,enamel,0,0,0,20,.85,28);
    for(const x of [-10,10])bar(page,brass,[x,.7,-14],[x,.7,14],1.4);
    for(const z of [-14,14])bar(page,brass,[-10,.7,z],[10,.7,z],1.4);
    for(const z of [-7,0,7])bar(page,cream,[-6,.7,z],[6,.7,z],1.1);
  }
  k.finish();root.updateMatrixWorld(true);
  const parts=new Set([base,table,windowFrame,rotor,...doors]),stones=new Set([cream]);
  for(const part of parts)packArchive(T,part,stones,parts,own);

  // The pane sits inside the actual open stone rebate. Keep the pictured ledger at
  // the base and the two faces inside the shoulders of the leaded aperture.
  const glazing=own(new T.ShapeGeometry(outline,12)),pos=glazing.attributes.position,uv=glazing.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,.5+pos.getX(i)/174,(pos.getY(i)-39)/168);
  const exposure={value:0},paint=own(new T.MeshBasicMaterial({color:0xffffff}));
  paint.onBeforeCompile=s=>{
    s.uniforms.witnessExposure=exposure;
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float witnessExposure;')
      .replace('#include <map_fragment>','#include <map_fragment>\nfloat paper=dot(diffuseColor.rgb,vec3(.22,.69,.09));diffuseColor.rgb=mix(vec3(.034,.044,.078)+paper*vec3(.20,.22,.30),diffuseColor.rgb*1.24,witnessExposure);');
  };
  const panel=new T.Mesh(glazing,paint);panel.position.z=1.5;panel.name='Glazed deposition of the two binders';windowFrame.add(panel);
  // Near the sill the lead is sharp. Across the aisle the coloured light spreads,
  // softening to broad patches that let the veining in the marble remain visible.
  const spillMaterial=own(new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
  spillMaterial.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec2 pane=vMapUv;
        vec3 lightColour=texture2D(map,pane,2.+pane.y*2.8).rgb;
        float side=smoothstep(0.,.095,min(pane.x,1.-pane.x));
        float end=smoothstep(0.,.12,pane.y)*(1.-smoothstep(.64,1.,pane.y));
        float energy=dot(lightColour,vec3(.23,.62,.15));
        vec3 dye=lightColour/max(max(lightColour.r,lightColour.g),max(lightColour.b,.04));
        diffuseColor.rgb=mix(dye,vec3(1.,.91,.77),.15)*(.53+.47*energy);
        diffuseColor.a*=side*end*smoothstep(.02,.49,energy);
      #endif
    `);
  };
  const spillShape=own(new T.BufferGeometry());
  spillShape.setAttribute('position',new T.Float32BufferAttribute([-82,2.5,15,82,2.5,15,-183,2.5,214,21,2.5,214],3));
  spillShape.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));
  spillShape.setIndex([0,2,1,1,2,3]);spillShape.computeVertexNormals();
  const spill=new T.Mesh(spillShape,spillMaterial);spill.name='Painted light on the reading aisle';
  spill.userData.ignoreActorDepth=true;windowFrame.add(spill);
  let disposed=false;
  const ready=typeof document==='undefined'?Promise.resolve():new T.TextureLoader().loadAsync(glassUrl.href).then(texture=>{
    if(disposed){texture.dispose();return;}
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;own(texture);
    paint.map=spillMaterial.map=texture;paint.needsUpdate=spillMaterial.needsUpdate=true;
  });
  const rayGeometry=own(new T.CylinderGeometry(1,1,1,8,1,true)),up=new T.Vector3(0,1,0),axis=new T.Vector3();
  function beam(name,color,radius){
    const m=own(new T.MeshBasicMaterial({color,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));
    const b=new T.Mesh(rayGeometry,m);b.name=name;b.userData.ignoreActorDepth=true;root.add(b);
    return (a,z,light)=>{
      b.visible=light>.008;if(!b.visible)return;
      axis.subVectors(z,a);const length=axis.length();
      b.position.copy(a).addScaledVector(axis,.5);b.scale.set(radius,length,radius);
      b.quaternion.setFromUnitVectors(up,axis.divideScalar(length));m.opacity=light;
    };
  }
  const intake=beam('Sun thread from the shutter',0xefc39f,1.6),output=beam('Refracted witness ray',0xb8adff,2);
  const end=new T.Vector3(),mouth=source.clone().addScaledVector(forward,17.5);
  const initial=Math.atan2(f.fixtures.prism.u-f.spec.stops[0],f.fixtures.record.v-f.fixtures.prism.v);
  function update(dt){
    const s=globalThis.PF?.witnessCloister?.forMap(map);
    const aperture=s?.aperture??0,angle=s?.angle??initial;
    doors[0].position.x=-15*aperture;doors[1].position.x=15*aperture;rotor.rotation.y=angle;
    const z=windowFrame.position.z+3.3;
    end.set(relay.x+(z-relay.z)*Math.tan(angle),relay.y,z);
    intake(mouth,relay,.59*aperture);output(relay,end,.74*aperture);
    const target=s?.restored||s?.aligned?1:0;
    exposure.value+=(target-exposure.value)*(1-Math.exp(-6*Math.max(0,dt)));
    spill.visible=exposure.value>.015;spillMaterial.opacity=.51*exposure.value;
    panel.userData.illumination=exposure.value;
  }
  update(0);
  return {root,ready,update,dispose(){disposed=true;k.dispose();}};
}
