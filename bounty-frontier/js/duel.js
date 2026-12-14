'use strict';
// ============================================================
// Bounty Frontier · duels
// Now and then a gunslinger calls you out in town. Side-on camera, slowed time, "DRAW!" after a random wait.
// Fire too early and you lose honor. Too slow and you get shot. Win and you get paid.
// ============================================================
const SLINGERS = ['Johnny Two-Guns', 'Ace Delgado', 'The Durango Kid', 'Doc Holloway', 'Snake-Eye Sam', 'Gentleman Jim', 'Lefty Calhoun', 'Black Bart Varga', 'Quickdraw Quinn', 'Ol\' Lazarus'];
let chal = null, chalT = R(70, 130), duel = null;
function updChallenge(dt) {
  if (pvpChalTick()) return;
  const tw = townAt(P.x, P.z, 95);
  if (!chal) {
    if (state !== 'play' || duel || P.downed || P.mounted || P.wanted || myCarry() || tw < 0 || DE.on) return;
    chalT -= dt; if (chalT > 0) return; chalT = R(140, 240);
    const t = TOWNS[tw], [lx] = townLocal(t, P.x, P.z), dir = lx > 0 ? -1 : 1, [x, z] = townPt(t, clamp(lx + dir * 26, -80, 80), R(-3, 3));
    const m = makeMan({ shirt: '#5a1a14', coat: '#141210', pants: '#222', hat: '#111', skin: pick(SKINS), beard: Math.random() < 0.5 ? '#2a1a10' : null, gun: 'revolver' }); scene.add(m);
    chal = { m, nm: pick(SLINGERS), tw, x, z, y: t.h, yaw: 0, st: 'walk', t: 0 };
    toast(`${chal.nm} calls you out`, 'Press E to accept the duel · walk away to decline'); sfx.bell();
    return;
  }
  const c = chal; c.t += dt;
  if (c.st === 'walk' || c.st === 'wait') {
    const d = dist2(c, P), a = Math.atan2(P.x - c.x, P.z - c.z); c.yaw = angLerp(c.yaw, a, dt * 5);
    if (c.st === 'walk') { if (d > 11) { c.x += Math.sin(c.yaw) * 2.2 * dt; c.z += Math.cos(c.yaw) * 2.2 * dt; } else { c.st = 'wait'; c.t = 0; } }
    if (d > 45 || c.t > 25 || P.mounted || P.wanted) { c.st = 'leave'; c.t = 0; feed(`${c.nm}: "Yellow-bellied coward."`); }
  } else if (c.st === 'leave') { c.yaw = angLerp(c.yaw, Math.atan2(c.x - P.x, c.z - P.z), dt * 4); c.x += Math.sin(c.yaw) * 2.5 * dt; c.z += Math.cos(c.yaw) * 2.5 * dt; if (c.t > 8) { scene.remove(c.m); chal = null; return; } }
  else if (c.st === 'dead') { if (c.t > 20) { scene.remove(c.m); chal = null; return; } }
  c.y = hAt(c.x, c.z);
  if (c.st !== 'dead') { c.m.position.set(c.x, c.y, c.z); c.m.rotation.y = c.yaw; animMan(c.m, dt, { spd: c.st === 'walk' || c.st === 'leave' ? 2.2 : 0, aim: duel && duel.ph === 1 && duel.t - duel.t0 > duel.react * 0.55 }); }
}
function acceptDuel() {
  const c = chal; if (!c || P.mounted) return; const t = TOWNS[c.tw];
  // square up 15 m apart along the street
  const [plx] = townLocal(t, P.x, P.z), [clx] = townLocal(t, c.x, c.z), s = clx > plx ? 1 : -1, mid = clamp((plx + clx) / 2, -70, 70);
  [P.x, P.z] = townPt(t, mid - s * 7.5, 0); [c.x, c.z] = townPt(t, mid + s * 7.5, 0); P.y = hAt(P.x, P.z); c.y = hAt(c.x, c.z); P.vx = P.vz = 0; c.st = 'duel';
  c.yaw = Math.atan2(P.x - c.x, P.z - c.z); P.cy = Math.atan2(c.x - P.x, c.z - P.z) + R(0.1, 0.16) * (Math.random() < 0.5 ? -1 : 1); P.cp = R(-0.12, 0.08); P.yaw = Math.atan2(c.x - P.x, c.z - P.z);
  duel = { ph: 0, t: 0, wait: R(2.6, 4.6), react: R(0.62, 0.85) * (save.honor > 70 ? 1.1 : 1) };
  $('#duelui').classList.remove('hide'); $('#dtext').textContent = 'Ready…'; P.aim = false; P.clip[save.cur] = Math.max(1, P.clip[save.cur]); P.reload = 0;
}
const duelLocked = () => !!duel && duel.ph === 0;
function updDuel(rdt) {
  if (!duel) return; duel.t += rdt; const c = chal;
  if (!c || c.st !== 'duel') { endDuel(null); return; }
  if (duel.ph === 0) { $('#dtext').textContent = duel.t < 1.2 ? 'Ready…' : 'Steady…'; if (duel.t >= duel.wait) { duel.ph = 1; duel.t0 = duel.t; $('#dtext').textContent = 'DRAW!'; sfx.bell(); P.aim = true; } }
  else if (duel.t - duel.t0 > duel.react) { chalShoot(); hurtMe(60); endDuel('Too slow, partner'); c.st = 'leave'; c.t = 0; }
}
function chalShoot() { const c = chal; c.m.updateMatrixWorld(true); const a = muzzleOf(c.m); tracer(a, { x: P.x, y: P.y + 1.3, z: P.z }); flash(a.x, a.y, a.z); sfx.shot(0.9); }
function duelClick() {
  if (!duel) return;
  if (duel.ph === 0 && duel.pvp) { if (!duel.mine) { sfx.shot(1); pvpEarly(); } return; }
  if (duel.ph === 1 && duel.pvp && duel.mine) return;
  if (duel.ph === 0) { save.honor = clamp(save.honor - 10, 0, 100); persist(); sfx.shot(1); const c = chal; endDuel('Drew early — no honor in that', `Honor −10 · ${c.nm} walks away disgusted`); c.st = 'leave'; c.t = 0; return; }
  const w = WEAP[save.cur], d = new T.Vector3(); camera.getWorldDirection(d); const o = camera.position.clone().addScaledVector(d, camDist * 0.9), m = muzzleOf(man);
  const res = shootRay(o, d, w); tracer(m, res.end); flash(m.x, m.y, m.z); sfx.shot(1, w.sound); P.lastFire = TIME; P.kick = 0.35; shake = Math.min(1, shake + 0.25);
  emitEv({ t: 'sh', a: [m.x, m.y, m.z, res.end.x, res.end.y, res.end.z].map(r1), g: w.sound });
}
function duelHitChal() {
  if (chal && chal.pvp) { pvpHit(); return; }
  const c = chal; if (!c || c.st !== 'duel') return; const pay = Math.round(R(4, 12)) * 10;
  c.st = 'dead'; c.t = 0; c.m.rotation.x = -Math.PI / 2; c.m.position.y = c.y + 0.25; const l = dist2(c, P) || 1; if (c.m.userData.hat.visible) { c.m.userData.hat.visible = false; flyHat(c.x, c.y + 2, c.z, (c.x - P.x) / l, (c.z - P.z) / l, '#111'); }
  slowT = 1.4; addMoney(pay); save.honor = clamp(save.honor + 5, 0, 100); persist(); sfx.coin();
  endDuel('Fastest gun in ' + TOWNS[c.tw].n, `$${pay} and a little more honor`); emitEv({ t: 'dl', tw: c.tw });
}
function endDuel(msg, sub = '') { duel = null; $('#duelui').classList.add('hide'); P.aim = !!(K.Mouse2 || K.KeyZ); if (msg) toast(msg, sub); }
