// Walking-around music, composed while you play.
// Every place has its own style (campus, the arena, the stadium, Eight Ball Hall, Corner Mart, the library,
// the dorm, the lecture hall). A style is a recipe: scales, chord progressions, tempo range, drum grooves,
// a bass part, a comping part and a melody instrument. The engine writes a new piece from the recipe
// (new key, tempo, progression, melody motif and arrangement), plays it through its sections, then rests
// for a while before writing the next one, so you never hear the same loop twice.
// Everything is synthesized with Web Audio: no files to download.

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const chance = (p) => Math.random() < p;
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], mixo: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11] };

/* ---------- the styles ---------- */
// prog: chord roots as scale degrees (0 = I). sev: use 7th chords. swing: 0..0.33 delay of off-beat 16ths.
// drums(bar, step, sec) returns hits for a 16th step. Sections: intro, A, B, A2, break, B2, outro.
const grid = (s) => s.split('').map(c => c !== '.');
const STYLES = {
  campus: { // warm, sunny lo-fi pop for walking around campus
    scales: ['major', 'mixo'], keys: [0, 2, 5, 7, 9, 10], bpm: [84, 94], swing: .12, prog: [[0, 4, 5, 3], [0, 5, 3, 4], [3, 4, 0, 5], [0, 2, 3, 4], [5, 3, 0, 4], [0, 3, 5, 4], [3, 0, 4, 5]], sev: .5,
    comp: 'epiano', compRhythm: [grid('x.....x...x.....'), grid('x...x.....x..x..'), grid('x.......x.......')], bass: 'bass', bassStyle: 'pop', lead: ['pluck', 'whistle', 'kalimba'], leadRange: [67, 84],
    kit: { kick: grid('x......x..x.....'), snare: grid('....x.......x...'), hat: grid('x.x.x.x.x.x.x.x.') }, reverb: .28, gain: .75, lofi: 5200, crackle: .015,
  },
  arena: { // big, confident hip-hop: heavy kick, claps, brass stabs, 808
    scales: ['minor', 'dorian'], keys: [0, 2, 4, 5, 7, 9], bpm: [88, 98], swing: .06, prog: [[0, 5, 2, 6], [0, 6, 5, 6], [0, 3, 5, 4], [0, 0, 5, 6], [0, 5, 3, 4]], sev: .2,
    comp: 'pad', stab: 'brass', compRhythm: [grid('x...............')], stabRhythm: [grid('x..x......x.....'), grid('x.....x.....x...'), grid('x..x..x.........')], bass: 'sub', bassStyle: 'trap', lead: ['brass', 'synthLead'], leadRange: [62, 79],
    kit: { kick: grid('x..x......x.x...'), snare: grid('....x.......x...'), clap: grid('....x.......x...'), hat: grid('x.xxx.x.x.xxx.xx') }, reverb: .18, gain: .78,
  },
  stadium: { // drumline and brass: game-day energy
    scales: ['major', 'mixo'], keys: [0, 3, 5, 7, 10], bpm: [108, 120], swing: 0, prog: [[0, 3, 4, 0], [0, 4, 5, 3], [0, 5, 3, 4], [0, 3, 0, 4]], sev: 0,
    comp: 'brassPad', compRhythm: [grid('x.......x.......')], bass: 'tuba', bassStyle: 'march', lead: ['brass', 'brass', 'glock'], leadRange: [65, 81],
    kit: { bassDrum: grid('x...x...x...x...'), snare: grid('x.xxx.x.x.xxx.x.'), crash: grid('x...............') }, reverb: .22, gain: .72, march: true,
  },
  pool: { // smoky after-hours jazz for Eight Ball Hall: walking bass, ride, Rhodes
    scales: ['major', 'dorian'], keys: [0, 3, 5, 8, 10], bpm: [104, 128], swing: .3, prog: [[1, 4, 0, 0], [1, 4, 0, 5], [0, 5, 1, 4], [2, 5, 1, 4], [3, 6, 2, 5]], sev: 1,
    comp: 'epiano', compRhythm: [grid('x.....x.........'), grid('...x......x.....'), grid('x.......x..x....')], bass: 'upright', bassStyle: 'walk', lead: ['vibes', 'sax', 'epiano'], leadRange: [64, 82],
    kit: { ride: grid('x...x.x.x...x.x.'), brush: grid('....x.......x...'), kick: grid('x.......x.......') }, reverb: .3, gain: .68, softKick: true,
  },
  mart: { // light bossa nova, like the speakers in a corner store
    scales: ['major'], keys: [0, 2, 5, 7, 9], bpm: [128, 140], swing: 0, prog: [[0, 1, 4, 0], [1, 4, 0, 3], [0, 3, 1, 4], [0, 5, 1, 4]], sev: 1,
    comp: 'nylon', compRhythm: [grid('x..x..x...x..x..')], bass: 'bass', bassStyle: 'bossa', lead: ['flute', 'vibes'], leadRange: [67, 84],
    kit: { rim: grid('x..x..x...x..x..'), kick: grid('x.....xx........'), shaker: grid('xxxxxxxxxxxxxxxx') }, reverb: .25, gain: .6,
  },
  library: { // quiet, spacious piano: study music
    scales: ['major', 'lydian'], keys: [0, 2, 4, 5, 7, 9], bpm: [62, 72], swing: 0, prog: [[0, 3], [0, 5, 3, 4], [3, 0], [0, 2, 3, 0], [5, 3, 0, 4]], sev: .6, barsPerChord: 2,
    comp: 'pianoArp', compRhythm: [grid('x...x...x...x...'), grid('x.....x.....x...')], bass: 'pianoBass', bassStyle: 'whole', lead: ['piano', 'piano', 'kalimba'], leadRange: [67, 86], noDrums: true, pad: 'softPad',
    reverb: .45, gain: .9, sparse: .55,
  },
  dorm: { // bedroom lo-fi beats with vinyl crackle
    scales: ['major', 'dorian'], keys: [0, 2, 3, 5, 7, 8, 10], bpm: [72, 82], swing: .2, prog: [[3, 2, 1, 0], [0, 5, 1, 4], [3, 4, 2, 5], [1, 4, 0, 5]], sev: 1,
    comp: 'epiano', compRhythm: [grid('x...............'), grid('x.........x.....')], bass: 'bass', bassStyle: 'lofi', lead: ['kalimba', 'epiano', 'pluck'], leadRange: [65, 82],
    kit: { kick: grid('x.........x.....'), snare: grid('....x.......x...'), hat: grid('x.x.x.x.x.x.x.x.') }, reverb: .3, gain: .65, lofi: 2600, crackle: .04, wobble: true,
  },
  gym: { // weight-room workout beat: fast, punchy, synth stabs over a pumping 808
    scales: ['minor', 'dorian'], keys: [0, 2, 5, 7, 9], bpm: [124, 132], swing: 0, prog: [[0, 0, 5, 6], [0, 6, 5, 6], [0, 3, 0, 4], [0, 5, 3, 6]], sev: 0,
    comp: 'pad', stab: 'brass', compRhythm: [grid('x...............')], stabRhythm: [grid('x..x..x...x..x..'), grid('x.x...x.x...x...')], bass: 'sub', bassStyle: 'trap', lead: ['synthLead', 'pluck'], leadRange: [64, 80],
    kit: { kick: grid('x...x...x...x...'), snare: grid('....x.......x...'), clap: grid('....x.......x..x'), hat: grid('..x...x...x...x.') }, reverb: .14, gain: .7,
  },
  golf: { // a sunny afternoon on the course: nylon guitar, upright bass, brushes and a whistled tune
    scales: ['major', 'mixo'], keys: [0, 2, 5, 7, 9], bpm: [92, 100], swing: .14, prog: [[0, 3, 4, 0], [0, 5, 3, 4], [3, 4, 0, 5], [0, 2, 3, 4]], sev: .6,
    comp: 'nylon', compRhythm: [grid('x..x..x...x..x..')], bass: 'upright', bassStyle: 'pop', lead: ['whistle', 'flute', 'kalimba'], leadRange: [67, 84],
    kit: { brush: grid('....x.......x...'), kick: grid('x.......x.......'), shaker: grid('x.x.x.x.x.x.x.x.') }, reverb: .3, gain: .62, softKick: true,
  },
  lecture: { // soft and minimal, it's a classroom
    scales: ['major'], keys: [0, 5, 7], bpm: [66, 76], swing: 0, prog: [[0, 4, 5, 3], [0, 3, 0, 4]], sev: .3, barsPerChord: 2,
    comp: 'softPad', compRhythm: [grid('x...............')], bass: 'pianoBass', bassStyle: 'whole', lead: ['kalimba', 'piano'], leadRange: [67, 84], noDrums: true,
    reverb: .35, gain: .8, sparse: .7,
  },
};
for (const k in STYLES) STYLES[k].name = k;
export const MUSIC_STYLES = Object.keys(STYLES);

/* ---------- the engine ---------- */
export class MusicEngine {
  constructor(ctx, out, noise) {
    this.ctx = ctx; this.noiseBuf = noise; this.style = null; this.timer = null;
    // master chain: style gain -> (lo-fi filter) -> compressor -> out, with a reverb send
    this.out = ctx.createGain(); this.out.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .25;
    this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 18000; this.tone.Q.value = .4;
    this.dry = ctx.createGain(); this.dry.connect(this.tone); this.tone.connect(comp); comp.connect(this.out); this.out.connect(out);
    this.verb = ctx.createConvolver(); this.verb.buffer = this.impulse(2.6); this.send = ctx.createGain(); this.send.gain.value = .25; this.send.connect(this.verb); this.verb.connect(this.tone);
  }
  impulse(sec) { const ctx = this.ctx, n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); } return b; }
  // start (or switch to) a style. Pass offline = { until } to schedule everything up front (for rendering).
  start(name, { fade = 2.5, offline = null } = {}) {
    const ctx = this.ctx, t = ctx.currentTime, S = STYLES[name] || STYLES.campus;
    if (this.style === name && !offline) return; this.style = name; this.S = S;
    this.out.gain.cancelScheduledValues(t); this.out.gain.setValueAtTime(this.out.gain.value, t); this.out.gain.linearRampToValueAtTime(S.gain, t + fade);
    this.send.gain.setTargetAtTime(S.reverb, t, .5); this.tone.frequency.setTargetAtTime(S.lofi || 18000, t, .5);
    this.next = t + (offline ? .05 : .6); this.piece = null; this.restUntil = 0; this.first = true;
    if (this.crackleNode) { try { this.crackleNode.stop(); } catch (e) { } this.crackleNode = null; }
    if (S.crackle) this.crackle(S.crackle);
    clearInterval(this.timer);
    if (offline) { while (this.next < offline.until) this.schedule(); return; }
    // look 1.2 s ahead; after a stall (a long frame, a busy tab) pick up from now instead of firing the missed notes all at once
    this.timer = setInterval(() => { const now = this.ctx.currentTime; if (this.next < now) this.next = now + .08; while (this.next < now + 1.2) this.schedule(); }, 100);
  }
  stop(fade = 1.8) {
    const t = this.ctx.currentTime; this.style = null; clearInterval(this.timer); this.timer = null;
    this.out.gain.cancelScheduledValues(t); this.out.gain.setValueAtTime(this.out.gain.value, t); this.out.gain.linearRampToValueAtTime(0, t + fade);
    if (this.crackleNode) { const c = this.crackleNode; setTimeout(() => { try { c.stop(); } catch (e) { } }, fade * 1000 + 100); this.crackleNode = null; }
  }
  crackle(level) { // vinyl: a bed of soft noise with little pops
    const ctx = this.ctx, s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = .5; const g = ctx.createGain(); g.gain.value = level * .35;
    s.connect(f); f.connect(g); g.connect(this.dry); s.start(); this.crackleNode = s;
  }

  /* ----- composing ----- */
  compose() {
    const S = this.S, scaleName = pick(S.scales), scale = SCALES[scaleName], key = pick(S.keys), bpm = Math.round(rnd(...S.bpm));
    const prog = pick(S.prog).slice(); if (chance(.35)) prog.reverse();
    const progB = chance(.6) ? pick(S.prog) : prog.map(d => (d + 3) % 7);
    const bpc = S.barsPerChord || 1, len = (p) => p.length * bpc;
    const sev = chance(S.sev);
    // a melody motif: 2 bars of rhythm (16ths) and scale steps, varied as the piece goes on
    const density = S.sparse ? 1 - S.sparse : rnd(.35, .6);
    const motif = []; for (let i = 0; i < 32; i++) { const strong = i % 4 === 0; if (chance(strong ? density + .2 : density * .55)) motif.push({ s: i, d: pick([1, 2, 2, 3, 4, 6]), step: Math.floor(rnd(-2, 3)) }); }
    const lead = pick(S.lead), compR = pick(S.compRhythm), stabR = S.stabRhythm ? pick(S.stabRhythm) : null;
    // the form: which layers play in each section
    const A = len(prog), B = len(progB), sections = [
      { n: 'intro', bars: Math.max(2, A / (A > 4 ? 2 : 1)), prog, comp: 1, bass: 0, drums: 0, lead: 0 },
      { n: 'A', bars: A * 2, prog, comp: 1, bass: 1, drums: 1, lead: 0 },
      { n: 'B', bars: B * 2, prog: progB, comp: 1, bass: 1, drums: 1, lead: 1 },
      { n: 'A2', bars: A * 2, prog, comp: 1, bass: 1, drums: 1, lead: 1, vary: 1 },
      { n: 'break', bars: A, prog, comp: 1, bass: chance(.5) ? 1 : 0, drums: 0, lead: chance(.5) ? 1 : 0, thin: 1 },
      { n: 'B2', bars: B * 2, prog: progB, comp: 1, bass: 1, drums: 1, lead: 1, vary: 2, full: 1 },
      { n: 'outro', bars: A, prog, comp: 1, bass: 1, drums: chance(.5) ? 1 : 0, lead: 0, fade: 1 },
    ];
    if (S.noDrums) sections.forEach(s => s.drums = 0);
    if (chance(.35)) sections.splice(4, 2); // shorter pieces sometimes
    return { scale, key, bpm, sev, motif, lead, compR, stabR, sections, sec: 0, bar: 0, total: 0, bpc, lastMel: null };
  }
  // chord tones (MIDI) for a scale degree, voiced around a centre note
  chord(P, deg, centre = 60, size = 4) {
    const sc = P.scale, out = []; const n = size === 1 ? 1 : P.sev ? size : 3;
    for (let i = 0; i < n; i++) { const d = deg + i * 2, oct = Math.floor(d / 7); out.push(P.key + sc[d % 7] + 12 * oct); }
    // move the voicing near the centre
    const avg = out.reduce((a, b) => a + b, 0) / out.length, shift = Math.round((centre - avg) / 12) * 12; return out.map(m => m + shift);
  }
  scaleNote(P, deg) { const sc = P.scale, o = Math.floor(deg / 7), d = ((deg % 7) + 7) % 7; return P.key + sc[d] + 12 * o; }

  // schedule one bar (or a rest) starting at this.next
  schedule() {
    const S = this.S;
    if (!this.piece) {
      if (!this.first && this.next < this.restUntil) { this.next = this.restUntil; return; } // a quiet stretch between pieces
      this.piece = this.compose(); this.first = false;
    }
    const P = this.piece, sec = P.sections[P.sec], t0 = this.next, beat = 60 / P.bpm, s16 = beat / 4;
    const chordIdx = Math.floor(P.bar / P.bpc) % sec.prog.length, deg = sec.prog[chordIdx], nextDeg = sec.prog[(chordIdx + 1) % sec.prog.length];
    const chord = this.chord(P, deg, S.comp === 'pianoArp' ? 64 : 62), root = this.chord(P, deg, 40, 1)[0];
    const fadeV = sec.fade ? 1 - P.bar / sec.bars * .8 : 1;
    const sw = (i) => (i % 2 ? S.swing * s16 * 2 : 0) + rnd(-.006, .006); // swing and a little human timing
    const at = (i) => t0 + i * s16 + sw(i);
    // chords
    if (sec.comp) {
      if (S.comp === 'pianoArp') { const arp = [...chord, chord[1] + 12, chord[2] + 12]; P.compR.forEach((on, i) => { if (on && (!sec.thin || i % 8 === 0)) this.inst('piano', at(i), arp[(i / 2 + P.bar) % arp.length | 0], beat * 2.5, .32 * fadeV); }); }
      else if (S.comp === 'nylon') { P.compR.forEach((on, i) => { if (!on) return; const bassHit = i === 0 || i === 6 || i === 10; if (bassHit && i !== 0) return; chord.forEach((m, k) => this.inst('nylon', at(i) + k * .012, m, s16 * 3, .26 * fadeV)); }); }
      else if (S.comp === 'pad' || S.comp === 'softPad' || S.comp === 'brassPad') { if (P.bar % P.bpc === 0) chord.forEach(m => this.inst(S.comp, t0, m, beat * 4 * P.bpc, (S.comp === 'brassPad' ? .2 : .16) * fadeV)); }
      else P.compR.forEach((on, i) => { if (on) chord.forEach((m, k) => this.inst(S.comp, at(i) + k * .008, m, s16 * (i === 0 ? 7 : 4), .22 * fadeV * (sec.thin ? .8 : 1))); });
      if (S.pad && P.bar % P.bpc === 0) chord.slice(0, 3).forEach(m => this.inst('softPad', t0, m - 12, beat * 4 * P.bpc, .08 * fadeV));
      if (S.stab && P.stabR && (sec.lead || sec.full)) P.stabR.forEach((on, i) => { if (on) chord.slice(0, 3).forEach(m => this.inst(S.stab, at(i), m + 12, s16 * 1.6, .12 * fadeV)); });
    }
    // bass
    if (sec.bass) {
      const b = S.bass, r = root, fifth = this.chord(P, deg + 4, 40, 1)[0], nextR = this.chord(P, nextDeg, 40, 1)[0];
      if (S.bassStyle === 'walk') { const notes = [r, chance(.5) ? r + 4 + (P.scale[2] === 3 ? -1 : 0) : fifth, fifth + (chance(.5) ? 2 : 0), nextR + (chance(.5) ? 1 : -1)]; notes.forEach((m, k) => this.inst(b, at(k * 4), m, beat * .9, .5 * fadeV)); }
      else if (S.bassStyle === 'trap') { S.kit.kick.forEach((on, i) => { if (on) this.inst(b, at(i), r, i === 0 ? beat * 2 : beat, .55 * fadeV); }); }
      else if (S.bassStyle === 'march') { this.inst(b, at(0), r, beat * 1.6, .45 * fadeV); this.inst(b, at(8), fifth - 12 < 28 ? fifth : fifth - 12, beat * 1.6, .4 * fadeV); }
      else if (S.bassStyle === 'bossa') { this.inst(b, at(0), r, beat * 1.4, .4 * fadeV); this.inst(b, at(6), fifth - 12 < 28 ? fifth : fifth - 12, beat * .6, .36 * fadeV); this.inst(b, at(8), fifth - 12 < 28 ? fifth : fifth - 12, beat * 1.4, .36 * fadeV); this.inst(b, at(14), r, beat * .5, .3 * fadeV); }
      else if (S.bassStyle === 'whole') { if (P.bar % P.bpc === 0) this.inst(b, at(0), r, beat * 4 * P.bpc, .3 * fadeV); }
      else if (S.bassStyle === 'lofi') { this.inst(b, at(0), r, beat * 1.5, .45 * fadeV); if (chance(.6)) this.inst(b, at(10), chance(.5) ? r : r + 12, beat * .8, .35 * fadeV); if (chance(.3)) this.inst(b, at(14), nextR, beat * .5, .3 * fadeV); }
      else { this.inst(b, at(0), r, beat * 1.4, .45 * fadeV); if (chance(.7)) this.inst(b, at(6), r, beat * .5, .32 * fadeV); this.inst(b, at(8), chance(.6) ? r : fifth, beat * 1.2, .4 * fadeV); if (chance(.4)) this.inst(b, at(14), nextR, beat * .4, .3 * fadeV); }
    }
    // drums
    if (sec.drums && S.kit) {
      const K = S.kit, fill = P.bar === sec.bars - 1 && chance(.6);
      for (let i = 0; i < 16; i++) {
        const v = fadeV * (i % 4 === 0 ? 1 : .8) * rnd(.85, 1);
        if (K.kick?.[i] && !(fill && i > 11)) this.drum(S.softKick ? 'softKick' : 'kick', at(i), v);
        if (K.kick && !K.kick[i] && i % 2 === 0 && chance(.05)) this.drum('kick', at(i), v * .6);
        if (K.snare?.[i]) this.drum(S.march ? 'march' : 'snare', at(i), v * (S.march && i % 4 ? .55 : 1));
        if (S.march && fill && i >= 12) { this.drum('march', at(i), v); this.drum('march', at(i) + s16 / 2, v * .7); }
        if (!S.march && fill && i >= 12 && chance(.6)) this.drum('snare', at(i), v * .7);
        if (K.snare && !K.snare[i] && chance(.06)) this.drum('ghost', at(i), v * .5);
        if (K.clap?.[i]) this.drum('clap', at(i), v * .8);
        if (K.hat?.[i]) this.drum(i % 8 === 6 && chance(.25) ? 'openHat' : 'hat', at(i), v * (i % 4 ? .55 : .8));
        if (K.hat && S.name !== 'arena' && !K.hat[i] && chance(.08)) this.drum('hat', at(i), v * .35);
        if (K.ride?.[i]) this.drum('ride', at(i), v * .7);
        if (K.brush?.[i]) this.drum('brush', at(i), v);
        if (K.rim?.[i]) this.drum('rim', at(i), v * .7);
        if (K.shaker?.[i]) this.drum('shaker', at(i), v * (i % 2 ? .4 : .6));
        if (K.bassDrum?.[i]) this.drum('bassDrum', at(i), v);
        if (K.crash?.[i] && P.bar === 0 && sec.n !== 'intro') this.drum('crash', at(i), v * .6);
      }
    }
    // melody: the motif, moved onto the current chord and varied
    if (sec.lead) {
      const bar2 = P.bar % 2, chordTones = this.chord(P, deg, 74, 4);
      let deg0 = P.scale.indexOf(((chordTones[0] - P.key) % 12 + 12) % 12); if (deg0 < 0) deg0 = 0;
      const base = deg + 7 * Math.round((((S.leadRange[0] + S.leadRange[1]) / 2) - this.scaleNote(P, deg)) / 12);
      for (const n of P.motif) {
        if (Math.floor(n.s / 16) !== bar2) continue;
        if (sec.vary && chance(.25)) continue;               // leave some space
        let d = base + n.step + (sec.vary === 2 && bar2 ? 2 : 0) + (sec.vary && chance(.2) ? pick([-1, 1]) : 0);
        let m = this.scaleNote(P, d); while (m < S.leadRange[0]) m += 12; while (m > S.leadRange[1]) m -= 12;
        // land on a chord tone on strong beats
        if (n.s % 4 === 0) { let best = m, bd = 99; for (const c of chordTones) for (const o of [-12, 0, 12]) { const dd = Math.abs(c + o - m); if (dd < bd && c + o >= S.leadRange[0] && c + o <= S.leadRange[1]) { bd = dd; best = c + o; } } m = best; }
        this.inst(P.lead, at(n.s % 16), m, s16 * n.d, .3 * fadeV);
        if (S.name === 'stadium' && sec.full) this.inst(P.lead, at(n.s % 16), m - 12, s16 * n.d, .18 * fadeV);
      }
    }
    // next bar
    this.next = t0 + beat * 4; P.bar++; P.total++;
    if (P.bar >= sec.bars) { P.bar = 0; P.sec++; if (P.sec >= P.sections.length) { this.piece = null; this.restUntil = this.next + rnd(14, 34); this.next += 1.5; } }
  }

  /* ----- instruments ----- */
  env(g, t, a, peak, dec, dur, rel) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); if (dec) g.gain.setTargetAtTime(peak * dec[0], t + a, dec[1]); g.gain.setTargetAtTime(0, t + Math.max(a, dur), rel); }
  osc(type, f, t, stop) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(stop); return o; }
  route(node, wet = 1) { node.connect(this.dry); if (wet) { const s = this.ctx.createGain(); s.gain.value = wet; node.connect(s); s.connect(this.send); } }
  inst(kind, t, m, dur, v) {
    const ctx = this.ctx, f = mtof(m), g = ctx.createGain(), end = t + dur + 2.5; g.gain.value = 0;
    const lp = (fr, q = .7) => { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.setValueAtTime(fr, t); b.Q.value = q; return b; };
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (pan) { pan.pan.value = rnd(-.35, .35); g.connect(pan); }
    const outNode = pan || g;
    if (kind === 'epiano') { // FM electric piano
      const c = this.osc('sine', f, t, end), mod = this.osc('sine', f, t, end), mg = ctx.createGain(); mg.gain.setValueAtTime(f * 1.6 * v, t); mg.gain.setTargetAtTime(f * .15, t, .35); mod.connect(mg); mg.connect(c.frequency);
      const c2 = this.osc('sine', f * 2, t, end), g2 = ctx.createGain(); g2.gain.value = .12; c2.connect(g2); g2.connect(g);
      if (this.S.wobble) { const l = this.osc('sine', .7, t, end), lg = ctx.createGain(); lg.gain.value = f * .004; l.connect(lg); lg.connect(c.frequency); }
      c.connect(g); this.env(g, t, .006, v * .5, [.45, .9], dur, .25);
    } else if (kind === 'pluck' || kind === 'nylon') {
      const o = this.osc(kind === 'nylon' ? 'triangle' : 'sawtooth', f, t, end), b = lp(kind === 'nylon' ? 2600 : 3800 * v + 900); b.frequency.setTargetAtTime(kind === 'nylon' ? 1200 : 700, t, .18); o.connect(b); b.connect(g);
      this.env(g, t, .003, v * (kind === 'nylon' ? .6 : .32), [.0, kind === 'nylon' ? .5 : .3], dur, .15);
    } else if (kind === 'kalimba' || kind === 'glock' || kind === 'vibes') {
      const o = this.osc('sine', f, t, end), o2 = this.osc('sine', f * (kind === 'glock' ? 2.76 : 4.01), t, end), g2 = ctx.createGain(); g2.gain.setValueAtTime(kind === 'vibes' ? .08 : .25, t); g2.gain.setTargetAtTime(0, t, .06); o2.connect(g2); g2.connect(g); o.connect(g);
      if (kind === 'vibes') { const l = this.osc('sine', 5.5, t, end), lg = ctx.createGain(); lg.gain.value = .25; const am = ctx.createGain(); am.gain.value = .75; l.connect(lg); lg.connect(am.gain); o.disconnect(); o.connect(am); am.connect(g); }
      this.env(g, t, .004, v * (kind === 'glock' ? .35 : .5), [0, kind === 'vibes' ? 1.1 : .55], dur, .3);
    } else if (kind === 'piano' || kind === 'pianoBass') {
      [[1, 1], [2, .35], [3, .12], [4.02, .05]].forEach(([h, a]) => { const o = this.osc('sine', f * h, t, end), gg = ctx.createGain(); gg.gain.value = a; o.connect(gg); gg.connect(g); });
      const decay = Math.max(.35, 2.2 - (m - 48) * .03); this.env(g, t, .004, v * (kind === 'pianoBass' ? .5 : .38), [0, decay], dur, .3);
    } else if (kind === 'whistle' || kind === 'flute' || kind === 'synthLead' || kind === 'sax') {
      const o = this.osc(kind === 'synthLead' ? 'square' : kind === 'sax' ? 'sawtooth' : 'triangle', f, t, end), b = lp(kind === 'sax' ? 1800 : kind === 'synthLead' ? 2400 : 3200, kind === 'sax' ? 2 : .7);
      const l = this.osc('sine', 5.2, t, end), lg = ctx.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .006, t + .25); l.connect(lg); lg.connect(o.frequency);
      if (kind === 'flute' || kind === 'whistle') { const n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.start(t, Math.random()); n.stop(end); const nb = ctx.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = f * 2; nb.Q.value = 3; const ng = ctx.createGain(); ng.gain.value = .05; n.connect(nb); nb.connect(ng); ng.connect(g); }
      o.connect(b); b.connect(g); this.env(g, t, kind === 'sax' ? .05 : .03, v * (kind === 'synthLead' ? .12 : kind === 'sax' ? .2 : .32), [.8, .4], dur * .95, .12);
    } else if (kind === 'brass' || kind === 'brassPad') {
      const o = this.osc('sawtooth', f, t, end), o2 = this.osc('sawtooth', f * 1.004, t, end), b = lp(500, 1.2); b.frequency.linearRampToValueAtTime(kind === 'brass' ? 2600 * v + 900 : 1400, t + .07); b.frequency.setTargetAtTime(kind === 'brass' ? 1500 : 1100, t + .08, .3);
      o.connect(b); o2.connect(b); b.connect(g); this.env(g, t, kind === 'brass' ? .035 : .25, v * (kind === 'brass' ? .2 : .12), [.75, .5], dur, kind === 'brass' ? .1 : .6);
    } else if (kind === 'pad' || kind === 'softPad') {
      const b = lp(kind === 'pad' ? 1100 : 750); for (const d of [-.006, .006]) { const o = this.osc(kind === 'pad' ? 'sawtooth' : 'triangle', f * (1 + d), t, end); o.connect(b); }
      const l = this.osc('sine', .15, t, end), lg = ctx.createGain(); lg.gain.value = 250; l.connect(lg); lg.connect(b.frequency); b.connect(g);
      this.env(g, t, Math.min(1, dur * .3), v * .4, null, dur, .9);
    } else if (kind === 'bass' || kind === 'upright' || kind === 'tuba') {
      const o = this.osc(kind === 'tuba' ? 'sawtooth' : 'triangle', f, t, end), o2 = this.osc('sine', f, t, end), b = lp(kind === 'upright' ? 900 : kind === 'tuba' ? 700 : 1100); b.frequency.setTargetAtTime(kind === 'upright' ? 400 : 500, t, .12);
      o.connect(b); o2.connect(b); b.connect(g); this.env(g, t, kind === 'tuba' ? .04 : .008, v * .6, kind === 'upright' ? [.3, .3] : [.75, .6], dur, .08);
      this.route(outNode, 0); return;
    } else if (kind === 'sub') { // 808
      const o = this.osc('sine', f * 1.8, t, end); o.frequency.exponentialRampToValueAtTime(f, t + .06);
      const sh = ctx.createWaveShaper(); const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 2.2); } sh.curve = curve; o.connect(sh); sh.connect(g);
      this.env(g, t, .005, v * .55, [.6, .5], dur, .2); this.route(outNode, 0); return;
    }
    this.route(outNode, 1);
  }
  noise(t, end) { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.start(t, Math.random()); s.stop(end); return s; }
  drum(kind, t, v) {
    const ctx = this.ctx, g = ctx.createGain(); g.gain.value = 0; const end = t + 1.6;
    const filt = (type, fr, q = 1) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = fr; b.Q.value = q; return b; };
    const hit = (peak, tau) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .002); g.gain.setTargetAtTime(0, t + .002, tau); };
    let wet = .15;
    if (kind === 'kick' || kind === 'softKick' || kind === 'bassDrum') { const o = this.osc('sine', kind === 'bassDrum' ? 110 : 150, t, end); o.frequency.exponentialRampToValueAtTime(kind === 'bassDrum' ? 55 : 44, t + .12); o.connect(g); hit(v * (kind === 'softKick' ? .35 : kind === 'bassDrum' ? .7 : .85), kind === 'bassDrum' ? .2 : .14); wet = kind === 'bassDrum' ? .3 : 0; }
    else if (kind === 'snare' || kind === 'ghost' || kind === 'march') { const n = this.noise(t, end), b = filt('bandpass', kind === 'march' ? 3000 : 1900, .8); n.connect(b); b.connect(g); const o = this.osc('triangle', 190, t, end); o.frequency.exponentialRampToValueAtTime(150, t + .05); const og = ctx.createGain(); og.gain.value = .5; o.connect(og); og.connect(g); hit(v * (kind === 'ghost' ? .12 : kind === 'march' ? .42 : .4), kind === 'march' ? .055 : .09); wet = .25; }
    else if (kind === 'clap') { const n = this.noise(t, end), b = filt('bandpass', 1300, 1.2); n.connect(b); b.connect(g); for (let i = 0; i < 3; i++) { g.gain.setValueAtTime(v * .35, t + i * .011); g.gain.setTargetAtTime(0, t + i * .011 + .002, .008); } g.gain.setValueAtTime(v * .35, t + .033); g.gain.setTargetAtTime(0, t + .035, .09); wet = .35; }
    else if (kind === 'hat' || kind === 'openHat') { const n = this.noise(t, end), b = filt('highpass', 7500); n.connect(b); b.connect(g); hit(v * .14, kind === 'openHat' ? .12 : .025); wet = .05; }
    else if (kind === 'ride') { const n = this.noise(t, end), b = filt('bandpass', 6500, 1.5); n.connect(b); b.connect(g); const o = this.osc('sine', 3150, t, end), og = ctx.createGain(); og.gain.value = .08; o.connect(og); og.connect(g); hit(v * .12, .35); wet = .3; }
    else if (kind === 'brush') { const n = this.noise(t, end), b = filt('bandpass', 2800, .6); n.connect(b); b.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .14, t + .03); g.gain.setTargetAtTime(0, t + .03, .12); wet = .3; }
    else if (kind === 'rim') { const o = this.osc('sine', 1750, t, end); o.connect(g); const n = this.noise(t, end), b = filt('highpass', 3000); n.connect(b); b.connect(g); hit(v * .18, .018); wet = .3; }
    else if (kind === 'shaker') { const n = this.noise(t, end), b = filt('highpass', 5500); n.connect(b); b.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .07, t + .012); g.gain.setTargetAtTime(0, t + .015, .03); wet = .1; }
    else if (kind === 'crash') { const n = this.noise(t, end), b = filt('highpass', 4200); n.connect(b); b.connect(g); hit(v * .16, .9); wet = .4; }
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (pan) { pan.pan.value = kind === 'hat' || kind === 'shaker' || kind === 'ride' ? .3 : kind === 'rim' ? -.25 : 0; g.connect(pan); }
    this.route(pan || g, wet);
  }
}
