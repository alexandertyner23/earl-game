// Golf at Lakeside Memorial: a round with Alex (the front nine). Three-click swing meter, real ball flight with drag,
// wind and curve, bounce and roll by surface, trees that knock the ball down, water and lost balls with penalties,
// putting with a cup that can lip out. Alex plays alongside you and keeps his own card.
import * as THREE from 'three';
import { HOLES, surfaceAt, treesNear, holeDist, YD, BOUNDS } from './course.js';
import { makePerson } from './people.js';

const G = 9.8, DRAG = .0023, DT = 1 / 120, CUP = .054;
const CLUBS = [
  { id: 'D', name: 'Driver', carry: 212, loft: 12 },
  { id: '3W', name: '3 Wood', carry: 192, loft: 15 },
  { id: '5I', name: '5 Iron', carry: 163, loft: 21 },
  { id: '7I', name: '7 Iron', carry: 140, loft: 28 },
  { id: '9I', name: '9 Iron', carry: 116, loft: 36 },
  { id: 'PW', name: 'Pitching wedge', carry: 95, loft: 42 },
  { id: 'SW', name: 'Sand wedge', carry: 66, loft: 52 },
  { id: 'P', name: 'Putter', carry: 0, loft: 0 },
];
const PUTT_MAX = 6.2; // m/s: about 30 m of roll on the green at full power
const ROLL = { green: .62, fringe: 1.7, fairway: 2.3, tee: 2.3, rough: 5.5, sand: 14, trees: 8, water: 99 };
const BOUNCE = { green: [.22, .55], fringe: [.2, .5], fairway: [.3, .62], tee: [.3, .62], rough: [.14, .34], sand: [0, .08], trees: [.1, .3] };
const LIE_MULT = { tee: 1, fairway: 1, fringe: .96, green: 1, rough: .84, sand: .58, trees: .5 };
const LIE_NAME = { tee: 'Tee box', fairway: 'Fairway', fringe: 'Fringe', green: 'Green', rough: 'Rough', sand: 'Bunker', trees: 'Trees' };
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const yds = (m) => Math.round(m / YD);
const ALEX_LINES = {
  1: ['Alex', 'Watch this. (He bombs it down the middle.) Your turn, head manager.'],
  2: ['Alex', 'Dogleg left. I\'m just gonna hit it over the trees. Don\'t try that.'],
  3: ['Alex', 'Six-ten. Number one handicap. I can get there in two.'],
  4: ['Alex', 'Pond\'s on the left. Only matters if you\'re short. I\'m never short.'],
  5: ['Alex', 'Hips first, then hands. Golf\'s just a jump shot sideways.'],
  6: ['Alex', 'Par three. Smooth eight iron. Watch it, watch it... yeah.'],
  7: ['Alex', 'You\'re actually not bad. I\'m still winning, but you\'re not bad.'],
  8: ['Alex', 'All carry over the water. Commit to it. I always do.'],
  9: ['Alex', 'Home hole. Loser buys at the grill. Just saying.'],
};

export class GolfGame {
  constructor({ scene, camera, audio, area, subtitle, isTouch }) {
    Object.assign(this, { scene, camera, audio, A: area, subtitle, isTouch: isTouch || (() => false) });
    this.active = false; this.o = area.offset;
    this.v0cache = new Map();
    this.buildHud();
    // the ball, its shadow, the aim marker
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(.0214 * 2.2, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .3 })); // drawn a little big so you can see it
    this.ball.castShadow = true;
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(.07, 12), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .35 })); this.shadow.rotation.x = -Math.PI / 2;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 3, 40), new THREE.MeshBasicMaterial({ color: '#f2c21b', transparent: true, opacity: .75, depthTest: false })); this.ring.rotation.x = -Math.PI / 2; this.ring.renderOrder = 5;
    this.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#f2c21b', transparent: true, opacity: .6, depthTest: false })); this.line.renderOrder = 5;
    this.trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55 }));
    this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3();
  }

  /* ------------------------------------------------------------ HUD */
  buildHud() {
    const css = document.createElement('style');
    css.textContent = `#golfHud{position:fixed;inset:0;pointer-events:none;z-index:7;font-family:Inter,sans-serif;color:#f2f0e7}#golfHud.hide,#golfCard.hide{display:none}
#golfHud .panel{position:absolute;background:rgba(16,24,22,.82);border:1px solid rgba(200,166,101,.45);border-radius:10px;padding:10px 14px;box-shadow:0 4px 18px rgba(0,0,0,.4)}
#golfHud .hole{left:18px;top:18px;min-width:230px}#golfHud .hole b{font:700 30px Oswald,sans-serif;letter-spacing:.03em;color:#f2f0e7}#golfHud .hole small{display:block;color:#C8A665;font:600 13px Inter;letter-spacing:.06em;text-transform:uppercase}
#golfHud .hole .row{display:flex;gap:14px;margin-top:6px;font-size:14px;color:#d8d5cc}#golfHud .hole .row span b{font:700 17px Oswald;color:#fff}
#golfHud .score{right:18px;top:18px;font-size:14px}#golfHud .score td{padding:2px 7px;text-align:center}#golfHud .score td:first-child{text-align:left;color:#C8A665;font-weight:700}
#golfHud .map{right:18px;top:110px;padding:6px}#golfHud canvas{display:block;border-radius:6px}
#golfHud .bottom{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:auto}
#golfHud .meter{position:relative;width:min(440px,80vw);height:26px;border-radius:13px;background:linear-gradient(90deg,#1b2a24,#2f5a2c 60%,#c8a665 92%,#b2342b);border:2px solid rgba(242,240,231,.8)}
#golfHud .meter .zero{position:absolute;left:12%;top:-4px;bottom:-4px;width:3px;background:#fff}#golfHud .meter .sweet{position:absolute;left:10.5%;width:3%;top:0;bottom:0;background:rgba(82,200,140,.75)}
#golfHud .meter .full{position:absolute;left:92%;top:-4px;bottom:-4px;width:2px;background:#f2f0e7}#golfHud .meter .pw{position:absolute;top:-6px;bottom:-6px;width:3px;background:#f2c21b;display:none}
#golfHud .meter .mk{position:absolute;top:-7px;bottom:-7px;width:6px;margin-left:-3px;border-radius:3px;background:#fff;box-shadow:0 0 8px #fff}
#golfHud .info{display:flex;gap:10px;align-items:center;font-size:14px}#golfHud .info .club{font:700 18px Oswald;letter-spacing:.04em}
#golfHud button{pointer-events:auto;background:rgba(16,24,22,.9);color:#f2f0e7;border:1px solid rgba(200,166,101,.6);border-radius:8px;padding:7px 12px;font:700 14px Inter;cursor:pointer}
#golfHud .swing{font:700 18px Oswald;letter-spacing:.06em;padding:10px 26px;background:#1d3b30}
#golfHud .msg{position:absolute;left:50%;top:22%;transform:translateX(-50%);font:700 44px Oswald;letter-spacing:.04em;text-shadow:0 3px 12px rgba(0,0,0,.7);opacity:0;transition:opacity .3s;white-space:nowrap}
#golfHud .help{font-size:12px;color:#cfd8d2;text-shadow:0 1px 3px #000}
#golfCard{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(5,10,8,.55);z-index:8;font-family:Inter,sans-serif;color:#f2f0e7}
#golfCard .card{background:#f4f0e2;color:#1d2a24;border-radius:12px;padding:20px 24px;box-shadow:0 10px 40px rgba(0,0,0,.5);max-width:94vw;overflow:auto}
#golfCard h2{margin:0 0 4px;font:700 26px Oswald;letter-spacing:.04em;color:#1d3b30}#golfCard p{margin:0 0 12px;color:#55605a}
#golfCard table{border-collapse:collapse;font-size:15px}#golfCard td,#golfCard th{border:1px solid #c9c2ab;padding:5px 9px;text-align:center;min-width:28px}#golfCard th{background:#1d3b30;color:#f2f0e7;font:600 13px Inter}
#golfCard td:first-child{text-align:left;font-weight:700}#golfCard .under{color:#b2342b;font-weight:700}#golfCard .cur{background:#fff3c4}
#golfCard button{margin-top:14px;background:#1d3b30;color:#fff;border:0;border-radius:8px;padding:10px 20px;font:700 16px Oswald;letter-spacing:.05em;cursor:pointer}`;
    document.head.append(css);
    const h = this.hud = document.createElement('div'); h.id = 'golfHud'; h.className = 'hide';
    h.innerHTML = `<div class="panel hole"><small id="gHoleSub">Lakeside Memorial</small><b id="gHole">Hole 1</b><div class="row"><span>Par <b id="gPar">4</b></span><span><b id="gYds">394</b> yds</span><span>Hcp <b id="gHcp">5</b></span></div>
      <div class="row"><span>Stroke <b id="gStroke">1</b></span><span>To pin <b id="gPin">0</b> yds</span></div><div class="row"><span id="gLie">Tee box</span><span id="gWind">Calm</span></div></div>
      <div class="panel score"><table><tr><td></td><td>Thru</td><td>Score</td></tr><tr><td>Bailey</td><td id="gThruB">0</td><td id="gTotB">E</td></tr><tr><td>Alex</td><td id="gThruA">0</td><td id="gTotA">E</td></tr></table></div>
      <div class="panel map"><canvas id="gMap" width="170" height="250"></canvas></div>
      <div class="msg" id="gMsg"></div>
      <div class="bottom"><div class="info"><button data-g="club-">◀</button><span class="club" id="gClub">Driver</span><button data-g="club+">▶</button><span id="gCarry">212 yds</span></div>
        <div class="meter" id="gMeter"><div class="sweet"></div><div class="zero"></div><div class="full"></div><div class="pw" id="gPw"></div><div class="mk" id="gMk"></div></div>
        <div class="info"><button data-g="left">⟲ Aim</button><button class="swing" data-g="swing">SWING</button><button data-g="right">Aim ⟳</button><button data-g="card">Card</button></div>
        <div class="help" id="gHelp">A / D aim · W / S club · Space or click: swing (power, then accuracy at the green line) · Tab: scorecard</div></div>`;
    document.body.append(h);
    const c = this.cardEl = document.createElement('div'); c.id = 'golfCard'; c.className = 'hide'; document.body.append(c);
    const $ = (id) => h.querySelector('#' + id); this.$ = $;
    h.addEventListener('pointerdown', e => { const b = e.target.closest('[data-g]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const k = b.dataset.g;
      if (k === 'club-') this.club(-1); if (k === 'club+') this.club(1); if (k === 'swing') this.press(true); if (k === 'card') this.showCard(false);
      if (k === 'left' || k === 'right') { this.turning = k === 'left' ? 1 : -1; const up = () => { this.turning = 0; removeEventListener('pointerup', up); }; addEventListener('pointerup', up); } });
  }
  msg(text, ms = 1800) { const m = this.$('gMsg'); m.textContent = text; m.style.opacity = 1; clearTimeout(this.msgT); this.msgT = setTimeout(() => m.style.opacity = 0, ms); }

  /* ------------------------------------------------------------ round */
  start({ holes = [1, 2, 3, 4, 5, 6, 7, 8, 9], partnerLook, baileyLook, onEnd }) {
    this.active = true; this.onEnd = onEnd; this.alexFixed = false; this.holes = holes.map(n => HOLES[n - 1]); this.hi = 0;
    this.card = this.holes.map(h => ({ n: h.n, par: h.par, b: null, a: null }));
    const g = this.A.group;
    for (const m of [this.ball, this.shadow, this.ring, this.line, this.trail]) g.add(m);
    this.bailey = makePerson(baileyLook); g.add(this.bailey.root);
    this.alex = makePerson(partnerLook); g.add(this.alex.root); this.alex.pose = 'arms';
    this.clubMesh = new THREE.Group(); const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .95, 5), new THREE.MeshStandardMaterial({ color: '#9aa3a8', metalness: .8, roughness: .3 })); shaft.position.y = -.47; this.clubMesh.add(shaft);
    const head = new THREE.Mesh(new THREE.BoxGeometry(.1, .05, .06), new THREE.MeshStandardMaterial({ color: '#2a2d31', metalness: .6 })); head.position.set(.03, -.95, 0); this.clubMesh.add(head);
    this.bailey.p.elR.add(this.clubMesh); this.clubMesh.position.set(0, -.28, .03);
    this.hud.classList.remove('hide');
    this.beginHole();
  }
  stop() {
    this.active = false; this.hud.classList.add('hide'); this.cardEl.classList.add('hide');
    for (const m of [this.ball, this.shadow, this.ring, this.line, this.trail]) m.parent?.remove(m);
    this.bailey?.root.parent?.remove(this.bailey.root); this.alex?.root.parent?.remove(this.alex.root);
  }
  get hole() { return this.holes[this.hi]; }
  beginHole() {
    const h = this.hole;
    this.strokes = 0; this.pos = new THREE.Vector3(h.tee[0], 0, h.tee[1]); this.prev = this.pos.clone(); this.lie = 'tee';
    const wa = Math.random() * Math.PI * 2, ws = Math.random() < .2 ? 0 : rnd(1, 5.5); this.wind = new THREE.Vector3(Math.sin(wa) * ws, 0, Math.cos(wa) * ws);
    this.$('gHole').textContent = `Hole ${h.n}`; this.$('gHoleSub').textContent = h.name ? `Lakeside Memorial · ${h.name}` : 'Lakeside Memorial';
    this.$('gPar').textContent = h.par; this.$('gYds').textContent = h.yds; this.$('gHcp').textContent = h.hcp;
    const mph = Math.round(ws * 2.237); this.$('gWind').textContent = mph ? `Wind ${mph} mph ${this.arrow(wa)}` : 'Calm';
    // Alex's score for the hole: he's an athlete, and it shows. Mostly pars, plenty of birdies, the odd bogey
    const r = Math.random(); this.card[this.hi].a = h.par + (r < .05 && h.par === 5 ? -2 : r < .38 ? -1 : r < .9 ? 0 : 1);
    this.drawMap(); this.placeBall(); this.setAimDefault(); this.autoClub();
    this.phase = 'intro'; this.t = 0;
    const L = ALEX_LINES[h.n]; if (L) setTimeout(() => this.active && this.subtitle(L[0], L[1], 3600), 900);
    this.updateHud();
  }
  arrow(a) { // which way the wind blows, relative to the screen-north of the hole
    const rel = a - Math.atan2(this.hole.greenC[0] - this.hole.tee[0], this.hole.greenC[1] - this.hole.tee[1]);
    return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round(rel / (Math.PI / 4)) % 8) + 8) % 8];
  }
  setAimDefault() {
    const h = this.hole, p = this.pos, pin = h.pin;
    // aim at the corner of a dogleg when the straight line to the pin runs through the trees
    let tx = pin[0], tz = pin[1];
    const mid = [(p.x + pin[0]) / 2, (p.z + pin[1]) / 2];
    if (holeDist(h, mid[0], mid[1]) > 26 && Math.hypot(p.x - h.corner[0], p.z - h.corner[1]) > 40) { tx = h.corner[0]; tz = h.corner[1]; }
    this.aim = Math.atan2(tx - p.x, tz - p.z); this.target = [tx, tz];
  }
  toPin() { return Math.hypot(this.hole.pin[0] - this.pos.x, this.hole.pin[1] - this.pos.z); }
  autoClub() {
    if (this.lie === 'green' || (this.lie === 'fringe' && this.toPin() < 18)) { this.ci = 7; return; }
    const d = Math.hypot(this.target[0] - this.pos.x, this.target[1] - this.pos.z) / (LIE_MULT[this.lie] || 1);
    let ci = 0; for (let i = 0; i < 7; i++) if (CLUBS[i].carry >= d) ci = i; // the shortest club that still gets there (driver when nothing does)
    if (this.lie === 'sand') ci = Math.max(ci, 6);
    if (this.lie !== 'tee' && ci === 0) ci = 1; // no driver off the deck
    this.ci = ci;
  }
  club(d) { if (this.phase !== 'aim') return; this.ci = clamp(this.ci + d, (this.lie === 'tee' ? 0 : 1), 7); this.updateHud(); }

  /* ------------------------------------------------------------ input */
  key(code, down) {
    if (!this.active) return false;
    if (code === 'KeyA' || code === 'ArrowLeft') { this.turning = down ? 1 : (this.turning === 1 ? 0 : this.turning); return true; }
    if (code === 'KeyD' || code === 'ArrowRight') { this.turning = down ? -1 : (this.turning === -1 ? 0 : this.turning); return true; }
    if (!down) return false;
    if (code === 'KeyW' || code === 'ArrowUp' || code === 'KeyE') { this.club(-1); return true; }
    if (code === 'KeyS' || code === 'ArrowDown' || code === 'KeyQ') { this.club(1); return true; }
    if (code === 'Space' || code === 'Enter' || code === 'KeyF') { this.press(true); return true; }
    if (code === 'Tab' || code === 'KeyC') { this.showCard(false); return true; }
    return false;
  }
  look(dx) { if (this.phase === 'aim') this.aim -= dx * .0016; }
  press(down) {
    if (!down || !this.active) return;
    if (!this.cardEl.classList.contains('hide')) { this.cardEl.querySelector('button')?.click(); return; }
    if (this.phase === 'intro') { this.t = 99; return; }
    if (this.phase === 'aim') { this.phase = 'power'; this.m = 0; this.dir = 1; this.$('gPw').style.display = 'none'; return; }
    if (this.phase === 'power') { this.power = Math.max(.04, this.m); this.$('gPw').style.display = 'block'; this.$('gPw').style.left = (12 + this.power * 80) + '%';
      if (this.ci === 7) { this.acc = rnd(-.012, .012); this.swing(); } else { this.phase = 'acc'; this.dir = -1; } return; }
    if (this.phase === 'acc') { this.acc = this.m; this.swing(); return; }
  }

  /* ------------------------------------------------------------ the shot */
  v0For(c, carry, loft) { // initial speed that carries `carry` metres at `loft` degrees with drag (cached)
    const key = c.id + Math.round(carry) + '|' + Math.round(loft);
    if (this.v0cache.has(key)) return this.v0cache.get(key);
    let lo = 5, hi = 95;
    for (let k = 0; k < 26; k++) { const v = (lo + hi) / 2; if (this.flatCarry(v, loft) < carry) lo = v; else hi = v; }
    this.v0cache.set(key, lo); return lo;
  }
  flatCarry(v, loft) { const a = loft * Math.PI / 180; let x = 0, y = 0, vx = v * Math.cos(a), vy = v * Math.sin(a); for (let i = 0; i < 2400; i++) { const s = Math.hypot(vx, vy); vx -= DRAG * s * vx * DT; vy -= (G + DRAG * s * vy) * DT; x += vx * DT; y += vy * DT; if (y < 0 && i > 2) return x; } return x; }
  swing() {
    const c = CLUBS[this.ci], h = this.hole; this.strokes++; this.prev = this.pos.clone(); this.prevLie = this.lie;
    const over = Math.max(0, this.power - 1), err = clamp(this.acc + over * (Math.random() < .5 ? -1 : 1) * .6, -.2, .2);
    const dir = this.aim + err * (c.id === 'P' ? .9 : 1.5) + rnd(-.01, .01);
    this.swingT = 0; this.phase = 'flight'; this.ring.visible = false; this.line.visible = false;
    if (c.id === 'P') {
      const sp = PUTT_MAX * Math.min(1, this.power) ** 1.1;
      this.vel = new THREE.Vector3(Math.sin(dir) * sp, 0, Math.cos(dir) * sp); this.air = false; this.audio.sfx('putt', { v: this.power });
    } else {
      let lie = LIE_MULT[this.lie] || 1; if (this.lie === 'sand' && c.id === 'SW') lie = .86;
      const loft = c.loft + (this.lie === 'rough' ? 2 : 0) + (this.lie === 'sand' ? 4 : 0);
      const carry = c.carry * Math.min(this.power, 1.05) * lie * (1 + rnd(-.025, .025));
      const v = this.v0For(c, carry, loft), a = loft * Math.PI / 180;
      this.vel = new THREE.Vector3(Math.sin(dir) * Math.cos(a) * v, Math.sin(a) * v, Math.cos(dir) * Math.cos(a) * v);
      this.curve = err * 26 * (c.id === 'D' ? 1.3 : 1); // sidespin: a hook or a slice curves the ball in the air
      this.side = new THREE.Vector3(Math.cos(dir), 0, -Math.sin(dir)); // to the golfer's right
      this.air = true; this.pos.y = .02; this.audio.sfx('golfHit', { v: this.power });
      const ae = Math.abs(err); this.msg(ae < .03 ? 'Pure' : ae < .08 ? (err < 0 ? 'A little draw' : 'A little fade') : (err < 0 ? 'Hooked it' : 'Sliced it'), 1400);
    }
    this.trailPts = [this.pos.clone()];
    this.flightT = 0;
  }
  step(dt) { // one physics step for the ball
    const b = this.pos, v = this.vel, h = this.hole;
    if (this.air) {
      const s = v.length();
      v.x -= (DRAG * s * v.x - this.wind.x * .05 + (this.side ? this.side.x * this.curve * .035 * Math.min(1, this.flightT * 1.5) : 0)) * dt;
      v.z -= (DRAG * s * v.z - this.wind.z * .05 + (this.side ? this.side.z * this.curve * .035 * Math.min(1, this.flightT * 1.5) : 0)) * dt;
      v.y -= (G + DRAG * s * v.y) * dt;
      b.addScaledVector(v, dt);
      // trees knock it down
      for (const t of treesNear(b.x, b.z)) {
        const dx = b.x - t.x, dz = b.z - t.z, hd = Math.hypot(dx, dz);
        const hit = t.k === 0 ? Math.hypot(hd, b.y - 6.6 * t.s) < 4.4 * t.s : (b.y > 1.8 * t.s && b.y < 10.4 * t.s && hd < 2.6 * t.s * (1 - (b.y - 1.8 * t.s) / (8.6 * t.s)));
        const trunk = hd < .4 * t.s && b.y < 5 * t.s;
        if ((hit || trunk) && !this.treeHit) { this.treeHit = true; v.multiplyScalar(.22); v.x += rnd(-1, 1); v.z += rnd(-1, 1); v.y = Math.min(v.y, 0); this.audio.sfx('golfLand', { v: .4 }); this.msg('Off the tree', 1200); }
      }
      if (b.y <= 0) {
        b.y = 0; const surf = surfaceAt(b.x, b.z, h);
        if (surf === 'water') return this.splash();
        const [e, keep] = BOUNCE[surf] || BOUNCE.rough; this.audio.sfx('golfLand', { v: Math.min(1, -v.y / 20), sand: surf === 'sand' });
        if (-v.y * e > 1.2) { v.y = -v.y * e; v.x *= keep; v.z *= keep; }
        else { v.y = 0; v.x *= keep; v.z *= keep; this.air = false; }
      }
      return;
    }
    // rolling
    const surf = surfaceAt(b.x, b.z, h); const sp = Math.hypot(v.x, v.z);
    if (surf === 'water') return this.splash();
    // the cup
    const px = h.pin[0] - b.x, pz = h.pin[1] - b.z, pd = Math.hypot(px, pz);
    if (pd < CUP + .02 && sp < 1.55) return this.holed();
    if (pd < CUP + .04 && sp < 2.6 && !this.lipped) { this.lipped = true; const a = Math.atan2(v.x, v.z) + rnd(-.9, .9); v.x = Math.sin(a) * sp * .55; v.z = Math.cos(a) * sp * .55; this.msg('Lipped out!', 1200); this.audio.sfx('cup'); }
    const dec = (ROLL[surf] || 3) * dt;
    if (sp <= dec) { v.set(0, 0, 0); return this.rest(); }
    v.x -= v.x / sp * dec; v.z -= v.z / sp * dec; b.x += v.x * dt; b.z += v.z * dt;
    if (b.x < BOUNDS.minX || b.x > BOUNDS.maxX || b.z < BOUNDS.minZ || b.z > BOUNDS.maxZ) { v.set(0, 0, 0); return this.lost('Out of bounds'); }
  }
  // water: a drop behind the hazard, keeping the point where it went in between you and the hole (one-stroke penalty)
  splash() {
    this.audio.sfx('splash'); this.vel.set(0, 0, 0); this.msg('In the water · +1 · drop', 2000);
    const h = this.hole, P = this.pos.clone(), dx = h.pin[0] - P.x, dz = h.pin[1] - P.z, L = Math.hypot(dx, dz) || 1; let drop = null;
    for (let k = 1; k < 140; k++) { const x = P.x - dx / L * k, z = P.z - dz / L * k, sf = surfaceAt(x, z, h); if (sf !== 'water') { const x2 = x - dx / L * 4, z2 = z - dz / L * 4, s2 = surfaceAt(x2, z2, h); if (s2 !== 'water' && s2 !== 'trees') drop = new THREE.Vector3(x2, 0, z2); break; } }
    this.penalty(drop);
  }
  lost(why) { this.msg(`${why} · +1`, 2000); this.penalty(null); }
  penalty(drop) {
    this.strokes++; this.phase = 'wait'; this.t = 0;
    if (this.strokes >= 10) { this.card[this.hi].b = 10; this.after = () => { this.msg('Pick it up', 1600); this.showCard(true); }; return; }
    this.after = () => { if (drop) { this.pos.copy(drop); this.lie = surfaceAt(drop.x, drop.z, this.hole); } else { this.pos.copy(this.prev); this.lie = this.prevLie; } this.nextShot(); };
  }
  holed() {
    this.vel.set(0, 0, 0); this.pos.set(this.hole.pin[0], -.05, this.hole.pin[1]); this.audio.sfx('cup');
    const d = this.strokes - this.hole.par, names = { '-3': 'Albatross!', '-2': 'Eagle!', '-1': 'Birdie!', 0: 'Par', 1: 'Bogey', 2: 'Double bogey' };
    this.msg(this.strokes === 1 ? 'HOLE IN ONE!' : names[d] || `+${d}`, 2600);
    this.card[this.hi].b = this.strokes; this.phase = 'wait'; this.t = -1;
    const reactions = d < 0 ? ['Okay! Look at you.', 'Birdie? Fine. I still got you.', 'Respect.'] : d === 0 ? ['Solid par.', 'That\'ll play.', 'Nice. Steady.'] : ['Shake it off.', 'Next hole, next hole.', 'Even pros do that. Not me, but pros.'];
    this.subtitle('Alex', reactions[Math.floor(Math.random() * reactions.length)], 2200);
    this.after = () => this.showCard(true);
  }
  rest() {
    const h = this.hole; this.lie = surfaceAt(this.pos.x, this.pos.z, h);
    if (this.lie === 'trees' && holeDist(h, this.pos.x, this.pos.z) > 46) return this.lost('Lost in the woods');
    if (this.strokes >= 10) { this.card[this.hi].b = 10; this.msg('Pick it up', 1600); this.phase = 'wait'; this.t = 0; this.after = () => this.showCard(true); return; }
    this.phase = 'wait'; this.t = .3; this.after = () => this.nextShot();
  }
  nextShot() { this.lipped = false; this.treeHit = false; this.placeBall(); this.setAimDefault(); this.autoClub(); this.phase = 'aim'; this.updateHud(); }
  placeBall() { this.pos.y = 0; this.ball.position.set(this.pos.x, .05, this.pos.z); this.shadow.position.set(this.pos.x, .035, this.pos.z); this.trail.visible = false; }

  /* ------------------------------------------------------------ scorecard */
  showCard(advance) {
    // on the last hole Alex closes it out: he always finishes ahead of you (as long as golf allows)
    if (advance && this.hi === this.holes.length - 1 && !this.alexFixed) { this.alexFixed = true; const c0 = this.card, b = c0.reduce((s, r) => s + (r.b ?? 0), 0), aPrev = c0.slice(0, -1).reduce((s, r) => s + r.a, 0), last = c0[c0.length - 1];
      last.a = Math.max(last.par - 2, Math.min(last.a, b - aPrev - 1 - Math.floor(Math.random() * 2))); }
    const c = this.card, tot = (k) => c.reduce((s, r) => s + (r[k] ?? 0), 0), parT = c.reduce((s, r) => s + r.par, 0);
    const cell = (r, k) => r[k] == null ? '' : `<span class="${r[k] < r.par ? 'under' : ''}">${r[k]}</span>`;
    const done = this.hi >= this.holes.length - 1 && advance;
    this.cardEl.innerHTML = `<div class="card"><h2>${done ? 'Front nine: final' : 'Scorecard'}</h2><p>Lakeside Memorial · par 70 · 6,756 yards (black tees)</p><table>
      <tr><th>Hole</th>${c.map((r, i) => `<th class="${i === this.hi ? 'cur' : ''}">${r.n}</th>`).join('')}<th>Out</th></tr>
      <tr><td>Yards</td>${this.holes.map(h => `<td>${h.yds}</td>`).join('')}<td>${this.holes.reduce((s, h) => s + h.yds, 0)}</td></tr>
      <tr><td>Hcp</td>${this.holes.map(h => `<td>${h.hcp}</td>`).join('')}<td></td></tr>
      <tr><td>Par</td>${c.map(r => `<td>${r.par}</td>`).join('')}<td>${parT}</td></tr>
      <tr><td>Bailey</td>${c.map(r => `<td>${cell(r, 'b')}</td>`).join('')}<td>${tot('b') || ''}</td></tr>
      <tr><td>Alex</td>${c.map((r, i) => `<td>${r.b != null || i < this.hi ? cell(r, 'a') : ''}</td>`).join('')}<td>${c.filter((r, i) => r.b != null).reduce((s, r) => s + r.a, 0) || ''}</td></tr></table>
      <button>${!advance ? 'Back to the round' : done ? 'Head to the clubhouse' : `On to hole ${this.holes[this.hi + 1].n}`}</button></div>`;
    this.cardEl.classList.remove('hide'); this.cardOpen = true;
    this.cardEl.querySelector('button').onclick = () => { this.cardEl.classList.add('hide'); this.cardOpen = false; if (!advance) return; if (done) return this.finish(); this.hi++; this.beginHole(); };
  }
  finish() {
    const b = this.card.reduce((s, r) => s + r.b, 0), a = this.card.reduce((s, r) => s + r.a, 0), par = this.card.reduce((s, r) => s + r.par, 0);
    this.stop(); this.onEnd?.({ bailey: b, alex: a, par });
  }

  /* ------------------------------------------------------------ HUD bits */
  updateHud() {
    const c = CLUBS[this.ci]; this.$('gClub').textContent = c.name;
    this.$('gCarry').textContent = c.id === 'P' ? `${Math.round(this.toPin() * 3.28)} ft to the cup` : `${yds(c.carry * (LIE_MULT[this.lie] || 1))} yds carry`;
    this.$('gStroke').textContent = this.strokes + 1; this.$('gPin').textContent = yds(this.toPin()); this.$('gLie').textContent = LIE_NAME[this.lie] || this.lie;
    const thru = this.card.filter(r => r.b != null), toPar = (k) => { const v = thru.reduce((s, r) => s + r[k] - r.par, 0); return v === 0 ? 'E' : v > 0 ? '+' + v : '' + v; };
    this.$('gThruB').textContent = thru.length; this.$('gThruA').textContent = thru.length; this.$('gTotB').textContent = toPar('b'); this.$('gTotA').textContent = toPar('a');
    this.$('gHelp').textContent = this.isTouch() ? 'Aim buttons to turn · ◀ ▶ club · SWING: tap once to start, again for power, again on the green line' : (c.id === 'P' ? 'A / D aim · Space or click to start, again to set the power' : 'A / D aim · W / S club · Space or click: start, set power, then hit the green line');
  }
  drawMap() { // a little top-down map of the hole
    const h = this.hole, cv = this.$('gMap'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
    const pts = [...h.path, h.pin], xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const ang = Math.atan2(h.greenC[0] - h.tee[0], h.greenC[1] - h.tee[1]); // rotate so the green is at the top
    const span = Math.max(80, Math.hypot(h.greenC[0] - h.tee[0], h.greenC[1] - h.tee[1]) + 70), sc = (H - 20) / span;
    this.mapT = (x, z) => { const dx = x - cx, dz = z - cz, c = Math.cos(-ang + Math.PI), s = Math.sin(-ang + Math.PI); const rx = dx * c - dz * s, rz = dx * s + dz * c; return [W / 2 + rx * sc, H / 2 + rz * sc]; };
    const T = this.mapT; this.mapBase = () => {
      g.fillStyle = '#3f652c'; g.fillRect(0, 0, W, H);
      g.lineCap = 'round'; g.strokeStyle = '#7db556'; g.lineWidth = Math.max(6, (h.fw || 8) * 2 * sc); g.beginPath(); h.path.forEach((p, i) => { const [x, y] = T(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
      for (const w of h.water) { const [x, y] = T(w.c[0], w.c[1]); g.fillStyle = '#3b6d8c'; g.beginPath(); g.ellipse(x, y, Math.max(3, w.rx * sc), Math.max(3, w.rz * sc), -w.ang + ang, 0, 7); g.fill(); }
      for (const b of h.bunkers) { const [x, y] = T(b.c[0], b.c[1]); g.fillStyle = '#e6d3a1'; g.beginPath(); g.ellipse(x, y, Math.max(2, b.rx * sc), Math.max(2, b.rz * sc), 0, 0, 7); g.fill(); }
      { const [x, y] = T(h.green.x, h.green.z); g.fillStyle = '#9fd47a'; g.beginPath(); g.ellipse(x, y, h.green.rx * sc + 1, h.green.rz * sc + 1, 0, 0, 7); g.fill(); }
      { const [x, y] = T(h.tee[0], h.tee[1]); g.fillStyle = '#c8e0a0'; g.fillRect(x - 3, y - 3, 6, 6); }
      { const [x, y] = T(h.pin[0], h.pin[1]); g.fillStyle = '#e0541f'; g.fillRect(x, y - 8, 1.5, 8); g.fillRect(x + 1, y - 8, 5, 3); }
    };
  }
  drawMapLive() {
    if (!this.mapBase) return; const g = this.$('gMap').getContext('2d'); this.mapBase(); const T = this.mapT;
    const [bx, by] = T(this.pos.x, this.pos.z); g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, 3, 0, 7); g.fill();
    if (this.phase === 'aim' || this.phase === 'power' || this.phase === 'acc') { const c = CLUBS[this.ci], d = c.id === 'P' ? this.toPin() : c.carry * (LIE_MULT[this.lie] || 1); const [ex, ey] = T(this.pos.x + Math.sin(this.aim) * d, this.pos.z + Math.cos(this.aim) * d); g.strokeStyle = '#f2c21b'; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(ex, ey, 4, 0, 7); g.stroke(); }
  }

  /* ------------------------------------------------------------ per frame */
  update(dt, keys) {
    if (!this.active) return;
    this.t += dt; const h = this.hole, o = this.o;
    if (this.turning && this.phase === 'aim') this.aim += this.turning * dt * (CLUBS[this.ci].id === 'P' ? .35 : .8);
    // the meter
    const mk = this.$('gMk');
    if (this.phase === 'power') { this.m += this.dir * dt / 1.05; if (this.m >= 1.08) { this.m = 1.08; this.dir = -1; } if (this.m < 0 && this.dir < 0) { this.phase = 'aim'; this.m = 0; } }
    if (this.phase === 'acc') { this.m -= dt / .7; if (this.m < -.15) { this.acc = -.15; this.swing(); } }
    mk.style.left = (12 + clamp(this.phase === 'acc' ? this.m : (this.m ?? 0), -.15, 1.08) * 80) + '%';
    if (this.phase === 'aim' || this.phase === 'intro') { mk.style.left = '12%'; this.$('gPw').style.display = 'none'; }
    // the ball
    if (this.phase === 'flight') {
      this.flightT += dt; let acc = dt; while (acc > 0 && this.phase === 'flight') { this.step(Math.min(DT, acc)); acc -= DT; }
      if (this.phase === 'flight') { this.trailPts.push(this.pos.clone()); if (this.trailPts.length > 400) this.trailPts.shift(); }
      this.trail.geometry.setFromPoints(this.trailPts.map(p => new THREE.Vector3(p.x, p.y + .05, p.z))); this.trail.visible = CLUBS[this.ci].id !== 'P';
      if (this.flightT > 30 && this.phase === 'flight') { this.vel.set(0, 0, 0); this.rest(); }
    }
    if (this.phase === 'wait' && (this.t += dt) > 1.4) { this.phase = 'busy'; const f = this.after; this.after = null; f?.(); }
    this.ball.position.set(this.pos.x, Math.max(.05, this.pos.y + .05), this.pos.z); this.shadow.position.set(this.pos.x, .035, this.pos.z); this.ball.visible = this.pos.y > -.02;
    // Bailey at address, Alex waiting off to the side
    const aim = this.phase === 'flight' || this.phase === 'wait' ? this.shotAim ?? this.aim : this.aim; if (this.phase === 'aim') this.shotAim = this.aim;
    const yf = aim - Math.PI / 2, f = [Math.sin(yf), Math.cos(yf)], putt = CLUBS[this.ci].id === 'P';
    const bp = this.phase === 'flight' || this.phase === 'wait' ? this.prev : this.pos;
    this.bailey.root.position.set(bp.x - f[0] * (putt ? .5 : .7), 0, bp.z - f[1] * (putt ? .5 : .7)); this.bailey.root.rotation.y = yf;
    if (this.phase === 'power' || this.phase === 'acc') this.swingT = -Math.min(1, Math.max(0, this.m)) * (putt ? .35 : 1);
    else if (this.phase === 'flight' || this.phase === 'wait') this.swingT = Math.min(1, (this.swingT ?? 0) + dt * 5) * (putt ? .4 : 1);
    else this.swingT = 0;
    this.bailey.pose = 'golf'; this.bailey.swing = this.swingT; this.bailey.update(dt);
    const sideA = aim + Math.PI * .75; this.alex.root.position.set(bp.x + Math.sin(sideA) * 5, 0, bp.z + Math.cos(sideA) * 5); this.alex.root.rotation.y = Math.atan2(bp.x - this.alex.root.position.x, bp.z - this.alex.root.position.z); this.alex.update(dt);
    // the aim line and landing ring
    const showAim = this.phase === 'aim' || this.phase === 'power' || this.phase === 'acc';
    this.ring.visible = this.line.visible = showAim;
    if (showAim) { const c = CLUBS[this.ci], d = c.id === 'P' ? Math.min(this.toPin(), 30) : c.carry * (LIE_MULT[this.lie] || 1) * (this.phase === 'aim' ? 1 : Math.max(.05, Math.min(1, this.m ?? 1)));
      const ex = this.pos.x + Math.sin(this.aim) * d, ez = this.pos.z + Math.cos(this.aim) * d; this.ring.position.set(ex, .06, ez); this.ring.scale.setScalar(c.id === 'P' ? .12 : Math.max(.6, d / 120));
      this.line.geometry.setFromPoints([new THREE.Vector3(this.pos.x, .08, this.pos.z), new THREE.Vector3(ex, .08, ez)]); }
    this.camera_(dt);
    if (this.phase === 'aim' || this.phase === 'flight') this.$('gPin').textContent = yds(this.toPin());
    if ((this.mapTick = (this.mapTick || 0) + dt) > .1) { this.mapTick = 0; this.drawMapLive(); }
    if (this.phase === 'intro' && this.t > 3.2) { this.phase = 'aim'; this.updateHud(); }
  }
  camera_(dt) {
    const o = this.o, h = this.hole, P = this.pos; let pos, look, k = Math.min(1, dt * 3);
    const putt = CLUBS[this.ci].id === 'P';
    if (this.phase === 'intro') { // a flyover from the green back to the tee
      const u = Math.min(1, this.t / 3.2), e = u * u * (3 - 2 * u), g = [h.green.x, h.green.z], t = [P.x, P.z];
      const d = [g[0] - t[0], g[1] - t[1]], L = Math.hypot(...d), n = [d[0] / L, d[1] / L];
      pos = new THREE.Vector3(g[0] + n[0] * 30 + (t[0] - n[0] * 8 - g[0] - n[0] * 30) * e, 45 - 42 * e + 2, g[1] + n[1] * 30 + (t[1] - n[1] * 8 - g[1] - n[1] * 30) * e);
      look = new THREE.Vector3(g[0] + (t[0] + n[0] * 50 - g[0]) * e, 0, g[1] + (t[1] + n[1] * 50 - g[1]) * e); k = 1;
    } else if (this.phase === 'flight' && !putt) {
      const v = this.vel, s = Math.hypot(v.x, v.z) || 1; pos = new THREE.Vector3(P.x - v.x / s * 14, Math.max(3, P.y * .6 + 4), P.z - v.z / s * 14); look = P.clone(); k = Math.min(1, dt * 2.2);
      if (this.flightT < .6) { pos = this.camPos.clone().sub(new THREE.Vector3(o.x, 0, o.z)); look = P.clone(); }
    } else {
      const a = this.phase === 'flight' || this.phase === 'wait' ? (this.shotAim ?? this.aim) : this.aim, base = this.phase === 'flight' || this.phase === 'wait' ? (putt ? this.prev : P) : P;
      const back = putt ? 3.4 : 6, up = putt ? 1.5 : 2.1, ahead = putt ? 5 : 40;
      pos = new THREE.Vector3(base.x - Math.sin(a) * back, up, base.z - Math.cos(a) * back);
      look = new THREE.Vector3(base.x + Math.sin(a) * ahead, putt ? 0 : 1, base.z + Math.cos(a) * ahead);
      if (this.phase === 'wait' && !putt) { look = P.clone(); }
      if (this.phase === 'flight' && putt) look = P.clone();
    }
    const off = new THREE.Vector3(o.x, 0, o.z); pos.add(off); look.add(off); // the area offset has no y
    if (!this.camInit || !isFinite(this.camPos.y)) { this.camPos.copy(pos); this.camLook.copy(look); this.camInit = true; }
    this.camPos.lerp(pos, k); this.camLook.lerp(look, k);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
  }
}
