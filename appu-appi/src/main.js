import '@fontsource/baloo-2/600.css'; import '@fontsource/baloo-2/700.css'; import '@fontsource/baloo-2/800.css'; import './style.css';
import * as THREE from 'three';
import { grade } from './grade.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import facesA from './art/appu-faces.webp'; import facesB from './art/appi-faces.webp'; import waveA from './art/appu-wave.webp'; import waveB from './art/appi-wave.webp'; import logoA from './art/appu-logo.webp'; import logoB from './art/appi-logo.webp';
import { isMobile, isTV, Sharpness } from './device.js';
import { CAST, MOODS, racer } from './cast.js';
import { fine, makeMats, mats } from './kit.js';
import { moveFocus, Pad } from './pad.js';
import { Link } from './net.js';
import { LAPS, Race } from './race.js';
import { Sound } from './sound.js';
import { mod, Track, TRACKS, turn } from './track.js';
import { buildWorld, THEME, things } from './world.js';

const $ = (id) => document.getElementById(id), all = (q) => [...document.querySelectorAll(q)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const save = { who: 0, track: 0, level: 'easy', help: true, muted: false, best: {}, ...read('kart-save') }, keep = () => { try { localStorage.setItem('kart-save', JSON.stringify(save)); } catch { /* storage is off */ } };
const HUB = /\/kart(\/(index\.html)?)?$/.test(location.pathname), toHub = () => { location.href = `../index.html${isTV ? '?tv' : ''}`; };
const shared = read('mtb-save'), sound = new Sound(); sound.muted = save.muted;
const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`, TH = ['', 'st', 'nd', 'rd', 'th'], ICON = { turbo: '🚀', banana: '🍌', shield: '🛡️', ball: '⚽' };

// ---------- picture
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: isTV ? (save.lines ?? 2) >= 3 : !isMobile, powerPreference: 'high-performance' }); renderer.autoClear = false; grade(renderer);
const scene = new THREE.Scene(), cams = [0, 1].map(() => Object.assign(new THREE.PerspectiveCamera(62, 1, 0.3, 420), { h: 0, y: 0, kick: 0 }));
if (fine) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; }
const sharp = new Sharpness(isTV ? save.lines : save.sharp, (i) => { save[isTV ? 'lines' : 'sharp'] = i; keep(); resize(); });
function resize() { renderer.setPixelRatio(sharp.ratio); renderer.setSize(innerWidth, innerHeight, false); layout(); }
const sun = new THREE.DirectionalLight('#fff', fine ? 2.5 : 2.5), hemi = new THREE.HemisphereLight('#e6f4ff', '#b9a68c', fine ? 0.85 : 1.6); scene.add(sun, sun.target, hemi); scene.fog = new THREE.Fog('#fff', 110, 330); const SUN = new THREE.Vector3(24, 46, 30);
if (fine) { sun.castShadow = true; sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048); const s = sun.shadow.camera; s.left = s.bottom = -34; s.right = s.top = 34; s.near = 1; s.far = 140; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; sun.shadow.intensity = 0.62; }
const skyU = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(390, 18, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU, vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 top, low; varying float h; void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(.0, .55, h)), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); sky.renderOrder = -5; sky.frustumCulled = false; scene.add(sky);

let track, world, race, racers, gifts, coins, peels, balls, shades, puffs; const dots = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3();
const many = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; scene.add(m); return m; };
function build() {
  let env = null; if (fine) { const g = new THREE.PMREMGenerator(renderer); env = g.fromScene(new RoomEnvironment(), 0.04).texture; g.dispose(); } makeMats(env);
  racers = CAST.map((c, i) => { const g = racer(i); scene.add(g); return g; });
  gifts = many(things.gift(), mats.soft, 12); coins = many(things.coin(), mats.gold, 28); peels = many(things.peel(), mats.soft, 14); balls = many(things.ball(), mats.soft, 8); for (const m of [gifts, coins, peels, balls]) m.castShadow = fine;
  shades = many(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mats.shade, 60); puffs = many(new THREE.IcosahedronGeometry(1, fine ? 1 : 0), new THREE.MeshBasicMaterial(), 110); puffs.setColorAt(0, new THREE.Color('#fff')); shoot();
}
function shoot() { // small pictures of Bhalu and Billi for the results
  const rt = 128, r2 = new THREE.WebGLRenderTarget(rt, rt), c = new THREE.PerspectiveCamera(26, 1, 0.1, 20), bg = new THREE.Scene(); r2.texture.colorSpace = THREE.SRGBColorSpace; const L = new THREE.DirectionalLight('#fff', 2.4); L.position.set(2, 3, 4); bg.add(L, new THREE.HemisphereLight('#fff', '#ccc', 1.4)); bg.background = new THREE.Color('#dcecff');
  for (const i of [2, 3]) { const g = racers[i]; bg.add(g); g.position.set(0, 0, 0); g.rotation.y = 0.25; c.position.set(0, 1.35, 3.1); c.lookAt(0, 1.2, 0); renderer.setRenderTarget(r2); renderer.clear(); renderer.render(bg, c); const px = new Uint8Array(rt * rt * 4); renderer.readRenderTargetPixels(r2, 0, 0, rt, rt, px); const k = document.createElement('canvas'); k.width = k.height = rt; const x = k.getContext('2d'), d = x.createImageData(rt, rt); for (let y = 0; y < rt; y++) d.data.set(px.subarray((rt - 1 - y) * rt * 4, (rt - y) * rt * 4), y * rt * 4); x.putImageData(d, 0, 0); CAST[i].pic = k.toDataURL(); scene.add(g); }
  renderer.setRenderTarget(null); r2.dispose();
}
const pause2 = () => new Promise((f) => { requestAnimationFrame(() => setTimeout(f, 20)); setTimeout(f, 250); }); // lets the screen show the notice first
async function place(i) { // builds the track unless it is there already
  if (track?.def === TRACKS[i]) return; $('load').hidden = false; await pause2(); if (world) { scene.remove(world); world.drop(); }
  track = new Track(TRACKS[i]); world = buildWorld(track); scene.add(world); const t = THEME[track.def.id]; skyU.top.value.set(t.sky[0]); skyU.low.value.set(t.sky[1]); scene.fog.color.set(t.fog); sun.color.set(t.sun); drawMap(); $('load').hidden = true;
}

// ---------- screens
let state = 'load', two = false, views = [], last = 0, acc = 0, mapT = 0, streak = 0, streakT = 0, flash = 0;
const SHEETS = ['menu', 'net', 'setup', 'pause', 'end'], padUsed = () => document.body.classList.contains('pad');
const first = (o) => { const l = [...o.querySelectorAll('button')].filter((b) => b.offsetParent && !b.disabled); return l.find((b) => b.classList.contains('go')) || l[0]; };
function go(s) { state = s; for (const k of SHEETS) $(k).hidden = k !== s; const on = s === 'race' || s === 'pause'; $('huds').hidden = !on; $('map').hidden = !on; $('stop').hidden = s !== 'race' || isTV; sharp.reset(); if (s !== 'race') for (const i of [0, 1]) sound.engine(i, 0, false); if (SHEETS.includes(s) && (isTV || padUsed() || !isMobile)) first($(s))?.focus(); else document.activeElement?.blur(); }
async function menu() { leave(); two = false; slots = []; await place(save.track); race = new Race(track, { drivers: [], level: 'medium', seed: (Math.random() * 1e6) | 0, laps: Infinity }); race.t = 0; views = []; setViews([]); go('menu'); }
function setup(n) { two = n; slots = []; $('who').hidden = two; $('join').hidden = !two; marks(); go('setup'); if (two) $('tracks').children[save.track].focus(); }
async function start() { if (net) { if (net.host && !net.busy) { const m = { track: save.track, level: save.level, who: save.who, seed: (Math.random() * 1e9) | 0, round: net.round + 1 }; link.say('start', m); begin(m); } return; } const n = two ? [0, 1] : [save.who]; sound.start(); if ($('start').disabled) return; $('setup').hidden = true; await place(save.track); race = new Race(track, { drivers: n, level: save.level, help: save.help, seed: (Math.random() * 1e9) | 0 }); dots.length = 0; acc = 0; setViews(n); for (const g of racers) g.mood('happy'); go('race'); hud(1, true); }
function setViews(who) {
  views = who.map((w, i) => { const k = race.karts[w], c = cams[i]; c.h = k.h; c.y = k.y; c.kick = 0; const d = document.createElement('div'); d.className = 'hud'; d.innerHTML = '<div class="place"><b></b><small></small><span class="lap"></span><span class="coins"><i></i><b></b></span></div><div class="say" role="status"></div><div class="keys"></div><button class="item" tabindex="-1" aria-label="Use gift"></button>' + (two ? `<div class="name">${CAST[w].name}</div>` : ''); const q = (s) => d.querySelector(s); return { k, cam: c, d, was: {}, sayT: 0, keyT: 7, back: 0, n: q('.place b'), th: q('.place small'), lap: q('.lap'), coins: q('.coins b'), say: q('.say'), item: q('.item'), keys: q('.keys'), use: false, steer: 0 }; });
  $('huds').className = two ? 'two' : ''; $('huds').replaceChildren(...views.map((v) => v.d)); $('map').className = two ? 'mid' : ''; layout();
  for (const v of views) { v.item.onpointerdown = (e) => { e.stopPropagation(); v.use = true; }; v.keys.textContent = two ? '' : isMobile ? 'Hold left or right to steer. Tap the circle to use a gift.' : isTV ? 'Stick: steer.  A or OK: gift.  B: brake.' : 'Arrow keys: steer.  Space or Enter: gift.  Down: brake.'; v.keys.classList.add('on'); }
}
function layout() { const n = Math.max(1, views.length), side = innerWidth > innerHeight; views.forEach((v, i) => { const w = side ? innerWidth / n : innerWidth, h = side ? innerHeight : innerHeight / n; v.box = [side ? i * w : 0, side ? 0 : i * h, w, h]; Object.assign(v.d.style, { left: v.box[0] + 'px', top: v.box[1] + 'px', width: w + 'px', height: h + 'px' }); }); }
addEventListener('resize', resize);
function pause() { if (state !== 'race') return; netMarks();  $('info').textContent = sharp.fps ? `Picture ${Math.round(sharp.ratio * Math.min(innerWidth, innerHeight))}p, ${Math.round(sharp.fps)} fps` : ''; go('pause'); }
const resume = () => { sound.start(); go('race'); };
const faceOf = (el, who, mood) => { if (who > 1) { el.style.backgroundImage = `url(${CAST[who].pic})`; el.style.backgroundSize = 'cover'; } else { el.style.backgroundImage = `url(${who ? facesB : facesA})`; el.style.backgroundPosition = `${MOODS.indexOf(mood) * 20}% 0`; } };
function finish() {
  const list = race.results(), mine = race.karts.filter((k) => k.player >= 0 && !k.net), top = list.find((k) => k.player >= 0 && !k.net), id = track.def.id; let rec = false;
  for (const k of mine) if (k.done && !(save.best[id] <= k.time)) { save.best[id] = k.time; rec = true; } keep();
  $('e-title').textContent = two ? `${CAST[top.who].name} wins!` : top.place === 1 ? 'You win!' : top.place === 2 ? 'So close!' : 'Good race!'; $('e-sub').textContent = rec ? `New best time on ${track.def.name}: ${clock(save.best[id])}` : top.place > 1 && !two ? 'Try again, you can do it!' : `Best on ${track.def.name}: ${clock(save.best[id])}`;
  $('e-list').replaceChildren(...list.map((k) => { const li = document.createElement('li'), f = document.createElement('i'); li.className = k.player >= 0 ? 'me' : ''; f.className = 'face'; faceOf(f, k.who, k.place === 1 ? 'excited' : k.place === 2 ? 'happy' : k.place === 3 ? 'wink' : 'sad'); li.innerHTML = `<span class="n">${k.place}</span><span>${CAST[k.who].name}</span><time>${k.done ? clock(k.time) : ''}</time>`; li.insertBefore(f, li.children[1]); return li; }));
  sound.play(top.place === 1 || two ? 'win' : 'end'); marks(); netMarks(); go('end');
}

// ---------- online: two devices, one race. Each one drives its own kart; the one that made the room also drives the rivals.
let link = null, net = null, typed = ''; // net: { host, round, at, busy }
const ERR = { none: 'No room with this code. Check the number.', full: 'Two players are already in this room.', version: 'Update the game on both devices first.', server: 'No internet, or the game server is busy.', blocked: 'Could not connect. Try again, or use the same Wi-Fi on both devices.' };
function leave() { link?.end(); link = net = null; $('with').hidden = true; }
function page(p, title, text) { $('net').dataset.page = p; all('#net [data-page]').forEach((e) => { e.hidden = e.dataset.page !== p; }); $('n-title').textContent = title; $('n-text').textContent = text; if (state !== 'net') go('net'); else if (isTV || padUsed() || !isMobile) first($('net'))?.focus(); }
const online = (text = 'Two TVs, phones or computers, one race.') => { leave(); page('pick', 'Play online', text); };
const show = () => all('#n-digits b').forEach((e, i) => { e.textContent = typed[i] || ''; });
function connect(job) { leave(); const l = (link = new Link({ open: () => link === l && opened(), lost: () => link === l && lost(), message: (m) => link === l && heard(m), state: (m) => link === l && race?.out && m[0] === net?.round && race.hear(m.slice(1)) })); job(l).catch((e) => { if (link === l) online(ERR[e.message] || ERR.server); }); return l; }
function makeRoom() { connect((l) => l.host((code) => { if (link === l) { $('n-code').textContent = code; $('n-text').textContent = 'On the other device: Appu Appi Kart, Online, Enter a code.'; } })).host1 = true; $('n-code').textContent = ''; page('room', 'Your room', 'Making a room…'); }
function enter() { typed = ''; show(); page('code', 'Enter the code', 'The other device shows four numbers.'); }
function digit(d) { if (state !== 'net' || $('net').dataset.page !== 'code') return false; sound.play('tap'); typed = d < 0 ? typed.slice(0, -1) : (typed + d).slice(0, 4); show(); if (typed.length === 4) { const c = typed; connect((l) => l.join(c)); page('note', 'Connecting…', `Room ${c}`); } return true; }
function opened() { net = { host: !!link.host1, round: 0, at: null, busy: false }; sound.play('gift'); if (net.host) { setup(false); $('with').hidden = false; } else page('note', 'Connected!', 'The other player is choosing the track.'); }
function lost() {
  link = net = null; $('with').hidden = true; netMarks('The other player left.');
  if ((state === 'race' || state === 'pause') && race?.out) { race.alone(); acc = 0; if (views[0]) tell(views[0], 'Friend left'); } else if (state === 'net' || state === 'setup') online('The other player left.');
}
function netMarks(text = '') { const guest = net && !net.host; $('p-title').textContent = net ? 'The race goes on!' : 'Paused'; $('pause').querySelector('.again').hidden = !!net; $('next').hidden = $('end').querySelector('.again').hidden = !!guest; $('e-net').textContent = guest ? 'The other player chooses the next race.' : text; $('e-net').hidden = !$('e-net').textContent; }
async function begin(m) { // both load the track; the race starts when both are ready
  if (!TRACKS[m.track] || (m.who !== 0 && m.who !== 1)) return; const n = net, l = link, who = [m.who, 1 - m.who]; Object.assign(n, { busy: true, round: m.round, at: null, sendT: 0, here: false, there: false }); l.patience = 20000;
  sound.start(); for (const k of SHEETS) $(k).hidden = true; state = 'wait'; await place(m.track); if (net !== n) { if (state === 'wait') online('The other player left.'); return; }
  const me = n.host ? 0 : 1; race = new Race(track, { drivers: who, level: m.level, help: save.help, seed: m.seed, remote: n.host ? [who[1]] : [who[0], 2, 3] }); dots.length = 0; acc = 0; setViews([who[me]]); for (const g of racers) g.mood('happy'); go('race'); hud(1, true); tell(views[0], 'Get ready!'); n.here = true; if (n.host) bothReady(); else l.say('ready', n.round);
}
function bothReady() { if (!net.here || !net.there) return; net.busy = false; link.patience = 7000; net.at = performance.now() + 400; link.say('go', net.at); }
function heard([type, a, ...more]) {
  if (type === 'start' && !net.host) begin(a); else if (type === 'ready' && net.host && a === net.round) { net.there = true; bothReady(); }
  else if (type === 'go' && !net.host && net.here) { net.busy = false; link.patience = 7000; net.at = a - link.off; } else if (type === 'e' && a === net.round && race?.out) race.told(more);
}
function pace(dt) { // online the race follows the clock, so that it runs equally on both devices
  if (net.at === null) { acc = 0; return; } const gap = (performance.now() - net.at) / 1000 - 3.6 - race.t; if (gap > 1.2 && race.t > 0) { race.t += gap; acc = 0; } else acc = clamp(gap, 0, 0.25);
  if ((net.sendT -= dt) <= 0 && race.t > 0) { net.sendT = 0.045; link.move([net.round, ...race.state()]); }
}

// Everything that shows a choice
function marks() {
  const tick = (id, v) => all(`#${id} [role=radio]`).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === String(v)))); tick('who', save.who); tick('tracks', save.track); tick('level', save.level); $('help').textContent = `Steering help: ${save.help ? 'on' : 'off'}`; $('with').textContent = `Connected! Your friend drives ${CAST[1 - save.who].name}.`; $('help').setAttribute('aria-checked', String(save.help));
  all('.mute').forEach((b) => { b.textContent = save.muted ? 'Sound off' : 'Sound on'; }); all('#tracks small').forEach((e, i) => { const t = save.best[TRACKS[i].id]; e.textContent = t ? `Best ${clock(t)}` : ''; });
  [...$('join').children].forEach((e, i) => { e.className = slots[i] !== undefined ? 'in' : ''; e.lastChild.textContent = slots[i] !== undefined ? 'Ready!' : slots.length === i ? (isTV ? 'Press A on your controller' : 'Press A, Enter or Space') : ''; }); $('start').disabled = two && slots.length < 2;
}
function drawTrack(c, T, size, w, col, edge) { let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < T.n; i++) { a = Math.min(a, T.x[i]); b = Math.max(b, T.x[i]); d = Math.min(d, T.z[i]); e = Math.max(e, T.z[i]); } const k = (size - w * 3) / Math.max(b - a, e - d), at = (x, z) => [size / 2 - (x - (a + b) / 2) * k, size / 2 - (z - (d + e) / 2) * k]; c.lineJoin = 'round'; for (const [q, s] of [[w * 1.7, edge], [w, col]]) { c.lineWidth = q; c.strokeStyle = s; c.beginPath(); for (let i = 0; i < T.n; i++) c.lineTo(...at(T.x[i], T.z[i])); c.closePath(); c.stroke(); } return at; }
let mapAt, mapBase; function drawMap() { mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = 150; mapAt = drawTrack(mapBase.getContext('2d'), track, 150, 8, '#ffffff', '#17264d'); const c = mapBase.getContext('2d'), [x, y] = mapAt(track.x[0], track.z[0]); c.fillStyle = '#ff4f9a'; c.fillRect(x - 3, y - 7, 6, 14); }
TRACKS.forEach((t, i) => { const b = document.createElement('button'), c = document.createElement('canvas'), h = THEME[t.id]; b.setAttribute('role', 'radio'); b.dataset.v = i; c.width = c.height = 160; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, h.ground[2]); g.addColorStop(1, h.ground[1]); x.fillStyle = g; x.fillRect(0, 0, 160, 160); drawTrack(x, new Track(t), 160, 13, h.road, h.kerb[0]); b.append(c, t.name, document.createElement('small')); $('tracks').append(b); });
for (const id of ['who', 'tracks', 'level']) all(`#${id} button`).forEach((b) => { b.onclick = () => { save[id === 'tracks' ? 'track' : id] = id === 'level' ? b.dataset.v : +b.dataset.v; keep(); marks(); sound.start(); sound.play('tap'); }; });
$('help').onclick = () => { save.help = !save.help; keep(); marks(); }; all('.mute').forEach((b) => { b.onclick = () => { save.muted = !save.muted; keep(); sound.start(); sound.mute(save.muted); marks(); }; });
$('one').onclick = () => { sound.start(); setup(false); }; $('two').onclick = () => { sound.start(); setup(true); }; $('online').onclick = () => { sound.start(); online(); }; $('online').hidden = !window.RTCPeerConnection; $('make').onclick = makeRoom; $('enter').onclick = enter; $('n-back').onclick = () => back(); $('start').onclick = start; $('resume').onclick = resume; $('stop').onclick = pause; all('.again').forEach((b) => { b.onclick = start; }); $('next').onclick = () => { save.track = (save.track + 1) % TRACKS.length; keep(); marks(); start(); }; all('.home').forEach((b) => { b.onclick = menu; }); all('.hub').forEach((b) => { b.hidden = !HUB; b.onclick = toHub; });
[1, 2, 3, 4, 5, 6, 7, 8, 9, 0, -1].forEach((d) => { const b = document.createElement('button'); b.textContent = d < 0 ? 'Delete' : d; if (d < 0) b.className = 'del'; b.onclick = () => digit(d); $('n-keys').append(b); });
all('.wave.appu').forEach((e) => { e.src = waveA; }); all('.wave.appi').forEach((e) => { e.src = waveB; }); $('menu').querySelector('.logo1').src = logoA; $('menu').querySelector('.logo2').src = logoB; for (const id of ['who', 'join']) all(`#${id} .face`).forEach((e, i) => faceOf(e, i, 'happy'));

// ---------- what happens in the race
const tell = (v, t, big) => { v.say.textContent = t; v.say.classList.toggle('big', !!big); v.sayT = big ? 0.9 : 1.5; };
const COLOR = {}; function burst(x, y, z, n, colors, speed = 5, size = 0.14, life = 0.7, go = null) { for (let i = 0; i < n && dots.length < 105; i++) { const c = colors[i % colors.length]; dots.push({ x, y, z, vx: (Math.random() - 0.5) * speed + (go ? Math.sin(go.go) * go.v * 0.8 : 0), vy: Math.random() * speed, vz: (Math.random() - 0.5) * speed + (go ? Math.cos(go.go) * go.v * 0.8 : 0), t: life, size, c: (COLOR[c] ||= new THREE.Color(c)) }); } }
const PARTY = ['#ff5a5f', '#ffc91f', '#3fb8ff', '#6fd35a', '#a66bff', '#ff7fc0'];
function events() {
  for (const e of race.events.splice(0)) {
    const v = e.k && views.find((q) => q.k === e.k), k = e.k; if (race.demo) continue;
    if (e.type === 'count') { for (const q of views) tell(q, e.n, true); sound.play('count'); } else if (e.type === 'go') { for (const q of views) tell(q, 'Go!', true); sound.play('go'); for (const g of racers) g.mood('excited'); }
    if (e.type === 'slip') { burst(k.x, k.y + 0.8, k.z, 12, ['#ffffff', '#ffe03a'], 7); racers[k.who].mood('surprised'); } if (e.type === 'gift') burst(k.x, k.y + 1, k.z, 9, PARTY, 7);
    if (!v) continue;
    if (e.type === 'coin') { streak = streakT > 0 ? streak + 1 : 0; streakT = 0.7; sound.play('coin', streak); burst(k.x, k.y + 0.9, k.z, 3, ['#ffc91f'], 4, 0.1); } else if (e.type === 'use') sound.play(e.item); else if (e.type === 'pad') sound.play('turbo'); else sound.play(e.type);
    if (e.type === 'slip') { tell(v, 'Oops!'); v.cam.kick = 1; pads.get(slots[k.player])?.rumble(0.8, 260); if (isMobile) navigator.vibrate?.(80); } if (e.type === 'saved') tell(v, 'Saved!'); if (e.type === 'wall') v.cam.kick = 0.5;
    if (e.type === 'lap') tell(v, e.lap === race.laps - 1 ? 'Last lap!' : `Lap ${e.lap + 1}`); if (e.type === 'finish') { tell(v, k.place === 1 ? 'You win!' : 'Finish!'); sound.play(k.place === 1 ? 'win' : 'end'); burst(k.x, k.y + 2, k.z, 50, PARTY, 13, 0.16, 1.8); }
  }
}
function hud(dt, now) {
  for (const v of views) { if (v.sayT > 0) { v.sayT -= dt; v.say.style.opacity = clamp(v.sayT * 4, 0, 1); } if (v.keyT > 0 && race.t > 0 && (v.keyT -= dt) <= 0) v.keys.classList.remove('on'); const wrong = !v.k.done && v.k.v > 3 && Math.abs(turn(v.k.h - track.h[v.k.i])) > 1.9; v.back = wrong ? v.back + dt : 0; if (v.back > 0.8) { tell(v, 'Turn around!'); v.back = -1; } }
  if ((mapT += dt) < 0.1 && !now) return; mapT = 0;
  for (const v of views) { const k = v.k, w = v.was, set = (el, q, t) => { if (w[q] !== t) { w[q] = t; el.textContent = t; } }; set(v.n, 'n', k.place); set(v.th, 'th', TH[k.place]); set(v.lap, 'lap', `Lap ${clamp(k.lap + 1, 1, race.laps)} of ${race.laps}`); set(v.coins, 'c', k.coins); if (w.item !== k.item) { w.item = k.item; v.item.textContent = k.item ? ICON[k.item] : ''; v.item.classList.toggle('on', !!k.item); } }
  const c = $('map').getContext('2d'); c.clearRect(0, 0, 150, 150); c.drawImage(mapBase, 0, 0); for (const k of [...race.karts].reverse()) { const [x, y] = mapAt(k.x, k.z), me = k.player >= 0; c.beginPath(); c.arc(x, y, me ? 9 : 6, 0, 7); c.fillStyle = CAST[k.who].color; c.fill(); c.lineWidth = me ? 3.5 : 2; c.strokeStyle = me ? '#17264d' : '#fff'; c.stroke(); }
}

// ---------- drawing
let time = 0;
function put(mesh, list, f) { let n = 0; for (const o of list) { if (n >= mesh.instanceMatrix.count) break; if (f(o)) mesh.setMatrixAt(n++, M.compose(P, Q, S)); } mesh.count = n; mesh.instanceMatrix.needsUpdate = true; }
function draw(dt) {
  time += dt; const shade = []; world.pad.material.map.offset.y = (-time * 1.6) % 1; world.clouds.rotation.y = time * 0.004;
  for (const k of race.karts) {
    const g = racers[k.who], a = track.at(k.s + 1), b = track.at(k.s - 1), slope = Math.atan2(a.y - b.y, 2) * Math.cos(turn(k.h - a.h)), hop = k.off ? Math.abs(Math.sin(k.prog * 1.7)) * 0.07 : Math.abs(Math.sin(k.prog * 0.9)) * 0.012;
    g.position.set(k.x, k.y + 0.07 + hop, k.z); g.rotation.set(-slope, k.h, 0, 'YXZ'); const f = Math.min(1, Math.abs(k.v) / 14);
    g.tip.rotation.z = lerp(g.tip.rotation.z, k.st * f * 0.09, Math.min(1, dt * 9)); g.tip.rotation.x = lerp(g.tip.rotation.x, k.boost ? -0.1 : k.braking ? 0.05 : 0, Math.min(1, dt * 7)); g.tip.rotation.y = k.spin ? (1.1 - k.spin) / 1.1 * Math.PI * 4 : 0; g.man.rotation.z = lerp(g.man.rotation.z, k.st * f * 0.16, Math.min(1, dt * 7)); g.head.rotation.y = lerp(g.head.rotation.y, -k.st * 0.35, Math.min(1, dt * 7));
    for (const w of g.wheels) { w.rotation.x += (k.v / w.r) * dt; if (w.steers) w.holder.rotation.y = -k.st * 0.42; } g.bubble.visible = k.shield > 0; g.bubble.scale.setScalar(1 + Math.sin(time * 6) * 0.03);
    if (!k.spin && !race.demo && race.t > 1.5) g.mood(k.done ? (k.place < 3 ? 'excited' : 'sad') : k.boost ? 'excited' : k.safe > 0 ? 'angry' : k.place === 1 ? 'wink' : k.place === 4 ? 'surprised' : 'happy');
    if (dt && k.boost && Math.random() < dt * 60) for (const s of [-0.24, 0.24]) { const c = Math.cos(k.h), q = Math.sin(k.h); burst(k.x - q * 1.1 + c * s, k.y + 0.5, k.z - c * 1.1 - q * s, 1, [Math.random() < 0.5 ? '#ffc91f' : '#ff6a1f'], 1.6, 0.17, 0.28, k); } else if (dt && (k.off || Math.abs(k.st) > 0.9) && k.v > 9 && Math.random() < dt * 24) burst(k.x - Math.sin(k.h) * 0.9, k.y + 0.12, k.z - Math.cos(k.h) * 0.9, 1, [k.off ? THEME[track.def.id].ground[1] : '#ffffff'], 2, 0.16, 0.4);
    shade.push([k.x, k.y + 0.085, k.z, k.h, 1.7, 2.5]);
  }
  put(gifts, race.gifts, (o) => { if (o.gone > 0) return false; P.set(o.x, o.y + 0.95 + Math.sin(time * 3 + o.lat) * 0.1, o.z); Q.setFromEuler(E.set(0, time * 1.6 + o.lat, 0)); S.setScalar(0.95); shade.push([o.x, o.y + 0.08, o.z, 0, 1.5, 1.5]); return true; });
  put(coins, race.coins, (o) => { if (o.gone > 0) return false; P.set(o.x, o.y + 0.72, o.z); Q.setFromEuler(E.set(0, time * 3 + o.s * 0.3, 0)); S.setScalar(1.05); shade.push([o.x, o.y + 0.08, o.z, 0, 0.9, 0.9]); return true; });
  put(peels, race.peels, (o) => { P.set(o.x, o.y + 0.06, o.z); Q.setFromEuler(E.set(0, o.s, 0)); S.setScalar(0.9); return true; }); put(balls, race.balls, (o) => { P.set(o.x, o.y + 0.6, o.z); Q.setFromEuler(E.set(o.age * 40, o.h, 0, 'YXZ')); S.setScalar(1); shade.push([o.x, o.y + 0.08, o.z, 0, 1.3, 1.3]); return true; }); E.order = 'XYZ';
  put(shades, shade, ([x, y, z, h, a, b]) => { P.set(x, y, z); Q.setFromEuler(E.set(0, h, 0)); S.set(a, 1, b); return true; });
  let n = 0; for (let i = dots.length - 1; i >= 0; i--) { const d = dots[i]; if ((d.t -= dt) <= 0) { dots.splice(i, 1); continue; } d.vy -= 9 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; puffs.setColorAt(n, d.c); puffs.setMatrixAt(n++, M.compose(P.set(d.x, d.y, d.z), Q.identity(), S.setScalar(d.size * Math.min(1, d.t * 4)))); } puffs.count = n; if (n) { puffs.instanceMatrix.needsUpdate = true; puffs.instanceColor.needsUpdate = true; }
  // cameras: behind each person's kart; in the menu one flies along with the leader
  if (fine) { const f = views.length ? views : [{ k: race.karts[0] }]; V.set(0, 0, 0); for (const v of f) V.add(P.set(v.k.x + Math.sin(v.k.h) * 13, v.k.y, v.k.z + Math.cos(v.k.h) * 13)); V.divideScalar(f.length); V.set(Math.round(V.x), V.y, Math.round(V.z)); sun.target.position.copy(V); renderer.shadowMap.needsUpdate = true; } else sun.target.position.set(0, 0, 0); sun.position.copy(sun.target.position).add(SUN); sun.target.updateMatrixWorld();
  renderer.setScissorTest(false); renderer.clear(); const shots = views.length ? views : [{ cam: cams[0], box: [0, 0, innerWidth, innerHeight] }]; renderer.setScissorTest(shots.length > 1);
  for (const v of shots) {
    const c = v.cam, [x, y, w, h] = v.box, tall = w / h < 0.8; let fov = tall ? 74 : w / h < 1.2 ? 66 : 58; c.aspect = w / h;
    if (v.k) { const k = v.k; c.h = turn(c.h + turn(k.go - c.h) * Math.min(1, dt * 5)); c.y = lerp(c.y, k.y, Math.min(1, dt * 8)); c.kick = Math.max(0, c.kick - dt * 2.4); const spin = k.done ? time * 0.5 : 0, a = c.h + spin, d = k.done ? 5 : tall ? 5.9 : 5.6, u = k.done ? 2 : tall ? 3.3 : 2.85; c.position.set(k.x - Math.sin(a) * d, c.y + u + Math.sin(time * 70) * c.kick * 0.14, k.z - Math.cos(a) * d); const e = k.done ? 0 : 4.5; c.lookAt(k.x + Math.sin(a) * e, c.y + (k.done ? 1 : 1.05), k.z + Math.cos(a) * e); fov += (k.boost ? 9 : 0) + clamp(k.v, 0, 22) * 0.25; } else { const k = race.karts[0], p = track.at(k.s - 15, 3); c.position.lerp(P.set(p.x, p.y + 6.5, p.z), c.set ? Math.min(1, dt * 2.5) : 1); c.set = true; c.lookAt(k.x, k.y + (tall ? 2.5 : 3.2), k.z); }
    if (v.k) cams[0].set = false; c.fov = c.now = lerp(c.now || fov, fov, Math.min(1, dt * 5 + (c.now ? 0 : 1))); c.updateProjectionMatrix(); sky.position.copy(c.position); for (const k of race.karts) racers[k.who].visible = k === v.k || (k.x - c.position.x) ** 2 + (k.z - c.position.z) ** 2 > 12; // nobody blocks the picture
    const Y = innerHeight - y - h; renderer.setViewport(x, Y, w, h); renderer.setScissor(x, Y, w, h); renderer.render(scene, c); renderer.shadowMap.needsUpdate = false;
  }
}
const STEP = 1 / 120;
function frame(dt) {
  if (state === 'load' || !race) return; const open = net && race.out && state === 'pause', live = state === 'race' || race.demo || open; // online the race goes on behind the pause screen
  if (live) { const inp = state === 'race' ? drive(dt) : []; if (net && race.out) pace(dt); else acc += dt; while (acc >= STEP) { acc -= STEP; race.step(STEP, inp); for (const i of inp) i.use = false; } if (race.out?.length) for (const m of race.out.splice(0)) link?.say('e', net.round, ...m); events(); streakT -= dt; }
  if (state === 'race') { hud(dt); views.forEach((v, i) => sound.engine(i, Math.abs(v.k.v), !v.k.done, v.k.boost)); } if ((state === 'race' || open) && race.over) finish();
  sound.music(state !== 'pause', state === 'race' && views.some((v) => v.k.lap === LAPS - 1 && !v.k.done) ? 1.15 : 1); draw(state === 'pause' && !open ? 0 : dt);
}
function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; input(); if (state === 'race') sharp.sample(raw); frame(Math.min(raw, 0.1)); }

// ---------- controllers, remotes, keys and touch. Every controller is a pad of its own; the two halves of the keyboard are pads too.
const pads = new Map(); let slots = []; // slots: which pad drives for each person when two play
const padOf = (id, index) => { let p = pads.get(id); if (!p) pads.set(id, (p = new Pad(typeof id === 'string' && id[0] === 'k' ? {} : shared.pad, shared.feel, index))); return p; };
const KEYS = { ArrowLeft: ['ka', 'b14'], ArrowRight: ['ka', 'b15'], ArrowUp: ['ka', 'b12'], ArrowDown: ['ka', 'b13'], Enter: ['ka', 'b0'], ShiftRight: ['ka', 'b0'], Slash: ['ka', 'b0'], KeyA: ['kb', 'b14'], KeyD: ['kb', 'b15'], KeyW: ['kb', 'b12'], KeyS: ['kb', 'b13'], Space: ['kb', 'b0'], KeyE: ['kb', 'b0'], KeyP: ['ka', 'b9'], Escape: ['ka', 'esc'] };
addEventListener('keydown', (e) => { const n = /^(?:Digit|Numpad)(\d)$/.exec(e.code); if (n ? digit(+n[1]) : e.code === 'Backspace' && digit(-1)) { e.preventDefault(); return; } const k = KEYS[e.code]; if (!k || e.ctrlKey || e.metaKey) return; e.preventDefault(); if (e.repeat) return; sound.start(); if (k[1] === 'esc') back(); else padOf(k[0]).feed(k[1], true); }); addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) padOf(k[0]).feed(k[1], false); });
const fingers = new Map(), view = $('view'); // a finger on the left half steers left, on the right half right; both together brake
view.addEventListener('pointerdown', (e) => { sound.start(); fingers.set(e.pointerId, e.clientX); }); view.addEventListener('pointermove', (e) => { if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e.clientX); }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => fingers.delete(e.pointerId));
function drive(dt) {
  const list = [...pads.entries()], out = [{}, {}]; views.forEach((v, i) => { const mine = two ? list.filter(([id]) => id === slots[i]) : list; let steer = 0, brake = false, use = v.use; v.use = false; for (const [, p] of mine) { if (Math.abs(p.steer) > Math.abs(steer)) steer = -p.steer; brake ||= p.brake; use ||= p.hit.jump; }
    if (!two && fingers.size) { let l = false, r = false; for (const x of fingers.values()) x < innerWidth / 2 ? (l = true) : (r = true); if (l && r) brake = true; else steer = l ? -1 : 1; } out[v.k.player] = { steer, brake, use }; }); return out;
}
function back() { if (state === 'net') { if (['room', 'code'].includes($('net').dataset.page)) online(); else menu(); } else if (state === 'race') pause(); else if (state === 'pause') resume(); else if (state === 'setup' || state === 'end') menu(); else if (state === 'menu' && HUB) toHub(); else return false; return true; }
function input() {
  if (location.hostname !== 'appassets.androidplatform.net') { let web = []; try { web = [...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected); } catch { /* blocked by the browser */ } for (const p of web) padOf('w' + p.index, p.index); }
  if ($('two').hidden && [...pads.keys()].filter((id) => id !== 'ka' && id !== 'kb').length > 1) $('two').hidden = false; // two controllers on a phone
  for (const [id, p] of [...pads]) {
    p.read(); const h = p.hit; if (p.used) document.body.classList.add('pad'); if (p.used && state === 'race' && two && !slots.includes(id)) { const i = slots.findIndex((q) => !pads.has(q)); if (i >= 0) slots[i] = id; } // a controller that came back takes its place again
    if (state === 'race') { if (h.pause) { pause(); return; } continue; } const o = SHEETS.includes(state) && $(state); if (!o || !$('load').hidden) continue;
    if (state === 'setup' && two && h.ok && !slots.includes(id) && slots.length < 2) { slots.push(id); sound.start(); sound.play('gift'); marks(); if (slots.length === 2) $('start').focus(); continue; }
    for (const d of ['left', 'right', 'up', 'down']) if (h[d]) moveFocus(o, d); if (h.ok) { const a = document.activeElement; sound.start(); if (o.contains(a)) a.click(); else first(o)?.focus(); return; } if (h.back && id[0] !== 'k') { back(); return; } if (h.pause && state === 'pause') { resume(); return; }
  }
}
window.mtbKey = (c, down, dev = 'n') => { padOf(dev).feed('k' + c, down); return true; }; window.mtbAxes = (...v) => padOf(v[8] ?? 'n').nativeAxes(v.slice(0, 8)); window.mtbBack = back;
const gone = (id) => { if (!pads.delete(id)) return; if (state === 'race' && (!two || slots.includes(id))) pause(); if (state === 'setup' && slots.includes(id)) { slots = slots.filter((q) => q !== id); marks(); } }; window.mtbGone = gone; window.mtbDisconnect = () => gone('n'); addEventListener('gamepaddisconnected', (e) => gone('w' + e.gamepad.index));
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.ctx?.suspend(); } else if (sound.ctx) sound.ctx.resume(); });
addEventListener('pagehide', leave); addEventListener('contextmenu', (e) => e.preventDefault());

(async () => { if (isMobile) $('two').hidden = true; await Promise.race([Promise.all(['600', '800'].map((w) => document.fonts.load(`${w} 40px "Baloo 2"`))), new Promise((f) => setTimeout(f, 1500))]); await pause2(); build(); resize(); marks(); await menu(); $('load').hidden = true; requestAnimationFrame((t) => { last = t; loop(t); }); })();
if (import.meta.env.DEV) window.__kart = { get race() { return race; }, get state() { return state; }, get net() { return net; }, get link() { return link; }, frame, start, finish, save, slots: () => slots, renderer, get track() { return track; } };
