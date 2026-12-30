// Every surface is generated at load: facades, street materials, foliage and signs. No downloaded images.
import { THREE, rng, clamp, smooth, Q, U } from './core.js';

const NS = 256;
function tileNoise(seed, base, oct) { // tileable fbm, 0..1
  const out = new Float32Array(NS * NS); let amp = 1, sum = 0; const r = rng(seed);
  for (let o = 0, f = base; o < oct; o++, f *= 2, amp *= .5) {
    const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = r(); sum += amp;
    for (let y = 0; y < NS; y++) { const gy = y / NS * f, y0 = gy | 0, ty = smooth(0, 1, gy - y0), ya = (y0 % f) * f, yb = ((y0 + 1) % f) * f;
      for (let x = 0; x < NS; x++) { const gx = x / NS * f, x0 = gx | 0, tx = smooth(0, 1, gx - x0), xa = x0 % f, xb = (x0 + 1) % f;
        out[y * NS + x] += amp * ((g[ya + xa] * (1 - tx) + g[ya + xb] * tx) * (1 - ty) + (g[yb + xa] * (1 - tx) + g[yb + xb] * tx) * ty); } }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum; return out;
}
const N1 = tileNoise(11, 4, 6), N2 = tileNoise(23, 32, 3), N3 = tileNoise(37, 8, 5);
const nz = (n, u, v) => n[(((v * NS) | 0) & 255) * NS + (((u * NS) | 0) & 255)];

export function noiseTexture() {
  const d = new Uint8Array(NS * NS * 4); const N4 = tileNoise(53, 16, 4);
  for (let i = 0; i < NS * NS; i++) { d[i * 4] = N1[i] * 255; d[i * 4 + 1] = N2[i] * 255; d[i * 4 + 2] = N3[i] * 255; d[i * 4 + 3] = N4[i] * 255; }
  const t = new THREE.DataTexture(d, NS, NS); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.uNoise.value = t; return t;
}

function arrayTex(layers, S, fn, amps) {
  const A = new Uint8Array(S * S * 4 * layers), B = new Uint8Array(S * S * 4 * layers), H = new Float32Array(S * S), o = { h: 0, r: 0, g: 0, b: 0, ro: 1, a: 0 };
  for (let l = 0; l < layers; l++) {
    const off = l * S * S * 4;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      o.h = 0; o.ro = .9; o.a = 0; fn(l, (x + .5) / S, (y + .5) / S, o); const i = y * S + x, k = off + i * 4; H[i] = o.h;
      A[k] = clamp(o.r, 0, 1) * 255; A[k + 1] = clamp(o.g, 0, 1) * 255; A[k + 2] = clamp(o.b, 0, 1) * 255; A[k + 3] = clamp(o.a, 0, 1) * 255; B[k + 2] = clamp(o.ro, 0, 1) * 255; B[k + 3] = clamp(o.h, 0, 1) * 255;
    }
    const amp = amps[l] * S / 512;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = off + (y * S + x) * 4;
      const dx = (H[y * S + (x + 1) % S] - H[y * S + (x + S - 1) % S]) * amp, dy = (H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x]) * amp, q = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      B[k] = (-dx * q * .5 + .5) * 255; B[k + 1] = (-dy * q * .5 + .5) * 255; }
  }
  const mk = (d, srgb) => { const t = new THREE.DataArrayTexture(d, S, S, layers); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  return [mk(A, true), mk(B, false)];
}

const st = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const inRect = (x, y, x0, x1, y0, y1, e = .008) => Math.min(st(x0 - e, x0 + e, x), 1 - st(x1 - e, x1 + e, x), st(y0 - e, y0 + e, y), 1 - st(y1 - e, y1 + e, y));
const C = (o, r, g, b, m = 1) => { o.r = r * m; o.g = g * m; o.b = b * m; };
const mixC = (o, r, g, b, t) => { o.r += (r - o.r) * t; o.g += (g - o.g) * t; o.b += (b - o.b) * t; };

// Facade tiles: 2 bays x 2 floors. a = window mask (interiors are ray-traced behind it).
export const FAC = { GLASS: 0, PUNCH: 1, BRICK: 2, STUCCO: 3, RIBBON: 4, STONE: 5, METAL: 6, BRONZE: 7, SHOP: 8, PLASTER: 9 };
function facade(l, uu, vv, o) {
  const U2 = uu * 2, V2 = vv * 2, u = U2 % 1, v = V2 % 1, cu = U2 | 0, cv = V2 | 0, n1 = nz(N1, uu, vv), n2 = nz(N2, uu * 2, vv * 2), n3 = nz(N3, uu, vv), stain = nz(N3, uu * 3, vv * .4);
  let w;
  switch (l) {
    case 0: { // curtain wall
      const mull = Math.max(1 - st(.0, .022, Math.min(u, 1 - u)), 1 - st(0, .02, Math.abs(v - .24)), 1 - st(0, .014, Math.min(v, 1 - v)), (1 - st(0, .012, Math.abs(u - .5))) * .8);
      w = v > .24 ? 1 : 0; C(o, .30, .35, .39, .8 + n1 * .3); o.ro = .22; o.h = .5; if (w) { o.h = .42; o.ro = .06; } if (mull > .4) { C(o, .55, .57, .59); o.ro = .35; o.h = .5 + mull * .5; w = 0; } o.a = w; break; }
    case 1: { // concrete, punched windows
      const win = inRect(u, v, .17, .83, .27, .86), rim = inRect(u, v, .13, .87, .22, .9); C(o, .70, .68, .64, .78 + n1 * .28 + (stain - .5) * .22); o.ro = .92; o.h = .72 + n2 * .05;
      const form = Math.min(Math.abs(v - .1), Math.abs(u - .0), Math.abs(u - 1)); if (form < .006) { o.h -= .1; mixC(o, .3, .3, .3, .4); }
      if (rim > .5) { o.h = .86; } if (win > .5) { o.h = .15; o.ro = .07; const fr = Math.min(u - .17, .83 - u, v - .27, .86 - v), mid = Math.abs(u - .5); if (fr < .022 || mid < .012) { C(o, .16, .17, .18); o.ro = .4; o.h = .3; } else { o.a = 1; C(o, .2, .22, .24); } } break; }
    case 2: { // brick
      const rows = 20, cols = 10, ry = v * rows, row = ry | 0, bx = u * cols + (row & 1) * .5, fx = bx % 1, fy = ry % 1, id = ((bx | 0) % cols) * 7.3 + row * 3.7 + cu * 31 + cv * 57, rnd = Math.abs(Math.sin(id * 12.9898) * 43758.5453) % 1, m = Math.min(fx * .9, (1 - fx) * .9, fy * .5, (1 - fy) * .5), mort = st(.02, .055, m);
      C(o, .56, .26, .19, .66 + rnd * .5 + (n2 - .5) * .3); mixC(o, .62, .57, .52, 1 - mort); o.h = .55 + mort * .12 + rnd * .03; o.ro = .93; const g = (stain - .5) * .35; o.r -= g * .4; o.g -= g * .3; o.b -= g * .25;
      const sill = inRect(u, v, .2, .8, .2, .26), lint = inRect(u, v, .2, .8, .84, .92); if (sill > .5 || lint > .5) { C(o, .78, .74, .67, .85 + n1 * .2); o.ro = .68; o.h = sill > .5 ? .95 : .78; }
      if (inRect(u, v, .26, .74, .26, .84) > .5) { const fr = Math.min(u - .26, .74 - u, v - .26, .84 - v), mid = Math.min(Math.abs(v - .55) * .8, Math.abs(u - .5) * 1.4); o.h = .18; o.ro = .07; if (fr < .024 || mid < .011) { C(o, .82, .80, .75); o.ro = .55; o.h = .34; } else { o.a = 1; C(o, .2, .22, .24); } } break; }
    case 3: { // stucco apartments
      C(o, .88, .85, .79, .84 + n1 * .2 + (stain - .5) * .14); o.ro = .95; o.h = .7 + n2 * .04; if (inRect(u, v, .14, .86, .06, .84) > .5) { const fr = Math.min(u - .14, .86 - u, v - .06, .84 - v), mid = Math.abs(u - .5); o.h = .2; o.ro = .06; if (fr < .022 || mid < .014) { C(o, .25, .27, .28); o.ro = .4; o.h = .36; } else { o.a = 1; C(o, .2, .22, .24); } } if (v > .965) { o.h = .4; mixC(o, .4, .38, .35, .5); } break; }
    case 4: { // ribbon windows
      C(o, .80, .81, .80, .88 + n1 * .14 + (stain - .5) * .16); o.ro = .5; o.h = .7; if (Math.min(u, 1 - u) < .005 && v < .34) { o.h = .5; mixC(o, .3, .3, .3, .6); } if (v > .34 && v < .88) { o.h = .25; o.ro = .06; const m = Math.min(Math.abs(u % .3333), .3333 - u % .3333), fr = Math.min(v - .34, .88 - v); if (m < .012 || fr < .02) { C(o, .2, .21, .22); o.ro = .4; o.h = .42; } else { o.a = 1; C(o, .2, .22, .24); } } break; }
    case 5: { // limestone with pilasters
      const crs = v * 5 % 1, j = Math.min(crs, 1 - crs); C(o, .79, .73, .62, .8 + n1 * .24 + (stain - .5) * .2); o.ro = .9; o.h = .62 + n2 * .04; const pil = u < .11 || u > .89; if (pil) { o.h = .92; if (j < .035) o.h = .8; } else if (v < .22) { const a = Math.abs(Math.sin((u - .11) / .78 * Math.PI * 4)); o.h = .66 + a * .12; }
      if (inRect(u, v, .22, .78, .24, .88) > .5) { const fr = Math.min(u - .22, .78 - u, v - .24, .88 - v), mid = Math.min(Math.abs(u - .5), Math.abs(v - .68)); o.h = .12; o.ro = .07; if (fr < .02 || mid < .01) { C(o, .22, .2, .17); o.h = .28; o.ro = .5; } else { o.a = 1; C(o, .2, .22, .24); } } else if (inRect(u, v, .18, .82, .2, .92) > .5) o.h = .82; break; }
    case 6: { // corrugated metal
      const rib = Math.sin(U2 * Math.PI * 2 * 10) * .5 + .5; C(o, .66, .69, .70, .75 + n1 * .3); const rust = st(.56, .78, nz(N1, uu * 2, vv * .7)); mixC(o, .42, .24, .14, rust * .7); o.h = .4 + rib * .4; o.ro = .55 + rust * .35; break; }
    case 7: { // bronze fins
      const f = u * 4 % 1, fin = 1 - st(.05, .09, Math.min(f, 1 - f)); C(o, .36, .29, .22, .8 + n1 * .3); o.ro = .32; o.h = .3; if (v > .2) { o.a = 1; o.h = .25; o.ro = .06; C(o, .2, .22, .24); } if (fin > .5) { o.a = 0; C(o, .44, .35, .26); o.ro = .34; o.h = .95; } if (Math.abs(v - .2) < .012) { o.a = 0; C(o, .3, .24, .19); o.h = .5; } break; }
    case 8: { // storefront
      C(o, .3, .3, .31, .85 + n1 * .25); o.ro = .5; o.h = .7; if (v < .09) { C(o, .32, .31, .30, .8 + n1 * .4); o.ro = .7; } if (inRect(u, v, .045, .955, .09, .74) > .5) { const fr = Math.min(u - .045, .955 - u, v - .09, .74 - v), dr = cu === 1 && u > .33 && u < .67, mid = cu === 1 ? Math.min(Math.abs(u - .33), Math.abs(u - .67), dr ? Math.min(Math.abs(v - .57), v < .57 ? Math.abs(u - .5) + .001 : 9) : 9) : Math.abs(u - .5); o.h = .3; if (dr && v < .55 && v > .27 && v < .40 && Math.abs(Math.abs(u - .5) - .022) < .006) { C(o, .75, .74, .70); o.ro = .25; o.h = .8; } else if (fr < .012 || mid < .008 || dr && v < .145) { C(o, .1, .1, .11); o.ro = .35; o.h = .5; } else { o.a = 1; o.ro = .05; C(o, .2, .22, .24); } } if (v > .77 && v < .97) { o.h = .85; C(o, .24, .24, .25); } break; }
    default: { C(o, .72, .71, .68, .74 + n1 * .3 + (stain - .5) * .4); o.ro = .95; o.h = .6 + n2 * .1; }
  }
}
export const GR = { ASPHALT: 0, PAVE: 1, GRASS: 2, SAND: 3, CONC: 4, PLAZA: 5, ROCK: 6 };
function ground(l, u, v, o) {
  const n1 = nz(N1, u, v), n2 = nz(N2, u * 2, v * 2), n3 = nz(N3, u, v), sp = nz(N2, u * 5 + .3, v * 5 + .7);
  switch (l) {
    case 0: { const g = .15 + (n2 - .5) * .1 + (sp - .5) * .16 + (n1 - .5) * .07; C(o, g, g, g * 1.03); const cr = Math.abs(nz(N1, u + .37, v + .11) - .5); if (cr < .006 && n3 > .5) { mixC(o, .03, .03, .03, .7); o.h = -.1; } else o.h = .5 + (sp - .5) * .5; o.ro = .84 + (n2 - .5) * .14; break; }
    case 1: { const c = 4, fx = u * c % 1, r = v * c * 2 | 0, fy = v * c * 2 % 1, fx2 = (u * c + (r & 1) * .5) % 1, m = Math.min(fx2, 1 - fx2) , m2 = Math.min(fy, 1 - fy) * .5, j = st(.008, .02, Math.min(m, m2)), id = Math.abs(Math.sin(((u * c + (r & 1) * .5) % c | 0) * 17.1 + r * 5.3) * 4375.85) % 1; const g = .47 + id * .09 + (n2 - .5) * .14 + (n1 - .5) * .14; C(o, g, g * .97, g * .92); mixC(o, .2, .19, .17, (1 - j) * .8); o.h = .4 + j * .3 + n2 * .06; o.ro = .88; break; }
    case 2: { const b = nz(N2, u * 7, v * 3) * .6 + sp * .4; C(o, .20 + b * .16, .29 + b * .21, .10 + b * .07, .7 + n1 * .55); o.h = b; o.ro = .96; break; }
    case 3: { const rip = Math.sin((v * 14 + n1 * 3) * 6.283) * .5 + .5; C(o, .66, .565, .425, .82 + n2 * .14 + n1 * .12); o.h = rip * .35 + n2 * .3; o.ro = .96; break; }
    case 4: { const fx = u * 2 % 1, fy = v * 2 % 1, j = st(.002, .006, Math.min(fx, 1 - fx, fy, 1 - fy)), g = .56 + (n1 - .5) * .3 + (sp - .5) * .1; C(o, g, g * .98, g * .94); mixC(o, .28, .27, .26, 1 - j); const oil = st(.62, .75, n3); mixC(o, .16, .15, .15, oil * .5); o.h = .5 + j * .2 + n2 * .06; o.ro = .88 - oil * .3; break; }
    case 5: { const fx = u * 3 % 1, fy = v * 3 % 1, j = st(.005, .014, Math.min(fx, 1 - fx, fy, 1 - fy)), ck = ((u * 3 | 0) + (v * 3 | 0)) & 1, g = ck ? .66 : .48; C(o, g, g * .93, g * .84, .85 + n1 * .28); mixC(o, .25, .23, .2, 1 - j); o.h = .5 + j * .25; o.ro = .55; break; }
    default: { const g = .34 + (n1 - .5) * .5 + (n2 - .5) * .2; C(o, g, g * .95, g * .87); o.h = n1 + n2 * .3; o.ro = .95; }
  }
}
// Photo-scanned surfaces (ambientCG, CC0): asphalt, concrete, brick, plaster, rusted metal, light concrete.
export async function loadPhotos() {
  const S = Q.photo, n = 6, A = new Uint8Array(S * S * 4 * n), B = new Uint8Array(S * S * 4 * n), c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true });
  const img = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('a texture failed to load')); i.src = u; }); const all = await Promise.all([...Array(n * 2)].map((_, i) => img(`data/s${i >> 1}${i & 1 ? 'n' : 'c'}.jpg`)));
  all.forEach((im, i) => { x.drawImage(im, 0, 0, S, S); (i & 1 ? B : A).set(x.getImageData(0, 0, S, S).data, (i >> 1) * S * S * 4); });
  const mk = (d, srgb) => { const t = new THREE.DataArrayTexture(d, S, S, n); t.format = THREE.RGBAFormat; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }; U.uPhA.value = mk(A, true); U.uPhB.value = mk(B, false);
}
export function buildSurfaceTextures() {
  const S = Q.tex; noiseTexture();
  [U.uFacA.value, U.uFacB.value] = arrayTex(10, S, facade, [5, 6, 5, 5, 5, 7, 6, 7, 5, 1.6]);
  [U.uGrA.value, U.uGrB.value] = arrayTex(7, S, ground, [1.4, 2.4, 3, 2.2, 1.6, 1.6, 5]);
}

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export function canvasTex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export function leafTexture(kind) { // clustered leaves with alpha
  const S = 512, [c, x] = cv(S, S), r = rng(kind === 'pine' ? 5 : kind === 'palm' ? 9 : 3);
  if (kind === 'palm') {
    x.strokeStyle = '#6d7a3a'; x.lineWidth = 9; x.beginPath(); x.moveTo(S / 2, S); x.lineTo(S / 2, 8); x.stroke();
    for (let i = 0; i < 96; i++) { const t = i / 96, y = S - t * S * .97, L = 225 * Math.pow(Math.sin(Math.PI * (t * .86 + .12)), .6); for (const s of [-1, 1]) { const g = 70 + r() * 60; x.strokeStyle = `rgb(${g * .62 | 0},${g | 0},${g * .33 | 0})`; x.lineWidth = 5.5; x.beginPath(); x.moveTo(S / 2, y); x.quadraticCurveTo(S / 2 + s * L * .6, y - 26, S / 2 + s * L, y - 18 + r() * 30); x.stroke(); } }
  } else {
    const n = kind === 'pine' ? 1700 : 1250;
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * S * .45, lx = S / 2 + Math.cos(a) * d, ly = S / 2 + Math.sin(a) * d * .92, sh = i / n; x.save(); x.translate(lx, ly); x.rotate(r() * 6.283);
      const g = 34 + sh * 86 + r() * 38; x.fillStyle = kind === 'pine' ? `rgb(${g * .52 | 0},${g * .82 | 0},${g * .42 | 0})` : `rgb(${g * (.62 + r() * .18) | 0},${g | 0},${g * .30 | 0})`;
      if (kind === 'pine') { x.fillRect(-24, -1.7, 48, 3.4); } else { const L = 11 + r() * 10; x.beginPath(); x.moveTo(-L, 0); x.quadraticCurveTo(0, -L * .62, L, 0); x.quadraticCurveTo(0, L * .62, -L, 0); x.fill(); }
      x.restore();
    }
  }
  const t = canvasTex(c); t.generateMipmaps = true; return t;
}

// Shop signs & billboards: all names invented for Port Corvane.
export const SIGNS = ['Gull & Ladder', 'Corvane Tyre', 'Marrow Street Books', 'Brine Coffee', 'Odile’s', 'Night Ferry Bar', 'Pell Hardware', 'Lantern Noodles', 'Harbour Dental', 'Third Bell Bakery', 'Copperline Repairs', 'Salt Room', 'Two Tides Fish', 'Vesper Hotel', 'Quayside Laundry', 'Ferro Barbers', 'Low Tide Records', 'Anchor Pharmacy', 'Petrel Travel', 'Blue Crate Market', 'Mica Electronics', 'Kelp & Co', 'Aster Flowers', 'Undertow Gym'];
export function signAtlas() { // 4 x 8 cells: 24 signs, last two rows billboards (2 cells wide x1)
  const [c, x] = cv(2048, 2048), cw = 512, ch = 170, pal = [['#103b46', '#f3ead6'], ['#c8402b', '#fff3e2'], ['#efe6d2', '#1d2b30'], ['#1f5a45', '#f1e7c9'], ['#23314f', '#ffd9a0'], ['#e2b04a', '#1f1a14'], ['#6b2737', '#f6e3d2'], ['#dfe7e6', '#14444f']];
  const fonts = ['700 62px "Big Shoulders Display", Impact, sans-serif', '600 52px Georgia, serif', '800 50px "Barlow Condensed", Arial Narrow, sans-serif', 'italic 600 54px Georgia, serif'];
  SIGNS.forEach((s, i) => { const X = (i % 4) * cw, Y = (i / 4 | 0) * ch, [bg, fg] = pal[(i * 5 + (i / 4 | 0)) % 8]; x.fillStyle = bg; x.fillRect(X, Y, cw, ch); x.strokeStyle = fg; x.lineWidth = 3; if (i % 3 === 0) x.strokeRect(X + 14, Y + 14, cw - 28, ch - 28); x.fillStyle = fg; x.font = fonts[i % 4]; x.textAlign = 'center'; x.textBaseline = 'middle'; let t = s; while (x.measureText(t).width > cw - 60) x.font = x.font.replace(/(\d+)px/, (_, n) => n - 3 + 'px'); x.fillText(t, X + cw / 2, Y + ch / 2 + 4); });
  const ads = [['FERRY NORTH', 'Four sailings nightly', '#0d4a5a', '#f4e9d2', '#e2573b'], ['Halyard Watches', 'Kept by the tide', '#e9e1cf', '#1a2a30', '#1a6b78'], ['COLD PRESS COLA', 'Yes, it is salty', '#c33f27', '#fff1dc', '#f2b84b'], ['Vote on the Seawall', 'Port Corvane, 9 March', '#efc55b', '#2a1d12', '#a8442c'], ['OSTRA MOTORS', 'The long way home', '#1a2026', '#eef2f2', '#7fb6bd'], ['Kestrel Air', 'Islands from the pier', '#8fc0c4', '#10313a', '#f6efe0'], ['Marrow Theatre', 'The Glass Diver, all winter', '#46203a', '#f7dfc8', '#e0693f'], ['PELAGIC BANK', 'Deep pockets', '#22443b', '#e9f0da', '#d9a441']];
  ads.forEach((a, i) => { const X = (i % 4) * 512, Y = 1020 + (i / 4 | 0) * 256; x.save(); x.beginPath(); x.rect(X, Y, 512, 256); x.clip(); x.fillStyle = a[2]; x.fillRect(X, Y, 512, 256); x.fillStyle = a[4]; x.beginPath(); if (i % 2) x.arc(X + 410, Y + 150, 120, 0, 7); else { x.moveTo(X + 300, Y + 256); x.quadraticCurveTo(X + 380, Y + 60, X + 540, Y + 90); x.lineTo(X + 540, Y + 256); } x.fill(); x.globalAlpha = .4; x.beginPath(); x.moveTo(X, Y + 220); x.quadraticCurveTo(X + 200, Y + 170, X + 512, Y + 230); x.lineTo(X + 512, Y + 256); x.lineTo(X, Y + 256); x.fill(); x.globalAlpha = 1; x.fillStyle = a[3]; x.textAlign = 'left'; x.font = '800 66px "Big Shoulders Display", Impact, sans-serif'; while (x.measureText(a[0]).width > 450) x.font = x.font.replace(/(\d+)px/, (_, n) => n - 3 + 'px'); x.fillText(a[0], X + 28, Y + 104); x.font = '500 28px "Barlow", Arial, sans-serif'; x.fillText(a[1], X + 30, Y + 148); x.restore(); });
  return canvasTex(c);
}
export function glowTexture() { const [c, x] = cv(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.12, 'rgba(255,255,255,.55)'); g.addColorStop(.4, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return canvasTex(c, false); }
export function plateTexture() { const W = 512, H = 128, [c, x] = cv(W, H * 8), L = 'BCDFGHJKLNPQRSTVXZKLT'; let s = 7; const r = n => (s = s * 16807 % 2147483647) % n; for (let i = 0; i < 8; i++) { const y = i * H, g = x.createLinearGradient(0, y, 0, y + H); g.addColorStop(0, '#dfeeee'); g.addColorStop(.5, '#f4f1e6'); g.addColorStop(1, '#f3d9bd'); x.fillStyle = g; x.fillRect(0, y, W, H); x.strokeStyle = '#1c4a4c'; x.lineWidth = 5; x.strokeRect(7, y + 7, W - 14, H - 14); x.fillStyle = '#1c4a4c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 21px Arial, sans-serif'; x.fillText('PORT CORVANE', W / 2, y + 25); x.font = '700 72px "Arial Narrow", Arial, sans-serif'; const t = L[r(21)] + L[r(21)] + L[r(21)] + ' ' + r(10) + r(10) + r(10) + r(10); x.fillText(t, W / 2, y + 78, W - 60); for (const u of [40, W - 40]) { x.beginPath(); x.arc(u, y + 24, 5, 0, 7); x.fill(); } } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function beamTexture() { const [c, x] = cv(256, 256), im = x.createImageData(256, 256); for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const z = j / 255, u = (i / 255 - .5) * 2, w = .2 + z * .75, a = Math.exp(-Math.pow(u / w, 2) * 3.2) * st(0, .12, z) * Math.pow(1 - z, 1.4) * 1.5, k = (j * 256 + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = clamp(a, 0, 1) * 255; im.data[k + 3] = 255; } x.putImageData(im, 0, 0); return canvasTex(c, false); }
