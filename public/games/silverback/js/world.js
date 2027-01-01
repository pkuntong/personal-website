// The amphitheatre: backdrop and light probe rendered in Blender, stone, wet clay, foliage, haze.
import * as THREE from 'three';
import { unpack, unb64, tex } from './assets.js';
import { MOB, SUN, R, rnd, clamp, TAU, sstep } from './core.js';
// Haze that glows toward the sun, shared by every lit material.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogV=mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogV;\n#endif';
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 { float fd=length(vFogV),ff=1.-exp(-fd*fogDensity); vec3 fc=fogColor;
 #if NUM_DIR_LIGHTS>0
  float fs=max(0.,dot(vFogV/fd,directionalLights[0].direction)*.5+.5); fc=mix(fogColor,vec3(1.25,.84,.48),pow(fs,6.)); ff=1.-exp(-fd*fogDensity*(.75+1.5*pow(fs,6.)));
 #endif
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,ff); }
#endif`;
const NOISE = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){return vns(p)*.5+vns(p*2.1+7.)*.27+vns(p*4.3+3.)*.15+vns(p*9.1)*.08;}`;
export const W = { wind: { value: 0 } };
export async function loadWorld(scene, r, D) {
  const A = await Promise.all([tex('pano', { srgb: false, aniso: 1, max: 4096 }), tex('dirt_c', { srgb: true, rep: true, aniso: MOB ? 4 : 12 }), tex('dirt_n', { rep: true, aniso: MOB ? 2 : 8, max: 512 }), tex('stone_c', { srgb: true, rep: true }), tex('stone_n', { rep: true, max: 512 }), tex('moss_c', { srgb: true, rep: true, max: 512 }), tex('leaf_c', { srgb: true }), tex('leaf_a', {})]), [pano, dc, dn, sc, sn, mc, lc, la] = A;
  pano.wrapS = THREE.RepeatWrapping; pano.generateMipmaps = false; pano.minFilter = THREE.LinearFilter;
  // ---- sky
  const skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: pano }, sun: { value: SUN }, time: W.wind, env: { value: 0 } }, vertexShader: 'varying vec3 p;void main(){p=position-vec3(0.,3.2,0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `varying vec3 p;uniform sampler2D t;uniform vec3 sun;uniform float time,env;${NOISE}
    void main(){vec3 d=normalize(p);float lon=atan(d.x,-d.z),lat=asin(d.y);float v=(lat/3.14159265+.5-.46)/.54;vec2 uv=vec2(.5+lon/6.2831853,clamp(v,.004,.998));vec3 c=texture2D(t,uv).rgb;c=pow(c,vec3(2.2))*3.;
     float s=max(0.,dot(d,sun)); vec2 cp=d.xz/(d.y+.22)*1.5+vec2(time*.004,0.); float cl=smoothstep(.46,.86,fbm(cp*vec2(1.,2.1))*.75+fbm(cp*3.3)*.3)*smoothstep(.16,.5,d.y); c=mix(c,vec3(.62,.60,.62)*.75+vec3(1.9,1.05,.55)*pow(s,7.)+vec3(.5,.3,.16)*pow(s,2.),cl*.62);
     c+=vec3(2.6,1.5,.7)*pow(s,24.)*.35*(1.-env)+vec3(30.,20.,11.)*smoothstep(.99955,.9998,s)*(1.-env); if(v<0.)c=mix(c,vec3(.14,.10,.065),smoothstep(0.,-.12,v)); c=min(c,mix(vec3(40.),vec3(5.),env)); gl_FragColor=vec4(c,1.);}` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(92, 64, 40), skyM); sky.frustumCulled = false; sky.renderOrder = -10;
  const ps = new THREE.Scene(); ps.add(sky); const fl = new THREE.Mesh(new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.20, .135, .082) })); fl.position.y = -1; ps.add(fl); skyM.uniforms.env.value = 1;
  const pm = new THREE.PMREMGenerator(r), rt = pm.fromScene(ps, .02, .1, 200); skyM.uniforms.env.value = 0; scene.environment = rt.texture; scene.environmentIntensity = 1.5; scene.add(sky); scene.fog = new THREE.FogExp2(new THREE.Color(.40, .40, .39), .0055);
  // ---- sun: one fixed shadow frame covers the whole floor, so column shadows never swim
  const L = new THREE.DirectionalLight(new THREE.Color(1, .74, .46), 6.2); L.position.copy(SUN).multiplyScalar(70); L.castShadow = true; const q = L.shadow.camera; q.left = -26; q.right = 26; q.bottom = -17; q.top = 21; q.near = 20; q.far = 130; L.shadow.mapSize.set(MOB ? 2048 : 4096, MOB ? 1536 : 3072); L.shadow.normalBias = .035; L.shadow.bias = -.0004; L.shadow.radius = 1.6; scene.add(L);
  // ---- floor
  const gg = new THREE.RingGeometry(.01, 62, 96, 40).rotateX(-Math.PI / 2), gp = gg.attributes.position; for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i), d = Math.hypot(x, z); gp.setY(i, d < R ? -.015 : (d > 31 ? Math.min(1.6, (d - 31) * .25) : 0) + (d > R - 1 ? .05 : 0)); } gg.computeVertexNormals();
  const gm = new THREE.MeshStandardMaterial({ map: dc, normalMap: dn, roughness: 1, metalness: 0 });
  gm.onBeforeCompile = s => {
    s.uniforms.tMoss = { value: mc }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform sampler2D tMoss;float gPud,gWet;${NOISE}`)
      .replace('#include <map_fragment>', `vec2 g=vW.xz; float rr=length(g); vec3 c1=texture2D(map,g*.14).rgb,c2=texture2D(map,g*.047+.31).rgb; float n1=fbm(g*.16+3.),n2=fbm(g*.55); vec3 c=c1*mix(vec3(1.),c2*3.6,.55); c*=.80+.5*n2; gWet=smoothstep(.44,.62,n1+.12*(n2-.5)); gPud=smoothstep(.645,.675,n1+.10*(n2-.5)+.03*(vns(g*3.)-.5))*smoothstep(21.5,19.,rr);
        c*=mix(1.,.50,gWet); c=mix(c,vec3(.030,.022,.015),gPud*.85); float ms=smoothstep(20.,24.5,rr+5.*(n2-.5)+2.*(n1-.5)); c=mix(c,texture2D(tMoss,g*.4).rgb*(.55+.8*n2),ms*.78); float ed=smoothstep(R0,R0-1.6,rr); c*=mix(.42,1.,rr>R0?1.:ed*.7+.3); diffuseColor.rgb=c*1.12;`.replaceAll('R0', '23.4'))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.95,.52,gWet),.035,gPud);')
      .replace('#include <normal_fragment_maps>', 'vec3 tn=texture2D(normalMap,vW.xz*.14).xyz*2.-1.; vec3 tn2=texture2D(normalMap,vW.xz*.43+.2).xyz*2.-1.; tn.xy=(tn.xy+tn2.xy*.6)*mix(.8,.0,gPud); normal=normalize((viewMatrix*vec4(normalize(vec3(tn.x,tn.z,-tn.y)),0.)).xyz);');
  }; gm.defines = { ...gm.defines };
  const ground = new THREE.Mesh(gg, gm); ground.receiveShadow = true; scene.add(ground);
  // ---- stone
  const sg = unpack(D.stone); sg.setAttribute('color', new THREE.BufferAttribute(unb64(D.stone.col), 4, true)); const sm = new THREE.MeshStandardMaterial({ map: sc, normalMap: sn, roughness: .9, metalness: 0 });
  sm.onBeforeCompile = s => {
    s.uniforms.tMoss = { value: mc }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color;varying vec4 vC;varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=color;vW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vC;varying vec3 vW;uniform sampler2D tMoss;${NOISE}`)
      .replace('#include <map_fragment>', `vec3 c=texture2D(map,vMapUv).rgb*vC.b*1.25; float n=fbm(vW.xz*.9+vW.y*.7); float mo=smoothstep(.30,.62,vC.g+(vns(vMapUv*9.)-.5)*.45); c*=mix(vec3(.78,.74,.66),vec3(1.1,1.02,.9),n); float drip=smoothstep(.5,.8,vns(vec2(atan(vW.x,vW.z)*70.,vW.y*.6)))*.5; c*=1.-drip*(1.-vC.g); c=mix(c,texture2D(tMoss,vMapUv*.7).rgb*(.6+.9*n),mo*.85); c*=mix(.35,1.,vC.r); c*=mix(.55,1.,smoothstep(-.1,.7,vW.y)); diffuseColor.rgb=c;`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vC.r*vC.r;reflectedLight.indirectSpecular*=vC.r*vC.r*.5;');
  }; sm.normalScale.set(1.1, 1.1); const stone = new THREE.Mesh(sg, sm); stone.castShadow = stone.receiveShadow = true; scene.add(stone);
  plants(scene, D, lc, la);
  return { sky, L, ground, stone, rt };
}
// ---- foliage cards: curved fern fronds, bushes, hanging vines, grass
function plants(scene, D, lc, la) {
  const cell = (cx, cy) => (u, v) => [(cx + .01 + u * .98) / 2, (1 - cy + .01 + v * .98) / 2];
  const build = list => { const P = [], U = [], N = [], I = [], S = []; for (const c of list) { const k = P.length / 3, nx = c.nx, ny = c.ny; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, [p, n] = c.f(u, v); P.push(...p); N.push(...n); U.push(...c.uv(u, v)); S.push(c.sw(u, v)); } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = k + j * (nx + 1) + i, b = a + nx + 1; I.push(a, a + 1, b + 1, a, b + 1, b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('sw', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I); return g; };
  const fern = build(Array.from({ length: 9 }, (_, q) => { const a = q * 2.4, el = .55 + .35 * ((q * 7) % 5) / 5, L = 1 + .3 * ((q * 3) % 4) / 4, ca = Math.cos(a), sa = Math.sin(a); return { nx: 2, ny: 5, uv: cell(0, 0), sw: (u, v) => v * v, f: (u, v) => { const r = L * (v * Math.cos(el) + .18 * v * v), y = L * (v * Math.sin(el + .3) * 1.15 - v * v * .78), w = (u - .5) * .78, dr = -.10 * Math.abs(u - .5) * 2 * v; return [[ca * r - sa * w, y + dr + .02, sa * r + ca * w], [ca * v * .5, .9, sa * v * .5]]; } }; }));
  const card = (cx, cy, n, w, h, lean) => build(Array.from({ length: n }, (_, q) => { const a = q * Math.PI / n + .3, ca = Math.cos(a), sa = Math.sin(a), s = q % 2 ? 1 : -1; return { nx: 1, ny: 2, uv: cell(cx, cy), sw: (u, v) => v * v, f: (u, v) => [[ca * (u - .5) * w - sa * s * lean * v * v, v * h, sa * (u - .5) * w + ca * s * lean * v * v], [-sa * s * .3 + ca * (u - .5) * .5, .85, ca * s * .3 + sa * (u - .5) * .5]] }; }));
  const bush = card(1, 0, 4, 1.7, 1.45, .25), grass = card(1, 1, 3, 1.1, .75, .1), vine = build([{ nx: 1, ny: 4, uv: (u, v) => cell(0, 1)(u, v), sw: (u, v) => (1 - v), f: (u, v) => [[(u - .5) * 1.9, (v - 1) * 1.9, .05 + .05 * Math.sin(v * 5)], [0, .35, .9]] }]);
  const m = new THREE.MeshStandardMaterial({ map: lc, alphaMap: la, alphaTest: .42, side: THREE.DoubleSide, roughness: .62, metalness: 0 });
  const patch = (s, depth) => { s.uniforms.wind = W.wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sw;uniform float wind;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec3 ip=instanceMatrix[3].xyz;float a=wind*1.5+ip.x*.7+ip.z*.9;transformed.x+=sw*(.05*sin(a)+.025*sin(a*2.7+position.y*4.));transformed.z+=sw*.045*cos(a*1.2);}');
    if (!depth) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <aomap_fragment>', `#if NUM_DIR_LIGHTS>0\n{float bk=max(0.,dot(normalize(-vViewPosition),directionalLights[0].direction));reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.3,1.15,.35)*directionalLights[0].color*(.05+.16*pow(bk,3.));}\n#endif\nreflectedLight.indirectSpecular*=.35;`); };
  m.onBeforeCompile = s => patch(s); const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: la, alphaTest: .42, side: THREE.DoubleSide }); dm.onBeforeCompile = s => patch(s, 1);
  const o = new THREE.Object3D(), put = (geo, list, shadow) => { const im = new THREE.InstancedMesh(geo, m, list.length); list.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(p[5] || 0, p[3], 0); o.scale.setScalar(p[4]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color().setHSL(.24 + rnd(-.03, .03), rnd(.1, .35), rnd(.62, .95))); }); im.customDepthMaterial = dm; im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); };
  let sd = 5; const rr = (a = 0, b = 1) => { sd = (sd * 16807) % 2147483647; return a + (b - a) * sd / 2147483647; }; const ad = (a, b) => Math.abs(((a - b + Math.PI) % TAU + TAU) % TAU - Math.PI), gate = a => D.gates.some(g => ad(a, g) < .12), brk = a => Math.max(...D.breaks.map(b => clamp(1 - ad(a, b[0]) / b[1])));
  const F = [], B = [], G_ = [], V = [], k = MOB ? .6 : 1;
  for (let i = 0; i < 90 * k; i++) { const a = rr(0, TAU); if (gate(a)) continue; const r = R + rr(-.35, .25); (rr() < .6 ? F : B).push([Math.sin(a) * r, 0, Math.cos(a) * r, rr(0, 6), rr(.45, .95)]); }
  for (let i = 0; i < 260 * k; i++) { const a = rr(0, TAU), r = R + .25 - rr() ** 2 * 3.2; if (gate(a) && rr() < .7) continue; G_.push([Math.sin(a) * r, 0, Math.cos(a) * r, rr(0, 6), rr(.4, .95)]); }
  for (let i = 0; i < 190 * k; i++) { const a = rr(0, TAU), t = Math.floor(rr(0, 5)), r = D.R0 + 1.25 + 1.25 * t + rr(-.1, .5); if (gate(a) && t < 4) continue; (rr() < .55 ? F : rr() < .5 ? B : G_).push([Math.sin(a) * r, 1.34 + .62 * t - .05, Math.cos(a) * r, rr(0, 6), rr(.4, 1.0) * (1 + brk(a) * .7)]); }
  for (let i = 0; i < 120 * k; i++) { const b = D.breaks[i % 4], a = b[0] + rr(-1, 1) * b[1], r = D.R0 + rr(-.4, 7); (rr() < .5 ? F : B).push([Math.sin(a) * r, Math.max(0, (r - D.R0) * .42), Math.cos(a) * r, rr(0, 6), rr(.7, 1.7)]); }
  for (let i = 0; i < 230 * k; i++) { const a = rr(0, TAU), r = D.RT + rr(1, 9); B.push([Math.sin(a) * r, rr(.2, 1), Math.cos(a) * r, rr(0, 6), rr(2., 4.6)]); }
  for (let i = 0; i < 70 * k; i++) { const low = rr() < .6, a = low ? rr(0, TAU) : D.lint[Math.floor(rr(0, D.lint.length))] + rr(-.06, .06); if (low && gate(a)) continue; const r = low ? D.R0 - .1 : D.RT - .62, y = low ? 1.5 : D.top + 5.05; V.push([Math.sin(a) * r, y, Math.cos(a) * r, a + Math.PI, low ? rr(.5, .8) : rr(.7, 1.5)]); }
  for (const g of D.gates) for (const s of [-1, 1, 0]) { const a = g + s * 1.3 / D.R0, r = D.R0 - .16; V.push([Math.sin(a) * r, 4.3, Math.cos(a) * r, a + Math.PI, rr(.7, 1.1)]); }
  put(fern, F, !MOB); put(bush, B, !MOB); put(grass, G_, false); put(vine, V, false);
}
