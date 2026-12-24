// Poses for the hall. All paw targets are relative to the crown of the
// tread. The leg and arm chains in Mouse solve the final reach.
import { MathUtils } from 'three';
const { lerp, clamp, smoothstep: smooth } = MathUtils;
const TAU = 2 * Math.PI;
function blend(pose, next, k) {
  for (const key in next) pose[key] = lerp(pose[key], next[key], k);
}

// The rider counterbalances small wobbles. At the limit the torso
// travels with the edge while the planted paw retains the tread angle.
export const bankFollow = angle => .44 + .41 * smooth(Math.abs(angle), .16, .68);

export function stance(P, st, time, glance) {
  const { tuning: t, phase, flat, impact, single } = st;
  const run = smooth(Math.abs(st.v), .16, 3.5);
  const dash = smooth(Math.abs(st.v), 6, 16);
  const reach = Math.min(.142, st.half * .52);
  const wiggle = t.body * [.36, .78, 1.28][t.motion];
  const lean = st.lean * (1 - flat);
  const ankle = lean * (1 - bankFollow(st.lean));
  const brace = clamp(Math.max(st.brace, st.wob, Math.abs(lean) * 1.17) + st.pivot * .3, 0, 1);
  const stride = Math.min(st.radius * .37, .212) * run * t.stride * (1.16 - .16 * t.steps);
  const swing = Math.cos(phase) * run * wiggle;
  const sway = Math.sin(phase - .18) * run * wiggle;
  const rise = Math.sin(phase * 2 - 1.05) * run * wiggle;
  const pitch = -.08 * run - .14 * dash - .18 * st.push + .29 * st.brake;
  const breathing = Math.sin(time * 3.14) * .01;
  // Shift weight across the crown before releasing the other foot.
  // The loaded paw still pushes, but keeps skimming the tread.
  const bank = Math.sign(lean) * smooth(Math.abs(lean), .11, .54);
  const load = lerp(bank, Math.sign(single), Math.abs(single)) * (1 - flat);
  Object.assign(P, {
    hx: sway * .039 - .044 * lean,
    hy: -.014 + breathing - .054 * run + rise * .033 - .036 * brace - .1 * impact,
    hz: .02 * run + .032 * st.push - .054 * st.brake,
    hp: .74 * pitch - .32 * impact, cp: pitch + .057 * rise - .44 * impact,
    np: -.035 + .065 * rise - .25 * impact + .082 * st.brake,
    ny: st.showcase ? -.26 + .13 * glance : -.39 * st.steer + .09 * swing + glance * (1 - run) * .42,
    nr: .26 * lean - .073 * sway + .085 * st.pivot,
    tw: .23 * swing + .135 * st.steer,
    ro: .36 * lean - .125 * sway,
    tail: .12 + .15 * dash + .32 * st.brake,
    ear: -.08 + .16 * dash + .105 * rise + .18 * impact,
  });
  for (const side of [-1, 1]) {
    const k = side < 0 ? 'l' : 'r', foot = 'f' + k;
    // Stance follows the moving contact. During recovery the toes tuck
    // back first, then reach over the crown for the next plant.
    const f = (phase / TAU + (side < 0 ? .5 : 0)) % 1;
    const plant = lerp(.58, .43, dash);
    const step = smooth(f, plant, 1);
    const lift = Math.sin(Math.PI * clamp((f - plant) / (1 - plant), 0, 1));
    const raised = Math.max(0, -side * load);
    const planted = Math.max(0, side * load);
    const flex = lift * run * (1 - .93 * planted);
    const toe = f < plant ? f / plant : 1 - step;
    P[foot + 'x'] = side * lerp(reach, .336, raised);
    P[foot + 'y'] = lerp(.155 * flex * t.lift - side * reach * Math.tan(ankle), .153, raised);
    P[foot + 'z'] = lerp((2 * toe - 1) * stride * (1 - .7 * planted) - .015, -.13, raised);
    P[foot + 'p'] = lerp(-flex * (.83 - step * 1.07), .46, raised);
    P[foot + 'r'] = -ankle + side * raised * .48;
    P[k + 'x'] = side * lerp(.38 - .057 * run, .56, brace);
    P[k + 'y'] = .39 + breathing + .072 * run + .045 * side * swing +
      .19 * brace - side * (.3 * lean + .081 * single) - .1 * impact;
    P[k + 'z'] = -.068 + pitch * .48 + .21 * side * swing * (1 - .72 * brace) +
      .048 * Math.sin(time * 2.6 + side) * (1 - run) + .09 * brace;
  }

  // A quick crossing step lets the torso lead a reversal. Keep one
  // foot low while the other clears the crown.
  if (st.turnStep > 0) {
    const f = 1 - st.turnStep, side = st.turnSide;
    const up = Math.sin(Math.PI * f);
    const lead = .178 * smooth(f, 0, .19) * (1 - smooth(f, .45, .64));
    const trail = .164 * smooth(f, .36, .58) * (1 - smooth(f, .79, 1));
    blend(P, {
      hy: .064 * up - .034, hx: 0, tw: side * -.32, ny: -side * .41,
      lx: -.49, rx: .49, ly: .63, ry: .63, lz: .16 * side, rz: -.16 * side,
      fly: side > 0 ? lead : trail, fry: side > 0 ? trail : lead,
      flz: -.045 * side, frz: .045 * side, tail: .45, ear: -.17,
    }, smooth(up, 0, .6));
  }

  // Climb down astride the tread, then wrap all four paws around it.
  // Aim separately from the chest so the nose stays clear of the rim.
  if (st.tuck > .001) {
    const curl = smooth(Math.max(st.duck, st.tuck * t.crouch), .03, 1);
    const loaded = Math.max(st.duck * .76, Math.min(1, st.charge * t.crouch));
    const arm = Math.min(.40, st.half + .012);
    const feet = Math.min(.30, st.half + .015);
    const wide = smooth(st.half, .29, .5);
    const lookUp = smooth(st.vy, -1, 12);
    const clasp = -.185 - .036 * loaded + .28 * wide;
    blend(P, {
      hx: 0, hy: -.12 - .024 * loaded - .036 * impact,
      hz: .152 + .06 * loaded, hp: -1.47 - .12 * loaded, cp: -1.78 - .12 * loaded,
      np: -.127 - .23 * loaded + .16 * lookUp - .18 * impact,
      ny: -.17 * st.steer, nr: .12 * lean, ro: .1 * lean, tw: 0,
      lx: -arm, rx: arm, ly: clasp, ry: clasp, lz: -.20, rz: -.20,
      flx: -feet, frx: feet, fly: -.035 + .11 * wide, fry: -.035 + .11 * wide,
      flz: .291, frz: .291, flp: -.91, frp: -.91, flr: -.5, frr: .5,
      tail: 1, ear: .18 + loaded * .55,
    }, curl);
  } else if (st.air) {
    // A ramp crest without a charge is a balancing act.
    blend(P, { lx: -.55, rx: .55, ly: .83, ry: .83, lz: -.14, rz: -.14,
      fly: .12, fry: .094, flz: .12, frz: -.08, ear: -.15, tail: .56 }, .87);
  }
  if (st.tip) {
    const f = st.tip.progress, side = st.tip.side;
    const reachUp = smooth(f, .72, .84) * (1 - smooth(f, .89, 1));
    const tumble = smooth(f, 0, .15) * (1 - smooth(f, .21, .33));
    const seated = smooth(f, .2, .3) * (1 - smooth(f, .71, .815));
    blend(P, { lx: -.53, rx: .53, ly: .87, ry: .87, flz: -.20, frz: -.2,
      fly: .142, fry: .142, hy: .02, hp: .18, cp: .1, ro: -.25 * side,
      nr: .16 * side, ear: -.44, tail: .6 }, Math.max(tumble, reachUp) * (1 - st.duck));
    blend(P, { hx: 0, hy: -.146, hz: .008, hp: -.16, cp: .085, np: -.19,
      nr: -.13 * side + .11 * Math.sin(time * 5), ny: .31 * side * Math.sin(time * 3),
      flz: -.15, frz: -.15, fly: .044, fry: .044, lx: -.33, rx: .33,
      ly: .195, ry: .195, lz: -.075, rz: -.075, ear: -.6, tail: .25, ro: .1 * side }, seated);
  }
}
