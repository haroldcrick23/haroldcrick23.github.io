import * as T from './three.js?v=3';
import { PAGES } from './pages.js?v=3';

/* ---------- Things you can change ---------- */
const SHEETS      = 100;             // 100 sheets, 200 pages
const TRICK_EVERY = [5, 9];          // the knife comes out after this many pages, at random
const TRICK_IDLE  = [14, 28];        // or after this many seconds of nothing happening
const HOW_MANY    = [2, 4];          // tricks in a row, picked at random

/* ---------- Units: one is ten centimeters ---------- */
const W = 1.84, H = 2.47, THICK = .115, BOARD = .022, R_CORNER = .085, PI = Math.PI, G = 98;
const { Vector3: V3, Quaternion: Q4, Matrix4: M4 } = T;
const v3 = (x = 0, y = 0, z = 0) => new V3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, ease5 = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); }, rand = ([a, b]) => a + (b - a) * Math.random(), pick = (a) => a[Math.floor(Math.random() * a.length)];
const key = (t, ...a) => { if (t <= a[0]) return a[1]; for (let i = 2; i < a.length; i += 2) if (t < a[i]) return mix(a[i - 1], a[i + 1], ease((t - a[i - 2]) / (a[i] - a[i - 2]))); return a[a.length - 1]; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const canvas = document.getElementById('book');
let renderer; try { renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { document.body.classList.add('plain'); throw e; }
renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.setClearColor(0xffffff, 0);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1, .2, 30), loader = new T.TextureLoader();
const load = (n, color) => loader.loadAsync('notebook/' + n + '?v=2').then((t) => { if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; });

/* ---------- Light: a tall window up and to the left, a white room all around ---------- */
{ const room = new T.Scene(), box = (x, y, z, w, h, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c, c, c), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.add(new T.Mesh(new T.SphereGeometry(12, 24, 12), new T.MeshBasicMaterial({ color: new T.Color(.40, .41, .43), side: T.BackSide })));
  box(-6, 6, 4, 5, 5, 9); box(7, 3, 3, 1.2, 6, 6); box(0, 8, -3, 8, 1.2, 7); box(0, -7, 0, 12, 12, .45); box(5, 6, -6, 2, 3, 4); box(1.5, 1, 8, 3, 2, .05); box(-8, 0, -2, 1, 6, 4);
  const p = new T.PMREMGenerator(renderer); scene.environment = p.fromScene(room, .02).texture; scene.environmentIntensity = .60; p.dispose(); }
const sun = new T.DirectionalLight(0xfff8ee, 2.3); sun.position.set(-3.2, 4.6, .6); sun.target.position.set(.1, -.2, -4.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.bias = -.0006; sun.shadow.normalBias = .014;
Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 2.9, bottom: -2.9, near: 1, far: 13 }); scene.add(sun, sun.target);
const fill = new T.DirectionalLight(0xe8f0ff, .35); fill.position.set(4, 1, 3); fill.target = sun.target; scene.add(fill);

/* ---------- Paper ---------- */
const PW = 1400, PH = Math.round(PW * H / W);
const grainy = (() => { const c = document.createElement('canvas'); c.width = PW; c.height = PH; const x = c.getContext('2d'); x.fillStyle = '#fffefb'; x.fillRect(0, 0, PW, PH); const im = x.getImageData(0, 0, PW, PH), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 7; d[i] += n; d[i + 1] += n; d[i + 2] += n; } x.putImageData(im, 0, 0); return c; })();
function rule(x) {                                                   // wide ruled, blue lines, one red margin
  const cm = PW / 18.4; x.lineWidth = 2.5; x.strokeStyle = 'rgba(92,140,200,.70)'; for (let y = 3.1 * cm; y < PH - .7 * cm; y += .87 * cm) { x.beginPath(); x.moveTo(0, y); x.lineTo(PW, y); x.stroke(); }
  x.strokeStyle = 'rgba(222,86,100,.72)'; x.lineWidth = 2.7; x.beginPath(); x.moveTo(3.1 * cm, 0); x.lineTo(3.1 * cm, PH); x.stroke(); }
const asTexture = (c) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const sheetOf = (draw) => { const c = document.createElement('canvas'); c.width = PW; c.height = PH; const x = c.getContext('2d'); x.drawImage(grainy, 0, 0); draw(x); return asTexture(c); };
const blank = sheetOf(rule), bare = sheetOf(() => {}), drawn = new Map();
function page(n) {                                                   // the picture for page n
  const p = PAGES[n]; if (!p || n < 1 || n > SHEETS * 2) return n < 1 || n > SHEETS * 2 ? bare : blank; if (drawn.has(n)) return drawn.get(n);
  const t = sheetOf((x) => { if (!p.image || p.ruled) rule(x); if (p.text) { const cm = PW / 18.4; x.fillStyle = '#22242c'; x.font = `${.62 * cm}px "Bradley Hand", "Segoe Print", cursive`; p.text.split('\n').forEach((l, i) => x.fillText(l, 3.4 * cm, (3.1 + .87 * i - .14) * cm)); } });
  drawn.set(n, t); if (p.image) { const im = new Image(); im.onload = () => { const x = t.image.getContext('2d'), k = Math.max(PW / im.width, PH / im.height); if (p.ruled) x.drawImage(im, 0, 0, PW, PH); else x.drawImage(im, (PW - im.width * k) / 2, (PH - im.height * k) / 2, im.width * k, im.height * k); t.needsUpdate = true; }; im.src = p.image; } return t; }

const paperMat = (side) => { const m = new T.MeshStandardMaterial({ map: blank, roughness: .94, side, shadowSide: T.DoubleSide, envMapIntensity: 1.25, emissive: 0xfffaf0, emissiveIntensity: .07 }); return m; };
const halfAt = (s) => { const d = s - (W - R_CORNER); return d <= 0 ? H / 2 : H / 2 - R_CORNER + Math.sqrt(Math.max(0, R_CORNER * R_CORNER - d * d)); };

/* ---------- The body of the book ----------
   Two stiff covers hinged at the spine, each with its stack of sheets. x runs across the open book, y out of the page, z down the page.
   Both halves have weight. A hand holds a half up; without one it drops, swings, and hangs from the spine */
let turned = -1;                                                     // sheets lying on the left. -1: the cover is closed
const half = () => ({ a: .10, v: 0, grip: 1, want: 1 });              // angle of the half, how fast it is moving, how firmly it is held
const body = { f: 0, open: 0, R: half(), L: half(), roll: 0, rollV: 0, nod: 0, nodV: 0, sag: 0, sagV: 0, away: 0, m: new M4(), mir: new M4(), inv: new M4(), shake: 0 };
const share = () => clamp(turned / SHEETS), REST = .115;
const gutter = () => THICK * (1 - Math.min(.74, 2.6 * Math.min(body.f, 1 - body.f)) * body.open);
const side = { R: { sg: 1 }, L: { sg: -1 } };
function profile(s, h, gn, bul) { const e = Math.exp(-s / .11), u = s / .30; return h + (gn - h) * e + bul * u * Math.exp(1 - u); }
function setSides() {
  const g = gutter(); for (const k of ['R', 'L']) { const o = side[k], b = body[k]; o.a = b.a; o.h = THICK * (k === 'R' ? 1 - body.f : body.f); o.dx = Math.cos(b.a); o.dy = Math.sin(b.a); o.gd = g * o.dy; o.gn = g * o.dx; o.bul = .050 * body.open * Math.min(1, o.h / .03) * (.6 + .4 * o.h / THICK); } }
const onSide = (o, s, lift = 0) => { const e = Math.exp(-s / .11), n = profile(s, o.h, o.gn, o.bul) + lift, d = s + o.gd * e; return [o.dx * d - o.dy * n, o.dy * d + o.dx * n]; };       // a point on the open page, seen from its own side
function swing(b, k, dt) {                                           // one half on its hinge
  const other = k === 'R' ? body.L : body.R, g = b.grip, free = -.70 - .12 * (k === 'R' ? 1 - body.f : body.f), w1 = 26, w0 = 8.6; let acc = g * (w1 * w1 * (REST - b.a) - 2 * .9 * w1 * b.v) + (1 - g) * (w0 * w0 * (free - b.a) - 2 * .13 * w0 * b.v); if (b.a < free - .35) acc += (free - .35 - b.a) * 900 - 14 * b.v; b.v += acc * dt; b.a += b.v * dt; }
function moveBody(dt, T_) {
  const R = body.R, L = body.L, n = 4, h = dt / n; for (const b of [R, L]) b.grip += (b.want - b.grip) * (1 - Math.exp(-dt * (b.want > b.grip ? 11 : 26)));
  for (let i = 0; i < n; i++) { if (body.open > .5) { swing(R, 'R', h); swing(L, 'L', h); } else { R.v = L.v = 0; R.a = mix(R.a, 0, 1 - Math.exp(-h * 12)); L.a = mix(L.a, REST, 1 - Math.exp(-h * 12)); }
    const lose = body.open > .5 ? (1 - R.grip) - (1 - L.grip) : (1 - R.grip) * .55, any = Math.max(1 - R.grip, 1 - L.grip);      // the hand left behind twists under the weight
    body.rollV += (46 * (.20 * lose - body.roll) - 2 * .30 * 6.8 * body.rollV) * h - (R.v - L.v) * .10 * h * 6; body.roll += body.rollV * h; body.nodV += (60 * (.13 * any - body.nod) - 2 * .34 * 7.7 * body.nodV) * h; body.nod += body.nodV * h; body.sagV += (70 * (.17 * any - body.sag) - 2 * .36 * 8.4 * body.sagV) * h; body.sag += body.sagV * h; }
  body.away = mix(body.away, state.trick ? 1 : 0, 1 - Math.exp(-dt * 4));
  const br = calm ? 0 : 1, breath = Math.sin(T_ * 1.25), side_ = body.R.grip < body.L.grip ? -1 : 1, piv = v3(body.open > .5 ? side_ * 1.25 : (side_ < 0 ? .1 : W), 0, .72);
  const q = new Q4().setFromEuler(new T.Euler(view.tilt + .012 * br * breath + .006 * br * Math.sin(T_ * .7) + eye.y * .02, eye.x * .035, .010 * br * Math.sin(T_ * .53 + 1), 'YXZ')), at = v3(-W / 2 * (1 - ease(body.open)) + .010 * br * Math.sin(T_ * .61), view.y - body.sag + .016 * br * breath, -view.d + .02 * br * Math.sin(T_ * .9) - .25 * body.away);
  const local = new M4().makeTranslation(piv.x, piv.y, piv.z).multiply(new M4().makeRotationFromEuler(new T.Euler(body.nod, -body.roll, 0))).multiply(new M4().makeTranslation(-piv.x, -piv.y, -piv.z));
  body.m.compose(at, q, v3(1, 1, 1)).multiply(local); const S = new M4().makeScale(-1, 1, 1); body.mir.copy(S).multiply(body.m).multiply(S); body.inv.copy(body.m).invert(); bookGroup.matrix.copy(body.m); bookGroup.matrixAutoUpdate = false; bookGroup.updateMatrixWorld(true); setSides(); }
const bookGroup = new T.Group(); scene.add(bookGroup);

/* ---------- Sheets of paper ---------- */
const NS = 38, NZ = 12, SS = Array.from({ length: NS + 1 }, (_, i) => i <= 28 ? (W - R_CORNER) * Math.pow(i / 28, 1.25) : W - R_CORNER + R_CORNER * Math.sin((i - 28) / 10 * PI / 2));
function sheetGeometry() {
  const g = new T.BufferGeometry(), n = (NS + 1) * (NZ + 1), uv = new Float32Array(n * 2), ix = [];
  for (let i = 0; i <= NS; i++) for (let j = 0; j <= NZ; j++) { const k = i * (NZ + 1) + j; uv[k * 2] = SS[i] / W; uv[k * 2 + 1] = 1 - (.5 + (j / NZ * 2 - 1) * halfAt(SS[i]) / H); if (i < NS && j < NZ) { const a = k, b = k + 1, c = k + NZ + 1, d = c + 1; ix.push(a, b, d, a, d, c); } }
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(ix); return g; }
const mirrored = (g) => { const m = new T.BufferGeometry(); m.setAttribute('position', g.attributes.position); m.setAttribute('normal', g.attributes.normal); const u = g.attributes.uv.array.slice(); for (let i = 0; i < u.length; i += 2) u[i] = 1 - u[i]; m.setAttribute('uv', new T.BufferAttribute(u, 2)); m.setIndex(g.index); return m; };

/* A loose sheet, simulated: rows of little links that cannot stretch, bend only a little, weigh something, and push air.
   It is sewn in at the spine, rests on whatever is under it, and goes where a thumb takes it */
const CN = 18, CR = 5, CL = W / CN;
class Leaf {
  constructor() { this.g = sheetGeometry(); this.g.computeVertexNormals(); this.g2 = mirrored(this.g); this.front = new T.Mesh(this.g, paperMat(T.FrontSide)); this.back = new T.Mesh(this.g2, paperMat(T.BackSide)); this.group = new T.Group(); this.group.add(this.front, this.back); for (const m of [this.front, this.back]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } this.back.castShadow = false; this.group.visible = false; bookGroup.add(this.group);
    this.p = new Float32Array((CN + 1) * CR * 2); this.o = new Float32Array(this.p.length); this.live = false; this.pin = null; this.acc = 0; }
  put(sheet, from) { this.sheet = sheet; this.front.material.map = page(sheet * 2 + 1); this.back.material.map = page(sheet * 2 + 2); this.group.visible = this.live = true; this.age = 0; this.calmFor = 0; this.pin = null; this.goal = 0; const o = side[from]; for (let j = 0; j < CR; j++) for (let i = 0; i <= CN; i++) { const [x, y] = onSide(o, i * CL, .003), k = (j * (CN + 1) + i) * 2; this.p[k] = this.o[k] = x * o.sg; this.p[k + 1] = this.o[k + 1] = y; } }
  step(dt, grav) {
    const p = this.p, o = this.o, row = CN + 1, g0 = gutter(), gx = grav.x, gy = grav.y;
    for (let j = 0; j < CR; j++) for (let i = 1; i <= CN; i++) { const k = (j * row + i) * 2, a = k - 2; let vx = (p[k] - o[k]) / dt, vy = (p[k + 1] - o[k + 1]) / dt; let tx = p[k] - p[a], ty = p[k + 1] - p[a + 1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; let vt = vx * tx + vy * ty, vn = -vx * ty + vy * tx; const u = i / CN; vn *= Math.exp(-dt * (7.5 + 5 * u)); vt *= Math.exp(-dt * 1.6); vx = vt * tx - vn * ty; vy = vt * ty + vn * tx; vx += (gx + this.goal * 26 * u) * dt; vy += gy * dt; const sp = Math.hypot(vx, vy), m = sp > 26 ? 26 / sp : 1; o[k] = p[k]; o[k + 1] = p[k + 1]; p[k] += vx * m * dt; p[k + 1] += vy * m * dt; }
    for (let j = 0; j < CR; j++) { const k = j * row * 2; p[k] = o[k] = 0; p[k + 1] = o[k + 1] = g0 + .002; }
    for (let it = 0; it < 9; it++) {
      if (this.pin) { const P = this.pin, fj = clamp((P.z / H + .5) * (CR - 1), 0, CR - 1), fi = clamp(P.s / CL, 1, CN); let px = P.x, py = P.y - g0; const far = Math.hypot(px, py), most = P.s * .992; if (far > most) { px *= most / far; py *= most / far; } py += g0; const j0 = Math.min(CR - 2, Math.floor(fj)), i0 = Math.min(CN - 1, Math.floor(fi)), a = fj - j0, b = fi - i0, ws = [(1 - a) * (1 - b), (1 - a) * b, a * (1 - b), a * b], ks = [[j0, i0], [j0, i0 + 1], [j0 + 1, i0], [j0 + 1, i0 + 1]].map(([j, i]) => (j * row + i) * 2); let cx = 0, cy = 0, w2 = 0; ks.forEach((k, n) => { cx += p[k] * ws[n]; cy += p[k + 1] * ws[n]; w2 += ws[n] * ws[n]; }); ks.forEach((k, n) => { p[k] += (px - cx) * ws[n] / w2; p[k + 1] += (py - cy) * ws[n] / w2; }); }
      for (let j = 0; j < CR; j++) { const b = j * row * 2;
        for (let i = 1; i < CN; i++) { const k = b + i * 2, mx = (p[k - 2] + p[k + 2]) / 2 - p[k], my = (p[k - 1] + p[k + 3]) / 2 - p[k + 1], s = i < 2 ? .02 : .20; p[k] += mx * s; p[k + 1] += my * s; if (i > 1) { p[k - 2] -= mx * s / 2; p[k - 1] -= my * s / 2; } p[k + 2] -= mx * s / 2; p[k + 3] -= my * s / 2; }      // paper would rather be flat
        for (let i = 1; i <= CN; i++) { const k = b + i * 2, a = k - 2; let dx = p[k] - p[a], dy = p[k + 1] - p[a + 1]; const l = Math.hypot(dx, dy) || 1e-6, e = (l - CL) / l; if (i === 1) { p[k] -= dx * e; p[k + 1] -= dy * e; } else { p[k] -= dx * e / 2; p[k + 1] -= dy * e / 2; p[a] += dx * e / 2; p[a + 1] += dy * e / 2; } } }
      for (let i = 2; i <= CN; i++) for (let j = 0; j < CR - 1; j++) { const a = (j * row + i) * 2, b = a + row * 2, dx = (p[b] - p[a]) * .16, dy = (p[b + 1] - p[a + 1]) * .16; p[a] += dx; p[a + 1] += dy; p[b] -= dx; p[b + 1] -= dy; }                                                                                       // and does not like to twist
      for (const o_ of [side.R, side.L]) for (let j = 0; j < CR; j++) for (let i = 1; i <= CN; i++) { const k = (j * row + i) * 2, x = p[k] * o_.sg, y = p[k + 1], s = x * o_.dx + y * o_.dy, n = -x * o_.dy + y * o_.dx; if (s > .01 && s < W * 1.06 && n > -.45) { const need = profile(s, o_.h, o_.gn, o_.bul) + .002; if (n < need) { const d = need - n; p[k] += -o_.dy * d * o_.sg; p[k + 1] += o_.dx * d; const fx = (p[k] - o[k]) * .10, fy = (p[k + 1] - o[k + 1]) * .10; o[k] += fx; o[k + 1] += fy; } } } }
  }
  run(dt) { const n = Math.max(2, Math.round(dt / .0032)); for (let i = 0; i < n; i++) { if (this.pin && this.pin0) { } this.step(dt / n, grav); } this.age += dt; }
  settled(k) { const o = side[k], row = CN + 1; let off = 0, v = 0; for (let j = 0; j < CR; j++) for (let i = 4; i <= CN; i += 2) { const q = (j * row + i) * 2, x = this.p[q] * o.sg, y = this.p[q + 1], s = x * o.dx + y * o.dy, n = -x * o.dy + y * o.dx; off = Math.max(off, s > 0 ? Math.abs(n - profile(Math.max(s, 0), o.h, o.gn, o.bul)) : 9); v = Math.max(v, Math.hypot(this.p[q] - this.o[q], this.p[q + 1] - this.o[q + 1])); } return off; }
  draw() {
    const P = this.g.attributes.position.array, row = CN + 1, p = this.p, cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), tmp = this.tmp ??= new Float32Array(CR * 2);
    for (let i = 0; i <= NS; i++) { const f = clamp(SS[i] / CL, 0, CN - 1e-4), a = Math.floor(f), t = f - a; for (let j = 0; j < CR; j++) for (let c = 0; c < 2; c++) { const q = (n) => { if (n < 0) return 2 * p[(j * row) * 2 + c] - p[(j * row + 1) * 2 + c]; if (n > CN) return 2 * p[(j * row + CN) * 2 + c] - p[(j * row + CN - 1) * 2 + c]; return p[(j * row + n) * 2 + c]; }; tmp[j * 2 + c] = cr(q(a - 1), q(a), q(a + 1), q(a + 2), t); }
      for (let j = 0; j <= NZ; j++) { const z = (j / NZ * 2 - 1) * halfAt(SS[i]), fz = clamp((z / H + .5) * (CR - 1), 0, CR - 1 - 1e-4), b = Math.floor(fz), u = fz - b, k = (i * (NZ + 1) + j) * 3; for (let c = 0; c < 2; c++) { const q = (n) => n < 0 ? 2 * tmp[c] - tmp[2 + c] : n >= CR ? 2 * tmp[(CR - 1) * 2 + c] - tmp[(CR - 2) * 2 + c] : tmp[n * 2 + c]; P[k + c] = cr(q(b - 1), q(b), q(b + 1), q(b + 2), u); } P[k + 2] = z; } }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals(); this.g2.attributes.normal.needsUpdate = true; }
}
const grav = v3();

/* The sheets lying still, as two solid stacks */
class Stack {
  constructor(k) {
    this.k = k; const right = k === 'R'; this.g = sheetGeometry(); this.g.computeVertexNormals(); this.top = new T.Mesh(right ? this.g : mirrored(this.g), paperMat(right ? T.FrontSide : T.BackSide)); this.top.receiveShadow = this.top.castShadow = true; this.top.frustumCulled = false; bookGroup.add(this.top);
    const c = document.createElement('canvas'); c.width = 64; c.height = 400; const x = c.getContext('2d'); for (let y = 0; y < 400; y++) { const d = y % 4 === 0 ? 66 : y % 4 === 1 ? 18 : 0, v = 226 + Math.random() * 22 - d; for (let q = 0; q < 64; q += 8) { const w = v + (Math.random() - .5) * 16; x.fillStyle = `rgb(${w},${w - 3},${w - 11})`; x.fillRect(q, y, 8, 1); } } const t = asTexture(c); t.wrapS = T.RepeatWrapping; t.repeat.x = 6;
    this.loop = []; for (let i = 0; i <= NS; i++) this.loop.push([i, 0]); for (let j = 1; j <= NZ; j++) this.loop.push([NS, j]); for (let i = NS - 1; i >= 0; i--) this.loop.push([i, NZ]);
    const g = this.sg = new T.BufferGeometry(), L = this.loop.length, uv = this.suv = new Float32Array(L * 4), ix = []; for (let i = 0; i < L; i++) { uv.set([i / L, 1, i / L, 0], i * 4); if (i < L - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); } g.setAttribute('position', new T.BufferAttribute(new Float32Array(L * 6), 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(ix);
    this.sides = new T.Mesh(g, new T.MeshStandardMaterial({ map: t, roughness: .95, side: T.DoubleSide })); this.sides.castShadow = this.sides.receiveShadow = true; this.sides.frustumCulled = false; bookGroup.add(this.sides); }
  draw() {
    const o = side[this.k], some = o.h > .0004, p = this.g.attributes.position.array; this.top.visible = this.k === 'R' ? some || turned >= 0 : some && turned > 0; this.sides.visible = some && this.top.visible;
    for (let i = 0; i <= NS; i++) { const [x, y] = onSide(o, SS[i], .0008); for (let j = 0; j <= NZ; j++) { const k = (i * (NZ + 1) + j) * 3; p[k] = o.sg * x; p[k + 1] = y; p[k + 2] = (j / NZ * 2 - 1) * halfAt(SS[i]); } }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals(); this.top.geometry.attributes.normal.needsUpdate = true; if (!some) return;
    const q = this.sg.attributes.position.array, lean = .035 * body.open; this.loop.forEach(([i, j], k) => { const a = (i * (NZ + 1) + j) * 3, s = SS[i] + lean * o.h / THICK * Math.pow(SS[i] / W, 3), bx = (o.dx * s) * o.sg, by = o.dy * s; q.set([p[a], p[a + 1], p[a + 2], bx, by, p[a + 2]], k * 6); this.suv[k * 4 + 1] = 1; this.suv[k * 4 + 3] = 1 - Math.max(.02, o.h / THICK); }); this.sg.attributes.position.needsUpdate = this.sg.attributes.uv.needsUpdate = true; this.sg.computeVertexNormals(); }
}
/* The covers: stiff boards with rounded corners */
function board(outside, inside) {
  const g = new T.BufferGeometry(), P = [], U = [], ix = [], grp = []; const ring = []; const n = 8; ring.push([0, -H / 2]); for (let i = 0; i <= n; i++) { const a = -PI / 2 + i / n * PI / 2; ring.push([W - R_CORNER + Math.cos(a) * R_CORNER, -H / 2 + R_CORNER + Math.sin(a) * R_CORNER]); } for (let i = 0; i <= n; i++) { const a = i / n * PI / 2; ring.push([W - R_CORNER + Math.cos(a) * R_CORNER, H / 2 - R_CORNER + Math.sin(a) * R_CORNER]); } ring.push([0, H / 2]);
  const N = ring.length, face = (y, up) => { const b = P.length / 3; for (const [x, z] of ring) { P.push(x, y, z); U.push(up ? x / W : 1 - x / W, .5 - z / H); } const s = ix.length; for (let i = 1; i < N - 1; i++) up ? ix.push(b, b + i + 1, b + i) : ix.push(b, b + i, b + i + 1); grp.push([s, ix.length - s]); }; face(BOARD, true); face(0, false);
  const s = ix.length; for (let i = 0; i < N; i++) { const [x, z] = ring[i], [x2, z2] = ring[(i + 1) % N], b = P.length / 3; P.push(x, BOARD, z, x, 0, z, x2, 0, z2, x2, BOARD, z2); U.push(0, 0, 0, 0, 0, 0, 0, 0); ix.push(b, b + 3, b + 2, b, b + 2, b + 1); } grp.push([s, ix.length - s]);
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(ix); grp.forEach(([a, c], i) => g.addGroup(a, c, i)); g.computeVertexNormals(); const m = new T.Mesh(g, [outside, inside, new T.MeshStandardMaterial({ color: 0x1a1a1b, roughness: .8 })]); m.castShadow = m.receiveShadow = true; return m; }


/* ---------- Hands ---------- */
const FINGERS = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const HAND = {};                                                      // shared shape and skin
async function loadHands() {
  const [info, bin, map, nor, orm, smap, snor] = await Promise.all([fetch('notebook/hands.json?v=2').then((r) => r.json()), fetch('notebook/hands.bin?v=2').then((r) => r.arrayBuffer()), load('glove.webp', true), load('glove-n.webp'), load('glove-orm.webp'), load('sleeve.webp', true), load('sleeve-n.webp')]);
  const geo = (d) => { const g = new T.BufferGeometry(), take = (A, [o, n]) => new A(bin, o, n), q = take(Uint16Array, d.pos), p = new Float32Array(q.length / 4 * 3); for (let i = 0; i < p.length / 3; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = d.lo[k] + q[i * 4 + k] / 65535 * d.size[k];
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(take(Int8Array, d.nor), 4, true)); g.setAttribute('uv', new T.BufferAttribute(take(Uint16Array, d.uv), 2, true)); g.setIndex(new T.BufferAttribute(take(Uint16Array, d.index), 1)); if (d.joint) { g.setAttribute('skinIndex', new T.BufferAttribute(take(Uint8Array, d.joint), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(take(Uint8Array, d.weight), 4, true)); }
    const nn = new Float32Array(p.length), src = g.attributes.normal.array; for (let i = 0; i < p.length / 3; i++) for (let k = 0; k < 3; k++) nn[i * 3 + k] = src[i * 4 + k] / 127; g.setAttribute('normal', new T.BufferAttribute(nn, 3)); return g; };
  for (const t of [map, nor, orm]) t.flipY = true; smap.wrapS = snor.wrapS = T.RepeatWrapping; smap.flipY = snor.flipY = false;
  HAND.bones = info.bones; HAND.J = info.joints.map((j) => v3(...j)); HAND.at = (n) => HAND.J[info.bones.indexOf(n)]; HAND.geo = geo(info.hand); HAND.sleeve = geo(info.sleeve);
  HAND.skin = new T.MeshStandardMaterial({ map, normalMap: nor, aoMap: orm, roughnessMap: orm, roughness: 1, metalness: 0, normalScale: new T.Vector2(1, 1), envMapIntensity: 2.3 }); HAND.skin.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { float skin_ = texture2D(roughnessMap, vRoughnessMapUv).b; vec3 L_ = directionalLights[0].direction; float wrap_ = smoothstep(-.45, .35, dot(normal, L_)) * smoothstep(.75, .05, dot(normal, L_)); reflectedLight.directDiffuse += skin_ * wrap_ * vec3(.16, .035, .02) * diffuseColor.rgb; reflectedLight.indirectDiffuse *= mix(vec3(1.), vec3(1.10, .97, .93), skin_); }`).replace('#include <map_fragment>', `#include <map_fragment>\n  diffuseColor.rgb *= mix(vec3(1.), vec3(.95, 1.03, 1.07), texture2D(roughnessMap, vRoughnessMapUv).b);`).replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.;'); }; HAND.cloth = new T.MeshStandardMaterial({ map: smap, normalMap: snor, roughness: .86, envMapIntensity: 1.9, normalScale: new T.Vector2(.8, -.8), side: T.DoubleSide });
  HAND.chain = FINGERS.map((f) => (f === 'thumb' ? ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'] : ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']).map((k) => info.bones.indexOf(`${f}-${k}`)));
  HAND.axis = HAND.chain.map((c, i) => { const up = i ? v3(0, 1, 0) : v3(-.65, .45, .6).normalize(); return c.slice(0, 3).map((b, k) => { const d = HAND.J[c[k + 1]].clone().sub(HAND.J[b]).normalize(); return up.clone().addScaledVector(d, -up.dot(d)).normalize().cross(d).normalize(); }); }); }


/* How the fingers are held. Each finger: sideways, then how far each joint bends. The thumb: across the palm, under the palm, then its two joints */
const POSE = {
  hold:   [[.266, .649, .561, .481], [.06, -.082, .062, .033], [.01, .034, .132, .033], [-.04, .15, .201, .033], [-.09, .266, .271, .033]],      // thumb over the edge onto the page, fingers flat behind the cover
  lift:   [[-.10, .34, .10, .02], [.06, -.082, .062, .033], [.01, .034, .132, .033], [-.04, .15, .201, .033], [-.09, .266, .271, .033]],      // the same, thumb out of the way
  drag:   [[.52, .70, .46, .30], [.06, -.082, .062, .033], [.01, .034, .132, .033], [-.04, .15, .201, .033], [-.09, .266, .271, .033]],      // thumb pulling the corner in
  pinch:  [[.42, .30, .34, .22], [.02, .72, .62, .28], [0, .78, .66, .30], [-.02, .92, .74, .34], [-.04, 1.04, .80, .36]],
  rest:   [[.05, .10, .15, .15], [.03, .32, .38, .22], [0, .36, .42, .25], [-.02, .42, .46, .27], [-.05, .48, .48, .28]],
  fist:   [[.42, .52, .50, .42], [.02, .98, 1.10, .50], [0, 1.18, 1.34, .66], [-.02, 1.26, 1.40, .70], [-.03, 1.30, 1.38, .72]],
  loose:  [[.34, .42, .30, .22], [.04, .80, .78, .34], [0, .74, .80, .40], [-.05, .66, .76, .40], [-.10, .60, .74, .38]],
  fan:    [[.18, .22, .16, .10], [.05, .56, .40, .16], [-.02, .34, .30, .16], [-.08, .28, .30, .16], [-.16, .30, .34, .18]],
  palm:   [[-.05, .08, .10, .06], [.08, .24, .22, .12], [.01, .22, .22, .12], [-.07, .26, .24, .14], [-.16, .32, .28, .16]]
};
const blend = (A, B, k) => A.map((f, i) => f.map((v, j) => mix(v, B[i][j], k)));
const THUMB_UP = v3(-.65, .45, .6).normalize();

class Hand {                                                          // the left hand is the right one seen in a mirror
  constructor(sg) {
    this.side = sg; this.world = new T.Group(); this.world.scale.x = sg; this.root = new T.Group(); this.world.add(this.root); scene.add(this.world);
    this.bones = HAND.J.map((p) => { const b = new T.Bone(); b.position.copy(p); this.root.add(b); return b; }); this.root.updateMatrixWorld(true); const inv = HAND.J.map((p) => new M4().makeTranslation(-p.x, -p.y, -p.z));
    this.mesh = new T.SkinnedMesh(HAND.geo, HAND.skin); this.root.add(this.mesh); this.skeleton = new T.Skeleton(this.bones, inv); this.mesh.bind(this.skeleton, new M4()); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.sleeve = new T.Mesh(HAND.sleeve, HAND.cloth); this.sleeve.castShadow = this.sleeve.receiveShadow = true; this.sleeve.frustumCulled = false; this.root.add(this.sleeve); { const m = new T.Mesh(new T.SphereGeometry(.20, 24, 16), new T.MeshStandardMaterial({ color: 0x1c1c1e, roughness: .95 })); m.scale.set(1.12, .84, 1); m.position.set(-.01, -.02, .24); this.sleeve.add(m); }
    this.home = v3(2.0, -3.3, -1.4); this.elbow = this.home.clone(); this.p = v3(1.8, -3, -3); this.q = new Q4(); this.f = POSE.rest; this.seed = sg > 0 ? 0 : 40; this.k = 1; this.t = 9; this.dur = 1; this.fk = Array.from({ length: 5 }, () => [v3(), v3(), v3(), v3()]); this.tq = Array.from({ length: 5 }, () => new Q4()); }
  fingers(F) {
    const q = new Q4(), r = new Q4(), a = v3(); HAND.chain.forEach((c, i) => { const w = F[i], p = HAND.J[c[0]].clone();
      if (i) q.setFromAxisAngle(a.set(0, 1, 0), w[0]).multiply(r.setFromAxisAngle(HAND.axis[i][0], w[1])); else q.setFromAxisAngle(a.set(0, 1, 0), -w[0]).multiply(r.setFromAxisAngle(a.set(0, 0, 1), w[1])).multiply(r.setFromAxisAngle(HAND.axis[0][0], w[1] * .35));
      for (let k = 0; k < 3; k++) { if (k) q.multiply(r.setFromAxisAngle(HAND.axis[i][k], w[k + 1])); this.bones[c[k]].position.copy(p); this.bones[c[k]].quaternion.copy(q); this.fk[i][k].copy(p); p.add(a.copy(HAND.J[c[k + 1]]).sub(HAND.J[c[k]]).applyQuaternion(q)); } this.bones[c[3]].position.copy(p); this.bones[c[3]].quaternion.copy(q); this.fk[i][3].copy(p); this.tq[i].copy(q); }); }
  pad(F, i) { this.fingers(F); return this.padNow(i); }                // the soft part of a fingertip
  padNow(i) { return this.fk[i][3].clone().addScaledVector((i ? v3(0, -1, 0) : THUMB_UP.clone().negate()).applyQuaternion(this.tq[i]), i ? .066 : .080); }
  pinchPoint(F) { this.fingers(F); return this.padNow(0).lerp(this.padNow(1).lerp(this.padNow(2), .4), .5); }
  go(fn, dur, lift) { this.from = { p: this.p.clone(), q: this.q.clone(), f: this.f }; this.fn = fn; this.dur = dur; this.t = 0; this.lift = lift || null; }
  update(dt, T_) {
    this.t += dt; const x = clamp(this.t / this.dur), k = ease5(x) * .5 + ease(x) * .5, to = this.fn(this.t, T_), o = this.from; this.p.lerpVectors(o.p, to.p, k); if (this.lift) this.p.addScaledVector(this.lift, Math.sin(PI * k)); this.q.slerpQuaternions(o.q, to.q, k); this.f = k < 1 ? blend(o.f, to.f, k) : to.f; this.k = x;
    this.root.position.copy(this.p); this.root.quaternion.copy(this.q); const s = this.seed, F = calm ? this.f : this.f.map((f, i) => f.map((v, j) => j ? v + (to.firm ? .006 : .02) * Math.sin(T_ * (.7 + i * .13) + i * 1.9 + s + j) : v)); this.fingers(F);
    this.elbow.lerp(to.elbow || this.home, 1 - Math.exp(-dt * 7)); const d = this.elbow.clone().sub(this.root.position).normalize().applyQuaternion(this.root.quaternion.clone().invert()); this.sleeve.quaternion.setFromUnitVectors(v3(0, 0, 1), d); this.sleeve.scale.z = view.narrow ? 1.7 : 1.15; this.bones[HAND.bones.indexOf('wrist')].quaternion.slerpQuaternions(new Q4(), this.sleeve.quaternion, .55); this.world.updateMatrixWorld(true); this.skeleton.update(); }
}
const basis = (fwd, back) => { const f = fwd.clone().normalize(), b = back.clone().addScaledVector(f, -back.dot(f)).normalize(), z = f.clone().negate(), x = b.clone().cross(z); return new Q4().setFromRotationMatrix(new M4().makeBasis(x, b, z)); };       // where the fingers point, where the back of the hand faces
const spun = (m) => new Q4().setFromRotationMatrix(m);

/* ---------- The butterfly knife: two handles that swing on pins, a blade between them ---------- */
let knife; const PIN = .058, LONG = 1.26;
function makeKnife(etch) {
  const group = new T.Group(), blade = new T.Group(), H1 = new T.Group(), H2 = new T.Group(); group.add(blade, H1, H2); scene.add(group);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 1024, 60); [[0, '#ffd777'], [.16, '#ff9f45'], [.34, '#ff4a7d'], [.52, '#ab35ff'], [.70, '#3a62ff'], [.86, '#1fd0f5'], [1, '#d6fff5']].forEach(([a, b]) => gr.addColorStop(a, b)); x.fillStyle = gr; x.fillRect(0, 0, 1024, 256); x.globalCompositeOperation = 'multiply'; x.globalAlpha = .22; x.drawImage(etch, 0, 1150, 1400, 360, 0, 0, 1024, 256); const map = asTexture(c);
  const brush = (n, w) => { const r = document.createElement('canvas'); r.width = 512; r.height = 256; const y = r.getContext('2d'); y.fillStyle = `rgb(${n},${n},${n})`; y.fillRect(0, 0, 512, 256); for (let i = 0; i < 1500; i++) { y.fillStyle = Math.random() < .5 ? `rgba(255,255,255,${w * Math.random()})` : `rgba(0,0,0,${w * Math.random()})`; y.fillRect(Math.random() * 512 - 100, Math.random() * 256, 80 + Math.random() * 400, .5 + Math.random()); } const t = new T.CanvasTexture(r); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const fade = new T.MeshPhysicalMaterial({ map, metalness: 1, roughness: .85, roughnessMap: brush(66, .25), envMapIntensity: 3.8, clearcoat: .7, clearcoatRoughness: .06, side: T.DoubleSide }), edge = new T.MeshStandardMaterial({ color: 0xf3f5f9, metalness: 1, roughness: .15, envMapIntensity: 2.6, side: T.DoubleSide }), steel = new T.MeshStandardMaterial({ color: 0x9b9fa8, metalness: 1, roughness: .8, roughnessMap: brush(92, .3), envMapIntensity: 2.3 }), dark = new T.MeshStandardMaterial({ color: 0x3a3c42, metalness: 1, roughness: .42, envMapIntensity: 1.7 }), gold = new T.MeshStandardMaterial({ color: 0xf0b648, metalness: 1, roughness: .22, envMapIntensity: 2 });
  const shine = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  function sweep(n, section, x0, x1, m) { const P = [], U = [], ix = [], S = []; for (let i = 0; i <= n; i++) { const q = i / n, X = mix(x0, x1, q); S.push(section(X).map(([y, z]) => [X, y, z])); } const k = S[0].length; for (let e = 0; e < k; e++) { const b = P.length / 3; for (let i = 0; i <= n; i++) for (const f of [e, (e + 1) % k]) { P.push(...S[i][f]); U.push((S[i][f][0] - x0) / (x1 - x0), S[i][f][1] / .36 + .5); } for (let i = 0; i < n; i++) { const a = b + i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals(); return shine(new T.Mesh(g, m)); }
  // the blade: a long clip point. y up is the sharp side
  const B0 = .10, B1 = 1.12, spine_ = (X) => X < .66 ? -.104 : mix(-.104, .012, Math.pow((X - .66) / (B1 - .66), 1.25)), sharp = (X) => X < .72 ? .112 : mix(.112, .012, Math.pow((X - .72) / (B1 - .72), 1.9)), th = (X) => .020 * (1 - .75 * Math.pow(clamp((X - .3) / (B1 - .3)), 2)), grind = (X) => mix(spine_(X), sharp(X), .52);
  blade.add(sweep(80, (X) => { const t = th(X), sw = X > .60 ? .45 : 1; return [[spine_(X), t * sw], [mix(spine_(X), grind(X), .30), t], [grind(X), t], [grind(X), -t], [mix(spine_(X), grind(X), .30), -t], [spine_(X), -t * sw]]; }, B0, B1, fade), sweep(80, (X) => { const t = th(X), e = mix(grind(X), sharp(X), .82); return [[grind(X), t], [e, t * .28], [e, -t * .28], [grind(X), -t]]; }, B0 + .03, B1, fade), sweep(80, (X) => { const t = th(X), e = mix(grind(X), sharp(X), .82); return [[e, t * .28], [sharp(X), .0004], [sharp(X), -.0004], [e, -t * .28]]; }, B0 + .03, B1, edge));
  const tang = new T.Shape(); tang.moveTo(.14, -.104); tang.lineTo(.02, -.112); tang.absarc(0, -PIN, .054, -1.4, -PI, true); tang.lineTo(-.045, PIN); tang.absarc(0, PIN, .054, PI, 1.4, true); tang.lineTo(.14, .104); tang.closePath(); { const g = new T.ExtrudeGeometry(tang, { depth: .034, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 2, curveSegments: 16 }); g.translate(0, 0, -.017); blade.add(shine(new T.Mesh(g, steel))); }
  // a handle: two steel sides with round windows, a spacer, pins
  const handle = (G, latch) => { const s = new T.Shape(), w = .052; s.moveTo(-.05, -w); s.lineTo(LONG - .12, -w * 1.08); s.quadraticCurveTo(LONG, -w * 1.05, LONG, 0); s.quadraticCurveTo(LONG, w * 1.05, LONG - .12, w * 1.08); s.lineTo(-.05, w); s.absarc(-.0, 0, w * 1.2, 2.2, -2.2, false); for (let i = 0; i < 6; i++) { const p = new T.Path(); p.absellipse(.20 + i * .162, 0, .046, .027, 0, 2 * PI, true); s.holes.push(p); }
    for (const z of [1, -1]) { const g = new T.ExtrudeGeometry(s, { depth: .017, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 3, curveSegments: 20 }); g.translate(0, 0, z > 0 ? .030 : -.047); const m = shine(new T.Mesh(g, steel)); G.add(m); const pin = shine(new T.Mesh(new T.CylinderGeometry(.021, .021, .012, 24), gold)); pin.rotation.x = PI / 2; pin.position.z = z * .057; G.add(pin); }
    for (const [a, b] of [[LONG - .15, .10], [.10, .025]]) { const m = shine(new T.Mesh(new T.BoxGeometry(b, .085, .062), dark)); m.position.set(a, 0, 0); G.add(m); } if (latch) { const m = shine(new T.Mesh(new T.BoxGeometry(.13, .030, .028), gold)); m.position.set(LONG + .015, -.02, 0); m.rotation.z = -.25; G.add(m); } }; handle(H1, false); handle(H2, true);
  // where everything is, given the held handle: o1 opens the blade away from it, o2 opens the second handle away from the blade
  const set = (m, o1, o2) => { const a1 = PI * o1, B = new M4().makeRotationZ(a1).multiply(new M4().makeTranslation(0, PIN, 0)); H1.matrix.copy(m); blade.matrix.copy(m).multiply(B); H2.matrix.copy(blade.matrix).multiply(new M4().makeTranslation(0, PIN, 0)).multiply(new M4().makeRotationZ(PI * o2)); for (const g of [H1, H2, blade]) { g.matrixAutoUpdate = false; g.matrixWorldNeedsUpdate = true; } };
  group.visible = false; return { group, set }; }


/* ---------- What the hands do ---------- */
const state = { flips: 0, wait: [], job: null, idle: 0, next: Math.round(rand([3, 4])), idleTrick: rand(TRICK_IDLE), trick: null };
let right, left, cover, back, spine, stackR, stackL, leaves = [];
const mat = (h) => h.side > 0 ? body.m : body.mir, sideOf = (h) => h.side > 0 ? side.R : side.L, halfOf = (h) => h.side > 0 ? body.R : body.L;
const place = (h, local, q) => ({ p: local.clone().applyMatrix4(mat(h)), q: spun(mat(h)).multiply(q) });      // from the book's space to the room's
/* Holding up its half of the book: palm under the outer corner, thumb over the edge onto the page */
function holding(h, thumb = 'hold') { return () => {
  const shut = 1 - ease(body.open), o = sideOf(h); let s, n, a; const lead = other(h), alone = 1 - halfOf(lead).grip; if (h.side > 0) { s = W - .311 - .08 * alone; n = profile(s, o.h, o.gn, o.bul) + (turned < 0 ? BOARD * (1 - body.open) : 0); a = o.a; } else { s = mix(W - .311 - .10 * alone, -.20, shut); n = mix(profile(Math.max(s, 0), o.h, o.gn, o.bul), THICK + BOARD, shut); a = mix(o.a, -body.R.a, shut); }
  const d = v3(Math.cos(a), Math.sin(a), 0), nn = v3(-Math.sin(a), Math.cos(a), 0), z = v3(0, 0, 1), F = POSE.hold, tuck = v3().addScaledVector(d, -.203).addScaledVector(nn, .07).addScaledVector(z, -.977), bk = v3().addScaledVector(d, .454).addScaledVector(nn, -.887).addScaledVector(z, .085), q = basis(tuck, bk), pad = h.pad(F, 0);
  const at = v3().addScaledVector(d, s).addScaledVector(nn, n).addScaledVector(z, .44 - .08 * alone).sub(pad.applyQuaternion(q)), r = place(h, at, q); return { ...r, f: thumb === 'hold' ? F : blend(F, POSE.lift, thumb()), firm: true }; }; }
const other = (h) => h === right ? left : right;
/* Taking a sheet between thumb and finger and walking it across. path gives the pinch point in the book's space, seen from this hand's side */
function carrying(h, path) { return (t) => { const c = path(t), a = clamp(c.a, -.4, 2.3), r = a / 2.3, d = v3(Math.cos(a), Math.sin(a), 0), n = v3(-Math.sin(a), Math.cos(a), 0), q = basis(v3(mix(-.60, -.50, r), mix(-.10, -.02, r), -.80), d.clone().multiplyScalar(.80).addScaledVector(n, mix(.55, -.05, r))), pin = h.pinchPoint(POSE.pinch); return { ...place(h, v3(c.x, c.y, c.z).sub(pin.applyQuaternion(q)), q), f: POSE.pinch, firm: true, elbow: v3(2.5, -2.9, -1.2) }; }; }

const canGo = (d) => { const N = turned + state.wait.reduce((a, b) => a + b, 0) + (state.job && !state.job.counted ? state.job.dir : 0) + d; return N >= -1 && N <= SHEETS; };
function flip(dir) { if (!canGo(dir) || state.wait.length > 3) return false; state.wait.push(dir); state.idle = 0; return true; }
function begin() {
  const dir = state.wait.shift(), h = dir > 0 ? right : left, hurry = 1 + Math.min(.9, state.wait.length * .45), isCover = dir > 0 ? turned < 0 : turned === 0, j = state.job = { dir, h, o: other(h), hurry, isCover, t: 0, phase: 'thumb', z: .44 }; if (isCover) { j.phase = 'reach'; h.go(carrying(h, () => coverEdge(h)), .42, v3(.42, 0, .25)); halfOf(h).want = dir > 0 ? .5 : .5; return; }
  const l = j.leaf = leaves.find((q) => !q.live) || leaves[0]; l.put(dir > 0 ? turned : turned - 1, dir > 0 ? 'R' : 'L'); (dir > 0 ? stackR : stackL).top.material.map = dir > 0 ? page((l.sheet + 1) * 2 + 1) : l.sheet ? page(l.sheet * 2) : bare;
  const o = sideOf(h), s0 = W - .311; j.from = (() => { const [x, y] = onSide(o, s0); return { x, y }; })();
  // the thumb drags the corner in so the sheet buckles, then the hand slips off the cover and takes it
  const slide = .22 / hurry; h.go(() => { const k = ease(j.t0 / slide), q = holding(h)(); q.f = blend(POSE.hold, POSE.drag, k); q.p.add(v3(-.10 * k, .05 * k, -.02 * k).applyQuaternion(spun(new M4().extractRotation(mat(h))))); return q; }, slide * .4); }
const coverEdge = (h) => { const a = coverAngle(), s = W - .06, at = coverHinge(); let x = at.x + Math.cos(a) * s - Math.sin(a) * BOARD * .5, y = at.y + Math.sin(a) * s + Math.cos(a) * BOARD * .5; const al = h.side > 0 ? a : PI - a; return { x: x * h.side, y, z: .66, a: al }; };
const coverAngle = () => mix(body.R.a, PI - body.L.a, body.cov ?? 0), coverHinge = () => { const k = 1 - ease(body.cov ?? 0); return { x: -Math.sin(body.R.a) * THICK * k, y: Math.cos(body.R.a) * THICK * k }; };
function pinTo(l, h, s) { const p = h.pinned.clone(); if (h.side < 0) p.x = -p.x; p.applyMatrix4(body.inv); l.pin = { x: p.x, y: p.y, z: clamp(p.z, -1.1, 1.1), s }; }
function run(dt) {
  if (!state.job) { const d = state.wait[0]; if (!d || state.trick || leaves.some((l) => l.live && l.goal && l.goal !== d) || body.covFree) return; const h = d > 0 ? right : left; if (h.k < .55) return; begin(); }
  const j = state.job, { h, o, dir, hurry, leaf: l } = j; j.t += dt; j.t0 = (j.t0 || 0) + dt; const mine = halfOf(h), s0 = W - .311;
  if (j.isCover) {
    if (j.phase === 'reach' && j.t > .44) { j.phase = 'carry'; j.t = 0; mine.want = .72; } else if (j.phase === 'carry') { const k = clamp(j.t / (.52 / Math.min(hurry, 1.3))), go = ease(k) * .54; body.cov = dir > 0 ? go : 1 - go; if (k >= 1) { body.covFree = dir; body.covV = 1.6; turned += dir; j.counted = true; state.job = null; state.flips++; mine.want = 1; h.go(holding(h), .62, v3(.88, -.06, .30)); } } return; }
  if (j.phase === 'thumb') { h.pinned = h.root.localToWorld(h.padNow(0)); h.pinned.x *= h.side < 0 ? 1 : 1; pinTo2(l, h, 0, s0); if (j.t > .22 / hurry) { j.phase = 'take'; j.t = 0; mine.want = .62; const p0 = { x: l.pin.x * h.side, y: l.pin.y, z: l.pin.z }; j.s = s0; const T1 = .30 / hurry, T2 = .50 / hurry; j.T = T1 + T2; const end = { x: -.62, y: 1.18, z: .50 }, top = { x: .95, y: 1.12, z: .60 }; j.T1 = T1; j.path = (t) => { const u = clamp((t - T1 * .62) / (j.T - T1 * .62)), k = u * u * (3 - 2 * u) * .75 + u * .25, a = (1 - k) * (1 - k), b = 2 * k * (1 - k), c = k * k; const up = .11 * ease(t / T1) * a; return { x: p0.x * a + top.x * 1.35 * b + end.x * c, y: p0.y * a + top.y * 1.28 * b + end.y * c + up, z: p0.z * a + top.z * b + end.z * c, a: mix(.25, 1.95, ease(k * 1.05)) }; }; h.go(carrying(h, j.path), T1, v3(.80, -.10, .16)); o.go(holding(o, () => ease((j.up = Math.min(1, (j.up || 0) + .06)))), .25); } }
  else if (j.phase === 'take') { const k = clamp(j.t / j.T); j.s = Math.min(W - .10, j.s + dt * .9 * hurry); { const c = j.path(j.t); l.pin = { x: c.x * h.side, y: c.y, z: c.z, s: j.s }; } if (k > .5) j.lift = 1; if (k >= 1) { l.pin = null; l.goal = -dir; state.hurry = hurry; turned += dir; j.counted = true; state.flips++; state.job = null; mine.want = 1; h.go(holding(h), .56 / hurry, v3(.88, -.06, .30)); const t0 = { l }; o.go(holding(o, () => { t0.k = mix(t0.k ?? 1, t0.l.live && t0.l.age < 2.4 && t0.l.goal === -dir ? 1 : 0, .16); return t0.k; }), .3); } }
}
function pinTo2(l, h, k, s) { const w = h.root.localToWorld(h.padNow(0).lerp(h.padNow(0).lerp(h.padNow(1).lerp(h.padNow(2), .4), .5), k)); w.applyMatrix4(body.inv); l.pin = { x: w.x, y: w.y, z: clamp(w.z, -1.1, 1.1), s }; }
function papers(dt) {
  for (const l of leaves) if (l.live) { l.run(dt); if (!l.pin && (l.goal || l.idle)) { const k = l.goal ? (l.goal < 0 ? 'L' : 'R') : l.idle, off = l.settled(k); l.calmFor = off < .035 ? l.calmFor + dt : 0; if (l.calmFor > .10 || l.age > 4) { l.live = l.group.visible = false; if (k === 'L') stackL.top.material.map = page(l.sheet * 2 + 2); else stackR.top.material.map = page(l.sheet * 2 + 1); l.goal = 0; l.idle = null; } } } }
function loosen(k) { if (body.open < .9) return; const n = k === 'R' ? turned : turned - 1; if (n < 0 || n >= SHEETS) return; const l = leaves.find((q) => !q.live); if (!l) return; l.put(n, k); l.idle = k; }      // when a half drops, its top sheet lags behind in the air

/* ---------- Knife tricks ----------
   Always the right hand: it lets go of the book, goes down for the knife, plays, puts it away, and catches the book again.
   Each trick says, from u = 0 to 1: a  the held handle turning around the first finger (in turns)
                                      o1 the blade, o2 the other handle (0 shut, 1 open)
                                      roll, tip, yaw  the wrist    up  how high it is thrown    tumble  turning end over end in the air
                                      f  how the fingers are held. Every trick starts and ends open and in the hand */
const swingTo = (u, a, b, over = .06) => { const x = clamp((u - a) / (b - a)); return x <= 0 ? 0 : x >= 1 ? 1 : ease(x) + over * Math.sin(PI * x) * x * x; }, back_ = (u, a, b) => 1 - swingTo(u, a, b, -.02);
const TRICKS = {
  flips:   { s: 1.9, at: (u) => { const w = [0, .16, .22, .40, .46, .64, .70, .90]; const o = Math.min(1, back_(u, w[0], w[1]) + swingTo(u, w[2], w[3]) * 1 - swingTo(u, w[4], w[5]) + swingTo(u, w[6], w[7])); return { o1: clamp(o), o2: clamp(Math.min(1, back_(u, w[0] + .03, w[1] + .04) + swingTo(u, w[2] + .05, w[3] + .05) - swingTo(u, w[4] + .04, w[5] + .05) + swingTo(u, w[6] + .05, w[7] + .06))), roll: .35 * Math.sin(u * 4 * PI) * (1 - u), tip: .16 * Math.sin(u * 8 * PI), f: .55 }; } },
  rollover:{ s: 1.35, at: (u) => { const k = ease5((u - .10) / .74); return { a: k, o1: 1 - .42 * Math.sin(PI * k) ** 2, o2: 1 - .50 * Math.sin(PI * clamp(k * 1.1 - .05)) ** 2, tip: -.22 * Math.sin(PI * u), roll: .15 * Math.sin(2 * PI * u), f: key(u, 0, .3, .10, 1, .84, 1, .97, 0), fan: 1 }; } },
  fan:     { s: 2.1, at: (u) => { const k = key(u, .06, 0, .22, .18, .74, .84, .92, 1); return { a: -3 * k, o1: 1 - .30 * Math.sin(3 * PI * k) ** 2, o2: 1 - .34 * Math.sin(3 * PI * k + .5) ** 2 * ease(u * 8) * ease((1 - u) * 6), roll: -.10 * Math.sin(PI * u), tip: .10 * Math.sin(PI * u), f: key(u, 0, .3, .08, 1, .88, 1, .98, 0), fan: 1 }; } },
  toss:    { s: 1.75, at: (u) => { const w = clamp((u - .24) / .44); return { up: 4 * w * (1 - w), tumble: 2 * w, o1: 1 - .55 * Math.sin(PI * w) ** 2, o2: 1 - .60 * Math.sin(PI * w) ** 2, dip: key(u, 0, 0, .14, -.20, .25, .16, .45, .02, .66, .03, .74, -.17, .90, 0), f: key(u, .16, .1, .23, 1, .66, 1, .72, 0) }; } },
  behind:  { s: 1.7, at: (u) => { const k = ease((u - .06) / .38) - ease((u - .56) / .36); return { roll: 2.3 * k, yaw: -.35 * k, a: 0, o1: clamp(1 - swingTo(u, .10, .28) + swingTo(u, .60, .82)), o2: clamp(1 - swingTo(u, .16, .34) + swingTo(u, .66, .88)), f: .4 }; } },
  twirl:   { s: 1.5, at: (u) => { const k = ease5((u - .08) / .78); return { a: 2 * k, o1: 1 - .5 * Math.sin(2 * PI * k) ** 2, o2: 1 - .4 * Math.sin(2 * PI * k + .4) ** 2 * ease(u * 8) * ease((1 - u) * 6), roll: .5 * Math.sin(2 * PI * u), up: .10 * Math.sin(PI * k), f: key(u, 0, .3, .08, 1, .86, 1, .97, 0), fan: 1 }; } },
  wings:   { s: 1.5, at: (u) => { const o = 1 - swingTo(u, .06, .24, .02) + swingTo(u, .30, .48, .04) - swingTo(u, .52, .68, .02) + swingTo(u, .74, .94, .04); return { o1: clamp(o), o2: clamp(o), tip: .30 * Math.sin(u * 4 * PI), dip: .05 * Math.sin(u * 8 * PI), f: .5 }; } },
  show:    { s: 1.9, at: (u) => { const k = key(u, 0, 0, .28, 1, .70, 1, 1, 0); return { roll: -.95 * k, yaw: .45 * k + .16 * Math.sin(u * 7) * k, tip: .20 * k, f: 0 }; } }
};
const OPEN = { s: .62, at: (u) => ({ o1: swingTo(u, .10, .62, .05), o2: swingTo(u, .34, .92, .05), tip: .22 * Math.sin(PI * u), roll: -.2 * Math.sin(PI * u), f: .5 }) }, SHUT = { s: .55, at: (u) => ({ o1: clamp(1 - swingTo(u, .10, .60)), o2: clamp(1 - swingTo(u, .30, .92)), tip: -.18 * Math.sin(PI * u), f: .5 }) };
let lastTricks = [];
function trick(...names) {
  if (state.trick || state.job || turned < 0 || body.open < .99) return false; const pool = Object.keys(TRICKS); if (!names.length) { const n = Math.round(rand(HOW_MANY)); while (names.length < n) { const k = pick(pool.filter((q) => !names.includes(q) && !lastTricks.includes(q))); names.push(k); } } lastTricks = names.slice(-3); state.idle = 0; state.idleTrick = rand(TRICK_IDLE); state.next = state.flips + Math.round(rand(TRICK_EVERY));
  const acts = [OPEN, ...names.map((n) => TRICKS[n]), SHUT]; state.trick = { t: 0, acts, i: 0, u: 0, names, phase: 'leave' }; body.R.want = 0; loosen('R'); right.go(() => ({ p: v3(1.75, -2.5, -2.7), q: basis(v3(-.3, .1, -.9), v3(.2, .9, .4)), f: POSE.fist, elbow: v3(2.1, -4.2, -1.2) }), .50); return true; }
const now_ = { a: 0, o1: 0, o2: 0, roll: 0, tip: 0, yaw: 0, up: 0, tumble: 0, dip: 0, f: 0, fan: 0 };
function tricks(dt) {
  const s = state.trick; if (!s) return; s.t += dt; const h = right;
  if (s.phase === 'leave' && s.t > .52) { s.phase = 'play'; s.t = 0; knife.group.visible = true; Object.assign(now_, { a: 0, o1: 0, o2: 0, roll: 0, tip: 0, yaw: 0, up: 0, tumble: 0, dip: 0, f: 0, fan: 0 }); s.wait = .30; h.go(playing, .52); }
  else if (s.phase === 'play') { if ((s.wait -= dt) <= 0) { const A = s.acts[s.i]; const rush = state.wait.length ? 1.7 : 1; s.u += dt * rush / A.s; const v = A.at(clamp(s.u)); for (const k in now_) now_[k] = v[k] ?? (k === 'o1' || k === 'o2' ? 1 : 0); if (s.u >= 1) { s.i = rush > 1 && s.i < s.acts.length - 2 ? s.acts.length - 1 : s.i + 1; s.u = 0; s.wait = s.i < s.acts.length ? Math.random() * .10 : 0; if (s.i >= s.acts.length) { s.phase = 'stow'; s.t = 0; h.go(() => ({ p: v3(1.8, -2.6, -2.6), q: basis(v3(-.3, .1, -.9), v3(.2, .9, .4)), f: POSE.fist, elbow: v3(2.1, -4.2, -1.2) }), .42); } } } }
  else if (s.phase === 'stow' && s.t > .44) { s.phase = 'return'; s.t = 0; knife.group.visible = false; h.go(holding(h, () => 1 - ease((s.t - .30) / .25)), .58, v3(.25, 0, 0)); }
  else if (s.phase === 'return') { if (s.t > .50) body.R.want = 1; if (s.t > .95) { state.trick = null; h.go(holding(h), .3); } }
  if (knife.group.visible) putKnife(h); }
function playing(t) {                                                 // the hand up in front, back of the hand toward us
  const n = now_, q = basis(v3(-.30, .80, -.52), v3(.16, .50, .85)); q.multiply(new Q4().setFromEuler(new T.Euler(n.tip, n.yaw, n.roll, 'ZYX'))); const w = n.f, F = n.fan ? blend(POSE.fist, POSE.fan, w) : blend(POSE.fist, w > .6 ? POSE.palm : POSE.loose, w);
  return { p: v3(view.narrow ? .55 : 1.02, -.62 + n.dip + .02 * Math.sin(t * 2.1), -view.d + 1.35), q, f: F, elbow: v3(1.9, -3.4, -2.0), firm: true }; }
function putKnife(h) {                                                // the held handle lies across the fingers; its pin end looks out past the first one
  const n = now_, open = n.fan ? n.f : 0, c = h.fk[1][1].clone().lerp(h.fk[1][2], .45), palmUp = v3(0, -1, 0).applyQuaternion(h.bones[HAND.chain[1][1]].quaternion), at = c.addScaledVector(palmUp, .125 + .02 * open), held = .24; at.x -= .02;
  const e1 = v3(1, 0, 0), e2 = v3(0, 0, -1), e3 = v3(0, 1, 0), m = new M4().makeBasis(e1, e2, e3).setPosition(at); m.multiply(new M4().makeRotationZ(.10 + 2 * PI * n.a)).multiply(new M4().makeTranslation(-held, 0, 0)); const W_ = h.root.matrixWorld.clone(); if (n.up || n.tumble) { const wp = at.clone().applyMatrix4(W_); W_.premultiply(new M4().makeTranslation(-wp.x, -wp.y, -wp.z)).premultiply(new M4().makeRotationZ(-2 * PI * n.tumble)).premultiply(new M4().makeRotationX(.5 * Math.sin(PI * clamp(n.up)))).premultiply(new M4().makeTranslation(wp.x - .22 * n.up, wp.y + .74 * n.up, wp.z + .10 * n.up)); } knife.set(W_.multiply(m), n.o1, n.o2); }


/* ---------- Drawing ---------- */
const view = { narrow: false, tilt: .98, y: -.10, d: 5 }, eye = { x: 0, y: 0, tx: 0, ty: 0 };
function size() { const w = innerWidth, h = innerHeight, a = w / h; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (w * h)))); renderer.setSize(w, h, false); camera.aspect = a; view.narrow = a < 1; const f = Math.tan(camera.fov / 2 * PI / 180); view.d = Math.max((view.narrow ? 3.95 : 4.9) / 2 / f / a, 3.05 / 2 / f); view.y = view.narrow ? -.75 : .20; camera.updateProjectionMatrix(); }
function drawBook() {
  if (body.covFree) { body.covV += dtNow * 9; body.cov += body.covFree * body.covV * dtNow; if (body.cov >= 1 || body.cov <= 0) { body.cov = clamp(body.cov); body.covFree = 0; const b = body.cov ? body.L : body.R; b.v -= 1.6; } }
  body.open = body.cov ?? 0; body.f = mix(body.f, share(), 1 - Math.exp(-dtNow * 7));
  const a = coverAngle(), at = coverHinge(); cover.position.set(at.x, at.y, 0); cover.rotation.z = a; back.position.set(Math.sin(body.R.a) * BOARD, -Math.cos(body.R.a) * BOARD, 0); back.rotation.z = body.R.a;
  const p = spine.geometry.attributes.position.array, n = p.length / 6, A = v3(back.position.x, back.position.y), B = v3(at.x - Math.sin(a) * BOARD, at.y + Math.cos(a) * BOARD), out = v3(-(B.y - A.y), B.x - A.x).normalize(); if (body.cov > .5 && out.y > 0) out.negate(); const len = A.distanceTo(B), bow = Math.sqrt(Math.max(0, .15 * .15 - len * len)) * .42 + .012; for (let i = 0; i < n; i++) { const u = i / (n - 1), q = A.clone().lerp(B, u).addScaledVector(out, bow * Math.sin(PI * u)); p.set([q.x, q.y, -H / 2, q.x, q.y, H / 2], i * 6); } spine.geometry.attributes.position.needsUpdate = true; spine.geometry.computeVertexNormals();
  stackR.draw(); stackL.draw(); for (const l of leaves) if (l.live) l.draw(); }
let dtNow = 0;
function frame(dt, T_) {
  dtNow = dt; state.idle += dt; if (!state.trick && !state.job && !state.wait.length && turned >= 0 && !leaves.some((l) => l.live) && right.k >= 1 && (state.flips >= state.next || state.idle > state.idleTrick)) trick();
  const k = 1 - Math.exp(-dt * 3); eye.x = mix(eye.x, calm ? 0 : eye.tx, k); eye.y = mix(eye.y, calm ? 0 : eye.ty, k); camera.position.set(eye.x * .10, -eye.y * .06, 0); camera.lookAt(eye.x * .03, -.04, -view.d);
  moveBody(dt, T_); grav.set(0, -G * .8, 0).transformDirection(body.inv).multiplyScalar(G * .8); run(dt); for (const h of [left, right]) h.update(dt, T_); tricks(dt); papers(dt); drawBook(); renderer.render(scene, camera); }

/* ---------- What the visitor does ---------- */
let rolled = 0, lastRoll = -9e9; const roll = (px) => { const n = performance.now(); if (n - lastRoll > 240) rolled = Math.sign(px) * 100; lastRoll = n; rolled += px; if (Math.abs(rolled) >= 105) { const d = Math.sign(rolled); flip(d); rolled = -d * 260; } };
addEventListener('wheel', (e) => { e.preventDefault(); roll((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 20 : 1)); }, { passive: false });
addEventListener('pointermove', (e) => { eye.tx = e.clientX / innerWidth * 2 - 1; eye.ty = e.clientY / innerHeight * 2 - 1; canvas.style.cursor = eye.tx < 0 ? 'w-resize' : 'e-resize'; });
let down = null; canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX }; }); canvas.addEventListener('pointerup', (e) => { if (!down) return; const dx = e.clientX - down.x; flip(Math.abs(dx) > 30 ? (dx < 0 ? 1 : -1) : e.clientX > innerWidth / 2 ? 1 : -1); down = null; });      // right side: onward. Left side: back
addEventListener('keydown', (e) => { if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); flip(1); } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); flip(-1); } else if (e.key === 'k') trick(); });
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => location.reload());

(async () => {
  const [front, rear] = await Promise.all([load('cover.webp', true), load('back.webp', true), loadHands()]);
  const worn = (x, tape) => { x.save(); for (let i = 0; i < 900; i++) { const e = Math.random(), far = Math.pow(Math.random(), 3) * 26, u = Math.random(); let a, b; if (e < .4) { a = tape ? 1660 - far : far; b = u * 2014; } else { a = u * 1660; b = e < .7 ? far : 2014 - far; } x.fillStyle = `rgba(206,200,188,${.05 + Math.random() * .22})`; x.beginPath(); x.ellipse(a, b, 1 + Math.random() * 7, 1 + Math.random() * 3, Math.random() * 3, 0, 7); x.fill(); } x.globalAlpha = .05; for (let i = 0; i < 40; i++) { x.strokeStyle = '#fff'; x.lineWidth = .6 + Math.random(); x.beginPath(); const a = Math.random() * 1660, b = Math.random() * 2014; x.moveTo(a, b); x.lineTo(a + (Math.random() - .5) * 500, b + (Math.random() - .5) * 300); x.stroke(); } x.restore(); };
  const outside = (img, tape) => { const c = document.createElement('canvas'); c.width = 1660; c.height = 2014; const x = c.getContext('2d'), k = 146; x.drawImage(img, tape ? k : 0, 0, 1660 - k, 2014); x.fillStyle = '#141416'; x.fillRect(tape ? 0 : 1660 - k, 0, k, 2014); x.globalAlpha = .10; for (let y = 0; y < 2014; y += 3) { x.fillStyle = y % 6 ? '#fff' : '#000'; x.fillRect(tape ? 0 : 1660 - k, y, k, 1); } x.globalAlpha = .4; x.fillStyle = '#000'; x.fillRect(tape ? k : 1660 - k - 5, 0, 5, 2014); x.globalAlpha = 1; worn(x, tape); return new T.MeshPhysicalMaterial({ map: asTexture(c), roughness: .60, clearcoat: .18, clearcoatRoughness: .42, envMapIntensity: .85 }); };
  const inside = new T.MeshStandardMaterial({ map: bare, roughness: .92, envMapIntensity: 1.25, emissive: 0xfffaf0, emissiveIntensity: .06 }); cover = board(outside(front.image, true), inside); back = board(inside, outside(rear.image, false)); bookGroup.add(cover, back);
  { const g = new T.BufferGeometry(), n = 9, ix = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); g.setIndex(ix); spine = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x141416, roughness: .72, side: T.DoubleSide })); spine.castShadow = true; spine.frustumCulled = false; bookGroup.add(spine); }
  stackR = new Stack('R'); stackL = new Stack('L'); stackR.top.material.map = page(1); stackL.top.material.map = bare; leaves = Array.from({ length: 4 }, () => new Leaf()); knife = makeKnife(front.image); size(); addEventListener('resize', size); body.cov = 0; moveBody(.016, 0);
  right = new Hand(1); left = new Hand(-1); for (const h of [right, left]) { h.go(holding(h), .01); h.update(.02, 0); } let clock = 0;
  if (location.hash === '#knife') { body.cov = body.open = 1; turned = 12; body.f = .12; stackR.top.material.map = page(25); stackL.top.material.map = page(24); setTimeout(() => trick(), 1400); }
  window.notebook = { basis, HAND, v3, state, flip, trick, right, left, leaves, body, view, camera, renderer, scene, TRICKS, get turned() { return turned; }, set turned(n) { turned = n; body.f = share(); body.cov = body.open = n >= 0 ? 1 : 0; stackR.top.material.map = page(n * 2 + 1); stackL.top.material.map = n > 0 ? page(n * 2) : bare; for (let i = 0; i < 60; i++) moveBody(.016, 0); }, POSE, step(dt) { clock += dt; frame(dt, clock); } };
  leaves[0].put(0, 'R'); leaves[0].draw(); knife.group.visible = true; knife.set(new M4().makeTranslation(0, 0, -view.d + 1), .5, .5); dtNow = .001; drawBook(); renderer.render(scene, camera); renderer.getContext().finish(); leaves[0].live = leaves[0].group.visible = false; knife.group.visible = false; frame(.016, 0); document.body.classList.add('ready');      // draw everything once before anyone sees it
  let last = performance.now(); const loop = (now) => { const dt = Math.min(.034, Math.max(.001, (now - last) / 1000)); last = now; clock += dt; frame(dt, clock); requestAnimationFrame(loop); }; if (!window.STILL) requestAnimationFrame(loop);
})();
