// Cutscene data: numbers and words only. engine/cutscene.js explains every step.
// Positions [dx,dy] are game units from where the hero stands when the scene starts (y grows toward the viewer).
// A scene defined here under a story id (ep1.intro, ep3.ending, ...) replaces the one the story director makes from that scene's cuts.
(function(){
'use strict';
// ---- effects made for scenes: bigger and longer than the combat ones (engine/effects-library.js explains a part)
const fx=window.ENG.fx.define;
// an explosion down the road: a white core, a burst of sparks, rings racing out, a column of smoke and embers rising after
fx('cine-blast',{light:{r:900,a:1,life:.35},parts:[
  {kind:'flare',count:1,life:.32,height:40,size:[[200,260],[620,760]],color:['#ffffff','#ffffff'],alpha:1,recolor:false},
  {kind:'dot',count:3,life:[.5,.8],height:50,size:[[300,420],[100,160]],alpha:.7},
  {kind:'spark',count:[50,70],life:[.5,1.1],speed:[900,2400],rise:1.4,gravity:1600,drag:1.6,size:[[16,28],[4,8]],stretch:1.8,color:['#ffffff','#ffb060'],alpha:1},
  {kind:'ring',count:3,life:[.5,.9],size:[80,[900,1300]],alpha:.55,delay:[0,.12]},
  {kind:'smoke',blend:'alpha',count:[14,18],life:[1.4,2.4],speed:[120,420],radius:[20,160],rise:.9,drag:1.6,size:[[120,180],[320,460]],color:['#5a4a40','#2a2420'],alpha:.5,recolor:false},
  {kind:'spark',count:[30,40],life:[1.2,2.2],speed:[300,900],fly:'up',spread:70,gravity:300,drag:1,size:[[8,12],[2,3]],stretch:.8,color:['#ffd08a','#ff5a1a'],alpha:1,delay:[.05,.3],recolor:false}
]});
// a column of light standing on a spot
fx('cine-pillar',{light:{r:700,a:.9,life:.6},parts:[
  {kind:'dot',count:[40,60],life:[.6,1.1],speed:[700,1600],fly:'up',spread:8,radius:[0,60],drag:.6,size:[[90,140],[30,50]],alpha:.5},
  {kind:'spark',count:[40,60],life:[.5,1],speed:[900,2200],fly:'up',spread:14,radius:[0,80],size:[[10,16],[3,5]],stretch:2,color:['#ffffff','#ffffff'],alpha:1},
  {kind:'flare',count:1,life:.5,height:[20,30],size:[[160,200],[520,640]],color:['#ffffff','#ffffff'],alpha:.95,recolor:false},
  {kind:'ring',count:2,life:[.6,1],size:[60,[600,820]],alpha:.6,delay:[0,.15]},
  {kind:'dot',count:30,life:[1.6,2.6],speed:[80,240],fly:'up',spread:60,radius:[40,260],size:[[14,22],[4,6]],alpha:.8,delay:[.1,.6]}
]});
// rings on the ground, one after another, with dust thrown off
fx('cine-shock',{light:{r:600,a:.7,life:.3},parts:[
  {kind:'flare',count:1,life:.25,height:20,size:[[140,180],[420,520]],color:['#ffffff','#ffffff'],alpha:.9,recolor:false},
  {kind:'ring',count:4,life:[.5,.8],size:[60,[700,1100]],alpha:.6,delay:[0,.36]},
  {kind:'smoke',blend:'alpha',count:[16,22],life:[.8,1.4],speed:[400,900],radius:[60,120],rise:.25,drag:2.4,size:[[60,90],[180,260]],color:['#8a8172','#4a443d'],alpha:.4,recolor:false}
]});
// the air of a scene: embers drifting up (a fire nearby) and motes of light (a quiet place); played again and again
fx('cine-embers',{parts:[
  {kind:'spark',count:[10,14],life:[2,3.2],speed:[60,180],fly:'up',spread:50,radius:[0,420],height:[0,40],drag:.2,size:[[7,11],[2,3]],stretch:.5,color:['#ffd08a','#ff4a1a'],alpha:.95},
  {kind:'dot',count:[3,5],life:[1.5,2.5],speed:[40,100],fly:'up',spread:40,radius:[0,420],size:[[30,50],[10,16]],alpha:.22}
]});
fx('cine-motes',{parts:[
  {kind:'dot',count:[12,16],life:[2.2,3.6],speed:[30,110],fly:'up',spread:70,radius:[0,460],height:[0,120],size:[[8,14],[3,5]],alpha:.8},
  {kind:'flare',count:[1,2],life:[1.2,2],speed:[20,60],fly:'up',spread:40,radius:[0,380],height:[40,160],size:[[18,26],[6,8]],alpha:.7}
]});
// dust off the hero's feet or a landing
fx('cine-dust',{parts:[
  {kind:'smoke',blend:'alpha',count:[8,12],life:[.7,1.2],speed:[160,380],radius:[10,40],rise:.3,drag:2.6,size:[[50,70],[140,200]],color:['#8a8172','#5a544a'],alpha:.38,recolor:false}
]});

// ---- scenes
const def=window.ENG.cut.define;
// test scene: the hero arrives, hears the district, sees a blast down the road and readies himself. Plays anywhere on a 3D map: ?frame&cut=prologue
def('prologue',{kind:'story',steps:[
  {t:0,do:'fade',to:1,dur:0},
  {t:0,do:'bars',on:true,dur:0},
  {t:0,do:'cam',to:[-80,-240],zoom:.78,dur:0},
  {t:.1,do:'fade',to:0,dur:1.6},
  {t:.1,do:'tint',color:'#7a3a1c',a:.28,dur:1.8},
  {t:.2,do:'sfx',name:'rumble',args:[3]},
  {t:.3,do:'cam',to:[0,-90],zoom:.9,dur:3.4,sway:8},
  {t:.4,do:'fx',name:'cine-embers',pos:[-200,-60],n:9,every:1.4},
  {t:1.1,do:'fx',name:'cine-embers',pos:[260,-140],n:8,every:1.5},
  {t:.6,do:'title',text:'프로메테우스',sub:'PROLOGUE · 200년 뒤',dur:2.6},
  {t:3.4,do:'say',who:'기록',text:'프로메테우스 계획이 멈춘 지 200년.',dur:2.6},
  {t:6.1,do:'say',who:'기록',text:'실험 구역마다 왕이 생겨났고, 사람들은 그 그늘을 피해 살아왔다.',dur:3.2},
  {t:6.3,do:'walk',to:[230,40],speed:.55},
  {t:6.5,do:'cam',to:'hero',zoom:1.05,dur:2.4,sway:5},
  {t:9.6,do:'fx',name:'cine-blast',pos:[560,-60],scale:1.3,color:'#ffb066'},
  {t:9.6,do:'flash',a:.55,dur:.8,color:'#ffe2c0'},
  {t:9.6,do:'sfx',name:'boom',args:[1.8,1]},
  {t:9.6,do:'shake',amp:.55},
  {t:9.7,do:'cam',to:[470,-60],zoom:.95,dur:1.1,ease:'out',sway:3},
  {t:10.2,do:'say',who:'후손',text:'…저쪽이다.',dur:1.8},
  {t:11.6,do:'cam',to:'hero',zoom:1.25,dur:1.3},
  {t:11.8,do:'anim',name:'iaiReady',face:1},
  {t:11.9,do:'fx',name:'cine-pillar',pos:'hero',color:'#9fe8ff',scale:.9},
  {t:11.9,do:'sfx',name:'slash',args:[.8,.5]},
  {t:11.9,do:'sfx',name:'bell',args:[.6]},
  {t:12.3,do:'say',who:'후손',text:'왕이 있는 곳까지, 길을 연다.',dur:2.4},
  {t:14.8,do:'bars',on:false,dur:.6},
  {t:14.8,do:'tint',color:null,dur:.8},
  {t:14.8,do:'cam',to:'hero',zoom:1,dur:.8},
]});

// ---- the story, scene by scene. The words come from the story data (frame/data/campaign.js through PF.EP); these only stage them.
// Each line ('cuts', by index) can change its painting or be told over the world (img:null, framed by cam), and carries its
// own sounds and light. A king's line is told over the world, the camera looking up the room toward him (there is no king painting).
const S=(name,at=0,...args)=>({do:'sfx',name,args,at});
const R=(name,n,every,at=0,...args)=>({do:'sfx',name,args,at,n,every});           // a sound repeated (ticks, steps, heartbeats)
const F=(name,pos,color,scale=1,at=0)=>({do:'fx',name,pos,color,scale,at});
const FL=(a,at=0,color='#ffffff',dur=.6)=>({do:'flash',a,dur,color,at});
const SH=(amp,at=0)=>({do:'shake',amp,at});
const KING={to:[0,-290],zoom:1.22,sway:3};
const king=(color,steps)=>({img:null,cam:KING,hold:.4,steps:steps||[S('rumble',0,2.5),S('sub',.15,.8),SH(.22,.15),F('cine-embers',[0,-300],color,1.2),F('cine-embers',[-160,-260],color,1,.9)]});
const blastAhead=(color,light)=>({cam:{to:[0,-140],zoom:1.05},steps:[F('cine-blast',[0,-210],color,1.2),FL(.5,0,light),SH(.5),S('boom',0,1.6,1)]});
// seven points on a ring around the hero (the seven districts, the seven memories)
const ring=(r=300)=>Array.from({length:7},(_,k)=>[Math.round(Math.cos(k/7*6.2832-1.5708)*r),Math.round(Math.sin(k/7*6.2832-1.5708)*r)]);
const seven=(name,color,scale,at,gap=.16)=>ring().map((p,k)=>F(name,p,color,scale,at+k*gap));
const direct=window.ENG.cut.direct;
const IMG=n=>'assets/frame/story/'+n+'.webp';

// EP1 제비를 놓는 손: a tram square where the one who drew the lot is gone
direct('ep1.intro',{mood:{amb:'cine-motes',ac:'#b8e6ff'},
  open:[S('railJoint',.6,.35),S('railJoint',1.15,.3)],
  cuts:[{pan:1,steps:[S('click',1.2)]},{pan:-1,hold:.4,steps:[S('rise',.4,2,.25)]}],
  beat:{cam:{zoom:1.12},steps:[F('cine-motes','hero','#cfefff',1.4),F('cine-pillar','hero','#9fdcff',.7,.2),S('bell',.2,.45),FL(.2,.2,'#dff4ff')]}});
direct('ep1.confront',{cuts:[king('#ff7a3a')],
  beat:{cam:{to:[0,-140],zoom:1.05},steps:[F('cine-blast',[0,-210],'#ff9a4a',1.3),FL(.5,0,'#ffd2a8'),SH(.5),S('boom',0,1.8,1),S('roar',.1,1.5,.5)]}});
direct('ep1.ending',{mood:{tint:'#4a3a7a'},
  cuts:[{steps:[S('rise',.3,1.6,.35),F('cine-motes','hero','#ffe3a0',1.2,.3)]},
    {pan:1,steps:[S('thunder',0,.5),FL(.3,0,'#c9a6ff'),SH(.15)]},
    {hold:.6,steps:[R('heart',2,.9,.6,.5)]}],
  beat:{steps:[F('cine-pillar','hero','#ffe3a0',1.2),F('cine-shock','hero','#c9a6ff',.8,.1),FL(.4),S('bell',0,.8),SH(.25)]}});

// EP2 어긋난 박자: a workshop that keeps time with gears
direct('ep2.intro',{mood:{amb:'cine-embers',ac:'#ffc070',tint:'#6a4a20'},
  cuts:[{hold:.6,steps:[R('click',3,.55,.3),S('charge',2.2),FL(.18,2.3,'#ffe0a0',.3)]}],
  beat:{steps:[F('cine-shock','hero','#ffd080',.9),S('charge',0),R('click',3,.3,.3),FL(.25,0,'#ffe8c0')]}});
direct('ep2.confront',{cuts:[king('#ffb060',[S('rumble',0,2.5),R('click',3,.42,.2),S('charge',1.6),SH(.25,1.6),F('cine-embers',[0,-300],'#ffb060',1.2),F('cine-shock',[0,-300],'#ffb060',.7,1.6)])],
  beat:blastAhead('#ffb060','#ffe0b0')});
direct('ep2.ending',{
  cuts:[{steps:[S('sub',.2,.9),SH(.2,.2),FL(.2,.2,'#ffcf90')]},
    {img:IMG('choice'),pan:1,steps:[S('beam',.8,1),FL(.55,1,'#ffffff',.9),SH(.3,1)]},
    {hold:.4,steps:[R('heart',3,.8,.4,.5)]}],
  beat:{steps:[F('cine-pillar','hero','#ffffff',1.3),F('cine-shock','hero','#c9a6ff',.9,.1),FL(.5),S('bell',0,.9),SH(.3)]}});

// EP3 봉투에 남은 빈칸: envelopes, a ledger, the one the machines never counted
direct('ep3.intro',{mood:{tint:'#3a2c66',amb:'cine-motes',ac:'#cdb2ff'},
  cuts:[{hold:.5,steps:[S('whoosh',.3,.7,.35),R('click',4,.38,1.4)]}],
  beat:{steps:[F('cine-motes','hero','#cdb2ff',1.4),S('rise',0,1.2,.3),FL(.15,0,'#e4d8ff')]}});
direct('ep3.confront',{mood:{tint:'#5a1e46'},cuts:[king('#d080ff')],beat:blastAhead('#c070ff','#f0d8ff')});
direct('ep3.ending',{mood:{tint:'#1f4a52'},
  cuts:[{steps:[S('whoosh',.2,.5,.5),FL(.15,.3)]},
    {pan:-1,steps:[S('siren',.2,1.6),SH(.12,.4)]},
    {hold:.5,steps:[S('heart',.3,.6),S('heart',1.1,.5)]}],
  beat:{steps:[F('cine-shock','hero','#7ff3ff',1),F('cine-pillar','hero','#9ff0ff',.9,.15),FL(.35,0,'#d8fbff'),S('bell',0,.7)]}});

// EP4 증인석 두 개: an assembly, a vote bell, seven seats
direct('ep4.intro',{mood:{tint:'#6a4022',amb:'cine-motes',ac:'#ffd9a0'},
  cuts:[{hold:.6,steps:[S('bell',1.6,.35)]}],
  beat:{steps:[F('cine-motes','hero','#ffd9a0',1.3),S('bell',0,.5)]}});
direct('ep4.confront',{cuts:[king('#ffa060',[S('bell',.1,.8),S('rumble',.2,2.5),SH(.2,.1),F('cine-embers',[0,-300],'#ffa060',1.2)])],beat:blastAhead('#ffa060','#ffe0c0')});
direct('ep4.ending',{mood:{tint:'#6a5020'},
  cuts:[{steps:[S('bell',.2,1),SH(.12,.2)]},
    {pan:1,hold:.4,steps:[S('choir',.2,4),FL(.25,.4,'#ffe3a0')]},
    {hold:.5}],
  // seven lights stand up around him, one after another
  beat:{cam:{zoom:1},len:2.8,steps:[...seven('cine-pillar','#ffe3a0',.8,0),S('bell',0,.6),S('bell',.6,.5),S('bell',1.1,.7),FL(.35,1.1,'#fff2cc'),SH(.2,1.1)]}});

// EP5 새 뿌리의 물길: water into dry furrows, a flood plain that died once
direct('ep5.intro',{mood:{tint:'#2a5a3a',amb:'cine-motes',ac:'#b8ffb0'},
  cuts:[{hold:.6,steps:[S('rise',.4,2.4,.3)]}],
  beat:{steps:[F('cine-motes','hero','#c8ffb8',1.5),F('cine-shock','hero','#a8ffa0',.6,.1),S('bell',0,.4)]}});
direct('ep5.confront',{mood:{tint:'#5a3a14'},cuts:[king('#d0a050')],
  beat:{cam:{to:[0,-140],zoom:1.05},steps:[F('cine-blast',[0,-210],'#e0b060',1.2),F('cine-dust',[0,-200],'#a08060',1.5,.1),FL(.45,0,'#fff0c8'),SH(.5),S('boom',0,1.6,1)]}});
direct('ep5.ending',{mood:{tint:'#2a5a3a'},
  cuts:[{steps:[S('rise',.3,1.6,.35),FL(.15,.6,'#d8ffc8')]},
    {pan:1,steps:[S('thunder',.1,.5),FL(.35,.1,'#c9a6ff'),R('heart',2,.7,1,.55)]},
    {hold:.6,steps:[R('heart',3,.75,.3,.5)]}],
  beat:{steps:[F('cine-pillar','hero','#b8ffb0',1.2),F('cine-shock','hero','#a8ffa0',.9,.1),FL(.4,0,'#eaffe0'),S('bell',0,.8),SH(.25)]}});

// EP6 한 그릇의 무게: a mint, a scale, a bowl, the door that must hold for two hundred years
direct('ep6.intro',{mood:{tint:'#5a4418',amb:'cine-embers',ac:'#ffd27a'},
  cuts:[{hold:.6,steps:[S('click',.4),S('click',.62),S('bell',1.8,.25)]}],
  beat:{steps:[F('cine-motes','hero','#ffe3a0',1.3),S('click',0),S('bell',.3,.4)]}});
direct('ep6.confront',{cuts:[king('#ffc060',[S('click',.1),S('click',.3),S('sub',.5,.8),S('rumble',.5,2.5),SH(.2,.5),F('cine-embers',[0,-300],'#ffc060',1.2)])],beat:blastAhead('#ffc060','#fff0c0')});
direct('ep6.ending',{mood:{tint:'#2a3a6a'},
  cuts:[{steps:[S('click',.3),S('rise',.8,1.2,.25)]},
    {pan:-1,steps:[S('thunder',0,.7),FL(.45,0,'#e0e8ff'),SH(.35)]},
    {hold:.8,steps:[S('choir',.2,5)]}],
  beat:{len:2.6,steps:[F('cine-pillar','hero','#cfe0ff',1.4),F('cine-shock','hero','#a0c0ff',1,.1),FL(.45,0,'#eef4ff'),S('bell',0,1),SH(.3)]}});

// EP7 도전이 끝난 자리: a duel ground, two breaths, a gap between two pulses
direct('ep7.intro',{mood:{amb:'cine-embers',ac:'#ff9a50'},
  cuts:[{hold:1,steps:[S('whoosh',.3,.8,.5),S('slash',1.1,.9,.45)]}],
  beat:{steps:[F('cine-dust','hero','#a08060',1.2),S('whoosh',0,.7,.4)]}});
direct('ep7.confront',{cuts:[Object.assign(king('#ff7040',[S('slash',.1,.8,.6),SH(.25,.1),S('rumble',.2,2),F('cine-embers',[0,-280],'#ff7040',1.2)]),{cam:{to:[0,-250],zoom:1.32,sway:2}})],
  beat:{cam:{to:[0,-130],zoom:1.1},steps:[F('cine-blast',[0,-200],'#ff8a50',1.1),S('slash',0,1,.8),FL(.5,0,'#ffd8c0'),SH(.55),S('boom',.05,1.5,1)]}});
direct('ep7.ending',{mood:{tint:'#6a4a20'},
  cuts:[{steps:[R('heart',2,1.1,.3,.35)]},
    {pan:1,hold:.4,steps:[R('heart',4,.45,.2,.5),FL(.3,2,'#ffe0b0')]},
    {hold:.6,steps:[S('heart',.4,.6)]}],
  beat:{steps:[F('cine-pillar','hero','#ffd27a',1.2),F('cine-shock','hero','#ffd27a',.9,.1),FL(.4),S('bell',0,.8),SH(.25)]}});

// EP8 마지막 교대: the control room, Arcadia at the door, the guardian falls, the signal lets go, dawn
direct('ep8.intro',{mood:{tint:'#1c4a5a',amb:'cine-motes',ac:'#7ff3ff'},
  cuts:[{hold:1,steps:[R('click',7,.22,.3),S('siren',2,1.4)]}],
  beat:{steps:[...seven('cine-motes','#7ff3ff',.6,0,.1),S('bell',.2,.5)]}});
direct('ep8.confront',{mood:{tint:'#2a2a4a'},
  cuts:[{steps:[S('sub',.2,.8)]},
    {steps:[R('heart',2,.8,.4,.5)]},
    {hold:.4,steps:[S('rumble',.1,2.5),SH(.2,.2)]}],
  beat:{cam:{to:[0,-140],zoom:1.05},steps:[F('cine-blast',[0,-210],'#9ff0ff',1.3),FL(.55,0,'#e0fbff'),SH(.55),S('boom',0,1.8,1),S('thunder',.15,.6)]}});
direct('ep8.interlude',{mood:{tint:'#2a1c52',amb:'cine-motes',ac:'#c9a6ff'},
  cuts:[{hold:.8,steps:[S('sub',.3,.5)]},
    {pan:1,steps:[S('thunder',0,.9),FL(.55,0,'#d8c0ff'),SH(.4)]},
    {hold:.6,steps:[R('heart',2,.9,.3,.6)]}],
  beat:{steps:[F('cine-shock','hero','#c9a6ff',1.2),F('cine-pillar','hero','#c9a6ff',1,.1),FL(.5,0,'#efe4ff'),S('thunder',0,.6),SH(.4)]}});
direct('ep8.ending',{mood:{tint:'#6a5420',amb:'cine-motes',ac:'#ffe3a0'},
  // seven memories ring in turn, and the pulse is cut just before the last beat comes back
  cuts:[{hold:1.2,steps:[R('heart',7,.42,.2,.45),S('beam',3.2,1),FL(.3,3.2)]},
    {pan:-1,steps:[S('shatter',.2,1),FL(.7,.2,'#ffffff',1),SH(.45,.2)]},
    {hold:.8},
    {pan:1,hold:1.2,steps:[S('choir',.2,6)]}],
  beat:{len:3.4,cam:{zoom:1.08},steps:[...seven('cine-pillar','#ffe3a0',.5,0,.12),F('cine-pillar','hero','#fff4d0',1.5,.9),FL(.45,.9,'#fff6dc',1),S('bell',.9,1),SH(.25,.9)]}});
})();
