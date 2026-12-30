// The rider: one of the Rocketbox people, bent to the bike by simple joint solving.
import { THREE } from './core.js';
import * as Crowd from './crowd.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), Qn = () => new THREE.Quaternion(), NB = 52, WHO = 12;
const PEL = 0, SP = 1, SP1 = 2, SP2 = 3, NK = 4, HD = 5, ARM = { L: 6, R: 25 }, LEG = { L: 44, R: 48 }; // clavicle, upper arm, forearm, hand, then five fingers of three; thigh, calf, foot, toe
let P, D, R, full, legs, mFull, mLegs, ghost, rig; export const helmet = new THREE.Group();
const X = V(1, 0, 0), q1 = Qn(), q2 = Qn(), v1 = V(0, 0, 0), v2 = V(0, 0, 0), v3 = V(0, 0, 0), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();
const tex = () => { const t = new THREE.DataTexture(new Float32Array(NB * 12), NB * 3, 1, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; return { value: t }; };
function one(an, ghostM) { const g = Crowd.geometry(WHO, 0), e = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) e.setAttribute(k, g.attributes[k]); e.setIndex(g.index); e.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(4), 4)); e.setAttribute('iL', new THREE.InstancedBufferAttribute(new Float32Array([WHO]), 1)); const m = new THREE.InstancedMesh(e, ghostM || Crowd.personMat(an), 1); m.setMatrixAt(0, new THREE.Matrix4()); m.frustumCulled = false; m.receiveShadow = true; return m; }
export function build(parent, makeHelmet) {
  rig = Crowd.rig.m; P = []; D = []; R = []; for (let i = 0; i < NB; i++) { P.push(V(0, 0, 0)); D.push(Qn()); R.push(Qn()); } full = tex(); legs = tex(); mFull = one(full); mFull.castShadow = true; mFull.customDepthMaterial = Crowd.personDepth(full); mLegs = one(legs); mLegs.castShadow = false;
  ghost = one(full, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); ghost.castShadow = true; ghost.receiveShadow = false; ghost.customDepthMaterial = mFull.customDepthMaterial; parent.add(mFull, mLegs, ghost, helmet); const h = makeHelmet(rig.rp[HD]); helmet.add(h);
}
export function show(first) { mFull.visible = !first; mLegs.visible = first; mLegs.layers.set(2); ghost.visible = first; helmet.visible = !first; }
const place = b => { const p = rig.par[b]; P[b].copy(rig.rp[b]).sub(rig.rp[p]).applyQuaternion(D[p]).add(P[p]); };
const basis = (m, f, a) => { v1.copy(f).normalize(); v2.copy(a).addScaledVector(v1, -a.dot(v1)).normalize(); v3.crossVectors(v1, v2); m.makeBasis(v1, v2, v3); };
function bend(b0, b1, end, pole) { // b0, b1: the two bones; end: where the joint after b1 must land
  const b2 = b1 + 1, A = rig.rp[b1].distanceTo(rig.rp[b0]), B = rig.rp[b2].distanceTo(rig.rp[b1]), s = P[b0], u = end.clone().sub(s), d = Math.min(A + B - .004, u.length()); u.normalize(); const c = Math.acos(Math.max(-1, Math.min(1, (A * A + d * d - B * B) / (2 * A * d)))), f = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(), k = s.clone().addScaledVector(u, Math.cos(c) * A).addScaledVector(f, Math.sin(c) * A), e = s.clone().addScaledVector(u, d);
  const hinge = (bone, a, b, from, to) => { // turn the bone so it points along and its bending plane follows
    const r0 = rig.rp[b].clone().sub(rig.rp[a]), rn = from.clone(); basis(m1, r0, rn); basis(m2, to.clone().sub(P[a]), f); m1.transpose(); m2.multiply(m1); D[bone].setFromRotationMatrix(m2); };
  return { k, e, hinge, f };
}
export function pose(st, first) {
  const rx = (b, a) => D[b].setFromAxisAngle(X, a), sway = Math.sin(st.crank) * .018; P[PEL].set(sway * .4, .985, .245); rx(PEL, -.34); D[PEL].multiply(q1.setFromAxisAngle(V(0, 0, 1), sway)); const br = Math.sin(performance.now() * .0017) * .012;
  for (const [b, a] of [[SP, -.50], [SP1, -.62 + br], [SP2, -.70 + br], [NK, -.46], [HD, -.16]]) { rx(b, a); place(b); } D[HD].premultiply(q1.setFromAxisAngle(V(0, 1, 0), st.steer * .5));
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', c = ARM[k]; D[c].setFromAxisAngle(V(0, 1, 0), s * .16).multiply(D[SP2]); place(c); place(c + 1);
    const w = V(s * .302, 1.098, -.372), t = bend(c + 1, c + 2, w, V(s * .55, -.75, .25)); P[c + 2].copy(t.k); P[c + 3].copy(t.e); const back = V(0, 0, 1); t.hinge(c + 1, c + 1, c + 2, back, t.k); t.hinge(c + 2, c + 2, c + 3, back, t.e);
    const h = c + 3, f1 = c + 7, f4 = c + 16; basis(m1, rig.rp[c + 10].clone().sub(rig.rp[h]), rig.rp[f4].clone().sub(rig.rp[f1])); basis(m2, V(-s * .05, -.30, -1), V(s, .02, .06)); m1.transpose(); m2.multiply(m1); D[h].setFromRotationMatrix(m2);
    for (let f = 0; f < 5; f++) for (let j = 0; j < 3; j++) { const b = c + 4 + f * 3 + j; place(b); if (f === 0) D[b].setFromAxisAngle(X, -.35 - j * .35).multiply(q1.setFromAxisAngle(V(0, 1, 0), s * -.3)).multiply(D[h]); else D[b].setFromAxisAngle(X, -[.62, 1.75, 2.6][j]).multiply(D[h]); }
    const l = LEG[k], a = st.crank + (s > 0 ? 0 : Math.PI), px = s * .118, py = .30 - Math.cos(a) * .17, pz = -.05 + Math.sin(a) * .17, tilt = -.10 + Math.sin(a - .6) * .22; P[l].copy(rig.rp[l]).sub(rig.rp[PEL]).applyQuaternion(D[PEL]).add(P[PEL]);
    D[l + 2].setFromAxisAngle(X, tilt); const ball = rig.rp[l + 3].clone().sub(rig.rp[l + 2]).applyQuaternion(D[l + 2]), ank = V(px, py + .035, pz + .005).sub(ball); ank.x = px - ball.x * .4; const g = bend(l, l + 1, ank, V(s * .10, .35, -1)); P[l + 1].copy(g.k); P[l + 2].copy(g.e); const fwd = V(0, 0, -1); g.hinge(l, l, l + 1, fwd, g.k); g.hinge(l + 1, l + 1, l + 2, fwd, g.e); place(l + 3); D[l + 3].setFromAxisAngle(X, tilt + .06);
  }
  const A = full.value.image.data; for (let b = 0; b < NB; b++) R[b].copy(D[b]).multiply(rig.rq[b]); Crowd.matrixRow(A, 0, P, R, rig.rp, rig.rq); full.value.needsUpdate = true;
  if (first) { const L = legs.value.image.data; L.set(A); const c = V(P[PEL].x, P[PEL].y - .02, P[PEL].z + .02); for (let b = 0; b < LEG.L; b++) { const o = b * 12; L.fill(0, o, o + 12); L[o + 3] = c.x; L[o + 7] = c.y; L[o + 11] = c.z; } legs.value.needsUpdate = true; } else { helmet.position.copy(P[HD]); helmet.quaternion.copy(D[HD]); }
}
