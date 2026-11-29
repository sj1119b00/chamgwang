// Local origin is the existing observation wheel's axle. The rim leans with the
// damaged bearings. Passenger cabins hang in gravity coordinates under their pins.
export function observationWheel(T, art) {
  const x = -864, gy = -82, z = gy / .58;
  const axleHeight = art.floor(x, gy) + 463;
  const axis = new T.Quaternion().setFromEuler(new T.Euler(-.14, -.31, -.22));
  const vec = (a, b, c) => new T.Vector3(a, b, c);
  const radial = (angle, radius, depth) =>
    vec(Math.cos(angle) * radius, Math.sin(angle) * radius, depth).applyQuaternion(axis);
  const plane = (px, py, depth) => vec(px, py, depth).applyQuaternion(axis);
  const palette = {
    iron: 0x4f5056, dark: 0x393b41, oxide: 0x875444, worn: 0xae8267,
    ivory: 0xc4b392, maroon: 0x864750, sage: 0x728784, brass: 0xb08f61
  };
  const p = [], n = [], colors = [], uv = [], colorCache = new Map();
  const e1 = new T.Vector3(), e2 = new T.Vector3(), normal = new T.Vector3();
  function face(a, b, c, tint) {
    normal.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
    if (normal.lengthSq() < .00001) return;
    normal.normalize();
    if (!colorCache.has(tint)) colorCache.set(tint, new T.Color(tint));
    const color = colorCache.get(tint);
    for (const v of [a, b, c]) {
      p.push(v.x, v.y, v.z); n.push(normal.x, normal.y, normal.z);
      colors.push(color.r, color.g, color.b); uv.push(v.x / 128, v.y / 128);
    }
  }
  function quad(a, b, c, d, tint) {
    face(a, b, c, tint); face(a, c, d, tint);
  }
  // The caps wind away from the extrusion. Rings share the same winding.
  function sweep(first, last, tint, sideTints) {
    for (let i = 1; i < first.length - 1; i++) {
      face(first[0], first[i + 1], first[i], tint);
      face(last[0], last[i], last[i + 1], tint);
    }
    for (let i = 0; i < first.length; i++) {
      const j = (i + 1) % first.length;
      quad(first[i], first[j], last[j], last[i], sideTints?.[i] ?? tint);
    }
  }
  const {iron, dark, oxide, worn, ivory, maroon, sage, brass} = palette;
  function member(a, b, width, depth, tint) {
    const along = b.clone().sub(a).normalize();
    const side = vec(0, 0, 1);
    if (Math.abs(along.z) > .92) side.set(0, 1, 0);
    side.cross(along).normalize().multiplyScalar(width / 2);
    const top = new T.Vector3().crossVectors(along, side).normalize().multiplyScalar(depth / 2);
    const corners = center => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j]) =>
      center.clone().addScaledVector(side, i).addScaledVector(top, j));
    sweep(corners(a), corners(b), tint);
  }
  function ringSector(a, b, inner, outer, back, front, tint) {
    const corners = d => [radial(a, inner, d), radial(a, outer, d),
      radial(b, outer, d), radial(b, inner, d)];
    sweep(corners(back), corners(front), tint);
  }
  const sector = Math.PI * 2 / 48;
  for (let i = 0; i < 48; i++) {
    if (i >= 38 && i <= 40) continue;
    const a = i * sector, b = a + sector;
    const finish = [oxide, iron, iron, oxide, worn, iron][i % 6];
    for (const s of [-1, 1]) {
      const depth = s * 32;
      ringSector(a, b, 410, 420, depth - 5, depth + 5, finish);
      ringSector(a, b, 377, 385, depth - 4, depth + 4, finish);
      member(radial(a, 381, depth), radial(b, 415, depth), 7, 6, i % 3 ? oxide : worn);
      if (!(i % 2)) member(radial(a, 380, depth), radial(a, 417, depth), 8, 7, dark);
    }
    // The transverse V-brace is particularly visible along the upper silhouette.
    member(radial(a, 413, -32), radial(a, 413, 32), 7, 7, iron);
    if (!(i % 2)) member(radial(a, 413, -30), radial(b, 413, 30), 6, 7, oxide);
    if (!(i % 4)) {
      for (const s of [-1, 1]) {
        member(radial(a, 379, s*31), radial(a - .17, 74, s*60), 7, 6, iron);
        member(radial(a, 379, s*31), radial(a + .17, 74, s*60), 4, 5, oxide);
      }
    }
  }
  // At both ends of the collapsed sector the bent flange peels off the rim.
  for (const [a, dir, length] of [[38*sector, 1, 21], [41*sector, -1, 15]]) {
    for (const d of [-32, 32]) {
      const end = radial(a + dir * .067, 400, d + Math.sign(d) * 9);
      member(radial(a, 415, d), end, 10, 7, worn);
      member(end, end.clone().add(vec(dir*7, -length, 4)), 6, 5, oxide);
    }
  }
  // Large open geared crown and pierced webs, separate from the narrow axle.
  for (let i = 0; i < 24; i++) {
    const a = i * sector * 2, b = a + sector * 2;
    ringSector(a, b, 59, 75, 44, 60, i%5 === 0 ? oxide : iron);
    ringSector(a, b, 57, 69, -59, -46, oxide);
    ringSector(a+.028, b-.035, 74, 81, 47, 57, i%3 ? worn : oxide);
    if (!(i%3)) {
      member(radial(a, 21, 51), radial(a+.14, 62, 51), 10, 9, dark);
      member(radial(a, 21, -51), radial(a+.14, 60, -51), 8, 8, iron);
    }
  }
  function drum(radius, back, front, tint) {
    const ring = d => Array.from({length:16}, (_,i) => radial(i*Math.PI/8, radius, d));
    sweep(ring(back), ring(front), tint);
  }
  drum(19, -88, 88, dark); drum(28, 60, 71, brass); drum(23, 71, 88, iron);
  // Four original foot locations. Each leg retains its former section at
  // pavement level and fans out around the bearing higher up.
  for (const d of [-1, 1]) {
    const bearing = plane(0, 0, d*81);
    for (const k of [-1, 1]) {
      const foot = vec(k*230, art.floor(x+k*230, gy+d*66) - axleHeight, d*110);
      const yoke = foot.clone().lerp(bearing, .54);
      member(foot, yoke, 21, 29, oxide);
      const knee = yoke.clone().add(vec(k*23, 4, 0));
      member(yoke, bearing, 26, 23, iron);
      member(knee, bearing.clone().add(vec(0, -33, 0)), 15, 18, worn);
      member(yoke, knee, 16, 18, oxide);
    }
  }
  // Open gondolas. The sheet-metal skirting has a tapered chine; the roof
  // curves over the two windows and one roof panel was torn off.
  for (const [slot, tint, lean] of [[1,maroon,-.04],[7,sage,.085],[13,maroon,-.06],
    [19,ivory,.03],[25,sage,-.12],[31,maroon,.065],[44,ivory,-.13]]) {
    const pin = radial(slot*sector, 393, 0);
    const cabinRot = new T.Quaternion().setFromEuler(new T.Euler(0,-.31,lean));
    const cab = (cx,cy,cz) => vec(cx,cy,cz).applyQuaternion(cabinRot).add(pin);
    for (const s of [-1,1]) {
      member(cab(0,0,s*19), cab(-20,-33,s*19), 5, 5, iron);
      member(cab(0,0,s*19), cab(20,-33,s*19), 5, 5, iron);
    }
    const hull = d => [[-31,-58],[-24,-70],[22,-70],[31,-57],[31,-50],[-31,-50]].map(([u,h])=>cab(u,h,d));
    sweep(hull(-21),hull(21),tint,[dark,oxide,dark,tint,ivory,tint]);
    for (const d of [-20,20]) {
      member(cab(-30,-51,d),cab(30,-51,d),3,4,ivory);
      for (const u of [-27,0,27]) member(cab(u,-50,d),cab(u,-30,d),3.4,4,iron);
    }
    if (slot !== 25) {
      const roof = d => [[-32,-32],[31,-32],[25,-26],[0,-23],[-26,-26]].map(([u,h])=>cab(u,h,d));
      sweep(roof(-23),roof(23),tint,[dark,ivory,tint,tint,ivory]);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  const material = new T.MeshStandardMaterial({
    name:'Avon observation wheel / oxide and enamel', vertexColors:true,
    roughness:.76,metalness:.38
  });
  const mesh = art.mesh(geometry,material,x,axleHeight,z);
  mesh.name='Avon observation wheel';
  return mesh;
}
