// The loading screen: a cheese wheel rolls along the bar while a place is being built. It turns in CSS
// transforms only, which browsers keep moving even while a script is busy, so it never looks stuck.
import { tr } from './lang.js';
const el = document.getElementById('load'), [title, bar, pct] = ['b', '.tk', 'i'].map((q) => el.querySelector(q)), sub = el.querySelector('p');
// after the browser has really drawn what was asked for; hidden pages draw nothing, so never wait for long
export const painted = () => new Promise((done) => { const late = setTimeout(done, 150); requestAnimationFrame(() => setTimeout(() => { clearTimeout(late); done(); }, 0)); });
export const progress = (k) => { el.style.setProperty('--p', k); bar.setAttribute('aria-valuenow', Math.round(k * 100)); pct.textContent = Math.round(k * 100) + '%'; return painted(); };
export const loading = (what) => { el.classList.add('jump'); el.classList.remove('off'); title.textContent = tr('Loading'); sub.textContent = what; el.style.setProperty('--p', 0); void el.offsetWidth; el.classList.remove('jump'); return progress(.06); };
export const soon = (p, ms = 8000) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]); // some graphics drivers never say that they are done
export const ready = () => el.classList.add('off');
export const failed = (why) => { el.classList.remove('off'); el.classList.add('bad'); title.textContent = why; sub.textContent = ''; };
