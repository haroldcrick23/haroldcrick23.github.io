/* ============================================================
   DESIGNS
   One style: everything is made of folded bands. A band has one
   hard edge and one fade, from dark to light, like pleated paper
   wrapped around the eye. The pupil stays black, everything keeps
   flowing outward or around, and each blink carries a color over
   from the one before.

   To leave a design out, delete its name from FORMS.
   To start with one, add its name to the link: eye.html#spiral
   ============================================================ */
const FORMS = ['tunnel', 'spiral', 'aperture', 'dials', 'counter', 'ripple', 'poles', 'polygon', 'liquid', 'facets', 'beads', 'globe', 'swell', 'fan'];

/* deep, two colors, pale, and a guest. Neighbors in this list share a color, and blinks walk along it */
const PALETTES = [
  '2A0710 D7263D FF7A3D FFE6C9 1B4DFF',
  '0A0F3C 1B4DFF 74BCFF F4F1E6 FF7A3D',
  '06281F 0F8B5F B9F24A F6FBD8 74BCFF',
  '1C1B0A 8E8A14 EDEB2F FFFDE6 FF5FA8',
  '3B0A2E D81E7A FF9EC7 FFF0EC EDEB2F',
  '1B1140 5F46D8 C3B1FF FFF6E0 FF9EC7',
  '3A1503 E85D04 FFB627 FFF3D6 C3B1FF',
  '080808 4C4B48 B8B5AC F6F3EA E85D04',
  '04222B 0E7C86 7FD8D4 F4F6EA F03A2E',
  '22060A 951D2D F4A79D FBEFE6 7FD8D4',
  '141B0E 55722F DCC78C F8F2DF 8FC7F2',
  '0C2044 3E7CB8 F7A6C4 FFF4E8 55722F'
].map((p) => p.split(' ').flatMap((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)));

const SHARED = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; out vec4 o; uniform float T, E, px; uniform vec4 A, B; uniform vec3 C[5];
#define PI 3.14159265
#define TAU 6.2831853
#define sm smoothstep
mat2 rot(float a) { float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
float h1(float n) { return fract(sin(n * 91.345) * 47453.545); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }

/* color: mixed the way the eye expects, so the fades stay clean */
vec3 lab(vec3 c) { c = pow(c, vec3(2.2)); vec3 l = pow(mat3(.4122, .2119, .0883, .5363, .6807, .2817, .0514, .1074, .6300) * c, vec3(1. / 3.)); return mat3(.2105, 1.9780, .0259, .7936, -2.4286, .7828, -.0041, .4506, -.8087) * l; }
vec3 rgb(vec3 c) { vec3 l = mat3(1., 1., 1., .3963, -.1056, -.0895, .2158, -.0639, -1.2915) * c; l = l * l * l; return pow(clamp(mat3(4.0767, -1.2684, -.0042, -3.3077, 2.6098, -.7034, .2309, -.3414, 1.7077) * l, 0., 1.), vec3(1. / 2.2)); }
vec3 fade(float x, float guest) {                          // the one gradient everything uses
  x = clamp(x, 0., 1.); vec3 a = lab(C[0]), b = lab(guest > .5 ? C[4] : C[1]), c = lab(guest > .5 ? C[4] : C[2]), d = lab(C[3]); if (guest > .5) { b = mix(a, b, .72); }
  return rgb(x < .38 ? mix(a, b, sm(0., 1., x / .38)) : x < .74 ? mix(b, c, (x - .38) / .36) : mix(c, d, sm(0., 1., (x - .74) / .26))); }
float N_ = 4.;                                             // bands per turn, so colors meet up where a turn closes
float odd(float i) { return B.x < .40 ? 0. : B.x < .68 || mod(N_, 4.) > .5 ? step(.5, mod(i, 2.)) : step(2.5, mod(i, 4.)); }      // which bands take the guest color
float slope(float f) { vec2 d = vec2(dFdx(f), dFdy(f)); d -= floor(d + .5); return length(d) + 1e-4; }
vec3 band(float f) { float w = slope(f), i = floor(f), x = f - i; vec3 c = mix(fade(1., odd(i - 1.)), fade(x, odd(i)), clamp(x / w, 0., 1.)); return mix(c, fade(.5, 0.), sm(.35, .9, w)); }
float cut(float d) { return clamp(.5 - d / px, 0., 1.); }
float way() { return A.w > .5 ? 1. : -1.; }
float bloom() { return 1. - exp(-T * 2.6) * cos(T * 2.2); }                                                          // how each design unfolds as the lids lift
vec3 form(vec2 p);
void main() {
  vec2 p = vec2(uv.x * 2. - 1., 1. - uv.y * 2.) * E; float r = length(p); if (r > E) { o = vec4(C[1], 1.); return; }
  vec3 c = form(p); float pr = .335 + .012 * sin(T * 1.1);
  c *= .55 + .45 * sm(pr, pr + .30, r); c = mix(c, vec3(.012), cut(r - pr)); o = vec4(c, 1.);                          // the pupil, and the shadow it sits in
}
`;

const SHADED = {
  /* bowls inside bowls */
  tunnel: `vec3 form(vec2 p) {
    float q = mix(.70, .80, A.x), fl = T * .34, k = fract(fl), id = floor(fl); vec2 d = vec2(cos(T * .22 * way() + A.y * TAU), sin(T * .22 * way() + A.y * TAU)); vec3 c = fade(.5, 0.); float b = bloom();
    for (float i = 0.; i < 17.; i++) { float R = 6.4 * pow(q, i - k + 1.), n = i - id; if (R < .30) break; vec2 o_ = d * R * .20 * b * sin(1.2 + .30 * T); vec2 v = p - o_ * sm(.3, 1.2, R); float s = mod(n, 2.) < .5 ? 1. : -1.; float x = .5 + .5 * s * dot(v, rot(.5) * d) / R; c = mix(c, fade(x, odd(floor(n / 2.))), cut(length(v) - R)); } return c; }`,

  /* one long turn */
  spiral: `vec3 form(vec2 p) {
    float r = length(p), a = atan(p.y, p.x), n = 2. * floor(1. + A.x * 2.99); N_ = n; float k = mix(.9, 2.6, A.y) * way() * bloom(); return band((a / TAU) * n + log(r) * k * (1. + .12 * sin(T * .4)) - T * .30); }`,

  /* a shutter that never quite closes */
  aperture: `vec3 form(vec2 p) {
    float r = length(p), n = 2. * floor(3. + A.x * 2.99), ro = .335 + .26 * (.5 - .5 * cos(T * .75)) * bloom(); N_ = n; vec2 q = p; if (way() < 0.) q.x = -q.x; float a = atan(q.y, q.x); float in_ = acos(clamp(ro / max(r, ro), 0., 1.)); vec3 c = band((a - in_) * n / TAU + T * .10); float s = sqrt(max(r * r - ro * ro, 0.)); c *= .62 + .38 * sm(0., .55, s);
    vec3 under = fade(.12 + .55 * r, 0.); return mix(c, under, cut(r - ro)); }`,

  /* rings that turn against each other and lock */
  dials: `vec3 form(vec2 p) {
    float r = length(p), a = atan(p.y, p.x), w = mix(.26, .40, A.x), i = floor((r - .335) / w), e = min(fract((r - .335) / w), 1. - fract((r - .335) / w)) * w; float n = floor(1. + A.y * 2.99); float t = T * .42 + h1(i) * .6, st = floor(t), turn = st + sm(.0, .62, fract(t)); float s = mod(i, 2.) < .5 ? 1. : -1.; float f = a / TAU * n * s + turn * .25 * (1. + mod(i, 3.)) + i * .19 * bloom(); if (r < .335) return fade(0., 0.); float g = odd(i) ; float W = slope(f), x = fract(f); vec3 c = mix(fade(1., g), fade(x, g), clamp(x / W, 0., 1.)); return c * mix(.45, 1., sm(0., .035, e)); }`,

  /* stripes that change their mind at every ring */
  counter: `vec3 form(vec2 p) {
    float r = length(p); vec3 c = vec3(0); float a0 = A.x * PI; float m = mix(2.0, 3.6, A.y); for (float i = 0.; i < 4.; i++) { float R = i < 1. ? 9. : i < 2. ? mix(1.8, 2.1, A.z) : i < 3. ? 1.22 : .74; vec2 q = rot(a0 + i * (PI / 2.) * bloom() + (i < .5 ? 0. : way() * T * .10 * (mod(i, 2.) < .5 ? 1. : -1.))) * p; vec3 s = band(q.x * m * (1. + .22 * i) - T * .28 * (mod(i, 2.) < .5 ? 1. : -1.)); s *= mix(1., .55 + .45 * sm(0., .22, R - r), step(.5, i)); c = mix(c, s, cut(r - R)); } return c; }`,

  /* rings with a pulse */
  ripple: `vec3 form(vec2 p) {
    float r = length(p), a = atan(p.y, p.x) + T * .06 * way(), n = floor(4. + A.x * 5.99), k = (.10 + .16 * A.y) * bloom(); float s = pow(.5 + .5 * cos(a * n), mix(.6, 1.6, A.z)); float R = r / (1. + k * 2. * (s - .5) * sm(.2, 1.3, r)); return band(R * mix(2.0, 3.0, B.y) - T * .32); }`,

  /* lines of force, from the pupil to the corners of the eye */
  poles: `vec3 form(vec2 p) {
    vec2 c = vec2(mix(2.5, 3.1, A.x), 0.) , p1 = p - c, p2 = p + c; float im = atan(p.y, p.x) - .5 * (atan(p1.y, -p1.x) * -1. + PI) - .5 * atan(p2.y, p2.x), re = log(length(p) + 1e-4) - .5 * log(length(p1) + .02) - .5 * log(length(p2) + .02); float n = 4. * floor(2. + A.y * 2.99); float k = (A.z - .5) * 3.4 * bloom(); return band(im * n / TAU + re * k - T * .22); }`,

  /* the same shape, turned a little each time */
  polygon: `vec3 form(vec2 p) {
    float n = floor(3. + A.x * 3.99), q = mix(.78, .85, A.y), fl = T * .30, k = fract(fl), id = floor(fl); vec3 c = fade(.5, 0.); float tw = (.16 + .16 * sin(T * .35 + A.z * 6.)) * way() * bloom();
    for (float i = 0.; i < 24.; i++) { float j = i - k + 1., R = 9.5 * pow(q, j), m = i - id; if (R < .32) break; vec2 v = rot(j * tw + id * -tw * 0. + T * .04) * p; float a = atan(v.y, v.x), sec = TAU / n; a = mod(a + sec * .5, sec) - sec * .5; vec2 w = length(v) * vec2(cos(a), abs(sin(a))); float h = R * cos(PI / n), rd = R * .16; vec2 e = vec2(w.x - h + rd, w.y - (h - rd) * tan(PI / n)); float d = length(vec2(max(e.x, 0.), max(e.y, 0.))) + min(max(e.x, e.y), 0.) - rd; float s = mod(m, 2.) < .5 ? 1. : -1.; float x = .5 + .5 * s * dot(p, vec2(.76, .65)) / R; c = mix(c, fade(x, odd(floor(m / 2.))), cut(d)); } return c; }`,

  /* poured */
  liquid: `vec3 form(vec2 p) {
    float t = T * .10; vec2 q = p * mix(.42, .60, A.x) + B.zw * 40.; vec2 w = vec2(ns(q + t), ns(q + 7.3 - t)); float f = ns(q * .8 + 2.1 * w * bloom() + t * .7) ; return band(f * mix(3.6, 5.2, A.y) + length(p) * mix(.9, 1.4, A.z) - T * .24); }`,

  /* folded into points, over and over */
  facets: `vec3 form(vec2 p) {
    float r = length(p), a = atan(p.y, p.x) + T * .05 * way(), n = floor(9. + A.x * 7.99), q = mix(1.30, 1.46, A.y), fl = T * .26, k = fract(fl), id = floor(fl); 
    for (float j = -2.; j < 11.; j++) { float m = j - id, R = .52 * pow(q, j + k); float u = fract(a * n / TAU + .5 * mod(m, 2.)) * 2. - 1.; float tip = R * (1. - .40 * bloom() * pow(abs(u), mix(.92, 1.15, A.z))); float base = R / q * .56; if (r < tip + px * .5) { float x = (r - base) / (tip - base); float side = u > 0. ? .20 : -.12; vec3 c = fade(clamp(x * .92 + side * (1. - x * .5), 0., 1.), odd(m)); vec2 dd = vec2(tip - r, 0.); return c * mix(.5, 1., sm(0., px * 1.6, tip - r)); } } return fade(.3, 0.); }`,

  /* a field of half moons */
  beads: `vec3 form(vec2 p) {
    float r = length(p), a = atan(p.y, p.x), n = floor(12. + A.x * 9.99), k = n / TAU, tw = (A.y - .5) * 1.2 * bloom(); vec2 g = vec2(a * k + log(r) * k * tw * .4, log(r) * k / .866 - T * .42); float row = floor(g.y); float best = 9.; vec2 loc = vec2(0); float id = 0.;
    for (float i = -1.; i < 2.; i++) { float R = row + i; float x = g.x + .5 * mod(R, 2.); float cx = floor(x) + .5; vec2 v = vec2(x - cx, (g.y - R - .5) * .866); float d = length(v); if (d < best) { best = d; loc = v; id = R; } }
    float rad = .47 + .02 * sin(T * 1.4 + id); vec2 L = normalize(vec2(.55, .85)); float ang = T * .5 * way() + id * .55; float x = .5 + .5 * dot(loc, vec2(cos(ang), sin(ang))) / rad; vec3 bg = fade(.04, 0.) * .7; float w = px * k / max(r, .05); return mix(bg, fade(x, odd(id)), clamp(.5 - (best - rad) / w, 0., 1.)); }`,

  /* the whole eye turning */
  globe: `vec3 form(vec2 p) {
    float r = length(p), th = r / 2.5; vec3 d = vec3(p / max(r, 1e-4) * sin(th), cos(th)); float tl = mix(.5, 1.25, A.x) * bloom(); d.yz = rot(tl) * d.yz; d.xy = rot(A.y * TAU) * d.xy; float lon = atan(d.x, d.y), lat = asin(clamp(d.z, -1., 1.)); float n = 2. * floor(5. + A.z * 4.99); N_ = n; return band(lon * n / TAU + lat * mix(-1.6, 1.6, B.y) - T * .30); }`,

  /* straight lines, pushed from behind */
  swell: `vec3 form(vec2 p) {
    float a0 = A.x * PI; vec2 q = rot(a0) * p; float r = length(p), b = bloom() * (1. + .10 * sin(T * .9)); float push = exp(-r * r * mix(.45, .9, A.y)); q *= 1. - .62 * push * b; q.x += .22 * sin(q.y * 1.3 + T * .4) * (1. - push); return band(q.x * mix(2.0, 3.0, A.z) - T * .26); }`,

  /* wheels within wheels */
  fan: `vec3 form(vec2 p) {
    float r = length(p), a = atan(p.y, p.x), n = 2. * floor(4. + A.x * 4.99); N_ = n; float i = r < .78 ? 0. : r < 1.35 ? 1. : r < 2.2 ? 2. : 3.; float e = i < 1. ? .78 - r : i < 2. ? min(r - .78, 1.35 - r) : i < 3. ? min(r - 1.35, 2.2 - r) : r - 2.2; float s = mod(i, 2.) < .5 ? 1. : -1.; vec3 c = band(s * a * n / TAU + s * r * (A.y - .5) * 2.2 * bloom() + T * .16 * way() * (1. + .3 * i) + i * .5); return c * mix(.5, 1., sm(0., .05, e)); }`
};
