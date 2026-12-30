// The avenue, the sky, the light and the mothership.
import * as THREE from 'three';
import { G, SUN, MOB, damp, rnd, groundY } from './core.js';
import { json, pbr, tex, unpackMesh } from './assets.js';
import { HAZE } from './shaders.js';
export const TILT = -.34;
const AO = `float vao=.34+.66*smoothstep(.02,.72,vColor.a);`;
function cityMat(m, kind, noise) {
  m.vertexColors = true; m.onBeforeCompile = s => {
    s.uniforms.nz = { value: noise }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    let F = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform sampler2D nz;');
    const tile = ['asphalt', 'concrete', 'rubble', 'stone', 'brick', 'walk'].includes(kind);
    F = F.replace('#include <map_fragment>', `#include <map_fragment>\n vec3 nA=texture2D(nz,vW.xz*.013+vW.y*.021).rgb;vec3 nB=texture2D(nz,vec2(vW.x+vW.z,vW.y*.35)*.045).rgb;` + (tile && kind !== 'brick' && kind !== 'stone' ? `diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(map,vMapUv*.37+.21).rgb,.45*smoothstep(.35,.65,nA.g));` : '') + `diffuseColor.rgb*=.72+.56*nA.r;`);
    F = F.replace('#include <color_fragment>', AO + `diffuseColor.rgb*=vColor.rgb*1.275;` + (kind === 'asphalt' ? `
      {float ax=abs(vW.x),road=step(ax,13.4)*step(vW.z,60.)*step(-300.,vW.z);float w=smoothstep(.36,.62,texture2D(nz,vW.xz*.11).g+.10);float ln=0.;float cz=min(min(abs(vW.z-26.),abs(vW.z+64.)),min(abs(vW.z+140.),abs(vW.z+214.)));float mid=step(11.5,cz);
       ln+=(step(abs(ax-.22),.075))*mid;vec3 lc=vec3(.42,.27,.05);float d2=step(abs(ax-6.8),.075)*step(.42,fract(vW.z/7.))*mid;float st=step(abs(cz-10.6),.28)*step(ax,13.);float cw=step(abs(cz-9.),1.15)*step(.5,fract(vW.x/1.25))*step(ax,13.);
       float wl=max(max(d2,st),cw);diffuseColor.rgb=mix(diffuseColor.rgb,lc,ln*w*road*.8);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.39,.36),wl*w*road*.75);}` : '') + (kind !== 'asphalt' && kind !== 'rubble' && kind !== 'walk' ? `diffuseColor.rgb*=mix(1.,.45+.55*smoothstep(.25,.6,nB.g),.7);diffuseColor.rgb*=.62+.38*smoothstep(0.,2.6,vW.y);` : ''));
    F = F.replace('#include <aomap_fragment>', `#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=vao;reflectedLight.indirectSpecular*=vao*vao;reflectedLight.directDiffuse*=mix(1.,vao,.35);`);
    if (kind === 'asphalt') F = F.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n{float pd=smoothstep(.54,.66,texture2D(nz,vW.xz*.021+.4).b);roughnessFactor=mix(max(roughnessFactor,.80),roughnessFactor,pd);}`);
    s.fragmentShader = F;
  }; m.customProgramCacheKey = () => 'city' + kind; return m;
}
export async function buildWorld(scene, renderer) {
  const W = {}; const [city, ship, noise, skyT] = await Promise.all([json('data/city.json'), json('data/ship.json'), tex('noise'), tex('sky', { flip: true, aniso: 1 })]);
  W.noise = noise; G.craters = city.craters; G.cross = city.cross; G.fires = city.fires.map(([x, y]) => ({ x, z: -y }));
  G.obst = city.obst.map(o => { const a = (o.a || 0) * Math.PI / 180; return { ...o, z: -o.y, ca: Math.cos(a), sa: Math.sin(a), R: o.t === 'c' ? o.r : Math.hypot(o.hx, o.hy) }; }); G.covers = city.covers.map(([x, y]) => ({ x, z: -y, u: null }));
  const flip = true, P = n => pbr(n, { flip, aniso: MOB ? 4 : 8 });
  const [asphalt, concrete, walk, rubble, stone, brick, bag, win, shop, facA, facB, hull] = await Promise.all([P('asphalt'), P('concrete'), P('walk'), P('rubble'), P('stone'), P('brick'), P('bag'), pbr('win', { flip, e: true, opts: { emissiveIntensity: 1.1, envMapIntensity: 1.5 } }), pbr('shop', { flip, e: true, opts: { emissiveIntensity: .9 } }), pbr('facA', { flip, e: true, opts: { emissiveIntensity: 1.5, envMapIntensity: 1.4 } }), pbr('facB', { flip, e: true, opts: { emissiveIntensity: 1.5, envMapIntensity: 1.6 } }), P('hull')]);
  asphalt.normalScale.set(.8, .8); for (const m of [facA, facB]) { m.normalScale.set(.25, .25); m.envMapIntensity = .9; } rubble.normalScale.set(1.2, 1.2);
  const from = (b, o) => { const m = b.clone(); Object.assign(m, o); return m; }, flat = o => new THREE.MeshStandardMaterial(o);
  const mats = { asphalt, concrete, walk, rubble, stone, brick, bag, win, shop, facA, facB, metal: from(concrete, { metalnessMap: null, metalness: .55, roughness: .62 }), wood: from(concrete, { roughness: 1 }), cloth: flat({ roughness: .95, side: THREE.DoubleSide }), burnt: from(concrete, { metalnessMap: null, metalness: .35, roughness: .95 }), rub: flat({ roughness: .85 }), paint: from(concrete, { map: null, normalScale: new THREE.Vector2(.25, .25), metalnessMap: null, roughnessMap: concrete.map, metalness: .35, roughness: .55, envMapIntensity: 1.3 }), glass: flat({ color: 0x05070a, roughness: .06, metalness: .2, envMapIntensity: 1.6 }) };
  const grp = new THREE.Group(); let ch = 0;
  for (const k in city.mats) {
    const g = unpackMesh(city.mats[k]), m = cityMat(mats[k], k, noise), idx = g.index.array, pos = g.attributes.position.array, bins = new Map();
    for (let i = 0; i < idx.length; i += 3) { const z = pos[idx[i] * 3 + 2], b = k.startsWith('fac') ? 0 : Math.floor(z / 45); let l = bins.get(b); if (!l) bins.set(b, l = []); l.push(idx[i], idx[i + 1], idx[i + 2]); }
    for (const l of bins.values()) { const h = new THREE.BufferGeometry(); for (const a in g.attributes) h.setAttribute(a, g.attributes[a]); h.setIndex(new THREE.BufferAttribute(g.index.array.constructor.from(l), 1)); const b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < l.length; i++) b.expandByPoint(v.fromArray(pos, l[i] * 3)); h.boundingBox = b; h.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const q = new THREE.Mesh(h, m); q.receiveShadow = true; q.castShadow = !k.startsWith('fac') && !['asphalt', 'walk', 'win', 'shop', 'glass'].includes(k); q.matrixAutoUpdate = false; grp.add(q); ch++; }
  }
  scene.add(grp); W.city = grp; W.rubbleMat = new THREE.MeshStandardMaterial({ color: 0x6d655c, roughness: .95 });
  // ---- mothership
  const S = W.ship = new THREE.Group(); hull.vertexColors = true; hull.metalness = .55; hull.color.set(0xb5aa9c); hull.emissive.set(0x000000); W.shipU = { dmg: { value: 0 }, pw: { value: 1 }, t: { value: 0 } };
  hull.onBeforeCompile = s => { s.uniforms.dmg = W.shipU.dmg; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;uniform float dmg;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,texture2D(map,vMapUv*4.3).rgb,.45);').replace('#include <color_fragment>', 'float vao=vColor.a;diffuseColor.rgb*=vColor.rgb*1.275*mix(.25,1.,vao);').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=vao;reflectedLight.indirectSpecular*=vao;'); };
  hull.customProgramCacheKey = () => 'hull'; S.add(new THREE.Mesh(unpackMesh(ship.mats.hull), hull));
  const gm = new THREE.MeshBasicMaterial({ color: new THREE.Color(.35, 1.9, 2.6), vertexColors: true }); gm.onBeforeCompile = s => { s.uniforms.pw = W.shipU.pw; s.uniforms.tm = W.shipU.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;uniform float pw,tm;').replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor.rgb*pw*(.65+.35*sin(tm*1.4+atan(vO.x,vO.z)*9.));'); };
  S.add(new THREE.Mesh(unpackMesh(ship.mats.hglow), gm)); S.position.set(-14, 375, -860); S.scale.setScalar(.60); S.rotation.set(TILT, 0, 0); S.traverse(o => o.frustumCulled = false); scene.add(S); W.shipBase = S.position.clone();
  // ---- sky
  const sky = W.sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { sky: { value: skyT }, nz: { value: noise }, t: W.shipU.t, pw: W.shipU.pw, flash: { value: 0 }, env: { value: 0 } }, vertexShader: `varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;gl_Position.z=p.w*.999999;}`,
    fragmentShader: `uniform sampler2D sky,nz;uniform float t,pw,flash,env;varying vec3 d;${HAZE}
    void main(){vec3 r=normalize(d);float az=atan(r.x,-r.z)/6.28318;float el=asin(clamp(r.y,-1.,1.))/3.14159;
     vec2 u=vec2(fract(az*1.0+.6074-.0375),clamp((el+.0535)/.56+.02,.03,.99));vec3 s=textureGrad(sky,u,vec2(.0008,0.),vec2(0.,.0008)).rgb;s=s*s*4.;float l=dot(s,vec3(.3,.5,.2));
     float cl=smoothstep(.25,1.1,l);float sd=max(dot(r,SUND),0.);vec3 dusk=mix(vec3(.048,.070,.125),vec3(.175,.135,.150),exp(-max(r.y,0.)*4.5));vec3 lit=mix(vec3(.30,.17,.16),vec3(1.7,.62,.20),pow(sd,3.));vec3 c=mix(dusk,lit,cl*(.35+.65*exp(-max(r.y,0.)*2.2)));c*=.75+.35*l;
     // storm wound round the ship
     vec3 S=normalize(vec3(-14.,375.,-860.));vec3 X=vec3(1.,0.,0.),Y=cross(X,S);vec2 q=vec2(dot(r,X),dot(r,Y)*1.9)/max(dot(r,S),.05);float R=length(q),A=atan(q.y,q.x);float sw=A*1.0+2.6/(R+.35)-t*.02;vec2 w=vec2(cos(sw),sin(sw))*R;float n=texture2D(nz,w*.42).r*.5+texture2D(nz,w*1.1+.3).g*.32+texture2D(nz,w*2.7).b*.18;
     float band=smoothstep(2.1,.5,R)*step(0.,dot(r,S));c=mix(c,vec3(.055,.050,.066)+vec3(.55,.22,.10)*pow(sd,2.)*n,band*smoothstep(.36,.62,n)*.88);c+=vec3(.06,.42,.60)*band*smoothstep(1.1,.15,R)*smoothstep(.56,.40,n)*.42*pw;
     float fl=texture2D(nz,vec2(floor(t*7.)*.137,.3)).r;c+=vec3(.25,.6,.85)*band*smoothstep(.60,.72,fl)*n*n*1.2*pw;
     c+=vec3(3.2,1.45,.55)*(smoothstep(.99965,.9999,sd)*5.+pow(sd,900.)*1.1)*(1.-env);c+=vec3(1.,.42,.14)*pow(sd,14.)*.5;c+=flash*vec3(.5,.45,.5);
     c=mix(c,hazeCol(r),hazeAmt(2.,r,r.y<.0?4000.:2600.)*.92);if(env>.5&&r.y<0.)c=mix(c,vec3(.055,.048,.045),smoothstep(0.,-.15,r.y));gl_FragColor=vec4(c,1.);}` })); sky.frustumCulled = false; sky.renderOrder = 5; scene.add(sky);
  // ---- light
  const es = new THREE.Scene(), sk2 = sky.clone(); sk2.material = sky.material.clone(); sk2.material.uniforms.sky.value = skyT; sk2.material.uniforms.nz.value = noise; sk2.material.uniforms.env.value = 1; es.add(sk2); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, 0, 1, 4000).texture; scene.environmentIntensity = 2.7;
  const sun = W.sun = new THREE.DirectionalLight(0xffa864, 9.5); sun.castShadow = true; const sz = MOB ? 1536 : 3072; sun.shadow.mapSize.set(sz, sz); const c = sun.shadow.camera; W.sr = MOB ? 34 : 48; c.left = -W.sr; c.right = W.sr; c.top = W.sr; c.bottom = -W.sr; c.near = 1; c.far = 330; sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0x8c93b8, 0x4a3a30, 1.15)); scene.fog = new THREE.FogExp2(0x000000, .001);
  W.follow = f => { const s = W.sr * 2 / sz; const x = Math.round(f.x / s) * s, z = Math.round(f.z / s) * s; sun.target.position.set(x, 0, z); sun.position.set(x, 0, z).addScaledVector(SUN, 170); };
  // distant smoke columns
  const cg = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, .5, 0), cm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { nz: { value: noise }, t: W.shipU.t }, vertexShader: `varying vec2 u;varying vec3 w;varying float s;void main(){u=uv;s=instanceMatrix[3][0];vec4 c=instanceMatrix*vec4(0.,0.,0.,1.);vec3 z=normalize(vec3(cameraPosition.x-c.x,0.,cameraPosition.z-c.z));vec3 x=cross(vec3(0.,1.,0.),z);float W=length(instanceMatrix[0].xyz),H=length(instanceMatrix[1].xyz);w=c.xyz+x*position.x*W+vec3(0.,1.,0.)*position.y*H;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `uniform sampler2D nz;uniform float t;varying vec2 u;varying vec3 w;varying float s;${HAZE}void main(){float y=u.y;float lean=y*y*.30;float x=(u.x-.5-lean+.15)*2.;float W=.12+.62*pow(y,.75);vec2 p=vec2(x*.32/W+s*.13,y*.85-t*.012+s*.07);float n=texture2D(nz,p).r*.55+texture2D(nz,p*2.7+vec2(0.,-t*.01)).g*.3+texture2D(nz,p*6.1).b*.15;float d=smoothstep(1.,.25,abs(x)/W+(n-.5)*1.7);float a=d*smoothstep(1.,.55,y)*smoothstep(0.,.03,y)*.93;if(a<.01)discard;vec3 r=w-cameraPosition;float l=length(r);r/=l;float e=smoothstep(.35,.75,n+x*.10);vec3 c=mix(vec3(.016,.014,.016),vec3(.13,.085,.075),e)+vec3(1.,.36,.10)*pow(max(dot(r,SUND),0.),6.)*e*.30;c+=vec3(2.2,.65,.12)*smoothstep(.09,.0,y)*smoothstep(.45,.7,n);gl_FragColor=vec4(mix(c,hazeCol(r),hazeAmt(cameraPosition.y,r,l)*.8),a);}` });
  const spots = [[-95, -330, 70, 330], [130, -420, 90, 420], [-190, -260, 60, 260], [58, -245, 40, 190], [-330, -520, 130, 460], [320, -300, 90, 330], [-62, -140, 30, 130], [90, 60, 46, 210], [-120, 80, 60, 260], [230, 20, 70, 260]]; const cols = new THREE.InstancedMesh(cg, cm, spots.length); spots.forEach(([x, z, w, h], i) => cols.setMatrixAt(i, new THREE.Matrix4().makeScale(w * 2.2, h, 1).setPosition(x, 0, z))); cols.frustumCulled = false; cols.renderOrder = 6; scene.add(cols);
  return W;
}
