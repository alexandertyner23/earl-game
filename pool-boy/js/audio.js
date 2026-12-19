import { MusicEngine } from './music.js';
// Music, sound effects and ambience, each with its own volume.
// Music: "Rise" on the title screen, a sunny loop outside, a calm loop indoors.
// The loops were composed with tools/compose-loops.html and loop without a seam.
// Sound effects and ambience are synthesized here, so no audio files are needed for them.

const TRACKS = {
  theme: { url: 'music/pool-boy-theme.mp3', gain: .85, loop: true }, // main theme: Pool Boy Theme
  outside: { url: 'music/outside.mp3', gain: .8, loop: true, length: 80 },
  inside: { url: 'music/inside.mp3', gain: .6, loop: true, length: 109.7143 },
};

class Audio {
  constructor() { this.ctx = null; this.buffers = {}; this.loading = {}; this.current = null; this.want = null; this.vol = { master: .8, music: .7, sfx: .8, ambience: .6 }; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = this.ctx = new C();
    this.master = ctx.createGain(); this.master.connect(ctx.destination);
    this.bus = {};
    for (const k of ['music', 'sfx', 'ambience']) { const g = ctx.createGain(); g.connect(this.master); this.bus[k] = g; }
    this.apply();
    const n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    this.gen = new MusicEngine(ctx, this.bus.music, this.noise);
    if (this.want) this.music(this.want, true);
    if (this.ambKind) this.ambience(this.ambKind, true);
  }
  setVolumes(v) { Object.assign(this.vol, v); this.apply(); }
  apply() { if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.vol.master, t, .05); for (const k in this.bus) this.bus[k].gain.setTargetAtTime(this.vol[k], t, .05); }
  async load(name) {
    if (this.buffers[name]) return this.buffers[name];
    if (!this.loading[name]) this.loading[name] = fetch(TRACKS[name].url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(a => this.ctx.decodeAudioData(a)).then(b => (this.buffers[name] = b)).catch(e => { console.warn('music', name, e); return null; });
    return this.loading[name];
  }
  // cross-fade to a track; null fades music out
  async music(name, force = false) {
    if (this.want === name && !force) return; this.want = name;
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime, fade = 1.8;
    if (this.current) { const c = this.current; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + fade); c.src.stop(t + fade + .1); this.current = null; }
    // gen:<style> = music composed live for that place (music.js)
    if (name && name.startsWith('gen:')) { this.gen.start(name.slice(4)); return; }
    this.gen.stop();
    if (!name) return;
    const buf = await this.load(name); if (!buf || this.want !== name || this.current) return;
    const tr = TRACKS[name], src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.loop = tr.loop;
    if (tr.length && buf.duration > tr.length) { src.loopStart = Math.max(0, buf.duration - tr.length) / 2; src.loopEnd = src.loopStart + tr.length; }
    src.connect(g); g.connect(this.bus.music);
    const now = ctx.currentTime; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(tr.gain, now + fade);
    src.start(now, this.resume?.[name] || 0); this.current = { name, src, g, started: now };
  }
  // short synthesized effects
  sfx(kind, opt = {}) {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime, out = this.bus.sfx;
    const env = (node, peak, dec, att = .002) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.setTargetAtTime(0, t + att, dec); node.connect(g); g.connect(out); return g; };
    const noise = (dur, type, f, q = 1) => { const s = ctx.createBufferSource(); s.buffer = this.noise; s.start(t, Math.random()); s.stop(t + dur); const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); return b; };
    const tone = (f, dur, type = 'sine') => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(t); o.stop(t + dur); return o; };
    if (kind === 'step') {
      const surf = opt.surface || 'concrete', v = .22 * (opt.v || 1);
      if (surf === 'wood') { env(noise(.12, 'bandpass', 900 + Math.random() * 200, 1.5), v * 1.3, .03); env(tone(120 + Math.random() * 20, .1), v * .5, .03); }
      else if (surf === 'tile') env(noise(.08, 'bandpass', 2400 + Math.random() * 400, 1.2), v * 1.1, .018);
      else env(noise(.1, 'bandpass', 1300 + Math.random() * 300, .9), v, .025);
    } else if (kind === 'door') {
      env(noise(.4, 'lowpass', 500), .5, .08); const o = tone(80, .3); o.frequency.exponentialRampToValueAtTime(45, t + .25); env(o, .4, .07);
      env(noise(.2, 'bandpass', 3000, 2), .12, .03, .08);
    } else if (kind === 'ui') { env(tone(880, .1), .08, .02); }
    else if (kind === 'select') { env(tone(660, .12), .1, .03); const o = tone(990, .15); env(o, .06, .04, .03); }
    else if (kind === 'buy') { [1318, 1760].forEach((f, i) => { const o = ctx.createOscillator(); o.frequency.value = f; o.start(t + i * .09); o.stop(t + i * .09 + .5); const g = ctx.createGain(); g.gain.setValueAtTime(0, t + i * .09); g.gain.linearRampToValueAtTime(.12, t + i * .09 + .005); g.gain.setTargetAtTime(0, t + i * .09 + .01, .12); o.connect(g); g.connect(out); }); }
    else if (kind === 'quest') { [784, 988, 1175, 1568].forEach((f, i) => { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.start(t + i * .1); o.stop(t + i * .1 + .9); const g = ctx.createGain(); g.gain.setValueAtTime(0, t + i * .1); g.gain.linearRampToValueAtTime(.1, t + i * .1 + .01); g.gain.setTargetAtTime(0, t + i * .1 + .02, .25); o.connect(g); g.connect(out); }); }
    else if (kind === 'land') env(noise(.15, 'lowpass', 400), .35, .05);
    else if (kind === 'ball') { const v = .05 + .5 * (opt.v || .5); env(noise(.05, 'bandpass', 3800 + Math.random() * 900, 2.2), v, .008); env(tone(2600 + Math.random() * 300, .04), v * .25, .006); }
    else if (kind === 'cushion') { const v = .05 + .35 * (opt.v || .5); env(noise(.12, 'lowpass', 520), v, .03); }
    else if (kind === 'pocket') { env(noise(.25, 'lowpass', 300), .45, .06); env(tone(95, .2), .3, .07); env(noise(.3, 'bandpass', 1400, 1.5), .12, .06, .06); }
    else if (kind === 'cue') { const v = .1 + .4 * (opt.v || .5); env(noise(.05, 'bandpass', 1900, 1.6), v, .01); env(tone(420, .05), v * .3, .01); }
    else if (kind === 'talk') env(tone(520 + Math.random() * 120, .06, 'triangle'), .03, .02);
    else if (kind === 'hoopBounce') { const v = .08 + .5 * (opt.v || .5); env(tone(105 + Math.random() * 15, .14), v, .045); env(noise(.06, 'lowpass', 900), v * .6, .02); }
    else if (kind === 'rim') { const v = .06 + .32 * (opt.v || .5); [520, 1310, 2380].forEach((f, i) => env(tone(f * (1 + Math.random() * .02), .5, 'triangle'), v / (i + 1.4), .09 + i * .02)); env(noise(.04, 'bandpass', 3000, 2), v * .5, .01); }
    else if (kind === 'board') { const v = .08 + .4 * (opt.v || .5); env(noise(.12, 'lowpass', 650), v, .04); env(tone(180, .1), v * .4, .03); }
    else if (kind === 'buzzer') { for (const f of [220, 223]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .02); g.gain.setValueAtTime(.12, t + 1.4); g.gain.linearRampToValueAtTime(0, t + 1.5); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + 1.6); } }
    else if (kind === 'golfHit') { const v = .25 + .4 * (opt.v ?? 1); env(noise(.06, 'highpass', 3200, .7), v * .9, .012); env(tone(1800 + Math.random() * 300, .05, 'triangle'), v * .5, .01); env(tone(160, .08), v * .5, .02); }
    else if (kind === 'putt') { const v = .15 + .3 * (opt.v ?? 1); env(tone(2400, .04, 'triangle'), v * .5, .008); env(noise(.03, 'bandpass', 3000, 2), v * .4, .008); }
    else if (kind === 'cup') { for (let k = 0; k < 3; k++) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 1300 - k * 200; const g = ctx.createGain(); g.gain.setValueAtTime(0, t + k * .07); g.gain.linearRampToValueAtTime(.18 - k * .04, t + k * .07 + .003); g.gain.setTargetAtTime(0, t + k * .07 + .005, .03); o.connect(g); g.connect(out); o.start(t + k * .07); o.stop(t + k * .07 + .2); } }
    else if (kind === 'splash') { env(noise(.8, 'lowpass', 1400, .6), .4, .25, .02); env(noise(.4, 'bandpass', 3400, .8), .15, .12, .01); }
    else if (kind === 'golfLand') { const v = .1 + .25 * (opt.v ?? 1); env(noise(.08, 'lowpass', opt.sand ? 2500 : 600, .8), v, .03); }
    else if (kind === 'swish') { const v = .1 + .22 * (opt.v ?? 1); env(noise(.35, 'bandpass', 2400, .8), v, .09, .02); env(noise(.25, 'highpass', 5000, .7), v * .4, .06, .03); }
  }
  // looping ambience beds: street air with birds, or room tone
  ambience(kind, force = false) {
    if (this.ambKind === kind && !force) return; this.ambKind = kind;
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime;
    if (this.amb) { const a = this.amb; a.g.gain.setTargetAtTime(0, t, .5); setTimeout(() => a.nodes.forEach(n => { try { n.stop(); } catch (e) { } }), 3000); clearInterval(a.timer); this.amb = null; }
    if (!kind) return;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(1, t, .8); g.connect(this.bus.ambience);
    const nodes = [];
    const bed = (type, f, q, v) => { const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const gg = ctx.createGain(); gg.gain.value = v; s.connect(b); b.connect(gg); gg.connect(g); s.start(); nodes.push(s); return gg; };
    let timer = null;
    if (kind === 'street') {
      bed('lowpass', 380, .5, .16); bed('bandpass', 1800, .4, .015);
      timer = setInterval(() => { if (Math.random() < .35) this.bird(g); }, 1500);
    } else if (kind === 'park') { // the golf course: a soft breeze in the trees and a lot of birds
      bed('lowpass', 520, .4, .09); bed('bandpass', 2600, .3, .01);
      timer = setInterval(() => { if (Math.random() < .55) this.bird(g); }, 1100);
    } else if (kind === 'arena') { bed('lowpass', 220, .6, .14); bed('bandpass', 700, 2, .02); }
    else { bed('lowpass', 160, .6, .1); const hum = ctx.createOscillator(); hum.frequency.value = 60; const hg = ctx.createGain(); hg.gain.value = .006; hum.connect(hg); hg.connect(g); hum.start(); nodes.push(hum); }
    this.amb = { g, nodes, timer };
  }
  bird(out) {
    const ctx = this.ctx, t = ctx.currentTime, base = 2600 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 4);
    const pan = ctx.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - .8; pan.connect(out);
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), s = t + i * .13;
      o.frequency.setValueAtTime(base, s); o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * .4), s + .07);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.025, s + .01); g.gain.setTargetAtTime(0, s + .03, .025);
      o.connect(g); g.connect(pan); o.start(s); o.stop(s + .2);
    }
  }
}
export const audio = new Audio();
