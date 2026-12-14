'use strict';
// ============================================================
// Bounty Frontier · world
// Simplex-noise terrain streamed in chunks around the camera, dry riverbeds, dirt roads,
// the railroad loop, five towns, six gang hideouts, desert scatter, colliders and the map picture.
// Buildings and props are grounded: level pads under buildings, props set on the lowest ground under them,
// and a check at the end of world building that fixes anything left more than 0.2 off the ground.
// ============================================================
const WS = 3072, HALF = WS / 2, CELL = 6, HN = WS / CELL, HW = HN + 1, LIMIT = 1440;
const TOWNS = [
  { n: 'Dry Gulch', x: 0, z: -500, rot: 0 },
  { n: 'Copper Bend', x: -700, z: 450, rot: 1 },
  { n: 'Tumbleweed Flats', x: 760, z: 330, rot: 0 },
  // a mining boomtown on a shelf in the southern hills, and the railroad junction on the north curve of the line
  // (flat: half length and half width of the levelled street area, then how far it blends into the hills)
  { n: 'Silverpick', x: -470, z: -930, rot: 0, ty: 'mine', flat: [96, 30, 70] },
  { n: 'Iron Junction', x: -40, z: 899, rot: 0, ty: 'rail', flat: [100, 46, 90] },
];
const HIDE = [
  { n: 'Buzzard Canyon', x: -1060, z: -720, ty: 'camp' },
  { n: 'Coyote Camp', x: 1080, z: -660, ty: 'camp' },
  { n: 'Rattlesnake Gulch', x: -150, z: 1180, ty: 'camp' },
  { n: 'Old Silver Mine', x: -1260, z: 230, ty: 'mine' },
  { n: 'Black Rock Mine', x: 250, z: 180, ty: 'mine' },
  { n: 'Fort Desolation', x: 1130, z: 1050, ty: 'fort' },
];
// town-local frame: the main street runs along local x; rot 1 turns the town a quarter turn
const townPt = (t, lx, lz) => t.rot ? [t.x + lz, t.z - lx] : [t.x + lx, t.z + lz];
const townLocal = (t, x, z) => t.rot ? [-(z - t.z), x - t.x] : [x - t.x, z - t.z];
const townYaw = t => t.rot * Math.PI / 2;
function nearestTown(x, z) { let b = 0, bd = 1e9; TOWNS.forEach((t, i) => { const d = Math.hypot(x - t.x, z - t.z); if (d < bd) { bd = d; b = i; } }); return b; }
function townAt(x, z, r = 110) { for (let i = 0; i < TOWNS.length; i++) if (Math.hypot(x - TOWNS[i].x, z - TOWNS[i].z) < r) return i; return -1; }

// ---------------- height ----------------
const HILLS = [{ x: -470, z: -1090, r: 260, h: 62 }, { x: -720, z: -960, r: 170, h: 40 }, { x: -230, z: -1020, r: 150, h: 34 }];   // the hills around Silverpick
function rawH(x, z) {
  const e = Math.max(Math.abs(x), Math.abs(z));
  let h = fbm(x / 430 + 11, z / 430 + 7, 3) * 26 + fbm(x / 140 + 5, z / 140 - 3, 3) * 8 + fbm(x / 38 + 3, z / 38, 2) * 1.5;
  const rg = 1 - Math.abs(simplex(x / 290 + 40, z / 290 - 20)); h += Math.pow(rg, 5) * 16 * smooth(-0.1, 0.5, simplex(x / 800 - 9, z / 800 + 4));
  for (const b of HILLS) { const dx = x - b.x, dz = z - b.z; h += b.h * Math.exp(-(dx * dx + dz * dz) / (b.r * b.r)); }
  return h + smooth(1250, 1530, e) * 120;
}
TOWNS.forEach(t => t.h = rawH(t.x, t.z)); HIDE.forEach(o => o.h = rawH(o.x, o.z));
function flatH(x, z) {
  let h = rawH(x, z);
  for (const t of TOWNS) {
    if (t.flat) { const [lx, lz] = townLocal(t, x, z), [fx, fz, bl] = t.flat, d = Math.hypot(Math.max(0, Math.abs(lx) - fx), Math.max(0, Math.abs(lz) - fz)); if (d < bl) h = lerp(t.h, h, smooth(0, bl, d)); }
    else { const d = Math.hypot(x - t.x, z - t.z); if (d < 210) h = lerp(t.h, h, smooth(115, 205, d)); }
  }
  for (const o of HIDE) { const d = Math.hypot(x - o.x, z - o.z); if (d < 125) h = lerp(o.h, h, smooth(o.ty === 'fort' ? 64 : 50, 120, d)); }
  return h;
}

// ---------------- polylines: rivers, roads, rail ----------------
function catmull(ctrl, step) {
  const out = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.z - p1.z) / step));
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); out.push({ x: f(p0.x, p1.x, p2.x, p3.x), z: f(p0.z, p1.z, p2.z, p3.z) }); }
  }
  const l = ctrl[ctrl.length - 1]; out.push({ x: l.x, z: l.z }); return out;
}
const wiggle = (ctrl, amp, s) => ctrl.map((p, i) => i === 0 || i === ctrl.length - 1 ? p : { x: p.x + simplex(i * 3.1 + s, 7.7) * amp, z: p.z + simplex(i * 1.7, s + 2.3) * amp });
function smoothY(pts, win, passes, loop) {
  const n = pts.length;
  for (let pass = 0; pass < passes; pass++) { const ys = pts.map(p => p.y); for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = -win; k <= win; k++) { let j = i + k; if (loop) j = (j + n) % n; else if (j < 0 || j >= n) continue; s += ys[j]; c++; } pts[i].y = s / c; } }
}
const RIVERS = [
  catmull(wiggle([{ x: -1600, z: -60 }, { x: -1150, z: -200 }, { x: -700, z: -140 }, { x: -300, z: -190 }, { x: 150, z: -280 }, { x: 600, z: -170 }, { x: 1050, z: -250 }, { x: 1600, z: -180 }], 60, 1), 8),
  catmull(wiggle([{ x: 620, z: 1600 }, { x: 400, z: 1250 }, { x: 250, z: 950 }, { x: 360, z: 700 }, { x: 300, z: 470 }], 50, 2), 8),
];
RIVERS.forEach((L, li) => { let s = 0; L.forEach((p, i) => { if (i) s += Math.hypot(p.x - L[i - 1].x, p.z - L[i - 1].z); p.s = s; }); L.forEach(p => p.y = li === 1 ? smooth(0, 1, (s - p.s) / 240) : 1); });
const ROADS = [
  [{ x: -92, z: -500 }, { x: -250, z: -440 }, { x: -470, z: -170 }, { x: -640, z: 110 }, { x: -700, z: 352 }],
  [{ x: 92, z: -500 }, { x: 270, z: -430 }, { x: 470, z: -140 }, { x: 600, z: 140 }, { x: 668, z: 330 }],
  [{ x: -700, z: 548 }, { x: -560, z: 700 }, { x: -150, z: 730 }, { x: 300, z: 610 }, { x: 560, z: 420 }, { x: 668, z: 330 }],
].map((c, i) => catmull(wiggle(c, 30, 10 + i), 8));
{ // roads to the new towns join the old ones
  const tie = (L, x, z) => { let b = L[0], bd = 1e9; for (const p of L) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = p; } } return { x: b.x, z: b.z }; };
  const S = TOWNS[3], J = TOWNS[4];
  [[{ x: S.x + 94, z: S.z }, { x: -300, z: -810 }, { x: -205, z: -650 }, { x: -92, z: -500 }],
   [{ x: J.x - 94, z: J.z }, { x: -330, z: 830 }, tie(ROADS[2], -520, 705)],
   [{ x: J.x + 94, z: J.z }, { x: 190, z: 800 }, tie(ROADS[2], 300, 610)]].forEach((c, i) => ROADS.push(catmull(wiggle(c, 25, 20 + i), 8)));
}
ROADS.forEach(L => { L.forEach(p => p.y = flatH(p.x, p.z)); smoothY(L, 5, 3, false); });
// railroad loop
const TC = { x: 0, z: 150 }, TRX = 1050, TRZ = 760, TN = 900, TP = [];
for (let i = 0; i < TN; i++) { const a = i / TN * Math.PI * 2, x = TC.x + TRX * Math.cos(a) + 40 * Math.sin(3 * a), z = TC.z + TRZ * Math.sin(a) - 25 * Math.cos(2 * a); TP.push({ x, z, y: flatH(x, z) }); }
smoothY(TP, 30, 4, true);
// near a town the line runs level with the street so platforms and depots sit right
for (const p of TP) for (const t of TOWNS) { const w = 1 - smooth(120, 320, Math.hypot(p.x - t.x, p.z - t.z)); if (w > 0) p.y = lerp(p.y, t.h, w); }
let TL = 0; TP.forEach((p, i) => { p.s = TL; const q = TP[(i + 1) % TN]; TL += Math.hypot(q.x - p.x, q.z - p.z); });
TP.push({ x: TP[0].x, z: TP[0].z, y: TP[0].y, s: TL });
function trackAt(s) {
  s = ((s % TL) + TL) % TL; let lo = 0, hi = TN; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TP[m].s <= s) lo = m; else hi = m; }
  const a = TP[lo], b = TP[lo + 1], t = (s - a.s) / (b.s - a.s || 1);
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t), yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}
// distance fields: for every height cell, how far to the nearest river / road / rail and the height there
function distField(lines, rad) {
  const D = new Float32Array(HW * HW).fill(1e9), Y = new Float32Array(HW * HW);
  for (const pts of lines) for (let s = 0; s < pts.length - 1; s++) {
    const a = pts[s], b = pts[s + 1], abx = b.x - a.x, abz = b.z - a.z, L2 = abx * abx + abz * abz || 1;
    const ix0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - rad + HALF) / CELL)), ix1 = Math.min(HN, Math.ceil((Math.max(a.x, b.x) + rad + HALF) / CELL));
    const iz0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - rad + HALF) / CELL)), iz1 = Math.min(HN, Math.ceil((Math.max(a.z, b.z) + rad + HALF) / CELL));
    for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
      const px = -HALF + ix * CELL, pz = -HALF + iz * CELL; let t = ((px - a.x) * abx + (pz - a.z) * abz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = px - a.x - abx * t, dz = pz - a.z - abz * t, d = Math.sqrt(dx * dx + dz * dz), i = iz * HW + ix;
      if (d < D[i]) { D[i] = d; Y[i] = a.y + (b.y - a.y) * t; }
    }
  }
  return { D, Y };
}
const cellOf = (x, z) => clamp(Math.round((z + HALF) / CELL), 0, HN) * HW + clamp(Math.round((x + HALF) / CELL), 0, HN);
const fAt = (F, x, z) => F.D[cellOf(x, z)];
const FR = distField(RIVERS, 24), FD = distField(ROADS, 18), FT = distField([TP], 46);
const H = new Float32Array(HW * HW);
for (let iz = 0; iz < HW; iz++) for (let ix = 0; ix < HW; ix++) {
  const i = iz * HW + ix, x = -HALF + ix * CELL, z = -HALF + iz * CELL; let h = flatH(x, z);
  if (FR.D[i] < 24) h -= 4.2 * FR.Y[i] * (1 - smooth(5, 19, FR.D[i]));
  if (FD.D[i] < 18) h = lerp(FD.Y[i], h, smooth(4, 16, FD.D[i]));
  if (FT.D[i] < 46) h = lerp(FT.Y[i] - 0.15, h, smooth(5, 42, FT.D[i]));
  H[i] = h;
}
// height of the drawn ground: each 6 m square is two flat triangles (split corner to corner the way the terrain mesh is),
// so people and props stand on exactly what you see instead of a smoothed guess that can hang over a dip
function hAt(x, z) {
  const gx = clamp((x + HALF) / CELL, 0, HN - 0.0001), gz = clamp((z + HALF) / CELL, 0, HN - 0.0001), ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz, i = iz * HW + ix;
  const h00 = H[i], h10 = H[i + 1], h01 = H[i + HW], h11 = H[i + HW + 1];
  return fx + fz <= 1 ? h00 + (h10 - h00) * fx + (h01 - h00) * fz : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
}
function inStreet(x, z, pad = 0) { for (const t of TOWNS) { const [lx, lz] = townLocal(t, x, z); if (Math.abs(lz) < 9 + pad && Math.abs(lx) < 92 + pad) return t; } return null; }
// ground colour per height cell (used by the terrain chunks and the map)
const GCOL = new Float32Array(HW * HW * 3);
for (let iz = 0; iz < HW; iz++) for (let ix = 0; ix < HW; ix++) colorCell(ix, iz);
function colorCell(ix, iz) {
  const i = iz * HW + ix, x = -HALF + ix * CELL, z = -HALF + iz * CELL, y = H[i];
  const gx = (H[iz * HW + Math.min(HN, ix + 1)] - H[iz * HW + Math.max(0, ix - 1)]) / (2 * CELL), gz = (H[Math.min(HN, iz + 1) * HW + ix] - H[Math.max(0, iz - 1) * HW + ix]) / (2 * CELL);
  const ny = 1 / Math.sqrt(1 + gx * gx + gz * gz), n = fbm(x / 70, z / 70, 2) * 0.5 + 0.5, n2 = simplex(x / 9, z / 9) * 0.5 + 0.5;
  let c = [lerp(0.88, 0.76, n), lerp(0.66, 0.48, n), lerp(0.43, 0.3, n)];
  c = mixc(c, [0.7, 0.66, 0.4], 0.3 * smooth(0.25, 0.75, simplex(x / 230, z / 230)) * (1 - smooth(4, 20, y)));
  c = mixc(c, [0.74, 0.4, 0.26], smooth(8, 40, y) * 0.9);
  c = mixc(c, [0.62, 0.36, 0.24], clamp((1 - ny) * 3.5, 0, 1));
  if (FR.D[i] < 18) c = mixc(c, [0.93, 0.84, 0.66], (1 - smooth(6, 18, FR.D[i])) * FR.Y[i]);
  if (FD.D[i] < 6.5) c = mixc(c, [0.62, 0.47, 0.33], 1 - smooth(3, 6.5, FD.D[i]));
  if (FT.D[i] < 4.5) c = [0.55, 0.45, 0.38];
  if (inStreet(x, z)) c = [0.74, 0.55, 0.37];
  const k = 0.93 + n2 * 0.12; GCOL[i * 3] = c[0] * k; GCOL[i * 3 + 1] = c[1] * k; GCOL[i * 3 + 2] = c[2] * k;
}

// ---------------- grounding ----------------
// A building gets a level pad: the ground under its footprint (plus one grid square, since the terrain is drawn in 6 m squares)
// is set to its floor height and blends back into the land around it. Props sit on the lowest ground under them.
// Everything is recorded in GROUND and checked once the world is built (groundCheck).
const GROUND = [];
function padAt(x, z, hw, hd, ang, y, blend = 10) {
  const c = Math.cos(ang), s = Math.sin(ang), inner = CELL * 1.45, Rr = Math.hypot(hw, hd) + inner + blend;
  const ix0 = Math.max(0, Math.floor((x - Rr + HALF) / CELL)), ix1 = Math.min(HN, Math.ceil((x + Rr + HALF) / CELL));
  const iz0 = Math.max(0, Math.floor((z - Rr + HALF) / CELL)), iz1 = Math.min(HN, Math.ceil((z + Rr + HALF) / CELL));
  for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
    const dx = -HALF + ix * CELL - x, dz = -HALF + iz * CELL - z, lx = dx * c - dz * s, lz = dx * s + dz * c;
    const d = Math.hypot(Math.max(0, Math.abs(lx) - hw), Math.max(0, Math.abs(lz) - hd)), i = iz * HW + ix;
    if (d <= inner) H[i] = y; else if (d < inner + blend) H[i] = lerp(y, H[i], smooth(inner, inner + blend, d));
  }
  for (let iz = Math.max(0, iz0 - 1); iz <= Math.min(HN, iz1 + 1); iz++) for (let ix = Math.max(0, ix0 - 1); ix <= Math.min(HN, ix1 + 1); ix++) colorCell(ix, iz);
}
// the footprint's corners, edge middles and centre
function rectPts(x, z, hw, hd, ang) { const c = Math.cos(ang), s = Math.sin(ang), out = []; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const lx = a * hw, lz = b * hd; out.push([x + lx * c + lz * s, z - lx * s + lz * c]); } return out; }
// average ground height over a footprint (where a building's floor goes)
function levelY(x, z, hw, hd, ang) { const p = rectPts(x, z, hw, hd, ang); return p.reduce((a, [px, pz]) => a + hAt(px, pz), 0) / p.length; }
// a level pad for a building, remembered for the check
// buildings close enough for their pads to overlap share one floor level, so levelling one never tips the other
function groundPad(n, x, z, hw, hd, ang, y, blend = 10) {
  const r = Math.hypot(hw, hd) + CELL * 1.45;
  for (const g of GROUND) if (g.k === 'pad' && Math.hypot(g.x - x, g.z - z) < r + Math.hypot(g.hw, g.hd) + CELL * 1.45 && Math.abs(g.y - y) < 4) { y = g.y; break; }
  padAt(x, z, hw, hd, ang, y, blend); GROUND.push({ k: 'pad', n, x, z, hw, hd, ang, y, blend }); return y;
}
// lowest ground under a round prop of radius r
function groundY(x, z, r = 0.5) { let m = hAt(x, z); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; m = Math.min(m, hAt(x + Math.cos(a) * r, z + Math.sin(a) * r)); if (r > 2) m = Math.min(m, hAt(x + Math.cos(a) * r * 0.5, z + Math.sin(a) * r * 0.5)); } return m; }
// put a prop on the ground and remember it; fix(y) moves it if the check finds it floating
function groundProp(n, x, z, r, sink, fix) { const y = groundY(x, z, r) - sink; GROUND.push({ k: 'prop', n, x, z, r, sink, y, fix }); return y; }
// lift: how far above its own base the object's origin sits (a barrel's centre is half its height up)
function groundObj(n, o, r, lift = 0, sink = 0.05) { const y = groundProp(n, o.position.x, o.position.z, r, sink, v => { o.position.y = v + lift; }); o.position.y = y + lift; return y; }
// run once the whole world is built: anything more than 0.2 off the ground is logged and fixed
function groundCheck() {
  const bad = [];
  for (const g of GROUND) {
    if (g.k === 'pad') {
      let mn = 1e9, mx = -1e9; for (const [px, pz] of rectPts(g.x, g.z, g.hw, g.hd, g.ang)) { const h = hAt(px, pz); mn = Math.min(mn, h); mx = Math.max(mx, h); }
      const off = Math.max(g.y - mn, mx - g.y); if (off > 0.2) { bad.push(g.n + ' ' + off.toFixed(2)); padAt(g.x, g.z, g.hw, g.hd, g.ang, g.y, g.blend); }
    } else {
      const mn = groundY(g.x, g.z, g.r), off = (g.y + g.sink) - mn;
      if (off > 0.2) { bad.push(g.n + ' ' + off.toFixed(2)); g.y = mn - g.sink; if (g.fix) g.fix(g.y); }
    }
  }
  const msg = `[ground check] ${GROUND.length} buildings and props checked · ${bad.length} were more than 0.2 off the ground` + (bad.length ? ' and were fixed' : '');
  if (bad.length) console.warn(msg, bad); else console.info(msg);
  window.GROUND_REPORT = { checked: GROUND.length, fixed: bad };
  return bad.length;
}

// ---------------- colliders (circles and boxes on a coarse grid) ----------------
const CG = new Map(), CGS = 32;
function addCol(c) {
  const rr0 = c.t === 'o' ? Math.hypot(c.hw, c.hd) : 0;
  const [x0, z0, x1, z1] = c.t === 'c' ? [c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r] : c.t === 'o' ? [c.x - rr0, c.z - rr0, c.x + rr0, c.z + rr0] : [c.x0, c.z0, c.x1, c.z1];
  for (let gx = Math.floor((x0 - 3) / CGS); gx <= Math.floor((x1 + 3) / CGS); gx++) for (let gz = Math.floor((z0 - 3) / CGS); gz <= Math.floor((z1 + 3) / CGS); gz++) {
    const k = gx + ',' + gz; if (!CG.has(k)) CG.set(k, []); CG.get(k).push(c);
  }
  return c;
}
function collide(p, rad) {
  const cell = CG.get(Math.floor(p.x / CGS) + ',' + Math.floor(p.z / CGS)); let hit = false;
  if (cell) for (const c of cell) {
    if (c.nw) continue;
    if (c.t === 'c') { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + rad; if (d < m && d > 1e-4) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; hit = true; } }
    else if (c.t === 'o') {
      if (p.y != null && ((c.y0 != null && p.y + 1.6 < c.y0) || (c.top != null && p.y > c.top - 0.3))) continue;   // under a balcony, or up above the furniture
      const dx = p.x - c.x, dz = p.z - c.z; let lx = dx * c.co - dz * c.si, lz = dx * c.si + dz * c.co;
      const qx = clamp(lx, -c.hw, c.hw), qz = clamp(lz, -c.hd, c.hd), ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
      if (d >= rad) continue; hit = true;
      if (d > 1e-4) { lx = qx + ex / d * rad; lz = qz + ez / d * rad; }
      else { const o = [lx + c.hw, c.hw - lx, lz + c.hd, c.hd - lz], m = Math.min(...o), i = o.indexOf(m); if (i === 0) lx = -c.hw - rad; else if (i === 1) lx = c.hw + rad; else if (i === 2) lz = -c.hd - rad; else lz = c.hd + rad; }
      p.x = c.x + lx * c.co + lz * c.si; p.z = c.z - lx * c.si + lz * c.co;
    }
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
// does a bullet at this point hit something solid? (rocks, cover, walls, buildings, mesas)
function blockedRay(x, y, z) {
  const c = CG.get(Math.floor(x / CGS) + ',' + Math.floor(z / CGS)); if (!c) return false;
  for (const k of c) {
    if (k.t === 'c') { if (y < (k.hy == null ? 1e9 : k.hy) && Math.hypot(x - k.x, z - k.z) < k.r) return true; }
    else if (k.t === 'o') { if (y > k.hy || (k.lo != null && y < k.lo)) continue; const dx = x - k.x, dz = z - k.z; if (Math.abs(dx * k.co - dz * k.si) < k.hw && Math.abs(dx * k.si + dz * k.co) < k.hd) return true; }
    else if (x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1 && y < (k.hy == null ? 1e9 : k.hy)) return true;
  }
  return false;
}
function boxCol(x0, z0, x1, z1, hy) { return addCol({ t: 'b', x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), hy }); }

// ---------------- materials that change between day and night ----------------
const WIN_M = new T.MeshLambertMaterial({ color: '#1b2630', emissive: new T.Color('#ffa94a'), emissiveIntensity: 0 });
const LAMP_M = new T.MeshBasicMaterial({ color: '#6a5a40' });
const FIRE_M = [new T.MeshBasicMaterial({ color: '#ff9a2e' }), new T.MeshBasicMaterial({ color: '#ffe17a' })];
const LODG = [];   // groups hidden when far from the camera
const FIRES = [], WEEDS = [], MESAS = [];
let STATION_S = 0, mapImg = null; const STATIONS = [];

// ---------------- railroad ----------------
function buildTrack() {
  const ties = new T.InstancedMesh(bgeo(2.6, 0.16, 0.45), mat('#5a3d28'), Math.ceil(TL / 1.8));
  const d = new T.Object3D(); let n = 0;
  for (let s = 0; s < TL; s += 1.8) { const p = trackAt(s); d.position.set(p.x, p.y + 0.05, p.z); d.rotation.set(0, p.yaw, 0); d.updateMatrix(); ties.setMatrixAt(n++, d.matrix); }
  ties.count = n; ties.receiveShadow = true; scene.add(ties);
  for (const side of [-0.75, 0.75]) {
    const v = [], idx = [];
    for (let i = 0; i <= TN; i++) {
      const p = TP[i], q = TP[(i + 1) % TN], yaw = Math.atan2(q.x - p.x, q.z - p.z), cx = Math.cos(yaw), sx = -Math.sin(yaw), bxx = p.x + cx * side, bz = p.z + sx * side;
      v.push(bxx - cx * 0.06, p.y + 0.28, bz - sx * 0.06, bxx + cx * 0.06, p.y + 0.28, bz + sx * 0.06, bxx + cx * 0.06, p.y + 0.12, bz + sx * 0.06);
      if (i < TN) { const a = i * 3, b = a + 3; idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
    scene.add(new T.Mesh(g, new T.MeshLambertMaterial({ color: '#77736e', side: T.DoubleSide })));
  }
  // stations: the train stops at Dry Gulch's depot and at Iron Junction's platform
  const DG = TOWNS[0], sDG = nearestTrackS(DG.x + 30, DG.z); STATION_S = sDG; STATIONS.push({ s: sDG, n: DG.n });
  const st = trackAt(sDG); let nx = Math.cos(st.yaw), nz = -Math.sin(st.yaw); if (nz * (DG.z - st.z) + nx * (DG.x - st.x) < 0) { nx = -nx; nz = -nz; }
  groundPad('Dry Gulch platform', st.x + nx * 4.6, st.z + nz * 4.6, 2.2, 14.5, st.yaw, st.y, 6);
  const g = new T.Group(); g.position.set(st.x + nx * 4.6, st.y, st.z + nz * 4.6); g.rotation.y = st.yaw; scene.add(g);
  bx(4, 1, 28, '#6b4a2e', 0, 0.5, 0, g); bx(4.3, 0.9, 28.3, '#857a6c', 0, -0.3, 0, g);
  const dep = new T.Group(); dep.position.set(st.x + nx * 12, st.y, st.z + nz * 12); dep.rotation.y = Math.atan2(-nx, -nz); scene.add(dep);
  groundPad('Dry Gulch depot', dep.position.x, dep.position.z, 6.5, 4, dep.rotation.y, st.y, 6);
  bx(12.6, 1.1, 7.6, '#857a6c', 0, -0.4, 0, dep);
  bx(12, 4.5, 7, '#8a5f3a', 0, 2.25, 0, dep); bx(13.5, 0.4, 9, '#4a2e1c', 0, 4.7, 0.6, dep);
  const sg = signMesh('DRY GULCH', 7, 1.2, { size: 70 }); sg.position.set(0, 3.6, 3.56); dep.add(sg);
  addCol({ t: 'c', x: dep.position.x, z: dep.position.z, r: 5.5, hy: st.y + 5 });
  // Iron Junction: a long platform behind the station house, between it and the line
  const J = TOWNS[4], sJ = nearestTrackS(J.x - 8, J.z + 36); STATIONS.push({ s: sJ, n: J.n });
  const sj = trackAt(sJ); let jx = Math.cos(sj.yaw), jz = -Math.sin(sj.yaw); if (jz * (J.z - sj.z) + jx * (J.x - sj.x) < 0) { jx = -jx; jz = -jz; }
  const pg = new T.Group(); pg.position.set(sj.x + jx * 4.5, sj.y, sj.z + jz * 4.5); pg.rotation.y = sj.yaw; scene.add(pg);
  groundPad('Iron Junction platform', pg.position.x, pg.position.z, 2.4, 23, sj.yaw, sj.y, 6);
  bx(4.4, 1, 46, '#6b4a2e', 0, 0.5, 0, pg); bx(4.7, 0.9, 46.3, '#857a6c', 0, -0.3, 0, pg); bx(0.25, 0.12, 46, '#e8dcc0', -2.1, 1.02, 0, pg);
  for (const z of [-16, -6, 6, 16]) { bx(0.5, 0.45, 2.2, '#5a3b22', 1.2, 1.25, z, pg); bx(0.12, 0.5, 2.2, '#5a3b22', 1.45, 1.7, z, pg); }
  for (const z of [-21, -11, 0, 11, 21]) { bx(0.16, 3.4, 0.16, '#3a2a1c', 1.8, 2.7, z, pg); const l = new T.Mesh(bgeo(0.3, 0.4, 0.3), LAMP_M); l.position.set(1.8, 4.5, z); pg.add(l); }
  for (const z of [-8, 9]) { bx(0.9, 0.7, 1.3, '#7a5030', 0.6, 1.35, z, pg); bx(0.8, 0.5, 0.6, '#5a3a22', 0.6, 1.95, z + 0.2, pg); }
  const js = signMesh('IRON JUNCTION', 6, 1, { size: 60, double: true }); js.position.set(1.8, 3.9, 0); js.rotation.y = Math.PI / 2; pg.add(js);
}
function nearestTrackS(x, z) { let bi = 0, bd = 1e9; for (let i = 0; i < TN; i++) { const d = Math.hypot(TP[i].x - x, TP[i].z - z); if (d < bd) { bd = d; bi = i; } } return TP[bi].s; }

// ---------------- towns ----------------
const TOWN_LAYOUT = [
  { s: [[-44, 16, 9, '#8b5a36', 'SALOON'], [-21, 12, 7, '#7a6a58', 'SHERIFF'], [1, 13, 8, '#9c8c74', 'BANK'], [24, 15, 11, '#6f4a33', 'HOTEL'], [47, 10, 7, '#5d5148', 'UNDERTAKER']],
    n: [[-44, 14, 7, '#a0703f', 'GENERAL STORE'], [-21, 16, 8, '#7b3f2a', 'STABLES'], [0, 10, 6, '#8a7a5c', 'BARBER'], [20, 12, 7, '#5b4636', 'GUNSMITH'], [42, 13, 7, '#7d6a4a', 'POST OFFICE']], houses: [[-62, 46], [-28, 50], [12, 47], [50, 44], [-55, -47]] },
  { s: [[-34, 12, 7, '#6f5a48', 'SHERIFF'], [-10, 16, 9, '#7d4a2c', 'SALOON'], [13, 12, 8, '#8a7a62', 'ASSAY OFFICE'], [34, 12, 7, '#6a5240', 'STABLES']],
    n: [[-34, 14, 7, '#9a6a3c', 'GENERAL STORE'], [-12, 11, 7, '#7a6a5a', 'DOCTOR'], [10, 15, 11, '#6a4a36', 'HOTEL'], [32, 12, 7, '#5a4a3a', 'GUNSMITH']], houses: [[-50, 45], [-8, 48], [30, 46], [-30, -46], [20, -48]] },
  { s: [[-26, 14, 7, '#a3764a', 'GENERAL STORE'], [-2, 16, 9, '#87522f', 'SALOON'], [22, 11, 6, '#6d5c4b', 'GUNSMITH']],
    n: [[-26, 12, 7, '#76685a', 'SHERIFF'], [-2, 11, 9, '#d9cdb4', 'CHAPEL'], [22, 12, 7, '#7b5a3c', 'STABLES']], houses: [[-50, 44], [40, 46], [-46, -45], [0, -48], [44, -44]] },
  // Silverpick: a rough boomtown, weathered grey boards, miners' shacks up the slopes, the mine at the west end
  { s: [[-44, 14, 8, '#6a5a48', 'SALOON'], [-20, 12, 7, '#6f5f50', 'SHERIFF'], [2, 13, 7, '#7a6a52', 'ASSAY OFFICE'], [26, 14, 6, '#4f463e', 'BLACKSMITH'], [50, 11, 6, '#6a5a46', 'UNDERTAKER']],
    n: [[-44, 14, 7, '#8a6a42', 'GENERAL STORE'], [-20, 12, 7, '#5a4a3a', 'GUNSMITH'], [4, 15, 10, '#6a5038', 'HOTEL'], [30, 13, 6, '#6a5240', 'STABLES']], houses: [],
    shacks: [[-62, 46], [-36, 52], [-8, 47], [20, 54], [46, 47], [68, 52], [-44, -50], [-14, -54], [16, -49], [44, -53], [70, -47]], ends: [1] },
  // Iron Junction: built along the railroad, station house on the north side with the platform behind it
  { s: [[-48, 16, 9, '#7d4a2c', 'SALOON'], [-24, 12, 7, '#6f5a48', 'SHERIFF'], [0, 14, 9, '#a39580', 'BANK'], [24, 14, 7, '#9a6a3c', 'GENERAL STORE'], [48, 12, 7, '#5b4636', 'GUNSMITH']],
    n: [[-46, 16, 11, '#6a4a36', 'HOTEL'], [-8, 22, 8, '#8a5f3a', 'STATION'], [30, 14, 7, '#7b5a3c', 'STABLES']], houses: [[-58, -48], [-22, -50], [14, -47], [50, -49]] },
];
function townGroup(t, lx, lz, yawOff = 0, y = t.h) { const [x, z] = townPt(t, lx, lz); const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = townYaw(t) + yawOff; t.g.add(g); return g; }
function townBox(t, lx0, lz0, lx1, lz1, hy) { const [ax, az] = townPt(t, lx0, lz0), [bxx, bz] = townPt(t, lx1, lz1); return boxCol(ax, az, bxx, bz, hy); }
const STONE = '#857a6c';
const nice = s => s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
function building(t, lx, face, w, h, c, sign, trim = '#4a2e1c') {
  const d = 14, lz = -face * 21, ang = townYaw(t) + (face > 0 ? 0 : Math.PI), [cx, cz] = townPt(t, lx, lz + face * 2.4);
  groundPad(`${nice(sign)} (${t.n})`, cx, cz, w / 2 + 0.6, d / 2 + 2.6, ang, t.h);
  const g = townGroup(t, lx, lz, face > 0 ? 0 : Math.PI);
  bx(w + 0.5, 1.3, d + 0.5, STONE, 0, -0.5, 0, g);   // stone footing
  const [gx, gz] = townPt(t, lx, lz), doors = sign === 'STABLES' ? [{ x: 0, w: 3.6, h: 3.6 }] : sign === 'STATION' ? [{ x: 0, w: 2.2, h: 2.9 }, { x: 0, w: 2.2, h: 2.9, back: 1 }] : [{ x: 0, w: 2, h: 2.8 }];
  const wins = [-w / 4 - 0.4, w / 4 + 0.4].map(x => ({ x, y: 1.7 }));
  const I = makeInterior({ ty: sign, n: sign, t: TOWNS.indexOf(t), x: gx, z: gz, y: t.h, ang, w, d, h, ceil: sign === 'SALOON' ? h : sign === 'STATION' ? Math.min(h, 5.6) : Math.min(h, 4.8), col: c, g, doors, wins, side: true, trim,
    inCol: { SALOON: '#7a3e26', BANK: '#8a7a5a', HOTEL: '#8a6a4a', CHAPEL: '#e8e0d0', DOCTOR: '#c8c0a8', BARBER: '#a89878', STABLES: '#6a5038', BLACKSMITH: '#4a3e34' }[sign] || '#7a5a3e' });
  furnish(I);
  bx(w + 0.3, 1.8, 0.4, c, 0, h + 0.9, d / 2 - 0.1, g);
  bx(w + 0.6, 0.25, 0.6, trim, 0, h + 1.85, d / 2 - 0.1, g);
  const sm = signMesh(sign, Math.min(w * 0.85, 12), 1.35); sm.position.set(0, h + 0.55, d / 2 + 0.12); g.add(sm);
  bx(w, 0.25, 3.2, '#6b4a2e', 0, 0.12, d / 2 + 1.6, g);
  bx(2.6, 0.14, 0.7, '#5a3b22', 0, 0.07, d / 2 + 3.55, g);   // porch step
  bx(w + 0.3, 0.18, 3.6, trim, 0, 3.5, d / 2 + 1.7, g);
  for (const px of [-w / 2 + 0.25, -w / 6, w / 6, w / 2 - 0.25]) { bx(0.2, 3.4, 0.2, '#5a3b22', px, 1.75, d / 2 + 3.2, g); bx(0.45, 0.2, 0.45, STONE, px, 0.05, d / 2 + 3.2, g); }
  for (const wx of [-w / 4 - 0.4, w / 4 + 0.4]) { bx(1.4, 1.4, 0.1, WIN_M, wx, 1.7, d / 2 + 0.04, g); if (h > 6.5) bx(1.2, 1.3, 0.1, WIN_M, wx, h - 2, d / 2 + 0.04, g); }
  if (rnd() < 0.7) cy(0.45, 0.45, 1.1, 10, '#7a4a26', w / 2 - 1, 0.8, d / 2 + 2.2, g);
  if (sign !== 'CHAPEL') { bx(3.5, 0.15, 0.15, '#5a3b22', -w / 4, 1.0, d / 2 + 4.8, g); bx(0.15, 1, 0.15, '#5a3b22', -w / 4 - 1.6, 0.5, d / 2 + 4.8, g); bx(0.15, 1, 0.15, '#5a3b22', -w / 4 + 1.6, 0.5, d / 2 + 4.8, g); }
  else { const st = bx(2.4, 6, 2.4, c, 0, h + 3, 0, g); bx(0.25, 1.6, 0.25, '#2a1a10', 0, h + 6.8, 0, g); bx(1, 0.25, 0.25, '#2a1a10', 0, h + 7.1, 0, g); st.castShadow = true; }
  if (sign === 'BLACKSMITH') { cy(0.5, 0.6, 3, 8, '#4a443e', w / 2 - 1.4, h + 1.5, -2, g); SMOKES.push(townPt(t, lx + (w / 2 - 1.4) * (face > 0 ? 1 : -1), lz).concat(t.h + h + 3.2)); const an = new T.Group(); an.position.set(-w / 4 - 1.6, 0.25, d / 2 + 2.2); g.add(an); bx(0.5, 0.5, 0.4, '#3a3a3e', 0, 0.25, 0, an); bx(0.9, 0.25, 0.35, '#2e2e32', 0, 0.62, 0, an); }
  const [sx, sz] = townPt(t, lx, lz + face * (d / 2 + 1.8)); return { x: sx, z: sz, lx, face, I };
}
function house(t, lx, lz) {
  const face = lz > 0 ? -1 : 1, ang = townYaw(t) + (face > 0 ? 0 : Math.PI), w = rr(6, 8), d = rr(5.5, 7), h = rr(3, 3.8), c = rpick(['#8a6a4a', '#7a5a3e', '#9c7a52', '#6e5642']);
  const [x, z] = townPt(t, lx, lz); let y = levelY(x, z, w / 2, d / 2, ang); if (Math.abs(y - t.h) < 0.8) y = t.h;
  groundPad(`House (${t.n})`, x, z, w / 2 + 0.5, d / 2 + 0.9, ang, y, 8);
  const g = townGroup(t, lx, lz, face > 0 ? 0 : Math.PI, y);
  bx(w + 0.4, 1.4, d + 0.4, STONE, 0, -0.55, 0, g);
  furnish(makeInterior({ ty: 'house', n: 'House', t: TOWNS.indexOf(t), x, z, y, ang, w, d, h, col: c, g, doors: [{ x: -w / 4, w: 1.4, h: 2.3 }], wins: [{ x: w / 4, y: 1.7 }], side: true, inCol: rpick(['#8a6a4a', '#a08a6a', '#7a6a58']), floorCol: '#7a5a3a' }));
  for (const s of [-1, 1]) { const r = bx(w + 0.6, 0.22, d * 0.62, '#4a3020', 0, h + d * 0.2, s * d * 0.25, g); r.rotation.x = s * 0.62; }
  const gv = [], P3 = (x, y, z) => gv.push(x, y, z), hh = d * 0.36;
  P3(-w / 2, h, -d / 2); P3(-w / 2, h, d / 2); P3(-w / 2, h + hh, 0); P3(w / 2, h, d / 2); P3(w / 2, h, -d / 2); P3(w / 2, h + hh, 0);
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(gv, 3)); gg.computeVertexNormals(); g.add(new T.Mesh(gg, mat(c, { side: T.DoubleSide })));
  bx(1.1, 1.1, 0.1, WIN_M, w / 4, 1.7, d / 2 + 0.04, g);
  bx(1.8, 0.2, 0.7, STONE, -w / 4, 0.1, d / 2 + 0.4, g);   // door step
  bx(0.7, 2.2, 0.7, '#7d5e48', w / 2 - 0.8, h + 1.2, -d / 4, g);
}
// a miner's shack: weathered boards on stone piers, a lean-to roof and a stovepipe
function shack(t, lx, lz) {
  const face = lz > 0 ? -1 : 1, ang = townYaw(t) + (face > 0 ? 0 : Math.PI), w = rr(4.6, 6), d = rr(4, 5), h = rr(2.5, 3), c = rpick(['#7a7064', '#6e6252', '#857868', '#5f574c']);
  const [x, z] = townPt(t, lx, lz), y = groundPad(`Miner's shack (${t.n})`, x, z, w / 2 + 0.4, d / 2 + 0.9, ang, levelY(x, z, w / 2, d / 2, ang), 8);
  const g = townGroup(t, lx, lz, face > 0 ? 0 : Math.PI, y);
  for (const a of [-1, 1]) for (const b of [-1, 1]) bx(0.45, 0.7, 0.45, '#5f5850', a * (w / 2 - 0.25), 0.15, b * (d / 2 - 0.25), g);
  bx(w, 0.18, d, '#5a4632', 0, 0.45, 0, g);
  furnish(makeInterior({ ty: 'shack', n: 'Miner\'s shack', t: TOWNS.indexOf(t), x, z, y, ang, w, d, h, wb: 0.5, fl: 0.56, col: c, g, doors: [{ x: -w / 4, w: 1.25, h: 2 }], wins: [{ x: w / 4, y: 1.5 }], inCol: '#6e6252', floorCol: '#5a4632', noRoof: true }));
  for (let i = 0; i < 4; i++) bx(0.12, h, 0.06, '#4e463c', -w / 2 + 0.6 + i * (w - 1.2) / 3, 0.5 + h / 2, d / 2 + 0.04, g);
  const r = bx(w + 0.9, 0.16, d + 1.1, rpick(['#4a4036', '#5a4a3a', '#6a6a6e']), 0, 0.5 + h + 0.35, 0.15, g); r.rotation.x = 0.2;
  bx(0.8, 0.7, 0.08, WIN_M, w / 4, 2, d / 2 + 0.05, g);
  bx(1.3, 0.25, 0.6, '#5a4632', -w / 4, 0.2, d / 2 + 0.35, g);
  cy(0.12, 0.12, 1.4, 6, '#3a3a3a', w / 2 - 0.8, 0.5 + h + 0.8, -d / 4, g);
  if (rnd() < 0.5) cy(0.4, 0.4, 0.9, 8, '#6e4224', w / 2 + 0.5, 0.45, d / 2 - 0.6, g);
}
function wagon(x, z, rot, y, p = scene, broken = false) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot; p.add(g); const gy = groundObj('Wagon', g, 2.2, 0);
  bx(2, 0.7, 4, '#7a5030', 0, 1.2, 0, g); bx(2.2, 0.1, 4.2, '#4a2e1c', 0, 0.85, 0, g);
  for (const [a, b] of [[-1.1, -1.3], [1.1, -1.3], [-1.1, 1.3], [1.1, 1.3]]) {
    const w = new T.Mesh(new T.TorusGeometry(0.55, 0.08, 4, 10), mat('#3a2416'));
    if (broken && a > 0 && b > 0) { w.position.set(a + 1, 0.1, b + 0.6); w.rotation.x = Math.PI / 2; g.add(w); continue; }   // the wheel lies in the dirt
    w.position.set(a, 0.6, b); w.rotation.y = Math.PI / 2; g.add(w);
  }
  if (broken) { g.rotation.z = -0.12; g.children.forEach(m => { if (m.position.y > 0.5) m.position.y -= 0.12; }); }
  const cov = new T.Mesh(new T.CylinderGeometry(1.15, 1.15, 3.6, 10, 1, true, 0, Math.PI), mat('#ece0c8', { side: T.DoubleSide })); cov.rotation.order = 'ZYX'; cov.rotation.set(Math.PI / 2, 0, Math.PI / 2); cov.position.y = 1.55; g.add(cov);
  addCol({ t: 'c', x, z, r: 1.9, cov: true, hy: gy + 2.6 });
  return g;
}
function lamp(t, lx, lz) { const g = townGroup(t, lx, lz); groundObj(`Lamp post (${t.n})`, g, 0.3); bx(0.18, 3.6, 0.18, '#3a2a1c', 0, 1.8, 0, g); bx(0.9, 0.12, 0.12, '#3a2a1c', 0.35, 3.5, 0, g); const l = new T.Mesh(bgeo(0.32, 0.42, 0.32), LAMP_M); l.position.set(0.7, 3.2, 0); g.add(l); }
function waterTower(t, lx, lz) { const wt = townGroup(t, lx, lz); groundObj(`Water tower (${t.n})`, wt, 2, 0); for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { bx(0.3, 8, 0.3, '#4a2e1c', a, 4, b, wt); bx(0.6, 0.4, 0.6, STONE, a, 0.1, b, wt); } cy(2.6, 2.6, 4, 12, '#7a5030', 0, 10, 0, wt); const cn = new T.Mesh(new T.ConeGeometry(2.9, 1.6, 12), mat('#4a2e1c')); cn.position.y = 12.8; cn.castShadow = true; wt.add(cn); addCol({ t: 'c', x: wt.position.x, z: wt.position.z, r: 2.6 }); }
const SMOKES = [];   // chimneys that smoke: [x, z, y]
function buildTowns() {
  TOWNS.forEach((t, ti) => {
    t.g = new T.Group(); scene.add(t.g); LODG.push({ g: t.g, x: t.x, z: t.z, r: 1150 });
    const L = TOWN_LAYOUT[ti];
    const SHOPK = { 'GENERAL STORE': 'gen', GUNSMITH: 'gun', STABLES: 'stable' }; t.shops = [];
    const mark = (b, s) => {
      const I = s.I, w2 = a => { const [x, z] = I.toW(a[0], a[1]); return { x, z }; };
      if (b[4] === 'SHERIFF') { t.sheriff = s; if (I.desk) t.desk = w2(I.desk); if (I.board) t.board2 = w2(I.board); }
      if (SHOPK[b[4]]) t.shops.push(Object.assign({ k: SHOPK[b[4]] }, I.counter ? w2(I.counter) : { x: s.x, z: s.z }));
    };
    for (const b of L.s) mark(b, building(t, b[0], 1, b[1], b[2], b[3], b[4]));
    for (const b of L.n) mark(b, building(t, b[0], -1, b[1], b[2], b[3], b[4], '#3d2a1c'));
    for (const [hx, hz] of L.houses) house(t, hx + rr(-3, 3), hz + rr(-2, 2));
    for (const [hx, hz] of L.shacks || []) shack(t, hx + rr(-3, 3), hz + rr(-3, 3));
    // bounty board beside the sheriff's office
    const s = t.sheriff, blx = s.lx + 10, blz = -8 * s.face, [bxw, bzw] = townPt(t, blx, blz); t.board = { x: bxw, z: bzw };
    const g = townGroup(t, blx, blz, s.face > 0 ? 0 : Math.PI); groundObj(`Bounty board (${t.n})`, g, 1.8);
    bx(0.25, 3, 0.25, '#4a2e1c', -1.6, 1.5, 0, g); bx(0.25, 3, 0.25, '#4a2e1c', 1.6, 1.5, 0, g); bx(3.6, 2, 0.15, '#6b4a2e', 0, 2, 0, g); bx(4, 0.2, 0.6, '#3d2a1c', 0, 3.1, 0, g);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 280; const x = cv.getContext('2d');
    x.fillStyle = '#6b4a2e'; x.fillRect(0, 0, 512, 280);
    for (let i = 0; i < 3; i++) { x.save(); x.translate(90 + i * 166, 140); x.rotate((i - 1) * 0.06); x.fillStyle = '#ecd6a4'; x.fillRect(-70, -110, 140, 220); x.fillStyle = '#9e2a1d'; x.font = '34px Rye, serif'; x.textAlign = 'center'; x.fillText('WANTED', 0, -72); x.fillStyle = '#c7a46a'; x.fillRect(-45, -55, 90, 80); x.fillStyle = '#2a1a0f'; x.font = '26px Rye, serif'; x.fillText('$' + (150 + i * 100), 0, 70); x.restore(); }
    for (const side of [1, -1]) { const bm = new T.Mesh(new T.PlaneGeometry(3.4, 1.86), new T.MeshLambertMaterial({ map: tex(cv) })); bm.position.set(0, 2, 0.09 * side); if (side < 0) bm.rotation.y = Math.PI; g.add(bm); }
    if (t.desk) t.sheriff = Object.assign({}, t.sheriff, t.desk);
    const tg = tagSprite('BOUNTIES', '#ffd27a'); tg.position.set(0, 4, 0); tg.scale.set(3.6, 0.7, 1); g.add(tg);
    const [b0x, b0z] = townPt(t, blx - 1.8, blz - 0.3), [b1x, b1z] = townPt(t, blx + 1.8, blz + 0.3); boxCol(b0x, b0z, b1x, b1z, t.h + 3.2);
    // welcome signs at the entrances, lamps, wagons, barrels, trough
    for (const end of L.ends || [-1, 1]) { const g2 = townGroup(t, end * 96, 8, end > 0 ? Math.PI / 2 : -Math.PI / 2); groundObj(`Town sign (${t.n})`, g2, 2.4); bx(0.25, 3.2, 0.25, '#4a2e1c', -2.2, 1.6, 0, g2); bx(0.25, 3.2, 0.25, '#4a2e1c', 2.2, 1.6, 0, g2); const sm = signMesh(t.n.toUpperCase(), 4.8, 1.1, { size: 54, double: true }); sm.position.set(0, 2.6, 0); g2.add(sm); }
    for (let i = -3; i <= 3; i++) if (i) lamp(t, i * 24, (i % 2 ? 1 : -1) * 10.6);
    { const [wx, wz] = townPt(t, 62, 6); wagon(wx, wz, townYaw(t) + 0.4, t.h, t.g); }
    if (t.ty !== 'mine') { const [wx, wz] = townPt(t, -66, -5); wagon(wx, wz, townYaw(t) + 1.7, t.h, t.g); }
    { const g3 = townGroup(t, -8, 9.8); groundObj(`Trough (${t.n})`, g3, 1.5); bx(3, 0.8, 0.9, '#6a4a2e', 0, 0.4, 0, g3); bx(2.8, 0.1, 0.7, '#4a7a8a', 0, 0.76, 0, g3); const [tx, tz] = townPt(t, -8, 9.8); addCol({ t: 'c', x: tx, z: tz, r: 1.2, cov: true, hy: t.h + 0.9 }); }
    for (let i = 0; i < 8; i++) { const lx = rr(-75, 70), lz = (rnd() < 0.5 ? -1 : 1) * rr(8.6, 9.6), [x2, z2] = townPt(t, lx, lz); const m = cy(0.45, 0.45, 1.1, 10, '#6e4224', x2, t.h + 0.55, z2, t.g); groundObj(`Barrel (${t.n})`, m, 0.45, 0.55); addCol({ t: 'c', x: x2, z: z2, r: 0.5, cov: true, hy: t.h + 1.1 }); }
    if (ti === 0) waterTower(t, -68, 28);
    if (t.ty === 'mine') mineTown(t);
    if (t.ty === 'rail') { waterTower(t, 66, 29); for (const [lx, lz] of [[-14, 12], [-11, 12.4], [6, 12.2]]) { const c = townGroup(t, lx, lz); groundObj(`Luggage (${t.n})`, c, 0.8); bx(1, 0.7, 0.6, rpick(['#6a3a22', '#4a3a2a', '#7a5a3a']), 0, 0.35, 0, c); bx(0.8, 0.5, 0.5, '#5a3a22', 0.1, 0.95, 0, c); } }
  });
}
// Silverpick's mine: a rock face at the west end of the street, its mouth looking down the street,
// a rail spur with ore carts running out to the ore piles
function mineTown(t) {
  const [mx, mz] = townPt(t, -134, -6); mesa(mx, mz, 30, 48);
  const fr = townGroup(t, -105.5, -6, Math.PI / 2); groundObj('Silverpick mine mouth', fr, 2.6, 0, 0.3);
  bx(4.8, 4.6, 2.4, '#0e0c0b', 0, 2.3, -0.9, fr);
  for (const sx of [-2.5, 2.5]) bx(0.55, 5, 0.55, '#5a3b22', sx, 2.5, 0.5, fr);
  bx(6, 0.6, 0.6, '#5a3b22', 0, 5.1, 0.5, fr); bx(5.2, 0.35, 0.35, '#4a2e1c', 0, 4.5, 0.3, fr);
  const sg = signMesh('SILVERPICK MINE', 5, 0.9, { size: 50 }); sg.position.set(0, 6, 0.85); fr.add(sg);
  const ln = new T.Mesh(bgeo(0.3, 0.4, 0.3), LAMP_M); ln.position.set(2, 3.6, 0.9); fr.add(ln);
  // rail spur: ties and two rails from the mouth down the street
  const parts = [], TIE = bgeo(0.3, 0.12, 2), RAIL = bgeo(0.1, 0.12, 1.25);
  for (let lx = -104; lx <= -56; lx += 1.2) { const [x, z] = townPt(t, lx, -6), y = hAt(x, z); parts.push([TIE, '#5a3d28', M4(x, y + 0.05, z, townYaw(t))]); for (const s of [-0.55, 0.55]) { const [rx, rz] = townPt(t, lx, -6 + s); parts.push([RAIL, '#77736e', M4(rx, hAt(rx, rz) + 0.16, rz, townYaw(t) + Math.PI / 2)]); } }
  const rm = new T.Mesh(mergeGeos(parts), VCOL); rm.receiveShadow = true; t.g.add(rm);
  for (const [lx, tip] of [[-92, 0], [-80, 0], [-62, 1]]) {
    const c = townGroup(t, lx, tip ? -9 : -6, tip ? 0.5 : Math.PI / 2); groundObj('Ore cart', c, 1.1, 0);
    const body = new T.Group(); body.position.y = tip ? 0.2 : 0; body.rotation.z = tip ? 1.2 : 0; c.add(body);
    bx(1.4, 0.9, 1.8, '#4a4038', 0, 0.75, 0, body); bx(1.2, 0.3, 1.6, '#6a6058', 0, 1.25, 0, body);
    for (const a of [-0.6, 0.6]) for (const b of [-0.6, 0.6]) cy(0.22, 0.22, 0.12, 8, '#2a2a2a', a, 0.25, b, body).rotation.z = Math.PI / 2;
    addCol({ t: 'c', x: c.position.x, z: c.position.z, r: 1.1, cov: true, hy: c.position.y + 1.3 });
  }
  for (const [lx, lz, r] of [[-70, -16, 3.2], [-57, -14, 2.4], [-84, 13, 3]]) {
    const [x, z] = townPt(t, lx, lz), pile = new T.Mesh(new T.ConeGeometry(r, r * 0.75, 7), mat('#6a625a')); pile.position.set(x, 0, z); pile.rotation.y = rnd() * 6; pile.castShadow = pile.receiveShadow = true; t.g.add(pile); groundObj('Ore pile', pile, r * 0.9, r * 0.33, 0.25);
    for (let k = 0; k < 6; k++) { const a = rnd() * 6.28, d = r * rr(0.8, 1.3), ch = new T.Mesh(ROCK_G, mat(rpick(['#7a7068', '#5e5650', '#8a8278']))); ch.scale.setScalar(rr(0.2, 0.45)); ch.position.set(x + Math.cos(a) * d, 0, z + Math.sin(a) * d); t.g.add(ch); groundObj('Ore chunk', ch, 0.3, 0.05); }
    addCol({ t: 'c', x, z, r: r * 0.8, cov: true, hy: t.h + r * 0.7 });
  }
}

// ---------------- telegraph line along every road ----------------
function buildTelegraph() {
  const G = mergeGeos([[cgeo(0.12, 0.16, 7.6, 6), '#5a4632', M4(0, 3.6, 0)], [bgeo(2.2, 0.16, 0.16), '#4a3a28', M4(0, 7, 0)], [cgeo(0.06, 0.06, 0.22, 5), '#3c6a7a', M4(-0.9, 7.17, 0)], [cgeo(0.06, 0.06, 0.22, 5), '#3c6a7a', M4(0.9, 7.17, 0)], [cgeo(0.06, 0.06, 0.22, 5), '#3c6a7a', M4(0, 7.17, 0)]]);
  const poles = [], wire = [];
  for (const L of ROADS) {
    let acc = 0, prev = null;
    for (let i = 1; i < L.length; i++) {
      const a = L[i - 1], b = L[i], seg = Math.hypot(b.x - a.x, b.z - a.z); acc += seg; if (acc < 42 && i < L.length - 1) continue; acc = 0;
      const yaw = Math.atan2(b.x - a.x, b.z - a.z), x = b.x + Math.cos(yaw) * 7.5, z = b.z - Math.sin(yaw) * 7.5;
      if (TOWNS.some(t => Math.hypot(x - t.x, z - t.z) < 105) || fAt(FT, x, z) < 6 || blocked(x, z, 0.6)) { prev = null; continue; }
      const p = { x, z, yaw, y: 0 }; p.y = groundProp('Telegraph pole', x, z, 0.2, 0.3, v => { p.y = v; }); poles.push(p);
      if (prev) for (const off of [-0.9, 0, 0.9]) {
        const A = [prev.x + Math.cos(prev.yaw) * off, prev.y + 7.25, prev.z - Math.sin(prev.yaw) * off], B = [x + Math.cos(yaw) * off, p.y + 7.25, z - Math.sin(yaw) * off];
        let q = A; for (let k = 1; k <= 4; k++) { const u = k / 4, n = [lerp(A[0], B[0], u), lerp(A[1], B[1], u) - Math.sin(u * Math.PI) * 0.5, lerp(A[2], B[2], u)]; wire.push(...q, ...n); q = n; }
      }
      prev = p;
    }
  }
  const m = new T.InstancedMesh(G, VCOL, poles.length), d = new T.Object3D();
  poles.forEach((p, i) => { d.position.set(p.x, p.y, p.z); d.rotation.set(0, p.yaw, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); addCol({ t: 'c', x: p.x, z: p.z, r: 0.25, hy: p.y + 7.5 }); });
  m.castShadow = true; m.frustumCulled = false; scene.add(m); TELE.mesh = m; TELE.poles = poles;
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wire, 3)); scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: '#2a2420' })));
}
const TELE = {};
// once the ground check has moved any pole, write the new heights into the instanced poles
function refreshTelegraph() { if (!TELE.mesh) return; const d = new T.Object3D(); TELE.poles.forEach((p, i) => { d.position.set(p.x, p.y, p.z); d.rotation.set(0, p.yaw, 0); d.updateMatrix(); TELE.mesh.setMatrixAt(i, d.matrix); }); TELE.mesh.instanceMatrix.needsUpdate = true; }

// ---------------- hideouts ----------------
function tent(x, z, rot, y0, p) { const m = new T.Mesh(new T.ConeGeometry(3, 3.2, 4), mat(rpick(['#d8c8a8', '#c9b48a', '#b9a27a']))); m.position.set(x, 0, z); m.rotation.y = rot + Math.PI / 4; m.castShadow = true; p.add(m); const y = groundObj('Tent', m, 2.2, 1.5, 0.1); addCol({ t: 'c', x, z, r: 2.1, cov: true, hy: y + 2.4 }); }
function crates(x, z, y0, p) { const g = new T.Group(); g.position.set(x, 0, z); p.add(g); const y = groundObj('Crates', g, 0.85); bx(1.2, 1.2, 1.2, '#a87b45', 0, 0.6, 0, g); const two = rnd() < 0.6; if (two) bx(1.1, 1.1, 1.1, '#9a6d3a', 0.3, 1.75, -0.1, g); addCol({ t: 'c', x, z, r: 0.95, cov: true, hy: y + (two ? 2.3 : 1.2) }); }
function campfire(x, z, y0, p) {
  const y = groundProp('Campfire', x, z, 1.3, 0.05);
  for (let i = 0; i < 3; i++) { const l = bx(0.25, 0.25, 1.6, '#3a2416', x, y + 0.15, z, p); l.rotation.y = i * 1.05; }
  const f = new T.Mesh(new T.ConeGeometry(0.55, 1.4, 6), FIRE_M[0]); f.position.set(x, y + 0.75, z); p.add(f);
  const f2 = new T.Mesh(new T.ConeGeometry(0.3, 0.9, 5), FIRE_M[1]); f2.position.set(x, y + 0.6, z); p.add(f2);
  FIRES.push({ f, f2, x, y, z }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; bx(0.4, 0.3, 0.4, '#6d6258', x + Math.cos(a) * 1.1, y + 0.15, z + Math.sin(a) * 1.1, p); }
}
const MESA_PARTS = [];
function mesa(x, z, r, h) {
  const y = groundY(x, z, r * 0.95) - 1.5, cols = ['#b4532c', '#c8693a', '#a6462a', '#d07c48'], ry = rnd() * 6; let yy = 0;
  [[1, 0.46], [0.9, 0.3], [0.8, 0.24]].forEach(([s, f], i) => { const hh = h * f; MESA_PARTS.push([cgeo(r * (s - 0.05), r * s, hh, 9), cols[(i + (rnd() * 4 | 0)) % 4], M4(x, y + yy + hh / 2, z, ry)]); yy += hh; });
  addCol({ t: 'c', x, z, r: r * 0.98, hy: y + yy }); MESAS.push({ x, z, r });
}
function buildHideouts() {
  HIDE.forEach((o, i) => {
    const g = new T.Group(); scene.add(g); o.g = g; LODG.push({ g, x: o.x, z: o.z, r: 1100 }); const y = o.h; o.spots = [];
    const ring = (n, r0, r1) => { for (let k = 0; k < n; k++) { const a = k / n * 6.28 + rr(-0.3, 0.3), d = rr(r0, r1); o.spots.push({ x: o.x + Math.cos(a) * d, z: o.z + Math.sin(a) * d }); } };
    if (o.ty === 'camp') {
      if (i === 0) { mesa(o.x - 66, o.z + 5, 34, 55); mesa(o.x + 66, o.z - 6, 36, 62); }
      else if (i === 1) mesa(o.x + 20, o.z - 70, 40, 70);
      else { mesa(o.x - 70, o.z + 30, 32, 50); mesa(o.x + 60, o.z + 50, 28, 44); }
      for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + rr(0, 1), d = rr(12, 18); tent(o.x + Math.cos(a) * d, o.z + Math.sin(a) * d, rr(0, 6), y, g); }
      campfire(o.x + 2, o.z + 3, y, g);
      for (let k = 0; k < 6; k++) { const a = rr(0, 6.28), d = rr(6, 24); crates(o.x + Math.cos(a) * d, o.z + Math.sin(a) * d, y, g); }
      wagon(o.x - 8, o.z - 9, rr(0, 6), y, g); ring(12, 6, 26);
    } else if (o.ty === 'mine') {
      const a0 = rr(0, 6.28), mr = 44, mx = o.x + Math.cos(a0) * 62, mz = o.z + Math.sin(a0) * 62; mesa(mx, mz, mr, 60);
      const ex = mx - Math.cos(a0) * (mr - 1.5), ez = mz - Math.sin(a0) * (mr - 1.5), fr = new T.Group(); fr.position.set(ex, 0, ez); fr.rotation.y = Math.atan2(-Math.cos(a0), -Math.sin(a0)); g.add(fr); groundObj(o.n + ' mouth', fr, 2.6, 0, 0.3);
      bx(4.6, 4.4, 1, '#121010', 0, 2.2, 0, fr); bx(0.5, 4.8, 0.5, '#5a3b22', -2.4, 2.4, 0.5, fr); bx(0.5, 4.8, 0.5, '#5a3b22', 2.4, 2.4, 0.5, fr); bx(5.6, 0.6, 0.6, '#5a3b22', 0, 4.9, 0.5, fr);
      const s = signMesh(o.n.toUpperCase(), 4.6, 0.8, { size: 48 }); s.position.set(0, 5.8, 0.85); fr.add(s);
      // ore carts on a short rail spur from the entrance
      for (let k = 0; k < 3; k++) { const t2 = 4 + k * 5, cx = ex - Math.cos(a0) * t2, cz = ez - Math.sin(a0) * t2; const c = new T.Group(); c.position.set(cx, 0, cz); c.rotation.y = fr.rotation.y; g.add(c); groundObj('Ore cart', c, 1.1); bx(1.4, 0.9, 1.8, '#4a4038', 0, 0.75, 0, c); bx(1.2, 0.3, 1.6, '#6a6058', 0, 1.25, 0, c); addCol({ t: 'c', x: cx, z: cz, r: 1.1, cov: true, hy: c.position.y + 1.3 }); }
      const sx0 = o.x + Math.cos(a0 + 1.9) * 16, sz0 = o.z + Math.sin(a0 + 1.9) * 16, shy = groundPad(o.n + ' shack', sx0, sz0, 3.8, 2.8, a0, levelY(sx0, sz0, 3.5, 2.5, a0), 6);
      const sh = new T.Group(); sh.position.set(sx0, shy, sz0); sh.rotation.y = a0; g.add(sh); bx(7.4, 1.2, 5.4, STONE, 0, -0.45, 0, sh);
      bx(7, 3.4, 5, '#6e5240', 0, 1.7, 0, sh); bx(7.6, 0.3, 5.8, '#3d2a1c', 0, 3.5, 0, sh); addCol({ t: 'c', x: sh.position.x, z: sh.position.z, r: 3.6, hy: y + 3.6 });
      campfire(o.x, o.z, y, g); for (let k = 0; k < 7; k++) { const a = rr(0, 6.28), d = rr(7, 22); crates(o.x + Math.cos(a) * d, o.z + Math.sin(a) * d, y, g); }
      tent(o.x + Math.cos(a0 - 1.8) * 14, o.z + Math.sin(a0 - 1.8) * 14, rr(0, 6), y, g); ring(12, 6, 24);
    } else {
      // fort: log palisade with a gate, corner towers, tents in the yard
      const S = 30, logs = new T.InstancedMesh(cgeo(0.32, 0.36, 5.2, 6), mat('#6a4a2e'), 420), d = new T.Object3D(); let n = 0;
      const wall = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), k = Math.ceil(L / 0.62); for (let j = 0; j <= k; j++) { const x = lerp(x0, x1, j / k), z = lerp(z0, z1, j / k); d.position.set(x, hAt(x, z) + 2.3 + rr(-0.2, 0.2), z); d.rotation.set(0, rr(0, 3), 0); d.updateMatrix(); logs.setMatrixAt(n++, d.matrix); } boxCol(Math.min(x0, x1) - 0.4, Math.min(z0, z1) - 0.4, Math.max(x0, x1) + 0.4, Math.max(z0, z1) + 0.4, y + 4.8); };
      wall(o.x - S, o.z - S, o.x + S, o.z - S); wall(o.x - S, o.z - S, o.x - S, o.z + S); wall(o.x + S, o.z - S, o.x + S, o.z + S);
      wall(o.x - S, o.z + S, o.x - 5, o.z + S); wall(o.x + 5, o.z + S, o.x + S, o.z + S);
      logs.count = n; logs.castShadow = logs.receiveShadow = true; g.add(logs);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const tw = new T.Group(); tw.position.set(o.x + sx * (S - 2), 0, o.z + sz * (S - 2)); g.add(tw); groundObj(o.n + ' tower', tw, 2); for (const [a, b] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) bx(0.3, 7, 0.3, '#4a2e1c', a, 3.5, b, tw); bx(3.6, 0.3, 3.6, '#5a3b22', 0, 6.4, 0, tw); bx(3.6, 1, 0.2, '#5a3b22', 0, 7, 1.7, tw); bx(3.6, 1, 0.2, '#5a3b22', 0, 7, -1.7, tw); const rf = new T.Mesh(new T.ConeGeometry(2.8, 1.6, 4), mat('#3d2a1c')); rf.position.y = 9; rf.rotation.y = Math.PI / 4; tw.add(rf); addCol({ t: 'c', x: tw.position.x, z: tw.position.z, r: 1.8 }); }
      const gs = signMesh(o.n.toUpperCase(), 6, 1, { size: 50, double: true }); gs.position.set(o.x, y + 5.6, o.z + S + 0.6); g.add(gs);
      for (let k = 0; k < 4; k++) tent(o.x + rr(-18, 18), o.z + rr(-18, 4), rr(0, 6), y, g);
      campfire(o.x, o.z + 6, y, g); for (let k = 0; k < 8; k++) crates(o.x + rr(-24, 24), o.z + rr(-24, 22), y, g);
      wagon(o.x + 14, o.z + 14, 0.6, y, g);
      for (let k = 0; k < 12; k++) o.spots.push({ x: o.x + rr(-24, 24), z: o.z + rr(-24, 22) });
    }
  });
}

// ---------------- landmarks between the towns ----------------
// Ranches, small farms, windmills, abandoned homesteads, a ghost town with its graveyard, a hermit's cabin and broken-down wagons.
// Each landmark's boards and beams are merged into one mesh (one draw call) and hidden when far away.
const LANDMARKS = [], WINDMILLS = [], CROPS = [];
const ROADPTS = ROADS.flat();
const distRoad = (x, z) => { let m = 1e18; for (const p of ROADPTS) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
const distTrack = (x, z) => { let m = 1e18; for (let i = 0; i < TN; i += 2) { const p = TP[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
function spotOK(x, z, r, o = {}) {
  if (Math.abs(x) > 1290 - r || Math.abs(z) > 1290 - r) return false;
  for (const t of TOWNS) if (Math.hypot(x - t.x, z - t.z) < (o.town || 270) + r) return false;
  for (const h of HIDE) if (Math.hypot(x - h.x, z - h.z) < 190 + r) return false;
  for (const l of LANDMARKS) if (Math.hypot(x - l.x, z - l.z) < l.r + r + 60) return false;
  for (const m of MESAS) if (Math.hypot(x - m.x, z - m.z) < m.r + r + 20) return false;
  if (fAt(FR, x, z) < 24 || distTrack(x, z) < r + 30) return false;
  const dr = distRoad(x, z); if (dr < (o.road ? o.road[0] : r + 14) || dr > (o.road ? o.road[1] : 1e9)) return false;
  let mn = 1e9, mx = -1e9; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; for (const f of [0.5, 1]) { const h = hAt(x + Math.cos(a) * r * f, z + Math.sin(a) * r * f); mn = Math.min(mn, h); mx = Math.max(mx, h); } }
  return mx - mn < (o.slope || 7);
}
function findSpot(r, o = {}) {
  for (let i = 0; i < 3000; i++) {
    const x = o.near ? o.near.x + rr(-o.near.r, o.near.r) : rr(-1290, 1290), z = o.near ? o.near.z + rr(-o.near.r, o.near.r) : rr(-1290, 1290);
    if (spotOK(x, z, r, o)) return { x, z };
  }
  return null;
}
// turn a landmark (in quarter turns) so its front faces the nearest road
function faceRoad(x, z) { let b = ROADPTS[0], bd = 1e18; for (const p of ROADPTS) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = p; } } return Math.round(Math.atan2(b.x - x, b.z - z) / (Math.PI / 2)) * (Math.PI / 2); }
function Parts() {
  const p = [];
  return { p,
    box: (w, h, d, c, x, y, z, ry = 0, rx = 0, rz = 0) => p.push([bgeo(w, h, d), c, M4(x, y, z, ry, 1, 1, 1, rx, rz)]),
    cyl: (a, b, h, sg, c, x, y, z, ry = 0, rx = 0, rz = 0) => p.push([cgeo(a, b, h, sg), c, M4(x, y, z, ry, 1, 1, 1, rx, rz)]),
    geo: (g, c, m) => p.push([g, c, m]),
    done(g) { if (!p.length) return null; const m = new T.Mesh(mergeGeos(p), VCOL); m.castShadow = m.receiveShadow = true; g.add(m); p.length = 0; return m; } };
}
// a solid triangular roof: ridge along x, w wide, d deep, hh tall
function prismGeo(w, d, hh) {
  const k = 'pr' + w + ',' + d + ',' + hh; if (GC[k]) return GC[k];
  const A = [-w / 2, 0, -d / 2], B = [-w / 2, 0, d / 2], C = [-w / 2, hh, 0], D = [w / 2, 0, -d / 2], E = [w / 2, 0, d / 2], F = [w / 2, hh, 0];
  const v = [A, B, C, D, F, E, B, E, F, B, F, C, A, C, F, A, F, D].flat(), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return (GC[k] = g);
}
function lmStart(n, k, x, z, r, ang, label = true) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ang; scene.add(g); LODG.push({ g, x, z, r: 950 });
  const c = Math.cos(ang), s = Math.sin(ang), lp = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const L = { n, k, x, z, r, ang, g, lp, label, P: Parts(), hy: (lx, lz) => { const [wx, wz] = lp(lx, lz); return hAt(wx, wz); }, gy: (lx, lz, rad) => { const [wx, wz] = lp(lx, lz); return groundY(wx, wz, rad); } };
  LANDMARKS.push(L); return L;
}
// a box collider given in the landmark's own frame
function lmCol(L, lx, lz, hw, hd, hy) { const pts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => L.lp(lx + a * hw, lz + b * hd)); boxCol(Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1])), hy); }
// a building in the landmark's frame, turned a2 more; o: porch, chimney, roof colour, ruin, barn, logs, sign
function lmBuilding(L, n, lx, lz, a2, w, d, h, col, o = {}) {
  const ang = L.ang + a2, extra = o.porch ? 3 : 1, [wx, wz] = L.lp(lx, lz), cx = wx + Math.sin(ang) * extra / 2, cz = wz + Math.cos(ang) * extra / 2;
  const y = groundPad(n, cx, cz, w / 2 + 0.6, d / 2 + extra / 2 + 0.2, ang, levelY(cx, cz, w / 2, d / 2 + extra / 2, ang), 8);
  const g = new T.Group(); g.position.set(lx, y, lz); g.rotation.y = a2; L.g.add(g); const P = Parts(), rc = o.roof || '#4a3020';
  P.box(w + 0.4, 1.3, d + 0.4, STONE, 0, -0.5, 0);
  // what kind of room is inside
  const ty = o.ruin ? 'ruin' : o.faded ? 'ghost' : o.barn ? 'barn' : o.logs ? 'cabin' : /shed/.test(n) ? 'shed' : 'house';
  const door = o.barn ? { x: 0, w: 3.4, h: 3.6 } : { x: -w / 4, w: 1.4, h: 2.3 };
  if (o.logs) {
    // log walls, cut around the doorway
    const dl = door.x - door.w / 2, dr = door.x + door.w / 2;
    for (let i = 0; i < Math.round(h / 0.42); i++) {
      const yy = 0.25 + i * 0.42, c1 = i % 2 ? '#6a4a30' : '#5e4128', c2 = i % 2 ? '#5e4128' : '#6a4a30';
      if (yy > door.h) P.cyl(0.22, 0.22, w + 0.6, 6, c1, 0, yy, d / 2, 0, 0, Math.PI / 2);
      else { P.cyl(0.22, 0.22, dl + w / 2 + 0.3, 6, c1, (dl - w / 2 - 0.3) / 2, yy, d / 2, 0, 0, Math.PI / 2); P.cyl(0.22, 0.22, w / 2 + 0.3 - dr, 6, c1, (dr + w / 2 + 0.3) / 2, yy, d / 2, 0, 0, Math.PI / 2); }
      P.cyl(0.22, 0.22, w + 0.6, 6, c1, 0, yy, -d / 2, 0, 0, Math.PI / 2); P.cyl(0.22, 0.22, d + 0.6, 6, c2, w / 2, yy + 0.21, 0, 0, Math.PI / 2); P.cyl(0.22, 0.22, d + 0.6, 6, c2, -w / 2, yy + 0.21, 0, 0, Math.PI / 2);
    }
  } else if (o.ruin) {
    // what's left: two whole walls, a broken one, no roof, a fallen roof panel
    P.box(w, h, 0.25, col, 0, h / 2, -d / 2); P.box(0.25, h * 0.8, d, col, -w / 2, h * 0.4, 0); P.box(0.25, h * 0.45, d * 0.6, col, w / 2, h * 0.22, -d * 0.2);
    P.box(w * 0.45, h * 0.7, 0.25, col, -w * 0.27, h * 0.35, d / 2); P.box(w + 0.6, 0.2, d * 0.6, rc, w * 0.1, 0.6, d * 0.05, 0.3, 0.25, 0.1);
    for (let i = 0; i < 6; i++) P.box(rr(1, 2.6), 0.12, 0.25, '#5a4632', rr(-w / 2, w / 2), 0.1, rr(-d / 2, d / 2), rr(0, 3));
  }
  if (!o.ruin) {
    if (o.front) { P.box(w + 0.3, 2.2, 0.3, col, 0, h + 1.1, d / 2 - 0.1); P.box(w, 0.6, d, rc, 0, h + 0.3, 0); }
    else P.geo(prismGeo(w + 0.7, d + 0.7, o.barn ? d * 0.55 : d * 0.38), rc, M4(0, h, 0));
    if (o.barn) { P.box(0.14, 3.6, 1.7, '#5a2a1e', -1.7, 1.8, d / 2 + 0.85); P.box(0.14, 3.6, 1.7, '#5a2a1e', 1.7, 1.8, d / 2 + 0.85); P.box(1.8, 1.2, 0.1, '#2a1a10', 0, h + d * 0.18, d / 2 + 0.36); }
    if (!o.barn) for (const wx2 of o.front ? [-w / 4 - 0.3, w / 4 + 0.3] : [w / 4]) bx(1.1, 1.1, 0.1, o.dark ? '#141110' : WIN_M, wx2, 1.7, d / 2 + 0.06, g);
    if (o.chimney) P.box(0.8, h + 2.2, 0.8, STONE, w / 2 - 0.7, (h + 2.2) / 2, -d / 4);
    if (o.porch) { P.box(w, 0.22, 2.8, '#6b4a2e', 0, 0.11, d / 2 + 1.4); P.box(w + 0.4, 0.15, 3.1, rc, 0, 2.9, d / 2 + 1.5, 0, -0.12); for (const px of [-w / 2 + 0.3, w / 2 - 0.3]) P.box(0.18, 2.8, 0.18, '#5a3b22', px, 1.4, d / 2 + 2.7); }
    else if (!o.barn) P.box(1.6, 0.2, 0.7, STONE, door.x, 0.1, d / 2 + 0.4);
  }
  if (o.sign) { const sm = signMesh(o.sign, Math.min(w * 0.8, 9), 1.1, o.faded ? { bg: '#5d4a38', fg: '#bba98c', border: '#7a6650', size: 58 } : { size: 60 }); sm.position.set(0, o.front ? h + 1.1 : h - 0.7, d / 2 + 0.08); g.add(sm); }
  P.done(g);
  // the room: a shell of walls (log cabins keep their logs outside it), or for a ruin just what's lying around inside
  const I = makeInterior({ ty, n: o.sign ? o.sign : n, t: -1, x: wx, z: wz, y, ang, w: o.logs ? w - 0.25 : w, d: o.logs ? d - 0.25 : d, h: o.logs ? h - 0.1 : h, col: o.logs ? '#5e4128' : col, g, doors: [door], wins: o.barn ? [] : (o.front ? [-w / 4 - 0.3, w / 4 + 0.3] : [w / 4]).map(x => ({ x, y: 1.7 })), side: !o.barn && !o.logs && !o.faded,
    inCol: o.faded ? '#6a5e50' : o.barn ? '#6a3a2a' : o.logs ? '#6a4a30' : '#8a6a4a', floorCol: o.barn ? '#8a7a52' : '#6a4a30', noShell: !!o.ruin, noRoof: !o.front, fl: o.ruin ? 0.02 : 0.2 });
  furnish(I);
  if (o.ruin) lmCol(L, lx, lz - (Math.abs(Math.sin(a2)) > 0.5 ? 0 : d / 2), Math.abs(Math.sin(a2)) > 0.5 ? 0.3 : w / 2, Math.abs(Math.sin(a2)) > 0.5 ? w / 2 : 0.3, y + h);
  return { g, y };
}
// one straight run of fence in the landmark's frame; posts follow the ground
function lmFence(L, ax, az, bx2, bz, o = {}) {
  const len = Math.hypot(bx2 - ax, bz - az), n = Math.max(1, Math.round(len / 2.4)), yaw = Math.atan2(bx2 - ax, bz - az), P = L.P, hgt = o.low ? 0.9 : 1.4;
  let prev = null;
  for (let k = 0; k <= n; k++) {
    const lx = lerp(ax, bx2, k / n), lz = lerp(az, bz, k / n), y = L.hy(lx, lz) - 0.25;
    if (!(o.broken && rnd() < 0.25)) P.box(0.16, hgt + 0.25, 0.16, o.col || '#6a5038', lx, y + (hgt + 0.25) / 2, lz, 0, o.broken ? rr(-0.2, 0.2) : 0, o.broken ? rr(-0.2, 0.2) : 0);
    if (prev && !(o.broken && rnd() < 0.4)) { const mx = (prev[0] + lx) / 2, mz = (prev[1] + lz) / 2, my = (prev[2] + y) / 2, sl = Math.hypot(lx - prev[0], lz - prev[1]), pitch = Math.atan2(y - prev[2], sl); for (const hh of o.low ? [0.7] : [0.6, 1.2]) P.box(0.07, 0.12, sl + 0.1, o.col || '#7a5a40', mx, my + 0.25 + hh, mz, yaw, -pitch); }
    prev = [lx, lz, y];
  }
  if (o.col !== false && !o.nocol) { const hy = L.hy((ax + bx2) / 2, (az + bz) / 2) + hgt; lmCol(L, (ax + bx2) / 2, (az + bz) / 2, Math.max(0.15, Math.abs(bx2 - ax) / 2), Math.max(0.15, Math.abs(bz - az) / 2), hy); }
}
// a rectangle of fence with a gap for a gate in the front side
function lmFenceRect(L, cx, cz, hw, hd, gate = 4, o = {}) {
  lmFence(L, cx - hw, cz - hd, cx + hw, cz - hd, o); lmFence(L, cx - hw, cz - hd, cx - hw, cz + hd, o); lmFence(L, cx + hw, cz - hd, cx + hw, cz + hd, o);
  lmFence(L, cx - hw, cz + hd, cx - gate / 2, cz + hd, o); lmFence(L, cx + gate / 2, cz + hd, cx + hw, cz + hd, o);
}
function lmWindmill(L, lx, lz, hgt = 10) {
  const y = L.gy(lx, lz, 1.6) - 0.2, P = L.P, tilt = Math.atan(1.0 / hgt);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { P.box(0.16, hgt + 0.3, 0.16, '#6a5a48', lx + sx * 0.85, y + hgt / 2, lz + sz * 0.85, 0, -sz * tilt, sx * tilt); P.box(0.5, 0.4, 0.5, STONE, lx + sx * 1.35, y + 0.1, lz + sz * 1.35); }
  for (const f of [0.3, 0.6]) { const s = 1.35 - f * 1.0; P.box(s * 2, 0.1, 0.1, '#6a5a48', lx, y + hgt * f, lz + s); P.box(s * 2, 0.1, 0.1, '#6a5a48', lx, y + hgt * f, lz - s); P.box(0.1, 0.1, s * 2, '#6a5a48', lx + s, y + hgt * f, lz); P.box(0.1, 0.1, s * 2, '#6a5a48', lx - s, y + hgt * f, lz); }
  P.box(1.2, 0.15, 1.2, '#5a4a38', lx, y + hgt, lz); P.box(0.12, 0.12, 1.6, '#555', lx, y + hgt + 0.6, lz + 0.2); P.box(0.06, 1.1, 2.2, '#9a9a96', lx, y + hgt + 0.7, lz - 1.5);
  P.cyl(1.5, 1.5, 1.4, 12, '#6a5a48', lx + 3.2, y + 0.7, lz + 0.5); P.box(3, 0.6, 0.8, '#6a4a2e', lx + 3.2, y + 0.3, lz + 2.6); P.box(2.8, 0.08, 0.6, '#4a7a8a', lx + 3.2, y + 0.62, lz + 2.6);
  const blades = []; for (let i = 0; i < 12; i++) blades.push([bgeo(0.36, 1.7, 0.04), '#b9b2a4', M4(Math.sin(i / 12 * 6.283) * 1.25, Math.cos(i / 12 * 6.283) * 1.25, 0, 0, 1, 1, 1, 0, -i / 12 * 6.283)]);
  blades.push([cgeo(0.22, 0.22, 0.3, 8), '#555', M4(0, 0, 0, 0, 1, 1, 1, Math.PI / 2)]);
  const rot = new T.Mesh(mergeGeos(blades), VCOL); rot.position.set(lx, y + hgt + 0.6, lz + 1.05); rot.castShadow = true; L.g.add(rot); WINDMILLS.push({ m: rot, s: rr(1.2, 2.2), x: L.x, z: L.z });
  const [wx, wz] = L.lp(lx, lz); addCol({ t: 'c', x: wx, z: wz, r: 1.3, hy: y + hgt }); const [tx, tz] = L.lp(lx + 3.2, lz + 0.5); addCol({ t: 'c', x: tx, z: tz, r: 1.5, cov: true, hy: y + 1.4 });
  GROUND.push({ k: 'prop', n: 'Windmill', x: wx, z: wz, r: 1.6, sink: 0.2, y });
}
function lmGraveyard(L, cx, cz, hw, hd, n) {
  lmFenceRect(L, cx, cz, hw, hd, 2, { low: true, col: '#cfc6b4', broken: L.k === 'ghost' });
  const P = L.P;
  for (let i = 0; i < n; i++) {
    const lx = cx - hw + 1.6 + (i % 5) * ((hw * 2 - 3.2) / 4), lz = cz - hd + 1.6 + Math.floor(i / 5) * 2.8, y = L.hy(lx, lz), lean = rr(-0.18, 0.18);
    if (rnd() < 0.55) { P.box(0.14, 1.3, 0.14, '#6a5038', lx, y + 0.5, lz, 0, 0, lean); P.box(0.7, 0.12, 0.12, '#6a5038', lx, y + 0.85, lz, 0, 0, lean); }
    else P.box(0.6, 0.8, 0.18, rpick(['#8a8478', '#9a9488', '#7a7468']), lx, y + 0.3, lz, rr(-0.1, 0.1), lean * 0.5);
    P.box(0.8, 0.18, 1.6, '#7a5a40', lx, y + 0.02, lz - 1);
  }
}
// a small field of crops in rows, fenced
function lmField(L, cx, cz, hw, hd, col) {
  const list = []; for (let x = cx - hw + 1; x <= cx + hw - 1; x += 1.6) for (let z = cz - hd + 1; z <= cz + hd - 1; z += 1.1) { const [wx, wz] = L.lp(x + rr(-0.15, 0.15), z); list.push([wx, hAt(wx, wz), wz, rr(0.8, 1.2)]); }
  const m = new T.InstancedMesh(cgeo(0.28, 0.05, 1, 5), mat(col), list.length), d = new T.Object3D();
  list.forEach(([x, y, z, s], i) => { d.position.set(x, y + 0.45 * s, z); d.scale.set(1, s, 1); d.rotation.set(0, rr(0, 6), 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.castShadow = true; scene.add(m); LODG.push({ g: m, x: L.x, z: L.z, r: 700 });
  lmFenceRect(L, cx, cz, hw + 0.8, hd + 0.8, 3);
  CROPS.push({ L, cx, cz, hw, hd });
}
function lmScarecrow(L, lx, lz) { const y = L.hy(lx, lz), P = L.P; P.box(0.14, 2.6, 0.14, '#5a4632', lx, y + 1.1, lz); P.box(1.6, 0.12, 0.12, '#5a4632', lx, y + 1.9, lz); P.box(0.6, 0.8, 0.3, '#7a4a3a', lx, y + 1.75, lz); P.box(0.34, 0.34, 0.34, '#c9b48a', lx, y + 2.35, lz); P.cyl(0.42, 0.42, 0.05, 10, '#8a7a50', lx, y + 2.56, lz); P.cyl(0.16, 0.22, 0.25, 8, '#8a7a50', lx, y + 2.7, lz); }
function lmHay(L, lx, lz) { const y = L.gy(lx, lz, 0.8), P = L.P; P.cyl(0.75, 0.75, 1.2, 10, '#c9a85a', lx, y + 0.7, lz, 0, Math.PI / 2); }
// a sign over the way in; across: the road runs along the landmark's x instead of its z
function lmArch(L, lx, lz, txt, across = false) {
  const y = L.gy(lx, lz, 3), P = L.P, ox = across ? 0 : 3, oz = across ? 3 : 0;
  P.box(0.3, 4.6, 0.3, '#4a2e1c', lx - ox, y + 2.3, lz - oz); P.box(0.3, 4.6, 0.3, '#4a2e1c', lx + ox, y + 2.3, lz + oz); P.box(across ? 0.3 : 6.8, 0.3, across ? 6.8 : 0.3, '#4a2e1c', lx, y + 4.5, lz);
  const s = signMesh(txt, 4.8, 0.9, { size: 52, double: true }); s.position.set(lx, y + 3.8, lz); if (across) s.rotation.y = Math.PI / 2; L.g.add(s);
}
function lmDeadTree(L, lx, lz) { const y = L.hy(lx, lz) - 0.1, P = L.P; P.cyl(0.12, 0.26, 4, 6, '#8a7a66', lx, y + 2, lz); P.cyl(0.05, 0.1, 1.8, 5, '#8a7a66', lx + 0.55, y + 3.2, lz, 0, 0, -0.9); P.cyl(0.05, 0.1, 1.8, 5, '#8a7a66', lx - 0.5, y + 2.6, lz + 0.2, 0, 0.3, 0.9); }
const RANCH_NAMES = ['Bar T Ranch', 'Hollis Ranch', 'Double R Ranch'], FARM_NAMES = ['Miller Farm', 'Ortega Farm'];
function buildLandmarks() {
  // ranches: house with a porch, red barn, a corral with a gate, a windmill and a sign over the drive
  RANCH_NAMES.forEach((nm, i) => {
    const s = findSpot(42, { road: [50, 240], slope: 9 }); if (!s) return; const L = lmStart(nm, 'ranch', s.x, s.z, 42, faceRoad(s.x, s.z));
    lmBuilding(L, nm + ' house', -10, 4, 0, 10, 8, 3.6, rpick(['#8a6a4a', '#9c7a52', '#7a6a58']), { porch: true, chimney: true });
    lmBuilding(L, nm + ' barn', 12, -4, 0, 11, 13, 5, '#8a3a2a', { barn: true, roof: '#4a2a22' });
    lmFenceRect(L, 2, -28, 13, 9, 4); L.corral = { lx: 2, lz: -28, hw: 12, hd: 8 };
    lmWindmill(L, -22, -14, 10); lmArch(L, 0, 30, nm.toUpperCase()); lmHay(L, 20, 6); lmHay(L, 21.6, 7.4); lmHay(L, 19, 8.2);
    lmDone(L);
  });
  // small farms: farmhouse, a fenced field, a scarecrow, a shed
  FARM_NAMES.forEach((nm, i) => {
    const s = findSpot(36, { road: [45, 220], slope: 7 }); if (!s) return; const L = lmStart(nm, 'farm', s.x, s.z, 36, faceRoad(s.x, s.z));
    lmBuilding(L, nm + ' house', -14, 10, 0, 8, 7, 3.4, rpick(['#a08060', '#8a7a62']), { porch: true, chimney: true });
    lmBuilding(L, nm + ' shed', -15, -6, Math.PI / 2, 5, 4, 2.8, '#7a5a3e');
    lmField(L, 10, 0, 12, 14, i ? '#b9a24a' : '#6f8a3a'); lmScarecrow(L, 10, 2);
    lmDone(L);
  });
  // windmills by the road with a water trough
  for (let i = 0; i < 2; i++) { const s = findSpot(8, { road: [16, 40], slope: 5 }); if (!s) continue; const L = lmStart('Windmill', 'mill', s.x, s.z, 8, faceRoad(s.x, s.z), false); lmWindmill(L, 0, 0, 9); lmDone(L); }
  // abandoned homesteads: a roofless house, a broken fence, a dead tree
  for (let i = 0; i < 2; i++) {
    const s = findSpot(18, { road: [30, 400], slope: 6 }); if (!s) continue; const L = lmStart('Abandoned homestead', 'ruin', s.x, s.z, 18, faceRoad(s.x, s.z));
    lmBuilding(L, 'Abandoned homestead', 0, 0, 0, 8, 6, 3.2, '#6e5e4e', { ruin: true });
    lmFence(L, -12, 9, 4, 9, { broken: true, nocol: true }); lmFence(L, -12, 9, -12, -8, { broken: true, nocol: true }); lmDeadTree(L, 9, 6); lmDone(L);
  }
  // the ghost town of Dustwater: two rows of dead storefronts, its graveyard on the hill
  {
    const s = findSpot(62, { road: [70, 500], slope: 9 });
    if (s) {
      const L = lmStart('Dustwater (ghost town)', 'ghost', s.x, s.z, 62, faceRoad(s.x, s.z));
      const fronts = [['SALOON', 13, 7, '#6a5644'], ['HOTEL', 12, 8, '#5e5448'], ['DRY GOODS', 10, 6, '#7a6650'], ['ASSAY', 9, 6, '#665a4e'], ['BANK', 11, 7, '#7a7062'], ['JAIL', 9, 5.5, '#5a5048']];
      fronts.forEach(([sg, w, h, c], k) => { const side = k % 2 ? 1 : -1, lx = -26 + Math.floor(k / 2) * 20, lz = -side * 15; lmBuilding(L, 'Dustwater ' + sg.toLowerCase(), lx, lz, side > 0 ? 0 : Math.PI, w, 10, h, c, { front: true, sign: sg, faded: true, dark: true, roof: '#3a3028', ...(k === 3 ? { ruin: true } : {}) }); });
      lmArch(L, -44, 0, 'DUSTWATER · POP. 0', true); lmGraveyard(L, 42, -4, 8, 6, 12); lmDeadTree(L, 34, 12); lmDone(L);
    }
  }
  // Boot Hill outside Tumbleweed Flats, by its chapel
  { const t = TOWNS[2], s = findSpot(10, { near: { x: t.x, z: t.z, r: 190 }, town: 120, road: [20, 200], slope: 4 }); if (s) { const L = lmStart('Boot Hill', 'grave', s.x, s.z, 10, faceRoad(s.x, s.z)); lmGraveyard(L, 0, 0, 7, 5, 10); lmDone(L); } }
  // a hermit's log cabin up on high ground
  {
    let best = null; for (let i = 0; i < 400; i++) { const s = findSpot(14, { slope: 5, road: [120, 1e9] }); if (s && (!best || hAt(s.x, s.z) > hAt(best.x, best.z))) best = s; if (i > 40 && best) break; }
    if (best) { const L = lmStart("Hermit's Cabin", 'cabin', best.x, best.z, 14, faceRoad(best.x, best.z)); lmBuilding(L, "Hermit's cabin", 0, 0, 0, 6.5, 5.5, 3, '#5e4128', { logs: true, chimney: true, roof: '#3a2a1c' }); const P = L.P, y = L.hy(5, 2); for (let k = 0; k < 6; k++) P.cyl(0.18, 0.18, 1.4, 6, '#6a4a30', 5, y + 0.2 + Math.floor(k / 3) * 0.34, 1 + (k % 3) * 0.38, 0, Math.PI / 2); lmDeadTree(L, -7, -4); lmDone(L); }
  }
  // broken-down wagons with spilled cargo, just off the road
  for (let i = 0; i < 3; i++) {
    const s = findSpot(5, { road: [10, 22], slope: 3, town: 320 }); if (!s) continue; const L = lmStart('Broken wagon', 'wagon', s.x, s.z, 5, 0, false);
    wagon(s.x, s.z, rr(0, 6.28), 0, scene, true); for (let k = 0; k < 3; k++) { const a = rr(0, 6.28), cx = s.x + Math.cos(a) * rr(2.5, 4), cz = s.z + Math.sin(a) * rr(2.5, 4); crates(cx, cz, 0, scene); }
  }
}
function lmDone(L) { L.P.done(L.g); }
// keep scattered plants and rocks out of yards and fields
const inLandmark = (x, z) => LANDMARKS.some(l => Math.hypot(x - l.x, z - l.z) < l.r + 4);

// ---------------- scatter: cacti, rocks, scrub, dead trees (stored per cell, built when near) ----------------
const SCS = 384, NSC = WS / SCS;
const SCAT = Array.from({ length: NSC * NSC }, () => ({ c0: [], c1: [], rock: [], scrub: [], tree: [], barrel: [], pear: [], grass: [], green: [] }));
const scatCell = (x, z) => clamp(Math.floor((z + HALF) / SCS), 0, NSC - 1) * NSC + clamp(Math.floor((x + HALF) / SCS), 0, NSC - 1);
let CACT_G = null, TREE_G = null, BARREL_G = null, PEAR_G = null, GRASS_G = null, GREEN_G = null;
const ROCK_G = new T.DodecahedronGeometry(1, 0), SCRUB_G = new T.IcosahedronGeometry(1, 0), WHITE_M = mat('#ffffff');
function makeScatterGeos() {
  const C = '#5d7a3a', trunk = cgeo(0.3, 0.36, 1, 7), arm = cgeo(0.2, 0.2, 1, 6), up = cgeo(0.22, 0.2, 1, 6);
  const cact = arms => { const L = [[trunk, C, M4(0, 0.5, 0)]]; arms.forEach(([s, ay, l, uh]) => { L.push([arm, C, M4(s * (0.22 + l / 2), ay, 0, 0, 1, l, 1, 0, Math.PI / 2)]); L.push([up, C, M4(s * (0.22 + l), ay + uh / 2 - 0.1, 0, 0, 1, uh, 1)]); }); return mergeGeos(L); };
  // cactus height is 1 unit, instances scale y; arms are placed in unit space and stretched with it
  CACT_G = [cact([[1, 0.5, 0.18, 0.3], [-1, 0.38, 0.16, 0.26]]), cact([[1, 0.45, 0.17, 0.32]])];
  const W = '#8a7a66', tr = cgeo(0.12, 0.26, 4, 6), br = cgeo(0.05, 0.1, 1.8, 5);
  // barrel cactus (with a flower on top), prickly pear pads, grass tufts, and green scrub trees for the wetter ground
  BARREL_G = mergeGeos([[cgeo(0.42, 0.46, 0.8, 9), '#5f7d3c', M4(0, 0.4, 0)], [new T.SphereGeometry(0.42, 9, 4, 0, 6.283, 0, 1.2), '#5f7d3c', M4(0, 0.78, 0)], [cgeo(0.12, 0.05, 0.16, 6), '#e8b040', M4(0, 1.15, 0)]]);
  const pad = new T.SphereGeometry(0.34, 7, 5); PEAR_G = mergeGeos([[pad, '#6e8a46', M4(0, 0.32, 0, 0, 1, 1, 0.32)], [pad, '#6e8a46', M4(0.3, 0.7, 0.05, 0.4, 0.9, 0.9, 0.3, 0, -0.5)], [pad, '#7a9450', M4(-0.28, 0.66, -0.05, -0.3, 0.85, 0.85, 0.3, 0, 0.6)], [pad, '#6e8a46', M4(0.05, 1.0, 0, 0.2, 0.7, 0.7, 0.28)], [cgeo(0.05, 0.05, 0.08, 5), '#d04a6a', M4(0.05, 1.25, 0)]]);
  const blade = bgeo(0.05, 0.6, 0.02); GRASS_G = mergeGeos([0, 1, 2, 3, 4, 5].map(i => [blade, i % 2 ? '#b9a45a' : '#a8a050', M4(Math.cos(i) * 0.12, 0.26, Math.sin(i) * 0.12, i * 1.05, 1, 1, 1, Math.cos(i * 2) * 0.35, Math.sin(i * 2) * 0.35)]));
  const blob = new T.IcosahedronGeometry(1, 0); GREEN_G = mergeGeos([[cgeo(0.14, 0.22, 2.6, 6), '#6a5440', M4(0, 1.3, 0)], [blob, '#6a7f3e', M4(0, 3, 0, 0, 1.5, 1.1, 1.5)], [blob, '#5f7638', M4(0.8, 2.6, 0.3, 0, 1, 0.8, 1)], [blob, '#738a44', M4(-0.6, 2.8, -0.5, 0, 1.1, 0.8, 1.1)]]);
  TREE_G = mergeGeos([[tr, W, M4(0, 2, 0)], [br, W, M4(0.55, 3.2, 0, 0, 1, 1, 1, 0, -0.9)], [br, W, M4(-0.5, 2.6, 0.2, 0, 1, 1, 1, 0.3, 0.9)], [br, W, M4(0.1, 3.7, -0.5, 0, 1, 0.8, 1, -0.8, 0)], [br, W, M4(-0.3, 4.2, 0.3, 0, 1, 0.6, 1, 0.6, 0.5)]]);
}
function okScatter(x, z, town = 115) {
  for (const t of TOWNS) if (Math.hypot(x - t.x, z - t.z) < town) return false;
  if (fAt(FT, x, z) < 7 || fAt(FD, x, z) < 6 || inLandmark(x, z)) return false;
  for (const o of HIDE) if (Math.hypot(x - o.x, z - o.z) < (o.ty === 'fort' ? 44 : 28)) return false;
  return !blocked(x, z, 1);
}
function buildNature() {
  for (let i = 0, n = 0; i < 3000 && n < 95; i++) {
    const x = rr(-1400, 1400), z = rr(-1400, 1400), r = rr(16, 48), h = rr(24, 74);
    if (TOWNS.some(t => Math.hypot(x - t.x, z - t.z) < 240 + r)) continue; if (fAt(FT, x, z) < r + 30 || fAt(FD, x, z) < r + 24 || fAt(FR, x, z) < r + 16) continue;
    if (HIDE.some(o => Math.hypot(x - o.x, z - o.z) < r + 75)) continue; if (MESAS.some(m => Math.hypot(x - m.x, z - m.z) < r + m.r + 30)) continue; if (LANDMARKS.some(l => Math.hypot(x - l.x, z - l.z) < r + l.r + 40)) continue;
    mesa(x, z, r, h); n++;
  }
  const mm = new T.Mesh(mergeGeos(MESA_PARTS), VCOL); mm.castShadow = mm.receiveShadow = true; mm.frustumCulled = false; scene.add(mm);
  makeScatterGeos();
  for (let i = 0, n = 0; i < 9000 && n < 1150; i++) { const x = rr(-1440, 1440), z = rr(-1440, 1440); if (!okScatter(x, z, 100)) continue; if (fAt(FR, x, z) < 14) continue; const h = rr(2.4, 5.6), s = rr(0.85, 1.15), o = { x, y: 0, z, ry: rr(0, 6.28), sx: s, sy: h, sz: s }; o.y = groundProp('Cactus', x, z, 0.4 * s, 0.15, v => { o.y = v; }); SCAT[scatCell(x, z)][rnd() < 0.55 ? 'c0' : 'c1'].push(o); addCol({ t: 'c', x, z, r: 0.45, hy: hAt(x, z) + h }); n++; }
  for (let i = 0, n = 0; i < 12000 && n < 1650; i++) {
    const x = rr(-1500, 1500), z = rr(-1500, 1500); if (!okScatter(x, z)) continue; const s = rnd() < 0.15 ? rr(2, 4.6) : rr(0.4, 1.6), sx = s * rr(0.8, 1.4), sy = s * rr(0.6, 1), sz = s * rr(0.8, 1.4);
    // a rock's middle sits low enough that its underside reaches the lowest ground beneath it
    const gm = groundY(x, z, Math.min(sx, sz) * 0.8), y = Math.min(hAt(x, z) - s * 0.25, gm + sy * 0.75), ro = { x, y, z, rx: rr(0, 3), ry: rr(0, 6), rz: rr(0, 3), sx, sy, sz, c: rpick(['#a5684a', '#8f5a40', '#b98563', '#7d5845']) };
    GROUND.push({ k: 'prop', n: 'Rock', x, z, r: Math.min(sx, sz) * 0.8, sink: 0.1, y: y - sy * 0.85, fix: v => { ro.y = v + sy * 0.85; } });
    SCAT[scatCell(x, z)].rock.push(ro);
    if (s > 1.3) addCol({ t: 'c', x, z, r: s * 0.9, cov: true, hy: y + s * 0.85 }); else if (s > 0.6) addCol({ t: 'c', x, z, r: s * 0.75, hy: y + s * 0.8, nw: true }); n++;
  }
  for (let li = 0; li < RIVERS.length; li++) { const L = RIVERS[li]; for (let k = 0; k < 520; k++) { const p = L[rnd() * L.length | 0]; if (p.y < 0.3) continue; const x = p.x + rr(-12, 12), z = p.z + rr(-12, 12); if (!okScatter(x, z)) continue; const s = rr(0.25, 0.7); SCAT[scatCell(x, z)].rock.push({ x, y: hAt(x, z) - s * 0.2, z, rx: rr(0, 3), ry: rr(0, 6), rz: 0, sx: s * 1.3, sy: s * 0.6, sz: s, c: rpick(['#c9b9a0', '#b0a08a', '#d8c8ae']) }); } }
  for (let i = 0, n = 0; i < 14000 && n < 2700; i++) { const x = rr(-1500, 1500), z = rr(-1500, 1500); if (!okScatter(x, z, 60)) continue; const s = rr(0.35, 0.95); SCAT[scatCell(x, z)].scrub.push({ x, y: Math.min(hAt(x, z) + s * 0.2, groundY(x, z, s * 1.1) + s * 0.5), z, ry: rr(0, 6), sx: s * 1.3, sy: s * 0.8, sz: s * 1.3, c: rpick(['#8a8a4a', '#7a7a42', '#9a8e55', '#6f6f3c', '#8e9a7c', '#9aa58a', '#7f8c70']) }); n++; }
  // dead trees gather along the dry riverbeds and in low ground
  for (let i = 0, n = 0; i < 9000 && n < 360; i++) { const x = rr(-1440, 1440), z = rr(-1440, 1440); if (!okScatter(x, z, 110)) continue; const nearRiver = fAt(FR, x, z) < 60; if (!nearRiver && rnd() < 0.75) continue; const s = rr(0.8, 1.4), o = { x, y: 0, z, ry: rr(0, 6.28), rx: rr(-0.08, 0.08), sx: s, sy: s * rr(0.9, 1.2), sz: s }; o.y = groundProp('Dead tree', x, z, 0.3 * s, 0.1, v => { o.y = v; }); SCAT[scatCell(x, z)].tree.push(o); addCol({ t: 'c', x, z, r: 0.35, hy: hAt(x, z) + 3.2 * s }); n++; }
  // more variety: barrel cactus and prickly pear on the flats, grass tufts everywhere, green scrub trees by the riverbeds and ranches
  const put = (key, n, tries, test, mk) => { for (let i = 0, c = 0; i < tries && c < n; i++) { const x = rr(-1440, 1440), z = rr(-1440, 1440); if (!test(x, z)) continue; SCAT[scatCell(x, z)][key].push(mk(x, z)); c++; } };
  put('barrel', 520, 6000, (x, z) => okScatter(x, z, 100) && fAt(FR, x, z) > 14, (x, z) => { const s = rr(0.6, 1.2), o = { x, y: 0, z, ry: rr(0, 6), sx: s, sy: s * rr(0.8, 1.3), sz: s }; o.y = groundProp('Barrel cactus', x, z, 0.4 * s, 0.1, v => { o.y = v; }); return o; });
  put('pear', 560, 6000, (x, z) => okScatter(x, z, 100), (x, z) => { const s = rr(0.8, 1.5), o = { x, y: 0, z, ry: rr(0, 6), sx: s, sy: s, sz: s }; o.y = groundProp('Prickly pear', x, z, 0.4 * s, 0.1, v => { o.y = v; }); return o; });
  put('grass', 5200, 20000, (x, z) => okScatter(x, z, 60), (x, z) => { const s = rr(0.7, 1.5); return { x, y: groundY(x, z, 0.2) - 0.05, z, ry: rr(0, 6), sx: s, sy: s * rr(0.7, 1.3), sz: s }; });
  put('green', 420, 30000, (x, z) => okScatter(x, z, 110) && (fAt(FR, x, z) < 34 && fAt(FR, x, z) > 9 || LANDMARKS.some(l => (l.k === 'ranch' || l.k === 'farm' || l.k === 'mill') && Math.hypot(x - l.x, z - l.z) < l.r + 45)), (x, z) => { const s = rr(0.8, 1.3), o = { x, y: 0, z, ry: rr(0, 6), sx: s, sy: s * rr(0.85, 1.2), sz: s }; o.y = groundProp('Scrub tree', x, z, 0.25 * s, 0.1, v => { o.y = v; }); addCol({ t: 'c', x, z, r: 0.3, hy: o.y + 2.5 * s }); return o; });
  for (let i = 0; i < 18; i++) { const m = new T.Mesh(new T.IcosahedronGeometry(0.6, 1), new T.MeshLambertMaterial({ color: '#a8874f', wireframe: true })); scene.add(m); WEEDS.push({ m, x: rr(-500, 500), z: rr(-500, 500), v: rr(3, 6) }); }
}
const TREE_M = mat('#ffffff');
function buildScat(ci) {
  const s = SCAT[ci], g = new T.Group(), d = new T.Object3D(), col = new T.Color();
  const mk = (geo, material, list) => {
    if (!list.length) return; const m = new T.InstancedMesh(geo, material, list.length);
    list.forEach((o, i) => { d.position.set(o.x, o.y, o.z); d.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); d.scale.set(o.sx, o.sy, o.sz); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (o.c) { col.set(o.c); m.setColorAt(i, col); } });
    m.castShadow = m.receiveShadow = true; g.add(m);
  };
  mk(CACT_G[0], VCOL, s.c0); mk(CACT_G[1], VCOL, s.c1); mk(ROCK_G, WHITE_M, s.rock); mk(SCRUB_G, WHITE_M, s.scrub); mk(TREE_G, VCOL, s.tree);
  mk(BARREL_G, VCOL, s.barrel); mk(PEAR_G, VCOL, s.pear); mk(GREEN_G, VCOL, s.green);
  if (s.grass.length) { const n0 = g.children.length; mk(GRASS_G, VCOL, s.grass); const gm = g.children[n0]; if (gm) gm.castShadow = false; }
  scene.add(g); return g;
}

// ---------------- terrain chunks streamed around the camera ----------------
const CHN = 32, CHS = CHN * CELL, NCH = HN / CHN, VIEW_T = 1300, VIEW_S = 820;
const TERR_M = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const CHUNKS = new Map(), SCATS = new Map();
function buildChunk(cx, cz) {
  const g = new T.PlaneGeometry(CHS, CHS, CHN, CHN); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3), ox = -HALF + (cx + 0.5) * CHS, oz = -HALF + (cz + 0.5) * CHS;
  for (let k = 0; k < pos.count; k++) { const x = pos.getX(k) + ox, z = pos.getZ(k) + oz, i = cellOf(x, z); pos.setXYZ(k, x, H[i], z); col[k * 3] = GCOL[i * 3]; col[k * 3 + 1] = GCOL[i * 3 + 1]; col[k * 3 + 2] = GCOL[i * 3 + 2]; }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
  const m = new T.Mesh(g, TERR_M); m.receiveShadow = true; scene.add(m); return m;
}
function updWorldStream(force) {
  const px = camera.position.x, pz = camera.position.z, need = [], needS = [];
  for (let cz = 0; cz < NCH; cz++) for (let cx = 0; cx < NCH; cx++) {
    const k = cz * NCH + cx, d = Math.hypot(-HALF + (cx + 0.5) * CHS - px, -HALF + (cz + 0.5) * CHS - pz), have = CHUNKS.get(k);
    if (d < VIEW_T) { if (!have) need.push([d, k, cx, cz]); } else if (have && d > VIEW_T + 260) { scene.remove(have); have.geometry.dispose(); CHUNKS.delete(k); }
  }
  for (let cz = 0; cz < NSC; cz++) for (let cx = 0; cx < NSC; cx++) {
    const k = cz * NSC + cx, d = Math.hypot(-HALF + (cx + 0.5) * SCS - px, -HALF + (cz + 0.5) * SCS - pz), have = SCATS.get(k);
    if (d < VIEW_S) { if (!have) needS.push([d, k]); } else if (have && d > VIEW_S + 300) { scene.remove(have); have.children.forEach(m => m.dispose && m.dispose()); SCATS.delete(k); }
  }
  need.sort((a, b) => a[0] - b[0]); needS.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < Math.min(need.length, force ? 999 : 3); i++) { const [, k, cx, cz] = need[i]; CHUNKS.set(k, buildChunk(cx, cz)); }
  for (let i = 0; i < Math.min(needS.length, force ? 999 : 1); i++) SCATS.set(needS[i][1], buildScat(needS[i][1]));
  for (const l of LODG) l.g.visible = Math.hypot(l.x - px, l.z - pz) < l.r;
}
function buildEdge() { const ring = new T.Mesh(new T.RingGeometry(1500, 7000, 64, 1), mat('#b97d52')); ring.rotation.x = -Math.PI / 2; ring.position.y = 82; scene.add(ring); }

// ---------------- the map picture (minimap and big map) ----------------
const MAPS = 1024, mapX = v => (v + HALF) / WS * MAPS;
function buildMapImage() {
  const cv = document.createElement('canvas'); cv.width = cv.height = MAPS; const x = cv.getContext('2d'), img = x.createImageData(MAPS, MAPS);
  for (let j = 0; j < MAPS; j++) for (let i = 0; i < MAPS; i++) {
    const wx = -HALF + (i + 0.5) / MAPS * WS, wz = -HALF + (j + 0.5) / MAPS * WS, c = cellOf(wx, wz), sh = clamp(1 - (hAt(wx + 4, wz) - hAt(wx, wz)) * 0.09, 0.7, 1.2), k = (j * MAPS + i) * 4;
    img.data[k] = GCOL[c * 3] * 255 * sh; img.data[k + 1] = GCOL[c * 3 + 1] * 255 * sh; img.data[k + 2] = GCOL[c * 3 + 2] * 255 * sh; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const s = MAPS / WS, line = (pts, w, col, dash) => { x.strokeStyle = col; x.lineWidth = w; x.setLineDash(dash || []); x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(mapX(p.x), mapX(p.z)) : x.moveTo(mapX(p.x), mapX(p.z))); x.stroke(); x.setLineDash([]); };
  RIVERS.forEach(L => line(L, 6, 'rgba(238,220,180,.9)'));
  x.fillStyle = '#8f3f22'; for (const o of MESAS) { x.beginPath(); x.arc(mapX(o.x), mapX(o.z), o.r * s, 0, 7); x.fill(); }
  ROADS.forEach(L => { line(L, 5, '#5a3e26'); line(L, 2.5, '#c9a271'); });
  line(TP, 2.5, '#2a1f18', [5, 4]);
  x.font = 'bold 15px Alegreya Sans, sans-serif'; x.textAlign = 'center';
  TOWNS.forEach(t => { x.save(); x.translate(mapX(t.x), mapX(t.z)); x.rotate(-townYaw(t)); x.fillStyle = '#5a3820'; x.fillRect(-92 * s, -30 * s, 184 * s, 18 * s); x.fillRect(-92 * s, 12 * s, 184 * s, 18 * s); x.restore(); });
  mapImg = cv;
}
