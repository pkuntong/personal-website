// Loading: textures and the compact meshes exported from Blender.
import * as THREE from 'three';
import { MOB } from './core.js';
import { MANIFEST } from './manifest.js';
const total = Object.values(MANIFEST).reduce((a, b) => a + b, 0); let done = 0;
export const progress = { fn: null };
async function bytes(path) {
  const r = await fetch(path); if (!r.ok) throw new Error(path + ' ' + r.status);
  const size = MANIFEST[path] || 0; let seen = 0; const parts = [];
  if (r.body) { const rd = r.body.getReader(); for (;;) { const { done: d, value } = await rd.read(); if (d) break; parts.push(value); const k = Math.min(value.length, size - seen); if (k > 0) { seen += k; done += k; } progress.fn?.(Math.min(1, done / total)); } }
  else parts.push(new Uint8Array(await r.arrayBuffer()));
  done += Math.max(0, size - seen); progress.fn?.(Math.min(1, done / total)); return new Blob(parts);
}
export const json = async p => JSON.parse(await (await bytes(p)).text());
export const audioData = async p => (await bytes(p)).arrayBuffer();
export function unb64(s) { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
export async function tex(name, { srgb = false, rep = false, aniso = 4, max = 0, flip = true } = {}) {
  const url = URL.createObjectURL(await bytes('data/' + name + '.webp')), im = new Image(); im.src = url; await im.decode(); URL.revokeObjectURL(url);
  let src = im; if (MOB && max && im.width > max) { src = document.createElement('canvas'); src.width = max; src.height = Math.round(im.height * max / im.width); src.getContext('2d').drawImage(im, 0, 0, src.width, src.height); }
  const t = new THREE.Texture(src); t.flipY = flip; t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// Quantised mesh -> BufferGeometry
export function unpack(d) {
  const g = new THREE.BufferGeometry(), n = d.n, q = new Uint16Array(unb64(d.p).buffer), pos = new Float32Array(n * 3), u = new Uint16Array(unb64(d.u).buffer), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = d.lo[k] + q[i * 3 + k] / 65535 * (d.hi[k] - d.lo[k]); for (let k = 0; k < 2; k++) uv[i * 2 + k] = d.ul[k] + u[i * 2 + k] / 65535 * (d.uh[k] - d.ul[k]); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const nm = new Int8Array(unb64(d.nm).buffer), nf = new Int8Array(n * 4); for (let i = 0; i < n; i++) { nf[i * 4] = nm[i * 3]; nf[i * 4 + 1] = nm[i * 3 + 1]; nf[i * 4 + 2] = nm[i * 3 + 2]; }
  g.setAttribute('normal', new THREE.BufferAttribute(nf, 4, true));
  if (d.si) { g.setAttribute('skinIndex', new THREE.BufferAttribute(unb64(d.si), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(unb64(d.sw), 4, true)); }
  const ib = unb64(d.i).buffer; g.setIndex(new THREE.BufferAttribute(d.i32 ? new Uint32Array(ib) : new Uint16Array(ib), 1)); return g;
}
export const pad4 = (a, C = Int8Array) => { const n = a.length / 3, o = new C(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = a[i * 3]; o[i * 4 + 1] = a[i * 3 + 1]; o[i * 4 + 2] = a[i * 3 + 2]; } return o; };
