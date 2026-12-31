// What Adventure and Udaan share: the picture, the screens, one or two players on one screen, controllers, keys and touch.
import '@fontsource/baloo-2/600.css'; import '@fontsource/baloo-2/700.css'; import '@fontsource/baloo-2/800.css'; import './style.css'; import './play.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import facesA from './art/appu-faces.webp'; import facesB from './art/appi-faces.webp'; import waveA from './art/appu-wave.webp'; import waveB from './art/appi-wave.webp'; import logoA from './art/appu-logo.webp'; import logoB from './art/appi-logo.webp';
import { isMobile, isTV, Sharpness } from './device.js';
import { MOODS } from './cast.js';
import { fine, makeMats, mats } from './kit.js';
import { grade } from './grade.js';
import { moveFocus, Pad } from './pad.js';
import { Sound } from './sound.js';

export const $ = (id) => document.getElementById(id), all = (q) => [...document.querySelectorAll(q)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const PARTY = ['#ff5a5f', '#ffc91f', '#3fb8ff', '#6fd35a', '#a66bff', '#ff7fc0'], NAMES = ['Appu', 'Appi'];
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
export const sound = new Sound();
export const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();

// game: { id, title, picks: [{ name, paint(ctx, size) }], levels, touch: 'run' | 'fly', hint, build(), place(i), demo(), begin(drivers), step(dt, inputs), frame(dt, live), hud(), result(), note(best), music(live) }
export function play(game) {
  const save = { who: 0, pick: 0, level: 'easy', muted: false, best: {}, ...read(`${game.id}-save`) }, keep = () => { try { localStorage.setItem(`${game.id}-save`, JSON.stringify(save)); } catch { /* storage is off */ } };
  const HUB = new RegExp(`/${game.id}(/(index\\.html)?)?$`).test(location.pathname), toHub = () => { location.href = `../index.html${isTV ? '?tv' : ''}`; }, shared = read('mtb-save'); sound.muted = save.muted;
  document.body.insertAdjacentHTML('afterbegin', `<canvas id="view"></canvas><div id="huds" class="hud whole" hidden><div id="board"></div><div class="say" role="status"></div><div class="keys"></div>${isMobile ? (game.touch === 'quack' ? '' : game.touch === 'run' ? '<i class="tap l">◀</i><i class="tap r">▶</i><i class="tap j">▲</i>' : '<i class="knob" hidden><i></i></i>') : ''}</div>
<button id="stop" aria-label="Pause" hidden><i></i><i></i></button>
<main id="menu" class="sheet" hidden><img class="wave appu" alt="Appu waves"><img class="wave appi" alt="Appi waves"><div class="mid"><h1 aria-label="${game.solo ? '' : 'Appu Appi '}${game.title}"><img class="logo1" alt=""><img class="logo2" alt=""><span>${game.title}</span></h1><div class="go-row"><button class="go" id="one">1 player</button><button class="go pink" id="two">2 players</button></div><div class="row"><button class="mute"></button><button class="hub" hidden>All games</button></div></div></main>
<section id="setup" class="sheet" hidden><div class="card">
  <div id="who" role="radiogroup" aria-label="Player"><button role="radio" data-v="0"><i class="face"></i><b>Appu</b></button><button role="radio" data-v="1"><i class="face"></i><b>Appi</b></button></div>
  <div id="join" hidden><div><i class="face"></i><b>Appu</b><span></span></div><div><i class="face"></i><b>Appi</b><span></span></div></div>
  <div id="tracks" role="radiogroup" aria-label="Place" class="n${game.picks.length}"></div>
  ${game.levels ? '<div class="opts"><div id="level" class="pick" role="radiogroup" aria-label="Level"><button role="radio" data-v="easy">Easy</button><button role="radio" data-v="medium">Medium</button><button role="radio" data-v="hard">Hard</button></div></div>' : ''}
  ${game.extra || ''}
  <div class="row"><button class="home">Back</button><button id="start" class="go">Start!</button></div></div></section>
<section id="pause" class="sheet" hidden><div class="card small"><h2>Paused</h2><button id="resume" class="go">Resume</button><div class="row"><button class="again">Restart</button><button class="mute"></button><button class="home">Menu</button></div><button class="hub wide" hidden>All games</button><p id="info"></p></div></section>
<section id="end" class="sheet" hidden><div class="card small"><h2 id="e-title"></h2><div id="e-stars"></div><p id="e-sub"></p><ol id="e-list"></ol><button id="next" class="go">Next</button><div class="row"><button class="again">Again</button><button class="home">Menu</button></div><button class="hub wide" hidden>All games</button></div></section>`);

  // ---------- picture
  const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: isTV ? (save.lines ?? 2) >= 3 : !isMobile, powerPreference: 'high-performance' }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.3, 420);
  grade(renderer); if (fine) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; }
  const sharp = new Sharpness(isTV ? save.lines : save.sharp, (i) => { save[isTV ? 'lines' : 'sharp'] = i; keep(); resize(); });
  function resize() { renderer.setPixelRatio(sharp.ratio); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', resize);
  const sun = new THREE.DirectionalLight('#fff', 2.5), hemi = new THREE.HemisphereLight('#e6f4ff', '#b9a68c', fine ? 0.85 : 1.6); scene.add(sun, sun.target, hemi); scene.fog = new THREE.Fog('#fff', 110, 330);
  if (fine) { sun.castShadow = true; sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048); const s = sun.shadow.camera; s.left = s.bottom = -26; s.right = s.top = 26; s.near = 1; s.far = 140; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; sun.shadow.intensity = 0.6; }
  const skyU = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } }, sky = new THREE.Mesh(new THREE.SphereGeometry(390, 18, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU, vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 top, low; varying float h; void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(.0, .55, h)), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); sky.renderOrder = -5; sky.frustumCulled = false; scene.add(sky);
  const many = (geo, mat, n, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; m.castShadow = fine && cast; scene.add(m); return m; };
  const put = (mesh, list, f) => { let n = 0; for (const o of list) { if (n >= mesh.instanceMatrix.count) break; if (f(o)) mesh.setMatrixAt(n++, M.compose(P, Q, S)); } mesh.count = n; mesh.instanceMatrix.needsUpdate = true; };
  let puffs; const dots = [], COLOR = {}, burst = (x, y, z, n, colors, speed = 5, size = 0.14, life = 0.7) => { for (let i = 0; i < n && dots.length < 105; i++) { const c = colors[i % colors.length]; dots.push({ x, y, z, vx: (Math.random() - 0.5) * speed, vy: Math.random() * speed, vz: (Math.random() - 0.5) * speed, t: life, size, c: (COLOR[c] ||= new THREE.Color(c)) }); } };
  const drawDots = (dt) => { let n = 0; for (let i = dots.length - 1; i >= 0; i--) { const d = dots[i]; if ((d.t -= dt) <= 0) { dots.splice(i, 1); continue; } d.vy -= 9 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; puffs.setColorAt(n, d.c); puffs.setMatrixAt(n++, M.compose(P.set(d.x, d.y, d.z), Q.identity(), S.setScalar(d.size * Math.min(1, d.t * 4)))); } puffs.count = n; if (n) { puffs.instanceMatrix.needsUpdate = true; puffs.instanceColor.needsUpdate = true; } };
  const light = (x, y, z, from) => { sun.target.position.set(Math.round(x), y, Math.round(z)); sun.position.copy(sun.target.position).add(from); sun.target.updateMatrixWorld(); };
  const theme = (t) => { skyU.top.value.set(t.sky[0]); skyU.low.value.set(t.sky[1]); scene.fog.color.set(t.fog); sun.color.set(t.sun); };

  // ---------- screens
  let state = 'load', two = false, last = 0, acc = 0, drivers = [], inputs = [], sayT = 0, keyT = 0, hudT = 0; const SHEETS = ['menu', 'setup', 'pause', 'end'], say = $('huds').querySelector('.say'), keys = $('huds').querySelector('.keys');
  const tell = (t, big, d) => { say.textContent = t; say.classList.toggle('big', !!big); say.classList.toggle('long', t.length > 18); sayT = d || (big ? 0.9 : 1.5); say.style.opacity = 1; };
  function go(s) { state = s; for (const k of SHEETS) $(k).hidden = k !== s; $('huds').hidden = s !== 'race' && s !== 'pause'; $('stop').hidden = s !== 'race' || isTV; sharp.reset(); fingers.clear(); for (const i of [0, 1]) sound.engine(i, 0, false); if (SHEETS.includes(s) && (isTV || document.body.classList.contains('pad') || !isMobile)) ($(s).querySelector('.go:not(:disabled)') || $(s).querySelector('button')).focus(); else document.activeElement?.blur(); }
  const pause2 = () => new Promise((f) => { requestAnimationFrame(() => setTimeout(f, 20)); setTimeout(f, 250); });
  let here = -1; async function place(i) { if (here === i) return; $('load').hidden = false; await pause2(); game.place(i); here = i; $('load').hidden = true; }
  async function menu() { game.leave?.(); two = false; slots = []; drivers = []; dots.length = 0; await place(save.pick); game.demo(); go('menu'); }
  function setup(n) { two = n; slots = []; $('who').hidden = two; $('join').hidden = !two; marks(); go('setup'); game.ready?.(); if (two) $('tracks').children[save.pick].focus(); }
  async function start() { sound.start(); if ($('start').disabled) return; await game.prepare?.(); for (const k of SHEETS) $(k).hidden = true; await place(save.pick); drivers = two ? [0, 1] : [save.who]; inputs = drivers.map(() => ({ x: 0, y: 0, jump: false, hold: false })); dots.length = 0; acc = 0; sayT = 0; say.style.opacity = 0; game.begin(drivers); keys.textContent = isMobile ? game.hint[0] : isTV ? game.hint[1] : two ? game.hint[3] : game.hint[2]; keys.classList.add('on'); keyT = 7; go('race'); game.hud(); }
  function pause() { if (state !== 'race') return; $('info').textContent = sharp.fps ? `Picture ${Math.round(sharp.ratio * Math.min(innerWidth, innerHeight))}p, ${Math.round(sharp.fps)} fps` : ''; go('pause'); } const resume = async () => { sound.start(); await game.prepare?.(); go('race'); };
  const faceOf = (el, who, mood) => { el.style.backgroundImage = `url(${who ? facesB : facesA})`; el.style.backgroundPosition = `${MOODS.indexOf(mood) * 20}% 0`; };
  function finish() { // result: { title, sub, stars, score, rows: [[who, mood, text]] }
    const r = game.result(), id = game.key(save), old = save.best[id] || 0; if (r.score > old) { save.best[id] = r.score; keep(); } $('e-title').textContent = r.title; $('e-sub').textContent = r.sub; $('e-stars').innerHTML = [0, 1, 2].map((i) => `<i class="${i < r.stars ? 'on' : ''}">★</i>`).join('');
    $('e-list').replaceChildren(...r.rows.map(([who, mood, text]) => { const li = document.createElement('li'), f = document.createElement('i'), t = document.createElement('time'); f.className = 'face'; faceOf(f, who, mood); t.textContent = text; li.append(f, NAMES[who], t); return li; })); $('next').textContent = game.next; sound.play(r.stars > 1 ? 'win' : 'end'); marks(); go('end');
  }
  function marks() {
    const tick = (id, v) => all(`#${id} [role=radio]`).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === String(v)))); tick('who', save.who); tick('tracks', save.pick); tick('level', save.level); all('.mute').forEach((b) => { b.textContent = save.muted ? 'Sound off' : 'Sound on'; });
    all('#tracks small').forEach((e, i) => { const b = save.best[game.key({ ...save, pick: i })]; e.textContent = b ? game.note(b) : ''; });
    [...$('join').children].forEach((e, i) => { e.className = slots[i] !== undefined ? 'in' : ''; e.lastChild.textContent = slots[i] !== undefined ? 'Ready!' : slots.length === i ? (isTV ? 'Press A on your controller' : 'Press A, Enter or Space') : ''; }); $('start').disabled = two && slots.length < 2;
  }
  game.picks.forEach((t, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); b.setAttribute('role', 'radio'); b.dataset.v = i; c.width = c.height = 160; t.paint(c.getContext('2d'), 160); b.append(c, t.name, document.createElement('small')); $('tracks').append(b); });
  for (const id of ['who', 'tracks', 'level']) all(`#${id} button`).forEach((b) => { b.onclick = () => { save[id === 'tracks' ? 'pick' : id] = id === 'level' ? b.dataset.v : +b.dataset.v; keep(); marks(); sound.start(); sound.play('tap'); }; });
  all('.mute').forEach((b) => { b.onclick = () => { save.muted = !save.muted; keep(); sound.start(); sound.mute(save.muted); marks(); }; }); $('one').onclick = () => { sound.start(); setup(false); }; $('two').onclick = () => { sound.start(); setup(true); }; $('start').onclick = start; $('resume').onclick = resume; $('stop').onclick = pause; all('.again').forEach((b) => { b.onclick = start; }); $('next').onclick = () => { save.pick = (save.pick + 1) % game.picks.length; keep(); marks(); start(); }; all('.home').forEach((b) => { b.onclick = menu; }); all('.hub').forEach((b) => { b.hidden = !HUB; b.onclick = toHub; });
  all('.wave.appu').forEach((e) => { e.src = waveA; }); all('.wave.appi').forEach((e) => { e.src = waveB; }); $('menu').querySelector('.logo1').src = logoA; $('menu').querySelector('.logo2').src = logoB; for (const id of ['who', 'join']) all(`#${id} .face`).forEach((e, i) => faceOf(e, i, 'happy'));

  // ---------- controllers, remotes, keys and touch
  const pads = new Map(); let slots = []; const padOf = (id, index) => { let p = pads.get(id); if (!p) pads.set(id, (p = new Pad(typeof id === 'string' && id[0] === 'k' ? {} : shared.pad, shared.feel, index))); return p; };
  const KEYS = { ArrowLeft: ['ka', 'b14'], ArrowRight: ['ka', 'b15'], ArrowUp: ['ka', 'b12'], ArrowDown: ['ka', 'b13'], Enter: ['ka', 'b0'], ShiftRight: ['ka', 'b0'], Slash: ['ka', 'b0'], KeyA: ['kb', 'b14'], KeyD: ['kb', 'b15'], KeyW: ['kb', 'b12'], KeyS: ['kb', 'b13'], Space: ['kb', 'b0'], KeyE: ['kb', 'b0'], KeyP: ['ka', 'b9'], Escape: ['ka', 'esc'] };
  addEventListener('keydown', (e) => { const k = KEYS[e.code]; if (!k || e.ctrlKey || e.metaKey) return; e.preventDefault(); if (e.repeat) return; sound.start(); if (k[1] === 'esc') back(); else padOf(k[0]).feed(k[1], true); }); addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) padOf(k[0]).feed(k[1], false); });
  const fingers = new Map(), view = $('view'); let tapped = false; const right = $('huds').querySelector('.tap.r'), knob = $('huds').querySelector('.knob');
  view.addEventListener('pointerdown', (e) => { sound.start(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); if (game.touch === 'quack' || e.clientX > innerWidth / 2) tapped = true; }); view.addEventListener('pointermove', (e) => { const f = fingers.get(e.pointerId); if (f) { f.x = e.clientX; f.y = e.clientY; } }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => fingers.delete(e.pointerId));
  const UP = ['b12', 'k19', 'hy-'], DOWN = ['b13', 'k20', 'hy+'], tilt = (p) => { const v = -(p.axes.y || 0), s = Math.abs(v) < 0.2 ? 0 : v; return UP.some((i) => p.held.has(i)) ? 1 : DOWN.some((i) => p.held.has(i)) ? -1 : s; };
  function drive() { // adds up what every hand does; a tap stays until a step has seen it
    const list = [...pads.entries()]; drivers.forEach((_, i) => { const o = inputs[i]; o.x = o.y = 0; o.hold = false; for (const [, p] of two ? list.filter(([id]) => id === slots[i]) : list) { if (Math.abs(p.steer) > Math.abs(o.x)) o.x = -p.steer; const y = tilt(p), up = game.touch !== 'fly' && UP.some((q) => p.held.has(q)); if (Math.abs(y) > Math.abs(o.y)) o.y = y; if (p.hit.jump || (up && !p.wasUp)) o.jump = true; p.wasUp = up; o.hold ||= up || p.ids('jump').some((q) => p.held.has(q)); } });
    if (two) { tapped = false; return; } const o = inputs[0];
    if (game.touch === 'quack') { if (tapped) o.jump = true; tapped = false; if (fingers.size) o.hold = true; return; }
    if (game.touch === 'run') { if (tapped) o.jump = true; tapped = false; const mid = right ? right.getBoundingClientRect().left - 5 : innerWidth / 4; for (const f of fingers.values()) if (f.x0 > innerWidth / 2) o.hold = true; else o.x = f.x < mid ? -1 : 1; } else { const f = [...fingers.values()][0]; if (f) { const R = 58, dx = f.x - f.x0, dy = f.y - f.y0, d = Math.hypot(dx, dy); if (d > R) { f.x0 += dx * (1 - R / d); f.y0 += dy * (1 - R / d); } o.x = clamp((f.x - f.x0) / R * 1.15, -1, 1); o.y = clamp(-(f.y - f.y0) / R * 1.15, -1, 1); } if (knob) { knob.hidden = !f; if (f) { knob.style.transform = `translate(${f.x0 - 70}px, ${f.y0 - 70}px)`; knob.firstChild.style.transform = `translate(${f.x - f.x0}px, ${f.y - f.y0}px)`; } } }
  }
  function back() { if (state === 'race') pause(); else if (state === 'pause') resume(); else if (state === 'setup' || state === 'end') menu(); else if (state === 'menu' && HUB) toHub(); else return false; return true; }
  function input() {
    if (location.hostname !== 'appassets.androidplatform.net') { let web = []; try { web = [...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected); } catch { /* blocked by the browser */ } for (const p of web) padOf('w' + p.index, p.index); }
    if (!game.solo && $('two').hidden && [...pads.keys()].filter((id) => id !== 'ka' && id !== 'kb').length > 1) $('two').hidden = false;
    for (const [id, p] of [...pads]) {
      p.read(); const h = p.hit; if (p.used) document.body.classList.add('pad'); if (p.used && state === 'race' && two && !slots.includes(id)) { const i = slots.findIndex((q) => !pads.has(q)); if (i >= 0) slots[i] = id; }
      if (state === 'race') { if (h.pause) { pause(); return; } continue; } const o = SHEETS.includes(state) && $(state); if (!o || o.hidden || !$('load').hidden) continue;
      if (state === 'setup' && two && h.ok && !slots.includes(id) && slots.length < 2) { slots.push(id); sound.start(); sound.play('gift'); marks(); if (slots.length === 2) $('start').focus(); continue; }
      for (const d of ['left', 'right', 'up', 'down']) if (h[d]) moveFocus(o, d); if (h.ok) { const a = document.activeElement; sound.start(); if (o.contains(a)) a.click(); else o.querySelector('.go').focus(); return; } if (h.back && id[0] !== 'k') { back(); return; } if (h.pause && state === 'pause') { resume(); return; }
    }
  }
  window.mtbKey = (c, down, dev = 'n') => { padOf(dev).feed('k' + c, down); return true; }; window.mtbAxes = (...v) => padOf(v[8] ?? 'n').nativeAxes(v.slice(0, 8)); window.mtbBack = back;
  const gone = (id) => { if (!pads.delete(id)) return; if (state === 'race' && (!two || slots.includes(id))) pause(); if (state === 'setup' && slots.includes(id)) { slots = slots.filter((q) => q !== id); marks(); } }; window.mtbGone = gone; window.mtbDisconnect = () => gone('n'); addEventListener('gamepaddisconnected', (e) => gone('w' + e.gamepad.index));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { game.leave?.(); pause(); sound.ctx?.suspend(); } else if (sound.ctx) sound.ctx.resume(); }); addEventListener('contextmenu', (e) => e.preventDefault());
  const rumble = (i, k, ms) => { for (const [id, p] of pads) if (!two || id === slots[i]) p.rumble(k, ms); if (isMobile && !two) navigator.vibrate?.(ms / 3); };

  const STEP = 1 / 120;
  function frame(dt) {
    if (state === 'load' || here < 0) return; const live = state === 'race';
    if (live) drive(); if (state !== 'pause') { acc += dt; let n = 0; while (acc >= STEP) { acc -= STEP; n++; game.step(STEP, live ? inputs : []); for (const i of inputs) i.jump = false; } if (n) game.events(live); }
    if (live) { if (sayT > 0 && (sayT -= dt) < 0.25) say.style.opacity = Math.max(0, sayT * 4); if (keyT > 0 && (keyT -= dt) <= 0) keys.classList.remove('on'); if ((hudT += dt) > 0.1) { hudT = 0; game.hud(); } if (game.over()) finish(); }
    sound.music(state !== 'pause' && !game.quiet?.(), 1); game.draw(state === 'pause' ? 0 : dt, live || state === 'pause'); drawDots(state === 'pause' ? 0 : dt); sky.position.copy(cam.position); renderer.render(scene, cam);
  }
  function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; input(); if (state === 'race') sharp.sample(raw); frame(Math.min(raw, 0.1)); }
  const kit = { scene, cam, many, put, burst, light, theme, tell, rumble, hemi, sun, save };
  (async () => {
    if (isMobile || game.solo) $('two').hidden = true; if (game.solo) $('one').textContent = 'Play'; await Promise.race([Promise.all(['600', '800'].map((w) => document.fonts.load(`${w} 40px "Baloo 2"`))), new Promise((f) => setTimeout(f, 1500))]); await pause2(); let env = null; if (fine) { const g = new THREE.PMREMGenerator(renderer); env = g.fromScene(new RoomEnvironment(), 0.04).texture; g.dispose(); } makeMats(env);
    puffs = many(new THREE.IcosahedronGeometry(1, fine ? 1 : 0), new THREE.MeshBasicMaterial(), 110, false); puffs.setColorAt(0, new THREE.Color('#fff')); game.build(kit); resize(); marks(); await menu(); $('load').hidden = true; requestAnimationFrame((t) => { last = t; loop(t); });
  })();
  if (import.meta.env.DEV) window.__play = { frame, start, menu, save, renderer, game, slots: () => slots, get state() { return state; } };
}
