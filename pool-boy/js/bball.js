// Alex's flashback: the state championship, five on five, and you play as Alex. Two 3-minute quarters
// (the first half), live play with passing, shooting with a meter, dunks, rebounds, steals and blocks, and Alex's
// stat line on screen. With a few seconds left in the half, Alex drives for one more dunk and lands wrong.
import * as THREE from 'three';
import { makePerson } from './people.js';
import { HS } from './world.js';

const QUARTER = 180, RIM_Y = 3.05, THREE_PT = 6.02;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const fmt = (t) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60); return t < 60 ? `${s}.${Math.floor((t % 1) * 10)}` : `${m}:${String(s).padStart(2, '0')}`; };
const TEAMS = [{ name: 'CENTRAL', short: 'CEN', shirt: 'red', pants: 'red', color: '#b2342b' }, { name: 'NORTHSIDE', short: 'NOR', shirt: 'navy', pants: 'navy', color: '#1d2a44' }];
// offensive spots, as [distance from the rim toward half court, sideways]
const SPOTS = [[7.4, 0], [5.6, -5.4], [5.6, 5.4], [1.2, -6.2], [2.4, 2.2]];
const NAMES = [['Marcus', 'Alex', 'Devin', 'Tre', 'Jordan'], ['Kobe', 'Isaiah', 'Mason', 'Cam', 'Darius']];

export class BballGame {
  constructor({ scene, camera, audio, area, subtitle }) {
    Object.assign(this, { scene, camera, audio, A: area, subtitle });
    this.active = false; this.o = new THREE.Vector3(area.offset.x, 0, area.offset.z);
    this.buildHud();
    this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3();
  }
  buildHud() {
    const css = document.createElement('style');
    css.textContent = `#bbHud{position:fixed;inset:0;pointer-events:none;z-index:7;font-family:Inter,sans-serif;color:#f2f0e7}#bbHud.hide{display:none}
#bbHud .sb{position:absolute;left:50%;top:14px;transform:translateX(-50%);display:flex;align-items:stretch;background:#0d0f12;border:2px solid #3a3d42;border-radius:10px;overflow:hidden;box-shadow:0 4px 18px rgba(0,0,0,.5)}
#bbHud .sb div{padding:6px 14px;font:700 26px Oswald,sans-serif;letter-spacing:.04em;display:flex;align-items:center;gap:8px}#bbHud .sb .t0{background:#b2342b}#bbHud .sb .t1{background:#1d2a44}
#bbHud .sb .clk{background:#16181b;color:#ffcf4a;min-width:110px;justify-content:center;flex-direction:column;gap:0;line-height:1}#bbHud .sb .clk small{font:600 12px Inter;color:#cfd8d2;letter-spacing:.1em}
#bbHud .sb .pos{width:10px;height:10px;border-radius:50%;background:#ffcf4a;opacity:0}#bbHud .sb .pos.on{opacity:1}
#bbHud .stat{position:absolute;left:18px;bottom:20px;background:rgba(13,15,18,.85);border:1px solid #b2342b;border-radius:10px;padding:10px 14px}
#bbHud .stat b{display:block;font:700 18px Oswald;letter-spacing:.06em;color:#ffcf4a}#bbHud .stat .row{display:flex;gap:14px;margin-top:4px}#bbHud .stat .row span{text-align:center;font:600 11px Inter;color:#cfd8d2;letter-spacing:.08em}#bbHud .stat .row span i{display:block;font:700 26px Oswald;font-style:normal;color:#fff}
#bbHud .help{position:absolute;right:18px;bottom:20px;background:rgba(13,15,18,.8);border-radius:10px;padding:10px 14px;font-size:12.5px;line-height:1.6;color:#d8d5cc;max-width:270px}#bbHud .help kbd{background:#2a2d31;border-radius:4px;padding:0 5px;font:700 11px Inter;color:#fff}
#bbHud .meter{position:absolute;width:14px;height:90px;border:2px solid #f2f0e7;border-radius:8px;background:rgba(13,15,18,.7);overflow:hidden;display:none;transform:translate(-50%,-100%)}#bbHud .meter .win{position:absolute;left:0;right:0;background:#2fd36b}#bbHud .meter .fill{position:absolute;left:0;right:0;bottom:0;background:#fff}
#bbHud .big{position:absolute;left:50%;top:26%;transform:translateX(-50%);font:700 54px Oswald;letter-spacing:.05em;text-shadow:0 4px 16px rgba(0,0,0,.8);opacity:0;transition:opacity .25s;white-space:nowrap}
#bbHud .intro{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(5,6,8,.82);pointer-events:auto;text-align:center;gap:10px}#bbHud .intro.hide{display:none}
#bbHud .intro small{font:600 14px Inter;letter-spacing:.3em;color:#ffcf4a}#bbHud .intro h1{margin:0;font:700 56px Oswald;letter-spacing:.06em}#bbHud .intro p{margin:0;max-width:560px;color:#d8d5cc;line-height:1.6}#bbHud .intro button{margin-top:16px;background:#b2342b;color:#fff;border:0;border-radius:8px;padding:12px 30px;font:700 18px Oswald;letter-spacing:.08em;cursor:pointer}
#bbHud .black{position:absolute;inset:0;background:#000;opacity:0;transition:opacity 1.4s;pointer-events:none}`;
    document.head.append(css);
    const h = this.hud = document.createElement('div'); h.id = 'bbHud'; h.className = 'hide';
    h.innerHTML = `<div class="sb"><div class="t0"><span class="pos" id="bbP0"></span>CENTRAL <span id="bbS0">0</span></div><div class="clk"><span id="bbClk">3:00</span><small id="bbQ">1ST QTR</small></div><div class="t1"><span id="bbS1">0</span> NORTHSIDE<span class="pos" id="bbP1"></span></div></div>
      <div class="stat"><b>ALEX · #3 · SENIOR</b><div class="row"><span><i id="bbPts">0</i>PTS</span><span><i id="bbReb">0</i>REB</span><span><i id="bbAst">0</i>AST</span><span><i id="bbStl">0</i>STL</span><span><i id="bbBlk">0</i>BLK</span><span><i id="bbFg">0-0</i>FG</span></div></div>
      <div class="help" id="bbHelp"></div><div class="meter" id="bbMeter"><div class="win"></div><div class="fill"></div></div><div class="big" id="bbBig"></div>
      <div class="intro" id="bbIntro"><small>FOUR YEARS EARLIER</small><h1>THE STATE CHAMPIONSHIP</h1><p>Central vs. Northside. Alex is the best player on the floor: a five-star senior with offers from everywhere. You're playing as Alex for the first half.</p>
        <p style="font-size:13px"><kbd style="background:#2a2d31;padding:2px 6px;border-radius:4px">W A S D</kbd> move · <kbd style="background:#2a2d31;padding:2px 6px;border-radius:4px">Shift</kbd> sprint · <kbd style="background:#2a2d31;padding:2px 6px;border-radius:4px">F</kbd> or click: hold to shoot, let go in the green (near the rim: dunk) · <kbd style="background:#2a2d31;padding:2px 6px;border-radius:4px">E</kbd> pass · <kbd style="background:#2a2d31;padding:2px 6px;border-radius:4px">Q</kbd> call for the ball · <kbd style="background:#2a2d31;padding:2px 6px;border-radius:4px">F</kbd> on defense: steal · <kbd style="background:#2a2d31;padding:2px 6px;border-radius:4px">Space</kbd> jump, block, rebound</p>
        <button id="bbGo">TIP OFF</button></div><div class="black" id="bbBlack"></div>`;
    document.body.append(h); const $ = (id) => h.querySelector('#' + id); this.$ = $;
    $('bbGo').addEventListener('click', () => this.tipOff());
  }
  big(text, ms = 1400, color = '#fff') { const b = this.$('bbBig'); b.textContent = text; b.style.color = color; b.style.opacity = 1; clearTimeout(this.bigT); this.bigT = setTimeout(() => b.style.opacity = 0, ms); }

  /* ------------------------------------------------------------ setup */
  start({ alexLook, onEnd }) {
    this.active = true; this.onEnd = onEnd; this.phase = 'intro'; this.t = 0;
    this.q = 1; this.clock = QUARTER; this.score = [0, 0]; this.stats = { pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, fgm: 0, fga: 0, tpm: 0, dunks: 0 };
    const g = this.A.group; this.players = [];
    for (let t = 0; t < 2; t++) for (let i = 0; i < 5; i++) {
      const isAlex = t === 0 && i === 1;
      const look = isAlex ? { ...alexLook, hoodie: false, shirt: 'red', pants: 'red', shoes: 'white', height: 1.93 } : { skin: pick(['light', 'medium', 'brown', 'darkBrown', 'tan', 'fair']), hair: pick(['black', 'brown', 'darkBrown']), hairStyle: pick(['buzz', 'short', 'curly']), shirt: TEAMS[t].shirt, pants: TEAMS[t].pants, shoes: 'white', height: rnd(1.82, 2.04) };
      const person = makePerson(look); g.add(person.root);
      this.players.push({ t, i, isAlex, person, x: 0, z: 0, y: 0, vy: 0, name: NAMES[t][i], speed: isAlex ? 6.2 : rnd(5.1, 5.8), skill: isAlex ? 1.05 : t === 0 ? rnd(.86, .95) : rnd(.95, 1.05) });
    }
    this.alex = this.players[1];
    this.ball = { mesh: new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), new THREE.MeshStandardMaterial({ color: '#d0652b', roughness: .8 })), state: 'dead', holder: null, x: 0, y: 1, z: 0 };
    this.ball.mesh.castShadow = true; g.add(this.ball.mesh);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.42, .58, 32), new THREE.MeshBasicMaterial({ color: '#ffcf4a', transparent: true, opacity: .85, depthWrite: false })); this.ring.rotation.x = -Math.PI / 2; g.add(this.ring); // so you can always find Alex
    this.hud.classList.remove('hide'); this.$('bbIntro').classList.remove('hide'); this.$('bbHelp').style.display = ''; this.$('bbBlack').style.opacity = 0;
    this.lineup(0, true); this.updateHud(); this.camInit = false;
    this.$('bbHelp').innerHTML = '<kbd>WASD</kbd> move · <kbd>Shift</kbd> sprint<br><kbd>F</kbd>/click hold to shoot, release in the green · near the rim: <b>dunk</b><br><kbd>E</kbd> pass · <kbd>Q</kbd> call for it<br>Defense: <kbd>F</kbd> steal · <kbd>Space</kbd> jump / block';
  }
  stop() { this.active = false; this.hud.classList.add('hide'); for (const p of this.players || []) p.person.root.parent?.remove(p.person.root); this.ball?.mesh.parent?.remove(this.ball.mesh); this.ring?.parent?.remove(this.ring); }
  hoopX(t) { return t === 0 ? HS.rimX : -HS.rimX; } // the basket team t attacks (they switch at halftime, which never comes)
  spot(p, t = p.t) { const hx = this.hoopX(t), s = Math.sign(hx), [d, w] = SPOTS[p.i]; return [hx - s * d, w]; }
  lineup(team, center) { // everybody to their spots; `team` has the ball
    for (const p of this.players) { const off = p.t === team; let [x, z] = off ? this.spot(p) : this.defSpot(p, team); if (center) { x = (p.t === 0 ? -1 : 1) * (2 + p.i * .9); z = (p.i - 2) * 2.2; } p.x = x; p.z = z; p.y = 0; p.vy = 0; }
    const pg = this.players[team * 5]; this.give(pg, false); if (center) { pg.x = team === 0 ? -1.2 : 1.2; pg.z = 0; }
  }
  defSpot(p, offTeam) { const man = this.players[offTeam * 5 + p.i], hx = this.hoopX(offTeam); const [mx, mz] = this.spot(man); const d = Math.hypot(hx - mx, mz) || 1; return [mx + (hx - mx) / d * 1.4, mz + (0 - mz) / d * 1.4]; }
  give(p, sound = true) { const b = this.ball; b.state = 'held'; b.holder = p; b.lastTouch = p; this.hold = 0; this.offense = p.t; if (sound) this.audio.sfx('hoopBounce', { v: .3 }); }
  tipOff() { this.$('bbIntro').classList.add('hide'); this.phase = 'live'; this.t = 0; this.big('TIP OFF', 1200); this.audio.sfx('select'); this.give(this.players[0]); }

  /* ------------------------------------------------------------ input */
  key(code, down) {
    if (!this.active) return false;
    if (this.phase === 'intro' && down && (code === 'Space' || code === 'Enter' || code === 'KeyF' || code === 'KeyE')) { this.tipOff(); return true; }
    if (this.phase !== 'live') return ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].includes(code);
    if (code === 'KeyF') { this.press(down); return true; }
    if (!down) return ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'Space'].includes(code);
    if (code === 'KeyE') { this.alexPass(); return true; }
    if (code === 'KeyQ') { this.callForBall(); return true; }
    if (code === 'Space') { this.jump(this.alex); this.tryBlock(); return true; }
    return ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code);
  }
  press(down) {
    if (this.phase === 'intro' && down) return this.tipOff();
    if (this.phase !== 'live') return;
    const A = this.alex, b = this.ball;
    if (b.holder === A && b.state === 'held') {
      if (down && !this.charge) { const hx = this.hoopX(0), d = Math.hypot(hx - A.x, A.z);
        if (d < 2.7) return this.dunk(A); // close to the rim: throw it down
        this.charge = { t: 0, d }; }
      else if (!down && this.charge) { const c = this.charge; this.charge = null; this.shoot(A, c.t / .75); }
    } else if (down && this.offense === 1) this.trySteal();
  }
  jump(p) { if (p.y > .01) return; p.vy = p.isAlex ? 5 : 4.2; }

  /* ------------------------------------------------------------ actions */
  pass(from, to) {
    const b = this.ball; b.state = 'pass'; b.holder = null; b.from = [from.x, 1.3, from.z]; b.to = to; b.t = 0; b.T = clamp(Math.hypot(to.x - from.x, to.z - from.z) / 14, .15, .7); b.passer = from; b.lastTouch = from;
    // a defender in the passing lane may pick it off
    for (const d of this.players) if (d.t !== from.t) { const dd = segDist(d.x, d.z, from.x, from.z, to.x, to.z); if (dd < .55 && Math.random() < .28 * d.skill) { b.to = d; b.T *= .6; b.pick = true; return; } }
    b.pick = false;
  }
  alexPass() { // pass to the teammate most in the direction you're moving (or the most open one)
    const A = this.alex; if (this.ball.holder !== A) return;
    const mv = this.moveDir || [Math.sign(this.hoopX(0)), 0]; let best = null, bs = -1e9;
    for (const p of this.players) if (p.t === 0 && p !== A) { const dx = p.x - A.x, dz = p.z - A.z, d = Math.hypot(dx, dz) || 1, dot = (dx * mv[0] + dz * mv[1]) / d; const open = this.openness(p); const s = dot * 2 + open - d * .05; if (s > bs) { bs = s; best = p; } }
    if (best) this.pass(A, best);
  }
  callForBall() { const b = this.ball, h = b.holder; if (h && h.t === 0 && !h.isAlex && b.state === 'held') { this.pass(h, this.alex); this.subtitle(h.name, pick(['Alex!', 'Go get it.', 'Yours.']), 900); } }
  openness(p) { let m = 9; for (const d of this.players) if (d.t !== p.t) m = Math.min(m, Math.hypot(d.x - p.x, d.z - p.z)); return m; }
  shoot(p, timing = null) {
    const hx = this.hoopX(p.t), d = Math.hypot(hx - p.x, p.z), three = d > THREE_PT, contest = this.openness(p);
    let pr = d < 1.6 ? .74 : d < 3.5 ? .58 : d < THREE_PT ? .48 : d < 8.5 ? .38 : .1;
    pr *= contest < .9 ? .55 : contest < 1.8 ? .82 : 1; pr *= p.skill * (p.t === 1 ? 1.3 : 1);
    let green = false;
    if (timing != null) { const err = Math.abs(timing - .86), w = .07; if (err <= w) { green = true; pr = Math.max(pr, d < 8.5 ? .92 : .5); } else pr *= clamp(1 - (err - w) * 2.2, .2, 1); this.big(green ? 'GREEN' : timing < .86 ? 'EARLY' : 'LATE', 900, green ? '#36e27a' : '#fff'); }
    if (p.isAlex) { this.stats.fga++; }
    const make = Math.random() < pr, b = this.ball;
    b.state = 'shot'; b.holder = null; b.shooter = p; b.make = make; b.three = three; b.t = 0; b.T = .85 + d * .05; b.from = [p.x, 2.4 + p.y, p.z]; b.rim = [hx - Math.sign(hx) * .05, RIM_Y + .1, 0]; b.apex = RIM_Y + 1.1 + d * .1; b.lastTouch = p;
    p.person.pose = 'shoot'; p.poseT = .45; this.jump(p);
  }
  dunk(p, sure = false) {
    const b = this.ball, hx = this.hoopX(p.t), c = this.openness(p); b.state = 'dunk'; b.holder = p; this.dunker = { p, t: 0, sx: p.x, sz: p.z, hx, miss: !sure && Math.random() > (c < .8 ? .45 : c < 1.5 ? .72 : .97) }; p.vy = 0;
    if (p.isAlex) { this.stats.fga++; }
  }
  trySteal() {
    const A = this.alex, h = this.ball.holder; if (!h || h.t === 0 || (this.stealCd || 0) > 0) return; this.stealCd = .8;
    if (Math.hypot(h.x - A.x, h.z - A.z) < 1.6) { if (Math.random() < .3) { this.stats.stl++; this.give(A); this.big('STEAL', 1000, '#ffcf4a'); this.updateHud(); } else this.subtitle('Coach', 'Hands! Don\'t reach!', 900); }
  }
  tryBlock() { const b = this.ball, A = this.alex; if (b.state === 'shot' && b.shooter.t === 1 && b.t < .35 && Math.hypot(b.shooter.x - A.x, b.shooter.z - A.z) < 1.8 && Math.random() < .55) { this.stats.blk++; this.big('REJECTED', 1100, '#ffcf4a'); this.loose(b.x, b.z, rnd(-3, 3), rnd(-3, 3)); this.updateHud(); } }
  loose(x, z, vx, vz) { const b = this.ball; b.state = 'loose'; b.holder = null; b.x = x; b.z = z; b.y = Math.max(b.y, 2.6); b.vx = vx; b.vz = vz; b.vy = 1.5; b.t = 0; }
  scored(p, pts) {
    this.score[p.t] += pts; const b = this.ball;
    if (p.isAlex) { this.stats.pts += pts; this.stats.fgm++; if (pts === 3) this.stats.tpm++; }
    if (b.assistFrom && b.assistFrom.isAlex && !p.isAlex && b.assistFrom.t === p.t && performance.now() - b.assistAt < 6000) { this.stats.ast++; }
    b.assistFrom = null; this.audio.sfx('swish', { v: 1 }); this.updateHud();
    if (p.isAlex) this.big(pts === 3 ? 'THREE!' : pick(['BUCKET', 'AND IT FALLS', 'MONEY']), 1100, '#ffcf4a');
    // the other team inbounds
    this.phase = 'dead'; this.t = 0; this.next = () => { this.lineup(1 - p.t, false); this.phase = 'live'; };
  }

  /* ------------------------------------------------------------ the frame */
  update(dt, keys) {
    if (!this.active) return; this.t += dt; this.stealCd = Math.max(0, (this.stealCd || 0) - dt);
    const A = this.alex, b = this.ball;
    if (this.phase === 'live' || this.phase === 'dead') this.clock -= this.phase === 'live' ? dt : 0;
    if (this.phase === 'dead' && this.t > 1.3) { this.phase = 'busy'; this.next?.(); }
    // the end of the first quarter
    if (this.q === 1 && this.clock <= 0 && this.phase !== 'qbreak') { this.phase = 'qbreak'; this.t = 0; this.clock = 0; this.audio.sfx('buzzer'); this.big('END OF THE 1ST', 2200); }
    if (this.phase === 'qbreak' && this.t > 2.6) { this.q = 2; this.clock = QUARTER; this.lineup(1, false); this.phase = 'live'; this.big('2ND QUARTER', 1300); }
    // seconds left in the half: the injury
    if (this.q === 2 && this.clock <= 5 && (this.phase === 'live' || this.phase === 'dead' || this.phase === 'busy')) this.startInjury();
    // Alex: you
    if (this.phase === 'live') {
      const vs = this.viewDir(), fwd = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), side = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
      let mx = fwd * vs, mz = side * vs; const m = Math.hypot(mx, mz); // W toward the basket on screen, D to the right
      if (m > 0) { mx /= m; mz /= m; this.moveDir = [mx, mz]; }
      const sp = A.speed * (keys.ShiftLeft || keys.ShiftRight ? 1.3 : 1) * (this.charge ? .25 : 1);
      this.move(A, A.x + mx * sp * dt, A.z + mz * sp * dt, sp, dt, m > 0);
      if (this.charge) { this.charge.t += dt; if (this.charge.t > .95) { const c = this.charge; this.charge = null; this.shoot(A, c.t / .75); } }
    }
    // everybody else
    if (this.phase === 'live') this.ai(dt);
    for (const p of this.players) { // jumping, poses, animation
      if (p.y > 0 || p.vy > 0) { p.vy -= 14 * dt; p.y = Math.max(0, p.y + p.vy * dt); if (p.y === 0) p.vy = 0; }
      if (p.poseT > 0) { p.poseT -= dt; if (p.poseT <= 0) p.person.pose = null; }
      const holding = b.holder === p && b.state === 'held';
      if (holding && !p.poseT) { p.person.pose = 'dribble'; p.person.dribbleT = (p.person.dribbleT || 0) + dt * 9; } else if (!p.poseT && !p.hurt) p.person.pose = p.y > .1 ? 'raise' : null;
      p.person.root.position.set(p.x, p.y, p.z); p.person.update(dt);
    }
    this.updateBall(dt);
    this.ring.position.set(A.x, .03, A.z); this.ring.visible = this.phase !== 'injury' || !this.inj?.close;
    this.updateCamera(dt);
    // the shot meter over Alex's head
    const mEl = this.$('bbMeter');
    if (this.charge) { const v = new THREE.Vector3(A.x, 2.6, A.z).add(this.o).project(this.camera); mEl.style.display = 'block'; mEl.style.left = (v.x + 1) / 2 * innerWidth + 40 + 'px'; mEl.style.top = (1 - v.y) / 2 * innerHeight + 'px';
      const f = clamp(this.charge.t / .75, 0, 1.3); mEl.querySelector('.fill').style.height = clamp(f, 0, 1) * 100 + '%'; const w = mEl.querySelector('.win'); w.style.bottom = (.86 - .07) * 100 + '%'; w.style.height = 14 + '%'; }
    else mEl.style.display = 'none';
    this.$('bbClk').textContent = fmt(this.clock); this.$('bbQ').textContent = this.q === 1 ? '1ST QTR' : '2ND QTR';
    this.$('bbP0').classList.toggle('on', this.offense === 0); this.$('bbP1').classList.toggle('on', this.offense === 1);
    if (this.phase === 'injury') this.updateInjury(dt);
  }
  move(p, tx, tz, sp, dt, face = true) {
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), step = Math.min(d, sp * dt);
    if (d > .01) { p.x += dx / d * step; p.z += dz / d * step; if (face) p.person.root.rotation.y = Math.atan2(dx, dz); }
    p.x = clamp(p.x, -HS.len / 2 + .3, HS.len / 2 - .3); p.z = clamp(p.z, -HS.wid / 2 + .3, HS.wid / 2 - .3);
    // don't stand inside each other
    for (const q of this.players) if (q !== p) { const ex = p.x - q.x, ez = p.z - q.z, e = Math.hypot(ex, ez); if (e < .55 && e > 1e-3) { p.x += ex / e * (.55 - e) * .5; p.z += ez / e * (.55 - e) * .5; } }
    p.person.speed = d > .05 ? Math.min(sp, d / dt) : 0;
  }
  face(p, x, z) { p.person.root.rotation.y = Math.atan2(x - p.x, z - p.z); }
  ai(dt) {
    const b = this.ball, off = this.offense;
    for (const p of this.players) {
      if (p.isAlex) continue;
      let tx, tz;
      if (b.state === 'loose' || (b.state === 'shot' && b.t > b.T * .7)) { // crash the boards (the closest two from each team)
        const near = this.players.filter(q => q.t === p.t && !q.isAlex).sort((a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z)).slice(0, 2);
        if (near.includes(p)) { tx = b.x; tz = b.z; } else [tx, tz] = p.t === off ? this.spot(p) : this.defSpot(p, off);
      } else if (p.t === off) {
        [tx, tz] = this.spot(p);
        if (b.holder === p) { // with the ball
          this.hold += dt; const hx = this.hoopX(p.t), d = Math.hypot(hx - p.x, p.z), open = this.openness(p);
          if (p.t === 0 && this.hold > .9 && this.openness(this.alex) > 1.4 && Math.random() < dt * 2.2) { this.pass(p, this.alex); continue; }
          if (this.hold > .9 && Math.random() < dt * (open > 1.8 && d < 7 ? 2.6 : d < 3 ? 2 : .6)) { this.shoot(p); continue; }
          if (this.hold > 1 && Math.random() < dt * 1.1) { const mates = this.players.filter(q => q.t === p.t && q !== p); this.pass(p, pick(mates)); continue; }
          if (this.hold > 4.5) { this.shoot(p); continue; } // the shot clock is winding down
          if (open > 1.6 && d > 2.2 && this.hold > .5) { tx = hx - Math.sign(hx) * 1.4; tz = p.z * .4; } // attack the rim
        }
      } else { // defense: guard your man, and help when Alex drives
        const man = this.players[off * 5 + p.i], hx = this.hoopX(off), d = Math.hypot(hx - man.x, man.z) || 1, gap = (b.holder === man ? 1 : 1.5) * (p.t === 0 ? 1.4 : 1);
        tx = man.x + (hx - man.x) / d * gap; tz = man.z + (0 - man.z) / d * gap;
        const h = b.holder; if (h && h.isAlex && p.t === 1 && Math.hypot(hx - h.x, h.z) < 5.5) { const helpers = this.players.filter(q => q.t === 1).sort((a, c) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(c.x - h.x, c.z - h.z)).slice(0, 2); if (helpers.includes(p)) { const dh = Math.hypot(hx - h.x, h.z) || 1; tx = h.x + (hx - h.x) / dh * .9; tz = h.z + (0 - h.z) / dh * .9; } }
        if (b.holder === man && Math.hypot(man.x - p.x, man.z - p.z) < 1.2 && Math.random() < dt * .05 * p.skill) { this.give(p); if (man.isAlex) this.subtitle('Coach', 'Protect the ball, Alex!', 1000); return; }
        if (b.state === 'shot' && b.t < .3 && b.shooter === man && Math.hypot(man.x - p.x, man.z - p.z) < 1.3 && !p.blocked) { p.blocked = true; this.jump(p); if (man.isAlex ? Math.random() < .08 : Math.random() < .12) { this.loose(b.x, b.z, rnd(-3, 3), rnd(-3, 3)); } }
      }
      this.move(p, tx, tz, p.speed, dt);
      if (b.holder !== p && b.state !== 'loose') this.face(p, b.x, b.z);
    }
  }
  updateBall(dt) {
    const b = this.ball;
    if (b.state === 'held' && b.holder) { const p = b.holder, ry = p.person.root.rotation.y, d = Math.abs(Math.sin(p.person.dribbleT || 0)); b.x = p.x + Math.sin(ry) * .35 + Math.cos(ry) * .15; b.z = p.z + Math.cos(ry) * .35 - Math.sin(ry) * .15; b.y = p.y + (p.person.pose === 'dribble' ? .15 + d * .75 : 1.2);
      if (p.person.pose === 'dribble' && d < .08 && !b.bounced) { b.bounced = true; if (Math.random() < .5) this.audio.sfx('hoopBounce', { v: .2 }); } if (d > .3) b.bounced = false; }
    if (b.state === 'pass') { b.t += dt; const k = Math.min(1, b.t / b.T), to = b.to; b.x = b.from[0] + (to.x - b.from[0]) * k; b.z = b.from[2] + (to.z - b.from[2]) * k; b.y = 1.3 + Math.sin(k * Math.PI) * .25;
      if (k >= 1) { const passer = b.passer; this.give(to); if (b.pick) { if (to.t === 1 && passer.isAlex) { /* a turnover */ } if (to.isAlex) { this.stats.stl++; this.big('PICKED OFF', 900, '#ffcf4a'); this.updateHud(); } }
        else { b.assistFrom = passer; b.assistAt = performance.now(); } } }
    if (b.state === 'shot') { b.t += dt; const k = Math.min(1, b.t / b.T); b.x = b.from[0] + (b.rim[0] - b.from[0]) * k; b.z = b.from[2] + (b.rim[2] - b.from[2]) * k;
      const y0 = b.from[1], y1 = b.rim[1], H = b.apex; b.y = (1 - k) * (1 - k) * y0 + 2 * (1 - k) * k * (2 * H - (y0 + y1) / 2) + k * k * y1;
      if (k >= 1) { if (b.make) { this.scored(b.shooter, b.three ? 3 : 2); b.state = 'drop'; b.t = 0; } else { this.audio.sfx('rim', { v: .6 }); const s = -Math.sign(b.rim[0]); this.loose(b.rim[0], 0, s * rnd(1, 4.5), rnd(-4, 4)); } } }
    if (b.state === 'drop' || b.state === 'deadball') { b.t += dt; b.y = Math.max(.12, RIM_Y - b.t * b.t * 6); }
    if (b.state === 'loose') { b.t += dt; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; if (b.y < .12) { b.y = .12; b.vy = Math.abs(b.vy) > 1.5 ? -b.vy * .55 : 0; b.vx *= .9; b.vz *= .9; }
      b.x = clamp(b.x, -HS.len / 2 + .2, HS.len / 2 - .2); b.z = clamp(b.z, -HS.wid / 2 + .2, HS.wid / 2 - .2);
      // rebound: whoever gets to it, and Alex reaches higher
      if (b.y < 2.9) { let best = null, bd = 1e9; for (const p of this.players) { const reach = p.isAlex ? 1.05 + p.y * .4 : .9; const d = Math.hypot(p.x - b.x, p.z - b.z); if (d < reach && b.y < 1.9 + p.y + (p.isAlex ? .4 : 0) && d < bd) { bd = d; best = p; } }
        if (best) { if (best.isAlex) { this.stats.reb++; this.updateHud(); if (Math.random() < .5) this.subtitle('Announcer', pick(['Alex skies for the board!', 'Rebound, Alex.', 'Alex up top!']), 1100); } this.give(best); } } }
    if (b.state === 'dunk') this.updateDunk(dt);
    this.ball.mesh.position.set(b.x, b.y, b.z);
  }
  updateDunk(dt) {
    const D = this.dunker, p = D.p, b = this.ball, s = Math.sign(D.hx); D.t += dt;
    const k = Math.min(1, D.t / .5), rx = D.hx - s * .35;
    if (!D.done) { p.x = D.sx + (rx - D.sx) * k; p.z = D.sz * (1 - k); p.y = Math.sin(k * Math.PI * .5) * 1.05; p.person.pose = 'raise'; this.face(p, D.hx, 0); }
    b.x = p.x + s * .3; b.z = p.z; b.y = p.y + 2.3;
    if (D.t > .5 && !D.done && D.miss) { D.done = true; this.audio.sfx('rim', { v: 1 }); this.big(pick(['BLOCKED!', 'OFF THE BACK IRON']), 1100, '#9ab0c8'); this.loose(D.hx - s * .4, 0, -s * rnd(1, 4), rnd(-3, 3)); return; }
    if (D.t > .5 && !D.done) { D.done = true; b.x = D.hx; b.y = RIM_Y; if (p.isAlex) { this.stats.dunks++; this.big(pick(['SLAM!', 'POSTER!', 'OH MY!']), 1400, '#ffcf4a'); this.subtitle('Announcer', pick(['ALEX THROWS IT DOWN!', 'Are you kidding me?! Alex with the hammer!', 'He took off from the dotted line!']), 1600); } this.audio.sfx('rim', { v: 1 }); if (!D.injury) this.scored(p, 2); else { this.score[p.t] += 2; this.stats.pts += 2; this.stats.fgm++; this.updateHud(); } b.state = 'drop'; b.t = 0; }
    if (D.t > .5) { p.vy = p.vy || -1; }
  }
  updateCamera(dt) {
    const b = this.ball; let pos, look;
    if (this.phase === 'injury' && this.inj?.close) { const A = this.alex; pos = new THREE.Vector3(A.x + this.inj.cdir * 1.5, 3.1, A.z + 2.3); look = new THREE.Vector3(A.x, .2, A.z - .3); }
    else { const s = this.viewDir(), bx = clamp(b.x, -HS.len / 2, HS.len / 2); // 2K-style: from behind the play, raised, looking down the floor
      pos = new THREE.Vector3(clamp(bx - s * 9, -HS.len / 2 - 5, HS.len / 2 + 5), 6.4, b.z * .45); look = new THREE.Vector3(bx + s * 6, .5, b.z * .65); }
    pos.add(this.o); look.add(this.o);
    if (!this.camInit) { this.camPos.copy(pos); this.camLook.copy(look); this.camInit = true; }
    const k = Math.min(1, dt * (this.swinging > 0 ? 1.6 : 3)); this.swinging = Math.max(0, (this.swinging || 0) - dt); this.camPos.lerp(pos, k); this.camLook.lerp(look, k);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
  }
  // which way the camera looks: toward the basket the team with the ball is attacking
  viewDir() { const s = Math.sign(this.hoopX(this.offense ?? 0)) || 1; if (s !== this.lastView) { this.lastView = s; this.swinging = 1.2; } return s; }
  updateHud() {
    const s = this.stats; this.$('bbS0').textContent = this.score[0]; this.$('bbS1').textContent = this.score[1];
    this.$('bbPts').textContent = s.pts; this.$('bbReb').textContent = s.reb; this.$('bbAst').textContent = s.ast; this.$('bbStl').textContent = s.stl; this.$('bbBlk').textContent = s.blk; this.$('bbFg').textContent = `${s.fgm}-${s.fga}`;
  }

  /* ------------------------------------------------------------ the injury */
  startInjury() {
    if (this.inj) return; this.phase = 'injury'; this.charge = null; this.t = 0;
    const A = this.alex, b = this.ball, hx = this.hoopX(0), s = Math.sign(hx);
    // Alex picks the ball up on the wing with the half running out and goes for one more
    for (const p of this.players) if (!p.isAlex) { const [x, z] = p.t === 0 ? this.spot(p) : this.defSpot(p, 0); p.x = x; p.z = z; }
    A.x = hx - s * 8.5; A.z = 2.5; this.give(A, false); this.offense = 0;
    this.inj = { stage: 'drive', t: 0, cdir: -s }; this.$('bbHelp').style.display = 'none';
    this.subtitle('Announcer', 'Five seconds left in the half. Alex has it...', 2000);
    this.audio.ambience('arena', true);
  }
  updateInjury(dt) {
    const I = this.inj, A = this.alex, hx = this.hoopX(0), s = Math.sign(hx); I.t += dt;
    this.clock = Math.max(0, this.clock - dt);
    if (I.stage === 'drive') { this.move(A, hx - s * 2.2, .6, 7.5, dt); for (const p of this.players) if (p.t === 1) this.move(p, p.x + (A.x - p.x) * .3, p.z + (A.z - p.z) * .3, 4, dt);
      if (Math.hypot(hx - A.x, A.z) < 2.6 || I.t > 2) { I.stage = 'dunk'; I.t = 0; this.dunk(A, true); this.dunker.injury = true; this.subtitle('Announcer', 'He rises up...', 1200); } }
    if (I.stage === 'dunk' && this.dunker.done && A.y <= .02 && I.t > .9) {
      // he comes down on a defender's foot and his knee gives way
      I.stage = 'down'; I.t = 0; A.hurt = true; A.person.pose = 'hurt'; A.person.root.rotation.set(-Math.PI / 2, 0, 0); A.y = .14; this.clock = 0;
      this.audio.sfx('buzzer'); this.big('', 10); this.subtitle('', '(the buzzer. Then the whole gym goes quiet.)', 2600);
      this.audio.ambience(null);
    }
    if (I.stage === 'down') {
      A.person.root.rotation.x = -Math.PI / 2; A.person.root.position.set(A.x, .14, A.z);
      if (I.t > 1.2) I.close = true;
      // teammates and opponents come over, the trainer runs out
      for (const p of this.players) if (!p.isAlex) { const k = p.t * 4 + (p.i > 1 ? p.i - 1 : p.i), a = Math.PI * (1.15 + k / 9 * .7) * 1, r = p.t === 0 ? 1.6 : 3.2; /* gathered on the far side, so you can see him */ this.move(p, A.x + Math.cos(a) * r, A.z + Math.sin(a) * r, 3, dt); this.face(p, A.x, A.z); if (p.t === 0 && p.person.speed < .1) p.person.pose = 'bend'; }
      if (!I.trainer) { I.trainer = makePerson({ skin: 'light', hair: 'gray', hairStyle: 'short', shirt: 'white', pants: 'khaki', shoes: 'white', height: 1.75 }); this.A.group.add(I.trainer.root); I.tx = 0; I.tz = HS.wid / 2 + 1.2; }
      if (I.t > 1.5) { const dx = A.x + .2 - I.tx, dz = A.z - .9 - I.tz, d = Math.hypot(dx, dz); if (d > .1) { I.tx += dx / d * Math.min(d, 6 * dt); I.tz += dz / d * Math.min(d, 6 * dt); I.trainer.speed = 6; } else { I.trainer.speed = 0; I.trainer.pose = 'bend'; } I.trainer.root.position.set(I.tx, 0, I.tz); I.trainer.root.rotation.y = Math.atan2(A.x - I.tx, A.z - I.tz); I.trainer.update(dt); }
      const L = [[1.6, 'Devin', 'Alex! ALEX!'], [3.6, 'Alex', '(on the floor, holding his knee) Ahh! My knee... I felt it pop.'], [7, 'Coach', 'Don\'t move him! Trainer! Get out here!'], [10, 'Trainer', 'Easy, easy. Look at me. Don\'t try to stand up.'], [13.2, 'Alex', '(through his teeth) I can\'t feel it right. I can\'t... it\'s not right.']];
      for (const [at, who, text] of L) if (I.t >= at && !I['l' + at]) { I['l' + at] = true; this.subtitle(who, text, 3000); }
      if (I.t > 16.5 && !I.black) { I.black = true; this.$('bbBlack').style.opacity = 1; }
      if (I.t > 18.4) this.finish();
    }
  }
  finish() { if (!this.active) return; const res = { stats: { ...this.stats }, score: [...this.score] }; this.inj?.trainer?.root.parent?.remove(this.inj.trainer.root); this.inj = null; this.stop(); this.$('bbBlack').style.opacity = 0; this.onEnd?.(res); }
}
function segDist(px, pz, ax, az, bx, bz) { const vx = bx - ax, vz = bz - az, L = vx * vx + vz * vz; let t = L ? ((px - ax) * vx + (pz - az) * vz) / L : 0; t = clamp(t, .15, .85); return Math.hypot(px - ax - vx * t, pz - az - vz * t); }
