// Particles (flipbook fire, smoke, blasts), streaks (tracers, bolts, beams, sparks), debris, light pool, scorch decals.
import * as THREE from 'three';
import { G, MOB, rnd, groundY, clamp } from './core.js';
import { HAZE } from './shaders.js';
const V = new THREE.Vector3();
export class FX {
  constructor(scene, atlas, rubbleMat) {
    this.scene = scene; const N = this.N = MOB ? 620 : 1500; this.P = []; this.free = [];
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.a = { p: at('iP', 4), c: at('iC', 4), t: at('iT', 4), m: at('iM', 4) }; g.instanceCount = 0; this.g = g;
    const m = new THREE.ShaderMaterial({
      uniforms: { map: { value: atlas } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iP,iC,iT,iM;varying vec4 vC,vM;varying vec2 vU,vU2;varying float vB,vY;varying vec4 vF;${HAZE}
      void main(){float c=cos(iT.w),s=sin(iT.w);vec2 q=mat2(c,s,-s,c)*position.xy;vec4 mv=viewMatrix*vec4(iP.xyz,1.);mv.xy+=q*iP.w*vec2(1.,iM.w);
       vec2 u=position.xy*.5+.5;u.y=1.-u.y;u=mix(vec2(.02),vec2(.98),u);vU=(iT.xy+u)*iT.z;vB=0.;vU2=vU;
       vec3 w=(inverse(viewMatrix)*mv).xyz;vY=w.y;vec3 r=iP.xyz-cameraPosition;float d=length(r);r/=max(d,.01);vF=vec4(hazeCol(r),hazeAmt(cameraPosition.y,r,d));
       vC=iC;vC.a*=smoothstep(.25,2.2+iP.w*.35,-mv.z);vM=iM;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform sampler2D map;varying vec4 vC,vM;varying vec2 vU;varying float vY;varying vec4 vF;
      vec3 bb(float t){return vec3(smoothstep(.02,.42,t)*1.0,smoothstep(.22,.95,t)*.62,smoothstep(.62,1.25,t)*.36);}
      void main(){vec4 s=texture2D(map,vU);float a=s.g*vC.a;if(a<.004)discard;vec3 c;
       if(vM.y>0.){float h=s.g*vM.y;c=bb(h)*vC.rgb*(.85+h*h*2.6);} else {float l=s.r;c=vC.rgb*mix(.42,1.25,l);c+=vec3(.9,.40,.16)*vM.z*l*l;}
       float soft=smoothstep(-.05,.9,vY);a*=mix(soft,1.,step(.5,vM.x));
       c=mix(c,vF.rgb*step(vM.x,.5),vF.a);gl_FragColor=vec4(c*a,a*(1.-vM.x));}`});
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; scene.add(this.mesh); this.key = new Float32Array(N); this.ord = [];
    // streaks
    const S = this.S = MOB ? 240 : 520; const h = new THREE.InstancedBufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); h.setIndex([0, 1, 2, 0, 2, 3]);
    const as = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(S * k), k); a.setUsage(THREE.DynamicDrawUsage); h.setAttribute(n, a); return a; }; this.sa = { a: as('iA', 4), b: as('iB', 3), c: as('iCc', 4) }; h.instanceCount = 0; this.sg = h; this.st = []; this.now = [];
    const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 iA,iCc;attribute vec3 iB;varying vec2 u;varying vec4 c;varying float hz;${HAZE}void main(){u=position.xy;c=iCc;vec4 a=viewMatrix*vec4(iA.xyz,1.),b=viewMatrix*vec4(iB,1.);if(a.z>-.1){float t=(-.1-b.z)/(a.z-b.z);a=mix(b,a,clamp(t,0.,1.));}if(b.z>-.1){float t=(-.1-a.z)/(b.z-a.z);b=mix(a,b,clamp(t,0.,1.));}
       vec4 p=mix(a,b,position.x);vec3 d=b.xyz-a.xyz;vec3 n=normalize(cross(normalize(d+vec3(1e-5)),normalize(p.xyz)));float w=max(iA.w,-p.z*.0011);p.xyz+=n*position.y*w;vec3 r=mix(iA.xyz,iB,position.x)-cameraPosition;float l=length(r);hz=1.-.8*hazeAmt(cameraPosition.y,r/l,l);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 u;varying vec4 c;varying float hz;void main(){float e=clamp(1.-abs(u.y),0.,1.);float k=pow(e,1.6);float l=mix(1.,smoothstep(0.,.25,u.x)*smoothstep(1.,.93,u.x),c.a);vec3 o=c.rgb*k*l+vec3(1.)*max(c.r,c.b)*.30*pow(e,8.)*l;gl_FragColor=vec4(o*hz,1.);}` });
    this.smesh = new THREE.Mesh(h, sm); this.smesh.frustumCulled = false; this.smesh.renderOrder = 11; scene.add(this.smesh);
    // lights
    this.L = []; for (let i = 0; i < (MOB ? 1 : 4); i++) { const l = new THREE.PointLight(0xffa050, 0, 40, 1.8); scene.add(l); this.L.push({ l, t: 0, d: 1, p: 0 }); }
    // debris
    const D = this.DN = MOB ? 60 : 150; const dg = new THREE.IcosahedronGeometry(1, 0); { const p = dg.attributes.position; const k = {}; for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); k[q] ??= .6 + Math.random() * .7; p.setXYZ(i, p.getX(i) * k[q], p.getY(i) * k[q], p.getZ(i) * k[q]); } dg.computeVertexNormals(); }
    this.dm = new THREE.InstancedMesh(dg, rubbleMat, D); this.dm.castShadow = !MOB; this.dm.frustumCulled = false; scene.add(this.dm); this.D = Array.from({ length: D }, () => ({ s: 0, p: new THREE.Vector3(0, -50, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), life: 0 })); this.di = 0; this.o = new THREE.Object3D();
    // scorch decals
    const K = this.KN = 48; this.km = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { map: { value: atlas } }, vertexShader: `varying vec2 u;varying float c;void main(){u=uv;c=mod(float(gl_InstanceID),3.);gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`, fragmentShader: `uniform sampler2D map;varying vec2 u;varying float c;void main(){vec2 k=vec2(4.+mod(9.+c,4.),4.+floor((9.+c)/4.));vec4 s=texture2D(map,(k+mix(vec2(.02),vec2(.98),u))/8.);gl_FragColor=vec4(vec3(.012,.010,.009),s.g*.86);}` }), K); this.km.frustumCulled = false; this.ki = 0; this.km.renderOrder = 2; for (let i = 0; i < K; i++) this.km.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); scene.add(this.km);
  }
  // sheet: 0 fire 8x8 | 1 smoke 8x8 | 2 blast 4x4 | 10+ single cells
  add(sheet, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, o = {}) {
    if (this.P.length >= this.N) { if (o.keep !== 1) return; this.P.shift(); }
    this.P.push({ sheet, x, y, z, vx, vy, vz, t: o.t0 || 0, life, s0, s1, r, g, b, a, rot: o.rot ?? rnd(6.28), vr: o.vr ?? rnd(-.4, .4), drag: o.drag ?? 1, grav: o.grav ?? 0, add: o.add ?? 0, heat: o.heat ?? 0, lit: o.lit ?? 0, asp: o.asp ?? 1, fr: o.fr ?? rnd(64), fps: o.fps ?? 24, fin: o.fin ?? .12 });
  }
  smoke(x, y, z, s, n = 1, dark = .09, up = 1.5, life = 3, o = {}) { for (let i = 0; i < n; i++) { const k = dark * rnd(.8, 1.3); this.add(1, x + rnd(-s, s) * .4, y + rnd(0, s) * .4, z + rnd(-s, s) * .4, rnd(-.6, .6) + .5, up * rnd(.6, 1.3), rnd(-.6, .6), life * rnd(.7, 1.3), s * .6, s * rnd(1.6, 2.6), k, k * .93, k * .9, .62, { fps: 9, drag: .5, lit: .10, vr: rnd(-.25, .25), ...o }); } }
  fire(x, y, z, s, n = 1) { for (let i = 0; i < n; i++) this.add(0, x + rnd(-s, s) * .45, y + s * .55, z + rnd(-s, s) * .45, rnd(-.2, .2), rnd(.8, 1.8), rnd(-.2, .2), rnd(.5, 1), s * rnd(.8, 1.2), s * rnd(1, 1.5), 1, 1, 1, .95, { add: 1, heat: 1.15, rot: rnd(-.25, .25), vr: 0, fps: 30, drag: .3 }); }
  glow(x, y, z, s, r, g, b, life = .12, cell = 10, o = {}) { this.add(cell, x, y, z, 0, 0, 0, life, s, s * 1.15, r, g, b, 1, { add: 1, fin: .01, ...o }); }
  sparks(x, y, z, n, sp, col = [3, 1.5, .5], life = .5, dir) { for (let i = 0; i < n; i++) { V.set(rnd(-1, 1), rnd(-.2, 1), rnd(-1, 1)).normalize(); if (dir) V.addScaledVector(dir, 1.1).normalize(); const v = sp * rnd(.3, 1); this.streak({ x, y, z, vx: V.x * v, vy: V.y * v, vz: V.z * v, len: .05, w: rnd(.008, .02), c: col, life: life * rnd(.5, 1.2), grav: 11, tail: 1 }); } }
  streak(o) { if (this.st.length < this.S) { o.t = 0; o.L = 0; this.st.push(o); } }
  line(ax, ay, az, bx, by, bz, w, r, g, b, tail = 0) { if (this.now.length < 60) this.now.push([ax, ay, az, w, bx, by, bz, r, g, b, tail]); }
  light(x, y, z, col, p, d, dist = 45) { let b = this.L[0]; for (const l of this.L) if (l.t <= 0) { b = l; break; } else if (l.p * l.t / l.d < b.p * b.t / b.d) b = l; if (b.t > 0 && b.p * b.t / b.d > p) return; b.l.position.set(x, y, z); b.l.color.set(col); b.l.distance = dist; b.p = p; b.t = b.d = d; }
  chunk(x, y, z, n, sp, s = .2) { for (let i = 0; i < n; i++) { const d = this.D[this.di = (this.di + 1) % this.DN]; d.p.set(x, y, z); d.v.set(rnd(-1, 1), rnd(.5, 1.6), rnd(-1, 1)).multiplyScalar(sp * rnd(.4, 1)); d.w.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)); d.s = s * rnd(.4, 1.5); d.life = rnd(3, 6); } }
  scorch(x, z, r) { const o = this.o; o.position.set(x, groundY(x, z) + .03, z); o.rotation.set(0, rnd(6.28), 0); o.scale.set(r, 1, r); o.updateMatrix(); this.km.setMatrixAt(this.ki, o.matrix); this.ki = (this.ki + 1) % this.KN; this.km.instanceMatrix.needsUpdate = true; }
  explode(x, y, z, s = 1, { alien = 0, ground = 1, light = 1, chunks = 1 } = {}) { // s ~ radius/4
    const c = alien ? [.35, 1.5, 2.2] : [1, 1, 1], k = MOB ? .55 : 1;
    this.glow(x, y + s, z, s * 9, alien ? .8 : 4, alien ? 3 : 2, alien ? 4 : .9, .14, 11); this.add(12, x, y + .4, z, 0, 0, 0, .38, s * 1.5, s * 9, .9, .7, .55, .55, { add: 1, fin: .01 });
    for (let i = 0; i < 6 * k; i++) this.add(alien ? 2 : 0, x + rnd(-1, 1) * s * 1.2, y + s * rnd(.4, 2), z + rnd(-1, 1) * s * 1.2, rnd(-2, 2) * s, rnd(1, 4) * s, rnd(-2, 2) * s, rnd(.35, .8), s * rnd(1.4, 2.2), s * rnd(3, 4.6), c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, 1, { add: 1, heat: alien ? 0 : 1.5, fps: alien ? 26 : 38, fr: 0, drag: 2.5, vr: rnd(-1, 1), fin: .02 });
    for (let i = 0; i < 3 * k; i++) this.add(2, x + rnd(-1, 1) * s * .6, y + s, z + rnd(-1, 1) * s * .6, 0, s, 0, .5, s * 2, s * 4.4, c[0] * 1.6, c[1] * 1.3, c[2], 1, { add: 1, heat: alien ? 0 : 1.3, fps: 32, fr: 0, fin: .01 });
    for (let i = 0; i < 9 * k; i++) this.smoke(x + rnd(-1, 1) * s, y + s * rnd(.3, 2), z + rnd(-1, 1) * s, s * rnd(1.4, 2.4), 1, .075, rnd(1, 3), rnd(2, 4.5), { lit: .55, drag: 1.2 });
    if (ground) for (let i = 0; i < 8 * k; i++) { const a = rnd(6.28), v = s * rnd(3, 8); this.add(16 + i % 3, x + Math.cos(a) * s, y + .4, z + Math.sin(a) * s, Math.cos(a) * v, rnd(.5, 3) * s, Math.sin(a) * v, rnd(1.2, 2.4), s * .9, s * rnd(2.6, 4), .24, .20, .165, .6, { drag: 2.6, fin: .05 }); }
    this.sparks(x, y + .5, z, Math.round(20 * k), 14 * Math.sqrt(s), alien ? [.5, 2.2, 3.4] : [4, 1.9, .6], .8); if (chunks) this.chunk(x, y + .5, z, Math.round(9 * k * chunks), 9 * Math.sqrt(s), .16 * Math.sqrt(s));
    if (light) this.light(x, y + 1.5 + s, z, alien ? 0x59c8ff : 0xff9a45, 900 * s, .42, 30 + 14 * s); if (ground) this.scorch(x, z, s * 3.4);
  }
  update(dt, cam) {
    const P = this.P, A = this.a, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z; let n = 0;
    for (let i = 0; i < P.length; i++) { const p = P[i]; p.t += dt; if (p.t >= p.life) continue; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k - p.grav * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt; p.d = (p.x - cx) ** 2 + (p.y - cy) ** 2 + (p.z - cz) ** 2; P[n++] = p; } P.length = n;
    P.sort((a, b) => b.d - a.d);
    for (let i = 0; i < n; i++) {
      const p = P[i], u = p.t / p.life, s = p.s0 + (p.s1 - p.s0) * (1 - (1 - u) * (1 - u)); let al = p.a * Math.min(1, u / p.fin) * (1 - u) ** (p.add ? .7 : 1.1); let X, Y, z;
      if (p.sheet < 2) { const f = Math.floor(p.fr + p.t * p.fps) % 64; X = (f % 8) + p.sheet * 8; Y = f >> 3; z = 1 / 16; } else if (p.sheet === 2) { const f = Math.min(15, Math.floor(p.t / p.life * 16)); X = f % 4; Y = (f >> 2) + 4; z = 1 / 8; } else { const c = p.sheet - 10; X = 4 + c % 4; Y = 4 + (c >> 2); z = 1 / 8; }
      A.p.array.set([p.x, p.y, p.z, s], i * 4); A.c.array.set([p.r, p.g, p.b, al], i * 4); A.t.array.set([X, Y, z, p.rot], i * 4); A.m.array.set([p.add, p.heat, p.lit * (1 - u) ** 3, p.asp], i * 4);
    }
    this.g.instanceCount = n; for (const k in A) { A[k].clearUpdateRanges(); A[k].addUpdateRange(0, n * 4); A[k].needsUpdate = true; }
    // streaks
    const S = this.st, B = this.sa; let m = 0, q = 0;
    for (let i = 0; i < S.length; i++) {
      const o = S[i]; o.t += dt; if (o.t >= o.life) { continue; } if (o.grav) o.vy -= o.grav * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.grav && o.y < .04) { o.y = .04; o.vy *= -.35; o.vx *= .6; o.vz *= .6; }
      S[m++] = o; const f = o.tail ? 1 - o.t / o.life : 1, L = Math.min(o.len, o.t); B.a.array.set([o.x - o.vx * L, o.y - o.vy * L, o.z - o.vz * L, o.w], q * 4); B.b.array.set([o.x, o.y, o.z], q * 3); B.c.array.set([o.c[0] * f, o.c[1] * f, o.c[2] * f, 1], q * 4); q++;
    } S.length = m;
    for (const l of this.now) { if (q >= this.S) break; B.a.array.set([l[0], l[1], l[2], l[3]], q * 4); B.b.array.set([l[4], l[5], l[6]], q * 3); B.c.array.set([l[7], l[8], l[9], l[10]], q * 4); q++; } this.now.length = 0;
    this.sg.instanceCount = q; B.a.needsUpdate = B.b.needsUpdate = B.c.needsUpdate = true;
    for (const l of this.L) if (l.t > 0) { l.t -= dt; l.l.intensity = l.p * Math.max(0, l.t / l.d) ** 1.6; }
    const o = this.o; this.D.forEach((d, i) => { if (d.s > 0) { d.life -= dt; if (d.life < 0) d.s = 0; d.v.y -= 14 * dt; d.p.addScaledVector(d.v, dt); const gy = groundY(d.p.x, d.p.z) + d.s * .4; if (d.p.y < gy) { d.p.y = gy; d.v.y *= -.3; d.v.x *= .6; d.v.z *= .6; d.w.multiplyScalar(.5); } d.r.x += d.w.x * dt; d.r.y += d.w.y * dt; } o.position.copy(d.p); o.rotation.copy(d.r); o.scale.setScalar(d.s * clamp(d.life, 0, 1)); o.updateMatrix(); this.dm.setMatrixAt(i, o.matrix); }); this.dm.instanceMatrix.needsUpdate = true;
  }
}
