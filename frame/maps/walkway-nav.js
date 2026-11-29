// A narrow diagonal catwalk may fall entirely between two rows of the regional
// navigation grid. Add its surveyed centre line without changing movement physics.
(function(){
'use strict';
const D=.58,range=440,distance=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)/D);
function build(spans){
  const nodes=[],atPoint=new Map(),cache=new Map();
  const add=(x,y,h)=>{
    const key=[Math.round(x*100),Math.round(y*100),Math.round(h*100)].join(',');
    if(atPoint.has(key))return;
    atPoint.set(key,nodes.length);nodes.push({x,y,h,index:nodes.length,near:[]});
  };
  for(const s of spans){
    const count=Math.ceil(s.length/195);
    for(let i=0;i<=count;i++){
      const t=i/count;
      add(s.a.x+s.ux*t*s.length,s.a.y+s.uz*t*s.length*D,s.height(t));
    }
  }
  for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
    const a=nodes[i],b=nodes[j],len=distance(a,b);
    if(len>range||Math.abs(a.h-b.h)>len*.77+5)continue;
    a.near.push({node:b,len});b.near.push({node:a,len});
  }
  function path(start,goal,r,api){
    const nearStart=nodes.filter(n=>distance(n,start)<=range),nearGoal=nodes.filter(n=>distance(n,goal)<=range);
    if(!nearStart.length||!nearGoal.length)return null;
    let memo=cache.get(r);
    if(!memo){
      if(cache.size>=12)cache.delete(cache.keys().next().value);
      memo=new Map();cache.set(r,memo);
    }
    const onFloor=n=>Math.abs(api.height(n.x,n.y)-n.h)<10;
    const legal=(a,b)=>!api.resolve(a.x,a.y,b.x,b.y,r).blocked;
    function edge(a,b){
      const key=a.index*nodes.length+b.index;
      if(!memo.has(key))memo.set(key,onFloor(b)&&legal(a,b));
      return memo.get(key);
    }
    const frontier=[],previous=new Map(),cost=new Map(),exits=new Set(nearGoal);
    function visit(node,g,parent){
      if(g>=(cost.get(node)??Infinity))return;
      cost.set(node,g);previous.set(node,parent);frontier.push({node,g,f:g+distance(node,goal)});
    }
    for(const n of nearStart)if(onFloor(n)&&legal(start,n))visit(n,distance(start,n),null);
    while(frontier.length){
      frontier.sort((a,b)=>b.f-a.f);
      const {node,g}=frontier.pop();if(cost.get(node)!==g)continue;
      if(exits.has(node)&&legal(node,goal)){
        const result=[goal];for(let n=node;n;n=previous.get(n))result.push({x:n.x,y:n.y});
        return result.reverse();
      }
      for(const next of node.near){
        if(g+next.len<(cost.get(next.node)??Infinity)&&edge(node,next.node))visit(next.node,g+next.len,node);
      }
    }
    return null;
  }
  return {path,clear:()=>cache.clear()};
}
const api={build};
if(typeof window!=='undefined')window.PF.walkwayNav=api;
if(typeof module!=='undefined')module.exports=api;
})();
