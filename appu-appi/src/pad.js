// Game controllers and TV remotes.
// Every button or stick direction has an id: "k96" = Android key code (sent by the TV app), "b0" = browser button,
// "x-" = stick left, "hx+" = D-pad right, "c:KeyZ" = a controller that acts as a keyboard.

export const ACTIONS = ['left', 'right', 'jump', 'brake', 'pause'];
const DEF = { // "jump" uses the gift in this game
  left: ['x-', 'hx-', 'z-', 'k21', 'b14', 'k102', 'k192', 'b4'], right: ['x+', 'hx+', 'z+', 'k22', 'b15', 'k103', 'k193', 'b5'],
  jump: ['k96', 'k100', 'k105', 'k188', 'k191', 'k195', 'k23', 'rt+', 'b0', 'b3', 'b7'],
  brake: ['k97', 'k99', 'k104', 'k189', 'k190', 'k194', 'k20', 'hy+', 'lt+', 'b1', 'b2', 'b6', 'b13'],
  pause: ['k108', 'k109', 'k110', 'k196', 'k197', 'b8', 'b9'],
};
const NAV = { left: DEF.left, right: DEF.right, up: ['y-', 'hy-', 'k19', 'b12'], down: ['y+', 'hy+', 'k20', 'b13'], ok: ['k96', 'k188', 'k23', 'b0'], back: ['k97', 'k189', 'b1'] };
const NAME = { 'x-': 'Stick left', 'x+': 'Stick right', 'y-': 'Stick up', 'y+': 'Stick down', 'z-': 'Right stick left', 'z+': 'Right stick right', 'hx-': 'D-pad left', 'hx+': 'D-pad right', 'hy-': 'D-pad up', 'hy+': 'D-pad down', 'lt+': 'L2', 'rt+': 'R2', k19: 'D-pad up', k20: 'D-pad down', k21: 'D-pad left', k22: 'D-pad right', k23: 'OK', k96: 'A', k97: 'B', k98: 'C', k99: 'X', k100: 'Y', k101: 'Z', k102: 'L1', k103: 'R1', k104: 'L2', k105: 'R2', k106: 'L3', k107: 'R3', k108: 'Start', k109: 'Select', k110: 'Mode', b0: 'A', b1: 'B', b2: 'X', b3: 'Y', b4: 'L1', b5: 'R1', b6: 'L2', b7: 'R2', b8: 'Select', b9: 'Start', b12: 'D-pad up', b13: 'D-pad down', b14: 'D-pad left', b15: 'D-pad right' };
export const nameOf = (id) => NAME[id] || (id.startsWith('c:') ? id.slice(2).replace(/^(Key|Digit|Arrow)/, '') : /^k(18[89]|19\d|20[0-3])$/.test(id) ? `Button ${id.slice(1) - 187}` : /^[bk]/.test(id) ? `Button ${id.slice(1)}` : `Axis ${id}`);
const isAxis = (id) => /^(x|y|z|rz|hx|hy|lt|rt|a\d+)[-+]$/.test(id);
const DEAD = 0.2;

export class Pad {
  constructor(map = {}, feel = 'normal', index = -1) {
    this.index = index; // which browser controller this is; -1: fed from outside
    this.map = map; this.feel = feel; this.held = new Set(); this.axes = {}; this.armed = {}; this.queue = []; this.web = new Set();
    this.steer = 0; this.brake = false; this.jump = false; this.present = false; this.hit = {}; this.last = ''; this.capture = null;
  }
  // One button went down or up
  feed(id, down) {
    this.present = true;
    if (!down) { this.held.delete(id); return; }
    if (this.held.has(id)) return;
    this.held.add(id); this.last = id;
    if (this.capture) { const f = this.capture; this.capture = null; f(id); } else this.queue.push(id); // queued, so a tap shorter than one frame still counts
  }
  axis(name, v, trusted = false) {
    if (!Number.isFinite(v)) return;
    if (trusted || Math.abs(v) < 0.4) this.armed[name] = true; // some pads have dead axes stuck at the end; wait until it has been in the middle
    if (!this.armed[name] && !(name === 'hx' || name === 'hy')) return;
    this.axes[name] = v;
    for (const s of ['-', '+']) { const id = name + s, q = s === '+' ? v : -v; if (q > 0.55 && !this.held.has(id)) this.feed(id, true); else if (q < 0.4 && this.held.has(id)) this.feed(id, false); }
  }
  clear() { this.held.clear(); this.queue.length = 0; this.axes = {}; }
  ids(action) { return this.map[action] ? [this.map[action]] : DEF[action].filter((id) => !Object.values(this.map).includes(id)); }
  navIds(k) {
    const own = { ok: 'jump', back: 'brake', left: 'left', right: 'right' }[k], mine = own && this.map[own], taken = Object.values(this.map);
    return [...NAV[k].filter((id) => id === 'k23' || !taken.includes(id)), ...(mine ? [mine] : [])];
  }
  nativeAxes(values) {
    ['x', 'y', 'z', 'rz', 'hx', 'hy', 'lt', 'rt'].forEach((name, i) => this.axis(name, values[i], true));
  }
  disconnect() {
    this.clear();
    this.web.clear();
    this.real = null;
    this.armed = {};
    this.present = false;
  }
  readWeb() {
    if (this.index < 0) return;
    // The Android activity already forwards these events to the page.
    if (globalThis.location?.hostname === 'appassets.androidplatform.net') return;
    let pads = [];
    try { pads = [...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected && p.index === this.index); } catch { /* blocked by the browser */ }
    if (this.real && !pads.some(p => p.index === this.real.index)) this.disconnect();
    const now = new Set();
    for (const p of pads.slice(0, 1)) {
      this.present = true; this.real = p;
      p.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.4) now.add('b' + i); });
      const std = p.mapping === 'standard', n = p.axes.length;
      p.axes.forEach((v, i) => { if (!(i === 9 && !std) && !(n === 8 && i > 5 && !std)) this.axis(['x', 'y'][i] || (std && i === 2 ? 'z' : 'a' + i), v, std); });
      if (!std && n === 8) { this.axis('hx', p.axes[6]); this.axis('hy', p.axes[7]); }
      if (!std && n > 9) { const v = p.axes[9], a = Math.round((v + 1) * 3.5) * (Math.PI / 4), on = Math.abs(v) <= 1.01; this.axis('hx', on ? Math.sin(a) : 0); this.axis('hy', on ? -Math.cos(a) : 0); } // D-pad as one "hat" axis
    }
    for (const id of now) if (!this.web.has(id)) this.feed(id, true);
    for (const id of this.web) if (!now.has(id)) this.feed(id, false);
    this.web = now;
  }
  push(action) { // how far a direction is pressed, 0..1
    let m = 0;
    for (const id of this.ids(action)) {
      if (isAxis(id)) { const v = (this.axes[id.slice(0, -1)] || 0) * (id.endsWith('+') ? 1 : -1); m = Math.max(m, Math.min(1, (v - DEAD) / (0.85 - DEAD))); } else if (this.held.has(id)) m = 1;
    }
    return m;
  }
  read() {
    this.hit = {}; this.jump = false; this.brake = false; this.steer = 0; this.used = false;
    this.readWeb();
    const q = this.queue.splice(0), any = (ids, f) => ids.some(f);
    for (const a of ['jump', 'brake', 'pause']) this.hit[a] = any(this.ids(a), (id) => q.includes(id));
    for (const k in NAV) this.hit[k] = any(this.navIds(k), (id) => q.includes(id));
    this.jump = this.hit.jump; this.brake = any(this.ids('brake'), (id) => this.held.has(id));
    const s = this.push('left') - this.push('right'), m = Math.abs(s);
    this.steer = Math.sign(s) * (this.feel === 'soft' ? 0.72 * m ** 1.5 : this.feel === 'fast' ? Math.min(1, m * 1.7) : m);
    this.used = q.length > 0 || m > 0;
    return this;
  }
  rumble(k, ms) { try { this.real?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k * 0.6 })?.catch?.(() => {}); } catch { /* no motor */ } }
}

// Move focus to the nearest button in a direction
export function moveFocus(root, dir) {
  const list = [...root.querySelectorAll('button, input')].filter((b) => b.offsetParent && !b.disabled), cur = list.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) return list[0]?.focus();
  const c = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = c(cur);
  const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
  let best = null, score = 1e9;
  for (const b of list) {
    if (b === cur) continue;
    const [u, v] = c(b), along = (u - x) * dx + (v - y) * dy, across = Math.abs((u - x) * dy) + Math.abs((v - y) * dx);
    if (along < 6 || (dx && across > 24)) continue;
    const s = along + across * (dx ? 3 : 0.45); if (s < score) { score = s; best = b; }
  }
  best?.focus();
}

// Positive steering turns left in the bike's coordinate system.
export function stickPosition(x, y, reach, mode, feel) {
  const dx = Math.max(-reach, Math.min(reach, x));
  const dy = mode === 'steer' ? 0 : y;
  const m = Math.max(0, (Math.abs(dx) / reach - 0.1) / 0.9);
  const strength = feel === 'soft' ? 0.75 * m ** 1.6 : feel === 'fast' ? Math.min(1, m * 1.6) : m ** 1.2;
  return { dx, dy, steer: strength ? -Math.sign(dx) * strength : 0 };
}
