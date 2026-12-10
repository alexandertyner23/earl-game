'use strict';
{
const T = THREE, $ = s => document.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, R = (a, b) => a + Math.random() * (b - a);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapA = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
const angLerp = (a, b, t) => a + wrapA(b - a) * clamp(t, 0, 1);
const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;
const pick = a => a[Math.random() * a.length | 0];
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ease = (k, dt) => 1 - Math.exp(-k * dt);
let seed = 20261210; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const rr = (a, b) => a + rnd() * (b - a);
function hash(x, z) { const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash(xi, zi), hash(xi + 1, zi), u), lerp(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), v); }
function fbm(x, z) { let s = 0, a = 1, f = 1; for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, z * f); a *= .5; f *= 2.03; } return s / 1.875; }

// ---------------- save ----------------
const COLORS = ['#b5462e', '#2f6f9f', '#5f7f3a', '#8a5a9e', '#d08a1e', '#e8e0cc'];
let save = { name: '', color: 0, money: 50, claimed: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem('bf.save') || '{}')); } catch (e) {}
const persist = () => { try { localStorage.setItem('bf.save', JSON.stringify(save)); } catch (e) {} };

// ---------------- renderer ----------------
const canvas = $('#c');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(65, 1, 0.1, 4000);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const FOG = new T.Color('#e8b487');
scene.fog = new T.Fog(FOG, 160, 1150);
const sunDir = new T.Vector3(-0.55, 0.32, -0.77).normalize();
const sky = new T.Mesh(new T.SphereGeometry(3000, 32, 16), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: sunDir } },
  vertexShader: 'varying vec3 vd;void main(){vd=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform vec3 sun;varying vec3 vd;void main(){float h=vd.y;vec3 top=vec3(.30,.48,.74),mid=vec3(.95,.74,.53),low=vec3(.91,.70,.53);vec3 c=mix(mid,top,smoothstep(0.,.5,h));c=mix(low,c,smoothstep(-.05,.04,h));float s=max(dot(vd,sun),0.);c+=vec3(1.,.62,.3)*pow(s,6.)*.5+vec3(1.,.93,.75)*pow(s,600.)*3.;gl_FragColor=vec4(c,1.);}'
}));
sky.renderOrder = -1; scene.add(sky);
scene.add(new T.HemisphereLight(0xffe0bd, 0x8a5536, 0.62));
const sun = new T.DirectionalLight(0xffc489, 0.95);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 500 });
sun.shadow.bias = -0.0008; scene.add(sun, sun.target);
const flashLight = new T.PointLight(0xffc070, 0, 14); scene.add(flashLight);

// ---------------- caches / builders ----------------
const MC = {}, GC = {};
const mat = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); return MC[k] || (MC[k] = new T.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o))); };
const bgeo = (w, h, d) => { const k = 'b' + w + ',' + h + ',' + d; return GC[k] || (GC[k] = new T.BoxGeometry(w, h, d)); };
const cgeo = (a, b, h, s) => { const k = 'c' + a + ',' + b + ',' + h + ',' + s; return GC[k] || (GC[k] = new T.CylinderGeometry(a, b, h, s)); };
function bx(w, h, d, c, x = 0, y = 0, z = 0, p = scene) { const m = new T.Mesh(bgeo(w, h, d), mat(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; }
function cy(a, b, h, s, c, x = 0, y = 0, z = 0, p = scene) { const m = new T.Mesh(cgeo(a, b, h, s), mat(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; }
function textCanvas(txt, o = {}) {
  const { w = 512, h = 128, bg = '#3b2414', fg = '#f3d9a4', size = 64, border = '#c89b5a', font = 'Rye' } = o;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  if (border) { x.strokeStyle = border; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12); }
  x.fillStyle = fg; x.font = `${size}px ${font}, Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (o.stroke) { x.lineWidth = 8; x.strokeStyle = o.stroke; x.strokeText(txt, w / 2, h / 2 + 4, w - 24); }
  x.fillText(txt, w / 2, h / 2 + 4, w - 24); return cv;
}
const tex = cv => { const t = new T.CanvasTexture(cv); t.anisotropy = 4; return t; };
function tagSprite(txt, col = '#fff3d2') {
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex(textCanvas(txt, { w: 512, h: 96, bg: null, border: null, fg: col, size: 52, stroke: '#2a1206', font: 'Alegreya Sans' })), depthTest: false, transparent: true }));
  s.scale.set(3.2, 0.6, 1); s.renderOrder = 10; return s;
}

// ---------------- terrain ----------------
const WS = 1600, HALF = 800, HN = 256, CELL = WS / HN, HW = HN + 1, LIMIT = 740;
const TOWN = { x: 0, z: -90 };
const BOARD = { x: -11, z: -98 };
const HIDE = [{ n: 'Buzzard Canyon', x: -560, z: -470 }, { n: 'Coyote Mesa Camp', x: 540, z: -520 }, { n: 'Old Silver Mine', x: -620, z: 520 }, { n: 'Redrock Ruins', x: 640, z: 460 }];
function rawH(x, z) { const e = Math.max(Math.abs(x), Math.abs(z)); return fbm(x / 230 + 11, z / 230 + 7) * 40 + fbm(x / 48 + 3, z / 48) * 5 - 19 + smooth(560, 795, e) * 95; }
HIDE.forEach(o => o.h = rawH(o.x, o.z));
function flatH(x, z) {
  let h = rawH(x, z), d = Math.hypot(x - TOWN.x, z - TOWN.z); h = lerp(0, h, smooth(118, 200, d));
  for (const o of HIDE) { d = Math.hypot(x - o.x, z - o.z); h = lerp(o.h, h, smooth(48, 100, d)); }
  return h;
}
// railroad loop
const TC = { x: 0, z: 300 }, TRX = 460, TRZ = 320, TN = 720, TP = [];
for (let i = 0; i < TN; i++) { const a = i / TN * Math.PI * 2; const x = TC.x + TRX * Math.cos(a) + 40 * Math.sin(3 * a), z = TC.z + TRZ * Math.sin(a) - 25 * Math.cos(2 * a); TP.push({ x, z, y: flatH(x, z) }); }
for (let pass = 0; pass < 4; pass++) { const ys = TP.map(p => p.y); for (let i = 0; i < TN; i++) { let s = 0; for (let k = -22; k <= 22; k++) s += ys[(i + k + TN) % TN]; TP[i].y = s / 45; } }
let TL = 0; TP.forEach((p, i) => { p.s = TL; const q = TP[(i + 1) % TN]; TL += Math.hypot(q.x - p.x, q.z - p.z); });
TP.push({ x: TP[0].x, z: TP[0].z, y: TP[0].y, s: TL });
function trackAt(s) {
  s = ((s % TL) + TL) % TL; let lo = 0, hi = TN; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TP[m].s <= s) lo = m; else hi = m; }
  const a = TP[lo], b = TP[lo + 1], t = (s - a.s) / (b.s - a.s || 1);
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t), yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}
function distTrack(x, z) {
  const e = Math.hypot((x - TC.x) / TRX, (z - TC.z) / TRZ); if (Math.abs(e - 1) > 0.36) return { d: 999, y: 0 };
  let best = 1e9, by = 0; for (let i = 0; i < TN; i++) { const p = TP[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; by = p.y; } }
  return { d: Math.sqrt(best), y: by };
}
const H = new Float32Array(HW * HW);
for (let iz = 0; iz < HW; iz++) for (let ix = 0; ix < HW; ix++) {
  const x = -HALF + ix * CELL, z = -HALF + iz * CELL; let h = flatH(x, z); const t = distTrack(x, z);
  if (t.d < 60) h = lerp(t.y - 0.15, h, smooth(5, 46, t.d)); H[iz * HW + ix] = h;
}
function hAt(x, z) {
  const gx = clamp((x + HALF) / CELL, 0, HN - 0.0001), gz = clamp((z + HALF) / CELL, 0, HN - 0.0001), ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * HW + ix;
  return lerp(lerp(H[i], H[i + 1], fx), lerp(H[i + HW], H[i + HW + 1], fx), fz);
}

// ---------------- colliders ----------------
const CG = new Map(), CGS = 32;
function addCol(c) {
  const [x0, z0, x1, z1] = c.t === 'c' ? [c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r] : [c.x0, c.z0, c.x1, c.z1];
  for (let gx = Math.floor((x0 - 3) / CGS); gx <= Math.floor((x1 + 3) / CGS); gx++) for (let gz = Math.floor((z0 - 3) / CGS); gz <= Math.floor((z1 + 3) / CGS); gz++) {
    const k = gx + ',' + gz; if (!CG.has(k)) CG.set(k, []); CG.get(k).push(c);
  }
}
function collide(p, rad) {
  const cell = CG.get(Math.floor(p.x / CGS) + ',' + Math.floor(p.z / CGS)); let hit = false;
  if (cell) for (const c of cell) {
    if (c.t === 'c') { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + rad; if (d < m && d > 1e-4) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; hit = true; } }
    else {
      const cx = clamp(p.x, c.x0, c.x1), cz = clamp(p.z, c.z0, c.z1), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d < rad) {
        hit = true;
        if (d > 1e-4) { p.x = cx + dx / d * rad; p.z = cz + dz / d * rad; }
        else { const o = [p.x - c.x0, c.x1 - p.x, p.z - c.z0, c.z1 - p.z], m = Math.min(...o), i = o.indexOf(m); if (i === 0) p.x = c.x0 - rad; else if (i === 1) p.x = c.x1 + rad; else if (i === 2) p.z = c.z0 - rad; else p.z = c.z1 + rad; }
      }
    }
  }
  p.x = clamp(p.x, -LIMIT, LIMIT); p.z = clamp(p.z, -LIMIT, LIMIT); return hit;
}
const blocked = (x, z, r) => { const p = { x, z }; collide(p, r); return Math.hypot(p.x - x, p.z - z) > 0.01; };

// ---------------- world build ----------------
const MESAS = [], FIRES = [], WEEDS = [];
let mapImg = null, STATION_S = 0;
function buildTerrain() {
  const g = new T.PlaneGeometry(WS, WS, HN, HN); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { const ix = Math.round((pos.getX(i) + HALF) / CELL), iz = Math.round((pos.getZ(i) + HALF) / CELL); pos.setY(i, H[iz * HW + ix]); }
  g.computeVertexNormals();
  const nrm = g.attributes.normal, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [r, gg, b] = groundColor(pos.getX(i), pos.getZ(i), pos.getY(i), nrm.getY(i));
    col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })); m.receiveShadow = true; scene.add(m);
  const ring = new T.Mesh(new T.RingGeometry(1120, 6000, 48, 1), mat('#c98d5c')); ring.rotation.x = -Math.PI / 2; ring.position.y = 62; scene.add(ring);
}
function groundColor(x, z, y, ny) {
  const n = fbm(x / 35, z / 35), n2 = vnoise(x / 9, z / 9);
  let c = [lerp(.86, .78, n), lerp(.64, .47, n), lerp(.42, .3, n)];
  const red = smooth(8, 40, y); c = [lerp(c[0], .74, red), lerp(c[1], .4, red), lerp(c[2], .26, red)];
  const sl = clamp((1 - ny) * 4, 0, 1); c = c.map((v, i) => lerp(v, [.62, .36, .24][i], sl));
  const td = distTrack(x, z).d; if (td < 5) c = [.55, .45, .38];
  if (Math.abs(z - TOWN.z) < 9 && Math.abs(x - TOWN.x) < 85) c = [.74, .55, .37];
  const k = 0.93 + n2 * 0.12; return c.map(v => v * k);
}
function buildTrack() {
  const ties = new T.InstancedMesh(bgeo(2.6, 0.16, 0.45), mat('#5a3d28'), Math.ceil(TL / 1.6));
  const d = new T.Object3D(); let n = 0;
  for (let s = 0; s < TL; s += 1.6) { const p = trackAt(s); d.position.set(p.x, p.y + 0.05, p.z); d.rotation.set(0, p.yaw, 0); d.updateMatrix(); ties.setMatrixAt(n++, d.matrix); }
  ties.count = n; ties.receiveShadow = true; scene.add(ties);
  for (const side of [-0.75, 0.75]) {
    const v = [], idx = [];
    for (let i = 0; i <= TN; i++) {
      const p = TP[i], q = TP[(i + 1) % TN], yaw = Math.atan2(q.x - p.x, q.z - p.z), cx = Math.cos(yaw), sx = -Math.sin(yaw);
      const bx_ = p.x + cx * side, bz = p.z + sx * side;
      v.push(bx_ - cx * .06, p.y + .28, bz - sx * .06, bx_ + cx * .06, p.y + .28, bz + sx * .06, bx_ + cx * .06, p.y + .12, bz + sx * .06);
      if (i < TN) { const a = i * 3, b = a + 3; idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
    scene.add(new T.Mesh(g, new T.MeshLambertMaterial({ color: '#77736e', side: T.DoubleSide })));
  }
  // station
  let bi = 0, bd = 1e9; TP.forEach((p, i) => { const dd = Math.hypot(p.x - 40, p.z - 0); if (dd < bd) { bd = dd; bi = i; } });
  const st = trackAt(TP[bi].s); STATION_S = TP[bi].s;
  let nx = Math.cos(st.yaw), nz = -Math.sin(st.yaw); if (nz * (TOWN.z - st.z) + nx * (TOWN.x - st.x) < 0) { nx = -nx; nz = -nz; }
  const g = new T.Group(); g.position.set(st.x + nx * 4.6, st.y, st.z + nz * 4.6); g.rotation.y = st.yaw; scene.add(g);
  bx(4, 1, 28, '#6b4a2e', 0, 0.5, 0, g);
  const dep = new T.Group(); dep.position.set(st.x + nx * 12, st.y, st.z + nz * 12); dep.rotation.y = Math.atan2(-nx, -nz); scene.add(dep);
  bx(12, 4.5, 7, '#8a5f3a', 0, 2.25, 0, dep); bx(13.5, 0.4, 9, '#4a2e1c', 0, 4.7, 0.6, dep);
  const sg = new T.Mesh(new T.PlaneGeometry(7, 1.2), new T.MeshBasicMaterial({ map: tex(textCanvas('DRY GULCH', { size: 70 })) })); sg.position.set(0, 3.6, 3.56); dep.add(sg);
  addCol({ t: 'c', x: dep.position.x, z: dep.position.z, r: 5.5 });
}
function building(x, face, w, h, c, sign, trim = '#4a2e1c') {
  const d = 14, zc = TOWN.z - face * 21;
  const g = new T.Group(); g.position.set(x, 0, zc); g.rotation.y = face > 0 ? 0 : Math.PI; scene.add(g);
  bx(w, h, d, c, 0, h / 2, 0, g);
  bx(w + 0.3, 1.8, 0.4, c, 0, h + 0.9, d / 2 - 0.1, g);
  bx(w + 0.6, 0.25, 0.6, trim, 0, h + 1.85, d / 2 - 0.1, g);
  const sm = new T.Mesh(new T.PlaneGeometry(Math.min(w * 0.85, 12), 1.35), new T.MeshLambertMaterial({ map: tex(textCanvas(sign, { size: 66 })) }));
  sm.position.set(0, h + 0.55, d / 2 + 0.12); g.add(sm);
  bx(w, 0.25, 3.2, '#6b4a2e', 0, 0.12, d / 2 + 1.6, g);
  bx(w + 0.3, 0.18, 3.6, trim, 0, 3.5, d / 2 + 1.7, g);
  for (const px of [-w / 2 + 0.25, -w / 6, w / 6, w / 2 - 0.25]) bx(0.2, 3.4, 0.2, '#5a3b22', px, 1.75, d / 2 + 3.2, g);
  bx(1.6, 2.6, 0.1, '#2a1a10', 0, 1.3, d / 2 + 0.03, g);
  for (const wx of [-w / 4 - 0.4, w / 4 + 0.4]) { bx(1.4, 1.4, 0.1, '#1b2630', wx, 1.7, d / 2 + 0.04, g); if (h > 6.5) bx(1.2, 1.3, 0.1, '#1b2630', wx, h - 2, d / 2 + 0.04, g); }
  // barrels and hitching rail
  if (rnd() < 0.7) { cy(0.45, 0.45, 1.1, 10, '#7a4a26', w / 2 - 1, 0.8, d / 2 + 2.2, g); }
  bx(3.5, 0.15, 0.15, '#5a3b22', -w / 4, 1.0, d / 2 + 4.8, g); bx(0.15, 1, 0.15, '#5a3b22', -w / 4 - 1.6, 0.5, d / 2 + 4.8, g); bx(0.15, 1, 0.15, '#5a3b22', -w / 4 + 1.6, 0.5, d / 2 + 4.8, g);
  addCol({ t: 'b', x0: x - w / 2, x1: x + w / 2, z0: zc - d / 2, z1: zc + d / 2 });
}
let boardMesh = null;
function buildTown() {
  [[-44, 16, 9, '#8b5a36', 'SALOON'], [-21, 12, 7, '#7a6a58', 'SHERIFF'], [1, 13, 8, '#9c8c74', 'BANK'], [24, 15, 11, '#6f4a33', 'HOTEL'], [47, 10, 7, '#5d5148', 'UNDERTAKER']]
    .forEach(b => building(b[0], 1, b[1], b[2], b[3], b[4]));
  [[-44, 14, 7, '#a0703f', 'GENERAL STORE'], [-21, 16, 8, '#7b3f2a', 'LIVERY'], [0, 10, 6, '#8a7a5c', 'BARBER'], [20, 12, 7, '#5b4636', 'GUNSMITH'], [42, 13, 7, '#7d6a4a', 'POST OFFICE']]
    .forEach(b => building(b[0], -1, b[1], b[2], b[3], b[4], '#3d2a1c'));
  // bounty board
  const g = new T.Group(); g.position.set(BOARD.x, 0, BOARD.z); scene.add(g);
  bx(0.25, 3, 0.25, '#4a2e1c', -1.6, 1.5, 0, g); bx(0.25, 3, 0.25, '#4a2e1c', 1.6, 1.5, 0, g);
  bx(3.6, 2, 0.15, '#6b4a2e', 0, 2, 0, g); bx(4, 0.2, 0.6, '#3d2a1c', 0, 3.1, 0, g);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 280; const x = cv.getContext('2d');
  x.fillStyle = '#6b4a2e'; x.fillRect(0, 0, 512, 280);
  for (let i = 0; i < 3; i++) { x.save(); x.translate(90 + i * 166, 140); x.rotate((i - 1) * 0.06); x.fillStyle = '#ecd6a4'; x.fillRect(-70, -110, 140, 220); x.fillStyle = '#9e2a1d'; x.font = '34px Rye, serif'; x.textAlign = 'center'; x.fillText('WANTED', 0, -72); x.fillStyle = '#c7a46a'; x.fillRect(-45, -55, 90, 80); x.fillStyle = '#2a1a0f'; x.font = '26px Rye, serif'; x.fillText('$' + (150 + i * 100), 0, 70); x.restore(); }
  boardMesh = new T.Mesh(new T.PlaneGeometry(3.4, 1.86), new T.MeshLambertMaterial({ map: tex(cv) })); boardMesh.position.set(0, 2, 0.09); g.add(boardMesh);
  addCol({ t: 'b', x0: BOARD.x - 1.8, x1: BOARD.x + 1.8, z0: BOARD.z - 0.3, z1: BOARD.z + 0.3 });
  const bs = tagSprite('BOUNTIES', '#ffd27a'); bs.position.set(0, 4, 0); bs.scale.set(3.6, 0.7, 1); g.add(bs);
  // water tower
  const wt = new T.Group(); wt.position.set(-68, 0, -62); scene.add(wt);
  for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) bx(0.3, 8, 0.3, '#4a2e1c', a, 4, b, wt);
  cy(2.6, 2.6, 4, 12, '#7a5030', 0, 10, 0, wt); const cn = new T.Mesh(new T.ConeGeometry(2.9, 1.6, 12), mat('#4a2e1c')); cn.position.y = 12.8; cn.castShadow = true; wt.add(cn);
  addCol({ t: 'c', x: -68, z: -62, r: 2.6 });
  // welcome sign & wagons
  const ws = new T.Group(); ws.position.set(-92, 0, TOWN.z + 8); ws.rotation.y = -Math.PI / 2; scene.add(ws);
  bx(0.25, 3.2, 0.25, '#4a2e1c', -2, 1.6, 0, ws); bx(0.25, 3.2, 0.25, '#4a2e1c', 2, 1.6, 0, ws);
  const wsm = new T.Mesh(new T.PlaneGeometry(4.4, 1.1), new T.MeshLambertMaterial({ map: tex(textCanvas('DRY GULCH  pop. 64', { size: 50 })), side: T.DoubleSide })); wsm.position.set(0, 2.6, 0); ws.add(wsm);
  wagon(60, TOWN.z + 12, 0.4); wagon(-30, TOWN.z - 8, 1.7);
  for (let i = 0; i < 14; i++) { const x = rr(-75, 70), z = TOWN.z + (rnd() < .5 ? -1 : 1) * rr(8.5, 10); cy(0.45, 0.45, 1.1, 10, '#6e4224', x, 0.55, z); addCol({ t: 'c', x, z, r: 0.5 }); }
}
function wagon(x, z, rot, y = hAt(x, z)) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = rot; scene.add(g);
  bx(2, 0.7, 4, '#7a5030', 0, 1.2, 0, g); bx(2.2, 0.1, 4.2, '#4a2e1c', 0, 0.85, 0, g);
  for (const [a, b] of [[-1.1, -1.3], [1.1, -1.3], [-1.1, 1.3], [1.1, 1.3]]) { const w = new T.Mesh(new T.TorusGeometry(0.55, 0.08, 4, 10), mat('#3a2416')); w.position.set(a, 0.6, b); w.rotation.y = Math.PI / 2; g.add(w); }
  const cov = new T.Mesh(new T.CylinderGeometry(1.15, 1.15, 3.6, 10, 1, true, 0, Math.PI), mat('#ece0c8', { side: T.DoubleSide })); cov.rotation.order = 'ZYX'; cov.rotation.set(Math.PI / 2, 0, Math.PI / 2); cov.position.y = 1.55; g.add(cov);
  addCol({ t: 'c', x, z, r: 1.9 });
}
function mesa(x, z, r, h) {
  const y = hAt(x, z) - 4, g = new T.Group(); g.position.set(x, y, z); g.rotation.y = rnd() * 6; scene.add(g);
  const cols = ['#b4532c', '#c8693a', '#a6462a', '#d07c48']; let yy = 0;
  [[1, 0.46], [0.9, 0.3], [0.8, 0.24]].forEach(([s, f], i) => { const hh = h * f; const m = new T.Mesh(cgeo(r * (s - 0.05), r * s, hh, 9), mat(cols[(i + (rnd() * 4 | 0)) % 4])); m.position.y = yy + hh / 2; m.castShadow = m.receiveShadow = true; g.add(m); yy += hh; });
  addCol({ t: 'c', x, z, r: r * 0.98 }); MESAS.push({ x, z, r });
}
function tent(x, z, rot, y) { const m = new T.Mesh(new T.ConeGeometry(3, 3.2, 4), mat(pick(['#d8c8a8', '#c9b48a', '#b9a27a']))); m.position.set(x, y + 1.5, z); m.rotation.y = rot + Math.PI / 4; m.castShadow = true; scene.add(m); addCol({ t: 'c', x, z, r: 2.1 }); }
function crates(x, z, y) { bx(1.2, 1.2, 1.2, '#a87b45', x, y + 0.6, z); if (rnd() < .6) bx(1.1, 1.1, 1.1, '#9a6d3a', x + 0.3, y + 1.75, z - 0.1); addCol({ t: 'c', x, z, r: 0.95 }); }
function campfire(x, z, y) {
  for (let i = 0; i < 3; i++) { const l = bx(0.25, 0.25, 1.6, '#3a2416', x, y + 0.15, z); l.rotation.y = i * 1.05; }
  const f = new T.Mesh(new T.ConeGeometry(0.55, 1.4, 6), new T.MeshBasicMaterial({ color: '#ff9a2e' })); f.position.set(x, y + 0.75, z); scene.add(f);
  const f2 = new T.Mesh(new T.ConeGeometry(0.3, 0.9, 5), new T.MeshBasicMaterial({ color: '#ffe17a' })); f2.position.set(x, y + 0.6, z); scene.add(f2);
  FIRES.push(f, f2); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; bx(0.4, 0.3, 0.4, '#6d6258', x + Math.cos(a) * 1.1, y + 0.15, z + Math.sin(a) * 1.1); }
}
function buildHideouts() {
  for (const H of HIDE) {
    const y = H.h;
    if (H.n === 'Buzzard Canyon') { mesa(H.x - 62, H.z + 5, 34, 55); mesa(H.x + 64, H.z - 6, 36, 62); mesa(H.x - 50, H.z - 60, 26, 48); }
    if (H.n === 'Coyote Mesa Camp') { mesa(H.x + 20, H.z - 66, 40, 70); }
    if (H.n === 'Old Silver Mine') {
      mesa(H.x - 30, H.z + 60, 44, 60);
      const fr = new T.Group(); fr.position.set(H.x - 18, y, H.z + 22); fr.rotation.y = Math.atan2(12, -38); scene.add(fr);
      bx(4.6, 4.4, 1, '#121010', 0, 2.2, 0, fr); bx(0.5, 4.8, 0.5, '#5a3b22', -2.4, 2.4, 0.5, fr); bx(0.5, 4.8, 0.5, '#5a3b22', 2.4, 2.4, 0.5, fr); bx(5.6, 0.6, 0.6, '#5a3b22', 0, 4.9, 0.5, fr);
      const s = new T.Mesh(new T.PlaneGeometry(3.6, 0.8), new T.MeshLambertMaterial({ map: tex(textCanvas('SILVER MINE', { size: 56 })) })); s.position.set(0, 5.8, 0.85); fr.add(s);
    }
    if (H.n === 'Redrock Ruins') {
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + rr(-.2, .2), d = rr(16, 24), x = H.x + Math.cos(a) * d, z = H.z + Math.sin(a) * d, w = rr(4, 8), hh = rr(1.5, 5); const m = bx(w, hh, 1, '#b97a52', x, y + hh / 2, z); m.rotation.y = -a + Math.PI / 2; addCol({ t: 'c', x, z, r: 1.4 }); }
      mesa(H.x + 70, H.z + 40, 30, 46);
    }
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + rr(0, 1), d = rr(11, 17); tent(H.x + Math.cos(a) * d, H.z + Math.sin(a) * d, rr(0, 6), y); }
    campfire(H.x + 2, H.z + 3, y);
    for (let i = 0; i < 4; i++) { const a = rr(0, 6.28), d = rr(6, 20); crates(H.x + Math.cos(a) * d, H.z + Math.sin(a) * d, y); }
    wagon(H.x - 8, H.z - 9, rr(0, 6), y);
  }
}
function buildNature() {
  for (let i = 0, n = 0; i < 900 && n < 44; i++) {
    const x = rr(-720, 720), z = rr(-720, 720), r = rr(16, 46), h = rr(24, 70);
    if (Math.hypot(x - TOWN.x, z - TOWN.z) < 220 + r) continue; if (distTrack(x, z).d < r + 26) continue;
    if (HIDE.some(o => Math.hypot(x - o.x, z - o.z) < r + 70)) continue; if (MESAS.some(m => Math.hypot(x - m.x, z - m.z) < r + m.r + 30)) continue;
    mesa(x, z, r, h); n++;
  }
  const ok = (x, z, town = 105) => Math.hypot(x - TOWN.x, z - TOWN.z) > town && distTrack(x, z).d > 7 && !HIDE.some(o => Math.hypot(x - o.x, z - o.z) < 26) && !blocked(x, z, 1);
  const d = new T.Object3D(), col = new T.Color();
  // cacti
  const CN = 320, trunkG = new T.CylinderGeometry(0.3, 0.36, 1, 7); trunkG.translate(0, 0.5, 0);
  const armH = new T.CylinderGeometry(0.2, 0.2, 1, 6); armH.rotateZ(Math.PI / 2); armH.translate(0.5, 0, 0);
  const armV = new T.CylinderGeometry(0.22, 0.2, 1, 6); armV.translate(0, 0.5, 0);
  const cm = mat('#5d7a3a'), tr = new T.InstancedMesh(trunkG, cm, CN), ah = new T.InstancedMesh(armH, cm, CN * 2), av = new T.InstancedMesh(armV, cm, CN * 2);
  let ci = 0, ai = 0;
  for (let i = 0; i < 3000 && ci < CN; i++) {
    const x = rr(-740, 740), z = rr(-740, 740); if (!ok(x, z, 95)) continue; const y = hAt(x, z) - 0.2, h = rr(2.4, 5.6), ry = rr(0, 6.28);
    d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.scale.set(1, h, 1); d.updateMatrix(); tr.setMatrixAt(ci++, d.matrix);
    for (const side of [0, Math.PI]) if (rnd() < 0.62) {
      const a = ry + side, dx = Math.cos(a), dz = -Math.sin(a), ay = y + h * rr(0.35, 0.6), L = rr(0.5, 0.9);
      d.position.set(x + dx * 0.22, ay, z + dz * 0.22); d.rotation.set(0, a, 0); d.scale.set(L, 1, 1); d.updateMatrix(); ah.setMatrixAt(ai, d.matrix);
      d.position.set(x + dx * (0.22 + L), ay - 0.1, z + dz * (0.22 + L)); d.rotation.set(0, 0, 0); d.scale.set(1, rr(0.8, 1.7), 1); d.updateMatrix(); av.setMatrixAt(ai++, d.matrix);
    }
    addCol({ t: 'c', x, z, r: 0.45 });
  }
  tr.count = ci; ah.count = ai; av.count = ai; [tr, ah, av].forEach(m => { m.castShadow = true; m.receiveShadow = true; scene.add(m); });
  // rocks
  const RN = 420, rocks = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), mat('#ffffff'), RN); let ri = 0;
  for (let i = 0; i < 4000 && ri < RN; i++) {
    const x = rr(-760, 760), z = rr(-760, 760); if (!ok(x, z)) continue; const s = rnd() < 0.15 ? rr(2, 4.5) : rr(0.4, 1.6);
    d.position.set(x, hAt(x, z) - s * 0.25, z); d.rotation.set(rr(0, 3), rr(0, 6), rr(0, 3)); d.scale.set(s * rr(0.8, 1.4), s * rr(0.6, 1), s * rr(0.8, 1.4)); d.updateMatrix();
    rocks.setMatrixAt(ri, d.matrix); col.set(pick(['#a5684a', '#8f5a40', '#b98563', '#7d5845'])); rocks.setColorAt(ri++, col);
    if (s > 1.3) addCol({ t: 'c', x, z, r: s * 0.9 });
  }
  rocks.count = ri; rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);
  // scrub
  const SN = 700, scrub = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), mat('#ffffff'), SN); let si = 0;
  for (let i = 0; i < 5000 && si < SN; i++) {
    const x = rr(-770, 770), z = rr(-770, 770); if (!ok(x, z, 60)) continue; const s = rr(0.35, 0.95);
    d.position.set(x, hAt(x, z) + s * 0.2, z); d.rotation.set(0, rr(0, 6), 0); d.scale.set(s * 1.3, s * 0.8, s * 1.3); d.updateMatrix();
    scrub.setMatrixAt(si, d.matrix); col.set(pick(['#8a8a4a', '#7a7a42', '#9a8e55', '#6f6f3c'])); scrub.setColorAt(si++, col);
  }
  scrub.count = si; scrub.castShadow = true; scene.add(scrub);
  // tumbleweeds
  for (let i = 0; i < 14; i++) { const m = new T.Mesh(new T.IcosahedronGeometry(0.6, 1), new T.MeshLambertMaterial({ color: '#a8874f', wireframe: true })); scene.add(m); WEEDS.push({ m, x: rr(-500, 500), z: rr(-500, 500), v: rr(3, 6) }); }
}
function buildMapImage() {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), img = x.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const wx = -HALF + (i + .5) / S * WS, wz = -HALF + (j + .5) / S * WS, h = hAt(wx, wz), hx = hAt(wx + 4, wz) - h;
    const n = fbm(wx / 35, wz / 35); let c = [lerp(219, 199, n), lerp(163, 120, n), lerp(107, 77, n)];
    const red = smooth(8, 40, h); c = [lerp(c[0], 189, red), lerp(c[1], 102, red), lerp(c[2], 66, red)]; const sh = clamp(1 - hx * 0.08, 0.7, 1.2);
    const k = (j * S + i) * 4; img.data[k] = c[0] * sh; img.data[k + 1] = c[1] * sh; img.data[k + 2] = c[2] * sh; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const m = v => (v + HALF) / WS * S;
  x.fillStyle = '#8f3f22'; for (const o of MESAS) { x.beginPath(); x.arc(m(o.x), m(o.z), o.r / WS * S, 0, 7); x.fill(); }
  x.strokeStyle = '#3a2a20'; x.lineWidth = 2; x.setLineDash([4, 3]); x.beginPath(); TP.forEach((p, i) => i ? x.lineTo(m(p.x), m(p.z)) : x.moveTo(m(p.x), m(p.z))); x.stroke(); x.setLineDash([]);
  x.fillStyle = '#5a3820'; x.fillRect(m(-56), m(TOWN.z - 30), 112 / WS * S, 60 / WS * S);
  x.font = 'bold 13px Alegreya Sans, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#2a1a0f';
  x.fillText('Dry Gulch', m(TOWN.x), m(TOWN.z) + 22);
  HIDE.forEach(o => { x.fillStyle = '#2a1a0f'; x.beginPath(); x.moveTo(m(o.x), m(o.z) - 6); x.lineTo(m(o.x) + 6, m(o.z) + 5); x.lineTo(m(o.x) - 6, m(o.z) + 5); x.fill(); x.fillText(o.n, m(o.x), m(o.z) + 18); });
  mapImg = cv;
}

// ---------------- train ----------------
const CARS = [{ n: 'loco', len: 10, deck: 4.0 }, { n: 'tender', len: 6, deck: 2.75 }, { n: 'gon', len: 11, deck: 1.45 }, { n: 'gon', len: 11, deck: 1.45 }, { n: 'gon', len: 11, deck: 1.45 }, { n: 'cab', len: 8, deck: 3.85 }];
{ let o = 0; CARS.forEach(c => { c.off = o + c.len / 2; o += c.len + 1.4; }); }
const CT = CARS.map(() => ({ x: 0, y: 0, z: 0, yaw: 0 })), CPv = CARS.map(() => ({ x: 0, y: 0, z: 0, yaw: 0 }));
let stackPos = new T.Vector3();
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
    else if (c.n === 'gon') {
      bx(2.6, 0.2, L, '#6e3b22', 0, 1.35, 0, g);
      for (const sx of [-1.3, 1.3]) bx(0.12, 0.9, L, '#8a4a2a', sx, 1.9, 0, g);
      for (const sz of [-L / 2, L / 2]) bx(2.6, 0.9, 0.12, '#8a4a2a', 0, 1.9, sz, g);
      bx(1, 1, 1, '#a87b45', 0.65, 1.95, L / 2 - 1.3, g); bx(1, 1, 1, '#a87b45', -0.65, 1.95, -L / 2 + 1.8, g);
    } else { bx(2.6, 0.2, L, '#6e3b22', 0, 1.35, 0, g); bx(2.5, 2.4, L - 2, '#8f2a1c', 0, 2.65, 0, g); bx(2.8, 0.15, L - 1.4, '#3a2416', 0, 3.85, 0, g); bx(1.4, 0.9, 2, '#8f2a1c', 0, 4.3, 0, g); }
  });
}
function placeTrain(s) {
  CARS.forEach((c, i) => { CPv[i] = Object.assign({}, CT[i]); const p = trackAt(s - c.off); CT[i] = { x: p.x, y: p.y + 0.1, z: p.z, yaw: p.yaw }; c.g.position.set(p.x, p.y + 0.1, p.z); c.g.rotation.y = p.yaw; });
  const l = CT[0]; stackPos.set(l.x + Math.sin(l.yaw) * 3.4, l.y + 5, l.z + Math.cos(l.yaw) * 3.4);
}
const toLocal = (t, x, z) => { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.yaw), s = Math.sin(t.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
const toWorld = (t, lx, lz) => { const c = Math.cos(t.yaw), s = Math.sin(t.yaw); return [t.x + lx * c + lz * s, t.z - lx * s + lz * c]; };
function carUnder(x, z, y) {
  let g = hAt(x, z), car = -1;
  for (let i = 0; i < CARS.length; i++) { const t = CT[i]; if (Math.abs(t.x - x) > 9 || Math.abs(t.z - z) > 9) continue; const [lx, lz] = toLocal(t, x, z);
    if (Math.abs(lx) < 1.35 && Math.abs(lz) < CARS[i].len / 2 - 0.1) { const d = t.y + CARS[i].deck; if (y >= d - 0.8 && d > g) { g = d; car = i; } } }
  return [g, car];
}
function pushFromTrain(p, rad) {
  for (let i = 0; i < CARS.length; i++) { const t = CT[i]; if (Math.abs(t.x - p.x) > 10 || Math.abs(t.z - p.z) > 10) continue; const [lx, lz] = toLocal(t, p.x, p.z);
    if (Math.abs(lx) < 1.4 + rad && Math.abs(lz) < CARS[i].len / 2 + 0.2 && p.y < t.y + CARS[i].deck - 0.8) { const nlx = lx < 0 ? -1.4 - rad : 1.4 + rad; const [wx, wz] = toWorld(t, nlx, lz); p.x = wx; p.z = wz; } }
}
function nearTrain(x, z, r) { for (let i = 0; i < CARS.length; i++) { const t = CT[i]; const [lx, lz] = toLocal(t, x, z); if (Math.abs(lx) < 1.4 + r && Math.abs(lz) < CARS[i].len / 2 + r) return i; } return -1; }

// ---------------- characters ----------------
function makeMan(o) {
  const g = new T.Group(), u = {};
  const leg = x => { const p = new T.Group(); p.position.set(x, 0.95, 0); bx(0.22, 0.9, 0.24, o.pants, 0, -0.45, 0, p); bx(0.24, 0.2, 0.36, '#2e1d12', 0, -0.88, 0.05, p); g.add(p); return p; };
  u.lL = leg(0.13); u.lR = leg(-0.13);
  bx(0.56, 0.62, 0.32, o.shirt, 0, 1.27, 0, g);
  if (o.vest) bx(0.6, 0.44, 0.36, o.vest, 0, 1.34, -0.01, g);
  if (o.coat) bx(0.64, 0.95, 0.38, o.coat, 0, 1.13, -0.02, g);
  bx(0.6, 0.1, 0.36, '#2e1d12', 0, 0.99, 0, g); bx(0.12, 0.1, 0.06, '#d9b45a', 0, 0.99, 0.19, g);
  bx(0.32, 0.34, 0.32, o.skin, 0, 1.78, 0, g);
  if (o.band) bx(0.34, 0.15, 0.34, o.band, 0, 1.69, 0, g);
  if (o.beard) bx(0.3, 0.12, 0.06, o.beard, 0, 1.66, 0.16, g);
  const hat = new T.Group(); hat.position.y = 1.97; g.add(hat);
  const brim = new T.Mesh(cgeo(0.46, 0.46, 0.04, 14), mat(o.hat)); brim.scale.z = 1.15; brim.castShadow = true; hat.add(brim);
  const cr = new T.Mesh(cgeo(0.2, 0.25, 0.24, 10), mat(o.hat)); cr.position.y = 0.13; cr.castShadow = true; hat.add(cr);
  const arm = x => { const p = new T.Group(); p.position.set(x, 1.53, 0); bx(0.17, 0.6, 0.19, o.coat || o.shirt, 0, -0.3, 0, p); bx(0.15, 0.14, 0.15, o.skin, 0, -0.66, 0, p); g.add(p); return p; };
  u.aL = arm(0.37); u.aR = arm(-0.37);
  u.gun = bx(0.07, 0.14, 0.38, '#1c1c1c', 0, -0.7, 0.14, u.aR);
  g.userData = u; return g;
}
function animMan(m, dt, s) {
  const u = m.userData; u.ph = (u.ph || 0) + dt * Math.min(s.spd, 9) * 1.7;
  const k = Math.min(1, s.spd / 4) * 0.85, sw = Math.sin(u.ph) * k;
  if (s.mounted) { u.lL.rotation.set(-0.45, 0, 0.6); u.lR.rotation.set(-0.45, 0, -0.6); u.aL.rotation.set(-0.7, 0, 0); }
  else { u.lL.rotation.set(sw, 0, 0); u.lR.rotation.set(-sw, 0, 0); u.aL.rotation.set(-sw * 0.8, 0, 0); }
  if (s.aim) u.aR.rotation.set(-Math.PI / 2 - (s.pitch || 0) - (s.kick || 0), 0, 0); else u.aR.rotation.set(s.mounted ? -0.7 : sw * 0.8, 0, 0);
}
function makeHorse(col) {
  const g = new T.Group(), u = {}, dark = '#241812';
  bx(0.78, 0.85, 2.0, col, 0, 1.5, 0, g);
  const neck = bx(0.42, 1.0, 0.5, col, 0, 2.05, 0.95, g); neck.rotation.x = 0.6;
  bx(0.44, 0.22, 0.5, dark, 0, 2.2, 0.75, g).rotation.x = 0.6;
  const head = bx(0.36, 0.38, 0.8, col, 0, 2.45, 1.45, g); head.rotation.x = 0.35;
  bx(0.1, 0.22, 0.1, col, 0.12, 2.75, 1.2, g); bx(0.1, 0.22, 0.1, col, -0.12, 2.75, 1.2, g);
  const tail = bx(0.16, 0.9, 0.18, dark, 0, 1.4, -1.1, g); tail.rotation.x = -0.45;
  bx(0.82, 0.14, 0.7, '#5a3218', 0, 1.97, -0.05, g); bx(0.84, 0.5, 0.06, '#5a3218', 0, 1.75, -0.05, g);
  u.legs = [];
  for (const [x, z] of [[0.26, 0.75], [-0.26, 0.75], [0.26, -0.75], [-0.26, -0.75]]) { const p = new T.Group(); p.position.set(x, 1.15, z); bx(0.18, 1.1, 0.22, col, 0, -0.55, 0, p); bx(0.2, 0.14, 0.24, dark, 0, -1.08, 0, p); g.add(p); u.legs.push(p); }
  g.userData = u; return g;
}
function animHorse(h, dt, spd) {
  const u = h.userData, a = Math.abs(spd); u.ph = (u.ph || 0) + dt * (a > 13 ? 9.5 : a * 0.95 + (a > 0.3 ? 2 : 0)) * (a > 0.2 ? 1 : 0);
  const amp = Math.min(0.75, a * 0.07), off = a > 13 ? [0, 0.5, Math.PI, Math.PI + 0.5] : [0, Math.PI, Math.PI, 0];
  u.legs.forEach((l, i) => l.rotation.x = Math.sin(u.ph + off[i]) * amp);
  h.children[0].position.y = 1.5 + (a > 13 ? Math.abs(Math.sin(u.ph)) * 0.12 : 0);
  return u.ph;
}
const HORSE_COLS = ['#6b4226', '#3b2a20', '#a8764a', '#d9cbb5', '#2a2522', '#8a5a36'];

// ---------------- effects ----------------
const PN = 600, pgeo = new T.BufferGeometry(), pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 4), pSize = new Float32Array(PN);
pgeo.setAttribute('position', new T.BufferAttribute(pPos, 3)); pgeo.setAttribute('col', new T.BufferAttribute(pCol, 4)); pgeo.setAttribute('size', new T.BufferAttribute(pSize, 1));
const pmat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { sc: { value: 600 } },
  vertexShader: 'attribute vec4 col;attribute float size;uniform float sc;varying vec4 vc;void main(){vc=col;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*sc/max(.1,-mv.z);gl_Position=projectionMatrix*mv;}',
  fragmentShader: 'varying vec4 vc;void main(){vec2 c=gl_PointCoord-.5;float d=length(c);if(d>.5)discard;gl_FragColor=vec4(vc.rgb,vc.a*(1.-d*2.));}' });
const points = new T.Points(pgeo, pmat); points.frustumCulled = false; scene.add(points);
const parts = [];
function puff(x, y, z, o) { if (parts.length >= PN) parts.shift(); parts.push(Object.assign({ x, y, z, vx: 0, vy: 0, vz: 0, life: 1, max: 1, size: 1, grow: 1, r: .8, g: .7, b: .55, a: .6, grav: 0 }, o)); }
function dust(x, y, z, n = 6, c = [.78, .62, .45]) { for (let i = 0; i < n; i++) puff(x, y, z, { vx: R(-1.5, 1.5), vy: R(0.5, 2.5), vz: R(-1.5, 1.5), life: R(.6, 1.2), max: 1.2, size: R(.5, 1), grow: 1.4, r: c[0], g: c[1], b: c[2], a: .5 }); }
function blood(x, y, z) { for (let i = 0; i < 8; i++) puff(x, y, z, { vx: R(-2, 2), vy: R(-1, 2), vz: R(-2, 2), life: .5, max: .5, size: .25, grow: .2, r: .55, g: .05, b: .03, a: .9, grav: 9 }); }
function flash(x, y, z) { puff(x, y, z, { life: .07, max: .07, size: .9, grow: 0, r: 1, g: .85, b: .4, a: 1 }); puff(x, y, z, { vy: .6, life: .7, max: .7, size: .4, grow: 1.2, r: .75, g: .72, b: .68, a: .35 }); }
const TRN = 48, trGeo = new T.BufferGeometry(), trPos = new Float32Array(TRN * 6); trGeo.setAttribute('position', new T.BufferAttribute(trPos, 3));
const tracers = new T.LineSegments(trGeo, new T.LineBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: .85 })); tracers.frustumCulled = false; scene.add(tracers);
const trLife = new Float32Array(TRN); let trI = 0;
function tracer(a, b) { const i = trI++ % TRN; trPos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); trLife[i] = 0.07; }
function updFx(dt) {
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; } p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt; }
  for (let i = 0; i < PN; i++) { const p = parts[i]; if (p) { pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z; pCol.set([p.r, p.g, p.b, p.a * Math.min(1, p.life / p.max * 2)], i * 4); pSize[i] = p.size; } else { pSize[i] = 0; } }
  pgeo.attributes.position.needsUpdate = pgeo.attributes.col.needsUpdate = pgeo.attributes.size.needsUpdate = true;
  pmat.uniforms.sc.value = renderer.domElement.height * 0.55;
  for (let i = 0; i < TRN; i++) if (trLife[i] > 0) { trLife[i] -= dt; if (trLife[i] <= 0) trPos.fill(0, i * 6, i * 6 + 6); }
  trGeo.attributes.position.needsUpdate = true;
  flashLight.intensity = Math.max(0, flashLight.intensity - dt * 30);
}

// ---------------- audio ----------------
let AC = null, master = null, NB = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.55; master.connect(AC.destination);
    NB = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; wind(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
}
function nz(dur, f0, f1, vol, type = 'lowpass', q = 1) {
  if (!AC) return; const t = AC.currentTime, s = AC.createBufferSource(); s.buffer = NB; const f = AC.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
function osc(type, f0, f1, dur, vol, delay = 0) {
  if (!AC) return; const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
const sfx = {
  shot(v = 1) { if (v < 0.02) return; nz(0.32, 5000 * (0.4 + v * 0.6), 260, 0.9 * v); osc('sine', 150, 38, 0.16, 0.8 * v); },
  click() { osc('square', 1800, 1200, 0.03, 0.15); },
  reload() { for (let i = 0; i < 6; i++) osc('square', 2200, 1500, 0.025, 0.08, i * 0.13); osc('square', 900, 600, 0.06, 0.15, 1.1); },
  hit(h) { osc('triangle', h ? 1400 : 900, h ? 700 : 500, 0.08, 0.25); },
  hurt() { nz(0.15, 800, 200, 0.4); },
  hoof(v) { if (v > 0.02) nz(0.07, 900, 200, 0.35 * v); },
  bell() { [523, 1046, 1569, 2093].forEach((f, i) => osc('sine', f, f * 0.995, 2.2 - i * 0.3, 0.35 / (i + 1))); },
  whistle(v) { if (v < 0.03) return; [440, 554, 659].forEach(f => osc('sawtooth', f * 0.98, f, 1.4, 0.05 * v)); },
  coin() { osc('square', 988, 988, 0.08, 0.12); osc('square', 1319, 1319, 0.35, 0.12, 0.08); },
  neigh() { osc('sawtooth', 700, 350, 0.6, 0.08); },
};
function wind() { const s = AC.createBufferSource(); s.buffer = NB; s.loop = true; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6; const g = AC.createGain(); g.gain.value = 0.05; s.connect(f); f.connect(g); g.connect(master); s.start(); }
const volAt = (x, y, z) => { const d = Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z); return Math.pow(clamp(1 - d / 320, 0, 1), 1.6); };

// ---------------- game state ----------------
let state = 'loading', fallbackLook = false, timeScale = 1, slowT = 0, TIME = 0;
const K = {};
const P = { x: 0, y: 0, z: TOWN.z, vx: 0, vy: 0, vz: 0, yaw: Math.PI / 2, cy: Math.PI / 2, cp: -0.1, mounted: false, hp: 100, stam: 100, ammo: 6, reload: 0, fireCd: 0, lastFire: -9, lastHurt: -9, downed: false, bleed: 0, onGround: true, onCar: -1, spd: 0, aim: false, kick: 0, holdE: 0, holdR: 0 };
const HZ = { x: 4, y: 0, z: TOWN.z + 4, yaw: Math.PI / 2, spd: 0, call: false, lastPh: 0 };
let man = null, horse = null;
const world = { en: new Map(), ts: 300, tv: 14, tw: 0, board: [null, null, null], refill: [0, 0, 0], act: null, eid: 0, pid: 0, amb: 100 };
let recvTS = null;

// ---------------- network ----------------
const Net = { mode: 'solo', me: 'me', peers: new Map(), seq: 0, ev: [], j: Date.now(), code: '', kind: '', send: null, lastSend: 0, hostId: 'me', wasHost: true };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const GAME_VERSION = '1.1';
function loadPeer() { return new Promise((res, rej) => { if (window.Peer) return res(); const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'; s.onload = () => res(); s.onerror = rej; document.head.appendChild(s); }); }
const peerId = code => 'bountyfrontier-' + code.toLowerCase();
// free peer-to-peer posse: the host's browser is the hub and relays everyone's state
async function startPeer(code, hosting) {
  try { await Promise.race([loadPeer(), sleep(10000).then(() => { throw new Error('slow'); })]); } catch (e) { return 'err'; }
  return new Promise(res => {
    let settled = false; const done = v => { if (!settled) { settled = true; clearTimeout(tm); res(v); } };
    const tm = setTimeout(() => done(hosting ? 'err' : 'nohost'), 15000);
    const conns = new Set();
    if (hosting) {
      const peer = new Peer(peerId(code)); Net.peer = peer;
      peer.on('open', () => { Net.kind = 'peer'; done('ok'); });
      peer.on('connection', c => {
        c.on('open', () => conns.add(c));
        c.on('data', d => { if (!d || typeof d !== 'object') return; if (!c.pid && d.id) c.pid = String(d.id).slice(0, 20); if (!c.pid) return; gotPeer(c.pid, d.s); const m = { id: c.pid, s: d.s }; for (const o of conns) if (o !== c && o.open) try { o.send(m); } catch (e) {} });
        c.on('close', () => { conns.delete(c); if (c.pid) { dropPeer(c.pid); for (const o of conns) if (o.open) try { o.send({ id: c.pid, bye: 1 }); } catch (e) {} } });
      });
      peer.on('error', e => { if (e.type === 'unavailable-id') { try { peer.destroy(); } catch (x) {} done('taken'); } else if (!settled) done('err'); });
      Net.send = s => { const m = { id: Net.me, s }; for (const o of conns) if (o.open) try { o.send(m); } catch (e) {} };
    } else {
      const peer = new Peer(); Net.peer = peer;
      peer.on('open', () => {
        const c = peer.connect(peerId(code), { reliable: true });
        c.on('open', () => { Net.kind = 'peer'; done('ok'); });
        c.on('data', d => { if (!d || typeof d !== 'object' || !d.id) return; const id = String(d.id).slice(0, 20); if (d.bye) dropPeer(id); else gotPeer(id, d.s); });
        c.on('close', () => { for (const id of [...Net.peers.keys()]) dropPeer(id); Net.send = () => {}; toast('The posse broke up', 'The leader left — you ride alone now'); });
        Net.send = s => { if (c.open) try { c.send({ id: Net.me, s }); } catch (e) {} };
      });
      peer.on('error', e => done(e.type === 'peer-unavailable' ? 'nohost' : 'err'));
    }
  });
}
async function startNet(code, hosting) {
  Net.code = code; Net.mode = 'posse'; Net.me = '?'; let room = null;
  try {
    if (window.claude && typeof window.claude.use === 'function') {
      const r = await Promise.race([window.claude.use('room'), sleep(9000).then(() => null)]);
      if (r) room = await Promise.race([r.join('bf-' + code.toLowerCase()), sleep(12000).then(() => null)]).catch(() => null);
    }
  } catch (e) { room = null; }
  if (room) {
    Net.kind = 'room';
    room.onPeers(ch => onRoomPeers(ch.peers), () => toast('Lost the posse connection', 'Keep riding solo, partner'));
    Net.send = s => room.presence({ s }).catch(() => {});
    for (let i = 0; i < 40 && Net.me === '?'; i++) await sleep(100);
    if (Net.me === '?') Net.me = 'p' + Math.random().toString(36).slice(2, 9);
  } else {
    Net.me = 'p' + Math.random().toString(36).slice(2, 9);
    const r = await startPeer(code, hosting);
    if (r === 'ok') return 'ok';
    if (r === 'nohost' || r === 'taken') { Net.mode = 'solo'; Net.me = 'me'; return r; }
    Net.kind = 'local';
    let bc = null; try { bc = new BroadcastChannel('bf-' + code); } catch (e) {}
    if (bc) {
      bc.onmessage = m => { const d = m.data; if (!d || d.id === Net.me) return; if (d.bye) { dropPeer(d.id); return; } gotPeer(d.id, d.s); };
      Net.send = s => { try { bc.postMessage({ id: Net.me, s }); } catch (e) {} };
      addEventListener('pagehide', () => { try { bc.postMessage({ id: Net.me, bye: 1 }); } catch (e) {} });
      setInterval(() => { const n = performance.now(); for (const [id, p] of Net.peers) if (n - p.t > 4000) dropPeer(id); }, 1000);
    } else Net.send = () => {};
  }
  return 'ok';
}
function onRoomPeers(list) {
  const seen = new Set();
  for (const p of list) {
    if (p.sameTab) { Net.me = p.peer; continue; }
    if (p.kind !== 'viewer') continue; seen.add(p.peer);
    const s = p.presence && p.presence.s; if (s && typeof s === 'object') gotPeer(p.peer, s);
  }
  for (const id of [...Net.peers.keys()]) if (!seen.has(id)) dropPeer(id);
}
function gotPeer(id, s) {
  if (!s || !Array.isArray(s.p)) return;
  let rec = Net.peers.get(id); const ev = Array.isArray(s.ev) ? s.ev : [];
  if (!rec) { rec = { seen: ev.reduce((m, e) => Math.max(m, +e.k || 0), 0), vis: null }; Net.peers.set(id, rec); feed(`${clean(s.n)} rode into the posse`); if (s.v !== GAME_VERSION && !Net.vWarn) { Net.vWarn = true; toast('Different game versions', `${clean(s.n)} is on version ${clean2(s.v || 'older', 8)}, you are on ${GAME_VERSION}. Both refresh the page.`); } }
  rec.s = s; rec.t = performance.now();
  for (const e of ev) if (+e.k > rec.seen) { rec.seen = +e.k; try { handleEv(id, e, false); } catch (err) { console.warn(err); } }
  if (s.w && id === Net.hostId && id !== Net.me) applyWorld(s.w);
}
function dropPeer(id) { const r = Net.peers.get(id); if (!r) return; if (r.vis) { scene.remove(r.vis.g); scene.remove(r.vis.horse); } Net.peers.delete(id); feed(`${clean(r.s && r.s.n)} left the posse`); }
const clean = s => String(s == null ? 'Stranger' : s).replace(/[^\w .'\-]/g, '').slice(0, 14) || 'Stranger';
function electHost() {
  if (Net.mode === 'solo') { Net.hostId = Net.me; return; }
  let best = { id: Net.me, j: Net.j };
  for (const [id, r] of Net.peers) { const j = +r.s.j || 0; if (j < best.j || (j === best.j && id < best.id)) best = { id, j }; }
  const was = Net.hostId; Net.hostId = best.id;
  if (best.id === Net.me && !Net.wasHost) { adoptHost(); }
  Net.wasHost = best.id === Net.me;
  if (was !== Net.hostId && was !== '?' && state === 'play' && Net.peers.size) feed(best.id === Net.me ? 'You lead the posse now' : 'New posse leader');
}
const isHost = () => Net.mode === 'solo' || Net.hostId === Net.me;
function emitEv(ev) { ev.k = ++Net.seq; if (Net.mode === 'posse') { Net.ev.push(ev); if (Net.ev.length > 28) Net.ev.shift(); } handleEv(Net.me, ev, true); }
function myPres() {
  const s = { v: GAME_VERSION, n: save.name, c: save.color, j: Net.j, p: [r2(P.x), r2(P.y), r2(P.z), r2(P.yaw)], a: [P.mounted ? 1 : 0, P.aim ? 1 : 0, r1(P.mounted ? HZ.spd : P.spd), P.downed ? 1 : 0, r2(P.cp)], hz: [r2(HZ.x), r2(HZ.y), r2(HZ.z), r2(HZ.yaw), r1(HZ.spd)], hp: Math.round(P.hp), $: save.money, ev: Net.ev };
  if (isHost()) s.w = packWorld();
  let txt = JSON.stringify(s); while (txt.length > 3900 && s.ev.length) { s.ev = s.ev.slice(1); txt = JSON.stringify(s); }
  return s;
}
const packPoster = b => b ? [b.id, b.ty, b.nm, b.cr, b.r, b.loc, b.tid || 0] : 0;
const unpackPoster = a => Array.isArray(a) ? { id: +a[0], ty: String(a[1]), nm: clean2(a[2]), cr: clean2(a[3], 60), r: +a[4] || 0, loc: +a[5], tid: +a[6] || 0 } : null;
const clean2 = (s, n = 30) => String(s == null ? '' : s).slice(0, n);
function packWorld() {
  const e = []; for (const x of world.en.values()) e.push(x.id, x.k, r1(x.x), r1(x.y), r1(x.z), r2(x.yaw), Math.round(x.hp / x.mx * 100), x.st, r1(x.sp), x.fireT > 0 ? 1 : 0);
  return { e, ts: r1(world.ts), tv: r1(world.tv), b: world.board.map(packPoster), a: packPoster(world.act), id: world.eid, pid: world.pid };
}
function applyWorld(w) {
  if (!w || !Array.isArray(w.e)) return;
  recvTS = +w.ts; world.tv = +w.tv || 0; world.eid = +w.id || world.eid; world.pid = +w.pid || world.pid;
  world.board = (w.b || []).slice(0, 3).map(unpackPoster); while (world.board.length < 3) world.board.push(null);
  world.act = unpackPoster(w.a);
  const seen = new Set();
  for (let i = 0; i + 9 < w.e.length; i += 10) {
    const id = +w.e[i]; seen.add(id); let e = world.en.get(id);
    if (!e) { e = { id, k: +w.e[i + 1], x: +w.e[i + 2], y: +w.e[i + 3], z: +w.e[i + 4], yaw: +w.e[i + 5], mx: 100, hp: 100, st: 0, sp: 0, fireT: 0, cd: 1, home: { x: +w.e[i + 2], z: +w.e[i + 4] } }; e.rx = e.x; e.ry = e.y; e.rz = e.z; e.ryaw = e.yaw; world.en.set(id, e); }
    e.k = +w.e[i + 1]; e.x = +w.e[i + 2]; e.y = +w.e[i + 3]; e.z = +w.e[i + 4]; e.yaw = +w.e[i + 5]; e.hp = +w.e[i + 6]; e.mx = 100; e.st = +w.e[i + 7]; e.sp = +w.e[i + 8]; if (+w.e[i + 9]) e.fireT = 0.2;
    e.boss = e.k >= 2;
  }
  for (const id of [...world.en.keys()]) if (!seen.has(id)) world.en.delete(id);
  if (world.act) { const b = world.en.get(world.act.tid); if (b) { b.name = world.act.nm; b.b = world.act.id; } }
}
function adoptHost() {
  for (const e of world.en.values()) { e.home = e.home || { x: e.x, z: e.z }; e.cd = R(1, 2); e.mx = 100; e.alert = 1; if (e.boss && world.act && e.id === world.act.tid) e.b = world.act.id; }
  if (recvTS != null) world.ts = recvTS;
  if (!world.board.some(Boolean) && !world.act) fillBoard();
}

// ---------------- bounties ----------------
const FN = ['Black Jack', 'Dusty', 'Mad Dog', 'Silver', 'Rattlesnake', 'Calico', 'One-Eyed', 'Whiskey', 'Iron', 'Lucky', 'Gentleman', 'Smiling', 'Butcher', 'Preacher', 'Kid', 'Long Tom', 'Sundown'];
const LN = ['Hollis', 'Varga', 'Crane', 'Mortimer', 'Delacroix', 'Bramble', 'Kincaid', 'Thorne', 'Vance', 'Pike', 'Rourke', 'Saddler', 'Quill', 'Harlan', 'Grimes', 'Ashby', 'Colter'];
const CR = { hideout: ['Robbed the Fort Ash bank', 'Burned a homestead to the ground', 'Rustled forty head of cattle', 'Shot a deputy in Copper Bend'],
  rider: ["Stole the mayor's prize mare", 'Held up the Tuesday stagecoach', 'Jumped bail and rode for the border', 'Swindled the land office'],
  train: ['Plans to rob the Frontier Line express', 'Gang is looting the freight cars', 'Took the mail car hostage'],
  duel: ['Called out the whole town', 'Wants you at high noon on Main Street', 'Gunslinger with nine notches'] };
const TYPES = { hideout: 'Gang hideout', rider: 'Rider on the run', train: 'Train robbery', duel: 'Duel on Main Street' };
const locName = b => b.ty === 'hideout' ? (HIDE[b.loc] || HIDE[0]).n : b.ty === 'rider' ? 'Last seen in the badlands' : b.ty === 'train' ? 'Aboard the Frontier Line' : 'Main Street, Dry Gulch';
function poster(avoid) {
  const types = ['hideout', 'rider', 'train', 'duel'].filter(t => !avoid.includes(t)); const ty = pick(types.length ? types : ['hideout']);
  const base = { hideout: 260, rider: 190, train: 300, duel: 160 }[ty];
  return { id: ++world.pid, ty, nm: pick(FN) + ' ' + pick(LN), cr: pick(CR[ty]), r: base + Math.round(R(0, 9)) * 10, loc: ty === 'hideout' ? Math.random() * HIDE.length | 0 : -1, tid: 0 };
}
function fillBoard() { for (let i = 0; i < 3; i++) if (!world.board[i]) world.board[i] = poster(world.board.filter(Boolean).map(b => b.ty)); }
function spawn(k, x, z, o = {}) {
  const id = ++world.eid; const mx = k >= 2 ? 240 : k === 1 ? 80 : 70;
  const e = Object.assign({ id, k, x, z, y: hAt(x, z), yaw: R(0, 6.28), hp: mx, mx, st: 0, home: { x, z }, cd: R(1, 2.5), sp: 0, fireT: 0, boss: k >= 2, car: -1, lx: 0, lz: 0, calm: 0, stuck: 0, wt: 0 }, o);
  e.rx = e.x; e.ry = e.y; e.rz = e.z; e.ryaw = e.yaw; world.en.set(id, e); return e;
}
function spawnBounty(b) {
  let boss;
  if (b.ty === 'hideout') { const Hd = HIDE[b.loc] || HIDE[0]; boss = spawn(2, Hd.x + 1, Hd.z - 2, { name: b.nm, b: b.id }); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, d = R(9, 24); spawn(0, Hd.x + Math.cos(a) * d, Hd.z + Math.sin(a) * d, { b: b.id }); } }
  else if (b.ty === 'rider') {
    let x = 0, z = 0; for (let i = 0; i < 60; i++) { const a = R(0, 6.28), d = R(330, 560); x = clamp(TOWN.x + Math.cos(a) * d, -650, 650); z = clamp(TOWN.z + Math.sin(a) * d, -650, 650); if (!blocked(x, z, 3)) break; }
    boss = spawn(3, x, z, { name: b.nm, b: b.id }); spawn(1, x + 6, z + 4, { b: b.id }); spawn(1, x - 5, z - 6, { b: b.id });
  } else if (b.ty === 'train') {
    boss = spawn(2, 0, 0, { name: b.nm, b: b.id, car: 3, lx: 0, lz: 0 });
    [[2, -3], [2, 3], [3, -4], [3, 4], [4, -3], [4, 3], [5, 0]].forEach(([c, lz]) => spawn(0, 0, 0, { b: b.id, car: c, lx: R(-0.6, 0.6), lz }));
  } else { boss = spawn(2, 62, TOWN.z, { name: b.nm, b: b.id, st: 4, yaw: -Math.PI / 2 }); }
  b.tid = boss.id; world.act = b;
}
function acceptBounty(i, by) {
  if (world.act || !world.board[i]) return; const b = world.board[i]; world.board[i] = null; world.refill[i] = 6; spawnBounty(b);
  hostEv({ t: 'ac', nm: b.nm, by, ty: b.ty });
}
function abandonBounty() { if (!world.act) return; const id = world.act.id; for (const [k, e] of world.en) if (e.b === id) world.en.delete(k); hostEv({ t: 'ab', nm: world.act.nm }); world.act = null; }
function completeBounty() { const b = world.act; if (!b) return; world.act = null; hostEv({ t: 'dn', nm: b.nm, r: b.r }); for (const e of world.en.values()) if (e.b === b.id && e.st !== 3) e.st = e.k === 1 ? 2 : 1; }
const hostEv = ev => emitEv(ev);
function hurtEnemy(id, d, by) {
  const e = world.en.get(+id); if (!e || e.st === 3 || e.st === 4) return; d = clamp(+d || 0, 0, 120);
  e.hp -= d; e.alert = 1; if (e.st === 0) e.st = e.k === 3 ? 2 : 1;
  for (const o of world.en.values()) if (o.b && o.b === e.b && o.st === 0) o.st = o.k === 3 ? 2 : 1;
  if (e.hp <= 0) { e.hp = 0; e.st = 3; e.deadT = 0; hostEv({ t: 'kl', e: e.id, by, nm: e.boss ? e.name : 'Outlaw', r: e.boss ? 0 : 10 }); if (world.act && e.id === world.act.tid) completeBounty(); }
}

// ---------------- host simulation ----------------
function playerTargets() {
  const out = []; if (state === 'play' && !P.downed) out.push({ id: Net.me, x: P.x, y: P.y, z: P.z, spd: P.mounted ? Math.abs(HZ.spd) : P.spd });
  for (const [id, r] of Net.peers) { const s = r.s; if (!s || !s.p || (s.a && s.a[3])) continue; out.push({ id, x: +s.p[0], y: +s.p[1], z: +s.p[2], spd: s.a ? +s.a[2] : 0 }); }
  return out;
}
function simTrain(dt) {
  const ds = ((STATION_S + 30 - world.ts) % TL + TL) % TL;
  if (world.tw > 0) { world.tw -= dt; world.tv = 0; if (world.tw <= 0) { world.ts += 0.5; hostEv({ t: 'wh' }); } }
  else { const target = ds < 140 ? lerp(1.2, 15, ds / 140) : 15; world.tv = lerp(world.tv, target, ease(1.5, dt)); if (ds < 1.2) world.tw = 9; }
  world.ts = (world.ts + world.tv * dt) % TL;
}
function simWorld(dt) {
  simTrain(dt);
  const tg = playerTargets();
  for (const e of [...world.en.values()]) simEnemy(e, dt, tg);
  for (let i = 0; i < 3; i++) if (!world.board[i]) { world.refill[i] -= dt; if (world.refill[i] <= 0) world.board[i] = poster(world.board.filter(Boolean).map(b => b.ty)); }
  if (state === 'play') {
    world.amb -= dt;
    if (world.amb <= 0) {
      world.amb = 25; const c = tg.filter(t => Math.hypot(t.x - TOWN.x, t.z - TOWN.z) > 260 && t.y > -50);
      if (c.length) { const t = pick(c); let near = false; for (const e of world.en.values()) if (e.st !== 3 && dist2(e, t) < 170) near = true;
        if (!near) { const a = R(0, 6.28); let n = 0; for (let i = 0; i < 3; i++) { const x = t.x + Math.cos(a) * 70 + R(-10, 10), z = t.z + Math.sin(a) * 70 + R(-10, 10); if (!blocked(x, z, 1)) { spawn(Math.random() < 0.34 ? 1 : 0, x, z, { st: 1, alert: 1 }); n++; } }
          if (n) { hostEv({ t: 'ms', m: 'Ambush!', s: 'Bandits on the ridge' }); world.amb = R(110, 170); } } }
    }
  }
}
function simEnemy(e, dt, tg) {
  e.fireT -= dt;
  if (e.st === 3) { e.deadT = (e.deadT || 0) + dt; if (e.deadT > 25) world.en.delete(e.id); if (e.car >= 0) placeOnCar(e); return; }
  let near = null, nd = 1e9; for (const t of tg) { const d = Math.hypot(t.x - e.x, t.z - e.z); if (d < nd) { nd = d; near = t; } }
  if (!e.b && (!near || nd > 420)) { e.far = (e.far || 0) + dt; if (e.far > 15) { world.en.delete(e.id); return; } } else e.far = 0;
  if (e.st === 4) { if (near) e.yaw = angLerp(e.yaw, Math.atan2(near.x - e.x, near.z - e.z), dt * 2); e.sp = 0; return; }
  const aggro = e.car >= 0 ? 75 : e.alert ? 150 : 70;
  if (e.st === 0 && near && nd < (e.k === 3 ? 115 : aggro)) { e.st = e.k === 3 ? 2 : 1; e.alert = 1; }
  let mvx = 0, mvz = 0, spd = 0, face = null;
  if (e.st === 0) {
    if (!e.wp || Math.hypot(e.wp.x - e.x, e.wp.z - e.z) < 2) { e.wt -= dt; if (e.wt <= 0) { const r = e.k === 3 || e.k === 1 ? 60 : 12; e.wp = { x: e.home.x + R(-r, r), z: e.home.z + R(-r, r) }; e.wt = R(2, 6); } }
    else { mvx = e.wp.x - e.x; mvz = e.wp.z - e.z; spd = e.k === 3 || e.k === 1 ? 4 : 1.4; }
  } else if (e.st === 2) {
    if (!near || nd > 300) { e.calm += dt; if (e.calm > 10) { e.st = 0; e.home = { x: e.x, z: e.z }; } } else e.calm = 0;
    if (near) { mvx = e.x - near.x; mvz = e.z - near.z; const l = Math.hypot(mvx, mvz) || 1; mvx /= l; mvz /= l;
      const w = Math.sin(TIME * 0.4 + e.id) * 0.6; const c = Math.cos(w), s = Math.sin(w); [mvx, mvz] = [mvx * c + mvz * s, -mvx * s + mvz * c];
      if (Math.abs(e.x) > 600) mvx -= Math.sign(e.x) * 1.5; if (Math.abs(e.z) > 600) mvz -= Math.sign(e.z) * 1.5; }
    if (e.stuck > 0.6) { e.turn = (e.turn || 1) * -1; e.stuck = 0; e.dodge = 1.6; }
    if (e.dodge > 0) { e.dodge -= dt; const c = Math.cos(1.5 * e.turn), s = Math.sin(1.5 * e.turn); [mvx, mvz] = [mvx * c + mvz * s, -mvx * s + mvz * c]; }
    spd = 14.5;
    if (near && nd < 55) tryShoot(e, near, nd, dt);
  } else if (e.st === 1) {
    if (!near || nd > aggro * 1.8) { e.calm += dt; if (e.calm > 6) e.st = 0; } else e.calm = 0;
    if (near) {
      const dx = near.x - e.x, dz = near.z - e.z, l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l; face = Math.atan2(dx, dz);
      const strafe = Math.sin(TIME * 0.7 + e.id * 1.7) > 0 ? 1 : -1;
      if (e.k === 1) { const want = 22; const rad = (l - want) * 0.08; mvx = nx * rad + -nz * strafe; mvz = nz * rad + nx * strafe; spd = 11; }
      else { const want = e.boss ? 16 : 18; const rad = l > want + 8 ? 1 : l < want - 8 ? -1 : 0; mvx = nx * rad - nz * strafe * 0.7; mvz = nz * rad + nx * strafe * 0.7; spd = rad ? 3.6 : 2.2; }
      tryShoot(e, near, nd, dt);
    }
  }
  if (e.car >= 0) { e.lx = clamp(e.lx + (Math.sin(TIME * 0.9 + e.id) * 0.6) * dt, -0.9, 0.9); placeOnCar(e); e.sp = 0.5; if (face != null) e.yaw = face; return; }
  const ml = Math.hypot(mvx, mvz);
  if (ml > 0.01 && spd > 0) {
    const ty = Math.atan2(mvx, mvz);
    if (e.k === 1 || e.k === 3) { e.yaw = angLerp(e.yaw, ty, dt * 2.5); e.sp = lerp(e.sp, spd, ease(1.5, dt)); const ox = e.x, oz = e.z; e.x += Math.sin(e.yaw) * e.sp * dt; e.z += Math.cos(e.yaw) * e.sp * dt; collide(e, 1.1); const moved = Math.hypot(e.x - ox, e.z - oz); if (e.sp > 3 && moved < e.sp * dt * 0.4) e.stuck += dt; else if (e.stuck > 0) e.stuck = Math.max(0, e.stuck - dt); }
    else { e.sp = spd; e.x += mvx / ml * spd * dt; e.z += mvz / ml * spd * dt; collide(e, 0.45); e.yaw = face != null ? angLerp(e.yaw, face, dt * 8) : angLerp(e.yaw, ty, dt * 6); }
  } else { e.sp = lerp(e.sp, 0, ease(3, dt)); if (e.k === 1 || e.k === 3) { e.x += Math.sin(e.yaw) * e.sp * dt; e.z += Math.cos(e.yaw) * e.sp * dt; collide(e, 1.1); } if (face != null) e.yaw = angLerp(e.yaw, face, dt * 8); }
  e.y = hAt(e.x, e.z);
}
function placeOnCar(e) { const t = CT[e.car]; if (!t) return; const [x, z] = toWorld(t, e.lx, e.lz); e.x = x; e.z = z; e.y = t.y + CARS[e.car].deck; }
const lastShotAt = {};
function tryShoot(e, near, nd, dt) {
  if (!e.ready) { e.ready = 1; e.cd = R(1.2, 2.6); }
  e.cd -= dt; if (e.cd > 0 || nd > 85) return;
  if (TIME - (lastShotAt[near.id] || -9) < 0.32) { e.cd = R(0.1, 0.4); return; }
  lastShotAt[near.id] = TIME;
  e.cd = e.boss ? R(1.1, 1.9) : R(1.7, 3.2); e.fireT = 0.25;
  const hc = clamp(0.46 - nd / 140 - (near.spd || 0) * 0.02, 0.05, 0.46) * (e.boss ? 1.15 : 1);
  const hit = Math.random() < hc;
  hostEv({ t: 'es', e: e.id, to: near.id, h: hit ? 1 : 0, d: Math.round(e.boss ? R(10, 15) : R(5, 9)) });
}

// ---------------- client world smoothing ----------------
function clientWorld(dt) {
  world.ts = (world.ts + world.tv * dt) % TL;
  if (recvTS != null) { let d = recvTS - world.ts; if (d > TL / 2) d -= TL; if (d < -TL / 2) d += TL; if (Math.abs(d) > 40) world.ts = recvTS; else world.ts += d * ease(3, dt); recvTS += world.tv * dt; }
  for (const e of world.en.values()) e.fireT -= dt;
}

// ---------------- events ----------------
function posOf(id) { if (id === Net.me) return { x: P.x, y: P.y, z: P.z, n: save.name }; const r = Net.peers.get(id); if (r && r.s && r.s.p) return { x: +r.s.p[0], y: +r.s.p[1], z: +r.s.p[2], n: clean(r.s.n) }; return null; }
function nameOf(id) { const p = posOf(id); return p ? (id === Net.me ? 'You' : p.n) : 'Someone'; }
function handleEv(from, ev, mine) {
  if (!ev || typeof ev !== 'object') return;
  const fromHost = mine ? isHost() : from === Net.hostId;
  switch (ev.t) {
    case 'sh': if (!mine && Array.isArray(ev.a)) { const a = ev.a.map(Number); if (a.every(isFinite)) { tracer({ x: a[0], y: a[1], z: a[2] }, { x: a[3], y: a[4], z: a[5] }); flash(a[0], a[1], a[2]); sfx.shot(volAt(a[0], a[1], a[2])); } } break;
    case 'hit': if (isHost()) hurtEnemy(ev.e, ev.d, from); break;
    case 'acc': if (isHost()) acceptBounty(+ev.i, from); break;
    case 'abd': if (isHost()) abandonBounty(); break;
    case 'dw': if (isHost()) { const e = world.en.get(+ev.e); if (e && e.st === 4) { e.st = 1; e.hp = 1; hurtEnemy(e.id, 999, from); } } break;
    case 'rv': if (ev.to === Net.me && P.downed) revive(nameOf(from)); break;
    case 'es': if (fromHost) enemyShot(ev); break;
    case 'kl': if (fromHost) { feed(`${nameOf(ev.by)} dropped ${clean2(ev.nm, 30)}`); if (ev.by === Net.me && ev.r) { addMoney(+ev.r || 0); } } break;
    case 'dn': if (fromHost) { addMoney(+ev.r || 0); save.claimed++; persist(); toast('Bounty claimed', `${clean2(ev.nm)} — $${+ev.r} to every member of the posse`); sfx.coin(); } break;
    case 'ac': if (fromHost) { const b = world.act; toast('Bounty taken', `${clean2(ev.nm)} · ${TYPES[ev.ty] || ''}${Net.peers.size ? ' · by ' + nameOf(ev.by) : ''}`); } break;
    case 'ab': if (fromHost) toast('Bounty dropped', clean2(ev.nm)); break;
    case 'ms': if (fromHost) toast(clean2(ev.m), clean2(ev.s, 60)); break;
    case 'wh': if (fromHost) sfx.whistle(volAt(CT[0].x, CT[0].y, CT[0].z) + 0.08); break;
  }
}
function enemyShot(ev) {
  const e = world.en.get(+ev.e); const tp = posOf(ev.to); if (!e || !tp) return; e.fireT = 0.25;
  const up = (e.k === 1 || e.k === 3) ? 0.95 : 0; const a = { x: e.rx ?? e.x, y: (e.ry ?? e.y) + 1.5 + up, z: e.rz ?? e.z };
  const b = { x: tp.x + (ev.h ? 0 : R(-1.6, 1.6)), y: tp.y + (ev.h ? 1.3 : R(0.3, 2.6)), z: tp.z + (ev.h ? 0 : R(-1.6, 1.6)) };
  tracer(a, b); flash(a.x, a.y, a.z); sfx.shot(volAt(a.x, a.y, a.z) * 0.9);
  if (!ev.h) dust(b.x, hAt(b.x, b.z) + 0.2, b.z, 3);
  if (ev.to === Net.me && ev.h && state === 'play') hurtMe(clamp(+ev.d || 0, 0, 40), a);
}
function addMoney(v) { if (!v) return; save.money += v; persist(); moneyPop = 1; }
let moneyPop = 0;

// ---------------- player ----------------
function hurtMe(d, from) {
  if (P.downed) return; P.hp -= d; P.lastHurt = TIME; sfx.hurt(); vig = Math.min(1, vig + d / 30);
  if (from) { blood(P.x, P.y + 1.3, P.z); }
  if (P.hp <= 0) goDown();
}
let vig = 0;
function goDown() {
  P.hp = 0; P.downed = true; P.bleed = Net.mode === 'solo' || Net.peers.size === 0 ? 5 : 45; P.aim = false;
  if (P.mounted) { P.mounted = false; P.x += 1.5; }
  if (duel) endDuel(null);
  $('#downui').classList.remove('hide');
}
function revive(by) { P.downed = false; P.hp = 45; P.lastHurt = TIME; $('#downui').classList.add('hide'); toast('Back on your feet', by ? `${by} patched you up` : ''); }
function respawn() {
  const fee = Math.round(save.money * 0.1); save.money -= fee; persist();
  P.downed = false; P.hp = 100; P.x = TOWN.x + R(-6, 6); P.z = TOWN.z + R(-3, 3); P.y = hAt(P.x, P.z); P.onCar = -1; P.ammo = 6;
  HZ.x = P.x + 3; HZ.z = P.z + 3; HZ.spd = 0; $('#downui').classList.add('hide');
  toast('The doc patched you up', fee ? `$${fee} for his trouble` : 'Free of charge, this once');
}
function groundAt(x, z, y) { return carUnder(x, z, y); }
function updatePlayer(dt) {
  // ride the train
  if (P.onCar >= 0 && !P.mounted) { const a = CPv[P.onCar], b = CT[P.onCar]; const [lx, lz] = toLocal(a, P.x, P.z); const [wx, wz] = toWorld(b, lx, lz); P.x = wx; P.z = wz; const dy = wrapA(b.yaw - a.yaw); P.yaw += dy; P.cy += dy; P.y += b.y - a.y; }
  if (P.downed) {
    P.bleed -= dt; $('#downt').textContent = Net.peers.size ? `Hold on — a posse member can revive you (${Math.ceil(Math.max(0, P.bleed))}s). Hold R to call the doc.` : `Riding back to the doc…`;
    if (K.KeyR) P.holdR += dt; else P.holdR = 0;
    if (P.bleed <= 0 || P.holdR > 1.5) respawn();
    return;
  }
  P.fireCd -= dt; P.kick = Math.max(0, P.kick - dt * 3);
  if (!uiOpen()) { const al = (K.ArrowLeft ? 1 : 0) - (K.ArrowRight ? 1 : 0), au = (K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0); P.cy += al * dt * (P.aim ? 1.1 : 2.3); P.cp = clamp(P.cp + au * dt * 1.3, -1.2, 0.9); }
  if (P.reload > 0) { P.reload -= dt; if (P.reload <= 0) P.ammo = 6; }
  if (TIME - P.lastHurt > 6 && P.hp < 100) P.hp = Math.min(100, P.hp + 9 * dt);
  const fx = Math.sin(P.cy), fz = Math.cos(P.cy), rx = -fz, rz = fx;
  let ix = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), iz = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0);
  if (duel || uiOpen()) ix = iz = 0;
  const sprint = K.ShiftLeft || K.ShiftRight;
  if (P.mounted) {
    let tgt = 0; if (iz > 0) tgt = sprint && HZ.stam > 2 ? 21 : 12; if (iz < 0) tgt = -3.5;
    HZ.spd = lerp(HZ.spd, tgt, ease(tgt > HZ.spd ? 1.4 : 2.6, dt));
    if (sprint && iz > 0) HZ.stam = Math.max(0, HZ.stam - dt * 13); else HZ.stam = Math.min(100, HZ.stam + dt * 9);
    if (iz > 0 && !P.aim) HZ.yaw = angLerp(HZ.yaw, P.cy, dt * 2.2);
    HZ.yaw -= ix * dt * 2.1 * (Math.abs(HZ.spd) > 0.5 ? 1 : 0.8);
    const ox = HZ.x, oz = HZ.z; HZ.x += Math.sin(HZ.yaw) * HZ.spd * dt; HZ.z += Math.cos(HZ.yaw) * HZ.spd * dt;
    HZ.y = hAt(HZ.x, HZ.z); pushFromTrain(HZ, 1); if (collide(HZ, 1.0)) HZ.spd *= 0.92;
    const hy = hAt(HZ.x, HZ.z); if (hy - HZ.y > 0) HZ.y = hy;
    P.x = HZ.x; P.z = HZ.z; P.y = HZ.y; P.vy = 0; P.onCar = -1; P.spd = Math.abs(HZ.spd);
    P.yaw = P.aim || TIME - P.lastFire < 0.6 ? P.cy : HZ.yaw;
    if (Math.abs(HZ.spd) > 13 && Math.random() < dt * 20) dust(HZ.x - Math.sin(HZ.yaw) * 1.2, HZ.y + 0.2, HZ.z - Math.cos(HZ.yaw) * 1.2, 1);
  } else {
    let mx = fx * iz + rx * ix, mz = fz * iz + rz * ix; const ml = Math.hypot(mx, mz); if (ml > 0) { mx /= ml; mz /= ml; }
    const spd = P.aim ? 3.2 : sprint ? 8.6 : 5;
    P.vx = lerp(P.vx, mx * spd, ease(12, dt)); P.vz = lerp(P.vz, mz * spd, ease(12, dt));
    P.x += P.vx * dt; P.z += P.vz * dt; P.spd = Math.hypot(P.vx, P.vz);
    if (P.aim || TIME - P.lastFire < 0.8 || duel) P.yaw = angLerp(P.yaw, P.cy, ease(20, dt)); else if (ml > 0) P.yaw = angLerp(P.yaw, Math.atan2(mx, mz), ease(10, dt));
    P.vy -= 25 * dt; P.y += P.vy * dt;
    collide(P, 0.42); pushFromTrain(P, 0.42);
    const [g, car] = groundAt(P.x, P.z, P.y);
    if (P.y <= g) { P.y = g; P.vy = 0; P.onGround = true; P.onCar = car; } else { P.onGround = P.y - g < 0.06; if (!P.onGround) P.onCar = car >= 0 && P.y - g < 3 ? car : (P.y - g < 3 ? P.onCar : -1); }
    if (K.Space && P.onGround && !duel) { P.vy = 8; P.onGround = false; }
    // horse idles or comes when called
    if (HZ.call) { const dx = P.x - HZ.x, dz = P.z - HZ.z, d = Math.hypot(dx, dz); if (d < 4) { HZ.call = false; } else { HZ.yaw = angLerp(HZ.yaw, Math.atan2(dx, dz), dt * 4); HZ.spd = lerp(HZ.spd, d > 20 ? 16 : 6, ease(2, dt)); } }
    else HZ.spd = lerp(HZ.spd, 0, ease(2.5, dt));
    HZ.x += Math.sin(HZ.yaw) * HZ.spd * dt; HZ.z += Math.cos(HZ.yaw) * HZ.spd * dt; collide(HZ, 1); pushFromTrain(HZ, 1); HZ.y = hAt(HZ.x, HZ.z);
    HZ.stam = Math.min(100, HZ.stam + dt * 9);
  }
  if (P.y < hAt(P.x, P.z) - 0.5 && P.onCar < 0) P.y = hAt(P.x, P.z);
  // revive hold
  const rv = nearestDowned();
  if (rv && K.KeyE) { P.holdE += dt; if (P.holdE > 2) { emitEv({ t: 'rv', to: rv.id }); P.holdE = 0; feed(`You revived ${rv.n}`); } } else P.holdE = 0;
}
function nearestDowned() { for (const [id, r] of Net.peers) { const s = r.s; if (s && s.a && s.a[3] && Math.hypot(+s.p[0] - P.x, +s.p[2] - P.z) < 3) return { id, n: clean(s.n) }; } return null; }

// ---------------- shooting ----------------
const V = (x, y, z) => new T.Vector3(x, y, z);
function enemyHit(o, d, max) {
  let best = null;
  for (const e of world.en.values()) {
    if (e.st === 3) continue; if (e.st === 4 && !(duel && duel.ph === 1 && duel.e === e.id)) continue;
    const ex = e.rx, ey = e.ry, ez = e.rz, up = (e.k === 1 || e.k === 3) ? 0.95 : 0;
    for (const [hy, r, head] of [[1.8, 0.27, true], [1.3, 0.42, false], [0.6, 0.36, false]]) {
      if (up && hy < 1) continue;
      const cx = ex - o.x, cy_ = ey + hy + up - o.y, cz = ez - o.z, t = cx * d.x + cy_ * d.y + cz * d.z; if (t < 0 || t > max) continue;
      const dd = cx * cx + cy_ * cy_ + cz * cz - t * t; if (dd < r * r) { const th = t - Math.sqrt(r * r - dd); if (!best || th < best.t) best = { e, t: th, head }; }
    }
  }
  return best;
}
function terrainHit(o, d, max) { for (let t = 0.5; t < max; t += 1.2) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < hAt(x, z)) return t; if (blockedRay(x, y, z)) return t; } return max; }
function blockedRay(x, y, z) { const c = CG.get(Math.floor(x / CGS) + ',' + Math.floor(z / CGS)); if (!c) return false; for (const k of c) { if (k.t === 'c') { if (k.r > 3 && Math.hypot(x - k.x, z - k.z) < k.r) return true; } else if (x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1 && y < 9) return true; } return false; }
function muzzle() { const g = man.userData.gun; man.updateMatrixWorld(true); return g.localToWorld(V(0, 0, 0.22)); }
function fire() {
  if (state !== 'play' || P.downed || uiOpen()) return;
  if (duel && duel.ph === 0) { duelFoul(); return; }
  if (P.reload > 0 || P.fireCd > 0) return;
  if (P.ammo <= 0) { sfx.click(); startReload(); return; }
  P.ammo--; P.fireCd = 0.3; P.lastFire = TIME; P.kick = 0.35;
  const o = camera.position.clone(), d = new T.Vector3(); camera.getWorldDirection(d);
  const sp = (P.aim ? 0.003 : 0.016) + (P.spd > 6 ? 0.012 : 0); d.x += R(-sp, sp); d.y += R(-sp, sp); d.z += R(-sp, sp); d.normalize();
  o.addScaledVector(d, camDist * 0.9);
  const hit = enemyHit(o, d, 160), tt = terrainHit(o, d, hit ? hit.t : 160);
  let end;
  if (hit && hit.t <= tt) {
    end = o.clone().addScaledVector(d, hit.t); blood(end.x, end.y, end.z); hitMark(hit.head); sfx.hit(hit.head);
    if (duel && duel.e === hit.e.id) duelWin(); else emitEv({ t: 'hit', e: hit.e.id, d: hit.head ? 110 : Math.round(R(30, 40)) });
  } else { end = o.clone().addScaledVector(d, Math.min(tt, 160)); if (tt < 160) dust(end.x, end.y, end.z, 4); }
  const m = muzzle(); tracer(m, end); flash(m.x, m.y, m.z); flashLight.position.copy(m); flashLight.intensity = 3; sfx.shot(1);
  P.cp = clamp(P.cp + 0.012, -1.2, 0.9);
  emitEv({ t: 'sh', a: [m.x, m.y, m.z, end.x, end.y, end.z].map(r1) });
  if (P.ammo === 0) setTimeout(startReload, 350);
}
function startReload() { if (P.reload > 0 || P.ammo === 6 || P.downed) return; P.reload = 1.5; sfx.reload(); }
let hmT = 0; function hitMark(head) { const h = $('#hm'); h.className = 'on' + (head ? ' head' : ''); hmT = 0.12; }

// ---------------- duel ----------------
let duel = null;
function startDuel(e) {
  const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw); if (P.mounted) return;
  P.x = e.x + fx * 15; P.z = e.z + fz * 15; P.y = hAt(P.x, P.z); P.vx = P.vz = 0;
  P.cy = Math.atan2(e.x - P.x, e.z - P.z) + R(0.07, 0.13) * (Math.random() < 0.5 ? -1 : 1); P.cp = R(-0.1, 0.06); P.yaw = P.cy;
  duel = { e: e.id, ph: 0, t: 0, wait: R(2.4, 4.4), react: R(0.5, 0.72) };
  $('#duelui').classList.remove('hide'); $('#dtext').textContent = 'Steady…'; P.aim = true; P.ammo = 6; P.reload = 0;
}
function updDuel(rdt) {
  if (!duel) return; duel.t += rdt; const e = world.en.get(duel.e);
  if (!e || e.st !== 4) { endDuel(null); return; }
  P.aim = true;
  if (duel.ph === 0) { $('#dtext').textContent = duel.t < 1 ? 'Ready…' : 'Steady…'; if (duel.t >= duel.wait) { duel.ph = 1; duel.t0 = duel.t; $('#dtext').textContent = 'DRAW!'; sfx.bell(); } }
  else if (duel.t - duel.t0 > duel.react) { e.fireT = 0.3; enemyFireAt(e); hurtMe(70); endDuel('Too slow, partner'); }
}
function enemyFireAt(e) { const a = { x: e.rx, y: e.ry + 1.5, z: e.rz }; tracer(a, { x: P.x, y: P.y + 1.3, z: P.z }); flash(a.x, a.y, a.z); sfx.shot(0.9); }
function duelFoul() { const e = world.en.get(duel.e); if (e) enemyFireAt(e); hurtMe(70); endDuel('Drew early — no honor in that'); }
function duelWin() { const id = duel.e; emitEv({ t: 'dw', e: id }); slowT = 1.4; endDuel('Fastest gun in Dry Gulch'); }
function endDuel(msg) { duel = null; $('#duelui').classList.add('hide'); P.aim = !!K.Mouse2; if (msg) toast(msg); }

// ---------------- interaction ----------------
let promptAct = null;
function computePrompt() {
  promptAct = null; if (P.downed || state !== 'play' || duel) return '';
  const rv = nearestDowned(); if (rv) return `Hold E — revive ${rv.n}${P.holdE > 0 ? ' ' + '▮'.repeat(Math.ceil(P.holdE * 4)) : ''}`;
  const a = world.act;
  if (a && a.ty === 'duel' && !P.mounted) { const e = world.en.get(a.tid); if (e && e.st === 4 && dist2(e, P) < 16) { promptAct = () => startDuel(e); return `E — Call out ${a.nm}`; } }
  if (!P.mounted && Math.hypot(P.x - BOARD.x, P.z - BOARD.z) < 4.5) { promptAct = openBoard; return 'E — Read the bounty board'; }
  if (P.onCar < 0 && nearTrain(P.x, P.z, P.mounted ? 4 : 3) >= 0) { promptAct = boardTrain; return P.mounted ? 'E — Leap onto the train' : 'E — Climb aboard the train'; }
  if (P.mounted) { promptAct = dismount; return Math.abs(HZ.spd) < 2 ? 'E — Dismount' : ''; }
  if (Math.hypot(P.x - HZ.x, P.z - HZ.z) < 3.2) { promptAct = mount; return 'E — Mount your horse'; }
  if (Math.hypot(P.x - HZ.x, P.z - HZ.z) > 40 && P.onCar < 0) return 'H — Whistle for your horse';
  return '';
}
function mount() { P.mounted = true; P.onCar = -1; HZ.call = false; HZ.yaw = HZ.yaw; sfx.neigh(); }
function dismount() { P.mounted = false; const l = HZ.yaw + Math.PI / 2; P.x = HZ.x + Math.sin(l) * 1.3; P.z = HZ.z + Math.cos(l) * 1.3; P.y = hAt(P.x, P.z); P.vx = Math.sin(HZ.yaw) * HZ.spd * 0.3; P.vz = Math.cos(HZ.yaw) * HZ.spd * 0.3; }
function boardTrain() {
  if (P.mounted) { P.mounted = false; }
  let best = 2, bd = 1e9; for (const i of [2, 3, 4]) { const d = Math.hypot(CT[i].x - P.x, CT[i].z - P.z); if (d < bd) { bd = d; best = i; } }
  const [lx, lz] = toLocal(CT[best], P.x, P.z); const [x, z] = toWorld(CT[best], clamp(lx, -0.9, 0.9), clamp(lz, -3.5, 3.5));
  P.x = x; P.z = z; P.y = CT[best].y + CARS[best].deck + 0.1; P.vy = 2; P.onCar = best;
}
function whistle() { if (P.mounted || P.downed) return; const d = Math.hypot(P.x - HZ.x, P.z - HZ.z); sfx.neigh(); if (d > 140) { const a = P.cy + Math.PI; HZ.x = P.x + Math.sin(a) * 60; HZ.z = P.z + Math.cos(a) * 60; collide(HZ, 1); } HZ.call = true; }

// ---------------- UI ----------------
const uiOpen = () => !$('#board').classList.contains('hide') || !$('#map').classList.contains('hide');
let toastT = 0; function toast(a, b = '') { const t = $('#toast'); t.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; t.appendChild(s); } t.classList.add('on'); toastT = 3.2; }
function feed(txt) { const f = $('#feed'), d = document.createElement('div'); d.textContent = txt; f.prepend(d); while (f.children.length > 5) f.lastChild.remove(); setTimeout(() => d.remove(), 6000); }
function openBoard() { if (document.pointerLockElement) document.exitPointerLock(); $('#board').classList.remove('hide'); renderBoard(); }
function closeBoard() { $('#board').classList.add('hide'); if (state === 'play') relook(); }
function renderBoard() {
  const box = $('#posters'); box.textContent = ''; const act = world.act;
  $('#bsub').textContent = act ? `Riding after ${act.nm} — finish or abandon that bounty to take another` : 'By order of the Sheriff of Dry Gulch · every posse member gets the full reward';
  world.board.forEach((b, i) => {
    const d = document.createElement('div'); d.className = 'poster' + (b ? '' : ' empty');
    if (!b) { d.textContent = 'Fresh poster coming…'; box.appendChild(d); return; }
    const parts = [['w', 'WANTED'], ['t', 'DEAD OR ALIVE · ' + TYPES[b.ty]], ['face', ''], ['n', b.nm], ['c', b.cr], ['r', '$' + b.r], ['loc', locName(b)]];
    for (const [c, txt] of parts) { const e = document.createElement('div'); e.className = c; e.textContent = txt; if (c === 'face') e.appendChild(faceSVG(b.id)); d.appendChild(e); }
    const btn = document.createElement('button'); btn.textContent = 'Take this bounty'; btn.disabled = !!act; btn.onclick = () => { emitEv({ t: 'acc', i }); closeBoard(); };
    d.appendChild(btn); box.appendChild(d);
  });
  $('#abandon').classList.toggle('hide', !act);
}
function faceSVG(id) {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('width', '100'); s.setAttribute('height', '100');
  const h = n => hash(id * 7.1, n * 3.3), el = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); s.appendChild(e); return e; };
  el('rect', { x: 30, y: 30, width: 40, height: 46, rx: 8, fill: '#c9a26a', stroke: '#2a1a0f', 'stroke-width': 3 });
  el('rect', { x: 16, y: 26, width: 68, height: 8, rx: 3, fill: '#2a1a0f' }); el('rect', { x: 32, y: 6 + h(1) * 6, width: 36, height: 24 - h(1) * 6, rx: 6, fill: '#2a1a0f' });
  el('circle', { cx: 42, cy: 48, r: 3, fill: '#2a1a0f' }); if (h(2) < 0.3) el('rect', { x: 36, y: 44, width: 12, height: 8, fill: '#2a1a0f' }); else el('circle', { cx: 58, cy: 48, r: 3, fill: '#2a1a0f' });
  if (h(2) >= 0.3) el('circle', { cx: 58, cy: 48, r: 3, fill: '#2a1a0f' });
  if (h(3) < 0.5) el('path', { d: 'M30 60 L70 60 L66 78 L34 78 Z', fill: '#8c1c13', stroke: '#2a1a0f', 'stroke-width': 2 }); else el('path', { d: 'M38 64 Q50 ' + (70 + h(4) * 10) + ' 62 64', stroke: '#2a1a0f', 'stroke-width': 3, fill: 'none' });
  if (h(5) < 0.5) el('path', { d: 'M38 60 Q50 56 62 60', stroke: '#2a1a0f', 'stroke-width': 4, fill: 'none' });
  return s;
}
$('#bclose').onclick = closeBoard;
$('#abandon').onclick = () => { emitEv({ t: 'abd' }); closeBoard(); };
function toggleMap() { const m = $('#map'); if (m.classList.contains('hide')) { if (document.pointerLockElement) document.exitPointerLock(); m.classList.remove('hide'); drawBigMap(); } else { m.classList.add('hide'); if (state === 'play') relook(); } }
$('#map').onclick = toggleMap;

// ---------------- input ----------------
// "look" = the mouse/trackpad is driving the camera and clicks shoot. M toggles it.
let look = false, releasing = false;
function relook() { look = true; lock(); }
function setLook(on) {
  if (on) { relook(); toast('Look & shoot', 'Move on the trackpad to look · click to shoot · M to let go of the mouse'); }
  else { look = false; releasing = true; if (document.pointerLockElement) document.exitPointerLock(); setTimeout(() => { releasing = false; }, 400); toast('Mouse released', 'Press M or click the game to look & shoot again'); }
}
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  K[e.code] = true;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (state !== 'play') return;
  if (e.code === 'KeyE') { if (!$('#board').classList.contains('hide')) { closeBoard(); return; } if (promptAct && !nearestDowned()) promptAct(); }
  if (e.code === 'KeyR' && !P.downed) startReload();
  if (e.code === 'KeyH') whistle();
  if (e.code === 'KeyM' && !uiOpen()) setLook(!look);
  if (e.code === 'KeyN') toggleMap();
  if (e.code === 'KeyF') P.aim = true;
  if (e.code === 'Escape' && (fallbackLook || uiOpen())) { if (uiOpen()) { $('#board').classList.add('hide'); $('#map').classList.add('hide'); relook(); } else pause(); }
});
addEventListener('keyup', e => { K[e.code] = false; if (e.code === 'KeyF' && !K.Mouse2 && !duel) P.aim = false; });
addEventListener('blur', () => { for (const k in K) K[k] = false; });
canvas.addEventListener('mousedown', e => {
  audio();
  if (state === 'play' && !look) { setLook(true); return; }
  if (state === 'play' && !document.pointerLockElement && !fallbackLook) { relook(); return; }
  if (e.button === 0) fire(); if (e.button === 2) { K.Mouse2 = true; P.aim = true; }
});
addEventListener('mouseup', e => { if (e.button === 2) { K.Mouse2 = false; if (!duel && !K.KeyF) P.aim = false; } });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
  if (state !== 'play' || uiOpen() || !look) return; if (!(document.pointerLockElement === canvas || fallbackLook)) return;
  const s = P.aim ? 0.0011 : 0.0022; P.cy -= clamp(e.movementX, -200, 200) * s; P.cp = clamp(P.cp - clamp(e.movementY, -200, 200) * s, -1.2, 0.9);
});
// two-finger swipe on a trackpad also looks around
addEventListener('wheel', e => {
  if (state !== 'play' || uiOpen()) return; e.preventDefault();
  const m = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1, s = P.aim ? 0.0018 : 0.0035;
  P.cy += clamp(e.deltaX * m, -150, 150) * s; P.cp = clamp(P.cp + clamp(e.deltaY * m, -150, 150) * s * 0.8, -1.2, 0.9);
}, { passive: false });
function lock() { if (fallbackLook) return; try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { fallbackLook = true; }); } catch (e) { fallbackLook = true; } }
document.addEventListener('pointerlockerror', () => { fallbackLook = true; });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) { if (!fallbackLook) look = false; if (state === 'play' && !uiOpen() && !releasing) pause(); } });
function pause() { state = 'pause'; P.aim = false; for (const k in K) K[k] = false; $('#pause').classList.remove('hide'); $('#pinfo').textContent = Net.mode === 'posse' ? `Posse code ${Net.code} — the world keeps turning while you're paused.` : 'Game paused.'; }
$('#resume').onclick = () => { $('#pause').classList.add('hide'); state = 'play'; audio(); relook(); };
$('#quit').onclick = () => { location.hash = ''; location.reload(); };

// ---------------- menu ----------------
function setupMenu() {
  const nm = $('#nm'); nm.value = save.name || pick(['Jesse', 'Wyatt', 'Annie', 'Doc', 'Calamity', 'Buck', 'Rosa', 'Hank']);
  const sw = $('#sw');
  COLORS.forEach((c, i) => { const b = document.createElement('button'); b.style.background = c; b.setAttribute('aria-label', 'Shirt colour ' + (i + 1)); b.setAttribute('aria-pressed', String(i === save.color)); b.onclick = () => { save.color = i; [...sw.children].forEach((x, j) => x.setAttribute('aria-pressed', String(j === i))); rebuildMan(); }; sw.appendChild(b); });
  const go = async mode => {
    audio(); save.name = clean(nm.value.trim() || 'Stranger'); persist(); rebuildMan();
    if (mode === 'solo') { Net.mode = 'solo'; Net.me = 'me'; Net.hostId = 'me'; }
    else {
      const code = mode === 'host' ? Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('') : $('#codein').value.trim().toUpperCase().replace(/[^A-Z]/g, '');
      if (code.length !== 4) { $('#mstat').textContent = 'A posse code is four letters.'; return; }
      $('#mstat').textContent = 'Riding out to meet the posse…'; ['#solo', '#host', '#join'].forEach(s => $(s).disabled = true);
      const res = await startNet(code, mode === 'host');
      if (res !== 'ok') {
        ['#solo', '#host', '#join'].forEach(s => $(s).disabled = false);
        $('#mstat').textContent = res === 'nohost' ? `No posse found with code ${code}. Check the code, and that your friend is still in the game.` : 'That code is taken — press Start a posse again.';
        return;
      }
      Net.wasHost = false; Net.hostId = '?';
      $('#code').textContent = `Posse ${code}` + (Net.kind === 'local' ? ' · this browser only' : '');
      if (Net.kind === 'local') toast(`Posse ${code}`, 'Live posse link unavailable here — other tabs of this browser can still join');
      else toast(`Posse ${code}`, 'Tell your friends this code');
    }
    if (Net.mode === 'solo' || Net.kind) {
      if (isHost() || Net.mode === 'solo') { if (!world.board.some(Boolean)) fillBoard(); }
      P.x = TOWN.x + R(-4, 4); P.z = TOWN.z + R(-2, 2); P.y = 0; P.yaw = P.cy = Math.PI / 2 + R(-.3, .3); HZ.x = P.x + 3; HZ.z = P.z + 3.5;
      $('#menu').classList.add('hide'); $('#hud').classList.remove('hide'); state = 'play'; relook();
      if (Net.mode === 'solo') toast('Dry Gulch', 'Check the bounty board outside the sheriff\'s office');
    }
  };
  $('#solo').onclick = () => go('solo'); $('#host').onclick = () => go('host'); $('#join').onclick = () => go('join');
  $('#codein').addEventListener('keydown', e => { if (e.key === 'Enter') go('join'); });
  $('#ver').textContent = `Version ${GAME_VERSION} · New: press M to look and shoot with your trackpad, and play online with friends`;
  $('#loading').classList.add('hide'); $('#menu').classList.remove('hide'); state = 'menu';
}
function rebuildMan() { if (man) scene.remove(man); man = makeMan({ shirt: COLORS[save.color] || COLORS[0], vest: '#3d2a1c', pants: '#3a4a5e', hat: '#5a3a22', skin: '#d9a77a' }); scene.add(man); }

// ---------------- visuals for enemies & remote players ----------------
const EV = new Map();
const OUT_SHIRTS = ['#6d5843', '#4a5a6a', '#7a3e2b', '#5b6b45', '#8a7a60', '#5a4a6a'];
function enemyVis(e) {
  let v = EV.get(e.id); if (v) return v;
  const h = n => hash(e.id * 3.7, n);
  const o = e.boss ? { shirt: '#7a1f1a', coat: '#1d1a18', pants: '#2a2622', hat: '#111111', skin: '#c99670', beard: '#3a2414' } : { shirt: OUT_SHIRTS[h(1) * 6 | 0], vest: h(2) < .5 ? '#2a1d14' : null, pants: '#4a3a2a', hat: ['#3a2a1c', '#5a4632', '#222'][h(3) * 3 | 0], skin: ['#d9a77a', '#b07a52', '#8a5a3a'][h(4) * 3 | 0], band: h(5) < .7 ? '#8c1c13' : '#1a1a1a' };
  const g = new T.Group(), m = makeMan(o); g.add(m); let hs = null;
  if (e.k === 1 || e.k === 3) { hs = makeHorse(HORSE_COLS[h(6) * 6 | 0]); g.add(hs); m.position.y = 0.95; }
  let tag = null; if (e.boss) { tag = tagSprite('WANTED', '#ff8a6a'); tag.position.y = (hs ? 0.95 : 0) + 2.75; g.add(tag); }
  scene.add(g); v = { g, m, hs, tag }; EV.set(e.id, v); return v;
}
function updEnemies(dt) {
  for (const [id, v] of EV) if (!world.en.has(id)) { scene.remove(v.g); EV.delete(id); }
  for (const e of world.en.values()) {
    const v = enemyVis(e), k = isHost() ? 1 : ease(12, dt);
    if (e.rx == null) { e.rx = e.x; e.ry = e.y; e.rz = e.z; e.ryaw = e.yaw; }
    if (Math.hypot(e.x - e.rx, e.z - e.rz) > 30) { e.rx = e.x; e.rz = e.z; }
    e.rx = lerp(e.rx, e.x, k); e.ry = lerp(e.ry, e.y, k); e.rz = lerp(e.rz, e.z, k); e.ryaw = angLerp(e.ryaw, e.yaw, k);
    v.g.position.set(e.rx, e.ry, e.rz); v.g.rotation.y = e.ryaw;
    if (v.tag) { v.tag.visible = e.st !== 3; if (e.name && !v.named) { v.g.remove(v.tag); v.tag = tagSprite(e.name, '#ff9a7a'); v.tag.position.y = (v.hs ? 0.95 : 0) + 2.75; v.g.add(v.tag); v.named = true; } }
    if (e.st === 3) {
      if (!v.dead) { v.dead = true; if (v.hs) { v.m.position.set(1.4, 0.25, 0); } else v.m.position.y = 0.25; v.m.rotation.x = -Math.PI / 2; }
      if (v.hs) animHorse(v.hs, dt, 0); continue;
    }
    const aim = e.st === 1 || e.st === 2 || (e.st === 4 && duel && duel.ph === 1 && duel.t - duel.t0 > duel.react * 0.6) || e.fireT > 0;
    animMan(v.m, dt, { spd: v.hs ? 0 : e.sp, mounted: !!v.hs, aim, pitch: 0, kick: e.fireT > 0 ? 0.3 : 0 });
    if (v.hs) { const ph = animHorse(v.hs, dt, e.sp); if (e.sp > 8 && Math.random() < dt * 8) dust(e.rx, e.ry + 0.2, e.rz, 1); if (e.sp > 6 && Math.floor(ph / Math.PI) !== Math.floor((ph - dt * 9) / Math.PI)) sfx.hoof(volAt(e.rx, e.ry, e.rz) * 0.6); }
  }
}
function updRemote(dt) {
  for (const [id, r] of Net.peers) {
    const s = r.s; if (!s || !s.p) continue;
    const hz = Array.isArray(s.hz) ? s.hz : [0, 0, 0, 0, 0];
    if (!r.vis) { const g = new T.Group(); scene.add(g); const m = makeMan({ shirt: COLORS[+s.c] || COLORS[0], vest: '#3d2a1c', pants: '#3a4a5e', hat: '#5a3a22', skin: '#d9a77a' }); g.add(m);
      const hs = makeHorse(HORSE_COLS[(id.charCodeAt(1) || 0) % 6]); scene.add(hs); const tag = tagSprite(clean(s.n)); tag.position.y = 2.6; g.add(tag);
      r.vis = { g, m, horse: hs, tag, x: +s.p[0], y: +s.p[1], z: +s.p[2], yaw: +s.p[3], hx: +hz[0], hy: +hz[1], hz: +hz[2], hyaw: +hz[3] }; }
    const v = r.vis, k = ease(14, dt), a = Array.isArray(s.a) ? s.a : [0, 0, 0, 0, 0];
    if (Math.hypot(+s.p[0] - v.x, +s.p[2] - v.z) > 25) { v.x = +s.p[0]; v.z = +s.p[2]; }
    v.x = lerp(v.x, +s.p[0], k); v.y = lerp(v.y, +s.p[1], k); v.z = lerp(v.z, +s.p[2], k); v.yaw = angLerp(v.yaw, +s.p[3], k);
    if (Math.hypot(+hz[0] - v.hx, +hz[2] - v.hz) > 25) { v.hx = +hz[0]; v.hz = +hz[2]; }
    v.hx = lerp(v.hx, +hz[0], k); v.hy = lerp(v.hy, +hz[1], k); v.hz = lerp(v.hz, +hz[2], k); v.hyaw = angLerp(v.hyaw, +hz[3], k);
    v.g.position.set(v.x, v.y + (a[0] ? 0.95 : 0) + (a[3] ? 0.25 : 0), v.z); v.g.rotation.y = v.yaw; v.m.rotation.x = a[3] ? -Math.PI / 2 : 0;
    v.horse.position.set(v.hx, v.hy, v.hz); v.horse.rotation.y = v.hyaw;
    const ph = animHorse(v.horse, dt, +hz[4] || 0);
    if (Math.abs(+hz[4]) > 6 && Math.floor(ph / Math.PI) !== Math.floor((ph - dt * 9) / Math.PI)) sfx.hoof(volAt(v.hx, v.hy, v.hz) * 0.6);
    animMan(v.m, dt, { spd: a[0] ? 0 : +a[2] || 0, mounted: !!a[0], aim: !!a[1], pitch: +a[4] || 0 });
    v.tag.material.color.set(a[3] ? '#ff8a6a' : '#ffffff');
  }
}

// ---------------- camera ----------------
let camDist = 6, camFov = 65;
const beacon = new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 420, 8, 1, true), new T.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0.32, depthWrite: false, fog: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
scene.add(beacon);
let menuA = 0;
function updCamera(dt) {
  if (state === 'menu' || state === 'loading') {
    menuA += dt * 0.04; const cx = TOWN.x + Math.cos(menuA) * 120, cz = TOWN.z + Math.sin(menuA) * 120;
    camera.position.set(cx, Math.max(hAt(cx, cz), 0) + 26, cz); camera.lookAt(TOWN.x + 20, 6, TOWN.z); camera.fov = 60; camera.updateProjectionMatrix();
    sun.position.set(TOWN.x + sunDir.x * 250, sunDir.y * 250, TOWN.z + sunDir.z * 250); sun.target.position.set(TOWN.x, 0, TOWN.z); return;
  }
  const aim = P.aim && !P.downed;
  const wantD = P.downed ? 7 : aim ? 2.6 : P.mounted ? 7.5 : 5.2; camDist = lerp(camDist, wantD, ease(10, dt));
  const wantF = aim ? 50 : (P.mounted && Math.abs(HZ.spd) > 15 ? 74 : 66); camFov = lerp(camFov, wantF, ease(8, dt));
  if (Math.abs(camera.fov - camFov) > 0.05) { camera.fov = camFov; camera.updateProjectionMatrix(); }
  const dx = Math.sin(P.cy) * Math.cos(P.cp), dy = Math.sin(P.cp), dz = Math.cos(P.cy) * Math.cos(P.cp);
  const rx = -Math.cos(P.cy), rz = Math.sin(P.cy), sh = aim ? 0.75 : 0.55;
  const px = P.x + rx * sh, py = P.y + (P.mounted ? 2.75 : 1.75), pz = P.z + rz * sh;
  let cx = px - dx * camDist, cy_ = py - dy * camDist, cz = pz - dz * camDist;
  const gh = hAt(cx, cz) + 0.6; if (cy_ < gh) cy_ = gh;
  camera.position.set(cx, cy_, cz);
  if (slowT > 0) camera.position.x += 0;
  camera.lookAt(px + dx * 40, py + dy * 40, pz + dz * 40);
  sun.position.set(P.x + sunDir.x * 250, P.y + sunDir.y * 250, P.z + sunDir.z * 250); sun.target.position.set(P.x, P.y, P.z);
}

// ---------------- HUD ----------------
const cmp = $('#compass'), cmx = cmp.getContext('2d'), mini = $('#mini'), mx = mini.getContext('2d'), cyl = $('#cyl'), cyx = cyl.getContext('2d');
const bearing = (dx, dz) => (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
const wrapDeg = d => ((d + 540) % 360) - 180;
function targetPos() { const a = world.act; if (!a) return null; const e = world.en.get(a.tid); if (e) return { x: e.rx ?? e.x, y: e.ry ?? e.y, z: e.rz ?? e.z }; if (a.ty === 'hideout') { const h = HIDE[a.loc]; return h ? { x: h.x, y: h.h, z: h.z } : null; } return null; }
let hudT = 0;
function updHud(dt) {
  hudT -= dt; toastT -= dt; if (toastT <= 0) $('#toast').classList.remove('on');
  hmT -= dt; if (hmT <= 0) $('#hm').className = '';
  vig = Math.max(0, vig - dt * 0.6); $('#vig').style.opacity = (vig + (P.hp < 35 ? 0.35 : 0)).toFixed(2);
  $('#xh').className = P.aim ? 'aim' : '';
  const tp = targetPos();
  beacon.visible = !!tp && state === 'play'; if (tp) { beacon.position.set(tp.x, tp.y + 210, tp.z); const d = dist2(tp, P); beacon.material.opacity = clamp((d - 30) / 150, 0, 0.35); }
  // compass
  const W = cmp.width, Hh = cmp.height; cmx.clearRect(0, 0, W, Hh); cmx.fillStyle = 'rgba(26,15,8,.55)'; cmx.fillRect(0, 6, W, 26);
  const cb = bearing(Math.sin(P.cy), Math.cos(P.cy)), ppd = W / 180;
  cmx.textAlign = 'center'; cmx.textBaseline = 'middle';
  for (let d = 0; d < 360; d += 15) { const o = wrapDeg(d - cb); if (Math.abs(o) > 88) continue; const x = W / 2 + o * ppd; const lab = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[d];
    if (lab) { cmx.fillStyle = lab === 'N' ? '#ff8a5a' : '#f2dfb4'; cmx.font = (lab.length === 1 ? 'bold 17px' : 'bold 13px') + ' Alegreya Sans, sans-serif'; cmx.fillText(lab, x, 19); } else { cmx.fillStyle = 'rgba(242,223,180,.6)'; cmx.fillRect(x - 1, 14, 2, 10); } }
  const mark = (x, z, col, big) => { const o = wrapDeg(bearing(x - P.x, z - P.z) - cb); const px = W / 2 + clamp(o, -88, 88) * ppd; cmx.fillStyle = col; cmx.beginPath(); cmx.moveTo(px, big ? 2 : 6); cmx.lineTo(px + (big ? 7 : 5), big ? 12 : 13); cmx.lineTo(px - (big ? 7 : 5), big ? 12 : 13); cmx.fill(); };
  for (const r of Net.peers.values()) if (r.s && r.s.p) mark(+r.s.p[0], +r.s.p[2], COLORS[+r.s.c] || '#fff');
  if (Math.hypot(HZ.x - P.x, HZ.z - P.z) > 30 && !P.mounted) mark(HZ.x, HZ.z, '#d9b88a');
  if (tp) mark(tp.x, tp.z, '#ff3a1a', true);
  cmx.fillStyle = '#ffe39c'; cmx.fillRect(W / 2 - 1, 4, 2, 30);
  // minimap
  drawMini(tp);
  // cylinder
  const c = cyx; c.clearRect(0, 0, 72, 72); c.save(); c.translate(36, 36); c.rotate(P.reload > 0 ? P.reload * 6 : (6 - P.ammo) * Math.PI / 3);
  c.fillStyle = '#5a5550'; c.strokeStyle = '#1a0f08'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 32, 0, 7); c.fill(); c.stroke();
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 - Math.PI / 2; c.beginPath(); c.arc(Math.cos(a) * 19, Math.sin(a) * 19, 8, 0, 7); c.fillStyle = (P.reload <= 0 && i < P.ammo) ? '#e0ac48' : '#1d1a18'; c.fill(); }
  c.restore();
  if (hudT > 0) return; hudT = 0.1;
  $('#hpb').style.width = clamp(P.hp, 0, 100) + '%'; $('#stb').style.width = HZ.stam + '%';
  moneyPop = Math.max(0, moneyPop - 0.1);
  $('#money').textContent = '$' + save.money; if (save.claimed) { const s = document.createElement('small'); s.textContent = save.claimed + ' bounties claimed'; $('#money').appendChild(s); }
  $('#money').style.transform = `scale(${1 + moneyPop * 0.25})`; $('#money').style.transformOrigin = 'left center';
  $('#ammot').textContent = P.reload > 0 ? '…' : P.ammo;
  $('#prompt').textContent = computePrompt() || (look ? '' : 'M or click — look & shoot with your mouse or trackpad');
  const a = world.act, bc = $('#bcard'); bc.classList.toggle('hide', !a);
  if (a) { $('#btype').textContent = TYPES[a.ty] || 'Bounty'; $('#bname').textContent = a.nm; const d = tp ? Math.round(dist2(tp, P)) : null; $('#binfo').textContent = `$${a.r} · ${d != null ? d + ' m' : locName(a)}${a.ty === 'duel' ? ' · press E near him to duel' : a.ty === 'train' ? ' · board the train' : ''}`; }
  const ps = $('#posse'); ps.textContent = '';
  if (Net.mode === 'posse') {
    const rows = [[save.name + ' (you)', P.hp, P.downed]]; for (const r of Net.peers.values()) if (r.s) rows.push([clean(r.s.n), +r.s.hp || 0, r.s.a && r.s.a[3]]);
    for (const [n, hp, dn] of rows) { const d = document.createElement('div'); d.textContent = n + (dn ? ' — DOWN' : ''); if (dn) d.className = 'dn'; const i = document.createElement('i'), b = document.createElement('b'); b.style.width = clamp(hp, 0, 100) + '%'; i.appendChild(b); d.appendChild(i); ps.appendChild(d); }
  }
}
function drawMini(tp) {
  const S = 180, Rm = 220, sc = S / (2 * Rm), ms = 512 / WS; mx.save(); mx.clearRect(0, 0, S, S); mx.beginPath(); mx.arc(S / 2, S / 2, S / 2, 0, 7); mx.clip();
  if (mapImg) mx.drawImage(mapImg, (P.x - Rm + HALF) * ms, (P.z - Rm + HALF) * ms, 2 * Rm * ms, 2 * Rm * ms, 0, 0, S, S);
  const w2m = (x, z) => [(x - P.x) * sc + S / 2, (z - P.z) * sc + S / 2];
  mx.fillStyle = '#2a1a0f'; for (const c of CARS) { const t = CT[CARS.indexOf(c)]; const [x, y] = w2m(t.x, t.z); mx.fillRect(x - 2, y - 2, 4, 4); }
  for (const e of world.en.values()) { if (e.st === 3) continue; const [x, y] = w2m(e.rx ?? e.x, e.rz ?? e.z); if (Math.hypot(x - S / 2, y - S / 2) > S / 2) continue; mx.fillStyle = e.boss ? '#ff2a10' : '#b0281a'; mx.beginPath(); mx.arc(x, y, e.boss ? 4.5 : 3, 0, 7); mx.fill(); }
  { const [x, y] = w2m(HZ.x, HZ.z); mx.fillStyle = '#6b4226'; mx.beginPath(); mx.arc(x, y, 3.5, 0, 7); mx.fill(); }
  { const [x, y] = w2m(BOARD.x, BOARD.z); mx.fillStyle = '#ffe39c'; mx.fillRect(x - 3, y - 3, 6, 6); }
  for (const r of Net.peers.values()) if (r.s && r.s.p) { const [x, y] = w2m(+r.s.p[0], +r.s.p[2]); mx.fillStyle = COLORS[+r.s.c] || '#fff'; mx.strokeStyle = '#000'; mx.beginPath(); mx.arc(x, y, 4, 0, 7); mx.fill(); mx.stroke(); }
  if (tp) { let [x, y] = w2m(tp.x, tp.z); const dx = x - S / 2, dy = y - S / 2, d = Math.hypot(dx, dy); if (d > S / 2 - 8) { x = S / 2 + dx / d * (S / 2 - 8); y = S / 2 + dy / d * (S / 2 - 8); } mx.fillStyle = '#ff3a1a'; mx.strokeStyle = '#fff'; mx.lineWidth = 2; mx.beginPath(); mx.arc(x, y, 6, 0, 7); mx.fill(); mx.stroke(); }
  mx.translate(S / 2, S / 2); mx.rotate(bearing(Math.sin(P.cy), Math.cos(P.cy)) * Math.PI / 180); mx.fillStyle = '#fff6dc'; mx.strokeStyle = '#1a0f08'; mx.lineWidth = 2; mx.beginPath(); mx.moveTo(0, -8); mx.lineTo(6, 6); mx.lineTo(0, 3); mx.lineTo(-6, 6); mx.closePath(); mx.fill(); mx.stroke();
  mx.restore();
}
function drawBigMap() {
  const c = $('#mapc'), x = c.getContext('2d'), S = c.width, m = v => (v + HALF) / WS * S; x.drawImage(mapImg, 0, 0, S, S);
  const tp = targetPos(); if (tp) { x.fillStyle = '#ff3a1a'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(m(tp.x), m(tp.z), 9, 0, 7); x.fill(); x.stroke(); }
  for (const r of Net.peers.values()) if (r.s && r.s.p) { x.fillStyle = COLORS[+r.s.c] || '#fff'; x.beginPath(); x.arc(m(+r.s.p[0]), m(+r.s.p[2]), 6, 0, 7); x.fill(); }
  x.fillStyle = '#2a1a0f'; x.font = 'bold 14px Alegreya Sans'; x.textAlign = 'center'; x.fillText('Bounty board', m(BOARD.x), m(BOARD.z) - 12);
  x.save(); x.translate(m(P.x), m(P.z)); x.rotate(bearing(Math.sin(P.cy), Math.cos(P.cy)) * Math.PI / 180); x.fillStyle = '#fff6dc'; x.strokeStyle = '#1a0f08'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -11); x.lineTo(8, 8); x.lineTo(0, 4); x.lineTo(-8, 8); x.closePath(); x.fill(); x.stroke(); x.restore();
}

// ---------------- local avatar & misc per-frame ----------------
let hoofPh = 0;
function updLocalVis(dt) {
  if (!man) return;
  man.visible = state !== 'menu' && state !== 'loading';
  horse.visible = man.visible;
  man.position.set(P.x, P.y + (P.mounted ? 0.95 : 0) + (P.downed ? 0.25 : 0), P.z); man.rotation.y = P.yaw; man.rotation.x = P.downed ? -Math.PI / 2 : 0;
  animMan(man, dt, { spd: P.mounted ? 0 : P.spd, mounted: P.mounted, aim: P.aim || TIME - P.lastFire < 0.6 || !!duel, pitch: P.cp, kick: P.kick });
  horse.position.set(HZ.x, HZ.y, HZ.z); horse.rotation.y = HZ.yaw;
  const ph = animHorse(horse, dt, HZ.spd);
  if (Math.abs(HZ.spd) > 3 && Math.floor(ph / Math.PI) !== Math.floor(hoofPh / Math.PI)) sfx.hoof(volAt(HZ.x, HZ.y, HZ.z) * 0.8);
  hoofPh = ph;
  // fire flicker & tumbleweeds & train smoke
  FIRES.forEach((f, i) => { f.scale.set(1, 0.8 + Math.sin(TIME * 13 + i * 2) * 0.2 + Math.random() * 0.1, 1); });
  for (const w of WEEDS) { w.x += w.v * dt; w.z += w.v * 0.35 * dt; if (w.x > 760 || Math.abs(w.x - camera.position.x) > 400) { w.x = camera.position.x - R(150, 300); w.z = camera.position.z + R(-200, 200); } const y = hAt(w.x, w.z); w.m.position.set(w.x, y + 0.6 + Math.abs(Math.sin(TIME * 3 + w.v)) * 0.6, w.z); w.m.rotation.z -= w.v * dt * 1.6; }
  if (world.tv > 1 && Math.random() < dt * 14) puff(stackPos.x, stackPos.y, stackPos.z, { vx: R(-.5, .5), vy: R(2, 3.5), vz: R(-.5, .5), life: 2.4, max: 2.4, size: 1.2, grow: 2.2, r: .35, g: .32, b: .3, a: .5 });
}

// ---------------- main loop ----------------
let last = performance.now(), sendT = 0, electT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const rdt = Math.min(0.05, (now - last) / 1000); last = now;
  if (slowT > 0) { slowT -= rdt; timeScale = 0.3; } else timeScale = 1;
  const dt = rdt * timeScale; TIME += dt;
  if (Net.mode === 'posse') { electT -= rdt; if (electT <= 0) { electT = 0.5; electHost(); } }
  if (isHost()) simWorld(dt); else clientWorld(dt);
  placeTrain(world.ts);
  if (state === 'play' || state === 'pause') { updatePlayer(dt); updDuel(rdt); }
  updLocalVis(dt); updEnemies(dt); updRemote(dt); updFx(dt); updCamera(rdt);
  sky.position.copy(camera.position);
  if (state === 'play' || state === 'pause') updHud(rdt);
  if (Net.mode === 'posse' && Net.send && Net.me !== '?') { sendT -= rdt; if (sendT <= 0) { sendT = 1 / 15; Net.send(myPres()); } }
  renderer.render(scene, camera);
}

// keeps the shared world alive while this tab is hidden (browsers pause animation frames)
setInterval(() => {
  const now = performance.now(); if (now - last < 300 || state === 'menu' || state === 'loading') return;
  let el = Math.min(2, (now - last) / 1000); last = now;
  while (el > 0) { const dt = Math.min(0.05, el); el -= dt; TIME += dt; if (isHost()) simWorld(dt); else clientWorld(dt); placeTrain(world.ts); updatePlayer(dt); }
  if (Net.mode === 'posse') { electHost(); if (Net.send && Net.me !== '?') Net.send(myPres()); }
}, 250);

// ---------------- boot ----------------
async function boot() {
  try { await Promise.race([document.fonts.load('64px Rye'), sleep(2500)]); await Promise.race([document.fonts.load('bold 52px "Alegreya Sans"'), sleep(1000)]); } catch (e) {}
  buildTerrain(); buildTrack(); buildTown(); buildHideouts(); buildNature(); buildTrain(); buildMapImage();
  horse = makeHorse('#6b4226'); scene.add(horse); rebuildMan();
  placeTrain(world.ts); placeTrain(world.ts);
  setupMenu();
  requestAnimationFrame(t => { last = t; frame(t); });
}
window.BF = { P, HZ, world, Net, CT, camera, enemyHit, terrainHit, emitEv, get duel() { return duel; }, startDuel, acceptBounty, spawn, fire, hAt };
boot().catch(e => { console.error(e); $('#loading').textContent = 'The trail washed out: ' + e.message; });
}
