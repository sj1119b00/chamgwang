// A ticket from the restored square books an actual train at the upper platform.
(function(){
  'use strict';
  const PF=window.PF,G=window.RPG,D=.58;
  let active=null;

  function save(s,stage){
    const story=PF.save.data.story;
    s.stage=stage;
    (story.exploration||(story.exploration={}))[s.spec.id]=stage;
    if(stage===3)G.hub.H.gold+=s.spec.reward;
    PF.save.commit();
  }
  function report(s,title,text,sound){
    s.map.msg={t:title,sub:text,c:'#f4db9e',t0:RT};
    G.sv.sfx?.(sound,.43);
  }
  function live(s){
    return active===s&&PF.field.M===s.map&&G.hp>0&&!G.paused&&!lock&&!PF.win?.cur&&!PF.road?.frozen&&!PF.story?.busy?.();
  }
  function atLevel(s,key){
    const surface=s.map.walkSurface;
    if(s.map.environmentRide||surface?.state.motion?.rider)return false;
    if(key==='drawer')return !surface?.state.onDeck;
    if(!surface?.state.onDeck)return false;
    const where=surface.deckHeightAt?.(pl.x,pl.gy),p=s.sites.press;
    const bay=surface.deckHeightAt?.(p.x,p.y);
    return Number.isFinite(where)&&Number.isFinite(bay)&&Math.abs(where-bay)<18;
  }
  function text(s,key){
    if(key==='drawer'){
      if(!s.restored||s.stage>=2)return '';
      return s.stage===0?'기억 서랍 · 마지막 승차권 꺼내기':'승차권 뒷면 · 3번 승강장';
    }
    if(s.stage===0)return '';
    if(s.stage===1)return '3번 검표기 · 표를 끼우고 막차 호출';
    if(s.stage===3)return '검표원의 귀환표 다시 읽기';
    return s.canValidate?'문 열림 · 귀환표에 검인 찍기':'검표기에 꽂힌 표 · 막차 대기';
  }
  function refresh(s){
    for(const key of ['drawer','press']){
      const label=text(s,key),id=s.spec.id+'_'+key;
      const old=s.spots[key];
      if(!label){
        if(old){PF.spots.remove(id);delete s.spots[key];}
      }else if(!old){
        const p=s.sites[key];
        const spot={id,...p,kind:'device',r:78,radiusInWorld:true,label,act:'avon:'+key,
          floorHeight:key==='press'?s.map.walkSurface?.deckHeightAt?.(p.x,p.y):s.map.terrain.height(p.x,p.y),
          holdAutoMove:s.stage<3,available:()=>atLevel(s,key)&&active===s,onUse:()=>use(s,key)};
        s.spots[key]=spot;PF.spots.add(spot);
      }else if(old.label!==label){
        old.label=label;old.holdAutoMove=s.stage<3;
      }
    }
  }
  function use(s,key){
    if(!live(s)||!s.spots[key]||!text(s,key)||!atLevel(s,key))return;
    const p=s.sites[key];
    if(Math.hypot(pl.x-p.x,(pl.gy-p.y)/D)>78)return;
    if(key==='drawer'){
      if(s.stage===0)save(s,1);
      report(s,'마지막 한 장 · 3번 승강장','승객 이름은 비어 있고 뒷면에 “검표원 몫”이 적혀 있습니다. 시민 승강기로 올라가 서쪽 3번 승강장의 검표기에 넣으세요.','click');
    }else if(s.stage===1){
      s.stroke=0;save(s,2);
      report(s,'막차에 정차 신호를 보냈습니다','표를 물린 검표기가 열차와 연결됩니다. 열차가 멈추고 문이 열리면 손잡이를 한 번 더 당기세요.','railJoint');
    }else if(s.stage===2){
      if(!s.canValidate){
        report(s,'승차권이 검표기에 걸려 있습니다','문이 열리면 검인할 수 있습니다. 이번 열차를 보내도 승차권은 다음 정차 때까지 남습니다.','click');
      }else{
        s.stamp=0;save(s,3);
        report(s,'검표원의 귀환표 · '+s.spec.reward+' 크레딧','명부의 마지막 빈칸은 끝까지 승객을 세던 사람의 자리였습니다. 행선판에 “귀환 1명”이 켜집니다.','bell');
      }
    }else{
      report(s,'3번 승강장 · 귀환 1명','검인이 찍힌 표 아래 연필로 답이 남았습니다. “마지막 사람까지 탔습니다. 저도 이제 돌아갑니다.”','click');
    }
    refresh(s);
  }
  function stop(){
    if(!active)return;
    for(const p of Object.values(active.spots))PF.spots.remove(p.id);
    active=null;
  }
  function begin(map){
    stop();
    const spec=map.regional?.design.lastService;
    if(!spec||!map.terrain)return;
    const story=PF.save.data.story,old=story.exploration?.[spec.id],o=map.regional.sites.O;
    const stage=[1,2,3].includes(old)?old:0;
    const sites=Object.fromEntries(['drawer','press','drawerBody','pressBody'].map(key=>{
      const [x,y]=spec[key];return [key,{x:o.x+x,y:o.y+y}];
    }));
    const s=active={map,spec,sites,spots:{},stage,stroke:stage>=2?1:0,stamp:stage===3?1:0,
      get restored(){return this.stage>0||Number(story.exploration?.avonMemoryPhases)>=3;},
      get booked(){return this.stage===2;},
      get train(){return map.lastServiceTrain;},
      get canValidate(){return this.booked&&this.stroke===1&&!!this.train?.atBay&&this.train.doors>=.92;}};
    refresh(s);
  }
  function tick(map,dt){
    const s=active;
    if(!s||s.map!==map||!live(s))return;
    if(s.spots.press&&s.spots.press.floorHeight==null){
      const p=s.sites.press;s.spots.press.floorHeight=map.walkSurface?.deckHeightAt?.(p.x,p.y);
    }
    if(s.stage===2&&s.stroke<1)s.stroke=Math.min(1,s.stroke+dt/s.spec.pressSeconds);
    if(s.stage===3&&s.stamp<1)s.stamp=Math.min(1,s.stamp+dt/.53);
    const labelKey=(s.restored?1:0)+s.stage*2+(s.canValidate?8:0);
    if(s.labelKey!==labelKey){s.labelKey=labelKey;refresh(s);}
  }
  PF.avonLastService={begin,tick,stop,forMap:map=>active?.map===map?active:null};
})();
