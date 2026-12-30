// People: twenty-one scanned-and-rigged adults from Microsoft's Rocketbox library, walking real motion capture.
// Every walker's place follows from the clock and the street it lives on, so nobody has to be remembered.
import { THREE, U, scene, mat } from './core.js';
import { readPack, sheets } from './pack.js';
import { Q } from './world.js';
import FINDS from './finds.js';
const DC = window.DC, hash = DC.hash, NB = 52;
export let ready = false; let D, geo, pools = [], T = 0; const lod = () => Q.name === 'Low' ? [0, 16, 70] : Q.name === 'Standard' ? [9, 34, 110] : [16, 52, 170];
const SKIN = `attribute vec4 bj,bw; attribute vec4 iA; attribute float iL; uniform highp sampler2D tAn;
mat4 bone(int b,int r){ vec4 x=texelFetch(tAn,ivec2(b*3,r),0),y=texelFetch(tAn,ivec2(b*3+1,r),0),z=texelFetch(tAn,ivec2(b*3+2,r),0); return mat4(x.x,y.x,z.x,0.,x.y,y.y,z.y,0.,x.z,y.z,z.z,0.,x.w,y.w,z.w,1.); }
mat4 pose(int r){ return bone(int(bj.x+.5),r)*bw.x+bone(int(bj.y+.5),r)*bw.y+bone(int(bj.z+.5),r)*bw.z+bone(int(bj.w+.5),r)*bw.w; }
mat4 sk;
`;
const SK0 = 'sk=pose(int(iA.x+.5))*(1.-iA.z)+pose(int(iA.y+.5))*iA.z;';
const FR = 'uniform highp sampler2DArray tPC,tPN; varying vec2 vPU; varying float vPG; flat varying float vPL;';
const FM = ` float ly=mod(vPL,32.); vec4 t=texture(tPC,vec3(vPU,ly)); bool hr=vPU.x>.5&&vPU.y>.6667; float vr=floor(vPL/32.); if(hr){ float al=(t.a-.42)/max(fwidth(t.a),.001)+.5; if(al<.05) discard; diffuseColor.a=clamp(al,0.,1.); }
 sT[0].xy=vPU; sB=t.rgb; vec3 n=texture(tPN,vec3(vPU,ly)).rgb*2.-1.; sN=vec3(n.xy*1.1,max(n.z,.35)); float sk=smoothstep(.10,.24,t.r-t.b)*smoothstep(.95,.6,t.r/max(t.g*2.6,.01)); sR=hr?.55:mix(.86,.52,sk*step(.6,vPU.y+.4*step(.86,vPU.y))); sB*=1.12; if(abs(ly-12.)<.5&&vPG>.4){ sB=vec3(.020,.016,.013)*(.7+1.2*t.g); sR=.6; } if(vr>.5&&!hr){ vec3 k=vr<1.5?vec3(.50,.54,.62):vr<2.5?vec3(1.10,.92,.70):vr<3.5?vec3(.52,.68,.58):vr<4.5?vec3(.82,.56,.50):vec3(.62,.72,1.02); float gy=dot(sB,vec3(.3,.55,.15)); sB=mix(sB,mix(vec3(gy),sB,.35)*k*1.15,(1.-smoothstep(.06,.20,t.r-t.b))*.95); }
 vec3 V=normalize(cameraPosition-vWP); float rim=pow(1.-max(dot(V,toWorldN(normalize(vNormal))),0.),3.); sB*=1.+.35*rim*(1.-sk);`;
let uAn = { value: null }, uPC = { value: null }, uPN = { value: null };
const VTX = SKIN + 'varying vec2 vPU; varying float vPG; flat varying float vPL;', VM = 'vPG=(bj.x>8.5&&bj.x<24.5||bj.x>27.5&&bj.x<43.5)?1.:0.; transformed=(sk*vec4(position,1.)).xyz; vPU=uv; vPL=iL;';
export const personMat = (an, key = '') => mat({ key: 'ppl' + key, shadowSide: THREE.DoubleSide, inst: 1, alphaToCoverage: true, vnorm: SK0 + ' objectNormal=mat3(sk)*objectNormal;' }, VTX, VM, FR, FM, { tAn: an, tPC: uPC, tPN: uPN });
export const personDepth = an => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.uniforms.tAn = an; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN).replace('#include <begin_vertex>', SK0 + '\n vec3 transformed=(sk*vec4(position,1.)).xyz;'); }; m.customProgramCacheKey = () => 'pdepth'; m.side = THREE.DoubleSide; return m; };
export class Folk { // instances of one person at one level of detail
  constructor(g, m, dm, n, cast = true) { const e = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) e.setAttribute(k, g.attributes[k]); e.setIndex(g.index); this.A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.L = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); e.setAttribute('iA', this.A); e.setAttribute('iL', this.L); this.m = new THREE.InstancedMesh(e, m, n); this.m.customDepthMaterial = dm; this.m.frustumCulled = false; this.m.count = 0; this.m.castShadow = cast; this.m.receiveShadow = true; this.n = n; this.k = 0; scene.add(this.m); }
  add(x, y, z, ry, s, r0, r1, f, layer) { if (this.k >= this.n) return; const o = this.k * 16, a = this.m.instanceMatrix.array, C = Math.cos(ry) * s, S = Math.sin(ry) * s; a[o] = C; a[o + 1] = 0; a[o + 2] = -S; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = s; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = S; a[o + 9] = 0; a[o + 10] = C; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1; const q = this.k * 4, b = this.A.array; b[q] = r0; b[q + 1] = r1; b[q + 2] = f; b[q + 3] = 0; this.L.array[this.k++] = layer; }
  end() { this.m.count = this.k; this.m.visible = this.k > 0; this.m.instanceMatrix.needsUpdate = this.A.needsUpdate = this.L.needsUpdate = true; this.k = 0; }
}
// ---- skeleton maths: clips hold each bone's turn relative to its parent
export const rig = {}; const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3();
export function matrixRow(A, row, P, R, rp, rq) { // P,R: posed positions and turns; rp,rq: at rest -> rows of the 3x4 skin matrix
  for (let b = 0; b < NB; b++) { qa.copy(R[b]).multiply(qb.copy(rq[b]).invert()); const { x, y, z, w } = qa, o = (row * NB * 3 + b * 3) * 4, q = rp[b], m00 = 1 - 2 * (y * y + z * z), m01 = 2 * (x * y - z * w), m02 = 2 * (x * z + y * w), m10 = 2 * (x * y + z * w), m11 = 1 - 2 * (x * x + z * z), m12 = 2 * (y * z - x * w), m20 = 2 * (x * z - y * w), m21 = 2 * (y * z + x * w), m22 = 1 - 2 * (x * x + y * y), p = P[b]; A[o] = m00; A[o + 1] = m01; A[o + 2] = m02; A[o + 3] = p.x - (m00 * q.x + m01 * q.y + m02 * q.z); A[o + 4] = m10; A[o + 5] = m11; A[o + 6] = m12; A[o + 7] = p.y - (m10 * q.x + m11 * q.y + m12 * q.z); A[o + 8] = m20; A[o + 9] = m21; A[o + 10] = m22; A[o + 11] = p.z - (m20 * q.x + m21 * q.y + m22 * q.z); }
}
function clips(raw) {
  const C = D.clips, I = new Int16Array(raw); let rows = 0; for (const k in C) { C[k].row = rows; rows += C[k].n; } const A = new Float32Array(NB * 3 * 4 * rows), P = [], R = []; for (let i = 0; i < NB; i++) { P.push(new THREE.Vector3()); R.push(new THREE.Quaternion()); }
  for (const g of ['m', 'f']) { const r = D.rest[g]; rig[g] = { rq: r.q.map(q => new THREE.Quaternion(q[1], q[2], q[3], q[0])), rp: r.p.map(p => new THREE.Vector3(...p)), par: D.par, off: [] }; for (let b = 0; b < NB; b++) { const p = D.par[b]; rig[g].off.push(p < 0 ? new THREE.Vector3() : rig[g].rp[b].clone().sub(rig[g].rp[p]).applyQuaternion(rig[g].rq[p].clone().invert())); } }
  for (const k in C) { const c = C[k], g = rig[k[0]]; for (let f = 0; f < c.n; f++) { const o = c.at / 2 + f * NB * 4; for (let b = 0; b < NB; b++) { const w = I[o + b * 4] / 32767, x = I[o + b * 4 + 1] / 32767, y = I[o + b * 4 + 2] / 32767, z = I[o + b * 4 + 3] / 32767, p = D.par[b]; R[b].set(x, y, z, w).normalize(); if (p < 0) P[b].fromArray(c.pel[f]); else { R[b].premultiply(R[p]); P[b].copy(g.off[b]).applyQuaternion(R[p]).add(P[p]); } } matrixRow(A, c.row + f, P, R, g.rp, g.rq); } }
  const t = new THREE.DataTexture(A, NB * 3, rows, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}
export async function load(low, tick) {
  const n = 21, sz = low ? [512, 768] : [1024, 1536], ids = [...Array(n).keys()]; let raw; [D, geo, raw, uPC.value, uPN.value] = await Promise.all([fetch('data/people.meta.json').then(r => r.json()), readPack('data/people.json', tick), fetch('data/clips.json').then(r => r.text()).then(DC.unpack), sheets(ids.map(i => `data/p/c${i}.webp`), ...sz, true, low ? 2 : 6), sheets(ids.map(i => `data/p/n${i}.webp`), sz[0] / 2, sz[1] / 2, false, 2)]); tick?.();
  if (raw.buffer) raw = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength); uAn.value = clips(raw); const m = personMat(uAn), dm = personDepth(uAn); for (const i of ids) pools.push([0, 1, 2].map(l => new Folk(geo[`p${i}_${l}`], m, dm, [10, 26, 40][l]))); ready = true;
}
export const geometry = (i, l) => geo[`p${i}_${l}`];
// ---------- who walks where
const SPORT = [19, 20], WORK = [0, 1, 2, 3, 4, 5, 15], CASUAL = [6, 7, 8, 9, 10, 11, 13, 14, 16, 17, 18];
const runs = new Map(); // street id -> stretches of clear pavement, and who uses them
function lay(id) {
  const r = DC.S.rows[id], p = r.p, out = []; if (r.hw < 2.6 || r.cls === 0) return out; let len = 0; const seg = []; for (let k = 0; k < p.length - 2; k += 2) { const dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1], L = Math.hypot(dx, dy) || 1e-6; seg.push([p[k], p[k + 1], dx / L, dy / L, len, L]); len += L; }
  const at = s => { let q = seg[0]; for (const e of seg) if (e[4] <= s) q = e; const t = s - q[4]; return [q[0] + q[2] * t, q[1] + q[3] * t, q[2], q[3]]; };
  for (const side of [-1, 1]) { const S0 = Math.max(2, r.sa * .8), S1 = len - Math.max(2, r.sb * .8); let a = null, pts = []; const flush = () => { if (pts.length > 4) { let L = 0; const q = pts.map((v, i) => { if (i) L += Math.hypot(v[0] - pts[i - 1][0], v[1] - pts[i - 1][1]); return [v[0], v[1], L]; }); const m = q[q.length >> 1], u = DC.zone(m[0], m[1], 0), f = DC.zone(m[0], m[1], 1); if (u + f > .22) { const busy = f > .5 ? .115 : u > .5 ? .040 : .016, n = L * busy * (r.cls <= 3 ? 1.35 : 1), c = Math.floor(n + hash(id, side, 41)); if (c) out.push({ q, L, n: c, f, key: id * 2 + (side > 0 ? 1 : 0) }); } } pts = []; };
    for (let s = S0; s <= S1; s += 3.2) { const e = at(s), br = DC.deck(e[0], e[1]) > -1e8, o = r.hw + (br ? 1.9 : 2.55), x = e[0] - e[3] * side * o, y = e[1] + e[2] * side * o; if (br ? DC.deck(x - e[3] * side * .6, y + e[2] * side * .6) < -1e8 : DC.blocked(x, y, .55) || DC.deck(x, y) > -1e8 || wet(x, y)) flush(); else pts.push([x, y]); } flush(); }
  return out;
}
export const wet = (x, y) => { for (const p of DC.G.get(Math.floor(x / 512) * 4096 + Math.floor(y / 512)) || []) if (p.k === 3 && DC.inRing(p.r[0], x, y)) { let o = true; for (let i = 1; i < p.r.length; i++) if (DC.inRing(p.r[i], x, y)) o = false; if (o) return true; } return false; };
const onRoad = (x, y) => { for (const p of DC.G.get(Math.floor(x / 512) * 4096 + Math.floor(y / 512)) || []) if (p.k === 1 && DC.inRing(p.r[0], x, y)) { let i = 1; for (; i < p.r.length; i++) if (DC.inRing(p.r[i], x, y)) break; if (i === p.r.length) return true; } return false; };
// groups who have stopped to look at something, and walkers on the paths the tour takes through the parks
const groups = [], trails = [];
export function settle(tour) {
  for (const T of tour) if (!/Bridge/i.test((T.s || '') + T.t) && /Mall|Pool|Basin|Mem/i.test(T.s || '') || ['National Mall', 'Reflecting Pool', 'Tidal Basin Trail'].includes(T.s)) { let L = 0; const q = T.p.map((v, i) => { if (i) L += Math.hypot(v[0] - T.p[i - 1][0], v[1] - T.p[i - 1][1]); return [v[0], v[1], L]; }); trails.push({ q, L, n: Math.min(90, Math.floor(L / 15)), f: 0, key: 9e6 + trails.length * 100, trail: 1 }); }
  FINDS.forEach((f, i) => { const n = 3 + Math.floor(hash(i, 5) * 6), g = []; for (let k = 0; k < n * 3 && g.length < n; k++) { const a = hash(i, k, 1) * 6.283, d = 3.5 + hash(i, k, 2) * 15, cx = f[0] + Math.cos(a) * d, cy = f[1] + Math.sin(a) * d, m = 1 + Math.floor(hash(i, k, 3) * 2.6); if (DC.blocked(cx, cy, 1) || onRoad(cx, cy) || wet(cx, cy)) continue; for (let j = 0; j < m; j++) { const b = j / m * 6.283 + hash(i, k, 7) * 6, rr = m > 1 ? .55 : 0, X = cx + Math.cos(b) * rr, Y = cy + Math.sin(b) * rr; g.push([X, Y, m > 1 ? Math.atan2(cy - Y, cx - X) : Math.atan2(f[1] - Y, f[0] - X) + (hash(i, k, 9) - .5), m > 1 ? 'talk' : hash(i, k, 11) < .45 ? 'text' : 'idle', hash(i, k, j + 20)]); } } if (g.length) groups.push([f[0], f[1], g]); });
}
const along = (q, L, s) => { let a = 0, b = q.length - 1; while (b - a > 1) { const m = (a + b) >> 1; q[m][2] <= s ? a = m : b = m; } const l = q[b][2] - q[a][2] || 1e-6, t = (s - q[a][2]) / l, dx = (q[b][0] - q[a][0]) / l, dy = (q[b][1] - q[a][1]) / l; return [q[a][0] + dx * l * t, q[a][1] + dy * l * t, dx, dy]; };
const who = (h, f) => { const L = h * 7 % 1 < (f > .5 ? .55 : .12) ? WORK : CASUAL; return L[Math.floor(h * 97 % 1 * L.length)]; };
let bx = 0, by = 0, br = 0; const O = [0, 0]; function dodge(x, y) { // people step out of the rider's way
  const dx = x - bx, dy = y - by, d = Math.hypot(dx, dy), R = 1.5; if (d > R || !br) { O[0] = x; O[1] = y; } else { const k = R / Math.max(d, .05); O[0] = bx + dx * k; O[1] = by + dy * k; } return O;
}
function put(i, x, y, a, clip, ph, d, s) { const g = D.f[i] ? 'f_' : 'm_', c = D.clips[g + clip], L = lod(); if (d > L[2]) return; let f = (ph - Math.floor(ph)) * c.n; const f0 = Math.floor(f) % c.n; dodge(x, y); pools[i][d < L[0] ? 0 : d < L[1] ? 1 : 2].add(O[0], DC.surf(O[0], O[1]) + (DC.deck(O[0], O[1]) > -1e8 ? .16 : .015), -O[1], a - Math.PI / 2, s, c.row + f0, c.row + (f0 + 1) % c.n, f - Math.floor(f), i + 32 * Math.floor(s * 7919 % 1 * 6)); }
function walkers(R, x, y, L, night) {
  for (let k = 0; k < R.n; k++) {
    const h = hash(R.key, k, 13); if (night > .5 && h * 31 % 1 > (R.f > .3 ? .6 : .35)) continue; const run = h * 57 % 1 < (R.trail ? .10 : .03), i = run ? SPORT[Math.floor(h * 991 % 1 * 2)] : who(hash(R.key, k, 17), R.f), g = D.f[i] ? 'f_' : 'm_', clip = run ? 'run' : h * 13 % 1 < .5 ? 'walk' : 'walk2', c = D.clips[g + clip], sp = c.dist / c.dur * (run ? .95 : .9 + h * 3 % 1 * .22), P = R.L * 2, S = (hash(R.key, k, 19) * P + T * sp) % P, fw = S < R.L ? 1 : -1, s = fw > 0 ? S : P - S; const e = along(R.q, R.L, s); if (Math.abs(e[0] - x) > L || Math.abs(e[1] - y) > L) continue; const d = Math.hypot(e[0] - x, e[1] - y); if (d > L) continue;
    const lat = R.trail ? (h * 17 % 1 < .5 ? -1 : 1) * (1.5 + h * 29 % 1 * 2.4) : (h * 17 % 1 - .5) * 1.25 + fw * .22, ends = Math.min(s, R.L - s), tw = ends < .7 ? (1 - ends / .7) * Math.PI / 2 : 0, near0 = s < R.L / 2; let a = Math.atan2(e[3] * fw, e[2] * fw) + tw * ((near0 ? fw < 0 : fw > 0) ? 1 : -1); put(i, e[0] - e[3] * lat, e[1] + e[2] * lat, a, clip, S / c.dist + h, d, .96 + h * 41 % 1 * .07);
    if (!run && h * 71 % 1 < .24) { const j = who(hash(R.key, k, 23), R.f), g2 = D.f[j] ? 'f_' : 'm_', c2 = D.clips[g2 + 'walk'], l2 = lat + (lat > 0 ? -.72 : .72); put(j, e[0] - e[3] * l2, e[1] + e[2] * l2, a, 'walk', S / c2.dist + h * 3, d, .95 + h * 43 % 1 * .08); } // walking with a friend
  }
}
export function update(dt, x, y, alt, rider) {
  if (!ready) return; T += dt; const L = lod()[2]; if (alt < 140) {
    [bx, by, br] = rider; const nt = U.night.value; for (const id of DC.nearStreets(x, y, L)) { let r = runs.get(id); if (!r) { if (runs.size > 4000) runs.clear(); runs.set(id, r = lay(id)); } for (const R of r) walkers(R, x, y, L, nt); } for (const R of trails) walkers(R, x, y, L, nt * .8);
    for (const [gx, gy, g] of groups) { if (Math.abs(gx - x) > L + 20 || Math.abs(gy - y) > L + 20) continue; for (const p of g) { if (nt > .5 && p[4] * 31 % 1 > .5) continue; const d = Math.hypot(p[0] - x, p[1] - y), i = p[4] < .3 ? who(p[4] * 3.1, 1) : CASUAL[Math.floor(p[4] * 77 % 1 * CASUAL.length)], c = D.clips[(D.f[i] ? 'f_' : 'm_') + p[3]]; put(i, p[0], p[1], p[2], p[3], T / c.dur + p[4] * 9, d, .96 + p[4] * 13 % 1 * .07); } }
  } for (const p of pools) p.forEach(q => q.end());
}
