// Game controllers and TV remotes. Not used on phones, which are touch only.
import { isMobile } from './device.js';

const JUMP = [0, 3, 5, 7], BRAKE = [1, 2, 4, 6], START = [8, 9];

export class Pad {
  constructor() { this.prev = {}; this.steer = 0; this.brake = false; this.jump = false; this.present = false; }
  read() {
    this.jump = false; this.brake = false; this.steer = 0; this.hit = {};
    if (isMobile || !navigator.getGamepads) return this;
    let pads = [];
    try { pads = [...navigator.getGamepads()].filter((p) => p && p.connected); } catch { /* blocked by the browser */ }
    this.present = pads.length > 0;
    const now = { jump: false, brake: false, start: false, left: false, right: false, up: false, down: false };
    for (const p of pads) {
      const on = (i) => !!p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4);
      let x = p.axes[0] || 0, y = p.axes[1] || 0;
      if (p.mapping === 'standard') { if (on(14)) x = -1; if (on(15)) x = 1; if (on(12)) y = -1; if (on(13)) y = 1; }
      else if (p.axes.length > 9 && Math.abs(p.axes[9]) <= 1.01) { // simple pads report the D-pad as one "hat" axis
        const a = Math.round((p.axes[9] + 1) * 3.5) * (Math.PI / 4); x = Math.sin(a); y = -Math.cos(a);
      }
      if (Math.abs(x) > 0.18) this.steer = -Math.sign(x) * Math.min(1, (Math.abs(x) - 0.18) / 0.72);
      if (x < -0.55) now.left = true; if (x > 0.55) now.right = true; if (y < -0.55) now.up = true; if (y > 0.55) now.down = true;
      if (JUMP.some(on)) now.jump = true; if (BRAKE.some(on)) now.brake = true; if (START.some(on)) now.start = true;
      if (on(0)) now.ok = true; if (on(1)) now.back = true;
      this.last = p;
    }
    for (const k in now) this.hit[k] = now[k] && !this.prev[k]; // pressed this frame
    this.prev = now; this.jump = this.hit.jump; this.brake = now.brake;
    this.used = Object.values(now).some(Boolean) || this.steer !== 0;
    return this;
  }
  rumble(k, ms) { try { this.last?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k * 0.6 })?.catch?.(() => {}); } catch { /* no motor */ } }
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
