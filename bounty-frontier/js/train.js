'use strict';
// ============================================================
// Bounty Frontier · train
// The Frontier Line runs the railroad loop all day. Some runs carry a guarded payroll safe.
// ============================================================
const CARS = [{ n: 'loco', len: 10, deck: 4.0 }, { n: 'tender', len: 6, deck: 2.75 }, { n: 'express', len: 11, deck: 1.45 }, { n: 'gon', len: 11, deck: 1.45 }, { n: 'gon', len: 11, deck: 1.45 }, { n: 'cab', len: 8, deck: 3.85 }];
{ let o = 0; CARS.forEach(c => { c.off = o + c.len / 2; o += c.len + 1.4; }); }
const SAFE_CAR = 2;
const CT = CARS.map(() => ({ x: 0, y: 0, z: 0, yaw: 0 })), CPv = CARS.map(() => ({ x: 0, y: 0, z: 0, yaw: 0 }));
const stackPos = new T.Vector3();
let payTag = null, safeMesh = null;
function buildTrain() {
  CARS.forEach(c => {
    const g = new T.Group(); scene.add(g); c.g = g; const L = c.len;
    for (const zz of [-L / 2 + 1.6, L / 2 - 1.6]) for (const xx of [-0.85, 0.85]) { const w = cy(0.5, 0.5, 0.2, 10, '#2a2a2a', xx, 0.55, zz, g); w.rotation.z = Math.PI / 2; }
    bx(2.3, 0.4, L, '#2b2522', 0, 0.95, 0, g);
    if (c.n === 'loco') {
      const b = cy(1.05, 1.05, L * 0.62, 14, '#1f1f22', 0, 2.2, L * 0.13, g); b.rotation.x = Math.PI / 2;
      bx(2.2, 0.3, L * 0.62, '#7a1e16', 0, 1.25, L * 0.13, g);
      bx(2.6, 2.7, 3.2, '#7a1e16', 0, 2.55, -L / 2 + 1.6, g); bx(3, 0.22, 3.6, '#1f1f22', 0, 3.95, -L / 2 + 1.6, g);
      bx(2.62, 0.9, 1.2, '#20262c', 0, 3, -L / 2 + 2.6, g);
      cy(0.32, 0.55, 1.8, 10, '#1f1f22', 0, 3.7, L / 2 - 1.6, g); cy(0.6, 0.4, 0.4, 10, '#1f1f22', 0, 4.75, L / 2 - 1.6, g);
      cy(0.45, 0.5, 0.6, 10, '#b8892e', 0, 3.4, L * 0.05, g);
      const hl = new T.Mesh(bgeo(0.5, 0.5, 0.3), new T.MeshBasicMaterial({ color: '#ffe6a0' })); hl.position.set(0, 3.0, L / 2 + 0.05); g.add(hl);
      const cc = bx(2.2, 0.9, 1.2, '#7a1e16', 0, 0.7, L / 2 + 0.5, g); cc.rotation.x = -0.5;
    } else if (c.n === 'tender') { bx(2.5, 1.7, L - 0.4, '#3a2a22', 0, 1.95, 0, g); bx(2.2, 0.3, L - 1, '#111', 0, 2.85, 0, g); }
    else if (c.n === 'gon' || c.n === 'express') {
      const wall = c.n === 'express' ? '#2f4a5a' : '#8a4a2a';
      bx(2.6, 0.2, L, '#6e3b22', 0, 1.35, 0, g);
      for (const sx of [-1.3, 1.3]) bx(0.12, 0.9, L, wall, sx, 1.9, 0, g);
      for (const sz of [-L / 2, L / 2]) bx(2.6, 0.9, 0.12, wall, 0, 1.9, sz, g);
      if (c.n === 'express') {
        safeMesh = new T.Group(); safeMesh.position.set(0, 1.45, 0); g.add(safeMesh);
        bx(1.3, 1.4, 1.1, '#2a2c30', 0, 0.7, 0, safeMesh); bx(1.34, 0.1, 1.14, '#c9a13a', 0, 1.36, 0, safeMesh); bx(0.5, 0.5, 0.06, '#c9a13a', 0.2, 0.75, 0.56, safeMesh); cy(0.12, 0.12, 0.08, 10, '#d8b24a', -0.3, 0.75, 0.58, safeMesh).rotation.x = Math.PI / 2;
        bx(1, 1, 1, '#a87b45', 0.65, 1.95, L / 2 - 1.3, g); bx(1, 0.8, 1, '#8a6a3a', -0.65, 1.85, -L / 2 + 1.6, g);
        payTag = tagSprite('PAYROLL', '#ffd27a'); payTag.position.set(0, 4.2, 0); payTag.scale.set(3.4, 0.64, 1); g.add(payTag);
      } else { bx(1, 1, 1, '#a87b45', 0.65, 1.95, L / 2 - 1.3, g); bx(1, 1, 1, '#a87b45', -0.65, 1.95, -L / 2 + 1.8, g); }
    } else { bx(2.6, 0.2, L, '#6e3b22', 0, 1.35, 0, g); bx(2.5, 2.4, L - 2, '#8f2a1c', 0, 2.65, 0, g); bx(2.8, 0.15, L - 1.4, '#3a2416', 0, 3.85, 0, g); bx(1.4, 0.9, 2, '#8f2a1c', 0, 4.3, 0, g); }
  });
}
function placeTrain(s) {
  CARS.forEach((c, i) => { CPv[i] = Object.assign({}, CT[i]); const p = trackAt(s - c.off); CT[i] = { x: p.x, y: p.y + 0.1, z: p.z, yaw: p.yaw }; c.g.position.set(p.x, p.y + 0.1, p.z); c.g.rotation.y = p.yaw; });
  const l = CT[0]; stackPos.set(l.x + Math.sin(l.yaw) * 3.4, l.y + 5, l.z + Math.cos(l.yaw) * 3.4);
  if (payTag) { payTag.visible = world.pay === 1; safeMesh.children[3].rotation.y = world.pay === 2 ? 0 : 0; safeMesh.children[2].position.z = world.pay === 2 ? 0.9 : 0.56; }
}
const toLocal = (t, x, z) => { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.yaw), s = Math.sin(t.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
const toWorld = (t, lx, lz) => { const c = Math.cos(t.yaw), s = Math.sin(t.yaw); return [t.x + lx * c + lz * s, t.z - lx * s + lz * c]; };
function safePos() { const t = CT[SAFE_CAR], [x, z] = toWorld(t, 0, 0); return { x, y: t.y + CARS[SAFE_CAR].deck, z }; }
function carUnder(x, z, y) {
  let g = hAt(x, z), car = -1;
  for (let i = 0; i < CARS.length; i++) {
    const t = CT[i]; if (Math.abs(t.x - x) > 9 || Math.abs(t.z - z) > 9) continue; const [lx, lz] = toLocal(t, x, z);
    if (Math.abs(lx) < 1.35 && Math.abs(lz) < CARS[i].len / 2 - 0.1) { const d = t.y + CARS[i].deck; if (y >= d - 0.8 && d > g) { g = d; car = i; } }
  }
  return [g, car];
}
function pushFromTrain(p, rad) {
  for (let i = 0; i < CARS.length; i++) {
    const t = CT[i]; if (Math.abs(t.x - p.x) > 10 || Math.abs(t.z - p.z) > 10) continue; const [lx, lz] = toLocal(t, p.x, p.z);
    if (Math.abs(lx) < 1.4 + rad && Math.abs(lz) < CARS[i].len / 2 + 0.2 && p.y < t.y + CARS[i].deck - 0.8) { const [wx, wz] = toWorld(t, lx < 0 ? -1.4 - rad : 1.4 + rad, lz); p.x = wx; p.z = wz; }
  }
}
function nearTrain(x, z, r) { for (let i = 0; i < CARS.length; i++) { const t = CT[i]; const [lx, lz] = toLocal(t, x, z); if (Math.abs(lx) < 1.4 + r && Math.abs(lz) < CARS[i].len / 2 + r) return i; } return -1; }
