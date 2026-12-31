// All sound is made in code, no audio files.
export class Sound {
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = (this.ctx = new AC()); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.7; this.out.connect(c.destination);
    // The two-stroke "tuk-tuk": a low buzz that is chopped at the firing rate
    this.eng = c.createOscillator(); this.eng.type = 'sawtooth'; this.chop = c.createOscillator(); this.chop.type = 'square'; const depth = (this.depth = c.createGain()), low = c.createBiquadFilter(), g = c.createGain(); this.engG = c.createGain(); this.engG.gain.value = 0;
    low.type = 'lowpass'; low.frequency.value = 520; depth.gain.value = 0.5; g.gain.value = 0.5; this.eng.connect(low).connect(g).connect(this.engG).connect(this.out); this.chop.connect(depth).connect(g.gain); this.eng.start(); this.chop.start();
    const n = c.sampleRate, b = (this.noise = c.createBuffer(1, n, n)), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
  }
  mute(m) { this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.7, this.ctx.currentTime, 0.05); }
  drive(v, on, air) { if (!this.ctx) return; const t = this.ctx.currentTime, e = this.electric; this.depth.gain.value = e ? 0 : 0.5; if (e) { this.eng.frequency.setTargetAtTime(150 + v * 11 + (air ? 60 : 0), t, 0.1); this.engG.gain.setTargetAtTime(on ? 0.05 : 0, t, 0.1); return; } // a battery motor only hums
    this.eng.frequency.setTargetAtTime(62 + v * 2.6 + (air ? 30 : 0), t, 0.08); this.chop.frequency.setTargetAtTime(13 + v * 0.55, t, 0.08); this.engG.gain.setTargetAtTime(on ? 0.13 : 0, t, 0.1); }
  tone(f, d, vol = 0.15, type = 'triangle', to = f, late = 0) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + late, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.setValueAtTime(vol, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(this.out); o.start(t); o.stop(t + d + 0.02); }
  thud(vol, f) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; l.type = 'lowpass'; l.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); s.connect(l).connect(g).connect(this.out); s.start(t); s.stop(t + 0.36); }
  play(e, n = 0) {
    if (e === 'horn') { for (const l of [0, 0.16]) { this.tone(392, 0.12, 0.1, 'square', 392, l); this.tone(494, 0.12, 0.08, 'sawtooth', 494, l); } } else if (e === 'coin') { const f = 880 * 2 ** (Math.min(n, 12) / 12); this.tone(f, 0.07, 0.1); this.tone(f * 1.5, 0.14, 0.1, 'triangle', f * 1.5, 0.05); } else if (e === 'jump') this.tone(200, 0.2, 0.14, 'sine', 460); else if (e === 'land') this.thud(0.35, 220); else if (e === 'moo') this.tone(150, 0.6, 0.16, 'sawtooth', 105);
    else if (e === 'crash') { this.thud(0.9, 900); this.tone(140, 0.35, 0.25, 'sawtooth', 45); } else if (e === 'saved' || e === 'power') [440, 660, 990].forEach((f, i) => this.tone(f, 0.16, 0.12, 'triangle', f, i * 0.06)); else if (e === 'pickup') [523, 784].forEach((f, i) => this.tone(f, 0.16, 0.14, 'triangle', f, i * 0.1)); else if (e === 'fare') [659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.18, 0.14, 'triangle', f, i * 0.08)); else if (e === 'over') [392, 330, 262].forEach((f, i) => this.tone(f, 0.3, 0.16, 'triangle', f, i * 0.2)); else if (e === 'missed') this.tone(300, 0.3, 0.1, 'triangle', 200);
  }
}
