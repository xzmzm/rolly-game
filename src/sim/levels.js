import { Builder } from './builder.js';

const LEVELS = [
  {
    id: 'gouda', name: 'Gouda Morning', theme: 'morning', tag: 'Find your feet. All four of them.', par: [26, 34, 48],
    build(L) {
      L.cp(0, 5); L.hint(['W'], 'run on the wheel', 0, 5, 7).hint(['Space'], 'jump. Hold for higher', 0, 14, 5);
      L.plat({ w: 13, l: 19, fence: 'lrb', lamps: 'f', with: (b) => b.row(0, 9, 15, 3) });
      L.gap(4.4, 0, { cheese: 3 }).plat({ w: 10, l: 10, stripe: 'yellow', with: (b) => b.row(0, 3, 7, 2).hint(['A', 'D'], 'lean to steer', 0, 4, 5) });
      L.gap(5, .3, { cheese: 3 }).plat({ w: 9, l: 9, stripe: 'blue', side: 1 });
      L.gap(5.6, .3, { cheese: 3 }).plat({ w: 9, l: 9, stripe: 'red', side: -1.5, with: (b) => b.hint(['S'], 'turn around and run back', 0, 6, 5) });
      L.gap(4.2, 0, { cheese: 3 }).plat({ w: 17, l: 18, stripe: 'blue', fence: 'lf', exit: 'r', at: .55, lamps: 'f', with: (b) => { b.cp(0, 7, 6, -45); b.row(-5, 5, 13, 4); b.au(-6, 15.5); } });
      // block steps, straight from the video
      L.step(1.5, { w: 11, l: 11, stripe: 'blue', with: (b) => b.row(0, 3, 7, 3) }).step(1.6, { w: 10, l: 11, stripe: 'red', with: (b) => b.row(0, 3, 7, 3).hint(['Space', 'Space'], 'jump, then flip for extra air', 0, 4, 6) });
      L.step(1.9, { w: 14, l: 14, stripe: 'red', fence: 'fr', exit: 'l', at: .6, lamps: 'f', with: (b) => { b.cp(0, 7, 5, 45); b.ch([4, 11], [5, 9]); } });
      // plank bridge
      L.beam(3.4, 14, { with: (b) => b.row(0, 2, 12, 5) }).plat({ w: 8, l: 7, stripe: 'yellow' }).beam(2.5, 13, { with: (b) => b.row(0, 2, 11, 5) });
      L.plat({ w: 14, l: 12, stripe: 'yellow', fence: 'lf', exit: 'r', at: .5, lamps: 'f', with: (b) => { b.cp(0, 5, 5, -45); b.au(-5, 4, 3.2); b.blocks(-5, 6.5, 1, 1.7); } });
      // obstacle yard
      L.plat({ w: 15, l: 26, stripe: 'red', noway: true, with: (b) => {
        b.way(0, 3); b.hurdle(-3.6, 7, 5).hurdle(3.6, 7, 5).way(0, 7); b.ch([0, 7]);
        b.bollard(-3, 12).bollard(0, 12.6).bollard(3, 12).way(1.5, 12.2).ch([1.5, 12], [-1.5, 12]);
        b.blocks(-4.5, 17, 3).blocks(5.2, 19, 2).way(1, 17).way(-1.6, 20.5).arch(-1.6, 22, 4.6).ch([-1.6, 22], [-1.6, 24]).way(-1.6, 25.2);
      } });
      L.c.addScaledVector(L.S, -1.6);
      L.gap(4.6, -.4, { cheese: 3 }).plat({ w: 12, l: 20, stripe: 'blue', fence: 'lr', with: (b) => { b.cp(0, 3, 5); b.hint(['Shift'], 'hold in a turn to drift, release to boost', 0, 5, 6); b.pins(0, 12, { fw: 6, fl: 8 }); b.boost(0, 6.5); } });
      L.ramp({ w: 6, l: 8, rise: 2.4 }).gap(9, -2.2, { cheese: 5, arc: 2.6 }).plat({ w: 14, l: 18, stripe: 'red', fence: 'lrf', lamps: 'f', noway: true, with: (b) => { b.way(0, 5); b.finish(0, 12); } });
    },
  },
  {
    id: 'swiss', name: 'Swiss Drop', theme: 'noon', tag: 'Downhill, full of holes.', par: [38, 49, 70],
    build(L) {
      L.cp(0, 4); L.plat({ w: 11, l: 13, fence: 'lrb', with: (b) => b.boost(0, 9.5).row(0, 7, 12, 3) });
      L.ramp({ w: 8, l: 18, rise: -5.5, stripe: 'yellow' });
      L.ribbon({ w: 7.5, lip: 1.5, segs: [{ l: 6 }, { l: 26, turn: 95, bank: 24, coins: 6, cs: 1 }, { l: 8 }, { l: 26, turn: -95, bank: -24, coins: 6, cs: -1 }, { l: 6 }] });
      L.plat({ w: 10, l: 12, stripe: 'red', with: (b) => { b.cp(0, 3); b.boost(0, 5); b.hint(['A', 'Space'], 'spin in the air. Land it for a boost', 0, 4, 6); } });
      L.ramp({ w: 6, l: 7, rise: 2.4, stripe: 'yellow' }).gap(13, -4.5, { cheese: 7, arc: 3.2, flip: 1 });
      L.plat({ w: 11, l: 15, stripe: 'blue', fence: 'l', exit: 'r', at: .7, lamps: 'f', with: (b) => { b.cp(0, 9, 6, -40); b.au(-4, 3, 4.6); } });
      // holes: skinny frames around nothing
      L.plat({ w: 9, l: 5, stripe: 'yellow', noway: true, with: (b) => b.way(0, 1).way(-2.9, 4) });
      { const c = L.c.clone(), y = L.yaw;
        for (const [i, side] of [-1, 1, -1].entries()) {
          L.c.copy(c); L.yaw = y; L.c.addScaledVector(L.F, i * 13);
          for (const k of [-1, 1]) { const p = L.pt(k * 3.2, 4.5); L.box(p.clone().add(L.F.multiplyScalar(0).setY(-.3)), L.yaw, 1.3, .3, 4.5); L.pieces.push({ type: 'plat', pos: p, yaw: L.yaw, w: 2.6, l: 9, th: .6, stripe: 'yellow', fence: '', style: 'beam' }); }
          L.row(side * 3.2, 1.5, 7.5, 4); L.way(side * 3.2, 1).way(side * 3.2, 8.5);
          const m = L.pt(0, 11); L.box(m.clone().setY(m.y - .3), L.yaw, 4.5, .3, 2); L.pieces.push({ type: 'plat', pos: m, yaw: L.yaw, w: 9, l: 4, th: .6, stripe: 'yellow', fence: '' });
          if (i === 1) L.au(0, 4.5, 1.2);
        }
        L.c.copy(L.pt(0, 13)); }
      L.ramp({ w: 8, l: 14, rise: -4, stripe: 'red' }).plat({ w: 10, l: 13, stripe: 'red', with: (b) => { b.cp(0, 2.5); b.trapTo(0, 9, 19.5, 3, 6); b.hint([], 'that is a mousetrap', 0, 3, 5); b.way(0, 9); } });
      L.gap(12, 3, { jump: false }); for (let i = 0; i < 4; i++) L.ch([0, -9 + i * 3, 2.6 + Math.sin(i / 3 * 3) * 1.4]);
      L.plat({ w: 11, l: 12, stripe: 'blue' });
      L.ramp({ w: 7, l: 16, rise: -5, stripe: 'yellow' });
      L.ribbon({ w: 7.5, lip: 1.6, segs: [{ l: 5 }, { l: 44, turn: -200, bank: -26, coins: 7, cs: -1.2, gold: .55, gs: 2.6 }, { l: 6 }] });
      L.plat({ w: 12, l: 24, stripe: 'red', fence: 'lr', with: (b) => { b.cp(0, 2.5, 5); b.boost(0, 6); b.pins(0, 13, { fw: 6, fl: 11 }); } });
      L.gap(6, -1, { cheese: 4 }).plat({ w: 14, l: 17, stripe: 'blue', fence: 'lrf', lamps: 'f', noway: true, with: (b) => { b.way(0, 4); b.finish(0, 11); } });
    },
  },
  {
    id: 'fondue', name: 'Fondue Loop', theme: 'fondue', tag: 'Melted cheese is sticky. Go upside down.', par: [46, 58, 80],
    build(L) {
      L.cp(0, 4); L.hint([], 'the gooey track holds you at any angle', 0, 8, 7);
      L.plat({ w: 11, l: 15, fence: 'lrb', with: (b) => b.boost(0, 11).row(0, 7, 14, 4) });
      L.ribbon({ w: 6, cheese: true, segs: [{ l: 12, coins: 5 }, { l: 48, pitch: 360, shift: 8, coins: 6 }, { l: 12, coins: 5 }] });
      L.plat({ w: 12, l: 13, stripe: 'yellow', with: (b) => { b.cp(0, 4); b.boost(0, 9); b.au(-4.5, 6.5, 2.8); } });
      L.ribbon({ w: 6.5, cheese: true, segs: [{ l: 10 }, { l: 34, wturn: 120, bank: 78, coins: 6 }, { l: 6 }, { l: 34, wturn: -120, bank: -78, coins: 6 }, { l: 8 }] });
      L.plat({ w: 12, l: 12, stripe: 'red', with: (b) => { b.cp(0, 4); b.boost(0, 8.5); } });
      // corkscrew
      L.ribbon({ w: 5.5, cheese: true, segs: [{ l: 8 }, { l: 44, roll: 360, coins: 5 }, { l: 10, coins: 5 }] });
      L.gap(6, -1, { cheese: 4 }).plat({ w: 11, l: 15, stripe: 'blue', fence: 'f', exit: 'l', at: .6, lamps: 'f', with: (b) => { b.cp(0, 7, 6, 45); b.crates(3.6, 6, 2, 2); b.au(4.2, 12.6); } });
      // wall climb, ceiling, and back down
      L.ribbon({ w: 7, lip: .6, cheese: true, segs: [{ l: 8 }, { l: 22, pitch: 90, coins: 6 }, { l: 12, coins: 5 }, { l: 22, pitch: 90, coins: 6 }, { l: 14, coins: 5, gold: .5, gs: 2.3 }, { l: 22, roll: 180, coins: 6 }, { l: 8 }] });
      L.plat({ w: 12, l: 12, stripe: 'yellow', with: (b) => { b.cp(0, 4); b.boost(0, 8.5); } });
      L.ribbon({ w: 6, cheese: true, segs: [{ l: 8 }, { l: 40, pitch: 360, shift: 7.5, coins: 6 }, { l: 17, coins: 5 }, { l: 40, pitch: 360, shift: 7.5, coins: 6 }, { l: 10 }] });
      L.gap(7, -1.5, { cheese: 4 }).plat({ w: 14, l: 18, stripe: 'red', fence: 'lrf', lamps: 'f', noway: true, with: (b) => { b.way(0, 5); b.finish(0, 12); } });
    },
  },
  {
    id: 'trap', name: 'Mousetrap Mile', theme: 'sunset', tag: 'Someone built all this to stop one mouse.', par: [56, 72, 100],
    build(L) {
      L.cp(0, 4); L.plat({ w: 12, l: 16, fence: 'lrb', with: (b) => b.row(0, 7, 13, 3) });
      L.gap(1.5).mover({ w: 7, l: 8, move: [0, 7, 0], period: 6 }); L.c.addScaledVector(L.F, 8.4);
      L.plat({ w: 9, l: 10, stripe: 'blue', with: (b) => b.cp(0, 4.5).row(0, 6.5, 9, 2) });
      L.beam(4.4, 24, { noway: true, with: (b) => { b.way(0, 1); for (let i = 0; i < 3; i++) { b.hammer(0, 6 + i * 6.2, { phase: i * .24, period: 3 }); b.way(0, 3.3 + i * 6.2, 0, { ham: b.ents.at(-1) }); b.ch([0, 9 + i * 6.2]); } b.way(0, 23); } });
      L.plat({ w: 13, l: 13, stripe: 'red', fence: 'fl', exit: 'r', at: .55, lamps: 'f', with: (b) => { b.cp(0, 6, 5, -45); b.au(-4.6, 10.5, 2.6); } });
      L.plat({ w: 15, l: 20, stripe: 'yellow', noway: true, with: (b) => { b.way(0, 1.5).way(-4.6, 6).way(-4.6, 11).way(0, 15.5).way(0, 19.1); b.spinner(0, 8.5, .75, { len: 7, speed: 1.05, tall: .26 }); b.ch([5.5, 5], [6, 8.5], [5.5, 12], [-5.5, 5], [-6, 8.5], [-5.5, 12]); b.hint(['Space'], 'hop the bars', 0, 1, 5); } });
      L.gap(4.6, 0, { cheese: 3 }).crumble(6, { w: 3.6, l: 3.2 }); L.row(0, -18, -2, 6);
      L.plat({ w: 11, l: 11, stripe: 'blue', with: (b) => b.cp(0, 3) });
      L.gap(1.2, 0, { jump: false }).seesaw({ l: 13, w: 3.8, ang: .2 }).gap(1.2, 0, { jump: false }).seesaw({ l: 13, w: 3.4, ang: -.2 }); L.gap(.8, 0, { jump: false });
      L.plat({ w: 12, l: 12, stripe: 'yellow', fence: 'fr', exit: 'l', at: .55, with: (b) => { b.cp(0, 5, 5, 45); b.crates(3.6, 9, 2, 2); b.au(4, 10.6); } });
      // windmill gate, then launchers
      L.plat({ w: 7, l: 20, stripe: 'red', noway: true, with: (b) => { b.way(0, 1).way(0, 6, 0, { mill: 1 }).way(0, 19); b.spinner(0, 10, 7.2, { axis: 'z', arms: 4, len: 7, inner: 1, speed: .95, thick: .3, tall: .95 }); b.row(0, 13, 18, 3); } });
      L.gap(4.5, 0, { cheese: 3 }).plat({ w: 9, l: 10, stripe: 'blue', with: (b) => { b.trapTo(0, 7, 11, 5.6, 8.2); b.way(0, 7); } });
      L.gap(4.5, 5.6, { jump: false }).plat({ w: 9, l: 11, stripe: 'blue', under: 'blocks', uh: 1.7, with: (b) => { b.cp(0, 5); b.row(0, 3, 9, 3); } });
      L.gap(1.4).mover({ w: 7, l: 7.5, move: [7, 6, 0], period: 6.6 }); L.c.addScaledVector(L.F, 7.4).addScaledVector(L.S, 7);
      L.plat({ w: 12, l: 26, stripe: 'red', fence: 'lr', with: (b) => { b.cp(0, 3); b.bumper(-3, 9).bumper(3, 9).bumper(0, 13.5).bumper(-3.4, 18).bumper(3.4, 18); b.ch([0, 9], [-2.6, 13.5], [2.6, 13.5], [0, 18]); b.way(0, 9).way(2.6, 13.5).way(0, 18.5); } });
      L.gap(6, .5, { cheese: 4 }).plat({ w: 14, l: 17, stripe: 'yellow', fence: 'lrf', lamps: 'f', noway: true, with: (b) => { b.way(0, 4); b.finish(0, 11); } });
    },
  },
  {
    id: 'yarn', name: 'Yarn Run', theme: 'night', tag: 'It is behind you.', par: [50, 64, 90],
    build(L) {
      const lamp = { lamps: 'lr' };
      L.cp(0, 4); L.plat({ w: 12, l: 16, fence: 'lrb', ...lamp, with: (b) => b.row(0, 8, 14, 3) }); L.hint(['W'], 'whatever happens, keep running', 0, -6, 8);
      L.yarn({ trigger: 4 });
      L.ramp({ w: 8, l: 14, rise: -3 }).plat({ w: 9, l: 26, ...lamp, with: (b) => { b.hurdle(0, 9, 8.6, .8).way(0, 5.6, 0, { jump: .2 }); b.row(0, 2, 5, 2).ch([0, 9, 1.6], [0, 13]); } });
      L.gap(5, 0, { cheese: 3 }).plat({ w: 9, l: 14, stripe: 'red', ...lamp, with: (b) => b.crates(0, 8, 5, 2) });
      L.ribbon({ w: 8, lip: 1.6, segs: [{ l: 5 }, { l: 24, turn: 80, bank: 20, coins: 6, cs: 1 }, { l: 6 }, { l: 24, turn: -80, bank: -20, coins: 6, cs: -1 }, { l: 5 }] });
      L.gap(5.5, -.6, { cheese: 3 }).plat({ w: 9, l: 12, stripe: 'blue', ...lamp, with: (b) => { b.boost(0, 4); b.au(0, 8, 2.7); } }).yarnEnd();
      L.gap(6, -1, { cheese: 4 }).plat({ w: 13, l: 15, stripe: 'yellow', ...lamp, fence: 'fl', exit: 'r', at: .6, with: (b) => { b.cp(0, 7, 6, -45); b.row(-4, 4, 11, 4); } });
      L.plat({ w: 10, l: 12, stripe: 'red', noway: true, with: (b) => b.way(0, 2).way(0, 11) }); L.yarn({ trigger: 9 });
      L.ramp({ w: 7, l: 16, rise: -4.5 }).plat({ w: 8, l: 20, stripe: 'red', ...lamp, noway: true, with: (b) => { b.blocks(-2.6, 6, 2).blocks(2.6, 13, 2).way(2, 4).way(2, 7).way(-2, 11.5).way(-2, 14).way(0, 19); b.ch([2, 6], [0, 9.5], [-2, 13]); } });
      L.gap(5, 0, { cheese: 3 }).crumble(4, { w: 4, l: 4 }).plat({ w: 8, l: 8, stripe: 'blue', ...lamp, with: (b) => b.boost(0, 4) });
      L.ramp({ w: 6, l: 7, rise: 2.4 }).gap(12, -4, { cheese: 6, arc: 3, flip: 1 }).plat({ w: 11, l: 18, stripe: 'red', ...lamp, with: (b) => { b.cp(0, 4); b.crates(0, 11, 6, 2); b.au(-4, 5, 0); } });
      L.ribbon({ w: 8, lip: 1.6, segs: [{ l: 5 }, { l: 40, turn: -170, bank: -26, coins: 7, cs: -1.2 }, { l: 6 }] }).yarnEnd();
      L.gap(6, -1, { cheese: 4 }).plat({ w: 14, l: 14, stripe: 'yellow', ...lamp, with: (b) => { b.cp(0, 5); b.row(0, 6, 12, 3); } }); L.yarn({ trigger: 8, speed: 11 });
      L.ramp({ w: 8, l: 20, rise: -6, stripe: 'yellow' }).plat({ w: 9, l: 20, ...lamp, stripe: 'red', with: (b) => { b.hurdle(0, 7, 8.6, .8).way(0, 3.4, 0, { jump: .22 }); } });
      L.beam(4, 14, { with: (b) => b.row(0, 2, 12, 4) }).plat({ w: 9, l: 9, stripe: 'blue', ...lamp, with: (b) => b.trapTo(0, 6, 20, 1, 4.6).way(0, 6) }).gap(13, 1, { jump: false }).plat({ w: 12, l: 24, stripe: 'red', ...lamp, with: (b) => { b.pins(0, 11, { fw: 6, fl: 12 }); b.au(5, 21, 0); } }).yarnEnd();
      L.gap(6.5, -.5, { cheese: 4 }).plat({ w: 14, l: 18, stripe: 'blue', fence: 'lrf', ...lamp, noway: true, with: (b) => { b.way(0, 5); b.finish(0, 12); } });
    },
  },
  {
    id: 'cat', name: 'Cat Nap', theme: 'dawn', tag: 'Shhh.', par: [63, 82, 115], cat: true,
    build(L) {
      L.cp(0, 4); L.plat({ w: 13, l: 16, fence: 'lrb', with: (b) => b.row(0, 8, 14, 3) }); L.hint([], 'mind the shadows', 0, -2, 7);
      L.gap(5, 0, { cheese: 3 }).plat({ w: 10, l: 30, stripe: 'red', noway: true, with: (b) => { b.way(0, 1); for (let i = 0; i < 3; i++) { b.paw(i % 2 ? 2 : -2, 7 + i * 8, { phase: i * .31, period: 4 }); b.way(i % 2 ? -3.2 : 3.2, 3.5 + i * 8, 0, { paw: b.ents.at(-1) }).way(i % 2 ? -3.2 : 3.2, 8 + i * 8); b.ch([i % 2 ? -3.2 : 3.2, 7 + i * 8]); } b.way(0, 29); } });
      L.gap(5.2, .4, { cheese: 3 }).plat({ w: 14, l: 13, stripe: 'blue', fence: 'fr', exit: 'l', at: .55, lamps: 'f', with: (b) => { b.cp(0, 6, 5, 45); b.au(5, 11, 0); } });
      L.beam(4.4, 25, { noway: true, with: (b) => { b.way(0, 1); b.hammer(0, 7, { period: 3 }).way(0, 4.2, 0, { ham: b.ents.at(-1) }); b.hammer(0, 13.5, { period: 3, phase: .5 }).way(0, 10.7, 0, { ham: b.ents.at(-1) }); b.hammer(0, 20, { period: 2.7, phase: .2 }).way(0, 17.2, 0, { ham: b.ents.at(-1) }); b.way(0, 24); b.ch([0, 10], [0, 16.7], [0, 23]); } });
      L.plat({ w: 9, l: 9, stripe: 'yellow', with: (b) => { b.cp(0, 3); b.boost(0, 6); } });
      L.ribbon({ w: 6, cheese: true, segs: [{ l: 9 }, { l: 42, pitch: 360, shift: 8, coins: 6 }, { l: 8 }, { l: 30, roll: 360, coins: 5 }, { l: 8 }] });
      L.plat({ w: 14, l: 14, stripe: 'red', fence: 'fl', exit: 'r', at: .55, lamps: 'f', with: (b) => { b.cp(0, 6, 5, -45); b.row(-4.5, 4, 11, 4); } });
      L.gap(1.4).mover({ w: 7, l: 7.5, move: [0, 6, 2], period: 6 }); L.c.addScaledVector(L.F, 7.4).add({ x: 0, y: 2, z: 0 });
      L.plat({ w: 12, l: 24, stripe: 'blue', noway: true, with: (b) => { b.cp(0, 3); b.spinner(0, 12.5, .75, { arms: 2, len: 5.6, speed: 1.15 }); b.way(0, 1.4).way(-4, 10).way(-4, 15).way(0, 19.5).way(0, 23.1); b.ch([4.4, 10.5], [4.4, 14.5], [-4.4, 10.5], [-4.4, 14.5]); b.au(0, 12.5, 3.1); } });
      L.gap(5, 0, { cheese: 3 }).crumble(6, { w: 3.4, l: 3.4, zig: .7 }).plat({ w: 11, l: 10, stripe: 'yellow', with: (b) => b.cp(0, 3.5) });
      L.ramp({ w: 6, l: 7, rise: 2.6 }).gap(13, -3, { cheese: 7, arc: 3.2, flip: 1 });
      L.plat({ w: 12, l: 40, stripe: 'red', noway: true, with: (b) => { b.way(0, 4); for (let i = 0; i < 4; i++) { const s = i % 2 ? 2.6 : -2.6; b.paw(s, 11 + i * 7.4, { phase: .1 + i * .27, period: 3.7, r: 2.3 }); b.way(-s * 1.35, 7.4 + i * 7.4, 0, { paw: b.ents.at(-1) }).way(-s * 1.35, 12 + i * 7.4); b.ch([-s * 1.35, 11 + i * 7.4]); } b.way(0, 38.8); b.au(-5, 38, 0); } });
      L.gap(5, 0, { cheese: 3 }).plat({ w: 10, l: 12, stripe: 'blue', with: (b) => { b.cp(0, 3); b.boost(0, 6); b.crates(0, 9.5, 5, 2); } });
      L.ramp({ w: 6, l: 6, rise: 2.4 }).gap(12, -1.5, { cheese: 6, arc: 3 }).plat({ w: 16, l: 24, stripe: 'red', fence: 'lrf', lamps: 'f', noway: true, with: (b) => { b.way(0, 4); b.pins(0, 9, { fw: 8, fl: 12 }); b.way(0, 9); b.finish(0, 18, 8); } });
    },
  },
];

export const INFO = LEVELS.map(({ build, ...m }) => m);
export function make(i) { const { build, ...meta } = LEVELS[i], b = new Builder(); build(b); return b.build(meta); }
