'use strict';
// ============================================================
// Bounty Frontier · playing against your posse, and saloon brawls
// - Eight-ball against a posse member (the shooter's game decides each shot and sends the result)
// - One shared blackjack table per saloon: the posse leader deals, everyone at the table plays the same round
// - Duels between posse members (each side times its own draw; the challenger's game judges)
// - Now and then a drunk walks into the saloon looking for a fist fight
// Everything travels as posse events (emitEv) plus a little extra in the leader's presence (blackjack tables)
// and in each rider's presence (the drunk they are fighting).
// ============================================================
const peerName = id => { const r = Net.peers.get(id); return r && r.s ? clean(r.s.n) : 'Your partner'; };
const peerPos = id => { const r = Net.peers.get(id); return r && r.s && Array.isArray(r.s.p) ? { x: +r.s.p[0], y: +r.s.p[1], z: +r.s.p[2], a: r.s.a || [] } : null; };
const inPosse = () => Net.mode === 'posse' && Net.peers.size > 0;
function peersNear(rad) {
  const out = []; for (const [id] of Net.peers) { const p = peerPos(id); if (p && !p.a[0] && !p.a[3] && Math.hypot(p.x - P.x, p.z - P.z) < rad) out.push({ id, nm: peerName(id), ...p }); }
  return out;
}

// ---------------- pool against a posse member ----------------
let poolInv = null;   // { from, nm, bet, t }
const _openPool = openPool;
openPool = function () { _openPool(); poolPvpButtons(); };
function poolPvpButtons() {
  if (Net.mode !== 'posse' || (PO && !PO.over)) return;
  const box = $('#cgbtns');
  if (poolInv && TIME - poolInv.t < 90 && Net.peers.has(poolInv.from)) {
    const inv = poolInv, b = cgBtn(`Accept ${inv.nm}'s game · $${inv.bet}`, () => { if (!takeBet(inv.bet)) return; poolInv = null; emitEv({ t: 'ppa', to: inv.from, bet: inv.bet }); $('#cgbtns').innerHTML = ''; cgMsg(`Racking up with ${inv.nm}…`); }, { dis: save.money < inv.bet });
    box.prepend(b);
  }
  for (const p of peersNear(14)) for (const bet of [25]) {
    const b = cgBtn(`Challenge ${p.nm} · $${bet}`, () => { emitEv({ t: 'ppc', to: p.id, bet }); CGM.wantPool = { id: p.id, bet }; cgMsg(`Waiting for ${p.nm} to accept — they press E at the pool table.`); }, { dis: save.money < bet });
    box.prepend(b);
  }
}
function poolEv(from, ev, mine, toMe) {
  if (mine || !toMe) return;
  const nm = peerName(from);
  if (ev.t === 'ppc') { poolInv = { from, nm, bet: clamp(+ev.bet || 25, 5, 200), t: TIME }; toast(`${nm} wants to shoot pool for $${poolInv.bet}`, 'Walk up to the pool table in the saloon and press E to accept'); sfx.bell(); if (cgOpen() && CGM.game === 'pool') { $('#cgbtns').innerHTML = ''; betRow([10, 25, 50, 100], poolStart); poolPvpButtons(); } }
  else if (ev.t === 'ppa') {
    const w = CGM.wantPool; if (!w || w.id !== from || !cgOpen() || CGM.game !== 'pool' || (PO && !PO.over)) { emitEv({ t: 'ppq', to: from, refund: 1 }); return; }
    CGM.wantPool = null; if (!takeBet(w.bet)) { emitEv({ t: 'ppq', to: from, refund: 1 }); return; }
    const order = poolOrder(); emitEv({ t: 'pst', to: from, o: order, bet: w.bet }); poolSetup(order, 'you', { id: from, nm }); cgMsg(`${nm} accepted. Your break — hold the mouse button for power.`);
  }
  else if (ev.t === 'pst') {
    if (!Array.isArray(ev.o) || ev.o.length !== 15) return;
    if (!cgOpen() || CGM.game !== 'pool') { _openPool(); }
    CGM.bet = clamp(+ev.bet || 25, 5, 200); poolSetup(ev.o.map(Number), 'them', { id: from, nm });
  }
  else if (ev.t === 'psh') { if (PO && PO.pvp && PO.pvp.id === from && !PO.over) { poolApply(ev.b); PO.turn = 'them'; poolShoot(+ev.a || 0, clamp(+ev.s || 0, 0, 1600), true); } }
  else if (ev.t === 'prs') {
    if (!PO || !PO.pvp || PO.pvp.id !== from) return;
    PO.moving = false; poolApply(ev.b);
    if (ev.over) { poolEnd(+ev.over === 1, clean2(ev.m, 120)); return; }
    PO.turn = ev.turn === 'you' ? 'you' : 'them';
    if (Array.isArray(ev.g)) { PO.grp.you = ev.g[0] === 'solids' || ev.g[0] === 'stripes' ? ev.g[0] : null; PO.grp.them = ev.g[1] === 'solids' || ev.g[1] === 'stripes' ? ev.g[1] : null; }
    cgMsg(clean2(ev.m, 160));
  }
  else if (ev.t === 'ppq') {
    if (ev.refund) { if (cgOpen() && CGM.game === 'pool' && (!PO || PO.over)) { payOut(CGM.bet); cgMsg(`${nm} couldn't start the game — your stake comes back.`); } return; }
    if (PO && PO.pvp && PO.pvp.id === from && !PO.over) poolEnd(true, `${nm} gave up.`);
  }
}

// ---------------- the shared blackjack table ----------------
// The posse leader keeps the tables; riders send their moves; the leader's presence carries the tables.
const BJT = new Map();   // leader only: saloon interior id -> table
const enc = c => c.r * 4 + c.s, dec = n => ({ r: (n / 4) | 0, s: n % 4 });
let bjMine = { tb: -1, paidR: -1, bet: 0, lastSeen: 0, key: '' };
function bjTable(tb) {
  if (isHost()) return BJT.get(tb) ? packTable(BJT.get(tb)) : null;
  const h = Net.peers.get(Net.hostId); const list = h && h.s && Array.isArray(h.s.bj) ? h.s.bj : [];
  return list.find(t => Array.isArray(t) && +t[0] === tb) || null;
}
function packTable(T) { return [T.tb, T.r, T.ph, T.turn, T.d.map((c, i) => T.ph === 'play' && i === 1 ? -1 : enc(c)), T.seats.map(s => [s.id, s.nm, s.bet, s.hands.map(H => [H.c.map(enc), H.b]), s.st, s.pay, s.hi])]; }
function coopPres(s) {
  if (isHost() && BJT.size) { const out = []; for (const T of BJT.values()) if (T.seats.length) out.push(packTable(T)); if (out.length) s.bj = out; }
  if (BR && BR.st !== 'gone') s.br = [r2(BR.x), r2(BR.y), r2(BR.z), r2(BR.yaw), BR.st === 'down' ? 2 : BR.wind > 0 ? 1 : 0];
  s.a.push(brawlFlag());
}
// leader: run the tables
function bjHost(from, ev) {
  const tb = +ev.tb; if (!Number.isFinite(tb)) return;
  let T = BJT.get(tb);
  if (!T) { T = { tb, r: 1, ph: 'bet', turn: '', d: [], seats: [], deck: newDeck(4), t: 0 }; BJT.set(tb, T); }
  let s = T.seats.find(q => q.id === from);
  if (ev.a === 'sit') { if (!s && T.seats.length < 4) T.seats.push({ id: from, nm: from === Net.me ? (save.name || 'Leader') : peerName(from), bet: 0, hands: [], hi: 0, st: T.ph === 'bet' ? 'bet' : 'out', pay: 0, seen: TIME }); else if (s) s.seen = TIME; return; }
  if (!s) return; s.seen = TIME;
  if (ev.a === 'leave') { T.seats = T.seats.filter(q => q !== s); if (T.turn === from) bjNext(T); return; }
  if (ev.a === 'bet' && T.ph === 'bet' && s.bet === 0) { const v = +ev.v; if ([5, 10, 25, 50, 100].includes(v)) { s.bet = v; s.st = 'bet'; if (!T.t) T.t = 15; } return; }
  if (T.ph !== 'play' || T.turn !== from || s.st !== 'play') return;
  const card = () => { if (T.deck.length < 20) T.deck = newDeck(4); return T.deck.pop(); };
  const H = s.hands[s.hi]; if (!H) return;
  if (ev.a === 'hit') { H.c.push(card()); if (bjVal(H.c) >= 21) bjSeatNext(T, s); }
  else if (ev.a === 'stand') bjSeatNext(T, s);
  else if (ev.a === 'dbl' && H.c.length === 2) { s.bet += H.b; H.b *= 2; H.c.push(card()); bjSeatNext(T, s); }
  else if (ev.a === 'split' && s.hands.length === 1 && canSplit(H.c)) {
    s.bet += H.b; const aces = H.c[0].r === 14; s.hands.push({ c: [H.c.pop(), card()], b: H.b }); H.c.push(card());
    if (aces) { s.hi = 1; bjSeatNext(T, s); } else if (bjVal(H.c) === 21) bjSeatNext(T, s);
  }
  T.tt = 0;
}
// on to this seat's next hand, or the next seat
function bjSeatNext(T, s) { s.hi++; while (s.hi < s.hands.length && bjVal(s.hands[s.hi].c) >= 21) s.hi++; if (s.hi >= s.hands.length) { s.hi = s.hands.length - 1; s.st = 'done'; bjNext(T); } }
function bjNext(T) { const n = T.seats.find(q => q.st === 'play'); T.turn = n ? n.id : ''; T.tt = 0; if (!n) { T.ph = 'dealer'; T.t = 0.8; } }
function bjDeal(T) {
  const card = () => { if (T.deck.length < 20) T.deck = newDeck(4); return T.deck.pop(); };
  T.d = [card(), card()];
  for (const s of T.seats) { s.hi = 0; if (s.bet > 0) { s.hands = [{ c: [card(), card()], b: s.bet }]; s.st = bjBJ(s.hands[0].c) ? 'done' : 'play'; } else { s.hands = []; s.st = 'out'; } }
  if (bjBJ(T.d)) for (const s of T.seats) if (s.st === 'play') s.st = 'done';
  T.ph = 'play'; bjNext(T); if (T.ph === 'dealer' && bjBJ(T.d)) T.t = 0.3;
}
function bjSettle(T) {
  for (const s of T.seats) {
    if (!s.bet || !s.hands.length) { s.pay = 0; continue; }
    const split = s.hands.length > 1; s.pay = s.hands.reduce((a, H) => a + bjPay(H.c, H.b, T.d, split), 0);
    s.st = 'paid';
  }
  T.ph = 'done'; T.t = 6;
}
function bjTick(dt) {
  if (!isHost()) { BJT.clear(); return; }
  for (const [tb, T] of BJT) {
    T.seats = T.seats.filter(s => (s.id === Net.me || Net.peers.has(s.id)) && TIME - s.seen < 20);
    if (!T.seats.length) { BJT.delete(tb); continue; }
    if (T.ph === 'bet') { const betting = T.seats.filter(s => s.bet > 0); if (betting.length && (betting.length === T.seats.length || (T.t -= dt) <= 0)) bjDeal(T); }
    else if (T.ph === 'play') { T.tt = (T.tt || 0) + dt; const s = T.seats.find(q => q.id === T.turn); if (!s) bjNext(T); else if (T.tt > 30) { s.st = 'done'; bjNext(T); } }
    else if (T.ph === 'dealer') { if ((T.t -= dt) <= 0) { const live = T.seats.some(s => s.hands.some(H => bjVal(H.c) <= 21 && !(s.hands.length === 1 && bjBJ(H.c)))); if (live && bjVal(T.d) < 17) { if (T.deck.length < 20) T.deck = newDeck(4); T.d.push(T.deck.pop()); T.t = 0.7; } else bjSettle(T); } }
    else if (T.ph === 'done') { if ((T.t -= dt) <= 0) { T.r++; T.ph = 'bet'; T.d = []; T.t = 0; for (const s of T.seats) { s.bet = 0; s.hands = []; s.hi = 0; s.st = 'bet'; s.pay = 0; } } }
  }
}
// rider: the table on screen
const _openBlackjack = openBlackjack;
openBlackjack = function (tb) {
  if (!inPosse() || !Number.isFinite(tb)) { _openBlackjack(); return; }
  cgShow('Blackjack', 'The posse plays together against the dealer. Dealer stands on 17. Blackjack pays 3 to 2.');
  CGM.game = 'bjs'; bjMine = { tb, paidR: -1, bet: 0, betR: -1, lastSeen: TIME, key: '' }; cgPurse();
  emitEv({ t: 'bja', a: 'sit', tb }); cgMsg('Pulling up a stool…');
};
function bjSend(a, v) { emitEv({ t: 'bja', a, v, tb: bjMine.tb }); }
function bjsTick(dt) {
  if (!cgOpen() || CGM.game !== 'bjs') return;
  const T = bjTable(bjMine.tb), me = Net.me;
  bjMine.ka = (bjMine.ka || 0) - dt; if (bjMine.ka <= 0) { bjMine.ka = 3; bjSend('sit'); }   // keep my seat warm
  if (!T) { if (TIME - bjMine.lastSeen > 6) { if (bjMine.bet && bjMine.betR >= 0) { payOut(bjMine.bet); bjMine.bet = 0; } cgMsg('Waiting for the dealer… (the posse leader runs the table)'); } return; }
  bjMine.lastSeen = TIME;
  const [, r, ph, turn, dcards, seats] = T, mine = seats.find(s => s[0] === me);
  if (!mine) return;
  // pay out once per round
  if (ph === 'done' && bjMine.paidR !== r && mine[4] === 'paid') { bjMine.paidR = r; const pay = +mine[5] || 0; payOut(pay); if (pay > bjMine.bet && bjMine.bet) sfx.coin(); bjMine.bet = 0; }
  const key = JSON.stringify(T); if (key === bjMine.key) return; bjMine.key = key;
  const f = $('#cgfelt'); f.innerHTML = '';
  const d = dcards.map(n => n < 0 ? null : dec(n));
  f.appendChild(row('Dealer', d.map(c => c || { r: 2, s: 0 }), d.findIndex(c => !c), d.length ? (d.some(c => !c) ? '?' : String(bjVal(d))) : ''));
  for (const s of seats) {
    const who = s[0] === me ? 'You' : clean2(s[1], 16), hands = Array.isArray(s[3]) ? s[3] : [];
    if (!hands.length) { const el = row(who + (s[2] ? ` · $${s[2]}` : ''), [], -1, s[2] ? 'bet in' : '…'); if (s[0] === me) el.classList.add('me'); f.appendChild(el); continue; }
    hands.forEach((H, i) => {
      const h = (H[0] || []).map(dec), lab = who + (hands.length > 1 ? ` (hand ${i + 1})` : '') + ` · $${H[1]}` + (ph === 'play' && turn === s[0] && (hands.length === 1 || +s[6] === i) ? ' ◀' : '');
      const el = row(lab, h, -1, String(bjVal(h))); if (s[0] === me) el.classList.add('me'); f.appendChild(el);
    });
  }
  $('#cgbtns').innerHTML = '';
  if (ph === 'bet') {
    if (!mine[2]) { for (const b of [5, 10, 25, 50, 100]) cgBtn(`Bet $${b}`, () => { if (!takeBet(b)) return; bjMine.bet = b; bjMine.betR = r; bjSend('bet', b); cgMsg('Bet down. Waiting for the others…'); }, { dis: save.money < b }); cgMsg(seats.length > 1 ? 'Place your bet — the cards come out when everyone has bet.' : 'Place your bet.'); }
    else cgMsg(`Waiting for ${seats.filter(s => !s[2]).map(s => clean2(s[1], 16)).join(', ') || 'the dealer'}…`);
  } else if (ph === 'play') {
    if (turn === me && mine[4] === 'play') {
      const hands = mine[3] || [], hi = clamp(+mine[6] || 0, 0, Math.max(0, hands.length - 1)), H = hands[hi] || [[], 0], hc = (H[0] || []).map(dec), hb = +H[1] || 0;
      cgMsg(hands.length > 1 ? `Your hand ${hi + 1} — hit or stand?` : 'Your turn — hit or stand?');
      cgBtn('Hit', () => bjSend('hit')); cgBtn('Stand', () => bjSend('stand'));
      const pay = (what) => () => { if (save.money < hb) return; save.money -= hb; persist(); bjMine.bet += hb; cgPurse(); bjSend(what); };
      if (hc.length === 2) cgBtn(`Double down (+$${hb})`, pay('dbl'), { dis: save.money < hb });
      if (hands.length === 1 && canSplit(hc)) cgBtn(`Split (+$${hb})`, pay('split'), { dis: save.money < hb });
    } else cgMsg(mine[4] === 'out' ? 'Sitting this hand out — bet next round.' : `${clean2((seats.find(s => s[0] === turn) || [0, 'Someone'])[1], 16)} is playing…`);
  } else if (ph === 'dealer') cgMsg('The dealer turns his cards…');
  else if (ph === 'done') { const pay = +mine[5] || 0, bet = +mine[2] || 0; cgMsg(!bet ? 'Next round coming up.' : pay > bet ? `You win $${pay - bet}!` : pay === bet ? 'Push — your bet comes back.' : `You lose $${bet}.`, !bet ? '' : pay > bet ? 'win' : pay === bet ? '' : 'lose'); }
  cgBtn('Leave the table', closeOverlays, { ghost: true });
}
// called by closeOverlays before it hides the games
function cgLeave() {
  if (!cgOpen()) return;
  if (CGM.game === 'bjs') bjSend('leave');
  if (CGM.game === 'pool' && PO && PO.pvp && !PO.over) emitEv({ t: 'ppq', to: PO.pvp.id });
}

// ---------------- duels between posse members ----------------
let duelInv = null;   // { from, nm, t }
const DUEL_STAKE = 25;
function coopPrompt() {
  if (P.mounted || duel || chal || P.downed || myCarry() || BR) return '';
  if (townAt(P.x, P.z, 95) < 0 || interiorAt(P.x, P.z, P.y)) return '';
  const near = peersNear(9); if (!near.length) return '';
  const p = near.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0];
  if (duelInv && duelInv.from === p.id && TIME - duelInv.t < 45) { promptAct = () => acceptPvp(p.id); return `E — Accept ${p.nm}'s duel · $${DUEL_STAKE}`; }
  promptAct = () => { emitEv({ t: 'pdc', to: p.id }); toast(`You call out ${p.nm}`, 'They press E near you to accept'); }; return `E — Challenge ${p.nm} to a duel · $${DUEL_STAKE}`;
}
function acceptPvp(id) {
  const o = peerPos(id); if (!o) return; duelInv = null;
  let dx = P.x - o.x, dz = P.z - o.z, l = Math.hypot(dx, dz); if (l < 0.5) { dx = 1; dz = 0; l = 1; }
  dx /= l; dz /= l; const mx = (P.x + o.x) / 2, mz = (P.z + o.z) / 2, w = r2(R(2.6, 4.6));
  emitEv({ t: 'pda', to: id, m: [r2(mx), r2(mz)], d: [r2(dx), r2(dz)], w });
  startPvp(id, 1, mx, mz, dx, dz, w, false);
}
function startPvp(id, side, mx, mz, dx, dz, w, judge) {
  P.x = mx + dx * side * 7.5; P.z = mz + dz * side * 7.5; P.y = hAt(P.x, P.z); P.vx = P.vz = 0;
  const o = peerPos(id); if (!o) return;
  chal = { pvp: true, id, nm: peerName(id), x: mx - dx * side * 7.5, z: mz - dz * side * 7.5, y: P.y, yaw: 0, st: 'duel', t: 0, m: null, tw: Math.max(0, townAt(P.x, P.z, 120)) };
  P.yaw = Math.atan2(chal.x - P.x, chal.z - P.z); P.cy = P.yaw + R(0.1, 0.16) * (Math.random() < 0.5 ? -1 : 1); P.cp = R(-0.12, 0.08);
  duel = { ph: 0, t: 0, wait: w, react: 1e9, pvp: true, judge, mine: null, theirs: null };
  $('#duelui').classList.remove('hide'); $('#dtext').textContent = 'Ready…'; P.aim = false; P.clip[save.cur] = Math.max(1, P.clip[save.cur]); P.reload = 0;
  toast(`Duel with ${chal.nm}`, `Wait for DRAW, then shoot them · $${DUEL_STAKE} to the winner`);
}
// keep the opponent where they really are
function pvpChalTick() {
  if (!chal || !chal.pvp) return false;
  const o = peerPos(chal.id); if (!o) { endDuel('Your opponent rode off', 'The duel is off'); chal = null; return true; }
  chal.x = o.x; chal.y = o.y; chal.z = o.z;
  if (duel && duel.ph === 1 && duel.judge && duel.mine && (duel.theirs || duel.t - duel.t0 > 7)) pvpJudge();
  if (duel && duel.ph === 1 && !duel.mine && duel.t - duel.t0 > 6) { pvpResult({ rt: 0 }); $('#dtext').textContent = 'Missed…'; }
  if (duel && duel.t > duel.wait + 14) { endDuel('The duel fizzled out', 'No word from your opponent'); chal = null; }
  return true;
}
function pvpResult(r) {
  if (!duel || duel.mine) return; duel.mine = r;
  if (!duel.judge) emitEv({ t: 'pdr', to: chal.id, early: r.early ? 1 : 0, rt: r.rt || 0 });
}
function pvpEarly() { pvpResult({ early: true }); save.honor = clamp(save.honor - 10, 0, 100); persist(); $('#dtext').textContent = 'Too early!'; if (duel.judge) pvpJudge(); }
function pvpHit() { if (!duel || duel.mine) return; pvpResult({ rt: Math.max(0.01, duel.t - duel.t0) }); $('#dtext').textContent = 'Hit!'; }
function pvpJudge() {
  const a = duel.mine || {}, b = duel.theirs || {}, me = Net.me, them = chal.id;
  let w = '';
  if (a.early && !b.early) w = them; else if (b.early && !a.early) w = me;
  else if (!a.early && !b.early) { const ta = a.rt || 1e9, tb = b.rt || 1e9; if (ta < 1e9 || tb < 1e9) w = ta <= tb ? me : them; }
  emitEv({ t: 'pdo', to: them, w });
  pvpOutcome(w);
}
function pvpOutcome(w) {
  if (!chal || !chal.pvp) return; const nm = chal.nm, me = Net.me;
  if (w === me) { addMoney(DUEL_STAKE); save.honor = clamp(save.honor + 3, 0, 100); persist(); slowT = 1.2; sfx.coin(); endDuel(`You outdrew ${nm}`, `$${DUEL_STAKE} from their purse`); }
  else if (w) { const pay = Math.min(DUEL_STAKE, save.money); save.money -= pay; persist(); P.hp = Math.min(P.hp, 18); P.lastHurt = TIME; shake = 1; sfx.hurt(); endDuel(`${nm} outdrew you`, `Winged, not killed · you pay $${pay}`); }
  else endDuel('Nobody won', 'Both of you missed, or both drew early');
  feed(w === me ? `You beat ${nm} in a duel` : w ? `${nm} beat you in a duel` : `Your duel with ${nm} was a wash`);
  chal = null;
}
function duelEv(from, ev, mine, toMe) {
  if (mine || !toMe) return;
  if (ev.t === 'pdc') { duelInv = { from, nm: peerName(from), t: TIME }; toast(`${duelInv.nm} calls you out!`, `Walk up to them and press E to accept the duel · $${DUEL_STAKE}`); sfx.bell(); }
  else if (ev.t === 'pda') { if (duel || chal || P.mounted) return; const m = ev.m || [], d = ev.d || []; if (m.length < 2 || d.length < 2) return; startPvp(from, -1, +m[0], +m[1], +d[0], +d[1], clamp(+ev.w || 3, 1.5, 6), true); }
  else if (ev.t === 'pdr') { if (duel && duel.pvp && chal && chal.id === from) { duel.theirs = { early: !!ev.early, rt: +ev.rt || 0 }; if (duel.judge && ev.early) pvpJudge(); } }
  else if (ev.t === 'pdo') { if (chal && chal.pvp && chal.id === from) pvpOutcome(String(ev.w || '')); }
}

// ---------------- the saloon drunk ----------------
let BR = null, brT = R(45, 100);
const DRUNKS = ['Whiskey Pete', 'Big Ugly Ned', 'Sloshed Sully', 'Red-Eye Rufus', 'Knuckles McGee', 'Barrelhouse Bill'];
const brawlFlag = () => BR && BR.st === 'fight' ? (TIME - (P.punchT || -9) < 0.2 ? 2 : 1) : 0;
function brawlPose(m, flag) {
  const u = m.userData; const fists = flag > 0;
  if (u.gR) u.gR.visible = !fists; if (u.gL) u.gL.visible = !fists;
  if (!fists) return;
  u.aL.rotation.set(-1.75, 0, 0.45); u.aR.rotation.set(flag === 2 ? -1.57 : -1.75, 0, flag === 2 ? 0 : -0.45);
}
function saloonHere() { const I = interiorAt(P.x, P.z, P.y); return I && I.ty === 'SALOON' ? I : null; }
function updBrawl(dt) {
  if (!BR) {
    if (state !== 'play' || duel || chal || P.mounted || P.downed || uiOpen() || DE.on) return;
    const I = saloonHere(); if (!I) return;
    brT -= dt; if (brT > 0) return; brT = R(150, 320);
    const [x, z] = I.toW(0, I.hd + 2.5), m = npcMan(Object.assign(KITS.patron(), { shirt: '#9a6a4a', hat: '#4a3a2a', beard: '#5a3a20' }));
    BR = { m, x, z, y: I.y, yaw: 0, hp: 100, st: 'in', t: 0, cd: 1.6, wind: 0, stag: 0, sway: R(0, 6), nm: rpick(DRUNKS), I };
    toast(`${BR.nm} staggers in`, '"You lookin\' at me?" — fists up! Click to punch · hold right-click to block'); sfx.thud();
    return;
  }
  const b = BR; b.t += dt; b.sway += dt;
  const dx = P.x - b.x, dz = P.z - b.z, d = Math.hypot(dx, dz) || 1;
  if (b.st === 'in' || b.st === 'fight') {
    if (d > 28 || P.mounted || P.downed || state !== 'play') { b.st = 'leave'; b.t = 0; feed(`${b.nm} loses interest and wanders off`); }
  }
  let spd = 0;
  if (b.st === 'in') { b.yaw = angLerp(b.yaw, Math.atan2(dx, dz) + Math.sin(b.sway * 1.7) * 0.4, ease(4, dt)); if (d > 1.4) spd = 1.9; else { b.st = 'fight'; b.t = 0; } }
  else if (b.st === 'fight') {
    b.yaw = angLerp(b.yaw, Math.atan2(dx, dz), ease(6, dt));
    if (b.stag > 0) b.stag -= dt; else if (d > 1.5) spd = 2.4;
    if (b.wind > 0) { b.wind -= dt; if (b.wind <= 0) {
      b.cd = R(1.3, 2.2);
      if (d < 1.9) {
        const block = P.aim, dmg = block ? 2 : R(7, 11); P.hp -= dmg; P.lastHurt = TIME; P.combatT = TIME; shake = Math.min(1, shake + (block ? 0.15 : 0.45)); sfx.thud(); P.vx += dx / d * (block ? 1.5 : 4); P.vz += dz / d * (block ? 1.5 : 4);
        if (block) feed('Blocked!');
        if (P.hp <= 12) { const take = Math.min(20, save.money); save.money -= take; P.hp = 30; persist(); toast('Knocked flat', `${b.nm} laughs and helps himself to $${take} from your pocket`); b.st = 'leave'; b.t = 0; }
      } else nz(0.15, 900, 300, 0.12, 'bandpass', 2);
    } }
    else if (b.stag <= 0 && d < 1.9 && (b.cd -= dt) <= 0) b.wind = 0.55;
  }
  else if (b.st === 'leave') { const [ox, oz] = b.I.toW(0, b.I.hd + 6); const a = Math.atan2(ox - b.x, oz - b.z); b.yaw = angLerp(b.yaw, a, ease(4, dt)); spd = 1.6; if (b.t > 9) b.st = 'gone'; }
  else if (b.st === 'down') { if (b.t > 18) b.st = 'gone'; }
  if (b.st === 'gone') { scene.remove(b.m); BR = null; return; }
  if (spd) { const sx = Math.sin(b.yaw), sz = Math.cos(b.yaw); b.x += sx * spd * dt; b.z += sz * spd * dt; const q = { x: b.x, z: b.z, y: b.y }; collide(q, 0.35); b.x = q.x; b.z = q.z; }
  b.kx = (b.kx || 0) * Math.pow(0.02, dt); b.x += (b.kx || 0) * dt; b.kz = (b.kz || 0) * Math.pow(0.02, dt); b.z += (b.kz || 0) * dt;
  const fy = floorAt(b.x, b.z, b.y + 1); b.y = Math.max(hAt(b.x, b.z), fy > -1e8 ? fy : -1e9);
  const m = b.m; m.position.set(b.x, b.y + (b.st === 'down' ? 0.25 : 0), b.z); m.rotation.order = 'YXZ';
  if (b.st === 'down') { m.rotation.set(-Math.PI / 2, b.yaw, 0); return; }
  m.rotation.set(Math.sin(b.sway * 2.1) * 0.06, b.yaw, Math.sin(b.sway * 1.3) * 0.12 + (b.stag > 0 ? -0.25 : 0));
  animMan(m, dt, { spd });
  if (b.st === 'fight') { const u = m.userData; u.aL.rotation.set(-1.6, 0, 0.4); u.aR.rotation.set(b.wind > 0 ? -2.8 : b.wind < 0.05 && b.cd > 0.8 ? -1.57 : -1.6, 0, b.wind > 0 ? -0.2 : -0.4); }
}
function brawlActive() { return !!BR && (BR.st === 'fight' || BR.st === 'in') && Math.hypot(BR.x - P.x, BR.z - P.z) < 8; }
function punch() {
  if (TIME - (P.punchT || -9) < 0.42) return; P.punchT = TIME; P.lastFire = TIME;
  const b = BR, dx = b.x - P.x, dz = b.z - P.z, d = Math.hypot(dx, dz), face = Math.abs(wrapA(Math.atan2(dx, dz) - P.cy));
  if (d < 2.0 && face < 1.0 && b.st !== 'down') {
    const dmg = R(14, 22) * (b.wind > 0 ? 1.4 : 1); b.hp -= dmg; b.stag = 0.35; b.wind = 0; b.cd = Math.max(b.cd, 0.6); b.kx = dx / d * 3; b.kz = dz / d * 3; b.st = 'fight';
    sfx.thud(); shake = Math.min(1, shake + 0.15); b.m.userData.st = 0.32;
    if (b.hp <= 0) { b.st = 'down'; b.t = 0; const pay = Math.round(R(15, 40)); addMoney(pay); save.honor = clamp(save.honor + 3, 0, 100); persist(); slowT = 1.0; sfx.coin(); banner('Out cold!', `${b.nm} hits the floor · the saloon cheers · $${pay} from his pockets`); emitEv({ t: 'brw', nm: b.nm }); }
  } else nz(0.12, 1800, 600, 0.1, 'bandpass', 2);
}
// posse members see the drunk the others are fighting
const BRV = new Map();
function updRemoteBrawl(dt) {
  for (const [id, r] of Net.peers) {
    const a = r.s && r.s.br; let v = BRV.get(id);
    if (!Array.isArray(a) || a.length < 5) { if (v) { scene.remove(v.m); BRV.delete(id); } continue; }
    if (!v) { v = { m: npcMan(Object.assign(KITS.patron(), { shirt: '#9a6a4a', hat: '#4a3a2a', beard: '#5a3a20' })), x: +a[0], y: +a[1], z: +a[2], yaw: +a[3] }; BRV.set(id, v); }
    const k = ease(12, dt); v.x = lerp(v.x, +a[0], k); v.y = lerp(v.y, +a[1], k); v.z = lerp(v.z, +a[2], k); v.yaw = angLerp(v.yaw, +a[3], k);
    v.m.position.set(v.x, v.y + (+a[4] === 2 ? 0.25 : 0), v.z); v.m.rotation.order = 'YXZ'; v.m.rotation.set(+a[4] === 2 ? -Math.PI / 2 : 0, v.yaw, 0);
    if (+a[4] !== 2) { animMan(v.m, dt, { spd: 0 }); const u = v.m.userData; u.aL.rotation.set(-1.6, 0, 0.4); u.aR.rotation.set(+a[4] === 1 ? -2.8 : -1.6, 0, -0.4); }
  }
  for (const id of [...BRV.keys()]) if (!Net.peers.has(id)) { scene.remove(BRV.get(id).m); BRV.delete(id); }
}

// ---------------- hooks ----------------
function coopEv(from, ev, mine, toMe) {
  switch (ev.t) {
    case 'ppc': case 'ppa': case 'pst': case 'psh': case 'prs': case 'ppq': poolEv(from, ev, mine, toMe); return true;
    case 'pdc': case 'pda': case 'pdr': case 'pdo': duelEv(from, ev, mine, toMe); return true;
    case 'bja': if (isHost()) bjHost(from, ev); return true;
    case 'brw': if (!mine) feed(`${nameOf(from)} knocked out ${clean2(ev.nm, 30)} in a saloon brawl`); return true;
  }
  return false;
}
function updCoop(dt) {
  bjTick(dt); bjsTick(dt); updBrawl(dt); updRemoteBrawl(dt);
  if (cgOpen() && CGM.game === 'pool' && PO && PO.pvp && !PO.over && !Net.peers.has(PO.pvp.id)) { PO.over = true; payOut(CGM.bet); cgMsg(`${PO.who} left the posse — your stake comes back.`); $('#cgbtns').innerHTML = ''; cgBtn('Leave the table', closeOverlays, { ghost: true }); }
}
