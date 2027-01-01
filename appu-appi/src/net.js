// Online play: two devices find each other with a code and then talk directly (WebRTC). The website only passes on the two connection texts.
const API = (import.meta.env.VITE_API_BASE || '') + '/api/room';
const wait = (ms) => new Promise((f) => setTimeout(f, ms));
async function ask(data) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
  try { const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: stop.signal }), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; }
  catch (e) { throw new Error(['none', 'full', 'version'].includes(e.message) ? e.message : 'server'); } finally { clearTimeout(t); }
}

export class Link {
  // on: { open(), lost(), message(m), state(m) }; version: tells games and message formats apart (Kart 1, Auto Rickshaw Rush 101), goes up when the messages change
  constructor(on, version = 1) {
    this.on = on; this.version = version; this.up = this.dead = false; this.off = 0; this.rtt = 1e9; this.last = 0;
    const pc = (this.pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] }));
    this.sure = this.wire('sure', 1, {}); this.fast = this.wire('fast', 2, { ordered: false, maxRetransmits: 0 }); // events must arrive; positions may get lost
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') this.lose(); };
  }
  wire(name, id, how) {
    const c = this.pc.createDataChannel(name, { negotiated: true, id, ...how });
    c.onopen = () => { if (this.sure.readyState === 'open' && this.fast.readyState === 'open' && !this.up && !this.dead) this.ready(); }; c.onclose = () => this.lose();
    c.onmessage = (e) => { this.last = this.beat = performance.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (!Array.isArray(m)) return;
      if (m[0] === 'ping') this.send(this.fast, ['pong', m[1], performance.now()]); else if (m[0] === 'pong') { const r = performance.now() - m[1]; if (r < this.rtt * 1.2) { this.rtt = Math.min(r, this.rtt * 1.2); this.off = m[2] + r / 2 - performance.now(); } } else if (m[0] === 'bye') this.lose(); else if (c === this.fast) this.on.state(m); else this.on.message(m); };
    return c;
  }
  ready() {
    this.up = true; this.last = this.beat = performance.now(); for (let i = 0; i < 5; i++) setTimeout(() => this.ping(), i * 120);
    this.timer = setInterval(() => { const now = performance.now(); if (now - this.beat > 1500) this.last = now; this.beat = now; this.ping(); if (now - this.last > (this.patience || 7000)) this.lose(); }, 500); // a device that was busy itself does not blame the other one
    this.on.open();
  }
  ping() { this.send(this.fast, ['ping', performance.now()]); }
  send(c, m) { if (c.readyState === 'open' && c.bufferedAmount < 60000) try { c.send(JSON.stringify(m)); } catch { /* closing */ } }
  say(...m) { this.send(this.sure, m); }
  move(m) { this.send(this.fast, m); }
  theirs() { return performance.now() + this.off; } // the other device's clock
  async mine() { // this device's connection text, once it knows its addresses
    const pc = this.pc; if (pc.iceGatheringState !== 'complete') await Promise.race([new Promise((f) => pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') f(); })), wait(3000)]); return pc.localDescription.sdp;
  }
  async host(show) {
    await this.pc.setLocalDescription(await this.pc.createOffer()); const r = await ask({ a: 'make', v: this.version, offer: await this.mine() }); this.room = r; if (this.dead) { this.forget(); return; } show(r.code);
    let bad = 0; while (!this.dead) { await wait(1500); if (this.dead) return; let a; try { a = await ask({ a: 'wait', ...r }); bad = 0; } catch (e) { if (e.message === 'none' || ++bad > 5) throw e; continue; } if (a.answer) { this.room = null; await this.pc.setRemoteDescription({ type: 'answer', sdp: a.answer }); break; } }
    await this.soon();
  }
  async join(code) {
    const { offer } = await ask({ a: 'join', v: this.version, code }); await this.pc.setRemoteDescription({ type: 'offer', sdp: offer }); await this.pc.setLocalDescription(await this.pc.createAnswer());
    await ask({ a: 'answer', code, answer: await this.mine() }); await this.soon();
  }
  async soon() { for (let i = 0; i < 100 && !this.up && !this.dead; i++) await wait(250); if (this.failed || (!this.up && !this.dead)) { this.end(); throw new Error('blocked'); } }
  forget() { if (this.room) ask({ a: 'drop', code: this.room.code, key: this.room.key }).catch(() => {}); this.room = null; }
  lose() { if (this.dead) return; const was = this.up; this.failed = !was; this.end(); if (was) this.on.lost(); }
  end() { if (this.dead) return; this.say('bye'); this.dead = true; this.up = false; clearInterval(this.timer); this.forget(); const pc = this.pc; setTimeout(() => pc.close(), 300); }
}
