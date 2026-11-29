import {workshop} from './workshop-kit.mjs';
import {packArchive} from './archive-batches.mjs';

// The fixed ceramic envelope is open between the glazed inspection panes.
// Both relay towers mount the same source meshes; only their vane shafts turn.
export function relayEmitterKit(T){
  const k=workshop(T),{root,group,mat,own,bar,drum}=k,full=2*Math.PI;
  const casing=group(root,0,0,0),rotor=group(root,0,0,0);
  casing.name='Insulated relay lamp housing';rotor.name='Powered induction vane shaft';
  const ferrite=mat(0x303654,.58,.48),ceramic=mat(0xc3cfca,.10,.32);
  const brass=mat(0xce9764,.68,.38),steel=mat(0x6c8593,.74,.31);
  const luminous=(color,intensity)=>mat(color,.13,.34,{emissive:color,emissiveIntensity:intensity});
  const ice=luminous(0x49d6f4,.85),violet=luminous(0x9d70df,.79),arc=luminous(0xffd8a2,.92);
  const windowMaterial=own(new T.MeshPhysicalMaterial({color:0x81bfcf,metalness:.18,roughness:.18,
    transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide}));
  windowMaterial.forceSinglePass=true;
  // Flared collars carry the six external stays and frame the transparent body.
  const collar=(parent,m,profile)=>{
    const g=own(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),12));
    const mesh=new T.Mesh(g,m);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
  };
  collar(casing,ferrite,[[10,-66],[11,-60],[25,-53],[34,-45],[34,-41],[25,-40]]);
  collar(casing,ceramic,[[18,-57],[23,-52],[29,-50],[31,-47],[22,-46]]);
  collar(casing,brass,[[25,-51],[29,-50],[30,-48],[28,-47]]);
  collar(casing,steel,[[32,37],[35,40],[34,45],[24,48],[17,53],[7,57]]);
  collar(casing,ceramic,[[24,48],[21,53],[16,56],[7,56]]);
  drum(casing,brass,0,58,0,6,11);
  // Stepped insulated feedthroughs lead into a hot pin across a genuine gap.
  for(const side of [-1,1]){
    drum(casing,brass,0,side*25,0,9,29);
    for(let j=0;j<3;j++)drum(casing,ceramic,0,side*(22+j*7),0,13-j,3.7);
    collar(casing,brass,side===1?[[3,5],[7,13],[11,18]]:[[11,-18],[7,-13],[3,-5]]);
    drum(casing,arc,0,side*6,0,3,4);
  }
  const panes=[];
  const pt=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  for(let i=0;i<6;i++){
    const a=(i+.5)*full/6;
    const base=pt(a,31,-44),waist=pt(a,53,1),cap=pt(a,31,42);
    bar(casing,steel,base,waist,5,6);bar(casing,steel,waist,cap,5,6);
    bar(casing,i%3===0?violet:ice,pt(a,48,-10),pt(a,53,1),2.9);
    bar(casing,i%3===0?violet:ice,pt(a,53,1),pt(a,48,11),2.9);
    const b=a+.16,c=a+full/6-.16;
    for(const [[r0,y0],[r1,y1]] of [[[26,-39],[47,1]],[[47,1],[27,38]]]){
      const p=[pt(b,r0,y0),pt(b,r1,y1),pt(c,r1,y1),pt(c,r0,y0)];
      for(const q of [0,1,2,0,2,3])panes.push(...p[q]);
    }
  }
  for(let i=0;i<3;i++){
    const a=i*full/3,b=a+.84;
    const A=pt(a,16,-23),B=pt(a+.28,29,-6),C=pt(b,31,14),E=pt(b+.11,19,25);
    bar(rotor,brass,A,B,7,5);bar(rotor,i===1?violet:ice,B,C,6,4);bar(rotor,steel,C,E,6,4);
  }
  drum(rotor,ferrite,0,-25,0,20,5);drum(rotor,brass,0,26,0,21,4);
  k.finish();root.updateMatrixWorld(true);
  for(const g of [casing,rotor])packArchive(T,g,new Set(),new Set(),own);
  const geo=own(new T.BufferGeometry());geo.setAttribute('position',new T.Float32BufferAttribute(panes,3));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  const windows=new T.Mesh(geo,windowMaterial);windows.name='Six smoked glass inspection panes';casing.add(windows);
  return {mount(parent){
    const model=root.clone(true);parent.add(model);return model.getObjectByName(rotor.name);
  },dispose:k.dispose};
}
