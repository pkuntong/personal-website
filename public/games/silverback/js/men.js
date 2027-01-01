// The hundred. One set of meshes, skinned on the GPU: motion-captured clips live in a float texture,
// each man's look and pose live in another, and ragdolls write their own bone rows every frame.
import * as THREE from 'three';
import { unpack, unb64, tex, pad4 } from './assets.js';
import { MOB, rnd, pick, clamp, lerp } from './core.js';
export const N = 100, FPS = 30, IW = 12;
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
export let BONES, HEADS, PARENT, GROUND, bi = {}, NB;
let clips, quats, roots, mats, boneTex, dynTex, dyn, instTex, inst, parts = [], iMat;

const VERT = `
attribute vec4 skinIndex; attribute vec4 skinWeight; attribute float iId;
#ifdef BODYSHAPE
attribute vec3 dFat; attribute vec3 dMus;
#endif
#ifdef FACE
attribute vec3 dA; attribute vec3 dB; attribute vec3 dC;
#endif
#if PART == 4
attribute float hairT; attribute float layer; attribute float isBeard; varying float vLayer; varying vec3 vHair; varying float vHairT;
#endif
uniform highp sampler2D boneTex, dynTex, instTex; uniform float ds[5];
varying vec3 vRest; varying vec3 vA; varying vec3 vB; varying vec4 vN0; varying vec4 vN1; varying vec4 vN2;
vec4 I(int k){return texelFetch(instTex,ivec2(k,int(iId+.5)),0);}
mat4 rowM(vec4 a,vec4 c,vec4 d){return mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.);}
mat4 bS(int b,int f){return rowM(texelFetch(boneTex,ivec2(b*3,f),0),texelFetch(boneTex,ivec2(b*3+1,f),0),texelFetch(boneTex,ivec2(b*3+2,f),0));}
mat4 bD(int b){int f=int(iId+.5);return rowM(texelFetch(dynTex,ivec2(b*3,f),0),texelFetch(dynTex,ivec2(b*3+1,f),0),texelFetch(dynTex,ivec2(b*3+2,f),0));}
mat4 poseS(int f){return bS(int(skinIndex.x),f)*skinWeight.x+bS(int(skinIndex.y),f)*skinWeight.y
#ifndef LOW
 +bS(int(skinIndex.z),f)*skinWeight.z+bS(int(skinIndex.w),f)*skinWeight.w
#endif
 ;}
mat4 poseD(){return bD(int(skinIndex.x))*skinWeight.x+bD(int(skinIndex.y))*skinWeight.y+bD(int(skinIndex.z))*skinWeight.z+bD(int(skinIndex.w))*skinWeight.w;}
float upW(){float w=0.;for(int i=0;i<4;i++){float b=skinIndex[i];if(b>1.5&&b<9.5||b>13.5&&b<17.5)w+=skinWeight[i]*(b<2.5?.5:1.);}return w;}
void manPose(out mat3 Rm,out vec3 P){
 vec4 i0=I(0),i1=I(1),i2=I(2); mat4 S;
 if(i1.w>.999)S=poseD(); else {
  int f=int(i1.x);
#ifdef LOW
  S=poseS(int(i1.x+.5)); S/=max(S[3][3],.01);
#else
  float q=i1.x-float(f); S=poseS(f)*(1.-q)+poseS(f+1)*q;
#endif
  if(i1.z>.01)S=S*(1.-i1.z)+(poseS(int(i1.y+.5))/max(skinWeight.x+skinWeight.y+skinWeight.z+skinWeight.w,.01))*i1.z;
  if(i1.w>.01)S=S*(1.-i1.w)+poseD()*i1.w; }
 vec3 p=position;
#ifdef BODYSHAPE
 vec4 i7=I(7); p+=dFat*ds[0]*i7.x+dMus*ds[1]*i7.y;
#endif
#ifdef FACE
 p+=dA*ds[2]*i7.z+dB*ds[3]*i7.w+dC*ds[4]*I(8).x;
#endif
 vRest=position;
#if PART == 4
 float len=isBeard>.5?I(4).w:I(3).w; vLayer=layer; vHairT=hairT; p+=(normal*len+vec3(0.,.12,-.22)*len*len*18.)*hairT*(layer*.92+.08)*step(.0005,len)-normal*.004*(1.-step(.0005,len));
#endif
 vec4 w=S*vec4(p,1.); mat3 M=mat3(S);
 float up=upW()*(1.-i1.w), a=i2.y*up, b=i2.z*up; vec3 pv=vec3(0.,1.02,0.);
 mat3 T=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a))*mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));
 w.xyz=T*(w.xyz-pv)+pv; M=T*M; float cy=cos(i0.w),sy=sin(i0.w); mat3 Y=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy);
 Rm=Y*M; P=Y*(w.xyz*i2.x)+i0.xyz;
}`;
const FRAG_HEAD = `
uniform sampler2D tC,tM,tN,tNum; varying vec3 vRest; varying vec3 vA; varying vec3 vB; varying vec4 vN0; varying vec4 vN1; varying vec4 vN2; vec3 gN; float gRough=.8,gAO=1.;
#if PART == 4
varying float vLayer; varying vec3 vHair; varying float vHairT;
#endif
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}`;
// vA: main colour, vB: second colour, vN*.w: pattern/number/dirt
const COLOR = {
  0: `vec3 t=texture2D(tC,vMapUv).rgb; vec4 m=texture2D(tM,vMapUv); bool eye=vMapUv.x>.785&&vMapUv.y>.895; vec3 sk=eye?t:t*mix(vec3(dot(vA,vec3(.3,.59,.11))),vA,.84)*1.2;
      float hair=m.g, st=m.b*vN0.w; if(!eye){sk=mix(sk,vB*.42+sk*.08,min(1.,hair*1.15)); sk=mix(sk,vB*.5+sk*.25,st*.75);} gRough=eye?.12:mix(.52,.85,hair); gAO=m.r;
      float dirt=vn(vRest.xy*22.+vN2.w)*vn(vRest.zy*9.)*vN1.w; sk=mix(sk,vec3(.17,.115,.07),clamp(dirt*1.6,0.,.75)); diffuseColor.rgb=sk;`,
  1: `vec4 m=texture2D(tM,vMapUv); vec3 c=vA; float pat=vN0.w, y=vRest.y, ax=abs(vRest.x); 
      if(pat>.5&&pat<1.5)c=mix(vA,vB,step(.5,fract(y*11.))); else if(pat>1.5&&pat<2.5)c=mix(vA,vB,smoothstep(.198,.202,ax)); else if(pat>2.5&&pat<3.5)c=mix(vA,vB,step(.40,y)*step(y,.50)); else if(pat>3.5&&pat<4.5){float g=step(.72,fract(vRest.x*17.))+step(.72,fract(y*17.+vRest.z*6.));c=mix(vA,vB,g*.5);}
      vec2 q=vRest.z>0.?vec2(vRest.x,y-.425)/.17:vec2(-vRest.x,y-.40)/.27; float ink=(abs(q.x)<.5&&abs(q.y)<.5&&ax<.16)?texture2D(tNum,(vec2(mod(vN2.w,10.),9.-floor(vN2.w/10.))+q*.98+.5)/10.).r:0.; vec3 inkC=dot(vA,vec3(.33))>.22?vec3(.015):vec3(.85); c=mix(c,inkC,ink*.92*step(pat,3.9)*step(.01,1.-step(3.5,pat)+.02));
      float weave=.93+.14*(vn(vec2(vRest.x+vRest.z,y)*420.)-.5); c*=weave*(.80+.45*m.g); gAO=m.r; gRough=.88;
      float sweat=smoothstep(.62,.9,vn(vRest.xy*13.+vN2.w)*.5+.5*smoothstep(.22,.05,length(vRest.xy-vec2(0.,.46))))*.35; c*=1.-sweat; gRough-=sweat*.5;
      float dirt=vn(vRest.xy*17.+vN2.w)*(.4+vn(vRest.zy*6.+3.))*vN1.w; c=mix(c,vec3(.19,.13,.08),clamp(dirt*1.7,0.,.85)); diffuseColor.rgb=c;`,
  2: `float y0=vRest.y; vec4 m=texture2D(tM,vMapUv); vec3 c=vA; float den=vN0.w; float w=vn(vec2(vRest.x+vRest.z,y0)*vec2(900.,160.))*2.-1.; if(den>.5){float fade=smoothstep(.10,.0,abs(abs(vRest.x)-.135))*smoothstep(.28,-.1,abs(vRest.y+.12)); c*=.82+.12*w+.55*fade*vn(vRest.xy*30.); c+=.03*vn(vRest.xy*60.);} else {c*=.95+.05*w; if(abs(abs(vRest.x)-.225)<.012+.0*w)c=mix(c,vB,.0);}
      c*=.70+.6*m.g; gAO=m.r; gRough=.9; float dirt=(vn(vRest.xy*15.+vN2.w)*.7+.5*smoothstep(-.35,-.8,vRest.y))*vN1.w; c=mix(c,vec3(.19,.13,.08),clamp(dirt*1.3,0.,.88)); diffuseColor.rgb=c;`,
  3: `float h=vMapUv.y,l=vMapUv.x; float sole=1.-smoothstep(.20,.23,h); vec3 c=mix(vA,vB,step(.62,l)*step(h,.62)*.0+step(.35,l)*step(l,.46)*step(.3,h)*.8); float lace=step(.52,l)*step(l,.80)*step(.52,h)*step(.4,fract(l*26.)); c=mix(c,vec3(.75),lace*.7); c=mix(c,vec3(.62,.60,.56),sole); c*=1.-.6*smoothstep(.215,.235,h)*(1.-smoothstep(.235,.27,h)); gRough=.7; c=mix(c,vec3(.19,.13,.08),clamp(vn(vRest.xz*40.)*(.35+vN1.w),0.,.8)); diffuseColor.rgb=c;`,
  4: `vec2 hp=vRest.xz*vec2(420.,150.)+vRest.y*vec2(60.,190.); float hs=h21(floor(hp)); 
#ifndef LOW
      vec2 cc=fract(hp)-.5; float th=vLayer*1.02; if(vLayer>.02&&(hs*.75+.35*(1.-length(cc)*1.5)<th*.78+.12||vHairT<vLayer*.10+.05))discard;
#endif
      if(vHairT<.16)discard; diffuseColor.rgb=vB*(.35+.75*vLayer)*(.7+.6*hs); gRough=.55; gAO=.45+.55*vLayer;`
};
function material(part, low, maps, shadow) {
  const m = shadow ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) : new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: part === 1 || part === 2 ? THREE.DoubleSide : THREE.FrontSide });
  m.defines = { PART: part, ...(shadow ? {} : { USE_MAP: '', MAP_UV: 'uv', USE_UV: '' }) }; if (low) m.defines.LOW = ''; if (part !== 3) m.defines.BODYSHAPE = ''; if (part === 0 && maps.face || part === 4) m.defines.FACE = '';
  const obj = part < 3; m.userData.ds = maps.ds;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { boneTex: { value: boneTex }, dynTex: { value: dynTex }, instTex: { value: instTex }, ds: { value: maps.ds }, tC: { value: maps.c }, tM: { value: maps.m }, tN: { value: maps.n }, tNum: { value: maps.num } });
    let v = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT);
    if (shadow) v = v.replace('#include <begin_vertex>', 'mat3 Rm;vec3 transformed;manPose(Rm,transformed);');
    else v = v.replace('#include <beginnormal_vertex>', `mat3 Rm;vec3 mP;manPose(Rm,mP);vec3 objectNormal=Rm*normal;
      vN0.xyz=Rm[0];vN1.xyz=Rm[1];vN2.xyz=Rm[2]; vec4 j3=I(3),j4=I(4),j5=I(5),j6=I(6),j9=I(9);vN1.w=I(8).y;vN2.w=j6.w;
      ${part === 0 ? 'vA=j3.rgb;vB=j4.rgb;vN0.w=I(8).z;' : part === 1 ? 'vA=j5.rgb;vB=j9.rgb;vN0.w=j5.w;' : part === 2 ? 'vA=j6.rgb;vB=j9.rgb;vN0.w=I(8).w;' : part === 3 ? 'vA=I(10).rgb;vB=j9.rgb;vN0.w=0.;' : 'vA=j3.rgb;vB=j4.rgb;vN0.w=0.;'}`)
      .replace('#include <begin_vertex>', 'vec3 transformed=mP;');
    s.vertexShader = v;
    if (shadow) return;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <map_fragment>', COLOR[part])
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', obj ? `{vec3 o=texture2D(tN,vMapUv).xyz*2.-1.;vec3 wn=normalize(vN0.xyz*o.x+vN1.xyz*o.y+vN2.xyz*o.z);wn=normalize((viewMatrix*vec4(wn,0.)).xyz);normal=normalize(mix(normal,wn,${part ? '.9' : '.8'})*1.);${part === 1 || part === 2 ? 'if(!gl_FrontFacing)normal=-normal;' : ''}}` : '')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=gAO*gAO;reflectedLight.directDiffuse*=mix(1.,gAO,.35);' + (part === 0 ? 'reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.10,.022,.008)*directSSS;' : ''))
      .replace('#include <lights_fragment_begin>', part === 0 ? '#include <lights_fragment_begin>\nfloat directSSS=0.;\n#if NUM_DIR_LIGHTS>0\n{float w=dot(normal,directionalLights[0].direction);directSSS=max(0.,(w+.45)/1.45)*(1.-max(w,0.))*2.;}\n#endif' : '#include <lights_fragment_begin>');
  };
  m.customProgramCacheKey = () => 'man' + part + low + !!maps.face + shadow; return m;
}
function numberAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 1280; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1280, 1280); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 100; i++) { const n = String(i + 1); x.font = `700 ${n.length > 2 ? 66 : 96}px "Barlow Condensed","Arial Narrow",Impact,sans-serif`; x.fillText(n, i % 10 * 128 + 64, Math.floor(i / 10) * 128 + 70); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export async function loadMen(scene, D, A) {
  BONES = D.bones; HEADS = D.heads.map(h => new V3(h[0], h[1] - D.ground, h[2])); PARENT = D.parent; GROUND = D.ground; NB = BONES.length; BONES.forEach((b, i) => bi[b] = i);
  // ---- bake clips to matrices
  quats = new Int16Array(unb64(A.q).buffer); roots = new Float32Array(unb64(A.r).buffer); clips = A.clips; const rows = A.rows + Object.keys(clips).length, q = new Q4(), M = new THREE.Matrix4(), off = new V3(); mats = new Float32Array(NB * 12 * rows);
  const P = HEADS.map(() => new V3()), Qs = HEADS.map(() => new Q4()); let row = 0;
  for (const [nm, c] of Object.entries(clips)) {
    const st = row; for (let f = 0; f <= c.n; f++) {
      if (f === c.n) { mats.copyWithin(row * NB * 12, (c.loop ? st : row - 1) * NB * 12, (c.loop ? st + 1 : row) * NB * 12); row++; break; }
      const s = c.st + f; for (let b = 0; b < NB; b++) {
        const o = (s * NB + b) * 4; Qs[b].set(quats[o], quats[o + 1], quats[o + 2], quats[o + 3]).normalize();
        if (b === 0) P[0].set(roots[s * 3], roots[s * 3 + 1] - 0, roots[s * 3 + 2]); else P[b].copy(HEADS[b]).sub(HEADS[PARENT[b]]).applyQuaternion(Qs[PARENT[b]]).add(P[PARENT[b]]);
        writeBone(mats, (row * NB + b) * 12, P[b], Qs[b], b);
      } row++;
    } c.row = st;
  }
  // roots were seated against the original ground; shift so soles sit at y = 0
  for (let r = 0; r < row; r++) for (let b = 0; b < NB; b++) mats[(r * NB + b) * 12 + 7] -= 0;
  const FT = (d, w, h) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
  boneTex = FT(mats, NB * 3, rows); dyn = new Float32Array(NB * 12 * N); dynTex = FT(dyn, NB * 3, N); inst = new Float32Array(IW * 4 * N); instTex = FT(inst, IW, N);
  const mx = 1024, [sc, sm, sn, gn, gm] = await Promise.all([tex('skin_c', { srgb: true, max: mx }), tex('skin_m', { max: 512 }), tex('skin_n', { max: 512 }), tex('gar_n', { max: 1024 }), tex('gar_m', { max: 512 })]), num = numberAtlas();
  const PT = { skinA: [0, sc, sm, sn, 1], skinT: [0, sc, sm, sn], skinL: [0, sc, sm, sn], tee: [1, null, gm, gn], hood: [1, null, gm, gn], jeans: [2, null, gm, gn], shorts: [2, null, gm, gn], shoe: [3], hair: [4], beard: [4] };
  for (const [nm, lods] of Object.entries(D.parts)) lods.forEach((d, L) => {
    const [part, c, m, n, face] = PT[nm]; let g = unpack(d); const pos = g.attributes.position.array; for (let i = 1; i < pos.length; i += 3) pos[i] -= D.ground;
    const att = (k, a) => { if (d[k]) g.setAttribute(a, new THREE.BufferAttribute(pad4(new Int8Array(unb64(d[k]).buffer)), 4, true)); else g.setAttribute(a, new THREE.BufferAttribute(new Int8Array(d.n * 4), 4, true)); };
    if (part !== 3) { att('fat', 'dFat'); att('mus', 'dMus'); } if (face || part === 4) { att('fA', 'dA'); att('fB', 'dB'); att('fC', 'dC'); }
    if (part === 4) { // stack shells for real hair depth up close
      const K = L === 0 ? (MOB ? 4 : 6) : 1, n0 = d.n, ng = new THREE.BufferGeometry(), idx = g.index.array, ni = new Uint16Array(idx.length * K);
      for (const [k, a] of Object.entries(g.attributes)) { const na = new a.array.constructor(a.array.length * K); for (let i = 0; i < K; i++) na.set(a.array, i * a.array.length); ng.setAttribute(k, new THREE.BufferAttribute(na, a.itemSize, a.normalized)); }
      const lay = new Float32Array(n0 * K), ht = new Float32Array(n0 * K), ex = unb64(d.ex); for (let i = 0; i < K; i++) { for (let j = 0; j < n0; j++) { lay[i * n0 + j] = K === 1 ? .55 : i / (K - 1); ht[i * n0 + j] = ex[j] / 255; } for (let j = 0; j < idx.length; j++) ni[i * idx.length + j] = idx[j] + i * n0; }
      ng.setAttribute('layer', new THREE.BufferAttribute(lay, 1)); ng.setAttribute('hairT', new THREE.BufferAttribute(ht, 1)); ng.setAttribute('isBeard', new THREE.BufferAttribute(new Float32Array(n0 * K).fill(nm === 'beard' ? 1 : 0), 1)); ng.setIndex(new THREE.BufferAttribute(ni, 1)); g = ng;
    }
    const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; for (const k in g.attributes) ig.setAttribute(k, g.attributes[k]); const id = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); id.setUsage(THREE.DynamicDrawUsage); ig.setAttribute('iId', id); ig.instanceCount = 0;
    const maps = { c, m, n, num, face, ds: d.ds }, me = new THREE.Mesh(ig, material(part, L === 2, maps, false)); me.customDepthMaterial = material(part, L === 2, maps, true); me.frustumCulled = false; me.castShadow = part !== 4 || L < 2; me.receiveShadow = true; me.visible = false; scene.add(me); parts.push({ nm, L, me, id, n: 0, part });
  });
  return clips;
}
function writeBone(a, o, p, q, b) {
  const h = HEADS[b], x = q.x, y = q.y, z = q.z, w = q.w, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  const m0 = 1 - yy - zz, m1 = xy - wz, m2 = xz + wy, m4 = xy + wz, m5 = 1 - xx - zz, m6 = yz - wx, m8 = xz - wy, m9 = yz + wx, m10 = 1 - xx - yy;
  a[o] = m0; a[o + 1] = m1; a[o + 2] = m2; a[o + 3] = p.x - (m0 * h.x + m1 * h.y + m2 * h.z); a[o + 4] = m4; a[o + 5] = m5; a[o + 6] = m6; a[o + 7] = p.y - (m4 * h.x + m5 * h.y + m6 * h.z); a[o + 8] = m8; a[o + 9] = m9; a[o + 10] = m10; a[o + 11] = p.z - (m8 * h.x + m9 * h.y + m10 * h.z);
}
export const dur = c => clips[c].n / FPS;
export const clip = c => clips[c];
export function frame(c, t) { const k = clips[c]; let f = t * FPS; if (k.loop) f = ((f % k.n) + k.n) % k.n; else f = clamp(f, 0, k.n - 1.001); return k.row + f; }
// ---- who they are
const SKIN = ['#f0c7a8', '#e8b795', '#dca27c', '#c98d63', '#b57a50', '#93603d', '#74482c', '#5a3622', '#432819'], HAIR = ['#17110d', '#1d1510', '#241910', '#3a2616', '#5a3a1e', '#8a6235', '#6b6560', '#2a1c14'];
const TOPS = ['#e8e4da', '#22262c', '#b5402f', '#2f4d6e', '#c9a13b', '#4a5d3a', '#7b8790', '#d8d3c6', '#8d3a4a', '#2c6e6a', '#c8683a', '#5b4a72', '#efe9dd', '#15181c', '#94a7b5'], PANTS = ['#2b3b52', '#35485f', '#1f2937', '#4c5c70', '#23252a'], SHORTS = ['#23262b', '#4a4d42', '#7d7460', '#22324a', '#5c2f2a', '#8a8578'], SHOES = ['#e4e1da', '#1c1c1f', '#a83a2c', '#3b5a86', '#6d6f73', '#c9c3b4'];
export function look(i) {
  const s = pick(SKIN), dark = SKIN.indexOf(s), k = Math.random(), l = {};
  l.skin = lin(s); l.hair = lin(dark > 4 ? HAIR[Math.floor(rnd(3))] : pick(HAIR)); l.hairLen = k < .14 ? 0 : k < .42 ? rnd(.004, .008) : k < .85 ? rnd(.012, .026) : rnd(.034, .052); l.beardLen = Math.random() < .28 ? rnd(.003, .009) : 0; l.stubble = l.beardLen ? .85 : Math.random() < .5 ? rnd(.2, .75) : .05;
  l.top = Math.random() < .13 ? 0 : Math.random() < .74 ? 1 : 2; l.pat = pick([0, 0, 0, 0, 1, 2, 2, 3, 4]); l.shirt = lin(pick(TOPS)); l.shirt2 = lin(pick(TOPS)); l.short = Math.random() < .42 ? 1 : 0; l.pants = lin(pick(l.short ? SHORTS : PANTS)); l.denim = l.short ? 0 : Math.random() < .8 ? 1 : 0; l.shoe = lin(pick(SHOES));
  l.fat = clamp(rnd(-.35, .55) + (Math.random() < .2 ? rnd(.4, .9) : 0), -.4, 1.35); l.mus = clamp(rnd(-.5, .9) + (Math.random() < .15 ? .6 : 0), -.5, 1.3); const f = dark > 4 ? [rnd(.5, 1.1), rnd(-.2, .2)] : dark < 3 ? [rnd(-.4, .1), rnd(-.2, 1.)] : [rnd(-.2, .5), rnd(-.2, 1.)]; l.fA = f[0]; l.fB = f[1]; l.fC = rnd(-.3, 1.1); l.scale = clamp(1 + (rnd() + rnd() - 1) * .085, .92, 1.09); l.num = i; return l;
}
export function applyLook(i, l) {
  const o = i * IW * 4, S = (k, a, b, c, d) => { inst[o + k * 4] = a; inst[o + k * 4 + 1] = b; inst[o + k * 4 + 2] = c; inst[o + k * 4 + 3] = d; };
  S(2, l.scale, 0, 0, 0); S(3, ...l.skin, l.hairLen); S(4, ...l.hair, l.beardLen); S(5, ...l.shirt, l.pat); S(6, ...l.pants, l.num); S(7, l.fat, l.mus, l.fA, l.fB); S(8, l.fC, 0, l.stubble, l.denim); S(9, ...l.shirt2, 0); S(10, ...l.shoe, 0);
}
// ---- drawing: rebuild the per-part instance lists each frame by distance
export function drawMen(men, cam, fwd) {
  for (const p of parts) p.n = 0; const near = MOB ? 7.5 : 12, mid = MOB ? 17 : 27, by = drawMen.by ||= (() => { const m = {}; for (const p of parts) (m[p.nm] ||= [])[p.L] = p; return m; })(), add = (nm, L, i) => { const p = by[nm][L]; if (p) p.id.array[p.n++] = i; };
  for (const m of men) {
    const i = m.i, o = i * IW * 4, a = m.an; inst[o] = m.pos.x; inst[o + 1] = m.pos.y; inst[o + 2] = m.pos.z; inst[o + 3] = m.yaw;
    inst[o + 4] = frame(a.clip, a.t); inst[o + 5] = a.bl > 0 ? frame(a.prev, a.pt) : inst[o + 4]; inst[o + 6] = a.bl; inst[o + 7] = m.rag; inst[o + 9] = m.twist; inst[o + 10] = m.lean; inst[o + 33] = m.dirt;
    if (m.hidden) continue; const dx = m.pos.x - cam.x, dy = m.pos.y + 1 - cam.y, dz = m.pos.z - cam.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), behind = dx * fwd.x + dy * fwd.y + dz * fwd.z < -2.5; const L = behind ? 2 : d < near ? 0 : d < mid ? 1 : 2, l = m.look;
    add('skinA', L, i); if (l.top === 0) add('skinT', L, i); else add(l.top === 1 ? 'tee' : 'hood', L, i); if (l.short) { add('shorts', L, i); add('skinL', L, i); } else add('jeans', L, i); add('shoe', L, i); if (l.hairLen > .001) add('hair', L, i); if (L === 0 && l.beardLen > .001) add('beard', L, i);
  }
  for (const p of parts) { p.me.geometry.instanceCount = p.n; p.me.visible = p.n > 0; if (p.n) { p.id.clearUpdateRanges(); p.id.addUpdateRange(0, p.n); p.id.needsUpdate = true; } }
  instTex.needsUpdate = true; if (dynDirty) { dynTex.needsUpdate = true; dynDirty = false; }
}
let dynDirty = false;
export function play(m, c, { fade = .18, t = 0, sp = 1, force = false } = {}) { const a = m.an; a.sp = sp; if (a.clip === c && !force) return; a.prev = a.clip; a.pt = a.t; a.bl = a.bl > .5 ? 0 : 1; if (fade === 0) a.bl = 0; else a.bl = 1; a.fade = Math.max(fade, .01); a.clip = c; a.t = t; a.done = false; }
export function stepAnim(m, dt) { const a = m.an; a.t += dt * a.sp; if (a.bl > 0) a.bl = Math.max(0, a.bl - dt / a.fade); const k = clips[a.clip]; if (!k.loop && a.t >= k.n / FPS - .02) a.done = true; }
// World position of a joint in the current clip (nearest frame)
const _m = new V3();
export function joint(m, b, out) {
  const f = Math.round(frame(m.an.clip, m.an.t)), o = (f * NB + b) * 12, h = HEADS[b], a = mats; out.set(a[o] * h.x + a[o + 1] * h.y + a[o + 2] * h.z + a[o + 3], a[o + 4] * h.x + a[o + 5] * h.y + a[o + 6] * h.z + a[o + 7], a[o + 8] * h.x + a[o + 9] * h.y + a[o + 10] * h.z + a[o + 11]).multiplyScalar(m.look.scale);
  const c = Math.cos(m.yaw), s = Math.sin(m.yaw), x = out.x * c + out.z * s, z = -out.x * s + out.z * c; return out.set(x + m.pos.x, out.y + m.pos.y, z + m.pos.z);
}
// ---------------------------------------------------------------- ragdolls (verlet)
const PJ = ['Hips', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
export const NP = PJ.length, RAD = [.13, .10, .11, .07, .05, .045, .07, .05, .045, .09, .065, .055, .09, .065, .055], INVM = [.55, .6, 1, .9, 1.2, 1.5, .9, 1.2, 1.5, .8, 1, 1.3, .8, 1, 1.3];
let PI, REST, CON, LIM; const T3 = Array.from({ length: 12 }, () => new V3()), TQ = Array.from({ length: 8 }, () => new Q4());
function initRag() {
  PI = PJ.map(n => bi[n]); REST = PI.map(b => HEADS[b].clone()); REST[2].y += .10; const L = (a, b, k = 1) => [a, b, REST[a].distanceTo(REST[b]), k]; const core = [0, 1, 3, 6, 9, 12]; CON = [];
  for (let i = 0; i < core.length; i++) for (let j = i + 1; j < core.length; j++) CON.push(L(core[i], core[j], (core[i] === 1 || core[i] === 3) && core[j] >= 9 ? .35 : 1));
  CON.push(L(1, 2), L(2, 3, .35), L(2, 6, .35), L(3, 4), L(4, 5), L(6, 7), L(7, 8), L(9, 10), L(10, 11), L(12, 13), L(13, 14));
  LIM = [[3, 5, .20], [6, 8, .20], [9, 11, .30], [12, 14, .30], [10, 13, .14], [2, 0, .50], [4, 7, .26], [11, 14, .12], [5, 0, .16], [8, 0, .16], [2, 10, .42], [2, 13, .42]];
}
export function startRag(m, vel, spin = 0) {
  if (!PI) initRag(); const r = m.R || (m.R = { p: new Float32Array(NP * 3), o: new Float32Array(NP * 3), q: HEADS.map(() => new Q4()), pin: null }); r.sleep = 0; r.t = 0; r.pin = null; r.on = true; r.impact = 0;
  const s = m.look.scale, h = 1 / 90;
  for (let i = 0; i < NP; i++) { const v = joint(m, PI[i], T3[0]); if (i === 2) v.y += .10 * s; r.p[i * 3] = v.x; r.p[i * 3 + 1] = v.y; r.p[i * 3 + 2] = v.z; const k = 1 + (v.y - m.pos.y - .9) * spin, j = .82 + Math.random() * .36; r.o[i * 3] = v.x - vel.x * h * k * j; r.o[i * 3 + 1] = v.y - vel.y * h * j; r.o[i * 3 + 2] = v.z - vel.z * h * k * j; }
  m.rag = 1; writeRag(m);
}
export function kickRag(m, vel, f = 1) { const r = m.R, h = 1 / 90; r.sleep = 0; r.on = true; for (let i = 0; i < NP; i++) { const j = .7 + Math.random() * .6; r.o[i * 3] -= vel.x * h * f * j; r.o[i * 3 + 1] -= vel.y * h * f * j; r.o[i * 3 + 2] -= vel.z * h * f * j; } }
// colliders: spheres {x,y,z,r,vx,vy,vz}; wall: arena radius
export function stepRag(m, dt, cols, wall, onHit) {
  const r = m.R; if (!r.on) return; r.t += dt; r.acc = (r.acc || 0) + dt; const h = 1 / 90, s = m.look.scale, p = r.p, o = r.o; let it = 0, mv = 0;
  while (r.acc >= h && it++ < 4) {
    r.acc -= h; const g = -9.8 * h * h * 1.15; mv = 0; let hard = 0;
    for (let i = 0; i < NP; i++) {
      const a = i * 3, vx = (p[a] - o[a]) * .997, vy = (p[a + 1] - o[a + 1]) * .997, vz = (p[a + 2] - o[a + 2]) * .997; o[a] = p[a]; o[a + 1] = p[a + 1]; o[a + 2] = p[a + 2]; p[a] += vx; p[a + 1] += vy + g; p[a + 2] += vz; mv = Math.max(mv, vx * vx + vy * vy + vz * vz);
    }
    if (r.pin) for (const q of r.pin) { const a = q.i * 3; p[a] = q.x; p[a + 1] = q.y; p[a + 2] = q.z; o[a] = q.x - (q.vx || 0) * h; o[a + 1] = q.y - (q.vy || 0) * h; o[a + 2] = q.z - (q.vz || 0) * h; }
    for (let k = 0; k < 5; k++) {
      for (const c of CON) { const a = c[0] * 3, b = c[1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5, L = c[2] * s, wa = INVM[c[0]], wb = INVM[c[1]], e = (d - L) / d / (wa + wb) * c[3]; p[a] += dx * e * wa; p[a + 1] += dy * e * wa; p[a + 2] += dz * e * wa; p[b] -= dx * e * wb; p[b + 1] -= dy * e * wb; p[b + 2] -= dz * e * wb; }
      for (const c of LIM) { const a = c[0] * 3, b = c[1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5, L = c[2] * s; if (d < L) { const e = (d - L) / d * .5; p[a] += dx * e; p[a + 1] += dy * e; p[a + 2] += dz * e; p[b] -= dx * e; p[b + 1] -= dy * e; p[b + 2] -= dz * e; } }
      if (k === 4 || k === 2) for (let i = 0; i < NP; i++) {
        const a = i * 3, R_ = RAD[i] * s;
        for (const c of cols) { const dx = p[a] - c.x, dy = p[a + 1] - c.y, dz = p[a + 2] - c.z, rr = c.r + R_ * .7, d2 = dx * dx + dy * dy + dz * dz; if (d2 < rr * rr && !(r.pin && c.hand)) { const d = Math.sqrt(d2) || 1e-4, e = Math.min(rr - d, .12) / d; p[a] += dx * e; p[a + 1] += dy * e; p[a + 2] += dz * e; } }
        if (p[a + 1] < R_) { const v = o[a + 1] - p[a + 1]; hard = Math.max(hard, v); p[a + 1] = R_; o[a + 1] = R_ - v * -.12 * 0 + (o[a + 1] - R_) * .0; o[a + 1] = R_ - Math.max(0, v) * .18; const f = .30; o[a] += (p[a] - o[a]) * f; o[a + 2] += (p[a + 2] - o[a + 2]) * f; }
        const rd = Math.hypot(p[a], p[a + 2]), W = wall - R_; if (rd > W && p[a + 1] < 2.6) { const e = W / rd; const n = (p[a] - o[a]) * p[a] / rd + (p[a + 2] - o[a + 2]) * p[a + 2] / rd; hard = Math.max(hard, n * .8); p[a] *= e; p[a + 2] *= e; o[a] = p[a] - (p[a] - o[a]) * .3; o[a + 2] = p[a + 2] - (p[a + 2] - o[a + 2]) * .3; }
      }
    }
    if (hard / h > 3.2 && r.t - r.impact > .16) { r.impact = r.t; onHit?.(m, hard / h); }
  }
  if (it) { if (mv < 1.2e-6 && !r.pin) { r.sleep += dt; if (r.sleep > .5) r.on = false; } else r.sleep = 0; }
  m.pos.set(p[0], 0, p[2]); m.pos.y = Math.max(0, p[1] - .95 * s) * 0; writeRag(m);
}
const gp = (r, i, v) => v.set(r.p[i * 3], r.p[i * 3 + 1], r.p[i * 3 + 2]);
const basis = (x, y, z, q) => { bm.makeBasis(x, y, z); return q.setFromRotationMatrix(bm); }; const bm = new THREE.Matrix4();
function arcTo(q0, rest, cur, out) { const a = T3[8].copy(rest).applyQuaternion(q0).normalize(), b = T3[9].copy(cur).normalize(); return out.setFromUnitVectors(a, b).multiply(q0); }
// turn particles into bone matrices for the shader
export function writeRag(m) {
  const r = m.R, s = m.look.scale, i0 = m.i * NB * 12, Qb = r.q, inv = 1 / s; dynDirty = true;
  const pel = gp(r, 0, T3[0]), nk = gp(r, 1, T3[1]), X = T3[2], Y = T3[3], Z = T3[4], w = T3[5], pj = T3[6];
  X.set(r.p[27] - r.p[36], r.p[28] - r.p[37], r.p[29] - r.p[38]).normalize(); Y.copy(nk).sub(pel).normalize(); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z); basis(X, Y, Z, TQ[0]);
  X.set(r.p[9] - r.p[18], r.p[10] - r.p[19], r.p[11] - r.p[20]).normalize(); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z); basis(X, Y, Z, TQ[1]);
  const corr = TQ[5].setFromUnitVectors(T3[8].copy(REST[1]).sub(REST[0]).normalize(), T3[9].set(0, 1, 0)); const qp = TQ[2].copy(TQ[0]).multiply(corr), qc = TQ[3].copy(TQ[1]).multiply(corr);
  const c = Math.cos(-m.yaw), sn = Math.sin(-m.yaw); const yq = TQ[4].setFromAxisAngle(T3[10].set(0, 1, 0), -m.yaw);
  const put = (b, x, y, z, q) => { const lx = (x - m.pos.x) * inv, ly = (y - m.pos.y) * inv, lz = (z - m.pos.z) * inv; Qb[b].copy(q); pj.set(lx * c + lz * sn, ly, -lx * sn + lz * c); writeBone(dyn, i0 + b * 12, pj, TQ[7].copy(yq).multiply(q), b); };
  // spine: walk from the pelvis, twisting gradually toward the shoulders
  const cur = T3[7].copy(pel); let pb = bi.Hips; put(pb, cur.x, cur.y, cur.z, qp); const qs = TQ[6];
  for (const [b, k] of [['LowerBack', .3], ['Spine', .6], ['Spine1', 1]]) { const id = bi[b]; w.copy(HEADS[id]).sub(HEADS[pb]).multiplyScalar(s).applyQuaternion(Qb[pb]); cur.add(w); qs.copy(qp).slerp(qc, k); put(id, cur.x, cur.y, cur.z, qs); pb = id; }
  put(bi.Neck, nk.x, nk.y, nk.z, arcTo(qc, w.copy(REST[2]).sub(REST[1]), pj.copy(gp(r, 2, X)).sub(nk), qs)); w.copy(HEADS[bi.Head]).sub(HEADS[bi.Neck]).multiplyScalar(s).applyQuaternion(qs).add(nk); put(bi.Head, w.x, w.y, w.z, qs);
  const limb = (a, b_, e, pa, pb_, pe, q0, end) => { const A = gp(r, pa, X), B = gp(r, pb_, Y), E = gp(r, pe, Z); arcTo(q0, w.copy(REST[pb_]).sub(REST[pa]), pj.copy(B).sub(A), qs); const ax = A.x, ay = A.y, az = A.z; put(a, ax, ay, az, qs); arcTo(Qb[a], w.copy(REST[pe]).sub(REST[pb_]), pj.copy(E).sub(B), qs); put(b_, B.x, B.y, B.z, qs); const ex = E.x, ey = E.y, ez = E.z; put(e, ex, ey, ez, qs); if (end !== undefined) { w.copy(HEADS[end]).sub(HEADS[e]).multiplyScalar(s).applyQuaternion(qs); put(end, ex + w.x, ey + w.y, ez + w.z, qs); } };
  for (const [S, k] of [['Left', 0], ['Right', 3]]) { const sh = bi[S + 'Shoulder']; w.copy(HEADS[sh]).sub(HEADS[bi.Spine1]).multiplyScalar(s).applyQuaternion(qc).add(cur); put(sh, w.x, w.y, w.z, qc); limb(bi[S + 'Arm'], bi[S + 'ForeArm'], bi[S + 'Hand'], 3 + k, 4 + k, 5 + k, qc); limb(bi[S + 'UpLeg'], bi[S + 'Leg'], bi[S + 'Foot'], 9 + k, 10 + k, 11 + k, qp, bi[S + 'ToeBase']); }
}
export const ragFacing = m => { const r = m.R.q[bi.Spine1], f = T3[0].set(0, 0, 1).applyQuaternion(r); return f.y; }; // >0 lying on back
export const ragHeading = (m, up) => { const p = m.R.p, x = p[3] - p[0], z = p[5] - p[2]; return up ? Math.atan2(-x, -z) : Math.atan2(x, z); };
