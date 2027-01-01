// The fight itself: what the gorilla's attacks do, how a hundred men think, and who is still standing.
import * as THREE from 'three';
import { G, R, TAU, rnd, pick, clamp, lerp, damp, dampAng, sstep, wrap } from './core.js';
import * as M from './men.js';
import { ACT, GS } from './gorilla.js';
import { dust, ring, throwClods, crack } from './fx.js';
import * as A from './audio.js';
const V3 = THREE.Vector3, tv = Array.from({ length: 8 }, () => new V3());
const HITS = { jab: .24, cross: .24, hook: .27, hay: .68, kick: .42, kick2: .50, jkick: .48 }, DMG = { jab: .9, cross: 1.1, hook: 1.1, hay: 1.8, kick: 1.5, kick2: 1.8, jkick: 2.6 };
const COST = { swipe: 5, slam: 13, pound: 28, grab: 5, leap: 11, shake: 7, throw: 3 };
const CLING = [['Chest', .17, .16, -.02], ['Chest', -.17, .16, -.02], ['Spine2', .22, .15, .0], ['Spine2', -.22, .15, .0], ['Spine1', 0, .18, 0], ['ArmL', .06, .02, -.08], ['ArmR', -.06, .02, -.08]];
export class Fight {
  constructor(go) {
    this.go = go; this.men = []; for (let i = 0; i < M.N; i++) this.men.push({ i, pos: new V3(), vel: new V3(), yaw: 0, an: { clip: 'stance', t: rnd(2), prev: 'stance', pt: 0, bl: 0, fade: .1, sp: 1, done: false }, rag: 0, twist: 0, lean: 0, dirt: 0, look: null });
    go.onHit = (n, k) => this.land(n, k); go.onStep = (i, run) => this.step(i, run); go.onBeat = n => { A.any('beat', 3, { v: .9, j: .05 }); G.shake = Math.max(G.shake, .10); }; this.ev = () => { }; this.reset();
  }
  reset() {
    const g = this.go; g.pos.set(0, 0, 0); g.y = 0; g.act = null; g.dead = false; g.holding = false; g.hold = 0; g.speed = 0; g.exert = .2; g.cur.set(g.tgt); g.vel.fill(0);
    Object.assign(this, { hp: 100, st: 100, rage: 0, rageT: 0, out: 0, time: 0, combo: 0, comboT: 0, bestCombo: 0, bestHit: 0, longest: 0, over: 0, lastHurt: 9, moveV: new V3(), dir: new V3(), held: null, heldT: 0, nextSw: 0, chain: 0, chainT: 0, cd: 0, buf: null, lunge: 0, air: 0, tDir: 0, tCling: 7, phase: 0, bigT: -99, clingers: [], charge: 0, lastRoar: -9, hitNow: 0, tired: 0, thrown: null, leapV: new V3(), winner: null, kills: 0, calm: 1.2 });
    for (const m of this.men) {
      m.look = M.look(m.i); M.applyLook(m.i, m.look); const a = m.i / 100 * TAU * 3 + rnd(-.12, .12), r = 10.5 + (m.i % 3) * 2.3 + rnd(-.8, .8); m.pos.set(Math.sin(a) * r, 0, Math.cos(a) * r); m.vel.set(0, 0, 0); m.yaw = a + Math.PI; m.rag = 0; m.R = null; m.dirt = rnd(0, .25); m.twist = m.lean = 0;
      Object.assign(m, { s: 'ring', hp: rnd(1.45, 2.7) + m.look.mus * .18 + m.look.fat * .15, br: clamp(rnd(.25, 1) + m.look.mus * .1, .15, 1), nerve: 1, t: rnd(2), ang: a, rr: rnd(4.2, 9.5), side: rnd() < .5 ? -1 : 1, out: false, down: 0, slot: -1, hit: false, token: false, react: rnd(.1, .5), flew: 0, from: new V3(), bowl: 0, hidden: false, spd: rnd(.9, 1.12) });
      M.play(m, pick(['stance', 'stance2', 'nerv']), { fade: 0, t: rnd(2) });
    }
  }
  alive(m) { return !m.out && m.s !== 'rag' && m.s !== 'held' && m.s !== 'cling'; }
  standing() { return 100 - this.out; }
  // ------------------------------------------------ gorilla
  face(range = 4.4, want = null) { // soft lock: best man near the wanted direction
    const g = this.go, y = want ?? g.yaw; let best = null, bs = 1e9; for (const m of this.men) { if (!this.alive(m)) continue; const dx = m.pos.x - g.pos.x, dz = m.pos.z - g.pos.z, d = Math.hypot(dx, dz); if (d > range) continue; const a = Math.abs(wrap(Math.atan2(dx, dz) - y)), s = d + a * (want !== null ? 2.6 : 1.5); if (s < bs) { bs = s; best = m; } } return best;
  }
  pay(c) { if (this.rageT > 0) return true; if (this.st < 1) return false; this.st -= c; if (this.st <= 0) { this.st = 0; this.tired = 1.5; } return true; }
  attack(name, want) {
    const g = this.go; if (g.dead) return; if (this.held && name !== 'throw') name = 'throw';
    if (g.act) { const a = g.act, rem = a.a.len - a.t, open = a.fired >= a.a.hit.length && a.t > a.a.hit[a.a.hit.length - 1] + (a.name.startsWith('swipe') ? .07 : .16); if (!open) { if (rem < .6 || a.name.startsWith('swipe')) this.buf = { name, want, t: .32 }; return; } }
    if (name === 'leap' && this.clingers.length) name = 'shake'; if (name === 'roar') { if (this.rage < 100) { this.ev('norage'); return; } } else if (!this.pay(COST[name] ?? 5)) { this.ev('tired'); A.play('breath', { v: .5, gap: 1.5 }); return; }
    const sp = this.rageT > 0 ? 1.14 : this.tired > 0 ? .78 : 1, t = name === 'throw' ? this.face(16, want ?? g.yaw) : this.face(name === 'pound' ? 3.5 : 4.6, want); if (t) { this.aim = Math.atan2(t.pos.x - g.pos.x, t.pos.z - g.pos.z); } else this.aim = want ?? g.yaw; this.tg = t; this.lunge = 0;
    let act = name; if (name === 'swipe') { this.chain = this.chainT > 0 ? this.chain + 1 : 0; if (this.chain % 4 === 3) act = 'slam'; else act = (this.nextSw++ % 2) ? 'swipeL' : 'swipeR'; this.chainT = .95; }
    const a = ACT[act], ht = a.hit[0] / sp; if (act !== 'throw' && act !== 'roar' && act !== 'shake' && act !== 'leap') { const d = t ? Math.hypot(t.pos.x - g.pos.x, t.pos.z - g.pos.z) : 2.4; this.lunge = clamp((d - 1.45) / ht, act === 'pound' ? 0 : 1.2, act === 'pound' ? 3.5 : 10); this.lungeT = ht; }
    if (act === 'leap') { const w = want ?? g.yaw; this.aim = w; this.leapV.set(Math.sin(w), 0, Math.cos(w)).multiplyScalar(10.5); this.air = .56 - .12; A.play('grunt' + Math.floor(rnd(4)), { v: .8 }); } if (act === 'pound') this.air = -1;
    if (act === 'roar') { A.play('roar0', { v: 1.3, j: .03 }); this.ev('roar'); } else if (act === 'slam' || act === 'pound') A.play('roar1', { v: act === 'pound' ? .95 : .6, r: 1.1, gap: .6 }); else if (act.startsWith('swipe')) { A.any('whoosh', 3, { v: .6 }); if (rnd() < .45) A.any('grunt', 4, { v: .6, gap: .35 }); } else if (act === 'throw') A.play('roar1', { v: .7, r: 1.2 }); else if (act === 'shake') A.play('roar1', { v: .7, r: 1.3 });
    g.play(act, sp); g.exert = Math.min(1, g.exert + .12); this.buf = null;
  }
  land(name, k) {
    const g = this.go, pw = this.rageT > 0 ? 1.35 : 1, fx = Math.sin(g.yaw), fz = Math.cos(g.yaw); let n = 0;
    const each = (cx, cz, rad, fn) => { for (const m of this.men) { if (m.out && m.s !== 'rag' || m.s === 'held') continue; if (m.s === 'cling') continue; const px = m.s === 'rag' ? m.R.p[0] : m.pos.x, pz = m.s === 'rag' ? m.R.p[2] : m.pos.z, dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz); if (d < rad) { if (m.s === 'rag') { if (d < rad * .8) { M.kickRag(m, tv[0].set(dx / (d + .3) * 2.5, 3.2 * (1 - d / rad), dz / (d + .3) * 2.5)); m.R.on = true; } } else if (fn(m, dx, dz, d) !== false) n++; } } };
    if (name === 'swipeR' || name === 'swipeL') {
      const s = name === 'swipeR' ? 1 : -1; each(g.pos.x, g.pos.z, 2.75, (m, dx, dz, d) => { const a = wrap(Math.atan2(dx, dz) - g.yaw); if (Math.abs(a) > 1.45 && d > .9) return false; const sx = fz * s, sz = -fx * s, f = rnd(6.5, 9.5) * pw * lerp(1, .8, d / 3); this.hurt(m, tv[0].set((sx * .85 + fx * .65) * f, rnd(2.2, 4.2), (sz * .85 + fz * .65) * f), rnd(.45, .85) * pw, 'swipe'); });
      if (n) { this.impact(Math.min(3, n), .05 + .015 * Math.min(n, 4)); if (this.clingers.length && rnd() < .5) this.drop(1, 5); }
    } else if (name === 'slam' || name === 'pound') {
      const big = name === 'pound', cx = g.pos.x + fx * 1.15, cz = g.pos.z + fz * 1.15, rad = (big ? 4.9 : 2.5) * (this.rageT > 0 ? 1.15 : 1); each(cx, cz, rad, (m, dx, dz, d) => { const q = 1 - d / rad, f = (big ? 4.5 + 7 * q : 4 + 5 * q) * pw; d += .01; this.hurt(m, tv[0].set(dx / d * f, (big ? 3.2 + 4 * q : 3 + 2.6 * q) * rnd(.8, 1.2), dz / d * f), (big ? .35 + .8 * q : .95) * pw, name); });
      this.drop(9, big ? 8 : 6); A.play(big ? 'pound' : 'slam', { v: big ? 1.25 : .95 }); G.shake = Math.max(G.shake, big ? 1 : .6); this.ev('kick', big ? 1 : .55); ring(cx, cz, big ? 4.6 : 2.2, big ? 44 : 22, big ? 1.25 : .9); dust(cx, .2, cz, big ? 22 : 10, { s: .7, v: 1.6, up: 2.2, l: 1.7, a: .6, spread: .6 }); throwClods(cx, cz, big ? 54 : 24, big ? 5.4 : 3.8); crack(cx, cz, big ? 2.5 : 1.35); this.scare(cx, cz, big ? 10 : 5, big ? .28 : .12); if (n) this.impact(n, big ? .10 : .07); navigator.vibrate?.(big ? 90 : 45);
    } else if (name === 'leap') {
      each(g.pos.x + fx * .5, g.pos.z + fz * .5, 2.3, (m, dx, dz, d) => { d += .05; const f = 7.5 * pw; this.hurt(m, tv[0].set((dx / d + fx * .5) * f, rnd(2.5, 4.5), (dz / d + fz * .5) * f), .45 * pw, 'leap'); }); A.play('slam', { v: .7, r: 1.15 }); G.shake = Math.max(G.shake, .45); ring(g.pos.x, g.pos.z, 2, 18, .8); throwClods(g.pos.x, g.pos.z, 14, 3); if (n) this.impact(n, .06);
    } else if (name === 'grab') {
      const t = this.face(3.0); const a = t ? wrap(Math.atan2(t.pos.x - g.pos.x, t.pos.z - g.pos.z) - g.yaw) : 9; if (t && Math.abs(a) < 1.4) { this.held = t; this.heldT = 0; this.free(t); M.startRag(t, tv[0].set(0, 0, 0)); t.s = 'held'; t.pinT = 0; g.holding = true; A.play('grab', { v: .9 }); A.any('sc', 3, { v: .7, x: t.pos.x, z: t.pos.z }); this.ev('held', true); }
    } else if (name === 'throw') {
      const m = this.held; g.holding = false; this.held = null; this.ev('held', false); if (m) {
        let w = g.yaw; const t = this.face(18, this.aim); if (t) w = Math.atan2(t.pos.x - g.pos.x, t.pos.z - g.pos.z); const v = tv[1].set(Math.sin(w) * 16 * pw, 3.4, Math.cos(w) * 16 * pw), r = m.R; r.pin = null; r.on = true; r.t = 0; for (let i = 0; i < M.NP; i++) { const j = rnd(.9, 1.1); r.o[i * 3] = r.p[i * 3] - v.x / 90 * j; r.o[i * 3 + 1] = r.p[i * 3 + 1] - v.y / 90 * j; r.o[i * 3 + 2] = r.p[i * 3 + 2] - v.z / 90 * j; }
        m.s = 'rag'; m.flew = 1; m.from.set(g.pos.x, 0, g.pos.z); m.bowl = 0; m.down = rnd(2, 4); m.hp -= 2.2; m.thrown = true; if (m.hp <= 0) this.ko(m, 'throw'); A.any('whoosh', 3, { v: .9 }); A.any('sc', 3, { v: .9, x: m.pos.x, z: m.pos.z }); G.shake = Math.max(G.shake, .25); }
    } else if (name === 'roar') {
      this.rage = 0; this.rageT = 9; this.hp = Math.min(100, this.hp + 14); this.st = 100; this.tired = 0; this.lastRoar = this.time; G.shake = Math.max(G.shake, .55); this.scare(g.pos.x, g.pos.z, 17, .85); this.drop(9, 7); this.ev('kick', .7); ring(g.pos.x, g.pos.z, 3.2, 26, .7); for (const m of this.men) if (this.alive(m)) { const dx = m.pos.x - g.pos.x, dz = m.pos.z - g.pos.z, d = Math.hypot(dx, dz); if (d < 4) { m.vel.x += dx / d * 5; m.vel.z += dz / d * 5; } }
    } else if (name === 'shake') { this.drop(9, 6.5); if (k === 0) each(g.pos.x, g.pos.z, 1.9, (m, dx, dz, d) => { d += .05; this.hurt(m, tv[0].set(dx / d * 5, 2.5, dz / d * 5), .3, 'shake'); }); G.shake = Math.max(G.shake, .25); }
    if (n > this.bestHit) this.bestHit = n; if (n >= 9 && this.time - (this.bigT ?? -99) > 9) { this.bigT = this.time; G.slowT = .55; this.ev('big', n); }
  }
  impact(n, stop) { G.hitstop = Math.max(G.hitstop, stop); G.shake = Math.max(G.shake, .2 + n * .06); navigator.vibrate?.(18 + n * 6); }
  free(m) { m.token = false; if (m.slot >= 0) { m.slot = -1; const i = this.clingers.indexOf(m); if (i >= 0) this.clingers.splice(i, 1); } }
  drop(n, v) { const g = this.go; while (n-- > 0 && this.clingers.length) { const m = this.clingers[0]; this.free(m); const a = rnd(TAU); m.R.pin = null; M.kickRag(m, tv[2].set(Math.sin(a) * v, rnd(2, 4.5), Math.cos(a) * v)); m.s = 'rag'; m.flew = 1; m.bowl = 0; m.from.copy(m.pos); m.down = rnd(1.2, 2.6); m.hp -= .6; A.any('pn', 8, { v: .7, x: m.pos.x, z: m.pos.z }); if (m.hp <= 0) this.ko(m, 'shake'); } }
  hurt(m, v, dmg, src) {
    this.free(m); const was = m.hp; m.hp -= dmg; v.x += m.vel.x * .3; v.z += m.vel.z * .3; M.startRag(m, v, src === 'swipe' ? rnd(-.15, .45) : rnd(-.3, .3)); m.s = 'rag'; m.down = rnd(1.1, 2.8); m.flew = 1; m.bowl = 0; m.from.copy(m.pos); m.thrown = false; m.dirt = Math.min(1, m.dirt + .15);
    A.any('hit', 5, { v: .95, x: m.pos.x, z: m.pos.z, gap: .025 }); if (rnd() < .8) A.any('pn', 8, { v: .75, x: m.pos.x, z: m.pos.z, gap: .05 }); dust(m.pos.x, 1, m.pos.z, 3, { s: .22, v: 2, up: .6, l: .5, a: .4, c: [.5, .40, .30] }); this.rage = Math.min(100, this.rage + (this.rageT > 0 ? 0 : .7)); this.scare(m.pos.x, m.pos.z, 4.5, .05); if (m.hp <= 0) this.ko(m, src);
  }
  ko(m, src) {
    if (m.out) return; m.out = true; this.out++; this.combo++; this.comboT = 2.8; if (this.combo > this.bestCombo) this.bestCombo = this.combo; this.rage = Math.min(100, this.rage + (this.rageT > 0 ? 0 : 2.6)); this.scare(m.pos.x, m.pos.z, 6, .07); this.ev('ko', m, src);
    if (this.out === 100 && !this.winner) { this.winner = 'gorilla'; this.over = this.time; G.slowT = 2.2; this.ev('win'); }
  }
  scare(x, z, rad, k) { for (const m of this.men) { if (!this.alive(m)) continue; const d = Math.hypot(m.pos.x - x, m.pos.z - z); if (d < rad) m.nerve -= k * (1.25 - m.br * .75) * (1 - d / rad * .5); } }
  damage(d, x, z, k = 1) {
    const g = this.go; if (g.dead || this.winner || this.god) return; d *= .44; if (this.rageT > 0) d *= .5; if (g.act?.name === 'roar' || g.act?.name === 'leap') d *= .3; this.hp -= d; this.lastHurt = 0; this.ev('hurt', d); g.punch(x, z, k); if (rnd() < .25) A.any('pain', 3, { v: .6, gap: 1.1 });
    if (this.hp <= 0) { this.hp = 0; this.winner = 'men'; this.over = this.time; g.dead = true; if (this.held) { const m = this.held; m.R.pin = null; m.s = 'rag'; m.down = 2; this.held = null; g.holding = false; } g.play('die'); A.play('roar0', { v: 1, r: .72 }); G.slowT = 1.6; for (const c of [...this.clingers]) this.drop(1, 2); this.ev('lose'); }
  }
  step(i, run) { const g = this.go, w = g.world(['HandL', 'HandR', 'FootL', 'FootR'][i], tv[3]); A.any('step', 3, { v: run ? .75 : .32 }); if (run) { dust(w.x, .1, w.z, 3, { s: .28, v: .9, up: .7, l: .8, a: .42 }); throwClods(w.x, w.z, 3, 2.2); G.shake = Math.max(G.shake, .07); } else dust(w.x, .05, w.z, 1, { s: .16, v: .3, up: .2, l: .6, a: .25 }); }
  control(dt, inp) {
    const g = this.go; for (const k of ['chainT', 'comboT', 'rageT', 'tired', 'cd']) this[k] = Math.max(0, this[k] - dt); if (this.comboT <= 0) this.combo = 0; if (this.buf) { this.buf.t -= dt; if (this.buf.t <= 0) this.buf = null; }
    const mag = Math.hypot(inp.x, inp.z), want = mag > .2 ? Math.atan2(inp.x, inp.z) : null; for (const a of ['swipe', 'pound', 'grab', 'leap', 'roar']) if (inp[a]) { inp[a] = false; this.attack(a, want); } if (this.buf && !g.dead) { const b = this.buf; this.attack(b.name, want ?? b.want); }
    const ac = g.act, slow = 1 - .10 * this.clingers.length; let max = mag > .2 ? lerp(1.6, 5.3, clamp((mag - .2) / .7)) : 0; const ch = inp.run && mag > .5 && !this.held && !ac && this.tired <= 0 && this.st > 2; if (ch) { max = 8.9; if (this.rageT <= 0) this.st = Math.max(0, this.st - 9 * dt); if (this.st <= 1) this.tired = 1.8; } this.charge = damp(this.charge, ch ? 1 : 0, 5, dt); if (this.held) max = Math.min(max, 2.9); if (this.tired > 0) max = Math.min(max, 3.1); max *= slow;
    if (g.dead) { max = 0; } const v = this.moveV;
    if (ac && !g.dead) {
      const t = ac.t / ac.sp, nm = ac.name; if (nm !== 'leap' || t < .12) g.yaw = dampAng(g.yaw, this.aim, nm.startsWith('swipe') ? 26 : 17, dt);
      if (nm === 'leap') { const q = clamp((ac.t - .12) / .44); if (q > 0 && q < 1) { v.copy(this.leapV); g.y = Math.sin(q * Math.PI) * 1.05; } else { g.y = damp(g.y, 0, 30, dt); v.multiplyScalar(Math.exp(-14 * dt)); } }
      else if (nm === 'pound') { const q = clamp((ac.t - .20) / .46); g.y = q > 0 && q < 1 ? Math.sin(Math.min(1, q * 1.02) * Math.PI) * .85 : 0; const l = q > 0 && q < 1 ? this.lunge : 0; v.set(Math.sin(g.yaw) * l, 0, Math.cos(g.yaw) * l); }
      else if (this.lunge && t < this.lungeT) v.set(Math.sin(g.yaw) * this.lunge, 0, Math.cos(g.yaw) * this.lunge); else { const k = nm.startsWith('swipe') && want !== null ? 2.2 : 0; v.x = damp(v.x, inp.x * k, 12, dt); v.z = damp(v.z, inp.z * k, 12, dt); }
    } else {
      g.y = damp(g.y, 0, 20, dt); if (want !== null && !g.dead) { const turn = lerp(11, 5.5, clamp(g.speed / 9)), b = g.yaw; g.yaw = dampAng(g.yaw, want, turn, dt); g.lean = damp(g.lean, clamp(-wrap(g.yaw - b) / dt * .05 * clamp(g.speed / 6), -.22, .22), 8, dt); } else g.lean = damp(g.lean, 0, 8, dt);
      const al = want !== null ? Math.max(.25, Math.cos(wrap(want - g.yaw))) : 0, tx = Math.sin(g.yaw) * max * al, tz = Math.cos(g.yaw) * max * al, k = want === null ? 9 : 5.5; v.x = damp(v.x, tx, k, dt); v.z = damp(v.z, tz, k, dt);
    }
    g.pos.x += v.x * dt; g.pos.z += v.z * dt; const r = Math.hypot(g.pos.x, g.pos.z), W = R - 1.35; if (r > W) { g.pos.x *= W / r; g.pos.z *= W / r; } g.speed = ac ? damp(g.speed, 0, 10, dt) : Math.hypot(v.x, v.z); g.exert = damp(g.exert, clamp(.18 + (100 - this.st) / 130 + (this.rageT > 0 ? .3 : 0)), .8, dt);
    // look toward the nearest threat
    const t = this.face(9); const ly = t && !ac ? clamp(wrap(Math.atan2(t.pos.x - g.pos.x, t.pos.z - g.pos.z) - g.yaw), -.8, .8) * .7 : 0; g.look.y = damp(g.look.y, ly, 6, dt); if (this.rageT > 0) g.jawAdd = Math.max(g.jawAdd, .35);
    // stamina and health
    this.lastHurt += dt; if (!g.dead) { if (!ch && !(ac && ac.name !== 'roar')) this.st = Math.min(100, this.st + (this.tired > 0 ? 24 : 21) * dt); if (this.lastHurt > 3.2) this.hp = Math.min(100, this.hp + 2.1 * dt); }
    // bowling men over at a charge
    if (g.speed > 6.2 && !ac && !g.dead) { let n = 0; const fx = Math.sin(g.yaw), fz = Math.cos(g.yaw); for (const m of this.men) { if (!this.alive(m)) continue; const dx = m.pos.x - g.pos.x, dz = m.pos.z - g.pos.z, f = dx * fx + dz * fz, s = dx * fz - dz * fx; if (f > -.3 && f < 1.75 && Math.abs(s) < .92) { const k = g.speed; this.hurt(m, tv[0].set(fx * k * 1.05 + fz * s * 4, rnd(2.4, 4.4), fz * k * 1.05 - fx * s * 4), rnd(.25, .5), 'charge'); n++; v.multiplyScalar(.93); } } if (n) { this.impact(n, .03); this.go.punch(-fx, -fz, .25); if (n > this.bestHit) this.bestHit = n; } }
    if (this.held) { this.heldT += dt; if (this.heldT > 5.5 && !g.act) this.attack('throw', g.yaw); }
  }
  // ------------------------------------------------ the men
  director(dt) {
    const g = this.go, n = this.standing(), pr = 1 - n / 100; this.tDir -= dt; this.tCling -= dt; if (this.calm > 0) { this.calm -= dt; return; }
    const ph = n > 75 ? 0 : n > 50 ? 1 : n > 25 ? 2 : n > 10 ? 3 : 4; if (ph !== this.phase) { this.phase = ph; this.ev('phase', ph); if (ph < 4) { for (const m of this.men) if (this.alive(m)) m.nerve = Math.min(1, m.nerve + .5); A.play('horn', { v: .5 }); A.any('yl', 6, { v: 1 }); } }
    if (this.tDir <= 0) {
      this.tDir = .11; const cap = Math.min([8, 11, 14, 22, 12][ph], n), c = this.men.filter(m => m.token).length; if (c < cap) { let b = null, bs = 1e9; for (const m of this.men) { if (m.s !== 'ring' || m.t > 0 || m.nerve < .35 || m.token) continue; const d = Math.hypot(m.pos.x - g.pos.x, m.pos.z - g.pos.z) + rnd(4) - m.br * 2; if (d < bs) { bs = d; b = m; } } if (b) { b.token = true; b.s = 'rush'; b.t = 5; b.kind = rnd() < .13 && ph > 0 ? 'jump' : 'hit'; if (rnd() < .22) A.any('yl', 6, { v: .55, x: b.pos.x, z: b.pos.z, gap: .3 }); } }
    }
    if (this.tCling <= 0 && !g.dead) { const mx = [1, 3, 5, 6, 3][ph]; this.tCling = [6, 3.4, 2.1, 1.6, 2.5][ph] * rnd(.7, 1.3); if (this.clingers.length < mx && g.y < .1) { const back = this.men.filter(m => (m.s === 'ring' || m.s === 'rush') && m.nerve > .3 && Math.abs(wrap(Math.atan2(m.pos.x - g.pos.x, m.pos.z - g.pos.z) - g.yaw)) > 1.3 && Math.hypot(m.pos.x - g.pos.x, m.pos.z - g.pos.z) < 8).sort((a, b) => a.pos.distanceToSquared(g.pos) - b.pos.distanceToSquared(g.pos)).slice(0, ph > 1 ? 2 : 1); for (const m of back) { m.s = 'rush'; m.kind = 'cling'; m.token = true; m.t = 4; } } }
  }
  men_(dt) {
    const g = this.go, L = this.men, n = L.length, gp = g.pos, dead = g.dead;
    for (let i = 0; i < n; i++) { const a = L[i]; if (!this.alive(a)) continue; for (let j = i + 1; j < n; j++) { const b = L[j]; if (!this.alive(b)) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d2 = dx * dx + dz * dz; if (d2 < .52 && d2 > 1e-6) { const d = Math.sqrt(d2), p = (.72 - d) * .5 * Math.min(1, dt * 9) / d; a.pos.x -= dx * p; a.pos.z -= dz * p; b.pos.x += dx * p; b.pos.z += dz * p; } } }
    for (const m of L) {
      M.stepAnim(m, dt); if (m.s === 'rag' || m.s === 'held' || m.s === 'cling') { this.rag(m, dt); continue; } if (m.out) continue;
      const dx = gp.x - m.pos.x, dz = gp.z - m.pos.z, d = Math.hypot(dx, dz) || .01, at = Math.atan2(dx, dz); let tx = 0, tz = 0, sp = 0, faceTo = at, turn = 9; m.t -= dt; m.nerve = Math.min(1, m.nerve + dt * .055 * (.5 + m.br)); if (m.rag > 0) m.rag = Math.max(0, m.rag - dt * 3.2);
      if (m.nerve < .12 && (m.s === 'ring' || m.s === 'rush') && !dead) { this.free(m); m.s = 'fear'; m.t = rnd(2.2, 4.5); if (rnd() < .3) A.any('sc', 3, { v: .6, x: m.pos.x, z: m.pos.z, gap: .4 }); }
      if (dead && m.s !== 'up' && m.s !== 'cheer') { this.free(m); if (rnd() < dt * 2.5) { m.s = 'cheer'; M.play(m, pick(['cheer', 'cheer2', 'taunt']), { t: rnd(1), sp: rnd(.9, 1.15) }); } else if (d < 3) { tx = -dx / d; tz = -dz / d; sp = 1; } }
      switch (m.s) {
        case 'ring': {
          const rr = m.rr + (1 - m.nerve) * 4; const e = d - rr, s = m.side * (.35 + .25 * m.br); tx = dx / d * clamp(e * .8, -1, 1) + dz / d * s; tz = dz / d * clamp(e * .8, -1, 1) - dx / d * s; sp = Math.abs(e) > 2.5 ? 4.6 : Math.abs(e) > .9 ? 2.2 : 1.05 * (m.i % 3 ? 1 : .15); if (rnd() < dt * .14) { m.side *= -1; m.rr = clamp(m.rr + rnd(-2, 2), 3.9, 10); } if (d < 3.4 && g.speed > 4) sp = 5.5; break; }
        case 'rush': {
          tx = dx / d; tz = dz / d; sp = lerp(4.4, 6.2, m.br); if (m.t < 0) { m.s = 'ring'; this.free(m); m.t = rnd(1); break; } if (g.y > .4) sp = 1;
          if (m.kind === 'cling') { if (d < 1.75 && g.y < .2) { this.cling(m); continue; } } else if (m.kind === 'jump') { if (d < 3.3 && d > 2) { this.strike(m, 'jkick', at); } else if (d <= 2) m.kind = 'hit'; } else if (d < 1.72) this.strike(m, pick(['jab', 'cross', 'hook', 'hay', 'hay', 'kick', 'kick2']), at); break; }
        case 'strike': {
          const c = m.an.clip; turn = 7; if (c === 'jkick' && m.an.t > .25 && m.an.t < .62) { m.pos.x += Math.sin(m.yaw) * 4.6 * dt; m.pos.z += Math.cos(m.yaw) * 4.6 * dt; turn = 0; } if (!m.hit && m.an.t >= HITS[c]) { m.hit = true; if (d < (c === 'jkick' ? 2.3 : 2.05) && g.y < .6 && !dead) { this.damage(DMG[c] * rnd(.7, 1.2) * (.8 + .4 * m.br) * (this.ease || 1), dx / d, dz / d, c === 'jkick' || c === 'hay' ? .9 : .45); A.any('punch', 3, { v: .55, x: m.pos.x, z: m.pos.z, gap: .03 }); dust(m.pos.x + dx * .55, 1.1, m.pos.z + dz * .55, 1, { s: .14, v: .8, up: .3, l: .35, a: .35 }); } }
          if (m.an.done) { if (rnd() < .42 && d < 2.1 && m.nerve > .4) this.strike(m, pick(['jab', 'cross', 'hook']), at); else { m.s = 'back'; m.t = rnd(.5, 1.1); } } break; }
        case 'back': tx = -dx / d; tz = -dz / d; sp = 3.2; if (m.t < 0 || d > 6) { m.s = 'ring'; this.free(m); m.t = rnd(.4, 2.2) * (1.4 - .5 * m.br); } break;
        case 'fear': { const r = Math.hypot(m.pos.x, m.pos.z); if (r > R - 1.4 && d > 5) { if (m.an.clip !== 'cower') M.play(m, 'cower', { fade: .3, t: rnd(1) }); sp = 0; m.cow = true; } else { const q = m.pos.x * .05 - dx / d, w = m.pos.z * .05 - dz / d, l = Math.hypot(q, w); tx = q / l; tz = w / l; sp = 6.4; faceTo = Math.atan2(tx, tz); m.cow = false; } if (m.t < 0 && m.nerve > .30 && (d > 4 || m.cow)) { m.s = 'ring'; m.nerve = Math.max(m.nerve, .5); m.t = rnd(1, 3); m.cow = false; } break; }
        case 'up': if (m.an.done || m.an.t > M.dur(m.an.clip) - .5) { m.s = 'ring'; m.t = rnd(.5, 2); m.nerve = Math.max(.2, m.nerve); } break;
        case 'cheer': break;
      }
      // locomotion
      const still = m.s === 'strike' || m.s === 'up' || m.s === 'cheer' || m.cow && m.s === 'fear'; if (still) { m.vel.x = damp(m.vel.x, 0, 10, dt); m.vel.z = damp(m.vel.z, 0, 10, dt); } else { const k = Math.hypot(tx, tz) || 1; sp *= m.spd; m.vel.x = damp(m.vel.x, tx / k * sp, 6, dt); m.vel.z = damp(m.vel.z, tz / k * sp, 6, dt); }
      m.pos.x += m.vel.x * dt; m.pos.z += m.vel.z * dt; const r = Math.hypot(m.pos.x, m.pos.z), W = R - .5; if (r > W) { m.pos.x *= W / r; m.pos.z *= W / r; } if (d < 1.12 && m.s !== 'up' && g.y < .5) { const p = (1.12 - d) * Math.min(1, dt * 14); m.pos.x -= dx / d * p; m.pos.z -= dz / d * p; }
      const v = Math.hypot(m.vel.x, m.vel.z), mv = Math.atan2(m.vel.x, m.vel.z);
      if (!still) { let fc = faceTo; if (v > 1.5) { const q = wrap(mv - at); fc = Math.abs(q) > 2.1 && v < 3.6 ? at : mv; } if (turn) m.yaw = dampAng(m.yaw, fc, turn, dt); const back = v > .5 && Math.cos(mv - m.yaw) < -.2; let c, rate = 1; if (v < .42) { c = m.nerve < .45 ? 'nerv' : m.i % 2 ? 'stance' : 'stance2'; } else if (v < 2.1) { c = 'walk'; rate = v / 1.2; } else if (v < 4.3) { c = 'run'; rate = v / 2.9; } else { c = m.s === 'fear' && m.i % 2 ? 'flee' : 'sprint'; rate = c === 'flee' ? v / 7 : v / 4.3; } M.play(m, c, { fade: .22, sp: (back ? -1 : 1) * rate, t: m.an.clip === c ? m.an.t : rnd(.5) }); m.twist = damp(m.twist, v > .42 && m.s !== 'fear' ? clamp(wrap(at - m.yaw), -1.0, 1.0) * .8 : 0, 7, dt); m.lean = damp(m.lean, v > 4 ? .12 : 0, 5, dt); }
      else { if (turn && m.s === 'strike') m.yaw = dampAng(m.yaw, at, turn, dt); m.twist = damp(m.twist, 0, 10, dt); m.lean = damp(m.lean, 0, 8, dt); }
      if (v > 4.5 && rnd() < dt * 2.2) dust(m.pos.x, .05, m.pos.z, 1, { s: .15, v: .3, up: .3, l: .7, a: .3 });
    }
  }
  strike(m, c, at) { m.s = 'strike'; m.hit = false; M.play(m, c, { fade: .1, force: true, sp: rnd(1.0, 1.2), t: c === 'hay' ? .12 : 0 }); }
  cling(m) { const used = new Set(this.clingers.map(c => c.slot)); let s = -1; for (let i = 0; i < CLING.length; i++) if (!used.has(i)) { s = i; break; } if (s < 0) { m.s = 'back'; m.t = 1; return; } M.startRag(m, tv[0].set(m.vel.x * .4, 2, m.vel.z * .4)); m.s = 'cling'; m.slot = s; m.token = true; m.t = 0; m.R.pin = [{ i: 5 }, { i: 8 }, { i: 1 }]; this.clingers.push(m); A.any('yl', 6, { v: .6, x: m.pos.x, z: m.pos.z }); this.ev('cling', this.clingers.length); this.go.punch(rnd(-1, 1), rnd(-1, 1), .4); }
  rag(m, dt) {
    const g = this.go, r = m.R; m.twist = m.lean = 0; m.rag = 1;
    if (m.s === 'cling' && (m.t += dt) > 11) { this.free(m); r.pin = null; m.s = 'rag'; m.down = 1.5; m.flew = 0; }
    if (m.s === 'cling') { const [b, x, y, z] = CLING[m.slot]; const k = Math.min(1, m.t * 5), P = r.pin, set = (q, ox, oy, oz) => { const w = g.world(b, tv[4], x + ox, y + oy, z + oz), a = q.i * 3, nx = lerp(r.p[a], w.x, k), ny = lerp(r.p[a + 1], w.y, k), nz = lerp(r.p[a + 2], w.z, k); q.vx = q.vy = q.vz = 0; q.x = nx; q.y = ny; q.z = nz; }; set(P[0], .11, .04, .08); set(P[1], -.11, .04, .08); set(P[2], Math.sin(m.t * 7 + m.i) * .03, .17, -.16); this.damage(1.15 * dt * (this.ease || 1), 0, 0, 0); if (rnd() < dt * 1.6) { this.damage(.9 * (this.ease || 1), rnd(-1, 1), rnd(-1, 1), .35); A.any('punch', 3, { v: .4 }); } this.hold_ = 1; }
    if (m.s === 'held') { m.pinT += dt; const k = Math.min(1, m.pinT * 4.5), a = g.world('HandL', tv[4], 0, -.10, .06), b = g.world('HandR', tv[5], 0, -.10, .06), P = (r.pin ||= [{ i: 1 }, { i: 0 }]); const S = (q, w) => { const o = q.i * 3; q.x = lerp(r.p[o], w.x, k); q.y = lerp(r.p[o + 1], w.y, k); q.z = lerp(r.p[o + 2], w.z, k); }; const mid = tv[6].copy(a).add(b).multiplyScalar(.5), ax = tv[7].copy(a).sub(b); ax.setLength(.27 * m.look.scale); S(P[0], tv[0].copy(mid).add(ax)); S(P[1], tv[1].copy(mid).sub(ax)); if (rnd() < dt * .9) A.any('sc', 3, { v: .4, x: m.pos.x, z: m.pos.z, gap: 1 }); }
    if (!r.on && m.s === 'rag') { m.down -= dt; if (!m.out && m.down <= 0 && !g.dead) this.getUp(m); return; }
    // pile up on other bodies
    if (m.s === 'rag') { m.down -= dt; for (const o of this.men) { if (o === m || o.s !== 'rag') continue; const q = o.R; for (const [i, j] of [[0, 0], [1, 1], [0, 1], [1, 0]]) { const dx = r.p[i * 3] - q.p[j * 3], dy = r.p[i * 3 + 1] - q.p[j * 3 + 1], dz = r.p[i * 3 + 2] - q.p[j * 3 + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 < .085 && d2 > 1e-6) { const d = Math.sqrt(d2), e = (.29 - d) / d * .25; r.p[i * 3] += dx * e; r.p[i * 3 + 1] += Math.abs(dy) * e + .002; r.p[i * 3 + 2] += dz * e; } } }
      if (m.flew && m.bowl < 6) { const vx = (r.p[3] - r.o[3]) * 90, vz = (r.p[5] - r.o[5]) * 90, v = Math.hypot(vx, vz); if (v > 4.2) { for (const o of this.men) { if (!this.alive(o) || o.s === 'up') continue; const dx = o.pos.x - r.p[3], dz = o.pos.z - r.p[5]; if (dx * dx + dz * dz < .62 && r.p[4] < 1.9) { m.bowl++; this.hurt(o, tv[0].set(vx * .62, rnd(1.5, 3), vz * .62), (m.thrown ? .8 : .22) * v / 9, 'bowl'); for (let i = 0; i < M.NP; i++) { r.o[i * 3] = lerp(r.o[i * 3], r.p[i * 3], .14); r.o[i * 3 + 2] = lerp(r.o[i * 3 + 2], r.p[i * 3 + 2], .14); } if (m.thrown && m.bowl === 3) this.ev('strike'); } } } else if (r.t > .6 && v < 1.2) { m.flew = 0; if (m.thrown) { const q = Math.hypot(r.p[0] - m.from.x, r.p[2] - m.from.z); if (q > this.longest) this.longest = q; this.ev('flew', m, q); m.thrown = false; } } } }
    M.stepRag(m, dt, m.s === 'rag' ? g.cols : [], R, (m, v) => { const x = r.p[0], z = r.p[2]; A.any('fall', 4, { v: clamp(v / 10, .2, .8), x, z, gap: .03 }); dust(x, .1, z, v > 6 ? 5 : 3, { s: .3, v: 1.1, up: .5, l: 1, a: .45 }); m.dirt = Math.min(1, m.dirt + .22); if (v > 7.5 && !m.out) { m.hp -= (v - 6) * .035; if (m.hp <= 0) this.ko(m, 'fall'); } });
    if (m.s === 'rag' && !m.out && m.down <= 0 && r.t > 1 && (r.sleep > .05 || m.down < -2) && !g.dead) this.getUp(m);
  }
  getUp(m) {
    const back = M.ragFacing(m) > 0, c = back ? 'upB' : 'upF', r = m.R, f0 = this._up ||= {}; if (!f0[c]) { const q = { pos: new V3(), yaw: 0, look: { scale: 1 }, an: { clip: c, t: 0 } }; f0[c] = [M.joint(q, M.bi.Hips, new V3()), M.joint(q, M.bi.Neck, new V3())]; }
    const [h, k] = f0[c], a0 = Math.atan2(k.x - h.x, k.z - h.z), a1 = Math.atan2(r.p[3] - r.p[0], r.p[5] - r.p[2]), y = wrap(a1 - a0), cs = Math.cos(y), sn = Math.sin(y); m.yaw = y; m.pos.set(r.p[0] - (h.x * cs + h.z * sn) * m.look.scale, 0, r.p[2] - (-h.x * sn + h.z * cs) * m.look.scale); M.writeRag(m); r.on = false; m.s = 'up'; m.vel.set(0, 0, 0); M.play(m, c, { fade: 0, force: true, sp: rnd(1.6, 2.1) }); m.an.bl = 0; m.rag = 1; m.nerve = Math.min(m.nerve, .75);
  }
  update(dt, inp) { if (!this.winner) this.time += dt; this.control(dt, inp); if (!this.winner || this.winner === 'men') this.director(dt); this.go.update(dt); this.men_(dt); }
  // ------------------------------------------------ autopilot, for Watch and for testing
  bot(dt, inp, skill = 1) {
    const g = this.go, near = this.men.filter(m => this.alive(m)), d = m => Math.hypot(m.pos.x - g.pos.x, m.pos.z - g.pos.z); this.bt = (this.bt || 0) - dt; inp.x = inp.z = 0; inp.run = false; if (g.dead) return; if (!near.length) { if (this.clingers.length && this.bt < 0) { inp.leap = true; this.bt = .8; } return; } let c3 = 0, c5 = 0, b = null, bd = 1e9; for (const m of near) { const q = d(m); if (q < 3) c3++; if (q < 5.5) c5++; const s = q + (m.s === 'fear' ? 3 : 0); if (s < bd) { bd = s; b = m; } }
    const a = Math.atan2(b.pos.x - g.pos.x, b.pos.z - g.pos.z); inp.x = Math.sin(a); inp.z = Math.cos(a); if (this.tired > 0) { inp.x *= -.9; inp.z *= -.9; if (c3 > 2 && this.bt < 0) { inp.swipe = true; this.bt = .5; } return; } if (bd > 6.5 && this.st > 35) inp.run = true; if (bd < 1.6 && !g.act) { inp.x *= .3; inp.z *= .3; }
    if (this.bt > 0) return; if (this.rage >= 100 && c5 > 3) { inp.roar = true; this.bt = 1.9; } else if (this.held) { if (this.heldT > .5) { inp.grab = true; this.bt = .6; } } else if (this.clingers.length >= 2) { inp.leap = true; this.bt = .6; } else if (c5 >= 8 && this.st > 45 && rnd() < .5 * skill) { inp.pound = true; this.bt = 1.1; } else if (bd < 2.9) { if (rnd() < .13 && near.length > 4) { inp.grab = true; this.bt = .5; } else { inp.swipe = true; this.bt = rnd(.20, .34) / skill; } } else if (bd < 7.5 && bd > 5 && rnd() < .02) { inp.leap = true; this.bt = .7; }
  }
}
