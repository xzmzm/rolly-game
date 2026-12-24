// Keyboard, gamepad and touch, all reduced to { steer, throttle, jump, drift }.
const WAYS = [['Up', 0, -1, 'KeyW'], ['Down', 0, 1, 'KeyS'], ['Left', -1, 0, 'KeyA'], ['Right', 1, 0, 'KeyD']];
export class Input {
  constructor(el) {
    this.k = new Set(); this.hit = new Set(); this.s = { steer: 0, throttle: 0, jump: false, drift: false }; this.onDrag = null; this.touch = null; this.pad = {}; this.mute = {}; this.way0 = ''; this.rep = 0; this.over = () => 0; this.onStick = null; this.last = 'keys'; this.onKind = null;
    addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (/^Arrow/.test(e.code) || (/^(Space|Tab)/.test(e.code) && !e.target.closest?.('button,input'))) e.preventDefault(); if (!e.repeat || e.target.type === 'range') this.hit.add(e.code); this.k.add(e.code); this.kind('keys'); });
    addEventListener('keyup', (e) => this.k.delete(e.code)); addEventListener('blur', () => this.k.clear());
    let d = null; el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return this.tDown(e); d = [e.clientX, e.clientY]; if (!document.pointerLockElement) el.setPointerCapture(e.pointerId); }); el.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return this.tMove(e); if (d) { this.onDrag?.(e.clientX - d[0], e.clientY - d[1]); d = [e.clientX, e.clientY]; } }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { d = null; this.tUp(e); }); this.ts = new Map();
  }
  kind(k) { if (k === this.last) return; this.last = k; this.onKind?.(k); } // what the player holds right now: 'keys', 'touch' or 'pad'
  tDown(e) { this.kind('touch'); const left = e.clientX < innerWidth * .5; this.ts.set(e.pointerId, { left, x: e.clientX, y: e.clientY, dx: 0, dy: 0, up: !left && e.clientY < innerHeight * .45 }); }
  tMove(e) { const t = this.ts.get(e.pointerId); if (t) { t.dx = e.clientX - t.x; t.dy = e.clientY - t.y; } }
  tUp(e) { this.ts.delete(e.pointerId); }
  take(...c) { for (const x of c) if (this.hit.has(x)) { this.hit.delete(x); return true; } return false; }
  ride(i, n) { for (let k = 0; k < n; k++) if (this.take('Digit' + (k + 1), 'Numpad' + (k + 1))) return k; return this.take('PadX') ? (i + 1) % n : this.take('PadLB') ? (i + n - 1) % n : i; } // which of n rides to be on: a number, or X and LB for the next bigger and smaller one
  // the direction asked for in a menu, by arrow keys, W A S D, D-pad or stick
  way() { for (const [n, x, y, c] of WAYS) if (this.take('Nav' + n, 'Arrow' + n, c)) return [x, y]; return null; }
  pads() { for (const [n, x, y] of WAYS) if (this.take('Nav' + n)) return [x, y]; return null; } // from the controller only
  read(dt = 1 / 60) {
    const k = this.k, s = this.s, on = (...c) => c.some((x) => k.has(x)); s.steer = (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0); s.throttle = (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0); s.jump = on('Space'); s.drift = on('ShiftLeft', 'ShiftRight');
    for (const t of this.ts.values()) { if (t.left) { s.steer = Math.max(-1, Math.min(1, t.dx / 55)); s.throttle = t.dy > 45 ? -1 : 1; } else if (t.up) s.drift = true; else s.jump = true; }
    const p = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
    if (p) {
      // over: 0 playing, 1 a menu beside the game (the D-pad works the menu, the stick still rides), 2 the same and A presses its button, 3 only a menu. A button pressed in a menu does nothing else until it is let go
      const over = this.over(), dz = (x) => Math.abs(x) < .16 ? 0 : x || 0, b = (i) => !!p.buttons[i]?.pressed, e = (i, c) => { if (b(i) && !this.pad[i]) { this.hit.add(c); this.mute[i] = over > 1 || (over && i === 1); } if (!b(i)) this.mute[i] = false; this.pad[i] = b(i); }, held = (i) => b(i) && !this.mute[i];
      e(9, 'Escape'); e(3, 'PadY'); e(4, 'PadLB'); e(11, 'PadHome'); e(0, 'PadA'); e(1, 'PadBack'); e(2, 'PadX'); e(8, 'Tab'); for (const [i, c] of [[1, 'PadB'], [2, 'PadX'], [3, 'PadY']]) held(i) ? k.add(c) : k.delete(c);
      const dx = b(15) - b(14), dy = b(13) - b(12), lx = dz(p.axes[0]), ly = dz(p.axes[1]), x = lx + (over ? 0 : dx), y = -ly - (over ? 0 : dy) + (p.buttons[7]?.value || 0) - (p.buttons[6]?.value || 0); if (x) s.steer = Math.max(-1, Math.min(1, x)); if (Math.abs(y) > .3) s.throttle = Math.max(-1, Math.min(1, y * 1.3)); s.jump ||= held(0); s.drift ||= held(1) || held(2) || b(5);
      const far = Math.max(Math.abs(lx), Math.abs(ly)) > .55, side = Math.abs(lx) > Math.abs(ly), way = dx || dy ? (dy ? (dy > 0 ? 'Down' : 'Up') : dx > 0 ? 'Right' : 'Left') + '+' : far && (!over || over === 3) ? side ? (lx > 0 ? 'Right' : 'Left') : ly > 0 ? 'Down' : 'Up' : ''; if (way !== this.way0) { this.way0 = way; this.rep = .4; if (way) this.hit.add('Nav' + way.replace('+', '')); } else if (way && (this.rep -= Math.min(dt, .05)) <= 0) { this.rep = .1; this.hit.add('Nav' + way.replace('+', '')); }
      const rx = dz(p.axes[2]), ry = dz(p.axes[3]); if (p.buttons.some((q) => q.pressed) || Math.max(...[lx, ly, rx, ry].map(Math.abs)) > .4) this.kind('pad'); if (rx || ry) this.onStick?.(rx * 540 * dt, ry * 420 * dt); // as if a mouse moved that way: right is right, up is up
    }
    return s;
  }
}
