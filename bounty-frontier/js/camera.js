'use strict';
// ============================================================
// Bounty Frontier · camera and sky
// Third-person orbit camera (pulls back on horseback, over the shoulder when aiming, side-on in duels),
// screen shake, and the day/night cycle that drives the sun, sky, fog, stars and town lights.
// ============================================================
let camDist = 6, camFov = 65, menuA = 0, duelCam = 0, camSh = 0.55;
// first person: F toggles; falls back to third person while downed
const fpOn = () => save.fp && !P.downed && (state === 'play' || state === 'pause');
function toggleFirstPerson() { save.fp = !save.fp; persist(); toast(save.fp ? 'First-person view' : 'Third-person view', 'Press F to switch'); }
const beacon = new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 420, 8, 1, true), new T.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0.32, depthWrite: false, fog: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
scene.add(beacon);
function updCamera(dt) {
  if (state === 'menu' || state === 'loading') {
    const t = TOWNS[0]; menuA += dt * 0.04; const cx = t.x + Math.cos(menuA) * 130, cz = t.z + Math.sin(menuA) * 130;
    camera.position.set(cx, Math.max(hAt(cx, cz), t.h) + 28, cz); camera.lookAt(t.x + 20, t.h + 6, t.z); camera.fov = 60; camera.updateProjectionMatrix(); return;
  }
  // duel: dramatic side view while waiting for the draw
  const side = duel && duel.ph === 0 && chal; duelCam = lerp(duelCam, side ? 1 : 0, ease(side ? 3 : 14, dt));
  if (side) {
    const mx = (P.x + chal.x) / 2, mz = (P.z + chal.z) / 2, dx = chal.x - P.x, dz = chal.z - P.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, y = hAt(mx, mz);
    const k = Math.min(1, duel.t / 4), cx = mx + nx * lerp(11, 8, k) - dx / l * 2, cz = mz + nz * lerp(11, 8, k) - dz / l * 2;
    camera.position.set(cx, y + lerp(1.4, 1.1, k), cz); camera.lookAt(mx, y + 1.5, mz); camera.fov = lerp(48, 38, k); camera.updateProjectionMatrix(); camFov = 50; camDist = 2.6;
    return;
  }
  const aim = P.aim && !P.downed, rifle = aim && save.cur === 'rifle';
  if (fpOn()) {
    camDist = 0; const wf = rifle ? 30 : aim ? 52 : 72; camFov = lerp(camFov, wf, ease(8, dt)); if (Math.abs(camera.fov - camFov) > 0.05) { camera.fov = camFov; camera.updateProjectionMatrix(); }
    const bob = P.mounted ? Math.sin(TIME * 9) * Math.min(1, Math.abs(HZ.spd) / 20) * 0.06 : Math.sin(TIME * 10) * Math.min(1, P.spd / 8) * 0.04;
    const ey = P.y + (P.mounted ? 2.6 : 1.68) + bob, fx = Math.sin(P.cy) * 0.18, fz = Math.cos(P.cy) * 0.18;
    const s = shake * shake * 0.12; camera.position.set(P.x + fx + R(-s, s), ey + R(-s, s), P.z + fz + R(-s, s));
    const dx = Math.sin(P.cy) * Math.cos(P.cp), dy = Math.sin(P.cp), dz = Math.cos(P.cy) * Math.cos(P.cp);
    camera.lookAt(camera.position.x + dx * 40, camera.position.y + dy * 40, camera.position.z + dz * 40); return;
  }
  const wantD = P.downed ? 7 : aim ? 2.6 : P.mounted ? 7.8 : 5.2; camDist = lerp(camDist, wantD, ease(10, dt));
  const wantF = rifle ? 30 : aim ? 50 : (P.mounted && Math.abs(HZ.spd) > 15 ? 74 : 66); camFov = lerp(camFov, wantF, ease(8, dt));
  if (Math.abs(camera.fov - camFov) > 0.05) { camera.fov = camFov; camera.updateProjectionMatrix(); }
  const dx = Math.sin(P.cy) * Math.cos(P.cp), dy = Math.sin(P.cp), dz = Math.cos(P.cy) * Math.cos(P.cp);
  camSh = lerp(camSh, aim ? 0.75 : P.mounted ? 0 : 0.55, ease(6, dt)); const rx = -Math.cos(P.cy), rz = Math.sin(P.cy), sh = camSh;   // centred behind you on horseback
  const px = P.x + rx * sh, py = P.y + (P.mounted ? 2.8 : 1.75), pz = P.z + rz * sh;
  let cx = px - dx * camDist, cy_ = py - dy * camDist, cz = pz - dz * camDist;
  const gh = hAt(cx, cz) + 0.6; if (cy_ < gh) cy_ = gh;
  const s = shake * shake * 0.18; camera.position.set(cx + R(-s, s), cy_ + R(-s, s), cz + R(-s, s));
  camera.lookAt(px + dx * 40, py + dy * 40, pz + dz * 40);
}
// ---------------- day and night ----------------
const SKY = {
  day: { top: new T.Color('#4d7abd'), mid: new T.Color('#f2c697'), low: new T.Color('#edc59a'), fog: new T.Color('#e8c39a'), sun: new T.Color('#fff0d8'), hemi: 0.68, sunI: 1.0 },
  dusk: { top: new T.Color('#3a5a96'), mid: new T.Color('#f2a86a'), low: new T.Color('#e8a478'), fog: new T.Color('#e8a87c'), sun: new T.Color('#ffb070'), hemi: 0.55, sunI: 0.85 },
  night: { top: new T.Color('#060a1a'), mid: new T.Color('#16203c'), low: new T.Color('#1c2440'), fog: new T.Color('#1a2038'), sun: new T.Color('#8aa0d8'), hemi: 0.22, sunI: 0.32 },
};
const _c1 = new T.Color(), _c2 = new T.Color();
function skyMix(key, a, b, t) { return _c1.copy(SKY[a][key]).lerp(SKY[b][key], t); }
let lightLevel = 1;
function updSky() {
  const ang = (world.tod - 0.25) * Math.PI * 2, el = Math.sin(ang);
  const sd = new T.Vector3(-Math.cos(ang) * 0.85, el, -0.5).normalize();
  // which palette: day above 0.25 elevation, dusk around the horizon, night below
  let a, b, t;
  if (el > 0.25) { a = 'day'; b = 'day'; t = 0; } else if (el > 0) { a = 'dusk'; b = 'day'; t = el / 0.25; } else if (el > -0.2) { a = 'night'; b = 'dusk'; t = (el + 0.2) / 0.2; } else { a = 'night'; b = 'night'; t = 0; }
  skyU.top.value.copy(skyMix('top', a, b, t)); skyU.mid.value.copy(skyMix('mid', a, b, t)); skyU.low.value.copy(skyMix('low', a, b, t));
  scene.fog.color.copy(skyMix('fog', a, b, t)); renderer.setClearColor(scene.fog.color);
  const hemiI = lerp(SKY[a].hemi, SKY[b].hemi, t); hemi.intensity = hemiI; lightLevel = clamp((el + 0.2) / 0.45, 0, 1);
  // the sun by day, the moon (opposite side, bluish) by night
  const moon = el < -0.02, ld = moon ? sd.clone().negate() : sd;
  sun.color.copy(skyMix('sun', a, b, t)); sun.intensity = moon ? 0.3 : lerp(SKY[a].sunI, SKY[b].sunI, t) * smooth(-0.05, 0.08, el);
  skyU.sun.value.copy(sd); skyU.stars.value = smooth(0.05, -0.25, el);
  scene.fog.near = lerp(140, 200, lightLevel); scene.fog.far = lerp(700, 1250, lightLevel);
  const fx = state === 'play' || state === 'pause' ? P.x : TOWNS[0].x, fy = state === 'play' || state === 'pause' ? P.y : TOWNS[0].h, fz = state === 'play' || state === 'pause' ? P.z : TOWNS[0].z;
  sun.position.set(fx + ld.x * 300, fy + Math.max(0.15, ld.y) * 300, fz + ld.z * 300); sun.target.position.set(fx, fy, fz);
  const night = 1 - lightLevel; WIN_M.emissiveIntensity = night * 0.9; LAMP_M.color.setRGB(lerp(0.42, 1, night), lerp(0.35, 0.78, night), lerp(0.25, 0.4, night));
  FIRE_M[0].color.setRGB(1, 0.6 + night * 0.1, 0.18);
}
