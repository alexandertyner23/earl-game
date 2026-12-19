// The playable slice of Stillwater: one outdoor block and three interiors.
// Units are meters. +x is east, +z is south, y is up.
// Each area keeps its own colliders, doors and camera-blocking meshes.
// Interiors are built far from the street and reached through door transitions.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HOLES, TREES, CLUBHOUSE, RANGE, PUTTING, BOUNDS, YD } from './course.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeTable, makeBallMesh, rackBalls, R as BALL_R, SURF } from './pool.js';
import { makePerson } from './people.js';

/* ---------- textures drawn in code ---------- */
function brand(file, tex, draw) {
  const img = new Image();
  img.onload = () => { draw(tex.image.getContext('2d'), img, tex.image.width, tex.image.height); tex.needsUpdate = true; };
  img.onerror = () => {}; // no file: keep the original marks
  img.src = 'assets/branding/' + file;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
function noisy(g, w, h, base, spread, n = 4000, size = 2) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = (Math.random() - .5) * spread;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    g.fillRect(Math.random() * w, Math.random() * h, size, size);
  }
}
const TEX = {
  brick: canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d9cdb8'; g.fillRect(0, 0, w, h);
    const bh = 16, bw = 48;
    for (let y = 0; y < h; y += bh) for (let x = -(y / bh % 2) * bw / 2; x < w; x += bw) {
      const r = 128 + Math.random() * 30, gg = 52 + Math.random() * 14, b = 38 + Math.random() * 10;
      g.fillStyle = `rgb(${r},${gg},${b})`; g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
    }
  }),
  darkBrick: canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3a3330'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = -(y / 16 % 2) * 24; x < w; x += 48) {
      const v = 60 + Math.random() * 25; g.fillStyle = `rgb(${v + 20},${v},${v - 8})`; g.fillRect(x + 1.5, y + 1.5, 45, 13);
    }
  }),
  asphalt: canvasTex(256, 256, (g, w, h) => noisy(g, w, h, '#3b3e42', .12, 9000, 2)),
  concrete: canvasTex(256, 256, (g, w, h) => {
    noisy(g, w, h, '#b9b5ac', .08, 5000, 2);
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  }),
  grass: canvasTex(256, 256, (g, w, h) => {
    noisy(g, w, h, '#5b8a3c', .14, 12000, 2);
  }),
  wood: canvasTex(512, 512, (g, w, h) => {
    for (let y = 0; y < h; y += 32) {
      const v = 175 + Math.random() * 30; g.fillStyle = `rgb(${v},${v * .72},${v * .45})`; g.fillRect(0, y, w, 32);
      g.fillStyle = 'rgba(80,40,10,.25)'; g.fillRect(0, y, w, 1.5);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,50,20,${Math.random() * .12})`; g.fillRect(Math.random() * w, y + Math.random() * 32, 40 + Math.random() * 120, 1); }
      for (let x = Math.random() * 200; x < w; x += 160 + Math.random() * 200) { g.fillStyle = 'rgba(80,40,10,.3)'; g.fillRect(x, y, 1.5, 32); }
    }
  }),
  darkWood: canvasTex(512, 512, (g, w, h) => {
    for (let y = 0; y < h; y += 40) {
      const v = 60 + Math.random() * 18; g.fillStyle = `rgb(${v + 10},${v * .7},${v * .5})`; g.fillRect(0, y, w, 40);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y, w, 2);
      for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .15})`; g.fillRect(Math.random() * w, y + Math.random() * 40, 60 + Math.random() * 150, 1); }
    }
  }),
  tile: canvasTex(256, 256, (g, w, h) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const v = 214 + Math.random() * 18; g.fillStyle = `rgb(${v},${v},${v - 6})`; g.fillRect(x * 64, y * 64, 64, 64);
      g.strokeStyle = 'rgba(0,0,0,.18)'; g.strokeRect(x * 64 + .5, y * 64 + .5, 63, 63);
    }
  }),
  felt: canvasTex(128, 128, (g, w, h) => noisy(g, w, h, '#1f6b4a', .06, 3000, 1)),
  stucco: canvasTex(256, 256, (g, w, h) => noisy(g, w, h, '#d8c9a8', .07, 7000, 2)),
  plaster: canvasTex(256, 256, (g, w, h) => noisy(g, w, h, '#e9e3d6', .04, 4000, 2)),
  ceilTile: canvasTex(256, 256, (g, w, h) => { // acoustic drop-ceiling tiles
    noisy(g, w, h, '#c9cbc6', .05, 6000, 1);
    g.strokeStyle = '#8d918e'; g.lineWidth = 5; g.strokeRect(0, 0, w, h);
  }),
  greenWall: canvasTex(256, 256, (g, w, h) => noisy(g, w, h, '#23463a', .05, 4000, 2)),
};
function tex(name, rx, ry) { const t = TEX[name].clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t; }

function signTex(text, { bg = '#101820', fg = '#F2F0E7', w = 1024, h = 192, font = '700 110px Oswald, Impact, sans-serif', ball = false, border = null } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20); }
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    let x = w / 2;
    if (ball) {
      const r = h * .32, bx = h * .55;
      g.fillStyle = '#0b0d10'; g.beginPath(); g.arc(bx, h / 2, r, 0, 7); g.fill();
      g.fillStyle = '#F2F0E7'; g.beginPath(); g.arc(bx, h / 2, r * .5, 0, 7); g.fill();
      g.fillStyle = '#0b0d10'; g.font = `700 ${r * .75}px Oswald, sans-serif`; g.fillText('8', bx, h / 2 + 2);
      g.fillStyle = fg; g.font = font; x = w / 2 + h * .3;
    }
    // shrink the lettering until it fits the sign
    const room = (ball ? w - h * .9 : w) * .9; let size = parseInt(font.match(/(\d+)px/)[1]);
    while (g.measureText(text).width > room && size > 20) { size -= 4; g.font = font.replace(/\d+px/, size + 'px'); }
    g.fillText(text, x, h / 2 + 4);
  });
}

/* ---------- builder ---------- */
const M = (opts) => new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0, ...opts });
const MAT = {
  asphalt: M({ map: tex('asphalt', 30, 30), roughness: .95 }),
  grass: M({ map: tex('grass', 60, 60), roughness: 1 }),
  paint: M({ color: '#f1efe6', roughness: .7 }),
  yellow: M({ color: '#e7c04a', roughness: .7 }),
  glass: M({ color: '#2c4656', roughness: .15, metalness: .6, emissive: '#0d1a22' }),
  warmGlass: M({ color: '#6b5a3c', roughness: .2, metalness: .3, emissive: '#ffcf8a', emissiveIntensity: .55 }),
  stone: M({ color: '#d9cfbb', roughness: .8 }),
  metal: M({ color: '#3a4046', roughness: .4, metalness: .7 }),
  brass: M({ color: '#C8A665', roughness: .35, metalness: .8 }),
  black: M({ color: '#141619', roughness: .6 }),
  trunk: M({ color: '#5a4230', roughness: 1 }),
  leaf: M({ color: '#4f7f39', roughness: .9, flatShading: true }),
  leaf2: M({ color: '#3f6e31', roughness: .9, flatShading: true }),
  lampGlow: M({ color: '#fff3d6', emissive: '#ffe3a8', emissiveIntensity: 1.2 }),
  cream: M({ color: '#ece4d2' }),
  seat: M({ color: '#2a3a46', roughness: .6 }),
  seatAlt: M({ color: '#35505f', roughness: .6 }),
  rail: M({ map: tex('darkWood', 2, 1), roughness: .5 }),
  felt: M({ map: tex('felt', 4, 2), roughness: 1 }),
  counter: M({ color: '#5b4632', roughness: .5 }),
  fridge: M({ color: '#cfe9ff', emissive: '#bfe3ff', emissiveIntensity: .45, roughness: .1 }),
  shelf: M({ color: '#d5d8db', roughness: .5, metalness: .3 }),
  ceiling: M({ map: tex('ceilTile', 1, 1), roughness: .95 }),
  lightPanel: M({ color: '#ffffff', emissive: '#fffaf0', emissiveIntensity: 1 }),
};

export class Area {
  constructor(id, name, offset) {
    this.id = id; this.name = name; this.offset = offset;
    this.group = new THREE.Group(); this.group.position.set(offset.x, 0, offset.z);
    this.colliders = []; this.solids = []; this.doors = []; this.spots = {};
    this.map = { rects: [], labels: [] }; this.surface = 'concrete';
    this.bounds = null; this.indoor = true; this.lights = [];
  }
  // add a box; y is the bottom of the box. Coordinates are local to the area.
  box(w, h, d, mat, x, y, z, { collide = true, solid = true, cast = true, receive = true, top = null, map = null, rotY = 0 } = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z); m.rotation.y = rotY;
    m.castShadow = cast; m.receiveShadow = receive;
    this.group.add(m);
    if (collide && !rotY) this.collider(x - w / 2, x + w / 2, z - d / 2, z + d / 2, top ?? y + h, y);
    if (solid) this.solids.push(m);
    if (map) this.map.rects.push({ x: x - w / 2, z: z - d / 2, w, d, ...map });
    return m;
  }
  collider(x0, x1, z0, z1, top, bottom = 0) {
    const o = this.offset;
    this.colliders.push({ minX: x0 + o.x, maxX: x1 + o.x, minZ: z0 + o.z, maxZ: z1 + o.z, top, bottom });
  }
  add(obj) { this.group.add(obj); return obj; }
  world(x, z) { return { x: x + this.offset.x, z: z + this.offset.z }; }
  // a room: floor, four walls with an optional door gap on the south wall, and a ceiling
  room(x0, x1, z0, z1, h, { floor, wall, ceiling = null, doorX = null, doorW = 1.8, northGap = null, skipSouth = false } = {}) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, t = .3;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floor); f.rotation.x = -Math.PI / 2; f.position.set(cx, 0, cz); f.receiveShadow = true; this.group.add(f);
    if (!ceiling) { ceiling = MAT.ceiling.clone(); ceiling.map = MAT.ceiling.map.clone(); ceiling.map.repeat.set(w / 1.2, d / 1.2); ceiling.map.needsUpdate = true; ceiling.emissive.set('#ffffff'); ceiling.emissiveMap = ceiling.map; ceiling.emissiveIntensity = .32; }
    const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceiling); c.rotation.x = Math.PI / 2; c.position.set(cx, h, cz); this.group.add(c); this.solids.push(c);
    this.box(t, h, d + t * 2, wall, x0 - t / 2, 0, cz, { cast: false });
    this.box(t, h, d + t * 2, wall, x1 + t / 2, 0, cz, { cast: false });
    const wallZ = (z, gap) => {
      if (gap == null) { this.box(w, h, t, wall, cx, 0, z, { cast: false }); return; }
      const gaps = (Array.isArray(gap[0]) ? gap : [gap]).slice().sort((p, q) => p[0] - q[0]); let x = x0;
      for (const [gx, gw] of gaps) {
        if (gx - gw / 2 > x) this.box(gx - gw / 2 - x, h, t, wall, (x + gx - gw / 2) / 2, 0, z, { cast: false });
        this.box(gw, h - 2.6, t, wall, gx, 2.6, z, { cast: false, collide: false }); x = gx + gw / 2;
      }
      if (x1 > x) this.box(x1 - x, h, t, wall, (x + x1) / 2, 0, z, { cast: false });
    };
    wallZ(z0 - t / 2, northGap);
    if (!skipSouth) {
      wallZ(z1 + t / 2, null);
      // doors lead outside through a transition, so the wall stays solid and the door is drawn on it
      if (doorX != null) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(doorW + .24, 2.52, .06), MAT.black); frame.position.set(doorX, 1.26, z1 - .01); this.group.add(frame);
        const leaf = new THREE.Mesh(new THREE.PlaneGeometry(doorW, 2.4), MAT.warmGlass); leaf.position.set(doorX, 1.2, z1 - .05); leaf.rotation.y = Math.PI; this.group.add(leaf);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(doorW * .7, .05, .05), MAT.brass); bar.position.set(doorX, 1.05, z1 - .08); this.group.add(bar);
        const exit = new THREE.Mesh(new THREE.PlaneGeometry(.6, .22), new THREE.MeshStandardMaterial({ map: signTex('EXIT', { bg: '#0d3b25', fg: '#52C88C', w: 256, h: 96, font: '700 70px Oswald, sans-serif' }), emissive: '#52C88C', emissiveIntensity: .25 }));
        exit.position.set(doorX, 2.75, z1 - .05); exit.rotation.y = Math.PI; this.group.add(exit);
      }
    }
    this.map.rects.push({ x: x0, z: z0, w, d, kind: 'floor' });
  }
  door(x, z, label, to, spawn, { yaw = 0, kind = 'door', y = 0 } = {}) {
    const p = this.world(x, z);
    this.doors.push({ x: p.x, z: p.z, y, label, to, spawn, yaw, kind });
  }
}

/* ---------- props ---------- */
function tree(area, x, z, s = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.16 * s, .24 * s, 2.6 * s, 7), MAT.trunk); trunk.position.y = 1.3 * s; trunk.castShadow = true; g.add(trunk);
  const crowns = [[0, 3.6, 0, 1.9], [.8, 3.1, .4, 1.3], [-.7, 3.3, -.3, 1.4], [0, 4.6, 0, 1.2]];
  crowns.forEach(([a, b, c, r], i) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), i % 2 ? MAT.leaf2 : MAT.leaf); m.position.set(a * s, b * s, c * s); m.castShadow = true; g.add(m); });
  g.position.set(x, 0, z); g.rotation.y = Math.random() * 6; area.add(g);
  area.collider(x - .3, x + .3, z - .3, z + .3, 3);
  area.map.rects.push({ x: x - 1.8 * s, z: z - 1.8 * s, w: 3.6 * s, d: 3.6 * s, kind: 'tree' });
}
function lamp(area, x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, 5, 8), MAT.metal); pole.position.y = 2.5; pole.castShadow = true; g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, 1.1), MAT.metal); arm.position.set(0, 4.95, .45); g.add(arm);
  const head = new THREE.Mesh(new THREE.BoxGeometry(.32, .14, .55), MAT.metal); head.position.set(0, 4.9, .95); g.add(head);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(.26, .03, .45), MAT.lampGlow); glow.position.set(0, 4.82, .95); g.add(glow);
  g.position.set(x, 0, z); g.rotation.y = z < 0 ? 0 : Math.PI; area.add(g);
  area.collider(x - .12, x + .12, z - .12, z + .12, 5);
}
function bench(area, x, z, rotY = 0) {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, .08, .45), MAT.rail); seat.position.y = .45; g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, .4, .06), MAT.rail); back.position.set(0, .75, -.2); g.add(back);
  [-.75, .75].forEach(a => { const l = new THREE.Mesh(new THREE.BoxGeometry(.06, .45, .4), MAT.metal); l.position.set(a, .22, 0); g.add(l); });
  g.traverse(m => { m.castShadow = true; }); g.position.set(x, 0, z); g.rotation.y = rotY; area.add(g);
  const hw = rotY ? .3 : .95, hd = rotY ? .95 : .3; area.collider(x - hw, x + hw, z - hd, z + hd, .5);
}
function car(area, x, z, color, rotY = 0) {
  const g = new THREE.Group(), body = M({ color, roughness: .35, metalness: .5 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.8, .7, 4.4), body); b.position.y = .55; g.add(b);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, .6, 2.3), MAT.glass); cab.position.set(0, 1.2, -.2); g.add(cab);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, .08, 2.0), body); roof.position.set(0, 1.52, -.25); g.add(roof);
  [[-.85, 1.4], [.85, 1.4], [-.85, -1.4], [.85, -1.4]].forEach(([a, c]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .25, 14), MAT.black); w.rotation.z = Math.PI / 2; w.position.set(a, .34, c); g.add(w); });
  g.traverse(m => { m.castShadow = true; m.receiveShadow = true; }); g.position.set(x, 0, z); g.rotation.y = rotY; area.add(g);
  const hw = rotY ? 2.2 : .9, hd = rotY ? .9 : 2.2; area.collider(x - hw, x + hw, z - hd, z + hd, 1.55);
  area.solids.push(b);
}
// a basketball net: open cone with a diamond mesh texture; scaled and swayed by the hoops module on a make
let netTex = null;
export function makeNet(top = .23, bottom = .14, len = .45) {
  netTex = netTex || canvasTex(256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#f4f2ea'; g.lineWidth = 5; const n = 12;
    for (let i = -n; i <= n * 2; i++) { g.beginPath(); g.moveTo(i * w / n, 0); g.lineTo(i * w / n + h * .9, h); g.stroke(); g.beginPath(); g.moveTo(i * w / n, 0); g.lineTo(i * w / n - h * .9, h); g.stroke(); }
    g.lineWidth = 8; g.beginPath(); g.moveTo(0, 3); g.lineTo(w, 3); g.stroke(); });
  const geo = new THREE.CylinderGeometry(top, bottom, len, 18, 4, true); geo.translate(0, -len / 2, 0); // origin at the rim
  const net = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: netTex, transparent: true, alphaTest: .35, side: THREE.DoubleSide, roughness: .9 }));
  net.userData.base = geo.attributes.position.array.slice(); net.userData.len = len; net.castShadow = true;
  return net;
}
// a real ball rack: three tiers of five basketballs on a steel frame with wheels. userData.balls lists the 15 balls, bottom row first.
export function makeBallRack() {
  const g = new THREE.Group(), fr = M({ color: '#3a4046', metalness: .6, roughness: .4 }), ballMat = M({ color: '#d0652b', roughness: .8 }), seam = M({ color: '#1b1410', roughness: .9 });
  const W = 1.34, D = .36, tiers = [.3, .66, 1.02]; g.userData.balls = [];
  for (const sx of [-W / 2, W / 2]) for (const sz of [-D / 2, D / 2]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.035, 1.2, .035), fr); leg.position.set(sx, .6, sz); g.add(leg); }
  for (const y of tiers) {
    for (const sz of [-.1, .1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(W, .025, .025), fr); rail.position.set(0, y, sz); g.add(rail); }
    for (const sx of [-W / 2, W / 2]) { const end = new THREE.Mesh(new THREE.BoxGeometry(.025, .025, D), fr); end.position.set(sx, y, 0); g.add(end); }
    for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), ballMat); b.position.set(-.52 + i * .26, y + .11, 0); b.castShadow = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.121, .004, 4, 24), seam); b.add(ring); const r2 = ring.clone(); r2.rotation.y = Math.PI / 2; b.add(r2); const r3 = ring.clone(); r3.rotation.x = Math.PI / 2; b.add(r3);
      g.add(b); g.userData.balls.push(b); }
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(W + .05, .03, .05), fr); top.position.set(0, 1.2, 0); g.add(top);
  for (const sx of [-W / 2 + .04, W / 2 - .04]) for (const sz of [-D / 2, D / 2]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .03, 12), M({ color: '#111' })); wh.rotation.x = Math.PI / 2; wh.position.set(sx, .045, sz); g.add(wh); }
  return g;
}
function sign(area, text, w, h, x, y, z, rotY = 0, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M({ map: signTex(text, opts), emissive: opts.glow ? '#ffffff' : '#000000', emissiveMap: opts.glow ? signTex(text, opts) : null, emissiveIntensity: opts.glow ? .6 : 0, roughness: .5 }));
  m.position.set(x, y, z); m.rotation.y = rotY; area.add(m); return m;
}
function windows(area, x0, x1, y0, y1, z, cols, rows, mat = MAT.glass, dz = .02) {
  const ww = (x1 - x0) / cols, hh = (y1 - y0) / rows;
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ww * .62, hh * .6), mat);
    m.position.set(x0 + ww * (c + .5), y0 + hh * (r + .5), z + dz); m.rotation.y = dz > 0 ? 0 : Math.PI; area.add(m);
  }
}

/* ---------- OUTSIDE ---------- */
function buildOutside() {
  const A = new Area('outside', 'Stillwater', { x: 0, z: 0 });
  A.indoor = false; A.bounds = { minX: -86, maxX: 78, minZ: -168, maxZ: 70 };
  // ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 420), MAT.grass); ground.position.z = -60; ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; A.add(ground);
  // roads: Main Street (east-west) and Knoblock Street (north-south)
  let roadN = 0; const road = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), MAT.asphalt); m.rotation.x = -Math.PI / 2; m.position.set(x, .006 + .003 * roadN++, z); /* each strip at its own height so crossings don't flicker */ m.receiveShadow = true; A.add(m); A.map.rects.push({ x: x - w / 2, z: z - d / 2, w, d, kind: 'road' }); };
  road(180, 7, 0, 0); road(7, 180, 0, 0); road(7, 90, 0, -135);
  const stripe = (w, d, x, z, mat = MAT.paint) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, .024, z); m.receiveShadow = true; A.add(m); };
  for (let x = -88; x < 88; x += 6) if (Math.abs(x + 1.5) > 9) stripe(3, .15, x + 1.5, 0, MAT.yellow);
  for (let z = -178; z < 88; z += 6) if (Math.abs(z + 1.5) > 9) stripe(.15, 3, 0, z + 1.5, MAT.yellow);
  // crosswalks
  for (let i = -3; i <= 3; i += .9) { stripe(.45, 2.6, i, -5.2); stripe(.45, 2.6, i, 5.2); stripe(2.6, .45, -5.2, i); stripe(2.6, .45, 5.2, i); }
  // sidewalks (raised 15 cm, so you step up onto them)
  const walkMat = M({ map: tex('concrete', 1, 1) });
  const walk = (x0, x1, z0, z1) => {
    const w = x1 - x0, d = z1 - z0; const mat = walkMat.clone(); mat.map = tex('concrete', w / 3, d / 3);
    A.box(w, .15, d, mat, (x0 + x1) / 2, 0, (z0 + z1) / 2, { cast: false, solid: false, map: { kind: 'walk' } });
  };
  walk(-90, -3.5, -6.5, -3.5); walk(3.5, 90, -6.5, -3.5); walk(-90, -3.5, 3.5, 6.5); walk(3.5, 90, 3.5, 6.5);
  walk(-6.5, -3.5, -178, -6.5); walk(3.5, 6.5, -178, -6.5); walk(-6.5, -3.5, 6.5, 90); walk(3.5, 6.5, 6.5, 90);
  // arena plaza
  walk(-62, -6.5, -16, -6.5);

  /* Gallagher-Iba Arena (fictional layout) */
  const brick = (w, h) => M({ map: tex('brick', w / 4, h / 2.6) });
  const ax0 = -62, ax1 = -12, az0 = -62, az1 = -16, AH = 15;
  A.box(ax1 - ax0, AH, az1 - az0, brick(50, 15), (ax0 + ax1) / 2, 0, (az0 + az1) / 2, { map: { kind: 'building', label: 'Gallagher-Iba Arena' } });
  A.box(ax1 - ax0 + 1, .8, az1 - az0 + 1, MAT.stone, (ax0 + ax1) / 2, AH, (az0 + az1) / 2, { collide: false });
  A.box(ax1 - ax0 - 6, 2.4, az1 - az0 - 6, M({ color: '#7c8a8f', roughness: .6, metalness: .3 }), (ax0 + ax1) / 2, AH + .8, (az0 + az1) / 2, { collide: false });
  A.box(ax1 - ax0 + .4, .6, .4, MAT.stone, (ax0 + ax1) / 2, 4.2, az1 + .1, { collide: false });
  // tall arched windows across the front
  for (let i = 0; i < 9; i++) {
    const x = ax0 + 4 + i * 5.25; if (Math.abs(x + 37) < 4) continue;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 7), MAT.glass); win.position.set(x, 9, az1 + .03); A.add(win);
    const arch = new THREE.Mesh(new THREE.CircleGeometry(1.2, 16, 0, Math.PI), MAT.glass); arch.position.set(x, 12.5, az1 + .03); A.add(arch);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.8, .2, .3), MAT.stone); sill.position.set(x, 5.4, az1 + .1); A.add(sill);
  }
  // entrance: glass doors under a canopy
  A.box(9, 5.2, .6, MAT.stone, -37, 0, az1 + .1, { collide: false, solid: false });
  for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.4), MAT.warmGlass); d.position.set(-38.95 + i * 1.3, 1.35, az1 + .42); A.add(d); }
  A.box(11, .35, 4, MAT.stone, -37, 4.4, az1 + 2, { collide: false });
  [-41.8, -32.2].forEach(x => A.box(.45, 4.4, .45, MAT.stone, x, 0, az1 + 3.7));
  sign(A, 'GALLAGHER-IBA ARENA', 16, 1.8, -37, 6.4, az1 + .45, 0, { bg: '#e6dccb', fg: '#3b2a20', font: '700 120px Oswald, Impact, sans-serif' });
  A.door(-37, az1 + 1, 'Enter Gallagher-Iba Arena', 'arena', 'fromStreet');
  A.spots.arenaDoor = A.world(-37, az1 + 1.6);

  /* north-east block: parking and a lecture hall */
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), MAT.asphalt); lot.rotation.x = -Math.PI / 2; lot.position.set(35, .018, -25); lot.receiveShadow = true; A.add(lot);
  A.map.rects.push({ x: 15, z: -40, w: 40, d: 30, kind: 'lot', label: 'Parking' });
  for (let i = 0; i < 8; i++) stripe(.12, 5, 17.5 + i * 5, -14);
  for (let i = 0; i < 8; i++) stripe(.12, 5, 17.5 + i * 5, -36);
  const carColors = ['#8b1e1e', '#d9d9d9', '#1d3557', '#2f2f2f', '#c9a227', '#476a3a'];
  [[20, -14.5], [30, -14.5], [45, -14.5], [25, -36], [40, -36]].forEach(([x, z], i) => car(A, x, z, carColors[i % carColors.length]));
  const hall = brick(36, 12);
  A.box(36, 12, 16, hall, 36, 0, -56, { map: { kind: 'building', label: 'Classroom Building' } });
  A.box(36.6, .6, 16.6, MAT.stone, 36, 12, -56, { collide: false });
  windows(A, 18, 54, 1.5, 11, -48, 9, 3);

  /* south-west block: Theta Pond park with a half court */
  A.map.rects.push({ x: -62, z: 10, w: 50, d: 50, kind: 'park', label: 'Theta Park' });
  const pond = new THREE.Mesh(new THREE.CircleGeometry(7, 32), M({ color: '#3d7488', roughness: .1, metalness: .3 })); pond.rotation.x = -Math.PI / 2; pond.position.set(-42, .03, 40); A.add(pond);
  A.collider(-48, -36, 34, 46, .02 + 1.2);
  A.map.rects.push({ x: -49, z: 33, w: 14, d: 14, kind: 'water', label: '' });
  const court = new THREE.Mesh(new THREE.PlaneGeometry(14, 15), M({ color: '#5a6f86' })); court.rotation.x = -Math.PI / 2; court.position.set(-22, .025, 22); court.receiveShadow = true; A.add(court);
  A.map.rects.push({ x: -29, z: 14.5, w: 14, d: 15, kind: 'court', label: 'Court' });
  // hoop
  const hoop = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 3.3, 10), MAT.metal); post.position.y = 1.65; hoop.add(post);
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.05, .05), M({ color: '#f4f4f4' })); board.position.set(0, 3.35, .6); hoop.add(board);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.23, .02, 8, 20), M({ color: '#e0662a' })); rim.rotation.x = Math.PI / 2; rim.position.set(0, 3.05, .88); hoop.add(rim);
  const onet = makeNet(.23, .14, .45); onet.position.set(0, 3.04, .88); hoop.add(onet);
  hoop.traverse(m => m.castShadow = true); hoop.position.set(-22, 0, 15); A.add(hoop); A.collider(-22.15, -21.85, 14.85, 15.15, 3.3);
  // shooting data for the hoops module: rim centre, the board's facing (toward the court), the board box and the post
  A.hoops = [{ rim: [-22, 3.05, 15.88], f: [0, 1], board: [-22, 3.35, 15.6], bw: .9, bh: .525, bt: .025, pole: [-22, 15, .1, 3.3], net: onet }];
  A.hoopBalls = [[-21.2, 19.6]]; // a ball lying on the court
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; tree(A, -42 + Math.cos(a) * 12, 40 + Math.sin(a) * 12, .8 + Math.random() * .4); }
  [[-56, 14], [-14, 54], [-56, 56], [-30, 58]].forEach(([x, z]) => tree(A, x, z, 1.1));
  bench(A, -35, 26); bench(A, -49, 26); bench(A, -30, 40, Math.PI / 2);

  /* south-east block: storefronts on Main Street */
  const shopZ0 = 6.5, shopZ1 = 26;
  // Corner Mart
  A.box(14, 5, shopZ1 - shopZ0, M({ map: tex('stucco', 4, 2) }), 19, 0, (shopZ0 + shopZ1) / 2, { map: { kind: 'shop', label: 'Corner Mart' } });
  A.box(14.4, .5, shopZ1 - shopZ0 + .4, M({ color: '#8a6d3b' }), 19, 5, (shopZ0 + shopZ1) / 2, { collide: false });
  const mw = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.2), MAT.warmGlass); mw.position.set(14.5, 1.7, shopZ0 - .02); mw.rotation.y = Math.PI; A.add(mw);
  const mw2 = mw.clone(); mw2.position.x = 23.5; A.add(mw2);
  const mdoor = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.3), MAT.warmGlass); mdoor.position.set(19, 1.15, shopZ0 - .02); mdoor.rotation.y = Math.PI; A.add(mdoor);
  A.box(9, .15, 1.6, M({ color: '#b2342b' }), 19, 3, shopZ0 - .8, { collide: false, solid: false });
  sign(A, 'CORNER MART', 8, 1.2, 19, 3.85, shopZ0 - .03, Math.PI, { bg: '#b2342b', fg: '#fff4e0' });
  A.door(19, shopZ0 - 1, 'Enter Corner Mart', 'mart', 'fromStreet');
  A.spots.martDoor = A.world(19, shopZ0 - 1.4);
  // Eight Ball Hall
  A.box(18, 7, shopZ1 - shopZ0, M({ map: tex('darkBrick', 4.5, 1.8) }), 37, 0, (shopZ0 + shopZ1) / 2, { map: { kind: 'shop', label: 'Eight Ball Hall' } });
  A.box(18.4, .5, shopZ1 - shopZ0 + .4, MAT.black, 37, 7, (shopZ0 + shopZ1) / 2, { collide: false });
  const hw = new THREE.Mesh(new THREE.PlaneGeometry(5, 2), MAT.warmGlass); hw.position.set(31, 1.7, shopZ0 - .02); hw.rotation.y = Math.PI; A.add(hw);
  const hw2 = hw.clone(); hw2.position.x = 43; A.add(hw2);
  const hdoor = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.4), MAT.warmGlass); hdoor.position.set(37, 1.2, shopZ0 - .02); hdoor.rotation.y = Math.PI; A.add(hdoor);
  sign(A, 'EIGHT BALL HALL', 11, 1.6, 37, 4.6, shopZ0 - .05, Math.PI, { bg: '#101820', fg: '#52C88C', ball: true, glow: true, border: '#C8A665' });
  A.door(37, shopZ0 - 1, 'Enter Eight Ball Hall', 'hall', 'fromStreet');
  A.spots.hallDoor = A.world(37, shopZ0 - 1.4);
  // offices next door (not open to the public)
  A.box(14, 9, shopZ1 - shopZ0, brick(14, 9), 54, 0, (shopZ0 + shopZ1) / 2, { map: { kind: 'building', label: 'Offices' } });
  windows(A, 47, 61, 1.2, 8.6, shopZ0, 4, 2, MAT.glass, -.02);
  A.box(14.4, .5, shopZ1 - shopZ0 + .4, MAT.stone, 54, 9, (shopZ0 + shopZ1) / 2, { collide: false });

  /* campus north-east: Edmon Low Library and University Commons, both facing Knoblock Street */
  {
    // Edmon Low Library: red brick, a white-columned portico and a cupola
    const LX0 = 26, LX1 = 58, LZ0 = -120, LZ1 = -92;
    A.box(LX1 - LX0, 13, LZ1 - LZ0, brick(LX1 - LX0, 13), (LX0 + LX1) / 2, 0, (LZ0 + LZ1) / 2, { map: { kind: 'building', label: 'Edmon Low Library' } });
    A.box(LX1 - LX0 + .6, .7, LZ1 - LZ0 + .6, MAT.stone, (LX0 + LX1) / 2, 13, (LZ0 + LZ1) / 2, { collide: false });
    A.box(8, 4, 8, MAT.cream, (LX0 + LX1) / 2, 13.7, (LZ0 + LZ1) / 2, { collide: false }); A.box(5, 3, 5, MAT.stone, (LX0 + LX1) / 2, 17.7, (LZ0 + LZ1) / 2, { collide: false });
    const dome = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.2, 8), M({ color: '#4b6b5a', roughness: .5 })); dome.position.set((LX0 + LX1) / 2, 22.3, (LZ0 + LZ1) / 2); A.add(dome);
    for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.42, .48, 8, 14), MAT.cream); c.position.set(LX0 - 2.6, 4, -112 + i * 3.2); c.castShadow = true; A.add(c); A.collider(LX0 - 3.1, LX0 - 2.1, -112.5 + i * 3.2, -111.5 + i * 3.2, 8); }
    A.box(3.4, 1.4, 18, MAT.cream, LX0 - 1.7, 8, -104, { collide: false }); A.box(4, .3, 19, MAT.stone, LX0 - 1.8, 0, -104, { cast: false, solid: false });
    sign(A, 'EDMON LOW LIBRARY', 12, 1, LX0 - 3.45, 8.7, -104, -Math.PI / 2, { bg: '#ece4d2', fg: '#1d2328', w: 2048, h: 170, font: '700 120px Oswald, sans-serif' });
    for (let i = 0; i < 7; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2, 5), MAT.warmGlass); w.position.set(LX0 - .03, 5.5, -118 + i * 4 + (i > 2 ? 2 : 0)); w.rotation.y = -Math.PI / 2; if (Math.abs(w.position.z + 104) > 3) A.add(w); }
    const ldoor = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.2), MAT.warmGlass); ldoor.position.set(LX0 - .03, 1.6, -104); ldoor.rotation.y = -Math.PI / 2; A.add(ldoor);
    A.door(LX0 - 1, -104, 'Enter Edmon Low Library', 'library', 'fromStreet');
    A.spots.libraryDoor = A.world(LX0 - 1.6, -104);
    // University Commons: a long brick dorm with rows of windows
    const DX0 = 26, DX1 = 58, DZ0 = -160, DZ1 = -134;
    A.box(DX1 - DX0, 15, DZ1 - DZ0, M({ map: tex('darkBrick', 8, 4) }), (DX0 + DX1) / 2, 0, (DZ0 + DZ1) / 2, { map: { kind: 'building', label: 'University Commons' } });
    A.box(DX1 - DX0 + .6, .6, DZ1 - DZ0 + .6, MAT.stone, (DX0 + DX1) / 2, 15, (DZ0 + DZ1) / 2, { collide: false });
    for (let fl = 0; fl < 4; fl++) for (let i = 0; i < 9; i++) { const z = -158 + i * 2.8; if (fl === 0 && Math.abs(z + 147) < 2.5) continue; const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6), fl % 2 ? MAT.glass : MAT.warmGlass); w.position.set(DX0 - .03, 1.8 + fl * 3.5, z); w.rotation.y = -Math.PI / 2; A.add(w); }
    A.box(1.2, .3, 6, MAT.stone, DX0 - .6, 3, -147, { collide: false });
    sign(A, 'UNIVERSITY COMMONS', 7, .8, DX0 - .04, 3.8, -147, -Math.PI / 2, { bg: '#1B282E', fg: '#F2F0E7', w: 1536, h: 170, font: '700 110px Oswald, sans-serif' });
    const ddoor = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), MAT.warmGlass); ddoor.position.set(DX0 - .03, 1.3, -147); ddoor.rotation.y = -Math.PI / 2; A.add(ddoor);
    A.door(DX0 - 1, -147, 'Enter University Commons', 'dorm', 'fromStreet');
    A.spots.dormDoor = A.world(DX0 - 1.6, -147);
    // paths from Knoblock Street and a lawn where students hang out
    A.box(DX0 - 6.5, .153, 3, MAT.stone, (6.5 + LX0 - 3) / 2 + 1.5, 0, -104, { cast: false, solid: false, map: { kind: 'walk' } });
    A.box(DX0 - 6.5, .153, 3, MAT.stone, (6.5 + DX0) / 2, 0, -147, { cast: false, solid: false, map: { kind: 'walk' } });
    A.spots.lawn = A.world(17, -126);
    for (const [x, z] of [[14, -120], [20, -132], [16, -88], [22, -158]]) tree(A, x, z, 1);
    bench(A, 15, -128, Math.PI / 2); bench(A, 19, -123, Math.PI / 2);
    // the Classroom Building's front door (it already stands on the north-east block)
    const cdoor = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), MAT.warmGlass); cdoor.position.set(36, 1.3, -47.96); A.add(cdoor);
    A.door(36, -47, 'Enter the Classroom Building', 'lecture', 'fromStreet');
  }

  // street lamps and trees along the streets
  for (let x = -80; x <= 80; x += 18) {
    if (Math.abs(x) < 8) continue; lamp(A, x, -6);
    // south side: keep posts out of Knoblock Street and away from the shop doors (Corner Mart at 19, Eight Ball Hall at 37)
    let sx = x + 9; if (Math.abs(sx) < 5) continue; if (sx === 19) sx = 27; else if (sx === 37) sx = 46.5;
    lamp(A, sx, 6);
  }
  for (let z = -170; z <= 80; z += 18) { if (Math.abs(z) < 10) continue; lamp(A, -6, z); lamp(A, 6, z + 9); }
  [[-70, -12], [-8.5, -30], [-8.5, -48], [10, -45], [62, -12], [70, -40], [66, 30], [10, 40], [30, 40], [50, 45], [-70, 30], [-8.5, 60], [8.5, 60]].forEach(([x, z]) => tree(A, x, z, .9 + Math.random() * .3));
  bench(A, -20, -8); bench(A, -50, -8);
  // the edge of the slice: a line of trees
  const inStadium = (x, z) => x > -84 && x < -10 && z > -156 && z < -60;
  for (let i = -76; i <= 76; i += 8) { if (!inStadium(i, -74)) tree(A, i, -74, 1); if (!inStadium(-76, i)) tree(A, -76, i, 1); tree(A, 76, i, 1); if (Math.abs(i) > 8) tree(A, i, 68, 1); }
  for (let z = -164; z <= -80; z += 8) tree(A, 76, z, 1);
  for (let x = -84; x <= -12; x += 8) tree(A, x, -162, 1);

  /* Boone Pickens Stadium: attached to the back (north side) of Gallagher-Iba Arena, entrance on Knoblock Street */
  const gateSpawns = {};
  {
    const X0 = -80, X1 = -14, Z0 = -150, Z1 = -62, H = 24;
    const facade = (len) => M({ map: canvasTex(1024, 384, (g, w, h) => {
      const k = w / 32; g.fillStyle = '#b45a2e'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 5) for (let x = (y / 5 % 2) * 6; x < w; x += 12) { g.fillStyle = `rgba(0,0,0,${.04 + Math.random() * .07})`; g.fillRect(x, y, 11, 1); }
      g.fillStyle = '#e1d2ad'; for (const px of [0, 16]) g.fillRect(px * k, 0, 3 * k, h); g.fillRect(0, h - 2.4 * k, w, .8 * k); g.fillRect(0, .7 * k, w, 1.2 * k); g.fillRect(0, h * .45, w, .6 * k);
      g.fillStyle = '#26343b'; for (const bx of [4, 20]) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) g.fillRect((bx + c * 2.6) * k, (2.6 + r * 2.4) * k, 1.9 * k, 1.7 * k);
    }), roughness: .85 });
    const fm = (len) => { const m = facade(len); m.map.repeat.set(len / 32, 1); m.map.needsUpdate = true; return m; };
    A.box(X1 - X0, H, 3, fm(X1 - X0), (X0 + X1) / 2, 0, Z0 + 1.5, { map: { kind: 'building', label: 'Boone Pickens Stadium' } });
    A.box(3, H, Z1 - Z0, fm(Z1 - Z0), X0 + 1.5, 0, (Z0 + Z1) / 2);
    A.box(3, H, Z1 - Z0, fm(Z1 - Z0), X1 - 1.5, 0, (Z0 + Z1) / 2);
    A.box(X1 - X0 - 6, H - 2, Z1 - Z0 - 6, M({ color: '#8f8a83' }), (X0 + X1) / 2, 0, (Z0 + Z1) / 2, { collide: false, solid: false });
    A.map.rects.push({ x: X0, z: Z0, w: X1 - X0, d: Z1 - Z0, kind: 'building', label: 'Boone Pickens Stadium' });
    A.box(X1 - X0 + .6, .8, .6, MAT.stone, (X0 + X1) / 2, H, Z0 + .3, { collide: false }); A.box(.6, .8, Z1 - Z0 + .6, MAT.stone, X1 - .3, H, (Z0 + Z1) / 2, { collide: false }); A.box(.6, .8, Z1 - Z0 + .6, MAT.stone, X0 + .3, H, (Z0 + Z1) / 2, { collide: false });
    // light towers above the walls, visible from Main Street
    for (const [x, z] of [[X0 + 6, Z0 + 6], [X1 - 6, Z0 + 6], [X0 + 6, Z1 - 8], [X1 - 6, Z1 - 8]]) { A.box(.8, 40, .8, MAT.metal, x, 0, z, { collide: false }); A.box(5, 2.5, 1, MAT.lightPanel, x, 40, z, { collide: false, solid: false }); }
    // the main entrance on Knoblock Street: the stone arch with the name, glass doors, flags and a plaque
    const ez = -106;
    A.box(.3, .9, 12, MAT.stone, X1 + .15, 3, ez, { collide: false }); // stone lintel over the doors
    const arch = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 18), MAT.stone); arch.position.set(X1 + 3.6, 9.4, ez); A.add(arch);
    for (const dz of [-8.6, 8.6]) A.box(1, 9.4, 1, MAT.stone, X1 + 3.6, 0, ez + dz);
    sign(A, 'BOONE PICKENS STADIUM', 16, 1.1, X1 + 4.25, 9.4, ez, Math.PI / 2, { bg: '#e1d2ad', fg: '#1d2328', w: 2048, h: 140, font: '700 104px Oswald, sans-serif' });
    for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), MAT.warmGlass); d.position.set(X1 + .05, 1.3, ez - 4 + i * 2); d.rotation.y = Math.PI / 2; A.add(d); }
    const flagMat = M({ map: canvasTex(256, 160, (g, w, h) => { g.fillStyle = '#e0541f'; g.fillRect(0, 0, w, h); g.fillStyle = '#F2F0E7'; g.fillRect(0, h - 18, w, 6); g.fillStyle = '#141619'; g.fillRect(0, h - 10, w, 10); }), side: THREE.DoubleSide });
    for (const dz of [-14, -10.5, 10.5, 14]) { A.box(.12, 7, .12, MAT.metal, X1 + 6, 0, ez + dz); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), flagMat); f.position.set(X1 + 6, 6.3, ez + dz - .95); f.rotation.y = Math.PI / 2; A.add(f); }
    A.box(1.6, 1.2, 2.4, MAT.stone, X1 + 5.5, 0, ez); // plaque monument (no statue)
    sign(A, 'BOONE PICKENS STADIUM · STILLWATER, OKLAHOMA', 2.2, .7, X1 + 6.31, .75, ez, Math.PI / 2, { bg: '#6b4a24', fg: '#e6c98a', w: 1024, h: 320, font: '700 54px Oswald, sans-serif' });
    A.box(8, .15, 20, MAT.stone, X1 + 4, 0, ez, { cast: false, solid: false, map: { kind: 'walk' } });
    A.door(X1 + 1, ez, 'Enter Boone Pickens Stadium (main gate)', 'stadium', 'gate1');
    // numbered gates all around the outside walls
    const gateMat = MAT.warmGlass;
    for (const gt of STADIUM_GATES) {
      if (gt.n === 1) { A.spawns = A.spawns || {}; continue; }
      const [wall, at] = gt.outside;
      const pos = wall === 'E' ? { x: X1, z: at, ry: Math.PI / 2, ox: 1, oz: 0 } : wall === 'W' ? { x: X0, z: at, ry: -Math.PI / 2, ox: -1, oz: 0 } : { x: at, z: Z0, ry: Math.PI, ox: 0, oz: -1 };
      for (let i = -1; i <= 1; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.6), gateMat); d.position.set(pos.x + pos.ox * .05 + (pos.oz ? i * 1.7 : 0), 1.3, pos.z + pos.oz * .05 + (pos.ox ? i * 1.7 : 0)); d.rotation.y = pos.ry; A.add(d); }
      const fr = new THREE.Mesh(new THREE.BoxGeometry(pos.ox ? .3 : 6.2, .6, pos.ox ? 6.2 : .3), MAT.stone); fr.position.set(pos.x + pos.ox * .15, 2.9, pos.z + pos.oz * .15); A.add(fr);
      sign(A, `GATE ${gt.n}`, 3.2, .7, pos.x + pos.ox * .32, 3.7, pos.z + pos.oz * .32, pos.ry, { bg: '#e1d2ad', fg: '#1d2328', w: 768, h: 168, font: '700 110px Oswald, sans-serif' });
      A.door(pos.x + pos.ox * 1, pos.z + pos.oz * 1, `Enter Boone Pickens Stadium (gate ${gt.n})`, 'stadium', 'gate' + gt.n);
      gateSpawns['gate' + gt.n] = { ...A.world(pos.x + pos.ox * 2.6, pos.z + pos.oz * 2.6), yaw: pos.ry };
    }
    // paved paths to the north and west gates
    A.box(X1 - X0 + 16, .15, 8, MAT.stone, (X0 + X1) / 2, 0, Z0 - 4, { cast: false, solid: false, map: { kind: 'walk' } });
    A.box(8, .15, Z1 - Z0 + 8, MAT.stone, X0 - 4, 0, (Z0 + Z1) / 2 - 4, { cast: false, solid: false, map: { kind: 'walk' } });
    A.spots.stadiumDoor = A.world(X1 + 1.6, ez);
    A.stadiumSpawn = { ...A.world(X1 + 2.6, ez), yaw: Math.PI / 2 };
  }

  A.spots.start = { x: 8, z: 5.2, yaw: Math.PI * 1.5 };
  A.spawns = {
    fromArena: { ...A.world(-37, az1 + 2.4), yaw: 0 },
    fromMart: { ...A.world(19, shopZ0 - 2.6), yaw: Math.PI },
    fromHall: { ...A.world(37, shopZ0 - 2.6), yaw: Math.PI },
    fromStadium: A.stadiumSpawn, gate1: A.stadiumSpawn, ...gateSpawns,
    fromLibrary: { ...A.world(23.4, -104), yaw: -Math.PI / 2 }, fromDorm: { ...A.world(23.4, -147), yaw: -Math.PI / 2 }, fromLecture: { ...A.world(36, -45.6), yaw: 0 },
  };
  A.labelsAt = [{ x: 0, z: -2, text: 'Main St' }, { x: 2, z: 40, text: 'Knoblock St' }, { x: 2, z: -120, text: 'Knoblock St' }];
  // Prime Place on W Elm Ave: Bailey's senior-year apartment building (five stories of student apartments, 2014),
  // with covered parking beside it. Placed south of Main Street on this map.
  {
    const bx0 = 8, bx1 = 46, bz0 = 54, bz1 = 67, FL = 3.1, H = FL * 5, brickA = M({ map: tex('brick', 9, 5), color: '#9a5a3e' });
    const panel = M({ color: '#d9d5cc', roughness: .8 }), dark = M({ color: '#2f3236', roughness: .6 });
    A.box(bx1 - bx0, H, bz1 - bz0, brickA, (bx0 + bx1) / 2, 0, (bz0 + bz1) / 2, { map: { kind: 'building', label: 'Prime Place' } });
    A.box(bx1 - bx0 + .6, .45, bz1 - bz0 + .6, dark, (bx0 + bx1) / 2, H, (bz0 + bz1) / 2, { collide: false });
    // light panel bays and dark vertical strips break up the brick, the way newer student buildings look
    for (const x of [bx0 + 6, bx1 - 6]) A.box(7, H - FL, .12, panel, x, FL, bz0 - .06, { collide: false });
    for (const x of [bx0 + 12.5, bx1 - 12.5]) A.box(.8, H + .6, .2, dark, x, 0, bz0 - .1, { collide: false });
    windows(A, bx0 + 1, bx1 - 1, FL + .6, H - .6, bz0 - .14, 12, 4);
    windows(A, bx0 + 1, 22, .6, FL - .5, bz0 - .14, 4, 1); windows(A, 32, bx1 - 1, .6, FL - .5, bz0 - .14, 4, 1); // the ground-floor leasing office and fitness room
    for (let f = 1; f < 5; f++) for (let k = 0; k < 3; k++) { const x = bx0 + 6 + k * 13; A.box(4, .15, 1.3, panel, x, f * FL, bz0 - .7, { collide: false }); A.box(4, 1, .05, MAT.metal, x, f * FL + .15, bz0 - 1.33, { collide: false }); }
    // the entrance: a dark canopy, glass doors, the name
    A.box(6, FL, .25, dark, 27, 0, bz0 - .12, { collide: false });
    const dr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.5), MAT.warmGlass); dr.position.set(27, 1.25, bz0 - .27); dr.rotation.y = Math.PI; A.add(dr);
    A.box(7, .25, 2.6, dark, 27, FL - .1, bz0 - 1.3, { collide: false });
    for (const x of [24, 30]) A.box(.18, FL - .1, .18, dark, x, 0, bz0 - 2.5);
    sign(A, 'PRIME PLACE', 6.2, .9, 27, FL + .9, bz0 - .2, Math.PI, { bg: '#2f3236', fg: '#F2F0E7', font: '700 110px Oswald, sans-serif' });
    sign(A, 'STUDENT APARTMENTS', 3.4, .3, 27, FL + .3, bz0 - .2, Math.PI, { bg: '#2f3236', fg: '#e0702b', w: 768, h: 70, font: '700 52px Oswald, sans-serif' });
    // a street sign at the corner, and the walk up to the doors
    { const post = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 3, 6), MAT.metal); post.position.set(4, 1.5, 50); A.add(post); sign(A, 'W ELM AVE', 1.6, .32, 4, 2.8, 50, 0, { bg: '#1d6b3a', fg: '#ffffff', w: 512, h: 100, font: '700 64px Inter, sans-serif' }); sign(A, 'W ELM AVE', 1.6, .32, 4, 2.8, 49.99, Math.PI, { bg: '#1d6b3a', fg: '#ffffff', w: 512, h: 100, font: '700 64px Inter, sans-serif' }); }
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 50), M({ map: tex('concrete', 1, 12) })); walk.rotation.x = -Math.PI / 2; walk.position.set(27, .012, 29); walk.receiveShadow = true; A.add(walk);
    // covered parking: a long carport over the lot
    const lot = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), MAT.asphalt); lot.rotation.x = -Math.PI / 2; lot.position.set(58, .011, 57); lot.receiveShadow = true; A.add(lot);
    A.box(20, .18, 6, dark, 58, 2.6, 63.5, { collide: false }); for (const x of [49, 58, 67]) for (const z of [61, 66]) A.box(.2, 2.6, .2, MAT.metal, x, 0, z);
    [[52, 63.5, '#b2342b'], [56, 63.5, '#f2f0e7'], [64, 63.5, '#3a5f8a'], [54, 51, '#2f8f4e']].forEach(([x, z, c]) => { car(A, x, z, c, 0); A.collider(x - 1, x + 1, z - 2.3, z + 2.3, 1.5); });
    for (const x of [6, 48]) tree(A, x, 52);
    A.door(27, bz0 - 1.4, 'Go home (Prime Place)', 'apartment', 'fromStreet');
    A.spawns.fromApartment = { ...A.world(27, bz0 - 3), yaw: Math.PI, place: 'Prime Place · W Elm Ave' };
    A.map.labels.push({ x: 27, z: 60, text: 'Home · Prime Place' });
  }

  return A;
}

/* ---------- ARENA INTERIOR ---------- */
function buildArena() {
  const A = new Area('arena', 'Gallagher-Iba Arena', { x: 1000, z: 0 });
  A.surface = 'wood';
  const concrete = M({ map: tex('concrete', 8, 4), roughness: .45, metalness: .05 });
  const wall = M({ map: tex('plaster', 6, 2) });
  // lobby (south) with a tunnel north to the court
  A.room(-15, 15, 0, 12, 5, { floor: concrete, wall, doorX: 0, doorW: 3, northGap: [[0, 24]] });
  const deco = { collide: false, solid: false, cast: false };
  const evergreen = M({ color: '#234A3A', roughness: .7 });
  // dark evergreen wainscot with a brass rail on every lobby wall
  const wains = (w, x, z, rotY = 0) => { A.box(w, 1.1, .05, evergreen, x, 0, z, { ...deco, rotY }); A.box(w, .05, .07, MAT.brass, x, 1.1, z, { ...deco, rotY }); };
  wains(3, -13.5, .03); wains(3, 13.5, .03); wains(13.5, -8.25, 11.97); wains(13.5, 8.25, 11.97);
  wains(12, -14.97, 6, Math.PI / 2); wains(12, 14.97, 6, Math.PI / 2);
  // a runner rug from the street doors into the concourse
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3, 11.4), M({ color: '#1d3b30', roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, .008, 6); rug.receiveShadow = true; A.add(rug);
  for (const x of [-1.42, 1.42]) { const t = new THREE.Mesh(new THREE.PlaneGeometry(.08, 11.4), MAT.brass); t.rotation.x = -Math.PI / 2; t.position.set(x, .01, 6); A.add(t); }
  // ceiling lights
  for (let x = -10; x <= 10; x += 5) for (let z = 2.5; z <= 10; z += 3.75) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, .04, 1.2), MAT.lightPanel); p.position.set(x, 4.98, z); A.add(p); }
  // ticket office built into the east wall
  A.box(.9, 1.1, 7, MAT.counter, 14.55, 0, 6, { map: { kind: 'prop' } });
  A.box(.95, .06, 7.1, MAT.brass, 14.55, 1.1, 6, deco);
  for (let i = 0; i < 3; i++) {
    const z = 3.6 + i * 2.4;
    const fr = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.42, 1.72), MAT.black); fr.position.set(14.99, 1.95, z); A.add(fr);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.3), MAT.warmGlass); win.position.set(14.95, 1.95, z); win.rotation.y = -Math.PI / 2; A.add(win);
  }
  sign(A, 'TICKETS', 3, .55, 14.95, 3.05, 6, -Math.PI / 2, { bg: '#101820', fg: '#F2F0E7', w: 768, h: 140, font: '700 100px Oswald, sans-serif' });
  // trophy case on the south wall, beside the street doors, lit from inside
  const tc = new THREE.Group();
  { const cb = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, .7), M({ color: '#3a2c20', roughness: .5 })); cb.position.set(0, 1.2, .35); cb.castShadow = true; tc.add(cb);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.7), M({ color: '#1B282E', emissive: '#C8A665', emissiveIntensity: .12 })); back.position.set(0, 1.45, .71); tc.add(back);
    for (const y of [.95, 1.55]) { const sh = new THREE.Mesh(new THREE.BoxGeometry(3.8, .03, .4), MAT.brass); sh.position.set(0, y, .9); tc.add(sh); }
    for (let i = 0; i < 9; i++) { const big = i % 3 === 1, top = i > 4; const cup = new THREE.Mesh(new THREE.CylinderGeometry(big ? .1 : .07, .1, big ? .45 : .3, 12), MAT.brass); cup.position.set(-1.5 + (top ? i - 5 : i) * .7 + (top ? .35 : 0), (top ? 1.58 : .98) + (big ? .22 : .15), .9); tc.add(cup); }
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.7), M({ color: '#9fb7c2', transparent: true, opacity: .18, roughness: .05, metalness: .2 })); gl.position.set(0, 1.45, 1.12); tc.add(gl); }
  tc.position.set(-9, 0, 12); tc.rotation.y = Math.PI; A.add(tc); A.collider(-11.1, -6.9, 11.2, 12, 2.4);
  sign(A, 'HOME OF STILLWATER BASKETBALL', 9, .9, 0, 3.8, .03, 0, { bg: '#1B282E', fg: '#F2F0E7', font: '700 90px Oswald, sans-serif' });
  // framed boards on the west wall
  const board = (text, sub, z) => {
    const t = canvasTex(512, 640, (g, w, h) => {
      g.fillStyle = '#101820'; g.fillRect(0, 0, w, h); g.strokeStyle = '#C8A665'; g.lineWidth = 12; g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = '#F2F0E7'; g.font = '700 64px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText(text, w / 2, 120);
      g.fillStyle = '#52C88C'; g.font = '600 30px Inter, sans-serif'; g.fillText(sub, w / 2, 172);
      g.fillStyle = 'rgba(242,240,231,.55)'; for (let i = 0; i < 7; i++) g.fillRect(70, 240 + i * 50, (i * 53 % 4 + 6) * 40, 14);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.75), M({ map: t, roughness: .6 })); m.position.set(-14.97, 2.35, z); m.rotation.y = Math.PI / 2; A.add(m);
  };
  board('SCHEDULE', 'Home games', 3); board('ROSTER', 'This season', 6); board('CAMPS', 'Summer youth', 9);
  // benches, bins and the custodian's cart
  for (const z of [4.5, 7.5]) A.box(.5, .45, 1.8, MAT.rail, -14.4, 0, z);
  for (const [x, z] of [[-13.8, 10.9], [13.6, 10.9]]) { const bin = new THREE.Mesh(new THREE.CylinderGeometry(.28, .24, .8, 14), MAT.metal); bin.position.set(x, .4, z); bin.castShadow = true; A.add(bin); A.collider(x - .3, x + .3, z - .3, z + .3, .8); }
  const cart = new THREE.Group();
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(.28, .24, .45, 14), M({ color: '#d8b13a', roughness: .6 })); bucket.position.y = .32; cart.add(bucket);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(.04, 1.1, .04), MAT.metal); handle.position.set(.2, .75, 0); handle.rotation.z = -.25; cart.add(handle);
  cart.traverse(m => m.castShadow = true); cart.position.set(-6, 0, 9.5); A.add(cart); A.collider(-6.35, -5.65, 9.15, 9.85, .6);
  A.door(0, 11.2, 'Leave the arena', 'outside', 'fromArena');
  A.map.labels.push({ x: 0, z: 6, text: 'Lobby' });

  A.spawns = {};
  // ===== the arena concourse: wraps all the way around the seating bowl on three levels =====
  // Level 1 (y 0): street and court level. Level 2 (y 9.5): the 200s concourse. Level 3 (y 19): the upper deck.
  // One straight staircase climbs to the top (with a landing at Level 2), and an elevator stops at every level.
  const LV = [0, 9.5, 19], LH = 25;
  const OX = 45, OZ0 = -75, CX = 36, CZ0 = -66, CZ1 = -9;
  const floorMat = M({ map: tex('concrete', 30, 25), roughness: .5, metalness: .05 });
  const slabMat = M({ map: tex('concrete', 10, 3), roughness: .5 });
  const coreMat = M({ color: '#d4d2cd', roughness: .85 }), outerMat = M({ map: tex('plaster', 24, 6) });
  const stepMat = M({ color: '#bdb9b2', roughness: .9 }), orangeR = M({ color: '#e0541f', roughness: .4, metalness: .4 });
  const ndc = { cast: false };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * OX, -OZ0), floorMat); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, OZ0 / 2); fl.receiveShadow = true; A.add(fl);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(2 * OX, -OZ0), M({ color: '#2a2d31' })); roof.rotation.x = Math.PI / 2; roof.position.set(0, LH, OZ0 / 2); A.add(roof); A.solids.push(roof);
  // outer walls (the front lobby sits in the middle of the south side)
  A.box(.3, LH, -OZ0, outerMat, -OX - .15, 0, OZ0 / 2, ndc); A.box(.3, LH, -OZ0, outerMat, OX + .15, 0, OZ0 / 2, ndc);
  A.box(2 * OX + .6, LH, .3, outerMat, 0, 0, OZ0 - .15, ndc);
  A.box(OX - 15, LH, .3, outerMat, -(OX + 15) / 2, 0, -.15, ndc); A.box(OX - 15, LH, .3, outerMat, (OX + 15) / 2, 0, -.15, ndc);
  A.box(30, LH - 5, .3, outerMat, 0, 5, -.15, { cast: false, collide: false });
  // the bowl's outside wall in the middle, with an orange band at every level
  A.box(2 * CX, LH, CZ1 - CZ0, coreMat, 0, 0, (CZ0 + CZ1) / 2, { ...ndc, map: { kind: 'building', label: 'Seating bowl' } });
  for (const y of LV) {
    A.box(2 * CX + .1, .12, .05, orangeR, 0, y + 3.2, CZ1 + .03, { collide: false, solid: false, cast: false }); A.box(2 * CX + .1, .12, .05, orangeR, 0, y + 3.2, CZ0 - .03, { collide: false, solid: false, cast: false });
    A.box(.05, .12, CZ1 - CZ0, orangeR, CX + .03, y + 3.2, (CZ0 + CZ1) / 2, { collide: false, solid: false, cast: false }); A.box(.05, .12, CZ1 - CZ0, orangeR, -CX - .03, y + 3.2, (CZ0 + CZ1) / 2, { collide: false, solid: false, cast: false });
  }
  // floors for Levels 2 and 3, leaving a slot for the staircase on the west side
  const SL = { x0: -OX, x1: -42.8, run: .4, n: 37, z1: -9.5, z2: -26.5 }; SL.rise = 9.5 / SL.n;
  const laneEnd = [null, SL.z1 - SL.n * SL.run, SL.z2 - SL.n * SL.run]; // -24.3, -41.3
  for (const [li, y] of [[1, LV[1]], [2, LV[2]]]) {
    const sd = { cast: false };
    A.box(2 * OX, .3, -CZ1, slabMat, 0, y - .3, CZ1 / 2, sd);
    A.box(2 * OX, .3, CZ0 - OZ0, slabMat, 0, y - .3, (OZ0 + CZ0) / 2, sd);
    A.box(OX - CX, .3, CZ1 - CZ0, slabMat, (CX + OX) / 2, y - .3, (CZ0 + CZ1) / 2, sd);
    A.box(-CX - SL.x1, .3, CZ1 - CZ0, slabMat, (SL.x1 - CX) / 2, y - .3, (CZ0 + CZ1) / 2, sd);
    A.box(SL.x1 - SL.x0, .3, laneEnd[li] - CZ0, slabMat, (SL.x0 + SL.x1) / 2, y - .3, (CZ0 + laneEnd[li]) / 2, sd);
    // railings round the stair opening
    A.collider(SL.x1 - .05, SL.x1 + .05, laneEnd[li], CZ1, y + 1.1, y); A.collider(SL.x0, SL.x1, CZ1 - .05, CZ1 + .05, y + 1.1, y);
    A.box(.06, .06, CZ1 - laneEnd[li], orangeR, SL.x1, y + 1.05, (CZ1 + laneEnd[li]) / 2, { collide: false, solid: false, cast: false });
    A.box(SL.x1 - SL.x0, .06, .06, orangeR, (SL.x0 + SL.x1) / 2, y + 1.05, CZ1, { collide: false, solid: false, cast: false });
  }
  // the staircase: Level 1 -> Level 2, landing, Level 2 -> Level 3
  for (let i = 0; i < SL.n; i++) {
    A.box(SL.x1 - SL.x0, (i + 1) * SL.rise, SL.run, stepMat, (SL.x0 + SL.x1) / 2, 0, SL.z1 - (i + .5) * SL.run, { cast: false });
    A.box(SL.x1 - SL.x0, (i + 1) * SL.rise, SL.run, stepMat, (SL.x0 + SL.x1) / 2, LV[1], SL.z2 - (i + .5) * SL.run, { cast: false });
  }
  for (const [z0, y0] of [[SL.z1, 0], [SL.z2, LV[1]]]) {
    const hr = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, SL.n * SL.run * 1.17), orangeR);
    hr.position.set(SL.x1 - .08, y0 + 9.5 / 2 + .95, z0 - SL.n * SL.run / 2); hr.rotation.x = Math.atan2(9.5, SL.n * SL.run); A.add(hr);
  }
  // lights under each ceiling
  const lp = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, .05, .6), MAT.lightPanel, 200); let li = 0;
  const lampAt = (x, y, z) => { if (li >= 200) return; const o = new THREE.Object3D(); o.position.set(x, y, z); o.updateMatrix(); lp.setMatrixAt(li++, o.matrix); };
  for (const y of [LV[1] - .32, LV[2] - .32, LH - .05]) {
    for (let x = -40; x <= 40; x += 8) { lampAt(x, y, -4.5); lampAt(x, y, -70.5); }
    for (let z = -61; z <= -14; z += 8) { lampAt(40.5, y, z); lampAt(-39.4, y, z); }
  }
  lp.count = li; A.add(lp);
  // doorway into the bowl, drawn on the wall
  const portal = (x, y, z, ry, title) => {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.9, .06), MAT.black); frame.position.y = 1.45; g.add(frame);
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.7), M({ color: '#0a0b0d' })); leaf.position.set(0, 1.35, .04); g.add(leaf);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(3, .25), M({ color: '#e0541f', emissive: '#e0541f', emissiveIntensity: .45 })); glow.position.set(0, 2.55, .05); g.add(glow);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.6, .55), M({ map: signTex(title, { bg: '#141619', fg: '#F2F0E7', w: 1024, h: 156, font: '700 92px Oswald, sans-serif' }) })); sg.position.set(0, 3.3, .04); g.add(sg);
    g.position.set(x, y, z); g.rotation.y = ry; A.add(g);
  };
  // the doors into the bowl
  const L = (n) => LV[n - 1];
  for (const sx of [-1, 1]) { portal(sx * 12.5, 0, CZ1 + .03, 0, 'COURT LEVEL'); A.door(sx * 12.5, CZ1 + .9, 'Go into the arena (court level)', 'bowl', sx < 0 ? 'courtW' : 'courtE', { y: 0 }); }
  for (const sx of [-1, 1]) { portal(sx * 12.5, 0, CZ0 - .03, Math.PI, 'COURT LEVEL · BENCHES'); A.door(sx * 12.5, CZ0 - .9, 'Go into the arena (court level, bench side)', 'bowl', sx < 0 ? 'courtNW' : 'courtNE', { y: 0 });
    A.spawns[sx < 0 ? 'L1NW' : 'L1NE'] = { ...A.world(sx * 12.5, CZ0 - 1.9), yaw: Math.PI, y: 0, place: 'Concourse · Level 1' }; }
  portal(0, L(2), CZ1 + .03, 0, 'SECTIONS 201 – 205'); A.door(0, CZ1 + .9, 'Go into the 200s concourse', 'bowl', 'concS', { y: L(2) });
  portal(0, L(2), CZ0 - .03, Math.PI, 'SECTIONS 211 – 215'); A.door(0, CZ0 - .9, 'Go into the 200s concourse', 'bowl', 'concN', { y: L(2) });
  portal(CX + .03, L(2), (CZ0 + CZ1) / 2, Math.PI / 2, 'SECTIONS 217 – 219'); A.door(CX + .9, (CZ0 + CZ1) / 2, 'Go into the 200s concourse', 'bowl', 'concE', { y: L(2) });
  portal(-CX - .03, L(2), (CZ0 + CZ1) / 2, -Math.PI / 2, 'SECTIONS 207 – 209'); A.door(-CX - .9, (CZ0 + CZ1) / 2, 'Go into the 200s concourse', 'bowl', 'concW', { y: L(2) });
  portal(0, L(3), CZ1 + .03, 0, 'SECTIONS 301 – 306'); A.door(0, CZ1 + .9, 'Go into the upper deck', 'bowl', 'topS', { y: L(3) });
  portal(0, L(3), CZ0 - .03, Math.PI, 'SECTIONS 315 – 320'); A.door(0, CZ0 - .9, 'Go into the upper deck', 'bowl', 'topN', { y: L(3) });
  // elevator bank on the south face, stopping at all three levels
  // doors through the back of GIA into the stadium (the middle one is the main one)
  for (const [x, key] of [[0, ''], [-20, 'W'], [20, 'E']]) {
    portal(x, 0, OZ0 + .03, 0, 'BOONE PICKENS STADIUM'); A.door(x, OZ0 + .9, 'Go to Boone Pickens Stadium', 'stadium', 'fromArena' + key, { y: 0 });
    A.spawns['fromStadium' + key] = { ...A.world(x, OZ0 + 1.9), yaw: 0, y: 0, place: 'Concourse · Level 1' };
  }
  // the basketball offices, off Level 2 on the east side (staff only, but the managers have a key)
  portal(OX - .03, L(2), -28, -Math.PI / 2, 'BASKETBALL OFFICES'); A.door(OX - .9, -28, 'Enter the basketball offices', 'offices', 'fromConcourse', { y: L(2) });
  A.spawns.fromOffices = { ...A.world(OX - 2.2, -28), yaw: -Math.PI / 2, y: L(2), place: 'Concourse · Level 2' };
  // the weight room, off Level 1 on the east side
  portal(OX - .03, 0, -33, -Math.PI / 2, 'WEIGHT ROOM'); A.door(OX - .9, -33, 'Enter the weight room', 'weights', 'fromConcourse', { y: 0 });
  A.spawns.fromWeights = { ...A.world(OX - 2.2, -33), yaw: -Math.PI / 2, y: 0, place: 'Concourse · Level 1' };
  const LEVELS = ['Level 1 · Court', 'Level 2 · 200s concourse', 'Level 3 · Upper deck'];
  for (let n = 1; n <= 3; n++) {
    const y = L(n);
    for (const ex of [20.6, 23.4]) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), M({ color: '#9aa3a8', metalness: .8, roughness: .3 })); d.position.set(ex, y + 1.2, CZ1 + .03); A.add(d);
      const seam = new THREE.Mesh(new THREE.PlaneGeometry(.02, 2.4), MAT.black); seam.position.set(ex, y + 1.2, CZ1 + .04); A.add(seam);
    }
    sign(A, 'ELEVATOR  ·  ' + n, 3.6, .45, 22, y + 2.85, CZ1 + .03, 0, { bg: '#141619', fg: '#C8A665', w: 1024, h: 128, font: '700 80px Oswald, sans-serif' });
    const others = [1, 2, 3].filter(k => k !== n);
    others.forEach((k, i) => A.door(20.9 + i * 2.2, CZ1 + .9, `Elevator to ${LEVELS[k - 1]}`, 'arena', 'elev' + k, { y }));
    A.spawns['elev' + n] = { ...A.world(22, CZ1 + 1.8), yaw: 0, y, place: LEVELS[n - 1] };
    sign(A, LEVELS[n - 1].toUpperCase(), 5, .6, -30, y + 3.9, CZ1 + .03, 0, { bg: '#1B282E', fg: '#F2F0E7', w: 1024, h: 124, font: '700 76px Oswald, sans-serif' });
  }
  sign(A, 'STAIRS  ·  ALL LEVELS', 3.4, .5, -43.9, 3.4, -8.9, 0, { bg: '#141619', fg: '#C8A665', w: 1024, h: 150, font: '700 84px Oswald, sans-serif' });
  // concessions, restrooms, team store, photos of the old arena
  const stand = (x, y, z, ry, title) => {
    const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.BoxGeometry(7, 1.1, .9), MAT.counter); c.position.set(0, .55, .45); c.castShadow = true; g.add(c);
    const top = new THREE.Mesh(new THREE.BoxGeometry(7.1, .06, 1), MAT.brass); top.position.set(0, 1.13, .45); g.add(top);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.6), M({ color: '#2a2d31' })); back.position.set(0, 1.9, .02); g.add(back);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(6, .7), M({ map: signTex(title, { bg: '#e0541f', fg: '#141619', w: 1024, h: 120, font: '700 84px Oswald, sans-serif' }), emissive: '#e0541f', emissiveIntensity: .25 })); sg.position.set(0, 3.55, .03); g.add(sg);
    const menu = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.2), M({ map: signTex('POPCORN  ·  NACHOS  ·  HOT DOGS  ·  WATER', { bg: '#141619', fg: '#F2F0E7', w: 1536, h: 300, font: '600 70px Inter, sans-serif' }), emissive: '#ffffff', emissiveIntensity: .15 })); menu.position.set(0, 2.5, .04); g.add(menu);
    g.position.set(x, y, z); g.rotation.y = ry; A.add(g);
    const w = Math.abs(Math.cos(ry)) > .5; const cx0 = x - (w ? 3.5 : .9), cx1 = x + (w ? 3.5 : .9), cz0 = z - (w ? .9 : 3.5), cz1 = z + (w ? .9 : 3.5);
    A.collider(cx0, cx1, cz0, cz1, y + 1.1, y);
  };
  stand(-14, L(2), OZ0 + .2, 0, 'CONCESSIONS'); stand(14, L(2), OZ0 + .2, 0, 'CONCESSIONS'); stand(OX - .2, L(2), -40, -Math.PI / 2, 'CONCESSIONS');
  stand(-14, L(3), OZ0 + .2, 0, 'CONCESSIONS'); stand(OX - .2, L(1), -50, -Math.PI / 2, 'TEAM STORE');
  const restroom = (x, y, z, ry) => { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.3), M({ color: '#3a4046' })); d.position.set(x, y + 1.15, z); d.rotation.y = ry; A.add(d); sign(A, 'RESTROOMS', 1.8, .32, x, y + 2.6, z + Math.cos(ry) * .01, ry, { bg: '#1B282E', fg: '#F2F0E7', w: 512, h: 92, font: '700 60px Oswald, sans-serif' }); };
  for (const y of LV) { restroom(26, y, OZ0 + .03, 0); restroom(-OX + .03, y, -56, Math.PI / 2); restroom(OX - .03, y, -20, -Math.PI / 2); }
  const photo = (x, y, z, ry, line1, line2) => {
    const t = canvasTex(512, 360, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#5a4a3a'); gr.addColorStop(1, '#1d1a17'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(242,240,231,.12)'; for (let i = 0; i < 9; i++) g.fillRect(40 + i * 50, 120 + (i % 3) * 20, 30, 150); g.strokeStyle = '#C8A665'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
      g.fillStyle = '#F2F0E7'; g.font = '700 44px Oswald, sans-serif'; g.fillText(line1, 32, 66); g.fillStyle = '#C8A665'; g.font = '600 26px Inter, sans-serif'; g.fillText(line2, 32, 330); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.7), M({ map: t, roughness: .6 })); m.position.set(x, y + 1.9, z); m.rotation.y = ry; A.add(m);
  };
  const PH = [['DEDICATED 1938', 'Built as the Stillwater fieldhouse'], ['THE OLD FLOOR', 'Before the 2000 renovation'], ['SENIOR NIGHT', 'Managers and players, every year'], ['THE STUDENT SECTION', 'Bleachers behind the baskets'], ['CHAMPIONS', 'Banners in the rafters'], ['GAME DAY', 'Doors open an hour early']];
  for (const y of LV) PH.forEach(([a, b], i) => { if (i < 3) photo(-30 + i * 9.5 + (i > 1 ? 7 : 0), y, CZ1 + .03, 0, a, b); else photo(-20 + (i - 3) * 14, y, CZ0 - .03, Math.PI, a, b); });
  A.map.rects.push({ x: -OX, z: OZ0, w: 2 * OX, d: -OZ0, kind: 'floor' });
  A.map.labels.push({ x: 0, z: -37, text: 'Seating bowl' }); A.map.labels.push({ x: 0, z: -4, text: 'Concourse' });
  A.spawns.L1W = { ...A.world(-12.5, CZ1 + 1.9), yaw: 0, y: 0, place: 'Concourse · Level 1' }; A.spawns.L1E = { ...A.world(12.5, CZ1 + 1.9), yaw: 0, y: 0, place: 'Concourse · Level 1' };
  A.spawns.L2S = { ...A.world(0, CZ1 + 1.9), yaw: 0, y: L(2), place: 'Concourse · Level 2' }; A.spawns.L2N = { ...A.world(0, CZ0 - 1.9), yaw: Math.PI, y: L(2), place: 'Concourse · Level 2' };
  A.spawns.L2E = { ...A.world(CX + 1.9, (CZ0 + CZ1) / 2), yaw: Math.PI / 2, y: L(2), place: 'Concourse · Level 2' }; A.spawns.L2W = { ...A.world(-CX - 1.9, (CZ0 + CZ1) / 2), yaw: -Math.PI / 2, y: L(2), place: 'Concourse · Level 2' };
  A.spawns.L3S = { ...A.world(0, CZ1 + 1.9), yaw: 0, y: L(3), place: 'Concourse · Level 3' }; A.spawns.L3N = { ...A.world(0, CZ0 - 1.9), yaw: Math.PI, y: L(3), place: 'Concourse · Level 3' };
  A.spawns.fromStreet = { ...A.world(0, 9.8), yaw: Math.PI };
  A.lightPreset = 'arena';
  return A;
}
function buildBowl() {
  const A = new Area('bowl', 'Main court', { x: 4000, z: 0 });
  A.spawns = {};
  A.surface = 'wood';
  const o3 = new THREE.Object3D();
  const legs = (spots) => { // two thin side frames per folding chair
    const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(.03, .46, .44), M({ color: '#2a2d31', metalness: .6, roughness: .4 }), spots.length * 2);
    spots.forEach(([x, y, z, ry], i) => { o3.rotation.set(0, ry, 0); for (const sd of [-1, 1]) { o3.position.set(x + Math.cos(ry) * sd * .21, y + .23, z - Math.sin(ry) * sd * .21); o3.updateMatrix(); lm.setMatrixAt(i * 2 + (sd > 0 ? 1 : 0), o3.matrix); } });
    A.add(lm);
  };
  // ===== the bowl, laid out from the seating chart: 100 level at the floor (bleachers on all four sides),
  // a tall fascia wall, the 200 level, a WALKABLE concourse above the 200s, then the steep 300 level and suites.
  // The 200/300 rings are octagons (angled corner sections 206/210/216/220, 307/308/313/314/321/322/327/328). =====
  const zc = -47, CH = 30;
  const IX = 25.2, IZ = 18, A0 = 18;             // inner octagon at the fascia: east/west faces, north/south faces, half-length of the N/S straights
  const B0 = A0 + IZ - IX, K0 = A0 + IZ, EXT = Math.SQRT2 - 1;
  const TX0 = 10.6, TX1 = 14.4;                   // corner tunnels, one each side (x from TX0 to TX1, mirrored)
  const RX = IX + 27.55 + 1, RZ0 = zc - IZ - 27.55 - 1;
  A.room(-RX, RX, RZ0, 0, CH, { floor: M({ color: '#26282b', roughness: .7 }), wall: M({ color: '#1c1f22' }), ceiling: M({ color: '#101215' }) });
  const darkW = M({ color: '#1c1f22' });
  A.box(RX - 15, CH, .3, darkW, -(15 + RX) / 2, 0, -.15, { cast: false }); A.box(RX - 15, CH, .3, darkW, (15 + RX) / 2, 0, -.15, { cast: false });
  A.box(30, CH - 5, .3, darkW, 0, 5, -.15, { cast: false, collide: false });

  const MATS = {
    fascia: M({ color: '#cfcdc8', roughness: .85 }), step: M({ color: '#9d9891', roughness: .9 }), conc: M({ color: '#a9a59f', roughness: .9 }),
    wall: M({ color: '#d4d2cd', roughness: .85 }), outer: M({ color: '#1a1c1f', roughness: .9 }), aisle: M({ color: '#bdb9b2', roughness: .9 }),
    bleachO: M({ color: '#e5823a', roughness: .6 }), bleachY: M({ color: '#f0b43c', roughness: .6 }), suite: M({ color: '#23272b', roughness: .6 }),
  };
  const statics = new Map(); // material -> meshes, merged into one mesh per material at the end
  const put = (mesh) => { mesh.updateMatrix(); if (!statics.has(mesh.material)) statics.set(mesh.material, []); statics.get(mesh.material).push(mesh); };
  const block = (w, h, d, mat, x, y, z, { rotY = 0, collide = true, bottom = y } = {}) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.rotation.y = rotY; put(m);
    if (collide && !rotY) A.collider(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h, bottom);
  };
  // the octagon at offset o (relative to the court centre)
  const NAMES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const oct = (o) => {
    const X = IX + o, Z = IZ + o, Aa = A0 + o * EXT, Bb = B0 + o * EXT;
    const v = [[-Aa, -Z], [Aa, -Z], [X, -Bb], [X, Bb], [Aa, Z], [-Aa, Z], [-X, Bb], [-X, -Bb]];
    return v.map((p0, i) => {
      const p1 = v[(i + 1) % 8], dx = p1[0] - p0[0], dz = p1[1] - p0[1], len = Math.hypot(dx, dz), dir = [dx / len, dz / len];
      const mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
      let n = [dir[1], -dir[0]]; if (n[0] * mid[0] + n[1] * mid[1] > 0) n = [-n[0], -n[1]];
      return { name: NAMES[i], p0, p1, len, dir, mid, n, axis: i % 2 === 0 };
    });
  };
  const at = (seg, s, back = 0) => [seg.mid[0] + seg.dir[0] * s - seg.n[0] * back, seg.mid[1] + seg.dir[1] * s - seg.n[1] * back];
  // one ring of the bowl: offset o, depth d, from y0 up to h. gaps = [[x0, x1, bridgeBottom(zLo)]] cut into the south straight
  const ring = (o, d, y0, h, mat, gaps = [], only = null) => {
    for (const seg of oct(o + d / 2)) {
      if (only && !only.includes(seg.name)) continue;
      const L = seg.len + .42 * d, [mx, mz] = seg.mid;
      if (!seg.axis) { block(L, h - y0, d, mat, mx, y0, zc + mz, { rotY: Math.atan2(-seg.dir[1], seg.dir[0]) }); continue; }
      const ns = seg.name === 'N' || seg.name === 'S';
      if (seg.name === 'S' && gaps.length) {
        const cuts = [...gaps].sort((a, b) => a[0] - b[0]); let x = -L / 2;
        const zLo = zc + mz - d / 2;
        for (const [g0, g1, bridge] of [...cuts, [L / 2, L / 2, null]]) {
          if (g0 > x) block(g0 - x, h - y0, d, mat, (x + g0) / 2, y0, zc + mz);
          if (bridge) { const b = Math.max(y0, bridge(zLo)); if (b < h) block(g1 - g0, h - b, d, mat, (g0 + g1) / 2, b, zc + mz); }
          x = g1;
        }
        continue;
      }
      if (ns) block(L, h - y0, d, mat, mx, y0, zc + mz); else block(d, h - y0, L, mat, mx, y0, zc + mz);
    }
  };
  const tunnelGaps = [];

  // --- 100 level: bleachers on the floor (101-103 south, 107-109 north, 104-106 west, 110-112 east)
  for (let k = 0; k < 7; k++) {
    const o = k * .8, h = .3 * (k + 1), endMat = k % 2 ? MATS.bleachY : MATS.bleachO;
    block(20, h, .8, MATS.bleachO, 0, 0, zc - 11.6 - o - .4);       // 107-109: shorter, leaving room for the doors behind the benches
    block(20, h, .8, MATS.bleachO, 0, 0, zc + 11.6 + o + .4);       // 101-103: shorter too, leaving room for the court-level doors
    block(.8, h, 20, endMat, 18.8 + o + .4, 0, zc); block(.8, h, 20, endMat, -(18.8 + o + .4), 0, zc);
  }
  // --- fascia wall, 200 level, concourse, back wall, 300 level, outer wall
  const P200 = [], P300 = [];
  ring(0, .4, 0, 4.2, MATS.fascia, tunnelGaps);
  for (let k = 0; k < 10; k++) { const r = { o: .4 + k * .85, d: .85, h: 4.2 + .45 * (k + 1) }; P200.push(r); ring(r.o, r.d, 0, r.h, MATS.step, tunnelGaps); }
  const CONC = { o: 8.9, d: 3.2, h: 9.5 };
  ring(CONC.o, CONC.d, 0, CONC.h, MATS.conc, tunnelGaps);
  ring(12.1, .4, 0, 11.7, MATS.wall, []);
  for (let j = 0; j < 15; j++) { const r = { o: 12.5 + j * .85, d: .85, h: 11.7 + .6 * (j + 1) }; P300.push(r); ring(r.o, r.d, 0, r.h, MATS.step, []); }
  const TOP = { o: 25.25, d: 1.8, h: 21.2 };                       // walkway along the top of the 300s
  ring(TOP.o, TOP.d, 0, TOP.h, MATS.conc); ring(27.05, .5, 0, CH, MATS.wall);
  // suites across the top of the north side
  const nTop = oct(25.25)[0];
  block(2 * nTop.p1[0] - 2, 5, 3, MATS.suite, 0, 19.8, zc - IZ - 23.75, { collide: false });
  const suiteGlass = new THREE.Mesh(new THREE.PlaneGeometry(2 * nTop.p1[0] - 2.4, 2.2), M({ color: '#0b1014', emissive: '#ffd9a0', emissiveIntensity: .18, roughness: .1, metalness: .5 }));
  suiteGlass.position.set(0, 22.6, zc - IZ - 22.23); A.add(suiteGlass);
  const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(.25, .12, .25), MAT.lightPanel, 40);
  for (let i = 0; i < 40; i++) { o3.position.set(-nTop.p1[0] + 2 + i * (2 * nTop.p1[0] - 4) / 39, 24.7, zc - IZ - 22.4); o3.rotation.set(0, 0, 0); o3.updateMatrix(); sl.setMatrixAt(i, o3.matrix); }
  A.add(sl);

  // --- sections, seats, aisles and railings
  const SECT = { 200: { N: [211, 212, 213, 214, 215], NE: [216], E: [217, 218, 219], SE: [220], S: [201, 202, 203, 204, 205], SW: [206], W: [207, 208, 209], NW: [210] },
    300: { N: [315, 316, 317, 318, 319, 320], NE: [321, 322], E: [323, 324, 325, 326], SE: [327, 328], S: [301, 302, 303, 304, 305, 306], SW: [307, 308], W: [309, 310, 311, 312], NW: [313, 314] } };
  const bounds = (seg, k) => { const b = []; for (let i = 1; i < k; i++) b.push(-seg.len / 2 + i * seg.len / k); return b; };
  const seatSpots = [];
  const seatRow = (r, level) => {
    for (const seg of oct(r.o + r.d - .2)) {
      if (level === 300 && seg.name === 'N' && r.o > 23) continue; // under the suites
      const b = bounds(seg, SECT[level][seg.name].length);
      for (let s = -seg.len / 2 + .35; s < seg.len / 2 - .35; s += .52) {
        if (b.some(v => Math.abs(s - v) < .6)) continue;
        const [x, z] = at(seg, s); seatSpots.push([x, r.h, zc + z, Math.atan2(seg.n[0], seg.n[1])]);
      }
    }
  };
  P200.forEach(r => seatRow(r, 200)); P300.forEach(r => seatRow(r, 300));
  const seatMat = M({ color: '#e0541f', roughness: .55 });
  const backs = new THREE.InstancedMesh(new THREE.BoxGeometry(.46, .42, .07), seatMat, seatSpots.length);
  const pans = new THREE.InstancedMesh(new THREE.BoxGeometry(.46, .07, .4), seatMat, seatSpots.length);
  seatSpots.forEach(([x, y, z, ry], i) => {
    o3.rotation.set(0, ry, 0); const fx = Math.sin(ry), fz = Math.cos(ry);
    o3.position.set(x, y + .62, z); o3.updateMatrix(); backs.setMatrixAt(i, o3.matrix);
    o3.position.set(x + fx * .22, y + .42, z + fz * .22); o3.updateMatrix(); pans.setMatrixAt(i, o3.matrix);
  });
  A.add(backs); A.add(pans);
  const orange = M({ color: '#e0541f', roughness: .4, metalness: .4 });
  const meshTex = canvasTex(256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#e0541f'; g.lineWidth = 3; for (let x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.lineWidth = 10; g.strokeRect(0, 0, w, h); });
  meshTex.wrapS = THREE.RepeatWrapping;
  const railPanel = (seg, s0, s1, off, y, hgt = 1.05) => {
    const len = s1 - s0; if (len < .3) return;
    const [x, z] = at(seg, (s0 + s1) / 2, off);
    const t = meshTex.clone(); t.repeat.set(len / 2, 1); t.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, hgt), M({ map: t, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .5 }));
    m.position.set(x, y + hgt / 2, zc + z); m.rotation.y = Math.atan2(seg.n[0], seg.n[1]); A.add(m);
    const top = new THREE.Mesh(new THREE.BoxGeometry(len, .06, .06), orange); top.position.set(x, y + hgt, zc + z); top.rotation.y = m.rotation.y; put(top);
    if (seg.axis) { // keep people on the walkway
      const ax = seg.dir[0] !== 0, [x0, z0] = at(seg, s0, off), [x1, z1] = at(seg, s1, off), pad = .08;
      A.collider(Math.min(x0, x1) - (ax ? 0 : pad), Math.max(x0, x1) + (ax ? 0 : pad), zc + Math.min(z0, z1) - (ax ? pad : 0), zc + Math.max(z0, z1) + (ax ? pad : 0), y + hgt, y);
    }
  };
  const sectionLabel = (text, x, y, z, ry, w = 1.1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * .38), M({ map: signTex(text, { bg: '#cfcdc8', fg: '#141619', w: 256, h: 96, font: 'italic 700 78px Oswald, sans-serif' }), roughness: .7 })); m.position.set(x, y, z); m.rotation.y = ry; A.add(m); };
  const exitMat = M({ map: signTex('EXIT', { bg: '#3b0d0d', fg: '#ff5a4a', w: 256, h: 96, font: '700 70px Oswald, sans-serif' }), emissive: '#ff4030', emissiveIntensity: .5 });
  const exitSign = (x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.5, .2), exitMat); m.position.set(x, y, z); m.rotation.y = ry; put(m); };
  const doorMat = M({ color: '#0c0d0f', roughness: 1 });
  const chairSpots = [];
  for (const seg of oct(CONC.o)) {
    const k = SECT[200][seg.name].length, b = bounds(seg, k), ry = Math.atan2(seg.n[0], seg.n[1]);
    // railing along the front of the concourse, open at each aisle on the straights
    const cuts = seg.axis ? b : [];
    let s = -seg.len / 2 - .2;
    for (const v of [...cuts, seg.len / 2 + .2]) { railPanel(seg, s, v - (v < seg.len / 2 ? .6 : 0), -.06, CONC.h); s = v + .6; }
    // section numbers on the concourse front wall, and a few accessible-seating chairs
    SECT[200][seg.name].forEach((num, i) => {
      const sc = -seg.len / 2 + (i + .5) * seg.len / k, [x, z] = at(seg, sc, -.02);
      sectionLabel(String(num), x, 9.1, zc + z, ry);
      for (let c = -1.5; c <= 1.5; c += 1) { const [cx, cz] = at(seg, sc + c * .65, .55); chairSpots.push([cx, CONC.h, zc + cz, ry]); }
    });
  }
  // the back wall of the concourse: doorways up into the 300s with EXIT signs, and 300-level section numbers
  for (const seg of oct(12.1)) {
    const k = SECT[300][seg.name].length, ry = Math.atan2(seg.n[0], seg.n[1]);
    SECT[300][seg.name].forEach((num, i) => {
      const sc = -seg.len / 2 + (i + .5) * seg.len / k;
      const [x, z] = at(seg, sc, -.03);
      const d = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.25), doorMat); d.position.set(x, CONC.h + 1.125, zc + z); d.rotation.y = ry; put(d);
      exitSign(x, CONC.h + 2.5, zc + z, ry);
      const [lx, lz] = at(seg, sc + 1.8, -.03); sectionLabel(String(num), lx, CONC.h + 1.7, zc + lz, ry, .9);
    });
  }
  // aisle stairs: half steps in the 200s (walkable on the straights), stripes and handrails in the 300s
  for (const seg0 of oct(0)) {
    const name = seg0.name, k2 = SECT[200][name].length;
    if (seg0.axis && k2 > 1) {
      P200.forEach((r, ri) => {
        const seg = oct(r.o + r.d / 2).find(s => s.name === name);
        for (const v of bounds(seg, k2)) {
          const steps = ri === P200.length - 1 ? [[0, .28, r.h - .225], [.28, .56, r.h + .27], [.56, .85, r.h + .54]] : [[0, .425, r.h - .225]];
          for (const [a, bb, top] of steps) {
            const [x0, z0] = at(seg, v - .5, -r.d / 2 + a), [x1, z1] = at(seg, v + .5, -r.d / 2 + bb);
            const w = Math.abs(x1 - x0), dd = Math.abs(z1 - z0);
            block(w, top, dd, MATS.aisle, (x0 + x1) / 2, 0, zc + (z0 + z1) / 2);
          }
        }
      });
    }
    // 300s: a lighter stripe and an orange handrail up each aisle
    const k3 = SECT[300][name].length, f = P300[0], l = P300[P300.length - 1];
    const segF = oct(f.o).find(s => s.name === name), segL = oct(l.o + l.d).find(s => s.name === name);
    for (let i = 1; i < k3; i++) {
      const sF = -segF.len / 2 + i * segF.len / k3, sL = -segL.len / 2 + i * segL.len / k3;
      const [xa, za] = at(segF, sF), [xb, zb] = at(segL, sL);
      const a = new THREE.Vector3(xa, f.h - .3, zc + za), bb = new THREE.Vector3(xb, l.h, zc + zb), len = a.distanceTo(bb);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.0, .08, len), MATS.aisle); strip.position.copy(a).lerp(bb, .5); strip.lookAt(bb); put(strip);
      const hr = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, len), orange); hr.position.copy(strip.position).add(new THREE.Vector3(0, .9, 0)); hr.lookAt(bb.clone().add(new THREE.Vector3(0, .9, 0))); put(hr);
    }
  }
  // fascia railing (keeps people in the 200s from stepping off the wall)
  for (const seg of oct(.2)) { const ry = Math.atan2(seg.n[0], seg.n[1]); const [x, z] = seg.mid; const r = new THREE.Mesh(new THREE.BoxGeometry(seg.len, .06, .06), orange); r.position.set(x, 5.2, zc + z); r.rotation.y = ry + Math.PI / 2 * 0; r.rotation.y = Math.atan2(-seg.dir[1], seg.dir[0]); put(r);
    if (seg.axis) { const ax = seg.dir[0] !== 0; A.collider(Math.min(seg.p0[0], seg.p1[0]) - (ax ? 0 : .2), Math.max(seg.p0[0], seg.p1[0]) + (ax ? 0 : .2), zc + Math.min(seg.p0[1], seg.p1[1]) - (ax ? .2 : 0), zc + Math.max(seg.p0[1], seg.p1[1]) + (ax ? .2 : 0), 5.3, 4.2); } }
  // the fascia face: "WELCOME TO HISTORIC GALLAGHER-IBA ARENA - DEDICATED 1938", with concourse openings below
  const fasciaTex = (len, text) => canvasTex(2048, Math.max(64, Math.round(2048 * 4.2 / len)), (g, w, h) => {
    const s = w / len; g.fillStyle = '#cfcdc8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#101113'; for (let x = 1.2; x < len - 2.2; x += 3.4) g.fillRect(x * s, h - 2.5 * s, 2.4 * s, 2.5 * s);
    g.fillStyle = '#f2f0e7'; g.fillRect(0, h - 4.05 * s, w, 1.1 * s); g.fillStyle = '#e0541f'; g.fillRect(0, h - 2.95 * s, w, .08 * s);
    if (text) { g.fillStyle = '#141619'; g.font = `italic 700 ${.72 * s}px Oswald, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h - 3.5 * s); }
  });
  const FTXT = { N: 'WELCOME TO   HISTORIC GALLAGHER-IBA ARENA   DEDICATED 1938', E: 'STILLWATER', W: 'STILLWATER' };
  for (const seg of oct(0)) {
    const ry = Math.atan2(seg.n[0], seg.n[1]);
    const pieces = seg.name === 'S' ? [[-seg.len / 2, seg.len / 2, 'HISTORIC GALLAGHER-IBA ARENA   ·   DEDICATED 1938']] : [[-seg.len / 2, seg.len / 2, FTXT[seg.name] || '']];
    for (const [s0, s1, txt] of pieces) {
      const len = s1 - s0, [x, z] = at(seg, (s0 + s1) / 2, -.02);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 4.2), M({ map: fasciaTex(len, txt), roughness: .8 })); m.position.set(x, 2.1, zc + z); m.rotation.y = ry; A.add(m);
    }
  }
  // concourse chairs (accessible seating)
  const ac = new THREE.InstancedMesh(new THREE.BoxGeometry(.46, .5, .06), chairMat0(), chairSpots.length), ap = new THREE.InstancedMesh(new THREE.BoxGeometry(.46, .06, .44), chairMat0(), chairSpots.length);
  chairSpots.forEach(([x, y, z, ry], i) => { const fx = Math.sin(ry), fz = Math.cos(ry); o3.rotation.set(0, ry, 0); o3.position.set(x - fx * .2, y + .72, z - fz * .2); o3.updateMatrix(); ac.setMatrixAt(i, o3.matrix); o3.position.set(x, y + .46, z); o3.updateMatrix(); ap.setMatrixAt(i, o3.matrix); });
  A.add(ac); A.add(ap);
  legs(chairSpots.map(([x, y, z, ry]) => [x, y, z, ry]));
  function chairMat0() { return M({ color: '#141619', roughness: .5 }); }

  // --- walkable corners: the angled corner sections are approximated with small collision tiles
  const height = (o) => o < .4 ? 4.2 : o < CONC.o ? 4.2 + .45 * (Math.floor((o - .4) / .85) + 1) : o < 12.1 ? CONC.h : o < 12.5 ? 11.7 : o < 25.25 ? 11.7 + .6 * (Math.floor((o - 12.5) / .85) + 1) : o < 27.05 ? 21.2 : CH;
  const T = .5;
  for (const [sx, sz] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
    for (let ax = A0 - 1; ax < IX + 27; ax += T) for (let az = B0 - 1; az < IZ + 27; az += T) {
      const cx = ax + T / 2, cz = az + T / 2, och = (cx + cz - K0) / Math.SQRT2, o = Math.max(cz - IZ, cx - IX, och);
      if (o < 0 || (o > 13.3 && o < 24) || o > 27.6 || och < Math.max(cz - IZ, cx - IX) - .6) continue;
      const x0 = sx > 0 ? ax : -ax - T, z0 = sz > 0 ? zc + az : zc - az - T;
      A.collider(x0, x0 + T, z0, z0 + T, height(o));
      if (o >= CONC.o - .45 && o < CONC.o) A.collider(x0, x0 + T, z0, z0 + T, CONC.h + 1.05, CONC.h);   // concourse railing
      if (o >= 0 && o < .4) A.collider(x0, x0 + T, z0, z0 + T, 5.3, 4.2);                                 // fascia railing
      if (o >= 24.8 && o < 25.25) A.collider(x0, x0 + T, z0, z0 + T, 22.25, 21.2);                       // top walkway railing
    }
  }
  // railing along the front of the top walkway
  for (const seg of oct(TOP.o)) railPanel(seg, -seg.len / 2 - .2, seg.len / 2 + .2, -.06, TOP.h);
  // ===== doors back out to the concourse (the lobby wraps around the bowl) =====
  const exitDoor = (x, y, z, ry, title) => {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.7, .06), MAT.black); frame.position.y = 1.35; g.add(frame);
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.5), M({ color: '#2b3136', metalness: .5, roughness: .4 })); leaf.position.set(0, 1.25, .04); g.add(leaf);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, .05, .05), MAT.metal); bar.position.set(0, 1.05, .08); g.add(bar);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.8, .42), M({ map: signTex(title, { bg: '#141619', fg: '#C8A665', w: 1024, h: 154, font: '700 92px Oswald, sans-serif' }) })); sg.position.set(0, 2.95, .05); g.add(sg);
    g.position.set(x, y, z); g.rotation.y = ry; A.add(g); exitSign(x, y + 3.35, z + Math.cos(ry) * .05 + Math.sin(ry) * .05, ry);
  };
  for (const sx of [-1, 1]) {
    exitDoor(sx * 12.5, 0, zc + IZ - .03, Math.PI, 'CONCOURSE · LEVEL 1');   // on the lobby side, behind the courtside seats
    A.door(sx * 12.5, zc + IZ - .9, 'Go out to the concourse', 'arena', sx < 0 ? 'L1W' : 'L1E', { y: 0 });
    A.spawns[sx < 0 ? 'courtW' : 'courtE'] = { ...A.world(sx * 12.5, zc + IZ - 2.2), yaw: Math.PI, y: 0, place: 'Main court' };
  }
  // two more court-level doors on the north side, behind the benches
  for (const sx of [-1, 1]) {
    exitDoor(sx * 12.5, 0, zc - IZ + .03, 0, 'CONCOURSE · LEVEL 1');
    A.door(sx * 12.5, zc - IZ + .9, 'Go out to the concourse', 'arena', sx < 0 ? 'L1NW' : 'L1NE', { y: 0 });
    A.spawns[sx < 0 ? 'courtNW' : 'courtNE'] = { ...A.world(sx * 12.5, zc - IZ + 2.2), yaw: 0, y: 0, place: 'Main court' };
  }
  // the Cowboys locker room: its own door in the north wall, right behind the home bench
  exitDoor(16.6, 0, zc - IZ + .03, 0, 'COWBOYS · LOCKER ROOM'); A.door(16.6, zc - IZ + .9, 'Enter the Cowboys locker room', 'locker', 'fromCourt', { y: 0 });
  A.spawns.fromLocker = { ...A.world(16.6, zc - IZ + 2.2), yaw: 0, y: 0, place: 'Main court' };
  const CB = 12.1;
  exitDoor(0, CONC.h, zc + IZ + CB - .03, Math.PI, 'CONCOURSE · LEVEL 2'); A.door(0, zc + IZ + CB - .9, 'Go out to the concourse', 'arena', 'L2S', { y: CONC.h });
  exitDoor(0, CONC.h, zc - IZ - CB + .03, 0, 'CONCOURSE · LEVEL 2'); A.door(0, zc - IZ - CB + .9, 'Go out to the concourse', 'arena', 'L2N', { y: CONC.h });
  exitDoor(IX + CB - .03, CONC.h, zc, -Math.PI / 2, 'CONCOURSE · LEVEL 2'); A.door(IX + CB - .9, zc, 'Go out to the concourse', 'arena', 'L2E', { y: CONC.h });
  exitDoor(-IX - CB + .03, CONC.h, zc, Math.PI / 2, 'CONCOURSE · LEVEL 2'); A.door(-IX - CB + .9, zc, 'Go out to the concourse', 'arena', 'L2W', { y: CONC.h });
  A.spawns.concS = { ...A.world(0, zc + IZ + 10.4), yaw: Math.PI, y: CONC.h, place: '200s concourse' }; A.spawns.concN = { ...A.world(0, zc - IZ - 10.4), yaw: 0, y: CONC.h, place: '200s concourse' };
  A.spawns.concE = { ...A.world(IX + 10.4, zc), yaw: -Math.PI / 2, y: CONC.h, place: '200s concourse' }; A.spawns.concW = { ...A.world(-IX - 10.4, zc), yaw: Math.PI / 2, y: CONC.h, place: '200s concourse' };
  const tb = 27.05;
  exitDoor(0, TOP.h, zc + IZ + tb - .03, Math.PI, 'CONCOURSE · LEVEL 3'); A.door(0, zc + IZ + tb - .9, 'Go out to the concourse', 'arena', 'L3S', { y: TOP.h });
  exitDoor(0, TOP.h, zc - IZ - tb + .03, 0, 'CONCOURSE · LEVEL 3'); A.door(0, zc - IZ - tb + .9, 'Go out to the concourse', 'arena', 'L3N', { y: TOP.h });
  A.spawns.topS = { ...A.world(0, zc + IZ + 26.1), yaw: Math.PI, y: TOP.h, place: 'Upper deck' }; A.spawns.topN = { ...A.world(0, zc - IZ - 26.1), yaw: 0, y: TOP.h, place: 'Upper deck' };
  A.spawns.fromStreet = A.spawns.courtW;
  // merge the static stand geometry: one mesh per material
  for (const [mat, list] of statics) {
    const geos = list.map(m => { const g = m.geometry.clone(); g.applyMatrix4(m.matrix); return g; });
    const merged = new THREE.Mesh(mergeGeometries(geos), mat); merged.receiveShadow = true; merged.castShadow = false;
    A.add(merged); A.solids.push(merged);
  }
  // ===== the court: light maple, orange lines, black border with lettering (original marks, no university logos) =====
  const CW = 33, CD = 18; // court plus black border
  const courtTex = canvasTex(2048, Math.round(2048 * CD / CW), (g, w, h) => {
    const s = w / CW, X = (m) => (m + CW / 2) * s, Y = (m) => (m + CD / 2) * s;
    g.fillStyle = '#131313'; g.fillRect(0, 0, w, h);
    // maple planks running the length of the court
    const x0 = X(-14.33), y0 = Y(-7.62), cw = 28.65 * s, ch = 15.24 * s;
    for (let y = y0, row = 0; y < y0 + ch; y += 7, row++) for (let x = x0 - (row * 37 % 90); x < x0 + cw; x += 90) {
      const v = 214 + Math.random() * 18; g.fillStyle = `rgb(${v},${v * .83 | 0},${v * .6 | 0})`;
      g.fillRect(Math.max(x, x0), y, Math.min(89, x0 + cw - Math.max(x, x0)), Math.min(6.5, y0 + ch - y));
    }
    g.strokeStyle = '#e2561e'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(X(0), y0); g.lineTo(X(0), y0 + ch); g.stroke();
    g.beginPath(); g.arc(X(0), Y(0), 1.83 * s, 0, 7); g.stroke();
    for (const side of [-1, 1]) {
      const bx = X(side * (14.33 - 1.575)), ex = X(side * 14.33), lx = X(side * (14.33 - 5.8));
      g.strokeRect(Math.min(ex, lx), Y(-2.44), Math.abs(ex - lx), 4.88 * s);
      g.beginPath(); g.arc(lx, Y(0), 1.83 * s, 0, 7); g.stroke();
      const c3 = X(side * (14.33 - 2.99)), a = Math.asin(6.6 / 6.75); // corner threes run 2.99 m from the baseline to where the arc meets them
      g.beginPath(); g.moveTo(ex, Y(-6.6)); g.lineTo(c3, Y(-6.6)); g.moveTo(ex, Y(6.6)); g.lineTo(c3, Y(6.6)); g.stroke();
      g.beginPath(); if (side < 0) g.arc(bx, Y(0), 6.75 * s, -a, a); else g.arc(bx, Y(0), 6.75 * s, Math.PI - a, Math.PI + a); g.stroke();
      g.beginPath(); if (side < 0) g.arc(bx, Y(0), 1.25 * s, -Math.PI / 2, Math.PI / 2); else g.arc(bx, Y(0), 1.25 * s, Math.PI / 2, Math.PI * 1.5); g.stroke();
    }
    // centre mark: an original Stillwater "S" roundel
    g.fillStyle = '#e2561e'; g.beginPath(); g.arc(X(0), Y(0), 1.5 * s, 0, 7); g.fill();
    g.lineWidth = 10; g.strokeStyle = '#131313'; g.stroke();
    g.fillStyle = '#131313'; g.font = `italic 700 ${2.1 * s}px Oswald, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('S', X(0), Y(.08));
    // lettering in the black border
    g.fillStyle = '#e2561e'; g.font = `700 ${1.1 * s}px Oswald, sans-serif`;
    for (const side of [-1, 1]) { g.save(); g.translate(X(side * 15.45), Y(0)); g.rotate(side * Math.PI / 2); const t = 'O K L A H O M A   S T A T E'; let fs = 1.1 * s; g.font = `700 ${fs}px Oswald, sans-serif`; while (g.measureText(t).width > 16.5 * s) { fs *= .95; g.font = `700 ${fs}px Oswald, sans-serif`; } g.fillText(t, 0, 0); g.restore(); }
    g.fillStyle = '#f2f0e7'; g.font = `600 ${.75 * s}px Oswald, sans-serif`; g.fillText('G A L L A G H E R - I B A   A R E N A', X(0), Y(-8.3));
  });
  courtTex.wrapS = courtTex.wrapT = THREE.ClampToEdgeWrapping; courtTex.anisotropy = 8;
  // Private branding slot: image files you put in assets/branding/ on your own computer are painted over the
  // original marks. That folder is kept out of git and out of the shared page, so the logos never leave your machine.
  brand('court-center.png', courtTex, (g, img, w, h) => { const s = w / CW, bw = 7 * s, bh = Math.min(bw * img.height / img.width, 3.6 * s); const bw2 = bh * img.width / img.height; g.drawImage(img, (w - bw2) / 2, (h - bh) / 2, bw2, bh); });
  for (const side of [-1, 1]) brand('court-lane.png', courtTex, (g, img, w, h) => { const s = w / CW, bh = 2.2 * s, bw = bh * img.width / img.height, cx = (side * (14.33 - 3.2) + CW / 2) * s; g.drawImage(img, cx - bw / 2, h / 2 - bh / 2, bw, bh); });
  const courtMesh = new THREE.Mesh(new THREE.PlaneGeometry(CW, CD), M({ map: courtTex, roughness: .32, metalness: .05 }));
  courtMesh.rotation.x = -Math.PI / 2; courtMesh.position.set(0, .012, zc); courtMesh.receiveShadow = true; A.add(courtMesh);
  A.map.rects.push({ x: -14.3, z: zc - 7.6, w: 28.65, d: 15.24, kind: 'court', label: 'Main court' });
  // hoops on stanchions in the baseline bands
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.9), M({ color: '#141619' })); base.position.y = .55; g.add(base);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.46, .9, .2), M({ color: '#e0541f' })); pad.position.set(0, .55, 1); g.add(pad);
    const up = new THREE.Mesh(new THREE.BoxGeometry(.22, 3.2, .22), MAT.metal); up.position.set(0, 2.6, 0); g.add(up);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.16, .16, 2.3), MAT.metal); arm.position.set(0, 3.7, 1.1); g.add(arm);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.83, 1.07, .04), M({ color: '#e8f1f5', transparent: true, opacity: .45, roughness: .05 })); board.position.set(0, 3.45, 2.2); g.add(board);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, .05, .06), M({ color: '#e0541f' })); frame.position.set(0, 2.92, 2.2); g.add(frame);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.23, .018, 8, 24), M({ color: '#e0662a', metalness: .4 })); rim.rotation.x = Math.PI / 2; rim.position.set(0, 3.05, 2.55); g.add(rim);
    const net = makeNet(.23, .14, .45); net.position.set(0, 3.04, 2.55); g.add(net);
    (A.hoops = A.hoops || []).push({ rim: [side * 15.3 - side * 2.55, 3.05, zc], f: [-side, 0], board: [side * 15.3 - side * 2.2, 3.45, zc], bw: .915, bh: .535, bt: .02, net });
    g.traverse(m => m.castShadow = true);
    g.position.set(side * 15.3, 0, zc); g.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; A.add(g);
    A.collider(side * 15.3 - .95, side * 15.3 + .95, zc - .7, zc + .7, 1.1);
  }
  // courtside: folding chairs along the south sideline; scorer's table and both team benches on the north side, with the locker room door behind the home bench
  const chairMat = M({ color: '#141619', roughness: .5 });
  const chairs = [];
  for (const sgn of [-1, 1]) {
    for (let x = .31; x <= 9.6; x += .62) chairs.push([sgn * x, zc + 9.6, Math.PI]); // courtside seats along the south sideline
    for (let x = 3.8; x <= 12.5; x += .62) chairs.push([sgn * x, zc - 9.9, 0]);       // team benches on the north side (visitors west, home east)
  }
  const cb = new THREE.InstancedMesh(new THREE.BoxGeometry(.48, .5, .07), chairMat, chairs.length), cp = new THREE.InstancedMesh(new THREE.BoxGeometry(.48, .06, .46), chairMat, chairs.length);
  chairs.forEach(([x, z, ry], i) => { const f = Math.cos(ry); o3.rotation.set(0, ry, 0); o3.position.set(x, .72, z - f * .2); o3.updateMatrix(); cb.setMatrixAt(i, o3.matrix); o3.position.set(x, .46, z); o3.updateMatrix(); cp.setMatrixAt(i, o3.matrix); });
  A.add(cb); A.add(cp);
  legs(chairs.map(([x, z, ry]) => [x, 0, z, ry]));
  for (const sgn of [-1, 1]) { A.collider(sgn > 0 ? 0 : -9.9, sgn > 0 ? 9.9 : 0, zc + 9.3, zc + 10, .9); A.collider(sgn > 0 ? 3.5 : -12.8, sgn > 0 ? 12.8 : -3.5, zc - 10.3, zc - 9.6, .9); }
  A.box(6, .8, .75, M({ color: '#141619' }), 0, 0, zc - 9.95); // scorer's table, between the benches
  sign(A, "STILLWATER", 5.6, .5, 0, .45, zc - 9.56, 0, { bg: '#141619', fg: '#e2561e', w: 1024, h: 90, font: '700 64px Oswald, sans-serif' });
  A.box(1.4, .9, .5, MAT.metal, -13.8, 0, zc - 9.9);
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), M({ color: '#d0652b', roughness: .8 })); b.position.set(-14.1 + (i % 3) * .3, .98 + Math.floor(i / 3) * .25, zc - 9.9); b.castShadow = true; A.add(b); }
  A.spots.waterStation = A.world(14, zc - 9.9);
  A.box(.9, .8, .6, M({ color: '#6c7a80' }), 14, 0, zc - 9.9);
  A.waterCase = new THREE.Group();
  for (let i = 0; i < 6; i++) { const bt = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .24, 8), M({ color: '#9fd3f0', roughness: .1, transparent: true, opacity: .8 })); bt.position.set(-.1 + (i % 3) * .1, .92, -.06 + Math.floor(i / 3) * .12); A.waterCase.add(bt); }
  A.waterCase.position.set(14, 0, zc - 9.9); A.waterCase.visible = false; A.add(A.waterCase);

  // ===== roof: trusses, court lights, banners, flag and a centre-hung scoreboard =====
  const truss = M({ color: '#0d0e10', roughness: .8 });
  for (let z = RZ0 + 6; z < -2; z += 8) A.box(2 * RX, 1, .4, truss, 0, CH - 1.6, z, { collide: false, solid: false, cast: false });
  const dots = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, .08, .3), MAT.lightPanel, 160); let di = 0;
  for (let x = -36; x <= 36; x += 6) for (let z = RZ0 + 10; z < -6 && di < 160; z += 6.5) { o3.position.set(x, CH - .1, z); o3.rotation.set(0, 0, 0); o3.updateMatrix(); dots.setMatrixAt(di++, o3.matrix); }
  dots.count = di; A.add(dots);
  for (let x = -16; x <= 16; x += 8) for (let z = zc - 8; z <= zc + 8; z += 8) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, .3, 1.6), MAT.lightPanel); p.position.set(x, CH - 2.2, z); A.add(p); }
  const banner = (txt, sub, x, z, ry) => {
    const t = canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = '#f2f0e7'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * .86); g.lineTo(w / 2, h); g.lineTo(0, h * .86); g.fill();
      g.fillStyle = '#e2561e'; g.fillRect(0, 0, w, 26); g.fillStyle = '#141619'; g.fillRect(0, 26, w, 8);
      g.fillStyle = '#141619'; g.textAlign = 'center'; g.font = '700 46px Oswald, sans-serif'; g.fillText(sub, w / 2, 120);
      g.fillStyle = '#e2561e'; g.font = '700 110px Oswald, sans-serif'; g.fillText(txt, w / 2, 280);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.2), M({ map: t, transparent: true, alphaTest: .5, side: THREE.DoubleSide, roughness: .8 })); m.position.set(x, CH - 5, z); m.rotation.y = ry; A.add(m);
  };
  const titles = [['1945', 'CHAMPIONS'], ['1946', 'CHAMPIONS'], ['1949', 'FINALISTS'], ['1951', 'FINALISTS'], ['1965', 'CONFERENCE'], ['1983', 'CONFERENCE'], ['1991', 'CONFERENCE'], ['1995', 'SEMIFINALS'], ['2004', 'SEMIFINALS'], ['2005', 'CONFERENCE']];
  titles.forEach(([a, b], i) => banner(a, b, -22.5 + i * 5, zc - 36, 0));
  [['33', 'RETIRED'], ['34', 'RETIRED'], ['36', 'RETIRED'], ['37', 'RETIRED']].forEach(([a, b], i) => banner(a, b, -42, zc - 12 + i * 8, Math.PI / 2));
  [['21', 'HONORED'], ['42', 'HONORED'], ['50', 'HONORED']].forEach(([a, b], i) => banner(a, b, 42, zc - 8 + i * 8, -Math.PI / 2));
  const flag = canvasTex(380, 200, (g, w, h) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f2f0e7' : '#b22234'; g.fillRect(0, i * h / 13, w, h / 13 + 1); } g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, w * .4, h * 7 / 13); g.fillStyle = '#fff'; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) g.fillRect(8 + c * 24, 8 + r * 20, 4, 4); });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2), M({ map: flag, side: THREE.DoubleSide })); fl.position.set(-30, CH - 4.5, zc - 36); A.add(fl);
  // scoreboard: orange-and-black ring on top, four screens, a white ring below
  const jumbo = new THREE.Group();
  const ringTex = canvasTex(1024, 64, (g, w, h) => { for (let i = 0; i < 32; i++) { g.fillStyle = i % 2 ? '#141619' : '#e2561e'; g.fillRect(i * w / 32, 0, w / 32 + 1, h); } });
  ringTex.wrapS = THREE.RepeatWrapping;
  const ringTop = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, .7, 32, 1, true), M({ map: ringTex, emissive: '#e2561e', emissiveIntensity: .25, side: THREE.DoubleSide })); ringTop.position.y = 3.1; jumbo.add(ringTop);
  const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.6, 5.2), MAT.black); body.position.y = 1; jumbo.add(body);
  const scrTex = canvasTex(512, 320, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#c2410c'); gr.addColorStop(.5, '#f97316'); gr.addColorStop(1, '#7c2d12'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f0e7'; g.textAlign = 'center'; g.font = 'italic 700 92px Oswald, sans-serif'; g.fillText('STILLWATER', w / 2, 150);
    g.font = '600 34px Inter, sans-serif'; g.fillText('HOME 0   ·   GUEST 0', w / 2, 230);
  });
  brand('scoreboard.png', scrTex, (g, img, w, h) => { g.fillStyle = '#0b0d10'; g.fillRect(0, 0, w, h); const r = Math.min(w / img.width, h / img.height); g.drawImage(img, (w - img.width * r) / 2, (h - img.height * r) / 2, img.width * r, img.height * r); });
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.1), M({ map: scrTex, emissive: '#ffffff', emissiveMap: scrTex, emissiveIntensity: .7 })); p.position.set(Math.sin(i * Math.PI / 2) * 2.62, 1, Math.cos(i * Math.PI / 2) * 2.62); p.rotation.y = i * Math.PI / 2; jumbo.add(p); }
  const low = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, .8, 32, 1, true), M({ color: '#f2f0e7', emissive: '#ffffff', emissiveIntensity: .35, side: THREE.DoubleSide })); low.position.y = -1.3; jumbo.add(low);
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 4, 4), MAT.metal); c.position.set(x, 5.2, z); jumbo.add(c); }
  jumbo.scale.setScalar(1.35); jumbo.position.set(0, 18, zc); A.add(jumbo);
  A.map.rects.push({ x: -IX, z: zc - IZ - 25, w: 2 * IX, d: 7, kind: 'stands' }); A.map.rects.push({ x: -IX, z: zc + IZ + 18, w: 2 * IX, d: 7, kind: 'stands' });
  A.map.labels.push({ x: 0, z: zc - IZ - 10.5, text: 'Concourse' }); A.map.labels.push({ x: 0, z: zc + IZ + 10.5, text: 'Concourse' });
  // ===== equipment cage in the south-east corner of the floor (manager tasks in M03); it opens toward the court =====
  {
    const cx = 16, cz = zc + 14.2, mesh = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#9aa3a8'; g.lineWidth = 3; for (let x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } });
    mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping;
    const wire = (w, d, x, z, ry) => { const t = mesh.clone(); t.repeat.set(w / 1.5, 2); t.needsUpdate = true; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.6), M({ map: t, transparent: true, alphaTest: .3, side: THREE.DoubleSide, metalness: .5 })); m.position.set(x, 1.3, z); m.rotation.y = ry; A.add(m); };
    wire(4.4, 0, cx, cz + 1.6, 0); wire(3.2, 0, cx - 2.2, cz, Math.PI / 2); wire(3.2, 0, cx + 2.2, cz, Math.PI / 2); wire(1.6, 0, cx + 1.4, cz - 1.6, 0);
    A.collider(cx - 2.25, cx + 2.25, cz + 1.55, cz + 1.65, 2.6); A.collider(cx - 2.25, cx - 2.15, cz - 1.6, cz + 1.6, 2.6); A.collider(cx + 2.15, cx + 2.25, cz - 1.6, cz + 1.6, 2.6); A.collider(cx + .6, cx + 2.2, cz - 1.65, cz - 1.55, 2.6);
    sign(A, 'EQUIPMENT', 2.2, .4, cx, 2.85, cz - 1.62, Math.PI, { bg: '#141619', fg: '#C8A665', w: 512, h: 96, font: '700 64px Oswald, sans-serif' });
    const makeRack = makeBallRack;
    const home = [[cx, cz + .7]]; // one ball rack
    const racks = home.map(([x, z]) => { const r = makeRack(); r.position.set(x, 0, z); A.add(r); return r; });
    const coneMat = M({ color: '#f07a1a', roughness: .6 });
    const cones = Array.from({ length: 4 }, (_, i) => { const c = new THREE.Mesh(new THREE.ConeGeometry(.16, .42, 14), coneMat); c.position.set(cx - 1.5 + i * .25, .21, cz - .9); c.castShadow = true; A.add(c); return c; });
    for (let i = 0; i < 2; i++) { const j = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .5, 14), M({ color: '#f2c21b' })); j.position.set(cx + 1.6, .25, cz - .6 + i * .5); A.add(j); }
    const looseBalls = Array.from({ length: 6 }, () => { const b = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), M({ color: '#d0652b', roughness: .8 })); b.castShadow = true; b.visible = false; A.add(b); return b; });
    // markers on the floor where the gear goes
    const ringMat = new THREE.MeshBasicMaterial({ color: '#C8A665', transparent: true, opacity: .85 });
    const spotRing = () => { const r = new THREE.Mesh(new THREE.RingGeometry(.45, .55, 32), ringMat); r.rotation.x = -Math.PI / 2; r.position.y = .03; r.visible = false; A.add(r); return r; };
    const rackSpots = [[0, zc + 6.6]], coneSpots = [[-8, zc - 4.5], [-8, zc + 4.5], [8, zc - 4.5], [8, zc + 4.5]];
    A.chores = { side: 1, cage: [cx, cz - 1], home, racks, cones, looseBalls, rackSpots, coneSpots, rings: [...rackSpots, ...coneSpots].map(() => spotRing()), hoop: [-12.75, 3.05, zc], zc };
    A.map.rects.push({ x: cx - 2.2, z: cz - 1.6, w: 4.4, d: 3.2, kind: 'prop', label: 'Equipment' });
    A.ballRacks = racks;
  }
  A.lightPreset = 'arena';
  return A;
}

/* ---------- CORNER MART ---------- */
// Stadium gates: each numbered gate on the outside wall leads to its own door at field level.
// inside: where the door is on the field wall (x, z, facing). outside: which wall and where along it.
const STADIUM_GATES = [
  { n: 1, name: 'Main gate', inside: [38, 'S'], outside: ['E', -106] },
  { n: 2, name: 'Gate 2', inside: [-30, 'S'], outside: ['E', -80] },
  { n: 3, name: 'Gate 3', inside: [0, 'S'], outside: ['E', -93] },
  { n: 4, name: 'Gate 4', inside: [18, 'E'], outside: ['E', -134] },
  { n: 5, name: 'Gate 5', inside: [-18, 'E'], outside: ['N', -30] },
  { n: 6, name: 'Gate 6', inside: [30, 'N'], outside: ['N', -62] },
  { n: 7, name: 'Gate 7', inside: [0, 'N'], outside: ['W', -125] },
  { n: 8, name: 'Gate 8', inside: [-30, 'N'], outside: ['W', -92] },
];
/* ---------- BOONE PICKENS STADIUM (inside) ----------
   Football stadium attached to the back of Gallagher-Iba Arena, as in real life: the west end-zone building
   is the back of GIA. Field along x: west end (−x) is the GIA building, the east end has seating.
   Original marks only (no university logos). */
function buildStadium() {
  const A = new Area('stadium', 'Boone Pickens Stadium', { x: 5000, z: 0 });
  A.indoor = false; A.surface = 'concrete'; A.spawns = {};
  const FL = 109.73, FW = 48.77, YD = 0.9144;            // field with end zones, width, one yard
  const SX0 = -60, SX1 = 62, SZ = 30;                      // inner edge of the stands: west building face is at -62
  // ground beyond the stadium so the sky and the ground meet nicely
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 300), MAT.grass); ground.rotation.x = -Math.PI / 2; ground.position.y = -.01; A.add(ground);
  // field surround (dark turf) and the field itself
  const surround = new THREE.Mesh(new THREE.PlaneGeometry(SX1 - SX0 + 2, 2 * SZ), M({ color: '#1d3a22', roughness: 1 })); surround.rotation.x = -Math.PI / 2; surround.position.set((SX0 + SX1) / 2 + 1, .005, 0); surround.receiveShadow = true; A.add(surround);
  const s = 37.3, fieldTex = canvasTex(4096, Math.round(FW * s), (g, w, h) => {
    // mown stripes every 5 yards, end zones in orange
    for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? '#2f7d3b' : '#2a7235'; g.fillRect((10 * YD + i * 5 * YD) * s, 0, 5 * YD * s + 1, h); }
    g.fillStyle = '#e2561e'; g.fillRect(0, 0, 10 * YD * s, h); g.fillRect(w - 10 * YD * s, 0, 10 * YD * s, h);
    g.strokeStyle = '#f4f1e6'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#f4f1e6';
    for (let yd = 0; yd <= 100; yd++) {
      const x = (10 + yd) * YD * s;
      if (yd % 5 === 0) g.fillRect(x - 4, 0, 8, h);
      else { g.fillRect(x - 2, 6, 4, 22); g.fillRect(x - 2, h - 28, 4, 22); g.fillRect(x - 2, h / 2 - 6.1 * s - 11, 4, 22); g.fillRect(x - 2, h / 2 + 6.1 * s - 11, 4, 22); }
    }
    // yard numbers, both sidelines
    g.font = `700 ${1.83 * s}px Oswald, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let n = 10; n <= 90; n += 10) {
      const label = String(n <= 50 ? n : 100 - n), x = (10 + n) * YD * s;
      g.save(); g.translate(x, h - 11 * YD * s); g.fillText(label.split('').join(' '), 0, 0); g.restore();
      g.save(); g.translate(x, 11 * YD * s); g.rotate(Math.PI); g.fillText(label.split('').join(' '), 0, 0); g.restore();
    }
    // end zone lettering
    g.fillStyle = '#141619'; g.font = `700 ${5.2 * s}px Oswald, sans-serif`;
    for (const side of [-1, 1]) { g.save(); g.translate(side < 0 ? 5 * YD * s : w - 5 * YD * s, h / 2); g.rotate(side < 0 ? -Math.PI / 2 : Math.PI / 2); g.fillText('OKLAHOMA STATE', 0, 0); g.restore(); }
    // midfield: an original "S" roundel
    g.fillStyle = '#e2561e'; g.beginPath(); g.arc(w / 2, h / 2, 4.2 * s, 0, 7); g.fill(); g.lineWidth = 18; g.strokeStyle = '#141619'; g.stroke();
    g.fillStyle = '#141619'; g.font = `italic 700 ${6 * s}px Oswald, sans-serif`; g.fillText('S', w / 2, h / 2 + 8);
  });
  fieldTex.wrapS = fieldTex.wrapT = THREE.ClampToEdgeWrapping; fieldTex.anisotropy = 8;
  const fieldMesh = new THREE.Mesh(new THREE.PlaneGeometry(FL, FW), M({ map: fieldTex, roughness: .95 })); fieldMesh.rotation.x = -Math.PI / 2; fieldMesh.position.set(0, .01, 0); fieldMesh.receiveShadow = true; A.add(fieldMesh);
  brand('field-center.png', fieldTex, (g, img, w, h) => { const bh = 8 * s, bw = bh * img.width / img.height; g.drawImage(img, (w - bw) / 2, (h - bh) / 2, bw, bh); });
  A.map.rects.push({ x: -FL / 2, z: -FW / 2, w: FL, d: FW, kind: 'court', label: 'Field' });
  // goalposts
  const yellow = M({ color: '#f2c21b', roughness: .5 });
  for (const side of [-1, 1]) {
    const x = side * (FL / 2), gp = new THREE.Group();
    const cyl = (r, h, px, py, pz, rx = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), yellow); m.position.set(px, py, pz); m.rotation.set(rx, 0, rz); m.castShadow = true; gp.add(m); };
    cyl(.15, 3.05, side * 1.8, 1.52, 0); cyl(.12, 1.8, side * .9, 3.05, 0, 0, Math.PI / 2); cyl(.08, 5.64, 0, 3.05, 0, Math.PI / 2); cyl(.06, 9.1, 0, 3.05 + 4.55, 2.82); cyl(.06, 9.1, 0, 3.05 + 4.55, -2.82);
    gp.position.set(x, 0, 0); A.add(gp); A.collider(x + side * 1.8 - .2, x + side * 1.8 + .2, -.2, .2, 3);
  }
  // seating: sloped seat sections with a seat-row texture over solid concrete
  const seatTex = (back = '#e0541f') => { const t = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#8f8a83'; g.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) { g.fillStyle = '#76716b'; g.fillRect(0, r * 64 + 58, w, 6); for (let c = 0; c < 16; c++) { g.fillStyle = back; g.fillRect(c * 32 + 3, r * 64 + 10, 26, 30); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(c * 32 + 3, r * 64 + 36, 26, 6); } } }); return t; };
  const concrete2 = M({ color: '#8f8a83', roughness: .9 }), wallMat = M({ color: '#141619', roughness: .7 });
  const section = (x0, x1, z0, z1, y0, y1, dir) => { // dir: which way the seats rise ('s','n','e')
    const len = dir === 'e' ? z1 - z0 : x1 - x0, depth = dir === 'e' ? x1 - x0 : z1 - z0, rise = y1 - y0, slope = Math.hypot(depth, rise);
    const t = seatTex(); t.repeat.set(len / (16 * .52), slope / (4 * .9)); t.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, slope), M({ map: t, roughness: .85 }));
    const ang = Math.atan2(rise, depth);
    if (dir === 's') { m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.set(-Math.PI / 2 + ang, 0, 0); m.rotation.order = 'YXZ'; m.rotation.y = Math.PI; m.rotation.x = -(Math.PI / 2 - ang); }
    if (dir === 'n') { m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.order = 'YXZ'; m.rotation.y = 0; m.rotation.x = -(Math.PI / 2 - ang); }
    if (dir === 'e') { m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.order = 'YXZ'; m.rotation.y = -Math.PI / 2; m.rotation.x = -(Math.PI / 2 - ang); }
    m.position.y += .03; m.receiveShadow = true; A.add(m);
    // solid concrete under the seats: a wedge whose top is the seating slope
    const prof = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(depth, 0), new THREE.Vector2(depth, y1), new THREE.Vector2(0, y0)]);
    const wedge = new THREE.Mesh(new THREE.ExtrudeGeometry(prof, { depth: len, bevelEnabled: false }), concrete2); wedge.receiveShadow = true;
    if (dir === 'n') { wedge.rotation.y = Math.PI / 2; wedge.position.set(x0, 0, z1); }
    if (dir === 's') { wedge.rotation.y = -Math.PI / 2; wedge.position.set(x1, 0, z0); }
    if (dir === 'e') { wedge.position.set(x0, 0, z0); }
    A.add(wedge); A.solids.push(wedge);
  };
  // lower bowl: both sidelines and the east end
  const LD = 21, LY0 = 2.4, LY1 = 11.6;
  section(SX0, SX1, SZ, SZ + LD, LY0, LY1, 's'); section(SX0, SX1, -SZ - LD, -SZ, LY0, LY1, 'n'); section(SX1, SX1 + LD, -SZ, SZ, LY0, LY1, 'e');
  // corners of the horseshoe, a step lower
  for (const sz of [1, -1]) A.box(LD, LY1 - .3, LD, concrete2, SX1 + LD / 2, 0, sz * (SZ + LD / 2), { cast: false, collide: false });
  // upper decks on both sidelines, with suites and a press box on top of the south side
  const UD = 17, UY0 = 14.6, UY1 = 27;
  section(SX0 + 6, SX1 - 4, SZ + LD + 2, SZ + LD + 2 + UD, UY0, UY1, 's'); section(SX0 + 6, SX1 - 4, -SZ - LD - 2 - UD, -SZ - LD - 2, UY0, UY1, 'n');
  for (const sz of [1, -1]) {
    A.box(SX1 - SX0 - 10, UY0 - .2, 2.2, concrete2, (SX0 + SX1) / 2 + 1, 0, sz * (SZ + LD + 1.1), { cast: false, collide: false }); // concourse level between the decks
    A.box(SX1 - SX0 - 10, 2.2, .1, M({ color: '#d4d2cd' }), (SX0 + SX1) / 2 + 1, LY1, sz * (SZ + LD + .02), { collide: false, cast: false });
  }
  const suites = (sz) => { const z = sz * (SZ + LD + 2 + UD + 2.5); A.box(SX1 - SX0 - 14, 8, 5, M({ color: '#d4cbb8', roughness: .8 }), (SX0 + SX1) / 2 + 1, UY1, z, { collide: false, cast: false });
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(SX1 - SX0 - 16, 3.2), M({ color: '#1a2a33', roughness: .1, metalness: .6, emissive: '#0d1a22' })); gl.position.set((SX0 + SX1) / 2 + 1, UY1 + 4.2, z - sz * 2.52); gl.rotation.y = sz > 0 ? Math.PI : 0; A.add(gl); };
  suites(1); suites(-1);
  // the low black wall around the field (keeps you on the field), with a door on the south side
  A.box(SX1 - SX0, 2.2, .4, wallMat, (SX0 + SX1) / 2, 0, SZ - .2); A.box(SX1 - SX0, 2.2, .4, wallMat, (SX0 + SX1) / 2, 0, -SZ + .2); A.box(.4, 2.2, 2 * SZ, wallMat, SX1 - .2, 0, 0);
  const banner = (text, w, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.2), M({ map: signTex(text, { bg: '#141619', fg: '#e2561e', w: 2048, h: 120, font: '700 84px Oswald, sans-serif' }) })); m.position.set(x, 1.1, z); m.rotation.y = ry; A.add(m); };
  banner('BOONE PICKENS STADIUM   ·   STILLWATER, OKLAHOMA', 60, 0, SZ - .41, Math.PI); banner('BOONE PICKENS STADIUM   ·   STILLWATER, OKLAHOMA', 60, 0, -SZ + .41, 0); banner('STILLWATER', 30, SX1 - .41, 0, -Math.PI / 2);
  // west end: the back of Gallagher-Iba Arena, brick and stone with a glass band and two video boards
  const GX = -62, GH = 30, GW = 2 * (SZ + LD + 4);
  const gia = canvasTex(2048, Math.round(2048 * GH / GW), (g, w, h) => {
    const k = w / GW; g.fillStyle = '#9a4b2c'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) for (let x = (y / 6 % 2) * 7; x < w; x += 14) { g.fillStyle = `rgba(0,0,0,${.05 + Math.random() * .06})`; g.fillRect(x, y, 13, 1); }
    g.fillStyle = '#d6c7a6'; g.fillRect(0, h - 4 * k, w, 1.2 * k); g.fillRect(0, h - 14 * k, w, 1.4 * k); g.fillRect(0, h - 22.5 * k, w, 7 * k);
    for (const px of [.12, .3, .7, .88]) g.fillRect(px * w - 2 * k, 0, 4 * k, h);
    g.fillStyle = '#1d2b33'; for (let x = .34 * w; x < .66 * w; x += 3.4 * k) g.fillRect(x, h - 21.8 * k, 2.6 * k, 5.6 * k);
    for (let x = .35 * w; x < .65 * w; x += 4 * k) { g.fillRect(x, h - 11.5 * k, 3 * k, 6 * k); }
    g.fillStyle = '#e8e2d2'; g.beginPath(); g.arc(.21 * w, h - 26.5 * k, 1.3 * k, 0, 7); g.arc(.79 * w, h - 26.5 * k, 1.3 * k, 0, 7); g.fill();
    g.fillStyle = '#F2F0E7'; g.font = `700 ${1.6 * k}px Oswald, sans-serif`; g.textAlign = 'center'; g.fillText('GALLAGHER-IBA ARENA', w / 2, h - 13.2 * k);
  });
  A.box(8, GH, GW, M({ map: gia, roughness: .85 }), GX - 4, 0, 0, { map: { kind: 'building', label: 'Gallagher-Iba Arena (back)' } });
  A.box(9, 2.5, GW + 1, M({ color: '#2d5a43', roughness: .7 }), GX - 4.5, GH, 0, { collide: false }); // green roof edge
  const vb = (z) => { const fr = new THREE.Mesh(new THREE.BoxGeometry(.4, 7, 13), MAT.black); fr.position.set(GX + .2, 12, z); A.add(fr);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), M({ map: signTex('STILLWATER', { bg: '#c2410c', fg: '#F2F0E7', w: 1024, h: 512, font: 'italic 700 170px Oswald, sans-serif' }), emissive: '#ffffff', emissiveIntensity: .5 })); sc.position.set(GX + .42, 12, z); sc.rotation.y = Math.PI / 2; A.add(sc); };
  vb(-30); vb(30);
  // light towers and the flag
  for (const [x, z] of [[SX0 + 8, SZ + LD + UD + 8], [SX0 + 8, -SZ - LD - UD - 8], [SX1 + LD + 2, SZ + LD + 2], [SX1 + LD + 2, -SZ - LD - 2]]) {
    A.box(1.2, 48, 1.2, MAT.metal, x, 0, z, { collide: false });
    const bank = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 9), MAT.lightPanel); bank.position.set(x, 50, z); bank.lookAt(0, 0, 0); A.add(bank);
  }
  const flag = canvasTex(380, 200, (g, w, h) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f2f0e7' : '#b22234'; g.fillRect(0, i * h / 13, w, h / 13 + 1); } g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, w * .4, h * 7 / 13); g.fillStyle = '#fff'; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) g.fillRect(8 + c * 24, 8 + r * 20, 4, 4); });
  A.box(.3, 34, .3, MAT.metal, SX1 + LD - 2, 0, SZ + 4, { collide: false });
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.7), M({ map: flag, side: THREE.DoubleSide })); fm.position.set(SX1 + LD - 2 - 3.6, 32, SZ + 4); A.add(fm);
  // doors: to the outside (south sideline), and into GIA through the west building
  const portal = (x, z, ry, title, w = 3.4, h = 2.8) => { const g2 = new THREE.Group(); const f = new THREE.Mesh(new THREE.BoxGeometry(w + .3, h + .2, .08), MAT.black); f.position.y = (h + .2) / 2; g2.add(f);
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M({ color: '#2b3136', metalness: .5, roughness: .4 })); leaf.position.set(0, h / 2, .05); g2.add(leaf);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(w + 1.4, .5), M({ map: signTex(title, { bg: '#141619', fg: '#C8A665', w: 1024, h: 150, font: '700 88px Oswald, sans-serif' }) })); sg.position.set(0, h + .55, .06); g2.add(sg);
    g2.position.set(x, 0, z); g2.rotation.y = ry; A.add(g2); };
  const WALLS = { S: { ry: Math.PI, at: (p) => [p, SZ], into: (p, d) => [p, SZ - d], yaw: Math.PI }, N: { ry: 0, at: (p) => [p, -SZ], into: (p, d) => [p, -SZ + d], yaw: 0 }, E: { ry: -Math.PI / 2, at: (p) => [SX1, p], into: (p, d) => [SX1 - d, p], yaw: -Math.PI / 2 } };
  const STREET = { E: 'KNOBLOCK STREET', N: 'NORTH PLAZA', W: 'WEST LOT' };
  for (const gt of STADIUM_GATES) {
    const wl = WALLS[gt.inside[1]], [wx, wz] = wl.at(gt.inside[0]), [dx, dz] = wl.into(gt.inside[0], 1.3), [sx, sz] = wl.into(gt.inside[0], 2.6);
    const horiz = gt.inside[1] !== 'E';
    A.box(horiz ? 8 : .45, 3.4, horiz ? .45 : 8, wallMat, horiz ? wx : wx - .2, 0, horiz ? (wz > 0 ? wz - .2 : wz + .2) : wz);
    const [px, pz] = wl.into(gt.inside[0], .45); portal(px, pz, wl.ry, `GATE ${gt.n} · ${STREET[gt.outside[0]]}`);
    A.door(dx, dz, `Go outside (gate ${gt.n})`, 'outside', 'gate' + gt.n);
    A.spawns['gate' + gt.n] = { ...A.world(sx, sz), yaw: wl.yaw, place: 'Boone Pickens Stadium' };
  }
  A.spawns.fromStreet = A.spawns.gate1;
  // three doors at the base of the GIA building lead into the arena's concourse
  for (const [z, key] of [[0, ''], [-20, 'W'], [20, 'E']]) {
    portal(GX + .05, z, Math.PI / 2, z ? 'GALLAGHER-IBA ARENA' : 'GALLAGHER-IBA ARENA · MAIN', 4, 3.2);
    A.door(GX + .9, z, 'Go into Gallagher-Iba Arena', 'arena', 'fromStadium' + key);
    A.spawns['fromArena' + key] = { ...A.world(GX + 2.6, z), yaw: Math.PI / 2, place: 'Boone Pickens Stadium' };
  }
  A.bounds = { minX: A.offset.x + GX + .5, maxX: A.offset.x + SX1 - .5, minZ: A.offset.z - SZ + .5, maxZ: A.offset.z + SZ - .5 }; // world coordinates
  A.map.labels.push({ x: 0, z: SZ + 10, text: 'South stands' }, { x: 0, z: -SZ - 10, text: 'North stands' }, { x: GX - 4, z: 0, text: 'GIA' });
  A.lightPreset = 'outside';
  return A;
}

/* ======================================================================
   STORY SETS AND CAMPUS INTERIORS (missions M01-M03)
   - sets: the places in Bailey's childhood and the montages, used by cutscenes
     (the rec room table is also played on in the pool tutorial)
   - library (Edmon Low), dorm (University Commons), lecture hall (Classroom Building)
   ====================================================================== */
export function makeCar(color = '#3a5f8a') {
  const g = new THREE.Group(), body = M({ color, roughness: .35, metalness: .4 }), dark = M({ color: '#111418', roughness: .4 }), glass = M({ color: '#24323a', roughness: .1, metalness: .6 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(4.3, .75, 1.8), body); b.position.y = .65; b.castShadow = true; g.add(b);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, .65, 1.65), glass); cab.position.set(-.2, 1.33, 0); g.add(cab);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, .08, 1.6), body); roof.position.set(-.2, 1.68, 0); g.add(roof);
  for (const [x, z] of [[1.35, .9], [-1.35, .9], [1.35, -.9], [-1.35, -.9]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .25, 16), dark); w.rotation.x = Math.PI / 2; w.position.set(x, .34, z); g.add(w); }
  for (const z of [.6, -.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.05, .14, .3), MAT.lampGlow); l.position.set(2.16, .75, z); g.add(l); }
  return g;
}
function makeKid(A, look, x, z, yaw, pose = null, y = 0) {
  const p = makePerson({ height: 1.25, ...look }); p.root.position.set(x, y, z); p.root.rotation.y = yaw; p.pose = pose; A.add(p.root); A.actors.push(p); return p;
}
function propPerson(A, look, x, z, yaw, pose = null, y = 0) { const p = makePerson(look); p.root.position.set(x, y, z); p.root.rotation.y = yaw; p.pose = pose; A.add(p.root); A.actors.push(p); return p; }
const KIDS = [
  { skin: 'light', hair: 'blonde', hairStyle: 'long', shirt: 'red', pants: 'denim' }, { skin: 'brown', hair: 'black', hairStyle: 'curly', shirt: 'yellow', pants: 'navy' },
  { skin: 'darkBrown', hair: 'black', hairStyle: 'buzz', shirt: 'green', pants: 'khaki' }, { skin: 'light', hair: 'brown', hairStyle: 'short', shirt: 'blue', pants: 'denim' },
  { skin: 'tan', hair: 'darkBrown', hairStyle: 'earLength', shirt: 'purple', pants: 'navy' }, { skin: 'fair', hair: 'auburn', hairStyle: 'long', shirt: 'teal', pants: 'denim' },
  { skin: 'medium', hair: 'black', hairStyle: 'short', shirt: 'orange', pants: 'khaki' }, { skin: 'light', hair: 'brown', hairStyle: 'shaggy', shirt: 'gray', pants: 'navy' },
];
export const KID_BAILEY = { skin: 'medium', hair: 'black', hairStyle: 'sideswept', shirt: 'cream', pants: 'navy', shoes: 'cream', height: 1.25 };

function buildSets() {
  const A = new Area('sets', 'Memories', { x: 7000, z: 0 });
  A.spawns = {}; A.actors = []; A.sets = {};
  const floor = (w, d, mat, x, z) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); f.rotation.x = -Math.PI / 2; f.position.set(x, 0, z); f.receiveShadow = true; A.add(f); };
  const light = (x, y, z, i = 14, d = 12, c = '#ffe6c4') => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); A.add(l); A.lights.push(l); };
  const wallMat = (c) => M({ color: c, roughness: .9 });
  const box = (w, h, d, mat, x, y, z) => A.box(w, h, d, mat, x, y, z, { collide: false, solid: false });

  /* --- elementary classroom (0,0) --- */
  { const o = 0; floor(12, 10, M({ map: tex('tile', 6, 5), roughness: .5 }), o, 0);
    box(12, 3.2, .2, wallMat('#e8dcc0'), o, 0, -5); box(.2, 3.2, 10, wallMat('#e8dcc0'), o - 6, 0, 0); box(.2, 3.2, 10, wallMat('#dfd2b4'), o + 6, 0, 0); box(12, 3.2, .2, wallMat('#e8dcc0'), o, 0, 5);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.6), M({ map: canvasTex(1024, 280, (g, w, h) => { g.fillStyle = '#2f4a3a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6b45'; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#f2f0e7'; g.font = '600 64px "Comic Sans MS", Inter, sans-serif'; g.textAlign = 'center'; g.fillText('What do you want to be?', w / 2, 120); g.font = '400 40px Inter, sans-serif'; g.fillText('astronaut  ·  vet  ·  firefighter  ·  ?', w / 2, 210); }) }));
    board.position.set(o, 1.7, -4.88); A.add(board);
    box(1.6, .75, .8, MAT.counter, o + 3.5, 0, -3.2); // teacher's desk
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const x = o - 3.6 + c * 2.4, z = -1 + r * 1.8; box(.9, .6, .6, M({ color: '#c8a26b' }), x, 0, z); box(.42, .38, .42, M({ color: '#2d5fb5' }), x, 0, z + .55); }
    windows(A, o - 5, o + 5, 1.1, 2.6, 5, 3, 1, MAT.warmGlass, -.12);
    light(o, 2.9, 0, 16, 14);
    A.sets.class = { o, desks: (r, c) => [o - 3.6 + c * 2.4, -1 + r * 1.8 + .55] };
  }
  /* --- playground (60,0) --- */
  { const o = 60; floor(30, 24, MAT.grass, o, 0); floor(12, 10, MAT.asphalt, o + 4, 0);
    box(30, 4, .4, M({ map: tex('brick', 7, 1) }), o, 0, -10); windows(A, o - 12, o + 12, 1.4, 3.4, -9.78, 8, 1, MAT.glass);
    box(.15, 3, .15, MAT.metal, o + 9.5, 0, 0); box(.1, .8, 1.1, M({ color: '#f2f0e7' }), o + 9.4, 2.6, 0);
    for (const x of [o + 7, o + 10]) { box(.12, 2.4, .12, MAT.metal, x, 0, -6); box(.12, 2.4, .12, MAT.metal, x, 0, -4); } box(3.2, .12, .12, MAT.metal, o + 8.5, 2.4, -6); box(3.2, .12, .12, MAT.metal, o + 8.5, 2.4, -4);
    tree(A, o - 12, 6, 1.1); tree(A, o + 13, 7, 1);
    A.sets.playground = { o };
  }
  /* --- bedroom (120,0) --- */
  { const o = 120; floor(5, 5, M({ map: tex('wood', 3, 3) }), o, 0); box(5, 2.8, .1, wallMat('#7fa3b8'), o, 0, -2.5); box(.1, 2.8, 5, wallMat('#7fa3b8'), o - 2.5, 0, 0); box(.1, 2.8, 5, wallMat('#7fa3b8'), o + 2.5, 0, 0);
    box(2, .5, 1, M({ color: '#3a5f8a' }), o - 1.4, 0, -1.9); box(1.2, .75, .6, MAT.counter, o + 1.5, 0, -2.1); box(.5, .45, .5, M({ color: '#444' }), o + 1.5, 0, -1.5);
    for (let i = 0; i < 4; i++) box(1, .04, .3, MAT.counter, o + 1.6, 1.2 + i * .35, -2.4);
    const post = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.2), M({ map: signTex('HOOPS', { bg: '#e0541f', fg: '#141619', w: 256, h: 340, font: '700 80px Oswald, sans-serif' }) })); post.position.set(o - .4, 1.8, -2.44); A.add(post);
    const model = new THREE.Mesh(new THREE.BoxGeometry(.3, .12, .2), M({ color: '#c8342b' })); model.position.set(o + 1.4, .82, -2.1); A.add(model);
    light(o + 1.2, 1.4, -1.6, 6, 5, '#ffd9a0');
    A.sets.bedroom = { o };
  }
  /* --- driveway hoop at sunset (180,0) --- */
  { const o = 180; floor(40, 30, MAT.grass, o, 0); floor(5, 14, M({ map: tex('concrete', 2, 5) }), o, -1);
    box(14, 5, 8, M({ color: '#d8c8a8' }), o - 4, 0, -12); box(5.5, 3.2, .1, M({ color: '#ece4d2' }), o, 0, -7.95); box(15, .6, 9, M({ color: '#5a4230' }), o - 4, 5, -12);
    box(.14, 3.2, .14, MAT.metal, o, 0, -7.6); box(1.2, .8, .06, M({ color: '#f2f0e7' }), o, 2.95, -7.5);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.23, .018, 8, 20), M({ color: '#e0662a' })); rim.rotation.x = Math.PI / 2; rim.position.set(o, 3.05, -7.2); A.add(rim);
    tree(A, o + 10, -6, 1.2); tree(A, o - 14, 4, 1.1);
    A.sets.driveway = { o, rim: [o, 3.05, -7.2] };
  }
  /* --- school hallway (240,0) --- */
  { const o = 240; floor(4, 24, M({ map: tex('tile', 2, 12), roughness: .4 }), o, 0); box(.2, 3, 24, wallMat('#e2dccb'), o - 2, 0, 0); box(.2, 3, 24, wallMat('#e2dccb'), o + 2, 0, 0);
    for (let z = -11; z <= 11; z += .6) { box(.35, 1.8, .55, M({ color: z % 1.2 ? '#2d5fb5' : '#2a55a3', roughness: .5, metalness: .3 }), o - 1.75, 0, z); }
    for (let z = -10; z <= 10; z += 4) light(o, 2.8, z, 7, 6, '#f4f6ff');
    A.sets.hallway = { o };
  }
  /* --- kitchen table at night (300,0) --- */
  { const o = 300; floor(6, 6, M({ map: tex('wood', 3, 3) }), o, 0); box(6, 2.8, .1, wallMat('#c9b48a'), o, 0, -3); box(.1, 2.8, 6, wallMat('#c9b48a'), o - 3, 0, 0);
    box(1.6, .75, 1, MAT.counter, o, 0, -.5); box(.45, .45, .45, MAT.counter, o, 0, .3);
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(.35, .3, 16, 1, true), M({ color: '#e8d5a0', side: THREE.DoubleSide, emissive: '#ffcf8a', emissiveIntensity: .6 })); lampShade.position.set(o, 2.1, -.5); A.add(lampShade);
    for (let i = 0; i < 3; i++) { const bk = new THREE.Mesh(new THREE.BoxGeometry(.25, .04, .32), M({ color: ['#c8342b', '#2d5fb5', '#e7c04a'][i] })); bk.position.set(o - .4 + i * .02, .77 + i * .04, -.5); A.add(bk); }
    light(o, 1.9, -.5, 8, 6, '#ffcf8a');
    A.sets.kitchen = { o };
  }
  /* --- rec center pool room (360,0): played on in the tutorial --- */
  { const o = 360; floor(12, 10, M({ map: tex('darkWood', 4, 4), roughness: .6 }), o, 0);
    box(12, 3.2, .2, wallMat('#4a3d33'), o, 0, -5); box(.2, 3.2, 10, wallMat('#4a3d33'), o - 6, 0, 0); box(.2, 3.2, 10, wallMat('#4a3d33'), o + 6, 0, 0); box(12, 3.2, .2, wallMat('#4a3d33'), o, 0, 5);
    const t = makeTable(); t.position.set(o, 0, 0); A.add(t);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(.25, .55, .3, 16, 1, true), M({ color: '#234A3A', side: THREE.DoubleSide })); shade.position.set(o, 2.2, 0); A.add(shade);
    light(o, 2.05, 0, 9, 7, '#ffe2b0'); light(o - 4, 2.8, 3, 4, 8);
    sign(A, 'REC CENTER', 3, .5, o, 2.5, -4.88, 0, { bg: '#1B282E', fg: '#C8A665', w: 768, h: 128, font: '700 80px Oswald, sans-serif' });
    A.sets.rec = { o, table: new THREE.Vector3(o, 0, 0) };
  }
  /* --- graduation gym (420,0) --- */
  { const o = 420; floor(30, 24, M({ map: tex('wood', 6, 6), roughness: .45 }), o, 0);
    box(30, 9, .3, wallMat('#5a6b78'), o, 0, -12); box(.3, 9, 24, wallMat('#5a6b78'), o - 15, 0, 0); box(.3, 9, 24, wallMat('#5a6b78'), o + 15, 0, 0); box(30, 9, .3, wallMat('#5a6b78'), o, 0, 12);
    box(14, .9, 4, M({ color: '#2a3a46' }), o, 0, -9); box(.6, 1.2, .5, MAT.counter, o + 2, .9, -8.2);
    sign(A, 'CONGRATULATIONS, GRADUATES', 12, 1.2, o, 5.2, -11.8, 0, { bg: '#1d3b6b', fg: '#f2f0e7', w: 2048, h: 200, font: '700 120px Oswald, sans-serif' });
    for (let r = 0; r < 5; r++) for (let c = 0; c < 10; c++) box(.5, .45, .5, M({ color: '#3a4046' }), o - 6.75 + c * 1.5, 0, -3 + r * 1.6);
    light(o, 8, -4, 30, 24, '#f4f6ff'); light(o, 8, 5, 20, 24, '#f4f6ff');
    A.sets.grad = { o };
  }
  /* --- highway to Stillwater (500..900, 0) --- */
  { const o = 700; floor(420, 120, M({ color: '#7d8a4a', roughness: 1 }), o, 0); floor(420, 8, MAT.asphalt, o, 0);
    for (let x = 500; x < 900; x += 8) { const s = new THREE.Mesh(new THREE.PlaneGeometry(3, .15), MAT.yellow); s.rotation.x = -Math.PI / 2; s.position.set(x, .02, 0); A.add(s); }
    for (let x = 500; x < 900; x += 6) { box(.1, 1, .1, M({ color: '#6a5136' }), x, 0, 6); box(.1, 1, .1, M({ color: '#6a5136' }), x, 0, -6); }
    for (let x = 510; x < 900; x += 37) tree(A, x, 14 + (x % 5), 1.1);
    box(.15, 2.6, .15, MAT.metal, 820, 0, 5); const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.4), M({ map: canvasTex(512, 224, (g, w, h) => { g.fillStyle = '#1f6b3a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2f0e7'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#f2f0e7'; g.font = '700 64px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('STILLWATER', w / 2, 100); g.font = '600 52px Inter, sans-serif'; g.fillText('12', w / 2, 175); }) })); sg.position.set(820, 2.6, 5.1); sg.rotation.y = Math.PI; A.add(sg);
    const car = makeCar('#3a5f8a'); car.position.set(560, 0, -1.8); A.add(car);
    A.sets.road = { car };
  }
  /* --- film room at night (1000,0) --- */
  { const o = 1000; floor(8, 7, M({ color: '#2a2d31', roughness: .9 }), o, 0); box(8, 3, .2, wallMat('#1b2126'), o, 0, -3.5); box(.2, 3, 7, wallMat('#1b2126'), o - 4, 0, 0); box(.2, 3, 7, wallMat('#1b2126'), o + 4, 0, 0);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.4), M({ map: canvasTex(640, 340, (g, w, h) => { g.fillStyle = '#2f6b3f'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8b57a'; g.fillRect(60, 40, w - 120, h - 80); g.strokeStyle = '#f2f0e7'; g.lineWidth = 4; g.strokeRect(60, 40, w - 120, h - 80); g.fillStyle = '#c8342b'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(160 + i * 70, 120 + (i % 2) * 60, 10, 0, 7); g.fill(); } g.fillStyle = '#2d5fb5'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(190 + i * 66, 200 - (i % 2) * 50, 10, 0, 7); g.fill(); } g.fillStyle = '#f2f0e7'; g.font = '600 22px Inter, sans-serif'; g.fillText('2ND HALF  08:41', 70, 30); }), emissive: '#ffffff', emissiveMap: null, emissiveIntensity: .0 }));
    scr.material.emissiveMap = scr.material.map; scr.material.emissiveIntensity = .9; scr.position.set(o, 1.6, -3.38); A.add(scr);
    box(4, .75, 1, MAT.counter, o, 0, -.6); for (const x of [-1, 1]) { const lap = new THREE.Mesh(new THREE.BoxGeometry(.4, .25, .02), M({ color: '#9fb7c2', emissive: '#9fd3f0', emissiveIntensity: .5 })); lap.position.set(o + x, .92, -.8); lap.rotation.x = -.3; A.add(lap); }
    const clock = new THREE.Mesh(new THREE.PlaneGeometry(1, .4), M({ map: signTex('1:12 AM', { bg: '#101214', fg: '#ff5a4a', w: 256, h: 100, font: '700 70px Oswald, sans-serif' }), emissive: '#ff4030', emissiveIntensity: .4 })); clock.position.set(o - 3.88, 2.3, -1); clock.rotation.y = Math.PI / 2; A.add(clock);
    light(o, 1.5, -2.5, 6, 6, '#9fd3f0');
    A.sets.film = { o };
  }
  /* --- team bus at night (1060,0) --- */
  { const o = 1060; floor(3, 12, M({ color: '#30353b' }), o, 0); box(.1, 2.4, 12, M({ color: '#3a4046' }), o - 1.5, 0, 0); box(.1, 2.4, 12, M({ color: '#3a4046' }), o + 1.5, 0, 0); box(3, .1, 12, M({ color: '#262b30' }), o, 2.4, 0);
    for (let z = -5; z <= 5; z += 1.1) for (const sx of [-1, 1]) { box(.9, .5, .55, M({ color: '#1d3b6b' }), o + sx * .95, 0, z); box(.9, .8, .12, M({ color: '#1d3b6b' }), o + sx * .95, .5, z + .26); }
    for (let z = -5; z <= 5; z += 1.1) for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(.9, .6), M({ color: '#0b1220', emissive: '#1a2a55', emissiveIntensity: .4 })); w.position.set(o + sx * 1.44, 1.45, z); w.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2; A.add(w); }
    light(o, 2.2, 0, 4, 10, '#c9d6ff');
    A.sets.bus = { o };
  }
  /* --- away gym on a road trip (1120..1137, 0): a fictional opponent's court --- */
  { const o = 1124; floor(28, 20, M({ map: tex('wood', 6, 5), roughness: .45 }), o, 0);
    const navy = wallMat('#203a5c'), white = wallMat('#e8e6df');
    box(28, 10, .3, navy, o, 0, -10); box(28, 10, .3, navy, o, 0, 10); box(.3, 10, 20, white, o - 14, 0, 0); box(.3, 10, 20, navy, o + 14, 0, 0);
    const line = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M({ color: '#f2f0e7' })); m.rotation.x = -Math.PI / 2; m.position.set(x, .012, z); A.add(m); };
    const key = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.9), M({ color: '#2d5f9a', roughness: .5 })); key.rotation.x = -Math.PI / 2; key.position.set(1130.6, .008, 0); A.add(key);
    line(.08, 15, 1133.5, 0); line(.08, 4.9, 1127.7, 0); line(5.8, .08, 1130.6, 2.45); line(5.8, .08, 1130.6, -2.45); line(.08, 15, o - 2, 0);
    for (let r = 0; r < 7; r++) { box(26, .45, .9, M({ color: r % 2 ? '#2a4c78' : '#203a5c' }), o, r * .45, -6.4 - r * .9); }
    const fan = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.17, .35, 3, 8), M({ roughness: .8 }), 150), dm = new THREE.Object3D(), col = new THREE.Color(); let i = 0;
    for (let r = 0; r < 6; r++) for (let x = -12; x <= 12 && i < 150; x += 1) { if ((x * 7 + r * 3) % 5 === 0) continue; dm.position.set(o + x + (r % 2) * .4, r * .45 + .45 + .5, -6.5 - r * .9); dm.updateMatrix(); fan.setMatrixAt(i, dm.matrix); fan.setColorAt(i, col.set(['#2d5f9a', '#f2f0e7', '#203a5c', '#c9c4b8'][(x + r * 2 + 8) % 4])); i++; }
    fan.count = i; A.add(fan);
    box(.14, 3.9, .14, MAT.metal, 1133.4, 0, 0); box(1.1, .1, .1, MAT.metal, 1132.85, 3.4, 0); box(.06, 1.05, 1.8, M({ color: '#f2f0e7' }), 1132.3, 2.75, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.23, .018, 8, 20), M({ color: '#e0662a' })); rim.rotation.x = Math.PI / 2; rim.position.set(1131.75, 3.05, 0); A.add(rim);
    sign(A, 'WELCOME TO THE NEST · HOME OF THE RIVERHAWKS', 16, 1.3, o, 5.6, -9.8, 0, { bg: '#203a5c', fg: '#f2f0e7', w: 2048, h: 168, font: '700 104px Oswald, sans-serif' });
    sign(A, 'VISITORS', 4, .8, o - 4, 1.6, 9.8, Math.PI, { bg: '#f2f0e7', fg: '#203a5c', w: 512, h: 104, font: '700 80px Oswald, sans-serif' });
    for (let k = 0; k < 6; k++) box(.5, .45, .5, M({ color: '#3a4046' }), o - 6 + k * .8, 0, 7.6);
    light(o, 8, -3, 30, 26, '#f4f6ff'); light(o + 8, 7, 2, 20, 20, '#f4f6ff');
    A.sets.away = { o, rim: [1131.75, 3.05, 0] };
  }
  A.lightPreset = 'shop';
  return A;
}

/* --- Edmon Low Library interior --- */
function buildLibrary() {
  const A = new Area('library', 'Edmon Low Library', { x: 8000, z: 0 });
  A.spawns = {}; A.surface = 'tile';
  A.room(-16, 16, 0, 34, 6, { floor: M({ map: tex('tile', 8, 9), roughness: .35 }), wall: M({ map: tex('plaster', 6, 2) }), doorX: 0, doorW: 2 });
  // circulation desk near the entrance
  A.box(7, 1.1, 1, MAT.counter, 0, 0, 26.5, { map: { kind: 'prop' } }); A.box(7.1, .06, 1.1, MAT.brass, 0, 1.1, 26.5, { collide: false });
  sign(A, 'CIRCULATION', 4, .6, 0, 3.4, 25.9, Math.PI, { bg: '#1B282E', fg: '#C8A665', w: 1024, h: 150, font: '700 92px Oswald, sans-serif' });
  // reading room: long tables with green lamps
  for (const x of [-8, 8]) for (let z = 14; z <= 21; z += 3.5) {
    A.box(5, .76, 1.4, MAT.rail, x, 0, z);
    for (const lx of [-1.5, 0, 1.5]) { const sh = new THREE.Mesh(new THREE.CylinderGeometry(.08, .18, .16, 12), M({ color: '#2f7a4a', emissive: '#1f5a34', emissiveIntensity: .4 })); sh.position.set(x + lx, 1.08, z); A.add(sh); }
    // chairs are added in detail.js
  }
  A.map.labels.push({ x: 0, z: 17, text: 'Reading room' });
  // stacks: rows of tall shelves full of books
  const books = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#3a2a1c'; g.fillRect(0, 0, w, h); const cols = ['#7a2430', '#2d5fb5', '#2f8f4e', '#c8a665', '#6a3d9a', '#d0652b', '#1d3b30', '#8a6d3b'];
    for (let sh = 0; sh < 4; sh++) { let x = 0; while (x < w) { const bw = 10 + Math.random() * 14, bh = 90 + Math.random() * 30; g.fillStyle = cols[Math.floor(Math.random() * cols.length)]; g.fillRect(x, sh * 128 + 128 - bh, bw - 1, bh); x += bw; } g.fillStyle = '#2a1e14'; g.fillRect(0, sh * 128 + 122, w, 6); } });
  for (let r = 0; r < 5; r++) for (const sx of [-1, 1]) {
    const m = M({ map: books.clone(), roughness: .8 }); m.map.repeat.set(3, 1); m.map.needsUpdate = true;
    A.box(8, 2.6, .7, m, sx * 8.5, 0, 2.5 + r * 2);
  }
  A.map.labels.push({ x: 0, z: 6, text: 'Stacks' });
  // stairs and elevator along the east wall
  for (let i = 0; i < 8; i++) A.box(2, .18 * (i + 1), .35, M({ color: '#b9b2a6' }), 14.6, 0, 22 - i * .35, { collide: false });
  const el = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), M({ color: '#9aa3a8', metalness: .8, roughness: .3 })); el.position.set(15.95, 1.2, 28); el.rotation.y = -Math.PI / 2; A.add(el);
  sign(A, 'ELEVATOR', 1.6, .3, 15.94, 2.7, 28, -Math.PI / 2, { bg: '#141619', fg: '#F2F0E7', w: 512, h: 96, font: '700 60px Oswald, sans-serif' });
  windows(A, -15, 15, 2, 5, 34, 6, 1, MAT.warmGlass, -.12);
  for (let z = 4; z <= 30; z += 6) for (const x of [-8, 0, 8]) { const p = new THREE.Mesh(new THREE.BoxGeometry(2, .05, .6), MAT.lightPanel); p.position.set(x, 5.96, z); A.add(p); }
  A.door(0, 33.2, 'Leave the library', 'outside', 'fromLibrary');
  A.spawns.fromStreet = { ...A.world(0, 31.6), yaw: Math.PI };
  A.lightPreset = 'shop';
  return A;
}

/* --- University Commons (dorm) interior --- */
function buildDorm() {
  const A = new Area('dorm', 'University Commons', { x: 9000, z: 0 });
  A.spawns = {}; A.surface = 'tile';
  A.room(-12, 12, 0, 30, 3.2, { floor: M({ map: tex('tile', 6, 8), roughness: .45 }), wall: M({ map: tex('plaster', 5, 1) }), doorX: 0, doorW: 1.8 });
  // front desk
  A.box(3.4, 1.05, .8, MAT.counter, 5, 0, 24); A.box(3.5, .05, .9, MAT.brass, 5, 1.05, 24, { collide: false });
  sign(A, 'UNIVERSITY COMMONS', 5, .6, 5, 2.4, 20.6, Math.PI, { bg: '#1B282E', fg: '#F2F0E7', w: 1024, h: 120, font: '700 76px Oswald, sans-serif' });
  A.box(5, 2.6, .15, M({ map: tex('plaster', 2, 1) }), 5, 0, 20.5, { collide: false, solid: false }); // wall behind the desk
  // common room: couches and a TV
  A.box(3, .5, 1, M({ color: '#3a5f8a' }), -8, 0, 22); A.box(3, .9, .25, M({ color: '#3a5f8a' }), -8, 0, 21.5); A.box(1, .5, 3, M({ color: '#3a5f8a' }), -10.6, 0, 24.5);
  A.box(1.2, .45, .8, MAT.counter, -8, 0, 24.6, { collide: false });
  const tv = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.25), M({ color: '#101214', emissive: '#2a4a6a', emissiveIntensity: .4 })); tv.position.set(-8, 1.6, 29.85); tv.rotation.y = Math.PI; A.add(tv);
  A.map.labels.push({ x: -8, z: 25, text: 'Common room' });
  // laundry
  for (let i = 0; i < 3; i++) { A.box(.8, .9, .7, M({ color: '#e8eaec', roughness: .3 }), 11.4, 0, 12 + i * .9); const d = new THREE.Mesh(new THREE.CircleGeometry(.24, 16), M({ color: '#3a4046' })); d.position.set(11, .5, 12 + i * .9); d.rotation.y = -Math.PI / 2; A.add(d); }
  sign(A, 'LAUNDRY', 1.6, .3, 11.9, 2.1, 12.9, -Math.PI / 2, { bg: '#141619', fg: '#F2F0E7', w: 512, h: 96, font: '700 60px Oswald, sans-serif' });
  // corridor of rooms with numbered doors; room 214 is Bailey's and has an open doorway
  const wallM = M({ map: tex('plaster', 3, 1) });
  A.box(.2, 3.2, 14, wallM, -2.5, 0, 9); // west corridor wall
  A.box(.2, 3.2, 4, wallM, 2.5, 0, 14); A.box(.2, 3.2, 6.2, wallM, 2.5, 0, 3.1); // east wall with a gap at z 6.2-12 for room 214's doorway (one door wide)
  A.box(.2, 3.2, 4.8, wallM, 2.5, 0, 9.6); // the gap from z 6.2 to 7.2 is the doorway into 214
  const doorPlane = (x, z, ry, num) => { const d = new THREE.Mesh(new THREE.PlaneGeometry(.95, 2.1), M({ color: '#6b4a2b', roughness: .6 })); d.position.set(x, 1.05, z); d.rotation.y = ry; A.add(d); sign(A, String(num), .35, .18, x + Math.sin(ry) * .01, 2.25, z + Math.cos(ry) * .01, ry, { bg: '#C8A665', fg: '#141619', w: 128, h: 64, font: '700 44px Oswald, sans-serif' }); };
  for (let i = 0; i < 4; i++) doorPlane(-2.38, 3 + i * 3.2, Math.PI / 2, 201 + i * 2);
  doorPlane(2.38, 2, -Math.PI / 2, 210); doorPlane(2.38, 14.5, -Math.PI / 2, 218);
  // room 214
  A.box(6.5, 3.2, .2, wallM, 5.75, 0, 4.4); A.box(6.5, 3.2, .2, wallM, 5.75, 0, 11.4); A.box(.2, 3.2, 7, wallM, 9, 0, 7.9);
  // the doorway opens between z 6.2 and 7.4 on the corridor wall
  A.box(3, .5, 1.2, M({ color: '#3a5f8a' }), 7.2, 0, 10.5); A.box(1.2, .75, .6, MAT.counter, 8.3, 0, 5.2); A.box(.45, .45, .45, M({ color: '#444' }), 7.7, 0, 5.7, { collide: false });
  const lamp2 = new THREE.PointLight('#ffd9a0', 5, 6, 1.6); lamp2.position.set(8.2, 1.4, 5.3); A.add(lamp2); A.lights.push(lamp2);
  sign(A, '214', .4, .2, 2.38, 2.45, 6.7, -Math.PI / 2, { bg: '#C8A665', fg: '#141619', w: 128, h: 64, font: '700 44px Oswald, sans-serif' });
  A.spots.room214 = A.world(6, 8);
  A.map.rects.push({ x: 2.5, z: 4.4, w: 6.5, d: 7, kind: 'floor', label: 'Room 214' }); A.map.labels.push({ x: 5.8, z: 8, text: '214' });
  for (let z = 3; z <= 27; z += 6) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, .05, .5), MAT.lightPanel); p.position.set(0, 3.17, z); A.add(p); }
  A.door(0, 29.2, 'Leave University Commons', 'outside', 'fromDorm');
  A.spawns.fromStreet = { ...A.world(0, 27.6), yaw: Math.PI };
  A.lightPreset = 'shop';
  return A;
}

/* --- Classroom Building lecture hall --- */
function buildLecture() {
  const A = new Area('lecture', 'Classroom Building', { x: 10000, z: 0 });
  A.spawns = {}; A.surface = 'tile';
  A.room(-10, 10, 0, 18, 5, { floor: M({ color: '#5a4636', roughness: .7 }), wall: M({ map: tex('plaster', 4, 2) }), doorX: 0, doorW: 1.8 });
  // tiered rows rising toward the back, a centre aisle
  for (let r = 0; r < 6; r++) {
    const z = 6 + r * 1.6, h = r * .3;
    for (const sx of [-1, 1]) { A.box(7.2, h + .02, 1.6, M({ color: '#6a5442' }), sx * 5.4, 0, z, { cast: false }); A.box(7, .08, .5, MAT.counter, sx * 5.4, h + .74, z - .45, { collide: false }); A.box(7, .74, .06, MAT.counter, sx * 5.4, h, z - .2, { collide: false }); }
    A.box(3.6, h + .02, 1.6, M({ color: '#6a5442' }), 0, 0, z, { cast: false, collide: false });
  }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.6), M({ map: canvasTex(1024, 300, (g, w, h) => { g.fillStyle = '#f4f6f4'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a3a46'; g.font = '600 46px Inter, sans-serif'; g.fillText('Intro to Business · Week 9', 40, 70); g.font = '400 34px Inter, sans-serif'; ['1. What problem are you solving?', '2. Who are you helping?', '3. What does a good day look like?'].forEach((t, i) => g.fillText(t, 60, 140 + i * 50)); }) }));
  board.position.set(0, 2.4, .12); A.add(board);
  A.box(1, 1.1, .6, MAT.counter, -2.5, 0, 2.6); // podium
  for (let z = 3; z <= 15; z += 6) for (const x of [-5, 5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(2, .05, .6), MAT.lightPanel); p.position.set(x, 4.96, z); A.add(p); }
  A.door(0, 17.2, 'Leave the Classroom Building', 'outside', 'fromLecture');
  A.spawns.fromStreet = { ...A.world(0, 15.8), yaw: Math.PI };
  A.lightPreset = 'shop';
  return A;
}

function buildMart() {
  const A = new Area('mart', 'Corner Mart', { x: 2000, z: 0 });
  A.surface = 'tile';
  A.room(-7, 7, 0, 16, 3.6, { floor: M({ map: tex('tile', 7, 8), roughness: .3 }), wall: M({ map: tex('plaster', 3, 1) }), doorX: 0, doorW: 1.6 });
  // aisles
  const shelfColors = ['#c8342b', '#e6b422', '#2d6cb5', '#3a9d5d', '#e07b2a', '#7d3f98', '#f2f0e7'];
  // shelving: every unit is a dark steel frame with four stocked shelves facing one way.
  // Gondolas are two units back to back with stocked endcaps; more units line both side walls.
  const kinds = [{ geo: new THREE.BoxGeometry(.2, .28, .14), h: .28, w: .2 }, { geo: new THREE.BoxGeometry(.14, .2, .1), h: .2, w: .14 }, { geo: new THREE.CylinderGeometry(.04, .045, .24, 10), h: .24, w: .09 },
    { geo: new THREE.CylinderGeometry(.035, .035, .12, 10), h: .12, w: .075 }, { geo: new THREE.BoxGeometry(.18, .26, .07), h: .26, w: .18 }, { geo: new THREE.BoxGeometry(.24, .34, .08), h: .34, w: .24 }, { geo: new THREE.SphereGeometry(.1, 10, 6), h: .16, w: .2, squash: true }];
  const stock = kinds.map(k => ({ ...k, list: [] }));
  const frameM = M({ color: '#3d4247', roughness: .5, metalness: .4 }), backM = M({ map: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#5b6066'; g.fillRect(0, 0, w, h); g.fillStyle = '#41454a'; for (let y = 4; y < h; y += 8) for (let x = 4; x < w; x += 8) g.fillRect(x, y, 2, 2); }), roughness: .8 }), edgeM = M({ color: '#e6b422' }), tagM = M({ color: '#f2f0e7' });
  function unit(cx, cz, len, nx, nz, { levels = 4, height = 1.9, theme = 0 } = {}) {
    const along = nx !== 0 ? 'z' : 'x', ry = Math.atan2(nx, nz);
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; A.add(g); // local: x runs along the unit, +z faces the aisle
    const back = new THREE.Mesh(new THREE.BoxGeometry(len, height, .04), backM); back.position.set(0, height / 2, -.02); g.add(back);
    const base = new THREE.Mesh(new THREE.BoxGeometry(len, .14, .46), frameM); base.position.set(0, .07, .23); g.add(base);
    for (const sx of [-len / 2, len / 2]) { const up = new THREE.Mesh(new THREE.BoxGeometry(.04, height, .46), frameM); up.position.set(sx, height / 2, .23); g.add(up); }
    for (let lvl = 0; lvl < levels; lvl++) {
      const y = .14 + lvl * ((height - .3) / levels);
      if (lvl) { const b = new THREE.Mesh(new THREE.BoxGeometry(len, .025, .42), frameM); b.position.set(0, y, .23); g.add(b); }
      const e = new THREE.Mesh(new THREE.BoxGeometry(len, .045, .012), edgeM); e.position.set(0, y + .01, .445); g.add(e);
      for (let t = -len / 2 + .2; t < len / 2 - .1; t += .45) { const tag = new THREE.Mesh(new THREE.PlaneGeometry(.08, .035), tagM); tag.position.set(t, y + .012, .452); g.add(tag); }
      // fill the shelf left to right with facings of a few products
      const k = (lvl + theme * 2) % kinds.length; let x = -len / 2 + .05;
      while (x < len / 2 - .08) { const kk = Math.random() < .72 ? k : Math.floor(Math.random() * kinds.length), K = stock[kk];
        if (x + K.w > len / 2 - .04) break;
        const colour = shelfColors[(Math.floor((x + 5) * 1.7) + lvl * 3 + kk + theme) % shelfColors.length];
        if (Math.random() > .06) for (const depth of [.12, .3]) { const v = new THREE.Vector3(x + K.w / 2, y + .013 + K.h / 2, depth).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(new THREE.Vector3(cx, 0, cz)); K.list.push([v.x, v.y, v.z, colour, ry]); }
        x += K.w + .012; }
    }
    // collider for the whole unit
    const d = .48, ox = nx * d / 2, oz = nz * d / 2, hl = len / 2;
    if (along === 'z') A.collider(cx + ox - d / 2, cx + ox + d / 2, cz - hl, cz + hl, height); else A.collider(cx - hl, cx + hl, cz + oz - d / 2, cz + oz + d / 2, height);
    A.solids.push(back);
  }
  const shelves = [[-4.2, 6.5, 'CHIPS & SNACKS'], [0, 6.5, 'CANDY'], [4.2, 6.5, 'ESSENTIALS']];
  shelves.forEach(([x, z, label], i) => {
    unit(x - .02, z, 5.4, -1, 0, { theme: i }); unit(x + .02, z, 5.4, 1, 0, { theme: i + 1 });
    unit(x, z + 2.72, .96, 0, 1, { theme: i + 2, height: 1.5, levels: 3 }); unit(x, z - 2.72, .96, 0, -1, { theme: i + 3, height: 1.5, levels: 3 }); // endcaps
    const hang = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .38), M({ map: canvasTex(384, 96, (g, w, h) => { g.fillStyle = '#b2342b'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff4e0'; g.font = '700 50px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText(label, w / 2, 66); }), side: THREE.DoubleSide }));
    hang.position.set(x, 2.75, z + 1.5); A.add(hang); const wire = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, .65, 4), MAT.black); wire.position.set(x, 3.25, z + 1.5); A.add(wire);
  });
  // wall shelving down both sides
  unit(-6.97, 6.8, 8.4, 1, 0, { theme: 4, height: 2.1, levels: 5 }); unit(6.97, 6.2, 7.2, -1, 0, { theme: 5, height: 2.1, levels: 5 });
  for (const K of stock) { const inst = new THREE.InstancedMesh(K.geo, M({ roughness: .5 }), K.list.length), o = new THREE.Object3D(), col = new THREE.Color();
    K.list.forEach(([x, y, z, c, ry], i) => { o.position.set(x, y, z); o.rotation.set(0, ry + (Math.random() - .5) * .08, 0); o.scale.set(1, K.squash ? .8 : 1, K.squash ? .5 : 1); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); inst.setColorAt(i, col.set(c)); }); A.add(inst); }
  // coffee and hot food by the counter, an ice chest by the door, a floor mat
  { const cs = new THREE.Group(); const top = new THREE.Mesh(new THREE.BoxGeometry(2, .9, .6), M({ color: '#5a3a24', roughness: .6 })); top.position.y = .45; cs.add(top);
    for (let i = 0; i < 3; i++) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(.09, .08, .25, 12), M({ color: '#222', roughness: .3, metalness: .5 })); pot.position.set(-.6 + i * .3, 1.03, 0); cs.add(pot); }
    const warmer = new THREE.Mesh(new THREE.BoxGeometry(.7, .45, .45), M({ color: '#ffcf8a', emissive: '#ff9a3a', emissiveIntensity: .5, transparent: true, opacity: .85 })); warmer.position.set(.55, 1.13, 0); cs.add(warmer);
    for (let i = 0; i < 4; i++) { const hd = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .18, 8), M({ color: '#b8562a' })); hd.rotation.z = Math.PI / 2; hd.position.set(.4 + (i % 2) * .25, 1.0 + Math.floor(i / 2) * .15, 0); cs.add(hd); }
    const cups = new THREE.Mesh(new THREE.CylinderGeometry(.05, .04, .3, 10), M({ color: '#f2f0e7' })); cups.position.set(-.9, 1.05, .1); cs.add(cups);
    const cm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .5), M({ map: canvasTex(280, 100, (g, w, h) => { g.fillStyle = '#141619'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c14e'; g.font = '700 34px Oswald, sans-serif'; g.fillText('COFFEE  $1.25', 14, 42); g.fillStyle = '#f2f0e7'; g.font = '600 26px Inter, sans-serif'; g.fillText('Hot dogs 2 for $3', 14, 82); }) })); cm.position.set(0, 1.9, -.29); cs.add(cm);
    cs.position.set(6.6, 0, 11.3); cs.rotation.y = -Math.PI / 2; A.add(cs); A.collider(6.3, 6.95, 10.3, 12.3, 1.2); }
  { const ice = new THREE.Mesh(new THREE.BoxGeometry(1.4, .9, .8), M({ color: '#e8eef2', roughness: .4 })); ice.position.set(-4.4, .45, 14.9); A.add(ice); const lab = new THREE.Mesh(new THREE.PlaneGeometry(1, .3), M({ map: canvasTex(256, 80, (g, w, h) => { g.fillStyle = '#2d6cb5'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '700 56px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('ICE', w / 2, 62); }) })); lab.position.set(-4.4, .55, 14.49); lab.rotation.y = Math.PI; A.add(lab); A.collider(-5.1, -3.7, 14.5, 15.3, .9); }
  { const mat = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), M({ color: '#2a3134', roughness: 1 })); mat.rotation.x = -Math.PI / 2; mat.position.set(0, .006, 14.8); A.add(mat); }
  // fridges along the back wall
  for (let i = 0; i < 6; i++) { A.box(2, 2.2, .7, MAT.metal, -5 + i * 2, 0, .45, { cast: false }); const g = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.9), MAT.fridge); g.position.set(-5 + i * 2, 1.15, .81); A.add(g); }
  // checkout counter
  A.box(4, 1, .9, MAT.counter, 4.5, 0, 12.4, { map: { kind: 'prop' } });
  A.box(.5, .3, .4, MAT.black, 3.4, 1, 12.4, { collide: false });
  A.box(.5, .45, .3, M({ color: '#e6b422' }), 6, 1, 12.3, { collide: false });
  sign(A, 'CORNER MART', 4, .7, 0, 3, .12, 0, { bg: '#b2342b', fg: '#fff4e0' });
  for (let x = -4; x <= 4; x += 4) for (let z = 3; z <= 13; z += 5) { const p = new THREE.Mesh(new THREE.BoxGeometry(2.2, .06, .5), MAT.lightPanel); p.position.set(x, 3.56, z); A.add(p); }
  A.door(0, 15.2, 'Leave Corner Mart', 'outside', 'fromMart');
  A.spawns = { fromStreet: { ...A.world(0, 13.9), yaw: Math.PI } };
  A.lightPreset = 'shop';
  return A;
}

/* ---------- EIGHT BALL HALL ---------- */
function buildHall() {
  const A = new Area('hall', 'Eight Ball Hall', { x: 3000, z: 0 });
  A.surface = 'wood';
  A.room(-9, 9, 0, 22, 4.2, { floor: M({ map: tex('darkWood', 5, 6), roughness: .55 }), wall: M({ map: tex('greenWall', 4, 1) }), ceiling: M({ color: '#141a1d' }), doorX: 0, doorW: 1.6 });
  A.tables = [];
  [[-4.5, 6], [4.5, 6], [-4.5, 13.5], [4.5, 13.5]].forEach(([x, z], ti) => {
    // a regulation nine-foot table with six pockets
    const g = makeTable();
    // balls on the table for decoration: racked on two tables, scattered on the others (the pool game hides them while it plays)
    const decor = new THREE.Group();
    const rack = rackBalls();
    rack.forEach((b, i) => {
      const m = makeBallMesh(b.n);
      if (ti % 2 === 0) m.position.set(b.x, SURF + BALL_R, -b.y);
      else m.position.set((Math.random() - .5) * 2.2, SURF + BALL_R, (Math.random() - .5) * 1.1);
      m.rotation.set(Math.random() * 6, Math.random() * 6, 0); decor.add(m);
    });
    g.add(decor);
    g.position.set(x, 0, z); A.add(g);
    A.collider(x - 1.43, x + 1.43, z - .8, z + .8, .9);
    A.map.rects.push({ x: x - 1.42, z: z - .8, w: 2.84, d: 1.6, kind: 'pool' });
    // pendant lamp
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(.25, .5, .3, 16, 1, true), M({ color: '#234A3A', side: THREE.DoubleSide, roughness: .5 })); shade.position.set(x, 2.3, z); A.add(shade);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(.45, 16), MAT.lampGlow); bulb.rotation.x = Math.PI / 2; bulb.position.set(x, 2.16, z); A.add(bulb);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, 1.8, 4), MAT.black); cord.position.set(x, 3.3, z); A.add(cord);
    A.tables.push({ x, z, decor });
    const pl = new THREE.PointLight('#ffe2b0', 11, 7, 1.6); pl.position.set(x, 2.05, z); A.add(pl); A.lights.push(pl);
  });
  // cue rack on the west wall
  for (let i = 0; i < 8; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.012, .018, 1.47, 6), MAT.rail); c.position.set(-8.75, 1.2, 4 + i * .25); c.rotation.z = .05; A.add(c); }
  A.box(.2, .1, 2.4, MAT.brass, -8.75, .4, 4.9, { collide: false });
  // counter
  A.box(3.6, 1.05, .9, MAT.counter, -6.4, 0, 18.4, { map: { kind: 'prop' } });
  A.box(3.7, .05, 1, MAT.brass, -6.4, 1.05, 18.4, { collide: false });
  // tournament board
  const board = canvasTex(1024, 640, (g, w, h) => {
    g.fillStyle = '#0f1a14'; g.fillRect(0, 0, w, h); g.strokeStyle = '#C8A665'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
    g.fillStyle = '#C8A665'; g.font = '700 70px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('EIGHT-BALL CHAMPIONSHIP', w / 2, 100);
    g.fillStyle = '#F2F0E7'; g.font = '500 44px Inter, sans-serif'; g.textAlign = 'left';
    ['Beginner bracket ........ open', 'Bank-shot challenge ..... open', 'Final match ............. locked', '', 'Sign up at the counter. — Rhonda'].forEach((l, i) => g.fillText(l, 80, 200 + i * 80));
  });
  const bm = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2), M({ map: board, roughness: .6 })); bm.position.set(8.83, 1.9, 10); bm.rotation.y = -Math.PI / 2; A.add(bm);
  A.spots.board = A.world(8.2, 10);
  sign(A, 'EIGHT BALL HALL', 4.8, .8, 0, 3.2, .16, 0, { bg: '#101820', fg: '#52C88C', ball: true, glow: true, w: 1024, h: 170, font: '700 100px Oswald, sans-serif' });
  A.door(0, 21.2, 'Leave Eight Ball Hall', 'outside', 'fromHall');
  A.spawns = { fromStreet: { ...A.world(0, 19.6), yaw: Math.PI } };
  A.lightPreset = 'hall';
  return A;
}


/* ---------- COWBOYS LOCKER ROOM (behind the team benches) ----------
   Upper level (y 4): the fueling station with the COWBOYS mosaic counter, and the players' lounge with recliners
   facing the COWBOY BASKETBALL wall. A marble staircase with glass rails goes down to the landing (y 0): an orange
   bubble wall with a basketball emblem and two jersey mannequins. Beyond it, the oval locker room: wood lockers
   curving around both sides, photos above, gray carpet, a TV wall at the far end. No school logos are drawn. */
function buildLocker() {
  const A = new Area('locker', 'Cowboys locker room', { x: 11000, z: 0 });
  A.spawns = {}; A.surface = 'wood';
  const UP = 4, H2 = 7.4, LOW_H = 3.6;
  const orange = '#e2611e';
  // materials
  const woodFloor = M({ map: tex('wood', 6, 6), roughness: .5 });
  const carpet = M({ map: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#878b90'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = Math.random(); g.fillStyle = v < .5 ? 'rgba(60,64,68,.22)' : 'rgba(200,204,208,.2)'; g.fillRect(Math.random() * w, Math.random() * h, 18 + Math.random() * 60, 2 + Math.random() * 2); } }), roughness: 1 });
  carpet.map.repeat.set(4, 4); carpet.map.needsUpdate = true;
  const marble = M({ map: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#eceae6'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,120,125,.35)'; for (let i = 0; i < 40; i++) { g.lineWidth = .5 + Math.random() * 2; g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (Math.random() - .3) * 60; y += (Math.random() - .5) * 40; g.lineTo(x, y); } g.stroke(); } }), roughness: .25, metalness: .05 });
  const plaster = M({ map: tex('plaster', 4, 2) }), dark = M({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#26282b'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .05})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }), roughness: .9 });
  const bubble = (w, h) => { const t = canvasTex(512, 512, (g, W, Hh) => { g.fillStyle = orange; g.fillRect(0, 0, W, Hh); for (let y = 0; y < Hh; y += 64) for (let x = (y / 64 % 2) * 32; x < W + 32; x += 64) { const gr = g.createRadialGradient(x - 8, y - 8, 2, x, y, 28); gr.addColorStop(0, '#ff9a55'); gr.addColorStop(.7, '#e2611e'); gr.addColorStop(1, '#b9461a'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 26, 0, 7); g.fill(); } }); t.repeat.set(w / 2.5, h / 2.5); t.needsUpdate = true; return M({ map: t, roughness: .5, emissive: '#e2611e', emissiveIntensity: .18 }); };
  const woodM = M({ color: '#6b3a22', roughness: .45 }), woodDark = M({ color: '#4a2716', roughness: .5 }), steel = M({ color: '#b9bec2', metalness: .85, roughness: .25 }), glass = M({ color: '#cfe4ea', transparent: true, opacity: .22, roughness: .05, metalness: .1 });
  const deco = { collide: false, solid: false };

  /* --- structure --- */
  // lower floor everywhere, carpet in the locker room
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(24, 44), marble); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, -2); fl.receiveShadow = true; A.add(fl);
  const cp = new THREE.Mesh(new THREE.PlaneGeometry(21, 20.5), carpet); cp.rotation.x = -Math.PI / 2; cp.position.set(0, .005, -14.2); cp.receiveShadow = true; A.add(cp);
  // the upper level sits on solid platforms, leaving the stairwell open (x -2.5..2.5, z 0..7)
  const platTop = (x0, x1, z0, z1) => { A.box(x1 - x0, .3, z1 - z0, plaster, (x0 + x1) / 2, UP - .3, (z0 + z1) / 2, { cast: false }); const f = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), woodFloor); f.rotation.x = -Math.PI / 2; f.position.set((x0 + x1) / 2, UP + .004, (z0 + z1) / 2); f.receiveShadow = true; A.add(f); };
  platTop(-12, 12, 7, 20); platTop(-12, -2.5, 0, 7); platTop(2.5, 12, 0, 7);
  // outer walls, both levels
  A.box(.3, H2, 44, plaster, -12.15, 0, -2, { cast: false }); A.box(.3, H2, 44, plaster, 12.15, 0, -2, { cast: false });
  A.box(24.6, H2, .3, dark, 0, 0, 20.15, { cast: false }); A.box(24.6, LOW_H, .3, plaster, 0, 0, -24.15, { cast: false });
  // upper ceiling and the locker-room ceiling; a wall closes the gap above the locker room
  const ceil = (w, d, x, y, z, mat) => { const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); c.rotation.x = Math.PI / 2; c.position.set(x, y, z); A.add(c); A.solids.push(c); };
  ceil(24, 24, 0, H2, 8, M({ color: '#e8e4dc', emissive: '#fff6ea', emissiveIntensity: .35 })); ceil(24, 20.3, 0, LOW_H, -14.15, M({ color: '#f2f0ea' }));
  A.box(24, H2 - LOW_H, .3, plaster, 0, LOW_H, -4.15, { ...deco });
  // the antechamber at the bottom of the stairs: side walls
  for (const sx of [-1, 1]) { A.box(.3, H2, 1.2, plaster, sx * 6.15, 0, -3.45, {}); A.box(.3, H2, 1.4, plaster, sx * 6.15, 0, -.65, {}); A.box(.3, H2 - 2.6, 1.5, plaster, sx * 6.15, 2.6, -2.1, { collide: false }); } // doorways into the side rooms
  // north face of the upper platforms: the history wall, seen from the bottom of the stairs
  const legacy = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#141619'; g.fillRect(0, 0, w, h); g.fillStyle = orange; g.fillRect(0, 0, w, 70); g.fillStyle = '#141619'; g.font = '700 54px Oswald, sans-serif'; g.fillText('A LEGACY OF CHAMPIONS', 30, 54);
    g.fillStyle = '#f2f0e7'; g.font = '700 64px Oswald, sans-serif'; ['2 NATIONAL CHAMPIONSHIPS', '6 FINAL FOURS'].forEach((t, i) => g.fillText(t, 40, 170 + i * 90)); g.font = '500 30px Inter, sans-serif'; g.fillStyle = '#c8c4b8'; g.fillText('1945 · 1946 national champions · Final Fours 1945 1946 1949 1951 1965 1995 2004', 40, 360);
    for (let i = 0; i < 6; i++) { g.fillStyle = ['#e2611e', '#2a2d30', '#c8a665'][i % 3]; g.fillRect(40 + i * 160, 400, 140, 90); } });
  for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.9), M({ map: legacy, roughness: .6 })); m.position.set(sx * 4.25, 2.1, -.02); m.rotation.y = Math.PI; A.add(m); }
  for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 2.6), M({ map: legacy, roughness: .6 })); m.position.set(sx * 2.48, 2.2, 3.6); m.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2; A.add(m); }

  /* --- the marble staircase, with glass rails --- */
  const N = 16, rise = UP / N, run = 5.1 / N;
  for (let i = 0; i < N; i++) { const top = UP - (i + 1) * rise, z1 = 7 - i * run, z0 = z1 - run; A.box(5, Math.max(.02, top), run, marble, 0, 0, (z0 + z1) / 2, { cast: false }); const nose = new THREE.Mesh(new THREE.BoxGeometry(5, .02, .03), M({ color: '#bdb8ae' })); nose.position.set(0, top + .01, z1 - .015); A.add(nose); }
  const rail = (x0, z0, x1, z1, y0, y1) => { // glass panel between two points, with a steel handrail on top; heights can slope
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz) - Math.PI / 2, h = 1;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(L, h), glass); g.material.side = THREE.DoubleSide; g.position.set((x0 + x1) / 2, (y0 + y1) / 2 + h / 2, (z0 + z1) / 2); g.rotation.y = ry; if (y1 !== y0) { g.rotation.order = 'YXZ'; g.rotation.z = Math.atan2(y1 - y0, L) * (dx < 0 || dz > 0 ? 1 : -1); } A.add(g);
    const hr = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, Math.hypot(L, y1 - y0), 8), steel); hr.position.set((x0 + x1) / 2, (y0 + y1) / 2 + h + .02, (z0 + z1) / 2); hr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, y1 - y0, dz).normalize()); A.add(hr);
    for (let k = 0; k <= Math.ceil(L / 1.4); k++) { const t = k / Math.ceil(L / 1.4), post = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, h, 6), steel); post.position.set(x0 + dx * t, y0 + (y1 - y0) * t + h / 2, z0 + dz * t); A.add(post); }
  };
  // rails along the stairwell on the upper floor, the overlook above the landing, and handrails down the stairs
  rail(-2.5, 7, -2.5, 0, UP, UP); rail(2.5, 7, 2.5, 0, UP, UP); rail(-6, 0, -2.5, 0, UP, UP); rail(2.5, 0, 6, 0, UP, UP);
  A.collider(-2.6, -2.4, 0, 7, UP + 1, UP); A.collider(2.4, 2.6, 0, 7, UP + 1, UP); A.collider(-6, -2.5, -.1, .1, UP + 1, UP); A.collider(2.5, 6, -.1, .1, UP + 1, UP);
  rail(-2.3, 7, -2.3, 1.9, UP, 0); rail(2.3, 7, 2.3, 1.9, UP, 0);

  /* --- the landing: bubble wall with the basketball emblem, two jersey mannequins --- */
  A.box(6, LOW_H, .3, bubble(6, LOW_H), 0, 0, -4.3, {});
  const emblem = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), M({ map: canvasTex(512, 512, (g, w, h) => { const c = w / 2; g.fillStyle = '#141619'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill(); const gr = g.createRadialGradient(c - 60, c - 60, 20, c, c, c - 14); gr.addColorStop(0, '#d89a72'); gr.addColorStop(1, '#8a4a2a'); g.fillStyle = gr; g.beginPath(); g.arc(c, c, c - 14, 0, 7); g.fill(); g.strokeStyle = '#141619'; g.lineWidth = 12; g.beginPath(); g.moveTo(c, 14); g.lineTo(c, h - 14); g.stroke(); g.beginPath(); g.ellipse(c, c, c - 14, 70, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(c - 330, c, 300, -.9, .9); g.stroke(); g.beginPath(); g.arc(c + 330, c, 300, Math.PI - .9, Math.PI + .9); g.stroke(); g.fillStyle = '#f2f0e7'; g.fillRect(c - 170, c - 54, 340, 108); g.fillStyle = '#141619'; g.font = '700 82px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('COWBOYS', c, c + 30); }), roughness: .5, emissive: '#ffffff', emissiveIntensity: .05 }));
  emblem.position.set(0, 1.95, -4.13); A.add(emblem);
  const mannequin = (x, jersey, trim, num) => { const g = new THREE.Group(), skin = M({ color: '#2a2420', roughness: .4 }); const body = new THREE.Mesh(new THREE.CapsuleGeometry(.17, .5, 4, 10), M({ map: canvasTex(128, 128, (c, W, H) => { c.fillStyle = jersey; c.fillRect(0, 0, W, H); c.fillStyle = trim; c.fillRect(0, 0, W, 10); c.font = '700 54px Oswald, sans-serif'; c.textAlign = 'center'; c.fillText(num, W / 2, 90); }) })); body.scale.set(1.2, 1, .7); body.position.y = 1.45; g.add(body);
    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(.21, .24, .42, 12), M({ color: jersey })); shorts.position.y = .98; g.add(shorts); for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.06, .055, .78, 8), skin); leg.position.set(s * .1, .4, 0); g.add(leg); const shoe = new THREE.Mesh(new THREE.BoxGeometry(.12, .1, .28), M({ color: trim })); shoe.position.set(s * .1, .05, .04); g.add(shoe); const arm = new THREE.Mesh(new THREE.CylinderGeometry(.045, .04, .62, 8), skin); arm.position.set(s * .2, 2.0, .05); arm.rotation.x = -.3; g.add(arm); }
    const head = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), skin); head.position.y = 1.98; g.add(head); const ball = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), M({ color: '#d0652b', roughness: .8 })); ball.position.set(0, 2.42, .12); g.add(ball);
    const base = new THREE.Mesh(new THREE.BoxGeometry(.7, .08, .7), M({ color: '#141619' })); base.position.y = .04; g.add(base); g.traverse(o => o.castShadow = true); g.position.set(x, 0, -3.2); A.add(g); A.collider(x - .35, x + .35, -3.55, -2.85, 2.5); };
  mannequin(-2.3, '#2bb3b1', '#141619', '1'); mannequin(2.3, '#f2f0e7', orange, '1');

  /* --- upper level: the fueling station --- */
  {
    // back wall with wood cabinets, a stainless fridge and a tile backsplash
    A.box(9, H2 - UP, .25, plaster, -7.5, UP, 9.6, {});
    const tile = M({ map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#1b1d20'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a3d41'; g.lineWidth = 3; for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 8) g.strokeRect(x + (y / 8 % 2) * 8, y, 16, 8); }), roughness: .3 });
    A.box(6.4, .6, .02, tile, -8.6, UP + 1.0, 9.86, deco);
    A.box(6.4, .9, .6, woodM, -8.6, UP, 10.05, {}); A.box(6.5, .05, .65, M({ color: '#e8e6e0', roughness: .3 }), -8.6, UP + .9, 10.05, deco); // lower cabinets + counter
    for (let i = 0; i < 6; i++) { const door = new THREE.Mesh(new THREE.BoxGeometry(.98, .8, .35), woodM); door.position.set(-11.2 + i * 1.04, UP + 2.15, 9.92); A.add(door); const gl = new THREE.Mesh(new THREE.PlaneGeometry(.7, .55), M({ color: '#d8d4c8', roughness: .2, emissive: '#fff4dc', emissiveIntensity: .15 })); gl.position.set(-11.2 + i * 1.04, UP + 2.15, 10.1); A.add(gl); }
    const fridge = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, .8), M({ color: '#c8cdd0', metalness: .8, roughness: .3 })); fridge.position.set(-4.4, UP + 1.05, 10.15); A.add(fridge); A.collider(-4.95, -3.85, 9.75, 10.55, UP + 2.1, UP);
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.BoxGeometry(.03, .7, .04), steel); h.position.set(-4.4 + s * .06, UP + 1.25, 10.57); A.add(h); }
    // the COWBOYS counter: a curved front of orange and black mosaic, white top lit from under the lip
    const R = 3.2, cx = -7.2, cz = 11.4, segs = 14, a0 = -1.05, a1 = 1.05;
    const mosaic = canvasTex(1024, 192, (g, w, h) => { const cols = ['#e2611e', '#141619', '#b9461a', '#f07a2a', '#2a2d30']; for (let y = 0; y < h; y += 12) for (let x = 0; x < w; x += 12) { g.fillStyle = cols[Math.floor(Math.random() * cols.length)]; g.fillRect(x + 1, y + 1, 10, 10); } g.fillStyle = '#141619'; g.fillRect(170, 40, 684, 112); g.fillStyle = '#f07a2a'; g.font = 'italic 700 104px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('COWBOYS', w / 2, 136); });
    const front = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.0, 48, 1, true, a0 + Math.PI / 2 - Math.PI / 2, a1 - a0), M({ map: mosaic, roughness: .4, side: THREE.DoubleSide }));
    front.position.set(cx, UP + .5, cz - R + 1.4); A.add(front);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(R + .12, R + .12, .06, 48, 1, false, 0, a1 - a0), M({ color: '#ecebe6', roughness: .25 })); top.rotation.y = -a1; top.position.set(cx, UP + 1.03, cz - R + 1.4); A.add(top);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(R + .02, R + .02, .03, 48, 1, true, 0, a1 - a0), M({ color: '#fff2d8', emissive: '#ffd9a0', emissiveIntensity: .9, side: THREE.DoubleSide })); glow.rotation.y = -a1; glow.position.set(cx, UP + .98, cz - R + 1.4); A.add(glow);
    for (let k = 0; k <= segs; k++) { const a = a0 + (a1 - a0) * k / segs, x = cx + Math.sin(a) * R, z = cz - R + 1.4 + Math.cos(a) * R; A.collider(x - .3, x + .3, z - .3, z + .3, UP + 1.05, UP); }
    // on the counter: cereal dispensers, cups, a fruit bowl, loaves of bread
    for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .4, 12), M({ color: '#f2f0ea', transparent: true, opacity: .55 })); d.position.set(cx - 2 + i * .32, UP + 1.3, cz + .6); A.add(d); const c = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .28, 12), M({ color: ['#c8862a', '#a8641e', '#d8a24a', '#8a4a1e'][i] })); c.position.set(cx - 2 + i * .32, UP + 1.25, cz + .6); A.add(c); }
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(.22, 16, 8, 0, 6.3, Math.PI / 2, Math.PI / 2), M({ color: '#b9bec2', metalness: .7, side: THREE.DoubleSide })); bowl.position.set(cx - .6, UP + 1.28, cz + .8); A.add(bowl);
    for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), M({ color: ['#e8b02a', '#c8342b', '#3a9d5d', '#e8b02a', '#e07b2a'][k] })); f.position.set(cx - .6 + Math.cos(k * 1.3) * .1, UP + 1.25, cz + .8 + Math.sin(k * 1.3) * .1); A.add(f); }
    for (let k = 0; k < 7; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.26, .18, .14), M({ color: k % 2 ? '#f2e6c8' : '#e8d8b0', roughness: .8 })); b.position.set(cx + .3 + k * .3, UP + 1.15, cz + .7 - Math.abs(k - 3) * .08); A.add(b); }
    // pendant lights over the counter and a dark textured wall to the right with a towel dispenser
    for (const dx of [-2, 0, 2]) { const cord = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1.4, 4), steel); cord.position.set(cx + dx, H2 - .7, cz); A.add(cord); const sh = new THREE.Mesh(new THREE.ConeGeometry(.13, .45, 14, 1, true), M({ color: '#f4efe6', emissive: '#ffb070', emissiveIntensity: .6, side: THREE.DoubleSide })); sh.position.set(cx + dx, H2 - 1.6, cz); A.add(sh); }
    const pl = new THREE.PointLight('#ffd2a0', 14, 9, 1.6); pl.position.set(cx, UP + 2.6, cz); A.add(pl); A.lights.push(pl);
    A.box(.25, H2 - UP, 4.5, dark, -2.9, UP, 12.4, {});
    const disp = new THREE.Mesh(new THREE.BoxGeometry(.06, .45, .35), M({ color: '#141619' })); disp.position.set(-2.75, UP + 1.5, 12.8); A.add(disp);
    sign(A, 'FUELING STATION', 3.4, .5, -7.5, UP + 2.95, 9.74, 0, { bg: '#141619', fg: '#e2611e', w: 1024, h: 150, font: '700 96px Oswald, sans-serif' });
  }

  /* --- upper level: the players' lounge --- */
  {
    // the COWBOY BASKETBALL wall: orange bubbles with big steel letters
    A.box(.2, H2 - UP, 13, bubble(13, H2 - UP), 11.9, UP, 11.5, deco);
    const letters = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 1.1), M({ map: canvasTex(2048, 220, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = '700 150px "Bodoni MT", Georgia, serif'; g.textAlign = 'center'; g.fillStyle = '#3a3d42'; g.fillText('COWBOY BASKETBALL', w / 2 + 8, 186); g.fillStyle = '#9aa1a8'; g.fillText('COWBOY BASKETBALL', w / 2, 178); }), transparent: true, roughness: .3, metalness: .6 }));
    letters.position.set(11.78, UP + 2.95, 11.5); letters.scale.y = .82; letters.rotation.y = -Math.PI / 2; A.add(letters);
    // the glowing orange ceiling over the lounge
    const panel = new THREE.Mesh(new THREE.BoxGeometry(8, .12, 10), M({ color: '#ff8a3a', emissive: '#ff7a2a', emissiveIntensity: .85 })); panel.position.set(6.5, H2 - .3, 12); A.add(panel);
    const pl = new THREE.PointLight('#ffb07a', 18, 12, 1.5); pl.position.set(6.5, H2 - 1, 12); A.add(pl); A.lights.push(pl);
    seatingAndTV();
    const leather = M({ color: '#3a2218', roughness: .35, metalness: .1 });
    // bar-height counter with stools along the glass rail by the stairs
    A.box(.5, 1.05, 3.6, woodDark, 3.2, UP, 4.4, {}); A.box(.6, .05, 3.7, M({ color: '#ecebe6' }), 3.2, UP + 1.05, 4.4, deco);
    for (let k = 0; k < 4; k++) { const st = new THREE.Group(); const s = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .1, 14), leather); s.position.y = .78; st.add(s); const p = new THREE.Mesh(new THREE.CylinderGeometry(.03, .04, .76, 8), steel); p.position.y = .38; st.add(p); const b = new THREE.Mesh(new THREE.CylinderGeometry(.2, .22, .03, 14), steel); st.add(b); st.position.set(3.9, UP, 3 + k * .95); A.add(st); }
    // a big TV over the sectional end and a basketball emblem on the far wall
    const em2 = emblem.clone(); em2.scale.setScalar(.7); em2.position.set(9.2, UP + 1.7, 0.2); A.add(em2); A.box(2.6, 2.6, .1, bubble(2.6, 2.6), 9.2, UP + .4, .15, deco);
  }
  // the entrance from the court, at the south end of the upper level
  { const fr = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, .08), MAT.black); fr.position.set(0, UP + 1.3, 19.97); A.add(fr); const lf = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.4), M({ color: '#2b3136', metalness: .5, roughness: .4 })); lf.position.set(0, UP + 1.22, 19.92); lf.rotation.y = Math.PI; A.add(lf);
    sign(A, 'TO THE COURT', 2.4, .4, 0, UP + 2.85, 19.9, Math.PI, { bg: '#141619', fg: '#C8A665', w: 768, h: 128, font: '700 84px Oswald, sans-serif' }); }
  A.door(0, 19.2, 'Go out to the court', 'bowl', 'fromLocker', { y: UP });
  A.spawns.fromCourt = { ...A.world(0, 17.8), yaw: Math.PI, y: UP, place: 'Cowboys locker room' };

  /* --- the locker room: lockers curve around both sides of an oval --- */
  {
    const cx = 0, cz = -14.2, rx = 9.4, rz = 9.4;
    const photo = (i) => canvasTex(256, 144, (g, w, h) => { const sky = ['#2a2d30', '#e2611e', '#141619', '#3a3d42'][i % 4]; g.fillStyle = sky; g.fillRect(0, 0, w, h); for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? '#f2f0e7' : '#e2611e'; const x = 18 + k * 25; g.fillRect(x, 70 - (k % 3) * 6, 16, 60); g.beginPath(); g.arc(x + 8, 60 - (k % 3) * 6, 8, 0, 7); g.fillStyle = '#c9976f'; g.fill(); } g.strokeStyle = '#141619'; g.lineWidth = 8; g.strokeRect(0, 0, w, h); });
    const photos = [0, 1, 2, 3].map(i => M({ map: photo(i), emissive: '#ffffff', emissiveIntensity: .0, roughness: .4 }));
    photos.forEach(p => { p.emissiveMap = p.map; p.emissiveIntensity = .35; });
    const plate = M({ map: canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#9aa1a6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6a7074'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#3a3d42'; g.font = 'italic 700 54px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('COWBOYS', w / 2, 66); }), metalness: .6, roughness: .35 });
    const cushion = M({ color: '#1e2023', roughness: .45 }), inner = M({ color: '#2e1a10', roughness: .7 });
    const jerseyTex = (num, home) => canvasTex(128, 160, (g, w, h) => { g.fillStyle = home ? '#f2f0e7' : orange; g.fillRect(0, 0, w, h); g.fillStyle = home ? orange : '#141619'; g.fillRect(0, 0, w, 12); g.font = '700 64px Oswald, sans-serif'; g.textAlign = 'center'; g.fillStyle = home ? orange : '#f2f0e7'; g.fillText(String(num), w / 2, 110); });
    const nums = [0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 14, 15, 20, 21, 22, 23, 24, 25, 30, 31, 32, 33, 34, 35, 40, 41, 42, 44, 50, 52, 55];
    let n = 0;
    for (const side of [-1, 1]) for (let k = 0; k < 14; k++) {
      const a = -1.12 + k * (2.02 / 13), x = cx + side * Math.cos(a) * rx, z = cz + Math.sin(a) * rz; // stop short of the entrance
      const yaw = Math.atan2(cx - x, cz - z); // face the middle
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; A.add(g);
      const W = 1.0;
      const back = new THREE.Mesh(new THREE.BoxGeometry(W, 2.6, .05), inner); back.position.set(0, 1.3, -.32); g.add(back);
      for (const s of [-1, 1]) { const pnl = new THREE.Mesh(new THREE.BoxGeometry(.06, 2.6, .7), woodM); pnl.position.set(s * W / 2, 1.3, 0); g.add(pnl); }
      const cab = new THREE.Mesh(new THREE.BoxGeometry(W, .55, .7), woodM); cab.position.set(0, 2.38, 0); g.add(cab);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(.03, .3, .03), steel); hd.position.set(.25, 2.38, .36); g.add(hd);
      const base = new THREE.Mesh(new THREE.BoxGeometry(W, .42, .7), woodM); base.position.set(0, .21, 0); g.add(base);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(.6, .22), plate); pl.position.set(0, .22, .356); g.add(pl);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(W - .1, .1, .62), cushion); seat.position.set(0, .47, .02); g.add(seat);
      const jer = new THREE.Mesh(new THREE.PlaneGeometry(.5, .62), M({ map: jerseyTex(nums[n % nums.length], n % 3 !== 0), side: THREE.DoubleSide, roughness: .8 })); jer.position.set(0, 1.55, -.26); g.add(jer); n++;
      const hook = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .2, 4), steel); hook.position.set(0, 1.9, -.25); g.add(hook);
      if (k % 3 === 1) { const ball = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), M({ color: '#d0652b', roughness: .8 })); ball.position.set(.18, .64, -.05); g.add(ball); }
      if (k % 2 === 0) for (const s of [-1, 1]) { const sh = new THREE.Mesh(new THREE.BoxGeometry(.11, .1, .28), M({ color: k % 4 ? '#f2f0e7' : orange })); sh.position.set(s * .1, .47, .5); g.add(sh); }
      const ph = new THREE.Mesh(new THREE.PlaneGeometry(.92, .5), photos[k % 4]); ph.position.set(0, 3.0, .1); ph.rotation.x = .12; g.add(ph);
      g.traverse(o => o.castShadow = true);
      // collider: a box around the locker
      A.collider(x - .5, x + .5, z - .5, z + .5, 3.2);
    }
    // the walls behind the lockers: an oval of wood paneling
    for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2, x = cx + Math.cos(a) * (rx + .55), z = cz + Math.sin(a) * (rz + .55); if (z > -4.6) continue; const p = new THREE.Mesh(new THREE.BoxGeometry(2.3, LOW_H, .2), plaster); p.position.set(x, LOW_H / 2, z); p.rotation.y = -a + Math.PI / 2; A.add(p); }
    // far end: an orange wall with a TV, a game clock and a credenza
    A.box(8, LOW_H, .2, M({ color: orange, roughness: .6 }), 0, 0, -23.7, deco);
    const tv = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.35, .08), M({ color: '#0b0d10', emissive: '#2a4a6a', emissiveIntensity: .3 })); tv.position.set(-1.9, 2.1, -23.55); A.add(tv);
    const clock = new THREE.Mesh(new THREE.PlaneGeometry(.9, .32), M({ map: signTex('1:12', { bg: '#101214', fg: '#ff5a4a', w: 256, h: 92, font: '700 70px Oswald, sans-serif' }), emissive: '#ff4030', emissiveIntensity: .3 })); clock.position.set(-3.4, 3.1, -23.58); A.add(clock);
    A.box(3.8, .9, .6, woodM, -1.9, 0, -23.2); A.box(3.9, .05, .65, M({ color: '#ecebe6' }), -1.9, .9, -23.2, deco);
    for (const dx of [-3.3, -.5]) { const b = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), M({ color: '#d0652b', roughness: .8 })); b.position.set(dx, 1.05, -23.2); A.add(b); }
    // a round rug with a basketball in the middle of the room
    const rug = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), emblem.material); rug.rotation.x = -Math.PI / 2; rug.position.set(cx, .008, cz); A.add(rug);
    // curved ceiling panels and recessed lights
    for (let k = 0; k < 4; k++) { const pnl = new THREE.Mesh(new THREE.BoxGeometry(18, .06, 3.2), M({ color: '#f6f4ef' })); pnl.position.set(0, LOW_H - .25 - Math.sin(k / 3 * Math.PI) * .2, -7.8 - k * 4.2); pnl.rotation.x = (k - 1.5) * .05; A.add(pnl); }
    for (let k = 0; k < 10; k++) { const d = new THREE.Mesh(new THREE.CircleGeometry(.12, 14), MAT.lampGlow); d.rotation.x = Math.PI / 2; d.position.set(-5 + (k % 5) * 2.5, LOW_H - .32, -9 - Math.floor(k / 5) * 9); A.add(d); }
    for (const z of [-9, -19]) { const l = new THREE.PointLight('#fff0dc', 16, 14, 1.5); l.position.set(0, LOW_H - .5, z); A.add(l); A.lights.push(l); }
    A.map.labels.push({ x: 0, z: -14, text: 'Locker room' }); A.map.labels.push({ x: 6, z: 12, text: 'Lounge' }); A.map.labels.push({ x: -7, z: 12, text: 'Fueling station' });
  }
  lowerRooms(); upperExtras();
  A.bounds = { minX: A.offset.x - 11.8, maxX: A.offset.x + 11.8, minZ: -24, maxZ: 19.8 };
  A.lightPreset = 'room';


  function leatherChair(x, y, z, yaw, { recline = false, blanket = false } = {}) {
    const g = new THREE.Group(), L = M({ color: '#4a2a1d', roughness: .38, metalness: .05 }), Ld = M({ color: '#3a2016', roughness: .42 }), cupM = M({ color: '#c9ced2', metalness: .85, roughness: .25 });
    const rb = (w, h, d, r, mat, px, py, pz, rx = 0) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat); m.position.set(px, py, pz); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
    rb(.92, .2, .86, .04, Ld, 0, .12, 0);                          // plinth
    rb(.66, .2, .66, .08, L, 0, .36, .06);                         // seat base
    rb(.62, .16, .6, .07, L, 0, .52, .08);                         // seat cushion
    rb(.7, .78, .26, .1, L, 0, .82, -.3, recline ? -.45 : -.14);   // back
    rb(.6, .22, .2, .09, L, 0, 1.22, recline ? -.48 : -.36, recline ? -.45 : -.14); // headrest pillow
    for (const s of [-1, 1]) { rb(.17, .5, .86, .07, L, s * .4, .45, 0); const cup = new THREE.Mesh(new THREE.TorusGeometry(.05, .012, 6, 16), cupM); cup.rotation.x = Math.PI / 2; cup.position.set(s * .4, .71, .3); g.add(cup); }
    if (recline) rb(.6, .1, .44, .05, L, 0, .4, .58, .35);          // footrest out
    if (blanket) rb(.56, .07, .5, .03, M({ color: pick2(['#5a3424', '#6b3a22', '#7a4a2a']), roughness: 1 }), .02, .63, .1, 0).rotation.y = .25;
    g.position.set(x, y, z); g.rotation.y = yaw; A.add(g);
    A.collider(x - .5, x + .5, z - .5, z + .5, y + 1.1, y);
    return g;
  }
  function pick2(a) { return a[Math.floor(Math.random() * a.length)]; }
  function sofa(x, y, z, len, yaw) {
    const g = new THREE.Group(), L = M({ color: '#4a2a1d', roughness: .38, metalness: .05 }), Ld = M({ color: '#3a2016', roughness: .42 });
    const rb = (w, h, d, r, mat, px, py, pz, rx = 0) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat); m.position.set(px, py, pz); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
    rb(len, .2, .95, .05, Ld, 0, .12, 0); const n = Math.round(len / .8);
    for (let k = 0; k < n; k++) { const cx = -len / 2 + (k + .5) * len / n; rb(len / n - .03, .2, .78, .08, L, cx, .36, .06); rb(len / n - .03, .14, .7, .07, L, cx, .52, .08); rb(len / n - .04, .62, .26, .1, L, cx, .8, -.34, -.12); }
    for (const s of [-1, 1]) rb(.2, .55, .95, .08, L, s * (len / 2 + .05), .44, 0);
    for (let k = 0; k < 3; k++) rb(.38, .34, .12, .06, M({ color: pick2(['#6b3a22', '#3a2016', '#8a5a3a']), roughness: .9 }), -len / 2 + .5 + k * (len - 1) / 2, .78, -.18, -.25);
    rb(.7, .07, .6, .03, M({ color: '#6b3a22', roughness: 1 }), len / 4, .62, .08).rotation.y = -.3;
    g.position.set(x, y, z); g.rotation.y = yaw; A.add(g);
    const along = Math.abs(Math.sin(yaw)) > .5; if (along) A.collider(x - .5, x + .5, z - len / 2 - .15, z + len / 2 + .15, y + 1, y); else A.collider(x - len / 2 - .15, x + len / 2 + .15, z - .5, z + .5, y + 1, y);
  }
  function seatingAndTV() {
    // lounge carpet
    const lc = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 10), M({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7a4a2e'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) { g.fillStyle = `rgba(${40 + Math.random() * 40},${20 + Math.random() * 20},10,.25)`; g.fillRect(0, y, w, 2); } }), roughness: 1 }));
    lc.rotation.x = -Math.PI / 2; lc.position.set(6.8, UP + .008, 12); lc.receiveShadow = true; A.add(lc);
    // two rows of recliners facing the wall; some leaned back, blankets on a few (like the photo)
    for (const [row, x] of [[0, 8.2], [1, 6.1]]) for (let k = 0; k < 5; k++) leatherChair(x, UP + (row ? .2 : 0), 9 + k * 1.15, Math.PI / 2, { recline: (k + row) % 3 === 0, blanket: (k * 7 + row) % 3 !== 1 });
    A.box(1.2, .2, 6.6, M({ color: '#3a2016' }), 6.1, UP, 11.3, { collide: false }); // riser under the back row
    sofa(3.7, UP, 11.3, 5.6, Math.PI / 2);
    // the big screen on the wall in front of the seats, with a sound bar and a game on
    const screen = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#c9a26a'; g.fillRect(0, 0, w, h); g.fillStyle = '#b98f56'; for (let x = 0; x < w; x += 20) g.fillRect(x, 0, 2, h); g.strokeStyle = '#f2f0e7'; g.lineWidth = 5; g.strokeRect(40, 60, w - 80, h - 120); g.beginPath(); g.arc(w / 2, h / 2, 70, 0, 7); g.stroke(); g.beginPath(); g.moveTo(w / 2, 60); g.lineTo(w / 2, h - 60); g.stroke(); g.fillStyle = 'rgba(226,97,30,.85)'; g.fillRect(40, h / 2 - 60, 150, 120); g.fillRect(w - 190, h / 2 - 60, 150, 120);
      for (let k = 0; k < 10; k++) { g.fillStyle = k < 5 ? '#e2611e' : '#f2f0e7'; const px = 200 + Math.random() * 620, py = 120 + Math.random() * 270; g.beginPath(); g.arc(px, py, 13, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(10,12,14,.85)'; g.fillRect(w - 330, h - 70, 300, 50); g.fillStyle = '#f2f0e7'; g.font = '700 30px Oswald, sans-serif'; g.fillText('OSU 68   KU 61   2ND 4:12', w - 318, h - 34); });
    const tvF = new THREE.Mesh(new THREE.BoxGeometry(.12, 2.2, 4.1), M({ color: '#0b0d10', roughness: .3 })); tvF.position.set(11.72, UP + 1.4, 11.5); A.add(tvF);
    const tvS = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 2.0), M({ map: screen, emissive: '#ffffff', emissiveMap: screen, emissiveIntensity: .75, roughness: .2 })); tvS.position.set(11.65, UP + 1.4, 11.5); tvS.rotation.y = -Math.PI / 2; A.add(tvS);
    const bar = new THREE.Mesh(new RoundedBoxGeometry(.14, .12, 2.6, 2, .04), M({ color: '#141619' })); bar.position.set(11.7, UP + .22, 11.5); A.add(bar);
    const glowL = new THREE.PointLight('#bcd8ff', 6, 7, 1.6); glowL.position.set(10.6, UP + 1.6, 11.5); A.add(glowL); A.lights.push(glowL);
    // side tables with drinks between the rows and a tall plant
    for (const z of [8.1, 14.9]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .55, 16), M({ color: '#2a1810' })); t.position.set(4.95, UP + .28, z); A.add(t); const cup = new THREE.Mesh(new THREE.CylinderGeometry(.04, .035, .14, 10), M({ color: '#e2611e' })); cup.position.set(4.95, UP + .62, z); A.add(cup); }
    for (const [x, z] of [[10.9, 6.6], [10.9, 16.5]]) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(.3, .24, .6, 14), M({ color: '#141619' })); pot.position.set(x, UP + .3, z); A.add(pot); for (let k = 0; k < 7; k++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(.25 + Math.random() * .12, 0), MAT.leaf); l.position.set(x + (Math.random() - .5) * .3, UP + .8 + k * .2, z + (Math.random() - .5) * .3); A.add(l); } A.collider(x - .3, x + .3, z - .3, z + .3, UP + 2, UP); }
  }

  /* ===== the empty corners of the upper floor: entry displays and a hydration bar ===== */
  function upperExtras() {
    // entry: framed jerseys and a case of signed game balls on the south wall, a welcome rug
    const frame = (x, num, c1, c2) => { const f = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, .08), M({ color: '#141619' })); f.position.set(x, UP + 1.9, 19.95); A.add(f); const j = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.15), M({ map: canvasTex(180, 230, (g, w, h) => { g.fillStyle = '#1d2024'; g.fillRect(0, 0, w, h); g.fillStyle = c1; g.beginPath(); g.moveTo(40, 30); g.lineTo(70, 20); g.lineTo(110, 20); g.lineTo(140, 30); g.lineTo(150, 80); g.lineTo(130, 80); g.lineTo(130, 210); g.lineTo(50, 210); g.lineTo(50, 80); g.lineTo(30, 80); g.closePath(); g.fill(); g.fillStyle = c2; g.font = '700 70px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText(num, w / 2, 160); }), emissive: '#ffffff', emissiveIntensity: .0 })); j.position.set(x, UP + 1.9, 19.9); j.rotation.y = Math.PI; A.add(j); };
    frame(-9.5, '1', '#e2611e', '#f2f0e7'); frame(-7.8, '50', '#f2f0e7', '#e2611e'); frame(-6.1, '23', '#141619', '#e2611e'); frame(4.6, '3', '#2bb3b1', '#141619'); frame(6.3, '12', '#e2611e', '#141619');
    { const c = new THREE.Mesh(new THREE.BoxGeometry(3.6, .9, .6), M({ color: '#2a1810' })); c.position.set(8.4, UP + .45, 19.5); A.add(c); const gl = new THREE.Mesh(new THREE.BoxGeometry(3.5, .6, .55), M({ color: '#cfe4ea', transparent: true, opacity: .2 })); gl.position.set(8.4, UP + 1.2, 19.5); A.add(gl); for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), M({ color: '#c4561c', roughness: .7 })); b.position.set(7 + k * .7, UP + 1.05, 19.5); A.add(b); } A.collider(6.6, 10.2, 19.2, 19.8, UP + 1.5, UP); }
    const wr = new THREE.Mesh(new THREE.CircleGeometry(1.8, 40), M({ color: '#141619', roughness: 1 })); wr.rotation.x = -Math.PI / 2; wr.position.set(0, UP + .008, 16.4); A.add(wr);
    const wt = new THREE.Mesh(new THREE.PlaneGeometry(3, .6), M({ map: canvasTex(512, 102, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#e2611e'; g.font = '700 64px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('WELCOME HOME', w / 2, 74); }), transparent: true })); wt.rotation.x = -Math.PI / 2; wt.position.set(0, UP + .012, 16.4); A.add(wt);
    // hydration bar along the west wall of the upper floor: glass-front coolers of sports drinks, a water station, two high-tops
    for (let i = 0; i < 3; i++) { const z = 1.4 + i * 1.6; const body = new THREE.Mesh(new THREE.BoxGeometry(.8, 2, 1.4), M({ color: '#2a2d30', metalness: .4 })); body.position.set(-11.55, UP + 1, z); A.add(body); const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.6), M({ color: '#d8f0ff', transparent: true, opacity: .25, emissive: '#bfe3ff', emissiveIntensity: .25 })); gl.position.set(-11.14, UP + 1.1, z); gl.rotation.y = Math.PI / 2; A.add(gl); }
    { const cols = ['#e2611e', '#3a9d5d', '#2d6cb5', '#e6b422', '#c8342b', '#7d3f98'], inst = new THREE.InstancedMesh(new THREE.CylinderGeometry(.035, .04, .22, 8), M({ roughness: .3 }), 3 * 4 * 12), o = new THREE.Object3D(), col = new THREE.Color(); let n = 0;
      for (let i = 0; i < 3; i++) for (let r = 0; r < 4; r++) for (let k = 0; k < 12; k++) { o.position.set(-11.25, UP + .45 + r * .4, 1.4 + i * 1.6 - .55 + k * .1); o.updateMatrix(); inst.setMatrixAt(n, o.matrix); inst.setColorAt(n++, col.set(cols[(i + r + Math.floor(k / 3)) % cols.length])); } A.add(inst); }
    A.collider(-12, -11.1, .6, 5.6, UP + 2, UP);
    sign(A, 'HYDRATION', 2.2, .4, -11.13, UP + 2.45, 3, Math.PI / 2, { bg: '#141619', fg: '#e2611e', w: 768, h: 140, font: '700 92px Oswald, sans-serif' });
    for (const [x, z] of [[-7.6, 2.4], [-5.2, 5.2]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, .04, 20), M({ color: '#ecebe6' })); t.position.set(x, UP + 1.05, z); A.add(t); const p = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, 1.05, 8), M({ color: '#b9bec2', metalness: .8 })); p.position.set(x, UP + .52, z); A.add(p); A.collider(x - .3, x + .3, z - .3, z + .3, UP + 1.1, UP);
      for (let k = 0; k < 3; k++) { const a = k * 2.1, sx = x + Math.cos(a) * .7, sz = z + Math.sin(a) * .7; const st = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .08, 12), M({ color: '#3a2016' })); st.position.set(sx, UP + .76, sz); A.add(st); const sp = new THREE.Mesh(new THREE.CylinderGeometry(.025, .03, .76, 6), M({ color: '#b9bec2', metalness: .8 })); sp.position.set(sx, UP + .38, sz); A.add(sp); } }
  }

  /* ===== rooms under the upper floor and beside the landing ===== */
  function lowerRooms() {
    const h = UP - .3, wall = (w, d, x, z, mat = plaster) => A.box(w, h, d, mat, x, 0, z, {});
    const doorway = (x, z, ry, title) => { for (const s of [-1, 1]) { const j = new THREE.Mesh(new THREE.BoxGeometry(.1, 2.6, .36), MAT.black); j.position.set(x + s * .8, 1.3, z); A.add(j); } const hd = new THREE.Mesh(new THREE.BoxGeometry(1.7, .12, .36), MAT.black); hd.position.set(x, 2.6, z); A.add(hd); sign(A, title, 1.9, .34, x + Math.sin(ry) * .07, 2.75, z + Math.cos(ry) * .07, ry, { bg: '#141619', fg: '#e2611e', w: 768, h: 136, font: '700 84px Oswald, sans-serif' }); };
    // walls: the north face of the under-floor rooms has a doorway each side of the stairs; filler blocks the space behind
    wall(6.6, .3, -8.7, -.15); wall(1.3, .3, -3.15, -.15); wall(1.3, .3, 3.15, -.15); wall(6.6, .3, 8.7, -.15); // gaps at x -4.6 / 4.6 (1.6 wide... see doors below)
    A.box(9.4, h, .3, plaster, -7.3, 0, 12.15, {}); A.box(9.4, h, .3, plaster, 7.3, 0, 12.15, {});
    A.box(.3, h, 12.3, plaster, -2.65, 0, 6, {}); A.box(.3, h, 12.3, plaster, 2.65, 0, 6, {});
    A.box(24, h, 7.7, plaster, 0, 0, 16.2, { solid: false });           // solid under the entry and the lounge's back half
    A.box(5, h, 5.1, plaster, 0, 0, 9.6, { solid: false });             // under the top of the stairs
    // doorways: Film room (west) and Training room (east) open off the landing; equipment room and coaches' office open off the side walls
    // (the gaps in the north face are at x -4.6 and 4.6, width 1.6 between the wall pieces above)
    A.box(1.6, h - 2.6, .3, plaster, -4.6, 2.6, -.15, { collide: false }); A.box(1.6, h - 2.6, .3, plaster, 4.6, 2.6, -.15, { collide: false });
    doorway(-4.6, -.15, Math.PI, 'FILM ROOM'); doorway(4.6, -.15, Math.PI, 'TRAINING ROOM');
    // the doorway panels are just frames: remove the dark fill so you can see in
    // side rooms off the landing: swap the solid side walls for walls with doorways
    // (the earlier solid walls at x ±6.15 stay; a doorway is cut by moving the player through a door marker)

    /* Film room: three rows of theater recliners facing a big screen, a whiteboard with a play drawn up */
    {
      const fm = new THREE.Mesh(new THREE.PlaneGeometry(9.3, 12), M({ color: '#2a2d33', roughness: 1 })); fm.rotation.x = -Math.PI / 2; fm.position.set(-7.3, .007, 6); A.add(fm);
      for (const [r, z] of [[0, 4.2], [1, 6.4], [2, 8.6]]) { if (r) A.box(8, .25 * r, 1.6, M({ color: '#24272c' }), -7.6, 0, z, { cast: false, top: .25 * r }); for (let k = 0; k < 5; k++) leatherChair(-10.6 + k * 1.2, .25 * r, z, Math.PI, { recline: false, blanket: false }); }
      const film = canvasTex(1024, 480, (g, w, h) => { g.fillStyle = '#c9a26a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2f0e7'; g.lineWidth = 5; g.strokeRect(30, 30, w - 60, h - 60); g.beginPath(); g.arc(w - 30, h / 2, 230, Math.PI / 2, Math.PI * 1.5); g.stroke();
        g.strokeStyle = '#ffe14a'; g.lineWidth = 6; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(300 + k * 110, 140 + (k % 2) * 180, 22, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(300, 140); g.quadraticCurveTo(520, 60, 740, 200); g.stroke(); g.fillStyle = 'rgba(10,12,14,.8)'; g.fillRect(30, h - 90, 380, 60); g.fillStyle = '#f2f0e7'; g.font = '700 34px Oswald, sans-serif'; g.fillText('HORNS SET · 2ND HALF', 44, h - 48); });
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3), M({ map: film, emissive: '#ffffff', emissiveMap: film, emissiveIntensity: .7 })); scr.position.set(-7.8, 1.85, .2); scr.scale.x = .82; A.add(scr);
      const fl = new THREE.PointLight('#cfe0ff', 8, 10, 1.6); fl.position.set(-7.3, 2, 2.5); A.add(fl); A.lights.push(fl);
      const wb = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), M({ map: canvasTex(512, 288, (g, w, h) => { g.fillStyle = '#f8f8f4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2d6cb5'; g.lineWidth = 4; g.strokeRect(40, 30, 430, 230); g.beginPath(); g.arc(255, 260, 70, Math.PI, 0); g.stroke(); g.fillStyle = '#c8342b'; g.font = '700 30px Inter, sans-serif'; ['1', '2', '3', '4', '5'].forEach((t, i) => g.fillText(t, 90 + i * 80, 120 + (i % 2) * 60)); g.strokeStyle = '#c8342b'; g.beginPath(); g.moveTo(100, 120); g.lineTo(250, 200); g.lineTo(400, 120); g.stroke(); g.fillStyle = '#141619'; g.font = '700 28px Oswald, sans-serif'; g.fillText('WIN THE DAY', 330, 60); }) })); wb.position.set(-11.83, 1.7, 7); wb.rotation.y = Math.PI / 2; A.add(wb);
      const rm = new THREE.Mesh(new THREE.PlaneGeometry(9.3, 12), M({ color: '#efe9de' })); rm.rotation.x = Math.PI / 2; rm.position.set(-7.3, h - .01, 6); A.add(rm);
    }
    /* Training room: treatment tables, cold and hot tubs, an ice machine, a taping station, bikes */
    {
      const tm = new THREE.Mesh(new THREE.PlaneGeometry(9.3, 12), M({ map: tex('tile', 6, 8), roughness: .35 })); tm.rotation.x = -Math.PI / 2; tm.position.set(7.3, .007, 6); A.add(tm);
      const pad = M({ color: '#1d3b30', roughness: .5 }), legM = M({ color: '#b9bec2', metalness: .8, roughness: .3 });
      for (const z of [3, 5.2, 7.4]) { const t = new THREE.Mesh(new RoundedBoxGeometry(.75, .14, 1.95, 3, .05), pad); t.position.set(6.2, .82, z); t.castShadow = true; A.add(t); for (const [a, b] of [[-.3, -.85], [.3, -.85], [-.3, .85], [.3, .85]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .75, 6), legM); l.position.set(6.2 + a, .38, z + b); A.add(l); } const pil = new THREE.Mesh(new RoundedBoxGeometry(.5, .08, .3, 2, .03), M({ color: '#f2f0e7' })); pil.position.set(6.2, .92, z - .75); A.add(pil); A.collider(5.8, 6.6, z - 1, z + 1, .9); }
      const tub = (x, z, water) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 1, 24, 1, true), M({ color: '#d8dcdf', metalness: .3, roughness: .35, side: THREE.DoubleSide })); t.position.set(x, .5, z); A.add(t); const w = new THREE.Mesh(new THREE.CircleGeometry(.88, 24), M({ color: water, roughness: .05, metalness: .2, transparent: true, opacity: .85 })); w.rotation.x = -Math.PI / 2; w.position.set(x, .85, z); A.add(w); const rim = new THREE.Mesh(new THREE.TorusGeometry(.9, .04, 6, 24), M({ color: '#e8ecee', metalness: .8 })); rim.rotation.x = Math.PI / 2; rim.position.set(x, 1, z); A.add(rim); A.collider(x - .9, x + .9, z - .9, z + .9, 1); };
      tub(10.4, 2, '#7fc8e8'); tub(10.4, 4.6, '#a9d8c8');
      sign(A, 'COLD 50°', 1.1, .26, 10.4, 1.35, 1.0, Math.PI, { bg: '#2d6cb5', fg: '#fff', w: 256, h: 60, font: '700 44px Oswald, sans-serif' }); sign(A, 'HOT 102°', 1.1, .26, 10.4, 1.35, 3.6, Math.PI, { bg: '#c8342b', fg: '#fff', w: 256, h: 60, font: '700 44px Oswald, sans-serif' });
      const ice = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.7, .8), M({ color: '#c9ced2', metalness: .7, roughness: .3 })); ice.position.set(11.4, .85, 8.2); A.add(ice); A.collider(10.95, 11.85, 7.8, 8.6, 1.7);
      A.box(.7, .95, 2.4, M({ color: '#ecebe6' }), 11.5, 0, 10.6); // taping counter
      { const tape = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .05, .05, 12), M({ color: '#f2f0e7' }), 18), o = new THREE.Object3D(); for (let k = 0; k < 18; k++) { o.position.set(11.4 + (k % 3) * .1 - .1, 1.0, 9.6 + Math.floor(k / 3) * .32); o.updateMatrix(); tape.setMatrixAt(k, o.matrix); } A.add(tape); }
      for (const z of [10, 11.2]) { const bk = new THREE.Group(); const fr = new THREE.Mesh(new THREE.BoxGeometry(.25, .9, 1.1), M({ color: '#141619' })); fr.position.y = .45; bk.add(fr); const st = new THREE.Mesh(new RoundedBoxGeometry(.25, .08, .35, 2, .03), M({ color: '#1d2024' })); st.position.set(0, 1.0, -.3); bk.add(st); const hb = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .05), M({ color: '#b9bec2', metalness: .8 })); hb.position.set(0, 1.15, .45); bk.add(hb); bk.position.set(7.2, 0, z); A.add(bk); A.collider(6.9, 7.5, z - .6, z + .6, 1.2); }
      for (let k = 0; k < 4; k++) { const fr = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .9, 12), M({ color: ['#2d6cb5', '#141619', '#e2611e', '#3a9d5d'][k] })); fr.rotation.z = Math.PI / 2; fr.position.set(8.6, .08, 9.5 + k * .3); A.add(fr); }
      const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), M({ map: canvasTex(220, 300, (g, w, h) => { g.fillStyle = '#f8f8f4'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8342b'; g.font = '700 26px Oswald, sans-serif'; g.fillText('MUSCLES OF THE LEG', 14, 34); g.strokeStyle = '#c8342b'; g.lineWidth = 3; g.beginPath(); g.ellipse(110, 160, 40, 110, 0, 0, 7); g.stroke(); for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(80, 80 + k * 30); g.lineTo(140, 90 + k * 30); g.stroke(); } }) })); poster.position.set(2.82, 1.7, 5.2); poster.rotation.y = Math.PI / 2; A.add(poster);
      const tl = new THREE.PointLight('#f4f8ff', 12, 12, 1.5); tl.position.set(7.3, h - .4, 6); A.add(tl); A.lights.push(tl);
      const rm = new THREE.Mesh(new THREE.PlaneGeometry(9.3, 12), M({ color: '#f6f6f2', emissive: '#ffffff', emissiveIntensity: .15 })); rm.rotation.x = Math.PI / 2; rm.position.set(7.3, h - .01, 6); A.add(rm);
    }
    /* beside the landing: an equipment room (east) and the coaches' office (west), through doorways in the side walls */
    for (const sx of [-1, 1]) {
      A.box(5.8, LOW_H, .3, plaster, sx * 9.05, 0, -4.3, {});                               // their north walls
      const cl = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 4.3), M({ color: '#efe9de' })); cl.rotation.x = Math.PI / 2; cl.position.set(sx * 9.05, LOW_H, -2.1); A.add(cl);
      const lt = new THREE.PointLight('#fff0dc', 8, 8, 1.6); lt.position.set(sx * 9, LOW_H - .4, -2.1); A.add(lt); A.lights.push(lt);
    }
    // cut doorways into the side walls of the landing: rebuild them as two pieces with a header
    for (const sx of [-1, 1]) {
      sign(A, sx > 0 ? 'EQUIPMENT' : "COACHES' OFFICE", 1.7, .3, sx * 5.98, 2.75, -2.1, -sx * Math.PI / 2, { bg: '#141619', fg: '#C8A665', w: 768, h: 136, font: '700 72px Oswald, sans-serif' }); }
    // equipment room: shelves of shoe boxes, a ball cart, a hamper of towels, a washer
    { const sh = new THREE.InstancedMesh(new THREE.BoxGeometry(.34, .14, .24), M({ roughness: .6 }), 60), o = new THREE.Object3D(), col = new THREE.Color(); let n = 0; for (let r = 0; r < 5; r++) for (let k = 0; k < 12; k++) { o.position.set(8 + k * .34, .3 + r * .36, -3.9); o.updateMatrix(); sh.setMatrixAt(n, o.matrix); sh.setColorAt(n++, col.set(['#e2611e', '#141619', '#f2f0e7', '#c8342b'][(k + r) % 4])); } A.add(sh); A.collider(7.8, 12, -4.15, -3.7, 2);
      for (let r = 0; r < 5; r++) { const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, .03, .34), M({ color: '#6a7074', metalness: .6 })); b.position.set(9.9, .22 + r * .36, -3.9); A.add(b); }
      const cart = new THREE.Group(); const fr = new THREE.Mesh(new THREE.BoxGeometry(1.1, .05, .6), M({ color: '#3a3f44', metalness: .6 })); fr.position.y = .5; cart.add(fr); for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), M({ color: '#d0652b', roughness: .8 })); b.position.set(-.38 + (k % 4) * .25, .64 + Math.floor(k / 4) * .2, (Math.floor(k / 4) - .5) * .2); cart.add(b); } cart.position.set(8.4, 0, -1.4); A.add(cart); A.collider(7.85, 8.95, -1.7, -1.1, 1);
      const hamper = new THREE.Mesh(new THREE.CylinderGeometry(.35, .3, .8, 14), M({ color: '#5a5f66' })); hamper.position.set(11, .4, -1); A.add(hamper); const tw = new THREE.Mesh(new THREE.SphereGeometry(.33, 12, 8), M({ color: '#f2f0e7', roughness: 1 })); tw.scale.y = .45; tw.position.set(11, .82, -1); A.add(tw); A.collider(10.65, 11.35, -1.35, -.65, .9);
      const wsh = new THREE.Mesh(new THREE.BoxGeometry(.8, .95, .75), M({ color: '#e8eaec' })); wsh.position.set(11.5, .48, -2.6); A.add(wsh); A.collider(11.1, 11.9, -2.98, -2.22, 1); }
    // coaches' office: a desk with two monitors, chairs, a whiteboard with a play, a bookshelf
    { A.box(2.2, .76, .9, M({ color: '#3a2c20' }), -9.4, 0, -2.6, {}); for (const dx of [-.4, .4]) { const mon = new THREE.Mesh(new THREE.BoxGeometry(.55, .34, .04), M({ color: '#1b1f22', emissive: '#6fa8dc', emissiveIntensity: .3 })); mon.position.set(-9.4 + dx, 1.05, -2.95); A.add(mon); }
      leatherChair(-9.4, 0, -1.7, Math.PI, {}); const wb = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.4), M({ map: canvasTex(416, 224, (g, w, h) => { g.fillStyle = '#f8f8f4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#141619'; g.lineWidth = 3; g.strokeRect(20, 20, 376, 184); g.beginPath(); g.arc(208, 204, 60, Math.PI, 0); g.stroke(); g.fillStyle = '#2d6cb5'; g.font = '700 24px Inter, sans-serif'; ['X', 'X', 'X', 'O', 'O'].forEach((t, i) => g.fillText(t, 70 + i * 66, 90 + (i % 2) * 50)); g.fillStyle = '#c8342b'; g.font = '700 22px Oswald, sans-serif'; g.fillText('DEFENSE WINS', 240, 52); }) })); wb.position.set(-11.83, 1.7, -2.1); wb.rotation.y = Math.PI / 2; A.add(wb); }
  }

  return A;
}

/* ---------- BASKETBALL OFFICES: their own floor, up from the Level 2 concourse ---------- */
function buildOffices() {
  const A = new Area('offices', 'Basketball Offices', { x: 13000, z: 0 });
  A.spawns = {}; A.surface = 'tile'; A.lightPreset = 'room';
  const steel = M({ color: '#b9bec2', metalness: .85, roughness: .25 });
  const base = new THREE.Mesh(new THREE.PlaneGeometry(31.6, 32.4), M({ color: '#2a2d31', roughness: .9 })); base.rotation.x = -Math.PI / 2; base.position.set(6.5, 0, -45.45); base.receiveShadow = true; A.add(base);
  /* the offices themselves (coordinates kept from when they sat upstairs from the locker room) */
  function officeFloor() {
    const Y = 0, WH = 3.2, TOP = Y + WH, T = .2;
    const wallM = M({ map: tex('plaster', 3, 1) }), trim = M({ color: '#141619' }), oakM = M({ color: '#7a4a2a', roughness: .5 }), walnut = M({ color: '#4a2c1a', roughness: .45 }), deskTop = M({ color: '#2a2018', roughness: .4 });
    const floorPlane = (x0, x1, z0, z1, mat) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat); f.rotation.x = -Math.PI / 2; f.position.set((x0 + x1) / 2, Y + .006, (z0 + z1) / 2); f.receiveShadow = true; A.add(f); };
    const pattern = (base, stripe) => { const t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .08})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 1); } if (stripe) { g.fillStyle = stripe; g.fillRect(0, 118, w, 20); } }); t.repeat.set(4, 4); t.needsUpdate = true; return M({ map: t, roughness: 1 }); };
    // walls along x (fixed z) and along z (fixed x), with door gaps [center, width]
    const wallAlongX = (x0, x1, z, gaps = [], mat = wallM) => { let x = x0; for (const [c, w] of gaps.slice().sort((a, b) => a[0] - b[0])) { if (c - w / 2 > x) A.box(c - w / 2 - x, WH, T, mat, (x + c - w / 2) / 2, Y, z, {}); A.box(w, WH - 2.3, T, mat, c, Y + 2.3, z, { collide: false }); doorFrame(c, z, 0, w); x = c + w / 2; } if (x1 > x) A.box(x1 - x, WH, T, mat, (x + x1) / 2, Y, z, {}); };
    const wallAlongZ = (z0, z1, x, gaps = [], mat = wallM) => { let z = z0; for (const [c, w] of gaps.slice().sort((a, b) => a[0] - b[0])) { if (c - w / 2 > z) A.box(T, WH, c - w / 2 - z, mat, x, Y, (z + c - w / 2) / 2, {}); A.box(T, WH - 2.3, w, mat, x, Y + 2.3, c, { collide: false }); doorFrame(x, c, Math.PI / 2, w); z = c + w / 2; } if (z1 > z) A.box(T, WH, z1 - z, mat, x, Y, (z + z1) / 2, {}); };
    function doorFrame(x, z, ry, w) { for (const s of [-1, 1]) { const j = new THREE.Mesh(new THREE.BoxGeometry(.08, 2.3, .26), walnut); j.position.set(x + Math.cos(ry) * s * w / 2, Y + 1.15, z - Math.sin(ry) * s * w / 2); j.rotation.y = ry; A.add(j); } const h = new THREE.Mesh(new THREE.BoxGeometry(w + .16, .1, .26), walnut); h.position.set(x, Y + 2.33, z); h.rotation.y = ry; A.add(h); }
    const plate = (x, z, ry, name, title) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.7, .32), M({ map: canvasTex(448, 204, (g, w, h) => { g.fillStyle = '#141619'; g.fillRect(0, 0, w, h); g.fillStyle = '#C8A665'; g.fillRect(0, 0, w, 8); g.fillStyle = '#f2f0e7'; g.font = '700 50px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText(name.toUpperCase(), w / 2, 92); g.fillStyle = '#e2611e'; g.font = '600 30px Inter, sans-serif'; const words = title.split(' '); let line = '', y = 140; for (const wd of words) { if (g.measureText(line + wd).width > w - 30) { g.fillText(line.trim(), w / 2, y); line = ''; y += 34; } line += wd + ' '; } g.fillText(line.trim(), w / 2, y); }), roughness: .5 })); m.position.set(x, Y + 1.6, z); m.rotation.y = ry; A.add(m); };
    // a monitor that faces whoever sits at the desk: yaw is the way the person faces
    const monitorM = M({ color: '#16181b', roughness: .4 }), screenM = (c) => M({ color: '#0b0d10', emissive: c, emissiveIntensity: .55 });
    function monitor(x, y, z, yaw, w = .58, glow = '#6fa8dc') { const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(w, w * .58, .04), monitorM); body.position.y = .3; g.add(body); const sc = new THREE.Mesh(new THREE.PlaneGeometry(w - .04, w * .58 - .04), screenM(glow)); sc.position.set(0, .3, -.021); sc.rotation.y = Math.PI; g.add(sc); const st = new THREE.Mesh(new THREE.BoxGeometry(.05, .26, .05), monitorM); st.position.set(0, .13, .03); g.add(st); const ft = new THREE.Mesh(new THREE.BoxGeometry(.22, .02, .16), monitorM); ft.position.set(0, .01, .03); g.add(ft); g.position.set(x, y, z); g.rotation.y = yaw; A.add(g); }
    function officeChair(x, z, yaw, color = '#1d2024') { const g = new THREE.Group(), m = M({ color, roughness: .5 }); const seat = new THREE.Mesh(new RoundedBoxGeometry(.52, .1, .5, 2, .04), m); seat.position.y = .5; g.add(seat); const back = new THREE.Mesh(new RoundedBoxGeometry(.5, .62, .08, 2, .04), m); back.position.set(0, .88, -.24); back.rotation.x = -.1; g.add(back); const post = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .4, 8), MAT.metal); post.position.y = .28; g.add(post); for (let k = 0; k < 5; k++) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.04, .03, .3), MAT.metal); leg.position.set(Math.sin(k * 1.257) * .15, .06, Math.cos(k * 1.257) * .15); leg.rotation.y = k * 1.257; g.add(leg); } g.traverse(o => o.castShadow = true); g.position.set(x, Y, z); g.rotation.y = yaw; A.add(g); A.collider(x - .3, x + .3, z - .3, z + .3, Y + 1.1, Y); }
    function guestChair(x, z, yaw) { const g = new THREE.Group(), m = M({ color: '#3a2c20', roughness: .5 }), c = M({ color: '#e2611e', roughness: .6 }); const seat = new THREE.Mesh(new RoundedBoxGeometry(.5, .1, .48, 2, .03), c); seat.position.y = .46; g.add(seat); const back = new THREE.Mesh(new RoundedBoxGeometry(.5, .42, .06, 2, .02), m); back.position.set(0, .74, -.22); g.add(back); for (const [a, b] of [[-.21, -.19], [.21, -.19], [-.21, .19], [.21, .19]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .46, 6), m); l.position.set(a, .23, b); g.add(l); } g.position.set(x, Y, z); g.rotation.y = yaw; A.add(g); A.collider(x - .28, x + .28, z - .28, z + .28, Y + 1, Y); }
    // a desk with the computer facing the person; (x, z) = desk centre, yaw = the way the person sitting there faces
    function desk(x, z, yaw, { w = 1.6, d = .75, monitors = 1, name = null, chair = true, glow = '#6fa8dc', exec = false } = {}) {
      const g = new THREE.Group(); const top = new THREE.Mesh(new THREE.BoxGeometry(w, .05, d), exec ? walnut : deskTop); top.position.y = .74; g.add(top);
      const modesty = new THREE.Mesh(new THREE.BoxGeometry(w - .06, .55, .03), exec ? walnut : oakM); modesty.position.set(0, .45, d / 2 - .03); g.add(modesty); // the front panel, on the far side from the person
      for (const s of [-1, 1]) { const ped = new THREE.Mesh(new THREE.BoxGeometry(exec ? .45 : .06, .72, d - .04), exec ? walnut : oakM); ped.position.set(s * (w / 2 - (exec ? .23 : .03)), .36, 0); g.add(ped); }
      g.traverse(o => o.castShadow = true); g.position.set(x, Y, z); g.rotation.y = yaw; A.add(g);
      const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const at = (along, across, y) => [x + fx * along + rx * across, y, z + fz * along + rz * across];
      for (let k = 0; k < monitors; k++) { const off = monitors === 1 ? 0 : (k - (monitors - 1) / 2) * .62; const [mx, my, mz] = at(d / 2 - .2, off, Y + .765); monitor(mx, my, mz, yaw, .58, glow); }
      const [kx, ky, kz] = at(-.05, 0, Y + .775); const kb = new THREE.Mesh(new THREE.BoxGeometry(.42, .02, .14), monitorM); kb.position.set(kx, ky, kz); kb.rotation.y = yaw; A.add(kb);
      const [mx2, , mz2] = at(-.05, .32, 0); const mouse = new THREE.Mesh(new THREE.BoxGeometry(.06, .025, .1), monitorM); mouse.position.set(mx2, Y + .775, mz2); mouse.rotation.y = yaw; A.add(mouse);
      if (name) { const [nx, , nz] = at(d / 2 - .08, -w / 2 + .3, 0); const np = new THREE.Mesh(new THREE.BoxGeometry(.36, .08, .04), M({ map: signTex(name, { bg: '#C8A665', fg: '#141619', w: 256, h: 56, font: '700 34px Oswald, sans-serif' }) })); np.position.set(nx, Y + .81, nz); np.rotation.y = yaw + Math.PI; A.add(np); }
      if (Math.random() < .8) { const [cx, , cz] = at(.05, w / 2 - .25, 0); const cup = new THREE.Mesh(new THREE.CylinderGeometry(.04, .035, .11, 10), M({ color: ['#e2611e', '#f2f0e7', '#141619'][Math.floor(Math.random() * 3)] })); cup.position.set(cx, Y + .82, cz); A.add(cup); }
      if (chair) { const [cx, , cz] = at(-.75, 0, 0); officeChair(cx, cz, yaw); }
      const along = Math.abs(fx) > .5; if (along) A.collider(x - d / 2, x + d / 2, z - w / 2, z + w / 2, Y + .8, Y); else A.collider(x - w / 2, x + w / 2, z - d / 2, z + d / 2, Y + .8, Y);
    }
    const shelf = (x, z, ry, len = 1.6, full = true) => { const g = new THREE.Group(); const box = new THREE.Mesh(new THREE.BoxGeometry(len, 1.9, .34), walnut); box.position.y = .95; g.add(box); const cols = ['#7a2430', '#2d5fb5', '#e2611e', '#141619', '#c8a665', '#3a9d5d', '#f2f0e7'];
      for (let r = 0; r < 4; r++) { let bx = -len / 2 + .08; while (bx < len / 2 - .12) { const bw = .04 + Math.random() * .05, bh = .2 + Math.random() * .1; if (full || Math.random() < .6) { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, .22), M({ color: cols[Math.floor(Math.random() * cols.length)], roughness: .8 })); b.position.set(bx + bw / 2, .2 + r * .44 + bh / 2, .07); g.add(b); } bx += bw + .004; if (Math.random() < .08) { const ball = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 8), M({ color: '#c4561c' })); ball.position.set(bx + .12, .2 + r * .44 + .11, .08); g.add(ball); bx += .26; } } }
      g.position.set(x, Y, z); g.rotation.y = ry; A.add(g); const al = Math.abs(Math.sin(ry)) > .5; if (al) A.collider(x - .2, x + .2, z - len / 2, z + len / 2, Y + 1.9, Y); else A.collider(x - len / 2, x + len / 2, z - .2, z + .2, Y + 1.9, Y); };
    const frame = (x, y, z, ry, w, h, draw) => { const f = new THREE.Mesh(new THREE.BoxGeometry(w + .08, h + .08, .03), trim); f.position.set(x, Y + y, z); f.rotation.y = ry; A.add(f); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M({ map: canvasTex(Math.round(w * 200), Math.round(h * 200), draw), roughness: .6 })); p.position.set(x + Math.sin(ry) * .018, Y + y, z + Math.cos(ry) * .018); p.rotation.y = ry; A.add(p); };
    const teamPhoto = (g, w, h) => { g.fillStyle = '#2a2d30'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9a26a'; g.fillRect(0, h * .7, w, h * .3); for (let k = 0; k < 12; k++) { const px = w * (.06 + k * .08), py = h * (.35 + (k % 2) * .12); g.fillStyle = k % 3 ? '#e2611e' : '#f2f0e7'; g.fillRect(px, py, w * .05, h * .35); g.fillStyle = '#c9976f'; g.beginPath(); g.arc(px + w * .025, py - h * .04, w * .022, 0, 7); g.fill(); } };
    const diploma = (g, w, h) => { g.fillStyle = '#f4efe2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#C8A665'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#3a2c20'; g.font = `700 ${Math.round(h * .12)}px Georgia, serif`; g.textAlign = 'center'; g.fillText('Bachelor of Science', w / 2, h * .42); g.font = `500 ${Math.round(h * .08)}px Georgia, serif`; g.fillText('Awarded with honors', w / 2, h * .6); g.fillStyle = '#c8342b'; g.beginPath(); g.arc(w * .82, h * .78, h * .08, 0, 7); g.fill(); };
    const playBoard = (title) => (g, w, h) => { g.fillStyle = '#f8f8f4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#141619'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20); g.beginPath(); g.arc(w / 2, h - 10, h * .3, Math.PI, 0); g.stroke(); g.strokeRect(w / 2 - w * .12, h * .5, w * .24, h * .5 - 10); g.fillStyle = '#2d6cb5'; g.font = `700 ${Math.round(h * .1)}px Inter, sans-serif`; for (let k = 0; k < 5; k++) g.fillText(String(k + 1), w * (.2 + k * .15), h * (.35 + (k % 2) * .18)); g.strokeStyle = '#c8342b'; g.beginPath(); g.moveTo(w * .2, h * .35); g.quadraticCurveTo(w * .4, h * .15, w * .6, h * .4); g.lineTo(w * .7, h * .6); g.stroke(); g.fillStyle = '#c8342b'; g.font = `700 ${Math.round(h * .09)}px Oswald, sans-serif`; g.fillText(title, w * .62, h * .16); };
    const plant = (x, z) => { const pot = new THREE.Mesh(new THREE.CylinderGeometry(.24, .18, .45, 12), M({ color: '#141619' })); pot.position.set(x, Y + .22, z); A.add(pot); for (let k = 0; k < 6; k++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(.18 + Math.random() * .1, 0), MAT.leaf); l.position.set(x + (Math.random() - .5) * .25, Y + .6 + k * .16, z + (Math.random() - .5) * .25); A.add(l); } A.collider(x - .25, x + .25, z - .25, z + .25, Y + 1.5, Y); };
    const rug = (x, z, w, d, color) => { const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M({ color, roughness: 1 })); r.rotation.x = -Math.PI / 2; r.position.set(x, Y + .01, z); A.add(r); };
    const wallTV = (x, z, ry, w = 1.6) => { const t = new THREE.Mesh(new THREE.BoxGeometry(w, w * .58, .06), monitorM); t.position.set(x, Y + 1.85, z); t.rotation.y = ry; A.add(t); const sc = new THREE.Mesh(new THREE.PlaneGeometry(w - .06, w * .58 - .06), M({ color: '#0b0d10', emissive: '#284a7a', emissiveIntensity: .4 })); sc.position.set(x + Math.sin(ry) * .032, Y + 1.85, z + Math.cos(ry) * .032); sc.rotation.y = ry; A.add(sc); };
    const windowView = (x, z, ry, w, h, draw) => { const view = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M({ map: canvasTex(Math.round(w * 160), Math.round(h * 160), draw), emissive: '#ffffff', emissiveIntensity: .0 })); view.material.emissiveMap = view.material.map; view.material.emissiveIntensity = .8; view.position.set(x, Y + 1.75, z); view.rotation.y = ry; A.add(view);
      for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.06, h + .1, .1), trim); m.position.set(x + Math.cos(ry) * s * w / 2 + Math.sin(ry) * .03, Y + 1.75, z - Math.sin(ry) * s * w / 2 + Math.cos(ry) * .03); m.rotation.y = ry; A.add(m); } for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w + .1, .06, .1), trim); m.position.set(x + Math.sin(ry) * .03, Y + 1.75 + s * h / 2, z + Math.cos(ry) * .03); m.rotation.y = ry; A.add(m); } const mid = new THREE.Mesh(new THREE.BoxGeometry(.04, h, .06), trim); mid.position.set(x + Math.sin(ry) * .03, Y + 1.75, z + Math.cos(ry) * .03); mid.rotation.y = ry; A.add(mid); const sill = new THREE.Mesh(new THREE.BoxGeometry(w + .2, .05, .2), trim); sill.position.set(x + Math.sin(ry) * .08, Y + 1.75 - h / 2 - .05, z + Math.cos(ry) * .08); sill.rotation.y = ry; A.add(sill); };
    const campusView = (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7fb2dc'); gr.addColorStop(1, '#d8e8f2'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#8a4a2a'; g.fillRect(w * .1, h * .45, w * .35, h * .4); g.fillStyle = '#5a7a3a'; for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(w * (k / 7), h * .8, h * .14, 0, 7); g.fill(); } g.fillStyle = '#6a9c44'; g.fillRect(0, h * .85, w, h * .15); };
    const stadiumView = (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6fa3d0'); gr.addColorStop(1, '#dfeaf2'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#b45a2e'; g.fillRect(0, h * .18, w, h * .5); g.fillStyle = '#e1d2ad'; for (let x = 0; x < w; x += w / 6) g.fillRect(x, h * .18, w * .025, h * .5); g.fillRect(0, h * .2, w, h * .03);
      g.fillStyle = '#e2611e'; for (let r = 0; r < 9; r++) { g.fillStyle = r % 2 ? '#e2611e' : '#c9501a'; g.fillRect(0, h * (.3 + r * .035), w, h * .03); }
      g.fillStyle = '#3f8a3a'; g.fillRect(0, h * .66, w, h * .34); g.fillStyle = '#4c9a44'; for (let x = 0; x < w; x += w / 10) g.fillRect(x, h * .66, w / 20, h * .34); g.strokeStyle = '#f2f0e7'; g.lineWidth = 3; for (let k = 1; k < 10; k++) { g.beginPath(); g.moveTo(w * k / 10, h * .66); g.lineTo(w * k / 10 + (k - 5) * 8, h); g.stroke(); }
      g.fillStyle = '#3a3f44'; for (const x of [.12, .88]) { g.fillRect(w * x, h * .02, w * .015, h * .3); g.fillStyle = '#f4f6ff'; g.fillRect(w * x - w * .04, h * .01, w * .095, h * .05); g.fillStyle = '#3a3f44'; }
      g.fillStyle = '#141619'; g.fillRect(w * .38, h * .06, w * .24, h * .1); g.fillStyle = '#f2f0e7'; g.font = `700 ${Math.round(h * .06)}px Oswald, sans-serif`; g.textAlign = 'center'; g.fillText('BOONE PICKENS STADIUM', w / 2, h * .135); };

    // structure: the stairwell from the locker room, the floor slab, the ceiling
    const ce = new THREE.Mesh(new THREE.PlaneGeometry(31.6, 37.3), M({ color: '#f2f0ea', emissive: '#ffffff', emissiveIntensity: .25 })); ce.rotation.x = Math.PI / 2; ce.position.set(6.5, TOP, -42.8); A.add(ce);
    for (let z = -32; z > -60; z -= 3.5) for (const x of [1.6, -4.5, 6.5, 12, 18]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, .04, .6), MAT.lightPanel); p.position.set(x, TOP - .02, z); A.add(p); }
    for (const [x, z] of [[1.6, -40], [-4.5, -41], [7.6, -46], [10, -55]]) { const l = new THREE.PointLight('#fff4e4', 9, 9, 1.6); l.position.set(x, TOP - .4, z); A.add(l); A.lights.push(l); }
    // the hallway
    floorPlane(.1, 3.1, -51, -29.4, pattern('#3a3d42', '#e2611e'));
    wallAlongZ(-51, -29.4, .1, [[-32.8, 1.1], [-41, 1.1]]);                                           // left side: James Miller, The Trenches
    wallAlongZ(-50, -29.4, 3.1, [[-31.6, 1.1], [-34.9, 1.1], [-38.3, 1.1], [-44.6, 1.4]]);          // right side: Keiton Page, Dana Valentine, Lou Gudino, conference room
    wallAlongX(.1, 3.1, -51); // the end of the hall
    frame(1.6, 1.7, -50.88, 0, 2.4, 1.3, (g, w, h) => { g.fillStyle = '#141619'; g.fillRect(0, 0, w, h); g.fillStyle = '#e2611e'; g.font = `700 ${Math.round(h * .2)}px Oswald, sans-serif`; g.textAlign = 'center'; g.fillText('COWBOY BASKETBALL', w / 2, h * .45); g.fillStyle = '#f2f0e7'; g.font = `500 ${Math.round(h * .09)}px Inter, sans-serif`; g.fillText('Stillwater, Oklahoma · Gallagher-Iba Arena', w / 2, h * .66); });
    for (let k = 0; k < 2; k++) { frame(.22, 1.75, -45.7 - k * 1.25, Math.PI / 2, .9, .6, teamPhoto); }
    plate(.22, -33.9, Math.PI / 2, 'James Miller', 'Associate Head Coach');
    plate(.22, -42.1, Math.PI / 2, 'The Trenches', 'Graduate Assistants · Scouting & Analytics');
    plate(2.98, -30.6, -Math.PI / 2, 'Keiton Page', 'Assistant Coach'); plate(2.98, -33.9, -Math.PI / 2, 'Dana Valentine', 'Assistant Coach · Offensive Coordinator'); plate(2.98, -37.3, -Math.PI / 2, 'Lou Gudino', 'Assistant Coach'); plate(2.98, -43.4, -Math.PI / 2, 'Conference Room', 'Cowboy Basketball');
    // left block: James Miller (z -29.4..-37), The Trenches (-37..-45), restrooms (-45..-51); right block: three offices and the conference room
    wallAlongX(-9, .1, -37); wallAlongX(-9, .1, -45); wallAlongZ(-51, -29.4, -9);
    wallAlongX(-9, .1, -29.4); wallAlongX(3.1, 9.5, -29.4); wallAlongX(3.1, 9.5, -33.2); wallAlongX(3.1, 9.5, -38 + 1.4); wallAlongX(3.1, 9.5, -38 - 2); wallAlongZ(-41.4, -29.4, 9.5);
    wallAlongX(3.1, 12, -41.4); wallAlongZ(-50, -41.4, 12);
    // restroom doors at the end of the left side (not open)
    { const d = new THREE.Mesh(new THREE.PlaneGeometry(.95, 2.1), walnut); d.position.set(.21, Y + 1.05, -49.6); d.rotation.y = Math.PI / 2; A.add(d); plate(.22, -48.4, Math.PI / 2, 'Restrooms', 'Staff'); }

    /* James Miller — Associate Head Coach */
    { floorPlane(-9, .1, -37, -29.4, pattern('#4a5560'));
      desk(-6.2, -33.2, Math.PI / 2, { w: 1.9, d: .85, monitors: 2, exec: true, name: 'J. MILLER' }); // he faces the door (east)
      guestChair(-4.4, -32.6, -Math.PI / 2); guestChair(-4.4, -33.8, -Math.PI / 2);
      shelf(-8.75, -33.2, Math.PI / 2, 2.2); frame(-8.85, 2.65, -33.2, Math.PI / 2, 1.6, .45, (g, w, h) => { g.fillStyle = '#e2611e'; g.fillRect(0, 0, w, h); g.fillStyle = '#141619'; g.font = `700 ${Math.round(h * .5)}px Oswald, sans-serif`; g.textAlign = 'center'; g.fillText('DEFEND · REBOUND · REPEAT', w / 2, h * .68); });
      windowView(-4.6, -29.52, Math.PI, 2.6, 1.3, campusView);
      frame(-8.85, 1.9, -30.8, Math.PI / 2, .7, .5, diploma); frame(-8.85, 1.9, -35.6, Math.PI / 2, .9, .6, teamPhoto);
      frame(-1.2, 1.8, -36.88, Math.PI, 2, 1.1, playBoard('PRESS BREAK'));
      wallTV(-7.6, -29.52, Math.PI);
      plant(-.6, -30.1); rug(-5.5, -33.2, 3.4, 2.6, '#2a3a4a');
      const coat = new THREE.Mesh(new THREE.CylinderGeometry(.03, .04, 1.8, 8), walnut); coat.position.set(-.6, Y + .9, -36.3); A.add(coat); const jk = new THREE.Mesh(new THREE.BoxGeometry(.4, .7, .2), M({ color: '#e2611e' })); jk.position.set(-.6, Y + 1.35, -36.15); A.add(jk); }

    /* The Trenches — the graduate assistants' and analysts' room. Walking in (heading west): back wall x -9, front wall x 0.1, left wall z -37, right wall z -45. */
    { floorPlane(-9, .1, -45, -37, pattern('#3a4048'));
      desk(-8.2, -38.5, -Math.PI / 2, { name: 'J. RUTHERFORD', monitors: 2, glow: '#7fd0a0' });        // Jordan: back-left corner, facing the back wall
      desk(-5.6, -37.45, 0, { name: 'Z. BENN', w: 1.5 });                                                  // Zach: against the left wall, in front of Jordan's
      desk(-4.7, -40.4, -Math.PI / 2, { name: 'T. CARON', w: 1.5 });                                      // Tyler: parallel to the front wall, in front of Jordan's
      desk(-8.2, -43.5, -Math.PI / 2, { name: 'B. PRIESS', monitors: 2, glow: '#ffb070' });             // Brady: in line with Jordan's, on the right side
      desk(-5.6, -44.55, Math.PI, { name: 'E. HUNTER', w: 1.5 });                                         // Eric: on the right wall, opposite Zach
      // "THE TRENCHES" painted on the back wall, a scouting board, film binders, a mini fridge, a couch by the door
      frame(-8.88, 2.55, -41, Math.PI / 2, 3.2, .55, (g, w, h) => { g.fillStyle = '#141619'; g.fillRect(0, 0, w, h); g.fillStyle = '#e2611e'; g.font = `700 ${Math.round(h * .7)}px Oswald, sans-serif`; g.textAlign = 'center'; g.fillText('THE TRENCHES', w / 2, h * .76); });
      frame(-.02 - .1, 1.7, -38.4, -Math.PI / 2, 1.8, 1.1, (g, w, h) => { g.fillStyle = '#f8f8f4'; g.fillRect(0, 0, w, h); g.fillStyle = '#141619'; g.font = `700 ${Math.round(h * .1)}px Oswald, sans-serif`; g.fillText('SCOUTING BOARD', 12, h * .14); g.font = `500 ${Math.round(h * .075)}px Inter, sans-serif`; ['Opponent A · pick & roll heavy', 'Opponent B · zone, 2-3', 'Opponent C · runs in transition', 'Late-game sets: 4', 'Film due Thu 6 AM'].forEach((t, i) => g.fillText(t, 14, h * (.3 + i * .14))); });
      shelf(-.4 - .1, -43.4, -Math.PI / 2, 1.6, false);
      const fridge = new THREE.Mesh(new THREE.BoxGeometry(.5, .85, .5), M({ color: '#2a2d30' })); fridge.position.set(-2.4, Y + .43, -44.6); A.add(fridge); A.collider(-2.65, -2.15, -44.85, -44.35, Y + .9, Y);
      for (let k = 0; k < 6; k++) { const can = new THREE.Mesh(new THREE.CylinderGeometry(.033, .033, .12, 8), M({ color: ['#3a9d5d', '#141619', '#e2611e'][k % 3] })); can.position.set(-2.55 + (k % 3) * .14, Y + .92, -44.6 + Math.floor(k / 3) * .14); A.add(can); }
      wallTV(-4.7, -44.88, 0, 1.4);
      for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.06, .3, .24), M({ color: ['#141619', '#e2611e', '#2d6cb5'][k % 3] })); b.position.set(-8.5 + k * .07, Y + .93, -39.4); A.add(b); }
      const head = new THREE.Mesh(new THREE.TorusGeometry(.09, .02, 6, 14, Math.PI), monitorM); head.position.set(-7.9, Y + .82, -38.9); head.rotation.set(-Math.PI / 2, 0, 0); A.add(head); }

    /* right side: Keiton Page, Dana Valentine, Lou Gudino */
    const smallOffice = (z0, z1, who, tag, theme) => { const zc = (z0 + z1) / 2; floorPlane(3.1, 9.5, z1, z0, pattern(theme.floor));
      desk(7.4, zc, -Math.PI / 2, { name: tag, monitors: theme.monitors || 1, exec: true });   // facing the door (west)
      guestChair(5.6, zc - .5, Math.PI / 2); guestChair(5.6, zc + .5, Math.PI / 2);
      shelf(9.25, zc, -Math.PI / 2, 1.8); frame(9.38, 2.65, zc, -Math.PI / 2, 1.5, .4, (g, w, h) => { g.fillStyle = theme.banner; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f0e7'; g.font = `700 ${Math.round(h * .5)}px Oswald, sans-serif`; g.textAlign = 'center'; g.fillText(theme.motto, w / 2, h * .68); });
      frame(6.3, 1.8, z0 - .12, Math.PI, 1.6, .95, playBoard(theme.play)); frame(5, 1.9, z1 + .12, 0, .7, .5, diploma); frame(7.4, 1.9, z1 + .12, 0, .9, .6, teamPhoto);
      plant(3.5, z1 + .4); rug(6.4, zc, 2.8, 2, theme.rug); if (theme.ball) { const b = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), M({ color: '#c4561c' })); b.position.set(8.3, Y + .12, z1 + .35); A.add(b); } };
    smallOffice(-29.4, -33.2, 'Keiton Page', 'K. PAGE', { floor: '#4a5560', banner: '#e2611e', motto: 'SHOOTERS SHOOT', play: 'FLOPPY', rug: '#3a2c20', ball: true });
    smallOffice(-33.2, -36.6, 'Dana Valentine', 'D. VALENTINE', { floor: '#545c66', banner: '#141619', motto: 'DO YOUR JOB', play: 'BLOB 1', rug: '#2a3a4a' });
    smallOffice(-36.6, -40, 'Lou Gudino', 'L. GUDINO', { floor: '#4a5560', banner: '#e2611e', motto: 'DEFENSE TRAVELS', play: 'SHELL DRILL', rug: '#1d3b30', monitors: 2, ball: true });
    floorPlane(3.1, 9.5, -41.4, -40, wallM);

    /* Conference room: a big table, chairs all around, a TV, a whiteboard; a door on the left (north) to the front office */
    { floorPlane(3.1, 12, -50, -41.4, M({ map: tex('wood', 3, 3), roughness: .45 }));
      const tbl = new THREE.Mesh(new RoundedBoxGeometry(6, .08, 2, 3, .03), walnut); tbl.position.set(7.9, Y + .76, -45.7); tbl.castShadow = true; A.add(tbl);
      for (const x of [5.8, 7.9, 10]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .72, 1.2), walnut); b.position.set(x, Y + .36, -45.7); A.add(b); }
      A.collider(4.9, 10.9, -46.7, -44.7, Y + .8, Y);
      for (let k = 0; k < 6; k++) { officeChair(5.4 + k * 1, -44.15, Math.PI, '#2a1810'); officeChair(5.4 + k * 1, -47.25, 0, '#2a1810'); }
      officeChair(4.3, -45.7, Math.PI / 2, '#2a1810'); officeChair(11.5, -45.7, -Math.PI / 2, '#2a1810');
      const tv = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.4, 2.4), monitorM); tv.position.set(11.86, Y + 1.8, -45.7); A.add(tv); const sc = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.3), M({ map: canvasTex(460, 260, (g, w, h) => { g.fillStyle = '#1d3557'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f0e7'; g.font = '700 36px Oswald, sans-serif'; g.fillText('GAME PLAN', 20, 50); g.font = '500 22px Inter, sans-serif'; ['Rebound margin: +6', 'Turnovers under 12', 'Paint touches every trip', 'Win the 4-minute segments'].forEach((t, i) => g.fillText('• ' + t, 24, 100 + i * 36)); }), emissive: '#ffffff', emissiveIntensity: .0 })); sc.material.emissiveMap = sc.material.map; sc.material.emissiveIntensity = .6; sc.position.set(11.81, Y + 1.8, -45.7); sc.rotation.y = -Math.PI / 2; A.add(sc);
      frame(7.9, 1.7, -41.52, Math.PI, 3.4, 1.3, playBoard('LATE GAME: ATO'));
      for (let k = 0; k < 6; k++) { const pad = new THREE.Mesh(new THREE.BoxGeometry(.22, .01, .3), M({ color: '#f2e6a0' })); pad.position.set(5.4 + k * 1, Y + .81, -45.15 - (k % 2) * 1.1); A.add(pad); }
      const phone = new THREE.Mesh(new THREE.CylinderGeometry(.14, .16, .04, 3), monitorM); phone.position.set(7.9, Y + .82, -45.7); A.add(phone);
      plate(5.9, -49.88, 0, 'Front Office', 'Reception'); }
    wallAlongX(3.1, 12, -50, [[4.6, 1.1]]);

    /* Front office suite: Pam at reception, Steve Lutz's office behind her, Alannah's desk, the kitchen and Scott Sutton's office on the left */
    floorPlane(3.1, 22.2, -55, -50, pattern('#5a4636'));
    wallAlongX(12, 22.2, -50); wallAlongZ(-55, -50, 22.2); wallAlongZ(-61.5, -50, 3.1);
    wallAlongX(3.1, 13.5, -55, [[6.6, 1.2]]); wallAlongX(17.5, 22.2, -55, [[19.8, 1.1]]);
    // Pam's reception desk, facing the conference-room door
    { const rd = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.05, .7, 3, .04), walnut); rd.position.set(6.6, Y + .52, -52.2); A.add(rd); const top = new THREE.Mesh(new THREE.BoxGeometry(2.7, .05, .8), M({ color: '#ecebe6', roughness: .3 })); top.position.set(6.6, Y + 1.07, -52.2); A.add(top); A.collider(5.3, 7.9, -52.6, -51.8, Y + 1.1, Y);
      const lowDesk = new THREE.Mesh(new THREE.BoxGeometry(2.4, .05, .6), deskTop); lowDesk.position.set(6.6, Y + .74, -52.75); A.add(lowDesk);
      monitor(6.4, Y + .765, -52.6, 0); officeChair(6.6, -53.55, 0);
      const ph = new THREE.Mesh(new THREE.BoxGeometry(.2, .06, .16), monitorM); ph.position.set(7.2, Y + .79, -52.85); A.add(ph);
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(.06, .05, .2, 10), M({ color: '#f2f0e7' })); fl.position.set(5.6, Y + 1.18, -52.2); A.add(fl); for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), M({ color: ['#e2611e', '#f2c14e', '#d94d6a'][k % 3] })); f.position.set(5.6 + (Math.random() - .5) * .12, Y + 1.33 + Math.random() * .08, -52.2 + (Math.random() - .5) * .12); A.add(f); }
      const np = new THREE.Mesh(new THREE.PlaneGeometry(.6, .16), M({ map: signTex('PAM · RECEPTION', { bg: '#141619', fg: '#C8A665', w: 384, h: 100, font: '700 52px Oswald, sans-serif' }) })); np.position.set(6.6, Y + .82, -51.84); A.add(np);
      for (const x of [9.8, 10.6]) guestChair(x, -50.55, Math.PI); const ct = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .45, 14), walnut); ct.position.set(10.2, Y + .22, -51.4); A.add(ct); for (let k = 0; k < 3; k++) { const mg = new THREE.Mesh(new THREE.BoxGeometry(.22, .01, .3), M({ color: ['#e2611e', '#2d6cb5', '#f2f0e7'][k] })); mg.position.set(10.1 + k * .08, Y + .46 + k * .011, -51.4); mg.rotation.y = k * .4; A.add(mg); }
      sign(A, 'COWBOY BASKETBALL', 3.4, .5, 6.6, Y + 2.7, -54.88, 0, { bg: '#141619', fg: '#e2611e', w: 1024, h: 150, font: '700 96px Oswald, sans-serif' }); }
    // Steve Lutz — Head Coach: a window to Boone Pickens Stadium
    { floorPlane(3.1, 13.5, -61.5, -55, pattern('#3a4a5a')); wallAlongX(3.1, 13.5, -61.5); wallAlongZ(-61.5, -55, 13.5);
      windowView(8.3, -61.38, 0, 5, 1.8, stadiumView);
      desk(8.3, -59.4, 0, { w: 2.4, d: .95, monitors: 2, exec: true, name: 'COACH LUTZ', chair: false }); officeChair(8.3, -60.25, 0, '#2a1810'); // he faces the door, the stadium behind him
      guestChair(7.6, -57.9, Math.PI); guestChair(9, -57.9, Math.PI);
      // a leather couch and coffee table, a trophy case, plays, photos, a TV, plants
      const sofa2 = new THREE.Mesh(new RoundedBoxGeometry(2.4, .45, .9, 3, .08), M({ color: '#4a2a1d', roughness: .38 })); sofa2.position.set(12.9, Y + .32, -58.3); sofa2.rotation.y = Math.PI / 2; A.add(sofa2); const sb = new THREE.Mesh(new RoundedBoxGeometry(2.4, .6, .25, 3, .08), M({ color: '#4a2a1d', roughness: .38 })); sb.position.set(13.25, Y + .7, -58.3); sb.rotation.y = Math.PI / 2; A.add(sb); A.collider(12.4, 13.4, -59.5, -57.1, Y + 1, Y);
      const ctab = new THREE.Mesh(new RoundedBoxGeometry(.6, .4, 1.2, 2, .03), walnut); ctab.position.set(11.6, Y + .2, -58.3); A.add(ctab); A.collider(11.3, 11.9, -58.9, -57.7, Y + .45, Y);
      const tc = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, .45), walnut); tc.position.set(4.4, Y + .9, -61.1); A.add(tc); A.collider(3.3, 5.5, -61.4, -60.8, Y + 1.8, Y); for (let k = 0; k < 4; k++) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, .3 + (k % 2) * .15, 12), MAT.brass); cup.position.set(3.65 + k * .5, Y + 1.97, -61.05); A.add(cup); }
      frame(3.22, 1.8, -57.2, Math.PI / 2, 2.2, 1.2, playBoard('HORNS FLARE')); frame(3.22, 1.85, -59.6, Math.PI / 2, .9, .6, teamPhoto); frame(10.5, 2.2, -55.12, Math.PI, 1, .7, diploma);
      wallTV(13.38, -56.2, -Math.PI / 2, 1.3); rug(8.3, -58.5, 4, 2.8, '#7a2430'); plant(12.9, -60.8); plant(3.6, -55.6);
      plate(5.6, -54.88, 0, 'Steve Lutz', 'Head Coach'); }
    // Alannah's desk out in the suite, the kitchen area beside it, then Scott Sutton's office
    { desk(12.6, -52.2, 0, { name: 'A. YEATS', monitors: 2, w: 1.8, chair: false }); officeChair(12.6, -52.95, 0);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.3, .5), M({ color: '#5a5f66', metalness: .4 })); cab.position.set(14.1, Y + .65, -50.4); A.add(cab); A.collider(13.65, 14.55, -50.65, -50.15, Y + 1.3, Y);
      plate(12.6, -50.12, 0, 'Alannah Yeats', 'Director of Basketball Operations'); }
    { // kitchen: counter, sink, fridge, microwave, coffee, a small table
      floorPlane(13.5, 17.5, -59.5, -55, M({ map: tex('tile', 3, 3), roughness: .35 })); wallAlongX(13.5, 17.5, -59.5); wallAlongZ(-59.5, -55, 17.5);
      A.box(3.8, .9, .65, oakM, 15.5, Y, -59.1, {}); A.box(3.9, .05, .7, M({ color: '#ecebe6', roughness: .3 }), 15.5, Y + .9, -59.1, { collide: false });
      for (let k = 0; k < 4; k++) { const up = new THREE.Mesh(new THREE.BoxGeometry(.9, .7, .35), oakM); up.position.set(14.1 + k * .93, Y + 2.1, -59.25); A.add(up); }
      const sink = new THREE.Mesh(new THREE.BoxGeometry(.55, .05, .4), M({ color: '#b9bec2', metalness: .8 })); sink.position.set(15.2, Y + .93, -59.1); A.add(sink); const tap = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .3, 8), steel); tap.position.set(15.2, Y + 1.08, -59.3); A.add(tap);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(.85, 1.9, .75), M({ color: '#c8cdd0', metalness: .7, roughness: .3 })); fr.position.set(17.0, Y + .95, -57.6); A.add(fr); A.collider(16.55, 17.45, -58, -57.2, Y + 1.9, Y);
      const mw = new THREE.Mesh(new THREE.BoxGeometry(.55, .32, .4), monitorM); mw.position.set(16.3, Y + 1.1, -59.1); A.add(mw); const cm = new THREE.Mesh(new THREE.BoxGeometry(.3, .4, .3), M({ color: '#141619' })); cm.position.set(14.2, Y + 1.12, -59.1); A.add(cm);
      for (let k = 0; k < 4; k++) { const mug = new THREE.Mesh(new THREE.CylinderGeometry(.045, .04, .1, 10), M({ color: ['#e2611e', '#f2f0e7', '#141619', '#e2611e'][k] })); mug.position.set(13.85 + k * .12, Y + .98, -58.9); A.add(mug); }
      const tb = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .04, 20), M({ color: '#ecebe6' })); tb.position.set(15, Y + .75, -56.8); A.add(tb); const tp = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, .74, 8), steel); tp.position.set(15, Y + .37, -56.8); A.add(tp); A.collider(14.6, 15.4, -57.2, -56.4, Y + .8, Y);
      for (const [x, z, ry] of [[14.2, -56.8, Math.PI / 2], [15.8, -56.8, -Math.PI / 2]]) guestChair(x, z, ry);
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(.15, 12, 6, 0, 6.3, Math.PI / 2, Math.PI / 2), M({ color: '#f2f0e7', side: THREE.DoubleSide })); bowl.position.set(15, Y + .9, -56.8); A.add(bowl);
      const wc = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .45, 14), M({ color: '#9fd0f0', transparent: true, opacity: .7 })); wc.position.set(13.85, Y + 1.25, -55.6); A.add(wc); const wcb = new THREE.Mesh(new THREE.BoxGeometry(.35, 1, .35), M({ color: '#f2f0e7' })); wcb.position.set(13.85, Y + .5, -55.6); A.add(wcb); A.collider(13.6, 14.1, -55.85, -55.35, Y + 1.5, Y);
      sign(A, 'KITCHEN', 1.6, .3, 15.5, Y + 2.85, -59.38, 0, { bg: '#141619', fg: '#C8A665', w: 512, h: 96, font: '700 64px Oswald, sans-serif' }); }
    // Scott Sutton — Special Assistant to the Head Coach
    { floorPlane(17.5, 22.2, -61.5, -55, pattern('#4a5560')); wallAlongX(17.5, 22.2, -61.5); wallAlongZ(-61.5, -55, 22.2);
      desk(19.85, -59.6, 0, { name: 'S. SUTTON', monitors: 1, exec: true, chair: false }); officeChair(19.85, -60.45, 0); // he faces the door
      guestChair(19.3, -57.9, Math.PI); guestChair(20.4, -57.9, Math.PI);
      shelf(21.95, -58.2, -Math.PI / 2, 2); frame(17.62, 1.85, -58.2, Math.PI / 2, 1.7, 1, playBoard('MOTION O')); frame(19.85, 1.9, -61.38, 0, 1, .65, teamPhoto); frame(18.2, 2.1, -55.12, Math.PI, .7, .5, diploma);
      windowView(21.5, -61.36, 0, 1.2, 1.2, campusView); plant(17.9, -61); rug(19.85, -58.6, 2.8, 2.2, '#3a2c20');
      plate(18.6, -54.88, 0, 'Scott Sutton', 'Special Assistant to the Head Coach'); }
  }
  /* ===== seating: rounded leather recliners and a sectional, facing a big TV on the COWBOY BASKETBALL wall ===== */
  officeFloor();
  // the way in: glass doors at the start of the hallway, from the Level 2 concourse
  const T = .2, wallM = M({ map: tex('plaster', 3, 1) });
  A.box(3, 3.2, T, wallM, 1.6, 0, -29.3, { cast: false });
  { const fr = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.4, .05), MAT.black); fr.position.set(1.6, 1.2, -29.42); A.add(fr); const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.25), MAT.warmGlass); gl.position.set(1.6, 1.15, -29.45); gl.rotation.y = Math.PI; A.add(gl); }
  sign(A, 'CONCOURSE · LEVEL 2', 1.8, .3, 1.6, 2.7, -29.47, Math.PI, { bg: '#141619', fg: '#C8A665', w: 768, h: 128, font: '700 72px Oswald, sans-serif' });
  A.door(1.6, -30.1, 'Go out to the concourse', 'arena', 'fromOffices');
  A.spawns.fromConcourse = { ...A.world(1.6, -31.2), yaw: Math.PI, place: 'Basketball offices' };
  // a directory by the door, and signs so the head coach's office is easy to find
  const dir = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.7), M({ map: canvasTex(390, 510, (g, w, h) => { g.fillStyle = '#141619'; g.fillRect(0, 0, w, h); g.fillStyle = '#e2611e'; g.fillRect(0, 0, w, 10); g.fillStyle = '#f2f0e7'; g.font = '700 34px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('BASKETBALL OFFICES', w / 2, 58); g.textAlign = 'left'; g.font = '500 19px Inter, sans-serif';
    [['LEFT', ''], ['James Miller', 'Assoc. Head Coach'], ['The Trenches', 'GAs · Scouting'], ['Restrooms', ''], ['RIGHT', ''], ['Keiton Page', 'Asst. Coach'], ['Dana Valentine', 'Asst. Coach · OC'], ['Lou Gudino', 'Asst. Coach'], ['Conference Room', ''], ['THROUGH CONFERENCE', ''], ['Front Office · Pam Poe', ''], ['Steve Lutz', 'Head Coach'], ['Alannah Yeats · Kitchen', ''], ['Scott Sutton', 'Special Asst.']].forEach(([a, b], i) => { const y = 100 + i * 29; if (!b && /^[A-Z ]+$/.test(a)) { g.fillStyle = '#C8A665'; g.font = '700 18px Oswald, sans-serif'; g.fillText(a, 24, y); g.font = '500 19px Inter, sans-serif'; } else { g.fillStyle = '#f2f0e7'; g.fillText(a, 36, y); if (b) { g.fillStyle = '#9aa3a8'; g.fillText(b, 220, y); } } }); }) }));
  dir.position.set(.22, 1.55, -30.6); dir.rotation.y = Math.PI / 2; A.add(dir);
  sign(A, 'HEAD COACH · FRONT OFFICE  →  THROUGH THE CONFERENCE ROOM', 3.2, .32, 2.98, 2.65, -47.2, -Math.PI / 2, { bg: '#141619', fg: '#C8A665', w: 1536, h: 150, font: '700 66px Oswald, sans-serif' });
  sign(A, 'STEVE LUTZ · HEAD COACH  ↓', 2.4, .3, 4.6, 2.6, -49.88, 0, { bg: '#e2611e', fg: '#141619', w: 1024, h: 128, font: '700 66px Oswald, sans-serif' });
  for (const [x, z, t] of [[-4.5, -33, 'J. Miller'], [-4.5, -41, 'Trenches'], [6.3, -31.3, 'K. Page'], [6.3, -34.9, 'D. Valentine'], [6.3, -38.3, 'L. Gudino'], [7.5, -45.7, 'Conference'], [8, -52.5, 'Pam · Front office'], [8.3, -58.3, 'Steve Lutz'], [15.5, -57.2, 'Kitchen'], [19.8, -58.3, 'S. Sutton'], [1.6, -40, 'Hallway']]) A.map.labels.push({ x, z, text: t });
  A.map.rects.push({ x: -9, z: -61.5, w: 31.2, d: 32.1, kind: 'floor' });
  A.bounds = { minX: A.offset.x - 8.85, maxX: A.offset.x + 22, minZ: -61.35, maxZ: -29.55 };
  return A;
}

/* ---------- the weight room: off the Level 1 concourse. Where Jaxon lifts every morning (M04). ---------- */
function buildWeights() {
  const A = new Area('weights', 'Weight Room', { x: 12000, z: 0 });
  A.spawns = {}; A.surface = 'concrete'; A.lightPreset = 'weights';
  const H = 5.4;
  const rubber = M({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#2b2e32'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(90,96,104,.45)' : 'rgba(224,84,31,.18)'; g.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6); } g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }), roughness: 1 });
  rubber.map.repeat.set(24, 20); rubber.map.needsUpdate = true;
  const wall = M({ color: '#565b62', roughness: .9 }), ceil = M({ color: '#24272b', roughness: 1 });
  A.room(-12, 12, 0, 20, H, { floor: rubber, wall, ceiling: ceil, doorX: 0, doorW: 2.2 });
  const deco = { collide: false, solid: false, cast: false };
  const orange = M({ color: '#e0541f', roughness: .45, metalness: .2 }), steel = M({ color: '#9aa3a8', roughness: .3, metalness: .85 }), blackSteel = M({ color: '#1d2024', roughness: .45, metalness: .6 });
  const plateM = M({ color: '#141517', roughness: .55 }), plateR = M({ color: '#b2342b', roughness: .5 }), plateB = M({ color: '#2d5fb5', roughness: .5 }), plateY = M({ color: '#d9b13b', roughness: .5 }), plateG = M({ color: '#3a9d5d', roughness: .5 });
  const woodPlat = M({ map: tex('darkWood', 2, 2), roughness: .6 });
  // an orange band and the program wordmark round the walls
  A.box(24, .18, .04, orange, 0, 3.1, .02, deco); A.box(.04, .18, 20, orange, -11.98, 3.1, 10, deco); A.box(.04, .18, 20, orange, 11.98, 3.1, 10, deco);
  sign(A, 'COWBOY BASKETBALL  ·  STRENGTH & CONDITIONING', 14, 1, 0, 4.2, .03, 0, { bg: '#141619', fg: '#F2F0E7', font: '700 84px Oswald, sans-serif' });
  // mirrors along the front wall, with the orange band above
  const mirror = M({ color: '#7f939c', roughness: .12, metalness: .25, emissive: '#1d2a30', emissiveIntensity: .6 }); // reads as a mirror without an environment map
  for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.2), mirror); m.position.set(-8.75 + k * 3.5, 1.55, .04); A.add(m); const f = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.3, .03), blackSteel); f.position.set(-8.75 + k * 3.5, 1.55, .02); A.add(f); }
  // big painted words on the back wall
  const word = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.6), M({ map: canvasTex(1024, 164, (g, w, h) => { g.fillStyle = '#2a2d31'; g.fillRect(0, 0, w, h); g.fillStyle = '#e0541f'; g.font = '700 120px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('OUTWORK EVERYBODY', w / 2, 128); }), roughness: .9 }));
  word.position.set(-5.4, 4, 19.97); word.rotation.y = Math.PI; A.add(word);
  // ceiling: exposed beams and long light strips
  for (let z = 2; z <= 18; z += 4) A.box(24, .35, .25, blackSteel, 0, H - .35, z, deco);
  for (let x = -9; x <= 9; x += 6) for (let z = 4; z <= 16; z += 4) { const p = new THREE.Mesh(new THREE.BoxGeometry(3.2, .05, .3), MAT.lightPanel); p.position.set(x, H - .4, z); A.add(p); }
  for (const [x, z] of [[-7, 5], [-7, 14], [0, 6], [0, 15], [7, 5], [7, 14]]) { const l = new THREE.PointLight('#f4f1ea', 16, 13, 1.4); l.position.set(x, H - .7, z); A.add(l); A.lights.push(l); }

  // a barbell along x: bar, sleeves and plates; returns the group so a lift can move it
  function barbell(load = 2, color = plateM) {
    const g = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, 2.2, 10), steel); bar.rotation.z = Math.PI / 2; g.add(bar);
    for (const s of [-1, 1]) {
      const sl = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .42, 10), steel); sl.rotation.z = Math.PI / 2; sl.position.x = s * .9; g.add(sl);
      for (let i = 0; i < load; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(i ? .2 : .225, i ? .2 : .225, .05, 22), i === 0 ? color : plateM); p.rotation.z = Math.PI / 2; p.position.x = s * (.74 + i * .055); g.add(p); }
      const clip = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .03, 10), orange); clip.rotation.z = Math.PI / 2; clip.position.x = s * (.74 + load * .055 + .01); g.add(clip);
    }
    g.traverse(o => o.castShadow = true); return g;
  }
  // plate trees beside the racks
  function plateTree(x, z) { const g = new THREE.Group(); const post = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.2, 8), blackSteel); post.position.y = .6; g.add(post); const base = new THREE.Mesh(new THREE.BoxGeometry(.6, .05, .6), blackSteel); base.position.y = .025; g.add(base);
    for (const [y, s, m] of [[.35, 1, plateR], [.35, -1, plateB], [.8, 1, plateY], [.8, -1, plateG]]) for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.21, .21, .05, 20), i ? plateM : m); p.rotation.z = Math.PI / 2; p.position.set(s * (.08 + i * .055), y, 0); g.add(p); }
    g.traverse(o => o.castShadow = true); g.position.set(x, 0, z); A.add(g); A.collider(x - .3, x + .3, z - .3, z + .3, 1.2); }

  // power racks on wooden platforms down the west wall (the second one is the squat station)
  const racks = [];
  for (const z of [3.6, 7.4, 11.2, 15]) {
    const plat = new THREE.Mesh(new THREE.BoxGeometry(2.6, .05, 2.6), woodPlat); plat.position.set(-9.6, .025, z); plat.receiveShadow = true; A.add(plat);
    const ins = new THREE.Mesh(new THREE.BoxGeometry(.6, .052, 2.6), M({ color: '#141517', roughness: 1 })); for (const s of [-1, 1]) { const m = ins.clone(); m.position.set(-9.6 + s * 1, .026, z); A.add(m); }
    const g = new THREE.Group();
    for (const sx of [-.62, .62]) for (const sz of [-.6, .6]) { const u = new THREE.Mesh(new THREE.BoxGeometry(.075, 2.4, .075), blackSteel); u.position.set(sx, 1.2, sz); g.add(u); const holes = new THREE.Mesh(new THREE.BoxGeometry(.08, 2, .02), M({ color: '#0b0c0e' })); holes.position.set(sx, 1.2, sz + (sz < 0 ? .04 : -.04)); g.add(holes); }
    for (const sx of [-.62, .62]) { const t = new THREE.Mesh(new THREE.BoxGeometry(.075, .075, 1.28), blackSteel); t.position.set(sx, 2.4, 0); g.add(t); const sp = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, 1.2), orange); sp.position.set(sx, .55, 0); g.add(sp); }
    const pull = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1.3, 8), steel); pull.rotation.z = Math.PI / 2; pull.position.y = 2.42; pull.position.z = .6; g.add(pull);
    for (const sx of [-.62, .62]) { const j = new THREE.Mesh(new THREE.BoxGeometry(.1, .06, .12), orange); j.position.set(sx, 1.38, -.66); g.add(j); }
    g.traverse(o => o.castShadow = true); g.position.set(-9.6, 0, z); g.rotation.y = Math.PI / 2; A.add(g);
    const bb = barbell(z === 7.4 ? 2 : 1 + (z > 10 ? 2 : 0), [plateR, plateB, plateY, plateG][racks.length]); bb.position.set(-9.6 + .66, 1.44, z); bb.rotation.y = Math.PI / 2; A.add(bb);
    racks.push({ x: -9.6, z, bar: bb });
    for (const sx of [-1, 1]) A.collider(-9.6 - .7, -9.6 + .7, z + sx * .62 - .05, z + sx * .62 + .05, 2.4);
    plateTree(-11.4, z + 1.65);
  }
  // three flat benches in the middle, heads toward the mirrors; the middle one is the bench press station
  const benches = [];
  for (const x of [-3.6, 0, 3.6]) {
    const g = new THREE.Group();
    const pad = new THREE.Mesh(new RoundedBoxGeometry(.32, .1, 1.25, 2, .03), M({ color: '#1b1c1f', roughness: .55 })); pad.position.set(0, .44, .2); g.add(pad);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(.22, .3), M({ map: signTex('OSU', { bg: '#1b1c1f', fg: '#e0541f', w: 128, h: 160, font: '700 60px Oswald, sans-serif' }) })); logo.rotation.x = -Math.PI / 2; logo.position.set(0, .496, .65); g.add(logo);
    for (const z of [-.3, .7]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.4, .04, .08), blackSteel); leg.position.set(0, .02, z); g.add(leg); const up = new THREE.Mesh(new THREE.BoxGeometry(.07, .4, .07), blackSteel); up.position.set(0, .2, z); g.add(up); }
    for (const sx of [-.55, .55]) { const u = new THREE.Mesh(new THREE.BoxGeometry(.07, 1.25, .07), blackSteel); u.position.set(sx, .62, -.5); g.add(u); const hook = new THREE.Mesh(new THREE.BoxGeometry(.09, .06, .12), orange); hook.position.set(sx, 1.12, -.44); g.add(hook); const ft = new THREE.Mesh(new THREE.BoxGeometry(.1, .04, .6), blackSteel); ft.position.set(sx, .02, -.5); g.add(ft); }
    g.traverse(o => o.castShadow = true); g.position.set(x, 0, 6); A.add(g);
    const bb = barbell(x === 0 ? 2 : 1, x === 0 ? plateB : plateR); bb.position.set(x, 1.16, 5.54); A.add(bb);
    benches.push({ x, z: 6, bar: bb });
    A.collider(x - .2, x + .2, 5.55, 6.85, .5); A.collider(x - .62, x - .48, 5.42, 5.58, 1.25); A.collider(x + .48, x + .62, 5.42, 5.58, 1.25);
  }
  // dumbbell rack and a long mirror on the east wall
  const dbRack = new THREE.Group();
  for (const y of [.45, .85]) { const sh = new THREE.Mesh(new THREE.BoxGeometry(.5, .04, 8), blackSteel); sh.position.set(0, y, 0); sh.rotation.z = y > .6 ? -.25 : -.15; dbRack.add(sh); }
  for (const z of [-3.9, 0, 3.9]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.5, .9, .06), blackSteel); leg.position.set(0, .45, z); dbRack.add(leg); }
  const head = new THREE.CylinderGeometry(.07, .07, .09, 12), handle = new THREE.CylinderGeometry(.015, .015, .14, 8);
  const dbs = new THREE.InstancedMesh(head, M({ color: '#141517', roughness: .5 }), 160), hs = new THREE.InstancedMesh(handle, steel, 80); let di = 0, hi = 0; const o = new THREE.Object3D();
  for (const [y, xo] of [[.5, .02], [.9, -.02]]) for (let k = 0; k < 20; k++) { const z = -3.7 + k * .39, s = .8 + k * .025; for (const e of [-1, 1]) { o.position.set(xo, y + .06 * s, z + e * .1 * s); o.scale.set(s, s, s); o.rotation.set(Math.PI / 2, 0, 0); o.updateMatrix(); dbs.setMatrixAt(di++, o.matrix); } o.position.set(xo, y + .06 * s, z); o.scale.set(1, 1, 1); o.updateMatrix(); hs.setMatrixAt(hi++, o.matrix); }
  dbs.count = di; hs.count = hi; dbRack.add(dbs, hs); dbRack.position.set(11.4, 0, 7.5); dbRack.traverse(m => m.castShadow = true); A.add(dbRack); A.collider(11.1, 11.7, 3.5, 11.5, .95);
  for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2), mirror); m.position.set(11.96, 1.95, 4.6 + k * 2.9); m.rotation.y = -Math.PI / 2; A.add(m); }
  // adjustable benches for the dumbbell station
  for (const z of [6, 9]) { const b = new THREE.Mesh(new RoundedBoxGeometry(1.15, .1, .3, 2, .03), M({ color: '#1b1c1f', roughness: .55 })); b.position.set(9.2, .44, z); b.castShadow = true; A.add(b); const leg = new THREE.Mesh(new THREE.BoxGeometry(.9, .4, .06), blackSteel); leg.position.set(9.2, .2, z); A.add(leg); A.collider(8.6, 9.8, z - .17, z + .17, .5); }
  // cable machine in the north-east corner
  { const g = new THREE.Group(); for (const sx of [-.8, .8]) { const u = new THREE.Mesh(new THREE.BoxGeometry(.12, 2.4, .12), blackSteel); u.position.set(sx, 1.2, 0); g.add(u); const stack = new THREE.Mesh(new THREE.BoxGeometry(.25, .9, .14), M({ color: '#3a4046', metalness: .6, roughness: .4 })); stack.position.set(sx, .5, -.05); g.add(stack); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, .12, .14), blackSteel); top.position.y = 2.4; g.add(top); const pull = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1, 8), steel); pull.rotation.z = Math.PI / 2; pull.position.set(0, 2.05, .25); g.add(pull);
    g.traverse(o => o.castShadow = true); g.position.set(8.6, 0, 1); A.add(g); A.collider(7.7, 9.5, .8, 1.2, 2.4); }
  // turf lane for sled pushes along the south wall
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), M({ map: canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#2f6b3a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .15})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 3); } g.fillStyle = '#f2f0e7'; for (let x = 0; x < w; x += 56) g.fillRect(x, 0, 3, h); g.fillRect(0, 6, w, 4); g.fillRect(0, h - 10, w, 4); }), roughness: 1 }));
  turf.rotation.x = -Math.PI / 2; turf.position.set(6.6, .007, 17.6); A.add(turf);
  { const g = new THREE.Group(); const sk = new THREE.Mesh(new THREE.BoxGeometry(.9, .08, .7), blackSteel); sk.position.y = .04; g.add(sk); for (const sz of [-.25, .25]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.1, .06), blackSteel); p.position.set(.35, .55, sz); p.rotation.z = .35; g.add(p); } const post = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .35, 8), steel); post.position.set(-.1, .25, 0); g.add(post); for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.21, .21, .05, 20), plateM); p.position.set(-.1, .11 + i * .055, 0); g.add(p); }
    g.traverse(o => o.castShadow = true); g.position.set(3.4, 0, 17.6); A.add(g); A.collider(2.9, 3.9, 17.2, 18, .9); }
  // cardio: bikes and rowers in the south-west corner
  for (let k = 0; k < 3; k++) { const g = new THREE.Group(); const fr = new THREE.Mesh(new THREE.BoxGeometry(.12, .12, 1.2), blackSteel); fr.position.set(0, .1, 0); g.add(fr); const fan = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .18, 20), M({ color: '#2a2d31', metalness: .4, roughness: .5 })); fan.rotation.z = Math.PI / 2; fan.position.set(0, .4, -.45); g.add(fan); const post = new THREE.Mesh(new THREE.BoxGeometry(.08, .75, .08), blackSteel); post.position.set(0, .45, .2); g.add(post); const seat = new THREE.Mesh(new THREE.BoxGeometry(.24, .07, .3), M({ color: '#141517' })); seat.position.set(0, .85, .25); g.add(seat); const bars = new THREE.Mesh(new THREE.BoxGeometry(.6, .05, .05), steel); bars.position.set(0, 1.15, -.35); g.add(bars); const bp = new THREE.Mesh(new THREE.BoxGeometry(.05, .75, .05), blackSteel); bp.position.set(0, .78, -.35); g.add(bp);
    g.traverse(o => o.castShadow = true); g.position.set(-10.4 + k * 1.4, 0, 18.4); g.rotation.y = Math.PI; A.add(g); A.collider(-10.4 + k * 1.4 - .3, -10.4 + k * 1.4 + .3, 17.7, 19.1, 1.1); }
  for (let k = 0; k < 2; k++) { const g = new THREE.Group(); const rail = new THREE.Mesh(new THREE.BoxGeometry(.12, .1, 2.2), steel); rail.position.set(0, .3, 0); g.add(rail); const fan = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, .2, 20), M({ color: '#1d2024' })); fan.rotation.z = Math.PI / 2; fan.position.set(0, .42, -1); g.add(fan); const seat = new THREE.Mesh(new THREE.BoxGeometry(.28, .06, .3), M({ color: '#141517' })); seat.position.set(0, .38, .3); g.add(seat);
    g.traverse(o => o.castShadow = true); g.position.set(-5.6 + k * 1.2, 0, 17.9); A.add(g); A.collider(-5.6 + k * 1.2 - .2, -5.6 + k * 1.2 + .2, 16.8, 19, .6); }
  // plyo boxes, med balls, foam rollers, bands
  for (const [x, z, h] of [[5.4, 2.2, .3], [6.2, 2.2, .45], [7.1, 2.3, .6]]) A.box(.6, h, .6, M({ color: '#3a3d42', roughness: .8 }), x, 0, z);
  { const g = new THREE.Group(); const fr = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, .35), blackSteel); fr.position.y = .55; g.add(fr); const cols = ['#e0541f', '#141517', '#2d5fb5', '#3a9d5d', '#d9b13b']; for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.15, 16, 12), M({ color: cols[(r * 4 + k) % 5], roughness: .7 })); b.position.set(-.55 + k * .37, .35 + r * .5, .12); g.add(b); }
    g.traverse(o => o.castShadow = true); g.position.set(-6, 0, .35); A.add(g); A.collider(-6.8, -5.2, .15, .55, 1.1); }
  for (let k = 0; k < 6; k++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .6, 12), M({ color: k % 2 ? '#2d5fb5' : '#141517', roughness: .9 })); r.rotation.z = Math.PI / 2; r.position.set(-3.6 + (k % 3) * .2, .075 + Math.floor(k / 3) * .15, .5); A.add(r); }
  // the coach's corner: Gavin's desk, a whiteboard and a speaker
  const wb = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.6), M({ map: canvasTex(768, 410, (g, w, h) => { g.fillStyle = '#f4f6f4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#9aa3a8'; g.lineWidth = 10; g.strokeRect(0, 0, w, h); g.fillStyle = '#1d3557'; g.font = '700 44px Oswald, sans-serif'; g.fillText('PRE-PRACTICE  ·  LOWER + PRESS', 30, 60); g.fillStyle = '#b2342b'; g.font = '500 30px Inter, sans-serif'; ['A1  Back squat  5 x 5', 'A2  Bench press  5 x 5', 'B1  DB curls  3 x 10', 'B2  Sled push  4 x 20 yd', 'C   Bike  10 min easy'].forEach((l, i) => g.fillText(l, 40, 120 + i * 52)); g.fillStyle = '#1d3557'; g.font = 'italic 500 28px Inter, sans-serif'; g.fillText('"Earn it every day." – Coach Roberts', 40, 392); }) }));
  wb.position.set(11.95, 2, 15.4); wb.rotation.y = -Math.PI / 2; A.add(wb);
  A.box(1.5, .76, .7, M({ color: '#3a2c20', roughness: .5 }), 10.6, 0, 13.4);
  { const lap = new THREE.Mesh(new THREE.BoxGeometry(.34, .02, .24), MAT.black); lap.position.set(10.6, .78, 13.4); A.add(lap); const sp = new THREE.Mesh(new THREE.BoxGeometry(.5, .8, .45), M({ color: '#141517', roughness: .6 })); sp.position.set(11.5, 4.3, 18.8); A.add(sp); const cone = new THREE.Mesh(new THREE.CircleGeometry(.16, 18), M({ color: '#2a2d31' })); cone.position.set(11.5, 4.35, 18.57); cone.rotation.y = Math.PI; A.add(cone); }
  // water cooler and towel bin by the door
  { const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .55, 18), orange); body.position.y = 1.0; g.add(body); const lid = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, .06, 18), M({ color: '#f2f0e7' })); lid.position.y = 1.3; g.add(lid); const st = new THREE.Mesh(new THREE.BoxGeometry(.5, .72, .5), blackSteel); st.position.y = .36; g.add(st); g.traverse(o => o.castShadow = true); g.position.set(-2.2, 0, 19.3); A.add(g); A.collider(-2.5, -1.9, 19, 19.6, 1.3); }
  { const bin = new THREE.Mesh(new THREE.CylinderGeometry(.3, .26, .8, 14), M({ color: '#3a4046' })); bin.position.set(2.2, .4, 19.3); A.add(bin); A.collider(1.9, 2.5, 19, 19.6, .8); const tw = new THREE.Mesh(new THREE.BoxGeometry(.4, .12, .3), M({ color: '#f2f0e7' })); tw.position.set(2.2, .86, 19.3); A.add(tw); }
  // a TV over the racks showing practice film
  { const tv = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.24, .08), M({ color: '#0b0c0e' })); tv.position.set(-11.9, 3.9, 9.3); tv.rotation.y = Math.PI / 2; A.add(tv);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.16), M({ map: canvasTex(512, 284, (g, w, h) => { g.fillStyle = '#c99a5e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2f0e7'; g.lineWidth = 4; g.strokeRect(30, 30, w - 60, h - 60); g.beginPath(); g.arc(w / 2, h / 2, 40, 0, 7); g.stroke(); for (let i = 0; i < 10; i++) { g.fillStyle = i < 5 ? '#e0541f' : '#f2f0e7'; g.beginPath(); g.arc(80 + (i * 97) % 360, 70 + (i * 53) % 150, 9, 0, 7); g.fill(); } }), emissive: '#ffffff', emissiveIntensity: .35 }));
    sc.position.set(-11.85, 3.9, 9.3); sc.rotation.y = Math.PI / 2; A.add(sc); }
  // a clock and the record board
  { const c = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .05, 24), M({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#f2f0e7'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.strokeStyle = '#141517'; g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 22); g.moveTo(64, 64); g.lineTo(94, 70); g.stroke(); }) })); c.rotation.x = Math.PI / 2; c.position.set(0, 4.6, .06); A.add(c); }
  const rb = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2), M({ map: canvasTex(640, 400, (g, w, h) => { g.fillStyle = '#141619'; g.fillRect(0, 0, w, h); g.strokeStyle = '#C8A665'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#F2F0E7'; g.font = '700 48px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('RECORD BOARD', w / 2, 66); g.font = '500 28px Inter, sans-serif'; g.textAlign = 'left'; [['Back squat', '515'], ['Bench press', '365'], ['Vertical jump', '41"'], ['Pro agility', '4.02'], ['Sled 20 yd', '3.1s']].forEach(([a, b], i) => { g.fillStyle = '#F2F0E7'; g.fillText(a, 50, 130 + i * 52); g.fillStyle = '#e0541f'; g.fillText(b, 470, 130 + i * 52); }); }) }));
  rb.position.set(5.4, 2.2, 19.96); rb.rotation.y = Math.PI; A.add(rb);
  A.racks = racks; A.benches = benches; A.dbSpot = { x: 10.1, z: 7.5 };
  A.door(0, 19.2, 'Go out to the concourse', 'arena', 'fromWeights');
  A.spawns.fromConcourse = { ...A.world(0, 17.6), yaw: Math.PI, place: 'Weight room' };
  A.map.labels.push({ x: 0, z: 10, text: 'Weight room' });
  A.bounds = { minX: A.offset.x - 11.7, maxX: A.offset.x + 11.7, minZ: .3, maxZ: 19.7 };
  return A;
}

/* ---------- LAKESIDE MEMORIAL GOLF COURSE: all 18 holes, the clubhouse, the range, the putting green ---------- */
function buildGolf() {
  const A = new Area('golf', 'Lakeside Memorial Golf Course', { x: 20000, z: 0 });
  A.spawns = {}; A.surface = 'grass'; A.indoor = false; A.lightPreset = 'golf';
  const flat = (geo, mat, y, x = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.rotation.z = ry; m.position.set(x, y, z); m.receiveShadow = true; A.add(m); return m; };
  const ell = (e, grow = 0) => { const s = new THREE.Shape(); s.absellipse(0, 0, e.rz + grow, e.rx + grow, 0, Math.PI * 2, false, 0); return new THREE.ShapeGeometry(s, 40); };
  const putEll = (e, mat, y, grow = 0) => { const cx = e.c ? e.c[0] : e.x, cz = e.c ? e.c[1] : e.z; const m = flat(ell(e, grow), mat, y, cx, cz); m.rotation.z = e.ang; return m; };
  const noise = (base, dots, n = 9000, size = 2) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = dots[i % dots.length]; g.fillRect(Math.random() * w, Math.random() * h, size, size); } });
  const repeat = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); t.needsUpdate = true; return t; };
  const W = BOUNDS.maxX - BOUNDS.minX, D = BOUNDS.maxZ - BOUNDS.minZ;
  // the rough everywhere, then each hole on top of it
  const rough = M({ map: repeat(noise('#4f7a37', ['#466e30', '#5a8a3f', '#3f652c', '#628f45']), W / 6, D / 6), roughness: 1 });
  flat(new THREE.PlaneGeometry(W, D), rough, 0, (BOUNDS.minX + BOUNDS.maxX) / 2, (BOUNDS.minZ + BOUNDS.maxZ) / 2);
  const stripeTex = repeat(canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#6fa64b'; g.fillRect(0, 0, w, h); g.fillStyle = '#7db556'; g.fillRect(0, 0, w, h / 2); for (let i = 0; i < 700; i++) { g.fillStyle = 'rgba(40,70,20,.12)'; g.fillRect(Math.random() * w, Math.random() * h, 1, 2); } }), 1, 1);
  const fairM = M({ map: stripeTex, roughness: .95 });
  const greenM = M({ map: repeat(canvasTex(128, 128, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#62ac4a' : '#6cb853'; g.fillRect(0, i * 16, w, 16); } }), 3, 3), roughness: .85 });
  const fringeM = M({ color: '#5e9c45', roughness: .95 }), teeM = M({ color: '#68a64e', roughness: .95 });
  const sandM = M({ map: repeat(noise('#e6d3a1', ['#d8c38e', '#efdfb3', '#cfb980'], 4000, 1.5), 4, 4), roughness: 1 });
  const waterM = M({ color: '#3b6d8c', roughness: .08, metalness: .35, emissive: '#0e2a3a', emissiveIntensity: .4 });
  const pathM = M({ color: '#b9b3a6', roughness: .9 });
  // a strip along a polyline (fairways, cart paths)
  function ribbon(pts, hw, mat, y, uvScale = 12) {
    const pos = [], uv = [], idx = []; let along = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
      let dx = q[0] - o[0], dz = q[1] - o[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      if (i > 0) along += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      pos.push(p[0] - dz * hw, y, p[1] + dx * hw, p[0] + dz * hw, y, p[1] - dx * hw); uv.push(0, along / uvScale, 1, along / uvScale);
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; A.add(m); return m;
  }
  const sub = (a, b, from, to) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const out = []; for (let d = from; d <= Math.min(to, L); d += 6) out.push([a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L]); return out; };
  const signM = (h) => M({ map: canvasTex(256, 200, (g, w, hh) => { g.fillStyle = '#1d3b30'; g.fillRect(0, 0, w, hh); g.strokeStyle = '#C8A665'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, hh - 12); g.fillStyle = '#f2f0e7'; g.textAlign = 'center'; g.font = '700 78px Oswald, sans-serif'; g.fillText(h.n, w / 2, 86); g.font = '600 30px Inter, sans-serif'; g.fillText(`PAR ${h.par}`, w / 2, 128); g.fillText(`${h.yds} YDS`, w / 2, 162); g.fillStyle = '#C8A665'; g.font = '500 20px Inter, sans-serif'; g.fillText(`HCP ${h.hcp}`, w / 2, 188); }) });
  const flagM = M({ color: '#e0541f', side: THREE.DoubleSide, roughness: .7 }), poleM = M({ color: '#f2f0e7', roughness: .4 }), cupM = M({ color: '#0d0f10' });
  A.pins = [];
  for (const h of HOLES) {
    // fairway: from 50 m off the tee to the front of the green (none on par 3s, just an apron)
    if (h.fw) { const pts = [...sub(h.path[0], h.path[1], 50, 1e9), ...sub(h.path[1], h.path[2], 0, 1e9)]; ribbon(pts, h.fw, fairM, .012); for (const p of [pts[0], h.path[1]]) { const c = flat(new THREE.CircleGeometry(h.fw, 24), fairM, .012, p[0], p[1]); } }
    else ribbon(sub(h.path[1], h.path[2], 0, 1e9).slice(-6), 10, fairM, .012);
    // the tee box, raised a touch, with markers and a sign
    const hd = Math.atan2(h.path[1][0] - h.tee[0], h.path[1][1] - h.tee[1]);
    const tb = A.box(10, .16, 16, teeM, h.tee[0], 0, h.tee[1], { collide: false, rotY: hd }); tb.receiveShadow = true;
    for (const s of [-1, 1]) { const mk = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), MAT.black); mk.position.set(h.tee[0] + Math.cos(hd) * s * 2.2, .26, h.tee[1] - Math.sin(hd) * s * 2.2); A.add(mk); }
    const sg = new THREE.Group(); const post = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.2, .12), MAT.rail); post.position.y = .6; sg.add(post); const board = new THREE.Mesh(new THREE.PlaneGeometry(.9, .7), signM(h)); board.position.y = 1.45; sg.add(board); const back = new THREE.Mesh(new THREE.PlaneGeometry(.9, .7), M({ color: '#1d3b30' })); back.position.set(0, 1.45, -.01); back.rotation.y = Math.PI; sg.add(back);
    sg.position.set(h.tee[0] - Math.cos(hd) * 6.5, 0, h.tee[1] + Math.sin(hd) * 6.5); sg.rotation.y = hd + Math.PI; A.add(sg);
    // ball washer and bench by the tee
    { const bw = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1, 6), MAT.metal); bw.position.set(h.tee[0] + Math.cos(hd) * 6.5, .5, h.tee[1] - Math.sin(hd) * 6.5); A.add(bw); const box = new THREE.Mesh(new THREE.BoxGeometry(.25, .3, .2), M({ color: '#1d3b30' })); box.position.set(bw.position.x, 1.05, bw.position.z); A.add(box); }
    bench(A, h.tee[0] + Math.cos(hd) * 7 - Math.sin(hd) * 5, h.tee[1] - Math.sin(hd) * 7 - Math.cos(hd) * 5, hd);
    // green, fringe, cup and flag
    putEll(h.green, fringeM, .02, 2.6); putEll(h.green, greenM, .026);
    const cup = flat(new THREE.CircleGeometry(.054, 16), cupM, .03, h.pin[0], h.pin[1]);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 2.4, 6), poleM); pole.position.set(h.pin[0], 1.2, h.pin[1]); pole.castShadow = true; A.add(pole);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(.55, .36), M({ map: canvasTex(110, 72, (g, w, hh) => { g.fillStyle = h.n <= 9 ? '#e0541f' : '#f2c21b'; g.fillRect(0, 0, w, hh); g.fillStyle = '#141619'; g.font = '700 50px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText(h.n, w / 2, 56); }), side: THREE.DoubleSide }));
    fl.position.set(h.pin[0] + .28, 2.2, h.pin[1]); A.add(fl); A.pins.push({ pole, flag: fl, cup, n: h.n });
    for (const b of h.bunkers) { putEll(b, M({ color: '#cbb98a', roughness: 1 }), .03, .5); putEll(b, sandM, .034); }
    for (const w of h.water) { putEll(w, M({ color: '#6b6a4a', roughness: 1 }), .006, 1.2); putEll(w, waterM, .01); }
    A.map.labels.push({ x: h.tee[0], z: h.tee[1], text: String(h.n) }); A.map.labels.push({ x: h.green.x, z: h.green.z, text: '⚑' });
  }
  // cart paths: clubhouse to the 1st and 10th tees, and every green to the next tee
  ribbon([[-14, -9], [-40, -30], [HOLES[0].tee[0] + 7, HOLES[0].tee[1]]], 1.3, pathM, .014, 4);
  ribbon([[14, -9], [40, -30], [HOLES[9].tee[0] - 7, HOLES[9].tee[1]]], 1.3, pathM, .014, 4);
  HOLES.forEach((h, i) => { const nx = HOLES[i + 1]; if (!nx || i === 8) return; const g = [h.green.x, h.green.z], t = nx.tee, mid = [(g[0] + t[0]) / 2 + h.v[0] * 22, (g[1] + t[1]) / 2 + h.v[1] * 22]; ribbon([[g[0] + h.v[0] * 20, g[1] + h.v[1] * 20], mid, [t[0] + 8 * nx.v[0], t[1] + 8 * nx.v[1]]], 1.2, pathM, .014, 4); });
  ribbon([[HOLES[8].green.x + 18, HOLES[8].green.z], [-14, 9]], 1.3, pathM, .014, 4); ribbon([[HOLES[17].green.x - 18, HOLES[17].green.z], [14, 9]], 1.3, pathM, .014, 4);
  // trees: oaks, elms and cedars, two instanced meshes each
  {
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, .36, 5, 6), MAT.trunk, TREES.length);
    const oaks = TREES.filter(t => t.k === 0), cedars = TREES.filter(t => t.k === 1);
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(4.2, 0), M({ color: '#3f6e31', roughness: .9, flatShading: true }), oaks.length);
    const cedar = new THREE.InstancedMesh(new THREE.ConeGeometry(2.6, 8.5, 7), M({ color: '#2f5a2c', roughness: .9, flatShading: true }), cedars.length);
    const o = new THREE.Object3D(), col = new THREE.Color(); let a = 0, b = 0;
    TREES.forEach((t, i) => {
      o.position.set(t.x, 2.5 * t.s, t.z); o.rotation.set(0, t.x * 3.1, 0); o.scale.set(t.s, t.s, t.s); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix);
      if (t.k === 0) { o.position.set(t.x, 6.6 * t.s, t.z); o.scale.set(t.s * 1.1, t.s * .95, t.s * 1.1); o.updateMatrix(); crown.setMatrixAt(a, o.matrix); crown.setColorAt(a++, col.setHSL(.27 + (t.s % .1) * .4, .42, .26 + (t.x % 7) * .006)); }
      else { o.position.set(t.x, 6.2 * t.s, t.z); o.scale.set(t.s, t.s, t.s); o.updateMatrix(); cedar.setMatrixAt(b, o.matrix); cedar.setColorAt(b++, col.setHSL(.3, .38, .2 + (t.z % 5) * .008)); }
    });
    for (const m of [trunk, crown, cedar]) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; A.add(m); }
  }

  /* --- the clubhouse: one story of brick on a stone base, a hip roof, a covered porch facing the 1st and 10th tees --- */
  const CX = CLUBHOUSE.x, CZ = CLUBHOUSE.z, HW = CLUBHOUSE.w / 2, HD = CLUBHOUSE.d / 2, WH = 3.8, T = .3;
  const brick = M({ map: tex('brick', 6, 2), color: '#b8754e' }), stone = M({ color: '#8a8278', roughness: .9 }), inside = M({ map: tex('plaster', 4, 2), color: '#efe7d6' });
  const floorIn = M({ map: tex('wood', 6, 4), roughness: .6 });
  flat(new THREE.PlaneGeometry(CLUBHOUSE.w, CLUBHOUSE.d), floorIn, .03, CX, CZ);
  const wallX = (x0, x1, z, gaps = []) => { let x = x0; for (const [c, w] of gaps) { if (c - w / 2 > x) A.box(c - w / 2 - x, WH, T, brick, (x + c - w / 2) / 2, 0, z, {}); A.box(w, WH - 2.4, T, brick, c, 2.4, z, { collide: false }); x = c + w / 2; } if (x1 > x) A.box(x1 - x, WH, T, brick, (x + x1) / 2, 0, z, {}); };
  const wallZ = (z0, z1, x, gaps = []) => { let z = z0; for (const [c, w] of gaps) { if (c - w / 2 > z) A.box(T, WH, c - w / 2 - z, brick, x, 0, (z + c - w / 2) / 2, {}); A.box(T, WH - 2.4, w, brick, x, 2.4, c, { collide: false }); z = c + w / 2; } if (z1 > z) A.box(T, WH, z1 - z, brick, x, 0, (z + z1) / 2, {}); };
  wallX(CX - HW, CX + HW, CZ + HD, [[CX - 6, 2], [CX + 9, 1.2]]);       // south: front doors into the pro shop, a side door to the grill
  wallX(CX - HW, CX + HW, CZ - HD, [[CX - 6, 2], [CX + 6, 2]]);         // north: out to the porch from the shop and the grill
  wallZ(CZ - HD, CZ + HD, CX - HW); wallZ(CZ - HD, CZ + HD, CX + HW);
  wallZ(CZ - HD, CZ + HD, CX - 1, [[CZ, 3]]);                             // between the pro shop and the grill, with an opening
  for (const [x0, x1, z] of [[CX - HW, CX + HW, CZ + HD + .16], [CX - HW, CX + HW, CZ - HD - .16]]) A.box(x1 - x0 + .3, .7, .05, stone, (x0 + x1) / 2, 0, z, { collide: false });
  // windows all round (glass panes on the brick)
  for (const [x, z, ry] of [[CX - 10, CZ + HD + .17, 0], [CX - 2, CZ + HD + .17, 0], [CX + 4, CZ + HD + .17, 0], [CX - 10, CZ - HD - .17, Math.PI], [CX - 2, CZ - HD - .17, Math.PI], [CX + 1.5, CZ - HD - .17, Math.PI], [CX + 10, CZ - HD - .17, Math.PI], [CX + HW + .17, CZ - 3, Math.PI / 2], [CX + HW + .17, CZ + 3, Math.PI / 2], [CX - HW - .17, CZ, -Math.PI / 2]]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), MAT.warmGlass); w.position.set(x, 1.85, z); w.rotation.y = ry; A.add(w);
    const f = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, .06), M({ color: '#f2f0e7' })); f.position.set(x, 1.85, z - Math.cos(ry) * .02 - Math.sin(ry) * .02); f.rotation.y = ry; A.add(f); w.position.z += Math.cos(ry) * .015; w.position.x += Math.sin(ry) * .015;
  }
  // doors drawn on the openings' frames
  for (const [x, z] of [[CX - 6, CZ + HD], [CX - 6, CZ - HD], [CX + 6, CZ - HD]]) { const fr = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, .34), M({ color: '#1d3b30' })); fr.position.set(x, 2.55, z); fr.scale.y = .08; A.add(fr); }
  // ceiling and the roof
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(CLUBHOUSE.w, CLUBHOUSE.d), M({ color: '#f4efe4', emissive: '#ffffff', emissiveIntensity: .18 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(CX, WH - .05, CZ); A.add(ceil); A.solids.push(ceil);
  { const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4, 1, true), M({ color: '#3d3a36', roughness: .8, side: THREE.DoubleSide })); roof.rotation.y = Math.PI / 4; roof.scale.set((HW + 1.2) * Math.SQRT2, 3, (HD + 1.2) * Math.SQRT2); roof.position.set(CX, WH + 1.5, CZ); roof.castShadow = true; A.add(roof);
    const eave = new THREE.Mesh(new THREE.BoxGeometry(CLUBHOUSE.w + 2.4, .2, CLUBHOUSE.d + 2.4), M({ color: '#f2f0e7' })); eave.position.set(CX, WH, CZ); A.add(eave); }
  for (const [x, z] of [[CX - 7, CZ - 3], [CX + 6, CZ - 3], [CX - 7, CZ + 4], [CX + 6, CZ + 4]]) { const l = new THREE.PointLight('#fff1dc', 6, 10, 1.6); l.position.set(x, WH - .4, z); A.add(l); A.lights.push(l); const fx = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, .06, 16), MAT.lampGlow); fx.position.set(x, WH - .08, z); A.add(fx); }
  // big sign over the porch
  sign(A, 'LAKESIDE MEMORIAL GOLF COURSE', 9, .8, CX, WH + .55, CZ - HD - 4.2, Math.PI, { bg: '#1d3b30', fg: '#F2F0E7', w: 1536, h: 140, font: '700 88px Oswald, sans-serif' });
  sign(A, 'LAKESIDE MEMORIAL · EST. 1945', 6, .55, CX, WH - .8, CZ + HD + .2, 0, { bg: '#1d3b30', fg: '#C8A665', w: 1024, h: 96, font: '700 60px Oswald, sans-serif' });
  // the porch: a flat roof on white posts, rocking chairs, the starter's stand
  { const pr = new THREE.Mesh(new THREE.BoxGeometry(CLUBHOUSE.w + 1, .18, 5), M({ color: '#3d3a36' })); pr.position.set(CX, WH - .1, CZ - HD - 2.5); pr.castShadow = true; A.add(pr);
    for (let x = CX - HW; x <= CX + HW + .1; x += CLUBHOUSE.w / 6) { A.box(.22, WH - .2, .22, M({ color: '#f2f0e7' }), x, 0, CZ - HD - 4.8); }
    flat(new THREE.PlaneGeometry(CLUBHOUSE.w, 5), M({ map: tex('concrete', 4, 1) }), .02, CX, CZ - HD - 2.5);
    for (let k = 0; k < 6; k++) { const x = CX - 11 + k * 2.2 + (k > 2 ? 4.4 : 0); const g = new THREE.Group(); const seat = new THREE.Mesh(new THREE.BoxGeometry(.6, .06, .55), MAT.rail); seat.position.y = .45; g.add(seat); const bk = new THREE.Mesh(new THREE.BoxGeometry(.6, .7, .06), MAT.rail); bk.position.set(0, .82, .26); bk.rotation.x = -.15; g.add(bk); for (const s of [-1, 1]) { const rk = new THREE.Mesh(new THREE.TorusGeometry(.4, .025, 4, 12, Math.PI * .6), MAT.rail); rk.rotation.set(0, Math.PI / 2, Math.PI * .7); rk.position.set(s * .28, .38, 0); g.add(rk); } g.position.set(x, 0, CZ - HD - 1.6); g.rotation.y = 0; g.traverse(m => m.castShadow = true); A.add(g); A.collider(x - .35, x + .35, CZ - HD - 1.9, CZ - HD - 1.3, .9); } // backs to the wall, facing the course
    A.box(1, 1.1, .6, M({ color: '#1d3b30' }), CX + 2.2, 0, CZ - HD - 3.6); sign(A, 'STARTER', .9, .22, CX + 2.2, 1.25, CZ - HD - 3.9, Math.PI, { bg: '#1d3b30', fg: '#F2C21B', w: 256, h: 64, font: '700 44px Oswald, sans-serif' });
    for (const [x, rot] of [[CX - 15, 0], [CX + 15, 0]]) { const bs = new THREE.Mesh(new THREE.BoxGeometry(.4, .9, .4), MAT.metal); bs.position.set(x, .45, CZ - HD - 3); A.add(bs); }
  }
  // inside, the pro shop (west): the counter, club racks, shirts, hats, balls and gloves, a trophy case
  { const counter = M({ color: '#6b4a2b', roughness: .5 }), top = M({ color: '#2a2018', roughness: .3 });
    A.box(4.6, 1.05, .8, counter, CX - 8, 0, CZ + 3.4); A.box(4.7, .06, .9, top, CX - 8, 1.05, CZ + 3.4, { collide: false });
    const reg = new THREE.Mesh(new THREE.BoxGeometry(.4, .3, .35), MAT.black); reg.position.set(CX - 7, 1.25, CZ + 3.3); A.add(reg);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(.34, .2), M({ color: '#0b0d10', emissive: '#5fa8dc', emissiveIntensity: .5 })); scr.position.set(CX - 7, 1.45, CZ + 3.12); scr.rotation.y = Math.PI; A.add(scr);
    // club displays: rows of bags and clubs
    for (let k = 0; k < 6; k++) { const x = CX - 11.5 + k * 1.4, g = new THREE.Group(); const bag = new THREE.Mesh(new THREE.CylinderGeometry(.16, .14, .9, 12), M({ color: ['#e0541f', '#141619', '#f2f0e7', '#1d3b30', '#2d5fb5', '#b2342b'][k], roughness: .6 })); bag.position.y = .45; g.add(bag); for (let c = 0; c < 6; c++) { const sh = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .5, 4), MAT.metal); sh.position.set(Math.cos(c) * .08, 1.1, Math.sin(c) * .08); g.add(sh); const hd = new THREE.Mesh(new THREE.BoxGeometry(.06, .05, .09), M({ color: '#2a2d31', metalness: .6 })); hd.position.set(Math.cos(c) * .08, 1.36, Math.sin(c) * .08); g.add(hd); } g.position.set(x, 0, CZ - 5.8); A.add(g); }
    A.collider(CX - 12.2, CX - 3.8, CZ - 6.3, CZ - 5.3, 1.4);
    // shirt racks and a hat wall
    for (const z of [CZ - 1.5, CZ + .5]) { A.box(2.6, .08, .5, MAT.metal, CX - 9, 1.4, z, { collide: false }); for (let k = 0; k < 9; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.05, .7, .45), M({ color: ['#e0541f', '#f2f0e7', '#1d3b30', '#141619', '#8a8f94'][k % 5], roughness: .9 })); s.position.set(CX - 10.2 + k * .3, 1.05, z); A.add(s); } A.box(.06, 1.4, .06, MAT.metal, CX - 10.3, 0, z, { collide: false }); A.box(.06, 1.4, .06, MAT.metal, CX - 7.7, 0, z, { collide: false }); A.collider(CX - 10.4, CX - 7.6, z - .3, z + .3, 1.5); }
    for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) { const hat = new THREE.Mesh(new THREE.SphereGeometry(.11, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M({ color: ['#e0541f', '#141619', '#f2f0e7', '#1d3b30'][(r + k) % 4] })); hat.rotation.z = Math.PI / 2; hat.position.set(CX - HW + .25, 1.2 + r * .45, CZ - 4.5 + k * .45); A.add(hat); }
    // balls and gloves on a glass case, a scorecard stand, the trophy case
    A.box(1.8, .9, .6, M({ color: '#d8dde0', roughness: .1, metalness: .1, transparent: true, opacity: .6 }), CX - 4.2, 0, CZ + .2);
    for (let k = 0; k < 10; k++) { const bx = new THREE.Mesh(new THREE.BoxGeometry(.14, .14, .14), M({ color: k % 2 ? '#f2f0e7' : '#141619' })); bx.position.set(CX - 4.9 + (k % 5) * .32, .97, CZ + .05 + Math.floor(k / 5) * .25); A.add(bx); }
    A.box(1.6, 2.1, .45, M({ color: '#3a2c20' }), CX - 2.3, 0, CZ - 7.5);
    for (let k = 0; k < 5; k++) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(.05, .08, .25, 10), MAT.brass); cup.position.set(CX - 2.9 + k * .3, 1.3 + (k % 2) * .5, CZ - 7.4); A.add(cup); }
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), M({ map: canvasTex(320, 200, (g, w, h) => { g.fillStyle = '#3a2c20'; g.fillRect(0, 0, w, h); g.strokeStyle = '#C8A665'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#C8A665'; g.textAlign = 'center'; g.font = '700 30px Oswald, sans-serif'; g.fillText('LAKESIDE MEMORIAL', w / 2, 52); g.font = '500 17px Inter, sans-serif'; ['Opened 1945 · designed by Labron Harris', 'Renovated 1998 · Tripp Davis', 'Owned by the City of Stillwater', 'Par 70 · 6,756 yards'].forEach((l, i) => g.fillText(l, w / 2, 88 + i * 26)); }) }));
    plaque.position.set(CX - 1.2, 2.1, CZ - 3); plaque.rotation.y = -Math.PI / 2; A.add(plaque);
    const card = new THREE.Mesh(new THREE.BoxGeometry(.5, 1.1, .4), M({ color: '#1d3b30' })); card.position.set(CX - 4.3, .55, CZ - 7.2); A.add(card); A.collider(CX - 4.6, CX - 4, CZ - 7.5, CZ - 6.9, 1.1);
  }
  // the Lakeside Grill (east): counter, menu, stools, tables, a drinks cooler, a TV
  { const counter = M({ color: '#2a2d31', roughness: .5 });
    A.box(.8, 1.05, 7, counter, CX + 11.8, 0, CZ + .5); A.box(.9, .06, 7.1, M({ color: '#b5a27a' }), CX + 11.8, 1.05, CZ + .5, { collide: false });
    sign(A, 'LAKESIDE GRILL', 3.4, .5, CX + HW - .17, 3, CZ + .5, -Math.PI / 2, { bg: '#1d3b30', fg: '#F2F0E7', w: 768, h: 112, font: '700 70px Oswald, sans-serif' });
    const menu = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1), M({ map: canvasTex(560, 200, (g, w, h) => { g.fillStyle = '#141619'; g.fillRect(0, 0, w, h); g.fillStyle = '#F2C21B'; g.font = '700 28px Oswald, sans-serif'; g.fillText('BURGERS  ·  HOT DOGS  ·  NACHOS', 20, 50); g.fillStyle = '#f2f0e7'; g.font = '500 22px Inter, sans-serif'; ['Turn burger ............ 7', 'Hot dog .................. 4', 'Chips & queso .......... 4', 'Sweet tea / Gatorade .. 2'].forEach((l, i) => g.fillText(l, 24, 92 + i * 28)); }), emissive: '#ffffff', emissiveIntensity: .2 }));
    menu.position.set(CX + HW - .17, 2.2, CZ - 2.4); menu.rotation.y = -Math.PI / 2; A.add(menu);
    for (let k = 0; k < 4; k++) { const z = CZ - 2 + k * 1.3, st = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .07, 12), M({ color: '#b2342b' })); st.position.set(CX + 10.9, .75, z); A.add(st); const leg = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .75, 6), MAT.metal); leg.position.set(CX + 10.9, .37, z); A.add(leg); }
    const fridge = A.box(1.2, 2, .7, MAT.fridge, CX + 11.4, 0, CZ + 6.9); 
    for (const [x, z] of [[CX + 2.5, CZ - 4.5], [CX + 6.5, CZ - 4.5], [CX + 2.5, CZ + 1], [CX + 6.5, CZ + 1], [CX + 4.5, CZ + 5]]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, .05, 18), M({ color: '#f2f0e7', roughness: .5 })); t.position.set(x, .76, z); A.add(t); const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .76, 8), MAT.metal); p.position.set(x, .38, z); A.add(p); A.collider(x - .6, x + .6, z - .6, z + .6, .8);
      for (let c = 0; c < 4; c++) { const a = c * Math.PI / 2, cx = x + Math.cos(a) * .95, cz = z + Math.sin(a) * .95; const ch = new THREE.Group(); const s = new THREE.Mesh(new THREE.BoxGeometry(.42, .05, .42), MAT.rail); s.position.y = .46; ch.add(s); const b = new THREE.Mesh(new THREE.BoxGeometry(.42, .5, .05), MAT.rail); b.position.set(0, .72, -.2); ch.add(b); ch.position.set(cx, 0, cz); ch.rotation.y = Math.atan2(x - cx, z - cz); A.add(ch); }
    }
    const tv = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1, .06), MAT.black); tv.position.set(CX + 4.5, 2.8, CZ - HD + .2); A.add(tv);
    const tvs = new THREE.Mesh(new THREE.PlaneGeometry(1.72, .94), M({ map: canvasTex(344, 188, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7fb2dc'); gr.addColorStop(.5, '#bcd8ee'); gr.addColorStop(.5, '#4f8a3a'); gr.addColorStop(1, '#3a6a2a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f0e7'; g.font = '700 22px Oswald, sans-serif'; g.fillText('GOLF · FINAL ROUND', 12, 26); }), emissive: '#ffffff', emissiveIntensity: .45 })); tvs.position.set(CX + 4.5, 2.8, CZ - HD + .24); A.add(tvs);
    for (const [x, label] of [[CX + 3, 'MEN'], [CX + 6.2, 'WOMEN']]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.2), M({ color: '#6b4a2b' })); d.position.set(x, 1.1, CZ + HD - .17); d.rotation.y = Math.PI; A.add(d); sign(A, label, .8, .2, x, 2.45, CZ + HD - .18, Math.PI, { bg: '#141619', fg: '#F2F0E7', w: 256, h: 64, font: '700 40px Oswald, sans-serif' }); }
  }
  A.map.rects.push({ x: CX - HW, z: CZ - HD, w: CLUBHOUSE.w, d: CLUBHOUSE.d, kind: 'building', label: 'Clubhouse' });

  // the cart barn, with carts lined up
  function cart(x, z, ry) { const g = new THREE.Group(), body = M({ color: '#f2f0e7', roughness: .5 }); const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, .5, 2.3), body); b.position.y = .5; g.add(b); const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, .2, .5), M({ color: '#1d3b30' })); seat.position.set(0, .85, .15); g.add(seat); const roof = new THREE.Mesh(new THREE.BoxGeometry(1.3, .06, 1.9), M({ color: '#1d3b30' })); roof.position.set(0, 1.95, .1); g.add(roof); for (const s of [-1, 1]) for (const e of [-.75, .85]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.04, 1.1, .04), MAT.metal); p.position.set(s * .58, 1.4, e); g.add(p); } for (const s of [-1, 1]) for (const e of [-.8, .8]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .15, 12), MAT.black); w.rotation.z = Math.PI / 2; w.position.set(s * .55, .2, e); g.add(w); } const bag = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .8, 10), M({ color: '#e0541f' })); bag.position.set(0, 1.05, 1.05); bag.rotation.x = .3; g.add(bag); g.traverse(m => m.castShadow = true); g.position.set(x, 0, z); g.rotation.y = ry; A.add(g); A.collider(x - .7, x + .7, z - 1.2, z + 1.2, 1.9); }
  { const bx = -44, bz = 14; A.box(16, .2, 9, M({ color: '#3d3a36' }), bx, 3.4, bz, { collide: false }); for (const x of [bx - 7.8, bx + 7.8]) for (const z of [bz - 4.3, bz + 4.3]) A.box(.25, 3.4, .25, MAT.metal, x, 0, z); A.box(16, 3.4, .2, M({ map: tex('wood', 6, 2) }), bx, 0, bz + 4.4); sign(A, 'CART BARN', 3, .5, bx, 2.9, bz - 4.55, Math.PI, { bg: '#1d3b30', fg: '#F2F0E7', w: 512, h: 96, font: '700 60px Oswald, sans-serif' }); for (let k = 0; k < 6; k++) cart(bx - 6 + k * 2.4, bz + 1, Math.PI); }
  for (let k = 0; k < 3; k++) cart(CX - 9 + k * 2.4 + (k > 1 ? 13 : 0), CZ - HD - 8.5, Math.PI);

  // the putting green, with practice flags
  putEll({ x: PUTTING.x, z: PUTTING.z, rx: PUTTING.rz, rz: PUTTING.rx, ang: 0 }, fringeM, .02, 1.5); putEll({ x: PUTTING.x, z: PUTTING.z, rx: PUTTING.rz, rz: PUTTING.rx, ang: 0 }, greenM, .026);
  for (const [dx, dz] of [[-9, -2], [-3, 3], [4, -3], [9, 2], [0, -5]]) { const x = PUTTING.x + dx, z = PUTTING.z + dz; flat(new THREE.CircleGeometry(.054, 14), cupM, .03, x, z); const p = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .5, 5), poleM); p.position.set(x, .25, z); A.add(p); const f = new THREE.Mesh(new THREE.PlaneGeometry(.14, .1), M({ color: '#f2c21b', side: THREE.DoubleSide })); f.position.set(x + .07, .45, z); A.add(f); }
  sign(A, 'PRACTICE PUTTING GREEN', 2.4, .32, PUTTING.x - 15, .9, PUTTING.z, Math.PI / 2, { bg: '#1d3b30', fg: '#F2F0E7', w: 768, h: 100, font: '700 54px Oswald, sans-serif' });

  // the driving range: five tee mats, dividers, yardage flags, a ball machine; the chipping area beside it
  { const z0 = RANGE.z;
    flat(new THREE.PlaneGeometry(34, 8), teeM, .015, RANGE.x, z0 + 1);
    for (let k = 0; k < 5; k++) { const x = RANGE.x - 12 + k * 6; flat(new THREE.PlaneGeometry(1.6, 1.6), M({ color: '#3a7a3a', roughness: 1 }), .03, x, z0); const pyr = new THREE.Mesh(new THREE.ConeGeometry(.22, .22, 4), M({ color: '#f2f0e7' })); pyr.position.set(x + 1, .14, z0 + .4); A.add(pyr); A.box(.06, 1, 1.6, M({ color: '#1d3b30' }), x + 3, 0, z0, { collide: false }); }
    for (const yds of [50, 100, 150, 200, 250]) { const z = z0 - yds * YD; const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 3, 6), poleM); pole.position.set(RANGE.x, 1.5, z); A.add(pole); const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .7), M({ map: signTex(String(yds), { bg: '#e0541f', fg: '#F2F0E7', w: 256, h: 150, font: '700 100px Oswald, sans-serif' }), side: THREE.DoubleSide })); fl.position.set(RANGE.x + .6, 2.6, z); A.add(fl); flat(new THREE.RingGeometry(5, 6, 32), M({ color: '#9fc77c' }), .016, RANGE.x, z); }
    for (let i = 0; i < 260; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.03, 6, 4), M({ color: '#f2f0e7' })); b.position.set(RANGE.x + (Math.random() - .5) * 40, .03, z0 - 20 - Math.random() * 200); A.add(b); }
    A.box(1.2, 1.8, 1, M({ color: '#1d3b30' }), RANGE.x + 18, 0, z0 + 2.5); sign(A, 'RANGE BALLS', 1.1, .3, RANGE.x + 18, 1.5, z0 + 3.02, 0, { bg: '#1d3b30', fg: '#F2C21B', w: 512, h: 128, font: '700 64px Oswald, sans-serif' });
    sign(A, 'DRIVING RANGE · LAKESIDE GOLF ACADEMY', 6, .55, RANGE.x, 2.6, z0 + 4.6, 0, { bg: '#1d3b30', fg: '#F2F0E7', w: 1536, h: 140, font: '700 80px Oswald, sans-serif' });
    A.box(.15, 2.8, .15, MAT.metal, RANGE.x - 3, 0, z0 + 4.7); A.box(.15, 2.8, .15, MAT.metal, RANGE.x + 3, 0, z0 + 4.7);
    // chipping area: a small green with a flag
    putEll({ x: RANGE.x + 24, z: z0 - 14, rx: 6, rz: 8, ang: .3 }, greenM, .026); const p = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, 1.6, 6), poleM); p.position.set(RANGE.x + 24, .8, z0 - 14); A.add(p);
    putEll({ c: [RANGE.x + 18, z0 - 10], rx: 3, rz: 2, ang: 0 }, sandM, .034);
    A.map.labels.push({ x: RANGE.x, z: z0 - 60, text: 'Driving range' });
  }

  // the parking lot, the entrance road and the monument sign
  { const asph = M({ map: tex('asphalt', 10, 8), roughness: .95 });
    flat(new THREE.PlaneGeometry(80, 60), asph, .01, 0, 120);
    for (let x = -36; x <= 36; x += 3) { flat(new THREE.PlaneGeometry(.12, 5), MAT.paint, .015, x, 98); flat(new THREE.PlaneGeometry(.12, 5), MAT.paint, .015, x, 142); }
    flat(new THREE.PlaneGeometry(8, BOUNDS.maxZ - 150), asph, .01, 0, (150 + BOUNDS.maxZ) / 2);
    flat(new THREE.PlaneGeometry(4, 50), M({ map: tex('concrete', 1, 8) }), .015, -6, 70); // walk from the lot to the clubhouse
    const cols = ['#b2342b', '#f2f0e7', '#2d5fb5', '#141619', '#8a8f94', '#3a5f8a', '#e0541f', '#2f8f4e'];
    [[-33, 98], [-27, 98], [-18, 98], [-9, 98], [12, 98], [21, 98], [30, 98], [-30, 142], [-12, 142], [3, 142], [24, 142]].forEach(([x, z], i) => { car(A, x + 1.5, z, cols[i % cols.length], z < 120 ? 0 : Math.PI); A.collider(x + .6, x + 2.4, z - 2.2, z + 2.2, 1.5); });
    const mon = A.box(7, 1.6, .8, brick, 0, 0, 175); A.box(7.4, .2, 1, stone, 0, 1.6, 175, { collide: false });
    sign(A, 'LAKESIDE MEMORIAL GOLF COURSE', 6.4, .8, 0, 1.05, 175.42, 0, { bg: '#1d3b30', fg: '#F2F0E7', w: 1536, h: 190, font: '700 96px Oswald, sans-serif' });
    sign(A, 'CITY OF STILLWATER · PUBLIC GOLF', 4.4, .3, 0, .4, 175.42, 0, { bg: '#1d3b30', fg: '#C8A665', w: 1024, h: 70, font: '700 50px Oswald, sans-serif' });
    for (const s of [-1, 1]) for (let z = 180; z < 460; z += 22) lamp(A, s * 6, z);
    A.map.rects.push({ x: -40, z: 90, w: 80, d: 60, kind: 'road', label: 'Parking' });
  }
  // Alex's car, parked by the walk: the ride home
  { const c = makeCar('#2d5fb5'); c.position.set(-8, 0, 108); c.rotation.y = Math.PI / 2; A.add(c); A.collider(-9, -7, 105.8, 110.2, 1.6); A.alexCar = c; }
  A.door(-8, 112, "Ride home with Alex", 'apartment', 'fromGolf');
  A.spawns.fromCar = { ...A.world(-6, 104), yaw: Math.PI, place: 'Lakeside Memorial Golf Course' };
  A.spawns.porch = { ...A.world(CX - 6, CZ - HD - 2), yaw: Math.PI, place: 'Clubhouse porch' };
  A.bounds = { minX: A.offset.x + BOUNDS.minX + 5, maxX: A.offset.x + BOUNDS.maxX - 5, minZ: BOUNDS.minZ + 5, maxZ: BOUNDS.maxZ - 5 };
  A.map.rects.push({ x: BOUNDS.minX, z: BOUNDS.minZ, w: W, d: D, kind: 'floor' });
  return A;
}

/* ---------- BAILEY'S APARTMENT: a three-bedroom loft unit at Prime Place on W Elm Ave ---------- */
// From the unit's floor plan, mirrored the way Bailey remembers it: walk in the front door with the kitchen on your
// right and a bathroom and the washer/dryer on your left; the living room is straight ahead with the TV on the far
// wall; at the end of the living room, on the right, the staircase goes up to the loft (Bailey's room). The two
// roommates' bedrooms and two more bathrooms run down the right side. North (-z) is the far wall, the door is south.
function buildApartment() {
  const A = new Area('apartment', "Bailey's loft", { x: 15000, z: 0 });
  A.spawns = {}; A.surface = 'wood'; A.lightPreset = 'room';
  const H = 5.6, LY = 2.9, RH = 2.6, DX = -3; // ceiling, loft floor, room wall height, front door x
  const wall = M({ map: tex('plaster', 4, 3), color: '#f1ede4' }), floor = M({ map: tex('wood', 8, 5), roughness: .55, color: '#8a6a52' });
  const steel = M({ color: '#2a2d31', metalness: .6, roughness: .4 }), oak = M({ color: '#3a2c20', roughness: .5 }), tile = M({ map: tex('tile', 2, 2), color: '#e8e6e0' }), white = M({ color: '#f2f0e7' });
  A.room(-8, 8, 0, 9, H, { floor, wall, ceiling: M({ color: '#f4f1ea', emissive: '#ffffff', emissiveIntensity: .12 }), doorX: DX, doorW: 1.1 });
  const deco = { collide: false };
  // walls with door gaps: along x (fixed z) or along z (fixed x)
  const wX = (x0, x1, z, gaps = [], h = RH) => { let x = x0; for (const [c, w] of gaps) { if (c - w / 2 > x) A.box(c - w / 2 - x, h, .12, wall, (x + c - w / 2) / 2, 0, z, {}); A.box(w, h - 2.1, .12, wall, c, 2.1, z, deco); x = c + w / 2; } if (x1 > x) A.box(x1 - x, h, .12, wall, (x + x1) / 2, 0, z, {}); };
  const wZ = (z0, z1, x, gaps = [], h = RH) => { let z = z0; for (const [c, w] of gaps) { if (c - w / 2 > z) A.box(.12, h, c - w / 2 - z, wall, x, 0, (z + c - w / 2) / 2, {}); A.box(.12, h - 2.1, w, wall, x, 2.1, c, deco); z = c + w / 2; } if (z1 > z) A.box(.12, h, z1 - z, wall, x, 0, (z + z1) / 2, {}); };
  const ceilingAt = (x0, x1, z0, z1) => { const c = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), white); c.rotation.x = Math.PI / 2; c.position.set((x0 + x1) / 2, RH, (z0 + z1) / 2); A.add(c); };
  const windowN = (x, y, w = 1.4, h = 1.2) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), MAT.warmGlass); g.position.set(x, y, .03); A.add(g); A.box(w + .1, .06, .12, white, x, y - h / 2 - .06, .06, deco); };

  /* --- the right side: two bedrooms, two bathrooms --- */
  wZ(0, 9, .4, [[4.8, .9]]);                   // between the kitchen/stairs and the bedrooms (door to the hall)
  wX(.4, 8, 4.2, [[1.4, .85], [5.6, .9]]);      // bedrooms' south walls: bedroom 2 (west) and bedroom 3 (east)
  wZ(0, 4.2, 3.8);                              // between the two bedrooms
  wX(.4, 8, 5.4, [[2.3, .8], [6.2, .8]]);       // bathrooms' north walls
  wZ(5.4, 9, 4.2);                              // between the bathrooms
  ceilingAt(3.8, 8, 0, 9);
  // bedroom 2 (under the loft) and bedroom 3: a bed, a nightstand, a desk and chair, a window each
  for (const [x0, x1, look] of [[.4, 3.8, '#9fd3c7'], [3.8, 8, '#c7d39f']]) {
    const cx = (x0 + x1) / 2; A.box(1.5, .5, 2, oak, cx - .2, 0, 1.2); const q = new THREE.Mesh(new THREE.BoxGeometry(1.45, .12, 1.6), M({ color: look })); q.position.set(cx - .2, .56, 1.45); A.add(q);
    const pl = new THREE.Mesh(new THREE.BoxGeometry(1.1, .15, .35), white); pl.position.set(cx - .2, .6, .4); A.add(pl);
    A.box(.45, .55, .4, oak, cx + .9, 0, .4); A.box(1.1, .75, .55, oak, x1 - .45, 0, 3.2); const ch = new THREE.Mesh(new THREE.BoxGeometry(.45, .08, .45), MAT.black); ch.position.set(x1 - 1.2, .46, 3.2); A.add(ch);
    windowN(cx, 1.7); }
  // the two bathrooms: tub, toilet, vanity
  for (const [x0, x1] of [[.4, 4.2], [4.2, 8]]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 3.6), tile); f.rotation.x = -Math.PI / 2; f.position.set((x0 + x1) / 2, .007, 7.2); A.add(f);
    A.box(.75, .55, 1.6, white, x1 - .45, 0, 7.9); A.box(.45, .42, .6, white, x0 + .5, 0, 8.6, deco); A.box(1, .85, .5, oak, x0 + 1.4, 0, 8.7); const mr = new THREE.Mesh(new THREE.PlaneGeometry(.8, .8), M({ color: '#b9c6cc', metalness: .7, roughness: .1 })); mr.position.set(x0 + 1.4, 1.6, 8.93); mr.rotation.y = Math.PI; A.add(mr); }

  /* --- the left side by the door: a bathroom and the washer/dryer --- */
  wZ(5.6, 9, -5.3, [[7.6, .8]]); wX(-8, -5.3, 5.6);
  ceilingAt(-8, -5.3, 5.6, 9);
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 3.4), tile); f.rotation.x = -Math.PI / 2; f.position.set(-6.65, .007, 7.3); A.add(f);
    A.box(.75, .55, 1.6, white, -7.5, 0, 8.1); A.box(.45, .42, .6, white, -6.6, 0, 8.6, deco); A.box(1, .85, .5, oak, -6.4, 0, 6); }
  wX(-5.3, -3.6, 5.2, [], 2.3); wZ(5.2, 6.9, -3.6, [], 2.3); // the W/D closet
  A.box(.65, .9, .65, white, -4.85, 0, 6.2); A.box(.65, .9, .65, white, -4.15, 0, 6.2); sign(A, 'W / D', .5, .16, -4.5, 1.4, 6.88, Math.PI, { bg: '#f2f0e7', fg: '#2a2d31', w: 256, h: 80, font: '700 54px Oswald, sans-serif' });
  A.box(1.7, .02, .1, white, -4.45, 2.3, 6.9, deco);

  /* --- the kitchen, on the right as you walk in: counters on the back wall, an island with three stools --- */
  A.box(2.7, .9, .62, M({ color: '#2f3236' }), -1, 0, 8.65); A.box(2.8, .05, .66, M({ color: '#d8d4cc' }), -1, .9, 8.65, deco);
  { const sink = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .35), M({ color: '#9aa3a8', metalness: .8 })); sink.position.set(-.4, .94, 8.6); A.add(sink); for (const dx of [-.25, .25]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .02, 12), MAT.black); b.position.set(-1.7 + dx, .94, 8.65); A.add(b); } }
  A.box(.8, 1.9, .7, M({ color: '#d8dde0', metalness: .5, roughness: .3 }), -2.65 + .1, 0, 8.6);
  A.box(2.4, .92, .9, M({ color: '#2f3236' }), -1.1, 0, 6.7); A.box(2.5, .05, 1, M({ color: '#d8d4cc' }), -1.1, .92, 6.7, deco);
  { const sk = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .35), M({ color: '#9aa3a8', metalness: .8 })); sk.position.set(-.8, .96, 6.7); A.add(sk); const pz = new THREE.Mesh(new THREE.BoxGeometry(.4, .05, .4), M({ color: '#d8b66a' })); pz.position.set(-1.7, .99, 6.7); A.add(pz); const pt = new THREE.Mesh(new THREE.IcosahedronGeometry(.16, 0), MAT.leaf); pt.position.set(-.1, 1.1, 6.6); A.add(pt); }
  for (const x of [-1.9, -1.1, -.3]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .06, 12), MAT.black); st.position.set(x, .72, 5.95); A.add(st); const lg = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .72, 6), steel); lg.position.set(x, .36, 5.95); A.add(lg); }

  /* --- the living room, straight ahead: a sofa and two chairs round a striped rug, the TV on the far wall --- */
  const leatherM = M({ color: '#1d1f22', roughness: .55 });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.8), M({ map: canvasTex(64, 128, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = ['#7db556', '#f2f0e7', '#c8a665', '#2f6b3a'][i % 4]; g.fillRect(0, i * 8, w, 8); } }), roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.rotation.z = Math.PI / 2; rug.position.set(-4.7, .006, 2.9); A.add(rug);
  A.box(1, .4, .6, oak, -4.7, 0, 2.9);
  A.box(2.6, .45, .9, leatherM, -4.7, 0, 4.4); A.box(2.6, .45, .25, leatherM, -4.7, .45, 4.75, deco);
  for (const [x, ry] of [[-2.9, -Math.PI / 2], [-6.5, Math.PI / 2]]) { A.box(.9, .45, .9, leatherM, x, 0, 2.9); A.box(.25, .45, .9, leatherM, x + (ry < 0 ? .33 : -.33), .45, 2.9, deco); }
  for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(.4, .35, .12), M({ color: ['#e0541f', '#2d5fb5', '#f2f0e7'][k] })); c.position.set(-5.6 + k * .9, .72, 4.62); c.rotation.z = .15; A.add(c); }
  A.box(2, .5, .45, oak, -4.4, 0, .35); const tv = new THREE.Mesh(new THREE.BoxGeometry(1.7, .95, .05), MAT.black); tv.position.set(-4.4, 1.25, .25); A.add(tv);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.62, .88), M({ color: '#0b0d10', emissive: '#4a7ab0', emissiveIntensity: .35 })); scr.position.set(-4.4, 1.25, .28); A.add(scr);
  { const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.6, 6), steel); lamp.position.set(-7.4, .8, .6); A.add(lamp); const sh = new THREE.Mesh(new THREE.CylinderGeometry(.16, .22, .3, 14, 1, true), M({ color: '#f2f0e7', emissive: '#ffe0a0', emissiveIntensity: .5, side: THREE.DoubleSide })); sh.position.set(-7.4, 1.7, .6); A.add(sh); }
  A.box(.8, 2.6, .7, M({ color: '#e6e1d6' }), -2.6, 0, .35); sign(A, 'MECH.', .5, .16, -2.6, 2.2, .71, 0, { bg: '#e6e1d6', fg: '#2a2d31', w: 256, h: 80, font: '700 54px Oswald, sans-serif' });
  windowN(-6.6, 3.6, 1.6, 2.4); windowN(-3.6, 3.9, 1.4, 1.6);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), M({ color: '#d0652b' })); ball.position.set(-7.6, .12, 4.9); A.add(ball);
  const cue = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, 1.5, 8), MAT.black); cue.position.set(-3.7, .75, 8.85); cue.rotation.z = .08; A.add(cue);
  const poster = (x, y, z, ry, lines, bg) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.8, 1.1), M({ map: canvasTex(160, 220, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f0e7'; g.textAlign = 'center'; g.font = '700 26px Oswald, sans-serif'; lines.forEach((l, i) => g.fillText(l, w / 2, 60 + i * 36)); }) })); m.position.set(x, y, z); m.rotation.y = ry; A.add(m); };
  poster(-7.97, 1.7, 2.2, Math.PI / 2, ['COWBOY', 'BASKETBALL', '2025-26'], '#e0541f'); poster(-7.97, 1.7, 3.5, Math.PI / 2, ['EIGHT', 'BALL', 'HALL'], '#1d3b30');

  /* --- the staircase at the end of the living room, on the right, up to the loft --- */
  const SX0 = -.95, SX1 = .34, steps = 12, rise = LY / steps, run = .3, z0 = 4.6;
  for (let i = 0; i < steps; i++) A.box(SX1 - SX0, (i + 1) * rise, run, oak, (SX0 + SX1) / 2, 0, z0 - i * run - run / 2, { cast: false });
  { const a = new THREE.Vector3(SX0 + .04, 1, z0), b = new THREE.Vector3(SX0 + .04, LY + 1, z0 - steps * run), r = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, a.distanceTo(b), 8), steel); r.position.copy(a).add(b).multiplyScalar(.5); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); A.add(r); A.collider(SX0 - .02, SX0 + .06, z0 - steps * run, z0, LY + 1, 0); }

  /* --- the loft: over the stairs and bedroom 2, looking down on the living room --- */
  const slab = M({ color: '#3a2c20' }), LX0 = -1, LX1 = 3.8, LZ1 = 8.4;
  const piece = (x0, x1, z0, z1) => { A.box(x1 - x0, .3, z1 - z0, slab, (x0 + x1) / 2, LY - .3, (z0 + z1) / 2, { cast: false }); const t = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), floor); t.rotation.x = -Math.PI / 2; t.position.set((x0 + x1) / 2, LY + .005, (z0 + z1) / 2); A.add(t); };
  piece(SX1, LX1, 0, LZ1); piece(LX0, SX1, 0, z0 - steps * run); piece(LX0, SX1, z0 + .05, LZ1);
  // railings: over the living room, and round the stair opening
  A.box(.05, .05, LZ1, steel, LX0 + .02, LY + 1, LZ1 / 2, deco); for (let z = 0; z <= LZ1; z += .5) A.box(.03, 1, .03, steel, LX0 + .02, LY, z, deco); A.collider(LX0 - .03, LX0 + .07, 0, LZ1, LY + 1.1, LY);
  A.box(.05, .05, z0 - (z0 - steps * run), steel, SX1 + .02, LY + 1, z0 - steps * run / 2, deco); A.collider(SX1 - .03, SX1 + .07, z0 - steps * run, z0, LY + 1.1, LY);
  A.box(SX1 - LX0, .05, .05, steel, (LX0 + SX1) / 2, LY + 1, z0 + .05, deco); A.collider(LX0, SX1, z0, z0 + .1, LY + 1.1, LY);
  A.box(.12, H - LY, LZ1, wall, LX1, LY, LZ1 / 2, {}); A.box(LX1 - LX0, H - LY, .12, wall, (LX0 + LX1) / 2, LY, LZ1, {}); // loft walls (east and south)
  // Bailey's room up here: the bed with a nightstand, a desk with the laptop and a plant, a closet, two windows
  A.box(1.5, .5, 2, oak, 2.7, LY, 7); const quilt = new THREE.Mesh(new THREE.BoxGeometry(1.45, .12, 1.6), M({ color: '#1f2a44', roughness: .95 })); quilt.position.set(2.7, LY + .56, 6.8); A.add(quilt);
  { const pil = new THREE.Mesh(new THREE.BoxGeometry(1.1, .15, .35), white); pil.position.set(2.7, LY + .6, 7.8); A.add(pil); A.box(.45, .55, .4, oak, 1.6, LY, 7.9); }
  A.box(1.3, .75, .6, oak, 2.4, LY, 3.3); { const lap = new THREE.Mesh(new THREE.BoxGeometry(.34, .02, .24), MAT.black); lap.position.set(2.4, LY + .77, 3.4); A.add(lap); const lid = new THREE.Mesh(new THREE.BoxGeometry(.34, .22, .015), M({ color: '#141619', emissive: '#5fa8dc', emissiveIntensity: .3 })); lid.position.set(2.4, LY + .9, 3.53); lid.rotation.x = .25; A.add(lid); const ch = new THREE.Mesh(new THREE.BoxGeometry(.5, .1, .5), MAT.black); ch.position.set(2.4, LY + .48, 2.65); A.add(ch); const pt = new THREE.Mesh(new THREE.IcosahedronGeometry(.25, 0), MAT.leaf); pt.position.set(3.4, LY + .35, 3.9); A.add(pt); }
  A.box(.6, 2.2, 1.6, M({ color: '#e6e1d6' }), .65, LY, 7.4);
  { for (const x of [1.4, 2.9]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), MAT.warmGlass); g.position.set(x, LY + 1.6, .03); A.add(g); } }
  poster(3.73, LY + 1.5, 5.4, -Math.PI / 2, ['UNDECIDED', '...FOR NOW'], '#2d5fb5');
  // light
  for (const [x, y, z, i] of [[-4.6, 3.6, 3, 10], [-1.2, 2.3, 7, 6], [1.8, LY + 2.2, 4.5, 6], [5.9, 2.2, 2, 4], [2.1, 2.2, 2, 4]]) { const l = new THREE.PointLight('#ffe8c8', i, 9, 1.6); l.position.set(x, y, z); A.add(l); A.lights.push(l); }
  for (const [x, z] of [[-1.1, 6.7], [-4.6, 3]]) { const cord = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, 1.6, 4), MAT.black); cord.position.set(x, H - .8, z); A.add(cord); const bulb = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), MAT.lampGlow); bulb.position.set(x, H - 1.65, z); A.add(bulb); }
  A.door(DX, 8.3, 'Go outside', 'outside', 'fromApartment');
  A.spawns.fromStreet = { ...A.world(DX, 7.6), yaw: Math.PI, place: "Bailey's loft · Prime Place" };
  A.spawns.fromGolf = A.spawns.fromStreet;
  A.spot = { x: -4.6, z: 3.4 };
  for (const [x, z, t] of [[-4.7, 2, 'Living room'], [-1.1, 7.6, 'Kitchen'], [-6.6, 7.4, 'Bath'], [-4.5, 6, 'W/D'], [-.3, 2.6, 'Stairs'], [2.1, 1.8, 'Bedroom'], [5.9, 1.8, 'Bedroom'], [2.3, 7.2, 'Bath'], [6.1, 7.2, 'Bath'], [2.4, 5.6, 'Loft (upstairs)']]) A.map.labels.push({ x, z, text: t });
  return A;
}

/* ---------- THE STATE CHAMPIONSHIP GYM (Alex's flashback): a big high-school arena, packed for the final ---------- */
export const HS = { len: 28.65, wid: 15.24, rimX: 14.325 - 1.575 }; // court size and the rim's distance from centre (metres)
function buildHSGym() {
  const A = new Area('hsgym', 'State Championship', { x: 25000, z: 0 });
  A.spawns = {}; A.surface = 'wood'; A.lightPreset = 'arena';
  const W2 = 24, D2 = 19, CH = 14;
  A.room(-W2, W2, -D2, D2, CH, { floor: M({ color: '#2a2d31', roughness: .8 }), wall: M({ color: '#1d2a44', roughness: .9 }), ceiling: M({ color: '#0d0f12' }) });
  // the floor: maple with red and navy lines, keys and centre circle
  const ct = canvasTex(1146, 610, (g, w, h) => {
    const sx = w / HS.len, sz = h / HS.wid; g.fillStyle = '#d9b07a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(120,70,30,${.04 + Math.random() * .06})`; g.fillRect(0, i * h / 70, w, 1); }
    g.strokeStyle = '#1d2a44'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, h - 6); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 1.83 * sx, 0, 7); g.stroke(); g.fillStyle = '#b2342b'; g.beginPath(); g.arc(w / 2, h / 2, 1.8 * sx, 0, 7); g.fill();
    g.fillStyle = '#f2f0e7'; g.font = `700 ${Math.round(.9 * sx)}px Oswald, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STATE', w / 2, h / 2 - .45 * sz); g.fillText('FINAL', w / 2, h / 2 + .5 * sz);
    for (const s of [-1, 1]) { const bx = s < 0 ? 0 : w, dir = -s, rim = (HS.len / 2 - HS.rimX) * sx;
      g.fillStyle = s < 0 ? 'rgba(178,52,43,.85)' : 'rgba(29,42,68,.85)'; g.fillRect(s < 0 ? 0 : w - 5.8 * sx, h / 2 - 2.45 * sz, 5.8 * sx, 4.9 * sz);
      g.strokeStyle = '#f2f0e7'; g.lineWidth = 4; g.strokeRect(s < 0 ? 0 : w - 5.8 * sx, h / 2 - 2.45 * sz, 5.8 * sx, 4.9 * sz);
      g.beginPath(); g.arc(bx + dir * 5.8 * sx, h / 2, 1.8 * sx, -Math.PI / 2, Math.PI / 2, s > 0); g.stroke();
      g.strokeStyle = '#1d2a44'; g.lineWidth = 5; g.beginPath(); g.moveTo(bx, h / 2 - 6.02 * sz * .95); g.lineTo(bx + dir * 1.6 * sx, h / 2 - 6.02 * sz * .95); g.arc(bx + dir * rim, h / 2, 6.02 * sx, s < 0 ? -1.25 : Math.PI + 1.25, s < 0 ? 1.25 : Math.PI - 1.25, s > 0); g.lineTo(bx, h / 2 + 6.02 * sz * .95); g.stroke(); }
  });
  const court = new THREE.Mesh(new THREE.PlaneGeometry(HS.len, HS.wid), M({ map: ct, roughness: .35 })); court.rotation.x = -Math.PI / 2; court.position.y = .01; court.receiveShadow = true; A.add(court);
  { const apron = new THREE.Mesh(new THREE.PlaneGeometry(HS.len + 4, HS.wid + 4), M({ color: '#b2342b', roughness: .5 })); apron.rotation.x = -Math.PI / 2; apron.position.y = .005; A.add(apron); }
  // baskets on stanchions at both ends
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); const pad = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 1.6), M({ color: s < 0 ? '#b2342b' : '#1d2a44' })); pad.position.set(s * 2.9, .55, 0); g.add(pad);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.3, .16, .16), MAT.metal); arm.position.set(s * 1.75, 3.2, 0); arm.rotation.z = s * -.35; g.add(arm); const post = new THREE.Mesh(new THREE.BoxGeometry(.2, 3, .2), MAT.metal); post.position.set(s * 2.7, 2, 0); g.add(post);
    const board = new THREE.Mesh(new THREE.BoxGeometry(.04, 1.07, 1.83), M({ color: '#cfe6f2', transparent: true, opacity: .35, roughness: .05 })); board.position.set(s * .38, 3.45, 0); g.add(board);
    const sq = new THREE.Mesh(new THREE.PlaneGeometry(.59, .45), M({ color: '#ffffff', transparent: true, opacity: 0 })); g.add(sq);
    const rimM = new THREE.Mesh(new THREE.TorusGeometry(.23, .012, 6, 24), M({ color: '#e0541f', metalness: .4 })); rimM.rotation.x = Math.PI / 2; rimM.position.set(0, 3.05, 0); g.add(rimM);
    const net = makeNet(); net.position.set(0, 3.05, 0); g.add(net);
    g.position.set(s * HS.rimX, 0, 0); g.traverse(m => m.castShadow = true); A.add(g);
  }
  // bleachers packed both sides and behind the baskets, half red for Central, half navy for Northside
  const crowd = (x0, x1, z0, dir, rows, mixed) => {
    const n = Math.ceil((x1 - x0) / .55) * rows, body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.18, .36, 3, 8), M({ roughness: .8 }), n), head = new THREE.InstancedMesh(new THREE.SphereGeometry(.11, 8, 6), M({ roughness: .7 }), n);
    const o = new THREE.Object3D(), col = new THREE.Color(); let i = 0;
    for (let r = 0; r < rows; r++) { const y = .45 * (r + 1), z = z0 + dir * r * .8; A.box(x1 - x0, y, .8, M({ color: '#6b6e72', roughness: .9 }), (x0 + x1) / 2, 0, z, { cast: false }); for (let x = x0 + .3; x < x1; x += .55) { if (Math.random() < .06) continue; const red = mixed ? x < 0 : Math.random() < .55;
      o.position.set(x + (Math.random() - .5) * .1, y + .45, z); o.updateMatrix(); body.setMatrixAt(i, o.matrix); body.setColorAt(i, col.set(red ? (Math.random() < .8 ? '#b2342b' : '#f2f0e7') : (Math.random() < .8 ? '#1d2a44' : '#9ab0c8')));
      o.position.y = y + .85; o.updateMatrix(); head.setMatrixAt(i, o.matrix); head.setColorAt(i++, col.set(['#f1d3bd', '#e4bc9c', '#c9976f', '#9a6a47', '#6b4630'][i % 5])); } }
    body.count = head.count = i; A.add(body); A.add(head);
  };
  crowd(-14, 14, HS.wid / 2 + 2.6, 1, 10, true); crowd(-14, 14, -HS.wid / 2 - 2.6, -1, 10, true);
  // the benches and the scorer's table
  A.box(6, .8, .7, M({ color: '#141619' }), 0, 0, HS.wid / 2 + 1.4); sign(A, 'STATE CHAMPIONSHIP', 5.6, .5, 0, .45, HS.wid / 2 + 1.04, Math.PI, { bg: '#141619', fg: '#e0c060', w: 1024, h: 90, font: '700 64px Oswald, sans-serif' });
  for (const s of [-1, 1]) A.box(6, .45, .5, M({ color: s < 0 ? '#b2342b' : '#1d2a44' }), s * 7.5, 0, HS.wid / 2 + 1.5);
  // banners, the scoreboard over centre court, big lights
  sign(A, 'CLASS 6A STATE CHAMPIONSHIP', 16, 1.6, 0, 10.5, -D2 + .05, 0, { bg: '#1d2a44', fg: '#F2F0E7', font: '700 90px Oswald, sans-serif' });
  sign(A, 'CENTRAL  vs  NORTHSIDE', 14, 1.4, 0, 10.5, D2 - .05, Math.PI, { bg: '#b2342b', fg: '#F2F0E7', font: '700 90px Oswald, sans-serif' });
  { const sb = new THREE.Mesh(new THREE.BoxGeometry(4, 2.2, 4), MAT.black); sb.position.set(0, 10.5, 0); A.add(sb); for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), M({ color: '#0b0d10', emissive: '#e0541f', emissiveIntensity: .35 })); const a = k * Math.PI / 2; p.position.set(Math.sin(a) * 2.02, 10.5, Math.cos(a) * 2.02); p.rotation.y = a; A.add(p); } }
  for (let x = -12; x <= 12; x += 6) for (const z of [-5, 5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, .2, 1.6), MAT.lightPanel); p.position.set(x, CH - .4, z); A.add(p); }
  for (const [x, z] of [[-8, 0], [8, 0], [0, -6], [0, 6]]) { const l = new THREE.PointLight('#fff6ea', 40, 30, 1.2); l.position.set(x, 11, z); A.add(l); A.lights.push(l); }
  A.spawns.court = { ...A.world(0, 0), yaw: 0, place: 'State Championship' };
  A.map.rects.push({ x: -W2, z: -D2, w: 2 * W2, d: 2 * D2, kind: 'floor' });
  return A;
}

export function buildWorld(scene) {
  const areas = { outside: buildOutside(), arena: buildArena(), bowl: buildBowl(), stadium: buildStadium(), mart: buildMart(), hall: buildHall(), locker: buildLocker(), sets: buildSets(), library: buildLibrary(), dorm: buildDorm(), lecture: buildLecture(), weights: buildWeights(), offices: buildOffices(), golf: buildGolf(), apartment: buildApartment(), hsgym: buildHSGym() };
  for (const a of Object.values(areas)) scene.add(a.group);
  return areas;
}
export { MAT, canvasTex, M };
