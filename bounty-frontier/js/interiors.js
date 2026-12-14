'use strict';
// ============================================================
// Bounty Frontier · inside the buildings
// Every building is a hollow room you can walk into: walls with a doorway, a floor, a ceiling,
// window panes, furniture that fits what the place is, the people who work there, and warm lamplight.
// Furniture is merged into one mesh per building and only drawn when you're close.
// People are only made for the building you're in or standing at the door of.
// ============================================================
const INT = [], INT_GRID = new Map(), IGS = 64;
const GLOW_M = new T.MeshBasicMaterial({ vertexColors: true });
// rooms are lit per pixel so a lamp in the middle of the room lights the middle of a big wall (Lambert only lights the corners)
const ROOM_M = new T.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 0, specular: 0x000000 });
function partsMesh(P, g, shadow) { if (!P.p.length) return null; const m = new T.Mesh(mergeGeos(P.p), ROOM_M); m.castShadow = shadow; m.receiveShadow = true; g.add(m); P.p.length = 0; return m; }
const WIN_IN = new T.MeshBasicMaterial({ vertexColors: true, color: '#d8e6ee' });
const INT_LIGHT = new T.PointLight('#ffbf70', 0, 22, 2); INT_LIGHT.position.set(0, -500, 0); scene.add(INT_LIGHT);
const INT_LIGHT2 = new T.PointLight('#ffbf70', 0, 22, 2); INT_LIGHT2.position.set(0, -500, 0); scene.add(INT_LIGHT2);
const POSTER_M = (() => {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 180; const x = cv.getContext('2d');
  x.fillStyle = '#ecd6a4'; x.fillRect(0, 0, 128, 180); x.fillStyle = '#9e2a1d'; x.font = '26px Rye, serif'; x.textAlign = 'center'; x.fillText('WANTED', 64, 34);
  x.fillStyle = '#b99a68'; x.fillRect(30, 48, 68, 74); x.fillStyle = '#5a3a22'; x.beginPath(); x.arc(64, 78, 20, 0, 7); x.fill(); x.fillRect(42, 96, 44, 26);
  x.fillStyle = '#3a2414'; x.font = 'bold 18px serif'; x.fillText('$ REWARD', 64, 148); x.fillRect(24, 160, 80, 4);
  return new T.MeshLambertMaterial({ map: tex(cv) });
})();
const SCHED_M = (() => {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const x = cv.getContext('2d');
  x.fillStyle = '#1e1a16'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#c89b5a'; x.lineWidth = 8; x.strokeRect(4, 4, 504, 248);
  x.fillStyle = '#f3d9a4'; x.font = '34px Rye, serif'; x.textAlign = 'center'; x.fillText('FRONTIER LINE', 256, 48);
  x.font = 'bold 26px serif'; x.textAlign = 'left';
  [['Dry Gulch', 'ON TIME'], ['Iron Junction', 'ON TIME'], ['Payroll express', 'GUARDED'], ['Freight', 'DELAYED']].forEach(([a, b], i) => { x.fillStyle = '#f3d9a4'; x.fillText(a, 28, 100 + i * 40); x.fillStyle = b === 'ON TIME' ? '#9ad08a' : '#e8a050'; x.fillText(b, 330, 100 + i * 40); });
  return new T.MeshLambertMaterial({ map: tex(cv) });
})();
const SKINS2 = ['#d9a77a', '#b07a52', '#8a5a3a', '#e3b58e'];

// ---------------- the room itself ----------------
// o: { ty, n, x, z, y (ground under it), ang, w, d, h (wall height), ceil (room height), wb (wall base), fl (floor top),
//      col (outside), inCol (inside walls), floorCol, trim, doors: [{ x, w, h, back }], wins: [{ x, y }], side (windows on the side walls), g (the building's group) }
function makeInterior(o) {
  const I = Object.assign({ wb: 0, fl: 0.2, inCol: '#7a5a3e', floorCol: '#6a4a30', ceilCol: '#4a3424', trim: '#3d2a1c', doors: [{ x: 0, w: 2, h: 2.8 }], wins: [], side: false, people: [], acts: [], plats: [], live: [], swing: null }, o);
  I.ceil = Math.min(I.ceil || I.h, I.h); I.co = Math.cos(I.ang); I.si = Math.sin(I.ang);
  I.hw = I.w / 2; I.hd = I.d / 2; I.iw = I.hw - 0.3; I.id = I.hd - 0.3;
  I.toW = (lx, lz) => [I.x + lx * I.co + lz * I.si, I.z - lx * I.si + lz * I.co];
  I.toL = (x, z) => { const dx = x - I.x, dz = z - I.z; return [dx * I.co - dz * I.si, dx * I.si + dz * I.co]; };
  const r = Math.hypot(I.hw, I.hd) + 2;
  for (let gx = Math.floor((I.x - r) / IGS); gx <= Math.floor((I.x + r) / IGS); gx++) for (let gz = Math.floor((I.z - r) / IGS); gz <= Math.floor((I.z + r) / IGS); gz++) { const k = gx + ',' + gz; if (!INT_GRID.has(k)) INT_GRID.set(k, []); INT_GRID.get(k).push(I); }
  INT.push(I); if (!I.noShell) shell(I); return I;
}
// an oriented collider, in the room's own coordinates (y measured from the ground under the building)
function colO(I, lx, lz, hw, hd, y0, y1, o = {}) {
  const [x, z] = I.toW(lx, lz);
  return addCol(Object.assign({ t: 'o', x, z, co: I.co, si: I.si, hw, hd, y0: I.y + y0, top: I.y + y1, hy: I.y + y1, lo: y0 > 0.3 ? I.y + y0 : null }, o));
}
function shell(I) {
  const P = Parts(), Wp = Parts(), { w, d, h, hw, hd, wb, col } = I, ic = I.inCol, T1 = 0.2, T2 = 0.08, ceil = I.ceil, top = wb + h;
  // a wall across the front (sgn 1) or back (-1), split around its doorways
  const wallZ = sgn => {
    const z = sgn * (hd - T1 / 2), zi = z - sgn * (T1 + T2) / 2, cuts = I.doors.filter(dr => !!dr.back === (sgn < 0)).sort((a, b) => a.x - b.x); let x0 = -hw;
    const seg = (a, b) => { if (b - a < 0.05) return; const cx = (a + b) / 2, ww = b - a; P.box(ww, h, T1, col, cx, wb + h / 2, z); P.box(ww, ceil, T2, ic, cx, wb + ceil / 2, zi); colO(I, cx, z - sgn * T2 / 2, ww / 2, (T1 + T2) / 2, wb - 0.5, top + 0.4); };
    for (const dr of cuts) {
      const a = dr.x - dr.w / 2, b = dr.x + dr.w / 2; seg(x0, a); x0 = b;
      P.box(dr.w, h - dr.h, T1, col, dr.x, wb + dr.h + (h - dr.h) / 2, z); if (ceil > dr.h) P.box(dr.w, ceil - dr.h, T2, ic, dr.x, wb + dr.h + (ceil - dr.h) / 2, zi);
      colO(I, dr.x, z, dr.w / 2, T1, wb + dr.h, top + 0.4, { nw: 1 });
      for (const ex of [a - 0.07, b + 0.07]) P.box(0.14, dr.h, T1 + T2 + 0.08, I.trim, ex, wb + dr.h / 2, z - sgn * T2 / 2);
      P.box(dr.w + 0.42, 0.16, T1 + T2 + 0.08, I.trim, dr.x, wb + dr.h + 0.08, z - sgn * T2 / 2);
    }
    seg(x0, hw);
  };
  wallZ(1); wallZ(-1);
  for (const s of [-1, 1]) { P.box(T1, h, d, col, s * (hw - T1 / 2), wb + h / 2, 0); P.box(T2, ceil, d - 2 * T1, ic, s * (hw - T1 - T2 / 2), wb + ceil / 2, 0); colO(I, s * (hw - (T1 + T2) / 2), 0, (T1 + T2) / 2, hd, wb - 0.5, top + 0.4); }
  // floor, ceiling beams, the roof slab on top
  P.box(w - 2 * T1, 0.12, d - 2 * T1, I.floorCol, 0, I.fl - 0.06, 0);
  for (let i = -2; i <= 2; i++) P.box(w - 2 * T1, 0.012, 0.05, '#4a3220', 0, I.fl + 0.002, i * (d - 2) / 5);
  P.box(w - 2 * T1 - 2 * T2, 0.08, d - 2 * T1 - 2 * T2, I.ceilCol, 0, wb + ceil - 0.04, 0);
  for (const z of [-d / 4, 0, d / 4]) P.box(w - 2 * T1 - 2 * T2, 0.24, 0.24, '#3a2616', 0, wb + ceil - 0.2, z);
  if (!I.noRoof) P.box(w + 0.02, 0.3, d + 0.02, I.roof || col, 0, top + 0.15, 0);
  colO(I, 0, 0, hw, hd, wb + ceil - 0.1, wb + ceil + 0.4, { nw: 1 });
  if (!I.noRoof) colO(I, 0, 0, hw, hd, top - 0.05, top + 0.5, { nw: 1 });
  // window panes on the inside (and the side walls get windows of their own, inside and out)
  const pane = (x, y, z, ry) => { Wp.box(1.3, 1.3, 0.02, '#ffffff', x, wb + y, z, ry); P.box(1.5, 0.1, 0.12, I.trim, x, wb + y - 0.7, z, ry); P.box(0.06, 1.3, 0.04, I.trim, x, wb + y, z, ry); P.box(1.3, 0.06, 0.04, I.trim, x, wb + y, z, ry); };
  const zin = hd - T1 - T2 - 0.012;
  for (const wn of I.wins) if (wn.y + 0.7 < ceil) pane(wn.x, wn.y, zin, 0);
  if (I.side) for (const s of [-1, 1]) for (const z of I.d > 9 ? [-I.d / 5, I.d / 5] : [0]) {
    pane(s * (hw - T1 - T2 - 0.012), 1.7, z, Math.PI / 2);
    P.geo(bgeo(0.06, 1.3, 1.3), '#ffffff', M4(s * (hw + 0.03), wb + 1.7, z)); I.sideOut = I.sideOut || []; I.sideOut.push([s * (hw + 0.03), wb + 1.7, z]);
  }
  partsMesh(P, I.g, true);
  if (Wp.p.length) { const wm = new T.Mesh(mergeGeos(Wp.p), WIN_IN); I.g.add(wm); I.winMesh = wm; }
  if (I.sideOut) { const sp = Parts(); for (const [x, y, z] of I.sideOut) sp.box(0.06, 1.3, 1.3, '#ffffff', x, y, z); const sm = new T.Mesh(mergeGeos(sp.p), WIN_M); I.g.add(sm); }
  I.plats.push({ x0: -hw + T1, x1: hw - T1, z0: -hd + T1, z1: hd - T1, y0: I.fl, y1: I.fl });
}

// ---------------- furniture ----------------
function furnisher(I) {
  const P = Parts(), G = Parts(), fl = I.fl, iw = I.hw - 0.32, id = I.hd - 0.32;
  const solid = (x, z, hw, hd, ht, rot) => colO(I, x, z, rot ? hd : hw, rot ? hw : hd, fl, fl + ht);
  const F = {
    P, G, iw, id, fl,
    box(w, h, d, c, x, y, z, ry = 0, rx = 0, rz = 0) { P.box(w, h, d, c, x, fl + y, z, ry, rx, rz); },
    cyl(a, b, h, s, c, x, y, z, ry = 0, rx = 0, rz = 0) { P.cyl(a, b, h, s, c, x, fl + y, z, ry, rx, rz); },
    glow(w, h, d, c, x, y, z) { G.box(w, h, d, c, x, fl + y, z); },
    solid,
    table(x, z, w, d, c = '#6a4a2e', h = 0.8) { F.box(w, 0.08, d, c, x, h - 0.04, z); for (const a of [-1, 1]) for (const b of [-1, 1]) F.box(0.08, h - 0.08, 0.08, '#3a2616', x + a * (w / 2 - 0.1), (h - 0.08) / 2, z + b * (d / 2 - 0.1)); solid(x, z, w / 2, d / 2, h); },
    round(x, z, r, felt) { F.cyl(r, r, 0.07, 14, '#4a2e1c', x, 0.77, z); if (felt) F.cyl(r - 0.12, r - 0.12, 0.02, 14, felt, x, 0.815, z); F.cyl(0.08, 0.1, 0.74, 6, '#3a2616', x, 0.37, z); F.cyl(0.35, 0.35, 0.05, 8, '#3a2616', x, 0.03, z); solid(x, z, r * 0.8, r * 0.8, 0.8); },
    chair(x, z, ry, c = '#5a3a22') { const s = Math.sin(ry), q = Math.cos(ry); F.box(0.46, 0.06, 0.46, c, x, 0.46, z, ry); F.box(0.46, 0.55, 0.06, c, x - s * 0.21, 0.76, z - q * 0.21, ry); for (const a of [-1, 1]) for (const b of [-1, 1]) F.box(0.05, 0.44, 0.05, '#3a2616', x + a * 0.19, 0.22, z + b * 0.19); },
    stool(x, z) { F.cyl(0.2, 0.2, 0.06, 8, '#5a3a22', x, 0.72, z); F.cyl(0.04, 0.05, 0.7, 5, '#3a2616', x, 0.36, z); },
    counter(x, z, w, d, c = '#5a3a22', h = 1.1, topC = '#3a2414', rot) { F.box(rot ? d : w, h, rot ? w : d, c, x, h / 2, z); F.box((rot ? d : w) + 0.12, 0.08, (rot ? w : d) + 0.12, topC, x, h + 0.04, z); solid(x, z, w / 2, d / 2, h + 0.1, rot); },
    // shelves against a wall; ry turns them to face into the room; fill with little goods
    shelf(x, z, w, ry, goods = 'mixed', h = 2.4) {
      const s = Math.sin(ry), q = Math.cos(ry), ax = q, az = -s;   // the shelf runs along (ax, az)
      F.box(w, h, 0.06, '#4a3020', x - s * 0.22, h / 2, z - q * 0.22, ry);
      for (const e of [-1, 1]) F.box(0.06, h, 0.45, '#4a3020', x + ax * e * w / 2, h / 2, z + az * e * w / 2, ry);
      for (let k = 0; k < 4; k++) { const y = 0.35 + k * (h - 0.4) / 3; F.box(w, 0.05, 0.45, '#5a3a22', x, y, z, ry);
        if (k === 3 && goods !== 'bottles') continue;
        for (let u = -w / 2 + 0.2; u < w / 2 - 0.1; u += goods === 'bottles' ? 0.16 : 0.3) { const gx = x + ax * u, gz = z + az * u;
          if (goods === 'bottles') { F.cyl(0.04, 0.04, 0.24, 5, rpick(['#3a5a2a', '#6a3a1a', '#2a3a4a', '#8a6a2a', '#5a2a2a']), gx, y + 0.15, gz); }
          else if (goods === 'guns') { F.box(0.06, 0.06, 0.4, '#2a2420', gx, y + 0.06, gz, ry + Math.PI / 2); }
          else if (goods === 'ore') F.box(0.18, 0.14, 0.18, rpick(['#8a8a90', '#a88a4a', '#6a6a70', '#c9b070']), gx, y + 0.09, gz, rr(0, 3));
          else { const k2 = rnd(); if (k2 < 0.4) F.cyl(0.07, 0.07, 0.16, 6, rpick(['#a83a2a', '#c9a040', '#4a6a8a', '#8a8a8a']), gx, y + 0.1, gz); else if (k2 < 0.7) F.box(0.22, 0.2, 0.2, rpick(['#c9b08a', '#a87a4a', '#d8c8a0', '#8a6a4a']), gx, y + 0.12, gz, ry); else F.cyl(0.06, 0.06, 0.2, 6, rpick(['#5a7a8a', '#9ab0a0', '#d8d0b0']), gx, y + 0.12, gz); }
        } }
      solid(x, z, w / 2, 0.25, h, Math.abs(s) > 0.5);
    },
    bed(x, z, ry, blanket = rpick(['#7a2a24', '#2a4a6a', '#6a5a2a', '#4a6a3a'])) { const rot = Math.abs(Math.sin(ry)) > 0.5, s = Math.sin(ry), q = Math.cos(ry); F.box(rot ? 1.9 : 1, 0.35, rot ? 1 : 1.9, '#5a3a22', x, 0.3, z); F.box(rot ? 1.8 : 0.95, 0.14, rot ? 0.95 : 1.8, '#e8e0cc', x, 0.53, z); F.box(rot ? 1.3 : 0.97, 0.08, rot ? 0.97 : 1.3, blanket, x + s * 0.25, 0.63, z + q * 0.25); F.box(rot ? 0.4 : 0.7, 0.12, rot ? 0.7 : 0.4, '#f4ece0', x - s * 0.7, 0.66, z - q * 0.7); F.box(rot ? 0.08 : 1, 0.9, rot ? 1 : 0.08, '#4a2e1c', x - s * 0.97, 0.45, z - q * 0.97); solid(x, z, 0.5, 0.95, 0.7, rot); },
    stove(x, z) { F.cyl(0.38, 0.42, 0.9, 10, '#2a2826', x, 0.45, z); F.cyl(0.42, 0.42, 0.06, 10, '#1a1816', x, 0.93, z); F.cyl(0.09, 0.09, I.ceil - 1, 6, '#2a2826', x, 0.95 + (I.ceil - 1) / 2, z); F.glow(0.22, 0.14, 0.02, '#ff8a2a', x, 0.35, z + 0.4); solid(x, z, 0.42, 0.42, 1); I.lit = I.lit || [x, z]; },
    fireplace(x, z, ry) { const s = Math.sin(ry), q = Math.cos(ry), rot = Math.abs(s) > 0.5; F.box(rot ? 0.7 : 1.8, 1.4, rot ? 1.8 : 0.7, STONE, x, 0.7, z); F.box(rot ? 0.72 : 0.9, 0.7, rot ? 0.9 : 0.72, '#1a1410', x + s * 0.02, 0.4, z + q * 0.02); F.glow(rot ? 0.2 : 0.6, 0.3, rot ? 0.6 : 0.2, '#ff7a20', x + s * 0.2, 0.2, z + q * 0.2); F.box(rot ? 0.5 : 1.2, I.ceil - 1.4, rot ? 1.2 : 0.5, STONE, x - s * 0.1, 1.4 + (I.ceil - 1.4) / 2, z - q * 0.1); F.box(rot ? 0.9 : 2.1, 0.1, rot ? 2.1 : 0.9, '#3a2616', x, 1.45, z); solid(x, z, 0.9, 0.35, 1.5, rot); I.lit = I.lit || [x, z]; },
    rug(x, z, w, d, c = rpick(['#7a2a24', '#6a4a2a', '#2a4a5a', '#5a2a3a'])) { F.box(w, 0.015, d, c, x, 0.008, z); F.box(w - 0.3, 0.017, d - 0.3, '#c9a86a', x, 0.009, z); F.box(w - 0.5, 0.019, d - 0.5, c, x, 0.01, z); },
    barrel(x, z, c = '#6e4224') { F.cyl(0.36, 0.36, 0.95, 9, c, x, 0.48, z); F.cyl(0.37, 0.37, 0.05, 9, '#3a3a3a', x, 0.2, z); F.cyl(0.37, 0.37, 0.05, 9, '#3a3a3a', x, 0.78, z); solid(x, z, 0.36, 0.36, 0.95); },
    crate(x, z, s = 0.7, y = 0) { F.box(s, s, s, '#8a6a42', x, y + s / 2, z, rr(-0.3, 0.3)); F.box(s + 0.02, 0.06, s + 0.02, '#5a4028', x, y + s - 0.1, z); if (!y) solid(x, z, s / 2, s / 2, s); },
    sack(x, z) { F.box(0.45, 0.55, 0.35, '#c9b48a', x, 0.27, z, rr(0, 3)); F.box(0.2, 0.08, 0.2, '#a8946a', x, 0.58, z); },
    lantern(x, y, z, hang = true) { F.box(0.2, 0.06, 0.2, '#2a2420', x, y + 0.18, z); F.glow(0.14, 0.24, 0.14, '#ffd27a', x, y, z); F.box(0.2, 0.04, 0.2, '#2a2420', x, y - 0.14, z); if (hang) F.box(0.03, I.wb + I.ceil - fl - y - 0.2, 0.03, '#2a2420', x, (y + I.wb + I.ceil - fl) / 2 + 0.1, z); I.lamps = (I.lamps || 0) + 1; },
    bars(x0, x1, z, h = 2.6, c = '#2a2a2e') { F.box(x1 - x0, 0.08, 0.08, c, (x0 + x1) / 2, h, z); F.box(x1 - x0, 0.08, 0.08, c, (x0 + x1) / 2, 0.1, z); for (let x = x0 + 0.08; x < x1; x += 0.16) F.box(0.035, h, 0.035, c, x, h / 2, z); },
    rifle(x, y, z, ry) { F.box(0.05, 1.1, 0.07, '#2a2420', x, y + 0.55, z, ry); F.box(0.07, 0.42, 0.1, '#6a3a1e', x, y + 0.08, z, ry); },
    poster(x, y, z, ry) { const m = new T.Mesh(new T.PlaneGeometry(0.62, 0.86), POSTER_M); m.position.set(x, fl + y, z); m.rotation.y = ry; m.rotation.z = rr(-0.06, 0.06); I.extra.push(m); },
    person(lx, lz, ry, pose, kit = {}, act = null) { I.people.push({ lx, lz, ry, pose, kit, act }); },
    act(lx, lz, r, label, fn) { I.acts.push({ lx, lz, r, label, fn }); },
    done() { const g = new T.Group(); I.g.add(g); I.ig = g; partsMesh(P, g, false); if (G.p.length) g.add(new T.Mesh(mergeGeos(G.p), GLOW_M)); for (const e of I.extra) g.add(e); g.visible = false; },
  };
  I.extra = [];
  return F;
}
// what the people wear
const KITS = {
  bar: { shirt: '#ece4d4', vest: '#2a1a12', pants: '#2a2420', hat: null, hair: '#3a2414', beard: null },
  keep: { shirt: '#d8cfba', vest: '#5a4632', pants: '#3a3028', hat: null, hair: '#6a5a4a' },
  clerk: { shirt: '#e8e2d4', vest: '#2a2a3a', pants: '#2a2a2e', hat: null, hair: '#2a1a10' },
  sheriff: { shirt: '#c9b48a', coat: '#6a4a2e', pants: '#3a3a3a', hat: '#d8ccb0', badge: true },
  smith: { shirt: '#8a6a4a', vest: '#3a2a1c', pants: '#3a3028', hat: null, hair: '#2a1a10', beard: '#2a1a10' },
  patron: () => ({ shirt: rpick(['#8a3a2a', '#4a5a6a', '#6a6a4a', '#d8d0c0', '#5a4a3a']), vest: rpick(['#2a1a12', '#3a2a1c', null]), pants: rpick(['#3a3028', '#4a3a2a', '#2a2a2e']), hat: rpick(['#5a4632', '#2a2420', '#8a7a60', '#3a2a1c']), beard: rnd() < 0.4 ? '#4a3424' : null }),
  lady: () => ({ shirt: rpick(['#a84a5a', '#4a6a8a', '#8a6a9a']), pants: '#3a2a3a', dress: rpick(['#7a2a3a', '#2a3a5a', '#5a2a5a']), hat: null, hair: rpick(['#3a2414', '#8a5a2a', '#1a1210']) }),
  preacher: { shirt: '#ffffff', coat: '#111111', pants: '#111111', hat: '#111111' },
  doc: { shirt: '#f0ece4', coat: '#2a2a2e', pants: '#2a2a2e', hat: null, hair: '#9a9a9a', beard: '#9a9a9a' },
  miner: () => ({ shirt: rpick(['#6a5a4a', '#5a4a3a', '#7a6a52']), vest: null, pants: '#3a3a3e', hat: '#6a5a46', beard: rnd() < 0.6 ? '#4a3424' : null }),
};

// ---------------- each kind of building ----------------
const FURNISH = {
  SALOON(I, F) {
    const { iw, id } = F, GH = 4.1, gz = -id + 3.8;
    // the bar along the right wall, bottles and a mirror behind it, stools in front
    const bx_ = iw - 2.3; F.counter(bx_, -id / 2 + 0.6, id + 0.6, 0.8, '#5a2e1a', 1.12, '#2a1810', true);
    F.box(0.1, 0.1, id + 0.6, '#c9a040', bx_ - 0.5, 0.25, -id / 2 + 0.6);
    F.shelf(iw - 0.25, -id / 2, 4, -Math.PI / 2, 'bottles', 2.2);
    F.box(0.05, 1.2, 3, '#a8c0c8', iw - 0.05, 2.9, -id / 2); F.box(0.08, 1.4, 3.2, '#6a4a1e', iw - 0.02, 2.9, -id / 2);
    for (let z = -id + 1; z < 1.2; z += 1.2) F.stool(bx_ - 1.1, z);
    for (let z = -id + 1.4; z < 1; z += 1.6) { F.cyl(0.04, 0.04, 0.22, 6, '#c9a040', bx_, 1.27, z); }
    F.person(iw - 1.3, -2, -Math.PI / 2, 'bar', KITS.bar, true);
    F.person(bx_ - 1.1, -2.6, Math.PI / 2, 'drink', KITS.patron());
    F.person(bx_ - 1.1, -0.2, Math.PI / 2, 'drink', KITS.patron());
    F.act(bx_ - 1.1, -1.4, 2.4, 'E — Buy a whiskey · $3', () => { if (save.money < 3) { toast('Not enough money', 'A whiskey costs $3'); return; } save.money -= 3; P.hp = Math.min(100, P.hp + 35); persist(); sfx.drink(); toast('Whiskey', 'It burns going down · +35 health'); });
    // the poker table, with an empty chair for you
    for (const [tx, tz, n] of [[-1.4, 2.2, 3]]) {
      F.round(tx, tz, 0.95, '#2a5a3a');
      for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + 0.4, cx = tx + Math.sin(a) * 1.35, cz = tz + Math.cos(a) * 1.35; F.chair(cx, cz, a + Math.PI); if (i < n) F.person(tx + Math.sin(a) * 1.2, tz + Math.cos(a) * 1.2, a + Math.PI, 'cards', KITS.patron()); }
      for (let i = 0; i < 9; i++) { const a = rr(0, 6.28), r = rr(0.1, 0.6); F.box(0.12, 0.005, 0.17, '#f4f0e8', tx + Math.sin(a) * r, 0.83, tz + Math.cos(a) * r, rr(0, 3)); }
      for (let i = 0; i < 14; i++) { const a = rr(0, 6.28), r = rr(0.25, 0.7); F.cyl(0.045, 0.045, 0.02 + (i % 3) * 0.02, 8, rpick(['#c82a2a', '#2a4ac8', '#f4f0e8', '#1a1a1a']), tx + Math.sin(a) * r, 0.84, tz + Math.cos(a) * r); }
      F.lantern(tx, 2.7, tz);
    }
    F.act(-2.55, 2.75, 1.5, 'E — Sit in on five-card draw', () => openPoker());
    // the blackjack table: the dealer behind it, two players on stools, a shoe and chips
    { const tx = 1.8, tz = -1.6;
      F.table(tx, tz, 2.2, 1.0, '#4a2e1c', 0.86); F.box(2.0, 0.02, 0.82, '#2a6a3e', tx, 0.87, tz); F.box(2.06, 0.05, 0.06, '#c9a040', tx, 0.88, tz + 0.46);
      F.box(0.22, 0.14, 0.32, '#3a2414', tx + 0.7, 0.95, tz - 0.25); F.box(0.03, 0.12, 0.3, '#f4f0e8', tx + 0.6, 0.95, tz - 0.25);
      for (let i = 0; i < 4; i++) for (let k = 0; k < 3 + i; k++) F.cyl(0.045, 0.045, 0.02, 8, ['#c82a2a', '#2a4ac8', '#f4f0e8', '#1a1a1a'][i], tx - 0.6 + i * 0.14, 0.89 + k * 0.02, tz - 0.3);
      for (const [x, z] of [[tx - 0.5, tz + 0.15], [tx + 0.1, tz + 0.2], [tx - 0.15, tz - 0.15]]) F.box(0.12, 0.005, 0.17, '#f4f0e8', x, 0.885, z, rr(-0.4, 0.4));
      F.person(tx, tz - 0.85, 0, 'bar', KITS.bar, true);
      for (const x of [tx - 0.85, tx + 0.85]) { F.stool(x, tz + 0.75); F.person(x, tz + 0.75, Math.PI, 'cards', KITS.patron()); }
      F.lantern(tx, 2.7, tz);
      F.act(tx, tz + 1.0, 1.4, 'E — Play blackjack', () => openBlackjack(INT.indexOf(I))); }
    // the pool table along the left side, cues and a rack of balls
    { const tx = -4.4, tz = 0.6;
      F.box(1.5, 0.16, 2.7, '#4a2a14', tx, 0.78, tz); F.box(1.24, 0.03, 2.44, '#1f7a4d', tx, 0.87, tz); F.box(1.3, 0.6, 2.5, '#3a2010', tx, 0.4, tz);
      for (const a of [-1, 1]) for (const b of [-1, 0, 1]) F.cyl(0.07, 0.07, 0.02, 8, '#0b0805', tx + a * 0.64, 0.875, tz + b * 1.24);
      for (const a of [-1, 1]) for (const b of [-1, 1]) F.box(0.16, 0.1, 0.16, '#2a1608', tx + a * 0.6, 0.05, tz + b * 1.2);
      const bc = ['#f4f0e4', '#e8b72f', '#2a4ac8', '#c82a2a', '#111', '#6a2a9a', '#e8782a', '#2a8a4a'];
      bc.forEach((c, i) => F.cyl(0.03, 0.03, 0.06, 6, c, tx + (i ? (i % 3 - 1) * 0.07 : 0), 0.92, tz + (i ? -0.6 - Math.floor(i / 3) * 0.06 : 0.6)));
      F.box(0.025, 0.025, 1.45, '#d9b98a', tx + 0.25, 0.93, tz + 0.1, 0.25); F.box(0.03, 1.45, 0.03, '#d9b98a', tx - 0.85, 0.72, tz + 1.5, 0, 0, 0.12);
      F.solid(tx, tz, 0.75, 1.35, 0.95);
      F.lantern(tx, 2.6, tz - 0.6); F.lantern(tx, 2.6, tz + 0.6);
      F.person(tx + 1.05, tz + 1.75, -2.4, 'drink', KITS.patron());
      F.act(tx + 0.9, tz, 1.7, 'E — Shoot pool for money', () => openPool()); }
    // the piano under the balcony, and someone playing it
    const px = -iw + 3.2, pz = -id + 0.55; F.box(1.7, 1.3, 0.6, '#2a1a12', px, 0.65, pz); F.box(1.5, 0.05, 0.25, '#f4f0e8', px, 0.95, pz + 0.4); for (let i = 0; i < 9; i++) F.box(0.05, 0.03, 0.14, '#111', px - 0.6 + i * 0.15, 0.98, pz + 0.36); F.box(1.7, 0.05, 0.25, '#2a1a12', px, 0.92, pz + 0.3); F.solid(px, pz + 0.1, 0.85, 0.42, 1.3);
    F.box(0.8, 0.5, 0.35, '#3a2616', px, 0.25, pz + 1.0); F.person(px, pz + 1.0, Math.PI, 'piano', KITS.patron());
    // the balcony along the back with rooms behind it, and the stairs up the left wall
    F.box(2 * iw, 0.22, 3.8, '#5a3a22', 0, GH - 0.11, -id + 1.9); colO(I, 0, -id + 1.9, iw, 1.9, I.fl + GH - 0.25, I.fl + GH, { nw: 1 });
    I.plats.push({ x0: -iw, x1: iw, z0: -id, z1: gz, y0: I.fl + GH, y1: I.fl + GH });
    for (let x = -iw + 1.7; x <= iw; x += 0.3) F.box(0.05, 0.9, 0.05, '#4a2e1c', x, GH + 0.45, gz); F.box(2 * iw - 1.6, 0.08, 0.1, '#3a2414', 0.8, GH + 0.92, gz);
    for (const x of [-iw + 1.6, 0, iw - 0.2]) F.box(0.2, GH, 0.2, '#4a2e1c', x, GH / 2, gz);
    for (const [k, x] of [[1, -iw + 3.2], [2, 0], [3, iw - 2.6]]) { F.box(1, 2.2, 0.06, '#4a2416', x, GH + 1.1, -id + 0.05); F.glow(0.06, 0.06, 0.06, '#e8c547', x + 0.35, GH + 1.05, -id + 0.1); F.box(0.3, 0.18, 0.02, '#c9a040', x, GH + 2.0, -id + 0.08); }
    for (const x of [-iw + 1.6, iw - 1]) F.lantern(x, GH + 1.9, -id + 0.4, false);
    const sx = -iw + 0.7, z0 = 4.6, z1 = gz, n = 14;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; F.box(1.3, 0.12, (z0 - z1) / n + 0.02, '#6a4a2e', sx, t * GH - 0.06, lerp(z0, z1, t)); }
    const sl = Math.hypot(z0 - z1, GH), sa = Math.atan2(GH, z0 - z1); F.box(0.1, 0.3, sl, '#3a2414', sx + 0.68, GH / 2, (z0 + z1) / 2, 0, sa); F.box(0.06, 0.06, sl, '#3a2414', sx + 0.68, GH / 2 + 0.9, (z0 + z1) / 2, 0, sa);
    I.plats.push({ x0: -iw - 0.1, x1: -iw + 1.4, z0: z1, z1: z0, y0: I.fl + GH, y1: I.fl, ax: 'z' });
    colO(I, sx + 0.72, (z0 + 2) / 2, 0.06, (z0 - 2) / 2, I.fl, I.fl + 1.3);   // the stair rail keeps you from walking under the low end
    // lamps, a spittoon, the swinging doors
    for (const z of [-1, 3]) F.lantern(0, I.ceil - 1, z);
    F.cyl(0.18, 0.14, 0.3, 8, '#c9a040', bx_ - 0.7, 0.15, 1.6);
    I.batwing = true;
  },
  SHERIFF(I, F) {
    const { iw, id } = F;
    // the sheriff's desk facing the door
    F.table(-1.2, 0.6, 2, 1, '#4a2e1c', 0.82); F.box(0.4, 0.05, 0.3, '#ecd6a4', -1.4, 0.86, 0.6, 0.3); F.box(0.15, 0.15, 0.15, '#2a2420', -0.4, 0.9, 0.5); F.chair(-1.2, -0.25, 0);
    F.person(-1.2, -0.3, 0, 'desk', KITS.sheriff); I.desk = [-1.2, 1.6];
    // jail cells across the back: bars, cots, a bucket
    const cz = -id + 2.6; F.bars(-iw, iw, cz, 2.7); F.box(0.12, 2.7, 2.6, '#2a2a2e', 0, 1.35, -id + 1.3); colO(I, 0, cz, iw, 0.06, I.fl, I.fl + 2.7);
    for (const s of [-1, 1]) { F.box(0.8, 0.3, 1.9, '#5a4a3a', s * (iw - 0.5), 0.35, -id + 1.3); F.box(0.75, 0.08, 1.8, '#8a7a5a', s * (iw - 0.5), 0.54, -id + 1.3); F.cyl(0.16, 0.14, 0.3, 8, '#5a5a5a', s * 1.2, 0.15, -id + 0.4); }
    if (I.t % 2 === 0) F.person(iw - 0.6, -id + 1.4, -Math.PI / 2, 'sit', KITS.patron());
    // wanted posters, a bounty board, the gun rack, a stove, a filing cabinet
    for (let i = 0; i < 4; i++) F.poster(-iw - 0.0 + 0.02, 1.8 + (i % 2) * 0.3, 1.4 + i * 0.75 - 1.5, Math.PI / 2);
    F.box(0.08, 1.3, 2.2, '#6b4a2e', -iw + 0.04, 1.7, -1.4); F.box(0.02, 0.5, 0.36, '#ecd6a4', -iw + 0.1, 1.85, -2); F.box(0.02, 0.5, 0.36, '#ecd6a4', -iw + 0.1, 1.75, -1.4); F.box(0.02, 0.5, 0.36, '#ecd6a4', -iw + 0.1, 1.85, -0.8);
    I.board = [-iw + 1, -1.4];
    F.box(0.15, 1.6, 2, '#4a2e1c', iw - 0.1, 1.3, 2.4); for (let i = 0; i < 5; i++) F.rifle(iw - 0.25, 0.6, 1.6 + i * 0.4, Math.PI / 2);
    F.stove(iw - 0.9, 0.2); F.box(0.6, 1.3, 0.5, '#3a3a3e', iw - 0.45, 0.65, -1.4); F.solid(iw - 0.45, -1.4, 0.3, 0.25, 1.3);
    F.lantern(-1.2, I.ceil - 1, 0.6);
  },
  'GENERAL STORE'(I, F) {
    const { iw, id } = F;
    F.counter(0, -1.6, 6, 0.8, '#6a4a2e'); F.counter(3.4, 0.2, 2.8, 0.8, '#6a4a2e', 1.1, '#3a2414', true);
    F.box(0.5, 0.15, 0.35, '#c9a040', -1.8, 1.2, -1.6); F.cyl(0.12, 0.12, 0.05, 8, '#c9a040', -1.95, 1.4, -1.6); F.cyl(0.12, 0.12, 0.05, 8, '#c9a040', -1.65, 1.4, -1.6); F.box(0.03, 0.3, 0.03, '#8a6a2a', -1.8, 1.32, -1.6);   // the scale
    F.cyl(0.18, 0.18, 0.3, 8, '#d8d0c0', 0.8, 1.27, -1.6);
    F.person(0, -2.5, 0, 'keep', KITS.keep); I.counter = [0, -0.7];
    F.shelf(0, -id + 0.3, 2 * iw - 1, 0, 'mixed'); F.shelf(-iw + 0.3, 0.5, 6, Math.PI / 2, 'mixed'); F.shelf(iw - 0.3, -3.8, 3, -Math.PI / 2, 'mixed');
    F.barrel(-1.6, 3.6); F.barrel(-2.4, 4.3, '#7a4a2a'); F.barrel(1.4, 4.6); F.crate(2.6, 4.8); F.crate(2.6, 4.8, 0.55, 0.7); F.crate(-3.6, 4.8, 0.8);
    for (let i = 0; i < 5; i++) F.sack(-3.8 + i * 0.5, 3.3);
    for (const x of [-2.5, 2.5]) F.lantern(x, I.ceil - 1, 0.5);
  },
  GUNSMITH(I, F) {
    const { iw, id } = F;
    F.counter(0, -1.4, 5, 0.8, '#4a2e1c');
    F.box(2.2, 0.5, 0.7, '#3a2414', -1.6, 0.85, 1.6); F.box(2.1, 0.05, 0.62, '#b8d0d8', -1.6, 1.12, 1.6); F.solid(-1.6, 1.6, 1.1, 0.35, 1.1); for (let i = 0; i < 4; i++) F.box(0.3, 0.05, 0.12, '#2a2420', -2.3 + i * 0.45, 0.98, 1.6, 0.4);   // a glass case of revolvers
    F.box(2 * iw - 1, 2.2, 0.12, '#5a3a22', 0, 1.6, -id + 0.08); for (let x = -iw + 1; x < iw - 0.5; x += 0.42) F.rifle(x, 0.9, -id + 0.25, 0);
    for (let i = 0; i < 6; i++) F.box(0.4, 0.22, 0.28, rpick(['#8a3a2a', '#6a6a3a', '#4a5a6a']), 1.4 + (i % 3) * 0.45, 1.26 + Math.floor(i / 3) * 0.22, -1.4);
    F.table(iw - 0.6, 1.6, 1, 2.4, '#5a3a22', 0.9); F.box(0.3, 0.25, 0.4, '#4a4a4e', iw - 0.6, 1.05, 1.2); F.box(0.05, 0.05, 0.8, '#2a2420', iw - 0.6, 0.98, 2.1);
    F.box(0.06, 1, 1, '#d8c8a0', -iw + 0.04, 1.8, -1); F.cyl(0.35, 0.35, 0.02, 12, '#a83a2a', -iw + 0.08, 1.8, -1, 0, 0, Math.PI / 2); F.cyl(0.15, 0.15, 0.025, 12, '#f4ece0', -iw + 0.09, 1.8, -1, 0, 0, Math.PI / 2);
    F.person(0, -2.3, 0, 'keep', KITS.keep); I.counter = [0, -0.5];
    F.lantern(0, I.ceil - 1, 0);
  },
  STABLES(I, F) {
    const { iw, id } = F;
    F.floorCol = '#8a7a52';
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) { const z = -id + 0.2 + k * 2.6; F.box(2.6, 1.5, 0.1, '#5a3a22', s * (iw - 1.3), 0.75, z); colO(I, s * (iw - 1.3), z, 1.3, 0.06, I.fl, I.fl + 1.5); }
      F.box(0.1, 0.1, 7.8, '#4a2e1c', s * (iw - 2.6), 1.4, -id + 4); F.box(2.4, 0.5, 0.5, '#6a4a2e', s * (iw - 1.3), 0.6, -id + 0.6);
    }
    for (let i = 0; i < 6; i++) F.box(1.1, 0.5, 0.6, '#d8c070', -iw + 0.7 + (i % 3) * 0.05, 0.25 + Math.floor(i / 3) * 0.5, 2.4 + (i % 3) * 0.65);
    F.solid(-iw + 0.7, 3, 0.6, 1, 1);
    for (let i = 0; i < 3; i++) { F.box(0.5, 0.3, 0.6, '#6a3a1e', iw - 0.4, 1.3, 1.6 + i * 0.8); F.box(0.05, 0.5, 0.45, '#5a2e16', iw - 0.38, 0.95, 1.6 + i * 0.8); }
    F.box(0.06, 0.06, 2.6, '#3a2414', iw - 0.4, 1.15, 2.4);
    F.box(0.04, 1.5, 0.04, '#6a4a2e', -iw + 1.5, 0.75, 4.2, 0, 0.15); F.counter(iw - 1.6, 4.4, 1.6, 0.6, '#5a3a22');
    F.person(iw - 1.6, 5.1, Math.PI, 'keep', KITS.keep); I.counter = [iw - 1.6, 3.6];
    I.horses = [[-(iw - 1.3), -id + 1.5], [iw - 1.3, -id + 4.1], [-(iw - 1.3), -id + 6.7]];
    F.lantern(0, I.ceil - 1.5, -1); F.lantern(0, I.ceil - 1.5, 3);
  },
  BANK(I, F) {
    const { iw, id } = F;
    // teller windows: a counter across the room with bars above it
    const cz = -0.8; F.counter(0, cz, 2 * iw - 2, 0.7, '#5a3420', 1.1, '#2a1810'); colO(I, 0, cz, iw - 1, 0.35, I.fl, I.fl + 2.4);
    for (let x = -iw + 1; x < iw - 1; x += 0.16) F.box(0.03, 1.2, 0.03, '#c9a040', x, 1.75, cz);
    F.box(2 * iw - 2, 0.1, 0.2, '#3a2414', 0, 2.4, cz);
    F.person(-1.4, cz - 0.9, 0, 'keep', KITS.clerk); F.person(1.8, cz - 0.9, 0, 'keep', KITS.clerk);
    // the vault door on the back wall, a safe, the banker's desk
    F.cyl(1.2, 1.2, 0.35, 16, '#3a3a40', -1, 1.4, -id + 0.2, 0, Math.PI / 2); F.cyl(0.9, 0.9, 0.4, 16, '#4a4a52', -1, 1.4, -id + 0.25, 0, Math.PI / 2); F.cyl(0.35, 0.35, 0.1, 8, '#c9a040', -1, 1.4, -id + 0.5, 0, Math.PI / 2); for (let i = 0; i < 4; i++) F.box(0.06, 0.8, 0.06, '#c9a040', -1, 1.4, -id + 0.55, 0, 0, i * Math.PI / 4);
    F.box(1, 1.1, 0.8, '#2a2a2e', iw - 0.8, 0.55, -id + 0.6); F.cyl(0.12, 0.12, 0.05, 8, '#c9a040', iw - 0.8, 0.7, -id + 1.02, 0, Math.PI / 2); F.solid(iw - 0.8, -id + 0.6, 0.5, 0.4, 1.1);
    F.table(-iw + 1.4, 3, 1.6, 0.9, '#4a2416'); F.chair(-iw + 1.4, 2.2, 0); F.box(0.3, 0.05, 0.4, '#ecd6a4', -iw + 1.2, 0.86, 3);
    for (const x of [1.8, -0.2]) { F.box(1.8, 0.45, 0.5, '#4a2e1c', x, 0.45, 3.6); F.box(1.8, 0.5, 0.08, '#4a2e1c', x, 0.9, 3.85); }
    F.rug(0, 2, 3, 3, '#6a2a24'); F.lantern(0, I.ceil - 1, 1.5);
    F.act(0, cz + 0.9, 2.2, 'E — Talk to the teller', () => toast('First Frontier Bank', `"Your $${save.money} is safe as houses, partner."`));
  },
  HOTEL(I, F) {
    const { iw, id } = F, pz = -0.6;
    // the front desk, keys on the wall, a bell
    F.counter(iw - 2.2, 2.2, 3, 0.8, '#5a2e1a', 1.1, '#2a1810', true); F.cyl(0.08, 0.1, 0.08, 8, '#c9a040', iw - 2.2, 1.18, 1.6);
    F.box(0.06, 0.9, 1.6, '#4a2e1c', iw - 0.05, 1.8, 2.2); for (let i = 0; i < 8; i++) F.box(0.05, 0.12, 0.05, '#e8c547', iw - 0.12, 1.55 + Math.floor(i / 4) * 0.4, 1.6 + (i % 4) * 0.4);
    F.person(iw - 1.2, 2.2, -Math.PI / 2, 'keep', KITS.clerk);
    F.act(iw - 3, 2.2, 2.2, 'E — Rent a room for the night · $10', () => { if (save.money < 10) { toast('Not enough money', 'A room is $10'); return; } save.money -= 10; P.hp = 100; P.de = 100; persist(); sfx.coin(); toast('A good night\'s sleep', 'Full health and Dead Eye · $10'); });
    // the lobby: chairs, a rug, a potted plant
    F.rug(-1, 2.4, 3.6, 2.6); for (const [x, z, a] of [[-2.4, 3.2, 2.4], [0.2, 3.4, -2.4]]) { F.box(0.8, 0.45, 0.8, '#7a2a24', x, 0.3, z, a); F.box(0.8, 0.6, 0.15, '#7a2a24', x - Math.sin(a) * 0.35, 0.75, z - Math.cos(a) * 0.35, a); }
    F.cyl(0.25, 0.2, 0.5, 8, '#8a5a3a', -iw + 0.5, 0.25, 4.4); F.box(0.5, 0.9, 0.5, '#4a6a3a', -iw + 0.5, 0.95, 4.4, 0.6);
    // three small rooms at the back, each with a bed, a nightstand and a lamp
    const rw = (2 * iw) / 3;
    for (let k = 0; k < 3; k++) {
      const cx = -iw + rw * (k + 0.5), dl = cx - 0.6, dr = cx + 0.6;
      F.box(dl - (cx - rw / 2), I.ceil, 0.12, '#8a6a4a', (cx - rw / 2 + dl) / 2, I.ceil / 2, pz); F.box(cx + rw / 2 - dr, I.ceil, 0.12, '#8a6a4a', (dr + cx + rw / 2) / 2, I.ceil / 2, pz); F.box(1.2, I.ceil - 2.3, 0.12, '#8a6a4a', cx, 2.3 + (I.ceil - 2.3) / 2, pz);
      colO(I, (cx - rw / 2 + dl) / 2, pz, (dl - (cx - rw / 2)) / 2, 0.08, I.fl, I.fl + I.ceil); colO(I, (dr + cx + rw / 2) / 2, pz, (cx + rw / 2 - dr) / 2, 0.08, I.fl, I.fl + I.ceil);
      if (k) { F.box(0.12, I.ceil, -pz - 0.06 + id + 0.3, '#8a6a4a', cx - rw / 2, I.ceil / 2, (pz - id - 0.3) / 2); colO(I, cx - rw / 2, (pz - id) / 2, 0.08, (id + pz) / 2 + 0.2, I.fl, I.fl + I.ceil); }
      F.bed(cx - rw / 2 + 0.75, -id + 1.1, 0); F.box(0.45, 0.6, 0.4, '#4a2e1c', cx + 0.4, 0.3, -id + 0.4); F.lantern(cx + 0.4, 0.75, -id + 0.4, false);
      F.box(0.6, 0.85, 0.4, '#5a3a22', cx + rw / 2 - 0.5, 0.42, pz - 0.5); F.cyl(0.18, 0.12, 0.12, 8, '#e8e0d0', cx + rw / 2 - 0.5, 0.9, pz - 0.5);
      F.box(0.4, 0.2, 0.02, '#c9a040', cx, 2.05, pz + 0.07);
    }
    F.lantern(0, I.ceil - 0.9, 2);
  },
  BLACKSMITH(I, F) {
    const { iw, id } = F;
    // the forge with glowing coals and a hood, the anvil, the quench barrel, tools and horseshoes
    const fx = -iw + 1.2, fz = -id + 1.2; F.box(2.2, 0.9, 1.8, STONE, fx, 0.45, fz); F.glow(1.4, 0.06, 1.1, '#ff6a1a', fx, 0.93, fz); F.glow(0.8, 0.08, 0.6, '#ffc24a', fx, 0.95, fz);
    F.box(2.4, 0.8, 2, '#3a3632', fx, 2.6, fz); F.box(0.7, I.ceil - 3, 0.7, '#3a3632', fx, 3 + (I.ceil - 3) / 2, fz); F.solid(fx, fz, 1.1, 0.9, 1);
    F.box(0.8, 0.5, 0.6, '#5a3a22', fx + 1.6, 0.5, fz, 0.3); I.forge = [fx, fz];
    F.cyl(0.35, 0.4, 0.55, 8, '#5a3a22', 0, 0.28, 0); F.box(0.9, 0.3, 0.35, '#2a2a2e', 0, 0.7, 0); F.box(0.35, 0.12, 0.3, '#2a2a2e', 0.55, 0.78, 0); F.solid(0, 0, 0.45, 0.3, 0.9);
    F.person(0, -0.95, 0, 'hammer', KITS.smith);
    F.barrel(1.4, -1.6, '#5a3a22'); F.box(0.62, 0.02, 0.62, '#3a5a6a', 1.4, 0.97, -1.6);
    F.box(0.1, 1.2, 3, '#4a2e1c', iw - 0.08, 1.8, -1); for (let i = 0; i < 6; i++) { F.box(0.05, 0.6, 0.05, '#2a2a2e', iw - 0.2, 1.6, -2.2 + i * 0.45); F.box(0.12, 0.12, 0.2, '#2a2a2e', iw - 0.2, 1.95, -2.2 + i * 0.45); }
    for (let i = 0; i < 8; i++) F.P.geo(new T.TorusGeometry(0.11, 0.025, 4, 8, Math.PI * 1.5), '#4a4a4e', M4(-iw + 0.15, I.fl + 1.6 + Math.floor(i / 4) * 0.35, 1 + (i % 4) * 0.3, Math.PI / 2, 1, 1, 1, 0, Math.PI * 0.75));
    for (let i = 0; i < 10; i++) F.P.geo(new T.TorusGeometry(0.11, 0.025, 4, 8, Math.PI * 1.5), '#5a5a5e', M4(2 + rr(-0.4, 0.4), I.fl + 0.03, 2.5 + rr(-0.4, 0.4), rr(0, 6), 1, 1, 1, Math.PI / 2, 0));
    F.cyl(0.45, 0.45, 0.12, 12, '#8a8a8a', -2.4, 0.8, 3, 0, 0, Math.PI / 2); F.box(0.3, 0.7, 0.8, '#5a3a22', -2.4, 0.35, 3); F.solid(-2.4, 3, 0.2, 0.5, 1.2);
    F.crate(2.4, 3.8); F.box(1.6, 0.1, 0.4, '#5a5a5e', -1, 0.06, 4.2);
    I.dim = true;
  },
  STATION(I, F) {
    const { iw, id } = F;
    // the ticket window with bars, benches, luggage, the schedule board, a clock, a stove
    F.counter(iw - 1.6, 0, 3.6, 1, '#5a3420', 1.1, '#2a1810', true); for (let z = -1.7; z < 1.8; z += 0.14) if (Math.abs(z) > 0.45) F.box(0.03, 1.1, 0.03, '#8a7a3a', iw - 2.12, 1.75, z);
    F.box(0.1, 2.4, 3.8, '#5a3420', iw - 2.1, I.ceil - 0.9, 0); F.person(iw - 1.2, 0, -Math.PI / 2, 'keep', KITS.clerk);
    F.act(iw - 2.8, 0, 2.2, 'E — Ask about the next train', () => { const [ds, si] = nextStation(), tsec = Math.round(world.tw > 0 ? world.tw : ds / Math.max(12, world.tv || 18)); toast('The station agent checks his watch', world.tw > 0 ? `The train is in at ${(STATIONS[world.stn] || STATIONS[0]).n} — leaves in ${Math.ceil(world.tw)} seconds` : `Next stop ${STATIONS[si].n}, in about ${tsec} seconds`); });
    for (const z of [-2.6, -0.6, 1.4]) for (const x of [-5.5, -1.5]) { F.box(3, 0.1, 0.55, '#6a4a2e', x, 0.48, z); F.box(3, 0.6, 0.08, '#6a4a2e', x, 0.8, z - 0.27); for (const e of [-1.3, 1.3]) F.box(0.08, 0.45, 0.5, '#3a2616', x + e, 0.22, z); F.solid(x, z, 1.5, 0.3, 0.5); }
    F.person(-5.8, -0.6, 0, 'sit', KITS.lady()); F.person(-1, 1.4, 0, 'sit', KITS.patron());
    for (let i = 0; i < 5; i++) F.box(rr(0.6, 1), rr(0.4, 0.7), rr(0.4, 0.6), rpick(['#6a3a22', '#4a3a2a', '#7a5a3a', '#3a4a5a']), -iw + 0.6 + (i % 3) * 0.3, 0.3 + Math.floor(i / 3) * 0.55, 3.2 + i * 0.3, rr(-0.3, 0.3));
    F.solid(-iw + 0.9, 3.8, 0.6, 1, 1);
    const sb = new T.Mesh(new T.PlaneGeometry(2.6, 1.3), SCHED_M); sb.position.set(-3.5, I.fl + 2.6, -id + 0.04); I.extra.push(sb);
    F.cyl(0.4, 0.4, 0.08, 16, '#f4ece0', 1, 2.9, -id + 0.06, 0, Math.PI / 2); F.cyl(0.46, 0.46, 0.06, 16, '#3a2414', 1, 2.9, -id + 0.03, 0, Math.PI / 2); F.box(0.03, 0.3, 0.02, '#111', 1, 3.0, -id + 0.12); F.box(0.22, 0.03, 0.02, '#111', 1.08, 2.9, -id + 0.12);
    F.stove(3.6, -id + 0.9); F.lantern(-3.5, I.ceil - 1, 0); F.lantern(2, I.ceil - 1, 0);
  },
  BARBER(I, F) {
    const { iw, id } = F;
    for (const x of [-1.6, 1.6]) { F.cyl(0.3, 0.4, 0.4, 8, '#c9c9c9', x, 0.2, -id + 1.6); F.box(0.7, 0.2, 0.7, '#a82a24', x, 0.6, -id + 1.6); F.box(0.7, 0.8, 0.15, '#a82a24', x, 1.1, -id + 1.25); F.box(0.6, 0.1, 0.3, '#a82a24', x, 0.4, -id + 2.1); F.solid(x, -id + 1.6, 0.4, 0.4, 1); }
    F.box(2 * iw - 1, 1.1, 0.05, '#b8ccd4', 0, 2, -id + 0.05); F.box(2 * iw - 0.8, 0.12, 0.08, '#6a4a1e', 0, 2.6, -id + 0.06); F.box(2 * iw - 0.8, 0.12, 0.08, '#6a4a1e', 0, 1.4, -id + 0.06);
    F.counter(0, -id + 0.35, 2 * iw - 1, 0.5, '#4a2e1c', 1); for (let i = 0; i < 8; i++) F.cyl(0.04, 0.04, 0.18, 6, rpick(['#3a6a5a', '#8a6a2a', '#6a3a5a']), -2 + i * 0.5, 1.1, -id + 0.35);
    F.box(2.4, 0.45, 0.5, '#4a2e1c', -1, 0.45, 3.2); F.box(2.4, 0.5, 0.08, '#4a2e1c', -1, 0.9, 3.45);
    F.person(-1.6, -id + 1.6, Math.PI, 'sit', KITS.patron()); F.person(-0.8, -id + 2.3, Math.PI, 'keep', KITS.bar); F.person(-1.6, 3.15, Math.PI, 'sit', KITS.patron());
    F.lantern(0, I.ceil - 0.9, 0);
  },
  'POST OFFICE'(I, F) {
    const { iw, id } = F;
    F.counter(0, -0.8, 2 * iw - 2, 0.7, '#5a3420'); F.bars(-iw + 1, iw - 1, -0.8, 2.4, '#8a7a3a');
    F.box(2 * iw - 1, 2.2, 0.3, '#5a3a22', 0, 1.6, -id + 0.15); for (let i = 0; i < 40; i++) { const x = -iw + 1 + (i % 10) * ((2 * iw - 2) / 9), y = 0.8 + Math.floor(i / 10) * 0.5; F.box(0.36, 0.4, 0.05, '#2a1a10', x, y, -id + 0.31); if (rnd() < 0.5) F.box(0.25, 0.18, 0.04, '#ecd6a4', x, y - 0.05, -id + 0.34); }
    F.person(0, -1.8, 0, 'keep', KITS.clerk); for (let i = 0; i < 4; i++) F.sack(iw - 0.6, -id + 1 + i * 0.5);
    F.table(-iw + 1, 2.4, 1.4, 0.8, '#5a3a22', 1); F.lantern(0, I.ceil - 1, 1);
    F.act(0, 0.2, 2, 'E — Ask for mail', () => toast('No letters today', 'The clerk shakes his head'));
  },
  UNDERTAKER(I, F) {
    const { iw, id } = F;
    for (let i = 0; i < 3; i++) { F.box(0.75, 2, 0.35, '#3a2414', -iw + 1 + i * 0.95, 1, -id + 0.4, 0, -0.08); F.box(0.6, 1.8, 0.02, '#2a1a10', -iw + 1 + i * 0.95, 1, -id + 0.6, 0, -0.08); }
    F.solid(-iw + 2, -id + 0.4, 1.5, 0.3, 2);
    for (const x of [-0.8, 0.8]) F.box(0.1, 0.7, 0.8, '#5a3a22', x, 0.35, 0.8); F.box(2.1, 0.45, 0.7, '#4a2a1a', 0, 0.95, 0.8); F.box(2.1, 0.06, 0.74, '#2a1a10', 0, 1.2, 0.8); F.solid(0, 0.8, 1.05, 0.4, 1.2);
    F.table(iw - 0.8, -1, 1.2, 2.6, '#5a3a22', 0.9); for (let i = 0; i < 5; i++) F.box(2.6, 0.06, 0.25, '#8a6a42', iw - 0.8, 0.95 + i * 0.07, -1, Math.PI / 2 + rr(-0.05, 0.05));
    F.person(0.5, -0.4, 0, 'keep', KITS.preacher); F.lantern(0, I.ceil - 1, 0.5); I.dim = true;
  },
  'ASSAY OFFICE'(I, F) {
    const { iw, id } = F;
    F.counter(0, -0.6, 4.4, 0.8, '#4a2e1c'); F.box(0.05, 0.45, 0.05, '#c9a040', -1, 1.35, -0.6); F.box(0.7, 0.04, 0.04, '#c9a040', -1, 1.58, -0.6); for (const e of [-1, 1]) F.cyl(0.13, 0.1, 0.04, 8, '#c9a040', -1 + e * 0.33, 1.45, -0.6);   // the gold scales
    for (let i = 0; i < 4; i++) F.box(0.2, 0.15, 0.2, rpick(['#c9b070', '#8a8a90', '#a88a4a']), 0.6 + i * 0.3, 1.22, -0.6, rr(0, 3));
    F.shelf(0, -id + 0.3, 2 * iw - 1.5, 0, 'ore'); F.shelf(iw - 0.3, 1.5, 3, -Math.PI / 2, 'bottles');
    F.box(1, 1.1, 0.8, '#2a2a2e', -iw + 0.7, 0.55, -id + 1.8); F.solid(-iw + 0.7, -id + 1.8, 0.5, 0.4, 1.1);
    F.table(-iw + 1.3, 2.6, 1.6, 0.9, '#4a2416'); F.chair(-iw + 1.3, 1.8, 0); F.lantern(-iw + 1.5, 0.95, 2.6, false);
    F.person(0, -1.5, 0, 'keep', KITS.doc); F.lantern(0, I.ceil - 1, 0.5);
    F.act(0, 0.4, 2, 'E — Talk to the assayer', () => toast('The assayer', '"Silver\'s paying good this month. Mind the claim jumpers up the hill."'));
  },
  DOCTOR(I, F) {
    const { iw, id } = F;
    F.box(2, 0.12, 0.8, '#e8e0d0', -2, 0.85, -id + 1.4); F.box(2, 0.75, 0.8, '#5a3a22', -2, 0.4, -id + 1.4); F.box(0.6, 0.1, 0.5, '#f4ece0', -2.7, 0.95, -id + 1.4); F.solid(-2, -id + 1.4, 1, 0.4, 0.95);
    F.shelf(iw - 0.3, -1.6, 2.6, -Math.PI / 2, 'bottles', 2);
    F.table(1, 1.2, 1.4, 0.8, '#4a2416'); F.chair(1, 0.4, 0); F.box(0.3, 0.2, 0.2, '#2a2420', 1.3, 0.9, 1.2);
    for (let i = 0; i < 3; i++) F.box(0.9, 1.7, 0.04, '#e8e0c8', -iw + 1.8 + i * 0.85, 0.95, -0.6, i % 2 ? 0.3 : -0.3);
    F.person(0.2, -1.3, Math.PI * 0.8, 'keep', KITS.doc); F.lantern(0, I.ceil - 1, 0);
    F.act(0, -0.4, 2.2, 'E — See the doc · $15', () => { if (save.money < 15) { toast('Not enough money', 'The doc charges $15'); return; } if (P.hp >= 100) { toast('You\'re fit as a fiddle', 'The doc waves you off'); return; } save.money -= 15; P.hp = 100; persist(); sfx.drink(); toast('Patched up', 'Full health · $15'); });
  },
  CHAPEL(I, F) {
    const { iw, id } = F;
    for (let r = 0; r < 5; r++) for (const s of [-1, 1]) { const z = 3.4 - r * 1.4, x = s * (iw / 2 + 0.3); F.box(iw - 1.2, 0.1, 0.5, '#6a4a2e', x, 0.48, z); F.box(iw - 1.2, 0.55, 0.08, '#6a4a2e', x, 0.8, z + 0.25); F.solid(x, z, iw / 2 - 0.6, 0.3, 0.6); }
    F.rug(0, 0.5, 1.4, 2 * id - 1, '#7a2a24');
    F.box(2.4, 0.25, 1.6, '#5a3a22', 0, 0.12, -id + 1.2); F.box(0.8, 1.15, 0.6, '#4a2e1c', 0, 0.82, -id + 1.4); F.solid(0, -id + 1.2, 1.2, 0.8, 1.4);
    F.box(0.2, 2.2, 0.1, '#c9a040', 0, 3.2, -id + 0.05); F.box(1.2, 0.2, 0.1, '#c9a040', 0, 3.7, -id + 0.05);
    F.box(1.4, 1.2, 0.6, '#3a2414', iw - 1, 0.6, -id + 0.6); for (let i = 0; i < 7; i++) F.box(0.08, 0.5 + i * 0.12, 0.08, '#c9a040', iw - 1.5 + i * 0.16, 1.4 + i * 0.06, -id + 0.4);
    F.person(0, -id + 1.6, 0, 'stand', KITS.preacher); F.person(-iw / 2 - 0.3, 0.6, Math.PI, 'pray', KITS.lady()); F.person(iw / 2 + 0.6, -0.8, Math.PI, 'pray', KITS.patron());
    for (const x of [-1.5, 1.5]) F.lantern(x, I.ceil - 1.4, -id + 2);
  },
  house(I, F) {
    const { iw, id } = F;
    F.bed(-iw + 0.6, -id + 1, 0); F.box(0.9, 0.5, 0.5, '#5a3a22', -iw + 1.8, 0.25, -id + 0.3);
    if (rnd() < 0.5) F.stove(iw - 0.6, -id + 0.6); else F.fireplace(iw - 0.4, 0, -Math.PI / 2);
    F.table(0.4, 0.4, 1.2, 0.8, '#6a4a2e', 0.78); F.chair(0.4, -0.25, 0); F.chair(0.4, 1.05, Math.PI); F.cyl(0.1, 0.1, 0.06, 8, '#e8e0d0', 0.4, 0.84, 0.4);
    F.rug(-0.6, 0.6, 2.2, 1.6); F.lantern(0.5, 0.86, 0.6, false);
    F.box(1.2, 0.06, 0.3, '#5a3a22', iw - 0.6, 1.6, id - 0.4); for (let i = 0; i < 4; i++) F.cyl(0.09, 0.09, 0.03, 8, '#e8e0d0', iw - 1 + i * 0.25, 1.7, id - 0.4, 0, Math.PI / 2);
    if (rnd() < 0.45) F.person(0.4, -0.25, 0, rnd() < 0.5 ? 'desk' : 'sit', rnd() < 0.5 ? KITS.lady() : KITS.patron());
  },
  shack(I, F) {
    const { iw, id } = F;
    F.box(0.8, 0.3, 1.8, '#5a4632', -iw + 0.45, 0.3, -id + 1); F.box(0.75, 0.1, 1.7, '#8a7a5a', -iw + 0.45, 0.5, -id + 1); F.solid(-iw + 0.45, -id + 1, 0.4, 0.9, 0.55);
    F.stove(iw - 0.5, -id + 0.5); F.table(0.3, 0.6, 0.9, 0.6, '#5a4632', 0.75); F.crate(0.3, -0.1, 0.45);
    F.box(0.05, 1.2, 0.05, '#6a4a2e', iw - 0.2, 0.6, id - 0.4, 0, 0, 0.2); F.box(0.5, 0.08, 0.08, '#4a4a4e', iw - 0.3, 1.2, id - 0.4, 0, 0, 0.2);
    F.lantern(0.3, 0.86, 0.6, false);
    if (rnd() < 0.35) F.person(0.3, -0.1, 0, 'sit', KITS.miner());
  },
  barn(I, F) {
    const { iw, id } = F;
    for (let k = 0; k < 3; k++) { const z = -id + 0.2 + k * 2.8; F.box(2.6, 1.4, 0.1, '#5a3a22', -iw + 1.3, 0.7, z); colO(I, -iw + 1.3, z, 1.3, 0.06, I.fl, I.fl + 1.4); }
    for (let i = 0; i < 9; i++) F.box(1.1, 0.5, 0.6, '#d8c070', iw - 0.8 - (i % 2) * 0.1, 0.25 + Math.floor(i / 3) * 0.5, -id + 1 + (i % 3) * 0.65);
    F.solid(iw - 0.8, -id + 1.6, 0.6, 1, 1.5);
    F.P.geo(new T.TorusGeometry(0.55, 0.07, 4, 10), '#3a2416', M4(iw - 0.2, I.fl + 0.6, 2, Math.PI / 2)); F.box(1.8, 0.5, 0.5, '#6a4a2e', 0, 0.55, -id + 0.4);
    I.horses = [[-iw + 1.3, -id + 1.6]]; F.lantern(0, I.ceil - 1.2, 0);
  },
  shed(I, F) { const { iw, id } = F; F.table(0, -id + 0.6, I.w - 1.2, 0.8, '#5a3a22', 0.9); for (let i = 0; i < 4; i++) F.box(0.05, 0.6, 0.05, '#3a3a3e', -1 + i * 0.6, 1.5, -id + 0.1); F.barrel(iw - 0.5, id - 0.6); F.crate(-iw + 0.5, id - 0.6); F.sack(0, id - 0.5); },
  cabin(I, F) {
    const { iw, id } = F;
    F.box(0.9, 0.25, 1.9, '#5a4632', -iw + 0.5, 0.25, -id + 1); F.box(1, 0.12, 1.9, '#8a6a4a', -iw + 0.5, 0.42, -id + 1); F.solid(-iw + 0.5, -id + 1, 0.45, 0.95, 0.5);
    F.fireplace(iw - 0.4, -0.4, -Math.PI / 2); F.table(0.2, 0.8, 1, 0.7, '#5e4128', 0.75); F.chair(0.2, 0.1, 0);
    for (let i = 0; i < 3; i++) F.P.geo(new T.TorusGeometry(0.25, 0.03, 4, 10), '#4a4a4e', M4(-0.6 + i * 0.6, I.fl + 2, -id + 0.05));
    F.rug(0, 1, 1.6, 1.2, '#6a5a4a'); F.barrel(-iw + 0.5, id - 0.6); F.lantern(0.2, 0.83, 0.8, false);
    F.person(0.2, 0.1, 0, 'sit', { shirt: '#6a5a4a', coat: '#4a3a2a', pants: '#3a3028', hat: '#3a2a1c', beard: '#bababa' });
  },
  // the ghost town: everything broken and grey with dust, nobody home
  ghost(I, F) {
    const { iw, id } = F;
    if (/SALOON/.test(I.n)) { F.counter(iw - 2, -1, id, 0.8, '#5a4a3e', 1.1, '#4a3e34', true); F.shelf(iw - 0.25, -1, 3, -Math.PI / 2, 'bottles', 2); }
    else F.counter(0, -id + 2, 3, 0.7, '#5a4a3e', 1.1, '#4a3e34');
    F.box(1.2, 0.08, 0.8, '#5a4a3e', -1.2, 0.35, 1.4, 0.4, 0, 0.5); F.box(0.08, 0.7, 0.08, '#4a3e34', -1.7, 0.2, 1.1, 0, 1.2);
    for (let i = 0; i < 4; i++) { const x = rr(-iw + 0.6, iw - 0.6), z = rr(-1, id - 0.8); F.box(0.46, 0.06, 0.46, '#5a4a3e', x, 0.12, z, rr(0, 3), rr(-1.3, 1.3), 0); F.box(0.46, 0.5, 0.06, '#5a4a3e', x + 0.2, 0.08, z, rr(0, 3), 1.5); }
    for (let i = 0; i < 8; i++) F.box(rr(0.5, 1.6), 0.05, 0.2, '#6a5a48', rr(-iw, iw), 0.03, rr(-id, id), rr(0, 3));
    for (let i = 0; i < 6; i++) F.cyl(0.04, 0.04, 0.22, 5, '#4a5a3a', rr(-iw + 0.5, iw - 0.5), 0.05, rr(-id + 0.5, id - 0.5), rr(0, 3), Math.PI / 2);
    for (let i = 0; i < 3; i++) F.box(0.9, 0.9, 0.005, '#d8d0c0', -iw + 0.4, I.ceil - 0.6, rr(-id + 1, id - 1), Math.PI / 2 + 0.4, 0.6);   // cobwebs
    I.dim = true; I.ghost = true;
  },
  ruin(I, F) { const { iw, id } = F; F.box(1.2, 0.08, 0.8, '#5a4a3e', 0.5, 0.35, 0.4, 0.4, 0, 0.5); F.stove(iw - 0.8, -id + 0.8); for (let i = 0; i < 5; i++) F.box(rr(0.5, 1.4), 0.05, 0.2, '#6a5a48', rr(-iw, iw), 0.03, rr(-id, id), rr(0, 3)); I.dim = true; I.ghost = true; },
};
FURNISH.UNDERTAKER.dim = true;
function furnish(I) {
  const F = furnisher(I), fn = FURNISH[I.ty] || FURNISH.house;
  if (!I.ghost) I.dim = false;
  fn(I, F);
  if (!I.lamps && !I.lit && !I.ghost) F.lantern(0, I.wb + I.ceil - I.fl - 1, 0);
  // a door leaf standing open against the inside wall (the saloon gets swinging doors instead)
  const dr = I.doors[0];
  if (I.batwing) {
    I.swing = { a: 0, v: 0, p: [] };
    for (const s of [-1, 1]) { const pv = new T.Group(); pv.position.set(dr.x + s * dr.w / 2, I.fl + 0.75, I.hd - 0.25); I.g.add(pv); const m = bx(dr.w / 2 - 0.04, 1.25, 0.06, '#6a3a1e', -s * (dr.w / 4), 0.62, 0, pv); bx(dr.w / 2 - 0.2, 0.1, 0.08, '#3a2010', -s * (dr.w / 4), 1.15, 0, pv); m.castShadow = true; I.swing.p.push([pv, s]); }
  } else if (!I.noLeaf) { const lw = Math.min(dr.w * 0.9, 1.4); F.box(0.07, dr.h - 0.1, lw, '#4a2e1c', dr.x - dr.w / 2 + 0.1, (dr.h - 0.1) / 2 + I.wb - I.fl, I.hd - 0.32 - lw / 2); F.glow(0.05, 0.05, 0.05, '#c9a040', dr.x - dr.w / 2 + 0.16, 1.1 + I.wb - I.fl, I.hd - 0.32 - lw + 0.1); }
  F.done();
}

// ---------------- looking things up ----------------
function intsNear(x, z) { return INT_GRID.get(Math.floor(x / IGS) + ',' + Math.floor(z / IGS)) || []; }
function interiorAt(x, z, y) {
  for (const I of intsNear(x, z)) { const [lx, lz] = I.toL(x, z); if (Math.abs(lx) < I.hw - 0.2 && Math.abs(lz) < I.hd - 0.2 && (y == null || (y > I.y - 1 && y < I.y + I.wb + I.ceil))) return I; }
  return null;
}
// the floor under you inside a building: boards, stairs, the saloon balcony
function floorAt(x, z, y) {
  let best = -1e9;
  for (const I of intsNear(x, z)) {
    const [lx, lz] = I.toL(x, z); if (Math.abs(lx) > I.hw || Math.abs(lz) > I.hd) continue;
    for (const p of I.plats) {
      if (lx < p.x0 || lx > p.x1 || lz < p.z0 || lz > p.z1) continue;
      const top = I.y + (p.ax === 'z' ? lerp(p.y0, p.y1, (lz - p.z0) / (p.z1 - p.z0)) : p.y0);
      if (top <= y + 0.65 && top > best) best = top;
    }
  }
  return best;
}
function intPrompt() {
  if (P.mounted) return '';
  for (const I of intsNear(P.x, P.z)) for (const a of I.acts) { const [x, z] = I.toW(a.lx, a.lz); if (Math.hypot(P.x - x, P.z - z) < a.r && Math.abs(P.y - I.y) < 2.5) { promptAct = a.fn; return a.label; } }
  return '';
}

// ---------------- each frame ----------------
const NPC_POOL = [];
let intT = 0, intIn = null;
function npcMan(kit) { const m = makeMan(Object.assign({ skin: rpick(SKINS2), gun: null }, kit)); m.traverse(o => { if (o.isMesh) o.castShadow = false; }); scene.add(m); return m; }
function updInteriors(dt) {
  const cx = camera.position.x, cz = camera.position.z, me = state === 'play' || state === 'pause' ? P : camera.position;
  intT -= dt;
  if (intT <= 0) {
    intT = 0.25;
    for (const I of INT) {
      const d = Math.hypot(I.x - cx, I.z - cz);
      const vis = d < 45; if (I.ig) I.ig.visible = vis; if (I.winMesh) I.winMesh.visible = vis;
      // people only for the buildings right around you
      const want = Math.hypot(I.x - me.x, I.z - me.z) < Math.max(I.hw, I.hd) + 9;
      if (want && !I.live.length && (I.people.length || I.horses)) {
        for (const p of I.people) { const kit = typeof p.kit === 'function' ? p.kit() : p.kit; const m = npcMan(kit); I.live.push({ p, m, ph: rr(0, 6) }); }
        for (const [lx, lz] of I.horses || []) { const h = makeBeast('horse', (Math.random() * 6) | 0); scene.add(h); const [x, z] = I.toW(lx, lz); h.position.set(x, I.y + I.fl, z); h.rotation.y = I.ang + (lx < 0 ? -Math.PI / 2 : Math.PI / 2); I.live.push({ horse: h, ph: rr(0, 6) }); }
      } else if (!want && I.live.length) { for (const L of I.live) { scene.remove(L.m || L.horse); } I.live = []; }
    }
  }
  // people at work
  for (const I of INT) for (const L of I.live) {
    L.ph += dt;
    if (L.horse) { const b = L.horse.userData.body; b.rotation.x = Math.sin(L.ph * 0.7) * 0.04; continue; }
    const { p, m } = L, u = m.userData, sit = ['cards', 'piano', 'desk', 'sit', 'pray'].includes(p.pose), [x, z] = I.toW(p.lx, p.lz);
    m.position.set(x, I.y + I.fl - (sit ? 0.47 : 0), z); m.rotation.set(0, I.ang + p.ry, 0);
    animMan(m, dt, { spd: 0, mounted: sit });
    if (sit) { u.lL.rotation.set(-1.45, 0, 0.08); u.lR.rotation.set(-1.45, 0, -0.08); }
    const t = L.ph;
    if (p.pose === 'bar') { u.aR.rotation.set(-1.3, 0, 0.3 + Math.sin(t * 3) * 0.3); u.aL.rotation.set(-0.6, 0, 0); }
    else if (p.pose === 'drink') { const up = (t % 6) < 1.4; u.aR.rotation.set(up ? -2.3 : -0.9, 0, 0.1); u.aL.rotation.set(-0.3, 0, 0); }
    else if (p.pose === 'cards') { u.aR.rotation.set(-1.2 + Math.sin(t * 0.8) * 0.08, 0, 0.2); u.aL.rotation.set(-1.2, 0, -0.2); if ((t % 9) < 0.5) u.aR.rotation.x = -1.6; }
    else if (p.pose === 'piano') { u.aR.rotation.set(-1.25 + Math.sin(t * 9) * 0.1, 0, 0.15); u.aL.rotation.set(-1.25 + Math.cos(t * 7) * 0.1, 0, -0.15); }
    else if (p.pose === 'desk') { u.aR.rotation.set(-1.0 + Math.sin(t * 1.5) * 0.05, 0, 0); u.aL.rotation.set(-0.9, 0, 0); }
    else if (p.pose === 'pray') { u.aR.rotation.set(-1.0, 0, -0.35); u.aL.rotation.set(-1.0, 0, 0.35); }
    else if (p.pose === 'hammer') {
      const k = (t * 1.2) % 1, sw = k < 0.7 ? -2.7 * (k / 0.7) : -2.7 + 2.0 * ((k - 0.7) / 0.3); u.aR.rotation.set(sw, 0, 0.15); u.aL.rotation.set(-0.9, 0, -0.1);
      if (k > 0.96 && !L.hit) { L.hit = 1; const v = volAt(x, I.y + 1, z); if (v > 0.02) { osc('square', 1900, 1500, 0.25, 0.05 * v); osc('sine', 3100, 2900, 0.5, 0.04 * v); } const [ax, az] = I.toW(0, 0); sparks(ax, I.y + I.fl + 0.9, az); } else if (k < 0.5) L.hit = 0;
    }
  }
  // swinging saloon doors
  for (const I of INT) if (I.swing && I.ig && I.ig.visible) {
    const [dx, dz] = I.toW(I.doors[0].x, I.hd - 0.2); let push = 0;
    const near = (x, z) => Math.hypot(x - dx, z - dz) < 1.3;
    if (near(P.x, P.z)) push = 1; for (const f of FOLK) if (!f.dead && near(f.x, f.z)) push = 1; for (const r of Net.peers.values()) if (r.s && r.s.p && near(+r.s.p[0], +r.s.p[2])) push = 1;
    const sw = I.swing; if (push) sw.v += (1.25 - sw.a) * dt * 40; sw.v += -sw.a * dt * 30; sw.v *= Math.exp(-3 * dt); sw.a += sw.v * dt;
    for (const [pv, s] of sw.p) pv.rotation.y = s * sw.a;
  }
  // warm light in the room you're in (and the one next to it)
  const inI = interiorAt(camera.position.x, camera.position.z, camera.position.y) || interiorAt(P.x, P.z, P.y + 1);
  intIn = inI;
  const night = 1 - lightLevel;
  if (inI && !inI.ghost) {
    // two warm lamps, front and back of the room (the forge glows orange instead)
    const big = inI.d > 8 || inI.w > 12, k = (inI.dim ? 2.0 : 2.8) + night * 1.2, ly = inI.y + inI.wb + Math.min(inI.ceil, 4.6) - 1.3, dist = Math.max(inI.w, inI.d) + 6;
    const [ax, az] = inI.toW(0, big ? inI.hd * 0.4 : 0); INT_LIGHT.position.set(ax, ly, az); INT_LIGHT.intensity = lerp(INT_LIGHT.intensity, big ? k * 0.75 : k, ease(4, dt)); INT_LIGHT.distance = dist;
    if (inI.forge) { const [fx, fz] = inI.toW(inI.forge[0], inI.forge[1]); INT_LIGHT2.position.set(fx, inI.y + 1.4, fz); INT_LIGHT2.color.set('#ff7a2a'); INT_LIGHT2.intensity = 2.4 + Math.sin(TIME * 13) * 0.3; INT_LIGHT2.distance = 10; }
    else if (big) { const [bx2, bz2] = inI.toW(0, -inI.hd * 0.45); INT_LIGHT2.color.set('#ffbf70'); INT_LIGHT2.position.set(bx2, ly, bz2); INT_LIGHT2.intensity = lerp(INT_LIGHT2.intensity, k * 0.75, ease(4, dt)); INT_LIGHT2.distance = dist; }
    else INT_LIGHT2.intensity = 0;
  }
  else { INT_LIGHT.intensity = lerp(INT_LIGHT.intensity, 0, ease(6, dt)); INT_LIGHT2.intensity = lerp(INT_LIGHT2.intensity, 0, ease(6, dt)); }
  // windows show the sky from inside
  _wc.set('#d8e6ee').lerp(_wn, night * 0.9); WIN_IN.color.copy(_wc);
}
const _wc = new T.Color(), _wn = new T.Color('#1a2440');
// the camera stays inside the room with you, and doesn't poke through walls outside either
function camInside(px, py, pz, cx, cy_, cz) {
  const dx = cx - px, dy = cy_ - py, dz = cz - pz, L = Math.hypot(dx, dy, dz) || 1, n = Math.ceil(L / 0.25);
  let k = 1;
  for (let i = 1; i <= n; i++) { const t = i / n; if (blockedRay(px + dx * t, py + dy * t, pz + dz * t)) { k = Math.max(0.05, (i - 1) / n - 0.3 / L); break; } }
  let x = px + dx * k, y = py + dy * k, z = pz + dz * k;
  const I = interiorAt(px, pz, py - 1);
  if (I) { const [lx, lz] = I.toL(x, z), qx = clamp(lx, -I.hw + 0.45, I.hw - 0.45), qz = clamp(lz, -I.hd + 0.45, I.hd - 0.45); [x, z] = I.toW(qx, qz); y = Math.min(y, I.y + I.wb + I.ceil - 0.35); }
  return [x, y, z];
}
