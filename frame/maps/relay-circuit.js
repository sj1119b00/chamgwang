// A feeder drives an ordered sequence of relays. The receiver releases its stored record once.
(function(){
'use strict';
let active=null;
function begin(map){
  stop();
  const spec=map.regional?.design.galleries?.circuit;
  if(!spec)return;
  const story=PF.save.data.story,stored=story.exploration?.[spec.id];
  const state={progress:Math.min(spec.order.length,Math.max(0,stored?.progress||0)),claimed:!!stored?.claimed};
  const locate=([id,dx,dy])=>({x:map.regional.sites[id].x+dx,y:map.regional.sites[id].y+dy});
  const pads=spec.pads.map(locate),receiver=locate(spec.receiver);
  active={map,spec,state,pads,receiver,ids:[]};
  function persist(){
    (story.exploration||(story.exploration={}))[spec.id]={...state};PF.save.commit();
  }
  function message(t,sub,ok){
    map.msg={t,sub,c:ok?'#e0bffa':'#ffa486',t0:RT};RPG.sv.sfx(ok?'bell':'click',ok?.38:.45);
  }
  function station(p,i){
    const key=spec.id+'_'+i;active.ids.push(key);
    PF.spots.add({id:key,kind:'device',...p,r:148,label:i===pads.length?'증언 봉인 · 판결 기록':spec.labels[i],act:'court:relay',onUse(){
      if(active?.map!==map||RPG.paused||lock||Math.hypot(pl.x-p.x,pl.gy-p.y)>160)return;
      if(i===pads.length){
        if(state.progress!==pads.length){message('봉인이 잠겨 있습니다',spec.clues[state.progress],false);return;}
        if(state.claimed){message('증언 원본','“지워진 표 밑에서도 두 증인의 말은 일치했다.”',true);return;}
        state.claimed=true;RPG.hub.H.gold+=spec.credits;persist();message('증언 원본 복원 · '+spec.credits+' 크레딧','세 증언석의 연결이 기록 보관소에 남았습니다.',true);return;
      }
      if(spec.order.slice(0,state.progress).includes(i)){message('기록된 증언',spec.clues[state.progress],true);return;}
      if(i!==spec.order[state.progress]){message('수정의 위상이 맞지 않습니다',spec.clues[state.progress],false);return;}
      state.progress++;persist();
      RPG.sv.burst?.(p.x,p.y,8,{s0:18,s1:65,vz:145,size:5,c:'#d7a9ff'});
      message('증언 회선 연결 · '+state.progress+'/'+pads.length,spec.clues[state.progress],true);
    }});
  }
  pads.forEach(station);station(receiver,pads.length);
  const chancery=map.terrain?.galleries?.chancery;
  if(chancery){
    const id=spec.id+'_publicLedger',p=chancery.desk;active.ids.push(id);
    PF.spots.add({id,kind:'device',...p,r:115,label:'공개 판결대 · 속기록 열람',act:'court:ledger',onUse(){
      if(active?.map!==map||RPG.paused||lock||Math.hypot(pl.x-p.x,pl.gy-p.y)>120)return;
      const lines=['첫 장에 서쪽 증인석의 인장이 눌려 있다.',
        '서쪽에서 받은 원문을 아래 기록 광장의 사본과 대조하라.',
        '두 번째 방청석의 밀랍 자국이 높은 회랑으로 이어진다.',
        '원문과 사본이 일치한다. 대조를 마친 기록은 회랑 봉인대에 보관한다.'];
      message('공개 판결대 · 속기록',state.claimed?'“한 사람의 반대도 지워지지 않도록, 서명은 두 장에 남긴다.”':lines[state.progress],true);
    }});
  }
}
function stop(){if(active)for(const id of active.ids)PF.spots.remove(id);active=null;}
window.PF.relayCircuit={begin,stop,forMap:map=>active?.map===map?active:null};
})();
