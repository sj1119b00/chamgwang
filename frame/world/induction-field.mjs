// Oscillating corona, dust motes and the transformer hum share the envelope of the field windings.
export function magneticField(T,pivot){
  const group=new T.Group();pivot.add(group);
  const pos=new Float32Array(4*59*6);
  const arcs=new T.BufferGeometry();
  const attr=new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage);
  arcs.setAttribute('position',attr);arcs.boundingSphere=new T.Sphere(new T.Vector3(),269);
  const light=new T.LineBasicMaterial({color:0x81d9ff,transparent:true,opacity:.86,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false});
  group.add(new T.LineSegments(arcs,light));
  // A radial luminance profile models lens scatter around the small, intense core.
  const n=64,rgba=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const d=Math.hypot((x+.5)/n*2-1,(y+.5)/n*2-1),i=4*(y*n+x);
    rgba[i]=58;rgba[i+1]=145;rgba[i+2]=255;rgba[i+3]=Math.round(255*Math.max(0,Math.exp(-5.6*d*d)-.004));
  }
  const texture=new T.DataTexture(rgba,n,n);texture.colorSpace=T.SRGBColorSpace;
  texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
  const glow=new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,opacity:.34,
    blending:T.AdditiveBlending,toneMapped:false});
  const sprite=new T.Sprite(glow);sprite.scale.set(700,700,1);group.add(sprite);
  // Hide the sprite during the occlusion read as well as translucent meshes.
  sprite.userData.ignoreActorDepth=true;
  const tilt=Array.from({length:4},(_,i)=>[Math.sin(i*.88+.39),Math.cos(i*.88+.39)]);
  function point(offset,i,t,phase){
    const a=(i*.43+t*5.22+phase*.19),r=182+14*Math.sin(t*18+i+phase*1.8);
    const u=r*Math.cos(a),v=r*Math.sin(a);
    const k=6*Math.sin(t*52-phase*4+i*2)+3*Math.sin(t*94+phase);
    pos[offset]=u+k;pos[offset+1]=v*tilt[i][0]+Math.sin(t*13+phase)*14;pos[offset+2]=v*tilt[i][1]+k;
  }
  let audio=null;
  function stopSound(){
    if(!audio)return;
    for(const osc of audio.oscs){osc.stop();osc.disconnect();}
    audio.mix.disconnect();audio.pan?.disconnect();audio=null;
  }
  function hum(dx,dz,charge){
    if(typeof AC==='undefined'||AC?.state!=='running'||typeof master==='undefined'||!master)return;
    const distance=Math.hypot(dx,dz),audible=distance<2200&&!document.hidden&&!RPG.paused;
    if(!audio&&audible){
      const mix=AC.createGain(),pan=AC.createStereoPanner?.();mix.gain.value=0;
      if(pan){mix.connect(pan);pan.connect(master);}else mix.connect(master);
      const oscs=[50,100.24,151.4].map((freq,i)=>{
        const osc=AC.createOscillator();osc.type=i===0?'triangle':'sine';osc.frequency.value=freq;osc.connect(mix);osc.start();return osc;
      });
      audio={mix,pan,oscs,quietSince:null};
    }
    if(!audio)return;
    if(!audible){
      if(audio.quietSince===null){
        audio.quietSince=AC.currentTime;audio.mix.gain.setTargetAtTime(0,AC.currentTime,.18);
      }else if(AC.currentTime-audio.quietSince>1.2)stopSound();
      return;
    }
    audio.quietSince=null;
    audio.mix.gain.setTargetAtTime(.023*(1+charge*.25)/(1+(distance/565)**2),AC.currentTime,.18);
    if(audio.pan)audio.pan.pan.setTargetAtTime(Math.min(.82,Math.max(-.82,dx/930)),AC.currentTime,.13);
    audio.oscs[2].frequency.setTargetAtTime(151.4+charge*7,AC.currentTime,.8);
  }
  return {update(age,charge,dx,dz){
    for(let i=0,at=0;i<4;i++){
      point(at,i,0,age);
      for(let j=1;j<=59;j++){
        point(at+3,i,j/59,age);at+=6;
        if(j<59){pos[at]=pos[at-3];pos[at+1]=pos[at-2];pos[at+2]=pos[at-1];}
      }
    }
    attr.needsUpdate=true;
    glow.opacity=.32+.045*Math.sin(age*3.1)+charge*.10;
    light.opacity=.58+Math.sin(age*1.7)**2*.31;
    hum(dx,dz,charge);
  },dispose(){stopSound();arcs.dispose();light.dispose();glow.dispose();texture.dispose();pivot.remove(group);}};
}
