// Free ride uses 25 cm per world unit. Courses retain their original fixed dimensions.
export const CM = 25;
export const RIDES = [
  { id: 'cap', name: 'Bottle cap', short: 'Cap', color: '#ed4037', r: .53, half: .195, motor: 1.19, pace: .92, turn: 1.16, tip: 37, grip: .94, note: 'Quick off the mark, easy to tip.' },
  { id: 'lid', name: 'Peanut butter lid', short: 'Jar lid', color: '#318dda', r: .71, half: .177, motor: 1.07, pace: 1.05, turn: 1.08, tip: 39, grip: .89, note: 'A narrow tread for quick turns.' },
  { id: 'donut', name: 'Sprinkle donut', short: 'Donut', color: '#ffca96', r: .83, half: .275, motor: 1, pace: 1, turn: 1, tip: 41, grip: 1.08, note: 'Soft landings and plenty of grip.' },
  { id: 'tin', name: 'Butter cookie tin', short: 'Tin', color: '#9c75d9', r: 1.01, half: .335, motor: .87, pace: 1.12, turn: .94, tip: 45, grip: .94, note: 'Heavy metal that loves a long coast.' },
  { id: 'wheel', name: 'Big cheese wheel', short: 'Cheese', color: '#ffc44b', r: 1.19, half: .485, motor: .78, pace: 1.17, turn: .85, tip: 50, grip: 1.17, note: 'Wide, steady and fast at full tilt.' },
];
export const rideIndex = (i, fallback = 0) => Number.isInteger(i) && RIDES[i] ? i : fallback;

// All controls use one source of truth for defaults, limits, units and help text.
// A scoped setting starts out shared. An override belongs to a single ride.
const range = (label, value, min, max, unit, help, scoped = false, step = max <= 10 ? .001 : max <= 120 ? .1 : 1) =>
  ({ label, value, min, max, unit, help, scoped, step });
const toggle = (label, value, help) => ({ label, value, help });
export const FIELDS = {
  motion: { label: 'Body wiggle', value: 1, choices: ['Calm', 'Balanced', 'Lively'], help: 'Choose how much the mouse sways with each step.' },
  body: range('Body motion', 1, 0, 1.5, '×', 'Scale the bounce, hip swing and shoulder movement.'),
  steps: range('Step speed', 1, .25, 1.5, '×', 'Slow feet take longer strides. This also changes footstep sounds.'),
  slope: range('Full grip up to', 50, 8, 80, '°', 'Steeper ramps reduce the power of each push.'),
  arc: range('Grippy arc', 180, 20, 180, '°', 'How much of the tread grips when the wheel leans.'),
  start: range('Initial push', .25, .05, 1, '×', 'Fraction of power on the first step from rest.', true),
  buildup: range('Push build-up', 1.1, .15, 4.5, '×', 'How quickly the mouse reaches a full run.', true),
  wobble: range('Wobble sensitivity', 1, 0, 3, '×', 'Amplify imbalance from quick turns, footsteps and bumps.', true),
  limit: range('Tipping angle', 41, 8, 80, '°', 'Sustaining this much lean tips the wheel onto its side.', true),
  tipping: toggle('Can fall over', true, 'Turn off tip-overs while practicing hard turns.'),
  spring: range('Balance spring', 1, .25, 3, '×', 'How firmly the wheel tries to stand upright.', true),
  damping: range('Balance damping', 1, .25, 2.5, '×', 'Higher damping quiets the rocking after each turn.'),
  recovery: range('Righting time', 2.05, .5, 3, 's', 'Time to tumble, settle flat and spring upright.'),
  jump: range('Jump boost', 1, .4, 2.2, '×', 'Launch speed when you release a charged jump.', true),
  gravity: range('Gravity', 1, .35, 2.4, '×', 'Pull on the mouse and wheel in the air and on slopes.'),
  charge: range('Time to full charge', .64, .12, 2, 's', 'Hold jump this long to reach the highest takeoff speed.'),
  tap: range('Tap strength', .44, .1, 1, '×', 'Fraction of launch speed from the quickest tap.'),
  air: range('Air acceleration', 350, 0, 1600, 'cm/s²', 'Forward control after takeoff.'),
  side: range('Air steering', 450, 0, 1800, 'cm/s²', 'Lateral control in the air.'),
  airTurn: range('Air turn speed', .8, 0, 2.5, '×', 'How fast the wheel can change heading in midair.'),
  speed: range('Running speed', 370, 90, 700, 'cm/s', 'Target speed on level ground before the ride modifier.', true),
  force: range('Running power', 1, .2, 3, '×', 'Force of a full step on the wheel.', true),
  drag: range('Rolling resistance', 1, .05, 3, '×', 'How quickly you slow down after letting go.', true),
  brake: range('Braking force', 1, .1, 3, '×', 'Strength of braking when running against momentum.'),
  turn: range('Turn speed', 1, .25, 2.5, '×', 'Maximum steering rate. Each ride has a distinct turning radius.', true),
  reverse: toggle('Turn on the spot', true, 'Brake, step around and roll the other way when aiming back along your path.'),
  response: range('Steering response', 1, .18, 3, '×', 'How quickly steering follows your input.'),
  grip: range('Side grip', 1, .12, 2.5, '×', 'Higher grip reduces sliding on tight corners.', true),
  footTurn: range('One-foot steering', 1, .1, 2.5, '×', 'Turning force when only Q or E pushes.'),
  pivot: range('Edge pivot', 1, 0, 1.5, '×', 'How strongly a sustained push with one foot banks the ride and spins it around the rim.', true),
  footForce: range('One-foot power', .52, .1, 1, '×', 'Fraction of running power from one foot.'),
  stride: range('Stride length', 1, .3, 1.4, '×', 'Length of each step along the rim.'),
  lift: range('Foot lift', 1, .1, 1.8, '×', 'Height of the paws above the tread during a step.'),
  bounce: range('Wall bounce', .34, 0, .9, '×', 'Amount of speed reflected by a wall.', true),
  bump: range('Bump wobble', 1, 0, 2, '×', 'Side kick from collisions and hard landings.'),
  shock: range('Impact shake', 1, 0, 2, '×', 'Camera shake on landing and hitting obstacles.'),
  squash: range('Squash and stretch', 1, 0, 2, '×', 'Compression on impact and extension on takeoff.', true),
  settle: range('Return spring', 1, .25, 2.5, '×', 'How quickly the mouse and wheel regain their shape.'),
  crouch: range('Charge crouch', 1, 0, 1.4, '×', 'How low the mouse crouches before a jump.'),
  landing: toggle('Landing ring', false, 'Show a white ring under the ride in the air to help line up landings.'),
  ears: range('Ear bounce', 1, 0, 1.8, '×', 'Flex of the ears in response to running and jumping.'),
  tail: range('Tail swing', 1, 0, 2, '×', 'Side-to-side swing of the tail.'),
  distance: range('Camera distance', 5.76 * CM, 3 * CM, 12 * CM, 'cm', 'Follow distance at rest. Scroll over the hall to zoom.', false, .25),
  height: range('Camera height', 2.16 * CM, .9 * CM, 6 * CM, 'cm', 'Height of the camera above the rolling surface.', false, .25),
  fov: range('Field of view', 52, 38, 86, '°', 'Vertical viewing angle at rest.'),
  zoom: range('Speed pullback', 1, 0, 2, '×', 'Widen the view and pull back when running fast.'),
  follow: range('Follow speed', 1, .2, 3, '×', 'Camera response when you change speed or direction.'),
  inertia: range('Camera inertia', 1, 0, 2.5, '×', 'How far the camera trails a start, a skid or a sudden stop.'),
  aim: range('Aim height', 24, 10, 42, 'cm', 'Lift the point the camera looks at above the hub.'),
  sensitivity: range('Look sensitivity', 1, .2, 3, '×', 'Adjust how quickly the camera turns around the mouse.'),
  autoCam: toggle('Follow forward turns', false, 'Bring the camera behind the wheel when running forward.'),
  exposure: range('Exposure', 1, .4, 2.2, '×', 'Brightness of the hall after lighting.'),
  lamps: range('Lamplight', 1, 0, 2, '×', 'Intensity of the amber pendant lights.'),
  wet: range('Wet stone', 1, 0, 1.65, '×', 'Strength of reflected lights and scenery in puddles.'),
  glow: range('Bloom', 1, 0, 2, '×', 'Soft glow around bright lights.'),
  blur: range('Speed blur', .5, 0, 1.5, '×', 'Peripheral motion blur as the wheel accelerates.'),
};
export const GROUPS = {
  Main: 'motion body steps slope arc start buildup wobble limit tipping jump gravity air side speed turn',
  Wobble: 'wobble limit tipping spring damping recovery',
  Jump: 'jump gravity charge tap crouch landing',
  Air: 'air side airTurn gravity',
  Speed: 'speed force start buildup brake drag',
  Turning: 'turn response reverse grip slope arc',
  Feet: 'footTurn footForce pivot stride lift steps',
  Bumps: 'bounce bump shock',
  Squash: 'squash settle crouch',
  Mouse: 'motion body steps ears tail',
  Camera: 'distance height aim fov zoom follow inertia sensitivity autoCam shock',
  Light: 'exposure lamps wet glow blur',
};
for (const k in GROUPS) GROUPS[k] = GROUPS[k].split(' ');

const clean = (f, v) => {
  if (typeof f.value === 'boolean') return typeof v === 'boolean' ? v : f.value;
  if (!Number.isFinite(v)) return f.value;
  if (f.choices) return Number.isInteger(v) && f.choices[v] ? v : f.value;
  return +Math.max(f.min, Math.min(f.max, Math.round(v / f.step) * f.step)).toFixed(3);
};
export class Tuning {
  constructor(data = null, ride = 0) {
    this.ride = rideIndex(ride);
    this.all = {};
    this.local = RIDES.map(() => ({}));
    this.values = {};
    for (const [key, f] of Object.entries(FIELDS)) {
      if (data?.all?.[key] !== undefined) this.all[key] = clean(f, data.all[key]);
      if (f.scoped) this.local.forEach((settings, i) => {
        const v = data?.local?.[i]?.[key];
        if (v !== undefined) settings[key] = clean(f, v);
      });
    }
    this.refresh();
    this.saved = this.serialize();
  }
  base(key, i = this.ride) {
    if (key === 'limit') return RIDES[i].tip;
    if (key === 'squash' && i === 2) return 1.24;
    return FIELDS[key].value;
  }
  refresh() {
    for (const key in FIELDS)
      this.values[key] = this.local[this.ride][key] ?? this.all[key] ?? this.base(key);
  }
  select(i) { this.ride = rideIndex(i); this.refresh(); }
  scoped(key) { return this.local[this.ride][key] !== undefined; }
  change(key, value) {
    const f = FIELDS[key];
    const local = this.scoped(key);
    const target = local ? this.local[this.ride] : this.all;
    target[key] = clean(f, value);
    if (!local && target[key] === f.value && !RIDES.some((_, i) => this.base(key, i) !== f.value))
      delete target[key];
    this.refresh();
  }
  scope(key, local) {
    if (!FIELDS[key].scoped || this.scoped(key) === local) return;
    if (local) this.local[this.ride][key] = this.values[key];
    else {
      const v = this.values[key];
      delete this.local[this.ride][key];
      if (v !== (this.all[key] ?? this.base(key))) this.change(key, v);
    }
    this.refresh();
  }
  reset(key) {
    if (!key) { this.all = {}; this.local = RIDES.map(() => ({})); }
    else if (this.scoped(key)) delete this.local[this.ride][key];
    else delete this.all[key];
    this.refresh();
  }
  changed(key) { return this.scoped(key) || key in this.all; }
  serialize() {
    // Identical edits in a different order are still the same saved profile.
    const ordered = (data) => Object.fromEntries(Object.entries(data).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0));
    return JSON.stringify({ all: ordered(this.all), local: this.local.map(ordered) });
  }
  get dirty() { return this.saved !== this.serialize(); }
}
