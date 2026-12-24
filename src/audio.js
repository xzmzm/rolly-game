// Everything you hear is synthesised here. No samples.
const { max, min, random, sin, PI } = Math, floorTick = (t) => Math.floor(t) & 1, BOARD = [.32, .38, .5, .42, .48];
// The five rides on stone. The floor only clicks, the thing on it rings. d: metres from knock to knock, j: how uneven, g: loudness, c: the click, m: [pitch, seconds it rings, loudness]
const STONE = [
  { d: .15, j: .5, g: .15, c: .5, m: [[1720, .012, .5], [2840, .009, .6], [4250, .006, .4], [430, .012, .5]] }, // bottle cap: the teeth of its rim
  { d: .24, j: .9, g: .15, c: .5, m: [[940, .018, .6], [1790, .012, .6], [2900, .007, .3], [270, .018, .6]] }, // lid
  { d: .50, j: 1, g: .17, c: .5, m: [[142, .026, .8], [248, .018, .9], [415, .011, .7], [790, .005, .4]] }, // donut: soft
  { d: .36, j: 1, g: .10, c: .5, m: [[330, .050, .7], [590, .042, .8], [1010, .028, .6], [1730, .014, .4], [140, .035, .5]] }, // cookie tin: hollow
  { d: .62, j: 1, g: .12, c: .6, m: [[96, .042, .8], [168, .032, .9], [290, .020, .9], [530, .010, .7], [980, .005, .4]] }, // cheese: heavy
];
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 11], lydian: [0, 2, 4, 6, 7, 9, 11] };
// The ROLLY theme in scale degrees, eighth notes. '.' rests; +/- shift octaves.
const A = ['5 . 3 5 . 6 5 3', '1+ . 6 . 5 . 3 .', '2 3 4 . 6 . 4 .', '5 . 7 . 2+ . . .', '3+ . 2+ 1+ . 6 5 .', '6 . 1+ . 6 . 4 .', '4 . 6 5 . 4 2 7-', '1 . . 5 1+ . . .'];
const Bm = ['6 6 . 4 6 . 1+ .', '5 5 . 3 5 . 1+ .', '6 . 5 6 . 7 1+ .', '7 . 5 . 2+ . 7 .', '6 6 . 4 6 . 1+ .', '3+ . 1+ . 5 . 3 .', '4 . 2 4 . 6 5 .', '5 . 5 6 7 . 5 .'];
const CA = [1, 6, 2, 5, 1, 4, 2, 1], CB = [4, 1, 2, 5, 4, 1, 2, 5];
const SONG = {
  morning: { bpm: 124, root: 60, sc: 'major', sw: .16 }, noon: { bpm: 138, root: 62, sc: 'major', sw: .1 }, sunset: { bpm: 132, root: 57, sc: 'minor', sw: .16 },
  fondue: { bpm: 144, root: 65, sc: 'lydian', sw: .06 }, night: { bpm: 152, root: 55, sc: 'minor', sw: .08 }, dawn: { bpm: 140, root: 59, sc: 'minor', sw: .14 }, title: { bpm: 104, root: 60, sc: 'major', sw: .2 }, cellar: { bpm: 60, root: 48, sc: 'minor', sw: 0, still: true }, // the cellar has no band, only water
};
// Rude Awakening has two tunes of its own: one on tiptoe, one at full tilt.
SONG.nap = { bpm: 96, root: 50, sc: 'minor', sw: .34, soft: 1, ca: [1, 1, 4, 5, 1, 6, 5, 1], cb: [4, 1, 5, 1, 4, 1, 5, 5], A: ['1 . 2 3 . 5 . .', '. . 5 4 3 . 1 .', '4 . 5 6 . 4 . .', '. 5 4 2 . . 7- .', '1 . 2 3 . 5 . .', '6 . 5 3 . . 1 .', '2 . 4 5 . 7 . .', '1+ . . . 1 . . .'], B: ['4 4 . 6 . 4 . .', '3 3 . 5 . 1 . .', '2 . 4 . 5 . 7 .', '1+ . 5 . 3 . 1 .', '4 4 . 6 . 4 . .', '3 3 . 5 . 1 . .', '5 . . 5 4 3 2 .', '5 . . . 5- . . .'] };
SONG.chase = { bpm: 178, root: 60, sc: 'major', sw: .05, wild: 1, ca: [1, 4, 5, 1, 1, 2, 5, 1], cb: [6, 5, 4, 5, 6, 5, 4, 5], A: ['5 3 5 1+ . 5 3 5', '6 4 6 1+ . 6 4 6', '7 5 7 2+ . 7 5 7', '1+ 7 6 5 4 3 2 1', '5 3 5 1+ . 5 3 5', '6 4 6 2+ . 6 4 6', '5 1+ 7 6 5 4 3 2', '1 . 5 . 1+ . . .'], B: ['3+ . 1+ . 6 . 1+ .', '2+ . 7 . 5 . 7 .', '1+ . 6 . 4 . 6 .', '7 6 5 4 3 2 1 7-', '3+ . 1+ . 6 . 1+ .', '2+ . 7 . 5 . 7 .', '4 5 6 7 1+ 2+ 3+ 4+', '5+ . 5 . 5+ . . .'] };
export class Audio {
  constructor() { this.on = false; this.mv = .5; this.sv = .8; this.step = 0; this.song = SONG.title; this.heat = 0; this.chain = 0; this.paused = false;
    this.ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform)); // an iPad says that it is a Mac
    // a browser may only allow sound when the finger is lifted, and a call or a locked screen can stop it later: every touch, click and key tries again
    const retry = () => { if (this.on && this.c.state !== 'running') this.wake(); }; for (const e of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(e, retry, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => document.hidden ? this.rest() : this.wake()); addEventListener('pageshow', () => this.wake()); addEventListener('focus', retry);
  }
  start() { this.paused = false; try { if (!this.on) this.open(); this.wake(); } catch (e) { this.on = false; this.media(false); console.error('No sound:', e); } } // the game must run without it
  wake() { if (!this.on || this.paused || document.hidden) return; this.media(true); this.c.resume().catch(() => {}); }
  rest() { if (!this.on) return; this.c.suspend().catch(() => {}); this.media(false); }
  // iPads treat the sound of web games as background sound, which Silent Mode mutes. Ask to be treated like a video, but only while there is something to hear
  media(on) { if (!this.ios) return; try { const s = navigator.audioSession; if (!s) return; if (on && (this.mv || this.sv)) { if (s.type === 'auto') { s.type = 'playback'; this.mine = true; } } else if (this.mine) { if (s.type === 'playback') s.type = 'auto'; this.mine = false; } } catch { /* older ones cannot do this */ } }
  open() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.media(!document.hidden); const c = this.c = new C({ latencyHint: 'interactive' });
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; const lim = c.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1, a = Math.abs(x) * 2; cv[i] = Math.sign(x) * (a < .7 ? a : .7 + .28 * Math.tanh((a - .7) / .28)); } lim.curve = cv; const half = c.createGain(); half.gain.value = .5; comp.connect(half).connect(lim).connect(c.destination); this.out = lim; /* soft ceiling, so a paw slam never clips */
    const g = () => { const n = c.createGain(); n.connect(comp); return n; }; this.mus = g(); this.sfx = g(); this.on = true; this.vol();
    const nb = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1;
    // small room for the band
    const ir = c.createBuffer(2, c.sampleRate * 1.1, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (random() * 2 - 1) * (1 - i / q.length) ** 3.2; } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .2; this.rev.connect(rg).connect(this.mus);
    this.pl = this.pluckBuf(220, .994, .5); this.uke = this.pluckBuf(330, .988, .9);
    // rolling loop
    const n = c.createBufferSource(); n.buffer = nb; n.loop = true; this.rf = c.createBiquadFilter(); this.rf.type = 'bandpass'; this.rf.Q.value = .8; this.rg = c.createGain(); this.rg.gain.value = 0; n.connect(this.rf).connect(this.rg).connect(this.sfx); n.start();
    const w = c.createBufferSource(); w.buffer = nb; w.loop = true; this.wf = c.createBiquadFilter(); this.wf.type = 'highpass'; this.wf.frequency.value = 900; this.wg = c.createGain(); this.wg.gain.value = 0; w.connect(this.wf).connect(this.wg).connect(this.sfx); w.start(0, .7);
    const y = c.createBufferSource(); y.buffer = nb; y.loop = true; const yf = c.createBiquadFilter(); yf.type = 'lowpass'; yf.frequency.value = 95; this.yg = c.createGain(); this.yg.gain.value = 0; y.connect(yf).connect(this.yg).connect(this.sfx); y.start(0, .3);
    // A wheel on floorboards: many small knocks, each of which makes the wood ring. Filtered noise would sound like a stream.
    const N = c.sampleRate * 3, hits = new Float32Array(N), bb = c.createBuffer(1, N, c.sampleRate), o = bb.getChannelData(0); for (let i = 0; i < 100; i++) hits[Math.floor((i + random() * .8) / 100 * N)] = .25 + random() ** 3;
    for (const [f, len, g] of [[104, .045, .3], [186, .034, .5], [310, .022, .8], [505, .014, 1], [820, .008, .8], [1290, .005, .5]]) { const w = 2 * PI * f / c.sampleRate, r = Math.exp(-1 / (len * c.sampleRate)), a = 2 * r * Math.cos(w), b = r * r, k = sin(w) * g; let y1 = 0, y2 = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < N; i++) { const y = a * y1 - b * y2 + hits[i] * k; y2 = y1; y1 = y; if (j) o[i] += y; } } // twice round, so that the loop has no seam
    let e = 0; for (const y of o) e += y * y; e = .1 / Math.sqrt(e / N); for (let i = 0; i < N; i++) o[i] *= e;
    const u = this.bs = c.createBufferSource(); u.buffer = bb; u.loop = true; this.bf = c.createBiquadFilter(); this.bf.type = 'lowpass'; this.bf.Q.value = .5; this.bg = c.createGain(); this.bg.gain.value = 0; u.connect(this.bf).connect(this.bg).connect(this.sfx); u.start();
    this.next = c.currentTime + .1; this.iv = setInterval(() => this.seq(), 28);
  }
  vol() { if (!this.on) return; this.media(!this.paused && !document.hidden); this.mus.gain.value = this.mv * 1.15; this.sfx.gain.value = this.sv; }
  pause(p) { this.paused = p; p ? this.rest() : this.wake(); }
  get mute() { return !this.on || (!this.paused && this.c.state !== 'running'); } // while the browser holds the sound back, nothing may pile up
  pluckBuf(f, damp, bright) { const c = this.c, N = Math.round(c.sampleRate / f), b = c.createBuffer(1, c.sampleRate * 1.6, c.sampleRate), d = b.getChannelData(0), r = new Float32Array(N); let lp = 0; for (let i = 0; i < N; i++) { lp += (random() * 2 - 1 - lp) * bright; r[i] = lp; } for (let i = 0, k = 0; i < d.length; i++) { const x = r[k], n = (k + 1) % N; d[i] = x; r[k] = (x + r[n]) * .5 * damp; k = n; } return { b, f: c.sampleRate / N }; }
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  tone(f, d, o = {}) { if (this.mute) return; const c = this.c, t = o.t ?? c.currentTime + (o.dl || 0), n = c.createOscillator(), g = c.createGain(); n.type = o.ty || 'sine'; n.frequency.setValueAtTime(f, t); if (o.to) n.frequency.exponentialRampToValueAtTime(o.to, t + (o.gt || d)); if (o.vib) { const l = c.createOscillator(), k = c.createGain(); l.frequency.value = o.vib; k.gain.value = f * (o.vd || .02); l.connect(k).connect(n.frequency); l.start(t); l.stop(t + d + .1); } this.env(g, t, o.a || .004, o.g || .2, d); n.connect(g).connect(o.out || this.sfx); if (o.rev) g.connect(this.rev); n.start(t); n.stop(t + d + .1); }
  noise(d, o = {}) { if (this.mute) return; const c = this.c, t = o.t ?? c.currentTime + (o.dl || 0), n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.nb; f.type = o.ty || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d); f.Q.value = o.q || 1; this.env(g, t, o.a || .002, o.g || .2, d); n.connect(f).connect(g).connect(o.out || this.sfx); n.start(t, random()); n.stop(t + d + .1); }
  pluck(m, t, g, out, src = this.pl) { const c = this.c, n = c.createBufferSource(), k = c.createGain(); n.buffer = src.b; n.playbackRate.value = 440 * 2 ** ((m - 69) / 12) / src.f; k.gain.setValueAtTime(g, t); k.gain.exponentialRampToValueAtTime(.001, t + 1.3); n.connect(k).connect(out); k.connect(this.rev); n.start(t); n.stop(t + 1.4); }
  marimba(m, t, g, out) { const f = 440 * 2 ** ((m - 69) / 12); this.tone(f, .42, { t, g, out, rev: 1 }); if (f < 2600) this.tone(f * 4, .09, { t, g: g * .32, out }); }
  setSong(k) { this.song = SONG[k] || SONG.title; this.step = 0; if (this.on) this.next = max(this.next, this.c.currentTime + .08); }
  deg(s, oct = 0) { const sc = SCALES[this.song.sc]; let o = oct; if (s.endsWith('+')) { o++; s = s.slice(0, -1); } if (s.endsWith('-')) { o--; s = s.slice(0, -1); } return this.song.root + sc[(+s - 1) % 7] + 12 * o; }
  seq() {
    const c = this.c; if (c.state !== 'running') return; if (this.song.still) { this.next = c.currentTime + .1; return this.drips(); } if (this.next < c.currentTime - .5) this.next = c.currentTime + .05; const S = this.song, e = 30 / S.bpm;
    while (this.next < c.currentTime + .14) {
      const i = this.step++, bar = Math.floor(i / 8) % 32, bt = i % 8, sec = bar >> 3, isB = sec === 2, b = bar % 8, t = this.next + (i & 1 ? e * S.sw : 0), ch = (isB ? S.cb || CB : S.ca || CA)[b], q = (d) => this.deg(String((d - 1) % 7 + 1), Math.floor((d - 1) / 7)), m = this.mus, H = this.heat, out = m;
      if (bt === 0 || bt === 4) { const r = q(bt ? ch + 4 : ch) - 24, f = 440 * 2 ** (((r < 34 ? r + 12 : r) - 69) / 12); this.tone(f, .3, { t, ty: 'triangle', g: .34, out }); this.tone(f * 2, .1, { t, g: .06, out }); }
      if (bt % 2 === 1 || (bt === 6 && H > .4)) for (const [k, d] of [ch, ch + 2, ch + 4].entries()) this.pluck(q(d), t + k * .011, .1, out, this.uke);
      const mel = (isB ? S.B || Bm : S.A || A)[b].split(' ')[bt]; if (S.soft) { if (mel !== '.') this.pluck(this.deg(mel, 1), t, .30, out); if (mel !== '.' && sec === 3) this.tone(440 * 2 ** ((this.deg(mel, 1) - 69) / 12), .2, { t, a: .02, vib: 6, vd: .012, ty: 'triangle', g: .05, out, rev: 1 }); if (bt === 2 || bt === 6) this.noise(.05, { t, ty: 'highpass', f: 5200, g: .012, out }); this.next += e; continue; }
      if (S.wild) { this.pluck(q(ch + (bt % 4 === 0 ? 0 : 4)) - (bt % 2 ? 0 : 12), t, bt % 2 ? .05 : .16, out); if (bt % 2 === 1) this.noise(.03, { t, ty: 'highpass', f: 6200, g: .035 + H * .03, out }); }
      if (mel !== '.') { const n = this.deg(mel, sec === 1 ? 1 : 0); if (sec === 3) { this.tone(440 * 2 ** ((n + 12 - 69) / 12), .26, { t, a: .02, vib: 5.5, vd: .008, g: .075, out, rev: 1 }); } this.marimba(n + (isB ? 0 : 12), t, .15, out); }
      if (bt === 0 || bt === 4) this.tone(120, .1, { t, to: 45, g: .3, out }); if (bt === 2 || bt === 6) this.noise(.09, { t, f: 2100, q: .7, g: .07 + H * .05, out }); if (H > .25 || i & 1) this.noise(.03, { t, ty: 'highpass', f: 7600, g: .025 + H * .035, out });
      if (H > .6) this.noise(.022, { t: t + e * .5, ty: 'highpass', f: 9000, g: .03, out });
      this.next += e;
    }
  }
  roll(sp, grounded, surf, yarn, dt) {
    if (!this.on) return; const c = this.c.currentTime, k = min(1, sp / 22), z = surf === 'cheese'; this.heat += (min(1, sp / 16) - this.heat) * min(1, dt * 1.5);
    this.rf.frequency.setTargetAtTime((z ? 190 : 260) + sp * (z ? 18 : 44), c, .05); this.rg.gain.setTargetAtTime(grounded ? k * (z ? .3 : .42) : 0, c, .035); this.wg.gain.setTargetAtTime(max(0, k - .4) * .1, c, .1); this.yg.gain.setTargetAtTime(yarn, c, .1); this.bg.gain.setTargetAtTime(0, c, .05);
  }
  drips() { const t = this.c.currentTime; if (t < (this.dripT ?? 0)) return; this.dripT = t + .5 + random() ** 2 * 3.4; const f = 900 + random() * 1500, far = random(); for (let i = 0; i < 1 + (random() < .3); i++) this.tone(f * (1 + i * .3), .09, { t: t + i * .11, to: f * 1.7, gt: .05, g: .012 + .035 * far, rev: 1, out: this.mus }); }
  // one knock of ride i on the stone floor. A few of each are made beforehand, so that no two in a row are the same
  knock(i, t, g) {
    if (this.mute) return; const c = this.c, R = c.sampleRate, N = Math.floor(R * .28); this.kn ||= STONE.map(({ c: click, m }) => [0, 1, 2, 3, 4].map(() => { const b = c.createBuffer(1, N, R), d = b.getChannelData(0); for (const [f, len, a] of m) { const w = 2 * PI * f * (.96 + random() * .08) / R, k = a * (.6 + random() * .8), h = 1 / (len * R); for (let n = 0; n < N; n++) d[n] += sin(w * n) * Math.exp(-n * h) * k; } for (let n = 0; n < N; n++) d[n] += (random() * 2 - 1) * Math.exp(-n / (.0011 * R)) * click; return b; }));
    const n = c.createBufferSource(), a = c.createGain(); n.buffer = this.kn[i][Math.floor(random() * 5)]; n.playbackRate.value = .95 + random() * .1; a.gain.value = g; n.connect(a).connect(this.sfx); n.start(t);
  }
  // rolling over flagstones: knock after knock, as far apart as the ride is made, so faster is a quicker rattle. Filtered noise that swells with the speed would sound like the sea
  cellarRoll(P, sim, on, dt) {
    if (!this.on) return; const c = this.c.currentTime, v = on && P.grounded ? P.speed : 0, i = sim.i, S = STONE[i], k = min(1, v / 8); for (const g of [this.rg, this.wg, this.yg, this.bg]) g.gain.setTargetAtTime(0, c, .05); if (v < .15) return;
    const step = v * dt / S.d; let left = (this.gap ?? 0) - step, n = 0; const turn = 2 * PI * P.R, was = this.rim ?? 0; this.rim = (was + v * dt) % turn; if (this.rim < was) this.knock(i, c, S.g * (.5 + k * .6)); // the same spot of the rim comes round
    while (left < 0 && n++ < 5) { this.knock(i, c + dt * max(0, 1 + left / step), S.g * (.3 + .7 * k) * (.3 + .7 * random() ** 2)); left += 1 + (random() - .5) * S.j; } this.gap = max(0, left);
  }
  // rolling through the house: tins rattle higher and brighter than cheese, and a wheel is never quite round
  boardRoll(P, sim, on, dt) {
    const c = this.c.currentTime, v = on && P.grounded ? P.speed : 0, i = sim.i, k = min(1, v / 14); this.turn = (this.turn ?? 0) + v * dt / P.R;
    this.bs.playbackRate.setTargetAtTime([1.7, 1.4, .95, 1.25, .85][i] * (.5 + k * .8), c, .06); this.bf.frequency.setTargetAtTime([3200, 2600, 700, 2000, 1100][i] * (.55 + k * .8), c, .06); this.bg.gain.setTargetAtTime(k ** .7 * BOARD[i] * (1 + .3 * sin(this.turn)), c, .03);
    this.rg.gain.setTargetAtTime(0, c, .05); this.wg.gain.setTargetAtTime(0, c, .05); this.yg.gain.setTargetAtTime(0, c, .1);
  }
  // the joints: boards knock, the kitchen tiles click
  joint(e, sim) { const p = sim.pl.p, tile = p.x > 0 && p.z < 0, k = min(1, e.v / 14), b = [1.35, 1.2, .9, 1.1, .8][sim.i] * (.94 + random() * .12); if (tile) { this.tone(1150 * b, .03, { to: 900 * b, a: .001, g: .03 + k * .05 }); this.tone(240 * b, .05, { to: 170 * b, a: .001, g: .05 + k * .10 }); } else { this.tone(430 * b, .035, { to: 330 * b, a: .001, ty: 'triangle', g: .04 + k * .08 }); this.tone(175 * b, .07, { to: 120 * b, a: .001, g: .07 + k * .15 }); } }
  cellar(e, sim) {
    if (!this.on) return; const n = this, i = sim.i, big = [1.5, 1.2, .8, .75, .6][i], tin = i === 0 || i === 1 || i === 3;
    switch (e.type) {
      case 'seam': { if (sim.cat) { this.joint(e, sim); break; } const k = min(1, e.v / 9); n.knock(i, n.c.currentTime, STONE[i].g * (.8 + k * .9)); n.tone((tin ? 210 : 115) * big ** .5 + random() * 20, .06, { to: 80, a: .001, g: .04 + k * .10 }); break; } // the joint between two flagstones
      case 'crouch': n.tone(210, .5, { to: 330, ty: 'triangle', g: .03, a: .1 }); break; case 'jump': n.tone(250 * big, .16, { to: 620 * big, ty: 'triangle', g: .12 + .06 * e.k }); if (e.k > .6) n.squeak(1.1, .03); break;
      case 'land': if (e.v > 1.5) { const k = min(1, e.v / 11); n.tone(140 * big, .12, { to: 46, g: .12 + k * .3 }); n.noise(.05, { f: (tin ? 1700 : 600), q: .9, g: .06 + k * .18 }); if (tin) n.tone(1250 * big, .16, { g: .03 + k * .04, rev: 1 }); } break;
      case 'bonk': n.tone(230 * big, .1, { to: 90, g: min(.35, e.v * .06) }); n.noise(.05, { f: tin ? 1900 : 500, q: 1.4, g: .14 }); break; case 'tip': n.squeak(1.5); n.squeak(1.7, .15); break;
      case 'flat': n.noise(.10, { f: tin ? 1400 : 380, q: .7, g: .3 }); n.tone(120 * big, .2, { to: 45, g: .36 }); if (tin) for (let k = 0; k < 7; k++) { const d = .10 + .42 * (1 - (1 - k / 7) ** 1.6); n.tone(900 * big + random() * 120, .06, { dl: d, g: .07 * (1 - k / 8), rev: 1 }); n.noise(.02, { dl: d, f: 2300 * big, q: 3, g: .08 * (1 - k / 8) }); } n.squeak(.8, .3); break;
      case 'hop': n.tone(300, .14, { to: 560, ty: 'triangle', g: .1 }); n.squeak(1.05, .05); break; case 'remount': n.noise(.03, { f: 900, g: .1 }); break; case 'swap': n.tone(420 * big, .13, { to: 760 * big, ty: 'triangle', g: .12 }); n.noise(.1, { f: 1800, q: .8, g: .08 }); break; case 'turn': n.noise(.09, { f: 1000, q: 1.2, g: .06 }); break; case 'foot': n.noise(.03, { f: 1300, q: 2, g: .07 }); break;
    }
  }
  // a voice: two rough strings through a mouth that opens and closes
  voice(f, d, o = {}) {
    if (this.mute) return; const c = this.c, t = c.currentTime + (o.dl || 0), g = c.createGain(), b = c.createBiquadFilter(), b2 = c.createBiquadFilter(), m = c.createGain(); b.type = b2.type = 'bandpass'; b.Q.value = o.q || 3; b2.Q.value = 5; const fm = o.fm || [700, 1500, 800]; b.frequency.setValueAtTime(fm[0], t); b.frequency.linearRampToValueAtTime(fm[1], t + d * .35); b.frequency.linearRampToValueAtTime(fm[2], t + d); b2.frequency.setValueAtTime(fm[0] * 2.6, t); b2.frequency.linearRampToValueAtTime(fm[1] * 2.1, t + d * .35); b2.frequency.linearRampToValueAtTime(fm[2] * 2.6, t + d); m.gain.value = .5;
    this.env(g, t, o.a || .03, o.g || .3, d); const l = c.createOscillator(), lk = c.createGain(); l.frequency.value = o.vib || 7; lk.gain.value = f[0] * (o.vd ?? .03); l.connect(lk); l.start(t); l.stop(t + d + .1); for (const k of [1, 1.009]) { const n = c.createOscillator(); n.type = o.ty || 'sawtooth'; n.frequency.setValueAtTime(f[0] * k, t); n.frequency.exponentialRampToValueAtTime(f[1] * k, t + d * .3); n.frequency.exponentialRampToValueAtTime(f[2] * k, t + d); lk.connect(n.frequency); n.connect(b); n.connect(b2); n.start(t); n.stop(t + d + .1); } b.connect(g); b2.connect(m).connect(g); g.connect(this.sfx); g.connect(this.rev);
  }
  yowl(k = 1, g = .3, dl = 0) { this.voice([430 * k, 1050 * k, 380 * k], .75, { fm: [700, 1700, 800], g, vib: 11, vd: .06, dl }); }
  meow(k = 1, g = .22, dl = 0) { this.voice([520 * k, 760 * k, 430 * k], .5, { fm: [600, 1500, 700], g, dl }); }
  hiss(g = .2) { this.noise(.5, { ty: 'highpass', f: 3200, g, a: .05 }); this.voice([95, 120, 80], .5, { fm: [300, 500, 300], g: g * .8, vib: 24, vd: .15 }); }
  // everything that happens in the house
  home(e, sim) {
    if (!this.on) return; const n = this, now = n.c.currentTime, at = e.pos, v = at ? 1 / (1 + at.distanceTo(sim.pl.p) / 13) : 1, M = (m, dl, g) => n.marimba(m, now + dl, g, n.sfx), boing = (f, g, d = .55) => n.tone(f, d, { to: f * 2.4, vib: 24, vd: .16, ty: 'triangle', g }), clang = (f, g, d = 1.1) => { for (const [k, a] of [[1, 1], [2.76, .5], [5.4, .25], [3.9, .2]]) n.tone(f * k, d / k ** .4, { g: g * a, rev: 1 }); };
    switch (e.type) {
      case 'wake': n.meow(1.25, .3); boing(260, .12, .3); break; case 'stir': n.voice([110, 130, 90], .5, { fm: [300, 420, 260], g: .16 }); break; case 'fume': n.hiss(.22 * v); break; case 'spot': n.meow(1.5, .25 * v); M(88, 0, .14); break; case 'nap': n.voice([300, 420, 240], .9, { fm: [500, 900, 400], g: .15 * v }); break;
      case 'wiggle': for (let i = 0; i < 5; i++) n.tone(150 + (i & 1) * 40, .07, { dl: i * .09, ty: 'triangle', g: .10 * v }); break; case 'leap': n.voice([500, 900, 600], .35, { fm: [900, 1800, 1200], g: .26 * v }); n.noise(.3, { f: 500, to: 1600, q: 1, g: .14 * v }); break; case 'flop': case 'thump': n.tone(100, .3, { to: 38, g: .5 * v }); n.noise(.12, { f: 380, q: .7, g: .3 * v }); break; case 'skid': n.noise(.35, { f: 2400, to: 1500, q: 7, g: .16 * v }); n.tone(1300, .3, { to: 900, g: .035 * v, vib: 30, vd: .05 }); break;
      case 'paw': n.tone(82, .11, { to: 44, g: .30 * v * v }); n.noise(.03, { f: 420, g: .10 * v * v }); break;
      case 'snap': n.noise(.05, { ty: 'highpass', f: 2200, g: .5 * v }); n.tone(120, .4, { to: 420, vib: 26, vd: .18, ty: 'triangle', g: .18 * v }); break; case 'arm': n.noise(.02, { f: 2600, q: 3, g: .1 * v }); break; case 'rake': n.noise(.14, { f: 500, to: 1500, q: 1.3, g: .2 * v }); break; case 'click': n.noise(.02, { f: 1800, q: 2, g: .3 }); n.tone(e.ok ? 880 : 220, .1, { g: .12, dl: .03 }); if (e.ok) n.tone(1320, .12, { g: .1, dl: .11 }); break;
      case 'creak': n.voice([180, 240, 150], .4, { fm: [600, 900, 500], g: .10 * v, vib: 18, vd: .1 }); break; case 'whistle': n.tone(1900, .5, { to: 700, g: .13 }); break; case 'drop': if (e.kind === 'anvil') { clang(230, .34 * v, 1.4); n.tone(70, .5, { to: 28, g: .8 * v }); } else { n.tone(90, .25, { to: 40, g: .5 * v }); n.noise(.8, { ty: 'lowpass', f: 1400, to: 300, g: .28 * v }); } break; case 'puff': n.noise(.4, { ty: 'lowpass', f: 1200, g: .2 }); break; case 'squash': n.squeak(.7); break;
      case 'whoosh': n.noise(.5, { f: 260, to: 1100, q: 1.2, g: .28 * v }); break; case 'clang': clang(410, .26 * v); break; case 'gong': clang(98, .5 * v, 3.4); clang(131, .24 * v, 2.6); break; case 'vacbump': n.tone(180, .08, { to: 120, g: .06 * v }); break; case 'seesaw': n.tone(120, .12, { to: 60, g: .4 * v }); boing(200, .2 * v, .6); break; case 'thud': n.tone(110, .1, { to: 55, g: min(.3, e.v * .06) * v }); break; case 'thanks': [67, 72, 76, 79, 84, 88].forEach((m, i) => M(m, i * .045, .16)); break;
      case 'lever': n.noise(.04, { f: 1200, q: 2, g: .25 * v }); n.tone(300, .1, { to: 180, g: .12 * v, dl: .05 }); break; case 'ding': n.tone(2093, .9, { g: .2 * v, rev: 1 }); n.tone(4186, .4, { g: .06 * v }); boing(300, .12 * v, .25); break; case 'note': n.marimba(60 + e.n + (e.who === 'cat' ? -12 : 0), now, e.who === 'cat' ? .3 : .34, n.sfx); if (e.who === 'cat') n.marimba(61 + e.n, now + .02, .2, n.sfx); break; case 'gift': [72, 76, 79, 84].forEach((m, i) => M(m, i * .07, .2)); break;
      case 'topple': break; case 'dogup': n.voice([90, 110, 80], .5, { fm: [260, 420, 260], g: .3 * v, vib: 20, vd: .12 }); break; case 'bell': n.tone(1760, 1.1, { g: .22 * v, rev: 1 }); n.tone(1760 * 2.7, .5, { g: .07 * v }); break; case 'bark': n.voice([210, 260, 95], .19, { fm: [420, 1000, 380], g: .75 * v, a: .008, q: 1.6, vd: .02 }); n.noise(.09, { f: 750, q: .9, g: .25 * v }); break;
      case 'dark': n.noise(.18, { f: 1800, to: 700, q: 2, g: .2 }); n.tone(420, .4, { to: 90, g: .12 }); break; case 'light': n.tone(220, .3, { to: 520, g: .08 }); break; case 'peel': n.tone(600, .4, { to: 1500, g: .10 * v }); break; case 'boing': boing(190, .22, .4); break;
      case 'knock': { const k = min(1, e.v / 8) * v, f = (e.mouse ? 1 : .9) * (1 + random() * .2); switch (e.snd) { case 'wood': n.tone(520 * f, .06, { to: 300, g: .22 * k }); n.noise(.02, { f: 1500, q: 3, g: .16 * k }); break; case 'china': n.tone(1900 * f, .18, { g: .12 * k, rev: 1 }); break; case 'glass': n.tone(2600 * f, .08, { g: .10 * k }); break; case 'metal': n.tone(740 * f, .22, { g: .13 * k, rev: 1 }); n.noise(.02, { f: 2400, q: 2, g: .12 * k }); break; case 'heavy': n.tone(95, .2, { to: 48, g: .5 * k }); n.noise(.04, { f: 700, g: .16 * k }); break; default: n.tone(190 * f, .06, { to: 110, g: .16 * k }); } break; }
      case 'smash': if (e.splat) { n.noise(.16, { ty: 'lowpass', f: 900, to: 260, g: .45 * v }); n.tone(300, .12, { to: 90, g: .2 * v }); } else { n.noise(.22, { ty: 'highpass', f: 2600, g: .32 * v }); for (let i = 0; i < 7; i++) n.tone(1700 + random() * 2600, .1 + random() * .12, { dl: random() * .22, g: .07 * v, rev: 1 }); } break; case 'spill': for (let i = 0; i < 6; i++) n.tone(320 + random() * 300, .09, { to: 180, dl: i * .07, g: .09 * v }); break; case 'alarm': for (let i = 0; i < 26; i++) n.tone(i & 1 ? 2350 : 2100, .05, { dl: i * .05, g: .09 * v, ty: 'triangle' }); break;
      case 'grab': n.tone(420, .08, { to: 640, ty: 'triangle', g: .12 }); break; case 'throw': n.noise(.16, { f: 600, to: 1500, q: 1.2, g: .16 }); n.squeak(1.2); break; case 'poke': n.tone(300, .08, { to: 200, g: .12 * v }); break; case 'thwack': n.tone(180, .12, { to: 70, g: .5 * v }); n.noise(.06, { f: 1300, q: 1, g: .35 * v }); break; case 'scribble': for (let i = 0; i < 7; i++) n.noise(.05, { f: 2400 + (i & 1) * 900, q: 4, g: .10, dl: i * .07 }); break; case 'hatoff': boing(420, .14 * v, .3); break;
      case 'razz': n.voice([92, 118, 74], .85, { fm: [420, 560, 380], g: .55, ty: 'square', vib: 31, vd: .34, q: 1.2, a: .02 }); n.noise(.8, { f: 850, q: .8, g: .06 }); break; case 'caught': n.squeak(1.7); n.squeak(1.9, .14); n.voice([260, 340, 220], .5, { fm: [500, 900, 500], g: .25 }); break; case 'free': n.squeak(1.3); boing(380, .16, .3); break; case 'thrown': n.tone(900, .8, { to: 180, g: .12, vib: 7, vd: .04 }); break; case 'wrig': n.squeak(1.1 + e.k * .08); break; case 'hole': n.tone(900, .22, { to: 260, ty: 'triangle', g: .14 }); break; case 'out': n.tone(260, .2, { to: 760, ty: 'triangle', g: .14 }); break; case 'notyet': n.tone(220, .14, { g: .14 }); n.tone(196, .2, { g: .14, dl: .14 }); break;
      case 'goal': [72, 76, 79, 84, 79, 84, 88].forEach((m, i) => M(m, .5 + [0, .1, .2, .3, .5, .6, .7][i], .22)); break; case 'cheese': case 'gold': case 'finish': n.play(e, sim); break;
      case 'prank': { const y = { pancake: () => { n.noise(.1, { f: 500, g: .5 }); n.tone(140, .2, { to: 50, g: .5 }); n.yowl(.7, .14, .5); }, trap: () => n.yowl(1.35, .36), rake: () => { n.noise(.05, { f: 1200, q: 1.2, g: .5 }); n.tone(420, .1, { to: 200, g: .3 }); n.meow(.8, .16, .4); }, anvil: () => n.meow(.7, .16, 1.9), pan: () => { clang(330, .4, 1.8); n.meow(.75, .14, .5); }, slip: () => { n.tone(500, .55, { to: 1600, g: .14, vib: 9, vd: .05 }); n.yowl(1.1, .24, .1); n.tone(90, .25, { to: 40, g: .5, dl: .74 }); }, marbles: () => { for (let i = 0; i < 9; i++) n.tone(2200 + random() * 900, .05, { dl: i * .06, g: .07 }); n.yowl(1.1, .24, .1); }, skate: () => { n.yowl(1.2, .3); n.noise(1, { f: 900, q: 2, g: .14 }); }, vacuum: () => { n.noise(1.2, { f: 400, to: 1500, q: 1.4, g: .3 }); n.yowl(1.3, .28, .1); }, lift: () => {}, pie: () => { n.noise(.2, { ty: 'lowpass', f: 1000, to: 250, g: .5 }); n.meow(.9, .16, .3); }, food: () => n.meow(1.05, .2, .1), bonk: () => { n.tone(700, .09, { to: 420, g: .3 }); n.meow(.8, .18, .15); }, hat: () => { clang(560, .22, .7); n.voice([260, 330, 240], .6, { fm: [300, 420, 300], g: .22, dl: .2 }); }, belly: () => { n.voice([240, 420, 160], .4, { fm: [500, 1100, 400], g: .35 }); boing(160, .25, .4); }, alarm: () => n.yowl(1.5, .34, .1), machine: () => n.yowl(1.4, .34, .15), bite: () => n.yowl(1.2, .34), dog: () => n.yowl(1.45, .3, .1), dark: () => n.meow(1, .16, .5), flour: () => { for (const d of [1.5, 1.75]) n.noise(.12, { f: 2400, q: .8, g: .16, dl: d }); } }[e.kind]; y?.(); if (e.first) [79, 83, 86, 91].forEach((m, i) => M(m, .12 + i * .07, .13)); else M(84 + min(12, e.combo * 2), .1, .12); break; }
    }
  }
  homeRoll(P, sim, on, dt, t) {
    if (!this.on) return; this.boardRoll(P, sim, on, dt); const C = sim.cat; this.heat += (C.awake && (C.st === 'hunt' || C.st === 'leap') ? max(0, 1 - C.near / 26) - this.heat : -this.heat) * min(1, dt * 2); if (!on) return;
    if (C.st === 'sleep') { const k = t % 3.7; if (k < (this.sn ?? 0)) { const v = 1 / (1 + C.p.distanceTo(P.p) / 9); this.voice([70, 84, 62], 1.2, { fm: [240, 420, 220], g: .42 * v, vib: 26, vd: .22, a: .3 }); this.tone(620, .7, { to: 880, g: .035 * v, dl: 1.7, a: .15 }); } this.sn = k; } const q = t % 1; if (q < (this.tk ?? 0)) { const d = Math.hypot(P.p.x - 9.6, P.p.z - 1.5); if (d < 16) this.noise(.015, { f: floorTick(t) ? 2100 : 1700, q: 5, g: .16 / (1 + d / 4) }); } this.tk = q;
  }
  squeak(k = 1, dl = 0) { const f = 1700 * k; this.tone(f, .07, { to: f * 1.5, g: .07, dl, vib: 40, vd: .04 }); this.tone(f * 1.3, .08, { to: f * .9, g: .05, dl: dl + .07 }); }
  play(e, sim) {
    if (!this.on) return; const n = this;
    switch (e.type) {
      case 'seam': { const k = min(1, e.v / 16); n.noise(.028, { f: 700 + random() * 500, q: 3, g: .10 + k * .16 }); n.tone(190 + random() * 60, .045, { to: 120, g: .06 + k * .08 }); break; }
      case 'jump': n.tone(280, .17, { to: 640, ty: 'triangle', g: .17 }); if (random() < .35) n.squeak(1.05); break;
      case 'flip': n.noise(.24, { f: 700, to: 2600, q: 1.4, g: .16 }); n.squeak(1.25); break;
      case 'trick': n.tone(660 * 1.122 ** e.n, .12, { ty: 'triangle', g: .1 }); break;
      case 'land': if (e.v > 2) { const k = min(1, e.v / 20); n.tone(150, .13, { to: 48, g: .16 + k * .34 }); n.noise(.05, { f: 900, q: .8, g: .1 + k * .2 }); } break;
      case 'cheese': { this.chain = sim.t - (this.lastC ?? -9) < 1.6 ? this.chain + 1 : 0; this.lastC = sim.t; const p = [0, 2, 4, 7, 9]; const m = 76 + p[this.chain % 5] + 12 * min(1, Math.floor(this.chain / 5)); n.marimba(m, n.c.currentTime, .2, n.sfx); n.marimba(m + 7, n.c.currentTime + .055, .13, n.sfx); break; }
      case 'gold': [72, 76, 79, 84, 88, 91].forEach((m, i) => n.marimba(m, n.c.currentTime + i * .065, .22, n.sfx)); n.squeak(1.3, .2); break;
      case 'boost': n.noise(.55, { f: 500, to: 4200, q: .7, g: .2 + (e.pow || 5) * .012 }); n.tone(170, .4, { to: 520, ty: 'sawtooth', g: .05 }); break;
      case 'drift': n.noise(.2, { f: 1500, q: 2, g: .1 }); break;
      case 'bonk': n.tone(230, .1, { to: 90, g: min(.4, e.v * .035) }); n.noise(.04, { f: 500, g: .15 }); break;
      case 'bail': n.tone(e.kind === 'squash' ? 260 : 820, .5, { to: e.kind === 'squash' ? 60 : 160, ty: 'triangle', g: .18, vib: 9, vd: .05 }); n.tone(170, .14, { to: 60, g: .45 }); n.squeak(1.5, .03); n.squeak(1.1, .18); if (e.kind === 'whack') n.noise(.08, { f: 1300, q: 1, g: .5 }); break;
      case 'remount': n.squeak(1); n.tone(300, .12, { to: 520, ty: 'triangle', g: .1 }); break;
      case 'fall': n.tone(1300, .75, { to: 210, g: .13, vib: 7, vd: .03 }); n.squeak(1.6); break;
      case 'respawn': n.tone(330, .16, { to: 660, ty: 'triangle', g: .12 }); break;
      case 'checkpoint': [79, 84, 88].forEach((m, i) => n.marimba(m, n.c.currentTime + i * .08, .2, n.sfx)); break;
      case 'trap': n.noise(.05, { ty: 'highpass', f: 2200, g: .6 }); n.tone(90, .6, { ty: 'triangle', to: 520, vib: 26, vd: .18, g: .26 }); n.squeak(1.7, .08); break;
      case 'bumper': n.tone(180, .32, { to: 420, vib: 22, vd: .14, ty: 'triangle', g: .3 }); break;
      case 'pin': n.noise(.05, { f: 1500 + random() * 900, q: 4, g: .35 }); n.tone(640 + random() * 300, .07, { g: .12 }); break;
      case 'bowl': if (e.strike) [67, 72, 76, 79, 84].forEach((m, i) => n.marimba(m + 7, n.c.currentTime + i * .07, .24, n.sfx)); break;
      case 'smash': n.noise(.22, { f: 900, to: 260, q: .6, g: .5 }); for (let i = 0; i < 4; i++) n.tone(300 + random() * 500, .08, { g: .1, dl: random() * .12 }); break;
      case 'slam': n.tone(95, .5, { to: 30, g: .8 }); n.noise(.25, { ty: 'lowpass', f: 420, g: .5 }); break;
      case 'whoosh': { const d = sim.pl.p.distanceTo(e.pos); if (d < 18) n.noise(.32, { f: 320, to: 800, q: 1.2, g: .22 * (1 - d / 18) }); break; }
      case 'creak': n.tone(170, .16, { to: 250, ty: 'sawtooth', g: .035 }); break; case 'crack': n.noise(.1, { f: 600, q: 1, g: .22 }); break;
      case 'yarn': n.tone(70, .8, { to: 38, g: .7 }); n.squeak(1.7, .2); n.squeak(1.9, .36); break;
      case 'yarnend': n.tone(420, .3, { to: 160, g: .16 }); break; case 'thud': n.tone(110, .12, { to: 55, g: .22 }); break;
      case 'finish': [72, 76, 79, 84, 79, 84, 88].forEach((m, i) => { n.marimba(m, n.c.currentTime + [0, .1, .2, .3, .5, .6, .7][i], .26, n.sfx); n.pluck(m - 12, n.c.currentTime + [0, .1, .2, .3, .5, .6, .7][i], .22, n.sfx, n.uke); }); n.squeak(1.2, .9); n.squeak(1.4, 1.1); break;
      case 'ui': n.marimba(84, n.c.currentTime, .12, n.sfx); break; case 'medal': [79, 83, 86, 91].forEach((m, i) => n.marimba(m, n.c.currentTime + i * .09, .2, n.sfx)); break;
    }
  }
}
