'use strict';
// ============================================================
// Bounty Frontier · life in the wilderness
// Wildlife (deer, rabbits, coyotes, wild horse herds, ranch cattle, buzzards, rattlesnakes, birds),
// travelers on the roads (stagecoaches, covered wagons, lone riders, traveling merchants),
// ambient touches (dust devils, windmills, chimney smoke) and random encounters on the trail.
//
// Animals and ambient effects run in each player's own browser: they're scenery, so they cost no network.
// Travelers follow a timetable worked out from the clock, so the whole posse sees the same coach on the same road.
// Encounters are run by the posse leader, like outlaws: robberies, ambushes, a broken wagon, drifters at a fire,
// and a rival bounty hunter riding for your target.
// ============================================================

// ---------------- animal models ----------------
// Four-legged animals use the horse's layout (userData.body, userData.legs) so animHorse walks and gallops them.
function beastLegs(body, u, col, dark, hip, len, w, pts) {
  const lg = mergeGeos([[bgeo(w, len, w), col, M4(0, -len / 2, 0)], [bgeo(w * 1.1, 0.1, w * 1.2), dark, M4(0, -len + 0.04, 0)]]);
  for (const [x, z] of pts) { const p = new T.Mesh(lg, VCOL); p.position.set(x, hip, z); p.castShadow = true; body.add(p); u.legs.push(p); }
}
function makeBeast(k, v = 0) {
  const g = new T.Group(), body = new T.Group(), u = { body, legs: [] }; g.add(body); g.rotation.order = 'YXZ';
  const P = Parts();
  if (k === 'horse') {
    const c = HORSE_COLS[v % HORSE_COLS.length], dark = '#241812';
    P.box(0.78, 0.85, 2.0, c, 0, 1.5, 0); P.box(0.42, 1.0, 0.5, c, 0, 2.05, 0.95, 0, 0.6); P.box(0.44, 0.22, 0.5, dark, 0, 2.2, 0.75, 0, 0.6); P.box(0.36, 0.38, 0.8, c, 0, 2.45, 1.45, 0, 0.35);
    P.box(0.1, 0.22, 0.1, c, 0.12, 2.75, 1.2); P.box(0.1, 0.22, 0.1, c, -0.12, 2.75, 1.2); P.box(0.16, 0.9, 0.18, dark, 0, 1.4, -1.1, 0, -0.45);
    if (v >= 100) { P.box(0.82, 0.14, 0.7, '#5a3218', 0, 1.97, -0.05); P.box(0.84, 0.5, 0.06, '#5a3218', 0, 1.75, -0.05); }
    beastLegs(body, u, c, dark, 1.15, 1.1, 0.2, [[0.26, 0.75], [-0.26, 0.75], [0.26, -0.75], [-0.26, -0.75]]);
  } else if (k === 'deer') {
    const c = '#9a6a42';
    P.box(0.42, 0.5, 1.2, c, 0, 1.1, 0); P.box(0.36, 0.16, 0.95, '#ddc9a6', 0, 0.88, 0); P.box(0.2, 0.62, 0.24, c, 0, 1.5, 0.6, 0, 0.5);
    P.box(0.22, 0.24, 0.46, c, 0, 1.8, 0.8, 0, 0.25); P.box(0.1, 0.1, 0.1, '#2a1c14', 0, 1.78, 1.04); P.box(0.08, 0.2, 0.05, c, 0.12, 1.98, 0.68, 0, 0, -0.5); P.box(0.08, 0.2, 0.05, c, -0.12, 1.98, 0.68, 0, 0, 0.5);
    P.box(0.14, 0.18, 0.08, '#f4ece0', 0, 1.2, -0.64);
    if (v) for (const s of [-1, 1]) { P.box(0.05, 0.5, 0.05, '#cbb894', s * 0.12, 2.18, 0.72, 0, 0, -s * 0.35); P.box(0.05, 0.28, 0.05, '#cbb894', s * 0.27, 2.36, 0.82, 0, 0.5, -s * 0.2); P.box(0.05, 0.22, 0.05, '#cbb894', s * 0.2, 2.42, 0.62, 0, -0.4, 0); }
    beastLegs(body, u, c, '#2a1c14', 0.92, 0.92, 0.1, [[0.14, 0.45], [-0.14, 0.45], [0.14, -0.45], [-0.14, -0.45]]);
  } else if (k === 'coyote') {
    const c = ['#8a7458', '#9a8262', '#7a6a52'][v % 3];
    P.box(0.3, 0.32, 0.9, c, 0, 0.66, 0); P.box(0.26, 0.26, 0.32, c, 0, 0.86, 0.52); P.box(0.14, 0.12, 0.24, c, 0, 0.8, 0.76); P.box(0.06, 0.06, 0.06, '#1a1210', 0, 0.82, 0.88);
    P.box(0.07, 0.16, 0.05, c, 0.08, 1.04, 0.46); P.box(0.07, 0.16, 0.05, c, -0.08, 1.04, 0.46); P.box(0.12, 0.12, 0.5, c, 0, 0.58, -0.6, 0, -0.6); P.box(0.22, 0.14, 0.6, '#c9b896', 0, 0.54, 0.02);
    beastLegs(body, u, c, '#3a2c20', 0.52, 0.52, 0.08, [[0.1, 0.3], [-0.1, 0.3], [0.1, -0.3], [-0.1, -0.3]]);
  } else if (k === 'cow') {
    const c = ['#5a3a28', '#2a2420', '#8a5a3a', '#e0d8c8', '#7a4a30'][v % 5], patch = v % 5 === 3 ? '#2a2420' : '#e0d8c8';
    P.box(0.82, 0.85, 1.9, c, 0, 1.3, 0); P.box(0.6, 0.5, 0.5, patch, 0.15, 1.45, -0.3); P.box(0.5, 0.5, 0.6, c, 0, 1.45, 1.15); P.box(0.36, 0.3, 0.26, '#c99a8a', 0, 1.32, 1.5);
    P.box(0.9, 0.08, 0.08, '#e8e0cc', 0, 1.74, 1.05); P.box(0.1, 0.18, 0.08, '#e8e0cc', 0.45, 1.82, 1.05); P.box(0.1, 0.18, 0.08, '#e8e0cc', -0.45, 1.82, 1.05);
    P.box(0.08, 0.8, 0.08, c, 0, 1.1, -0.98, 0, 0.15); P.box(0.3, 0.2, 0.3, '#d8a8a0', 0, 0.86, -0.3);
    beastLegs(body, u, c, '#2a1c14', 0.88, 0.88, 0.16, [[0.27, 0.68], [-0.27, 0.68], [0.27, -0.68], [-0.27, -0.68]]);
  } else if (k === 'rabbit') {
    const c = ['#a08a6a', '#8a7a62', '#b09a7a'][v % 3];
    P.box(0.22, 0.2, 0.34, c, 0, 0.18, 0); P.box(0.18, 0.18, 0.2, c, 0, 0.3, 0.18); P.box(0.05, 0.22, 0.04, c, 0.05, 0.48, 0.14, 0, -0.2); P.box(0.05, 0.22, 0.04, c, -0.05, 0.48, 0.14, 0, -0.2);
    P.box(0.1, 0.1, 0.08, '#f4ece0', 0, 0.22, -0.18); P.box(0.2, 0.1, 0.16, c, 0, 0.06, -0.08);
  } else if (k === 'snake') {
    const c = '#8a7a5a';
    P.geo(new T.TorusGeometry(0.24, 0.07, 5, 12), c, M4(0, 0.07, 0, 0, 1, 1, 1, Math.PI / 2)); P.geo(new T.TorusGeometry(0.15, 0.065, 5, 10), '#7a6a4c', M4(0.02, 0.18, 0, 0, 1, 1, 1, Math.PI / 2));
    P.box(0.07, 0.3, 0.07, c, 0.06, 0.38, 0.05, 0, 0.3); P.box(0.11, 0.07, 0.16, '#6a5a3c', 0.06, 0.54, 0.12); P.box(0.05, 0.14, 0.05, '#c9b896', -0.26, 0.12, 0);
    u.tail = new T.Group(); u.tail.position.set(-0.26, 0.2, 0); body.add(u.tail); bx(0.05, 0.12, 0.05, '#d8c8a0', 0, 0.06, 0, u.tail);
  }
  const m = P.done(body); if (m) m.castShadow = true; g.userData = u; return g;
}
function makeBuzzard() {
  const g = new T.Group(), P = Parts();
  P.box(0.28, 0.22, 0.7, '#1e1a18', 0, 0, 0); P.box(0.12, 0.12, 0.18, '#b04a3a', 0, 0.06, 0.42); P.box(0.3, 0.05, 0.3, '#1e1a18', 0, 0, -0.45);
  P.done(g); const u = { w: [] };
  for (const s of [-1, 1]) { const w = new T.Group(); w.position.set(s * 0.12, 0.04, 0); g.add(w); const m = bx(1.0, 0.04, 0.42, '#24201c', s * 0.5, 0, 0, w); m.castShadow = true; u.w.push(w); }
  g.userData = u; return g;
}
const BIRD_G = mergeGeos([[bgeo(0.28, 0.03, 0.12), '#2a2420', M4(0.13, 0.04, 0, 0, 1, 1, 1, 0, 0.35)], [bgeo(0.28, 0.03, 0.12), '#2a2420', M4(-0.13, 0.04, 0, 0, 1, 1, 1, 0, -0.35)], [bgeo(0.06, 0.06, 0.2), '#2a2420', M4(0, 0, 0)]]);

// ---------------- species ----------------
// hits: [height, radius, how far forward] spheres a bullet can hit
const SPECIES = {
  deer: { n: [2, 4], walk: 1.3, run: 12.5, wary: 40, r: 0.5, hits: [[1.1, 0.5, 0], [1.8, 0.28, 0.8]] },
  rabbit: { n: [1, 2], walk: 1.6, run: 8, wary: 13, r: 0.2, hits: [[0.22, 0.24, 0]] },
  coyote: { n: [2, 3], walk: 1.7, run: 10, wary: 32, r: 0.4, hits: [[0.66, 0.38, 0], [0.86, 0.22, 0.55]] },
  horse: { n: [4, 7], walk: 1.5, run: 15, wary: 48, r: 1, hits: [[1.5, 0.7, 0], [2.4, 0.38, 1.3]] },
  cow: { n: [6, 9], walk: 0.9, run: 6.5, wary: 9, r: 0.9, hits: [[1.3, 0.75, 0], [1.45, 0.38, 1.2]] },
  snake: { n: [1, 1], walk: 0, run: 0, wary: 0, r: 0.3, hits: [[0.2, 0.32, 0]] },
};
const LIFE = { herds: [], snakes: [], buzz: [], flocks: [], devils: [], spawnT: 0, snakeT: 0, birdT: 20, pool: {}, ranches: new Map() };
function beastModel(k, v) {
  const pool = LIFE.pool[k] || (LIFE.pool[k] = []); let m = pool.pop();
  if (!m) { m = makeBeast(k, v); scene.add(m); }
  m.visible = true; m.rotation.set(0, 0, 0); m.position.y = 0; return m;
}
function freeModel(k, m) { m.visible = false; (LIFE.pool[k] || (LIFE.pool[k] = [])).push(m); }
// a herd: animals wander around its centre and flee together; box keeps ranch animals in their corral
function spawnHerd(k, x, z, o = {}) {
  const sp = SPECIES[k], n = o.n || (sp.n[0] + (Math.random() * (sp.n[1] - sp.n[0] + 1) | 0)), H = { k, list: [], cx: x, cz: z, flee: 0, fx: 0, fz: 0, ranch: o.ranch || null, box: o.box || null };
  for (let i = 0; i < n; i++) {
    const a = { x: x + R(-6, 6), z: z + R(-6, 6), yaw: R(0, 6.28), spd: 0, wait: R(0, 4), tx: x, tz: z, v: (Math.random() * 9) | 0, dead: 0 };
    if (H.box) { a.x = R(H.box.x0 + 1, H.box.x1 - 1); a.z = R(H.box.z0 + 1, H.box.z1 - 1); }
    if (k === 'deer') a.v = i === 0 && Math.random() < 0.6 ? 1 : 0;
    a.m = beastModel(k, a.v); a.y = hAt(a.x, a.z); H.list.push(a);
  }
  LIFE.herds.push(H); return H;
}
function dropHerd(H) { for (const a of H.list) freeModel(H.k, a.m); LIFE.herds.splice(LIFE.herds.indexOf(H), 1); if (H.ranch) LIFE.ranches.delete(H.ranch + (H.box ? ':c' : '')); }
const wildOK = (x, z) => Math.abs(x) < 1380 && Math.abs(z) < 1380 && townAt(x, z, 190) < 0 && !HIDE.some(o => Math.hypot(x - o.x, z - o.z) < 90) && !inLandmark(x, z) && !blocked(x, z, 1.2) && fAt(FT, x, z) > 8;
const viewer = () => (state === 'play' || state === 'pause') ? (P.mounted ? { x: HZ.x, z: HZ.z } : { x: P.x, z: P.z }) : { x: camera.position.x, z: camera.position.z };

// ---------------- gunshots and explosions scare the wildlife ----------------
function scareAt(x, z, r = 140) {
  for (const H of LIFE.herds) { const d = Math.hypot(H.cx - x, H.cz - z); if (d < r * (H.k === 'cow' ? 0.6 : 1)) { H.flee = R(6, 10); const l = d || 1; H.fx = (H.cx - x) / l; H.fz = (H.cz - z) / l; } }
  if (Math.random() < 0.5 && Math.hypot(x - camera.position.x, z - camera.position.z) < 200 && townAt(x, z, 150) < 0) spawnFlock(x + R(-30, 30), z + R(-30, 30), true);
}
// ---------------- shooting animals ----------------
function lifeHit(o, d, max) {
  let best = null;
  const test = (a, k, cx, cy_, cz, r) => { const px = cx - o.x, py = cy_ - o.y, pz = cz - o.z, t = px * d.x + py * d.y + pz * d.z; if (t < 0 || t > max) return; const dd = px * px + py * py + pz * pz - t * t; if (dd < r * r) { const th = t - Math.sqrt(r * r - dd); if (!best || th < best.t) best = { a, k, t: th }; } };
  for (const H of LIFE.herds) { if (Math.hypot(H.cx - o.x, H.cz - o.z) > max + 30) continue; for (const a of H.list) { if (a.dead) continue; const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw); for (const [hy, r, f] of SPECIES[H.k].hits) test(a, H, a.x + fx * f, a.y + hy, a.z + fz * f, r); } }
  for (const s of LIFE.snakes) if (!s.dead) test(s, 'snake', s.x, s.y + 0.2, s.z, 0.34);
  for (const c of LIFE.buzz) for (const b of c.list) if (!b.dead) test(b, 'buzz', b.m.position.x, b.m.position.y, b.m.position.z, 0.7);
  return best;
}
function killAnimal(hit, dx, dz) {
  const a = hit.a; a.dead = TIME; a.spd = 0; sfx.hit(false);
  if (hit.k === 'buzz') { a.vy = 0; feed('Shot a buzzard out of the sky'); return; }
  if (hit.k === 'snake') { a.m.rotation.z = 1.4; return; }
  a.side = Math.random() < 0.5 ? 1 : -1; scareAt(a.x, a.z, 120);
}
// a dynamite blast kills small animals close by
function lifeBlast(x, z, r) { for (const H of LIFE.herds) for (const a of H.list) if (!a.dead && Math.hypot(a.x - x, a.z - z) < r) { a.dead = TIME; a.side = 1; } for (const s of LIFE.snakes) if (!s.dead && Math.hypot(s.x - x, s.z - z) < r) s.dead = TIME; scareAt(x, z, 220); }

// ---------------- the wildlife each frame ----------------
function updWildlife(dt) {
  const me = viewer(), night = isNight();
  LIFE.spawnT -= dt;
  if (LIFE.spawnT <= 0) {
    LIFE.spawnT = 1.6;
    // herds too far away go back in the pool
    for (const H of [...LIFE.herds]) if (Math.hypot(H.cx - me.x, H.cz - me.z) > (H.ranch ? 820 : 760)) dropHerd(H);
    // ranch cattle and the horses in the corral, while you're near the ranch
    for (const L of LANDMARKS) if (L.k === 'ranch' && Math.hypot(L.x - me.x, L.z - me.z) < 620) {
      if (!LIFE.ranches.has(L.n)) { const [fx, fz] = L.lp(R(-30, 30), 70); let ok = false; for (let i = 0; i < 10 && !ok; i++) { const x = fx + R(-25, 25), z = fz + R(-25, 25); if (!blocked(x, z, 2) && fAt(FD, x, z) > 6) { spawnHerd('cow', x, z, { ranch: L.n }); ok = true; } } LIFE.ranches.set(L.n, 1); }
      if (!LIFE.ranches.has(L.n + ':c') && L.corral) { const c = L.corral, p1 = L.lp(c.lx - c.hw, c.lz - c.hd), p2 = L.lp(c.lx + c.hw, c.lz + c.hd), box = { x0: Math.min(p1[0], p2[0]), x1: Math.max(p1[0], p2[0]), z0: Math.min(p1[1], p2[1]), z1: Math.max(p1[1], p2[1]) }; spawnHerd('horse', (box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2, { ranch: L.n, box, n: 3 }); LIFE.ranches.set(L.n + ':c', 1); }
    }
    // wild herds around you
    const wild = LIFE.herds.filter(H => !H.ranch && Math.hypot(H.cx - me.x, H.cz - me.z) < 700).length;
    if (wild < (night ? 4 : 6)) {
      const w = night ? { coyote: 3, rabbit: 2, deer: 1, horse: 0.5 } : { deer: 3, rabbit: 3, horse: 1.4, coyote: 0.8 };
      let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0), k = 'deer'; for (const [kk, ww] of Object.entries(w)) { r -= ww; if (r <= 0) { k = kk; break; } }
      const back = Math.atan2(me.x - camera.position.x, me.z - camera.position.z);
      for (let i = 0; i < 8; i++) { const a = back + R(-2.2, 2.2), d = R(k === 'rabbit' ? 90 : 220, k === 'rabbit' ? 200 : 420), x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d; if (wildOK(x, z)) { spawnHerd(k, x, z); break; } }
    }
  }
  const px = P.mounted ? HZ.x : P.x, pz = P.mounted ? HZ.z : P.z, playing = state === 'play' || state === 'pause';
  for (const H of LIFE.herds) {
    const sp = SPECIES[H.k], far = Math.hypot(H.cx - camera.position.x, H.cz - camera.position.z) > (H.k === 'rabbit' ? 140 : 320);
    if (playing && H.flee <= 0) { const d = Math.hypot(H.cx - px, H.cz - pz), wary = sp.wary * (P.mounted ? 1.25 : 1) * (P.spd > 5 || Math.abs(HZ.spd) > 8 ? 1.3 : 1); if (d < wary && !H.box) { H.flee = R(4, 7); H.fx = (H.cx - px) / (d || 1); H.fz = (H.cz - pz) / (d || 1); } }
    if (H.flee > 0) H.flee -= dt;
    let sx = 0, sz = 0, n = 0;
    for (const a of H.list) {
      a.m.visible = !far;
      if (a.dead) { // lie down on its side; gone after a while
        if (TIME - a.dead < 1) { const t = Math.min(1, (TIME - a.dead) * 2.5); a.m.rotation.z = (a.side || 1) * t * Math.PI / 2 * 0.95; a.m.position.y = a.y + t * (H.k === 'rabbit' ? 0.05 : H.k === 'cow' ? 0.5 : 0.3); }
        sx += a.x; sz += a.z; n++; continue;
      }
      let want = 0;
      if (H.flee > 0 && !H.box) { const ty = Math.atan2(H.fx, H.fz) + Math.sin(TIME * 0.7 + a.v) * 0.4; a.yaw = angLerp(a.yaw, ty, dt * 4); want = H.k === 'cow' ? sp.run * 0.8 : sp.run; }
      else {
        if (H.box && H.flee > 0) a.wait = 0;
        if (a.wait > 0) { a.wait -= dt; }
        else {
          const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
          if (d < 1.2) { a.wait = R(2, 9); if (H.box) { a.tx = R(H.box.x0 + 1.5, H.box.x1 - 1.5); a.tz = R(H.box.z0 + 1.5, H.box.z1 - 1.5); } else { const rr2 = H.k === 'rabbit' ? 6 : H.k === 'cow' ? 16 : 12; a.tx = H.cx + R(-rr2, rr2); a.tz = H.cz + R(-rr2, rr2); if (H.ranch) { const L = LANDMARKS.find(l => l.n === H.ranch); if (L && Math.hypot(a.tx - L.x, a.tz - L.z) > 110) { a.tx = lerp(a.tx, L.x, 0.3); a.tz = lerp(a.tz, L.z, 0.3); } } } }
          else { a.yaw = angLerp(a.yaw, Math.atan2(dx, dz), dt * 3); want = H.box && H.flee > 0 ? 4 : H.k === 'rabbit' && Math.random() < 0.02 ? 4 : sp.walk; }
        }
      }
      a.spd = lerp(a.spd, want, ease(want > a.spd ? 2.5 : 4, dt));
      if (a.spd > 0.05) {
        const ox = a.x, oz = a.z; a.x += Math.sin(a.yaw) * a.spd * dt; a.z += Math.cos(a.yaw) * a.spd * dt; collide(a, sp.r);
        if (H.box) { a.x = clamp(a.x, H.box.x0 + 0.8, H.box.x1 - 0.8); a.z = clamp(a.z, H.box.z0 + 0.8, H.box.z1 - 0.8); }
        if (Math.hypot(a.x - ox, a.z - oz) < a.spd * dt * 0.3) { a.yaw += R(1, 2.5); a.wait = 0; if (!H.flee) { a.tx = a.x + R(-8, 8); a.tz = a.z + R(-8, 8); } }
        if (townAt(a.x, a.z, 150) >= 0 && !H.box) { a.yaw += Math.PI; a.x = ox; a.z = oz; }
      }
      a.y = hAt(a.x, a.z); sx += a.x; sz += a.z; n++;
      if (far) continue;
      a.m.position.set(a.x, a.y, a.z); a.m.rotation.y = a.yaw;
      if (H.k === 'rabbit') { a.ph = (a.ph || 0) + dt * a.spd * 3; a.m.position.y = a.y + Math.abs(Math.sin(a.ph)) * Math.min(0.35, a.spd * 0.06); }
      else { const [pt, rl] = slopeOf(a.x, a.z, a.yaw); a.m.rotation.x = pt * 0.8; a.m.rotation.z = rl; animHorse(a.m, dt, a.spd * (H.k === 'horse' ? 1 : 1.15)); }
      if (a.spd > 7 && Math.random() < dt * 4) dust(a.x, a.y + 0.2, a.z, 1);
    }
    if (n) { H.cx = sx / n; H.cz = sz / n; }
    // dead animals stay a while for the buzzards
    for (const a of [...H.list]) if (a.dead && TIME - a.dead > 150) { freeModel(H.k, a.m); H.list.splice(H.list.indexOf(a), 1); }
  }
  for (const H of [...LIFE.herds]) if (!H.list.length) dropHerd(H);
  updSnakes(dt, me); updBuzzards(dt, me); updFlocks(dt, me);
}

// ---------------- rattlesnakes coil by the big rocks; they rattle, then strike if you walk right up ----------------
function updSnakes(dt, me) {
  LIFE.snakeT -= dt;
  if (LIFE.snakeT <= 0) {
    LIFE.snakeT = 3;
    for (const s of [...LIFE.snakes]) if (Math.hypot(s.x - me.x, s.z - me.z) > 280) { freeModel('snake', s.m); LIFE.snakes.splice(LIFE.snakes.indexOf(s), 1); }
    if (LIFE.snakes.length < 4) {
      const cell = SCAT[scatCell(me.x + R(-150, 150), me.z + R(-150, 150))], rocks = cell ? cell.rock.filter(r => r.sx > 1.2 && Math.hypot(r.x - me.x, r.z - me.z) > 50 && Math.hypot(r.x - me.x, r.z - me.z) < 200) : [];
      if (rocks.length) { const r = rocks[Math.random() * rocks.length | 0], a = R(0, 6.28), d = Math.max(r.sx, r.sz) + 0.6, x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d; if (townAt(x, z, 180) < 0 && fAt(FD, x, z) > 5) LIFE.snakes.push({ x, z, y: hAt(x, z), m: beastModel('snake', 0), yaw: R(0, 6.28), rattle: 0, strike: 0, dead: 0 }); }
    }
  }
  for (const s of LIFE.snakes) {
    s.m.position.set(s.x, s.y, s.z); s.m.rotation.y = s.yaw; s.m.visible = Math.hypot(s.x - camera.position.x, s.z - camera.position.z) < 150;
    if (s.dead || state !== 'play') continue;
    const d = Math.hypot(P.x - s.x, P.z - s.z), onFoot = !P.mounted && !P.downed;
    if (d < 7 && onFoot) {
      s.yaw = angLerp(s.yaw, Math.atan2(P.x - s.x, P.z - s.z), dt * 3);
      s.rattle -= dt; if (s.rattle <= 0) { s.rattle = 0.9; sfx.rattle(clamp(1 - d / 9, 0.2, 1)); if (!s.warned) { s.warned = 1; toast('Rattlesnake!', 'Back off slow, or shoot it'); } }
      const tl = s.m.userData.tail; if (tl) tl.rotation.z = Math.sin(TIME * 60) * 0.4;
      s.strike -= dt; if (d < 1.7 && s.strike <= 0) { s.strike = 2.5; hurtMe(12, { x: s.x, y: s.y + 0.4, z: s.z }); toast('Snakebite!', 'That rattler got you'); }
    } else if (P.mounted && d < 4 && !s.spooked) { s.spooked = 1; sfx.neigh(); }
  }
}

// ---------------- buzzards circle over the dead ----------------
function updBuzzards(dt, me) {
  // one or two circles: over a fresh body if there is one, otherwise somewhere out in the open
  const bodies = []; for (const e of world.en.values()) if (e.st === 3) bodies.push({ x: e.x, z: e.z }); for (const H of LIFE.herds) for (const a of H.list) if (a.dead) bodies.push({ x: a.x, z: a.z });
  while (LIFE.buzz.length < 2) { const b = bodies.find(p => !LIFE.buzz.some(c => Math.hypot(c.x - p.x, c.z - p.z) < 60)), a = R(0, 6.28), d = R(150, 320); const c = { x: b ? b.x : me.x + Math.sin(a) * d, z: b ? b.z : me.z + Math.cos(a) * d, r: R(14, 26), list: [] }; for (let i = 0, n = 3 + (Math.random() * 3 | 0); i < n; i++) c.list.push({ m: makeBuzzardPooled(), ph: R(0, 6.28), alt: R(38, 62), sp: R(0.28, 0.42) * (Math.random() < 0.5 ? 1 : -1), flap: 0, dead: 0 }); LIFE.buzz.push(c); }
  for (const c of [...LIFE.buzz]) {
    if (Math.hypot(c.x - me.x, c.z - me.z) > 650) { c.list.forEach(b => { b.m.visible = false; BUZZ_POOL.push(b.m); }); LIFE.buzz.splice(LIFE.buzz.indexOf(c), 1); continue; }
    const body = bodies.find(p => Math.hypot(c.x - p.x, c.z - p.z) < 250); if (body) { c.x = lerp(c.x, body.x, ease(0.2, dt)); c.z = lerp(c.z, body.z, ease(0.2, dt)); }
    const gy = hAt(c.x, c.z);
    for (const b of c.list) {
      const m = b.m;
      if (b.dead) { b.vy = (b.vy || 0) - 18 * dt; m.position.y += b.vy * dt; m.rotation.z += dt * 4; const g = hAt(m.position.x, m.position.z); if (m.position.y < g + 0.1) { m.position.y = g + 0.1; b.vy = 0; } continue; }
      b.ph += b.sp * dt; const x = c.x + Math.cos(b.ph) * c.r, z = c.z + Math.sin(b.ph) * c.r, y = gy + b.alt + Math.sin(b.ph * 2) * 2;
      m.position.set(x, y, z); m.rotation.set(0, Math.atan2(-Math.sin(b.ph) * Math.sign(b.sp), Math.cos(b.ph) * Math.sign(b.sp)), -0.35 * Math.sign(b.sp));
      b.flap -= dt; const fl = b.flap > 0 ? Math.sin(TIME * 14) * 0.5 : 0.12; if (b.flap < -6 && Math.random() < 0.01) b.flap = 1.2;
      m.userData.w[0].rotation.z = fl; m.userData.w[1].rotation.z = -fl;
    }
  }
}
const BUZZ_POOL = [];
function makeBuzzardPooled() { const m = BUZZ_POOL.pop() || (() => { const g = makeBuzzard(); scene.add(g); return g; })(); m.visible = true; m.rotation.set(0, 0, 0); return m; }

// ---------------- small birds cross the sky in flocks (and burst up when a gun goes off) ----------------
function spawnFlock(x, z, flush) {
  if (LIFE.flocks.length > 3) return;
  const n = 6 + (Math.random() * 6 | 0), m = new T.InstancedMesh(BIRD_G, VCOL, n); m.frustumCulled = false; scene.add(m);
  const a = R(0, 6.28), f = { m, n, x, z, y: flush ? hAt(x, z) + 2 : hAt(x, z) + R(25, 45), vx: Math.sin(a) * 15, vz: Math.cos(a) * 15, vy: flush ? 6 : 0, t: 0, off: Array.from({ length: n }, () => [R(-5, 5), R(-2, 2), R(-5, 5), R(0, 6)]) };
  LIFE.flocks.push(f);
}
const _bo = new T.Object3D();
function updFlocks(dt, me) {
  LIFE.birdT -= dt; if (LIFE.birdT <= 0) { LIFE.birdT = R(25, 50); const a = R(0, 6.28); spawnFlock(me.x + Math.sin(a) * 200, me.z + Math.cos(a) * 200, false); const f = LIFE.flocks[LIFE.flocks.length - 1]; if (f) { const b = Math.atan2(me.x - f.x, me.z - f.z) + R(-0.5, 0.5); f.vx = Math.sin(b) * 15; f.vz = Math.cos(b) * 15; } }
  for (const f of [...LIFE.flocks]) {
    f.t += dt; f.x += f.vx * dt; f.z += f.vz * dt; f.y += f.vy * dt; f.vy = Math.max(0, f.vy - dt * 1.5);
    for (let i = 0; i < f.n; i++) { const o = f.off[i], fl = Math.sin(TIME * 16 + o[3]); _bo.position.set(f.x + o[0], f.y + o[1] + fl * 0.1, f.z + o[2]); _bo.rotation.set(0, Math.atan2(f.vx, f.vz), 0); _bo.scale.set(1, 1 + fl * 2.5, 1); _bo.updateMatrix(); f.m.setMatrixAt(i, _bo.matrix); }
    f.m.instanceMatrix.needsUpdate = true;
    if (f.t > 40) { scene.remove(f.m); f.m.dispose(); LIFE.flocks.splice(LIFE.flocks.indexOf(f), 1); }
  }
}

// ---------------- dust devils, windmills, chimney smoke ----------------
const DEVIL_M = new T.MeshBasicMaterial({ color: '#d9b48a', transparent: true, opacity: 0.14, depthWrite: false, side: T.DoubleSide, fog: true });
function makeDevil() { const g = new T.Group(); for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.CylinderGeometry(1.2 + i * 1.4, 0.6 + i * 1.2, 7, 10, 1, true), DEVIL_M.clone()); m.position.y = 3.5 + i * 6.6; g.add(m); } scene.add(g); return g; }
function updAmbient(dt) {
  const me = viewer();
  for (const w of WINDMILLS) if (Math.hypot(w.x - camera.position.x, w.z - camera.position.z) < 600) w.m.rotation.z -= w.s * dt;
  for (const s of SMOKES) if (Math.hypot(s[0] - camera.position.x, s[1] - camera.position.z) < 220 && Math.random() < dt * 2.5) puff(s[0], s[2], s[1], { vx: R(0.2, 0.6), vy: R(1, 1.8), vz: R(-0.2, 0.2), life: 3, max: 3, size: 0.6, grow: 1.4, r: 0.32, g: 0.3, b: 0.3, a: 0.35 });
  // two dust devils wander the flats around you
  while (LIFE.devils.length < 2) LIFE.devils.push({ g: makeDevil(), x: 0, z: 0, t: 0, life: 0, vx: 0, vz: 0, h: 0 });
  for (const d of LIFE.devils) {
    d.t += dt;
    if (d.t > d.life || Math.hypot(d.x - me.x, d.z - me.z) > 520) { for (let i = 0; i < 10; i++) { const a = R(0, 6.28), r = R(140, 360), x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r; if (townAt(x, z, 200) < 0 && Math.abs(x) < 1380 && Math.abs(z) < 1380) { d.x = x; d.z = z; break; } } d.t = 0; d.life = R(35, 70); const a = R(0, 6.28), v = R(2, 4.5); d.vx = Math.sin(a) * v; d.vz = Math.cos(a) * v; d.h = R(0.7, 1.2); }
    d.x += d.vx * dt; d.z += d.vz * dt; const fade = Math.min(1, d.t / 4, (d.life - d.t) / 4);
    d.g.position.set(d.x, hAt(d.x, d.z) - 0.5, d.z); d.g.scale.set(d.h, d.h, d.h);
    d.g.children.forEach((m, i) => { m.rotation.y += dt * (3 + i); m.position.x = Math.sin(TIME * 0.9 + i) * 0.8 * i; m.material.opacity = 0.14 * fade * (1 - i * 0.15); });
    if (fade > 0.3 && Math.random() < dt * 10 && Math.hypot(d.x - camera.position.x, d.z - camera.position.z) < 400) puff(d.x + R(-2, 2), hAt(d.x, d.z) + 0.5, d.z + R(-2, 2), { vx: R(-2, 2), vy: R(2, 5), vz: R(-2, 2), life: 2, max: 2, size: 1.2, grow: 2, r: 0.8, g: 0.66, b: 0.5, a: 0.35 });
  }
}

// ---------------- travelers on the roads ----------------
// Each one runs a timetable from the clock: wait at one end of its road, travel, wait at the other end, come back.
// The merchant also stops halfway for a while to trade. Every player works out the same positions, so nothing is sent.
const ROADLEN = ROADS.map(L => { const s = [0]; for (let i = 1; i < L.length; i++) s.push(s[i - 1] + Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z)); return s; });
function roadAt(ri, s) {
  const L = ROADS[ri], S = ROADLEN[ri]; s = clamp(s, 0, S[S.length - 1]); let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
  const a = L[lo], b = L[hi], t = (s - S[lo]) / (S[hi] - S[lo] || 1); return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}
const TRAVELERS = [
  { ty: 'coach', r: 0, v: 9, off: 0 }, { ty: 'wagon', r: 1, v: 3.6, off: 300 }, { ty: 'rider', r: 2, v: 7, off: 120 }, { ty: 'merchant', r: 2, v: 3.4, off: 777 },
  { ty: 'coach', r: 4, v: 9, off: 50 }, { ty: 'wagon', r: 3, v: 3.6, off: 999 }, { ty: 'rider', r: 5, v: 7.5, off: 444 }, { ty: 'merchant', r: 0, v: 3.4, off: 2020 }, { ty: 'rider', r: 1, v: 8, off: 1313 }, { ty: 'wagon', r: 5, v: 3.8, off: 1700 },
];
function travelerAt(tr, now) {
  const S = ROADLEN[tr.r], len = S[S.length - 1], W = 25, mid = tr.ty === 'merchant' ? 70 : 0, mv = len / tr.v, half = W + mv + mid, per = half * 2;
  let u = ((now + tr.off) % per + per) % per, dir = 1; if (u >= half) { u -= half; dir = -1; }
  let s = 0, moving = false, trading = false;
  if (u >= W) { u -= W; const h = mv / 2; if (u < h) { s = u * tr.v; moving = true; } else if (u < h + mid) { s = len / 2; trading = true; } else { s = Math.min(len, (u - mid) * tr.v); moving = s < len; } }
  if (dir < 0) s = len - s;
  const p = roadAt(tr.r, s), yaw = p.yaw + (dir < 0 ? Math.PI : 0), side = 1.9;
  return { x: p.x + Math.cos(yaw) * side, z: p.z - Math.sin(yaw) * side, yaw, moving, trading: trading || (!moving && tr.ty === 'merchant'), spd: moving ? tr.v : 0 };
}
function makeTraveler(tr) {
  const g = new T.Group(); scene.add(g); const u = { horses: [], wheels: [], men: [] };
  const driver = (x, y, z) => { const m = makeMan({ shirt: rpick2(['#d8d0c0', '#8a9aa8', '#a88a6a']), vest: '#3a2a1c', pants: '#4a3a2a', hat: rpick2(['#5a4632', '#3a2a1c', '#8a7a60']), skin: rpick2(SKINS), beard: Math.random() < 0.4 ? '#6a6a6a' : null, gun: null }); m.position.set(x, y, z); g.add(m); u.men.push(m); return m; };
  const wheel = (x, y, z, r) => { const w = new T.Mesh(new T.TorusGeometry(r, 0.07, 4, 12), mat('#3a2416')); w.position.set(x, y, z); w.rotation.y = Math.PI / 2; g.add(w); const hub = cy(0.1, 0.1, 0.2, 6, '#3a2416', x, y, z, g); hub.rotation.z = Math.PI / 2; u.wheels.push(w); };
  const team = (n, col, z0) => { for (let i = 0; i < n; i++) { const h = makeBeast(col === 'ox' ? 'cow' : 'horse', col === 'ox' ? 2 + i : (Math.random() * 6) | 0); h.position.set(n > 1 ? (i ? -0.65 : 0.65) : 0, 0, z0); g.add(h); u.horses.push(h); } bx(0.12, 0.12, 2.4, '#4a3020', 0, 1.0, z0 - 1.6, g); };
  if (tr.ty === 'coach') {
    bx(1.9, 1.7, 3.2, '#5a1e16', 0, 2.05, 0, g); bx(2.0, 0.15, 3.3, '#2a1a12', 0, 2.95, 0, g); bx(1.92, 0.2, 3.22, '#c9a13a', 0, 1.25, 0, g);
    for (const s of [-1, 1]) { bx(0.06, 0.7, 0.9, '#1a1410', s * 0.96, 2.3, 0.6, g); bx(0.06, 0.7, 0.9, '#1a1410', s * 0.96, 2.3, -0.7, g); }
    bx(1.6, 0.5, 1.2, '#6a4a2e', 0, 3.25, -0.6, g); bx(1.2, 0.35, 0.8, '#4a3a2a', 0.1, 3.6, -0.5, g); bx(1.6, 0.25, 1, '#3a2a1c', 0, 2.7, 2.0, g);
    wheel(0.95, 0.72, -1.1, 0.72); wheel(-0.95, 0.72, -1.1, 0.72); wheel(0.95, 0.55, 1.2, 0.55); wheel(-0.95, 0.55, 1.2, 0.55);
    driver(0, 1.85, 2.0); team(2, null, 4.6); u.r = 3;
  } else if (tr.ty === 'wagon' || tr.ty === 'merchant') {
    bx(2, 0.7, 4, tr.ty === 'merchant' ? '#6a3a24' : '#7a5030', 0, 1.2, 0, g); bx(2.2, 0.1, 4.2, '#4a2e1c', 0, 0.85, 0, g);
    wheel(1.1, 0.6, -1.3, 0.55); wheel(-1.1, 0.6, -1.3, 0.55); wheel(1.1, 0.6, 1.3, 0.55); wheel(-1.1, 0.6, 1.3, 0.55);
    if (tr.ty === 'wagon') { const cov = new T.Mesh(new T.CylinderGeometry(1.15, 1.15, 3.6, 10, 1, true, 0, Math.PI), mat('#ece0c8', { side: T.DoubleSide })); cov.rotation.order = 'ZYX'; cov.rotation.set(Math.PI / 2, 0, Math.PI / 2); cov.position.y = 1.55; g.add(cov); }
    else { for (let i = 0; i < 5; i++) bx(2.3, 0.12, 0.84, i % 2 ? '#e8d8b0' : '#a8302a', 0, 2.95, -1.68 + i * 0.84, g); for (const sx of [-1.05, 1.05]) for (const sz of [-1.8, 1.8]) bx(0.1, 1.5, 0.1, '#4a2e1c', sx, 2.2, sz, g); bx(1.7, 0.9, 2.6, '#8a6a42', 0, 2.0, -0.3, g); for (const s of [-1, 1]) { const sg = signMesh('GOODS & TONICS', 2.6, 0.5, { size: 46 }); sg.position.set(s * 1.07, 2.1, -0.3); sg.rotation.y = s * Math.PI / 2; g.add(sg); } }
    bx(1.4, 0.2, 0.6, '#3a2a1c', 0, 1.7, 1.75, g); driver(0, 1.0, 1.8); team(tr.ty === 'merchant' ? 1 : 2, tr.ty === 'wagon' && tr.off % 2 ? 'ox' : null, 4.3); u.r = 3;
  } else { const h = makeBeast('horse', 100 + tr.off % 6); g.add(h); u.horses.push(h); const m = driver(0, 0, 0); u.rider = m; u.r = 1.3; }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.userData = u; return g;
}
const rpick2 = a => a[Math.random() * a.length | 0];
function updTravelers(dt) {
  const now = Date.now() / 1000, me = viewer();
  for (const tr of TRAVELERS) {
    const s = travelerAt(tr, now); tr.s = s; tr.x = s.x; tr.z = s.z;
    const d = Math.hypot(s.x - camera.position.x, s.z - camera.position.z);
    if (d > 560) { if (tr.g) tr.g.visible = false; continue; }
    if (!tr.g) tr.g = makeTraveler(tr);
    const g = tr.g, u = g.userData; g.visible = true;
    // ease toward the timetable so a frame hitch doesn't jerk it
    if (tr.vx == null || Math.hypot(tr.vx - s.x, tr.vz - s.z) > 20) { tr.vx = s.x; tr.vz = s.z; tr.vyaw = s.yaw; }
    tr.vx = lerp(tr.vx, s.x, ease(8, dt)); tr.vz = lerp(tr.vz, s.z, ease(8, dt)); tr.vyaw = angLerp(tr.vyaw, s.yaw, ease(4, dt));
    g.position.set(tr.vx, hAt(tr.vx, tr.vz), tr.vz); g.rotation.order = 'YXZ'; const [pt, rl] = slopeOf(tr.vx, tr.vz, tr.vyaw); g.rotation.set(pt * 0.8, tr.vyaw, rl * 0.6);
    for (const h of u.horses) animHorse(h, dt, s.spd * (tr.ty === 'rider' ? 1 : 1.3));
    for (const w of u.wheels) w.rotation.x += s.spd * dt / 0.6;
    if (u.rider) { seatRider(u.rider, u.horses[0], 0); u.rider.position.set(0, 0.95 + u.horses[0].userData.body.position.y, -0.05); u.rider.rotation.set(0, 0, 0); animMan(u.rider, dt, { spd: 0, mounted: true }); }
    else for (const m of u.men) animMan(m, dt, { spd: 0, mounted: true });
    if (s.spd > 6 && Math.random() < dt * 5) dust(tr.vx, hAt(tr.vx, tr.vz) + 0.2, tr.vz, 1);
    // you can't walk or ride through a coach
    if (state === 'play' && d < 12) { const o = P.mounted ? HZ : P, dx = o.x - tr.vx, dz = o.z - tr.vz, l = Math.hypot(dx, dz), r = u.r + (P.mounted ? 1 : 0.4); if (l < r && l > 0.01) { o.x = tr.vx + dx / l * r; o.z = tr.vz + dz / l * r; } }
  }
}
// E near a merchant who has stopped to trade
function travelerPrompt() {
  if (P.mounted) return '';
  for (const tr of TRAVELERS) if (tr.ty === 'merchant' && tr.s && tr.s.trading && tr.g && Math.hypot(P.x - tr.vx, P.z - tr.vz) < 5.5) { promptAct = () => openShop(nearestTown(tr.vx, tr.vz), 'gen'); return 'E — Trade with the traveling merchant'; }
  return '';
}

// ---------------- random encounters (run by the posse leader) ----------------
// rob: outlaws holding up a stagecoach · amb: outlaws laid up behind rocks by the road · wag: a stranded traveler with a broken wheel
// cmp: drifters at a campfire (friendly, or a setup) · riv: a rival bounty hunter riding for your target
const RIVALS = ['Deacon Slade', 'Cass "Ironside" Marrow', 'Elias Crowe', 'Henrietta Voss', 'Jubal Stark', 'Navarro Reyes'];
function encNear(x, z) { let d = 1e9; for (const p of playerSpots()) d = Math.min(d, Math.hypot(p.x - x, p.z - z)); return d; }
function encSpot(p, onRoad) {
  for (let i = 0; i < 40; i++) {
    let x, z, yaw;
    if (onRoad) { const L = ROADS[Math.random() * ROADS.length | 0], q = L[Math.random() * L.length | 0]; x = q.x; z = q.z; const d = Math.hypot(x - p.x, z - p.z); if (d < 160 || d > 300) continue; const k = L.indexOf(q), q2 = L[Math.min(L.length - 1, k + 1)], q1 = L[Math.max(0, k - 1)]; yaw = Math.atan2(q2.x - q1.x, q2.z - q1.z); x += Math.cos(yaw) * 4; z -= Math.sin(yaw) * 4; }
    else { const a = R(0, 6.28), d = R(150, 260); x = p.x + Math.sin(a) * d; z = p.z + Math.cos(a) * d; yaw = R(0, 6.28); if (fAt(FD, x, z) < 10) continue; }
    if (Math.abs(x) > 1350 || Math.abs(z) > 1350 || townAt(x, z, 260) >= 0 || HIDE.some(o => Math.hypot(x - o.x, z - o.z) < 220) || inLandmark(x, z) || blocked(x, z, 3) || fAt(FT, x, z) < 15) continue;
    if (Math.abs(hAt(x + 4, z) - hAt(x - 4, z)) > 2.5 || Math.abs(hAt(x, z + 4) - hAt(x, z - 4)) > 2.5) continue;
    return { x, z, yaw };
  }
  return null;
}
function simEncounters(dt, tg) {
  const E = world.enc;
  for (const c of [...E.values()]) {
    c.t += dt; const mine = [], alive = []; for (const e of world.en.values()) if (e.enc === c.id) { mine.push(e); if (e.st !== 3 && e.st !== 5 && e.st !== 6) alive.push(e); }
    const nd = encNear(c.x, c.z), fighting = alive.some(e => e.st === 1);
    if (c.ty === 'rob' && c.st === 0 && c.t > 2 && !alive.length) { c.st = 1; c.t = 0; hostEv({ t: 'enr', i: c.id, ty: 'rob' }); }
    if (c.ty === 'amb' && c.st === 0) { if (nd < 40 || fighting) { c.st = 1; c.t = 0; for (const e of alive) { e.amb = 0; e.st = 1; e.alert = 1; e.crouch = false; } hostEv({ t: 'ms', m: 'Ambush!', s: 'Outlaws were laying for you behind the rocks' }); } }
    if (c.ty === 'amb' && c.st === 1 && !alive.length && c.t > 2) { c.st = 2; c.t = 0; }
    if (c.ty === 'riv') {
      const rv = alive[0], a = world.act;
      if (c.st === 0 && !rv && c.t > 2) { c.st = 1; c.t = 0; hostEv({ t: 'enr', i: c.id, ty: 'riv', nm: c.nm }); }
      else if (c.st === 0 && (!a || a.id !== c.bid)) { c.st = 2; c.t = 0; if (rv) { rv.home = { x: rv.x + R(-400, 400), z: rv.z + R(-400, 400) }; rv.riv = 0; } }
      else if (c.st === 0 && rv && rv.st === 0) {
        const o = HIDE[c.hid], tgt = world.en.get(a.tid);
        if (Math.hypot(rv.x - o.x, rv.z - o.z) < 80 && (!tgt || (!tgt.carrier && tgt.st !== 6))) { c.steal = (c.steal || 0) + dt; if (c.steal > 45) { // he got there first
          if (tgt) world.en.delete(tgt.id); world.act = null; world.en.delete(rv.id); c.st = 2; c.t = 0; hostEv({ t: 'enr', i: c.id, ty: 'rst', nm: c.nm, tn: a.nm }); } }
      }
    }
    const keep = c.ty === 'riv' ? c.st === 0 || c.t < 30 : (c.st === 0 ? nd < 700 && c.t < 600 : c.t < 50) || fighting;
    if (!keep) { for (const e of mine) if (!e.carrier) world.en.delete(e.id); E.delete(c.id); }
  }
  world.encT = (world.encT == null ? 45 : world.encT) - dt;
  if (world.encT > 0) return; world.encT = R(70, 140);
  const out = tg.filter(p => townAt(p.x, p.z, 280) < 0 && !HIDE.some(o => Math.hypot(p.x - o.x, p.z - o.z) < 260));
  if (!out.length || E.size >= 2) return;
  const p = pick(out), a = world.act, canRiv = a && !a.dead && !Array.from(E.values()).some(c => c.ty === 'riv') && world.en.get(a.tid) && Math.random() < 0.45;
  const ty = canRiv ? 'riv' : pick(['rob', 'amb', 'wag', 'cmp']), id = ++world.eid;
  if (ty === 'riv') {
    const o = HIDE[a.hid], ang = Math.atan2(p.x - o.x, p.z - o.z) + R(-1, 1); let x = o.x + Math.sin(ang) * 330, z = o.z + Math.cos(ang) * 330; x = clamp(x, -1350, 1350); z = clamp(z, -1350, 1350);
    const c = { id, ty, x, z, yaw: 0, st: 0, t: 0, nm: pick(RIVALS), hid: a.hid, bid: a.id }; E.set(id, c);
    c.eid = spawn(1, x, z, { enc: id, riv: 1, name: c.nm, home: { x: o.x + R(-12, 12), z: o.z + R(-12, 12) }, mx: 160, hp: 160 }).id;
    hostEv({ t: 'ms', m: 'A rival bounty hunter', s: `${c.nm} is riding for ${a.nm} too · beat them to ${o.n}` }); return;
  }
  const s = encSpot(p, ty !== 'cmp'); if (!s) return;
  const c = { id, ty, x: s.x, z: s.z, yaw: s.yaw, st: 0, t: 0 }; E.set(id, c);
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw), pg = ++world.pg;
  if (ty === 'rob') { for (let i = 0; i < 4; i++) { const a2 = i / 4 * 6.28 + 0.4, d = R(5, 8); spawn(i === 3 ? 1 : 0, s.x + Math.sin(a2) * d, s.z + Math.cos(a2) * d, { enc: id, pg, hold: 1 }); } }
  if (ty === 'amb') { for (let i = 0; i < 4; i++) { const side = i % 2 ? 1 : -1, along = (i - 1.5) * 7; spawn(0, s.x + rx * side * R(14, 22) + fx * along, s.z + rz * side * R(14, 22) + fz * along, { enc: id, pg, amb: 1, crouch: true }); } }
}
// what the drifters say when they're friendly: a tip about the nearest occupied hideout or your bounty
function drifterTip() {
  const a = world.act; if (a && HIDE[a.hid]) return `They say ${a.nm} has been seen around ${HIDE[a.hid].n}. Watch the ridges`;
  let best = null, bd = 1e9; HIDE.forEach((o, i) => { if (world.hide[i] && world.hide[i].st === 2) return; const d = Math.hypot(o.x - P.x, o.z - P.z); if (d < bd) { bd = d; best = o; } });
  return best ? `Word is there's a gang holed up at ${best.n}` : 'Quiet out here lately';
}
function lifeEv(from, ev, mine, fromHost, toMe) {
  switch (ev.t) {
    case 'efx': if (isHost()) { const c = world.enc.get(+ev.i), p = posOf(from); if (c && c.ty === 'wag' && c.st === 0 && p && Math.hypot(p.x - c.x, p.z - c.z) < 7) { c.st = 1; c.t = 0; hostEv({ t: 'enr', i: c.id, ty: 'wag', by: from }); } } break;
    case 'ecp': if (isHost()) {
      const c = world.enc.get(+ev.i), p = posOf(from); if (!c || c.ty !== 'cmp' || c.st !== 0 || !p || Math.hypot(p.x - c.x, p.z - c.z) > 8) break;
      if (Math.random() < 0.3) { c.st = 3; c.t = 0; const pg = ++world.pg; for (let i = 0; i < 3; i++) { const a = i / 3 * 6.28 + 0.5; spawn(0, c.x + Math.sin(a) * 2.4, c.z + Math.cos(a) * 2.4, { enc: c.id, pg, st: 1, alert: 1 }); } hostEv({ t: 'enr', i: c.id, ty: 'cmp', o: 1, by: from }); }
      else { c.st = 1; c.t = 0; hostEv({ t: 'enr', i: c.id, ty: 'cmp', o: 0, by: from, tip: drifterTip() }); }
    } break;
    case 'enr': if (fromHost) {
      const c = world.enc.get(+ev.i); if (c && !isHost()) { c.st = ev.ty === 'cmp' && ev.o ? 3 : 1; c.t = 0; }
      const near = c ? Math.hypot(P.x - c.x, P.z - c.z) < 260 : false;
      if (ev.ty === 'rob' && near) { addMoney(60); save.honor = clamp(save.honor + 5, 0, 100); persist(); banner('Stagecoach saved', 'The passengers press $60 into your hand · honor +5'); sfx.coin(); }
      if (ev.ty === 'wag') { if (ev.by === Net.me) { addMoney(35); save.honor = clamp(save.honor + 4, 0, 100); persist(); toast('Wheel\'s back on', 'The traveler pays you $35 · honor +4'); sfx.coin(); } else if (near) feed(`${nameOf(ev.by)} fixed a stranded wagon`); }
      if (ev.ty === 'cmp') { if (+ev.o) { if (near) toast('It\'s a setup!', 'The drifters went for their guns'); } else if (ev.by === Net.me) { P.hp = 100; if (Math.random() < 0.5) { save.tonics++; persist(); } toast('Coffee and beans by the fire', clean2(String(ev.tip || ''), 80)); sfx.drink(); } }
      if (ev.ty === 'riv') { feed(`The rival bounty hunter ${clean2(ev.nm || '', 30)} is down`); }
      if (ev.ty === 'rst') banner('Beaten to it', `${clean2(ev.nm || 'A rival', 30)} brought in ${clean2(ev.tn || 'your target', 30)} · the bounty's gone`);
    } break;
  }
}
// client side of encounters: the props (coach, broken wagon, campfire and drifters) and the E prompts
const ENCV = new Map();
function makeEncVis(c) {
  const g = new T.Group(); scene.add(g); g.position.set(c.x, hAt(c.x, c.z), c.z); g.rotation.y = c.yaw; const u = { men: [] };
  const man = (x, z, o = {}) => { const m = makeMan({ shirt: rpick2(['#c9a0a0', '#9ab0c9', '#d8c8a0', '#8a9aa8']), vest: o.dress ? null : '#3a2a1c', pants: '#4a3a2a', hat: rpick2(['#5a4632', '#3a2a1c', '#8a7a60']), skin: rpick2(SKINS), dress: o.dress ? '#5a3a4a' : null, bonnet: o.dress, gun: null }); m.position.set(x, 0, z); m.rotation.y = o.yaw || 0; g.add(m); u.men.push(m); return m; };
  if (c.ty === 'rob') {
    bx(1.9, 1.7, 3.2, '#5a1e16', 0, 2.05, 0, g); bx(2.0, 0.15, 3.3, '#2a1a12', 0, 2.95, 0, g); bx(1.92, 0.2, 3.22, '#c9a13a', 0, 1.25, 0, g); bx(1.6, 0.5, 1.2, '#6a4a2e', 0, 3.25, -0.6, g);
    for (const [x, y, z, r] of [[0.95, 0.72, -1.1, 0.72], [-0.95, 0.72, -1.1, 0.72], [0.95, 0.55, 1.2, 0.55], [-0.95, 0.55, 1.2, 0.55]]) { const w = new T.Mesh(new T.TorusGeometry(r, 0.07, 4, 12), mat('#3a2416')); w.position.set(x, y, z); w.rotation.y = Math.PI / 2; g.add(w); }
    for (const s of [-0.65, 0.65]) { const h = makeBeast('horse', (Math.random() * 6) | 0); h.position.set(s, 0, 4.6); g.add(h); }
    u.hands = [man(2.2, 0.5, { yaw: 1.4 }), man(2.4, -1, { yaw: 1.6, dress: true })]; u.cs = bx(1, 0.6, 0.7, '#3a2a1c', 2.6, 0.3, 1.2, g);
  } else if (c.ty === 'wag') {
    const w = wagonModel(g, true); man(2.4, 1.2, { yaw: 1.2 }); u.wave = u.men[0]; const h = makeBeast('horse', 3); h.position.set(-2.5, 0, 3); h.rotation.y = 0.4; g.add(h); u.tag = tagSprite('Stranded traveler', '#ffe7a8'); u.tag.position.set(2.4, 2.6, 1.2); g.add(u.tag);
  } else if (c.ty === 'cmp') {
    for (let i = 0; i < 3; i++) { const l = bx(0.25, 0.25, 1.6, '#3a2416', 0, 0.15, 0, g); l.rotation.y = i * 1.05; }
    u.f = new T.Mesh(new T.ConeGeometry(0.55, 1.4, 6), FIRE_M[0]); u.f.position.y = 0.75; g.add(u.f); u.f2 = new T.Mesh(new T.ConeGeometry(0.3, 0.9, 5), FIRE_M[1]); u.f2.position.y = 0.6; g.add(u.f2);
    cy(0.14, 0.16, 0.3, 8, '#4a4a4e', 0.5, 0.25, 0.3, g);
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.28 + 0.5, m = man(Math.sin(a) * 2.4, Math.cos(a) * 2.4, { yaw: a + Math.PI }); m.position.y = -0.45; u.sit = true; bx(0.7, 0.18, 1.9, '#6a4a3a', Math.sin(a) * 3.6, 0.09, Math.cos(a) * 3.6, g).rotation.y = a; }
    u.tag = tagSprite('Drifters', '#ffe7a8'); u.tag.position.set(0, 3, 0); g.add(u.tag);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.userData = u; return g;
}
function wagonModel(g, broken) {
  bx(2, 0.7, 4, '#7a5030', 0, 1.2, 0, g); bx(2.2, 0.1, 4.2, '#4a2e1c', 0, 0.85, 0, g);
  for (const [a, b] of [[-1.1, -1.3], [1.1, -1.3], [-1.1, 1.3], [1.1, 1.3]]) { const w = new T.Mesh(new T.TorusGeometry(0.55, 0.08, 4, 10), mat('#3a2416')); if (broken && a > 0 && b > 0) { w.position.set(a + 0.9, 0.1, b + 0.5); w.rotation.x = Math.PI / 2; } else { w.position.set(a, 0.6, b); w.rotation.y = Math.PI / 2; } g.add(w); }
  const cov = new T.Mesh(new T.CylinderGeometry(1.15, 1.15, 3.6, 10, 1, true, 0, Math.PI), mat('#ece0c8', { side: T.DoubleSide })); cov.rotation.order = 'ZYX'; cov.rotation.set(Math.PI / 2, 0, Math.PI / 2); cov.position.y = 1.55; g.add(cov);
  if (broken) g.children.slice(-6).forEach(m => { if (m.position.y > 0.5) m.position.y -= 0.15; });
}
let fixT = 0;
function updEncounters(dt) {
  for (const [id, g] of ENCV) if (!world.enc.has(id)) { scene.remove(g); ENCV.delete(id); }
  for (const c of world.enc.values()) {
    if (c.ty === 'amb' || c.ty === 'riv') continue;
    let g = ENCV.get(c.id); if (!g) { g = makeEncVis(c); ENCV.set(c.id, g); }
    const u = g.userData, near = Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < 600; g.visible = near; if (!near) continue;
    if (c.ty === 'rob' && u.hands) u.hands.forEach((m, i) => { const mu = m.userData; animMan(m, dt, { spd: 0 }); if (c.st === 0) { mu.aR.rotation.set(-3, 0, 0.2); mu.aL.rotation.set(-3, 0, -0.2); } });
    if (c.ty === 'wag' && u.wave) { animMan(u.wave, dt, { spd: 0 }); if (c.st === 0) u.wave.userData.aR.rotation.set(-2.6 + Math.sin(TIME * 6) * 0.4, 0, 0.4); if (u.tag) u.tag.visible = c.st === 0; }
    if (c.ty === 'cmp') { for (const m of u.men) { animMan(m, dt, { spd: 0, mounted: true }); m.visible = c.st !== 3; } const s = 0.8 + Math.sin(TIME * 13) * 0.2; u.f.scale.set(1, s, 1); u.f2.scale.set(1, s * 1.1, 1); if (u.tag) u.tag.visible = c.st === 0; }
    if (c.st >= 1 && (c.ty === 'rob' || c.ty === 'wag')) { c.leave = (c.leave || 0) + dt; if (c.leave > 4) { g.position.x += Math.sin(c.yaw) * 4 * dt; g.position.z += Math.cos(c.yaw) * 4 * dt; g.position.y = hAt(g.position.x, g.position.z); } }
    // first time you come close, say what's going on
    if (!c.seen && state === 'play' && Math.hypot(c.x - P.x, c.z - P.z) < 150) { c.seen = 1; if (c.st === 0) toast(...({ rob: ['Up ahead: a stagecoach robbery', 'Outlaws are holding up the coach · drive them off'], wag: ['Someone is waving you down', 'A traveler with a broken wagon wheel'], cmp: ['Smoke from a campfire', 'Drifters camped by the trail · press E to share their fire'] })[c.ty]); }
  }
  // hold E at the broken wagon to fix the wheel
  const w = encPromptTarget('wag'); if (w && K.KeyE && !P.mounted) { fixT += dt; if (fixT > 2.4) { fixT = 0; emitEv({ t: 'efx', i: w.id }); } } else fixT = 0;
}
function encPromptTarget(ty) { for (const c of world.enc.values()) if (c.ty === ty && c.st === 0 && Math.hypot(P.x - c.x, P.z - c.z) < 5.5) return c; return null; }
function encPrompt() {
  if (P.mounted) return '';
  const w = encPromptTarget('wag'); if (w) return `Hold E — fix the wagon wheel${fixT > 0 ? ' ' + '▮'.repeat(Math.ceil(fixT / 2.4 * 4)) : ''}`;
  const c = encPromptTarget('cmp'); if (c) { promptAct = () => emitEv({ t: 'ecp', i: c.id }); return 'E — Share the drifters\' fire'; }
  return '';
}
function packEnc() { const out = []; for (const c of world.enc.values()) out.push(c.id, c.ty, r1(c.x), r1(c.z), r2(c.yaw), c.st, c.eid || 0, c.nm || ''); return out; }
function rivalName(id) { for (const c of world.enc.values()) if (c.ty === 'riv' && c.eid === id && c.st === 0) return c.nm; return null; }
function applyEnc(a) {
  if (!Array.isArray(a)) return; const seen = new Set();
  for (let i = 0; i + 7 < a.length; i += 8) { const id = +a[i], ty = String(a[i + 1]).slice(0, 3); if (!['rob', 'amb', 'wag', 'cmp', 'riv'].includes(ty)) continue; seen.add(id); let c = world.enc.get(id); if (!c) { c = { id, ty, x: +a[i + 2], z: +a[i + 3], yaw: +a[i + 4], st: 0, t: 0 }; world.enc.set(id, c); } c.st = +a[i + 5] || 0; c.eid = +a[i + 6] || 0; c.nm = clean2(String(a[i + 7] || ''), 30); }
  for (const id of [...world.enc.keys()]) if (!seen.has(id)) world.enc.delete(id);
}
function updLife(dt) { updWildlife(dt); updAmbient(dt); updTravelers(dt); updEncounters(dt); }
