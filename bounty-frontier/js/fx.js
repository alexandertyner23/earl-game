'use strict';
// ============================================================
// Bounty Frontier · effects
// Pooled particles (dust, sparks, smoke, muzzle flash), pooled bullet tracers, flying hats and the lasso rope.
// Nothing here is created during play: every effect reuses a slot from a fixed pool.
// ============================================================
const PN = 1000, pgeo = new T.BufferGeometry(), pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 4), pSize = new Float32Array(PN);
const pVel = new Float32Array(PN * 3), pLife = new Float32Array(PN), pMax = new Float32Array(PN), pGrow = new Float32Array(PN), pGrav = new Float32Array(PN), pRGBA = new Float32Array(PN * 4);
pgeo.setAttribute('position', new T.BufferAttribute(pPos, 3)); pgeo.setAttribute('col', new T.BufferAttribute(pCol, 4)); pgeo.setAttribute('size', new T.BufferAttribute(pSize, 1));
const pmat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { sc: { value: 600 } },
  vertexShader: 'attribute vec4 col;attribute float size;uniform float sc;varying vec4 vc;void main(){vc=col;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*sc/max(.1,-mv.z);gl_Position=projectionMatrix*mv;}',
  fragmentShader: 'varying vec4 vc;void main(){vec2 c=gl_PointCoord-.5;float d=length(c);if(d>.5)discard;gl_FragColor=vec4(vc.rgb,vc.a*(1.-d*2.));}' });
const points = new T.Points(pgeo, pmat); points.frustumCulled = false; scene.add(points);
let pI = 0;
function puff(x, y, z, o) {
  const i = pI++ % PN, i3 = i * 3, i4 = i * 4;
  pPos[i3] = x; pPos[i3 + 1] = y; pPos[i3 + 2] = z; pVel[i3] = o.vx || 0; pVel[i3 + 1] = o.vy || 0; pVel[i3 + 2] = o.vz || 0;
  pLife[i] = o.life == null ? 1 : o.life; pMax[i] = o.max || pLife[i]; pSize[i] = o.size == null ? 1 : o.size; pGrow[i] = o.grow == null ? 1 : o.grow; pGrav[i] = o.grav || 0;
  pRGBA[i4] = o.r == null ? 0.8 : o.r; pRGBA[i4 + 1] = o.g == null ? 0.7 : o.g; pRGBA[i4 + 2] = o.b == null ? 0.55 : o.b; pRGBA[i4 + 3] = o.a == null ? 0.6 : o.a;
}
function dust(x, y, z, n = 6, c = [0.78, 0.62, 0.45]) { for (let i = 0; i < n; i++) puff(x, y, z, { vx: R(-1.5, 1.5), vy: R(0.5, 2.5), vz: R(-1.5, 1.5), life: R(0.6, 1.2), max: 1.2, size: R(0.5, 1), grow: 1.4, r: c[0], g: c[1], b: c[2], a: 0.5 }); }
// a hit on a person: a puff of dust off their clothes (no blood)
function hitPuff(x, y, z, dx = 0, dz = 0) {
  for (let i = 0; i < 9; i++) puff(x, y, z, { vx: dx * R(1, 3) + R(-1.2, 1.2), vy: R(0.2, 2), vz: dz * R(1, 3) + R(-1.2, 1.2), life: R(0.4, 0.8), max: 0.8, size: R(0.25, 0.55), grow: 1.6, r: 0.86, g: 0.76, b: 0.6, a: 0.75 });
  for (let i = 0; i < 4; i++) puff(x, y, z, { vx: dx * 4 + R(-2, 2), vy: R(1, 3), vz: dz * 4 + R(-2, 2), life: 0.5, max: 0.5, size: 0.12, grow: 0, r: 0.5, g: 0.38, b: 0.26, a: 0.9, grav: 12 });
}
function sparks(x, y, z, n = 7) { for (let i = 0; i < n; i++) puff(x, y, z, { vx: R(-5, 5), vy: R(1, 6), vz: R(-5, 5), life: R(0.18, 0.4), max: 0.4, size: R(0.08, 0.16), grow: -0.1, r: 1, g: R(0.7, 0.95), b: 0.35, a: 1, grav: 18 }); }
function flash(x, y, z, big) { puff(x, y, z, { life: 0.07, max: 0.07, size: big ? 1.5 : 0.9, grow: 0, r: 1, g: 0.85, b: 0.4, a: 1 }); puff(x, y, z, { vy: 0.6, life: 0.7, max: 0.7, size: big ? 0.7 : 0.4, grow: 1.2, r: 0.75, g: 0.72, b: 0.68, a: 0.35 }); }
const TRN = 64, trGeo = new T.BufferGeometry(), trPos = new Float32Array(TRN * 6); trGeo.setAttribute('position', new T.BufferAttribute(trPos, 3));
const tracers = new T.LineSegments(trGeo, new T.LineBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.85 })); tracers.frustumCulled = false; scene.add(tracers);
const trLife = new Float32Array(TRN); let trI = 0;
function tracer(a, b) { const i = trI++ % TRN; trPos[i * 6] = a.x; trPos[i * 6 + 1] = a.y; trPos[i * 6 + 2] = a.z; trPos[i * 6 + 3] = b.x; trPos[i * 6 + 4] = b.y; trPos[i * 6 + 5] = b.z; trLife[i] = 0.07; }
// hats knocked off by headshots
const HATS = [];
for (let i = 0; i < 8; i++) { const g = new T.Group(); const brim = new T.Mesh(cgeo(0.46, 0.46, 0.04, 14), new T.MeshLambertMaterial({ color: '#333' })); brim.scale.z = 1.15; const cr = new T.Mesh(cgeo(0.2, 0.25, 0.24, 10), brim.material); cr.position.y = 0.13; g.add(brim, cr); g.visible = false; scene.add(g); HATS.push({ g, m: brim.material, life: 0, v: new T.Vector3(), s: new T.Vector3() }); }
let hatI = 0;
function flyHat(x, y, z, dx, dz, col) { const h = HATS[hatI++ % HATS.length]; h.g.position.set(x, y, z); h.g.rotation.set(0, R(0, 6), 0); h.g.visible = true; h.m.color.set(col || '#333'); h.v.set(dx * 4 + R(-1, 1), R(5, 7), dz * 4 + R(-1, 1)); h.s.set(R(-9, 9), R(-4, 4), R(-9, 9)); h.life = 12; }
// lasso rope from the hand to the target
const ropeGeo = new T.BufferGeometry(), ropePos = new Float32Array(3 * 12); ropeGeo.setAttribute('position', new T.BufferAttribute(ropePos, 3));
const rope = new T.Line(ropeGeo, new T.LineBasicMaterial({ color: '#c9a66b' })); rope.frustumCulled = false; rope.visible = false; scene.add(rope);
let ropeT = 0, ropeA = new T.Vector3(), ropeB = new T.Vector3();
function throwRope(a, b) { ropeA.copy(a); ropeB.copy(b); ropeT = 0.7; rope.visible = true; }
let shake = 0;
function updFx(dt) {
  for (let i = 0; i < PN; i++) {
    if (pLife[i] <= 0) { pSize[i] = 0; continue; }
    pLife[i] -= dt; const i3 = i * 3; pVel[i3 + 1] -= pGrav[i] * dt; pPos[i3] += pVel[i3] * dt; pPos[i3 + 1] += pVel[i3 + 1] * dt; pPos[i3 + 2] += pVel[i3 + 2] * dt; pSize[i] = Math.max(0, pSize[i] + pGrow[i] * dt);
    const i4 = i * 4; pCol[i4] = pRGBA[i4]; pCol[i4 + 1] = pRGBA[i4 + 1]; pCol[i4 + 2] = pRGBA[i4 + 2]; pCol[i4 + 3] = pRGBA[i4 + 3] * Math.min(1, pLife[i] / pMax[i] * 2);
  }
  pgeo.attributes.position.needsUpdate = pgeo.attributes.col.needsUpdate = pgeo.attributes.size.needsUpdate = true;
  pmat.uniforms.sc.value = renderer.domElement.height * 0.55;
  for (let i = 0; i < TRN; i++) if (trLife[i] > 0) { trLife[i] -= dt; if (trLife[i] <= 0) trPos.fill(0, i * 6, i * 6 + 6); }
  trGeo.attributes.position.needsUpdate = true;
  flashLight.intensity = Math.max(0, flashLight.intensity - dt * 30);
  for (const h of HATS) if (h.life > 0) {
    h.life -= dt; const p = h.g.position, g = hAt(p.x, p.z);
    if (p.y > g + 0.05 || h.v.y > 0) { h.v.y -= 14 * dt; p.addScaledVector(h.v, dt); h.g.rotation.x += h.s.x * dt; h.g.rotation.y += h.s.y * dt; h.g.rotation.z += h.s.z * dt; if (p.y < g + 0.05) { p.y = g + 0.05; h.v.set(h.v.x * 0.3, -h.v.y * 0.25, h.v.z * 0.3); h.s.multiplyScalar(0.3); if (Math.abs(h.v.y) < 0.6) { h.v.set(0, 0, 0); h.g.rotation.x = h.g.rotation.z = 0; } } }
    if (h.life <= 0) h.g.visible = false;
  }
  if (ropeT > 0) {
    ropeT -= dt; const k = clamp(1 - ropeT / 0.7, 0, 1), reach = Math.min(1, k * 2.2);
    for (let i = 0; i < 12; i++) { const t = i / 11 * reach, sag = Math.sin(t * Math.PI) * (1 - k) * 1.5; ropePos[i * 3] = lerp(ropeA.x, ropeB.x, t); ropePos[i * 3 + 1] = lerp(ropeA.y, ropeB.y, t) + sag; ropePos[i * 3 + 2] = lerp(ropeA.z, ropeB.z, t); }
    ropeGeo.attributes.position.needsUpdate = true; if (ropeT <= 0) rope.visible = false;
  }
  shake = Math.max(0, shake - dt * 3);
}
