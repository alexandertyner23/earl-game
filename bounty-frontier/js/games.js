'use strict';
// ============================================================
// Bounty Frontier · saloon games
// Blackjack against the dealer, five-card draw against a gambler, and eight-ball pool against a stranger.
// All three take real money from your purse. Played in an overlay (#cg); nothing here is shared in co-op.
// ============================================================
const SUITS = ['♠', '♥', '♦', '♣'], RANKS = ['', '', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
function newDeck(n = 1) { const d = []; for (let k = 0; k < n; k++) for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) d.push({ r, s }); for (let i = d.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; } return d; }
function cardEl(c, hidden, cls = '') {
  const e = document.createElement('div'); e.className = 'pc ' + cls;
  if (hidden) { e.classList.add('back'); return e; }
  if (c.s === 1 || c.s === 2) e.classList.add('red');
  e.innerHTML = `<b>${RANKS[c.r]}</b><i>${SUITS[c.s]}</i><b class="r">${RANKS[c.r]}</b>`;
  return e;
}
const CGM = { game: null, busy: false, bet: 0, timers: [] };
const cgOpen = () => !$('#cg').classList.contains('hide');
function cgLater(ms, fn) { const t = setTimeout(() => { CGM.timers = CGM.timers.filter(x => x !== t); if (cgOpen()) fn(); }, ms); CGM.timers.push(t); }
function cgStop() { for (const t of CGM.timers) clearTimeout(t); CGM.timers = []; CGM.busy = false; poolStop(); }
function cgShow(title, sub) { cgStop(); $('#cgtitle').textContent = title; $('#cgsub').textContent = sub; $('#cgmsg').textContent = ''; $('#cgfelt').innerHTML = ''; $('#cgbtns').innerHTML = ''; $('#cgpool').classList.add('hide'); $('#cgfelt').classList.remove('hide'); openOverlay('#cg'); }
function cgMsg(t, kind = '') { const m = $('#cgmsg'); m.textContent = t; m.className = kind; }
function cgPurse() { $('#cgpurse').textContent = `Your purse: $${save.money}`; }
function cgBtn(label, fn, { dis = false, ghost = false } = {}) { const b = document.createElement('button'); b.textContent = label; if (ghost) b.className = 'ghost'; b.disabled = dis; b.onclick = () => { if (!CGM.busy) fn(); }; $('#cgbtns').appendChild(b); return b; }
function takeBet(b) { if (save.money < b) { toast('Not enough money', `That stake is $${b}`); return false; } save.money -= b; persist(); CGM.bet = b; sfx.coin(); cgPurse(); return true; }
function payOut(v) { if (v > 0) addMoney(v); cgPurse(); }
function betRow(stakes, start) {
  $('#cgbtns').innerHTML = '';
  for (const b of stakes) cgBtn(`Bet $${b}`, () => start(b), { dis: save.money < b });
  cgBtn('Leave the table', closeOverlays, { ghost: true });
}
function row(label, cards, hideIdx = -1, extra = '') {
  const r = document.createElement('div'); r.className = 'cgrow';
  const h = document.createElement('div'); h.className = 'cglab'; h.textContent = label; r.appendChild(h);
  const c = document.createElement('div'); c.className = 'cghand'; cards.forEach((k, i) => c.appendChild(cardEl(k, i === hideIdx))); r.appendChild(c);
  if (extra) { const x = document.createElement('div'); x.className = 'cgval'; x.textContent = extra; r.appendChild(x); }
  return r;
}

// ---------------- blackjack ----------------
function bjVal(h) { let v = 0, a = 0; for (const c of h) { if (c.r === 14) { v += 11; a++; } else v += Math.min(10, c.r); } while (v > 21 && a) { v -= 10; a--; } return v; }
const bjBJ = h => h.length === 2 && bjVal(h) === 21;
const canSplit = h => h.length === 2 && h[0].r === h[1].r;
// the player's hands: one, or two after a split; hi is the hand being played
let BJ = null;
function openBlackjack() {
  cgShow('Blackjack', 'Beat the dealer without going over 21. Dealer stands on 17. Blackjack pays 3 to 2. Split a pair into two hands.');
  CGM.game = 'bj'; BJ = { ph: 'bet', hands: [], hi: 0, d: [], deck: newDeck(4) }; cgPurse(); bjDraw(); betRow([5, 10, 25, 50, 100], bjStart);
  cgMsg('Place your bet, partner.');
}
function bjDraw() {
  const f = $('#cgfelt'); f.innerHTML = '';
  const hide = BJ.ph === 'play' ? 1 : -1;
  f.appendChild(row('Dealer', BJ.d, hide, BJ.d.length ? (hide === 1 ? '?' : String(bjVal(BJ.d))) : ''));
  if (!BJ.hands.length) { f.appendChild(row('You', [], -1, '')); return; }
  BJ.hands.forEach((H, i) => {
    const lab = (BJ.hands.length > 1 ? `Hand ${i + 1}` : 'You') + ` · $${H.b}` + (BJ.ph === 'play' && BJ.hands.length > 1 && i === BJ.hi ? ' ◀' : '');
    const el = row(lab, H.c, -1, String(bjVal(H.c))); el.classList.add('me'); f.appendChild(el);
  });
}
function bjCard() { if (BJ.deck.length < 15) BJ.deck = newDeck(4); return BJ.deck.pop(); }
function bjStart(b) {
  if (!takeBet(b)) return;
  BJ.ph = 'play'; BJ.hands = [{ c: [bjCard(), bjCard()], b }]; BJ.hi = 0; BJ.d = [bjCard(), bjCard()]; sfx.card && sfx.card();
  if (bjBJ(BJ.hands[0].c) || bjBJ(BJ.d)) { bjEnd(); return; }
  bjDraw(); bjActions();
}
const bjHand = () => BJ.hands[BJ.hi];
function bjActions() {
  $('#cgbtns').innerHTML = ''; const H = bjHand();
  cgMsg(BJ.hands.length > 1 ? `Hand ${BJ.hi + 1} — hit or stand?` : 'Hit or stand?');
  cgBtn('Hit', () => { H.c.push(bjCard()); sfx.card && sfx.card(); bjDraw(); if (bjVal(H.c) >= 21) bjNextHand(); else bjActions(); });
  cgBtn('Stand', bjNextHand);
  if (H.c.length === 2) cgBtn(`Double down (+$${H.b})`, () => { if (save.money < H.b) return; save.money -= H.b; persist(); H.b *= 2; cgPurse(); H.c.push(bjCard()); sfx.card && sfx.card(); bjDraw(); bjNextHand(); }, { dis: save.money < H.b });
  if (BJ.hands.length === 1 && canSplit(H.c)) cgBtn(`Split (+$${H.b})`, () => {
    if (save.money < H.b) return; save.money -= H.b; persist(); cgPurse();
    const aces = H.c[0].r === 14, two = { c: [H.c.pop(), bjCard()], b: H.b }; H.c.push(bjCard()); BJ.hands.push(two); sfx.card && sfx.card(); bjDraw();
    if (aces) { BJ.hi = 1; bjNextHand(); cgMsg('Split aces get one card each.'); return; }   // split aces: one card each, no more
    if (bjVal(H.c) === 21) bjNextHand(); else bjActions();
  }, { dis: save.money < H.b });
}
function bjNextHand() {
  if (BJ.hi < BJ.hands.length - 1) { BJ.hi++; const H = bjHand(); bjDraw(); if (bjVal(H.c) === 21) bjNextHand(); else bjActions(); return; }
  if (BJ.hands.every(H => bjVal(H.c) > 21)) { bjEnd(); return; }   // all bust: the dealer needn't draw
  bjStand();
}
function bjStand() {
  BJ.ph = 'dealer'; $('#cgbtns').innerHTML = ''; bjDraw(); CGM.busy = true; cgMsg('The dealer turns his card…');
  const step = () => { if (bjVal(BJ.d) < 17) { BJ.d.push(bjCard()); sfx.card && sfx.card(); bjDraw(); cgLater(650, step); } else { CGM.busy = false; bjEnd(); } };
  cgLater(650, step);
}
// what one hand pays back (stake included); a natural only counts on an unsplit hand
function bjPay(c, b, d, split) {
  const p = bjVal(c), dv = bjVal(d), pbj = !split && bjBJ(c), dbj = bjBJ(d);
  if (pbj && !dbj) return Math.round(b * 2.5); if (dbj && !pbj) return 0; if (pbj && dbj) return b;
  if (p > 21) return 0; if (dv > 21 || p > dv) return b * 2; return p === dv ? b : 0;
}
function bjEnd() {
  BJ.ph = 'done'; bjDraw();
  const split = BJ.hands.length > 1, d = bjVal(BJ.d); let pay = 0, staked = 0; const parts = [];
  BJ.hands.forEach((H, i) => {
    const v = bjVal(H.c), back = bjPay(H.c, H.b, BJ.d, split); pay += back; staked += H.b;
    const res = back > H.b ? (!split && bjBJ(H.c) ? 'blackjack!' : `wins $${back - H.b}`) : back === H.b ? 'push' : v > 21 ? `busts with ${v}` : `loses $${H.b}`;
    parts.push((split ? `Hand ${i + 1} ` : '') + res);
  });
  payOut(pay); const net = pay - staked, kind = net > 0 ? 'win' : net < 0 ? 'lose' : '';
  const head = bjBJ(BJ.d) ? 'Dealer has blackjack. ' : d > 21 ? `Dealer busts with ${d}. ` : `Dealer has ${d}. `;
  if (net > 0) sfx.coin();
  cgMsg(head + parts.join(' · ') + (split ? ` — ${net > 0 ? `up $${net}` : net < 0 ? `down $${-net}` : 'even'}.` : '.'), kind);
  betRow([5, 10, 25, 50, 100], bjStart);
}

// ---------------- five-card draw ----------------
const HANDS = ['High card', 'One pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
function pkEval(h) {
  const rs = h.map(c => c.r).sort((a, b) => b - a), cnt = {}; for (const r of rs) cnt[r] = (cnt[r] || 0) + 1;
  const groups = Object.entries(cnt).map(([r, n]) => [n, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const flush = h.every(c => c.s === h[0].s);
  let uniq = [...new Set(rs)], straight = 0;
  if (uniq.length === 5) { if (uniq[0] - uniq[4] === 4) straight = uniq[0]; else if (uniq.join() === '14,5,4,3,2') straight = 5; }
  const tb = groups.map(g => g[1]);
  if (straight && flush) return [8, straight];
  if (groups[0][0] === 4) return [7, ...tb];
  if (groups[0][0] === 3 && groups[1][0] === 2) return [6, ...tb];
  if (flush) return [5, ...rs];
  if (straight) return [4, straight];
  if (groups[0][0] === 3) return [3, ...tb];
  if (groups[0][0] === 2 && groups[1][0] === 2) return [2, ...tb];
  if (groups[0][0] === 2) return [1, ...tb];
  return [0, ...rs];
}
function pkCmp(a, b) { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; }
function pkName(e) { const n = HANDS[e[0]]; if (e[0] === 1 || e[0] === 3 || e[0] === 7) return `${n}, ${RANKS[e[1]]}s`; if (e[0] === 0) return `${RANKS[e[1]]} high`; return n; }
// which cards the gambler keeps: anything that makes his hand, four to a flush, or his two best cards
function pkKeep(h) {
  const e = pkEval(h);
  if (e[0] >= 4) return h.map(() => true);
  if (e[0] >= 1) { const cnt = {}; for (const c of h) cnt[c.r] = (cnt[c.r] || 0) + 1; return h.map(c => cnt[c.r] >= 2); }
  for (let s = 0; s < 4; s++) if (h.filter(c => c.s === s).length === 4) return h.map(c => c.s === s);
  const top = h.map(c => c.r).sort((a, b) => b - a).slice(0, 2); let k = 0; return h.map(c => top.includes(c.r) && k++ < 2);
}
const GAMBLERS = ['Doc Hollis', 'Lady Faro', 'Slick Morgan', 'Ace Delaney', 'Three-Finger Jack', 'Widow Pearl'];
let PK = null;
function openPoker() {
  cgShow('Five-card draw', 'Ante up, swap up to three cards, then raise or show. Best hand takes the pot.');
  CGM.game = 'pk'; PK = { ph: 'ante', p: [], o: [], sel: [], who: rpick(GAMBLERS), deck: null }; cgPurse(); pkDraw();
  betRow([5, 10, 25, 50], pkStart); cgMsg(`${PK.who} shuffles the deck. "Ante up, stranger."`);
}
function pkDraw() {
  const f = $('#cgfelt'); f.innerHTML = '';
  const show = PK.ph === 'done';
  f.appendChild(row(PK.who, PK.o, -1, show && PK.o.length ? pkName(pkEval(PK.o)) : ''));
  if (!show) f.lastChild.querySelectorAll('.pc').forEach(e => { e.className = 'pc back'; e.innerHTML = ''; });
  const r = row('You' + (PK.ph !== 'ante' ? ` · $${CGM.bet} in` : ''), PK.p, -1, PK.p.length ? pkName(pkEval(PK.p)) : '');
  if (PK.ph === 'draw') r.querySelectorAll('.pc').forEach((e, i) => {
    e.classList.add('pick'); if (PK.sel[i]) e.classList.add('sel');
    e.onclick = () => { if (!PK.sel[i] && PK.sel.filter(Boolean).length >= 3) { cgMsg('You can swap three cards at most.'); return; } PK.sel[i] = !PK.sel[i]; pkDraw(); pkDrawBtns(); };
  });
  f.appendChild(r);
}
function pkStart(b) {
  if (!takeBet(b)) return;
  PK.deck = newDeck(); PK.p = [0, 1, 2, 3, 4].map(() => PK.deck.pop()); PK.o = [0, 1, 2, 3, 4].map(() => PK.deck.pop()); PK.sel = [false, false, false, false, false]; PK.ph = 'draw'; PK.ante = b;
  sfx.card && sfx.card(); pkDraw(); pkDrawBtns(); cgMsg('Click the cards you want to throw away (up to three), then draw.');
}
function pkDrawBtns() {
  $('#cgbtns').innerHTML = ''; const n = PK.sel.filter(Boolean).length;
  cgBtn(n ? `Draw ${n} new card${n > 1 ? 's' : ''}` : 'Stand pat (keep all five)', pkSwap);
}
function pkSwap() {
  PK.p = PK.p.map((c, i) => PK.sel[i] ? PK.deck.pop() : c);
  const keep = pkKeep(PK.o); let swapped = 0; PK.o = PK.o.map((c, i) => keep[i] || swapped >= 3 ? c : (swapped++, PK.deck.pop()));
  PK.ph = 'bet'; sfx.card && sfx.card(); pkDraw();
  cgMsg(`${PK.who} takes ${swapped || 'no'} card${swapped === 1 ? '' : 's'}${swapped ? '' : ' — standing pat'}. Raise, show or fold?`);
  $('#cgbtns').innerHTML = '';
  cgBtn(`Raise $${PK.ante}`, () => pkRaise(), { dis: save.money < PK.ante });
  cgBtn('Show your cards', () => pkShow());
  cgBtn('Fold', () => { PK.ph = 'done'; pkDraw(); cgMsg(`You fold. ${PK.who} rakes in your $${CGM.bet}.`, 'lose'); betRow([5, 10, 25, 50], pkStart); }, { ghost: true });
}
function pkRaise() {
  save.money -= PK.ante; persist(); CGM.bet += PK.ante; cgPurse(); sfx.coin();
  const e = pkEval(PK.o), strong = e[0] >= 2 || (e[0] === 1 && e[1] >= 11);
  const callP = e[0] >= 2 ? 1 : e[0] === 1 ? (e[1] >= 11 ? 0.9 : 0.55) : 0.15;
  CGM.busy = true; cgMsg(`${PK.who} studies you…`); $('#cgbtns').innerHTML = '';
  cgLater(1100, () => {
    CGM.busy = false;
    if (Math.random() < callP || strong) { cgMsg(`${PK.who} calls.`); cgLater(700, pkShow); }
    else { PK.ph = 'done'; pkDraw(); payOut(CGM.bet + PK.ante); sfx.coin(); cgMsg(`${PK.who} folds! You take his ante — $${PK.ante} profit.`, 'win'); betRow([5, 10, 25, 50], pkStart); }
  });
}
function pkShow() {
  PK.ph = 'done'; pkDraw();
  const a = pkEval(PK.p), b = pkEval(PK.o), c = pkCmp(a, b);
  if (c > 0) { payOut(CGM.bet * 2); sfx.coin(); cgMsg(`Your ${pkName(a).toLowerCase()} beats ${pkName(b).toLowerCase()}. You win $${CGM.bet}!`, 'win'); }
  else if (c < 0) cgMsg(`${PK.who}'s ${pkName(b).toLowerCase()} beats your ${pkName(a).toLowerCase()}. You lose $${CGM.bet}.`, 'lose');
  else { payOut(CGM.bet); cgMsg('Dead even — split pot. Your money comes back.'); }
  betRow([5, 10, 25, 50], pkStart);
}

// ---------------- eight-ball pool ----------------
const PL = { W: 720, H: 360, M: 34, r: 10, pr: 19 };
const POOL_COL = ['#f4f0e4', '#e8b72f', '#2a4ac8', '#c82a2a', '#6a2a9a', '#e8782a', '#2a8a4a', '#7a1a1a', '#111111'];
let PO = null, poolRAF = 0;
const SHARKS = ['Slick Eddie', 'Cue-Ball Kate', 'Fast Lou', 'Dutch Henley', 'Minnesota Pete'];
function openPool() {
  cgShow('Eight-ball', 'Sink all of your group (solids or stripes), then the 8. Sink the 8 early and you lose.');
  CGM.game = 'pool'; $('#cgfelt').classList.add('hide'); $('#cgpool').classList.remove('hide'); cgPurse();
  PO = null; poolDrawIdle(); betRow([10, 25, 50, 100], poolStart);
  CGM.shark = rpick(SHARKS); cgMsg(`${CGM.shark} chalks a cue. "Fancy a game for money?"`);
}
function poolPockets() { const { W, H, M } = PL; return [[M, M], [M + W / 2, M - 4], [M + W, M], [M, M + H], [M + W / 2, M + H + 4], [M + W, M + H]]; }
function poolOrder() { const o = [1, 9, 2, 10, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15].sort(() => Math.random() - 0.5); o.splice(4, 0, 8); return o; }
function poolStart(b) { if (!takeBet(b)) return; poolSetup(poolOrder(), 'you', null); }
// pvp: { id, nm } of the posse member across the table, or null for the stranger
function poolSetup(order, turn, pvp) {
  const { W, H, M, r } = PL, balls = [{ n: 0, x: M + W * 0.25, y: M + H / 2, vx: 0, vy: 0, in: false }];
  let k = 0; const ax = M + W * 0.72, ay = M + H / 2, dx = r * 1.75, dy = r * 1.01;
  for (let c = 0; c < 5; c++) for (let i = 0; i <= c; i++) balls.push({ n: order[k++], x: ax + c * dx, y: ay + (i - c / 2) * 2 * dy, vx: 0, vy: 0, in: false });
  PO = { balls, turn, pvp, grp: { you: null, them: null }, who: pvp ? pvp.nm : CGM.shark || 'The stranger', aim: { x: ax, y: ay }, charging: false, pow: 0, moving: false, shot: null, over: false };
  $('#cgbtns').innerHTML = ''; cgBtn('Give up (lose the bet)', () => { if (PO.pvp) emitEv({ t: 'ppq', to: PO.pvp.id }); poolEnd(false, 'You hand over the money.'); }, { ghost: true });
  cgMsg(turn === 'you' ? 'Your break. Move the mouse to aim; hold the mouse button to build power, let go to shoot.' : `${PO.who} breaks…`);
  poolLoop();
}
const poolSnap = () => PO.balls.map(b => [r2(b.x), r2(b.y), b.in ? 1 : 0]);
function poolApply(sn) { if (!Array.isArray(sn)) return; PO.balls.forEach((b, i) => { const a = sn[i]; if (!Array.isArray(a)) return; b.x = +a[0]; b.y = +a[1]; b.in = !!a[2]; b.vx = b.vy = 0; }); }
const grpOf = n => n === 0 || n === 8 ? null : n < 8 ? 'solids' : 'stripes';
const left = g => PO.balls.filter(b => !b.in && grpOf(b.n) === g).length;
function poolStop() { if (poolRAF) cancelAnimationFrame(poolRAF); poolRAF = 0; }
let poolLast = 0;
function poolLoop() {
  poolStop(); poolLast = performance.now();
  const tick = now => { if (!cgOpen() || CGM.game !== 'pool' || !PO) { poolRAF = 0; return; } const dt = Math.min(0.05, (now - poolLast) / 1000); poolLast = now; poolStep(dt); poolRender(); poolRAF = requestAnimationFrame(tick); };
  poolRAF = requestAnimationFrame(tick);
}
function poolStep(dt) {
  if (PO.charging) PO.pow = (Math.sin((performance.now() - PO.chargeT) / 1000 * 2.6 - Math.PI / 2) + 1) / 2;
  if (!PO.moving) return;
  const { W, H, M, r, pr } = PL, pk = poolPockets(), n = 8, h = dt / n;
  for (let s = 0; s < n; s++) {
    for (const b of PO.balls) {
      if (b.in) continue; b.x += b.vx * h; b.y += b.vy * h;
      const sp = Math.hypot(b.vx, b.vy); if (sp > 0) { const ns = Math.max(0, sp - (60 + sp * 0.55) * h); b.vx *= ns / sp; b.vy *= ns / sp; }
      for (const [px, py] of pk) if (Math.hypot(b.x - px, b.y - py) < pr) { b.in = true; b.vx = b.vy = 0; PO.shot.pot.push(b.n); sfx.pocket && sfx.pocket(); break; }
      if (b.in) continue;
      if (b.x < M + r) { b.x = M + r; b.vx = Math.abs(b.vx) * 0.78; } if (b.x > M + W - r) { b.x = M + W - r; b.vx = -Math.abs(b.vx) * 0.78; }
      if (b.y < M + r) { b.y = M + r; b.vy = Math.abs(b.vy) * 0.78; } if (b.y > M + H - r) { b.y = M + H - r; b.vy = -Math.abs(b.vy) * 0.78; }
    }
    const bs = PO.balls;
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j]; if (a.in || b.in) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * r || d === 0) continue;
      const nx = dx / d, ny = dy / d, ov = (2 * r - d) / 2; a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rel <= 0) continue;
      const imp = rel * 0.97; a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
      if (PO.shot.first == null) { if (a.n === 0) PO.shot.first = b.n; else if (b.n === 0) PO.shot.first = a.n; }
      if (rel > 120 && sfx.clack) sfx.clack(Math.min(1, rel / 900));
    }
  }
  if (PO.balls.every(b => b.in || Math.hypot(b.vx, b.vy) < 4)) { for (const b of PO.balls) b.vx = b.vy = 0; PO.moving = false; poolResolve(); }
}
function poolShoot(ang, speed, remote) {
  if (PO.pvp && !remote) emitEv({ t: 'psh', to: PO.pvp.id, a: Math.round(ang * 1e5) / 1e5, s: Math.round(speed), b: poolSnap() });
  const c = PO.balls[0]; c.vx = Math.cos(ang) * speed; c.vy = Math.sin(ang) * speed; PO.moving = true; PO.shot = { pot: [], first: null, by: PO.turn, remote: !!remote }; sfx.clack && sfx.clack(Math.min(1, speed / 1200));
}
function poolResolve() {
  const s = PO.shot, me = s.by, other = me === 'you' ? 'them' : 'you', cue = PO.balls[0];
  if (s.remote) { cgMsg(`${PO.who} is chalking up…`); return; }   // the shooter's game decides; its verdict arrives as 'prs'
  // every line is written twice: for this player, and for the posse member watching
  const I_ = me === 'you', nm = PO.who, me3 = save.name || 'Your partner';
  const who = (mine, theirs) => I_ ? [mine, theirs] : [theirs, mine];
  const scratch = s.pot.includes(0) || s.first == null;
  let wrong = false; const g = PO.grp[me];
  if (g && s.first != null) { const target = left(g) === 0 ? 'eight' : g; wrong = target === 'eight' ? s.first !== 8 : grpOf(s.first) !== g; }
  if (s.pot.includes(8)) {
    const win = g && left(g) === 0 && !scratch && !wrong, iWin = me === 'you' ? win : !win;
    const why = win ? (I_ ? ['You sink the 8-ball.', `${me3} sinks the 8-ball.`] : [`${nm} sinks the 8-ball.`, 'You sink the 8-ball.'])
      : (I_ ? [`You sank the 8-ball too early${scratch ? ' and scratched' : ''}.`, `${me3} sank the 8-ball too early.`] : [`${nm} sank the 8-ball too early.`, 'You sank the 8-ball too early.']);
    if (PO.pvp) emitEv({ t: 'prs', to: PO.pvp.id, b: poolSnap(), over: iWin ? 2 : 1, m: why[1] });
    poolEnd(iWin, why[0]);
    return;
  }
  if (!g) { const f = s.pot.find(n => grpOf(n)); if (f && !scratch) { PO.grp[me] = grpOf(f); PO.grp[other] = grpOf(f) === 'solids' ? 'stripes' : 'solids'; } }
  const mine = PO.grp[me], potOwn = mine && s.pot.some(n => grpOf(n) === mine);
  let m = ['', ''];
  if (scratch || wrong) {
    if (s.pot.includes(0)) { cue.in = false; cue.x = PL.M + PL.W * 0.25; cue.y = PL.M + PL.H / 2; for (let t = 0; t < 40 && PO.balls.some(b => b !== cue && !b.in && Math.hypot(b.x - cue.x, b.y - cue.y) < 2 * PL.r + 1); t++) cue.y += (t % 2 ? -1 : 1) * t * 3; }
    const f = scratch ? (s.pot.includes(0) ? 'Scratch! ' : 'Missed everything — foul. ') : 'Foul — wrong ball first. '; m = [f, f];
    PO.turn = other;
  } else if (potOwn) m = who('You sink one — shoot again. ', `${me3} sinks one and shoots again. `);
  else PO.turn = other;
  const grpTxt = side => PO.grp[side] ? `You have ${PO.grp[side]} (${left(PO.grp[side])} left${left(PO.grp[side]) === 0 ? ' — now the 8' : ''}). ` : '';
  cgMsg(m[0] + grpTxt('you') + (PO.turn === 'you' ? 'Your shot.' : `${nm} is shooting…`));
  if (PO.pvp) emitEv({ t: 'prs', to: PO.pvp.id, b: poolSnap(), turn: PO.turn === 'you' ? 'them' : 'you', g: [PO.grp.them || '', PO.grp.you || ''], m: m[1] + grpTxt('them') + (PO.turn === 'them' ? 'Your shot.' : `${me3} is shooting…`) });
  else if (PO.turn === 'them') cgLater(1100, poolAI);
}
function poolClear(x0, y0, x1, y1, skip) {
  const r2 = 2 * PL.r - 1, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
  for (const b of PO.balls) { if (b.in || skip.includes(b)) continue; const t = clamp(((b.x - x0) * dx + (b.y - y0) * dy) / (L * L), 0, 1); if (Math.hypot(x0 + dx * t - b.x, y0 + dy * t - b.y) < r2) return false; }
  return true;
}
function poolAI() {
  if (!PO || PO.over || PO.turn !== 'them') return;
  const c = PO.balls[0], g = PO.grp.them, tg = g ? (left(g) ? g : 'eight') : 'any', pk = poolPockets();
  const targets = PO.balls.filter(b => !b.in && b.n && (tg === 'any' ? b.n !== 8 : tg === 'eight' ? b.n === 8 : grpOf(b.n) === tg));
  let best = null;
  for (const b of targets) for (const [px, py] of pk) {
    const tx = px - b.x, ty = py - b.y, tl = Math.hypot(tx, ty), ux = tx / tl, uy = ty / tl, gx = b.x - ux * 2 * PL.r, gy = b.y - uy * 2 * PL.r;
    const ax = gx - c.x, ay = gy - c.y, al = Math.hypot(ax, ay), cut = Math.acos(clamp((ax * ux + ay * uy) / al, -1, 1));
    if (cut > 1.25) continue;
    if (!poolClear(c.x, c.y, gx, gy, [c, b]) || !poolClear(b.x, b.y, px, py, [b])) continue;
    const sc = Math.cos(cut) * 2 - (al + tl) / 900;
    if (!best || sc > best.sc) best = { sc, ang: Math.atan2(ay, ax), d: al + tl / Math.max(0.3, Math.cos(cut)) };
  }
  if (!best) { const b = targets.sort((p, q) => Math.hypot(p.x - c.x, p.y - c.y) - Math.hypot(q.x - c.x, q.y - c.y))[0] || PO.balls.find(x => !x.in && x.n); best = { ang: Math.atan2(b.y - c.y, b.x - c.x), d: 500 }; }
  PO.aiAim = best.ang + R(-0.035, 0.035);
  cgLater(700, () => { PO.aiAim = null; poolShoot(best.ang + R(-0.035, 0.035), clamp(380 + best.d * 1.15, 420, 1350)); });
}
function poolEnd(win, why) {
  PO.over = true; PO.moving = false;
  if (win) { payOut(CGM.bet * 2); sfx.coin(); cgMsg(`${why} You win $${CGM.bet}!`, 'win'); } else cgMsg(`${why} ${PO.who} ${PO.pvp ? 'takes' : 'pockets'} your $${CGM.bet}.`, 'lose');
  if (PO.pvp) { $('#cgbtns').innerHTML = ''; cgBtn('Leave the table', closeOverlays, { ghost: true }); } else betRow([10, 25, 50, 100], poolStart);
}
function poolDrawIdle() { PO = null; const cv = $('#cgpool'), x = cv.getContext('2d'); poolTable(x); }
function poolTable(x) {
  const { W, H, M } = PL, cv = x.canvas; x.clearRect(0, 0, cv.width, cv.height);
  x.fillStyle = '#4a2a14'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#2a1608'; x.fillRect(6, 6, cv.width - 12, cv.height - 12); x.fillStyle = '#5a3418'; x.fillRect(12, 12, cv.width - 24, cv.height - 24);
  x.fillStyle = '#1f7a4d'; x.fillRect(M, M, W, H);
  x.strokeStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.moveTo(M + W * 0.25, M); x.lineTo(M + W * 0.25, M + H); x.stroke();
  x.fillStyle = '#e8d8a8'; for (const f of [0.125, 0.25, 0.375, 0.625, 0.75, 0.875]) { x.beginPath(); x.arc(M + W * f, 22, 3, 0, 7); x.fill(); x.beginPath(); x.arc(M + W * f, M + H + 12, 3, 0, 7); x.fill(); }
  x.fillStyle = '#0b0805'; for (const [px, py] of poolPockets()) { x.beginPath(); x.arc(px, py, PL.pr, 0, 7); x.fill(); }
}
function poolRender() {
  const cv = $('#cgpool'), x = cv.getContext('2d'); poolTable(x); if (!PO) return;
  const { r } = PL, c = PO.balls[0];
  for (const b of PO.balls) {
    if (b.in) continue; const col = POOL_COL[b.n > 8 ? b.n - 8 : b.n];
    x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.arc(b.x + 2, b.y + 3, r, 0, 7); x.fill();
    x.fillStyle = b.n > 8 ? '#f4f0e4' : col; x.beginPath(); x.arc(b.x, b.y, r, 0, 7); x.fill();
    if (b.n > 8) { x.save(); x.beginPath(); x.arc(b.x, b.y, r, 0, 7); x.clip(); x.fillStyle = col; x.fillRect(b.x - r, b.y - r * 0.55, 2 * r, r * 1.1); x.restore(); }
    if (b.n) { x.fillStyle = '#f4f0e4'; x.beginPath(); x.arc(b.x, b.y, r * 0.45, 0, 7); x.fill(); x.fillStyle = '#111'; x.font = 'bold 8px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(b.n, b.x, b.y + 0.5); }
    x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(b.x - r * 0.35, b.y - r * 0.4, r * 0.25, 0, 7); x.fill();
  }
  // the cue and the aiming line
  if (!PO.moving && !PO.over && !c.in) {
    let ang = null;
    if (PO.turn === 'you') ang = Math.atan2(PO.aim.y - c.y, PO.aim.x - c.x); else if (PO.aiAim != null) ang = PO.aiAim;
    if (ang != null) {
      const ux = Math.cos(ang), uy = Math.sin(ang);
      if (PO.turn === 'you') {
        // run the guide to the first ball it would touch
        let hit = 2000; for (const b of PO.balls) { if (b === c || b.in) continue; const px = b.x - c.x, py = b.y - c.y, t = px * ux + py * uy; if (t <= 0) continue; const off = Math.hypot(px - ux * t, py - uy * t); if (off < 2 * r) hit = Math.min(hit, t - Math.sqrt(4 * r * r - off * off)); }
        x.setLineDash([5, 6]); x.strokeStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.moveTo(c.x, c.y); x.lineTo(c.x + ux * Math.min(hit, 900), c.y + uy * Math.min(hit, 900)); x.stroke(); x.setLineDash([]);
        if (hit < 2000) { x.strokeStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(c.x + ux * hit, c.y + uy * hit, r, 0, 7); x.stroke(); }
      }
      const back = 14 + (PO.turn === 'you' ? PO.pow * 60 : 20);
      x.strokeStyle = '#d9b98a'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(c.x - ux * back, c.y - uy * back); x.lineTo(c.x - ux * (back + 260), c.y - uy * (back + 260)); x.stroke();
      x.strokeStyle = '#3a2414'; x.beginPath(); x.moveTo(c.x - ux * (back + 160), c.y - uy * (back + 160)); x.lineTo(c.x - ux * (back + 260), c.y - uy * (back + 260)); x.stroke(); x.lineWidth = 1;
    }
  }
  // the power bar and the score
  if (PO.turn === 'you' && !PO.moving && !PO.over) { x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(PL.M + PL.W - 150, PL.M + PL.H + 24, 150, 10); x.fillStyle = PO.pow > 0.8 ? '#e85a2a' : '#e8b72f'; x.fillRect(PL.M + PL.W - 150, PL.M + PL.H + 24, 150 * PO.pow, 10); }
  x.fillStyle = '#f2dfb4'; x.font = 'bold 13px "Alegreya Sans",sans-serif'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  const gy = PO.grp.you ? `You: ${PO.grp.you} · ${left(PO.grp.you)} left` : 'Groups not set yet';
  x.fillText(`${gy}   ·   ${PO.turn === 'you' ? 'YOUR SHOT' : PO.who.toUpperCase() + "'S SHOT"}   ·   Stake $${CGM.bet}`, PL.M, PL.M + PL.H + 33);
}
function poolXY(e) { const cv = $('#cgpool'), b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) * cv.width / b.width, y: (e.clientY - b.top) * cv.height / b.height }; }
function initGames() {
  const cv = $('#cgpool');
  cv.addEventListener('pointermove', e => { if (PO) PO.aim = poolXY(e); });
  cv.addEventListener('pointerdown', e => { if (!PO || PO.over || PO.moving || PO.turn !== 'you' || CGM.busy) return; PO.aim = poolXY(e); PO.charging = true; PO.chargeT = performance.now(); PO.pow = 0; try { cv.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); });
  const rel = e => { if (!PO || !PO.charging) return; PO.charging = false; if (e) PO.aim = poolXY(e); const c = PO.balls[0], p = Math.max(0.06, PO.pow); PO.pow = 0; poolShoot(Math.atan2(PO.aim.y - c.y, PO.aim.x - c.x), 160 + p * 1340); };
  cv.addEventListener('pointerup', rel); cv.addEventListener('pointercancel', () => { if (PO) { PO.charging = false; PO.pow = 0; } });
}
