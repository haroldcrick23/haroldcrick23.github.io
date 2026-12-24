/* ============================================================
   DESIGNS
   Black and white only. Two kinds of picture take turns:

   FIGURES  ink bursts and line drawings, alive in 3D, that grow out
            of the pupil and turn (drawn by the graphics card)
   PLATES   hard cuts to something still: a moon, branches from
            James's own films, stems, a numeral that counts the
            blinks, a fingerprint, tree rings, printer's dots, veins,
            cracks, static, bars, coarse pixels, ink in water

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
const FIGURES = ['star', 'spine', 'globe', 'cage', 'web', 'lens', 'orbit', 'thistle', 'vortex', 'knot', 'field', 'pendulum', 'ripple', 'nerve', 'lattice', 'shell', 'halo'];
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
  else if (kind == 8) {                                                                 // arms winding in
    float n = floor(2. + A.x * 3.99), arm = floor(u * n), t = pow(v, 1.15); float r = .20 + 3.4 * t, a = arm / n * TAU + log(r) * mix(1.5, 2.8, A.y) + fuzz.x * .16 * (.3 + t); r += fuzz.y * .10; p = vec3(r * cos(a), fuzz.z * .10 * (1.3 - t), r * sin(a)); if (w < .22) { a = arm / n * TAU + log(r) * mix(1.5, 2.8, A.y); roll(uint(u * 400.), 81u); r = .3 + 3.2 * rnd(); a = arm / n * TAU + log(r) * mix(1.5, 2.8, A.y) + .25 * (rnd() - .5); p = vec3(r * cos(a), .1 * (rnd() - .5), r * sin(a)) + fuzz * .018; } out_ = 0.; }
  else if (kind == 9) {                                                                 // a knot, tied from many threads
    float k = floor(A.x * 4.), P = k < 1. ? 2. : k < 2. ? 3. : k < 3. ? 2. : 3., Q = k < 1. ? 3. : k < 2. ? 4. : k < 3. ? 5. : 7., t = v * TAU; float th = floor(u * 11.) / 11. * TAU, rr = 2. + cos(Q * t); vec3 c = vec3(rr * cos(P * t), rr * sin(P * t), -1.3 * sin(Q * t)) * .56; vec3 o1 = normalize(vec3(cos(P * t), sin(P * t), 0.)), o2 = vec3(0., 0., 1.); p = c + (o1 * cos(th + t * 3.) + o2 * sin(th + t * 3.)) * .15 + fuzz * .006; out_ *= step(.86, q); }
  else if (kind == 10) {                                                                // lines of force
    uint L = uint(u * 64.); roll(L, 101u); float f = rnd() * TAU, l = mix(.45, 3.8, pow(rnd(), 1.4)), t = v * 3.14159265; float r = l * sin(t) * sin(t); p = vec3(r * sin(t) * cos(f), r * cos(t) * 1.35, r * sin(t) * sin(f)) + fuzz * .006; out_ = 0.; }
  else if (kind == 11) {                                                                // one line, drawn by a swinging pendulum
    float t = (v + floor(u * 3.) * 0.) * mix(90., 150., A.x), d = exp(-t * .012); float a = 2. + floor(A.y * 2.), b = 3. + floor(A.z * 2.); p = vec3(sin(t * a * 1.003 + A.w * 6.) + .35 * sin(t * b * .5), sin(t * b + 1.3) * .85 + .3 * sin(t * a * 1.007), sin(t * (a + b) * .5 * 1.002 + 2.)) * 1.45 * d + fuzz * .005; heavy = .9; out_ = 0.; }
  else if (kind == 12) {                                                                // a drop falling into still water
    float ring = floor(u * 26.), r, a; if (w < .72) { r = .18 + ring * .15; a = v * TAU; } else { a = floor(u * 48.) / 48. * TAU; r = .18 + 3.8 * v; } float h = .42 * cos(r * mix(3.4, 5.2, A.x) - T * 2.4) * exp(-r * .42); p = vec3(r * cos(a), h, r * sin(a)) + fuzz * .006; out_ = 0.; }
  else if (kind == 13) {                                                                // branching, like nerves or lightning
    roll(id, 113u); uint path = uint(rnd() * 9.); roll(path, 115u); vec3 d = ball(); d.z *= .5; d = normalize(d); p = d * .12; float l = .62; int stop_ = int(floor(v * 5.99)); uint node = path + 11u; for (int i = 0; i < 6; i++) { roll(node, 117u); vec3 bend = ball(); float ln = l * (.7 + .6 * rnd()); d = normalize(d + bend * (i == 0 ? .1 : .62)); if (i == stop_) { p += d * ln * w; heavy = 1.5 / (1. + float(i) * .35); break; } p += d * ln; l *= .80; roll(id * 7u + uint(i), 119u); node = node * 2u + (rnd() < .5 ? 0u : 1u) + uint(i) * 977u; } p += fuzz * .008; out_ = 0.; w = .5; }
  else if (kind == 14) {                                                                // a crystal
    vec3 g = floor(vec3(u, rnd(), rnd()) * 5.) - 2.; float gap = mix(.52, .70, A.x); if (w < .34) p = g * gap + fuzz * .020; else { int ax = int(floor(rnd() * 3.)); vec3 e = ax == 0 ? vec3(1, 0, 0) : ax == 1 ? vec3(0, 1, 0) : vec3(0, 0, 1); p = (g + e * v * step(-2.5, 0.)) * gap + fuzz * .005; heavy = .7; } if (A.y > .5) p.xy += p.yx * vec2(.35, 0.); out_ = 0.; }
  else if (kind == 15) {                                                                // a shell, turning in on itself
    float t = v * TAU * 3.4, rib = floor(u * 90.); bool across = w < .5; if (across) t = rib / 90. * TAU * 3.4; float R = .085 * exp(.158 * t), a = across ? v * TAU : floor(u * 14.) / 14. * TAU; float tube = R * .46; p = vec3((R + tube * cos(a)) * cos(t), (R + tube * cos(a)) * sin(t), tube * sin(a) * 1.2) + fuzz * .006; out_ = 0.; }
  else if (kind == 16) {                                                                // light around the edge of something dark
    float a = u * TAU, k = .5 + .5 * sin(a * 3. + A.x * 9.) * sin(a * 5. + A.y * 9.); roll(uint(u * 700.), 131u); float l = pow(rnd(), 2.6) * mix(.35, 3.0, k); float t = pow(v, 1.7); float r = 1. + t * l + fuzz.x * .012; a += t * l * .16 * sin(a * 2. + A.z * 6.); p = vec3(r * cos(a), r * sin(a), fuzz.z * .05); heavy = w < .25 ? 1.6 : .9; if (w < .25) p = vec3(cos(a), sin(a), 0.) * (1. + abs(fuzz.x) * .03); out_ = 0.; }
  else {                                                                                // rings, tilted against each other
    uint L = uint(u * mix(7., 13., A.x)); roll(L, 71u); vec3 n = ball(), a = normalize(cross(n, vec3(.3, .9, .2))), b = cross(n, a); float R = mix(.42, 2.6, pow(rnd(), 1.3)), t = (v + T * .03 * (rnd() - .5) * 3.) * TAU; float gap = rnd(); p = (a * cos(t) + b * sin(t)) * R + fuzz * (.005 + .012 * step(.7, w)); if (w < .15) { float g = floor(v * 5.) / 5. * TAU + gap * 9.; p = (a * cos(g) + b * sin(g)) * R + fuzz * .035; } }
  { uint L = uint(u * 30.); roll(L, 91u); float l = rnd(); roll(L * 131u + uint(v * 46.), 93u); float d = rnd(); if (kind != 0 && kind != 7) heavy *= (.10 + 1.5 * l * l) * (.25 + 1.6 * d * d); else heavy *= .35 + 1.1 * d * d; if (d > .93 && w < .5 && kind != 7) { p += fuzz * .030; heavy *= 1.8; } }
  if (kind != 0 && kind != 7 && kind != 16 && w > .965) { p = fuzz * .14; heavy = 1.6; out_ = 0.; }                    // always something in the middle
  if (out_ > .5) p *= mix(2.2, 3.4, A.w) / max(dot(p, p), .05);                                          // inside out
  p = turn * p * grow; p.xy *= 1. / (1. + p.z * -.11); float r = length(p.xy), blur = .0045 + .050 * smoothstep(1.1, 3.6, r) + .016 * smoothstep(.4, 2.5, abs(p.z));
  float size = max(blur * 2.6 * dots, 1.5); gl_PointSize = min(size, 60.); soft = size; amount = heavy * B.w / (size * size); gl_Position = vec4(p.xy / E * vec2(1., -1.), 0., 1.); if (r > E * 1.05 || abs(p.y) > 2.6) gl_Position = vec4(9., 9., 0., 1.);
}`;
const INK_DOT = `#version 300 es
precision highp float; in float amount, soft; out vec4 o;
void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (soft > 2.5 && d > 1.) discard; o = vec4(amount * (soft > 2.5 ? exp(-d * 2.6) * 2.2 : 1.)); }`;

const PLATES = ['moon', 'branches', 'stems', 'number', 'print', 'timber', 'halftone', 'veins', 'crackle', 'static', 'bars', 'dither', 'smoke'];
const PLATE = { w: 1536, h: 768, unit: 1536 / 8.4 };           // a plate wraps around the front of the eyeball; one unit is the radius of the iris
const PICTURES = ['moon1', 'moon2', 'branch1', 'branch2', 'branch3'];

/* noise, cells and a way to paint a whole plate dot by dot */
const hash2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const noise2 = (x, y) => { const a = Math.floor(x), b = Math.floor(y); x -= a; y -= b; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); return (hash2(a, b) * (1 - x) + hash2(a + 1, b) * x) * (1 - y) + (hash2(a, b + 1) * (1 - x) + hash2(a + 1, b + 1) * x) * y; };
const cloud = (x, y, n = 4) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * noise2(x, y); x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; a *= .5; } return s / (1 - a * 2); };
const cells = (x, y, turn = 0) => { const a = Math.floor(x), b = Math.floor(y); let p = 9, q = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const m = turn ? ((a + i) % turn + turn) % turn : a + i, u = a + i + .1 + .8 * hash2(m, b + j) - x, v = b + j + .1 + .8 * hash2(m + 71, b + j + 13) - y, d = u * u + v * v; if (d < p) { q = p; p = d; } else if (d < q) q = d; } return Math.sqrt(q) - Math.sqrt(p); };      // zero on the walls between cells
const step = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function develop(c, f) { const { w, h, unit } = PLATE, im = c.createImageData(w, h), o = new Uint32Array(im.data.buffer); for (let j = 0, k = 0; j < h; j++) { const y = (h / 2 - j) / unit; for (let i = 0; i < w; i++, k++) { const v = Math.max(0, Math.min(255, f((i - w / 2) / unit, y) * 255)) | 0; o[k] = 0xff000000 | v << 16 | v << 8 | v; } } c.putImageData(im, 0, 0); }

/* paints one plate, black on white or white on black. Runs on a second thread so it can never hold up a blink */
function paintPlate(c, k, count, pictures) {
  const { w, h, unit } = PLATE, r = Math.random, U = (v) => v * unit, pick = (a) => a[Math.floor(r() * a.length)]; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = 'white'; c.fillRect(0, 0, w, h); c.translate(w / 2, h / 2); c.fillStyle = c.strokeStyle = 'black'; c.lineCap = 'round'; c.textAlign = 'left';
  if (k === 'moon') { c.fillRect(-w, -h, w * 2, h * 2); c.rotate(pick([0, Math.PI]) + (r() - .5) * .7); const s = w * (1 + r() * .25); c.drawImage(pictures[pick(['moon1', 'moon2'])], -s / 2, -s / 2, s, s); }
  if (k === 'branches') { c.scale(r() < .5 ? -1 : 1, 1); const s = w * (1.05 + r() * .5); c.drawImage(pictures[pick(['branch1', 'branch2', 'branch3'])], -s / 2 + (r() - .5) * (s - w), -s * .28 + (r() - .5) * (s * .5625 - h) * .8, s, s * .5625); }
  if (k === 'stems') {                                          // cow parsley, grown fresh every time
    const line = (x, y, a, len, wd, bend) => { c.beginPath(); c.moveTo(x, y); const mx = x + Math.cos(a) * len * .5, my = y + Math.sin(a) * len * .5; a += bend; const ex = mx + Math.cos(a) * len * .5, ey = my + Math.sin(a) * len * .5; c.lineWidth = wd; c.quadraticCurveTo(mx, my, ex, ey); c.stroke(); return [ex, ey, a]; };
    const umbel = (x, y, a, z) => { const n = 9 + Math.floor(r() * 8); for (let i = 0; i < n; i++) { const b = a + (i / (n - 1) - .5) * 2.3 + (r() - .5) * .12, l = z * (.75 + .35 * Math.cos(b - a)) * (.85 + r() * .3), [ex, ey, ea] = line(x, y, b, l, z * .022 + .6, (r() - .5) * .25); const m = 6 + Math.floor(r() * 6); for (let j = 0; j < m; j++) { const e = ea + (j / (m - 1) - .5) * 2.6, q = z * .20 * (.6 + r() * .6), [fx, fy] = line(ex, ey, e, q, z * .012 + .4, 0); c.beginPath(); c.ellipse(fx, fy, z * (.020 + r() * .028), z * (.012 + r() * .018), r() * 3, 0, 7); c.fill(); } } };
    const n = 5 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { let x = U((i / (n - 1) - .5) * 7 + (r() - .5) * 1.1), y = U(2.3), a = -Math.PI / 2 + (r() - .5) * .7, wd = U(.045 + r() * .05); const steps = 3 + Math.floor(r() * 2); for (let s = 0; s < steps; s++) { [x, y, a] = line(x, y, a, U(.75 + r() * .5), wd, (r() - .5) * .45); wd *= .78; if (s && r() < .8) { const b = a + (r() < .5 ? -1 : 1) * (.45 + r() * .4), [bx, by, ba] = line(x, y, b, U(.45 + r() * .7), wd * .7, (r() - .5) * .3); umbel(bx, by, ba, U(.22 + r() * .22)); } } umbel(x, y, a, U(.34 + r() * .34)); } }
  if (k === 'number') { const f = '"Helvetica Neue", Helvetica, Arial, sans-serif', t = String(count).padStart(3, '0'); c.font = `bold ${U(1.72)}px ${f}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.letterSpacing = `${-U(.07)}px`; const wide = c.measureText(t).width; c.save(); c.scale(Math.min(1, U(3.1) / wide), 1); c.fillText(t, -U(.035), U(.60)); c.restore(); c.letterSpacing = '0px'; c.textAlign = 'left'; c.font = `bold ${U(.075)}px ${f}`; for (const x of [-2.45, 1.72]) { c.save(); c.translate(U(x), U(1.6)); c.rotate(-Math.PI / 2); for (let i = 0; i < 4; i++) c.fillText('James Raymond is a designer. '.repeat(6).slice(i * 7), 0, U(.11 * i)); c.restore(); } }
  const a = r() * 90, b = r() * 90, TAU = Math.PI * 2;
  if (k === 'print') { const dense = 7 + r() * 2.5, tw = pick([-1, 1, 2, 0]), sq = .72 + r() * .3; develop(c, (x, y) => { const u = x * sq + .45 * (cloud(x * .7 + a, y * .7 + b, 2) - .5) * 2, v = y + .45 * (cloud(x * .7 + b, y * .7 + a, 2) - .5) * 2, q = Math.hypot(u, v), f = q * dense + Math.atan2(v, u) / TAU * tw + 1.6 * noise2(x * .8 + a, y * .8), s = Math.sin(f * TAU), wear = noise2(x * 26 + a, y * 26) * .7 + cloud(x * 1.6 + b, y * 1.6, 3); return step(-.18, .18, s + (wear - .82) * 1.5); }); }      // a fingerprint
  if (k === 'timber') { const cx = (r() - .5) * .3, cy = (r() - .5) * .2; const years = Float32Array.from({ length: 90 }, () => .035 + r() * r() * .13); const at = [.12]; for (const v of years) at.push(at[at.length - 1] + v); develop(c, (x, y) => { const an = Math.atan2(y - cy, x - cx), q0 = Math.hypot(x - cx, y - cy), q = q0 * (1 + .10 * (cloud(Math.cos(an) * 1.5 + a, Math.sin(an) * 1.5 + b, 3) - .5) * 2 * step(0, 1.5, q0)) + .035 * (noise2(x * 5 + a, y * 5) - .5); let i = Math.min(at.length - 2, Math.floor(q / .07)); while (at[i] > q && i) i--; while (at[i + 1] < q && i < at.length - 2) i++; const t = (q - at[i]) / (at[i + 1] - at[i]); let v = 1 - Math.pow(Math.max(0, t), 2.4) * .95; v -= .20 * noise2(an * 90, q * 5); const ck = Math.abs(((an / TAU * 5 + a) % 1 + 1) % 1 - .5) * TAU / 5 * q0; v = Math.min(v, step(.0, .03, ck - .035 * step(.3, 2.5, q0) * noise2(q * 4, Math.floor(an / TAU * 5 + a)))); return v; }); }      // the rings of a tree
  if (k === 'halftone') { const small = new OffscreenCanvas(420, 210), g = small.getContext('2d', { willReadFrequently: true }), n = pick(['moon1', 'moon2', 'branch1', 'burst', 'burst']); if (n !== 'burst') g.drawImage(pictures[n], 0, n[0] === 'm' ? -105 : -13, 420, n[0] === 'm' ? 420 : 236); const im = g.getImageData(0, 0, 420, 210).data, th = .35 + r() * .5, ct = Math.cos(th), st = Math.sin(th), size = .085 + r() * .06, m = 5 + Math.floor(r() * 9), sw = (r() - .5) * 3; develop(c, (x, y) => { const u = (x * ct + y * st) / size, v = (-x * st + y * ct) / size, iu = Math.floor(u) + .5, iv = Math.floor(v) + .5, gx = (iu * ct - iv * st) * size, gy = (iu * st + iv * ct) * size; let l; if (n === 'burst') { const q = Math.hypot(gx, gy); l = .5 + .48 * Math.sin(Math.atan2(gy, gx) * m + q * sw * 2) * step(.2, .9, q) - .5 * step(1.4, 3.6, q) + .5 * step(.42, .30, q); l = 1 - l; } else { const px = Math.max(0, Math.min(419, gx / 8.4 * 420 + 210 | 0)), py = Math.max(0, Math.min(209, 105 - gy / 4.2 * 210 | 0)); l = im[(py * 420 + px) * 4] / 255; } const R = .74 * Math.sqrt(Math.max(0, 1 - l)); return step(-.06, .06, Math.hypot(u - iu, v - iv) - R); }); }      // big printer's dots
  if (k === 'veins') { const lean = (r() - .5) * .5; develop(c, (x, y) => { const u = x + a + .16 * noise2(x * 2.2, y * 2.2 + b), v = y + b + lean * x; const mid = Math.abs(y - lean * .4 * x - .10 * Math.sin(x * 1.1 + a)); const side = Math.abs((((x + mid * .85) / .62 + a) % 1 + 1) % 1 - .5) * .62; let s = Math.max(1 - step(.020, .045, mid - .012), 1 - step(.008, .026, side - .010 * step(2.2, 0, mid))); s = Math.max(s, .95 * (1 - step(.02, .075, cells(u * 3.1, v * 3.1)))); s = Math.max(s, .75 * (1 - step(.02, .11, cells(u * 8.2 + 4, v * 8.2)))); s = Math.max(s, .42 * (1 - step(.02, .16, cells(u * 19 + 9, v * 19)))); return 1 - s; }); }      // what is left of a leaf
  if (k === 'crackle') { const n = 9 + Math.floor(r() * 9), sw = (r() - .5) * 2.4, o = Math.floor(a); develop(c, (x, y) => { const q = Math.hypot(x, y) + 1e-3, l = Math.log(q), u = (Math.atan2(y, x) / TAU + .5) * n + l * sw, v = l * n / TAU * .8 + 40 + o; const s = Math.max(1 - step(.03, .10, cells(u, v, n)), .7 * (1 - step(.02, .12, cells(u * 3, v * 3 + 7, n * 3)))); return 1 - s * step(.30, .36, q) - step(.36, .33, q); }); }      // glaze, cracking outward from the pupil
  if (k === 'static') { const cell = .035 + r() * .03; develop(c, (x, y) => { const i = Math.floor(x / cell / 1.6), j = Math.floor(y / cell), q = Math.hypot(i * cell * 1.6, j * cell), band = .5 + .3 * Math.sin(j * .21 + a) * Math.sin(j * .07 + b); const p = q < .36 ? 0 : q < 1.02 ? .18 : .30 + .55 * band; return hash2(i + 900 + (a * 99 | 0), j + 900) < p ? 1 : 0; }); }      // no signal
  if (k === 'bars') { const fat = .5 + r() * 1.2; let x = -w / 2; while (x < w / 2) { const s = U((.02 + r() * r() * .22) * fat); if (r() < .52) c.fillRect(x, -h, s, h * 2); x += s; } c.save(); c.beginPath(); c.arc(0, 0, U(1), 0, 7); c.clip(); c.fillStyle = 'white'; c.fillRect(-w, -h, w * 2, h * 2); c.fillStyle = 'black'; c.rotate(pick([Math.PI / 2, Math.PI / 4, -Math.PI / 4])); x = -U(1.1); while (x < U(1.1)) { const s = U((.02 + r() * r() * .16) * fat); if (r() < .55) c.fillRect(x, -h, s, h * 2); x += s; } c.restore(); }
  if (k === 'dither') { const cell = pick([.045, .06, .08]), k1 = 1.1 + r() * 1.4; develop(c, (x, y) => { const X = (Math.floor(x / cell) + .5) * cell, Y = (Math.floor(y / cell) + .5) * cell, q = Math.hypot(X * (.75 + .2 * noise2(a, 1)), Y + .10 * Math.sin(X * 2 + a)) + .12 * (cloud(X * 1.3 + a, Y * 1.3 + b, 2) - .5); const f = (q * k1 + b) % 1, line = Math.abs(q % (1 / k1) - .5 / k1) < .055; const v = q < .40 ? 0 : f * .9 + .04; return line ? 1 : hash2(Math.floor(x / cell) + 500, Math.floor(y / cell) + 500) < v ? 1 : 0; }); }      // shades, made of nothing but black and white squares
  if (k === 'smoke') { develop(c, (x, y) => { const u = x * .55 + a, v = y * .55 + b, p = cloud(u, v, 4), q = cloud(u + 5.2, v + 1.3, 4), s = cloud(u + 3.4 * p + 1.7, v + 3.4 * q + 9.2, 5), e = Math.abs(s - .5); return step(.02, .30, Math.abs(cloud(u + 2.6 * s, v + 2.6 * p, 5) - .5) * 1.9 + .25 * e) * .95; }); }      // ink let loose in water
}

/* ------------------------------------------------------------
   THE TAPE. Takes whatever is showing and flips it, tears it,
   breaks it into pixels. It moves fifteen times a second, like
   the cuts do.
   ------------------------------------------------------------ */
const TAPE = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o; uniform sampler2D ink, plate; uniform float E, isPlate, negative, cell, tear, drop, tick, hole, core; uniform vec4 crop;
float h1(float n) { return fract(sin(n * 91.345 + tick * 17.13) * 47453.545); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float seen(vec2 p) {                                         // 0 is black, 1 is white
  float r = length(p), v;
  if (isPlate > .5) { float s = sin(crop.w), c = cos(crop.w); vec2 q = mat2(c, -s, s, c) * p * crop.z + crop.xy; v = textureLod(plate, vec2(.5 + q.x / 8.4, .5 - q.y / 4.2), 0.).r; if (hole > .5) v = mix(v, hole > 1.5 ? 1. - v : v, smoothstep(1.01, .99, r)); if (hole > .5) v = mix(v, hole > 1.5 ? 1. : 0., smoothstep(.37, .35, r)); return mix(v, 1. - v, negative); }
  vec2 at = vec2(.5 + p.x / (2. * E), .5 - p.y / (2. * E)); float d = textureLod(ink, at, 0.).r; if (cell > 0.) { d = 0.; for (float i = 0.; i < 16.; i++) d += textureLod(ink, at + (vec2(mod(i, 4.), floor(i / 4.)) / 3. - .5) * cell * .9 / (2. * E), 0.).r / 16.; d *= 1.9; } return negative > .5 ? 1. - exp(-pow((d + .9 * core * exp(-pow(r / .15, 4.))) * .55, 1.5) * 1.15) : exp(-(d + 3.5 * exp(-pow(r / .30, 6.))) * 1.3) * .975; }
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
  const loaded = Promise.all(PICTURES.map(async (n) => { pictures[n] = await createImageBitmap(await (await fetch(n + '.webp?v=9')).blob()); }));
  onmessage = async ({ data: { k, count, id } }) => { await loaded; paintPlate(c, k, count, pictures); const b = pad.transferToImageBitmap(); postMessage({ id, b }, [b]); };
}
