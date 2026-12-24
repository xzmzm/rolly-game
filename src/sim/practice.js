import { Vector3 as V, Quaternion, MathUtils } from 'three';
import { Sim, UP } from './sim.js';
import { RIDES, Tuning, CM } from './tuning.js';
import { hall, ceilingAt } from './hall.js';
import { Tread } from './tread.js';
import { rack, moveMarbles } from './marbles.js';

const { clamp, lerp, smoothstep, degToRad, radToDeg } = MathUtils;
const right = new V(), target = new V(), flat = new V(), down = new V(0, -1, 0);
const headway = new V();
const hinge = new Quaternion(), X = new V(1,0,0);
const G = 27, TAP_BUFFER = .12;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// The hall shares the course contact solver. Its steering, balance, charging,
// footfalls and flat-side recovery use a separate fixed-step controller.
export class Practice extends Sim {
  constructor(tuning = new Tuning(), level = hall()) {
    super(level);
    this.tuning = tuning;
    this.tread = new Tread();
    for (const tile of level.doors) this.kin.push(tile.face);
    this.select(tuning.ride);
    this.reset();
  }
  select(i) {
    this.tuning.select(i);
    this.ride = RIDES[this.tuning.ride];
    const p = this.pl;
    const shift = this.ride.r - this.radius;
    p.p.addScaledVector(p.u, shift);
    if (p.liftY != null) p.liftY += shift * p.u.y;
    if (Number.isFinite(p.shadowD)) p.shadowD += shift * p.u.y;
    this.radius = this.ride.r;
    this.half = this.ride.half;
    p.spin = p.turnStep = p.duck = 0; p.reversed = false;
    p.tip = null;
    p.lean = p.leanV = p.unstable = p.pivot = p.brace = p.single = p.footLoad = 0;
    p.catching = false;
    p.safe = .3;
    this.tread.bank(this.ride, 0).align(p);
  }
  reset() {
    super.reset();
    if (!this.tuning) return;
    this.rung = new Set();
    this.standDominoes();
    rack(this.level.marbles);
    this.teleport(0);
  }
  standDominoes() {
    this.knocked = 0;
    for (const c of this.level.doors) {
      c.on = true; c.fell = null; c.angle = c.offset = 0; c.face.on = c.settled = false;
    }
  }
  teleport(i) {
    const point = this.level.stations[i];
    if (!point) return;
    this.station = i;
    if (point.rack) rack(this.level.marbles);
    if (point.dominoes) this.standDominoes();
    const p = this.pl;
    this.spawn(true);
    p.p.copy(point.pos).y += this.radius;
    p.f.set(-Math.sin(point.yaw), 0, -Math.cos(point.yaw));
    Object.assign(p, {
      prevJump: false, charging: false, charge: 0, liftY: null, jumpHeight: 0, lastJump: 0,
      drive: 0, reversed: false, turnStep: 0, turnSide: 1, tip: null, unstable: 0, yawRate: 0, left: false, right: false, stepPhase: 0,
      slip: 0, brake: 0, brace: 0, pivot: 0, single: 0, footLoad: 0, cadence: 0, tuck: 0, impact: 0,
      push: 0, duck: 0, catching: false, lastBrace: -2, shadowD: this.radius, surf: 'stone', kick: 0, lastHit: -1, key: -1, keyTime: -1,
    });
    p.fwdSpeed = 0;
    p.shadow.copy(point.pos); p.shadowN.copy(UP);
    this.tread.bank(this.ride, 0).align(p);
    this.lookYaw = -point.yaw;
    this.events.length = 0;
  }
  wallHit(n, v) {
    const p = this.pl;
    if (v < 1.45 || this.t - p.lastHit < .12) return;
    p.lastHit = this.t;
    const side = right.crossVectors(p.f, p.u).dot(n);
    const shock = this.tuning.values.bump * this.tuning.values.wobble;
    p.leanV -= (Math.abs(side) < .1 ? .4 : side) * v * shock;
    p.wob = Math.min(1, p.wob + v * .055 * shock);
    p.squashV -= Math.min(v * .22, 4);
    this.emit('bonk', { v, surf: n.surf, pos: p.p });
  }
  land(impact) {
    const p = this.pl;
    p.impact = clamp(impact / 14, 0, 1);
    p.squashV -= Math.min(5.8, impact * .38);
    if (p.liftY !== null) { p.lastJump = p.jumpHeight; p.liftY = null; }
    p.jumpHeight = 0;
    if (impact > 1.5) {
      const side = right.crossVectors(p.f, p.u).dot(p.v);
      p.leanV -= clamp(side, -6, 6) * this.tuning.values.bump * .7;
      this.emit('land', { v: impact, pos: p.p });
    }
  }
  // Inputs use camera-relative axes. A single foot carves, both feet push straight.
  steer(dt, input) {
    const p = this.pl, t = this.tuning.values;
    p.turnStep = Math.max(0, p.turnStep - dt / .305);
    const x = input.steer || 0, y = input.throttle || 0;
    const axis = Math.min(1, Math.hypot(x, y));
    p.left = !!input.left; p.right = !!input.right;
    const single = p.left !== p.right;
    const foot = single ? (p.right ? 1 : -1) : 0;
    p.single = lerp(p.single, p.tip ? 0 : foot, ease(single ? 12 : 7, dt));
    const feet = p.left || p.right;
    let turn = 0, braking = 0, throttle = axis || (feet ? single ? t.footForce : 1 : 0);
    const horizontal = Math.hypot(p.v.x, p.v.z);
    const pace = clamp(horizontal / 15, 0, 1);
    const rate = lerp(5.5, 2.8, pace ** .7) * this.ride.turn * t.turn;
    if (axis > .02) {
      const yaw = this.lookYaw + Math.atan2(x, y);
      target.set(Math.sin(yaw), 0, -Math.cos(yaw));
      target.addScaledVector(p.u, -target.dot(p.u)).normalize();
      let cosine = p.f.dot(target), sine = right.crossVectors(p.f, p.u).dot(target);
      // Once the roll has slowed, the rider can turn on top of the
      // stationary axle. The wheel keeps its world-space angle and momentum.
      const backwards = t.reverse && cosine < -.77 && axis > .2 && p.grounded &&
        !p.tip && !p.turnStep && !input.jump && p.tuck < .25;
      if (backwards && horizontal < 2.45) {
        p.reversed = !p.reversed;
        p.turnStep = 1; p.turnSide = sine < 0 ? -1 : 1;
        p.f.negate(); p.spin *= -1; p.lean *= -1; p.leanV *= -1;
        p.yawRate = p.drive = p.pivot = p.footLoad = 0;
        p.catching = false;
        cosine = -cosine; sine = -sine;
        this.emit('turnstep', { side: p.turnSide });
      }
      const difference = Math.atan2(Math.abs(sine) < 1e-6 ? 0 : sine, cosine);
      turn = clamp(difference * 7.8, -rate, rate);
      // Running against the roll plants the feet before the mouse pivots.
      if (cosine < -.35 && (horizontal > 3 || backwards)) {
        // Brake on the contact patch, without damping the vertical jump.
        braking = smoothstep(-cosine, .35, .95);
        if (p.grounded) {
          p.v.addScaledVector(p.f, -p.v.dot(p.f) * ease(4.6 * braking * t.brake, dt));
          turn *= backwards ? 0 : 1 - .78 * braking;
          throttle *= 1 - .97 * braking;
        }
      } else throttle *= lerp(.4, 1, smoothstep(cosine, -.4, .94));
    }
    p.brake = lerp(p.brake, braking, ease(14, dt));
    // Loading the inside foot moves the contact onto one edge. A narrow
    // lid can pivot around that rim until it sheds speed and stands back up.
    // A tap at speed plants the paw before the body rolls into a carve.
    // Swapping feet releases the pressure on the old side immediately.
    p.footLoad = single && !p.tip ? foot * Math.min(1, Math.max(0, foot * p.footLoad) + dt / .64) : 0;
    if (single) {
      const load = smoothstep(Math.abs(p.footLoad), 0, 1);
      const bite = .69 - .49 * (1 - load) * smoothstep(horizontal, 1, 7);
      const swivel = p.pivot * (1 - axis) * clamp(.23 / this.half, .4, 1) * t.pivot;
      turn += foot * (rate * bite + 5.8 * swivel) * t.footTurn;
      throttle *= 1 - .77 * Math.min(1, swivel);
    }
    if (p.turnStep > 0) {
      const planted = 1 - smoothstep(p.turnStep, .1, .67);
      throttle *= planted;
      turn *= planted;
    }
    if (p.tip) {
      // Remember a tap as soon as the rim hits the ground. This also lets
      // the touch stick and WASD get the rider moving again.
      if (p.tip.hit && (axis > .2 || feet || input.jump)) p.tip.assist = true;
      turn = throttle = 0;
      p.yawRate *= Math.exp(-9 * dt);
    }
    if (!p.grounded) turn *= t.airTurn;
    p.yawRate = lerp(p.yawRate, turn, ease(14 * t.response, dt));
    p.steer = clamp(p.yawRate / rate, -1, 1);
    p.f.applyAxisAngle(p.u, -p.yawRate * dt).normalize();
    p.thr = throttle;
    p.drive = clamp(p.drive + dt * (throttle > 0 ? 1.9 * t.buildup : -2.8), 0, 1);
    if (axis || feet || input.jump) this.running = true;
  }
  roll(dt) {
    const p = this.pl, t = this.tuning.values, ride = this.ride;
    right.crossVectors(p.f, p.u).normalize();
    const vf = p.v.dot(p.f), vr = p.v.dot(right), speed = Math.hypot(vf, vr);
    const max = t.speed / CM * ride.pace;
    const incline = radToDeg(Math.acos(clamp(p.gn.y, -1, 1)));
    const adhesion = (1 - smoothstep(incline, t.slope, t.slope + 28))
      * (1 - smoothstep(Math.abs(radToDeg(p.lean)), t.arc * .5, t.arc * .5 + 28));
    const traction = adhesion * ride.grip;
    const drive = t.start + (1 - t.start) * p.drive;
    // Steps change the vertical load, not the average power. At full
    // charge the paws grab the rim and the ride carries its speed.
    const contact = 1 - p.tuck;
    const force = 28 * ride.motor * t.force * drive * p.thr * traction * (1 - .77 * p.tuck);
    const drag = (p.thr ? .38 : 3.65 * ride.motor) * t.drag + speed * .055 + Math.max(0, vf - max) * .87;
    const grip = traction * t.grip * (1 - .47 * smoothstep(Math.abs(vr), 2.5, 7));
    const vSide = vr * Math.exp(-dt * (p.tip ? 6 : 1 + 10.5 * grip));
    p.slip = vSide;
    // Return most of the lateral scrub to forward roll, losing some speed in a skid.
    const steer = vf > 0 && vf > Math.abs(vr) * .35
      ? (.9 - .66 * p.pivot) * (Math.sqrt(Math.max(0, speed * speed - vSide * vSide)) - vf) : 0;
    let vNew = vf + steer + force * dt * clamp(1 - (Math.max(0, vf) / max) ** 2 + .045, 0, 1);
    vNew -= Math.sign(vNew) * Math.min(Math.abs(vNew), drag * dt);
    if (Math.abs(vNew) < .15 && !p.thr && incline < 1) vNew = 0;
    p.v.addScaledVector(p.f, vNew - vf).addScaledVector(right, vSide - vr);
    // Paw traction resists the downslope force while pushing up a ramp.
    if (p.thr && p.f.y > .025)
      p.v.addScaledVector(p.f, Math.min(G * t.gravity * p.f.y, 16) * adhesion * dt * p.thr);
    if (p.tip) p.v.multiplyScalar(Math.exp(-(2.5 + 6 * smoothstep(p.tip.progress, .13, .3)) * dt));
    p.push = lerp(p.push, clamp((vNew - vf - steer) / (dt * 28), -.8, 1), ease(8, dt));
    p.fwdSpeed = vNew;
    // Spin follows tread travel. Residual rotation bleeds away on the flat.
    p.spin += p.tip ? p.tip.omega * Math.exp(-6 * p.tip.t) * dt : vNew * dt / this.radius;
    p.seam += Math.abs(vNew) * dt;
    if (p.seam > 3.6) { p.seam %= 3.6; if (speed > 2) this.emit('seam', { v: speed }); }
    this.stride(dt, speed);
    const lateral = (vNew * p.yawRate * .0144 - vr * .010) * (1 - 1.25 * p.pivot);
    const alternating = Math.sin(p.stepPhase) * (.013 + p.drive * .022) * contact;
    const imbalance = Math.sin(this.t * 3.4) * .011 + alternating + Math.sin(this.t * 18) * p.wob * .22;
    // Pressure builds on the narrow edge. Carry that load briefly through
    // the pivot, then release it as the wheel scrubs off its forward speed.
    const narrow = 1 - smoothstep(this.half, .19, .4);
    const pressure = .205 * p.footLoad ** 2 * smoothstep(speed, 2, 8) * (1 - p.pivot);
    const carry = .33 * smoothstep(p.pivot, .04, .61) * (1 - smoothstep(p.pivot, .72, .973));
    const bias = p.single * (.098 + (pressure + carry) * narrow * t.pivot);
    this.balance(dt, (lateral + imbalance + p.steer * .037 + bias) * t.wobble);
  }
  stride(dt, speed) {
    const p = this.pl, t = this.tuning.values;
    const targetHz = (speed > .18 || p.thr) && !p.tip ? Math.min(5.6, 1.14 + speed * .296) : 0;
    p.cadence = lerp(p.cadence, targetHz, ease(17, dt));
    const previous = Math.floor(p.stepPhase / Math.PI);
    p.stepPhase += dt * p.cadence * Math.PI * 2 * t.steps * (1 - Math.max(p.tuck, p.duck));
    const step = Math.floor(p.stepPhase / Math.PI);
    if (step !== previous && !p.tip && !p.turnStep && Math.max(p.tuck, p.duck) < .3 && speed > .15) {
      // Even half-cycles touch down on the right, odd ones on the left.
      const side = step % 2 ? -1 : 1;
      if (side * p.single < -.5) return;
      p.squashV -= .23 * Math.min(1, speed / 8);
      this.emit('footstep', { v: speed, side });
    }
  }
  balance(dt, lean) {
    const p = this.pl, t = this.tuning.values;
    const limit = degToRad(t.limit);
    if (p.tip) {
      const tip = p.tip;
      tip.t += dt;
      // A push or jump once settled can spring the wheel back onto its edge.
      if (tip.t > .36 * t.recovery && tip.assist) tip.t = Math.max(tip.t, .73 * t.recovery);
      const f = tip.t / t.recovery;
      tip.progress = f;
      const flat = smoothstep(f, 0, .24) * (1 - smoothstep(f, .75, .96));
      const bounce = f > .24 ? .14 * Math.exp(-13 * (f - .24)) * Math.abs(Math.sin((f - .24) * 31)) : 0;
      p.lean = tip.side * (lerp(tip.from * (1 - smoothstep(f, .25, .6)), Math.PI / 2, flat) - bounce);
      if (!tip.hit && f >= .24) {
        tip.hit = true;
        this.emit('flat', { pos: p.p });
      }
      if (f >= 1) {
        p.tip = null; p.lean = 0; p.leanV = -tip.side * 1.9; p.safe = .65;
        this.emit('remount', { pos: p.p });
      }
      return;
    }
    const k = 110 * t.spring;
    p.leanV += ((clamp(lean, -1.45, 1.45) - p.lean) * k - 13 * t.damping * p.leanV) * dt;
    p.lean += p.leanV * dt;
    const cap = t.tipping ? 1.49 : Math.min(limit, 1.12);
    p.lean = clamp(p.lean, -cap, cap);
    const load = Math.abs(p.lean) / limit;
    const bracing = smoothstep(load, .15, .77) * (1 - p.tuck);
    p.brace = lerp(p.brace, Math.max(bracing, Math.abs(p.single)), ease(bracing > p.brace ? 13 : 5, dt));
    const pivoting = p.grounded && p.single * p.lean > 0 && Math.abs(p.single) > .72;
    // Catch the roll with the inside edge, then release it after the hub
    // has swung back over the tread. Hysteresis keeps the catch stable.
    if (!pivoting || load < .21) p.catching = false;
    else if (load > (t.tipping ? 1.02 : .96) && !p.catching) {
      p.catching = true;
      if (this.t - p.lastBrace > 1.55) {
        this.emit('brace', { pos: p.p });
        p.lastBrace = this.t;
      }
    }
    p.pivot = lerp(p.pivot, p.catching ? 1 : 0, ease(p.catching ? 7.6 : 5, dt));
    const unstable = Math.abs(p.lean) > limit && p.safe <= 0 && t.tipping && p.grounded;
    // A quick countersteer or inside-foot pivot can still catch a falling
    // wheel. Keep integrating exposure while the lean is over the limit.
    const catching = pivoting && load < 1.33;
    const exposure = !catching ? 1 : p.catching ? .16 : .4;
    p.unstable = unstable ? p.unstable + dt * exposure : Math.max(0, p.unstable - 2 * dt);
    if (p.unstable >= .087) {
      p.tip = { t: 0, progress: 0, side: Math.sign(p.lean), from: Math.abs(p.lean), hit: false, assist: false,
        omega: p.fwdSpeed / this.radius };
      p.pivot = p.brace = 0; p.catching = false;
      p.leanV = p.unstable = p.charge = p.buf = 0;
      p.charging = false; this.bails++;
      this.emit('tip', { pos: p.p });
    }
  }
  chargeJump(dt, pressed) {
    const p = this.pl, t = this.tuning.values;
    const grounded = p.grounded || p.coyote > 0;
    if (pressed && !p.tip && (grounded || p.v.y < 0)) {
      p.charging = true;
      p.charge = Math.min(1, p.charge + dt / t.charge);
    }
    if (!pressed && p.prevJump && p.charging) { p.buf = TAP_BUFFER; p.charging = false; }
    p.prevJump = pressed;
    if (p.buf > 0 && grounded && !p.tip) {
      const v = 14.96 * t.jump * lerp(t.tap, 1, p.charge);
      const vn = p.v.dot(p.gn);
      if (vn < 0) p.v.addScaledVector(p.gn, -vn);
      p.v.y += v;
      p.liftY = p.p.y;
      const charge = p.charge;
      p.jumpHeight = p.charge = p.buf = 0;
      p.squashV = 5.4;
      this.launch();
      this.emit('jump', { pos: p.p, charge });
    } else if (p.buf <= 0 && !pressed) p.charge = 0;
  }
  step(dt, input) {
    const p = this.pl, t = this.tuning.values, level = this.level;
    this.t += dt; if (this.running) this.clock += dt;
    this.wallBounce = t.bounce;
    p.coyote -= dt; p.noG -= dt; p.safe -= dt; p.buf -= dt;
    p.wob = Math.max(0, p.wob - dt * 1.25);
    this.steer(dt, input);
    this.chargeJump(dt, !!input.jump);
    // Get low as soon as jump is held. Stay wrapped around the rim until
    // it touches down, including tap jumps chained off the landing.
    p.impact *= Math.exp(-12 * dt);
    const hold = !p.tip && (p.charging || p.liftY !== null || p.buf > 0);
    p.tuck = lerp(p.tuck, hold ? 1 : 0, ease(hold ? 22 : 10, dt));
    if (p.grounded) this.roll(dt);
    else {
      p.airT += dt;
      p.slip = p.push = 0; p.pivot *= Math.exp(-8 * dt);
      const forward = Math.max(0, Math.min(t.air / CM * dt, t.speed / CM - p.v.dot(p.f)));
      p.v.addScaledVector(p.f, forward * p.thr);
      right.crossVectors(p.f, p.u).normalize();
      const side = p.v.dot(right);
      p.v.addScaledVector(right, p.steer * t.side / CM * dt - side * (1 - Math.exp(-dt * 1.75)));
      p.spin += (p.fwdSpeed || 0) * dt / this.radius;
      this.balance(dt, p.steer * .22 * t.wobble);
    }
    p.v.y -= G * t.gravity * dt;
    p.v.clampLength(0, 46);
    p.p.addScaledVector(p.v, dt);
    // High jumps and low-gravity tuning still respect the vaulted ceiling.
    if (p.p.y > 5 && !p.grounded) {
      const top = ceilingAt(p.p.x, p.p.z) - this.radius - 1.46;
      if (p.p.y > top) {
        p.p.y = top;
        if (p.v.y > 2) {
          this.emit('bonk', { v: p.v.y, surf: 'brick', pos: p.p });
          p.squashV -= 3;
        }
        p.v.y = Math.min(p.v.y, -p.v.y * .18);
      }
    }
    this.tread.bank(this.ride, p.lean).align(p);
    moveMarbles(this, dt, G * t.gravity);
    this.dominoes();
    this.collide(dt, this.tread);
    this.clearance(dt);
    p.speed = p.v.length(); this.maxSpeed = Math.max(this.maxSpeed, p.speed);
    p.squashV += (-240 * t.settle * p.squash - 18 * Math.sqrt(t.settle) * p.squashV) * dt;
    p.squash = clamp(p.squash + p.squashV * dt, -.32, .32);
    if (p.liftY !== null) p.jumpHeight = Math.max(p.jumpHeight, p.p.y - p.liftY);
    p.shadowD = this.cast(p.p, down, 40, p.shadowN);
    p.shadow.copy(p.p).addScaledVector(down, p.shadowD);
    const sharp = p.surf === 'ebony';
    if ((p.surf === 'ivory' || sharp) && p.grounded && Math.abs(p.p.x + 22) < 4.1) {
      const i = Math.floor(((sharp ? 47.005 : 47.825) - p.p.z) / 1.65);
      const key = sharp ? i + 12 : i;
      if (i >= 0 && i < 12 && key !== p.key) {
        p.key = key; p.keyTime = this.t; this.emit('note', { i, sharp });
      }
    } else p.key = -1;
    for (let i = 0; i < level.bells.length; i++) {
      if (this.rung.has(i)) continue;
      const b = level.bells[i];
      // Contact with either the rim or the mouse counts, even when the
      // fastest ride briefly leaves the ground at a ramp crest.
      const along = clamp(flat.subVectors(b.pos, p.p).dot(p.u), -this.radius, this.radius + 1.22);
      if (flat.addScaledVector(p.u, -along).lengthSq() < 1.8) {
        this.rung.add(i);
        this.emit('bell', { pos: b.pos, name: b.name, i, all: this.rung.size === level.bells.length });
      }
    }
    if (p.p.y < -3) { this.teleport(this.station); this.emit('respawn', { pos: p.p }); }
  }
  clearance(dt) {
    const p = this.pl;
    // Look ahead when approaching a low card or arch from the side.
    // Duck independently of jump charge so a low ceiling never launches
    // the mouse or changes how much power a player has built up.
    let space = this.cast(p.p, UP, this.radius + 2) - this.radius;
    if (p.grounded && p.v.lengthSq() > 1) {
      headway.copy(p.v).multiplyScalar(.135).clampLength(0, 1.8).add(p.p);
      const ahead = this.cast(headway, UP, this.radius + 2);
      if (ahead > .06) space = Math.min(space, ahead - this.radius);
    }
    const low = 1 - smoothstep(space, 1.03, 1.75);
    p.duck = lerp(p.duck, low, ease(low > p.duck ? 29 : 8, dt));
  }
  dominoes() {
    const p = this.pl, row = this.level.doors, { center, axle } = this.tread;
    for (const door of row) {
      if (door.on) {
        const prev = row[door.index - 1];
        const chain = prev && !prev.on && this.t - prev.fell >= .152;
        const direct = center.y < 4.8 + this.tread.height && Math.abs(door.c.x - center.x) < 1.59 + this.tread.extent(axle.x)
          && Math.abs(door.c.z - center.z) < this.tread.extent(axle.z) + .45 && p.speed > 2;
        if (!chain && !direct) continue;
        door.on = false; door.fell = this.t; this.knocked++;
        this.emit('domino', { pos: door.c, i: door.index });
      }
      const f = Math.min(1, (this.t - door.fell) / .215);
      if (f === 1 && door.settled) continue;
      // The low hinge lets the wheel ride onto the tile. The face becomes
      // a ramp once it has rotated far enough to support the player.
      door.angle = (door.index === row.length - 1 ? 1.55 : 1.36) * (1 - (1 - f) ** 2.35);
      door.offset = -.264 * Math.sin(door.angle);
      const face = door.face;
      face.on = door.angle > .88;
      face.setQ(hinge.setFromAxisAngle(X,-door.angle));
      face.c.set(door.c.x,door.offset,door.c.z).addScaledVector(face.Y,face.h.y);
      door.settled = f === 1;
    }
  }
  telemetry() {
    const p = this.pl;
    return {
      speed: Math.round(p.speed * CM),
      height: Math.round(Math.max(0, p.shadowD - this.radius) * CM),
      jump: Math.round((p.liftY !== null ? p.jumpHeight : p.lastJump) * CM),
      tilt: Math.round(radToDeg(Math.abs(p.lean))),
      charge: Math.round(p.charge * 100),
    };
  }
}
