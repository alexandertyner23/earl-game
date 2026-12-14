'use strict';
// ============================================================
// Bounty Frontier · characters
// Low-poly cowboys, horses, outfits for every kind of person, and the townsfolk who wander the streets.
// ============================================================
function makeMan(o) {
  const g = new T.Group(), body = new T.Group(), u = { body }; g.add(body);
  const leg = x => { const p = new T.Group(); p.position.set(x, 0.95, 0); bx(0.22, 0.9, 0.24, o.pants, 0, -0.45, 0, p); bx(0.24, 0.2, 0.36, '#2e1d12', 0, -0.88, 0.05, p); body.add(p); return p; };
  u.lL = leg(0.13); u.lR = leg(-0.13);
  if (o.dress) { const sk = new T.Mesh(cgeo(0.26, 0.48, 0.92, 8), mat(o.dress)); sk.position.y = 0.52; sk.castShadow = true; body.add(sk); }
  bx(0.56, 0.62, 0.32, o.shirt, 0, 1.27, 0, body);
  if (o.vest) bx(0.6, 0.44, 0.36, o.vest, 0, 1.34, -0.01, body);
  if (o.coat) bx(0.64, 0.95, 0.38, o.coat, 0, 1.13, -0.02, body);
  if (o.badge) bx(0.1, 0.1, 0.04, '#e8c547', 0.16, 1.42, 0.2, body);
  if (!o.dress) { bx(0.6, 0.1, 0.36, '#2e1d12', 0, 0.99, 0, body); bx(0.12, 0.1, 0.06, '#d9b45a', 0, 0.99, 0.19, body); }
  bx(0.32, 0.34, 0.32, o.skin, 0, 1.78, 0, body);
  if (o.band) bx(0.34, 0.15, 0.34, o.band, 0, 1.69, 0, body);
  if (o.beard) bx(0.3, 0.12, 0.06, o.beard, 0, 1.66, 0.16, body);
  if (o.hair) bx(0.34, 0.3, 0.12, o.hair, 0, 1.76, -0.16, body);
  const hat = new T.Group(); hat.position.y = 1.97; body.add(hat); u.hat = hat; u.hatCol = o.hat;
  if (o.bonnet) { bx(0.4, 0.3, 0.34, o.hat, 0, -0.02, -0.03, hat); }
  else if (o.hat) {
    const brim = new T.Mesh(cgeo(0.46, 0.46, 0.04, 14), mat(o.hat)); brim.scale.z = 1.15; brim.castShadow = true; hat.add(brim);
    const cr = new T.Mesh(cgeo(0.2, 0.25, 0.24, 10), mat(o.hat)); cr.position.y = 0.13; cr.castShadow = true; hat.add(cr);
  }
  const arm = x => { const p = new T.Group(); p.position.set(x, 1.53, 0); bx(0.17, 0.6, 0.19, o.coat || o.shirt, 0, -0.3, 0, p); bx(0.15, 0.14, 0.15, o.skin, 0, -0.66, 0, p); body.add(p); return p; };
  u.aL = arm(0.37); u.aR = arm(-0.37);
  u.gR = new T.Group(); u.aR.add(u.gR); u.gL = new T.Group(); u.aL.add(u.gL);
  u.mzR = new T.Object3D(); u.aR.add(u.mzR); u.mzL = new T.Object3D(); u.aL.add(u.mzL);
  g.userData = u; if (o.gun !== null) setGun(g, o.gun || 'revolver'); return g;
}
// ---------------- guns: detailed models, built barrel along +z, sights up +y, hand at the origin ----------------
const GUN_MC = {};
const gmat = (c, shiny) => GUN_MC[c + shiny] || (GUN_MC[c + shiny] = shiny ? new T.MeshPhongMaterial({ color: c, specular: '#9a9a9a', shininess: 70, flatShading: true }) : new T.MeshLambertMaterial({ color: c, flatShading: true }));
function gpart(g, geo, c, shiny, x, y, z, rx = 0) { const m = new T.Mesh(geo, gmat(c, shiny)); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; }
const gbar = (g, r, len, c, x, y, z, seg = 10) => gpart(g, cgeo(r, r, len, seg), c, true, x, y, z + len / 2, Math.PI / 2);
const STEEL = '#3b3f45', BLUED = '#24272d', BRASS = '#b8913a', WALNUT = '#6a3f22', OAK = '#8a5a30', IVORY = '#e6dcc4';
function gunMesh(type) {
  const g = new T.Group(); let len, sightY;
  if (type === 'rifle') {
    gpart(g, bgeo(0.046, 0.085, 0.16), BRASS, true, 0, 0.012, 0.0);                         // receiver
    gpart(g, bgeo(0.05, 0.1, 0.3), WALNUT, false, 0, -0.035, -0.23, -0.12);                 // stock
    gpart(g, bgeo(0.052, 0.13, 0.03), '#2a1a10', false, 0, -0.06, -0.385, -0.12);           // butt plate
    gbar(g, 0.012, 0.56, BLUED, 0, 0.035, 0.08);                                             // barrel
    gbar(g, 0.0095, 0.42, STEEL, 0, 0.008, 0.08);                                            // magazine tube
    gpart(g, bgeo(0.044, 0.04, 0.24), WALNUT, false, 0, 0.012, 0.2);                        // forend
    const lv = gpart(g, new T.TorusGeometry(0.038, 0.007, 5, 12, Math.PI * 1.4), STEEL, true, 0, -0.06, 0.01); lv.rotation.set(0, Math.PI / 2, 0.6);   // lever loop
    gpart(g, bgeo(0.006, 0.04, 0.012), STEEL, true, 0, 0.06, 0.6);                         // front blade
    for (const x of [-0.011, 0.011]) gpart(g, bgeo(0.008, 0.04, 0.01), STEEL, true, x, 0.06, 0.16);   // buckhorn rear sight
    len = 0.64; sightY = 0.08;
  } else if (type === 'shotgun') {
    gpart(g, bgeo(0.06, 0.07, 0.12), STEEL, true, 0, 0.008, 0);                             // action
    gpart(g, bgeo(0.052, 0.1, 0.3), OAK, false, 0, -0.04, -0.21, -0.14);                    // stock
    gbar(g, 0.0155, 0.5, BLUED, -0.0155, 0.025, 0.06); gbar(g, 0.0155, 0.5, BLUED, 0.0155, 0.025, 0.06);   // side-by-side barrels
    gpart(g, bgeo(0.02, 0.006, 0.5), STEEL, true, 0, 0.042, 0.31);                          // rib
    gpart(g, bgeo(0.05, 0.035, 0.18), OAK, false, 0, -0.005, 0.15);                         // forend
    for (const x of [-0.012, 0.012]) gpart(g, bgeo(0.008, 0.016, 0.03), STEEL, true, x, 0.05, -0.04);   // twin hammers
    gpart(g, bgeo(0.006, 0.022, 0.01), STEEL, true, 0, 0.055, 0.555); gpart(g, cgeo(0.006, 0.006, 0.01, 6), BRASS, true, 0, 0.066, 0.555);   // bead on a post
    for (const x of [-0.009, 0.009]) gpart(g, bgeo(0.006, 0.03, 0.01), STEEL, true, x, 0.055, 0.02);   // rear notch
    len = 0.56; sightY = 0.07;
  } else {
    gpart(g, bgeo(0.04, 0.12, 0.055), type === 'dual' ? IVORY : WALNUT, false, 0, -0.06, -0.035, -0.38);   // grip
    gpart(g, bgeo(0.038, 0.055, 0.09), STEEL, true, 0, 0.012, 0.005);                      // frame
    const cyl = gpart(g, cgeo(0.03, 0.03, 0.058, 8), BLUED, true, 0, 0.02, 0.035, Math.PI / 2); cyl.rotation.y = Math.PI / 8;   // cylinder
    gbar(g, 0.012, 0.16, BLUED, 0, 0.031, 0.064);                                            // barrel
    gbar(g, 0.005, 0.12, STEEL, 0, 0.012, 0.07, 6);                                          // ejector rod
    gpart(g, bgeo(0.012, 0.024, 0.02), STEEL, true, 0, 0.034, -0.05, 0.9);                   // hammer, cocked back below the sight line
    for (const x of [-0.009, 0.009]) gpart(g, bgeo(0.006, 0.01, 0.012), STEEL, true, x, 0.043, -0.035);   // rear notch
    const tg = gpart(g, new T.TorusGeometry(0.018, 0.004, 4, 10, Math.PI), BRASS, true, 0, -0.022, 0.0); tg.rotation.set(0, Math.PI / 2, Math.PI);   // trigger guard
    gpart(g, bgeo(0.005, 0.014, 0.008), STEEL, true, 0, 0.046, 0.218);                     // front sight
    len = 0.225; sightY = 0.046;
  }
  g.userData = { len, sightY }; return g;
}
// what each person holds: revolver, two revolvers, rifle or shotgun. Guns sit in the hand along the arm, so they point where the arm points.
function setGun(m, type) {
  const u = m.userData; if (u.gunType === type) return; u.gunType = type;
  for (const gg of [u.gR, u.gL]) while (gg.children.length) gg.remove(gg.children[0]);
  u.long = type === 'rifle' || type === 'shotgun'; u.dual = type === 'dual';
  const hold = (gg, mz) => { const w = gunMesh(type), S = 1.25; w.scale.setScalar(S); w.rotation.x = Math.PI / 2; w.position.set(0, -0.68, 0.03); gg.add(w); mz.position.set(0, -0.68 - w.userData.len * S, 0.03 + 0.03 * S); };
  hold(u.gR, u.mzR); if (u.dual) hold(u.gL, u.mzL);
}
function animMan(m, dt, s) {
  const u = m.userData; u.ph = (u.ph || 0) + dt * Math.min(s.spd, 9) * 1.7;
  const k = Math.min(1, s.spd / 4) * 0.85, sw = Math.sin(u.ph) * k;
  if (s.mounted) { u.lL.rotation.set(-0.45, 0, 0.6); u.lR.rotation.set(-0.45, 0, -0.6); }
  else { u.lL.rotation.set(sw, 0, 0); u.lR.rotation.set(-sw, 0, 0); }
  const aimA = -Math.PI / 2 - (s.pitch || 0) - (s.kick || 0);
  if (s.carry) { u.aL.rotation.set(-2.6, 0, -0.2); u.aR.rotation.set(s.aim ? aimA : -2.6, 0, s.aim ? 0 : 0.2); }
  else if (s.aim) {
    u.aR.rotation.set(aimA, 0, u.long ? 0.25 : 0);
    if (u.long) u.aL.rotation.set(aimA + 0.15, 0, -0.55); else if (u.dual) u.aL.rotation.set(-Math.PI / 2 - (s.pitch || 0) - (s.kickL || 0), 0, 0); else u.aL.rotation.set(s.mounted ? -0.7 : -sw * 0.8, 0, 0);
  } else { u.aR.rotation.set(s.mounted ? -0.7 : sw * 0.8, 0, 0); u.aL.rotation.set(s.mounted ? -0.7 : -sw * 0.8, 0, 0); }
  // crouch behind cover, stagger when hit
  const cr = s.crouch ? 1 : 0; u.cr = lerp(u.cr || 0, cr, ease(10, dt));
  u.body.position.y = -u.cr * 0.45; u.lL.rotation.x -= u.cr * 0.9; u.lR.rotation.x -= u.cr * 0.9;
  u.st = Math.max(0, (u.st || 0) - dt); u.body.rotation.x = -Math.sin(Math.min(1, u.st / 0.32) * Math.PI) * 0.35;
}
function muzzleOf(m, left) { const u = m.userData; m.updateMatrixWorld(true); return (left ? u.mzL : u.mzR).getWorldPosition(new T.Vector3()); }
function makeHorse(col, bare = false) {
  const g = new T.Group(), body = new T.Group(), u = { body }, dark = '#241812'; g.add(body); g.rotation.order = 'YXZ';
  bx(0.78, 0.85, 2.0, col, 0, 1.5, 0, body);
  const neck = bx(0.42, 1.0, 0.5, col, 0, 2.05, 0.95, body); neck.rotation.x = 0.6;
  bx(0.44, 0.22, 0.5, dark, 0, 2.2, 0.75, body).rotation.x = 0.6;
  const head = bx(0.36, 0.38, 0.8, col, 0, 2.45, 1.45, body); head.rotation.x = 0.35;
  bx(0.1, 0.22, 0.1, col, 0.12, 2.75, 1.2, body); bx(0.1, 0.22, 0.1, col, -0.12, 2.75, 1.2, body);
  const tail = bx(0.16, 0.9, 0.18, dark, 0, 1.4, -1.1, body); tail.rotation.x = -0.45;
  if (!bare) { bx(0.82, 0.14, 0.7, '#5a3218', 0, 1.97, -0.05, body); bx(0.84, 0.5, 0.06, '#5a3218', 0, 1.75, -0.05, body); }
  u.legs = [];
  for (const [x, z] of [[0.26, 0.75], [-0.26, 0.75], [0.26, -0.75], [-0.26, -0.75]]) { const p = new T.Group(); p.position.set(x, 1.15, z); bx(0.18, 1.1, 0.22, col, 0, -0.55, 0, p); bx(0.2, 0.14, 0.24, dark, 0, -1.08, 0, p); body.add(p); u.legs.push(p); }
  g.userData = u; return g;
}
function animHorse(h, dt, spd) {
  const u = h.userData, a = Math.abs(spd); u.ph = (u.ph || 0) + dt * (a > 13 ? 9.5 : a * 0.95 + (a > 0.3 ? 2 : 0)) * (a > 0.2 ? 1 : 0);
  const amp = Math.min(0.75, a * 0.07), off = a > 13 ? [0, 0.5, Math.PI, Math.PI + 0.5] : [0, Math.PI, Math.PI, 0];
  u.legs.forEach((l, i) => l.rotation.x = Math.sin(u.ph + off[i]) * amp);
  u.body.position.y = a > 13 ? Math.abs(Math.sin(u.ph)) * 0.12 : 0;
  return u.ph;
}
// tilt a horse to the slope of the ground under it
function slopeOf(x, z, yaw) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const pitch = Math.atan2(hAt(x + fx * 1.1, z + fz * 1.1) - hAt(x - fx * 1.1, z - fz * 1.1), 2.2);
  const roll = Math.atan2(hAt(x + rx * 0.5, z + rz * 0.5) - hAt(x - rx * 0.5, z - rz * 0.5), 1);
  return [-clamp(pitch, -0.5, 0.5), clamp(roll, -0.3, 0.3) * 0.6];
}
const HORSE_COLS = ['#6b4226', '#3b2a20', '#a8764a', '#d9cbb5', '#2a2522', '#8a5a36'];
const SKINS = ['#d9a77a', '#b07a52', '#8a5a3a', '#e3b58e'];
const OUT_SHIRTS = ['#6d5843', '#4a5a6a', '#7a3e2b', '#5b6b45', '#8a7a60', '#5a4a6a'];
// outfits: 0 outlaw, 1 outlaw rider, 2/3 boss, 4 lawman, 5 railroad guard
function outfit(k, id) {
  const h = n => hash(id * 3.7, n);
  if (k === 2 || k === 3) return { shirt: '#7a1f1a', coat: '#1d1a18', pants: '#2a2622', hat: '#111111', skin: SKINS[h(4) * 3 | 0], beard: '#3a2414', gun: 'shotgun' };
  if (k === 4) return { shirt: '#c9b48a', coat: '#7a5a3a', pants: '#3a3a3a', hat: '#e0d6c0', skin: SKINS[h(4) * 4 | 0], badge: true, gun: h(7) < 0.5 ? 'rifle' : 'revolver' };
  if (k === 5) return { shirt: '#d8d0c0', coat: '#1f2a44', pants: '#1f2a44', hat: '#1a1a1a', skin: SKINS[h(4) * 4 | 0], badge: true, gun: 'rifle' };
  return { shirt: OUT_SHIRTS[h(1) * 6 | 0], vest: h(2) < 0.5 ? '#2a1d14' : null, pants: '#4a3a2a', hat: ['#3a2a1c', '#5a4632', '#222'][h(3) * 3 | 0], skin: SKINS[h(4) * 3 | 0], band: h(5) < 0.7 ? '#8c1c13' : '#1a1a1a', gun: enemyGun(k, id) };
}
function enemyGun(k, id) { if (k === 2 || k === 3) return 'shotgun'; if (k === 5) return 'rifle'; if (k === 4) return hash(id * 3.7, 7) < 0.5 ? 'rifle' : 'revolver'; return id % 3 === 0 ? 'rifle' : 'revolver'; }

// ---------------- townsfolk ----------------
// Everyone in the posse sees the same townsfolk: their walk is worked out from the clock, not sent over the network.
const FOLK = [];
const FOLK_NAMES = ['Mrs. Abernathy', 'Old Pete', 'Doc Mullins', 'Clara', 'Ezra', 'Widow Hale', 'Silas', 'Martha', 'Jeb', 'Lottie', 'Amos', 'Ruth'];
function buildFolk() {
  TOWNS.forEach((t, ti) => {
    for (let i = 0; i < 9; i++) {
      const h = n => hash(ti * 31.1 + i * 7.3, n), woman = h(1) < 0.42;
      const o = woman ? { shirt: ['#c9a0a0', '#9ab0c9', '#d8c8a0', '#a8b890'][h(2) * 4 | 0], dress: ['#6a3a4a', '#3a4a6a', '#5a5a3a', '#7a5a3a'][h(3) * 4 | 0], pants: '#3a2a22', hat: ['#e8dcc0', '#c9b48a'][h(4) * 2 | 0], bonnet: true, skin: SKINS[h(5) * 4 | 0], hair: '#4a3020', gun: null }
        : { shirt: ['#d8d0c0', '#8a9aa8', '#a88a6a', '#c9b48a'][h(2) * 4 | 0], vest: h(3) < 0.6 ? ['#3a2a1c', '#4a4a4a', '#5a3a2a'][h(6) * 3 | 0] : null, pants: ['#4a3a2a', '#3a3a3a', '#5a4a3a'][h(7) * 3 | 0], hat: ['#5a4632', '#3a2a1c', '#8a7a60', '#222'][h(4) * 4 | 0], skin: SKINS[h(5) * 4 | 0], beard: h(8) < 0.3 ? '#6a6a6a' : null, gun: null };
      const m = makeMan(o); m.visible = false; scene.add(m);
      FOLK.push({ t: ti, i, m, dead: 0, x: t.x, y: t.h, z: t.z, yaw: 0, spd: 0, cx: (h(9) - 0.5) * 110, woman });
    }
  });
}
const FOLK_PER = 30;
function folkPoint(f, k) { const a = hash(f.t * 13.1 + f.i * 3.7, k * 0.917), b = hash(f.t * 7.9 + f.i * 11.3, k * 1.31); return townPt(TOWNS[f.t], clamp(f.cx + (a - 0.5) * 30, -76, 76), (b - 0.5) * 16); }
function updFolk(dt) {
  const now = Date.now() / 1000;
  for (const f of FOLK) {
    const t = TOWNS[f.t], near = Math.hypot(camera.position.x - t.x, camera.position.z - t.z) < 320;
    if (f.dead && TIME > f.dead) { f.dead = 0; f.m.rotation.x = 0; f.m.userData.hat.visible = true; }
    f.m.visible = near && (!f.dead || TIME < f.dead - 120);
    if (!near || f.dead) continue;
    const off = hash(f.t * 5.1 + f.i * 9.7, 3) * FOLK_PER, k = Math.floor((now + off) / FOLK_PER), fr = (now + off) - k * FOLK_PER;
    const [ax, az] = folkPoint(f, k), [bxx, bz] = folkPoint(f, k + 1), L = Math.hypot(bxx - ax, bz - az), walk = L / 1.35, u = clamp(fr / Math.max(walk, 0.01), 0, 1);
    const x = lerp(ax, bxx, u), z = lerp(az, bz, u), moving = u < 1 && L > 0.2;
    if (f.panic > 0) { f.panic -= dt; const a = Math.atan2(f.x - f.px, f.z - f.pz); f.x += Math.sin(a) * 4.5 * dt; f.z += Math.cos(a) * 4.5 * dt; collide(f, 0.4); f.yaw = angLerp(f.yaw, a, dt * 8); f.spd = 4.5; }
    else { const k2 = ease(f.back ? 2 : 30, dt); f.x = lerp(f.x, x, k2); f.z = lerp(f.z, z, k2); if (Math.hypot(f.x - x, f.z - z) < 0.3) f.back = false; f.spd = moving ? 1.35 : 0; if (moving) f.yaw = angLerp(f.yaw, Math.atan2(bxx - ax, bz - az), dt * 6); }
    f.y = t.h; f.m.position.set(f.x, f.y, f.z); f.m.rotation.y = f.yaw; animMan(f.m, dt, { spd: f.spd });
  }
}
function folkPanic(x, z) { for (const f of FOLK) if (!f.dead && Math.hypot(f.x - x, f.z - z) < 60) { f.panic = R(4, 7); f.px = x; f.pz = z; f.back = true; } }
