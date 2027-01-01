// Shared state, maths helpers and settings.
import * as THREE from 'three';
export const isTouch = matchMedia('(pointer:coarse)').matches;
export const MOB = isTouch && Math.min(screen.width, screen.height) < 900;
export const TAU = Math.PI * 2, R = 23;                       // R: radius of the fighting floor, metres
export const SUN = new THREE.Vector3(-0.62, 0.42, -0.66).normalize();
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const dampAng = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
export const G = { time: 0, dt: 0, shake: 0, slow: 1, slowT: 0, hitstop: 0, state: 'load', vw: innerWidth, vh: innerHeight };
export const ease = {
  io: t => t * t * (3 - 2 * t), in: t => t * t, in3: t => t * t * t, out: t => 1 - (1 - t) * (1 - t), out3: t => 1 - (1 - t) ** 3, lin: t => t,
  back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2
};
// One spring per channel gives limbs and camera a little overshoot.
export function spring(s, v, target, freq, zeta, dt) {
  const n = dt > .02 ? 2 : 1, h = dt / n;
  for (let i = 0; i < n; i++) { const a = (target - s) * freq * freq - 2 * zeta * freq * v; v += a * h; s += v * h; }
  return [s, v];
}
