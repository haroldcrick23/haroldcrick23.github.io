import * as T from './three.js';
import { PAGES } from './pages.js';

/* ---------- Things you can change ---------- */
const SHEETS       = 100;            // 100 sheets, 200 pages
const FLIP         = 1.15;           // seconds for one page
const TRICK_EVERY  = [6, 11];        // a knife trick comes after this many pages, at random
const TRICK_IDLE   = [16, 32];       // or after this many seconds of nothing happening

/* ---------- The book, in units of ten centimeters ---------- */
const W = 1.84, H = 2.47, THICK = .115, BOARD = .022, R_CORNER = .085, PI = Math.PI;
const { Vector3: V3, Quaternion: Q4 } = T;
const v3 = (x, y, z) => new V3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, ease5 = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); }, rand = ([a, b]) => a + (b - a) * Math.random();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const canvas = document.getElementById('book');
let renderer; try { renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { document.body.classList.add('plain'); throw e; }
renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.setClearColor(0xffffff, 0);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .5, 40), loader = new T.TextureLoader();
const load = (n, color) => loader.loadAsync('notebook/' + n + '?v=1').then((t) => { if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; });

/* ---------- Light: a big soft window up and to the left, a pale room, a bright table ---------- */
{ const room = new T.Scene(), box = (x, y, z, w, h, d, c, i = 1) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  const shell = new T.Mesh(new T.SphereGeometry(12, 24, 12), new T.MeshBasicMaterial({ color: new T.Color(.42, .43, .45), side: T.BackSide })); room.add(shell);
  box(-6, 7, -3, 5, 4, .1, 0xffffff, 9); box(6, 4, 3, 1.2, 5, .1, 0xffffff, 5); box(1, 5, -8, 7, .7, .1, 0xffffff, 7); box(0, -6, 0, 14, 14, .1, 0xffffff, .75); box(7, 7, -5, 2, 2, .1, 0xffffff, 3); box(-3, 3, 8, 3, 3, .1, 0x222222, 1);
  const p = new T.PMREMGenerator(renderer); scene.environment = p.fromScene(room, .02).texture; scene.environmentIntensity = .62; p.dispose(); }
const sun = new T.DirectionalLight(0xfffaf2, 2.1); sun.position.set(-3.4, 6.6, -2.6); sun.target.position.set(0, 0, .5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .012;
Object.assign(sun.shadow.camera, { left: -3.6, right: 3.6, top: 3.4, bottom: -3.4, near: 2, far: 14 }); scene.add(sun, sun.target);
const table = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: .26 })); table.rotation.x = -PI / 2; table.receiveShadow = true; scene.add(table);
{ // the soft darkness right around the book
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.filter = 'blur(16px)'; x.fillStyle = '#000'; x.fillRect(44, 44, 168, 168); const t = new T.CanvasTexture(c);
  var pool = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: .30, depthWrite: false })); pool.rotation.x = -PI / 2; pool.position.y = .001; pool.renderOrder = -1; scene.add(pool); }

/* ---------- Paper ---------- */
const PW = 1024, PH = Math.round(PW * H / W);
const grainy = (() => { const c = document.createElement('canvas'); c.width = PW; c.height = PH; const x = c.getContext('2d'); x.fillStyle = '#fffefb'; x.fillRect(0, 0, PW, PH); const im = x.getImageData(0, 0, PW, PH), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 5; d[i] += n; d[i + 1] += n; d[i + 2] += n; } x.putImageData(im, 0, 0); return c; })();
function rule(x) {                                                   // wide ruled, blue lines, one red margin
  const cm = PW / 18.4; x.lineWidth = 2.4; x.strokeStyle = 'rgba(92,140,200,.70)'; for (let y = 3.1 * cm; y < PH - .7 * cm; y += .87 * cm) { x.beginPath(); x.moveTo(0, y); x.lineTo(PW, y); x.stroke(); }
  x.strokeStyle = 'rgba(222,86,100,.72)'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(3.1 * cm, 0); x.lineTo(3.1 * cm, PH); x.stroke(); }
const asTexture = (c) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const sheetOf = (draw) => { const c = document.createElement('canvas'); c.width = PW; c.height = PH; const x = c.getContext('2d'); x.drawImage(grainy, 0, 0); draw(x); return asTexture(c); };
const blank = sheetOf(rule), bare = sheetOf(() => {}), drawn = new Map();
function page(n) {                                                   // the picture for page n
  const p = PAGES[n]; if (!p || n < 1 || n > SHEETS * 2) return n < 1 || n > SHEETS * 2 ? bare : blank; if (drawn.has(n)) return drawn.get(n);
  const t = sheetOf((x) => { if (!p.image || p.ruled) rule(x); if (p.text) { const cm = PW / 18.4; x.fillStyle = '#22242c'; x.font = `${.62 * cm}px "Bradley Hand", "Segoe Print", cursive`; p.text.split('\n').forEach((l, i) => x.fillText(l, 3.4 * cm, (3.1 + .87 * i - .14) * cm)); } });
  drawn.set(n, t); if (p.image) { const im = new Image(); im.onload = () => { const x = t.image.getContext('2d'), k = Math.max(PW / im.width, PH / im.height); if (p.ruled) x.drawImage(im, 0, 0, PW, PH); else x.drawImage(im, (PW - im.width * k) / 2, (PH - im.height * k) / 2, im.width * k, im.height * k); t.needsUpdate = true; }; im.src = p.image; } return t; }
const paperMat = (side) => new T.MeshStandardMaterial({ map: blank, roughness: .93, side, shadowSide: T.DoubleSide, envMapIntensity: 1.3, emissive: 0xfffdf6, emissiveIntensity: .10 })      // light comes through paper;
const halfAt = (s) => { const d = s - (W - R_CORNER); return d <= 0 ? H / 2 : H / 2 - R_CORNER + Math.sqrt(Math.max(0, R_CORNER * R_CORNER - d * d)); };       // rounded outer corners

let turned = -1;                                                     // sheets lying on the left. -1: the cover is closed
const share = () => clamp(turned / SHEETS);
const book = { f: 0 };                                               // the same, moving smoothly
const gutter = () => BOARD + THICK * (1 - Math.min(.72, 2.6 * Math.min(book.f, 1 - book.f)));
const slopeAt = (s, right) => { const g = gutter(), h = BOARD + THICK * (right ? 1 - book.f : book.f), k = .105; return (h - g) / k * Math.exp(-s / k); };
const topAt = (s, right) => { const g = gutter(), h = BOARD + THICK * (right ? 1 - book.f : book.f); return g + (h - g) * (1 - Math.exp(-s / .105)); };

const NS = 38, NZ = 10, SS = Array.from({ length: NS + 1 }, (_, i) => i <= 28 ? (W - R_CORNER) * Math.pow(i / 28, 1.25) : W - R_CORNER + R_CORNER * Math.sin((i - 28) / 10 * PI / 2));       // finer near the spine and in the rounded corners
function sheetGeometry() {                                           // a grid that can bend. Rows run away from the spine
  const g = new T.BufferGeometry(), n = (NS + 1) * (NZ + 1), uv = new Float32Array(n * 2), ix = [];
  for (let i = 0; i <= NS; i++) for (let j = 0; j <= NZ; j++) { const k = i * (NZ + 1) + j; uv[k * 2] = SS[i] / W; uv[k * 2 + 1] = 1 - (.5 + (j / NZ * 2 - 1) * halfAt(SS[i]) / H); if (i < NS && j < NZ) { const a = k, b = k + 1, c = k + NZ + 1, d = c + 1; ix.push(a, b, d, a, d, c); } }
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(ix); return g; }
const mirrored = (g) => { const m = new T.BufferGeometry(); m.setAttribute('position', g.attributes.position); m.setAttribute('normal', g.attributes.normal); const u = g.attributes.uv.array.slice(); for (let i = 0; i < u.length; i += 2) u[i] = 1 - u[i]; m.setAttribute('uv', new T.BufferAttribute(u, 2)); m.setIndex(g.index); return m; };

/* One sheet on its way over. t: 0 lying on the right, 1 lying on the left */
class Leaf {
  constructor() { this.g = sheetGeometry(); this.g.computeVertexNormals(); this.g2 = mirrored(this.g); this.front = new T.Mesh(this.g, paperMat(T.FrontSide)); this.back = new T.Mesh(this.g2, paperMat(T.BackSide)); this.group = new T.Group(); this.group.add(this.front, this.back); for (const m of [this.front, this.back]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } this.back.castShadow = false; this.group.visible = false; scene.add(this.group); this.t = 0; this.v = 0; this.pull = 0; }
  put(sheet) { this.sheet = sheet; this.front.material.map = page(sheet * 2 + 1); this.back.material.map = page(sheet * 2 + 2); this.group.visible = true; }
  row(t, out) {                                                      // the curve of the paper from spine to edge
    const E = ease5(t) * .35 + ease(t) * .65, lead = Math.sin(PI * clamp(t)) * this.pull; let x = 0, y = gutter() + .0015, s0 = 0;
    for (let i = 0; i <= NS; i++) { const s = SS[i], m = (s + s0) / 2, u = m / W, r = Math.atan(slopeAt(m, true)), l = PI - Math.atan(slopeAt(m, false)), a = mix(r, l, E) + lead * (Math.pow(u, 1.2) - .42) * 1.25 , d = s - s0; x += Math.cos(a) * d; y += Math.sin(a) * d; s0 = s; const fl = BOARD + .004; out[i * 3] = x; out[i * 3 + 1] = Math.max(y, fl); out[i * 3 + 2] = a; } return out; }
  shape() {
    const p = this.g.attributes.position.array, tw = this.twist || 0; this.rows ??= Array.from({ length: NZ + 1 }, () => new Float32Array((NS + 1) * 3));
    for (let j = 0; j <= NZ; j++) this.row(clamp(this.t + tw * (j / NZ - .5) * Math.sin(PI * clamp(this.t))), this.rows[j]);
    for (let i = 0; i <= NS; i++) for (let j = 0; j <= NZ; j++) { const k = (i * (NZ + 1) + j) * 3; p[k] = this.rows[j][i * 3]; p[k + 1] = this.rows[j][i * 3 + 1]; p[k + 2] = (j / NZ * 2 - 1) * halfAt(SS[i]); }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals(); this.g2.attributes.normal.needsUpdate = true; }
  edge(z, inset = .05) { const r = this.row(clamp(this.t + (this.twist || 0) * (z / H) * Math.sin(PI * clamp(this.t))), new Float32Array((NS + 1) * 3)); const i = SS.findIndex((s) => s >= W - inset); return { x: r[i * 3], y: r[i * 3 + 1], a: r[i * 3 + 2], z }; }
}

/* The stacks of sheets lying still */
class Stack {
  constructor(right) {
    this.right = right; this.g = sheetGeometry(); this.g.computeVertexNormals(); this.top = new T.Mesh(right ? this.g : mirrored(this.g), paperMat(right ? T.FrontSide : T.BackSide)); this.top.receiveShadow = true; this.top.castShadow = true; this.top.frustumCulled = false; scene.add(this.top);
    const c = document.createElement('canvas'); c.width = 8; c.height = 256; const x = c.getContext('2d'); for (let y = 0; y < 256; y++) { const v = 214 + Math.random() * 34 - (y % 5 === 0 ? 40 : 0); x.fillStyle = `rgb(${v},${v - 2},${v - 8})`; x.fillRect(0, y, 8, 1); } const t = asTexture(c);
    const n = NS * 2 + NZ + 1; this.loop = []; for (let i = 0; i <= NS; i++) this.loop.push([i, 0]); for (let j = 1; j <= NZ; j++) this.loop.push([NS, j]); for (let i = NS - 1; i >= 0; i--) this.loop.push([i, NZ]);
    const g = this.sg = new T.BufferGeometry(), L = this.loop.length, uv = new Float32Array(L * 4), ix = []; for (let k = 0; k < L; k++) { uv.set([k / L, 1, k / L, 0], k * 4); if (k < L - 1) ix.push(k * 2, k * 2 + 1, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 2); } g.setAttribute('position', new T.BufferAttribute(new Float32Array(L * 6), 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(ix);
    this.sides = new T.Mesh(g, new T.MeshStandardMaterial({ map: t, roughness: .95, side: T.DoubleSide })); this.sides.castShadow = this.sides.receiveShadow = true; this.sides.frustumCulled = false; scene.add(this.sides); }
  shape() {
    const r = this.right, h = THICK * (r ? 1 - book.f : book.f), on = turned >= 0 || r, some = h > .0004; this.top.visible = on && (some || !r); this.sides.visible = on && some; const p = this.g.attributes.position.array, sg = r ? 1 : -1; let x = 0, px = 0, py = topAt(0, r);
    const X = [0], Y = [py]; for (let i = 1; i <= NS; i++) { const m = (SS[i] + SS[i - 1]) / 2, a = Math.atan(slopeAt(m, r)), d = SS[i] - SS[i - 1]; px += Math.cos(a) * d; py += Math.sin(a) * d; X.push(px); Y.push(Math.max(py, BOARD + .002)); }
    for (let i = 0; i <= NS; i++) for (let j = 0; j <= NZ; j++) { const k = (i * (NZ + 1) + j) * 3; p[k] = sg * X[i]; p[k + 1] = Y[i]; p[k + 2] = (j / NZ * 2 - 1) * halfAt(SS[i]); }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals(); this.top.geometry.attributes.normal.needsUpdate = true;
    const q = this.sg.attributes.position.array; this.loop.forEach(([i, j], k) => { const a = (i * (NZ + 1) + j) * 3; q.set([p[a], p[a + 1], p[a + 2], p[a], Math.min(BOARD, p[a + 1]), p[a + 2]], k * 6); }); this.sg.attributes.position.needsUpdate = true; this.sg.computeVertexNormals(); }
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
  const [info, bin, map, nor, orm, smap, snor] = await Promise.all([fetch('notebook/hands.json?v=1').then((r) => r.json()), fetch('notebook/hands.bin?v=1').then((r) => r.arrayBuffer()), load('glove.webp', true), load('glove-n.webp'), load('glove-orm.webp'), load('sleeve.webp', true), load('sleeve-n.webp')]);
  const geo = (d) => { const g = new T.BufferGeometry(), take = (A, [o, n]) => new A(bin, o, n), q = take(Uint16Array, d.pos), p = new Float32Array(q.length / 4 * 3); for (let i = 0; i < p.length / 3; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = d.lo[k] + q[i * 4 + k] / 65535 * d.size[k];
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(take(Int8Array, d.nor), 4, true)); g.setAttribute('uv', new T.BufferAttribute(take(Uint16Array, d.uv), 2, true)); g.setIndex(new T.BufferAttribute(take(Uint16Array, d.index), 1)); if (d.joint) { g.setAttribute('skinIndex', new T.BufferAttribute(take(Uint8Array, d.joint), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(take(Uint8Array, d.weight), 4, true)); }
    const nn = new Float32Array(p.length), src = g.attributes.normal.array; for (let i = 0; i < p.length / 3; i++) for (let k = 0; k < 3; k++) nn[i * 3 + k] = src[i * 4 + k] / 127; g.setAttribute('normal', new T.BufferAttribute(nn, 3)); return g; };
  for (const t of [map, nor, orm]) t.flipY = true; smap.wrapS = snor.wrapS = T.RepeatWrapping; smap.flipY = snor.flipY = false;
  HAND.bones = info.bones; HAND.J = info.joints.map((j) => v3(...j)); HAND.at = (n) => HAND.J[info.bones.indexOf(n)]; HAND.geo = geo(info.hand); HAND.sleeve = geo(info.sleeve);
  HAND.skin = new T.MeshStandardMaterial({ map, normalMap: nor, aoMap: orm, roughnessMap: orm, roughness: 1, metalness: 0, normalScale: new T.Vector2(1, 1), envMapIntensity: 2.3 }); HAND.cloth = new T.MeshStandardMaterial({ map: smap, normalMap: snor, roughness: .86, envMapIntensity: 1.9, normalScale: new T.Vector2(.8, -.8), side: T.DoubleSide });
  HAND.chain = FINGERS.map((f) => (f === 'thumb' ? ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'] : ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']).map((k) => info.bones.indexOf(`${f}-${k}`)));
  HAND.axis = HAND.chain.map((c, i) => { const up = i ? v3(0, 1, 0) : v3(-.65, .45, .6).normalize(); return c.slice(0, 3).map((b, k) => { const d = HAND.J[c[k + 1]].clone().sub(HAND.J[b]).normalize(); return up.clone().addScaledVector(d, -up.dot(d)).normalize().cross(d).normalize(); }); }); }

/* How the fingers are held. Each finger: sideways, then how far each joint bends. The thumb: across the palm, under the palm, then its two joints */
const POSE = {
  rest:   [[.05, .10, .15, .15], [.03, .32, .38, .22], [0, .36, .42, .25], [-.02, .42, .46, .27], [-.05, .48, .48, .28]],
  flat:   [[-.10, .02, .05, .05], [.06, .10, .12, .08], [.01, .10, .12, .08], [-.05, .12, .13, .08], [-.12, .15, .14, .08]],
  pinch:  [[.42, .30, .34, .22], [.02, .72, .62, .28], [0, .78, .66, .30], [-.02, .92, .74, .34], [-.04, 1.04, .80, .36]],
  open:   [[-.18, -.05, .02, .02], [.12, .05, .06, .04], [.02, .06, .08, .05], [-.08, .10, .10, .06], [-.18, .14, .12, .08]],
  fist:   [[.34, .46, .62, .60], [.02, 1.02, 1.12, .55], [0, 1.22, 1.38, .72], [-.02, 1.28, 1.42, .74], [-.03, 1.32, 1.40, .74]],
  spin:   [[.30, .30, .45, .40], [.06, .06, .10, .10], [.02, 1.10, 1.25, .60], [0, 1.24, 1.36, .70], [-.03, 1.30, 1.38, .72]],      // only the first finger stays up
  catch_: [[.10, .25, .30, .25], [.02, .70, .60, .30], [0, .62, .70, .35], [-.03, .70, .76, .38], [-.06, .78, .78, .40]]
};
const blend = (A, B, k) => A.map((f, i) => f.map((v, j) => mix(v, B[i][j], k)));

class Hand {                                                          // the left hand is the right one seen in a mirror
  constructor(side) {
    this.side = side; this.world = new T.Group(); this.world.scale.x = side; this.root = new T.Group(); this.world.add(this.root); scene.add(this.world);
    this.bones = HAND.J.map((p) => { const b = new T.Bone(); b.position.copy(p); this.root.add(b); return b; }); this.root.updateMatrixWorld(true); const inv = HAND.J.map((p) => new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
    this.mesh = new T.SkinnedMesh(HAND.geo, HAND.skin); this.root.add(this.mesh); this.skeleton = new T.Skeleton(this.bones, inv); this.mesh.bind(this.skeleton, new T.Matrix4()); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.sleeve = new T.Mesh(HAND.sleeve, HAND.cloth); this.sleeve.castShadow = this.sleeve.receiveShadow = true; this.sleeve.frustumCulled = false; this.root.add(this.sleeve); { const m = new T.Mesh(new T.SphereGeometry(.20, 24, 16), new T.MeshStandardMaterial({ color: 0x1c1c1e, roughness: .95 })); m.scale.set(1.12, .84, 1); m.position.set(-.01, -.02, .24); this.sleeve.add(m); }      // the inside of the cuff
    this.elbow = v3(3.3, 1.2, 5.8); this.home = this.elbow.clone(); this.p = v3(2.4, .5, 3.5); this.q = new Q4(); this.f = POSE.rest; this.mode = null; this.seed = side > 0 ? 0 : 40; this.k = 1; this.fk = Array.from({ length: 5 }, () => [v3(), v3(), v3(), v3()]); }
  fingers(F) {                                                        // bend the fingers, and remember where the tips ended up
    const q = new Q4(), r = new Q4(), a = v3(); HAND.chain.forEach((c, i) => { const w = F[i], p = HAND.J[c[0]].clone();
      if (i) q.setFromAxisAngle(a.set(0, 1, 0), w[0]).multiply(r.setFromAxisAngle(HAND.axis[i][0], w[1])); else q.setFromAxisAngle(a.set(0, 1, 0), -w[0]).multiply(r.setFromAxisAngle(a.set(0, 0, 1), w[1])).multiply(r.setFromAxisAngle(HAND.axis[0][0], w[1] * .35));
      for (let k = 0; k < 3; k++) { if (k) q.multiply(r.setFromAxisAngle(HAND.axis[i][k], w[k + 1])); this.bones[c[k]].position.copy(p); this.bones[c[k]].quaternion.copy(q); this.fk[i][k].copy(p); p.add(a.copy(HAND.J[c[k + 1]]).sub(HAND.J[c[k]]).applyQuaternion(q)); } this.bones[c[3]].position.copy(p); this.bones[c[3]].quaternion.copy(q); this.fk[i][3].copy(p); }); }
  pinchPoint(F) { this.fingers(F); return this.fk[0][3].clone().lerp(this.fk[1][3].clone().lerp(this.fk[2][3], .35), .52); }
  go(fn, dur, lift = 0) { this.from = { p: this.p.clone(), q: this.q.clone(), f: this.f }; this.fn = fn; this.dur = dur; this.t = 0; this.lift = lift; }
  update(dt, T_) {
    this.t += dt; const k = ease5(this.t / this.dur), to = this.fn(this.t, T_), o = this.from; this.p.lerpVectors(o.p, to.p, k); this.p.y += this.lift * Math.sin(PI * k); this.q.slerpQuaternions(o.q, to.q, k); this.f = k < 1 ? blend(o.f, to.f, ease(this.t / this.dur)) : to.f; this.k = k;
    const s = this.seed, live = to.hold ? 0 : 1, br = calm ? 0 : live; this.root.position.copy(this.p); this.root.position.x += br * .012 * Math.sin(T_ * .9 + s); this.root.position.y += br * .010 * Math.sin(T_ * 1.4 + s * 2); this.root.quaternion.copy(this.q);
    const F = br ? this.f.map((f, i) => f.map((v, j) => j ? v + .018 * Math.sin(T_ * (.7 + i * .13) + i * 1.9 + s + j) : v)) : this.f; this.fingers(F);
    // the forearm points back to an elbow below the screen
    this.elbow.lerp(to.elbow || this.home, 1 - Math.exp(-dt * 7)); const d = this.elbow.clone().sub(this.root.position).normalize().applyQuaternion(this.root.quaternion.clone().invert()), back = v3(0, 0, 1); this.sleeve.quaternion.setFromUnitVectors(back, d); const w = this.bones[HAND.bones.indexOf('wrist')]; w.quaternion.slerpQuaternions(new Q4(), this.sleeve.quaternion, .55);
    this.world.updateMatrixWorld(true); this.skeleton.update(); }
}
const basis = (fwd, back) => { const f = fwd.clone().normalize(), b = back.clone().addScaledVector(f, -back.dot(f)).normalize(), z = f.clone().negate(), x = b.clone().cross(z); return new Q4().setFromRotationMatrix(new T.Matrix4().makeBasis(x, b, z)); };       // where the fingers point, where the back of the hand faces

/* ---------- The knife: a karambit, gold and heat-colored steel, etched like the notebook ---------- */
let knife;
function makeKnife(etch) {
  const g = new T.Group(), n = 256, c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 1024, 90); [[0, '#ffcf6b'], [.16, '#ff9a3d'], [.34, '#ff3f74'], [.52, '#a22cff'], [.70, '#2f55ff'], [.86, '#16c7f0'], [1, '#c8fff2']].forEach(([a, b]) => gr.addColorStop(a, b)); x.fillStyle = gr; x.fillRect(0, 0, 1024, 256);
  x.globalCompositeOperation = 'multiply'; x.globalAlpha = .34; x.drawImage(etch, 0, 1150, 1024, 700, 0, 0, 1024, 256); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; const map = asTexture(c);
  const r = document.createElement('canvas'); r.width = 1024; r.height = 256; const y = r.getContext('2d'); y.filter = 'invert(1)'; y.drawImage(etch, 0, 1150, 1024, 700, 0, 0, 1024, 256); y.filter = 'none'; y.globalAlpha = .55; y.fillStyle = '#404040'; y.fillRect(0, 0, 1024, 256); y.globalAlpha = .10; for (let i = 0; i < 900; i++) { y.fillStyle = Math.random() < .5 ? '#fff' : '#000'; y.fillRect(0, Math.random() * 256, 1024, .7); } const rough = new T.CanvasTexture(r);
  const steel = new T.MeshPhysicalMaterial({ map, metalness: 1, roughness: .5, roughnessMap: rough, envMapIntensity: 3.3, clearcoat: .8, clearcoatRoughness: .08 }), edge = new T.MeshStandardMaterial({ color: 0xf2f4f8, metalness: 1, roughness: .16, envMapIntensity: 2.2 }), gold = new T.MeshStandardMaterial({ color: 0xf2b84a, metalness: 1, roughness: .24, envMapIntensity: 1.9 });
  const gc = document.createElement('canvas'); gc.width = gc.height = 128; const gx = gc.getContext('2d'); for (let i = 0; i < 128; i++) for (let j = 0; j < 128; j++) { const v = 128 + 60 * Math.sin((i + j) * PI / 8) * Math.sin((i - j) * PI / 8) + Math.random() * 30; gx.fillStyle = `rgb(${v},${v},${v})`; gx.fillRect(i, j, 1, 1); } const bump = new T.CanvasTexture(gc); bump.wrapS = bump.wrapT = T.RepeatWrapping; bump.repeat.set(9, 3); const scale = new T.MeshStandardMaterial({ color: 0x141415, roughness: .72, bumpMap: bump, bumpScale: 1.2, envMapIntensity: 1.2 });
  // the center line: ring, handle, then the claw. Lengths in the same ten-centimeter units
  const L1 = 1.02, L2 = .86, turn = (s) => s < L1 ? mix(.20, -.12, s / L1) : -.12 - 1.18 * Math.pow((s - L1) / L2, 1.15), line = []; { let px = .135, py = 0; const m = 200; for (let i = 0; i <= m; i++) { const s = i / m * (L1 + L2), a = turn(s); line.push([px, py, a, s]); px += Math.cos(a) * (L1 + L2) / m; py += Math.sin(a) * (L1 + L2) / m; } }
  const at = (s) => { const k = clamp(s / (L1 + L2)) * 200, i = Math.min(199, Math.floor(k)), f = k - i, A = line[i], B = line[i + 1]; return [mix(A[0], B[0], f), mix(A[1], B[1], f), mix(A[2], B[2], f)]; };
  function sweep(n_, section, s0, s1, mat, across = false) {         // pull a cross section along the line; hard edges stay hard
    const P = [], U = [], ix = []; const secs = []; for (let i = 0; i <= n_; i++) { const s = mix(s0, s1, i / n_), [a, b, th] = at(s); secs.push(section((i / n_), s).map(([o, z]) => [a - Math.sin(th) * o, b + Math.cos(th) * o, z, i / n_, o])); } const m = secs[0].length;
    for (let k = 0; k < m; k++) { const base = P.length / 3; for (let i = 0; i <= n_; i++) for (const e of [k, (k + 1) % m]) { P.push(secs[i][e][0], secs[i][e][1], secs[i][e][2]); U.push(i / n_, across ? secs[i][e][4] / .32 + .5 : e === k ? 0 : 1); } for (let i = 0; i < n_; i++) { const a = base + i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
    for (const end of [0, n_]) { const base = P.length / 3; secs[end].forEach((p) => { P.push(p[0], p[1], p[2]); U.push(end / n_, .5); }); for (let k = 1; k < m - 1; k++) end ? ix.push(base, base + k, base + k + 1) : ix.push(base, base + k + 1, base + k); }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); G.setIndex(ix); G.computeVertexNormals(); const M = new T.Mesh(G, mat); M.castShadow = M.receiveShadow = true; M.material.side = T.DoubleSide; g.add(M); return M; }
  const th = .019, wide = (u) => .148 * Math.pow(1 - Math.pow(u, 2.3), .62), inner = (u) => .150 * Math.pow(1 - Math.pow(u, 1.9), .8);     // back of the blade, and its inside edge
  const cut = (u) => mix(inner(u), -wide(u), .40);
  sweep(90, (u) => { const a = wide(u), b = -inner(u), m = mix(b, a, .46), z = th * (1 - .55 * u); return [[a, z * .8], [m, z], [m, -z], [a, -z * .8]]; }, L1 - .02, L1 + L2, steel, true);
  sweep(90, (u) => { const a = wide(u), b = -inner(u), m = mix(b, a, .46), e = mix(b, a, .10), z = th * (1 - .55 * u); return [[m, z], [e, z * .30], [e, -z * .30], [m, -z]]; }, L1 - .02, L1 + L2, steel, true);
  sweep(90, (u) => { const a = wide(u), b = -inner(u), e = mix(b, a, .101), z = th * (1 - .55 * u); return [[e, z * .30], [b, .0006], [b, -.0006], [e, -z * .30]]; }, L1 - .02, L1 + L2, edge);
  const grip = (u) => .118 + .020 * Math.sin(u * PI) + .012 * Math.cos(u * PI * 6.2) * Math.sin(u * PI), up = (u) => .112 + .012 * Math.sin(u * PI);
  sweep(60, (u) => [[up(u) + .010, .022], [-grip(u) - .010, .022], [-grip(u) - .010, -.022], [up(u) + .010, -.022]], -.0, L1 + .03, gold);
  for (const z of [1, -1]) sweep(60, (u) => { const A = up(u), B = -grip(u), e = ease(u / .05) * ease((1 - u) / .05), o = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * PI; o.push([mix((A + B) / 2, 0, 0) + Math.cos(a) * (A - B) / 2 * (.9 + .1 * e), z * (.022 + Math.pow(Math.sin(a), .55) * .042 * (.5 + .5 * e))]); } return o; }, .05, L1 - .03, scale);
  const ring = new T.Mesh(new T.TorusGeometry(.152, .030, 20, 64), gold); ring.scale.z = .95; ring.castShadow = true; g.add(ring);
  for (const s of [.16, .52, .88]) { const [a, b] = at(s); for (const z of [1, -1]) { const k = new T.Mesh(new T.CylinderGeometry(.026, .026, .012, 24), gold); k.rotation.x = PI / 2; k.position.set(a, b - .004, z * .066); g.add(k); const h = new T.Mesh(new T.CylinderGeometry(.011, .011, .013, 6), scale); h.rotation.x = PI / 2; h.position.set(a, b - .004, z * .0665); g.add(h); } }
  g.visible = false; return g; }

/* ---------- What the hands do ---------- */
const state = { flips: 0, wait: [], busy: false, idle: 0, next: Math.round(rand([3, 5])), idleTrick: rand(TRICK_IDLE), trick: null, trickSide: 1, cover: 0, coverGo: 0, looks: { x: 0, y: 0 } };
let right, left, cover, back, spine, stackR, stackL, leaves = [], current = null;
const other = (h) => h === right ? left : right;
const pageTop = (x, isRight) => topAt(Math.min(W, Math.abs(x)), isRight);
/* Resting places. Everything is described for the right hand; the left one lives in the mirror */
function resting(h) { return () => { const mine = h === right, open = turned >= 0 || state.cover > .5, y = open ? BOARD + THICK * (mine ? 1 - book.f : book.f) : mine ? .25 : 0; const wide = view.narrow ? .1 : 0;
  return open || mine ? { p: v3(1.98 - wide, y + .42, 1.62), q: basis(v3(-.52, -.26, -.86), v3(.30, 1, -.05)), f: POSE.rest } : { p: v3(2.02 - wide, .40, 1.55), q: basis(v3(-.36, -.24, -.9), v3(.25, 1, 0)), f: POSE.rest }; }; }
/* Holding the edge of a sheet: thumb on top, fingers under, the wrist rolling over with the paper */
function holding(h, leaf, z = .62) { const s = h.side; return () => { const e = leaf.edge(z, .06); let a = s > 0 ? e.a : PI - e.a; a = clamp(a, -.4, 2.3); const x = e.x * s, d = v3(Math.cos(a), Math.sin(a), 0), n = v3(-Math.sin(a), Math.cos(a), 0), r = clamp(a / 2.3);
  const fwd = v3(mix(-.60, -.50, r), mix(-.08, -.02, r), -.80), bk = d.clone().multiplyScalar(.80).addScaledVector(n, mix(.62, -.05, r)); const q = basis(fwd, bk), pin = h.pinchPoint(POSE.pinch); return { p: v3(x, e.y, z).sub(pin.applyQuaternion(q)), q, f: POSE.pinch, hold: true }; }; }
const raised = (h) => () => ({ p: v3(2.25, 1.02, 1.9), q: basis(v3(-.5, -.34, -.8), v3(.42, 1, 0)), f: POSE.open });

function flip(dir) {                                                  // +1 onward, -1 back
  const N = turned + state.wait.reduce((a, b) => a + b, 0) + (state.busy ? state.dir : 0) + dir; if (N < -1 || N > SHEETS || state.wait.length > 5) return false; state.wait.push(dir); state.idle = 0; return true; }
function begin() {
  const dir = state.dir = state.wait.shift(), h = dir > 0 ? right : left, o = other(h), isCover = dir > 0 ? turned < 0 : turned === 0, hurry = state.hurry = 1 + Math.min(isCover ? .35 : 1.5, state.wait.length * .5); state.busy = true; state.t = 0; state.phase = 'reach'; state.hand = h; state.isCover = isCover;
  let leaf; if (isCover) leaf = current = coverLeaf; else { leaf = current = leaves.find((l) => !l.group.visible) || leaves[0]; leaf.put(dir > 0 ? turned : turned - 1); leaf.t = dir > 0 ? 0 : 1; leaf.pull = 0; leaf.twist = 0; leaf.shape(); }
  leaf.dir = dir; leaf.free = false; leaf.v = 0; if (!isCover) { under(leaf, dir); } h.go(holding(h, leaf, isCover ? .72 : .70 + Math.random() * .22), .34 / hurry, .16); if (!state.trick) o.go(resting(o), .4); }
function under(leaf, dir) { if (dir > 0) stackR.top.material.map = page((leaf.sheet + 1) * 2 + 1); else stackL.top.material.map = leaf.sheet ? page(leaf.sheet * 2) : bare; }
/* The cover moves like a stiff sheet */
const coverLeaf = { t: 0, get a() { return PI * ease(this.t); }, edge(z) { const a = this.a, y0 = mix(BOARD + THICK, BOARD, ease(this.t)); return { x: Math.cos(a) * (W - .05) - Math.sin(a) * BOARD * .5, y: y0 + Math.sin(a) * (W - .05) + Math.cos(a) * BOARD * .5, a, z }; }, shape() {} };

function moveLeaf(l, dt) {                                            // once let go, the sheet falls the rest of the way on its own
  const goal = l.dir > 0 ? 1 : 0; if (l.free) { const togo = Math.abs(goal - l.t); l.v = Math.min(l.v + dt * (l === coverLeaf ? 5.5 : 4.2) * state.hurryFall, 1.1 + togo * 3.2); if (togo < .22 && l !== coverLeaf) l.v = Math.max(.35, l.v * (1 - dt * 7)); l.t += l.dir * l.v * dt; l.pull = mix(l.pull, -l.dir * .75, 1 - Math.exp(-dt * 9)); l.twist = mix(l.twist || 0, 0, 1 - Math.exp(-dt * 5)); if (togo <= l.v * dt + 1e-4) { l.t = goal; l.free = false; landed(l); } } l.shape(); }
function landed(l) { if (l !== coverLeaf) { if (l.dir > 0) { stackL.top.material.map = page(l.sheet * 2 + 2); } else stackR.top.material.map = page(l.sheet * 2 + 1); l.group.visible = false; } }
function run(dt, T_) {
  if (!state.busy) { if (state.wait.length && !coverLeaf.free && !leaves.some((l) => l.group.visible && l.free && l.dir !== state.wait[0]) && !(state.trick && state.trick.h === (state.wait[0] > 0 ? right : left))) begin(); else return; }
  state.t += dt; const h = state.hand, l = current, R = .34 / state.hurry, C = FLIP * .52 / state.hurry;
  if (state.phase === 'reach' && state.t >= R + .02) { state.phase = 'carry'; state.t = 0; const o = other(h); if (!state.trick) o.go(raised(o), C * .8); }
  else if (state.phase === 'carry') { const k = clamp(state.t / C), go = Math.pow(ease(k * .88), .92) * .52; l.t = l.dir > 0 ? go : 1 - go; l.pull = l.dir * mix(0, 1.55, Math.sin(PI * clamp(k * .82))); l.twist = l.dir * .085 * Math.sin(PI * clamp(k));
    if (l !== coverLeaf || true) state.f1 = clamp((turned + (l.dir > 0 ? 1 : -1)) / SHEETS);
    if (k >= 1) { l.free = true; l.v = .9 * state.hurry; state.hurryFall = state.hurry; turned += l.dir; state.phase = 'done'; state.busy = false; state.flips++; const o = other(h); h.go(resting(h), .55 / state.hurry, .12); if (!state.trick) o.go(resting(o), .60 / state.hurry, .02); } }
}

/* Knife tricks. Always the right hand: gone for a moment, back with the knife, then gone again */
const TRICKS = {
  spin: { long: 4.3, turns: 4 }, toss: { long: 4.4, turns: 3 }, roll: { long: 4.8, turns: 6 }
};
let lastTrick = '';
function trick(name) { if (state.trick || !knife) return; const all = Object.keys(TRICKS).filter((k) => k !== lastTrick); name = TRICKS[name] ? name : all[Math.floor(Math.random() * all.length)]; lastTrick = name; const h = right; state.trick = { name, t: 0, h, ...TRICKS[name], from: 0 }; h.go(() => ({ p: v3(2.9, -.2, 4.6), q: basis(v3(-.2, -.5, -.8), v3(.5, 1, 0)), f: POSE.fist }), .42); state.idle = 0; state.idleTrick = rand(TRICK_IDLE); state.next = state.flips + Math.round(rand(TRICK_EVERY)); }
const key = (t, ...a) => { if (t <= a[0]) return a[1]; for (let i = 2; i < a.length; i += 2) if (t < a[i]) return mix(a[i - 1], a[i + 1], ease((t - a[i - 2]) / (a[i] - a[i - 2]))); return a[a.length - 1]; };
function tricks(dt) {
  const s = state.trick; if (!s) return; const h = s.h, was = s.t; s.t += dt; const IN = .42, t = s.t - IN, end = s.long;
  if (was < IN && s.t >= IN) { knife.visible = true; h.root.add(knife); h.go(() => showing(s, state.trick ? state.trick.t - IN : 0), .5); }
  if (t > 0) { // the knife hangs on the first finger by its ring
    const n = s.name, grip = -.42; let spin = grip, hop = 0;
    if (n === 'spin') spin = grip + 2 * PI * s.turns * key(t, .75, 0, 2.35, 1); else if (n === 'roll') spin = grip - 2 * PI * s.turns * key(t, .70, 0, 1.6, .55, 1.75, .55, 2.9, 1); else { spin = grip + 2 * PI * key(t, .6, 0, 1.15, 1); const u = clamp((t - 1.35) / .80); hop = 4 * u * (1 - u); spin += 2 * PI * 2 * ease(u) * (u > 0 && u < 1 ? 1 : u >= 1 ? 1 : 0); }
    s.loose = n === 'toss' ? key(t, .45, 0, .62, 1, 1.12, 1, 1.25, 0, 1.33, 0, 1.45, 1, 2.0, 1, 2.16, 0) : n === 'roll' ? key(t, .5, 0, .7, 1, 2.85, 1, 3.0, 0) : key(t, .55, 0, .75, 1, 2.3, 1, 2.48, 0);
    const i = 1, c = HAND.chain[i], b = h.bones[c[0]], a = h.fk[i][0], e = h.fk[i][1], d = e.clone().sub(a).normalize(), z = d.clone().negate(), x = v3(1, 0, 0).addScaledVector(z, -v3(1, 0, 0).dot(z)).normalize(), y = z.clone().cross(x), m = new T.Matrix4().makeBasis(x, y, z), q = new Q4().setFromRotationMatrix(m);
    const tip = h.fk[i][2], up = s.loose || 0; if (up) { d.lerp(tip.clone().sub(e).normalize(), up); } knife.position.copy(a).lerp(e, .62).lerp(e.clone().lerp(tip, .55), up).addScaledVector(y, -.035); knife.quaternion.copy(q).multiply(new Q4().setFromAxisAngle(v3(0, 0, 1), spin)).multiply(new Q4().setFromAxisAngle(v3(1, 0, 0), PI));
    if (hop > 0) { const w = h.root.quaternion.clone().invert(); knife.position.add(v3(-.12 * hop, .88 * hop, .06 * hop).applyQuaternion(w)); }
  }
  if (t > end && !s.out) { s.out = true; h.go(() => ({ p: v3(2.9, -.3, 4.7), q: basis(v3(-.2, -.5, -.8), v3(.5, 1, 0)), f: POSE.fist }), .45); } if (s.out && t > end + .47) { knife.visible = false; state.trick = null; h.go(resting(h), .7); }
}
function showing(s, t) {                                              // the hand while it plays
  const l = s.loose || 0, end = s.long, n = s.name, a = key(t, 0, 0, .5, 1), show = n === 'spin' ? key(t, 2.6, 0, 3.05, 1, 3.6, 1, 4.1, 0) : n === 'roll' ? key(t, 3.1, 0, 3.5, 1, 4.1, 1, 4.6, 0) : key(t, 2.35, 0, 2.8, 1, 3.6, 1, 4.2, 0), dip = n === 'toss' ? key(t, 1.2, 0, 1.34, -.12, 1.5, .10, 1.95, .02, 2.14, -.14, 2.4, 0) : 0;
  const fwd = v3(-.62, .30, -.70).lerp(v3(-.34, .84, -.30), l).lerp(v3(-.80, .10, -.45), show), bk = v3(.55, .55, .30).lerp(v3(.42, .25, .85), l).lerp(v3(-.05, .75, .72), show);
  return { elbow: v3(2.5, mix(.8, -1.6, l), 5.2), p: v3(mix(mix(1.35, 1.30, l), 1.05, show), mix(1.75, n === 'toss' ? .85 : 1.15, l) + dip + .03 * Math.sin(t * 5), mix(mix(1.95, 1.75, l), 1.85, show)), q: basis(fwd, bk), f: blend(POSE.fist, POSE.spin, l), hold: true }; }

/* ---------- Drawing ---------- */
const view = { narrow: false };
function size() { const w = innerWidth, h = innerHeight, a = w / h; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (w * h)))); renderer.setSize(w, h, false); camera.aspect = a; view.narrow = a < 1; const need = view.narrow ? 3.95 : 4.7, tall = 3.55, f = Math.tan(15 * PI / 180), d = Math.max(need / 2 / f / a, tall / 2 / f); view.d = d; camera.updateProjectionMatrix(); }
const eye = { x: 0, y: 0, open: 0 };
function look(dt) { const k = 1 - Math.exp(-dt * 3); eye.x = mix(eye.x, calm ? 0 : state.looks.x, k); eye.y = mix(eye.y, calm ? 0 : state.looks.y, k); eye.open = mix(eye.open, turned >= 0 || state.cover > .3 ? 1 : 0, 1 - Math.exp(-dt * 3.2)); const cx = mix(W / 2, 0, eye.open), tilt = 1.02 + eye.y * .05, yaw = eye.x * .07; const d = view.d * mix(.86, 1, eye.open); camera.position.set(cx + Math.sin(yaw) * d * Math.cos(tilt), Math.sin(tilt) * d, Math.cos(tilt) * d * Math.cos(yaw) + .28); camera.lookAt(cx, .05, .28); }
function frame(dt, T_) {
  state.idle += dt; if (!state.trick && !state.busy && !state.wait.length && turned >= 0 && (state.flips >= state.next && right.k >= .98 || state.idle > state.idleTrick)) trick();
  run(dt, T_); for (const l of leaves) if (l.group.visible) moveLeaf(l, dt); if (coverLeaf.free) moveLeaf(coverLeaf, dt);
  book.f = mix(book.f, share(), 1 - Math.exp(-dt * 5)); state.cover = ease(coverLeaf.t); { const a = coverLeaf.a, y0 = mix(BOARD + THICK, BOARD, state.cover); cover.position.set(0, y0, 0); cover.rotation.z = a; const p = spine.geometry.attributes.position.array, n = p.length / 6, yt = mix(BOARD * 2 + THICK, .001, state.cover); for (let i = 0; i < n; i++) { const u = i / (n - 1), b = -.028 * Math.sin(PI * u) * (1 - state.cover); p.set([b, yt * u, -H / 2, b, yt * u, H / 2], i * 6); } spine.geometry.attributes.position.needsUpdate = true; spine.geometry.computeVertexNormals(); spine.visible = state.cover < .98; }
  stackR.shape(); stackL.shape(); stackL.top.visible = stackL.sides.visible = turned > 0 && book.f > .0004 || turned > 0; const wd = mix(W, 2 * W, state.cover); pool.scale.set(wd * 1.52, H * 1.52, 1); pool.position.set(mix(W / 2, 0, state.cover), .001, .03);
  for (const h of [right, left]) h.update(dt, T_); tricks(dt); look(dt); renderer.render(scene, camera); }

/* ---------- What the visitor does ---------- */
let rolled = 0, lastRoll = -9e9; const roll = (px) => { const n = performance.now(); if (n - lastRoll > 220) rolled = Math.sign(px) * 85; lastRoll = n; rolled += px; while (Math.abs(rolled) >= 90) { const d = Math.sign(rolled); rolled -= d * 190; flip(d); if (Math.sign(rolled) !== d) break; } };
addEventListener('wheel', (e) => { e.preventDefault(); roll((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 20 : 1)); }, { passive: false });
addEventListener('pointermove', (e) => { state.looks.x = e.clientX / innerWidth * 2 - 1; state.looks.y = e.clientY / innerHeight * 2 - 1; });
let down = null; canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; }); canvas.addEventListener('pointerup', (e) => { if (!down) return; const dx = e.clientX - down.x; if (Math.abs(dx) > 30) flip(dx < 0 ? 1 : -1); else flip(turned < 0 || e.clientX > innerWidth / 2 ? 1 : -1); down = null; });
addEventListener('keydown', (e) => { if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); flip(1); } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); flip(-1); } else if (e.key === 'k') trick(); });
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => location.reload());

(async () => {
  const [front, rear] = await Promise.all([load('cover.webp', true), load('back.webp', true), loadHands()]);
  const outside = (img, tape) => { const c = document.createElement('canvas'); c.width = 1660; c.height = 2014; const x = c.getContext('2d'), k = 146; x.drawImage(img, tape ? k : 0, 0, 1660 - k, 2014); x.fillStyle = '#17181a'; x.fillRect(tape ? 0 : 1660 - k, 0, k, 2014); x.globalAlpha = .10; for (let y = 0; y < 2014; y += 3) { x.fillStyle = y % 6 ? '#fff' : '#000'; x.fillRect(tape ? 0 : 1660 - k, y, k, 1); } x.globalAlpha = .35; x.fillStyle = '#000'; x.fillRect(tape ? k : 1660 - k - 5, 0, 5, 2014); return new T.MeshPhysicalMaterial({ map: asTexture(c), roughness: .62, clearcoat: .16, clearcoatRoughness: .4, envMapIntensity: .75 }); };
  const inside = new T.MeshStandardMaterial({ map: bare, roughness: .92 }); cover = board(outside(front.image, true), inside); back = board(inside, outside(rear.image, false)); scene.add(cover, back);
  { const g = new T.BufferGeometry(), n = 9, ix = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); g.setIndex(ix); spine = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x17181a, roughness: .7, side: T.DoubleSide })); spine.castShadow = true; spine.frustumCulled = false; scene.add(spine); }
  stackR = new Stack(true); stackL = new Stack(false); stackR.top.material.map = page(1); stackL.top.material.map = bare; leaves = Array.from({ length: 5 }, () => new Leaf()); knife = makeKnife(front.image); scene.add(knife);
  right = new Hand(1); left = new Hand(-1); for (const h of [right, left]) { h.p.set(2.9, -.3, 4.8); h.q.copy(basis(v3(-.3, -.4, -.8), v3(.3, 1, 0))); h.go(resting(h), 1.1); }
  size(); addEventListener('resize', size); let clock = 0;
  if (location.hash === '#knife') setTimeout(() => trick(), 1600);
  window.notebook = { state, flip, trick, right, left, leaves, book, cover: coverLeaf, camera, renderer, scene, get turned() { return turned; }, set turned(n) { turned = n; book.f = share(); coverLeaf.t = n >= 0 ? 1 : 0; stackR.top.material.map = page(n * 2 + 1); stackL.top.material.map = n > 0 ? page(n * 2) : bare; }, POSE, step(dt) { clock += dt; frame(dt, clock); } };
  // draw everything once before anyone sees it, so nothing has to be prepared mid-flip
  leaves[0].put(0); leaves[0].shape(); knife.visible = true; frame(.001, 0); renderer.getContext().finish(); leaves[0].group.visible = false; knife.visible = false; document.body.classList.add('ready');
  let last = performance.now(); const loop = (now) => { const dt = Math.min(.034, Math.max(0, (now - last) / 1000)); last = now; clock += dt; frame(dt, clock); requestAnimationFrame(loop); }; if (!window.STILL) requestAnimationFrame(loop);
})();
