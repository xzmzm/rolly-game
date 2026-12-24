// Keyboard, mouse, touch and gamepad feed one controller. The hall uses
// camera-relative axes and two independent feet. Courses also use drift.
const clamp = x => Math.max(-1, Math.min(1, x));
const deadZone = (v = 0) => Math.abs(v) < .16 ? 0 : v;
const defaultDevice = () => matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
const padKeys = [[0,'PadA'], [1,'PadB'], [2,'PadX'], [3,'PadY'], [8,'Tab'], [9,'Escape']];

// Commit to one direction at a time. A lower release threshold keeps the
// stick from pulsing through several controls near the edge of the dead zone.
function direction(x, y, previous) {
  const ax = Math.abs(x), ay = Math.abs(y);
  if (Math.max(ax, ay) < (previous ? .34 : .55)) return null;
  if (previous === 'left' && x < -.34 && ax + .15 >= ay) return previous;
  if (previous === 'right' && x > .34 && ax + .15 >= ay) return previous;
  if (previous === 'up' && y < -.34 && ay + .15 >= ax) return previous;
  if (previous === 'down' && y > .34 && ay + .15 >= ax) return previous;
  return ax > ay ? x < 0 ? 'left' : 'right' : y < 0 ? 'up' : 'down';
}

export class Input {
  constructor(el) {
    this.el = el;
    this.looking = false;
    this.k = new Set();
    this.hit = new Set();
    this.s = { steer: 0, throttle: 0, jump: false, drift: false, left: false, right: false };
    this.pendingJump = false;
    this.ts = new Map();
    this.pad = {};
    this.last = defaultDevice();
    this.free = false;
    this.captureTab = false;
    this.drag = null;
    this.onDrag = this.onZoom = null;

    addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      this.last = 'keys';
      // Some browsers consume Esc themselves. Others deliver the key first.
      if (e.code === 'Escape' && this.looking) {
        this.stopLook();
        return;
      }
      if (e.target.closest?.('input, select, textarea') && e.code !== 'Escape' && e.code !== 'Tab') return;
      if (e.code === 'Tab' && !this.captureTab) return;
      if (e.code === 'Tab' || (/^(Arrow|Space)/.test(e.code) && !e.target.closest?.('button,input')))
        e.preventDefault();
      if (!e.repeat) this.hit.add(e.code);
      this.k.add(e.code);
    });
    addEventListener('keyup', e => this.k.delete(e.code));
    addEventListener('blur', () => { this.stopLook(); this.clear(); });
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== el) this.stopLook();
      else if (!this.looking) document.exitPointerLock(); // A menu opened during the request.
    });
    el.addEventListener('mousemove', e => {
      if (this.looking && (e.movementX || e.movementY)) {
        this.last = 'mouse';
        this.onDrag?.(e.movementX, e.movementY);
      }
    });
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('wheel', e => {
      if (this.free) this.last = 'mouse';
      this.onZoom?.(e.deltaY);
    }, { passive: true });
    el.addEventListener('pointerdown', e => {
      document.activeElement?.blur();
      if (e.pointerType === 'mouse') {
        if (this.looking) {
          if (e.button === 0) this.stopLook();
          return;
        }
        if (e.button === 0 && this.canLook?.()) return this.startLook();
      }
      el.setPointerCapture(e.pointerId);
      if (e.pointerType === 'touch') return this.touchDown(e);
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return this.touchMove(e);
      const d = this.drag;
      if (d?.id !== e.pointerId) return;
      this.onDrag?.(e.clientX - d.x, e.clientY - d.y);
      d.x = e.clientX;
      d.y = e.clientY;
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(name, e => {
        if (e.pointerId === this.drag?.id) this.drag = null;
        this.ts.delete(e.pointerId);
      });
    }
  }
  startLook() {
    if (this.looking || this.last === 'pad' || this.last === 'touch') return;
    this.drag = null;
    this.looking = true;
    this.el.classList.add('looking');
    this.onLook?.(true);
    // Keep relative movement inside the canvas if the browser can't lock
    // the pointer. Both the legacy void and newer Promise APIs are in use.
    try { this.el.requestPointerLock?.()?.catch(() => {}); }
    catch { /* Only in-canvas movement is available. */ }
  }
  stopLook() {
    if (!this.looking) return;
    this.looking = false;
    this.el.classList.remove('looking');
    if (document.pointerLockElement === this.el) document.exitPointerLock();
    this.onLook?.(false);
  }
  clear() {
    this.pendingJump = false;
    this.k.clear();
    this.hit.clear();
    this.ts.clear();
    this.drag = null;
  }
  touchDown(e) {
    this.last = 'touch';
    const left = e.clientX < innerWidth * .5;
    const up = !left && e.clientY < innerHeight * .45;
    if (!left && !up) this.hit.add('Space');
    this.ts.set(e.pointerId, { left, up, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
  }
  touchMove(e) {
    const t = this.ts.get(e.pointerId);
    if (!t) return;
    if (this.free && t.up) this.onDrag?.(e.clientX - t.x - t.dx, e.clientY - t.y - t.dy);
    t.dx = e.clientX - t.x;
    t.dy = e.clientY - t.y;
  }
  take(...codes) {
    for (const code of codes) if (this.hit.delete(code)) return true;
    return false;
  }
  gamepad(p, dt, menu = false) {
    const s = this.s, pad = this.pad, down = i => !!p.buttons[i]?.pressed;
    const hx = Number(down(15)) - Number(down(14)), hy = Number(down(13)) - Number(down(12));
    const x = deadZone(p.axes[0]), y = deadZone(p.axes[1]);
    const dx = deadZone(p.axes[2]), dy = deadZone(p.axes[3]);
    const trigger = (p.buttons[7]?.value || 0) - (p.buttons[6]?.value || 0);
    const dir = hx || hy ? direction(hx, hy) : direction(x, y, pad.dir);
    for (const [i, code] of padKeys) {
      if (down(i) && !pad[i]) { this.hit.add(code); this.last = 'pad'; }
      pad[i] = down(i);
    }
    if (dir || (!menu && (x || y)) || dx || dy || down(4) || down(5) || Math.abs(trigger) > .3) this.last = 'pad';

    // Don't carry a held direction across screens, or a held confirm/back
    // button into a jump or drift on the first frame after resuming.
    this.padMove = null;
    if (dir !== pad.dir) {
      if (menu) this.padMove = dir;
      pad.repeat = .36;
    } else if (menu !== pad.menu) pad.repeat = Infinity;
    else if (menu && dir && (pad.repeat -= dt) <= 0) {
      this.padMove = dir;
      pad.repeat = .125;
    }
    pad.dir = dir;
    pad.menu = menu;
    if (menu || !dir) pad.blockMove = !!dir;
    if (menu || !down(0)) pad.blockJump = down(0);
    if (menu || !down(1)) pad.blockBack = down(1);
    if (menu) return;

    if (!pad.blockMove && (x + hx)) s.steer = clamp(x + hx);
    const throttle = (pad.blockMove ? 0 : -y - hy) + trigger;
    if (Math.abs(throttle) > .3) s.throttle = clamp(throttle * 1.3);
    s.left ||= down(4);
    s.right ||= down(5);
    s.jump ||= down(0) && !pad.blockJump;
    s.drift ||= !this.free && ((down(1) && !pad.blockBack) || down(5));
    // Cam.drag already converts screen movement to the two camera conventions.
    if (dx || dy) this.onDrag?.(dx * 540 * dt, dy * 420 * dt);
  }
  read(dt = 1 / 60, menu = false) {
    const s = this.s, on = (...codes) => codes.some(k => this.k.has(k));
    s.steer = Number(on('KeyD', 'ArrowRight')) - Number(on('KeyA', 'ArrowLeft'));
    s.throttle = Number(on('KeyW', 'ArrowUp')) - Number(on('KeyS', 'ArrowDown'));
    s.left = on('KeyQ');
    s.right = on('KeyE');
    s.jump = on('Space') || this.hit.has('Space') || this.pendingJump;
    s.drift = on('ShiftLeft', 'ShiftRight');
    for (const t of this.ts.values()) {
      if (t.left) {
        s.steer = clamp(t.dx / 55);
        s.throttle = this.free && Math.hypot(t.dx,t.dy) > 10 ? clamp(-t.dy / 55) : t.dy > 45 ? -1 : 1;
      } else if (t.up) s.drift = true;
      else s.jump = true;
    }
    const p = navigator.getGamepads && Array.from(navigator.getGamepads()).find(Boolean);
    if (p) {
      if (p.index !== this.pad.index) this.pad = { index: p.index };
      this.gamepad(p, dt, menu);
    } else if (this.pad.menu !== undefined) {
      this.pad = {};
      this.padMove = null;
      if (this.last === 'pad') this.last = defaultDevice();
    }
    // A short press can begin and end between two fixed simulation steps.
    // The loop clears this flag only once a step has consumed the press.
    this.pendingJump = s.jump;
    return s;
  }
}
