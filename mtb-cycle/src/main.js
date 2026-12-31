import '@fontsource/permanent-marker/latin-400.css';
import { makeStory } from './story.js';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-700-italic.css';
import './style.css';
import * as THREE from 'three';
import { GAME } from './game.js';
import { metres, standings } from './standings.js';
import { LEVELS, TRACKS, Track } from './track.js';
import { isMobile, isTV, Quality } from './device.js';
import { ACTIONS, moveFocus, nameOf, Pad, stickPosition } from './pad.js';
import { canvasTex, setSlim } from './geo.js';
import { CRASH_TIME, Rider, separate } from './rider.js';
import { BikeModel, SKINS } from './bike.js';
import { World } from './world.js';
import { trackArt } from './art.js';
import * as board from './board.js';
import { setLite } from './pbr.js';
import { setFlat } from './flat.js';
import { POWER } from './pickups.js';
import { Dust } from './dust.js';
import { installGrade } from './grade.js';
import { Sound } from './audio.js';
import { drawLogo } from './logo.js';
import { clamp, damp, lerp, wrapAngle } from './noise.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- saved progress
const save = { coins: 0, owned: ['red'], skin: 'red', track: 0, mode: 'race', level: 'medium', best: {}, muted: false, seen: false, lite: null, name: '', player: '', sent: {}, pad: {}, feel: 'normal', gfx: 'auto', touch: 'buttons', flat: true };
try { Object.assign(save, JSON.parse(localStorage.getItem(GAME.save) || '{}')); } catch { /* private mode: play without saving */ }
if (GAME.engine) { // one name, one set of controls and one TV setting for all three
  let first = {}; try { first = JSON.parse(localStorage.getItem('mtb-save') || '{}'); } catch { /* none */ }
  if (!save.name) save.name = first.name || '';
  if (!save.seen) { for (const k of ['pad', 'feel', 'touch', 'gfx', 'tvLines', 'tier', 'lite', 'flat', 'muted']) if (first[k] !== undefined) save[k] = first[k]; save.seen = true; }
}
if (!LEVELS[save.level]) save.level = 'medium';
const keyFor = (id, mode, level) => `${id}-${mode}` + (level === 'medium' ? '' : `-${level}`), bestKey = (id) => keyFor(id, save.mode, save.level), raceKey = (id, level) => keyFor(id, 'race', level);
const persist = () => { try { localStorage.setItem(GAME.save, JSON.stringify(save)); } catch { /* same */ } };
if (!save.player) { save.player = board.newPlayer(); persist(); }

// ---------- renderer
const Q = new Quality(isTV ? save.tvLines : save.tier, save.lite, (t) => { save[isTV ? 'tvLines' : 'tier'] = t; if (Q.wantLite) { save.lite = true; save.tier = 1; } save.flat = Q.slow; persist(); resize(); }, save.gfx, save.flat);
if (Q.tv && save.gfx !== 'auto') { Q.max = save.gfx === 'smooth' ? 1 : 4; Q.tier = save.gfx === 'smooth' ? Math.min(1, Q.tier) : 4; }
setLite(Q.lite); setSlim(Q.tv);
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !Q.lite || (Q.tv && Q.tier >= 2), powerPreference: 'high-performance' });
installGrade(renderer);
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(62, 1, 0.12, 6500);
const quality = Q.lite ? 0 : 1;
renderer.shadowMap.autoUpdate = false;
const pad = new Pad(save.pad, save.feel);
const dust = new Dust(scene);
const sound = new Sound();
sound.muted = save.muted;

function resize() {
  const ratio = Q.ratio;
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false);
  cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
  dust.mat.uniforms.h.value = innerHeight * ratio * 0.9;
}
addEventListener('resize', resize);

// ---------- game state
const G = { state: 'loading', time: 0, clock: 0, count: 0, coins: 0, combo: 0, comboT: 0, shake: 0, gate: 0, track: null, world: null, riders: [], models: [], me: null };
// Remember the focused button per screen, so a remote or controller never loses its place
const PANEL = { menu: 'menu', pause: 'pause', result: 'result', board: 'board', settings: 'settings', type: 'type', story: 'story' }, START_ON = { menu: 'play', pause: 'resume', result: 'next', board: 'l-close', settings: 's-close', type: 't-A', story: 'y-next' }, spot = {};
const setState = (s) => {
  if (s !== 'ride') dropStick();
  G.state = s; document.body.dataset.state = s;
  if (PANEL[s] && input !== 'touch') { const list = $(PANEL[s]).querySelectorAll('button'), b = s === 'menu' ? list[spot[s]] : null; (b || $(START_ON[s])).focus({ preventScroll: true }); }
  else document.activeElement?.blur();
  if (s === 'menu') { const row = $('tracks'), b = row.children[save.track]; if (b) row.scrollLeft = b.offsetLeft - row.offsetLeft - (row.clientWidth - b.offsetWidth) / 2; } // phones: the chosen card in the middle
};
document.addEventListener('focusin', (e) => { const p = PANEL[G.state]; if (p && $(p).contains(e.target)) spot[G.state] = [...$(p).querySelectorAll('button')].indexOf(e.target); });
// touch = on-screen buttons, pad = controller or remote, keys = keyboard
let input = '';
const HINT = {
  touch: 'Grab power-ups: bolt = nitro, cog = gear, tyre = grip, battery = ' + GAME.energy,
  keys: '← → steer   SPACE jump, again in the air: backflip   ↓ brake\nBolt = nitro   Cog = gear   Tyre = grip   Battery = ' + GAME.energy + '',
  pad: 'Stick or D-pad steer   A jump, again in the air: backflip   B brake   START pause\nBolt = nitro   Cog = gear   Tyre = grip   Battery = ' + GAME.energy + '',
};
function setInput(k) { if (input === k) return; input = k; document.body.dataset.input = k;
  if (k !== 'touch' && PANEL[G.state] && !$(PANEL[G.state]).contains(document.activeElement)) $(START_ON[G.state])?.focus();
  if (G.state === 'settings') drawSettings();
  if (hintT > 0) $('hint').textContent = hintText(); }
const hintText = () => input === 'touch' && save.touch === 'steer' ? 'Drag left or right to steer. Use the buttons to jump and brake.' : (input === 'touch' && save.touch === 'stick' ? 'Touch anywhere and drag: ← → steer, ↑ jump, ↓ brake\nBolt = nitro   Cog = gear   Tyre = grip   Battery = ' + GAME.energy + '' : HINT[input]);
const mod = (a, n) => ((a % n) + n) % n;

function spawn(menu) {
  for (const m of G.models) m.dispose();
  const race = save.mode === 'race' || menu, others = SKINS.filter((s) => s.id !== save.skin);
  const grid = race ? [[-0.8, 0, 1], [0.8, 3, 1.012], [2.3, 1.5, 0.995], [-2.3, 1.5, 0.98]] : [[0, 0, 1]];
  G.riders = (menu ? [[-0.4, 40, 1]] : grid).map(([lane, d, skill], i) => new Rider(G.track, { lane, d, skill, ai: menu || i > 0 }));
  G.models = G.riders.map((_, i) => { const m = new BikeModel(i ? others[(i - 1) % others.length] : SKINS.find((s) => s.id === save.skin), { rival: i > 0 }); scene.add(m.root); return m; });
  G.me = G.riders[0]; G.me.wide = save.mode === 'explore';
  G.riders.forEach((r) => (r.prev = snap(r)));
  if (menu) G.me.v = 12;
  G.world.taken.fill(0); for (const o of G.world.pickups.items) o.taken = false;
  Object.assign(G, { clock: 0, coins: 0, combo: 0, gate: 0, shake: 0, bestAir: 0, flips: 0, powers: 0, flash: 0, endT: 0, result: null });
  G.camReady = false;
}
const snap = (r) => ({ x: r.x, y: r.y, z: r.z, yaw: r.yaw });

function loadTrack(i, then) {
  setState('loading');
  setTimeout(() => { // let the loading message paint first
    if (G.track?.def !== TRACKS[i] || G.track.levelId !== save.level || G.flat !== Q.flat) {
      G.flat = Q.flat; setFlat(G.flat); renderer.shadowMap.enabled = !G.flat;
      for (const m of G.models) m.dispose();
      G.models = [];
      G.world?.dispose();
      G.track = new Track(TRACKS[i], save.level);
      G.world = new World(scene, renderer, G.track, quality);
      G.world.warm(renderer, cam);
      G.dirt = new THREE.Color(G.track.def.pal.dirt).lerp(new THREE.Color('#fff'), 0.12);
    }
    then();
  }, 40);
}
function toMenu() { loadTrack(save.track, () => { spawn(true); renderMenu(); setState('menu'); if (story && !save.story) { save.story = true; persist(); story.intro(() => setState('menu')); } }); }
function toRide() {
  sound.start();
  loadTrack(save.track, () => {
    spawn(false); setState('ride'); Q.reset();
    G.count = save.mode === 'race' ? 3.6 : 0.01; G.lastCount = 4;
    for (const e of [...$('bar').querySelectorAll('em')]) e.remove();
    G.dots = G.riders.slice(1).map((_, k) => { const e = document.createElement('em'); e.style.background = SKINS.filter((s) => s.id !== save.skin)[k].frame; $('bar').append(e); return e; });
    const race = save.mode === 'race'; $('place').hidden = !race; $('gaps').hidden = !race; $('bar').classList.toggle('race', race);
    if (race) { const e = document.createElement('em'); e.className = 'me'; $('bar').append(e); G.dotMe = e; } else G.dotMe = null;
    hint(hintText(), 7);
  });
}

const story = !import.meta.env.VITE_GAME ? makeStory(setState) : null;

// ---------- input
const keys = {}, press = { left: false, right: false, brake: false }; let jumpQ = 0;
const KEY = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'brake', KeyS: 'brake', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', Enter: 'jump' };
const lit = () => { $('b-left').classList.toggle('on', !!(keys.left || press.left)); $('b-right').classList.toggle('on', !!(keys.right || press.right)); $('b-brake').classList.toggle('on', !!(keys.brake || press.brake)); };
const doJump = () => { jumpQ = 0.14; $('b-jump').classList.add('on'); setTimeout(() => $('b-jump').classList.remove('on'), 130); };
const BACK = ['KeyP', 'Escape', 'Backspace', 'BrowserBack', 'GoBack'];
const back = () => { if (G.state === 'menu' && HUB) toHub(); else if (G.state === 'ride') pause(); else if (G.state === 'pause') resume(); else if (G.state === 'result') toMenu(); else if (G.state === 'board') closeBoard(); else if (G.state === 'settings') closeSettings(); else if (G.state === 'type') closeType(false); else if (G.state === 'story') story.close(); };
const codeOf = (e) => (e.code !== 'Unidentified' && e.code) || (e.key === ' ' ? 'Space' : e.key || ''); // TV remotes often send only `key`
// In the app and on the website this game sits in a folder next to the others, below the game menu
const HUB = /\/(mtb|atc|moto)(\/(index\.html)?)?$/.test(location.pathname), toHub = () => { location.href = `../index.html${isTV ? '?tv' : ''}`; };
window.mtbBack = () => { if (HUB && G.state === 'menu') { toHub(); return true; } if (G.state === 'menu' || G.state === 'loading') return false; back(); return true; }; // Back button of the Android app
addEventListener('keydown', (e) => {
  const own = 'c:' + codeOf(e);
  if (pad.capture) { e.preventDefault(); if (codeOf(e) === 'Escape') stopCapture(); else if (!e.repeat) { pad.feed(own, true); pad.held.delete(own); } return; }
  if (Object.values(save.pad).includes(own) && e.target.tagName !== 'INPUT') { e.preventDefault(); pad.feed(own, true); return; }
  setInput(isTV ? 'pad' : 'keys');
  if (e.target.tagName === 'INPUT') { if (isTV && codeOf(e) === 'Enter') { e.preventDefault(); if (!e.repeat) openType(e.target); return; } if (codeOf(e) === 'Escape') e.target.blur(); else if (codeOf(e) === 'ArrowUp' || codeOf(e) === 'ArrowDown') { e.preventDefault(); moveFocus($(PANEL[G.state]), codeOf(e).slice(5).toLowerCase()); } return; } // typing a name
  if (PANEL[G.state] && codeOf(e).startsWith('Arrow')) { e.preventDefault(); moveFocus($(PANEL[G.state]), codeOf(e).slice(5).toLowerCase()); return; }
  if ((BACK.includes(codeOf(e)) || e.key === 'GoBack') && (G.state !== 'menu' || HUB)) { e.preventDefault(); if (!e.repeat) back(); return; }
  if (G.state !== 'ride') return;
  const k = KEY[codeOf(e)]; if (!k) return;
  e.preventDefault();
  if (k === 'jump') { if (!e.repeat) doJump(); } else { keys[k] = true; lit(); }
});
addEventListener('keyup', (e) => { pad.held.delete('c:' + codeOf(e)); const k = KEY[codeOf(e)]; if (k) { keys[k] = false; lit(); } });
for (const k of ['left', 'right', 'brake']) {
  const b = $('b-' + k), set = (v) => (e) => { e.preventDefault(); press[k] = v; lit(); };
  b.addEventListener('pointerdown', (e) => { try { b.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } set(true)(e); });
  b.addEventListener('pointerup', set(false)); b.addEventListener('pointercancel', set(false)); b.addEventListener('lostpointercapture', set(false));
}
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') setInput('touch'); }, true); // a finger on the screen always brings up the touch buttons
$('b-jump').addEventListener('pointerdown', (e) => { e.preventDefault(); doJump(); });
// One-hand joystick: it appears wherever the thumb lands. Sideways steers, up jumps, down brakes.
const stick = { id: null, x: 0, y: 0, steer: 0, brake: false, up: false }, REACH = 58;
function dropStick() { stick.id = null; stick.steer = 0; stick.brake = stick.up = false; $('stick').hidden = true; }
addEventListener('pointerdown', (e) => {
  if (G.state !== 'ride' || save.touch === 'buttons' || e.button !== 0 || e.target.closest?.('button')) return;
  setInput('touch');
  if (stick.id !== null) { if (save.touch === 'stick') doJump(); return; }
  e.target.setPointerCapture?.(e.pointerId);
  Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY }); $('stick').hidden = false; moveStick(e.clientX, e.clientY);
});
function moveStick(x, y) {
  const { dx, dy, steer } = stickPosition(x - stick.x, y - stick.y, REACH, save.touch, save.feel);
  stick.x = x - dx;
  stick.steer = steer;
  if (dy < -40 && !stick.up) { stick.up = true; doJump(); } else if (dy > -22) stick.up = false;
  stick.brake = dy > 44;
  $('stick').style.transform = `translate(${stick.x}px, ${stick.y}px)`; $('stick').firstElementChild.style.transform = `translate(${dx}px, ${clamp(dy, -REACH, REACH)}px)`;
  $('stick').classList.toggle('up', stick.up); $('stick').classList.toggle('down', stick.brake);
}
addEventListener('pointermove', (e) => { if (e.pointerId === stick.id) moveStick(e.clientX, e.clientY); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(t, (e) => { if (e.pointerId === stick.id) dropStick(); });
addEventListener('contextmenu', (e) => e.preventDefault());
const release = () => { jumpQ = 0; dropStick(); for (const k in keys) keys[k] = false; for (const k in press) press[k] = false; pad.clear(); lit(); };
const pause = () => { release(); setState('pause'); }, resume = () => { last = performance.now(); setState('ride'); Q.reset(); };
addEventListener('gamepadconnected', () => { setInput('pad'); });
$('b-pause').onclick = pause;
window.mtbDisconnect = () => {
  pad.disconnect();
  setInput(isMobile ? 'touch' : isTV ? 'pad' : 'keys');
  if (G.state === 'ride') pause();
};
addEventListener('gamepaddisconnected', window.mtbDisconnect);

let marked = null;
function pollPad() {
  const at = document.activeElement; // highlight what a remote or controller is on
  if (at !== marked) { marked?.classList.remove('sel'); at?.classList.add('sel'); marked = at; }
  pad.read();
  if (!pad.present) return;
  if (pad.used && stick.id === null) setInput('pad');
  const h = pad.hit;
  if (G.state === 'settings' && pad.last) testText();
  if (G.state === 'ride') { if (h.pause) pause(); else if (pad.jump) doJump(); return; }
  if (!PANEL[G.state]) return;
  for (const k of ['left', 'right', 'up', 'down']) if (h[k]) moveFocus($(PANEL[G.state]), k);
  if (h.ok) document.activeElement?.click?.(); else if (h.back) back(); else if (h.pause) { if (G.state === 'pause') resume(); else $(START_ON[G.state]).click(); }
}
addEventListener('blur', () => { release(); if (G.state === 'ride') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'ride') pause(); });

// ---------- messages
let msgT = 0, hintT = 0;
function say(text, { small = true, gold = false, t = 1.3 } = {}) { const m = $('msg'); m.textContent = text; m.className = (small ? 'small' : '') + (gold ? ' gold' : ''); msgT = t; m.dataset.t = t; }
function hint(text, t) { $('hint').textContent = text; $('hint').classList.add('on'); hintT = t; }
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const ORD = ['1st', '2nd', '3rd', '4th'];

// ---------- simulation
const STEP = 1 / 120;
function placeOf() { return 1 + G.riders.filter((r) => r !== G.me && (r.finished ? !G.me.finished || r.finT < G.me.finT : r.d > G.me.d && !G.me.finished)).length; }

function simStep() {
  const { me, track } = G, riding = G.state === 'ride';
  if (riding && G.count > 0) {
    G.count -= STEP;
    const n = Math.ceil(G.count - 0.6);
    if (save.mode === 'race' && n < G.lastCount && n >= 0) { G.lastCount = n; say(n ? String(n) : 'GO!', { small: false, gold: !n, t: 0.9 }); sound.count(!n); }
    if (G.count > 0.6) return;
  }
  if (riding && !me.finished) G.clock += STEP;
  jumpQ = Math.max(0, jumpQ - STEP);
  for (const r of G.riders) {
    r.prev = snap(r);
    let inp;
    if (r === me && riding && !r.finished) {
      const s = pad.steer || stick.steer || (keys.left || press.left ? 1 : 0) - (keys.right || press.right ? 1 : 0);
      inp = { steer: s, brake: keys.brake || press.brake || pad.brake || stick.brake, jump: jumpQ > 0 };
      if (r.grounded || r.airT > 0.1) { if (inp.jump) jumpQ = 0; }
    } else {
      inp = r.autopilot();
      if (r !== me) { // keep the pack close
        const gap = r.d - me.d; r.base ??= r.skill * track.level.rival;
        const hot = 1 + (me.gear - 1) * 0.022; // rivals shift up a little too
        r.skill = r.base * hot * (gap > 30 ? 0.88 : gap > 12 ? 0.95 : gap < -45 ? 1.13 : gap < -12 ? 1.05 : 0.99);
      }
    }
    r.input = inp;
    r.step(STEP, inp);
    if (!r.finished && r.d >= track.length) {
      if (riding) { r.finished = true; r.finT = G.clock; if (r === me) finish(); }
      else { r.place(40, -0.4, 12); G.camReady = false; r.prev = snap(r); G.world.taken.fill(0); }
    }
    for (const e of r.events.splice(0)) handle(r, e);
  }
  separate(G.riders);
  collect();
  if (riding && !me.finished && G.gate < track.checkpoints.length && me.d > track.checkpoints[G.gate]) {
    G.gate++; sound.gate(); say(`CHECKPOINT ${G.gate}/${track.checkpoints.length}`, { t: 1 });
  }
  if (G.endT > 0) { G.endT -= STEP; if (G.endT <= 0) showResult(); }
}

function collect() {
  const { me, track, world } = G;
  if (G.state === 'ride' && me.crashT <= 0) for (const o of world.pickups.items) {
    if (o.taken || Math.abs(o.p.z - me.z) > 1.6 || Math.abs(o.p.x - me.x) > 1.35 || Math.abs(o.p.y - me.y - 0.9) > 1.7) continue;
    o.taken = true; me.power(o.p.type); sound.power(o.p.type); G.powers++;
    const c = new THREE.Color(POWER[o.p.type].color);
    say(o.p.type === 'gear' ? (me.gear === 6 ? 'TOP GEAR!' : `GEAR ${me.gear}`) : POWER[o.p.type].label, { t: 1.1 });
    $('flash').style.background = POWER[o.p.type].color; G.flash = 0.35;
    for (let k = 0; k < 22; k++) dust.emit(o.p.x, o.p.y, o.p.z, (Math.random() - 0.5) * 7 - Math.sin(me.yaw) * me.v * 0.8, Math.random() * 5 - 1, (Math.random() - 0.5) * 7 - Math.cos(me.yaw) * me.v * 0.8, 0.09, 0.7, c, 4);
  }
  G.comboT -= STEP; if (G.comboT <= 0) G.combo = 0;
  track.coins.forEach((c, i) => {
    if (world.taken[i]) return;
    const dz = c.z - me.z; if (dz > 1.4 || dz < -1.4) return;
    const dx = c.x - me.x, dy = c.y - (me.y + 0.8);
    if (dx * dx + dz * dz > 1.7 || dy * dy > 3.2) return;
    world.taken[i] = 1;
    if (G.state !== 'ride') return;
    G.coins++; G.combo++; G.comboT = 1.2; sound.coin(G.combo);
    for (let k = 0; k < 6; k++) dust.emit(c.x, c.y, c.z, (Math.random() - 0.5) * 4 - Math.sin(me.yaw) * me.v * 0.7, Math.random() * 3, (Math.random() - 0.5) * 4 - Math.cos(me.yaw) * me.v * 0.7, 0.07, 0.5, GOLD, 5);
  });
}
const NITRO = new THREE.Color('#39d0ff'), GOLD = new THREE.Color('#ffd84a'), GRIT = new THREE.Color('#5d4430'), MUD = new THREE.Color('#3a2616');

function puff(r, n, k) {
  for (let i = 0; i < n; i++) dust.emit(r.x + Math.sin(r.yaw) * 0.6 + (Math.random() - 0.5) * 0.5, r.y + 0.1, r.z + Math.cos(r.yaw) * 0.6 + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 3 * k, Math.random() * 1.8 * k, (Math.random() - 0.5) * 3 * k, 0.5 + Math.random() * 0.7 * k, 0.6 + Math.random() * 0.7, G.dirt);
}

function handle(r, e) {
  const mine = r === G.me && G.state === 'ride';
  if (e.type === 'land' && e.air > 0.35) { puff(r, 9, 1.2); if (mine) { G.shake = Math.min(1, e.hit / 14); sound.land(G.shake); pad.rumble(G.shake * 0.6, 120); } }
  if (e.type === 'crash') puff(r, 16, 1.8);
  if (!mine) return;
  if (e.type === 'jump' || e.type === 'flip') sound.jump();
  if (e.type === 'crash') { G.shake = 1; sound.crash(); pad.rumble(1, 380); say(e.why === 'off' ? 'OFF THE TRAIL' : 'CRASH!'); }
  if (e.type === 'bump') { G.shake = 0.6; sound.hit(0.7, 500, 0.2); }
  if (e.type === 'land' && !r.finished) {
    G.bestAir = Math.max(G.bestAir, e.air);
    if (e.flips) { G.flips += e.flips; G.coins += 10 * e.flips; say(`${e.flips > 1 ? e.flips + '× ' : ''}BACKFLIP! +${10 * e.flips}`, { gold: true, t: 1.6 }); sound.gate(); }
    else if (e.air > 0.85) say(`${e.air > 1.7 ? 'MOUNTAIN JUMP' : 'BIG AIR'} ${e.air.toFixed(1)}s`);
  }
}

function finish() {
  const pos = placeOf(), id = G.track.def.id, key = bestKey(id), best = save.best[key], bonus = save.mode === 'race' ? Math.round([50, 30, 15, 5][pos - 1] * G.track.level.coins) : 10;
  const record = !best || G.clock < best;
  if (record) save.best[key] = G.clock;
  save.coins += G.coins + bonus; persist();
  G.result = { pos, bonus, record, time: G.clock };
  G.endT = 2.2; sound.win(); say('FINISH!', { small: false, gold: true, t: 2 });
}
function showResult() {
  const R = G.result, race = save.mode === 'race';
  $('r-title').textContent = race ? (R.pos === 1 ? 'You won!' : `${ORD[R.pos - 1]} place`) : 'Trail complete';
  const rows = [['Time', fmt(R.time)], ['Best', R.record ? 'New record' : fmt(save.best[bestKey(G.track.def.id)])], ['Longest air', G.bestAir.toFixed(1) + ' s'], ['Backflips', G.flips], ['Power-ups', G.powers], ['Coins', `${G.coins} + ${R.bonus}`]];
  $('r-list').replaceChildren(...rows.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
  $('next').textContent = `Next: ${TRACKS[mod(save.track + 1, TRACKS.length)].name}`;
  $('r-rank').textContent = ''; $('r-form').hidden = true;
  setState('result');
  if (race) rankResult();
  if (story && race && R.pos === 1) story.win(() => setState('result'));
}

// ---------- online leaderboard
const boardAt = { track: 0, level: 'medium' };
const saveName = (v) => { save.name = v.replace(/\s+/g, ' ').trim().slice(0, 14); persist(); return !!save.name; };
async function rankResult() {
  const run = G.result, id = G.track.def.id, level = G.track.levelId, tell = (t) => { if (G.result === run && (G.state === 'result' || G.state === 'story')) $('r-rank').textContent = t; };
  $('r-form').hidden = !!save.name;
  if (!save.name) return tell('Add your name to join the leaderboard.');
  tell('Sending your time…');
  try {
    await board.sync(save, persist, raceKey);
    const b = await board.load(save, id, level);
    tell(b.rank ? `World rank ${b.rank} of ${b.total}` : 'This time was not accepted.');
  } catch { tell('Leaderboard is offline. Your best time will be sent later.'); }
}
$('r-form').onsubmit = (e) => { e.preventDefault(); if (saveName($('r-name').value)) { $('r-name').blur(); rankResult(); $('next').focus({ preventScroll: true }); } else $('r-name').focus(); };
let ask = 0;
async function showBoard() {
  const n = ++ask, t = TRACKS[boardAt.track], list = $('l-list');
  $('l-track').textContent = t.name; $('l-name').value = save.name;
  for (const b of $('l-levels').children) b.setAttribute('aria-checked', b.dataset.level === boardAt.level);
  list.replaceChildren(); $('l-note').textContent = 'Loading…';
  try {
    await board.sync(save, persist, raceKey).catch(() => {});
    const b = await board.load(save, t.id, boardAt.level);
    if (n !== ask) return;
    list.replaceChildren(...b.top.map((s) => { const li = document.createElement('li'), a = document.createElement('span'), c = document.createElement('b'); a.textContent = s.name; c.textContent = fmt(s.time); if (s.me) li.className = 'me'; li.append(a, c); return li; }));
    $('l-note').textContent = !b.total ? 'No times yet. Win this board with your first race.' : b.rank ? `You are ${b.rank} of ${b.total}` : save.name ? 'Finish a race here to join.' : 'Add your name, then finish a race to join.';
  } catch { if (n === ask) $('l-note').textContent = 'Leaderboard is offline. Check the internet and try again.'; }
}
function openBoard() { boardAt.track = save.track; boardAt.level = save.level; setState('board'); showBoard(); }
function closeBoard() { ask++; renderMenu(); setState('menu'); }
// ---------- letters on the screen, for typing a name with a controller or remote
let typing = null, typed = '', typeFrom = '';
const drawTyped = () => { $('t-text').textContent = typed + (typed.length < 14 ? '_' : ''); };
function openType(box) {
  if (!$('t-keys').children.length) $('t-keys').append(...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].map((c) => { const b = document.createElement('button'); b.className = 'flat'; b.id = 't-' + c; b.textContent = c; b.onclick = () => { if (typed.length < 14) typed += c; drawTyped(); }; return b; }));
  typing = box; typed = box.value; typeFrom = G.state; drawTyped(); setState('type');
}
function closeType(keep) {
  const box = typing; if (keep) box.value = typed.trim();
  setState(typeFrom); if (keep && box.value) box.form.requestSubmit(); else box.focus({ preventScroll: true });
}
$('t-space').onclick = () => { if (typed && typed.length < 14) typed += ' '; drawTyped(); };
$('t-del').onclick = () => { typed = [...typed].slice(0, -1).join(''); drawTyped(); };
$('t-done').onclick = () => closeType(true);
for (const id of ['r-name', 'l-name']) { if (isTV) $(id).inputMode = 'none'; $(id).addEventListener('click', () => { if (input === 'pad') openType($(id)); }); }

// ---------- settings: controller buttons, steering feel and TV graphics
let from = 'menu', waitT = 0;
const LABEL = { left: 'Left', right: 'Right', jump: 'Jump', brake: 'Brake', pause: 'Pause' };
const testText = () => { if (!pad.capture) $('s-test').textContent = pad.last ? `Last button: ${nameOf(pad.last)}` : 'Press a controller button to test it.'; };
function stopCapture() { pad.capture = null; clearTimeout(waitT); drawSettings(); }
function capture(action) {
  clearTimeout(waitT); drawSettings();
  $('s-test').textContent = `Press the button for ${LABEL[action].toUpperCase()} now`; $('m-' + action).lastElementChild.textContent = '…';
  pad.capture = (id) => { for (const a of ACTIONS) if (save.pad[a] === id) delete save.pad[a]; save.pad[action] = id; persist(); clearTimeout(waitT); drawSettings(); };
  waitT = setTimeout(stopCapture, 6000);
}
function drawSettings() {
  $('s-gfx').hidden = !Q.tv;
  for (const b of $('s-gfx').querySelectorAll('button')) { b.setAttribute('aria-checked', b.dataset.v === save.gfx); b.onclick = () => { save.gfx = b.dataset.v; Q.choose(save.gfx); persist(); drawSettings(); }; }
  for (const b of $('s-feel').querySelectorAll('button')) { b.setAttribute('aria-checked', b.dataset.v === save.feel); b.onclick = () => { save.feel = pad.feel = b.dataset.v; persist(); drawSettings(); }; }
  const touch = isMobile && input === 'touch' && !pad.present, st = save.touch === 'stick';
  for (const b of $('s-touch').querySelectorAll('button')) { b.setAttribute('aria-checked', b.dataset.v === save.touch); b.onclick = () => { save.touch = b.dataset.v; document.body.dataset.touch = save.touch; setInput('touch'); persist(); drawSettings(); }; }
  $('s-touch').hidden = $('s-how').hidden = isTV; $('s-map').hidden = $('s-test').hidden = $('s-reset').hidden = touch; $('s-feel').hidden = touch && save.touch === 'buttons';
  $('s-how').textContent = save.touch === 'steer' ? 'Hold anywhere and drag left or right to steer. Release to centre. Jump and brake stay on the right.' : st ? 'One hand: touch anywhere and drag. Left and right steer, up jumps, down brakes. Up again in the air is a backflip.' : 'Steer with the buttons at the screen edges. Jump and brake are below them.';
  if (!$('s-map').children.length) $('s-map').append(...ACTIONS.map((a) => { const b = document.createElement('button'), n = document.createElement('span'), v = document.createElement('b'); b.id = 'm-' + a; b.className = 'flat'; n.textContent = LABEL[a]; b.append(n, v); b.onclick = () => capture(a); return b; }));
  for (const a of ACTIONS) $('m-' + a).lastElementChild.textContent = save.pad[a] ? nameOf(save.pad[a]) : 'Auto';
  testText();
  $('s-info').textContent = [`Version ${import.meta.env.VITE_APP_VERSION || 'web'}`, `picture ${renderer.domElement.height}p`, Q.fps ? `${Math.round(Q.fps)} FPS in the last ride` : ''].filter(Boolean).join(', ');
}
function openSettings() { from = G.state; drawSettings(); setState('settings'); }
function closeSettings() { stopCapture(); if (from === 'pause') setState('pause'); else toMenu(); }
$('setup').onclick = $('p-setup').onclick = openSettings; $('s-close').onclick = closeSettings;
if (story) $('s-close').before(story.button(() => story.intro(() => setState('settings'))));
$('s-games').hidden = !HUB; $('s-games').onclick = toHub; for (const e of document.querySelectorAll('.games')) e.hidden = !HUB; for (const e of document.querySelectorAll('.hub')) e.onclick = toHub;
$('s-reset').onclick = () => { for (const a of ACTIONS) delete save.pad[a]; persist(); drawSettings(); };
// The Android app sends controller input here, already in Android's standard layout
window.mtbKey = (code, down) => { pad.feed('k' + code, down); };
window.mtbAxes = (...v) => pad.nativeAxes(v);
$('scores').onclick = openBoard; $('l-close').onclick = closeBoard;
$('l-prev').onclick = () => { boardAt.track = mod(boardAt.track - 1, TRACKS.length); showBoard(); };
$('l-next').onclick = () => { boardAt.track = mod(boardAt.track + 1, TRACKS.length); showBoard(); };
for (const b of $('l-levels').children) b.onclick = () => { boardAt.level = b.dataset.level; showBoard(); };
$('l-form').onsubmit = (e) => { e.preventDefault(); if (saveName($('l-name').value)) { $('l-name').blur(); $('l-close').focus({ preventScroll: true }); showBoard(); } else $('l-name').focus(); };

// ---------- drawing
const camPos = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3(), wantLook = new THREE.Vector3();
let camYaw = 0, fov = 62;
function camera(me, p, dt, t) {
  const menu = G.state === 'menu', portrait = innerHeight > innerWidth;
  if (!G.camReady) camYaw = p.yaw;
  let aim = p.yaw;
  if (G.track.town(-p.z) > 0.5) { const along = Math.atan2(-G.track.sample(G.track.S, -p.z), 1); aim = along + clamp(wrapAngle(p.yaw - along), -0.3, 0.3); } // look down the alley, not into a wall
  camYaw += wrapAngle(aim - camYaw) * damp(menu ? 3 : 5.5, dt);
  const s = Math.sin(camYaw), c = Math.cos(camYaw), rx = c, rz = -s; // right vector
  const put = (v, back, up, side) => v.set(p.x + s * back + rx * side, p.y + up, p.z + c * back + rz * side);
  if (menu) { // low rear three-quarter shot, rider on the left like the poster
    const sway = calm ? 0 : Math.sin(t * 0.35) * 0.18;
    if (portrait) { put(want, 3.5 + GAME.camBack, 1.5, 0.5 + sway); put(wantLook, -7, 0.2, 0.2); } else { put(want, 2.55 + GAME.camBack, 0.95 + GAME.camUp + sway * 0.4, 0.75 + sway); put(wantLook, -7, 1.05, 3.6); }
  } else { put(want, (portrait ? 4.6 : 3.7) + GAME.camBack, 1.95 + GAME.camUp, 0); put(wantLook, -7, 0.95, 0); }
  // On steep trails look down the slope instead of at the sky
  const T = G.track, d0 = -p.z, fall = clamp((T.sample(T.Y, d0 + 14) - T.sample(T.Y, d0)) / 14 + 0.12, -0.35, 0);
  wantLook.y += fall * 6.5; want.y -= fall * 2.2;
  const wall = T.wall(-want.z), off = wall < 99 ? T.lateral(want.x, want.z) : 0; // stay out of the houses
  if (Math.abs(off) > wall - 0.55) { const q = T.point(-want.z, Math.sign(off) * (wall - 0.55)); want.x = q.x; want.z = q.z; }
  const g = G.track.surface(want.x, want.z) + 0.45; if (want.y < g) want.y = g;
  if (!G.camReady) { camPos.copy(want); look.copy(wantLook); G.camReady = true; }
  // Horizontal follow is rigid so speed never stretches the shot; height is eased
  camPos.x = want.x; camPos.z = want.z; look.x = wantLook.x; look.z = wantLook.z;
  camPos.y += (want.y - camPos.y) * damp(13, dt); look.y += (wantLook.y - look.y) * damp(10, dt);
  camPos.y = clamp(camPos.y, want.y - 0.9, want.y + 0.9);
  cam.position.copy(camPos);
  if (!calm) {
    G.shake *= Math.exp(-5 * dt);
    const k = G.shake * 0.13 + (me.grounded ? me.v * 0.00035 : 0);
    cam.position.x += Math.sin(t * 71) * k; cam.position.y += Math.sin(t * 93 + 1) * k;
  }
  cam.lookAt(look);
  cam.rotateZ(me.lean * (GAME.lean < 0 ? 0.6 : 1) * (menu ? 0.05 : 0.16));
  const f = (portrait ? 74 : menu ? 58 : 60) + (menu ? 0 : clamp(me.v - 12, 0, 24) * 0.8 + (me.boost > 0 ? 6 : 0));
  fov += (f - fov) * damp(4, dt);
  if (Math.abs(cam.fov - fov) > 0.02) { cam.fov = fov; cam.updateProjectionMatrix(); }
}

let gaugeN = 0;
function buildGauge() {
  const col = ['#25c04b', '#4fcf3a', '#9ad82f', '#e8d325', '#f7b51d', '#f58a1c', '#ee4d23', '#e2231f'];
  $('gauge').innerHTML = col.map((c, i) => {
    const a0 = (-112 + i * 28 + 1.5) * (Math.PI / 180), a1 = (-112 + (i + 1) * 28 - 1.5) * (Math.PI / 180), P = (r, a) => `${(60 + Math.sin(a) * r).toFixed(1)} ${(62 - Math.cos(a) * r).toFixed(1)}`;
    return `<path d="M${P(50, a0)}A50 50 0 0 1 ${P(50, a1)}L${P(38, a1)}A38 38 0 0 0 ${P(38, a0)}Z" fill="${c}"/>`;
  }).join('');
}
const shown = {}, put = (id, v) => { if (shown[id] !== v) { shown[id] = v; const e = $(id); (id === 'coins' || id === 'gear' ? e.lastElementChild : e).textContent = v; } };
// "45 m ahead" with the colour of that rider's bike
function gap(id, q, word) {
  const t = !q ? (id === 'g-ahead' ? 'You lead' : '') : q.done ? word : `${metres(q.gap)} ${word}`, k = t + (q?.color || ''); if (shown[id] === k) return; shown[id] = k;
  const e = $(id); e.textContent = t; if (q) { const i = document.createElement('i'); i.style.background = q.color; e.prepend(i); }
}
let hudT = 0;
function hud(dt) {
  const { me, track } = G, k = me.v * 3.6;
  if (msgT > 0) { msgT -= dt; const a = +$('msg').dataset.t, q = a - msgT; $('msg').style.opacity = clamp(msgT * 4, 0, 1); $('msg').style.transform = `scale(${1 + 0.5 * Math.exp(-q * 16)})`; } else $('msg').style.opacity = 0;
  if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('on');
  G.flash = Math.max(0, G.flash - dt); veil('flash', G.flash * 0.6);
  if (Q.tv) { hudT += dt; if (dt && hudT < 0.12) return; dt = hudT; hudT = 0; } // redrawing the dials is expensive on a TV
  gaugeN += (k - gaugeN) * damp(10, dt);
  put('kmh', Math.round(gaugeN));
  $('needle').style.transform = `rotate(${clamp(gaugeN / 140, 0, 1) * 224 - 112}deg)`;
  put('time', fmt(G.clock));
  put('place', `${ORD[(G.result?.pos ?? placeOf()) - 1]}/${G.riders.length}`);
  put('coins', G.coins);
  $('bar-fill').style.transform = `scaleX(${clamp(me.d / track.length, 0, 1)})`;
  if (G.dotMe) {
    const s = standings(me.d, G.riders.slice(1).map((r, i) => ({ d: r.d, done: r.finished && !me.finished, color: G.dots[i].style.background })), track.length);
    s.list.forEach((q, i) => { G.dots[i].style.left = q.at * 100 + '%'; }); G.dotMe.style.left = s.me * 100 + '%';
    gap('g-ahead', s.ahead, s.ahead?.done ? 'finished' : 'ahead'); gap('g-behind', s.behind, 'behind');
  }
  $('energy-fill').style.transform = `scaleX(${me.energy / 100})`; $('energy').classList.toggle('low', me.energy < 20);
  put('gear', me.gear);
  $('p-nitro').style.setProperty('--t', me.boost / 3); $('p-nitro').hidden = me.boost <= 0;
  $('p-tyre').style.setProperty('--t', me.tyre / 14); $('p-tyre').hidden = me.tyre <= 0;
}

let acc = 0, shadowN = 0;
// Soft round shadow under each bike when real-time shadows are off
const blobs = [], blobMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.5, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, alphaMap: canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, false) }), blobGeo = new THREE.PlaneGeometry(GAME.blob, 2.4).rotateX(-Math.PI / 2);
function blob(r, i) {
  const on = G.flat && G.models[i].root.visible;
  if (!on && !blobs[i]) return;
  const b = (blobs[i] ||= scene.add(new THREE.Mesh(blobGeo, blobMat)).children.at(-1));
  b.visible = on; if (!on) return;
  const v = r.view, s = Math.sin(v.yaw), c = Math.cos(v.yaw), h = (k) => G.track.surface(v.x - s * k, v.z - c * k), y = G.track.surface(v.x, v.z);
  b.position.set(v.x, y + 0.05, v.z); b.rotation.set(Math.atan2(h(0.8) - h(-0.8), 1.6), v.yaw, 0, 'YXZ'); b.scale.setScalar(clamp(1 - (v.y - y) * 0.12, 0.4, 1));
}
// Full-screen overlays cost fill rate, so they only exist while visible
const veil = (id, a) => { const s = $(id).style; s.display = a > 0.01 ? 'block' : 'none'; if (a > 0.01) s.opacity = a.toFixed(2); };
function frame(dt, draw = true) {
  const live = G.state === 'ride' || G.state === 'menu' || G.state === 'result';
  if (G.state === 'loading' || !G.me) return;
  if (live) { acc += dt; G.time += dt; while (acc >= STEP) { acc -= STEP; simStep(); if (!G.me) return; } }
  else dt = 0;
  const a = acc / STEP;
  G.riders.forEach((r, i) => {
    const m = G.models[i], p = r.prev, near = Math.abs(r.z - G.me.z) < 120 && !(Q.tv && G.state === 'ride' && r.z - G.me.z > 14 && G.me.crashT <= 0); // a TV skips rivals behind the camera
    r.view = { x: lerp(p.x, r.x, a), y: lerp(p.y, r.y, a), z: lerp(p.z, r.z, a), yaw: p.yaw + wrapAngle(r.yaw - p.yaw) * a };
    if (Math.hypot(r.x - p.x, r.z - p.z) > 2) Object.assign(r.view, snap(r)); // respawned
    m.root.visible = near; if (!near) return;
    m.far(r !== G.me && Math.hypot(r.x - cam.position.x, r.z - cam.position.z) > 16); m.setTyre(r.tyre > 0); m.detail(!Q.lite && (r === G.me || (Q.now.close && Math.hypot(r.x - cam.position.x, r.z - cam.position.z) < 9))); m.castShadows(r === G.me || Math.abs(r.z - G.me.z) < (Q.tv ? 0 : Q.lite ? 9 : 28));
    const wait = G.state === 'ride' && G.count > 0.6;
    m.pose({ ...r.view, pitch: r.pitch, lean: r.lean, steer: r.steer, v: wait ? 0 : r.v, air: !r.grounded && r.airT > 0.06, flip: r.flip, brake: r.braking, pedal: wait || r.finished || r.braking ? 0 : 1 }, dt);
    if (r.crashT > 0) { m.crashPose((CRASH_TIME - r.crashT) * (1.7 / CRASH_TIME), dt); m.fell = true; } else if (m.fell) { m.resetCrash(); m.fell = false; }
    if (live && r === G.me && r.boost > 0 && r.crashT <= 0 && G.state === 'ride') for (let q = 0; q < 2; q++) { // nitro trail
      const s = Math.sin(r.yaw), c = Math.cos(r.yaw), j = () => Math.random() - 0.5;
      dust.emit(r.x + s * 0.9 + j() * 0.3, r.y + 0.35 + j() * 0.3, r.z + c * 0.9 + j() * 0.3, -s * r.v * 0.55 + j(), j(), -c * r.v * 0.55 + j(), 0.12, 0.35, NITRO, 2.5);
    }
    // Dust off the back wheel
    if (live && r.grounded && r.crashT <= 0 && r.v > 4 && !wait) {
      const s = Math.sin(r.yaw), c = Math.cos(r.yaw), rate = (r.v / 20) * (r.braking || Math.abs(r.steer) > 0.6 ? 60 : 30) * (r === G.me ? 1 : 0.5);
      for (r.dq = (r.dq || 0) + rate * dt; r.dq > 1; r.dq--) {
        const j = () => Math.random() - 0.5;
        dust.emit(r.x + s * 0.75 + j() * 0.25, r.y + 0.08, r.z + c * 0.75 + j() * 0.25, -s * r.v * 0.35 + j() * 1.4, 0.4 + Math.random() * 0.9, -c * r.v * 0.35 + j() * 1.4, 0.35 + Math.random() * 0.35, 0.5 + Math.random() * 0.5, r.mud > 0.3 ? MUD : G.dirt, 0.1);
        if (r.mud > 0.3) for (let q = 0; q < (Q.tv ? 1 : 3); q++) dust.emit(r.x + s * 0.6 + j() * 1.1, r.y + 0.1, r.z + c * 0.6 + j() * 0.6, -s * r.v * 0.2 + j() * 4.5, 2 + Math.random() * 3.5, -c * r.v * 0.2 + j() * 4.5, 0.05 + Math.random() * 0.09, 0.8, MUD, 11);
        if (Math.random() < 0.6) dust.emit(r.x + s * 0.8, r.y + 0.1, r.z + c * 0.8, -s * r.v * 0.75 + j() * 1.6, 1.4 + Math.random() * 2, -c * r.v * 0.75 + j() * 1.6, 0.03 + Math.random() * 0.03, 0.55, GRIT, 9);
      }
    }
  });
  dust.update(dt);
  G.riders.forEach((r, i) => blob(r, i));
  const v = G.me.view;
  if (dt || !G.camReady) camera(G.me, v, dt, G.time);
  // A rival right behind you must not block the shot
  G.riders.forEach((r, i) => { if (r !== G.me && Math.hypot(r.view.x - cam.position.x, r.view.z - cam.position.z) < 1.9) G.models[i].root.visible = false; });
  G.world.update(cam, v, G.time, Q.now);
  if (G.state === 'ride' || G.state === 'pause') hud(dt);
  if (!Q.tv) veil('speedlines', G.state === 'ride' ? clamp((G.me.v - 25) / 14, 0, 0.5) : 0);
  sound.ride(G.me.v, G.me.grounded, G.me.braking, !G.me.grounded || G.me.finished, dt, G.state === 'ride' && G.count <= 0.6);
  if (!draw) return;
  renderer.shadowMap.needsUpdate = !(shadowN++ % Q.now.shadowEvery) || G.shadowCam !== G.world;
  G.shadowCam = G.world;
  renderer.render(scene, cam);
}

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const raw = (now - last) / 1000; last = now;
  pollPad();
  if (raw > 0.24 || G.state === 'loading') return frame(Math.min(raw, 0.05));
  if (G.state === 'ride') Q.sample(raw);
  frame(Math.min(raw, 0.1));
}

// ---------- menu
function renderMenu() {
  const held = $('menu').contains(document.activeElement) ? spot.menu : -1;
  const radio = (b, on) => { b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on); return b; };
  $('tracks').replaceChildren(...TRACKS.map((t, i) => {
    const b = radio(document.createElement('button'), i === save.track), best = save.best[bestKey(t.id)], s = document.createElement('small');
    b.style.setProperty('--a', t.pal.skyLow); b.style.setProperty('--b', t.pal.valley); b.style.setProperty('--art', trackArt(t));
    b.textContent = t.name; s.textContent = best ? `Best ${fmt(best)}` : `${t.tag}, ${(t.length / 1000).toFixed(1)} km`; b.append(s);
    b.onclick = () => { if (i === save.track) return; save.track = i; persist(); toMenu(); };
    return b;
  }));
  for (const b of $('levels').children) { radio(b, b.dataset.level === save.level); b.onclick = () => { if (b.dataset.level === save.level) return; save.level = b.dataset.level; persist(); toMenu(); }; }
  for (const b of $('modes').children) { radio(b, b.dataset.mode === save.mode); b.onclick = () => { save.mode = b.dataset.mode; persist(); renderMenu(); note(); }; }
  $('skins').replaceChildren(...SKINS.map((s) => {
    const own = save.owned.includes(s.id), b = radio(document.createElement('button'), s.id === save.skin);
    b.style.setProperty('--c', s.frame); b.setAttribute('aria-label', own ? s.name : `${s.name}, ${s.price} coins`);
    if (!own) { b.className = 'locked'; b.textContent = s.price; }
    b.onclick = () => {
      if (!own) {
        if (save.coins < s.price) return note(`${s.name} costs ${s.price} coins. You need ${s.price - save.coins} more.`);
        save.coins -= s.price; save.owned.push(s.id);
      }
      save.skin = s.id; persist();
      const me = G.me, d = me.d; spawn(true); G.me.place(d, me.lat, me.v); G.me.prev = snap(G.me);
      renderMenu(); note(`${s.name} is ready to ride.`);
    };
    return b;
  }));
  $('bank').lastElementChild.textContent = save.coins;
  $('mute').lastElementChild.textContent = save.muted ? 'Sound off' : 'Sound on'; $('mute').classList.toggle('off', save.muted);
  if (held >= 0) $('menu').querySelectorAll('button')[held]?.focus({ preventScroll: true });
  note();
}
function note(t) { $('note').textContent = t || (save.mode === 'race' ? `Beat three riders. Win pays ${Math.round(50 * LEVELS[save.level].coins)} coins.` : 'No rivals. Leave the trail and collect every coin.'); }
$('play').onclick = toRide; $('again').onclick = toRide; $('restart').onclick = toRide;
$('resume').onclick = resume; $('quit').onclick = toMenu; $('home').onclick = toMenu;
$('next').onclick = () => { save.track = mod(save.track + 1, TRACKS.length); persist(); toRide(); };
$('mute').onclick = () => { save.muted = !save.muted; persist(); sound.mute(save.muted); renderMenu(); };

// ---------- go
document.title = GAME.name; $('logo').setAttribute('aria-label', GAME.name); if (GAME.engine) document.querySelector('#b-jump use').setAttribute('href', '#i-up');
buildGauge(); resize(); setInput(isMobile ? 'touch' : isTV ? 'pad' : 'keys'); document.body.dataset.touch = save.touch; if (Q.tv) document.body.dataset.tv = ''; if (Q.tv) for (const id of ['vignette', 'speedlines']) $(id).style.display = 'none'; // each full-screen layer costs time on a TV
Promise.all(['40px "Permanent Marker"', 'italic 700 40px "Barlow Condensed"', '700 20px "Barlow Condensed"'].map((f) => document.fonts.load(f))).catch(() => {}).then(() => {
  drawLogo($('logo')); toMenu(); requestAnimationFrame(loop);
});
if (import.meta.env.DEV) window.__mtb = { G, frame, save, renderer, cam, scene, keys, doJump, sound, Q, pad, pollPad };
