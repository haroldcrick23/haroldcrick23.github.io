import * as T from './three.js?v=5';
import { PAGES } from './pages.js?v=13';
import { makeKnife } from './knife.js?v=3';

/* ---------- Things you can change ---------- */
const SHEETS      = Math.ceil((Math.max(1, ...Object.keys(PAGES).map(Number)) + 1) / 2), END = SHEETS - 1;      // as many sheets as there are pages to show. page 0 is the inside of the cover. turning past the last one shuts the book, and there is its back
const TRICK_EVERY = [5, 9];          // the knife comes out after this many pages, at random
const TRICK_IDLE  = [14, 28];        // or after this many seconds of nothing happening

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
const load = (n, color, v = 2) => loader.loadAsync('notebook/' + n + '?v=' + v).then((t) => { if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; });

/* ---------- Light: a tall window up and to the left, a white room all around ---------- */
{ const room = new T.Scene(), box = (x, y, z, w, h, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c, c, c), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.add(new T.Mesh(new T.SphereGeometry(12, 24, 12), new T.MeshBasicMaterial({ color: new T.Color(.40, .41, .43), side: T.BackSide })));
  box(-6, 6, 4, 5, 5, 9); box(7, 3, 3, 1.2, 6, 6); box(0, 8, -3, 8, 1.2, 7); box(0, -7, 0, 12, 12, .45); box(5, 6, -6, 2, 3, 4); box(1.5, 1, 8, 3, 2, .05); box(-8, 0, -2, 1, 6, 4);
  const p = new T.PMREMGenerator(renderer); scene.environment = p.fromScene(room, .02).texture; scene.environmentIntensity = .60; p.dispose(); }
/* What the knife mirrors: a photographer's room. White above, a dark line along the horizon, a few tall lamps to flash as it turns */
const studio = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); [[0, '#ffffff'], [.30, '#e9ecf0'], [.44, '#a9adb3'], [.505, '#565a60'], [.55, '#8f949b'], [.72, '#cfd2d6'], [1, '#e6e7e9']].forEach(([a, k]) => g.addColorStop(a, k)); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  x.filter = 'blur(7px)'; for (const [u, w, k, a] of [[.08, 34, '#ffffff', .95], [.21, 26, '#4b4f56', .75], [.33, 44, '#ffffff', .9], [.47, 22, '#565a61', .7], [.60, 40, '#ffffff', .95], [.74, 30, '#50545b', .7], [.88, 40, '#ffffff', .8]]) { x.globalAlpha = a; x.fillStyle = k; x.fillRect(u * 512 - w / 2, 40, w, 190); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const room = new T.Scene(); room.add(new T.Mesh(new T.SphereGeometry(10, 48, 24), new T.MeshBasicMaterial({ map: t, side: T.BackSide, color: new T.Color(.80, .79, .775) }))); for (const [X, Y, Z, w, h] of [[-5, 5, 4, 2.4, 5], [6, 2, 5, 1, 6], [0, 7, -3, 7, 1]]) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(3.6, 3.6, 3.7), side: T.DoubleSide })); m.position.set(X, Y, Z); m.lookAt(0, 0, 0); room.add(m); }
  const p = new T.PMREMGenerator(renderer), e = p.fromScene(room, .01).texture; p.dispose(); return e; })();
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
const bare = sheetOf(() => {}), drawn = new Map(), art = new Map(), dressed = new Set();      // bare: plain white paper
function written(n, p) { if (!drawn.has(n)) drawn.set(n, sheetOf((x) => { if (p.ruled) rule(x); const cm = PW / 18.4; x.fillStyle = '#22242c'; x.font = `${.62 * cm}px "Bradley Hand", "Segoe Print", cursive`; (p.text || '').split('\n').forEach((l, i) => x.fillText(l, 3.4 * cm, (3.1 + .87 * i - .14) * cm)); })); return drawn.get(n); }
function look(n, loose) { const p = n >= 0 && n <= SHEETS * 2 && PAGES[n]; if (!p) return bare; const u = loose && p.sheer || p.image; return u ? art.get(u)?.t || bare : written(n, p); }      // the picture for page n, or white paper until it is here
function show(m, n, loose = false) { if (m.userData.film) { m.userData.n = n; return; } m.userData.n = n; m.userData.loose = loose; dressed.add(m); m.map = m.emissiveMap = look(n, loose); }
let thin = Math.min(screen.width, screen.height) < 700, lines = 0;    // phones and slow connections get the smaller pictures
const files = new Map(), urls = (n) => { const p = PAGES[n]; return p ? [p.image, p.sheer].filter(Boolean) : []; };
async function pull(u, small = thin) {                                // download one picture and keep it; every page is on its way long before it is needed
  const f = files.get(u) || { blob: null, tries: 0 }; files.set(u, f); lines++; f.lines = (f.lines || 0) + 1;
  try { const r = await fetch(small ? u.replace('/pages/', '/pages/small/') : u, { signal: AbortSignal.timeout?.(30000) }); if (!r.ok) throw r.status; const b = await r.blob(); f.blob ||= b; } catch (e) { if (++f.tries > 4) f.failed = true; f.again = performance.now() + 600 * f.tries; }
  lines--; f.lines--; }
async function fetchArt(u) {                                          // decoded away from the main thread, so a page turn never waits for it
  const a = { t: null, late: 0 }; art.set(u, a); try { if (!files.get(u)?.blob) await pull(u); const im = await createImageBitmap(files.get(u).blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none' }), t = new T.Texture(im); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; a.wait = t; } catch (e) { a.failed = true; } return a; }
function hang(a) { renderer.initTexture(a.wait); a.t = a.wait; a.wait = null; for (const m of dressed) m.map = m.emissiveMap = look(m.userData.n, m.userData.loose); }
let decoding = 0, nextLook = 0, heldAt = 0;
function tend(dt) {                                                   // nearest pages first: download all of them, unpack the ones close by, forget the ones far away
  if ((nextLook -= dt) > 0) return; nextLook = .04; const now = performance.now(), here = Math.max(0, turned) * 2 + .5, still = !state.trick && !right.act && !left.act && !leaves.some((l) => l.live), list = [];
  for (const k in PAGES) for (const u of urls(k)) list.push({ u, k: +k, d: k > here ? k - here : (here - k) * 1.6 }); list.sort((a, b) => a.d - b.d); let hung = false;
  for (const { u, k, d } of list) { const a = art.get(u), f = files.get(u);
    if (!f ? lines < 4 : !f.blob && !f.lines && !f.failed && f.again < now && lines < 4) pull(u);
    if (a?.wait) { if (!hung && (still || d < 9 || ++a.late > 30)) { hung = true; hang(a); } } else if (!a && d < 13 && decoding < 2 && files.get(u)?.blob) { decoding++; fetchArt(u).then(() => { decoding--; }); } else if (a?.t && d > 20 && k > 1) { a.t.image.close?.(); a.t.dispose(); art.delete(u); } } }
function ready(d) {                                                   // are the pictures for the next turn here? if not, the hand waits: no page is ever shown blank
  const N = turned + [right, left].reduce((a, h) => a + (h.act && h.act.dir && !h.act.counted ? h.act.dir : 0), 0), miss = (d > 0 ? [2 * N + 1, 2 * N + 2, 2 * N + 3] : [2 * N, 2 * N - 1, 2 * N - 2]).flatMap(urls).filter((u) => !(art.get(u)?.t || art.get(u)?.failed || files.get(u)?.failed));
  if (!miss.length) { heldAt = 0; return true; } const now = performance.now(); heldAt ||= now; if (now - heldAt > 1200) { thin = true; for (const u of miss) { const f = files.get(u); if (f && !f.blob && !f.rush) { f.rush = true; pull(u, true); } } } return false; }

const FILM = new T.Color().setRGB(.99, 0, 0, T.SRGBColorSpace);
const WHITE = new T.Color(1.06, 1.095, 1.14);                          // the window is a little warm; the paper should not be
const filmMat = (side) => { const m = new T.MeshBasicMaterial({ color: FILM, side, transparent: true, depthWrite: false, toneMapped: false }); m.blending = 5; m.blendSrc = 207; m.blendDst = 202; m.blendSrcAlpha = 201; m.blendDstAlpha = 200; m.userData.film = true; return m; };      // red plastic: multiplies whatever is behind it, like the real thing
const cutMat = (side) => { const m = paperMat(side); m.alphaTest = .5; return m; };                                                        // a page with a hole in it
const kindOf = (sheet) => { const p = PAGES[sheet * 2 + 1]; return p?.film ? 2 : p?.cut ? 3 : p?.sheer ? 1 : 0; };
const paperMat = (side, sheer) => new T.MeshStandardMaterial({ color: WHITE, map: bare, emissiveMap: bare, roughness: sheer ? .55 : .94, side, shadowSide: T.DoubleSide, envMapIntensity: 1.34, emissive: 0xfffdfa, emissiveIntensity: sheer ? .135 : .08, transparent: !!sheer, depthWrite: !sheer });      // sheer: tracing paper
const halfAt = (s) => { const d = s - (W - R_CORNER); return d <= 0 ? H / 2 : H / 2 - R_CORNER + Math.sqrt(Math.max(0, R_CORNER * R_CORNER - d * d)); };

/* ---------- The body of the book ----------
   Two stiff covers hinged at the spine, each with its stack of sheets. x runs across the open book, y out of the page, z down the page.
   Both halves have weight. A hand holds a half up; without one it drops, swings, and hangs from the spine */
let turned = -1;                                                     // sheets lying on the left. -1: shut, the front cover up. SHEETS: shut the other way, the back cover up
const half = () => ({ a: .10, v: 0, grip: 1, want: 1 });              // angle of the half, how fast it is moving, how firmly it is held
const body = { f: 0, open: 0, end: 0, endFree: 0, low: 0, R: half(), L: half(), roll: 0, rollV: 0, nod: 0, fold: 0, nodV: 0, sag: 0, sagV: 0, away: 0, m: new M4(), mir: new M4(), inv: new M4(), shake: 0 };
const share = () => clamp(turned / Math.max(1, END)), REST = .115;
const gutter = () => THICK * (1 - Math.min(.74, 2.6 * Math.min(body.f, 1 - body.f)) * body.open);
const side = { R: { sg: 1 }, L: { sg: -1 } };
function profile(s, h, gn, bul) { const e = Math.exp(-s / .11), u = s / .30; return h + (gn - h) * e + bul * u * Math.exp(1 - u); }
function setSides() {
  const g = gutter(); for (const k of ['R', 'L']) { const o = side[k], b = body[k], over = body.end > 0 && k === 'R', c = over ? backHinge() : null; o.a = over ? backAngle() : b.a; o.ox = over ? c.x : 0; o.oy = over ? c.y : 0; o.h = THICK * (k === 'R' ? 1 - body.f : body.f); o.dx = Math.cos(o.a); o.dy = Math.sin(o.a); o.gd = -o.ox * o.dx + (g - o.oy) * o.dy; o.gn = o.ox * o.dy + (g - o.oy) * o.dx; o.bul = .050 * body.open * Math.min(1, o.h / .03) * (.6 + .4 * o.h / THICK); feel(o); } }
const FEEL = 48, FAR = .72;                                           // the shape of the stack near the spine, looked up by where a point lies over it
function feel(o) { const T_ = o.map ??= new Float32Array(FEEL + 1), lo = o.lo = Math.min(0, o.gd) - .002, st = (FAR - lo) / FEEL; T_.fill(-1); let d0 = o.gd, n0 = o.gn; for (let i = 1; i <= 90; i++) { const s = i / 90 * (FAR + .16), d1 = s + o.gd * Math.exp(-s / .11), n1 = profile(s, o.h, o.gn, o.bul), a = Math.max(0, Math.ceil((Math.min(d0, d1) - lo) / st)), b = Math.min(FEEL, Math.floor((Math.max(d0, d1) - lo) / st)); for (let k = a; k <= b; k++) { const t = (lo + k * st - d0) / (d1 - d0 || 1e-9); T_[k] = Math.max(T_[k], n0 + (n1 - n0) * t); } d0 = d1; n0 = n1; } for (let k = 0; k <= FEEL; k++) if (T_[k] < 0) T_[k] = k ? T_[k - 1] : o.gn; }
function top(o, d) { if (d >= FAR) return profile(d, o.h, o.gn, o.bul); const f = (d - o.lo) / (FAR - o.lo) * FEEL, i = Math.floor(f); return i < 0 ? o.gn : o.map[i] + (o.map[Math.min(FEEL, i + 1)] - o.map[i]) * (f - i); }
const onSide = (o, s, lift = 0) => { const e = Math.exp(-s / .11), n = profile(s, o.h, o.gn, o.bul) + lift, d = s + o.gd * e; return [(o.ox || 0) + o.dx * d - o.dy * n, (o.oy || 0) + o.dy * d + o.dx * n]; };       // a point on the open page, seen from its own side
function swing(b, k, dt) {                                           // one half on its hinge
  const other = k === 'R' ? body.L : body.R, g = b.grip, free = -.70 - .12 * (k === 'R' ? 1 - body.f : body.f), w1 = 26, w0 = 8.6; let acc = g * (w1 * w1 * (REST - b.a) - 2 * .9 * w1 * b.v) + (1 - g) * (w0 * w0 * (free - b.a) - 2 * .13 * w0 * b.v); if (b.a < free - .35) acc += (free - .35 - b.a) * 900 - 14 * b.v; b.v += acc * dt; b.a += b.v * dt; }
function moveBody(dt, T_) {
  const R = body.R, L = body.L, n = 4, h = dt / n, rear = body.end > .5; for (const b of [R, L]) b.grip += (b.want - b.grip) * (1 - Math.exp(-dt * (b.want > b.grip ? 11 : 26)));
  for (let i = 0; i < n; i++) { if (body.open > .5) { swing(R, 'R', h); swing(L, 'L', h); } else { const [flat, idle] = rear ? [L, R] : [R, L]; R.v = L.v = 0; flat.a = mix(flat.a, 0, 1 - Math.exp(-h * 12)); idle.a = mix(idle.a, REST, 1 - Math.exp(-h * 12)); }
    const lose = body.open > .5 ? (1 - R.grip) - (1 - L.grip) : rear ? -(1 - L.grip) * .55 : (1 - R.grip) * .55, any = Math.max(1 - R.grip, 1 - L.grip);      // the hand left behind twists under the weight
    body.rollV += (46 * (.20 * lose - body.roll) - 2 * .30 * 6.8 * body.rollV) * h - (R.v - L.v) * .10 * h * 6; body.roll += body.rollV * h; body.nodV += (60 * (.13 * any - body.nod) - 2 * .34 * 7.7 * body.nodV) * h; body.nod += body.nodV * h; body.sagV += (70 * (.17 * any - body.sag) - 2 * .36 * 8.4 * body.sagV) * h; body.sag += body.sagV * h; }
  { const a = state.trick && right.act; body.awayV = mix(body.awayV || 0, a && (a.phase === 'play' || a.phase === 'stow' || a.phase === 'leave' && a.t > .26) ? 1 : 0, 1 - Math.exp(-dt * 9)); body.away = mix(body.away, body.awayV, 1 - Math.exp(-dt * 6)); }
  const br = calm ? 0 : 1, breath = Math.sin(T_ * 1.25), side_ = body.R.grip < body.L.grip ? -1 : 1, piv = v3(body.open > .5 ? side_ * 1.25 : rear ? (side_ < 0 ? -W : -.1) : (side_ < 0 ? .1 : W), 0, .72);
  const q = new Q4().setFromEuler(new T.Euler(view.tilt + .012 * br * breath + .006 * br * Math.sin(T_ * .7) + eye.y * .02, eye.x * .035, .010 * br * Math.sin(T_ * .53 + 1), 'YXZ')), at = v3(-W / 2 * (1 - ease(body.cov ?? 0)) + W / 2 * ease(body.end) + .010 * br * Math.sin(T_ * .61), view.y - body.sag + .016 * br * breath, -view.d + .02 * br * Math.sin(T_ * .9) - 1.18 * body.away); at.x -= .46 * body.away; at.y -= .36 * body.away + body.low;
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
  constructor() { this.g = sheetGeometry(); this.g.computeVertexNormals(); this.g2 = mirrored(this.g); this.front = new T.Mesh(this.g, paperMat(T.FrontSide)); this.back = new T.Mesh(this.g2, paperMat(T.BackSide)); this.group = new T.Group(); this.group.add(this.front, this.back); for (const m of [this.front, this.back]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } this.back.castShadow = false; this.kinds = [[this.front.material, this.back.material], [paperMat(T.FrontSide, true), paperMat(T.BackSide, true)], [filmMat(T.FrontSide), filmMat(T.BackSide)], [cutMat(T.FrontSide), cutMat(T.BackSide)]]; this.shine = new T.Mesh(this.g, new T.MeshStandardMaterial({ color: 0x000000, emissive: new T.Color().setRGB(0, .165, .185, T.SRGBColorSpace), roughness: .16, envMapIntensity: 1.5, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); this.shine.renderOrder = 2; this.shine.frustumCulled = this.shine.visible = false; this.group.add(this.shine); this.group.visible = false; bookGroup.add(this.group);
    this.p = new Float32Array((CN + 1) * CR * 2); this.o = new Float32Array(this.p.length); this.live = false; this.pin = null; this.acc = 0; }
  dress(sheet, kind = kindOf(sheet)) { const sheer = kind === 1 || kind === 3; this.sheet = sheet; [this.front.material, this.back.material] = this.kinds[+kind]; this.shine.visible = kind === 2; this.front.castShadow = kind === 0 || kind === 3; this.front.receiveShadow = this.back.receiveShadow = kind !== 2; show(this.front.material, sheet * 2 + 1, sheer); show(this.back.material, sheet * 2 + 2, sheer); }
  put(sheet, from) { for (const q of leaves) if (q !== this && q.live && q.sheet === sheet) q.live = q.group.visible = false; this.dress(sheet); this.group.visible = this.live = true; this.age = 0; this.calmFor = 0; this.pin = null; this.rest = this.land = 0; this.goal = this.drop = 0; const o = side[from]; for (let j = 0; j < CR; j++) for (let i = 0; i <= CN; i++) { const [x, y] = onSide(o, i * CL, .003), k = (j * (CN + 1) + i) * 2; this.p[k] = this.o[k] = x * o.sg; this.p[k + 1] = this.o[k + 1] = y; } }
  step(dt, grav) {
    const p = this.p, o = this.o, row = CN + 1, g0 = gutter(), gx = grav.x, gy = grav.y;
    for (let j = 0; j < CR; j++) for (let i = 1; i <= CN; i++) { const k = (j * row + i) * 2, a = k - 2; let vx = (p[k] - o[k]) / dt, vy = (p[k + 1] - o[k + 1]) / dt; let tx = p[k] - p[a], ty = p[k + 1] - p[a + 1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; let vt = vx * tx + vy * ty, vn = -vx * ty + vy * tx; const u = i / CN; vn *= Math.exp(-dt * (7.5 + 5 * u)); vt *= Math.exp(-dt * 1.6); vx = vt * tx - vn * ty; vy = vt * ty + vn * tx; vx += (gx + this.goal * 26 * u) * dt; vy += gy * dt; if (this.rest) { const q = side[this.idle], X = p[k] * q.sg, Y = p[k + 1], S = X * q.dx + Y * q.dy, N = Y * q.dx - X * q.dy, pull = -this.rest * Math.min(60, 900 * Math.max(0, N - top(q, Math.max(0, S)))) * dt; vx += -q.dy * pull * q.sg; vy += q.dx * pull; } const sp = Math.hypot(vx, vy), m = sp > 26 ? 26 / sp : 1; o[k] = p[k]; o[k + 1] = p[k + 1]; p[k] += vx * m * dt; p[k + 1] += vy * m * dt; }
    for (let j = 0; j < CR; j++) { const k = j * row * 2; p[k] = o[k] = 0; p[k + 1] = o[k + 1] = g0 + .002; }
    for (let it = 0; it < 9; it++) {
      if (this.pin) { const P = this.pin, fj = clamp((P.z / H + .5) * (CR - 1), 0, CR - 1), fi = clamp(P.s / CL, 1, CN); let px = P.x, py = P.y - g0; const far = Math.hypot(px, py), most = P.s * .992; if (far > most) { px *= most / far; py *= most / far; } py += g0; const j0 = Math.min(CR - 2, Math.floor(fj)), i0 = Math.min(CN - 1, Math.floor(fi)), a = fj - j0, b = fi - i0, ws = [(1 - a) * (1 - b), (1 - a) * b, a * (1 - b), a * b], ks = [[j0, i0], [j0, i0 + 1], [j0 + 1, i0], [j0 + 1, i0 + 1]].map(([j, i]) => (j * row + i) * 2); let cx = 0, cy = 0, w2 = 0; ks.forEach((k, n) => { cx += p[k] * ws[n]; cy += p[k + 1] * ws[n]; w2 += ws[n] * ws[n]; }); ks.forEach((k, n) => { p[k] += (px - cx) * ws[n] / w2; p[k + 1] += (py - cy) * ws[n] / w2; }); }
      for (let j = 0; j < CR; j++) { const b = j * row * 2;
        for (let i = 1; i < CN; i++) { const k = b + i * 2, mx = (p[k - 2] + p[k + 2]) / 2 - p[k], my = (p[k - 1] + p[k + 3]) / 2 - p[k + 1], s = i < 2 ? .02 : .20; p[k] += mx * s; p[k + 1] += my * s; if (i > 1) { p[k - 2] -= mx * s / 2; p[k - 1] -= my * s / 2; } p[k + 2] -= mx * s / 2; p[k + 3] -= my * s / 2; }      // paper would rather be flat
        for (let i = 1; i <= CN; i++) { const k = b + i * 2, a = k - 2; let dx = p[k] - p[a], dy = p[k + 1] - p[a + 1]; const l = Math.hypot(dx, dy) || 1e-6, e = (l - CL) / l; if (i === 1) { p[k] -= dx * e; p[k + 1] -= dy * e; } else { p[k] -= dx * e / 2; p[k + 1] -= dy * e / 2; p[a] += dx * e / 2; p[a + 1] += dy * e / 2; } } }
      for (let i = 2; i <= CN; i++) for (let j = 0; j < CR - 1; j++) { const a = (j * row + i) * 2, b = a + row * 2, dx = (p[b] - p[a]) * .16, dy = (p[b + 1] - p[a + 1]) * .16; p[a] += dx; p[a + 1] += dy; p[b] -= dx; p[b + 1] -= dy; }                                                                                       // and does not like to twist
      for (const o_ of [side.R, side.L]) for (let j = 0; j < CR; j++) for (let i = 1; i <= CN; i++) { const k = (j * row + i) * 2, x = p[k] * o_.sg, y = p[k + 1], s = x * o_.dx + y * o_.dy, n = -x * o_.dy + y * o_.dx; if (s > o_.lo && s < W * 1.06 && n > -.45) { const need = top(o_, s) + .002; if (n < need) { const d = need - n; p[k] += -o_.dy * d * o_.sg; p[k + 1] += o_.dx * d; const fx = (p[k] - o[k]) * .10, fy = (p[k + 1] - o[k + 1]) * .10; o[k] += fx; o[k + 1] += fy; } } } }
  }
  touch(k) {                                                           // a loose sheet slides off the hands instead of passing through them
    const p = this.p, row = CN + 1; for (const h of [right, left]) for (let b = 0; b < h.balls.length; b++) { const B = h.balls[b], A = h.balls0[b]; if (this.pin && B[4] < 1) continue; const bx = mix(A[0], B[0], k), by = mix(A[1], B[1], k), bz = B[2], r = B[3] + .006; if (Math.abs(bz) > H / 2 + .05) continue; const fj = clamp((bz / H + .5) * (CR - 1), 0, CR - 1.001), j = Math.floor(fj), t = fj - j, w = (1 - t) * (1 - t) + t * t;
      let best = 9, at = 0, uu = 0, nx = 0, ny = 0; for (let i = 3; i < CN; i++) { const a = (j * row + i) * 2, c = a + row * 2, x0 = p[a] * (1 - t) + p[c] * t, y0 = p[a + 1] * (1 - t) + p[c + 1] * t, ex = p[a + 2] * (1 - t) + p[c + 2] * t - x0, ey = p[a + 3] * (1 - t) + p[c + 3] * t - y0, u = clamp(((bx - x0) * ex + (by - y0) * ey) / (ex * ex + ey * ey + 1e-9)), dx = x0 + ex * u - bx, dy = y0 + ey * u - by, d = Math.hypot(dx, dy); if (d < best) { best = d; at = i; uu = u; nx = dx; ny = dy; } }
      if (best < r && best > 1e-4) { const m = (r - best) / best / w, q = (1 - uu) * (1 - uu) + uu * uu; for (const [jj, wj] of [[j, 1 - t], [j + 1, t]]) for (const [ii, wi] of [[at, 1 - uu], [at + 1, uu]]) { const c = (jj * row + ii) * 2, z = wj * wi * m / q; p[c] += nx * z; p[c + 1] += ny * z; } } } }
  run(dt) { if (this.idle && !this.goal && !this.pin) { const held = body[this.idle].grip > .6; this.rest = held ? Math.min(1, this.rest + dt / .8) : 0; if (!held) this.age = Math.min(this.age, 1); } const n = Math.max(2, Math.round(dt / .0032)); for (let i = 0; i < n; i++) { if (this.pin && this.pin0) { } this.step(dt / n, grav); if ((this.pin || this.goal) && this.age < 2) this.touch((i + 1) / n); } this.age += dt; }
  settled(k) { const o = side[k], row = CN + 1; let off = 0, v = 0; for (let j = 0; j < CR; j++) for (let i = 4; i <= CN; i += 2) { const q = (j * row + i) * 2, x = this.p[q] * o.sg, y = this.p[q + 1], s = x * o.dx + y * o.dy, n = -x * o.dy + y * o.dx; off = Math.max(off, s > 0 ? Math.abs(n - top(o, s)) : 9); v = Math.max(v, Math.hypot(this.p[q] - this.o[q], this.p[q + 1] - this.o[q + 1])); } return off; }
  draw() {
    const P = this.g.attributes.position.array, row = CN + 1, p = this.p, cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), tmp = this.tmp ??= new Float32Array(CR * 2);
    const bed = this.land ? side[this.goal ? (this.goal < 0 ? 'L' : 'R') : this.idle] : null, soft = ease(this.land);
    for (let i = 0; i <= NS; i++) { const lay = bed && onSide(bed, SS[i], .0035); const f = clamp(SS[i] / CL, 0, CN - 1e-4), a = Math.floor(f), t = f - a; for (let j = 0; j < CR; j++) for (let c = 0; c < 2; c++) { const q = (n) => { if (n < 0) return 2 * p[(j * row) * 2 + c] - p[(j * row + 1) * 2 + c]; if (n > CN) return 2 * p[(j * row + CN) * 2 + c] - p[(j * row + CN - 1) * 2 + c]; return p[(j * row + n) * 2 + c]; }; tmp[j * 2 + c] = cr(q(a - 1), q(a), q(a + 1), q(a + 2), t); }
      for (let j = 0; j <= NZ; j++) { const z = (j / NZ * 2 - 1) * halfAt(SS[i]), fz = clamp((z / H + .5) * (CR - 1), 0, CR - 1 - 1e-4), b = Math.floor(fz), u = fz - b, k = (i * (NZ + 1) + j) * 3; for (let c = 0; c < 2; c++) { const q = (n) => n < 0 ? 2 * tmp[c] - tmp[2 + c] : n >= CR ? 2 * tmp[(CR - 1) * 2 + c] - tmp[(CR - 2) * 2 + c] : tmp[n * 2 + c]; P[k + c] = cr(q(b - 1), q(b), q(b + 1), q(b + 2), u); } P[k + 2] = z; if (lay) { P[k] += (lay[0] * bed.sg - P[k]) * soft; P[k + 1] += (lay[1] - P[k + 1]) * soft; } for (const o of this.pin ? [] : [side.R, side.L]) { const x = P[k] * o.sg, y = P[k + 1], s = x * o.dx + y * o.dy, n = y * o.dx - x * o.dy; if (i && s > o.lo && s < W * 1.06 && n > -.45) { const d = top(o, s) + .0035 - n; if (d > 0) { P[k] -= o.dy * d * o.sg; P[k + 1] += o.dx * d; } } } } }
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
    const q = this.sg.attributes.position.array, lean = .035 * body.open; this.loop.forEach(([i, j], k) => { const a = (i * (NZ + 1) + j) * 3, s = SS[i] + lean * o.h / THICK * Math.pow(SS[i] / W, 3), bx = (o.ox + o.dx * s) * o.sg, by = o.oy + o.dy * s; q.set([p[a], p[a + 1], p[a + 2], bx, by, p[a + 2]], k * 6); this.suv[k * 4 + 1] = 1; this.suv[k * 4 + 3] = 1 - Math.max(.02, o.h / THICK); }); this.sg.attributes.position.needsUpdate = this.sg.attributes.uv.needsUpdate = true; this.sg.computeVertexNormals(); }
}
/* The covers: stiff boards with rounded corners */
function board(outside, inside) {
  const g = new T.BufferGeometry(), P = [], U = [], ix = [], grp = []; const ring = []; const n = 8; ring.push([0, -H / 2]); for (let i = 0; i <= n; i++) { const a = -PI / 2 + i / n * PI / 2; ring.push([W - R_CORNER + Math.cos(a) * R_CORNER, -H / 2 + R_CORNER + Math.sin(a) * R_CORNER]); } for (let i = 0; i <= n; i++) { const a = i / n * PI / 2; ring.push([W - R_CORNER + Math.cos(a) * R_CORNER, H / 2 - R_CORNER + Math.sin(a) * R_CORNER]); } ring.push([0, H / 2]);
  const N = ring.length, face = (y, up) => { const b = P.length / 3; for (const [x, z] of ring) { P.push(x, y, z); U.push(up ? x / W : 1 - x / W, .5 - z / H); } const s = ix.length; for (let i = 1; i < N - 1; i++) up ? ix.push(b, b + i + 1, b + i) : ix.push(b, b + i, b + i + 1); grp.push([s, ix.length - s]); }; face(BOARD, true); face(0, false);
  const s = ix.length; for (let i = 0; i < N; i++) { const [x, z] = ring[i], [x2, z2] = ring[(i + 1) % N], b = P.length / 3; P.push(x, BOARD, z, x, 0, z, x2, 0, z2, x2, BOARD, z2); U.push(0, 0, 0, 0, 0, 0, 0, 0); ix.push(b, b + 3, b + 2, b, b + 2, b + 1); } grp.push([s, ix.length - s]);
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(ix); grp.forEach(([a, c], i) => g.addGroup(a, c, i)); g.computeVertexNormals(); const m = new T.Mesh(g, [outside, inside, new T.MeshStandardMaterial({ color: 0x1a1a1b, roughness: .8 })]); m.castShadow = m.receiveShadow = true; return m; }


/* ---------- Hands ---------- */
const FINGERS = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const GIRTH = [[.15, .105, .093], [.109, .073, .067], [.108, .075, .070], [.100, .070, .065], [.092, .062, .058]];   // how thick the fingers are
const HAND = {};                                                      // shared shape and skin
const GRAIN = `
  float hh_(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float hn_(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh_(i), hh_(i + vec2(1., 0.)), f.x), mix(hh_(i + vec2(0., 1.)), hh_(i + vec2(1.)), f.x), f.y); }
  float isSkin_;`;
/* Skin, and the glove's polished black leather. Pores and grain come from noise, light bleeds a little red where skin turns away from the window */
function skinLike(map, nor, orm, grain, leather) {
  const m = leather ? new T.MeshPhysicalMaterial({ map, normalMap: nor, aoMap: orm, roughnessMap: orm, roughness: 1, metalness: 0, envMapIntensity: 2.3, clearcoat: .85, clearcoatRoughness: .16 }) : new T.MeshStandardMaterial({ map, normalMap: nor, aoMap: orm, roughnessMap: orm, roughness: 1, metalness: 0, envMapIntensity: 2.3 });
  m.customProgramCacheKey = () => 'skin' + grain + !!leather; m.onBeforeCompile = (s) => { const f = (a, b) => { s.fragmentShader = s.fragmentShader.replace(a, b); };
    f('#include <common>', '#include <common>\n' + GRAIN);
    f('#include <map_fragment>', `#include <map_fragment>\n  isSkin_ = texture2D(roughnessMap, vRoughnessMapUv).b; float blotch_ = ${leather ? 'hn_(vMapUv * 38.) * .6 + hn_(vMapUv * 90.) * .4' : '.5 + (hn_(vMapUv * vec2(14., 40.)) - .5) * .35'}; diffuseColor.rgb *= mix(vec3(1.), mix(vec3(1.01, .97, .95), vec3(.90, .99, 1.03), blotch_) * vec3(.93, 1.0, 1.0), isSkin_);`);
    f('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n  { vec2 g_ = vNormalMapUv * ${leather ? 'mix(560., 520., isSkin_)' : grain.toFixed(1) + ' * vec2(1., 2.6)'}; float far_ = 1. - smoothstep(.35, 1.1, max(length(dFdx(g_)), length(dFdy(g_)))); vec2 e_ = vec2(.35, 0.); float a_ = hn_(g_) + .5 * hn_(g_ * 2.1), b_ = hn_(g_ + e_.xy) + .5 * hn_((g_ + e_.xy) * 2.1), c_ = hn_(g_ + e_.yx) + .5 * hn_((g_ + e_.yx) * 2.1); normal = normalize(normal + (tbn[0] * (a_ - b_) + tbn[1] * (a_ - c_)) * far_ * mix(.20, .26, isSkin_)); }`);
    if (leather) { f('#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal = normal;'); f('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.clearcoat *= (1. - isSkin_) * smoothstep(.75, .5, roughnessFactor);'); }
    f('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.;');
    f('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { float skin_ = isSkin_; vec3 L_ = directionalLights[0].direction; float wrap_ = smoothstep(-.45, .35, dot(normal, L_)) * smoothstep(.75, .05, dot(normal, L_)); reflectedLight.directDiffuse += skin_ * wrap_ * vec3(.16, .035, .02) * diffuseColor.rgb; reflectedLight.indirectDiffuse *= mix(vec3(1.), vec3(1.08, .96, .91), skin_); float rim_ = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); reflectedLight.directSpecular *= mix(1., .75, skin_); reflectedLight.indirectDiffuse += skin_ * rim_ * vec3(.10, .035, .02); }`); }; return m; }
/* The stones. Each facet throws back the window, the lamps and the dark in turn, split a little into color; when one lines up with a light it flares */
const twinkle = { value: 0 };
const LAMPS = `
  uniform float uT;
  vec3 lamp_(int k) { float t = uT * .75; return k == 0 ? normalize(vec3(-.45 + .20 * sin(t), .80, .42 + .18 * cos(t * 1.3))) : k == 1 ? normalize(vec3(.75, .35 + .22 * sin(t * 1.7), .55)) : k == 2 ? normalize(vec3(-.10 + .24 * cos(t * .9), .30 + .15 * sin(t * 1.4), .95)) : normalize(vec3(-.85, -.05, .50 + .22 * sin(t * 2.1))); }`;
function stoneLike() {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .16, envMapIntensity: 2.6 }); m.customProgramCacheKey = () => 'stones'; m.onBeforeCompile = (s) => { s.uniforms.uT = twinkle;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 at; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = vec3(at.xy * 1.5, at.z * 127.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;' + LAMPS + `
  vec3 h3_(float n) { return fract(sin(vec3(n, n + 1.7, n + 3.1)) * vec3(43758.5453, 22578.1459, 19642.3490)) - .5; }
  float room_(vec3 d) { float b = .03 + .42 * smoothstep(-.1, .9, d.y); for (int k = 0; k < 4; k++) { float q = max(dot(d, lamp_(k)), 0.); b += pow(q, 12.) * .95 + pow(q, 90.) * 5.; } return b; }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n float gem_ = step(.5, vAt.z) * step(vAt.z, 1.5), jet_ = step(1.5, vAt.z); diffuseColor.rgb = mix(mix(vec3(.86, .87, .90), vec3(.55, .58, .64), gem_), vec3(.045, .045, .05), jet_);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.22, .03, gem_), .14, jet_);')
      .replace('#include <emissivemap_fragment>', `{ vec3 V_ = normalize(vViewPosition); float sec_ = floor((atan(vAt.y, vAt.x) + 3.1416) / 6.2832 * 16.), ring_ = floor(length(vAt.xy) * 2.6), id_ = sec_ + ring_ * 17.; vec3 r_ = h3_(id_ + 3.), q_ = h3_(id_ + 71.); vec3 c_ = vec3(0.); for (int k = 0; k < 3; k++) { vec3 n_ = normalize(normal + r_ * 1.25 + q_ * (float(k) - 1.) * .15); c_[k] = room_(reflect(-V_, n_)); } c_ += (.75 + .5 * (r_ + q_)) * 2.6 * pow(.5 + .5 * sin(uT * (1.4 + 2.2 * r_.x) + 40. * q_.y + dot(V_, vec3(60., 45., 0.)) + dot(normal, vec3(17., 23., 0.))), 22.); totalEmissiveRadiance += gem_ * c_ * vec3(.90, .95, 1.); }`); }; return m; }
function flareLike() { return new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: twinkle, uPx: { value: 1 } },
  vertexShader: '#include <common>\n#include <skinning_pars_vertex>\n' + LAMPS + `
  attribute vec2 corner; attribute vec3 along; attribute float seed; varying vec2 vC; varying float vG; varying vec3 vTint;
  void main() {
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    vec3 objectTangent = along; mat4 skinMatrix = mat4(0.0); skinMatrix += skinWeight.x * boneMatX; skinMatrix += skinWeight.y * boneMatY; skinMatrix += skinWeight.z * boneMatZ; skinMatrix += skinWeight.w * boneMatW; skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
    vec4 c = skinMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * mat3(skinMatrix) * normal), a = normalize(normalMatrix * mat3(skinMatrix) * along), b = cross(n, a); vec4 mv = modelViewMatrix * c; vec3 V = normalize(-mv.xyz);
    float g = 0., w = 0.; for (int k = 0; k < 9; k++) { float q = float(k) * .698 + seed * 6.28, e = k == 0 ? 0. : k % 2 == 0 ? .30 : .62; vec3 f = normalize(n + e * (cos(q) * a + sin(q) * b)), r = reflect(-V, f); for (int j = 0; j < 4; j++) { float h = pow(max(dot(r, lamp_(j)), 0.), 70.); g += h; w += h * float(k + j * 3); } }
    g += 1.1 * pow(.5 + .5 * sin(uT * (.95 + seed * .9) + seed * 57.), 16.);
    float beat = smoothstep(.0, .8, .5 + .5 * sin(uT * (1.9 + seed * 2.3) + seed * 40.)); vG = smoothstep(.30, 1.05, g) * beat * smoothstep(.02, .25, dot(n, V)); vC = corner; vTint = .5 + .5 * cos(6.283 * (fract(w * .37 + seed) + vec3(0., .33, .67)));
    mv.xyz += V * .06; mv.xy += corner * (.05 + .13 * vG); gl_Position = vG < .02 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; }`,
  fragmentShader: `varying vec2 vC; varying float vG; varying vec3 vTint; void main() { vec2 p = abs(vC); float s = exp(-p.x * 34.) * exp(-p.y * 4.2) + exp(-p.y * 34.) * exp(-p.x * 4.2) + .9 * exp(-dot(vC, vC) * 60.), edge = smoothstep(1., .55, max(p.x, p.y)); gl_FragColor = vec4(mix(vec3(1.), vTint, .22) * s * edge * min(vG * 1.7, 1.3), 0.); }` }); }
async function loadHands() {
  const pic = (n, color) => load(n, color, 4); const [info, bin, map, nor, orm, amap, anor, aorm] = await Promise.all([fetch('notebook/hands.json?v=4').then((r) => r.json()), fetch('notebook/hands.bin?v=4').then((r) => r.arrayBuffer()), pic('glove.webp', true), pic('glove-n.webp'), pic('glove-orm.webp'), pic('arm.webp', true), pic('arm-n.webp'), pic('arm-orm.webp')]);
  const geo = (d) => { const g = new T.BufferGeometry(), take = (A, [o, n]) => new A(bin, o, n), q = take(Uint16Array, d.pos), p = new Float32Array(q.length / 4 * 3); for (let i = 0; i < p.length / 3; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = d.lo[k] + q[i * 4 + k] / 65535 * d.size[k];
    g.setAttribute('position', new T.BufferAttribute(p, 3)); if (d.uv) g.setAttribute('uv', new T.BufferAttribute(take(Uint16Array, d.uv), 2, true)); if (d.index) g.setIndex(new T.BufferAttribute(take(Uint16Array, d.index), 1)); if (d.at) g.setAttribute('at', new T.BufferAttribute(take(Int8Array, d.at), 4, true)); g.setAttribute('skinIndex', new T.BufferAttribute(take(Uint8Array, d.joint), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(take(Uint8Array, d.weight), 4, true));
    const nn = new Float32Array(p.length), src = take(Int8Array, d.nor); for (let i = 0; i < p.length / 3; i++) for (let k = 0; k < 3; k++) nn[i * 3 + k] = src[i * 4 + k] / 127; g.setAttribute('normal', new T.BufferAttribute(nn, 3)); return g; };
  for (const t of [map, nor, orm]) t.flipY = true; for (const t of [amap, anor, aorm]) { t.flipY = false; t.wrapS = T.RepeatWrapping; }
  HAND.bones = info.bones; HAND.J = info.joints.map((j) => v3(...j)); HAND.at = (n) => HAND.J[info.bones.indexOf(n)]; HAND.geo = geo(info.hand); HAND.arm = geo(info.arm); HAND.stones = geo(info.stones);
  { const F = info.flares, n = F.length, g = new T.BufferGeometry(), a = { position: [], normal: [], along: [], corner: [], seed: [], skinIndex: [], skinWeight: [] }, ix = []; F.forEach((f, i) => { for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { a.position.push(...f.slice(0, 3)); a.normal.push(...f.slice(3, 6)); a.along.push(...f.slice(6, 9)); a.corner.push(...c); a.seed.push((i * .618) % 1); a.skinIndex.push(...f.slice(9, 13)); a.skinWeight.push(...f.slice(13, 17).map((w) => w / 255)); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }); for (const k in a) g.setAttribute(k, new T.Float32BufferAttribute(a[k], a[k].length / n / 4)); g.setIndex(ix); HAND.flares = g; }
  HAND.skin = skinLike(map, nor, orm, 520, true); HAND.bare = skinLike(amap, anor, aorm, 260, false); HAND.gems = stoneLike(); HAND.glints = flareLike();
  HAND.chain = FINGERS.map((f) => (f === 'thumb' ? ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'] : ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']).map((k) => info.bones.indexOf(`${f}-${k}`)));
  HAND.axis = HAND.chain.map((c, i) => { const up = i ? v3(0, 1, 0) : v3(-.65, .45, .6).normalize(); return c.slice(0, 3).map((b, k) => { const d = HAND.J[c[k + 1]].clone().sub(HAND.J[b]).normalize(); return up.clone().addScaledVector(d, -up.dot(d)).normalize().cross(d).normalize(); }); }); }


const THUMB_UP = v3(-.65, .45, .6).normalize();

class Hand {                                                          // the left hand is the right one seen in a mirror
  constructor(sg) {
    this.side = sg; this.world = new T.Group(); this.world.scale.x = sg; this.root = new T.Group(); this.world.add(this.root); scene.add(this.world);
    this.bones = HAND.J.map((p) => { const b = new T.Bone(); b.position.copy(p); this.root.add(b); return b; }); this.root.updateMatrixWorld(true); const inv = HAND.J.map((p) => new M4().makeTranslation(-p.x, -p.y, -p.z));
    this.skeleton = new T.Skeleton(this.bones, inv); const put = (g, m, shade, glow) => { const k = new T.SkinnedMesh(g, m); this.root.add(k); k.bind(this.skeleton, new M4()); k.frustumCulled = false; k.castShadow = shade; k.receiveShadow = !glow; if (glow) k.renderOrder = 5; return k; };
    this.mesh = put(HAND.geo, HAND.skin, true); this.arm = put(HAND.arm, HAND.bare, true); this.stones = put(HAND.stones, HAND.gems, false); this.flares = put(HAND.flares, HAND.glints, false, true);
    this.home = v3(2.0, -3.3, -1.4); this.elbow = this.home.clone(); this.p = v3(1.8, -3, -3); this.q = new Q4(); this.f = null; this.fade = null; this.at = sg > 0 ? 1 : 0; this.lift = 0; this.act = null; this.fk = Array.from({ length: 5 }, () => [v3(), v3(), v3(), v3()]); this.tq = Array.from({ length: 5 }, () => new Q4()); }
  fingers(F) {
    const q = new Q4(), r = new Q4(), a = v3(); HAND.chain.forEach((c, i) => { const w = F[i], p = HAND.J[c[0]].clone();
      if (i) q.setFromAxisAngle(a.set(0, 1, 0), w[0]).multiply(r.setFromAxisAngle(HAND.axis[i][0], w[1])); else q.setFromAxisAngle(a.set(0, 1, 0), -w[0]).multiply(r.setFromAxisAngle(a.set(0, 0, 1), w[1])).multiply(r.setFromAxisAngle(HAND.axis[0][0], w[1] * .35));
      for (let k = 0; k < 3; k++) { if (k) q.multiply(r.setFromAxisAngle(HAND.axis[i][k], w[k + 1])); this.bones[c[k]].position.copy(p); this.bones[c[k]].quaternion.copy(q); this.fk[i][k].copy(p); p.add(a.copy(HAND.J[c[k + 1]]).sub(HAND.J[c[k]]).applyQuaternion(q)); } this.bones[c[3]].position.copy(p); this.bones[c[3]].quaternion.copy(q); this.fk[i][3].copy(p); this.tq[i].copy(q); }); }
  pad(F, i) { this.fingers(F); return this.padNow(i); }                // the soft part of a fingertip
  padNow(i) { return this.fk[i][3].clone().addScaledVector((i ? v3(0, -1, 0) : THUMB_UP.clone().negate()).applyQuaternion(this.tq[i]), i ? .066 : .080); }
  update(dt, T_, to, elbow) {                                          // to: where the wrist is, how it is turned, how each finger is bent
    this.p.copy(to.p); this.q.copy(to.q); this.f = to.f; if (this.fade) { const o = this.fade; o.t += dt; const k = ease5(o.t / o.dur); if (k >= 1) this.fade = null; else { const a = o.from(dt); this.p.lerpVectors(a.p, to.p, k); if (o.out) this.p.addScaledVector(o.out, Math.sin(PI * k)); this.q.slerpQuaternions(a.q, to.q, k); this.f = a.f.map((f, i) => f.map((v, j) => mix(v, to.f[i][j], k))); } }
    this.root.position.copy(this.p); this.root.quaternion.copy(this.q); this.fingers(this.f);
    this.elbow.lerp(elbow, 1 - Math.exp(-dt * 9)); const d = this.elbow.clone().sub(this.root.position).normalize().applyQuaternion(this.root.quaternion.clone().invert()); { const b = Math.acos(clamp(d.z, -1, 1)), most = b < .55 ? b : .55 + .32 * Math.tanh((b - .55) / .32); d.z = 0; d.normalize().multiplyScalar(Math.sin(most)); d.z = Math.cos(most); this.bones[this.bones.length - 1].quaternion.setFromUnitVectors(v3(0, 0, 1), d); }      // a wrist only bends so far; past that the whole arm swings
    this.world.updateMatrixWorld(true); this.skeleton.update();
    this.balls0 = this.balls; this.balls = []; for (let i = 0; i < 5; i++) for (let k = i ? 0 : 1; k < 3; k++) for (const u of k < 2 ? [.1, .55] : [.0, .5, 1]) { const w = this.root.localToWorld(this.fk[i][k].clone().lerp(this.fk[i][k + 1], u)).applyMatrix4(body.inv); this.balls.push([w.x, w.y, w.z, mix(GIRTH[i][k], GIRTH[i][Math.min(2, k + 1)], u), i]); } this.balls0 ||= this.balls; }
  blendFrom(from, dur, out) { this.fade = { from, dur, out, t: 0 }; }
  still() { const a = { p: this.p.clone(), q: this.q.clone(), f: this.f }; return () => a; }
}
const basis = (fwd, back) => { const f = fwd.clone().normalize(), b = back.clone().addScaledVector(f, -back.dot(f)).normalize(), z = f.clone().negate(), x = b.clone().cross(z); return new Q4().setFromRotationMatrix(new M4().makeBasis(x, b, z)); };       // where the fingers point, where the back of the hand faces
const spun = (m) => new Q4().setFromRotationMatrix(m);

/* ---------- The moves ----------
   Where the wrist is, how it is turned, and how every finger is bent, 60 pictures a second; for the knife also where the blade is and how far each handle has swung.
   They were worked out beforehand so that fingers touch what they hold and never pass through paper, board, or steel */
let knife; const MOVES = {};
async function loadMoves() { const [list, bin] = await Promise.all([fetch('notebook/moves.json?v=1').then((r) => r.json()), fetch('notebook/moves.bin?v=1').then((r) => r.arrayBuffer())]); const all = new Int16Array(bin); for (const n in list) { const [o, count, per, t0] = list[n]; MOVES[n] = { n: count, per, t0, d: all.subarray(o, o + count * per), long: (count - 1) / 60 }; } }
function sample(m, t, out) { const x = clamp(t * 60, 0, Math.max(0, m.n - 1.001)), i = Math.floor(x), u = x - i, d = m.d, w = m.per, N = m.n - 1, A = Math.max(0, i - 1) * w, B = i * w, C = Math.min(N, i + 1) * w, E = Math.min(N, i + 2) * w; for (let j = 0; j < w; j++) { const a = d[A + j], b = d[B + j], c = d[C + j], e = d[E + j]; out[j] = (b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - e + u * (3 * (b - c) + e - a)))) / 4000; } return out; }
const buf = [0, 1, 2].map(() => new Float32Array(40)), unpack = (v) => ({ p: v3(v[0], v[1], v[2]), q: new Q4(v[3], v[4], v[5], v[6]).normalize(), f: [0, 1, 2, 3, 4].map((a) => [v[7 + a * 4], v[8 + a * 4], v[9 + a * 4], v[10 + a * 4]]) });
const HEIGHTS = [.0012, .0575, THICK, THICK + BOARD];                 // how thick the held half is: the moves were worked out for these
function thick(name, g, t, most = 3) { let i = 0; while (i < most - 1 && g > HEIGHTS[i + 1]) i++; const k = clamp((g - HEIGHTS[i]) / (HEIGHTS[i + 1] - HEIGHTS[i])), a = sample(MOVES[name + i], t, buf[0]), b = sample(MOVES[name + (i + 1)], t, buf[1]), o = buf[2]; for (let j = 0; j < MOVES[name + i].per; j++) o[j] = mix(a[j], b[j], k); return o; }
function readMove(m, t) { const g = sample(m, t, buf[0]), o = unpack(g); o.kp = v3(g[27], g[28], g[29]); o.kq = new Q4(g[30], g[31], g[32], g[33]).normalize(); o.h1 = g[34]; o.h2 = g[35]; o.s = g[36]; return o; }

/* ---------- What the hands do ---------- */
const state = { flips: 0, wait: [], idle: 0, next: Math.round(rand([3, 4])), idleTrick: rand(TRICK_IDLE), trick: null };
let right, left, cover, back, spine, stackR, stackL, leaves = [];
const mat = (h) => h.side > 0 ? body.m : body.mir, sideOf = (h) => h.side > 0 ? side.R : side.L, halfOf = (h) => h.side > 0 ? body.R : body.L, other = (h) => h === right ? left : right;
const TAKE = .34, LET = .98, PASS = 1.27, HOME = 1.60, ELBOW = v3(2.3, .95, 4.5), GRIP = W - .14;      // a page turn: the thumb lands, the page is let go, the hand is clear of the edge again, it holds the book again
/* The plane of the half a hand holds: x out from the spine, y toward us, z down the page. The left hand holds the spine while the book is shut, and rides on the cover. With the back cover up it is the other way around */
const plane = new M4(), tmpM = new M4();
function planeOf(h) { let a, x = 0, y = 0, off = 0; const k = ease(h.at); if (h.side > 0) { const c = backHinge(); a = mix(-body.L.a, h.riding ? backAngle() : body.R.a, k); if (h.riding) { x = c.x; y = c.y; } off = (k - 1) * W; } else { const c = coverHinge(); a = mix(-body.R.a, h.riding ? PI - coverAngle() : body.L.a, k); if (h.riding) { x = -c.x; y = c.y; } off = (k - 1) * W; } return plane.copy(mat(h)).multiply(tmpM.makeTranslation(x, y, 0)).multiply(tmpM.makeRotationZ(a)).multiply(tmpM.makeTranslation(off, 0, 0)); }
const gapOf = (h) => { const shut = 1 - ease((h.side > 0 ? body.cov ?? 0 : 1 - body.end) / .06); return mix(THICK + BOARD, sideOf(h).h + BOARD * shut, ease(h.at)); };
const into = (o, m) => { o.p.applyMatrix4(m); o.q.premultiply(new Q4().setFromRotationMatrix(m)); return o; };
function holding(h) { const g = gapOf(h), o = unpack(thick('hold', g, 0)); const t = thick('lift', g, ease(h.lift) * 12 / 60); o.f[0] = [t[0], t[1], t[2], t[3]]; return into(o, planeOf(h)); }
function turning(h, t) { return into(unpack(thick('turn', Math.min(gapOf(h), THICK), t, 2)), planeOf(h)); }

const canGo = (d) => { const N = turned + state.wait.reduce((a, b) => a + b, 0) + [right, left].reduce((a, h) => a + (h.act && h.act.dir && !h.act.counted ? h.act.dir : 0), 0) + d; return !state.over && N >= -1 && N <= SHEETS; };
function flip(dir) { if (dir > 0 && turned === SHEETS) return turnOver(); if (!canGo(dir) || state.wait.length > 3) return false; state.wait.push(dir); state.idle = 0; return true; }
const coverAngle = () => mix(body.R.a, PI - body.L.a, body.cov ?? 0), coverHinge = () => { const k = 1 - ease(body.cov ?? 0); return { x: -Math.sin(body.R.a) * THICK * k, y: Math.cos(body.R.a) * THICK * k }; };
const backAngle = () => mix(body.R.a, PI - body.L.a, body.end), backHinge = () => { const k = ease(body.end); return { x: Math.sin(body.L.a) * THICK * k, y: Math.cos(body.L.a) * THICK * k }; };      // the back cover, with the last page on it, coming over onto the rest
/* From the back, onward: the hands take the book down, turn it over out of sight, and bring it up with the front cover to you again */
function turnOver() { if (state.over || body.endFree || body.end < 1 || right.act || left.act || state.idle < 1.1) return false; state.over = { t: 0 }; state.wait.length = 0; state.idle = 0; return true; }
function overStep(dt) {
  const o = state.over; if (!o) return; o.t += dt; const deep = view.y + 2.9 + view.d * .12, a = .52, b = .62, c = 1.45; if (o.t < a) body.low = deep * Math.pow(o.t / a, 2.2); else if (o.t < b) body.low = deep; else { const u = clamp((o.t - b) / (c - b)); body.low = deep * (Math.pow(1 - u, 3) - .055 * Math.sin(PI * u) * u * (1 - u) * 4); }
  if (o.t >= a && !o.done) { o.done = true; turned = -1; body.end = body.cov = body.open = body.f = 0; body.R.a = body.R.v = body.L.v = 0; body.L.a = REST; right.at = 1; left.at = 0; right.fade = left.fade = null; tops(); o.jump = true; }
  if (o.t >= c) { body.low = 0; state.over = null; } }
const falling = (k) => leaves.some((l) => l.live && !l.pin && (l.goal || l.drop ? ((l.goal || l.drop) < 0 ? 'L' : 'R') === k : l.idle === k));
function begin() {                                                    // the next page, if a hand is free to take it
  const d = state.wait[0]; if (!d || state.trick) return; const last = d > 0 && turned === END, rear = d < 0 && turned === SHEETS, h = d > 0 ? right : left, o = other(h), a = h.act; if (o.act && !(o.act.kind === 'turn' && o.act.t > 1.42)) return; if (body.covFree || body.endFree || (body.cov > 0 && body.cov < 1) || (body.end > 0 && body.end < 1)) return; if (leaves.some((l) => l.live && (l.goal || l.drop) && (l.goal || l.drop) !== d) || h.fade && h.fade.dur > .2) return;
  const isCover = last || rear || (d > 0 ? turned < 0 : turned === 0); if (a) { if (a.kind !== 'turn' || a.t < PASS || a.t > 1.34 || isCover) { if (!a || a.kind !== 'turn' || a.t < HOME - .02) return; } } if (isCover ? leaves.some((l) => l.live) : !ready(d)) return; state.wait.shift();
  if (a && a.t < 1.4) { const old = { ...a }; h.blendFrom((dt) => { old.t += dt * old.speed; return turning(h, old.t); }, .16); }        // already reaching for the next one: no need to hold the book in between
  if (last) state.wait.length = 0; h.act = isCover ? { kind: last ? 'end' : rear ? 'reopen' : d > 0 ? 'open' : 'shut', dir: d, t: 0, speed: 1 } : { kind: 'turn', dir: d, t: a && a.t < 1.4 ? .21 : 0, speed: 1.06 }; }
function pinTo(l, h, k) { const w = h.root.localToWorld(h.padNow(0).lerp(h.padNow(1), .5 * k)); w.applyMatrix4(body.inv); l.pin = { x: w.x, y: w.y, z: clamp(w.z, -1.1, 1.1), s: GRIP }; }
function hands(dt, T_) {
  begin(); const nudge = (h, want, rate) => { h.lift = clamp(h.lift + clamp((want ? 1 : 0) - h.lift, -dt * rate, dt * rate)); };
  for (const h of [right, left]) {
    const a = h.act, k = h.side > 0 ? 'R' : 'L', me = halfOf(h), o = other(h), away = o.act && o.act.dir; let pose = null, elbow = null; h.riding = false;
    if (!(a && a.kind === 'knife')) nudge(h, falling(k) || (away && (o.act.kind === 'turn' ? o.act.t > .55 && o.act.t < LET + .1 : body.cov > 0 && body.cov < 1 || body.end > 0 && body.end < 1 || o.act.t < TAKE)) || body.covFree || body.endFree || (h.act && h.act.kind === 'home'), 5.2);
    if (h === left) { const to = turned >= 0 && !(a && a.kind === 'home') || (body.cov > .07 && !body.covFree && right.act && right.act.kind === 'open') || body.covFree > 0 ? 1 : 0; h.at = clamp(h.at + clamp(to - h.at, -dt / .44, dt / .44)); }
    else { const to = turned <= END && !(a && a.kind === 'home') || (body.end < .93 && !body.endFree && left.act && left.act.kind === 'reopen') || body.endFree < 0 ? 1 : 0; h.at = clamp(h.at + clamp(to - h.at, -dt / .44, dt / .44)); }
    if (a) { const was = a.t; a.t += dt * a.speed * (a.kind === 'turn' ? 1 + Math.min(.7, state.wait.length * .28) : 1);
      if (a.kind === 'turn') { me.want = a.t > .10 && a.t < 1.45 ? .86 : 1; if (!a.leaf && a.t >= TAKE) { const l = a.leaf = leaves.find((q) => !q.live) || leaves[0], d = a.dir; l.put(d > 0 ? turned : turned - 1, d > 0 ? 'R' : 'L'); tops(); }
        if (a.t >= LET && !a.counted) { a.counted = true; a.leaf.pin = null; a.leaf.goal = -a.dir; turned += a.dir; state.flips++; } if (a.t >= HOME) { h.act = null; h.lift = 0; me.want = 1; pose = holding(h); } else pose = turning(h, a.t); }
      else if (a.kind === 'open') { me.want = a.t > .12 && a.t < 1.5 ? .8 : 1; if (a.t >= TAKE && !a.counted) { const m = MOVES.cov, c = sample(m, a.t, buf[0])[0] * (PI - .23) / (PI - body.L.a - body.R.a); a.v = (c - (body.cov || 0)) / dt; body.cov = c; if (a.t >= .86) { a.counted = true; body.covFree = 1; body.covV = clamp(a.v, 1.2, 3); turned = 0; state.flips++; } } if (a.t >= MOVES.cover.long) { h.act = null; h.lift = 0; me.want = 1; pose = holding(h); } else pose = into(unpack(sample(MOVES.cover, a.t, buf[0])), planeOf(h)); }
      else if (a.kind === 'reopen') { me.want = a.t > .12 && a.t < 1.5 ? .8 : 1; if (a.t >= TAKE && !a.counted) { const c = sample(MOVES.cov, a.t, buf[0])[0] * (PI - .23) / (PI - body.L.a - body.R.a); a.v = (c - (1 - body.end)) / dt; body.end = clamp(1 - c); if (a.t >= .86) { a.counted = true; body.endFree = -1; body.endV = clamp(a.v, 1.2, 3); turned = END; state.flips++; } } if (a.t >= MOVES.cover.long) { h.act = null; h.lift = 0; me.want = 1; pose = holding(h); } else pose = into(unpack(sample(MOVES.cover, a.t, buf[0])), planeOf(h)); }
      else if (a.kind === 'shut' || a.kind === 'end') { h.riding = true; me.want = 1; const u = clamp(a.t / .58), c = .40 * (u * u * (3 - 2 * u) * .3 + u * u * .7), end = a.kind === 'end'; if (end) body.end = c; else body.cov = 1 - c; if (u >= 1) { if (end) { body.endFree = 1; body.endV = 1.5; turned = SHEETS; } else { body.covFree = -1; body.covV = 1.5; turned = -1; } state.flips++; state.idle = 0; h.blendFrom(h.still(), .60, v3(.25, -.15, .20)); h.act = { kind: 'home', t: 0, speed: 1 }; h.riding = false; h.at = 0; } if (h.act === a) pose = holding(h); }
      else if (a.kind === 'home') { if (a.t > .92 && !body.covFree && !body.endFree) h.act = null; pose = holding(h); pose.p.addScaledVector(v3(1.15, -.12, .10).applyQuaternion(spun(mat(h))), 1 - ease5((a.t - .34) / .56)); }
      else if (a.kind === 'knife') { [pose, elbow] = playing(h, a, dt, T_); } }
    if (!pose) { pose = holding(h); }
    h.update(dt, T_, pose, elbow || (h.riding = false, ELBOW.clone().applyMatrix4(planeOf(h)))); if (h.act && h.act.kind === 'turn' && h.act.leaf && !h.act.counted) pinTo(h.act.leaf, h, ease((h.act.t - .37) / .08) + ease((h.act.t - .82) / .06)); } }
function tops() {                                                     // what lies on top of each stack: the first sheet that is not in the air
  const up = (n) => leaves.some((l) => l.live && l.sheet === n); const here = Math.min(turned, END); let r = Math.max(0, here), l = here - 1; while (up(r)) r++; while (l >= 0 && up(l)) l--; show(stackR.top.material, r * 2 + 1); show(stackL.top.material, l >= 0 ? l * 2 + 2 : 0); }
function papers(dt) {
  for (const l of leaves) if (l.live) { if (l.drop && (l.wait -= dt) <= 0) { l.goal = l.drop; l.drop = 0; } l.run(dt); if (!l.pin && (l.goal || l.idle)) { const k = l.goal ? (l.goal < 0 ? 'L' : 'R') : l.idle, off = l.settled(k); l.calmFor = off < .035 ? l.calmFor + dt : 0; if (l.calmFor > .06 || l.age > 4) l.land = Math.min(1, l.land + dt / .20); if (l.land >= 1) { l.live = l.group.visible = false; tops(); l.goal = 0; l.idle = null; } } } }
function loosen(k) { if (body.open < .9) return; const n = k === 'R' ? turned : turned - 1; if (n < 0 || n >= (k === 'R' ? END : SHEETS)) return; const l = leaves.find((q) => !q.live); if (!l) return; l.put(n, k); l.idle = k; tops(); }      // when a half drops, its top sheet lags behind in the air

/* ---------- The knife ----------
   The right hand lets go of the book, comes back up with the knife, plays, shows it, puts it away, and catches the book again */
const PLAYS = [['inspect', 'exit'], ['flick', 'inspect', 'exit'], ['inspect', 'spin', 'exit'], ['flick', 'inspect', 'spin', 'exit'], ['inspect', 'exit', 'flick'], ['inspect', 'spin', 'spin', 'exit']], PAUSE = { idle: [.35, .75], show: [1.5, 2.3] };
let lastPlay = null;
function trick(play) {
  if (state.trick || right.act || left.act || state.wait.length || turned < 0 || turned > END || body.open < .99) return false; const list = play || pick(PLAYS.filter((p) => p !== lastPlay)); lastPlay = list; state.idle = 0; state.idleTrick = rand(TRICK_IDLE); state.next = state.flips + Math.round(rand(TRICK_EVERY));
  state.trick = { names: ['draw', ...list] }; right.lift = 0; right.act = { kind: 'knife', t: 0, speed: 1, phase: 'leave', from: new M4(), g: Math.min(gapOf(right), THICK), i: 0, names: state.trick.names }; return true; }
const stage = new M4(), sway = new M4();
function onStage(T_, k = 1) { const n = view.narrow; return stage.makeTranslation(n ? -.38 : -.06, (n ? .15 : 0) + .012 * Math.sin(T_ * 1.7) * k, -view.stage).multiply(sway.makeRotationFromEuler(new T.Euler(.012 * Math.sin(T_ * 1.3 + 1) * k, .016 * Math.sin(T_ * .9) * k, .010 * Math.sin(T_ * 1.1 + 2) * k))); }
function playing(h, a, dt, T_) {
  const hurry = state.wait.length ? 1.5 : 1, elbow = v3(2.1, -3.3, .6).applyMatrix4(onStage(0, 0)); a.t += dt * (hurry - 1);
  if (a.phase === 'leave') { if (a.t > .23 && body.R.want) { body.R.want = 0; loosen('R'); } if (a.t < .24) a.from.copy(planeOf(h)); if (a.t < .60) return [into(unpack(thick('leave', a.g, a.t)), a.from), ELBOW.clone().applyMatrix4(a.from)]; a.phase = 'play'; a.i = 0; a.t = 0; knife.group.visible = true; h.blendFrom(h.still(), .12); }
  if (a.phase === 'play') { let m = MOVES[a.names[a.i]]; const name = a.names[a.i], shows = name === 'inspect' || name === 'spin'; a.rest ??= (name === 'draw' || name === 'flick' || name === 'exit' ? rand(PAUSE.idle) : rand(PAUSE.show)) + (shows && a.names[a.i + 1] === 'exit' ? .4 : 0);
    if (a.t > m.long + (hurry > 1 ? .10 : a.rest)) { a.t = 0; a.rest = undefined; const last = hurry > 1 && a.i < a.names.length - 1 ? (shows ? a.names.lastIndexOf('exit') : a.names.length) : a.i + 1; a.i = last; if (a.i >= a.names.length || !a.names[a.i]) { a.phase = 'stow'; a.last = m; } else { const next = MOVES[a.names[a.i]], end = m; if (Math.abs(end.d[(end.n - 1) * 37] - next.d[0]) > 2) h.blendFrom(h.still(), .12); m = next; } }
    if (a.phase === 'play') { const o = readMove(m, a.t), S = onStage(T_); knife.set(new M4().copy(S).multiply(new M4().compose(o.kp, o.kq, v3(1, 1, 1))), o.h1, o.h2, o.s); return [into(o, S), elbow]; } }
  if (a.phase === 'stow') { const k = clamp(a.t / .46), S = onStage(T_).clone().premultiply(new M4().makeTranslation(.10 * k, -2.5 * k * k * (1.6 - .6 * k), .7 * k)), o = readMove(a.last, 9); knife.set(new M4().copy(S).multiply(new M4().compose(o.kp, o.kq, v3(1, 1, 1))), o.h1, o.h2, o.s); if (k < 1) return [into(o, S), elbow]; a.phase = 'catch'; a.t = 0; knife.group.visible = false; h.blendFrom(h.still(), .22); }
  const back = .62 - a.t; if (a.t > .56) body.R.want = 1; if (a.t > .62) { h.act = null; h.lift = 0; state.trick = null; if (falling('R')) h.lift = 1; return [holding(h), null]; } return [into(unpack(thick('leave', Math.min(gapOf(h), THICK), back * .60 / .62)), planeOf(h)), null]; }


/* ---------- Drawing ---------- */
const view = { stage: 4.5, narrow: false, tilt: 1.30, y: -.10, d: 5 }, eye = { x: 0, y: 0, tx: 0, ty: 0 };
function size() { const w = innerWidth, h = innerHeight, a = w / h; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (w * h)))); renderer.setSize(w, h, false); camera.aspect = a; view.narrow = a < 1; const f = Math.tan(camera.fov / 2 * PI / 180); view.d = Math.max((view.narrow ? 3.95 : 4.9) / 2 / f / a, 3.20 / 2 / f); view.y = view.narrow ? -.75 : .06; view.stage = view.narrow ? Math.min(view.d * .66, 8) : Math.max(4.5, view.d - .19); camera.updateProjectionMatrix(); }
function drawBook() {
  if (body.covFree) { body.covV += dtNow * 9; body.cov += body.covFree * body.covV * dtNow; if (body.cov >= 1 || body.cov <= 0) { body.cov = clamp(body.cov); body.covFree = 0; const b = body.cov ? body.L : body.R; b.v -= 1.6; } }
  if (body.endFree) { body.endV += dtNow * 9; body.end += body.endFree * body.endV * dtNow; if (body.end >= 1 || body.end <= 0) { body.end = clamp(body.end); body.endFree = 0; const b = body.end ? body.L : body.R; b.v -= 1.6; } }
  body.open = (body.cov ?? 0) * (1 - body.end); body.f = mix(body.f, share(), 1 - Math.exp(-dtNow * 7)); if (body.end > 0) setSides();
  const a = coverAngle(), at = coverHinge(); cover.position.set(at.x, at.y, 0); cover.rotation.z = a; { const b = backAngle(), c = backHinge(); back.position.set(c.x + Math.sin(b) * BOARD, c.y - Math.cos(b) * BOARD, 0); back.rotation.z = b; }
  const p = spine.geometry.attributes.position.array, n = p.length / 6, A = v3(back.position.x, back.position.y), B = v3(at.x - Math.sin(a) * BOARD, at.y + Math.cos(a) * BOARD), out = v3(-(B.y - A.y), B.x - A.x).normalize(); if (body.cov > .5 && body.end < .5 && out.y > 0) out.negate(); const len = A.distanceTo(B), bow = Math.sqrt(Math.max(0, .15 * .15 - len * len)) * .42 + .012; for (let i = 0; i < n; i++) { const u = i / (n - 1), q = A.clone().lerp(B, u).addScaledVector(out, bow * Math.sin(PI * u)); p.set([q.x, q.y, -H / 2, q.x, q.y, H / 2], i * 6); } spine.geometry.attributes.position.needsUpdate = true; spine.geometry.computeVertexNormals();
  stackR.draw(); stackL.draw(); for (const l of leaves) if (l.live) l.draw(); }
let dtNow = 0;
function frame(dt, T_) {
  dtNow = dt; state.idle += dt; if (!state.trick && !right.act && !left.act && !state.wait.length && turned >= 0 && turned <= END && !leaves.some((l) => l.live) && (state.flips >= state.next || state.idle > state.idleTrick)) trick();
  const k = 1 - Math.exp(-dt * 3); eye.x = mix(eye.x, calm ? 0 : eye.tx, k); eye.y = mix(eye.y, calm ? 0 : eye.ty, k); camera.position.set(eye.x * .10, -eye.y * .06, 0); camera.lookAt(eye.x * .03, -.04, -view.d);
  overStep(dt); moveBody(dt, T_); { const d = view.tilt - .98; grav.set(0, -Math.cos(d), -Math.sin(d)); } grav.transformDirection(body.inv).multiplyScalar(G * .8); hands(dt, T_); twinkle.value += dt; papers(dt); tend(dt); drawBook(); renderer.render(scene, camera); }

/* ---------- What the visitor does ---------- */
let rolled = 0, lastRoll = -9e9; const roll = (px) => { const n = performance.now(); if (n - lastRoll > 240) rolled = Math.sign(px) * 100; lastRoll = n; rolled += px; if (Math.abs(rolled) >= 105) { const d = Math.sign(rolled); flip(d); rolled = -d * 260; } };
addEventListener('wheel', (e) => { e.preventDefault(); roll((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 20 : 1)); }, { passive: false });
addEventListener('pointermove', (e) => { eye.tx = e.clientX / innerWidth * 2 - 1; eye.ty = e.clientY / innerHeight * 2 - 1; canvas.style.cursor = eye.tx < 0 ? 'w-resize' : 'e-resize'; });
let down = null; canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX }; }); canvas.addEventListener('pointerup', (e) => { if (!down) return; const dx = e.clientX - down.x; flip(Math.abs(dx) > 30 ? (dx < 0 ? 1 : -1) : e.clientX > innerWidth / 2 ? 1 : -1); down = null; });      // right side: onward. Left side: back
addEventListener('keydown', (e) => { if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); flip(1); } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); flip(-1); } else if (e.key === 'k') trick(); });
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => location.reload());

(async () => {
  const [front, rear] = await Promise.all([load('cover.webp', true, 5), load('back.webp', true, 3), loadHands(), loadMoves(), ...[0, 1].map((n) => PAGES[n]?.image && fetchArt(PAGES[n].image))]);
  const worn = (x, tape) => { x.save(); for (let i = 0; i < 900; i++) { const e = Math.random(), far = Math.pow(Math.random(), 3) * 26, u = Math.random(); let a, b; if (e < .4) { a = tape ? 1660 - far : far; b = u * 2014; } else { a = u * 1660; b = e < .7 ? far : 2014 - far; } x.fillStyle = `rgba(206,200,188,${.05 + Math.random() * .22})`; x.beginPath(); x.ellipse(a, b, 1 + Math.random() * 7, 1 + Math.random() * 3, Math.random() * 3, 0, 7); x.fill(); } x.globalAlpha = .05; for (let i = 0; i < 40; i++) { x.strokeStyle = '#fff'; x.lineWidth = .6 + Math.random(); x.beginPath(); const a = Math.random() * 1660, b = Math.random() * 2014; x.moveTo(a, b); x.lineTo(a + (Math.random() - .5) * 500, b + (Math.random() - .5) * 300); x.stroke(); } x.restore(); };
  const outside = (img, tape) => { const c = document.createElement('canvas'); c.width = 1660; c.height = 2014; const x = c.getContext('2d'), k = 146; x.drawImage(img, tape ? k : 0, 0, 1660 - k, 2014); x.fillStyle = '#141416'; x.fillRect(tape ? 0 : 1660 - k, 0, k, 2014); x.globalAlpha = .10; for (let y = 0; y < 2014; y += 3) { x.fillStyle = y % 6 ? '#fff' : '#000'; x.fillRect(tape ? 0 : 1660 - k, y, k, 1); } x.globalAlpha = .4; x.fillStyle = '#000'; x.fillRect(tape ? k : 1660 - k - 5, 0, 5, 2014); x.globalAlpha = 1; worn(x, tape); return new T.MeshPhysicalMaterial({ map: asTexture(c), roughness: .60, clearcoat: .18, clearcoatRoughness: .42, envMapIntensity: .85 }); };
  const inside = new T.MeshStandardMaterial({ color: WHITE, map: bare, roughness: .92, envMapIntensity: 1.32, emissive: 0xfffaf0, emissiveIntensity: .06 }); const lining = inside.clone(); lining.emissiveMap = bare; show(lining, 0); cover = board(outside(front.image, true), lining); back = board(inside, outside(rear.image, false)); bookGroup.add(cover, back);
  { const g = new T.BufferGeometry(), n = 9, ix = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); g.setIndex(ix); spine = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x141416, roughness: .72, side: T.DoubleSide })); spine.castShadow = true; spine.frustumCulled = false; bookGroup.add(spine); }
  stackR = new Stack('R'); stackL = new Stack('L'); show(stackR.top.material, 1); show(stackL.top.material, 0); leaves = Array.from({ length: 4 }, () => new Leaf()); knife = makeKnife(scene, studio); size(); addEventListener('resize', size); body.cov = 0; moveBody(.016, 0);
  right = new Hand(1); left = new Hand(-1); for (const h of [right, left]) h.update(1, 0, holding(h), ELBOW.clone().applyMatrix4(planeOf(h))); let clock = 0;
  if (location.hash === '#knife') { body.cov = body.open = 1; turned = 12; body.f = .12; left.at = 1; show(stackR.top.material, 25); show(stackL.top.material, 24); setTimeout(() => trick(), 1400); }
  window.notebook = { T, art, files, tend, show, stacks: [stackR, stackL], twinkle, book: bookGroup, knife, MOVES, readMove, basis, HAND, v3, state, flip, trick, right, left, leaves, body, view, camera, renderer, scene, gapOf, planeOf, side, PLAYS, get turned() { return turned; }, set turned(n) { turned = n; body.f = share(); body.cov = n >= 0 ? 1 : 0; body.end = n > END ? 1 : 0; body.open = body.cov * (1 - body.end); left.at = body.cov; right.at = 1 - body.end; for (const l of leaves) l.live = l.group.visible = false; tops(); for (let i = 0; i < 60; i++) moveBody(.016, 0); }, step(dt) { clock += dt; frame(dt, clock); } };
  for (const a of art.values()) if (a.wait) hang(a); leaves[0].put(0, 'R'); leaves[0].draw(); leaves[1].put(0, 'R'); leaves[1].dress(0, 1); leaves[1].draw(); for (const k of [2, 3]) { leaves[k].put(0, 'R'); leaves[k].dress(0, k); leaves[k].draw(); } for (const l of leaves) l.group.visible = true; knife.group.visible = true; knife.set(new M4().makeTranslation(0, 0, -view.d + 1), 1, -1); dtNow = .001; drawBook(); renderer.render(scene, camera); renderer.getContext().finish(); for (const l of leaves) l.live = l.group.visible = false; knife.group.visible = false; frame(.016, 0); document.body.classList.add('ready');      // draw everything once before anyone sees it
  let last = performance.now(); const loop = (now) => { const dt = Math.min(.034, Math.max(.001, (now - last) / 1000)); last = now; clock += dt; frame(dt, clock); requestAnimationFrame(loop); }; if (!window.STILL) requestAnimationFrame(loop);
})();
