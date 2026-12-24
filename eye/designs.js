/* ============================================================
   DESIGNS
   The eye is paper. Everything on it is printed: small symbols on
   a grid in three sizes, cyan, magenta and yellow overlapping a
   little out of register, and a pupil built from heavy black ones.
   Waves keep rolling out from the pupil, and every symbol a wave
   touches turns into the next one.

   To leave an arrangement out, delete its name from FORMS.
   To start with one, add its name to the link: eye.html#spiral
   ============================================================ */
const FORMS = ['rings', 'spiral', 'petals', 'diamond', 'blocks', 'rows', 'columns', 'waves', 'clouds', 'quilt', 'cross', 'fan'];

const PAPER = 'E6E1CE', INKS = ['12A2C6', 'D6126C', 'ECE31C', '24211F'];       // paper; cyan, magenta, yellow, black

/* the symbols: open shapes that frame, small ones that sit inside, and those strong enough to carry the black */
const FRAMES = [2, 3, 4, 6, 7, 10, 11, 12, 15, 17, 19], HEARTS = [0, 1, 5, 9, 13, 14, 16, 18, 20, 22, 23], HEAVY = [3, 5, 6, 8, 9, 11, 2, 4, 1, 12, 16];

function deal(k) {                                             // makes up one design
  const r = Math.random, pick = (a) => a[Math.floor(r() * a.length)], some = (a, n) => a.map((v) => [r(), v]).sort((x, y) => x[0] - y[0]).slice(0, n).map((x) => x[1]);
  const lead = pick([0, 0, 1, 1, 2]), pairs = [[0, 1], [1, 2], [2, 0], [1, 0], [2, 1], [0, 2]], frames = some(FRAMES, 6), hearts = some(HEARTS, 6), S = [];
  for (let i = 0; i < 6; i++) { let p = pick(pairs); if (r() < .45) p = [lead, pick([0, 1, 2].filter((v) => v !== lead))]; const plain = r() < .30; S.push(plain ? pick([...HEARTS, ...FRAMES]) : frames[i], p[0], plain && r() < .5 ? -1 : hearts[i], p[1]); }
  const black = some(HEAVY, 6), D = []; for (let i = 0; i < 3; i++) D.push(black[i * 2], black[i * 2 + 1], pick([0, 1, 1, 2]), r() < .5 ? 1 : 0);
  return { k, form: FORMS.indexOf(k), S, D, A: [r(), r(), r(), r()], B: [r(), r(), r(), r()], ...pick([{ size: .46, reach: 1 }, { size: .52, reach: 2 }, { size: .52, reach: 9 }, { size: .60, reach: 9 }, { size: .68, reach: 9 }, { size: .80, reach: 9 }]), pupil: pick([0, 0, 1, 2]) };
}

const hex = (h) => [0, 2, 4].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4)).join();
const PRINT = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; out vec4 o; uniform float T, E, px, size, reach; uniform int form, pupil; uniform vec4 A, B, S[6], D[3];
#define TAU 6.2831853
#define sm smoothstep
const vec3 PAPER = vec3(${hex(PAPER)}), INK[4] = vec3[4](${INKS.map((h) => `vec3(${hex(h)})`).join()});
const vec2 SLIP[4] = vec2[4](vec2(.014, -.007), vec2(-.012, .008), vec2(.004, .015), vec2(0.));      // how far out of register each ink prints
mat2 rot(float a) { float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .10312); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
float box(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }

/* one symbol inside a square from -1 to 1; below zero is ink. w is the weight of the line */
float symbol(int g, vec2 v, float w) {
  vec2 a = abs(v), d = a.x > a.y ? a : a.yx, u = abs(rot(.7853982) * v); vec2 e = u.x > u.y ? u : u.yx; float r = length(v), an = atan(v.y, v.x);
  if (g == 0) return max(d.y - w * .5, d.x - .90);                                                            // plus
  if (g == 1) return min(max(d.y - w * .45, d.x - .70), length(d - vec2(.74, 0.)) - w * 1.25);               // plus with balls
  if (g == 2) return min(max(e.y - w * .5, e.x - .92), length(e - vec2(.96, 0.)) - w * 1.25);                // x with balls
  if (g == 3) { vec2 l = abs(fract(vec2(v.x + v.y, v.x - v.y) / .80 + .5) - .5) * .80 * .7071; float m = max(min(l.x, l.y) - w * .42, max(a.x, a.y) - .66); return min(m, length(e - vec2(.97, 0.)) - w * 1.15); }      // lattice
  if (g == 4) { float s = max(.93 - length(a - 1.), d.x - .94); return max(s, -(s + w * .75)); }            // star, open
  if (g == 5) return max(.86 - length(a - 1.), d.x - .92);                                                    // star
  if (g == 6) return abs(r - .72) - w * .6;                                                                    // ring
  if (g == 7) return abs(r - .76 - .055 * cos(an * 12.)) - w * .45;                                           // scalloped ring
  if (g == 8) return max(r - .80 - .075 * cos(an * 10.), .36 - r);                                            // gear
  if (g == 9) return min(max(d.y - w * .42, d.x - .92), max(e.y - w * .42, e.x - .92));                      // asterisk
  if (g == 10) { float s = mod(an + TAU / 16., TAU / 8.) - TAU / 16.; return length(r * vec2(cos(s), sin(s)) - vec2(.76, 0.)) - w * 1.05; }      // ring of dots
  if (g == 11) return max(abs(r - .70) - w * .85, w * .95 - d.y);                                             // ring in four pieces
  if (g == 12) return min(min(box(a - vec2(.74, .30), vec2(.13, .16)), box(a - vec2(.30, .74), vec2(.16, .13))), box(a - vec2(.56, .56), vec2(.13)));      // stepped corners
  if (g == 13) return min(min(max(a.y - w * .4, a.x - .72), length(a - vec2(.76, 0.)) - w * 1.1), (a.x / .42 + a.y / .26 - 1.) * .22);                      // bow tie
  if (g == 14) return min(r - w * 1.5, abs(r - .46) - w * .5);                                                // target
  if (g == 15) return abs((a.x + a.y - .90) * .7071) - w * .55;                                               // diamond
  if (g == 16) return max(length(e - vec2(.46, .36)) - .60, length(e - vec2(.46, -.36)) - .60) ;             // four leaves
  if (g == 17) return max(max(r - .84, w * 1.3 - a.x), -(max(r - .84, w * 1.3 - a.x) + w * 1.0));            // two halves
  if (g == 18) { vec2 q = v; for (int i = 0; i < 4; i++) { if (q.x > 0. && q.y >= 0.) break; q = vec2(q.y, -q.x); } return max(max(q.x - .78, (q.y - q.x) * .7071), -q.y); }      // pinwheel
  if (g == 19) { float l = max(length(v - vec2(0., .62)), length(v + vec2(0., .62))) - 1.10; return min(abs(l) - w * .5, r - w * 1.35); }                    // an eye
  if (g == 20) return max(a.y - .70, min(a.x, abs(a.x - .48)) - w * .6);                                      // three bars
  if (g == 22) return r - w * 1.9;                                                                             // dot
  if (g == 23) return min(max(d.y - w * .5, d.x - .46), length(e - vec2(.60, 0.)) - w * .8);                 // small plus and four dots
  return 9.; }

/* which symbol goes where. Neighbors with the same whole number share one, and the numbers drift outward */
float plan(vec2 c) {
  float r = length(c), a = atan(c.y, c.x), n = floor(3. + A.x * 3.99), z = mix(1.5, 2.6, A.y), w = A.z > .5 ? 1. : -1., f;
  if (form == 0) f = r * z; else if (form == 1) f = a / TAU * 6. * w + r * z * .8; else if (form == 2) f = r * z * .8 + 1.1 * cos(a * n);
  else if (form == 3) f = (abs(c.x) + abs(c.y)) * z * .8; else if (form == 4) f = max(abs(c.x), abs(c.y)) * z; else if (form == 5) f = abs(c.y) * z * 1.5 + floor(abs(c.x) * .8) * 2.;
  else if (form == 6) f = abs(c.x) * z * 1.1; else if (form == 7) f = r * .6 + c.y * z * .8 + sin(c.x * 2.4 + A.w * 6.) * .9; else if (form == 8) f = ns(c * mix(.8, 1.5, A.y) + B.xy * 50.) * 9.;
  else if (form == 9) { vec2 m = floor(abs(c) / size + .01); f = floor(h2(vec2(max(m.x, m.y), min(m.x, m.y)) + B.xy * 90.) * 6.) + r * .5; }
  else if (form == 10) f = min(abs(c.x), abs(c.y)) * z * 1.6 + r * .4; else f = floor((a / TAU + .5) * n * 2. + .001) * 2. * w + r * .7;
  return f - T * .24; }
float dark(vec2 c) { float r = pupil == 1 ? max(abs(c.x), abs(c.y)) * 1.12 : pupil == 2 ? (abs(c.x) + abs(c.y)) * .80 : length(c); return r - (.46 + .035 * sin(T * .8)); }       // the pupil
float edge(vec2 c) { return length(c) - (reach < 1.5 ? 1.14 : reach < 3. ? 1.0 + 1.7 * ns(vec2(atan(c.y, abs(c.x)) * 1.5 + B.x * 40., 3.)) : 20.); }       // where the color stops
vec3 press(vec3 c, float d, float w, int ink, float k) { return c * mix(vec3(1.), INK[ink], clamp(.5 - d / w, 0., 1.) * k); }

void main() {
  vec2 p = vec2(uv.x * 2. - 1., 1. - uv.y * 2.) * E; vec3 col = PAPER; float s = size; vec2 id = floor(p / s), c = (id + .5) * s; float lv = 0.;
  for (int i = 0; i < 2; i++) {                                                   // split the square where shapes end, and here and there
    float near = min(abs(dark(c)), abs(edge(c))), h = h2(id + float(i) * 37. + B.zw * 70.); if (near > s * .50 && h > (i < 1 ? mix(.12, .55, A.w) : .14) && !(dark(c) < .10 && s > .31)) break; s *= .5; id = floor(p / s); c = (id + .5) * s; lv += 1.; }
  if (edge(c) < 0.) {
    float h = h2(id + 5. + lv * 11.), ink_ = dark(c), f = ink_ < 0. ? T * .30 + h * 7. : plan(c) + h * .45, lvl = floor(f), x = fract(f); int L = int(mod(lvl, 6.));      // color changes in waves, black one at a time
    float turn = sm(0., .05, x) * sm(0., .05, 1. - x); float come = clamp(T * 2.6 - length(c) * .55 - h * .35, 0., 1.); come = come * come * (3. - 2. * come); float grow = turn * come;
    if (grow > .02) {
      vec2 v = rot((1. - turn) * 1.6 * (mod(lvl, 2.) < .5 ? 1. : -1.) + (1. - come) * 1.2) * (p - c) / (s * .5) / (.93 * mix(.35, 1., grow)); float w = px / (s * .5) * 1.1, ink = grow * (.90 + .10 * ns(p * 60.));
      if (ink_ < 0.) { vec4 g = D[int(mod(lvl, 3.))]; col = press(col, symbol(int(g.x), v * .97, .40), w, int(g.z), ink * .95); col = press(col, symbol(int(g.x), v - SLIP[1] * .5 / s, .36), w, 3, ink * .95); col = press(col, symbol(int(g.y), v + SLIP[0] * .5 / s, .36), w, 3, ink * .90); }
      else { vec4 g = S[L]; float wt = lv < .5 ? .165 : lv < 1.5 ? .195 : .24; int i1 = int(g.y), i2 = int(g.w); col = press(col, symbol(int(g.x), v - SLIP[i1] * 2. / s, wt), w, i1, ink * (lv > 1.5 ? .80 : 1.)); if (g.z >= 0. && lv < 1.5) col = press(col, symbol(int(g.z), (v - SLIP[i2] * 2. / s) * (g.x > 20. ? 1. : 1.28), wt * 1.25), w * 1.28, i2, ink); }
    } }
  o = vec4(col, 1.);
}
`;
