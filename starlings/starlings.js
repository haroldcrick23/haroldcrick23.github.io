/* ---------- Change these numbers ---------- */
const BIRDS     = 9000;                 // birds in the big flock on a laptop screen (bigger screens get more, phones fewer)
const BIRD_SIZE = 8.8;                  // how big a bird is, in pixels
const DELAY     = 0.40;                 // how late the flock notices your cursor, in seconds
const TOP_SPEED = 1150;                 // how fast the front of the flock can fly, pixels a second
const LANDINGS  = [3.5, 8];             // seconds between groups of birds flying down to the wires
const WIND      = 1;                    // how hard the wind blows through the wheat. 0 is still
const HORIZON   = 0.80;                 // where the field meets the sky: 0 is the top of the window, 1 the bottom
const INK       = [0.075, 0.07, 0.10];  // the birds
const FAMILIES  = [                     // each bird is one key. It beats its wings between these three: spread, level, folded
  'v-^', 'v-^', 'v-^', 'V~A', 'w~m', 'W=M', 'y-Y', 'Y+T', 'x-X', 'v~^', 'u_n', 'U-N', 'w-m', 'V-A', '^-v', '<->', '>-<', '7-L', 't+T', 'k-K', 'r-F', 's~S', 'z-Z', 'e-E', '3-E', 'h-H', 'a-A',
  'j/J', 'f-F', 'c-C', 'b-B', 'd-D', 'g~G', 'p-P', 'q-Q', 'i:I', 'l|L', 'o.O', 'n~N', 'm~M', '*.*', '%/%', '&~&', '#=#', '@a@', '$s$', '?;?', '!,!', '(|)', '{~}', '[-]', '2~2', '4-4', '5~5', '6-6', '8:8', '9-9', '0.0', '1|1'];
/* ------------------------------------------ */

(() => {
const canvas = document.getElementById('sky'), gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl) { document.body.classList.add('plain'); return; }
const { sin, cos, PI, abs, min, max, sqrt, exp, floor, hypot, atan2, tanh, random } = Math, TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const rnd = (a = 1, b) => b === undefined ? random() * a : a + random() * (b - a), pick = (a) => a[floor(random() * a.length)];
const wave = (t, k) => (sin(t * 1.0 + k * 12.9) + sin(t * 1.618 + k * 78.2) * .7 + sin(t * .577 + k * 37.7) * .9) / 2.1;      // slow, never repeating, about -1 to 1

/* ---- every key, drawn once into a sheet of letters ---- */
const CELL = 96, GRID = 10, sheet = document.createElement('canvas'); sheet.width = sheet.height = CELL * GRID;
{ const x = sheet.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.font = '74px Arial, Helvetica, sans-serif';
  for (let c = 33; c < 127; c++) { const s = String.fromCharCode(c), m = x.measureText(s), i = c - 33, w = m.actualBoundingBoxRight - (-m.actualBoundingBoxLeft), h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    x.fillText(s, (i % GRID + .5) * CELL - w / 2 + m.actualBoundingBoxLeft, (floor(i / GRID) + .5) * CELL - h / 2 + m.actualBoundingBoxAscent); } }
const key = (s) => s.charCodeAt(0) - 33;
const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet); gl.generateMipmap(gl.TEXTURE_2D);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); { const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4); }

const make = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
const LETTER = `in vec4 tint; in vec2 turn; flat in float glyph; uniform sampler2D keys; out vec4 o;
void main() { vec2 p = gl_PointCoord - .5; p = vec2(turn.x * p.x + turn.y * p.y, -turn.y * p.x + turn.x * p.y) * 1.02; if (max(abs(p.x), abs(p.y)) > .49) discard;
  vec2 cell = vec2(mod(glyph, 10.), floor(glyph / 10.)); float a = texture(keys, (cell + .5 + p) / 10., -.7).a; o = vec4(tint.rgb, tint.a * min(1., a * 1.12)); }`;
/* birds: a list of letters, sent fresh every frame */
const birdsP = make(`layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec2 win; uniform float dpr; uniform vec3 ink; out vec4 tint; out vec2 turn; flat out float glyph;
void main() { gl_Position = vec4(a.x / win.x * 2. - 1., 1. - a.y / win.y * 2., 0., 1.); gl_PointSize = a.z * dpr * 1.297; turn = vec2(cos(a.w), sin(a.w)); glyph = b.x;
  vec3 c = mix(ink, mix(vec3(.23,.12,.42), vec3(.02,.33,.30), b.w), b.z); tint = vec4(c, b.y); }`, LETTER);
/* wheat, poles and wires: placed once, moved by the wind */
const fieldP = make(`layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; layout(location=3) in vec3 d; uniform vec2 win; uniform float dpr, t, wind; uniform vec4 hand; uniform vec3 pass; out vec4 tint; out vec2 turn; flat out float glyph;
/* a: root x, root y, height up the stalk 0..1, stalk length   b: size, turn, glyph, stiffness   c: colour   d: sideways offset, how near, own number */
float gust(vec2 w) { return .5 + .27 * sin(w.x * 1.9 - t * 1.25 + sin(w.y * .7 + t * .13) * 1.7) + .16 * sin(w.x * 4.3 + w.y * 1.3 - t * 2.3) + .12 * sin(w.x * .7 - w.y * 2.1 - t * .55); }
void main() { float near = d.y, g = gust(vec2((a.x - win.x * .5) / (near * 520.), 1. / near)) * wind; float h = a.z, L = a.w, flex = b.w;
  float bend = flex * (.05 + .30 * g * g + .035 * sin(t * (2.6 + d.z * 2.) + d.z * 40.) * (.4 + g)); 
  vec2 top = vec2(a.x, a.y - L); vec2 away = top - hand.xy; float r = length(away * vec2(1., 1.25)); float push = hand.z * flex * exp(-r * r / (2. * 74. * 74. * max(near, .35))) ; bend += push * sign(away.x + .01) * .85 * smoothstep(0., 24., abs(away.x) + 6.) + hand.w * push * .5;
  float off = (a.x - pass.x) / 170., under = pass.z * flex * exp(-off * off); bend += under * (.25 * sin(t * 9. + d.z * 60. + a.x * .05) + .5 * off);
  float ang = bend * h * h; vec2 p = vec2(a.x + d.x * cos(ang * 1.6) + L * h * sin(ang), a.y - L * h * cos(ang) + d.x * sin(ang * 1.6)); 
  gl_Position = vec4(p.x / win.x * 2. - 1., 1. - p.y / win.y * 2., 0., 1.); gl_PointSize = b.x * dpr * 1.297; float q = b.y + ang * 1.7; turn = vec2(cos(q), sin(q)); glyph = b.z;
  float light = flex > 0. ? smoothstep(.35, 1.05, g) * h : 0.; tint = vec4(mix(c.rgb, vec3(1., .86, .47), light * .55), c.a); }`, LETTER);

/* ---- the window ---- */
let W = 0, H = 0, dpr = 1, HY = 0, unit = 1; const F = 900;                  // HY: the horizon. F: how strong the perspective is
const fieldVAO = gl.createVertexArray(), fieldBuf = gl.createBuffer(); let fieldN = 0;
const birdVAO = gl.createVertexArray(), birdBuf = gl.createBuffer(); let out;

/* ---- the land ---- */
let poles = [], wires = [], slots = [], wireN = 0, wireAt = 0;
function land() {
  const G = []; const put = (x, y, h, L, size, turn, ch, flex, col, al = 1, dx = 0, near = 1, own = random()) => G.push(x, y, h, L, size, turn, key(ch), flex, col[0], col[1], col[2], al, dx, near, own);
  const k = clamp(min(W / 1300, H / 760), .62, 1.5); unit = k; const dark = [.12, .105, .10];
  /* far away: hedges and a few trees along the horizon */
  const crowns = []; for (let x = rnd(60) * k; x < W; x += rnd(70, 420) * k) for (let j = 0, n = floor(rnd(1, 6)); j < n; j++) crowns.push([x + rnd(-34, 34) * k, rnd(6, 17) * k * (j ? .8 : 1)]);
  for (let x = -4; x < W + 4; x += 2.2) { let h = (3 + 1.6 * wave(x * .021, 3) + wave(x * .09, 5)) * k; for (const [c, r] of crowns) { const d = abs(x - c); if (d < r) h = max(h, sqrt(r * r - d * d) * 1.25); } for (let y = rnd(2); y <= h; y += 2.7) { const c = mix(.46, .68, random()) + .06 * y / (18 * k); put(x + rnd(-1.2, 1.2), HY - y, 0, 0, rnd(4, 6.6), rnd(-.6, .6), pick('&%8#*omusaeco'), 0, [c * .95, c * .95, c * 1.01], .8); } }
  /* telephone poles, one line of them running off into the distance */
  poles = []; wires = []; slots = []; const VX = -.42 * W, X0 = (W < 700 ? .80 : .845) * W, B0 = HY + (H - HY) * .52, T0 = HY - min(.40 * H, .52 * HY), D = .56;
  for (let i = -1; i < 26; i++) { const s = 1 / (1 + i * D); poles.push({ i, s, x: VX + (X0 - VX) * s, base: HY + (B0 - HY) * s, top: HY - (HY - T0) * s }); }
  const tall = B0 - T0, arms = [.035, .15, .27];                             // where the three wires hang, down from the top
  const row = [], P = (...a) => row.push(a);
  for (const p of poles) { if (p.i < 0) continue; const s = p.s * k, h = p.base - p.top, fade = mix(.62, 0, smooth(.05, .5, p.s)), col = dark.map((v) => mix(v, .70, fade)), size = max(3.6, 11 * s), step = size * .60, cols = s > .55 ? 3 : s > .30 ? 2 : 1, gap = 4.6 * s;
    for (let y = p.base + 8 * s; y > p.top; y -= step) for (let j = 0; j < cols; j++) { const u = cols === 1 ? 0 : j / (cols - 1) - .5; P(p, p.x + u * gap * (cols - 1) + rnd(-.3, .3) * s, y + (j % 2) * step * .5, size, rnd(-.05, .05), pick(u < 0 ? '|l!|1|' : u > 0 ? '|HI#|[' : '|HIl|]'), col.map((v) => v + (u < 0 ? .16 : 0) * (1 - fade) + rnd(-.03, .05))); }
    const aw = 40 * s; if (p.s > .12) { arms.slice(0, 2).forEach((a, q) => { const y = p.top + h * a + 7 * s, w = aw * (q ? .8 : 1); for (let x = -w; x <= w; x += size * .42) { P(p, p.x + x, y + x * .10, size * 1.02, .10, pick('==H=#='), col); } for (const e of [-1, -.52, .52, 1]) P(p, p.x + e * w * .96, y + e * w * .10 - 6.5 * s, size * .95, 0, pick('8!i'), col); });
      for (const e of [-1, 1]) for (let q = 0; q <= 1; q += .2) P(p, p.x + e * mix(3, aw * .62, q) , p.top + h * arms[0] + mix(30, 11, q) * s, size * .8, e > 0 ? .25 : -.25, e > 0 ? '/' : '\\', col);
      P(p, p.x, p.top - 3 * s, size, 0, '^', col); }
    if (p.i === 0) { const cx = p.x - 15 * s, cy = p.top + h * .40; for (let y = -17; y <= 17; y += 5.6) for (let x = -8; x <= 8; x += 5) P(p, cx + x * s, cy + y * s, 9 * s, 0, x < -7 ? '(' : x > 6 ? ')' : pick('@#%8&$'), dark.map((v) => v + (x < 0 ? .12 : .02))); for (const x of [-4, 4]) P(p, cx + x * s, cy - 23 * s, 9 * s, 0, 'i', dark); for (let y = 0; y < 9; y++) P(p, p.x + (y % 2 ? 9 : -9) * s, p.top + h * (.55 + y * .036), 8 * s, 0, '-', dark);
      for (let q = 0; q < 1; q += .021) P(p, p.x + 6 * s + q * 116 * s, mix(p.top + h * .20, p.base + 14 * s, q), 8 * s, .28, '\\', dark.map((v) => v + .22)); } }
  /* wires: strings of dashes, sagging a little */
  const strand = (a, b, frac, back) => { const y0 = a.top + (a.base - a.top) * frac + (frac > .2 ? 0 : 0), y1 = b.top + (b.base - b.top) * frac, sag = (24 + 7 * (frac > .2)) * k * sqrt(a.s * b.s) * (back ? 1.1 : 1), xa = a.x + (back ? 34 : 0) * k * a.s, xb = b.x + (back ? 34 : 0) * k * b.s; wires.push({ xa, xb, ya: y0 + (back ? 4 * a.s * k : 0), yb: y1 + (back ? 4 * b.s * k : 0), sag, s0: a.s, s1: b.s, back, frac, dip: 0, vel: 0, birds: 0 }); return wires.at(-1); };
  for (let i = 0; i + 1 < poles.length; i++) { const a = poles[i], b = poles[i + 1]; if (b.x > W + 20 && a.x > W * 3) continue; arms.forEach((f, r) => { const w = strand(a, b, f, false); w.row = r; w.span = i; if (r < 2 && b.s > .15) { const q = strand(a, b, f, true); q.span = i; } }); }
  /* where birds can sit. On the near wires the letters land in the order of the keyboard */
  const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  wires.forEach((w) => { if (w.back) return; const vis = [max(min(w.xa, w.xb), 14), min(max(w.xa, w.xb), W - 14)]; if (vis[1] - vis[0] < 40) return; const s = sqrt(w.s0 * w.s1); if (s > 2.2 || s < .28) return; const main = w.span === 1, keys = main ? ROWS[w.row] : null, n = main ? keys.length : floor((vis[1] - vis[0]) / max(21 * k * min(1.2, s), 11.5));
    const lo = main ? w.xb + 34 * k : vis[0] + 12, hi = main ? w.xa - 52 * k : vis[1] - 12; for (let j = 0; j < n; j++) { const x = mix(lo, hi, (j + .5) / n) + rnd(-.27, .27) * (hi - lo) / n; slots.push({ w, x, size: clamp(15.5 * k * mix(w.s1, w.s0, (x - w.xb) / (w.xa - w.xb)), 6.5, 21), ch: main ? keys[j] : pick('abcdefghjkmnpqrstuvwxyz234567890&$%@#'), main, bird: -1 }); } });
  const plain = (r) => { const [p, x, y, size, turn, ch, col] = r; put(x, y, 0, 0, size, turn, ch, 0, col, 1, 0, 1); };
  /* the wheat, far rows first. Poles stand among the rows they belong to */
  const kw = max(k, (H - HY) / 175), rows = [], ground = (H - HY) * 1.32; for (let s = .055; s < 1.72; s *= (W < 700 ? 1.14 : 1.12) + .035 * s) rows.push(s); let nextPole = [...poles].filter((p) => p.i >= 0).reverse();
  for (const s of rows) { while (nextPole.length && (nextPole[0].base - HY) / ground < s) { const p = nextPole.shift(); row.filter((r) => r[0] === p).forEach(plain); }
    const K = s * kw, base = HY + ground * s, tallS = (104 * kw) * s + 2, gap = max(2.6, mix(9.6, 11.6, smooth(.4, 1.3, s)) * K), near = s, haze = smooth(.02, .8, s), size0 = max(4.2, 13 * K);
    for (let x = rnd(-gap, 0) - 20 * s; x < W + 20; x += gap * rnd(.72, 1.28)) { const L = tallS * rnd(.82, 1.12), own = random(), lean = rnd(-.05, .09), tone = rnd(-.08, .06), warm = random();
      const gold = [mix(.955, .90, haze) + tone, mix(.855, .655, haze) + tone + warm * .04, mix(.62, .20, haze) + tone * .6], deep = [gold[0] * .80, gold[1] * .70, gold[2] * .55], stem = (y) => { const d = mix(1, mix(.34, .80, y), haze); return [mix(.93, .74, haze) * d + tone * .6, mix(.86, .52, haze) * d + tone * .6, mix(.66, .17, haze) * d + tone * .3]; };
      if (K < .20) { const n = K < .11 ? 1 : 2; for (let j = 0; j < n; j++) put(x, base, 1 - j * .34, L, size0 * rnd(.85, 1.15), lean * 3, pick(j ? '|/|il' : '%&8*#wWyY'), 1, j ? stem(.8) : gold, .95, 0, near, own); continue; }
      const fine = K > .40, ear = fine ? .34 : .25, n = fine ? 7 : 3;
      for (let y = fine ? .06 : .34; y < 1 - ear; y += (size0 * .62) / L) put(x, base, y, L, size0 * .92, lean * y, pick('||l!|i|:|1'), 1, stem(y), .95, lean * L * y * y * .3, near, own);
      if (fine) for (let y = .05; y < .62; y += (size0 * .62) / L) put(x + gap * .5, base, y, L * .86, size0 * .9, lean * y, pick('||l|!|/'), 1, stem(.30), .8, 0, near, own);
      if (fine && own < .5) { const l = own < .25, y = rnd(.30, .56); for (let j = 0; j < 2; j++) put(x, base, y + j * .075, L, size0 * 1.1, l ? -.45 - j * .3 : .45 + j * .3, l ? '\\' : '/', 1, stem(y + .2), .9, (l ? -1 : 1) * (3.4 + j * 5.5) * K, near, own); }
      if (fine) { for (const [o, a, b] of [[-1, -.30, .80], [-.45, -.13, .95], [.45, .13, .95], [1, .30, .80]]) for (let j = 0; j < 2; j++) put(x, base, 1 - ear * .26 + (j * .105 + .06) * b, L, size0 * .98, a, '|', 1, gold, .55 - j * .15, o * (3.0 + j * 3.1) * K, near, own);      // whiskers
        for (let j = 0; j < n; j++) { const u = j / (n - 1), sz = size0 * mix(1.0, .62, abs(u - .32) * 1.3); put(x, base, 1 - ear * (1 - u * .84), L, sz, rnd(-.10, .10), pick('VVVYYWvyw'), 1, j % 2 ? gold : deep, 1, 0, near, own); } }
      else { for (let j = 0; j < n; j++) put(x, base, 1 - ear * (1 - .86 * (j + .3) / n), L, size0 * mix(1.08, .8, j / n), 0, pick('8%&BYW$#'), 1, random() < .4 ? deep : gold, 1, 0, near, own); put(x, base, 1.03, L, size0 * .9, lean, pick("'^!|"), 1, gold, .8, 0, near, own); } } }
  const d = new Float32Array(G); fieldN = d.length / 15; gl.bindVertexArray(fieldVAO); gl.bindBuffer(gl.ARRAY_BUFFER, fieldBuf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
  [[0, 4, 0], [1, 4, 4], [2, 4, 8], [3, 3, 12]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 60, o * 4); }); gl.bindVertexArray(null);
  wireN = 0; for (const w of wires) wireN += ceil(abs(w.xa - w.xb) / max(1.6, 4.6 * k * sqrt(w.s0 * w.s1))) + 2; 
}
const ceil = Math.ceil, wireY = (w, x) => { const u = clamp((x - w.xb) / (w.xa - w.xb)); return mix(w.yb, w.ya, u) + (w.sag + w.dip) * 4 * u * (1 - u); };

/* ---- the birds ---- */
let N = 0, A; const S = {};                                                  // S: one long list for each thing we know about a bird
const FAM = FAMILIES.map((f) => [...f].map(key)), SPINE = 48;
class Flock {                                                                // a flock is a soft body around a curved line. The line is the path its front has flown, so everything behind follows late
  constructor(from, to, o) { Object.assign(this, { from, to, n: to - from, size: 1, late: DELAY, roam: 1, pad: .15 }, o); this.x = o.x ?? W * .1; this.y = o.y ?? HY - 50; this.z = o.z ?? 1500; this.vx = 200; this.vy = -60; this.vz = -200; this.past = []; this.seed = rnd(100); this.eye = { x: this.x, y: this.y }; this.clock = 0; this.waves = []; this.nextWave = 2;
    this.P = Array.from({ length: SPINE }, () => ({ x: this.x, y: this.y, z: this.z, vx: 0, vy: 0, vz: 0, r: 60, a: 60, b: 60, nx: 1, ny: 0, nz: 0, bx: 0, by: 1, bz: 0, dark: 0 })); this.inv = new Float32Array(257); this.N0 = [0, 1, 0]; this.m = { ...SHAPES.ball, prof: [...SHAPES.ball.prof] }; this.want = SHAPES.whale; this.change = rnd(3, 5); this.spin = 0; this.V = this.n; }
  steer(dt, t, goal) {
    this.clock += dt; const e = 1 - exp(-dt / this.late); this.eye.x += (goal.x - this.eye.x) * e; this.eye.y += (goal.y - this.eye.y) * e;
    const s = this.seed, R = goal.roam * this.roam, ex = this.eye.x + (wave(t * .62, s) * 1.05 + sin(t * .9 + s) * .35) * R, ey = this.eye.y + (wave(t * .71, s + 3) * .75 + cos(t * 1.1 + s) * .25) * R * .62, z = 260 + 330 * wave(t * .33, s + 7) + (this.deep || 0);
    const kz = F / (F + z), cx = W / 2, gx = cx + (clamp(ex, W * this.pad, W * (1 - this.pad)) - cx) / kz, gy = HY + (clamp(ey, H * (this.small ? .08 : .20), HY - 70 * unit) - HY) / kz;
    let dx = (gx - this.x) * 2.2, dy = (gy - this.y) * 2.2, dz = (z - this.z) * 1.4, d = hypot(dx, dy, dz) || 1, v = clamp(d, 190 * unit, TOP_SPEED * unit); dx *= v / d; dy *= v / d; dz *= v / d;
    let ax = (dx - this.vx) * 2.7, ay = (dy - this.vy) * 2.7, az = (dz - this.vz) * 2.7; const a = hypot(ax, ay, az), lim = 2300 * unit; if (a > lim) { ax *= lim / a; ay *= lim / a; az *= lim / a; }
    this.vx += ax * dt; this.vy += ay * dt; this.vz += az * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; this.past.push(this.clock, this.x, this.y, this.z); while (this.past.length > 8 && this.past[4] < this.clock - 5) this.past.splice(0, 4);
    /* dark waves: when the front turns hard, a ripple of tilting birds runs back through the flock */
    this.nextWave -= dt * (1 + 2.5 * smooth(500, 1600, a)); if (this.nextWave < 0) { this.waves.push({ c: -.15, v: rnd(.8, 1.5) }); this.nextWave = rnd(1.6, 4.5); } for (const w of this.waves) w.c += w.v * dt; this.waves = this.waves.filter((w) => w.c < 1.2);
    if (this.want === GIANT && hand.on && hand.still < .2 && hand.speed > 260) this.change = 0;      // your cursor comes first
    if ((this.change -= dt) < 0) { this.told = (this.told || 0) + 1; if (!this.small && this.told >= 4 && (!hand.on || hand.still > 1.5)) { this.told = -4; this.want = GIANT; this.change = 6.5; } else { const names = Object.keys(SHAPES).filter((n) => SHAPES[n] !== this.want && (!this.small || SHAPES[n].len < 1.8)); this.want = SHAPES[pick(names)]; this.change = rnd(4, 8); } }
    const q = 1 - exp(-dt * .85), m = this.m, g = this.want; m.bird = (m.bird || 0) + ((g.bird || 0) - (m.bird || 0)) * (1 - exp(-dt * 1.9)); for (const k of ['len', 'flat', 'twist', 'sway']) m[k] += ((g[k] || 0) - (m[k] || 0)) * q; for (let i = 0; i < 5; i++) m.prof[i] += (g.prof[i] - m.prof[i]) * q; this.spin += dt * .35; this.shape(dt, t);
    { const c = this.P[SPINE >> 2], G = this.giant ||= { x: 0, y: 0, z: 120, c: 1, s: 0, a: 0, d: 1 }, kk = F / (F + 120);      // where the big bird is and which way it leans
      if ((m.bird || 0) < .02) { G.x = W / 2 + (clamp(W / 2 + (c.x - W / 2) * F / (F + c.z), W * .34, W * .66) - W / 2) / kk; G.y = HY + (H * .37 - HY) / kk; G.d = this.vx < 0 ? -1 : 1; if (G.x > W * .56) G.d = -1; if (G.x < W * .44) G.d = 1; G.a = -PI / 2 + G.d * .5; } G.x += G.d * 46 * unit * dt; G.y += sin(t * 3.1 + 1.2) * 26 * unit * dt; G.a += (-PI / 2 + G.d * (.45 + .2 * sin(t * .8)) - G.a) * (1 - exp(-dt * 1.5)); G.c = cos(G.a); G.s = sin(G.a); } }
  back(d) { const p = this.past, t = this.clock - d; let i = p.length - 4; if (t <= p[0]) { const u = p[0] - t; return [p[1] - 150 * u, p[2], p[3] + 60 * u]; } let lo = 0, hi = p.length / 4 - 1; while (hi - lo > 1) { const c = (lo + hi) >> 1; if (p[c * 4] <= t) lo = c; else hi = c; } const a = lo * 4, b = hi * 4, u = b === a ? 0 : clamp((t - p[a]) / ((p[b] - p[a]) || 1)); return [mix(p[a + 1], p[b + 1], u), mix(p[a + 2], p[b + 2], u), mix(p[a + 3], p[b + 3], u)]; }
  shape(dt, t) { const m = this.m, P = this.P, s0 = this.seed, big = unit * this.size; let len = 0;
    for (let i = 0; i < SPINE; i++) { const s = i / (SPINE - 1), p = P[i], [x, y, z] = this.back(s * m.len * (this.small ? .6 : 1)), A = m.sway * big * (.25 + s), nx = x + wave(t * .55 - s * 2.6, s0 + 11) * A, ny = min(HY - 20, y + wave(t * .63 - s * 2.9, s0 + 13) * A * .8), nz = z + wave(t * .47 - s * 2.2, s0 + 17) * A * 1.5;
      if (dt > 0) { p.vx = (nx - p.x) / dt; p.vy = (ny - p.y) / dt; p.vz = (nz - p.z) / dt; } p.x = nx; p.y = ny; p.z = nz; if (i) len += hypot(nx - P[i - 1].x, ny - P[i - 1].y, nz - P[i - 1].z); }
    this.len = len; let r0 = sqrt(this.n * 1950 * unit ** 3 / (PI * max(len, 130 * big))); r0 = clamp(r0, 24 * big, 170 * big); this.r += ((r0 - this.r) || 0) * min(1, dt * 2); if (!(this.r > 0)) this.r = r0;
    let N0 = this.N0, sum = 0; const cum = this.cum ||= new Float32Array(SPINE);
    for (let i = 0; i < SPINE; i++) { const a = P[max(0, i - 1)], b = P[min(SPINE - 1, i + 1)], p = P[i], s = i / (SPINE - 1); let tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z, l = hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      let d = N0[0] * tx + N0[1] * ty + N0[2] * tz, nx = N0[0] - d * tx, ny = N0[1] - d * ty, nz = N0[2] - d * tz; l = hypot(nx, ny, nz); if (l < .05) { nx = -ty; ny = tx; nz = 0; l = hypot(nx, ny) || 1; } nx /= l; ny /= l; nz /= l; N0 = [nx, ny, nz]; if (!i) this.N0 = N0;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx, w = this.spin + m.twist * s + .5 * wave(t * .3 + s, s0), c = cos(w), q = sin(w); p.nx = nx * c + bx * q; p.ny = ny * c + by * q; p.nz = nz * c + bz * q; p.bx = bx * c - nx * q; p.by = by * c - ny * q; p.bz = bz * c - nz * q;
      const u = s * 4, j = min(3, floor(u)), f = smooth(0, 1, u - j), cap = Math.pow(max(0, 1 - (2 * s - 1) ** 2), .42), r = this.r * mix(m.prof[j], m.prof[j + 1], f) * cap * (1 + .22 * wave(t * .8 - s * 5, s0 + 21)); p.a = r / sqrt(m.flat); p.b = r * sqrt(m.flat); p.r = r; p.dark = 0; for (const h of this.waves) p.dark += exp(-(((s - h.c) / .085) ** 2));
      const seg = i ? hypot(p.x - P[i - 1].x, p.y - P[i - 1].y, p.z - P[i - 1].z) : 0; sum += (m.bird > .01 ? mix(Math.pow(r / this.r + .04, 1.55), WING(s) * 1.4 + .012, smooth(.05, .8, m.bird)) : Math.pow(r / this.r + .04, 1.55)) * (seg + 2); cum[i] = sum; }
    for (let i = 0, j = 0; i <= 256; i++) { const v = i / 256 * sum; while (j < SPINE - 1 && cum[j] < v) j++; const a = j ? cum[j - 1] : 0; this.inv[i] = (max(0, j - 1) + (j ? clamp((v - a) / ((cum[j] - a) || 1)) : 0)); } }
}
const SHAPES = {                                                             // len: seconds from front to back.  prof: thickness from front to back.  flat: 1 is round, 0.1 a thin veil.  twist: turns along its length.  sway: how much it wanders
  whale:     { len: 1.5,  prof: [1.0, 1.35, 1.1, .55, .55], flat: .62, twist: .8,  sway: 60 },
  drop:      { len: .95,  prof: [1.35, 1.2, .85, .5, .25],  flat: .75, twist: .5,  sway: 40 },
  ribbon:    { len: 2.5,  prof: [.9, .75, .8, .7, .7],      flat: .20, twist: 3.4, sway: 110 },
  hourglass: { len: 1.8,  prof: [1.25, 1.0, .20, 1.0, 1.2], flat: .60, twist: 1.2, sway: 100 },
  ball:      { len: .55,  prof: [1.0, 1.1, 1.1, 1.0, .8],   flat: .90, twist: .2,  sway: 30 },
  hook:      { len: 2.1,  prof: [.55, 1.0, 1.3, .8, .35],   flat: .38, twist: 1.8, sway: 130 },
  beads:     { len: 2.3,  prof: [1.0, .26, 1.15, .24, .95], flat: .60, twist: 1.0, sway: 120 },
  veil:      { len: 1.4,  prof: [1.1, 1.3, 1.3, 1.1, .8],   flat: .13, twist: 1.6, sway: 70 },
  funnel:    { len: 1.7,  prof: [1.6, 1.1, .6, .35, .25],   flat: .50, twist: 2.4, sway: 80 },
};
const GIANT = { len: 1.15, prof: [.6, 1, 1, .7, .6], flat: .4, twist: 0, sway: 8, bird: 1 };      // every so often the whole flock becomes one big bird, the way it once did over Lough Ennell in Ireland
const WING = (s) => s < .07 ? .010 + .022 * s / .07 : s < .19 ? .032 + .030 * sin((s - .07) / .12 * PI * .75) : s < .62 ? .075 + .56 * Math.pow(1 - (s - .19) / .43, 1.7) : s < .80 ? .075 - .030 * (s - .62) / .18 : .045 + .050 * smooth(.80, .98, s);      // how wide that big bird is, from beak to tail
const FLY = 0, DOWN = 1, SIT = 2; let flocks = [], strays;
function hatch() {
  const area = clamp(W * H / (1280 * 720), .28, 1.7), main = floor(BIRDS * Math.pow(area, .8)), s1 = floor(main * .11), s2 = floor(main * .06), extra = 26; N = main + s1 + s2 + extra; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'q', 'th', 'rho', 'lag', 'sz', 'ph', 'rate', 'dx', 'dy', 'dz', 'sheen', 'soft', 'rot', 'calm', 'far']) S[k] = new Float32Array(N); S.fam = new Uint8Array(N); S.st = new Uint8Array(N); S.slot = new Int16Array(N).fill(-1);
  const y = HY - 30; flocks = [new Flock(0, main, { x: W * .32, y, z: 2600 }), new Flock(main, main + s1, { x: W * .7, y, z: 3000, small: true, pad: .02, size: .72, late: 1.5, roam: 1.7, deep: 180 }), new Flock(main + s1, main + s1 + s2, { x: W * .1, y, z: 2400, small: true, pad: .02, size: .6, late: 2.6, roam: 2.3, deep: 420 })]; strays = { from: N - extra, to: N, wait: rnd(7, 11), on: false };
  for (let i = 0; i < N; i++) { const f = flocks.find((f) => i < f.to) || flocks[0]; S.q[i] = random(); S.th[i] = rnd(TAU); S.rho[i] = sqrt(random()); S.lag[i] = rnd(2.6, 5.6); S.sz[i] = rnd(.82, 1.22); S.ph[i] = rnd(10); S.rate[i] = rnd(3.2, 5.4); S.sheen[i] = random(); S.soft[i] = 1; const j = floor(random() * FAM.length); S.fam[i] = random() < .42 ? floor(random() * 15) : j; S.x[i] = f.x + rnd(-60, 60); S.y[i] = f.y + rnd(-40, 20); S.z[i] = f.z + rnd(-80, 80); }
  for (const s of slots) { s.bird = -1; if (random() < (s.main ? .5 : .16)) { let i = floor(random() * main); while (S.st[i] !== FLY) i = floor(random() * main); S.st[i] = SIT; S.slot[i] = slots.indexOf(s); s.bird = i; S.x[i] = s.x; S.y[i] = wireY(s.w, s.x); S.z[i] = 0; } }      // a few are already sitting there when you arrive
  out = new Float32Array((N + wireN) * 8); gl.bindVertexArray(birdVAO); gl.bindBuffer(gl.ARRAY_BUFFER, birdBuf); gl.bufferData(gl.ARRAY_BUFFER, out.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.bindVertexArray(null); }

function fly(f, dt, t) {
  const B = smooth(.05, .85, f.m.bird || 0), G = f.giant, L = min(620 * unit, W * .62, H * .80), flap = .10 + .50 * sin(t * 3.1), fc = cos(flap), fs = sin(flap), P = f.P, inv = f.inv, damp = 1.75, blob = 34 * unit * f.size * (1 - .85 * B), { x: X, y: Y, z: Z, vx: VX, vy: VY, vz: VZ, q: Q, th, rho, lag, ph, soft, st, calm, far } = S, spin = .55 * sin(t * .21 + f.seed) + .35, k1 = .0082 / unit, floorY = HY - 4;
  for (let i = f.from; i < f.to; i++) { if (st[i] !== FLY) continue;
    let q = Q[i] + .045 * sin(t * .5 + ph[i] * 1.7); q = q < 0 ? -q : q > 1 ? 2 - q : q; const e = q * 256, e0 = e | 0, u = inv[e0] + (inv[min(256, e0 + 1)] - inv[e0]) * (e - e0), a = u | 0, g = u - a, p = P[a], n = P[a + 1 < SPINE ? a + 1 : a], r = rho[i]; th[i] += spin * (1.25 - r * .6) * dt; const c = cos(th[i]) * r, s = sin(th[i]) * r, pa = (p.a + (n.a - p.a) * g) * c, pb = (p.b + (n.b - p.b) * g) * s;
    let tx = p.x + (n.x - p.x) * g + (p.nx + (n.nx - p.nx) * g) * pa + (p.bx + (n.bx - p.bx) * g) * pb, ty = p.y + (n.y - p.y) * g + (p.ny + (n.ny - p.ny) * g) * pa + (p.by + (n.by - p.by) * g) * pb, tz = p.z + (n.z - p.z) * g + (p.nz + (n.nz - p.nz) * g) * pa + (p.bz + (n.bz - p.bz) * g) * pb;
    if (B > .01) { const m = u / (SPINE - 1), lat = WING(m) * L * (r > .0 ? cos(th[i]) * r : 0), al = abs(lat), ax = (.40 - m) * L * .66 - al * al / L * .62, ly = lat * fc, bx = G.x + G.c * ax - G.s * ly, by = G.y + G.s * ax + G.c * ly, bz = G.z - al * fs + s * 14; tx += (bx - tx) * B; ty += (by - ty) * B; tz += (bz - tz) * B; } const w1 = tx * k1 + t * .5, w2 = ty * k1 * 1.3 - t * .43, w3 = tz * k1 + t * .31; tx += blob * (sin(w2 + sin(w3) * 1.4) + .5 * sin(w3 * 2.1 + w2)); ty += blob * .8 * (sin(w3 + sin(w1) * 1.4) + .5 * sin(w1 * 2.3 + w3)); tz += blob * 1.4 * sin(w1 + sin(w2) * 1.4); if (ty > floorY) ty = floorY - (ty - floorY) * .25;
    if (soft[i] < 1) soft[i] = min(1, soft[i] + dt * .45); const w = lag[i] * (.25 + .75 * soft[i]), w22 = w * w; VX[i] += ((tx - X[i]) * w22 + (p.vx - VX[i]) * w * damp) * dt; VY[i] += ((ty - Y[i]) * w22 + (p.vy - VY[i]) * w * damp) * dt; VZ[i] += ((tz - Z[i]) * w22 + (p.vz - VZ[i]) * w * damp) * dt;
    X[i] += VX[i] * dt; Y[i] += VY[i] * dt; Z[i] += VZ[i] * dt; calm[i] = p.dark; const o = (Z[i] - p.z) / (p.r + 40) * .6 + .4; far[i] = o < 0 ? 0 : o > 1 ? 1 : o; } }

/* ---- birds and wires ---- */
let nextLanding = 4;
function send(count) { const f = flocks[0], open = slots.filter((s) => s.bird < 0); if (!open.length) return; const c = pick(open), near = open.sort((a, b) => hypot(a.x - c.x, (a.w.ya - c.w.ya)) - hypot(b.x - c.x, (b.w.ya - c.w.ya))).slice(0, count), q = rnd(.5, .95); for (const s of near) call(s, q); }
function call(s, q = rnd(1)) { const f = flocks[0]; for (let tries = 0; tries < 60; tries++) { const i = f.from + floor(random() * f.n); if (S.st[i] !== FLY || S.soft[i] < 1 || (tries < 40 && abs(S.q[i] - q) > .05)) continue; S.st[i] = DOWN; S.slot[i] = slots.indexOf(s); S.calm[i] = -rnd(0, .9); s.bird = i; return; } }
function leave(s, push = 0) { const i = s.bird; if (i < 0) return; s.bird = -1; if (S.st[i] === SIT) { s.w.vel -= 26; S.vx[i] = rnd(-90, 60) + push * 160; S.vy[i] = rnd(-240, -130); S.vz[i] = rnd(0, 120); } S.st[i] = FLY; S.soft[i] = -.35; S.slot[i] = -1; }
function perch(dt, t) {
  if ((nextLanding -= dt) < 0) { const on = slots.filter((s) => s.bird >= 0).length; if (on < slots.length * .62) send(floor(rnd(5, 21))); nextLanding = rnd(...LANDINGS); }
  for (const w of wires) { w.vel += (-w.dip * 190 - w.vel * 3.2) * dt; w.dip += w.vel * dt; }
  const boo = hand.on ? smooth(120, 700, hand.speed) : 0; for (const s of slots) { const i = s.bird; if (i < 0) continue; const sy = wireY(s.w, s.x), tx = s.x, ty = sy - s.size * .40;
    if (hand.on && S.st[i] === SIT) { const d = hypot(hand.x - tx, hand.y - ty); if (d < 46 + 60 * boo && random() < dt * (3 + 22 * boo)) { leave(s, Math.sign(tx - hand.x)); continue; } }
    if (S.st[i] === SIT) { if (random() < dt * .020) { leave(s); if (random() < .6) for (const o of slots) if (o.w === s.w && o.bird >= 0 && abs(o.x - s.x) < 90 && random() < .7) o.go = rnd(.05, .6); continue; } if (s.go !== undefined && (s.go -= dt) < 0) { s.go = undefined; leave(s); continue; } if (random() < dt * .25 && !(S.dz[i] > 0)) S.dz[i] = 1; S.dz[i] = max(0, S.dz[i] - dt * 5); const hop = sin(S.dz[i] * PI) * 3 * unit; S.x[i] = tx; S.y[i] = ty - hop; S.z[i] = 0; S.vx[i] *= .8; S.vy[i] *= .8; continue; }
    if (S.calm[i] < 0) { S.calm[i] += dt; const f = flocks[0], p = f.P[SPINE >> 1]; S.vx[i] += (p.vx - S.vx[i]) * dt * 2; S.vy[i] += (p.vy - S.vy[i]) * dt * 2; }
    const dx = tx - S.x[i], dy = ty - S.y[i], dz = -S.z[i], d = hypot(dx, dy, dz), v = min(430 * unit, 26 + d * 2.1), far = smooth(40, 320, d), a = t * 1.3 + S.ph[i], gx = dx / d + far * .42 * sin(a), gy = dy / d + far * (.38 * cos(a * .8) - .18) - .30 * smooth(8, 70, d) * (1 - far), gz = dz / d, r = 1 - exp(-dt * mix(9, 2.6, far)); S.vx[i] += (gx * v - S.vx[i]) * r; S.vy[i] += (gy * v - S.vy[i]) * r; S.vz[i] += (gz * v - S.vz[i]) * r; S.x[i] += S.vx[i] * dt; S.y[i] += S.vy[i] * dt; S.z[i] += S.vz[i] * dt;
    if (d < 2.2) { S.st[i] = SIT; s.w.vel += 34; S.dz[i] = 1; } } }
/* now and then a few birds pass right in front of you */
function passing(dt, t) { const o = strays; if (!o.on) { if ((o.wait -= dt) > 0) return; o.on = true; o.dir = random() < .5 ? 1 : -1; o.t = 0; o.y = rnd(.10, .55) * H; o.rise = rnd(-.10, .10) * H; for (let i = o.from; i < o.to; i++) { S.dx[i] = -rnd(0, 1.5); S.dy[i] = rnd(-.17, .17) * H; S.sz[i] = rnd(1.7, 4.6) * unit; S.rate[i] = rnd(5, 8); S.dz[i] = rnd(.85, 1.25); } }
  o.t += dt; let alive = false; for (let i = o.from; i < o.to; i++) { const u = (o.t * S.dz[i] + S.dx[i]) / 2.7; if (u < 1.15) alive = true; const px = S.x[i], py = S.y[i]; S.x[i] = o.dir > 0 ? mix(-90, W + 90, u) : mix(W + 90, -90, u); S.y[i] = o.y + S.dy[i] + o.rise * u + sin(u * 5 + S.ph[i]) * 26 * unit; S.vx[i] = o.dir * W * .4; S.vy[i] = (S.y[i] - py) / max(dt, .004); } if (!alive) { o.on = false; o.wait = rnd(14, 30); } }

/* ---- your cursor ---- */
const hand = { x: 0, y: 0, on: false, speed: 0, still: 0, px: 0, py: 0, push: 0, vx: 0 };
addEventListener('pointermove', (e) => { hand.x = e.clientX; hand.y = e.clientY; hand.on = true; hand.still = 0; }); addEventListener('pointerdown', (e) => { hand.x = hand.px = e.clientX; hand.y = hand.py = e.clientY; hand.on = true; hand.still = 0; }); document.documentElement.addEventListener('pointerleave', () => { hand.on = false; }); addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') hand.gone = true; });
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return; const s = slots.find((s) => s.main && s.ch === e.key.toUpperCase()); if (s) s.bird >= 0 && S.st[s.bird] === SIT ? leave(s) : s.bird < 0 && call(s); });      // press a letter and that bird leaves the wire, or comes to it

/* ---- every frame ---- */
let T = 0; const goal = { x: 0, y: 0, roam: 200 };
function move(dt) { T += dt; const t = T; { const v = hypot(hand.x - hand.px, hand.y - hand.py) / dt; hand.speed += (v - hand.speed) * min(1, dt * 9); hand.vx += (((hand.x - hand.px) / dt) - hand.vx) * min(1, dt * 8); hand.px = hand.x; hand.py = hand.y; hand.still += dt; hand.push += ((hand.on ? 1 : 0) - hand.push) * min(1, dt * 5); }
  const lead = hand.on && hand.still < 9, idle = lead ? smooth(1.5, 9, hand.still) : 1; goal.x = lead ? hand.x : W * (.5 + .20 * wave(t * .11, 2)); goal.y = lead ? hand.y : HY * (.46 + .14 * wave(t * .13, 5)); const roam = lead ? mix(min(W, H) * .15, min(W * .30, H * .45), idle) : min(W * .34, H * .6); goal.roam += (roam - goal.roam) * min(1, dt * 1.5);
  for (const f of flocks) { f.steer(dt, t, goal); fly(f, dt, t); } perch(dt, t); passing(dt, t); }
let drawn = 0;
function letters(t) { const { x: X, y: Y, z: Z, vx: VX, vy: VY, sz, ph, rate, sheen, st, slot, calm, fam, rot } = S, cx = W / 2, base = BIRD_SIZE * unit ** .6; let o = 0;
  const first = strays.from; for (let i = 0; i < N; i++) { const close = i >= first; if (close && !strays.on) continue; const z = close ? 0 : Z[i], k = F / max(120, F + z), x = close ? X[i] : cx + (X[i] - cx) * k, y = close ? Y[i] : HY + (Y[i] - HY) * k; if (x < -60 || x > W + 60 || y < -60 || y > H) continue;
    let size = base * sz[i] * k, g, turn, al, sh = 0; const f = FAM[fam[i]];
    if (st[i] === SIT || (st[i] === DOWN && slot[i] >= 0 && hypot(X[i] - slots[slot[i]].x, Y[i] - slots[slot[i]].w.ya) < 0)) { const s = slots[slot[i]]; size = s.size; g = key(s.ch); turn = 0; al = 1; rot[i] = 0; }
    else { const v = hypot(VX[i], VY[i]) + 30, beat = t * rate[i] + ph[i], rest = sin(t * .9 + ph[i] * 2.3) > .1, dark = close ? 0 : max(0, calm[i]), landing = st[i] === DOWN && calm[i] >= 0; let u = beat - floor(beat); const j = dark > .45 ? 0 : (rest && !landing && !close) ? (ph[i] * 7 | 0) % 2 : u < .34 ? 0 : u < .5 ? 1 : u < .84 ? 2 : 1; g = f[j];
      if (st[i] === DOWN) { const s = slots[slot[i]], d = hypot(X[i] - s.x, Y[i] - wireY(s.w, s.x)); size = mix(s.size, size, smooth(0, 130, d)); if (d < 16) g = key(s.ch); }
      const want = VY[i] / v * tanh(VX[i] / 60) * 1.15; rot[i] += (want - rot[i]) * .25; turn = rot[i]; size *= 1 + .30 * dark; al = close ? .95 : clamp(mix(.98, .34, smooth(100, 1900, z)) * (1 - .42 * S.far[i]) + .2 * dark); sh = close ? .45 : .24 * dark; }
    out[o++] = x; out[o++] = y; out[o++] = size; out[o++] = turn; out[o++] = g; out[o++] = al; out[o++] = sh; out[o++] = sheen[i]; }
  drawn = o / 8; wireAt = drawn; const dash = key('-'), under = key('_'); for (const w of wires) { const s = sqrt(w.s0 * w.s1), step = max(1.6, 4.6 * unit * min(s, 1.6)), n = ceil(abs(w.xa - w.xb) / step), al = w.back ? .34 : clamp(.35 + s * .9, .3, .92); for (let j = 0; j <= n; j++) { const u = j / n, x = mix(w.xb, w.xa, u); if (x < -10 || x > W + 10 || o >= out.length - 8) continue; const y = wireY(w, x), sl = (w.ya - w.yb + (w.sag + w.dip) * 4 * (1 - 2 * u)) / (w.xa - w.xb), size = max(3.4, 10 * unit * mix(w.s1, w.s0, u)); out[o++] = x; out[o++] = y; out[o++] = min(size, 15 * unit); out[o++] = Math.atan(sl); out[o++] = dash; out[o++] = al; out[o++] = 0; out[o++] = 0; } }
  return o / 8; }
function paint(t) { const n = letters(t); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.bindBuffer(gl.ARRAY_BUFFER, birdBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, out, 0, n * 8);
  const birds = (a, b) => { gl.useProgram(birdsP.p); gl.uniform2f(birdsP.u.win, W, H); gl.uniform1f(birdsP.u.dpr, dpr); gl.uniform3fv(birdsP.u.ink, INK); gl.bindVertexArray(birdVAO); gl.drawArrays(gl.POINTS, a, b); };
  birds(wireAt, n - wireAt); gl.useProgram(fieldP.p); gl.uniform2f(fieldP.u.win, W, H); gl.uniform1f(fieldP.u.dpr, dpr); gl.uniform1f(fieldP.u.t, t); gl.uniform1f(fieldP.u.wind, WIND); gl.uniform4f(fieldP.u.hand, hand.x, hand.y, hand.push, clamp(hand.vx / 900, -1, 1)); { const f = flocks[0], p = f.P[10], k = F / (F + max(-300, p.z)); gl.uniform3f(fieldP.u.pass, W / 2 + (p.x - W / 2) * k, 0, smooth(HY - 190 * unit, HY - 50 * unit, HY + (p.y - HY) * k)); } gl.bindVertexArray(fieldVAO); gl.drawArrays(gl.POINTS, 0, fieldN); birds(0, wireAt); }
function size() { const w = innerWidth, h = innerHeight; if (w === W && h === H && dpr === min(2, devicePixelRatio || 1)) return; W = w; H = h; dpr = min(2, devicePixelRatio || 1); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); HY = H * HORIZON; land(); hatch(); if (!window.STILL) for (let i = 0; i < 40; i++) move(1 / 30); }
size(); addEventListener('resize', size); canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => location.reload());
window.starlings = { S, GIANT, goal, look: () => [W, H, HY, unit, dpr], SHAPES, hand, move, paint, get flocks() { return flocks; }, get slots() { return slots; }, get strays() { return strays; }, get wires() { return wires; }, get n() { return [N, fieldN, wireN, drawn]; }, get T() { return T; }, FLY, DOWN, SIT, send, leave };
let last = performance.now(); const loop = (now) => { let dt = min(.05, max(.001, (now - last) / 1000)); last = now; if (dt > .026) { move(dt / 2); move(dt / 2); } else move(dt); paint(T); requestAnimationFrame(loop); }; if (!window.STILL) requestAnimationFrame(loop);
})();
