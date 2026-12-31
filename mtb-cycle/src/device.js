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

// TVs have weak chips behind a big screen: far fewer polygons, and the power saved goes into a sharper picture.
// `lines` is the height the game is drawn at.
const TV = [
  { lines: 480, small: 0.3, far: 0.25, close: false, shadowEvery: 3 },
  { lines: 540, small: 0.35, far: 0.3, close: false, shadowEvery: 3 },
  { lines: 720, small: 0.45, far: 0.35, close: false, shadowEvery: 3 },
  { lines: 900, small: 0.55, far: 0.4, close: false, shadowEvery: 2 },
  { lines: 1080, small: 0.6, far: 0.5, close: false, shadowEvery: 2 },
];

export class Quality {
  constructor(saved, savedLite, onChange, mode = 'auto', flat = true) {
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
    this.lite = savedLite ?? (isTV || (isMobile && (cores < 8 || mem < 6)));
    this.tv = isTV && this.lite; this.tiers = this.tv ? TV : this.lite ? LITE : TIERS; this.max = this.tv ? 4 : this.lite || isMobile ? 2 : 3;
    const guess = this.lite && !this.tv ? 1 : 2;
    this.slow = flat; this.mode = mode;
    this.tier = Math.min(this.max, Number.isInteger(saved) ? Math.max(0, saved) : guess);
    this.onChange = onChange; this.reset();
  }
  get now() { return this.tiers[this.tier]; }
  get ratio() { return Math.min(devicePixelRatio, this.now.lines ? this.now.lines / innerHeight : this.now.ratio); }
  get flat() { return this.tv && this.mode !== 'sharp' && (this.mode === 'smooth' || this.slow); } // no real-time shadows
  // The player's choice on a TV
  choose(mode) { this.floor = 0; this.tried = null; this.mode = mode; this.slow = true; this.max = mode === 'smooth' ? 1 : 4; this.set(mode === 'smooth' ? 1 : mode === 'sharp' ? 4 : 2); }
  reset() { this.t = this.tv ? -8 : -1.2; this.n = 0; this.good = 0; } // skip the first moments after a load. A TV's processor needs some seconds to get up to speed
  // Called with every real frame time while riding
  sample(dt) {
    this.t += dt; if (this.t <= 0) return;
    this.n++;
    if (this.t < 1.2) return;
    const fps = this.n / this.t;
    this.t = 0; this.n = 0; this.fps = fps;
    if (this.tv) {
      if (this.mode === 'sharp') return;
      if (fps < 42 && !this.slow) this.slow = true;
      // Fewer lines only help when the graphics chip is the slow part. If they did not, go back to the sharper picture and stay there.
      const was = this.tried; this.tried = null;
      if (was && fps < was.fps * 1.12) { this.floor = this.max = was.tier; return this.set(was.tier); }
      if (fps < 42 && this.tier > (this.floor || 0)) this.tried = { tier: this.tier, fps };
      if (fps < 42 && this.tier > (this.floor || 0)) { this.max = this.tier - 1; this.set(fps < 28 ? Math.max(0, this.tier - 2) : this.tier - 1); }
      else if (fps > 48) {
        if (++this.good >= 4 && this.tier < this.max) this.set(this.tier + 1);
        else if (this.good === 8 && this.tier === 4 && this.slow) { this.slow = false; this.onChange(4); } // a strong TV: real-time shadows from the next race on
      }
      else this.good = 0;
      return;
    }
    if (fps < 34 && !this.lite && this.tier <= 1 && !this.wantLite) { this.wantLite = true; this.onChange(this.tier); } // next time, start in the light mode
    if (fps < (this.lite ? 44 : 50) && this.tier > 0) { this.max = this.tier - 1; this.set(fps < 28 ? Math.max(0, this.tier - 2) : this.tier - 1); }
    else if (fps > (this.lite ? 51 : 57)) { if (++this.good >= 5 && this.tier < this.max) this.set(this.tier + 1); }
    else this.good = 0;
  }
  set(t) { this.tier = t; this.good = 0; this.t = -0.6; this.n = 0; this.onChange(t); }
}
