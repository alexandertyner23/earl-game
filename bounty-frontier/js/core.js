'use strict';
// ============================================================
// Bounty Frontier · core
// Shared helpers, simplex noise, save data, renderer, sky, and the game state every other file uses.
// The files in js/ are plain scripts loaded in order by index.html, so no build step is needed
// and the folder can be served as-is by GitHub Pages.
// ============================================================
const GAME_VERSION = '1.13';
const T = THREE, $ = s => document.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, R = (a, b) => a + Math.random() * (b - a);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapA = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
const angLerp = (a, b, t) => a + wrapA(b - a) * clamp(t, 0, 1);
const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;
const pick = a => a[Math.random() * a.length | 0];
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ease = (k, dt) => 1 - Math.exp(-k * dt);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
let seed = 20261210; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const rr = (a, b) => a + rnd() * (b - a);
const rpick = a => a[rnd() * a.length | 0];
function hash(x, z) { const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); }

// ---------------- 2D simplex noise ----------------
const SXP = (() => {
  let s = 90210; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const out = new Uint8Array(512); for (let i = 0; i < 512; i++) out[i] = p[i & 255]; return out;
})();
const SXG = [1, 1, -1, 1, 1, -1, -1, -1, 1, 0, -1, 0, 0, 1, 0, -1];
const SF2 = 0.5 * (Math.sqrt(3) - 1), SG2 = (3 - Math.sqrt(3)) / 6;
function simplex(x, y) {
  const s = (x + y) * SF2, i = Math.floor(x + s), j = Math.floor(y + s), t = (i + j) * SG2;
  const x0 = x - (i - t), y0 = y - (j - t), i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
  const x1 = x0 - i1 + SG2, y1 = y0 - j1 + SG2, x2 = x0 - 1 + 2 * SG2, y2 = y0 - 1 + 2 * SG2, ii = i & 255, jj = j & 255;
  let n = 0, tt, g;
  tt = 0.5 - x0 * x0 - y0 * y0; if (tt > 0) { g = (SXP[ii + SXP[jj]] & 7) * 2; tt *= tt; n += tt * tt * (SXG[g] * x0 + SXG[g + 1] * y0); }
  tt = 0.5 - x1 * x1 - y1 * y1; if (tt > 0) { g = (SXP[ii + i1 + SXP[jj + j1]] & 7) * 2; tt *= tt; n += tt * tt * (SXG[g] * x1 + SXG[g + 1] * y1); }
  tt = 0.5 - x2 * x2 - y2 * y2; if (tt > 0) { g = (SXP[ii + 1 + SXP[jj + 1]] & 7) * 2; tt *= tt; n += tt * tt * (SXG[g] * x2 + SXG[g + 1] * y2); }
  return 70 * n;
}
function fbm(x, z, o = 4) { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * simplex(x * f, z * f); n += a; a *= 0.5; f *= 2.02; } return s / n; }

// ---------------- save (localStorage, per browser) ----------------
const COLORS = ['#b5462e', '#2f6f9f', '#5f7f3a', '#8a5a9e', '#d08a1e', '#e8e0cc'];
const GUNS = ['revolver', 'dual', 'rifle', 'shotgun'];
let save = { name: '', color: 0, money: 50, claimed: 0, honor: 50, guns: ['revolver'], cur: 'revolver', ammo: { p: 36, r: 0, s: 0 }, tonics: 1, fast: false, stam: false, pos: null, de: 100, music: true };
try { const o = JSON.parse(localStorage.getItem('bf.save') || '{}'); if (o && typeof o === 'object') Object.assign(save, o); } catch (e) {}
save.guns = GUNS.filter(g => g === 'revolver' || (Array.isArray(save.guns) && save.guns.includes(g)));
if (!save.guns.includes(save.cur)) save.cur = 'revolver';
save.ammo = Object.assign({ p: 36, r: 0, s: 0 }, save.ammo && typeof save.ammo === 'object' ? save.ammo : {});
for (const k of ['p', 'r', 's']) save.ammo[k] = clamp(Math.round(+save.ammo[k] || 0), 0, 999);
save.money = Math.max(0, Math.round(+save.money || 0)); save.honor = clamp(Number.isFinite(+save.honor) ? +save.honor : 50, 0, 100);
save.tonics = clamp(Math.round(+save.tonics || 0), 0, 20); save.de = clamp(Number.isFinite(+save.de) ? +save.de : 100, 0, 100);
save.fp = !!save.fp; if (!(Array.isArray(save.wp) && save.wp.length === 2 && save.wp.every(Number.isFinite))) save.wp = null; save.dyn = clamp(Math.round(save.dyn == null ? 2 : +save.dyn || 0), 0, 20);
if (!Array.isArray(save.pos) || save.pos.length !== 2 || !save.pos.every(Number.isFinite)) save.pos = null;
const persist = () => { try { localStorage.setItem('bf.save', JSON.stringify(save)); } catch (e) {} };

// ---------------- renderer, sky, light ----------------
const canvas = $('#c');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(65, 1, 0.1, 5000);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const FOG = new T.Color('#e8b487');
scene.fog = new T.Fog(FOG, 200, 1250);
const sunDir = new T.Vector3(-0.55, 0.32, -0.77).normalize();
const skyU = { sun: { value: sunDir.clone() }, top: { value: new T.Color('#4d7abd') }, mid: { value: new T.Color('#f2bd87') }, low: { value: new T.Color('#e8b387') }, glow: { value: new T.Color('#ff9e4d') }, stars: { value: 0 } };
const sky = new T.Mesh(new T.SphereGeometry(3500, 32, 16), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vd;void main(){vd=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform vec3 sun,top,mid,low,glow;uniform float stars;varying vec3 vd;float h3(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453);}' +
    'void main(){float h=vd.y;vec3 c=mix(mid,top,smoothstep(0.,.5,h));c=mix(low,c,smoothstep(-.05,.04,h));float s=max(dot(vd,sun),0.);' +
    'c+=glow*pow(s,6.)*.5+vec3(1.,.93,.75)*pow(s,600.)*3.*smoothstep(-.08,.02,sun.y);float m=max(dot(vd,-sun),0.);c+=vec3(.92,.94,1.)*smoothstep(.9993,.9996,m)*stars;' +
    'if(stars>0.){vec3 q=floor(vd*320.);float st=step(.9972,h3(q));c+=vec3(st)*stars*smoothstep(0.,.15,h)*(.6+.4*h3(q+1.));}gl_FragColor=vec4(c,1.);}'
}));
sky.renderOrder = -1; scene.add(sky);
const hemi = new T.HemisphereLight(0xffe0bd, 0x8a5536, 0.62); scene.add(hemi);
const sun = new T.DirectionalLight(0xffc489, 0.95);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 600 });
sun.shadow.bias = -0.0008; scene.add(sun, sun.target);
const flashLight = new T.PointLight(0xffc070, 0, 14); scene.add(flashLight);

// ---------------- mesh helpers ----------------
const MC = {}, GC = {};
const mat = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); return MC[k] || (MC[k] = new T.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, o))); };
const bgeo = (w, h, d) => { const k = 'b' + w + ',' + h + ',' + d; return GC[k] || (GC[k] = new T.BoxGeometry(w, h, d)); };
const cgeo = (a, b, h, s) => { const k = 'c' + a + ',' + b + ',' + h + ',' + s; return GC[k] || (GC[k] = new T.CylinderGeometry(a, b, h, s)); };
function bx(w, h, d, c, x = 0, y = 0, z = 0, p = scene) { const m = new T.Mesh(bgeo(w, h, d), typeof c === 'string' ? mat(c) : c); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; }
function cy(a, b, h, s, c, x = 0, y = 0, z = 0, p = scene) { const m = new T.Mesh(cgeo(a, b, h, s), typeof c === 'string' ? mat(c) : c); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; }
const M4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
// merge simple geometries into one vertex-coloured geometry (one draw call)
function mergeGeos(list) {
  const pos = [], nor = [], col = [], c = new T.Color();
  for (const [g0, hex, m] of list) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(); if (m) g.applyMatrix4(m); c.set(hex);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
    g.dispose();
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere(); return g;
}
const VCOL = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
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
function signMesh(txt, w, h, o = {}) { return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial(Object.assign({ map: tex(textCanvas(txt, Object.assign({ size: 66 }, o))) }, o.double ? { side: T.DoubleSide } : {}))); }

// ---------------- shared game state ----------------
let state = 'loading', fallbackLook = false, timeScale = 1, slowT = 0, TIME = 0;
const K = {};
const P = {
  x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: Math.PI / 2, cy: Math.PI / 2, cp: -0.1, mounted: false, hp: 100, reload: 0, fireCd: 0, lastFire: -9, lastHurt: -9,
  downed: false, bleed: 0, onGround: true, onCar: -1, spd: 0, aim: false, kick: 0, holdE: 0, holdR: 0, clip: { revolver: 6, dual: 12, rifle: 8, shotgun: 2 },
  wanted: 0, lawLeft: 0, crimeTown: -1, seenT: 0, combatT: -99, dualSide: 0, ropeT: 0,
};
const HZ = { x: 0, y: 0, z: 0, yaw: Math.PI / 2, spd: 0, turn: 0, call: false, stam: 100, pitch: 0, roll: 0 };
const world = {
  en: new Map(), ts: 300, tv: 14, tw: 0, tod: 0.6, boards: [0, 1, 2, 3, 4].map(() => [null, null, null]), refill: [0, 1, 2, 3, 4].map(() => [0, 0, 0]),
  act: null, eid: 0, pid: 0, hide: [], loot: new Map(), lid: 0, pay: 0, patrolT: 40, lawT: {}, pg: 0, enc: new Map(), encT: 45,
};
const Net = { mode: 'solo', me: 'me', peers: new Map(), seq: 0, ev: [], j: Date.now(), code: '', kind: '', send: null, lastSend: 0, hostId: 'me', wasHost: true };
let man = null, horse = null;
