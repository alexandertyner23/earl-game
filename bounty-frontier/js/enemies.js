'use strict';
// ============================================================
// Bounty Frontier · enemies (run by the posse leader)
// Kinds: 0 outlaw, 1 outlaw rider, 2 gang boss (shotgun), 3 boss on horseback, 4 lawman, 5 railroad guard.
// States: 0 calm/patrol, 1 fighting, 2 fleeing/leaving, 3 dead, 5 wounded, 6 hogtied.
// Outlaws patrol in groups, take cover behind rocks and crates, flank, chase, stagger when hit and tumble when killed.
// ============================================================
const MOUNTED = k => k === 1 || k === 3 || k === 4;
const KIND_HP = [70, 80, 240, 240, 100, 85];
const DAY_LEN = 840;
const sunElev = tod => Math.sin((tod - 0.25) * Math.PI * 2);
const isNight = () => sunElev(world.tod) < -0.05;
function spawn(k, x, z, o = {}) {
  const id = ++world.eid, mx = o.mx || KIND_HP[k], p = { x, z }; collide(p, 0.6);
  const e = Object.assign({ id, k, x: p.x, z: p.z, y: hAt(p.x, p.z), yaw: R(0, 6.28), hp: mx, mx, st: 0, home: { x: p.x, z: p.z }, cd: R(1, 2.5), sp: 0, fireT: 0, boss: k === 2 || k === 3, car: -1, lx: 0, lz: 0, calm: 0, stuck: 0, wt: 0, stag: 0, kbx: 0, kbz: 0, role: id % 4, hid: null, pg: 0 }, o);
  e.rx = e.x; e.ry = e.y; e.rz = e.z; e.ryaw = e.yaw; world.en.set(id, e); return e;
}
function playerSpots() {
  const out = []; if (state === 'play' || state === 'pause') out.push({ id: Net.me, x: P.x, y: P.y, z: P.z });
  for (const [id, r] of Net.peers) if (r.s && r.s.p) out.push({ id, x: +r.s.p[0], y: +r.s.p[1], z: +r.s.p[2] });
  return out;
}
function playerTargets() {
  const out = []; if ((state === 'play' || state === 'pause') && !P.downed) out.push({ id: Net.me, x: P.x, y: P.y, z: P.z, spd: P.mounted ? Math.abs(HZ.spd) : P.spd, wl: P.wanted });
  for (const [id, r] of Net.peers) { const s = r.s; if (!s || !s.p || (s.a && s.a[3])) continue; out.push({ id, x: +s.p[0], y: +s.p[1], z: +s.p[2], spd: s.a ? +s.a[2] : 0, wl: clamp(+s.wl || 0, 0, 5) }); }
  return out;
}
function posOf(id) { if (id === Net.me) return { x: P.x, y: P.y, z: P.z, n: save.name }; const r = Net.peers.get(id); if (r && r.s && r.s.p) return { x: +r.s.p[0], y: +r.s.p[1], z: +r.s.p[2], n: clean(r.s.n) }; return null; }
function nameOf(id) { const p = posOf(id); return p ? (id === Net.me ? 'You' : p.n) : 'Someone'; }

// ---------------- host world step ----------------
function simWorld(dt) {
  world.tod = (world.tod + dt / DAY_LEN) % 1;
  simTrain(dt);
  const tg = playerTargets();
  for (const e of [...world.en.values()]) simEnemy(e, dt, tg);
  simBoards(dt); simHideouts(dt); simPatrols(dt, tg); simLaw(dt, tg); simEncounters(dt, tg);
}
// the train pulls in to every station on the line (Dry Gulch, Iron Junction) and waits there a little while
function nextStation() { let b = 0, bd = 1e9; STATIONS.forEach((st, i) => { const d = ((st.s + 30 - world.ts) % TL + TL) % TL; if (d < bd) { bd = d; b = i; } }); return [bd, b]; }
function simTrain(dt) {
  const [ds, si] = nextStation();
  if (world.tw > 0) { world.tw -= dt; world.tv = 0; if (world.tw <= 0) { world.ts += 0.5; departTrain(); hostEv({ t: 'wh' }); } }
  else { const target = ds < 220 ? lerp(1.2, 22, ds / 220) : 22; world.tv = lerp(world.tv, target, ease(1.5, dt)); if (ds < 1.2) { world.tw = 12; world.stn = si; arriveTrain(); } }
  world.ts = (world.ts + world.tv * dt) % TL;
}
function arriveTrain() { for (const [id, e] of world.en) if (e.k === 5) world.en.delete(id); world.pay = 0; }
function departTrain() {
  if (Math.random() > 0.45) return;
  world.pay = 1; const spots = [[2, 0.7, -3.6], [2, -0.7, 3.8], [3, 0, -3], [3, 0.5, 3], [4, -0.4, 0], [5, 0, -1.5], [5, 0, 2], [4, 0.5, 3.5]], n = 6 + (Math.random() * 3 | 0);
  for (let i = 0; i < n; i++) { const [c, lx, lz] = spots[i]; const e = spawn(5, CT[c].x, CT[c].z, { car: c, lx, lz }); placeOnCar(e); }
  hostEv({ t: 'ms', m: 'Payroll train', s: `The Frontier Line leaves ${(STATIONS[world.stn] || STATIONS[0]).n} with a guarded safe aboard` });
}
function placeOnCar(e) { const t = CT[e.car]; if (!t) return; const [x, z] = toWorld(t, e.lx, e.lz); e.x = x; e.z = z; e.y = t.y + CARS[e.car].deck; }
function alertGroup(e) {
  for (const o of world.en.values()) {
    if (!(o === e || (e.hid != null && o.hid === e.hid) || (e.pg && o.pg === e.pg) || (e.k === 5 && o.k === 5))) continue;
    if (o.st === 0) { o.st = o.k === 3 ? 2 : 1; } o.alert = 1;
  }
}
function simEnemy(e, dt, tg) {
  e.fireT -= dt; if (e.stag > 0) e.stag -= dt;
  if (e.carrier) { const p = posOf(e.carrier); if (p) { e.x = p.x; e.y = p.y; e.z = p.z; return; } e.carrier = null; }
  if (e.st === 3) { e.deadT = (e.deadT || 0) + dt; if (e.deadT > 40 && !(world.act && e.id === world.act.tid)) world.en.delete(e.id); else if (e.car >= 0) placeOnCar(e); else e.y = hAt(e.x, e.z); return; }
  if (e.st === 5 || e.st === 6) {
    e.sp = 0; if (e.car >= 0) { placeOnCar(e); return; }
    if (e.st === 5) { let near = null, nd = 1e9; for (const t of tg) { const d = Math.hypot(t.x - e.x, t.z - e.z); if (d < nd) { nd = d; near = t; } } if (near && nd < 30) { e.yaw = angLerp(e.yaw, Math.atan2(e.x - near.x, e.z - near.z), dt * 2); e.x += Math.sin(e.yaw) * 0.55 * dt; e.z += Math.cos(e.yaw) * 0.55 * dt; collide(e, 0.4); e.sp = 0.55; } }
    e.y = hAt(e.x, e.z); return;
  }
  let near = null, nd = 1e9;
  for (const t of tg) {
    if (e.k === 4 && t.id !== e.tgt) continue;
    const d = Math.hypot(t.x - e.x, t.z - e.z);
    if (e.k === 5 && !(world.pay === 1 && (e.alert || d < 32 || t.wl > 0 && d < 70))) continue;
    if (d < nd) { nd = d; near = t; }
  }
  if (e.hid == null && !e.b && e.k !== 5) { const ps = playerSpots(); const far = !ps.length || ps.every(t => Math.hypot(t.x - e.x, t.z - e.z) > 480); if (far) { e.far = (e.far || 0) + dt; if (e.far > 15) { world.en.delete(e.id); return; } } else e.far = 0; }
  if (e.k === 4) { simLawman(e, dt, near, nd); return; }
  const aggro = e.car >= 0 ? 75 : e.alert ? 170 : isNight() ? 55 : 85;
  if (e.st === 0 && near && !e.riv && nd < (e.amb ? 32 : e.k === 3 ? 120 : aggro)) alertGroup(e);
  if (e.st === 0 && e.amb) { e.crouch = true; e.sp = 0; if (near) e.yaw = Math.atan2(near.x - e.x, near.z - e.z); e.y = hAt(e.x, e.z); return; }
  let mvx = 0, mvz = 0, spd = 0, face = null;
  if (e.st === 0) {
    const L = e.lead && e.lead !== e.id ? world.en.get(e.lead) : null;
    if (L && L.st === 0) { const ox = ((e.id % 3) - 1) * 3.2, oz = -3 - (e.id % 2) * 2.5, c = Math.cos(L.yaw), s = Math.sin(L.yaw), tx = L.x + ox * c + oz * s, tz = L.z - ox * s + oz * c; mvx = tx - e.x; mvz = tz - e.z; const d = Math.hypot(mvx, mvz); spd = d > 1 ? Math.min(MOUNTED(e.k) ? 9 : 3.4, d * 1.2) : 0; }
    else if (!e.wp || Math.hypot(e.wp.x - e.x, e.wp.z - e.z) < 2) { e.wt -= dt; if (e.wt <= 0) { const r = e.pg ? 110 : MOUNTED(e.k) ? 60 : 12; e.wp = { x: e.home.x + R(-r, r), z: e.home.z + R(-r, r) }; e.wt = e.pg ? R(1, 4) : R(2, 6); } }
    else { mvx = e.wp.x - e.x; mvz = e.wp.z - e.z; spd = MOUNTED(e.k) ? 4.5 : e.pg ? 1.9 : 1.4; }
  } else if (e.st === 2) {
    if (!near || nd > 320) { e.calm += dt; if (e.calm > 10) { e.st = 0; e.home = { x: e.x, z: e.z }; } } else e.calm = 0;
    if (near) {
      mvx = e.x - near.x; mvz = e.z - near.z; const l = Math.hypot(mvx, mvz) || 1; mvx /= l; mvz /= l;
      const w = Math.sin(TIME * 0.4 + e.id) * 0.6, c = Math.cos(w), s = Math.sin(w); [mvx, mvz] = [mvx * c + mvz * s, -mvx * s + mvz * c];
      if (Math.abs(e.x) > 1250) mvx -= Math.sign(e.x) * 1.5; if (Math.abs(e.z) > 1250) mvz -= Math.sign(e.z) * 1.5;
      if (nd < 55) tryShoot(e, near, nd, dt);
    }
    spd = 14.5;
  } else if (e.st === 1) {
    if (!near || nd > (e.k === 5 ? 120 : 260)) { e.calm += dt; if (e.calm > 12) { e.st = 0; e.alert = 0; e.cv = null; e.crouch = false; } } else e.calm = 0;
    if (near) {
      const dx = near.x - e.x, dz = near.z - e.z, l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l; face = Math.atan2(dx, dz);
      // the bounty boss makes a break for it when his gang is mostly down
      if (e.k === 2 && e.b && !e.ran && e.hid != null) { let alive = 0, all = 0; for (const o of world.en.values()) if (o.hid === e.hid && o !== e) { all++; if (o.st !== 3 && o.st !== 5 && o.st !== 6) alive++; } if (all && alive <= all * 0.35) { e.ran = true; if (Math.random() < 0.6) { e.k = 3; e.st = 2; e.crouch = false; hostEv({ t: 'ms', m: 'He\'s running!', s: `${clean2(e.name)} jumped on a horse — ride him down` }); } } }
      if (MOUNTED(e.k)) { const want = 22, rad = (l - want) * 0.08, strafe = Math.sin(TIME * 0.7 + e.id * 1.7) > 0 ? 1 : -1; mvx = nx * rad - nz * strafe; mvz = nz * rad + nx * strafe; spd = 11; }
      else if (e.car < 0) {
        let role = e.boss ? 3 : e.role; if (l > 48) role = 4;
        e.rt = (e.rt || 0) - dt;
        if (role === 2) {
          if (!e.fl) e.fl = { side: e.id % 2 ? 1 : -1, t: 9 };
          e.fl.t -= dt; const tx = near.x - nx * 16 - nz * 20 * e.fl.side, tz = near.z - nz * 16 + nx * 20 * e.fl.side, d = Math.hypot(tx - e.x, tz - e.z);
          if (d < 4 || e.fl.t <= 0) { e.role = 0; e.fl = null; } else { mvx = tx - e.x; mvz = tz - e.z; spd = 5.6; } e.crouch = false;
        } else if (role === 0 || role === 1) {
          if (!e.cv || e.rt <= 0) { e.cv = findCover(e, near); e.rt = R(5, 9); }
          if (e.cv) { const d = Math.hypot(e.cv.x - e.x, e.cv.z - e.z); if (d > 0.9) { mvx = e.cv.x - e.x; mvz = e.cv.z - e.z; spd = 5.2; e.crouch = false; } else e.crouch = e.fireT <= 0 && e.cd > 0.6; }
          else { const want = 18, rad = l > want + 8 ? 1 : l < want - 8 ? -1 : 0, strafe = Math.sin(TIME * 0.7 + e.id * 1.7) > 0 ? 1 : -1; mvx = nx * rad - nz * strafe * 0.7; mvz = nz * rad + nx * strafe * 0.7; spd = rad ? 3.6 : 2.2; e.crouch = false; }
        } else if (role === 3) { const want = e.boss ? 9 : 14, rad = l > want + 3 ? 1 : l < want - 4 ? -0.6 : 0, strafe = Math.sin(TIME * 0.7 + e.id * 1.7) > 0 ? 1 : -1; mvx = nx * rad - nz * strafe * 0.6; mvz = nz * rad + nx * strafe * 0.6; spd = rad > 0 ? 5.2 : 2.6; e.crouch = false; }
        else { mvx = nx; mvz = nz; spd = 6.2; e.crouch = false; e.cv = null; }
      }
      if (!(e.stag > 0)) tryShoot(e, near, nd, dt);
    }
  }
  if (e.car >= 0) { if (e.st === 1) e.lx = clamp(e.lx + Math.sin(TIME * 0.9 + e.id) * 0.6 * dt, -0.9, 0.9); placeOnCar(e); e.sp = e.st === 1 ? 0.5 : 0; if (face != null) e.yaw = face; else e.yaw = CT[e.car].yaw; return; }
  if (e.stag > 0) { mvx = mvz = 0; spd = 0; }
  if (MOUNTED(e.k)) { rideMove(e, mvx, mvz, spd, dt); return; }
  const ml = Math.hypot(mvx, mvz);
  if (ml > 0.01 && spd > 0) { const ty = Math.atan2(mvx, mvz); e.sp = spd; e.x += mvx / ml * spd * dt; e.z += mvz / ml * spd * dt; e.yaw = face != null ? angLerp(e.yaw, face, dt * 8) : angLerp(e.yaw, ty, dt * 6); }
  else { e.sp = lerp(e.sp, 0, ease(6, dt)); if (face != null) e.yaw = angLerp(e.yaw, face, dt * 8); }
  if (e.kbx || e.kbz) { e.x += e.kbx * dt; e.z += e.kbz * dt; const k = Math.exp(-6 * dt); e.kbx *= k; e.kbz *= k; if (Math.abs(e.kbx) + Math.abs(e.kbz) < 0.05) e.kbx = e.kbz = 0; }
  collide(e, 0.45); pushFromTrain(e, 0.45); e.y = hAt(e.x, e.z);
}
function rideMove(e, mvx, mvz, spd, dt) {
  const ml = Math.hypot(mvx, mvz);
  if (ml > 0.01 && spd > 0) { e.yaw = angLerp(e.yaw, Math.atan2(mvx, mvz), dt * 2.5); e.sp = lerp(e.sp, spd, ease(1.5, dt)); } else e.sp = lerp(e.sp, 0, ease(3, dt));
  if (e.dodge > 0) { e.dodge -= dt; e.yaw += (e.turn || 1) * dt * 1.6; }
  const ox = e.x, oz = e.z; e.x += Math.sin(e.yaw) * e.sp * dt; e.z += Math.cos(e.yaw) * e.sp * dt; collide(e, 1.1); pushFromTrain(e, 1.1);
  const moved = Math.hypot(e.x - ox, e.z - oz); if (e.sp > 3 && moved < e.sp * dt * 0.4) e.stuck += dt; else if (e.stuck > 0) e.stuck = Math.max(0, e.stuck - dt);
  if (e.stuck > 0.6) { e.turn = -(e.turn || 1); e.stuck = 0; e.dodge = 1.6; }
  e.y = hAt(e.x, e.z);
}
function simLawman(e, dt, near, nd) {
  if (e.st !== 2 && (!near || !(near.wl > 0))) { e.st = 2; e.tgt = null; }
  let mvx = 0, mvz = 0, spd = 0;
  if (e.st === 2) {
    const ps = playerSpots(); if (ps.length) { let p = ps[0]; for (const q of ps) if (Math.hypot(q.x - e.x, q.z - e.z) < Math.hypot(p.x - e.x, p.z - e.z)) p = q; const a = Math.atan2(e.x - p.x, e.z - p.z); mvx = Math.sin(a); mvz = Math.cos(a); }
    spd = 12;
  } else {
    e.st = 1; const dx = near.x - e.x, dz = near.z - e.z, l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l;
    if (l > 40) { mvx = nx; mvz = nz; spd = 17; } else { const rad = (l - 22) * 0.08, strafe = Math.sin(TIME * 0.6 + e.id * 1.3) > 0 ? 1 : -1; mvx = nx * rad - nz * strafe; mvz = nz * rad + nx * strafe; spd = 11; }
    if (!(e.stag > 0)) tryShoot(e, near, nd, dt);
  }
  rideMove(e, mvx, mvz, spd, dt);
}
// cover: the far side of a nearby rock, crate, wagon or barrel, away from the player
function findCover(e, t) {
  let best = null, bs = 1e9; const gx = Math.floor(e.x / CGS), gz = Math.floor(e.z / CGS), seen = new Set();
  for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iz = gz - 1; iz <= gz + 1; iz++) {
    const cell = CG.get(ix + ',' + iz); if (!cell) continue;
    for (const c of cell) {
      if (seen.has(c) || c.t !== 'c' || !c.cov || c.r < 0.8 || c.r > 6) continue; seen.add(c);
      if (c.lowH == null) c.lowH = (c.hy ?? 99) - hAt(c.x, c.z) < 1.65; if (!c.lowH) continue;   // waist-high only, so they pop up to shoot
      const dx = c.x - t.x, dz = c.z - t.z, l = Math.hypot(dx, dz) || 1, sx = c.x + dx / l * (c.r + 0.7), sz = c.z + dz / l * (c.r + 0.7);
      const de = Math.hypot(sx - e.x, sz - e.z), dt2 = Math.hypot(sx - t.x, sz - t.z); if (de > 30 || dt2 < 9 || dt2 > 70) continue;
      const score = de + Math.abs(dt2 - 22) * 0.4; if (score < bs) { bs = score; best = { x: sx, z: sz }; }
    }
  }
  return best;
}
const lastShotAt = {};
function losClear(e, t) {
  const o = { x: e.x, y: e.y + (e.crouch ? 1.1 : 1.55) + (MOUNTED(e.k) ? 0.95 : 0), z: e.z }, dx = t.x - o.x, dy = (t.y + 1.3) - o.y, dz = t.z - o.z, L = Math.hypot(dx, dy, dz) || 1;
  const d = { x: dx / L, y: dy / L, z: dz / L }, o2 = { x: o.x + d.x * 1.8, y: o.y + d.y * 1.8, z: o.z + d.z * 1.8 };
  return terrainHit(o2, d, L - 0.7) >= L - 0.75;   // check right up to the target, so a wall next to them counts
}
function tryShoot(e, near, nd, dt) {
  if (!e.ready) { e.ready = 1; e.cd = R(1.2, 2.6); }
  e.cd -= dt; const gun = enemyGun(e.k, e.id), range = gun === 'rifle' ? 130 : gun === 'shotgun' ? 34 : 80;
  if (e.cd > 0 || nd > range) return;
  if (TIME - (lastShotAt[near.id] || -9) < 0.55) { e.cd = R(0.2, 0.6); return; }
  if (!losClear(e, near)) { e.cd = R(0.4, 0.9); if (e.cv) e.rt = Math.min(e.rt, 0.6); return; }
  lastShotAt[near.id] = TIME;
  e.cd = gun === 'shotgun' ? R(1.4, 2.1) : gun === 'rifle' ? R(2.2, 3.4) : e.boss ? R(1.1, 1.9) : R(1.7, 3.2); e.fireT = 0.25; e.crouch = false;
  let hc = clamp(0.36 - nd / (gun === 'rifle' ? 300 : 160) - (near.spd || 0) * 0.02, 0.04, 0.36), d = gun === 'rifle' ? R(8, 12) : R(5, 9);
  if (gun === 'shotgun') { hc = clamp(0.75 - nd / 30, 0.06, 0.7); d = nd < 12 ? R(16, 24) : R(7, 12); }
  if (e.k === 4) { hc *= 1 + 0.08 * (near.wl || 1); d += near.wl || 0; }
  if (e.boss) hc *= 1.1;
  hostEv({ t: 'es', e: e.id, to: near.id, h: Math.random() < hc ? 1 : 0, d: Math.round(d) });
}
function hurtEnemy(id, d, by, hd, dx, dz) {
  const e = world.en.get(+id); if (!e || e.st === 3 || e.st === 6 || e.carrier) return; d = clamp(+d || 0, 0, 160);
  if (e.st === 5) { killEnemy(e, by, hd); return; }
  e.hp -= d; e.stag = 0.32; e.kbx = clamp(+dx || 0, -1, 1) * 3.5; e.kbz = clamp(+dz || 0, -1, 1) * 3.5;
  if (e.st === 0 || e.k === 5) alertGroup(e); e.alert = 1;
  if (e.hp <= 0) {
    if (world.act && e.id === world.act.tid && !hd) { e.hp = 1; e.st = 5; e.crouch = false; e.cv = null; if (e.k === 3) e.k = 2; hostEv({ t: 'wd', e: e.id, nm: e.name }); return; }
    killEnemy(e, by, hd);
  }
}
function killEnemy(e, by, hd) {
  e.hp = 0; e.st = 3; e.deadT = 0; e.crouch = false; const isT = !!(world.act && e.id === world.act.tid);
  hostEv({ t: 'kl', e: e.id, by, nm: isT ? e.name : e.k === 4 ? 'a lawman' : e.k === 5 ? 'a railroad guard' : e.boss ? 'the gang boss' : 'an outlaw', r: isT || e.k >= 4 ? 0 : e.riv ? 40 : e.boss ? 25 : 10, hd: hd ? 1 : 0, kk: e.k, tg: isT ? 1 : 0 });
  if (isT) world.act.dead = 1;
}

// ---------------- hideouts: gangs move in, get cleared, and come back ----------------
function initHideouts() { world.hide = HIDE.map(() => ({ st: 0, t: 0 })); }
function simHideouts(dt) {
  const ps = playerSpots();
  world.hide.forEach((h, i) => {
    const o = HIDE[i], nd = ps.reduce((m, p) => Math.min(m, Math.hypot(p.x - o.x, p.z - o.z)), 1e9);
    if (h.st === 2) { h.t -= dt; if (h.t <= 0) { h.st = 0; for (const [id, l] of world.loot) if (l.hid === i) world.loot.delete(id); } return; }
    if (h.st === 0) { if (nd < 420) spawnGang(i); return; }
    let alive = 0, engaged = false; for (const e of world.en.values()) if (e.hid === i) { if (e.st !== 3 && e.st !== 5 && e.st !== 6) alive++; if (e.st === 1 || e.st === 2) engaged = true; }
    if (!alive) { h.st = 2; h.t = 300; dropLoot(i); hostEv({ t: 'hc', i }); return; }
    if (nd > 700 && !engaged && !(world.act && world.act.hid === i)) { for (const [id, e] of world.en) if (e.hid === i && !e.carrier) world.en.delete(id); h.st = 0; }
  });
}
function spawnGang(i) {
  const o = HIDE[i], h = world.hide[i], b = world.act && world.act.hid === i ? world.act : null;
  let n = b ? [0, 6, 8, 11][b.diff] + (Math.random() * 2 | 0) : 5 + (Math.random() * 4 | 0) + (isNight() ? 2 : 0); n = Math.min(12, n);
  const sp = o.spots.slice().sort(() => Math.random() - 0.5);
  const boss = spawn(2, o.x + R(-2, 2), o.z + R(-2, 2), { hid: i, name: 'Gang boss' });
  if (b) makeTarget(boss, b);
  for (let k = 0; k < n - 1; k++) { const s = sp[k % sp.length]; spawn(k === 3 && o.ty !== 'fort' ? 1 : 0, s.x + R(-2, 2), s.z + R(-2, 2), { hid: i }); }
  h.st = 1;
}
function makeTarget(e, b) { e.name = b.nm; e.b = b.id; e.mx = e.hp = [0, 220, 280, 340][b.diff]; e.ran = false; b.tid = e.id; }
function dropLoot(i) {
  const o = HIDE[i];
  for (let k = 0; k < 3; k++) { const id = ++world.lid, a = R(0, 6.28), d = R(2, 6), ty = k === 0 ? '$' : k === 1 ? 'a' : pick(['$', 'a', 't']); world.loot.set(id, { id, ty, x: o.x + Math.cos(a) * d, z: o.z + Math.sin(a) * d, hid: i }); }
}
// ---------------- roaming patrols (more of them after dark) ----------------
function simPatrols(dt, tg) {
  world.patrolT -= dt; if (world.patrolT > 0) return;
  const night = isNight(); world.patrolT = night ? R(45, 80) : R(110, 170);
  const groups = new Set(); for (const e of world.en.values()) if (e.pg && e.st !== 3) groups.add(e.pg);
  if (groups.size >= (night ? 3 : 2)) return;
  const c = tg.filter(t => townAt(t.x, t.z, 260) < 0); if (!c.length) return;
  const t = pick(c), riders = Math.random() < (night ? 0.45 : 0.3), n = riders ? 3 : 3 + (Math.random() * 3 | 0), pg = ++world.pg;
  for (let tries = 0; tries < 24; tries++) {
    const a = R(0, 6.28), d = R(230, 320), x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d;
    if (Math.abs(x) > 1380 || Math.abs(z) > 1380 || blocked(x, z, 3) || townAt(x, z, 250) >= 0) continue;
    let lead = 0; for (let k = 0; k < n; k++) { const e = spawn(riders ? 1 : 0, x + R(-5, 5), z + R(-5, 5), { pg, home: { x: t.x + R(-60, 60), z: t.z + R(-60, 60) } }); if (!lead) lead = e.id; e.lead = lead; }
    if (riders && night) { for (const e of world.en.values()) if (e.pg === pg) { e.st = 1; e.alert = 1; } hostEv({ t: 'ms', m: 'Ambush!', s: 'Night riders coming in hard' }); }
    break;
  }
}
// ---------------- the law ----------------
const LAW_AT_ONCE = [0, 2, 3, 4, 5, 6], LAW_TOTAL = [0, 2, 4, 7, 10, 14];   // a chase sends a fixed number of lawmen, then the law gives up
function simLaw(dt, tg) {
  const L = world.law || (world.law = {});
  for (const t of tg) {
    let c = L[t.id];
    if (!(t.wl > 0)) { if (c) delete L[t.id]; continue; }
    if (!c) c = L[t.id] = { sent: 0, left: -1, gone: 0, t: 0 };
    if (c.gone) continue;
    let have = 0; for (const e of world.en.values()) if (e.k === 4 && e.tgt === t.id && e.st === 1) have++;
    const total = LAW_TOTAL[t.wl], left = Math.max(0, total - c.sent) + have;
    if (left !== c.left) { c.left = left; hostEv({ t: 'ln', to: t.id, n: left }); }
    if (left <= 0) { c.gone = 1; hostEv({ t: 'lgu', to: t.id }); continue; }
    c.t -= dt;
    if (have >= LAW_AT_ONCE[t.wl] || c.sent >= total || c.t > 0 || world.en.size > 60) continue;
    c.t = R(2.5, 4.5);
    for (let i = 0; i < 20; i++) {
      const a = R(0, 6.28), d = R(170, 230), x = clamp(t.x + Math.cos(a) * d, -1400, 1400), z = clamp(t.z + Math.sin(a) * d, -1400, 1400);
      if (blocked(x, z, 2)) continue; const hp = 70 + 10 * t.wl; spawn(4, x, z, { tgt: t.id, st: 1, alert: 1, mx: hp, hp }); if (!c.sent) hostEv({ t: 'law', to: t.id }); c.sent++; break;
    }
  }
}
// ---------------- clients smooth what the leader sends ----------------
function clientWorld(dt) {
  world.ts = (world.ts + world.tv * dt) % TL; world.tod = (world.tod + dt / DAY_LEN) % 1;
  if (recvTS != null) { let d = recvTS - world.ts; if (d > TL / 2) d -= TL; if (d < -TL / 2) d += TL; if (Math.abs(d) > 40) world.ts = recvTS; else world.ts += d * ease(3, dt); recvTS += world.tv * dt; }
  for (const e of world.en.values()) e.fireT -= dt;
}
