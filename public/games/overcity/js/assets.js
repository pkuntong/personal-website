// Loads the 3D models (people and animals: Microsoft Rocketbox, MIT; trees: ez-tree, MIT) and unpacks them.
import * as THREE from 'three';
const bin = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
export function geo(d) {
  const g = new THREE.BufferGeometry(), q = new Uint16Array(bin(d.p)), P = new Float32Array(d.n * 3), k = d.ex / 65535; for (let i = 0; i < P.length; i++) P[i] = q[i] * k + d.lo[i % 3];
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const n = new Int8Array(bin(d.nm)), N = new Float32Array(n.length); for (let i = 0; i < N.length; i++) N[i] = n[i] / 127; for (let i = 0; i < N.length; i += 3) if (Math.abs(N[i]) + Math.abs(N[i + 1]) + Math.abs(N[i + 2]) < .3) N[i + 1] = 1; g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(bin(d.uv)), 2, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(bin(d.c)), 3, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin(d.i)), 1));
  if (d.m) { g.morphTargetsRelative = true; g.morphAttributes.position = d.m.map(m => { const v = new Int16Array(bin(m.d)), a = new Float32Array(v.length), s = m.s / 32767; for (let i = 0; i < a.length; i++) a[i] = v[i] * s; return new THREE.BufferAttribute(a, 3); }); }
  g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
export async function loadAssets(progress) {
  const A = {}, js = ['rider', 'gear', 'bike', 'wheel', 'hiker1', 'hiker2', 'hiker3', 'hiker4', 'sheep', 'goat', 'cow', 'arm', 'trees3d', 'rocks', 'cliffs', 'trees'], im = ['rider', 'hiker1', 'hiker2', 'hiker3', 'hiker4', 'sheep', 'goat', 'cow', 'arm', 'arm_n', 'trees', 'leaf', 'city', 'rock', 'rock_n', 'dirt', 'dirt_n', 'grass', 'farm', 'clouds']; let n = 0; const tot = js.length + im.length, one = () => progress(++n / tot);
  const T = new THREE.TextureLoader(); A.tex = {};
  await Promise.all([...js.map(async k => { const r = await fetch('models/' + k + '.json'); if (!r.ok) throw Error(k); const d = await r.json(); A[k] = k === 'trees' ? d : Array.isArray(d) ? d.map(geo) : geo(d); one(); }),
  ...im.map(async k => { const t = await T.loadAsync('models/' + k + '.webp'); t.flipY = false; if (/^(rock|dirt|grass|farm)/.test(k)) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (!k.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = /^(city|dirt|grass|rock$)/.test(k) ? 8 : 4; A.tex[k] = t; one(); })]);
  return A;
}
