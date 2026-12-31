// Adventure: running, jumping, buttons, keys and bells. No drawing in here. x goes right, y up, one tile is one metre.
import { H, levelMap } from './adv-levels.js';

export const RUN = 6.4, G = 34, JUMP = 15.3, SPRING = 22.5, HW = 0.32, TALL = 1.45;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wave = (t, period) => { const q = (((t / period) % 1) + 1) % 1; return q < 0.5 ? q * 4 - 1 : 3 - q * 4; }; // -1 to 1 and back
export const RIDE = 1.3; // half a moving platform
export class Adventure {
  constructor(level, drivers = [0], seed = 1) {
    this.map = levelMap(level); const { rows, w } = this.map; Object.assign(this, { level, w, t: 0, open: false, door: false, bridge: false, rung: 0, key: false, over: false, endT: 0, events: [] });
    this.items = []; this.movers = []; this.foes = []; this.springs = []; this.bells = []; this.flags = []; this.gates = []; this.sign = null; this.home = [2, 3]; this.got = 0; this.fruit = 0;
    for (let x = 0; x < w; x++) for (let y = 0; y < H; y++) { const c = rows[y][x], X = x + 0.5;
      if (c === 'f' || c === '*' || c === 'k') this.items.push({ kind: c === 'f' ? 'fruit' : c === '*' ? 'star' : 'key', x: X, y: y + 0.5, gone: false, n: this.items.length }); else if (c === 'M' || c === 'V') this.movers.push({ up: c === 'V', x0: X, y0: y + 1, x: X, y: y + 1, dx: 0, dy: 0 }); else if (c === 's' || c === 'h') this.foes.push({ kind: c === 's' ? 'snail' : 'hog', x0: X, x: X, y, go: 1, gone: false, ph: x * 0.7 }); else if (c === '^') this.springs.push({ x: X, y, t: 9 }); else if (c === '1') this.button = { x: X, y, down: false }; else if ('rgb'.includes(c)) this.bells.push({ c, x: X, y: y + 0.5, t: 9, on: false }); else if (c === 'i') this.sign = { x: X, y }; else if (c === 'C') this.flags.push({ x: X, y, on: false }); else if (c === 'G') this.goal = { x: X, y }; else if (c === 'P') this.home = [X, y]; else if (c === 'A' || c === 'D') { if (!this.gates.some((g) => g.x === X)) this.gates.push({ kind: c, x: X, y }); } }
    const turnOf = ['gbr', 'brg', 'rbg', 'grb', 'bgr']; this.order = turnOf[(level * 2 + seed) % 5];
    this.men = drivers.map((who, i) => ({ who, player: i, x: this.home[0] + i * 1.1, y: this.home[1], vx: 0, vy: 0, face: 1, ground: true, coyote: 0, want: 0, ouch: 0, safe: 0, lost: 0, on: null, done: false, fruit: 0, stars: 0, rise: false }));
  }
  emit(type, m, more) { this.events.push({ type, m, ...more }); }
  tile(x, y) { if (x < 0 || x >= this.w) return '#'; if (y < 0) return '.'; const c = this.map.rows[Math.min(y, H - 1)][x]; if (y >= H) return c === 'A' || c === 'D' ? c : '.'; return c; }
  solid(x, y) { const c = this.tile(x, y); return c === '#' || (c === 'A' && !this.open) || (c === 'D' && !this.door) || (c === 'X' && this.bridge); }
  blocked(x, y) { for (let i = Math.floor(x - HW); i <= Math.floor(x + HW); i++) for (let j = Math.floor(y + 0.02); j <= Math.floor(y + TALL); j++) if (this.solid(i, j)) return true; return false; }
  step(dt, inputs = []) {
    this.t += dt;
    for (const p of this.movers) { const x = p.up ? p.x0 : p.x0 + wave(this.t, 7) * 2.9, y = p.up ? p.y0 - 1.9 + (wave(this.t, 7) + 1) * 2.55 : p.y0; p.dx = x - p.x; p.dy = y - p.y; p.x = x; p.y = y; }
    for (const f of this.foes) if (!f.gone) { const x = f.x0 + wave(this.t + f.ph, f.kind === 'snail' ? 9 : 5) * 2; f.go = Math.sign(x - f.x) || f.go; f.x = x; }
    for (const s of [...this.springs, ...this.bells]) s.t += dt;
    for (const m of this.men) if (!m.done) this.move(m, inputs[m.player] || {}, dt);
    if (this.men.length > 1) { const [a, b] = this.men, far = a.x > b.x ? [a, b] : [b, a]; if (!far[0].done && Math.abs(a.x - b.x) > 15 && far[0].ground) { Object.assign(far[1], { x: far[0].x - 0.6, y: far[0].y + 1.2, vx: 0, vy: 0, safe: 1.5, on: null }); this.emit('join', far[1]); } } // the one behind comes along
    if (!this.over && this.men.some((m) => m.done)) { this.endT += dt; const rest = this.men.filter((m) => !m.done); if (!rest.length ? this.endT > 1.8 : this.endT > 6) { this.over = true; this.emit('over'); } }
  }
  move(m, inp, dt) {
    for (const k of ['ouch', 'safe', 'coyote', 'want', 'lost']) if (m[k] > 0) m[k] = Math.max(0, m[k] - dt); if (m.lost) { if (m.lost < dt * 1.5) this.back(m); return; }
    const go = m.ouch ? 0 : clamp(inp.x || 0, -1, 1), top = go * RUN; m.vx += clamp(top - m.vx, -(m.ground ? 60 : 38) * dt, (m.ground ? 60 : 38) * dt); if (go) m.face = Math.sign(go);
    if (inp.jump) m.want = 0.13; if (m.want && (m.ground || m.coyote) && !m.ouch) { m.vy = JUMP; m.want = m.coyote = 0; m.ground = false; m.on = null; m.rise = true; this.emit('jump', m); } if (m.rise && !inp.hold && m.vy > 6) m.vy -= 60 * dt; if (m.vy <= 0) m.rise = false;
    if (m.on) { const p = m.on; if (!this.blocked(m.x + p.dx, p.y)) m.x += p.dx; m.y = p.y; }
    m.vy = Math.max(-20, m.vy - G * dt);
    const nx = m.x + m.vx * dt; if (this.blocked(nx, m.y)) { m.x = m.vx > 0 ? Math.min(nx, Math.floor(nx + HW) - HW - 0.001) : Math.max(nx, Math.ceil(nx - HW) + HW + 0.001); if (this.blocked(m.x, m.y)) m.x = nx - m.vx * dt; m.vx = 0; } else m.x = nx;
    const was = m.ground, y0 = m.y, ny = m.y + m.vy * dt; m.ground = false; let on = null;
    if (m.vy > 0) { if (this.blocked(m.x, ny)) { m.vy = 0; m.y = Math.max(y0, Math.floor(ny + TALL) - TALL - 0.01); } else m.y = ny; } else {
      let floor = -99; for (let i = Math.floor(m.x - HW); i <= Math.floor(m.x + HW); i++) for (let j = Math.floor(y0 + 0.05); j >= Math.floor(ny) - 1; j--) { const top = j + 1; if (top <= y0 + 0.05 && top >= ny - 0.001 && top > floor && (this.solid(i, j) || this.tile(i, j) === '=')) floor = top; }
      for (const p of this.movers) if (Math.abs(m.x - p.x) < RIDE + HW * 0.6 && y0 >= p.y - Math.max(0.3, p.dy + 0.12) && ny <= p.y + 0.02 && p.y > floor) { floor = p.y; on = p; }
      if (floor > -99) { if (m.vy < -9 && !was) this.emit('land', m); m.y = floor; m.vy = 0; m.ground = true; } else m.y = ny; }
    m.on = on; if (was && !m.ground && m.vy <= 0) m.coyote = 0.1;
    if (m.y < 0.6 && !m.lost) { m.lost = 0.9; m.vx = m.vy = 0; this.emit('splash', m); return; }
    this.touch(m, m.vy);
  }
  back(m) { const o = this.men.find((q) => q !== m && !q.lost && q.ground && !q.done); let [x, y] = this.home; if (o) { x = o.x; y = o.y; } Object.assign(m, { x, y: y + 0.6, vx: 0, vy: 0, safe: 1.6, on: null, ground: false, lost: 0 }); this.emit('back', m); }
  touch(m, vy) {
    const cy = m.y + 0.75, near = (o, r, u = 0) => Math.abs(o.x - m.x) < r && Math.abs(o.y + u - cy) < r + 0.45;
    for (const o of this.items) if (!o.gone && near(o, 0.62)) { o.gone = true; if (o.kind === 'fruit') { m.fruit++; this.fruit++; } else if (o.kind === 'star') { m.stars++; this.got++; } else this.key = true; this.emit(o.kind, m, { o }); }
    for (const s of this.springs) if (Math.abs(s.x - m.x) < 0.7 && m.y < s.y + 0.55 && m.y > s.y - 0.1 && vy <= 0) { m.vy = SPRING; m.ground = false; m.rise = false; s.t = 0; this.emit('spring', m); }
    for (const f of this.foes) if (!f.gone && Math.abs(f.x - m.x) < 0.75 && m.y < f.y + 0.75 && m.y > f.y - 0.5) { if (f.kind === 'snail' && (vy < -1 || m.y > f.y + 0.35)) { f.gone = true; m.vy = 11; m.ground = false; this.emit('stomp', m, { o: f }); } else if (!m.safe) { m.ouch = 0.45; m.safe = 1.6; m.vx = (m.x < f.x ? -1 : 1) * 7; m.vy = 7; m.ground = false; const lose = Math.min(3, m.fruit); m.fruit -= lose; this.fruit -= lose; this.emit('ouch', m, { lose }); } }
    const b = this.button; if (b && !b.down && Math.abs(b.x - m.x) < 0.7 && Math.abs(m.y - b.y) < 0.5) { b.down = this.open = true; this.emit('gate', m); }
    if (!this.door && this.key) { const d = this.gates.find((g) => g.kind === 'D'); if (d && Math.abs(d.x - m.x) < 1.3) { this.door = true; this.emit('door', m); } }
    for (const c of this.flags) if (!c.on && Math.abs(c.x - m.x) < 0.8) { c.on = true; this.home = [c.x, 3]; this.emit('flag', m, { o: c }); }
    for (const q of this.bells) { const hit = near(q, 0.55); if (hit && !q.in && !this.bridge) { q.t = 0; if (this.order[this.rung] === q.c) { q.on = true; this.rung++; this.emit('bell', m, { o: q, n: this.rung }); if (this.rung === 3) { this.bridge = true; this.emit('bridge', m); } } else { this.rung = 0; for (const o of this.bells) o.on = false; this.emit('wrong', m, { o: q }); } } if (hit) q.in = m; else if (q.in === m) q.in = null; }
    if (this.goal && Math.abs(this.goal.x - m.x) < 0.8 && m.y < 5) { m.done = true; m.vx = 0; this.emit('goal', m); }
  }
}
