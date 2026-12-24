// The debug menu: every number in sim/tuning.js on a slider, live, while the game keeps running.
import { THINGS, TABS, PARAMS } from './sim/tuning.js'; import { tr } from './lang.js'; import { shown, nearest, focus } from './nav.js'; import { key, line } from './keys.js';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), { min, max, abs, round } = Math;
const num = (x) => { const a = abs(x); return String(+x.toFixed(a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3)); }, unit = (p, x) => num(x) + (p.u === '°' ? '°' : p.u ? ' ' + p.u : '');
const HELP = () => line(tr('Hold Shift while dragging for fine steps. Click a number to type it.'), tr('The D-pad picks and moves sliders, A presses. Hold RB for fine steps.')) + `<div class="lo">${line(tr('The game keeps running. The right mouse button looks around.'), tr('The game keeps running. The left stick rides, the right stick looks around.'))}</div>`, BY = Object.fromEntries(PARAMS.map((p) => [p.k, p]));
export class DebugMenu {
  constructor({ tune, pick, save, sound }) {
    this.T = tune; this.a = { pick, save, sound }; this.tab = 'Main'; this.open = false; const e = this.e = document.createElement('aside'); e.id = 'dbg'; e.hidden = true; e.setAttribute('aria-label', tr('Debug menu'));
    e.innerHTML = `<header><h2>${tr('Debug menu')}</h2><button data-x="close">${tr('close')} ${key('Tab', 'B')}</button></header><div class="cards"></div><div class="tabs" role="tablist"></div><div class="rows"></div><div class="help" aria-live="polite">${HELP()}</div><div class="live">${[[tr('Speed'), 'sp'], [tr('Height / last jump'), 'ht'], [tr('Tilt / falls at'), 'tl'], [tr('Charge'), 'ch']].map(([n, i]) => `<div><span>${n}</span><b data-l="${i}">0</b><i><u data-b="${i}"></u></i></div>`).join('')}</div><footer><button data-x="save">${tr('Save')}</button><em></em><button data-x="resetAll">${tr('Reset all')}</button></footer>`;
    document.body.append(e); this.rows = e.querySelector('.rows'); this.L = {}; for (const q of e.querySelectorAll('[data-l]')) this.L[q.dataset.l] = q; this.B = {}; for (const q of e.querySelectorAll('[data-b]')) this.B[q.dataset.b] = q;
    e.addEventListener('click', (v) => this.click(v)); e.addEventListener('pointerdown', (v) => this.down(v)); e.addEventListener('pointerover', (v) => this.hover(v.target.closest?.('[data-k]')?.dataset.k)); e.addEventListener('pointerleave', () => this.hover());
    e.addEventListener('keydown', (v) => { if (v.target.tagName === 'INPUT') { v.stopPropagation(); if (v.key === 'Enter') v.target.blur(); if (v.key === 'Escape') { v.target.dataset.no = 1; v.target.blur(); } } else if (/^Arrow/.test(v.key) && v.target.matches('.sl')) { v.preventDefault(); v.stopPropagation(); const p = BY[v.target.closest('[data-k]').dataset.k], s = (p.r[1] - p.r[0]) * (v.shiftKey ? .001 : .01) * (/Right|Up/.test(v.key) ? 1 : -1); this.put(p, this.T.get(p.k) + s); } });
    e.addEventListener('contextmenu', (v) => v.preventDefault());
  }
  show(x) { this.open = x; this.e.hidden = !x; if (x) this.draw(); else document.activeElement?.blur(); }
  // with a controller: the D-pad picks a button or a slider, left and right move the slider, A presses the button
  armed() { const a = document.activeElement; return this.open && this.e.contains(a) && a.tagName === 'BUTTON'; }
  go(dx, dy, fine) {
    const l = shown(this.e.querySelectorAll('button:not([data-x=type]),.sl')), a = document.activeElement, row = (e) => e.closest('[data-k]')?.dataset.k, to = (e) => { focus(e); this.hover(row(e)); }; if (!l.includes(a)) return to(l.find((e) => this.rows.contains(e)) || l[0]);
    if (dx && a.matches('.sl')) { document.body.classList.add('nav'); const p = BY[row(a)]; return this.put(p, this.T.get(p.k) + (p.r[1] - p.r[0]) * (fine ? .001 : .01) * dx); }
    const b = (this.rows.contains(a) && nearest(l.filter((e) => this.rows.contains(e)), a, dx, dy)) || nearest(l.filter((e) => !this.rows.contains(e) || this.seen(e)), a, dx, dy); if (b) to(b);
  }
  seen(e) { const r = e.getBoundingClientRect(), v = this.rows.getBoundingClientRect(); return r.bottom > v.top + 2 && r.top < v.bottom - 2; }
  press() { // the click redraws the button, so find it again
    const a = document.activeElement, k = a.closest('[data-k]')?.dataset.k, r = k ? `[data-k="${k}"] ` : '', v = a.dataset.v; a.click(); if (!this.open || this.e.contains(document.activeElement)) return;
    const b = this.e.querySelector(`${r}[data-x="${a.dataset.x}"]${v === undefined ? '' : `[data-v="${v}"]`}`) || (k && this.e.querySelector(`${r}.sl,${r}button:not([data-x=type])`)) || this.e.querySelector('[role=tab][aria-selected=true]'); if (b) focus(b);
  }
  list() { return this.tab === 'Main' ? PARAMS.filter((p) => p.m) : this.tab === 'Changed' ? PARAMS.filter((p) => this.T.changed(p.k)) : PARAMS.filter((p) => p.t === this.tab); }
  head() {
    const T = this.T, ch = PARAMS.filter((p) => T.changed(p.k)); this.e.querySelector('.cards').innerHTML = THINGS.map((t, i) => `<button data-x="pick" data-v="${i}" aria-pressed="${i === T.i}"><s>${i + 1}</s><i style="--d:${t.px * 2}px;--c:${t.dot}"></i><span>${tr(t.name)}</span></button>`).join('');
    this.e.querySelector('.tabs').innerHTML = TABS.map((t) => `<button role="tab" data-x="tab" data-v="${t}" aria-selected="${t === this.tab}">${tr(t)}${(t === 'Changed' ? ch.length : t === 'Main' ? ch.some((p) => p.m) : ch.some((p) => p.t === t)) ? '<o></o>' : ''}</button>`).join('');
    const s = this.e.querySelector('footer'); s.firstElementChild.classList.toggle('on', T.dirty); s.children[1].textContent = T.dirty ? tr('not saved yet') : '';
  }
  draw() { this.head(); const l = this.list(); this.rows.innerHTML = l.length ? l.map((p) => `<div class="r" data-k="${p.k}">${this.row(p)}</div>`).join('') : `<p class="none">${tr('Nothing is changed. Everything has its default value.')}</p>`; l.forEach((p) => this.rows.querySelector(`[data-k="${p.k}"]`).classList.toggle('ch', this.T.changed(p.k))); }
  row(p) {
    const T = this.T, x = T.get(p.k), ch = T.changed(p.k), rs = ch ? `<button class="pill rs" data-x="reset">${tr('reset')}</button>` : '', who = p.d === '*' ? (T.forAll(p.k) ? `<em>${tr('for all things')}</em><button class="pill" data-x="one">${tr('only this thing')}</button>` : `<em>${tr('only this thing')}</em><button class="pill" data-x="all">${tr('for all')}</button>`) : '';
    if (p.pick) return `<div class="t"><span>${tr(p.n)}</span>${rs}</div><div class="seg">${p.pick.map((s, i) => `<button data-x="set" data-v="${i}" aria-pressed="${i === x}">${tr(s)}</button>`).join('')}</div>`;
    if (p.on) return `<div class="t"><span>${tr(p.n)}</span>${rs}<button class="sw" role="switch" aria-checked="${x}" aria-label="${tr(p.n)}" data-x="flip"><i></i></button></div>`;
    const f = (y) => max(0, min(1, (y - p.r[0]) / (p.r[1] - p.r[0]))) * 100;
    return `<div class="t"><span>${tr(p.n)}</span>${who}${rs}<button class="n" data-x="type">${esc(unit(p, x))}</button></div><div class="sl" role="slider" tabindex="0" aria-label="${tr(p.n)}" aria-valuemin="${p.r[0]}" aria-valuemax="${p.r[1]}" aria-valuenow="${num(x)}"><i style="width:${f(x)}%"></i>${ch ? `<u style="left:${f(T.def(p.k))}%"></u>` : ''}<b style="left:${f(x)}%"></b></div>`;
  }
  redo(p) { const r = this.rows.querySelector(`[data-k="${p.k}"]`); if (r) { const f = document.activeElement?.matches?.('.sl') && r.contains(document.activeElement); r.innerHTML = this.row(p); r.classList.toggle('ch', this.T.changed(p.k)); if (f) r.querySelector('.sl')?.focus(); } this.head(); }
  put(p, x) { const w = p.r[1] - p.r[0]; x = max(p.r[0], min(p.r[1], x)); const st = 10 ** Math.floor(Math.log10(w / 400)); x = +(round(x / st) * st).toFixed(6); if (abs(x - this.T.def(p.k)) < st * .5) x = this.T.def(p.k); this.T.set(p.k, x); this.redo(p); }
  hover(k) { if (k === this.hv || this.drag) return; this.hv = k; const p = BY[k], h = this.e.querySelector('.help'); if (!p) { h.innerHTML = HELP(); return; } const d = this.T.def(p.k), s = p.pick ? tr(p.pick[d]) : p.on ? (d ? tr('on') : tr('off')) : unit(p, d); h.innerHTML = `<p>${esc(tr(p.h))}</p><p class="lo">${esc(p.d === '*' ? tr('Default {x}, for the {thing}.', { x: s, thing: tr(THINGS[this.T.i].name).toLowerCase() }) : tr('Default {x}, for all things.', { x: s }))}</p>`; }
  click(v) {
    const b = v.target.closest('[data-x]'); if (!b) return; const T = this.T, x = b.dataset.x, k = b.closest('[data-k]')?.dataset.k, p = BY[k]; if (x !== 'type') this.a.sound();
    if (x === 'close') return this.onclose?.(); if (x === 'pick') { this.a.pick(+b.dataset.v); this.draw(); } if (x === 'tab') { this.tab = b.dataset.v; this.rows.scrollTop = 0; this.draw(); } if (x === 'save') { this.a.save(); this.head(); } if (x === 'resetAll') { T.resetAll(); this.draw(); }
    if (x === 'reset') { T.reset(k); this.tab === 'Changed' ? this.draw() : this.redo(p); } if (x === 'all') { T.scope(k, true); this.redo(p); } if (x === 'one') { T.scope(k, false); this.redo(p); } if (x === 'set') { T.set(k, +b.dataset.v); this.redo(p); } if (x === 'flip') { T.set(k, !T.get(k)); this.redo(p); }
    if (x === 'type') { const i = document.createElement('input'); i.className = 'n'; i.inputMode = 'decimal'; i.value = num(T.get(k)); i.setAttribute('aria-label', tr(p.n)); b.replaceWith(i); i.focus(); i.select(); i.addEventListener('blur', () => { const y = parseFloat(i.value.replace(',', '.')); if (!i.dataset.no && Number.isFinite(y)) this.put(p, y); else this.redo(p); }, { once: true }); return; }
    if (v.detail) document.activeElement?.blur(); // Space must jump, not press the last button again
  }
  down(v) {
    const s = v.target.closest('.sl'); if (!s || v.button) return; v.preventDefault(); const p = BY[s.closest('[data-k]').dataset.k], w = s.getBoundingClientRect(), span = p.r[1] - p.r[0]; let x = v.clientX, y = this.T.get(p.k); this.drag = true; if (!v.shiftKey) { y = p.r[0] + (v.clientX - w.left) / w.width * span; this.put(p, y); }
    const mv = (m) => { y += (m.clientX - x) / w.width * span * (m.shiftKey ? .1 : 1); x = m.clientX; this.put(p, y); }, up = () => { this.drag = false; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (this.tab === 'Changed') this.draw(); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  live(P) { if (!this.open) return; const T = this.T, L = this.L, B = this.B, tl = abs(P.lean) * 57.2958, set = (k, t, f) => { if (L[k].textContent !== t) L[k].textContent = t; B[k].style.width = `${max(0, min(1, f)) * 100}%`; }; set('sp', `${round(P.speed * 100)} cm/s`, P.speed * 100 / T.get('top')); set('ht', `${round(P.height * 100)} / ${round(P.lastJump * 100)} cm`, P.height * 100 / max(1, T.get('jump') * T.get('jumpBoost'))); set('tl', `${round(tl)}° / ${T.get('canFall') ? num(T.get('tipAngle')) + '°' : tr('never')}`, tl / T.get('tipAngle')); set('ch', `${round(P.charge * 100)} %`, P.charge); }
}
