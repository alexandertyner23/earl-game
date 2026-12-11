'use strict';
// ============================================================
// Bounty Frontier · posse (co-op)
// One player's browser (the posse leader) runs the outlaws, lawmen, train, hideouts and bounty boards
// and shares them with everyone. Transports: claude.ai live rooms when available, otherwise free PeerJS,
// otherwise BroadcastChannel (other tabs of the same browser only).
// ============================================================
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = () => res(); s.onerror = rej; document.head.appendChild(s); }); }
const withTimeout = (p, ms) => Promise.race([p, sleep(ms).then(() => { throw new Error('slow'); })]);
function loadPeer() { return window.Peer ? Promise.resolve() : loadScript('https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'); }
function loadMqtt() { return window.mqtt ? Promise.resolve() : loadScript('https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js'); }
const peerId = code => 'bountyfrontier-' + code.toLowerCase();
// extra relay servers so players on strict home/school networks can still reach each other
const ICE = { iceServers: [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
  { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
  { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' },
] };

// ---- route 1: a direct browser-to-browser link (PeerJS / WebRTC). The leader's browser relays for everyone.
const PX = { conns: new Set(), up: null };   // up = a joiner's link to the leader
function startPeerHost(code) {
  return new Promise(res => {
    let settled = false; const done = v => { if (!settled) { settled = true; res(v); } }; setTimeout(() => done('err'), 12000);
    const peer = new Peer(peerId(code), { config: ICE }); Net.peer = peer;
    peer.on('open', () => done('ok'));
    peer.on('connection', c => {
      c.on('open', () => PX.conns.add(c));
      c.on('data', d => { if (!d || typeof d !== 'object') return; if (!c.pid && d.id) c.pid = String(d.id).slice(0, 20); if (!c.pid) return; gotPeer(c.pid, d.s); const m = { id: c.pid, s: d.s }; for (const o of PX.conns) if (o !== c && o.open) try { o.send(m); } catch (e) {} relaySend(m); });
      c.on('close', () => { PX.conns.delete(c); if (c.pid) { dropPeer(c.pid); const m = { id: c.pid, bye: 1 }; for (const o of PX.conns) if (o.open) try { o.send(m); } catch (e) {} relaySend(m); } });
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
    peer.on('error', e => { if (e.type === 'unavailable-id') { try { peer.destroy(); } catch (x) {} done('taken'); } else done('err'); });
  });
}
function startPeerJoin(code) {
  return new Promise(res => {
    let settled = false; const done = v => { if (!settled) { settled = true; res(v); } }; setTimeout(() => done('slow'), 10000);
    const peer = new Peer({ config: ICE }); Net.peer = peer;
    peer.on('open', () => {
      const c = peer.connect(peerId(code), { reliable: true });
      c.on('open', () => { if (settled) { try { c.close(); } catch (e) {} return; } PX.up = c; done('ok'); });
      c.on('data', d => { if (!d || typeof d !== 'object' || !d.id) return; const id = String(d.id).slice(0, 20); if (d.bye) dropPeer(id); else gotPeer(id, d.s); });
      c.on('close', () => { if (PX.up !== c) return; PX.up = null; for (const id of [...Net.peers.keys()]) dropPeer(id); toast('The posse broke up', 'The leader left — you ride alone now'); });
      c.on('error', () => done('slow'));
    });
    peer.on('error', e => done(e.type === 'peer-unavailable' ? 'nohost' : 'slow'));
  });
}

// ---- route 2: a public message relay over a secure web socket, for when the direct link is blocked.
const RX = { c: null, topic: '', last: 0, heard: 0, q: null };
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
async function startRelay(code) {
  try { await withTimeout(loadMqtt(), 8000); } catch (e) { return false; }
  RX.topic = 'bountyfrontier/v1/' + code.toLowerCase();
  for (const url of RELAYS) {
    const ok = await new Promise(res => {
      let c; try { c = mqtt.connect(url, { connectTimeout: 7000, reconnectPeriod: 2000, clean: true, clientId: 'bf' + Math.random().toString(36).slice(2, 10) }); } catch (e) { return res(false); }
      const t = setTimeout(() => { try { c.end(true); } catch (e) {} res(false); }, 8000);
      c.once('connect', () => c.subscribe(RX.topic, err => { clearTimeout(t); if (err) { try { c.end(true); } catch (e) {} res(false); } else { RX.c = c; res(true); } }));
      c.on('message', (tp, buf) => {
        let d; try { d = JSON.parse(buf.toString()); } catch (e) { return; }
        if (!d || typeof d !== 'object' || !d.id) return; const id = String(d.id).slice(0, 20); if (id === Net.me) return;
        for (const o of PX.conns) if (o.pid === id) return;   // our own echo of a direct-link rider
        RX.heard = performance.now();
        if (d.bye) dropPeer(id); else gotPeer(id, d.s);
        // the leader passes relay riders' updates on to riders on the direct link
        if (PX.conns.size) for (const o of PX.conns) if (o.open) try { o.send(d); } catch (e) {}
      });
    });
    if (ok) return true;
  }
  return false;
}
function relaySend(m, force) {
  if (!RX.c || !RX.c.connected) return;
  const n = performance.now(); if (!force && !m.bye && m.id === Net.me && n - RX.last < 110) return; if (m.id === Net.me) RX.last = n;   // about 9 updates a second through the relay
  try { RX.c.publish(RX.topic, JSON.stringify(m), { qos: 0 }); } catch (e) {}
}
function stopRelay() { if (RX.c) { try { RX.c.end(true); } catch (e) {} RX.c = null; } }

async function startNet(code, hosting) {
  Net.code = code; Net.mode = 'posse'; Net.me = '?'; let room = null;
  Net.j = Date.now() - (hosting ? 1e7 : 0);   // whoever starts the posse leads it
  try {
    if (window.claude && typeof window.claude.use === 'function') {
      const r = await Promise.race([window.claude.use('room'), sleep(9000).then(() => null)]);
      if (r) room = await Promise.race([r.join('bf-' + code.toLowerCase()), sleep(12000).then(() => null)]).catch(() => null);
    }
  } catch (e) { room = null; }
  if (room) {
    Net.kind = 'room'; Net.small = true;
    room.onPeers(ch => onRoomPeers(ch.peers), () => toast('Lost the posse connection', 'Keep riding solo, partner'));
    Net.send = s => room.presence({ s }).catch(() => {});
    for (let i = 0; i < 40 && Net.me === '?'; i++) await sleep(100);
    if (Net.me === '?') Net.me = 'p' + Math.random().toString(36).slice(2, 9);
    return 'ok';
  }
  Net.me = 'p' + Math.random().toString(36).slice(2, 9);
  const dropQuiet = () => setInterval(() => { const n = performance.now(); for (const [id, p] of Net.peers) if (n - p.t > 10000) dropPeer(id); }, 1000);
  const peerLib = withTimeout(loadPeer(), 10000).then(() => true, () => false);
  const relay = startRelay(code);
  if (hosting) {
    const [pl, rl] = await Promise.all([peerLib, relay]);
    const pr = pl ? await startPeerHost(code) : 'err';
    if (pr === 'taken') { stopRelay(); Net.mode = 'solo'; Net.me = 'me'; return 'taken'; }
    if (pr !== 'ok' && !rl) return startLocal(code);
    Net.kind = pr === 'ok' && rl ? 'peer+relay' : pr === 'ok' ? 'peer' : 'relay';
    Net.send = s => { const m = { id: Net.me, s }; for (const o of PX.conns) if (o.open) try { o.send(m); } catch (e) {} relaySend(m); };
    addEventListener('pagehide', () => relaySend({ id: Net.me, bye: 1 }, true)); dropQuiet();
    return 'ok';
  }
  // joining: try the direct link first, then the relay
  const pl = await peerLib; const pr = pl ? await startPeerJoin(code) : 'slow';
  if (pr === 'ok') { stopRelay(); Net.kind = 'peer'; Net.send = s => { if (PX.up && PX.up.open) try { PX.up.send({ id: Net.me, s }); } catch (e) {} }; return 'ok'; }
  const rl = await relay;
  if (rl) {
    for (let i = 0; i < 60 && !RX.heard; i++) await sleep(100);   // wait up to 6 s to hear the posse
    if (RX.heard) {
      Net.kind = 'relay'; Net.send = s => relaySend({ id: Net.me, s });
      addEventListener('pagehide', () => relaySend({ id: Net.me, bye: 1 }, true)); dropQuiet();
      return 'ok';
    }
    stopRelay();
  }
  Net.mode = 'solo'; Net.me = 'me';
  return pr === 'nohost' || rl ? 'nohost' : 'blocked';
}
// last resort for the leader: other tabs of this same browser only
function startLocal(code) {
  Net.kind = 'local';
  let bc = null; try { bc = new BroadcastChannel('bf-' + code); } catch (e) {}
  if (bc) {
    bc.onmessage = m => { const d = m.data; if (!d || d.id === Net.me) return; if (d.bye) { dropPeer(d.id); return; } gotPeer(d.id, d.s); };
    Net.send = s => { try { bc.postMessage({ id: Net.me, s }); } catch (e) {} };
    addEventListener('pagehide', () => { try { bc.postMessage({ id: Net.me, bye: 1 }); } catch (e) {} });
    setInterval(() => { const n = performance.now(); for (const [id, p] of Net.peers) if (n - p.t > 4000) dropPeer(id); }, 1000);
  } else Net.send = () => {};
  return 'ok';
}
function onRoomPeers(list) {
  const seen = new Set();
  for (const p of list) {
    if (p.sameTab) { Net.me = p.peer; continue; }
    if (p.kind !== 'viewer') continue; seen.add(p.peer);
    const s = p.presence && p.presence.s; if (s && typeof s === 'object') gotPeer(p.peer, s);
  }
  for (const id of [...Net.peers.keys()]) if (!seen.has(id)) dropPeer(id);
}
const clean = s => String(s == null ? 'Stranger' : s).replace(/[^\w .'\-]/g, '').slice(0, 14) || 'Stranger';
const clean2 = (s, n = 30) => String(s == null ? '' : s).slice(0, n);
function gotPeer(id, s) {
  if (!s || !Array.isArray(s.p)) return;
  let rec = Net.peers.get(id); const ev = Array.isArray(s.ev) ? s.ev : [];
  if (!rec) {
    rec = { seen: ev.reduce((m, e) => Math.max(m, +e.k || 0), 0), vis: null }; Net.peers.set(id, rec); feed(`${clean(s.n)} rode into the posse`);
    if (s.v !== GAME_VERSION && !Net.vWarn) { Net.vWarn = true; toast('Different game versions', `${clean(s.n)} is on version ${clean2(s.v || 'older', 8)}, you are on ${GAME_VERSION}. Both refresh the page.`); }
  }
  rec.s = s; rec.t = performance.now();
  for (const e of ev) if (+e.k > rec.seen) { rec.seen = +e.k; try { handleEv(id, e, false); } catch (err) { console.warn(err); } }
  if (s.w && id === Net.hostId && id !== Net.me) applyWorld(s.w);
}
function dropPeer(id) {
  const r = Net.peers.get(id); if (!r) return;
  if (r.vis) { scene.remove(r.vis.g); scene.remove(r.vis.horse); }
  Net.peers.delete(id); feed(`${clean(r.s && r.s.n)} left the posse`);
  if (isHost()) for (const e of world.en.values()) if (e.carrier === id) e.carrier = null;
}
function electHost() {
  if (Net.mode === 'solo') { Net.hostId = Net.me; return; }
  let best = { id: Net.me, j: Net.j };
  for (const [id, r] of Net.peers) { const j = +r.s.j || 0; if (j < best.j || (j === best.j && id < best.id)) best = { id, j }; }
  const was = Net.hostId; Net.hostId = best.id;
  if (best.id === Net.me && !Net.wasHost) adoptHost();
  Net.wasHost = best.id === Net.me;
  if (was !== Net.hostId && was !== '?' && state === 'play' && Net.peers.size) feed(best.id === Net.me ? 'You lead the posse now' : 'New posse leader');
}
const isHost = () => Net.mode === 'solo' || Net.hostId === Net.me;
function emitEv(ev) { ev.k = ++Net.seq; if (Net.mode === 'posse') { Net.ev.push(ev); if (Net.ev.length > 28) Net.ev.shift(); } handleEv(Net.me, ev, true); }
const hostEv = ev => emitEv(ev);
function myPres() {
  const s = {
    v: GAME_VERSION, n: save.name, c: save.color, j: Net.j, p: [r2(P.x), r2(P.y), r2(P.z), r2(P.yaw)],
    a: [P.mounted ? 1 : 0, P.aim ? 1 : 0, r1(P.mounted ? HZ.spd : P.spd), P.downed ? 1 : 0, r2(P.cp), GUNS.indexOf(save.cur), save.fast ? 1 : 0],
    hz: [r2(HZ.x), r2(HZ.y), r2(HZ.z), r2(HZ.yaw), r1(HZ.spd)], hp: Math.round(P.hp), $: save.money, wl: P.wanted, ev: Net.ev,
  };
  let lim = Net.small ? 30 : 60;
  if (isHost()) s.w = packWorld(lim);
  if (Net.small) { let txt = JSON.stringify(s); while (txt.length > 3900 && lim > 8) { lim -= 6; s.w = packWorld(lim); txt = JSON.stringify(s); } while (txt.length > 3900 && s.ev.length) { s.ev = s.ev.slice(1); txt = JSON.stringify(s); } }
  return s;
}
const packPoster = b => b ? [b.id, b.nm, b.cr, b.r, b.diff, b.hid] : 0;
const unpackPoster = a => Array.isArray(a) ? { id: +a[0], nm: clean2(a[1]), cr: clean2(a[2], 60), r: +a[3] || 0, diff: clamp(+a[4] || 1, 1, 3), hid: clamp(+a[5] || 0, 0, HIDE.length - 1) } : null;
function packWorld(lim) {
  const ps = playerSpots();
  const list = [...world.en.values()].map(e => [e, ps.reduce((m, p) => Math.min(m, Math.hypot(p.x - e.x, p.z - e.z)), 1e9) - (world.act && e.id === world.act.tid ? 1e6 : 0)]).sort((a, b) => a[1] - b[1]).slice(0, lim);
  const e = []; for (const [x] of list) e.push(x.id, x.k, r1(x.x), r1(x.y), r1(x.z), r2(x.yaw), Math.round(x.hp / x.mx * 100), x.st, r1(x.sp), (x.fireT > 0 ? 1 : 0) | (x.stag > 0 ? 2 : 0) | (x.crouch ? 4 : 0) | (((x.hid == null ? -1 : x.hid) + 1) << 3));
  const cr = []; for (const x of world.en.values()) if (x.carrier) cr.push(x.id, x.carrier);
  const lt = []; for (const l of world.loot.values()) lt.push(l.id, l.ty, r1(l.x), r1(l.z));
  const a = world.act ? [...packPoster(world.act), world.act.tid || 0] : 0;
  return { e, ts: r1(world.ts), tv: r1(world.tv), tod: Math.round(world.tod * 10000) / 10000, b: world.boards.map(r => r.map(packPoster)), a, hs: world.hide.map(h => h.st), lt, cr, pay: world.pay, id: world.eid, pid: world.pid };
}
let recvTS = null;
function applyWorld(w) {
  if (!w || !Array.isArray(w.e)) return;
  recvTS = +w.ts; world.tv = +w.tv || 0; world.eid = +w.id || world.eid; world.pid = +w.pid || world.pid; world.pay = +w.pay || 0;
  if (Number.isFinite(+w.tod)) world.tod = +w.tod;
  if (Array.isArray(w.b)) world.boards = [0, 1, 2].map(i => [0, 1, 2].map(j => unpackPoster(w.b[i] && w.b[i][j])));
  if (Array.isArray(w.a)) { world.act = unpackPoster(w.a); world.act.tid = +w.a[6] || 0; } else world.act = null;
  if (Array.isArray(w.hs)) w.hs.forEach((s, i) => { if (world.hide[i]) world.hide[i].st = +s; });
  const now = performance.now();
  for (let i = 0; i + 9 < w.e.length; i += 10) {
    const id = +w.e[i]; let e = world.en.get(id);
    if (!e) { e = { id, k: +w.e[i + 1], x: +w.e[i + 2], y: +w.e[i + 3], z: +w.e[i + 4], yaw: +w.e[i + 5], mx: 100, hp: 100, st: 0, sp: 0, fireT: 0 }; e.rx = e.x; e.ry = e.y; e.rz = e.z; e.ryaw = e.yaw; world.en.set(id, e); }
    e.k = +w.e[i + 1]; e.x = +w.e[i + 2]; e.y = +w.e[i + 3]; e.z = +w.e[i + 4]; e.yaw = +w.e[i + 5]; e.hp = +w.e[i + 6]; e.mx = 100; e.st = +w.e[i + 7]; e.sp = +w.e[i + 8];
    const f = +w.e[i + 9]; if (f & 1) e.fireT = 0.2; e.stagF = !!(f & 2); e.crouch = !!(f & 4); e.hid = ((f >> 3) & 7) - 1; if (e.hid < 0) e.hid = null; e.boss = e.k === 2 || e.k === 3; e.seenAt = now; e.carrier = null;
  }
  for (let i = 0; i + 1 < (w.cr || []).length; i += 2) { const e = world.en.get(+w.cr[i]); if (e) e.carrier = String(w.cr[i + 1]).slice(0, 20); }
  for (const [id, e] of world.en) if (now - (e.seenAt || 0) > 1500) world.en.delete(id);
  const lt = new Set();
  for (let i = 0; i + 3 < (w.lt || []).length; i += 4) { const id = +w.lt[i]; lt.add(id); if (!world.loot.has(id) && !gotLoot.has(id)) world.loot.set(id, { id, ty: String(w.lt[i + 1]).slice(0, 1), x: +w.lt[i + 2], z: +w.lt[i + 3] }); }
  for (const id of [...world.loot.keys()]) if (!lt.has(id)) world.loot.delete(id);
  if (world.act) { const b = world.en.get(world.act.tid); if (b) { b.name = world.act.nm; b.b = world.act.id; } }
}
const gotLoot = new Set();
function adoptHost() {
  for (const e of world.en.values()) {
    e.home = e.home || { x: e.x, z: e.z }; e.cd = R(1, 2); e.mx = 100; e.alert = e.st === 1 ? 1 : 0; e.calm = 0; e.wt = 0; e.stag = 0; e.kbx = e.kbz = 0;
    e.car = -1; if (e.k === 5) { let best = -1, bd = 9; CARS.forEach((c, i) => { const d = Math.hypot(CT[i].x - e.x, CT[i].z - e.z); if (d < bd) { bd = d; best = i; } }); if (best >= 0) { e.car = best; [e.lx, e.lz] = toLocal(CT[best], e.x, e.z); } }
    if (world.act && e.id === world.act.tid) e.b = world.act.id;
  }
  if (recvTS != null) world.ts = recvTS;
  if (!world.boards.some(r => r.some(Boolean)) && !world.act) fillBoards();
}
