// the people of the street: bodies, how they move, how the light falls on them. The painters live in crew.js
import { at, local, inStreet, kerb, wrap, L as ROUND_, psi } from './ring.js?v=25';
let C, T, WHO = {}, PH, PD, MH, MD, TH, TD, PAR, BODY, FING, KIDS, FIST, SOFT, scene, casts, U, GL, H;
const NB = 52, PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
export const near = (a, b) => { let d = (b - a) % (2 * PI); return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d; };
// ---------------------------------------------------------------- turning: [x, y, z, w]
export const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qc = q => [-q[0], -q[1], -q[2], q[3]];
export const qv = (q, v) => { const [x, y, z, w] = q, [a, b, c] = v, p = 2 * (y * c - z * b), r = 2 * (z * a - x * c), s = 2 * (x * b - y * a); return [a + w * p + y * s - z * r, b + w * r + z * p - x * s, c + w * s + x * r - y * p]; };
export const qa = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
export const len = v => Math.hypot(v[0], v[1], v[2]), nor = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], sum = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const qn = q => { const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
export const qs = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; return qn([a[0] + (b[0] * s - a[0]) * t, a[1] + (b[1] * s - a[1]) * t, a[2] + (b[2] * s - a[2]) * t, a[3] + (b[3] * s - a[3]) * t]); };
export const between = (a, b) => { const d = dot(a, b); if (d > .99999) return [0, 0, 0, 1]; if (d < -.9999) { const p = Math.abs(a[0]) < .8 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]), n = nor(p); return [n[0], n[1], n[2], 0]; } const c = cross(a, b); return qn([c[0], c[1], c[2], 1 + d]); };
export const basis = (x, y, z) => { const t = x[0] + y[1] + z[2]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; } else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (x[1] + y[0]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; } else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(x[1] + y[0]) / s, s / 4, (y[2] + z[1]) / s, (z[0] - x[2]) / s]; } else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (y[2] + z[1]) / s, s / 4, (x[1] - y[0]) / s]; } return qn(q); };
const mulq = (o, i, a, j, b, k) => { const x = a[j], y = a[j + 1], z = a[j + 2], w = a[j + 3], X = b[k], Y = b[k + 1], Z = b[k + 2], W = b[k + 3]; o[i] = w * X + x * W + y * Z - z * Y; o[i + 1] = w * Y - x * Z + y * W + z * X; o[i + 2] = w * Z + x * Y - y * X + z * W; o[i + 3] = w * W - x * X - y * Y - z * Z; };

// ---------------------------------------------------------------- the light in the air
let AX, AY, AZ, AIR, SA; const LA = new Float32Array(15);
const spot = (G, v) => { let i = 0; while (i < G.length - 2 && v > G[i + 1]) i++; return [i, clamp((v - G[i]) / (G[i + 1] - G[i]), 0, 1)]; };
export function air(x, y, z, A, F) {                                     // five colours of light from five sides, and how much sun
  const [s, d, p] = local(x, z), nx = AX.length, f = s / SA, i = Math.floor(f) % nx, a = f - Math.floor(f), i1 = (i + 1) % nx, [j, b] = spot(AY, y), [k, c] = spot(AZ, d), ny = AY.length; let su = 0; for (let e = 0; e < 15; e++) LA[e] = 0;
  for (let q = 0; q < 8; q++) { const w = (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? c : 1 - c); if (w < 1e-4) continue; const o = (((k + (q >> 2)) * ny + j + (q >> 1 & 1)) * nx + (q & 1 ? i1 : i)) * 16; for (let e = 0; e < 15; e++) { const v = AIR[o + e] / 255; LA[e] += v * v * 2 * w; } su += AIR[o + 15] / 255 * w; }
  turnLight(LA, A, p); F[0] = su;
}
// light that was measured facing away from the houses, turned to the compass of the whole circle
export function turnLight(l, A, p) { const c = Math.cos(p), s = Math.sin(p), side = (X, Z, e) => X * X * l[(X > 0 ? 6 : 9) + e] + Z * Z * l[(Z > 0 ? 3 : 12) + e]; for (let e = 0; e < 3; e++) { A[e] = l[e]; A[3 + e] = side(-s, c, e); A[6 + e] = side(c, s, e); A[9 + e] = side(-c, -s, e); A[12 + e] = side(s, -c, e); } }

// ---------------------------------------------------------------- bodies
const quatOf = (m, o) => basis([m[o], m[o + 1], m[o + 2]], [m[o + 4], m[o + 5], m[o + 6]], [m[o + 8], m[o + 9], m[o + 10]]);
const coming = {}; const who = n => coming[n] ||= dress(n);
async function dress(n) {                                                  // name, or name#b: the same person in other clothes
  const [nm0, look_] = n.split('#'), w = { n }; WHO[n] = w; n = nm0; const G = PH.who[n].G, q = new T.BufferGeometry(); for (const [k, s, nm] of [['p', 4], ['n', 4], ['u', 2, 1], ['j', 4], ['w', 4, 1]]) q.setAttribute(k, new T.BufferAttribute(PD[n + '.' + k], s, !!nm)); q.setIndex(new T.BufferAttribute(PD[n + '.f'], 1)); w.geo = q;
  w.rq = new Float32Array(NB * 4); w.rp = new Float32Array(NB * 3); w.off = new Float32Array(NB * 3); w.L = new Float32Array(NB);
  for (let i = 0; i < NB; i++) { const r = quatOf(G, i * 16); w.rq.set(r, i * 4); w.rp.set(G.slice(i * 16 + 12, i * 16 + 15), i * 3); }
  const rq = i => [...w.rq.subarray(i * 4, i * 4 + 4)], rp = i => [...w.rp.subarray(i * 3, i * 3 + 3)]; w.rqa = rq; w.rpa = rp;
  for (let i = 1; i < NB; i++) { const o = qv(qc(rq(PAR[i])), sub(rp(i), rp(PAR[i]))); w.off.set(o, i * 3); w.L[i] = len(o); }
  w.fem = /female/.test(n); w.hip = rp(0)[1] / (w.fem ? .923 : .895); w.hands = [[9, 16, 13, 22, 0], [32, 39, 36, 45, 15]].map(([h, m, a, b, f0]) => {   // how a hand is built: fingers, thumb side, palm
    const c = qc(rq(h)), f = nor(qv(c, sub(rp(m), rp(h)))); let u = qv(c, sub(rp(a), rp(b))); u = nor(sum(u, f, -dot(u, f))); let nn = cross(f, u); const L = w.L[m];
    let g = [0, 0, 0, 1], p = [0, 0, 0]; for (let e = 0; e < 3; e++) { const o = [...w.off.subarray((m + e) * 3, (m + e) * 3 + 3)]; p = sum(p, qv(g, o)); g = qm(g, FIST(w.fem, f0 + 6 + e)); } p = sum(p, qv(g, [w.L[m + 2], 0, 0])); const s = dot(sum(p, f, -L), nn) > 0 ? 1 : -1;
    return { f, u, n: nn, pn: [nn[0] * s, nn[1] * s, nn[2] * s], L, fr: qc(basis(f, u, nn)) }; });
  const hc = qc(rq(5)); w.fwd = qv(hc, [0, 0, 1]); w.up = qv(hc, [0, 1, 0]); w.mouth = qv(hc, w.hip < .9 ? [0, .045, .098] : [0, .050, .116]); w.ear = [qv(hc, [.075, .095, .012]), qv(hc, [-.075, .095, .012])];
  w.pic = C.flat(await C.picture('who/' + n + (look_ ? '_' + look_ : '') + '.webp?v=4'), { aniso: 4 }); return w;
}
const ready4 = s => new Float32Array(s);
// ---------------------------------------------------------------- whoever and whatever moves can be wiped too. The wipe sticks to them, and after a while they are whole again
export const ALL = new Set(), LIVE = new Set(), HURT = new Set(); const HOLES = 12, FELT = [[0, .17], [1, .17], [2, .18], [3, .17], [5, .15], [8, .07], [9, .07], [31, .07], [32, .07], [25, .12], [26, .10], [27, .10], [48, .12], [49, .10], [50, .10], [7, .11], [30, .11]], SHIN = [[25, 26], [26, 27], [48, 49], [49, 50], [7, 8], [8, 9], [30, 31], [31, 32]];
const holes_ = () => ({ uHn: { value: 0 }, uH: { value: new Float32Array(HOLES * 4) }, uHd: { value: new Float32Array(HOLES * 3) } });
function felt(B, o, d) { let b = null, bt = 1e9; const try_ = (p, r, i) => { const v = sub(p, o), t = dot(v, d); if (t < .3 || t > bt) return; const e = len(sum(v, d, -t)); if (e < r * B.s + .05) { bt = t; b = i; } }; for (const [i, r] of FELT) try_(B.at(i), r, i); for (const [i, j] of SHIN) { const p = B.at(i), q = B.at(j); try_(lerp(p, q, .33), .085, i); try_(lerp(p, q, .67), .08, i); } return b === null ? null : { t: bt, i: b }; }
function boxed(T_, o, d) { const h = TH.things[T_.n], g = h.geo; if (!h.box) { const a = g.attributes.tp.array, lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < a.length; i += 4) for (let e = 0; e < 3; e++) { lo[e] = Math.min(lo[e], a[i + e] / 2000); hi[e] = Math.max(hi[e], a[i + e] / 2000); } h.box = [lo, hi]; } const q = qc(T_.q), O = qv(q, sub(o, T_.p)).map((v, e) => v / T_.k[e]), D = qv(q, d).map((v, e) => v / T_.k[e]); let a = .3, b = 1e9; for (let e = 0; e < 3; e++) { if (Math.abs(D[e]) < 1e-6) { if (O[e] < h.box[0][e] || O[e] > h.box[1][e]) return null; continue; } let u = (h.box[0][e] - O[e]) / D[e], v = (h.box[1][e] - O[e]) / D[e]; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); } return a < b ? { t: a, O, D } : null; }
export function dig(o, d, most, rad) {                                         // o, d: from the eye through the cursor. Everything that moves in front of the wall
  let hit = null; for (const X of LIVE) { if (X instanceof Body ? !X.on : !X.m.visible) continue; const c = X instanceof Body ? X.at(1) : X.p, v = sub(c, o), t = dot(v, d); if (t < .3 || t > most + 3 || len(sum(v, d, -t)) > (X instanceof Body ? 1.3 : 3.2)) continue; const h = X instanceof Body ? felt(X, o, d) : boxed(X, o, d); if (!h || h.t > most) continue; if (!hit || h.t < hit) hit = h.t; const r = rad(h.t); let p, e;
    if (X instanceof Body) { const w = X.w, q = qm(w.rqa(h.i), qc(X.turn(h.i))), P = sum(o, d, h.t); p = sum(w.rpa(h.i), qv(q, sub(P, X.at(h.i))), 1 / X.s); e = nor(qv(q, d)); } else { p = sum(h.O, h.D, h.t); e = nor(h.D); }
    const H = X.H ||= []; const n = H.find(q => len(sum(sub(p, q.p), q.d, -dot(sub(p, q.p), q.d))) < q.r * .45 && q.t < 7); if (n) { n.t = 0; n.r = Math.max(n.r, r / (X.s || 1)); } else { if (H.length >= HOLES) H.shift(); H.push({ p, d: e, r: r / (X.s || 1), t: 0 }); } HURT.add(X); }
  return hit;
}
const heal = dt => { for (const X of HURT) { const u = X.hu; for (let i = X.H.length - 1; i >= 0; i--) if ((X.H[i].t += dt) > 11) X.H.splice(i, 1); u.uHn.value = X.H.length; X.H.forEach((h, i) => { const k = 1 - ease(clamp((h.t - 8.5) / 2.4, 0, 1)); u.uH.value.set([...h.p, h.r * k], i * 4); u.uHd.value.set(h.d, i * 3); }); if (!X.H.length) HURT.delete(X); } };
export class Body {
  constructor(w, { s = 1, g = -1, shade = true } = {}) {
    Object.assign(this, { w, s, q: ready4(NB * 4), gq: ready4(NB * 4), gp: ready4(NB * 3), B: ready4(NB * 12), A: ready4(15), F: new Float32Array([1, 1, 0]), T: [0, .9, 0], p: [0, 0, 0], rot: [0, 0, 0, 1], bend: null, a: null, b: null, fadeT: 1, fade: 1, lift: 0, on: true, group: g, shadow: shade });
    const u = { uB: { value: this.B }, uPic: { value: w.pic }, uA: { value: this.A }, uF: { value: this.F }, uGU: { value: g >= 0 ? U.gU.value[g] : new T.Vector4() }, uGV: { value: g >= 0 ? U.gV.value[g] : new T.Vector4() }, uGW: { value: g >= 0 ? U.gW.value[g] : new T.Vector4() }, ...(this.hu = holes_()) }; if (g < 0 && shade) LIVE.add(this); ALL.add(this); this.F[2] = g >= 0 ? 1 : 0;
    this.m = new T.Mesh(w.geo, C.mat(GL.bodyV, GL.bodyF, { side: T.DoubleSide }, u)); this.m.frustumCulled = false; this.m.matrixAutoUpdate = false; this.m.renderOrder = 1; scene.add(this.m); if (shade) { this.c = new T.Mesh(w.geo, C.mat(GL.bodyS, GL.bodyD, { side: T.DoubleSide }, u)); this.c.frustumCulled = false; this.c.matrixAutoUpdate = false; casts.add(this.c); }
  }
  play(n, { fade = .45, at = null, rate = 1, once = false } = {}) { if (this.a?.n === n) { this.a.rate = rate; return this; } const c = MH.clips[n]; if (!c) throw Error('no move ' + n); this.b = this.b && this.fadeT > .02 && this.fadeT < .96 && this.a ? { snap: this.q.slice(), st: this.T.map(v => v / this.w.hip), rate: 0, t: 0, n: '' } : this.a; this.a = { n, c, t: at ?? Math.random() * c.n / c.fps, rate, once, b: MD[n + '.b'], f: MD[n + '.f'], tr: MD[n + '.t'] }; this.fadeT = this.b ? 0 : 1; this.fade = fade || 1e-3; return this; }
  time(dt) { if (this.a) this.a.t += dt * this.a.rate; if (this.b) this.b.t += dt * this.b.rate; if (this.fadeT < 1) { this.fadeT = Math.min(1, this.fadeT + dt / this.fade); if (this.fadeT >= 1) this.b = null; } }
  get left() { return this.a.c.n / this.a.c.fps - this.a.t; }
  sample() { take(this.a, QA, TA); const k = this.w.hip; if (this.b) { if (this.b.snap) { QB.set(this.b.snap); for (let e = 0; e < 3; e++) TB[e] = this.b.st[e]; } else take(this.b, QB, TB); const t = ease(this.fadeT); for (let i = 0; i < NB * 4; i += 4) blend(this.q, i, QB, QA, t); for (let e = 0; e < 3; e++) this.T[e] = mix(TB[e], TA[e], t) * k; } else { this.q.set(QA); for (let e = 0; e < 3; e++) this.T[e] = TA[e] * k; } return this; }
  fk() {
    const { q, gq, gp, w: { off }, s } = this, r = this.rot; mulq(gq, 0, r, 0, q, 0); const t = qv(r, [this.T[0] * s, this.T[1] * s + this.lift, this.T[2] * s]); gp[0] = this.p[0] + t[0]; gp[1] = this.p[1] + t[1]; gp[2] = this.p[2] + t[2];
    for (let i = 1; i < NB; i++) { const p = PAR[i], a = i * 4, b = p * 4; mulq(gq, a, gq, b, q, a); if (i < 4 && this.bend) { TMP.set(gq.subarray(a, a + 4)); mulq(gq, a, this.bend, 0, TMP, 0); } this.place(i, p); } return this;
  }
  place(i, p) { const { gq, gp, w: { off }, s } = this, b = p * 4, x = gq[b], y = gq[b + 1], z = gq[b + 2], w = gq[b + 3], a = off[i * 3] * s, d = off[i * 3 + 1] * s, c = off[i * 3 + 2] * s, tx = 2 * (y * c - z * d), ty = 2 * (z * a - x * c), tz = 2 * (x * d - y * a); gp[i * 3] = gp[p * 3] + a + w * tx + y * tz - z * ty; gp[i * 3 + 1] = gp[p * 3 + 1] + d + w * ty + z * tx - x * tz; gp[i * 3 + 2] = gp[p * 3 + 2] + c + w * tz + x * ty - y * tx; }
  below(i) { for (const j of KIDS[i]) { mulq(this.gq, j * 4, this.gq, PAR[j] * 4, this.q, j * 4); this.place(j, PAR[j]); } }
  at(i) { return [this.gp[i * 3], this.gp[i * 3 + 1], this.gp[i * 3 + 2]]; }
  turn(i) { return [this.gq[i * 4], this.gq[i * 4 + 1], this.gq[i * 4 + 2], this.gq[i * 4 + 3]]; }
  put(i, q) { this.gq.set(q, i * 4); }
  to(v) { return sum(this.p, qv(this.rot, [v[0] * this.s, v[1] * this.s, v[2] * this.s])); }                     // from the body to the street
  // bring the end of an arm or a leg to t; the elbow or knee points along pole; hq: which way the hand or foot turns
  limb(a, b, c, t, pole, hq, stay = 1) {
    const A = this.at(a), l1 = this.w.L[b] * this.s, l2 = this.w.L[c] * this.s; if (stay < 1) t = lerp(this.at(c), t, stay); let d = sub(t, A), l = len(d); const m = (l1 + l2) * .9985, n = Math.abs(l1 - l2) + .03; if (l > m) { t = sum(A, d, m / l); d = sub(t, A); l = m; } else if (l < n) { l = l || .001; t = sum(A, d, n / l); d = sub(t, A); l = n; }
    const u = [d[0] / l, d[1] / l, d[2] / l], ca = (l1 * l1 + l * l - l2 * l2) / (2 * l1 * l), sa = Math.sqrt(Math.max(0, 1 - ca * ca)); let p = nor(sum(pole, u, -dot(pole, u))); const E = sum(sum(A, u, l1 * ca), p, l1 * sa);
    let g = qm(between(nor(sub(this.at(b), A)), nor(sub(E, A))), this.turn(a)); this.put(a, g); mulq(this.gq, b * 4, this.gq, a * 4, this.q, b * 4); this.gp.set(E, b * 3); const o = this.w.off, dir = nor(qv(this.turn(b), [o[c * 3], o[c * 3 + 1], o[c * 3 + 2]])); g = qm(between(dir, nor(sub(t, E))), this.turn(b)); this.put(b, g);
    if (hq && c !== 27 && c !== 50) { if (stay < 1) hq = qs(qm(g, [...this.q.subarray(c * 4, c * 4 + 4)]), hq, stay); const w = this.w, e = qm(qm(qc(g), hq), qc(qm(qc(w.rqa(b)), w.rqa(c)))); let tw = 2 * Math.atan2(e[0], e[3]); tw = near(0, tw); g = qm(g, qa(1, 0, 0, tw * .5)); this.put(b, g); }
    this.gp.set(t, c * 3); if (hq) this.put(c, hq); else mulq(this.gq, c * 4, this.gq, b * 4, this.q, c * 4); this.below(c); return t;
  }
  arm(s, t, pole, hq, stay) { return this.limb(...(s ? [30, 31, 32] : [7, 8, 9]), t, pole, hq, stay); }
  leg(s, t, pole, hq, stay) { return this.limb(...(s ? [48, 49, 50] : [25, 26, 27]), t, pole, hq, stay); }
  fist(s, k = 1) { const f = s ? 33 : 10, o = s ? 15 : 0; for (let i = 0; i < 15; i++) { const j = (f + i) * 4, a = [...this.q.subarray(j, j + 4)]; this.q.set(qs(a, FIST(this.w.fem, o + i), k), j); } }
  soft(s, k = 1) { const f = s ? 33 : 10, o = s ? 15 : 0; for (let i = 0; i < 15; i++) { const j = (f + i) * 4, a = [...this.q.subarray(j, j + 4)]; this.q.set(qs(a, SOFT(this.w.fem, o + i), k), j); } }
  // close a hand round a stick through point p; the thumb is towards ax
  grip(s, p, ax, { away = null, pole = null, stay = 1, fist = 1, deep = .030 } = {}) {
    const h = this.w.hands[s], S = this.at(s ? 30 : 7), k = this.s, side = qv(this.rot, [s ? -1 : 1, 0, 0]); let f = away || sub(p, sum(sum(S, [0, -.30 * k, 0]), side, .12 * k)); f = nor(sum(f, ax, -dot(f, ax))); const n = cross(f, ax), q = qm(basis(f, ax, n), h.fr), palm = qv(q, h.pn), t = sum(sum(p, f, -h.L * .92 * k), palm, -deep * k);
    if (fist) this.fist(s, fist); return this.arm(s, t, pole || sum(sum(side, [0, -1.1, 0]), qv(this.rot, [0, 0, -1]), .35), q, stay);
  }
  look(t, k = 1, most = 1.0) { const q = this.turn(5), f = qv(q, this.w.fwd), d = nor(sub(t, sum(this.at(5), [0, .08 * this.s, 0]))); let r = between(f, d), a = 2 * Math.acos(clamp(Math.abs(r[3]), 0, 1)); const m = Math.min(a, most) / (a || 1) * k; r = qs([0, 0, 0, 1], r, m); this.put(5, qm(r, q)); this.below(5); }
  mouth() { return sum(this.at(5), qv(this.turn(5), this.w.mouth), this.s); }
  skin() {
    const { gq, gp, B, w: { rq, rp }, s } = this;
    for (let i = 0; i < NB; i++) { const a = i * 4, x = gq[a], y = gq[a + 1], z = gq[a + 2], w = gq[a + 3], X = -rq[a], Y = -rq[a + 1], Z = -rq[a + 2], W = rq[a + 3], qx = w * X + x * W + y * Z - z * Y, qy = w * Y - x * Z + y * W + z * X, qz = w * Z + x * Y - y * X + z * W, qw = w * W - x * X - y * Y - z * Z, o = i * 12, r = i * 3, tx = rp[r], ty = rp[r + 1], tz = rp[r + 2];
      const m0 = (1 - 2 * (qy * qy + qz * qz)) * s, m1 = 2 * (qx * qy - qz * qw) * s, m2 = 2 * (qx * qz + qy * qw) * s, m4 = 2 * (qx * qy + qz * qw) * s, m5 = (1 - 2 * (qx * qx + qz * qz)) * s, m6 = 2 * (qy * qz - qx * qw) * s, m8 = 2 * (qx * qz - qy * qw) * s, m9 = 2 * (qy * qz + qx * qw) * s, m10 = (1 - 2 * (qx * qx + qy * qy)) * s;
      B[o] = m0; B[o + 1] = m1; B[o + 2] = m2; B[o + 3] = gp[r] - (m0 * tx + m1 * ty + m2 * tz); B[o + 4] = m4; B[o + 5] = m5; B[o + 6] = m6; B[o + 7] = gp[r + 1] - (m4 * tx + m5 * ty + m6 * tz); B[o + 8] = m8; B[o + 9] = m9; B[o + 10] = m10; B[o + 11] = gp[r + 2] - (m8 * tx + m9 * ty + m10 * tz); }
  }
  light() { const g = this.gp; air(g[6], g[7], g[8], this.A, this.F); }
  show(on) { if (on === this.on) return; this.on = on; this.m.visible = on; if (this.c) this.c.visible = on; }
  gone() { LIVE.delete(this); ALL.delete(this); HURT.delete(this); scene.remove(this.m); this.c && casts.remove(this.c); this.m.material.dispose(); this.c?.material.dispose(); }
}
const QA = new Float32Array(NB * 4), QB = new Float32Array(NB * 4), TMP = new Float32Array(4), TA = [0, 0, 0], TB = [0, 0, 0];
const blend = (o, i, a, b, t) => { const s = a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3] < 0 ? -t : t, r = 1 - t, x = a[i] * r + b[i] * s, y = a[i + 1] * r + b[i + 1] * s, z = a[i + 2] * r + b[i + 2] * s, w = a[i + 3] * r + b[i + 3] * s, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l; };
const pick = (o, i, d, a, b, k) => { const s = d[a] * d[b] + d[a + 1] * d[b + 1] + d[a + 2] * d[b + 2] + d[a + 3] * d[b + 3] < 0 ? -k : k, r = 1 - k, x = d[a] * r + d[b] * s, y = d[a + 1] * r + d[b + 1] * s, z = d[a + 2] * r + d[b + 2] * s, w = d[a + 3] * r + d[b + 3] * s, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l; };
function take(m, q, t) {                                                 // one moment of a movement
  const { n, fps, nf } = m.c; let f = m.once ? clamp(m.t * fps, 0, n - 1.001) : (m.t * fps) % n; if (f < 0) f += n; const i = f | 0, k = f - i, j = m.once ? Math.min(n - 1, i + 1) : (i + 1) % n; for (let e = 0; e < 22; e++) pick(q, BODY[e] * 4, m.b, (i * 22 + e) * 4, (j * 22 + e) * 4, k);
  const g = f / 4, a = Math.min(nf - 1, g | 0), b = (a + 1) % nf, r = g - a; for (let e = 0; e < 30; e++) pick(q, FING[e] * 4, m.f, (a * 30 + e) * 4, (b * 30 + e) * 4, clamp(r, 0, 1)); for (let e = 0; e < 3; e++) t[e] = mix(m.tr[i * 3 + e], m.tr[j * 3 + e], k) / 8000;
}

// ---------------------------------------------------------------- things: what they hold, ride, climb
export class Thing {
  constructor(n, { shade = true, pic = null, g = -1 } = {}) {
    const h = TH.things[n]; if (!h) throw Error('no thing ' + n); this.n = n; this.mx = new T.Matrix4(); this.A = new Float32Array(15); this.F = new Float32Array([1, 1, g >= 0 ? 1 : 0]); this.K = new T.Vector3(1, 1, 1); if (!h.geo) { const q = new T.BufferGeometry(), at = (k, s, nm) => q.setAttribute(k, new T.BufferAttribute(TD[n + '.' + k], s, !!nm)); at('tp', 4); at('tn', 4, 1); at('tu', 2); at('ta', 4); at('tc', 4, 1); q.setIndex(new T.BufferAttribute(TD[n + '.i'], 1)); h.geo = q; }
    const u = { uM: { value: this.mx }, uA: { value: this.A }, uF: { value: this.F }, uK: { value: this.K }, uPic: { value: pic || Thing.pic || null }, uGU: { value: g >= 0 ? U.gU.value[g] : ZERO }, uGV: { value: g >= 0 ? U.gV.value[g] : ZERO }, uGW: { value: g >= 0 ? U.gW.value[g] : ZERO }, ...(this.hu = holes_()) }; if (g < 0 && shade) LIVE.add(this); this.m = new T.Mesh(h.geo, C.mat(GL.thingV, GL.thingF, { side: T.DoubleSide }, u)); this.m.frustumCulled = false; this.m.matrixAutoUpdate = false; this.m.visible = false; scene.add(this.m); if (shade) { this.c = new T.Mesh(h.geo, C.mat(GL.thingS, GL.flatD, { side: T.DoubleSide }, u)); this.c.frustumCulled = false; this.c.matrixAutoUpdate = false; this.c.visible = false; casts.add(this.c); } this.p = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.want = true; this.fresh = true; this.k = [1, 1, 1];
  }
  set(p, q = this.q, k) { this.p = p; this.q = q; if (k) this.k = typeof k === 'number' ? [k, k, k] : k; this.mx.compose(V1.set(...p), Q1.set(...q), V2.set(...this.k)); if (this.fresh) { this.fresh = false; this.show(this.want); } return this; }
  light(p = this.p) { air(p[0], p[1], p[2], this.A, this.F); return this; }
  paint(c) { this.K.set(...c.map(v => v ** 1.6)); return this; }
  as(b) { this.A.set(b.A); this.F[0] = b.F[0]; this.F[1] = b.F[1]; const on = this.want !== false && !this.fresh && b.F[1] > .03; this.m.visible = on; if (this.c) this.c.visible = on; return this; }
  show(on) { this.want = on; on = on && !this.fresh; this.m.visible = on; if (this.c) this.c.visible = on; return this; }
  gone() { LIVE.delete(this); ALL.delete(this); HURT.delete(this); scene.remove(this.m); this.c && casts.remove(this.c); this.m.material.dispose(); this.c?.material.dispose(); }
}
let V1, V2, Q1, ZERO;
export const stick = (t, a, b) => { const d = sub(b, a), l = len(d); t.set(a, between([0, 1, 0], [d[0] / l, d[1] / l, d[2] / l]), [1, l, 1]); return t; };        // a thing one metre long, stretched between two points
export const yaw = a => qa(0, 1, 0, a);

// ---------------------------------------------------------------- soft shadows on the ground, smoke
const BN = 72, blobs = []; let blobG; export function blob(x, y, z, a, sx, sz, k) { if (blobs.length < BN) blobs.push([x, y, z, a, sx, sz, k]); }
const PN = 220, puffs = []; let puffG; export function puff(p, { v = [0, .25, 0], s = .03, grow = .16, life = 2.6, k = .35, c = .93, drag = .6, g = 0 } = {}) { if (puffs.length < PN) puffs.push({ p: [...p], v: [...v], s, grow, life, k, c, t: 0, r: Math.random() * 9, drag, g }); }
function haze(dt) {
  let n = 0; for (const [x, y, z, a, sx, sz, k] of blobs) { blobG.attributes.i.setXYZW(n, x, y, z, a); blobG.attributes.s.setXYZW(n, sx, sz, k, 0); n++; } blobG.instanceCount = n; blobG.attributes.i.needsUpdate = blobG.attributes.s.needsUpdate = true; blobs.length = 0; n = 0;
  for (let i = puffs.length - 1; i >= 0; i--) { const q = puffs[i]; q.t += dt; if (q.t > q.life) { puffs.splice(i, 1); continue; } if (q.g) { q.v[1] -= q.g * dt; for (let e = 0; e < 3; e++) q.p[e] += q.v[e] * dt; continue; } const d = Math.exp(-q.drag * dt); q.v[0] = q.v[0] * d + (Math.sin(q.t * 2.1 + q.r) * .05 + .02) * dt; q.v[1] = mix(.16, q.v[1], d); q.v[2] *= d; for (let e = 0; e < 3; e++) q.p[e] += q.v[e] * dt; }
  const ey = C.U.uEye.value; for (const q of puffs) q.far = (q.p[0] - ey.x) ** 2 + (q.p[2] - ey.z) ** 2; puffs.sort((a, b) => b.far - a.far); for (const q of puffs) { const f = q.t / q.life; puffG.attributes.i.setXYZW(n, ...q.p, q.s + q.grow * Math.sqrt(q.t)); puffG.attributes.c.setXYZW(n, q.g ? q.k * (1 - f * f * .6) : q.k * Math.min(1, q.t * 9) * (1 - f) * (1 - f), q.r, q.c, 0); n++; } puffG.instanceCount = n; puffG.attributes.i.needsUpdate = puffG.attributes.c.needsUpdate = true;
}
const quads = (n, a, V, F, order, o) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('v', new T.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setIndex(new T.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1)); for (const k of a) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.instanceCount = 0; const m = new T.Mesh(g, C.mat(V, F, { transparent: true, depthWrite: false, side: T.DoubleSide, ...o })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = order; scene.add(m); return g; };

// ---------------------------------------------------------------- the shape of the ground
export const across = (x, z) => local(x, z)[1];                               // how far you are from the houses
export function ground(x, z) {
  if (x > -2.15 && x < .78 && z < -2.0 && z > -9) { const n = Math.floor((-z - 2.05) / .42) + 1; return clamp(n, 0, 6) * .167; }
  if (x > 14 && x < 27.4 && z > -18 && z < 6) { if (x < 15) return z > 3.24 ? -.14 : 0; if (x < 24) return z > (x < 16.4 ? 3.2 + (x - 15) * 1.071 : x < 22.6 ? 4.7 : 4.7 - (x - 22.6) * .929) + .04 ? -.14 : 0; if (x < 26.5) return x > 25.45 && z > 1.4 + (26.5 - x) * .981 && z < 3.04 ? 0 : -.14; return z > 3.2 ? -.14 : 0; }
  const [s, d] = local(x, z); if (d > 12.4) return 0; if (d < 3.4) { const q = inStreet(x, z); if (q) { const [S, u, v] = q; if (v < -20.75) return 0; if (v < -14.2) return -.14; const e = v > 1 ? 1.35 - (v - 1) * .5 : 1.35; return u < e || u > S.w - e ? 0 : -.14; } }
  return d > kerb(s) + .04 ? -.14 : 0; }

// ---------------------------------------------------------------- everyone, every frame
export const folk = []; let VPM; const PL = new Float32Array(20);                       // is it in the picture?
export const seen = (p, r) => { for (let i = 0; i < 20; i += 4) if (PL[i] * p[0] + PL[i + 1] * p[1] + PL[i + 2] * p[2] + PL[i + 3] < -r) return false; return true; };
function look() { const m = VPM.multiplyMatrices(C.cam.projectionMatrix, C.cam.matrixWorldInverse).elements; [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1]].forEach(([a, s], i) => { const p = [0, 1, 2, 3].map(j => m[j * 4 + 3] + s * m[j * 4 + a]), l = Math.hypot(p[0], p[1], p[2]) || 1; for (let j = 0; j < 4; j++) PL[i * 4 + j] = p[j] / l; }); }
function all(dt, t) { look(); for (const f of folk) f(dt, t); HURT.size && heal(dt); haze(dt); }
// walking on real ground: feet follow steps and kerbs
export function plant(B, root) { for (const s of [0, 1]) { const f = B.at(s ? 50 : 27), g = ground(f[0], f[2]) - root; if (Math.abs(g) < .004) continue; const q = B.turn(s ? 50 : 27); B.leg(s, [f[0], f[1] + g, f[2]], qv(B.rot, [0, .1, 1]), q); } }

export async function start(c) {
  C = c; ({ T, scene, casts, U, GL, H } = c); V1 = new T.Vector3(); ZERO = new T.Vector4(); V2 = new T.Vector3(); Q1 = new T.Quaternion(); VPM = new T.Matrix4();
  const [a, b, d] = await Promise.all([C.unzip('people.bin?v=4'), C.unzip('moves.bin?v=4'), C.unzip('things.bin?v=25')]); [PH, PD] = C.parts(a); [MH, MD] = C.parts(b); [TH, TD] = C.parts(d); PAR = PH.par; BODY = MH.body; FING = MH.fing;
  KIDS = PAR.map((_, i) => { const o = []; for (let j = i + 1; j < NB; j++) { let p = PAR[j]; while (p > i) p = PAR[p]; if (p === i) o.push(j); } return o; });
  const hand = k => { const d = MD['hand.' + k], o = []; for (let i = 0; i < 30; i++) o.push(qn([d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3]])); return o; }, F = { m: hand('mfist'), f: hand('ffist') }, S = { m: hand('msoft'), f: hand('fsoft') }; FIST = (f, i) => (f ? F.f : F.m)[i]; SOFT = (f, i) => (f ? S.f : S.m)[i];
  [AX, AY, AZ] = H.air; SA = AX[1] - AX[0]; AIR = C.D.air; Thing.pic = U.uArt.value; blobG = quads(BN, ['i', 's'], GL.blobV, GL.blobF, 1, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 }); puffG = quads(PN, ['i', 'c'], GL.puffV, GL.puffF, 9, {});
  C.every(all); C.people = { ALL, dig, HURT, LIVE, who, Body, Thing, folk, WHO, TH, puffs }; const life = await import('./life.js?v=25'), cars = await import('./cars.js?v=25'), crew = await import('./crew.js?v=25'); await Promise.all([life.start(C), crew.start(C), cars.start(C)]); C.alive = true;
}
export { who };
export const moves = () => MH.clips;
