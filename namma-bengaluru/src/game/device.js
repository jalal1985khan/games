// What are we running on, and which way of drawing suits it?
//  - full: PBR materials, reflections, real shadows and film-style effects, for computers and strong phones
//  - lite: simple shading and far lighter models. The default on every device
// The two use different shaders and models, so changing between them reloads the page.
const q = new URLSearchParams(globalThis.location?.search || ''), ua = globalThis.navigator?.userAgent || '';
export const isTV = q.has('tv') || /\bTV\b|SmartTV|SMART-TV|GoogleTV|Android TV|BRAVIA|AFT[A-Z]|Tizen.*TV|Web0S|webOS\.TV|CrKey|Roku|HbbTV/i.test(ua);
export const isMobile = !isTV && !!globalThis.matchMedia?.('(pointer: coarse)').matches;

export const LEVELS = isTV ? [['smooth', 'Smooth'], ['clear', 'Clear']]
  : isMobile ? [['smooth', 'Smooth'], ['clear', 'Clear'], ['low', 'Rich']]
    : [['clear', 'Light'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']];
const weak = isTV || (navigator.hardwareConcurrency || 4) < 6 || (navigator.deviceMemory || 4) < 4;
export const FIRST = isTV || (isMobile && weak) ? 'smooth' : 'clear'; // everywhere: it opens quickly and runs smoothly, and a strong computer can pick more in Settings
export const isLite = (n) => n === 'smooth' || n === 'clear';

// The level is needed before anything is built, so it is read here and not in the menu
const saved = () => { try { return JSON.parse(localStorage.getItem('ns-set'))?.q; } catch { return null; } };
const want = q.get('q') || saved();
export const LEVEL = LEVELS.some(([k]) => k === want) ? want : FIRST;
export const LITE = isLite(LEVEL);
