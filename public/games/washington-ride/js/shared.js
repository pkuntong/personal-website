// Shared by the page and the worker: data readers, terrain, street lookup, mesh builder.
// Map space is metres east (x) and north (y) of the Washington Monument. World space is (x, height, -y).
(function (g) {
  const DC = g.DC = {};
  DC.TILE = 512; DC.CELL = 256;
  // ---- compact binary reader
  class R {
    constructor(b) { this.b = b; this.p = 0; }
    u() { let r = 0, m = 1, c; do { c = this.b[this.p++]; r += (c & 127) * m; m *= 128; } while (c > 127); return r; }
    i() { const v = this.u(); return v % 2 ? -(v + 1) / 2 : v / 2; }
    ring(ox, oy, q) { const n = this.u(), a = new Float32Array(n * 2); let x = 0, y = 0; for (let k = 0; k < n; k++) { x += this.i(); y += this.i(); a[k * 2] = ox + x / q; a[k * 2 + 1] = oy + y / q; } return a; }
    poly(ox, oy, q) { const n = this.u(), r = []; for (let k = 0; k < n; k++) r.push(this.ring(ox, oy, q)); return r; }
  }
  DC.R = R;
  DC.unpack = async (txt) => {
    const s = atob(JSON.parse(txt).z), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  };
  // ---- small helpers
  DC.rng = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  DC.hash = (a, b, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  DC.inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  // ---- terrain on a 16 m lattice; hAt matches the drawn triangles exactly
  const S = 16;
  DC.readHeight = (b) => {
    const r = new R(b), nx = r.u(), ny = r.u(), s = r.u(), x0 = r.i(), y0 = r.i(), H = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) { let v = 0; for (let i = 0; i < nx; i++) { v += r.i(); H[j * nx + i] = v / 10; } }
    const at = (i, j) => H[Math.max(0, Math.min(ny - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
    const cu = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    const NX = Math.floor((nx - 1) * s / S), NY = Math.floor((ny - 1) * s / S), L = new Float32Array(NX * NY);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const u = i * S / s, v = j * S / s, a = Math.floor(u), c = Math.floor(v), fu = u - a, fv = v - c, q = [];
      for (let k = -1; k < 3; k++) q.push(cu(at(a - 1, c + k), at(a, c + k), at(a + 1, c + k), at(a + 2, c + k), fu));
      L[j * NX + i] = Math.max(1.5, cu(q[0], q[1], q[2], q[3], fv));
    }
    // the Reflecting Pool sits on made ground: level its banks
    const ax = x => -1 + .0172 * x, near = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = x0 + i * S, y = y0 + j * S - ax(x0 + i * S); if (x > -1140 && x < -480 && Math.abs(y) < 60) near.push(L[j * NX + i]); } near.sort((a, b) => a - b); const lv = Math.max(3.4, near[near.length >> 1]);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = x0 + i * S, y = y0 + j * S - ax(x0 + i * S), d = Math.hypot(Math.max(-1150 - x, 0, x + 470), Math.max(Math.abs(y) - 50, 0)); if (d < 90) { const t = d / 90, k = 1 - t * t * (3 - 2 * t); L[j * NX + i] += (lv - L[j * NX + i]) * k; } }
    for (const [a, b, c, e, l, w] of [[-1332, -1240, -66, 20, 9.15, 42]]) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = x0 + i * S, y = y0 + j * S, d = Math.hypot(Math.max(a - x, 0, x - b), Math.max(c - y, 0, y - e)); if (d < w) { const t = d / w, k = 1 - t * t * (3 - 2 * t); L[j * NX + i] += (l - L[j * NX + i]) * k; } }
    return DC.H = { L, NX, NY, S, x0, y0 };
  };
  DC.lat = (i, j) => { const h = DC.H; return h.L[Math.max(0, Math.min(h.NY - 1, j)) * h.NX + Math.max(0, Math.min(h.NX - 1, i))]; };
  DC.hAt = (x, y) => {
    const h = DC.H, u = (x - h.x0) / S, v = (y - h.y0) / S, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const p = DC.lat(i, j), q = DC.lat(i + 1, j), r = DC.lat(i, j + 1), t = DC.lat(i + 1, j + 1);
    return a + b < 1 ? p + (q - p) * a + (r - p) * b : t + (r - t) * (1 - a) + (q - t) * (1 - b);
  };
  // the level a building's ground floor stands at: shops meet the high side of a slope, so no window sinks into the pavement
  DC.baseOf = (r, st) => { let lo = 1e9, hi = -1e9, s = 0, l2 = 1e9, h2 = -1e9; const shop = st === 2 || st === 3 || st === 5; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; for (const t of [0, .5]) { const x = r[i] + (r[j] - r[i]) * t, y = r[i + 1] + (r[j + 1] - r[i + 1]) * t, h = DC.hAt(x, y); lo = Math.min(lo, h); hi = Math.max(hi, h); s += h; if (shop) for (const k of DC.nearStreets(x, y, 14)) { const w = DC.S.rows[k]; if (w.hw > 2.6 && DC.project(w.p, x, y).d < w.hw + 9) { l2 = Math.min(l2, h); h2 = Math.max(h2, h); break; } } } } if (!shop) { const d = hi - lo; return (s / r.length + lo) / 2 + (d < 4 ? d * .18 : .7); } if (h2 > -1e9) { lo = l2; hi = h2; } const d = hi - lo; return lo + (d < 3.6 ? d * .95 : Math.max(3.4, d * .88)); };
  // ---- Rock Creek: the survey grid is too coarse for a stream bed, so give it one smooth falling level and grade the valley floor to it
  let cl = null; DC.creek = (x, y) => { if (!cl) return null; const h = DC.H, u = (x - h.x0) / S, v = (y - h.y0) / S, i = Math.floor(u), j = Math.floor(v); let s = 0, w = 0; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const e = cl[(j + b) * h.NX + i + a]; if (e === e) { const k = Math.abs(1 - a - (u - i)) * Math.abs(1 - b - (v - j)) + 1e-4; s += e * k; w += k; } } return w ? s / w : null; };
  DC.isCreek = r => { if (r[1] < 1500 || r[0] < -5200 || r[0] > 1500 || r[0] < -2050 && r[1] < 2700) return false; let lo = 1e9, ar = 0, per = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; ar += r[i] * r[j + 1] - r[j] * r[i + 1]; per += Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]); lo = Math.min(lo, DC.hAt(r[i], r[i + 1])); } ar = Math.abs(ar / 2); return ar / per < 11 && per > 120 && !(lo < 2.3 && ar > 700); };
  DC.settle = () => {
    const h = DC.H, L = h.L, P = [];
    // roads lie level from kerb to kerb: the ground either side is graded to the height of the centreline
    { const nx = h.NX, ny = h.NY, sw = new Float32Array(nx * ny), sh = new Float32Array(nx * ny), k = new Float32Array(nx * ny), ax = x => -1 + .0172 * x; for (const r of DC.S.rows) { if (!r.p || r.hw < 2.4) continue; const p = r.p, R = r.hw + 25; for (let q = 0; q < p.length - 2; q += 2) { const x0 = p[q], y0 = p[q + 1], dx = p[q + 2] - x0, dy = p[q + 3] - y0, l2 = dx * dx + dy * dy; if (l2 < .01) continue; const i0 = Math.max(0, Math.ceil((Math.min(x0, x0 + dx) - R - h.x0) / S)), i1 = Math.min(nx - 1, Math.floor((Math.max(x0, x0 + dx) + R - h.x0) / S)), j0 = Math.max(0, Math.ceil((Math.min(y0, y0 + dy) - R - h.y0) / S)), j1 = Math.min(ny - 1, Math.floor((Math.max(y0, y0 + dy) + R - h.y0) / S)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = h.x0 + i * S, Y = h.y0 + j * S, t0 = ((X - x0) * dx + (Y - y0) * dy) / l2, t = t0 < 0 ? 0 : t0 > 1 ? 1 : t0, cx = x0 + dx * t, cy = y0 + dy * t, d = Math.hypot(X - cx, Y - cy); if (d > R) continue; if (X > -1240 && X < -380 && Math.abs(Y - ax(X)) < 140) continue; const o = j * nx + i, f = Math.max(0, Math.min(1, (R - d) / 11)), w = f / (d * d + 16); sw[o] += w; sh[o] += w * DC.hAt(cx, cy); k[o] = Math.max(k[o], f * f * (3 - 2 * f)); } } } for (let o = 0; o < L.length; o++) if (sw[o]) L[o] += (sh[o] / sw[o] - L[o]) * k[o] * .92; } for (const g of DC.G.values()) for (const p of g) if (p.k === 3 && (p.creek = DC.isCreek(p.r[0]))) { const r = p.r[0]; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, l = Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]), n = Math.max(1, Math.round(l / 14)); for (let k = 0; k < n; k++) P.push([r[i] + (r[j] - r[i]) * k / n, r[i + 1] + (r[j + 1] - r[i + 1]) * k / n]); } } if (!P.length) return;
    const G = new Map(), key = (a, b) => a * 65536 + b, C = 60; for (const p of P) { const i = Math.round((p[0] - h.x0) / S), j = Math.round((p[1] - h.y0) / S); let m = 1e9; for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) m = Math.min(m, DC.lat(i + a, j + b)); p[2] = m; const k = key(Math.floor(p[0] / C), Math.floor(p[1] / C)); (G.get(k) || G.set(k, []).get(k)).push(p); }
    const avg = (x, y, R, q) => { const n = Math.ceil(R / C), a = Math.floor(x / C), b = Math.floor(y / C); let s = 0, w = 0, d0 = 1e9; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const p of G.get(key(a + i, b + j)) || []) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; d0 = Math.min(d0, d); const e = Math.exp(-d * 4 / R / R); s += p[q] * e; w += e; } return [w ? s / w : 0, Math.sqrt(d0)]; };
    for (const p of P) p[3] = avg(p[0], p[1], 300, 2)[0]; cl = new Float32Array(L.length).fill(NaN); const seen = new Set(); for (const p of P) { const i0 = Math.round((p[0] - h.x0) / S), j0 = Math.round((p[1] - h.y0) / S); for (let b = -7; b <= 7; b++) for (let a = -7; a <= 7; a++) { const i = i0 + a, j = j0 + b; if (i >= 0 && j >= 0 && i < h.NX && j < h.NY) seen.add(j * h.NX + i); } }
    for (const o of seen) { const x = h.x0 + o % h.NX * S, y = h.y0 + Math.floor(o / h.NX) * S, [l, d] = avg(x, y, 120, 3); if (d > 100) continue; if (d < 40) cl[o] = l; const t = Math.min(1, Math.max(0, (d - 22) / 78)), k = 1 - t * t * (3 - 2 * t); L[o] += (l + 1.15 + Math.max(0, d - 10) * .03 - L[o]) * k; }
  };
  // ---- bridges
  DC.readBridges = (b) => {
    const r = new R(b), nv = r.u(), ni = r.u(), ne = r.u(), np = r.u(), V = new Float32Array(nv * 3), I = new Uint32Array(ni * 3), E = new Float32Array(ne * 6), P = new Float32Array(np * 4);
    let x = 0, y = 0, z = 0; for (let k = 0; k < nv; k++) { x += r.i(); y += r.i(); z += r.i(); V[k * 3] = x / 10; V[k * 3 + 1] = y / 10; V[k * 3 + 2] = z / 20; }
    let p = 0; for (let k = 0; k < ni * 3; k++) { p += r.i(); I[k] = p; }
    x = y = z = 0; for (let k = 0; k < ne * 2; k++) { x += r.i(); y += r.i(); z += r.i(); E[k * 3] = x / 10; E[k * 3 + 1] = y / 10; E[k * 3 + 2] = z / 20; }
    for (let k = 0; k < np * 4; k++) P[k] = r.i() / 10;
    // a deck runs straight or gently arched from end to end; the survey let some of them ripple with the valley below
    { const up = new Int32Array(nv).map((_, i) => i), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, key = (x, y) => Math.round(x * 10) + ',' + Math.round(y * 10), at = new Map(); for (let k = 0; k < nv; k++) { const q = key(V[k * 3], V[k * 3 + 1]); if (at.has(q)) up[find(k)] = find(at.get(q)); else at.set(q, k); } for (let t = 0; t < ni; t++) { const a = find(I[t * 3]); up[find(I[t * 3 + 1])] = a; up[find(I[t * 3 + 2])] = a; }
      const M = new Map(); for (let k = 0; k < nv; k++) { const q = find(k); (M.get(q) || M.set(q, []).get(q)).push(k); }
      const fixed = []; for (const m of M.values()) { let mx = 0, my = 0; for (const k of m) { mx += V[k * 3]; my += V[k * 3 + 1]; } mx /= m.length; my /= m.length; let a = 0, b = 0, c = 0; for (const k of m) { const u = V[k * 3] - mx, v = V[k * 3 + 1] - my; a += u * u; b += u * v; c += v * v; } const th = .5 * Math.atan2(2 * b, a - c), X = Math.cos(th), Y = Math.sin(th); let lo = 1e9, hi = -1e9, wd = 0; const T = m.map(k => { const u = V[k * 3] - mx, v = V[k * 3 + 1] - my, t = u * X + v * Y; lo = Math.min(lo, t); hi = Math.max(hi, t); wd = Math.max(wd, Math.abs(v * X - u * Y)); return t; }), L = hi - lo; if (L < 14 || L > 520 || wd * 2 > L * (my > 1500 ? .7 : .4)) continue;
        let z0 = 0, n0 = 0, z1 = 0, n1 = 0; m.forEach((k, i) => { const t = (T[i] - lo) / L; if (t < .07) { z0 += V[k * 3 + 2]; n0++; } if (t > .93) { z1 += V[k * 3 + 2]; n1++; } }); if (!n0 || !n1) continue; z0 /= n0; z1 /= n1; if (my > 1500 && Math.abs(z1 - z0) > L * .05) { const g = L * .05; if (z0 < z1) z0 = z1 - g; else z1 = z0 - g; } let s = 0, w = 0, r = 0; m.forEach((k, i) => { const t = (T[i] - lo) / L, q = 4 * t * (1 - t); s += (V[k * 3 + 2] - z0 - (z1 - z0) * t) * q; w += q * q; }); const cm = Math.max(0, Math.min(3, w ? s / w : 0)); const f = t => z0 + (z1 - z0) * t + cm * 4 * t * (1 - t); m.forEach((k, i) => { r = Math.max(r, Math.abs(V[k * 3 + 2] - f((T[i] - lo) / L))); }); if (r < .9) continue; m.forEach((k, i) => { V[k * 3 + 2] = f((T[i] - lo) / L); }); fixed.push([mx, my, X, Y, lo, hi, wd, f]); }
      for (let k = 0; k < ne * 2; k++) { const q = at.get(key(E[k * 3], E[k * 3 + 1])); if (q !== undefined) { E[k * 3 + 2] = V[q * 3 + 2]; continue; } for (const [mx, my, X, Y, lo, hi, wd, f] of fixed) { const u = E[k * 3] - mx, v = E[k * 3 + 1] - my, t = u * X + v * Y; if (t > lo - 1 && t < hi + 1 && Math.abs(v * X - u * Y) < wd + 1 && Math.abs(E[k * 3 + 2] - f((t - lo) / (hi - lo))) < 16) { E[k * 3 + 2] = f((t - lo) / (hi - lo)); break; } } } }
    const G = new Map(), C = 24;
    for (let t = 0; t < ni; t++) {
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
      const x0 = Math.floor(Math.min(V[a], V[b], V[c]) / C), x1 = Math.floor(Math.max(V[a], V[b], V[c]) / C), y0 = Math.floor(Math.min(V[a + 1], V[b + 1], V[c + 1]) / C), y1 = Math.floor(Math.max(V[a + 1], V[b + 1], V[c + 1]) / C);
      for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) { const k = i * 4096 + j; (G.get(k) || G.set(k, []).get(k)).push(t); }
    }
    DC.B = { V, I, E, P, G, C };
  };
  DC.deck = (x, y) => {
    const { V, I, G, C } = DC.B, l = G.get(Math.floor(x / C) * 4096 + Math.floor(y / C)); if (!l) return -1e9; let best = -1e9;
    for (const t of l) {
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, d = (V[b + 1] - V[c + 1]) * (V[a] - V[c]) + (V[c] - V[b]) * (V[a + 1] - V[c + 1]); if (Math.abs(d) < 1e-6) continue;
      const u = ((V[b + 1] - V[c + 1]) * (x - V[c]) + (V[c] - V[b]) * (y - V[c + 1])) / d, v = ((V[c + 1] - V[a + 1]) * (x - V[c]) + (V[a] - V[c]) * (y - V[c + 1])) / d;
      if (u > -.03 && v > -.03 && u + v < 1.03) best = Math.max(best, u * V[a + 2] + v * V[b + 2] + (1 - u - v) * V[c + 2]);
    }
    return best;
  };
  DC.surf = (x, y, from = 1e9) => { const h = DC.hAt(x, y), d = DC.deck(x, y); return d > -1e8 && d < from + 2.4 ? Math.max(d, h) : h; };
  // ---- streets
  DC.readStreets = (b) => {
    const r = new R(b), names = [], td = new TextDecoder(); for (let n = r.u(); n > 0; n--) { const l = r.u(); names.push(td.decode(b.subarray(r.p, r.p + l))); r.p += l; }
    const rows = [], G = new Map(), C = 64;
    for (let n = r.u(), id = 0; id < n; id++) {
      const nm = r.u(), f = r.u(), hw = r.u() / 5, sa = r.u() / 5, sb = r.u() / 5, c = r.u(), p = new Float32Array(c * 2); let x = 0, y = 0; for (let k = 0; k < c; k++) { x += r.i(); y += r.i(); p[k * 2] = x / 4; p[k * 2 + 1] = y / 4; }
      rows.push({ id, nm, cls: f & 7, one: f >> 3 & 1, bike: f >> 4 & 1, hw, sa, sb, p });
      const seen = new Set();
      for (let k = 0; k < c - 1; k++) { const L = Math.hypot(p[k * 2 + 2] - p[k * 2], p[k * 2 + 3] - p[k * 2 + 1]), m = Math.max(1, Math.ceil(L / 30)); for (let q = 0; q <= m; q++) { const kx = Math.floor((p[k * 2] + (p[k * 2 + 2] - p[k * 2]) * q / m) / C), ky = Math.floor((p[k * 2 + 1] + (p[k * 2 + 3] - p[k * 2 + 1]) * q / m) / C), key = kx * 4096 + ky; if (!seen.has(key)) { seen.add(key); (G.get(key) || G.set(key, []).get(key)).push(id); } } }
    }
    DC.S = { names, rows, G, C };
  };
  DC.nearStreets = (x, y, rad) => { const { G, C } = DC.S, s = new Set(); for (let i = Math.floor((x - rad) / C); i <= Math.floor((x + rad) / C); i++) for (let j = Math.floor((y - rad) / C); j <= Math.floor((y + rad) / C); j++) for (const k of G.get(i * 4096 + j) || []) s.add(k); return s; };
  DC.project = (p, x, y) => { let b = { d: 1e9 }, acc = 0; for (let k = 0; k < p.length - 2; k += 2) { const dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1], L = Math.hypot(dx, dy) || 1e-6, t = Math.max(0, Math.min(1, ((x - p[k]) * dx + (y - p[k + 1]) * dy) / L / L)), qx = p[k] + dx * t, qy = p[k + 1] + dy * t, d = Math.hypot(x - qx, y - qy); if (d < b.d) b = { d, x: qx, y: qy, tx: dx / L, ty: dy / L, s: acc + t * L }; acc += L; } b.len = acc; return b; };
  // ---- points: lamps, hydrants, signals, litter cans, benches, in 256 m cells
  DC.readPoints = (b) => { const r = new R(b), out = []; for (let l = 0; l < 5; l++) { const m = new Map(); let x = 0, y = 0; for (let n = r.u(); n > 0; n--) { x += r.i(); y += r.i(); const t = l === 0 ? r.u() : 0, X = x / 5, Y = y / 5, k = Math.floor(X / 256) * 4096 + Math.floor(Y / 256); (m.get(k) || m.set(k, []).get(k)).push(X, Y, t); } out.push(m); } DC.P = out; };
  // ---- buildings and houses by 256 m cell
  DC.readBuildings = (b) => {
    const r = new R(b), M = new Map(); let nb = 0, nh = 0;
    for (let n = r.u(); n > 0; n--) {
      const i = r.i(), j = r.i(), cb = r.u(), ch = r.u(), ox = i * 256, oy = j * 256, B = [], H = new Float32Array(ch * 10);
      for (let k = 0; k < cb; k++) { const h = r.u() / 4, st = r.u(); B.push({ h, st, r: r.poly(ox, oy, 5), id: nb++ }); }
      let x = 0, y = 0, a = 0;
      for (let k = 0; k < ch; k++) {
        x += r.i(); y += r.i(); a += r.i(); const w = r.b[r.p++], d = r.b[r.p++], f = r.b[r.p++], m = r.b[r.p++];
        H.set([ox + x / 10, oy + y / 10, a * Math.PI / 512, w / 10, d / 10, (f & 15) / 2, f >> 4 & 3, f >> 6, m & 7, m >> 3], k * 10); // x y angle w d stories kind age wall roof
      }
      M.set(i * 4096 + j, { i, j, B, H }); nh += ch;
    }
    DC.C = M; DC.count = { nb, nh };
  };
  DC.readGround = (b) => { const r = new R(b), M = new Map(); while (r.p < b.length) { const ix = r.i(), iy = r.i(), o = []; for (let n = r.u(); n > 0; n--) { const k = r.u(); o.push({ k, r: r.poly(ix * 512, iy * 512, 5) }); } M.set(ix * 4096 + iy, o); } DC.G = M; };
  DC.readZones = (b) => { const r = new R(b), nx = r.u(), ny = r.u(), s = r.u(), x0 = r.i(), y0 = r.i(), n = nx * ny, a = new Uint8Array(n * 4); for (let c = 0; c < 4; c++) for (let k = 0; k < n; k++) a[k * 4 + c] = b[r.p++] * 17; DC.Z = { nx, ny, s, x0, y0, a }; };
  DC.onRoad = (x, y) => { if (DC.deck(x, y) > -1e8) return true; for (const p of DC.G.get(Math.floor(x / 512) * 4096 + Math.floor(y / 512)) || []) if (p.k === 1 && DC.inRing(p.r[0], x, y)) { let i = 1; for (; i < p.r.length; i++) if (DC.inRing(p.r[i], x, y)) break; if (i === p.r.length) return true; } return false; };
  DC.zone = (x, y, c) => { const z = DC.Z, i = Math.floor((x - z.x0) / z.s), j = Math.floor((y - z.y0) / z.s); return i < 0 || j < 0 || i >= z.nx || j >= z.ny ? 0 : z.a[(j * z.nx + i) * 4 + c] / 255; };

  // ---- mesh builder. Material codes: 0 brick 1 ashlar 2 marble 3 stucco 4 siding 5 slate 6 flat roof 7 metal 8 paint 9 asphalt
  // 10 concrete 11 grass 12 gravel 13 bark 14 brick paving 15 litter | 16 glass 17 iron 18 gold 19 lit globe 20 dark void 21 bronze 22 steel
  DC.SC = [1.6, 3.2, 3, 2.4, 1.6, 2.4, 2, 3.2, 1.2, 2.4, 2.4, 3, 2.2, 1, 1.6, 3];
  class Mesh {
    constructor(n = 4096) { this.n = 0; this.m = 0; this.cap = n; this.P = new Float32Array(n * 3); this.N = new Int8Array(n * 4); this.U = new Float32Array(n * 2); this.C = new Uint8Array(n * 4); this.I = new Uint32Array(n * 2); this.o = [0, 0, 0]; this.a = [1, 0, 0, 1]; }
    grow() { const g = (a, T) => { const b = new T(a.length * 2); b.set(a); return b; }; this.cap *= 2; this.P = g(this.P, Float32Array); this.N = g(this.N, Int8Array); this.U = g(this.U, Float32Array); this.C = g(this.C, Uint8Array); }
    // local frame: x along the wall, y up, z out of the wall; ang is the outward direction in map space
    frame(x, h, y, ang) { const c = Math.cos(ang), s = Math.sin(ang); this.o = [x, h, -y]; this.a = [-s, -c, c, -s]; return this; } // local x -> (-s,-c), local z -> (c,-s) in world xz
    world() { this.o = [0, 0, 0]; this.a = [1, 0, 0, 1]; return this; }
    v(x, y, z, nx, ny, nz, u, w, c, m) {
      if (this.n >= this.cap) this.grow(); const k = this.n++, o = this.o, a = this.a;
      this.P[k * 3] = o[0] + x * a[0] + z * a[2]; this.P[k * 3 + 1] = o[1] + y; this.P[k * 3 + 2] = o[2] + x * a[1] + z * a[3];
      this.N[k * 4] = (nx * a[0] + nz * a[2]) * 127; this.N[k * 4 + 1] = ny * 127; this.N[k * 4 + 2] = (nx * a[1] + nz * a[3]) * 127;
      this.U[k * 2] = u; this.U[k * 2 + 1] = w; this.C[k * 4] = c >> 16; this.C[k * 4 + 1] = c >> 8 & 255; this.C[k * 4 + 2] = c & 255; this.C[k * 4 + 3] = m * 8; return k;
    }
    tri(a, b, c) { if (this.m + 3 > this.I.length) { const t = new Uint32Array(this.I.length * 2); t.set(this.I); this.I = t; } this.I[this.m++] = a; this.I[this.m++] = b; this.I[this.m++] = c; }
    // quad from four points (counter-clockwise from outside); uv in metres from the edge lengths unless given
    quad(p, q, r, s, c, m, uv) {
      const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], wx = s[0] - p[0], wy = s[1] - p[1], wz = s[2] - p[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const U = Math.hypot(ux, uy, uz), V = Math.hypot(wx, wy, wz); let a, b, d, e;
      if (uv) [a, b, d, e] = uv; else { const o = Math.abs(ny) > .7 ? [p[0], p[2]] : [Math.abs(nx) > .7 ? p[2] : p[0], p[1]]; a = o[0]; b = o[1]; d = a + U; e = b + V; }
      const i = this.v(...p, nx, ny, nz, a, b, c, m); this.v(...q, nx, ny, nz, d, b, c, m); this.v(...r, nx, ny, nz, d, e, c, m); this.v(...s, nx, ny, nz, a, e, c, m); this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3);
    }
    // box x0..x1, y0..y1, z0..z1; f picks faces: F front(+z) B back L left R right T top D bottom
    box(x0, x1, y0, y1, z0, z1, c, m, f = 'FBLRT') {
      for (const k of f) if (k === 'F') this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, m);
      else if (k === 'B') this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c, m);
      else if (k === 'L') this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, m);
      else if (k === 'R') this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, m);
      else if (k === 'T') this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c, m);
      else this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], c, m);
    }
    // surface of revolution around (x,z): prof = [[radius,y],...] from bottom to top; flute deepens the shaft
    lathe(x, z, prof, n, c, m, o = {}) {
      const a0 = o.a0 || 0, a1 = o.a1 ?? Math.PI * 2, w = n + 1; let base = this.n, len = 0;
      for (let j = 0; j < prof.length; j++) {
        const p = prof[Math.max(0, j - 1)], q = prof[Math.min(prof.length - 1, j + 1)]; let dr = q[0] - p[0], dy = q[1] - p[1]; if (o.sharp && j < prof.length - 1) { dr = prof[j + 1][0] - prof[j][0]; dy = prof[j + 1][1] - prof[j][1]; } const l = Math.hypot(dr, dy) || 1;
        if (j) len += Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]);
        for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, f = o.flute && i % 2 ? 1 - o.flute : 1, R = prof[j][0] * f, C = Math.cos(a), S = Math.sin(a); this.v(x + C * R * (o.sx || 1), prof[j][1], z + S * R, C * dy / l, -dr / l, S * dy / l, a * Math.max(prof[0][0], .3), len + prof[0][1], c, m); }
      }
      for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) { const p = base + j * w + i; this.tri(p, p + w, p + w + 1); this.tri(p, p + w + 1, p + 1); }
    }
    cyl(x, z, r, y0, y1, n, c, m, r1 = r) { this.lathe(x, z, [[r, y0], [r1, y1]], n, c, m); this.lathe(x, z, [[r1, y1], [0.001, y1]], n, c, m); }
    // tube between two points
    rod(p, q, r, c, m, n = 5, r1 = r) {
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1; d[0] /= L; d[1] /= L; d[2] /= L; const h = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
      let u = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]]; const l = Math.hypot(...u); u = u.map(e => e / l); const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], b = this.n;
      for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), N = [0, 1, 2].map(k => u[k] * C + w[k] * S); this.v(p[0] + N[0] * r, p[1] + N[1] * r, p[2] + N[2] * r, ...N, a * r, 0, c, m); this.v(q[0] + N[0] * r1, q[1] + N[1] * r1, q[2] + N[2] * r1, ...N, a * r, L, c, m); }
      for (let i = 0; i < n; i++) { const k = b + i * 2; this.tri(k, k + 3, k + 1); this.tri(k, k + 2, k + 3); }
    }
    out() { const n = this.n; return { P: this.P.slice(0, n * 3), N: this.N.slice(0, n * 4), U: this.U.slice(0, n * 2), C: this.C.slice(0, n * 4), I: this.I.slice(0, this.m) }; }
  }
  DC.Mesh = Mesh;
  DC.shade = (c, k) => { const f = v => Math.max(0, Math.min(255, v * k | 0)); return f(c >> 16) << 16 | f(c >> 8 & 255) << 8 | f(c & 255); };
  // a wall in the current frame, from x0..x1, y0..y1 at depth z, with real openings cut out
  DC.wall = (M, x0, x1, y0, y1, z, holes, c, m) => {
    const xs = [x0, x1], ys = [y0, y1]; for (const h of holes) { xs.push(h[0], h[1]); ys.push(h[2], h[3]); } const uq = a => [...new Set(a.map(v => Math.round(v * 1000) / 1000))].sort((a, b) => a - b), X = uq(xs), Y = uq(ys);
    for (let j = 0; j < Y.length - 1; j++) { const cy = (Y[j] + Y[j + 1]) / 2; let s = null; for (let i = 0; i < X.length; i++) { const cx = i < X.length - 1 ? (X[i] + X[i + 1]) / 2 : 1e9, open = i === X.length - 1 || holes.some(h => cx > h[0] && cx < h[1] && cy > h[2] && cy < h[3]); if (!open && s === null) s = X[i]; if (open && s !== null) { M.quad([s, Y[j], z], [X[i], Y[j], z], [X[i], Y[j + 1], z], [s, Y[j + 1], z], c, m); s = null; } } }
  };
  // window set in an opening: reveals, frame, sashes, glass, sill and lintel. seed drives curtains and night lights
  DC.window = (M, h, z, wall, wm, trim, o = {}) => {
    const [x0, x1, y0, y1] = h, d = z - (o.deep || .16), f = o.fw || .07, fr = o.frame ?? 0xf1eee6, mid = (y0 + y1) / 2, seed = o.seed || 0;
    M.quad([x0, y0, z], [x0, y0, d], [x0, y1, d], [x0, y1, z], wall, wm); M.quad([x1, y0, d], [x1, y0, z], [x1, y1, z], [x1, y1, d], wall, wm); M.quad([x0, y1, d], [x1, y1, d], [x1, y1, z], [x0, y1, z], wall, wm); M.quad([x0, y0, z], [x1, y0, z], [x1, y0, d], [x0, y0, d], trim, 8);
    M.quad([x0, y0, d], [x1, y0, d], [x1, y1, d], [x0, y1, d], 0x8fa0ac, 16, [seed * 4, 0, seed * 4 + 1, 1]);
    const e = d + .035, q = (a, b, c2, d2, zz = e) => M.quad([a, c2, zz], [b, c2, zz], [b, d2, zz], [a, d2, zz], fr, 8);
    q(x0, x0 + f, y0, y1); q(x1 - f, x1, y0, y1); q(x0 + f, x1 - f, y1 - f, y1); q(x0 + f, x1 - f, y0, y0 + f); if (!o.single) q(x0 + f, x1 - f, mid - f * .4, mid + f * .4, e + .012);
    if (o.grid) for (let k = 1; k < o.grid; k++) { const a = x0 + (x1 - x0) * k / o.grid; q(a - .014, a + .014, y0 + f, y1 - f, e - .008); } if (o.rows) for (let k = 1; k < o.rows; k++) { const a = y0 + (y1 - y0) * k / o.rows; q(x0 + f, x1 - f, a - .014, a + .014, e - .008); }
    if (o.sill !== 0) M.box(x0 - .1, x1 + .1, y0 - .13, y0, z, z + .07, trim, o.tm ?? 2, 'FLRTD');
    if (o.lintel) M.box(x0 - .12, x1 + .12, y1, y1 + o.lintel, z - .01, z + .045, trim, o.tm ?? 2, 'FLRTD');
  };
})(typeof self !== 'undefined' ? self : globalThis);
// Solid footprints of the hand-built landmarks: x, y, half-width (east), half-depth (north), rotation. Used for collisions and tree clearing.
DC.LM = [
  [2271, 38, 34, 116, 0], [-123, 905, 26, 14, 0], [-178, 905, 30, 9, 0], [-62, 905, 38, 9, 0], [-301, 898, 46, 80, 0], [76, 899, 47, 80, 0], [0, 0, 9.5, 9.5, 0], [-1295, -23, 28, 40, 0], [-1254, -23, 13, 20.5, 0], [-114, -896, 30, 30, 0], [-114, -862, 17, 11, 0],
  [2675, 126, 60, 47, 0], [2655, -88, 68, 73, 0], [803, 205, 88, 46, 0], [1333, 203, 118, 40, 0], [1614, 203, 52, 38, 0], [805, -78, 67, 16, 0], [933, -144, 48, 48, 0], [684, -152, 36, 31, 0], [1062, -142, 36, 36, 0], [1331, -142, 105, 34, 0], [1617, -132, 50, 34, 0],
  [452, 191, 78, 34, 0], [221, 180, 32, 32, 0], [1067, 371, 52, 41, 0], [664, 513, 30, 48, 0], [2523, 902, 104, 48, -.36], [-1792, 691, 29, 96, 0], [-3086, 4554, 78, 24, 0], [3084, 4865, 30, 70, 0], [2415, -1830, 118, 105, 0], [1244, 957, 74, 62, 0], [1938, -2340, 82, 92, 0], [1945, -153, 46, 26, 0],
  [-3241, 1978, 20, 42, 0], [-708, 2234, 6, 6, 0], [5834, 2289, 14, 26, 0], [-1905, 3044, 18, 18, 0], [-57, 2700, 20, 26, 0], [-777, -353, 9, 7, 0], [4342, -2906, 10, 8, 0]];
DC.inLM = (x, y, pad) => { for (const l of DC.LM) { const dx = x - l[0], dy = y - l[1], r = Math.max(l[2], l[3]) * 1.5 + pad; if (dx > r || dx < -r || dy > r || dy < -r) continue; const c = Math.cos(l[4]), s = Math.sin(l[4]); if (Math.abs(dx * c + dy * s) < l[2] + pad && Math.abs(-dx * s + dy * c) < l[3] + pad) return true; } return false; };
DC.blocked = (x, y, pad = 0) => {
  const i = Math.floor(x / 256), j = Math.floor(y / 256);
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
    const c = DC.C.get(a * 4096 + b); if (!c) continue; const H = c.H;
    if (a === i && b === j || x - i * 256 < 14 || y - j * 256 < 14 || x - i * 256 > 242 || y - j * 256 > 242) for (let k = 0; k < H.length; k += 10) { const dx = x - H[k], dy = y - H[k + 1]; if (dx > 20 || dx < -20 || dy > 20 || dy < -20) continue; const cs = Math.cos(H[k + 2]), sn = Math.sin(H[k + 2]); if (Math.abs(dx * cs + dy * sn) < H[k + 4] / 2 + pad && Math.abs(-dx * sn + dy * cs) < H[k + 3] / 2 + pad) return true; }
    for (const q of c.B) {
      const r = q.r[0]; if (!q.bb) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]); x1 = Math.max(x1, r[k]); y0 = Math.min(y0, r[k + 1]); y1 = Math.max(y1, r[k + 1]); } q.bb = [x0, y0, x1, y1]; }
      const B = q.bb; if (x < B[0] - pad || y < B[1] - pad || x > B[2] + pad || y > B[3] + pad) continue; if (DC.inRing(r, x, y)) { let hole = false; for (let h = 1; h < q.r.length; h++) if (DC.inRing(q.r[h], x, y)) hole = true; if (!hole) return true; } if (pad && DC.project(r, x, y).d < pad) return true;
    }
  }
  return DC.inLM(x, y, pad);
};
