// the street is a circle. s: metres along the houses, d: metres in front of them, psi: which way they face there
export let L = 1, CX = 0, CZ = 0, NODES = [], TAB, TN = 0; let c, M = 0; const TAU = 2 * Math.PI, PI = Math.PI;
export function lay(r) { L = r.L; [CX, CZ] = r.C; TN = r.n; TAB = new Float32Array(r.t); M = r.m; c = new Float32Array(r.c); NODES = r.nodes; }
export const wrap = s => ((s % L) + L) % L, gap = (a, b) => { const g = wrap(b - a); return g > L / 2 ? g - L : g; };                  // the short way from a to b
export function psi(s) { const f = wrap(s) / L * M, i = Math.floor(f) % M, j = (i + 1) % M, k = f - Math.floor(f); let d = c[j * 3 + 2] - c[i * 3 + 2]; d -= TAU * Math.round(d / TAU); return c[i * 3 + 2] + d * k; }
export function at(s, d = 0) { const f = wrap(s) / L * M, i = Math.floor(f) % M, j = (i + 1) % M, k = f - Math.floor(f), a = psi(s); return [c[i * 3] + (c[j * 3] - c[i * 3]) * k + Math.sin(a) * d, c[i * 3 + 1] + (c[j * 3 + 1] - c[i * 3 + 1]) * k + Math.cos(a) * d]; }
export function local(x, z) {                                                   // where on the circle is this?
  const v = x - CX, w = z - CZ; let f = Math.atan2(v, -w) / TAU; f = (f - Math.floor(f)) * TN - .5; const i = (Math.floor(f) + TN) % TN; let s = TAB[i * 4 + 2], d = 0, a = 0;
  for (let n = 0; n < 7; n++) { const p = at(s, 0); a = psi(s); const X = x - p[0], Z = z - p[1], C = Math.cos(a), S = Math.sin(a), t = X * C - Z * S; d = X * S + Z * C; if (Math.abs(t) < .002) break; let b = psi(s + .05) - psi(s - .05); b -= TAU * Math.round(b / TAU); s = wrap(s + Math.max(-3, Math.min(3, t / Math.max(.35, 1 + d * b / .1)))); }
  return [s, d, a];
}
export const phi = (x, z) => Math.atan2(x - CX, -(z - CZ));
// the four streets that lead out of the circle: x across, z towards the middle
export const STREETS = []; export const node = n => NODES.find(q => q.n === n);
export function streets() { STREETS.length = 0; for (const n of NODES) if (n.k === 's') { const C = Math.cos(n.a), S = Math.sin(n.a); STREETS.push({ n: n.n, w: n.l, s: n.s + n.l / 2, a: n.a, p: n.p, to: (x, z) => [n.p[0] + C * x + S * z, n.p[1] - S * x + C * z], from: (x, z) => { const u = x - n.p[0], v = z - n.p[1]; return [C * u - S * v, S * u + C * v]; } }); } return STREETS; }
export const frame = n => { const q = node(n), C = Math.cos(q.a), S = Math.sin(q.a); return { a: q.a, l: q.l, s: q.s, to: (x, z) => [q.p[0] + C * x + S * z, q.p[1] - S * x + C * z], from: (x, z) => { const u = x - q.p[0], v = z - q.p[1]; return [C * u - S * v, S * u + C * v]; } }; };
export const inStreet = (x, z) => { for (const q of STREETS) { const [u, v] = q.from(x, z); if (v < 1.6 && v > -24 && (v > -14.25 ? u > -.1 && u < q.w + .1 : u > -10 && u < 18)) return [q, u, v]; } return null; };
export const kerb = s => { s = wrap(s); const q = node('1a').s, a = s - q; return a > 0 && a < 11 ? (a < 1 ? 3.2 : a < 2 ? 3.2 + (a - 1) * 1.8 : a < 9.6 ? 5 : a < 10.7 ? 5 - (a - 9.6) * 1.64 : 3.2) : 3.2; };
export { PI };
// where people walk on the pavement: how far from the houses, all the way round
const WAY = [[1.1, 1.35], [3.3, 1.75], [7.5, 1.95], [12.5, 2], [17.5, 1.8], [20.8, 2.05], [22.1, 2.66], [26.1, 2.72], [26.9, 3.05], [27.5, 4.05], [28.7, 4.42], [34.9, 4.42], [36.1, 3.3], [38.4, 1.6], [39.6, 1.9], [42.2, 1.5], [45, 1.95], [60.4, 1.8], [62.2, 1.15], [70.8, 1.15], [72.3, .95], [73.2, .72], [79.4, .72], [80.8, 1.3], [82, 1.75], [84, 1.9], [92.7, 1.8], [94.3, 1.15], [102.5, 1.15], [104, 1.75], [110, 1.9], [114.4, 2.1], [116.8, 2.2], [118.4, 2.55], [124.6, 2.55], [126, 2.05], [132, 1.9], [162, 1.9], [167.5, 2.0], [169.6, 1.5], [172.6, 1.35], [175, 1.9], [187, 2.15], [194, 2.1], [195.8, 1.15], [204, 1.15], [205.2, 2.1], [207, 2.38], [210.6, 2.3], [211.8, 1.95], [213.2, 2.3], [218, 2.45], [221.5, 1.9], [227, 2.1], [236, 1.95], [238, 2.25], [243.5, 2.0], [245.2, 1.15], [253.8, 1.15], [255.4, 1.8], [262, 1.95], [272, 1.9]];
export const lane = s => { s = wrap(s); for (let i = 0; i < WAY.length; i++) { const b = WAY[i], a = i ? WAY[i - 1] : [WAY.at(-1)[0] - L, WAY.at(-1)[1]]; if (s < b[0]) return a[1] + (b[1] - a[1]) * (s - a[0]) / (b[0] - a[0]); } const a = WAY.at(-1), b = WAY[0]; return a[1] + (b[1] - a[1]) * (s - a[0]) / (b[0] + L - a[0]); };
export const pave = (s0, s1, off = 0, step = 1.6) => { const o = [], n = Math.max(1, Math.ceil(Math.abs(s1 - s0) / step)); for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n; o.push(at(s, lane(s) + off)); } return o; };     // points along the pavement, s1 may lie beyond a whole round
