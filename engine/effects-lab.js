// Effect lab: open the game with ?frame&fxlab. A panel lists the effects of engine/effects-library.js, plays the chosen
// one beside the hero (at normal speed, slowed, or on repeat) and lets its numbers be edited and tried at once.
// Edits live in this page only: "복사" puts the definition on the clipboard to paste into the library file.
(function(){
'use strict';
if(!/[?&]fxlab(=|&|$)/.test(location.search))return;
// typing in the panel must not steer the hero (this listener is registered before the game's)
addEventListener('keydown',e=>{ if(e.target instanceof Element&&e.target.closest('#fxlab'))e.stopImmediatePropagation(); },true);
addEventListener('keyup',e=>{ if(e.target instanceof Element&&e.target.closest('#fxlab'))e.stopImmediatePropagation(); },true);
addEventListener('load',()=>{
  const fx=window.ENG&&ENG.fx;
  if(!fx)return;
  const box=document.createElement('div');box.id='fxlab';
  box.style.cssText='position:fixed;right:10px;top:70px;z-index:2147483000;width:min(380px,44vw);max-height:calc(100vh - 90px);display:flex;flex-direction:column;gap:6px;padding:10px;'+
    'background:rgba(8,14,16,.9);border:1px solid rgba(127,243,255,.45);color:#dff6f9;font:12px/1.4 "Malgun Gothic",sans-serif;touch-action:auto;user-select:text;-webkit-user-select:text';
  box.innerHTML='<b style="letter-spacing:.1em">이펙트 실험실</b>'+
    '<select data-k="name" style="padding:5px"></select>'+
    '<div style="display:flex;gap:6px;flex-wrap:wrap"><button data-k="play">재생</button><button data-k="slow">느리게(8배)</button>'+
    '<label><input type="checkbox" data-k="loop"> 반복</label><label>색 <input type="color" data-k="color" value="#ff5a7a"></label>'+
    '<label>크기 <input type="number" data-k="scale" value="1" step="0.1" min="0.2" max="4" style="width:52px"></label></div>'+
    '<textarea data-k="text" spellcheck="false" style="flex:1;min-height:260px;font:11px/1.35 Consolas,monospace;background:#05090b;color:#cfeef2;border:1px solid rgba(127,243,255,.3);padding:6px;white-space:pre;overflow:auto"></textarea>'+
    '<div style="display:flex;gap:6px;align-items:center"><button data-k="apply">적용</button><button data-k="copy">복사</button><span data-k="note" style="color:#9fc7cc"></span></div>';
  document.body.appendChild(box);
  const part=k=>box.querySelector('[data-k="'+k+'"]'),names=part('name'),text=part('text'),note=part('note');
  for(const el of box.querySelectorAll('button'))el.style.cssText='padding:5px 10px;cursor:pointer';
  // one part per line, so a number is easy to find
  const write=def=>'{\n'+(def.light?'  "light": '+JSON.stringify(def.light)+',\n':'')+'  "parts": [\n'+(def.parts||[]).map(p=>'    '+JSON.stringify(p)).join(',\n')+'\n  ]\n}';
  function list(){ names.innerHTML=fx.names().map(n=>'<option>'+n+'</option>').join(''); show(); }
  function show(){ const def=fx.get(names.value); text.value=def?write(def):''; note.textContent=''; }
  function play(slow){
    if(typeof pl==='undefined'||pl.gy==null){ note.textContent='맵에 들어간 뒤에 재생됩니다'; return; }
    const ok=fx.play(names.value,{x:pl.x+230,y:pl.gy+20,z:names.value==='dust'?0:110,dir:0,color:part('color').value,scale:+part('scale').value||1,slow});
    note.textContent=ok?'':'3D 맵에서만 보입니다';
  }
  names.onchange=show;
  part('play').onclick=()=>play(1);
  part('slow').onclick=()=>play(8);
  part('apply').onclick=()=>{ try{ fx.define(names.value,JSON.parse(text.value)); note.textContent='적용됨'; play(1); }catch(e){ note.textContent='형식 오류: '+e.message; } };
  part('copy').onclick=()=>{ const out="define('"+names.value+"',"+text.value+");"; (navigator.clipboard?navigator.clipboard.writeText(out):Promise.reject()).then(()=>{ note.textContent='복사됨'; },()=>{ note.textContent='복사하지 못했습니다'; }); };
  setInterval(()=>{ if(part('loop').checked)play(1); },900);
  list();
});
})();
