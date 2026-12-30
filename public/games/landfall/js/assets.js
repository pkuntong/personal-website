import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MOB } from './core.js';
import { MANIFEST } from './manifest.js';
let done = 0; const total = Object.values(MANIFEST).reduce((a, b) => a + b, 0);
export let onProgress = { fn: null };
const tick = n => { done += n; onProgress.fn && onProgress.fn(Math.min(1, done / total)); };
export async function bytes(path) {
  const r = await fetch(path); if (!r.ok) throw new Error(path + ' ' + r.status);
  if (!r.body) { const b = await r.arrayBuffer(); tick(MANIFEST[path] || 0); return new Uint8Array(b); }
  const rd = r.body.getReader(), parts = []; let n = 0; const cap = MANIFEST[path] || 1e9; let c = 0;
  for (;;) { const { done: d, value } = await rd.read(); if (d) break; parts.push(value); n += value.length; const k = Math.min(value.length, cap - c); c += k; tick(k); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
export const json = async p => JSON.parse(new TextDecoder().decode(await bytes(p)));
export function unb64(s) { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
export const glb = s => new Promise((ok, no) => new GLTFLoader().parse(unb64(s).buffer, '', ok, no));
const cache = {};
export function tex(name, { srgb = false, flip = false, rep = true, aniso = 4 } = {}) {
  if (cache[name]) return cache[name];
  return cache[name] = (async () => {
    const b = await bytes('data/' + name + '.webp'), url = URL.createObjectURL(new Blob([b], { type: 'image/webp' }));
    const im = new Image(); im.src = url; await im.decode(); URL.revokeObjectURL(url);
    let src = im; const max = name.endsWith('_m') || name.endsWith('_e') ? 512 : 1024; // phones: quarter the texture memory
    if (MOB && im.width > max && !['fx', 'sky', 'noise'].includes(name)) { src = document.createElement('canvas'); src.width = max; src.height = Math.round(im.height * max / im.width); src.getContext('2d').drawImage(im, 0, 0, src.width, src.height); }
    const t = new THREE.Texture(src); t.flipY = flip; t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  })();
}
// One PBR set: colour, normal, packed occlusion/roughness/metal, optional emission.
export async function pbr(name, { flip = false, e = false, opts = {}, aniso } = {}) {
  const [map, nrm, orm, em] = await Promise.all([tex(name + '_c', { srgb: true, flip, aniso }), tex(name + '_n', { flip, aniso }), tex(name + '_m', { flip, aniso }), e ? tex(name + '_e', { srgb: true, flip }) : null]);
  const m = new THREE.MeshStandardMaterial({ map, normalMap: nrm, roughnessMap: orm, metalnessMap: orm, aoMap: orm, roughness: 1, metalness: 1, ...opts });
  if (em) { m.emissiveMap = em; m.emissive.set(0xffffff); m.emissiveIntensity = opts.emissiveIntensity ?? 4; } return m;
}
// Compact mesh format written by the Blender city/ship scripts.
export function unpackMesh(d) {
  const g = new THREE.BufferGeometry(), q = new Uint16Array(unb64(d.p).buffer), n = d.n, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = d.lo[k] + q[i * 3 + k] / 65535 * (d.hi[k] - d.lo[k]);
  const uq = new Uint16Array(unb64(d.uv).buffer), uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) uv[i * 2 + k] = d.ul[k] + uq[i * 2 + k] / 65535 * (d.uh[k] - d.ul[k]);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(unb64(d.nm).buffer), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(unb64(d.c), 4, true));
  const ib = unb64(d.i).buffer; g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(ib) : new Uint16Array(ib), 1)); return g;
}
