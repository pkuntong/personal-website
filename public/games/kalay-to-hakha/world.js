// Ground, road and streaming terrain for the Kalay -> Hakha drive
import * as THREE from 'three';
import { AIR, SKY } from './gfx.js';
export const C = 10, GW = 860, GH = 800;
export const U = { uSun: { value: new THREE.Vector3(-1, .05, -.2) }, uFog: { value: new THREE.Vector3(.10, .115, .14) }, uSet: { value: 1 }, uT: { value: 0 }, uFocus: { value: new THREE.Vector3() }, uDens: { value: .004 }, uCar: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector2(0, 1) }, uOn: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uBrk: { value: 1 }, uNight: { value: 1 }, tSA: { value: null }, tSB: { value: null } };
export { SKY };
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying float vFogDepth; varying vec3 vFW;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vFogDepth=length(mvPosition.xyz); vec4 fw=vec4(transformed,1.);
#ifdef USE_INSTANCING
fw=instanceMatrix*fw;
#endif
vFW=(modelMatrix*fw).xyz;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
varying float vFogDepth; varying vec3 vFW; ${AIR}
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
{ float ff=1.-exp(-pow(uDens*vFogDepth,1.35)); ff*=mix(1.,.80,smoothstep(20.,240.,vFW.y-cameraPosition.y)); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogAt(vFW-cameraPosition),ff); }
#endif`;

export function patch(m, f) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); if (f) f(s); if (s.fragmentShader.includes('skyCol(')) s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + SKY); }; m.customProgramCacheKey = () => f ? f.toString().length + m.type + (m.userData.k || '') : 'p'; return m;
}
export class Ground {
  constructor(hp, mp, road, lanes) {
    const n = GW * GH, h = this.h = new Float32Array(n), g = new Uint8Array(n * 4); this.terr = new Float32Array(n);
    for (let i = 0; i < n; i++) h[i] = 10 + (hp[i * 4] * 256 + hp[i * 4 + 1]) / 80;
    const blur = new Float32Array(n), R = 6;                     // wide blur -> valley shading
    const t = new Float32Array(n);
    for (let y = 0; y < GH; y++) for (let x = 0, s = 0; x < GW; x++) { s = 0; for (let k = -R; k <= R; k++) s += h[y * GW + Math.min(GW - 1, Math.max(0, x + k))]; t[y * GW + x] = s / (2 * R + 1); }
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let s = 0; for (let k = -R; k <= R; k++) s += t[Math.min(GH - 1, Math.max(0, y + k)) * GW + x]; blur[y * GW + x] = s / (2 * R + 1); }
    for (let y = 0, i = 0; y < GH; y++) for (let x = 0; x < GW; x++, i++) {
      const dx = (h[y * GW + Math.min(GW - 1, x + 1)] - h[y * GW + Math.max(0, x - 1)]) / 20, dz = (h[Math.min(GH - 1, y + 1) * GW + x] - h[Math.max(0, y - 1) * GW + x]) / 20, l = 1 / Math.hypot(dx, 1, dz);
      g[i * 4] = 127.5 - dx * l * 127; g[i * 4 + 1] = 127.5 - dz * l * 127; g[i * 4 + 2] = hp[i * 4 + 2]; g[i * 4 + 3] = Math.max(0, Math.min(255, 150 + (h[i] - blur[i]) * 7));
      const f = mp[i * 4 + 1] / 255; this.terr[i] = f > .52 ? (f - .5) * 2 : 0;
    }
    const tex = (d) => { const q = new THREE.DataTexture(d, GW, GH, THREE.RGBAFormat); q.magFilter = THREE.LinearFilter; q.minFilter = THREE.LinearMipmapLinearFilter; q.generateMipmaps = true; q.wrapS = q.wrapT = THREE.MirroredRepeatWrapping; q.anisotropy = 4; q.needsUpdate = true; return q; };
    this.ntex = tex(g); this.mtex = tex(new Uint8Array(mp.buffer.slice(0)));
    // carve segments in a hash
    const seg = []; const addL = (a, o, c) => { for (let i = 0; i < c - 1; i++) { const p = (o + i) * 4; if (a[p + 3] > 0 && a[p + 7] > 0) seg.push(a[p], a[p + 1], a[p + 2], a[p + 3], a[p + 4], a[p + 5], a[p + 6], a[p + 7]); } };
    addL(road, 0, road.length / 4); let o = 0; for (const c of lanes.n) { addL(lanes.a, o, c); o += c; }
    this.seg = new Float32Array(seg); const HS = this.HS = 16, hw = this.hw = Math.ceil(GW * C / HS), hh = Math.ceil(GH * C / HS), cnt = new Uint32Array(hw * hh + 1), N = seg.length / 8, E = 25;
    const each = f => { for (let i = 0; i < N; i++) { const p = i * 8, s = this.seg, x0 = Math.max(0, (Math.min(s[p], s[p + 4]) - E) / HS | 0), x1 = Math.min(hw - 1, (Math.max(s[p], s[p + 4]) + E) / HS | 0), z0 = Math.max(0, (Math.min(s[p + 1], s[p + 5]) - E) / HS | 0), z1 = Math.min(hh - 1, (Math.max(s[p + 1], s[p + 5]) + E) / HS | 0); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) f(z * hw + x, i); } };
    each(c => cnt[c + 1]++); for (let i = 0; i < hw * hh; i++) cnt[i + 1] += cnt[i]; this.off = cnt; const w = cnt.slice(), L = this.list = new Uint32Array(cnt[hw * hh]); each((c, i) => { L[w[c]++] = i; });
    this.hhh = hh; this.d = 99; this.w = 0; this.y = 0; this.cut = 0;
  }
  nat(x, z) {
    const W = GW * C, H = GH * C, h = this.h; x = Math.abs(x); if (x > W) x = 2 * W - x; z = Math.abs(z); if (z > H) z = 2 * H - z;
    const u = x / C - .5, v = z / C - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const a0 = ((-.5 * a + 1) * a - .5) * a, a1 = (1.5 * a - 2.5) * a * a + 1, a2 = ((-1.5 * a + 2) * a + .5) * a, a3 = (.5 * a - .5) * a * a;
    const x0 = Math.max(0, i - 1), x1 = Math.max(0, i), x2 = Math.min(GW - 1, i + 1), x3 = Math.min(GW - 1, i + 2); let r = 0;
    for (let k = 0; k < 4; k++) { const q = Math.max(0, Math.min(GH - 1, j + k - 1)) * GW, w = k == 0 ? ((-.5 * b + 1) * b - .5) * b : k == 1 ? (1.5 * b - 2.5) * b * b + 1 : k == 2 ? ((-1.5 * b + 2) * b + .5) * b : (.5 * b - .5) * b * b; r += w * (h[q + x0] * a0 + h[q + x1] * a1 + h[q + x2] * a2 + h[q + x3] * a3); }
    return r;
  }
  near(x, z) {
    this.d = 99; if (x < 0 || z < 0) return; const c = (z / this.HS | 0) * this.hw + (x / this.HS | 0), s = this.seg; if (x >= GW * C || z >= GH * C) return; let best = 1e9;
    for (let k = this.off[c], e = this.off[c + 1]; k < e; k++) { const p = this.list[k] * 8, ex = s[p + 4] - s[p], ez = s[p + 5] - s[p + 1], fx = x - s[p], fz = z - s[p + 1]; let t = (fx * ex + fz * ez) / (ex * ex + ez * ez + 1e-6); t = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(fx - ex * t, fz - ez * t), w = s[p + 3] + (s[p + 7] - s[p + 3]) * t; if (d - w < best) { best = d - w; this.d = d; this.w = w; this.y = s[p + 2] + (s[p + 6] - s[p + 2]) * t; } }
  }
  at(x, z, step = 0) {
    let n = this.nat(x, z); this.near(x, z); this.cut = 0;
    if (step < 6 && x > 0 && z > 0 && x < GW * C && z < GH * C) { const t = this.terr[(z / C | 0) * GW + (x / C | 0)]; if (t > .25) { const q = n / 2.1, f = q - Math.floor(q); let k = (f - .7) / .3; k = k < 0 ? 0 : k; n += ((Math.floor(q) + k * k * (3 - 2 * k)) * 2.1 - n) * Math.min(1, (t - .25) * 3); } }
    if (this.d > 40) return n; const dh = Math.abs(n - this.y), b = Math.max(3, Math.min(16, dh * 1.1 + 3)), e = this.w + 1 + step * .7; let t = (this.d - e) / b; t = t < 0 ? 0 : t > 1 ? 1 : t; t = t * t * (3 - 2 * t);
    this.cut = (1 - t) * 1; if (t > 0 && t < 1) this.cut = Math.min(1, dh / 2.2) * (1 - Math.abs(t - .45) * 1.1); else if (t == 0) this.cut = .55; else this.cut = 0;
    return (this.y - .12 - step * .06) * (1 - t) + n * t;
  }
}
function canvasTex(n, f, rep = true) { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n); f(im.data, n); x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
function tileNoise(n, cells, seed) { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = Array.from({ length: cells * cells }, r); return (x, y) => { x = x / n * cells; y = y / n * cells; const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (I, J) => g[((J % cells + cells) % cells) * cells + ((I % cells + cells) % cells)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; }
export const noiseTex = canvasTex(256, (d, n) => { const A = [[4, 1], [8, 2], [16, 3], [32, 4], [64, 5], [128, 6]].map(([c, s]) => tileNoise(n, c, s * 977)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = A.map(f => f(x, y)), i = (y * n + x) * 4; d[i] = 255 * (v[0] * .4 + v[1] * .3 + v[2] * .2 + v[3] * .1); d[i + 1] = 255 * (v[2] * .35 + v[3] * .35 + v[4] * .3); d[i + 2] = 255 * (v[4] * .5 + v[5] * .5); d[i + 3] = 255; } });
// tree-crown texture for the far forest: rg normal, b height*tone
export const crownTex = canvasTex(512, (d, n) => {
  let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, K = 15, pt = Array.from({ length: K * K }, () => [r(), r(), r(), r()]), H = new Float32Array(n * n), T = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * K, v = y / n * K, i = Math.floor(u), j = Math.floor(v); let b = 0, bt = .2; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const g = pt[((j + q + K) % K) * K + (i + p + K) % K], dx = i + p + .2 + g[0] * .6 - u, dy = j + q + .2 + g[1] * .6 - v, R = .5 + g[2] * .32, k = 1 - (dx * dx + dy * dy) / (R * R), a = Math.atan2(dy, dx), hh = k > 0 ? Math.sqrt(k) * (.6 + .5 * g[2]) * (1 + .12 * Math.sin(a * 5 + g[3] * 9)) : 0; if (hh > b) { b = hh; bt = g[3]; } } H[y * n + x] = b; T[y * n + x] = bt; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n], dy = H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]; d[i * 4] = 127 - Math.max(-1, Math.min(1, dx * 4)) * 127; d[i * 4 + 1] = 127 - Math.max(-1, Math.min(1, dy * 4)) * 127; d[i * 4 + 2] = 255 * Math.min(1, H[i]); d[i * 4 + 3] = 255; if (0) T; }
});
export function terrainMat(G, A, N) {
  const m = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 6, color: 0xffffff });
  return patch(m, s => {
    Object.assign(s.uniforms, { tN: { value: G.ntex }, tM: { value: G.mtex }, tNo: { value: noiseTex }, tCr: { value: crownTex }, aS: { value: A }, aSN: { value: N } });
    s.vertexShader = 'attribute float cut; varying float vCut; varying vec3 vW; varying vec3 vNw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut=cut; vW=(modelMatrix*vec4(position,1.)).xyz; vNw=normal;');
    s.fragmentShader = 'precision highp sampler2DArray; uniform sampler2DArray aS,aSN; uniform sampler2D tN,tM,tNo,tCr; uniform vec3 uFocus; varying float vCut; varying vec3 vW; varying vec3 vNw; vec3 gN;\nfloat gWet=0.; vec3 gB=vec3(0.);\nvec3 ph(float l,vec2 p,float s){vec3 a=texture(aS,vec3(p*s,l)).rgb,b=texture(aS,vec3(mat2(.8,.6,-.6,.8)*p*s*.31+.37,l)).rgb;return a*.62+b*.38;}\nvec3 nrm(float l,vec2 p,float s){vec2 n=texture(aSN,vec3(p*s,l)).xy*2.-1.;return vec3(n.x,0.,-n.y);}\nfloat h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n' + s.fragmentShader.replace('#include <map_fragment>', `
    vec2 P=vW.xz, uv=P/vec2(8600.,8000.); vec4 nt=texture2D(tN,uv), mk=texture2D(tM,uv);
    float df=distance(P,uFocus.xz), dc=vFogDepth;
    vec3 N1=vec3(nt.r*2.-1.,0.,nt.g*2.-1.); N1.y=sqrt(max(.05,1.-dot(N1.xz,N1.xz)));
    gN=normalize(mix(normalize(vNw),N1,smoothstep(150.,420.,dc)));
    float n1=texture2D(tNo,P/620.).r, n2=texture2D(tNo,P/97.+.3).r, n3=texture2D(tNo,P/23.).g, n4=texture2D(tNo,P/5.3).g, alt=vW.y, slope=1.-gN.y;
    float near=1.-smoothstep(120.,520.,dc);
    float dry=clamp(.30+(n1-.5)*2.2+(n2-.5)*1.1+smoothstep(.5,1.,gN.z*.5+.5)*.25,0.,1.);
    vec3 grass=mix(ph(5.,P,.19)*vec3(.62,.70,.42),ph(0.,P,.21)*vec3(1.02,.88,.60),dry); grass*=.70+.5*n3; gB=nrm(0.,P,.21);
    vec3 soil=ph(3.,P,.24)*vec3(1.15,.95,.80);
    vec3 col=mix(grass,soil,smoothstep(.62,.80,n3*.55+n2*.45)*.55*(1.-mk.b*.5));
    float ff=smoothstep(.10,.62,mk.b+(n2-.5)*.5+(n3-.5)*.35);
    vec4 cr=texture2D(tCr,P/88.), cr2=texture2D(tCr,P.yx/151.+.37); float far=smoothstep(170.,275.,df);
    vec3 leaf=mix(vec3(.030,.052,.016),vec3(.092,.112,.030),clamp(n2*.8+cr2.b*.5-.2,0.,1.)); leaf=mix(leaf,vec3(.150,.120,.036),smoothstep(.55,.85,n1+n3*.35-.1)*.55*(1.-smoothstep(200.,270.,alt))); leaf=mix(leaf,vec3(.026,.050,.024),smoothstep(205.,265.,alt)*.65);
    leaf*=.35+.95*cr.b; vec3 floorc=mix(ph(1.,P,.30)*vec3(1.05,.88,.62),ph(0.,P,.21)*.6,n3*.5);
    col=mix(col,mix(floorc,leaf,far),ff); gB=mix(gB,nrm(1.,P,.30),ff*.8);
    vec3 cn=vec3(cr.r*2.-1.,0.,cr.g*2.-1.); gN=normalize(gN+cn*.62*ff*far*(1.-smoothstep(700.,2600.,dc)*.8));
    // paddies
    float pd=smoothstep(.10,.36,mk.g)*(1.-smoothstep(.50,.58,mk.g))*smoothstep(.12,.03,slope);
    { vec2 q=P+vec2(n1-.5,n2-.5)*15.; q=mat2(.966,.259,-.259,.966)*q; float ry=floor(q.y/27.); q.x+=h21(vec2(ry,3.))*60.; float wx=34.+22.*h21(vec2(ry,8.)); vec2 id=vec2(floor(q.x/wx),ry), f=vec2(fract(q.x/wx)*wx,fract(q.y/27.)*27.); float e=min(min(f.x,wx-f.x),min(f.y,27.-f.y)), r=h21(id+.5), r2=h21(id+7.7);
      vec3 pc=r<.46?mix(vec3(.42,.30,.105),vec3(.52,.40,.17),r2):r<.66?mix(vec3(.30,.235,.10),vec3(.25,.17,.085),r2):r<.86?mix(vec3(.115,.150,.045),vec3(.175,.200,.065),r2):vec3(.165,.105,.062);
      float row=r>.66?.5+.5*sin((r2>.5?q.x:q.y)*4.2):.5; pc*=.80+.30*n3+.22*(n4-.5)*near; pc*=.55+ph(7.,P,.26)*2.4; pc*=1.-.22*row*near*(1.-smoothstep(60.,200.,dc));
      float w=max(.55,fwidth(e)); vec3 bund=mix(vec3(.135,.140,.050),vec3(.25,.19,.10),n3); pc=mix(bund,pc,smoothstep(w*.6,w*1.6,e)*(1.-smoothstep(200.,1500.,dc)*.0)); col=mix(col,pc,pd); gWet=pd*step(.80,r)*smoothstep(w*1.2,w*2.2,e)*smoothstep(.30,.42,n3+.12); }
    // hill terraces
    float te=smoothstep(.62,.80,mk.g); { float q=vW.y/2.1, f=fract(q); vec3 tc=mix(vec3(.36,.27,.105),vec3(.135,.175,.045),step(.5,h21(vec2(floor(q),floor(P.x/70.+n1*3.)))))*(.8+.35*n3); tc=mix(tc,vec3(.20,.115,.055),smoothstep(.70,.80,f)); col=mix(col,tc,te*(1.-smoothstep(500.,1400.,dc)*.6)); }
    // yards and lanes of the towns
    vec3 yard=mix(ph(3.,P,.22)*vec3(.95,.92,.88),ph(0.,P,.21)*.72,smoothstep(.42,.66,n3*.6+n2*.4)); col=mix(col,yard,smoothstep(.12,.55,mk.r)*.88);
    // cut banks: red laterite
    float cb=smoothstep(.12,.55,vCut)*(1.-smoothstep(500.,900.,dc)); vec2 bp=vec2(dot(P,normalize(vec2(-gN.z,gN.x)+1e-4)),vW.y); vec3 bank=mix(ph(2.,bp,.21),ph(4.,bp,.17)*vec3(1.05,.72,.52),.35)*vec3(1.55,1.22,1.04)*(.75+.5*n3); col=mix(col,bank,cb*smoothstep(.035,.16,slope+vCut*.10));
    // bare rock on the steepest ground, river gravel
    col=mix(col,vec3(.175,.150,.115)*(.7+.6*n3),smoothstep(.27,.40,slope)*.5*(1.-ff*.6));
    float rd=nt.b*255.; col=mix(col,ph(4.,P,.15)*vec3(1.1,1.05,.95),(1.-smoothstep(27.,40.,rd+(n3-.5)*14.)));
    col*=mix(.74,1.10,smoothstep(.30,.85,nt.a)); col=mix(vec3(dot(col,vec3(.33))),col,.86)*vec3(1.0,.94,.88); gN=normalize(gN+gB*.85*(1.-smoothstep(25.,110.,dc)));
    diffuseColor.rgb=col*.92;`).replace('#include <opaque_fragment>', `{ vec3 V=normalize(vFW-cameraPosition); vec3 rn=normalize(vec3((texture2D(tNo,vW.xz/3.+uT*.01).b-.5)*.05,1.,(texture2D(tNo,vW.zx/3.-uT*.013).b-.5)*.05)); vec3 rr=reflect(V,rn); rr.y=abs(rr.y); float fr=.04+.96*pow(1.-max(-V.y,0.),5.); outgoingLight=mix(outgoingLight,min(skyL(rr,1.),vec3(1.5))*.9,gWet*clamp(fr+.12,0.,1.)); }\n#include <opaque_fragment>`).replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz); vec3 nonPerturbedNormal=normal;');
  });
}
export class Terrain {
  constructor(scene, G, A, N) { this.G = G; this.mat = terrainMat(G, A, N); this.scene = scene; this.nodes = new Map(); this.K = 32; this.q = []; this.group = new THREE.Group(); scene.add(this.group);
    const K = this.K, n = K + 1, ix = []; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; (i + j) & 1 ? ix.push(a, c, b, b, c, d) : ix.push(a, c, d, a, d, b); }
    const o = n * n, ring = []; for (let i = 0; i < K; i++) ring.push(i); for (let j = 0; j < K; j++) ring.push(j * n + K); for (let i = K; i > 0; i--) ring.push(K * n + i); for (let j = K; j > 0; j--) ring.push(j * n); this.ring = ring; const L = ring.length; for (let k = 0; k < L; k++) { const a = ring[k], b = ring[(k + 1) % L], c = o + k, d = o + (k + 1) % L; ix.push(a, b, c, b, d, c); } this.index = new THREE.BufferAttribute(new Uint16Array(ix), 1); }
  build(k, x0, z0, S) {
    const K = this.K, n = K + 1, st = S / K, G = this.G, m = n * n + this.ring.length, p = new Float32Array(m * 3), no = new Float32Array(m * 3), cu = new Float32Array(m), w = n + 2, h = new Float32Array(w * w), cc = new Float32Array(w * w); let lo = 1e9, hi = -1e9;
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const y = G.at(x0 + (i - 1) * st, z0 + (j - 1) * st, st - 2.5); h[j * w + i] = y; cc[j * w + i] = G.cut; if (y < lo) lo = y; if (y > hi) hi = y; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * n + i, q = (j + 1) * w + i + 1, dx = (h[q + 1] - h[q - 1]) / (2 * st), dz = (h[q + w] - h[q - w]) / (2 * st), l = 1 / Math.hypot(dx, 1, dz); p[a * 3] = i * st; p[a * 3 + 1] = h[q]; p[a * 3 + 2] = j * st; no[a * 3] = -dx * l; no[a * 3 + 1] = l; no[a * 3 + 2] = -dz * l; cu[a] = cc[q]; }
    this.ring.forEach((a, k) => { const b = n * n + k; for (let q = 0; q < 3; q++) { p[b * 3 + q] = p[a * 3 + q]; no[b * 3 + q] = no[a * 3 + q]; } p[b * 3 + 1] -= 1 + st * 1.1; cu[b] = cu[a]; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('cut', new THREE.BufferAttribute(cu, 1)); g.setIndex(this.index); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(S / 2, (lo + hi) / 2, S / 2), Math.hypot(S * .72, (hi - lo) / 2 + 4)); g.boundingBox = null;
    const M = new THREE.Mesh(g, this.mat); M.position.set(x0, 0, z0); M.receiveShadow = S <= 320; M.matrixAutoUpdate = false; M.updateMatrix(); M.visible = false; this.group.add(M); return { M, t: 0 };
  }
  update(fx, fz, budget) {
    const want = [], self = this; this.f = (this.f || 0) + 1; let left = budget;
    const get = (x, z, S) => { const k = S + '_' + x + '_' + z; let e = self.nodes.get(k); if (!e && left > 0) { left--; e = self.build(k, x, z, S); self.nodes.set(k, e); } if (e) e.t = self.f; return e; };
    const visit = (x, z, S) => { const dx = Math.max(0, Math.abs(fx - x - S / 2) - S / 2), dz = Math.max(0, Math.abs(fz - z - S / 2) - S / 2), d = Math.hypot(dx, dz); if (d > 5200) return true; const me = get(x, z, S); if (S > 80 && d < S * .95) { const h = S / 2, r = [[x, z], [x + h, z], [x, z + h], [x + h, z + h]].map(q => { const l = want.length; return [visit(q[0], q[1], h), l]; }); if (r.every(q => q[0])) return true; want.length = r[0][1]; } if (me) { want.push(me); return true; } return false; };
    const R = 2560, a = Math.floor((fx - 5200) / R), b = Math.floor((fx + 5200) / R), c = Math.floor((fz - 5200) / R), d = Math.floor((fz + 5200) / R); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) visit(i * R, j * R, R);
    for (const e of this.vis || []) e.M.visible = false; for (const e of want) e.M.visible = true; this.vis = want;
    if (this.nodes.size > 420) for (const [k, e] of this.nodes) if (e.t < this.f - 240) { e.M.geometry.dispose(); this.group.remove(e.M); this.nodes.delete(k); }
    return left;
  }
}
// ribbon roads
export function ribbons(scene, G, road, lanes, A, N) {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor }); patch(mat, s => {
    s.uniforms.tNo = { value: noiseTex }; s.uniforms.aS = { value: A }; s.uniforms.aSN = { value: N }; s.vertexShader = 'attribute vec4 rd; varying vec4 vR; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rd; vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = 'precision highp sampler2DArray; uniform sampler2DArray aS,aSN; vec3 gB=vec3(0.); uniform sampler2D tNo; uniform vec3 uCar; uniform vec2 uFwd; uniform vec4 uOn[6]; uniform float uBrk; varying vec4 vR; varying vec3 vW; float gW=0.,gAs=0.;\n' + s.fragmentShader.replace('#include <map_fragment>', `
    float u=vR.x, v=vR.y, hw=vR.z, ty=vR.w, au=abs(u); vec2 P=vW.xz; float n2=texture2D(tNo,P/41.).r,n3=texture2D(tNo,P/9.).g,n4=texture2D(tNo,P/2.1).g, dc=vFogDepth, nr=1.-smoothstep(60.,260.,dc);
    vec3 dirt=mix(texture(aS,vec3(P*.23,3.)).rgb*vec3(1.05,.95,.88),texture(aS,vec3(P*.19,4.)).rgb*vec3(1.0,.86,.72),smoothstep(.45,.62,n2)); gB=vec3(texture(aSN,vec3(P*.23,3.)).xy*2.-1.,0.).xzy*vec3(1.,1.,-1.); float trk=exp(-pow((au-.95)*1.7,2.)); vec3 col; float al;
    if(ty<.5){ float eg=hw-.35-(n3-.35)*1.1; float as=smoothstep(eg+.18,eg-.12,au); vec2 ruv=vec2(u*.27+.13,v*.27); vec3 tar=(texture(aS,vec3(ruv,6.)).rgb*.7+texture(aS,vec3(ruv.yx*.37+.4,6.)).rgb*.3)*vec3(1.0,.97,.93)*(.82+.4*n2); vec3 tn=vec3(texture(aSN,vec3(ruv,6.)).xy*2.-1.,0.).xzy; gB=mix(gB,tn,as); tar*=1.-.16*exp(-pow((au-hw*.27)*1.6,2.))-.12*exp(-pow((au-hw*.62)*1.6,2.));
      float pat=smoothstep(.66,.69,texture2D(tNo,P/19.+.4).r); tar=mix(tar,tar*.72,pat); float hole=smoothstep(.79,.85,n3*.72+n2*.35); tar=mix(tar,dirt*.8,hole*.5*nr);
      float ln=smoothstep(.095,.075,au)*smoothstep(.30,.46,n4+n3*.2)*step(fract(v/9.),.42)*(.55+.45*step(.42,n4)); tar=mix(tar,vec3(.62,.60,.54),ln*.75*smoothstep(4.2,4.8,hw)); col=mix(dirt,tar,as); al=smoothstep(hw+.75,hw+.05,au+(n4-.5)*.9); if(ty>.15){col=tar;al=step(au,hw+.25);}
    } else { col=mix(dirt*.96,dirt*1.15,trk); col=mix(col,vec3(.17,.16,.07),smoothstep(.42,.05,au)*smoothstep(.45,.6,n3)*.6); al=smoothstep(hw+.3,hw-.35,au+(n4-.5)*.8)*.95; }
    float as2=ty<.5?smoothstep(hw+.1,hw-.7,au+(n4-.5)*.8):0.; gAs=as2; float pud=smoothstep(.50,.60,texture2D(tNo,vec2(u*.085+.1,v/31.)).r*.62+n3*.30+.10*smoothstep(.2,0.,abs(au-hw*.45)/hw)); gW=as2*mix(.34,1.,pud); col*=mix(1.,.50,as2*(.45+.55*pud));
    vec2 lq=P*.62; vec3 lvs=texture(aS,vec3(lq*.55,1.)).rgb; float lm=smoothstep(.085,.16,max(lvs.r,max(lvs.g,lvs.b))); float lf=lm*step(.50,texture2D(tNo,P/6.+.2).g*.75+smoothstep(hw-2.4,hw,au)*.34)*smoothstep(hw-2.6,hw-.3,au)*as2*(1.-smoothstep(30.,90.,dc)); col=mix(col,lvs*vec3(1.25,1.0,.7),lf*.92); gW*=1.-lf*.8; if(al<.12+.76*texture2D(tNo,P/1.9).b) discard; diffuseColor=vec4(col*.95,1.);`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(normal+(viewMatrix*vec4(gB,0.)).xyz*.7*(1.-gW*.6)*(1.-smoothstep(20.,90.,vFogDepth)));').replace('#include <opaque_fragment>', `
    { float r1=texture2D(tNo,vW.xz/2.3).b-.5;
      vec2 d=vW.xz-uCar.xz; float bk=-dot(d,uFwd)-2.0, sd=d.x*uFwd.y-d.y*uFwd.x; float wob=(texture2D(tNo,vW.xz/1.7).g-.5)*.25; float ta=(abs(sd+wob)-.40)*2.2, tl=exp(-ta*ta)+.35*exp(-sd*sd*.55); tl*=smoothstep(-1.6,.2,bk)*exp(-max(bk,0.)*.20); outgoingLight+=vec3(.115,.0025,.010)*tl*(.70+.9*(texture2D(tNo,vec2(sd*.9,bk*.10+uT*.6)).g-.35))*gAs*(.42+.58*gW)*uBrk;
      for(int i=0;i<6;i++){ vec3 L=uOn[i].xyz; float w=uOn[i].w; if(w==0.) continue; vec2 a=cameraPosition.xz-L.xz; float ln=length(a); a/=ln; vec2 q=vW.xz-L.xz; float al_=dot(q,a), pr=abs(q.x*a.y-q.y*a.x); float sp=.22+al_*.018; float st=exp(-pr*pr/(sp*sp))*smoothstep(-1.,1.5,al_)*smoothstep(ln*.92,ln*.35,al_)*exp(-al_*.035); outgoingLight+=(w>0.?vec3(1.,.80,.50):vec3(1.,.48,.16))*abs(w)*st*gAs*(.25+.75*gW)*(.6+.8*(r1+.5)); } }
    #include <opaque_fragment>
    gl_FragColor.a=1.-clamp(gW,0.,1.)*.9*step(.2,gAs);`); });
  const strip = (a, o, c, ty, lift) => { const cr = [-1, -.5, 0, .5, 1], q = [], p = [], nn = [], r = [], ix = []; let L = 0; const sub = 1;
    for (let i = 0; i < c; i++) { const k = (o + i) * 4, k0 = (o + Math.max(0, i - 1)) * 4, k1 = (o + Math.min(c - 1, i + 1)) * 4; let tx = a[k1] - a[k0], tz = a[k1 + 1] - a[k0 + 1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const w = Math.abs(ty ? a[k + 3] : hwid[o + i]); if (i) L += Math.hypot(a[k] - a[k - 4], a[k + 1] - a[k - 3]);
      const sl = (a[k1 + 2] - a[k0 + 2]) / l; for (const e of cr) { const u = e * (w + .9), x = a[k] - tz * u, z = a[k + 1] + tx * u; p.push(x, a[k + 2] + lift - Math.abs(e) * (ty ? .02 : .05), z); nn.push(-tx * sl, 1, -tz * sl); r.push(u, L + (o * 4) % 9, w, !ty && a[k + 3] < 0 ? .3 : ty); }
      if (i) for (let e = 0; e < 4; e++) { const b = i * 5 + e, t = b - 5; ix.push(t, t + 1, b, t + 1, b + 1, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('rd', new THREE.Float32BufferAttribute(r, 4)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = ty ? 1 : 2; m.matrixAutoUpdate = false; scene.add(m); return m; };
  const hwid = road.hw, n = road.a.length / 4, out = []; for (let i = 0; i < n - 1; i += 100) out.push(strip(road.a, i, Math.min(101, n - i), 0, .03)); let o = 0; for (const c of lanes.n) { out.push(strip(lanes.a, o, c, 1, .02)); o += c; } return out;
}
export function river(scene, a) {
  const p = [], r = [], ix = [], n = a.length / 3; for (let i = 0; i < n; i++) { const k = i * 3, k0 = Math.max(0, i - 1) * 3, k1 = Math.min(n - 1, i + 1) * 3; let tx = a[k1] - a[k0], tz = a[k1 + 1] - a[k0 + 1]; const l = Math.hypot(tx, tz); tx /= l; tz /= l; for (const e of [-1, -.4, .4, 1]) { p.push(a[k] - tz * 36 * e, a[k + 2] - .7, a[k + 1] + tx * 36 * e); r.push(e * 36, i * 20); } if (i) for (let e = 0; e < 3; e++) { const b = i * 4 + e, t = b - 4; ix.push(t, t + 1, b, t + 1, b + 1, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('rv', new THREE.Float32BufferAttribute(r, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 == 1 ? 1 : 0), 3)); g.setIndex(ix);
  const m = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .12, metalness: 0, envMapIntensity: 1 }), s => { s.uniforms.tNo = { value: noiseTex }; s.vertexShader = 'attribute vec2 rv; varying vec2 vR;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=rv;'); s.fragmentShader = 'uniform sampler2D tNo; varying vec2 vR;\n' + s.fragmentShader.replace('#include <map_fragment>', `float au=abs(vR.x), bend=texture2D(tNo,vec2(vR.y/420.,.3)).r; float a1=texture2D(tNo,vec2(vR.x/19.,vR.y/46.-uT*.045)).g, a2=texture2D(tNo,vec2(vR.x/8.+.3,vR.y/21.-uT*.10)).g, a3=texture2D(tNo,vec2(vR.x/3.,vR.y/7.-uT*.22)).b;
    float dp=smoothstep(24.,8.,au); vec3 wc=mix(vec3(.205,.190,.115),vec3(.042,.092,.074),dp*(.75+.25*a1)); float rap=smoothstep(.50,.66,bend); float fo=smoothstep(.60,.74,a2*.6+a3*.45+rap*.10-.04)*(rap*.8+.12*(1.-dp)); fo=max(fo,smoothstep(18.,22.,au)*smoothstep(.45,.62,a3)*.35); wc=mix(wc,vec3(.34,.36,.36),clamp(fo,0.,1.)); diffuseColor.rgb=wc;`).replace('#include <normal_fragment_maps>', `normal=normalize(normal+(viewMatrix*vec4((a1-.5)*.16+(a3-.5)*.22,0.,(a2-.5)*.26,0.)).xyz*(1.-smoothstep(100.,900.,vFogDepth)*.7));`); });
  const w = new THREE.Mesh(g, m); w.receiveShadow = true; scene.add(w); return w;
}
