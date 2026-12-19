// Detail and life: dresses the world built in world.js and keeps it moving.
// Outside: grass with mown stripes and patches, grass tufts, hedges and flower beds, street furniture
// (trash cans, hydrants, bike racks, newspaper boxes, a bus stop, street signs, working traffic lights,
// lamp-post banners), awnings and rooftop units, clouds, students walking the sidewalks, people on
// benches and cars driving Main Street and Knoblock that stop at red lights and for you.
// Inside: banners in the rafters and players shooting around in the bowl, a busier Corner Mart,
// a livelier Eight Ball Hall, and people in the arena lobby.
import * as THREE from 'three';
import { MAT, canvasTex, M, makeCar } from './world.js';
import { makePerson } from './people.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const SKINS = ['fair', 'light', 'medium', 'tan', 'brown', 'darkBrown'], HAIRS = ['black', 'brown', 'darkBrown', 'lightBrown', 'blonde', 'auburn'];
const STYLES = ['short', 'buzz', 'curly', 'long', 'shaggy', 'sideswept', 'earLength'];
const SHIRTS = ['orange', 'black', 'white', 'gray', 'navy', 'teal', 'red', 'green', 'maroon', 'blue', 'cream', 'yellow', 'purple', 'pink', 'charcoal'];
const PANTS = ['navy', 'black', 'denim', 'khaki', 'charcoal', 'gray'];
const randomLook = () => ({ skin: pick(SKINS), hair: pick(HAIRS), hairStyle: pick(STYLES), shirt: pick(SHIRTS), pants: pick(PANTS), shoes: pick(['white', 'black', 'gray', 'brown']), hoodie: Math.random() < .25, height: rnd(1.58, 1.92) });
function addBackpack(person, color) { const bp = new THREE.Mesh(new THREE.BoxGeometry(.26, .32, .14), M({ color, roughness: .8 })); bp.position.set(0, .3, -.17); bp.castShadow = true; person.p.torso.add(bp); }

/* ---------- materials ---------- */
function grassMaterial() {
  const fine = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#6a9c44'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const v = Math.random(); g.fillStyle = v < .33 ? 'rgba(42,74,26,.35)' : v < .66 ? 'rgba(120,160,70,.3)' : 'rgba(80,118,46,.35)'; const x = Math.random() * w, y = Math.random() * h; g.fillRect(x, y, 1.2, 2 + Math.random() * 3); }
  });
  fine.repeat.set(70, 98); fine.needsUpdate = true;
  // big, soft patches and mown stripes, sampled by world position so they never tile visibly
  const patch = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 70, gr = g.createRadialGradient(x, y, 0, x, y, r); const dark = Math.random() < .55; gr.addColorStop(0, dark ? 'rgba(70,90,40,.28)' : 'rgba(255,250,200,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(0,30,0,.06)'; g.fillRect(x, 0, 16, h); }
  });
  patch.wrapS = patch.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: fine, roughness: 1 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.patchMap = { value: patch };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;\nuniform sampler2D patchMap;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= texture2D(patchMap, vWorldP.xz / 90.0).rgb * texture2D(patchMap, vWorldP.xz / 23.0 + 0.37).rgb * 1.3;');
  };
  return m;
}

/* ---------- small builders ---------- */
const mats = {};
const mm = (key, o) => mats[key] || (mats[key] = M(o));
function trashCan(A, x, z) {
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(.3, .27, .9, 14), mm('can', { color: '#24302c', roughness: .6, metalness: .4 })); body.position.y = .45 + .15; g.add(body);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .08, 14), mm('canLid', { color: '#1a1f1d', metalness: .5, roughness: .5 })); lid.position.y = 1.08; g.add(lid);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.305, .305, .1, 14), mm('canBand', { color: '#e0702b', roughness: .5 })); band.position.y = .85; g.add(band);
  g.traverse(o => o.castShadow = true); g.position.set(x, 0, z); A.add(g); A.collider(x - .3, x + .3, z - .3, z + .3, 1.2);
}
function hydrant(A, x, z) {
  const g = new THREE.Group(), red = mm('hyd', { color: '#b8322b', roughness: .45, metalness: .3 });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.13, .16, .6, 12), red); b.position.y = .45; g.add(b);
  const t = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 8, 0, 6.3, 0, 1.6), red); t.position.y = .75; g.add(t);
  for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .14, 8), red); n.rotation.z = Math.PI / 2; n.position.set(s * .17, .55, 0); g.add(n); }
  g.traverse(o => o.castShadow = true); g.position.set(x, .15, z); A.add(g); A.collider(x - .17, x + .17, z - .17, z + .17, .95);
}
function bike(color) {
  const g = new THREE.Group(), fr = mm('bike' + color, { color, metalness: .5, roughness: .4 }), tire = mm('tire', { color: '#111', roughness: .8 });
  for (const x of [-.5, .5]) { const w = new THREE.Mesh(new THREE.TorusGeometry(.32, .025, 6, 20), tire); w.position.set(x, .34, 0); g.add(w); }
  const tube = (a, b) => { const d = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, d.length(), 6), fr); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(m); };
  const V = (x, y) => new THREE.Vector3(x, y, 0);
  tube(V(-.5, .34), V(-.05, .34)); tube(V(-.05, .34), V(.35, .72)); tube(V(-.05, .34), V(-.18, .74)); tube(V(-.18, .74), V(.35, .72)); tube(V(-.5, .34), V(-.18, .74)); tube(V(.35, .72), V(.5, .34)); tube(V(.35, .72), V(.32, .9));
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .45, 6), fr); bar.rotation.x = Math.PI / 2; bar.position.set(.32, .9, 0); g.add(bar);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(.2, .04, .1), tire); seat.position.set(-.2, .78, 0); g.add(seat);
  return g;
}
function bikeRack(A, x, z, rotY = 0, n = 4) {
  const g = new THREE.Group(), steel = mm('steel', { color: '#9aa1a6', metalness: .8, roughness: .3 });
  for (let i = 0; i < n; i++) { const u = new THREE.Mesh(new THREE.TorusGeometry(.32, .025, 6, 16, Math.PI), steel); u.position.set(0, .15, (i - (n - 1) / 2) * .7); u.rotation.y = Math.PI / 2; g.add(u);
    if (Math.random() < .75) { const b = bike(pick(['#b2342b', '#2d6cb5', '#141619', '#3a9d5d', '#e6b422', '#e0702b', '#d8d8d8'])); b.position.set(rnd(-.05, .05), 0, (i - (n - 1) / 2) * .7 + .12); b.rotation.y = Math.PI / 2 + rnd(-.05, .05); g.add(b); } }
  g.traverse(o => o.castShadow = true); g.position.set(x, .15, z); g.rotation.y = rotY; A.add(g);
  const hw = rotY ? n * .35 : .6, hd = rotY ? .6 : n * .35; A.collider(x - hw, x + hw, z - hd, z + hd, 1);
}
function newsBox(A, x, z, color, label, rotY = 0) {
  const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .95, .45), mm('news' + color, { color, roughness: .5, metalness: .2 })); b.position.y = .62; g.add(b);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(.38, .28), M({ map: canvasTex(128, 96, (c, W, H) => { c.fillStyle = '#e8e4d8'; c.fillRect(0, 0, W, H); c.fillStyle = '#222'; c.font = '700 20px Oswald, sans-serif'; c.fillText(label, 8, 26); for (let i = 0; i < 5; i++) c.fillRect(8, 40 + i * 10, 80 + Math.random() * 30, 4); }) })); w.position.set(0, .8, .226); g.add(w);
  g.traverse(o => o.castShadow = true); g.position.set(x, .15, z); g.rotation.y = rotY; A.add(g); A.collider(x - .28, x + .28, z - .26, z + .26, 1.1);
}
function planter(A, x, z, w = 2.4, d = .9) {
  const g = new THREE.Group(); const box = new THREE.Mesh(new THREE.BoxGeometry(w, .5, d), MAT.stone); box.position.y = .25 + .15; g.add(box);
  const soil = new THREE.Mesh(new THREE.BoxGeometry(w - .12, .04, d - .12), mm('soil', { color: '#3a2a1e', roughness: 1 })); soil.position.y = .66; g.add(soil);
  const cols = ['#d94d6a', '#f2c14e', '#f28c38', '#b06ad9', '#f4f1ea', '#e0402b'];
  for (let i = 0; i < w * 9; i++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(.05, .09), 0), mm('flower' + (i % 6), { color: cols[i % 6], roughness: .7 })); f.position.set(rnd(-w / 2 + .12, w / 2 - .12), .74 + rnd(0, .12), rnd(-d / 2 + .12, d / 2 - .12)); g.add(f); }
  for (let i = 0; i < w * 3; i++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(.12, .2), 0), MAT.leaf); l.position.set(rnd(-w / 2 + .15, w / 2 - .15), .72, rnd(-d / 2 + .15, d / 2 - .15)); g.add(l); }
  g.traverse(o => o.castShadow = true); g.position.set(x, 0, z); A.add(g); A.collider(x - w / 2, x + w / 2, z - d / 2, z + d / 2, .65);
}
function streetSign(A, x, z, a, b) {
  const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 3, 8), MAT.metal); pole.position.y = 1.5; g.add(pole);
  const blade = (text, y, ry) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.3, .26, .02), M({ map: canvasTex(320, 64, (c, W, H) => { c.fillStyle = '#1f6b3a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#f2f0e7'; c.lineWidth = 3; c.strokeRect(3, 3, W - 6, H - 6); c.fillStyle = '#f2f0e7'; c.font = '700 38px Oswald, sans-serif'; c.textAlign = 'center'; c.fillText(text, W / 2, 46); }) })); m.position.y = y; m.rotation.y = ry; g.add(m); };
  blade(a, 3.05, 0); blade(b, 2.75, Math.PI / 2);
  g.position.set(x, .15, z); A.add(g);
}
function busStop(A, x, z) {
  const g = new THREE.Group(), glass = M({ color: '#a9c4d0', transparent: true, opacity: .35, roughness: .05, metalness: .2 }), frame = MAT.metal;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.6, .1, 1.5), mm('busRoof', { color: '#2a3134', metalness: .4 })); roof.position.set(0, 2.5, 0); g.add(roof);
  for (const sx of [-1.75, 1.75]) for (const sz of [-.65, .65]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.06, 2.5, .06), frame); p.position.set(sx, 1.25, sz); g.add(p); }
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.9, .03), glass); back.position.set(0, 1.3, -.65); g.add(back);
  const side = new THREE.Mesh(new THREE.BoxGeometry(.03, 1.9, 1.2), glass); side.position.set(-1.75, 1.3, 0); g.add(side);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, .06, .4), MAT.rail); seat.position.set(.2, .48, -.4); g.add(seat);
  const ad = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), M({ map: canvasTex(220, 300, (c, W, H) => { c.fillStyle = '#e0702b'; c.fillRect(0, 0, W, H); c.fillStyle = '#141619'; c.fillRect(0, H * .62, W, H); c.fillStyle = '#f2f0e7'; c.font = '700 34px Oswald, sans-serif'; c.textAlign = 'center'; c.fillText('HOME GAME', W / 2, H * .74); c.font = '600 22px Inter, sans-serif'; c.fillText('Saturday · 7 PM', W / 2, H * .84); c.fillText('Gallagher-Iba Arena', W / 2, H * .93); c.beginPath(); c.arc(W / 2, H * .32, 60, 0, 7); c.fillStyle = '#c4561c'; c.fill(); c.strokeStyle = '#141619'; c.lineWidth = 4; c.stroke(); c.beginPath(); c.moveTo(W / 2 - 60, H * .32); c.lineTo(W / 2 + 60, H * .32); c.moveTo(W / 2, H * .32 - 60); c.lineTo(W / 2, H * .32 + 60); c.stroke(); }), emissive: '#ffffff', emissiveIntensity: .0 }));
  ad.material.emissiveMap = ad.material.map; ad.material.emissiveIntensity = .25; ad.position.set(1.2, 1.3, -.63); g.add(ad);
  const sg = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .03), M({ map: canvasTex(128, 128, (c, W, H) => { c.fillStyle = '#1d3557'; c.fillRect(0, 0, W, H); c.fillStyle = '#f2f0e7'; c.font = '700 30px Oswald, sans-serif'; c.textAlign = 'center'; c.fillText('CAMPUS', W / 2, 52); c.fillText('BUS', W / 2, 92); }) })); sg.position.set(1.9, 2.2, .66); g.add(sg);
  g.traverse(o => o.castShadow = true); g.position.set(x, .15, z); A.add(g);
  A.collider(x - 1.8, x + 1.8, z - .7, z - .6, 2.5); A.collider(x - 1.8, x - 1.7, z - .7, z + .7, 2.5);
}
// a traffic signal: pole with two heads (one for each street); returns its lamp meshes so the cycle can light them
function signal(A, x, z, rx, rz) {
  const g = new THREE.Group(), dark = mm('sig', { color: '#1b1f22', roughness: .5 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 4.4, 10), dark); pole.position.y = 2.2; g.add(pole);
  const heads = [];
  for (const [dx, dz, ry] of [[rx, 0, rx > 0 ? Math.PI / 2 : -Math.PI / 2], [0, rz, rz > 0 ? 0 : Math.PI]]) {
    const h = new THREE.Group(); const box = new THREE.Mesh(new THREE.BoxGeometry(.36, 1, .3), dark); h.add(box);
    const lamps = ['#ff3a2a', '#ffc02a', '#38e060'].map((c, i) => { const l = new THREE.Mesh(new THREE.CircleGeometry(.11, 14), new THREE.MeshStandardMaterial({ color: '#222', emissive: c, emissiveIntensity: 0 })); l.position.set(0, .3 - i * .3, .16); h.add(l); return l; });
    h.position.set(dx * .3, 3.5, dz * .3); h.rotation.y = ry; g.add(h); heads.push(lamps);
  }
  g.traverse(o => o.castShadow = true); g.position.set(x, .15, z); A.add(g); A.collider(x - .12, x + .12, z - .12, z + .12, 4.4);
  return heads; // [mainStreetLamps, knoblockLamps]
}
function bushRow(A, pts, size = 1) { // hedges along a line of points, kept clear of doors
  pts = pts.filter(([x, z]) => !A.doors.some(d => Math.hypot(d.x - x - A.offset.x, d.z - z - A.offset.z) < 3.2));
  const geo = new THREE.IcosahedronGeometry(1, 1), inst = new THREE.InstancedMesh(geo, MAT.leaf, pts.length), inst2 = new THREE.InstancedMesh(geo, MAT.leaf2, pts.length), o = new THREE.Object3D();
  pts.forEach(([x, z], i) => { const s = size * rnd(.45, .7); o.position.set(x, s * .55, z); o.scale.set(s, s * .8, s); o.rotation.set(rnd(0, 3), rnd(0, 3), 0); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); o.position.set(x + rnd(-.3, .3), s * .8, z + rnd(-.3, .3)); o.scale.multiplyScalar(.7); o.updateMatrix(); inst2.setMatrixAt(i, o.matrix); });
  inst.castShadow = inst2.castShadow = true; inst.receiveShadow = true; A.add(inst); A.add(inst2);
}
const line = (x0, z0, x1, z1, step, skip = () => false) => { const out = [], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (!skip(x, z)) out.push([x, z]); } return out; };
function vertBanner(A, x, y, z, ry, colorA, colorB, text) {
  const tex = canvasTex(128, 320, (c, W, H) => { c.fillStyle = colorA; c.fillRect(0, 0, W, H); c.fillStyle = colorB; c.fillRect(0, H - 40, W, 40); c.fillStyle = '#f2f0e7'; c.save(); c.translate(W / 2 + 14, H / 2 - 20); c.rotate(-Math.PI / 2); c.font = '700 44px Oswald, sans-serif'; c.textAlign = 'center'; c.fillText(text, 0, 0); c.restore(); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(.6, 1.5), M({ map: tex, side: THREE.DoubleSide, roughness: .8 })); m.position.set(x, y, z); m.rotation.y = ry; A.add(m); return m;
}

/* ---------- the outside ---------- */
function dressOutside(A, ctx) {
  // ground
  for (const ch of A.group.children) if (ch.material === MAT.grass && ch.geometry?.parameters?.width >= 300) ch.material = grassMaterial();
  // grass tufts on the lawns (not on roads, walks, courts, buildings)
  const blocked = (x, z) => Math.abs(z) < 7.2 || Math.abs(x) < 7.2 || (x > -63 && x < -6 && z > -63 && z < -5.5) || (x > 14 && x < 56 && z > -41 && z < -9) || (x > -30 && x < -14 && z > 14 && z < 30) || Math.hypot(x + 42, z - 40) < 8 || (x > 11 && x < 62 && z > 6 && z < 27) || (x > 17 && x < 55 && z > -65 && z < -47) || (x > 24 && x < 59 && z > -161 && z < -91) || (x > -81 && x < -13 && z > -151 && z < -61) || (x > 6 && x < 26 && Math.abs(z + 104) < 2) || (x > 6 && x < 26 && Math.abs(z + 147) < 2) || A.colliders.some(c => c.top > .3 && x > c.minX - .3 && x < c.maxX + .3 && z > c.minZ - .3 && z < c.maxZ + .3);
  {
    const blade = new THREE.ConeGeometry(.04, .32, 3, 1); blade.translate(0, .16, 0);
    const geo = new THREE.BufferGeometry(), parts = []; // three blades leaning out
    for (let k = 0; k < 3; k++) { const b = blade.clone(); b.rotateZ(rnd(-.35, .35)); b.rotateY(k * 2.1); b.translate(rnd(-.05, .05), 0, rnd(-.05, .05)); parts.push(b); }
    const merged = mergeGeos(parts); geo.copy(merged);
    const inst = new THREE.InstancedMesh(geo, M({ color: '#6a9a3e', roughness: 1 }), 5200), o = new THREE.Object3D(), col = new THREE.Color(); let n = 0;
    for (let tries = 0; n < 5200 && tries < 40000; tries++) { const x = rnd(-84, 76), z = rnd(-166, 66); if (blocked(x, z)) continue; o.position.set(x, 0, z); o.rotation.y = rnd(0, 6.3); const s = rnd(.7, 1.5); o.scale.set(s, s * rnd(.7, 1.3), s); o.updateMatrix(); inst.setMatrixAt(n, o.matrix); inst.setColorAt(n, col.setHSL(rnd(.24, .3), rnd(.35, .55), rnd(.28, .4))); n++; }
    inst.count = n; inst.receiveShadow = true; A.add(inst);
  }
  // hedges along building fronts
  bushRow(A, line(-61, -15.2, -43, -15.2, 1.2), 1.1); bushRow(A, line(-31, -15.2, -13, -15.2, 1.2), 1.1);
  bushRow(A, line(25, -119, 25, -108, 1.2, (x, z) => false), 1); bushRow(A, line(25, -100, 25, -93, 1.2), 1);
  bushRow(A, line(25, -159, 25, -150, 1.2), 1); bushRow(A, line(25, -144, 25, -135, 1.2), 1);
  bushRow(A, line(19, -47.3, 33.5, -47.3, 1.2), .9); bushRow(A, line(38.5, -47.3, 53, -47.3, 1.2), .9);
  bushRow(A, line(-13, -70, -13, -150, 2.2, (x, z) => Math.abs(z + 106) < 13 || Math.abs(z + 82) < 3 || Math.abs(z + 130) < 3), .9);
  // flower planters on the arena plaza and by the shops
  for (const x of [-56, -48, -26, -18]) planter(A, x, -13.2);
  planter(A, 13.2, 7.6, 1.6, .8); planter(A, 26.8, 7.6, 1.6, .8);
  // street furniture
  for (const [x, z] of [[-44.6, -5.9], [-27, -5.9], [12, -5.9], [30, -5.9], [-30.5, 5.9], [15.5, 5.9], [33.5, 5.9], [42, 5.9], [5.9, -40], [5.9, -100], [5.9, -143], [-5.9, 25], [-35, 24], [21, -126]]) trashCan(A, x, z);
  for (const [x, z] of [[11.5, -5.5], [-14, 5.5], [5.5, -22], [-5.5, 34], [5.5, -128], [60, 5.5]]) hydrant(A, x, z);
  bikeRack(A, 21, -99.4, 0, 5); bikeRack(A, 21, -141.4, 0, 5); bikeRack(A, 29, -45.8, Math.PI / 2, 4); bikeRack(A, -54, -9, Math.PI / 2, 4);
  newsBox(A, 16.6, 5.85, '#1d3557', 'O\'COLLEGIAN', Math.PI); newsBox(A, 21.4, 5.85, '#b2342b', 'NEWS-PRESS', Math.PI);
  busStop(A, 37, -5.7);
  streetSign(A, -6.2, -6.2, 'MAIN ST', 'KNOBLOCK ST'); streetSign(A, 6.2, 6.2, 'MAIN ST', 'KNOBLOCK ST');
  // traffic lights at Main and Knoblock
  const sig = [signal(A, 6.1, -6.1, 1, -1), signal(A, -6.1, 6.1, -1, 1), signal(A, -6.1, -6.1, -1, -1), signal(A, 6.1, 6.1, 1, 1)];
  ctx.signals = sig;
  // banners on the lamp posts (same spots world.js puts the lamps)
  const lampAt = [];
  for (let x = -80; x <= 80; x += 18) { if (Math.abs(x) < 8) continue; lampAt.push([x, -6]); let sx = x + 9; if (Math.abs(sx) < 5) continue; if (sx === 19) sx = 27; else if (sx === 37) sx = 46.5; lampAt.push([sx, 6]); }
  for (let z = -170; z <= 80; z += 18) { if (Math.abs(z) < 10) continue; lampAt.push([-6, z]); lampAt.push([6, z + 9]); }
  lampAt.forEach(([x, z], i) => { const along = Math.abs(z) === 6 ? 0 : 1, ry = along ? 0 : Math.PI / 2; const off = along ? [0, 0, .14] : [.14, 0, 0];
    vertBanner(A, x + off[0], 3.4, z + off[2], ry + Math.PI / 2, i % 2 ? '#e0702b' : '#141619', i % 2 ? '#141619' : '#e0702b', i % 3 ? 'STILLWATER' : 'GO POKES'); });
  // awnings and rooftop units on the Main Street shops
  const awn = (x, w, color) => { const a = new THREE.Mesh(new THREE.BoxGeometry(w, .08, 1.5), M({ map: canvasTex(256, 32, (c, W, H) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? color : '#f2f0e7'; c.fillRect(i * W / 16, 0, W / 16, H); } }), roughness: .8 })); a.position.set(x, 2.95, 6.5 - .75); a.rotation.x = -.25; a.castShadow = true; A.add(a); };
  awn(14.5, 4.2, '#2d6cb5'); awn(23.5, 4.2, '#2d6cb5'); awn(31, 5.2, '#1f5c44'); awn(43, 5.2, '#1f5c44');
  const ac = (x, y, z) => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, .9, 1.2), mm('ac', { color: '#b9bcbe', metalness: .5, roughness: .4 })); b.position.y = .45; g.add(b); const f = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .05, 16), mm('fan', { color: '#3a3f42' })); f.position.y = .92; g.add(f); g.position.set(x, y, z); g.traverse(o => o.castShadow = true); A.add(g); };
  ac(16, 5.5, 18); ac(22, 5.5, 13); ac(33, 7.5, 20); ac(41, 7.5, 12); ac(52, 9.5, 16); ac(28, 12.6, -58); ac(44, 12.6, -54); ac(-50, 18.4, -40); ac(-24, 18.4, -32); ac(36, 15.6, -150); ac(48, 15.6, -140);
  // wall lamps beside the doors
  const sconce = (x, y, z, ry) => { const l = new THREE.Mesh(new THREE.BoxGeometry(.18, .32, .12), MAT.lampGlow); l.position.set(x, y, z); l.rotation.y = ry; A.add(l); };
  sconce(17.9, 2.6, 6.42, 0); sconce(20.1, 2.6, 6.42, 0); sconce(35.7, 2.7, 6.42, 0); sconce(38.3, 2.7, 6.42, 0); sconce(-39.5, 3.4, -15.5, 0); sconce(-34.5, 3.4, -15.5, 0);
  // vertical banners on the arena face, between the tall windows
  for (let i = 0; i < 8; i++) { const x = -62 + 4 + i * 5.25 + 2.6; if (Math.abs(x + 37) < 5) continue; vertBanner(A, x, 9, -15.88, 0, '#e0702b', '#141619', i % 2 ? 'BASKETBALL' : 'WRESTLING').scale.set(1.3, 2.4, 1); }
  // parked cars along the curbs
  const carCols = ['#8b1e1e', '#d9d9d9', '#1d3557', '#2f2f2f', '#c9a227', '#476a3a', '#5a5f66', '#e8e8e8', '#7a2b46'];
  for (const [x, z, ry] of [[-70, 2.65, 0], [-56, 2.65, 0], [50, 2.65, 0], [64, 2.65, 0], [-50, -2.65, Math.PI], [56, -2.65, Math.PI], [-2.65, 30, -Math.PI / 2], [-2.65, 44, -Math.PI / 2], [2.65, -60, Math.PI / 2], [2.65, -125, Math.PI / 2]]) {
    const c = makeCar(pick(carCols)); c.position.set(x, 0, z); c.rotation.y = ry; c.traverse(o => o.castShadow = true); A.add(c);
    const along = Math.abs(Math.cos(ry)) > .5, hw = along ? 2.2 : .95, hd = along ? .95 : 2.2; A.collider(x - hw, x + hw, z - hd, z + hd, 1.6);
  }
  ctx.parked = true;
  // clouds: big soft shapes on a sky shell that follows the camera, out of the fog
  const clouds = new THREE.Group(), cm = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#c9d4dc', emissiveIntensity: .35, fog: false, transparent: true, opacity: .92 });
  for (let i = 0; i < 16; i++) { const c = new THREE.Group(), a = rnd(0, 6.3), r = rnd(150, 210), h = rnd(55, 90); for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(7, 14), 1), cm); p.position.set(rnd(-16, 16), rnd(-2, 4), rnd(-7, 7)); p.scale.y = .55; c.add(p); } c.position.set(Math.cos(a) * r, h, Math.sin(a) * r); c.userData.a = a; c.userData.r = r; clouds.add(c); }
  ctx.clouds = clouds; ctx.scene.add(clouds);
  // traffic
  ctx.cars = [];
  const lanes = [{ axis: 'x', dir: 1, fixed: 1.05, from: -90, to: 90 }, { axis: 'x', dir: -1, fixed: -1.05, from: 90, to: -90 }, { axis: 'z', dir: -1, fixed: 1.05, from: 66, to: -176 }, { axis: 'z', dir: 1, fixed: -1.05, from: -176, to: 66 }];
  [[0, -60], [0, 20], [1, 40], [1, -30], [1, -70], [2, 10], [2, -100], [3, -40]].forEach(([li, at]) => {
    const L = lanes[li], car = makeCar(pick(carCols)); car.traverse(o => o.castShadow = true); A.add(car);
    const col = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, top: 1.6, bottom: 0 }; A.colliders.push(col);
    ctx.cars.push({ car, L, s: at, v: 6, col });
  });
  // students walking the sidewalks and paths
  const routes = [
    [[-60, -5], [-8, -5], [8, -5], [70, -5]], [[-80, 5], [-8, 5], [8, 5], [74, 5]], [[-5, -60], [-5, -8], [-5, 8], [-5, 62]], [[5, -165], [5, -8], [5, 8], [5, 62]],
    [[5, -104], [23.5, -104]], [[5, -147], [23.5, -147]], [[-37, -6.5], [-37, -15]], [[5, -47], [36, -47]],
    Array.from({ length: 13 }, (_, i) => [-42 + Math.cos(i / 12 * 6.283) * 9.2, 40 + Math.sin(i / 12 * 6.283) * 9.2]),
  ];
  ctx.walkers = [];
  const plan = [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 5, 5, 6, 7, 8, 8, 0, 1, 3, 2];
  plan.forEach((ri) => {
    const route = routes[ri], person = makePerson(randomLook()); if (Math.random() < .55) addBackpack(person, pick(['#1d3557', '#141619', '#b2342b', '#3a9d5d', '#e0702b', '#5a5f66']));
    A.add(person.root); const seg = Math.floor(rnd(0, route.length - 1)), t = Math.random();
    const [ax, az] = route[seg], [bx, bz] = route[seg + 1];
    ctx.walkers.push({ person, route, i: seg + 1, dir: 1, x: ax + (bx - ax) * t, z: az + (bz - az) * t, speed: rnd(1.05, 1.55), pause: 0, side: rnd(-.6, .6), area: A });
  });
  // people sitting on benches
  for (const [x, z, yaw] of [[-20.3, -7.95, 0], [-49.6, -7.95, 0], [15.05, -128.4, Math.PI / 2], [-35, 26.05, 0]]) { const look = randomLook(), p = makePerson(look); p.pose = Math.random() < .5 ? 'sitWrite' : 'sit'; p.root.position.set(x, .45 - .9 * (look.height / 1.75), z); p.root.rotation.y = yaw; A.add(p.root); ctx.sitters.push({ person: p, area: A }); }
}

/* ---------- inside ---------- */
function dressBowl(A, ctx) {
  const zc = -47;
  // banners in the rafters: championships and Final Fours
  const ban = (x, z, top, lines, color) => { const tex = canvasTex(256, 512, (c, W, H) => { c.fillStyle = color; c.fillRect(0, 0, W, H); c.strokeStyle = '#f2f0e7'; c.lineWidth = 10; c.strokeRect(14, 14, W - 28, H - 28); c.fillStyle = '#f2f0e7'; c.textAlign = 'center'; c.font = '700 56px Oswald, sans-serif'; c.fillText(top, W / 2, 110); c.font = '600 40px Oswald, sans-serif'; lines.forEach((l, i) => c.fillText(l, W / 2, 200 + i * 56)); c.beginPath(); c.moveTo(14, H - 14); c.lineTo(W / 2, H - 80); c.lineTo(W - 14, H - 14); c.fillStyle = '#141619'; c.fill(); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.8), M({ map: tex, side: THREE.DoubleSide, roughness: .85 })); m.position.set(x, 17.5, z); A.add(m); return m; };
  ban(-6, zc - 14, 'NCAA', ['NATIONAL', 'CHAMPIONS', '1945'], '#e0702b'); ban(-2, zc - 14, 'NCAA', ['NATIONAL', 'CHAMPIONS', '1946'], '#e0702b');
  ban(2, zc - 14, 'FINAL FOUR', ['1945  1946', '1949  1951', '1965  1995', '2004'], '#141619'); ban(6, zc - 14, 'CONFERENCE', ['CHAMPIONS', '', ''], '#141619');
  for (const b of [ban(-4, zc + 14, 'GALLAGHER', ['IBA', 'ARENA', '1938'], '#141619'), ban(0, zc + 14, 'HOME OF', ['STILLWATER', 'BASKETBALL'], '#e0702b'), ban(4, zc + 14, 'WRESTLING', ['NATIONAL', 'CHAMPIONS'], '#141619')]) b.rotation.y = Math.PI;
  // practice gear by the benches: towels on chairs, water bottles, a big orange cooler
  const towel = M({ color: '#f2f0e7', roughness: 1 }), bottle = M({ color: '#e0702b', roughness: .4 });
  for (let i = 0; i < 14; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(.4, .02, .4), towel); t.position.set((i < 7 ? -1 : 1) * (4.1 + (i % 7) * 1.24), .5, zc - 9.9); t.rotation.y = rnd(-.2, .2); A.add(t); } // a towel on every other bench chair
  for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .24, 8), bottle); b.position.set(-8.5 + i * .3, .12, zc - 10.4); A.add(b); }
  const cooler = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .62, 16), M({ color: '#e0702b', roughness: .4 })); cooler.position.set(-9.4, .82, zc - 10.4); cooler.castShadow = true; A.add(cooler);
  const stand = new THREE.Mesh(new THREE.BoxGeometry(.7, .5, .7), MAT.metal); stand.position.set(-9.4, .25, zc - 10.4); A.add(stand);
  // two players getting shots up at the east hoop when no mission needs the court
  ctx.shooters = [];
  const looks = [{ skin: 'darkBrown', hair: 'black', hairStyle: 'buzz', shirt: 'orange', pants: 'black', shoes: 'white', height: 1.98 }, { skin: 'light', hair: 'blonde', hairStyle: 'short', shirt: 'black', pants: 'black', shoes: 'white', height: 1.93 }];
  looks.forEach((look, k) => { const p = makePerson(look); A.add(p.root); ctx.shooters.push({ person: p, x: 7 + k, z: zc + (k ? -2.5 : 2.5), t: rnd(1, 3), phase: 'walk', to: [7 - k * 1.5, (k ? -3 : 3)], ball: null, area: A }); });
}
function dressMart(A, ctx) {
  // drinks behind the fridge glass: rows of bottles and cans
  const colors = ['#c8342b', '#2d6cb5', '#3a9d5d', '#e6b422', '#e07b2a', '#f2f0e7', '#7d3f98', '#141619'];
  const can = new THREE.CylinderGeometry(.035, .035, .12, 8), btl = new THREE.CylinderGeometry(.03, .035, .22, 8);
  for (const [geo, rows] of [[can, [.45, 1.35]], [btl, [.85, 1.75]]]) {
    const inst = new THREE.InstancedMesh(geo, M({ roughness: .35, metalness: .3 }), 6 * 2 * 22), o = new THREE.Object3D(), col = new THREE.Color(); let n = 0;
    for (let f = 0; f < 6; f++) for (const y of rows) for (let i = 0; i < 22; i++) { o.position.set(-5.85 + f * 2 + i * .08, y + (geo === can ? .06 : .11), .9); o.updateMatrix(); inst.setMatrixAt(n, o.matrix); inst.setColorAt(n++, col.set(colors[(f * 3 + Math.floor(i / 4)) % colors.length])); }
    inst.count = n; A.add(inst);
  }
  // the fridge doors: see-through glass in front of the drinks, wire shelves behind it
  for (let f = 0; f < 6; f++) { const g = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.9), M({ color: '#d8f0ff', transparent: true, opacity: .22, roughness: .05, metalness: .1, emissive: '#bfe3ff', emissiveIntensity: .15 })); g.position.set(-5 + f * 2, 1.15, 1.02); A.add(g);
    for (const y of [.45, .85, 1.35, 1.75]) { const sh = new THREE.Mesh(new THREE.BoxGeometry(1.8, .02, .2), MAT.metal); sh.position.set(-5 + f * 2, y, .9); A.add(sh); }
    const handle = new THREE.Mesh(new THREE.BoxGeometry(.04, .9, .04), MAT.metal); handle.position.set(-5 + f * 2 + .8, 1.15, 1.05); A.add(handle); }
  A.collider(-6.1, 6.1, .8, 1.06, 2.2);
  // snack rack and a newspaper stand near the counter, a register screen, posters
  const rack = new THREE.Group(); const fr = MAT.metal;
  for (let l = 0; l < 4; l++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.2, .03, .4), fr); s.position.y = .3 + l * .35; rack.add(s); for (let i = 0; i < 7; i++) { const bag = new THREE.Mesh(new THREE.BoxGeometry(.14, .22, .06), M({ color: colors[(i + l * 2) % colors.length], roughness: .5 })); bag.position.set(-.5 + i * .165, .42 + l * .35, 0); bag.rotation.x = -.15; rack.add(bag); } }
  rack.position.set(1.6, 0, 12.3); A.add(rack); A.collider(1, 2.2, 12.1, 12.5, 1.5);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.36, .24), M({ color: '#0b1a12', emissive: '#3fd07a', emissiveIntensity: .5 })); scr.position.set(3.4, 1.45, 12.18); scr.rotation.y = Math.PI; A.add(scr);
  const poster = (x, txt, col) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), M({ map: canvasTex(240, 320, (c, W, H) => { c.fillStyle = col; c.fillRect(0, 0, W, H); c.fillStyle = '#f2f0e7'; c.font = '700 40px Oswald, sans-serif'; c.textAlign = 'center'; txt.forEach((t, i) => c.fillText(t, W / 2, 90 + i * 60)); }) })); p.position.set(x, 2.2, 15.82); p.rotation.y = Math.PI; A.add(p); };
  poster(-4.5, ['2 FOR $3', 'ENERGY', 'DRINKS'], '#2d6cb5'); poster(-2.5, ['HOT', 'COFFEE', '$1.25'], '#7a3b22'); poster(4.8, ['GO', 'POKES', '★'], '#e0702b');
  // two shoppers browsing the aisles
  ctx.mart = [[[-2.1, 3.2], [-2.1, 9.6]], [[5.6, 3], [5.6, 10.3], [2.1, 10.3], [2.1, 3.4]]].map(route => { const p = makePerson(randomLook()); A.add(p.root); return { person: p, route, i: 1, dir: 1, x: route[0][0], z: route[0][1], speed: rnd(.7, .9), pause: rnd(0, 2), side: 0, area: A, browse: true }; });
  // a few products on the counter, an ATM by the door
  const atm = new THREE.Mesh(new THREE.BoxGeometry(.7, 1.6, .6), M({ color: '#3a3f44', metalness: .5 })); atm.position.set(-6.4, .8, 14.6); A.add(atm); A.collider(-6.75, -6.05, 14.3, 14.9, 1.6);
}
function dressHall(A, ctx) {
  // bar stools along the counter, a jukebox, neon, frames, a dartboard, ceiling fans
  const stoolM = M({ color: '#1f5c44', roughness: .5 });
  for (let i = 0; i < 4; i++) { const g = new THREE.Group(); const seat = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .08, 14), stoolM); seat.position.y = .76; g.add(seat); const leg = new THREE.Mesh(new THREE.CylinderGeometry(.03, .05, .76, 8), MAT.brass); leg.position.y = .38; g.add(leg); const base = new THREE.Mesh(new THREE.CylinderGeometry(.18, .2, .03, 14), MAT.brass); base.position.y = .02; g.add(base); g.position.set(-7.8 + i * .95, 0, 17.4); A.add(g); }
  const juke = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1.6, .6), M({ color: '#5a2a1a', roughness: .4 })); b.position.y = .8; juke.add(b); const top = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .6, 20, 1, false, 0, Math.PI), M({ color: '#ffb347', emissive: '#ff8a2a', emissiveIntensity: .7 })); top.rotation.z = Math.PI / 2; top.rotation.y = Math.PI / 2; top.position.y = 1.6; juke.add(top); const glow = new THREE.Mesh(new THREE.PlaneGeometry(.7, .7), M({ color: '#2a1a10', emissive: '#52C88C', emissiveIntensity: .6 })); glow.position.set(0, 1.05, .31); juke.add(glow); }
  juke.position.set(8.4, 0, 18.5); juke.rotation.y = -Math.PI / 2; A.add(juke); A.collider(8, 8.9, 18, 19, 2);
  const neon = (x, y, z, ry, text, color) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .6), new THREE.MeshBasicMaterial({ map: canvasTex(512, 128, (c, W, H) => { c.clearRect(0, 0, W, H); c.shadowColor = color; c.shadowBlur = 18; c.strokeStyle = color; c.lineWidth = 6; c.font = '700 80px Oswald, sans-serif'; c.textAlign = 'center'; c.fillStyle = color; c.fillText(text, W / 2, 92); }), transparent: true })); m.position.set(x, y, z); m.rotation.y = ry; A.add(m); };
  neon(-8.85, 3, 12, Math.PI / 2, 'RACK EM', '#ff5a8a'); neon(8.85, 3.2, 4.5, -Math.PI / 2, 'OPEN LATE', '#52C88C'); neon(-3.5, 3.4, 21.85, Math.PI, 'CALL YOUR SHOT', '#ffcf5a');
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(.9, .7, .04), M({ color: '#2a1a10' })); f.position.set(-8.86, 2.1, 9 + i * 1.6); f.rotation.y = Math.PI / 2; A.add(f); const art = new THREE.Mesh(new THREE.PlaneGeometry(.76, .56), M({ map: canvasTex(152, 112, (c, W, H) => { c.fillStyle = ['#234A3A', '#3a2c20', '#1b282e', '#5a2a1a'][i]; c.fillRect(0, 0, W, H); for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(20 + Math.random() * 112, 20 + Math.random() * 72, 9, 0, 7); c.fillStyle = ['#e6b422', '#c8342b', '#2d6cb5', '#f2f0e7', '#141619', '#3a9d5d'][k]; c.fill(); } }) })); art.position.set(-8.83, 2.1, 9 + i * 1.6); art.rotation.y = Math.PI / 2; A.add(art); }
  const dart = new THREE.Mesh(new THREE.CircleGeometry(.3, 24), M({ map: canvasTex(128, 128, (c, W, H) => { const cols = ['#141619', '#f2e6c8']; for (let r = 6; r > 0; r--) { c.beginPath(); c.arc(64, 64, r * 10, 0, 7); c.fillStyle = r % 2 ? '#c8342b' : '#3a9d5d'; c.fill(); } for (let k = 0; k < 20; k++) { c.beginPath(); c.moveTo(64, 64); c.arc(64, 64, 48, k * Math.PI / 10, (k + 1) * Math.PI / 10); c.fillStyle = cols[k % 2]; c.globalAlpha = .55; c.fill(); c.globalAlpha = 1; } c.beginPath(); c.arc(64, 64, 5, 0, 7); c.fillStyle = '#c8342b'; c.fill(); }) })); dart.position.set(8.86, 1.75, 15.5); dart.rotation.y = -Math.PI / 2; A.add(dart);
  ctx.fans = [];
  for (const z of [9.75, 17.5]) { const g = new THREE.Group(); const hub = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .14, 12), MAT.brass); g.add(hub); for (let k = 0; k < 4; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(.9, .02, .16), M({ color: '#3a2c20' })); bl.position.x = .5; const arm = new THREE.Group(); arm.rotation.y = k * Math.PI / 2; arm.add(bl); g.add(arm); } g.position.set(0, 3.9, z); A.add(g); ctx.fans.push(g); }
  // regulars playing on the back tables
  ctx.players = [];
  for (const [x, z, yaw] of [[-4.5 + 1.7, 13.5 - .4, -Math.PI / 2 - .3], [4.5 - 1.6, 13.5 + .9, Math.PI / 2 + .4]]) { const p = makePerson(randomLook()); p.pose = 'cue'; p.root.position.set(x, 0, z); p.root.rotation.y = yaw; A.add(p.root); ctx.players.push({ person: p, t: rnd(0, 5), base: [x, z, yaw] }); A.collider(x - .3, x + .3, z - .3, z + .3, 1.8); }
}
function dressLobby(A, ctx) {
  // posters of upcoming games, benches, plants, and a few people passing through
  const post = (x, z, ry, lines, col) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2), M({ map: canvasTex(280, 400, (c, W, H) => { c.fillStyle = col; c.fillRect(0, 0, W, H); c.fillStyle = '#f2f0e7'; c.textAlign = 'center'; c.font = '700 46px Oswald, sans-serif'; lines.forEach((l, i) => c.fillText(l, W / 2, 90 + i * 64)); c.fillStyle = '#C8A665'; c.fillRect(30, H - 60, W - 60, 6); }) })); p.position.set(x, 2.1, z); p.rotation.y = ry; A.add(p); };
  post(-4.4, 11.95, Math.PI, ['HOME OPENER', 'SAT 7 PM', 'ORANGE OUT'], '#e0702b'); post(4.4, 11.95, Math.PI, ['STUDENT', 'SECTION', 'OPENS 6 PM'], '#141619');
  post(7.6, 11.95, Math.PI, ['WRESTLING', 'DUAL', 'FRI 7 PM'], '#141619'); post(10.8, 11.95, Math.PI, ['SENIOR', 'NIGHT', 'MARCH 2'], '#1f5c44');
  const pot = (x, z) => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(.32, .25, .6, 14), MAT.brass); p.position.y = .3; g.add(p); for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(.22, .32), 0), MAT.leaf); l.position.set(rnd(-.15, .15), .8 + k * .18, rnd(-.15, .15)); g.add(l); } g.position.set(x, 0, z); A.add(g); A.collider(x - .33, x + .33, z - .33, z + .33, 1.5); };
  pot(-14.2, .9); pot(14.2, .9);
  ctx.lobby = [];
  const routes = [[[-12, 1.6], [12, 1.6]], [[10, 10], [3, 10], [3, 5], [11, 5]], [[2, 1.5], [2, 10.5]]];
  routes.forEach((route, k) => { const look = k === 2 ? { skin: 'medium', hair: 'gray', hairStyle: 'short', shirt: 'navy', pants: 'charcoal', shoes: 'black' } : randomLook(); const p = makePerson(look); A.add(p.root);
    ctx.lobby.push({ person: p, route, i: 1, dir: 1, x: route[0][0], z: route[0][1], speed: rnd(1, 1.3), pause: rnd(0, 3), side: 0, area: A }); });
}

/* ---------- geometry merge (positions + normals only) ---------- */
function mergeGeos(list) {
  let n = 0; for (const g of list) { const gi = g.index ? g.toNonIndexed() : g; n += gi.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g of list) { const gi = g.index ? g.toNonIndexed() : g; pos.set(gi.attributes.position.array, o * 3); nor.set(gi.attributes.normal.array, o * 3); o += gi.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return out;
}

/* ---------- life ---------- */
export function createDetail({ scene, areas, player, hoops, S, mode, camera, busyCourt }) {
  const ctx = { scene, sitters: [], walkers: [], cars: [], signals: [], shooters: [], players: [], lobby: [], fans: [], inside: [], insideWalkers: [] };
  dressOutside(areas.outside, ctx); dressBowl(areas.bowl, ctx); dressMart(areas.mart, ctx); dressHall(areas.hall, ctx); dressLobby(areas.arena, ctx); dressLibrary(areas.library, ctx); dressDorm(areas.dorm, ctx); dressLecture(areas.lecture, ctx); if (areas.locker) dressLocker(areas.locker, ctx);
  let light = 0, lightT = 0; // traffic signal phase: 0 Main green, 1 Main yellow, 2 all red, 3 Knoblock green, 4 Knoblock yellow, 5 all red
  const PH = [14, 3, 1.2, 11, 3, 1.2];
  function setSignals() {
    const main = light === 0 ? 2 : light === 1 ? 1 : 0, knob = light === 3 ? 2 : light === 4 ? 1 : 0;
    for (const [m, k] of ctx.signals) { m.forEach((l, i) => l.material.emissiveIntensity = i === main ? 2.2 : 0); k.forEach((l, i) => l.material.emissiveIntensity = i === knob ? 2.2 : 0); }
  }
  setSignals();
  function walk(w, dt, P) {
    const per = w.person;
    if (w.pause > 0) { w.pause -= dt; per.speed = 0; per.update(dt); return; }
    const [tx, tz] = w.route[w.i], dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz);
    if (d < .3) { const ni = w.i + w.dir; if (ni < 0 || ni >= w.route.length) { w.dir *= -1; if (Math.random() < .3) w.pause = rnd(1, 4); } w.i += w.dir; if (w.i < 0 || w.i >= w.route.length) w.i = Math.max(0, Math.min(w.route.length - 1, w.i)); per.update(dt); return; }
    const ux = dx / d, uz = dz / d;
    // step aside for Bailey
    const px = P.x - w.area.offset.x - w.x, pz = P.z - w.area.offset.z - w.z, ahead = px * ux + pz * uz, lat = -px * uz + pz * ux;
    let side = w.side; if (ahead > 0 && ahead < 2.2 && Math.abs(lat - side) < .8) side += lat > side ? -.9 : .9;
    w.x += ux * w.speed * dt; w.z += uz * w.speed * dt;
    per.speed = w.speed; per.root.position.set(w.x - uz * side, 0, w.z + ux * side);
    const want = Math.atan2(ux, uz); let a = want - per.root.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); per.root.rotation.y += a * Math.min(1, dt * 6);
    per.update(dt);
  }
  function drive(dt, P) {
    lightT += dt; if (lightT > PH[light]) { lightT = 0; light = (light + 1) % 6; setSignals(); }
    const mainGo = light === 0 || (light === 1 && false), knobGo = light === 3;
    for (const c of ctx.cars) {
      const L = c.L, front = c.s + L.dir * 2.2;
      let want = 9;
      // red light: stop before the crosswalk
      const go = L.axis === 'x' ? mainGo || light === 1 : knobGo || light === 4;
      const toLine = L.dir > 0 ? (-7.4 - front) : (front - 7.4);
      if (!go && toLine > -.5 && toLine < 14) want = Math.min(want, Math.max(0, toLine) * 1.1);
      // the car ahead in the same lane
      for (const o of ctx.cars) if (o !== c && o.L === L) { const gap = (o.s - c.s) * L.dir - 4.8; if (gap > -1 && gap < 12) want = Math.min(want, Math.max(0, gap - 1.5) * 1.4); }
      // Bailey in the road
      const along = L.axis === 'x' ? P.x : P.z, across = L.axis === 'x' ? P.z : P.x, ahead = (along - front) * L.dir;
      if (Math.abs(across - L.fixed) < 2 && ahead > -1 && ahead < 9 && S.area === 'outside') want = Math.min(want, Math.max(0, ahead - 2) * 1.2);
      c.v += (want - c.v) * Math.min(1, dt * (want < c.v ? 3.5 : 1.2));
      c.s += c.v * L.dir * dt;
      if ((L.dir > 0 && c.s > L.to) || (L.dir < 0 && c.s < L.to)) c.s = L.from; // round the block
      const x = L.axis === 'x' ? c.s : L.fixed, z = L.axis === 'x' ? L.fixed : c.s;
      c.car.position.set(x, 0, z); c.car.rotation.y = L.axis === 'x' ? (L.dir > 0 ? 0 : Math.PI) : (L.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
      const hw = L.axis === 'x' ? 2.2 : .95, hd = L.axis === 'x' ? .95 : 2.2; Object.assign(c.col, { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
    }
  }
  function shootAround(dt) {
    const A = areas.bowl, o = A.offset, H = hoops.hoopsIn('bowl').find(h => h.rim.x - o.x > 0), busy = busyCourt();
    for (const s of ctx.shooters) {
      const per = s.person; per.root.visible = !busy; if (busy) { if (s.ball) { hoops.remove(s.ball); s.ball = null; } continue; }
      s.t -= dt;
      if (s.phase === 'walk') { const dx = s.to[0] - s.x, dz = s.to[1] + -47 - s.z, d = Math.hypot(dx, dz); if (d > .1) { const sp = Math.min(d, 2.6 * dt); s.x += dx / d * sp; s.z += dz / d * sp; per.speed = 2.6; per.root.rotation.y = Math.atan2(dx, dz); } else { per.speed = 0; if (s.t <= 0) { s.phase = 'shoot'; s.t = .5; per.pose = 'shootSet'; per.root.rotation.y = Math.atan2(H.rim.x - o.x - s.x, H.rim.z - o.z - s.z); } } }
      else if (s.phase === 'shoot' && s.t <= 0) { per.pose = 'shoot'; const make = Math.random() < .55; const list = make ? hoops.STYLES.make : hoops.STYLES.miss.filter(k => !/^air|glassSide/.test(k)); s.ball = hoops.launch({ area: 'bowl', from: new THREE.Vector3(s.x + o.x + Math.sin(per.root.rotation.y) * .3, 2.35, s.z + o.z + Math.cos(per.root.rotation.y) * .3), hoop: H, plan: make ? 'make' : 'miss', style: pick(list), tag: 'amb' }); s.phase = 'watch'; s.t = 3.2; }
      else if (s.phase === 'watch') { if (s.t < 2.8) per.pose = null; if (s.t <= 0 || (s.ball && s.ball.rest)) { const b = s.ball; s.phase = 'fetch'; s.fetch = b ? [b.p.x - o.x, b.p.z - o.z] : [s.x, s.z]; } }
      else if (s.phase === 'fetch') { const dx = s.fetch[0] - s.x, dz = s.fetch[1] - s.z, d = Math.hypot(dx, dz); if (d > .5) { const sp = Math.min(d, 3.4 * dt); s.x += dx / d * sp; s.z += dz / d * sp; per.speed = 3.4; per.root.rotation.y = Math.atan2(dx, dz); } else { if (s.ball) hoops.remove(s.ball); s.ball = null; s.phase = 'walk'; s.t = rnd(.4, 1.2); const spots = [[7, 3], [6.5, -2], [9.5, 5], [9.5, -5], [5.8, 0], [8, 1]]; s.to = pick(spots); } }
      per.root.position.set(s.x, 0, s.z); per.update(dt);
    }
  }
  function update(dt) {
    const m = mode(), P = player.pos, area = S.area;
    const show = m !== 'cine' && m !== 'title';
    // people far away are hidden (each one is dozens of meshes); they keep walking either way
    const near = (q) => Math.hypot(q.x - P.x, q.z - P.z) < 44;
    for (const w of ctx.walkers) w.person.root.visible = show && near(w.person.root.position);
    for (const s of ctx.sitters) s.person.root.visible = show && near(s.person.root.position);
    if (m === 'title' || m === 'loading') { ctx.clouds.visible = true; for (const c of ctx.clouds.children) { c.userData.a += dt * .002; } }
    // clouds ride around the camera; nothing else needs to run when you're not there
    ctx.clouds.position.set(camera.position.x, 0, camera.position.z); ctx.clouds.visible = area === 'outside' || m === 'title';
    for (const c of ctx.clouds.children) { c.userData.a += dt * .0015; c.position.x = Math.cos(c.userData.a) * c.userData.r; c.position.z = Math.sin(c.userData.a) * c.userData.r; }
    if (area === 'outside' || m === 'title') { drive(dt, P); if (show) for (const w of ctx.walkers) walk(w, dt, P); for (const s of ctx.sitters) s.person.update(dt); }
    if (area === 'bowl' && m !== 'cine') shootAround(dt); else for (const s of ctx.shooters) { s.person.root.visible = false; if (s.ball) { hoops.remove(s.ball); s.ball = null; s.phase = 'walk'; } }
    if (area === 'hall') { for (const f of ctx.fans) f.rotation.y += dt * 2.2; for (const p of ctx.players) { p.t += dt; p.person.pose = (p.t % 7) < 4.5 ? 'cue' : null; p.person.update(dt); } }
    if (area === 'mart') for (const w of ctx.mart) { w.person.root.visible = m !== 'cine'; if (w.pause <= 0 && Math.random() < dt * .25) w.pause = rnd(1.5, 4); walk(w, dt, P); }
    if (area === 'library' || area === 'dorm' || area === 'lecture' || area === 'locker') {
      for (const s of ctx.inside) if (s.area.id === area) { s.person.root.visible = m !== 'cine'; s.person.update(dt); }
      for (const w of ctx.insideWalkers) if (w.area.id === area) { w.person.root.visible = m !== 'cine'; if (w.pause <= 0 && Math.random() < dt * .3) w.pause = rnd(2, 5); walk(w, dt, P); }
      if (area === 'dorm' && ctx.pingpong) { const pp = ctx.pingpong; pp.t += dt * 1.1; const k = pp.t % 2, u = k < 1 ? k : 2 - k; pp.ball.position.set(pp.x + Math.sin(pp.t * 1.7) * .4, .8 + Math.abs(Math.sin(u * Math.PI * 2)) * .35, pp.z - 1.25 + u * 2.5); pp.ball.visible = m !== 'cine'; }
    }
    if (area === 'arena') for (const w of ctx.lobby) { w.person.root.visible = m !== 'cine'; walk(w, dt, P); }
  }
  return { update, ctx };
}

/* ---------- the rest of the interiors: library, dorm, lecture hall ---------- */
// many chairs at once: instanced seat, back and legs. list: [x, seatHeight, z, yaw]
function chairs(A, list, color = '#3a2c20') {
  const m = M({ color, roughness: .6 }), legM = MAT.metal, o = new THREE.Object3D();
  const parts = [[new THREE.BoxGeometry(.44, .05, .42), m, (h) => [0, h, 0]], [new THREE.BoxGeometry(.44, .42, .04), m, (h) => [0, h + .24, -.2]], [new THREE.CylinderGeometry(.018, .018, 1, 6), legM, null]];
  for (const [geo, mat, at] of parts) {
    const legs = !at, inst = new THREE.InstancedMesh(geo, mat, list.length * (legs ? 4 : 1)); let n = 0;
    for (const [x, h, z, ry] of list) {
      const pts = legs ? [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]].map(([a, b]) => [a, h / 2, b]) : [at(h)];
      for (const [a, b, c] of pts) { const v = new THREE.Vector3(a, b, c).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); o.position.set(x + v.x, (legs ? h / 2 : b), z + v.z); o.rotation.set(0, ry, 0); o.scale.set(1, legs ? h : 1, 1); o.updateMatrix(); inst.setMatrixAt(n++, o.matrix); }
    }
    inst.castShadow = true; A.add(inst);
  }
}
function laptops(A, list) { // [x, y, z, yaw]: yaw is the way the person using it faces, so the screen sits on the far side and faces them
  const n = list.length, base = new THREE.InstancedMesh(new THREE.BoxGeometry(.34, .02, .24), M({ color: '#9aa1a6', metalness: .6, roughness: .3 }), n),
    lid = new THREE.InstancedMesh(new THREE.BoxGeometry(.34, .22, .012), M({ color: '#8a9096', metalness: .6, roughness: .3 }), n),
    scr = new THREE.InstancedMesh(new THREE.PlaneGeometry(.31, .19), M({ color: '#1b1f22', emissive: '#7fb8ff', emissiveIntensity: .45 }), n), o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
  list.forEach(([x, y, z, ry], i) => {
    o.position.set(x, y + .01, z); o.rotation.set(0, ry, 0); o.updateMatrix(); base.setMatrixAt(i, o.matrix);
    const f = new THREE.Vector3(0, 0, 1).applyAxisAngle(up, ry);
    o.position.set(x + f.x * .12, y + .12, z + f.z * .12); o.rotation.set(.25, ry, 0, 'YXZ'); o.updateMatrix(); lid.setMatrixAt(i, o.matrix);
    o.position.set(x + f.x * .113, y + .12, z + f.z * .113); o.rotation.set(-.25, ry + Math.PI, 0, 'YXZ'); o.updateMatrix(); scr.setMatrixAt(i, o.matrix);
  });
  A.add(base); A.add(lid); A.add(scr);
}
function bookStacks(A, list) { // little piles of books: [x, y, z]
  const geo = new THREE.BoxGeometry(.24, .04, .17), cols = ['#7a2430', '#2d5fb5', '#2f8f4e', '#c8a665', '#6a3d9a', '#d0652b', '#1d3b30'], inst = new THREE.InstancedMesh(geo, M({ roughness: .8 }), list.length * 3), o = new THREE.Object3D(), col = new THREE.Color(); let n = 0;
  for (const [x, y, z] of list) for (let k = 0; k < 3; k++) { if (Math.random() < .3 && k) continue; o.position.set(x + rnd(-.02, .02), y + .02 + k * .041, z + rnd(-.02, .02)); o.rotation.set(0, rnd(-.4, .4), 0); o.updateMatrix(); inst.setMatrixAt(n, o.matrix); inst.setColorAt(n++, col.set(pick(cols))); }
  inst.count = n; A.add(inst);
}
function seated(A, ctx, list, pose = 'sitWrite') { // people sitting: [x, seatH, z, yaw]
  for (const [x, h, z, yaw] of list) { const look = randomLook(), p = makePerson(look); p.pose = typeof pose === 'function' ? pose() : pose; p.root.position.set(x, h - .9 * (look.height / 1.75), z); p.root.rotation.y = yaw; A.add(p.root); ctx.inside.push({ person: p, area: A }); }
}
function plant(A, x, z, s = 1) { const g = new THREE.Group(); const pot = new THREE.Mesh(new THREE.CylinderGeometry(.3 * s, .22 * s, .55 * s, 14), M({ color: '#7a4a2a', roughness: .7 })); pot.position.y = .27 * s; g.add(pot); for (let k = 0; k < 6; k++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(.2, .32) * s, 0), k % 2 ? MAT.leaf : MAT.leaf2); l.position.set(rnd(-.18, .18) * s, (.75 + k * .17) * s, rnd(-.18, .18) * s); g.add(l); } g.traverse(o => o.castShadow = true); g.position.set(x, 0, z); A.add(g); A.collider(x - .3 * s, x + .3 * s, z - .3 * s, z + .3 * s, 1.5 * s); }
function wallSign(A, x, y, z, ry, text, bg = '#1B282E', fg = '#C8A665', w = 2.2) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, .42), M({ map: canvasTex(512, 98, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = fg; c.font = '700 58px Oswald, sans-serif'; c.textAlign = 'center'; c.fillText(text, W / 2, 70); }) })); m.position.set(x, y, z); m.rotation.y = ry; A.add(m); return m; }
function poster(A, x, y, z, ry, lines, bg, w = .9, h = 1.25) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M({ map: canvasTex(180, 250, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = '#f2f0e7'; c.textAlign = 'center'; c.font = '700 30px Oswald, sans-serif'; lines.forEach((l, i) => c.fillText(l, W / 2, 60 + i * 42)); }) })); m.position.set(x, y, z); m.rotation.y = ry; A.add(m); return m; }
function bookcase(A, x, z, len, ry) { // a wall bookcase full of books
  const books = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#3a2a1c'; g.fillRect(0, 0, w, h); const cols = ['#7a2430', '#2d5fb5', '#2f8f4e', '#c8a665', '#6a3d9a', '#d0652b', '#1d3b30', '#8a6d3b']; for (let sh = 0; sh < 5; sh++) { let bx = 0; while (bx < w) { const bw = 8 + Math.random() * 12, bh = 34 + Math.random() * 14; g.fillStyle = cols[Math.floor(Math.random() * cols.length)]; g.fillRect(bx, sh * 51 + 51 - bh, bw - 1, bh); bx += bw; } g.fillStyle = '#5a4030'; g.fillRect(0, sh * 51 + 48, w, 3); } });
  books.repeat.set(len / 2, 1); books.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.BoxGeometry(len, 2.3, .4), [M({ color: '#4a3424' }), M({ color: '#4a3424' }), M({ color: '#4a3424' }), M({ color: '#4a3424' }), M({ map: books, roughness: .85 }), M({ color: '#4a3424' })]);
  m.position.set(x, 1.15, z); m.rotation.y = ry; m.castShadow = true; A.add(m);
  const along = Math.abs(Math.sin(ry)) > .5; if (along) A.collider(x - .2, x + .2, z - len / 2, z + len / 2, 2.3); else A.collider(x - len / 2, x + len / 2, z - .2, z + .2, 2.3);
}

function dressLibrary(A, ctx) {
  // a long rug down the middle of the reading room
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(5, 14), M({ map: canvasTex(128, 360, (c, W, H) => { c.fillStyle = '#6b1f26'; c.fillRect(0, 0, W, H); c.strokeStyle = '#C8A665'; c.lineWidth = 5; c.strokeRect(8, 8, W - 16, H - 16); c.strokeRect(18, 18, W - 36, H - 36); for (let y = 40; y < H - 30; y += 40) { c.fillStyle = 'rgba(200,166,101,.35)'; c.beginPath(); c.moveTo(W / 2, y); c.lineTo(W / 2 + 16, y + 14); c.lineTo(W / 2, y + 28); c.lineTo(W / 2 - 16, y + 14); c.fill(); } }), roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, .006, 18); A.add(rug);
  // chairs, laptops, books and students at the reading tables
  const seats = [], tops = [], piles = [];
  for (const x of [-8, 8]) for (let z = 14; z <= 21; z += 3.5) { for (const sx of [-1.8, -.6, .6, 1.8]) for (const sz of [-1, 1]) seats.push([x + sx, .45, z + sz * .95, sz < 0 ? 0 : Math.PI]); }
  chairs(A, seats);
  const people = seats.filter(() => Math.random() < .3).slice(0, 9);
  for (const [x, h, z, ry] of people) { const toward = ry === 0 ? 1 : -1; if (Math.random() < .6) tops.push([x, .77, z + toward * .55, ry]); else piles.push([x + .15, .77, z + toward * .5]); }
  for (let i = 0; i < 10; i++) piles.push([pick([-8, 8]) + rnd(-2.2, 2.2), .77, pick([14, 17.5, 21]) + rnd(-.4, .4)]);
  laptops(A, tops); bookStacks(A, piles); seated(A, ctx, people);
  // a computer row along the west wall, near the entrance
  for (let i = 0; i < 4; i++) { const z = 24.5 + i * 1.8; A.box(1.4, .74, .7, MAT.counter, -15.2, 0, z, { cast: true }); const mon = new THREE.Mesh(new THREE.BoxGeometry(.06, .4, .6), M({ color: '#1b1f22', emissive: '#6fa8dc', emissiveIntensity: .3 })); mon.position.set(-15.55, 1.02, z); A.add(mon); }
  chairs(A, [0, 1, 2, 3].map(i => [-14.2, .45, 24.5 + i * 1.8, -Math.PI / 2]), '#1d3b30');
  seated(A, ctx, [[-14.25, .45, 26.3, -Math.PI / 2]]);
  wallSign(A, -15.95, 2.4, 27, Math.PI / 2, 'COMPUTERS', '#1B282E', '#F2F0E7', 2);
  // bookcases on the east wall, plants, signs over the stacks, a globe and a book return
  bookcase(A, 15.75, 14.5, 7, -Math.PI / 2);
  for (const [x, z] of [[-15, 1], [15, 1], [-15, 32.8], [14.8, 32.8], [-3.4, 26.5], [3.4, 26.5]]) plant(A, x, z, .9);
  const labels = ['000-199', '200-399', '400-599', '600-799', '800-999'];
  for (let r = 0; r < 5; r++) for (const sx of [-1, 1]) { const s = wallSign(A, sx * 4.4, 2.3, 2.5 + r * 2, sx > 0 ? -Math.PI / 2 : Math.PI / 2, labels[r], '#1B282E', '#C8A665', .9); s.scale.set(1, .7, 1); }
  wallSign(A, 0, 4.4, 12, Math.PI, 'QUIET STUDY · PLEASE', '#1B282E', '#C8A665', 3.6);
  const globe = new THREE.Group(); { const s = new THREE.Mesh(new THREE.SphereGeometry(.32, 20, 14), M({ map: canvasTex(256, 128, (c, W, H) => { c.fillStyle = '#2d5f8a'; c.fillRect(0, 0, W, H); c.fillStyle = '#c8b27a'; for (let k = 0; k < 14; k++) { c.beginPath(); c.ellipse(Math.random() * W, 20 + Math.random() * 88, 10 + Math.random() * 26, 6 + Math.random() * 16, Math.random(), 0, 7); c.fill(); } }), roughness: .5 })); s.position.y = 1.15; globe.add(s); const st = new THREE.Mesh(new THREE.CylinderGeometry(.04, .2, .8, 10), MAT.brass); st.position.y = .4; globe.add(st); }
  globe.position.set(-4.5, 0, 24.4); A.add(globe); A.collider(-4.75, -4.25, 24.15, 24.65, 1.4);
  const ret = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.1, .7), M({ color: '#1d3b30', roughness: .5 })); ret.position.set(3, .55, 31.2); A.add(ret); A.collider(2.55, 3.45, 30.85, 31.55, 1.1); wallSign(A, 3, 1.25, 30.84, Math.PI, 'BOOK RETURN', '#1d3b30', '#F2F0E7', .85).scale.set(1, .6, 1);
  // browsing the stacks
  for (const route of [[[-12.6, 3.5], [-4.9, 3.5]], [[4.9, 7.5], [12.6, 7.5]], [[-12.6, 9.5], [-4.9, 9.5]]]) { const p = makePerson(randomLook()); A.add(p.root); ctx.insideWalkers.push({ person: p, route, i: 1, dir: 1, x: route[0][0], z: route[0][1], speed: rnd(.55, .75), pause: rnd(0, 3), side: 0, area: A, browse: true }); }
}

function dressDorm(A, ctx) {
  // common room: rug, coffee table snacks, bean bags, a bookshelf, a game console; two people watching TV
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(5, 4), M({ color: '#7a5a3a', roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(-8, .006, 24.6); A.add(rug);
  const pizza = new THREE.Mesh(new THREE.BoxGeometry(.45, .05, .45), M({ color: '#d8c8a8' })); pizza.position.set(-8.3, .48, 24.6); A.add(pizza);
  for (const [x, c] of [[-7.6, '#c8342b'], [-7.4, '#2d6cb5']]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(.04, .035, .12, 10), M({ color: c })); cup.position.set(x, .51, 24.4); A.add(cup); }
  const ctl = new THREE.Mesh(new THREE.BoxGeometry(.16, .03, .1), M({ color: '#141619' })); ctl.position.set(-7.8, .47, 24.85); A.add(ctl);
  for (const [x, z, c] of [[-5.4, 26.8, '#e0702b'], [-6.6, 27.6, '#3a9d5d']]) { const b = new THREE.Mesh(new THREE.SphereGeometry(.45, 16, 10), M({ color: c, roughness: .9 })); b.scale.y = .6; b.position.set(x, .27, z); b.castShadow = true; A.add(b); A.collider(x - .4, x + .4, z - .4, z + .4, .5); }
  const stand = new THREE.Mesh(new THREE.BoxGeometry(2.4, .5, .4), M({ color: '#3a2c20' })); stand.position.set(-8, .25, 29.6); A.add(stand); const con = new THREE.Mesh(new THREE.BoxGeometry(.4, .08, .3), M({ color: '#141619' })); con.position.set(-7.5, .54, 29.6); A.add(con);
  bookcase(A, -11.75, 26, 3, Math.PI / 2);
  seated(A, ctx, [[-8.6, .5, 22.15, 0], [-7.4, .5, 22.15, 0]], 'sit');
  // the west lounge: ping-pong, vending machines and a bulletin board
  const pp = new THREE.Group(); { const top = new THREE.Mesh(new THREE.BoxGeometry(1.52, .04, 2.74), M({ color: '#1f5c44', roughness: .5 })); top.position.y = .76; pp.add(top); const ln = new THREE.Mesh(new THREE.BoxGeometry(.02, .041, 2.74), M({ color: '#f2f0e7' })); ln.position.y = .762; pp.add(ln); const net = new THREE.Mesh(new THREE.BoxGeometry(1.6, .15, .01), M({ color: '#f2f0e7', transparent: true, opacity: .7 })); net.position.y = .85; pp.add(net); for (const [a, b] of [[-.65, -1.2], [.65, -1.2], [-.65, 1.2], [.65, 1.2]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.05, .74, .05), MAT.metal); l.position.set(a, .37, b); pp.add(l); } }
  pp.position.set(-7.2, 0, 10); A.add(pp); A.collider(-7.96, -6.44, 8.63, 11.37, .8);
  const ppBall = new THREE.Mesh(new THREE.SphereGeometry(.02, 8, 6), M({ color: '#f2f0e7' })); A.add(ppBall); ctx.pingpong = { ball: ppBall, t: 0, x: -7.2, z: 10 };
  ctx.pingpong.players = [[-7.2, 7.9, 0], [-7.2, 12.1, Math.PI]].map(([x, z, yaw]) => { const p = makePerson(randomLook()); p.pose = 'raise'; p.root.position.set(x, 0, z); p.root.rotation.y = yaw; A.add(p.root); ctx.inside.push({ person: p, area: A }); A.collider(x - .3, x + .3, z - .3, z + .3, 1.8); return p; });
  for (const [z, c, t] of [[3.4, '#b2342b', 'SNACKS'], [4.8, '#2d6cb5', 'DRINKS']]) { const v = new THREE.Mesh(new THREE.BoxGeometry(.8, 1.9, 1.2), M({ color: c, roughness: .4 })); v.position.set(-11.55, .95, z); A.add(v); const g = new THREE.Mesh(new THREE.PlaneGeometry(.8, 1.1), M({ color: '#cfe9ff', emissive: '#9fd3f0', emissiveIntensity: .45 })); g.position.set(-11.14, 1.15, z); g.rotation.y = Math.PI / 2; A.add(g); wallSign(A, -11.14, 1.85, z, Math.PI / 2, t, c, '#fff', .8).scale.set(1, .5, 1); A.collider(-11.95, -11.15, z - .6, z + .6, 1.9); }
  const bb = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), M({ map: canvasTex(440, 260, (c, W, H) => { c.fillStyle = '#8a6d3b'; c.fillRect(0, 0, W, H); c.fillStyle = '#5a4030'; c.lineWidth = 10; c.strokeStyle = '#5a4030'; c.strokeRect(5, 5, W - 10, H - 10); const notes = [['FLOOR MEETING', 'Sun 8 PM · pizza'], ['INTRAMURAL', 'basketball signups'], ['QUIET HOURS', '10 PM - 8 AM'], ['LOST: blue', 'water bottle'], ['STUDY GROUP', 'Econ 2010']]; notes.forEach(([a, b], i) => { const x = 20 + (i % 3) * 140, y = 20 + Math.floor(i / 3) * 120; c.fillStyle = ['#f2e6a0', '#f2f0e7', '#ffd0c0', '#c8e6ff', '#d8f2c8'][i]; c.fillRect(x, y, 125, 100); c.fillStyle = '#222'; c.font = '700 17px Inter, sans-serif'; c.fillText(a, x + 8, y + 30); c.font = '500 15px Inter, sans-serif'; c.fillText(b, x + 8, y + 56); c.fillStyle = '#c8342b'; c.beginPath(); c.arc(x + 62, y + 8, 5, 0, 7); c.fill(); }); }) }));
  bb.position.set(-11.94, 1.6, 15.5); bb.rotation.y = Math.PI / 2; A.add(bb);
  // the hallway: whiteboards and name tags on the doors, doormats, posters
  const dec = (x, z, ry, name) => { const wb = new THREE.Mesh(new THREE.PlaneGeometry(.42, .32), M({ map: canvasTex(128, 96, (c, W, H) => { c.fillStyle = '#f8f8f4'; c.fillRect(0, 0, W, H); c.strokeStyle = '#888'; c.lineWidth = 4; c.strokeRect(2, 2, W - 4, H - 4); c.fillStyle = pick(['#2d6cb5', '#c8342b', '#3a9d5d']); c.font = '700 22px Inter, sans-serif'; c.fillText(name, 10, 34); c.font = '500 16px Inter, sans-serif'; c.fillText(pick(['go pokes!', 'knock first', 'back at 5', ':)', 'gym till 7']), 10, 64); }) })); wb.position.set(x + Math.sin(ry) * .012, 1.45, z + Math.cos(ry) * .012); wb.rotation.y = ry; A.add(wb);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(.8, .5), M({ color: pick(['#3a4046', '#5a3a24', '#1d3b30']), roughness: 1 })); mat.rotation.x = -Math.PI / 2; mat.position.set(x + Math.sin(ry) * .35, .005, z + Math.cos(ry) * .35); A.add(mat); };
  ['Maya & Lena', 'Chris', 'Omar + Dev', 'Jordan'].forEach((n, i) => dec(-2.37, 3 + i * 3.2, Math.PI / 2, n)); dec(2.37, 2, -Math.PI / 2, 'Grace'); dec(2.37, 14.5, -Math.PI / 2, 'Sam & Ty');
  poster(A, -2.37, 1.6, 4.6, Math.PI / 2, ['HOMECOMING', 'WEEK', '★'], '#e0702b'); poster(A, 2.37, 1.6, 3.6, -Math.PI / 2, ['WALK-ON', 'TRYOUTS', 'GIA · 6 PM'], '#141619');
  // the front desk: a monitor, a phone and mail cubbies on the wall behind
  const mon = new THREE.Mesh(new THREE.BoxGeometry(.5, .35, .05), M({ color: '#1b1f22', emissive: '#6fa8dc', emissiveIntensity: .3 })); mon.position.set(4.3, 1.3, 23.9); A.add(mon);
  const cub = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, .26, .05), M({ color: '#5a4030' }), 40), o = new THREE.Object3D(); let n = 0; for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) { o.position.set(3.15 + c * .37, 1.3 + r * .3, 20.62); o.updateMatrix(); cub.setMatrixAt(n++, o.matrix); } A.add(cub);
  const letters = new THREE.InstancedMesh(new THREE.BoxGeometry(.18, .12, .02), M({ color: '#f2f0e7' }), 16); n = 0; for (let k = 0; k < 16; k++) { o.position.set(3.15 + Math.floor(Math.random() * 10) * .37, 1.24 + Math.floor(Math.random() * 4) * .3, 20.66); o.updateMatrix(); letters.setMatrixAt(n++, o.matrix); } A.add(letters);
  // room 214: a made bed, a desk with a laptop and lamp, posters, a window, a basketball and a pool cue in the corner
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(.6, .14, .4), M({ color: '#f2f0e7' })); pillow.position.set(8.2, .57, 10.5); A.add(pillow);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.2, .06, 1.22), M({ color: '#e0702b', roughness: 1 })); blanket.position.set(6.95, .53, 10.5); A.add(blanket);
  laptops(A, [[8.3, .76, 5.2, Math.PI]]);
  const dl = new THREE.Mesh(new THREE.ConeGeometry(.12, .16, 12, 1, true), M({ color: '#2d6cb5', emissive: '#ffd9a0', emissiveIntensity: .4, side: THREE.DoubleSide })); dl.position.set(8.75, 1.15, 5); A.add(dl);
  poster(A, 5.75, 1.9, 11.28, Math.PI, ['STILLWATER', 'BASKETBALL', '★'], '#e0702b', 1, 1.3); poster(A, 4, 1.8, 11.28, Math.PI, ['EIGHT', 'BALL', 'HALL'], '#1f5c44', .7, .95);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), M({ color: '#4a6a8a', emissive: '#7f9fc0', emissiveIntensity: .22 })); win.position.set(8.89, 1.7, 7.9); win.rotation.y = -Math.PI / 2; A.add(win);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(.04, 1.2, 1.7), M({ color: '#f2f0e7' })); frame.position.set(8.9, 1.7, 7.9); A.add(frame); win.position.x = 8.87;
  const room = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.8), M({ color: '#2a3a4a', roughness: 1 })); room.rotation.x = -Math.PI / 2; room.position.set(5.6, .006, 8); A.add(room);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), M({ color: '#d0652b', roughness: .8 })); ball.position.set(3.4, .12, 10.6); ball.castShadow = true; A.add(ball);
  const cue = new THREE.Mesh(new THREE.CylinderGeometry(.008, .015, 1.45, 6), MAT.rail); cue.position.set(8.75, .72, 11.1); cue.rotation.z = .12; A.add(cue);
  const fridge = new THREE.Mesh(new THREE.BoxGeometry(.5, .8, .5), M({ color: '#2a2d30', roughness: .4 })); fridge.position.set(3.1, .4, 4.9); A.add(fridge); A.collider(2.85, 3.35, 4.65, 5.15, .8);
  bookStacks(A, [[8.6, .76, 5.45], [3.1, .8, 4.9]]);
  // laundry: dryers stacked on the washers, a folding table and a basket
  for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(new THREE.BoxGeometry(.8, .85, .7), M({ color: '#dfe2e4', roughness: .3 })); d.position.set(11.4, 1.33, 12 + i * .9); A.add(d); const w = new THREE.Mesh(new THREE.CircleGeometry(.22, 16), M({ color: '#3a4046' })); w.position.set(11.0, 1.35, 12 + i * .9); w.rotation.y = -Math.PI / 2; A.add(w); }
  A.box(2, .9, .8, M({ color: '#e8e4d8' }), 10.2, 0, 16.4); const basket = new THREE.Mesh(new THREE.CylinderGeometry(.28, .22, .4, 12, 1, true), M({ color: '#6fa8dc', side: THREE.DoubleSide })); basket.position.set(9.8, 1.1, 16.4); A.add(basket);
  for (const [x, z] of [[-11.3, 20.6], [11.3, 28.8], [-3.3, 19]]) plant(A, x, z, .85);
}

function dressLecture(A, ctx) {
  // a chair behind every desk, laptops and notebooks, students in about a third of the seats
  const seats = [], gear = [], books = [];
  for (let r = 0; r < 6; r++) { const z = 6 + r * 1.6, h = r * .3; for (const sx of [-1, 1]) for (const k of [2.6, 4, 5.4, 6.8, 8.2]) seats.push([sx * k, h + .45, z + .25, Math.PI]); }
  chairs(A, seats, '#2a3a4a');
  const filled = seats.filter(() => Math.random() < .35);
  for (const [x, h, z] of filled) { if (Math.random() < .55) gear.push([x, h + .37, z - .7, Math.PI]); else books.push([x, h + .37, z - .7]); }
  laptops(A, gear); bookStacks(A, books); seated(A, ctx, filled, () => Math.random() < .7 ? 'sitWrite' : 'sit');
  // a projector screen to the side of the whiteboard, the projector, a clock, an exit sign, windows down the side walls
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.1), M({ map: canvasTex(512, 316, (c, W, H) => { c.fillStyle = '#f8f8f4'; c.fillRect(0, 0, W, H); c.fillStyle = '#1d3557'; c.fillRect(0, 0, W, 64); c.fillStyle = '#fff'; c.font = '700 34px Inter, sans-serif'; c.fillText('Week 3: Know your customer', 18, 44); c.fillStyle = '#2a3a46'; c.font = '500 26px Inter, sans-serif'; ['• Who are you helping?', '• What do they need?', '• Why would they pick you?'].forEach((l, i) => c.fillText(l, 30, 120 + i * 50)); c.fillStyle = '#e0702b'; [60, 110, 80, 140].forEach((hh, i) => c.fillRect(330 + i * 40, 280 - hh, 28, hh)); }), emissive: '#ffffff', emissiveIntensity: .0 }));
  scr.material.emissiveMap = scr.material.map; scr.material.emissiveIntensity = .55; scr.position.set(7, 2.7, .14); A.add(scr);
  const pj = new THREE.Mesh(new THREE.BoxGeometry(.4, .14, .35), M({ color: '#d8d8d8' })); pj.position.set(4.5, 4.75, 8); A.add(pj); const mount = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .3, 6), MAT.metal); mount.position.set(4.5, 4.9, 8); A.add(mount);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(.3, 24), M({ map: canvasTex(128, 128, (c, W, H) => { c.fillStyle = '#f8f8f4'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#141619'; c.lineWidth = 6; c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(64, 64); c.lineTo(64, 24); c.moveTo(64, 64); c.lineTo(94, 72); c.stroke(); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; c.fillRect(64 + Math.cos(a) * 52 - 2, 64 + Math.sin(a) * 52 - 2, 4, 4); } }) })); clock.position.set(-7, 4.1, .14); A.add(clock);
  wallSign(A, 0, 2.95, 17.85, Math.PI, 'EXIT', '#8a1c1c', '#fff', .7).scale.set(1, .7, 1);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.6), M({ color: '#9fc4e0', emissive: '#bcd8f0', emissiveIntensity: .55 })); w.position.set(sx * 9.97, 3, 4 + i * 5); w.rotation.y = -sx * Math.PI / 2; A.add(w); const f = new THREE.Mesh(new THREE.BoxGeometry(.04, 1.7, 1.9), M({ color: '#e8e4d8' })); f.position.set(sx * 9.99, 3, 4 + i * 5); A.add(f); }
  laptops(A, [[-2.5, 1.12, 2.6, 0]]);
  const mic = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .3, 6), MAT.black); mic.position.set(-2.2, 1.25, 2.4); mic.rotation.x = .5; A.add(mic);
  const bags = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, .36, .18), M({ roughness: .8 }), filled.length), o = new THREE.Object3D(), col = new THREE.Color();
  filled.forEach(([x, h, z], i) => { o.position.set(x + .35, h - .45 + .18, z + .1); o.rotation.set(0, rnd(-.5, .5), 0); o.updateMatrix(); bags.setMatrixAt(i, o.matrix); bags.setColorAt(i, col.set(pick(['#1d3557', '#141619', '#b2342b', '#3a9d5d', '#5a5f66']))); }); A.add(bags);
}

function dressLocker(A, ctx) {
  // players: two sitting at their lockers, one stretched out in a recliner, one grabbing a snack at the counter
  const P = (look) => ({ skin: pick(['darkBrown', 'brown', 'light', 'medium']), hair: 'black', hairStyle: pick(['buzz', 'short', 'curly']), shirt: pick(['orange', 'black', 'gray', 'white']), pants: 'black', shoes: 'white', height: rnd(1.92, 2.05), ...look });
  const sitAt = (k, side) => { const a = -1.12 + k * (2.02 / 13), x = side * Math.cos(a) * 9.4 * .93, z = -14.2 + Math.sin(a) * 9.4 * .93, yaw = Math.atan2(-x, -14.2 - z); return [x, .52, z, yaw]; };
  for (const [x, h, z, yaw] of [sitAt(3, 1), sitAt(9, -1)]) { const look = P({}), p = makePerson(look); p.pose = 'sit'; p.root.position.set(x, h - .9 * (look.height / 1.75), z); p.root.rotation.y = yaw; A.add(p.root); ctx.inside.push({ person: p, area: A }); }
  { const look = P({ shirt: 'gray' }), p = makePerson(look); p.pose = 'sit'; p.root.position.set(8.2, 4 + .55 - .9 * (look.height / 1.75), 11.3); p.root.rotation.y = Math.PI / 2; A.add(p.root); ctx.inside.push({ person: p, area: A }); }
  { const p = makePerson(P({ shirt: 'orange' })); p.root.position.set(-6.4, 4, 13.6); p.root.rotation.y = Math.PI; A.add(p.root); ctx.inside.push({ person: p, area: A }); A.collider(-6.7, -6.1, 13.3, 13.9, 6); }
}
