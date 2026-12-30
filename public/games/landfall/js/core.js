// Shared state, constants, random and ground helpers.
import * as THREE from 'three';
export const Q = new URLSearchParams(location.search);
export const isTouch = matchMedia('(pointer:coarse)').matches;
export const MOB = isTouch && Math.min(screen.width, screen.height) < 900;
export const SUN = new THREE.Vector3(0.24, 0.27, -1).normalize();
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const G = { time: 0, dt: 0, shake: 0, vw: innerWidth, vh: innerHeight, pw: innerWidth, turn: false, craters: [], obst: [], covers: [], fires: [], cross: [], flash: 0 };

// Ground height: the same function that shaped the avenue in Blender (y there is -z here).
const rn = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (rn(i, j) * (1 - u) + rn(i + 1, j) * u) * (1 - v) + (rn(i, j + 1) * (1 - u) + rn(i + 1, j + 1) * u) * v; };
const fb = (x, y) => vn(x, y) * .5 + vn(x * 2.1 + 3, y * 2.1) * .3 + vn(x * 4.3, y * 4.3 + 9) * .2;
export const inCross = z => { for (const c of G.cross) if (Math.abs(-z - c) < 8) return true; return false; };
export function groundY(x, zz) {
  const y = -zz; let z = 0;
  if (Math.abs(x) > 13.5 && Math.abs(x) < 20 && !inCross(zz)) z = .16;
  for (const [cx, cy, r, d] of G.craters) {
    const dx = x - cx, dy = y - cy; if (dx * dx + dy * dy > r * r * 4) continue;
    const q = Math.hypot(dx, dy) / r * (1 + .22 * (fb(x * .9, y * .9) - .5) * 2);
    if (q < 1.7) z = q < 1 ? z * q - d * Math.pow(1 - q * q, 1.2) + .22 * d * q ** 4 : z + .22 * d * Math.max(0, 1 - (q - 1) / .7) ** 2;
  }
  return z + .03 * (fb(x * .7, y * .7) - .5);
}
// Local coordinates of (x,z) in an obstacle's frame; returns signed distance and push direction.
export function obstDist(o, x, z, out) {
  const dx = x - o.x, dz = z - o.z;
  if (o.t === 'c') { const d = Math.hypot(dx, dz) || 1e-4; out.nx = dx / d; out.nz = dz / d; return d - o.r; }
  const lx = dx * o.ca - dz * o.sa, lz = dx * o.sa + dz * o.ca, ax = Math.abs(lx) - o.hx, az = Math.abs(lz) - o.hy;
  let nx, nz, d;
  if (ax > 0 && az > 0) { d = Math.hypot(ax, az); nx = ax / d * Math.sign(lx); nz = az / d * Math.sign(lz); }
  else if (ax > az) { d = ax; nx = Math.sign(lx) || 1; nz = 0; } else { d = az; nx = 0; nz = Math.sign(lz) || 1; }
  out.nx = nx * o.ca + nz * o.sa; out.nz = -nx * o.sa + nz * o.ca; return d;
}
const _o = { nx: 0, nz: 0 };
export function collide(p, r, vault = 0) { // push p out of tall obstacles; returns vault height for low ones
  let up = 0;
  for (const o of G.obst) {
    if (Math.abs(p.x - o.x) > o.R + r || Math.abs(p.z - o.z) > o.R + r) continue;
    const d = obstDist(o, p.x, p.z, _o); if (d > r) continue;
    if (vault && o.h < vault) { up = Math.max(up, o.h * sstep(r, -.1, d)); continue; }
    p.x += _o.nx * (r - d); p.z += _o.nz * (r - d);
  }
  const lim = inCross(p.z) ? 60 : 19.2 - r; p.x = clamp(p.x, -lim, lim); return up;
}
const _p = new THREE.Vector3();
export function rayWorld(o, d, max = 260) { // march against ground, cover, walls
  const list = G.obst.filter(b => { const t = clamp((b.x - o.x) * d.x + (b.z - o.z) * d.z, 0, max); return Math.hypot(o.x + d.x * t - b.x, o.z + d.z * t - b.z) < b.R + 2 && o.y + d.y * t < b.h + 6; });
  let st = .35;
  for (let t = .2; t < max; t += st) {
    st = t < 40 ? .35 : .8; _p.copy(o).addScaledVector(d, t);
    if (_p.y < 12 && _p.y < groundY(_p.x, _p.z)) return { t, p: _p.clone(), k: 'ground' };
    if (Math.abs(_p.x) > 20 && !inCross(_p.z) && _p.y < 40) return { t, p: _p.clone(), k: 'wall' };
    for (const b of list) if (_p.y < b.h + groundY(b.x, b.z) && obstDist(b, _p.x, _p.z, _o) < 0) return { t, p: _p.clone(), k: b.t === 'c' ? 'rubble' : 'cover' };
  }
  return null;
}
