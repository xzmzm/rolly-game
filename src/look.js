// Looking around with the mouse: a click on the game hides the cursor, and from then on moving the mouse turns the
// view; the next click brings the cursor back. Esc does that too, and pauses. A drag looks around without any click.
const D = document, el = D.getElementById('c'); let down = null, meant = false, held = false;
const ask = (again) => { try { el.requestPointerLock?.()?.catch?.(() => again && setTimeout(() => look.want && !look.on && look.can() && ask(false), 1300)); } catch { /* dragging still turns the view */ } }; // browsers refuse for a second after Esc
export const look = {
  want: false, // what the player chose: menus show the cursor, and back in the game it hides again
  can: () => false, turn() {}, lost() {}, used() {}, // filled in by main.js: is somebody playing, turn the view, the cursor came back by itself, a click did it
  get on() { return D.pointerLockElement === el; },
  hold() { held = true; ask(false); }, back() { if (look.want && !look.on) ask(true); },
  rest() { held = false; if (look.on) { meant = true; D.exitPointerLock(); } },
  set(x) { look.want = x; x ? ask(true) : look.rest(); },
};
el.addEventListener('pointerdown', (e) => { down = e.pointerType !== 'touch' && e.button === 0 && look.can() ? { x: e.clientX, y: e.clientY, far: false } : null; });
el.addEventListener('pointermove', (e) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) down.far = true; });
el.addEventListener('click', () => { const d = down; down = null; if (!d || !look.can() || (d.far && !look.on)) return; look.set(!look.on); look.used(); });
el.addEventListener('contextmenu', (e) => e.preventDefault());
D.addEventListener('mousemove', (e) => { if (look.on) look.turn(e.movementX, e.movementY); });
D.addEventListener('pointerlockchange', () => { if (look.on) { if (!held && !look.can()) look.rest(); return; } if (!meant && look.can()) look.lost(); meant = false; });
