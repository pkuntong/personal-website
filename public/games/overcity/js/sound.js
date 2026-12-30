// All sound is synthesised: wind, gravel, freehub, landings, bells and one indignant sheep.
export class Sound {
  constructor() { this.on = true; }
  init() {
    if (this.c) { this.c.resume?.(); return; }
    try {
      const A = window.AudioContext || window.webkitAudioContext; const c = this.c = new A(), m = this.m = c.createGain(); m.gain.value = this.on ? .8 : 0; const lim = c.createDynamicsCompressor(); m.connect(lim); lim.connect(c.destination);
      const b = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(m); s.start(); return { s, fl, g }; };
      this.w = loop('bandpass', 500, .5); this.gr = loop('lowpass', 420, .7); this.gh = loop('bandpass', 2600, .8);
      const hb = c.createBuffer(1, c.sampleRate * .1 | 0, c.sampleRate), hd = hb.getChannelData(0); for (let i = 0; i < 400; i++) hd[i] = Math.sin(i * .9) * Math.exp(-i / 45); const h = this.h = c.createBufferSource(); h.buffer = hb; h.loop = true; const hg = this.hg = c.createGain(); hg.gain.value = 0; h.connect(hg); hg.connect(m); h.start();
    } catch { this.c = null; }
  }
  toggle() { this.on = !this.on; this.mute(false); return this.on; }
  mute(x) { if (this.c) this.m.gain.setTargetAtTime(x || !this.on ? 0 : .8, this.c.currentTime, .05); }
  drive(v, air, gr, on, fall) { if (!this.c) return; const t = this.c.currentTime, k = on ? 1 : 0, s = (p, x) => p.setTargetAtTime(x, t, .08); s(this.w.g.gain, k * (Math.min(1, v / 26) ** 2 * .42 + (air ? .08 : 0) + (fall ? .5 : 0))); s(this.w.fl.frequency, 320 + v * 34 + (fall ? 500 : 0)); s(this.gr.g.gain, k * (air || fall ? 0 : v / 26 * (.45 + gr * .4))); s(this.gh.g.gain, k * (air || fall ? 0 : v / 26 * (.03 + gr * .05))); s(this.hg.gain, k * (fall ? 0 : .055)); s(this.h.playbackRate, .5 + v / 14); }
  burst(f, dur, vol, type = 'lowpass') { if (!this.c) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.nb; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(60, t + dur); const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(fl); fl.connect(g); g.connect(this.m); s.start(t, Math.random()); s.stop(t + dur); }
  note(f, at, dur, vol, type = 'sine') { if (!this.c) return; const c = this.c, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(this.m); o.start(t); o.stop(t + dur); }
  land(h) { this.burst(260 + h * 25, .28, Math.min(1.3, .25 + h * .12)); } hop() { this.burst(900, .12, .22); }
  ding() { this.note(1568, 0, 1.1, .2); this.note(2349, .1, 1.3, .16); this.note(3136, .1, .7, .05); }
  crash(fall) { this.burst(fall ? 700 : 1600, fall ? .5 : .8, 1.4); if (!fall) { this.note(210, .05, .5, .2, 'square'); this.note(1380, .12, .5, .08, 'triangle'); } }
  baa() { if (!this.c) return; const c = this.c, t = c.currentTime, o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; const p = 300 + Math.random() * 90; o.frequency.setValueAtTime(p, t); o.frequency.linearRampToValueAtTime(p * .86, t + .6); l.frequency.value = 13; lg.gain.value = 26; l.connect(lg); lg.connect(o.frequency); f.type = 'bandpass'; f.frequency.value = 1050; f.Q.value = 1.4; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.34, t + .05); g.gain.setValueAtTime(.3, t + .4); g.gain.linearRampToValueAtTime(0, t + .65); o.connect(f); f.connect(g); g.connect(this.m); o.start(t); l.start(t); o.stop(t + .7); l.stop(t + .7); }
}
