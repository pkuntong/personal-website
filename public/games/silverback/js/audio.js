// Spatial one-shots, rainforest bed, crowd noise and a two-layer drum score that follows the fight.
import { MANIFEST } from './manifest.js';
import { audioData } from './assets.js';
import { clamp, rnd } from './core.js';
const B = {}, L = {}; let ac, out, comp, raw = {}, lis = { x: 0, z: 0, rx: 1, rz: 0 }, last = {}, on = true;
export async function loadAudio() { await Promise.all(Object.keys(MANIFEST).filter(k => k.startsWith('snd/')).map(async k => { raw[k.slice(4, -4)] = await audioData(k); })); }
export async function unlock() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); ac.resume(); comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .18; out = ac.createGain(); out.gain.value = on ? .9 : 0; out.connect(comp); comp.connect(ac.destination);
  await Promise.all(Object.entries(raw).map(async ([k, b]) => { try { B[k] = await ac.decodeAudioData(b); } catch { } })); raw = {};
  const t = ac.currentTime + .05; for (const [k, v] of [['jungle', .5], ['crowd', 0], ['drumA', 0], ['drumB', 0]]) if (B[k]) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = B[k]; s.loop = true; if (k === 'jungle' || k === 'crowd') { s.loopStart = .05; s.loopEnd = B[k].duration - .05; } else { s.loopStart = .026; s.loopEnd = Math.min(B[k].duration, .026 + 32 * 60 / 104); } g.gain.value = v; s.connect(g); g.connect(out); s.start(t); L[k] = g; }
}
export const setSound = v => { on = v; if (out) out.gain.setTargetAtTime(v ? .9 : 0, ac.currentTime, .05); };
export const listen = (p, f) => { lis.x = p.x; lis.z = p.z; lis.rx = -f.z; lis.rz = f.x; };
export function level(k, v, t = .6) { if (L[k]) L[k].gain.setTargetAtTime(v, ac.currentTime, t); }
export function play(k, { v = 1, r = 1, x, z, j = .08, gap = 0 } = {}) {
  if (!ac || !B[k]) return; const now = ac.currentTime; if (gap && now - (last[k] || -9) < gap) return; last[k] = now; const s = ac.createBufferSource(); s.buffer = B[k]; s.playbackRate.value = r * (1 + rnd(-j, j)); const g = ac.createGain(); let n = g;
  if (x !== undefined) { const dx = x - lis.x, dz = z - lis.z, d = Math.hypot(dx, dz); v *= 1 / (1 + d * .09); if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp((dx * lis.rx + dz * lis.rz) / (d + 2) * .8, -1, 1); g.connect(p); n = p; } }
  g.gain.value = v; s.connect(g); n.connect(out); s.start();
}
export const any = (k, n, o) => play(k + Math.floor(Math.random() * n), o);
export const suspend = () => ac?.suspend(), resume = () => ac?.resume();
