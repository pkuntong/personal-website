import * as THREE from 'three';
// ---------- deterministic noise ----------
const T = new Float32Array(1024);
{ let s = 1234567; for (let i = 0; i < 1024; i++) { s = (s * 1664525 + 1013904223) >>> 0; T[i] = s / 4294967296; } }
export const h1 = (i, s = 0) => { let n = Math.imul(i | 0, 374761393) ^ Math.imul((s | 0) + 11, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const sm = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export function n1(x, s = 0) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return mix(h1(i, s), h1(i + 1, s), u); }
export function n2(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const a = (i * 57 + j * 131), k = (p) => T[p & 1023];
  const r0 = k(a) + (k(a + 57) - k(a)) * u, r1 = k(a + 131) + (k(a + 188) - k(a + 131)) * u;
  return r0 + (r1 - r0) * v;
}
export function pn(x, y, p, s) { // tiling value noise, period p
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const w = (a) => ((a % p) + p) % p, k = (a, b) => T[(w(a) * 71 + w(b) * 173 + s * 37) & 1023];
  const r0 = mix(k(i, j), k(i + 1, j), u), r1 = mix(k(i, j + 1), k(i + 1, j + 1), u);
  return r0 + (r1 - r0) * v;
}
export function pfbm(x, y, p, s, o = 4) { let a = .5, r = 0, t = 0; for (let i = 0; i < o; i++) { r += a * pn(x * p, y * p, p, s + i * 5); t += a; a *= .5; p *= 2; } return r / t; }
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

