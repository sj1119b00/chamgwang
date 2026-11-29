import {createSpinifex} from './spinifex.mjs';

// The point locations are authored in the campaign map's compressed ground plane.
// Blender uses metres. The field renderer expresses its uncompressed floor and height in game units.
const MODEL_URL = new URL('../../assets/campaign/world/pilbara/quarry.glb', import.meta.url).href;
const SQUASH = .58;
const MACHINE_SCALE = 54;
const CALIBRATION = [
  {staticMesh:'InductionYoke', rotor:'InductionArm', axis:'y', speed:.32, yaw:-.16, lamp:2.81},
  {staticMesh:'DistributionStator', rotor:'Commutator', axis:'z', speed:.56, yaw:.26, lamp:.72},
  {staticMesh:'TestArch', rotor:'BoundaryInductor', axis:'y', speed:.41, yaw:-.08, lamp:1.15}
];

function disposeKit(scene) {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  scene.traverse(node => {
    if (node.geometry) geometries.add(node.geometry);
    if (node.material) for (const mat of [].concat(node.material)) materials.add(mat);
  });
  for (const mat of materials) {
    for (const value of Object.values(mat)) if (value?.isTexture) textures.add(value);
    mat.dispose();
  }
  const bitmaps = new Set();
  for (const tex of textures) {
    if (tex.image?.close) bitmaps.add(tex.image);
    tex.dispose();
  }
  for (const image of bitmaps) image.close();
  for (const geo of geometries) geo.dispose();
}

function fallingOre(T) {
  // Coarse spoil from the return belt. A single instanced draw for the whole stream.
  const geometry = new T.DodecahedronGeometry(1, 0);
  const material = new T.MeshStandardMaterial({color:0x915735, roughness:.96});
  const pieces = new T.InstancedMesh(geometry, material, 17);
  pieces.name = 'Discharge at the head pulley';
  pieces.instanceMatrix.setUsage(T.DynamicDrawUsage);
  pieces.boundingSphere = new T.Sphere(new T.Vector3(12, 2, 0), 3);
  const pose = new T.Object3D();
  function update(time) {
    for (let i = 0; i < pieces.count; i++) {
      const t = (time * .68 + i * .618034) % 1;
      const scatter = Math.sin(i * 1.73);
      pose.position.set(11.74 + (1.13 + scatter * .13) * t, 3.26 - 3.22 * t*t, scatter * (.51 + t*.19));
      pose.rotation.set(i + t*2.9, i*1.21 + t*1.6, t*3);
      const r = .085 + (i%4)*.032;
      pose.scale.set(r, r*.65, r*.84);
      pose.updateMatrix();
      pieces.setMatrixAt(i, pose.matrix);
    }
    pieces.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return {pieces, update};
}

function driveAmbience(context, output) {
  // The drive, reduction gear and a bucket touching the seam share one loop.
  // Its period is one tooth pitch at the same angular velocity as the wheel.
  const interval = Math.PI * 2 / (12 * .235);
  const sampleRate = 16000;
  const frames = Math.round(interval * sampleRate);
  const sample = context.createBuffer(1, frames, sampleRate);
  const data = sample.getChannelData(0);
  let grain = 0, seed = 6;
  for (let i = 0; i < frames; i++) {
    const phase = i / frames, cycle = Math.PI * 2 * phase;
    const pulse = (1 - Math.cos(phase * Math.PI * 12)) * .5;
    const ring = Math.exp(-phase*38) * Math.min(1, phase*220);
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    grain = .89*grain + .11*(seed/2147483648 - 1);
    const motor = .46*Math.sin(123*cycle) + .21*Math.sin(246*cycle) + .06*Math.sin(393*cycle);
    const clutch = .45*Math.sin(363*cycle) + .24*Math.sin(799*cycle) + grain * 1.6;
    data[i] = motor*(.63+.12*pulse) + ring*clutch + grain * .22*Math.sin(Math.PI*phase)**2;
  }
  const source = context.createBufferSource(), gain = context.createGain();
  const pan = context.createStereoPanner?.();
  source.buffer = sample;
  source.loop = true;
  gain.gain.value = 0;
  source.connect(gain);
  if (pan) gain.connect(pan).connect(output);
  else gain.connect(output);
  source.start();
  let next = 0;
  return {
    mix(distance, lateral, active) {
      const now = context.currentTime;
      if (now < next) return;
      next = now + .10;
      const amount = Math.max(0, 1 - distance/1600);
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(active ? .12*amount*amount : 0, now, .065);
      // A suspended render loop also fades when the app or tab loses focus.
      gain.gain.setTargetAtTime(0, now+.28, .075);
      if (pan) pan.pan.setTargetAtTime(Math.max(-.72,Math.min(.72,lateral/850)),now,.16);
    },
    close() {
      source.stop();
      source.disconnect();
      gain.disconnect();
      pan?.disconnect();
    }
  };
}

export function createQuarryArt(T, map, terrain, GLTFLoader) {
  const root = new T.Group();
  root.name = 'Pilbara ore works';
  const origin = map.regional.sites.O;
  const grass = createSpinifex(T,root,origin,(x,gy)=>terrain.height(x,gy));
  let released = false, rotor, ore, source, drive, gauge, gateTimer, doorway, mountAdit, doorTravel=0, elapsed = 0;
  const stations = [];
  const localResources=[];
  function place(obj, x, gy, meters, yaw) {
    const wx = origin.x + x, wy = origin.y + gy;
    obj.position.set(wx, terrain.height(wx, wy), wy / SQUASH);
    obj.scale.setScalar(meters);
    obj.rotation.y = yaw;
    root.add(obj);
    return obj;
  }
  const ready = new GLTFLoader().loadAsync(MODEL_URL).then(gltf => {
    source = gltf.scene;
    if (released) { disposeKit(source); return; }
    const clone = name => {
      const template = source.getObjectByName(name);
      if (!template) throw new Error('Missing quarry assembly ' + name);
      const result = template.clone();
      result.traverse(node => {
        if (!node.isMesh) return;
        node.castShadow = true;
        node.receiveShadow = true;
      });
      return result;
    };
    const machine = place(new T.Group(), 850, -750, MACHINE_SCALE, .065);
    machine.name = 'Bucket-wheel excavator 06';
    machine.add(clone('Carrier'));
    rotor = clone('Cutterwheel');
    machine.add(rotor);
    place(clone('TransferYard'),1120,-1125,55,-.29);
    place(clone('SupplyRack'),1230,-995,46,.27);
    place(clone('SupplyRack'),1330,-1007,40,-.12);
    const mill = place(new T.Group(), 1600, -2820, 41, -.26);
    mill.name = 'Ore sizing and transfer mill';
    mill.add(clone('Washery'));
    ore = fallingOre(T);
    mill.add(ore.pieces);
    gauge = new T.CylinderGeometry(.15,.18,.24,10);
    for (const [i,node] of (map.nodes || []).entries()) {
      const design = CALIBRATION[i];
      if (!design) continue;
      const base = place(new T.Group(),node.x-origin.x,node.y-origin.y,44,design.yaw);
      const spin = clone(design.rotor);
      base.add(clone(design.staticMesh),spin);
      const lens = new T.MeshStandardMaterial({color:0xffd397,emissive:0xffa53d,roughness:.36});
      const lamp = new T.Mesh(gauge,lens);
      lamp.position.set(0,design.lamp,1.15);
      base.add(lamp);
      stations.push({node,spin,design,lens});
    }
    place(clone('SurveyCabin'),-440,-125,50,.14);
    place(clone('SurveyMast'),-106,-285,54,-.12);
    place(clone('SupplyRack'),-355,156,41,.23);
    for(const stop of map.regional.shelters || []) {
      const x=stop.x-origin.x,gy=stop.y-origin.y;
      if(stop.kind==='middle') {
        place(clone('FieldWorkshop'),x-362,gy-127,54,.13);
        place(clone('SurveyMast'),x+320,gy-132,52,-.10);
      } else {
        place(clone('WatchShelter'),x+367,gy-150,59,-.24);
        place(clone('SurveyMast'),x-340,gy-119,46,-.20);
      }
      place(clone('SupplyRack'),x-257,gy+184,43,.28);
    }
    const transit = place(new T.Group(),280,150,53,-.17);
    transit.name='Rapid transit ring';
    transit.add(clone('TransitPad'));
    gateTimer={value:0};
    const aperture=new T.CircleGeometry(1.92,48);
    const field=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{phase:gateTimer},
      vertexShader:`varying vec2 fieldUv; void main(){fieldUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 fieldUv;uniform float phase;void main(){
        float r=length(fieldUv),a=atan(fieldUv.y,fieldUv.x),edge=pow(r,3.);
        float trail=pow(max(0.,sin(26.*r-1.6*phase+2.2*sin(a*3.+phase*.63))),5.);
        float ring=smoothstep(.84,.98,r)*(.6+.4*sin(a*5.+phase));
        gl_FragColor=vec4(mix(vec3(.025,.15,.15),vec3(.61,1.,.87),trail*.44+ring*.52),.26+edge*.55);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
    const energy=new T.Mesh(aperture,field);
    energy.position.set(0,3.07,-.63);
    transit.add(energy);
    localResources.push(aperture,field);
    mountAdit=()=>{
      const door=globalThis.PF?.road?.surveyDoors?.(map)?.out;
      if (!door) return;
      const [dx,dz]=door.dir;
      const tunnel=place(new T.Group(),door.x-origin.x+dx*190,door.y-origin.y+dz*190*SQUASH,65,Math.atan2(-dx,-dz));
      tunnel.name='Boundary test chamber return drift';
      tunnel.add(clone('OreReturnAdit'));
      const slat=new T.BoxGeometry(6.14,.21,.19);
      const iron=new T.MeshStandardMaterial({color:0x615248,metalness:.43,roughness:.63});
      const bars=new T.InstancedMesh(slat,iron,9),pose=new T.Object3D();
      for(let i=0;i<9;i++){
        pose.position.set(0,i*.35+.12,.32);
        pose.scale.x=i>6?1-(i-6)*.09:1;
        pose.updateMatrix();
        bars.setMatrixAt(i,pose.matrix);
      }
      bars.castShadow=true;
      tunnel.add(bars);
      localResources.push(slat,iron,bars);
      doorway=bars;
      mountAdit=null;
    };
    mountAdit();
    root.userData.ready = true;
    map.environmentArtReady = true;
  }).catch(error => {
    root.userData.error = error.message;
    if (!released) console.error('Pilbara quarry', error);
  });
  function update(dt) {
    elapsed = (elapsed + dt) % 100000;
    grass.update(elapsed);
    if (gateTimer) gateTimer.value=elapsed;
    if (mountAdit) mountAdit();
    if (doorway) {
      const open = Boolean(map.won || map.free);
      doorTravel += ((open?1:0)-doorTravel)*Math.min(1,dt*2);
      doorway.position.y=doorTravel*3.25;
      doorway.visible=doorTravel<.997;
    }
    if (rotor) rotor.rotation.z = -elapsed * .235;
    if (ore) ore.update(elapsed);
    for (const {node,spin,design,lens} of stations) {
      const progress = node.progress || 0;
      spin.rotation[design.axis] += dt*design.speed*(node.done ? .25 : 1+progress*2.1);
      lens.emissive.setHex(node.done?0x6cddc5:0xffa53d);
      lens.emissiveIntensity = node.done ? .8 : .42 + .19*Math.sin(elapsed*2) + progress*1.3;
    }
    // Use the game's unlocked audio context and master volume bus.
    if (rotor && typeof AC !== 'undefined' && AC?.state === 'running' && typeof pl !== 'undefined') {
      const lateral = origin.x + 210 - pl.x;
      const distance = Math.hypot(lateral, (origin.y - 725 - pl.gy)/SQUASH);
      if (!drive && distance < 1600 && typeof master !== 'undefined' && master) drive = driveAmbience(AC, master);
      drive?.mix(distance, lateral, !window.RPG?.paused && !document.hidden);
    }
  }
  function dispose() {
    if (released) return;
    released = true;
    map.environmentArtReady = false;
    grass.dispose();
    drive?.close();
    for (const {lens} of stations) lens.dispose();
    gauge?.dispose();
    for (const asset of localResources) asset.dispose();
    if (source) disposeKit(source);
    if (ore) {
      ore.pieces.geometry.dispose();
      ore.pieces.material.dispose();
      ore.pieces.dispose();
    }
    root.clear();
  }
  return {root, ready, update, dispose};
}
