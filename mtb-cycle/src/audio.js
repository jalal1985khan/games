// All sound is synthesised, no audio files.
import { GAME } from './game.js';
export class Sound {
  constructor() { this.muted = false; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.8; this.out.connect(c.destination);
    const len = c.sampleRate * 2, buf = (this.noise = c.createBuffer(1, len, c.sampleRate)), a = buf.getChannelData(0);
    for (let i = 0; i < len; i++) a[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => {
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
      const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const g = c.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(this.out); s.start(0, Math.random());
      return { fl, g };
    };
    this.wind = loop('bandpass', 500, 0.6); this.tyre = loop('lowpass', 220, 0.8); this.skid = loop('bandpass', 1500, 1.2);
    this.tick = 0;
    if (GAME.engine) { // two detuned saws through a filter; the pitch climbs and drops with every gear
      const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 2; g.gain.value = 0; f.connect(g).connect(this.out);
      const osc = [['sawtooth', 1], ['square', 0.502]].map(([type, k]) => { const o = c.createOscillator(); o.type = type; o.frequency.value = GAME.engine * k; o.connect(f); o.start(); return { o, k }; });
      this.motor = { f, g, osc, rev: 0 };
    }
  }
  mute(m) { this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05); }
  ride(v, ground, brake, coasting, dt, on) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = on ? Math.min(1, v / 22) : 0, set = (p, x) => p.setTargetAtTime(x, t, 0.07);
    set(this.wind.g.gain, k * k * 0.32); set(this.wind.fl.frequency, 350 + k * 900);
    set(this.tyre.g.gain, ground ? k * 0.55 : 0); set(this.tyre.fl.frequency, 110 + k * 260);
    set(this.skid.g.gain, brake && on ? 0.12 * Math.min(1, v / 8) : 0);
    if (this.motor) {
      const M = this.motor, n = v / 8.5, gear = Math.min(4, Math.floor(n)), want = brake ? 0.15 : ground ? (gear === 4 ? n - 4 : n - gear) * 0.65 + 0.25 : 1; // the wheel spins freely in the air
      M.rev += (Math.min(1.1, want) - M.rev) * Math.min(1, dt * 9);
      for (const { o, k } of M.osc) set(o.frequency, GAME.engine * k * (1 + M.rev * 1.7 + gear * 0.12));
      set(M.f.frequency, 260 + M.rev * 900); set(M.g.gain, on ? 0.07 + M.rev * 0.08 : 0);
    }
    if (!this.motor && on && coasting && v > 2) { this.tick += dt * v * 1.6; if (this.tick > 1) { this.tick = 0; this.blip(3200, 0.012, 0.035, 'square'); } }
  }
  blip(f, dur, vol = 0.2, type = 'sine', to = f, delay = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  hit(vol, f = 300, dur = 0.25) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; fl.type = 'lowpass'; fl.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + dur);
  }
  coin(n) { const f = 880 * Math.pow(2, Math.min(n, 12) / 12); this.blip(f, 0.09, 0.13, 'triangle'); this.blip(f * 1.5, 0.2, 0.13, 'triangle', f * 1.5, 0.06); }
  power(k) { const f = { nitro: 300, gear: 420, tyre: 360, energy: 520 }[k]; this.blip(f, 0.4, 0.16, 'sawtooth', f * 3); this.blip(f * 2, 0.3, 0.14, 'triangle', f * 4, 0.08); if (k === 'nitro') this.hit(0.6, 2400, 0.7); }
  jump() { this.blip(180, 0.18, 0.18, 'sine', 420); }
  land(k) { this.hit(0.3 + k * 0.5, 180 + k * 200, 0.22); this.blip(90, 0.16, 0.3 * k + 0.1, 'sine', 45); }
  crash() { this.hit(1, 900, 0.5); this.blip(140, 0.4, 0.4, 'sawtooth', 40); }
  gate() { [660, 880, 1320].forEach((f, i) => this.blip(f, 0.22, 0.14, 'triangle', f, i * 0.07)); }
  count(go) { this.blip(go ? 1046 : 523, go ? 0.5 : 0.18, 0.22, 'square'); }
  win() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.blip(f, 0.28, 0.17, 'triangle', f, i * 0.12)); }
}
