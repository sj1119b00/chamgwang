// Effect library: data only. Each effect is a list of parts; engine/effects.js explains how they are played.
// A part:  kind  dot (soft glow) | spark (streak along its flight) | ring | smoke | flare (four-point star)
//          blend add (light, the default) | alpha (smoke, dust: covers what is behind it)
//          count how many, life seconds, speed game units per second, size [start,end] in game units
//          fly   out (over the ground, the default) | up (a cone upward) | aim (along the caller's heading)
//          spread cone or fan angle in degrees, rise how much it also climbs, radius ring it starts on, height above the spot
//          gravity pull down, drag how fast it slows, stretch how much a spark lengthens with speed, delay seconds
//          color [start,end], alpha/fade start and end opacity, recolor:false keeps its colour when the caller gives one
// Every number may be a range [min,max]. light adds a short flash on the ground through the existing light system.
(function(){
'use strict';
const define=window.ENG.fx.define;
// a blow landing on a body
define('hit',{light:{r:260,a:.55,life:.1},parts:[
  {kind:'flare',count:1,life:.13,size:[[70,90],[150,190]],color:['#ffffff','#ffffff'],alpha:.95,recolor:false},
  {kind:'dot',count:1,life:.2,size:[90,170],alpha:.55},
  {kind:'spark',count:[9,14],life:[.18,.34],speed:[520,1250],fly:'aim',spread:150,rise:.9,gravity:1500,drag:2.4,size:[[12,20],[3,5]],stretch:1.5,color:['#ffffff','#ffd9a0'],alpha:1},
  {kind:'ring',count:1,life:.22,size:[30,[150,190]],alpha:.5}
]});
// a heavier blow: more of everything, with dust thrown off the floor
define('hit-heavy',{light:{r:420,a:.8,life:.14},parts:[
  {kind:'flare',count:1,life:.16,size:[[110,130],[240,300]],color:['#ffffff','#ffffff'],alpha:1,recolor:false},
  {kind:'dot',count:2,life:.26,size:[140,260],alpha:.6},
  {kind:'spark',count:[20,28],life:[.22,.5],speed:[650,1700],fly:'aim',spread:200,rise:1.1,gravity:1700,drag:2.2,size:[[14,24],[3,6]],stretch:1.7,color:['#ffffff','#ffc680'],alpha:1},
  {kind:'ring',count:2,life:[.24,.34],size:[40,[230,300]],alpha:.55,delay:[0,.05]},
  {kind:'smoke',blend:'alpha',count:[5,7],life:[.5,.9],speed:[90,260],radius:[10,60],rise:.5,drag:2.6,size:[[50,80],[130,190]],color:['#7d7468','#4c463f'],alpha:.42,recolor:false}
]});
// an enemy going down: embers rise where it stood
define('fall',{light:{r:340,a:.5,life:.18},parts:[
  {kind:'dot',count:1,life:.34,height:60,size:[160,60],alpha:.5},
  {kind:'spark',count:[14,20],life:[.5,1.05],speed:[120,520],fly:'up',spread:120,height:[10,120],radius:[0,40],gravity:-260,drag:1.6,size:[[9,15],[2,3]],stretch:.6,color:['#ffffff','#ffb060'],alpha:.95},
  {kind:'dot',count:[8,12],life:[.6,1.2],speed:[40,160],fly:'up',spread:160,height:[20,140],radius:[0,50],gravity:-180,drag:1.2,size:[[10,18],[2,4]],alpha:.8},
  {kind:'smoke',blend:'alpha',count:[3,5],life:[.7,1.1],speed:[40,120],radius:[0,40],rise:.9,drag:1.8,size:[[60,90],[150,200]],color:['#5d5a66','#33313a'],alpha:.36,recolor:false}
]});
// dust kicked up by a dash or a landing
define('dust',{parts:[
  {kind:'smoke',blend:'alpha',count:[6,9],life:[.45,.8],speed:[120,340],fly:'aim',spread:120,rise:.35,drag:3,size:[[40,60],[110,160]],color:['#8a8172','#5a5449'],alpha:.4,recolor:false}
]});
})();
