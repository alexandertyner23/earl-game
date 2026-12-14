'use strict';
// ============================================================
// Bounty Frontier · main
// Drawing people, horses and loot each frame, autosave, the main loop, and start-up.
// ============================================================
function rebuildMan() { if (man) scene.remove(man); man = makeMan({ shirt: COLORS[save.color] || COLORS[0], vest: '#3d2a1c', pants: '#3a4a5e', hat: '#5a3a22', skin: '#d9a77a', gun: save.cur }); scene.add(man); }
function rebuildHorse() { const old = horse; horse = makeHorse(save.fast ? '#d9cbb5' : '#6b4226'); scene.add(horse); if (old) scene.remove(old); }

// ---------------- enemies (pooled models) ----------------
const EV = new Map(), VPOOL = {};
const visKey = e => (e.k === 2 || e.k === 3 ? 'b' : e.k === 4 ? 'l' : e.k === 5 ? 'g' : 'o') + (MOUNTED(e.k) ? 'm' : '');
function enemyVis(e) {
  let v = EV.get(e.id); const key = visKey(e);
  if (v && v.key !== key) { releaseVis(e.id, v); v = null; }
  if (v) return v;
  const pool = VPOOL[key] || (VPOOL[key] = []);
  if (pool.length) { v = pool.pop(); v.g.visible = true; v.dead = false; v.tumble = 0; v.named = null; v.m.rotation.set(0, 0, 0); v.m.position.set(0, v.hs ? 0.95 : 0, 0); v.m.userData.hat.visible = true; v.m.userData.hat.rotation.set(0, 0, 0); v.m.userData.hat.position.z = 0; v.m.userData.gR.visible = v.m.userData.gL.visible = true; if (v.drop) { v.g.remove(v.drop); v.drop = null; } setGun(v.m, enemyGun(e.k, e.id)); }
  else {
    const g = new T.Group(), m = makeMan(outfit(e.k, e.id)); g.add(m); let hs = null;
    if (MOUNTED(e.k)) { hs = makeHorse(e.k === 4 ? '#8a5a36' : HORSE_COLS[hash(e.id * 3.7, 6) * 6 | 0]); g.add(hs); m.position.y = 0.95; }
    scene.add(g); v = { g, m, hs, tag: null, key };
  }
  EV.set(e.id, v); return v;
}
function releaseVis(id, v) { v.g.visible = false; if (v.tag) { v.g.remove(v.tag); v.tag = null; } (VPOOL[v.key] || (VPOOL[v.key] = [])).push(v); EV.delete(id); }
function carrierPose(id) {
  if (id === Net.me) return { x: P.x, y: P.y, z: P.z, yaw: P.yaw, mounted: P.mounted, hx: HZ.x, hy: HZ.y, hz: HZ.z, hyaw: HZ.yaw };
  const r = Net.peers.get(id); if (!r || !r.vis) return null; const v = r.vis, a = r.s.a || [];
  return { x: v.x, y: v.y, z: v.z, yaw: v.yaw, mounted: !!a[0], hx: v.hx, hy: v.hy, hz: v.hz, hyaw: v.hyaw };
}
function updEnemies(dt) {
  for (const [id, v] of EV) if (!world.en.has(id)) releaseVis(id, v);
  for (const e of world.en.values()) {
    const v = enemyVis(e), k = isHost() ? 1 : ease(12, dt);
    if (e.rx == null) { e.rx = e.x; e.ry = e.y; e.rz = e.z; e.ryaw = e.yaw; }
    if (Math.hypot(e.x - e.rx, e.z - e.rz) > 30) { e.rx = e.x; e.rz = e.z; e.ry = e.y; }
    e.rx = lerp(e.rx, e.x, k); e.ry = lerp(e.ry, e.y, k); e.rz = lerp(e.rz, e.z, k); e.ryaw = angLerp(e.ryaw, e.yaw, k);
    const far = Math.hypot(e.rx - camera.position.x, e.rz - camera.position.z) > 700; v.g.visible = !far; if (far) continue;
    // name tags: the bounty target, gang bosses
    const want = e.b || (world.act && e.id === world.act.tid) ? (world.act ? world.act.nm : e.name) : e.boss ? 'Gang boss' : e.k === 4 ? 'Lawman' : rivalName(e.id);
    if (want !== v.named) { if (v.tag) v.g.remove(v.tag); v.tag = want ? tagSprite(want, e.k === 4 ? '#9ac0ff' : want === 'Gang boss' ? '#ffc09a' : '#ff8a6a') : null; if (v.tag) { v.tag.position.y = (v.hs ? 0.95 : 0) + 2.75; v.g.add(v.tag); } v.named = want; }
    // carried over a shoulder or across a saddle
    if (e.carrier) {
      if (e.carrier === Net.me && fpOn()) { v.g.visible = false; continue; }
      const c = carrierPose(e.carrier);
      if (c) { if (c.mounted) { v.g.position.set(c.hx - Math.sin(c.hyaw) * 0.9, c.hy + 2.05, c.hz - Math.cos(c.hyaw) * 0.9); v.g.rotation.set(0, c.hyaw + Math.PI / 2, 0); } else { v.g.position.set(c.x + Math.sin(c.yaw) * 0.1, c.y + 1.55, c.z + Math.cos(c.yaw) * 0.1); v.g.rotation.set(0, c.yaw + Math.PI / 2, 0); } v.m.position.set(0.9, 0, 0); v.m.rotation.set(0, 0, Math.PI / 2); if (v.hs) v.hs.visible = false; if (v.tag) v.tag.visible = false; animMan(v.m, dt, { spd: 0 }); continue; }
    }
    if (v.hs) v.hs.visible = MOUNTED(e.k) || e.st === 3;
    v.g.position.set(e.rx, e.ry, e.rz); v.g.rotation.set(0, e.ryaw, 0);
    if (v.tag) v.tag.visible = e.st !== 3;
    if (e.st === 3) {
      // fall over: a quick tumble away from the shot, off the horse if mounted
      if (!v.dead) { v.dead = true; v.tumble = 0.001; v.fall = v.hs ? 1 : 0; startDeath(v, e); }
      if (v.tumble > 0 && v.tumble < 1) {
        v.tumble = Math.min(1, v.tumble + dt * 2.2); const t = v.tumble, b = Math.sin(Math.min(1, t * 1.15) * Math.PI / 2), d = v.dp;
        v.m.rotation.set(d.fwd * b * Math.PI / 2, 0, d.roll * b);
        v.m.position.set(v.fall ? 1.4 * b : d.side * b * 0.3, (v.fall ? lerp(0.95, 0.2, b) : 0.2 * b) + Math.sin(t * Math.PI) * 0.25, d.fwd * b * 0.8);
        deathPose(v.m.userData, d, b);
      }
      if (v.hs) animHorse(v.hs, dt, 0); continue;
    }
    v.dead = false;
    if (e.st === 5 || e.st === 6) { v.m.position.set(0, 0.25, 0); v.m.rotation.set(-Math.PI / 2, 0, e.st === 6 ? Math.PI / 2 : 0); animMan(v.m, dt, { spd: e.st === 5 ? e.sp * 3 : 0, carry: e.st === 6 }); if (v.tag) v.tag.position.y = 1.4; continue; }
    v.m.rotation.set(0, 0, 0); v.m.position.set(0, v.hs ? 0.95 : 0, 0); if (v.tag) v.tag.position.y = (v.hs ? 0.95 : 0) + 2.75;
    if (e.stagF && !v.m.userData.st) v.m.userData.st = 0.3; if (!isHost()) e.stagF = false; else if (e.stag > 0 && !v.m.userData.st) v.m.userData.st = e.stag;
    const aim = e.st === 1 || e.st === 2 || e.fireT > 0;
    animMan(v.m, dt, { spd: v.hs ? 0 : e.sp, mounted: !!v.hs, aim, pitch: 0, kick: e.fireT > 0 ? 0.3 : 0, crouch: e.crouch });
    if (v.hs) { v.hs.rotation.order = 'YXZ'; const ph = animHorse(v.hs, dt, e.sp); v.m.position.set(0, 0.95 + v.hs.userData.body.position.y, -0.05); if (e.sp > 8 && Math.random() < dt * 8) dust(e.rx, e.ry + 0.2, e.rz, 1); if (e.sp > 6 && Math.floor(ph / Math.PI) !== Math.floor((ph - dt * 9) / Math.PI)) sfx.hoof(volAt(e.rx, e.ry, e.rz) * 0.6); }
  }
}
// ---------------- death: the gun drops, the body goes limp ----------------
// Each body falls its own way (face down or on its back, a little roll), arms flung out, legs splayed, hat knocked askew,
// and the gun lands in the dirt beside him. The pose blends in over the fall so nobody keeps aiming as he goes down.
function startDeath(v, e) {
  const u = v.m.userData, h = n => hash(e.id * 7.13 + n, 3);
  v.dp = { fwd: h(1) < 0.4 ? 1 : -1, roll: (h(2) - 0.5) * 0.5, side: h(3) < 0.5 ? -1 : 1,
    aR: u.aR.rotation.clone(), aL: u.aL.rotation.clone(), lL: u.lL.rotation.clone(), lR: u.lR.rotation.clone(),
    sR: (h(4) - 0.5) * 0.8, sL: (h(5) - 0.5) * 0.8, kL: h(6) * 0.5, kR: h(7) * 0.5 };
  // the gun leaves his hand and lands a little way off
  u.gR.visible = u.gL.visible = false;
  const gt = u.gunType; if (gt) { const gm = gunMesh(gt); gm.scale.setScalar(1.25); const a = h(8) * 6.28, r = 0.9 + h(9) * 0.6; gm.position.set(Math.cos(a) * r, 0.04, Math.sin(a) * r + v.dp.fwd * 0.6); gm.rotation.set(0, h(10) * 6.28, Math.PI / 2 * (h(11) < 0.5 ? 1 : -1)); gm.traverse(o => { if (o.isMesh) o.castShadow = true; }); v.g.add(gm); v.drop = gm; }
}
function deathPose(u, d, b) {
  const L = (r, s, x, y, z) => r.set(lerp(s.x, x, b), lerp(s.y, y, b), lerp(s.z, z, b));
  // arms thrown wide (over the head when face down), legs apart and a bit bent
  if (d.fwd > 0) { L(u.aR.rotation, d.aR, -2.6 + d.sR, 0, 0.6); L(u.aL.rotation, d.aL, -2.3 + d.sL, 0, -0.5); }
  else { L(u.aR.rotation, d.aR, 0.2 + d.sR, 0, 1.45); L(u.aL.rotation, d.aL, -0.1 + d.sL, 0, -1.3); }
  L(u.lR.rotation, d.lR, -d.kR, 0, -0.28); L(u.lL.rotation, d.lL, -d.kL, 0, 0.22);
  u.hat.rotation.set(0.5 * b, 0, 0.7 * b * d.side); u.hat.position.z = -0.12 * b * d.fwd;
  u.body.rotation.x = 0; u.body.position.y = 0;
}
// sit a rider in the saddle: follows the horse's slope tilt and gallop bounce, so he never floats or slides off
const _seat = new T.Vector3();
function seatRider(m, h, yaw) {
  h.updateMatrixWorld(true); _seat.set(0, 0.95 + h.userData.body.position.y, -0.05).applyMatrix4(h.matrixWorld);
  const c = Math.cos(wrapA(yaw - h.rotation.y)); m.rotation.order = 'YXZ'; m.position.copy(_seat); m.rotation.set(h.rotation.x * c, yaw, h.rotation.z * c);
}
// ---------------- other posse members ----------------
function updRemote(dt) {
  for (const [id, r] of Net.peers) {
    const s = r.s; if (!s || !s.p) continue;
    const hz = Array.isArray(s.hz) ? s.hz : [0, 0, 0, 0, 0], a = Array.isArray(s.a) ? s.a : [0, 0, 0, 0, 0, 0, 0];
    if (!r.vis) {
      const g = new T.Group(); scene.add(g); const m = makeMan({ shirt: COLORS[+s.c] || COLORS[0], vest: '#3d2a1c', pants: '#3a4a5e', hat: '#5a3a22', skin: '#d9a77a' }); g.add(m);
      const tag = tagSprite(clean(s.n)); tag.position.y = 2.6; g.add(tag);
      r.vis = { g, m, horse: null, fast: -1, tag, x: +s.p[0], y: +s.p[1], z: +s.p[2], yaw: +s.p[3], hx: +hz[0], hy: +hz[1], hz: +hz[2], hyaw: +hz[3] };
    }
    const v = r.vis, k = ease(14, dt);
    if (v.fast !== +a[6]) { if (v.horse) scene.remove(v.horse); v.horse = makeHorse(+a[6] ? '#d9cbb5' : HORSE_COLS[(id.charCodeAt(1) || 0) % 6]); scene.add(v.horse); v.fast = +a[6]; }
    setGun(v.m, GUNS[clamp(+a[5] || 0, 0, 3)]);
    if (Math.hypot(+s.p[0] - v.x, +s.p[2] - v.z) > 25) { v.x = +s.p[0]; v.z = +s.p[2]; }
    v.x = lerp(v.x, +s.p[0], k); v.y = lerp(v.y, +s.p[1], k); v.z = lerp(v.z, +s.p[2], k); v.yaw = angLerp(v.yaw, +s.p[3], k);
    if (Math.hypot(+hz[0] - v.hx, +hz[2] - v.hz) > 25) { v.hx = +hz[0]; v.hz = +hz[2]; }
    v.hx = lerp(v.hx, +hz[0], k); v.hy = lerp(v.hy, +hz[1], k); v.hz = lerp(v.hz, +hz[2], k); v.hyaw = angLerp(v.hyaw, +hz[3], k);
    v.horse.position.set(v.hx, v.hy, v.hz); v.horse.rotation.y = v.hyaw; const [hp, hr] = slopeOf(v.hx, v.hz, v.hyaw); v.horse.rotation.x = hp; v.horse.rotation.z = hr;
    const ph = animHorse(v.horse, dt, +hz[4] || 0);
    if (a[0] && !a[3]) { seatRider(v.g, v.horse, v.yaw); v.m.rotation.x = 0; }
    else { v.g.rotation.order = 'YXZ'; v.g.position.set(v.x, v.y + (a[3] ? 0.25 : 0), v.z); v.g.rotation.set(0, v.yaw, 0); v.m.rotation.x = a[3] ? -Math.PI / 2 : 0; }
    if (Math.abs(+hz[4]) > 6 && Math.floor(ph / Math.PI) !== Math.floor((ph - dt * 9) / Math.PI)) sfx.hoof(volAt(v.hx, v.hy, v.hz) * 0.6);
    let carrying = false; for (const e of world.en.values()) if (e.carrier === id) carrying = true;
    animMan(v.m, dt, { spd: a[0] ? 0 : +a[2] || 0, mounted: !!a[0], aim: !!a[1], pitch: +a[4] || 0, carry: carrying && !a[0] });   // a[1] is also set right after a shot
    brawlPose(v.m, +a[7] || 0);
    v.tag.material.color.set(a[3] ? '#ff8a6a' : '#ffffff');
  }
}
// ---------------- loot on the ground ----------------
const LOOTV = new Map();
function lootMesh(ty) {
  const g = new T.Group();
  if (ty === '$') { const s = new T.Mesh(new T.SphereGeometry(0.38, 8, 6), mat('#9a7a4a')); s.scale.y = 0.85; s.position.y = 0.34; g.add(s); bx(0.16, 0.18, 0.16, '#7a5a3a', 0, 0.72, 0, g); const t = tagSprite('$', '#ffe27a'); t.position.y = 1.4; t.scale.set(1.6, 0.6, 1); g.add(t); }
  else if (ty === 'a') { bx(0.7, 0.4, 0.45, '#3f5a32', 0, 0.2, 0, g); bx(0.72, 0.08, 0.47, '#c9a13a', 0, 0.42, 0, g); const t = tagSprite('AMMO', '#d8f0a0'); t.position.y = 1.2; t.scale.set(2, 0.4, 1); g.add(t); }
  else { cy(0.13, 0.15, 0.42, 8, '#6a2a1a', 0, 0.21, 0, g); cy(0.05, 0.05, 0.14, 6, '#c9a66b', 0, 0.48, 0, g); const t = tagSprite('TONIC', '#ffb0a0'); t.position.y = 1.1; t.scale.set(2, 0.4, 1); g.add(t); }
  scene.add(g); return g;
}
function updLoot() {
  for (const [id, g] of LOOTV) if (!world.loot.has(id)) { scene.remove(g); LOOTV.delete(id); }
  for (const l of world.loot.values()) { let g = LOOTV.get(l.id); if (!g) { g = lootMesh(l.ty); LOOTV.set(l.id, g); } g.position.set(l.x, hAt(l.x, l.z) + 0.05 + Math.sin(TIME * 2 + l.id) * 0.05, l.z); g.rotation.y = TIME * 0.8; }
}
// ---------------- you ----------------
let hoofPh = 0;
function updLocalVis(dt) {
  if (!man) return;
  man.visible = horse.visible = state !== 'menu' && state !== 'loading'; if (fpOn() && !(duel && duel.ph === 0)) man.visible = false;
  const carrying = !!myCarry();
  animMan(man, dt, { spd: P.mounted ? 0 : P.spd, mounted: P.mounted, aim: P.aim || TIME - P.lastFire < 0.6 || !!(duel && duel.ph === 1) || DE.on, pitch: P.cp, kick: P.kick, kickL: P.dualSide ? 0 : P.kick, carry: carrying && !P.mounted });
  brawlPose(man, brawlFlag());
  horse.position.set(HZ.x, HZ.y, HZ.z); horse.rotation.set(HZ.pitch, HZ.yaw, HZ.roll);
  const ph = animHorse(horse, dt, HZ.spd);
  if (P.mounted) seatRider(man, horse, P.yaw);
  else { man.rotation.order = 'YXZ'; man.position.set(P.x, P.y + (P.downed ? 0.25 : 0), P.z); man.rotation.set(P.downed ? -Math.PI / 2 : 0, P.yaw, 0); }
  if (Math.abs(HZ.spd) > 3 && Math.floor(ph / Math.PI) !== Math.floor(hoofPh / Math.PI)) sfx.hoof(volAt(HZ.x, HZ.y, HZ.z) * 0.8);
  hoofPh = ph;
  for (const f of FIRES) { const s = 0.8 + Math.sin(TIME * 13 + f.x) * 0.2 + Math.random() * 0.1; f.f.scale.set(1, s, 1); f.f2.scale.set(1, s * 1.1, 1); if (Math.random() < dt * 3 && Math.hypot(f.x - camera.position.x, f.z - camera.position.z) < 200) puff(f.x, f.y + 1.4, f.z, { vx: R(-0.2, 0.2), vy: R(1, 1.6), life: 2, max: 2, size: 0.5, grow: 1, r: 0.4, g: 0.38, b: 0.36, a: 0.3 }); }
  for (const w of WEEDS) { w.x += w.v * dt; w.z += w.v * 0.35 * dt; if (Math.abs(w.x - camera.position.x) > 400 || Math.abs(w.z - camera.position.z) > 400) { w.x = camera.position.x - R(150, 300); w.z = camera.position.z + R(-200, 200); } const y = hAt(w.x, w.z); w.m.position.set(w.x, y + 0.6 + Math.abs(Math.sin(TIME * 3 + w.v)) * 0.6, w.z); w.m.rotation.z -= w.v * dt * 1.6; }
  if (world.tv > 1 && Math.random() < dt * 14) puff(stackPos.x, stackPos.y, stackPos.z, { vx: R(-0.5, 0.5), vy: R(2, 3.5), vz: R(-0.5, 0.5), life: 2.4, max: 2.4, size: 1.2, grow: 2.2, r: 0.35, g: 0.32, b: 0.3, a: 0.5 });
}
function saveNow() { if (state !== 'play' && state !== 'pause') return; if (P.onCar < 0 && !P.downed) save.pos = [Math.round(P.mounted ? HZ.x : P.x), Math.round(P.mounted ? HZ.z : P.z)]; save.de = Math.round(P.de); persist(); }
setInterval(saveNow, 10000); addEventListener('pagehide', saveNow);

// ---------------- main loop ----------------
let last = performance.now(), sendT = 0, electT = 0, streamT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const rdt = Math.min(0.05, (now - last) / 1000); last = now;
  if (slowT > 0) slowT -= rdt;
  timeScale = DE.on && !DE.firing ? 0.25 : DE.on ? 0.5 : duel && duel.ph === 0 ? 0.5 : slowT > 0 ? 0.3 : 1;
  const dt = rdt * timeScale, wdt = Net.mode === 'posse' && Net.peers.size ? rdt : dt; TIME += dt;
  if (Net.mode === 'posse') { electT -= rdt; if (electT <= 0) { electT = 0.5; electHost(); } }
  if (isHost()) simWorld(wdt); else clientWorld(wdt);
  placeTrain(world.ts);
  if (state === 'play' || state === 'pause') { updatePlayer(dt); updDuel(rdt); updDeadEye(rdt); updChallenge(dt); updWanted(rdt); }
  updLocalVis(dt); updEnemies(dt); updRemote(dt); updFolk(dt); updLife(dt); updInteriors(dt); updCoop(dt); updLoot(); updFx(dt); updDynamite(dt); updCamera(rdt); updSky();
  streamT -= rdt; if (streamT <= 0) { streamT = 0.1; updWorldStream(false); }
  sky.position.copy(camera.position);
  if (state === 'play' || state === 'pause') updHud(rdt);
  if (Net.mode === 'posse' && Net.send && Net.me !== '?') { sendT -= rdt; if (sendT <= 0) { sendT = 1 / 15; Net.send(myPres()); } }
  renderer.render(scene, camera);
}
// keeps the shared world alive while this tab is hidden (browsers pause animation frames)
setInterval(() => {
  const now = performance.now(); if (now - last < 300 || state === 'menu' || state === 'loading') return;
  let el = Math.min(2, (now - last) / 1000); last = now; const all = el;
  while (el > 0) { const dt = Math.min(0.05, el); el -= dt; TIME += dt; if (isHost()) simWorld(dt); else clientWorld(dt); placeTrain(world.ts); updatePlayer(dt); }
  bjTick(all); bjsTick(all);   // card tables keep dealing while the tab is in the background
  if (PO && PO.moving) for (let t = all; t > 0; t -= 0.05) poolStep(Math.min(0.05, t));   // and a pool shot still rolls to a stop
  if (Net.mode === 'posse') { electHost(); if (Net.send && Net.me !== '?') Net.send(myPres()); }
}, 250);

// ---------------- start-up ----------------
async function boot() {
  try { await Promise.race([document.fonts.load('64px Rye'), sleep(2500)]); await Promise.race([document.fonts.load('bold 52px "Alegreya Sans"'), sleep(1000)]); } catch (e) {}
  buildTrack(); buildTowns(); buildTelegraph(); buildHideouts(); buildLandmarks(); buildNature(); groundCheck(); refreshTelegraph(); buildEdge(); buildTrain(); buildMapImage(); buildFolk(); initHideouts();
  rebuildHorse(); rebuildMan();
  placeTrain(world.ts); placeTrain(world.ts);
  updCamera(0); updWorldStream(true); updSky();
  setupMenu(); initGames();
  requestAnimationFrame(t => { last = t; frame(t); });
}
window.BF = { P, HZ, world, Net, CT, camera, enemyHit, terrainHit, emitEv, get duel() { return duel; }, get chal() { return chal; }, DE, spawn, fire, hAt, TOWNS, HIDE, acceptBounty, save, FOLK, updChallenge, setChalT: v => { chalT = v; }, isNight };
boot().catch(e => { console.error(e); $('#loading').textContent = 'The trail washed out: ' + e.message; });
