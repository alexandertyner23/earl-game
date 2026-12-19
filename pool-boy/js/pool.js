// Pool: regulation 9-foot tables, ball physics and eight-ball played under the
// World Pool-Billiard Association (WPA) rules, with an AI opponent.
//
// Physics frame: x along the table (head string at -x, foot spot at +x), y across, z up.
// Three.js frame for a table: X = x, Y = up, Z = -y.
import * as THREE from 'three';

export const R = 0.028575;              // ball radius (2 1/4 in ball)
export const L = 2.54, W = 1.27;        // playing surface between cushion noses (9 ft table)
export const SURF = 0.8;                // bed height
const G = 9.81, MU_SLIDE = 0.2, MU_ROLL = 0.016, SPIN_DECAY = 9, E_BALL = 0.94, E_RAIL = 0.72;
const HEAD_X = -L / 4, FOOT_X = L / 4;  // head string and foot spot
const CORNER_JAW = 0.082, SIDE_JAW = 0.066;
const COLORS = { 1: '#f2c21b', 2: '#1d4fb8', 3: '#d42a26', 4: '#5b2d8e', 5: '#ef7a1a', 6: '#1f8a4c', 7: '#7a1f2b', 8: '#111214' };
const you = (p) => p.name === 'You';
const kind = (n) => n === 0 ? 'cue' : n === 8 ? 'eight' : n < 8 ? 'solids' : 'stripes';

/* ------------------------------------------------------------------ visuals */
const texCache = {};
function ballTexture(n) {
  if (texCache[n]) return texCache[n];
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  const col = COLORS[n > 8 ? n - 8 : n] || '#f4f1e6';
  if (n === 0) { g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#c8342b'; for (const [x, y] of [[128, 128], [384, 128], [256, 40], [0, 128]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); } }
  else {
    g.fillStyle = n > 8 ? '#f4f1e6' : col; g.fillRect(0, 0, 512, 256);
    if (n > 8) { g.fillStyle = col; g.fillRect(0, 70, 512, 116); }
    for (const x of [128, 384]) {
      g.fillStyle = '#f4f1e6'; g.beginPath(); g.ellipse(x, 128, 34, 40, 0, 0, 7); g.fill();
      g.fillStyle = '#111214'; g.font = '700 46px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), x, 131);
      if (n === 6 || n === 9) { g.fillRect(x - 12, 156, 24, 4); }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache[n] = t; return t;
}
const ballGeo = new THREE.SphereGeometry(R, 32, 20);
export function makeBallMesh(n) {
  const m = new THREE.Mesh(ballGeo, new THREE.MeshPhysicalMaterial({ map: ballTexture(n), roughness: .38, clearcoat: .35, clearcoatRoughness: .35, specularIntensity: .45 }));
  m.castShadow = true; return m;
}
// pockets in the physics frame: centre of the hole, and the capture radius
export const POCKETS = [
  { id: 'fl', name: 'far left corner', x: L / 2 + .016, y: W / 2 + .016, r: .074 },
  { id: 'fr', name: 'far right corner', x: L / 2 + .016, y: -W / 2 - .016, r: .074 },
  { id: 'nl', name: 'near left corner', x: -L / 2 - .016, y: W / 2 + .016, r: .074 },
  { id: 'nr', name: 'near right corner', x: -L / 2 - .016, y: -W / 2 - .016, r: .074 },
  { id: 'ls', name: 'left side', x: 0, y: W / 2 + .046, r: .074 },
  { id: 'rs', name: 'right side', x: 0, y: -W / 2 - .046, r: .074 },
];
// cushions: polygons (nose start, nose end, back end, back start); the nose and both jaw facings collide
function cushionPolys() {
  const out = [], d = .05;
  const longRail = (sy, x0, x1, f0, f1) => [[x0, sy * W / 2], [x1, sy * W / 2], [x1 + f1[0], sy * (W / 2 + f1[1])], [x0 + f0[0], sy * (W / 2 + f0[1])]];
  const cf = .05, sf = [.016, d];
  for (const sy of [1, -1]) {
    out.push(longRail(sy, -L / 2 + CORNER_JAW, -SIDE_JAW, [-cf, d], [sf[0], d]));
    out.push(longRail(sy, SIDE_JAW, L / 2 - CORNER_JAW, [-sf[0], d], [cf, d]));
  }
  for (const sx of [1, -1]) out.push([[sx * L / 2, -W / 2 + CORNER_JAW], [sx * L / 2, W / 2 - CORNER_JAW], [sx * (L / 2 + d), W / 2 - CORNER_JAW + cf], [sx * (L / 2 + d), -W / 2 + CORNER_JAW - cf]]);
  return out;
}
const POLYS = cushionPolys();
const SEGS = POLYS.flatMap(p => [[p[3], p[0]], [p[0], p[1]], [p[1], p[2]]]);

export function makeTable({ cloth = '#0f4a30' } = {}) {
  const g = new THREE.Group();
  const toV = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
  const clothMat = new THREE.MeshStandardMaterial({ color: cloth, roughness: 1 });
  const wood = new THREE.MeshStandardMaterial({ color: '#4a2c19', roughness: .45, metalness: .05 });
  const leather = new THREE.MeshStandardMaterial({ color: '#141210', roughness: .6 });
  // slate with six pocket holes
  const sh = new THREE.Shape(); const ex = .07;
  sh.moveTo(-L / 2 - ex, -W / 2 - ex); sh.lineTo(L / 2 + ex, -W / 2 - ex); sh.lineTo(L / 2 + ex, W / 2 + ex); sh.lineTo(-L / 2 - ex, W / 2 + ex); sh.closePath();
  for (const p of POCKETS) { const h = new THREE.Path(); h.absarc(p.x, p.y, p.id.endsWith('s') ? .066 : .062, 0, Math.PI * 2, true); sh.holes.push(h); }
  const bed = new THREE.Mesh(new THREE.ShapeGeometry(sh, 24), clothMat); bed.rotation.x = -Math.PI / 2; bed.position.y = SURF; bed.receiveShadow = true; g.add(bed);
  // head string and foot spot marks
  const spot = new THREE.Mesh(new THREE.CircleGeometry(.012, 16), new THREE.MeshBasicMaterial({ color: '#d9e7dc' })); spot.rotation.x = -Math.PI / 2; spot.position.copy(toV(FOOT_X, 0, SURF + .001)); g.add(spot);
  // cushions
  for (const poly of POLYS) {
    const s = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: .042, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, clothMat); m.position.y = SURF; m.castShadow = true; m.receiveShadow = true; g.add(m);
  }
  // wooden rails between the pockets, with diamond sights
  const RT = .13, RH = .05, top = SURF + .042;
  const rail = (x0, x1, y0, y1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0), RH, Math.abs(y1 - y0)), wood); m.position.copy(toV((x0 + x1) / 2, (y0 + y1) / 2, top - RH / 2 + .008)); m.castShadow = true; g.add(m); };
  const o = .05;
  for (const sy of [1, -1]) { rail(-L / 2 + .085, -.085, sy * (W / 2 + o), sy * (W / 2 + o + RT)); rail(.085, L / 2 - .085, sy * (W / 2 + o), sy * (W / 2 + o + RT)); }
  for (const sx of [1, -1]) rail(sx * (L / 2 + o), sx * (L / 2 + o + RT), -W / 2 + .085, W / 2 - .085);
  // pocket covers: leather pieces that wrap each pocket opening and meet the rails, with a dark liner below
  const coverTop = top + .003, CR = .068, xi = L / 2 + o, yi = W / 2 + o, xo = xi + RT, yo = yi + RT;
  const arc = (cx, cy, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, k) => { const a = a0 + (a1 - a0) * k / n; return [cx + Math.cos(a) * CR, cy + Math.sin(a) * CR]; });
  const coverMesh = (pts, sx, sy) => {
    const sh2 = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * sx, y * sy)));
    const geo = new THREE.ExtrudeGeometry(sh2, { depth: RH, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, leather); m.position.y = coverTop - RH; m.castShadow = true; g.add(m);
  };
  { // corner (built for the +x,+y corner, mirrored to the other three)
    const cx = L / 2 + .016, cy = W / 2 + .016, dyi = Math.sqrt(CR * CR - (xi - cx) ** 2), dxi = Math.sqrt(CR * CR - (yi - cy) ** 2);
    const a1 = Math.atan2(yi - cy, -dxi), a2 = Math.atan2(-dyi, xi - cx);
    const pts = [[xi, W / 2 - .085], [xo, W / 2 - .085], [xo, yo], [L / 2 - .085, yo], [L / 2 - .085, yi], ...arc(cx, cy, a1, a2), [xi, cy - dyi]];
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) coverMesh(pts, sx, sy);
  }
  { // side pockets
    const cy = W / 2 + .046, a = Math.asin((yi - cy) / CR);
    // the arc runs over the outside of the table, from the left edge of the opening to the right
    const side = [[-.085, yi], ...arc(0, cy, Math.PI - a, a), [.085, yi], [.085, yo], [-.085, yo]];
    for (const sy of [1, -1]) coverMesh(side, 1, sy);
  }
  const linerMat = new THREE.MeshStandardMaterial({ color: '#0b0a09', roughness: 1, side: THREE.DoubleSide });
  for (const p of POCKETS) {
    const corner = !p.id.endsWith('s'), r = corner ? .062 : .066;
    const liner = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .85, .16, 24, 1, true), linerMat); liner.position.copy(toV(p.x, p.y, SURF - .08)); g.add(liner);
    const net = new THREE.Mesh(new THREE.CircleGeometry(r + .004, 24), new THREE.MeshBasicMaterial({ color: '#050505' })); net.rotation.x = -Math.PI / 2; net.position.copy(toV(p.x, p.y, SURF - .012)); g.add(net); // sits just under the slate so the table body never shows through
  }
  const pearl = new THREE.MeshStandardMaterial({ color: '#efe6cf', roughness: .3 });
  const dia = (x, y) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .003, 4), pearl); m.position.copy(toV(x, y, top + .009)); g.add(m); };
  for (const k of [1, 2, 3]) for (const s of [1, -1]) for (const sy of [1, -1]) dia(s * k * L / 8, sy * (W / 2 + o + RT / 2));
  for (const k of [-1, 0, 1]) for (const sx of [1, -1]) dia(sx * (L / 2 + o + RT / 2), k * W / 4);
  // body and legs
  const body = new THREE.Mesh(new THREE.BoxGeometry(L + .32, .2, W + .32), wood); body.position.y = SURF - .12; body.castShadow = true; g.add(body);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(L + .2, .22, W + .2), wood); apron.position.y = SURF - .3; g.add(apron);
  for (const [x, y] of [[1.1, .5], [-1.1, .5], [1.1, -.5], [-1.1, -.5], [0, .5], [0, -.5]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.16, SURF - .3, .16), wood); l.position.copy(toV(x, y, (SURF - .3) / 2)); l.castShadow = true; g.add(l); }
  g.userData.surface = SURF;
  return g;
}

/* ------------------------------------------------------------------ physics */
function newBall(n, x, y) { return { n, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, on: true, sink: 0, pocket: null }; }
export function rackBalls() {
  // WPA eight-ball rack: apex on the foot spot, the 8 in the centre of the third row,
  // one solid and one stripe on the two back corners, the rest at random
  const pos = []; const dx = 2 * R * Math.cos(Math.PI / 6) + .0004;
  for (let row = 0; row < 5; row++) for (let j = 0; j <= row; j++) pos.push([FOOT_X + row * dx, (j - row / 2) * (2 * R + .0004), row, j]);
  const solids = [1, 2, 3, 4, 5, 6, 7], stripes = [9, 10, 11, 12, 13, 14, 15];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
  shuffle(solids); shuffle(stripes);
  const corners = Math.random() < .5 ? [solids.pop(), stripes.pop()] : [stripes.pop(), solids.pop()];
  const rest = shuffle([...solids, ...stripes]);
  const balls = [newBall(0, HEAD_X - .12, 0)];
  for (const [x, y, row, j] of pos) {
    let n;
    if (row === 2 && j === 1) n = 8; else if (row === 4 && j === 0) n = corners[0]; else if (row === 4 && j === 4) n = corners[1]; else n = rest.pop();
    balls.push(newBall(n, x, y));
  }
  return balls;
}
const segDist = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy))); const cx = a[0] + dx * t, cy = a[1] + dy * t; return [Math.hypot(px - cx, py - cy), cx, cy]; };

export class Sim {
  constructor(balls) { this.balls = balls; this.events = []; this.t = 0; }
  moving() { return this.balls.some(b => b.on && (Math.hypot(b.vx, b.vy) > 2e-3 || Math.hypot(b.vx - R * b.wy, b.vy + R * b.wx) > 2e-3)); }
  step(dt) {
    const bs = this.balls;
    for (const b of bs) {
      if (!b.on) continue;
      const ux = b.vx - R * b.wy, uy = b.vy + R * b.wx, us = Math.hypot(ux, uy);
      if (us > 2e-3) { // sliding: friction at the contact point moves the ball towards rolling
        const fx = -MU_SLIDE * G * ux / us, fy = -MU_SLIDE * G * uy / us;
        b.vx += fx * dt; b.vy += fy * dt; b.wx += 2.5 * fy / R * dt; b.wy -= 2.5 * fx / R * dt;
        const nux = b.vx - R * b.wy, nuy = b.vy + R * b.wx;
        if (nux * ux + nuy * uy < 0) { b.wy = b.vx / R; b.wx = -b.vy / R; }
      } else { // rolling
        const s = Math.hypot(b.vx, b.vy), ns = Math.max(0, s - MU_ROLL * G * dt);
        if (s > 0) { b.vx *= ns / s; b.vy *= ns / s; } b.wy = b.vx / R; b.wx = -b.vy / R;
      }
      b.wz -= Math.sign(b.wz) * Math.min(Math.abs(b.wz), SPIN_DECAY * dt);
      b.x += b.vx * dt; b.y += b.vy * dt;
    }
    // ball against ball
    for (let i = 0; i < bs.length; i++) {
      const a = bs[i]; if (!a.on) continue;
      for (let j = i + 1; j < bs.length; j++) {
        const b = bs[j]; if (!b.on) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy; if (d2 >= 4 * R * R) continue;
        const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        const over = 2 * R - d; a.x -= nx * over / 2; a.y -= ny * over / 2; b.x += nx * over / 2; b.y += ny * over / 2;
        if (rel <= 0) continue;
        const jn = (1 + E_BALL) / 2 * rel;
        a.vx -= jn * nx; a.vy -= jn * ny; b.vx += jn * nx; b.vy += jn * ny;
        this.events.push({ type: 'ball', a: a.n, b: b.n, v: rel });
      }
    }
    // cushions and jaws
    for (const b of bs) {
      if (!b.on) continue;
      for (const [p, q] of SEGS) {
        const [d, cx, cy] = segDist(b.x, b.y, p, q); if (d >= R) continue;
        const nx = (b.x - cx) / (d || 1e-6), ny = (b.y - cy) / (d || 1e-6), vn = b.vx * nx + b.vy * ny;
        b.x += nx * (R - d); b.y += ny * (R - d);
        if (vn >= 0) continue;
        b.vx -= (1 + E_RAIL) * vn * nx; b.vy -= (1 + E_RAIL) * vn * ny;
        // running or reverse side spin changes the rebound angle a little
        const tx = -ny, ty = nx; const k = .18 * b.wz * R; b.vx += tx * k; b.vy += ty * k; b.wz *= .6;
        this.events.push({ type: 'rail', a: b.n, v: -vn });
      }
      // pockets
      for (const pk of POCKETS) {
        if (Math.hypot(b.x - pk.x, b.y - pk.y) < pk.r) { b.on = false; b.pocket = pk.id; b.vx = b.vy = b.wx = b.wy = b.wz = 0; this.events.push({ type: 'pocket', a: b.n, pocket: pk.id }); break; }
      }
      if (b.on && (Math.abs(b.x) > L / 2 + .12 || Math.abs(b.y) > W / 2 + .12)) { b.on = false; b.pocket = 'off'; this.events.push({ type: 'pocket', a: b.n, pocket: 'off' }); }
    }
    this.t += dt;
  }
}
// strike the cue ball: speed in m/s, aim angle, tip offset (side, height) as fractions of the radius
export function strike(cue, speed, ang, side, height) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  cue.vx = speed * dx; cue.vy = speed * dy;
  const spin = 2.5 * speed * height / R;           // follow (+) or draw (-)
  cue.wx = -spin * dy; cue.wy = spin * dx;
  cue.wz = -2.5 * speed * side / R;                // left/right english
}

/* -------------------------------------------------------------- shot helpers */
function rayHit(balls, from, ang, ignore = 0) {
  // first ball the cue ball would touch travelling straight along ang
  const dx = Math.cos(ang), dy = Math.sin(ang); let best = null;
  for (const b of balls) {
    if (!b.on || b.n === ignore) continue;
    const ox = b.x - from.x, oy = b.y - from.y, t = ox * dx + oy * dy; if (t <= 0) continue;
    const perp2 = ox * ox + oy * oy - t * t, rr = 4 * R * R; if (perp2 > rr) continue;
    const s = t - Math.sqrt(rr - perp2); if (!best || s < best.s) best = { s, b };
  }
  return best;
}
function railDistance(from, ang) {
  const dx = Math.cos(ang), dy = Math.sin(ang); let t = 1e9;
  if (dx) t = Math.min(t, ((dx > 0 ? L / 2 : -L / 2) - Math.sign(dx) * R - from.x) / dx);
  if (dy) t = Math.min(t, ((dy > 0 ? W / 2 : -W / 2) - Math.sign(dy) * R - from.y) / dy);
  return Math.max(0, t);
}
function pathClear(balls, ax, ay, bx, by, skip) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-6;
  for (const b of balls) {
    if (!b.on || skip.includes(b.n)) continue;
    const t = ((b.x - ax) * dx + (b.y - ay) * dy) / (len * len); if (t < 0 || t > 1) continue;
    if (Math.hypot(ax + dx * t - b.x, ay + dy * t - b.y) < 2 * R + .002) return false;
  }
  return true;
}
// a point just inside the pocket mouth to aim object balls at
function aimPoint(pk) {
  const corner = !pk.id.endsWith('s');
  return corner ? { x: Math.sign(pk.x) * (L / 2 - .012), y: Math.sign(pk.y) * (W / 2 - .012) } : { x: 0, y: Math.sign(pk.y) * (W / 2 - .005) };
}
function bestPocketFor(ball, dirx, diry) {
  let best = null, bs = -2;
  for (const pk of POCKETS) { const a = aimPoint(pk), dx = a.x - ball.x, dy = a.y - ball.y, d = Math.hypot(dx, dy) || 1e-6, c = (dx * dirx + dy * diry) / d; if (c > bs) { bs = c; best = pk; } }
  return best;
}

/* ------------------------------------------------------------------ tutorial shots */
// positions in table coordinates (x along the table, y across); pockets: fl/fr far corners, nl/nr near corners, ls/rs sides
const TUTORIAL = [
  { title: 'Straight in', target: 1, pocket: 'fl', cue: [.19, -.1], balls: [[1, .85, .35]],
    tip: 'Line the cue ball up with the <b>1</b> and the gold ring. Hold <kbd>Space</kbd> (or the mouse button), then let go.', help: 'Aim straight through the middle of the 1 at the ringed pocket. Medium power is plenty.' },
  { title: 'A cut shot', target: 2, pocket: 'fr', cue: [.1, .2], balls: [[2, .9, -.45]],
    tip: 'Hit the <b>2</b> on its side to send it into the ringed corner. Follow the green line from the ball.', help: 'Move your aim until the green line from the 2 points into the ringed pocket.' },
  { title: 'Bank shot', target: 3, pocket: 'rs', cue: [.47, -.49], balls: [[3, .35, .1]], bank: [.275, .6064],
    tip: 'Bank the <b>3</b>: send it off the far cushion and back toward the ringed side pocket. It has to touch a cushion before it drops.', help: 'Aim the 3 at the far cushion a little past halfway to the pocket, and hit it firmly: about half power or more.' },
];

/* ------------------------------------------------------------------ the game */
const css = `
#poolHud{position:fixed;inset:0;pointer-events:none;font-family:Inter,sans-serif;color:#F2F0E7;z-index:5}
#poolHud.hide{display:none}
#poolHud .pp{position:absolute;background:rgba(16,24,32,.86);border:1px solid rgba(242,240,231,.12);border-radius:10px}
#pTop{left:50%;top:3vh;transform:translateX(-50%);display:flex;gap:10px;padding:8px 10px;align-items:stretch}
#pTop .pl{padding:6px 12px;border-radius:8px;min-width:190px;opacity:.6}
#pTop .pl.on{background:rgba(35,74,58,.9);opacity:1;box-shadow:inset 0 0 0 2px #52C88C}
#pTop .pl b{font:700 18px Oswald,sans-serif;letter-spacing:.02em}#pTop .pl small{display:block;color:#AAB7B6;font-size:13px;margin:2px 0 4px}
#pTop .dots{display:flex;gap:3px}#pTop .dots i{width:14px;height:14px;border-radius:50%;display:inline-block;border:1px solid rgba(255,255,255,.25)}
#pTop .dots i.gone{opacity:.15}
#pMsg{left:50%;top:calc(3vh + 92px);transform:translateX(-50%);padding:8px 16px;font-weight:600;font-size:16px;text-align:center;max-width:min(720px,90vw);transition:opacity .3s}
#pCall{left:50%;bottom:3vh;transform:translateX(-50%);padding:8px 16px;font-weight:700;white-space:nowrap}
#pCall kbd,#pHelp kbd{display:inline-block;min-width:22px;padding:0 6px;margin:0 3px;border-radius:5px;background:#F2F0E7;color:#101820;font:700 13px Inter,sans-serif;text-align:center}
#pPow{right:3vw;bottom:14vh;width:26px;height:38vh;padding:4px}
#pPow i{position:absolute;left:4px;right:4px;bottom:4px;border-radius:6px;background:linear-gradient(#e0541f,#C8A665 40%,#52C88C)}
#pPow span{position:absolute;right:34px;bottom:0;font-size:12px;color:#AAB7B6;white-space:nowrap}
#pSpin{right:calc(3vw + 40px);bottom:3vh;width:96px;height:96px;padding:6px;pointer-events:auto;cursor:pointer}
#pHelp{left:3vw;bottom:3vh;padding:10px 14px;font-size:13px;color:#AAB7B6;line-height:1.7;max-width:330px}
#pBtns{position:absolute;right:3vw;top:3vh;display:flex;gap:8px;pointer-events:auto}
#pBtns button{border:1px solid rgba(242,240,231,.25);background:rgba(16,24,32,.86);color:#F2F0E7;border-radius:8px;padding:8px 12px;font:700 14px Inter,sans-serif;cursor:pointer}
#pShoot{display:none;position:absolute;right:calc(3vw + 40px);bottom:calc(3vh + 110px);width:96px;height:96px;border-radius:50%;pointer-events:auto;border:2px solid #C8A665;background:rgba(16,24,32,.8);color:#F2F0E7;font:700 16px Inter,sans-serif;touch-action:none}
.touch #pShoot{display:block}.touch #pHelp{display:none}
#pEnd{left:50%;top:50%;transform:translate(-50%,-50%);padding:26px 30px;text-align:center;pointer-events:auto;min-width:320px}
#pEnd h2{margin:0 0 6px;font:700 40px Oswald,sans-serif}#pEnd p{margin:0 0 16px;color:#AAB7B6}
#pEnd button{border:0;background:#52C88C;color:#101820;border-radius:8px;padding:12px 22px;font:700 16px Inter,sans-serif;cursor:pointer}
`;

export class PoolGame {
  constructor({ scene, camera, renderer, audio, onEnd, isTouch }) {
    Object.assign(this, { scene, camera, renderer, audio, onEnd, isTouch });
    this.active = false; this.group = new THREE.Group(); scene.add(this.group); this.group.visible = false;
    this.ballMeshes = {}; for (let n = 0; n <= 15; n++) { const m = makeBallMesh(n); this.ballMeshes[n] = m; this.group.add(m); }
    // cue stick
    const cue = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.0065, .014, 1.47, 16), new THREE.MeshStandardMaterial({ color: '#d9b98a', roughness: .4 })); shaft.rotation.x = Math.PI / 2; shaft.position.z = -1.47 / 2; cue.add(shaft);
    const butt = new THREE.Mesh(new THREE.CylinderGeometry(.0142, .0152, .5, 16), new THREE.MeshStandardMaterial({ color: '#1b1b1d', roughness: .35 })); butt.rotation.x = Math.PI / 2; butt.position.z = -1.47 + .25; cue.add(butt);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(.0065, .0065, .012, 12), new THREE.MeshStandardMaterial({ color: '#2a63b8' })); tip.rotation.x = Math.PI / 2; tip.position.z = -.006; cue.add(tip);
    this.cue = cue; this.group.add(cue);
    // aim guide
    const lm = (c, o = 1) => new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o });
    this.aimLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), lm('#F2F0E7', .8));
    this.objLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), lm('#52C88C', .9));
    this.cueLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), lm('#AAB7B6', .6));
    this.ghost = new THREE.Mesh(new THREE.RingGeometry(R - .003, R, 32), new THREE.MeshBasicMaterial({ color: '#F2F0E7', transparent: true, opacity: .7 })); this.ghost.rotation.x = -Math.PI / 2;
    this.callRing = new THREE.Mesh(new THREE.RingGeometry(.07, .085, 32), new THREE.MeshBasicMaterial({ color: '#C8A665', transparent: true, opacity: .9 })); this.callRing.rotation.x = -Math.PI / 2;
    this.placeRing = new THREE.Mesh(new THREE.RingGeometry(R + .004, R + .012, 32), new THREE.MeshBasicMaterial({ color: '#52C88C' })); this.placeRing.rotation.x = -Math.PI / 2;
    for (const o of [this.aimLine, this.objLine, this.cueLine, this.ghost, this.callRing, this.placeRing]) this.group.add(o);
    this.buildHud();
  }
  buildHud() {
    const st = document.createElement('style'); st.textContent = css; document.head.append(st);
    const d = document.createElement('div'); d.id = 'poolHud'; d.className = 'hide';
    d.innerHTML = `<div id="pTop" class="pp"></div><div id="pMsg" class="pp"></div><div id="pCall" class="pp"></div>
      <div id="pPow" class="pp"><i></i><span>Power</span></div><canvas id="pSpin" class="pp" width="192" height="192" title="Where the cue tip strikes the cue ball"></canvas>
      <div id="pHelp" class="pp"></div><div id="pBtns"><button id="pView">View</button><button id="pTips">Tips</button><button id="pRack" class="hide">Re-rack</button><button id="pExit">Leave table</button></div>
      <button id="pShoot">Hold to shoot</button><div id="pEnd" class="pp hide"><h2></h2><p></p><button>Continue</button></div>`;
    document.body.append(d); this.hud = d;
    const $ = (id) => d.querySelector('#' + id);
    this.el = { top: $('pTop'), msg: $('pMsg'), call: $('pCall'), pow: $('pPow').querySelector('i'), spin: $('pSpin'), help: $('pHelp'), end: $('pEnd'), rack: $('pRack') };
    $('pView').onclick = () => this.toggleView();
    $('pTips').onclick = () => this.toggleTips();
    $('pRack').onclick = () => this.newRack(true);
    $('pExit').onclick = () => this.requestLeave?.();
    const sp = this.el.spin, setSpin = (e) => { const r = sp.getBoundingClientRect(); let a = ((e.clientX - r.left) / r.width - .5) * 2, b = -((e.clientY - r.top) / r.height - .5) * 2; const m = Math.hypot(a, b); if (m > 1) { a /= m; b /= m; } this.spin = { a: a * .5, b: b * .5 }; this.drawSpin(); };
    sp.addEventListener('pointerdown', e => { setSpin(e); sp.setPointerCapture(e.pointerId); sp.onpointermove = setSpin; });
    sp.addEventListener('pointerup', () => { sp.onpointermove = null; });
    const sh = $('pShoot');
    sh.addEventListener('pointerdown', e => { e.preventDefault(); this.press(true); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) sh.addEventListener(ev, () => this.press(false));
    this.el.end.querySelector('button').onclick = () => this.finish();
  }

  /* ---- starting and stopping ---- */
  start({ table, origin, opponent = null, practice = false, names = ['You', opponent?.name || 'Opponent'], firstBreak = 0 }) {
    this.table = table; this.origin = origin.clone(); this.opponent = opponent; this.practice = practice;
    this.players = [{ name: names[0], group: null, ai: false }, ...(practice ? [] : [{ name: names[1], group: null, ai: true, skill: opponent?.skill ?? .8 }])];
    this.turn = firstBreak; this.view = 'cue'; this.spin = { a: 0, b: 0 }; this.power = 0; this.charging = false;
    this.active = true; this.group.visible = true; this.group.position.copy(this.origin);
    this.hud.classList.remove('hide'); this.el.end.classList.add('hide'); this.el.rack.classList.toggle('hide', !practice); this.hud.querySelector('#pExit').classList.remove('hide');
    this.camPitch = .32; this.newRack(false); this.drawSpin();
  }
  newRack(announce) {
    this.balls = rackBalls(); this.sim = new Sim(this.balls); this.open = true;
    for (const p of this.players) p.group = null;
    for (const n in this.ballMeshes) { const m = this.ballMeshes[n]; m.visible = true; m.scale.setScalar(1); m.quaternion.identity(); m.rotateY(Math.random() * 6); }
    this.phase = 'place'; this.placeKitchen = true; this.isBreak = true; if (!this.cur().ai) this.onPlace?.(); this.fouls = 0;
    const cue = this.ball(0); cue.x = HEAD_X - .15; cue.y = 0;
    this.aim = 0; this.called = null; this.over = false;
    this.say(this.practice ? 'Practice rack. Place the cue ball behind the head string, then break.' : `${you(this.cur()) ? 'You break' : this.cur().name + ' breaks'}. Place the cue ball behind the head string.`);
    if (announce) this.audio.sfx('ui');
    this.syncMeshes(); this.updateHud(); this.thinkIfAI();
  }
  /* ---- tutorial (M01): three set shots, no powers. Each one repeats until the ball drops. ---- */
  startTutorial({ origin, onDone }) {
    this.tutorial = { i: 0, onDone, tries: 0 };
    this.start({ table: -1, origin, practice: true, names: ['Bailey'] });
    this.el.rack.classList.add('hide');
    this.loadTutorialShot();
  }
  loadTutorialShot() {
    const T = TUTORIAL[this.tutorial.i];
    this.balls = [newBall(0, T.cue[0], T.cue[1]), ...T.balls.map(([n, x, y]) => newBall(n, x, y))]; this.sim = new Sim(this.balls);
    for (const n in this.ballMeshes) { const m = this.ballMeshes[n]; m.visible = this.balls.some(b => b.n === +n); m.scale.setScalar(1); }
    this.isBreak = false; this.open = true; this.over = false; this.phase = 'aim'; this.placeKitchen = false; this.wasOnEight = false;
    this.shotTargets = T.balls.map(b => b[0]); this.spin = { a: 0, b: 0 }; this.drawSpin();
    const tb = this.ball(T.target), pk = POCKETS.find(p => p.id === T.pocket);
    this.aim = T.bank ? Math.atan2(T.bank[1] - this.ball(0).y, T.bank[0] - this.ball(0).x) : Math.atan2(tb.y - this.ball(0).y, tb.x - this.ball(0).x);
    this.called = { ball: T.target, pocket: T.pocket, legal: true, manual: T.target };
    this.say(`Shot ${this.tutorial.i + 1} of ${TUTORIAL.length} · ${T.title}`, 0);
    this.el.call.innerHTML = T.tip; this.callRing.visible = true;
    this.callRing.position.copy(this.toV(pk.x - Math.sign(pk.x) * .016 * (pk.id.endsWith('s') ? 0 : 1), pk.y - Math.sign(pk.y) * (pk.id.endsWith('s') ? .03 : .016), .046));
    this.syncMeshes(); this.updateHud();
  }
  tutorialEnd() {
    const T = TUTORIAL[this.tutorial.i], log = this.shotLog;
    // a bank counts in any pocket as long as the ball hit a cushion first; the others need the ringed pocket
    const made = T.bank ? log.pots.some(x => x.n === T.target) && log.rails.has(T.target) : log.pots.some(x => x.n === T.target && x.pocket === T.pocket), scratch = log.pots.some(x => x.n === 0);
    if (made) {
      this.audio.sfx('select'); this.tutorial.i++; this.tutorial.tries = 0;
      if (scratch && this.tutorial.i < TUTORIAL.length) { this.say('It dropped! The cue ball went in too. In a real game that is a scratch, so try a little softer.', 2600); this.later(() => this.loadTutorialShot(), 2.4); return; }
      if (this.tutorial.i >= TUTORIAL.length) { this.phase = 'over'; this.over = true; this.say('That\'s it. Three for three.', 0); this.later(() => { const done = this.tutorial.onDone; this.tutorial = null; this.stop(); done?.(); }, 1.6); return; }
      this.say('Nice shot.', 1200); this.later(() => this.loadTutorialShot(), 1.2); return;
    }
    this.tutorial.tries++;
    const hint = this.tutorial.tries > 1 ? T.help : 'Not quite. Line it up and try again.';
    this.say(hint, 3500); this.later(() => this.loadTutorialShot(), 1.4);
  }
  stop() { this.active = false; this.group.visible = false; this.hud.classList.add('hide'); this.camera.up.set(0, 1, 0); }
  finish() { const r = this.result; this.stop(); this.onEnd?.(r); }

  /* ---- helpers ---- */
  ball(n) { return this.balls.find(b => b.n === n); }
  cur() { return this.players[this.turn]; }
  other() { return this.players.length > 1 ? this.players[1 - this.turn] : this.players[0]; }
  groupLeft(p) { if (!p.group) return 7; return this.balls.filter(b => b.on && kind(b.n) === p.group).length; }
  onEight(p) { return !!p.group && this.groupLeft(p) === 0; }
  legalTargets(p) {
    const on = this.balls.filter(b => b.on && b.n !== 0);
    if (this.isBreak) return on;
    if (this.onEight(p)) return on.filter(b => b.n === 8);
    if (!p.group) return on.filter(b => b.n !== 8);             // open table: anything except the 8 may be hit first
    return on.filter(b => kind(b.n) === p.group);
  }
  say(t, ms = 0) { this.el.msg.textContent = t; this.el.msg.style.opacity = t ? 1 : 0; clearTimeout(this.msgT); if (ms) this.msgT = setTimeout(() => { this.el.msg.style.opacity = 0; }, ms); }
  toV(x, y, h = 0) { return new THREE.Vector3(x, SURF + h, -y); }

  /* ---- input ---- */
  placeDelta(dx, dy) { // mouse, touch or stick movement moves the cue ball while it is in hand
    if (this.phase !== 'place' || this.cur().ai) return; const cue = this.ball(0), k = .0018;
    let mx, my; if (this.view === 'top') { mx = dx * k; my = -dy * k; } else { const a = this.aim; mx = (Math.sin(a) * dx - Math.cos(a) * dy) * k; my = (-Math.cos(a) * dx - Math.sin(a) * dy) * k; }
    this.placeMove(cue.x + mx, cue.y + my);
  }
  look(dx, dy, fine) { if (this.phase === 'place') return this.placeDelta(dx, dy); if (!this.active || this.cur().ai || this.phase !== 'aim') return; this.aim -= dx * (fine ? .0004 : .0022); if (this.view === 'cue') this.camPitch = Math.max(.08, Math.min(1.2, this.camPitch + dy * .002)); this.autoCall(); }
  placeMove(px, py) { // ball in hand: move the cue ball (table coordinates)
    if (this.phase !== 'place' || this.cur().ai) return; const cue = this.ball(0);
    let x = Math.max(-L / 2 + R, Math.min(L / 2 - R, px)), y = Math.max(-W / 2 + R, Math.min(W / 2 - R, py));
    if (this.placeKitchen) x = Math.min(x, HEAD_X - .001);
    if (this.balls.some(b => b.on && b.n !== 0 && Math.hypot(b.x - x, b.y - y) < 2 * R + .001)) return;
    cue.x = x; cue.y = y; cue.on = true; this.syncMeshes();
  }
  key(code, down) {
    if (!this.active) return false;
    if (this.over) { if (down && (code === 'Space' || code === 'Enter')) { this.el.end.querySelector('button').click(); return true; } return false; }
    if (down && code === 'KeyV') { this.toggleView(); return true; }
    if (down && code === 'KeyH') { this.toggleTips(); return true; }
    if (down && code === 'KeyR' && this.practice) { this.newRack(true); return true; }
    if (this.cur().ai) return code === 'Space';
    if (code === 'Space' || code === 'Enter') { this.press(down); return true; }
    if (down && this.phase === 'aim') {
      const s = this.spin; const step = .1;
      if (code === 'ArrowUp' || code === 'KeyI') s.b = Math.min(.5, s.b + step); else if (code === 'ArrowDown' || code === 'KeyK') s.b = Math.max(-.5, s.b - step);
      else if (code === 'ArrowLeft' || code === 'KeyJ') s.a = Math.max(-.5, s.a - step); else if (code === 'ArrowRight' || code === 'KeyL') s.a = Math.min(.5, s.a + step);
      else if (code === 'Digit0' || code === 'KeyX') { s.a = 0; s.b = 0; } else return false;
      const m = Math.hypot(s.a, s.b); if (m > .5) { s.a *= .5 / m; s.b *= .5 / m; } this.drawSpin(); return true;
    }
    if (this.phase === 'place') {
      const cue = this.ball(0), k = .02; const map = { KeyW: [k, 0], KeyS: [-k, 0], KeyA: [0, k], KeyD: [0, -k], ArrowUp: [k, 0], ArrowDown: [-k, 0], ArrowLeft: [0, k], ArrowRight: [0, -k] };
      if (down && map[code]) { const [dx, dy] = this.view === 'top' ? [map[code][0], map[code][1]] : this.rotateToAim(map[code]); this.placeMove(cue.x + dx, cue.y + dy); return true; }
    }
    return false;
  }
  rotateToAim([f, s]) { const c = Math.cos(this.aim), sn = Math.sin(this.aim); return [f * c - s * sn, f * sn + s * c]; }
  aimKeys(keys, dt) { // continuous A/D aiming
    if (!this.active || this.cur().ai || this.phase !== 'aim') return;
    const t = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0); if (t) { this.aim += t * dt * (keys.ShiftLeft || keys.ShiftRight ? .08 : .7); this.autoCall(); }
  }
  pad(axes, buttons, dt) {
    if (!this.active || this.cur().ai) return;
    if (this.phase === 'aim') { if (Math.abs(axes[0]) > .15) { this.aim -= axes[0] * dt * 1.2; this.autoCall(); } if (Math.abs(axes[2]) > .15) { this.aim -= axes[2] * dt * .12; this.autoCall(); } }
    if (this.phase === 'place' && (Math.abs(axes[0]) > .15 || Math.abs(axes[1]) > .15)) this.placeDelta(axes[0] * dt * 500, axes[1] * dt * 500);
    const shoot = buttons[0] || buttons[7]; if (shoot !== this.padShoot) { this.padShoot = shoot; this.press(shoot); }
  }
  press(down) {
    if (!this.active || this.over || this.cur().ai) return;
    if (this.phase === 'place') { if (!down) { this.phase = 'aim'; this.autoCall(); this.say(this.isBreak ? 'Break: aim at the rack and shoot hard.' : 'Aim, then hold and release to shoot.', 3000); } return; }
    if (this.phase !== 'aim') return;
    if (down && !this.charging) { this.charging = true; this.chargeStart = performance.now(); }
    else if (!down && this.charging) { this.charging = false; if (this.power > .02) this.shoot(this.power, this.aim, this.spin.a, this.spin.b); this.power = 0; }
  }
  toggleView() { this.view = this.view === 'cue' ? 'top' : 'cue'; this.audio.sfx('ui'); }
  toggleTips() { this.tipsOff = !this.tipsOff; this.audio.sfx('ui'); this.el.help.classList.toggle('hide', this.tipsOff); this.updateCall(); }
  tablePoint(ndcX, ndcY) { // raycast the screen onto the table bed
    const rc = new THREE.Raycaster(); rc.setFromCamera({ x: ndcX, y: ndcY }, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(this.origin.y + SURF)); const p = new THREE.Vector3();
    if (!rc.ray.intersectPlane(plane, p)) return null; return { x: p.x - this.origin.x, y: -(p.z - this.origin.z) };
  }
  pointer(ndcX, ndcY, kind2) { // mouse or touch on the table: place the ball, or aim at a point in overhead view
    if (!this.active || this.cur().ai) return;
    const p = this.tablePoint(ndcX, ndcY); if (!p) return;
    if (this.phase === 'place') this.placeMove(p.x, p.y);
    else if (this.phase === 'aim' && this.view === 'top' && kind2 !== 'move') { const c = this.ball(0); this.aim = Math.atan2(p.y - c.y, p.x - c.x); this.autoCall(); }
  }

  /* ---- calling the shot ---- */
  autoCall() {
    const p = this.cur(), cue = this.ball(0); if (!cue.on || this.isBreak) { this.called = null; this.updateCall(); return; }
    const hit = rayHit(this.balls, cue, this.aim);
    if (!hit) { this.called = null; this.updateCall(); return; }
    const gx = cue.x + Math.cos(this.aim) * hit.s, gy = cue.y + Math.sin(this.aim) * hit.s, nx = hit.b.x - gx, ny = hit.b.y - gy, nl = Math.hypot(nx, ny);
    const legal = this.legalTargets(p).includes(hit.b);
    const pk = bestPocketFor(hit.b, nx / nl, ny / nl);
    if (!this.called || this.called.manual !== hit.b.n) this.called = { ball: hit.b.n, pocket: pk.id, legal, manual: null };
    else this.called.legal = legal;
    this.updateCall();
  }
  cycleCall() {
    if (!this.called || this.cur().ai) return;
    const i = POCKETS.findIndex(p => p.id === this.called.pocket); this.called.pocket = POCKETS[(i + 1) % POCKETS.length].id; this.called.manual = this.called.ball; this.audio.sfx('ui'); this.updateCall();
  }
  updateCall() {
    const c = this.called, el = this.el.call; el.classList.remove('hide');
    if (this.tutorial) { el.innerHTML = TUTORIAL[this.tutorial.i]?.tip || ''; return; }
    if (this.phase === 'place') { el.innerHTML = `Ball in hand${this.placeKitchen ? ' (behind the head string)' : ''}: move the cue ball, then press <kbd>Space</kbd> or click`; this.callRing.visible = false; return; }
    if (this.isBreak) { el.innerHTML = 'Break shot: hit the rack hard. Four balls must reach a cushion, or pot one.'; this.callRing.visible = false; return; }
    this.callRing.visible = false; el.classList.toggle('hide', !!this.tipsOff && (!c || c.legal));
    if (!c) { el.textContent = 'Aim at a ball'; return; }
    
    el.innerHTML = `Aiming at the <b>${c.ball}</b>${c.legal ? '' : ' <span style="color:#e0541f">(not your ball: foul)</span>'}`;
    if (0) this.callRing.position.copy(this.toV(pk.x - Math.sign(pk.x) * .016 * (pk.id.endsWith('s') ? 0 : 1), pk.y - Math.sign(pk.y) * (pk.id.endsWith('s') ? .03 : .016), .046));
  }

  /* ---- shooting ---- */
  shoot(power, ang, side, height) {
    const cue = this.ball(0); this.phase = 'roll'; this.shotLog = { first: null, railAfter: false, rails: new Set(), pots: [], cueOff: false };
    this.calledAtShot = this.called ? { ...this.called } : null; this.wasBreak = this.isBreak; this.shotCam = this.view === 'cue' && this.camPos ? this.camPos.clone() : null;
    const speed = (this.isBreak ? 2 : .6) + power * (this.isBreak ? 6.4 : 6.2);
    strike(cue, speed, ang, side, height);
    if (!this.cur().ai && !this.tipsOff) { this.tipsOff = true; this.el.help.classList.add('hide'); this.el.call.classList.add('hide'); }
    this.audio.sfx('cue', { v: Math.min(1, speed / 6) }); this.cueAnim = .12; this.say('');
  }
  update(dt, keys) {
    if (!this.active) return;
    this.aimKeys(keys || {}, dt);
    if (this.charging) this.power = Math.min(1, (performance.now() - this.chargeStart) / 1400);
    if (this.phase === 'roll') {
      const N = Math.ceil(dt / (1 / 720)); const h = dt / N;
      for (let i = 0; i < N; i++) { this.sim.step(h); this.handleEvents(); }
      if (!this.sim.moving()) this.endShot();
    }
    if (this.aiT != null) { this.aiT -= dt; this.aiStep(dt); }
    for (const b of this.balls) if (!b.on && b.sink < 1) b.sink = Math.min(1, b.sink + dt * 4);
    this.syncMeshes(dt); this.updateGuide(); this.updateCamera(dt); this.el.pow.style.height = `calc(${Math.round((this.charging ? this.power : 0) * 100)}% - 8px)`;
  }
  handleEvents() {
    const log = this.shotLog;
    for (const e of this.sim.events) {
      if (e.type === 'ball') { if (log.first == null && (e.a === 0 || e.b === 0)) log.first = e.a === 0 ? e.b : e.a; this.audio.sfx('ball', { v: Math.min(1, e.v / 3) }); }
      else if (e.type === 'rail') { if (log.first != null) log.railAfter = true; if (e.a !== 0) log.rails.add(e.a); if (e.v > .15) this.audio.sfx('cushion', { v: Math.min(1, e.v / 3) }); }
      else if (e.type === 'pocket') { log.pots.push({ n: e.a, pocket: e.pocket }); this.audio.sfx('pocket', { v: 1 }); }
    }
    this.sim.events.length = 0;
  }

  /* ---- the rules (WPA eight-ball) ---- */
  endShot() {
    if (this.tutorial) return this.tutorialEnd();
    const log = this.shotLog, p = this.cur(), opp = this.other(), cueDown = log.pots.some(x => x.n === 0);
    const potted = log.pots.filter(x => x.n !== 0), eightDown = potted.some(x => x.n === 8);
    const msg = [];
    const spot8 = () => { const b = this.ball(8); this.spotBall(b); };
    if (cueDown) { const c = this.ball(0); c.on = true; c.sink = 0; c.pocket = null; }
    let foul = false, reason = '';
    if (this.wasBreak) {
      this.isBreak = false;
      const legalBreak = potted.length > 0 || log.rails.size >= 4;
      if (!legalBreak && !cueDown) { // WPA 8-ball: illegal break, the incoming player re-racks and breaks
        this.say(`Illegal break: fewer than four balls reached a cushion. ${this.practice ? 'Re-rack.' : you(opp) ? 'You re-rack and break.' : opp.name + ' re-racks and breaks.'}`, 5000);
        if (!this.practice) this.turn = 1 - this.turn; this.later(() => this.newRack(false), 1.6); return;
      }
      if (eightDown) { spot8(); msg.push('The 8 dropped on the break and is spotted.'); }
      if (cueDown) { foul = true; reason = 'Scratch on the break.'; }
      if (foul) return this.passTurn(true, true, [reason, ...msg, this.practice ? 'Ball in hand behind the head string.' : (you(opp) ? 'You have' : opp.name + ' has') + ' ball in hand behind the head string.'].join(' '));
      if (potted.length) { const others = potted.filter(x => x.n !== 8).map(x => x.n); if (others.length) msg.push(`${p.name} pocketed ${others.join(', ')} on the break.`); msg.push('The table is open. Shoot again.'); this.continueTurn(msg.join(' ')); }
      else this.passTurn(false, false, [...msg, 'Nothing dropped on the break.'].join(' '));
      return;
    }
    // fouls
    const targets = this.legalTargetsAt(p, log);
    // a ball driven off the table is a foul and is spotted (the 8 off the table loses the game)
    for (const x of potted.filter(x => x.pocket === 'off' && x.n !== 8)) this.spotBall(this.ball(x.n));
    if (potted.some(x => x.pocket === 'off')) { foul = true; reason = 'Foul: a ball left the table.'; }
    if (cueDown) { foul = true; reason = 'Scratch: the cue ball went in.'; }
    else if (foul) { /* already a foul */ }
    else if (log.first == null) { foul = true; reason = 'Foul: the cue ball missed every ball.'; }
    else if (!targets.includes(log.first)) { foul = true; reason = log.first === 8 ? 'Foul: the 8 was hit first.' : `Foul: the ${log.first} was hit first, not one of ${p.name === 'You' ? 'your' : p.name + "'s"} balls.`; }
    else if (!potted.length && !log.railAfter) { foul = true; reason = 'Foul: no ball reached a cushion after contact.'; }
    // the eight
    if (eightDown) {
      const c = this.calledAtShot, wasOnEight = this.wasOnEight;
      const win = !foul && wasOnEight; void c;
      const why = foul ? `${reason} The 8 went down on a foul.` : !wasOnEight ? 'The 8 went down before the group was cleared.' : 'The 8 went in the wrong pocket.';
      return this.gameOver(win ? this.turn : 1 - this.turn, win ? `${p.name} pocketed the 8.` : `${why} ${you(p) ? 'You lose' : p.name + ' loses'} the game.`);
    }
    if (foul) return this.passTurn(true, false, `${reason} ${this.practice ? 'Ball in hand.' : you(opp) ? 'You have ball in hand.' : opp.name + ' has ball in hand.'}`);
    // legal shot: did the called ball go in the called pocket?
    const own = potted.filter(x => x.n !== 8 && x.pocket !== 'off' && (this.open || kind(x.n) === p.group)), made = own.length > 0;
    if (made && this.open) { // the first ball legally pocketed after the break chooses the groups
      p.group = kind(own[0].n); if (opp !== p) opp.group = p.group === 'solids' ? 'stripes' : 'solids'; this.open = false;
      return this.continueTurn(`${p.name} ${p.name === 'You' ? 'take' : 'takes'} ${p.group}${opp !== p ? '; ' + (you(opp) ? 'you have ' : opp.name + ' has ') + opp.group : ''}.`);
    }
    if (made) return this.continueTurn('');
    
    this.passTurn(false, false, '');
  }
  legalTargetsAt(p) { // what could legally be hit first at the start of this shot
    return this.shotTargets ?? this.legalTargets(p).map(b => b.n);
  }
  spotBall(b) { // WPA: spot on the foot spot, or as close as possible behind it on the long string
    let x = FOOT_X; while (this.balls.some(o => o !== b && o.on && Math.hypot(o.x - x, o.y) < 2 * R)) x += .002;
    Object.assign(b, { on: true, x, y: 0, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, sink: 0, pocket: null });
  }
  continueTurn(text) { if (text) this.say(text, 4500); this.beginTurn(false, false); }
  passTurn(ballInHand, kitchen, text) {
    if (this.players.length > 1) this.turn = 1 - this.turn;
    if (text) this.say(text, 5000); this.beginTurn(ballInHand, kitchen);
  }
  beginTurn(ballInHand, kitchen) {
    this.called = null; this.spin = { a: 0, b: 0 }; this.drawSpin();
    this.phase = ballInHand ? 'place' : 'aim'; this.placeKitchen = kitchen; if (ballInHand && !this.cur().ai) this.onPlace?.();
    if (ballInHand) { const cue = this.ball(0); if (!cue.on || cue.pocket) { cue.on = true; cue.pocket = null; cue.sink = 0; } if (kitchen) { cue.x = Math.min(cue.x, HEAD_X - .1); } this.placeMove(cue.x, cue.y); this.findFreeSpot(cue); }
    const p = this.cur(); this.wasOnEight = this.onEight(p); this.shotTargets = this.legalTargets(p).map(b => b.n);
    if (!ballInHand) this.aimAtNearest();
    this.autoCall(); this.updateHud(); this.thinkIfAI();
  }
  findFreeSpot(cue) {
    const free = (x, y) => !this.balls.some(b => b.on && b.n !== 0 && Math.hypot(b.x - x, b.y - y) < 2 * R + .002);
    if (free(cue.x, cue.y)) return;
    for (let r = .05; r < 1.2; r += .05) for (let a = 0; a < 6.28; a += .4) { const x = cue.x + Math.cos(a) * r, y = cue.y + Math.sin(a) * r; if (Math.abs(x) < L / 2 - R && Math.abs(y) < W / 2 - R && (!this.placeKitchen || x < HEAD_X) && free(x, y)) { cue.x = x; cue.y = y; return; } }
  }
  aimAtNearest() { const cue = this.ball(0), t = this.legalTargets(this.cur()); if (!t.length) return; t.sort((a, b) => Math.hypot(a.x - cue.x, a.y - cue.y) - Math.hypot(b.x - cue.x, b.y - cue.y)); this.aim = Math.atan2(t[0].y - cue.y, t[0].x - cue.x); }
  gameOver(winner, text) {
    this.over = true; this.phase = 'over'; this.onOver?.();
    const youWon = winner === 0 || this.practice;
    this.result = { won: youWon, practice: this.practice, text };
    const e = this.el.end; e.classList.remove('hide');
    e.querySelector('h2').textContent = this.practice ? 'Rack finished' : youWon ? 'You win' : `${this.players[winner].name} wins`;
    e.querySelector('p').textContent = text; this.say(''); this.audio.sfx(youWon ? 'quest' : 'ui'); this.updateHud();
    if (this.practice) e.querySelector('button').textContent = 'Rack again'; else e.querySelector('button').textContent = 'Continue';
    if (this.practice) e.querySelector('button').onclick = () => { e.classList.add('hide'); this.newRack(true); e.querySelector('button').onclick = () => this.finish(); };
  }
  later(fn, s) { setTimeout(() => { if (this.active) fn(); }, s * 1000); this.phase = 'wait'; }

  /* ---- AI opponent ---- */
  thinkIfAI() { if (this.cur().ai && !this.over) { this.aiT = 1.1; this.aiPlan = null; } else this.aiT = null; }
  aiStep() {
    if (this.aiT > 0 || this.phase === 'roll' || this.phase === 'wait' || this.over) { if (this.aiPlan && this.phase === 'aim') { this.aim += (this.aiPlan.ang - this.aim) * .12; this.autoCall(); } return; }
    const p = this.cur(), cue = this.ball(0);
    if (!this.aiPlan) {
      if (this.phase === 'place' && this.isBreak) { cue.x = HEAD_X - .1; cue.y = (Math.random() - .5) * .4; cue.on = true; this.syncMeshes(); }
      else if (this.phase === 'place') this.aiPlace(p);
      this.phase = 'aim'; this.aiPlan = this.planShot(p); this.aiT = .9; return;
    }
    const plan = this.aiPlan; this.aiPlan = null; this.aiT = null; this.aim = plan.ang;
    this.called = plan.call ? { ...plan.call, legal: true, manual: plan.call.ball } : null; this.updateCall();
    // aim error grows as skill drops; speed is misjudged a little too
    const noise = .004 + (1 - p.skill) * .04, ang = plan.ang + (Math.random() + Math.random() + Math.random() - 1.5) * noise * 1.15;
    const pow = Math.max(.08, Math.min(1, plan.power * (1 + (Math.random() - .5) * (1 - p.skill) * .6)));
    void cue; this.shoot(pow, ang, 0, plan.spin);
  }
  planShot(p) {
    const cue = this.ball(0);
    if (this.isBreak) { const apex = this.balls.find(b => b.on && b.n !== 0 && Math.abs(b.y) < .01 && b.x < FOOT_X + .01) || this.ball(8); return { ang: Math.atan2(apex.y - cue.y, apex.x - cue.x), power: .97, spin: -.05, call: null }; }
    const targets = this.legalTargets(p), cands = [];
    for (const t of targets) for (const pk of POCKETS) {
      const a = aimPoint(pk), dx = a.x - t.x, dy = a.y - t.y, dl = Math.hypot(dx, dy), ux = dx / dl, uy = dy / dl;
      const gx = t.x - ux * 2 * R, gy = t.y - uy * 2 * R, cx = gx - cue.x, cy = gy - cue.y, cl = Math.hypot(cx, cy);
      const cut = Math.acos(Math.max(-1, Math.min(1, (cx * ux + cy * uy) / cl))); if (cut > 1.25) continue;
      if (!pathClear(this.balls, cue.x, cue.y, gx, gy, [0, t.n]) || !pathClear(this.balls, t.x, t.y, a.x, a.y, [0, t.n])) continue;
      // side pockets refuse sharp entry angles
      if (pk.id.endsWith('s') && Math.abs(uy) < .55) continue;
      const score = cut * 2.2 + cl * .5 + dl * .7;
      const acc = MU_ROLL * G, vObj = Math.sqrt(2 * acc * dl + .3), vHit = vObj / Math.max(.3, Math.cos(cut)), v0 = Math.sqrt(vHit * vHit + 2 * acc * cl) * 1.3 + .25;
      cands.push({ score, ang: Math.atan2(cy, cx), power: Math.max(.14, Math.min(.9, (v0 - .6) / 6.2)), spin: cut < .3 ? -.15 : 0, call: { ball: t.n, pocket: pk.id } });
    }
    if (cands.length && !(Math.random() < (1 - p.skill) * .2)) { // sometimes he just picks the wrong shot
      cands.sort((a, b) => a.score - b.score);
      const pick = Math.random() < (1 - p.skill) * .9 ? Math.min(cands.length - 1, 1 + Math.floor(Math.random() * 2)) : 0;
      return cands[pick];
    }
    // no clean pot: play a safe hit on the nearest legal ball, firm enough to reach a cushion
    targets.sort((a, b) => Math.hypot(a.x - cue.x, a.y - cue.y) - Math.hypot(b.x - cue.x, b.y - cue.y));
    const t = targets.find(t => pathClear(this.balls, cue.x, cue.y, t.x, t.y, [0, t.n])) || targets[0];
    return { ang: Math.atan2(t.y - cue.y, t.x - cue.x), power: .45, spin: 0, call: { ball: t.n, pocket: bestPocketFor(t, t.x - cue.x, t.y - cue.y).id } };
  }
  aiPlace(p) {
    const cue = this.ball(0), targets = this.legalTargets(p);
    const ok = (x, y) => Math.abs(x) < L / 2 - R && Math.abs(y) < W / 2 - R && (!this.placeKitchen || x < HEAD_X) && !this.balls.some(b => b.on && b.n !== 0 && Math.hypot(b.x - x, b.y - y) < 2 * R + .004);
    let best = null;
    for (const t of targets) for (const pk of POCKETS) {
      const a = aimPoint(pk), dx = a.x - t.x, dy = a.y - t.y, dl = Math.hypot(dx, dy), ux = dx / dl, uy = dy / dl;
      for (const back of [.25, .4, .6]) {
        const x = t.x - ux * (2 * R + back), y = t.y - uy * (2 * R + back);
        if (!ok(x, y) || !pathClear(this.balls, t.x, t.y, a.x, a.y, [0, t.n]) || !pathClear(this.balls, x, y, t.x - ux * 2 * R, t.y - uy * 2 * R, [0, t.n])) continue;
        const score = dl + back; if (!best || score < best.score) best = { score, x, y };
      }
    }
    if (best) { cue.x = best.x; cue.y = best.y; } else this.findFreeSpot(cue);
    cue.on = true; this.syncMeshes();
  }

  /* ---- drawing ---- */
  syncMeshes(dt = 0) {
    for (const b of this.balls) {
      const m = this.ballMeshes[b.n];
      if (!b.on && b.pocket) { const pk = POCKETS.find(p => p.id === b.pocket); if (pk) m.position.copy(this.toV(pk.x, pk.y, R - b.sink * .08)); m.visible = b.sink < 1; continue; }
      m.visible = true; m.position.copy(this.toV(b.x, b.y, R));
      if (dt) { const w = new THREE.Vector3(b.wx, b.wz, -b.wy), a = w.length() * dt; if (a > 1e-6) m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(w.normalize(), a)); }
    }
  }
  updateGuide() {
    const show = this.phase === 'aim' && !this.over, cue = this.ball(0);
    for (const o of [this.aimLine, this.objLine, this.cueLine, this.ghost]) o.visible = show;
    this.placeRing.visible = this.phase === 'place' && !this.cur().ai; if (this.placeRing.visible) this.placeRing.position.copy(this.toV(cue.x, cue.y, .002));
    // the cue stick sits behind the ball while aiming, draws back with power, and snaps forward on the shot
    const stickVis = (this.phase === 'aim' || (this.cueAnim > 0)) && cue.on && !this.over; this.cue.visible = stickVis;
    if (stickVis) {
      if (this.cueAnim > 0) this.cueAnim -= 1 / 60;
      const back = this.cueAnim > 0 ? -.01 : .02 + (this.charging ? this.power * .25 : 0), dx = Math.cos(this.aim), dy = Math.sin(this.aim);
      const tipPos = this.toV(cue.x - dx * (R + back), cue.y - dy * (R + back), R + this.spin.b * R);
      this.cue.position.copy(tipPos).add(new THREE.Vector3(-dy * this.spin.a * R, 0, -dx * this.spin.a * R));
      const butt = this.toV(cue.x - dx * 2, cue.y - dy * 2, R + .22);
      this.cue.lookAt(this.group.localToWorld(this.cue.position.clone().add(tipPos.clone().sub(butt).normalize()))); // lookAt takes a world point
    }
    if (!show) return;
    const hit = rayHit(this.balls, cue, this.aim), dx = Math.cos(this.aim), dy = Math.sin(this.aim);
    const s = hit ? hit.s : railDistance(cue, this.aim), gx = cue.x + dx * s, gy = cue.y + dy * s;
    this.aimLine.geometry.setFromPoints([this.toV(cue.x, cue.y, .004), this.toV(gx, gy, .004)]);
    this.ghost.position.copy(this.toV(gx, gy, .003)); this.ghost.visible = !!hit;
    if (hit) {
      const nx = hit.b.x - gx, ny = hit.b.y - gy, nl = Math.hypot(nx, ny), ux = nx / nl, uy = ny / nl;
      this.objLine.geometry.setFromPoints([this.toV(hit.b.x, hit.b.y, .004), this.toV(hit.b.x + ux * .32, hit.b.y + uy * .32, .004)]);
      // the cue ball leaves along the tangent line (stun shot)
      let tx = -uy, ty = ux; if (tx * dx + ty * dy < 0) { tx = -tx; ty = -ty; } const cut = Math.abs(ux * dx + uy * dy) > .999 ? 0 : .16;
      this.cueLine.geometry.setFromPoints([this.toV(gx, gy, .004), this.toV(gx + tx * cut, gy + ty * cut, .004)]);
      this.objLine.visible = true; this.cueLine.visible = cut > 0;
    } else { this.objLine.visible = false; this.cueLine.visible = false; }
  }
  updateCamera(dt) {
    const cam = this.camera, o = this.origin, cue = this.ball(0), cuePos = this.toV(cue.x, cue.y, R).add(o);
    let pos, look;
    const aspect = innerWidth / innerHeight;
    const placing = this.phase === 'place' && !this.cur().ai;
    if (this.view === 'top' || placing) {
      const vfov = cam.fov * Math.PI / 180, h = Math.max((W / 2 + .3) / Math.tan(vfov / 2), (L / 2 + .3) / (Math.tan(vfov / 2) * aspect));
      pos = new THREE.Vector3(o.x, o.y + SURF + h, o.z + .0001); look = new THREE.Vector3(o.x, o.y + SURF, o.z); cam.up.set(0, 0, -1);
    } else {
      cam.up.set(0, 1, 0);
      const rolling = this.phase === 'roll' || this.phase === 'wait' || this.over;
      if (rolling) { // ease up from where the shot was taken and keep the moving balls in view
        const base = this.shotCam || this.camPos || cuePos, d = this.lastShotCam || { ang: this.aim };
        pos = base.clone().add(new THREE.Vector3(-Math.cos(d.ang) * .35, .55, Math.sin(d.ang) * .35));
        const mv = this.balls.filter(b => b.on && Math.hypot(b.vx, b.vy) > .02); const focus = mv.length ? mv : [cue];
        const fx = focus.reduce((a, b) => a + b.x, 0) / focus.length, fy = focus.reduce((a, b) => a + b.y, 0) / focus.length;
        const want = this.toV(fx * .6, fy * .6, 0).add(o); this.rollLook = this.rollLook ? this.rollLook.lerp(want, Math.min(1, dt * 2.5)) : want;
        look = this.rollLook;
      } else {
        this.rollLook = null;
        this.lastShotCam = { ang: this.aim };
        const dist = .55 + this.camPitch * .9, h = .06 + this.camPitch * 1.0, dx = Math.cos(this.aim), dy = Math.sin(this.aim);
        pos = cuePos.clone().add(new THREE.Vector3(-dx * dist, h, dy * dist));
        look = cuePos.clone().add(new THREE.Vector3(dx * .55, -.02, -dy * .55));
      }
    }
    const k = Math.min(1, dt * (this.phase === 'roll' ? 3 : 5)); this.camPos = this.camPos ? this.camPos.lerp(pos, k) : pos.clone(); this.camLook = this.camLook ? this.camLook.lerp(look, k) : look.clone();
    cam.position.copy(this.camPos); cam.lookAt(this.camLook);
  }
  drawSpin() {
    const c = this.el.spin, g = c.getContext('2d'), w = c.width;
    g.clearRect(0, 0, w, w); g.fillStyle = '#f4f1e6'; g.beginPath(); g.arc(w / 2, w / 2, w * .44, 0, 7); g.fill();
    g.strokeStyle = 'rgba(16,24,32,.25)'; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, w / 2, w * .22, 0, 7); g.moveTo(w / 2, w * .1); g.lineTo(w / 2, w * .9); g.moveTo(w * .1, w / 2); g.lineTo(w * .9, w / 2); g.stroke();
    g.fillStyle = '#2a63b8'; g.beginPath(); g.arc(w / 2 + this.spin.a * 2 * w * .4, w / 2 - this.spin.b * 2 * w * .4, w * .07, 0, 7); g.fill();
    g.fillStyle = '#101820'; g.font = '600 20px Inter, sans-serif'; g.textAlign = 'center';
    const label = this.spin.b > .05 ? 'follow' : this.spin.b < -.05 ? 'draw' : this.spin.a ? (this.spin.a > 0 ? 'right' : 'left') : 'centre'; g.fillText(label, w / 2, w - 10);
  }
  updateHud() {
    const dots = (p) => { const grp = p.group; if (!grp) return ''; const nums = grp === 'solids' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15]; return nums.map(n => { const b = this.ball(n), col = COLORS[n > 8 ? n - 8 : n]; return `<i class="${b.on ? '' : 'gone'}" style="background:${n > 8 ? `linear-gradient(#f4f1e6 30%,${col} 30%,${col} 70%,#f4f1e6 70%)` : col}"></i>`; }).join('') + (this.onEight(p) ? '<i style="background:#111214;box-shadow:0 0 0 2px #C8A665"></i>' : ''); };
    if (this.tutorial) { this.el.top.innerHTML = `<div class="pl on"><b>Rec center</b><small>Shot ${this.tutorial.i + 1} of ${TUTORIAL.length}</small></div>`; this.el.help.innerHTML = 'Aim: mouse or <kbd>A</kbd><kbd>D</kbd> · Shoot: hold and release <kbd>Space</kbd> · <kbd>V</kbd> overhead view'; this.updateCall(); return; }
    this.el.top.innerHTML = this.players.map((p, i) => `<div class="pl ${i === this.turn && !this.over ? 'on' : ''}"><b>${p.name}</b><small>${p.group ? p.group : this.isBreak ? 'to break' : 'open table'}${this.onEight(p) ? ' · on the 8' : ''}</small><div class="dots">${dots(p)}</div></div>`).join('');
    this.el.help.innerHTML = this.cur().ai ? `${this.cur().name} is thinking…` : `Aim: mouse or <kbd>A</kbd><kbd>D</kbd> (<kbd>Shift</kbd> fine) · Shoot: hold and release <kbd>Space</kbd> or the mouse button · Spin: arrow keys, or click the ball · <kbd>V</kbd> overhead view · <kbd>H</kbd> hide tips${this.practice ? ' · <kbd>R</kbd> re-rack' : ''} · <kbd>Esc</kbd> menu`;
    this.el.help.classList.toggle('hide', !!this.tipsOff);
    this.updateCall();
  }
}
