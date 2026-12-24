import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../src/input.js';
import { Cam } from '../src/render/camera.js';
import { Practice } from '../src/sim/practice.js';
import { Sim } from '../src/sim/sim.js';
import { make } from '../src/sim/levels.js';

function setup() {
  const input = Object.assign(Object.create(Input.prototype), { pad: {}, hit: new Set(), last: 'keys' });
  const device = { axes: [0,0,0,0], buttons: [] };
  const poll = (dt = 1/60, menu = 'title', buttons = []) => {
    device.buttons = Array.from({length: 16}, (_,i) => ({ pressed: buttons.includes(i) }));
    input.s = { steer: 0, throttle: 0, jump: false, drift: false };
    input.hit.clear();
    input.gamepad(device, dt, menu);
    return input.padMove;
  };
  return { input, device, poll };
}

test('menu stick rejects drift and repeats on elapsed time, D-pad wins over stick', () => {
  for (const fps of [30, 60, 120]) {
    const {input, device, poll} = setup();
    device.axes[0] = .25;
    assert.equal(poll(), null);
    assert.equal(input.last, 'keys');
    device.axes[0] = .7;
    assert.equal(poll(), 'right');
    device.axes[0] = .45;
    for (let i = 0; i < fps / 3; i++) assert.equal(poll(1/fps), null);
    assert.equal(poll(.04), 'right');
    assert.equal(poll(.05), null);
    assert.equal(poll(.08), 'right');
    assert.equal(poll(.01, 'title', [12]), 'up');
    assert.equal(poll(.5, 'garage', [12]), null);
    assert.equal(poll(.5, 'garage', [12]), null);
    device.axes[0] = 0;
    poll();
    assert.equal(poll(.01, 'garage', [13]), 'down');
  }
});

test('controller menu actions fire once and stay out of gameplay until released', () => {
  const {input, poll} = setup();
  const held = [0, 1, 2, 15];
  poll(.02, 'pause', held);
  assert.deepEqual([...input.hit], ['PadA','PadB','PadX']);
  const idle = { steer: 0, throttle: 0, jump: false, drift: false };
  assert.deepEqual(input.s, idle);
  poll(.02, false, held);
  assert.equal(input.hit.size, 0);
  assert.deepEqual(input.s, { ...idle, left: false, right: false });
  poll(.02, false);
  poll(.02, false, [0,1,15]);
  assert.ok(input.s.jump && input.s.drift && input.s.steer === 1);
});

test('X cycles once per press in both modes and leaves course drift to B and RB', () => {
  for (const free of [true, false]) {
    const {input, poll} = setup();
    input.free = free;
    for (const pressed of [true, false]) {
      poll(.02, false, [2]);
      assert.equal(input.take('PadX'), pressed);
      assert.equal(input.s.drift, false);
    }
    poll(.02, false);
    poll(.02, false, [2]);
    assert.ok(input.take('PadX'));
    for (const button of [1, 5]) {
      poll(.02, false, [button]);
      assert.equal(input.s.drift, !free);
      assert.ok(!input.take('PadX'));
    }
  }
});

test('right stick turns the view toward the same side in the hall and on a course', () => {
  for (const sim of [new Practice(), new Sim(make(0))]) {
    for (const side of [-1,1]) {
      const {input, device, poll} = setup();
      const cam = new Cam(), p = sim.pl;
      input.free = !!sim.level.hall;
      input.onDrag = (x,y) => cam.drag(x,y);
      cam.update(1/60,p,sim,'play');
      const right = cam.f.clone().cross(cam.u).normalize();
      device.axes[2] = side * .75;
      for (let i = 0; i < 12; i++) {
        poll(1/60, false);
        cam.update(1/60,p,sim,'play');
      }
      const view = cam.c.getWorldDirection(right.clone());
      assert.ok(side * view.dot(right) > .1, 'the rendered camera follows the stick');
      const yaw = cam.oy;
      poll(.1, 'pause');
      assert.equal(cam.oy, yaw);
    }
  }
});
