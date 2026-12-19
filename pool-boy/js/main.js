// Pool Boy: The First Shot. Milestone 1 slice: third-person movement, a small
// block of Stillwater with three interiors, talking NPCs, a shop, the first
// quest, title and pause menus, a map, settings and saving.
import * as THREE from 'three';
import { buildWorld, makeCar } from './world.js';
import { Director } from './cinema.js';
import { createStory, storyActive, MISSIONS, missionOf } from './story.js';
import { makePerson } from './people.js';
import { NPCS, QUEST, ITEMS, BAILEY, TIPS, TOUCH_TIPS } from './data.js';
import { audio } from './audio.js';
import { PoolGame } from './pool.js';
import { GolfGame } from './golf.js';
import { BballGame } from './bball.js';
import { createHoops } from './hoops.js';
import { createDetail } from './detail.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};

/* ---------------- settings ---------------- */
const SETTINGS_KEY = 'poolboy.settings.v1', SAVE_KEY = 'poolboy.save.v1';
const DEFAULTS = { master: .8, music: .7, sfx: .8, ambience: .6, sens: 1, invertY: false, fov: 65, textSize: 1, shadows: true };
const settings = { ...DEFAULTS, ...(store.get(SETTINGS_KEY) || {}) };
const SETTING_ROWS = [
  ['Audio', [['master', 'Master volume', 0, 1, .05, '%'], ['music', 'Music', 0, 1, .05, '%'], ['sfx', 'Sound effects', 0, 1, .05, '%'], ['ambience', 'Ambience', 0, 1, .05, '%']]],
  ['Controls', [['sens', 'Camera sensitivity', .3, 2.5, .05, 'x'], ['invertY', 'Invert camera up and down']]],
  ['Display', [['fov', 'Field of view', 50, 90, 1, '°'], ['shadows', 'Shadows']]],
  ['Accessibility', [['textSize', 'Text size', .85, 1.4, .05, 'x']]],
];
function applySettings() {
  audio.setVolumes({ master: settings.master, music: settings.music, sfx: settings.sfx, ambience: settings.ambience });
  camera.fov = settings.fov; camera.updateProjectionMatrix();
  document.documentElement.style.setProperty('--fs', settings.textSize);
  sun.castShadow = settings.shadows;
  store.set(SETTINGS_KEY, settings);
}

/* ---------------- renderer and scene ---------------- */
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true }); // log depth: no flicker where roads, lines and walls nearly touch
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, 1, .08, 500);
const hemi = new THREE.HemisphereLight('#d6e8ff', '#5d6b48', 1);
const sun = new THREE.DirectionalLight('#ffe0b5', 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 160 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
scene.add(hemi, sun, sun.target);
// sky dome for the street
const skyTex = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#5f97c9'); gr.addColorStop(.45, '#a9cbe4'); gr.addColorStop(.52, '#f2d9b5'); gr.addColorStop(1, '#e8c79a'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }));
scene.add(sky);
const LIGHTS = {
  outside: { bg: null, fog: ['#c9dbe6', 70, 230], hemi: ['#d6e8ff', '#5d6b48', 1], sun: ['#ffe0b5', 2.6], dir: [-40, 55, 30], exposure: 1 },
  arena: { bg: '#0d1114', fog: null, hemi: ['#ffffff', '#3b3f44', .85], sun: ['#fff6ea', 1.9], dir: [6, 40, 10], exposure: 1.05 },
  shop: { bg: '#101418', fog: null, hemi: ['#ffffff', '#8a8a80', 1.2], sun: ['#ffffff', 1.1], dir: [3, 20, 6], exposure: 1 },
  hall: { bg: '#07090b', fog: null, hemi: ['#ffe9c9', '#2a3a30', .65], sun: ['#ffe2b8', .55], dir: [2, 20, 4], exposure: .95 },
  room: { bg: '#0d0f12', fog: null, hemi: ['#fff1dc', '#3a3430', .9], sun: ['#fff1dc', .7], dir: [3, 20, 6], exposure: 1 },
  sunset: { bg: null, fog: ['#e8b88a', 80, 260], hemi: ['#ffd2a6', '#5a4a3a', .8], sun: ['#ff9a52', 2.2], dir: [-60, 18, 10], exposure: 1.05 },
  night: { bg: '#05070b', fog: null, hemi: ['#5a6a9a', '#141820', .45], sun: ['#9fb0ff', .25], dir: [10, 30, 10], exposure: 1 },
  golf: { bg: null, fog: ['#cfe0ea', 160, 470], hemi: ['#d6e8ff', '#5d6b48', 1.05], sun: ['#ffe6c2', 2.6], dir: [-40, 60, 30], exposure: 1.02 },
  weights: { bg: '#14181c', fog: null, hemi: ['#ffffff', '#5a5f66', 1.5], sun: ['#ffffff', .8], dir: [4, 30, 8], exposure: 1.12 },
  gym: { bg: '#0d1114', fog: null, hemi: ['#ffffff', '#3b3f44', 1], sun: ['#ffffff', 1.4], dir: [4, 30, 8], exposure: 1.05 },
};

let areas = {}, npcs = [], player, marker;
const S = { area: 'outside' };          // the save state (filled by newGame/loadGame)
let mode = 'loading', prevMode = null;

/* ---------------- boot ---------------- */
async function boot() {
  try { await Promise.race([document.fonts.load('700 100px Oswald'), new Promise(r => setTimeout(r, 2500))]); } catch (e) { }
  areas = buildWorld(scene);
  // Bailey
  player = { pos: new THREE.Vector3(), vy: 0, vel: new THREE.Vector3(), yaw: 0, ground: true, person: makePerson(BAILEY), r: .32, stepPhase: 0 };
  scene.add(player.person.root);
  const box = new THREE.Mesh(new THREE.BoxGeometry(.42, .26, .3), new THREE.MeshStandardMaterial({ color: '#9fd3f0', roughness: .3, transparent: true, opacity: .85 }));
  box.position.set(0, .2, .26); box.castShadow = true; box.visible = false; player.person.p.torso.add(box); player.box = box;
  // NPCs
  for (const def of NPCS) {
    const person = makePerson(def.look); const area = areas[def.area];
    def.rootY = (def.y || 0) + (def.seat != null ? def.seat - .9 * ((def.look.height || 1.75) / 1.75) : 0); // seated people sit on their chair
    person.root.position.set(def.x, def.rootY, def.z); person.root.rotation.y = def.yaw; person.pose = def.pose || null;
    area.group.add(person.root);
    if (def.pose === 'cue') { const cue = new THREE.Mesh(new THREE.CylinderGeometry(.011, .016, 1.45, 6), new THREE.MeshStandardMaterial({ color: '#c79a5a', roughness: .4 })); cue.position.set(0, -.3, .05); cue.rotation.x = .2; person.p.elR.add(cue); }
    if (def.pose === 'mop') { const mop = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.4, 6), new THREE.MeshStandardMaterial({ color: '#9aa3a8' })); mop.position.set(0, -.28, .1); mop.rotation.x = .6; person.p.elR.add(mop); }
    npcs.push({ def, person, area, x: def.x, z: def.z, yaw: def.yaw, wp: 0, wait: Math.random() * 3, talking: false });
  }
  marker = new THREE.Mesh(new THREE.OctahedronGeometry(.22), new THREE.MeshStandardMaterial({ color: '#C8A665', emissive: '#C8A665', emissiveIntensity: .7, metalness: .6, roughness: .3 }));
  scene.add(marker);
  addEventListener('resize', resize); resize();
  applySettings();
  bindInput(); bindMenus();
  // compile every building's shaders now, behind the loading screen, so walking through a door doesn't freeze the game (and the music)
  for (const id of Object.keys(areas)) { setArea(id); try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera); } catch (e) { } }
  setArea('outside');
  $('loading').classList.add('hide');
  showTitle();
  requestAnimationFrame(loop);
  pool = new PoolGame({ scene, camera, renderer, audio, onEnd: poolEnded });
  director = new Director({ camera, areas, audio, showArea });
  golf = new GolfGame({ scene, camera, audio, area: areas.golf, subtitle, isTouch: () => touch.on });
  bball = new BballGame({ scene, camera, audio, area: areas.hsgym, subtitle });
  hoops = createHoops({ scene, areas, player, S, audio, camera, mode: () => mode, canShoot: () => story.allowShoot() && !storyCarry, onMake: (b) => story.onMake(b) });
  detail = createDetail({ scene, areas, player, hoops, S, camera, mode: () => mode, busyCourt: () => storyActive(S) && S.story.m === 'M03' });
  story = createStory({ S, areas, npcs, player, director, pool, audio, makeCar, hoops, mode: () => mode, save, updateHUD, toast, subtitle, showPlace,
    playCine, startTutorial, teleport, startSenior, missionComplete, startGolf, startBball, giveItem: (id) => { S.bag[id] = (S.bag[id] || 0) + 1; toast('Got: ' + ITEMS[id].name); }, carry: (on) => { storyCarry = on; } });
  pool.requestLeave = () => askLeavePool();
  pool.onOver = () => releaseLook();
  pool.onPlace = () => releaseLook(); // ball in hand: free the cursor so the cue ball can follow it // free the mouse so the result screen can be clicked
  window.__game = { S, get mode() { return mode; }, player, areas, npcs, goArea, newGame, save, interact: () => interact(), openTalk, setCam: (y, p) => { camYaw = y; camPitch = p; }, renderer, get story() { return story; }, get hoops() { return hoops; }, get director() { return director; }, playCine: (q, cb) => playCine(q, cb), get pool() { return pool; }, startPool: (o) => G.startPool(o), get golf() { return golf; }, startGolf: (o) => startGolf(o), get bball() { return bball; }, startBball: (o) => startBball(o) };
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

/* ---------------- areas ---------------- */
function setArea(id) {
  S.area = id; const A = areas[id];
  for (const a of Object.values(areas)) a.group.visible = a.id === id;
  const L = LIGHTS[A.lightPreset || id] || LIGHTS.outside;
  scene.background = L.bg ? new THREE.Color(L.bg) : null; sky.visible = !A.indoor;
  scene.fog = L.fog ? new THREE.Fog(...L.fog) : null;
  hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
  sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; sun.userData.dir = L.dir;
  Object.assign(sun.shadow.camera, A.indoor ? { left: -30, right: 30, top: 30, bottom: -30 } : { left: -38, right: 38, top: 38, bottom: -38 }); sun.shadow.camera.updateProjectionMatrix();
  renderer.toneMappingExposure = L.exposure;
  areas.bowl.waterCase.visible = !!S.arenaWater;
}
const AREA_MUSIC = { outside: 'campus', arena: 'arena', bowl: 'arena', locker: 'arena', stadium: 'stadium', hall: 'pool', mart: 'mart', library: 'library', dorm: 'dorm', lecture: 'lecture', weights: 'gym', offices: 'library', golf: 'golf', apartment: 'dorm' };
function areaMusic(id) { return 'gen:' + (AREA_MUSIC[id] || 'campus'); } // a different style in every building, composed as you play
function areaAmbience(id) { return id === 'golf' ? 'park' : id === 'outside' ? 'street' : id === 'arena' || id === 'bowl' ? 'arena' : id === 'stadium' ? 'street' : 'room'; }
let transitioning = false;
function goArea(to, spawnKey) {
  if (transitioning) return; transitioning = true;
  audio.sfx('door'); $('fade').style.opacity = 1;
  setTimeout(() => {
    const same = to === S.area;
    setArea(to);
    const sp = areas[to].spawns[spawnKey] || areas[to].spawns.fromStreet;
    placePlayer(sp.x, sp.z, sp.yaw, sp.y || 0); camYaw = sp.yaw; camPitch = .22;
    if (!same) { audio.music(areaMusic(to)); audio.ambience(areaAmbience(to)); }
    showPlace(sp.place || (to === 'outside' ? 'Main Street' : areas[to].name), to === 'outside' ? 'STILLWATER' : sp.place ? areas[to].name.toUpperCase() : 'NOW ENTERING');
    updateHUD(); save(true);
    $('fade').style.opacity = 0; transitioning = false;
  }, 300);
}
function placePlayer(x, z, yaw, y = 0) { player.pos.set(x, groundAt(x, z, y + 2), z); player.yaw = yaw; player.vel.set(0, 0, 0); player.vy = 0; }

/* ---------------- state ---------------- */
function freshState() { const st = areas.outside.spots.start; return { v: 1, layout: 3, y: 0, area: 'outside', x: st.x, z: st.z, yaw: st.yaw, cash: 40, bag: {}, quest: { step: 0, done: false }, met: {}, playtime: 0, arenaWater: false, savedAt: 0 }; }
function save(auto = false) {
  if (!player) return false;
  Object.assign(S, { x: +player.pos.x.toFixed(2), z: +player.pos.z.toFixed(2), y: +player.pos.y.toFixed(2), yaw: +player.yaw.toFixed(3), layout: 3, savedAt: Date.now() });
  const ok = store.set(SAVE_KEY, S);
  if (!auto) toast(ok ? 'Game saved' : 'Could not save in this browser');
  return ok;
}
function readSave() { const d = store.get(SAVE_KEY); return d && d.v === 1 && areas[d.area] && typeof d.x === 'number' ? d : null; }
function startPlay(data, intro) {
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, data); hoops.dropHeld(); storyCarry = false;
  if (S.layout !== 3 && (S.area === 'arena' || S.area === 'bowl')) { const sp = areas.arena.spawns.fromStreet; Object.assign(S, { area: 'arena', x: sp.x, z: sp.z, y: 0, yaw: sp.yaw, layout: 3 }); } // the arena was rebuilt
  setArea(S.area); placePlayer(S.x, S.z, S.yaw, S.y || 0); camYaw = S.yaw; camPitch = .22;
  for (const n of npcs) { n.x = n.def.x; n.z = n.def.z; n.wp = 0; }
  $('title').classList.add('hide'); $('hud').classList.remove('hide');
  setMode('play');
  audio.init(); audio.music(areaMusic(S.area)); audio.ambience(areaAmbience(S.area));
  updateHUD();
  if (intro) { showPlace('Senior year', 'GALLAGHER-IBA ARENA · STILLWATER', 4200); setTimeout(() => subtitle('Bailey', "Head manager. Guess we've got a little more responsibility now."), 1400); }
  else showPlace(areas[S.area].name, 'WELCOME BACK');
  tipIdx = 0; showTip();
  canvas.focus(); requestLook();
}
function newGame(prologue = true) {
  startPlay(freshState(), !prologue);
  if (prologue) { S.quest = { step: 0, done: false }; story.begin(); } else { S.story = { done: true, m: 'M03', step: 'c05', completed: ['M01', 'M02', 'M03'], flags: {} }; }
  save(true);
}
function chooseStart() {
  sheetBack = 'title'; setMode('sheet'); $('title').classList.add('hide');
  $('sheet').innerHTML = `<h2>New game</h2><p class="lead">Where do you want to start?</p><div class="menu" style="display:grid;gap:8px">
    <button class="btn primary" data-s="pro">From the beginning<small style="display:block;color:var(--gray);font-weight:500">Missions 1 to 3: childhood, freshman year, joining the staff. About 20 minutes.</small></button>
    <button class="btn" data-s="sen">Skip to senior year<small style="display:block;color:var(--gray);font-weight:500">Start as head manager with JJ.</small></button>
    <button class="btn" data-close>Back</button></div>`;
  $('sheet').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { $('sheetView').classList.add('hide'); newGame(b.dataset.s === 'pro'); } else if (e.target.closest('[data-close]')) back(); };
  $('sheet').querySelector('[data-s]').focus();
}

/* ---------------- game actions used by dialogue ---------------- */
const G = {
  advance(step) { S.quest.step = step; save(true); updateHUD(); if (QUEST.steps[step]?.target) toast('New objective: ' + QUEST.steps[step].text); audio.sfx('select'); },
  toast: m => toast(m),
  giveCash(n, why) { S.cash += n; toast(`${why}  +$${n}`); updateHUD(); },
  take(id) { if (S.bag[id]) { S.bag[id]--; if (!S.bag[id]) delete S.bag[id]; } updateHUD(); },
  arenaWater(v) { S.arenaWater = v; areas.bowl.waterCase.visible = v; },
  openShop: () => { closeTalk(false); openShop(); },
  startPool(opts) { closeTalk(false); startPool(opts); },
  startGolf(opts) { startGolf(opts); },
  completeQuest() { S.quest.done = true; save(true); updateHUD(); audio.sfx('quest'); showPlace(QUEST.title, 'QUEST COMPLETE', 4200); setTimeout(() => { if (!story.nextSeniorMission()) toast('Free roam: talk to anyone, or explore Stillwater'); }, 5200); },
};

/* ---------------- story: cutscenes, tutorial, missions ---------------- */
let director = null, story = null, hoops = null, detail = null, storyCarry = false;
function showArea(id, preset, skyOn) { // show one area and light it, without moving Bailey (used by cutscenes)
  for (const a of Object.values(areas)) a.group.visible = a.id === id;
  const L = LIGHTS[preset] || LIGHTS[areas[id].lightPreset] || LIGHTS.outside;
  scene.background = L.bg ? new THREE.Color(L.bg) : null; sky.visible = skyOn ?? !areas[id].indoor;
  scene.fog = L.fog ? new THREE.Fog(...L.fog) : null;
  hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
  sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; sun.userData.dir = L.dir; renderer.toneMappingExposure = L.exposure;
  const c = director.camera.position, d = L.dir; sun.position.set(c.x + d[0], d[1], c.z + d[2]); sun.target.position.set(c.x, 0, c.z);
}
function playCine(seq, onEnd) {
  releaseLook(); setMode('cine'); $('hud').classList.add('hide'); marker.visible = false; player.person.root.visible = false;
  for (const n of npcs) n.person.root.visible = false;
  director.baseFov = settings.fov;
  director.play(seq, () => { for (const n of npcs) n.person.root.visible = npcShown(n); setArea(S.area); $('hud').classList.remove('hide'); setMode('play'); updateHUD(); onEnd?.(); if (mode === 'play') requestLook(); });
}
function startTutorial(onDone) {
  $('hud').classList.add('hide'); player.person.root.visible = false; showArea('sets', 'room', false);
  const A = areas.sets, t = A.sets.rec.table;
  pool.startTutorial({ origin: new THREE.Vector3(A.offset.x + t.x, 0, A.offset.z + t.z), onDone: () => { $('hud').classList.remove('hide'); setMode('play'); setArea(S.area); onDone(); } });
  pool.hud.querySelector('#pExit').classList.add('hide');
  setMode('pool'); requestLook();
}
function teleport(area, x, z, yaw) { const A = areas[area]; setArea(area); placePlayer(A.offset.x + x, A.offset.z + z, yaw); camYaw = yaw; camPitch = .22; audio.music(areaMusic(area)); audio.ambience(areaAmbience(area)); updateHUD(); }
function startSenior() { // after M03: the senior-year game opens, starting with "First Day as Head Manager"
  S.quest = { step: 0, done: false };
  teleport('bowl', -10.2, -47 - 12.4, Math.PI * .7);
  showPlace('Senior year', 'GALLAGHER-IBA ARENA · STILLWATER', 4200);
  updateHUD(); save(true);
}
// a round at Lakeside with Alex (the front nine by default)
function startGolf({ holes = [1, 2, 3, 4, 5, 6, 7, 8, 9], onEnd } = {}) {
  closeTalk(false); if (S.area !== 'golf') setArea('golf');
  $('hud').classList.add('hide'); $('prompt').classList.add('hide'); marker.visible = false; player.person.root.visible = false;
  for (const n of npcs) if (n.def.id === 'alexg') n.person.root.visible = false;
  audio.music(areaMusic('golf')); audio.ambience('park');
  golf.start({ holes, partnerLook: NPCS.find(n => n.id === 'alex').look, baileyLook: BAILEY, onEnd: (res) => {
    setMode('play'); $('hud').classList.remove('hide'); const sp = areas.golf.spawns.porch; placePlayer(sp.x, sp.z, sp.yaw); camYaw = sp.yaw; updateHUD();
    S.golf = S.golf || { rounds: 0, best: null }; S.golf.rounds++; S.golf.best = S.golf.best == null ? res.bailey : Math.min(S.golf.best, res.bailey); save(true);
    showPlace(`${res.bailey} (${res.bailey - res.par === 0 ? 'E' : (res.bailey > res.par ? '+' : '') + (res.bailey - res.par)})`, `FRONT NINE · ALEX SHOT ${res.alex}`, 4200);
    onEnd?.(res); requestLook();
  } });
  setMode('golf'); requestLook();
}
// Alex's flashback: the state championship, played as Alex
function startBball({ onEnd } = {}) {
  closeTalk(false); setArea('hsgym');
  $('hud').classList.add('hide'); $('prompt').classList.add('hide'); marker.visible = false; player.person.root.visible = false;
  audio.music(null); audio.ambience('arena');
  bball.start({ alexLook: NPCS.find(n => n.id === 'alex').look, onEnd: (res) => {
    setMode('play'); $('hud').classList.remove('hide'); setArea('golf'); const sp = areas.golf.spawns.porch; placePlayer(sp.x, sp.z, sp.yaw); camYaw = sp.yaw;
    audio.music(areaMusic('golf')); audio.ambience('park'); updateHUD(); onEnd?.(res);
  } });
  setMode('bball'); releaseLook();
}
function missionComplete(m) { audio.sfx('quest'); showPlace(m.title, `${m.id} · MISSION COMPLETE`, 3600); }
const npcShown = (n) => !n.def.when || n.def.when(S);
const prologueStory = () => storyActive(S) && ['M01', 'M02', 'M03'].includes(S.story.m); // the playable prologue, before senior year

/* ---------------- pool ---------------- */
let pool = null, poolCtx = null, golf = null, bball = null;
const OPPONENTS = { alex: { id: 'alex', name: 'Alex', skill: .5 } };
function startPool({ table = 0, opponent = null, practice = false } = {}) {
  const H = areas.hall, t = H.tables[table]; if (!t) return;
  poolCtx = { table, opponent, practice, decor: t.decor };
  const opp = npcs.find(n => n.def.id === opponent); // the opponent waits at the side of the table
  if (opp) { poolCtx.oppHome = { x: opp.x, z: opp.z, yaw: opp.yaw }; opp.x = t.x + .6; opp.z = t.z - 1.45; opp.yaw = 0; }
  t.decor.visible = false; player.person.root.visible = false;
  $('hud').classList.add('hide'); $('prompt').classList.add('hide'); marker.visible = false;
  pool.start({ table, origin: new THREE.Vector3(H.offset.x + t.x, 0, H.offset.z + t.z), opponent: OPPONENTS[opponent] || null, practice, names: ['You', OPPONENTS[opponent]?.name] });
  setMode('pool'); requestLook();
}
function leavePool(result) {
  if (!poolCtx) return; const ctx = poolCtx; poolCtx = null;
  if (pool.active) pool.stop();
  if (ctx.oppHome) { const o = npcs.find(n => n.def.id === ctx.opponent); Object.assign(o, ctx.oppHome); }
  ctx.decor.visible = true; $('hud').classList.remove('hide');
  const t = areas.hall.tables[ctx.table], H = areas.hall; placePlayer(H.offset.x + t.x, H.offset.z + t.z + 1.25, 0); camYaw = Math.PI; camPitch = .25;
  setMode('play'); requestLook(); updateHUD();
  if (ctx.opponent) {
    S.poolResult = result ? (result.won ? 'won' : 'lost') : 'left'; save(true);
    const n = npcs.find(n => n.def.id === ctx.opponent); if (n) setTimeout(() => { if (mode === 'play') openTalk(n); }, 350);
  }
}
function poolEnded(result) { leavePool(result); }
function askLeavePool() { const pr = poolCtx?.practice; releaseLook(); confirmBox('Leave the table?', pr ? 'You can come back and practice any time.' : 'Leaving now counts as giving up this game.', () => leavePool(null)); }

/* ---------------- input ---------------- */
const keys = {};
let lockLostAt = 0, camYaw = 0, camPitch = .22, camDist = 4.2, locked = false, dragging = false, lockSupported = 'requestPointerLock' in canvas, wantLock = false;
function bindInput() {
  addEventListener('keydown', e => {
    if (!audio.ctx && mode === 'title') { audio.init(); audio.music('theme'); }
    keys[e.code] = true;
    if (mode === 'cine') { if (e.code === 'Escape' || e.code === 'KeyP') director.pause(!director.paused); if (e.code === 'Space') e.preventDefault(); return; }
    if (mode === 'bball') {
      if (e.code === 'Escape' || e.code === 'KeyP') { if (performance.now() - lockLostAt > 400) openPause(); return; }
      if (!e.repeat && bball.key(e.code, true)) e.preventDefault(); return;
    }
    if (mode === 'golf') {
      if (e.code === 'Escape' || e.code === 'KeyP') { if (performance.now() - lockLostAt > 400) openPause(); return; }
      if (!e.repeat || /Key[AD]|Arrow(Left|Right)/.test(e.code)) { if (golf.key(e.code, true)) e.preventDefault(); }
      return;
    }
    if (mode === 'pool') {
      if (e.code === 'Escape' || e.code === 'KeyP') { if (performance.now() - lockLostAt > 400) openPause(); return; }
      if (pool.key(e.code, true) || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      return;
    }
    if (mode === 'play') {
      if (e.code === 'KeyF' && hoops.holding()) { if (!e.repeat) hoops.press(true); }
      else if (e.code === 'KeyE' || e.code === 'KeyF' || (e.code === 'Space' && story.lifting())) { if (!e.repeat) interact(); }
      if (e.code === 'Escape' || e.code === 'KeyP') openPause();
      if (e.code === 'KeyM') openMap();
      if (e.code === 'Space') e.preventDefault();
    } else if (mode === 'talk') {
      const n = +e.key; if (n >= 1 && n <= 9) { const b = $('talkOpts').children[n - 1]; if (b) b.click(); }
      if (e.code === 'Escape') closeTalk();
    } else if (e.code === 'Escape') { if (performance.now() - lockLostAt > 400) back(); }
    else if (mode === 'map' && e.code === 'KeyM') back();
    if (mode !== 'play' && (e.code === 'ArrowDown' || e.code === 'ArrowUp')) { moveFocus(e.code === 'ArrowDown' ? 1 : -1); e.preventDefault(); }
  });
  addEventListener('keyup', e => { keys[e.code] = false; if (mode === 'bball') bball.key(e.code, false); if (mode === 'golf') golf.key(e.code, false); if (mode === 'pool') pool.key(e.code, false); if (e.code === 'KeyF' && mode === 'play') hoops.press(false); });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  canvas.addEventListener('mousedown', e => { canvas.focus(); if (mode === 'bball' && e.button === 0) { bball.press(true); return; } if (mode === 'golf' && e.button === 0) { if (!locked && lockSupported && !touch.on) requestLook(); golf.press(true); return; } if (mode === 'pool' && !touch.on && e.button === 0) { if (pool.phase === 'place') { pool.pointer(...ndc(e), 'move'); pool.press(true); return; } if (!locked && lockSupported) { requestLook(); return; } pool.press(true); return; } if (mode !== 'play' || touch.on) return; if (e.button === 0 && story.lifting()) { interact(); return; } if (locked && e.button === 0 && hoops.holding()) { hoops.press(true); return; } if (!locked) { requestLook(); dragging = true; } });
  bindTouch();
  addEventListener('mouseup', e => { dragging = false; if (mode === 'bball' && e.button === 0) bball.press(false); if (mode === 'play' && e.button === 0) hoops.press(false); if (mode === 'pool' && !touch.on && e.button === 0) pool.press(false); });
  addEventListener('mousemove', e => {
    if (mode === 'golf') { if (locked) golf.look(e.movementX * settings.sens); return; }
    if (mode === 'pool' && !touch.on) { if (pool.phase === 'place' && !locked) { pool.pointer(...ndc(e), 'move'); return; } if (!locked && lockSupported) return; pool.look(e.movementX * settings.sens, e.movementY * settings.sens, keys.ShiftLeft || keys.ShiftRight); return; }
    if (mode !== 'play' || !(locked || dragging)) return;
    const s = .0024 * settings.sens;
    camYaw -= e.movementX * s; camPitch = clamp(camPitch + e.movementY * s * (settings.invertY ? -1 : 1), -.35, 1.1);
  });
  canvas.addEventListener('wheel', e => { if (mode === 'pool') { pool.camPitch = clamp(pool.camPitch + e.deltaY * .001, .08, 1.2); e.preventDefault(); return; } if (mode === 'play') { camDist = clamp(camDist + e.deltaY * .003, 2.2, 7); e.preventDefault(); } }, { passive: false });
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    lookBtn();
    if (!locked && (mode === 'play' || mode === 'pool' || mode === 'golf') && !wantLock) { lockLostAt = performance.now(); openPause(); }
    wantLock = false;
  });
  document.addEventListener('pointerlockerror', () => lookBtn()); // often just too soon after Esc: keep the lock available and show the button
  $('look').addEventListener('click', () => requestLook());
}
function requestLook() {
  canvas.focus();
  if (touch.on || !lockSupported || locked) return;
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => lookBtn()); }
  catch (e) { lookBtn(); }
}
const ndc = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1]; };
function lookBtn() { $('look').classList.toggle('hide', locked || touch.on || !lockSupported || (mode !== 'play' && mode !== 'pool') || (mode === 'pool' && (!!pool?.over || pool?.phase === 'place'))); }
function releaseLook() { if (locked) { wantLock = true; document.exitPointerLock(); } }

// controller
const pad = { prev: [], axes: [0, 0, 0, 0] };
function pollPad(dt) {
  let gp = null;
  try { gp = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected); } catch (e) { gp = null; } // blocked in some embedded viewers
  if (!gp) { pad.axes = [0, 0, 0, 0]; pad.jump = pad.sprint = false; return; }
  const dz = v => Math.abs(v) < .18 ? 0 : (v - Math.sign(v) * .18) / .82;
  pad.axes = [dz(gp.axes[0] || 0), dz(gp.axes[1] || 0), dz(gp.axes[2] || 0), dz(gp.axes[3] || 0)];
  const btn = i => !!gp.buttons[i]?.pressed, down = i => btn(i) && !pad.prev[i];
  if (mode === 'golf') {
    golf.turning = Math.abs(pad.axes[0]) > .3 ? -Math.sign(pad.axes[0]) * Math.min(1, Math.abs(pad.axes[0]) * 1.4) : (golf.turning && !keys.KeyA && !keys.KeyD ? 0 : golf.turning);
    if (down(0)) golf.press(true); if (down(4)) golf.club(-1); if (down(5)) golf.club(1); if (down(3)) golf.showCard(false); if (down(9)) openPause();
  } else if (mode === 'pool') {
    pool.pad(pad.axes, gp.buttons.map(b => b.pressed), dt);
    if (down(9)) openPause();
    if (down(3)) pool.toggleView(); if (down(2)) pool.toggleTips();
  } else if (mode === 'play') {
    camYaw -= pad.axes[2] * 2.6 * settings.sens * dt; camPitch = clamp(camPitch + pad.axes[3] * 1.6 * settings.sens * dt * (settings.invertY ? -1 : 1), -.35, 1.1);
    if (down(3) || down(2)) interact();
    if (hoops.holding() && btn(1) !== !!pad.prev[1]) hoops.press(btn(1));
    if (down(9)) openPause();
    if (down(8)) openMap();
  } else if (mode !== 'loading') {
    if (down(12) || (pad.axes[1] < -.6 && !pad.stickHeld)) moveFocus(-1);
    if (down(13) || (pad.axes[1] > .6 && !pad.stickHeld)) moveFocus(1);
    pad.stickHeld = Math.abs(pad.axes[1]) > .6;
    if (down(0)) { audio.init(); document.activeElement?.click?.(); }
    if (down(1) || down(9)) { if (mode === 'talk') closeTalk(); else back(); }
  }
  pad.jump = btn(0); pad.sprint = btn(10) || btn(7) || btn(5);
  pad.prev = gp.buttons.map(b => b.pressed);
}
function activeRoot() { return { title: $('titleMenu'), talk: $('talkOpts'), pause: $('pause'), map: $('mapView'), sheet: $('sheetView'), confirm: $('confirm') }[mode]; }
function moveFocus(dir) {
  const root = activeRoot(); if (!root) return;
  const list = [...root.querySelectorAll('button:not([disabled]),input')].filter(b => b.offsetParent);
  if (!list.length) return; const i = list.indexOf(document.activeElement);
  list[(i + dir + list.length) % list.length].focus(); audio.sfx('ui');
}


/* ---------------- touch controls (phones and tablets) ---------------- */
// Left side of the screen: a joystick appears under your thumb. Push it far to sprint.
// Right side: drag to look around. Buttons: jump, talk, map, pause.
const touch = { on: false, move: { x: 0, y: 0 }, stick: null, look: null, jump: false, sprint: false };
function enableTouch() {
  if (touch.on) return; touch.on = true; document.body.classList.add('touch');
  lockSupported = false; $('look').classList.add('hide'); $('prompt').dataset.l = '';
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
}
function showStick(x, y, dx, dy) { const st = $('stick'); st.style.display = 'block'; st.style.left = x + 'px'; st.style.top = y + 'px'; st.firstChild.style.transform = `translate(${dx}px,${dy}px)`; }
function bindTouch() {
  addEventListener('touchstart', enableTouch, { passive: true });
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return; enableTouch();
    if (mode === 'pool') { e.preventDefault(); touch.poolDrag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { } return; }
    if (mode !== 'play') return; e.preventDefault();
    if (e.clientX < innerWidth * .45 && !touch.stick) { touch.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; showStick(e.clientX, e.clientY, 0, 0); }
    else if (!touch.look) touch.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch') return;
    if (mode === 'pool' && touch.poolDrag && e.pointerId === touch.poolDrag.id && pool.phase === 'place') { pool.pointer(...ndc(e), 'move'); return; }
    if (mode === 'pool' && touch.poolDrag && e.pointerId === touch.poolDrag.id) { pool.look((e.clientX - touch.poolDrag.x) * 1.4, (e.clientY - touch.poolDrag.y) * 1.4, false); touch.poolDrag.x = e.clientX; touch.poolDrag.y = e.clientY; return; }
    if (touch.stick && e.pointerId === touch.stick.id) {
      let dx = e.clientX - touch.stick.x, dy = e.clientY - touch.stick.y; const R = 55, d = Math.hypot(dx, dy);
      touch.sprint = d > R * 1.5; if (d > R) { dx *= R / d; dy *= R / d; }
      touch.move.x = dx / R; touch.move.y = dy / R; showStick(touch.stick.x, touch.stick.y, dx, dy);
    } else if (touch.look && e.pointerId === touch.look.id) {
      const s = .006 * settings.sens;
      camYaw -= (e.clientX - touch.look.x) * s; camPitch = clamp(camPitch + (e.clientY - touch.look.y) * s * (settings.invertY ? -1 : 1), -.35, 1.1);
      touch.look.x = e.clientX; touch.look.y = e.clientY;
    }
  });
  const end = e => {
    if (touch.poolDrag && e.pointerId === touch.poolDrag.id) touch.poolDrag = null;
    if (touch.stick && e.pointerId === touch.stick.id) { touch.stick = null; touch.move.x = touch.move.y = 0; touch.sprint = false; $('stick').style.display = 'none'; }
    if (touch.look && e.pointerId === touch.look.id) touch.look = null;
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  const hold = (id, on) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); on(true); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => on(false)); };
  hold('tJump', v => { touch.jump = v; });
  hold('tShoot', v => { if (mode === 'play') hoops.press(v); });
  $('tAct').addEventListener('click', () => interact());
  $('tMap').addEventListener('click', () => openMap());
  $('tPause').addEventListener('click', () => openPause());
  $('prompt').addEventListener('click', () => interact());
}

/* ---------------- movement and collision ---------------- */
const STEP = .38, HEIGHT = 1.75;
function groundAt(x, z, fromY, r = .2) {
  let g = 0;
  for (const c of areas[S.area].colliders) {
    if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ && c.top <= fromY + STEP && c.top > g) g = c.top;
  }
  return g;
}
function collide(p, r) {
  for (const c of areas[S.area].colliders) {
    if (c.top <= p.y + STEP || c.bottom > p.y + HEIGHT) continue;
    const cx = clamp(p.x, c.minX, c.maxX), cz = clamp(p.z, c.minZ, c.maxZ);
    let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), push = r - d; p.x += dx / d * push; p.z += dz / d * push; }
    else { // centre is inside the box: leave by the nearest side
      const opts = [[c.minX - r - p.x, 0], [c.maxX + r - p.x, 0], [0, c.minZ - r - p.z], [0, c.maxZ + r - p.z]];
      opts.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1])); p.x += opts[0][0]; p.z += opts[0][1];
    }
  }
}
function updatePlayer(dt) {
  if (story.lifting()) { player.vel.set(0, 0, 0); return; } // a set in the weight room: the story moves Bailey
  const f = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw)), rt = new THREE.Vector3(-Math.cos(camYaw), 0, Math.sin(camYaw));
  let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + pad.axes[0] + touch.move.x, mz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - pad.axes[1] - touch.move.y;
  if (!locked && !dragging) { camYaw += ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * 2.2 * dt; camPitch = clamp(camPitch + ((keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0)) * 1.2 * dt, -.35, 1.1); }
  const dir = f.multiplyScalar(mz).add(rt.multiplyScalar(mx)); let mag = Math.min(1, dir.length());
  const sprint = keys.ShiftLeft || keys.ShiftRight || pad.sprint || touch.sprint, walk = keys.AltLeft || keys.KeyC;
  const speed = (sprint ? 7 : walk ? 1.6 : 4.2) * (hoops.charging() ? .15 : 1);
  if (mag > .02) dir.normalize(); else mag = 0;
  const tx = dir.x * speed * mag, tz = dir.z * speed * mag, acc = player.ground ? 12 : 3;
  player.vel.x += (tx - player.vel.x) * Math.min(1, acc * dt); player.vel.z += (tz - player.vel.z) * Math.min(1, acc * dt);
  if (mag > 0 && !hoops.charging()) { const want = Math.atan2(dir.x, dir.z); let d = want - player.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); player.yaw += d * Math.min(1, dt * 12); }
  if ((keys.Space || pad.jump || touch.jump) && player.ground) { player.vy = 4.6; player.ground = false; }
  player.vy -= 16 * dt;
  const p = player.pos;
  p.x += player.vel.x * dt; p.z += player.vel.z * dt;
  collide(p, player.r);
  const b = areas[S.area].bounds; if (b) { p.x = clamp(p.x, b.minX, b.maxX); p.z = clamp(p.z, b.minZ, b.maxZ); }
  const g = groundAt(p.x, p.z, p.y);
  p.y += player.vy * dt;
  if (p.y <= g) { if (!player.ground && player.vy < -4) audio.sfx('land'); p.y = g; player.vy = 0; player.ground = true; }
  else if (p.y > g + .05) player.ground = false;
  // step up onto curbs smoothly
  if (player.ground && g > p.y) p.y = g;
  const hs = Math.hypot(player.vel.x, player.vel.z);
  const per = player.person; per.speed = player.ground ? hs : 0; per.air = !player.ground;
  per.root.position.copy(p); per.root.rotation.y = player.yaw;
  // footsteps
  const ph = Math.floor(per.phase / Math.PI);
  if (ph !== player.stepPhase) { player.stepPhase = ph; if (player.ground && hs > .5) audio.sfx('step', { surface: areas[S.area].surface, v: hs > 5.5 ? 1.25 : 1 }); }
  player.box.visible = !!S.bag.water && S.quest?.step <= 2 && !hoops.holding();
  per.carry = player.box.visible || storyCarry;
}
const ray = new THREE.Raycaster();
const shadowF = new THREE.Vector3(), shadowR = new THREE.Vector3(), shadowU = new THREE.Vector3(), shadowP = new THREE.Vector3();
function updateCamera(dt) {
  const pivot = player.pos.clone().add(new THREE.Vector3(0, 1.55, 0));
  const back = new THREE.Vector3(-Math.sin(camYaw) * Math.cos(camPitch), Math.sin(camPitch), -Math.cos(camYaw) * Math.cos(camPitch));
  const shoulder = new THREE.Vector3(-Math.cos(camYaw), 0, Math.sin(camYaw)).multiplyScalar(.45);
  const start = pivot.clone().add(shoulder);
  let dist = camDist;
  ray.set(start, back); ray.far = camDist + .3;
  const hit = ray.intersectObjects(areas[S.area].solids, false)[0];
  if (hit) dist = Math.max(.6, hit.distance - .3);
  const want = start.clone().addScaledVector(back, dist);
  if (want.y < .3) want.y = .3;
  camera.position.lerp(want, Math.min(1, dt * 18));
  if (camera.position.distanceTo(want) > 3) camera.position.copy(want);
  camera.lookAt(start.x, start.y, start.z);
  sky.position.copy(camera.position);
  const d = sun.userData.dir || [-40, 55, 30];
  // keep the shadow map steady: move the light only in whole shadow-map texels, so edges don't crawl as you walk
  const f = shadowF.set(-d[0], -d[1], -d[2]).normalize(), r = shadowR.set(0, 1, 0).cross(f).normalize(), u = shadowU.copy(f).cross(r);
  const texel = (sun.shadow.camera.right - sun.shadow.camera.left) / sun.shadow.mapSize.x, p0 = shadowP.set(player.pos.x, 0, player.pos.z);
  const a = Math.round(p0.dot(r) / texel) * texel, b = Math.round(p0.dot(u) / texel) * texel, c = p0.dot(f);
  sun.target.position.copy(r).multiplyScalar(a).addScaledVector(u, b).addScaledVector(f, c);
  sun.position.copy(sun.target.position).add(shadowP.set(d[0], d[1], d[2]));
}

/* ---------------- NPCs ---------------- */
function npcWorld(n) { return { x: n.x + n.area.offset.x, z: n.z + n.area.offset.z }; }
function updateNPCs(dt) {
  for (const n of npcs) {
    const per = n.person, active = n.area.id === S.area;
    if (!active) continue;
    per.root.visible = npcShown(n); if (!per.root.visible) continue;
    const w = npcWorld(n), dx = player.pos.x - w.x, dz = player.pos.z - w.z, dist = Math.hypot(dx, dz);
    let moving = false;
    if (n.def.seat != null) { /* seated at a desk: stays facing the desk */ }
    else if (n.talking || (dist < 2.4 && mode === 'play')) {
      let d = Math.atan2(dx, dz) - n.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); n.yaw += d * Math.min(1, dt * 5);
    } else if (n.def.wander) {
      if (n.wait > 0) n.wait -= dt;
      else {
        const [tx, tz] = n.def.wander[n.wp]; const ex = tx - n.x, ez = tz - n.z, ed = Math.hypot(ex, ez);
        if (ed < .3) { n.wp = (n.wp + 1) % n.def.wander.length; n.wait = 1 + Math.random() * 3; }
        else { const sp = 1.25; n.x += ex / ed * sp * dt; n.z += ez / ed * sp * dt; let d = Math.atan2(ex, ez) - n.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); n.yaw += d * Math.min(1, dt * 6); moving = true; }
      }
    } else { let d = n.def.yaw - n.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); n.yaw += d * Math.min(1, dt * 2); }
    per.speed = moving || n.walking ? 1.4 : 0;
    per.pose = n.talking && n.def.seat == null ? null : (n.def.pose || null);
    per.root.position.set(n.x, n.def.rootY || 0, n.z); per.root.rotation.y = n.yaw; per.update(dt);
    // a friendly wave when you first come close
    if (dist < 5 && !n.waved && mode === 'play') { n.waved = true; if (!S.met[n.def.id]) per.wave = 1.4; }
    if (dist > 9) n.waved = false;
  }
}

/* ---------------- interaction ---------------- */
let focus = null;
function findFocus() {
  const A = areas[S.area], p = player.pos; let best = null, bd = 1e9;
  const fwd = { x: Math.sin(player.yaw), z: Math.cos(player.yaw) };
  const consider = (x, z, range, item) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > range) return; const facing = d < .9 ? 1 : (dx * fwd.x + dz * fwd.z) / d; const score = d - facing * .8; if (score < bd) { bd = score; best = item; } };
  for (const it of story.focusItems()) consider(it.x, it.z, it.range, { kind: 'story', label: it.label, act: it.act });
  for (const it of hoops.focusItems()) consider(it.x, it.z, it.range, { kind: 'story', label: it.label, act: it.act });
  for (const n of npcs) if (n.area === A && Math.abs(p.y - (n.def.y || 0)) < 2.5 && npcShown(n)) { const w = npcWorld(n); consider(w.x, w.z, 2.7, { kind: 'npc', n, label: `Talk to ${n.def.name}` }); }
  for (const d of A.doors) if (Math.abs((d.y || 0) - p.y) < 2.5) consider(d.x, d.z, 2.3, { kind: 'door', d, label: d.label });
  if (A.tables) A.tables.forEach((t, i) => { const nx = clamp(p.x, A.offset.x + t.x - 1.43, A.offset.x + t.x + 1.43), nz = clamp(p.z, A.offset.z + t.z - .8, A.offset.z + t.z + .8); consider(nx, nz, 1.1, { kind: 'table', i, label: 'Practice at this table' }); });
  if (A.spots.board) consider(A.spots.board.x, A.spots.board.z, 2.4, { kind: 'board', label: 'Read the tournament board' });
  return best;
}
function interact() {
  if (mode !== 'play' || !focus) return;
  if (focus.kind === 'npc') openTalk(focus.n);
  else if (focus.kind === 'door') goArea(focus.d.to, focus.d.spawn);
  else if (focus.kind === 'story') focus.act();
  else if (focus.kind === 'table') { if (prologueStory()) { subtitle('Bailey', 'No time for pool right now.'); return; } G.startPool({ table: focus.i, practice: true }); }
  else if (focus.kind === 'board') subtitle('Tournament board', 'Eight-ball championship: beginner bracket open, bank-shot challenge open, final match locked. Sign up at the counter.');
}

/* ---------------- dialogue ---------------- */
let talkNPC = null;
function openTalk(n) {
  talkNPC = n; n.talking = true; releaseLook();
  setMode('talk'); $('talkName').textContent = n.def.name; $('talkRole').textContent = typeof n.def.role === 'function' ? n.def.role(S) : n.def.role;
  let node = storyActive(S) ? story.talk(n.def.id) : null;
  if (!node && storyActive(S) && prologueStory()) node = { text: S.story.m === 'M03' ? ['Hey, new guy.', 'First day? You\'ll be fine.', 'Busy day. Catch you later.'][Math.floor(Math.random() * 3)] : ['Hey! Welcome to Stillwater.', 'First week? It gets easier.', 'Go Pokes!'][Math.floor(Math.random() * 3)], options: [{ label: 'Thanks.' }] };
  showNode(node || n.def.talk(S));
}
function showNode(node) {
  $('talkText').textContent = node.text; talkNPC.person.talk = Math.min(3, node.text.length / 28); audio.sfx('talk');
  const opts = $('talkOpts'); opts.innerHTML = '';
  node.options.forEach((o, i) => {
    const b = document.createElement('button'); b.className = 'btn';
    const k = document.createElement('kbd'); k.textContent = i + 1; b.append(k, document.createTextNode(o.label));
    b.addEventListener('click', () => {
      audio.sfx('ui');
      if (o.run) o.run(S, G);
      if (mode !== 'talk') return; // the option opened something else
      if (o.next) showNode(o.next(S)); else closeTalk();
    });
    opts.append(b);
  });
  opts.firstChild?.focus();
}
function closeTalk(resume = true) {
  if (!talkNPC) return; talkNPC.talking = false; S.met[talkNPC.def.id] = true; talkNPC = null;
  $('talk').classList.add('hide');
  if (resume) { setMode('play'); requestLook(); }
  updateHUD();
}

/* ---------------- shop ---------------- */
function openShop() {
  releaseLook(); setMode('sheet');
  const render = () => {
    $('sheet').innerHTML = `<h2>Corner Mart</h2><p class="lead">Hank rings you up. You have <b class="price">$${S.cash}</b>.</p><div class="list">${Object.entries(ITEMS).map(([id, it]) => `
      <div class="item"><div><b>${it.name}</b><small>${it.note}${S.bag[id] ? ` · You have ${S.bag[id]}` : ''}</small></div><span class="price">$${it.price}</span><button class="btn" data-buy="${id}" ${S.cash < it.price ? 'disabled' : ''}>Buy</button></div>`).join('')}</div>
      <div class="tabs" style="margin-top:18px"><button class="btn" data-close>Done</button></div>`;
    $('sheet').querySelector('[data-buy]:not([disabled]),[data-close]')?.focus();
  };
  $('sheet').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.close != null) { back(); return; }
    const id = b.dataset.buy; const it = ITEMS[id]; if (!it || S.cash < it.price) return;
    S.cash -= it.price; S.bag[id] = (S.bag[id] || 0) + 1; audio.sfx('buy'); save(true);
    if (id === 'water' && S.quest.step === 1) { G.advance(2); }
    render(); updateHUD();
  };
  sheetBack = 'play'; render(); $('sheetView').classList.remove('hide');
}

/* ---------------- menus ---------------- */
let sheetBack = 'pause';
function setMode(m) {
  prevMode = mode; mode = m;
  $('talk').classList.toggle('hide', m !== 'talk');
  $('pause').classList.toggle('hide', m !== 'pause');
  $('mapView').classList.toggle('hide', m !== 'map');
  $('sheetView').classList.toggle('hide', m !== 'sheet');
  $('confirm').classList.toggle('hide', m !== 'confirm');
  $('prompt').classList.toggle('hide', m !== 'play' || !focus);
  lookBtn();
}
function showTitle() {
  setMode('title'); $('hud').classList.add('hide'); $('title').classList.remove('hide');
  setArea('outside');
  const sv = readSave();
  $('tContinue').classList.toggle('hide', !sv);
  if (sv) { const mins = Math.round((Date.now() - sv.savedAt) / 60000); $('tSaveInfo').textContent = `${areas[sv.area].name} · ${mins < 1 ? 'just now' : mins < 60 ? mins + ' min ago' : Math.round(mins / 60) + ' h ago'}`; }
  (sv ? $('tContinue') : $('tNew')).focus();
  audio.music('theme'); audio.ambience(null);
}
function openPause() {
  if (mode !== 'play' && mode !== 'pool' && mode !== 'golf' && mode !== 'bball') return; pauseFrom = mode; releaseLook(); setMode('pause');
  $('pause').querySelector('[data-act=leavepool]').classList.toggle('hide', pauseFrom !== 'pool' || !poolCtx);
  const st = QUEST.steps[S.quest.step];
  $('pauseInfo').textContent = `${areas[S.area].name} · $${S.cash} · ${S.quest.done ? 'Quest complete' : st.text} · played ${Math.floor(S.playtime / 60)} min`;
  $('pause').querySelector('[data-act=resume]').focus();
}
function back() {
  audio.sfx('ui');
  if (mode === 'pause') { setMode(pauseFrom === 'pool' && pool.active ? 'pool' : pauseFrom === 'golf' && golf.active ? 'golf' : pauseFrom === 'bball' && bball.active ? 'bball' : 'play'); requestLook(); }
  else if (mode === 'map') { if (prevMode === 'pause') { setMode('pause'); $('pause').querySelector('[data-act=map]').focus(); } else { setMode('play'); requestLook(); } }
  else if (mode === 'sheet') { $('sheetView').classList.add('hide'); if (sheetBack === 'title') showTitle(); else if (sheetBack === 'play') { setMode('play'); requestLook(); } else { setMode('pause'); $('pause').querySelector('[data-act=resume]').focus(); } }
  else if (mode === 'confirm') { setMode(confirmBack); }
}
let confirmBack = 'title', pauseFrom = 'play';
function confirmBox(title, text, yes) {
  confirmBack = mode === 'pool' ? 'pool' : mode; setMode('confirm'); $('cTitle').textContent = title; $('cText').textContent = text;
  $('cYes').onclick = () => { setMode(confirmBack); yes(); }; $('cNo').onclick = () => { back(); (confirmBack === 'title' ? $('tNew') : document.body).focus?.(); }; $('cNo').focus();
}
function openSettings(from) {
  sheetBack = from; setMode('sheet'); if (from === 'title') $('title').classList.add('hide');
  const val = (k, v) => { const r = SETTING_ROWS.flatMap(s => s[1]).find(x => x[0] === k); return r[5] === '%' ? Math.round(v * 100) + '%' : r[5] === '°' ? v + '°' : (+v).toFixed(2) + 'x'; };
  $('sheet').innerHTML = `<h2>Settings</h2><p class="lead">Changes apply right away and are saved in this browser.</p>` + SETTING_ROWS.map(([h, rows]) => `<h3 style="margin:18px 0 4px;color:var(--gold)">${h}</h3>` + rows.map(([k, label, min, max, step]) => typeof DEFAULTS[k] === 'boolean'
    ? `<div class="row"><label for="s-${k}">${label}</label><input type="checkbox" id="s-${k}" data-k="${k}" ${settings[k] ? 'checked' : ''}></div>`
    : `<div class="row"><label for="s-${k}">${label}<output id="o-${k}">${val(k, settings[k])}</output></label><input type="range" id="s-${k}" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${settings[k]}"></div>`).join('')).join('')
    + `<div class="tabs" style="margin-top:20px"><button class="btn" id="sReset">Reset to defaults</button><button class="btn primary" data-close>Done</button></div>`;
  $('sheet').oninput = e => { const k = e.target.dataset.k; if (!k) return; settings[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; const o = $('o-' + k); if (o) o.textContent = val(k, settings[k]); applySettings(); };
  $('sheet').onclick = e => { if (e.target.id === 'sReset') { Object.assign(settings, DEFAULTS); applySettings(); openSettings(from); } else if (e.target.closest('[data-close]')) back(); };
  $('sheet').querySelector('input').focus();
}
function openControls(from) {
  sheetBack = from; setMode('sheet'); if (from === 'title') $('title').classList.add('hide');
  const rows = [['Move', 'W A S D', 'Left stick'], ['Look around', 'Mouse (click the game first), or arrow keys', 'Right stick'], ['Sprint', 'Shift', 'Right bumper or trigger'], ['Walk slowly', 'C', 'Push the stick a little'], ['Jump', 'Space', 'A / Cross'], ['Talk, open doors', 'E', 'Y / Triangle'], ['Choose a reply', '1 to 4, or click', 'D-pad and A'], ['Map', 'M', 'View / Touchpad'], ['Pause', 'Esc', 'Menu / Options'], ['Camera distance', 'Mouse wheel', '']];
  $('sheet').innerHTML = `<h2>Controls</h2><p class="lead">Keyboard and mouse, or any standard controller.</p><div class="list">${rows.map(r => `<div class="item"><b>${r[0]}</b><span>${r[1]}</span><small>${r[2]}</small></div>`).join('')}</div><div class="tabs" style="margin-top:18px"><button class="btn primary" data-close>Done</button></div>`;
  $('sheet').onclick = e => { if (e.target.closest('[data-close]')) back(); };
  $('sheet').querySelector('[data-close]').focus();
}
function openMissions() {
  sheetBack = 'pause'; setMode('sheet');
  const done = new Set(S.story?.completed || []), cur = S.story && !S.story.done ? S.story : null;
  const act = MISSIONS.map(m => { const state = done.has(m.id) ? 'Complete' : cur?.m === m.id ? 'In progress' : 'Locked'; const steps = m.steps.filter(x => !x.cine);
    const ci = cur?.m === m.id ? m.steps.findIndex(x => x.id === cur.step) : -1;
    return `<div class="item" style="display:block;opacity:${state === 'Locked' ? .55 : 1}"><b style="font-size:18px">${m.id} · ${m.title}</b><small>${m.act} · ${state}</small><p style="margin:6px 0 0;color:var(--gray)">${state === 'Locked' ? 'Not started yet.' : m.blurb}</p>${state === 'In progress' ? `<ol style="margin:10px 0 0;padding-left:22px;display:grid;gap:4px">${steps.map(x => { const i = m.steps.indexOf(x); return `<li style="color:${i === ci ? 'var(--ivory)' : 'var(--gray)'}">${i < ci ? '✓ ' : i === ci ? '→ ' : ''}${x.text}</li>`; }).join('')}</ol>` : ''}</div>`; }).join('');
  if (storyActive(S)) { $('sheet').innerHTML = `<h2>Missions</h2><p class="lead">Act I · Identity</p><div class="list">${act}</div><div class="tabs" style="margin-top:18px"><button class="btn primary" data-close>Back</button></div>`; $('sheet').onclick = e => { if (e.target.closest('[data-close]')) back(); }; $('sheet').querySelector('[data-close]').focus(); return; }
  $('sheet').innerHTML = `<h2>Missions</h2><p class="lead">Act I · Identity</p><div class="list">${act}</div><p class="lead" style="margin-top:16px">Senior year</p><div class="item" style="display:block"><b style="font-size:20px">${QUEST.title}</b><small>${S.quest.done ? 'Complete' : 'In progress'}</small>
    <ol style="margin:12px 0 0;padding-left:22px;display:grid;gap:6px">${QUEST.steps.slice(0, QUEST.steps.length - 1).map((st, i) => `<li style="color:${i < S.quest.step || S.quest.done ? 'var(--gray)' : i === S.quest.step ? 'var(--ivory)' : 'var(--gray)'}">${i < S.quest.step || S.quest.done ? '✓ ' : i === S.quest.step ? '→ ' : ''}${st.text}</li>`).join('')}</ol></div>
    <div class="tabs" style="margin-top:18px"><button class="btn primary" data-close>Back</button></div>`;
  $('sheet').onclick = e => { if (e.target.closest('[data-close]')) back(); };
  $('sheet').querySelector('[data-close]').focus();
}
function openBag() {
  sheetBack = 'pause'; setMode('sheet');
  const items = Object.entries(S.bag);
  $('sheet').innerHTML = `<h2>Bag</h2><p class="lead">Cash: <b class="price">$${S.cash}</b></p><div class="list">${items.length ? items.map(([id, q]) => `<div class="item"><div><b>${ITEMS[id].name}</b><small>${ITEMS[id].note}</small></div><span>× ${q}</span><span></span></div>`).join('') : '<p class="lead">Nothing yet. Corner Mart is on Main Street.</p>'}</div>
    <div class="tabs" style="margin-top:18px"><button class="btn primary" data-close>Back</button></div>`;
  $('sheet').onclick = e => { if (e.target.closest('[data-close]')) back(); };
  $('sheet').querySelector('[data-close]').focus();
}
function bindMenus() {
  $('tContinue').onclick = () => { audio.init(); const sv = readSave(); if (sv) { startPlay(sv, false); story.resume(); if (!storyActive(S) && S.quest?.done) setTimeout(() => story.nextSeniorMission(), 4500); } };
  $('tNew').onclick = () => { audio.init(); if (readSave()) confirmBox('Start a new game?', 'This replaces your saved game.', chooseStart); else chooseStart(); };
  $('tSettings').onclick = () => { audio.init(); openSettings('title'); };
  $('tControls').onclick = () => { audio.init(); openControls('title'); };
  $('title').addEventListener('pointerdown', () => { if (!audio.ctx) { audio.init(); audio.music('theme'); } });
  $('pause').onclick = e => {
    const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return; audio.sfx('ui');
    if (a === 'resume') back();
    if (a === 'leavepool') askLeavePool();
    if (a === 'map') openMap();
    if (a === 'missions') openMissions();
    if (a === 'bag') openBag();
    if (a === 'settings') openSettings('pause');
    if (a === 'save') save();
    if (a === 'quit') { save(true); showTitle(); }
  };
  $('mapClose').onclick = () => back();
  $('mapCenter').onclick = () => { const o = areas[S.area].offset; mapView.cx = player.pos.x - o.x; mapView.cz = player.pos.z - o.z; drawBigMap(); };
  const mc = $('mapCanvas'); let drag = null;
  mc.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, cx: mapView.cx, cz: mapView.cz }; mc.setPointerCapture(e.pointerId); });
  mc.addEventListener('pointermove', e => { if (!drag) return; mapView.cx = drag.cx - (e.clientX - drag.x) / mapView.scale * devicePixelRatio; mapView.cz = drag.cz - (e.clientY - drag.y) / mapView.scale * devicePixelRatio; drawBigMap(); });
  mc.addEventListener('pointerup', () => { drag = null; });
  mc.addEventListener('wheel', e => { e.preventDefault(); mapView.scale = clamp(mapView.scale * (e.deltaY < 0 ? 1.15 : .87), 1, 60); drawBigMap(); }, { passive: false });
}

/* ---------------- HUD ---------------- */
let toastT = 0, placeT = 0, tipIdx = 0, tipT = 0, subT = 0;
function toast(msg, ms = 2600) { $('toast').textContent = msg; $('toast').style.opacity = 1; toastT = ms / 1000; }
function subtitle(who, text, ms = 5200) { $('toast').innerHTML = ''; const b = document.createElement('b'); b.style.color = 'var(--em)'; b.textContent = who + ': '; $('toast').append(b, document.createTextNode(text)); $('toast').style.opacity = 1; toastT = ms / 1000; }
function showPlace(name, kind, ms = 2600) { $('placeName').textContent = name; $('placeKind').textContent = kind; $('place').style.opacity = 1; placeT = ms / 1000; }
function showTip() { if (touch.on) { toast(TOUCH_TIPS[0], 7000); tipT = 0; return; } $('hint').textContent = !lockSupported && tipIdx === 0 ? 'Hold the mouse button and drag to look around, or use the arrow keys. Press Esc to pause.' : TIPS[tipIdx % TIPS.length]; $('hint').style.opacity = 1; tipT = 9; }
function updateHUD() {
  $('cashV').textContent = S.cash; $('areaV').textContent = areas[S.area]?.name || '';
  const ob = storyActive(S) ? story.objective() : null;
  if (ob) { $('objKind').textContent = `${ob.mission.id} · ${ob.mission.title.toUpperCase()}`; $('objText').textContent = ob.text; return; }
  if (!S.quest) return;
  const st = QUEST.steps[S.quest.step];
  $('objKind').textContent = S.quest.done ? 'FREE ROAM' : 'STORY OBJECTIVE';
  $('objText').textContent = S.quest.done ? 'Explore Stillwater' : st.text;
}
// the first door to take from one area towards another (doors on the player's own level first)
function routeDoor(from, to) {
  const prev = { [from]: null }, q = [from];
  while (q.length) { const a = q.shift(); if (a === to) break; for (const d of areas[a].doors) if (!(d.to in prev)) { prev[d.to] = a; q.push(d.to); } }
  if (!(to in prev)) return null;
  let step = to; while (prev[step] !== from && prev[step] != null) step = prev[step];
  const py = player ? player.pos.y : 0, px = player ? player.pos.x : 0, pz = player ? player.pos.z : 0;
  const cands = areas[from].doors.filter(d => d.to === step);
  cands.sort((a, b) => (Math.abs((a.y || 0) - py) * 20 + Math.hypot(a.x - px, a.z - pz)) - (Math.abs((b.y || 0) - py) * 20 + Math.hypot(b.x - px, b.z - pz)));
  return cands[0] || null;
}
function objectiveTarget() {
  if (storyActive(S)) {
    const ob = story.objective(), t = ob?.target; if (!t) return null;
    if (t.npc) { const n = npcs.find(n => n.def.id === t.npc); if (!n) return null; if (n.area.id === S.area) { const w = npcWorld(n); return { x: w.x, z: w.z, y: 2.35 + (n.def.y || 0) }; } const door = routeDoor(S.area, n.area.id); return door ? { x: door.x, z: door.z, y: (door.y || 0) + 3 } : null; }
    if (t.area === S.area) { const o = areas[S.area].offset; return { x: o.x + t.x, z: o.z + t.z, y: 1.6 }; }
    const door = routeDoor(S.area, t.area); return door ? { x: door.x, z: door.z, y: (door.y || 0) + 3 } : null;
  }
  if (!S.quest || S.quest.done) return null;
  const st = QUEST.steps[S.quest.step]; if (!st?.target) return null;
  const n = npcs.find(n => n.def.id === st.target);
  if (n.area.id === S.area) { const w = npcWorld(n); return { x: w.x, z: w.z, y: 2.35 }; }
  const door = routeDoor(S.area, n.area.id);
  return door ? { x: door.x, z: door.z, y: (door.y || 0) + 3 } : null;
}
function tickHUD(dt, now) {
  focus = mode === 'play' ? findFocus() : null;
  const pr = $('prompt');
  if (focus) { if (pr.dataset.l !== focus.label) { pr.dataset.l = focus.label; pr.innerHTML = touch.on ? '' : '<kbd>E</kbd>'; pr.append(document.createTextNode(focus.label)); } pr.classList.remove('hide'); }
  else if (mode === 'play' && hoops.holding() && !hoops.charging()) { const l = touch.on ? 'Hold Shoot, let go in the green' : 'Hold F or click to shoot · let go in the green'; if (pr.dataset.l !== l) { pr.dataset.l = l; pr.innerHTML = touch.on ? '' : '<kbd>F</kbd>'; pr.append(document.createTextNode(l.replace(/^Hold F or click/, 'Hold or click'))); } pr.classList.remove('hide'); }
  else { pr.classList.add('hide'); pr.dataset.l = ''; }
  $('tShoot').classList.toggle('hide', !(mode === 'play' && hoops.holding()));
  if (touch.on) { const b = $('tAct'); b.disabled = !focus; b.textContent = !focus ? 'Talk' : focus.kind === 'npc' ? 'Talk' : focus.kind === 'door' ? 'Go in' : focus.kind === 'story' ? 'Use' : 'Read'; if (focus?.kind === 'door' && /^Leave/.test(focus.label)) b.textContent = 'Leave'; }
  const o = objectiveTarget();
  marker.visible = !!o && mode !== 'title';
  if (o) { marker.position.set(o.x, o.y + Math.sin(now / 400) * .08, o.z); marker.rotation.y += dt * 1.6; $('objDist').textContent = Math.round(Math.hypot(o.x - player.pos.x, o.z - player.pos.z)) + ' m'; }
  else $('objDist').textContent = S.quest?.done && !storyActive(S) ? 'Talk to anyone, or try every door' : '';
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').style.opacity = 0; }
  if (placeT > 0) { placeT -= dt; if (placeT <= 0) $('place').style.opacity = 0; }
  if (tipT > 0) { tipT -= dt; if (tipT <= 0) { tipIdx++; if (tipIdx < TIPS.length) showTip(); else $('hint').style.opacity = 0; } }
  drawMini();
}

/* ---------------- map ---------------- */
const MAPCOL = { road: '#2c333a', walk: '#596064', building: '#3a454c', shop: '#7a503c', park: '#2b4a29', tree: '#3f6e31', lot: '#2c333a', water: '#2f6378', court: '#4b5d70', floor: '#1e292f', prop: '#4a5156', pool: '#1f6b4a', stands: '#2a3a46' };
const ORDER = ['park', 'floor', 'lot', 'road', 'walk', 'court', 'water', 'stands', 'prop', 'pool', 'building', 'shop', 'tree'];
function drawMap(g, W, H, cx, cz, scale, mini) {
  const A = areas[S.area], off = A.offset;
  g.save(); g.clearRect(0, 0, W, H);
  if (mini) { g.beginPath(); g.arc(W / 2, H / 2, W / 2, 0, 7); g.clip(); }
  g.fillStyle = A.indoor ? '#0b1115' : '#24381f'; g.fillRect(0, 0, W, H);
  const X = x => W / 2 + (x - cx) * scale, Z = z => H / 2 + (z - cz) * scale;
  const rects = [...A.map.rects].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  for (const r of rects) {
    g.fillStyle = MAPCOL[r.kind] || '#444';
    if (r.kind === 'tree') { g.beginPath(); g.arc(X(r.x + r.w / 2), Z(r.z + r.d / 2), Math.max(1.5, r.w / 2 * scale * .8), 0, 7); g.fill(); }
    else g.fillRect(X(r.x), Z(r.z), r.w * scale, r.d * scale);
  }
  if (!mini) {
    g.fillStyle = '#F2F0E7'; g.textAlign = 'center'; g.font = `600 ${Math.round(clamp(scale * 3.5, 12, 18) * devicePixelRatio / 1.2)}px Inter, sans-serif`;
    for (const r of rects) if (r.label) g.fillText(r.label, X(r.x + r.w / 2), Z(r.z + r.d / 2) + 5);
    g.fillStyle = '#AAB7B6'; for (const l of [...(A.labelsAt || []), ...A.map.labels]) g.fillText(l.text, X(l.x), Z(l.z));
    for (const n of npcs) if (n.area === A) { g.fillStyle = '#F2F0E7'; g.beginPath(); g.arc(X(n.x), Z(n.z), 4 * devicePixelRatio / 1.2, 0, 7); g.fill(); g.fillStyle = '#AAB7B6'; g.fillText(n.def.name, X(n.x), Z(n.z) - 9); }
  }
  for (const d of A.doors) { g.fillStyle = '#C8A665'; const s = mini ? 6 : 9; g.fillRect(X(d.x - off.x) - s / 2, Z(d.z - off.z) - s / 2, s, s); }
  const o = objectiveTarget();
  if (o) {
    let ox = X(o.x - off.x), oz = Z(o.z - off.z);
    if (mini) { const dx = ox - W / 2, dz = oz - H / 2, d = Math.hypot(dx, dz), R = W / 2 - 14; if (d > R) { ox = W / 2 + dx / d * R; oz = H / 2 + dz / d * R; } }
    const s = mini ? 11 : 13; g.save(); g.translate(ox, oz); g.rotate(Math.PI / 4); g.fillStyle = '#C8A665'; g.strokeStyle = '#101820'; g.lineWidth = 3; g.fillRect(-s / 2, -s / 2, s, s); g.strokeRect(-s / 2, -s / 2, s, s); g.restore();
  }
  // you
  const px = X(player.pos.x - off.x), pz = Z(player.pos.z - off.z);
  g.save(); g.translate(px, pz); g.rotate(-player.yaw + Math.PI);
  g.fillStyle = '#52C88C'; g.strokeStyle = '#101820'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
  g.restore();
}
function drawMini() { const c = $('mini'), g = c.getContext('2d'); if (mode === 'title') return; const off = areas[S.area].offset; drawMap(g, c.width, c.height, player.pos.x - off.x, player.pos.z - off.z, areas[S.area].indoor ? 7 : 3.2, true); }
const mapView = { cx: 0, cz: 0, scale: 4 };
function openMap() {
  if (mode !== 'play' && mode !== 'pause') return; releaseLook(); setMode('map');
  $('mapTitle').textContent = areas[S.area].name;
  const off = areas[S.area].offset; mapView.cx = player.pos.x - off.x; mapView.cz = player.pos.z - off.z;
  requestAnimationFrame(() => {
    const c = $('mapCanvas'); c.width = c.clientWidth * devicePixelRatio; c.height = c.clientHeight * devicePixelRatio;
    mapView.scale = areas[S.area].indoor ? Math.min(c.width / 60, c.height / 46) : c.width / 140;
    if (S.area === 'outside') { mapView.cx = -5; mapView.cz = -5; }
    else if (S.area === 'arena') { mapView.cx = 0; mapView.cz = -34; }
    else if (S.area === 'bowl') { mapView.cx = 0; mapView.cz = -47; }
    else if (S.area === 'stadium') { mapView.cx = 0; mapView.cz = 0; }
    else { const fl = areas[S.area].map.rects.find(r => r.kind === 'floor'); mapView.cx = fl.x + fl.w / 2; mapView.cz = fl.z + fl.d / 2; mapView.scale = Math.min(c.width / (fl.w + 6), c.height / (fl.d + 4)); }
    drawBigMap(); $('mapClose').focus();
  });
}
function drawBigMap() { const c = $('mapCanvas'); drawMap(c.getContext('2d'), c.width, c.height, mapView.cx, mapView.cz, mapView.scale, false); }

/* ---------------- main loop ---------------- */
let last = performance.now(), titleT = 0;
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  try { frame(dt, now); } catch (e) { console.error(e); if (!loop.warned) { loop.warned = true; toast('Something went wrong: ' + e.message, 6000); } }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
function frame(dt, now) {
  pollPad(dt);
  if (mode === 'title') {
    titleT += dt * .05;
    const cx = -37, cz = -4; camera.position.set(cx + Math.sin(titleT) * 30, 7 + Math.sin(titleT * .7) * 1.5, cz + Math.cos(titleT) * 26 + 12);
    camera.lookAt(cx + 8, 4, cz - 8); sky.position.copy(camera.position);
    sun.position.set(cx - 40, 55, cz + 30); sun.target.position.set(cx, 0, cz);
    player.person.root.visible = false; marker.visible = false;
    for (const n of npcs) if (n.area.id === 'outside') { n.person.update(dt); }
    detail?.update(dt);
  } else if (mode === 'cine') {
    director.update(dt, !!(keys.Space || keys.Enter || pad.jump)); hoops.update(dt); detail.update(dt);
    sky.position.copy(camera.position); { const c = camera.position, d = sun.userData.dir || [-40, 55, 30]; sun.position.set(c.x + d[0], d[1], c.z + d[2]); sun.target.position.set(c.x, 0, c.z); }
    for (const a of Object.values(areas)) if (a.group.visible) for (const n of npcs) if (n.area === a) n.person.root.visible = false;
  } else if (mode !== 'loading') {
    player.person.root.visible = !pool.active && !golf.active && !bball.active;
    if (mode === 'bball') { bball.update(dt, keys); S.playtime = (S.playtime || 0) + dt; }
    if (mode === 'pool') { lookBtn(); pool.update(dt, keys); S.playtime = (S.playtime || 0) + dt; }
    if (mode === 'golf') { golf.update(dt, keys); S.playtime = (S.playtime || 0) + dt; sky.position.copy(camera.position); const c = camera.position, d = sun.userData.dir || [-40, 55, 30]; sun.position.set(c.x + d[0], d[1], c.z + d[2]); sun.target.position.set(c.x, 0, c.z); }
    if (mode === 'play') { updatePlayer(dt); story.update(dt); S.playtime = (S.playtime || 0) + dt; }
    else player.person.speed = 0;
    hoops.update(dt); detail.update(dt);
    player.person.update(dt);
    updateNPCs(dt);
    if (!pool.active && !golf.active && !bball.active) { updateCamera(dt); tickHUD(dt, now); }
  }
}

boot().catch(e => { $('loading').textContent = 'Could not start the game: ' + e.message; console.error(e); });
