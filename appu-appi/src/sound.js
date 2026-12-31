// All sound is made in code, the little tune too.
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const TUNE = [72, 76, 79, 76, 81, 79, 76, 0, 74, 77, 81, 77, 79, 77, 74, 0, 72, 76, 79, 84, 83, 81, 79, 0, 77, 76, 74, 79, 72, 0, 72, 0], BASS = [48, 48, 53, 53, 50, 50, 55, 55, 48, 48, 57, 57, 53, 55, 48, 48], BEAT = 0.19;
export class Sound {
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = (this.ctx = new AC());
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.7; this.out.connect(c.destination); this.song = c.createGain(); this.song.gain.value = 0.55; this.song.connect(this.out); this.n = 0; this.next = 0;
    const len = c.sampleRate, b = (this.noise = c.createBuffer(1, len, len)), a = b.getChannelData(0); for (let i = 0; i < len; i++) a[i] = Math.random() * 2 - 1;
    this.eng = [0, 1].map((i) => { const o = c.createOscillator(), p = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; p.type = 'square'; p.detune.value = 9; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; o.connect(f); p.connect(f); f.connect(g).connect(this.out); o.start(); p.start(); return { o, p, g, f }; });
  }
  mute(m) { this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.7, this.ctx.currentTime, 0.05); }
  engine(i, v, on, boost) { if (!this.ctx) return; const t = this.ctx.currentTime, e = this.eng[i], f = 58 + v * 5.2 + (boost ? 45 : 0) + i * 7; e.o.frequency.setTargetAtTime(f, t, 0.07); e.p.frequency.setTargetAtTime(f / 2, t, 0.07); e.f.frequency.setTargetAtTime(300 + v * 26, t, 0.1); e.g.gain.setTargetAtTime(on ? 0.045 : 0, t, 0.1); }
  music(on, fast = 1) { // called every frame; notes are booked a little ahead
    if (!this.ctx || this.ctx.state !== 'running') return; const c = this.ctx; if (!on || this.muted) { this.next = 0; return; } if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.25) { const i = this.n++ % 64, late = this.next - c.currentTime, m = TUNE[i % 32]; if (m) this.tone(hz(m + (i > 31 && i % 4 === 0 ? 12 : 0)), BEAT * 0.85, 0.055, 'square', undefined, late, this.song); if (i % 2 === 0) this.tone(hz(BASS[(i >> 1) % 16]), BEAT * 1.4, 0.13, 'triangle', undefined, late, this.song); if (i % 4 === 2) this.hiss(0.05, 0.05, 6000, late, this.song); if (i % 8 === 4) this.hiss(0.1, 0.09, 1800, late, this.song); this.next += BEAT / fast; }
  }
  tone(f, d, vol = 0.15, type = 'triangle', to = f, late = 0, into = this.out) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + late, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.setValueAtTime(vol, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(into); o.start(t); o.stop(t + d + 0.02); }
  hiss(d, vol, f, late = 0, into = this.out, type = 'highpass') { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + late, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; l.type = type; l.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(l).connect(g).connect(into); s.start(t); s.stop(t + d + 0.02); }
  play(e, n = 0) {
    const run = (list, gap, d = 0.16, v = 0.13, type) => list.forEach((f, i) => this.tone(f, d, v, type, f, i * gap));
    if (e === 'count') this.tone(523, 0.22, 0.2, 'square'); else if (e === 'go') this.tone(1046, 0.6, 0.22, 'square'); else if (e === 'coin') run([988 * 2 ** (Math.min(n, 9) / 12), 1318 * 2 ** (Math.min(n, 9) / 12)], 0.06, 0.1, 0.1); else if (e === 'gift') run([523, 659, 784, 1046], 0.06, 0.12);
    else if (e === 'turbo') { this.tone(180, 0.7, 0.16, 'sawtooth', 900); this.hiss(0.7, 0.25, 900, 0, this.out, 'bandpass'); } else if (e === 'banana') this.tone(700, 0.2, 0.14, 'sine', 300); else if (e === 'shield' || e === 'saved') run([660, 880, 1320], 0.07); else if (e === 'ball') { this.tone(420, 0.3, 0.16, 'square', 160); this.hiss(0.2, 0.2, 700, 0, this.out, 'lowpass'); }
    else if (e === 'slip') { this.tone(1100, 0.8, 0.16, 'sine', 160); this.hiss(0.4, 0.2, 1500, 0, this.out, 'bandpass'); } else if (e === 'bump' || e === 'wall') { this.hiss(0.2, 0.5, 260, 0, this.out, 'lowpass'); this.tone(130, 0.14, 0.18, 'triangle', 60); } else if (e === 'lap') run([784, 988, 1175], 0.1, 0.18, 0.15); else if (e === 'win') run([523, 659, 784, 1046, 784, 1046, 1318], 0.13, 0.24, 0.16, 'square'); else if (e === 'end') run([523, 494, 523, 587], 0.16, 0.24); else if (e === 'tap') this.tone(660, 0.07, 0.08);
  }
}
