// 참광 엔진 - 품질 등급. 이펙트 양을 줄이는 기준을 이 한 곳에서 정한다.
//   high: PC
//   mid : 폰
//   low : 설정에서 "이펙트 품질 낮음"을 골랐거나, 가장 낮은 해상도에서도 느려서 자동으로 내려간 상태(FX3.auto)
// 정한 값은 GFX.QK(입자 수 배율)와 FX3.low(층 줄이기)에 넣어 준다. 스킬 파일은 지금처럼 그 둘만 읽으면 된다.
// 등급을 바꾸는 쪽(설정 버튼, 자동 낮추기)은 값을 바꾼 뒤 K3.tune()을 부른다. K3.tune은 여기 apply를 부른다.
// surv.js가 fx3.js보다 먼저 불러온다.
'use strict';
(()=>{
const ENG=window.ENG=window.ENG||{};
const QK={high:1,mid:.7,low:.4};
const opt=()=>(RPG.api&&RPG.api.SV&&RPG.api.SV.opt)||{};
// 3D 화면(월드·캐릭터)의 선명도. frame/world/view.mjs와 engine/playable-human.mjs가 읽는다.
//   worldWidth: 월드를 그리는 가로 픽셀 상한(화면보다 작으면 늘려 붙여 흐려진다)
//   heroScale : 캐릭터를 화면 픽셀보다 몇 배 촘촘히 그린 뒤 줄여 붙일지(가장자리·얼굴이 또렷해진다)
//   heroWidth : 캐릭터 한 장의 가로 픽셀 상한
//   aniso     : 비스듬히 보는 바닥·벽 무늬의 선명도(비등방 필터)
//   foes      : 한 화면에서 실시간 3D로 그릴 적의 수(넘는 적과 0인 기기는 구운 2D 그림으로 그린다)
const view=COARSE?{worldWidth:960,heroScale:1.5,heroWidth:816,aniso:4,foes:0}:{worldWidth:2560,heroScale:2,heroWidth:1088,aniso:8,foes:36};
const q=ENG.q={QK,view,tier:'high',qk:1,low:false,
  apply(){ const F=window.FX3, low=!!opt().lowfx||!!(F&&F.auto);
    q.tier=low?'low':COARSE?'mid':'high'; q.qk=QK[q.tier]; q.low=low;
    if(window.GFX) GFX.QK=q.qk;
    if(F) F.low=low;
    return q; }};
})();
