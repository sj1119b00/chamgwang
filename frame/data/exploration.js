(function(){
'use strict';
// Offsets use the same ground coordinates as the field sites, relative to O.
const routes=[{
  id:'pilbaraSurveyLine',sector:6,
  shutter:{forward:50,halfWidth:81,yaw:-.16},
  sites:{power:[-480,-600],lower:[-900,-1050],upper:[-2030,-1780],archive:[-2250,-1855]},
  guide:{approach:[-150,-105],waitRadius:385,speed:330,altitude:116,
    trace:{id:'pilbaraShiftClock',reward:130,hover:{post:[-116,0],clock:[-157,18]},
      equipment:{post:[26,24],single:[33,18],double:[33,18],clock:[56,40]},
      sites:{dispatch:[-2320,-1500],post:[-2480,-1260],fork:[-2910,-1150],single:[-2800,-1065],double:[-3050,-1180],clock:[-3160,-1950]}}},
  travelSeconds:5.4,startSeconds:2.2,signalPeriod:4.8,signalWindow:1.9,
  deckLift:32,reward:180,
  labels:{
    power:'서부 권양기 · 전원 연결',off:'권양기 · 전력 없음',
    ready:'녹색등 · 제동기 해제',wait:'황색등 · 제동기 대기',
    upper:'상부 갱도행',lower:'하부 채굴장행',call:'광차 호출',
    archive:'봉인함 · 측량 원본 회수',read:'측량 원본 · 마지막 기록'
  },
  messages:{
    power:['권양기 전력 복구','황색 케이블을 따라 하부 승강장으로 이동하세요.'],
    off:['전력 차단','갱도 입구의 황색 케이블을 따라 배전반을 찾으세요.'],
    wait:['선로 점검 중','승강장의 등이 녹색으로 바뀔 때 제동기를 푸세요.'],
    arrive:['폐쇄 갱도 발견','방호문 너머에 작업반의 측량 원본이 남아 있습니다.'],
    archive:['측량 원본 회수','상부 적재장의 노란 충전대에서 탐사기가 마지막 교대 신호를 기다립니다.'],
    read:['서부 시험선 · 마지막 측량일지','“세 공방의 축이 전부 멎어도 이 선로만은 살려 둬. 막차는 우리 차례니까.”']
  }
}];
if(typeof window!=='undefined') window.PF.explorationRoutes=routes;
if(typeof module!=='undefined') module.exports=routes;
})();
