import '@fontsource/barlow-condensed/600.css'; import '@fontsource/barlow-condensed/700.css'; import '@fontsource/barlow-condensed/600-italic.css'; import '@fontsource/barlow-condensed/700-italic.css'; import './style.css';
import * as THREE from 'three';
import { isMobile, isTV, Sharpness } from './device.js';
import { grade, Mirror, rich, skyDome, U } from './look.js';
import { bend, dressed, library, makeFine, mats, piece, PIECE } from './models.js';
import { auto } from './auto.js';
import { eRickshaw } from './erick.js';
import { moveFocus, Pad } from './pad.js';
import { FINE, LANE, MATCH, POWERS, Run } from './run.js';
import { Link } from '../../appu-appi/src/net.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const save = { ride: 'auto', best: 0, far: 0, muted: false, ...read('auto-save') }, keep = () => { try { localStorage.setItem('auto-save', JSON.stringify(save)); } catch { /* storage is off */ } };
const HUB = /\/auto(\/(index\.html)?)?$/.test(location.pathname), toHub = () => { location.href = `../index.html${isTV ? '?tv' : ''}`; };
const shared = read('mtb-save'), pad = new Pad(shared.pad, shared.feel), sound = new Sound(); sound.muted = save.muted;

// ---------- picture
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: isTV ? (save.lines ?? 2) >= 3 : !isMobile, powerPreference: 'high-performance' });
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.3, 420);
const fine = !isTV; grade(renderer, !fine); if (fine) { makeFine(rich(bend)); cam.layers.enable(1); }
const mirror = fine ? new Mirror() : null;
const sharp = new Sharpness(isTV ? save.lines : save.sharp, (i) => { save[isTV ? 'lines' : 'sharp'] = i; keep(); resize(); });
function resize() { renderer.setPixelRatio(sharp.ratio); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); if (fine) { const c = renderer.domElement; mirror.size(c.width, c.height); U.wet.value = sharp.i ? 1 : 0; } }
addEventListener('resize', resize);
const sun = new THREE.DirectionalLight('#fff', 2.6), hemi = new THREE.HemisphereLight('#fff', '#a89070', 2); sun.position.set(-0.5, 0.9, 0.55); scene.add(sun, hemi);
scene.fog = new THREE.Fog('#fff', 60, 215);
const skyU = { top: { value: new THREE.Color() }, low: { value: scene.fog.color } };
const sky = fine ? skyDome() : new THREE.Mesh(new THREE.SphereGeometry(380, 16, 10), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU, vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 top, low; varying float h; void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(-.02, .5, h)), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); sky.renderOrder = 5; if (fine) sky.layers.set(1); scene.add(sky);
// The light changes as the day goes on: noon, golden hour, dusk, morning
const DAY = [['#4aa3e8', '#d8ecf2', '#fff4dc', 2.7, 2.1], ['#5a8fd0', '#ffd9a0', '#ffc27a', 2.8, 1.8], ['#3a3f86', '#f49a78', '#ff9a78', 1.8, 1.5], ['#6fb4e6', '#f6e3d6', '#ffe6c8', 2.5, 2.0]].map(([a, b, c, i, h]) => [new THREE.Color(a), new THREE.Color(b), new THREE.Color(c), i, h]);
function light(s) { const q = s / 900, i = Math.floor(q) % 4, t = clamp((q % 1 - 0.7) / 0.3, 0, 1), A = DAY[i], B = DAY[(i + 1) % 4]; skyU.top.value.lerpColors(A[0], B[0], t); scene.fog.color.lerpColors(A[1], B[1], t); sun.color.lerpColors(A[2], B[2], t); sun.intensity = lerp(A[3], B[3], t); hemi.intensity = lerp(A[4], B[4], t);
  if (fine) { U.top.value.copy(skyU.top.value); U.low.value.copy(scene.fog.color); U.sunCol.value.copy(sun.color).multiplyScalar(sun.intensity * 1.05); U.amb.value.lerpColors(skyU.top.value, scene.fog.color, 0.5).multiplyScalar(hemi.intensity * 0.2); } }

let lib, rides, hero, pieces, coins, shades, bits; const free = {}, live = new Map(), dots = [];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
function build() {
  lib = library(); rides = { auto: auto(), erick: eRickshaw() }; hero = rides.auto; for (const k in rides) scene.add(rides[k]);
  pieces = Array.from({ length: 6 }, (_, i) => { const g = piece(i * 7 + 3); scene.add(g); return g; });
  const many = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; scene.add(m); return m; };
  coins = many(lib.coin, mats.solid, 90); shades = many(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), mats.shade, 50); shades.renderOrder = 1; if (fine) shades.layers.set(1);
  bits = many(dressed(new THREE.BoxGeometry(1, 1, 1), '#fff'), fine ? mats.solid : new THREE.MeshLambertMaterial(), 60); bits.setColorAt(0, new THREE.Color('#fff'));
}
const take = (key, mat) => { const m = (free[key] ||= []).pop() || new THREE.Mesh(lib[key], mat); m.userData.key = key; m.visible = true; if (!m.parent) scene.add(m); if (fine && mat === mats.zone) m.layers.set(1); return m; };
const give = (m) => { m.visible = false; free[m.userData.key].push(m); };
const LOOK = { cow: [0.9, 1.3], cart: [1, 1.5], car: [1.15, 2.4], bus: [1.5, 5.2], barrier: [1, 0.4], crates: [1, 0.7], pickup: [0, 0], drop: [0, 0], magnet: [0.4, 0.4], double: [0.4, 0.4], shield: [0.3, 0.3] };
const COL = { '#ffc21a': new THREE.Color('#ffc21a') };
function burst(x, y, z, n, color, speed = 5) { COL[color] ||= new THREE.Color(color); for (let i = 0; i < n && dots.length < 60; i++) dots.push({ x, y, z, vx: (Math.random() - 0.5) * speed, vy: Math.random() * speed, vz: (Math.random() - 0.5) * speed, t: 0.6, c: COL[color] }); }

// ---------- game
let state = 'loading', run = new Run(1), idle = 0, crash = 0, tilt = 0, streak = 0, streakT = 0, shake = 0, look = 0, hintT = 0, msgT = 0, last = 0, acc = 0;
const sheets = { menu: 'menu', net: 'net', pause: 'pause', end: 'end' }, padUsed = () => document.body.classList.contains('pad');
const first = (o) => { const l = [...o.querySelectorAll('button')].filter((b) => b.offsetParent && !b.disabled); return l.find((b) => b.classList.contains('go')) || l[0]; };
function go(s) { state = s; for (const k in sheets) $(sheets[k]).hidden = k !== s; $('hud').hidden = s === 'menu' || s === 'net' || s === 'loading'; sharp.reset(); sound.drive(0, false); if (sheets[s] && (isTV || padUsed() || !isMobile)) first($(sheets[s]))?.focus(); else document.activeElement?.blur(); }
const HOW = isTV ? [['Left, right', 'Change lane'], ['A, OK, up', 'Jump potholes and barriers'], ['B, down', 'Horn. Cows step aside'], ['Start, Back', 'Pause']] : isMobile ? [['Swipe sideways', 'Change lane'], ['Swipe up', 'Jump potholes and barriers'], ['Tap', 'Horn. Cows step aside']] : [['← →', 'Change lane'], ['Space, ↑', 'Jump potholes and barriers'], ['H, ↓', 'Horn. Cows step aside'], ['P, Esc', 'Pause']];
$('how').innerHTML = HOW.map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join('');
function menu() { leave(); run = new Run(1); run.build = () => { run.row += 1e6; }; hero.guest.visible = false; $('best').textContent = save.best ? `Best ₹${save.best}, ${Math.round(save.far)} m` : 'Pick up passengers, drop them at the red stop.'; go('menu'); }
function start() { sound.start(); if (net) { if (net.host) call(); else link.say('again'); return; } hide('pal', true); $('hud').classList.remove('duo'); run = new Run((Math.random() * 1e9) | 0); hero.guest.visible = false; crash = 0; dots.length = 0; go('ride'); hint('Pick up at the green stop, drop at the red stop', 5); say('Go!'); }
// Which vehicle to drive
function choose(id) { save.ride = rides[id] ? id : 'auto'; hero = rides[save.ride]; for (const k in rides) { rides[k].visible = rides[k] === hero; rides[k].guest.visible = false; } sound.electric = save.ride === 'erick'; for (const b of $('rides').children) b.setAttribute('aria-checked', b.dataset.ride === save.ride); }
for (const b of $('rides').children) b.onclick = () => { choose(b.dataset.ride); keep(); };
const pause = () => { if (state !== 'ride') return; $('p-title').textContent = net ? 'The ride goes on!' : 'Paused'; $('pause').querySelector('.again').hidden = !!net; $('info').textContent = sharp.fps ? `Picture ${Math.round(sharp.ratio * Math.min(innerWidth, innerHeight))}p, ${Math.round(sharp.fps)} fps` : ''; go('pause'); }, resume = () => { sound.start(); go('ride'); };
function say(t) { $('msg').textContent = t; msgT = 1.3; } function hint(t, s) { $('hint').textContent = t; $('hint').classList.add('on'); hintT = s; }
function over() {
  if (run.duo) { result(); go('end'); return; } $('e-l').textContent = 'Best';
  const rec = run.money > save.best; save.best = Math.max(save.best, run.money); save.far = Math.max(save.far, run.s); keep();
  $('e-title').textContent = rec ? 'New best!' : 'Trip over'; $('e-money').textContent = '₹' + run.money; $('e-m').textContent = Math.round(run.s) + ' m'; $('e-t').textContent = run.trips; $('e-b').textContent = '₹' + save.best; go('end');
}
// ---------- two players online: the same road on both devices, each one drives for itself and sees the other
let link = null, net = null, pal = null, typed = ''; const others = {}; // net: { host, round, at }; pal: the other driver
const ERR = { none: 'No room with this code. Check the number.', full: 'Two players are already in this room.', version: 'This code is for another game, or one device needs the update.', server: 'No internet, or the game server is busy.', blocked: 'Could not connect. Try again, or use the same Wi-Fi on both devices.' };
function leave() { link?.end(); link = net = pal = null; for (const k in others) others[k].visible = false; }
function page(p, title, text) { $('net').dataset.page = p; for (const e of document.querySelectorAll('#net [data-page]')) e.hidden = e.dataset.page !== p; $('n-title').textContent = title; $('n-text').textContent = text; if (state !== 'net') go('net'); else if (isTV || padUsed() || !isMobile) first($('net'))?.focus(); }
const online = (text = 'One road, two TVs, phones or computers.') => { menu(); page('pick', 'Two players', text); };
const show = () => [...$('n-digits').children].forEach((e, i) => { e.textContent = typed[i] || ''; });
function connect(job, host) { leave(); const l = (link = new Link({ open: () => { if (link !== l) return; net = { host, round: 0, at: null, sendT: 0 }; page('note', 'Connected!', 'Get ready.'); if (host) call(); }, lost: () => link === l && lost(), message: (m) => link === l && heard(m), state: (m) => link === l && pal && m[0] === net.round && follow(m) }, 101)); job(l).catch((e) => { if (link === l) online(ERR[e.message] || ERR.server); }); }
function makeRoom() { $('n-code').textContent = ''; page('room', 'Your room', 'Making a room…'); connect((l) => l.host((code) => { if (link === l) { $('n-code').textContent = code; $('n-text').textContent = 'On the other device: Auto Rickshaw Rush, Two players, Enter a code.'; } }), true); }
function enter() { typed = ''; show(); page('code', 'Enter the code', 'The other device shows four numbers.'); }
function digit(d) { if (state !== 'net' || $('net').dataset.page !== 'code') return false; typed = d < 0 ? typed.slice(0, -1) : (typed + d).slice(0, 4); show(); if (typed.length === 4) { const c = typed; page('note', 'Connecting…', `Room ${c}`); connect((l) => l.join(c), false); } return true; }
function call() { const seed = (Math.random() * 1e9) | 0, round = net.round + 1; link.say('start', round, seed, save.ride); begin(round, seed); }
function begin(round, seed) {
  Object.assign(net, { round, at: null, sendT: 0 }); pal = pal && { ride: pal.ride }; for (const k in others) others[k].visible = false; run = new Run(seed, true); run.lane = net.host ? -1 : 1; run.x = run.lane * LANE;
  hero.guest.visible = false; crash = tilt = acc = 0; dots.length = 0; $('hud').classList.add('duo'); go('ride'); hint(`Most money in two minutes wins. A crash costs ₹${FINE}.`, 7); say('Get ready!'); msgT = 9;
}
function meet(ride) { const k = rides[ride] ? ride : 'auto', g = (others[k] ||= (() => { const o = k === 'erick' ? eRickshaw() : auto(), m = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ff5fae', fog: false })); m.position.y = 2.75; o.add(m); scene.add(o); return o; })()); g.visible = false; pal = { ride: k, g, money: 0, trips: 0, s: 0, x: net.host ? LANE : -LANE, y: 0, v: 0, es: 0, ex: 0, tilt: 0, t: -1, guest: 0 }; }
function heard([type, a, b, c]) {
  if (type === 'start' && !net.host) { begin(a, b); meet(c); link.say('ready', a, save.ride); } else if (type === 'ready' && net.host && a === net.round) { meet(b); net.at = performance.now() + 3200; link.say('go', net.at); }
  else if (type === 'go' && !net.host) net.at = a - link.off; else if (type === 'again' && net.host && state === 'end') call(); else if (type === 'end' && a === net.round && pal) { pal.money = +b || 0; pal.trips = +c || 0; if (state === 'end') result(); }
}
function follow([, t, s, x, y, v, money, guest]) { // where the other one is now; small corrections fade in
  if (![t, s, x, y, v, money].every(Number.isFinite) || t <= pal.t) return; const now = s + v * clamp(run.t - t, 0, 0.5), far = pal.t < 0 || Math.abs(pal.s - now) > 25; Object.assign(pal, { t, es: far ? 0 : pal.s - now, real: now, to: x, y, v, money, guest });
}
function lost() { const had = pal?.g; link = net = pal = null; if (had) had.visible = false; if ((state === 'ride' || state === 'pause') && run.duo && run.t > 0) { acc = 0; say('Friend left'); } else if (state === 'end') $('e-title').textContent = 'The other player left'; else online('The other player left.'); }
function result() { const a = run.money, b = pal?.money; $('e-title').textContent = b === undefined ? 'Time!' : a > b ? 'You win!' : a < b ? 'So close!' : 'A draw!'; $('e-money').textContent = '₹' + a; $('e-m').textContent = Math.round(run.s) + ' m'; $('e-t').textContent = run.trips; $('e-l').textContent = b === undefined ? 'Best' : 'Friend'; $('e-b').textContent = '₹' + (b ?? save.best); }
let said = 0; function pace(dt) { // online the ride follows the clock, so that it runs equally on both devices
  if (net.at === null) { acc = 0; return; } const now = (performance.now() - net.at) / 1000; if (now < 0) { acc = 0; const n = Math.ceil(-now); if (n !== said && n < 4) { said = n; say(String(n)); sound.play('coin'); } return; } if (said) { said = 0; say('Go!'); }
  const gap = now - run.t; if (gap > 1.2) { run.t += gap; acc = 0; } else if (!run.over) acc = clamp(gap, 0, 0.25); else acc += dt;
  if ((net.sendT -= dt) <= 0) { net.sendT = 0.07; const r = (v) => Math.round(v * 100) / 100; link.move([net.round, r(run.t), r(run.s), r(run.x), r(run.y), r(run.v), run.money, run.passenger ? 1 : 0]); }
}
function drawPal(dt) {
  if (!pal?.g) return; const p = pal, g = p.g; if (p.real !== undefined) { p.real += p.v * dt; p.es *= Math.exp(-6 * dt); p.s = p.real + p.es; } const dx = (p.to ?? p.x) - p.x; p.x += dx * Math.min(1, dt * 14); p.tilt += (clamp(dx / 0.5, -1, 1) - p.tilt) * Math.min(1, dt * 10);
  const near = Math.abs(p.s - run.s) < 3.4 ? clamp(1.5 - Math.abs(p.x - run.x), 0, 1.5) : 0, side = p.x === run.x ? (net?.host ? 1 : -1) : Math.sign(p.x - run.x); p.push = lerp(p.push || 0, near * side, Math.min(1, dt * 8)); // side by side instead of inside each other
  g.position.set(p.x + p.push, p.y, zOf(p.s)); g.rotation.set(0, -p.tilt * 0.3, p.tilt * 0.08); g.visible = g.position.z > -200 && g.position.z < 9; g.guest.visible = !!p.guest; for (const w of g.wheels) w.rotation.x -= (p.v / 0.3) * dt;
}
const act = { left: () => run.steer(-1), right: () => run.steer(1), jump: () => run.jump(), horn: () => { sound.start(); run.horn(); } };
const zOf = (s) => run.s - s;
function events() {
  for (const e of run.events.splice(0)) {
    if (e.type === 'coin') { streak = streakT > 0 ? streak + 1 : 0; streakT = 0.5; sound.play('coin', streak); burst(e.o.x, e.o.y, zOf(e.o.s), 2, '#ffc21a', 4); continue; }
    sound.play(e.type === 'over' && run.duo ? 'fare' : e.type);
    if (e.type === 'crash' || e.type === 'saved') { shake = 1; pad.rumble(0.8, 220); if (isMobile) navigator.vibrate?.(90); burst(run.x, 0.9, -1.2, 14, e.type === 'saved' ? '#2f9e3c' : '#d8d8d8', 9); say(e.type === 'saved' ? 'Saved by the charm!' : run.duo ? `Ouch! −₹${FINE}` : run.lives ? 'Ouch!' : ''); if (e.type === 'crash') crash = 0.6; }
    if (e.type === 'pickup') { hero.guest.visible = true; say('Passenger on board'); } if (e.type === 'fare') { hero.guest.visible = false; say(`Fare ₹${e.fare}`); burst(run.x, 1.6, 0, 16, '#ffc21a', 8); } if (e.type === 'missed') { hero.guest.visible = false; say('Missed the stop'); }
    if (e.type === 'power') say({ magnet: 'Coin magnet', double: 'Double money', shield: 'Lucky charm' }[e.kind]);
    if (e.type === 'over') { idle = 1.4; if (run.duo) { say('Time!'); link?.say('end', net.round, run.money, run.trips); } }
  }
}
const shown = {}, put = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } }, hide = (id, v) => { const k = id + '?'; if (shown[k] !== v) { shown[k] = v; $(id).hidden = v; } };
let hudT = 0;
function hud(dt) {
  if (msgT > 0) { msgT -= dt; $('msg').style.opacity = clamp(msgT * 3, 0, 1); } if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('on');
  hudT += dt; if (hudT < 0.1) return; hudT = 0;
  put('money', '₹' + run.money); if (run.duo) { const q = Math.max(0, Math.ceil(MATCH - run.t)), d = pal ? Math.round(pal.s - run.s) : 0; put('metres', `${Math.floor(q / 60)}:${String(q % 60).padStart(2, '0')}`); hide('pal', !pal?.g); if (pal?.g) put('pal', `Friend ₹${pal.money}${Math.abs(d) < 4 ? '' : `, ${Math.abs(d)} m ${d > 0 ? 'ahead' : 'behind'}`}`); } else put('metres', Math.floor(run.s) + ' m');
  if (shown.lives !== run.lives) { shown.lives = run.lives; [...$('lives').children].forEach((e, i) => e.classList.toggle('off', i >= run.lives)); $('lives').setAttribute('aria-label', `${run.lives} lives`); }
  for (const k of ['magnet', 'double']) { hide('p-' + k, run.power[k] <= 0); if (run.power[k] > 0) $('p-' + k).firstChild.style.transform = `scaleX(${run.power[k] / POWERS[k]})`; } hide('p-shield', !run.shield);
  const t = run.trip, w = run.waiting, side = (l) => (l < 0 ? 'left' : 'right'); hide('trip', !t && !w);
  if (t || w) { put('trip', t ? (t.left == null ? 'Drop-off stop is ahead' : `Drop off on the ${side(t.lane)}, ${Math.ceil(t.left / 10) * 10} m`) : `Passenger on the ${side(w.lane)}, ${Math.ceil(Math.max(0, w.s - run.s) / 10) * 10} m`); $('trip').style.setProperty('--c', t ? '#ff5a4a' : '#36d06f'); }
}

// ---------- drawing
let bob = 0;
function draw(dt) {
  const s = run.s, x = run.x, n0 = Math.floor((s - 14 + PIECE / 2) / PIECE), tx = run.lane * LANE - x; bob += dt * run.v;
  pieces.forEach((g, i) => { const k = n0 + ((i - n0) % 6 + 6) % 6; g.position.z = zOf(k * PIECE); if (g.near) g.near.visible = g.position.z > -PIECE * 1.35; });
  bend.value.x = Math.sin(s / 260) * 0.0009; light(s);
  tilt += (clamp(tx / LANE, -1, 1) - tilt) * Math.min(1, dt * 10); crash = Math.max(0, crash - dt);
  hero.position.set(x, run.y + (run.y ? 0 : Math.abs(Math.sin(bob * 1.7)) * 0.018), 0); hero.rotation.set(run.y ? clamp(run.vy * 0.03, -0.2, 0.25) : Math.sin(crash * 24) * crash * 0.2, -tilt * 0.34, tilt * 0.1 + Math.sin(crash * 30) * crash * 0.3);
  drawPal(dt); if (run.over && !run.duo) hero.rotation.z = Math.min(1.35, (1.4 - idle) * 3); hero.visible = !(run.safe > 0 && !run.over && Math.floor(run.safe * 9) % 2 && run.safe < 1.9);
  for (const w of hero.wheels) w.rotation.x -= (run.v / 0.3) * dt;
  let c = 0, sh = 0; const shade = (px, pz, sx, sz, r = 0) => { if (sh < 50) shades.setMatrixAt(sh++, M.compose(P.set(px, 0.045, pz), Q.setFromEuler(E.set(0, r, 0)), S.set(sx, 1, sz))); };
  shade(x, 0.05, 0.95 - Math.min(0.4, run.y * 0.2), 1.6 - Math.min(0.6, run.y * 0.3));
  if (pal?.g?.visible) shade(pal.g.position.x, pal.g.position.z, 0.95, 1.6);
  const seen = new Set(), t = run.t;
  for (const o of run.things) {
    const z = zOf(o.s); if (z < -205 || (o.gone && !o.v && (o.item || o.kind !== 'pickup' && o.kind !== 'drop'))) continue;
    if (o.coin) { if (c < 90 && z > -120) coins.setMatrixAt(c++, M.compose(P.set(o.x, o.y, z), Q.setFromEuler(E.set(0, t * 3.5 + o.s * 0.25, 0)), S.setScalar(1))); continue; }
    seen.add(o.id); let m = live.get(o.id);
    if (!m) { const key = o.kind === 'car' ? 'car' + (o.id % 5) : o.kind; m = take(key, o.kind === 'cart' ? mats.both : mats.solid); m.rotation.set(0, 0, 0); m.scale.setScalar(1); live.set(o.id, m); if (o.kind === 'pickup' || o.kind === 'drop') { m.zone = take(o.kind === 'pickup' ? 'zoneUp' : 'zoneDown', mats.zone); m.scale.x = o.lane; } if (o.kind === 'crates') m.rotation.y = o.id; if (o.kind === 'cow') m.face = o.id % 2 ? 0.9 : -0.9; }
    m.position.set(o.x, o.item ? o.y + Math.sin(t * 3 + o.id) * 0.12 : 0, z); if (o.item) m.rotation.y = t * 2.4;
    if (o.kind === 'cow') { m.rotation.y += ((o.go ? -o.go * 1.5 : m.face) - m.rotation.y) * Math.min(1, dt * 9); m.position.y = o.go ? Math.abs(Math.sin(t * 13)) * 0.08 : 0; }
    if (m.zone) { m.zone.position.set(o.x, 0, z); m.zone.visible = !o.gone; if (o.kind === 'pickup') m.visible = !o.gone; }
    const L = LOOK[o.kind]; if (L && L[0] && z > -110) shade(o.x, z, L[0], L[1], o.kind === 'cow' ? m.rotation.y : 0);
  }
  for (const [id, m] of live) if (!seen.has(id)) { if (m.zone) { give(m.zone); m.zone = null; } give(m); live.delete(id); }
  coins.count = c; coins.instanceMatrix.needsUpdate = true; shades.count = sh; shades.instanceMatrix.needsUpdate = true;
  let b = 0; for (let i = dots.length - 1; i >= 0; i--) { const d = dots[i]; if ((d.t -= dt) <= 0) { dots.splice(i, 1); continue; } d.vy -= 14 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += (d.vz + run.v * 0.5) * dt; bits.setColorAt(b, d.c); bits.setMatrixAt(b++, M.compose(P.set(d.x, d.y, d.z), Q.identity(), S.setScalar(0.13 * Math.min(1, d.t * 3)))); } bits.count = b; if (b) { bits.instanceMatrix.needsUpdate = true; bits.instanceColor.needsUpdate = true; }
  // Camera
  const tall = cam.aspect < 0.8, f = tall ? 68 : 58; shake = Math.max(0, shake - dt * 2.5); look += (x - look) * Math.min(1, dt * 7);
  if (state === 'menu' || state === 'net') { const wide = !tall; cam.position.set(wide ? 2.9 : 2.95, wide ? 1.9 : 2.1, wide ? -4.6 : -5.6); cam.lookAt(wide ? 0.95 * cam.aspect : -0.1, wide ? 1 : -1, 0.2); if (wide) cam.position.x += Math.sin(performance.now() / 3000) * 0.25; bend.value.y = 0.0004; if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); } }
  else { bend.value.y = 0.0011; cam.position.set(look * (tall ? 0.82 : 0.66) + Math.sin(t * 70) * shake * 0.12, (tall ? 4.9 : 3.8) + Math.sin(t * 83) * shake * 0.12, tall ? 8 : 6.3); cam.lookAt(look * 0.8, 1.1, -8); const w = f + run.v * 0.35; if (Math.abs(cam.fov - w) > 0.05) { cam.fov = w; cam.updateProjectionMatrix(); } }
  sky.position.copy(cam.position); if (fine) { U.time.value = run.t; U.travel.value = s; mirror.draw(renderer, scene, cam); } renderer.render(scene, cam);
}
const STEP = 1 / 120;
function frame(dt) {
  const open = state === 'pause' && net; // online the ride goes on behind the pause screen
  if (state === 'ride' || open) { if (net) pace(dt); else acc += dt; while (acc >= STEP) { acc -= STEP; run.step(STEP); } events(); streakT -= dt; hud(dt); sound.drive(run.v, !run.over, run.y > 0); if (run.over && (idle -= dt) <= 0) over(); }
  else if (state === 'menu' || state === 'net') { run.t += dt; }
  if (state !== 'loading') draw((state === 'pause' && !open) || state === 'end' ? 0 : dt);
}
function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; input(); if (state === 'ride') sharp.sample(raw); frame(Math.min(raw, 0.1)); }

// ---------- input
const open = () => sheets[state] && $(sheets[state]);
function back() { if (state === 'ride') pause(); else if (state === 'pause') resume(); else if (state === 'net') { if (['room', 'code'].includes($('net').dataset.page)) online(); else menu(); } else if (state === 'end') menu(); else if (state === 'menu' && HUB) toHub(); else return false; return true; }
function input() {
  pad.read(); const h = pad.hit; if (pad.used) document.body.classList.add('pad');
  if (state === 'ride') { if (h.left) act.left(); if (h.right) act.right(); if (h.jump || h.up) act.jump(); if (h.brake || h.down) act.horn(); if (h.pause) pause(); return; }
  const o = open(); if (!o) return; for (const d of ['left', 'right', 'up', 'down']) if (h[d]) moveFocus(o, d); if (h.ok) { const a = document.activeElement; o.contains(a) ? a.click() : first(o)?.focus(); } else if (h.back) back(); else if (h.pause) state === 'pause' ? resume() : first(o)?.click();
}
window.mtbKey = (c, down) => { pad.feed('k' + c, down); return true; }; window.mtbAxes = (...v) => pad.nativeAxes(v); window.mtbBack = back; window.mtbDisconnect = () => { pad.disconnect(); if (state === 'ride') pause(); };
addEventListener('gamepaddisconnected', window.mtbDisconnect);
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'horn', KeyS: 'horn', KeyH: 'horn', Enter: 'jump' };
addEventListener('keydown', (e) => {
  const c = e.code || e.key, n = /^(?:Digit|Numpad)(\d)$/.exec(c); if (n ? digit(+n[1]) : c === 'Backspace' && digit(-1)) { e.preventDefault(); return; } if (c === 'Escape' || c === 'KeyP' || c === 'GoBack') { e.preventDefault(); if (!e.repeat) back(); return; }
  if (state === 'ride') { if (KEYS[c]) { e.preventDefault(); if (!e.repeat) act[KEYS[c]](); } return; }
  if (/^Arrow/.test(c) && open()) { e.preventDefault(); moveFocus(open(), c.slice(5).toLowerCase()); }
});
// One thumb anywhere: swipe to steer or jump, tap for the horn. Several swipes without lifting work too.
let touch = null; const view = $('view'), REACH = 26;
view.addEventListener('pointerdown', (e) => { if (state === 'ride' && !touch) { touch = { id: e.pointerId, x: e.clientX, y: e.clientY, used: false }; view.setPointerCapture?.(e.pointerId); } });
view.addEventListener('pointermove', (e) => {
  if (!touch || e.pointerId !== touch.id || state !== 'ride') return; const dx = e.clientX - touch.x, dy = e.clientY - touch.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < REACH) return;
  if (Math.abs(dx) > Math.abs(dy)) act[dx < 0 ? 'left' : 'right'](); else if (dy < 0) act.jump(); touch.x = e.clientX; touch.y = e.clientY; touch.used = true;
});
const lift = (e) => { if (!touch || e.pointerId !== touch.id) return; if (!touch.used && e.type === 'pointerup' && state === 'ride') act.horn(); touch = null; };
view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.ctx?.suspend(); } else sound.ctx?.resume(); });

$('online').hidden = !window.RTCPeerConnection; $('online').onclick = () => { sound.start(); online(); }; $('make').onclick = makeRoom; $('enter').onclick = enter; $('n-back').onclick = () => back(); addEventListener('pagehide', leave);
for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, -1]) { const b = document.createElement('button'); b.textContent = d < 0 ? 'Delete' : d; if (d < 0) b.className = 'del'; b.onclick = () => digit(d); $('n-keys').append(b); }
$('go').onclick = start; $('resume').onclick = resume; $('stop').onclick = pause; for (const b of document.querySelectorAll('.again')) b.onclick = start; for (const b of document.querySelectorAll('.home')) b.onclick = menu; for (const b of document.querySelectorAll('.hub')) { b.hidden = !HUB; b.onclick = toHub; }
const mutes = document.querySelectorAll('.mute'), label = () => mutes.forEach((b) => { b.textContent = save.muted ? 'Sound off' : 'Sound on'; }); for (const b of mutes) b.onclick = () => { save.muted = !save.muted; sound.mute(save.muted); keep(); label(); }; label();
if (isTV) $('stop').hidden = true;

const fonts = Promise.all(['700 20px', '600 20px', 'italic 700 20px'].map((f) => document.fonts?.load(`${f} "Barlow Condensed"`))).catch(() => {});
Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]).then(() => {
  build(); resize();
  // Send every model to the graphics chip now, not in the middle of a ride
  for (const k in lib) { const m = take(k, k.startsWith('zone') ? mats.zone : k === 'cart' ? mats.both : mats.solid); m.position.set(0, 0, -20); m.frustumCulled = false; } coins.count = shades.count = bits.count = 1; cam.position.set(0, 3, 6); cam.lookAt(0, 1, -10); renderer.render(scene, cam);
  for (const m of [...scene.children]) if (m.userData.key) { m.frustumCulled = true; (free[m.userData.key] ||= []); give(m); }
  choose(save.ride); menu(); last = performance.now(); requestAnimationFrame(loop);
});
if (import.meta.env.DEV) window.__auto = { get run() { return run; }, set run(r) { run = r; }, get state() { return state; }, get net() { return net; }, get pal() { return pal; }, get link() { return link; }, frame, renderer, start, scene, sharp, sky, U };
