// Every surface is painted here at load time. No image files, nothing licensed.
import * as THREE from 'three';
import { pfbm, pn, rng, clamp, mix, sm } from './util.js';
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const tex = (c, aniso = 8, srgb = true, rep = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
const wrap = (x, y, r, S, fn) => { const X = [0], Y = [0]; if (x < r) X.push(S); if (x > S - r) X.push(-S); if (y < r) Y.push(S); if (y > S - r) Y.push(-S); for (const a of X) for (const b of Y) fn(x + a, y + b); };

export function noiseTex() {
  const S = 256, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = (y * S + x) * 4, u = x / S, v = y / S; d[o] = 255 * pfbm(u, v, 4, 1, 5); d[o + 1] = 255 * pfbm(u, v, 8, 21, 4); d[o + 2] = 255 * pfbm(u, v, 32, 41, 3); d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export function puffTex() { // a torn, wispy billow rather than a round blob
  const S = 128, [c, g] = cv(S), D = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, r = Math.hypot(u - .5, v - .5) * 2, n = pfbm(u, v, 4, 5, 5), m = pfbm(u, v, 3, 25, 3), a = sm(1.0, .15, r + (m - .5) * .9) * sm(.30, .72, n + (1 - r) * .16), o = (y * S + x) * 4; D.data[o] = D.data[o + 1] = D.data[o + 2] = 255; D.data[o + 3] = 255 * a * sm(1, .8, r); } g.putImageData(D, 0, 0); return tex(c, 1, true, false); }
