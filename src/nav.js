// Getting around menus without a mouse: from the button that has the focus to the nearest one in a direction.
const box = (e) => e.getBoundingClientRect();
export const shown = (list) => [...list].filter((e) => { const r = box(e); return !e.disabled && r.width > 0 && r.height > 0; });
export function nearest(list, from, dx, dy) { // the closest one on that side, and preferably straight ahead
  const a = box(from), ax = a.left + a.width / 2, ay = a.top + a.height / 2, gap = (p, q, r, s) => Math.max(0, r - q, p - s); let best = null, bd = 1e9;
  for (const e of list) { if (e === from) continue; const b = box(e), x = b.left + b.width / 2 - ax, y = b.top + b.height / 2 - ay, on = x * dx + y * dy; if (on < 4 || (dx && gap(a.top, a.bottom, b.top, b.bottom) > 0) || (dy && Math.abs(x) > on && gap(a.left, a.right, b.left, b.right) > 0 && gap(a.top, a.bottom, b.top, b.bottom) === 0)) continue;
    const ahead = dx ? gap(a.left, a.right, b.left, b.right) : gap(a.top, a.bottom, b.top, b.bottom), aside = dx ? Math.abs(y) : gap(a.left, a.right, b.left, b.right) * 2 + Math.abs(x) * .2, d = ahead + aside; if (d < bd) { bd = d; best = e; } }
  return best;
}
export const focus = (e) => { document.body.classList.add('nav'); e.focus(); e.scrollIntoView({ block: 'nearest' }); return e; };
for (const n of ['pointerdown', 'pointermove']) addEventListener(n, (e) => { if (e.pointerType === 'mouse') document.body.classList.remove('nav'); }, true);
