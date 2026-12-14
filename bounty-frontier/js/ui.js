'use strict';
// ============================================================
// Bounty Frontier · screens and controls
// HUD (health, Dead Eye, money, honor, wanted stars, compass, minimap, ammo, FPS), the bounty board,
// the general store, the map, the pause menu, the title menu, and keyboard / mouse / trackpad input.
// ============================================================
const uiOpen = () => ['#board', '#map', '#shop', '#cg'].some(s => !$(s).classList.contains('hide'));
let toastT = 0; function toast(a, b = '') { const t = $('#toast'); t.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; t.appendChild(s); } t.classList.add('on'); toastT = 3.4; }
let bannerT = 0; function banner(a, b = '') { const t = $('#banner'); t.textContent = ''; const h = document.createElement('b'); h.textContent = a; t.appendChild(h); if (b) { const s = document.createElement('small'); s.textContent = b; t.appendChild(s); } t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); bannerT = 4.2; }
function feed(txt) { const f = $('#feed'), d = document.createElement('div'); d.textContent = txt; f.prepend(d); while (f.children.length > 5) f.lastChild.remove(); setTimeout(() => d.remove(), 6000); }
function openOverlay(sel) { if (document.pointerLockElement) document.exitPointerLock(); $(sel).classList.remove('hide'); }
function closeOverlays() { if (typeof cgLeave === 'function') cgLeave(); if (typeof cgStop === 'function') cgStop(); ['#board', '#map', '#shop', '#cg'].forEach(s => $(s).classList.add('hide')); if (state === 'play') relook(); }
const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);

// ---------------- bounty board ----------------
let boardTown = 0;
function openBoard(tw) { boardTown = tw; openOverlay('#board'); renderBoard(); }
function renderBoard() {
  const box = $('#posters'); box.textContent = ''; const act = world.act, t = TOWNS[boardTown];
  $('#bsub').textContent = act ? `Riding after ${act.nm} — finish or abandon that bounty to take another` : `By order of the Sheriff of ${t.n} · bring 'em in alive for the full reward`;
  world.boards[boardTown].forEach((b, i) => {
    const d = document.createElement('div'); d.className = 'poster' + (b ? '' : ' empty');
    if (!b) { d.textContent = 'Fresh poster coming…'; box.appendChild(d); return; }
    const parts = [['w', 'WANTED'], ['t', 'ALIVE $' + b.r + ' · DEAD $' + Math.round(b.r / 2)], ['face', ''], ['n', b.nm], ['c', b.cr], ['d', stars(b.diff) + ' ' + DIFF[b.diff]], ['loc', 'Hiding at ' + HIDE[b.hid].n], ['mapbox', '']];
    for (const [c, txt] of parts) { const e = document.createElement('div'); e.className = c; e.textContent = txt; if (c === 'face') e.appendChild(faceSVG(b.id)); if (c === 'mapbox') e.appendChild(posterMap(b.hid)); d.appendChild(e); }
    const btn = document.createElement('button'); btn.textContent = 'Take this bounty'; btn.disabled = !!act; btn.onclick = () => { emitEv({ t: 'acc', tw: boardTown, i }); closeOverlays(); };
    d.appendChild(btn); box.appendChild(d);
  });
  $('#abandon').classList.toggle('hide', !act);
}
function posterMap(hid) {
  const c = document.createElement('canvas'); c.width = 220; c.height = 110; const x = c.getContext('2d'), o = HIDE[hid], R0 = 420, s = MAPS / WS;
  const cx = clamp(o.x, -HALF + R0, HALF - R0), cz = clamp(o.z, -HALF + R0 / 2, HALF - R0 / 2);
  x.drawImage(mapImg, mapX(cx - R0), mapX(cz - R0 / 2), 2 * R0 * s, R0 * s, 0, 0, 220, 110);
  const px = (o.x - cx + R0) / (2 * R0) * 220, py = (o.z - cz + R0 / 2) / R0 * 110;
  x.strokeStyle = '#a3271b'; x.lineWidth = 4; x.beginPath(); x.moveTo(px - 7, py - 7); x.lineTo(px + 7, py + 7); x.moveTo(px + 7, py - 7); x.lineTo(px - 7, py + 7); x.stroke();
  x.strokeStyle = '#2a1a0f'; x.lineWidth = 2; x.strokeRect(1, 1, 218, 108); c.setAttribute('aria-label', 'Map showing ' + o.n); return c;
}
function faceSVG(id) {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('width', '90'); s.setAttribute('height', '90');
  const h = n => hash(id * 7.1, n * 3.3), el = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); s.appendChild(e); return e; };
  el('rect', { x: 30, y: 30, width: 40, height: 46, rx: 8, fill: '#c9a26a', stroke: '#2a1a0f', 'stroke-width': 3 });
  el('rect', { x: 16, y: 26, width: 68, height: 8, rx: 3, fill: '#2a1a0f' }); el('rect', { x: 32, y: 6 + h(1) * 6, width: 36, height: 24 - h(1) * 6, rx: 6, fill: '#2a1a0f' });
  el('circle', { cx: 42, cy: 48, r: 3, fill: '#2a1a0f' }); if (h(2) < 0.3) el('rect', { x: 36, y: 44, width: 12, height: 8, fill: '#2a1a0f' });
  if (h(2) >= 0.3) el('circle', { cx: 58, cy: 48, r: 3, fill: '#2a1a0f' }); else el('circle', { cx: 58, cy: 48, r: 3, fill: '#2a1a0f' });
  if (h(3) < 0.5) el('path', { d: 'M30 60 L70 60 L66 78 L34 78 Z', fill: '#8c1c13', stroke: '#2a1a0f', 'stroke-width': 2 }); else el('path', { d: 'M38 64 Q50 ' + (70 + h(4) * 10) + ' 62 64', stroke: '#2a1a0f', 'stroke-width': 3, fill: 'none' });
  if (h(5) < 0.5) el('path', { d: 'M38 60 Q50 56 62 60', stroke: '#2a1a0f', 'stroke-width': 4, fill: 'none' });
  return s;
}
$('#bclose').onclick = closeOverlays;
$('#abandon').onclick = () => { emitEv({ t: 'abd' }); closeOverlays(); };

// ---------------- shops: the gunsmith, the stables and the general store ----------------
let shopTown = 0, shopKind = 'gen';
const priceMult = () => 1 - (save.honor - 50) / 250;
const SHOP_NAME = {
  gun: { n: 'Gunsmith', verb: 'Browse the gunsmith', leave: 'Leave the gunsmith' },
  stable: { n: 'Stables', verb: 'Visit the stables', leave: 'Leave the stables' },
  gen: { n: 'General Store', verb: 'Shop at the general store', leave: 'Leave the store' },
};
const SHOPS = {
  gun: [
    { sec: 'Guns', items: [
      { id: 'dual', n: 'Double Revolvers', d: 'Twelve ivory-handled shots, fast as you can click · buy once, yours for good', p: 900, own: () => save.guns.includes('dual'), buy: () => save.guns.push('dual') },
      { id: 'rifle', n: 'Lever Rifle', d: 'Long range, hits hard, zooms when aiming · buy once, yours for good', p: 700, own: () => save.guns.includes('rifle'), buy: () => save.guns.push('rifle') },
      { id: 'shotgun', n: 'Coach Shotgun', d: 'Two barrels of close-range trouble · buy once, yours for good', p: 550, own: () => save.guns.includes('shotgun'), buy: () => save.guns.push('shotgun') } ] },
    { sec: 'Ammo', items: [
      { n: 'Pistol cartridges ×24', d: () => `For the double revolvers · you have ${save.ammo.p}`, p: 15, buy: () => save.ammo.p += 24 },
      { n: 'Rifle cartridges ×16', d: () => `You have ${save.ammo.r}`, p: 20, buy: () => save.ammo.r += 16 },
      { n: 'Shotgun shells ×12', d: () => `You have ${save.ammo.s}`, p: 18, buy: () => save.ammo.s += 12 } ] },
  ],
  stable: [
    { sec: 'Horses', items: [
      { n: 'Mustang', d: 'A faster horse: gallops at 29 instead of 25, trots at 18', p: 400, own: () => save.fast, buy: () => { save.fast = true; rebuildHorse(); } } ] },
    { sec: 'Tack and feed', items: [
      { n: 'Saddlebags of oats', d: 'Your horse tires half as fast and gets its wind back sooner', p: 250, own: () => save.stam, buy: () => save.stam = true } ] },
  ],
  gen: [
    { sec: 'Supplies', items: [
      { n: 'Health tonic', d: () => `Heals 60 and tops up Dead Eye · press T · you have ${save.tonics}`, p: 25, max: () => save.tonics >= 10, buy: () => save.tonics++ },
      { n: 'Dynamite ×3', d: () => `Press G to light and throw a stick · you have ${save.dyn}`, p: 45, max: () => save.dyn >= 18, buy: () => save.dyn = Math.min(20, save.dyn + 3) } ] },
  ],
};
function openShop(tw, kind = 'gen') { shopTown = tw; shopKind = kind; $('#shop h2').textContent = SHOP_NAME[kind].n; $('#shopclose').textContent = SHOP_NAME[kind].leave; openOverlay('#shop'); renderShop(); }
function renderShop() {
  const box = $('#shopbody'); box.textContent = ''; const m = priceMult();
  $('#shopsub').textContent = `${TOWNS[shopTown].n} · you have $${save.money}` + (Math.abs(m - 1) > 0.01 ? ` · prices ${m < 1 ? 'lower' : 'higher'} for a ${m < 1 ? 'well-respected' : 'disreputable'} stranger` : '');
  for (const s of SHOPS[shopKind]) {
    const sec = document.createElement('section'), h = document.createElement('h3'); h.textContent = s.sec; sec.appendChild(h);
    for (const it of s.items) {
      const row = document.createElement('div'); row.className = 'item'; const p = Math.round(it.p * m), owned = it.own && it.own(), full = it.max && it.max();
      const t = document.createElement('div'), b = document.createElement('b'), sm = document.createElement('small'); b.textContent = it.n; sm.textContent = typeof it.d === 'function' ? it.d() : it.d; t.append(b, sm);
      const btn = document.createElement('button'); btn.textContent = owned ? 'Owned' : full ? 'Full' : '$' + p; btn.disabled = owned || full || save.money < p;
      btn.onclick = () => { if (save.money < p) return; save.money -= p; it.buy(); persist(); sfx.coin(); if (it.id) { toast(it.n, `Press ${GUNS.indexOf(it.id) + 1} to draw it`); } renderShop(); };
      row.append(t, btn); sec.appendChild(row);
    }
    box.appendChild(sec);
  }
}
$('#shopclose').onclick = closeOverlays;

// ---------------- map ----------------
function toggleMap() { if ($('#map').classList.contains('hide')) { openOverlay('#map'); drawBigMap(); } else closeOverlays(); }
let bigMapT = 0;   // the open map redraws a few times a second so the train and riders move on it
$('#map').onclick = e => {
  const c = $('#mapc'); if (e.target !== c) { toggleMap(); return; }
  const r = c.getBoundingClientRect(), wx = (e.clientX - r.left) / r.width * WS - HALF, wz = (e.clientY - r.top) / r.height * WS - HALF;
  if (save.wp && Math.hypot(save.wp[0] - wx, save.wp[1] - wz) < WS * 0.02) { save.wp = null; toast('Waypoint removed', ''); }
  else { save.wp = [Math.round(wx), Math.round(wz)]; toast('Waypoint set', 'Follow the gold marker on your compass'); sfx.tag(); }
  persist(); drawBigMap();
};
// the waypoint: a gold marker on the compass and minimap, and a gold beam in the sky; it clears when you get there
const WP_GOLD = '#ffd24a';
function wpTick() { if (save.wp && state === 'play' && Math.hypot(save.wp[0] - P.x, save.wp[1] - P.z) < 12) { save.wp = null; persist(); toast('You made it', 'Waypoint reached'); sfx.tag(); } }
function drawBigMap() {
  const c = $('#mapc'), x = c.getContext('2d'), S = 1024, m = v => (v + HALF) / WS * S; x.setTransform(c.width / S, 0, 0, c.width / S, 0, 0); x.drawImage(mapImg, 0, 0, S, S);
  if (lightLevel < 1) { x.fillStyle = `rgba(10,16,40,${(1 - lightLevel) * 0.3})`; x.fillRect(0, 0, S, S); }
  x.textAlign = 'center'; x.font = 'bold 20px Alegreya Sans, sans-serif';
  HIDE.forEach((o, i) => { const st = world.hide[i] ? world.hide[i].st : 0; x.fillStyle = st === 2 ? '#5a6a3a' : '#8a1a10'; x.beginPath(); x.moveTo(m(o.x), m(o.z) - 8); x.lineTo(m(o.x) + 8, m(o.z) + 6); x.lineTo(m(o.x) - 8, m(o.z) + 6); x.fill(); x.fillStyle = '#2a1a0f'; x.fillText(o.n + (st === 2 ? ' (cleared)' : ''), m(o.x), m(o.z) + 22); });
  x.font = 'bold 28px Rye, serif'; TOWNS.forEach(t => { x.fillStyle = '#fff3d2'; x.strokeStyle = '#2a1a0f'; x.lineWidth = 4; x.strokeText(t.n, m(t.x), m(t.z) - 16); x.fillText(t.n, m(t.x), m(t.z) - 16); });
  // ranches, farms, the ghost town and other landmarks
  x.font = 'italic bold 17px Alegreya Sans, sans-serif'; const seenLm = new Set();
  for (const L of LANDMARKS) { if (L.k === 'wagon' || (L.k === 'mill' && seenLm.has('Windmill'))) continue; seenLm.add(L.n); const lx = m(L.x), ly = m(L.z); x.fillStyle = L.k === 'ghost' || L.k === 'grave' ? '#5a5048' : '#7a4a22'; x.fillRect(lx - 4, ly - 4, 8, 8); x.strokeStyle = '#2a1a0f'; x.lineWidth = 3; x.fillStyle = '#f4e4c0'; x.strokeText(L.n, lx, ly - 9); x.fillText(L.n, lx, ly - 9); }
  // travelers on the roads
  for (const tr of TRAVELERS) if (tr.s) { x.fillStyle = tr.ty === 'merchant' ? '#d8a030' : '#e8dcc0'; x.strokeStyle = '#2a1a0f'; x.lineWidth = 1.5; x.beginPath(); x.arc(m(tr.x), m(tr.z), 3.5, 0, 7); x.fill(); x.stroke(); }
  { // the train, drawn bigger than life so you can spot it: cars spaced out along the track from the engine
    const k = 2.6, [hx, hz] = [m(CT[0].x), m(CT[0].z)];
    drawTrainIcon(x, (a, b) => { const px = m(a), py = m(b); return [hx + (px - hx) * (k * WS / S), hz + (py - hz) * (k * WS / S)]; }, k, world.tv > 1);
    x.font = 'bold 16px Alegreya Sans, sans-serif'; x.fillStyle = '#1a1410'; x.fillText(world.tv > 1 ? 'TRAIN' : 'TRAIN (stopped)', hx, hz - 22); }
  for (const l of world.loot.values()) { x.fillStyle = '#ffd24a'; x.beginPath(); x.arc(m(l.x), m(l.z), 4, 0, 7); x.fill(); }
  if (save.wp) { const wx = m(save.wp[0]), wy = m(save.wp[1]); x.fillStyle = WP_GOLD; x.strokeStyle = '#1a0f08'; x.lineWidth = 3; x.beginPath(); x.moveTo(wx, wy); x.lineTo(wx - 9, wy - 16); x.arc(wx, wy - 18, 9, Math.PI * 0.85, Math.PI * 2.15); x.closePath(); x.stroke(); x.fill(); x.fillStyle = '#1a0f08'; x.beginPath(); x.arc(wx, wy - 18, 3.5, 0, 7); x.fill(); }
  const tp = targetPos(); if (tp) { x.fillStyle = '#ff3a1a'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(m(tp.x), m(tp.z), 9, 0, 7); x.fill(); x.stroke(); }
  for (const e of world.en.values()) if (e.k === 4 && e.st !== 3) { x.fillStyle = '#2a5ad8'; x.beginPath(); x.arc(m(e.rx ?? e.x), m(e.rz ?? e.z), 4, 0, 7); x.fill(); }
  for (const r of Net.peers.values()) if (r.s && r.s.p) { x.fillStyle = COLORS[+r.s.c] || '#fff'; x.beginPath(); x.arc(m(+r.s.p[0]), m(+r.s.p[2]), 6, 0, 7); x.fill(); }
  x.fillStyle = '#6b4226'; x.beginPath(); x.arc(m(HZ.x), m(HZ.z), 4, 0, 7); x.fill();
  x.save(); x.translate(m(P.x), m(P.z)); x.rotate(bearing(Math.sin(P.cy), Math.cos(P.cy)) * Math.PI / 180); x.fillStyle = '#fff6dc'; x.strokeStyle = '#1a0f08'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -11); x.lineTo(8, 8); x.lineTo(0, 4); x.lineTo(-8, 8); x.closePath(); x.fill(); x.stroke(); x.restore();
}

// ---------------- input ----------------
// "look" = the mouse/trackpad drives the camera and clicks shoot. M toggles it.
let look = false, releasing = false;
function relook() { look = true; lock(); }
function setLook(on) {
  if (on) { relook(); toast('Look & shoot', 'Move on the trackpad to look · click to shoot · M to let go of the mouse'); }
  else { look = false; releasing = true; fallbackLook = false; clearTimeout(lockRetry); setCursor(); if (document.pointerLockElement) document.exitPointerLock(); setTimeout(() => { releasing = false; }, 400); toast('Mouse released', 'Press M or click the game to look & shoot again'); }
}
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  K[e.code] = true;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat || state !== 'play') return;
  if (e.code === 'KeyE') { if (uiOpen()) { closeOverlays(); return; } if (promptAct && !nearestDowned()) promptAct(); }
  if (uiOpen() && e.code !== 'Tab' && e.code !== 'Escape') return;
  if (e.code === 'KeyR' && !P.downed) startReload();
  if (e.code === 'KeyH') whistle();
  if (e.code === 'KeyM') setLook(!look);
  if (e.code === 'Tab') toggleMap();
  if (e.code === 'KeyZ' && !duelLocked()) P.aim = true;
  if (e.code === 'KeyL') lassoAction();
  if (e.code === 'KeyX') deStart();
  if (e.code === 'KeyT') drinkTonic();
  if (e.code === 'KeyF') toggleFirstPerson();
  if (e.code === 'KeyG') throwDynamite();
  const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (n >= 0 && !duel && !DE.on) switchGun(GUNS[n]);
  if (e.code === 'Escape' && !document.pointerLockElement) { if (uiOpen()) closeOverlays(); else pause(); }
});
addEventListener('keyup', e => { K[e.code] = false; if (e.code === 'KeyZ' && !K.Mouse2 && !duel && !DE.on) P.aim = false; });
addEventListener('blur', () => { for (const k in K) K[k] = false; });
canvas.addEventListener('mousedown', e => {
  audio();
  if (state === 'play' && !look) { setLook(true); return; }
  if (state === 'play' && !document.pointerLockElement) { const was = fallbackLook; relook(); if (!was) return; }
  if (e.button === 0) fire();
  if (e.button === 2) { if (DE.on) deFire(); else if (!duelLocked()) { K.Mouse2 = true; P.aim = true; } }
});
addEventListener('mouseup', e => { if (e.button === 2) { K.Mouse2 = false; if (!duel && !K.KeyZ && !DE.on) P.aim = false; } });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
  if (state !== 'play' || uiOpen() || !look || duelLocked()) return; if (!(document.pointerLockElement === canvas || fallbackLook)) return;
  const s = P.aim ? (save.cur === 'rifle' ? 0.0006 : 0.0011) : 0.0022; P.cy -= clamp(e.movementX, -200, 200) * s; P.cp = clamp(P.cp - clamp(e.movementY, -200, 200) * s, -1.2, 0.9);
});
addEventListener('wheel', e => {
  if (state !== 'play' || uiOpen() || duelLocked()) return; e.preventDefault();
  const m = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1, s = P.aim ? 0.0018 : 0.0035;
  P.cy += clamp(e.deltaX * m, -150, 150) * s; P.cp = clamp(P.cp + clamp(e.deltaY * m, -150, 150) * s * 0.8, -1.2, 0.9);
}, { passive: false });
// Always ask the browser to lock the mouse, so only the centre crosshair shows and turning never hits the screen edge.
// If the browser says no (Chrome refuses for about a second after Esc), look with the cursor hidden and try again.
let lockRetry = 0, lockTries = 0;
function lockFailed() { fallbackLook = true; setCursor(); clearTimeout(lockRetry); if (++lockTries > 3) return; lockRetry = setTimeout(() => { if (look && state === 'play' && !uiOpen() && !document.pointerLockElement) lock(true); }, 1300); }
function lock(retry) { if (!retry) lockTries = 0; try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(lockFailed); } catch (e) { lockFailed(); } setCursor(); }
function setCursor() { canvas.style.cursor = look && state === 'play' ? 'none' : 'default'; }
document.addEventListener('pointerlockerror', lockFailed);
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) { fallbackLook = false; clearTimeout(lockRetry); setCursor(); return; }
  if (!fallbackLook || releasing) look = false; setCursor(); if (state === 'play' && !uiOpen() && !releasing) pause();
});
function pause() { state = 'pause'; setTimeout(setCursor); P.aim = false; for (const k in K) K[k] = false; $('#pause').classList.remove('hide'); $('#pinfo').textContent = Net.mode === 'posse' ? `Posse code ${Net.code} — the world keeps turning while you're paused.` : 'Game paused. Your progress saves by itself.'; $('#music').textContent = 'Music: ' + (save.music ? 'on' : 'off'); }
$('#resume').onclick = () => { $('#pause').classList.add('hide'); state = 'play'; audio(); relook(); };
$('#quit').onclick = () => { saveNow(); location.hash = ''; location.reload(); };
$('#home').onclick = () => { saveNow(); location.href = '../'; };
// Esc → Controls: the same key list as the title screen
$('#pkeys').innerHTML = $('#menu .keys').innerHTML;
$('#ctrls').onclick = () => { const k = $('#pkeys'), open = k.classList.toggle('hide') === false; $('#ctrls').setAttribute('aria-expanded', String(open)); $('#ctrls').textContent = open ? 'Hide controls' : 'Controls'; };
// the game picker only exists on the website, not on the claude.ai copy
if (!/\/bounty-frontier\//.test(location.pathname)) { $('#home').remove(); $('#homelink').parentNode.remove(); }
$('#music').onclick = () => { setMusic(!save.music); $('#music').textContent = 'Music: ' + (save.music ? 'on' : 'off'); };

// ---------------- title menu ----------------
function setupMenu() {
  const nm = $('#nm'); nm.value = save.name || pick(['Jesse', 'Wyatt', 'Annie', 'Doc', 'Calamity', 'Buck', 'Rosa', 'Hank']);
  const sw = $('#sw');
  COLORS.forEach((c, i) => { const b = document.createElement('button'); b.style.background = c; b.setAttribute('aria-label', 'Shirt colour ' + (i + 1)); b.setAttribute('aria-pressed', String(i === save.color)); b.onclick = () => { save.color = i; [...sw.children].forEach((x, j) => x.setAttribute('aria-pressed', String(j === i))); rebuildMan(); }; sw.appendChild(b); });
  const go = async mode => {
    audio(); save.name = clean(nm.value.trim() || 'Stranger'); persist(); rebuildMan();
    if (mode === 'solo') { Net.mode = 'solo'; Net.me = 'me'; Net.hostId = 'me'; }
    else {
      const code = mode === 'host' ? Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('') : $('#codein').value.trim().toUpperCase().replace(/[^A-Z]/g, '');
      if (code.length !== 4) { $('#mstat').textContent = 'A posse code is four letters.'; return; }
      $('#mstat').textContent = 'Riding out to meet the posse…'; ['#solo', '#host', '#join'].forEach(s => $(s).disabled = true);
      const res = await startNet(code, mode === 'host');
      if (res !== 'ok') { ['#solo', '#host', '#join'].forEach(s => $(s).disabled = false); $('#mstat').textContent = res === 'nohost' ? `No posse found with code ${code}. Check the code, and that your friend is still in the game on version ${GAME_VERSION}.` : res === 'blocked' ? 'Couldn\'t reach the posse servers — this network may be blocking them. Try another Wi-Fi or a phone hotspot.' : 'That code is taken — press Start a posse again.'; return; }
      Net.wasHost = false; Net.hostId = '?';
      $('#code').textContent = `Posse ${code}` + (Net.kind === 'local' ? ' · this browser only' : '');
      toast(`Posse ${code}`, Net.kind === 'local' ? 'Couldn\'t reach the posse servers from this network — only other tabs of this browser can join' : Net.kind === 'relay' ? 'Connected through the backup relay' : 'Tell your friends this code');
    }
    if (isHost() || Net.mode === 'solo') { if (!world.boards.some(r => r.some(Boolean))) fillBoards(); }
    // ride back in where you left off, or start in Dry Gulch
    const sp = save.pos && Math.abs(save.pos[0]) < LIMIT && Math.abs(save.pos[1]) < LIMIT ? save.pos : null, t = TOWNS[0];
    if (sp) { P.x = sp[0]; P.z = sp[1]; } else { [P.x, P.z] = townPt(t, R(-14, -6), R(-2, 2)); }
    const pp = { x: P.x, z: P.z }; collide(pp, 0.6); P.x = pp.x; P.z = pp.z; P.y = hAt(P.x, P.z); P.yaw = P.cy = Math.PI / 2 + R(-0.3, 0.3); P.de = save.de;
    HZ.x = P.x + 3; HZ.z = P.z + 3.5; collide(HZ, 1.2); HZ.y = hAt(HZ.x, HZ.z); for (const g of GUNS) P.clip[g] = WEAP[g].mag; setGun(man, save.cur);
    camera.position.set(P.x, P.y + 3, P.z - 6); updWorldStream(true);
    $('#menu').classList.add('hide'); $('#hud').classList.remove('hide'); state = 'play'; relook();
    if (Net.mode === 'solo') toast(sp ? 'Welcome back' : 'Dry Gulch', sp ? 'Picking up where you left off' : 'Check the bounty board outside the sheriff\'s office');
  };
  $('#solo').onclick = () => go('solo'); $('#host').onclick = () => go('host'); $('#join').onclick = () => go('join');
  $('#codein').addEventListener('keydown', e => { if (e.key === 'Enter') go('join'); });
  $('#ver').textContent = `Version ${GAME_VERSION} · New: split pairs at blackjack · guns cost more, but you only buy each one once`;
  $('#loading').classList.add('hide'); $('#menu').classList.remove('hide'); state = 'menu';
}

// ---------------- HUD ----------------
const cmp = $('#compass'), cmx = cmp.getContext('2d'), mini = $('#mini'), mx = mini.getContext('2d'), cyl = $('#cyl'), cyx = cyl.getContext('2d'), deov = $('#deov'), dex = deov.getContext('2d');
const bearing = (dx, dz) => (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
const wrapDeg = d => ((d + 540) % 360) - 180;
let hudT = 0, fpsN = 0, fpsT = 0;
function updHud(dt) {
  hudT -= dt; toastT -= dt; if (toastT <= 0) $('#toast').classList.remove('on');
  bannerT -= dt; if (bannerT <= 0) $('#banner').classList.remove('on');
  hmT -= dt; if (hmT <= 0) $('#hm').className = '';
  fpsN++; fpsT += dt; if (fpsT >= 0.5) { $('#fps').textContent = Math.round(fpsN / fpsT) + ' FPS'; fpsN = 0; fpsT = 0; }
  vig = Math.max(0, vig - dt * 0.6); $('#vig').style.opacity = (vig + (P.hp < 35 ? 0.35 : 0)).toFixed(2);
  $('#xh').className = P.aim ? 'aim' : '';
  const tp = targetPos();
  wpTick(); wpBeam.visible = !!save.wp && state === 'play'; if (save.wp) { const gy = hAt(save.wp[0], save.wp[1]); wpBeam.position.set(save.wp[0], gy + 210, save.wp[1]); wpBeam.material.opacity = clamp((Math.hypot(save.wp[0] - P.x, save.wp[1] - P.z) - 20) / 120, 0, 0.3); }
  beacon.visible = !!tp && state === 'play'; if (tp) { beacon.position.set(tp.x, tp.y + 210, tp.z); beacon.material.opacity = clamp((dist2(tp, P) - 30) / 150, 0, 0.35); }
  // compass
  const W = cmp.width; cmx.clearRect(0, 0, W, cmp.height); cmx.fillStyle = 'rgba(26,15,8,.55)'; cmx.fillRect(0, 6, W, 26);
  const cb = bearing(Math.sin(P.cy), Math.cos(P.cy)), ppd = W / 180; cmx.textAlign = 'center'; cmx.textBaseline = 'middle';
  for (let d = 0; d < 360; d += 15) { const o = wrapDeg(d - cb); if (Math.abs(o) > 88) continue; const x = W / 2 + o * ppd, lab = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[d];
    if (lab) { cmx.fillStyle = lab === 'N' ? '#ff8a5a' : '#f2dfb4'; cmx.font = (lab.length === 1 ? 'bold 17px' : 'bold 13px') + ' Alegreya Sans, sans-serif'; cmx.fillText(lab, x, 19); } else { cmx.fillStyle = 'rgba(242,223,180,.6)'; cmx.fillRect(x - 1, 14, 2, 10); } }
  const mark = (x, z, col, big) => { const o = wrapDeg(bearing(x - P.x, z - P.z) - cb), px = W / 2 + clamp(o, -88, 88) * ppd; cmx.fillStyle = col; cmx.beginPath(); cmx.moveTo(px, big ? 2 : 6); cmx.lineTo(px + (big ? 7 : 5), big ? 12 : 13); cmx.lineTo(px - (big ? 7 : 5), big ? 12 : 13); cmx.fill(); };
  for (const r of Net.peers.values()) if (r.s && r.s.p) mark(+r.s.p[0], +r.s.p[2], COLORS[+r.s.c] || '#fff');
  if (Math.hypot(HZ.x - P.x, HZ.z - P.z) > 30 && !P.mounted) mark(HZ.x, HZ.z, '#d9b88a');
  const c0 = myCarry(); if (c0) { let bt = TOWNS[0], bd = 1e9; for (const t of TOWNS) { const d = Math.hypot(t.sheriff.x - P.x, t.sheriff.z - P.z); if (d < bd) { bd = d; bt = t; } } mark(bt.sheriff.x, bt.sheriff.z, '#ffd27a', true); }
  if (tp) mark(tp.x, tp.z, '#ff3a1a', true);
  if (save.wp) { const o = wrapDeg(bearing(save.wp[0] - P.x, save.wp[1] - P.z) - cb), px = W / 2 + clamp(o, -86, 86) * ppd, dm = Math.round(Math.hypot(save.wp[0] - P.x, save.wp[1] - P.z));
    cmx.fillStyle = WP_GOLD; cmx.strokeStyle = '#1a0f08'; cmx.lineWidth = 2; cmx.beginPath(); cmx.moveTo(px, 1); cmx.lineTo(px + 7, 9); cmx.lineTo(px, 17); cmx.lineTo(px - 7, 9); cmx.closePath(); cmx.stroke(); cmx.fill();
    cmx.font = 'bold 12px Alegreya Sans, sans-serif'; cmx.fillStyle = '#ffe9a8'; cmx.fillText(dm >= 1000 ? (dm / 1000).toFixed(1) + ' km' : dm + ' m', clamp(px, 22, W - 22), 29); }
  cmx.fillStyle = '#ffe39c'; cmx.fillRect(W / 2 - 1, 4, 2, 30);
  drawMini(tp);
  if (!$('#map').classList.contains('hide') && (bigMapT -= 1) <= 0) { bigMapT = 6; drawBigMap(); }
  // revolver cylinder / magazine
  const w = WEAP[save.cur], c = cyx; c.clearRect(0, 0, 72, 72); c.save(); c.translate(36, 36); const n = w.mag > 8 ? 6 : w.mag, clip = P.clip[save.cur];
  c.rotate(P.reload > 0 ? P.reload * 6 : (n - Math.min(n, clip)) * Math.PI * 2 / n);
  c.fillStyle = '#5a5550'; c.strokeStyle = '#1a0f08'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 32, 0, 7); c.fill(); c.stroke();
  for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n - Math.PI / 2; c.beginPath(); c.arc(Math.cos(a) * 19, Math.sin(a) * 19, n > 6 ? 6 : 8, 0, 7); c.fillStyle = (P.reload <= 0 && i < Math.ceil(clip * n / w.mag)) ? '#e0ac48' : '#1d1a18'; c.fill(); }
  c.restore();
  if (DE.on) drawDeadEye();
  if (hudT > 0) return; hudT = 0.1;
  $('#hpb').style.width = clamp(P.hp, 0, 100) + '%'; $('#stb').style.width = HZ.stam + '%'; $('#deb').style.width = P.de + '%'; $('#deb').parentNode.classList.toggle('ready', P.de >= 25);
  moneyPop = Math.max(0, moneyPop - 0.1);
  $('#money').textContent = '$' + save.money; $('#money').style.transform = `scale(${1 + moneyPop * 0.25})`;
  $('#honor').textContent = `Honor ${Math.round(save.honor)} · Tonics ${save.tonics} (T) · Dynamite ${save.dyn} (G) · ${clockText()}`;
  $('#ammot').textContent = P.reload > 0 ? '…' : String(P.clip[save.cur]); $('#ammor').textContent = w.am ? `/ ${save.ammo[w.am]}` : '/ ∞';
  $('#gunn').textContent = w.name; $('#guns').textContent = GUNS.map((g, i) => save.guns.includes(g) ? (g === save.cur ? `[${i + 1}]` : `${i + 1}`) : '').filter(Boolean).join(' ');
  const e1 = computePrompt(), f1 = fPrompt(); $('#prompt').textContent = [e1, f1].filter(Boolean).join('   ·   ') || (look ? '' : 'M or click — look & shoot with your mouse or trackpad');
  const wl = $('#wanted'); wl.classList.toggle('hide', !P.wanted);
  if (P.wanted) { $('#wstars').textContent = '★'.repeat(P.wanted) + '☆'.repeat(5 - P.wanted); const k = clamp((TIME - P.seenT) / escapeTime(), 0, 1); $('#wbar').style.width = (k * 100) + '%'; $('#wtxt').textContent = (k > 0.05 ? 'Out of sight — keep hiding' : 'Lawmen can see you') + (P.lawLeft > 0 ? ` · ${P.lawLeft} lawm${P.lawLeft === 1 ? 'an' : 'en'} left` : ''); }
  const a = world.act, bc = $('#bcard'); bc.classList.toggle('hide', !a);
  if (a) {
    const e = targetEnt(), d = tp ? Math.round(dist2(tp, P)) : null; $('#btype').textContent = `Bounty · ${stars(a.diff)}`; $('#bname').textContent = a.nm;
    let s = `$${a.r} alive · $${Math.round(a.r / 2)} dead`;
    if (c0) s = `Carry him to any sheriff's office · ${c0.st === 6 ? 'alive' : 'dead'}`; else if (e && e.st === 5) s = 'Wounded — L to lasso him'; else if (e && e.st === 6) s = 'Hogtied — L to pick him up'; else if (e && e.st === 3) s = 'Dead — L to pick up the body'; else if (e && e.carrier) s = `${nameOf(e.carrier)} is carrying him in`;
    $('#binfo').textContent = s + (d != null ? ` · ${d} m` : '') + (!e ? ` · ${HIDE[a.hid].n}` : '');
  }
  const ps = $('#posse'); ps.textContent = '';
  if (Net.mode === 'posse') {
    const rows = [[save.name + ' (you)', P.hp, P.downed]]; for (const r of Net.peers.values()) if (r.s) rows.push([clean(r.s.n), +r.s.hp || 0, r.s.a && r.s.a[3]]);
    for (const [nn, hp, dn] of rows) { const d = document.createElement('div'); d.textContent = nn + (dn ? ' — DOWN' : ''); if (dn) d.className = 'dn'; const i = document.createElement('i'), b = document.createElement('b'); b.style.width = clamp(hp, 0, 100) + '%'; i.appendChild(b); d.appendChild(i); ps.appendChild(d); }
  }
}
function clockText() { const h = (world.tod * 24 + 24) % 24, hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 10) * 10; return `${(hh % 12) || 12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`; }
function drawTrainIcon(x, toPx, k, moving) {
  CT.forEach((t, i) => {
    const [px, py] = toPx(t.x, t.z), len = CARS[i].len * k, wd = 3.6 * k;
    x.save(); x.translate(px, py); x.rotate(-t.yaw); x.fillStyle = i === 0 ? '#1a1410' : i === SAFE_CAR && world.pay === 1 ? '#c9a13a' : i === 1 ? '#2a2420' : '#6a3a24';
    x.strokeStyle = '#f4e4c0'; x.lineWidth = Math.max(1, k * 0.8); x.fillRect(-wd / 2, -len / 2 + k * 0.6, wd, len - k * 1.2); x.strokeRect(-wd / 2, -len / 2 + k * 0.6, wd, len - k * 1.2);
    if (i === 0) { x.fillStyle = '#e8c547'; x.beginPath(); x.arc(0, len / 2 - k, Math.max(1.5, k * 1.2), 0, 7); x.fill(); }
    x.restore();
  });
  if (moving) { const [px, py] = toPx(CT[0].x, CT[0].z); x.fillStyle = 'rgba(240,235,225,.75)'; for (let i = 0; i < 3; i++) { const a = TIME * 2 + i * 2.1; x.beginPath(); x.arc(px + Math.sin(a) * 3 * k - i * 2, py - 4 * k - i * 3 * k, (1.2 + i * 0.6) * k, 0, 7); x.fill(); } }
}
function drawMini(tp) {
  const S = 180, Rm = 260, sc = S / (2 * Rm), ms = MAPS / WS; mx.save(); mx.clearRect(0, 0, S, S); mx.beginPath(); mx.arc(S / 2, S / 2, S / 2, 0, 7); mx.clip();
  if (mapImg) mx.drawImage(mapImg, (P.x - Rm + HALF) * ms, (P.z - Rm + HALF) * ms, 2 * Rm * ms, 2 * Rm * ms, 0, 0, S, S);
  if (lightLevel < 1) { mx.fillStyle = `rgba(10,16,40,${(1 - lightLevel) * 0.45})`; mx.fillRect(0, 0, S, S); }
  const w2m = (x, z) => [(x - P.x) * sc + S / 2, (z - P.z) * sc + S / 2];
  drawTrainIcon(mx, w2m, sc * 1.1, world.tv > 1);
  mx.font = 'bold 11px Alegreya Sans, sans-serif'; mx.textAlign = 'center';
  for (const t of TOWNS) { const [x, y] = w2m(t.x, t.z); mx.fillStyle = '#fff3d2'; mx.strokeStyle = '#2a1a0f'; mx.lineWidth = 3; mx.strokeText(t.n, x, y - 14); mx.fillText(t.n, x, y - 14); const [bx_, by] = w2m(t.board.x, t.board.z); mx.fillStyle = '#ffe39c'; mx.fillRect(bx_ - 3, by - 3, 6, 6); for (const sh of t.shops) { const [sx, sy] = w2m(sh.x, sh.z); mx.fillStyle = sh.k === 'gun' ? '#c0392b' : sh.k === 'stable' ? '#8a5a2a' : '#3a8a3a'; mx.fillRect(sx - 3, sy - 3, 6, 6); } }
  HIDE.forEach((o, i) => { const [x, y] = w2m(o.x, o.z); const st = world.hide[i] ? world.hide[i].st : 0; mx.fillStyle = st === 2 ? '#5a6a3a' : '#8a1a10'; mx.beginPath(); mx.moveTo(x, y - 6); mx.lineTo(x + 6, y + 5); mx.lineTo(x - 6, y + 5); mx.fill(); });
  for (const l of world.loot.values()) { const [x, y] = w2m(l.x, l.z); mx.fillStyle = '#ffd24a'; mx.beginPath(); mx.arc(x, y, 3, 0, 7); mx.fill(); }
  for (const e of world.en.values()) { if (e.st === 3) continue; const [x, y] = w2m(e.rx ?? e.x, e.rz ?? e.z); if (Math.hypot(x - S / 2, y - S / 2) > S / 2) continue; mx.fillStyle = e.k === 4 ? '#2a5ad8' : e.k === 5 ? '#4a4a6a' : e.boss ? '#ff2a10' : '#b0281a'; mx.beginPath(); mx.arc(x, y, e.boss ? 4.5 : 3, 0, 7); mx.fill(); }
  { const [x, y] = w2m(HZ.x, HZ.z); mx.fillStyle = '#6b4226'; mx.beginPath(); mx.arc(x, y, 3.5, 0, 7); mx.fill(); }
  for (const r of Net.peers.values()) if (r.s && r.s.p) { const [x, y] = w2m(+r.s.p[0], +r.s.p[2]); mx.fillStyle = COLORS[+r.s.c] || '#fff'; mx.strokeStyle = '#000'; mx.beginPath(); mx.arc(x, y, 4, 0, 7); mx.fill(); mx.stroke(); }
  if (save.wp) { let [x, y] = w2m(save.wp[0], save.wp[1]); const dx = x - S / 2, dy = y - S / 2, d = Math.hypot(dx, dy); if (d > S / 2 - 8) { x = S / 2 + dx / d * (S / 2 - 8); y = S / 2 + dy / d * (S / 2 - 8); } mx.fillStyle = WP_GOLD; mx.strokeStyle = '#1a0f08'; mx.lineWidth = 2; mx.beginPath(); mx.moveTo(x, y - 7); mx.lineTo(x + 6, y); mx.lineTo(x, y + 7); mx.lineTo(x - 6, y); mx.closePath(); mx.fill(); mx.stroke(); }
  if (tp) { let [x, y] = w2m(tp.x, tp.z); const dx = x - S / 2, dy = y - S / 2, d = Math.hypot(dx, dy); if (d > S / 2 - 8) { x = S / 2 + dx / d * (S / 2 - 8); y = S / 2 + dy / d * (S / 2 - 8); } mx.fillStyle = '#ff3a1a'; mx.strokeStyle = '#fff'; mx.lineWidth = 2; mx.beginPath(); mx.arc(x, y, 6, 0, 7); mx.fill(); mx.stroke(); }
  mx.translate(S / 2, S / 2); mx.rotate(bearing(Math.sin(P.cy), Math.cos(P.cy)) * Math.PI / 180); mx.fillStyle = '#fff6dc'; mx.strokeStyle = '#1a0f08'; mx.lineWidth = 2; mx.beginPath(); mx.moveTo(0, -8); mx.lineTo(6, 6); mx.lineTo(0, 3); mx.lineTo(-6, 6); mx.closePath(); mx.fill(); mx.stroke();
  mx.restore();
}
const _pv = new T.Vector3();
function drawDeadEye() {
  const W = deov.width = innerWidth, Hh = deov.height = innerHeight; dex.clearRect(0, 0, W, Hh);
  // mark each tagged spot with a red X that follows the target
  const counts = {};
  DE.tags.forEach(tg => { const e = world.en.get(tg.e); if (!e) return; counts[tg.e] = (counts[tg.e] || 0) + 1; _pv.set(e.rx ?? e.x, (e.ry ?? e.y) + tg.hy - (e.crouch ? 0.45 : 0) + (counts[tg.e] - 1) * 0.12, e.rz ?? e.z).project(camera); if (_pv.z > 1) return;
    const x = (_pv.x * 0.5 + 0.5) * W, y = (-_pv.y * 0.5 + 0.5) * Hh; dex.strokeStyle = '#d0140a'; dex.lineWidth = 4; dex.beginPath(); dex.moveTo(x - 9, y - 9); dex.lineTo(x + 9, y + 9); dex.moveTo(x + 9, y - 9); dex.lineTo(x - 9, y + 9); dex.stroke(); });
  dex.fillStyle = '#ffe7a8'; dex.font = '22px Rye, serif'; dex.textAlign = 'center'; dex.fillText(DE.firing ? '' : `DEAD EYE · ${DE.tags.length}/6 marked · click to mark · X or right click to fire`, W / 2, Hh - 120);
}
