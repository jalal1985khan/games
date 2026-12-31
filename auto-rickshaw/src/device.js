// What are we running on? The same light picture is used everywhere; only its sharpness changes.
const q = new URLSearchParams(location.search);
export const isTV = q.has('tv') || /\bTV\b|SmartTV|SMART-TV|GoogleTV|Android TV|BRAVIA|AFT[A-Z]|Tizen.*TV|Web0S|webOS\.TV|CrKey|Roku|HbbTV/i.test(navigator.userAgent);
export const isMobile = !isTV && matchMedia('(pointer: coarse)').matches;

// Lines the picture is drawn with. Drops when the frame rate does, and climbs back slowly.
const LINES = [432, 540, 648, 720, 900, 1080, 1440];
export class Sharpness {
  constructor(saved, change) {
    this.max = isTV ? 4 : LINES.length - 1; this.i = Math.min(this.max, Number.isInteger(saved) ? saved : isTV || isMobile ? 2 : 5); this.change = change; this.reset();
  }
  get lines() { return LINES[this.i]; }
  get ratio() { return Math.min(devicePixelRatio, LINES[this.i] / Math.min(innerHeight, innerWidth)); }
  reset() { this.t = -1; this.n = 0; this.good = 0; }
  sample(dt) {
    if (dt > 0.25) return this.reset();
    this.t += dt; if (this.t <= 0) return; this.n++; if (this.t < 1.2) return;
    this.fps = this.n / this.t; this.t = 0; this.n = 0;
    if (this.fps < (isTV ? 48 : 54) && this.i > 0) { this.max = this.i - 1; this.go(this.i - (this.fps < 32 && this.i > 1 ? 2 : 1)); } else if (this.fps > 56) { if (++this.good >= 6 && this.i < this.max) this.go(this.i + 1); } else this.good = 0;
  }
  go(i) { this.i = i; this.t = -0.6; this.n = 0; this.good = 0; this.change(i); }
}
