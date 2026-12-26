// cityscape: a street of mixed-up buildings that goes round in a circle, and you stand in the middle. Wipe a bit away with your cursor and painters put it back.
// ---- numbers to play with
const ERASER = 18;            // how wide a wipe is, from its middle to its edge, in pixels
const ENOUGH = z => 15000 + 30000 * z;         // how much you can wipe before the painters have to catch up, in square pixels
const VIEW = 37;              // how wide the lens is, in degrees
const CLOSEST = 4.5;          // how near you can go, in metres. The farthest is the middle of the circle
const TURN = 0.95, UP = 0.42;         // how far you can walk round to the side, and look down from above
import * as T from './three.js';
import { GL } from './shaders.js?v=22';
import * as RING from './ring.js?v=22';
import * as NAV from './nav.js?v=22';

const canvas = document.querySelector('#city'), sorry = () => document.body.classList.add('plain');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), PI = Math.PI;
const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;

let R;
try { R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { sorry(); throw e; }
const gl = R.getContext(); if (!gl.drawBuffers) sorry();
R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = false; R.setClearColor(0xffffff, 1);
const PIXELS = 1.95e6;                                                        // how many pixels are drawn: more is sharper, fewer is smoother
let ratio = Math.min(devicePixelRatio || 1, 2, Math.max(1.2, Math.sqrt(PIXELS / (innerWidth * innerHeight)))); try { ratio = Math.min(ratio, +sessionStorage.getItem('sharp') || 9); } catch {} const cam = new T.PerspectiveCamera(VIEW, 1, .3, 140);

// ---------------------------------------------------------------- loading
const get = async u => { const r = await fetch('city/' + u); if (!r.ok) throw Error(u); return r; };
const unzip = async u => new Response((await get(u)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const picture = async (u, flip = true) => createImageBitmap(await (await get(u)).blob(), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
function unfold(b, A, c, m) {                                          // only the differences between neighbours are in the file, high and low bytes apart
  const w = A.BYTES_PER_ELEMENT, n = c / m, o = w === 1 ? new Uint8Array(c) : w === 2 ? new Uint16Array(c) : new Uint32Array(c);
  for (let k = 0; k < m; k++) { const a = k * n; let v = 0; if (w === 1) for (let i = 0, j = k; i < n; i++, j += m) o[j] = v = (v + b[a + i]) & 255; else if (w === 2) for (let i = 0, j = k; i < n; i++, j += m) { const u = b[a + i] | b[c + a + i] << 8; v = (v + ((u >>> 1) ^ -(u & 1))) & 65535; o[j] = v; } else for (let i = 0, j = k; i < n; i++, j += m) { const u = (b[a + i] | b[c + a + i] << 8 | b[2 * c + a + i] << 16 | b[3 * c + a + i] << 24) >>> 0; v = (v + ((u >>> 1) ^ -(u & 1))) >>> 0; o[j] = v; } }
  return new A(o.buffer, 0, c);
}
export function parts(buf) {                                          // a file of named arrays
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), K = { uint8: Uint8Array, int8: Int8Array, int16: Int16Array, uint16: Uint16Array, uint32: Uint32Array, float32: Float32Array }, P = {};
  for (const [k, [t, o, c, m]] of Object.entries(head.parts)) P[k] = m ? unfold(new Uint8Array(buf, 4 + n + o, c * K[t].BYTES_PER_ELEMENT), K[t], c, m) : new K[t](buf, 4 + n + o, c);
  return [head, P];
}
const own = (t, tex) => { const p = R.properties.get(tex); p.__webglTexture = t; p.__webglInit = true; return tex; };   // hand a texture made by hand to three
function flat(img, { alpha = true, mip = true, repeat = false, aniso = 4 } = {}) {
  const t = gl.createTexture(); R.state.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); mip && gl.generateMipmap(gl.TEXTURE_2D);
  const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e && mip && aniso > 1) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, aniso); img.close?.(); return own(t, new T.Texture());
}
function live(cv) {                                                       // a picture that keeps changing
  const t = gl.createTexture(), set = () => { R.state.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }; set(); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return { tex: own(t, new T.Texture()), set };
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
const [raw, light, wear, art, art2] = await Promise.all([unzip('city.bin?v=22'), picture('light.webp?v=22', false), picture('wear.webp?v=22', false), picture('pictures.webp?v=3', false), picture('pictures2.webp?v=22', false),
  ...Array.from({ length: TILES + PROPS }, (_, i) => picture((SMALL ? 'small/' : 'tex/') + two(i) + '.webp?v=3').then(p => tiles.put(i, p))), ...Array.from({ length: TILES }, (_, i) => picture('tex/h' + two(i) + '.webp?v=3').then(p => bumps.put(i, p)))]);
tiles.done(); bumps.done();
const [H, D] = parts(raw), [MW, MH] = H.mask, G = {}; H.groups.forEach(g => { G[g.i] = g; g.m = new T.Matrix4().fromArray(g.M); g.inv = g.m.clone().invert(); });
RING.lay(H.ring); RING.streets(); NAV.map(D.walk, H.walk);
const NG = 256, gU = Array.from({ length: NG }, () => new T.Vector4()), gV = Array.from({ length: NG }, () => new T.Vector4()), gT = new Float32Array(NG * 4 * 3);
for (const g of Object.values(G)) { const o = H.org[g.i >> 5]; if (g.r) { const e = g.inv.elements; gU[g.i].set(e[0], e[4], e[8], e[12] - g.lo[0]).multiplyScalar(g.mr / MW); gU[g.i].w += g.r[0] / MW; gV[g.i].set(e[1], e[5], e[9], e[13] - g.lo[1]).multiplyScalar(g.mr / MH); gV[g.i].w += g.r[1] / MH; } gU[g.i].toArray(gT, g.i * 4); gV[g.i].toArray(gT, (NG + g.i) * 4); gT.set(o, (2 * NG + g.i) * 4); }
const table = (d, w, h) => { const t = new T.DataTexture(d, w, h, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; }, gTex = table(gT, NG, 3), ringTex = table(new Float32Array(H.ring.t), H.ring.n, 1);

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
const sun = new T.Vector3().fromArray(H.sun), shC = new T.OrthographicCamera(-25, 25, 15, -15, 1, 90), shM = new T.Matrix4(); shC.position.set(0, 5, 3).addScaledVector(sun, 40); shC.up.set(0, 1, 0); shC.lookAt(0, 5, 3); shC.updateMatrixWorld(); shC.updateProjectionMatrix(); shM.multiplyMatrices(shC.projectionMatrix, shC.matrixWorldInverse);
let LAY = null; export const U = { uT: { value: 0 }, uIn: { value: 0 }, uEye: { value: cam.position }, uSun: { value: sun }, uMask: { value: mask }, uNoise: { value: noise }, uMS: { value: new T.Vector2(MW / 32, MH / 32) }, gU: { value: gU }, gV: { value: gV }, uG: { value: gTex }, uRing: { value: ringTex }, uRC: { value: new T.Vector4(RING.CX, RING.CZ, 0, 0) }, uRL: { value: RING.L }, uTile: { value: tiles.tex }, uBump: { value: bumps.tex }, uLight: { value: flat(light, { mip: false }) }, uWear: { value: flat(wear, { mip: false }) }, uArt: { value: flat(art, { aniso: 6 }) }, uShade: { value: shT.depthTexture }, uShM: { value: shM }, uBall: { value: new T.Vector3(...(H.marks.find(m => m.n === 'party')?.x.ball || [0, 0, 0])) }, uPx: { value: 1 } };
const mat = (v, f, o = {}, u = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: Object.assign({}, U, u), ...o });
const scene = new T.Scene(), over = new T.Scene(); for (const s of [scene, over]) s.matrixAutoUpdate = false;
const attr = (a, n, norm) => new T.BufferAttribute(a, n, norm), add = (o, s = scene) => { o.matrixAutoUpdate = false; s.add(o); return o; };
const town = { tp: attr(D.tp, 4), tn: attr(D.tn, 4), tu: attr(D.tu, 2), ta: attr(D.ta, 4), tc: attr(D.tc, 4, true), tl: attr(D.tl, 4, true), tw: attr(new Uint16Array(D.tl.buffer, D.tl.byteOffset, D.tl.length / 2), 2, true) }, idx = attr(D.idx, 1), townM = mat(GL.townV, GL.townF.replace(/if\(uIn<50\.\)\{[^}]*\}/, '')), growM = mat(GL.townV, GL.townF), walls = [];   // growM: while the street is being built. It is slower, so it goes away afterwards
for (const g of H.groups) if (g.count) { const q = new T.BufferGeometry(); for (const k in town) q.setAttribute(k, town[k]); q.setIndex(idx); q.setDrawRange(g.first, g.count); q.boundingBox = new T.Box3(new T.Vector3(...g.box[0]), new T.Vector3(...g.box[1])); q.boundingSphere = q.boundingBox.getBoundingSphere(new T.Sphere()); walls.push(add(new T.Mesh(q, growM))); }
{ const q = new T.Mesh(walls[0].geometry, townM); add(q).matrix.makeScale(0, 0, 0); q.frustumCulled = false; }                       // nothing to see: gets the fast one ready in time
const loose = (d, n, names, i) => { const q = new T.BufferGeometry(), c = d.length / n; let o = 0; for (const [k, s] of names) { const a = new Float32Array(c * s); for (let j = 0; j < c; j++) for (let e = 0; e < s; e++) a[j * s + e] = d[j * n + o + e]; q.setAttribute(k, attr(a, s)); o += s; } if (i) q.setIndex(attr(i, 1)); return q; };
const artT = [U.uArt.value, flat(art2, { aniso: 6 })], pieces = (geo, R_, mt, order) => R_.map(([b, i0, n]) => { const q = new T.BufferGeometry(); for (const k in geo.attributes) q.setAttribute(k, geo.attributes[k]); q.setIndex(geo.index); q.setDrawRange(i0, n); const p = geo.attributes.p.array, x = geo.index.array, bx = new T.Box3(), v = new T.Vector3(); for (let i = i0; i < i0 + n; i++) bx.expandByPoint(v.fromArray(p, x[i] * 3)); q.boundingBox = bx; q.boundingSphere = bx.getBoundingSphere(new T.Sphere()); const m = add(new T.Mesh(q, mt(b))); m.renderOrder = order; return m; });
const decoM = artT.map(t => mat(GL.decoV, GL.decoF, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }, { uArt: { value: t } })); pieces(loose(D.dec, H.dec[1], [['p', 3], ['n', 3], ['u', 2], ['l', 4], ['w', 1], ['g', 1], ['c', 4]], D.deci), H.decr, b => decoM[b === 0 || b === 6 ? 0 : 1], 2);
const paneM = mat(GL.paneV, GL.paneF, { transparent: true, side: T.DoubleSide }); pieces(loose(D.pane, H.pane[1], [['p', 3], ['ax', 3], ['ay', 3], ['q', 2], ['r', 4], ['s', 2], ['g', 1], ['l', 4]], D.panei), H.paner, () => paneM, 6);

// ---------------------------------------------------------------- where you stand: in the middle, or anywhere between there and the houses
// s: which spot of the circle you look at (it goes on for ever), y: how high, z: 0 right in front of it .. 1 in the middle of the circle
const aim = { s: 19.9, y: 7.6, z: 1, yaw: 0, pit: .02 }, now = { ...aim }; let W = 1, Hh = 1, mx = 0, my = 0, px = 0, py = 0;
const eye = { d: 40, x: 0, z: 0, a: 0 }, spot = (s, z) => { const p = RING.at(s, .8), vx = RING.CX - p[0], vz = RING.CZ - p[1], D = Math.hypot(vx, vz), a = RING.psi(s), b = Math.atan2(vx, vz), k = ease(clamp((z - .30) / .62, 0, 1)); eye.d = CLOSEST * Math.pow(D / CLOSEST, z); eye.x = p[0]; eye.z = p[1]; eye.a = a + (b - a - 2 * PI * Math.round((b - a) / (2 * PI))) * k; return eye; };
const far = a => spot(a.s, a.z).d;                                         // metres from you to the houses
function hold(a) { a.z = clamp(a.z, 0, 1); a.y = clamp(a.y, 1.2 + a.z * 5.2, 15 - a.z * 5); a.yaw = clamp(a.yaw, -TURN, TURN); a.pit = clamp(a.pit, -.16, UP); for (let i = 0; i < 40; i++) { const e = spot(a.s, a.z), c = Math.cos(a.pit) * e.d; if (RING.local(e.x + Math.sin(e.a + a.yaw) * c, e.z + Math.cos(e.a + a.yaw) * c)[1] > 4.2 || Math.abs(a.yaw) < .02) break; a.yaw *= .965; } }
function place(a) { const e = spot(a.s, a.z), y = e.a + a.yaw + px * .035 * (1 - a.z * .6), p = a.pit + py * .02, c = Math.cos(p); cam.position.set(e.x + Math.sin(y) * c * e.d, Math.max(.75, a.y + Math.sin(p) * e.d), e.z + Math.cos(y) * c * e.d); cam.lookAt(e.x, a.y, e.z); cam.updateMatrixWorld(); U.uRC.value.w = RING.wrap(a.s); sight(); }
const VF = new T.Matrix4(), PLN = new Float32Array(20), inView = b => { for (let i = 0; i < 20; i += 4) { const a = PLN[i], c = PLN[i + 1], d = PLN[i + 2]; if (a * (a > 0 ? b.max.x : b.min.x) + c * (c > 0 ? b.max.y : b.min.y) + d * (d > 0 ? b.max.z : b.min.z) + PLN[i + 3] < 0) return false; } return true; }; let NEARBY = [];           // the walls that are in the picture: only those can be wiped
function sight() { cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); const m = VF.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements; [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1]].forEach(([a, k], i) => { for (let j = 0; j < 4; j++) PLN[i * 4 + j] = m[j * 4 + 3] + k * m[j * 4 + a]; }); NEARBY = LAY ? LAY.filter(g => inView(g.bx)) : []; }
function size() { W = innerWidth; Hh = innerHeight; R.setPixelRatio(ratio); R.setSize(W, Hh, false); cam.aspect = W / Hh; const f = VIEW * PI / 180; cam.fov = VIEW; if (cam.aspect < 1.3) cam.fov = 2 * Math.atan(Math.tan(f / 2) * Math.min(1.5, 1.3 / cam.aspect)) * 180 / PI; cam.updateProjectionMatrix(); U.uPx.value = ratio; }
addEventListener('resize', size); size();

// ---------------------------------------------------------------- what is under the cursor: march along the flat maps of the front
const FZ = D.front, [FW, FH] = H.front, o3 = new T.Vector3(), d3 = new T.Vector3(), v3 = new T.Vector3(), lo = new T.Vector3(), ld = new T.Vector3();
export function front(g, x, y) { const q = G[g], u = Math.floor(((x - q.lo[0]) * q.mr + q.r[0]) / 2), v = Math.floor(((y - q.lo[1]) * q.mr + q.r[1]) / 2); if (x < q.lo[0] || y < q.lo[1] || x >= q.hi[0] || y >= q.hi[1]) return null; const b = FZ[v * FW + u]; return b ? q.z[0] + (b - 1) / 254 * (q.z[1] - q.z[0]) : null; }
function ray(X, Y) { v3.set(X / W * 2 - 1, 1 - Y / Hh * 2, .5).unproject(cam); o3.copy(cam.position); d3.copy(v3).sub(o3).normalize(); }
LAY = H.groups.filter(g => g.r && g.count); for (const g of LAY) g.bx = new T.Box3(new T.Vector3(...g.box[0]), new T.Vector3(...g.box[1]));
function strike() {                                                       // first thing the ray meets
  let best = null, bt = 1e9;
  for (const g of NEARBY) {
    lo.copy(o3).applyMatrix4(g.inv); ld.copy(d3).transformDirection(g.inv); if (ld.z >= -.02) continue;
    let a = Math.max(0, (g.z[1] + .02 - lo.z) / ld.z), b = Math.min(bt, (g.z[0] - .02 - lo.z) / ld.z); for (const [k, i] of [['x', 0], ['y', 1]]) { const u = (g.lo[i] - lo[k]) / ld[k], v = (g.hi[i] - lo[k]) / ld[k]; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } if (a >= b) continue;
    const st = .05; let pz = null;
    for (let t = a; t <= b + st; t += st) { const x = lo.x + ld.x * t, y = lo.y + ld.y * t, z = lo.z + ld.z * t, f = front(g.i, x, y); if (f !== null && z <= f + .01) { if (f - z < .30 || pz) { if (t < bt) { bt = t; best = { g: g.i, x, y, z: f, t }; } break; } } pz = f !== null; }
  }
  return best;
}
let spin = 0; const RIM = [[0, 0]]; for (let i = 0; i < 5; i++) RIM.push([i * PI * .4, .45]); for (let i = 0; i < 9; i++) RIM.push([i * PI / 4.5, .84]);
export const wiped = [];                                                   // everything rubbed out since the painters last looked
let slid = [], last = null, spent = 0, shut = false;                                   // shut: you have wiped enough, wait until it is painted again
const rest = () => { if (spent && !(CITY.left?.() ?? 0) && !wiped.length && mode !== 'wipe') { spent = 0; shut = false; } };
const rub_ = (X, Y) => {                                                    // somebody walking or driving past, in front of the wall?
  const P = CITY.people; if (!P || !CITY.alive) return null; ray(X, Y); const h = strike(), pxm = 2 * Math.tan(cam.fov * PI / 360) / Hh; return P.dig([o3.x, o3.y, o3.z], [d3.x, d3.y, d3.z], h ? h.t + .2 : 95, t => clamp(ERASER * pxm * t, .05, 1.2)); };
function wipe(X, Y) {
  if (shut) return false;
  if (rub_(X, Y) !== null) { spent += ERASER * ERASER * .5; last = null; slid = []; if (spent > ENOUGH(now.z)) shut = true; return true; }
  const hits = new Map(), side = []; let c0 = null;
  spin += 2.4; RIM.forEach(([a, b], i) => { ray(X + Math.cos(a + spin) * b * ERASER, Y + Math.sin(a + spin) * b * ERASER); const h = strike(); if (!h) return; if (!i) c0 = h; h.nz = d3.x * G[h.g].m.elements[8] + d3.y * G[h.g].m.elements[9] + d3.z * G[h.g].m.elements[10]; if (h.nz > -.55) return side.push(h); const k = h.g + ':' + Math.round(h.z / .35); if (!hits.has(k)) hits.set(k, h); });
  ray(X, Y); const pxm = 2 * Math.tan(cam.fov * PI / 360) / Hh, next = new Map(); let got = 0;
  const note = (g, x0, y0, x1, y1, r, z, c) => { if (c > .0005) { got += c; wiped.push({ g, x0: Math.min(x0, x1) - r, x1: Math.max(x0, x1) + r, y0: Math.min(y0, y1) - r, y1: Math.max(y0, y1) + r, z }); } };
  for (const [k, h] of hits) {
    const g = G[h.g]; lo.copy(o3).applyMatrix4(g.inv); ld.copy(d3).transformDirection(g.inv); const t = (h.z - lo.z) / ld.z, x = lo.x + ld.x * t, y = lo.y + ld.y * t, r = clamp(ERASER * pxm * t,   .06, 1.6), p = last?.get(k); if (!(Math.abs(t - h.t) < 1.6)) { side.push(h); continue; } next.set(k, { x, y });
    note(h.g, p ? p.x : x, p ? p.y : y, x, y, r, h.z, rub(h.g, p ? p.x : x, p ? p.y : y, x, y, r, 0, .62, .93));
  }
  for (const h of side) { let r = clamp(ERASER * pxm * h.t, .06, 1.6) * .6, p = h, m = 1.7; for (const o of slid) { const e = Math.hypot(o.x - h.x, o.y - h.y); if (o.g === h.g && e < m && Math.abs(o.z - h.z) < .5) { m = e; p = o; } } if ((h.g & 31) === 10 && c0 && c0.g === h.g && Math.hypot(c0.x - h.x, c0.y - h.y) < 7 && Math.abs(c0.z - h.z) < .4) { p = c0; r *= 1.5; } note(h.g, p.x, p.y, h.x, h.y, r, h.z, rub(h.g, p.x, p.y, h.x, h.y, r, 0, .5, .93)); }
  slid = last ? side : []; last = next; if (c0) spent += got * clamp(Math.abs(c0.nz) * 1.1, .2, 1) / (pxm * c0.t) ** 2; if (spent > ENOUGH(now.z)) { shut = true; last = null; } return !!hits.size;
}

// ---------------------------------------------------------------- hands: wipe on the buildings, look around everywhere else
const ptr = new Map(); let mode = '', turnFrom = null, pinch = null;
const at = e => { mx = e.clientX; my = e.clientY; };
canvas.addEventListener('pointerdown', e => {
  at(e); try { canvas.setPointerCapture(e.pointerId); } catch {} ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()]; mode = 'pinch'; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; last = null; return; }
  if (ptr.size > 2) return; ray(mx, my); if (e.button === 0 && !e.shiftKey && ready && (strike() || rub_(mx, my) !== null)) { mode = 'wipe'; last = null; swept = null; sweep(mx, my); } else { mode = 'turn'; turnFrom = [mx, my, aim.yaw, aim.pit]; }
});
let swept = null; const sweep = (x, y) => { const p = swept || [x, y], d = Math.hypot(x - p[0], y - p[1]), n = Math.min(48, Math.max(1, Math.ceil(d / 9))); for (let i = 1; i <= n; i++) wipe(p[0] + (x - p[0]) * i / n, p[1] + (y - p[1]) * i / n); swept = [x, y]; };      // a quick stroke leaves no gaps
canvas.addEventListener('pointermove', e => {
  if (ptr.has(e.pointerId)) ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (mode === 'pinch' && ptr.size >= 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, m = mpp(); draw_in(pinch.d / d); aim.s -= (x - pinch.x) * m; aim.y += (y - pinch.y) * m; pinch = { d, x, y }; hold(aim); return; }
  at(e); if (mode === 'wipe') { for (const c of (e.getCoalescedEvents?.() || []).concat(e)) sweep(c.clientX, c.clientY); } else if (mode === 'turn') { aim.yaw = turnFrom[2] - (mx - turnFrom[0]) / W * 2.1; aim.pit = turnFrom[3] + (my - turnFrom[1]) / Hh * 1.1; hold(aim); }
});
const up = e => { ptr.delete(e.pointerId); if (mode === 'pinch' && ptr.size) return; mode = ''; last = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
const mpp = () => 2 * Math.tan(cam.fov * PI / 360) * far(aim) / Hh, LOGD = () => { const p = RING.at(aim.s, .8); return Math.log(Math.hypot(RING.CX - p[0], RING.CZ - p[1]) / CLOSEST); };                                                            // metres in a pixel, at the wall
const draw_in = f => { aim.z = clamp(aim.z + Math.log(f) / LOGD(), 0, 1); };
function zoom(f, X, Y) { const d0 = far(aim), m = 2 * Math.tan(cam.fov * PI / 360) * d0 / Hh; draw_in(f); const k = 1 - far(aim) / d0; aim.s += (X - W / 2) * m * k; aim.y -= (Y - Hh / 2) * m * k; hold(aim); }
let coarse = 0;
canvas.addEventListener('wheel', e => { e.preventDefault(); const u = e.deltaMode ? 30 : 1, dx = e.deltaX * u, dy = e.deltaY * u; if (e.ctrlKey || e.metaKey) return zoom(Math.exp(dy * .011), e.clientX, e.clientY);
  const wheel = e.deltaMode === 1 || (!dx && Math.abs(e.wheelDeltaY || 0) >= 120 && Math.abs(e.wheelDeltaY) % 120 === 0 && Math.abs(dy) >= 60); coarse = wheel ? Math.min(coarse + 1, 4) : Math.max(coarse - 1, 0);
  if (wheel && coarse > 0) return zoom(Math.exp(clamp(dy, -160, 160) * .0016), e.clientX, e.clientY); const m = mpp() * 1.0; aim.s += dx * m; aim.y -= dy * m; hold(aim); }, { passive: false });
addEventListener('gesturestart', e => e.preventDefault()); addEventListener('gesturechange', e => e.preventDefault());
const keys = new Set(); addEventListener('keydown', e => { if (/^(Arrow|[wasd+\-=]$)/.test(e.key) && !e.metaKey && !e.ctrlKey) { keys.add(e.key); e.key.startsWith('Arrow') && e.preventDefault(); } }); addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => keys.clear());
function walk(dt) { if (!keys.size) return; const s = dt * (2.2 + far(aim) * .42), k = (...n) => n.some(q => keys.has(q)); aim.s += (k('ArrowRight', 'd') - k('ArrowLeft', 'a')) * s; aim.y += (k('ArrowUp', 'w') - k('ArrowDown', 's')) * s; draw_in(Math.exp((k('-') - k('+', '=')) * dt * 1.4)); hold(aim); }

// ---------------------------------------------------------------- when you arrive the street slowly builds itself: the ground, then the houses brick by brick, then what hangs on them, then the people
const SLOW = 1.0, BUILT = 15;                                              // SLOW: 2 takes twice as long. BUILT: seconds until the last piece is there
for (const g of LAY) { const [x, y, w, h] = g.r; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) M[(j * MW + i) * 2] = 255; touch(x, y, x + w, y + h); }
const done = () => { for (const m of walls) m.material = townM; }; let grown = 0, held = 0; function grow(dt) { if (!grown && !CITY.alive && (held += dt) < 5) return false; grown += dt / SLOW; U.uIn.value = grown; if (grown < BUILT) return false; U.uIn.value = 99; return true; }   // it waits until everybody is there, so that nothing stutters

// ---------------------------------------------------------------- run
let again = false, ready = false, t0 = 0, tp = 0, clock = 0, slow = 0, fast = 0; const jobs = []; export const every = f => jobs.push(f);
function frame(dt) {
  clock += dt; U.uT.value = clock; if (!ready && grow(dt)) { ready = true; done(); }
  walk(dt); const k = 1 - Math.exp(-dt * 9), kp = 1 - Math.exp(-dt * 3); for (const q in now) now[q] = mix(now[q], aim[q], k); const f = mode === 'wipe' ? 0 : 1; if (f && !phone) { px = mix(px, (mx / W - .5) * 2, kp); py = mix(py, (my / Hh - .5) * 2, kp); } place(now);
  for (const j of jobs) j(dt, clock); rest(); dry(clock); send(); window.QUIET || (warm(), draw());
}
export const casts = new T.Scene(); casts.matrixAutoUpdate = false;
// everything is drawn once where nobody sees it, a few pieces per picture, so that nothing has to be fetched while you look round
const warmed = new Set(); let warmT = null; function warm() {
  const L = []; for (const S of [scene, casts]) for (const o of S.children) if (o.geometry && !warmed.has(o.geometry)) L.push([S, o]); if (!L.length) return; warmT ||= new T.WebGLRenderTarget(8, 8); const t0 = performance.now(); R.setRenderTarget(warmT); cam.layers.set(1);
  for (const [S, o] of L) { if (warmed.has(o.geometry)) continue; warmed.add(o.geometry); const v = o.visible, f = o.frustumCulled; o.visible = true; o.frustumCulled = false; o.layers.set(1); R.render(S, cam); o.layers.set(0); o.visible = v; o.frustumCulled = f; if (performance.now() - t0 > (ready ? 2 : 6)) break; } cam.layers.set(0); R.setRenderTarget(null);
}
function draw() { R.setRenderTarget(shT); R.clear(); casts.children.length && (ready || grown > 8 || grown < .05) && R.render(casts, shC); R.setRenderTarget(null); R.clear(); R.render(scene, cam); }
function loop(t) { requestAnimationFrame(loop); if (window.STILL) { tp = t; return; } const dt = Math.min(.05, (t - tp) / 1000 || .016); tp = t; if (again) { again = false; size(); } frame(dt); window.sound?.tick(dt);
  if (ready && !document.hidden) { if (dt > .0225) slow++; else if (dt < .0178) fast++; if (slow + fast > 90) { if (slow > 14 && ratio > 1.2) { ratio = Math.max(1.2, ratio - .2); again = true; try { sessionStorage.setItem('sharp', ratio); } catch {} } slow = fast = 0; } } }
window.CITY = { RING, NAV, H, spot, far, every, live, unzip, picture, parts, flat, get, rub, dryers, FZ, MW, MH, clamp, mix, ease, get mode() { return mode; }, get busy() { return !!mode; }, T, R, U, scene, cam, aim, now, place, frame, draw, M, G, H, D, rub, wipe, send, wipeEnd() { last = null; }, strike, ray, front, wiped, hold, casts, mat, GL, attr, add, touch, wetPatch, LAY, get shut() { return shut; }, get spent() { return spent; }, get clock() { return clock; }, set clock(v) { clock = v; }, get ready() { return ready; }, get grown() { return ready ? 99 : grown; }, finish() { grown = 99; U.uIn.value = 99; ready = true; done(); send(); } };
place(now); requestAnimationFrame(t => { tp = t; loop(t); });
import('./people.js?v=22').then(m => m.start(window.CITY)).catch(e => console.error(e));
