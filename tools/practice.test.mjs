// Exercise the same 120 Hz controller used in the browser, with no rendering.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Practice } from '../src/sim/practice.js';
import { DT } from '../src/sim/sim.js';
import { ceilingAt } from '../src/sim/hall.js';
import { CM, FIELDS, GROUPS, RIDES, Tuning } from '../src/sim/tuning.js';
import { Cam } from '../src/render/camera.js';
import { Input } from '../src/input.js';

const run = (s, n, input = {}) => {
  for (let i = 0; i < n; i++) s.step(DT, input);
};
const close = (a, b, eps = 1e-7) => assert.ok(Math.abs(a - b) < eps, a + ' ≠ ' + b);
const events = (s, type) => s.events.filter(e => e.type === type);

test('all controls can be found in the panel and stored losslessly', () => {
  assert.deepEqual(new Set(Object.values(GROUPS).flat()), new Set(Object.keys(FIELDS)));
  const t = new Tuning();
  assert.equal(t.dirty, false);
  t.change('motion', 2);
  t.change('body', .635);
  t.change('steps', .482);
  t.change('speed', 460);
  t.scope('speed', true);
  t.change('speed', 288);
  assert.equal(t.values.speed, 288);
  assert.equal(t.dirty, true);
  t.select(3);
  assert.equal(t.values.speed, 460);
  assert.equal(t.values.limit, RIDES[3].tip);
  t.scope('limit', true);
  t.scope('limit', false);
  assert.equal(t.changed('limit'), false, 'an untouched scope toggle preserves ride defaults');
  t.select(0);
  const loaded = new Tuning(JSON.parse(t.serialize()));
  assert.deepEqual(loaded.values, t.values);
  assert.equal(loaded.dirty, false);
  loaded.reset('body');
  loaded.change('body', .635);
  assert.equal(loaded.dirty, false);
  loaded.reset('speed');
  assert.equal(loaded.values.speed, 460, 'resetting a local value inherits the shared setting');
  loaded.reset('speed');
  assert.equal(loaded.values.speed, FIELDS.speed.value);
  loaded.reset();
  assert.deepEqual(loaded.values, new Tuning().values);
});

test('invalid saved data cannot push the simulation out of range', () => {
  const t = new Tuning({
    all: { bad: 123, motion: 11, speed: Infinity, gravity: -4, tipping: 'true' },
    local: [{ speed: 999999, jump: NaN, steps: .4 }],
  }, -4);
  assert.equal(t.ride, 0);
  assert.equal(t.values.speed, FIELDS.speed.max);
  assert.equal(t.values.gravity, FIELDS.gravity.min);
  for (const k of ['motion', 'jump', 'tipping', 'steps']) assert.equal(t.values[k], FIELDS[k].value);
  assert.equal(t.values.bad, undefined);
  t.select(1);
  assert.equal(t.values.speed, FIELDS.speed.value);
});

test('charge, release and landing distinguish taps from the 102 cm full jump', () => {
  const s = new Practice();
  for (const [held, height] of [[1,20], [36,50], [77,102], [230,102]]) {
    s.reset();
    run(s, held, { jump: true });
    assert.equal(s.pl.grounded, true);
    assert.equal(events(s, 'jump').length, 0);
    if (held >= 77) assert.equal(s.telemetry().charge, 100);
    run(s, 1);
    assert.equal(s.pl.grounded, false);
    assert.equal(events(s, 'jump').length, 1);
    run(s, 170);
    assert.equal(events(s, 'land').length, 1);
    assert.equal(s.telemetry().height, 0);
    assert.equal(s.telemetry().jump, height);
    assert.equal(s.telemetry().charge, 0);
  }
});

test('changing a ride adjusts the contact height without adding jump distance', () => {
  const s = new Practice();
  for (const [i, r] of RIDES.entries()) {
    s.select(i);
    close(s.pl.p.y, r.r);
    close(s.half, r.half);
    run(s, 10);
    assert.ok(s.pl.grounded);
  }
  run(s, 85, { jump: true });
  run(s, 32);
  const height = s.telemetry().height, speed = s.pl.v.y;
  s.select(0);
  assert.equal(s.telemetry().height, height);
  assert.equal(s.pl.v.y, speed);
  run(s, 150);
  assert.equal(s.telemetry().jump, 102);
  close(s.pl.p.y, RIDES[0].r);
});

test('low gravity and full jump boost produce a ceiling knock and a clean landing', () => {
  const s = new Practice();
  s.tuning.change('gravity', .35);
  s.tuning.change('jump', 2.2);
  run(s, 90, { jump: true });
  for (let i = 0; i < 330; i++) {
    run(s, 1);
    const p = s.pl.p;
    assert.ok(p.y + s.radius + 1.45 <= ceilingAt(p.x, p.z));
  }
  assert.equal(events(s, 'bonk').length, 1);
  assert.equal(events(s, 'land').length, 1);
  assert.ok(s.telemetry().jump > 102);
  assert.equal(s.pl.grounded, true);
});

test('single feet carve opposite arcs, both feet run straight, WASD follows the camera', () => {
  const s = new Practice();
  const go = (input, angle = 0) => {
    s.reset(); s.lookYaw = angle;
    run(s, 40, input);
    return s.pl.p.clone();
  };
  const l = go({ left: true }), r = go({ right: true });
  close(l.x, -r.x);
  assert.ok(r.x > .1);
  close(l.z, r.z);
  assert.deepEqual(go({ left: true, right: true }), go({ throttle: 1 }));
  assert.deepEqual(go({ steer: 1 }), go({ throttle: 1 }, Math.PI / 2));
  run(s, 80, { throttle: 1 });
  assert.ok(s.pl.f.x > .99);
});

test('turning a fast cap tips it onto its face and recovers, unless falling is disabled', () => {
  const s = new Practice();
  const turn = () => {
    run(s, 136, { throttle: 1 });
    run(s, 74, { steer: 1 });
  };
  turn();
  assert.equal(events(s, 'tip').length, 1);
  run(s, 76);
  assert.equal(events(s, 'flat').length, 1);
  assert.ok(s.telemetry().tilt >= 85);
  run(s, 260);
  assert.equal(events(s, 'remount').length, 1);
  assert.equal(s.pl.tip, null);
  assert.ok(s.telemetry().tilt < 5);
  s.reset();
  s.tuning.change('tipping', false);
  turn();
  assert.equal(s.bails, 0);
  assert.ok(s.telemetry().tilt <= s.ride.tip);
});

test('a hard camera reversal maintains the orbit radius and a pillar raises the view', () => {
  const s = new Practice(), cam = new Cam();
  cam.update(DT, s.pl, s, 'play');
  const distance = cam.pos.distanceTo(s.pl.p);
  cam.drag(Math.PI / .0065, 0);
  for (let i = 0; i < 100; i++) {
    cam.update(DT, s.pl, s, 'play');
    assert.ok(cam.pos.distanceTo(s.pl.p) > distance * .95);
  }
  assert.ok(cam.f.z > .99);
  cam.oy = 0;
  s.pl.p.set(11, s.radius, 31.1);
  cam.snap = true;
  cam.update(DT, s.pl, s, 'play');
  assert.ok(cam.pos.y > 3 && cam.pos.z < 32, 'the column stays behind the camera');
});

test('default framing holds the complete jumper above the phone tuning sheet', () => {
  const s = new Practice();
  for (const [aspect, lower] of [[16/9,0], [.5,.64]]) for (let i = 0; i < RIDES.length; i++) {
    s.select(i); s.reset();
    const cam = new Cam();
    cam.c.aspect = aspect;
    cam.lowerInset = lower;
    for (let j = 0; j < 250; j++) {
      s.step(DT, { jump: j <= 80 });
      cam.update(DT,s.pl,s,'play');
      const project = h => (1 - s.pl.p.clone().addScaledVector(s.pl.u,h).project(cam.c).y) / 2;
      assert.ok(project(s.radius + 1.6) > .01, 'ears stay below the top edge');
      assert.ok(project(-s.radius) < 1 - lower, 'tread stays in frame');
    }
  }
});

test('gamepad orbit uses elapsed time, shoulder buttons drive the two feet', () => {
  const drive = fps => {
    let orbit = 0;
    const input = { s: {}, pad: {}, hit: new Set(), free: true, onDrag: dx => { orbit += dx; } };
    const buttons = [];
    buttons[4] = buttons[5] = { pressed: true };
    for (let i = 0; i < fps; i++) Input.prototype.gamepad.call(input, {axes: [0,0,.65,0],buttons}, 1/fps);
    assert.ok(input.s.left && input.s.right);
    return orbit;
  };
  close(drive(30),drive(144));
});

test('the arches have two continuous routes, above and below', () => {
  const s = new Practice();
  for (let i = 0; i < RIDES.length; i++) {
    s.select(i);
    s.reset();
    s.pl.p.set(-60, s.radius, 72);
    s.lookYaw = Math.PI / 2;
    s.pl.f.set(1,0,0);
    let high = 0;
    for (let n = 0; n < 600 && s.pl.p.x < -32; n++) {
      s.step(DT, { throttle: 1 });
      high = Math.max(high, s.pl.p.y - s.radius);
    }
    assert.ok(s.pl.p.x >= -32);
    assert.ok(high > 6.8 && high < 7);
    const passage = s.level.stations.findIndex(point => point.name === 'Emerald arches');
    playStation(s, passage);
    close(s.pl.p.y, s.radius);
  }
});

test('the raised piano keys play their matching sharps once per landing', () => {
  const s = new Practice(), keys = s.level.pieces.filter(a => a.type === 'blackKey');
  assert.equal(keys.length, 8);
  for (const key of keys) {
    s.teleport(4);
    s.pl.p.copy(key.c.c).y += 1.5;
    s.pl.grounded = false;
    run(s,45);
    const notes = events(s,'note');
    assert.equal(notes.length,1);
    assert.equal(notes[0].sharp,true);
    assert.equal(notes[0].i,key.i);
    assert.equal(s.pl.key,key.i + 12);
  }
});

test('revisiting the dominoes resets the hinges without losing any bells', () => {
  const s = new Practice();
  const station = s.level.stations.findIndex(a => a.dominoes);
  playStation(s,station);
  s.teleport(station);
  assert.ok(s.rung.has(station-1));
  assert.equal(s.knocked,0);
  assert.ok(s.level.doors.every(d => d.on && !d.face.on && d.angle === 0));
});

test('breaking the rack transfers momentum and returning to the lane resets every marble', () => {
  const s = new Practice();
  const index = s.level.stations.findIndex(point => point.rack);
  playStation(s,index);
  assert.ok(events(s,'marble').length > 0);
  const { marbles } = s.level;
  assert.ok(marbles.every(m => m.p.distanceTo(m.home) > .9));
  for (const m of marbles) {
    assert.ok(m.p.y >= m.r - .001);
    close(m.q.length(), 1);
  }
  s.teleport(index);
  for (const m of marbles) {
    assert.deepEqual(m.p,m.home);
    assert.equal(m.v.length(),0);
    assert.equal(m.moving,false);
  }
  assert.ok(s.rung.has(index - 1));
});

test('tuning affects propulsion, airborne steering, rotation and foot cadence', () => {
  const s = new Practice();
  run(s, 112, { throttle: 1 });
  const base = s.pl.speed, phase = s.pl.stepPhase, spin = s.pl.spin;
  assert.equal(s.telemetry().speed, Math.round(base * CM));
  s.reset();
  s.tuning.change('steps', .5);
  run(s, 112, { throttle: 1 });
  close(s.pl.speed, base);
  close(s.pl.stepPhase, phase / 2);
  close(s.pl.spin, spin);
  s.reset();
  s.tuning.change('force', .25);
  run(s, 112, { throttle: 1 });
  assert.ok(s.pl.speed < base * .6);
  s.reset();
  s.tuning.change('air', 0);
  s.tuning.change('side', 0);
  s.tuning.change('airTurn', 0);
  run(s, 90, { jump: true });
  run(s, 50, { steer: 1 });
  close(s.pl.p.x, 0);
  close(s.pl.p.z, 37);
  s.tuning.reset();
  run(s, 40, { steer: 1 });
  assert.ok(s.pl.p.x > .3);
});

// These routes supply normal axes and jump presses after using the station menu.
// They never move the wheel or edit the contacts during a run.
function playStation(s, index) {
  s.teleport(index);
  let turning = false, hold = 0;
  const name = s.level.stations[index].name;
  for (let k = 0; k < 12 / DT && !s.rung.has(index - 1); k++) {
    const p = s.pl, { x, z } = p.p;
    let input = { throttle: 1 };
    if (name === 'Ribbon spiral') {
      turning ||= z <= .3;
      const angle = turning ? Math.atan2(z, x + 22) - .18 - .36 * (Math.hypot(x + 22, z) - 7) : 0;
      input = { steer: Math.sin(angle) * .8, throttle: Math.cos(angle) * .8 };
    } else if (name === 'Domino row') {
      // Correct any sideways deflection from the tilted corners of a tile.
      input.steer = Math.max(-.2, Math.min(.2, (44 - x) * .23));
    } else if (name === 'Macaron steps') {
      hold = p.grounded ? hold + 1 : 0;
      input.jump = hold > 0 && hold <= 80;
      if (!p.grounded && z > -6) input.throttle = .1;
    }
    s.step(DT, input);
    assert.ok(Number.isFinite(p.p.x + p.p.y + p.p.z + p.speed));
  }
  assert.ok(s.rung.has(index - 1), s.ride.name + ' must reach ' + name);
  assert.equal(events(s, 'bell').length, 1);
  if (name === 'Piano run') assert.deepEqual(events(s,'note').map(e => e.i), Array.from({length: 12}, (_,i) => i));
  if (name === 'Domino row') {
    assert.equal(s.knocked, s.level.doors.length);
    assert.ok(s.level.doors.every(d => d.face.on));
    assert.ok(events(s, 'land').length > 0);
  }
}
for (const [i, ride] of RIDES.entries()) {
  test(ride.name + ' can ring every bell in one session and restart with a fresh hall', () => {
    const s = new Practice(new Tuning(null, i));
    for (let j = 1; j < s.level.stations.length; j++) playStation(s, j);
    assert.equal(s.rung.size, s.level.bells.length);
    assert.ok(events(s, 'bell')[0].all);
    s.teleport(1);
    run(s, 350, { throttle: 1 });
    assert.equal(events(s, 'bell').length, 0, 'a second pass cannot ring the same bell twice');
    s.reset();
    assert.equal(s.rung.size, 0);
    assert.equal(s.knocked, 0);
    assert.equal(s.ride.id, ride.id);
    assert.ok(s.level.doors.every(d => d.on && !d.face.on && d.fell == null));
  });
}
