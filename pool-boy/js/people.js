// Stand-in people built from simple shapes, about 1.75 m tall.
// Each look comes from the character descriptions in ROSTER.txt.
// These are placeholders until real modeled and rigged characters exist.
import * as THREE from 'three';

const SKIN = { fair: '#f1d3bd', light: '#e4bc9c', medium: '#c9976f', tan: '#b98b62', brown: '#9a6a47', darkBrown: '#6b4630' };
const HAIR = { black: '#141212', brown: '#4a3021', darkBrown: '#2e1f17', lightBrown: '#7a5638', blonde: '#d2b06a', auburn: '#7b3a22', gray: '#8f8c88' };
export const COLORS = {
  cream: '#ece2cb', navy: '#1f2a44', black: '#1b1c1f', white: '#f3f3f1', orange: '#e0702b', blue: '#3e5f8f', gray: '#8a8f94',
  teal: '#1f8a8a', darkGray: '#45484c', darkGreen: '#2d4a37', charcoal: '#36393d', red: '#b2342b', denim: '#3d5578', green: '#3b7d4f', yellow: '#d9b13b', purple: '#6a4a8f', pink: '#d77c9c', khaki: '#b5a27a', brown: '#6b4a2b', maroon: '#6e2430', gown: '#1d2a55',
};
const c = v => COLORS[v] || v;

const mats = new Map();
const mat = (color, rough = .75) => { const k = color + rough; if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough })); return mats.get(k); };

function cap(r, len, m) { const g = new THREE.CapsuleGeometry(r, len, 4, 10); const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; return mesh; }

/**
 * look: { skin, hair, hairStyle, shirt, pants, shoes, beard, glasses, cap, hoodie, sleeves, height }
 */
export function makePerson(look) {
  const L = { skin: 'light', hair: 'brown', hairStyle: 'short', shirt: 'white', pants: 'navy', shoes: 'white', height: 1.75, ...look };
  const skin = mat(SKIN[L.skin] || L.skin, .6), hair = mat(HAIR[L.hair] || L.hair, .9), shirt = mat(c(L.shirt)), pants = mat(c(L.pants), .85), shoes = mat(c(L.shoes), .5);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const s = L.height / 1.75; body.scale.setScalar(s);
  const P = { body };
  // legs
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * .1, .9, 0); body.add(hip);
    const thigh = cap(.078, .32, pants); thigh.position.y = -.22; hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -.44; hip.add(knee);
    const shin = cap(.066, .32, pants); shin.position.y = -.2; knee.add(shin);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(.11, .08, .27), shoes); foot.position.set(0, -.41, .045); foot.castShadow = true; knee.add(foot);
    P[side < 0 ? 'hipL' : 'hipR'] = hip; P[side < 0 ? 'kneeL' : 'kneeR'] = knee;
  }
  // torso
  const torso = new THREE.Group(); torso.position.y = .92; body.add(torso); P.torso = torso;
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(.32, .14, .2), pants); pelvis.position.y = .02; pelvis.castShadow = true; torso.add(pelvis);
  const chest = cap(.165, .26, shirt); chest.scale.set(1.18, 1, .72); chest.position.y = .3; torso.add(chest);
  if (L.hoodie) {
    const hood = new THREE.Mesh(new THREE.TorusGeometry(.12, .055, 8, 16), shirt); hood.position.set(0, .56, -.06); hood.rotation.x = Math.PI / 2.3; torso.add(hood);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(.22, .1, .02), mat(c(L.shirt), .9)); pocket.position.set(0, .16, .125); torso.add(pocket);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.05, .055, .1, 10), skin); neck.position.y = .6; torso.add(neck);
  // head
  const head = new THREE.Group(); head.position.y = .74; torso.add(head); P.head = head;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(.115, 20, 16), skin); skull.scale.set(.93, 1.1, 1.02); skull.castShadow = true; head.add(skull);
  const eyeM = mat('#1a1410', .3), whiteM = mat('#f4f1ea', .4);
  for (const sd of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.SphereGeometry(.018, 10, 8), whiteM); w.scale.set(1.2, .8, .5); w.position.set(sd * .04, .015, .1); head.add(w);
    const e = new THREE.Mesh(new THREE.SphereGeometry(.011, 8, 6), eyeM); e.position.set(sd * .04, .014, .108); head.add(e);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(.04, .009, .01), hair); brow.position.set(sd * .041, .045, .105); brow.rotation.z = sd * -.08; head.add(brow);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(.024, 8, 6), skin); ear.scale.set(.5, 1, .8); ear.position.set(sd * .107, 0, 0); head.add(ear);
  }
  const nose = new THREE.Mesh(new THREE.BoxGeometry(.022, .04, .03), skin); nose.position.set(0, -.01, .112); head.add(nose);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(.022, .005, 4, 10, Math.PI), mat('#7a3b33', .5)); mouth.position.set(0, -.05, .104); mouth.rotation.z = Math.PI; head.add(mouth);
  // hair
  const hairCap = (r, theta, sy = 1, y = .012, z = -.005) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, theta), hair); m.scale.set(.96, sy, 1.04); m.position.set(0, y, z); m.castShadow = true; head.add(m); return m; };
  switch (L.hairStyle) {
    case 'buzz': hairCap(.119, Math.PI * .44); break;
    case 'sideswept': { hairCap(.125, Math.PI * .47, 1.05); const f = new THREE.Mesh(new THREE.BoxGeometry(.2, .05, .06), hair); f.position.set(.02, .085, .085); f.rotation.set(.35, 0, -.22); head.add(f); break; }
    case 'shaggy': { hairCap(.134, Math.PI * .58, 1.05, .006); const f = new THREE.Mesh(new THREE.BoxGeometry(.21, .06, .05), hair); f.position.set(0, .07, .095); f.rotation.x = .5; head.add(f); for (const sd of [-1, 1]) { const sb = new THREE.Mesh(new THREE.BoxGeometry(.03, .1, .12), hair); sb.position.set(sd * .11, -.005, -.01); head.add(sb); } break; }
    case 'long': { hairCap(.13, Math.PI * .55, 1.04); const back = new THREE.Mesh(new THREE.BoxGeometry(.22, .3, .06), hair); back.position.set(0, -.12, -.09); head.add(back); break; }
    case 'earLength': { hairCap(.13, Math.PI * .56, 1.04); for (const sd of [-1, 1]) { const sb = new THREE.Mesh(new THREE.BoxGeometry(.03, .11, .14), hair); sb.position.set(sd * .11, -.01, -.01); head.add(sb); } break; }
    case 'curly': { hairCap(.125, Math.PI * .46); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), hair); b.position.set(Math.cos(a) * .09, .07 + Math.sin(i * 1.7) * .02, Math.sin(a) * .09 - .01); head.add(b); } break; }
    default: hairCap(.124, Math.PI * .46);
  }
  if (L.beard) { const b = new THREE.Mesh(new THREE.SphereGeometry(.112, 16, 10, 0, Math.PI * 2, Math.PI * .55, Math.PI * .4), hair); b.scale.set(.95, 1.1, 1.04); b.position.set(0, -.005, .004); head.add(b); mouth.position.z = .112; }
  if (L.glasses) { for (const sd of [-1, 1]) { const g = new THREE.Mesh(new THREE.TorusGeometry(.021, .004, 6, 14), mat('#202020', .3)); g.position.set(sd * .04, .015, .115); head.add(g); } }
  if (L.cap) { const cp = new THREE.Mesh(new THREE.SphereGeometry(.128, 18, 10, 0, Math.PI * 2, 0, Math.PI * .45), mat(c(L.cap), .8)); cp.position.y = .02; head.add(cp); const brim = new THREE.Mesh(new THREE.BoxGeometry(.18, .015, .12), mat(c(L.cap), .8)); brim.position.set(0, .05, .13); head.add(brim); }
  // arms
  const sleeveLong = L.hoodie || L.sleeves === 'long' || L.suit;
  for (const side of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(side * .215, .5, 0); torso.add(sh);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.056, 10, 8), shirt); ball.position.y = -.01; sh.add(ball);
    const upper = cap(.05, .2, shirt); upper.position.y = -.15; sh.add(upper);
    const el = new THREE.Group(); el.position.y = -.29; sh.add(el);
    const fore = cap(.043, .19, sleeveLong ? shirt : skin); fore.position.y = -.13; el.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), skin); hand.scale.set(.8, 1.1, .6); hand.position.y = -.28; el.add(hand);
    sh.rotation.z = side * .06;
    P[side < 0 ? 'shL' : 'shR'] = sh; P[side < 0 ? 'elL' : 'elR'] = el;
  }
  root.userData.parts = P;
  return new Person(root, P, L);
}

export class Person {
  constructor(root, parts, look) {
    this.root = root; this.p = parts; this.look = look;
    this.phase = Math.random() * 6; this.t = Math.random() * 10; this.speed = 0; this.air = false;
    this.talk = 0; this.wave = 0; this.carry = false; this.pose = null;
  }
  update(dt) {
    const p = this.p, sp = this.speed; this.t += dt;
    const moving = sp > .15;
    this.phase += dt * (moving ? 2.2 + sp * 1.45 : 0);
    const amp = Math.min(1, sp / 4.5) * (sp > 5.5 ? 1.15 : 1);
    const sw = Math.sin(this.phase), sw2 = Math.sin(this.phase * 2);
    const k = moving ? 1 : 0;
    const lerp = (a, b) => a + (b - a) * Math.min(1, dt * 12);
    // legs
    p.hipL.rotation.x = lerp(p.hipL.rotation.x, k * sw * .65 * amp);
    p.hipR.rotation.x = lerp(p.hipR.rotation.x, -k * sw * .65 * amp);
    p.kneeL.rotation.x = lerp(p.kneeL.rotation.x, k * Math.max(0, -sw) * 1.0 * amp + .02);
    p.kneeR.rotation.x = lerp(p.kneeR.rotation.x, k * Math.max(0, sw) * 1.0 * amp + .02);
    // arms swing opposite to legs; a carried box keeps them forward
    const breathe = Math.sin(this.t * 1.6) * .03;
    let aL = -k * sw * .55 * amp + breathe, aR = k * sw * .55 * amp + breathe, eL = -.12 - k * .35 * amp, eR = -.12 - k * .35 * amp;
    if (this.carry) { aL = aR = -.75; eL = eR = -.55; }
    if (this.pose === 'cue') { aR = -.9; eR = -1.1; aL = -.5; eL = -.6; }
    if (this.pose === 'mop') { aR = -.4 + Math.sin(this.t * 2) * .25; eR = -.5; aL = -.5; eL = -.8; }
    if (this.pose === 'lean') { aL = .1; aR = .1; eL = -1.6; eR = -1.6; }
    if (this.pose === 'arms') { aL = -.5; aR = -.5; eL = -1.9; eR = -1.9; }
    if (this.pose === 'sit' || this.pose === 'sitWrite' || this.pose === 'sitCheer' || this.pose === 'drive') { aL = -.35; aR = -.35; eL = -.9; eR = -.9; }
    if (this.pose === 'sitWrite' || this.pose === 'write') { aR = -.75 + Math.sin(this.t * 6) * .05; eR = -1.0; aL = -.6; eL = -.9; }
    if (this.pose === 'drive') { aL = -1.1; aR = -1.1; eL = -.4; eR = -.4; }
    if (this.pose === 'cheer' || this.pose === 'sitCheer') { const c = Math.sin(this.t * 5); aL = -2.6 + c * .2; aR = -2.6 - c * .2; eL = -.2; eR = -.2; }
    if (this.pose === 'raise') { aR = -2.9; eR = -.1; }
    if (this.pose === 'clap') { const c = Math.abs(Math.sin(this.t * 9)); aL = -1.2; aR = -1.2; eL = -1.1 - c * .3; eR = -1.1 - c * .3; p.shL.rotation.z = .5; p.shR.rotation.z = -.5; }
    if (this.pose === 'shoot') { aL = -2.5; aR = -2.7; eL = -.6; eR = -.4; }
    if (this.pose === 'shootSet') { aL = -2.2; aR = -2.5; eL = -1.5; eR = -1.6; }   // ball set above the forehead
    if (this.pose === 'ballHold') { aL = -.9; aR = -.9; eL = -1.1; eR = -1.1; }    // ball held at the chest
    if (this.pose === 'dribble') { const d = Math.abs(Math.sin(this.dribbleT || 0)); aR = -.55 - (1 - d) * .25; eR = -.5 - d * .35; }
    if (this.pose === 'laugh') { aL = -.3; aR = -.3; eL = -1.2; eR = -1.2; }
    // the weight room and the offices (rep: 0 at the top of a rep, 1 at the bottom)
    const rep = this.rep || 0;
    if (this.pose === 'type') { aL = aR = -.75; eL = -.85 + Math.sin(this.t * 11) * .06; eR = -.85 + Math.sin(this.t * 13 + 1) * .06; }
    if (this.pose === 'bench') { aL = aR = -1.57 + rep * .15; eL = eR = -1.5 * rep; }
    if (this.pose === 'squat') { aL = aR = -2.85; eL = eR = -2.3; }
    if (this.pose === 'curl') { aL = aR = -.08; eL = -.25 - 2 * rep; eR = -.25 - 2 * (this.rep2 ?? rep); }
    if (this.pose === 'spot') { aL = aR = -1.1; eL = eR = -.5; }
    // golf: address (swing 0), backswing (toward -1), follow-through (toward 1)
    const gb = Math.max(0, -(this.swing || 0)), gf = Math.max(0, this.swing || 0);
    if (this.pose === 'hurt') { aL = aR = -1.35; eL = eR = -.9; } // on the floor, holding his knee
    if (this.pose === 'golf') { aL = aR = -.5 - 1.55 * gb - 1.75 * gf; eL = eR = -.12 - .5 * gb - .3 * gf; }
    if (this.pose === 'drink') { aL = -.2; eL = -.2; aR = -.6; eR = -2.4; }
    if (this.wave > 0) { this.wave -= dt; p.shR.rotation.z = lerp(p.shR.rotation.z, 2.6); eR = -.3 + Math.sin(this.t * 14) * .35; aR = 0; } else p.shR.rotation.z = lerp(p.shR.rotation.z, .06);
    p.shL.rotation.x = lerp(p.shL.rotation.x, aL); p.shR.rotation.x = lerp(p.shR.rotation.x, aR);
    p.elL.rotation.x = lerp(p.elL.rotation.x, eL); p.elR.rotation.x = lerp(p.elR.rotation.x, eR);
    // torso bob and lean
    p.torso.position.y = .92 + (moving ? Math.abs(sw2) * .035 * amp : breathe * .3);
    p.torso.rotation.x = lerp(p.torso.rotation.x, moving ? .08 * amp : 0);
    p.torso.rotation.y = lerp(p.torso.rotation.y, moving ? sw * .08 * amp : 0);
    // head: a small nod while talking
    if (this.talk > 0) { this.talk -= dt; p.head.rotation.x = Math.sin(this.t * 7) * .05; } else p.head.rotation.x = lerp(p.head.rotation.x, 0);
    // sitting: thighs forward, shins down (the caller lowers root.y to the seat)
    if (this.pose === 'sit' || this.pose === 'sitWrite' || this.pose === 'sitCheer' || this.pose === 'drive') { p.hipL.rotation.x = p.hipR.rotation.x = -1.45; p.kneeL.rotation.x = p.kneeR.rotation.x = 1.45; }
    if (this.pose === 'laugh') { p.torso.rotation.x = .12 + Math.abs(Math.sin(this.t * 8)) * .06; p.head.rotation.x = -.2 + Math.sin(this.t * 8) * .06; }
    if (this.pose === 'type') { p.hipL.rotation.x = p.hipR.rotation.x = -1.45; p.kneeL.rotation.x = p.kneeR.rotation.x = 1.45; }
    if (this.pose === 'bench') { p.hipL.rotation.x = p.hipR.rotation.x = -1.35; p.kneeL.rotation.x = p.kneeR.rotation.x = 1.45; }
    if (this.pose === 'squat') { p.hipL.rotation.x = p.hipR.rotation.x = -1.25 * rep; p.kneeL.rotation.x = p.kneeR.rotation.x = 1.9 * rep; p.torso.rotation.x = .5 * rep; p.body.position.y = -.36 * rep; p.body.position.z = -.12 * rep; }
    else if (p.body.position.y) { p.body.position.y = 0; p.body.position.z = 0; }
    if (this.pose === 'spot') { p.torso.rotation.x = lerp(p.torso.rotation.x, .35); }
    if (this.pose === 'hurt') { p.hipR.rotation.x = -1.3; p.kneeR.rotation.x = 1.9; p.hipL.rotation.x = -.15; p.kneeL.rotation.x = .2; p.torso.rotation.x = .35 + Math.sin(this.t * 3) * .05; p.head.rotation.x = .3; }
    if (this.pose === 'golf') { p.torso.rotation.x = .32 - .12 * gf; p.torso.rotation.y = -1.25 * gb + 1.35 * gf; p.kneeL.rotation.x = p.kneeR.rotation.x = .22; p.hipL.rotation.x = p.hipR.rotation.x = -.12; p.head.rotation.x = .35 - .3 * gf; }
    if (this.pose === 'bend') { p.torso.rotation.x = lerp(p.torso.rotation.x, .9); p.shL.rotation.x = p.shR.rotation.x = -1.2; }
    if (this.air) { p.hipL.rotation.x = lerp(p.hipL.rotation.x, -.5); p.kneeL.rotation.x = lerp(p.kneeL.rotation.x, .9); p.hipR.rotation.x = lerp(p.hipR.rotation.x, .2); }
  }
}
