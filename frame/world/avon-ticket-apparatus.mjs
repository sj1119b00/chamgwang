import {workshop} from './workshop-kit.mjs';
import {packArchive} from './archive-batches.mjs';

// Both machines are local to the civic district root. They sit on different
// walkable floors, and the printed ticket follows the same state as the train.
export function avonTicketApparatus(T,map,terrain){
  const k=workshop(T),{root,group,box,bar,mat,drum,own}=k;
  const spec=map.regional?.design.lastService,o=terrain.origin;
  root.name='Avon / evacuation ticket drawer and validator';
  if(!spec)return {root,update(){},dispose:k.dispose};
  const iron=mat(0x353637,.54,.71),brass=mat(0xb59a65,.65,.43),wear=mat(0xbac3b5,.62,.40);
  const cast=mat(0x3b5750,.46,.65),oak=mat(0x67523f,.07,.79),dark=mat(0x222928,.29,.64);
  const paper=mat(0xd4bc86,.02,.83),ink=mat(0x52473e,.13,.73);
  const milk=mat(0xe4be82,.16,.45,{emissive:0xffb868,emissiveIntensity:.47});
  const drawer=group(root,spec.drawerBody[0],terrain.height(o.x+spec.drawerBody[0],o.y+spec.drawerBody[1]),spec.drawerBody[1]/.58);
  const punch=group(root,spec.pressBody[0],0,spec.pressBody[1]/.58);
  drawer.name='Ticket master / municipal card index';
  punch.name='Bay 03 / cast iron hand punch';
  const tray=group(drawer,0,57,7),blank=group(tray,0,0,0);
  tray.name='Sliding ticket drawer';blank.name='Blank evacuation ticket';
  box(drawer,iron,0,3,0,43,6,29);
  box(drawer,cast,0,39,-2,38,66,24);
  for(const x of [-19,19])box(drawer,brass,x,39,10,2,65,3);
  for(const y of [23,40]){
    box(drawer,oak,0,y,11,32,14,4);box(drawer,brass,0,y+1,14,13,4,2);
    box(drawer,dark,0,y+1,15.5,8,1.7,1);
  }
  box(drawer,dark,0,59,10,32,15,3);
  box(tray,oak,0,-1,1,31,3,22);box(tray,brass,0,2,12,32,9,2.4);
  box(tray,iron,0,3,13.5,13,2.5,1.5);
  box(blank,paper,0,2,5,24,1.1,12);box(blank,ink,6,2.65,5,.9,.15,10);
  box(blank,ink,-3,2.65,4,9,.15,1);
  box(drawer,oak,0,75,0,43,7,29);box(drawer,brass,0,72,0,43,1.7,30);
  box(drawer,iron,0,86,-9,30,19,3);
  box(drawer,paper,0,86,-6.9,24,13,1.1);box(drawer,ink,-1,88,-6,16,1.4,.4);
  box(drawer,ink,-2,84.8,-6,10,1.1,.4);box(drawer,milk,-16,77,8,4,2.6,4);

  // Four cast feet, a tapered neck and two cheeks physically capture the
  // horizontal pawl. The handle pivots on the same axle that drives the die.
  box(punch,iron,0,3,0,34,6,28);
  drum(punch,cast,0,19,0,12,28);drum(punch,brass,0,33,0,13.5,4);
  box(punch,cast,0,53,0,23,38,19);
  box(punch,iron,0,73,0,34,7,28);box(punch,wear,-3,77,0,24,2.5,23);
  box(punch,cast,8,89,-5,12,30,16);
  bar(punch,cast,[10,99,-5],[-3,109,-5],11,13);
  bar(punch,cast,[-3,109,-5],[-10,103,-5],10,13);
  drum(punch,brass,-9,99,-5,4.3,10);
  const carrier=group(punch,-9,96,-5);
  carrier.name='Travelling impression die';
  drum(carrier,wear,0,-3,0,2.9,11);
  box(carrier,iron,0,-10,0,11,4,9);
  for(const z of [-3,3])box(carrier,brass,0,-12,z,8,1.5,1);
  const handle=group(punch,7,98,3);
  handle.name='Operating handle / cam axle';
  drum(punch,brass,7,98,3,6.6,7,Math.PI/2);
  bar(handle,brass,[0,0,2],[-19,23,2],4,4);
  bar(handle,wear,[-19,23,2],[-23,26,2],3.7,3.7);
  box(handle,oak,-24,27,4,7,7,14);
  const ticket=group(punch,-8,78.6,2);
  ticket.name='Ticket retained by the punch';
  box(ticket,paper,0,0,0,15,1,19);box(ticket,ink,-3,.7,3,5,.3,1.5);
  box(ticket,ink,3,.7,0,.9,.3,16);
  const indicator=group(punch,0,78,10);
  indicator.name='Punch seated / ticket ready';
  box(indicator,milk,10,2,0,7,4.5,3);
  const anchors=[drawer,punch,tray,blank,carrier,handle,ticket,indicator];
  k.finish();root.updateMatrixWorld(true);
  const excluded=new Set(anchors);
  for(const g of anchors)packArchive(T,g,new Set(),excluded,own);
  let seated=false;
  function update(){
    const s=globalThis.PF?.avonLastService?.forMap(map);
    // The survey is installed by field.begin, independently of model loading.
    if(!seated){
      const px=o.x+spec.pressBody[0],py=o.y+spec.pressBody[1];
      const y=map.walkSurface?.deckHeightAt?.(px,py);
      if(Number.isFinite(y)){punch.position.y=y;seated=true;}
    }
    punch.visible=seated;
    tray.position.z=s?.restored&&s.stage===0?18:7;
    blank.visible=!!s?.restored&&s.stage===0;
    const stroke=s?.stroke??0,stamping=s?.stage===3?Math.sin(Math.PI*s.stamp):0;
    handle.rotation.z=.78*Math.sin(Math.PI*stroke)-.26*stroke+1.26*stamping;
    carrier.position.y=96-3*Math.sin(Math.PI*stroke)-6.8*stamping;
    ticket.visible=(s?.stage??0)>=2;ticket.position.z=2+(1-stroke)*5+stamping;
    indicator.visible=!!s&&(s.canValidate||s.stage===3);
  }
  update();
  return {root,update,dispose(){k.dispose();root.removeFromParent();}};
}
