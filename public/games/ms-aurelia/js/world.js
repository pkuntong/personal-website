// MS Aurelia: meshes, reflections, glass, collision, line of sight and the walkable graph.
import * as T from './lib/three.module.min.js';
import { inflate } from './assets.js';
import { G, ENV, worldMaterial, dynMaterial, glassMaterial, skyMaterial, seaMaterial, AMB } from './lit.js';
export const IMP = { METAL: 0, WOOD: 1, PLASTER: 2, GLASS: 3, SOFT: 4, STONE: 5 };
const MATS = {
  teak: { t: 'teak', bump: 1.1, wet: 1, spec: .9 }, walnut: { t: 'walnut', bump: .6 }, parquet: { t: 'parquet', bump: .8 }, marbleC: { t: 'marbleC', bump: .5, rough: .9 }, marbleD: { t: 'marbleD', bump: .5, rough: .8 },
  carpetA: { t: 'carpetA', bump: .9, spec: .4 }, carpetB: { t: 'carpetB', bump: .9, spec: .4 }, pile: { t: 'pile', bump: .9, spec: .4 }, wallp: { t: 'wallp', bump: .5, spec: .6 }, damask: { t: 'damask', bump: .7, spec: .7 },
  paintW: { t: 'paintW', bump: .8 }, paintG: { t: 'paintG', bump: 1, wet: 1 }, ceil: { t: 'ceil', bump: .7, spec: .5 }, brush: { t: 'brush', metal: 1, bump: .5, grime: .5 }, brass: { t: 'brush', metal: 1, col: [1, .98, .9], rough: .85, bump: .3, grime: .6 }, steel: { t: 'brush', metal: 1, col: [.72, .74, .76], bump: .4 },
  plain: { t: 'plain', bump: .5 }, leather: { t: 'leather', bump: .9 }, weave: { t: 'weave', bump: .8, spec: .5, two: 0 }, leaf: { t: 'leaf', two: 1, rough: .92, bump: .2, spec: .45, grime: .15, alpha: 1 }, glassy: { t: 'plain', rough: .12, bump: 0, spec: 1.6, grime: 0 }, lacquer: { t: 'plain', rough: .14, bump: 0, spec: 1.3, grime: .3 }, atlas: { t: 'atlas', atlas: 1, rough: .75, grime: .4 },
  emisW: { t: 'plain', emis: [9, 5.6, 2.7] }, emisC: { t: 'plain', emis: [7.5, 8.8, 9.6] }, emisA: { t: 'atlas', emis: [1.5, 3.2, 1.9] },
};
export const TEXTURES = [...new Set(Object.values(MATS).map(m => m.t))];
// reflection probes: name, centre, box
const PROBES = [
  ['aft0', -31, 1.6, 2, -34, 0, -10, -28, 3.2, 10], ['aft1', -30, 5.2, 0, -34, 3.6, -10, -28, 6.4, 10], ['cab0', -14, 1.5, 3.9, -28, 0, 3.1, -11, 2.5, 4.7], ['cab1', -25, 5.1, 7.4, -28, 3.6, .9, -11, 6.2, 10],
  ['atr', 1, 2.6, 0, -11, 0, -10, 11, 8.6, 10], ['bar', 17, 1.6, 1, 11, 0, -10, 28, 3, 10], ['lib', 17.9, 5.2, .9, 11, 3.6, -10, 28, 6.5, 10], ['fwd0', 31, 1.6, -2, 28, 0, -10, 34, 3.2, 10], ['fwd1', 30, 5.2, 0, 28, 3.6, -10, 34, 6.4, 10],
  ['stb', -4, 1.9, 12.6, -60, 0, 10, 60, 30, 60], ['prt', 3, 1.9, -12.6, -60, 0, -60, 60, 30, -10], ['aftd', -38.5, 2.2, 3, -90, 0, -60, -34, 40, 60], ['fwdd', 38.5, 2.2, -3, 34, 0, -60, 90, 40, 60], ['out', 0, 26, 30, -400, -14, -400, 400, 300, 400],
];
const PI_ = Object.fromEntries(PROBES.map((p, i) => [p[0], i]));
const b2 = (a, o, n, C) => new C(a.buffer, a.byteOffset + o, n);
export class World {
  constructor() { this.scene = new T.Scene(); this.meshes = []; this.v = new T.Vector3(); }
  async build(J, tex, lms, renderer, q) {
    worldMaterial.msaa = q.msaa > 0; const s = this.scene, lo = { value: new T.Vector3(...J.lo) }, sz = { value: new T.Vector3(...J.sz) }, max = { value: J.maxl };
    this.J = J; this.bx = J.bx; this.zones = J.zones; this.pvs = {}; for (const k in J.pvs) this.pvs[k] = new Set([...J.pvs[k], 99]); this.maxl = J.maxl;
    this.probes = PROBES.map(p => { const e = ENV(); e.uEnvP.value.set(p[1], p[2], p[3]); e.uEnvA.value.set(p[4], p[5], p[6]); e.uEnvB.value.set(p[7], p[8], p[9]); e.uEnvL.value = Math.log2(q.cube); return e; });
    const blob = await inflate(J.blob), cache = {};
    const mat = (m, lm, pr) => { const k = m + lm + '_' + pr; if (cache[k]) return cache[k]; const d = MATS[m]; return cache[k] = worldMaterial({ ...d, map: tex[d.t + '_c'], nrm: tex[d.t + '_n'] || tex.plain_n, lm: lm ? lms[lm - 1] : null, env: this.probes[pr], lo, sz, max }); };
    for (const g of J.groups) {
      const b = new T.BufferGeometry(), P = b2(blob, g.p, g.n * 4, Uint16Array);
      b.setAttribute('position', new T.BufferAttribute(P, 4, true)); b.setAttribute('normal', new T.BufferAttribute(b2(blob, g.nn, g.n * 4, Int8Array), 4, true)); b.setAttribute('uvq', new T.BufferAttribute(b2(blob, g.uv, g.n * 2, Uint16Array), 2, true)); b.setAttribute('tint', new T.BufferAttribute(b2(blob, g.t, g.n * 4, Uint8Array), 4, true));
      b.setAttribute(g.lm ? 'lmq' : 'irr', new T.BufferAttribute(g.lm ? b2(blob, g.e, g.n * 2, Uint16Array) : b2(blob, g.e, g.n * 4, Uint8Array), g.lm ? 2 : 4, true)); b.setIndex(new T.BufferAttribute(b2(blob, g.f, g.i, g.w ? Uint32Array : Uint16Array), 1));
      const a = [1e9, 1e9, 1e9], c = [-1e9, -1e9, -1e9]; for (let i = 0; i < g.n; i++) for (let k = 0; k < 3; k++) { const v = P[i * 4 + k] / 65535 * J.sz[k] + J.lo[k]; if (v < a[k]) a[k] = v; if (v > c[k]) c[k] = v; }
      const ce = new T.Vector3((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2); b.boundingSphere = new T.Sphere(ce, ce.distanceTo(new T.Vector3(...c)));
      const o = new T.Mesh(b, mat(g.m, g.lm, this.cellProbe(g.c))); o.matrixAutoUpdate = false; o.userData.cell = g.c; o.renderOrder = g.m === 'leaf' ? 1 : 0; s.add(o); this.meshes.push(o);
    }
    this.sky = new T.Mesh(new T.SphereGeometry(900, 32, 20), skyMaterial()); this.sky.frustumCulled = false; this.sky.renderOrder = 5; s.add(this.sky);
    const sg = new T.PlaneGeometry(3000, 3000, 1, 1); sg.rotateX(-Math.PI / 2); this.sea = new T.Mesh(sg, seaMaterial()); this.sea.position.y = -12; this.sea.renderOrder = 4; s.add(this.sea);
    this.glassInit(); this.collInit();
    // ambient-cube grid
    const p = J.probe; this.pr = p; this.prc = await inflate(p.c);
    // chandelier
    this.chand = new T.Group(); this.chand.position.set(...J.chp); this.chAmb = AMB(); const gold = dynMaterial({ base: [1, .74, .36], rough: .22, metal: 1, env: this.probes[PI_.atr], amb: this.chAmb }), cry = dynMaterial({ base: [.9, .93, .95], rough: .04, spec: 2.2, env: this.probes[PI_.atr], amb: this.chAmb, em: [.05, .045, .035] }), bulb = dynMaterial({ base: [0, 0, 0], em: [9, 5.6, 2.7], env: this.probes[PI_.atr], amb: this.chAmb }), dark = dynMaterial({ base: [.5, .5, .46], env: this.probes[PI_.atr], amb: this.chAmb });
    for (const g of J.ch) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.BufferAttribute(new Float32Array((await inflate(g.p)).buffer), 3)); b.setAttribute('normal', new T.BufferAttribute(new Float32Array((await inflate(g.nn)).buffer), 3)); b.setIndex(new T.BufferAttribute(new Uint16Array((await inflate(g.f)).buffer), 1)); this.chand.add(new T.Mesh(b, { brass: gold, crystal: cry, emisW: bulb, plain: dark }[g.m])); }
    s.add(this.chand); this.ambient(this.v.set(1, 5.4, 0), this.chAmb.uAmb.value);
    this.capture(renderer, q);
  }
  cellProbe(c) { if (c === 99) return PI_.out; const x = c / 6 | 0, z = (c % 6) >> 1, d = c & 1; if (x === 0) return PI_.aftd; if (x === 6) return PI_.fwdd; if (z) return z === 1 ? PI_.stb : PI_.prt; return PI_[[['aft0', 'aft1'], ['cab0', 'cab1'], ['atr', 'atr'], ['bar', 'lib'], ['fwd0', 'fwd1']][x - 1][d]]; }
  cell(p) { const b = this.bx; let x = 0; while (x < 6 && p.x > b[x]) x++; let z = Math.abs(p.z) < 10 ? 0 : p.z > 0 ? 1 : 2; if (x === 0 || x === 6) z = 0; const d = p.y < 3.35 || z ? 0 : 1; return x * 6 + z * 2 + d; }
  env(p) { return this.probes[this.cellProbe(this.cell(p))]; }
  cull(cam) { const set = this.pvs[this.cell(cam)]; for (const m of this.meshes) m.visible = !set || set.has(m.userData.cell); this.chand.visible = !set || set.has(18) || set.has(19); }
  zone(p) { for (const z of this.zones) if (p.x >= z[1] && p.x <= z[2] && p.y >= z[3] && p.y <= z[4] && p.z >= z[5] && p.z <= z[6]) return z[0]; return 'Open deck'; }
  capture(r, q) {   // each room is photographed once so floors, brass and lenses reflect the real ship
    G.uSpec.value = 0; const was = r.getRenderTarget();
    PROBES.forEach((p, i) => { const rt = new T.WebGLCubeRenderTarget(q.cube, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); const cc = new T.CubeCamera(.05, 1500, rt); cc.position.set(p[1], p[2], p[3]); const set = p[0] === 'out' ? null : this.pvs[this.cell(cc.position)]; for (const m of this.meshes) m.visible = !set || set.has(m.userData.cell); for (const g of this.panes) g.visible = false; cc.update(r, this.scene); this.probes[i].uEnv.value = rt.texture; });
    for (const m of this.meshes) m.visible = true; for (const g of this.panes) g.visible = true; G.uSpec.value = 1; r.setRenderTarget(was);
  }
  ambient(p, out) {   // six-axis irradiance at a point, trilinear
    const g = this.pr, c = this.prc, hi = p.y > 3.45 ? 2 : 0; let fx = (p.x - g.x0) / g.d, fz = (p.z - g.z0) / g.d, fy = (p.y - g.y[hi]) / (g.y[hi + 1] - g.y[hi]); fx = Math.min(Math.max(fx, 0), g.nx - 1.001); fz = Math.min(Math.max(fz, 0), g.nz - 1.001); fy = Math.min(Math.max(fy, 0), 1);
    const x = fx | 0, z = fz | 0; fx -= x; fz -= z;
    for (let a = 0; a < 6; a++) { let r = 0, gg = 0, b = 0; for (let k = 0; k < 8; k++) { const i = k & 1, j = k >> 1 & 1, l = k >> 2, w = (i ? fx : 1 - fx) * (j ? fz : 1 - fz) * (l ? fy : 1 - fy); if (w < .001) continue; const o = (((hi + l) * g.nz + z + j) * g.nx + x + i) * 18 + a * 3; r += w * c[o]; gg += w * c[o + 1]; b += w * c[o + 2]; } out[a].set((r / 255) ** 3 * this.maxl, (gg / 255) ** 3 * this.maxl, (b / 255) ** 3 * this.maxl); }
    return out;
  }
  // ------------------------------------------------------------ glass
  glassInit() {
    const by = {}; this.glass = this.J.glass.map((g, i) => { const o = { i, x: g[0], y: g[1], z: g[2], w: g[3], h: g[4], ax: g[5], kind: g[6], hp: g[6] ? 2 : 3, gone: false }; const p = new T.Vector3(o.x, o.y, o.z); if (o.ax && Math.abs(Math.abs(o.z) - 10) < .3) p.z *= .97; if (!o.ax && Math.abs(Math.abs(o.x) - 34) < .3) p.x *= .99; const k = this.cellProbe(this.cell(p)); (by[k] = by[k] || []).push(o); return o; });
    this.panes = []; const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
    for (const k in by) { const l = by[k], g = new T.PlaneGeometry(1, 1), m = new T.InstancedMesh(g, glassMaterial(this.probes[k]), l.length), a = new T.InstancedBufferAttribute(new Float32Array(l.length), 1); g.setAttribute('gone', a); l.forEach((o, i) => { Q.setFromAxisAngle(Y, o.ax ? 0 : Math.PI / 2); M.compose(P.set(o.x, o.y, o.z), Q, S.set(o.w, o.h, 1)); m.setMatrixAt(i, M); o.mesh = m; o.k = i; }); m.frustumCulled = false; m.renderOrder = 10; this.scene.add(m); this.panes.push(m); }
  }
  breakGlass(i) { const o = this.glass[i]; if (!o || o.gone) return false; o.gone = true; const a = o.mesh.geometry.getAttribute('gone'); a.array[o.k] = 1; a.needsUpdate = true; return true; }
  restoreGlass() { for (const o of this.glass) { o.gone = false; o.hp = o.kind ? 2 : 3; const a = o.mesh.geometry.getAttribute('gone'); a.array[o.k] = 0; a.needsUpdate = true; } }
  // ------------------------------------------------------------ collision
  collInit() {
    const C = this.C = this.J.cols.map(c => ({ x: c[0], y: c[1], z: c[2], hx: c[3], hy: c[4], hz: c[5], c: Math.cos(c[6]), s: Math.sin(c[6]), yaw: c[6], m: c[7], f: c[8], g: -1, q: 0 }));
    for (const b of C) if (b.m === 3) { let bd = .5, bi = -1; for (const g of this.glass) { const d = Math.abs(g.x - b.x) + Math.abs(g.y - b.y) + Math.abs(g.z - b.z); if (d < bd) { bd = d; bi = g.i; } } b.g = bi; if (bi < 0) b.f = 0; else b.f = 3; }
    this.gx0 = -46; this.gz0 = -18; this.gs = 2; this.gw = 48; this.gh = 18; this.grid = Array.from({ length: this.gw * this.gh }, () => []); this.stamp = 0;
    for (const b of C) { const ex = Math.abs(b.hx * b.c) + Math.abs(b.hz * b.s), ez = Math.abs(b.hx * b.s) + Math.abs(b.hz * b.c); const a = this.ci(b.x - ex - .02, b.z - ez - .02), c = this.ci(b.x + ex + .02, b.z + ez + .02); for (let j = a[1]; j <= c[1]; j++) for (let i = a[0]; i <= c[0]; i++) this.grid[j * this.gw + i].push(b); }
  }
  ci(x, z) { return [Math.min(Math.max((x - this.gx0) / this.gs | 0, 0), this.gw - 1), Math.min(Math.max((z - this.gz0) / this.gs | 0, 0), this.gh - 1)]; }
  solid(b) { return b.m === 3 ? !this.glass[b.g]?.gone && b.g >= 0 : (b.f & 6) !== 0; }
  /** first surface a bullet meets; returns {t,nx,ny,nz,b} or null. skipGlass lets sight pass through windows */
  ray(ox, oy, oz, dx, dy, dz, max, skipGlass) {
    let x = ox, z = oz, best = max, hit = null; const st = ++this.stamp, gs = this.gs, sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1; let i = Math.floor((ox - this.gx0) / gs), j = Math.floor((oz - this.gz0) / gs);
    const ix = Math.abs(dx) < 1e-9 ? 1e9 : 1 / dx, iz = Math.abs(dz) < 1e-9 ? 1e9 : 1 / dz; let tx = ((i + (sx > 0 ? 1 : 0)) * gs + this.gx0 - ox) * ix, tz = ((j + (sz > 0 ? 1 : 0)) * gs + this.gz0 - oz) * iz; const ax = Math.abs(gs * ix), az = Math.abs(gs * iz); if (ix === 1e9) tx = 1e9; if (iz === 1e9) tz = 1e9; let t = 0;
    for (let n = 0; n < 80 && t < best; n++) {
      if (i >= 0 && j >= 0 && i < this.gw && j < this.gh) for (const b of this.grid[j * this.gw + i]) {
        if (b.q === st) continue; b.q = st; if (!(b.f & 1)) continue; if (b.m === 3 && (skipGlass || this.glass[b.g].gone)) continue;
        let px = ox - b.x, pz = oz - b.z, py = oy - b.y, qx = dx, qz = dz; if (b.yaw) { const a = px * b.c - pz * b.s; pz = px * b.s + pz * b.c; px = a; qx = dx * b.c - dz * b.s; qz = dx * b.s + dz * b.c; }
        let t0 = -1e9, t1 = 1e9, na = 0, ns = 1;
        for (let k = 0; k < 3; k++) { const p = k === 0 ? px : k === 1 ? py : pz, q = k === 0 ? qx : k === 1 ? dy : qz, h = k === 0 ? b.hx : k === 1 ? b.hy : b.hz; if (Math.abs(q) < 1e-9) { if (Math.abs(p) > h) { t0 = 1e9; break; } continue; } let a = (-h - p) / q, c = (h - p) / q, sg = -1; if (a > c) { const w = a; a = c; c = w; sg = 1; } if (a > t0) { t0 = a; na = k; ns = sg; } if (c < t1) t1 = c; }
        if (t0 > t1 || t1 < 0 || t0 >= best || t0 < 0) continue; best = t0; const nx = na === 0 ? ns : 0, nz = na === 2 ? ns : 0; hit = { t: t0, nx: nx * b.c + nz * b.s, ny: na === 1 ? ns : 0, nz: -nx * b.s + nz * b.c, b };
      }
      if (tx < tz) { t = tx; tx += ax; i += sx; } else { t = tz; tz += az; j += sz; }
    }
    return hit;
  }
  sees(a, b) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz); return l < .01 || !this.ray(a.x, a.y, a.z, dx / l, dy / l, dz / l, l - .05, true); }
  /** highest floor under a body of radius r, not above y+step */
  ground(x, y, z, r, step = .37) {
    let g = -20, m = 0; const c = this.ci(x, z); for (const b of this.grid[c[1] * this.gw + c[0]]) { const t = b.y + b.hy; if (t <= g || t > y + step || (b.f & 4) || !this.solid(b)) continue; let px = x - b.x, pz = z - b.z; if (b.yaw) { const a = px * b.c - pz * b.s; pz = px * b.s + pz * b.c; px = a; } if (Math.abs(px) < b.hx + r && Math.abs(pz) < b.hz + r) { g = t; m = b.m; } } this.gm = m; return g;
  }
  ceiling(x, y, z, r) { let g = 99; const c = this.ci(x, z); for (const b of this.grid[c[1] * this.gw + c[0]]) { const t = b.y - b.hy; if (t >= g || t < y || !this.solid(b)) continue; if (Math.abs(x - b.x) < b.hx + r && Math.abs(z - b.z) < b.hz + r) g = t; } return g; }
  /** push a standing cylinder out of walls; p is the feet */
  push(p, r, h, step = .37) {
    let hit = false; for (let it = 0; it < 3; it++) { let moved = false; const a = this.ci(p.x - r, p.z - r), c = this.ci(p.x + r, p.z + r); const st = ++this.stamp;
      for (let j = a[1]; j <= c[1]; j++) for (let i = a[0]; i <= c[0]; i++) for (const b of this.grid[j * this.gw + i]) {
        if (b.q === st) continue; b.q = st; if (b.y + b.hy <= p.y + step || b.y - b.hy >= p.y + h || !this.solid(b)) continue;
        let px = p.x - b.x, pz = p.z - b.z; if (b.yaw) { const q = px * b.c - pz * b.s; pz = px * b.s + pz * b.c; px = q; }
        const qx = Math.min(Math.max(px, -b.hx), b.hx), qz = Math.min(Math.max(pz, -b.hz), b.hz); let dx = px - qx, dz = pz - qz; const d2 = dx * dx + dz * dz; if (d2 >= r * r) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; dx *= k; dz *= k; } else { const ex = b.hx - Math.abs(px), ez = b.hz - Math.abs(pz); if (ex < ez) { dx = (ex + r) * Math.sign(px || 1); dz = 0; } else { dz = (ez + r) * Math.sign(pz || 1); dx = 0; } }
        p.x += dx * b.c + dz * b.s; p.z += -dx * b.s + dz * b.c; moved = hit = true;
      } if (!moved) break; } return hit;
  }
  // ------------------------------------------------------------ walkable graph
  navInit(spawn) {
    const S = .5, x0 = -41, z0 = -14.5, nx = 165, nz = 59, col = new Map(), N = [], p = { x: 0, y: 0, z: 0 };
    const free = (x, y, z, r) => { const a = this.ci(x - r, z - r), c = this.ci(x + r, z + r); for (let j = a[1]; j <= c[1]; j++) for (let i = a[0]; i <= c[0]; i++) for (const b of this.grid[j * this.gw + i]) { if (b.y + b.hy <= y + .37 || b.y - b.hy >= y + 1.72 || !(b.m === 3 || b.f & 6)) continue; let px = x - b.x, pz = z - b.z; if (b.yaw) { const q = px * b.c - pz * b.s; pz = px * b.s + pz * b.c; px = q; } const dx = px - Math.min(Math.max(px, -b.hx), b.hx), dz = pz - Math.min(Math.max(pz, -b.hz), b.hz); if (dx * dx + dz * dz < r * r) return false; } return true; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * S, z = z0 + j * S, c = this.ci(x, z), hs = new Set(); for (const b of this.grid[c[1] * this.gw + c[0]]) { if (b.f & 4 || b.m === 3 || !(b.f & 2)) continue; const px0 = x - b.x, pz0 = z - b.z, px = px0 * b.c - pz0 * b.s, pz = px0 * b.s + pz0 * b.c; if (Math.abs(px) <= b.hx && Math.abs(pz) <= b.hz) { const t = b.y + b.hy; if (t > -.5 && t < 5) hs.add(Math.round(t * 100) / 100); } } const l = []; for (const y of hs) if (free(x, y, z, .27)) { const n = { i: N.length, x, y, z, e: [], k: free(x, y, z, .62) ? 1 : 1.9, comp: 0, g: 0, f: 0, st: 0, from: null, inQ: false }; N.push(n); l.push(n); } if (l.length) col.set(j * nx + i, l); }
    for (const [k, l] of col) { const i = k % nx, j = k / nx | 0; for (const n of l) for (const [dx, dz] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { const m = col.get((j + dz) * nx + i + dx); if (!m || i + dx < 0 || i + dx >= nx) continue; for (const q of m) if (Math.abs(q.y - n.y) <= (dx && dz ? .30 : .38)) { if (!free((n.x + q.x) / 2, Math.max(n.y, q.y), (n.z + q.z) / 2, .25)) continue; const d = Math.hypot(dx, dz) * S * (1 + Math.abs(q.y - n.y)); n.e.push([q, d]); q.e.push([n, d]); } } }
    const near = this.nearest0 = (q, f) => { let b = null, bd = 1e9; for (const n of N) { if (f && !f(n)) continue; const d = (n.x - q.x) ** 2 + (n.z - q.z) ** 2 + ((n.y - q.y) * 3) ** 2; if (d < bd) { bd = d; b = n; } } return b; };
    const s0 = near(spawn), Q = [s0]; s0.comp = 1; while (Q.length) { const n = Q.pop(); for (const [m] of n.e) if (!m.comp) { m.comp = 1; Q.push(m); } } this.N = N.filter(n => n.comp); this.cols2 = new Map(); for (const n of this.N) { const k = Math.round((n.z - z0) / S) * nx + Math.round((n.x - x0) / S); (this.cols2.get(k) || this.cols2.set(k, []).get(k)).push(n); } this.nav = { S, x0, z0, nx }; this.navst = 0; return this.N.length;
  }
  node(p) { const n = this.nav, i = Math.round((p.x - n.x0) / n.S), j = Math.round((p.z - n.z0) / n.S); let b = null, bd = 1e9; for (let r = 0; r < 5 && !b; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const l = this.cols2.get((j + dj) * n.nx + i + di); if (l) for (const q of l) { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2 + ((q.y - p.y) * 2.5) ** 2; if (d < bd) { bd = d; b = q; } } } return b; }
  /** routes are worked out a little each frame, so no bot's change of plan can stall the picture */
  ask(key, a, b, risk, cb) { const Q = this.pq = this.pq || []; const i = Q.findIndex(q => q.key === key); const j = { key, a: { x: a.x, y: a.y, z: a.z }, b, risk, cb }; if (i > 0 || (i === 0 && !this.pg)) Q[i] = j; else Q.push(j); }
  pump(ms = .8) { const Q = this.pq; if (!Q || !Q.length) return; const t = performance.now(); do { if (!this.pg) { const q = Q[0]; this.pg = this.path(q.a, q.b, q.risk); } const r = this.pg.next(); if (r.done) { const q = Q.shift(); this.pg = null; q.cb(r.value); } } while (Q.length && performance.now() - t < ms); }
  *path(a, b, risk) {   // A*, with an optional extra cost per node
    const s = this.node(a), e = this.node(b); if (!s || !e) return null; const st = ++this.navst, H = [], h = n => Math.hypot(n.x - e.x, n.z - e.z) + Math.abs(n.y - e.y) * 1.6; const up = i => { const v = H[i]; while (i) { const p = i - 1 >> 1; if (H[p].f <= v.f) break; H[i] = H[p]; i = p; } H[i] = v; }, dn = i => { const v = H[i], n = H.length; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && H[c + 1].f < H[c].f) c++; if (H[c].f >= v.f) break; H[i] = H[c]; i = c; } H[i] = v; };
    s.st = st; s.g = 0; s.f = h(s); s.from = null; s.done = 0; H.push(s); let it = 0;
    while (H.length && it++ < 9000) { if (it % 40 === 0) yield; const n = H[0], l = H.pop(); if (H.length) { H[0] = l; dn(0); } if (n === e) { const o = []; for (let q = n; q; q = q.from) o.push(q); o.reverse(); yield; return yield* this.smooth(o); } if (n.done === st) continue; n.done = st; for (const [m, d] of n.e) { if (m.done === st) continue; const g = n.g + d * m.k * (risk ? risk(m) : 1); if (m.st !== st || g < m.g) { m.st = st; m.g = g; m.f = g + h(m); m.from = n; H.push(m); up(H.length - 1); } } } return null;
  }
  *smooth(o) { const r = [o[0]]; let i = 0; while (i < o.length - 1) { let j = Math.min(i + 14, o.length - 1); for (; j > i + 1; j--) if (Math.abs(o[j].y - o[i].y) < .05 && this.walkLine(o[i], o[j])) break; r.push(o[j]); i = j; yield; } return r; }
  walkLine(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / .3); for (let k = 1; k < n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n, q = this.cols2.get(Math.round((z - this.nav.z0) / this.nav.S) * this.nav.nx + Math.round((x - this.nav.x0) / this.nav.S)); if (!q || !q.some(m => Math.abs(m.y - a.y) < .05 && m.k < 1.5)) return false; } return true; }
}
