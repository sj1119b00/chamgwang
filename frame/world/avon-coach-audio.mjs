// The locomotive and platform use the same local XYZ as the visible railway.
// Audio is turned on by the game's regular gesture handler in engine/core.js.
export function coachAudio(origin,station){
  let bed=null,bell=null,previousPhase=null,last=-Infinity,closed=false;
  const clampPan=x=>Math.max(-.85,Math.min(.85,x/720));

  function releaseBed(){
    if(!bed)return;
    bed.noise.stop();bed.motor.stop();
    for(const node of bed.nodes)node.disconnect();
    bed=null;
  }
  function releaseBell(){
    if(!bell)return;
    const {sources,nodes}=bell;bell=null;
    for(const source of sources){source.onended=null;source.stop();}
    for(const node of nodes)node.disconnect();
  }
  function createBed(ac,bus,noiseBuffer){
    const noise=ac.createBufferSource(),wheel=ac.createBiquadFilter(),brake=ac.createBiquadFilter();
    const motor=ac.createOscillator(),traction=ac.createGain(),roll=ac.createGain(),air=ac.createGain();
    const pan=ac.createStereoPanner?.(),out=pan||bus;
    noise.buffer=noiseBuffer;noise.loop=true;
    wheel.type='lowpass';wheel.Q.value=.82;brake.type='bandpass';brake.Q.value=.75;
    motor.type='triangle';traction.gain.value=.22;roll.gain.value=air.gain.value=0;
    noise.connect(wheel);wheel.connect(roll);motor.connect(traction);traction.connect(roll);
    noise.connect(brake);brake.connect(air);roll.connect(out);air.connect(out);pan?.connect(bus);
    noise.start();motor.start();
    return {ac,bus,noise,motor,wheel,brake,roll,air,pan,nodes:[noise,wheel,brake,motor,traction,roll,air,pan].filter(Boolean)};
  }
  function strike(ac,bus,x,level){
    releaseBell();
    const pan=ac.createStereoPanner?.(),sources=[],nodes=pan?[pan]:[],now=ac.currentTime;
    if(pan){pan.pan.value=clampPan(x);pan.connect(bus);}
    // Two inharmonic modes of a struck station bell. The brighter mode dies first.
    for(const [hz,gain,tail] of [[725,.082,.94],[1817,.033,.32]]){
      const tone=ac.createOscillator(),envelope=ac.createGain();
      tone.type='sine';tone.frequency.value=hz;
      envelope.gain.setValueAtTime(.0001,now);
      envelope.gain.exponentialRampToValueAtTime(Math.max(.0002,level*gain),now+.008);
      envelope.gain.exponentialRampToValueAtTime(.0001,now+tail);
      tone.connect(envelope);envelope.connect(pan||bus);tone.start();tone.stop(now+tail+.02);
      sources.push(tone);nodes.push(tone,envelope);
    }
    bell={sources,nodes};
    sources[0].onended=()=>{
      for(const node of nodes)node.disconnect();
      bell=null;
    };
  }
  function follow(gain,value,now){
    gain.cancelScheduledValues(now);gain.setTargetAtTime(value,now,.075);
    // Also release if the renderer is paused before we get another update.
    gain.setTargetAtTime(0,now+.5,.12);
  }
  function update(train,coach,hero){
    if(closed)return;
    const phase=train?.phase,changed=phase!==previousPhase;
    const arrival=previousPhase==='brake'&&phase==='dwell';previousPhase=phase;
    if(!hero||!coach||!train||globalThis.document?.hidden||globalThis.RPG?.paused||
       typeof AC==='undefined'||!AC||AC.state!=='running'||typeof master==='undefined'||!master||
       typeof noiseBuf==='undefined'||!noiseBuf){
      releaseBed();releaseBell();last=-Infinity;return;
    }
    if(bed&&(bed.ac!==AC||bed.bus!==master)){releaseBed();releaseBell();last=-Infinity;}
    const now=AC.currentTime;
    if(!changed&&now>=last&&now-last<.075)return;
    last=now;
    const x=hero.x-origin.x,z=(hero.gy-origin.y)/.58,ear=(hero.groundHeight??0)+78;
    const dx=coach.x-x,range=Math.hypot(dx,coach.z-z,coach.y-ear);
    const [sx,sy,sh]=station.anchor;
    if(arrival){
      const distance=Math.hypot(sx-x,sy/.58-z,sh+station.sill-ear);
      if(distance<1800)strike(AC,master,sx-x,1/(1+(distance/535)**2));
    }
    if(range>1800){releaseBed();return;}
    const speed=Math.min(1,Math.max(0,train.speed/station.cruise));
    const door=phase==='dwell'?Math.sin(Math.PI*train.doors):0;
    const brake=phase==='brake'?Math.sin(Math.PI*Math.sqrt(1-speed))*.76:0;
    if(!bed&&speed<.001&&door<.001&&brake<.001)return;
    bed??=createBed(AC,master,noiseBuf);
    const level=1/(1+(range/490)**2),joint=.83+.17*Math.cos(train.position*2*Math.PI*103);
    bed.motor.frequency.setTargetAtTime(37+speed*44,now,.10);
    bed.wheel.frequency.setTargetAtTime(175+speed*555,now,.12);
    bed.brake.frequency.setTargetAtTime(1700+speed*1100,now,.12);
    bed.pan?.pan.setTargetAtTime(clampPan(dx),now,.12);
    follow(bed.roll.gain,level*.10*speed*joint,now);
    follow(bed.air.gain,level*(.15*brake+.10*door),now);
  }
  function dispose(){closed=true;releaseBed();releaseBell();}
  return {update,dispose};
}
