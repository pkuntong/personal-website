// The city: great arches over the ridge, and a lattice of beams and flared piers below. Facades, roofs and districts are 3D models rendered in Blender.
import * as THREE from 'three';
import { rng, sm, mix, clamp } from './util.js';
const EX = .0009, EY = .0007;
class B { // triangle bag: atlas uvs (4 x 6 tiles of 16 m) and vertex shading
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  quad(a, b, c, d, nn, tile, u0, v0, u1, v1, s0, s1, t) {
    const X = (tile % 4) / 4 + EX, Y = (tile >> 2) / 6 + EY, KX = .25 - 2 * EX, KY = 1 / 6 - 2 * EY, U = u => X + u * KX, V = v => Y + (1 - v) * KY, vs = [[a, U(u0), V(v0), s0], [b, U(u1), V(v0), s0], [c, U(u1), V(v1), s1], [d, U(u0), V(v1), s1]];
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2], f = (uy * wz - uz * wy) * nn[0] + (uz * wx - ux * wz) * nn[1] + (ux * wy - uy * wx) * nn[2] >= 0;
    const flat = d[0] === c[0] && d[1] === c[1] && d[2] === c[2]; for (const i of flat ? (f ? [0, 1, 2] : [0, 2, 1]) : f ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { const q = vs[i], w = q[0]; this.p.push(w[0], w[1], w[2]); this.n.push(nn[0], nn[1], nn[2]); this.u.push(q[1], q[2]); this.c.push(q[3] * t[0], q[3] * t[1], q[3] * t[2]); }
  }
  geo() {
    const g = new THREE.BufferGeometry(), N = this.p.length / 3, C = new Uint8Array(N * 3), U = new Uint16Array(N * 2), M = new Int8Array(N * 3); for (let i = 0; i < C.length; i++) { C[i] = clamp(this.c[i] * 150, 0, 255); M[i] = clamp(this.n[i] * 127, -127, 127); } for (let i = 0; i < U.length; i++) U[i] = this.u[i] * 65535;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(M, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); g.computeBoundingSphere(); this.p = this.n = this.u = this.c = null; return g;
  }
}
// a frame turns street coordinates (u along, v up from the pavement, n out towards the viewer) into space
const flat = (o, U, V, N) => ({ p: (u, v, n) => [o[0] + U[0] * u + V[0] * v + N[0] * n, o[1] + U[1] * u + V[1] * v + N[1] * n, o[2] + U[2] * u + V[2] * v + N[2] * n], d: (a, b, c) => [U[0] * a + V[0] * b + N[0] * c, U[1] * a + V[1] * b + N[1] * c, U[2] * a + V[2] * b + N[2] * c] });
let X = null, DR = rng(1); // the bag for close-up detail, and its own dice
const W1 = [1, 1, 1], ROOF = [12, 12, 13, 13, 15, 12];
const tint = R => { const q = R(), b = .74 + R() * .5, w = (R() - .5) * .14; return q < .07 ? [b * 1.25, b * .66, b * .5] : q < .13 ? [b * .72, b * .86, b * 1.05] : q < .2 ? [b * .55, b * .55, b * .56] : [b * (1 + w), b, b * (1 - w)]; };
// one building: front, sides, roof. roof 0 none, 1 gable along the street, 2 slope leaning back against the row above, 3 flat with a parapet
function block(b, f, u0, u1, v0, h, n0, n1, ti, t, R, o = {}) {
  const w = u1 - u0, m = (u0 + u1) / 2, z = (n0 + n1) / 2, uo = w < 16 ? Math.floor(R() * Math.max(1, (16 - w) / 2 + 1)) / 8 : 0, uw = Math.min(1, w / 16), fl = o.k || 16, vh = Math.min(1, h / fl), P = f.p, F = f.d(0, 0, 1, m), Bk = f.d(0, 0, -1, m), L = f.d(-1, 0, 0, u0), Rr = f.d(1, 0, 0, u1), s = o.s ?? .42, dd = Math.min(1, (n1 - n0) / 16), v1 = v0 + h;
  b.quad(P(u0, v0, n1), P(u1, v0, n1), P(u1, v1, n1), P(u0, v1, n1), F, ti, uo, 0, uo + uw, vh, s, 1, t); if (o.back) b.quad(P(u0, v0, n0), P(u1, v0, n0), P(u1, v1, n0), P(u0, v1, n0), Bk, ti, uo, 0, uo + uw, vh, s, 1, t);
  if (!o.noside) { b.quad(P(u0, v0, n0), P(u0, v0, n1), P(u0, v1, n1), P(u0, v1, n0), L, ti, 0, 0, dd, vh, s * .8, .85, t); b.quad(P(u1, v0, n0), P(u1, v0, n1), P(u1, v1, n1), P(u1, v1, n0), Rr, ti, 0, 0, dd, vh, s * .8, .85, t); }
  const rq = ROOF[R() * 6 | 0], rt = o.rt ?? rq, e = .45, rb = (o.rb || 1) * (.8 + R() * .3), rc = o.rc ? o.rc.map(x => x * rb) : [rb * 1.05, rb, rb * .96], ru = R() * (1 - uw);
  if (o.roof === 1) { const r = (n1 - n0) * (.3 + R() * .22), c = Math.hypot(r, (n1 - n0) / 2), a = (n1 - n0) / 2 / c, q = r / c, sl = Math.min(.9, c / 16); b.quad(P(u0, v1 - .2, n1 + e), P(u1, v1 - .2, n1 + e), P(u1, v1 + r, z), P(u0, v1 + r, z), f.d(0, a, q, m), rt, ru, .06, ru + uw, .06 + sl, .9, 1.1, rc); b.quad(P(u0, v1 - .2, n0 - e), P(u1, v1 - .2, n0 - e), P(u1, v1 + r, z), P(u0, v1 + r, z), f.d(0, a, -q, m), rt, ru, .06, ru + uw, .06 + sl, .9, 1.1, rc);
    b.quad(P(u0, v1, n0), P(u0, v1, n1), P(u0, v1 + r, z), P(u0, v1 + r, z), L, 8, 0, .4, dd, .7, .9, 1, t); b.quad(P(u1, v1, n0), P(u1, v1, n1), P(u1, v1 + r, z), P(u1, v1 + r, z), Rr, 8, 0, .4, dd, .7, .9, 1, t); if (X && DR() < .75) chim(X, f, u0 + 1 + DR() * Math.max(.5, w - 3), v1 + r - 1.2, z, DR); if (X && w > 6 && DR() < .8) dorm(X, f, u0, w, v1, n1, r / ((n1 - n0) / 2), DR, t); return v1 + r; }
  if (o.roof === 2) { const r = 1.6 + R() * 1.8, g = 3.2; b.quad(P(u0 - .2, v1 - .2, n1 + e), P(u1 + .2, v1 - .2, n1 + e), P(u1 + .2, v1 + r, n1 - g), P(u0 - .2, v1 + r, n1 - g), f.d(0, .8, .6, m), rt, ru, .06, ru + uw, .3, .9, 1.05, rc); if (X && DR() < .5) chim(X, f, u0 + 1 + DR() * Math.max(.5, w - 3), v1, n1 - 1.6, DR); return v1 + r; }
  if (o.roof === 3) { b.quad(P(u0, v1, n1), P(u1, v1, n1), P(u1, v1, n0), P(u0, v1, n0), f.d(0, 1, 0, m), 15, ru, 0, ru + uw, dd, 1, 1, W1); return v1; } return v1;
}
// two or three little windows set into a roof slope
function dorm(b, f, u0, w, v, n, k, R, t) { const m = Math.max(1, Math.floor(w / 4)); for (let i = 0; i < m; i++) { const u = u0 + (i + .5) * w / m, a = .75, d = 1.1, y = v + d * k, h = 1.7, e = Math.min(d + h / k, 6), P = f.p; b.quad(P(u - a, y - .1, n - d), P(u + a, y - .1, n - d), P(u + a, y + h, n - d), P(u - a, y + h, n - d), f.d(0, 0, 1, u), 0, .02, .22, .115, .40, 1.1, 1.2, [1.2, 1.18, 1.1]); b.quad(P(u - a - .2, y + h - .1, n - d + .3), P(u + a + .2, y + h - .1, n - d + .3), P(u + a + .2, y + h + .35, n - e), P(u - a - .2, y + h + .35, n - e), f.d(0, 1, .2, u), 13, .1, .1, .2, .2, 1, 1, W1); for (const s of [-1, 1]) b.quad(P(u + s * a, y - .1, n - d), P(u + s * a, y + h, n - d), P(u + s * a, y + h, n - e), P(u + s * a, y + h, n - e), f.d(s, 0, 0, u), 6, 0, .9, .1, .98, .8, .8, t); } }
function chim(b, f, u, v, n, R) { const w = .5, h = 3 + R() * 1.6, t = [.9, .62, .5]; for (const [a, c, q, r] of [[u - w, u + w, n + w, 1], [u - w, u + w, n - w, -1]]) b.quad(f.p(a, v, q), f.p(c, v, q), f.p(c, v + h, q), f.p(a, v + h, q), f.d(0, 0, r, u), 6, 0, .9, .1, .98, .8, 1, t); for (const s of [-1, 1]) b.quad(f.p(u + s * w, v, n - w), f.p(u + s * w, v, n + w), f.p(u + s * w, v + h, n + w), f.p(u + s * w, v + h, n - w), f.d(s, 0, 0, u), 6, 0, .9, .1, .98, .7, .9, t); }
// a tower: square shaft, cornice, then a steep spire (or a copper dome) with a needle on top
function tower(b, f, u, v, n, w, h, sp, ti, R, o = {}) {
  const k = w / 2, t = o.t || [1.12, 1.08, 1], c = [[-1, 1], [1, 1], [1, -1], [-1, -1]], P = f.p, sid = 6; let r = k, y = v;
  const ring = (y0, y1, a, e, tl, vv0, vv1, s0, s1, b2 = b) => { for (let i = 0; i < 4; i++) { const A = c[i], C = c[(i + 1) % 4], nn = f.d((A[0] + C[0]) / 2, 0, (A[1] + C[1]) / 2, u); b2.quad(P(u + A[0] * a, y0, n + A[1] * a), P(u + C[0] * a, y0, n + C[1] * a), P(u + C[0] * e, y1, n + C[1] * e), P(u + A[0] * e, y1, n + A[1] * e), nn, tl, 0, vv0, Math.min(1, w / 16), vv1, s0, s1, t); } };
  for (let q = 0; q < h; q += 16) { const H = Math.min(16, h - q); ring(v + q, v + q + H, k, k, ti, 0, H / 16, q ? .9 : .45, 1); } y = v + h; if (X) { ring(y - .3, y + .8, k * 1.16, k * 1.16, 19, .2, .24, 1, 1, X); ring(y + .8, y + 1.3, k * 1.16, k * .9, 15, .1, .2, 1, 1, X); ring(v + h * .5, v + h * .5 + .6, k * 1.1, k * 1.1, 19, .2, .24, 1, 1, X); } r = k * .97;
  if (o.dome) { const sg = 10, rg = 4, X = (a, q) => P(u + Math.cos(a) * r * 1.04 * Math.cos(q), y + Math.sin(q) * r * 1.25, n + Math.sin(a) * r * 1.04 * Math.cos(q)); for (let j = 0; j < rg; j++) for (let i = 0; i < sg; i++) { const a = i / sg * 6.2832, a2 = (i + 1) / sg * 6.2832, q = j / rg * 1.5, q2 = (j + 1) / rg * 1.5, am = (a + a2) / 2, qm = (q + q2) / 2; b.quad(X(a, q), X(a2, q), X(a2, q2), X(a, q2), f.d(Math.cos(am) * Math.cos(qm), Math.sin(qm), Math.sin(am) * Math.cos(qm), u), 20, i / sg, j / rg, (i + 1) / sg, (j + 1) / rg, 1, 1.15, o.dome); } y += r * 1.22; r *= .2; sp = r * 9; ring(y - .3, y + r * 2.2, r, r, 19, .2, .4, 1, 1); y += r * 2.2; }
  for (let i = 0; i < sid; i++) { const a = (i + .5) / sid * 6.2832, a2 = (i + 1.5) / sid * 6.2832, am = (a + a2) / 2, q = r * 1.12, tp = P(u, y + sp, n); b.quad(P(u + Math.cos(a) * q, y, n + Math.sin(a) * q), P(u + Math.cos(a2) * q, y, n + Math.sin(a2) * q), tp, tp, f.d(Math.cos(am) * .94, .34, Math.sin(am) * .94, u), 13, 0, .5, .3, .95, .75, 1.1, o.st || [1.15, 1.2, 1.28]); }
  if (o.pin && X) for (const q of c) { const cu = u + q[0] * k, cn = n + q[1] * k, yy = v + h; for (let i = 0; i < 4; i++) { const a = i * 1.5708, a2 = a + 1.5708, rr = k * .24, tp = P(cu, yy + sp * .42, cn); X.quad(P(cu + Math.cos(a) * rr, yy - 1, cn + Math.sin(a) * rr), P(cu + Math.cos(a2) * rr, yy - 1, cn + Math.sin(a2) * rr), tp, tp, f.d(Math.cos(a + .785) * .95, .3, Math.sin(a + .785) * .95, cu), 19, 0, .2, .1, .5, 1, 1, t); } }
}
// a wall of stacked streets: long level rows, each stepping in or out, with galleries, gardens and turrets
function wall(b, f, H, span, R, hk = 1, o = {}) {
  let v = 0, was = 0; while (v < H - 5) {
    const q = R(), arc = q < .17, gar = q > .94 && was < 0, rh = Math.min(H - v, (arc ? 13 : 11 + R() * 9) * hk), [a, z] = span(v, v + rh), nb = arc || gar ? .4 : R() * 2.4; if (z - a < 5) { v += rh; continue; }
    was = gar ? 3 : was - 1; const mid = (a + z) / 2, st = 40, ln = Math.ceil((z - a) / st); // the ledge the row stands on, with greenery spilling over it
    for (let i = 0; i < ln; i++) { const u0 = a + i * st, u1 = Math.min(z, u0 + st), n1 = nb + 2.3, gl = R(); b.quad(f.p(u0, v - .6, n1), f.p(u1, v - .6, n1), f.p(u1, v + .1, n1), f.p(u0, v + .1, n1), f.d(0, 0, 1, u0), 19, 0, .19, 1, .205, .9, 1, [1.15, 1.1, 1]); b.quad(f.p(u0, v - .6, -1), f.p(u1, v - .6, -1), f.p(u1, v - .6, n1), f.p(u0, v - .6, n1), f.d(0, -1, 0, u0), 19, 0, .2, .4, .22, .3, .5, W1); b.quad(f.p(u0, v + .1, n1), f.p(u1, v + .1, n1), f.p(u1, v + .1, -1), f.p(u0, v + .1, -1), f.d(0, 1, 0, u0), 18, 0, .5, 1, .6, .55, .3, [.7, .8, .6]);
      if (gl < .55) for (let k = 0; k < (u1 - u0) / 16; k++) { const w0 = u0 + k * 16, w1 = Math.min(u1, w0 + 16), dr = 1.6 + R() * 1.6; if (o.x) X && X.quad(f.p(w0, v - dr, n1 + .15), f.p(w1, v - dr, n1 + .15), f.p(w1, v + 1.1, n1 + .3), f.p(w0, v + 1.1, n1 + .3), f.d(0, .2, .98, w0), 18, 0, .77, (w1 - w0) / 16, .77 + (dr + 1) / 16, .75, 1.05, [.95, 1.1, .8]); else b.quad(f.p(w0, v - dr, n1 + .15), f.p(w1, v - dr, n1 + .15), f.p(w1, v + 1.1, n1 + .3), f.p(w0, v + 1.1, n1 + .3), f.d(0, .2, .98, w0), 18, 0, .77, (w1 - w0) / 16, .77 + (dr + 1) / 16, .75, 1.05, [.95, 1.1, .8]); } }
    if (arc || gar) for (let u = a; u < z - 1; u += 16) { const e = Math.min(z, u + 16), g = arc ? 16 : 18; b.quad(f.p(u, v, nb), f.p(e, v, nb), f.p(e, v + rh, nb), f.p(u, v + rh, nb), f.d(0, 0, 1, u), g, 0, 0, (e - u) / 16, Math.min(1, arc ? 1 : rh / 16), .7, 1, arc ? [1.05, 1, .92] : [.9, 1, .8]); }
    else { let u = a; while (u < z - 1) { const nbx = 3 + (R() * 4 | 0), w = Math.min(nbx * 2, z - u), e = z - u - w < 4 ? z : u + w, k = R(); if (k < .045) { u = e; continue; } const n1 = nb + R() * 3, hh = rh * (.66 + R() * .3), got = k > .965 && e - u > 9; block(b, f, u, e, v, got ? rh : hh, -1, got ? nb + 3.4 : n1, got ? 17 : R() * 10 | 0, tint(R), R, { roof: 2, s: .4, rb: .55 }); u = e; } }
    b.quad(f.p(a, v, -1), f.p(z, v, -1), f.p(z, v + rh, -1), f.p(a, v + rh, -1), f.d(0, 0, 1, mid), 19, 0, 0, 1, .9, .25, .4, [.7, .7, .72]);
    for (let u = a + R() * 40; u < z - 6; u += 22 + R() * 60) { const w = 3.6 + R() * 2.6; tower(b, f, u, v - 1, nb + 3.2, w, rh * (.95 + R() * .7), 4 + R() * 4, R() * 10 | 0, R, { t: tint(R) }); }
    v += rh + .8;
  }
}
// rows of houses standing on a surface of the given depth
function streets(b, f, u0, u1, D, R, o = {}) {
  const rows = o.rows || Math.round(D / 12.5), dep = D / rows; for (let r = 0; r < rows; r++) { const c = -D / 2 + (r + .5) * dep; let u = u0 + R() * 3; while (u < u1 - 4) { const w = Math.min(u1 - u, o.wide || 6 + (R() * 4 | 0) * 2), k = R(); if (k < .06) { u += w; continue; } const edge = r === 0 || r === rows - 1, h = (7 + R() * 8) * (o.h || 1) * (edge && R() < .3 ? 1.35 : 1); block(b, f, u, u + w, 0, h, c - dep * .36, c + dep * .36, R() * 10 | 0, tint(R).map(x => x * (o.pale || 1)), R, { roof: k < .16 && !o.slim ? 3 : 1, back: true, s: .35 }); u += w + (R() < .15 ? 3 : 0); } }
  const n = (u1 - u0) / (o.every || 26); for (let i = 0; i < n; i++) { const u = u0 + 5 + R() * (u1 - u0 - 10), e = R() < .5 ? (R() < .5 ? -1 : 1) * (D / 2 - 5) : (R() - .5) * (D - 8), big = R() < (o.slim ? .12 : .22), sl = o.slim || 1, w = (big ? 7 + R() * 4 : 3 + R() * 2.4) * sl, dm = R() < (o.dome || .12); tower(b, f, u, 0, e, w, ((big ? 22 : 15) + R() * 12) * (sl < 1 ? .8 : 1), ((big ? 17 : 8) + R() * 9) * (sl < 1 ? .5 : .9), R() < .4 ? 19 : R() * 10 | 0, R, { pin: big, dome: dm ? (R() < .6 ? W1 : [1.5, 1.35, 1.15]) : 0, t: [1.15, 1.1, 1.02].map(x => x * (o.pale || 1)) }); }
}
// a district seen from above: blocks turned both ways, courtyards of trees, a church here and there
function town(b, f, u0, u1, D, R) {
  const cs = 33, nu = Math.round((u1 - u0) / cs), nv = Math.round(D / cs), cu = (u1 - u0) / nu, cv = D / nv, warm = R() * 9; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = u0 + i * cu + 3, z = -D / 2 + j * cv + 3, w = cu - 6, h = cv - 6, q = R(), ph = Math.sin(i * .8 + warm) + Math.sin(j * 1.1 + warm * 2);
    const slate = ph < -.35, br = .82 + R() * .22, rt = slate ? 13 : 12, rc = slate ? [br, br, br * 1.03] : [br * 1.04, br * .96, br * .92], wl = tint(R).map(x => x * .6 + .5), hh = 8 + R() * 4 + (R() < .15 ? 5 : 0);
    b.quad(f.p(a - 2, .3, z - 2), f.p(a + w + 2, .3, z - 2), f.p(a + w + 2, .3, z + h + 2), f.p(a - 2, .3, z + h + 2), f.d(0, 1, 0, a), q < .13 ? 14 : 15, 0, 0, 1, 1, 1, 1, q < .13 ? [.75, .95, .6] : [.5, .5, .52]);
    if (q < .07) continue; // a green square
    if (q < .13) { tower(b, f, a + w * .3, 0, z + h * .3, 7 + R() * 2, 22 + R() * 10, 13 + R() * 8, 19, R, { dome: R() < .5 ? W1 : 0, pin: 1, t: [1.25, 1.2, 1.1] }); block(b, f, a + 2, a + w - 2, 0, 12, z + h * .16, z + h * .46, 17, [1.2, 1.15, 1.05], R, { roof: 1, back: true, s: .4, rt: 13, rc: [.95, .98, 1] }); continue; }
    if (q < .22) { block(b, f, a, a + w, 0, hh + 4, z + 2, z + h * .45, R() * 10 | 0, wl, R, { roof: 1, back: true, s: .4, rt, rc }); block(b, f, a, a + w, 0, hh + 2, z + h * .58, z + h - 1, R() * 10 | 0, wl, R, { roof: 1, back: true, s: .4, rt, rc }); continue; }
    const dp = 6.8, g = { p: (u, v, n) => f.p(a + n, v, z + u), d: (x, y, n) => f.d(n, y, x) }, run = (fr, L, n0, o) => { let u = o; while (u < L - 2) { const ww = Math.min(L - u, 6 + R() * 7), e = L - u - ww < 3.5 ? L : u + ww; if (R() > .04) block(b, fr, fr === g ? u : a + u, fr === g ? e : a + e, 0, hh + (R() - .5) * 2.4, n0, n0 + dp, R() * 10 | 0, wl.map(x => x * (.9 + R() * .2)), R, { roof: 1, back: true, s: .4, rt, rc }); u = e; } };
    run(f, w, z, 0); run(f, w, z + h - dp, 0); run(g, h - dp, 0, dp); run(g, h - dp, w - dp, dp);
  }
}
// ---------- an arch: three openings of a giant viaduct, hung with houses, its feet spreading into the streets below ----------
export function arch(seed, S) {
  X = new B(); DR = rng(seed + 900); const b = new B(), R = rng(seed), { px = 135, w = 62, D = 58, T = 74, r = 62, span = 285, low = -215 } = S, hw = w / 2, XL = px + span + hw; // y = 0 is the underside of the beam
  const front = D / 2, side = [-px, px], piers = [-px - span, -px, px, px + span];
  const flare = y => { const t = clamp((y - low) / 95, 0, 1); return 44 * Math.pow(1 - t, 2.6); }, ext = y => y > -r ? r - Math.sqrt(Math.max(0, r * r - (y + r) * (y + r))) : 0;
  // the beam: lower streets hang, upper streets stand
  wall(b, flat([0, T * .52, front], [1, 0, 0], [0, -1, 0], [0, 0, 1]), T * .52 - 2, () => [-XL, XL], R); wall(b, flat([0, T * .54, front], [1, 0, 0], [0, 1, 0], [0, 0, 1]), T * .46 - 2, () => [-XL, XL], R);
  const Z = front - .9, dk = [.62, .62, .64], slab = (a, bb, cc, d, u, v) => b.quad(a, bb, cc, d, [0, 0, 1], 19, u, v, Math.min(1, u + .8), Math.min(1, v + .8), .5, .5, dk);
  for (let x = -XL; x < XL; x += 40) slab([x, 0, Z], [x + 40, 0, Z], [x + 40, T, Z], [x, T, Z], 0, 0); for (const e of [-1, 1]) wall(b, flat([e * (XL - .5), low, 0], [0, 0, 1], [0, 1, 0], [e, 0, 0]), T - low - 2, () => [-front, front], R);
  for (const s of piers) { for (let i = 0; i < 12; i++) { const a = i / 12 * r, q = (i + 1) / 12 * r, h = x => -r + Math.sqrt(Math.max(0, r * r - (r - x) * (r - x))); for (const e of [-1, 1]) if (Math.abs(s + e * hw) < XL - 1) slab([s + e * (hw + a), h(a), Z], [s + e * (hw + q), h(q), Z], [s + e * (hw + q), 0, Z], [s + e * (hw + a), 0, Z], .1, .1); } slab([s - hw, low, Z], [s + hw, low, Z], [s + hw, 0, Z], [s - hw, 0, Z], 0, 0); }
  // the outer piers go all the way down to the valley
  for (const s of [piers[0], piers[3]]) for (let y = low; y > low - 1100; y -= 76) for (const [N, U] of [[[0, 1], [1, 0]], [[1, 0], [0, 1]], [[-1, 0], [0, 1]]]) { const e = N[1] ? front - 1 : hw - 1, q = N[1] ? hw : front, P = (k, h) => [s + N[0] * e + U[0] * k * q, h, N[1] * e + U[1] * k * q]; b.quad(P(-1, y - 76), P(1, y - 76), P(1, y), P(-1, y), [N[0], 0, N[1]], 22 + (R() * 2 | 0), 0, 0, q / 40, .95, .85, .85, [.9, .9, .9]); }
  // piers, widening into the arches above and the terraces below
  for (const s of piers) { const f = { p: (u, v, n) => { const y = low + v, g = Math.abs(s) > px + 1 ? 0 : flare(y); return [s + u * (1 + g / hw), y, front + n + g]; }, d: (a, bb, c, u) => { const l = Math.hypot(a, bb, c) || 1; return [a / l, bb / l, c / l]; } }; wall(b, f, -low - 2, (v0, v1) => { const e = ext(low + v0 * .45 + v1 * .55); return [s < -px - 1 ? -hw : -hw - e, s > px + 1 ? hw : hw + e]; }, R); }
  // the undersides: one street up each pier, round the shoulder and along
  const half = px - hw, up = -low - r, al = r * Math.PI / 2;
  for (const [x0, dir, len] of [[-half, 1, half * 2], [-px - span + hw, 1, span - w], [px + hw, 1, span - w]]) {
    const whole = true, end = whole ? up * 2 + al * 2 + len - 2 * r : up + al + len - r; const path = t => { let k = 1; if (whole && t > end / 2) { t = end - t; k = -1; } let x, y, a; if (t < up) { x = 0; y = low + t; a = 0; } else if (t < up + al) { a = (t - up) / r; x = r - r * Math.cos(a); y = -r + r * Math.sin(a); } else { a = Math.PI / 2; x = r + t - up - al; y = 0; } return k > 0 ? [x0 + dir * x, y, dir * Math.cos(a), -Math.sin(a), dir * Math.sin(a), Math.cos(a)] : [x0 + len - x, y, -Math.cos(a), -Math.sin(a), Math.sin(a), -Math.cos(a)]; }; // position, up (into the opening), along
    const f = { p: (u, v, n) => { const q = path(u), g = q[1] < low + 95 && Math.abs(q[0]) < px + hw + 60 ? flare(q[1]) : 0; return [q[0] + q[2] * (v + g), q[1] + q[3] * v, n * (1 + g / front)]; }, d: (a, bb, c, u = 0) => { const q = path(u), l = Math.hypot(a, bb, c) || 1; return [(q[4] * a + q[2] * bb) / l, (q[5] * a + q[3] * bb) / l, c / l]; } };
    const lo = up + al * .16, hi = end - lo;
    for (let t = lo - 14; t < hi + 14; t += 12) { const e = Math.min(hi + 14, t + 12), m = (t + e) / 2; for (let k = 0; k < 4; k++) { const n0 = -front + k * D / 4, n1 = n0 + D / 4; b.quad(f.p(t, 0, n0), f.p(e, 0, n0), f.p(e, 0, n1), f.p(t, 0, n1), f.d(0, 1, 0, m), 21, R() * .6, 0, .3, .2, .5, .5, [.6, .6, .6]); } }
    for (const e of [0, 1]) { const xw = e ? x0 + len : x0, s = e ? -1 : 1, outer = Math.abs(xw) > px + hw + 1, fl = y => outer ? 0 : flare(y); wall(b, { p: (u, v, n) => { const y = low + v, g = fl(y); return [xw + s * (n + g), y, u * (1 + g / front)]; }, d: (a, bb, c) => { const l = Math.hypot(a, bb, c) || 1; return [s * c / l, bb / l, a / l]; } }, up + 8, () => [-front, front], R); }
    streets(b, f, lo, hi, D, R, { rows: 4, every: 15, dome: .3, h: .95, slim: .62 });
  }
  // sunny side: roofs, domes and spires against the sky
  const top = flat([0, T, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); b.quad(top.p(-XL, 0, front + 3), top.p(XL, 0, front + 3), top.p(XL, 0, -front), top.p(-XL, 0, -front), [0, 1, 0], 21, 0, 0, 1, .5, .6, .6, W1); streets(b, top, -XL, XL, D, R, { rows: 4, every: 13, pale: 1.12, dome: .2 });
  // the feet: long beams running along under the ridge on both sides
  for (const s of side) { const Z = 330, fw = hw + 44, g = flat([s, low, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0]); for (let z = -Z; z < Z; z += 66) b.quad([s - fw, low, z], [s + fw, low, z], [s + fw, low, z + 66], [s - fw, low, z + 66], [0, 1, 0], 21, 0, 0, 1, .5, .85, .85, W1); for (const [z0, z1] of [[-Z, -front - 26], [front + 40, Z]]) town(b, g, z0, z1, fw * 2, R);
    for (const e of [-1, 1]) wall(b, flat([s + e * fw, low - 64, 0], [0, 0, 1], [0, 1, 0], [e, 0, 0]), 62, () => [-Z, Z], R); }
  const x = X; X = null; return [b.geo(), x.geo()];
}
// ---------- the lattice below: one node with its pier and two beams; copies make the whole grid ----------
export const PITCH = 780, DROP = 390;
export function node(seed) {
  X = null; const b = new B(), x = new B(), R = rng(seed), hw = 31, ht = 46, L = PITCH, pale = [1.32, 1.3, 1.27], el = () => 22 + (R() * 2 | 0);
  for (const D of [[1, 0, 0], [0, 0, 1]]) { const S = [-D[2], 0, D[0]], P = (t, s, y) => [D[0] * t + S[0] * s, y, D[2] * t + S[2] * s], n = 12, a = hw, l = L - 2 * hw;
    for (let i = 0; i < n; i++) { const t0 = a + i * l / n, t1 = a + (i + 1) * l / n; for (const s of [-1, 1]) { const v = R() * .4; b.quad(P(t0, s * hw, -ht), P(t1, s * hw, -ht), P(t1, s * hw, 0), P(t0, s * hw, 0), [S[0] * s, 0, S[2] * s], i % 3 === 1 ? 19 : el(), 0, i % 3 === 1 ? 0 : v, .72, i % 3 === 1 ? 1 : v + .575, .62, 1, pale); } b.quad(P(t0, -hw, -ht), P(t1, -hw, -ht), P(t1, hw, -ht), P(t0, hw, -ht), [0, -1, 0], 21, 0, 0, .9, .9, .4, .4, pale); b.quad(P(t0, -hw, 0), P(t1, -hw, 0), P(t1, hw, 0), P(t0, hw, 0), [0, 1, 0], 21, 0, 0, .9, .9, 1.0, 1.0, pale); }
    const f = flat([0, 0, 0], D, [0, 1, 0], [S[0], 0, S[2]]); streets(b, f, hw, L - hw, hw * 2, R, { rows: 2, h: .95, every: 24, pale: 1.35, dome: .1, wide: 15 }); streets(x, f, -hw, L - hw, hw * 2 - 2, R, { rows: 5, every: 9, h: .85, pale: 1.3, dome: .12 });
    for (const s of [-1, 1]) wall(x, flat([S[0] * s * (hw + .5), -ht, S[2] * s * (hw + .5)], D, [0, 1, 0], [S[0] * s, 0, S[2] * s]), ht - 4, () => [hw + 30, L - hw - 30], R, 1.1, { x: 1 }); }
  // pier: narrow in the middle, sweeping out into the beams at both ends
  const prof = [], y0 = -DROP, up = 95, dn = 78; for (let i = 0; i <= 7; i++) { const a = i / 7; prof.push([y0 + up * a, 22 + 52 * Math.pow(1 - a, 2.5)]); } prof.push([y0 + 130, 22], [-ht - dn - 20, 22]); for (let i = 0; i <= 7; i++) { const a = i / 7 * Math.PI / 2; prof.push([-ht - dn * (1 - Math.sin(a)), 22 + dn * .72 * (1 - Math.cos(a))]); }
  for (let i = 0; i < prof.length - 1; i++) { const [ya, wa] = prof[i], [yb, wb] = prof[i + 1], h = yb - ya, dy = (wa - wb) / Math.hypot(h, wa - wb); if (h < .5) continue; for (const [N, S] of [[[1, 0], [0, 1]], [[-1, 0], [0, 1]], [[0, 1], [1, 0]], [[0, -1], [1, 0]]]) { const P = (w, s, y) => [N[0] * w + S[0] * s * w, y, N[1] * w + S[1] * s * w], v = (i * .21) % .5, tl = i % 4 === 1 ? 19 : el(), c = Math.sqrt(1 - dy * dy); b.quad(P(wa, -1, ya), P(wa, 1, ya), P(wb, 1, yb), P(wb, -1, yb), [N[0] * c, dy, N[1] * c], tl, .08, v, Math.min(1, .08 + wa / 40), v + Math.min(.5, h / 80), .9, .95, pale); } }
  for (const [N, S] of [[[1, 0], [0, 1]], [[-1, 0], [0, 1]], [[0, 1], [1, 0]], [[0, -1], [1, 0]]]) wall(x, flat([N[0] * 22, y0 + 95, N[1] * 22], [S[0], 0, S[1]], [0, 1, 0], [N[0], 0, N[1]]), DROP - 95 - ht - dn, () => [-22, 22], R, 1.1, { x: 1 });
  return [b.geo(), x.geo()];
}

// what the lowest piers stand on: a long shaft that runs on down into the haze and spreads at the foot
export function root() {
  const b = new B(), R = rng(9), prof = [[-1180, 150], [-1150, 90], [-1080, 52], [-980, 32], [-700, 25], [-400, 23], [-90, 24], [-40, 40], [0, 74]], pale = [1.2, 1.2, 1.2];
  for (let i = 0; i < prof.length - 1; i++) { const [y0, w0] = prof[i], [y1, w1] = prof[i + 1], n = Math.max(1, Math.round((y1 - y0) / 110)); for (let k = 0; k < n; k++) { const ya = mix(y0, y1, k / n), yb = mix(y0, y1, (k + 1) / n), wa = mix(w0, w1, k / n), wb = mix(w0, w1, (k + 1) / n), dy = (wa - wb) / Math.hypot(yb - ya, wa - wb), q = Math.sqrt(1 - dy * dy); for (const [N, S] of [[[1, 0], [0, 1]], [[-1, 0], [0, 1]], [[0, 1], [1, 0]], [[0, -1], [1, 0]]]) { const P = (w, s, y) => [N[0] * w + S[0] * s * w, y, N[1] * w + S[1] * s * w]; b.quad(P(wa, -1, ya), P(wa, 1, ya), P(wb, 1, yb), P(wb, -1, yb), [N[0] * q, dy, N[1] * q], 22 + (R() * 2 | 0), 0, 0, Math.min(1, wa / 40), .98, .9, .9, pale); } } }
  return b.geo();
}
