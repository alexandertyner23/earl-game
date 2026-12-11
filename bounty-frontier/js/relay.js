// Co-op relay over Nostr: short-lived messages passed through public relays on wss port 443.
// Used when two players can't link up directly (phone hotspots, strict networks).
// NRelay.open(room, onMsg(fromId, msg)) -> Promise<bool>; NRelay.send(msg); NRelay.close(); NRelay.me
(function () {
  const URLS = ['wss://nos.lol', 'wss://relay.primal.net', 'wss://nostr.mom', 'wss://relay.snort.social'];
  const KIND = 25050, PUB = 2, FLUSH = 120, CHUNK = 45000;
  const R = { socks: [], q: [], seq: 0, seen: new Map(), parts: new Map(), tag: '', on: null, timer: 0, sk: null, me: '' };
  let toolsP = null;
  function loadTools() {
    if (window.NostrTools) return Promise.resolve();
    if (!toolsP) toolsP = new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/nostr-tools@2.10.4/lib/nostr.bundle.js';
      s.onload = () => window.NostrTools ? res() : rej(); s.onerror = () => { toolsP = null; rej(); }; document.head.appendChild(s);
    });
    return toolsP;
  }
  async function hashTag(room) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('coop-relay/' + room));
    return [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
  }
  function deliver(f, body) {
    let d; try { d = JSON.parse(body); } catch (e) { return; }
    if (Array.isArray(d)) for (const m of d) try { R.on && R.on(f, m); } catch (e) { console.error(e); }
  }
  function got(ev) {
    let c; try { c = JSON.parse(ev.content); } catch (e) { return; }
    if (!c || !c.f || c.f === R.me) return;
    const key = c.f + ':' + c.s + ':' + (c.k || 0);
    if (R.seen.has(key)) return; R.seen.set(key, Date.now());
    if (R.seen.size > 4000) { const cut = Date.now() - 30000; for (const [k, t] of R.seen) if (t < cut) R.seen.delete(k); }
    if (c.n > 1) {   // one big message split into pieces
      const pk = c.f + ':' + c.s; let p = R.parts.get(pk); if (!p) R.parts.set(pk, p = { n: c.n, got: 0, a: [], t: Date.now() });
      if (p.a[c.k] == null) { p.a[c.k] = c.b; p.got++; }
      if (p.got === p.n) { R.parts.delete(pk); deliver(c.f, p.a.join('')); }
      return;
    }
    deliver(c.f, c.b);
  }
  function connect(url) {
    return new Promise(res => {
      let ws; try { ws = new WebSocket(url); } catch (e) { return res(null); }
      const t = setTimeout(() => { try { ws.close(); } catch (e) {} res(null); }, 7000);
      ws.onopen = () => {
        clearTimeout(t);
        ws.send(JSON.stringify(['REQ', 'c', { kinds: [KIND], '#t': [R.tag], since: Math.floor(Date.now() / 1000) - 10 }]));
        res(ws);
      };
      ws.onerror = () => { clearTimeout(t); res(null); };
      ws.onmessage = m => { let d; try { d = JSON.parse(m.data); } catch (e) { return; } if (d[0] === 'EVENT' && d[2]) got(d[2]); };
      ws.onclose = () => { const i = R.socks.indexOf(ws); if (i >= 0) R.socks.splice(i, 1); if (R.on) setTimeout(() => reopen(url), 2000); };
    });
  }
  async function reopen(url) { if (!R.on || R.socks.some(s => s.url.startsWith(url))) return; const ws = await connect(url); if (ws && R.on) R.socks.push(ws); else if (ws) ws.close(); }
  function publish(content) {
    const ev = NostrTools.finalizeEvent({ kind: KIND, created_at: Math.floor(Date.now() / 1000), tags: [['t', R.tag]], content }, R.sk);
    const raw = JSON.stringify(['EVENT', ev]); let n = 0;
    for (const ws of R.socks) { if (n >= PUB) break; if (ws.readyState === 1) { try { ws.send(raw); n++; } catch (e) {} } }
  }
  function flush() {
    if (!R.q.length) return;
    const body = JSON.stringify(R.q); R.q = []; const s = ++R.seq;
    if (body.length <= CHUNK) return publish(JSON.stringify({ f: R.me, s, b: body }));
    const n = Math.ceil(body.length / CHUNK);
    for (let k = 0; k < n; k++) publish(JSON.stringify({ f: R.me, s, k, n, b: body.slice(k * CHUNK, (k + 1) * CHUNK) }));
  }
  window.NRelay = {
    get me() { return R.me; },
    get up() { return R.socks.some(s => s.readyState === 1); },
    async open(room, onMsg) {
      this.close();
      try { await Promise.race([loadTools(), new Promise((_, j) => setTimeout(j, 9000))]); } catch (e) { return false; }
      R.sk = NostrTools.generateSecretKey(); R.me = 'r' + Math.random().toString(36).slice(2, 10);
      R.tag = await hashTag(room); R.on = onMsg; R.seq = 0; R.q = []; R.seen.clear(); R.parts.clear();
      const socks = (await Promise.all(URLS.map(connect))).filter(Boolean);
      if (!R.on) { socks.forEach(s => s.close()); return false; }
      R.socks = socks; if (!socks.length) { R.on = null; return false; }
      R.timer = setInterval(flush, FLUSH);
      return true;
    },
    send(m) { if (R.on) R.q.push(m); },
    flush,
    close() {
      if (R.on && R.q.length) try { flush(); } catch (e) {}
      R.on = null; clearInterval(R.timer); const s = R.socks; R.socks = [];
      for (const ws of s) { ws.onclose = null; ws.onmessage = null; setTimeout(() => { try { ws.close(); } catch (e) {} }, 1000); }   // let the goodbye go out first
    },
  };
})();
