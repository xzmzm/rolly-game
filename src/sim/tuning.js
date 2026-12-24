// Everything the debug menu can change: what it is called, what it means,
// how far it goes, and what it is worth for each thing you can ride.
// Lengths are centimetres here (one world unit is one metre); the simulation converts.
export const THINGS = [
  { id: 'cap', name: 'Bottle cap', dot: '#dd2430', px: 11, R: .45, HW: .155, recess: .25, crumb: 'grit', d: { pushStart: .3, pushBuild: 1.1, top: 720, push: 900, turn: 200, jump: 95, balance: .86, squash: .5 } },
  { id: 'lid', name: 'Peanut butter lid', dot: '#3478c6', px: 14, R: .64, HW: .2, recess: .32, crumb: 'grit', d: { pushStart: .3, pushBuild: 1.1, top: 780, push: 820, turn: 180, jump: 110, balance: 1, squash: .6 } },
  { id: 'donut', name: 'Donut', dot: '#f4a3b8', px: 16, R: .78, HW: .29, recess: 0, crumb: 'crumb', d: { pushStart: .25, pushBuild: 1.1, top: 840, push: 740, turn: 165, jump: 125, balance: 1.08, squash: 1.5 } },
  { id: 'tin', name: 'Butter cookie tin', dot: '#8a4fb0', px: 21, R: 1, HW: .34, recess: 0, crumb: 'cookie', d: { pushStart: .22, pushBuild: .95, top: 900, push: 640, turn: 145, jump: 115, balance: 1.2, squash: .35 } },
  { id: 'cheese', name: 'Big cheese wheel', dot: '#f0c860', px: 24, R: 1.3, HW: .53, recess: 0, crumb: 'cheese', d: { pushStart: .2, pushBuild: .8, top: 960, push: 540, turn: 120, jump: 105, balance: 1.35, squash: .8 } },
];
export const TABS = ['Main', 'Wobble', 'Jump', 'Air', 'Speed', 'Turning', 'Feet', 'Bumps', 'Squash', 'Mouse', 'Camera', 'Changed'];

// k: key, t: tab, n: name, u: unit, r: [lowest, highest], d: default ('*' = differs per thing), m: also on Main, h: hint
export const PARAMS = [
  { k: 'wiggle', t: 'Mouse', m: 1, n: 'Body wiggle', pick: ['Calm', 'Calm body', 'Lively'], d: 1, h: 'Calm: hands, feet and body all slower. Calm body: quick feet, the rest calm. Lively: everything wiggles.' },
  { k: 'bodyMoves', t: 'Mouse', m: 1, n: 'Body moves', u: 'x', r: [0, 1.5], d: 1, h: 'How far body, head, hands, ears and tail swing, on top of the choice. 0 = holds quite still.' },
  { k: 'stepSpeed', t: 'Mouse', m: 1, n: 'Step speed', u: 'x', r: [.3, 1.5], d: 1, h: 'How quick the feet are, on top of the choice. Slower feet take longer steps.' },
  { k: 'gripSlope', t: 'Speed', m: 1, n: 'Full grip on slopes up to', u: '°', r: [20, 85], d: 50, h: 'Steeper than this and the wheel starts to slide instead of climbing.' },
  { k: 'gripArc', t: 'Speed', m: 1, n: 'Grippy part of the wheel', u: '°', r: [30, 180], d: 180, h: 'How much of the rim holds on. A small part slips when the wheel meets an edge high up.' },
  { k: 'pushStart', t: 'Speed', m: 1, n: 'Push at the start', u: 'x', r: [.05, 1], d: '*', h: 'How hard the first steps push, compared with a full run.' },
  { k: 'pushBuild', t: 'Speed', m: 1, n: 'Push builds up', u: 'x', r: [.2, 4], d: '*', h: 'How fast the push grows from the first steps to a full run.' },
  { k: 'wobble', t: 'Wobble', m: 1, n: 'Wobble sensitivity', u: 'x', r: [0, 3], d: 1, h: 'How much bumps, landings and sharp turns rock the wheel from side to side.' },
  { k: 'tipAngle', t: 'Wobble', m: 1, n: 'Max angle before tip', u: '°', r: [20, 70], d: 41, h: 'Lean further than this and the wheel falls flat.' },
  { k: 'canFall', t: 'Wobble', m: 1, n: 'Can fall over', on: 1, d: true, h: 'Off: the wheel leans as far as it may, but never falls.' },
  { k: 'jumpBoost', t: 'Jump', m: 1, n: 'Jump boost', u: 'x', r: [.3, 3.5], d: 1, h: 'Makes every jump higher or lower, whatever you ride.' },
  { k: 'gravity', t: 'Jump', m: 1, n: 'Gravity', u: 'x', r: [.3, 2.5], d: 1, h: 'How hard everything is pulled down. Jumps keep their height and only get quicker or slower.' },
  { k: 'airAcc', t: 'Air', m: 1, n: 'Air acceleration', u: 'cm/s²', r: [0, 2700], d: 350, h: 'How much you can still speed up or brake in the air.' },
  { k: 'airSide', t: 'Air', m: 1, n: 'Air sideways movement', u: 'cm/s²', r: [0, 2800], d: 450, h: 'How much you can still drift left and right in the air.' },
  { k: 'squashAll', t: 'Squash', m: 1, n: 'Squash and stretch', u: 'x', r: [0, 3], d: 1, h: 'How rubbery wheel and mouse look when they land and jump.' },

  { k: 'balance', t: 'Wobble', n: 'Balance', u: 'x', r: [.3, 3], d: '*', h: 'How firmly the wheel is pulled back upright.' },
  { k: 'damp', t: 'Wobble', n: 'Settles down', u: 'x', r: [.1, 3], d: 1, h: 'How quickly rocking dies away. Low = keeps swinging.' },
  { k: 'idleSway', t: 'Wobble', n: 'Sway when standing', u: 'x', r: [0, 4], d: 1, h: 'How much the wheel rocks when it is not rolling.' },
  { k: 'leanTurn', t: 'Wobble', n: 'Lean into turns', u: 'x', r: [0, 2], d: 1, h: 'How far the wheel leans for a turn. More looks bold and falls sooner.' },
  { k: 'sit', t: 'Wobble', n: 'Sits after a fall', u: 's', r: [.2, 4], d: 1.15, h: 'How long the mouse sulks before it hops back up. Any key gets it up sooner.' },

  { k: 'jump', t: 'Jump', n: 'Full jump height', u: 'cm', r: [20, 400], d: '*', h: 'How high a fully charged jump goes.' },
  { k: 'tap', t: 'Jump', n: 'Short jump', u: '%', r: [5, 100], d: 30, h: 'How high a quick tap goes, compared with a full jump.' },
  { k: 'charge', t: 'Jump', n: 'Time to charge', u: 's', r: [.1, 2], d: .55, h: 'How long you hold the jump for its full height.' },
  { k: 'chargeSlow', t: 'Jump', n: 'Push while charging', u: 'x', r: [0, 1], d: .55, h: 'How hard the mouse can still run while it crouches.' },
  { k: 'coyote', t: 'Jump', n: 'Late jump', u: 's', r: [0, .4], d: .12, h: 'How long after rolling off an edge you can still jump.' },

  { k: 'airTurn', t: 'Air', n: 'Turning in the air', u: 'x', r: [0, 2], d: .55, h: 'How fast you can turn in the air, compared with the ground.' },
  { k: 'airDrag', t: 'Air', n: 'Air drag', u: '%/s', r: [0, 100], d: 3, h: 'How much speed the air takes away each second.' },
  { k: 'fallFast', t: 'Air', n: 'Falls faster than it rises', u: 'x', r: [1, 2.5], d: 1.18, h: 'Extra pull on the way down. Makes jumps feel snappier.' },

  { k: 'top', t: 'Speed', n: 'Top speed', u: 'cm/s', r: [100, 2400], d: '*', h: 'How fast the mouse can run on flat ground. Slopes can make it faster.' },
  { k: 'push', t: 'Speed', n: 'Full push', u: 'cm/s²', r: [100, 3000], d: '*', h: 'How hard a full run speeds the wheel up.' },
  { k: 'brake', t: 'Speed', n: 'Turning round', u: 'cm/s²', r: [100, 3000], d: 980, h: 'How hard the mouse stops the wheel when you run the other way.' },
  { k: 'coast', t: 'Speed', n: 'Rolls on', u: 'cm/s²', r: [0, 600], d: 95, h: 'How fast the wheel slows down by itself when you let go. 0 = never.' },

  { k: 'turn', t: 'Turning', n: 'Turning speed', u: '°/s', r: [30, 400], d: '*', h: 'How fast the wheel turns when it rolls slowly.' },
  { k: 'turnFast', t: 'Turning', n: 'At top speed', u: '%', r: [10, 150], d: 58, h: 'How much of that is left at top speed.' },
  { k: 'turnBuild', t: 'Turning', n: 'Reacts', u: 'x', r: [.2, 4], d: 1, h: 'How quickly a turn begins and ends.' },
  { k: 'side', t: 'Turning', n: 'Sideways grip', u: 'x', r: [.05, 3], d: 1, h: 'Low = the wheel drifts through turns like on ice.' },
  { k: 'keep', t: 'Turning', n: 'Keeps speed in turns', u: '%', r: [0, 100], d: 85, h: 'How much of the speed a turn hands on.' },

  { k: 'stride', t: 'Feet', n: 'Step length', u: 'x', r: [.3, 1.6], d: 1, h: 'How far each foot reaches.' },
  { k: 'lift', t: 'Feet', n: 'Step height', u: 'x', r: [0, 2.5], d: 1, h: 'How high each foot lifts.' },
  { k: 'footPush', t: 'Feet', n: 'One foot pushes', u: 'cm/s', r: [0, 400], d: 110, h: 'The kick from a single step with Q or E.' },
  { k: 'footTurn', t: 'Feet', n: 'One foot turns', u: '°', r: [0, 60], d: 14, h: 'How far a single step with Q or E swings the wheel round.' },

  { k: 'bump', t: 'Bumps', n: 'Feels the floor', u: 'x', r: [0, 4], d: 1, h: 'How much the gaps between the stones shake the wheel.' },
  { k: 'bounce', t: 'Bumps', n: 'Bounces', u: '%', r: [0, 90], d: 12, h: 'How much of a hard landing comes back up.' },
  { k: 'wallBounce', t: 'Bumps', n: 'Bounces off walls', u: '%', r: [0, 100], d: 30, h: 'How much speed comes back from a wall.' },
  { k: 'knock', t: 'Bumps', n: 'Knocked over at', u: 'cm/s', r: [100, 2000], d: 640, h: 'Hit something faster than this and the wheel falls over.' },

  { k: 'squash', t: 'Squash', n: 'How soft it is', u: 'x', r: [0, 4], d: '*', h: 'A donut gives, a tin does not.' },
  { k: 'squashSpring', t: 'Squash', n: 'Springs back', u: 'x', r: [.3, 3], d: 1, h: 'How quickly the shape comes back.' },
  { k: 'squashDamp', t: 'Squash', n: 'Stops jiggling', u: 'x', r: [.1, 3], d: 1, h: 'Low = jiggles for longer.' },

  { k: 'ears', t: 'Squash', n: 'Floppy ears', u: 'x', r: [0, 3], d: 1, h: 'How much the ears swing with every hop.' },
  { k: 'arms', t: 'Wobble', n: 'Arms out for balance', u: 'x', r: [0, 2], d: 1, h: 'How far the arms go out when the wheel leans.' },

  { k: 'camDist', t: 'Camera', n: 'Distance', u: 'cm', r: [200, 1200], d: 440, h: 'How far behind the mouse the camera stays. The wheel also scrolls it.' },
  { k: 'camHeight', t: 'Camera', n: 'Looks at height', u: 'cm', r: [0, 300], d: 82, h: 'How far above the wheel the camera aims.' },
  { k: 'camFov', t: 'Camera', n: 'Field of view', u: '°', r: [30, 110], d: 60, h: 'Wide shows more hall, narrow brings it closer.' },
  { k: 'camSpeed', t: 'Camera', n: 'Pulls back with speed', u: 'x', r: [0, 3], d: 1, h: 'How far the camera falls behind when you roll fast.' },
  { k: 'camSmooth', t: 'Camera', n: 'Follows', u: 'x', r: [.2, 4], d: 1, h: 'Low = lazy camera, high = glued to the mouse.' },
  { k: 'camTurn', t: 'Camera', n: 'Swings behind you', u: 'x', r: [0, 3], d: .5, h: 'How much the camera turns along when you do not move it yourself. 0 = never.' },
  { k: 'camSens', t: 'Camera', n: 'Mouse speed', u: 'x', r: [.1, 4], d: 1, h: 'How far the view turns when you move the mouse.' },
  { k: 'camBlur', t: 'Camera', n: 'Motion blur', u: 'x', r: [0, 2], d: 1, h: 'Smears the hall when the view swings round.' },
  { k: 'camShake', t: 'Camera', n: 'Shake', u: 'x', r: [0, 3], d: 1, h: 'How much hard landings rattle the view.' },
];
const BY = Object.fromEntries(PARAMS.map((p) => [p.k, p]));

export class Tune {
  constructor(saved) { this.i = 0; this.v = {}; this.one = {}; this.dirty = false; this.load(saved); }
  load(s) {
    this.v = {}; this.one = {};
    for (const [k, x] of Object.entries(s?.v || {})) { // ignore anything an older version saved that no longer fits
      const p = BY[k]; if (!p) continue; const ok = (y) => (p.r ? Number.isFinite(y) : p.pick ? Number.isInteger(y) && y >= 0 && y < p.pick.length : typeof y === 'boolean');
      if (p.d === '*') { const m = {}; for (const t of THINGS) if (ok(x?.[t.id])) m[t.id] = x[t.id]; if (Object.keys(m).length) this.v[k] = m; } else if (ok(x)) this.v[k] = x;
    }
    for (const k of Object.keys(s?.all || {})) if (BY[k]?.d === '*') this.one[k] = true;
  }
  save() { this.dirty = false; return structuredClone({ v: this.v, all: this.one }); }
  def(k, i = this.i) { const p = BY[k]; return p.d === '*' ? THINGS[i].d[k] : p.d; }
  get(k, i = this.i) { const p = BY[k], x = this.v[k]; return p.d === '*' ? x?.[THINGS[i].id] ?? THINGS[i].d[k] : x ?? p.d; }
  forAll(k) { return !!this.one[k]; }
  set(k, val) {
    const p = BY[k]; this.dirty = true;
    if (p.d !== '*') { if (val === p.d) delete this.v[k]; else this.v[k] = val; return; }
    const m = this.v[k] ||= {}; THINGS.forEach((t, i) => { if (i === this.i || this.one[k]) { if (val === t.d[k]) delete m[t.id]; else m[t.id] = val; } }); if (!Object.keys(m).length) delete this.v[k];
  }
  scope(k, all) { if (all) { this.one[k] = true; this.set(k, this.get(k)); } else { delete this.one[k]; this.dirty = true; } }
  changed(k) { const p = BY[k]; return p.d === '*' ? this.v[k]?.[THINGS[this.i].id] !== undefined : this.v[k] !== undefined; }
  reset(k) { this.set(k, this.def(k)); if (this.one[k]) { delete this.v[k]; delete this.one[k]; } }
  resetAll() { this.v = {}; this.one = {}; this.dirty = true; }
}
