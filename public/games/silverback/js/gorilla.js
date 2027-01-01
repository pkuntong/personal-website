// The silverback: Blender mesh, shell fur, and a control rig (hips, spine, head, jaw, four IK limbs)
// driven by procedural gaits and keyed attacks, with springs for weight.
import * as THREE from 'three';
import { unpack, unb64, tex, pad4 } from './assets.js';
import { MOB, clamp, lerp, sstep, damp, wrap, ease, spring, TAU } from './core.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion; export const GS = 1.18;
const CH = 'hx hy hz hu hw hr su sw sr nu nw nr jaw Lx Ly Lz Rx Ry Rz LO RO LS RS LC RC lx ly lz rx ry rz lp rp shL shR'.split(' '), K = Object.fromEntries(CH.map((c, i) => [c, i])), NC = CH.length;
const BODY = new Set('hx hy hz hu hw hr su sw sr nu nw nr'.split(' ').map(c => K[c]));
const D2R = Math.PI / 180, ANG = new Set('hu hw hr su sw sr nu nw nr lp rp'.split(' '));
const REST = { hx: 0, hy: 0, hz: 0, hu: 0, hw: 0, hr: 0, su: 0, sw: 0, sr: 0, nu: 0, nw: 0, nr: 0, jaw: 0, Lx: .385, Ly: .175, Lz: .43, Rx: -.385, Ry: .175, Rz: .43, LO: 0, RO: 0, LS: 0, RS: 0, LC: 0, RC: 0, lx: .285, ly: .115, lz: -.465, rx: -.285, ry: .115, rz: -.465, lp: 0, rp: 0, shL: 0, shR: 0 };
const mk = (o, b = REST) => { const a = new Float32Array(NC); for (const c of CH) { let v = o[c] ?? b[c]; if (ANG.has(c) && o[c] !== undefined) v *= D2R; a[K[c]] = v; } return a; };
const P = {
  quad: mk({}),
  stand: mk({ hy: .0, hz: .30, hu: 50, su: 16, nu: 0, Lx: .62, Ly: .62, Lz: .50, Rx: -.62, Ry: .62, Rz: .50, LO: 1, RO: 1, lx: .30, lz: -.20, rx: -.30, rz: -.20 }),
  crouch: mk({ hy: -.12, hu: -6, su: -4, nu: 12 })
};
const S = (o, b = 'quad') => { const a = new Float32Array(P[b]); for (const c in o) a[K[c]] = ANG.has(c) ? o[c] * D2R : o[c]; return a; };
// Each action: keys of [time, pose, easing]; `hit` times fire callbacks.
export const ACT = {
  swipeR: { len: .56, hit: [.20], keys: [[0, 0], [.12, S({ hu: 26, su: 12, sw: -38, hw: -12, nu: 4, nw: 8, jaw: .35, Rx: -1.0, Ry: .95, Rz: -.05, RO: 1, Lx: .45, Lz: .52, hy: .05, hz: .06 }), 'out'], [.185, S({ hu: 24, su: 6, sw: 4, nu: 2, jaw: .6, Rx: -.62, Ry: .72, Rz: 1.12, RO: 1, RC: -.4, Lx: .45, Lz: .46, hy: .04, hz: .16 }), 'in'], [.25, S({ hu: 20, su: 2, sw: 44, hw: 10, nu: 0, jaw: .7, Rx: .42, Ry: .62, Rz: 1.05, RO: 1, RC: -.4, Lx: .50, Lz: .36, hz: .20 }), 'lin'], [.34, S({ hu: 14, sw: 50, hw: 12, jaw: .3, Rx: .72, Ry: .50, Rz: .55, RO: 1, Lx: .52, Lz: .32, hz: .16 }), 'out'], [.56, 0, 'io']] },
  slam: { len: .82, hit: [.36], keys: [[0, 0], [.20, S({ hy: .14, hu: 58, su: 22, nu: -8, jaw: .8, hz: .26, Lx: .22, Ly: 2.12, Lz: .10, Rx: -.22, Ry: 2.12, Rz: .10, LO: 1, RO: 1, lz: -.22, rz: -.22 }), 'out'], [.27, S({ hy: .16, hu: 60, su: 24, nu: -10, jaw: 1, hz: .30, Lx: .20, Ly: 2.18, Lz: -.02, Rx: -.20, Ry: 2.18, Rz: -.02, LO: 1, RO: 1, lz: -.20, rz: -.20 }), 'io'], [.36, S({ hy: -.10, hu: 6, su: -26, nu: 6, jaw: 1, hz: .24, Lx: .17, Ly: .15, Lz: 1.02, Rx: -.17, Ry: .15, Rz: 1.02, LO: .8, RO: .8, lz: -.20, rz: -.20 }), 'in3'], [.52, S({ hy: -.12, hu: 4, su: -24, nu: 14, jaw: .6, hz: .22, Lx: .18, Ly: .15, Lz: 1.0, Rx: -.18, Ry: .15, Rz: 1.0, LO: .8, RO: .8, lz: -.22, rz: -.22 }), 'out'], [.82, 0, 'io']] },
  pound: { len: 1.18, hit: [.66], keys: [[0, 0], [.18, S({ hy: -.20, hu: -4, su: -8, nu: 14, jaw: .4 }), 'out'], [.36, S({ hy: .20, hu: 62, su: 26, nu: -10, jaw: 1, hz: .26, Lx: .26, Ly: 2.15, Lz: .05, Rx: -.26, Ry: 2.15, Rz: .05, LO: 1, RO: 1, ly: .26, ry: .20, lz: -.42, rz: -.32, lp: 35, rp: 35 }), 'out'], [.54, S({ hy: .20, hu: 64, su: 30, nu: -14, jaw: 1, hz: .26, Lx: .22, Ly: 2.2, Lz: -.1, Rx: -.22, Ry: 2.2, Rz: -.1, LO: 1, RO: 1, ly: .30, ry: .28, lz: -.40, rz: -.36, lp: 30, rp: 30 }), 'io'], [.66, S({ hy: -.20, hu: 0, su: -28, nu: 10, jaw: 1, hz: .24, Lx: .26, Ly: .15, Lz: .95, Rx: -.26, Ry: .15, Rz: .95, LO: .8, RO: .8, lz: -.22, rz: -.22 }), 'in3'], [.90, S({ hy: -.20, hu: 0, su: -24, nu: 20, jaw: .8, hz: .20, Lx: .28, Ly: .15, Lz: .92, Rx: -.28, Ry: .15, Rz: .92, LO: .8, RO: .8, lz: -.24, rz: -.24 }), 'out'], [1.18, 0, 'io']] },
  grab: { len: .46, hit: [.16], keys: [[0, 0], [.16, S({ hy: .02, hu: 26, su: -4, nu: 6, jaw: .5, hz: .22, Lx: .20, Ly: .85, Lz: 1.12, Rx: -.20, Ry: .85, Rz: 1.12, LO: 1, RO: 1, LC: -.6, RC: -.6, lz: -.30, rz: -.40 }), 'out'], [.28, S({ hu: 34, su: 4, nu: 2, jaw: .4, hz: .20, Lx: .16, Ly: .95, Lz: .85, Rx: -.16, Ry: .95, Rz: .85, LO: 1, RO: 1, lz: -.30, rz: -.38 }), 'io'], [.46, 0, 'io']] },
  throw: { len: .60, hit: [.21], keys: [[0, 0], [.12, S({ hy: .12, hu: 66, su: 30, nu: -14, hz: .26, jaw: .7, Lx: .26, Ly: 2.0, Lz: -.25, Rx: -.26, Ry: 2.0, Rz: -.25, LO: 1, RO: 1, lz: -.10, rz: -.40 }, 'stand'), 'out'], [.21, S({ hy: .06, hu: 38, su: -6, nu: 4, hz: .34, jaw: 1, Lx: .24, Ly: 1.55, Lz: .95, Rx: -.24, Ry: 1.55, Rz: .95, LO: 1, RO: 1, lz: -.05, rz: -.40 }, 'stand'), 'in'], [.32, S({ hy: 0, hu: 18, su: -20, nu: 12, hz: .34, jaw: .7, Lx: .30, Ly: .70, Lz: 1.05, Rx: -.30, Ry: .70, Rz: 1.05, LO: 1, RO: 1, lz: -.05, rz: -.40 }, 'stand'), 'out'], [.60, 0, 'io']] },
  roar: { len: 1.95, hit: [.34], beat: [.30, 1.55], keys: [[0, 0], [.26, S({ su: 20, nu: 16, jaw: 1, shL: .2, shR: .2 }, 'stand'), 'out'], [1.58, S({ su: 22, nu: 18, jaw: 1 }, 'stand'), 'io'], [1.95, 0, 'io']] },
  leap: { len: .74, hit: [.56], keys: [[0, 0], [.12, S({ hy: -.18, hu: -8, su: -6, nu: 16 }), 'out'], [.26, S({ hy: .10, hu: 18, su: 14, nu: 6, jaw: .6, Lx: .42, Ly: .75, Lz: .98, Rx: -.42, Ry: .75, Rz: .98, LO: 1, RO: 1, ly: .30, ry: .30, lz: -.95, rz: -.95, lp: 40, rp: 40 }), 'out'], [.46, S({ hy: .08, hu: 0, su: 0, nu: 10, jaw: .5, Lx: .40, Ly: .30, Lz: .92, Rx: -.40, Ry: .30, Rz: .92, LO: .5, RO: .5, ly: .30, ry: .30, lz: -.20, rz: -.20, lp: 15, rp: 15 }), 'io'], [.56, S({ hy: -.18, hu: -4, su: -14, nu: 20, Lz: .60, Rz: .60, lz: -.22, rz: -.22 }), 'in'], [.74, 0, 'io']] },
  shake: { len: .80, hit: [.18, .42], keys: [[0, 0], [.10, S({ hr: 16, sr: 26, sw: 22, nu: 5, nr: 30, jaw: .8, hy: .06, hu: 12 }), 'out'], [.24, S({ hr: -18, sr: -34, sw: -26, nr: -34, jaw: .9, hy: .02, hu: 14, Rx: -.95, Ry: .8, Rz: .1, RO: 1 }), 'io'], [.40, S({ hr: 18, sr: 34, sw: 28, nr: 34, jaw: .9, hy: .05, hu: 14, Lx: .95, Ly: .8, Lz: .1, LO: 1 }), 'io'], [.56, S({ hr: -10, sr: -18, sw: -10, nr: -20, jaw: .5 }), 'io'], [.80, 0, 'io']] },
  die: { len: 2.6, hit: [1.0], keys: [[0, 0], [.5, S({ hy: -.05, hu: 24, su: 14, nu: 22, jaw: 1, hr: -8, Rx: -.6, Ry: .6, Rz: .6, RO: 1 }), 'out'], [1.0, S({ hy: -.36, hu: -4, su: -12, sr: 16, nu: -18, nr: 18, hr: 10, jaw: .5, Lx: .62, Lz: .70, Rx: -.55, Rz: .75, lz: -.30, rz: -.62 }), 'in'], [1.7, S({ hy: -.44, hu: -10, su: -20, sr: 26, nu: -34, nr: 34, hr: 20, jaw: .35, Lx: .80, Ly: .10, Lz: .85, Rx: -.70, Ry: .10, Rz: .92, LO: .6, RO: .6, lz: -.20, rz: -.75 }), 'io'], [2.6, S({ hy: -.45, hu: -10, su: -22, sr: 27, nu: -38, nr: 36, hr: 21, jaw: .2, Lx: .80, Ly: .10, Lz: .85, Rx: -.70, Ry: .10, Rz: .92, LO: .6, RO: .6, lz: -.20, rz: -.75 }), 'io']], stay: true }
};
ACT.swipeL = { ...ACT.swipeR, keys: ACT.swipeR.keys.map(k => k[1] ? [k[0], mirror(k[1]), k[2]] : k) };
function mirror(a) { const o = new Float32Array(a); for (const [l, r] of [['Lx', 'Rx'], ['Ly', 'Ry'], ['Lz', 'Rz'], ['LO', 'RO'], ['LS', 'RS'], ['LC', 'RC'], ['lx', 'rx'], ['ly', 'ry'], ['lz', 'rz'], ['lp', 'rp'], ['shL', 'shR']]) { const s = l.endsWith('x') ? -1 : 1; o[K[l]] = a[K[r]] * s; o[K[r]] = a[K[l]] * s; } for (const c of ['hx', 'hw', 'hr', 'sw', 'sr', 'nw', 'nr']) o[K[c]] = -a[K[c]]; return o; }
const FURV = `attribute vec3 comb; attribute float len; attribute vec3 col; attribute float shell; uniform vec3 uSway; uniform float uShells; varying float vH; varying vec3 vCol; varying vec3 vDir; varying float vLen;`;
export class Gorilla {
  async load(scene, D) {
    this.B = D.bones; this.b = {}; D.bones.forEach((n, i) => this.b[n] = i); this.par = D.parent; this.h = D.heads.map(a => new V3(...a)); this.jawOpen = D.jawOpen; const n = this.B.length;
    this.bones = D.bones.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; }); this.skel = new THREE.Skeleton(this.bones, this.h.map(p => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
    this.pos = new V3(); this.yaw = 0; this.y = 0; this.gp = this.h.map(() => new V3()); this.gq = this.h.map(() => new Q4()); this.cur = new Float32Array(P.quad); this.vel = new Float32Array(NC); this.tgt = new Float32Array(P.quad); this.loco = new Float32Array(NC);
    this.phase = 0; this.speed = 0; this.act = null; this.w = 0; this.from = new Float32Array(NC); this.stance = 0; this.hold = 0; this.breath = 0; this.exert = .2; this.look = { y: 0, p: 0 }; this.lean = 0; this.sway = new V3(); this.swayV = new V3(); this.lastV = new V3(); this.onHit = null; this.onStep = null; this.steps = [0, 0, 0, 0]; this.dead = false; this.jawAdd = 0; this.blink = 0;
    const [c, nr, m] = await Promise.all([tex('gor_c', { srgb: true, max: 1024 }), tex('gor_n', { max: 1024 }), tex('gor_m', { max: 512 })]); this.uni = { uSway: { value: new V3() }, uShells: { value: MOB ? 9 : 17 }, uWet: { value: 0 }, uHurt: { value: 0 } };
    const g = unpack(D.body); const mat = new THREE.MeshStandardMaterial({ map: c, roughness: 1, metalness: 0 }); mat.defines = { USE_UV: '' };
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uni, { tN: { value: nr }, tM: { value: m } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying mat3 vSk;').replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n vSk=mat3(skinMatrix);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tN,tM; varying mat3 vSk; vec4 gM;').replace('#include <map_fragment>', 'vec3 al=texture2D(map,vMapUv).rgb; gM=texture2D(tM,vMapUv); diffuseColor.rgb=al*.27;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gM.g*.86;').replace('#include <normal_fragment_maps>', 'vec3 on=texture2D(tN,vMapUv).xyz*2.-1.; normal=normalize((viewMatrix*vec4(normalize(vSk*on),0.)).xyz);').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gM.r;reflectedLight.indirectSpecular*=gM.r*gM.r;reflectedLight.directDiffuse*=mix(1.,gM.r,.5);reflectedLight.directSpecular*=gM.r;');
    };
    const mesh = this.mesh = new THREE.SkinnedMesh(g, mat); this.bind(mesh); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
    // eyes, teeth, tongue
    const e = unpack(D.ext); e.setAttribute('col', new THREE.BufferAttribute(pad4(unb64(D.ext.col), Uint8Array), 4, true)); const em = new THREE.MeshStandardMaterial({ roughness: .5, metalness: 0 }); em.defines = { USE_UV: '' };
    em.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 col; varying vec3 vC; varying float vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=col*col; vG=uv.x;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC; varying float vG;').replace('#include <map_fragment>', 'diffuseColor.rgb=vC;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.42,.04,step(.8,vG));'); };
    const ext = this.ext = new THREE.SkinnedMesh(e, em); this.bind(ext); scene.add(ext);
    // fur shells, one instanced draw
    const f0 = unpack(D.fur), f = new THREE.InstancedBufferGeometry(); f.index = f0.index; for (const k in f0.attributes) f.setAttribute(k, f0.attributes[k]);
    f.setAttribute('comb', new THREE.BufferAttribute(pad4(new Int8Array(unb64(D.fur.cb).buffer)), 4, true)); const ln = unb64(D.fur.ln); f.setAttribute('len', new THREE.BufferAttribute(Float32Array.from(ln, x => x / 255 * .08), 1)); f.setAttribute('col', new THREE.BufferAttribute(pad4(unb64(D.fur.col), Uint8Array), 4, true));
    const NSH = this.uni.uShells.value; f.setAttribute('shell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: NSH }, (_, i) => (i + 1) / NSH), 1)); f.instanceCount = NSH;
    const st = this.strands(), fm = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, map: st }), rep = (11 * .30 / D.fur.dens).toFixed(2);
    fm.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + FURV)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(normal+comb*.35*shell); vec3 fdir=normalize(normal*(1.05-.55*shell)+comb*(.35+.85*shell));')
        .replace('#include <begin_vertex>', 'float h=shell; vH=h; vCol=col*col; vLen=len; vec3 transformed=position+fdir*len*h*.95;')
        .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n{vec3 sv=uSway*h*h*len*11.;float sl=length(sv);transformed+=sv/max(1.,sl/(len*.8+1e-4));} vDir=normalize((viewMatrix*vec4(mat3(skinMatrix)*fdir,0.)).xyz);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; varying vec3 vCol; varying vec3 vDir; varying float vLen; uniform float uHurt;')
        .replace('#include <map_fragment>', `vec4 st=texture2D(map,vMapUv*${rep}); vec4 cl=texture2D(map,vMapUv*${(rep * .13).toFixed(3)}+.37); float lod=clamp((length(dFdx(vMapUv*${rep}*256.))+length(dFdy(vMapUv*${rep}*256.)))*.12-.25,0.,1.); float hh=mix(st.r,.62,lod*.55)*(.70+.42*cl.g); if(hh<vH*.97)discard; if(vLen<.0018+.009*st.b*(.4+cl.g))discard;
          float tip=vH; diffuseColor.rgb=vCol*(.42+1.05*pow(tip,1.2))*(.74+.52*st.b)*(.84+.36*cl.b);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=.92;')
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=.35+1.15*vH; reflectedLight.indirectSpecular*=.30*vH;
          #if NUM_DIR_LIGHTS>0
          { vec3 L=directionalLights[0].direction,V=normalize(vViewPosition),H=normalize(L+V); vec3 T=normalize(vDir+(st.b-.5)*.35); float th=dot(T,H),tl=dot(T,L); float sp=pow(max(0.,sqrt(1.-th*th)),42.),sp2=pow(max(0.,sqrt(1.-th*th)),9.); float lit=clamp(dot(reflectedLight.directDiffuse,vec3(.33))/max(1e-4,dot(diffuseColor.rgb,vec3(.33))*max(.08,dot(normal,L)))*.32,0.,1.);
            vec3 sun=directionalLights[0].color; reflectedLight.directSpecular=sun*lit*vH*(sp*.060*vec3(1.,.95,.88)+sp2*.16*(vCol+.016))*smoothstep(-.1,.5,dot(normal,L)+.25);
            float rim=pow(1.-abs(dot(normal,V)),3.)*max(0.,.35-dot(V,L)*.65); reflectedLight.directSpecular+=sun*rim*vH*vH*(vCol*2.2+.045); }
          #endif`);
    }; this.furMat = fm;
    const fur = this.fur = new THREE.SkinnedMesh(f, fm); this.bind(fur); fur.receiveShadow = true; scene.add(fur);
    // limb geometry
    const L = (a, b_) => this.h[this.b[a]].distanceTo(this.h[this.b[b_]]); this.len = { ua: L('ArmL', 'ForeL'), fa: L('ForeL', 'HandL'), th: L('ThighL', 'ShinL'), sh: L('ShinL', 'FootL') };
    this.cols = Array.from({ length: 11 }, () => ({ x: 0, y: 0, z: 0, r: .3 })); this.solve(1 / 60); return this;
  }
  bind(m) { m.bindMode = 'detached'; m.bind(this.skel, new THREE.Matrix4()); m.frustumCulled = false; }
  strands() {
    const n = 256, c = 64, d = new Uint8Array(n * n * 4), cell = n / c, rs = i => { const s = Math.sin(i * 91.7 + 11.3) * 43758.5; return s - Math.floor(s); };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let best = 0, tone = .5; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = (Math.floor(x / cell) + i + c) % c, cy = (Math.floor(y / cell) + j + c) % c, id = cx + cy * c, px = (Math.floor(x / cell) + i + .2 + .6 * rs(id)) * cell, py = (Math.floor(y / cell) + j + .2 + .6 * rs(id + 9999)) * cell, dd = Math.hypot(x + .5 - px, y + .5 - py) / cell, hh = .55 + .45 * rs(id + 5555), v = hh * (1 - (dd / .82) ** 2); if (v > best) { best = v; tone = rs(id + 777); } }
      const o = (y * n + x) * 4, sm = (Math.sin(x / n * TAU * 3 + Math.sin(y / n * TAU * 2) * 1.6) * .25 + Math.sin(y / n * TAU * 4 + Math.sin(x / n * TAU * 3)) * .25 + .5); d[o] = best * 255; d[o + 1] = sm * 255; d[o + 2] = tone * 255; d[o + 3] = 255;
    } const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = MOB ? 2 : 8; t.needsUpdate = true; return t;
  }
  play(name, sp = 1) { const a = ACT[name]; this.act = { name, a, t: 0, sp, fired: 0, beat: 0 }; this.from.set(this.cur); }
  busy() { return !!this.act; }
  // gait: fills this.loco for the current speed
  gait(dt) {
    const L = this.loco, v = this.speed / GS, k = this.hold; L.set(P.quad);
    const run = sstep(2.6, 5.4, this.speed), cyc = lerp(1.15, .47, sstep(.4, 7, this.speed)), duty = lerp(.66, .36, run), mv = sstep(.05, .7, this.speed); this.phase = (this.phase + dt / cyc) % 1;
    const stride = clamp(v * cyc * duty, 0, 1.12), offs = run > .5 ? [0, .14, .52, .64] : [.0, .5, .75, .25]; // Lhand Rhand Lfoot Rfoot
    if (this._run !== (run > .5)) this._run = run > .5;
    const names = [['Lx', 'Ly', 'Lz'], ['Rx', 'Ry', 'Rz'], ['lx', 'ly', 'lz'], ['rx', 'ry', 'rz']];
    for (let i = 0; i < 4; i++) {
      const p = (this.phase + offs[i]) % 1, st = p < duty; let z, y = 0; if (st) z = lerp(.5, -.5, p / duty); else { const u = (p - duty) / (1 - duty); z = lerp(-.5, .5, ease.io(u)); y = Math.sin(u * Math.PI) * (i < 2 ? lerp(.10, .26, run) : lerp(.08, .22, run)); }
      const [X, Y, Z] = names[i]; const c = i < 2 ? .08 * run : .06 * run; L[K[Z]] += z * stride * mv + c; L[K[Y]] += y * mv; if (i < 2) { L[K[i ? 'RO' : 'LO']] = st ? 0 : mv * .55 * Math.sin(clamp((p - duty) / (1 - duty)) * Math.PI); } else L[K[i === 2 ? 'lp' : 'rp']] = (st ? sstep(.75, 1, p / duty) * .5 : .7 * Math.sin((p - duty) / (1 - duty) * Math.PI)) * mv * (.5 + run * .6);
      if (st && !this.steps[i] && mv > .3) { this.steps[i] = 1; this.onStep?.(i, run); } else if (!st) this.steps[i] = 0;
    }
    const a = this.phase * TAU; L[K.hy] += mv * (lerp(.018 * Math.cos(a * 2), .085 * Math.sin(a + 1.9), run)) - .03 * run; L[K.hu] += mv * lerp(.012 * Math.sin(a * 2), .17 * Math.sin(a + .2), run); L[K.su] += mv * run * .20 * Math.sin(a - 1.0); L[K.sw] += mv * (1 - run) * .11 * Math.sin(a); L[K.hw] += mv * (1 - run) * .08 * Math.sin(a + 2.4); L[K.hr] += mv * (1 - run) * .05 * Math.sin(a + 1.2); L[K.nu] += .03 * run * Math.sin(a + 2);
    // idle weight shift + breathing
    const t = this.breath, id = 1 - mv; L[K.hx] += id * .020 * Math.sin(t * .31); L[K.sw] += id * .05 * Math.sin(t * .23 + 1); L[K.nw] += id * .10 * Math.sin(t * .17); L[K.hy] += id * .006 * Math.sin(t); L[K.su] += (.018 + .035 * this.exert) * Math.sin(t); L[K.jaw] += .10 * this.exert * (.6 + .4 * Math.sin(t)); L[K.shL] = L[K.shR] = .02 * Math.sin(t);
    if (k > .001) { // carrying a man overhead: walk upright
      const s = this._st ||= new Float32Array(NC); s.set(P.stand); const w = mv * Math.min(1, stride * 1.5); for (let i = 0; i < 2; i++) { const p = (this.phase * 1.0 + i * .5) % 1, z = p < .6 ? lerp(.5, -.5, p / .6) : lerp(-.5, .5, (p - .6) / .4), y = p < .6 ? 0 : Math.sin((p - .6) / .4 * Math.PI) * .13; s[K[i ? 'rz' : 'lz']] += z * w * .62; s[K[i ? 'ry' : 'ly']] += y * w; }
      s[K.hr] = .09 * Math.sin(a) * w; s[K.hy] += .02 * Math.cos(a * 2) * w; s[K.Lx] = .30; s[K.Rx] = -.30; s[K.Ly] = s[K.Ry] = 1.98 + .02 * Math.sin(t); s[K.Lz] = s[K.Rz] = .34; s[K.nu] = .1; s[K.jaw] = .5; for (let i = 0; i < NC; i++) L[i] = lerp(L[i], s[i], k);
    }
  }
  update(dt) {
    this.breath += dt * lerp(1.7, 6.2, this.exert); this.holdT = this.holding ? 1 : 0; this.hold = damp(this.hold, this.holdT, 14, dt); this.gait(dt); const T = this.tgt, L = this.loco; T.set(L); let fast = 0;
    if (this.act) {
      const A = this.act, a = A.a, k = a.keys; A.t += dt * A.sp; let i = 1; while (i < k.length - 1 && A.t > k[i][0]) i++; const p0 = k[i - 1], p1 = k[i], u = ease[p1[2] || 'io'](clamp((A.t - p0[0]) / (p1[0] - p0[0]))), q0 = i === 1 ? this.from : p0[1] || L, q1 = p1[1] || L; for (let c = 0; c < NC; c++) T[c] = lerp(q0[c], q1[c], u); fast = 1;
      if (a.beat && A.t > a.beat[0] && A.t < a.beat[1]) { const b = (A.t - a.beat[0]) * 7.4, l = Math.pow(Math.abs(Math.sin(b * Math.PI / 2)), .7), r = Math.pow(Math.abs(Math.cos(b * Math.PI / 2)), .7), w = sstep(a.beat[0], a.beat[0] + .08, A.t) * sstep(a.beat[1], a.beat[1] - .1, A.t); const set = (h, s, q) => { T[K[h + 'S']] = w; T[K[h + 'x']] = lerp(T[K[h + 'x']], s * lerp(.17, .52, q), w); T[K[h + 'y']] = lerp(T[K[h + 'y']], lerp(.655, .50, q), w); T[K[h + 'z']] = lerp(T[K[h + 'z']], lerp(.36, .44, q), w); }; set('L', 1, l); set('R', -1, r); const n = Math.floor(b); if (n !== A.beat) { A.beat = n; this.onBeat?.(n); } }
      while (A.fired < a.hit.length && A.t >= a.hit[A.fired]) { const n = A.fired++; this.onHit?.(A.name, n); }
      if (A.t >= a.len && !a.stay) this.act = null;
    }
    T[K.nw] += this.look.y; T[K.nu] += this.look.p; T[K.hr] += this.lean; T[K.jaw] = Math.max(T[K.jaw], this.jawAdd); this.jawAdd = Math.max(0, this.jawAdd - dt * 2.4);
    const c = this.cur, vv = this.vel; for (let i = 0; i < NC; i++) if (BODY.has(i)) { const r = spring(c[i], vv[i], T[i], fast ? 46 : 26, fast ? .82 : .72, dt); c[i] = r[0]; vv[i] = r[1]; } else c[i] = lerp(c[i], T[i], 1 - Math.exp(-(fast ? 62 : 40) * dt));
    this.solve(dt);
  }
  punch(x, z, k) { // flinch: push the springs in local space
    const cs = Math.cos(-this.yaw), sn = Math.sin(-this.yaw), lx = x * cs + z * sn, lz = -x * sn + z * cs; this.vel[K.hr] -= lx * k * 1.6; this.vel[K.sr] -= lx * k * 2.4; this.vel[K.su] += lz * k * 1.8; this.vel[K.nw] += lx * k * 2; this.jawAdd = Math.max(this.jawAdd, .3 + k * .1);
  }
  solve(dt) {
    const c = this.cur, b = this.b, h = this.h, q = this.gq, p = this.gp, _q = tq, w = tv[0]; const eu = (x, y, z, o) => o.setFromEuler(te.set(-x, y, z, 'YXZ'));
    eu(c[K.hu], c[K.hw], c[K.hr], q[b.Hips]); p[b.Hips].copy(h[b.Hips]); p[b.Hips].x += c[K.hx]; p[b.Hips].y += c[K.hy]; p[b.Hips].z += c[K.hz];
    const fk = i => { const r = this.par[i]; p[i].copy(h[i]).sub(h[r]).applyQuaternion(q[r]).add(p[r]); }, sp = eu(c[K.su] / 3, c[K.sw] / 3, c[K.sr] / 3, _q[0]);
    for (const n of ['Spine1', 'Spine2', 'Chest']) { const i = b[n]; fk(i); q[i].copy(q[this.par[i]]).multiply(sp); }
    const hd = eu(c[K.nu], c[K.nw], c[K.nr], _q[1]); fk(b.Neck); q[b.Neck].copy(q[b.Chest]).slerp(hd, .5); fk(b.Head); q[b.Head].copy(hd); fk(b.Jaw); const ja = lerp(this.jawOpen * 1.10, -.22, clamp(c[K.jaw])); q[b.Jaw].copy(hd).multiply(_q[2].setFromAxisAngle(XA, -ja));
    const ch = b.Chest;
    for (const [s, sg] of [['L', 1], ['R', -1]]) {
      const iS = b['Shoulder' + s], iA = b['Arm' + s], iF = b['Fore' + s], iH = b['Hand' + s], iG = b['Fing' + s], t = tv[1].set(c[K[s + 'x']], c[K[s + 'y']], c[K[s + 'z']]), sp_ = c[K[s + 'S']];
      if (sp_ > .001) { const u = tv[2].copy(t).sub(h[ch]).applyQuaternion(q[ch]).add(p[ch]); t.lerp(u, sp_); }
      fk(iS); q[iS].copy(q[ch]); fk(iA); const d0 = tv[3].copy(h[iF]).sub(h[iA]).applyQuaternion(q[ch]).normalize(), d1 = tv[4].copy(t).sub(p[iA]).normalize(); _q[3].setFromUnitVectors(d0, d1); q[iS].premultiply(_q[4].identity().slerp(_q[3], .42)); p[iA].copy(h[iA]).sub(h[iS]).applyQuaternion(q[iS]).add(p[iS]); p[iA].y += c[K['sh' + s]];
      const up = sstep(-.35, .5, t.y - p[iA].y), pole = tv[5].set(sg * lerp(.42, 1, up), lerp(-.05, -.65, up), lerp(-1, -.25, up));
      this.ik(iA, iF, iH, t, pole, this.len.ua, this.len.fa, q[iS]); const fo = _q[5].copy(q[iF]); q[iH].identity().slerp(fo, clamp(c[K[s + 'O']])); fk(iG); q[iG].copy(q[iH]).multiply(_q[6].setFromAxisAngle(XA, c[K[s + 'C']]));
    }
    for (const [s, l, sg] of [['L', 'l', 1], ['R', 'r', -1]]) {
      const iT = b['Thigh' + s], iS = b['Shin' + s], iF = b['Foot' + s], iO = b['Toe' + s]; fk(iT); this.ik(iT, iS, iF, tv[1].set(c[K[l + 'x']], c[K[l + 'y']], c[K[l + 'z']]), tv[5].set(sg * .55, .15, 1), this.len.th, this.len.sh, q[b.Hips]); q[iF].setFromAxisAngle(XA, c[K[l + 'p']]); fk(iO); q[iO].setFromAxisAngle(XA, c[K[l + 'p']] * -.2);
    }
    const Y = _q[7].setFromAxisAngle(YA, this.yaw), S = tv[6].setScalar(GS); this.root ||= new THREE.Matrix4(); this.root.compose(tv[7].set(this.pos.x, this.y, this.pos.z), Y, S);
    for (let i = 0; i < this.bones.length; i++) { const m = this.bones[i].matrixWorld; m.compose(p[i], q[i], ONE); m.premultiply(this.root); this.bones[i].matrix.copy(m); }
    // fur inertia
    if (dt > 0) { const v = tv[8].copy(this.world('Chest', tv[9])).sub(this.lastP || tv[9]).divideScalar(Math.max(dt, .004)); (this.lastP ||= new V3()).copy(tv[9]); v.clampLength(0, 12); this.swayV.addScaledVector(tv[10].copy(v).multiplyScalar(-.055).sub(this.sway), dt * 210).multiplyScalar(Math.exp(-9 * dt)); this.sway.addScaledVector(this.swayV, dt); this.uni.uSway.value.copy(this.sway); this.uni.uSway.value.y -= .02; }
    const Cn = this.cols, set = (i, n, r, ox = 0, oy = 0, oz = 0) => { this.world(n, w, ox, oy, oz); Cn[i].x = w.x; Cn[i].y = w.y; Cn[i].z = w.z; Cn[i].r = r * GS; };
    set(0, 'Hips', .23, 0, -.02, .02); set(1, 'Spine1', .26, 0, -.06, 0); set(2, 'Spine2', .30, 0, -.02, .02); set(3, 'Chest', .31, 0, 0, .02); set(4, 'Head', .17, 0, .04, .05); set(5, 'ForeL', .11); set(6, 'ForeR', .11); set(7, 'HandL', .11, 0, -.04, .04); set(8, 'HandR', .11, 0, -.04, .04); set(9, 'ShinL', .11); set(10, 'ShinR', .11); Cn[7].hand = Cn[8].hand = Cn[5].hand = Cn[6].hand = true;
  }
  world(n, o, x = 0, y = 0, z = 0) { const i = this.b[n]; return o.set(this.h[i].x + x, this.h[i].y + y, this.h[i].z + z).sub(this.h[i]).applyMatrix4(this.bones[i].matrixWorld); }
  ik(a, b_, e, t, pole, l1, l2, pq) {
    const p = this.gp, q = this.gq, h = this.h, A = p[a], d = ti[0].copy(t).sub(A); let L = d.length(); const mx = (l1 + l2) * .9985; if (L > mx) { d.multiplyScalar(mx / L); L = mx; } if (L < Math.abs(l1 - l2) * 1.05) { d.multiplyScalar(Math.abs(l1 - l2) * 1.05 / (L || 1)); L = Math.abs(l1 - l2) * 1.05; }
    const dir = ti[1].copy(d).normalize(), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pn = ti[2].copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
    p[b_].copy(A).addScaledVector(dir, x).addScaledVector(pn, y); p[e].copy(A).add(d);
    // swing-only rotations: no twist is introduced, so fur and muscle never wring at the elbow
    const arc = (qp, j0, j1, c0, c1, out) => out.setFromUnitVectors(ti[4].copy(h[j1]).sub(h[j0]).applyQuaternion(qp).normalize(), ti[5].copy(c1).sub(c0).normalize()).multiply(qp);
    arc(pq, a, b_, A, p[b_], q[a]); arc(q[a], b_, e, p[b_], p[e], q[b_]);
  }
}
const tv = Array.from({ length: 12 }, () => new V3()), ti = Array.from({ length: 8 }, () => new V3()), tq = Array.from({ length: 9 }, () => new Q4()), te = new THREE.Euler(), mb = new THREE.Matrix4(), XA = new V3(1, 0, 0), YA = new V3(0, 1, 0), ONE = new V3(1, 1, 1);
