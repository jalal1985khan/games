// The player's brake only stops the car. Reverse needs a second press: let the brake go at (almost) standstill and press it again.
// Rivals and police are not concerned: they back out of a jam with one long press.
const NEAR = 4; // m/s: how slow the car must be when the brake is pressed
const GAP = .06; // s: how long the brake must have been free, so a trembling stick is no second press
const AGAIN = .8; // s: after a full stop, a press this soon counts at any speed: the automatic accelerator has already moved the car
export function wantsReverse(car, brake, dt, hold = false) {
  if (!brake) { car.brFree = (car.brFree ?? 1) + dt; car.revOk = false; return false; }
  const free = car.brFree ?? 1, v = Math.abs(car.vf);
  if (free >= GAP) { car.revOk = v < NEAR || (!!car.brStop && free < AGAIN); car.brStop = false; }
  car.brFree = 0;
  if (hold) car.revOk = car.brStop = false; else if (v < .8 && !car.revOk) car.brStop = true;
  return car.revOk;
}
