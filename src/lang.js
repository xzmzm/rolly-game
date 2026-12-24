// Which language the game speaks. The English text itself is the key; zh.js holds the Chinese.
// Follows the system until somebody presses the button on the title screen; ?lang=zh or ?lang=en wins over both.
import ZH from './zh.js'; import { save, persist } from './save.js';
export const system = (l = typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language]) => { for (const x of l) { const k = /^(zh|en)\b/i.exec(x || ''); if (k) return k[1].toLowerCase(); } return 'en'; };
const ok = (x) => x === 'zh' || x === 'en', asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('lang'); let cur = ok(asked) ? asked : ok(save.lang) ? save.lang : system();
export const zh = () => cur === 'zh';
export const speak = (l) => { cur = l; }; // for this visit only
export const choose = (l) => { speak(l); if (l === system()) delete save.lang; else save.lang = l; persist(); }; // back to the system's own language means: follow the system again
// tr('{n} pins', { n: 3 })
export const tr = (s, v) => { if (zh()) s = ZH[s] ?? s; return v ? s.replace(/\{(\w+)\}/g, (_, k) => v[k]) : s; };
