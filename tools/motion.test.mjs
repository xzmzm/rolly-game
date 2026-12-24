import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quaternion, Vector3 } from 'three';
import { Tread } from '../src/sim/tread.js';
import { RIDES } from '../src/sim/tuning.js';
import { Box, Grid } from '../src/sim/collide.js';
import { Practice } from '../src/sim/practice.js';
import { DT } from '../src/sim/sim.js';
import { Cam } from '../src/render/camera.js';
import { stance } from '../src/render/stance.js';

const tick = (s, n, input = {}) => {
  for (let i = 0; i < n; i++) s.step(DT, input);
};
const go = { throttle: 1 };

function pose(s) {
  const p = s.pl, out = {};
  stance(out, {
    tuning: s.tuning.values, radius: s.radius, half: s.half, ...p, v: p.fwdSpeed,
    flat: 0, air: !p.grounded, phase: p.stepPhase, vy: p.v.y,
  }, s.t, 0);
  assert.ok(Object.values(out).every(Number.isFinite));
  return out;
}

test('the contact plane stays at the ground while every ride banks and falls flat', () => {
  const s = new Practice();
  for (const ride of RIDES) {
    s.pl.p.set(0, ride.r, 0);
    for (let i = -90; i <= 90; i++) {
      const t = new Tread().bank(ride, i * Math.PI / 180).align(s.pl);
      assert.ok(Math.abs(t.center.y - t.extent(t.axle.y)) < 1e-9);
      assert.ok(Math.abs(t.axle.length() - 1) < 1e-9);
      assert.ok(Number.isFinite(t.contactX) && Math.abs(t.contactX - t.x) < ride.r);
      if (!i) assert.equal(t.height, ride.r);
      if (Math.abs(i) === 90) {
        assert.ok(Math.abs(t.center.y - ride.half) < .03);
        assert.ok(Math.abs(t.contactX - t.x) < 1e-9);
      }
    }
  }
  const t = new Tread();
  const donut = RIDES[2];
  assert.ok(t.bank(donut, .28).height < donut.r, 'a round shoulder rolls smoothly off the crown');
  assert.ok(t.bank(RIDES[1], .18).height > RIDES[1].r, 'the sharp lid rises onto its rim');
});

test('a banked wheel clips a side wall before an upright wheel would', () => {
  const s = new Practice();
  s.select(1);
  const wall = new Box(new Vector3(1, 1, 0), new Quaternion(), new Vector3(.5, 4, 5));
  s.grid = new Grid([wall]);
  s.kin = [];
  const p = s.pl;
  p.p.set(0, s.radius, 0);
  p.grounded = false;
  p.v.set(3, 0, 0);
  s.collide(DT, s.tread.bank(s.ride, 0).align(p));
  assert.equal(p.p.x, 0);
  assert.equal(p.v.x, 3);
  s.collide(DT, s.tread.bank(s.ride, .54).align(p));
  assert.ok(p.p.x < -.1 && p.v.x < 0);
  const rim = s.tread.center.x + s.tread.extent(s.tread.axle.x);
  assert.ok(Math.abs(rim - .5) < 1e-9);
});

test('a tap plants before a sustained one-foot carve and a foot swap releases the load', () => {
  const s = new Practice();
  s.select(1);
  s.pl.p.set(1, s.radius, 47);
  tick(s, 84, go);
  tick(s, 40, { left: true });
  assert.ok(s.pl.lean < -.14 && s.pl.lean > -.33);
  assert.ok(s.pl.footLoad < -.5);
  tick(s, 40, { left: true });
  assert.ok(s.pl.lean < -.49 && s.pl.footLoad === -1);
  tick(s, 1, { right: true });
  assert.ok(s.pl.footLoad > 0 && s.pl.footLoad < .02);
  tick(s, 1);
  assert.equal(s.pl.footLoad, 0);
});

test('a single-foot carve lifts the outside foot and the narrow lid can right itself', () => {
  for (const side of [-1, 1]) {
    const s = new Practice();
    s.select(1);
    const p = s.pl;
    p.p.set(0, s.radius, 46);
    tick(s, 84, go);
    let peak = 0, caught = false, released = false;
    for (let i = 0; i < 150; i++) {
      tick(s, 1, { left: side < 0, right: side > 0 });
      peak = Math.max(peak, p.lean * side);
      if (Math.abs(p.single) > .97 && p.brace > .9) {
        const q = pose(s);
        assert.ok(q.rx - q.lx > 1, 'arms open to counterbalance');
        assert.ok((side > 0 ? q.fly : q.fry) > .13, 'free foot lifts');
        assert.ok((side > 0 ? q.fry : q.fly) < .035, 'loaded foot stays planted');
      }
      if (p.pivot > .6) caught = true;
      if (caught && p.lean * side < .19) released = true;
    }
    assert.ok(peak > .5 && released);
    assert.equal(s.bails, 0);
    assert.equal(s.events.filter(e => e.type === 'brace').length, 1);
    const steps = s.events.filter(e => e.type === 'footstep').slice(-3);
    assert.equal(steps.length, 3);
    assert.ok(steps.every(e => e.side === side));
  }
});

test('the paws clasp the tread before takeoff and remain there through contact', () => {
  const s = new Practice();
  s.select(2);
  const before = pose(s);
  tick(s, 80, { jump: true });
  const loaded = pose(s);
  assert.ok(loaded.cp < -1.4 && loaded.hy < -.1 && loaded.tail > .96);
  assert.ok(loaded.ly < 0 && loaded.ry < 0 && loaded.lx < -s.half && loaded.rx > s.half);
  tick(s, 1);
  assert.equal(s.events.find(e => e.type === 'jump').charge, 1);
  while (!s.pl.grounded && s.t < 3) {
    assert.ok(pose(s).cp < -1.45);
    tick(s, 1);
  }
  assert.ok(s.pl.impact > .8 && pose(s).hy < before.hy);
  tick(s, 90);
  assert.ok(s.pl.tuck < .01 && s.pl.impact < .01);
  assert.ok(Math.abs(pose(s).cp - before.cp) < .01);
});

test('steps are silent when clinging, including consecutive short hops', () => {
  const s = new Practice();
  tick(s, 75, go);
  tick(s, 24, { ...go, jump: true });
  s.events.length = 0;
  tick(s, 60, { ...go, jump: true });
  tick(s, 60, go);
  assert.ok(s.events.some(e => e.type === 'jump'));
  assert.ok(!s.events.some(e => e.type === 'footstep'));
  tick(s, 124, go);
  assert.ok(s.events.some(e => e.type === 'footstep'));
});

test('reversing in the air cannot brake the vertical component of a jump', () => {
  const height = input => {
    const s = new Practice();
    s.pl.p.z = 50;
    tick(s, 86, go);
    tick(s, 80, { ...go, jump: true });
    tick(s, 70, input);
    return s.pl.p.y;
  };
  assert.ok(Math.abs(height({ throttle: -1 }) - height({})) < 1e-10);
});

test('a reversing rider preserves axle orientation, momentum and roll angle', () => {
  const s = new Practice();
  s.select(1);
  const p = s.pl;
  p.p.set(0, s.radius, 46);
  p.spin = 1.61; p.lean = .18; p.leanV = .07;
  p.v.set(0, 0, -1.3);
  const old = new Tread().bank(s.ride, p.lean).align(p);
  const velocity = p.v.clone();
  s.steer(DT, { throttle: -1 });
  const next = new Tread().bank(s.ride, p.lean).align(p);
  assert.equal(p.reversed, true);
  assert.ok(p.f.z > .999 && p.turnStep === 1);
  assert.ok(p.v.equals(velocity));
  assert.ok(next.center.distanceTo(old.center) < 1e-9);
  assert.ok(next.axle.dot(old.axle) < -.99999);
  assert.equal(p.spin, -1.61);
  assert.equal(p.leanV, -.07);
  tick(s, 48, { throttle: -1 });
  assert.equal(p.turnStep, 0);
  assert.equal(s.events.filter(e => e.type === 'turnstep').length, 1);
  assert.ok(p.v.z > 0);
  s.teleport(0);
  assert.equal(p.reversed, false);
  s.tuning.change('reverse', false);
  tick(s, 1, { throttle: -1 });
  assert.equal(p.reversed, false);
});

test('braking plants the feet, slows the hub, and releases when coasting', () => {
  const s = new Practice();
  tick(s, 98, go);
  const speed = s.pl.speed;
  tick(s, 20, { throttle: -1 });
  assert.ok(s.pl.brake > .76 && s.pl.speed < speed * .67);
  tick(s, 45);
  assert.ok(s.pl.brake < .02);
});

test('chase inertia is bounded, configurable, and cleared by a cut', () => {
  const s = new Practice(), c = new Cam();
  c.c.aspect = 16/9;
  c.oy = Math.PI/2;
  c.update(DT, s.pl, s, 'play');
  for (let i = 0; i < 115; i++) {
    tick(s, 1, { left:true, right:true });
    c.update(DT, s.pl, s, 'play');
    assert.ok(c.drift.length() <= .951);
  }
  assert.ok(c.drift.z > .55);
  s.tuning.change('inertia', 0);
  c.update(DT, s.pl, s, 'play');
  assert.equal(c.drift.length(), 0);
  s.tuning.reset();
  s.teleport(4); c.snap = true;
  c.update(DT, s.pl, s, 'play');
  assert.equal(c.drift.length(), 0);
});

test('a low card lowers the camera and the mouse without storing a jump', () => {
  const s = new Practice(), c = new Cam();
  s.select(1);
  c.c.aspect = 16 / 9;
  c.oy = -Math.PI / 2;
  s.pl.p.set(0, s.radius, 11.6);
  tick(s, 36);
  c.update(DT, s.pl, s, 'play');
  assert.ok(s.pl.duck > .98 && c.pos.y < 1.35);
  assert.equal(s.pl.charge, 0);
  assert.equal(s.pl.tuck, 0);
  // Under the middle of the deck, before the side ramp meets the lens.
  for (let i = 0; i < 120; i++) {
    tick(s, 1, { left: true, right: true });
    c.update(DT, s.pl, s, 'play');
  }
  assert.ok(s.pl.duck < .01 && c.pos.y > 2);
  assert.ok(!s.events.some(e => e.type === 'jump'));
  assert.ok(s.pl.grounded);
});

test('manual close zoom in open space stays level on every ride', () => {
  const s = new Practice();
  for (let i = 0; i < 5; i++) {
    s.select(i);
    const c = new Cam();
    c.c.aspect = 16 / 9;
    s.pl.p.set(0, s.radius, 50);
    s.tuning.change('distance', 144);
    c.update(DT, s.pl, s, 'play');
    s.tuning.change('distance', 75);
    for (let j = 0; j < 120; j++) {
      c.update(1 / 30, s.pl, s, 'play');
      assert.ok(c.lift < .01);
      assert.ok(Math.abs(c.pos.y - 2.16) < .1);
    }
  }
});

test('the orbit clears the near pier without cutting off the lid or ears', () => {
  const s = new Practice(), c = new Cam();
  s.select(1); c.c.aspect = 16/9; c.oy = -1.62;
  s.pl.p.set(7.8, s.radius, 23.2);
  let lifted = false;
  for (let i = 0; i < 49; i++) {
    tick(s, 4, { left: true, right: true });
    c.update(1/30, s.pl, s, 'play');
    if (c.pos.y > 3.5) lifted = true;
    const foot = s.pl.shadow.clone();
    const crown = foot.clone().addScaledVector(s.pl.u,2*s.radius + 1.63);
    assert.ok(foot.project(c.c).y > -.98);
    assert.ok(crown.project(c.c).y < .98);
    assert.ok(Math.hypot(c.pos.x - 11, c.pos.z - 11) > .87);
  }
  assert.ok(lifted);
});

test('a short press after the wheel lands flat speeds up recovery for every input style', () => {
  function duration(input) {
    const s = new Practice();
    tick(s, 136, go);
    for (let i = 0; i < 160 && !s.pl.tip; i++) tick(s, 1, { steer: 1 });
    assert.ok(s.pl.tip);
    const start = s.t;
    for (let i = 0; i < 90 && !s.pl.tip.hit; i++) tick(s, 1);
    assert.ok(s.pl.tip.hit);
    tick(s, 1, input);
    for (let i = 0; i < 300 && s.pl.tip; i++) tick(s, 1);
    assert.equal(s.pl.tip, null);
    assert.equal(s.events.filter(e => e.type === 'remount').length, 1);
    assert.ok(!s.events.some(e => e.type === 'jump'));
    return s.t - start;
  }
  const idle = duration({});
  assert.ok(Math.abs(idle - 2.05) < .01);
  for (const control of [go, { steer: -.6 }, { left: true }, { right: true }, { jump: true }]) {
    assert.ok(duration(control) < idle - .65);
  }
  assert.equal(duration({ steer: .05 }), idle);
});

test('a jump tapped just before landing keeps a chain of hops going on every ride', () => {
  for (const [i, ride] of RIDES.entries()) {
    const s = new Practice();
    s.select(i);
    for (let hop = 0; hop < 4; hop++) {
      tick(s, 2, { jump: true });
      tick(s, 1);
      for (let j = 0; j < 20 && s.events.filter(e => e.type === 'jump').length <= hop; j++) tick(s, 1);
      assert.equal(s.events.filter(e => e.type === 'jump').length, hop + 1, ride.name);
      tick(s, 51);
      assert.ok(!s.pl.grounded && s.pl.v.y < 0);
    }
    tick(s, 30);
    assert.equal(s.events.filter(e => e.type === 'land').length, 4);
    assert.ok(s.pl.grounded);
  }
});
