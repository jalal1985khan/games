// Hears quacks. Ears turns loudness into quacks and knows nothing about the browser; Mic feeds it from the microphone.
// Nothing is recorded or sent anywhere: only the loudness of this very moment is looked at.
export class Ears {
  constructor(usual = 0.1) { this.floor = 0.006; this.usual = usual; this.heard = 0; this.on = false; this.loud = false; this.peak = 0; this.t = 0; this.rest = 1; this.level = 0; }
  get open() { return Math.max(0.02, this.floor * 3.2); }
  get mark() { return Math.max(this.usual * 1.9, this.open * 2); } // louder than this is a shout
  feed(level, dt) { // answers null, 'quack' at once when one starts, then 'loud' if it turns out loud or long
    this.level = level; let out = null; this.rest += dt;
    if (!this.on) {
      if (level > this.open && this.rest > 0.05 && (this.rest > 0.25 || level > this.peak * 0.45)) { this.on = true; this.loud = false; this.peak = level; this.t = 0; out = 'quack'; if (level > this.mark) { this.loud = true; out = 'loud'; } }
      else this.floor += (level - this.floor) * Math.min(1, dt * (level < this.floor ? 6 : 0.7));
      return out;
    }
    this.t += dt; this.peak = Math.max(this.peak, level);
    if (!this.loud && (this.peak > this.mark || this.t > 0.42)) { this.loud = true; out = 'loud'; }
    if (level < Math.max(this.open * 0.6, this.peak * 0.33)) this.close(); else if (this.t > 2.2) { this.floor = Math.max(this.floor, level * 0.8); this.close(); } // no duck quacks that long: a fan or a song
    return out;
  }
  close() { this.on = false; this.rest = 0; if (this.t > 1.6) return; const shout = this.peak > this.mark, by = shout ? 0.06 : this.heard < 3 ? 0.4 : 0.12; this.heard++; this.usual = Math.max(0.03, Math.min(0.3, this.usual + (this.peak - this.usual) * by)); } // learns how loud this person normally is
}
export class Mic {
  constructor(usual) { this.ears = new Ears(usual); this.state = 'off'; } // off, ask, on, none
  async start(ctx) {
    if (this.state === 'on') return true; if (this.asking) return this.asking; if (!ctx || !navigator.mediaDevices?.getUserMedia) { this.state = 'none'; return false; }
    this.state = 'ask'; const turn = (this.turn = (this.turn || 0) + 1);
    return (this.asking = (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } }); if (turn !== this.turn) { stream.getTracks().forEach((t) => t.stop()); return false; }
        this.stream = stream; const src = ctx.createMediaStreamSource(stream), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 220; lp.type = 'lowpass'; lp.frequency.value = 4200; this.eye = ctx.createAnalyser(); this.eye.fftSize = 1024; this.buf = new Float32Array(1024); src.connect(hp).connect(lp).connect(this.eye); this.src = src; stream.getTracks().forEach((t) => { t.onended = () => this.stop('none'); }); this.state = 'on'; return true;
      } catch { if (turn === this.turn) this.state = 'none'; return false; } finally { this.asking = null; }
    })());
  }
  stop(state = 'off') { this.turn = (this.turn || 0) + 1; this.stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); this.src?.disconnect(); this.stream = this.src = null; this.state = state; }
  hear(dt) { if (this.state !== 'on') return null; this.eye.getFloatTimeDomainData(this.buf); let a = 0; for (const v of this.buf) a += v * v; return this.ears.feed(Math.sqrt(a / this.buf.length), dt); }
}
