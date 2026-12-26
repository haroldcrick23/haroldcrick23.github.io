// cityscape: a street of mixed-up buildings. Your cursor is an eraser; painters put back what you wipe away.
// ---- numbers to play with
const ERASER = 34;            // size of the eraser on the screen, in pixels
const VIEW = 34;              // how wide the lens is, in degrees
const CLOSEST = 4.5, FARTHEST = 40;   // how near and how far you can go, in metres
const TURN = 0.95, UP = 0.42;         // how far you can walk round to the side, and look down from above
import * as T from './three.js';
import { GL } from './shaders.js?v=5';

const canvas = document.querySelector('#city'), rubber = document.querySelector('.rubber'), sorry = () => document.body.classList.add('plain');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), PI = Math.PI;
const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;

let R;
try { R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { sorry(); throw e; }
const gl = R.getContext(); if (!gl.drawBuffers) sorry();
R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = false; R.setClearColor(0xffffff, 1);
let ratio = Math.min(devicePixelRatio || 1, 2); const cam = new T.PerspectiveCamera(VIEW, 1, .3, 140);

// ---------------------------------------------------------------- loading
const get = async u => { const r = await fetch('city/' + u); if (!r.ok) throw Error(u); return r; };
const unzip = async u => new Response((await get(u)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const picture = async (u, flip = true) => createImageBitmap(await (await get(u)).blob(), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
export function parts(buf) {                                          // a file of named arrays
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), K = { uint8: Uint8Array, int8: Int8Array, int16: Int16Array, uint16: Uint16Array, uint32: Uint32Array, float32: Float32Array }, P = {};
  for (const [k, [t, o, c]] of Object.entries(head.parts)) P[k] = new K[t](buf, 4 + n + o, c);
  return [head, P];
}
const own = (t, tex) => { const p = R.properties.get(tex); p.__webglTexture = t; p.__webglInit = true; return tex; };   // hand a texture made by hand to three
function flat(img, { alpha = true, mip = true, repeat = false, aniso = 4 } = {}) {
  const t = gl.createTexture(); R.state.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); mip && gl.generateMipmap(gl.TEXTURE_2D);
  const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e && mip && aniso > 1) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, aniso); img.close?.(); return own(t, new T.Texture());
}
function stack(n, s, one) {                                              // many square pictures in one
  const t = gl.createTexture(), lv = Math.log2(s) + 1; R.state.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, one ? gl.R8 : gl.RGBA8, s, s, n);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const e = gl.getExtension('EXT_texture_filter_anisotropic'); e && gl.texParameterf(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, phone ? 2 : 6);
  const x = own(t, new T.DataArrayTexture(null, s, s, n));
  return { tex: x, put(i, img) { R.state.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, s, s, 1, one ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, img); img.close?.(); }, done() { R.state.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } };
}
const TILES = 36, PROPS = 6, SMALL = phone, tiles = stack(TILES + PROPS, SMALL ? 512 : 1024), bumps = stack(TILES, 512, true);
const two = i => String(i).padStart(2, '0');
const [raw, light, wear, art, atlas] = await Promise.all([unzip('city.bin?v=3'), picture('light.webp?v=3', false), picture('wear.webp?v=3', false), picture('pictures.webp?v=3', false), get('atlas.json?v=3').then(r => r.json()),
  ...Array.from({ length: TILES + PROPS }, (_, i) => picture((SMALL ? 'small/' : 'tex/') + two(i) + '.webp?v=3').then(p => tiles.put(i, p))), ...Array.from({ length: TILES }, (_, i) => picture('tex/h' + two(i) + '.webp?v=3').then(p => bumps.put(i, p)))]);
tiles.done(); bumps.done();
const [H, D] = parts(raw), [MW, MH] = H.mask, G = {}; H.groups.forEach(g => { G[g.i] = g; g.m = new T.Matrix4().fromArray(g.M); g.inv = g.m.clone().invert(); });
const NG = 32, gU = Array.from({ length: NG }, () => new T.Vector4()), gV = Array.from({ length: NG }, () => new T.Vector4());
for (const g of Object.values(G)) if (g.r) { const e = g.inv.elements; gU[g.i].set(e[0], e[4], e[8], e[12] - g.lo[0]).multiplyScalar(g.mr / MW); gU[g.i].w += g.r[0] / MW; gV[g.i].set(e[1], e[5], e[9], e[13] - g.lo[1]).multiplyScalar(g.mr / MH); gV[g.i].w += g.r[1] / MH; }

// a little picture of noise: r fine, g soft, b streaks
const NS = 256, nz = new Uint8Array(NS * NS * 4); { let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, lat = q => { const g = Array.from({ length: q * q }, rnd); return (x, y) => { const a = x * q, b = y * q, i = Math.floor(a), j = Math.floor(b), u = ease(a - i), v = ease(b - j), f = (p, r) => g[(r % q) * q + p % q]; return mix(mix(f(i, j), f(i + 1, j), u), mix(f(i, j + 1), f(i + 1, j + 1), u), v); }; }; const a = lat(64), b = lat(128), c = lat(8), d = lat(16), e = lat(32), w = Array.from({ length: 9 }, (_, i) => lat(i % 3 ? 128 : 64)), F = [8, 16, 32, 64, 128].map(lat); for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { const X = x / NS, Y = y / NS, o = (y * NS + x) * 4; nz[o] = 255 * (a(X, Y) * .5 + b(X, Y) * .35 + rnd() * .15); nz[o + 1] = 255 * (c(X, Y) * .55 + d(X, Y) * .3 + e(X, Y) * .15); nz[o + 2] = 255 * (w[0]((X * .06 + .1) % 1, Y) * .5 + w[1]((X * .11 + .4) % 1, Y) * .5); nz[o + 3] = 255 * (F[0](X, Y) * .40 + F[1](X, Y) * .26 + F[2](X, Y) * .17 + F[3](X, Y) * .11 + F[4](X, Y) * .06); } }
const noise = new T.DataTexture(nz, NS, NS, T.RGBAFormat); noise.wrapS = noise.wrapT = T.RepeatWrapping; noise.magFilter = T.LinearFilter; noise.minFilter = T.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true;

// ---------------------------------------------------------------- what is painted and what is wiped: r paint, g wet
const M = new Uint8Array(MW * MH * 2), maskT = gl.createTexture(); R.state.bindTexture(gl.TEXTURE_2D, maskT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG8, MW, MH); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MW, MH, gl.RG, gl.UNSIGNED_BYTE, M); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
const mask = own(maskT, new T.Texture()), dirty = [];
const touch = (x0, y0, x1, y1) => { x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(MW, Math.ceil(x1)); y1 = Math.min(MH, Math.ceil(y1)); if (x1 > x0 && y1 > y0) dirty.push([x0, y0, x1, y1]); };
function send() {
  if (!dirty.length) return; const k = []; for (const d of dirty) { const h = k.find(q => q[0] < d[2] + 24 && d[0] < q[2] + 24 && q[1] < d[3] + 24 && d[1] < q[3] + 24); h ? (h[0] = Math.min(h[0], d[0]), h[1] = Math.min(h[1], d[1]), h[2] = Math.max(h[2], d[2]), h[3] = Math.max(h[3], d[3])) : k.push(d); } dirty.length = 0;
  R.state.bindTexture(gl.TEXTURE_2D, maskT); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, MW);
  for (const [a, b, c, d] of k) { gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, a); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, b); gl.texSubImage2D(gl.TEXTURE_2D, 0, a, b, c - a, d - b, gl.RG, gl.UNSIGNED_BYTE, M); }
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
}
// rub (or roll) along a line. x, y in metres on the front of part g; r: half the width; put: 0 wipes, 1 paints
const grain = (x, y) => nz[((y & 255) * NS + (x & 255)) * 4];
function rub(g, x0, y0, x1, y1, r, put, hard = .72, strength = 1) {
  const q = G[g]; if (!q || !q.r) return 0; const s = q.mr, [ox, oy, w, h] = q.r, X0 = (x0 - q.lo[0]) * s + ox, Y0 = (y0 - q.lo[1]) * s + oy, X1 = (x1 - q.lo[0]) * s + ox, Y1 = (y1 - q.lo[1]) * s + oy, k = r * s, a = Math.max(ox, Math.floor(Math.min(X0, X1) - k - 1)), b = Math.max(oy, Math.floor(Math.min(Y0, Y1) - k - 1)), c = Math.min(ox + w, Math.ceil(Math.max(X0, X1) + k + 1)), d = Math.min(oy + h, Math.ceil(Math.max(Y0, Y1) + k + 1)); if (c <= a || d <= b) return 0;
  const dx = X1 - X0, dy = Y1 - Y0, L = dx * dx + dy * dy || 1e-6, wd = 1 / (k * (1 - hard)); let ch = 0;
  for (let y = b; y < d; y++) for (let x = a; x < c; x++) { const px = x + .5 - X0, py = y + .5 - Y0, t = clamp((px * dx + py * dy) / L, 0, 1), e = Math.hypot(px - dx * t, py - dy * t); if (e >= k) continue; const f = Math.min(1, (k - e) * wd + (grain(x * 3, y * 3) - 128) * .0022) * strength; if (f <= 0) continue; const i = (y * MW + x) * 2, o = M[i]; if (put) { const v = Math.max(o, 255 * f); if (v > o + 2) { ch += v - o; M[i + 1] = Math.max(M[i + 1], Math.min(255, (v - o) * 1.3)); } M[i] = v; } else { const v = o * (1 - f); ch += o - v; M[i] = v; M[i + 1] = Math.min(M[i + 1], 255 * (1 - f)); } }
  if (ch) touch(a, b, c, d); return ch / 255 / s / s;
}
const dryers = [];                                                       // patches that are drying
export const wetPatch = (g, x0, y0, x1, y1) => { const q = G[g], f = (v, a, o) => (v - q.lo[a]) * q.mr + q.r[a]; dryers.push([Math.floor(f(x0, 0)), Math.floor(f(y0, 1)), Math.ceil(f(x1, 0)), Math.ceil(f(y1, 1)), 0]); };
let dryAt = 0;
function dry(t) { if (t - dryAt < .12) return; dryAt = t; for (let n = dryers.length - 1; n >= 0; n--) { const d = dryers[n]; let left = 0; const a = Math.max(0, d[0]), b = Math.max(0, d[1]), c = Math.min(MW, d[2]), e = Math.min(MH, d[3]); for (let y = b; y < e; y++) for (let x = a; x < c; x++) { const i = (y * MW + x) * 2 + 1; if (M[i]) { M[i] = Math.max(0, M[i] - 3); left += M[i]; } } touch(a, b, c, e); if (!left) dryers.splice(n, 1); } }

// ---------------------------------------------------------------- materials
const S = 2048, shT = new T.WebGLRenderTarget(S, S, { depthBuffer: true }); shT.depthTexture = new T.DepthTexture(S, S, T.UnsignedIntType); shT.depthTexture.compareFunction = T.LessEqualCompare; shT.depthTexture.minFilter = shT.depthTexture.magFilter = T.LinearFilter;
const sun = new T.Vector3().fromArray(H.sun), shC = new T.OrthographicCamera(-25, 25, 15, -15, 1, 90), shM = new T.Matrix4(); shC.position.set(5, 5, 3).addScaledVector(sun, 40); shC.up.set(0, 1, 0); shC.lookAt(5, 5, 3); shC.updateMatrixWorld(); shC.updateProjectionMatrix(); shM.multiplyMatrices(shC.projectionMatrix, shC.matrixWorldInverse);
export const U = { uT: { value: 0 }, uEye: { value: cam.position }, uSun: { value: sun }, uMask: { value: mask }, uNoise: { value: noise }, uMS: { value: new T.Vector2(MW / 32, MH / 32) }, gU: { value: gU }, gV: { value: gV }, uTile: { value: tiles.tex }, uBump: { value: bumps.tex }, uLight: { value: flat(light, { mip: false }) }, uWear: { value: flat(wear, { mip: false }) }, uArt: { value: flat(art, { aniso: 6 }) }, uShade: { value: shT.depthTexture }, uShM: { value: shM }, uPx: { value: 1 } };
const mat = (v, f, o = {}, u = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: Object.assign({}, U, u), ...o });
const scene = new T.Scene(), over = new T.Scene(); for (const s of [scene, over]) s.matrixAutoUpdate = false;
const attr = (a, n, norm) => new T.BufferAttribute(a, n, norm), add = (o, s = scene) => { o.matrixAutoUpdate = false; s.add(o); return o; };
const town = { tp: attr(D.tp, 4), tn: attr(D.tn, 4), tu: attr(D.tu, 2), ta: attr(D.ta, 4), tc: attr(D.tc, 4, true), tl: attr(D.tl, 4, true), tw: attr(new Uint16Array(D.tl.buffer, D.tl.byteOffset, D.tl.length / 2), 2, true) }, idx = attr(D.idx, 1), townM = mat(GL.townV, GL.townF);
for (const g of H.groups) if (g.count) { const q = new T.BufferGeometry(); for (const k in town) q.setAttribute(k, town[k]); q.setIndex(idx); q.setDrawRange(g.first, g.count); q.boundingBox = new T.Box3(new T.Vector3(...g.box[0]), new T.Vector3(...g.box[1])); q.boundingSphere = q.boundingBox.getBoundingSphere(new T.Sphere()); add(new T.Mesh(q, townM)); }
const loose = (d, n, names, i) => { const q = new T.BufferGeometry(), c = d.length / n; let o = 0; for (const [k, s] of names) { const a = new Float32Array(c * s); for (let j = 0; j < c; j++) for (let e = 0; e < s; e++) a[j * s + e] = d[j * n + o + e]; q.setAttribute(k, attr(a, s)); o += s; } if (i) q.setIndex(attr(i, 1)); return q; };
const deco = add(new T.Mesh(loose(D.dec, H.dec[1], [['p', 3], ['n', 3], ['u', 2], ['l', 4], ['w', 1], ['g', 1], ['c', 4]], D.deci), mat(GL.decoV, GL.decoF, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }))); deco.frustumCulled = false; deco.renderOrder = 2;
const panes = add(new T.Mesh(loose(D.pane, H.pane[1], [['p', 3], ['ax', 3], ['ay', 3], ['q', 2], ['r', 4], ['s', 2], ['g', 1], ['l', 4]], D.panei), mat(GL.paneV, GL.paneF, { transparent: true, side: T.DoubleSide }))); panes.frustumCulled = false; panes.renderOrder = 6;
{ const q = new T.BufferGeometry(); q.setAttribute('p', attr(D.lp, 4)); q.setAttribute('g', attr(D.lg, 2)); q.setAttribute('d', attr(D.ld, 1)); q.setDrawRange(0, H.line); const l = add(new T.LineSegments(q, mat(GL.lineV, GL.lineF, { transparent: true, depthWrite: false }))); l.frustumCulled = false; l.renderOrder = 7; }

// ---------------------------------------------------------------- where you stand
const aim = { x: 4.2, y: 7.9, d: 33, yaw: 0, pit: .02 }, now = { ...aim }, vel = { x: 0, y: 0 }; let W = 1, Hh = 1, mx = 0, my = 0, px = 0, py = 0, intro = 0;
const LIM = { x0: -17, x1: 31, y0: 1.2, y1: 15 };
function hold(a) { a.d = clamp(a.d, CLOSEST, FARTHEST); const s = (a.d - CLOSEST) / (FARTHEST - CLOSEST); a.x = clamp(a.x, LIM.x0 + s * 9, LIM.x1 - s * 11); a.y = clamp(a.y, LIM.y0 + s * 5.2, LIM.y1 - s * 5); a.yaw = clamp(a.yaw, -TURN, TURN); a.pit = clamp(a.pit, -.16, UP); }
function place(a) { const y = a.yaw + px * .035, p = a.pit + py * .02, c = Math.cos(p); cam.position.set(a.x + Math.sin(y) * c * a.d, Math.max(.75, a.y + Math.sin(p) * a.d), .8 + Math.cos(y) * c * a.d); cam.lookAt(a.x, a.y, .8); cam.updateMatrixWorld(); }
function size() { W = innerWidth; Hh = innerHeight; R.setPixelRatio(ratio); R.setSize(W, Hh, false); cam.aspect = W / Hh; const f = VIEW * PI / 180; cam.fov = VIEW; if (cam.aspect < 1.3) cam.fov = 2 * Math.atan(Math.tan(f / 2) * Math.min(1.5, 1.3 / cam.aspect)) * 180 / PI; cam.updateProjectionMatrix(); U.uPx.value = ratio; }
addEventListener('resize', size); size();

// ---------------------------------------------------------------- what is under the cursor: march along the flat maps of the front
const FZ = D.front, [FW, FH] = H.front, o3 = new T.Vector3(), d3 = new T.Vector3(), v3 = new T.Vector3(), lo = new T.Vector3(), ld = new T.Vector3();
export function front(g, x, y) { const q = G[g], u = Math.floor(((x - q.lo[0]) * q.mr + q.r[0]) / 2), v = Math.floor(((y - q.lo[1]) * q.mr + q.r[1]) / 2); if (x < q.lo[0] || y < q.lo[1] || x >= q.hi[0] || y >= q.hi[1]) return null; const b = FZ[v * FW + u]; return b ? q.z[0] + (b - 1) / 254 * (q.z[1] - q.z[0]) : null; }
function ray(X, Y) { v3.set(X / W * 2 - 1, 1 - Y / Hh * 2, .5).unproject(cam); o3.copy(cam.position); d3.copy(v3).sub(o3).normalize(); }
const LAY = H.groups.filter(g => g.r);
function strike() {                                                       // first thing the ray meets
  let best = null, bt = 1e9;
  for (const g of LAY) {
    lo.copy(o3).applyMatrix4(g.inv); ld.copy(d3).transformDirection(g.inv); if (ld.z >= -.02) continue;
    let a = Math.max(0, (g.z[1] + .02 - lo.z) / ld.z), b = Math.min(bt, (g.z[0] - .02 - lo.z) / ld.z); for (const [k, i] of [['x', 0], ['y', 1]]) { const u = (g.lo[i] - lo[k]) / ld[k], v = (g.hi[i] - lo[k]) / ld[k]; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } if (a >= b) continue;
    const st = .05; let pz = null;
    for (let t = a; t <= b + st; t += st) { const x = lo.x + ld.x * t, y = lo.y + ld.y * t, z = lo.z + ld.z * t, f = front(g.i, x, y); if (f !== null && z <= f + .01) { if (f - z < .30 || pz) { if (t < bt) { bt = t; best = { g: g.i, x, y, z: f, t }; } break; } } pz = f !== null; }
  }
  return best;
}
let spin = 0; const RIM = [[0, 0]]; for (let i = 0; i < 5; i++) RIM.push([i * PI * .4, .45]); for (let i = 0; i < 9; i++) RIM.push([i * PI / 4.5, .84]);
export const wiped = [];                                                   // everything rubbed out since the painters last looked
let last = null; const crumbs = [];
function wipe(X, Y) {
  const hits = new Map(), side = []; let c0 = null;
  spin += 2.4; RIM.forEach(([a, b], i) => { ray(X + Math.cos(a + spin) * b * ERASER, Y + Math.sin(a + spin) * b * ERASER); const h = strike(); if (!h) return; if (!i) c0 = h; h.nz = d3.x * G[h.g].m.elements[8] + d3.z * G[h.g].m.elements[10]; if (h.nz > -.55) return side.push(h); const k = h.g + ':' + Math.round(h.z / .35); if (!hits.has(k)) hits.set(k, h); });
  ray(X, Y); const pxm = 2 * Math.tan(cam.fov * PI / 360) / Hh, next = new Map(); let got = 0;
  const note = (g, x0, y0, x1, y1, r, z, c) => { if (c > .0005) { got += c; wiped.push({ g, x0: Math.min(x0, x1) - r, x1: Math.max(x0, x1) + r, y0: Math.min(y0, y1) - r, y1: Math.max(y0, y1) + r, z }); } };
  for (const [k, h] of hits) {
    const g = G[h.g]; lo.copy(o3).applyMatrix4(g.inv); ld.copy(d3).transformDirection(g.inv); const t = (h.z - lo.z) / ld.z, x = lo.x + ld.x * t, y = lo.y + ld.y * t, r = clamp(ERASER * pxm * t, .10, 1.6), p = last?.get(k); if (!(Math.abs(t - h.t) < 1.6)) { side.push(h); continue; } next.set(k, { x, y });
    note(h.g, p ? p.x : x, p ? p.y : y, x, y, r, h.z, rub(h.g, p ? p.x : x, p ? p.y : y, x, y, r, 0, .62, .93));
  }
  for (const h of side) { const r = clamp(ERASER * pxm * h.t, .10, 1.6) * .42; note(h.g, h.x, h.y, h.x, h.y, r, h.z, rub(h.g, h.x, h.y, h.x, h.y, r, 0, .5, .93)); }
  last = next; if (c0 && got > .002) for (let i = 0; i < Math.min(5, 1 + got * 14); i++) crumbs.length < 160 && drop(c0, ERASER * pxm * c0.t); return !!hits.size;
}

// eraser crumbs that fall to the ground
const CN = 160, cq = new T.InstancedBufferGeometry(); cq.setAttribute('v', attr(new Float32Array([-1, -.42, 1, -.42, 1, .42, -1, .42]), 2)); cq.setIndex(attr(new Uint16Array([0, 1, 2, 0, 2, 3]), 1)); const cp = new T.InstancedBufferAttribute(new Float32Array(CN * 4), 4), cc = new T.InstancedBufferAttribute(new Float32Array(CN * 4), 4); cq.setAttribute('i', cp); cq.setAttribute('c', cc); cq.instanceCount = 0; const crumbO = add(new T.Mesh(cq, mat(GL.crumbV, GL.crumbF, { side: T.DoubleSide, transparent: true }))); crumbO.frustumCulled = false; crumbO.renderOrder = 8;
function drop(h, r) { const a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * r, p = v3.set(h.x + Math.cos(a) * q, h.y + Math.sin(a) * q, h.z + .05).applyMatrix4(G[h.g].m); crumbs.push({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - .5) * .8, vy: Math.random() * .7, vz: .35 + Math.random() * .9, r: Math.random() * 6, w: (Math.random() - .5) * 16, s: .010 + Math.random() * .014, k: Math.random(), t: 0 }); }
function crumble(dt) { let n = 0; for (let i = crumbs.length - 1; i >= 0; i--) { const c = crumbs[i]; c.t += dt; if (c.t > 7) { crumbs.splice(i, 1); continue; } const fl = c.z > 3.3 && c.x > -9 && c.x < 15 ? -.13 : .01; if (c.y > fl) { c.vy -= 6.5 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.w * dt; if (c.y <= fl) { if (c.vy < -1.2) { c.vy *= -.22; c.vx *= .5; c.vz *= .5; c.w *= .4; c.y = fl + .004; } else c.y = fl; } } } for (const c of crumbs) { if (n >= CN) break; const f = c.t > 6 ? 7 - c.t : 1; cp.setXYZW(n, c.x, c.y + .012, c.z, c.r); cc.setXYZW(n, c.s, c.k, f, 0); n++; } cq.instanceCount = n; cp.needsUpdate = cc.needsUpdate = n > 0; crumbO.visible = n > 0; }

// ---------------------------------------------------------------- hands: wipe on the buildings, look around everywhere else
const ptr = new Map(); let mode = '', turnFrom = null, pinch = null, over_ = false, moved = 0;
const at = e => { mx = e.clientX; my = e.clientY; };
const show = on => { over_ = on; canvas.classList.toggle('wipe', on); rubber.classList.toggle('on', on && !phone); };
function hover() { if (mode || phone || !ready) return; ray(mx, my); show(!!strike()); }
canvas.addEventListener('pointerdown', e => {
  at(e); try { canvas.setPointerCapture(e.pointerId); } catch {} ptr.set(e.pointerId, [e.clientX, e.clientY]); if (!ready) return;
  if (ptr.size === 2) { const [a, b] = [...ptr.values()]; mode = 'pinch'; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; last = null; return; }
  if (ptr.size > 2) return; ray(mx, my); if (e.button === 0 && !e.shiftKey && strike()) { mode = 'wipe'; last = null; show(true); wipe(mx, my); } else { mode = 'turn'; turnFrom = [mx, my, aim.yaw, aim.pit]; show(false); canvas.classList.add('held'); }
});
canvas.addEventListener('pointermove', e => {
  if (ptr.has(e.pointerId)) ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (mode === 'pinch' && ptr.size >= 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, m = mpp(); aim.d *= pinch.d / d; aim.x -= (x - pinch.x) * m; aim.y += (y - pinch.y) * m; pinch = { d, x, y }; hold(aim); return; }
  at(e); if (mode === 'wipe') { for (const c of (e.getCoalescedEvents?.() || []).concat(e)) wipe(c.clientX, c.clientY); } else if (mode === 'turn') { aim.yaw = turnFrom[2] - (mx - turnFrom[0]) / W * 2.1; aim.pit = turnFrom[3] + (my - turnFrom[1]) / Hh * 1.1; hold(aim); }
});
const up = e => { ptr.delete(e.pointerId); if (mode === 'pinch' && ptr.size) return; mode = ''; last = null; canvas.classList.remove('held'); hover(); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { if (!mode) show(false); }); canvas.addEventListener('contextmenu', e => e.preventDefault());
const mpp = () => 2 * Math.tan(cam.fov * PI / 360) * aim.d / Hh;                                                            // metres in a pixel, at the wall
function zoom(f, X, Y) { const d0 = aim.d; aim.d = clamp(aim.d * f, CLOSEST, FARTHEST); const k = 1 - aim.d / d0, m = 2 * Math.tan(cam.fov * PI / 360) * d0 / Hh; aim.x += (X - W / 2) * m * k; aim.y -= (Y - Hh / 2) * m * k; hold(aim); }
let coarse = 0;
canvas.addEventListener('wheel', e => { e.preventDefault(); if (!ready) return; const u = e.deltaMode ? 30 : 1, dx = e.deltaX * u, dy = e.deltaY * u; if (e.ctrlKey || e.metaKey) return zoom(Math.exp(dy * .011), e.clientX, e.clientY);
  const wheel = e.deltaMode === 1 || (!dx && Math.abs(e.wheelDeltaY || 0) >= 120 && Math.abs(e.wheelDeltaY) % 120 === 0 && Math.abs(dy) >= 60); coarse = wheel ? Math.min(coarse + 1, 4) : Math.max(coarse - 1, 0);
  if (wheel && coarse > 0) return zoom(Math.exp(clamp(dy, -160, 160) * .0016), e.clientX, e.clientY); const m = mpp() * 1.0; aim.x += dx * m; aim.y -= dy * m; hold(aim); }, { passive: false });
addEventListener('gesturestart', e => e.preventDefault()); addEventListener('gesturechange', e => e.preventDefault());
const keys = new Set(); addEventListener('keydown', e => { if (/^(Arrow|[wasd+\-=]$)/.test(e.key) && !e.metaKey && !e.ctrlKey) { keys.add(e.key); e.key.startsWith('Arrow') && e.preventDefault(); } }); addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => keys.clear());
function walk(dt) { if (!keys.size) return; const s = dt * (2.2 + aim.d * .42), k = (...n) => n.some(q => keys.has(q)); aim.x += (k('ArrowRight', 'd') - k('ArrowLeft', 'a')) * s; aim.y += (k('ArrowUp', 'w') - k('ArrowDown', 's')) * s; aim.d *= Math.exp((k('-') - k('+', '=')) * dt * 1.4); hold(aim); }

// ---------------------------------------------------------------- the street gets painted when you arrive: wide rollers, building by building
const strokes = []; for (const g of LAY) { const w = g.hi[0] - g.lo[0], h = g.hi[1] - g.lo[1], r = g.i >= 16 ? .9 : .95, n = Math.ceil(w / (r * 1.55)), c = v3.set((g.lo[0] + g.hi[0]) / 2, 0, 0).applyMatrix4(g.m).x; for (let i = 0; i < n; i++) { const x = g.lo[0] + (i + .5) * w / n, f = i % 2, X = v3.set(x, 0, 0).applyMatrix4(g.m).x; strokes.push({ g: g.i, x, r, y0: f ? g.hi[1] + r : g.lo[1] - r, y1: f ? g.lo[1] - r : g.hi[1] + r, t0: .5 + Math.abs(X - 4) * .055 + (i % 3) * .10 + (g.i >= 16 ? .25 : 0), T: .75 + h * .035, u: 0 }); } }
function paintIn(t) { let busy = false; for (const s of strokes) { if (s.u >= 1) continue; busy = true; if (t < s.t0) continue; const u = Math.min(1, (t - s.t0) / s.T), a = s.y0 + (s.y1 - s.y0) * ease(s.u), b = s.y0 + (s.y1 - s.y0) * ease(u); rub(s.g, s.x, a, s.x, b, s.r, 1, .86); s.u = u; } if (!busy) for (const g of LAY) { const [x, y, w, h] = g.r; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) M[(j * MW + i) * 2] = 255; dryers.push([x, y, x + w, y + h, 0]); touch(x, y, x + w, y + h); } return !busy; }

// ---------------------------------------------------------------- run
let ready = false, t0 = 0, tp = 0, clock = 0, slow = 0, fast = 0; const jobs = []; export const every = f => jobs.push(f);
function frame(dt) {
  clock += dt; U.uT.value = clock; if (!ready && paintIn(clock)) { ready = true; hover(); }
  walk(dt); const k = 1 - Math.exp(-dt * 9), kp = 1 - Math.exp(-dt * 3); for (const q in now) now[q] = mix(now[q], aim[q], k); const f = mode === 'wipe' ? 0 : 1; if (f && !phone) { px = mix(px, (mx / W - .5) * 2, kp); py = mix(py, (my / Hh - .5) * 2, kp); } place(now);
  if (over_ && !phone) rubber.style.transform = `translate(${mx}px,${my}px)${mode === 'wipe' ? ` rotate(${Math.sin(clock * 38) * 5}deg)` : ''}`;
  for (const j of jobs) j(dt, clock); crumble(dt); dry(clock); send(); window.QUIET || draw();
}
export const casts = new T.Scene(); casts.matrixAutoUpdate = false;
function draw() { R.setRenderTarget(shT); R.clear(); casts.children.length && R.render(casts, shC); R.setRenderTarget(null); R.clear(); R.render(scene, cam); }
function loop(t) { requestAnimationFrame(loop); if (window.STILL) { tp = t; return; } const dt = Math.min(.05, (t - tp) / 1000 || .016); tp = t; frame(dt);
  if (clock > 5 && !document.hidden) { if (dt > .0225) slow++; else if (dt < .0178) fast++; if (slow + fast > 90) { if (slow > 40 && ratio > 1.2) { ratio = Math.max(1.2, ratio - .2); size(); } slow = fast = 0; } } }
window.CITY = { every, unzip, picture, parts, flat, get, rub, dryers, FZ, MW, MH, clamp, mix, ease, get mode() { return mode; }, get busy() { return !!mode; }, T, R, U, scene, cam, aim, now, place, frame, draw, M, G, H, D, rub, wipe, send, wipeEnd() { last = null; }, strike, ray, front, wiped, hold, casts, mat, GL, attr, add, touch, wetPatch, LAY, crumbs, get clock() { return clock; }, set clock(v) { clock = v; }, get ready() { return ready; }, finish() { for (const s of strokes) s.t0 = -9; paintIn(99); paintIn(99); ready = true; send(); } };
place(now); requestAnimationFrame(t => { tp = t; loop(t); });
import('./people.js?v=5').then(m => m.start(window.CITY)).catch(e => console.error(e));
