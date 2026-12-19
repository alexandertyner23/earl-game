// Shooting hoops: pick up a ball (off a rack or the floor), hold the shoot button to fill the shot meter,
// release in the green window. Balls are simulated with real collisions against the rim, the backboard,
// the post, the floor and the walls, so a miss can never pass through the glass.
//
// Whether a shot goes in is decided at release from the timing and the distance. The shot is then aimed
// to produce that result (a swish, a roll in, a bank, or one of many kinds of misses) with a little noise,
// and the physics plays it out. A light guide near the rim keeps a planned make from rattling out and a
// planned miss from sneaking in, so the odds you see are the odds you get.
import * as THREE from 'three';

const R = .12, G = 9.8, STEP = 1 / 240, RIM_R = .23;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (w) => { let t = 0; for (const k in w) t += w[k]; let r = Math.random() * t; for (const k in w) { r -= w[k]; if (r <= 0) return k; } return Object.keys(w)[0]; };

const ballMat = new THREE.MeshStandardMaterial({ color: '#d0652b', roughness: .8 }), seamMat = new THREE.MeshStandardMaterial({ color: '#1b1410', roughness: .9 });
function ballMesh() {
  const b = new THREE.Mesh(new THREE.SphereGeometry(R, 16, 12), ballMat); b.castShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R + .001, .004, 4, 24), seamMat); b.add(ring);
  const r2 = ring.clone(); r2.rotation.y = Math.PI / 2; b.add(r2); const r3 = ring.clone(); r3.rotation.x = Math.PI / 2; b.add(r3);
  return b;
}

// the kinds of shots. a = aim offset toward the shooter (+ = short), b = sideways, dy = aim height above the rim, arc = extra arc
const MAKES = {
  swish: () => ({ a: rnd(-.03, .03), b: rnd(-.03, .03), arc: rnd(.15, .35) }), // high arc, dead centre: nothing but net
  backIn: () => ({ a: -rnd(.07, .12), b: rnd(-.03, .03), arc: rnd(0, .15) }),     // kisses the back rim and drops
  frontRoll: () => ({ a: rnd(.06, .12), b: rnd(-.04, .04), arc: rnd(-.1, .15) }), // catches the front rim and rolls in
  sideIn: () => ({ a: rnd(-.03, .03), b: (Math.random() < .5 ? -1 : 1) * rnd(.07, .12), arc: rnd(0, .2) }),
  bank: () => ({ bank: true, b: rnd(-.04, .04), dy: rnd(.22, .34) }),
};
const MISSES = {
  frontRim: () => ({ a: rnd(.2, .27), b: rnd(-.05, .05) }),        // short, off the front of the rim
  flat: () => ({ a: rnd(.19, .25), b: rnd(-.04, .04), arc: -.55 }), // flat shot, clanks the front rim
  airShort: () => ({ a: rnd(.55, 1.1), b: rnd(-.2, .2), arc: -.2 }), // airball, short
  backRim: () => ({ a: -rnd(.27, .33), b: rnd(-.06, .06), dy: rnd(0, .06) }),        // long, off the back rim
  glassLong: () => ({ a: -rnd(.38, .5), b: rnd(-.25, .25), dy: rnd(.3, .55) }), // way long, off the glass
  leftRim: () => ({ a: rnd(-.04, .04), b: -rnd(.19, .25) }),
  rightRim: () => ({ a: rnd(-.04, .04), b: rnd(.19, .25) }),
  inOut: () => ({ a: -rnd(.02, .07), b: (Math.random() < .5 ? -1 : 1) * rnd(.14, .18) }), // around the rim and out
  glassSide: () => ({ a: -rnd(.4, .48), b: (Math.random() < .5 ? -1 : 1) * rnd(.45, .7), dy: rnd(.2, .4) }), // off the side of the glass
  airWide: () => ({ a: rnd(-.2, .3), b: (Math.random() < .5 ? -1 : 1) * rnd(.42, .65) }), // airball, wide
};
const SHORT = ['frontRim', 'flat', 'airShort'], LONG = ['backRim', 'glassLong', 'glassSide'];

export function createHoops(api) {
  // api: { scene, areas, player, S, audio, toast, mode(), canShoot(), camera, onShot? }
  const hoops = {};
  for (const A of Object.values(api.areas)) if (A.hoops) hoops[A.id] = A.hoops.map(h => {
    const o = A.offset, f = new THREE.Vector3(h.f[0], 0, h.f[1]).normalize();
    return { A, rim: new THREE.Vector3(h.rim[0] + o.x, h.rim[1], h.rim[2] + o.z), f, l: new THREE.Vector3(f.z, 0, -f.x),
      board: new THREE.Vector3(h.board[0] + o.x, h.board[1], h.board[2] + o.z), bw: h.bw, bh: h.bh, bt: h.bt,
      pole: h.pole && { x: h.pole[0] + o.x, z: h.pole[1] + o.z, r: h.pole[2], top: h.pole[3] }, net: h.net, wob: 0 };
  });
  const balls = [];           // free balls in the world (world coordinates)
  let held = null;            // the ball in Bailey's hands
  let charge = null;          // { t, hoop, dist, win } while the shoot button is down
  let shotPose = 0, dribbleT = 0, lastBounce = 0, feedbackT = 0, poseOwned = false;
  const stats = () => (api.S.hoops = api.S.hoops || { att: 0, made: 0, greens: 0, streak: 0 });

  /* ---------- the meter (DOM) ---------- */
  const meter = document.createElement('div'); meter.id = 'shotMeter';
  meter.innerHTML = '<div class="track"><div class="win"></div><div class="fill"></div><div class="mark"></div></div>';
  const fb = document.createElement('div'); fb.id = 'shotFb';
  const css = document.createElement('style');
  css.textContent = `#shotMeter{position:fixed;z-index:6;pointer-events:none;opacity:0;transition:opacity .15s;transform:translate(-50%,-100%)}
#shotMeter .track{position:relative;width:16px;height:120px;border-radius:9px;background:rgba(10,14,18,.72);border:2px solid rgba(242,240,231,.85);overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,.45)}
#shotMeter .fill{position:absolute;left:0;right:0;bottom:0;height:0;background:linear-gradient(#fff,#d8d5cc)}
#shotMeter .win{position:absolute;left:0;right:0;background:#2fd36b;opacity:.9;z-index:1;mix-blend-mode:normal}
#shotMeter .mark{position:absolute;left:-2px;right:-2px;height:3px;background:#fff;z-index:2;display:none}
#shotMeter.green .fill{background:#2fd36b}#shotMeter.miss .fill{background:#d9d4c8}
#shotFb{position:fixed;z-index:6;pointer-events:none;opacity:0;transform:translate(-50%,-100%);font:800 18px Oswald,Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#f2f0e7;text-shadow:0 2px 6px rgba(0,0,0,.8);white-space:nowrap;text-align:center;transition:opacity .25s}
#shotFb.green{color:#36e27a;font-size:26px}#shotFb small{display:block;font:600 12px Inter,sans-serif;letter-spacing:0;text-transform:none;color:#d8d5cc}`;
  document.head.append(css); document.body.append(meter, fb);
  const v2 = new THREE.Vector3();
  function screenAt(p) { v2.copy(p).project(api.camera); return [(v2.x + 1) / 2 * innerWidth, (1 - v2.y) / 2 * innerHeight, v2.z < 1]; }

  /* ---------- balls ---------- */
  function addBall(area, pos, vel = null, src = null) {
    const b = { mesh: ballMesh(), p: pos.clone(), v: vel ? vel.clone() : new THREE.Vector3(), area, rest: !vel, age: 0, src, plan: null, hoop: null, made: false, rimHit: false, floorHits: 0 };
    b.mesh.position.copy(b.p); api.scene.add(b.mesh); balls.push(b);
    const inArea = balls.filter(x => x.area === area && x !== b);
    if (inArea.length > 14) { const old = inArea.find(x => x.rest && !x.tag) || inArea[0]; remove(old); }
    return b;
  }
  function remove(b) { const i = balls.indexOf(b); if (i >= 0) balls.splice(i, 1); b.mesh.parent?.remove(b.mesh); if (b.src) b.src.visible = true; }
  // the outside court starts with a ball on the floor
  for (const A of Object.values(api.areas)) for (const [x, z] of A.hoopBalls || []) addBall(A.id, new THREE.Vector3(x + A.offset.x, R, z + A.offset.z));

  /* ---------- physics ---------- */
  // colliders bucketed in a 2 m grid per area, so a ball only checks the walls around it
  const grids = {};
  function near(id, x, z) {
    let g = grids[id];
    if (!g) { g = grids[id] = new Map(); for (const c of api.areas[id].colliders) { if ((c.maxX - c.minX) * (c.maxZ - c.minZ) > 40000) continue;
      for (let i = Math.floor((c.minX - .2) / 2); i <= Math.floor((c.maxX + .2) / 2); i++) for (let j = Math.floor((c.minZ - .2) / 2); j <= Math.floor((c.maxZ + .2) / 2); j++) { const k = i * 100003 + j; let l = g.get(k); if (!l) g.set(k, l = []); l.push(c); } } }
    return g.get(Math.floor(x / 2) * 100003 + Math.floor(z / 2)) || NONE;
  }
  const NONE = [];
  const tmp = new THREE.Vector3(), nrm = new THREE.Vector3();
  function bounce(b, n, e, fr) { const vn = b.v.dot(n); if (vn >= 0) return 0; b.v.addScaledVector(n, -(1 + e) * vn); tmp.copy(n).multiplyScalar(b.v.dot(n)); const vt = b.v.clone().sub(tmp).multiplyScalar(fr); b.v.copy(tmp).add(vt); return -vn; }
  function step(b, dt, quiet) {
    b.v.y -= G * dt;
    const H = b.hoop;
    if (H && b.plan) guide(b, H, dt);
    const prevY = b.p.y;
    b.p.addScaledVector(b.v, dt);
    for (const h of hoops[b.area] || []) {
      // rim: a ring of radius RIM_R; push the ball off the nearest point on the ring
      const dx = b.p.x - h.rim.x, dz = b.p.z - h.rim.z, hl = Math.hypot(dx, dz) || 1e-6;
      const qx = h.rim.x + dx / hl * RIM_R, qz = h.rim.z + dz / hl * RIM_R;
      nrm.set(b.p.x - qx, b.p.y - h.rim.y, b.p.z - qz); let d = nrm.length();
      if (d < R + .018) { nrm.divideScalar(d || 1); b.p.set(qx, h.rim.y, qz).addScaledVector(nrm, R + .018); const hit = bounce(b, nrm, .5, .82); if (hit > .4) { b.rimHit = true; if (!quiet) sfx('rim', hit); } }
      // backboard: a thin box facing f
      tmp.copy(b.p).sub(h.board); let lx = tmp.dot(h.l), ly = tmp.y, lz = tmp.dot(h.f);
      const cx = clamp(lx, -h.bw, h.bw), cy = clamp(ly, -h.bh, h.bh), cz = clamp(lz, -h.bt, h.bt);
      const ex = lx - cx, ey = ly - cy, ez = lz - cz; d = Math.hypot(ex, ey, ez);
      if (d < R) {
        if (d < 1e-6) { nrm.copy(h.f).multiplyScalar(lz >= 0 ? 1 : -1); lz = (lz >= 0 ? 1 : -1) * (h.bt + R); b.p.copy(h.board).addScaledVector(h.l, lx).setY(h.board.y + ly).addScaledVector(h.f, lz); }
        else { nrm.copy(h.l).multiplyScalar(ex / d).add(tmp.set(0, ey / d, 0)).addScaledVector(h.f, ez / d); b.p.addScaledVector(nrm, R - d); }
        const hit = bounce(b, nrm, .62, .85); if (hit > .4) { b.board = true; if (!quiet) sfx('board', hit); }
      }
      // post
      if (h.pole && b.p.y < h.pole.top + R) { const px = b.p.x - h.pole.x, pz = b.p.z - h.pole.z, pd = Math.hypot(px, pz); if (pd < h.pole.r + R) { nrm.set(px / pd, 0, pz / pd); b.p.x = h.pole.x + nrm.x * (h.pole.r + R); b.p.z = h.pole.z + nrm.z * (h.pole.r + R); bounce(b, nrm, .5, .9); } }
      // through the hoop: crossing the rim plane going down, inside the ring
      if (!b.made && prevY > h.rim.y && b.p.y <= h.rim.y && Math.hypot(b.p.x - h.rim.x, b.p.z - h.rim.z) < RIM_R - .03) { b.made = h; if (!quiet) madeIt(b, h); }
      // the net slows the ball as it drops through
      if (b.made === h && b.p.y < h.rim.y && b.p.y > h.rim.y - .5) { const k = Math.min(1, 7 * dt); b.v.x *= 1 - k; b.v.z *= 1 - k; if (b.v.y < -2.6) b.v.y += (-2.6 - b.v.y) * k;
        const rr = RIM_R - .06 - (h.rim.y - b.p.y) * .12, ox = b.p.x - h.rim.x, oz = b.p.z - h.rim.z, od = Math.hypot(ox, oz); if (od > rr) { b.p.x = h.rim.x + ox / od * rr; b.p.z = h.rim.z + oz / od * rr; } }
    }
    // walls and furniture (the game's box colliders), then the floor
    for (const c of near(b.area, b.p.x, b.p.z)) {
      if (b.p.y - R > c.top || b.p.y + R < c.bottom) continue;
      const cx = clamp(b.p.x, c.minX, c.maxX), cy = clamp(b.p.y, c.bottom, c.top), cz = clamp(b.p.z, c.minZ, c.maxZ);
      const ex = b.p.x - cx, ey = b.p.y - cy, ez = b.p.z - cz, d = Math.hypot(ex, ey, ez);
      if (d >= R) continue;
      if (d < 1e-6) { b.p.y = c.top + R; nrm.set(0, 1, 0); } else { nrm.set(ex / d, ey / d, ez / d); b.p.addScaledVector(nrm, R - d); }
      const hit = bounce(b, nrm, .6, .85); if (hit > 1 && !quiet) sfx('bounce', hit * .6);
    }
    if (b.p.y < R) { b.p.y = R; if (b.v.y < 0) { const hit = -b.v.y; b.v.y = hit > .5 ? hit * .74 : 0; b.v.x *= .9; b.v.z *= .9; if (hit > .5) { b.floorHits++; if (!quiet) sfx('bounce', hit); } } }
    if (b.p.y <= R + .002 && Math.abs(b.v.y) < .05) { const k = Math.min(1, 1.1 * dt); b.v.x *= 1 - k; b.v.z *= 1 - k; }
    const bd = api.areas[b.area].bounds; if (bd) { if (b.p.x < bd.minX || b.p.x > bd.maxX) { b.p.x = clamp(b.p.x, bd.minX, bd.maxX); b.v.x *= -.6; } if (b.p.z < bd.minZ || b.p.z > bd.maxZ) { b.p.z = clamp(b.p.z, bd.minZ, bd.maxZ); b.v.z *= -.6; } }
    b.age += dt;
  }
  // near the rim: keep a planned make on line and a planned miss out of the cylinder
  function guide(b, H, dt) {
    const v0x = b.v.x, v0z = b.v.z;
    guide0(b, H, dt);
    b.guideDV = (b.guideDV || 0) + Math.hypot(b.v.x - v0x, b.v.z - v0z);
  }
  function guide0(b, H, dt) {
    const dx = H.rim.x - b.p.x, dz = H.rim.z - b.p.z, hd = Math.hypot(dx, dz), up = b.p.y - H.rim.y;
    if (b.plan === 'make' && !b.made && hd < .9 && up > -.05 && up < 1.3 && b.v.y < .5) {
      if (b.rimHit || b.board) { const k = 14 * dt; b.v.x += (dx * 9 - b.v.x) * k; b.v.z += (dz * 9 - b.v.z) * k; } // after a touch: settle it in
      else if (up < .35) { const k = 2.5 * dt; b.v.x += dx * 9 * k; b.v.z += dz * 9 * k; }
    }
    if (b.plan === 'miss' && !b.made && hd < RIM_R + .02 && up > -.02 && up < 1.6 && b.v.y < 0) { const s = (up < .4 ? 45 : 14) * dt; b.v.x -= dx / (hd || 1) * s; b.v.z -= dz / (hd || 1) * s; }
  }
  function sfx(kind, v) {
    const a = api.audio; if (!a.ctx) return; const now = performance.now();
    if (kind === 'bounce') { if (now - lastBounce < 60) return; lastBounce = now; a.sfx('hoopBounce', { v: clamp(v / 6, .15, 1) }); }
    else a.sfx(kind === 'rim' ? 'rim' : 'board', { v: clamp(v / 8, .2, 1) });
  }
  function madeIt(b, h) {
    h.wob = 1; api.audio.sfx('swish', { v: b.rimHit || b.board ? .6 : 1 });
    if (b.mine) { const st = stats(); st.made++; st.streak = (st.streak || 0) + 1; say(b.green ? 'GREEN' : b.rimHit ? (b.board ? 'Bank. Bucket.' : 'Rolled in') : b.board ? 'Off the glass' : 'Swish', b.green, `${st.made} / ${st.att}${st.streak > 2 ? ' · ' + st.streak + ' in a row' : ''}`); }
    api.onMake?.(b);
  }

  /* ---------- shooting ---------- */
  function nearestHoop(from, fwd) {
    let best = null, bs = 1e9;
    for (const h of hoops[api.S.area] || []) { const dx = h.rim.x - from.x, dz = h.rim.z - from.z, d = Math.hypot(dx, dz); if (d > 16) continue; const facing = fwd ? (dx * fwd.x + dz * fwd.z) / (d || 1) : 1; const s = d - facing * 3; if (s < bs) { bs = s; best = h; } }
    return best;
  }
  // the green window: narrower the farther out you are and when you're moving
  function windowFor(dist, moving) { let w = dist < 1.8 ? .09 : dist < 4 ? .065 : dist < 6.75 ? .05 : dist < 9 ? .038 : .022; if (moving) w *= .7; return { c: .84, w }; }
  function baseChance(dist) { return dist < 1.8 ? .88 : dist < 4 ? .62 : dist < 6.75 ? .5 : dist < 9 ? .38 : dist < 12 ? .14 : .04; }

  // launch a ball at a hoop with a planned result. from: release point. style: a key of MAKES or MISSES.
  function solve(from, target, apex) {
    const H = Math.max(apex, from.y + .15, target.y + .15), vy = Math.sqrt(2 * G * (H - from.y)), t = vy / G + Math.sqrt(2 * (H - target.y) / G);
    return new THREE.Vector3((target.x - from.x) / t, vy, (target.z - from.z) / t);
  }
  function aimFor(h, from, style) {
    const sp = MAKES[style] ? MAKES[style]() : MISSES[style]();
    const s = new THREE.Vector3(from.x - h.rim.x, 0, from.z - h.rim.z), dist = s.length(); s.divideScalar(dist || 1);
    const l = new THREE.Vector3(s.z, 0, -s.x);
    let target = h.rim.clone();
    if (sp.bank) { // aim at the rim's mirror image behind the glass, a little high
      const face = h.board.clone().addScaledVector(h.f, h.bt), off = h.rim.clone().sub(face).dot(h.f);
      target = h.rim.clone().addScaledVector(h.f, -2 * off * .82).addScaledVector(l, sp.b || 0); target.y += sp.dy;
    } else { target.addScaledVector(s, sp.a || 0).addScaledVector(l, sp.b || 0); target.y += sp.dy || 0; }
    const apex = Math.max(from.y, target.y) + .7 + dist * .15 + (sp.arc || 0) + rnd(-.06, .06);
    return { v: solve(from, target, apex), dist };
  }
  // Each candidate aim is flown ahead in the same physics (it's deterministic), and the first one that does what the
  // plan says is used, so makes and misses play out naturally. Only if none works does the light guide step in.
  function launch({ area, from, hoop, plan, style, mine = false, tag = null, green = false, src = null }) {
    const b = addBall(area, from, new THREE.Vector3(), src);
    b.rest = false; b.hoop = hoop; b.mine = mine; b.tag = tag; b.green = green; b.style = style; b.plan = null;
    let v = null, natural = !plan;
    for (let i = 0; i < 16 && !natural; i++) {
      v = aimFor(hoop, from, i < 10 ? style : plan === 'make' ? (i % 2 ? 'swish' : 'backIn') : ['frontRim', 'leftRim', 'rightRim'][i % 3]).v;
      const r = sim({ ...b, v, p: from.clone(), made: false, rimHit: false, board: false, floorHits: 0 }, 4);
      if (r.made === (plan === 'make') && !r.behind) natural = true;
    }
    if (!v) v = aimFor(hoop, from, style).v;
    b.v.copy(v); b.p.copy(from); b.plan = natural ? null : plan; // the guide is only a fallback now
    b.planned = plan;
    return b;
  }
  // run a copy of a ball forward to find where it comes down to a catchable height (for the rebound drill's landing ring)
  function predict(b, catchY = 1.3, maxT = 4) {
    const c = { ...b, p: b.p.clone(), v: b.v.clone(), made: b.made, rimHit: b.rimHit, floorHits: 0 };
    let t = 0, peaked = false;
    while (t < maxT) { step(c, STEP, true); t += STEP; if (c.v.y < 0) peaked = true; if (peaked && t > .5 && c.p.y < catchY && c.v.y < 0 && (c.rimHit || c.board || c.made || c.p.y < 2)) return { p: c.p.clone(), t }; if (c.floorHits) return { p: c.p.clone(), t }; }
    return { p: c.p.clone(), t };
  }
  function chooseStyle(make, dist, grade, h, from) {
    if (make) {
      if (grade === 'green') return dist < 1.8 ? (Math.random() < .5 ? 'bank' : 'swish') : 'swish';
      const ang = Math.abs(Math.atan2(new THREE.Vector3(from.x - h.rim.x, 0, from.z - h.rim.z).normalize().dot(h.l), 1)); // how far off straight-on
      const w = { swish: 55, backIn: 14, frontRoll: 11, sideIn: 9, bank: dist < 5 ? (ang > .35 ? 20 : 6) : 2 };
      return pick(w);
    }
    const w = { frontRim: 14, flat: 6, airShort: 3, backRim: 14, glassLong: 6, leftRim: 10, rightRim: 10, inOut: 12, glassSide: 4, airWide: 2 };
    if (/early/i.test(grade)) for (const k of SHORT) w[k] *= 2.6;
    if (/late/i.test(grade)) for (const k of LONG) w[k] *= 2.6;
    if (/very/i.test(grade)) { w.airShort *= 3; w.airWide *= 3; w.glassLong *= 1.5; }
    if (dist > 9) { w.airShort *= 2; w.airWide *= 1.5; }
    if (dist < 1.8) { w.airShort = 0; w.airWide = 0; w.flat = 0; w.glassSide *= .3; }
    return pick(w);
  }

  function press(down) {
    if (!held) return false;
    if (down && !charge) {
      const P = api.player.pos, fwd = new THREE.Vector3(Math.sin(api.player.yaw), 0, Math.cos(api.player.yaw));
      const h = nearestHoop(P, fwd); const dist = h ? Math.hypot(h.rim.x - P.x, h.rim.z - P.z) : 0;
      const moving = Math.hypot(api.player.vel.x, api.player.vel.z) > 1.2;
      charge = { t: 0, hoop: h, dist, win: windowFor(dist, moving), moving, T: dist < 1.8 ? .62 : .9 };
      const el = meter.querySelector('.win'); el.style.bottom = (charge.win.c - charge.win.w) * 100 + '%'; el.style.height = charge.win.w * 200 + '%';
      meter.classList.remove('green', 'miss'); meter.querySelector('.mark').style.display = 'none'; meter.style.opacity = 1;
      if (h) api.player.yaw = Math.atan2(h.rim.x - P.x, h.rim.z - P.z);
      return true;
    }
    if (!down && charge) { release(); return true; }
    return !!charge;
  }
  function release() {
    const c = charge; charge = null; if (!held) return;
    const m = c.t / c.T, err = m - c.win.c, ae = Math.abs(err);
    let grade = ae <= c.win.w ? 'green' : ae <= c.win.w * 2.2 ? (err < 0 ? 'Slightly Early' : 'Slightly Late') : ae <= .22 ? (err < 0 ? 'Early' : 'Late') : (err < 0 ? 'Very Early' : 'Very Late');
    const mk = meter.querySelector('.mark'); mk.style.display = 'block'; mk.style.bottom = clamp(m, 0, 1) * 100 + '%'; meter.classList.add(grade === 'green' ? 'green' : 'miss');
    setTimeout(() => { if (!charge) meter.style.opacity = 0; }, 700);
    const P = api.player.pos, fwd = new THREE.Vector3(Math.sin(api.player.yaw), 0, Math.cos(api.player.yaw));
    const from = P.clone().addScaledVector(fwd, .3); from.y += c.dist < 1.8 ? 2.45 : 2.25;
    if (api.player.ground) { api.player.vy = c.dist < 1.8 ? 4.2 : 3.1; api.player.ground = false; }
    shotPose = .55; api.audio.sfx('select');
    const h = c.hoop, st = stats(); st.att++;
    const src = held.src; mine(held); held = null;
    if (!h) { const b = addBall(api.S.area, from, fwd.clone().multiplyScalar(5).setY(4.5), src); b.mine = true; say('No hoop in range', false); return; }
    const p = grade === 'green' ? 1 : baseChance(c.dist) * clamp(1 - (ae - c.win.w) / .3, 0, 1) * (c.moving ? .8 : 1);
    const make = Math.random() < p;
    if (grade === 'green') st.greens++;
    if (!make) st.streak = 0;
    const style = chooseStyle(make, c.dist, grade, h, from);
    launch({ area: api.S.area, from, hoop: h, plan: make ? 'make' : 'miss', style, mine: true, green: grade === 'green', src });
    say(grade === 'green' ? 'Excellent release' : grade, grade === 'green', grade === 'green' ? '' : `${Math.round(p * 100)}% shot · ${c.dist.toFixed(1)} m`);
    api.onShot?.({ grade, make, style, dist: c.dist });
  }
  function mine(h) { h.mesh.parent?.remove(h.mesh); }
  function say(text, green, sub = '') { fb.className = green ? 'green' : ''; fb.innerHTML = ''; fb.append(text); if (sub) { const s = document.createElement('small'); s.textContent = sub; fb.append(s); } fb.style.opacity = 1; feedbackT = 1.6; }

  /* ---------- picking up and putting back ---------- */
  function take(src, worldPos) {
    held = { mesh: ballMesh(), src }; api.scene.add(held.mesh); held.mesh.position.copy(worldPos); if (src) src.visible = false; api.audio.sfx('select');
  }
  function rackOf(A) { return A.ballRacks || []; }
  function focusItems() {
    if (!api.canShoot()) return [];
    const out = [], A = api.areas[api.S.area], P = api.player.pos;
    for (const r of rackOf(A)) {
      const c = r.getWorldPosition(new THREE.Vector3()); if (Math.abs(c.y - P.y) > 1.5) continue;
      const ax = new THREE.Vector3(1, 0, 0).applyQuaternion(r.getWorldQuaternion(new THREE.Quaternion())); ax.y = 0; ax.normalize();
      const w = c.clone().addScaledVector(ax, clamp((P.x - c.x) * ax.x + (P.z - c.z) * ax.z, -.67, .67)); // nearest point along the rack
      const left = r.userData.balls.filter(b => b.visible);
      if (!held && left.length) out.push({ x: w.x, z: w.z, range: 1.7, label: `Take a ball (${left.length} on the rack)`, act: () => { const b = left[left.length - 1]; take(b, b.getWorldPosition(new THREE.Vector3())); } });
      if (held && left.length < 15) out.push({ x: w.x, z: w.z, range: 1.7, label: 'Put the ball back on the rack', act: () => { const slot = r.userData.balls.find(b => !b.visible); mine(held); held = null; slot.visible = true; api.audio.sfx('ui'); } });
    }
    if (!held) for (const b of balls) if (b.area === api.S.area && !b.tag && b.p.y < 1.6 && b.v.length() < 4) out.push({ x: b.p.x, z: b.p.z, range: 1.4, label: 'Pick up the ball', act: () => { const src = b.src; b.src = null; remove(b); take(src, b.p); } });
    return out;
  }

  /* ---------- per frame ---------- */
  let acc = 0;
  function update(dt) {
    const mode = api.mode(), playing = mode === 'play';
    for (const b of balls) b.mesh.visible = b.area === api.S.area && mode !== 'cine' && mode !== 'pool';
    if (held) held.mesh.visible = playing || mode === 'talk' || mode === 'map';
    if (mode === 'cine' || mode === 'pool') { if (charge) { charge = null; meter.style.opacity = 0; } return; }
    // physics at a fixed rate
    acc = Math.min(acc + dt, .1);
    while (acc >= STEP) { acc -= STEP; for (const b of balls) if (!b.rest && b.area === api.S.area) { step(b, STEP); if (b.p.y <= R + .003 && b.v.lengthSq() < .0025) { b.rest = true; b.v.set(0, 0, 0); } } }
    for (const b of balls) { if (!b.rest) { b.mesh.position.copy(b.p); b.mesh.rotation.x += b.v.z * dt * 4; b.mesh.rotation.z -= b.v.x * dt * 4; } }
    // catch your own rebound out of the air, or scoop up a ball rolling past
    if (!held && playing && api.canShoot()) {
      const P = api.player.pos;
      for (const b of balls) if (b.area === api.S.area && !b.tag && !b.rest && b.age > .7) { const dx = b.p.x - P.x, dz = b.p.z - P.z, dy = b.p.y - (P.y + 1.15); if (Math.hypot(dx, dz) < .6 && Math.abs(dy) < .8) { const src = b.src; b.src = null; remove(b); take(src, b.p); api.audio.sfx('hoopBounce', { v: .3 }); break; } }
    }
    // nets sway after a make
    for (const list of Object.values(hoops)) for (const h of list) if (h.net && (h.wob > 0 || h.net.userData.dirty)) {
      h.wob = Math.max(0, h.wob - dt * 1.4); const k = h.wob, pos = h.net.geometry.attributes.position, base = h.net.userData.base, len = h.net.userData.len;
      for (let i = 0; i < pos.count; i++) { const y = base[i * 3 + 1], d = -y / len; const pinch = 1 - k * .35 * Math.sin(d * Math.PI) * (.6 + .4 * Math.sin(performance.now() / 60)); pos.array[i * 3] = base[i * 3] * pinch; pos.array[i * 3 + 2] = base[i * 3 + 2] * pinch; pos.array[i * 3 + 1] = y * (1 + k * .28 * Math.sin(k * 9)); }
      pos.needsUpdate = true; h.net.userData.dirty = k > 0;
    }
    // the ball in Bailey's hands
    const pl = api.player, per = pl.person, fwd = v2.set(Math.sin(pl.yaw), 0, Math.cos(pl.yaw)), side = new THREE.Vector3(-fwd.z, 0, fwd.x);
    if (held) {
      const speed = Math.hypot(pl.vel.x, pl.vel.z), hp = held.mesh.position;
      if (charge) { charge.t += dt; const m = Math.min(1, charge.t / charge.T); hp.copy(pl.pos).addScaledVector(fwd, .22 - m * .08); hp.y = pl.pos.y + 1.1 + m * 1.05; if (charge.t > charge.T * 1.18) release(); }
      else if (speed > .6 && pl.ground) { dribbleT += dt * (5 + speed * .9); const ph = Math.abs(Math.sin(dribbleT)); hp.copy(pl.pos).addScaledVector(fwd, .34).addScaledVector(side, -.26); hp.y = pl.pos.y + R + ph * .82; if (ph < .12 && performance.now() - lastBounce > 180) { lastBounce = performance.now(); api.audio.sfx('hoopBounce', { v: .28 }); } }
      else { hp.copy(pl.pos).addScaledVector(fwd, .3); hp.y = pl.pos.y + 1.05; }
      if (held) held.mesh.rotation.y += dt * 2;
    }
    // pose
    if (shotPose > 0) shotPose -= dt;
    const want = shotPose > 0 ? 'shoot' : charge ? 'shootSet' : held ? (Math.hypot(pl.vel.x, pl.vel.z) > .6 ? 'dribble' : 'ballHold') : null;
    if (want) { per.pose = want; per.dribbleT = dribbleT; poseOwned = true; } else if (poseOwned) { per.pose = null; poseOwned = false; }
    // meter and feedback follow Bailey on screen
    if (charge) { meter.querySelector('.fill').style.height = clamp(charge.t / charge.T, 0, 1) * 100 + '%'; }
    const head = new THREE.Vector3(pl.pos.x, pl.pos.y + 2.1, pl.pos.z); const [sx, sy, on] = screenAt(head);
    meter.style.left = sx + 54 + 'px'; meter.style.top = sy + 40 + 'px'; if (!on) meter.style.opacity = 0;
    fb.style.left = sx + 'px'; fb.style.top = sy - 18 + 'px';
    if (feedbackT > 0) { feedbackT -= dt; if (feedbackT <= 0) fb.style.opacity = 0; }
  }
  function cancel() { if (charge) { charge = null; meter.style.opacity = 0; } }
  function dropHeld() { if (held) { const src = held.src; mine(held); held = null; if (src) src.visible = true; } }

  // testing aid: run a ball to rest without drawing; reports whether it went in and whether it ever got behind the glass
  function sim(b, T = 8) { const c = { ...b, p: b.p.clone(), v: b.v.clone(), guideDV: 0 }; let t = 0, behind = false; const H = b.hoop;
    let pz = null; while (t < T) { step(c, STEP, true); t += STEP; if (H) { tmp.copy(c.p).sub(H.board); const lx = tmp.dot(H.l), lz = tmp.dot(H.f); if (pz != null && pz > 0 && lz < 0 && Math.abs(lx) < H.bw && Math.abs(c.p.y - H.board.y) < H.bh) behind = true; pz = lz; } if (c.p.y <= R + .003 && c.v.lengthSq() < .0025) break; }
    return { made: !!c.made, behind, rim: c.rimHit, board: !!c.board, dv: c.guideDV || 0, end: [+c.p.x.toFixed(2), +c.p.z.toFixed(2)] }; }
  // testing aids: set the meter fill, hand Bailey a ball
  // hand Bailey a ball (src: the rack slot it came from); clear a court of loose balls back onto the racks
  const give = (src = null) => { if (!held) { take(src, api.player.pos.clone().setY(api.player.pos.y + 1.1)); } };
  const clearArea = (id) => { for (const b of balls.slice()) if (b.area === id && !b.tag) remove(b); if (held && api.S.area === id) dropHeld(); };
  const _charge = (f) => { if (charge) charge.t = f * charge.T; }, _give = () => { if (!held) take(null, api.player.pos.clone()); };
  return { give, clearArea, _charge, _give, sim, STYLES: { make: Object.keys(MAKES), miss: Object.keys(MISSES) }, update, press, focusItems, launch, predict, remove, hoopsIn: (id) => hoops[id] || [], holding: () => !!held, charging: () => !!charge, cancel, dropHeld, balls, stats };
}
