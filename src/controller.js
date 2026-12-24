// The same controls handle pointer, keyboard and controller interaction. Use
// the rendered rows so the D-pad follows the grid at every screen width.
const controls = 'button,select,input[type=range],input[type=checkbox]';
const visible = el => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length;

export function focusControl(el) {
  if (!el) return;
  el.focus({ preventScroll: true });
  if (document.body.classList.contains('pad'))
    (el.closest('.setting') || el).scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function rows(root) {
  const result = [];
  // Keep DOM order between sections, even when a scrolled setting lies
  // behind the panel header or footer. Measure only on a navigation press.
  for (const el of root.querySelectorAll(controls)) {
    if (!visible(el)) continue;
    const box = el.closest('label') || el;
    const rect = box.getBoundingClientRect(), y = rect.top + rect.height / 2;
    const row = result.at(-1);
    if (!row || row.parent !== box.parentElement || Math.abs(row.y - y) > 8)
      result.push({ parent: box.parentElement, y, items: [] });
    result.at(-1).items.push({ el, x: rect.left + rect.width / 2 });
  }
  // The title's corner controls and ride dock are absolutely positioned.
  if (root.querySelector('.launch')) result.sort((a, b) => a.y - b.y);
  return result.map(row => row.items);
}

function adjust(el, step) {
  const before = el.value;
  // One volume tick, or about 1% of a high-precision tuning slider.
  const ticks = Math.max(1, Math.round((el.max - el.min) / el.step / 100));
  el.stepUp(step * ticks);
  if (before !== el.value) el.dispatchEvent(new Event('input', { bubbles: true }));
}

export function navigate(root, move, press) {
  const grid = rows(root);
  if (!grid.length) return;
  const current = document.activeElement;
  const i = grid.findIndex(row => row.some(item => item.el === current));
  if (i < 0) {
    const items = grid.flat();
    const start = items.find(({ el }) => el.autofocus || el.getAttribute('aria-pressed') === 'true');
    focusControl((start || items[0]).el);
  } else if (move) {
    const row = grid[i], col = row.findIndex(item => item.el === current);
    const step = move === 'left' || move === 'up' ? -1 : 1;
    if (move === 'left' || move === 'right') {
      if (current.type === 'range') adjust(current, step);
      else focusControl(row[(col + step + row.length) % row.length].el);
    } else {
      const next = grid[(i + step + grid.length) % grid.length];
      const distance = item => Math.abs(item.x - row[col].x);
      focusControl(next.reduce((a,b) => distance(b) < distance(a) - 1 ? b : a).el);
    }
  }
  if (!press) return;
  const target = document.activeElement;
  if (target.matches('select')) {
    // Native option popups don't receive gamepad events.
    target.selectedIndex = (target.selectedIndex + 1) % target.options.length;
    target.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (target.type !== 'range') target.click();
}
