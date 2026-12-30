// Reads the packed models (see credits): quantised attributes stored as byte planes of deltas.
import { THREE } from './core.js';
const DC = window.DC;
export async function readPack(url, tick) {
  const buf = await DC.unpack(await (await fetch(url)).text()), ab = buf.buffer ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf, B = new Uint8Array(ab), n = new DataView(ab).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(B.subarray(4, 4 + n))), base = 4 + n, out = {}; tick?.();
  const un = (at, n, c, two, T) => { const o = new T(n * c); let k = base + at; for (let j = 0; j < c; j++) { let p = 0; if (two) { for (let i = 0; i < n; i++) { const e = B[k + i] | B[k + n + i] << 8; p = (p + ((e >>> 1) ^ -(e & 1))) & 65535; o[i * c + j] = p; } k += 2 * n; } else { for (let i = 0; i < n; i++) { const e = B[k + i]; p = (p + ((e >>> 1) ^ -(e & 1))) & 255; o[i * c + j] = p; } k += n; } } return o; };
  for (const h of head) {
    const g = new THREE.BufferGeometry(), q = un(h.a.p, h.v, 3, true, Uint16Array), P = new Float32Array(h.v * 3); for (let i = 0; i < P.length; i++) P[i] = q[i] * h.s + h.lo[i % 3]; const n3 = un(h.a.n, h.v, 3, false, Int8Array), N = new Int8Array(h.v * 4); for (let i = 0; i < h.v; i++) { N[i * 4] = n3[i * 3]; N[i * 4 + 1] = n3[i * 3 + 1]; N[i * 4 + 2] = n3[i * 3 + 2]; }
    const u = un(h.a.u, h.v, 2, true, Uint16Array), UV = new Float32Array(u.length); for (let i = 0; i < u.length; i++) UV[i] = u[i] / 8191; const I = new Uint32Array(h.i), k = base + h.a.i; let hw = 0; for (let i = 0; i < h.i; i++) { const v = hw - (B[k + i] | B[k + h.i + i] << 8); if (v === hw) hw++; I[i] = v; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setIndex(new THREE.BufferAttribute(h.v < 65536 ? new Uint16Array(I) : I, 1));
    if (h.a.c != null) g.setAttribute('kind', new THREE.BufferAttribute(un(h.a.c, h.v, 4, false, Uint8Array), 4, true)); if (h.a.j != null) { g.setAttribute('bj', new THREE.BufferAttribute(un(h.a.j, h.v, 4, false, Uint8Array), 4)); g.setAttribute('bw', new THREE.BufferAttribute(un(h.a.w, h.v, 4, false, Uint8Array), 4, true)); }
    out[h.n] = g;
  }
  return out;
}
// colour sheets as one texture array, scaled down on small machines
export async function sheets(urls, w, h, srgb, aniso) {
  const D = new Uint8Array(w * h * 4 * urls.length), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; const im = await Promise.all(urls.map(async u => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })));
  im.forEach((b, i) => { x.clearRect(0, 0, w, h); x.drawImage(b, 0, 0, w, h); b.close(); D.set(x.getImageData(0, 0, w, h).data, i * w * h * 4); }); const t = new THREE.DataArrayTexture(D, w, h, urls.length); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso || 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t;
}
