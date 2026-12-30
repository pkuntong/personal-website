// The trail: everything about the mountain's shape is a pure function of distance d and side offset u.
// The ridge wanders gently (rx); the trail switchbacks across the top of it (wv).
import { n1, n2, sm, h1, clamp } from './util.js';
export const GRADE = .40, SLOT = 84;
let seed = 1, p1 = 0, p2 = 0, p3 = 0; const memo = new Map();
export function setSeed(s) { memo.clear(); seed = s; p1 = h1(s, 1) * 6.28; p2 = h1(s, 2) * 6.28; p3 = h1(s, 3) * 6.28; }
export const getSeed = () => seed;
export const baseline = d => -GRADE * d;
const ramp = d => sm(15, 130, d);
const env = d => ramp(d) * (3.4 + (6.0 + 2.8 * sm(200, 2600, d)) * sm(.18, .58, n1(d / 135, seed + 17))); // how far the switchbacks swing
const weave = d => env(d) * Math.sin(d / 12.6 + 2.1 * Math.sin(d / 88 + p2) + p1);
export const wv = d => .42 * weave(d); // the trail's place on the ridge: the ridge itself takes most of each bend
export const rx = d => ramp(d) * (32 * Math.sin(d / 104 + p1) + 40 * Math.sin(d / 265 + p3)) + .58 * weave(d);
export const cx = d => rx(d) + wv(d);
export const cxd = d => cx(d + .5) - cx(d - .5);
export function curve(d) { const s = cxd(d); return (cx(d + 1.5) + cx(d - 1.5) - 2 * cx(d)) / 2.25 / Math.pow(1 + s * s, 1.5); }
export function feature(i) { let f = memo.get(i); if (!f) memo.set(i, f = make(i)); return f; }
function make(i) { // what waits in each stretch of trail
  if (i < 2) return { type: 'none' };
  const r = h1(i, seed + 40), d = i * SLOT + 22 + h1(i, seed + 41) * 38, v = h1(i, seed + 42);
  const wall = { type: 'wall', d: i * SLOT + 42, v, i, s: h1(i, seed + 44) < .5 ? -1 : 1, l: 17 + v * 10 }; if (i === 4 || (i > 4 && r > .30 && r < .44)) return wall;
  if (r < .30 || i === 3) { // jumps go on the straightest bit, with room to land
    let b = 9, bd = d; for (let x = i * SLOT + 11; x < i * SLOT + 66; x += 3) { let m = 0; const t0 = Math.atan(cxd(x - 4)); for (let k = 0; k <= 18; k += 3) m = Math.max(m, Math.abs(Math.atan(cxd(x + k)) - t0)); if (m < b) { b = m; bd = x; } }
    return b < .42 ? { type: 'kicker', d: bd, v, i } : wall;
  }
  return { type: r < .64 ? 'sheep' : r < .82 && i > 5 ? 'rocks' : 'hikers', d, v, i };
}
export function row(d) {
  const st = 1 - sm(60, 220, d), s0 = cxd(d), q = { d, cx: cx(d), wv: wv(d), cs: 1 / Math.sqrt(1 + s0 * s0), k: curve(d) }, E = env(d);
  q.base = -GRADE * d + 15 * (Math.sin(d / 190 + p2) - Math.sin(p2)) + ramp(d) * (15.5 * Math.sin(d / 54 + p3) + 1.0 * Math.sin(d / 23 + p1)) + .12 * Math.sin(d / 5.2);
  for (const s of [0, 1]) {
    const o = seed * 13 + s * 57, lean = n1(d / 135, seed * 13 + 5) * .8 + n1(d / 47, seed * 13 + 9) * .2;
    q['w' + s] = 3.0 + E * .44 + 6.5 * Math.pow(n1(d / 75, o), 1.7) + st * 5;
    q['s' + s] = .9 + .55 * n1(d / 110, o + 1);
    q['c' + s] = (s ? sm(.47, .40, lean) : sm(.51, .58, lean)) * (1 - st); // cliffs on one flank, woods on the other
    q['a' + s] = 0;
  }
  q.wh = 12 + 12 * n1(d / 13, seed + 7);
  q.tw = .13 + .26 * n1(d / 52, seed + 8) + Math.min(.24, Math.abs(q.k) * 4.5);
  q.gr = sm(.45, .75, n1(d / 66, seed + 9));
  q.f = null; q.wl = 0; const i = Math.floor(d / SLOT), f = feature(i); if (f.type === 'wall' && Math.abs(d - f.d) < f.l + 5) { q.wl = f.s; q.gr = Math.max(q.gr, .9 * sm(f.l + 5, f.l - 4, Math.abs(d - f.d))); } if (f.type === 'kicker') { q.f = f; const t = d - f.d; if (t > -10 && t < 5) q.tw = Math.max(q.tw, 1.15 * sm(-10, -7, t) * (1 - sm(2.5, 5, t))); }
  q.bm = q.f && Math.abs(d - q.f.d) < 11 ? 0 : clamp((Math.abs(q.k) - .012) * 34, 0, 1.15); q.bs = q.k > 0 ? -1 : 1;
  return q;
}
export function Hr(q, u) {
  const r0 = u + q.wv, s = r0 < 0 ? 0 : 1, a = r0 < 0 ? -r0 : r0, p = (u < 0 ? -u : u) * q.cs, w = q['w' + s], e = a > w ? a - w : 0, c = q['c' + s], wa = q['a' + s], x = q.cx + u;
  let y = q.base - .035 * a * Math.min(a, w) / w;
  if (e > 0) {
    const r = 6; y -= q['s' + s] * (e - r * (1 - Math.exp(-e / r)));
    if (c > 0) { y -= c * 28 * sm(0, 8, e + n2(x * .3, q.d * .3) * 3 - 1.2); y += c * (n2(x * .22 + 9, q.d * .22) - .5) * 5 * sm(1, 6, e) * (1 - sm(14, 30, e)); }
    if (wa > 0) y += wa * q.wh * sm(.3, 5.2, e + (n2(x * .35, q.d * .35) - .5) * 2) * (1 - sm(12, 42, e)) + wa * (n2(x * .5, q.d * .5) - .5) * 3 * sm(1, 4, e);
    y += (n2(x / 40, q.d / 40) * .6 + n2(x / 17 + 5, q.d / 17) * .4 - .5) * 24 * Math.min(1, e / 28);
  }
  if (p > 1) y += (n2(x / 7 + 3, q.d / 7) - .5) * 1.1 * sm(1, 7, p) + (n2(x / 3.1, q.d / 3.1) - .5) * .16 * sm(1, 3, p);
  y -= .16 * (1 - sm(q.tw * .55, q.tw * 1.5, p));
  if (q.bm > 0) { const o = u * q.cs * q.bs; if (o > 0) y += q.bm * sm(q.tw * .35, q.tw + 1.5, o) * (1 - sm(q.tw + 1.7, q.tw + 5, o)); else y -= q.bm * .16 * sm(0, 1.4, -o) * (1 - sm(1.4, 3.5, -o)); } // berms
  if (q.f) { const t = q.d - q.f.d; if (t > -8 && t < 2.4) { const hgt = 1.0 + q.f.v * .6; y += hgt * (t < 0 ? Math.pow((t + 8) / 8, 1.8) : 1 - t / 2.4) * (1 - sm(1.4, 2.6, p)); } }
  return y;
}
export const WALL = 4.3; // how close a rock wall stands to the middle of the trail
export const H = (d, u) => Hr(row(d), u);
