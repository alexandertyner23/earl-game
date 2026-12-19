// Cutscenes: in-engine shots with a moving camera, actors, subtitles, narration and title cards.
// A sequence is data: { id, shots: [ { area, dur, cam: { from, to, look, lookTo }, actors, lines, narr, card, setup, update } ] }.
// Skipping jumps to the end and runs the same onEnd as finishing normally, so story flags are always applied the same way.
import * as THREE from 'three';
import { makePerson } from './people.js';

const css = `
#cine{position:fixed;inset:0;pointer-events:none;z-index:6}
#cine.hide{display:none}
#cine .bar{position:absolute;left:0;right:0;height:9vh;background:#000;transition:height .4s}
#cine .bar.t{top:0}#cine .bar.b{bottom:0}
#cineSub{position:absolute;left:50%;bottom:12vh;transform:translateX(-50%);max-width:min(860px,88vw);text-align:center;font:600 calc(20px*var(--fs,1)) Inter,sans-serif;color:#F2F0E7;background:rgba(10,14,18,.72);padding:10px 18px;border-radius:8px;transition:opacity .25s}
#cineSub b{color:#52C88C;margin-right:6px}
#cineNarr{position:absolute;left:50%;bottom:12vh;transform:translateX(-50%);max-width:min(760px,86vw);text-align:center;font:italic 500 calc(21px*var(--fs,1)) Inter,sans-serif;color:#efe6cf;text-shadow:0 2px 12px #000;transition:opacity .6s}
#cineCard{position:absolute;inset:0;display:grid;place-items:center;text-align:center;transition:opacity .7s;opacity:0}
#cineCard .k{font:600 15px Inter,sans-serif;letter-spacing:.35em;color:#C8A665}
#cineCard .t{font:700 clamp(54px,9vw,120px)/1 Oswald,sans-serif;color:#F2F0E7;letter-spacing:.04em;text-shadow:0 6px 30px rgba(0,0,0,.7)}
#cineCard .r{width:90px;height:3px;background:#C8A665;margin:16px auto}
#cineCard .s{font:600 clamp(18px,2.4vw,28px) Inter,sans-serif;letter-spacing:.32em;color:#C8A665}
#cineFade{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .5s;z-index:1}
#cineCard{z-index:2}#cineSub,#cineNarr{z-index:3}#cine .bar{z-index:3}#cineSkip,#cinePause{z-index:4}
#cineSkip{position:absolute;right:3vw;bottom:2.4vh;font:600 13px Inter,sans-serif;color:#AAB7B6;pointer-events:auto;cursor:pointer;background:none;border:0}
#cineSkip i{display:inline-block;width:60px;height:4px;background:rgba(242,240,231,.2);margin-left:8px;vertical-align:middle;position:relative}
#cineSkip i b{position:absolute;inset:0;width:0;background:#52C88C}
#cinePause{position:absolute;inset:0;display:grid;place-items:center;background:rgba(6,9,12,.6);pointer-events:auto}
#cinePause.hide{display:none}
#cinePause div{background:#1B282E;border-radius:14px;padding:22px 26px;display:grid;gap:10px;min-width:260px}
#cinePause h3{margin:0 0 6px;font:700 28px Oswald,sans-serif;color:#F2F0E7}
#cinePause button{border:0;border-radius:8px;padding:12px 16px;font:700 16px Inter,sans-serif;background:#233038;color:#F2F0E7;cursor:pointer;text-align:left}
#cinePause button:focus-visible,#cinePause button:hover{outline:2px solid #52C88C}
`;
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const v3 = a => new THREE.Vector3(a[0], a[1], a[2]);

export class Director {
  constructor({ camera, areas, showArea, audio }) {
    Object.assign(this, { camera, areas, showArea, audio });
    this.active = false; this.temp = []; this.actors = {}; this.skipHold = 0;
    const st = document.createElement('style'); st.textContent = css; document.head.append(st);
    const d = document.createElement('div'); d.id = 'cine'; d.className = 'hide';
    d.innerHTML = `<div class="bar t"></div><div class="bar b"></div><div id="cineSub"></div><div id="cineNarr"></div><div id="cineCard"></div><div id="cineFade"></div>
      <button id="cineSkip">Hold <b>Space</b> to skip<i><b></b></i></button>
      <div id="cinePause" class="hide"><div><h3>Paused</h3><button data-a="resume">Resume</button><button data-a="skip">Skip scene</button></div></div>`;
    document.body.append(d); this.el = d;
    this.$ = id => d.querySelector('#' + id);
    this.$('cineSkip').addEventListener('click', () => this.skip());
    this.$('cinePause').addEventListener('click', e => { const a = e.target.dataset.a; if (a === 'resume') this.pause(false); if (a === 'skip') { this.pause(false); this.skip(); } });
  }
  play(seq, onEnd) {
    this.seq = seq; this.onEnd = onEnd; this.active = true; this.paused = false; this.shotIndex = -1; this.el.classList.remove('hide');
    this.$('cineSub').style.opacity = 0; this.$('cineNarr').style.opacity = 0; this.$('cineCard').style.opacity = 0; this.$('cinePause').classList.add('hide');
    this.nextShot();
  }
  nextShot() {
    this.clearShot();
    this.shotIndex++;
    const shot = this.seq.shots[this.shotIndex];
    if (!shot) return this.finish();
    this.shot = shot; this.t = 0; this.lineI = 0; this.narrI = 0; this.cardShown = false;
    const A = this.areas[shot.area];
    this.showArea(shot.area, shot.lights, shot.sky);
    this.A = A;
    this.ctx = { A, t: 0, add: (m) => { A.group.add(m); this.temp.push(m); return m; }, actor: (id) => this.actors[id], local: (x, y, z) => new THREE.Vector3(A.offset.x + x, y, A.offset.z + z) };
    for (const a of shot.actors || []) {
      const p = makePerson(a.look); p.root.position.set(a.pos[0], a.y || 0, a.pos[1]); p.root.rotation.y = a.yaw || 0; p.pose = a.pose || null;
      A.group.add(p.root); this.temp.push(p.root);
      this.actors[a.id] = { p, def: a, wp: 0, x: a.pos[0], z: a.pos[1], yaw: a.yaw || 0 };
      if (a.wave) p.wave = a.wave;
    }
    if (shot.bars === false) this.el.querySelectorAll('.bar').forEach(b => b.style.height = '0'); else this.el.querySelectorAll('.bar').forEach(b => b.style.height = '9vh');
    if (shot.black) { this.$('cineFade').style.transition = 'none'; this.$('cineFade').style.opacity = 1; } else { this.$('cineFade').style.transition = 'opacity .5s'; this.$('cineFade').style.opacity = 0; }
    if (shot.music) this.audio.music(shot.music);
    shot.setup?.(this.ctx);
    this.placeCamera(0);
  }
  clearShot() {
    for (const m of this.temp) m.parent?.remove(m);
    this.temp = []; this.actors = {};
    this.$('cineSub').style.opacity = 0; this.$('cineNarr').style.opacity = 0;
    if (this.shot?.card && !this.shot.card.hold) this.$('cineCard').style.opacity = 0;
  }
  placeCamera(t) {
    const s = this.shot, c = s.cam, A = this.A; if (!c) return;
    const k = ease(Math.min(1, t / (c.time || s.dur)));
    const from = v3(c.from), to = c.to ? v3(c.to) : from, look = v3(c.look), lookTo = c.lookTo ? v3(c.lookTo) : look;
    const p = from.lerp(to, k), l = look.lerp(lookTo, k);
    if (c.follow && this.actors[c.follow]) { const a = this.actors[c.follow].p.root.position; l.set(a.x, (c.followY ?? 1.4), a.z); if (c.trail) p.set(a.x + c.trail[0], c.trail[1], a.z + c.trail[2]); }
    this.camera.position.set(A.offset.x + p.x, p.y, A.offset.z + p.z); this.camera.up.set(0, 1, 0);
    this.camera.lookAt(A.offset.x + l.x, l.y, A.offset.z + l.z);
    if (c.fov) { this.camera.fov = c.fov; this.camera.updateProjectionMatrix(); }
  }
  update(dt, keysDown) {
    if (!this.active || this.paused) return;
    // hold to skip
    if (keysDown) this.skipHold += dt; else this.skipHold = Math.max(0, this.skipHold - dt * 2);
    this.$('cineSkip').querySelector('i b').style.width = Math.min(100, this.skipHold / .8 * 100) + '%';
    if (this.skipHold > .8) { this.skipHold = 0; return this.skip(); }
    const s = this.shot; this.t += dt; this.ctx.t = this.t;
    // actors walk their paths
    for (const id in this.actors) {
      const a = this.actors[id], def = a.def, P = a.p;
      if (def.path && a.wp < def.path.length && this.t >= (def.start || 0)) {
        const [tx, tz] = def.path[a.wp], dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), sp = def.speed || 1.3;
        if (d < .08) a.wp++; else { a.x += dx / d * Math.min(d, sp * dt); a.z += dz / d * Math.min(d, sp * dt); a.yaw = Math.atan2(dx, dz); }
        P.speed = d < .08 ? 0 : sp;
      } else { P.speed = 0; if (def.faceYaw != null) a.yaw += (def.faceYaw - a.yaw) * Math.min(1, dt * 4); }
      P.root.position.x = a.x; P.root.position.z = a.z; P.root.rotation.y = a.yaw; P.update(dt);
    }
    s.update?.(this.ctx, dt);
    // subtitles and narration
    const lines = s.lines || [];
    while (this.lineI < lines.length && this.t >= lines[this.lineI].at) { this.showLine(lines[this.lineI]); this.lineI++; }
    const narr = s.narr || [];
    while (this.narrI < narr.length && this.t >= narr[this.narrI].at) { this.showNarr(narr[this.narrI].text, narr[this.narrI].dur); this.narrI++; }
    if (this.subUntil && this.t > this.subUntil) { this.$('cineSub').style.opacity = 0; this.subUntil = 0; }
    if (this.narrUntil && this.t > this.narrUntil) { this.$('cineNarr').style.opacity = 0; this.narrUntil = 0; }
    if (s.card && !this.cardShown && this.t >= (s.card.at || 0)) { this.cardShown = true; this.showCard(s.card); }
    if (s.card && this.cardShown && s.card.dur && this.t > (s.card.at || 0) + s.card.dur) this.$('cineCard').style.opacity = 0;
    if (s.fadeOut && this.t > s.dur - s.fadeOut) { this.$('cineFade').style.transition = `opacity ${s.fadeOut}s`; this.$('cineFade').style.opacity = 1; }
    if (s.black && s.reveal && this.t > s.reveal) { this.$('cineFade').style.transition = 'opacity 1.2s'; this.$('cineFade').style.opacity = 0; }
    this.placeCamera(this.t);
    if (this.t >= s.dur) this.nextShot();
  }
  showLine(l) {
    const el = this.$('cineSub'); el.innerHTML = ''; if (l.who) { const b = document.createElement('b'); b.textContent = l.who + ':'; el.append(b); }
    el.append(document.createTextNode(l.text)); el.style.opacity = 1;
    this.subUntil = this.t + (l.dur || Math.max(2.2, 1.1 + l.text.length * .055));
    if (l.who && this.actors[l.actor || l.who]) this.actors[l.actor || l.who].p.talk = Math.min(3, l.text.length / 26);
    this.audio.sfx('talk');
  }
  showNarr(text, dur) { const el = this.$('cineNarr'); el.textContent = text; el.style.opacity = 1; this.narrUntil = this.t + (dur || Math.max(3.5, text.length * .065)); }
  showCard(c) {
    const el = this.$('cineCard');
    el.innerHTML = c.kind === 'title' ? `<div><div class="t">${c.title}</div><div class="r"></div><div class="s">${c.sub || ''}</div></div>` : `<div><div class="k">${c.sub || ''}</div><div class="t">${c.title}</div></div>`;
    el.style.opacity = 1;
  }
  pause(on) { this.paused = on; this.$('cinePause').classList.toggle('hide', !on); if (on) this.$('cinePause').querySelector('button').focus(); }
  skip() { if (!this.active) return; this.seq.onSkip?.(); this.finish(true); }
  finish(skipped = false) {
    this.clearShot(); this.active = false; this.shot = null;
    this.$('cineCard').style.opacity = 0; this.$('cineFade').style.opacity = 0;
    this.el.classList.add('hide'); this.camera.fov = this.baseFov || this.camera.fov; this.camera.updateProjectionMatrix();
    const cb = this.onEnd; this.onEnd = null; cb?.(skipped);
  }
}
