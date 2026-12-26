// the neighbours: in their rooms, on their balconies, at the wine bar, walking past
import { who, Body, Thing, folk, seen, puff, blob, plant, ground, frontz, air, near, stick, yaw, qm, qc, qv, qa, qs, qn, between, basis, len, nor, sub, sum, dot, cross, lerp } from './people.js?v=1';
const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), any = a => a[Math.floor(Math.random() * a.length)], smooth = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
let C, H;
const dec = v => { v /= 255; return v * v * 2; };
function lamp(B, l) { for (let e = 0; e < 3; e++) { const m = j => (dec(l[4 + j][e]) + dec(l[8 + j][e])) / 2; B.A[e] = m(0); B.A[3 + e] = m(1); B.A[6 + e] = m(2); B.A[9 + e] = m(3); B.A[12 + e] = (m(2) + m(3)) * .30 + m(0) * .1; } B.F[0] = Math.max(l[4][3], l[5][3], l[7][3], l[8][3], l[9][3], l[11][3]) / 255; }
// one of a few quiet movements at a time
class Idle { constructor(B, moves, lo = 7, hi = 15) { this.B = B; this.m = moves; this.lo = lo; this.hi = hi; this.t = 0; } step(dt) { this.t -= dt; if (this.t > 0) return; const o = this.m.length > 1 ? this.m.filter(q => q !== this.B.a?.n) : this.m; this.B.play(any(o), { fade: .8 }); this.t = rnd(this.lo, this.hi); } }
// which way a hand turns: fingers along f, palm along p
export const handTo = (B, s, f, p) => { const h = B.w.hands[s], sg = dot(h.pn, h.n) > 0 ? 1 : -1; f = nor(f); p = nor(sum(p, f, -dot(p, f))); const n = [p[0] * sg, p[1] * sg, p[2] * sg]; return qm(basis(f, cross(n, f), n), h.fr); };
export const inHand = (B, s, a, b, c) => { const h = B.w.hands[s]; return sum(B.at(s ? 32 : 9), qv(B.turn(s ? 32 : 9), [h.f[0] * a + h.u[0] * b + h.pn[0] * c, h.f[1] * a + h.u[1] * b + h.pn[1] * c, h.f[2] * a + h.u[2] * b + h.pn[2] * c]), B.s); };
const facing = (B, v = [0, 0, 1]) => qv(B.rot, v);
// a smoker: hand to the mouth, a deep breath, and out it goes
export class Smoke {
  constructor(B, s = 1, first = rnd(2, 6)) { this.B = B; this.s = s; this.c = new Thing('cig', { shade: false }); this.t = -first; this.out = 0; this.k = 0; }
  step(dt, busy = false) {
    const B = this.B, s = this.s, h = B.w.hands[s]; this.t += dt; const T = this.t; let k = 0; if (!busy) { if (T > 0) k = T < 1 ? ease(T) : T < 2.5 ? 1 : T < 3.6 ? 1 - ease((T - 2.5) / 1.1) : 0; if (T > 3.7 && T < 5.6) this.out = 1; else this.out = 0; if (T > 9.5) this.t = -rnd(1, 7); } else { this.t = Math.min(this.t, -2); this.out = 0; } this.k = k; B.soft(s, .9);
    if (k > 0) { const fw = qv(B.turn(5), B.w.fwd), up = qv(B.turn(5), B.w.up), sd = cross(up, fw), f = sum([up[0] * .72, up[1] * .72, up[2] * .72], sd, s ? .66 : -.66), q = handTo(B, s, sum(f, fw, -.12), [-fw[0], -fw[1], -fw[2]]), m = B.mouth(), hold = [0, 1, 2].map(e => h.f[e] * (h.L + .040) + h.u[e] * .010 + h.pn[e] * .040); B.arm(s, sub(m, qv(q, hold.map(v => v * B.s))), sum(facing(B, [s ? -.75 : .75, -1, .1]), [0, -.3, 0]), q, k); }
    else B.below(s ? 32 : 9);
    const p = inHand(B, s, h.L + .040, .010, .040), q = B.turn(s ? 32 : 9), ax = nor(qv(q, [-h.pn[0] + h.u[0] * .15, -h.pn[1] + h.u[1] * .15, -h.pn[2] + h.u[2] * .15])); this.c.set(p, between([0, 1, 0], ax), B.s).as(B); const tip = sum(p, ax, .083 * B.s);
    if (Math.random() < dt * 5) puff(tip, { v: [rnd(-.02, .02), .16, 0], s: .006, grow: .035, life: 1.7, k: .16, c: .80 }); if (k > .95 && Math.random() < dt * 8) puff(tip, { v: [0, .1, 0], s: .005, grow: .03, life: .8, k: .2, c: .8 });
    if (this.out && Math.random() < dt * 26) { const f = qv(B.turn(5), B.w.fwd); puff(B.mouth(), { v: [f[0] * .62 + rnd(-.05, .05), -.02 + rnd(.06), f[2] * .62], s: .018, grow: .13, life: 2.3, k: .19, c: .78, drag: 1.1 }); }
  }
}
// ---------------------------------------------------------------- at home
const HOME = {
  watering: ['female_adult_09', ['f_idle_neutral_01']], tabaccaio: ['male_adult_14', ['m_work_mid', 'm_idle_neutral_01', 'm_idle_look_around_01']], newspaper: ['male_adult_13', ['m_newspaper_hand_idle']], phone: ['business_female_03', ['f_idle_neutral_01', 'f_gestic_listen_relaxed_01']], smoker: ['male_adult_03', ['m_idle_neutral_05', 'm_idle_breathe_01', 'm_idle_look_around_02', 'm_idle_neutral_02']],
  kid: ['male_child_01', ['m_wave_01', 'm_dancing_silly', 'm_idle_look_around_01']], artist: ['female_adult_14', ['f_work_mid']], dj: ['male_adult_04', ['m_headphones_idle']], barman: ['business_male_04', ['m_idle_neutral_02', 'm_idle_neutral_01']], fisher: ['male_adult_05', ['m_idle_breathe_01', 'm_idle_neutral_05']], chat: ['female_adult_05', ['f_gestic_talk_excited_01', 'f_gestic_listen_relaxed_01', 'f_gestic_laugh_loud']]
};
const DO = {
  watering(B, m) { const c = new Thing('can', { shade: false }); return (dt, t) => { const u = Math.sin(t * .42), pour = smooth(-.2, .35, Math.sin(t * .42 + .8)), p = B.to([.02 + u * .22, 1.02, .47]), q = qm(B.rot, qa(1, 0, 0, .10 + pour * .52)); B.bend = qa(...facing(B, [1, 0, 0]), .07); B.fk(); const ax = qv(q, [0, 0, 1]); B.grip(1, p, ax, { away: [0, -1, 0], deep: .018 }); c.set(p, q, B.s).as(B); B.look(sum(p, facing(B), .3), .8); if (pour > .5 && Math.random() < dt * 60) puff(sum(p, qv(q, [rnd(-.03, .03), -.05 + rnd(-.03, .03), .34])), { v: sum(facing(B, [0, 0, .45]), [0, .1, 0]), s: .006, grow: .002, life: .55, k: .55, c: .86, drag: 0, g: 6 }); }; },
  newspaper(B) { const n = new Thing('paper', { shade: false }); return () => { B.fk(); const a = B.at(9), b = B.at(32), m = lerp(a, b, .5), x = nor(sub(a, b)), f = facing(B); let z = nor(sum(sum(f, [0, -.35, 0]), x, -dot(sum(f, [0, -.35, 0]), x))); const y = cross(z, x); n.set(sum(sum(m, y, .10), z, .05), basis(x, y, z), [clamp(len(sub(a, b)) / .56, .5, 1.2), 1, 1]).as(B); B.look(sum(m, y, .1), .7); }; },
  phone(B) { const h = new Thing('handset', { shade: false }); return (dt, t) => { B.fk(); const hq = B.turn(5), e = sum(B.at(5), qv(hq, B.w.ear[1]), B.s), up = qv(hq, B.w.up), fw = qv(hq, B.w.fwd), sd = cross(up, fw), y = nor(sum(up, fw, -.55)), out = [-sd[0], -sd[1], -sd[2]]; const z = nor(sum(out, y, -dot(out, y))), x = cross(y, z), q = basis(x, y, z), g = sum(e, qv(q, [0, -.085, .055]), B.s); B.grip(1, g, y, { away: [sd[0] * .8 + fw[0] * .3, .1, sd[2] * .8 + fw[2] * .3], pole: sum(facing(B, [-1, -.7, .1]), [0, 0, 0]), deep: .02 }); h.set(e, q, B.s).as(B); }; },
  smoker(B) { const s = new Smoke(B, 1, 1); return dt => { B.soft(1, .9); B.fk(); s.step(dt); }; },
  dj(B) { const p = new Thing('phones', { shade: false }); return () => { B.fk(); const q = qm(B.turn(5), qc(B.w.rqa(5))); p.set(sum(B.at(5), qv(q, [0, .115, .016]), B.s), q, 1.08).as(B); }; },
  artist(B) { const b = new Thing('brush', { shade: false }); return (dt, t) => { B.fk(); const u = t * 1.1, p = B.to([-.14 + .12 * Math.sin(u), 1.34 + .12 * Math.sin(u * .73 + 1), .50 + .03 * Math.sin(u * 2.3)]), ax = nor(facing(B, [.1, .35, 1])); B.grip(1, p, ax, { deep: .012 }); b.set(sum(p, ax, .06), between([0, 1, 0], ax), 1).as(B); }; },
  barman(B) { const g = new Thing('tumbler', { shade: false }), c = new Thing('cloth', { shade: false }); return (dt, t) => { B.fk(); const p = B.to([.08, 1.16, .33]), ax = [0, 1, 0]; B.grip(0, p, ax, { deep: .028 }); g.set(sum(p, ax, -.05), B.rot, 1).as(B); const a = t * 5.2, k = smooth(-.3, .2, Math.sin(t * .5)), r = B.to([.0 + .02 * Math.cos(a), 1.19 + .035 * Math.sin(a) * k, .33]); B.grip(1, r, nor(facing(B, [.2, .9, .3])), { deep: .02, fist: .8 }); c.set(r, B.rot, 1).as(B); B.look(sum(p, facing(B), .1), .7); }; },
  fisher(B, m) { const r = new Thing('rod', { shade: true }), l = new Thing('line', { shade: false }), f = new Thing('fish', { shade: true }); let v = 0, x = 0; return (dt, t) => { const u = Math.sin(t * .7) * .05 + (Math.sin(t * .31) > .93 ? Math.sin(t * 22) * .05 : 0); B.bend = qa(...facing(B, [1, 0, 0]), .16); B.fk(); const d = nor(facing(B, [.10, .34 + u, 1])), a = B.to([-.10, 1.02, .36]), b = sum(a, d, .30); B.grip(1, a, d, { deep: .02 }); B.grip(0, b, d, { deep: .02 }); r.set(sum(a, d, .02), basis(...(() => { const z = nor(cross([0, 1, 0], d)); return [z, d, cross(z, d)]; })()), 1).light(); const tip = sum(a, d, 2.34); x += (-(x) * 5 - v * .5 + Math.sin(t * .9) * .12) * dt; v = x; const e = sum(tip, [x * .8, -1.85, .04 + x * .3]); stick(l, tip, e).as(r); f.set(e, qm(qa(0, 1, 0, t * .35 + Math.sin(t * .8)), qa(0, 0, 1, x * .4)), 1).light(); B.look(e, .9); }; }
};
async function home(m) {
  const k = m.n.slice(4), M = m.m, at = [M[12], M[13], M[14]], y = Math.atan2(M[8], M[10]), s = Math.hypot(M[0], M[1], M[2]), wall = m.g < 10 ? (['smoker', 'chat'].includes(k) ? m.g + 16 : -1) : -1, out = ['smoker', 'chat', 'watering'].includes(k);
  const put = async (n, moves, x, a, fn) => { const B = new Body(await who(n), { s, g: wall, shade: out }), I = new Idle(B, moves); B.p = sum(at, qv(yaw(y), [x, k === 'newspaper' ? -.52 : 0, k === 'kid' ? -.30 : 0]), s); B.rot = yaw(y + a); m.l && lamp(B, m.l); if (!out && k !== 'phone') for (let e = 0; e < 15; e++) B.A[e] = B.A[e] * 1.55 + [.11, .085, .055][e % 3] * (e < 6 ? 1.3 : 1); const f = fn && fn(B, m); let first = true; folk.push((dt, t) => { if (!first && !seen(sum(B.p, [0, .9, 0]), 1.3)) { B.show(false); B.time(dt); return; } first = false; B.show(true); I.step(dt); B.time(dt); B.sample(); if (f) f(dt, t); else B.fk(); B.skin(); }); return B; };
  if (k === 'dancers') { await put('business_male_01', ['m_dancing_neutral'], -.46, .95); await put('female_adult_11', ['f_dancing_neutral'], .46, -.95); return; }
  const [n, mv] = HOME[k]; await put(n, mv, 0, 0, DO[k]);
}
// ---------------------------------------------------------------- the terrace: two at every table, somebody always has a glass in the air
const GUESTS = [['female_adult_03', 'male_adult_07'], ['female_adult_15', 'male_adult_02'], ['business_female_02', 'male_adult_12']];
async function table(m) {
  const M = m.m, y = Math.atan2(M[8], M[10]), at = [M[12], M[13], M[14]], i = m.x.i;
  await Promise.all([[.02, .455, -2.96], [-.10, -.415, -.19]].map(async ([x, z, a], j) => {
    const n = GUESTS[i][j], w = await who(n), B = new Body(w), f = w.fem ? 'f' : 'm', I = new Idle(B, f === 'f' ? ['f_sit_table_idle_neutral_01', 'f_sit_table_idle_relaxed_01', 'f_sit_table_gestic_thoughtful', 'f_sit_table_idle_touch_hair'] : ['m_sit_table_idle_relaxed_01', 'm_sit_table_idle_neutral_01', 'm_sit_table_gestic_thoughtful', 'm_sit_table_idle_look_around', 'm_sit_table_gestic_shrug_01'], 6, 13);
    B.p = sum(at, qv(yaw(y), [x, 0, z])); B.rot = yaw(y + a); B.lift = f === 'f' ? -.115 : -.085; const G = new Thing('glass'), spot = sum(at, qv(yaw(y), j ? [-.10, .748, -.17] : [.06, .748, .19])); let t0 = -rnd(1, 12); const smoke = i === 1 && j === 1 ? new Smoke(B, 0, 5) : null;
    folk.push((dt, t) => {
      if (!seen([B.p[0], .8, B.p[2]], 1.2)) { B.show(false); G.show(false); smoke?.c.show(false); B.time(dt); return; } B.show(true); G.show(true); smoke?.c.show(true); I.step(dt); B.time(dt); B.sample(); B.fk();
      for (const s of [0, 1]) { const a = B.at(s ? 50 : 27); B.leg(s, [a[0], .098, a[2]], facing(B, [s ? -.25 : .25, .35, 1]), qm(B.rot, w.rqa(s ? 50 : 27))); } for (const s of [0, 1]) { const p = B.at(s ? 32 : 9); if (p[1] < .80 && len([p[0] - at[0], 0, p[2] - at[2]]) < .42) B.arm(s, [p[0], .80 + (p[1] - .70) * .25, p[2]], facing(B, [s ? -1 : 1, -.4, -.4]), B.turn(s ? 32 : 9)); }
      const o = B.w.hands[1], T = t0 += dt; if (T > 11) t0 = -rnd(3, 14); let q = null; const mth = B.mouth(), fw = facing(B);
      if (T > 0 && T < 6.2) {                                             // reach, lift, drink, put it back
        const rim = sum(sum(mth, fw, .030), [0, -.010, 0]), up = smooth(.7, 1.9, T) * (1 - smooth(3.6, 4.9, T)), tilt = smooth(1.8, 2.2, T) * (1 - smooth(3.2, 3.6, T)), k = smooth(0, .7, T) * (1 - smooth(5.2, 6.1, T)), tq = qa(...facing(B, [1, 0, 0]), -.95 * tilt), foot = sub(rim, qv(tq, [0, .175, 0])), p = sum(lerp(spot, foot, up), [0, Math.sin(up * PI) * .05, 0]), ax = qv(tq, [0, 1, 0]);
        B.grip(1, sum(p, ax, .085), ax, { stay: k, fist: k * .8, deep: .026 }); G.set(p, qm(tq, B.rot)); q = 1;
      } if (!q) G.set(spot, B.rot); G.as(B); if (smoke) smoke.step(dt); const mate = B.mate; if (mate && !smoke?.k) B.look(sum(mate.at(5), [0, .08, 0]), .55 + .3 * Math.sin(t * .23 + i * 2 + j), .7); B.light(); B.skin(); if (B.F[1] > 0 && j === 0) blob(at[0], .012, at[2], y, .75, .95, .42);
    }); if (j) { B.mate = GUESTS[i].b; GUESTS[i].b && (GUESTS[i].b.mate = B); } else GUESTS[i].b = B; GUESTS[i]['b' + j] = B; GUESTS[i].b0 && GUESTS[i].b1 && (GUESTS[i].b0.mate = GUESTS[i].b1, GUESTS[i].b1.mate = GUESTS[i].b0);
  }));
}
// ---------------------------------------------------------------- people on their feet
export const feet = [];                                                    // everybody standing or walking on the street, so that they can step round each other
const WALKS = { m: ['m_walk_neutral_01', 'm_walk_neutral_02', 'm_walk_neutral_03', 'm_walk_stroll_01', 'm_walk_cool_01', 'm_walk_slow_01'], f: ['f_walk_neutral_01', 'f_walk_stroll_01', 'f_walk_self-assured'] };
export class Walker {                                                      // walks along points; feet never slide
  constructor(B, clip) { this.B = B; this.clip = clip; const c = C.people.TH && B, m = moveOf(B, clip); this.v = m; this.y = 0; this.side = 0; this.i = 0; this.path = []; this.h = 0; this.speed = 1; feet.push(this); }
  go(path, from = true) { this.path = path; this.i = 1; if (from) { this.x = path[0][0]; this.z = path[0][1]; this.y = Math.atan2(path[1][0] - this.x, path[1][1] - this.z); this.h = ground(this.x, this.z); } this.done = false; this.B.play(this.clip, { fade: .35 }); return this; }
  get left() { let d = 0, x = this.x, z = this.z; for (let i = this.i; i < this.path.length; i++) { const p = this.path[i]; d += Math.hypot(p[0] - x, p[1] - z); [x, z] = p; } return d; }
  step(dt, free = true) {
    const B = this.B; if (!this.done) {
      let p = this.path[this.i]; const v = this.v * this.speed; while (p && this.i < this.path.length - 1 && Math.hypot(p[0] - this.x, p[1] - this.z) < .55) p = this.path[++this.i]; let ax = p[0] - this.x, az = p[1] - this.z, d = Math.hypot(ax, az); if (this.i === this.path.length - 1 && d < .10) this.done = true; else {
        let want = Math.atan2(ax, az); if (free) { let push = 0; const s = Math.sin(this.y), c = Math.cos(this.y); for (const o of feet) { if (o === this || o.ghost) continue; const rx = o.x - this.x, rz = o.z - this.z, f = rx * s + rz * c, l = rx * c - rz * s, w = o.wide || .62; if (f > -.2 && f < 1.9 && Math.abs(l) < w + .15) push += (l > 0 ? -1 : 1) * (1 - Math.abs(l) / (w + .15)) * (1 - f / 2.1) * 1.25; } this.side = mix(this.side, clamp(push, -.9, .9), 1 - Math.exp(-dt * 5)); want += this.side; }
        this.y += clamp(near(this.y, want), -1, 1) * Math.min(1, dt * 5.5); const e = Math.abs(near(this.y, want)) > 1.2 ? .35 : 1, sp = v * e; this.x += Math.sin(this.y) * sp * dt; this.z += Math.cos(this.y) * sp * dt; if (B.a) B.a.rate = this.speed * e; } }
    this.h = mix(this.h, ground(this.x, this.z), 1 - Math.exp(-dt * 9)); B.p = [this.x, this.h, this.z]; B.rot = yaw(this.y);
  }
  leave() { const i = feet.indexOf(this); i >= 0 && feet.splice(i, 1); }
}
export const moveOf = (B, n) => { const c = C.people.moves[n]; return c.st * B.w.hip * B.s / (c.n / c.fps); };
const EDGE = 2.2, PAVE = [[-24, 7.4], [-20, 5.3], [-16, 3.5], [-13, 1.75], [-11.4, 1.35], [-9.2, 1.75], [-5, 1.95], [0, 2.0], [5, 1.8], [8.3, 2.05], [9.6, 2.66], [13.6, 2.72], [14.4, 3.05], [15.0, 4.4], [16.2, 5.75], [22.5, 5.9], [25.0, 4.0], [25.4, -2], [25.4, -11.5]], ROAD = [[-24, 9.6], [-14, 6.7], [-5, 5.5], [6, 5.6], [15, 6.1], [23, 6.5], [28, 7.4], [36, 11]], HALF = [[25.6, -11.5], [25.3, -1], [24.2, 5.6], [15, 5.6], [5, 5.4], [-6, 5.8], [-14, 6.9], [-24, 9.9]];
const PASS = ['male_adult_09', 'female_adult_01', 'male_adult_16', 'female_adult_17', 'female_child_01', 'male_adult_12', 'female_adult_03', 'business_male_01', 'male_adult_02', 'female_adult_05'];
const out = [], pool = [];
async function stroll(at = 0) {
  const busy = new Set(out.map(w => w.B.w.n)), n = any(PASS.filter(q => !busy.has(q))), w = await who(n), B = new Body(w), f = w.fem ? 'f' : 'm', c = any(WALKS[f]), W = new Walker(B, c); const r = any([PAVE, PAVE, ROAD, HALF]), back = Math.random() < .5, P = (back ? [...r].reverse() : r).map(([x, z]) => [x, z + (back ? .28 : -.18)]); W.go(P); W.speed = rnd(.92, 1.08) * (w.hip < .9 ? 1.12 : 1); W.all = W.left; if (at) { let d = at * W.all; while (d > 0 && W.i < P.length) { const q = P[W.i], l = Math.hypot(q[0] - W.x, q[1] - W.z), k = Math.min(1, d / l); W.x = mix(W.x, q[0], k); W.z = mix(W.z, q[1], k); d -= l; if (k === 1 && W.i < P.length - 1) W.i++; else break; } const q = P[W.i]; W.y = Math.atan2(q[0] - W.x, q[1] - W.z); W.h = ground(W.x, W.z); } out.push(W);
}
let next = 3;
function traffic(dt, t) {
  next -= dt; if (next < 0) { next = rnd(5, 11); if (out.length < 6) stroll(); }
  for (let i = out.length - 1; i >= 0; i--) { const W = out[i], B = W.B; W.step(dt); B.time(dt); const l = W.left; if (W.done || l < .12) { B.gone(); W.leave(); out.splice(i, 1); continue; } const s = seen([W.x, W.h + .9, W.z], 1.3); B.show(s); if (!s) continue; B.sample().fk(); plant(B, W.h); B.light(); const d0 = Math.hypot(W.x - W.path[0][0], W.z - W.path[0][1]); B.F[1] = smooth(0, EDGE, Math.min(l, d0)); B.skin(); blob(W.x, W.h + .012, W.z, W.y, .40, .46, .50 * B.F[1]); }
}
// people standing about
async function stand(n, moves, x, z, y, extra) { const w = await who(n), B = new Body(w), I = new Idle(B, moves); B.p = [x, ground(x, z), z]; B.rot = yaw(y); feet.push({ x, z, B }); const f = extra?.(B); folk.push((dt, t) => { if (!seen([x, 1, z], 1.3)) { B.show(false); B.time(dt); return; } B.show(true); I.step(dt); B.time(dt); B.sample().fk(); B.light(); f && f(dt, t); B.skin(); blob(x, B.p[1] + .012, z, y, .42, .42, .52); }); return B; }
// the waiter goes round with his tray
async function waiter() {
  const w = await who('business_male_06'), B = new Body(w), W = new Walker(B, 'm_walk_neutral_01'), T = new Thing('tray'), S = [[16.75, .80], [18.05, 1.75], [18.10, 2.45], [20.15, 2.0], [22.4, 1.5]], LOOK = [[17, 6], [17.3, 2.7], [19.2, 3.3], [21.1, 2.4], [21.2, 2.4]]; let i = 0, wait = 2; W.x = S[0][0]; W.z = S[0][1]; W.y = .3; W.done = true; B.play('m_idle_waiting_01'); W.wide = .5;
  folk.push((dt, t) => { if (W.done) { wait -= dt; const k = Math.atan2(LOOK[i][0] - W.x, LOOK[i][1] - W.z); W.y += near(W.y, k) * Math.min(1, dt * 3); if (wait < 0) { let j; do j = Math.floor(rnd(S.length)); while (j === i); const mid = [18.6, 1.35]; W.path = [[W.x, W.z], ...(Math.abs(S[j][0] - W.x) > 1.6 ? [mid] : []), S[j]]; W.i = 1; W.done = false; i = j; B.play('m_walk_neutral_01', { fade: .3 }); wait = rnd(4, 9); } else if (B.a.n === 'm_walk_neutral_01') B.play(any(['m_idle_waiting_01', 'm_idle_neutral_01'])); }
    W.step(dt); B.time(dt); if (!seen([W.x, 1, W.z], 1.4)) { B.show(false); T.show(false); return; } B.show(true); T.show(true); B.sample().fk(); const p = B.to([-.27, 1.36, .30]), q = handTo(B, 1, facing(B, [-.2, 0, 1]), [0, 1, 0]), h = w.hands[1]; B.soft(1, 1); B.arm(1, sub(p, qv(q, [0, 1, 2].map(e => h.f[e] * h.L * .9 + h.pn[e] * .028))), facing(B, [-.8, -1, -.3]), q); T.set(p, B.rot).light(); B.light(); B.skin(); blob(W.x, .012, W.z, W.y, .40, .44, .52); });
}
export async function start(c) {
  C = c; H = c.H; const marks = H.marks; const got = f => f.catch(e => console.error('life', e)); C.people.moves = C.people.moves || (await import('./people.js?v=1')).moves();
  await Promise.all([...marks.filter(m => m.n.startsWith('who:')).map(m => got(home(m))), ...marks.filter(m => m.n === 'table').map(m => got(table(m))), got(waiter()), got(stroll(.35)), got(stroll(.6)), got(stroll(.15)),
    got(stand('male_adult_09', ['m_idle_neutral_02', 'm_idle_waiting_01', 'm_idle_look_around_02'], 6.95, 1.05, -1.2)), got(stand('female_adult_01', ['f_gestic_talk_excited_01', 'f_gestic_laugh_loud', 'f_gestic_listen_relaxed_01'], 6.15, .95, 1.35))]);
  folk.push(traffic); const sm = marks.filter(m => m.n === 'smoke'), st = marks.filter(m => m.n === 'steam'), br = marks.find(m => m.n === 'barber'); folk.push((dt, t) => { for (const [i, m] of sm.entries()) if (Math.random() < dt * 3.2 && Math.sin(t * .1 + i * 1.7) > -.6) puff([m.m[0] + rnd(-.05, .05), m.m[1], m.m[2]], { v: [.05, .5, 0], s: .10, grow: .42, life: 5.5, k: .13, c: .62, drag: .25 }); for (const m of st) if (Math.random() < dt * 5) puff([m.m[0], m.m[1], m.m[2]], { v: [0, .3, .2], s: .05, grow: .2, life: 2, k: .12, c: .9 }); });
  if (br) { const b = new Thing('barber'); folk.push((dt, t) => b.set(br.m, yaw(t * 1.6)).light()); }
}
