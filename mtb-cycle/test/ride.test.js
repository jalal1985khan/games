import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, TRACKS, Track } from '../src/track.js';
import { Rider } from '../src/rider.js';

for (const def of TRACKS) for (const level of Object.keys(LEVELS)) {
  test(`${def.name} ${level}: autopilot can finish from every lane`, () => {
    const track = new Track(def, level);
    for (const lane of [-2, -0.7, 0, 0.7, 2]) {
      const r = new Rider(track, { lane });
      r.gear = lane === 0 ? 6 : 1; // also at top gear
      let t = 0, top = 0, air = 0;
      const crashes = [];
      while (r.d < track.length && t < 400) {
        r.step(1 / 120, r.autopilot());
        for (const e of r.events.splice(0)) {
          if (e.type === 'crash') crashes.push(`${e.why}@${r.d.toFixed(0)}`);
          if (e.type === 'land') air = Math.max(air, e.air);
        }
        t += 1 / 120; top = Math.max(top, r.v);
      }
      console.log(def.id, level, 'lane', lane, 'time', t.toFixed(1), 'top km/h', (top * 3.6).toFixed(0), 'max air', air.toFixed(2), crashes.join(' '));
      assert.ok(r.d >= track.length, 'did not finish');
      // At top gear the autopilot never brakes, so only finishing is required there
      if (r.gear === 1) assert.ok(crashes.length <= 2, 'too many crashes: ' + crashes);
    }
  });
  test(`${def.name} ${level}: a restart before a canyon still clears it`, () => {
    const track = new Track(def, level);
    for (const j of track.jumps.filter((q) => q.gap)) {
      const r = new Rider(track);
      r.place(j.d - 32, 0, 9);
      while (r.d < j.end + 5) {
        r.step(1 / 120, r.autopilot());
        assert.equal(r.events.find((e) => e.type === 'crash'), undefined, `fell at jump ${j.d}`);
      }
    }
  });
}

test('power-ups change the ride', () => {
  const track = new Track(TRACKS[0]), r = new Rider(track, { ai: false });
  assert.deepEqual([...new Set(track.pickups.map((p) => p.type))].sort(), ['energy', 'gear', 'nitro', 'tyre']);
  r.energy = 20; r.power('energy'); assert.equal(r.energy, 65);
  r.power('gear'); assert.equal(r.gear, 2); r.power('tyre'); assert.ok(r.tyre > 0); r.power('nitro'); assert.ok(r.boost > 0);
  r.crash('hit'); assert.equal(r.gear, 1);
});
