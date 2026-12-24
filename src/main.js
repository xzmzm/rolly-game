import * as T from 'three';
import { preference, setLanguage, t as tr } from './language.js';
import { Practice } from './sim/practice.js';
import { CM, RIDES, Tuning, rideIndex } from './sim/tuning.js';
import { HallView } from './render/hall.js';
import { Tuner } from './tuner.js';
import { focusControl, navigate } from './controller.js';
import { initCore, initMats, geo, GU, models } from './render/core.js'; import { Sky } from './render/sky.js'; import { Post } from './render/post.js'; import { FX } from './render/fx.js'; import { Rider } from './render/rider.js'; import { Cam } from './render/camera.js'; import { WHEELS } from './render/mouse.js';
import { Sim, DT } from './sim/sim.js'; import { INFO } from './sim/catalog.js'; import { Bot } from './sim/bot.js'; import { Input } from './input.js'; import { Audio } from './audio.js'; import { UI, medal } from './ui.js'; import { save, persist, golds, putGhost, getGhost, loadTuning } from './save.js';
const HALL = -1;
const V = T.Vector3, Q = new URLSearchParams(location.search), canvas = document.getElementById('c'), { lerp, clamp } = T.MathUtils;

const loader = window.rollyLoader;
// Yield a paint before each expensive WebGL setup pass.
function paintStage(step) {
  loader.step(step);
  return new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

let courses;
function prepareCourse(i) {
  if (i === HALL) return;
  const pending = [
    !courses && import('./courses.js').then(module => { courses = module; }),
    models.load('wedge'),
    // The replay ghost rides the cheese wheel, even on a different skin.
    save.lv[INFO[i].id] && models.load('wheel'),
    INFO[i]?.cat && models.load('cat'),
  ].filter(Boolean);
  if (pending.length) return Promise.all(pending);
}

async function boot() {
  if (loader.failed) return;
  loader.step(1);
  const initial = Q.has('level') && INFO[+Q.get('level')] ? +Q.get('level') : HALL;
  const initialRide = rideIndex(Number(Q.get('ride')) - 1, rideIndex(save.ride));
  const tuning = new Tuning(loadTuning(), initialRide);
  const fonts = Promise.all([document.fonts.load('40px "RollyDisplay"'), document.fonts.load('600 16px RollyText')]);
  try {
    await Promise.all([setLanguage(), models.load('core'),
      initialRide === 4 && models.load('wheel'), prepareCourse(initial),
      // Standalone capture tools can jump to any embedded course synchronously.
      !models.packs && Q.has('debug') && initial === HALL && prepareCourse(0),
      Promise.race([fonts.catch(() => {}), new Promise(r => setTimeout(r, 1500))])]);
  } catch (error) {
    console.error(error);
    loader.fail();
    return;
  }
  await paintStage(2);
  if (loader.failed) return;
  const R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.autoClear = true; R.info.autoReset = false;
  initCore(R); initMats(); const scene = new T.Scene(), sky = new Sky(R, scene), post = new Post(R), fx = new FX(scene), rider = new Rider(scene), cam = new Cam(), audio = new Audio(), input = new Input(canvas);
  // Mirror passes use the base coat. The fine shell fur only needs to draw once.
  cam.c.layers.enable(1);
  for (const layer of rider.mouse.shells) layer.layers.set(1);
  let pauseFrom = 'title', menuFrom = 'title';
  audio.mv = save.mv; audio.sv = save.sv; let sim, view, cat, level = 0, state = 'title', acc = 0, slow = 0, stop = 0, bot = null, rec = [], recT = 0, ghost = null, doneT = 0, time = 0, wiping = false;
  const gh = new T.Group();
  gh.visible = false;
  scene.add(gh);
  const S = { p: new V(), u: new V(), f: new V(), lean: 0, spin: 0, squash: 0, trick: 0, vf: 0 }, a = { p: new V(), u: new V(), f: new V() }; const grab = (o) => { const p = sim.pl; o.p.copy(p.p); o.u.copy(p.u); o.f.copy(p.f); o.reversed = p.reversed; o.lean = p.lean; o.spin = p.spin; o.squash = p.squash; o.trick = p.trick ? p.trick.t : 0; o.vf = p.v.dot(p.f) - p.vsPrev.dot(p.f); };

  function load(i) {
    if (view) { scene.remove(view.o); view.dispose(); }
    if (cat) { scene.remove(cat.o); cat = null; }
    level = i;
    const hall = i === HALL;
    sim = hall ? new Practice(tuning) : new Sim(courses.make(i));
    const L = sim.level;
    view = hall ? new HallView(L) : new courses.LevelView(L);
    scene.add(view.o);
    sky.set(hall ? 'hall' : INFO[i].theme, hall ? -100 : Math.min(...L.path.map((p) => p.p.y)) - 27);
    if (!hall && INFO[i].cat) { cat = new courses.Cat(); scene.add(cat.o); }
    input.free = hall;
    rider.w.choose(tuning.ride, hall);
    post.fin.uniforms.uExp.value = sky.theme.exp;
    post.fin.uniforms.uSat.value = sky.theme.sat;
    post.fin.uniforms.uBloom.value = 1;
    post.fin.uniforms.uHall.value = hall ? 1 : 0;
    post.fin.uniforms.uC.value.set(.5, .52);
    restart();
  }
  function resetCamera() {
    acc = 0; grab(a); grab(S); cam.snap = true;
    cam.f.copy(sim.pl.f); cam.u.set(0, 1, 0);
    cam.ty = null; cam.oy = cam.orbit = sim.lookYaw ?? 0; cam.op = cam.trauma = 0;
    fx.hist.length = 0;
    rider.vel.set(0, 0, 0);
    for (const strand of [...rider.mouse.sc, rider.mouse.tl]) strand.fresh = true;
  }
  function restart() {
    sim.reset(); sim.events.length = 0; resetCamera();
    rec = []; recT = 0; ghost = null;
    doneT = slow = stop = 0; bot = null;
    input.clear();
  }
  function enter(i, startAudio = false) {
    if (i !== level) load(i); else restart();
    if (i !== HALL && save.lv[INFO[i].id]) ghost = getGhost(INFO[i].id);
    if (ghost && !gh.children.length) {
      const mat = new T.MeshBasicMaterial({ color: '#fff4d0', transparent: true, opacity: .2, depthWrite: false });
      const mouse = new T.Mesh(geo('mouse'), mat);
      mouse.position.y = .8;
      gh.add(new T.Mesh(geo('wheel'), mat), mouse);
    }
    state = 'play'; ui.clear(); ui.start(sim.level, level); ui.hud(true);
    if (startAudio) { audio.pause(false); audio.setSong(i === HALL ? 'hall' : INFO[i].theme); }
  }
  const wipe = (f, fast) => { if (wiping) return; wiping = true; ui.wipe(() => { f(); wiping = false; }, fast); };
  let rideRequest = 0, courseRequest = 0, pendingRide;
  const act = {
    async language(choice, remember = true) {
      try {
        if (!await setLanguage(choice, remember)) return;
      } catch {
        const select = document.querySelector('[data-language]');
        if (select) select.value = preference;
        ui.screenHint(tr('Couldn’t load that language. Try again.'));
        return;
      }
      ui.localize();
      panel.localize();
      view.localize?.(sim.level.stations);
      if (state === 'title') title();
      if (state === 'pause') ui.pause(level === HALL);
      if (state === 'map') ui.stations(sim);
      if (state === 'menu') ui.levels(level);
      if (state === 'garage') ui.garage(tuning.ride);
      if (state === 'locker') ui.wheels();
      if (state === 'done') ui.result(level, ui.lastResult);
      if (remember) focusControl(document.querySelector('[data-language]'));
    },
    sound: (n) => audio.play({ type: n }, sim), volume() { audio.mv = save.mv; audio.sv = save.sv; audio.vol(); },
    async play(i, fast = false) {
      if (wiping || (i !== HALL && !INFO[i])) return;
      audio.start(); panel.close(); ui.clearAssetHint();
      const request = ++courseRequest;
      const pending = prepareCourse(i);
      if (pending) {
        const menu = document.querySelector('#ui > *');
        const current = () => request === courseRequest && (!menu || menu.isConnected) && !wiping;
        if (!await ui.waitForAsset(pending, INFO[i].name, current)) return;
      }
      input.startLook();
      wipe(() => enter(i, true), fast);
    },
    again() {
      if (state === 'done') return act.play(level, true);
      panel.close();
      if (state !== 'play') { audio.pause(false); input.startLook(); }
      wipe(() => enter(level, true), true);
    },
    home() {
      input.stopLook(); panel.close(); audio.pause(false);
      const fromLevels = state === 'menu';
      const go = () => {
        state = 'title'; ui.hud(false);
        if (level !== initial) load(initial); else restart();
        audio.setSong('title'); title();
        if (fromLevels && input.last === 'pad') focusControl(document.querySelector('#ui [data-a=levels]'));
      };
      state === 'title' ? title() : wipe(go);
    },
    levels() {
      panel.close();
      menuFrom = state;
      state = 'menu';
      ui.levels(level);
    },
    closeLevels() {
      if (menuFrom === 'pause') { state = 'pause'; ui.pause(level === HALL); }
      else if (menuFrom === 'done') { state = 'done'; ui.result(level, ui.lastResult); }
      else return act.home();
      if (input.last === 'pad') focusControl(document.querySelector('#ui [data-a=levels]'));
    },
    wheels() { state = 'locker'; ui.wheels(); },
    garageBack() {
      state = 'garage'; ui.garage(tuning.ride);
      if (input.last === 'pad') focusControl(document.querySelector('#ui [data-a=wheels]'));
    },
    wheel(i) {
      if (!WHEELS[i] || golds() < WHEELS[i].need) return;
      return act.ride(4, i);
    },
    async ride(i, skin) {
      if (!RIDES[i]) return;
      ui.clearAssetHint();
      const request = ++rideRequest;
      const pending = i === 4 && models.load('wheel');
      // Keep the current ride and its physics until the selection is ready.
      pendingRide = pending ? i : undefined;
      if (pending) {
        const ready = await ui.waitForAsset(pending, RIDES[i].name, () => request === rideRequest);
        if (request !== rideRequest) return;
        pendingRide = undefined;
        if (!ready) return;
      }
      if (skin !== undefined) { save.wheel = skin; rider.w.skin(skin); }
      save.ride = i; persist();
      if (level === HALL) sim.select(i); else tuning.select(i);
      rider.w.choose(i, level === HALL);
      grab(a); grab(S);
      panel.sync();
      if (state === 'title') ui.selected(i);
      if (state === 'garage') ui.garage(i);
      if (state === 'locker') ui.wheels();
      if (state === 'pause') ui.screenHint(tr(RIDES[i].name));
      if (state === 'play') {
        if (level === HALL) ui.ride(i);
        else ui.pop(RIDES[i].name);
        audio.play({ type: 'vehicle' }, sim);
      }
    },
    garage() {
      panel.close(); if (state !== 'garage') pauseFrom = state;
      state = 'garage';
      ui.garage(tuning.ride);
    },
    equip(i) { return act.ride(i); },
    back() {
      if (pauseFrom === 'pause') { state = 'pause'; ui.pause(level === HALL); }
      else { state = 'title'; title(); }
      if (input.last === 'pad') focusControl(document.querySelector('#ui [data-a=garage]'));
    },
    resume(look = true) {
      input.clear(); state = 'play'; ui.clear(); ui.hud(true); audio.pause(false);
      if (look) input.startLook();
    },
    tune() {
      if (level !== HALL) return;
      if (state === 'pause') act.resume(false);
      if (state === 'title') { audio.start(); enter(HALL, true); }
      if (state !== 'play') return;
      if (panel.open) {
        panel.close();
        if (restoreLook) input.startLook();
      } else {
        restoreLook = input.looking;
        input.stopLook();
        panel.toggle();
      }
    },
    pin(i) { act.station(i); },
    station(i) {
      if (level !== HALL || !sim.level.stations[i]) return;
      sim.teleport(i); resetCamera(); panel.close(); input.clear();
      if (state !== 'play') act.resume();
      ui.spot(sim.level.stations[i].name);
    },
    pause() { pause(); },
    map() {
      if (level !== HALL || sim.finished) return;
      input.stopLook();
      panel.close(); input.clear(); state = 'map'; ui.hud(false); audio.pause(true);
      ui.stations(sim);
    },
  };
  const ui = new UI(act);
  const panel = new Tuner(tuning, act);
  let restoreLook = false;
  const next = () => {
    if (initial !== HALL) return initial;
    const i = INFO.findIndex((l) => !save.lv[l.id]);
    return i < 0 ? 0 : i;
  };
  const title = () => {
    if (level === HALL) {
      sim.pl.f.set(.828, 0, .56).normalize();
      resetCamera();
    }
    ui.title(next(), initial === HALL, tuning.ride);
  };

  function finish() {
    input.stopLook();
    const id = INFO[level].id, old = save.lv[id], t = sim.clock, had = old?.gold || [], g0 = golds(), pb = !old || t < old.t; save.lv[id] = { t: pb ? t : old.t, ch: Math.max(old?.ch || 0, sim.got.size), gold: [...new Set([...had, ...sim.gotGold])], style: Math.max(old?.style || 0, sim.style) }; if (pb && !bot) putGhost(id, rec); persist();
    const g1 = golds(), un = WHEELS.find((w) => w.need > g0 && w.need <= g1); ui.hud(false); ui.result(level, { t, pb, old: old?.t, best: save.lv[id].t, ch: sim.got.size, cht: sim.level.cheese.length, gold: sim.gotGold, had, aut: sim.level.gold.length, falls: sim.falls, style: sim.style, unlock: un?.name }); state = 'done'; if (medal(level, t)) setTimeout(() => audio.play({ type: 'medal' }, sim), 300);
  }
  function events() {
    const P = sim.pl, foot = P.p.clone().addScaledVector(P.u, .05 - sim.radius);
    for (const e of sim.events) {
      audio.play(e, sim);
      if (level === HALL && (e.type === 'jump' || e.type === 'land' || e.type === 'flat' || e.type === 'bonk')) {
        const land = e.type !== 'jump';
        const k = land ? Math.min(1, (e.v || 10) / 15) : .45 + e.charge * .35;
        if (e.type === 'bonk') foot.lerp(P.p, .64);
        if (e.type === 'flat' && sim.bails === 1 && !P.tip?.assist) {
          ui.spot('Move or jump to get up', '', Math.min(1100, tuning.values.recovery * 410));
        }
        fx.scatter(P, foot, Math.round(3 + 10 * k), sim.ride.id === 'donut', true);
        if (land) cam.shake(.08 + k * .21);
        continue;
      }
      switch (e.type) {
        case 'bell':
          fx.spark(e.pos, 26, [1,.74,.23], 4.4); fx.ring(e.pos, [1,.74,.3], 2, .5);
          ui.spot(e.all ? 'All bells rung!' : e.name, tr('{n} / {total} bells', {n:sim.rung.size, total:sim.level.bells.length}));
          if (e.all) fx.confetti(e.pos.clone().setY(e.pos.y + 4), 120);
          break;
        case 'tip': cam.shake(.22); break;
        case 'domino': if (e.pos.distanceTo(P.p) < 10) cam.shake(.11); break;
        case 'jump': fx.dust(foot, 7, 2.2); break; case 'land': if (e.v > 3) { fx.dust(foot, Math.min(16, e.v), 2 + e.v * .13, .3 + e.v * .012); cam.shake(Math.max(0, e.v - 12) * .02); } break;
        case 'cheese': fx.spark(e.pos, 7, [1, .72, .18], 3.4); break; case 'gold': fx.spark(e.pos, 34, [1, .8, .3], 7); fx.ring(e.pos, [1, .85, .4], 4, .6); ui.pop('Golden wedge!', '', '#ffe07a'); stop = .07; break;
        case 'stomp': fx.ring(foot, [1, .8, .35], 1.6 + e.n * .7, .4); fx.spark(foot, 6 + e.n * 5, [1, .7, .2], 5); cam.shake(.14 + e.n * .07); break; case 'boost': fx.spark(foot, 14, [1, .62, .15], 6); cam.shake(.16); break;
        case 'style': ui.pop(e.name, `+${e.pts}${e.combo > 1 ? `  x${e.combo}` : ''}`); break; case 'bail': fx.dust(P.p, 10, 3, .4); fx.burst(P.p, 5, { ty: 1, r: 1, gg: .9, bb: .3, add: .5, life: .9, s0: .3, s1: .1 }, 2.4, 2.5); cam.shake(e.kind === 'bonk' ? .45 : .55); stop = .05; if (e.kind === 'flop') ui.pop('Flop', 'finish the flip before you land', '#fff'); break;
        case 'bonk': cam.shake(e.v * .025); fx.dust(P.p, 4, 2); break; case 'smash': fx.chips(e.pos, 16, e.v, ['#3a86b0', '#f3e7cf', '#d8402a', '#f3e7cf'], .3, 6); fx.dust(e.pos, 4, 3, .36); cam.shake(.22); stop = Math.max(stop, .025); break;
        case 'pin': fx.spark(e.pos.clone().setY(e.pos.y + .7), 3, [1, .95, .85], 3); cam.shake(.07); break; case 'bowl': if (e.strike) { ui.pop('STRIKE!', '', '#ff5a3c'); fx.confetti(e.pos, 50); } else if (e.n > 2) ui.pop(tr('{n} pins', {n:e.n}), '', '#fff'); break;
        case 'slam': { const d = e.pos.distanceTo(P.p); fx.dust(e.pos.clone().setY(e.pos.y + .3), 22, 8, .8); cam.shake(clamp(.9 - d * .035, 0, .8)); break; } case 'trap': fx.dust(e.pos, 12, 5, .5); cam.shake(.4); ui.pop('SNAP!', '', '#fff'); break; case 'bumper': fx.ring(P.p, [1, .5, .3], 1.8, .25); cam.shake(.2); break;
        case 'checkpoint': { const f = new V(Math.cos(sim.level.cps[e.i].yaw), 0, -Math.sin(sim.level.cps[e.i].yaw)); for (const s of [-1, 1]) fx.spark(e.pos.clone().addScaledVector(f, s * 2.7).setY(e.pos.y + 2.3), 14, [1, .75, .25], 4); ui.pop('Checkpoint', '', '#fff'); break; }
        case 'crack': fx.chips(e.pos, 7, new V(), ['#9a6a40', '#7a4a2a'], .2, 3); break; case 'yarn': cam.shake(.6); ui.pop('RUN!', '', '#ff6f9c'); break; case 'yarnend': fx.dust(e.pos, 20, 6, 1); ui.pop('Phew', '', '#fff'); break; case 'respawn': grab(a); grab(S); cam.snap = true; cam.f.copy(P.f); cam.ty = null; cam.oy = 0; fx.hist.length = 0; break;
        case 'fall': if (state === 'play') setTimeout(() => { if (state === 'play') ui.wipe(() => {}, true); }, 420); break;
        case 'finish': fx.confetti(e.pos.clone().setY(e.pos.y + 4), 150); slow = .9; doneT = 1.7; ui.pop('Home sweet hole!'); cam.shake(.3); break;
      }
    } sim.events.length = 0;
  }
  let W = 0, H = 0, scale = Q.has('dpr') ? +Q.get('dpr') : Math.min(devicePixelRatio, 1.75, Math.max(.8, Math.sqrt(1.8e6 / (innerWidth * innerHeight)))), ft = 16; const maxS = scale;
  const size = () => { W = innerWidth; H = innerHeight; const w = Math.round(W * scale), h = Math.round(H * scale); R.setPixelRatio(1); R.setSize(w, h, false); post.size(w, h); sky.size(w, h); cam.c.aspect = W / H; cam.c.updateProjectionMatrix(); cam.shift = W / H > 1.15 ? 1.5 * Math.min(1, (W / H) / 1.6) : 0; }; addEventListener('resize', size); size();
  input.onZoom = (delta) => {
    if (state === 'play' && level === HALL) {
      tuning.change('distance', tuning.values.distance + clamp(delta, -100, 100) * .008 * CM);
      panel.sync();
    }
  };
  input.onDrag = (x, y) => state === 'play' && cam.drag(x, y);
  input.canLook = () => state === 'play' && !panel.open;
  input.onLook = active => ui.look(active);
  const pause = () => {
    if (state !== 'play' || sim.finished) return;
    input.stopLook(); panel.close(); input.clear(); state = 'pause';
    ui.hud(false); ui.pause(level === HALL); audio.pause(true);
  };
  addEventListener('blur', () => { if (!Q.has('debug')) pause(); });
  document.getElementById('pause').addEventListener('click', pause);
  addEventListener('pointerdown', e => {
    input.last = e.pointerType === 'touch' ? 'touch' : 'mouse';
    if (e.pointerType !== 'mouse') input.stopLook();
  }, true);
  const idle = { steer: 0, throttle: 0, jump: false, drift: false };

  function tick(dt) {
    const menu = panel.open ? 'tune' : state === 'play' ? false : state;
    const I = input.read(dt, menu); time += dt;
    const device = input.last === 'mouse' ? 'keys' : input.last;
    if (ui.device !== device) {
      ui.controls(device);
      panel.controller(ui.pad);
      if (ui.pad && state === 'play' && !audio.on) audio.start();
    }
    if (state !== 'play') input.pendingJump = false;
    else if (level === HALL && input.last === 'touch' && document.getElementById('free').hidden) ui.hud(true);
    input.captureTab = level === HALL && (state === 'play' || state === 'title');
    if (!wiping && menu && (input.padMove || input.hit.has('PadA')))
      navigate(panel.open ? panel.el : document.getElementById('ui'), input.padMove, input.take('PadA'));
    if (!wiping && input.take('PadX') && ['title', 'garage', 'play', 'pause'].includes(state))
      act.ride(((pendingRide ?? tuning.ride) + 1) % RIDES.length);
    if (input.captureTab && input.take('Tab')) act.tune();
    if (state === 'play') {
      if (input.take('Escape', 'KeyP') || (panel.open && input.take('PadB'))) {
        if (panel.open) panel.close(); else pause();
      }
      if (input.take('KeyR') || (!panel.open && input.take('PadY'))) act.again();
      if (level === HALL && input.take('KeyM')) act.map();
      if (level === HALL && input.take('KeyH')) ui.hud(document.getElementById('free').hidden);
      if (level === HALL && input.take('KeyC')) {
        cam.oy = Math.atan2(sim.pl.f.x, -sim.pl.f.z); cam.op = 0; cam.idle = 0;
      }
    } else {
      if (input.take('ArrowDown', 'ArrowRight', 'KeyS', 'KeyD')) ui.move(1);
      if (input.take('ArrowUp', 'ArrowLeft', 'KeyW', 'KeyA')) ui.move(-1);
      if (input.take('Escape', 'PadB') || (state === 'map' && input.take('KeyM'))) {
        if (state === 'pause' || state === 'map') act.resume();
        else if (state === 'garage') act.back();
        else if (state === 'locker') act.garageBack();
        else if (state === 'menu') act.closeLevels();
        else if (state === 'title' || state === 'done') act.home();
      }
    }
    if (['play', 'title', 'garage'].includes(state)) for (let i = 0; i < RIDES.length; i++)
      if (input.take('Digit' + (i + 1), 'Numpad' + (i + 1))) state === 'garage' ? act.equip(i) : act.ride(i);
    input.hit.clear();
    const showcase = state === 'title' || (['garage', 'locker'].includes(state) && pauseFrom === 'title') || (state === 'menu' && menuFrom === 'title');
    const run = state === 'play' || showcase || state === 'done'; let ts = 1; if (slow > 0) { slow -= dt; ts = .32; } if (stop > 0) { stop -= dt; ts = .02; }
    if (level === HALL) sim.lookYaw = cam.orbit ?? cam.oy;
    if (run) { acc += Math.min(dt, .05) * ts; const inp = state === 'play' ? I : idle; while (acc >= DT) { input.pendingJump = false; grab(a); sim.step(DT, bot && state === 'play' ? bot.step() : inp); acc -= DT; if (level !== HALL && sim.running && !sim.finished && (recT -= DT) <= 0) { recT += 1 / 15; const p = sim.pl; rec.push([...p.p, ...p.f, ...p.u]); } } const k = acc / DT, n = {}; Object.assign(n, { p: new V(), u: new V(), f: new V() }); grab(n);
      // Put both snapshots in the same axle frame before interpolation.
      if (a.reversed !== n.reversed) {
        a.f.negate(); a.lean *= -1; a.spin *= -1; a.vf *= -1;
        a.reversed = n.reversed;
      }
      S.p.lerpVectors(a.p, n.p, k); S.u.lerpVectors(a.u, n.u, k).normalize(); S.f.lerpVectors(a.f, n.f, k).normalize(); for (const q of ['lean', 'spin', 'squash', 'vf']) S[q] = lerp(a[q], n[q], k); S.trick = n.trick; }
    const P = sim.pl, vdt = run ? dt * ts : 0; GU.uTime.value = time; events(); if (state === 'play' && doneT > 0 && (doneT -= dt) <= 0) finish();
    rider.mouse.coat(state !== 'play');
    rider.update(Math.max(vdt, 1e-4), S, sim, showcase);
    view.update(sim, Math.max(vdt, 1e-4), time);
    const below = panel.open && W <= 740 && W < H;
    // Keep the same framing while editing on wide screens. Only shift
    // the rider when the tuning sheet would actually cover the action.
    const clearance = panel.open ? panel.el.offsetWidth + H * .24 + 24 : 0;
    cam.inset = panel.open && !below ? clamp(clearance / W - .5, 0, .27) : 0;
    cam.lowerInset = below ? (panel.el.offsetHeight + 6) / H : 0;
    cam.update(dt, S, sim, showcase ? 'title' : 'play');
    if (run && level === HALL) fx.contact(vdt, sim);
    if (run && level !== HALL) { // rolling crumbs, drift sparks, boost trail
      const foot = S.p.clone().addScaledVector(S.u, -.74), rr = new V().crossVectors(S.f, S.u); if (P.grounded && P.speed > 7 && Math.random() < P.speed * .022) fx.dust(foot, 1, 1, .22); if (P.drift && P.grounded) { const c = P.charge > 1.25 ? [1, .5, .08] : P.charge > .55 ? [1, .85, .3] : [1, .96, .85]; for (let i = 0; i < 2; i++) fx.add({ x: foot.x, y: foot.y + .05, z: foot.z, vx: (Math.random() - .5) * 4 - S.f.x * 3 - rr.x * P.driftDir * 3, vy: 1.5 + Math.random() * 3, vz: (Math.random() - .5) * 4 - S.f.z * 3 - rr.z * P.driftDir * 3, g: -12, life: .4, s0: .15, s1: 0, r: c[0], gg: c[1], bb: c[2], ty: 1, add: .6 }); }
      fx.trail(S.p.clone().addScaledVector(S.u, -.45).addScaledVector(S.f, -.78), rr, clamp((P.speed - 14) / 8, 0, 1) + (P.boostT > 0 ? .5 : 0), dt, [1, .42, .06]); if (P.state === 'bail' && Math.random() < .2) fx.add({ x: S.p.x + Math.sin(time * 9) * .5 + rr.x * P.bail.side, y: S.p.y + .5, z: S.p.z + Math.cos(time * 9) * .5 + rr.z * P.bail.side, vy: .6, ty: 1, add: .5, life: .5, s0: .22, s1: .05, r: 1, gg: .9, bb: .35, vr: 5 });
    }
    fx.tr.visible = level !== HALL && !showcase; fx.marker(sim); fx.update(vdt || 1e-4); if (state === 'play') { ui.tick(sim); if (panel.open) panel.tick(sim, time); }
    gh.visible = false; if (ghost && state === 'play' && sim.running && !sim.finished) { const x = sim.clock * 15, i = Math.floor(x); if (i + 1 < ghost.length) { const A = ghost[i], B = ghost[i + 1], k = x - i, g = (o) => new V(lerp(A[o], B[o], k), lerp(A[o + 1], B[o + 1], k), lerp(A[o + 2], B[o + 2], k)); const p = g(0), f = g(3).normalize(), u = g(6).normalize(), r = new V().crossVectors(f, u).normalize(); if (p.distanceTo(S.p) > 1.4 && p.distanceTo(A.length ? S.p : p) < 90) { gh.visible = true; gh.position.copy(p); gh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(r, u, f.negate())); } } }
    let yarn = 0; for (const e of sim.ents) if (e.type === 'yarn' && e.live) { const d = e.p.distanceTo(P.p); yarn = Math.max(yarn, clamp(1.3 - d / 32, 0, 1) * 1.6); if (d < 14) cam.trauma = Math.max(cam.trauma, .3 * (1 - d / 14) + .1); } audio.roll(state === 'play' && P.state !== 'fall' ? P.speed : 0, P.grounded, P.surf, state === 'play' ? yarn : 0, dt, sim.ride, P.slip);
    if (cat) { if (P.state !== 'fall') cat.place(dt, sim.level.path, S.p, S.f); const near = sim.ents.some((e) => e.type === 'paw' && e.pos.distanceTo(P.p) < 26); cat.update(dt, time, S.p, near ? 1 : sim.finished ? .05 : .2); }
    R.info.reset();
    if (level === HALL) {
      sky.lightLevel = tuning.values.lamps;
      sky.span = view.span;
    }
    sky.follow(S.p, cam.f, view.bulbs); post.fin.uniforms.uSpeed.value += ((level === HALL ? clamp((P.speed - 7) / 14, 0, 1) * tuning.values.blur : clamp((P.speed - 13) / 13, 0, 1)) * (state === 'play' ? 1 : 0) - post.fin.uniforms.uSpeed.value) * Math.min(1, dt * 5); post.fin.uniforms.uTime.value = time;
    if (level === HALL) {
      const side = P.v.x * -cam.f.z + P.v.z * cam.f.x;
      const blur = state === 'play' ? tuning.values.blur : 0;
      post.fin.uniforms.uC.value.set(.5 - cam.offset, .48 + cam.lower * .5);
      post.fin.uniforms.uPan.value.set(clamp(cam.panSpeed * .0063 - side * .0011, -.054, .054),
        clamp(cam.pitchSpeed * .005 - P.v.y * .00069, -.027, .027)).multiplyScalar(blur);
      view.light(R, scene, cam, sky, post, tuning.values);
    }
    sky.render(cam.c); post.render(scene, cam.c);
  }
  // Adaptive resolution. Judges the typical frame in each 1.5 s window, so a single hitch never blurs the game, and climbs back when there is room.
  let win = [], sum = 0, ceil = maxS, good = 0, rest = 2; const adapt = (ms) => {
    ft += (Math.min(ms, 60) - ft) * .05; if (ms > 250) { win = []; sum = 0; return; } win.push(ms); if ((sum += ms) < 1500) return;
    win.sort((a, b) => a - b); const mid = win[win.length * .6 | 0]; win = []; sum = 0; if (Q.has('dpr') || --rest >= 0) return; const o = scale;
    if (mid > 19.5) { ceil = scale * .97; scale = Math.max(.7, scale * (mid > 26 ? .8 : .9)); good = 0; } else if (mid < 17.8 && ++good > 4) { good = 0; if (scale * 1.08 <= ceil) scale *= 1.08; else ceil = Math.min(maxS, ceil * 1.04); }
    if (o !== scale) { rest = 1; size(); } };
  load(initial); rider.w.skin(WHEELS[save.wheel] ? save.wheel : 0);
  await paintStage(3);
  addEventListener('languagechange', () => {
    if (preference === 'auto') act.language('auto', false);
  });
  if (initial === HALL && (Q.has('hall') || Q.has('tune'))) {
    enter(HALL); if (Q.has('tune')) panel.toggle();
    audio.setSong('hall');
    const enable = () => {
      if (!audio.on) audio.start();
      removeEventListener('keydown', enable); removeEventListener('pointerdown', enable);
    };
    addEventListener('keydown', enable); addEventListener('pointerdown', enable);
  }
  else title(); let last;
  const loop = (now) => { const ms = last === undefined ? 1000 / 60 : Math.max(0, now - last); last = now; if (!api.manual) { tick(Math.min(ms / 1000, .1)); adapt(ms); } requestAnimationFrame(loop); };
  const api = { Bot, gh, tuning, panel, hall: () => enter(HALL), manual: false, tick, act, cam, fx, rider, sky, post, input, audio, ui, R, get sim() { return sim; }, get view() { return view; }, get state() { return state; }, set state(s) { state = s; }, get ft() { return ft; }, get scale() { return scale; }, bot() { bot = new Bot(sim); }, fast(t) { while (sim.t < t) { sim.step(DT, bot.step()); sim.events.length = 0; } grab(a); grab(S); cam.snap = true; cam.f.copy(sim.pl.f); cam.u.copy(sim.pl.stickN || new V(0, 1, 0)); cam.ty = null; }, jump(i) { const ready = prepareCourse(i); panel.close(); if (ready) return ready.then(() => enter(i)); enter(i); } };
  if (Q.has('debug')) window.__r = api; tick(1 / 60); loader.finish(); requestAnimationFrame(loop);
}
boot().catch((e) => { console.error(e); loader.fail(true); });
