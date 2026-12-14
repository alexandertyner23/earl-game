'use strict';
// ============================================================
// Bounty Frontier · player
// Walking, riding (with slope-following, smooth turning and whistling), the four guns, Dead Eye,
// the lasso, carrying a captured outlaw, health tonics, getting downed and revived.
// ============================================================
const WEAP = {
  revolver: { name: 'Cattleman Revolver', mag: 6, rof: 0.3, rl: 1.5, dmg: [30, 40], head: 110, sp: [0.0015, 0.006], range: 170, am: null, price: 0, sound: 'revolver' },
  dual: { name: 'Double Revolvers', mag: 12, rof: 0.17, rl: 2.6, dmg: [28, 36], head: 100, sp: [0.004, 0.01], range: 150, am: 'p', price: 300, sound: 'revolver' },
  rifle: { name: 'Lever Rifle', mag: 8, rof: 0.55, rl: 2.4, dmg: [58, 72], head: 150, sp: [0.0005, 0.008], range: 340, am: 'r', price: 250, sound: 'rifle', zoom: 30 },
  shotgun: { name: 'Coach Shotgun', mag: 2, rof: 0.45, rl: 1.9, dmg: [15, 21], head: 24, sp: [0.04, 0.055], range: 45, am: 's', pellets: 8, price: 200, sound: 'shotgun' },
};
const V = (x, y, z) => new T.Vector3(x, y, z);
let vig = 0;

// ---------------- damage, downed, revive ----------------
function hurtMe(d, from) {
  if (P.downed) return; P.hp -= d; P.lastHurt = TIME; P.combatT = TIME; sfx.hurt(); vig = Math.min(1, vig + d / 30); shake = Math.min(1, shake + d / 40);
  if (from) hitPuff(P.x, P.y + 1.3, P.z);
  if (P.hp <= 0) goDown();
}
function goDown() {
  P.hp = 0; P.downed = true; P.bleed = Net.mode === 'solo' || Net.peers.size === 0 ? 5 : 45; P.aim = false;
  if (P.mounted) { P.mounted = false; P.x += 1.5; }
  const c = myCarry(); if (c) emitEv({ t: 'dp', e: c.id });
  if (duel) endDuel(null); if (DE.on) deEnd();
  $('#downui').classList.remove('hide');
}
function revive(by) { P.downed = false; P.hp = 45; P.lastHurt = TIME; $('#downui').classList.add('hide'); toast('Back on your feet', by ? `${by} patched you up` : ''); }
function respawn() {
  const fee = Math.round(save.money * 0.1); save.money -= fee; persist();
  const t = TOWNS[nearestTown(P.x, P.z)], [x, z] = townPt(t, R(-6, 6), R(-3, 3));
  P.downed = false; P.hp = 100; P.x = x; P.z = z; P.y = t.h; P.onCar = -1; P.clip[save.cur] = WEAP[save.cur].mag; P.wanted = 0;
  HZ.x = P.x + 3; HZ.z = P.z + 3; HZ.spd = 0; $('#downui').classList.add('hide');
  toast(`The doc in ${t.n} patched you up`, fee ? `$${fee} for his trouble · the law forgot about you` : 'Free of charge, this once');
}
function drinkTonic() {
  if (save.tonics <= 0 || P.downed) { toast('No tonics', 'Buy them at a general store'); return; }
  if (P.hp >= 100 && P.de >= 100) return;
  save.tonics--; persist(); P.hp = Math.min(100, P.hp + 60); P.de = Math.min(100, P.de + 25); sfx.drink(); toast('Health tonic', `${save.tonics} left`);
}

// ---------------- movement ----------------
function updatePlayer(dt) {
  if (P.onCar >= 0 && !P.mounted) { const a = CPv[P.onCar], b = CT[P.onCar], [lx, lz] = toLocal(a, P.x, P.z), [wx, wz] = toWorld(b, lx, lz); P.x = wx; P.z = wz; const dy = wrapA(b.yaw - a.yaw); P.yaw += dy; P.cy += dy; P.y += b.y - a.y; }
  if (P.downed) {
    P.bleed -= dt; $('#downt').textContent = Net.peers.size ? `Hold on — a posse member can revive you (${Math.ceil(Math.max(0, P.bleed))}s). Hold R to call the doc.` : 'Riding back to the doc…';
    if (K.KeyR) P.holdR += dt; else P.holdR = 0;
    if (P.bleed <= 0 || P.holdR > 1.5) respawn();
    return;
  }
  P.fireCd -= dt; P.kick = Math.max(0, P.kick - dt * 3);
  if (!uiOpen() && !duelLocked()) { const al = (K.ArrowLeft ? 1 : 0) - (K.ArrowRight ? 1 : 0), au = (K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0); P.cy += al * dt * (P.aim ? 1.1 : 2.3); P.cp = clamp(P.cp + au * dt * 1.3, -1.2, 0.9); }
  if (P.reload > 0) { P.reload -= dt; if (P.reload <= 0) finishReload(); }
  if (TIME - P.lastHurt > 7 && TIME - P.combatT > 5 && P.hp < 100) P.hp = Math.min(100, P.hp + 5 * dt);
  const fx = Math.sin(P.cy), fz = Math.cos(P.cy), rx = -fz, rz = fx, carrying = !!myCarry();
  if (carrying && save.cur !== 'revolver' && !P.downed) oneHand();   // one hand holds the prisoner: swap to the revolver right away
  if (!carrying && P.carryGun) { if (save.guns.includes(P.carryGun)) { save.cur = P.carryGun; setGun(man, save.cur); } P.carryGun = null; }
  let ix = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), iz = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0);
  if (duel || uiOpen()) ix = iz = 0;
  const sprint = K.ShiftLeft || K.ShiftRight;
  if (P.mounted) {
    const trot = save.fast ? 18 : 16, gallop = save.fast ? 29 : 25;   // lawmen chase at 17: gallop to get away
    let tgt = 0; if (iz > 0) tgt = sprint && HZ.stam > 2 ? gallop : trot; if (iz < 0) tgt = -3.5;
    HZ.spd = lerp(HZ.spd, tgt, ease(tgt > HZ.spd ? 1.4 : 2.6, dt));
    if (sprint && iz > 0) HZ.stam = Math.max(0, HZ.stam - dt * (save.stam ? 3.5 : 6.5)); else HZ.stam = Math.min(100, HZ.stam + dt * (save.stam ? 16 : 12));
    if (iz > 0 && !P.aim && !ix) HZ.yaw = angLerp(HZ.yaw, P.cy, dt * 1.8);
    HZ.turn = lerp(HZ.turn, -ix * (Math.abs(HZ.spd) > 15 ? 1.5 : 2.2), ease(5, dt)); HZ.yaw += HZ.turn * dt;
    HZ.x += Math.sin(HZ.yaw) * HZ.spd * dt; HZ.z += Math.cos(HZ.yaw) * HZ.spd * dt;
    pushFromTrain(HZ, 1); if (collide(HZ, 1.0)) HZ.spd *= 0.92; HZ.y = hAt(HZ.x, HZ.z);
    P.x = HZ.x; P.z = HZ.z; P.y = HZ.y; P.vy = 0; P.onCar = -1; P.spd = Math.abs(HZ.spd);
    P.yaw = P.aim || TIME - P.lastFire < 0.6 || DE.on || fpOn() ? P.cy : HZ.yaw;
    if (Math.abs(HZ.spd) > 13 && Math.random() < dt * 20) dust(HZ.x - Math.sin(HZ.yaw) * 1.2, HZ.y + 0.2, HZ.z - Math.cos(HZ.yaw) * 1.2, 1);
  } else {
    let mx = fx * iz + rx * ix, mz = fz * iz + rz * ix; const ml = Math.hypot(mx, mz); if (ml > 0) { mx /= ml; mz /= ml; }
    const spd = carrying ? (P.aim ? 2.6 : 3.6) : P.aim ? 3.2 : sprint ? 10.5 : 5;
    P.vx = lerp(P.vx, mx * spd, ease(12, dt)); P.vz = lerp(P.vz, mz * spd, ease(12, dt));
    P.x += P.vx * dt; P.z += P.vz * dt; P.spd = Math.hypot(P.vx, P.vz);
    if (P.aim || TIME - P.lastFire < 0.8 || duel || DE.on || fpOn()) P.yaw = angLerp(P.yaw, P.cy, ease(20, dt)); else if (ml > 0) P.yaw = angLerp(P.yaw, Math.atan2(mx, mz), ease(10, dt));
    P.vy -= 25 * dt; P.y += P.vy * dt;
    collide(P, 0.42); pushFromTrain(P, 0.42);
    let [g, car] = carUnder(P.x, P.z, P.y); const fl = floorAt(P.x, P.z, P.y); if (fl > g) { g = fl; car = -1; }
    if (P.y <= g) { P.y = g; P.vy = 0; P.onGround = true; P.onCar = car; } else { P.onGround = P.y - g < 0.06; if (!P.onGround) P.onCar = car >= 0 && P.y - g < 3 ? car : (P.y - g < 3 ? P.onCar : -1); }
    if (K.Space && P.onGround && !duel && !carrying) { P.vy = 8; P.onGround = false; }
    if (HZ.call) { const dx = P.x - HZ.x, dz = P.z - HZ.z, d = Math.hypot(dx, dz); if (d < 4) HZ.call = false; else { HZ.yaw = angLerp(HZ.yaw, Math.atan2(dx, dz), dt * 4); HZ.spd = lerp(HZ.spd, d > 20 ? 16 : 6, ease(2, dt)); } }
    else HZ.spd = lerp(HZ.spd, 0, ease(2.5, dt));
    HZ.x += Math.sin(HZ.yaw) * HZ.spd * dt; HZ.z += Math.cos(HZ.yaw) * HZ.spd * dt; collide(HZ, 1); pushFromTrain(HZ, 1); HZ.y = hAt(HZ.x, HZ.z);
    HZ.stam = Math.min(100, HZ.stam + dt * 9);
  }
  const [hp, hr] = slopeOf(HZ.x, HZ.z, HZ.yaw); HZ.pitch = lerp(HZ.pitch, hp, ease(8, dt)); HZ.roll = lerp(HZ.roll, hr, ease(8, dt));
  if (P.y < hAt(P.x, P.z) - 0.5 && P.onCar < 0) P.y = Math.max(hAt(P.x, P.z), floorAt(P.x, P.z, P.y + 0.5));
  const rv = nearestDowned();
  if (rv && K.KeyE) { P.holdE += dt; if (P.holdE > 2) { emitEv({ t: 'rv', to: rv.id }); P.holdE = 0; feed(`You revived ${rv.n}`); } } else if (!safeHold(dt)) P.holdE = 0;
  // loot
  for (const l of world.loot.values()) if (!gotLoot.has(l.id) && Math.hypot(l.x - P.x, l.z - P.z) < 2 && !P.downed) { gotLoot.add(l.id); emitEv({ t: 'lt', id: l.id }); world.loot.delete(l.id); }
  // the cylinder doesn't refill itself, but an empty gun starts reloading
  if (P.clip[save.cur] <= 0 && P.reload <= 0 && TIME - P.lastFire > 0.35 && ammoLeft() > 0) startReload();
}
function nearestDowned() { for (const [id, r] of Net.peers) { const s = r.s; if (s && s.a && s.a[3] && Math.hypot(+s.p[0] - P.x, +s.p[2] - P.z) < 3) return { id, n: clean(s.n) }; } return null; }
function safeHold(dt) {
  if (!K.KeyE || world.pay !== 1 || P.mounted) return false; const s = safePos(); if (Math.hypot(P.x - s.x, P.z - s.z) > 2.6 || Math.abs(P.y - s.y) > 1.5) return false;
  P.holdE += dt; if (P.holdE > 3) { P.holdE = 0; emitEv({ t: 'rob' }); } return true;
}

// ---------------- guns ----------------
const ammoLeft = () => { const am = WEAP[save.cur].am; return am ? save.ammo[am] : 999; };
function startReload() {
  const w = WEAP[save.cur]; if (P.reload > 0 || P.clip[save.cur] >= w.mag || P.downed) return;
  if (ammoLeft() <= 0) { sfx.click(); toast('Out of ammo', `Buy ${w.am === 'r' ? 'rifle cartridges' : w.am === 's' ? 'shells' : 'pistol cartridges'} at a gunsmith`); return; }
  P.reload = w.rl * (myCarry() ? 1.75 : 1); if (save.cur === 'shotgun') sfx.pump(); else sfx.reload(w.mag, w.rl);
}
function finishReload() {
  const w = WEAP[save.cur], need = w.mag - P.clip[save.cur];
  if (!w.am) { P.clip[save.cur] = w.mag; return; }
  const n = Math.min(need, save.ammo[w.am]); save.ammo[w.am] -= n; P.clip[save.cur] += n;
}
// carrying a prisoner leaves one hand free: the revolver only, swaying, slow to reload
function oneHand() {
  if (save.cur === 'revolver') return true;
  if (!save.guns.includes('revolver')) return false;
  P.carryGun = save.cur; save.cur = 'revolver'; P.reload = 0; setGun(man, 'revolver'); toast('One hand free', 'Only your revolver while you carry him'); return true;
}
function carrySway() { if (!myCarry() || P.mounted) return [0, 0]; const k = P.aim ? 0.6 : 1; return [Math.sin(TIME * 1.3) * 0.022 * k + Math.sin(TIME * 3.1) * 0.006, Math.cos(TIME * 1.7) * 0.016 * k]; }
function switchGun(g) {
  if (myCarry() && g !== 'revolver') { toast('One hand only', 'Put him down (L) to use that'); return; }
  if (!save.guns.includes(g) || save.cur === g || P.downed) return;
  save.cur = g; P.reload = 0; persist(); setGun(man, g); sfx.click(); toast(WEAP[g].name, g === 'revolver' ? 'Never runs out of bullets' : '');
}
// hit tests: people are a few spheres (head, chest, legs); riders sit higher; crouching lowers them
// hit zones: head, chest, belly, legs (a bit generous, so a shot on the outline counts); a rider's horse counts as a body hit
const MAN_PARTS = [[1.78, 0.31, true], [1.4, 0.45, false], [1.0, 0.42, false], [0.5, 0.38, false]];
const DOWN_PARTS = [[0.3, 0.6, false]];
function enemyHit(o, d, max, pad = 0) {
  let best = null;
  const test = (e, cx, cy_, cz, r, head, hy) => {
    const t = cx * d.x + cy_ * d.y + cz * d.z; if (t < 0 || t > max + r) return;
    const dd = cx * cx + cy_ * cy_ + cz * cz - t * t; if (dd < r * r) { const th = t - Math.sqrt(Math.max(0, r * r - dd)); if (th <= max && (!best || th < best.t)) best = { e, t: th, head, hy }; }
  };
  for (const e of world.en.values()) {
    if (e.st === 3 || e.carrier) continue;
    const ex = e.rx ?? e.x, ey = e.ry ?? e.y, ez = e.rz ?? e.z, up = MOUNTED(e.k) ? 0.95 : 0, cr = e.crouch ? -0.45 : 0;
    if (Math.abs((ex - o.x) * d.z - (ez - o.z) * d.x) > 4) continue;   // nowhere near the line of fire
    if (e.st === 5 || e.st === 6) { for (const [hy, r0, head] of DOWN_PARTS) test(e, ex - o.x, ey + hy - o.y, ez - o.z, r0 + pad, head, hy); continue; }
    for (const [hy, r0, head] of MAN_PARTS) { if (up && hy < 0.9) continue; const y = hy + up + (head || hy > 1.2 ? cr : 0); test(e, ex - o.x, ey + y - o.y, ez - o.z, r0 + pad, head, y); }
    if (up) { const yw = e.ryaw ?? e.yaw, fx = Math.sin(yw), fz = Math.cos(yw); for (const k of [-0.7, 0, 0.7, 1.4]) test(e, ex + fx * k - o.x, ey + (k > 1 ? 2.2 : 1.5) - o.y, ez + fz * k - o.z, 0.55 + pad, false, 1.6); }
  }
  return best;
}
function folkHit(o, d, max) {
  let best = null;
  const list = FOLK.filter(f => !f.dead && f.m.visible); if (chal && chal.st !== 'dead') list.push(chal);
  for (const f of list) for (const [hy, r] of [[1.78, 0.31], [1.4, 0.45], [1.0, 0.42], [0.5, 0.38]]) {
    const cx = f.x - o.x, cy_ = f.y + hy - o.y, cz = f.z - o.z, t = cx * d.x + cy_ * d.y + cz * d.z; if (t < 0 || t > max) continue;
    const dd = cx * cx + cy_ * cy_ + cz * cz - t * t; if (dd < r * r) { const th = t - Math.sqrt(r * r - dd); if (!best || th < best.t) best = { f, t: th, head: hy > 1.7 }; }
  }
  return best;
}
function trainBlocks(x, y, z) {
  for (let i = 0; i < CT.length; i++) {
    const c = CT[i], dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > 49) continue;
    const [lx, lz] = toLocal(c, x, z), top = CARS[i].n === 'loco' ? 4.9 : CARS[i].n === 'cab' ? 4.7 : CARS[i].n === 'tender' ? 2.9 : 2.35;
    if (Math.abs(lx) < 1.3 && Math.abs(lz) < CARS[i].len / 2 && y > c.y + 0.4 && y < c.y + top) return true;
  }
  return false;
}
function terrainHit(o, d, max) {
  const near = Math.hypot(o.x - CT[2].x, o.z - CT[2].z) < max + 50;
  for (let t = 0.4; t < max; t += 0.18) {   // walls are 0.28 m thick: steps must be smaller than that
     const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < hAt(x, z) || blockedRay(x, y, z) || (near && trainBlocks(x, y, z))) return t; }
  return max;
}
function knockHat(e, dx, dz) { const v = EV.get(e.id); if (!v || !v.m.userData.hat.visible) return; const u = v.m.userData; u.hat.visible = false; const p = u.hat.getWorldPosition(new T.Vector3()), l = Math.hypot(dx, dz) || 1; flyHat(p.x, p.y, p.z, dx / l, dz / l, u.hatCol); }
function crimeFor(e) { if (P.wanted) return; if (e.k === 4) addWanted(1, 'Shot at a lawman'); else if (e.k === 5 && world.pay === 1) addWanted(1, 'Attacked a railroad guard'); }
function killFolk(f, dx, dz) { f.dead = TIME + 150; f.m.rotation.x = -Math.PI / 2; f.m.position.y = f.y + 0.25; const l = Math.hypot(dx, dz) || 1; if (f.m.userData.hat.visible && Math.random() < 0.6) { f.m.userData.hat.visible = false; flyHat(f.x, f.y + 2, f.z, dx / l, dz / l, f.m.userData.hatCol); } folkPanic(f.x, f.z); }
let hmT = 0; function hitMark(head) { const h = $('#hm'); h.className = 'on' + (head ? ' head' : ''); hmT = 0.12; }
function shootRay(o, d, w, dmgScale = 1) {
  const hit = enemyHit(o, d, w.range), fh = folkHit(o, d, w.range), lim = Math.min(hit ? hit.t : w.range, fh ? fh.t : w.range), tt = terrainHit(o, d, lim);
  const ah = lifeHit(o, d, Math.min(lim, tt));
  if (ah) { const end = o.clone().addScaledVector(d, ah.t); hitPuff(end.x, end.y, end.z, d.x, d.z); hitMark(false); killAnimal(ah, d.x, d.z); return { end }; }
  if (hit && hit.t <= tt && (!fh || hit.t <= fh.t)) {
    const e = hit.e, end = o.clone().addScaledVector(d, hit.t); hitPuff(end.x, end.y, end.z, d.x, d.z); hitMark(hit.head); sfx.hit(hit.head);
    let dmg = hit.head ? w.head : R(w.dmg[0], w.dmg[1]); if (w.pellets) dmg *= clamp(1.4 - hit.t / 30, 0.2, 1) * (hit.head ? 1.5 : 1);
    const hd = hit.head && !w.pellets;
    emitEv({ t: 'hit', e: e.id, d: Math.round(dmg * dmgScale), hd: hd ? 1 : 0, dx: r2(d.x), dz: r2(d.z) });
    const v = EV.get(e.id); if (v) v.m.userData.st = 0.32; crimeFor(e);
    if (hd) { knockHat(e, d.x, d.z); return { end, hat: e.id }; }
    return { end };
  }
  if (fh && fh.t <= tt) {
    const end = o.clone().addScaledVector(d, fh.t); hitPuff(end.x, end.y, end.z, d.x, d.z); sfx.hit(fh.head);
    if (fh.f === chal) duelHitChal(); else { killFolk(fh.f, d.x, d.z); emitEv({ t: 'tk', tw: fh.f.t, i: fh.f.i, dx: r2(d.x), dz: r2(d.z) }); addWanted(2, 'Murdered a townsperson'); save.honor = clamp(save.honor - 15, 0, 100); persist(); }
    return { end };
  }
  const end = o.clone().addScaledVector(d, Math.min(tt, w.range));
  if (tt < w.range) { const gy = hAt(end.x, end.z); if (end.y > gy + 0.4) { sparks(end.x, end.y, end.z); if (Math.random() < 0.4) sfx.ricochet(volAt(end.x, end.y, end.z)); } else dust(end.x, end.y, end.z, 4); }
  return { end };
}
function fire() {
  if (state !== 'play' || P.downed || uiOpen()) return;
  if (DE.on) { deTag(); return; }
  if (duel) { duelClick(); return; }
  if (brawlActive()) { punch(); return; }
  if (myCarry() && !oneHand()) return;
  const w = WEAP[save.cur];
  if (P.reload > 0 || P.fireCd > 0) return;
  if (P.clip[save.cur] <= 0) { sfx.click(); startReload(); return; }
  P.clip[save.cur]--; P.fireCd = w.rof; P.lastFire = TIME; P.combatT = TIME; P.kick = w.am === 's' ? 0.6 : w.am === 'r' ? 0.45 : 0.35;
  shake = Math.min(1, shake + (w.am === 's' ? 0.55 : w.am === 'r' ? 0.4 : 0.22));
  const left = save.cur === 'dual' && !!(P.dualSide ^= 1), d0 = new T.Vector3(); camera.getWorldDirection(d0);
  const o = camera.position.clone().addScaledVector(d0, camDist * 0.9), m = vmShown() && VM.guns.length ? vmMuzzle(left) : muzzleOf(man, left);
  let main = null;
  for (let i = 0; i < (w.pellets || 1); i++) {
    const d = d0.clone(), sp = (P.aim ? w.sp[0] : w.sp[1]) * (myCarry() ? 1.8 : 1) + (P.spd > 6 && !w.pellets ? 0.004 : 0); d.x += R(-sp, sp); d.y += R(-sp, sp); d.z += R(-sp, sp); d.normalize();
    const res = shootRay(o, d, w); tracer(m, res.end); if (!main) main = res;
  }
  flash(m.x, m.y, m.z, !!w.pellets); flashLight.position.copy(m); flashLight.intensity = 3; sfx.shot(1, w.sound); folkPanic(P.x, P.z); scareAt(P.x, P.z);
  P.cp = clamp(P.cp + (w.am === 's' ? 0.03 : 0.012), -1.2, 0.9);
  emitEv({ t: 'sh', a: [m.x, m.y, m.z, main.end.x, main.end.y, main.end.z].map(r1), g: w.sound, hat: main.hat || 0 });
}

// ---------------- Dead Eye ----------------
const DE = { on: false, tags: [], firing: false, ft: 0, beat: 0 };
function deStart() {
  if (DE.on) { deFire(); return; }
  if (P.downed || duel || state !== 'play' || myCarry() || uiOpen()) return;
  if (P.de < 25) { toast('Dead Eye is empty', 'Kills refill it'); return; }
  DE.on = true; DE.tags = []; DE.firing = false; DE.beat = 0; sfx.deadEye(true); canvas.style.filter = 'sepia(.9) saturate(1.5) contrast(1.1) brightness(.95)'; $('#deov').classList.remove('hide'); P.aim = true;
}
function deTag() {
  if (DE.firing || DE.tags.length >= 6) return;
  const d = new T.Vector3(); camera.getWorldDirection(d); const o = camera.position.clone().addScaledVector(d, camDist * 0.9);
  const hit = enemyHit(o, d, 320, 0.22); if (!hit) { sfx.click(); return; }
  DE.tags.push({ e: hit.e.id, head: hit.head, hy: hit.hy }); sfx.tag(); if (DE.tags.length >= 6) deFire();
}
function deFire() { if (!DE.on || DE.firing) return; DE.firing = true; DE.ft = 0.08; }
function deEnd() { DE.on = false; DE.firing = false; DE.tags = []; canvas.style.filter = ''; $('#deov').classList.add('hide'); sfx.deadEye(false); P.aim = !!(K.Mouse2 || K.KeyZ); }
function updDeadEye(rdt) {
  if (!DE.on) return;
  if (!DE.firing) { P.de = Math.max(0, P.de - rdt * 20); DE.beat -= rdt; if (DE.beat <= 0) { DE.beat = 0.9; sfx.heart(); } if (P.de <= 0) deFire(); return; }
  DE.ft -= rdt; if (DE.ft > 0) return; DE.ft = 0.13;
  const tag = DE.tags.shift(); if (!tag) { deEnd(); return; }
  const e = world.en.get(tag.e); if (!e || e.st === 3) return;
  const tp = V(e.rx ?? e.x, (e.ry ?? e.y) + tag.hy - (e.crouch ? 0.45 : 0), e.rz ?? e.z); P.yaw = Math.atan2(tp.x - P.x, tp.z - P.z);
  const lft = save.cur === 'dual' && !!(P.dualSide ^= 1), m = vmShown() && VM.guns.length ? vmMuzzle(lft) : muzzleOf(man, lft), dx = tp.x - m.x, dz = tp.z - m.z, l = Math.hypot(dx, dz) || 1;
  tracer(m, tp); flash(m.x, m.y, m.z); flashLight.position.copy(m); flashLight.intensity = 3; sfx.shot(1, WEAP[save.cur].sound); hitPuff(tp.x, tp.y, tp.z, dx / l, dz / l); hitMark(tag.head); sfx.hit(tag.head);
  P.kick = 0.35; P.lastFire = TIME; P.combatT = TIME; shake = Math.min(1, shake + 0.2);
  emitEv({ t: 'hit', e: e.id, d: tag.head ? 160 : 85, hd: tag.head ? 1 : 0, dx: r2(dx / l), dz: r2(dz / l) });
  const v = EV.get(e.id); if (v) v.m.userData.st = 0.32; crimeFor(e);
  if (tag.head) knockHat(e, dx, dz);
  emitEv({ t: 'sh', a: [m.x, m.y, m.z, tp.x, tp.y, tp.z].map(r1), g: WEAP[save.cur].sound, hat: tag.head ? e.id : 0 });
}

// ---------------- lasso & carrying ----------------
function lassoAction() {
  if (P.downed || state !== 'play' || duel) return;
  const c = myCarry(); if (c) { emitEv({ t: 'dp', e: c.id }); return; }
  const e = targetEnt(); if (!e) return; const d = Math.hypot(e.x - P.x, e.z - P.z);
  if (e.st === 5 && d < 16) { throwRope(muzzleOf(man), V(e.rx ?? e.x, (e.ry ?? e.y) + 0.4, e.rz ?? e.z)); sfx.lasso(); setTimeout(() => emitEv({ t: 'tie', e: e.id }), 450); }
  else if ((e.st === 6 || e.st === 3) && d < 4) emitEv({ t: 'pk', e: e.id });
}
function fPrompt() {
  if (P.downed || duel) return '';
  const c = myCarry(); if (c) return 'L — Put him down';
  const e = targetEnt(); if (!e || e.carrier) return ''; const d = Math.hypot(e.x - P.x, e.z - P.z);
  if (e.st === 5 && d < 16) return `L — Lasso & hogtie ${world.act.nm}`;
  if (e.st === 6 && d < 4) return 'L — Pick him up';
  if (e.st === 3 && d < 4) return 'L — Pick up the body';
  return '';
}

// ---------------- E: talk to the world ----------------
let promptAct = null;
function computePrompt() {
  promptAct = null; if (P.downed || state !== 'play') return '';
  if (duel) return '';
  const rv = nearestDowned(); if (rv) return `Hold E — revive ${rv.n}${P.holdE > 0 ? ' ' + '▮'.repeat(Math.ceil(P.holdE * 4)) : ''}`;
  const c = myCarry();
  for (let i = 0; i < TOWNS.length; i++) {
    const t = TOWNS[i];
    if (c && world.act && Math.hypot(P.x - t.sheriff.x, P.z - t.sheriff.z) < 9.5) { const alive = c.st === 6; promptAct = () => emitEv({ t: 'ti', tw: i }); return `E — Turn in ${world.act.nm} ${alive ? 'alive' : 'dead'} · $${alive ? world.act.r : Math.round(world.act.r / 2)}`; }
  }
  if (world.pay === 1 && !P.mounted) { const s = safePos(); if (Math.hypot(P.x - s.x, P.z - s.z) < 2.6 && Math.abs(P.y - s.y) < 1.5) return `Hold E — crack the payroll safe${P.holdE > 0 ? ' ' + '▮'.repeat(Math.ceil(P.holdE * 4)) : ''}`; }
  if (chal && chal.st === 'wait' && dist2(chal, P) < 26 && !P.mounted) { promptAct = acceptDuel; return `E — Accept ${chal.nm}'s challenge`; }
  if (!P.mounted && !c) for (let i = 0; i < TOWNS.length; i++) {
    const t = TOWNS[i];
    if (Math.hypot(P.x - t.board.x, P.z - t.board.z) < 4.5 || (t.board2 && Math.hypot(P.x - t.board2.x, P.z - t.board2.z) < 2.2)) { promptAct = () => openBoard(i); return 'E — Read the bounty board'; }
    for (const sh of t.shops) if (Math.hypot(P.x - sh.x, P.z - sh.z) < 4) { promptAct = () => openShop(i, sh.k); return 'E — ' + SHOP_NAME[sh.k].verb; }
    if (P.wanted && Math.hypot(P.x - t.sheriff.x, P.z - t.sheriff.z) < 6) { if (i === P.crimeTown) return `The sheriff of ${t.n} wants you — pay off your bounty in another town`; promptAct = () => payOff(i); return `E — Pay off your bounty · $${WANT_COST[P.wanted]}`; }
  }
  { const lp = coopPrompt() || travelerPrompt() || encPrompt() || intPrompt(); if (lp) return lp; }
  if (P.onCar < 0 && nearTrain(P.x, P.z, P.mounted ? 4 : 3) >= 0) { promptAct = boardTrain; return P.mounted ? 'E — Leap onto the train' : 'E — Climb aboard the train'; }
  if (P.mounted) { promptAct = dismount; return Math.abs(HZ.spd) < 2 ? 'E — Dismount' : ''; }
  if (Math.hypot(P.x - HZ.x, P.z - HZ.z) < 3.2) { promptAct = mount; return 'E — Mount your horse'; }
  if (Math.hypot(P.x - HZ.x, P.z - HZ.z) > 40 && P.onCar < 0) return 'H — Whistle for your horse';
  return '';
}
function mount() { P.mounted = true; P.onCar = -1; HZ.call = false; sfx.neigh(); }
function dismount() { P.mounted = false; const l = HZ.yaw + Math.PI / 2; P.x = HZ.x + Math.sin(l) * 1.3; P.z = HZ.z + Math.cos(l) * 1.3; P.y = hAt(P.x, P.z); P.vx = Math.sin(HZ.yaw) * HZ.spd * 0.3; P.vz = Math.cos(HZ.yaw) * HZ.spd * 0.3; }
function boardTrain() {
  P.mounted = false;
  let best = 2, bd = 1e9; for (const i of [2, 3, 4]) { const d = Math.hypot(CT[i].x - P.x, CT[i].z - P.z); if (d < bd) { bd = d; best = i; } }
  const [lx, lz] = toLocal(CT[best], P.x, P.z), [x, z] = toWorld(CT[best], clamp(lx, -0.9, 0.9), clamp(lz, -3.5, 3.5));
  P.x = x; P.z = z; P.y = CT[best].y + CARS[best].deck + 0.1; P.vy = 2; P.onCar = best;
}
function whistle() { if (P.mounted || P.downed) return; const d = Math.hypot(P.x - HZ.x, P.z - HZ.z); sfx.neigh(); if (d > 140) { const a = P.cy + Math.PI; HZ.x = P.x + Math.sin(a) * 60; HZ.z = P.z + Math.cos(a) * 60; collide(HZ, 1); } HZ.call = true; toast('*whistle*', 'Your horse is coming'); }

// ---------------- dynamite: G lights and throws a stick; it bounces and blows after a short fuse ----------------
const DYN = [], DYN_FUSE = 2.2, DYN_R = 8;
function dynStick() {
  const g = new T.Group(); cy(0.045, 0.045, 0.26, 8, '#b8281c', 0, 0, 0, g).rotation.x = Math.PI / 2; cy(0.006, 0.006, 0.08, 4, '#d8c8a0', 0, 0.02, 0.15, g).rotation.x = 1.2;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); return g;
}
function throwDynamite() {
  if (state !== 'play' || P.downed || uiOpen() || duel || DE.on) return;
  if (myCarry()) { toast('Your hands are full', 'Press L to put him down'); return; }
  if ((save.dyn || 0) <= 0) { sfx.click(); toast('No dynamite', 'Buy sticks at a general store'); return; }
  if (TIME - (P.dynT || -9) < 0.8) return; P.dynT = TIME;
  save.dyn--; persist();
  const d = new T.Vector3(); camera.getWorldDirection(d);
  const p = { x: P.x + d.x * 0.8, y: P.y + (P.mounted ? 2.7 : 1.7), z: P.z + d.z * 0.8 }, sp = 24;
  const v = { x: d.x * sp + (P.mounted ? Math.sin(HZ.yaw) * HZ.spd * 0.6 : 0), y: d.y * sp + 5, z: d.z * sp + (P.mounted ? Math.cos(HZ.yaw) * HZ.spd * 0.6 : 0) };
  P.lastFire = TIME; P.combatT = TIME; sfx.lasso();
  emitEv({ t: 'dyn', p: [p.x, p.y, p.z].map(r2), v: [v.x, v.y, v.z].map(r2) });
}
function spawnDyn(p, v, mine) { DYN.push({ x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], t: DYN_FUSE, m: dynStick(), mine, spin: R(-12, 12) }); }
function updDynamite(dt) {
  for (let i = DYN.length - 1; i >= 0; i--) {
    const s = DYN[i]; s.t -= dt; s.vy -= 20 * dt;
    const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt, nz = s.z + s.vz * dt;
    if (blockedRay(nx, ny, nz)) { s.vx *= -0.35; s.vz *= -0.35; } else { s.x = nx; s.z = nz; }
    s.y = ny; const [gy] = carUnder(s.x, s.z, s.y); if (s.y < gy + 0.05) { s.y = gy + 0.05; if (s.vy < -2) sfx.thud(); s.vy = Math.abs(s.vy) * 0.3; s.vx *= 0.6; s.vz *= 0.6; s.spin *= 0.6; }
    s.m.position.set(s.x, s.y, s.z); s.m.rotation.y += s.spin * dt; s.m.rotation.x += s.spin * 0.5 * dt;
    if (Math.random() < dt * 30) puff(s.x, s.y + 0.1, s.z, { vx: R(-1, 1), vy: R(1, 3), vz: R(-1, 1), life: 0.25, max: 0.25, size: 0.15, grow: 0, r: 1, g: 0.75, b: 0.3, a: 1 });
    if (s.t <= 0) { scene.remove(s.m); DYN.splice(i, 1); explode(s.x, s.y, s.z, s.mine); }
  }
}
function explode(x, y, z, mine) {
  // the blast: flash, fireball, smoke, dirt, a boom and a shake that fades with distance
  flash(x, y + 0.6, z, true); flashLight.position.set(x, y + 1.5, z); flashLight.intensity = 9; lifeBlast(x, z, 7);
  for (let i = 0; i < 26; i++) puff(x, y + 0.5, z, { vx: R(-7, 7), vy: R(1, 9), vz: R(-7, 7), life: R(0.25, 0.6), max: 0.6, size: R(0.9, 1.8), grow: 2.5, r: 1, g: R(0.45, 0.75), b: 0.15, a: 1 });
  for (let i = 0; i < 16; i++) puff(x, y + 0.8, z, { vx: R(-2.5, 2.5), vy: R(1.5, 4.5), vz: R(-2.5, 2.5), life: R(1.6, 2.8), max: 2.8, size: R(1.6, 2.6), grow: 2.4, r: 0.32, g: 0.28, b: 0.25, a: 0.85 });
  dust(x, y + 0.3, z, 18);
  const dme = Math.hypot(P.x - x, P.y - y, P.z - z), v = clamp(1 - dme / 220, 0, 1);
  sfx.shot(1.6 * v + 0.1, 'shotgun'); sfx.thud(); shake = Math.min(1, shake + clamp(1.2 - dme / 40, 0, 1));
  if (dme < 6.5 && !P.downed) hurtMe(Math.round(75 * (1 - dme / 6.5)), true);
  if (!mine) return;
  // only the thrower deals the damage, through the same hit events as bullets
  for (const e of world.en.values()) {
    if (e.st === 3 || e.carrier) continue; const ex = e.rx ?? e.x, ey = e.ry ?? e.y, ez = e.rz ?? e.z, dd = Math.hypot(ex - x, ey + 1 - y, ez - z); if (dd > DYN_R) continue;
    const l = Math.hypot(ex - x, ez - z) || 1, dmg = Math.round(clamp(230 * (1 - dd / DYN_R), 30, 160));
    emitEv({ t: 'hit', e: e.id, d: dmg, hd: 0, dx: r2((ex - x) / l), dz: r2((ez - z) / l) }); crimeFor(e);
  }
  for (const f of FOLK) {
    if (f.dead || f === chal) continue; const dd = Math.hypot(f.x - x, f.z - z); if (dd > DYN_R * 0.75) continue;
    killFolk(f, f.x - x, f.z - z); emitEv({ t: 'tk', tw: f.t, i: f.i, dx: r2(f.x - x), dz: r2(f.z - z) }); addWanted(2, 'Blew up a townsperson'); save.honor = clamp(save.honor - 15, 0, 100); persist();
  }
  folkPanic(x, z);
}
