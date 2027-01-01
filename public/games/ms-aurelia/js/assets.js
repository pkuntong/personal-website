// Loading and decoding: images, packed geometry, rigs, sounds.
import * as T from './lib/three.module.min.js';
export const inflate = async b64 => {
  const s = atob(b64), n = s.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = s.charCodeAt(i);
  return new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
};
export const progress = { done: 0, total: 1, onchange: null };
const tick = n => { progress.done += n; progress.onchange && progress.onchange(progress.done / progress.total); };
export async function getJSON(url, weight) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body || !r.body.getReader) { const j = await r.json(); tick(weight); return j; }
  const rd = r.body.getReader(), parts = []; let got = 0, seen = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; const f = Math.min(got / (weight * 1024), 1); tick((f - seen) * weight); seen = f; }
  tick((1 - seen) * weight); return JSON.parse(await new Blob(parts).text());
}
export function getTexture(url, { srgb = false, repeat = true, aniso = 4, weight = 100, mip = true, flip = true } = {}) {
  return new Promise((ok, no) => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { const t = new T.Texture(im); t.flipY = flip; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.anisotropy = aniso; t.generateMipmaps = mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.needsUpdate = true; tick(weight); ok(t); };
    im.onerror = () => no(new Error(url)); im.src = url;
  });
}
// weapons --------------------------------------------------------------
export async function buildGuns(J, material) {
  const out = {};
  for (const k in J) {
    const g = { meta: J[k].meta, nodes: {} };
    for (const n in J[k].nodes) {
      const q = J[k].nodes[n], b = new T.BufferGeometry(), [p, nn, c, m, f] = await Promise.all([q.p, q.nn, q.c, q.m, q.f].map(inflate));
      b.setAttribute('position', new T.BufferAttribute(new Int16Array(p.buffer), 4, true)); b.setAttribute('normal', new T.BufferAttribute(new Int8Array(nn.buffer), 4, true));
      b.setAttribute('color', new T.BufferAttribute(c, 4, true)); b.setAttribute('mr', new T.BufferAttribute(m, 4, true)); b.setIndex(new T.BufferAttribute(q.w ? new Uint32Array(f.buffer) : new Uint16Array(f.buffer), 1));
      b.boundingSphere = new T.Sphere(new T.Vector3(0, 0, -.1), .8); g.nodes[n] = b;
    }
    g.make = mat => { const G = new T.Group(); for (const n in g.nodes) { const o = new T.Mesh(g.nodes[n], mat || material); o.name = n; G.add(o); G[n] = o; } return G; };
    out[k] = g;
  }
  return out;
}
