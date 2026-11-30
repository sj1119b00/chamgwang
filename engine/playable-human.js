// The world and HUD own their canvases. Paint live glTF actors at their existing
// depth/occlusion pass and retain the native fallback while WebGL or a model loads.
(() => {
  'use strict';
  const original = new URL('https://raw.githubusercontent.com/sj1119b00/chamgwang/79771b129641b4909282b3d7732e7ec33a2288ab/assets/campaign/heroes-v4/');
  const updated = new URL('https://raw.githubusercontent.com/sj1119b00/chamgwang/79771b129641b4909282b3d7732e7ec33a2288ab/assets/campaign/heroes-v5/');
  const assassin = new URL('https://raw.githubusercontent.com/sj1119b00/chamgwang/936b28a4acbd3de334e6fbc7cb302e0d358c9a08/assets/campaign/heroes-assassin-onyx/');
  const approved = new Set(["sword"]);
  function root(id,resource) {
    if(id==='assassin' && resource!=='wardrobe')return assassin;
    return approved.has(id) ? updated : original;
  }
  const moduleUrl = new URL('playable-human.mjs', document.currentScript.src);
  moduleUrl.search = new URL(document.currentScript.src).search;
  assassin.search = moduleUrl.search;
  const ids = ['sword','mage','fist','shaman','pyro','assassin','axe','archer','gunner'];
  const files = Object.fromEntries(ids.map((id,i)=>[id,String(i+1).padStart(2,'0')+'-'+id]));
  const portraits = new Map(), controls = new WeakMap();
  const outfitKey='prometheus.human.outfits.v4';
  let outfits={};
  try {const saved=JSON.parse(localStorage.getItem(outfitKey));if(saved&&typeof saved==='object') outfits=saved;}catch{}
  function outfit(id){return Object.hasOwn(files,outfits[id])?outfits[id]:id;}
  let studio = null, pending = null, moduleError = null, retryAfter = 0;
  const load = window.ENG?.load;
  let asked = -1e9, painted = true;

  function ensure() {
    if (!pending && !studio && performance.now() >= retryAfter) {
      pending = import(moduleUrl.href).then(module=>{
        studio = module.openStudio(root,files,outfit);
        moduleError = null;
      }).catch(error=>{
        moduleError=error.message;
        retryAfter=performance.now()+30000;
      }).finally(()=>{pending=null;});
    }
    return studio;
  }
  function thumbnail(g,id,s) {
    let img=portraits.get(id);
    if (!img) {
      img=new Image(); img.crossOrigin='anonymous'; img.decoding='async';
      const base=root(id), url=new URL('portraits/'+files[id]+'.webp',base);
      url.search=base.search;
      img.src=url.href;
      portraits.set(id,img);
    }
    if (!img.naturalWidth) return false;
    g.drawImage(img,0,0,s,s); return true;
  }
  function interaction(canvas) {
    let state=controls.get(canvas);
    if (state) return state;
    state={yaw:.20,close:false,id:null,x:0};
    controls.set(canvas,state);
    canvas.addEventListener('pointerdown',e=>{
      if (e.button!==0) return;
      state.id=e.pointerId;state.x=e.clientX;canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      if (state.id!==e.pointerId) return;
      state.yaw+=(e.clientX-state.x)*.014;state.x=e.clientX;
    });
    canvas.addEventListener('lostpointercapture',()=>{state.id=null;});
    canvas.addEventListener('dblclick',()=>{state.close=!state.close;});
    canvas.addEventListener('keydown',e=>{
      if (e.key==='ArrowLeft'||e.key==='ArrowRight') state.yaw+=e.key==='ArrowLeft'?-.20:.20;
      else if (e.key==='Enter'||e.key===' ') state.close=!state.close;
      else return;
      e.preventDefault();e.stopPropagation();
    });
    return state;
  }
  window.PlayableHuman={
    outfit,
    wear(id,kit) {
      if(!Object.hasOwn(files,id)||!Object.hasOwn(files,kit)) return;
      outfits[id]=kit;
      try{localStorage.setItem(outfitKey,JSON.stringify(outfits));}catch{}
    },
    portrait(g,id,t,s,featured) {
      if (!files[id]) return false;
      if (!featured) return thumbnail(g,id,s);
      const c=interaction(g.canvas), viewer=ensure();
      return !!viewer?.portrait(g,id,t,s,c.yaw,c.close)||thumbnail(g,id,s);
    },
    // true for the heroes that have a 3D model: those are never drawn as the old 2D mannequin
    has(id) {return Object.hasOwn(files,id);},
    paint(g,id,state,x,y,phase,worldScale,depth,clock,light) {
      if (!files[id]) return false;
      const drawn=!!ensure()?.actor(g,id,state,x,y,phase,worldScale,depth,clock,light);
      if (load) {asked=load.ticks;painted=drawn;}
      return drawn;
    },
    status() {return studio?.status()||{error:moduleError,loading:!!pending};},
    release(){studio?.dispose();studio=null;}
  };
  // The loading curtain stays up until the hero that is being drawn has its model on screen.
  load?.gate(()=>painted||load.ticks-asked>90?null:moduleError?{fail:'캐릭터를 불러오지 못했습니다.'}:'캐릭터를 불러오는 중');
  addEventListener('pagehide',()=>window.PlayableHuman.release());
})();
