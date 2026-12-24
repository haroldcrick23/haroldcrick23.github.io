/* ============================================================
   DESIGNS
   Black and white only. Two kinds of picture take turns:

   FIGURES  ink bursts and line drawings, alive in 3D, that grow out
            of the pupil and turn (drawn by the graphics card)
   PLATES   hard cuts to something still: a moon, branches from
            James's own films, stems, a numeral that counts the
            blinks, a camcorder stamp with the visitor's real time

   Every blink is a cut. While the eyes are open, a short burst of
   cuts comes through now and then: positive to negative, chunky
   pixels, torn tape. Never more than three flashes in any second,
   which keeps it safe for people who are sensitive to strobes.

   To leave one out, delete its name from FIGURES or PLATES.
   To start with one, add its name to the link: eye.html#moon
   ============================================================ */
/* ------------------------------------------------------------
   THE FIGURES. Each one is a cloud of particles strung along
   lines in space, turning around the pupil. Sharp in the middle,
   out of focus toward the corners of the eye.
   ------------------------------------------------------------ */
const FIGURES = ['star', 'spine', 'globe', 'cage', 'web', 'lens', 'orbit', 'thistle'];
const INK = `#version 300 es
precision highp float; precision highp int;
uniform int kind; uniform float T, E, grow, dots, seed; uniform vec4 A, B; uniform mat3 turn; out float amount; out float soft;
#define TAU 6.2831853
uint s_; float rnd() { s_ = s_ * 747796405u + 2891336453u; uint w = ((s_ >> ((s_ >> 28u) + 4u)) ^ s_) * 277803737u; w = (w >> 22u) ^ w; return float(w >> 8u) / 16777216.; }
void roll(uint a, uint b) { s_ = a * 1597334673u ^ b * 3812015801u ^ uint(seed); rnd(); rnd(); }
vec3 ball() { float z = rnd() * 2. - 1., a = rnd() * TAU, r = sqrt(1. - z * z); return vec3(r * cos(a), r * sin(a), z); }
vec3 bell() { return ball() * sqrt(-2. * log(max(rnd(), 1e-6))) * .6; }
void main() {
  uint id = uint(gl_VertexID); roll(id, 77u); float u = rnd(), v = rnd(), w = rnd(), q = rnd(); vec3 fuzz = bell(); vec3 p; float heavy = 1., out_ = step(.72, q);      // a quarter of them are turned inside out, which makes the big sweeping curves
  if (kind == 0 || kind == 7) {                                                       // a burst: many lines through one point, a few much stronger than the rest
    float n = kind == 0 ? mix(60., 150., A.x) : 420.; uint L = uint(n * pow(u, kind == 0 ? 2.4 : 1.2)); roll(L, 5u); vec3 d = ball(); if (A.y > .55 && kind == 0) d.z *= .25; d = normalize(d); float len = (kind == 0 ? mix(.5, 6., pow(rnd(), 1.7)) : mix(.75, 1.9, rnd())) * (L < 7u && kind == 0 ? 2.2 : 1.); float k = floor(v * 9.), node = rnd() * .3 + k / 9. + .1 * rnd();
    float t = pow(v, kind == 0 ? 2.0 : .75); if (w < .30) t = clamp(node + fuzz.x * .012, 0., 1.); p = d * t * len + fuzz * (.004 + .010 * t * len) * (w < .30 ? 2. : 1.); if (kind == 7) { p += d * .22; heavy = .8 + 1.6 * step(.93, t); } out_ = 0.; }
  else if (kind == 1) {                                                                 // a spine, with spikes at its joints
    float k = floor(u * 11.); roll(uint(k), 9u); float s = k < 1. ? 0. : (mod(k, 2.) < 1. ? 1. : -1.) * (floor((k + 1.) / 2.) + .5 * rnd()) * .46; roll(id, 31u); float a = rnd();
    if (w < .40) { p = vec3((v * 2. - 1.) * 5., fuzz.yz * .035 * (.3 + 4. * rnd() * rnd())); heavy = .55; } else { roll(uint(k) * 40u + uint(a * 22.), 13u); vec3 d = ball(); d.x *= .22; d = normalize(d); float l = mix(.15, 1.15, pow(rnd(), 2.)); p = vec3(s, 0., 0.) + d * l * pow(v, 1.8) + fuzz * .006; heavy = 1.3; } }
  else if (kind == 2) {                                                                 // a globe with lines struck through it
    if (w < .50) { uint L = uint(u * 13.); roll(L, 3u); vec3 n = ball(), a = normalize(cross(n, vec3(.3, .9, .2))), b = cross(n, a); float t = v * TAU; p = (a * cos(t) + b * sin(t)) * (L < 4u ? 1.35 : 1.35 * sqrt(max(.1, rnd()))) + fuzz * .006; } else if (w < .82) { roll(uint(u * 26.), 21u); vec3 a = ball() * 1.35, b = ball() * 1.35; p = mix(a, b, v) + fuzz * .006; } else { p = fuzz * .9; heavy = .35; } }
  else if (kind == 3) {                                                                 // a cage: corners joined to corners
    float n = floor(3. + A.x * 3.99); uint L = uint(u * 30.); roll(L, 41u); float i = floor(rnd() * n * 2.), j = L < uint(n * 3.) ? 0. : floor(rnd() * n * 2.); if (L < uint(n * 3.)) { float l = float(L); i = l < n * 2. ? l : l - n * 2.; j = l < n ? mod(l + 1., n) : l < n * 2. ? n + mod(l - n + 1., n) : l - n; }
    float ai = mod(i, n) / n * TAU, aj = mod(j, n) / n * TAU, h = mix(.45, 1.0, A.z); vec3 a = vec3(cos(ai), i < n ? h : -h, sin(ai)), b = vec3(cos(aj), j < n ? h : -h, sin(aj)); roll(id, 43u); float t = w < .16 ? step(.5, v) : v; p = mix(a, b, t) * 1.12 + fuzz * (w < .16 ? .03 : .006); }
  else if (kind == 4) {                                                                 // loose threads
    uint L = uint(u * mix(16., 34., A.x)); roll(L, 51u); vec3 a = ball() * mix(.9, 2.2, rnd()), b = ball() * mix(.9, 2.2, rnd()), c = ball() * 1.4; p = mix(mix(a, c, v), mix(c, b, v), v) + fuzz * .007; if (w < .12) { p = (w < .06 ? a : b) + fuzz * .04; } }
  else if (kind == 5) {                                                                 // a lens: arcs from one corner of the eye to the other
    uint L = uint(u * 30.); roll(L, 61u); float a = rnd() * TAU, b = mix(.10, 1.05, pow(rnd(), .8)), x = v * 2. - 1.; float t = sin(x * 1.5707963); if (w < .62) { p = vec3(t * 1.9, vec2(cos(a), sin(a)) * b * sqrt(max(0., 1. - t * t))) + fuzz * .008; } else if (w < .80) { p = vec3(x * 4.6, fuzz.yz * .02); heavy = .8; } else { float side = L % 2u == 0u ? 1. : -1.; roll(uint(u * 90.), 63u); vec3 d = ball(); p = vec3(1.9 * side, 0., 0.) + d * mix(.1, .9, pow(rnd(), 2.)) * v * v + fuzz * .006; heavy = 1.2; } }
  else {                                                                                // rings, tilted against each other
    uint L = uint(u * mix(7., 13., A.x)); roll(L, 71u); vec3 n = ball(), a = normalize(cross(n, vec3(.3, .9, .2))), b = cross(n, a); float R = mix(.42, 2.6, pow(rnd(), 1.3)), t = (v + T * .03 * (rnd() - .5) * 3.) * TAU; float gap = rnd(); p = (a * cos(t) + b * sin(t)) * R + fuzz * (.005 + .012 * step(.7, w)); if (w < .15) { float g = floor(v * 5.) / 5. * TAU + gap * 9.; p = (a * cos(g) + b * sin(g)) * R + fuzz * .035; } }
  { uint L = uint(u * 30.); roll(L, 91u); float l = rnd(); roll(L * 131u + uint(v * 46.), 93u); float d = rnd(); if (kind != 0 && kind != 7) heavy *= (.10 + 1.5 * l * l) * (.25 + 1.6 * d * d); else heavy *= .35 + 1.1 * d * d; if (d > .93 && w < .5 && kind != 7) { p += fuzz * .030; heavy *= 1.8; } }
  if (kind != 0 && kind != 7 && w > .965) { p = fuzz * .14; heavy = 1.6; out_ = 0.; }                    // always something in the middle
  if (out_ > .5) p *= mix(2.2, 3.4, A.w) / max(dot(p, p), .05);                                          // inside out
  p = turn * p * grow; p.xy *= 1. / (1. + p.z * -.11); float r = length(p.xy), blur = .0045 + .050 * smoothstep(1.1, 3.6, r) + .016 * smoothstep(.4, 2.5, abs(p.z));
  float size = max(blur * 2.6 * dots, 1.5); gl_PointSize = min(size, 60.); soft = size; amount = heavy * B.w / (size * size); gl_Position = vec4(p.xy / E * vec2(1., -1.), 0., 1.); if (r > E * 1.05 || abs(p.y) > 2.6) gl_Position = vec4(9., 9., 0., 1.);
}`;
const INK_DOT = `#version 300 es
precision highp float; in float amount, soft; out vec4 o;
void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (soft > 2.5 && d > 1.) discard; o = vec4(amount * (soft > 2.5 ? exp(-d * 2.6) * 2.2 : 1.)); }`;

const PLATES = ['moon', 'branches', 'stems', 'number', 'stamp'];
const PLATE = { w: 1536, h: 768, unit: 1536 / 8.4 };           // a plate wraps around the front of the eyeball; one unit is the radius of the iris
const PICTURES = ['moon1', 'moon2', 'branch1', 'branch2', 'branch3'];

/* a camcorder's letters, five dots by seven */
const DOTS = { 0: '0E11191513110E', 1: '040C040404040E', 2: '0E11010204081F', 3: '1F02040201110E', 4: '02060A121F0202', 5: '1F101E0101110E', 6: '0608101E11110E', 7: '1F010204080808', 8: '0E11110E11110E', 9: '0E11110F01020C', A: '0E11111F111111', B: '1E11111E11111E', C: '0E11101010110E', D: '1C12111111121C', E: '1F10101E10101F', F: '1F10101E101010', G: '0E11101711110F', J: '0702020202120C', L: '1010101010101F', M: '111B1515111111', N: '11111915131111', O: '0E11111111110E', P: '1E11111E101010', R: '1E11111E141211', S: '0F10100E01011E', T: '1F040404040404', U: '1111111111110E', V: '11111111110A04', Y: '1111110A040404', ':': '000C0C000C0C00' };
function dots(c, text, x, y, d) { for (const ch of text) { const g = DOTS[ch]; if (g) for (let j = 0; j < 7; j++) { const row = parseInt(g.substr(j * 2, 2), 16); for (let i = 0; i < 5; i++) if (row >> (4 - i) & 1) c.fillRect(x + i * d, y + j * d, d * 1.04, d * 1.04); } x += 6 * d; } return x; }

/* paints one plate, black on white or white on black. Runs on a second thread so it can never hold up a blink */
function paintPlate(c, k, count, pictures) {
  const { w, h, unit } = PLATE, r = Math.random, U = (v) => v * unit, pick = (a) => a[Math.floor(r() * a.length)]; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = 'white'; c.fillRect(0, 0, w, h); c.translate(w / 2, h / 2); c.fillStyle = c.strokeStyle = 'black'; c.lineCap = 'round';
  if (k === 'moon') { c.fillRect(-w, -h, w * 2, h * 2); c.rotate(pick([0, Math.PI]) + (r() - .5) * .7); const s = w * (1 + r() * .25); c.drawImage(pictures[pick(['moon1', 'moon2'])], -s / 2, -s / 2, s, s); }
  if (k === 'branches') { c.scale(r() < .5 ? -1 : 1, 1); const s = w * (1.05 + r() * .5); c.drawImage(pictures[pick(['branch1', 'branch2', 'branch3'])], -s / 2 + (r() - .5) * (s - w), -s * .28 + (r() - .5) * (s * .5625 - h) * .8, s, s * .5625); }
  if (k === 'stems') {                                          // cow parsley, grown fresh every time
    const line = (x, y, a, len, wd, bend) => { c.beginPath(); c.moveTo(x, y); const mx = x + Math.cos(a) * len * .5, my = y + Math.sin(a) * len * .5; a += bend; const ex = mx + Math.cos(a) * len * .5, ey = my + Math.sin(a) * len * .5; c.lineWidth = wd; c.quadraticCurveTo(mx, my, ex, ey); c.stroke(); return [ex, ey, a]; };
    const umbel = (x, y, a, z) => { const n = 9 + Math.floor(r() * 8); for (let i = 0; i < n; i++) { const b = a + (i / (n - 1) - .5) * 2.3 + (r() - .5) * .12, l = z * (.75 + .35 * Math.cos(b - a)) * (.85 + r() * .3), [ex, ey, ea] = line(x, y, b, l, z * .022 + .6, (r() - .5) * .25); const m = 6 + Math.floor(r() * 6); for (let j = 0; j < m; j++) { const e = ea + (j / (m - 1) - .5) * 2.6, q = z * .20 * (.6 + r() * .6), [fx, fy] = line(ex, ey, e, q, z * .012 + .4, 0); c.beginPath(); c.ellipse(fx, fy, z * (.020 + r() * .028), z * (.012 + r() * .018), r() * 3, 0, 7); c.fill(); } } };
    const n = 5 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { let x = U((i / (n - 1) - .5) * 7 + (r() - .5) * 1.1), y = U(2.3), a = -Math.PI / 2 + (r() - .5) * .7, wd = U(.045 + r() * .05); const steps = 3 + Math.floor(r() * 2); for (let s = 0; s < steps; s++) { [x, y, a] = line(x, y, a, U(.75 + r() * .5), wd, (r() - .5) * .45); wd *= .78; if (s && r() < .8) { const b = a + (r() < .5 ? -1 : 1) * (.45 + r() * .4), [bx, by, ba] = line(x, y, b, U(.45 + r() * .7), wd * .7, (r() - .5) * .3); umbel(bx, by, ba, U(.22 + r() * .22)); } } umbel(x, y, a, U(.34 + r() * .34)); } }
  if (k === 'number') { const f = '"Helvetica Neue", Helvetica, Arial, sans-serif', t = String(count).padStart(3, '0'); c.font = `bold ${U(1.72)}px ${f}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.letterSpacing = `${-U(.07)}px`; const wide = c.measureText(t).width; c.save(); c.scale(Math.min(1, U(3.1) / wide), 1); c.fillText(t, -U(.035), U(.60)); c.restore(); c.letterSpacing = '0px'; c.textAlign = 'left'; c.font = `bold ${U(.075)}px ${f}`; for (const x of [-2.45, 1.72]) { c.save(); c.translate(U(x), U(1.6)); c.rotate(-Math.PI / 2); for (let i = 0; i < 4; i++) c.fillText('James Raymond is a designer. '.repeat(6).slice(i * 7), 0, U(.11 * i)); c.restore(); } }
  if (k === 'stamp') { c.fillRect(-w, -h, w * 2, h * 2); c.fillStyle = 'white'; const t = new Date(), mon = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][t.getMonth()], d = U(.047); c.beginPath(); c.arc(0, 0, U(.34), 0, 7); c.fill(); dots(c, `${mon} ${t.getDate()}`, -U(.56) - `${mon} ${t.getDate()}`.length * 6 * d, U(-.40), d); dots(c, String(t.getFullYear()), -U(.56) - 24 * d, U(.08), d); dots(c, t.getHours() < 12 ? 'AM' : 'PM', U(.62), U(-.40), d); dots(c, `${t.getHours() % 12 || 12}:${String(t.getMinutes()).padStart(2, '0')}`, U(.62), U(.08), d); }
}

/* ------------------------------------------------------------
   THE TAPE. Takes whatever is showing and flips it, tears it,
   breaks it into pixels. It moves fifteen times a second, like
   the cuts do.
   ------------------------------------------------------------ */
const TAPE = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o; uniform sampler2D ink, plate; uniform float E, isPlate, negative, cell, tear, drop, tick, hole; uniform vec4 crop;
float h1(float n) { return fract(sin(n * 91.345 + tick * 17.13) * 47453.545); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float seen(vec2 p) {                                         // 0 is black, 1 is white
  float r = length(p), v;
  if (isPlate > .5) { float s = sin(crop.w), c = cos(crop.w); vec2 q = mat2(c, -s, s, c) * p * crop.z + crop.xy; v = textureLod(plate, vec2(.5 + q.x / 8.4, .5 - q.y / 4.2), 0.).r; if (hole > .5) v = mix(v, hole > 1.5 ? 1. - v : v, smoothstep(1.01, .99, r)); if (hole > .5) v = mix(v, hole > 1.5 ? 1. : 0., smoothstep(.37, .35, r)); return mix(v, 1. - v, negative); }
  vec2 at = vec2(.5 + p.x / (2. * E), .5 - p.y / (2. * E)); float d = textureLod(ink, at, 0.).r; if (cell > 0.) { d = 0.; for (float i = 0.; i < 16.; i++) d += textureLod(ink, at + (vec2(mod(i, 4.), floor(i / 4.)) / 3. - .5) * cell * .9 / (2. * E), 0.).r / 16.; d *= 1.9; } return negative > .5 ? 1. - exp(-pow((d + .9 * exp(-pow(r / .15, 4.))) * .55, 1.5) * 1.15) : exp(-(d + 3.5 * exp(-pow(r / .30, 6.))) * 1.3) * .975; }
void main() {
  vec2 p = vec2(uv.x * 2. - 1., 1. - uv.y * 2.) * E, q = p; float solid = -1.;
  if (tear > 0.) {
    for (float i = 0.; i < 3.; i++) { float n = floor((q.y + 3.) * (2.2 + i * 3.1) + h1(i + 3.)), h = h1(n + i * 41.); if (h > 1. - tear * (.42 - .08 * i)) q.x += (h1(n + 7. + i) - .5) * (2.6 - .6 * i) * tear; }
    float b = floor((p.y + 3.) * 3.4 + h1(9.)); if (h1(b + 60.) > 1. - tear * .30) q.x += (h2(vec2(floor(p.y * 46.), tick)) - .5) * .55 * tear;      // frayed edges
    vec2 g = vec2(floor((p.x + 5.) * .75 + h1(21.)), floor((p.y + 3.) * 4.6 + h1(22.))); float k = h2(g + tick * 3.7); if (k > 1. - tear * .15) { if (h2(g + tick) > .55) solid = step(.5, h2(g + 9. + tick)); else q += vec2(h2(g + 4.) - .5, h2(g + 5.) - .5) * vec2(2.4, .8); } }
  if (cell > 0.) q = (floor(q / cell) + .5) * cell;
  float v = seen(q); if (cell > 0.) v = step(.34 + .34 * h2(floor(q / cell) + floor(tick * .5)), v);
  if (solid >= 0.) v = solid;
  float ln = floor((p.y + 3.) * 52.), at = h2(vec2(ln, tick)); if (at > 1. - drop * .05) { float x0 = (h2(vec2(ln, tick + 5.)) - .5) * 7., w = .15 + 1.3 * h2(vec2(ln, tick + 8.)); if (abs(p.x - x0) < w) v = mix(v, negative > .5 || isPlate > .5 ? 1. : 0., .85); }
  v = mix(v, .5, .025 + .02 * step(.5, fract(p.y * 40.))); v += (h2(p * 311. + tick) - .5) * .035; o = vec4(vec3(v), 1.); }`;

/* the second thread: paints plates */
if (typeof document === 'undefined') {
  const pad = new OffscreenCanvas(PLATE.w, PLATE.h), c = pad.getContext('2d', { willReadFrequently: true }), pictures = {};
  const loaded = Promise.all(PICTURES.map(async (n) => { pictures[n] = await createImageBitmap(await (await fetch(n + '.webp?v=8')).blob()); }));
  onmessage = async ({ data: { k, count, id } }) => { await loaded; paintPlate(c, k, count, pictures); const b = pad.transferToImageBitmap(); postMessage({ id, b }, [b]); };
}
