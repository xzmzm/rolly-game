// Menus and HUD. Plain DOM over the canvas.
import { t, languages, language, preference, systemLanguage } from './language.js';
import { RIDES } from './sim/tuning.js';
import { icon, rideIcon } from './icons.js';
import { fullscreenButton } from './fullscreen.js';
import { floorPlan } from './map.js';
import { focusControl } from './controller.js';
import { INFO } from './sim/catalog.js'; import { save, persist, golds } from './save.js'; import { WHEELS } from './render/mouse.js'; import { THEMES } from './render/sky.js';
const $ = (i) => document.getElementById(i), ui = $('ui'), I = (n, c = '') => `<svg class="${c}"><use href="#i-${n}"/></svg>`, K = (...k) => k.map((x) => `<kbd>${x}</kbd>`).join('');
export const fmt = (t) => { t = Math.floor(t * 100 + 1e-6) / 100; return `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`; };
export const medal = (i, t) => { const p = INFO[i].par; return t <= p[0] ? 1 : t <= p[1] ? 2 : t <= p[2] ? 3 : 0; };
const TK = { W: 'Left thumb', A: 'Left thumb', D: 'Left thumb', S: 'Thumb down', Space: 'Tap right', Shift: 'Hold top right' };
const PK = { W: 'Left stick up', A: 'Left stick left', D: 'Left stick right', S: 'Left stick down', Space: 'A', Shift: 'B' };
const padKey = key => ['A','B','X'].includes(key) ? `<kbd data-face="${key}">${key}</kbd>` : K(t(key));

function courseKeys(keys, pad) {
  if (pad) {
    if (keys.includes('A') && keys.includes('D')) return K(t('Left stick'));
    return keys.map(k => padKey(PK[k] || k)).join('');
  }
  return K(...(document.body.classList.contains('touch') ? [...new Set(keys.map(k => t(TK[k] || k)))] : keys));
}

function padHints(sheet) {
  const title = sheet.matches('.launchMenu');
  const showCycle = title || sheet.matches('.garage') || sheet.querySelector('.pauseHeading');
  return `<div class="padHints">
    <span>${icon('dpad')}${t('Move')}</span>
    <span class="choose">${padKey('A')}${t('Choose')}</span>
    <span class="adjust">${icon('adjust')}${t('Adjust')}</span>
    ${title ? '' : '<span>' + padKey('B') + t('Back') + '</span>'}
    ${showCycle ? '<span>' + padKey('X') + t('Next ride') + '</span>' : ''}
  </div>`;
}
const MN = ['No medal yet', 'Gold', 'Silver', 'Bronze'];
const art = (l, i) => { const t = THEMES[l.theme]; const hill = ['M0 74 60 74 60 68 128 68 128 74 152 74 152 62 226 62 226 52 300 52', 'M0 30Q70 34 110 56T210 70L300 74', 'M0 70H110A26 26 0 1 0 136 44 26 26 0 0 0 112 70H300', 'M0 66H70M84 66H150M164 60H220M236 56H300', 'M0 34 90 48 90 56 180 62 180 70 300 78', 'M0 70H300'][i]; return `<svg viewBox="0 0 300 92" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.top}"/><stop offset=".6" stop-color="${t.mid}"/><stop offset="1" stop-color="${t.hor}"/></linearGradient></defs><rect width="300" height="92" fill="url(#g${i})"/><circle cx="246" cy="24" r="13" fill="${i === 4 ? '#ffe28a' : t.sun}"/><path d="M0 92V82q20-10 44-2 18-12 44-1 24-9 48 1 22-12 50 0 26-10 50 0 30-9 64 2v10z" fill="${t.lit}" opacity=".85"/>${i === 5 ? '<path d="M120 70q-6-42 6-52l16 14h22l16-14q12 12 6 52z" fill="#e9963c"/><path d="M132 48h12M160 48h12" stroke="#3b1d10" stroke-width="3.5" stroke-linecap="round"/>' : ''}<path d="${hill}" fill="none" stroke="${i === 2 ? '#ffb921' : '#8a5530'}" stroke-width="7" stroke-linejoin="round"/>${i === 4 ? '<circle cx="42" cy="22" r="15" fill="#e2517a"/><path d="M29 18q13 8 26 0M31 28q12-8 23 1" stroke="#fff6" stroke-width="2" fill="none"/>' : ''}</svg>`; };
export class UI {
  constructor(a) {
    this.a = a;
    this.device = 'keys';
    this.pad = false;
    this.fullscreen = fullscreenButton();
    ui.addEventListener('click', e => {
      const b = e.target.closest('[data-a]');
      if (!b || b.disabled) return;
      a.sound('ui');
      a[b.dataset.a](b.dataset.v !== undefined ? +b.dataset.v : undefined);
    });
    ui.addEventListener('change', e => {
      if (e.target.matches('[data-language]')) a.language(e.target.value);
    });
    ui.addEventListener('input', e => {
      if (e.target.dataset.s) { save[e.target.dataset.s] = +e.target.value; persist(); a.volume(); }
    });
    $('tools').addEventListener('click', e => {
      const btn = e.target.closest('[data-tool]');
      if (btn) { btn.blur(); a[btn.dataset.tool](); }
    });
    $('bellCount').addEventListener('click', () => a.map());
    this.localize();
  }
  localize() {
    this.hs = '';
    this.fullscreen.sync();
    $('pause').innerHTML = icon('pause');
    $('pause').setAttribute('aria-label', t('Pause'));
    $('bellCount').setAttribute('aria-label', t('Bells and stations'));
    $('tools').innerHTML = `<button data-tool="map" aria-label="${t('Stations')}">${icon('map')}<span>${t('Stations')}</span></button>
      <button data-tool="tune" aria-label="${t('Ride tuning')}">${icon('tune')}<span>${t('Tune')}</span></button>
      <button data-tool="pause" aria-label="${t('Pause')}">${icon('pause')}</button>`;
    $('guide').dataset.touch = t('Steer on the left · Hold and release lower right to jump · Drag upper right to look');
    this.guide();
    if (!$('free').hidden) this.hud(true);
  }
  controls(device) {
    this.device = device;
    this.pad = device === 'pad';
    document.body.classList.toggle('pad', this.pad);
    document.body.classList.toggle('touch', device === 'touch');
    this.hs = null;
    this.guideUntil = null;
    this.guide();
    if (this.pad && ui.contains(document.activeElement)) focusControl(document.activeElement);
  }
  guide() {
    const pad = this.pad;
    $('guide').innerHTML = `
      <span>${K(pad ? t('Left stick') : 'WASD')} ${t('Run')}</span>
      <span>${pad ? K('LB','RB') : K('Q','E')} ${t('Left / right foot')}</span>
      <span>${pad ? padKey('A') : K('Space')} ${t('Hold, release to jump')}</span><span id="lookGuide"></span>
      <span>${pad ? padKey('X') : K('1–5')} ${t(pad ? 'Next ride' : 'Rides')}</span>
      <span>${K(pad ? 'Select' : 'Tab')} ${t('Tuning')}</span>
      ${pad ? '<span>' + K('Start') + ' ' + t('Pause') + '</span>' : ''}`;
    this.look(this.looking);
    const tune = ui.querySelector('.tuneLaunch kbd');
    if (tune) tune.textContent = pad ? 'Select' : 'Tab';
    for (const b of ui.querySelectorAll('.rideDock button'))
      b.title = (pad ? '' : (+b.dataset.v + 1) + ' · ') + b.getAttribute('aria-label');
    const shortcuts = pad ? { map: '', tune: 'Select', pause: 'Start' } : { map: 'M', tune: 'Tab', pause: 'P' };
    for (const el of $('tools').querySelectorAll('[data-tool]')) {
      const key = shortcuts[el.dataset.tool];
      el.title = el.getAttribute('aria-label') + (key ? ' (' + key + ')' : '');
    }
    this.fullscreen.shortcut();
  }
  look(active) {
    this.looking = active;
    $('lookGuide').innerHTML = this.pad ? K(t('Right stick')) + ' ' + t('Look') : active
      ? `${K(t('Move mouse'))} ${t('Look')} &nbsp; ${K(t('Click'))} / ${K('Esc')} ${t('Show cursor')}`
      : `${K(t('Click'))} ${t('Look')}`;
  }
  show(h, f = '.btn') {
    this.clearAssetHint();
    ui.innerHTML = h;
    const sheet = ui.querySelector('.launchMenu,.board,.card');
    sheet.insertAdjacentHTML('beforeend', padHints(sheet));
    const menu = ui.querySelector('.launch, .pauseHeading');
    if (menu) {
      const options = { auto: t('System') + ' · ' + languages[systemLanguage()], ...languages };
      menu.insertAdjacentHTML('beforeend', `<label class="language" title="${t('Language')}" data-choice="${options[preference]}">
        ${icon('language')}<span aria-hidden="true">${languages[language]}</span>
        <select data-language aria-label="${t('Language')}">${Object.entries(options).map(([id, name]) =>
          `<option value="${id}" ${preference === id ? 'selected' : ''}>${name}</option>`).join('')}</select>
      </label>`);
      menu.append(this.fullscreen.button);
    }
    focusControl(ui.querySelector('[autofocus]') || ui.querySelector(f));
  }
  clear() { this.clearAssetHint(); ui.innerHTML = ''; document.activeElement?.blur(); }
  move(d) { const b = [...ui.querySelectorAll('button:not(:disabled):not([tabindex="-1"]),input')].filter(el => el.getClientRects().length); if (!b.length) return; const i = b.indexOf(document.activeElement); b[(i + d + b.length) % b.length].focus(); }
  title(next, hall, ride) {
    this.show(`<div class="launch">
      <div class="launchMenu">
        <h1 aria-label="Rolly"><span aria-hidden="true">ROLLY</span></h1>
        <div class="venue">${t(hall?'Lantern Hall':INFO[next].name)}</div>
        <button class="mainPlay" data-a="play" data-v="${hall?-1:next}" autofocus>
          ${icon('play')}${t(hall?'Free ride':'Start course')}${icon('arrow')}
        </button>
        <div class="subMenu">
          <button data-a="levels">${icon('courses')} ${t('Courses')}</button>
          <button data-a="garage">${icon('garage')} ${t('Garage')}</button>
        </div>
        ${hall?'<button class="tuneLaunch" data-a="tune">'+icon('tune')+' '+t('Ride tuning')+' '+K(this.pad?'Select':'Tab')+'</button>':'<button class="tuneLaunch" data-a="play" data-v="-1">'+t('Free ride in Lantern Hall')+'</button>'}
      </div>
      <div class="rideDock">
        <div>${RIDES.map((r,i)=>`<button data-a="ride" data-v="${i}" aria-label="${t(r.name)}" title="${this.pad?'':(i+1)+' · '}${t(r.name)}">${rideIcon(i)}<span>${i+1}</span></button>`).join('')}</div>
        <strong></strong>
      </div>
    </div>`,'.mainPlay');
    this.selected(ride);
  }
  selected(i) {
    const dock = ui.querySelector('.rideDock');
    if (!dock) return;
    dock.querySelectorAll('button').forEach((b,k)=>b.setAttribute('aria-pressed',i===k));
    dock.querySelector('strong').textContent=t(RIDES[i].name);
    if (this.pad && dock.contains(document.activeElement)) focusControl(dock.querySelector('[aria-pressed=true]'));
  }
  garage(selected) {
    this.show(`<div class="sheet dusk"><div class="board garage">
      <div class="head"><h2>${t('Garage')}</h2><button data-a="back" class="subBtn">${icon('back')} ${t('Back')}</button></div>
      <div class="vehicles">${RIDES.map((r,i)=>`<button data-a="equip" data-v="${i}" aria-pressed="${selected===i}" ${selected===i?'autofocus':''}>
        ${rideIcon(i)}
        <b>${t(r.name)}</b><small>${t(r.note)}</small>
        <span>${selected===i?icon('check')+' '+t('Equipped'):K(i+1)+' '+t('Equip')}</span></button>`).join('')}</div>
      <div class="garageFoot"><button class="subBtn" data-a="wheels">${I('wedge')} ${t('Cheese locker')}</button><p>${t('Each ride handles differently in free ride. Timed courses use matching physics for all rides.')}</p></div>
    </div></div>`,'.vehicles button');
  }
  stations(sim) {
    const { stations, bells } = sim.level;
    this.show(`<div class="sheet dusk"><div class="board stations">
      <div class="head"><h2>${t('Lantern Hall')}</h2><button data-a="resume" class="subBtn">${icon('back')} ${t('Back')}</button></div>
      <p>${t('{n} of {total} bells rung. Pick a starting point and roll into the brass bell.', { n: sim.rung.size, total: bells.length })}</p>
      <div class="stationBody">
        <div class="stationList">${stations.map((s,i)=>`<button data-a="station" data-v="${i}"
            ${i===sim.station?'autofocus':''} class="${i && sim.rung.has(i-1)?'rung':''}">
          <small>${String(i).padStart(2,'0')}</small><b>${t(s.name)}</b>
          ${i?sim.rung.has(i-1)?icon('check'):icon('bell'):icon('arrow')}</button>`).join('')}</div>
        ${floorPlan(sim)}
      </div>
    </div></div>`,'.stationList button');
    const body = ui.querySelector('.stationBody');
    const highlight = e => {
      const button = e.target.closest('button');
      for (const node of body.querySelectorAll('button'))
        node.classList.toggle('linked', node.dataset.v === button?.dataset.v);
    };
    for (const type of ['pointerover','focusin','pointerleave']) body.addEventListener(type,highlight);
  }
  levels(cur) {
    this.show(`<div class="sheet"><div class="card">
      <div class="head"><h2>${t('Courses')}</h2><button class="btn s" data-a="closeLevels">${t('Back')}</button></div>
      <div class="lv">${INFO.map((l,i) => {
        const s = save.lv[l.id], m = s ? medal(i, s.t) : 0;
        return `<button data-a="play" data-v="${i}" ${i === Math.max(0,cur) ? 'autofocus' : ''}>
          <span class="sky">${art(l,i)}</span><span class="in"><h3>${t(l.name)}</h3><p>${t(l.tag)}</p>
          <span class="st"><span>${I('medal','m'+m)}${s ? fmt(s.t) : t('New')}</span>
          <span>${I('wedge')}${s?.ch || 0}/${l.wedges}</span>
          <span>${[...Array(l.gold)].map((_,k) => I('face',s?.gold?.includes(k)?'m1':'dim')).join('')}</span>
          </span></span></button>`;
      }).join('')}</div></div></div>`, '.lv button');
  }
  wheels() {
    const count = golds();
    this.show(`<div class="sheet"><div class="card n">
      <div class="head"><h2>${t('Cheese locker')}</h2><button class="btn s" data-a="garageBack">${t('Back')}</button></div>
      <p style="margin:0 0 16px">${t('You have {count} golden {wedges}. Every course hides a few.', { count, wedges: count === 1 ? 'wedge' : 'wedges' })}</p>
      <div class="wh">${WHEELS.map((w,i) => `<button data-a="wheel" data-v="${i}" aria-pressed="${save.wheel === i}" ${count < w.need ? 'disabled' : save.wheel === i ? 'autofocus' : ''}>
        <i style="background:radial-gradient(circle at 34% 40%,${w.pit} 0 9px,#0000 10px),radial-gradient(circle at 66% 62%,${w.pit} 0 7px,#0000 8px),radial-gradient(circle at 60% 28%,${w.pit} 0 5px,#0000 6px),${w.rind}"></i>${t(w.name)}
        <small>${count < w.need ? t('{count} golden',{count:w.need}) : t(save.wheel === i ? 'Rolling' : 'Ready')}</small></button>`).join('')}</div>
    </div></div>`, '.wh button:enabled');
  }
  pause(hall = false) {
    const heading = `<div class="pauseHeading"><h2>${t('Paused')}</h2></div>`;
    const sound = `<label>${t('Music')}<input ${hall?'':'id="mv"'} type="range" min="0" max="1" step=".05" value="${save.mv}" data-s="mv"></label>
      <label>${t('Sounds')}<input ${hall?'':'id="sv"'} type="range" min="0" max="1" step=".05" value="${save.sv}" data-s="sv"></label>`;
    if (hall) {
      this.show(`<div class="sheet dusk"><div class="board pauseMenu">
        ${heading}
        <div class="col">
          <button class="mainPlay" data-a="resume" autofocus>${icon('play')} ${t('Resume')}</button>
          <div class="pair"><button class="subBtn" data-a="tune">${icon('tune')} ${t('Ride tuning')}</button>
          <button class="subBtn" data-a="map">${icon('map')} ${t('Stations')}</button>
          <button class="subBtn" data-a="garage">${icon('garage')} ${t('Garage')}</button>
          <button class="subBtn" data-a="again">${icon('reset')} ${t('Restart hall')}</button></div>
          ${sound}
          <div class="pair"><button data-a="levels" class="subBtn">${t('Courses')}</button>
          <button data-a="home" class="subBtn">${t('Title screen')}</button></div>
        </div>
        <p class="shortcuts">${K('C')} ${t('Recenter')} ${K('M')} ${t('Stations')} ${K('H')} ${t('Hide HUD')}</p>
      </div></div>`,'.mainPlay');
      return;
    }
    this.show(`<div class="sheet"><div class="card n">${heading}<div class="col">
      <button class="btn" data-a="resume" autofocus>${t('Keep rolling')}</button>
      <button class="btn b" data-a="again">${t('Restart course')}</button>
      ${sound}
      <div class="row"><button class="btn s" data-a="levels">${t('Courses')}</button>
      <button class="btn s" data-a="home">${t('Title screen')}</button></div>
    </div></div></div>`);
  }
  result(i, r) {
    this.lastResult = r;
    const m = medal(i,r.t), nx = i + 1 < INFO.length, tgt = m === 1 ? null : INFO[i].par[m ? m-2 : 2];
    const faster = r.old ? t('{time} faster',{time:(r.old-r.t).toFixed(2)}) : t('First finish');
    this.show(`<div class="sheet" style="background:none;place-items:center end;padding-right:max(20px,6vw)"><div class="card n">
      <h2>${t(INFO[i].name)}</h2>
      <div class="res"><svg class="md m${m}"><use href="#i-medal"/></svg>
        <span class="big">${fmt(r.t)}</span>
        <span>${r.pb ? `<em>${t('Personal best!')}</em> ${faster}` : t('Best {time}',{time:fmt(r.old)})}<br>
        ${tgt ? t('{medal} at {time}', {medal:t(MN[m ? m-1 : 3]), time:fmt(tgt)}) : t('Gold')}</span>
      </div>
      <div class="fx"><span>${I('wedge')}${r.ch}/${r.cht}</span>
        <span>${[...Array(r.au)].map((_,k)=>I('face',r.gold.has(k)?'m1':r.had.includes(k)?'m2':'dim')).join('')}</span>
        <span>${t('Falls')} ${r.falls}</span><span>${t('Style')} ${r.style}</span></div>
      ${r.unlock ? `<p style="margin:0 0 18px"><b>${t('New wheel')} · ${t(r.unlock)}</b></p>` : ''}
      <div class="row">${nx ? `<button class="btn" data-a="play" data-v="${i+1}" autofocus>${t('Next course')}</button>`
        : `<button class="btn" data-a="levels" autofocus>${t('Courses')}</button>`}
        <button class="btn b" data-a="again">${t('Again')}</button></div>
      <div class="row" style="margin-top:16px"><button class="btn s" data-a="levels">${t('Courses')}</button>
        <button class="btn s" data-a="home">${t('Title screen')}</button></div>
    </div></div>`);
  }
  // HUD
  hud(on) {
    $('hud').hidden = !on || !!this.L?.hall;
    $('free').hidden = !on || !this.L?.hall;
    if (on) {
      const pause = this.L?.hall ? document.querySelector('[data-tool=pause]') : $('pause');
      pause.before(this.fullscreen.button);
    }
  }
  screenHint(text) {
    const hint = $('screenHint');
    hint.textContent = text;
    setTimeout(() => { if (hint.textContent === text) hint.textContent = ''; }, 5000);
  }
  clearAssetHint() {
    const hint = $('screenHint');
    if (hint.textContent === this.assetHint) hint.textContent = '';
    this.assetHint = null;
  }
  async waitForAsset(pending, name, current) {
    const hint = $('screenHint'), label = t(name);
    const message = t('Loading {name}…', {name: label});
    const timer = setTimeout(() => {
      if (current()) hint.textContent = this.assetHint = message;
    }, 180);
    try {
      await pending;
      return current();
    } catch {
      if (current()) {
        this.assetHint = t('Couldn’t load {name}. Try again.', {name: label});
        this.screenHint(this.assetHint);
      }
      return false;
    } finally {
      clearTimeout(timer);
      if (this.assetHint === message) this.clearAssetHint();
    }
  }
  spot(name, detail = '', duration = 1650) {
    const el = $('notice');
    el.innerHTML = `<b>${t(name)}</b>${detail?`<span>${t(detail)}</span>`:''}`;
    el.classList.add('visible');
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(()=>el.classList.remove('visible'),duration);
  }
  ride(i) {
    this.spot(RIDES[i].name, RIDES[i].note);
  }
  hallTick(sim) {
    const p = sim.pl;
    if (this.n !== sim.rung.size) {
      this.n = sim.rung.size;
      $('bellCount').innerHTML = `${icon('bell')} <b>${this.n}</b><small>/ ${sim.level.bells.length}</small>`;
    }
    const jumping = $('jumpCharge');
    jumping.classList.toggle('visible',p.charging);
    if (p.charging) jumping.style.setProperty('--power',(p.charge*100)+'%');
    const hint = $('guide');
    this.guideUntil ??= Math.max(9, sim.clock + 6);
    hint.classList.toggle('fade', sim.clock > this.guideUntil && sim.t > 12);
  }
  start(L, i) { this.L = L;
    clearTimeout(this.noticeTimer);
    $('notice').classList.remove('visible');
    if (L.hall) { this.n=-1; this.guideUntil=9; $('guide').classList.remove('fade'); return; }
    this.hs=''; $('hint').classList.remove('on'); this.i = i; $('nt').textContent = '/' + L.cheese.length; $('gl').innerHTML = L.gold.map(() => I('face')).join(''); this.n = -1; this.m = -1; $('pop').innerHTML = ''; }
  tick(sim) {
    if (sim.level.hall) return this.hallTick(sim);
    if (this.n !== sim.got.size) { this.n = sim.got.size; $('n').textContent = this.n; if (this.n) { const c = $('count'); c.classList.add('hit'); clearTimeout(this.ht); this.ht = setTimeout(() => c.classList.remove('hit'), 90); } } [...$('gl').children].forEach((e, k) => e.classList.toggle('on', sim.gotGold.has(k)));
    const clock = sim.clock, m = medal(this.i, clock); $('tm').textContent = `${Math.floor(clock / 60)}:${(Math.floor(clock * 10) / 10 % 60).toFixed(1).padStart(4, '0')}`; if (m !== this.m) { this.m = m; $('tg').innerHTML = m ? `${I('medal', 'm' + m)}${fmt(INFO[this.i].par[m - 1])}` : ''; }
    const ch = $('charge'), pl = sim.pl; ch.classList.toggle('on', pl.drift > 0); if (pl.drift) { ch.firstElementChild.style.cssText = `width:${Math.min(100, pl.charge / 1.25 * 100)}%;background:${pl.charge > 1.25 ? '#ffb01f' : pl.charge > .55 ? '#ffe27a' : '#fff'}`; }
    let h = null;
    for (const q of this.L.hints) if (q.p.distanceTo(pl.p) < q.r) h = q;
    const key = h ? h.text : '';
    if (key !== this.hs) {
      this.hs = key;
      const e = $('hint');
      if (h) e.innerHTML = courseKeys(h.keys, this.pad) + ' ' + t(h.text);
      e.classList.toggle('on', !!h);
    }
  }
  pop(text, sub, color = '#ffd23f') { const p = $('pop'), d = document.createElement('div'); d.textContent = t(text); d.style.color = color; if (sub) { const s = document.createElement('small'); s.textContent = t(sub); d.append(s); } p.replaceChildren(d); setTimeout(() => d.remove(), 950); }
  wipe(mid, fast) { const w = $('wipe'), S = Math.hypot(innerWidth, innerHeight) * 2.7, set = (x) => { const v = `${x}px,auto`; w.style.maskSize = v; w.style.webkitMaskSize = v; }, D = fast ? 210 : 330; w.style.visibility = 'visible'; const run = (a, b, done) => { const t0 = performance.now(), f = () => { const k = Math.min(1, (performance.now() - t0) / D), e = a > b ? 1 - (1 - k) ** 2.4 : k ** 2.4; set(a + (b - a) * e); k < 1 ? setTimeout(f, 12) : done(); }; f(); }; run(S, 0, () => { mid(); setTimeout(() => run(0, S, () => w.style.visibility = 'hidden'), 60); }); }
}
