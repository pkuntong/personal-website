import { G, rnd, clamp } from './core.js';
const N = ['rifle0', 'rifle1', 'rifle2', 'far', 'cannon', 'boom0', 'boom1', 'bolt', 'splat', 'shriek0', 'shriek1', 'shriek2', 'adie', 'claw', 'horn', 'step', 'charge', 'beam', 'jet', 'fall', 'reload', 'hit', 'launch', 'foot', 'rotor', 'engine', 'amb', 'score'];
let ac, bus, mus, B = {}, live = 0; export const A = { on: true, cam: null, ready: false };
export async function initAudio() {
  if (ac) { ac.resume(); return; } ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const cp = ac.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 5; cp.release.value = .18; A.master = ac.createGain(); A.master.gain.value = A.on ? .9 : 0; bus = ac.createGain(); mus = ac.createGain(); mus.gain.value = .0; bus.connect(A.master); mus.connect(A.master); A.master.connect(cp).connect(ac.destination);
  await Promise.all(N.map(async n => { try { const r = await fetch('snd/' + n + '.mp3'); B[n] = await new Promise((k, x) => r.arrayBuffer().then(b => ac.decodeAudioData(b, k, x))); if (n === 'amb') loop('amb', .5, bus); if (n === 'score') loop('score', 1, mus); } catch (e) { console.warn('sound', n, e); } })); A.ready = true;
}
function loop(n, g, to) { const s = ac.createBufferSource(), k = ac.createGain(); s.buffer = B[n]; s.loop = true; if (n === 'score' || n === 'amb') { s.loopStart = .03; s.loopEnd = s.buffer.duration - .03; } k.gain.value = g; s.connect(k).connect(to); s.start(); return { s, k }; }
export function music(v, t = 2) { if (mus) mus.gain.setTargetAtTime(v, ac.currentTime, t / 3); }
export function mute(on) { A.on = on; if (A.master) A.master.gain.setTargetAtTime(on ? .9 : 0, ac.currentTime, .05); }
export function sfx(n, p, vol = 1, rate = 1, ref = 14) { // positional by distance, pan and air absorption
  A.tap?.(n, p, vol, rate, ref);
  if (!ac || !B[n] || live > 34 || document.hidden) return; let g = vol, pan = 0, lp = 18000, dl = 0;
  if (p && A.cam) { const c = A.cam, dx = p.x - c.position.x, dy = (p.y || 0) - c.position.y, dz = p.z - c.position.z, d = Math.hypot(dx, dy, dz); g *= ref / (ref + Math.max(0, d - 3)); if (g < .012) return; const e = c.matrixWorld.elements; pan = clamp((dx * e[0] + dz * e[2]) / (d + 2), -1, 1) * .8; lp = clamp(19000 * Math.exp(-d / 85), 700, 19000); dl = Math.min(.5, d / 340); }
  const s = ac.createBufferSource(), k = ac.createGain(); s.buffer = B[n]; s.playbackRate.value = rate * rnd(.95, 1.05); k.gain.value = g; let o = s; if (lp < 15000) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); o = f; } if (pan && ac.createStereoPanner) { const q = ac.createStereoPanner(); q.pan.value = pan; o.connect(q); o = q; } o.connect(k).connect(bus); live++; s.onended = () => live--; s.start(ac.currentTime + dl);
}
export class Loop { constructor(n, vol, ref) { Object.assign(this, { n, vol, ref }); } at(p) { if (!ac || !B[this.n]) return; if (!this.h) { this.h = loop(this.n, 0, bus); } const c = A.cam.position, d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z); this.h.k.gain.setTargetAtTime(this.vol * this.ref / (this.ref + d), ac.currentTime, .1); } stop() { if (this.h) { this.h.k.gain.setTargetAtTime(0, ac.currentTime, .3); const s = this.h.s; setTimeout(() => s.stop(), 1500); this.h = null; } } }
