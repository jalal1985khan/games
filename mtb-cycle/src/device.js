// What are we running on, and how much can it draw?
const ua = navigator.userAgent;
export const isTV = /\bTV\b|SmartTV|SMART-TV|GoogleTV|Android TV|BRAVIA|AFT[A-Z]|Tizen.*TV|Web0S|webOS\.TV|CrKey|Roku|HbbTV/i.test(ua) || new URLSearchParams(location.search).has('tv');
export const isMobile = !isTV && matchMedia('(pointer: coarse)').matches;

// The game always advances in real time. Only the picture gets lighter.
export const TIERS = [
  { ratio: 0.8, small: 0.4, far: 0.5, close: false, shadowEvery: 3 },
  { ratio: 1, small: 0.6, far: 0.7, close: false, shadowEvery: 2 },
  { ratio: 1.3, small: 0.85, far: 0.9, close: true, shadowEvery: 2 },
  { ratio: 1.75, small: 1, far: 1, close: true, shadowEvery: 1 },
];

// `lite` swaps the PBR shaders for simple ones and uses lighter models. Fixed while the page is open.
const LITE = [
  { ratio: 0.75, small: 0.35, far: 0.3, close: false, shadowEvery: 3 },
  { ratio: 1, small: 0.45, far: 0.4, close: false, shadowEvery: 2 },
  { ratio: 1.25, small: 0.6, far: 0.5, close: false, shadowEvery: 2 },
];

export class Quality {
  constructor(saved, savedLite, onChange) {
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
    this.lite = savedLite ?? (isTV || (isMobile && (cores < 8 || mem < 6)));
    this.tiers = this.lite ? LITE : TIERS; this.max = this.lite || isMobile ? 2 : 3;
    const guess = this.lite ? 1 : 2;
    this.tier = Math.min(this.max, Number.isInteger(saved) ? Math.max(0, saved) : guess);
    this.onChange = onChange; this.reset();
  }
  get now() { return this.tiers[this.tier]; }
  reset() { this.t = -1.2; this.n = 0; this.good = 0; } // skip the first moments after a load
  // Called with every real frame time while riding
  sample(dt) {
    this.t += dt; if (this.t <= 0) return;
    this.n++;
    if (this.t < 1.2) return;
    const fps = this.n / this.t;
    this.t = 0; this.n = 0; this.fps = fps;
    if (fps < 34 && !this.lite && this.tier <= 1 && !this.wantLite) { this.wantLite = true; this.onChange(this.tier); } // next time, start in the light mode
    if (fps < (this.lite ? 44 : 50) && this.tier > 0) { this.max = this.tier - 1; this.set(fps < 28 ? Math.max(0, this.tier - 2) : this.tier - 1); }
    else if (fps > (this.lite ? 51 : 57)) { if (++this.good >= 5 && this.tier < this.max) this.set(this.tier + 1); }
    else this.good = 0;
  }
  set(t) { this.tier = t; this.good = 0; this.t = -0.6; this.n = 0; this.onChange(t); }
}
