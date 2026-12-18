// The playable slice of Stillwater: one outdoor block and three interiors.
// Units are meters. +x is east, +z is south, y is up.
// Each area keeps its own colliders, doors and camera-blocking meshes.
// Interiors are built far from the street and reached through door transitions.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeTable, makeBallMesh, rackBalls, R as BALL_R, SURF } from './pool.js';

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
  const road = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), MAT.asphalt); m.rotation.x = -Math.PI / 2; m.position.set(x, .01, z); m.receiveShadow = true; A.add(m); A.map.rects.push({ x: x - w / 2, z: z - d / 2, w, d, kind: 'road' }); };
  road(180, 7, 0, 0); road(7, 180, 0, 0); road(7, 90, 0, -135);
  const stripe = (w, d, x, z, mat = MAT.paint) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, .02, z); m.receiveShadow = true; A.add(m); };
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
  const lot = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), MAT.asphalt); lot.rotation.x = -Math.PI / 2; lot.position.set(35, .012, -25); lot.receiveShadow = true; A.add(lot);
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
  hoop.traverse(m => m.castShadow = true); hoop.position.set(-22, 0, 15); A.add(hoop); A.collider(-22.15, -21.85, 14.85, 15.15, 3.3);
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
  for (let z = -164; z <= -80; z += 8) { tree(A, 12, z, 1); tree(A, 76, z, 1); }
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
  };
  A.labelsAt = [{ x: 0, z: -2, text: 'Main St' }, { x: 2, z: 40, text: 'Knoblock St' }, { x: 2, z: -120, text: 'Knoblock St' }];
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
    const net = new THREE.Mesh(new THREE.CylinderGeometry(.23, .15, .42, 12, 1, true), M({ color: '#f2f0e7', transparent: true, opacity: .55, side: THREE.DoubleSide })); net.position.set(0, 2.83, 2.55); g.add(net);
    g.traverse(m => m.castShadow = true);
    g.position.set(side * 15.3, 0, zc); g.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; A.add(g);
    A.collider(side * 15.3 - .95, side * 15.3 + .95, zc - .7, zc + .7, 1.1);
  }
  // courtside: folding chairs along the south sideline; scorer's table and team benches on the north side (chart: VISITOR / SCORER'S TABLE / home)
  const chairMat = M({ color: '#141619', roughness: .5 });
  const chairs = [];
  for (const sgn of [-1, 1]) {
    for (let x = .31; x <= 9.6; x += .62) chairs.push([sgn * x, zc - 9.6, 0]);       // courtside seats along the north sideline
    for (let x = 3.8; x <= 12.5; x += .62) chairs.push([sgn * x, zc + 9.9, Math.PI]); // team benches on the south side, by the court-level doors
  }
  const cb = new THREE.InstancedMesh(new THREE.BoxGeometry(.48, .5, .07), chairMat, chairs.length), cp = new THREE.InstancedMesh(new THREE.BoxGeometry(.48, .06, .46), chairMat, chairs.length);
  chairs.forEach(([x, z, ry], i) => { const f = Math.cos(ry); o3.rotation.set(0, ry, 0); o3.position.set(x, .72, z - f * .2); o3.updateMatrix(); cb.setMatrixAt(i, o3.matrix); o3.position.set(x, .46, z); o3.updateMatrix(); cp.setMatrixAt(i, o3.matrix); });
  A.add(cb); A.add(cp);
  legs(chairs.map(([x, z, ry]) => [x, 0, z, ry]));
  for (const sgn of [-1, 1]) { A.collider(sgn > 0 ? 0 : -9.9, sgn > 0 ? 9.9 : 0, zc - 10, zc - 9.3, .9); A.collider(sgn > 0 ? 3.5 : -12.8, sgn > 0 ? 12.8 : -3.5, zc + 9.6, zc + 10.3, .9); }
  A.box(6, .8, .75, M({ color: '#141619' }), 0, 0, zc + 9.95);
  sign(A, "STILLWATER", 5.6, .5, 0, .45, zc + 9.56, Math.PI, { bg: '#141619', fg: '#e2561e', w: 1024, h: 90, font: '700 64px Oswald, sans-serif' });
  A.box(1.4, .9, .5, MAT.metal, -13.8, 0, zc + 9.9);
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), M({ color: '#d0652b', roughness: .8 })); b.position.set(-14.1 + (i % 3) * .3, .98 + Math.floor(i / 3) * .25, zc + 9.9); b.castShadow = true; A.add(b); }
  A.spots.waterStation = A.world(14, zc + 9.9);
  A.box(.9, .8, .6, M({ color: '#6c7a80' }), 14, 0, zc + 9.9);
  A.waterCase = new THREE.Group();
  for (let i = 0; i < 6; i++) { const bt = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .24, 8), M({ color: '#9fd3f0', roughness: .1, transparent: true, opacity: .8 })); bt.position.set(-.1 + (i % 3) * .1, .92, -.06 + Math.floor(i / 3) * .12); A.waterCase.add(bt); }
  A.waterCase.position.set(14, 0, zc + 9.9); A.waterCase.visible = false; A.add(A.waterCase);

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

function buildMart() {
  const A = new Area('mart', 'Corner Mart', { x: 2000, z: 0 });
  A.surface = 'tile';
  A.room(-7, 7, 0, 16, 3.6, { floor: M({ map: tex('tile', 7, 8), roughness: .3 }), wall: M({ map: tex('plaster', 3, 1) }), doorX: 0, doorW: 1.6 });
  // aisles
  const shelfColors = ['#c8342b', '#e6b422', '#2d6cb5', '#3a9d5d', '#e07b2a', '#7d3f98', '#f2f0e7'];
  const prod = new THREE.BoxGeometry(.22, .28, .18);
  const shelves = [[-4.2, 6.5], [0, 6.5], [4.2, 6.5]];
  shelves.forEach(([x, z]) => {
    A.box(1, 1.8, 6, MAT.shelf, x, 0, z, { map: { kind: 'prop' } });
    for (let lvl = 0; lvl < 4; lvl++) for (const side of [-1, 1]) for (let i = 0; i < 18; i++) {
      if (Math.random() < .12) continue;
      const m = new THREE.Mesh(prod, M({ color: shelfColors[Math.floor(Math.random() * shelfColors.length)], roughness: .6 }));
      m.position.set(x + side * .38, .25 + lvl * .43 + .14, z - 2.8 + i * .33); A.add(m);
    }
  });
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

export function buildWorld(scene) {
  const areas = { outside: buildOutside(), arena: buildArena(), bowl: buildBowl(), stadium: buildStadium(), mart: buildMart(), hall: buildHall() };
  for (const a of Object.values(areas)) scene.add(a.group);
  return areas;
}
export { MAT, canvasTex };
