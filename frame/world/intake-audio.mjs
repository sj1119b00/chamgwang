// Bearings and falling water on the game's own effects bus. Web Audio is already
// unlocked by the regular player entry; a preview or a closed context stays quiet.
export function intakeAudio(site){
  let circuit=null,last=-Infinity;
  function dispose(){
    if(!circuit)return;
    circuit.water.stop();circuit.pump.stop();
    for(const node of circuit.nodes)node.disconnect();
    circuit=null;
  }
  function update(x,y,height,pressure){
    if(typeof AC==='undefined'||!AC||AC.state!=='running'||typeof master==='undefined'||!master||typeof noiseBuf==='undefined'||!noiseBuf)return;
    const now=AC.currentTime;
    if(now-last<.14)return;
    last=now;
    const dx=site.x-x,dz=(site.y-y)/.58,r=Math.hypot(dx,dz,(site.h-height)*1.75);
    if(r>1900||document.hidden||RPG.paused){dispose();return;}
    if(!circuit){
      const water=AC.createBufferSource(),pump=AC.createOscillator(),filter=AC.createBiquadFilter();
      const bearing=AC.createGain(),mix=AC.createGain(),pan=AC.createStereoPanner?.();
      water.buffer=noiseBuf;water.loop=true;filter.type='bandpass';filter.Q.value=.72;
      water.connect(filter);filter.connect(mix);pump.type='triangle';pump.connect(bearing);bearing.connect(mix);
      bearing.gain.value=.24;mix.gain.value=0;
      if(pan){mix.connect(pan);pan.connect(master);}else mix.connect(master);
      water.start();pump.start();
      circuit={water,pump,filter,mix,pan,nodes:[water,pump,filter,bearing,mix,...(pan?[pan]:[])]};
    }
    const gain=circuit.mix.gain;
    // When simulation frames stop, release the bed even if the pause menu stops the renderer.
    gain.cancelScheduledValues(now);gain.setTargetAtTime(.055/(1+(r/510)**2),now,.10);
    gain.setTargetAtTime(0,now+1,.15);
    circuit.filter.frequency.setTargetAtTime(630+pressure*910,now,.25);
    circuit.pump.frequency.setTargetAtTime(43+pressure*20,now,.21);
    if(circuit.pan)circuit.pan.pan.setTargetAtTime(Math.max(-.78,Math.min(.78,dx/960)),now,.19);
  }
  return {dispose,update};
}
