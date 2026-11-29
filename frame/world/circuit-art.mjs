import {workshop} from './workshop-kit.mjs';
export function createCircuitArt(T,map,terrain){
  const kit=workshop(T),{root,mat,group,box,drum,hoop,bar}=kit,D=.58;
  root.name='Phase interlock and archive';
  const cfg=map.regional.design.service,o=terrain.origin;
  const point=([x,y])=>[o.x+x,terrain.height(x+o.x,y+o.y),(y+o.y)/D];
  const steel=mat(0x6d7d83,.78),black=mat(0x192a32),ivory=mat(0xa8b1ac),brass=mat(0xc79e5c,.7);
  const lit=(c)=>mat(c,.16,.32,{emissive:c,emissiveIntensity:1.15});
  const colors=[lit(0x5edaf8),lit(0xf3bc69),lit(0xa19ef4)],red=lit(0xfa584e);
  const housing=p=>group(root,...point(p));
  const a=housing(cfg.sites.feeder),b=housing(cfg.sites.selector),c=housing(cfg.sites.vault);
  for(const body of [a,b,c]){
    box(body,black,0,7,0,170,14,132);box(body,steel,0,52,-5,140,80,100);
    for(const x of [-64,64])box(body,brass,x,47,55,6,74,6);
    for(let i=0;i<5;i++)box(body,black,-30+i*15,55,48,8,45,8);
  }
  const wheel=group(b,0,124,0);
  hoop(wheel,brass,0,0,0,59,.6);hoop(wheel,steel,0,0,0,44,.6);
  for(let i=0;i<3;i++){
    const x=(i-1)*53;drum(a,ivory,x,115,-8,18,63);
    for(let j=0;j<5;j++)drum(a,steel,x,91+j*10,-8,22,3);
    drum(a,colors[i],x,150,-8,12,8);
    const angle=i*2*Math.PI/3;
    bar(wheel,colors[i],[0,0,0],[Math.cos(angle)*50,Math.sin(angle)*42,Math.sin(angle)*26],7);
  }
  const door=housing(cfg.gate),shutter=group(door),s=cfg.sites;
  for(const signed of [-1,1]){
    box(door,black,signed*135,128,0,42,256,55);
    box(door,steel,signed*135,132,13,22,249,46);
    for(let i=0;i<5;i++)box(door,brass,signed*134,24+42*i,35,33,8,8);
  }
  box(door,steel,0,245,0,300,29,60);box(door,colors[0],0,243,32,177,8,4);
  for(let i=0;i<10;i++)box(shutter,i%2?steel:black,0,12+i*22,0,245,23,23);
  for(let i=0;i<3;i++)drum(c,colors[i],(i-1)*28,102,14,8,13);
  const [p,q]=cfg.beam.map(point),beam=group(root);
  for(const r of [p,q]){
    const post=group(root,...r);drum(post,black,0,60,0,24,120);drum(post,steel,0,8,0,39,15);
    for(const y of [38,77,116])drum(post,red,0,y,0,25,7);
  }
  for(const y of [38,77,116])bar(beam,red,[p[0],p[1]+y,p[2]],[q[0],q[1]+y,q[2]],3.6,3.6,true);
  const way=[s.feeder,[-720,-575],[-850,-710],s.selector,[-1350,-805],cfg.gate,s.vault].map(point);
  for(let i=1;i<way.length;i++)for(let strand=0;strand<3;strand++){
    const offset=strand*8-8,p=way[i-1],q=way[i];
    bar(root,strand===1?brass:black,[p[0]+offset,p[1]+7,p[2]],[q[0]+offset,q[1]+7,q[2]],6,6,true);
  }
  kit.finish();let doorOpen=0;
  return {root,dispose:kit.dispose,update(dt,time){
    const state=window.PF.controlCircuit?.stateFor(map);if(!state)return;
    wheel.rotation.z=state.stage===1?state.clock*(2*Math.PI/2.85):time*.18;
    colors.forEach((m,i)=>{m.emissiveIntensity=state.stage===1&&PF.serviceMachines.channel(state)===i?3.2:.38;});
    const open=state.stage>1?(state.transfer?1-state.transfer/1.6:1):0;doorOpen+=(open-doorOpen)*Math.min(1,dt*6);
    shutter.position.y=doorOpen*219;shutter.scale.y=1-doorOpen*.94;
    const on=PF.serviceMachines.liveLaser(state);
    beam.visible=state.stage<2&&(on||state.clock%4.2>2.6&&Math.sin(time*20)>.15);
    red.emissiveIntensity=on?3.1:.6;
  }};
}
