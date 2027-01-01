// Motion helpers. Everything here gives the same curve at 30, 60 or 120 frames a second.
import * as T from './lib/three.module.min.js';
/** how far to close a gap in dt, at rate k per second */
export const ap = (k, dt) => 1 - Math.exp(-k * dt);
/** critically damped follow: o[x] chases to, o[x+'_'] holds the speed */
export function follow(o, x, to, time, dt) { const w = 2 / time, e = w * dt, k = 1 / (1 + e + .48 * e * e + .235 * e * e * e), v = x + '_', c = o[x] - to, t = ((o[v] || 0) + w * c) * dt; o[v] = ((o[v] || 0) - w * t) * k; o[x] = to + (c + t) * k; return o[x]; }
/** a curve through keys without stopping at each one (monotone cubic) */
export function track(a) { const n = a.length, s = [], m = []; for (let i = 0; i < n - 1; i++) s.push((a[i + 1][1] - a[i][1]) / (a[i + 1][0] - a[i][0] || 1e-6)); for (let i = 0; i < n; i++) m.push(i === 0 || i === n - 1 ? 0 : s[i - 1] * s[i] <= 0 ? 0 : 2 * s[i - 1] * s[i] / (s[i - 1] + s[i])); return t => { if (t <= a[0][0]) return a[0][1]; for (let i = 1; i < n; i++) if (t <= a[i][0]) { const h = a[i][0] - a[i - 1][0] || 1e-6, u = (t - a[i - 1][0]) / h, q = u * u, c = q * u; return (2 * c - 3 * q + 1) * a[i - 1][1] + (c - 2 * q + u) * h * m[i - 1] + (3 * q - 2 * c) * a[i][1] + (c - q) * h * m[i]; } return a[n - 1][1]; }; }
// scratch objects handed round in a ring, so a frame makes no garbage for the phone to stop and collect
const VN = 192, QN = 128, vs = Array.from({ length: VN }, () => new T.Vector3()), qs = Array.from({ length: QN }, () => new T.Quaternion()), es = Array.from({ length: 8 }, () => new T.Euler()); let vi = 0, qi = 0, ei = 0;
export const tv = (x = 0, y = 0, z = 0) => vs[vi = (vi + 1) % VN].set(x, y, z), tq = () => qs[qi = (qi + 1) % QN].identity(), te = (x, y, z, o = 'XYZ') => es[ei = (ei + 1) % 8].set(x, y, z, o);
