import { t as tr } from './language.js';
import { FIELDS, GROUPS, RIDES } from './sim/tuning.js';
import { storeTuning } from './save.js';
import { rideIcon, icon } from './icons.js';
import { focusControl } from './controller.js';

const keys = Object.keys(FIELDS);
const slowStride = { motion: 2, body: .635, steps: .482 };
const groups = [...Object.keys(GROUPS), 'Changed'];
const telemetry = ['Speed', 'Height / jump', 'Tilt / limit', 'Charge'];
const settingControl = 'input[type=range],input[type=checkbox],button[data-choice][aria-pressed=true]';
const padHelp = {
  footTurn: 'Turning force when only LB or RB is held.',
  distance: 'Follow distance at rest. Use left and right to zoom.',
};
const help = () => tr(document.body.classList.contains('pad')
  ? 'Up and down to move. Left and right to adjust. A to choose. B to close.'
  : document.body.classList.contains('touch')
  ? 'Drag a slider or tap a number to edit. Drag the scene to look around.'
  : 'Shift-drag for fine adjustments. Type a value for precision. Drag the scene to look around.');
const pct = (f, v) => 100 * (v - f.min) / (f.max - f.min) + '%';
const display = (f, v) => f.choices ? tr(f.choices[v]) : typeof v === 'boolean' ? tr(v ? 'On' : 'Off') : v + ' ' + f.unit;

// Keep this panel separate from the pause UI. Edits feed the next 120 Hz
// simulation step, including while the pointer is dragging a slider.
export class Tuner {
  constructor(tuning, actions) {
    this.t = tuning; this.actions = actions; this.page = 'Main';
    this.open = false; this.next = 0;
    const el = this.el = document.getElementById('tuner');
    el.addEventListener('click', e => this.clicked(e));
    el.addEventListener('input', e => this.input(e));
    el.addEventListener('focusout', e => {
      const field = e.target.dataset.num;
      if (field) this.update(field);
    });
    el.addEventListener('pointerover', e => {
      if (this.pad) return;
      const k = e.target.closest('[data-row]')?.dataset.row;
      if (e.target.closest('[data-scope]')) this.tip.textContent = tr('Click to adjust just this ride. Click again to use this value for all rides. Reset to inherit the shared value.');
      else if (k) this.describe(k);
      else if (e.target.closest('[data-ride]')) this.tip.textContent = tr(RIDES[+e.target.closest('[data-ride]').dataset.ride].note);
      else this.tip.textContent = help();
    });
    el.addEventListener('pointerleave', () => { if (!this.pad) this.tip.textContent = help(); });
    el.addEventListener('keydown', e => {
      const k = e.target.dataset.num;
      if (k && e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
      if (k && e.key === 'Escape') {
        e.stopPropagation(); e.preventDefault();
        if (this.before.changed) this.t.change(k, this.before.value);
        else this.t.reset(k);
        e.target.blur(); this.update(k);
      }
    });
    el.addEventListener('focusin', e => {
      const k = e.target.dataset.num;
      if (k) { this.before = { changed: this.t.changed(k), value: this.t.values[k] }; e.target.select(); this.describe(k); }
      else if (this.pad) {
        const row = e.target.closest('[data-row]');
        if (e.target.title) this.tip.textContent = e.target.title;
        else if (row) this.describe(row.dataset.row);
        else this.tip.textContent = help();
      }
    });
    el.addEventListener('pointerdown', e => {
      const node = e.target, key = node.dataset.range;
      if (!key || e.button !== 0) return;
      e.preventDefault();
      if (document.activeElement?.dataset.num) document.activeElement.blur();
      node.setPointerCapture(e.pointerId);
      const rect = node.getBoundingClientRect();
      this.drag = { key, node, id: e.pointerId, x: e.clientX, value: this.t.values[key], left: rect.left+7, width: rect.width-14, fine: e.shiftKey };
      this.slide(e);
    });
    el.addEventListener('pointermove', e => this.slide(e));
    el.addEventListener('lostpointercapture', () => this.drag = null);
    el.addEventListener('pointerup', e => {
      if (this.drag?.id === e.pointerId) this.drag = null;
    });
    el.addEventListener('pointercancel', () => this.drag = null);
    this.localize();
  }
  localize() {
    const el = this.el;
    el.setAttribute('aria-label', tr('Live ride tuning'));
    el.innerHTML = `
      <header><h2>${tr('Ride tuning')}</h2><span class="live">${tr('Live')}</span>
        <button data-close aria-label="${tr('Close tuning panel')}"><kbd>${this.pad ? 'B' : 'Tab'}</kbd>${icon('close')}</button>
      </header>
      <div class="rides">${RIDES.map((r,i) =>
        `<button data-ride="${i}" title="${tr(r.name)} · ${tr(r.note)}" aria-label="${tr(r.name)}"><sup>${i+1}</sup>${rideIcon(i)}${tr(r.short)}</button>`).join('')}</div>
      <nav aria-label="${tr('Tuning groups')}">${groups.map(g=>`<button data-group="${g}">${tr(g)}</button>`).join('')}</nav>
      <div class="settings"></div>
      <div id="tip"></div>
      <section class="instruments">${telemetry.map(name=>`<div><span>${tr(name)}</span><b>–</b><i></i></div>`).join('')}</section>
      <footer><button data-save>${tr('Save')}</button><output aria-live="polite"></output><button data-reset-all>${icon('reset')} ${tr('Reset all')}</button></footer>`;
    this.settings = el.querySelector('.settings');
    this.output = el.querySelector('output');
    this.tip = el.querySelector('#tip');
    this.gauges = [...el.querySelectorAll('.instruments div')];
    this.sync();
  }
  controller(pad) {
    this.pad = pad;
    this.el.querySelector('[data-close] kbd').textContent = pad ? 'B' : 'Tab';
    this.tip.textContent = help();
    if (this.open && pad && !this.el.contains(document.activeElement)) this.focusGroup();
  }
  focusGroup() {
    focusControl(this.el.querySelector('[data-group][aria-pressed=true]'));
  }
  toggle() {
    if (this.open) return this.close();
    this.el.hidden = false; this.open = true;
    document.body.classList.add('tuning');
    this.sync(); this.next = 0;
    if (this.pad) this.focusGroup();
  }
  close() {
    if (!this.open) return;
    if (this.el.contains(document.activeElement)) document.activeElement.blur();
    this.el.hidden = true; this.open = false; this.drag = null;
    document.body.classList.remove('tuning');
  }
  slide(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const f = FIELDS[d.key];
    if (e.shiftKey !== d.fine) {
      d.fine = e.shiftKey; d.x = e.clientX; d.value = this.t.values[d.key];
      d.relative = true;
    }
    const relative = d.fine || d.relative;
    const delta = (e.clientX - (relative ? d.x : d.left)) / Math.max(1, d.width);
    const value = (relative ? d.value : f.min) + delta * (f.max-f.min) * (d.fine ? .1 : 1);
    this.t.change(d.key, value);
    this.update(d.key);
  }
  input(e) {
    const node = e.target, key = node.dataset.num || node.dataset.range || node.dataset.switch;
    if (!key || node.value === '') return;
    this.t.change(key, node.type === 'checkbox' ? node.checked : node.valueAsNumber);
    this.update(key, !!node.dataset.num);
  }
  clicked(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('close' in d) this.actions.tune();
    if ('ride' in d) this.actions.ride(+d.ride);
    if ('group' in d) {
      this.page = d.group; this.sync(true);
      if (this.pad) focusControl(this.settings.querySelector(settingControl + ',button.other,button[data-stride-preset]'));
    }
    if ('choice' in d) {
      this.t.change(d.choice, +d.index); this.update(d.choice);
    }
    if ('reset' in d) {
      this.t.reset(d.reset);
      this.page === 'Changed' ? this.sync() : this.update(d.reset);
      if (this.pad && b.isConnected) focusControl(b.closest('[data-row]').querySelector(settingControl));
    }
    if ('scope' in d) {
      this.t.scope(d.scope, !this.t.scoped(d.scope)); this.update(d.scope);
    }
    if ('stridePreset' in d) {
      for (const [k, v] of Object.entries(slowStride)) this.t.change(k, v);
      this.sync();
      this.tip.textContent = tr('Long, slow steps with a lively sway. The three highlighted controls can be edited independently.');
    }
    if ('save' in d) {
      const ok = storeTuning(this.t);
      this.status(); this.output.textContent = tr(ok ? 'Saved on this device' : 'Storage unavailable');
    }
    if ('resetAll' in d) {
      this.t.reset(); this.sync();
      this.output.textContent = tr(this.t.dirty ? 'Defaults · save to keep' : 'Defaults restored');
    }
    if (e.detail) b.blur();
  }
  describe(key) {
    const f = FIELDS[key], t = this.t;
    this.tip.textContent = tr(this.pad && padHelp[key] || f.help) + ' ' + tr('Default') + ' ' + display(f,t.base(key)) + ' · ' + tr(t.scoped(key) ? RIDES[t.ride].name : 'All rides');
  }
  row(key) {
    const f = FIELDS[key];
    const name = tr(f.label), label = `<span>${name}</span>`;
    const resetLabel = tr('Reset {label}', { label: name });
    const reset = `<button class="restore" title="${resetLabel}" aria-label="${resetLabel}" data-reset="${key}">${icon('reset')}</button>`;
    const scope = f.scoped ? `<button class="scope" data-scope="${key}"></button>` : '';
    let value = '', control = '';
    if (f.choices) {
      control = `<div class="choices">${f.choices.map((s,i)=>`<button data-choice="${key}" data-index="${i}">${tr(s)}</button>`).join('')}</div>`;
    } else if (typeof f.value === 'boolean') {
      value = `<input type="checkbox" role="switch" aria-label="${name}" data-switch="${key}">`;
    } else {
      const attrs = `min="${f.min}" max="${f.max}" step="${f.step}"`;
      value = `<div class="amount"><input type="number" ${attrs} data-num="${key}" aria-label="${tr('{label} value', {label:name})}" inputmode="decimal"><small>${f.unit}</small></div>`;
      control = `<input type="range" ${attrs} data-range="${key}" aria-label="${name}">`;
    }
    return `<div class="setting" data-row="${key}"><div>${label}${scope}${reset}${value}</div>${control}</div>`;
  }
  sync(top = false) {
    const page = this.page, t = this.t, y = top ? 0 : this.settings.scrollTop;
    const focused = document.activeElement;
    const restore = this.pad && this.settings.contains(focused);
    const active = page === 'Changed' ? keys.filter(k=>t.changed(k)) : GROUPS[page];
    const other = page === 'Changed' ? RIDES.map((r,i) => {
      const count = Object.keys(t.local[i]).length;
      return count && t.ride !== i ? `<button class="other" data-ride="${i}">${rideIcon(i)}${tr(r.name)}<span>${tr('{n} local', {n: count})}</span>${icon('arrow')}</button>` : '';
    }).join('') : '';
    const preset = page === 'Mouse' ? `<button class="stridePreset" data-stride-preset>
      <b>${tr('Slow stride')}</b><small>${tr('Lively · 0.635× body · 0.482× steps')}</small>${icon('arrow')}</button>` : '';
    this.settings.innerHTML = (active.map(k=>this.row(k)).join('') || `<p class="empty">${tr('This ride is using the default settings.')}</p>`) + other + preset;
    for (const k of active) this.update(k, false, false);
    this.el.querySelectorAll('[data-ride]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ride == t.ride));
    this.settings.scrollTop = y;
    this.tip.textContent = help();
    this.status();
    // Cycling rides rebuilds the settings. Stay on the same control when
    // possible, or return to the group if a local override disappeared.
    if (restore) {
      const key = focused.closest('[data-row]')?.dataset.row;
      const row = this.settings.querySelector('[data-row="' + key + '"]');
      const target = focused.matches('[data-stride-preset]') ? this.settings.querySelector('[data-stride-preset]')
        : row?.querySelector(focused.matches('[data-scope]') ? '[data-scope]' : settingControl);
      if (target) focusControl(target);
      else this.focusGroup();
    }
  }
  update(key, editing = false, refresh = true) {
    const t = this.t, f = FIELDS[key], v = t.values[key];
    const row = this.settings.querySelector('[data-row="'+key+'"]');
    if (!row) return;
    const changed = t.changed(key);
    row.classList.toggle('adjusted', changed);
    row.querySelector('.restore').hidden = !changed;
    if (f.scoped) {
      const b = row.querySelector('.scope');
      b.textContent = tr(t.scoped(key) ? RIDES[t.ride].short : 'All');
      b.setAttribute('aria-pressed', t.scoped(key));
      b.setAttribute('aria-label', tr(f.label) + tr(t.scoped(key) ? ', this ride only' : ', all rides'));
      b.title = t.scoped(key) ? tr('Use this value as the shared setting') : tr('Adjust only the {ride}', { ride: tr(RIDES[t.ride].name).toLowerCase() });
    }
    if (f.choices) row.querySelectorAll('[data-choice]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.index === v));
    else if (typeof f.value === 'boolean') row.querySelector('input').checked = v;
    else {
      if (!editing) row.querySelector('input[type=number]').value = v;
      const range = row.querySelector('input[type=range]');
      range.value = v;
      range.style.setProperty('--fill',pct(f,v));
      range.style.setProperty('--default',pct(f,t.base(key)));
    }
    if (refresh) { this.describe(key); this.status(); }
  }
  status() {
    const t = this.t;
    this.el.querySelectorAll('[data-group]').forEach(b => {
      const page = b.dataset.group;
      b.setAttribute('aria-pressed', this.page === page);
      const changed = page === 'Changed' ? keys.some(k=>t.changed(k)) || t.local.some(o=>Object.keys(o).length) : GROUPS[page].some(k=>t.changed(k));
      b.classList.toggle('edited', changed);
    });
    this.output.textContent = t.dirty ? tr('Unsaved changes') : '';
    this.el.querySelector('[data-save]').classList.toggle('dirty',t.dirty);
  }
  tick(sim, time) {
    if (time < this.next) return;
    this.next = time + .05;
    const r = sim.telemetry(), m = this.t.values;
    const values = [r.speed+' cm/s', r.height+' / '+r.jump+' cm', r.tilt+'° / '+m.limit+'°', r.charge+'%'];
    const bar = [r.speed / (m.speed * sim.ride.pace), r.height / Math.max(102,r.jump), r.tilt / m.limit, r.charge / 100];
    this.gauges.forEach((el,i) => {
      el.querySelector('b').textContent = values[i];
      el.querySelector('i').style.setProperty('--fill',Math.min(100,bar[i]*100)+'%');
      el.classList.toggle('danger', i === 2 && bar[i] > .89);
    });
  }
}
