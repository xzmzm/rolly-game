// Progress and best-run ghosts. Falls back to memory if storage is unavailable.
const TUNE_KEY = 'rolly.tuning.v1';
const KEY = 'rolly.v1'; let mem = {};
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return mem[k] || null; } }, put = (k, v) => { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
export const loadTuning = () => load(TUNE_KEY);
export function storeTuning(tuning) {
  const data = tuning.serialize();
  try { localStorage.setItem(TUNE_KEY, data); tuning.saved = data; return true; }
  catch { return false; }
}
export const save = Object.assign({ lv: {}, wheel: 0, ride: 0, mv: .5, sv: .8, seen: 0 }, load(KEY) || {});
export const persist = () => put(KEY, save);
export const golds = () => Object.values(save.lv).reduce((a, l) => a + (l.gold?.length || 0), 0);
const S = 120; // ghost frames: position, forward, up
export function putGhost(id, frames) { const a = new Int16Array(frames.length * 9); frames.forEach((f, i) => { for (let k = 0; k < 9; k++) a[i * 9 + k] = Math.round(f[k] * (k < 3 ? S / 2 : 30000)); }); const b = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); put(`${KEY}.ghost.${id}`, btoa(s)); }
export function getGhost(id) { const s = load(`${KEY}.ghost.${id}`); if (!s) return null; try { const b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), a = new Int16Array(b.buffer), o = []; for (let i = 0; i + 8 < a.length; i += 9) o.push(Array.from(a.subarray(i, i + 9), (v, k) => v / (k < 3 ? S / 2 : 30000))); return o; } catch { return null; } }
