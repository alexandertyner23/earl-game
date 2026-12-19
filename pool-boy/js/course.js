// Lakeside Memorial Golf Course, Stillwater: the layout shared by the world (what you see) and the golf game (what the ball hits).
// Par, yardage and handicap come from the published black-tee scorecard (par 70, 6,756 yards: 3,364 out, 3,392 in).
// Holes 1-5 and the par 3s (6, 8, 10, 12, 18) and par 5s (3, 13, 15) are as published; sources disagree on some
// back-nine yardages, so those are fitted to the published nine-hole totals. The routing is a game layout (a loop
// of nine on each side of the clubhouse), not a survey of the real property. Coordinates are metres, local to the area;
// north is -z.
export const YD = .9144;
export const HOLES_DATA = [
  { n: 1, par: 4, yds: 394, hcp: 5, head: 0, bend: 0, f: .6, name: 'Straightaway' },
  { n: 2, par: 4, yds: 377, hcp: 3, head: 300, bend: -12, f: .6, name: 'Dogleg left' },
  { n: 3, par: 5, yds: 610, hcp: 1, head: 268, bend: 14, f: .55, name: 'The long one', creek: .42 },
  { n: 4, par: 4, yds: 420, hcp: 13, head: 220, bend: 0, f: .6, pond: 'left' },
  { n: 5, par: 4, yds: 380, hcp: 11, head: 182, bend: -18, f: .6 },
  { n: 6, par: 3, yds: 185, hcp: 9, head: 165, bend: 0, f: .5 },
  { n: 7, par: 4, yds: 410, hcp: 15, head: 105, bend: 12, f: .6 },
  { n: 8, par: 3, yds: 183, hcp: 7, head: 70, bend: 0, f: .5, front: true, name: 'Over the water' },
  { n: 9, par: 4, yds: 405, hcp: 17, head: 40, bend: -10, f: .6, name: 'Home to the clubhouse' },
  { n: 10, par: 3, yds: 205, hcp: 6, head: 0, bend: 0, f: .5 },
  { n: 11, par: 4, yds: 430, hcp: 16, head: 45, bend: 12, f: .6 },
  { n: 12, par: 3, yds: 215, hcp: 14, head: 95, bend: 0, f: .5, front: true },
  { n: 13, par: 5, yds: 490, hcp: 18, head: 110, bend: -14, f: .6 },
  { n: 14, par: 4, yds: 410, hcp: 12, head: 160, bend: 0, f: .6, pond: 'right' },
  { n: 15, par: 5, yds: 538, hcp: 10, head: 195, bend: 16, f: .55, creek: .5 },
  { n: 16, par: 4, yds: 445, hcp: 4, head: 250, bend: 0, f: .6 },
  { n: 17, par: 4, yds: 425, hcp: 2, head: 285, bend: -12, f: .6, creek: .72 },
  { n: 18, par: 3, yds: 234, hcp: 8, head: 330, bend: 0, f: .5, name: 'Finishing par 3' },
];

const dirv = (a) => { const r = a * Math.PI / 180; return [Math.sin(r), -Math.cos(r)]; };
function loop(list, start, end) {
  // lay the holes end to end (tee -> corner -> green, then 20 m on to the next tee), then shear so the last green lands at `end`
  const raw = []; let p = start;
  list.forEach((h, i) => {
    const L = h.yds * YD, T = p, d1 = dirv(h.head), d2 = dirv(h.head + h.bend);
    const C = [T[0] + d1[0] * L * h.f, T[1] + d1[1] * L * h.f], G = [C[0] + d2[0] * L * (1 - h.f), C[1] + d2[1] * L * (1 - h.f)];
    raw.push([T, C, G]);
    if (i + 1 < list.length) { const nd = dirv(list[i + 1].head); p = [G[0] + nd[0] * 20, G[1] + nd[1] * 20]; }
  });
  const last = raw[raw.length - 1][2], ex = end[0] - last[0], ez = end[1] - last[1], n = raw.length * 3 - 1; let k = 0;
  return raw.map(h => h.map(q => { const t = k++ / n; return [q[0] + ex * t, q[1] + ez * t]; }));
}
const FRONT = loop(HOLES_DATA.slice(0, 9), [-65, -45], [-75, 45]);
const BACK = loop(HOLES_DATA.slice(9), [65, -45], [75, 45]);

// a seeded random so every visit is the same course
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export const HOLES = HOLES_DATA.map((h, i) => {
  const [T, C, G] = (i < 9 ? FRONT[i] : BACK[i - 9]);
  const app = [G[0] - C[0], G[1] - C[1]], al = Math.hypot(...app), u = [app[0] / al, app[1] / al], v = [-u[1], u[0]]; // approach direction at the green, and sideways
  const at = (du, dv) => [G[0] + u[0] * du + v[0] * dv, G[1] + u[1] * du + v[1] * dv];
  const r = rng(100 + h.n), side = () => (r() < .5 ? -1 : 1);
  const par3 = h.par === 3;
  const green = { x: G[0], z: G[1], rx: par3 ? 13 : 15, rz: par3 ? 10 : 12, ang: Math.atan2(u[0], u[1]) };
  // the pin sits somewhere on the green, not always dead centre
  const pin = at(rnd(r, -5, 4), rnd(r, -4, 4));
  const bunkers = [];
  const s1 = side(); bunkers.push({ c: at(-2, s1 * (green.rz + 4)), rx: 6, rz: 3.2, ang: green.ang });
  if (r() < .8) bunkers.push({ c: at(-(green.rx + 3), -s1 * 6), rx: 5, rz: 3, ang: green.ang + .6 });
  if (h.par >= 4) { // a fairway bunker at the landing area of the tee shot
    const lz = Math.min(.62, 225 / (h.yds * YD)), d1 = dirv(h.head), pv = [-d1[1], d1[0]], s = side();
    const c = [T[0] + (C[0] - T[0]) * lz / h.f + pv[0] * s * 18, T[1] + (C[1] - T[1]) * lz / h.f + pv[1] * s * 18];
    bunkers.push({ c, rx: 9, rz: 4, ang: Math.atan2(d1[0], d1[1]) });
  }
  const water = [];
  if (h.front) water.push({ c: at(-(green.rx + 16), 0), rx: 22, rz: 15, ang: green.ang, name: 'lake' });            // carry the water to the green
  if (h.pond) { const s = h.pond === 'left' ? -1 : 1, d1 = dirv(h.head), pv = [-d1[1], d1[0]], k = .5; water.push({ c: [T[0] + (C[0] - T[0]) * k / h.f * .9 + pv[0] * s * 26, T[1] + (C[1] - T[1]) * k / h.f * .9 + pv[1] * s * 26], rx: 26, rz: 14, ang: Math.atan2(d1[0], d1[1]), name: 'pond' }); }
  let creek = null;
  if (h.creek) { // a creek across the fairway: a long thin strip square to the hole
    const total = Math.hypot(C[0] - T[0], C[1] - T[1]) + Math.hypot(G[0] - C[0], G[1] - C[1]), d = h.creek * total, seg1 = Math.hypot(C[0] - T[0], C[1] - T[1]);
    const P = d < seg1 ? [T[0] + (C[0] - T[0]) * d / seg1, T[1] + (C[1] - T[1]) * d / seg1] : [C[0] + u[0] * (d - seg1), C[1] + u[1] * (d - seg1)];
    const dd = d < seg1 ? [(C[0] - T[0]) / seg1, (C[1] - T[1]) / seg1] : u;
    creek = { c: P, rx: 4, rz: 70, ang: Math.atan2(dd[0], dd[1]) }; water.push({ ...creek, name: 'creek' });
  }
  const yards = h.yds;
  return { ...h, tee: T, corner: C, greenC: G, path: [T, C, G], green, pin, bunkers, water, creek, u, v, yards, fw: par3 ? 0 : h.par === 5 ? 17 : 15 };
});
function rnd(r, a, b) { return a + r() * (b - a); }

// geometry helpers
export function segDist(x, z, a, b) { const vx = b[0] - a[0], vz = b[1] - a[1], L = vx * vx + vz * vz; let t = L ? ((x - a[0]) * vx + (z - a[1]) * vz) / L : 0; t = Math.max(0, Math.min(1, t)); return [Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t), t]; }
export function holeDist(h, x, z) { const [d1] = segDist(x, z, h.path[0], h.path[1]), [d2] = segDist(x, z, h.path[1], h.path[2]); return Math.min(d1, d2); }
export function inEllipse(e, x, z, grow = 0) { const cx = e.c ? e.c[0] : e.x, cz = e.c ? e.c[1] : e.z, s = Math.sin(e.ang), c = Math.cos(e.ang); const dx = x - cx, dz = z - cz; const a = dx * c - dz * s, b = dx * s + dz * c; return (a / (e.rz + grow)) ** 2 + (b / (e.rx + grow)) ** 2 <= 1; }
export const CLUBHOUSE = { x: 0, z: 0, w: 26, d: 16 };
export const RANGE = { x: 0, z: -62, len: 230 };
export const PUTTING = { x: 0, z: 34, rx: 14, rz: 8 };

// what the ball is sitting on at (x, z), for the hole being played (h) and in general
export function surfaceAt(x, z, h) {
  for (const H of h ? [h] : HOLES) { for (const w of H.water) if (inEllipse(w, x, z)) return 'water'; }
  for (const H of h ? [h] : HOLES) {
    for (const b of H.bunkers) if (inEllipse(b, x, z)) return 'sand';
    if (inEllipse(H.green, x, z)) return 'green';
    if (inEllipse(H.green, x, z, 2.6)) return 'fringe';
    const [dt] = segDist(x, z, H.tee, H.tee); if (dt < 8) return 'tee';
  }
  const H = h || nearestHole(x, z), d = holeDist(H, x, z);
  if (H.fw) { const [d0, t0] = segDist(x, z, H.path[0], H.path[1]); const fromTee = Math.hypot(x - H.tee[0], z - H.tee[1]); if (d < H.fw && fromTee > 55) return 'fairway'; }
  else if (Math.hypot(x - H.green.x, z - H.green.z) < 26 && d < 12) return 'fairway'; // the apron in front of a par-3 green
  if (d < 38) return 'rough';
  return 'trees';
}
export function nearestHole(x, z) { let best = HOLES[0], bd = 1e9; for (const H of HOLES) { const d = holeDist(H, x, z); if (d < bd) { bd = d; best = H; } } return best; }

// trees: lining every hole (narrow, wooded fairways) and filling the land between, kept off tees, greens, paths and the clubhouse
export const TREES = (() => {
  const r = rng(7), out = [];
  const clear = (x, z) => {
    for (const H of HOLES) { const d = holeDist(H, x, z); if (d < 31) return false; if (Math.hypot(x - H.tee[0], z - H.tee[1]) < 24) return false; if (Math.hypot(x - H.green.x, z - H.green.z) < 30) return false; for (const w of H.water) if (inEllipse(w, x, z, 4)) return false; }
    if (Math.abs(x - CLUBHOUSE.x) < 70 && z > -40 && z < 175) return false;        // clubhouse, putting green, parking, entrance
    if (Math.abs(x - RANGE.x) < 32 && z < -30 && z > RANGE.z - RANGE.len - 20) return false; // the driving range
    return true;
  };
  // rows along both sides of every hole
  for (const H of HOLES) for (let s = 0; s < 2; s++) {
    const a = H.path[s], b = H.path[s + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    for (let t = 0; t < L; t += 9 + r() * 7) for (const side of [-1, 1]) {
      const off = 33 + r() * 14, x = a[0] + ux * t - uz * side * off, z = a[1] + uz * t + ux * side * off;
      if (clear(x, z)) out.push({ x, z, s: .8 + r() * .6, k: r() < .7 ? 0 : 1 });
    }
  }
  // woods in between
  for (let i = 0; i < 5200; i++) { const x = -1150 + r() * 2380, z = -640 + r() * 1100; if (clear(x, z)) out.push({ x, z, s: .75 + r() * .7, k: r() < .6 ? 0 : 1 }); }
  return out;
})();
// trees bucketed in a 20 m grid, for the ball
const TGRID = new Map(); for (const t of TREES) { const k = Math.floor(t.x / 20) * 10007 + Math.floor(t.z / 20); if (!TGRID.has(k)) TGRID.set(k, []); TGRID.get(k).push(t); }
export function treesNear(x, z) { const out = []; const i0 = Math.floor(x / 20), j0 = Math.floor(z / 20); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const l = TGRID.get(i * 10007 + j); if (l) out.push(...l); } return out; }
export const BOUNDS = { minX: -1180, maxX: 1260, minZ: -660, maxZ: 470 };
