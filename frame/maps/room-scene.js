(function(){
'use strict';
const DEPTH=.58,UP=Math.sqrt(1-DEPTH*DEPTH),CELL=100,Y=CELL*DEPTH;
const sat=n=>Math.max(0,Math.min(1,n)),ease=n=>{const x=sat(n);return x*x*(3-2*x);};
function create(room){
  const def=room.worldScene;if(!def?.biome)return null;
  const origin={x:0,y:0},bounds={l:0,t:0,r:room.w,b:room.h},cache=new Map();
  const [gx,gy]=def.grade||[0,0];
  function vertex(i,j){
    const key=i+':'+j;if(cache.has(key))return cache.get(key);
    const x=i*CELL,y=j*Y;let h=gx*x+gy*y;
    for(const [cx,cy,rx,ry,rise] of def.terraces||[]){
      const d=Math.max(Math.abs((x-cx)/rx),Math.abs((y-cy)/ry));h+=rise*(1-ease((d-.72)/.64));
    }
    for(const [cx,cy,rx,ry,bed] of def.basins||[]){
      const bank=Math.min(rx-Math.abs(x-cx),ry-Math.abs(y-cy));
      h+=(bed-h)*ease(bank/105);
    }
    cache.set(key,h);return h;
  }
  function height(x,y){
    const i=Math.floor(x/CELL),j=Math.floor(y/Y),u=x/CELL-i,v=y/Y-j,b=vertex(i+1,j),c=vertex(i,j+1);
    if(u+v<=1){const a=vertex(i,j);return a+u*(b-a)+v*(c-a);}
    const d=vertex(i+1,j+1);return d+(1-u)*(c-d)+(1-v)*(b-d);
  }
  function sample(x,y){
    let road=0;
    for(const [ax,ay,bx,by,width] of room.streets||[]){
      const dx=bx-ax,dz=(by-ay)/DEPTH,xx=x-ax,zz=(y-ay)/DEPTH;
      const t=sat((xx*dx+zz*dz)/(dx*dx+dz*dz||1)),r=Math.hypot(xx-dx*t,zz-dz*t);
      road=Math.max(road,1-ease((r-width*.39)/Math.max(30,width*.28)));
    }
    return {height:height(x,y),road,rock:0,sand:1-road};
  }
  return {room,regional:{no:room.no,design:def,sites:room.sites||{O:origin}},terrain:{origin,bounds,height,sample},terrainVisible:false};
}
const api={create,DEPTH,UP};
if(typeof window!=='undefined')window.PF.roomScene=api;
if(typeof module!=='undefined')module.exports=api;
})();
