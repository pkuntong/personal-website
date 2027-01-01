// Boot, camera, controls, screens and the frame loop.
import * as THREE from 'three';
import { G, MOB, isTouch, R, TAU, clamp, lerp, damp, dampAng, sstep, wrap, rnd, pick } from './core.js';
import { json, progress } from './assets.js';
import { loadMen, drawMen } from './men.js';
import { Gorilla } from './gorilla.js';
import { loadWorld, W } from './world.js';
import { initFx, stepFx, clearFx, dust } from './fx.js';
import { Post } from './post.js';
import { Fight } from './fight.js';
import * as A from './audio.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], V3 = THREE.Vector3;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('silverback.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('silverback.' + k, JSON.stringify(v)); } catch { } } };
const r = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance', stencil: false }); r.shadowMap.enabled = true; r.shadowMap.type = MOB ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, .12, 260), post = new Post(r); let fight, go, scale = 1, px = 1;
const inp = { x: 0, z: 0, run: false }, C = { yaw: 0, pitch: .20, dist: 6, pos: new V3(0, 3, 8), look: new V3(), fov: 55, man: 0, roll: 0, kick: 0, shot: 0, st: 0 }, fxv = { hurt: 0, flash: 0, dead: 0, fade: 0, kick: 0, rage: 0, low: 0 };
let sens = store.get('sens', 1), sound = store.get('sound', true), state = 'load', hintN = 0;
function setState(s) { state = s; G.state = s; document.body.dataset.s = s; if (s !== 'play') { keys.clear(); inp.x = inp.z = 0; if (document.pointerLockElement) document.exitPointerLock(); } }
function size() { const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, MOB ? 1.6 : 1.5); px = dpr * scale; r.setPixelRatio(1); const a = Math.max(2, Math.round(w * px)), b = Math.max(2, Math.round(h * px)); r.setSize(a, b, false); post.size(a, b); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', size);
// ------------------------------------------------ controls
const keys = new Set(), K = { KeyE: 'pound', Space: 'leap', KeyQ: 'roar', KeyF: 'grab', KeyJ: 'swipe', KeyK: 'grab', KeyL: 'pound' };
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') pause(); else if (state === 'pause' && e.code === 'KeyP') resume(); return; } if (state !== 'play') return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (!e.repeat && K[e.code]) press(K[e.code]); keys.add(e.code); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const press = a => { inp[a] = true; A.unlock(); };
const cv = $('#c'); let lockOk = false; cv.addEventListener('mousedown', e => { if (state !== 'play' || isTouch) return; if (!document.pointerLockElement) { cv.requestPointerLock?.()?.catch?.(() => { }); } press(e.button === 2 ? 'grab' : e.button === 1 ? 'pound' : 'swipe'); drag = 1; e.preventDefault(); }); addEventListener('mouseup', () => drag = 0); addEventListener('contextmenu', e => e.preventDefault()); let drag = 0;
addEventListener('mousemove', e => { if (state !== 'play' || isTouch) return; C.yaw -= e.movementX * .0026 * sens; C.pitch = clamp(C.pitch + e.movementY * .0020 * sens, -.12, .85); C.man = 1.5; });
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) lockOk = true; else if (lockOk && state === 'play' && !isTouch) pause(); });
// touch: left half is a floating stick, right half turns the camera
const T = { stick: null, look: null, sx: 0, sy: 0, lx: 0, ly: 0, x: 0, y: 0 }, stick = $('#stick'), nub = $('#nub');
const tl = $('#touch'); tl.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; A.unlock(); if (e.clientX < innerWidth * .46 && T.stick === null) { T.stick = e.pointerId; T.sx = e.clientX; T.sy = e.clientY; stick.classList.add('held'); stick.style.left = T.sx + 'px'; stick.style.top = T.sy + 'px'; stick.style.bottom = 'auto'; } else if (T.look === null) { T.look = e.pointerId; T.lx = e.clientX; T.ly = e.clientY; } try { tl.setPointerCapture(e.pointerId); } catch { } });
tl.addEventListener('pointermove', e => { if (e.pointerId === T.stick) { let x = e.clientX - T.sx, y = e.clientY - T.sy; const d = Math.hypot(x, y), m = 54; if (d > m) { T.sx += x * (1 - m / d) * .6; T.sy += y * (1 - m / d) * .6; stick.style.left = T.sx + 'px'; stick.style.top = T.sy + 'px'; x *= m / d; y *= m / d; } T.x = x / m; T.y = y / m; nub.style.transform = `translate(calc(-50% + ${x}px),calc(-50% + ${y}px))`; } else if (e.pointerId === T.look) { C.yaw -= (e.clientX - T.lx) * .0062 * sens; C.pitch = clamp(C.pitch + (e.clientY - T.ly) * .0040 * sens, -.12, .85); T.lx = e.clientX; T.ly = e.clientY; C.man = 1.6; } });
const up = e => { if (e.pointerId === T.stick) { T.stick = null; T.x = T.y = 0; stick.classList.remove('held', 'run'); stick.style.cssText = ''; nub.style.transform = ''; } if (e.pointerId === T.look) T.look = null; }; tl.addEventListener('pointerup', up); tl.addEventListener('pointercancel', up);
let heldA = false; for (const [b, a] of [['#bA', 'swipe'], ['#bP', 'pound'], ['#bG', 'grab'], ['#bL', 'leap'], ['#bR', 'roar']]) { const el = $(b); el.addEventListener('pointerdown', e => { e.preventDefault(); press(a); el.classList.add('on'); if (a === 'swipe') heldA = true; try { el.setPointerCapture(e.pointerId); } catch { } }); for (const v of ['pointerup', 'pointercancel']) el.addEventListener(v, () => { el.classList.remove('on'); if (a === 'swipe') heldA = false; }); }
document.addEventListener('touchmove', e => { if (state === 'play') e.preventDefault(); }, { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault());
function readInput(dt) {
  let x = 0, y = 0; if (keys.has('KeyW') || keys.has('ArrowUp')) y--; if (keys.has('KeyS') || keys.has('ArrowDown')) y++; if (keys.has('KeyA') || keys.has('ArrowLeft')) x--; if (keys.has('KeyD') || keys.has('ArrowRight')) x++; inp.run = keys.has('ShiftLeft') || keys.has('ShiftRight'); if (T.stick !== null) { x = T.x; y = T.y; inp.run = Math.hypot(x, y) > .93; stick.classList.toggle('run', inp.run && fight.charge > .4); }
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const c = Math.cos(C.yaw), s = Math.sin(C.yaw); inp.x = x * c + y * s; inp.z = -x * s + y * c; if (drag && !fight.go.act && keys.size === 0) { } if (heldA && !fight.go.act) inp.swipe = true;
}
// ------------------------------------------------ camera
const tv = Array.from({ length: 5 }, () => new V3()); let shk = 0;
function placeCam(dt, hard) {
  const g = go.pos, por = cam.aspect < 1, sp = go.speed; C.man = Math.max(0, C.man - dt);
  if (isTouch && C.man <= 0 && Math.hypot(inp.x, inp.z) > .3) { const d = wrap(Math.atan2(-inp.x, -inp.z) - C.yaw); if (Math.abs(d) < 2.3) C.yaw += d * (1 - Math.exp(-1.15 * dt * Math.min(1, Math.abs(d) * 1.4))); C.pitch = damp(C.pitch, .22, .8, dt); }
  const near = fight.face(5) ? 1 : 0, want = (por ? 7.4 : 5.7) + .9 * sstep(4, 9, sp) + (fight.held ? .7 : 0) + near * .3; C.dist = damp(C.dist, want, 3.2, dt); const cp = Math.cos(C.pitch), up = 1.55 + (por ? .25 : 0) + go.y * .45, L = tv[0].set(g.x, up, g.z), P = tv[1].set(g.x + Math.sin(C.yaw) * cp * C.dist, up + Math.sin(C.pitch) * C.dist + .28, g.z + Math.cos(C.yaw) * cp * C.dist);
  const d = Math.hypot(P.x, P.z), W_ = R - .7; if (d > W_) { const over = d - W_; P.x *= W_ / d; P.z *= W_ / d; P.y += over * .42; } P.y = Math.max(.35, P.y); const k = hard ? 1 : 1 - Math.exp(-11 * dt), kl = hard ? 1 : 1 - Math.exp(-14 * dt); C.pos.lerp(P, k); L.x += Math.sin(C.yaw) * -.9; L.z += Math.cos(C.yaw) * -.9; C.look.lerp(L, kl); C.fov = damp(C.fov, (por ? 66 : 55) + 9 * sstep(5, 9, sp), 4, dt);
}
const SH = [ // film shots for Watch and the title
  (t, g) => [tv[0].set(g.x + Math.sin(t * .13 + 1) * 7, 2.5, g.z + Math.cos(t * .13 + 1) * 7), tv[1].set(g.x, 1.2, g.z), 48], (t, g) => [tv[0].set(g.x + Math.sin(go.yaw + 2.6) * 4.6, 1.5, g.z + Math.cos(go.yaw + 2.6) * 4.6), tv[1].set(g.x + Math.sin(go.yaw) * 1.5, 1.35, g.z + Math.cos(go.yaw) * 1.5), 55], (t, g) => [tv[0].set(Math.sin(t * .05 + 2) * 19, 10.5, Math.cos(t * .05 + 2) * 19), tv[1].set(g.x * .6, .5, g.z * .6), 46], (t, g) => [tv[0].set(g.x + Math.sin(t * .2) * 4.2, .55, g.z + Math.cos(t * .2) * 4.2), tv[1].set(g.x, 1.25, g.z), 52], (t, g) => [tv[0].set(g.x + 1.5, 15, g.z + 3), tv[1].set(g.x, 0, g.z), 50], (t, g) => [tv[0].set(g.x + Math.sin(go.yaw + .5) * 5.4, 1.2, g.z + Math.cos(go.yaw + .5) * 5.4), tv[1].set(g.x, 1.3, g.z), 44]];
function filmCam(dt) { C.st += dt; if (C.st > 7.5) { C.st = 0; C.shot = (C.shot + 1 + Math.floor(rnd(SH.length - 1))) % SH.length; C.cut = 1; } const [p, l, f] = SH[C.shot](G.time, go.pos); const d = Math.hypot(p.x, p.z); if (d > R - .7 && p.y < 9) { p.x *= (R - .7) / d; p.z *= (R - .7) / d; } const k = C.cut ? 1 : 1 - Math.exp(-4 * dt); C.cut = 0; C.pos.lerp(p, k); C.look.lerp(l, k); C.fov = cam.aspect < 1 ? f + 16 : f; }
function titleCam(dt) { const t = G.time * .10, por = cam.aspect < 1, a = 2.3 + Math.sin(t) * .16; C.pos.set(Math.sin(a) * (por ? 5.6 : 4.0), 1.02 + .08 * Math.sin(t * 1.7), Math.cos(a) * (por ? 5.6 : 4.0)); const s = por ? 0 : 1.55; C.look.set(-Math.cos(a) * s * 1, por ? .55 : 1.0, Math.sin(a) * s); C.fov = por ? 60 : 46; }
// ------------------------------------------------ screens
const hud = { n: $('#cnt .n'), hp: $('#hp i'), st: $('#st i'), rg: $('#rg .bar i'), last: -1 }; const set = (e, v) => { const s = `scaleX(${clamp(v).toFixed(3)})`; if (e._s !== s) e.style.transform = e._s = s; };
function banner(t) { const m = $('#msg'); m.querySelector('h2').textContent = t; m.classList.remove('on'); void m.offsetWidth; m.classList.add('on'); }
let tipT = 0; function tip(t, s = 2.6) { const e = $('#tip'); e.textContent = t; e.classList.add('on'); tipT = s; }
function begin() { A.unlock(); clearFx(); fight.reset(); fight.god = false; fight.ease = 1; C.yaw = -1.1; C.pitch = .2; go.yaw = -1.1 + Math.PI; placeCam(.016, true); setState('play'); fxv.fade = 0; fxv.dead = 0; fxv.low = 0; hintN = 0; G.slowT = 0; banner('100 against you'); A.play('horn', { v: .6 }); setTimeout(() => A.play('cheer', { v: .5 }), 350); hints = [[1.5, isTouch ? 'Left thumb moves. Push it far to charge.' : 'WASD to move, hold Shift to charge through them'], [6.5, isTouch ? 'Tap the big button to swipe. Keep tapping to chain.' : 'Left click to swipe. Keep clicking to chain.'], [13, isTouch ? 'The hand grabs a man. Press again to throw him.' : 'Right click grabs a man. Again to throw him.'], [21, 'If they climb on, leap to shake them off']]; }
let hints = [];
function pause() { if (state === 'play') { setState('pause'); A.suspend(); } } function resume() { A.resume(); setState('play'); last = performance.now(); }
function title() { clearFx(); fight.reset(); go.yaw = 1.78; setState('title'); fxv.fade = 0; fxv.dead = 0; const b = store.get('best', null); $('#best').textContent = b ? (b.win ? `Best: all 100 in ${mmss(b.t)}` : `Best: ${b.n} of 100`) : ''; }
function watch() { A.unlock(); clearFx(); fight.reset(); fight.ease = .8; C.shot = 0; C.st = 0; C.cut = 1; fxv.fade = 0; fxv.dead = 0; setState('watch'); overT = 0; }
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; let overT = 0;
function finish() {
  const w = fight.winner === 'gorilla', n = fight.out, b = store.get('best', null), t = fight.over; if (!b || w && (!b.win || t < b.t) || !w && !b.win && n > b.n) store.set('best', { win: w, t, n }); $('#over h2').textContent = w ? 'The gorilla wins' : 'The men win'; $('#over p').textContent = w ? 'All one hundred are down. The argument is over.' : n > 84 ? `So close. Only ${100 - n} were still on their feet.` : n > 45 ? `You put ${n} of them down. ${100 - n} is still a lot of men.` : `${100 - n} men are still standing. Keep moving, and do not let them climb on.`;
  $('#stats').replaceChildren(...[[n, 'men put down'], [mmss(t), 'on the clock'], [fight.bestHit, 'most in one hit'], [fight.longest.toFixed(1) + ' m', 'longest throw']].map(([v, l]) => { const d = document.createElement('div'), q = document.createElement('b'), s = document.createElement('span'); q.textContent = v; s.textContent = l; d.append(q, s); return d; })); setState('over');
}
const SAY = ['', 'They stop hanging back', 'They go for your back', 'All of them, at once', 'Ten left'];
function events(e, a, b) {
  const play = state === 'play'; if (e === 'hurt') { fxv.hurt = Math.min(1, fxv.hurt + .05 + a * .07); } else if (e === 'kick') fxv.kick = Math.max(fxv.kick, a * .9); else if (e === 'win') { A.play('roar0', { v: .9 }); if (play) banner('Nobody left'); overT = 4.2; } else if (e === 'lose') { overT = 4.6; A.play('cheer', { v: 1 }); setTimeout(() => A.play('cheer', { v: .9 }), 1900); }
  if (!play) return; if (e === 'ko') { hud.n.classList.remove('hit'); void hud.n.offsetWidth; hud.n.classList.add('hit'); if (fight.out === 99) banner('One left'); } else if (e === 'phase' && SAY[a]) banner(SAY[a]); else if (e === 'tired') tip('Out of breath. Back off for a second.', 1.4); else if (e === 'norage') tip('Chest beat needs full rage', 1.2); else if (e === 'flew' && b > 5) tip(`No. ${a.look.num + 1} flew ${b.toFixed(1)} metres`, 2); else if (e === 'strike') banner('Strike'); else if (e === 'big') banner(`${a} at once`); else if (e === 'cling' && a >= 2 && hintN < 3) { hintN++; tip(isTouch ? 'Leap to shake them off' : 'Space to shake them off', 1.8); } else if (e === 'held' && a && !fight.threw) { tip(isTouch ? 'Press again to throw' : 'Right click again to throw', 1.8); fight.threw = 1; }
}
function hudStep(dt) {
  const n = fight.standing(); if (hud.last !== n) { hud.n.textContent = hud.last = n; } set(hud.hp, fight.hp / 100); set(hud.st, fight.st / 100); const q = fight.rageT > 0 ? fight.rageT / 9 : fight.rage / 100; set(hud.rg, q); $('#hp').classList.toggle('low', fight.hp < 28); $('#st').classList.toggle('out', fight.tired > 0); $('#rg').classList.toggle('full', fight.rage >= 100 || fight.rageT > 0); const R_ = $('#bR'); R_.style.setProperty('--p', q.toFixed(2)); R_.classList.toggle('full', fight.rage >= 100);
  const c = $('#cb'); c.classList.toggle('on', fight.combo >= 3); if (fight.combo >= 3) c.firstElementChild.textContent = fight.combo; if (fight.rage >= 100 && !fight.toldRage) { fight.toldRage = 1; tip(isTouch ? 'Rage is full. Beat your chest.' : 'Rage is full. Press Q to beat your chest.', 3); } if (tipT > 0 && (tipT -= dt) <= 0) $('#tip').classList.remove('on'); if (hints.length && fight.time > hints[0][0]) tip(hints.shift()[1], 4.2);
}
// ------------------------------------------------ loop
let last = 0, acc = 0, avg = 16, slowN = 0, fps = 0; const fwd = new V3();
export function tick(dt) {
  G.time += dt; W.wind.value += dt; let sd = dt; if (G.hitstop > 0) { G.hitstop -= dt; sd *= .06; } else if (G.slowT > 0) { G.slowT -= dt; sd *= .32; } G.dt = sd;
  if (state === 'play' || state === 'watch' || state === 'over') { if (state === 'play') readInput(dt); else if (state === 'watch') fight.bot(sd, inp); else inp.x = inp.z = 0; const n = sd > .024 ? 2 : 1; for (let i = 0; i < n; i++) fight.update(sd / n, inp); if (overT > 0 && (overT -= dt) <= 0) { if (state === 'watch') watch(); else if (state === 'play') finish(); } }
  else if (state === 'title') { go.exert = .25; go.update(dt); for (const m of fight.men) { m.an.t += dt * m.an.sp; } }
  if (state === 'play') placeCam(dt); else if (state === 'watch') filmCam(dt); else if (state === 'title' || state === 'load') titleCam(dt); else if (state === 'over') { const a = G.time * .08; C.pos.lerp(tv[2].set(go.pos.x + Math.sin(a) * 6, 2.2, go.pos.z + Math.cos(a) * 6), 1 - Math.exp(-1.2 * dt)); C.look.lerp(tv[3].set(go.pos.x, .9, go.pos.z), 1 - Math.exp(-2 * dt)); }
  G.shake = Math.max(0, G.shake - dt * 1.9); const s = G.shake * G.shake, t = G.time; cam.position.copy(C.pos); cam.position.x += s * .22 * Math.sin(t * 61); cam.position.y += s * .22 * Math.sin(t * 73 + 1); cam.lookAt(C.look.x + s * .16 * Math.sin(t * 67 + 2), C.look.y + s * .16 * Math.sin(t * 59), C.look.z); cam.rotateZ(s * .045 * Math.sin(t * 53)); if (Math.abs(cam.fov - C.fov) > .01) { cam.fov = C.fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); cam.getWorldDirection(fwd);
  for (const [k, v] of [['hurt', 1.7], ['flash', 5], ['kick', 3.6]]) fxv[k] = Math.max(0, fxv[k] - dt * v); fxv.fade = Math.min(1, fxv.fade + dt * 1.4); fxv.dead = damp(fxv.dead, fight.go.dead && state !== 'title' ? .75 : 0, 1.4, dt); fxv.rage = damp(fxv.rage, fight.rageT > 0 ? 1 : 0, 4, dt); fxv.low = damp(fxv.low, state === 'play' && fight.hp < 30 && !go.dead ? 1 - fight.hp / 30 : 0, 3, dt);
  drawMen(fight.men, cam.position, fwd); stepFx(state === 'title' ? dt : sd, G.time, cam.position, px); const u = post.mF.uniforms; for (const k in fxv) u[k].value = fxv[k]; u.time.value = G.time; if (state === 'play') hudStep(dt); else if (state === 'watch') { const n = fight.standing(); if (hud.last !== n) hud.n.textContent = hud.last = n; }
  const act = state === 'play' || state === 'watch', heat = act ? clamp(fight.men.reduce((a, m) => a + (m.token ? 1 : 0), 0) / 14) : 0; A.listen(C.pos, fwd); A.level('crowd', act ? .28 + .55 * heat : state === 'title' ? .10 : .05); A.level('drumA', act && !fight.winner ? .55 : 0, .8); A.level('drumB', act && !fight.winner ? clamp((heat - .35) * 1.1 + (fight.rageT > 0 ? .5 : 0) + (fight.standing() < 30 ? .25 : 0), 0, .7) : 0, .7); A.level('jungle', act ? .25 : .55);
}
function frame(now) {
  requestAnimationFrame(frame); if (state === 'pause' || document.hidden) { last = now; return; } const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, Math.max(.001, raw)); tick(dt); post.render(scene, cam);
  // hold the frame rate by trimming resolution before anything else
  avg = lerp(avg, raw * 1000, .05); if (++slowN > 90) { slowN = 0; if (avg > 24 && scale > .55) { scale = Math.max(.55, scale - .12); size(); } else if (avg < 14.5 && scale < 1 && !MOB) { scale = Math.min(1, scale + .06); size(); } }
}
// ------------------------------------------------ boot
const sndT = () => { for (const b of $$('.snd')) b.textContent = sound ? 'Sound on' : 'Sound off'; A.setSound(sound); };
$('#go').onclick = begin; $('#again').onclick = begin; $('#restart').onclick = () => { A.resume(); begin(); }; $('#resume').onclick = resume; $('#quit').onclick = () => { A.resume(); title(); }; $('#home').onclick = title; $('#watch').onclick = watch; $('#wBack').onclick = title; $('#wNext').onclick = () => C.st = 99; $('#bX').onclick = pause; for (const b of $$('.snd')) b.onclick = () => { sound = !sound; store.set('sound', sound); A.unlock(); sndT(); }; $('#sens').value = sens; $('#sens').oninput = e => { sens = +e.target.value; store.set('sens', sens); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'play') pause(); else A.suspend(); } else if (state !== 'pause') A.resume(); }); sndT();
(async () => {
  try {
    progress.fn = p => { $('#pc').textContent = Math.round(p * 100) + '%'; $('#load .bar i').style.transform = `scaleX(${p})`; }; size();
    await Promise.race([Promise.all([document.fonts.load('96px "Barlow Condensed"'), document.fonts.load('64px Anton')]), new Promise(r => setTimeout(r, 2500))]).catch(() => { });
    const [md, ma, gd, ad] = await Promise.all(['data/men.json', 'data/men_anim.json', 'data/gorilla.json', 'data/arena.json'].map(json)); go = new Gorilla(); const au = A.loadAudio(); await Promise.all([loadMen(scene, md, ma), go.load(scene, gd), loadWorld(scene, r, ad), au]); initFx(scene); fight = new Fight(go); fight.ev = events;
    title(); tick(.016); post.render(scene, cam); $('#load').classList.add('done'); Object.assign(window, { __g: { fight, go, tick, post, scene, cam, r, C, begin, watch, title, finish, G, setState, inp, fxv, size } }); last = performance.now(); if (!window.__hold) requestAnimationFrame(frame);
  } catch (e) { console.error(e); $('#load p').textContent = 'The arena could not load. Reload the page to try again.'; }
})();
