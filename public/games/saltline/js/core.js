// Shared renderer state, quality tiers, geometry batching and the material patches
// (sky-matched haze, sky-visibility AO, city-wide sun shadows, street-lamp light, planar reflections).
import * as THREE from 'three';
export { THREE };

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export function rng(seed) {
  let s = seed >>> 0;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(f.range(a, b + 1));
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  return f;
}

// ---------- quality ----------
const coarse = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1 && /Mac|iPad|iPhone|Android/.test(navigator.platform + navigator.userAgent) && !matchMedia('(any-pointer: fine)').matches;
export const isTouch = coarse;
export const TIERS = {
  low:    { treeR: 0, px: 1.0, minScale: .55, heroLod: 1, photo: 512, cube: 0, shadow: 1024, shadowR: 45, refl: 0,   ao: false, msaa: 0, tex: 256, map: 512,  cars: 22, peds: 22, trees: .6, physical: false, bloom: true,  rays: false, far: 2200 },
  medium: { grass: 9000, grassR: 11, treeR: 20, px: 2, minScale: .45, start: .72, heroLod: 0, photo: 512, cube: 96, shadow: 2048, shadowR: 46, refl: 360, ao: true, msaa: 4, tex: 512, map: 1024, cars: 36, peds: 38, trees: .85, physical: false, bloom: true, rays: true,  far: 3000 },
  high:   { grass: 44000, grassR: 18, treeR: 52, heroLod: 0, photo: 1024, cube: 128, px: 1.75, minScale: .55, shadow: 2048, shadowR: 62, refl: 448, ao: true,  msaa: 4, tex: 512, map: 1024, cars: 58, peds: 76, trees: 1,   physical: true,  bloom: true,  rays: true,  far: 4000 },
  ultra:  { grass: 60000, grassR: 24, treeR: 80, heroLod: 0, photo: 1024, cube: 256, px: 2.0, minScale: .7,  shadow: 4096, shadowR: 75, refl: 720, ao: true,  msaa: 4, tex: 512, map: 1024, cars: 60, peds: 96, trees: 1,   physical: true,  bloom: true,  rays: true,  far: 4000 },
};
let saved = null; try { saved = localStorage.getItem('saltline.quality'); } catch (e) {}
const q = new URLSearchParams(location.search).get('q');
export const tierName = TIERS[q] ? q : TIERS[saved] ? saved : coarse ? 'medium' : 'high';
export const Q = TIERS[tierName];

// ---------- shared uniforms ----------
const dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); dummy.needsUpdate = true;
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
export const MAPO = new THREE.Vector2(-700, -520), MAPS = 1640;   // world window covered by the baked city maps
export const U = {
  uTime: { value: 0 }, uWet: { value: 1 }, uNight: { value: 0 }, uLights: { value: 0 }, uLitFrac: { value: .2 },
  uSkyLUT: { value: black }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) },
  uFogDen: { value: .00042 }, uRefl: { value: black }, uReflOn: { value: 0 }, uReflMat: { value: new THREE.Matrix4() },
  uAOMap: { value: dummy }, uLampMap: { value: black }, uShadMap: { value: black }, uShadOn: { value: 0 },
  uMapO: { value: MAPO }, uMapS: { value: MAPS }, uHaze: { value: 1 }, uNoise: { value: black },
  uFacA: { value: null }, uFacB: { value: null }, uGrA: { value: null }, uGrB: { value: null }, uPhA: { value: null }, uPhB: { value: null }, uCube: { value: null }, uCubeOn: { value: 0 }, uCubeP: { value: new THREE.Vector3() }, uCamP: { value: new THREE.Vector3() }, uTreeR: { value: 0 },
};

const COMMON = /* glsl */`
varying vec3 vW;
uniform float uTime,uWet,uNight,uLights,uLitFrac,uFogDen,uReflOn,uMapS,uShadOn,uHaze;
uniform vec3 uSunDir,uSunCol; uniform vec2 uMapO; uniform mat4 uReflMat;
uniform sampler2D uSkyLUT,uRefl,uAOMap,uLampMap,uShadMap,uNoise;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 skyAt(vec3 d){float v=.5+.5*sign(d.y)*sqrt(abs(d.y));return texture2D(uSkyLUT,vec2(atan(d.z,d.x)*.15915494+.5,v)).rgb;}
vec2 cityUV(vec2 p){return (p-uMapO)/uMapS;}
float inCity(vec2 c){vec2 q=abs(c-.5);return step(max(q.x,q.y),.499);}
`;
const LIGHTS_END = /* glsl */`
{ vec2 cuv=cityUV(vW.xz); float ic=inCity(cuv);
  vec3 wn=inverseTransformDirection(normal,viewMatrix);
  float ao=mix(1.,texture2D(uAOMap,cuv).r,ic);
  float occ=mix(ao,1.,smoothstep(1.,55.,vW.y));
  occ*=mix(1.,.62+.38*wn.y,.5*step(-1.,wn.y));
  reflectedLight.indirectDiffuse*=occ;
  vec3 rr=reflect(normalize(vW-cameraPosition),wn);
  reflectedLight.indirectSpecular*=mix(occ,1.,.25)*mix(mix(.3,1.,smoothstep(-.12,.4,rr.y+vW.y/170.)),1.,1.-ic);
  float sh=1.;
  if(uShadOn>.5){ vec2 su=cityUV(vW.xz+wn.xz*3.2); float hS=texture2D(uShadMap,su).r; sh=mix(1.,smoothstep(-3.,1.5,vW.y-hS),inCity(su)); }
  reflectedLight.directDiffuse*=sh; reflectedLight.directSpecular*=sh;
  vec3 lamp=texture2D(uLampMap,cuv).rgb*ic; lamp*=lamp; lamp=lamp/(1.+1.5*lamp)*uLights*7.*(1.-smoothstep(3.,15.,vW.y))*(.5+.5*wn.y);
  reflectedLight.directDiffuse+=lamp*material.diffuseColor;
}
`;
const FOG = /* glsl */`
{ vec3 vv=vW-cameraPosition; float d=length(vv); vec3 dir=vv/max(d,.001);
  float hh=max(vW.y,0.)*.5+cameraPosition.y*.5; float f=1.-exp(-d*uFogDen*uHaze*exp(-hh*.006));
  vec3 fc=mix(skyAt(normalize(vec3(dir.x,.14,dir.z))),skyAt(normalize(vec3(dir.x,max(dir.y,.03),dir.z))),smoothstep(400.,2600.,d))*.92;
  gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,clamp(f,0.,1.)); }
`;
export function patch(mat, o = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;\nuniform float uTime;\n${o.vPars || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vNormal || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vBegin || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w_=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          w_=instanceMatrix*w_;
        #endif
        vW=(modelMatrix*w_).xyz; }\n${o.vEnd || ''}`);
    let f = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\n${o.fPars || ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LIGHTS_END}\n${o.fLights || ''}`)
      .replace('#include <fog_fragment>', FOG);
    if (o.fColor) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n${o.fColor}`);
    if (o.fRough) f = f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.fRough}`);
    if (o.fNormal) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.fNormal}`);
    if (o.fEmis) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.fEmis}`);
    if (o.fPhys) f = f.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${o.fPhys}`);
    if (o.fOut) f = f.replace('#include <opaque_fragment>', `${o.fOut}\n#include <opaque_fragment>`);
    s.fragmentShader = f;
    if (o.debug) console.log(f);
  };
  mat.customProgramCacheKey = () => o.key || 'plain';
  return mat;
}

// ---------- geometry batching ----------
export class Batch {
  constructor(extra = {}) { this.p = []; this.n = []; this.u = []; this.i = []; this.size = extra; this.ex = {}; this.cur = {}; for (const k in extra) { this.ex[k] = []; this.cur[k] = new Array(extra[k]).fill(0); } }
  set(k, ...v) { this.cur[k] = v; return this; }
  v(x, y, z, nx, ny, nz, u = 0, v = 0) {
    const id = this.p.length / 3; this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v);
    for (const k in this.size) for (let i = 0; i < this.size[k]; i++) this.ex[k].push(this.cur[k][i]);
    return id;
  }
  // a,b,c,d counter-clockwise seen from the normal side
  quad(a, b, c, d, n, uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const i = this.v(...a, ...n, uv[0], uv[1]); this.v(...b, ...n, uv[2], uv[3]); this.v(...c, ...n, uv[4], uv[5]); this.v(...d, ...n, uv[6], uv[7]);
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(a, b, c, n) { const i = this.v(...a, ...n); this.v(...b, ...n); this.v(...c, ...n); this.i.push(i, i + 1, i + 2); }
  flat(x0, x1, z0, z1, y, up = 1) { up > 0 ? this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0]) : this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0]); }
  box(x0, x1, y0, y1, z0, z1, skip = '') {
    if (!skip.includes('t')) this.flat(x0, x1, z0, z1, y1);
    if (!skip.includes('b')) this.flat(x0, x1, z0, z1, y0, -1);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
  }
  // rotated box: centre, half sizes, yaw
  rbox(cx, cy, cz, hx, hy, hz, yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c], N = (x, z) => [x * c + z * s, 0, -x * s + z * c];
    this.quad(P(-hx, hy, hz), P(hx, hy, hz), P(hx, hy, -hz), P(-hx, hy, -hz), [0, 1, 0]);
    this.quad(P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, -hy, hz), P(-hx, -hy, hz), [0, -1, 0]);
    this.quad(P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz), N(0, 1));
    this.quad(P(hx, -hy, -hz), P(-hx, -hy, -hz), P(-hx, hy, -hz), P(hx, hy, -hz), N(0, -1));
    this.quad(P(hx, -hy, hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(hx, hy, hz), N(1, 0));
    this.quad(P(-hx, -hy, -hz), P(-hx, -hy, hz), P(-hx, hy, hz), P(-hx, hy, -hz), N(-1, 0));
  }
  // tapered tube between two points
  tube(a, b, r0, r1 = r0, seg = 8, cap = true) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), D = B.clone().sub(A).normalize();
    const X = Math.abs(D.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), S = new THREE.Vector3().crossVectors(X, D).normalize(), T = new THREE.Vector3().crossVectors(D, S);
    const st = this.p.length / 3;
    for (let k = 0; k <= seg; k++) { const an = k / seg * TAU, c = Math.cos(an), s = Math.sin(an), n = [S.x * c + T.x * s, S.y * c + T.y * s, S.z * c + T.z * s];
      this.v(A.x + n[0] * r0, A.y + n[1] * r0, A.z + n[2] * r0, ...n, k / seg, 0); this.v(B.x + n[0] * r1, B.y + n[1] * r1, B.z + n[2] * r1, ...n, k / seg, 1); }
    for (let k = 0; k < seg; k++) { const i = st + k * 2; this.i.push(i, i + 2, i + 3, i, i + 3, i + 1); }
    if (cap) { const c = this.v(B.x, B.y, B.z, D.x, D.y, D.z), r = this.p.length / 3; for (let k = 0; k <= seg; k++) { const an = k / seg * TAU, cc = Math.cos(an), s = Math.sin(an); this.v(B.x + (S.x * cc + T.x * s) * r1, B.y + (S.y * cc + T.y * s) * r1, B.z + (S.z * cc + T.z * s) * r1, D.x, D.y, D.z); } for (let k = 0; k < seg; k++) this.i.push(c, r + k, r + k + 1); }
  }
  cyl(x, z, y0, y1, r0, r1 = r0, seg = 10, cap = true) { this.tube([x, y0, z], [x, y1, z], r0, r1, seg, cap); }
  dome(x, y, z, r, ry = r, seg = 12, rings = 5) {
    const st = this.p.length / 3;
    for (let j = 0; j <= rings; j++) { const a = j / rings * Math.PI / 2; for (let k = 0; k <= seg; k++) { const b = k / seg * TAU, cx = Math.cos(a) * Math.cos(b), cz = -Math.cos(a) * Math.sin(b), cy = Math.sin(a); this.v(x + cx * r, y + cy * ry, z + cz * r, cx, cy, cz); } }
    for (let j = 0; j < rings; j++) for (let k = 0; k < seg; k++) { const i = st + j * (seg + 1) + k; this.i.push(i, i + 1, i + seg + 2, i, i + seg + 2, i + seg + 1); }
  }
  get empty() { return !this.i.length; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    for (const k in this.size) g.setAttribute(k, new THREE.Float32BufferAttribute(this.ex[k], this.size[k]));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); return g;
  }
}

// General "detail" material: vertex colour + (roughness, metalness, emissive) per vertex.
export function detailMaterial(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, envMapIntensity: 1, side: opts.side || THREE.FrontSide });
  return patch(m, {
    key: 'detail' + (opts.side || 0) + (opts.key || ''),
    vPars: `attribute vec3 aCol; attribute vec3 aRM; varying vec3 vCol2; varying vec3 vRM; varying vec3 vObj; ${opts.vPars || ''}`,
    vBegin: `vCol2=aCol; vRM=aRM; vObj=position; ${opts.vBegin || ''}`,
    fPars: `varying vec3 vCol2; varying vec3 vRM; varying vec3 vObj;`,
    fColor: `{float g=h21(floor(vW.xz*3.+vW.y*7.)); float n1=texture2D(uNoise,vW.xz*.07+vW.y*.11).r; diffuseColor.rgb=vCol2*(.86+.28*n1);}`,
    fRough: `roughnessFactor=vRM.x; metalnessFactor=vRM.y;`,
    fEmis: `totalEmissiveRadiance=vCol2*max(vRM.z,0.)*(vRM.z>20.?1.:uLights); if(vRM.z<0.) totalEmissiveRadiance=vCol2*(-vRM.z)*(.15+uLights)*step(.5,fract(uTime*.6));`,
  });
}
export const newDetail = () => new Batch({ aCol: 3, aRM: 3 });

export class Hash2D { // spatial hash of axis-aligned colliders
  constructor(cs = 24) { this.cs = cs; this.m = new Map(); this.all = []; }
  key(i, j) { return (i + 500) * 1000 + j + 500; }
  add(c) { this.all.push(c); const s = this.cs; for (let i = Math.floor(c.x0 / s); i <= Math.floor(c.x1 / s); i++) for (let j = Math.floor(c.z0 / s); j <= Math.floor(c.z1 / s); j++) { const k = this.key(i, j); let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(c); } return c; }
  near(x, z, r, out = []) { out.length = 0; const s = this.cs; for (let i = Math.floor((x - r) / s); i <= Math.floor((x + r) / s); i++) for (let j = Math.floor((z - r) / s); j <= Math.floor((z + r) / s); j++) { const a = this.m.get(this.key(i, j)); if (a) for (const c of a) if (!out.includes(c)) out.push(c); } return out; }
  // segment test, returns fraction 0..1 of first hit (1 = clear)
  ray(x0, y0, z0, x1, y1, z1, hardOnly) {
    let best = 1; const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / this.cs * 2)), seen = new Set();
    for (let k = 0; k <= n; k++) { const x = x0 + dx * k / n, z = z0 + dz * k / n; const a = this.m.get(this.key(Math.floor(x / this.cs), Math.floor(z / this.cs))); if (!a) continue;
      for (const c of a) { if (seen.has(c) || hardOnly && c.soft) continue; seen.add(c); let t0 = 0, t1 = best; const ax = [[x0, dx, c.x0, c.x1], [y0, dy, c.y0 || -5, c.h], [z0, dz, c.z0, c.z1]]; let ok = true;
        for (const [o, d, lo, hi] of ax) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { ok = false; break; } } else { let a = (lo - o) / d, b = (hi - o) / d; if (a > b) { const t = a; a = b; b = t; } t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { ok = false; break; } } }
        if (ok && t0 < best) best = t0; } }
    return best;
  }
}
