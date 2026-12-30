// Instanced crowds: every clip is baked to a texture of bone matrices, so hundreds of
// animated fighters cost a handful of draw calls. The vertex shader skins each instance.
import * as THREE from 'three';
const SK = `
attribute vec4 skinIndex; attribute vec4 skinWeight; attribute float aUpper;
attribute vec4 iAnim; attribute vec4 iAim; attribute vec4 iTint;
uniform highp sampler2D boneTex; varying vec4 vTint; varying float vFlash; varying vec3 vLocal;
mat4 bM(int b,int f){vec4 a=texelFetch(boneTex,ivec2(b*3,f),0),c=texelFetch(boneTex,ivec2(b*3+1,f),0),d=texelFetch(boneTex,ivec2(b*3+2,f),0);return mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.);}
mat4 pose(int f){return bM(int(skinIndex.x),f)*skinWeight.x+bM(int(skinIndex.y),f)*skinWeight.y+bM(int(skinIndex.z),f)*skinWeight.z+bM(int(skinIndex.w),f)*skinWeight.w;}
mat4 crowdPose(){int f=int(iAnim.x);
#ifdef SMOOTHPOSE
 float q=iAnim.x-float(f);mat4 S=pose(f)*(1.-q)+pose(f+1)*q;
#else
 mat4 S=pose(int(iAnim.x+.5));
#endif
 if(iAnim.z>.01)S=S*(1.-iAnim.z)+pose(int(iAnim.y+.5))*iAnim.z;return S;}
mat3 aimM(){float p=iAim.x*aUpper,w=iAim.y*aUpper,c=cos(p),s=sin(p),e=cos(w),g=sin(w);return mat3(e,0.,-g,0.,1.,0.,g,0.,e)*mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
`;
const POS = `vec3 transformed=(crS*vec4(position,1.)).xyz;{vec3 pv=vec3(0.,1.05,0.);transformed=aimM()*(transformed-pv)+pv;}vTint=iTint;vFlash=iAim.z;vLocal=transformed;`;
const RIM = `{float nv=1.-saturate(dot(normalize(vViewPosition),normal));vec3 sv=mat3(viewMatrix)*vec3(.226,.254,-.940);float sf=.25+.75*saturate(dot(normal,sv)*.8+.45);float rm=pow(nv,2.6)*sf*(1.-vTint.a);totalEmissiveRadiance+=rm*mix(vec3(.34,.40,.60),vec3(1.9,.92,.42),saturate(-dot(normalize(vViewPosition),sv)*.8+.3))*.55*(.25+diffuseColor.rgb*2.2);}`;
export function patch(mat, boneTex, smooth, extra = '') {
  mat.onBeforeCompile = s => {
    s.uniforms.boneTex = { value: boneTex };
    s.vertexShader = (smooth ? '#define SMOOTHPOSE\n' : '') + s.vertexShader.replace('#include <common>', '#include <common>\n' + SK)
      .replace('#include <beginnormal_vertex>', 'mat4 crS=crowdPose(); vec3 objectNormal=aimM()*(mat3(crS)*normal);')
      .replace('#include <begin_vertex>', (mat.isMeshDepthMaterial ? 'mat4 crS=crowdPose();' : '') + POS);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint;varying float vFlash;varying vec3 vLocal;');
    if (!mat.isMeshDepthMaterial) s.fragmentShader = s.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb*=vTint.rgb*(1.-.85*vTint.a);' + extra)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=(1.-vTint.a);'+RIM+'totalEmissiveRadiance+=vFlash*vec3(1.6,1.1,.7)*(diffuseColor.rgb*1.3+.03);');
  };
  mat.customProgramCacheKey = () => 'crowd' + (smooth ? 1 : 0) + mat.type + extra.length; return mat;
}
export class Crowd {
  constructor(scene, gltf, { hi, lo, mats, max, maxHi, loops, upper = 'Spine', lodDist = 16 }) {
    this.lodDist = lodDist; const root = gltf.scene; root.updateMatrixWorld(true); const by = {}; root.traverse(o => { if (o.isSkinnedMesh) by[o.name] = o; });
    const sk = Object.values(by)[0].skeleton, nb = sk.bones.length, mixer = new THREE.AnimationMixer(root); this.clips = {}; const frames = []; let row = 0;
    for (const c of gltf.animations) {
      const n = Math.max(2, Math.round(c.duration * 30) + 1), a = mixer.clipAction(c); mixer.stopAllAction(); a.reset().play(); const st = row;
      for (let i = 0; i < n; i++) {
        mixer.setTime(Math.min(i / 30, c.duration - 1e-4)); root.updateMatrixWorld(true); const F = new Float32Array(nb * 12), M = new THREE.Matrix4();
        sk.bones.forEach((b, k) => { M.multiplyMatrices(b.matrixWorld, sk.boneInverses[k]); const e = M.elements; for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) F[k * 12 + r * 4 + q] = e[q * 4 + r]; }); frames.push(F); row++;
      }
      frames.push(frames[loops.includes(c.name) ? st : frames.length - 1]); row++; a.stop(); // guard row for interpolation
      this.clips[c.name] = { st, n, loop: loops.includes(c.name) };
    }
    const D = new Float32Array(nb * 12 * row); frames.forEach((f, i) => D.set(f, i * nb * 12));
    const T = this.tex = new THREE.DataTexture(D, nb * 3, row, THREE.RGBAFormat, THREE.FloatType); T.needsUpdate = true;
    const upB = new Set(); sk.bones.forEach((b, i) => { let p = b; while (p) { if (p.name.endsWith(upper)) { upB.add(i); break; } p = p.parent && p.parent.isBone ? p.parent : null; } if (b.name === 'Weapon') upB.add(i); });
    const mk = (names, cap, smooth) => {
      const A = { anim: new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), aim: new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), tint: new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), mat: new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16), meshes: [], n: 0, cap };
      for (const k of ['anim', 'aim', 'tint', 'mat']) A[k].setUsage(THREE.DynamicDrawUsage);
      for (const nm of names) {
        const src = by[nm].geometry, g = new THREE.BufferGeometry(); g.index = src.index; for (const a of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) g.setAttribute(a, src.attributes[a]);
        const u = new Float32Array(src.attributes.position.count), si = src.attributes.skinIndex, sw = src.attributes.skinWeight;
        for (let i = 0; i < u.length; i++) for (let k = 0; k < 4; k++) if (upB.has(si.getComponent(i, k))) u[i] += sw.getComponent(i, k);
        g.setAttribute('aUpper', new THREE.BufferAttribute(u, 1)); g.setAttribute('iAnim', A.anim); g.setAttribute('iAim', A.aim); g.setAttribute('iTint', A.tint);
        const m = new THREE.InstancedMesh(g, patch(mats[nm].clone(), T, smooth, mats[nm].userData.extra), cap); m.instanceMatrix = A.mat; m.frustumCulled = false; m.castShadow = nm !== 'visor'; m.receiveShadow = true;
        m.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), T, false); m.count = 0; scene.add(m); A.meshes.push(m);
      } return A;
    };
    this.lods = [mk(hi, maxHi, true), mk(lo, max, false)]; this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._e = new THREE.Euler(0, 0, 0, 'YXZ');
  }
  begin() { this.lods[0].n = this.lods[1].n = 0; }
  push(u, cam) { // u: pos,yaw,scale,an{clip,t,prev,pt,bl},pitch,twist,flash,tint,char
    const d = u.pos.distanceToSquared(cam); let L = this.lods[d < this.lodDist * this.lodDist ? 0 : 1]; if (L.n >= L.cap) L = this.lods[1]; if (L.n >= L.cap) return; const i = L.n++;
    this._e.set(u.rx || 0, u.yaw, u.rz || 0); this._q.setFromEuler(this._e); this._s.setScalar(u.scale || 1); this._m.compose(u.pos, this._q, this._s); this._m.toArray(L.mat.array, i * 16);
    const a = u.an; L.anim.array.set([this.frame(a.clip, a.t), a.bl > 0 ? this.frame(a.prev, a.pt) : 0, a.bl || 0, 0], i * 4); L.aim.array.set([u.pitch || 0, u.twist || 0, u.flash || 0, 0], i * 4); L.tint.array.set([u.tint[0], u.tint[1], u.tint[2], u.char || 0], i * 4);
  }
  frame(c, t) { const k = this.clips[c]; let f = t * 30; if (k.loop) { const n = k.n - 1; f = ((f % n) + n) % n; } else f = Math.min(f, k.n - 1.001); return k.st + f; }
  dur(c) { return (this.clips[c].n - 1) / 30; }
  end() { for (const L of this.lods) { for (const k of ['anim', 'aim', 'tint']) { L[k].clearUpdateRanges(); L[k].addUpdateRange(0, L.n * 4); L[k].needsUpdate = true; } L.mat.clearUpdateRanges(); L.mat.addUpdateRange(0, L.n * 16); L.mat.needsUpdate = true; for (const m of L.meshes) { m.count = L.n; m.visible = L.n > 0; } } }
}
export function play(u, clip, { fade = .16, t = 0, force = false } = {}) {
  const a = u.an; if (a.clip === clip && !force) return; a.prev = a.clip; a.pt = a.t; a.bl = 1; a.fade = fade; a.clip = clip; a.t = t;
}
export function stepAnim(u, dt, speed = 1) { const a = u.an; a.t += dt * speed; if (a.bl > 0) a.bl = Math.max(0, a.bl - dt / a.fade); }
