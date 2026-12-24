// Input choreography for a local comparison. Nothing here is required by
// the game. The reference offsets are seconds, the durations are at 30 fps.
// Only starting position, facing, the tuning panel settings, camera angles
// and controls are specified. All subsequent motion comes from the build.
const pi = Math.PI;
export const shots = [
  { title: 'Push & coast', ref: 21, length: 120, ride: 1, x: 0, z: 49, yaw: 0 },
  { title: 'Charged jump', ref: 84.8, length: 141, ride: 3, x: 6.8, z: 65.6,
    yaw: -pi, runup: 94, slow: true },
  { title: 'Quick hops', ref: 100.3, length: 105, ride: 3, x: 0, z: 35, yaw: 1.04, slow: true },
  { title: 'Edge pivot', ref: 115.3, length: 135, ride: 2, x: -14, z: -35,
    heading: pi, yaw: pi - .16, distance: 160, reverse: true, slow: true },
  { title: 'Camera orbit', ref: 129, length: 162, ride: 2, x: -7.3, z: 80.5,
    yaw: -.23, distance: 159, reverse: true, runup: 96, slow: true },
  { title: 'Changing direction', ref: 138.8, length: 114, ride: 2, x: .8, z: 43,
    yaw: .1, slow: true, runup: 68, reverse: true, distance: 152 },
  { title: 'Fall & recover', ref: 144.6, length: 168, ride: 2, x: -13, z: -21,
    heading: pi, yaw: pi + .67, slow: true },
];

export const frames = shots.reduce((n, s) => n + s.length, 0);
export const fps = 30;

export function inputAt(index, t) {
  const ease = (a, b) => {
    const f = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return f * f * (3 - 2 * f);
  };
  let keys = '', yaw = shots[index].yaw, pitch = 0;
  switch (index) {
    case 0:
      keys = t < 18 ? '' : t < 43 ? 'W' : t < 54 ? 'Q' : t < 78 ? '' : t < 88 ? 'E' : '';
      yaw = -.57 * ease(45, 68) + .34 * ease(73, 119);
      break;
    case 1:
      keys = 'QE';
      if ((t >= 30 && t < 54) || (t >= 89 && t < 91) || (t >= 108 && t < 110) ||
          (t >= 126 && t < 128)) keys += 'J';
      yaw += .31 * ease(38, 66) - .31 * ease(66, 89);
      pitch -= .067 * ease(22, 51);
      break;
    case 2:
      if ([33, 49, 65, 81].includes(t)) keys = 'J';
      yaw = .63 + .60 * ease(6, 20);
      pitch = .096 - .15 * ease(7, 22);
      break;
    case 3:
      keys = t < 20 ? 'W' : t < 47 ? 'Q' : t < 56 ? '' : t < 132 ? 'E' : '';
      yaw -= .57 * ease(19, 45) - .11 * ease(45, 57);
      break;
    case 4:
      keys = t < 111 ? 'QE' : '';
      yaw += .81 * ease(8, 31) - .9 * ease(85, 102);
      pitch += .14 * ease(14, 35) - .11 * ease(75, 99);
      break;
    case 5:
      yaw -= 1.67 * ease(21, 35) + 1.04 * ease(54, 81);
      keys = t < 15 ? 'QE' : t < 30 ? 'S' : t < 44 ? 'A' : t < 54 ? 'D' : t < 61 ? 'A' : '';
      break;
    case 6:
      yaw -= 2.14 * ease(22, 40) + .15 * ease(76, 88);
      keys = t < 71 ? '' : t < 102 ? 'QE' : t < 124 ? 'W' : t < 145 ? '' : 'QE';
      break;
  }
  return { keys, yaw, pitch };
}
