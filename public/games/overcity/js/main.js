import * as THREE from 'three';
import { World, SUN } from './world.js';
import { row, Hr, H, cx, cxd, wv, WALL, curve, setSeed, feature, SLOT } from './track.js';
import { flagGeo, cockpit } from './models.js';
import { loadAssets } from './assets.js';
import { clamp, mix, sm, n1 } from './util.js';
import { Sound } from './sound.js';

const $ = id => document.getElementById(id), test = navigator.webdriver;
const tick = () => new Promise(r => test ? r() : setTimeout(r, 0)), calm = matchMedia('(prefers-reduced-motion:reduce)').matches ? .35 : 1;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
const say = t => { $('load').textContent = t; };

async function boot() {
  const cvs = $('c'), R = new THREE.WebGLRenderer({ canvas: cvs, antialias: true, powerPreference: 'high-performance' });
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.autoClear = false; R.info.autoReset = false; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  let scale = 1; const dpr = () => Math.min(devicePixelRatio || 1, 2) * scale;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(88, 1, .15, 11000); cam.rotation.order = 'YXZ';
  const models = await loadAssets(p => say('Loading ' + Math.round(p * 100) + '%')); models.flag = flagGeo();
  say('Building a city upside down'); await tick();
  const world = new World(scene, models);
  scene.add(new THREE.HemisphereLight(0x9cc4ff, 0x77804e, 2.0));
  const sun = new THREE.DirectionalLight(0xfff0d8, 5.0); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 34, bottom: -20, near: 1, far: 220 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .04; scene.add(sun, sun.target);
  // the rider in red, plus an unseen copy of him that casts your own shadow
  const keep = s => { s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.a=max(gl_FragColor.a,400.);'); };
  const rm = new THREE.MeshLambertMaterial({ map: models.tex.rider, vertexColors: true, alphaTest: .4, side: 2 }), gm = new THREE.MeshLambertMaterial({ vertexColors: true, side: 2 }), hidden = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); rm.onBeforeCompile = gm.onBeforeCompile = keep;
  function makeRider(ghost) {
    const g = new THREE.Group(), add = (geo, mat, y, z) => { const m = new THREE.Mesh(geo, ghost ? hidden : mat); m.castShadow = true; m.frustumCulled = false; if (y) m.position.set(0, y, z); g.add(m); return m; };
    g.body = add(models.rider, rm); g.gear = add(models.gear, gm); add(models.bike, gm); g.w = [add(models.wheel, gm, .36, .6), add(models.wheel, gm, .36, -.655)]; g.rotation.order = 'YXZ'; scene.add(g);
    g.pose = (crouch, lean) => { for (const m of [g.body, g.gear]) { const w = m.morphTargetInfluences; w[0] = crouch; w[1] = Math.max(0, -lean); w[2] = Math.max(0, lean); } }; return g;
  }
  const rival = makeRider(false), ghost = makeRider(true);
  // cockpit scene
  say('Tightening the headset'); await tick();
  const pm = new THREE.PMREMGenerator(R), es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: 1, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=n.y>0.?mix(vec3(.75,.9,1.1),vec3(.12,.2,.38),pow(n.y,.4)):mix(vec3(.24,.32,.14),vec3(.07,.1,.03),-n.y);c+=vec3(9.,8.,6.)*smoothstep(.965,.99,dot(n,normalize(vec3(-.66,.70,.28))));gl_FragColor=vec4(c,1.);}' }))); const env = pm.fromScene(es, .02).texture;
  const cs = new THREE.Scene(), cc = new THREE.PerspectiveCamera(80, 1, .05, 6), bike = cockpit(env, models), rig = new THREE.Group(); rig.add(bike.root); cs.add(rig);
  cs.add(new THREE.HemisphereLight(0xa9ccff, 0x4c5a26, 1.35)); const s2 = new THREE.DirectionalLight(0xfff0d2, 4.4); s2.position.copy(SUN).multiplyScalar(3); s2.castShadow = true; s2.shadow.mapSize.set(1024, 1024); Object.assign(s2.shadow.camera, { left: -.9, right: .9, top: .9, bottom: -.9, near: .5, far: 6 }); s2.shadow.bias = -.0008; s2.shadow.normalBias = .003; s2.shadow.radius = 2.5; cs.add(s2, s2.target);
  bike.root.traverse(o => { if (o.isMesh) { o.castShadow = !o.userData.nc; o.receiveShadow = true; }; });
  // post: depth-aware directional blur + grade
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: test && !location.search.includes("aa") ? 0 : 4 }), pu = { t: { value: rt.texture }, vp: { value: new THREE.Vector2(.5, .5) }, sp: { value: 0 }, rot: { value: new THREE.Vector2() }, fr: { value: 0 }, asp: { value: 1 }, fade: { value: 0 }, bl: { value: null } };
  const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: pu, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `
    uniform sampler2D t,bl;uniform vec2 vp,rot;uniform float sp,fr,asp,fade;varying vec2 v;
    void main(){vec4 c0=texture2D(t,v);vec2 f=(v-vp)*min(sp/max(c0.a,1.2),.34)+rot;float l=length(f);if(l>.22)f*=.22/l;
    float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+fr*.17))-.5;vec3 s=vec3(0.);float w=0.;
    for(int i=0;i<11;i++){float k=(float(i)+j)/10.-.5;vec4 q=texture2D(t,clamp(v+f*k,.001,.999));float g=q.a>390.&&c0.a<60.?.35:1.;s+=min(q.rgb,vec3(6.))*g;w+=g;}
    vec3 c=s/w;c+=texture2D(bl,v).rgb*.16;vec2 e=(v-.5)*vec2(min(asp,1.)*.9+.1,1.);c*=1.-dot(e,e)*.55;
    float y=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(y),c,1.03),0.);c=mix(c*vec3(.90,.98,1.10),c*vec3(1.04,1.0,.95),smoothstep(.02,.5,y));c*=1.-fade;gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` })); post.frustumCulled = false; const ps = new THREE.Scene(); ps.add(post); const pc = new THREE.Camera();
  // glow: bright parts, quarter size, blurred twice
  const hf = { type: THREE.HalfFloatType, depthBuffer: false }, b1 = new THREE.WebGLRenderTarget(4, 4, hf), b2 = new THREE.WebGLRenderTarget(4, 4, hf); pu.bl.value = b1.texture;
  const fs = f => new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D t;uniform vec2 d;varying vec2 v;' + f }), pick = fs('void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i-(i/2)*2)-.5,float(i/2)-.5);c+=min(texture2D(t,v+o*d).rgb,vec3(4.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.55,1.3,l),1.);}'), soft = fs('void main(){vec3 c=texture2D(t,v).rgb*.2;for(int i=1;i<5;i++){float w=.4*exp(-float(i*i)*.12)*.55;c+=(texture2D(t,v+d*float(i)*1.6).rgb+texture2D(t,v-d*float(i)*1.6).rgb)*w;}gl_FragColor=vec4(c,1.);}');
  const bq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pick), bs = new THREE.Scene(); bq.frustumCulled = false; bs.add(bq);
  const pass = (m, src, dst, x, y) => { bq.material = m; m.uniforms.t.value = src.texture; m.uniforms.d.value.set(x, y); R.setRenderTarget(dst); R.render(bs, pc); };
  const glow = () => { if (world.low) return; pass(pick, rt, b1, 2 / rt.width, 2 / rt.height); for (const k of [1, 2.4]) { pass(soft, b1, b2, k / b1.width, 0); pass(soft, b2, b1, 0, k / b1.height); } };
  let W = 0, Ht = 0, rigY = -.6, rigZ = -.8;
  function size() {
    W = innerWidth; Ht = innerHeight; R.setPixelRatio(dpr()); R.setSize(W, Ht, false); const b = R.getDrawingBufferSize(new THREE.Vector2()); rt.setSize(b.x, b.y); b1.setSize(b.x >> 2, b.y >> 2); b2.setSize(b.x >> 2, b.y >> 2); const a = W / Ht, l = sm(.55, 1.6, a);
    cam.aspect = cc.aspect = a; cam.fov = mix(86, 66, l); cc.fov = mix(74, 62, l); cam.updateProjectionMatrix(); cc.updateProjectionMatrix(); rigZ = mix(-.97, -.80, l) * Math.pow(Math.max(1, .5625 / a), .8); rigY = -Math.tan(cc.fov * Math.PI / 360) * -rigZ * mix(.84, .74, l); pu.asp.value = a;
  }
  addEventListener('resize', size); size();

  // ---------- game ----------
  const snd = new Sound(); let fps = 1 / 60, mode = 'title', best = load('overcity.best', { score: 0, dist: 0, caught: 0 }), T = 0, run = 0;
  const S = {}, In = { s: 0, brake: 0, hop: false, keys: {} };
  function fresh(seed) {
    setSeed(seed); world.reset(); Object.assign(S, { d: 6, u: 0, v: 9, vu: 0, psi: 0, be: 0, om: 0, dr: 0, dt: 0, bt: 0, sk: 0, steer: 0, lean: 0, y: H(6, 0), vy: 0, air: false, at: 0, state: 'ride', st: 0, bonus: 0, caught: 0, pitch: 0, bump: 0, shake: 0, wob: 0, inv: 0, scr: 0, pc: 0, py: 0, edge: 0, hint: 0, hurt: -99, look: undefined, cr: 0 });
    S.r = { d: 27, u: 0, v: 9, y: H(27, 0), vy: 0, lean: 0, air: false, wait: 0 }; S.cy = S.y; world.update(S.d, camPos(), 0, T, true); S.bar = 0;
  }
  const cp = new THREE.Vector3(); function camPos() { cp.set(cx(S.d) + S.u, S.y + 1.5, -S.d); return cp; }
  const toast = (t, p) => { const e = document.createElement('div'); e.innerHTML = ''; e.append(t); if (p) { const b = document.createElement('b'); b.textContent = '+' + p; e.append(b); S.bonus += p; } $('feed').prepend(e); while ($('feed').children.length > 3) $('feed').lastChild.remove(); setTimeout(() => e.remove(), 1900); };
  const end = why => { if (test) S.log = [S.d | 0, 'u' + S.u.toFixed(1), 'air' + S.air, 'k' + curve(S.d).toFixed(3), 'v' + S.v.toFixed(1), feature(Math.floor(S.d / SLOT)).type, 'w' + JSON.stringify([row(S.d).w0, row(S.d).w1, row(S.d).wv].map(x => +x.toFixed(1)))].join(' '); S.state = why; S.st = 0; snd.crash(why === 'fall'); if (navigator.vibrate) try { navigator.vibrate(80); } catch { } };

  // a competent line: look ahead, aim for the middle, turn in early
  const pilot = (q, th) => { const ah = 3 + S.v * .32, tx = cx(S.d + ah) - (cx(S.d) + S.u), want = Math.atan2(tx, ah); return clamp((want - S.be) * 1.5, -1, 1); };
  function step(dt) {
    T += dt; const auto = mode !== 'play', r = S.r; S.st += dt;
    const q = row(S.d), th = Math.atan(cxd(S.d)), a = Math.abs(S.u) * q.cs, ro = S.u + q.wv, slope = (Hr(q, S.u + .4) - Hr(q, S.u - .4)) / .8, gy = Hr(q, S.u);
    let inp = 0, brk = 0;
    if (S.state === 'ride') {
      if (auto) { inp = pilot(q, th); if (S.v > 12.5) brk = .28; }
      else { const K = In.keys; inp = clamp(In.s + (K.r ? 1 : 0) - (K.l ? 1 : 0), -1, 1); brk = Math.max(In.brake, K.b ? 1 : 0); }
    }
    S.steer += (inp - S.steer) * Math.min(1, dt * 11);
    const alive = S.state === 'ride';
    if (alive) {
      const off = sm(q.tw + .55, q.tw + 1.9, a), sl = (H(S.d + 1.2, S.u) - H(S.d - 1.2, S.u)) / 2.4 * Math.cos(S.be), pace = Math.min(1, S.d / 4500 + S.caught * .05), top = 12.5 + pace * 3.5;
      const outer = S.u * q.cs * q.bs, onBerm = q.bm * sm(q.tw * .3, q.tw + .9, outer) * (1 - sm(q.tw + 2.4, q.tw + 3.8, outer)), grip = (1 - .34 * off) * (1 + .5 * onBerm);
      // drifting: brake while turning and the back wheel lets go
      const wantDrift = !S.air && brk > .3 && Math.abs(S.steer) > .3 && S.v > 7; S.dr += ((wantDrift ? 1 : 0) - S.dr) * Math.min(1, dt * (wantDrift ? 7 : 3.2));
      const ac = -9.8 * sl * .66 + (S.v < top ? 2.9 * (1 - S.v / (top + 3)) : 0) - (.0068 - pace * .0014) * S.v * S.v - brk * mix(11, 4.2, S.dr) - off * (S.air ? 0 : 1.4 + S.v * .05);
      S.v = clamp(S.v + ac * dt, 4.5, 31);
      const cmd = S.steer * Math.min(2.5, 19 * grip / Math.max(S.v, 4)) * (1 + S.dr * .55), help = clamp(th - S.psi, -1, 1) * .95 + q.k * S.v * .22; const w = S.air ? S.steer * .9 + help * .6 : cmd + help;
      S.psi = clamp(S.psi + w * dt, -1.3, 1.3); S.be += (S.psi - S.be) * Math.min(1, dt * (S.air ? 1.1 : mix(11, 3.4, S.dr) * grip)); S.om = w;
      const lat = Math.abs(w) * S.v, over = Math.max(0, lat - 17 * grip); if (over > 0 && !S.air) S.v -= over * .16 * dt; S.sk = S.air ? 0 : clamp(S.dr * .9 + over * .08, 0, 1);
      if (S.dr > .5) S.dt = (S.dt || 0) + dt; else if (S.dt) { if (S.dt > .45 && !auto) { toast('Drift ' + S.dt.toFixed(1) + ' s', Math.round(S.dt * 12) * 10); S.v += Math.min(2.2, S.dt * 1.6); } S.dt = 0; }
      if (onBerm > .45 && Math.abs(q.k) > .03 && !S.air) { S.bt = (S.bt || 0) + dt; S.v += dt * 1.5; if (S.bt > .75 && !auto) { S.bt = -1.5; toast('Railed the berm', 70); } } else if (S.bt > 0) S.bt = 0; else if (S.bt < 0) S.bt = Math.min(0, S.bt + dt);
      S.vu += ((-9.8 * slope * q.cs * .6) * (S.air ? 0 : 1) - S.vu * 2.6) * dt; if (S.wob > 0) { S.wob -= dt; S.vu += Math.sin(T * 26) * 16 * S.wob * dt; }
      const x = cx(S.d) + S.u + (S.v * Math.sin(S.be) + S.vu) * dt; S.d += S.v * Math.cos(S.be) * dt; S.u = x - cx(S.d);
      const ny = H(S.d, S.u), rate = (ny - gy) / Math.max(dt, .001);
      if (!S.air) { const by = S.y + S.vy * dt - 6 * dt * dt; if ((In.hop && !auto) || (by > ny + .05 && S.vy > -4 && S.v > 9)) { S.air = true; S.at = 0; if (In.hop) { S.vy = Math.max(S.vy, 0) + 4.7; snd.hop(); } S.y += S.vy * dt; } else { S.vy += (rate - S.vy) * Math.min(1, dt * 16); S.y = ny; } }
      else { S.at += dt; S.vy -= 10.6 * dt; S.y += S.vy * dt; if (S.y <= ny) { const hit = rate - S.vy; S.y = ny; S.vy = rate; S.air = false; S.bump = Math.min(1, hit * .11); if (S.at > .35) { snd.land(hit); dust(S.d, S.u, 9, .9); } if (!auto && S.at > .62) toast('Air ' + S.at.toFixed(1) + ' s', Math.round(S.at * 90 / 10) * 10); } }
      In.hop = false;
      // hazards
      S.inv -= dt; if (!auto) {
        for (const s of world.sheep) { const dd = Math.abs(s.d - S.d), du = Math.abs(s.u - S.u) * q.cs; if (dd < 9 && s.cross) s.run = -Math.sign(S.u - s.u || 1) * 1.6; if (s.kind !== 'cow' && dd < .85 && du < .6 && S.y - ny < .75 && S.inv < 0) { S.v *= .45; S.wob = 1; S.inv = 1.2; S.bump = 1; s.run = Math.sign(s.u - S.u) * 4; snd.baa(); toast(s.kind === 'goat' ? 'Goat!' : 'Sheep!'); } else if (dd < .5 && du < 1.35 && !s.done && S.inv < 0) { s.done = 1; snd.baa(); toast('Close shave', 40); } }
        for (const k of world.rocks) if (Math.abs(k.d - S.d) < .55 && Math.abs(k.u - S.u) * q.cs < k.s + .16 && S.y - ny < k.s * .8 && S.inv < 0) { if (S.v > 11 && T - (S.hurt ?? -99) < 12) end('crash'); else { S.hurt = T; S.v *= .5; S.wob = 1.1; S.inv = 1.2; S.bump = 1; snd.land(8); toast('Hold on!'); } break; }
      }
      const sg = Math.sign(ro) || 1, wd = q[ro < 0 ? 'w0' : 'w1'], ra = Math.abs(ro);
      const wh = q.wl && S.u * q.wl * q.cs > WALL - .55; if ((wh || (slope * sg > .95 && ra > wd - .5)) && !S.air) { if (wh) S.u = q.wl * (WALL - .6) / q.cs; S.u -= sg * dt * 5; S.vu = -sg * 2.5; S.psi -= sg * dt * 2; S.v *= 1 - dt * 1.6; S.shake = 1; if (T - S.scr > .25) { S.scr = T; snd.land(3); dust(S.d, S.u, 4, .8); } }
      if ((slope * sg < -1.05 && ra > wd + 2.2) || ra > wd + 13) { if (auto) { S.u *= .8; } else end('fall'); }
      if (!auto && ra > wd - .2 && slope * sg < -.25 && !S.air) { S.edge += dt; if (S.edge > .8) { S.edge = -2; toast('On the edge', 60); } } else if (S.edge > 0) S.edge = 0;
      if (!S.air && (off > .3 || S.sk > .15 || brk > .4) && S.v > 7 && Math.random() < dt * (18 + S.sk * 40)) dust(S.d - .8, S.u - S.sk * Math.sin(S.psi) * .4, 1 + (S.sk > .6 ? 1 : 0), .5 * (1 - off * .6) + S.sk * .35);
      S.lean += (clamp(S.om * S.v * .036 + S.steer * .13, -.72, .72) - S.lean) * Math.min(1, dt * 7);
      S.pitch += (Math.atan((H(S.d + 7, S.u * .5) - H(S.d - 1, S.u)) / 8) - S.pitch) * Math.min(1, dt * 4.5);
      if (!auto && S.v * 3.6 > (S.vm || 0)) S.vm = S.v * 3.6;
    } else {
      if (S.state === 'fall') { S.vy = Math.max(S.vy - 14 * dt, -46); const sg = Math.sign(S.u) || 1; S.v *= 1 - dt * .5; S.d += S.v * dt * .8; S.u += sg * (7 + S.st * 3) * dt; S.y = Math.max(S.y + S.vy * dt, H(S.d, S.u) + .5); S.lean += sg * dt * 1.1; S.pitch -= dt * .22; }
      else { S.v *= 1 - dt * 3.4; S.d += S.v * dt; S.y = H(S.d, S.u); S.lean += (1.15 - S.lean) * Math.min(1, dt * 4.5); S.cr = Math.min(1, (S.cr || 0) + dt * 3); if (S.st < .5) dust(S.d + 1, S.u, 2, .9); }
      if (S.st > (S.state === 'fall' ? 1.9 : 1.3) && mode === 'play') results();
    }
    // the rider in red
    const gap = r.d - S.d, rq = row(r.d); const rsl = (H(r.d + 1.2, 0) - H(r.d - 1.2, 0)) / 2.4; let vr = 12.9 + Math.min(4.5, S.d / 1300 + S.caught * .15) - (rsl + .42) * 9 - Math.abs(rq.k) * 34 - 4 * sm(40, 90, gap); if (r.done) vr = S.v - 5; const rc = 1 / Math.sqrt(1 + cxd(r.d) ** 2); if (auto) vr = S.v + (15 - gap) * .25;
    r.v += (vr - r.v) * Math.min(1, dt * 1.6); r.d += r.v * rc * dt; const want = (r.pass ? r.pass * 1.75 + S.u * rq.cs * .55 : rq.bs * (rq.bm > .2 ? .55 : 0) * (rq.tw + .4) + Math.sin(r.d / 19) * rq.tw * .3) / rq.cs; r.u += (want - r.u) * Math.min(1, dt * (r.pass ? 3.6 : 2.2)); if (r.pass && Math.abs(gap) < 2.4 && Math.abs(r.u - S.u) < 1.25) r.u += (S.u + r.pass * 1.25 - r.u) * Math.min(1, dt * 9);
    const ry = H(r.d, r.u); if (!r.air) { const vy = (ry - r.y) / Math.max(dt, .001); if (r.py !== undefined && r.vy * dt + r.y - 9 * dt * dt > ry + (rq.f ? .02 : .12)) r.air = true; else { r.y = ry; r.vy += (clamp(vy, -12, 12) - r.vy) * Math.min(1, dt * 14); } } else { r.vy -= 19 * dt; r.y += r.vy * dt; if (r.y <= ry) { r.y = ry; r.air = false; r.vy = 0; dust(r.d, r.u, 5, .8); } } r.py = 1; if (r.y < ry) r.y = ry;
    if (!r.air && Math.random() < dt * (26 + Math.abs(rq.k) * 620)) dust(r.d - .7, r.u, 1, .36);
    if (alive && !auto) { if (gap < 9 && !r.pass) r.pass = S.u > r.u ? -1 : 1; if (gap < -.5 && !r.done) { r.done = true; S.caught++; snd.ding(); toast(S.caught === 1 ? 'Caught him' : 'Caught ' + S.caught, 250 + S.caught * 50); S.v = Math.min(30, S.v + 2); } if (gap < -7) { S.r = { d: S.d + 50, u: 0, v: S.v, y: H(S.d + 50, 0), vy: 0, lean: 0, air: false, wait: 0 }; } }
  }
  function dust(d, u, n, s) { const x = cx(d) + u, y = H(d, u); for (let i = 0; i < n; i++) world.puff(x + (Math.random() - .5) * .5, y + .15 + Math.random() * .2, -d + (Math.random() - .5) * .6, (Math.random() - .5) * 1.6, .5 + Math.random() * .8, -2 - Math.random() * 3, .32 + s * .62, .50 * s); }

  const vv = new THREE.Vector3(); let ly = 0, lp = 0, frame = 0;
  function draw(dt) {
    const r = S.r, th = Math.atan(cxd(S.d)), v = S.v, q = row(S.d); frame++; R.info.reset();
    // camera
    S.bump *= Math.exp(-dt * 7); S.shake *= Math.exp(-dt * 6); const rough = (S.air || S.state === 'fall' ? 0 : (.35 + q.gr * .7) * v / 20) * calm, nz = (f, o) => (n1(T * f, o) - .5) * 2;
    S.cy += (S.y - S.cy) * Math.min(1, dt * 22); if (Math.abs(S.cy - S.y) > .5) S.cy = S.y + Math.sign(S.cy - S.y) * .5;
    const drop = S.state === 'crash' ? (S.cr || 0) * 1.05 : 0, ey = S.cy + 2.45 - S.bump * .32 - drop + nz(13, 1) * .018 * rough, la = 7 + v * .45, look = Math.atan2(cx(S.d + la) - cx(S.d) - S.u, la); S.look = S.look === undefined ? look : S.look + (mix(S.be, look, .62) - S.look) * Math.min(1, dt * 7);
    cam.position.set(cx(S.d) + S.u, Math.max(ey, H(S.d, S.u) + .35), -S.d);
    const pit = -.555 + (S.pitch + .38) * .34 + (S.air ? .03 : 0) - S.bump * .05 + nz(17, 2) * .006 * rough + nz(17, 5) * .02 * S.shake; const yaw = -S.look + nz(15, 3) * .005 * rough, rol = -S.lean * (S.state === 'ride' ? .62 : 1) * (S.state === 'ride' ? calm : 1) + nz(11, 4) * .008 * rough; cam.rotation.set(pit, yaw, rol); cam.updateMatrixWorld();
    vv.set(cam.position.x + Math.sin(S.be) * 50, cam.position.y + Math.sin(S.pitch) * 50, cam.position.z - Math.cos(S.be) * 50).project(cam); pu.vp.value.set(clamp(vv.x * .5 + .5, -.3, 1.3), clamp(vv.y * .5 + .5, 0, 1.3)); pu.sp.value = v * .0085 * calm; const fy = cam.fov * Math.PI / 180, idt = dt > 0 ? .008 / dt : 0; pu.rot.value.set(clamp((yaw - ly) * idt / (fy * cam.aspect), -.05, .05), clamp(-(pit - lp) * idt / fy, -.05, .05)).multiplyScalar(calm); ly = yaw; lp = pit; pu.fr.value = frame % 60;
    pu.fade.value = S.state === 'fall' ? sm(1.1, 2.1, S.st) * .4 : S.state === 'crash' ? sm(.6, 1.3, S.st) * .3 : 0;
    // rival and own shadow
    const rh = Math.atan(cxd(r.d)), rs = (H(r.d + .7, r.u) - H(r.d - .7, r.u)) / 1.4, rk = curve(r.d); r.lean += ((clamp(rk * r.v * r.v * .062, -.62, .62)) - r.lean) * Math.min(1, dt * 5); r.cr = mix(r.cr || 0, r.air ? 1 : clamp(-rk * rk * 40 + .25 + Math.sin(T * 6.5) * .12 + (rs + .42) * .8, 0, 1), Math.min(1, dt * 7));
    rival.position.set(cx(r.d) + r.u, r.y, -r.d); rival.rotation.set(Math.atan(rs * Math.cos(rh)) * (r.air ? .4 : 1), -rh - rk * 2.2, -r.lean + Math.sin(T * 5) * .015); rival.pose(r.cr, clamp(-r.lean * 1.5, -1, 1)); for (const w of rival.w) w.rotation.x -= r.v / .37 * dt;
    ghost.position.set(cam.position.x, S.y, cam.position.z + .25); ghost.rotation.set(S.pitch, -S.psi, -S.lean * .8); ghost.visible = S.state === 'ride';
    sun.target.position.set(cx(S.d + 14), S.y, -S.d - 14); sun.position.copy(sun.target.position).addScaledVector(SUN, 100);
    // cockpit
    const st = (S.steer * .46 - S.steer * S.dr * .62) + S.wob * Math.sin(T * 26) * .18; S.bar = mix(S.bar || 0, st, Math.min(1, dt * 14)); bike.bars.rotation.set(0, -S.bar, 0); bike.spin.rotation.x -= v / .37 * dt; rig.position.set(nz(9, 7) * .004 * rough + S.steer * .03, rigY + S.bump * .05 + nz(19, 8) * .006 * rough - (S.air ? .025 : 0), rigZ + S.bump * .03); rig.rotation.set(.60 + S.bump * .06 + nz(16, 9) * .008 * rough, 0, -S.lean * .20 - S.steer * .06 + S.dr * S.steer * .1 + nz(14, 6) * .008 * rough);
    S.in = mode === 'title' ? 0 : Math.min(1, (S.in ?? 1) + dt * 1.7); if (S.in < 1) { const k = Math.pow(1 - S.in, 3); rig.position.y -= k * .55; rig.position.z += k * .1; } S.hi = mix(S.hi ?? 0, mode === 'title' ? 1 : 0, Math.min(1, dt * 3)); cam.position.y += S.hi * 1.3; cam.updateMatrixWorld();
    if (S.state !== 'ride') { rig.position.y -= S.st * S.st * (S.state === 'fall' ? .5 : .9); rig.rotation.z += S.st * .7; }
    world.update(S.d, cam.position, dt, T, false);
    R.setRenderTarget(rt); R.clear(); R.render(scene, cam); glow(); R.setRenderTarget(null); R.clear(); R.render(ps, pc); R.clearDepth(); if (mode !== 'title' && !(S.state !== 'ride' && S.st > .9)) R.render(cs, cc);
    if (mode === 'play') hud();
    snd.drive(v, S.air, Math.min(1.6, q.gr + S.sk * 1.2), mode === 'play' && S.state !== 'crash', S.state === 'fall');
  }
  const set = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
  function score() { return Math.max(0, Math.floor(S.d - 6)) + S.bonus; }
  function hud() { set('score', score().toLocaleString('en-US')); const g = S.r.d - S.d; set('spd', String(Math.round(S.v * 3.6))); set('gap', S.r.done ? 'New rider ahead' : g > 1 ? Math.round(g) + ' m to the red rider' : 'Level with him'); }
  function show(m) { mode = m; document.body.dataset.mode = m; }
  function start() { snd.init(); fresh(1 + (Math.random() * 99999 | 0)); S.vm = 0; S.in = 0; S.hi = 1; $('feed').replaceChildren(); show('play'); run++; $('hint').classList.toggle('on', true); setTimeout(() => $('hint').classList.remove('on'), run > 1 ? 1800 : 5200); }
  function results() {
    const sc = score(), ds = Math.floor(S.d - 6), nb = sc > best.score; set('why', S.state === 'fall' ? 'Over the edge' : 'Hit a rock'); set('rs', sc.toLocaleString('en-US')); set('rd', ds.toLocaleString('en-US') + ' m'); set('rc', String(S.caught)); set('rv', Math.round(S.vm || 0) + ' km/h');
    if (nb) { best = { score: sc, dist: ds, caught: S.caught }; save('overcity.best', best); } set('rb', nb ? 'Your best run yet' : 'Best ' + best.score.toLocaleString('en-US')); show('over'); $('again').focus({ preventScroll: true });
  }
  const bestLine = () => { if (best.score) set('tb', 'Best run ' + best.score.toLocaleString('en-US')); };
  const pause = () => { if (mode === 'play' && S.state === 'ride') { show('pause'); set('perf', 'Running at ' + Math.round(1 / fps) + ' frames a second, ' + (world.low ? 'light detail' : scale < .99 ? 'full detail at ' + Math.round(scale * 100) + '% sharpness' : 'full detail') + '.'); In.s = In.brake = 0; snd.mute(true); } }, resume = () => { show('play'); snd.mute(false); };
  $('go').onclick = $('again').onclick = $('restart').onclick = () => { snd.mute(false); start(); }; $('pause').onclick = pause; $('resume').onclick = resume; $('home').onclick = () => { snd.mute(false); fresh(7); bestLine(); show('title'); };
  $('snd').onclick = () => { snd.init(); const on = snd.toggle(); $('snd').setAttribute('aria-pressed', on); set('sndt', on ? 'Sound on' : 'Sound off'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  // ---------- touch: drag to steer, flick up or tap with a second finger to hop, pull down to brake ----------
  let main = null; const LIM = 66;
  const pad = $('pad'); pad.addEventListener('pointerdown', e => { if (mode !== 'play') return; e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch { } if (main) { In.hop = true; return; } main = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), fl: false, my: e.clientY, mt: performance.now() }; });
  pad.addEventListener('pointermove', e => { if (!main || e.pointerId !== main.id) return; const dx = e.clientX - main.x; if (dx > LIM) main.x = e.clientX - LIM; if (dx < -LIM) main.x = e.clientX + LIM; const s = clamp((e.clientX - main.x) / LIM, -1, 1); In.s = Math.sign(s) * Math.pow(Math.abs(s), 1.3); const now = performance.now(); if (now - main.mt > 90) { main.my = e.clientY; main.mt = now; main.fl = false; } if (main.my - e.clientY > 34 && !main.fl) { main.fl = true; In.hop = true; main.y = e.clientY; } if (e.clientY < main.y) main.y += (e.clientY - main.y) * .5; In.brake = clamp((e.clientY - main.y - 36) / 60, 0, 1); });
  const up = e => { if (!main || e.pointerId !== main.id) return; if (performance.now() - main.t < 210 && Math.hypot(e.clientX - main.x0, e.clientY - main.y0) < 12) In.hop = true; main = null; In.s = In.brake = 0; }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  const map = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowDown: 'b', s: 'b' };
  addEventListener('keydown', e => { const k = map[e.key]; if (mode === 'play') { if (k) { In.keys[k] = 1; e.preventDefault(); } if ((e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w') && !e.repeat) { In.hop = true; e.preventDefault(); } } if (e.key === 'Escape' || e.key === 'p') mode === 'pause' ? resume() : pause(); }); addEventListener('keyup', e => { const k = map[e.key]; if (k) In.keys[k] = 0; });
  document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (mode === 'play') e.preventDefault(); }, { passive: false });

  say('Laying the trail'); await tick(); fresh(7); R.compile(scene, cam); bestLine(); show('title'); document.body.classList.add('ready');
  let last = performance.now(), slow = 0, seen = 0;
  function loop(now) {
    requestAnimationFrame(loop); let dt = Math.min(.05, (now - last) / 1000); last = now; if (mode === 'pause' || document.hidden) return;
    fps = mix(fps, dt, .05); const n = Math.max(1, Math.ceil(dt / .0125)); if (mode !== 'over') for (let i = 0; i < n; i++) step(dt / n); draw(dt);
    // keep it smooth: trade resolution for frame rate on slower phones
    if (++seen > 90) { slow = slow * .96 + (dt > .0215 ? 1 : 0) * .04; if (slow > .6 && scale > .5) { scale = Math.max(.5, scale * .84); slow = 0; seen = 30; size(); } else if (slow > .75 && scale <= .5 && !world.low) { world.low = true; world.nC = 5; slow = 0; } }
  }
  if (test) window.G = { cxd, pilot: () => pilot(row(S.d)), rival, H, kk: d => row(d).k, S, In, step, draw, start, fresh, world, R, cam, size, set scale(s) { scale = s; size(); }, rig, bike, cc, scene, cs, sun, results, show, feature }; else requestAnimationFrame(loop);
}
boot().catch(e => { console.error(e); $('load').textContent = 'This device could not start the 3D view. Try Safari or Chrome on a recent phone.'; });
