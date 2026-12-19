// Act I (from CAMPAIGN.md): M01-M03 are the prologue before senior year; M04 onward happen in senior year.
// Each mission is a list of steps. A step is a cutscene, the pool tutorial, or an objective in the world.
// Progress is saved after every step (a checkpoint), so loading resumes at the start of the current step.
import * as THREE from 'three';
import { makePerson } from './people.js';

const KID_BAILEY = { skin: 'medium', hair: 'black', hairStyle: 'sideswept', shirt: 'cream', pants: 'navy', shoes: 'cream', height: 1.25 };
const TEEN_BAILEY = { ...KID_BAILEY, height: 1.66 };
const BAILEY = { ...KID_BAILEY, height: 1.75 };
const ALEX = { skin: 'light', hair: 'darkBrown', hairStyle: 'shaggy', shirt: 'orange', hoodie: true, pants: 'black', shoes: 'white' };
const JJ = { skin: 'light', hair: 'brown', hairStyle: 'short', shirt: 'black', pants: 'navy', shoes: 'white' };
const JALEN = { skin: 'fair', hair: 'brown', hairStyle: 'short', shirt: 'orange', pants: 'black', shoes: 'white', height: 2.03 }; // forward, the shooter in the rebound drill
const LUKE = { skin: 'fair', hair: 'brown', hairStyle: 'earLength', shirt: 'gray', pants: 'khaki', shoes: 'white', height: 1.82 }; // head manager, junior year
const TESSA = { skin: 'medium', hair: 'brown', hairStyle: 'shaggy', shirt: 'red', pants: 'blue', shoes: 'darkGreen' };
const WHITLEY = { skin: 'tan', hair: 'brown', hairStyle: 'short', shirt: 'brown', pants: 'charcoal', shoes: 'white' };
const JAXON = { skin: 'light', hair: 'brown', hairStyle: 'short', beard: true, shirt: 'black', pants: 'blue', shoes: 'white', height: 1.74 };
const LOU = { skin: 'light', hair: 'darkBrown', hairStyle: 'curly', shirt: 'gray', sleeves: 'long', pants: 'charcoal', shoes: 'black', height: 1.8 }; // assistant coach: gray jacket over a black shirt
const TRANSFER = { skin: 'brown', hair: 'black', hairStyle: 'buzz', shirt: 'white', pants: 'black', shoes: 'white', height: 1.98 }; // a fictional new player, six-five
const TEACHER = { skin: 'brown', hair: 'black', hairStyle: 'long', shirt: 'teal', pants: 'charcoal', shoes: 'black' };
const kid = (i) => [{ skin: 'light', hair: 'blonde', hairStyle: 'long', shirt: 'red', pants: 'denim' }, { skin: 'brown', hair: 'black', hairStyle: 'curly', shirt: 'yellow', pants: 'navy' }, { skin: 'darkBrown', hair: 'black', hairStyle: 'buzz', shirt: 'green', pants: 'khaki' }, { skin: 'light', hair: 'brown', hairStyle: 'short', shirt: 'blue', pants: 'denim' }, { skin: 'tan', hair: 'darkBrown', hairStyle: 'earLength', shirt: 'purple', pants: 'navy' }, { skin: 'fair', hair: 'auburn', hairStyle: 'long', shirt: 'teal', pants: 'denim' }, { skin: 'medium', hair: 'black', hairStyle: 'short', shirt: 'orange', pants: 'khaki' }, { skin: 'light', hair: 'lightBrown', hairStyle: 'shaggy', shirt: 'gray', pants: 'navy' }][i % 8];
const KIDH = (i) => ({ ...kid(i), shoes: 'white', height: 1.2 + (i % 3) * .04 });
const STUDENT = (i) => ({ ...kid(i + 3), shoes: 'white', height: 1.65 + (i % 4) * .05 });
const PLAYER = (i) => ({ skin: ['darkBrown', 'brown', 'light', 'medium'][i % 4], hair: 'black', hairStyle: ['buzz', 'short', 'curly', 'short'][i % 4], shirt: i % 2 ? 'orange' : 'black', pants: 'black', shoes: 'white', height: 1.95 + (i % 3) * .04 });
const seat = (look, h) => h - .9 * ((look.height || 1.75) / 1.75); // root height for a sitting person on a seat of height h

/* ------------------------------------------------------------------ missions */
export const MISSIONS = [
  { id: 'M01', title: 'What Do You Want to Be?', act: 'Act I · Identity', blurb: 'Growing up, Bailey liked a lot of things. He just never knew where any of them led.',
    steps: [{ id: 'c01', cine: 'C01', text: 'Watch: what do you want to be?' }, { id: 'tutorial', text: 'Make three shots at the rec center', pool: true }, { id: 'c02', cine: 'C02', text: 'Watch: graduation' }] },
  { id: 'M02', title: 'Welcome to Stillwater', act: 'Act I · Identity', blurb: 'Freshman year at Oklahoma State: a campus tour, a dorm room and a lot of new faces.',
    steps: [
      { id: 'arrive', cine: 'C03a', text: 'Watch: arriving in Stillwater' },
      { id: 'meetTessa', text: 'Join the campus tour with Tessa', npc: 'tessa' },
      { id: 'tourArena', text: 'Follow Tessa', npc: 'tessa', guide: 'arena' },
      { id: 'tourLibrary', text: 'Follow Tessa to Edmon Low Library', npc: 'tessa', guide: 'library' },
      { id: 'okoye', text: 'Go inside the library and meet Ms. Okoye', npc: 'okoye' },
      { id: 'tourDorm', text: 'Follow Tessa to University Commons', npc: 'tessa', guide: 'dorm' },
      { id: 'rae', text: 'Check in with Rae at the front desk', npc: 'rae' },
      { id: 'room', text: 'Find your room: 214, down the hall', spot: { area: 'dorm', x: 6, z: 8, r: 1.6 } },
      { id: 'tourLawn', text: 'Meet Tessa on the lawn outside', npc: 'tessa', guide: 'lawn' },
      { id: 'students', text: 'Meet some other students', npcs: ['lena', 'omar', 'grace'], count: 3 },
      { id: 'tourEnd', text: 'Tell Tessa you are done', npc: 'tessa' },
      { id: 'c03', cine: 'C03b', text: 'Watch: freshman and sophomore years' },
    ] },
  { id: 'M03', title: 'The Managers', act: 'Act I · Identity', blurb: 'Junior year. Bailey and Alex join the basketball staff together.',
    steps: [
      { id: 'meetJJ', text: 'Meet Luke, the head manager, on the main court. First day as a manager.', npc: 'luke' },
      { id: 'c04a', cine: 'C04a', text: 'Watch: Luke shows you the ropes' },
      { id: 'racks', text: 'Roll the ball rack out to the gold ring', count: 1, chore: 'racks' },
      { id: 'c04', cine: 'C04', text: 'Watch: oops' },
      { id: 'loose', text: 'Grab the loose balls before Coach walks in', count: 6, chore: 'loose', timer: 40 },
      { id: 'rebound', text: 'Rebound for Jalen Montonati', count: 10, chore: 'rebound' },
      { id: 'shootout', text: 'Your turn: hit 3 shots while Jalen rebounds for you', count: 3, chore: 'shootout' },
      { id: 'return', text: 'Roll the ball rack back to the equipment cage', count: 1, chore: 'return' },
      { id: 'c05', cine: 'C05', text: 'Watch: junior year' },
    ] },
  { id: 'M04', title: 'The Difference', act: 'Act I · Identity', blurb: 'Senior year. Jaxon has lifted every morning for four years. Bailey finally takes him up on it.', senior: true,
    steps: [
      { id: 'findJaxon', text: 'Find Jaxon in the arena lobby', npc: 'jaxon' },
      { id: 'toGym', text: 'Meet Jaxon in the weight room (Level 1 concourse, east side)', spot: { area: 'weights', x: 0, z: 14.5, r: 3.2 }, arrive: ['Jaxon', 'There he is! Welcome to my office. Grab a station.'] },
      { id: 'workout', text: 'Optional: lift with Jaxon. One set at each station', count: 3, chore: 'workout' },
      { id: 'c06', cine: 'C06', text: 'Watch: the difference' },
    ] },
  { id: 'GOLF', title: 'Front Nine', act: 'Act I · Identity', blurb: 'Senior year. Alex picks Bailey up for nine holes at Lakeside Memorial.', senior: true,
    steps: [
      { id: 'goHome', text: 'Alex texted about golf. Head home to Prime Place on Elm (south of Main Street)', spot: { area: 'apartment', x: -4.6, z: 3.4, r: 3.2 }, arrive: ['Alex', '(text) Outside in five. Bring your shoes, we\'re playing Lakeside.'] },
      { id: 'g01', cine: 'G01', text: 'Watch: Alex picks you up' },
      { id: 'checkin', text: 'Check in with Pat in the pro shop', npc: 'pat' },
      { id: 'front9', text: 'Play the front nine with Alex', golf: true },
      { id: 'g02', cine: 'G02', text: 'Watch: the porch' },
      { id: 'flashback', text: 'Play as Alex: the state championship', bball: true },
      { id: 'g03', cine: 'G03', text: 'Watch: "And I got hurt."' },
    ] },
];
export const storyActive = (S) => !!S.story && !S.story.done;
export const missionOf = (S) => MISSIONS.find(m => m.id === S.story?.m);
export const stepOf = (S) => missionOf(S)?.steps.find(s => s.id === S.story.step);

/* ------------------------------------------------------------------ Tessa's tour */
const TOUR = {
  arena: { path: [[-31, -9], [-37, -11]], say: [['Tessa', 'First stop: Gallagher-Iba Arena. Basketball, wrestling, and the loudest building in Oklahoma on game night.'], ['Tessa', 'Old fieldhouse, big history. The football stadium is built right onto the back of it.'], ['Bailey', 'I didn\'t know you could just attach a stadium.']] },
  library: { chat: [['Tessa', 'That\'s Main Street. Corner Mart for snacks, Eight Ball Hall if you play pool.'], ['Tessa', 'This is Knoblock. Everything north of here is campus.'], ['Tessa', 'The big brick wall on your left? That\'s Boone Pickens Stadium. Football Saturdays are wild.'], ['Tessa', 'Almost there. The one with the columns.']],
    path: [[-30, -5.2], [-6, -5.2], [5.2, -8], [5.2, -104], [20, -104]], say: [['Tessa', 'Edmon Low Library. You\'ll basically live here during finals.'], ['Tessa', 'Go say hi to Ms. Okoye at the front desk. She runs the place. I\'ll wait out here.']] },
  dorm: { chat: [['Tessa', 'The dorm is just up the street. Close to everything, which you will love at 7:50 a.m.']], path: [[5.2, -104], [5.2, -147], [20, -147]], say: [['Tessa', 'And this is home: University Commons. Freshmen on the second floor.'], ['Tessa', 'Check in with Rae inside. She\'s your RA, and she\'s the best.']] },
  lawn: { path: [[17, -140], [17, -128]], say: [['Tessa', 'Last stop is the people. Go meet a few. Everybody\'s new, I promise.']] },
};
const LAWN_STUDENTS = { lena: [16, -123.5], omar: [19.5, -127.5], grace: [14.5, -129] };

/* ------------------------------------------------------------------ cutscenes */
function sequences(api) {
  const zc = -47; // bowl court centre (z)
  const crowdMesh = (A, rows, x0, x1, zFront, dir) => { // seated fans in the 200s, one draw call
    const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.17, .35, 3, 8), new THREE.MeshStandardMaterial({ roughness: .8 }), 900);
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(.1, 8, 6), new THREE.MeshStandardMaterial({ color: '#c9976f', roughness: .7 }), 900);
    const o = new THREE.Object3D(), col = new THREE.Color(); let i = 0;
    for (let r = 0; r < rows; r++) for (let x = x0; x < x1 && i < 900; x += .55 + Math.random() * .2) {
      if (Math.random() < .15) continue;
      const h = 4.2 + .45 * (r + 1), z = zFront + dir * (.4 + r * .85 + .45);
      o.position.set(x, h + .45, z); o.rotation.set(0, 0, 0); o.updateMatrix(); body.setMatrixAt(i, o.matrix);
      body.setColorAt(i, col.set(Math.random() < .7 ? '#e0541f' : Math.random() < .5 ? '#f2f0e7' : '#1b1c1f'));
      o.position.y = h + .82; o.updateMatrix(); head.setMatrixAt(i, o.matrix); head.setColorAt(i, col.set(['#f1d3bd', '#e4bc9c', '#c9976f', '#9a6a47', '#6b4630'][i % 5])); i++;
    }
    body.count = head.count = i; return [body, head];
  };
  const ballMesh = () => new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), new THREE.MeshStandardMaterial({ color: '#d0652b', roughness: .8 }));
  const arc = (m, a, b, h, t) => { m.position.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t); };
  const S = {};
  /* C01: the classroom question, then a warm montage, ending on a bank shot at the rec center */
  S.C01 = { id: 'C01', shots: [
    { area: 'sets', lights: 'room', dur: 11, black: true, reveal: 7.5, cam: { from: [-1.5, 1.45, -4.2], to: [-.5, 1.35, -3.6], look: [.6, .8, 1.6] },
      actors: [{ id: 'Teacher', look: TEACHER, pos: [3.2, -3.9], yaw: -.4 }, ...Array.from({ length: 11 }, (_, i) => { const r = Math.floor((i + (i >= 6 ? 1 : 0)) / 4), c = (i + (i >= 6 ? 1 : 0)) % 4; return { id: 'kid' + i, look: KIDH(i), pos: [-3.6 + c * 2.4, -1 + r * 1.8 + .55], y: seat(KIDH(i), .38), yaw: Math.PI, pose: 'sit' }; }), { id: 'Bailey', look: KID_BAILEY, pos: [1.2, .8 + .55], y: seat(KID_BAILEY, .38), yaw: Math.PI, pose: 'sit' }],
      lines: [{ at: .8, who: 'Teacher', text: 'Okay, everybody. Big question for today.' }, { at: 3.4, who: 'Teacher', text: 'What do you want to be when you grow up?' }, { at: 6.6, who: 'Lily', text: 'An astronaut!', actor: 'kid0' }, { at: 8.4, who: 'Eli', text: 'A firefighter!', actor: 'kid1' }, { at: 10, who: 'Jada', text: 'A vet. For horses.', actor: 'kid2' }] },
    { area: 'sets', lights: 'room', dur: 9, cam: { from: [2.6, 1.2, -1.2], to: [2.0, 1.05, -.4], look: [1.2, .75, 1.35] },
      actors: [{ id: 'Teacher', look: TEACHER, pos: [3.2, -3.9], yaw: -.4 }, ...Array.from({ length: 11 }, (_, i) => { const r = Math.floor((i + (i >= 6 ? 1 : 0)) / 4), c = (i + (i >= 6 ? 1 : 0)) % 4; return { id: 'kid' + i, look: KIDH(i), pos: [-3.6 + c * 2.4, -1 + r * 1.8 + .55], y: seat(KIDH(i), .38), yaw: Math.PI, pose: i === 3 ? 'raise' : 'sit' }; }), { id: 'Bailey', look: KID_BAILEY, pos: [1.2, .8 + .55], y: seat(KID_BAILEY, .38), yaw: Math.PI, pose: 'sit' }],
      lines: [{ at: .6, who: 'Theo', text: 'The president!', actor: 'kid3' }, { at: 2.6, who: 'Teacher', text: 'Bailey? How about you?' }, { at: 5, who: 'Bailey', text: 'I don\'t know yet.' }, { at: 7.2, who: 'Teacher', text: 'That\'s okay. You\'ve got time.' }], fadeOut: .6 },
    // the montage: friends, his own hobbies, basketball, helping, studying, pool
    { area: 'sets', lights: 'outside', sky: true, dur: 6, cam: { from: [55.5, 1.5, 5.5], to: [56.8, 1.45, 4.6], look: [60, .9, .4] },
      actors: [{ id: 'Bailey', look: KID_BAILEY, pos: [59, 1], yaw: .5, pose: 'laugh' }, { id: 'f1', look: KIDH(4), pos: [61, 2], yaw: -2, pose: 'laugh' }, { id: 'f2', look: KIDH(6), pos: [57, -2], yaw: 1.2, path: [[60, 0], [62, -1]], speed: 1.4 }],
      narr: [{ at: .6, text: 'There were things I enjoyed.', dur: 5 }] },
    { area: 'sets', lights: 'room', dur: 5, cam: { from: [118.6, 1.5, .6], to: [119.2, 1.35, 0], look: [121.5, .85, -2.1] },
      actors: [{ id: 'Bailey', look: KID_BAILEY, pos: [121.5, -1.55], y: seat(KID_BAILEY, .45), yaw: Math.PI, pose: 'sitWrite' }] },
    { area: 'sets', lights: 'sunset', sky: true, dur: 6, cam: { from: [184, 1.7, 3], to: [183, 1.6, 2], look: [180, 2.2, -6] },
      actors: [{ id: 'Bailey', look: TEEN_BAILEY, pos: [180.4, -2.2], yaw: Math.PI, pose: 'shoot' }],
      setup: (c) => { c.ball = c.add(ballMesh()); }, update: (c) => { const t = Math.min(1, c.t / 1.4); arc(c.ball, [180.4, 2.3, -2.4], [180, 3.15, -7.2], 1.2, t); if (c.t > 1.4) { const k = c.t - 1.4; c.ball.position.set(180, Math.max(.12, 3.05 - k * k * 4.9), -7.2); } },
      narr: [{ at: .8, text: 'I just never knew what any of it was going to lead to.', dur: 5 }] },
    { area: 'sets', lights: 'room', dur: 5.5, cam: { from: [238.4, 1.6, 5], to: [238.8, 1.5, 3.5], look: [240.3, .8, 0] },
      actors: [{ id: 'Bailey', look: TEEN_BAILEY, pos: [240.8, 1.4], yaw: Math.PI, path: [[240.6, .5]], speed: 1, pose: null }, { id: 'Classmate', look: STUDENT(2), pos: [240.2, -.4], yaw: .3, pose: 'bend' }],
      setup: (c) => { for (let i = 0; i < 3; i++) { const b = c.add(new THREE.Mesh(new THREE.BoxGeometry(.25, .05, .32), new THREE.MeshStandardMaterial({ color: ['#c8342b', '#2d5fb5', '#e7c04a'][i] }))); b.position.set(240.1 + i * .3, .03, .1 + i * .15); b.rotation.y = i; } c.actor('Bailey').def.path.push([240.5, .4]); },
      update: (c) => { if (c.t > 2) c.actor('Bailey').p.pose = 'bend'; if (c.t > 3.6) { c.actor('Bailey').p.pose = null; c.actor('Classmate').p.pose = null; } },
      lines: [{ at: 3.8, who: 'Classmate', text: 'Thanks.' }, { at: 4.6, who: 'Bailey', text: 'No problem.' }] },
    { area: 'sets', lights: 'night', dur: 4.5, cam: { from: [301.6, 1.5, 1.6], to: [301.1, 1.4, 1.1], look: [300, .8, -.5] },
      actors: [{ id: 'Bailey', look: TEEN_BAILEY, pos: [300, .3], y: seat(TEEN_BAILEY, .45), yaw: Math.PI, pose: 'sitWrite' }] },
    // the camera tracks a bank shot, then the player takes over
    { area: 'sets', lights: 'room', dur: 7, cam: { from: [358.2, 1.4, 2.4], to: [361, 1.5, 1.8], look: [359.6, .8, 0], lookTo: [360.2, .8, .4] },
      actors: [{ id: 'Bailey', look: TEEN_BAILEY, pos: [358.3, -.9], yaw: 1.2, pose: 'cue' }],
      setup: (c) => { c.ball = c.add(new THREE.Mesh(new THREE.SphereGeometry(.0286, 20, 14), new THREE.MeshStandardMaterial({ color: '#d42a26', roughness: .3 }))); },
      update: (c) => { const P = [[359.6, .83, -.1], [360.25, .83, -.606], [360, .83, .63]], t = Math.min(1, c.t / 3.2); const seg = t < .45 ? 0 : 1, k = seg ? (t - .45) / .55 : t / .45; const a = P[seg], b = P[seg + 1]; c.ball.position.set(a[0] + (b[0] - a[0]) * k, .828, a[2] + (b[2] - a[2]) * k); if (t >= 1) c.ball.position.y = .828 - Math.min(.12, (c.t - 3.2) * .3); },
      lines: [{ at: 4.2, who: 'Bailey', text: 'Huh. Again.' }], fadeOut: .5 },
  ] };
  /* C02: graduation, the drive to Stillwater, the title */
  S.C02 = { id: 'C02', shots: [
    { area: 'sets', lights: 'gym', dur: 9, cam: { from: [412, 2.4, 6], to: [414, 2.2, 3], look: [420, 1.4, -9] },
      actors: [{ id: 'Bailey', look: { ...BAILEY, shirt: 'gown', pants: 'gown', cap: 'gown' }, pos: [413.5, -9], y: .9, yaw: Math.PI / 2, path: [[426, -9]], speed: .9, start: 1.2 },
        ...Array.from({ length: 14 }, (_, i) => { const r = Math.floor(i / 7), c = i % 7; const lk = { ...STUDENT(i), shirt: 'gown', pants: 'gown', cap: 'gown' }; return { id: 'g' + i, look: lk, pos: [414.75 + c * 1.5 * (i % 2 ? 1 : 1), -3 + r * 1.6], y: seat(lk, .45), yaw: Math.PI, pose: c % 2 ? 'clap' : 'sit' }; }),
        ...Array.from({ length: 10 }, (_, i) => ({ id: 'p' + i, look: STUDENT(i + 5), pos: [412 + i * 1.6, 6 + (i % 2)], yaw: Math.PI, pose: 'clap' }))],
      lines: [{ at: 1.5, who: 'Announcer', text: 'Bailey.' }, { at: 4, who: 'Someone in the crowd', text: 'Let\'s go, Bailey!' }], fadeOut: .7 },
    { area: 'sets', lights: 'sunset', sky: true, dur: 12, cam: { from: [557, 2.2, 5.5], to: [837, 2.2, 5.5], look: [567, 1, -1.8], lookTo: [847, 1, -1.8], time: 12 },
      setup: (c) => { c.car = api.areas.sets.sets.road.car; c.car.position.set(566, 0, -1.8); },
      update: (c) => { c.car.position.x = 566 + c.t * 23.3; },
      narr: [{ at: 2, text: 'I thought maybe college would help me figure it out.', dur: 6 }], fadeOut: 1 },
    { area: 'sets', lights: 'room', dur: 6.5, black: true, music: 'theme', card: { at: .6, kind: 'title', title: 'POOL BOY', sub: 'THE FIRST SHOT' } },
  ] };
  /* C03a: freshman arrival on Main Street */
  S.C03a = { id: 'C03a', shots: [
    { area: 'outside', lights: 'outside', sky: true, dur: 9, cam: { from: [-26, 2.2, 6], to: [-30, 2, 4], look: [-37, 1.2, -2], lookTo: [-35, 1.4, -7] },
      setup: (c) => { c.car = c.add(new THREE.Group()); const car = api.makeCar('#3a5f8a'); c.car.add(car); c.car.position.set(-70, 0, -1.8); },
      update: (c) => { const t = Math.min(1, c.t / 4); c.car.position.x = -70 + 33 * (1 - (1 - t) * (1 - t)); },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [-37, -3.4], yaw: Math.PI, path: [[-36.5, -5.6], [-35.5, -7.2]], start: 4.6, speed: 1.2 }, { id: 'Tessa', look: TESSA, pos: [-33, -8.2], yaw: -2.2, wave: 6 }],
      lines: [{ at: 6, who: 'Bailey', text: 'Okay. Stillwater.' }] },
    { area: 'outside', lights: 'outside', sky: true, dur: 9, cam: { from: [-31, 1.7, -4.5], look: [-34.5, 1.5, -7.6] },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [-35.5, -7.2], yaw: 1.2 }, { id: 'Tessa', look: TESSA, pos: [-33.6, -8.2], yaw: -1.6 }],
      lines: [{ at: .4, who: 'Tessa', text: 'Hey! You look new. I\'m Tessa. I give the campus tours.' }, { at: 3.6, who: 'Bailey', text: 'Bailey. Freshman. Very new.' }, { at: 5.8, who: 'Tessa', text: 'Perfect. Come find me when you\'re ready and I\'ll show you around.' }] },
  ] };
  /* C03b: freshman and sophomore years, then the professor's question */
  S.C03b = { id: 'C03b', shots: [
    { area: 'lecture', lights: 'shop', dur: 3, black: true, card: { at: .2, title: 'FRESHMAN YEAR', sub: 'OKLAHOMA STATE', dur: 2.6 } },
    { area: 'lecture', lights: 'shop', dur: 6.5, cam: { from: [6, 2.6, 15], to: [4, 2.4, 13], look: [-1, 1.4, 4] },
      actors: [{ id: 'Professor Whitley', look: WHITLEY, pos: [-2.6, 1.6], yaw: .3 }, ...Array.from({ length: 10 }, (_, i) => { const r = 1 + (i % 4), sx = i % 2 ? 1 : -1, x = sx * (2.6 + Math.floor(i / 2) % 3 * 1.4), z = 6 + r * 1.6 + .25, lk = STUDENT(i); return { id: 's' + i, look: lk, pos: [x, z], y: r * .3 + seat(lk, .45), yaw: Math.PI, pose: 'sitWrite' }; }), { id: 'Bailey', look: BAILEY, pos: [3, 6 + 2 * 1.6 + .25], y: 2 * .3 + seat(BAILEY, .45), yaw: Math.PI, pose: 'sitWrite' }],
      lines: [{ at: .6, who: 'Professor Whitley', text: 'Every good plan starts with one question: who are you helping?' }] },
    { area: 'dorm', lights: 'night', dur: 4.5, cam: { from: [5.6, 1.45, 5.2], to: [6, 1.4, 5.5], look: [7.8, 1, 5.6] },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [7.7, 5.9], y: seat(BAILEY, .45), yaw: Math.PI, pose: 'sitWrite' }] },
    { area: 'bowl', lights: 'arena', dur: 3, black: true, card: { at: .2, title: 'SOPHOMORE YEAR', sub: 'OKLAHOMA STATE', dur: 2.6 } },
    { area: 'bowl', lights: 'arena', dur: 7.5, cam: { from: [-2, 1.6, zc + 6], to: [2, 2.2, zc + 7], look: [3, 5, zc + 22], lookTo: [4, 2, zc + 14] },
      setup: (c) => { crowdMesh(c.A, 9, -20, 20, zc + 18, 1).forEach(m => c.add(m)); crowdMesh(c.A, 9, -20, 20, zc - 18, -1).forEach(m => c.add(m)); },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [4, zc + 13.4], y: .6, yaw: Math.PI, pose: 'cheer' }, ...Array.from({ length: 7 }, (_, i) => ({ id: 'fan' + i, look: STUDENT(i), pos: [-1 + i * 1.1 + (i > 2 ? 1.2 : 0), zc + 13.4 + (i % 2) * .8], y: .6 + (i % 2) * .3, yaw: Math.PI, pose: i % 3 ? 'cheer' : 'clap' }))],
      lines: [{ at: 2, who: 'Crowd', text: '(the whole arena roars)' }] },
    { area: 'bowl', lights: 'arena', dur: 5, cam: { from: [-4, 3, zc + 9], to: [4, 3, zc + 9], look: [-8, 1.5, zc], lookTo: [-11, 2, zc] },
      setup: (c) => { crowdMesh(c.A, 9, -20, 20, zc - 18, -1).forEach(m => c.add(m)); c.ball = c.add(ballMesh()); },
      update: (c) => { const t = Math.min(1, c.t / 1.6); arc(c.ball, [-6, 2.3, zc + 1], [-12.75, 3.2, zc], 1.4, t); if (c.t > 1.6) { const k = c.t - 1.6; c.ball.position.set(-12.75, Math.max(.12, 3.05 - k * k * 4.9), zc); } },
      actors: Array.from({ length: 6 }, (_, i) => ({ id: 'pl' + i, look: PLAYER(i), pos: [-4 - i * 1.2, zc + (i % 3 - 1) * 3], yaw: -Math.PI / 2, pose: i === 0 ? 'shoot' : null, path: i ? [[-9 - i, zc + (i % 2 ? 2 : -2)]] : null, speed: 3 })) },
    { area: 'lecture', lights: 'shop', dur: 11, cam: { from: [1.6, 1.65, 6.4], to: [.8, 1.6, 5.6], look: [-2.2, 1.45, 2.8] },
      actors: [{ id: 'Professor Whitley', look: WHITLEY, pos: [-2.8, 2.6], yaw: .6 }, { id: 'Bailey', look: BAILEY, pos: [-1.2, 4.2], yaw: Math.PI + .5 }],
      lines: [{ at: .5, who: 'Professor Whitley', text: 'Bailey, got a second? You ask good questions in here.' }, { at: 3.6, who: 'Professor Whitley', text: 'So what\'s the plan? After graduation.' }, { at: 6, who: 'Bailey', text: 'Still figuring that out.' }, { at: 8.2, who: 'Professor Whitley', text: 'That\'s alright. Keep showing up. The rest tends to follow.' }], fadeOut: .6 },
    { area: 'lecture', lights: 'shop', dur: 4, black: true, card: { at: .3, title: 'JUNIOR YEAR', sub: 'GALLAGHER-IBA ARENA', dur: 3.4 } },
  ] };
  /* C04a: Luke, the head manager, and JJ show the new managers the equipment and the court routines */
  S.C04a = { id: 'C04a', shots: [
    { area: 'bowl', lights: 'arena', dur: 16, cam: { from: [-7, 1.7, zc - 13], to: [-8.3, 1.65, zc - 12.2], look: [-11, 1.5, zc - 13.6] },
      actors: [{ id: 'Luke', look: LUKE, pos: [-11.6, zc - 13.2], yaw: Math.PI - (1.2)}, { id: 'JJ', look: JJ, pos: [-11.9, zc - 14.5], yaw: Math.PI - (1.6)}, { id: 'Alex', look: ALEX, pos: [-9.6, zc - 13.9], yaw: Math.PI - (-1.9)}, { id: 'Bailey', look: BAILEY, pos: [-9.9, zc - 12.6], yaw: Math.PI - (-1.5)}],
      lines: [{ at: .4, who: 'Luke', text: 'You two must be the new managers. Luke Melton. I\'m the head manager this year.' }, { at: 4, who: 'Luke', text: 'This is JJ. Second year.' }, { at: 5.8, who: 'JJ', text: 'So I know just enough to be dangerous.' }, { at: 8.4, who: 'Alex', text: 'Alex. This is Bailey. We signed up together.' }, { at: 11.4, who: 'Luke', text: 'Good. You\'re going to need each other. Gear first. Come on.' }], fadeOut: .5 },
    { area: 'bowl', lights: 'arena', dur: 17, cam: { from: [12.8, 1.8, zc + 9.5], to: [13.4, 1.7, zc + 10.3], look: [16, 1, zc + 14.4] },
      actors: [{ id: 'Luke', look: LUKE, pos: [15.2, zc + 11.6], yaw: Math.PI - (Math.PI - .4)}, { id: 'JJ', look: JJ, pos: [16.4, zc + 11.2], yaw: Math.PI - (Math.PI + .5)}, { id: 'Alex', look: ALEX, pos: [13.6, zc + 11.2], yaw: Math.PI - (2.4)}, { id: 'Bailey', look: BAILEY, pos: [14.4, zc + 10.6], yaw: Math.PI - (2.8)}],
      lines: [{ at: .4, who: 'Luke', text: 'Ball racks, cones, water, towels. It all lives in here.' }, { at: 3.4, who: 'Luke', text: 'Ball rack on the court, water by the bench, towels on the chairs. Coach wants it set before the players walk in.' }, { at: 8.2, who: 'Luke', text: 'Then we rebound. Make or miss, you get it back to the shooter. Fast.' }, { at: 11.4, who: 'JJ', text: 'Morning shootaround, practice, extra shots after. You\'ll rebound more than the players shoot.' }, { at: 14.6, who: 'Alex', text: 'Easy.' }, { at: 15.6, who: 'JJ', text: 'Say that after two hours.' }] },
  ] };
  /* C04: the harmless mistake */
  S.C04 = { id: 'C04', shots: [
    { area: 'bowl', lights: 'arena', dur: 11, cam: { from: [3.2, 1.6, zc + 3.6], to: [2.6, 1.55, zc + 3.2], look: [0, .6, zc + 6.6] },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [-.9, zc + 5.7], yaw: Math.PI - (2.6)}, { id: 'Alex', look: ALEX, pos: [1.8, zc + 5.2], yaw: Math.PI - (-2), pose: 'laugh' }, { id: 'Luke', look: LUKE, pos: [-3.4, zc + 3.2], yaw: Math.PI - (2.2), start: 5 }],
      setup: (c) => { const r = api.areas.bowl.chores.racks[0]; c.rack = r; r.position.set(0, 0, zc + 6.6); r.rotation.set(0, 0, 0); c.balls = api.areas.bowl.chores.looseBalls; c.balls.forEach((b, i) => { b.visible = true; b.userData.dir = [Math.cos(i * 1.1) * (1.2 + i * .3), Math.sin(i * 1.1) * (1.2 + i * .3)]; b.position.set(0, .5, zc + 6.6); }); },
      update: (c) => { const k = Math.min(1, c.t / .6); c.rack.rotation.z = -1.45 * k * k; if (c.t > .4) { const t = Math.min(1, (c.t - .4) / 2.4); c.balls.forEach(b => b.position.set(b.userData.dir[0] * t * 2.4, .12 + Math.max(0, .4 * (1 - t * 3)), zc + 6.6 + b.userData.dir[1] * t * 2.4)); } },
      lines: [{ at: 1, who: 'Bailey', text: 'Oh no.' }, { at: 2.6, who: 'Alex', text: 'Bro. Day one.' }, { at: 4.6, who: 'Bailey', text: 'That was not supposed to happen.' }, { at: 6.6, who: 'Alex', text: 'We\'ll figure it out.' }, { at: 8.8, who: 'Luke', text: 'Happens to everybody. Grab them before Coach walks in.' }] },
  ] };
  /* a rebounding shot for the montage: a shooter keeps firing, Bailey rebounds and outlets every ball */
  const reboundShot = (o) => ({ area: 'bowl', lights: o.lights || 'arena', dur: o.dur, cam: o.cam, card: o.card, narr: o.narr, lines: o.lines, fadeOut: o.fadeOut,
    actors: [{ id: 'Bailey', look: BAILEY, pos: [-11.3, zc + .9], yaw: Math.PI / 2 }, { id: 'Shooter', look: PLAYER(o.shooter || 0), pos: o.from, yaw: -Math.PI / 2 }, ...(o.actors || [])],
    setup: (c) => { c.ball = c.add(ballMesh()); },
    update: (c) => { const k = c.t % 2.6, sh = c.actor('Shooter'), b = c.actor('Bailey'), F = [o.from[0] - .3, 2.2, o.from[1]], R = [-12.75, 3.15, zc], H = [-11.4, 1.5, zc + .8];
      if (sh) sh.pose = k < .4 ? 'shoot' : null; if (b) b.pose = k > 1 && k < 1.8 ? 'raise' : null;
      if (k < 1.1) arc(c.ball, F, R, 1.3, k / 1.1); else if (k < 1.6) arc(c.ball, R, H, .25, (k - 1.1) / .5); else if (k < 1.8) c.ball.position.set(...H); else arc(c.ball, H, F, .5, (k - 1.8) / .8); } });
  /* C05: junior year montage, then senior year and the promotion */
  S.C05 = { id: 'C05', shots: [
    reboundShot({ dur: 8, from: [-6.4, zc + 1.4], cam: { from: [-8.6, 1.5, zc + 4.2], to: [-9.1, 1.5, zc + 3.8], look: [-10.6, 1.7, zc + .4] }, card: { at: .2, title: '6:40 AM', sub: 'MORNING SHOOTAROUND', dur: 2.4 },
      narr: [{ at: 2.8, text: 'Junior year, I basically lived in that gym. Morning shootaround, practice, extra shots after. If somebody was shooting, I was rebounding.', dur: 5 }] }),
    reboundShot({ dur: 6, from: [-7.2, zc - 1.6], shooter: 1, cam: { from: [-6.4, 1.6, zc - 4.6], to: [-7.2, 1.6, zc - 4.2], look: [-11.4, 1.6, zc + .4] }, card: { at: .2, title: '3:30 PM', sub: 'PRACTICE', dur: 2.2 },
      actors: [{ id: 'Luke', look: LUKE, pos: [-10.4, zc + 4.2], yaw: Math.PI }], lines: [{ at: 2.8, who: 'Luke', text: 'Outlet, outlet! Keep it moving.' }] }),
    reboundShot({ dur: 9, from: [-6, zc], shooter: 2, lights: 'hall', cam: { from: [-8.4, 1.5, zc + 4.8], to: [-9.2, 1.5, zc + 4.2], look: [-10.8, 1.5, zc + .8] }, card: { at: .2, title: '10:15 PM', sub: 'EXTRA SHOTS', dur: 2.2 },
      actors: [{ id: 'Luke', look: LUKE, pos: [-13.6, zc + 5.2], yaw: Math.PI, path: [[-12.6, zc + 1.8]], speed: 1.2, start: 1.2 }],
      lines: [{ at: 3, who: 'Luke', text: 'You\'re still here?' }, { at: 4.6, who: 'Bailey', text: 'He wanted fifty more.' }, { at: 6.4, who: 'Luke', text: 'That\'s how you earn it. Lock up when you\'re done.' }] }),
    { area: 'sets', lights: 'night', dur: 8, cam: { from: [1002.6, 1.5, 1.8], to: [1002, 1.4, 1.2], look: [1000, 1.1, -1.6] },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [999, -.05], y: seat(BAILEY, .45), yaw: Math.PI, pose: 'sitWrite' }, { id: 'Alex', look: ALEX, pos: [1001, -.05], y: seat(ALEX, .45), yaw: Math.PI, pose: 'sit' }],
      lines: [{ at: .5, who: 'Alex', text: 'Okay. Last clip. Then sleep.' }, { at: 3.2, who: 'Bailey', text: 'You said that four clips ago.' }, { at: 5.6, who: 'Alex', text: 'And I meant it every time.' }] },
    { area: 'hall', lights: 'hall', dur: 11, cam: { from: [-6.6, 1.5, 7.6], to: [-5.4, 1.4, 7.2], look: [-4.5, .9, 6] },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [-5.8, 6.95], yaw: Math.PI / 2 + .3, pose: 'cue' }, { id: 'Alex', look: ALEX, pos: [-3.2, 7.4], yaw: -2.2, start: 6, pose: 'laugh' }],
      lines: [{ at: .6, who: 'Alex', text: 'Bro, how are you doing that?' }, { at: 2.6, who: 'Bailey', text: 'Doing what?' }, { at: 4, who: 'Alex', text: 'You haven\'t missed.' }, { at: 5.8, who: 'Bailey', text: 'I don\'t know. I just see the shot.' }, { at: 8.2, who: 'Alex', text: '(laughing) I\'m never playing you for money.' }] },
    { area: 'sets', lights: 'night', dur: 7, cam: { from: [1060, 1.4, 4.4], to: [1060, 1.35, 3.6], look: [1060.4, 1, 1] },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [1060.95, 1.1], y: seat(BAILEY, .5), yaw: Math.PI, pose: 'sit' }, { id: 'Alex', look: ALEX, pos: [1059.05, 1.1], y: seat(ALEX, .5), yaw: Math.PI, pose: 'sit' }, { id: 'JJ', look: JJ, pos: [1059.05, -1.1], y: seat(JJ, .5), yaw: Math.PI, pose: 'sit' }, { id: 'Luke', look: LUKE, pos: [1060, -2.6], yaw: 0 }],
      card: { at: .2, title: 'ON THE ROAD', sub: 'JUNIOR YEAR', dur: 2.2 },
      lines: [{ at: 2.6, who: 'Luke', text: 'Bags on the bus by six. Every road game. No exceptions.' }, { at: 5.4, who: 'Bailey', text: 'I can\'t believe they let us travel.' }, { at: 7.4, who: 'Alex', text: 'Wake me up when we get there.' }, { at: 9.2, who: 'Bailey', text: 'You said that last trip too.' }] },
    { area: 'sets', lights: 'gym', dur: 10, cam: { from: [1124, 1.6, 4.6], to: [1125.2, 1.6, 4], look: [1130.6, 1.8, .4] },
      setup: (c) => { c.ball = c.add(ballMesh()); },
      update: (c) => { const k = c.t % 2.4, F = [1125.4, 2.2, -1.4], R = [1131.75, 3.15, 0], H = [1130.4, 1.5, .9]; const b = c.actor('Bailey'); if (b) b.pose = k > 1 && k < 1.7 ? 'raise' : null;
        if (k < 1.1) arc(c.ball, F, R, 1.3, k / 1.1); else if (k < 1.6) arc(c.ball, R, H, .25, (k - 1.1) / .5); else if (k < 1.7) c.ball.position.set(...H); else arc(c.ball, H, F, .5, (k - 1.7) / .7); },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [1130.4, .9], yaw: -Math.PI / 2 }, { id: 'Shooter', look: PLAYER(3), pos: [1125.1, -1.4], yaw: Math.PI / 2, pose: 'shoot' }, { id: 'Luke', look: LUKE, pos: [1128.6, 4.2], yaw: Math.PI - .4 }, { id: 'Alex', look: ALEX, pos: [1127.4, 4.6], yaw: Math.PI - .2 }],
      lines: [{ at: .6, who: 'Luke', text: 'Different gym, same job. Every warmup ball comes back fast.' }, { at: 4, who: 'Bailey', text: 'Rims feel tighter in here.' }, { at: 6, who: 'Alex', text: 'Everything feels tighter when the whole building is booing us.' }, { at: 8.4, who: 'Luke', text: 'Keep rebounding. That\'s our job.' }] },
    { area: 'outside', lights: 'sunset', sky: true, dur: 8, cam: { from: [-14, 1.8, -10], to: [-20, 1.8, -10], look: [-24, 1.2, -5], lookTo: [-30, 1.2, -5] },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [-17, -5.2], yaw: -Math.PI / 2, path: [[-34, -5.2]], speed: 1.3, pose: 'laugh' }, { id: 'Alex', look: ALEX, pos: [-16.4, -4.5], yaw: -Math.PI / 2, path: [[-33.4, -4.5]], speed: 1.3, pose: 'laugh' }],
      lines: [{ at: 1.2, who: 'Alex', text: 'Same time next year?' }, { at: 3.4, who: 'Bailey', text: 'Same time next year.' }], fadeOut: .7 },
    { area: 'bowl', lights: 'arena', dur: 4, black: true, card: { at: .3, title: 'SENIOR YEAR', sub: 'GALLAGHER-IBA ARENA', dur: 3.4 } },
    { area: 'bowl', lights: 'arena', dur: 12.6, cam: { from: [-12.9, 1.7, zc - 9.6], to: [-12.3, 1.62, zc - 10.2], look: [-10.9, 1.45, zc - 12.8] },
      actors: [{ id: 'JJ', look: JJ, pos: [-11.6, zc - 13.2], yaw: Math.PI - (1.1)}, { id: 'Bailey', look: BAILEY, pos: [-10.2, zc - 12.4], yaw: Math.PI - (-2)}],
      lines: [{ at: .5, who: 'JJ', text: 'Luke graduated, so Coach made it official. Head managers. You and me.' }, { at: 3.8, who: 'Bailey', text: 'Just the two of us?' }, { at: 5.4, who: 'JJ', text: 'Just us. Third year for me, first year in charge. We\'ll figure it out.' }, { at: 9, who: 'Bailey', text: 'Guess we\'ve got a little more responsibility now.' }] },
  ] };
  /* C06: between sets, a six-five transfer walks in and every head turns. Lou is in the doorway. */
  const benchSit = (look) => seat(look, .49);
  const gymExtras = [{ id: 'Lifter', look: PLAYER(1), pos: [-8.4, 3.6], yaw: -Math.PI / 2, pose: 'arms' }, { id: 'Lifter2', look: PLAYER(2), pos: [10.1, 5.2], yaw: Math.PI / 2, pose: 'curl' }];
  S.C06 = { id: 'C06', shots: [
    { area: 'weights', lights: 'gym', dur: 12, cam: { from: [10.9, 1.75, 7.1], to: [10.6, 1.7, 7.5], look: [1, 1.4, 15], lookTo: [-2.4, 1.2, 10.4] },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [8.95, 9.0], y: benchSit(BAILEY), yaw: -.2, pose: 'sit' }, { id: 'Jaxon', look: JAXON, pos: [9.6, 9.0], y: benchSit(JAXON), yaw: -.1, pose: 'drink' },
        { id: 'Transfer', look: TRANSFER, pos: [0, 18.6], yaw: Math.PI, path: [[-.6, 14], [-3.4, 9.6]], speed: 1.15, start: 1 },
        { id: 'Student', look: STUDENT(3), pos: [-1.6, 12.6], yaw: Math.PI / 2, path: [[-1.8, 11.4]], speed: 1, start: 4.4 }, { id: 'Student2', look: STUDENT(6), pos: [-5.6, 11.2], yaw: Math.PI / 2, start: 3 }, ...gymExtras],
      update: (c) => { const tr = c.actor('Transfer'); if (!tr) return; for (const id of ['Student2', 'Lifter', 'Jaxon']) { const a = c.actor(id); if (a && c.t > (id === 'Jaxon' ? 8.5 : 3)) a.yaw = Math.atan2(tr.x - a.x, tr.z - a.z); } const st = c.actor('Student'); if (st && c.t > 6) st.yaw = Math.atan2(tr.x - st.x, tr.z - st.z); const j = c.actor('Jaxon'); if (j && c.t > 8) j.p.pose = 'sit'; },
      lines: [{ at: 3.6, who: 'Student', text: 'Yo. Is that the transfer?' }, { at: 5.6, who: 'Student', text: 'Bro is huge.' }, { at: 7.6, who: 'Lifter', text: 'Welcome in, big man!' }, { at: 9.8, who: 'Jaxon', text: 'Look at that. Ten seconds in the building.' }] },
    { area: 'weights', lights: 'gym', dur: 17, cam: { from: [9.3, 1.25, 11.3], to: [9.28, 1.22, 10.8], look: [9.28, 1.02, 9.1] },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [8.95, 9.0], y: benchSit(BAILEY), yaw: .45, pose: 'sit' }, { id: 'Jaxon', look: JAXON, pos: [9.6, 9.0], y: benchSit(JAXON), yaw: -.45, pose: 'sit' }, { id: 'Transfer', look: TRANSFER, pos: [-3.4, 9.6], yaw: -2.6, pose: 'arms' }],
      lines: [{ at: .4, who: 'Bailey', text: 'What?' }, { at: 1.8, who: 'Jaxon', text: 'A dude walks in six-five and jacked and everyone already thinks he\'s somebody. Doesn\'t matter what he\'s done.' }, { at: 7.6, who: 'Bailey', text: 'You don\'t even know the guy.' }, { at: 10.2, who: 'Jaxon', text: 'That\'s my point. Neither do they.' }, { at: 13.6, who: 'Jaxon', text: 'Four years in here, every morning. Nobody turns around when I walk in.' }] },
    { area: 'weights', lights: 'gym', dur: 6.5, cam: { from: [.7, 1.62, 15.2], to: [.45, 1.64, 16.1], look: [0, 1.62, 19.3] },
      actors: [{ id: 'Lou', look: LOU, pos: [0, 19.15], yaw: Math.PI }, { id: 'Transfer', look: TRANSFER, pos: [-3.4, 9.6], yaw: -2.6, pose: 'arms' }],
      update: (c) => { const l = c.actor('Lou'); if (l && c.t > 4.8) l.yaw = Math.PI + Math.min(1, (c.t - 4.8) / .8) * Math.PI / 2; } },
    { area: 'weights', lights: 'gym', dur: 9.5, cam: { from: [8.1, 1.32, 10.9], to: [8.3, 1.35, 11.1], look: [9.3, 1.02, 9.05] },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [8.95, 9.0], y: benchSit(BAILEY), yaw: .55, pose: 'sit' }, { id: 'Jaxon', look: JAXON, pos: [9.6, 9.0], y: benchSit(JAXON), yaw: -.5, pose: 'sit' }],
      update: (c) => { const j = c.actor('Jaxon'); if (j && c.t > 2.2 && c.t < 2.4) j.p.talk = 2; },
      lines: [{ at: .3, who: 'Bailey', text: 'I do. Mostly because you\'re loud.' }, { at: 2.4, who: 'Jaxon', text: '(laughing) Fair. That\'s fair.' }, { at: 4.8, who: 'Jaxon', text: 'Come on. Last set, then practice. You\'re spotting me this time.' }, { at: 7.6, who: 'Bailey', text: 'I got you.' }], fadeOut: .6 },
  ] };
  /* G01: Alex picks Bailey up at Prime Place and they drive out to Lakeside Memorial */
  S.G01 = { id: 'G01', shots: [
    { area: 'outside', lights: 'outside', sky: true, dur: 11, cam: { from: [20, 1.7, 44], to: [21, 1.65, 44.6], look: [28, 1.1, 49], lookTo: [30, 1, 47.5] },
      setup: (c) => { c.car = c.add(new THREE.Group()); c.car.add(api.makeCar('#2d5fb5')); c.car.position.set(76, 0, 47); },
      update: (c) => { const t = Math.min(1, c.t / 3.6); c.car.position.x = 76 - 44 * (1 - (1 - t) * (1 - t)); },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [27, 51.6], yaw: Math.PI, path: [[28.4, 49.2]], start: 4.4, speed: 1.1 }],
      lines: [{ at: 3.2, who: '', text: '(a car horn, twice)' }, { at: 4.8, who: 'Alex', text: 'Let\'s go, let\'s go! Four o\'clock tee time!' }, { at: 7.4, who: 'Bailey', text: 'Since when do you golf?' }, { at: 9.2, who: 'Alex', text: 'Since my dad gave me his old clubs. Get in.' }], fadeOut: .5 },
    { area: 'sets', lights: 'outside', sky: true, dur: 13, cam: { from: [578, 2, 6], to: [700, 2, 6], look: [588, 1, -1.8], lookTo: [710, 1, -1.8], time: 13 },
      setup: (c) => { c.car = api.areas.sets.sets.road.car; c.car.position.set(586, 0, -1.8); },
      update: (c) => { c.car.position.x = 586 + c.t * 9.4; },
      lines: [{ at: .6, who: 'Alex', text: 'When\'s the last time you did something that wasn\'t basketball?' }, { at: 3.6, who: 'Bailey', text: 'Pool counts.' }, { at: 5.2, who: 'Alex', text: 'Pool is basically basketball for you at this point.' }, { at: 8, who: 'Alex', text: 'My dad used to take me to Lakeside on Sundays. I was terrible.' }, { at: 10.6, who: 'Bailey', text: 'Was?' }, { at: 11.6, who: 'Alex', text: 'Am. I am terrible. You\'ll see.' }], fadeOut: .6 },
    { area: 'golf', lights: 'golf', sky: true, dur: 10, card: { at: .4, title: 'LAKESIDE MEMORIAL', sub: 'GOLF COURSE · STILLWATER · EST. 1945', dur: 3.6 },
      cam: { from: [9, 2.2, 182], to: [6, 2, 150], look: [0, 1.6, 120], lookTo: [-4, 2.2, 20] },
      setup: (c) => { c.car = c.add(new THREE.Group()); c.car.add(api.makeCar('#2d5fb5')); c.car.rotation.y = Math.PI / 2; c.car.position.set(0, 0, 230); },
      update: (c) => { const t = Math.min(1, c.t / 4.5); c.car.position.set(-8 * t * t, 0, 230 - 122 * (1 - (1 - t) * (1 - t))); },
      actors: [{ id: 'Bailey', look: BAILEY, pos: [-6.5, 105], yaw: Math.PI, path: [[-6, 80], [-6, 30]], start: 5.2, speed: 1.4 }, { id: 'Alex', look: ALEX, pos: [-8.5, 106], yaw: Math.PI, path: [[-7.6, 80], [-7.6, 30]], start: 5.4, speed: 1.4 }],
      lines: [{ at: 5.6, who: 'Bailey', text: 'This place is huge.' }, { at: 7.4, who: 'Alex', text: 'Eighteen holes. We\'re playing nine. I\'m not a hero.' }], fadeOut: .5 },
  ] };
  /* G02: after the round, rocking chairs on the clubhouse porch. Alex won, of course. Then his past comes up. */
  const chairs = (byaw = Math.PI, ayaw = Math.PI) => [{ id: 'Bailey', look: BAILEY, pos: [-6.6, -9.6], y: seat(BAILEY, .48), yaw: byaw, pose: 'sit' }, { id: 'Alex', look: ALEX, pos: [-8.8, -9.6], y: seat(ALEX, .48), yaw: ayaw, pose: 'sit' }];
  S.G02 = { id: 'G02', shots: [
    { area: 'golf', lights: 'sunset', sky: true, dur: 13, cam: { from: [-7.7, 1.35, -14.2], to: [-7.7, 1.3, -13.4], look: [-7.7, 1, -9.6] }, actors: chairs(),
      lines: [{ at: .5, who: 'Alex', text: 'Good round, man. You almost had me on eight.' }, { at: 3.4, who: 'Bailey', text: 'Almost. You don\'t miss. At anything. Golf, pickup, ping-pong...' }, { at: 7.4, who: 'Alex', text: '(laughs) Always been like that. Give me any ball, I\'ll figure it out.' }, { at: 10.8, who: 'Bailey', text: 'Did you ever play? Like, for real?' }] },
    { area: 'golf', lights: 'sunset', sky: true, dur: 15, cam: { from: [-9.6, 1.35, -11.6], to: [-9.4, 1.35, -11.9], look: [-8.8, 1.1, -9.6] }, actors: chairs(Math.PI - .3, Math.PI + .3),
      lines: [{ at: .4, who: 'Alex', text: '...Yeah. I did. Senior year of high school I was a five-star. One of the best in the country.' }, { at: 5, who: 'Bailey', text: 'Wait. Seriously?' }, { at: 6.6, who: 'Alex', text: 'Every big program called. My phone didn\'t stop for a year. I could dunk from the dotted line.' }, { at: 11.2, who: 'Alex', text: 'We made the state championship. Packed gym. I was having the best game of my life.' }] },
    { area: 'golf', lights: 'sunset', sky: true, dur: 5.5, cam: { from: [-8.4, 1.25, -11.2], to: [-8.55, 1.22, -10.9], look: [-8.8, 1.15, -9.6] }, actors: chairs(Math.PI - .3, Math.PI + .5),
      lines: [{ at: .5, who: 'Alex', text: 'Let me tell you about that night.' }], fadeOut: 1.2 },
  ] };
  /* G03: back on the porch after the flashback. "And I got hurt." */
  const g03a = { area: 'golf', lights: 'sunset', sky: true, dur: 16, cam: { from: [-8.4, 1.25, -11.2], to: [-8.5, 1.24, -11], look: [-8.8, 1.15, -9.6] }, actors: chairs(Math.PI - .3, Math.PI + .5), black: true, reveal: .3,
    lines: [{ at: 1.2, who: 'Alex', text: 'And I got hurt.' }, { at: 4, who: 'Bailey', text: 'What happened?' }, { at: 5.4, who: 'Alex', text: 'Came down on a guy\'s foot. Tore my ACL, my MCL and my meniscus. All in one play.' }, { at: 10, who: 'Alex', text: '' }],
    setup: () => { const st = api.S.story?.flags?.alexHS; g03a.lines[3].text = st ? `I had ${st.pts} points and ${st.reb} rebounds at the half. Didn't matter. Never played another high school game.` : 'I was having the game of my life at the half. Didn\'t matter. Never played another high school game.'; } };
  S.G03 = { id: 'G03', shots: [ g03a,
    { area: 'golf', lights: 'sunset', sky: true, dur: 17, cam: { from: [-7.7, 1.35, -14.2], to: [-7.7, 1.3, -13.6], look: [-7.7, 1, -9.6] }, actors: chairs(Math.PI - .25, Math.PI + .35),
      lines: [{ at: .4, who: 'Alex', text: 'The offers went away one at a time. Nobody wants a guy who can\'t jump anymore.' }, { at: 5, who: 'Bailey', text: 'Man. I\'m sorry.' }, { at: 6.8, who: 'Alex', text: 'I wasn\'t the same after that. I got angry at everybody. Stopped going to rehab, stopped going to class, hung around people I shouldn\'t have.' }, { at: 13.4, who: 'Alex', text: 'It was a dark couple of years.' }] },
    { area: 'golf', lights: 'sunset', sky: true, dur: 20, cam: { from: [-9.6, 1.35, -11.6], to: [-9.3, 1.35, -11.9], look: [-7.7, 1.1, -9.6] }, actors: chairs(Math.PI - .3, Math.PI + .3),
      lines: [{ at: .4, who: 'Bailey', text: 'What turned it around?' }, { at: 2.2, who: 'Alex', text: 'My mom, mostly. She never gave up on me. And my old coach kept calling, even when I didn\'t pick up. One day I picked up.' }, { at: 8.6, who: 'Alex', text: 'I did the rehab. All of it. Got my grades back. Came here.' }, { at: 12.4, who: 'Alex', text: 'When I heard the team needed managers, I figured if I couldn\'t play, I could still be around it. Help guys the way people helped me.' }] },
    { area: 'golf', lights: 'sunset', sky: true, dur: 12, cam: { from: [-7.7, 2.05, -8.45], to: [-7.7, 2.25, -8.6], look: [-30, 1.4, -120], lookTo: [-40, 3, -200] }, actors: chairs(),
      lines: [{ at: .6, who: 'Bailey', text: 'You know you\'re the best one we\'ve got, right?' }, { at: 3.6, who: 'Alex', text: '(smiling) Don\'t tell JJ.' }, { at: 6, who: 'Alex', text: 'Come on. Loser buys at the grill. That\'s you.' }, { at: 9, who: 'Bailey', text: 'Yeah, yeah.' }], fadeOut: .9 },
  ] };
  return S;
}

/* ------------------------------------------------------------------ the runner */
export function createStory(api) {
  const SEQ = sequences(api);
  const st = () => api.S.story;
  const npc = (id) => api.npcs.find(n => n.def.id === id);
  let guide = null, carry = null, reb = null, barkT = 0;
  const bowl = () => api.areas.bowl, C = () => bowl().chores;

  function begin() { api.S.story = { m: 'M01', step: 'c01', count: 0, done: false, completed: [], flags: {} }; run(); }
  function resume() { if (!storyActive(api.S)) return; const s = st(); if (s.m === 'M03' && !missionOf(api.S).steps.some(x => x.id === s.step)) { s.step = 'rebound'; s.count = 0; } prepareWorld(); run(true); } // older saves: the cones step is gone
  function prepareWorld() {
    const s = st(), m = s.m, i = missionOf(api.S).steps.findIndex(x => x.id === s.step);
    // gear on the court matches the step you resumed at
    const ch = C();
    ch.racks.forEach((r, k) => { r.rotation.set(0, 0, 0); const placed = m === 'M03' && i > 2 && i <= 7; const [x, z] = placed ? ch.rackSpots[k] : ch.home[k]; r.position.set(x, 0, z); });
    ch.looseBalls.forEach(b => b.visible = false);
    ch.cones.forEach((c, k) => { const placed = false; /* the cones stay in the cage now */ const [x, z] = placed ? ch.coneSpots[k] : [ch.home[0][0] - .3 + k * .25, ch.home[0][1] + 1.5]; c.position.set(x, .21, z); });
    ch.rings.forEach(r => r.visible = false);
  }
  function step() { return stepOf(api.S); }
  function run(resumed = false) {
    const s = st(), sp = step();
    if (!sp) return nextMission();
    s.count = s.count || 0;
    api.save(true); api.updateHUD();
    if (sp.cine) return api.playCine(SEQ[sp.cine], () => { onCineEnd(sp.cine); advance(); });
    if (sp.pool) return api.startTutorial(() => advance());
    if (sp.bball) { return api.startBball({ onEnd: (res) => { st().flags.alexHS = res.stats; advance(); } }); }
    if (sp.golf) { if (!resumed) api.toast('New objective: ' + sp.text); return api.startGolf({ onEnd: () => advance() }); }
    // world objectives
    if (!resumed) api.toast('New objective: ' + sp.text);
    setupStep(sp);
  }
  function setupStep(sp) {
    const ch = C(); guide = null; reb = null;
    if (sp.guide) { const n = npc('tessa'); guide = { key: sp.guide, wp: 0, said: false }; }
    if (sp.id === 'meetTessa') placeNpc('tessa', -33.6, -8.2, -1.6);
    if (sp.id === 'okoye') placeNpc('tessa', 20, -104, -Math.PI / 2);
    if (sp.id === 'rae' || sp.id === 'room') placeNpc('tessa', 20, -147, -Math.PI / 2);
    if (sp.id === 'students' || sp.id === 'tourEnd') placeNpc('tessa', 17, -128, Math.PI);
    if (sp.chore === 'racks') ch.rackSpots.forEach((p, k) => { if (k >= st().count) ring(k, p); });
    if (sp.chore === 'cones') ch.coneSpots.forEach((p, k) => { if (k >= st().count) ring(3 + k, p); });
    if (sp.chore === 'loose') { const pts = [[-1.8, 5.4], [2.2, 5.9], [-2.6, 7.8], [1.1, 8.6], [3.4, 7.4], [-.4, 4.4]]; /* around the rack, south half of the court */ ch.looseBalls.forEach((b, i) => { b.visible = i >= st().count; b.position.set(pts[i][0], .12, ch.zc + pts[i][1]); }); }
    if (sp.chore === 'loose') st().timer = sp.timer;
    if (sp.chore === 'rebound') startRebound();
    if (sp.chore === 'shootout') startShootout();
    if (sp.chore === 'workout') startWorkout();
    if (sp.chore === 'return') { ch.racks.forEach((r, k) => { if (k < st().count) { const [x, z] = ch.home[k]; r.position.set(x, 0, z); } }); ring(0, ch.cage); }
  }
  function ring(i, [x, z]) { const r = C().rings[i]; r.position.set(x, .03, z); r.visible = true; }
  function placeNpc(id, x, z, yaw) { const n = npc(id); if (!n) return; n.x = x; n.z = z; n.yaw = yaw; n.walking = false; }
  function onCineEnd(id) {
    const ch = C();
    if (id === 'C04') { const r = ch.racks[0]; r.rotation.set(0, 0, 0); r.position.set(ch.rackSpots[0][0], 0, ch.rackSpots[0][1]); }
    if (id === 'C02' || id === 'G01') { const car = api.areas.sets.sets.road.car; car.position.set(560, 0, -1.8); }
    if (id === 'G01') api.teleport('golf', -6, 103, Math.PI);
    if (id === 'G03') api.teleport('golf', -6, -10, Math.PI);
  }
  function advance() {
    const s = st(), m = missionOf(api.S), i = m.steps.findIndex(x => x.id === s.step);
    C().rings.forEach(r => r.visible = false);
    s.count = 0;
    if (i + 1 < m.steps.length) { s.step = m.steps[i + 1].id; enterStep(); run(); return; }
    nextMission();
  }
  function enterStep() { // where the player stands when a step starts
    const s = st();
    if (s.m === 'M02' && s.step === 'meetTessa') api.teleport('outside', -35.4, -7.4, Math.PI * .6);
    if (s.m === 'M03' && s.step === 'racks') api.teleport('bowl', 14.4, C().zc + 10.4, 0);
    if (s.m === 'M04' && s.step === 'workout' && api.S.area !== 'weights') api.teleport('weights', 0, 16, Math.PI);
  }
  function nextMission() {
    const s = st(); s.completed = [...new Set([...(s.completed || []), s.m])];
    api.missionComplete(missionOf(api.S));
    const idx = MISSIONS.findIndex(x => x.id === s.m);
    if (idx + 1 < MISSIONS.length && !MISSIONS[idx + 1].senior) {
      s.m = MISSIONS[idx + 1].id; s.step = MISSIONS[idx + 1].steps[0].id; s.count = 0;
      if (s.m === 'M03') api.teleport('arena', 0, 9.6, Math.PI);
      run(); return;
    }
    const was = s.m; s.done = true; api.save(true);
    if (was === 'M03') api.startSenior(); else setTimeout(() => { if (!nextSeniorMission()) api.toast('Free roam: talk to anyone, or explore Stillwater'); }, 4200);
  }
  // senior year: start the next mission nobody has played yet (called once "First Day as Head Manager" is done)
  function nextSeniorMission() {
    const s = api.S.story; if (!s || !s.done) return false;
    const next = MISSIONS.find(m => m.senior && !(s.completed || []).includes(m.id)); if (!next) return false;
    Object.assign(s, { m: next.id, step: next.steps[0].id, count: 0, done: false, flags: s.flags || {} });
    api.showPlace(next.title, `${next.id} · ${next.act.toUpperCase()}`, 4200); run(); return true;
  }
  function count(n = 1) {
    const s = st(), sp = step(); s.count = (s.count || 0) + n; api.audio.sfx('select');
    if (s.count >= sp.count) { advance(); return true; }
    api.updateHUD(); api.save(true); return false;
  }

  /* objectives: text and where the marker points */
  function objective() {
    if (!storyActive(api.S)) return null;
    const sp = step(), s = st(); if (!sp) return null;
    let text = sp.text; if (sp.count) text += ` (${s.count || 0}/${sp.count})`;
    if (sp.timer && s.timer != null) text += ` · 0:${String(Math.max(0, Math.ceil(s.timer))).padStart(2, '0')}`;
    let target = null;
    if (sp.npc) target = { npc: sp.npc };
    if (sp.npcs) { const left = sp.npcs.find(id => !(s.flags.met || {})[id]); if (left) target = { npc: left }; }
    if (sp.spot) target = { area: sp.spot.area, x: sp.spot.x, z: sp.spot.z };
    const ch = C();
    if (sp.chore === 'racks') target = carry ? { area: 'bowl', x: ch.rackSpots[s.count][0], z: ch.rackSpots[s.count][1] } : { area: 'bowl', x: ch.home[s.count][0], z: ch.home[s.count][1] };
    if (sp.chore === 'cones') target = carry ? { area: 'bowl', x: ch.coneSpots[s.count][0], z: ch.coneSpots[s.count][1] } : { area: 'bowl', x: ch.cage[0], z: ch.cage[1] };
    if (sp.chore === 'loose') { const b = ch.looseBalls.find(b => b.visible); if (b) target = { area: 'bowl', x: b.position.x, z: b.position.z }; }
    if (sp.chore === 'rebound') target = reb?.land && reb.phase === 'flight' ? { area: 'bowl', x: reb.land[0], z: reb.land[1] } : reb?.jal ? { area: 'bowl', x: reb.jal.x, z: reb.jal.z } : null;
    if (sp.chore === 'shootout') target = api.hoops.holding() || shoot?.busy ? { area: 'bowl', x: -9, z: ch.zc } : { area: 'bowl', x: ch.racks[0].position.x, z: ch.racks[0].position.z };
    if (sp.chore === 'workout') { const n = WORK.find(w => !gym?.done[w.id]); target = gym?.lift ? null : n ? { area: 'weights', ...n.spot() } : null; }
    if (sp.chore === 'return') target = carry ? { area: 'bowl', x: ch.cage[0], z: ch.cage[1] } : { area: 'bowl', x: ch.rackSpots[s.count][0], z: ch.rackSpots[s.count][1] };
    return { mission: missionOf(api.S), step: sp, text, target };
  }

  /* things you can press E on */
  function focusItems() {
    if (!storyActive(api.S)) return [];
    const sp = step(), s = st(), out = [], ch = C();
    if (sp?.chore === 'workout' && api.S.area === 'weights') return workoutFocus();
    if (!sp?.chore || api.S.area !== 'bowl') return out;
    const W = (x, z) => ({ x: x + bowl().offset.x, z: z + bowl().offset.z });
    if (sp.chore === 'racks' && !carry) { const [x, z] = ch.home[s.count]; out.push({ ...W(x, z), range: 1.6, label: 'Grab a ball rack', act: () => pickRack(s.count) }); }
    if (sp.chore === 'racks' && carry) { const [x, z] = ch.rackSpots[s.count]; out.push({ ...W(x, z), range: 1.6, label: 'Set the rack down here', act: () => dropRack(s.count, ch.rackSpots[s.count]) }); }
    if (sp.chore === 'cones' && !carry) out.push({ ...W(ch.cage[0], ch.cage[1]), range: 2.2, label: 'Grab the cones', act: () => { carry = { kind: 'cones' }; api.carry(true); api.audio.sfx('select'); api.updateHUD(); } });
    if (sp.chore === 'loose') for (const b of ch.looseBalls) if (b.visible) out.push({ ...W(b.position.x, b.position.z), range: 1.3, label: 'Pick up the ball', act: () => { b.visible = false; count(); } });
    if (sp.chore === 'return' && !carry) { const [x, z] = ch.rackSpots[s.count]; out.push({ ...W(x, z), range: 1.6, label: 'Grab the ball rack', act: () => pickRack(s.count) }); }
    if (sp.chore === 'return' && carry) out.push({ ...W(ch.cage[0], ch.cage[1]), range: 2.4, label: 'Put the rack back in the cage', act: () => { const k = carry.k; dropRack(k, ch.home[k]); } });
    return out;
  }
  function pickRack(k) { carry = { kind: 'rack', k }; api.carry(true); api.audio.sfx('select'); api.updateHUD(); }
  function dropRack(k, [x, z]) {
    const r = C().racks[k]; r.position.set(x, 0, z); r.rotation.set(0, 0, 0); carry = null; api.carry(false);
    if (step().chore === 'racks') { advance(); return; } // the rack tips over (C04)
    count();
  }

  /* rebounding for Jalen Montonati: he moves around the arc, shoots for real, you get under it before it hits the floor */
  const JAL_SPOTS = [[-6.4, 0], [-7.2, 3.6], [-7.2, -3.6], [-9.8, 5.9], [-9.8, -5.9], [-4.9, 1.6], [-5.6, -2.2], [-10.2, 2.4]];
  const REB_MISS = ['frontRim', 'flat', 'backRim', 'glassLong', 'leftRim', 'rightRim', 'inOut', 'glassSide', 'airShort'];
  const REB_MAKE = ['swish', 'backIn', 'frontRoll', 'sideIn', 'bank'];
  const JAL_CATCH = ['Good. Again.', 'Keep \'em coming.', 'That\'s what I\'m talking about.', 'Chest pass, right here.', 'Faster!', 'Nice hands, manager.', 'One more.', 'There it is.'];
  const JAL_MISS = ['My bad, that one\'s on me.', 'Ugh. Front rim.', 'Get that, get that!', 'Long! Long!'];
  let streak = 0;
  function makeJalen(A) { const p = makePerson(JALEN); A.group.add(p.root); return p; }
  function startRebound() {
    const A = bowl(), zc = C().zc; reb = { t: 1.4, land: null, phase: 'walk' };
    const p = makeJalen(A); reb.jal = { p, x: -7, z: zc + 1.6, to: null }; p.root.position.set(reb.jal.x, 0, reb.jal.z); p.root.rotation.y = -Math.PI / 2;
    reb.ball = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), new THREE.MeshStandardMaterial({ color: '#d0652b', roughness: .8 })); reb.ball.castShadow = true; A.group.add(reb.ball); reb.ball.visible = false;
    reb.ringMesh = new THREE.Mesh(new THREE.RingGeometry(.55, .7, 32), new THREE.MeshBasicMaterial({ color: '#52C88C', transparent: true, opacity: .8 })); reb.ringMesh.rotation.x = -Math.PI / 2; reb.ringMesh.position.y = .03; reb.ringMesh.visible = false; A.group.add(reb.ringMesh);
    reb.jal.to = JAL_SPOTS[0]; streak = 0;
    api.subtitle('Jalen', 'You\'re the new manager? Cool. I need two hundred makes before practice. Don\'t let it touch the floor.', 4200);
  }
  function stopRebound() { if (!reb) return; reb.jal?.p.root.parent?.remove(reb.jal.p.root); reb.ball.parent?.remove(reb.ball); reb.ringMesh.parent?.remove(reb.ringMesh); if (reb.phys) api.hoops.remove(reb.phys); reb = null; }
  // walk Jalen toward a spot; true when he's there
  function walkJal(j, to, dt, speed = 3.2) {
    const zc = C().zc, tx = to[0], tz = zc + to[1], dx = tx - j.x, dz = tz - j.z, d = Math.hypot(dx, dz);
    if (d < .1) { j.p.speed = 0; return true; }
    const s = Math.min(d, speed * dt); j.x += dx / d * s; j.z += dz / d * s; j.p.speed = speed; j.p.root.rotation.y = Math.atan2(dx, dz); j.p.root.position.set(j.x, 0, j.z); return false;
  }
  function faceHoop(j) { const [hx, , hz] = C().hoop; j.p.root.rotation.y = Math.atan2(hx - j.x, hz - j.z); }
  function updateRebound(dt) {
    if (!reb || api.S.area !== 'bowl') return;
    const P = api.player.pos, o = bowl().offset, H = api.hoops.hoopsIn('bowl').find(h => h.rim.x - o.x < 0), j = reb.jal;
    j.p.update(dt); reb.t -= dt;
    if (reb.phase === 'walk') { if (walkJal(j, j.to, dt) && reb.t <= 0) { faceHoop(j); j.p.pose = 'shootSet'; reb.phase = 'windup'; reb.t = .45; reb.ball.visible = true; } }
    if (reb.phase === 'windup') { reb.ball.position.set(j.x + Math.sin(j.p.root.rotation.y) * .2, 2.25, j.z + Math.cos(j.p.root.rotation.y) * .2); if (reb.t <= 0) {
      const make = Math.random() < .5; j.p.pose = 'shoot'; reb.ball.visible = false;
      const list = make ? REB_MAKE : REB_MISS, style = list[Math.floor(Math.random() * list.length)];
      reb.phys = api.hoops.launch({ area: 'bowl', from: new THREE.Vector3(reb.ball.position.x + o.x, 2.4, reb.ball.position.z + o.z), hoop: H, plan: make ? 'make' : 'miss', style, tag: 'reb' });
      const pr = api.hoops.predict(reb.phys, 1.3);
      reb.land = [pr.p.x - o.x, pr.p.z - o.z]; reb.ringMesh.position.set(reb.land[0], .03, reb.land[1]); reb.ringMesh.visible = true; api.updateHUD();
      reb.phase = 'flight'; reb.t = 6; reb.make = make; } }
    if (reb.phase === 'flight') {
      const b = reb.phys; if (b.age > .5 && j.p.pose) j.p.pose = null;
      if (b.age > 1 && !reb.said && !reb.make) { reb.said = true; if (Math.random() < .4) api.subtitle('Jalen', JAL_MISS[Math.floor(Math.random() * JAL_MISS.length)], 1600); }
      const falling = b.v.y < 0 && b.age > .5 && b.p.y < 2.1 && (b.rimHit || b.board || b.made || b.p.y < 1.9);
      if (falling && Math.hypot(P.x - b.p.x, P.z - b.p.z) < 1.5) { // got it
        streak++; const who = Math.random() < .7 ? 'Jalen' : Math.random() < .5 ? 'Luke' : 'JJ';
        api.subtitle(who, who === 'Jalen' ? JAL_CATCH[Math.floor(Math.random() * JAL_CATCH.length)] : ['Good hands.', 'Outlet, outlet!', 'Don\'t let it bounce twice.'][Math.floor(Math.random() * 3)], 1700);
        if (streak >= 3) api.toast(`Catch streak: ${streak}`, 1400);
        reb.passFrom = [b.p.x - o.x, b.p.y, b.p.z - o.z]; api.hoops.remove(b); reb.phys = null; reb.ringMesh.visible = false; reb.said = false;
        reb.ball.visible = true; reb.phase = 'pass'; reb.t = .7; if (count()) return;
      } else if (b.floorHits > 0 || reb.t <= 0) { streak = 0; api.toast('It hit the floor. Get under the green ring.', 1800); reb.ringMesh.visible = false; reb.phase = 'roll'; reb.t = 1.6; reb.said = false; }
    }
    if (reb.phase === 'pass') { const t = 1 - reb.t / .7; reb.ball.position.set(reb.passFrom[0] + (j.x - reb.passFrom[0]) * t, reb.passFrom[1] + (1.3 - reb.passFrom[1]) * t + .6 * 4 * t * (1 - t), reb.passFrom[2] + (j.z - reb.passFrom[2]) * t);
      if (reb.t <= 0) { reb.ball.visible = false; nextSpot(); } }
    if (reb.phase === 'roll' && reb.t <= 0) { if (reb.phys) api.hoops.remove(reb.phys); reb.phys = null; nextSpot(); }
  }
  function nextSpot() { let k; do { k = Math.floor(Math.random() * JAL_SPOTS.length); } while (JAL_SPOTS[k] === reb.jal.to); reb.jal.to = JAL_SPOTS[k]; reb.phase = 'walk'; reb.t = .3 + Math.random() * .5; api.updateHUD(); }

  /* the shootout: take a ball off the rack, Jalen rebounds and passes it back. Hit three. */
  let shoot = null;
  function startShootout() {
    const A = bowl(), zc = C().zc; const p = makeJalen(A); shoot = { jal: { p, x: -11.2, z: zc + 1.4 }, ball: null, busy: false, t: 0 };
    p.root.position.set(shoot.jal.x, 0, shoot.jal.z); faceShooter();
    shoot.ball = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), new THREE.MeshStandardMaterial({ color: '#d0652b', roughness: .8 })); shoot.ball.visible = false; A.group.add(shoot.ball);
    api.subtitle('Jalen', 'Alright, manager. Your turn. Grab a ball off the rack, I\'ll rebound for you.', 4000);
  }
  function stopShootout() { if (!shoot) return; shoot.jal.p.root.parent?.remove(shoot.jal.p.root); shoot.ball.parent?.remove(shoot.ball); shoot = null; }
  function faceShooter() { const j = shoot.jal, o = bowl().offset, P = api.player.pos; j.p.root.rotation.y = Math.atan2(P.x - o.x - j.x, P.z - o.z - j.z); }
  function onMake(b) {
    if (!shoot || !b.mine || api.S.area !== 'bowl') return;
    api.subtitle('Jalen', ['Cash.', 'Okay, shooter!', 'Wet.', 'Again, again.', 'Manager\'s got range!'][Math.floor(Math.random() * 5)], 1600);
    if (count()) { api.hoops.clearArea('bowl'); api.subtitle('Jalen', 'Not bad! Alright, help Luke put it all away. Same time tomorrow?', 3600); }
  }
  function updateShootout(dt) {
    if (!shoot || api.S.area !== 'bowl') return;
    const j = shoot.jal, o = bowl().offset, zc = C().zc; j.p.update(dt);
    // a shot you just took: Jalen runs to where it will come down and rebounds it
    if (!shoot.busy && !shoot.phase) {
      const b = api.hoops.balls.find(b => b.area === 'bowl' && b.mine && !b.tag && b.age > .1);
      if (b) { shoot.target = b; shoot.busy = true; shoot.t = 0; const pr = api.hoops.predict(b, 1.3); shoot.land = [pr.p.x - o.x, pr.p.z - o.z]; }
    }
    if (shoot.busy && shoot.target) {
      const b = shoot.target; shoot.t += dt;
      if (!api.hoops.balls.includes(b)) { shoot.busy = false; shoot.target = null; return; } // you grabbed it yourself
      const bx = b.p.x - o.x, bz = b.p.z - o.z, falling = b.v.y < 0 && b.age > .5;
      const settled = b.floorHits > 0 || b.rest || b.v.lengthSq() < .2 || b.age > 4;
      // run to the landing spot while it's in the air, then to the ball itself
      const goal = settled || !shoot.land ? [bx, bz] : shoot.land;
      const out = b.p.y > 1.6 && settled; // stuck somewhere he can't reach (the seats, a chair): he just goes and gets it
      walkJal(j, [goal[0], goal[1] - zc], dt, 5.2);
      if (!falling) { const P = api.player.pos; j.p.root.rotation.y = Math.atan2(bx - j.x, bz - j.z); }
      const near = Math.hypot(bx - j.x, bz - j.z);
      const caught = (falling && b.p.y < 2.3 && near < .9) || (settled && near < .7) || (out && near < 1.6) || shoot.t > 7;
      if (caught) {
        if (falling && !settled) { j.p.pose = 'raise'; api.subtitle('Jalen', ['Got it.', 'Board!', 'Mine.', 'I got you.'][Math.floor(Math.random() * 4)], 900); }
        shoot.src = b.src; b.src = null; api.hoops.remove(b); shoot.target = null; shoot.land = null; shoot.t = .35;
        shoot.ball.visible = true; shoot.ball.position.set(j.x, 1.4, j.z); faceShooter(); shoot.phase = 'aim';
      }
    }
    if (shoot.phase === 'aim') { shoot.t -= dt; shoot.ball.position.set(j.x + Math.sin(j.p.root.rotation.y) * .3, 1.3, j.z + Math.cos(j.p.root.rotation.y) * .3);
      if (shoot.t <= 0) { j.p.pose = null; shoot.phase = 'pass'; shoot.t = .6; shoot.from = [shoot.ball.position.x, 1.3, shoot.ball.position.z]; api.subtitle('Jalen', ['Here.', 'Go again.', 'Shoot it.', 'Catch.'][Math.floor(Math.random() * 4)], 1000); } }
    if (shoot.phase === 'pass') { shoot.t -= dt; const P = api.player.pos, t = 1 - Math.max(0, shoot.t) / .6, to = [P.x - o.x, P.y + 1.15, P.z - o.z];
      shoot.ball.position.set(shoot.from[0] + (to[0] - shoot.from[0]) * t, shoot.from[1] + (to[1] - shoot.from[1]) * t + .5 * 4 * t * (1 - t), shoot.from[2] + (to[2] - shoot.from[2]) * t);
      if (shoot.t <= 0) { shoot.ball.visible = false; shoot.phase = null; shoot.busy = false; if (!api.hoops.holding()) api.hoops.give(shoot.src); else if (shoot.src) shoot.src.visible = true; shoot.src = null; } }
    // between shots: back under the hoop, facing you
    if (!shoot.busy && !shoot.phase) { walkJal(j, [-11.2, 1.4], dt, 2.4); if (j.p.speed === 0) faceShooter(); }
  }
  function looseRetry() {
    const s = st(), ch = C(); s.count = 0; s.timer = step().timer;
    api.subtitle('Luke', 'Coach is walking in! ...Okay, false alarm. Put them back out and try that again. Faster.', 3600);
    const pts = [[-1.8, 5.4], [2.2, 5.9], [-2.6, 7.8], [1.1, 8.6], [3.4, 7.4], [-.4, 4.4]]; /* around the rack, south half of the court */ ch.looseBalls.forEach((b, i) => { b.visible = true; b.position.set(pts[i][0], .12, ch.zc + pts[i][1]); });
    api.updateHUD();
  }

  /* M04: the weight room. Three stations with Jaxon; time each rep in the green. */
  const WORK = [
    { id: 'squat', name: 'Back squat', spot: () => ({ x: -8.5, z: 7.4 }), stand: [-9.3, 7.4, Math.PI / 2], out: [-8.2, 7.4], jax: [-10.1, 7.4, Math.PI / 2], label: 'Squat at the rack with Jaxon',
      start: 'Bar on your back, chest up. I\'m right behind you.', done: 'There it is! Legs for days.' },
    { id: 'bench', name: 'Bench press', spot: () => ({ x: .75, z: 6.6 }), stand: [.75, 6.6, 0], out: [.9, 7.4], jax: [0, 4.95, 0], label: 'Bench press, Jaxon spots',
      start: 'I got you. Five clean reps. It\'s all you.', done: 'Look at the head manager go!' },
    { id: 'curl', name: 'Dumbbell curls', spot: () => ({ x: 10.1, z: 7.5 }), stand: [10.1, 7.5, Math.PI / 2], out: [9.9, 7.5], jax: [10.1, 5.9, Math.PI / 2], label: 'Dumbbell curls next to Jaxon',
      start: 'Curls for the head manager. Five, and don\'t swing it.', done: 'Okay, okay. Somebody\'s been sneaking in here.' },
  ];
  const GYM_GOOD = ['Up!', 'Drive!', 'Good rep.', 'That\'s it!', 'All you!', 'Easy money.', 'Smooth.'];
  const GYM_MISS = ['Breathe. Reset.', 'Stay tight.', 'Don\'t rush it.', 'Slow down. Find it.'];
  let gym = null;
  const W = () => api.areas.weights;
  function dumbbell() { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#141517', roughness: .5 }); for (const e of [-1, 1]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, .08, 12), m); h.rotation.z = Math.PI / 2; h.position.x = e * .08; g.add(h); } const bar = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .14, 8), new THREE.MeshStandardMaterial({ color: '#9aa3a8', metalness: .8, roughness: .3 })); bar.rotation.z = Math.PI / 2; g.add(bar); g.position.set(0, -.29, .02); return g; }
  function startWorkout() {
    const A = W(), s = st(); s.flags.gymDone = s.flags.gymDone || {};
    const p = makePerson(JAXON); A.group.add(p.root);
    gym = { jax: { p, x: 2.4, z: 8.6, yaw: -2.4, to: null }, done: s.flags.gymDone, lift: null, t: 0, dbs: [] };
    for (const el of [p.p.elL, p.p.elR]) { const d = dumbbell(); el.add(d); gym.dbs.push(d); }
    p.root.position.set(2.4, 0, 8.6); p.root.rotation.y = -2.4;
    // the rep meter
    const el = document.createElement('div'); el.id = 'liftMeter';
    el.style.cssText = 'position:fixed;right:9vw;top:50%;transform:translateY(-50%);width:34px;height:260px;border-radius:17px;background:rgba(14,17,20,.78);border:2px solid rgba(242,240,231,.35);display:none;z-index:30;pointer-events:none';
    el.innerHTML = '<i style="position:absolute;left:3px;right:3px;border-radius:12px;background:#52C88C;box-shadow:0 0 14px #52C88C"></i><b style="position:absolute;left:-7px;right:-7px;height:6px;border-radius:3px;background:#F2F0E7;box-shadow:0 0 8px #fff"></b><span style="position:absolute;top:100%;left:50%;transform:translateX(-50%);margin-top:10px;white-space:nowrap;font:700 15px Oswald,sans-serif;letter-spacing:.06em;color:#F2F0E7;text-shadow:0 2px 6px #000"></span>';
    document.body.append(el); gym.meter = el;
    if (api.S.area === 'weights') api.subtitle('Jaxon', 'Pick a station. Squat rack, bench, or the dumbbells. Or we can just sit and talk, whatever.', 4200);
  }
  function stopWorkout() { if (!gym) return; if (gym.lift) endLift(false); gym.jax.p.root.parent?.remove(gym.jax.p.root); gym.meter.remove(); gym = null; }
  const lifting = () => !!gym?.lift;
  function workoutFocus() {
    if (!gym) return [];
    const o = W().offset;
    if (gym.lift) { const L = gym.lift; return [{ x: api.player.pos.x, z: api.player.pos.z, range: 9, label: `Press in the green · ${L.w.name} ${L.reps}/${L.need}`, act: liftPress }]; }
    const out = [];
    for (const w of WORK) if (!gym.done[w.id]) { const p = w.spot(); out.push({ x: p.x + o.x, z: p.z + o.z, range: 1.5, label: w.label, act: () => beginLift(w) }); }
    out.push({ x: gym.jax.x + o.x, z: gym.jax.z + o.z, range: 2.2, label: Object.keys(gym.done).length ? 'Tell Jaxon you\'re done lifting' : 'Tell Jaxon you\'d rather just talk', act: () => { api.subtitle('Jaxon', Object.keys(gym.done).length ? 'Good work. Sit down a sec.' : 'Ha. Fair. Sit down, I need a break anyway.', 2600); advance(); } });
    return out;
  }
  function beginLift(w) {
    const o = W().offset, P = api.player, per = P.person, [sx, sz, yaw] = w.stand;
    gym.lift = { w, reps: 0, need: 5, phase: Math.random() * 3, speed: 2.6, zc: .8, zw: .2, anim: -1, cool: 0, d: 0 };
    P.pos.set(o.x + sx, 0, o.z + sz); P.yaw = yaw; per.root.position.copy(P.pos); per.root.rotation.set(0, yaw, 0); per.speed = 0; per.carry = false; per.air = false;
    if (w.id === 'squat') per.pose = 'squat';
    if (w.id === 'curl') { per.pose = 'curl'; gym.lift.dbs = [dumbbell(), dumbbell()]; per.p.elL.add(gym.lift.dbs[0]); per.p.elR.add(gym.lift.dbs[1]); }
    if (w.id === 'bench') { per.pose = 'bench'; per.root.position.set(o.x, .61, o.z + 7.07); per.root.rotation.set(-Math.PI / 2, 0, 0); }
    gym.jax.to = w.jax; gym.meter.style.display = 'block';
    api.subtitle('Jaxon', w.start, 3000); api.audio.sfx('select'); api.updateHUD();
  }
  function liftPress() {
    const L = gym?.lift; if (!L || L.anim >= 0 || L.cool > 0 || L.reps >= L.need) return;
    const m = .5 - .5 * Math.cos(L.phase);
    if (Math.abs(m - L.zc) <= L.zw / 2) { L.reps++; L.anim = 0; L.speed *= 1.09; L.zw = Math.max(.11, L.zw * .92); api.audio.sfx('select'); if (L.reps < L.need && Math.random() < .7) api.subtitle('Jaxon', GYM_GOOD[Math.floor(Math.random() * GYM_GOOD.length)], 1100); }
    else { L.cool = .7; api.audio.sfx('ui'); api.subtitle('Jaxon', GYM_MISS[Math.floor(Math.random() * GYM_MISS.length)], 1300); gym.meter.animate([{ transform: 'translateY(-50%) translateX(-5px)' }, { transform: 'translateY(-50%) translateX(5px)' }, { transform: 'translateY(-50%)' }], { duration: 220 }); }
    api.updateHUD();
  }
  function endLift(finished) {
    const L = gym.lift, w = L.w, o = W().offset, P = api.player, per = P.person;
    per.pose = null; per.rep = 0; per.root.rotation.set(0, P.yaw, 0); (L.dbs || []).forEach(d => d.parent?.remove(d));
    const [ox, oz] = w.out; P.pos.set(o.x + ox, 0, o.z + oz); per.root.position.copy(P.pos);
    const A = W(); if (w.id === 'squat') { const r = A.racks[1]; r.bar.position.set(r.x + .66, 1.44, r.z); } if (w.id === 'bench') { const b = A.benches[1]; b.bar.position.set(b.x, 1.16, 5.54); }
    gym.lift = null; gym.meter.style.display = 'none'; gym.jax.to = [2.4, 8.6, -2.4];
    if (finished) { gym.done[w.id] = true; api.subtitle('Jaxon', w.done, 2600); count(); }
  }
  function walkTo(j, to, dt, speed = 2.8) {
    const dx = to[0] - j.x, dz = to[1] - j.z, d = Math.hypot(dx, dz);
    if (d < .08) { j.p.speed = 0; j.yaw += (to[2] - j.yaw) * Math.min(1, dt * 6); return true; }
    const k = Math.min(d, speed * dt); j.x += dx / d * k; j.z += dz / d * k; j.yaw = Math.atan2(dx, dz); j.p.speed = speed; return false;
  }
  function updateWorkout(dt) {
    if (!gym) return;
    const j = gym.jax; gym.t += dt;
    const there = j.to ? walkTo(j, j.to, dt) : true;
    const L = gym.lift;
    // Jaxon: curls while he waits, spots while you lift
    const curling = there && (!L || L.w.id === 'curl');
    gym.dbs.forEach(d => d.visible = curling || !there);
    j.p.pose = !there ? null : L && L.w.id !== 'curl' ? 'spot' : 'curl';
    if (curling) { const c = (gym.t * .7) % 2; j.p.rep = Math.max(0, Math.sin(Math.min(1, c) * Math.PI)); j.p.rep2 = Math.max(0, Math.sin(Math.min(1, Math.max(0, c - 1)) * Math.PI)); }
    j.p.root.position.set(j.x, 0, j.z); j.p.root.rotation.y = j.yaw; j.p.update(dt);
    if (!L || api.S.area !== 'weights') return;
    // the meter
    L.phase += dt * L.speed; L.cool = Math.max(0, L.cool - dt);
    const m = .5 - .5 * Math.cos(L.phase), zone = gym.meter.children[0], mk = gym.meter.children[1];
    zone.style.bottom = (L.zc - L.zw / 2) * 100 + '%'; zone.style.height = L.zw * 100 + '%'; mk.style.bottom = `calc(${m * 100}% - 3px)`;
    gym.meter.children[2].textContent = `${L.w.name.toUpperCase()}  ${L.reps}/${L.need}`;
    zone.style.opacity = L.cool > 0 ? .35 : 1;
    // the rep itself
    if (L.anim >= 0) { L.anim += dt / .9; if (L.anim >= 1) { L.anim = -1; if (L.reps >= L.need) { endLift(true); return; } } }
    const d = L.anim >= 0 ? Math.sin(L.anim * Math.PI) : 0, per = api.player.person, A = W();
    per.rep = d; per.rep2 = d;
    if (L.w.id === 'squat') { const r = A.racks[1]; r.bar.position.set(-9.5 + .12 * d, 1.5 - .37 * d, 7.4); }
    if (L.w.id === 'bench') { const b = A.benches[1]; b.bar.position.set(0, 1.19 - .33 * d, 5.64); }
  }

  /* per-frame logic */
  function update(dt) {
    if (gym?.meter) gym.meter.style.display = gym.lift && api.mode() === 'play' ? 'block' : 'none';
    if (!storyActive(api.S) || api.mode() !== 'play') return;
    const sp = step(); if (!sp) return;
    const P = api.player.pos;
    // carried gear sits in front of Bailey
    if (carry && api.S.area === 'bowl') {
      const o = bowl().offset, fx = Math.sin(api.player.yaw), fz = Math.cos(api.player.yaw);
      if (carry.kind === 'rack') { const r = C().racks[carry.k]; r.position.set(P.x - o.x + fx * .75, 0, P.z - o.z + fz * .75); r.rotation.y = api.player.yaw; }
      if (carry.kind === 'cones') { const ch = C(), s = st(); ch.cones.forEach((c, i) => { if (i >= s.count) c.position.set(P.x - o.x + fx * .45, 1.05 + (i - s.count) * .06, P.z - o.z + fz * .45); });
        const [x, z] = ch.coneSpots[s.count] || []; if (x != null && Math.hypot(P.x - o.x - x, P.z - o.z - z) < 1.1) { ch.cones[s.count].position.set(x, .21, z); ch.rings[3 + s.count].visible = false; if (count()) { carry = null; api.carry(false); } } }
    }
    // Tessa leads the tour, waiting when you fall behind
    if (guide && api.S.area === 'outside') {
      const n = npc('tessa'), T = TOUR[guide.key], dx = P.x - n.x, dz = P.z - n.z, far = Math.hypot(dx, dz) > 8;
      if (guide.wp < T.path.length && !far) {
        const [tx, tz] = T.path[guide.wp], ex = tx - n.x, ez = tz - n.z, d = Math.hypot(ex, ez);
        const sp = 3.6; // a brisk tour-guide pace, about your jog
        if (d < .2) guide.wp++; else { n.x += ex / d * Math.min(d, sp * dt); n.z += ez / d * Math.min(d, sp * dt); n.yaw = Math.atan2(ex, ez); n.walking = true; }
        guide.chatT = (guide.chatT ?? 2) - dt; if (T.chat && guide.chatT < 0 && (guide.chatI || 0) < T.chat.length) { const [w, t] = T.chat[guide.chatI = (guide.chatI || 0)]; api.subtitle(w, t, 3800); guide.chatI++; guide.chatT = 9; }
      } else n.walking = false;
      if (far && (barkT -= dt) < 0) { barkT = 7; api.subtitle('Tessa', 'This way! Keep up, freshman.', 2400); }
      if (guide.wp >= T.path.length && !guide.said && Math.hypot(dx, dz) < 6) { guide.said = true; n.walking = false; sayLines(T.say, () => advance()); }
    }
    if (sp.spot && api.S.area === sp.spot.area) { const o = api.areas[sp.spot.area].offset; if (Math.hypot(P.x - o.x - sp.spot.x, P.z - o.z - sp.spot.z) < sp.spot.r) { const [w, t] = sp.arrive || ['Bailey', 'Room 214. Home, I guess.']; api.subtitle(w, t, 3200); advance(); } }
    const cur = step(); // a count() above may have moved the story on this frame
    if (cur?.chore === 'loose') { const s = st(); s.timer = (s.timer ?? cur.timer) - dt; if (s.timer <= 0) looseRetry(); else if (Math.ceil(s.timer) !== Math.ceil(s.timer + dt)) api.updateHUD(); }
    if (cur?.chore === 'rebound') updateRebound(dt); else if (reb) stopRebound();
    if (cur?.chore === 'shootout') updateShootout(dt); else if (shoot) stopShootout();
    if (cur?.chore === 'workout') updateWorkout(dt); else if (gym) stopWorkout();
  }
  function sayLines(lines, done) { let t = 0; lines.forEach(([who, text], i) => { setTimeout(() => api.subtitle(who, text, 3400), t); t += 3600; }); setTimeout(done, t); }

  /* dialogue for the story characters, by step */
  function talk(id) {
    if (!storyActive(api.S)) return null;
    const s = st(), sp = step(), met = (s.flags.met = s.flags.met || {});
    const done = (fn) => () => { fn?.(); };
    if (id === 'tessa') {
      if (sp.id === 'meetTessa') return { text: 'Ready? It\'s a short walk. Arena first, then the library, then your dorm, then people.', options: [{ label: 'Let\'s go.', run: () => advance() }, { label: 'What\'s your major?', next: () => ({ text: 'Communications. I like talking, if you couldn\'t tell. Ready?', options: [{ label: 'Ready.', run: () => advance() }] }) }] };
      if (sp.id === 'tourEnd') return { text: 'That\'s the tour! Classes, library, dorm, people. You\'ve got the important stuff. Welcome to Stillwater, Bailey.', options: [{ label: 'Thanks, Tessa.', run: () => advance() }, { label: 'Any advice?', next: () => ({ text: 'Say yes to things. Clubs, games, whatever. You never know which one turns into your thing.', options: [{ label: 'I\'ll try.', run: () => advance() }] }) }] };
      if (sp.guide) return { text: 'Stay with me, it\'s right up here.', options: [{ label: 'Okay.' }] };
      if (sp.id === 'students') return { text: 'Go on, say hi. Lena, Omar and Grace are all freshmen too.', options: [{ label: 'Okay, okay.' }] };
      return { text: 'Go on in, I\'ll be right here.', options: [{ label: 'Be right back.' }] };
    }
    if (id === 'okoye') {
      if (sp.id === 'okoye') return { text: 'A freshman! Welcome to Edmon Low. Reading rooms are this way, the stacks are behind them, and the study rooms fill up fast in December.', options: [
        { label: 'Can I get a library card?', run: () => { api.giveItem('libcard'); advance(); }, next: () => ({ text: 'Already done. Here you go. Bring it back in four years with a lot of stamps on it.', options: [{ label: 'Thank you.' }] }) },
        { label: 'Where do people study?', run: () => { api.giveItem('libcard'); advance(); }, next: () => ({ text: 'Second floor is quiet. Third floor is silent. Here, take your card, you\'ll need it for the study rooms.', options: [{ label: 'Thanks, Ms. Okoye.' }] }) }] };
      return { text: 'Quiet voices in the reading room, please. And good luck this semester.', options: [{ label: 'Thanks.' }] };
    }
    if (id === 'rae') {
      if (sp.id === 'rae') return { text: 'Hi! You must be Bailey. I\'m Rae, your RA. You\'re in 214. Down the hall, on the right.', options: [
        { label: 'Thanks, Rae.', run: () => advance() }, { label: 'What does an RA do?', next: () => ({ text: 'Keep the floor safe, plan events, and help when stuff goes sideways. My door\'s always open. Room 214, on the right.', options: [{ label: 'Got it.', run: () => advance() }] }) }] };
      return { text: 'Floor meeting is Sunday at eight. There will be pizza.', options: [{ label: 'I\'ll be there.' }] };
    }
    const STU = {
      lena: ['Hi! Lena. Engineering. I already got lost twice today.', 'Bailey. Undecided.', 'Honestly? Same energy. See you around.'],
      omar: ['Omar. I\'m going to every single basketball game this year. Every one.', 'I could get behind that.', 'Student section, front row. Come find me.'],
      grace: ['Grace. Ag business. My family has a farm outside Enid.', 'That\'s cool. I don\'t really know what I want to do yet.', 'That\'s what freshman year is for, right?'],
    };
    if (STU[id]) {
      const [a, b, c] = STU[id];
      if (sp.id === 'students' && !met[id]) return { text: a, options: [{ label: b, run: () => { met[id] = true; count(); }, next: () => ({ text: c, options: [{ label: 'See you around.' }] }) }] };
      return { text: c, options: [{ label: 'See you.' }] };
    }
    if (id === 'luke' && api.S.story.m === 'M03') {
      if (sp.id === 'meetJJ') return { text: 'You two must be the new managers. I\'m Luke. Head manager.', options: [{ label: 'That\'s us.', run: () => advance() }, { label: 'What\'s the job like?', next: () => ({ text: 'Long days. Early shootarounds, late shots, road trips. You\'ll love it or you\'ll quit by October. Ready?', options: [{ label: 'Ready.', run: () => advance() }] }) }] };
      if (sp.chore === 'rebound') return { text: 'Stay under the rim. Watch where the ball\'s going, not where it\'s been.', options: [{ label: 'On it.' }] };
      if (sp.chore === 'shootout') return { text: 'Go on, shoot. Jalen rebounds for everybody. He likes it.', options: [{ label: 'Okay.' }] };
      return { text: 'Rack out, loose balls up, rebound for Jalen, then everything goes back where it lives.', options: [{ label: 'Got it.' }] };
    }
    if (id === 'jj' && api.S.story.m === 'M03') {
      if (sp.id === 'meetJJ') return { text: 'Luke\'s the head manager. Go say hi, he\'s right there.', options: [{ label: 'Okay.' }] };
      if (sp.chore === 'rebound') return { text: 'Outlet it to the shooter\'s hands. Chest high. They\'ll love you for it.', options: [{ label: 'Got it.' }] };
      return { text: 'Luke runs the checklist. I just make sure nobody forgets the towels.', options: [{ label: 'Ha. Okay.' }] };
    }
    if (id === 'jaxon' && api.S.story.m === 'M04' && sp.id === 'findJaxon') return { text: 'Bailey! Head manager. You finally coming to lift with me, or what?', options: [
      { label: 'Let\'s go. Lead the way.', run: () => advance(), next: () => ({ text: 'Weight room, Level 1, east side of the concourse. I\'ll meet you in there. Don\'t get lost.', options: [{ label: 'See you there.' }] }) },
      { label: 'You really lift every day?', next: () => ({ text: 'Five-thirty, every morning, four years. Nobody makes me. That\'s kind of the point. Come on.', options: [{ label: 'Alright, alright.', run: () => advance() }] }) }] };
    if (id === 'pat' && api.S.story.m === 'GOLF' && sp.id === 'checkin') return { text: 'You must be Bailey. Alex already paid for both of you, and said you\'d probably beat him. Carts are out back, but it\'s a nice day to walk. First tee is right off the porch.', options: [
      { label: 'Thanks, Pat.', run: () => advance() }, { label: 'Any tips?', next: () => ({ text: 'Number three is six-ten, so don\'t be a hero. Eight is all carry over the water. And the greens are quicker than they look.', options: [{ label: 'Got it. Thanks.', run: () => advance() }] }) }] };
    if (id === 'alexg' && api.S.story.m === 'GOLF') return { text: 'Go check in with Pat. I\'m stretching. This is part of my routine. Golf is mostly stretching.', options: [{ label: 'Sure it is.' }] };
    if (id === 'alexj') return { text: ['You good? We\'re crushing this.', 'If Coach asks, I set up the cones.', 'Two hours, JJ said. It\'s been twelve minutes.'][Math.floor(Math.random() * 3)], options: [{ label: 'Ha. Yeah.' }] };
    if (id === 'whitley') return { text: 'Office hours are Tuesday and Thursday. Bring questions. The good ones never fit on a test.', options: [{ label: 'I will.' }] };
    return null;
  }
  function chosenArea(id) { return id; }
  // testing aid: move Tessa to the end of the current tour leg
  function skipGuide() { if (!guide) return; const n = npc('tessa'), T = TOUR[guide.key], [x, z] = T.path[T.path.length - 1]; n.x = x; n.z = z; guide.wp = T.path.length; }
  const debug = () => ({ reb: reb && { phase: reb.phase, t: +reb.t.toFixed(2), land: reb.land }, carry, shoot: shoot && { busy: shoot.busy, phase: shoot.phase, jal: [+shoot.jal.x.toFixed(2), +shoot.jal.z.toFixed(2)], target: !!shoot.target } });
  const allowShoot = () => !storyActive(api.S) || api.S.story.m !== 'M03' || step()?.chore === 'shootout';
  return { begin, resume, update, objective, focusItems, talk, advance, onMake, allowShoot, isCarrying: () => !!carry, stopRebound, SEQ, chosenArea, skipGuide, debug, lifting, nextSeniorMission, liftPress };
}
