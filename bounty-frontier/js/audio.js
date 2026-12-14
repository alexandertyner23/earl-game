'use strict';
// ============================================================
// Bounty Frontier · sound
// Every sound is made live with the Web Audio API: gunshots, hoofbeats, ricochets, the train whistle,
// desert wind, and a small western guitar-and-whistle music loop.
// ============================================================
let AC = null, master = null, musicBus = null, NB = null;
function audio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.55; master.connect(AC.destination);
      musicBus = AC.createGain(); musicBus.gain.value = save.music ? 0.42 : 0; musicBus.connect(master);
      NB = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      wind(); setInterval(musicTick, 90);
    } catch (e) { AC = null; }
  }
  if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
}
function nz(dur, f0, f1, vol, type = 'lowpass', q = 1, delay = 0) {
  if (!AC) return; const t = AC.currentTime + delay, s = AC.createBufferSource(); s.buffer = NB; const f = AC.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
function osc(type, f0, f1, dur, vol, delay = 0, out = master) {
  if (!AC) return; const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
}
const sfx = {
  shot(v = 1, kind = 'revolver') {
    if (v < 0.02) return;
    if (kind === 'shotgun') { nz(0.5, 3000 * (0.4 + v * 0.6), 160, 1.0 * v); osc('sine', 110, 30, 0.25, 0.9 * v); }
    else if (kind === 'rifle') { nz(0.22, 7000 * (0.4 + v * 0.6), 400, 0.95 * v); osc('sine', 180, 45, 0.14, 0.7 * v); nz(0.9, 900, 200, 0.12 * v, 'bandpass', 0.7, 0.12); }
    else { nz(0.32, 5000 * (0.4 + v * 0.6), 260, 0.9 * v); osc('sine', 150, 38, 0.16, 0.8 * v); }
  },
  click() { osc('square', 1800, 1200, 0.03, 0.15); },
  reload(n = 6, dur = 1.5) { const k = Math.min(n, 8); for (let i = 0; i < k; i++) osc('square', 2200, 1500, 0.025, 0.08, i * (dur - 0.4) / k); osc('square', 900, 600, 0.06, 0.15, dur - 0.35); },
  pump() { nz(0.08, 1500, 600, 0.3, 'bandpass', 2); nz(0.08, 1200, 500, 0.3, 'bandpass', 2, 0.14); },
  hit(h) { osc('triangle', h ? 1400 : 900, h ? 700 : 500, 0.08, 0.25); },
  hurt() { nz(0.15, 800, 200, 0.4); },
  hoof(v) { if (v > 0.02) nz(0.07, 900, 200, 0.35 * v); },
  bell() { [523, 1046, 1569, 2093].forEach((f, i) => osc('sine', f, f * 0.995, 2.2 - i * 0.3, 0.35 / (i + 1))); },
  whistle(v) { if (v < 0.03) return; [440, 554, 659].forEach(f => osc('sawtooth', f * 0.98, f, 1.4, 0.05 * v)); [440, 554, 659].forEach(f => osc('sawtooth', f * 0.98, f, 0.9, 0.04 * v, 1.6)); },
  coin() { osc('square', 988, 988, 0.08, 0.12); osc('square', 1319, 1319, 0.35, 0.12, 0.08); },
  rattle(v = 1) { for (let i = 0; i < 6; i++) nz(0.05, 5200, 3800, 0.09 * v, 'highpass', 2, i * 0.06); },
  neigh() { osc('sawtooth', 700, 350, 0.6, 0.08); },
  ricochet(v = 1) { if (v < 0.05) return; osc('sine', R(2600, 3400), R(700, 1000), R(0.35, 0.55), 0.09 * v); nz(0.05, 4000, 2000, 0.15 * v, 'highpass'); },
  thud() { nz(0.12, 400, 90, 0.4); },
  lasso() { nz(0.5, 300, 1600, 0.25, 'bandpass', 3); nz(0.2, 1200, 300, 0.2, 'bandpass', 2, 0.55); },
  safe() { for (let i = 0; i < 4; i++) osc('square', 300 - i * 30, 200, 0.08, 0.18, i * 0.18); nz(0.6, 2000, 300, 0.4, 'lowpass', 1, 0.8); },
  fanfare() { [[523, 0], [659, 0.14], [784, 0.28], [1046, 0.42]].forEach(([f, d]) => { osc('square', f, f, 0.5, 0.07, d); osc('triangle', f / 2, f / 2, 0.6, 0.12, d); }); },
  deadEye(on) { if (on) { osc('sine', 600, 90, 0.6, 0.3); nz(0.6, 3000, 200, 0.2); } else { osc('sine', 90, 500, 0.4, 0.2); } },
  heart() { osc('sine', 70, 40, 0.18, 0.5); osc('sine', 70, 40, 0.16, 0.35, 0.22); },
  tag() { osc('triangle', 1600, 1100, 0.06, 0.15); },
  card() { nz(0.06, 6000, 2500, 0.18, 'highpass', 1); nz(0.05, 5000, 2000, 0.12, 'highpass', 1, 0.09); },
  clack(v = 1) { osc('sine', 2400, 1800, 0.04, 0.18 * v); nz(0.03, 6000, 3000, 0.2 * v, 'highpass'); },
  pocket() { nz(0.18, 500, 120, 0.35); osc('sine', 160, 90, 0.15, 0.2, 0.05); },
  drink() { nz(0.4, 600, 300, 0.2, 'bandpass', 4); osc('sine', 300, 500, 0.3, 0.08, 0.1); },
};
function wind() { const s = AC.createBufferSource(); s.buffer = NB; s.loop = true; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6; const g = AC.createGain(); g.gain.value = 0.05; s.connect(f); f.connect(g); g.connect(master); s.start(); }
const volAt = (x, y, z) => { const d = Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z); return Math.pow(clamp(1 - d / 340, 0, 1), 1.6); };

// ---------------- music: a slow A-minor guitar loop with a lonesome whistle ----------------
const MUS = { next: 0, step: 0 };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const CHORDS = [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 56, 59]];
const ARP = [0, 1, 2, 1, 2, 1];
const MELODY = [[69, 0, 72, 0, 71, 69], [67, 0, 0, 0, 64, 0], [65, 0, 67, 0, 69, 0], [64, 0, 0, 0, 0, 0], [69, 0, 72, 0, 76, 74], [72, 0, 71, 0, 69, 0], [65, 0, 64, 0, 62, 64], [69, 0, 0, 0, 0, 0]];
function pluck(f, t, v, dur = 1.1) {
  const o = AC.createOscillator(), o2 = AC.createOscillator(), lp = AC.createBiquadFilter(), g = AC.createGain();
  o.type = 'triangle'; o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f * 1.004; lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(500, t + dur);
  const g2 = AC.createGain(); g2.gain.value = 0.25; o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(musicBus);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
}
function whistleNote(f, t, dur) {
  const o = AC.createOscillator(), lfo = AC.createOscillator(), lg = AC.createGain(), g = AC.createGain();
  o.type = 'sine'; o.frequency.value = f; lfo.frequency.value = 5.5; lg.gain.value = f * 0.012; lfo.connect(lg); lg.connect(o.frequency); o.connect(g); g.connect(musicBus);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.08); g.gain.setValueAtTime(0.06, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
}
function musicTick() {
  if (!AC || !save.music || state === 'loading') return;
  const eighth = 60 / 92 / 2;
  if (MUS.next < AC.currentTime) MUS.next = AC.currentTime + 0.05;
  while (MUS.next < AC.currentTime + 0.3) {
    const s = MUS.step, bar = Math.floor(s / 6) % 16, beat = s % 6, ch = CHORDS[[0, 0, 1, 1, 2, 2, 3, 3][bar % 8]], t = MUS.next;
    if (beat === 0 || beat === 3) pluck(mtof(ch[0] - 12), t, beat === 0 ? 0.14 : 0.09, 0.9);
    pluck(mtof(ch[ARP[beat]]), t, beat === 0 ? 0.07 : 0.045, 1.2);
    if (bar >= 8) { const n = MELODY[bar - 8][beat]; if (n) { let len = 1; while (beat + len < 6 && !MELODY[bar - 8][beat + len]) len++; whistleNote(mtof(n), t, eighth * len * 0.95); } }
    MUS.next += eighth; MUS.step++;
  }
}
function setMusic(on) { save.music = on; persist(); if (musicBus) musicBus.gain.setTargetAtTime(on ? 0.42 : 0, AC.currentTime, 0.3); }
