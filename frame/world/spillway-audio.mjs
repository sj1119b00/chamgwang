// Old concrete races produce a distant low wash; the nearby overflow adds the higher rush.
// Use the game's already-unlocked effects mixer so its volume and mute settings still apply.
export function spillwayAudio(origin){
  let sound=null,last=-Infinity;
  function dispose(){
    if(!sound)return;
    sound.noise.stop();for(const node of sound.nodes)node.disconnect();sound=null;
  }
  function tick(hero,drained,paused,impacts){
    if(typeof AC==='undefined'||!AC||AC.state!=='running'||typeof master==='undefined'||!master||typeof noiseBuf==='undefined'||!noiseBuf)return;
    const t=AC.currentTime;if(t-last<.15)return;last=t;
    if(!hero||paused||document.hidden){dispose();return;}
    const x=hero.x-origin.x,z=(hero.gy-origin.y)/.58;
    let energy=0,impactX=0,impactZ=0;
    for(const contact of impacts||[]){
      const weight=contact.z*contact.w;
      energy+=weight;impactX+=weight*contact.x;impactZ+=weight*contact.y;
    }
    // The native streambed still burbles when the upper overflow runs dry.
    const power=Math.min(1,energy/44),creekX=(impactX-950*6)/(energy+6),creekZ=(impactZ+210/.58*6)/(energy+6);
    const high=Math.hypot(x-770,z+825/.58),low=Math.hypot(x-creekX,z-creekZ);
    if(Math.min(high,low)>2750){dispose();return;}
    if(!sound){
      const noise=AC.createBufferSource(),race=AC.createBiquadFilter(),creek=AC.createBiquadFilter();
      const spill=AC.createGain(),seep=AC.createGain(),upperPan=AC.createStereoPanner?.(),lowerPan=AC.createStereoPanner?.();
      noise.buffer=noiseBuf;noise.loop=true;race.type='lowpass';creek.type='bandpass';creek.Q.value=.57;
      spill.gain.value=seep.gain.value=0;noise.connect(race);race.connect(spill);noise.connect(creek);creek.connect(seep);
      spill.connect(upperPan||master);seep.connect(lowerPan||master);
      upperPan?.connect(master);lowerPan?.connect(master);
      noise.start();sound={noise,race,creek,spill,seep,upperPan,lowerPan,nodes:[noise,race,creek,spill,seep,upperPan,lowerPan].filter(Boolean)};
    }
    sound.race.frequency.setTargetAtTime(1200-drained*390,t,.22);
    sound.creek.frequency.setTargetAtTime(2030-735*power+105*Math.sin(t*.72),t,.22);
    const a=.086*(1-drained*.26)/(1+(high/820)**2),b=(.023+.066*power)/(1+(low/480)**2);
    for(const [g,amount] of [[sound.spill.gain,a],[sound.seep.gain,b]]){
      g.cancelScheduledValues(t);g.setTargetAtTime(amount,t,.19);g.setTargetAtTime(0,t+1,.18);
    }
    sound.upperPan?.pan.setTargetAtTime(Math.max(-.8,Math.min(.8,(770-x)/820)),t,.22);
    sound.lowerPan?.pan.setTargetAtTime(Math.max(-.8,Math.min(.8,(creekX-x)/480)),t,.22);
  }
  return {tick,dispose};
}
