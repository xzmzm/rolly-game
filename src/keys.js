// Tips name a key and the controller button that does the same. Both are on the page; the class "pad" on the body picks one.
import { tr } from './lang.js';
export const PAD = { 'W A S D': 'Left stick', W: 'Left stick', S: 'Left stick', A: 'Left stick', D: 'Left stick', Space: 'A', Shift: 'RB', Tab: 'View', Click: 'Right stick' };
const kbd = (k, c = '') => `<kbd${c}>${tr(k)}</kbd>`, kb = ' class="kb"', gp = ' class="gp"';
export const key = (k, p = PAD[k]) => p ? kbd(k, kb) + kbd(p, gp) : kbd(k);
export const keys = (l) => l.map((k) => kbd(k, kb)).join('') + l.map((k) => PAD[k] || k).filter((p, i, a) => p.length < 3 || a.indexOf(p) === i).map((p) => kbd(p, gp)).join(''); // steering is one stick, not two
export const line = (a, b) => `<p class="kb">${a}</p><p class="gp">${b}</p>`;
// tips: [name, keys, what they do, buttons, what those do if it is not the same]; one without buttons is for the keyboard only, one without keys for the controller only
export const tips = (l) => l.map(([k, c, t, p, u = t]) => { const one = (cls, c, t) => `<span class="${cls}" data-h="${k}">${c.map((x) => kbd(x)).join('')} ${tr(t)}</span>`; return (c.length ? one('kb', c, t) : '') + (p ? one('gp', p, u) : ''); }).join('');
