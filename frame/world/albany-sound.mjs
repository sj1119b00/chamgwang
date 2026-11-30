import {FORGE_LOCATION,FORGE_PERIOD,FORGE_STRIKES} from './albany-workshop.mjs';

// Game mixes from the project's Sonniss recordings (source IDs in sword-sfx/lib/sources.json).
// Rain: c96e844b30fe, 529e9154bdcf, e9fa6a6c610b; roof: 149685ae75c5, 651098805b64, d149c21c0c74.
// Wheels: 149685ae75c5, eaafa4b39bf3, e9fa6a6c610b; furnace: eeaa71108b35, 529e9154bdcf.
// Press: 116c1231cc85, 2866b40bebce, d149c21c0c74, a52e6a175b7a.
const clips=['terminus-rain','platform-roof','elevated-wheels','forge-draught','press-stroke'];
const assetRoot=new URL('../../assets/campaign/world/albany/',import.meta.url);
const depth=.58;
const attenuation=(distance,radius)=>1/(1+(distance/radius)**2);
const panFor=dx=>Math.max(-.86,Math.min(.86,dx/830));

export function terminusSound(room){
  const stops=room.props.filter(p=>p.art==='p_tramstop');
  const disabled=new URLSearchParams(globalThis.location?.search).get('sfx')==='0'||
    globalThis.document?.documentElement?.dataset.gameAudio==='synth';
  let mixer=null,lastTick=-Infinity,previousTime=null,closed=false;

  function stopVoice(voice){
    if(!voice)return;
    voice.source.onended=null;
    voice.source.stop();
    for(const node of voice.nodes)node.disconnect();
  }
  function silence(){
    lastTick=-Infinity;previousTime=null;
    if(!mixer)return;
    for(const voice of mixer.voices.values())stopVoice(voice);
    mixer.voices.clear();
  }
  function release(){
    silence();
    if(!mixer)return;
    mixer.controller.abort();
    mixer.mix.disconnect();
    mixer=null;
  }
  function attach(context,masterBus){
    release();
    const controller=new AbortController(),mix=context.createGain();
    mix.gain.value=0;mix.connect(masterBus);
    const session={context,masterBus,controller,mix,buffers:new Map(),voices:new Map()};
    mixer=session;
    // Decode on the game's unlocked context. An outstanding load from a room we left
    // cannot start a voice or put its buffer into a subsequent visit.
    for(const name of clips){
      (async()=>{
        try{
          const response=await fetch(new URL(name+'.mp3',assetRoot),{signal:controller.signal});
          if(!response.ok)return;
          const data=await response.arrayBuffer();
          if(controller.signal.aborted)return;
          const buffer=await context.decodeAudioData(data);
          if(!controller.signal.aborted)session.buffers.set(name,buffer);
        }catch{
          // An optional sound may be unavailable in an older/offline installation.
        }
      })();
    }
  }
  function start(name,loop,t){
    const session=mixer,{context}=session,buffer=session.buffers.get(name);
    if(!buffer)return null;
    const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
    const pan=name==='terminus-rain'?null:context.createStereoPanner?.();
    source.buffer=buffer;source.loop=loop;
    filter.type='lowpass';filter.Q.value=.65;
    gain.gain.value=0;
    source.connect(filter);filter.connect(gain);gain.connect(pan||session.mix);pan?.connect(session.mix);
    const voice={source,filter,gain,pan,nodes:[source,filter,gain,pan].filter(Boolean)};
    session.voices.set(name,voice);
    if(!loop)source.onended=()=>{
      if(session.voices.get(name)===voice)session.voices.delete(name);
      for(const node of voice.nodes)node.disconnect();
    };
    source.start(context.currentTime,loop?t%buffer.duration:0);
    return voice;
  }
  function position(name,t,gain,pan,cutoff){
    const voice=mixer.voices.get(name)||(gain>.002&&start(name,true,t));
    if(!voice)return;
    const now=mixer.context.currentTime;
    voice.gain.gain.setTargetAtTime(gain,now,.16);
    voice.filter.frequency.setTargetAtTime(cutoff,now,.17);
    voice.pan?.pan.setTargetAtTime(pan,now,.13);
  }
  function strike(t,dx,range){
    if(range>1700||previousTime===null||t<=previousTime||t-previousTime>.4)return;
    const hit=FORGE_STRIKES.findIndex(phase=>Math.floor((t-phase)/FORGE_PERIOD)>Math.floor((previousTime-phase)/FORGE_PERIOD));
    if(hit<0)return;
    const name='press-stroke';
    stopVoice(mixer.voices.get(name));
    mixer.voices.delete(name);
    const voice=start(name,false,t);
    if(!voice)return;
    const weight=attenuation(range,510);
    voice.source.playbackRate.value=[.97,1.025,.99][hit];
    voice.gain.gain.value=[.48,.43,.50][hit]*weight;
    voice.filter.frequency.value=1250+4700*weight;
    if(voice.pan)voice.pan.pan.value=panFor(dx);
  }
  function update(hero,tram,t){
    if(closed||disabled)return;
    if(!hero||!tram||globalThis.document?.hidden||globalThis.RPG?.paused||
       typeof AC==='undefined'||!AC||AC.state!=='running'||typeof master==='undefined'||!master){
      if(previousTime!==null)silence();
      return;
    }
    if(!mixer||mixer.context!==AC||mixer.masterBus!==master)attach(AC,master);
    const fx=FORGE_LOCATION.x-hero.x,fr=Math.hypot(fx,(FORGE_LOCATION.y-hero.gy)/depth);
    strike(t,fx,fr);previousTime=t;
    const now=mixer.context.currentTime;
    if(now-lastTick<.09)return;
    lastTick=now;
    const volume=mixer.mix.gain;
    // Even if opening a menu stops the renderer entirely, the room goes quiet.
    volume.cancelScheduledValues(now);volume.setTargetAtTime(1,now,.07);
    volume.setTargetAtTime(0,now+.66,.10);
    let stopRange=Infinity,stopX=0;
    for(const p of stops){
      const dx=p.x-hero.x,range=Math.hypot(dx,(p.y-.13*p.h-hero.gy)/depth);
      if(range<stopRange){stopRange=range;stopX=dx;}
    }
    const roof=attenuation(stopRange,430),forge=attenuation(fr,500);
    const tx=tram.x-hero.x,tr=Math.hypot(tx,tram.z-hero.gy/depth,tram.y-(hero.groundHeight??0)-85);
    const wheel=attenuation(tr,680);
    position('terminus-rain',t,.28-.075*roof,0,6900-2300*roof);
    position('platform-roof',t,.40*roof,panFor(stopX),1000+3600*roof);
    position('elevated-wheels',t,.56*wheel,panFor(tx),840+3100*wheel);
    position('forge-draught',t,.37*forge,panFor(fx),1050+2300*forge);
  }
  function onVisibility(){if(globalThis.document?.hidden)silence();}
  globalThis.document?.addEventListener('visibilitychange',onVisibility);
  return {update,dispose(){
    closed=true;
    globalThis.document?.removeEventListener('visibilitychange',onVisibility);
    release();
  }};
}
