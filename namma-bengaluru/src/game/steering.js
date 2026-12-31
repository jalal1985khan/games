// What the player's hands ask for, made smooth before it reaches the car. Pure, so it can be tested without a browser.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));

const CORNER = 15; // m/s: the speed the automatic accelerator settles at with the wheel fully turned
const SOFT = .35; // how hard it brakes; let go as soon as the tail begins to slide
export function drive(e, i, speed, dt, slide = 0) {
  dt = Math.min(.05, dt);
  // steering eases in and out: quick in town, calmer as speed rises
  const tg = clamp(i.st, -1, 1), was = e.sT || 0, back = tg === 0 || tg * was < 0;
  e.sT = damp(was, tg, back ? 11 : lerp(11, 5, clamp(speed / 55, 0, 1)), dt); e.sSt = damp(e.sSt || 0, e.sT, 20, dt);
  let th = i.th, br = i.br;
  // The automatic accelerator slows down for a corner as a driver would. A short nudge to change lanes does not count, nitro overrules it
  const a = Math.abs(e.sSt);
  e.turnT = a > .5 && !back ? Math.min(1, (e.turnT || 0) + dt) : Math.max(0, (e.turnT || 0) - dt * 4);
  if (e.autoGas && !br && !i.nos && !i.hb) {
    const k = clamp((e.turnT - .2) / .3, 0, 1) * clamp((a - .5) / .45, 0, 1), over = speed - CORNER;
    if (k > 0 && over > 0) { th *= 1 - k; br = k * clamp(over / 10, 0, SOFT) * clamp(1.6 - Math.abs(slide) * 12, 0, 1); }
    else if (k > 0) th = lerp(th, Math.min(th, .5), k);
  }
  return { ...i, th, br, st: e.sSt };
}
