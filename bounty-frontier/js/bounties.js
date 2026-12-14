'use strict';
// ============================================================
// Bounty Frontier · bounties, the law, and everything the posse shares
// Each sheriff's office has a board of three wanted posters. The target hides at a gang hideout.
// Wound him, lasso and hogtie him, and carry him to any sheriff for the full reward (dead pays half).
// Crimes raise your wanted level; lose the lawmen or pay it off in a different town.
// ============================================================
const FN = ['Black Jack', 'Dusty', 'Mad Dog', 'Silver', 'Rattlesnake', 'Calico', 'One-Eyed', 'Whiskey', 'Iron', 'Lucky', 'Gentleman', 'Smiling', 'Butcher', 'Preacher', 'Kid', 'Long Tom', 'Sundown', 'Gravedigger'];
const LN = ['Hollis', 'Varga', 'Crane', 'Mortimer', 'Delacroix', 'Bramble', 'Kincaid', 'Thorne', 'Vance', 'Pike', 'Rourke', 'Saddler', 'Quill', 'Harlan', 'Grimes', 'Ashby', 'Colter', 'McCready'];
const CRIMES = ['Robbed the Copper Bend bank', 'Burned a homestead to the ground', 'Rustled forty head of cattle', 'Shot a deputy in cold blood', 'Held up the Tuesday stagecoach', 'Stole the mayor\'s prize mare', 'Jumped bail and rode for the hills', 'Swindled the land office', 'Dynamited the telegraph line', 'Robbed a church collection plate'];
const DIFF = ['', 'Easy', 'Tough', 'Deadly'];
const WANT_COST = [0, 100, 200, 350, 550, 800];
function poster(tw) {
  const used = new Set(world.boards.flat().filter(Boolean).map(b => b.hid)); if (world.act) used.add(world.act.hid);
  const free = HIDE.map((h, i) => i).filter(i => !used.has(i)); const hid = free.length ? pick(free) : Math.random() * HIDE.length | 0;
  const diff = HIDE[hid].ty === 'fort' ? pick([2, 3, 3]) : pick([1, 1, 2, 2, 3]);
  return { id: ++world.pid, nm: pick(FN) + ' ' + pick(LN), cr: pick(CRIMES), r: [0, 180, 320, 520][diff] + Math.round(R(0, 8)) * 10, diff, hid };
}
function fillBoards() { for (let t = 0; t < TOWNS.length; t++) for (let i = 0; i < 3; i++) if (!world.boards[t][i]) world.boards[t][i] = poster(t); }
function simBoards(dt) { for (let t = 0; t < TOWNS.length; t++) for (let i = 0; i < 3; i++) if (!world.boards[t][i]) { world.refill[t][i] -= dt; if (world.refill[t][i] <= 0) world.boards[t][i] = poster(t); } }
function acceptBounty(tw, i, by) {
  if (world.act) return; const b = world.boards[tw] && world.boards[tw][i]; if (!b) return;
  world.boards[tw][i] = null; world.refill[tw][i] = 10;
  world.act = Object.assign({}, b, { tid: 0 });
  const h = world.hide[b.hid];
  if (h.st === 2) { h.st = 0; h.t = 0; }
  if (h.st === 1) { let boss = null; for (const e of world.en.values()) if (e.hid === b.hid && e.k === 2 && e.st !== 3 && !e.b) { boss = e; break; } if (!boss) { const o = HIDE[b.hid]; boss = spawn(2, o.x, o.z, { hid: b.hid }); } makeTarget(boss, world.act); }
  hostEv({ t: 'ac', nm: b.nm, by, hid: b.hid });
}
function abandonBounty() {
  if (!world.act) return; const a = world.act, e = world.en.get(a.tid);
  if (e) { if (e.carrier || e.st === 5 || e.st === 6 || e.st === 3) world.en.delete(e.id); else { e.b = 0; e.name = 'Gang boss'; } }
  hostEv({ t: 'ab', nm: a.nm }); world.act = null;
}
function turnIn(from, tw) {
  const a = world.act; if (!a) return; const e = world.en.get(a.tid), p = posOf(from), t = TOWNS[tw];
  if (!e || e.carrier !== from || !p || !t || Math.hypot(p.x - t.sheriff.x, p.z - t.sheriff.z) > 11) return;
  const alive = e.st === 6, r = alive ? a.r : Math.round(a.r / 2);
  world.en.delete(e.id); world.act = null; hostEv({ t: 'dn', nm: a.nm, r, alive: alive ? 1 : 0, by: from, tw });
}
const targetEnt = () => world.act ? world.en.get(world.act.tid) : null;
function targetPos() {
  const a = world.act; if (!a) return null; const e = targetEnt();
  if (e) { if (e.carrier) return null; return { x: e.rx ?? e.x, y: e.ry ?? e.y, z: e.rz ?? e.z }; }
  const h = HIDE[a.hid]; return h ? { x: h.x, y: h.h, z: h.z } : null;
}
function myCarry() { for (const e of world.en.values()) if (e.carrier === Net.me) return e; return null; }

// ---------------- wanted level (each player keeps their own) ----------------
function addWanted(n, why) {
  const before = P.wanted; P.wanted = clamp(P.wanted + n, 0, 5); P.crimeTown = nearestTown(P.x, P.z); P.seenT = TIME;
  if (P.wanted > before) { toast('Wanted ' + '★'.repeat(P.wanted), why); sfx.bell(); }
}
let lawLook = 0;
function updWanted(dt) {
  if (!P.wanted || P.downed) return;
  lawLook -= dt; if (lawLook > 0) return; lawLook = 0.3;
  for (const e of world.en.values()) {
    if (e.k !== 4 || e.st === 3) continue; const ex = e.rx ?? e.x, ez = e.rz ?? e.z, d = Math.hypot(ex - P.x, ez - P.z); if (d > 150) continue;
    const o = { x: ex, y: (e.ry ?? e.y) + 2.4, z: ez }, dx = P.x - o.x, dy = P.y + 1.4 - o.y, dz = P.z - o.z, L = Math.hypot(dx, dy, dz) || 1;
    if (terrainHit(o, { x: dx / L, y: dy / L, z: dz / L }, L - 1) >= L - 1.1) { P.seenT = TIME; break; }
  }
  if (TIME - P.seenT > escapeTime()) { P.wanted = 0; toast('You lost the law', 'Your wanted level is cleared'); feed('Lost the lawmen'); }
}
const escapeTime = () => 10 + P.wanted * 4;
function payOff(tw) { const c = WANT_COST[P.wanted]; if (save.money < c) { toast('Not enough money', `Clearing your name costs $${c}`); return; } save.money -= c; persist(); P.wanted = 0; toast('Your name is cleared', `Paid $${c} to the sheriff of ${TOWNS[tw].n}`); sfx.coin(); }

// ---------------- events: everything that happens goes through here ----------------
function handleEv(from, ev, mine) {
  if (!ev || typeof ev !== 'object') return;
  const fromHost = mine ? isHost() : from === Net.hostId, toMe = ev.to === Net.me;
  switch (ev.t) {
    case 'sh': if (!mine && Array.isArray(ev.a)) { const a = ev.a.map(Number); if (a.every(isFinite)) { tracer({ x: a[0], y: a[1], z: a[2] }, { x: a[3], y: a[4], z: a[5] }); flash(a[0], a[1], a[2], ev.g === 'shotgun'); sfx.shot(volAt(a[0], a[1], a[2]), ev.g); folkPanic(a[0], a[2]); if (ev.hat) { const e = world.en.get(+ev.hat); if (e) knockHat(e, a[3] - a[0], a[5] - a[2]); } } } break;
    case 'hit': if (isHost()) hurtEnemy(ev.e, ev.d, from, ev.hd, ev.dx, ev.dz); if (!mine) { const v = EV.get(+ev.e); if (v) v.m.userData.st = 0.32; } break;
    case 'acc': if (isHost()) acceptBounty(+ev.tw, +ev.i, from); break;
    case 'abd': if (isHost()) abandonBounty(); break;
    case 'tie': if (isHost()) { const e = world.en.get(+ev.e), p = posOf(from); if (e && e.st === 5 && p && Math.hypot(p.x - e.x, p.z - e.z) < 17) { e.st = 6; hostEv({ t: 'td', e: e.id, by: from, nm: e.name }); } } break;
    case 'pk': if (isHost()) { const e = world.en.get(+ev.e), p = posOf(from); if (e && (e.st === 6 || (e.st === 3 && world.act && e.id === world.act.tid)) && !e.carrier && p && Math.hypot(p.x - e.x, p.z - e.z) < 4.5) { for (const o of world.en.values()) if (o.carrier === from) o.carrier = null; e.carrier = from; e.car = -1; } } break;
    case 'dp': if (isHost()) { const e = world.en.get(+ev.e); if (e && e.carrier === from) { e.carrier = null; const p = posOf(from); if (p) { e.x = p.x + 1; e.z = p.z; collide(e, 0.4); e.y = hAt(e.x, e.z); } } } break;
    case 'ti': if (isHost()) turnIn(from, +ev.tw); break;
    case 'rob': if (isHost() && world.pay === 1) { const p = posOf(from), s = safePos(); if (p && Math.hypot(p.x - s.x, p.z - s.z) < 4) { world.pay = 2; hostEv({ t: 'rb', by: from, r: 300 + Math.round(R(0, 20)) * 10 }); for (const e of world.en.values()) if (e.k === 5 && e.st === 0) { e.st = 1; e.alert = 1; } } } break;
    case 'lt': if (isHost()) { const l = world.loot.get(+ev.id); if (l) { world.loot.delete(l.id); const n = l.ty === '$' ? Math.round(R(40, 120) + (isNight() ? 30 : 0)) : 1; hostEv({ t: 'lg', to: from, ty: l.ty, n }); } } break;
    case 'rv': if (toMe && P.downed) revive(nameOf(from)); break;
    case 'es': if (fromHost) enemyShot(ev); break;
    case 'kl': if (fromHost) {
      feed(`${nameOf(ev.by)} ${ev.tg ? 'killed' : 'dropped'} ${clean2(ev.nm, 30)}`);
      const v = EV.get(+ev.e); if (v) v.tumble = 0.001;
      if (ev.by === Net.me) { if (ev.r) addMoney(+ev.r || 0); P.de = Math.min(100, P.de + (ev.hd ? 22 : 14)); if (+ev.kk === 4) addWanted(1, 'Killed a lawman'); else if (+ev.kk === 5 && P.wanted < 2) addWanted(1, 'Killed a railroad guard'); }
      if (ev.tg) toast(`${clean2(ev.nm)} is dead`, 'Carry the body to any sheriff for half the reward — press L to pick him up');
    } break;
    case 'wd': if (fromHost) { toast(`${clean2(ev.nm)} is down!`, 'Press L to lasso and hogtie him'); sfx.thud(); } break;
    case 'td': if (fromHost) { feed(`${nameOf(ev.by)} hogtied ${clean2(ev.nm)}`); if (ev.by === Net.me) toast('Hogtied', 'Press L to pick him up, then carry him to any sheriff\'s office'); } break;
    case 'dn': if (fromHost) {
      const r = +ev.r || 0; addMoney(r); save.claimed++; save.honor = clamp(save.honor + (ev.alive ? 5 : 1), 0, 100); persist();
      banner('Bounty complete', `${clean2(ev.nm)} — ${ev.alive ? 'brought in alive' : 'dead'} · $${r} to every member of the posse`); sfx.fanfare(); sfx.coin();
    } break;
    case 'ac': if (fromHost) toast('Bounty taken', `${clean2(ev.nm)} · hiding at ${HIDE[+ev.hid] ? HIDE[+ev.hid].n : 'a hideout'}${Net.peers.size ? ' · by ' + nameOf(ev.by) : ''}`); break;
    case 'ab': if (fromHost) toast('Bounty dropped', clean2(ev.nm)); break;
    case 'ms': if (fromHost) toast(clean2(ev.m), clean2(ev.s, 70)); break;
    case 'wh': if (fromHost) sfx.whistle(volAt(CT[0].x, CT[0].y, CT[0].z) + 0.08); break;
    case 'hc': if (fromHost) { const o = HIDE[+ev.i]; if (o && Math.hypot(P.x - o.x, P.z - o.z) < 300) { slowT = 1.3; banner('Hideout cleared', `${o.n} · grab the loot`); sfx.fanfare(); } else feed(`${o ? o.n : 'A hideout'} was cleared`); } break;
    case 'rb': if (fromHost) {
      const r = +ev.r || 0; addMoney(r); banner('Payroll robbed', `$${r} to every member of the posse`); sfx.safe(); sfx.coin();
      const t = CT[SAFE_CAR]; if (Math.hypot(P.x - t.x, P.z - t.z) < 90) addWanted(2, 'Robbed the payroll train');
    } break;
    case 'lg': if (fromHost && toMe) {
      if (ev.ty === '$') { addMoney(+ev.n || 0); toast(`+$${+ev.n}`, 'Gang loot'); sfx.coin(); }
      else if (ev.ty === 'a') { save.ammo.p += 18; save.ammo.r += 8; save.ammo.s += 6; persist(); toast('Ammo', '+18 pistol · +8 rifle · +6 shells'); sfx.reload(3, 0.6); }
      else { save.tonics++; persist(); toast('Health tonic', 'Press T to drink it'); sfx.drink(); }
    } break;
    case 'ln': if (fromHost && toMe) P.lawLeft = +ev.n || 0; break;
    case 'lgu': if (fromHost && toMe && P.wanted) { P.wanted = 0; P.lawLeft = 0; toast('The law gave up on you', 'You beat every lawman they sent. Your wanted level is cleared'); feed('Beat the law'); sfx.bell(); } break;
    case 'law': if (fromHost && toMe) toast('The law is coming', 'Beat every lawman they send, or outgallop them and stay out of sight'); break;
    case 'dyn': if (Array.isArray(ev.p) && Array.isArray(ev.v)) spawnDyn(ev.p.map(Number), ev.v.map(Number), mine); break;
    case 'tk': if (!mine) { const f = FOLK.find(q => q.t === +ev.tw && q.i === +ev.i); if (f && !f.dead) killFolk(f, +ev.dx || 0, +ev.dz || 0); } break;
    default: if (!coopEv(from, ev, mine, toMe)) lifeEv(from, ev, mine, fromHost, toMe); break;
    case 'dl': if (!mine) feed(`${nameOf(from)} won a duel in ${TOWNS[+ev.tw] ? TOWNS[+ev.tw].n : 'town'}`); break;
  }
}
function enemyShot(ev) {
  const e = world.en.get(+ev.e), tp = posOf(ev.to); if (!e || !tp) return; e.fireT = 0.25;
  const v = EV.get(e.id), gun = enemyGun(e.k, e.id);
  const a = v && v.g.visible ? muzzleOf(v.m) : { x: e.rx ?? e.x, y: (e.ry ?? e.y) + 1.5 + (MOUNTED(e.k) ? 0.95 : 0), z: e.rz ?? e.z };
  const b = { x: tp.x + (ev.h ? 0 : R(-1.6, 1.6)), y: tp.y + (ev.h ? 1.3 : R(0.3, 2.6)), z: tp.z + (ev.h ? 0 : R(-1.6, 1.6)) };
  if (gun === 'shotgun') for (let i = 0; i < 3; i++) tracer(a, { x: b.x + R(-0.8, 0.8), y: b.y + R(-0.5, 0.5), z: b.z + R(-0.8, 0.8) }); else tracer(a, b);
  flash(a.x, a.y, a.z, gun === 'shotgun'); sfx.shot(volAt(a.x, a.y, a.z) * 0.9, gun); scareAt(a.x, a.z);
  if (!ev.h) { const gy = hAt(b.x, b.z); dust(b.x, gy + 0.2, b.z, 3); if (ev.to === Net.me && Math.random() < 0.35) sfx.ricochet(0.7); }
  if (ev.to === Net.me && ev.h && state === 'play') hurtMe(clamp(+ev.d || 0, 0, 40), a);
}
function addMoney(v) { if (!v) return; save.money += v; persist(); moneyPop = 1; }
let moneyPop = 0;
