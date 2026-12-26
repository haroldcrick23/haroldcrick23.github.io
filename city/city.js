// cityscape: a street of mixed-up buildings that goes round in a circle, and you stand in the middle. Wipe a bit away with your cursor and painters put it back.
// ---- numbers to play with
const ERASER = 18;            // how wide a wipe is, from its middle to its edge, in pixels
const ENOUGH = z => 15000 + 30000 * z;         // how much you can wipe before the painters have to catch up, in square pixels
const VIEW = 37;              // how wide the lens is, in degrees
const CLOSEST = 4.5;          // how near you can go, in metres. The farthest is the middle of the circle
const TURN = 0.95, UP = 0.42;         // how far you can walk round to the side, and look down from above
import * as T from './three.js';
import { GL } from './shaders.js?v=25';
import * as RING from './ring.js?v=25';
import * as NAV from './nav.js?v=25';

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
const [raw, light, wear, art, art2] = await Promise.all([unzip('city.bin?v=25'), picture('light.webp?v=25', false), picture('wear.webp?v=25', false), picture('pictures.webp?v=3', false), picture('pictures2.webp?v=25', false),
  ...Array.from({ length: TILES + PROPS }, (_, i) => picture((SMALL ? 'small/' : 'tex/') + two(i) + '.webp?v=3').then(p => tiles.put(i, p))), ...Array.from({ length: TILES }, (_, i) => picture('tex/h' + two(i) + '.webp?v=3').then(p => bumps.put(i, p)))]);
tiles.done(); bumps.done();
const [H, D] = parts(raw), [MW, MH] = H.mask, G = {}; H.groups.forEach(g => { G[g.i] = g; g.m = new T.Matrix4().fromArray(g.M); g.inv = g.m.clone().invert(); });
RING.lay(H.ring); RING.streets(); NAV.map(D.walk, H.walk);
const airy = q => q.name === 'garden' || q.i === 200 || (q.i & 31) === 9 && q.i !== 9 || q.i === 12 || q.name.endsWith('end+');      // one sees through these: trees, scaffold, chairs and tables
const NG = 256, gU = Array.from({ length: NG }, () => new T.Vector4()), gV = Array.from({ length: NG }, () => new T.Vector4()), gW = Array.from({ length: NG }, () => new T.Vector4()), gT = new Float32Array(NG * 4 * 4);
for (const g of Object.values(G)) { const o = H.org[g.i >> 5]; if (g.r) { const e = g.inv.elements; gU[g.i].set(e[0], e[4], e[8], e[12] - g.lo[0]).multiplyScalar(g.mr / MW); gU[g.i].w += g.r[0] / MW; gV[g.i].set(e[1], e[5], e[9], e[13] - g.lo[1]).multiplyScalar(g.mr / MH); gV[g.i].w += g.r[1] / MH; } gU[g.i].toArray(gT, g.i * 4); gV[g.i].toArray(gT, (NG + g.i) * 4); gT.set(o, (2 * NG + g.i) * 4); gT[(2 * NG + g.i) * 4 + 3] = airy(g) || g.i & 16 ? 1 : 0; if (g.r) { const e = g.inv.elements, d = g.z[1] - g.z[0]; gT.set([e[2] / d, e[6] / d, e[10] / d, (e[14] - g.z[0]) / d], (3 * NG + g.i) * 4); gW[g.i].fromArray(gT, (3 * NG + g.i) * 4); } }
const table = (d, w, h) => { const t = new T.DataTexture(d, w, h, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; }, gTex = table(gT, NG, 4), ringTex = table(new Float32Array(H.ring.t), H.ring.n, 1);

// a little picture of noise: r fine, g soft, b streaks
const NS = 256, nz = new Uint8Array(NS * NS * 4); { let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, lat = q => { const g = Array.from({ length: q * q }, rnd); return (x, y) => { const a = x * q, b = y * q, i = Math.floor(a), j = Math.floor(b), u = ease(a - i), v = ease(b - j), f = (p, r) => g[(r % q) * q + p % q]; return mix(mix(f(i, j), f(i + 1, j), u), mix(f(i, j + 1), f(i + 1, j + 1), u), v); }; }; const a = lat(64), b = lat(128), c = lat(8), d = lat(16), e = lat(32), w = Array.from({ length: 9 }, (_, i) => lat(i % 3 ? 128 : 64)), F = [8, 16, 32, 64, 128].map(lat); for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { const X = x / NS, Y = y / NS, o = (y * NS + x) * 4; nz[o] = 255 * (a(X, Y) * .5 + b(X, Y) * .35 + rnd() * .15); nz[o + 1] = 255 * (c(X, Y) * .55 + d(X, Y) * .3 + e(X, Y) * .15); nz[o + 2] = 255 * (w[0]((X * .06 + .1) % 1, Y) * .5 + w[1]((X * .11 + .4) % 1, Y) * .5); nz[o + 3] = 255 * (F[0](X, Y) * .40 + F[1](X, Y) * .26 + F[2](X, Y) * .17 + F[3](X, Y) * .11 + F[4](X, Y) * .06); } }
const noise = new T.DataTexture(nz, NS, NS, T.RGBAFormat); noise.wrapS = noise.wrapT = T.RepeatWrapping; noise.magFilter = T.LinearFilter; noise.minFilter = T.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true;

// ---------------------------------------------------------------- what is painted and what is wiped: r paint, g wet
const M = new Uint8Array(MW * MH * 2), maskT = gl.createTexture(); R.state.bindTexture(gl.TEXTURE_2D, maskT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG8, MW, MH); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MW, MH, gl.RG, gl.UNSIGNED_BYTE, M); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
const mask = own(maskT, new T.Texture()), dirty = [];
// behind what stands in front: the back of a loggia, the side of a chimney, the roof behind it. A block of little cells for every wall, 32 deep, up to a metre in front of it
const [BW, BH] = H.front, VW = Math.ceil(MW / 4), VH = Math.ceil(MH / 4), VK = 32, V3 = new Uint8Array(VW * VH * VK).fill(255), low = new Uint8Array(VW * VH).fill(255), FMIN = D.front;
const FD = D.front.slice(); for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = y * BW + x; if (!FMIN[i]) { let m = 0; for (let b = y ? -1 : 0; b <= (y < BH - 1 ? 1 : 0); b++) for (let a = x ? -1 : 0; a <= (x < BW - 1 ? 1 : 0); a++) { const v = FMIN[i + b * BW + a]; if (v > m) m = v; } FD[i] = m; } }      // the edges of things reach half a pixel further than the picture of their depth
const small = (d, f1, f2, lin) => { const x = gl.createTexture(); R.state.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texStorage2D(gl.TEXTURE_2D, 1, f1, BW, BH); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BW, BH, f2, gl.UNSIGNED_BYTE, d); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, lin ? gl.LINEAR : gl.NEAREST); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); return x; };
const backT = gl.createTexture(); R.state.bindTexture(gl.TEXTURE_3D, backT); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8, VW, VH, VK); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, VW, VH, VK, gl.RED, gl.UNSIGNED_BYTE, V3); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, q, gl.CLAMP_TO_EDGE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
const back = own(backT, new T.Texture()), frontT = own(small(FMIN, gl.R8, gl.RED, false), new T.Texture()); let dirt2 = null;
const touch2 = (x0, y0, x1, y1) => { x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(VW, Math.ceil(x1)); y1 = Math.min(VH, Math.ceil(y1)); if (x1 > x0 && y1 > y0) (dirt2 ||= []).push([x0, y0, x1, y1]); };
const DEEP = .35, layer = (q, x, y, z) => { const i = clamp(Math.floor(((y - q.lo[1]) * q.mr + q.r[1]) / 2), 0, BH - 1) * BW + clamp(Math.floor(((x - q.lo[0]) * q.mr + q.r[0]) / 2), 0, BW - 1), d = q.z[1] - q.z[0], c = FMIN[i]; return c && Math.abs(z - q.z[0] - (c - 1) / 254 * d) < DEEP ? 0 : 1 + clamp((z - q.z[0]) / (d + 1), 0, .999) * VK; };       // 0: the front. From 1: which cell behind it
const touch = (x0, y0, x1, y1) => { x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(MW, Math.ceil(x1)); y1 = Math.min(MH, Math.ceil(y1)); if (x1 > x0 && y1 > y0) dirty.push([x0, y0, x1, y1]); };
function send() {
  if (dirt2) { const L = []; for (const d of dirt2) { const h = L.find(q => q[0] < d[2] + 9 && d[0] < q[2] + 9 && q[1] < d[3] + 9 && d[1] < q[3] + 9); h ? (h[0] = Math.min(h[0], d[0]), h[1] = Math.min(h[1], d[1]), h[2] = Math.max(h[2], d[2]), h[3] = Math.max(h[3], d[3])) : L.push(d); } dirt2 = null; R.state.bindTexture(gl.TEXTURE_3D, backT); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, VW); gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, VH); for (const [a, b, c, d] of L) { gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, a); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, b); gl.texSubImage3D(gl.TEXTURE_3D, 0, a, b, 0, c - a, d - b, VK, gl.RED, gl.UNSIGNED_BYTE, V3); } gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }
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
  if (put && q.hurt) ch += fill2(q, a, b, c, d, (x, y) => { const px = x - X0, py = y - Y0, t = clamp((px * dx + py * dy) / L, 0, 1), e = Math.hypot(px - dx * t, py - dy * t); return Math.min(1, (k - e) * wd) * 255; });
  if (ch) touch(a, b, c, d); return ch / 255 / s / s;
}
// paint also runs round the corners: whatever is behind this bit of wall gets its share. f(x, y): how much, at least
function fill2(q, a, b, c, d, f) { let ch = 0; const u0 = a >> 2, v0 = b >> 2, u1 = Math.min(VW, (c + 3) >> 2), v1 = Math.min(VH, (d + 3) >> 2); for (let v = v0; v < v1; v++) for (let u = u0; u < u1; u++) { const i = v * VW + u; if (low[i] === 255) continue; const w = Math.floor(f(u * 4 + 2, v * 4 + 2)); if (w <= low[i]) continue; low[i] = w; for (let k = 0, e = i; k < VK; k++, e += VW * VH) if (V3[e] < w) { ch += w - V3[e]; V3[e] = w; } } if (ch) touch2(u0, v0, u1, v1); return ch; }
const dryers = [];                                                       // patches that are drying
export const wetPatch = (g, x0, y0, x1, y1) => { const q = G[g], f = (v, a, o) => (v - q.lo[a]) * q.mr + q.r[a]; dryers.push([Math.floor(f(x0, 0)), Math.floor(f(y0, 1)), Math.ceil(f(x1, 0)), Math.ceil(f(y1, 1)), 0]); };
let dryAt = 0;
function dry(t) { if (t - dryAt < .12) return; dryAt = t; for (let n = dryers.length - 1; n >= 0; n--) { const d = dryers[n]; let left = 0; const a = Math.max(0, d[0]), b = Math.max(0, d[1]), c = Math.min(MW, d[2]), e = Math.min(MH, d[3]); for (let y = b; y < e; y++) for (let x = a; x < c; x++) { const i = (y * MW + x) * 2 + 1; if (M[i]) { M[i] = Math.max(0, M[i] - 3); left += M[i]; } } touch(a, b, c, e); if (!left) dryers.splice(n, 1); } }

// ---------------------------------------------------------------- materials
const S = 2048, shT = new T.WebGLRenderTarget(S, S, { depthBuffer: true }); shT.depthTexture = new T.DepthTexture(S, S, T.UnsignedIntType); shT.depthTexture.compareFunction = T.LessEqualCompare; shT.depthTexture.minFilter = shT.depthTexture.magFilter = T.LinearFilter;
const sun = new T.Vector3().fromArray(H.sun), shC = new T.OrthographicCamera(-25, 25, 15, -15, 1, 90), shM = new T.Matrix4(); shC.position.set(0, 5, 3).addScaledVector(sun, 40); shC.up.set(0, 1, 0); shC.lookAt(0, 5, 3); shC.updateMatrixWorld(); shC.updateProjectionMatrix(); shM.multiplyMatrices(shC.projectionMatrix, shC.matrixWorldInverse);
let LAY = null; export const U = { uT: { value: 0 }, uIn: { value: 99 }, uEye: { value: cam.position }, uSun: { value: sun }, uMask: { value: mask }, uBack: { value: back }, uFront: { value: frontT }, uFS: { value: new T.Vector2(BW, BH) }, uNoise: { value: noise }, uMS: { value: new T.Vector2(MW / 32, MH / 32) }, gU: { value: gU }, gV: { value: gV }, gW: { value: gW }, uG: { value: gTex }, uRing: { value: ringTex }, uRC: { value: new T.Vector4(RING.CX, RING.CZ, 0, 0) }, uRL: { value: RING.L }, uTile: { value: tiles.tex }, uBump: { value: bumps.tex }, uLight: { value: flat(light, { mip: false }) }, uWear: { value: flat(wear, { mip: false }) }, uArt: { value: flat(art, { aniso: 6 }) }, uShade: { value: shT.depthTexture }, uShM: { value: shM }, uBall: { value: new T.Vector3(...(H.marks.find(m => m.n === 'party')?.x.ball || [0, 0, 0])) }, uPx: { value: 1 } };
const mat = (v, f, o = {}, u = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: Object.assign({}, U, u), ...o });
const scene = new T.Scene(), over = new T.Scene(); for (const s of [scene, over]) s.matrixAutoUpdate = false;
const attr = (a, n, norm) => new T.BufferAttribute(a, n, norm), add = (o, s = scene) => { o.matrixAutoUpdate = false; s.add(o); return o; };
const town = { tp: attr(D.tp, 4), tn: attr(D.tn, 4), tu: attr(D.tu, 2), ta: attr(D.ta, 4), tc: attr(D.tc, 4, true), tl: attr(D.tl, 4, true), tw: attr(new Uint16Array(D.tl.buffer, D.tl.byteOffset, D.tl.length / 2), 2, true) }, idx = attr(D.idx, 1), townM = mat(GL.townV, GL.townF), walls = [];
for (const g of H.groups) if (g.count) { const q = new T.BufferGeometry(); for (const k in town) q.setAttribute(k, town[k]); q.setIndex(idx); q.setDrawRange(g.first, g.count); q.boundingBox = new T.Box3(new T.Vector3(...g.box[0]), new T.Vector3(...g.box[1])); q.boundingSphere = q.boundingBox.getBoundingSphere(new T.Sphere()); walls.push(add(new T.Mesh(q, townM))); }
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
export const wiped = [];                                                   // everything rubbed out since the painters last looked
let last = null, spent = 0, shut = false;                                   // shut: you have wiped enough, wait until it is painted again
let peak = 0, beat = 0; const rest = () => { if (!spent || mode === 'wipe' || wiped.length || ++beat % 15) return; const n = CITY.left?.() ?? 0; if (n > peak) peak = n; if (!n) { spent = peak = 0; shut = false; } else if (n < peak * .3) { spent *= n / peak; peak = n; shut = false; } };      // most of it is painted again: go on
const rub_ = (X, Y) => {                                                    // somebody walking or driving past, in front of the wall?
  const P = CITY.people; if (!P || !CITY.alive) return null; ray(X, Y); const h = seen(X, Y), pxm = 2 * Math.tan(cam.fov * PI / 360) / Hh; return P.dig([o3.x, o3.y, o3.z], [d3.x, d3.y, d3.z], h ? h.w / Math.max(.2, d3.dot(EYE.f)) + .2 : 95, t => clamp(ERASER * pxm * t, .05, 1.2)); };
// the wipe is exactly the round spot under the cursor, whatever it lies on: a wall, a roof, a chimney seen from the side, the road far down a street.
// a small net of rays tells what is seen there, then every speck of paint that belongs to it is looked at on its own
const ink = (q, h) => { const x = clamp(Math.floor((h.x - q.lo[0]) * q.mr + q.r[0]), q.r[0], q.r[0] + q.r[2] - 1), y = clamp(Math.floor((h.y - q.lo[1]) * q.mr + q.r[1]), q.r[1], q.r[1] + q.r[3] - 1), l = h.side ? layer(q, h.x, h.y, h.zr) : 0; return l ? V3[Math.floor(l - 1) * VW * VH + (y >> 2) * VW + (x >> 2)] : M[(y * MW + x) * 2]; };
const LO = new T.Vector3(), LD = new T.Vector3(), VP = new T.Matrix4(), WP = new T.Matrix4();
// what is where: the street is drawn twice more, in numbers instead of colours (which wall, how far away): once as it is, once without the thin things in front.
// Only when you start to wipe, or when the view has moved since
const LOOK = { at: null, w: 0, h: 0, a: null, b: null, rt: null, m: new Map() }, KIND = { town: ['flat in vec4 vA;', 'vA.w'], deco: ['flat in float vG; in vec2 vU; in vec4 vC; uniform sampler2D uArt;', 'vG'], pane: ['flat in float vG;', 'vG'], cloth: ['flat in float vG;', 'vG'] }, thinU = { value: 0 };
function look() {
  VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const w = Math.ceil(W / 2), h = Math.ceil(Hh / 2), e = VP.elements; if (LOOK.at && LOOK.w === w && LOOK.h === h && LOOK.at.every((v, i) => Math.abs(v - e[i]) < (i > 11 ? 4e-3 : 2e-4))) return LOOK;
  if (LOOK.w !== w || LOOK.h !== h) { LOOK.rt?.dispose(); LOOK.rt = new T.WebGLRenderTarget(w, h, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }); LOOK.a = new Uint8Array(w * h * 4); LOOK.b = new Uint8Array(w * h * 4); LOOK.w = w; LOOK.h = h; }
  LOOK.at = [...e]; const was = [], col = new T.Color(); R.getClearColor(col); const al = R.getClearAlpha();
  for (const o of scene.children) { const V = o.material?.vertexShader, k = V === GL.townV ? 'town' : V === GL.decoV ? 'deco' : V === GL.paneV ? 'pane' : V === GL.clothV ? 'cloth' : ''; if (!k || !o.visible) continue; let m = LOOK.m.get(o.material); if (!m) LOOK.m.set(o.material, m = mat(V, `precision highp float; precision highp sampler2D; uniform sampler2D uG; uniform float uThin; ${KIND[k][0]} out vec4 o; void main(){ float g=${KIND[k][1]}; ${k === 'deco' ? 'if(texture(uArt,vU).a*vC.a<.3) discard;' : ''} if(uThin>.5&&texelFetch(uG,ivec2(int(g+.5),2),0).w>.5) discard; vec3 e=fract(1./gl_FragCoord.w/160.*vec3(1.,255.,65025.)); e.xy-=e.yz/255.; o=vec4(e,(g+.25)/255.); }`, { side: o.material.side, polygonOffset: o.material.polygonOffset, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }, { ...o.material.uniforms, uThin: thinU })); was.push([o, o.material]); o.material = m; o.layers.set(2); }
  R.setClearColor(0xffffff, 1); cam.layers.set(2); const old = scene.matrixWorldAutoUpdate; R.setRenderTarget(LOOK.rt); for (const [f, d] of [[0, LOOK.a], [1, LOOK.b]]) { thinU.value = f; R.clear(); R.render(scene, cam); R.readRenderTargetPixels(LOOK.rt, 0, 0, w, h, d); }
  R.setRenderTarget(null); cam.layers.set(0); R.setClearColor(col, al); for (const [o, m] of was) { o.material = m; o.layers.set(0); } return LOOK;
}
const EYE = { r: new T.Vector3(), u: new T.Vector3(), f: new T.Vector3() }, spotAt = (d, i, j, o) => {      // one point of that picture: which wall, where on it
  if (i < 0 || j < 0 || i >= LOOK.w || j >= LOOK.h) return null; const k = (j * LOOK.w + i) * 4, g = d[k + 3]; if (g === 255 || !G[g]?.r) return null;
  const w = (d[k] + d[k + 1] / 255 + d[k + 2] / 65025) / 255 * 160, ty = Math.tan(cam.fov * PI / 360), a = ((i + .5) / LOOK.w * 2 - 1) * ty * cam.aspect, b = ((j + .5) / LOOK.h * 2 - 1) * ty; LO.copy(cam.position).addScaledVector(EYE.r, a * w).addScaledVector(EYE.u, b * w).addScaledVector(EYE.f, w).applyMatrix4(G[g].inv);
  const f = front(g, LO.x, LO.y); return { g, x: LO.x, y: LO.y, zr: LO.z, w, t: w, side: f === null || LO.z < f - .06 }; };
const seen = (X, Y) => { const L = look(); cam.matrixWorld.extractBasis(EYE.r, EYE.u, EYE.f); EYE.f.negate(); return spotAt(L.a, Math.floor(X / W * L.w), Math.floor((1 - Y / Hh) * L.h)); };
const CELL = 2;
function wipe(X, Y) {
  if (shut) return false;
  if (rub_(X, Y) !== null) { spent += ERASER * ERASER * .5; last = null; if (spent > ENOUGH(now.z)) shut = true; return true; }
  const L = look(), by = new Map(), pxm = 2 * Math.tan(cam.fov * PI / 360) / Hh, R2 = ERASER * ERASER, sx = L.w / W, sy = L.h / Hh, ci = X * sx, cj = (Hh - Y) * sy; let any_ = false; cam.matrixWorld.extractBasis(EYE.r, EYE.u, EYE.f); EYE.f.negate();
  const put = (h, i, j, r2) => { h.in = r2 < R2; h.i = i; h.j = j; let b = by.get(h.g); if (!b) by.set(h.g, b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, mx: .06, my: .06, h: [], at: new Map() }); b.x0 = Math.min(b.x0, h.x); b.x1 = Math.max(b.x1, h.x); b.y0 = Math.min(b.y0, h.y); b.y1 = Math.max(b.y1, h.y); for (const o of [b.at.get(i - 1 + j * 1e4), b.at.get(i + (j - 1) * 1e4)]) if (o && Math.abs(o.w - h.w) < 3) { b.mx = Math.max(b.mx, Math.abs(o.x - h.x)); b.my = Math.max(b.my, Math.abs(o.y - h.y)); } b.at.set(i + j * 1e4, h); b.h.push(h); };
  const spots = []; let out = 0, all = 0; for (let j = Math.floor(cj - (ERASER + 3) * sy); j <= cj + (ERASER + 3) * sy; j++) for (let i = Math.floor(ci - (ERASER + 3) * sx); i <= ci + (ERASER + 3) * sx; i++) { const r2 = ((i + .5 - ci) / sx) ** 2 + ((j + .5 - cj) / sy) ** 2; if (r2 > (ERASER + 3) ** 2) continue; const h = spotAt(L.a, i, j); spots.push([i, j, r2, h]); if (r2 < R2) { all++; if (h && h.g & 16 && !airy(G[h.g])) out++; } if (h) put(h, i, j, r2); }
  // past thin things, and past the edge of what sticks out, the wall behind goes as well. Not behind an awning that fills the whole spot
  const mixed = out < all * .85; for (const [i, j, r2, h] of spots) if (h && (airy(G[h.g]) || h.g & 16 && mixed)) { const q = spotAt(L.b, i, j); if (q) put(q, i, j, r2); }
  const hidden = (u, v, W_) => { const i = Math.floor((X + u) * sx), j = Math.floor((Hh - Y - v) * sy); let hi_ = 0; for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) { if (a < 0 || b < 0 || a >= L.w || b >= L.h) continue; const k = (b * L.w + a) * 4; if (L.b[k + 3] === 255) return false; const w = (L.b[k] + L.b[k + 1] / 255) / 255 * 160; if (w > hi_) hi_ = w; } return W_ > hi_ + .35; };
  ray(X, Y); let leafy = false, green = false; const wires = new Set(); for (const g of by.keys()) { leafy ||= airy(G[g]); green ||= G[g].name === 'garden'; if (G[g].name.endsWith('end') && G[g + 16]?.r) { wires.add(g + 16); leafy = true; } }
  if (leafy) for (const q of LAY) if (green && q.name === 'garden' || wires.has(q.i)) {                  // all that stands in the park under the cursor, one row behind the other
    let b = by.get(q.i); if (!b) by.set(q.i, b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, mx: .06, my: .06, h: [] }); LO.copy(o3).applyMatrix4(q.inv);
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ray(X + a * ERASER, Y + c * ERASER); LD.copy(d3).transformDirection(q.inv); if (LD.z > -.05) continue; for (const z of q.z) { const k = (z - LO.z) / LD.z; if (k <= 0 || k > 90) continue; const x = clamp(LO.x + LD.x * k, q.lo[0], q.hi[0]), y = clamp(LO.y + LD.y * k, q.lo[1], q.hi[1]); b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); } } ray(X, Y); }
  for (const [g, b] of by) {
    const q = G[g], thick = q.name === 'garden' || wires.has(g), s = q.mr, [ox, oy, w, hh] = q.r, e = WP.multiplyMatrices(VP, q.m).elements, ax = Math.min(3, b.mx * 1.5), ay = Math.min(3, b.my * 1.5); let n = 0, X0 = 1e9, X1 = -1, Y0 = 1e9, Y1 = -1; const seen_ = b.h.some(h => h.in && ink(q, h) > 127); if (b.h.some(h => h.in)) any_ = true;
    const mark = (x, y, f) => { const i = (y * MW + x) * 2, o = M[i]; if (!o) return; const v = o * (1 - f); if (v > o - 1) return; M[i] = v < 6 ? 0 : v; M[i + 1] = Math.min(M[i + 1], 255 * (1 - f)); n += o - v; if (x < X0) X0 = x; if (x > X1) X1 = x; if (y < Y0) Y0 = y; if (y > Y1) Y1 = y; };
    const a0 = Math.max(ox, Math.floor((b.x0 - ax - q.lo[0]) * s + ox)), a1 = Math.min(ox + w - 1, Math.ceil((b.x1 + ax - q.lo[0]) * s + ox)), c0 = Math.max(oy, Math.floor((b.y0 - ay - q.lo[1]) * s + oy)), c1 = Math.min(oy + hh - 1, Math.ceil((b.y1 + ay - q.lo[1]) * s + oy)), zk = (q.z[1] - q.z[0]) / 254;
    for (let y = c0; y <= c1; y++) { const ly = (y + .5 - oy) / s + q.lo[1], row = (y >> 1) * FW; for (let x = a0; x <= a1; x++) {
      const d = FD[row + (x >> 1)]; if (!d) continue; const lx = (x + .5 - ox) / s + q.lo[0], lz = q.z[0] + (d - 1) * zk, W_ = e[3] * lx + e[7] * ly + e[11] * lz + e[15]; if (W_ <= .2) continue; const u = ((e[0] * lx + e[4] * ly + e[8] * lz + e[12]) / W_ * .5 + .5) * W - X, v = (.5 - (e[1] * lx + e[5] * ly + e[9] * lz + e[13]) / W_ * .5) * Hh - Y, r2 = u * u + v * v; if (r2 >= R2) continue;
      if (hidden(u, v, W_)) continue;
      mark(x, y, clamp((ERASER * (.955 + (grain(x * 3, y * 3) - 128) * .0005) - Math.sqrt(r2)) * .8, 0, 1)); } }
    // and what lies behind the front, cell by cell
    { const P2 = VW * VH, D_ = (q.z[1] - q.z[0] + 1) / VK, u0 = Math.max(ox >> 2, (a0 >> 2) - 1), u1 = Math.min((ox + w - 1) >> 2, (a1 >> 2) + 1), v0 = Math.max(oy >> 2, (c0 >> 2) - 1), v1 = Math.min((oy + hh - 1) >> 2, (c1 >> 2) + 1); let hx0 = 1e9, hx1 = -1, hy0 = 1e9, hy1 = -1;
      const zs = thick ? null : b.h.reduce((a, h) => [Math.min(a[0], h.zr), Math.max(a[1], h.zr)], [1e9, -1e9]), k0 = thick ? 0 : clamp(Math.floor((zs[0] - q.z[0]) / D_ - 1.5), 0, VK - 1), k1 = VK - 1;
      for (let y = v0; y <= v1; y++) for (let x = u0; x <= u1; x++) { const lx = (x * 4 + 2 - ox) / s + q.lo[0], ly = (y * 4 + 2 - oy) / s + q.lo[1]; for (let k = k0; k <= k1; k++) { const o = k * P2 + y * VW + x; if (!V3[o]) continue; const lz = q.z[0] + (k + .5) * D_, W_ = e[3] * lx + e[7] * ly + e[11] * lz + e[15]; if (W_ <= .2) continue; const u = ((e[0] * lx + e[4] * ly + e[8] * lz + e[12]) / W_ * .5 + .5) * W - X, v = (.5 - (e[1] * lx + e[5] * ly + e[9] * lz + e[13]) / W_ * .5) * Hh - Y, r = Math.sqrt(u * u + v * v), px1 = 2 / s / pxm / W_, f = clamp((ERASER - r) / (px1 * 2) + .5, 0, 1); if (f <= 0) continue;
        if (hidden(u, v, W_ - D_ * .6)) continue;
        const to = 255 * (1 - f); if (to >= V3[o]) continue; n += V3[o] - to; V3[o] = to; if (low[y * VW + x] > to) low[y * VW + x] = to; if (x < hx0) hx0 = x; if (x > hx1) hx1 = x; if (y < hy0) hy0 = y; if (y > hy1) hy1 = y; } }
      if (hx1 >= 0) { q.hurt = true; touch2(hx0, hy0, hx1 + 1, hy1 + 1); X0 = Math.min(X0, Math.max(ox, hx0 * 4)); X1 = Math.max(X1, Math.min(ox + w - 1, hx1 * 4 + 3)); Y0 = Math.min(Y0, Math.max(oy, hy0 * 4)); Y1 = Math.max(Y1, Math.min(oy + hh - 1, hy1 * 4 + 3)); } }
    // what stands edge-on to the picture of this wall: the side of a chimney, a reveal, a pipe
    for (const h of b.h) if (h.in && h.side) { if (layer(q, h.x, h.y, h.zr)) continue; const r = Math.max(1.3, CELL * .62 * pxm * h.t * s), cx = (h.x - q.lo[0]) * s + ox, cy = (h.y - q.lo[1]) * s + oy; for (let y = Math.max(oy, Math.floor(cy - r)); y <= Math.min(oy + hh - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(ox, Math.floor(cx - r)); x <= Math.min(ox + w - 1, Math.ceil(cx + r)); x++) if (Math.hypot(x + .5 - cx, y + .5 - cy) <= r) mark(x, y, 1); }
    if (n) { touch(X0, Y0, X1 + 1, Y1 + 1); wiped.push({ g, x0: (X0 - ox) / s + q.lo[0], x1: (X1 + 1 - ox) / s + q.lo[0], y0: (Y0 - oy) / s + q.lo[1], y1: (Y1 + 1 - oy) / s + q.lo[1] }); if (seen_) { let c = 0; for (const h of b.h) if (h.in) c++; spent += Math.min(c / sx / sy, n / 255 / s / s / (pxm * (b.h[0]?.t || 20)) ** 2); } }
  }
  if (spent > ENOUGH(now.z)) shut = true; return any_;
}

// ---------------------------------------------------------------- hands: wipe on the buildings, look around everywhere else
const ptr = new Map(); let mode = '', turnFrom = null, pinch = null;
const at = e => { mx = e.clientX; my = e.clientY; };
canvas.addEventListener('pointerdown', e => {
  at(e); try { canvas.setPointerCapture(e.pointerId); } catch {} ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()]; mode = 'pinch'; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; last = null; return; }
  if (ptr.size > 2) return; ray(mx, my); if (e.button === 0 && !e.shiftKey && ready && (seen(mx, my) || rub_(mx, my) !== null)) { mode = 'wipe'; last = null; swept = null; sweep(mx, my); } else { mode = 'turn'; turnFrom = [mx, my, aim.yaw, aim.pit]; }
});
let swept = null; const sweep = (x, y) => { const p = swept || [x, y], d = Math.hypot(x - p[0], y - p[1]), n = Math.min(48, Math.max(1, Math.ceil(d / 8))); for (let i = 1; i <= n; i++) wipe(p[0] + (x - p[0]) * i / n, p[1] + (y - p[1]) * i / n); swept = [x, y]; };      // a quick stroke leaves no gaps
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

// ---------------------------------------------------------------- when you arrive: white until everything is there, then the whole street at once
for (const g of LAY) { const [x, y, w, h] = g.r; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) M[(j * MW + i) * 2] = 255; touch(x, y, x + w, y + h); }
const done = () => { canvas.style.opacity = 1; }; let grown = 0, held = 0, calm = 0; function grow(dt) { held += dt; if (held < 15 && !(CITY.alive && !cold())) return false; return ++calm > 12; }      // everybody is there, everything has been drawn once, and nothing stutters any more

// ---------------------------------------------------------------- run
let again = false, ready = false, t0 = 0, tp = 0, clock = 0, slow = 0, fast = 0; const jobs = []; export const every = f => jobs.push(f);
function frame(dt) {
  clock += dt; U.uT.value = clock; if (!ready && grow(dt)) { ready = true; done(); }
  walk(dt); const k = 1 - Math.exp(-dt * 9), kp = 1 - Math.exp(-dt * 3); for (const q in now) now[q] = mix(now[q], aim[q], k); const f = mode === 'wipe' ? 0 : 1; if (f && !phone) { px = mix(px, (mx / W - .5) * 2, kp); py = mix(py, (my / Hh - .5) * 2, kp); } place(now);
  for (const j of jobs) j(dt, clock); rest(); dry(clock); send(); window.QUIET || (warm(), draw());
}
export const casts = new T.Scene(); casts.matrixAutoUpdate = false;
// everything is drawn once where nobody sees it, a few pieces per picture, so that nothing has to be fetched while you look round
const warmed = new Set(); let warmT = null; const cold = () => { for (const S of [scene, casts]) for (const o of S.children) if (o.geometry && !warmed.has(o.geometry)) return true; return false; };
function warm() {
  const L = []; for (const S of [scene, casts]) for (const o of S.children) if (o.geometry && !warmed.has(o.geometry)) L.push([S, o]); if (!L.length) return; warmT ||= new T.WebGLRenderTarget(8, 8); const t0 = performance.now(); R.setRenderTarget(warmT); cam.layers.set(1);
  for (const [S, o] of L) { if (warmed.has(o.geometry)) continue; warmed.add(o.geometry); const v = o.visible, f = o.frustumCulled; o.visible = true; o.frustumCulled = false; o.layers.set(1); R.render(S, cam); o.layers.set(0); o.visible = v; o.frustumCulled = f; if (performance.now() - t0 > (ready ? 2 : 24)) break; } cam.layers.set(0); R.setRenderTarget(null);
}
function draw() { R.setRenderTarget(shT); R.clear(); casts.children.length && R.render(casts, shC); R.setRenderTarget(null); R.clear(); R.render(scene, cam); }
function loop(t) { requestAnimationFrame(loop); if (window.STILL) { tp = t; return; } const dt = Math.min(.05, (t - tp) / 1000 || .016); tp = t; if (again) { again = false; size(); } frame(dt); window.sound?.tick(dt);
  if (ready && !document.hidden) { if (dt > .0225) slow++; else if (dt < .0178) fast++; if (slow + fast > 90) { if (slow > 14 && ratio > 1.2) { ratio = Math.max(1.2, ratio - .2); again = true; try { sessionStorage.setItem('sharp', ratio); } catch {} } slow = fast = 0; } } }
window.CITY = { RING, NAV, H, spot, far, every, live, unzip, picture, parts, flat, get, rub, dryers, FZ: FD, FZ0: FZ, MW, MH, clamp, mix, ease, get mode() { return mode; }, get busy() { return !!mode; }, T, R, U, scene, cam, aim, now, place, frame, draw, M, G, H, D, rub, V3, low, VW, fill2, layer, wipe, send, wipeEnd() { last = null; }, seen, look, ray, front, wiped, hold, casts, mat, GL, attr, add, touch, wetPatch, LAY, get shut() { return shut; }, get spent() { return spent; }, get clock() { return clock; }, set clock(v) { clock = v; }, get ready() { return ready; }, get grown() { return ready ? 99 : grown; }, unshut() { spent = 0; shut = false; }, fresh() { for (const g of LAY) { const [x, y, w, h] = g.r; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const k = (j * MW + i) * 2; M[k] = 255; M[k + 1] = 0; } touch(x, y, x + w, y + h); } V3.fill(255); low.fill(255); touch2(0, 0, VW, VH); send(); spent = 0; shut = false; last = null; wiped.length = 0; }, finish() { canvas.style.transition = 'none'; ready = true; done(); send(); } };
place(now); requestAnimationFrame(t => { tp = t; loop(t); });
import('./people.js?v=25').then(m => m.start(window.CITY)).catch(e => console.error(e));
