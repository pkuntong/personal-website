import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { n2 } from './util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const paint = (g, col) => { const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); if (g.attributes.uv1) g.deleteAttribute('uv1'); return g.index ? g : g; };
const tube = (a, b, r1, r2, col, seg = 8) => { const d = V().subVectors(b, a), g = new THREE.CylinderGeometry(r2, r1, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return paint(g, col); };
export function flagGeo() { const f = new THREE.BufferGeometry(), z = [0, 1.62, 0, .46, 1.46, .03, 0, 1.24, 0], p = [...z, z[0], z[1], z[2], z[6], z[7], z[8], z[3], z[4], z[5]]; f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute([0, .6, .8, 0, .6, .8, 0, .6, .8, 0, .6, .8, 0, .6, .8, 0, .6, .8], 3)); return mergeGeometries([tube(V(0, 0, 0), V(0, 1.66, 0), .022, .018, '#f2efe6', 6).toNonIndexed(), paint(f, '#d32a22')]); }

// ---------- first-person cockpit ----------
export function cockpit(env, A) {
  const root = new THREE.Group(), bars = new THREE.Group(); root.add(bars);
  const M = (c, r, m, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMap: env, envMapIntensity: .9, ...x });
  const black = M('#101113', .42, .55), rubber = M('#17181a', .92, 0), steel = M('#9aa0a6', .28, 1), gun = M('#2b2e33', .32, .9), blue = M('#1673c9', .3, .75), frame = M('#d9dcd8', .32, .25), cable = M('#0b0b0c', .5, .1);
  const add = (g, m, p = bars) => { const o = new THREE.Mesh(g, m); p.add(o); return o; };
  const cyl = (a, b, r1, r2, m, p = bars, s = 20) => { const d = V().subVectors(b, a), o = add(new THREE.CylinderGeometry(r2, r1, d.length(), s), m, p); o.position.addVectors(a, b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; };
  const curve = (pts, r, m, p = bars, n = 40) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => V(...q))), n, r, 10), m, p);
  curve([[-.39, .03, .05], [-.3, .028, .034], [-.17, .02, .008], [-.09, .003, 0], [0, 0, 0], [.09, .003, 0], [.17, .02, .008], [.3, .028, .034], [.39, .03, .05]], .0135, black, bars, 70);
  cyl(V(-.05, 0, 0), V(.05, 0, 0), .0175, .0175, black);
  // stem, bolts, top cap
  const st = add(new THREE.BoxGeometry(.046, .034, .06, 3, 3, 3), gun); st.position.set(0, .001, .032);
  cyl(V(-.026, 0, 0), V(.026, 0, 0), .0235, .0235, gun); cyl(V(0, -.03, .062), V(0, .021, .055), .0235, .0225, gun); cyl(V(0, .021, .055), V(0, .026, .0545), .0195, .0185, black); cyl(V(0, .026, .0545), V(0, .0285, .054), .0065, .006, steel, bars, 6);
  for (const x of [-.017, .017]) for (const y of [-.013, .013]) cyl(V(x, y, -.019), V(x, y, -.0265), .0042, .0042, steel, bars, 6);
  // head tube, crown, legs, wheel (turn with the bars)
  cyl(V(0, -.16, .115), V(0, -.034, .064), .028, .026, frame); const cr = add(new THREE.BoxGeometry(.15, .04, .06, 2, 2, 2), black); cr.position.set(0, -.18, .05); cr.rotation.x = -.42;
  const wh = new THREE.Group(); wh.position.set(0, -.62, -.21); bars.add(wh); const spin = new THREE.Group(); wh.add(spin);
  for (const s of [-1, 1]) { cyl(V(s * .066, -.6, -.2), V(s * .066, -.34, -.075), .025, .023, black); cyl(V(s * .066, -.34, -.075), V(s * .066, -.17, .035), .0175, .0175, M('#141517', .34, .35)); }
  cyl(V(.066, -.165, .04), V(.066, -.135, .052), .015, .013, blue); cyl(V(-.066, -.165, .04), V(-.066, -.145, .05), .014, .012, black);
  const ty = new THREE.TorusGeometry(.345, .03, 14, 80); ty.rotateY(Math.PI / 2); add(ty, rubber, spin);
  { const kn = new THREE.InstancedMesh(new THREE.BoxGeometry(.013, .0085, .017), rubber, 72 * 4), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); let i = 0; for (let k = 0; k < 72; k++) for (const [x, r] of [[-.021, .3655], [-.0075, .3755], [.0075, .3755], [.021, .3655]]) { const a = (k + (Math.abs(x) > .01 ? .5 : 0)) / 72 * 6.2832; e.set(-a, 0, x * -26); q.setFromEuler(e); m.compose(V(x, Math.cos(a) * r, -Math.sin(a) * r), q, V(1, 1, 1)); kn.setMatrixAt(i++, m); } kn.userData.nc = 1; spin.add(kn); }
  // frame behind (does not steer)
  cyl(V(0, -.09, .1), V(0, -.24, .52), .024, .021, frame, root); cyl(V(0, -.16, .115), V(0, -.42, .42), .03, .034, frame, root);
  // controls, both sides
  for (const s of [-1, 1]) {
    const q = (x, y, z) => V(s * x, y, z);
    cyl(q(.238, .0245, .022), q(.392, .0305, .0515), .0168, .0172, rubber); for (let i = 0; i < 15; i++) cyl(q(.25 + i * .0092, .025 + i * .00036, .0243 + i * .00178), q(.2535 + i * .0092, .0251 + i * .00036, .025 + i * .00178), .0182, .0182, rubber);
    cyl(q(.232, .0243, .021), q(.241, .0246, .0227), .0195, .0195, gun); cyl(q(.391, .0305, .0513), q(.398, .0308, .0526), .0185, .017, black);
    cyl(q(.196, .023, .0135), q(.208, .0234, .016), .0185, .0185, black); // clamp
    cyl(q(.2, .012, -.012), q(.15, .008, -.03), .0095, .0105, black); cyl(q(.205, .012, -.012), q(.213, .013, -.03), .0085, .007, black);
    curve([[s * .213, .013, -.026], [s * .235, .014, -.036], [s * .275, .013, -.037], [s * .312, .010, -.029], [s * .322, .008, -.021]], .0056, gun, bars, 20);
    cyl(q(.183, -.0, .002), q(.158, -.012, .022), .009, .006, black); cyl(q(.176, .02, .02), q(.16, .02, .045), .004, .007, black);
    curve(s < 0 ? [[-.15, .008, -.03], [-.12, .02, -.062], [-.06, .022, -.082], [.0, -.012, -.078], [.03, -.075, -.05], [.035, -.16, .0]] : [[.15, .008, -.03], [.1, .03, -.07], [.03, .03, -.092], [-.028, -.02, -.08], [-.04, -.09, -.04], [-.04, -.17, .0]], .0027, cable);
    curve(s < 0 ? [[-.165, -.004, 0], [-.11, .012, -.045], [-.05, .012, -.06], [-.01, -.03, -.05], [.012, -.12, .05]] : [[.165, -.004, 0], [.13, -.012, -.03], [.08, -.02, -.05], [.045, -.06, -.02], [.03, -.13, .06]], .0024, cable);
  }
  // the rider's own forearms and hands, wrapped round the grips
  const hm = new THREE.MeshStandardMaterial({ map: A.tex.arm, normalMap: A.tex.arm_n, normalScale: new THREE.Vector2(.9, .9), vertexColors: true, color: '#cfb3a4', roughness: .66, envMap: env, envMapIntensity: .4 }), R = add(A.arm, hm), L = add(A.arm, hm);
  L.position.set(-.318, .0265, .036); L.rotation.y = .19; L.rotation.z = -.04; R.position.set(.318, .0265, .036); R.rotation.y = -.19; R.rotation.z = .04; L.scale.setScalar(1.09); R.scale.set(-1.09, 1.09, 1.09); R.rotation.x = .05; R.rotation.y = -.25; 
  // everything that moves together and shares a finish becomes one mesh
  for (const g of [bars, spin, root]) { const by = new Map(); for (const o of [...g.children]) if (o.isMesh && !o.isInstancedMesh && o !== L && o !== R) { o.updateMatrix(); const q = o.geometry.clone().applyMatrix4(o.matrix); (by.get(o.material) || by.set(o.material, []).get(o.material)).push(q.index ? q.toNonIndexed() : q); g.remove(o); } for (const [mt, l] of by) add(mergeGeometries(l), mt, g); }
  return { root, bars, spin, L, R };
}
