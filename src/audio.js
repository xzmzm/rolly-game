// Web Audio mixes the Lantern Hall recordings with the live game effects.
import { fetchAsset } from './fetchAsset.js';
import lantern from '../assets/audio/lantern.mp3';
import chirps from '../assets/audio/mouse.wav';
import tread from '../assets/audio/tread.mp3';
const { max, min, random, sin, PI } = Math;
const ROLL_PITCH = { cap: 1.2, lid: .97, donut: .65, tin: .82, wheel: .72 };
// The padded wheel loop is followed by two 150 ms slots in tread.mp3.
const TREAD = { start: .1, end: 2.5, paw: 2.65, seam: 2.8 };
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 11], lydian: [0, 2, 4, 6, 7, 9, 11] };
// The ROLLY theme in scale degrees, eighth notes. '.' rests; +/- shift octaves.
const A = ['5 . 3 5 . 6 5 3', '1+ . 6 . 5 . 3 .', '2 3 4 . 6 . 4 .', '5 . 7 . 2+ . . .', '3+ . 2+ 1+ . 6 5 .', '6 . 1+ . 6 . 4 .', '4 . 6 5 . 4 2 7-', '1 . . 5 1+ . . .'];
const Bm = ['6 6 . 4 6 . 1+ .', '5 5 . 3 5 . 1+ .', '6 . 5 6 . 7 1+ .', '7 . 5 . 2+ . 7 .', '6 6 . 4 6 . 1+ .', '3+ . 1+ . 5 . 3 .', '4 . 2 4 . 6 5 .', '5 . 5 6 7 . 5 .'];
const CA = [1, 6, 2, 5, 1, 4, 2, 1], CB = [4, 1, 2, 5, 4, 1, 2, 5];
const SONG = {
  hall: { bpm: 68, root: 55, sc: 'major', sw: 0 },
  morning: { bpm: 124, root: 60, sc: 'major', sw: .16 }, noon: { bpm: 138, root: 62, sc: 'major', sw: .1 }, sunset: { bpm: 132, root: 57, sc: 'minor', sw: .16 },
  fondue: { bpm: 144, root: 65, sc: 'lydian', sw: .06 }, night: { bpm: 152, root: 55, sc: 'minor', sw: .08 }, dawn: { bpm: 140, root: 59, sc: 'minor', sw: .14 }, title: { bpm: 104, root: 60, sc: 'major', sw: .2 },
};
export class Audio {
  constructor() {
    this.on = false; this.mv = .5; this.sv = .8; this.step = 0; this.song = SONG.title; this.heat = 0; this.chain = 0;
    this.paused = false;
    // iPadOS can identify itself as desktop macOS.
    this.ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
    const retry = () => {
      if (this.on && this.c.state !== 'running') this.wake();
    };
    // Touch activation may only arrive on release. Keep listening after
    // the first tap in case the OS interrupts an already running context.
    for (const event of ['touchend', 'pointerup', 'keydown'])
      window.addEventListener(event, retry, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.suspend();
      else this.wake();
    });
    window.addEventListener('pageshow', () => this.wake());
    window.addEventListener('focus', retry);
  }
  // Request the media route on iOS before opening Web Audio. Release it
  // while paused or muted, and leave other platforms' audio policy alone.
  playback(active) {
    if (!this.ios) return;
    try {
      const session = navigator.audioSession;
      if (!session) return;
      if (active && (this.mv || this.sv)) {
        if (session.type === 'auto') {
          session.type = 'playback';
          this.ownsSession = true;
        }
      } else if (this.ownsSession) {
        if (session.type === 'playback') session.type = 'auto';
        this.ownsSession = false;
      }
    } catch { /* The Audio Session API is optional. */ }
  }
  start() {
    this.paused = false;
    try {
      if (!this.on) this.open();
      this.wake();
    } catch (e) {
      this.on = false;
      this.playback(false);
      console.error('No sound:', e);
    }
  }
  wake() {
    if (!this.on || this.paused || document.hidden) return;
    this.playback(true);
    // Run during the gesture itself, before a scene transition or download.
    // A blocked resume can be retried on the next user gesture.
    this.c.resume().catch(() => {});
  }
  suspend() {
    if (!this.on) return;
    this.c.suspend().catch(() => {});
    this.playback(false);
  }
  open() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    this.playback(!document.hidden);
    const c = this.c = new C({ latencyHint: 'interactive' });
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; const lim = c.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1, a = Math.abs(x) * 2; cv[i] = Math.sign(x) * (a < .7 ? a : .7 + .28 * Math.tanh((a - .7) / .28)); } lim.curve = cv; const half = c.createGain(); half.gain.value = .5; comp.connect(half).connect(lim).connect(c.destination); this.out = lim; /* soft ceiling, so a paw slam never clips */
    const g = () => { const n = c.createGain(); n.connect(comp); return n; }; this.mus = g(); this.sfx = g(); this.on = true; this.vol();
    const nb = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1;
    // small room for the band
    const ir = c.createBuffer(2, c.sampleRate * 1.1, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (random() * 2 - 1) * (1 - i / q.length) ** 3.2; } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .2; this.rev.connect(rg).connect(this.mus);
    // Stone reverb returns through the effects bus, independent of music volume.
    const hallIR = c.createBuffer(2, Math.floor(c.sampleRate * 1.85), c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const a = hallIR.getChannelData(ch);
      for (let i = 0; i < a.length; i++) {
        const time = i / c.sampleRate;
        a[i] = time < .027 ? 0 : (random() * 2 - 1) * Math.exp(-4 * time) * min(1, (time - .027) * 22);
      }
    }
    this.room = c.createConvolver(); this.room.buffer = hallIR;
    this.echo = c.createGain(); this.echo.gain.value = .24;
    this.room.connect(this.echo).connect(this.sfx);
    this.pl = this.pluckBuf(220, .994, .5); this.uke = this.pluckBuf(330, .988, .9);
    // Course rolling noise doubles as the skid sound in the hall.
    const n = c.createBufferSource(); n.buffer = nb; n.loop = true; this.rf = c.createBiquadFilter(); this.rf.type = 'bandpass'; this.rf.Q.value = .8; this.rg = c.createGain(); this.rg.gain.value = 0; n.connect(this.rf).connect(this.rg).connect(this.sfx); n.start();
    const w = c.createBufferSource(); w.buffer = nb; w.loop = true; this.wf = c.createBiquadFilter(); this.wf.type = 'highpass'; this.wf.frequency.value = 900; this.wg = c.createGain(); this.wg.gain.value = 0; w.connect(this.wf).connect(this.wg).connect(this.sfx); w.start(0, .7);
    const y = c.createBufferSource(); y.buffer = nb; y.loop = true; const yf = c.createBiquadFilter(); yf.type = 'lowpass'; yf.frequency.value = 95; this.yg = c.createGain(); this.yg.gain.value = 0; y.connect(yf).connect(this.yg).connect(this.sfx); y.start(0, .3);
    this.next = c.currentTime + .1; this.iv = setInterval(() => this.seq(), 28);
  }
  vol() {
    if (!this.on) return;
    this.playback(!this.paused && !document.hidden);
    this.mus.gain.value = this.mv * 1.15;
    this.sfx.gain.value = this.sv;
    this.loadHall();
  }
  async decode(source) {
    try {
      // Web URLs and the standalone file's embedded byte arrays both feed
      // the same mixer. Decoding takes ownership of its input buffer.
      if (typeof source !== 'string') return await this.c.decodeAudioData(source.slice().buffer);
      const res = await fetchAsset(source);
      if (res.ok) return await this.c.decodeAudioData(await res.arrayBuffer());
    } catch { /* The synthesized sounds can take over independently. */ }
    return null;
  }
  loadHall() {
    if (!this.on || this.song !== SONG.hall) return;
    if (this.sv > 0) {
      this.callsReady ??= this.decode(chirps).then(b => { this.chirps = b; });
      this.treadReady ??= this.decode(tread).then(b => {
        this.tread = b;
        this.syncHall();
      });
    }
    if (this.mv > 0) this.scoreReady ??= this.decode(lantern).then(b => {
      this.score = b;
      this.syncHall();
    });
    this.ready = Promise.all([this.callsReady, this.treadReady, this.scoreReady]);
  }
  pause(p) {
    this.paused = p;
    if (p) this.suspend();
    else this.wake();
  }
  pluckBuf(f, damp, bright) { const c = this.c, N = Math.round(c.sampleRate / f), b = c.createBuffer(1, c.sampleRate * 1.6, c.sampleRate), d = b.getChannelData(0), r = new Float32Array(N); let lp = 0; for (let i = 0; i < N; i++) { lp += (random() * 2 - 1 - lp) * bright; r[i] = lp; } for (let i = 0, k = 0; i < d.length; i++) { const x = r[k], n = (k + 1) % N; d[i] = x; r[k] = (x + r[n]) * .5 * damp; k = n; } return { b, f: c.sampleRate / N }; }
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  tone(f, d, o = {}) { if (!this.on) return; const c = this.c, t = o.t ?? c.currentTime + (o.dl || 0), n = c.createOscillator(), g = c.createGain(); n.type = o.ty || 'sine'; n.frequency.setValueAtTime(f, t); if (o.to) n.frequency.exponentialRampToValueAtTime(o.to, t + (o.gt || d)); if (o.vib) { const l = c.createOscillator(), k = c.createGain(); l.frequency.value = o.vib; k.gain.value = f * (o.vd || .02); l.connect(k).connect(n.frequency); l.start(t); l.stop(t + d + .1); } this.env(g, t, o.a || .004, o.g || .2, d); n.connect(g).connect(o.out || this.sfx); if (o.rev) g.connect(this.rev); if (o.room) g.connect(this.room); n.start(t); n.stop(t + d + .1); }
  noise(d, o = {}) { if (!this.on) return; const c = this.c, t = o.t ?? c.currentTime + (o.dl || 0), n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.nb; f.type = o.ty || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d); f.Q.value = o.q || 1; this.env(g, t, o.a || .002, o.g || .2, d); n.connect(f).connect(g).connect(o.out || this.sfx); n.start(t, random()); n.stop(t + d + .1); }
  pluck(m, t, g, out, src = this.pl) { const c = this.c, n = c.createBufferSource(), k = c.createGain(); n.buffer = src.b; n.playbackRate.value = 440 * 2 ** ((m - 69) / 12) / src.f; k.gain.setValueAtTime(g, t); k.gain.exponentialRampToValueAtTime(.001, t + 1.3); n.connect(k).connect(out); k.connect(this.rev); n.start(t); n.stop(t + 1.4); }
  marimba(m, t, g, out) { const f = 440 * 2 ** ((m - 69) / 12); this.tone(f, .42, { t, g, out, rev: 1 }); if (f < 2600) this.tone(f * 4, .09, { t, g: g * .32, out }); }
  setSong(k) {
    this.song = SONG[k] || SONG.title;
    this.step = 0;
    if (!this.on) return;
    this.next = this.c.currentTime + .08;
    this.loadHall();
    this.syncHall();
  }
  syncHall() {
    const now = this.c.currentTime;
    if (this.song !== SONG.hall) {
      for (const loop of [this.bed, this.wheel]) {
        if (!loop) continue;
        loop.level.setTargetAtTime(0, now, .052);
        loop.src.stop(now + .34);
      }
      this.bed = this.wheel = null;
      return;
    }
    if (this.tread && !this.wheel) this.wheel = this.loop(this.tread, TREAD.start, TREAD.end, this.sfx);
    if (this.score && !this.bed) {
      // 32 bars. Both ends have 500 ms of cyclic padding against codec delay.
      this.bed = this.loop(this.score, .5, 90.11, this.mus);
      this.bed.level.setTargetAtTime(.245, now, .14);
    }
  }
  loop(buffer, start, end, out) {
    const c = this.c, src = c.createBufferSource(), gain = c.createGain();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = start;
    src.loopEnd = end;
    gain.gain.value = 0;
    src.connect(gain).connect(out);
    src.start(c.currentTime, start);
    return { src, level: gain.gain };
  }
  tap(kind, volume, pitch, dl = 0) {
    if (!this.tread) {
      this.noise(.035, { f: (kind === 'seam' ? 920 : 1100) * pitch, g: volume * 2, dl });
      return;
    }
    const c = this.c, src = c.createBufferSource(), gain = c.createGain();
    src.buffer = this.tread;
    src.playbackRate.value = pitch * (.95 + random() * .1);
    gain.gain.value = volume;
    src.connect(gain).connect(this.sfx);
    src.start(c.currentTime + dl, TREAD[kind], .15);
  }
  chirp(id, volume, pitch = 1) {
    if (!this.chirps) { this.squeak(pitch); return; }
    const c = this.c, t = c.currentTime;
    if (t < (this.nextChirp || 0)) return;
    this.nextChirp = t + .22;
    const src = c.createBufferSource(), gain = c.createGain();
    src.buffer = this.chirps;
    src.playbackRate.value = pitch * (.967 + random() * .066);
    gain.gain.value = volume * .74;
    src.connect(gain).connect(this.sfx);
    gain.connect(this.room);
    // Five 300 ms slots, each with a short guard at both ends.
    src.start(t, id * .3, .30);
  }
  deg(s, oct = 0) { const sc = SCALES[this.song.sc]; let o = oct; if (s.endsWith('+')) { o++; s = s.slice(0, -1); } if (s.endsWith('-')) { o--; s = s.slice(0, -1); } return this.song.root + sc[(+s - 1) % 7] + 12 * o; }
  seq() {
    const c = this.c; if (c.state !== 'running') return; if (this.next < c.currentTime - .5) this.next = c.currentTime + .05; const S = this.song, e = 30 / S.bpm;
    if (S === SONG.hall && this.score !== null) return;
    while (this.next < c.currentTime + .14) {
      const i = this.step++, bar = Math.floor(i / 8) % 32, bt = i % 8, sec = bar >> 3, isB = sec === 2, b = bar % 8, t = this.next + (i & 1 ? e * S.sw : 0), ch = (isB ? CB : CA)[b], q = (d) => this.deg(String((d - 1) % 7 + 1), Math.floor((d - 1) / 7)), m = this.mus, H = this.heat, out = m;
      if (S === SONG.hall) {
        // Small fallback score for devices without an MP3 decoder.
        if (bt === 0 && i % 16 === 0) {
          const root = [55, 50, 52, 48][(i / 16) % 4];
          for (const [j,semi] of [0, 7, 14, 16].entries()) {
            const f = 440 * 2 ** ((root + semi - 69) / 12);
            this.tone(f, 6.2, { t: t + j * .15, a: 1.25, g: .026, out, rev: 1 });
          }
        }
        if (i % 16 === 6 || i % 16 === 9) this.pluck(q(ch+2)+12, t, .026, out);
        this.next += e; continue;
      }
      if (bt === 0 || bt === 4) { const r = q(bt ? ch + 4 : ch) - 24, f = 440 * 2 ** (((r < 34 ? r + 12 : r) - 69) / 12); this.tone(f, .3, { t, ty: 'triangle', g: .34, out }); this.tone(f * 2, .1, { t, g: .06, out }); }
      if (bt % 2 === 1 || (bt === 6 && H > .4)) for (const [k, d] of [ch, ch + 2, ch + 4].entries()) this.pluck(q(d), t + k * .011, .1, out, this.uke);
      const mel = (isB ? Bm : A)[b].split(' ')[bt]; if (mel !== '.') { const n = this.deg(mel, sec === 1 ? 1 : 0); if (sec === 3) { this.tone(440 * 2 ** ((n + 12 - 69) / 12), .26, { t, a: .02, vib: 5.5, vd: .008, g: .075, out, rev: 1 }); } this.marimba(n + (isB ? 0 : 12), t, .15, out); }
      if (bt === 0 || bt === 4) this.tone(120, .1, { t, to: 45, g: .3, out }); if (bt === 2 || bt === 6) this.noise(.09, { t, f: 2100, q: .7, g: .07 + H * .05, out }); if (H > .25 || i & 1) this.noise(.03, { t, ty: 'highpass', f: 7600, g: .025 + H * .035, out });
      if (H > .6) this.noise(.022, { t: t + e * .5, ty: 'highpass', f: 9000, g: .03, out });
      this.next += e;
    }
  }
  roll(sp, grounded, surf, yarn, dt, ride, slip = 0) {
    if (!this.on) return; const c = this.c.currentTime, k = min(1, sp / 22), z = surf === 'cheese'; this.heat += (min(1, sp / 16) - this.heat) * min(1, dt * 1.5);
    if (ride) {
      const pitch = ROLL_PITCH[ride.id];
      const hard = surf === 'stone' || surf === 'copper' || surf === 'iron';
      const rolling = grounded && sp > .15;
      if (this.wheel) {
        if (rolling) this.wheel.src.playbackRate.setTargetAtTime((.44 + k * 1.1) * pitch, c, .05);
        this.wheel.level.setTargetAtTime(rolling ? k * (hard ? .1 : .057) : 0, c, rolling ? .035 : .012);
      }
      // Only lateral slip makes a scrape. Straight travel and jumps have no hiss.
      const scrape = rolling ? min(1, max(0, (Math.abs(slip) - .6) / 4.4)) : 0;
      this.rf.frequency.setTargetAtTime(1050 * pitch, c, .04);
      this.rg.gain.setTargetAtTime(scrape * (hard ? .036 : .019), c, .02);
      this.wg.gain.setTargetAtTime(0, c, .02);
      this.yg.gain.setTargetAtTime(0, c, .1);
      return;
    }
    this.wf.frequency.setTargetAtTime(900, c, .05);
    this.rf.frequency.setTargetAtTime((z ? 190 : 260) + sp * (z ? 18 : 44), c, .05); this.rg.gain.setTargetAtTime(grounded ? k * (z ? .3 : .42) : 0, c, .035); this.wg.gain.setTargetAtTime(max(0, k - .4) * .1, c, .1); this.yg.gain.setTargetAtTime(yarn, c, .1);
  }
  squeak(k = 1, dl = 0) { const f = 1700 * k; this.tone(f, .07, { to: f * 1.5, g: .07, dl, vib: 40, vd: .04 }); this.tone(f * 1.3, .08, { to: f * .9, g: .05, dl: dl + .07 }); }
  play(e, sim) {
    if (!this.on) return; const n = this;
    if (sim.level.hall) {
      const shape = sim.ride.id, hard = shape === 'cap' || shape === 'tin';
      switch (e.type) {
        case 'turnstep':
          for (const dl of [.06, .217]) n.tap('paw', .044, hard ? 1 : .85, dl);
          return;
        case 'footstep':
          n.tap('paw', .018 + min(.012, e.v * .001), (hard ? 1 : .85) + e.side * .045); return;
        case 'seam':
          n.tap('seam', min(.058, .01 + e.v * .0025), ROLL_PITCH[shape]); return;
        case 'vehicle':
          n.tone(hard ? 770 : 485,.16,{ to:hard?480:792,g:.073,ty:'triangle',room:1 }); return;
        case 'jump': {
          const now = this.c.currentTime;
          const quick = e.charge < .32 && now - (this.lastHop ?? -2) < .85;
          this.hops = quick ? (this.hops + 1) % 4 : 0;
          this.lastHop = now;
          // Keep the landing and launch sounds on every hop. Leave the
          // mouse a breath between its short calls in a chain of bounces.
          if (this.hops === 0) n.chirp(e.charge > .7 ? 0 : 1, e.charge > .7 ? .29 : .216, .95 + e.charge * .11);
          if (this.hops === 2) n.chirp(0, .132, 1.22);
          if (this.hops === 3) n.chirp(1, .16, .87);
          n.noise(.12, { f: 560, to: 1350, q: .75, g: .086 });
          return;
        }
        case 'land':
        case 'flat': {
          const k = min(1,(e.v || 9)/15);
          n.tone(hard?246:160,.19,{to:54,ty:'triangle',g:.093+.18*k,room:1});
          n.noise(.095,{f:hard?1330:604,to:340,q:.85,g:.16*k});
          if (hard) n.tone(shape==='cap'?872:502,.22,{g:.039*k,room:1});
          if (shape === 'lid') {
            n.tone(362,.116,{ to:302, g:.062*k, room:1 });
            if (e.type === 'flat') n.noise(.094,{ f:1170, g:.123, dl:.067 });
          }
          return;
        }
        case 'tip': n.chirp(4, .36, .94); return;
        case 'brace': n.chirp(3, .225); return;
        case 'remount': n.chirp(2, .23, .94); return;
        case 'bell': {
          const f = 659.25 * 2 ** ([0,3,5,7,10][e.i % 5] / 12);
          for (const [i,h] of [1,2.02,2.99,4.15].entries()) n.tone(f*h,2.1/(1+.4*i),{g:.136/(i+1),room:1});
          if (e.all) [1.26,1.5,2].forEach((h,i)=>n.tone(f*h,1.6,{g:.11,dl:.18*(i+1),room:1}));
          return;
        }
        case 'note': {
          const semi = [0,2,4,5,7,9,11,12,14,16,17,19][e.i] + (e.sharp ? 1 : 0);
          const f = 261.626 * 2 ** (semi/12);
          for (let i=1;i<=4;i++) n.tone(f*i,1.7/i,{ty:i===1?'triangle':'sine',g:.19/(i*i),room:1});
          return;
        }
        case 'marble': {
          const k = min(1,e.v / 12) * max(0,1 - e.pos.distanceTo(sim.pl.p)/29);
          n.tone(980 + 21 * e.v,.085,{ to: 720,g:.098*k,room:.84 });
          n.tone(1720,.042,{ g:.047*k,room:.65 });
          n.noise(.038,{ f:2660,q:1,g:.16*k });
          return;
        }
        case 'domino': {
          const k = max(.02,1-e.pos.distanceTo(sim.pl.p)/50);
          n.tone(348+e.i*18,.17,{dl:.115,to:200,g:k*.1,room:1});
          n.noise(.086,{f:1040,q:2,g:k*.28,dl:.118});
          return;
        }
      }
    }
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
