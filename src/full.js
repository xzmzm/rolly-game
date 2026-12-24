// Full screen, where the browser has it (phones from Apple do not).
import { tr } from './lang.js';
const D = document, root = D.documentElement, can = !!(D.fullscreenEnabled || D.webkitFullscreenEnabled), on = () => !!(D.fullscreenElement || D.webkitFullscreenElement);
const ICON = (x) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${x ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6'}"/></svg>`, label = () => on() ? tr('Leave full screen') : tr('Full screen'), inside = () => ICON(on()) + `<span>${label()}</span>`;
export const full = { t: -9e9, // when it last changed: some systems take the focus away for a moment
  toggle() { if (!can) return; full.t = performance.now(); try { const p = on() ? (D.exitFullscreen || D.webkitExitFullscreen).call(D) : (root.requestFullscreen || root.webkitRequestFullscreen).call(root, { navigationUI: 'hide' }); p?.catch?.(() => {}); } catch { /* not allowed here */ } },
  button: (cls) => can ? `<button class="${cls} full" data-a="full">${inside()}</button>` : '',
  label() { for (const b of D.querySelectorAll('.full')) b.innerHTML = inside(); const b = D.getElementById('full'); b.hidden = !can; b.innerHTML = ICON(on()) + '<kbd class="kb">F</kbd>'; b.title = label(); b.setAttribute('aria-label', label()); } };
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) D.addEventListener(e, () => { full.t = performance.now(); full.label(); });
D.getElementById('full').addEventListener('pointerdown', (e) => e.preventDefault()); D.getElementById('full').addEventListener('click', (e) => { full.toggle(); e.currentTarget.blur(); }); // the space bar must stay the jump
addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest?.('input')) full.toggle(); });
