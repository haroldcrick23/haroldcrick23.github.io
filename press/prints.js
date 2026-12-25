/* The prints. Nothing here comes out the way it was meant to, and that is the design: every accident is composed.
   Each shirt goes under six print heads. One line per pass, in the order the heads hit it:
   [screen, across, down, turn, size, how much ink, which blue, extras]  (metres and degrees from the middle of the print; ink under 1 runs dry)
   at: 'own' measures from the middle of each screen's own picture instead of keeping the screens lined up
   extras: stretch [from, how far]  the shirt was pulled while the ink was wet
           out [from, to]           the ink ran out between these heights
   and for the whole shirt:  slip [band height, how far, which cut]  the shirt jumped during the pull;  wave [height, how far];  crease [x, y, angle, width]  it was folded */
const B = '#1d46c9', D = '#122a9c', T = '#86a2ee';
window.SHIRTS = [
  { n: 'hare, dropped',      p: [['hare-1', 0, 0, 0, 1, 1, B], 0, 0, 0, 0, 0], slip: [.050, .060, 3] },
  { n: 'dancers, six times', p: [['pair-1', 0, -.108, 0, .70, 1, B], ['pair-2', 0, -.108, 0, .70, 1, B], ['pair-1', .0935, .054, 120, .70, 1, T], ['pair-2', .0935, .054, 120, .70, 1, T], ['pair-1', -.0935, .054, 240, .70, .95, B], ['pair-2', -.0935, .054, 240, .70, .95, B]] },
  { n: 'blocks, falling',    p: [['grow-1', -.035, -.165, -9, 1.15, 1, B], 0, ['grow-2', .040, .000, 14, 1.15, 1, B], 0, 0, ['grow-3', -.050, .175, -27, 1.15, 1, B]], at: 'own' },
  { n: 'long legs',          p: [0, ['feet-1', 0, -.06, 0, .92, 1, B, { stretch: [.02, .17] }], 0, 0, ['feet-2', 0, -.06, 0, .92, 1, B, { stretch: [.02, .17] }], ['feet-3', 0, -.06, 0, .92, 1, B, { stretch: [.02, .17] }]] },
  { n: 'cat, being petted',  p: [['cat-1', 0, .035, 0, 1.08, 1, B], ['cat-2', 0, .035, 0, 1.08, 1, D], ['cat-3', -.090, .020, -24, 1.08, .95, T], ['cat-3', -.045, .015, -11, 1.08, 1, T], ['cat-3', .0, .035, 0, 1.08, 1, B], ['cat-4', .0, .035, 0, 1.08, 1, D]] },
  { n: 'hare, leaping',      p: [['hare-2', -.165, .110, -40, .66, .84, T], ['hare-2', -.100, .000, -24, .66, 1, T], ['hare-2', -.010, -.055, -4, .66, 1, B], ['hare-2', .090, -.030, 17, .66, 1, B], ['hare-2', .165, .070, 40, .66, 1, D], 0] },
  { n: 'two at once',        p: [['pair-1', .0, 0, 0, 1.12, 1, T], ['pair-2', .0, 0, 0, 1.12, 1, T], 0, 0, ['hare-1', .0, .01, 0, .92, .95, B], 0] },
  { n: 'one flower too many', p: [['grow-4', -.115, -.185, 0, 1.25, 1, B], ['grow-4', .105, -.260, 30, 1.7, .9, T], ['grow-4', .055, -.035, 12, 2.3, 1, B], ['grow-4', -.125, .060, 40, 1.5, .8, T], ['grow-4', .125, .150, 5, 1.2, .8, B], ['grow-4', -.045, .215, 20, 1.6, .55, B]], at: 'own' },
  { n: 'walked on',          p: [['feet-2', -.105, .205, 16, .62, 1, B], ['feet-2', .020, .110, 26, .62, 1, D], ['feet-2', .105, -.020, 6, .62, .95, B], ['feet-2', .055, -.150, -16, .62, .78, B], 0, 0], at: 'own' },
  { n: 'cat, asleep in waves', p: [['cat-1', 0, .01, 0, 1.1, 1, B], ['cat-2', 0, .01, 0, 1.1, 1, D], 0, 0, ['cat-3', 0, .01, 0, 1.1, 1, B], ['cat-4', 0, .01, 0, 1.1, 1, D]], wave: [.085, .020] },
  { n: 'hare, all neck',     p: [['hare-1', 0, -.055, 0, .92, 1, B, { stretch: [-.075, .15] }], 0, 0, 0, 0, 0] },
  { n: 'the two of them, cards', p: [['pair-1', 0, -.085, 0, .82, 1, B], ['pair-2', 0, -.085, 0, .82, 1, B], 0, 0, ['pair-1', 0, .105, 180, .82, .9, T], ['pair-2', 0, .105, 180, .82, .9, T]] },
  { n: 'out of ink',         p: [['grow-3', -.074, -.150, 1, 1.03, 1, B], ['grow-3', .075, -.152, -1, 1.03, .84, B], ['grow-3', -.072, -.002, -2, 1.03, .68, B], ['grow-3', .076, -.001, 1, 1.03, .54, B], ['grow-3', -.074, .147, 0, 1.03, .42, B], ['grow-3', .074, .150, 2, 1.03, .30, B]], at: 'own' },
  { n: 'sitting, three times', p: [['feet-1', -.028, -.012, -5, 1, .8, T], ['feet-2', -.028, -.012, -5, 1, .8, T], ['feet-1', .0, 0, 0, 1, 1, B], ['feet-2', 0, 0, 0, 1, 1, B], ['feet-1', .028, .012, 5, 1, .9, D], ['feet-2', .028, .012, 5, 1, .9, D]] },
  { n: 'hare, folded',       p: [['hare-1', 0, 0, 0, 1.12, 1, B], 0, 0, 0, 0, 0], crease: [0, .02, 33, .018] },
  { n: 'cat, dreaming',      p: [['cat-1', .0, .0, 24, 1.95, 1, T], 0, ['cat-1', 0, .0, 12, 1.42, 1, T], 0, ['cat-1', 0, .0, 0, .95, 1, B], ['cat-2', 0, .0, 0, .95, 1, D]], at: 'own' },
  { n: 'dancers, pulled',    p: [['pair-1', -.02, -.075, 0, 1, 1, B, { stretch: [.075, .19] }], ['pair-2', .02, -.075, 0, 1, 1, B, { stretch: [.075, .19] }], 0, 0, 0, 0] },
  { n: 'all at once',        p: [['grow-1', -.045, -.085, -6, 1.7, 1, T], 0, ['grow-2', .045, .010, 5, 1.7, 1, T], 0, 0, ['grow-3', -.030, .115, -3, 1.7, 1, B]], at: 'own' },
  { n: 'hare, dealt',        p: [['hare-1', -.070, .01, -17, .82, 1, T], 0, ['hare-1', 0, -.012, 0, .82, 1, T], 0, ['hare-1', .070, .01, 17, .82, 1, B], 0] },
  { n: 'feet in the flowers', p: [['grow-4', -.115, -.13, 0, 1.9, .9, T], ['grow-4', .110, .015, 25, 2.3, .9, T], ['grow-4', -.095, .155, 10, 2.0, .9, T], ['feet-1', 0, 0, 0, 1, 1, B], ['feet-2', 0, 0, 0, 1, 1, B], ['feet-3', 0, 0, 0, 1, 1, B]] },
  { n: 'dancers, cut up',    p: [['pair-1', 0, 0, 0, 1.1, 1, B], ['pair-2', 0, 0, 0, 1.1, 1, B], 0, 0, 0, 0], slip: [.036, .085, 8] },
];

/* where the picture sits on each screen */
const MID = { 'cat-1': [-.004, .029], 'cat-2': [-.004, .029], 'cat-3': [.050, -.092], 'cat-4': [.050, -.092], 'feet-1': [0, -.038], 'feet-2': [.002, .071], 'feet-3': [0, .071], 'grow-1': [-.001, -.158], 'grow-2': [.003, -.001], 'grow-3': [.001, .159], 'grow-4': [0, 0], 'hare-1': [0, 0], 'hare-2': [0, 0], 'pair-1': [0, -.012], 'pair-2': [0, -.012] };
window.SCREENS = [...new Set(SHIRTS.flatMap((s) => s.p.filter(Boolean).map((p) => p[0])))];
{ const lin = (h) => [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  for (const s of SHIRTS) { s.layer = s.p.map((p) => p ? SCREENS.indexOf(p[0]) : -1); s.ink = s.p.map((p) => lin(p ? p[6] : B)); s.a = new Float32Array(24); s.b = new Float32Array(24); s.c = new Float32Array(24); s.i = new Float32Array(s.ink.flat());
    s.p.forEach((p, i) => { if (!p) return; const [n, x, y, r, k, amt, , e = {}] = p, t = r * Math.PI / 180, m = s.at === 'own' ? MID[n] : [0, 0]; s.a.set([Math.cos(t) / k, Math.sin(t) / k, x, y], i * 4); s.b.set([m[0], m[1], amt, 0], i * 4); s.c.set([...(e.stretch || [9, 0]), ...(e.out || [8, 9])], i * 4); });
    const c = s.crease; s.g = new Float32Array([...(s.slip || [1, 0, 0]), 0, ...(s.wave || [1, 0]), 0, 0, ...(c ? [Math.sin(c[2] * Math.PI / 180), Math.cos(c[2] * Math.PI / 180), 0, c[3]] : [0, 1, 9, 0])]); if (c) s.g[10] = s.g[8] * c[0] + s.g[9] * c[1]; } }
/* what the ink does. q: a point on the shirt in metres (across, down from the neck). Returns how much of pass i is on the cloth there */
window.INK = `
uniform sampler2DArray art; uniform vec4 pa[6], pb[6], pc[6]; uniform vec3 ink[6]; uniform vec4 pg[3];
float h1(float x) { return fract(sin(x * 127.1 + 311.7) * 43758.5453); }
vec3 lay(vec2 q, out float gap) { vec2 p = q - vec2(0., .372); float band = floor(p.y / pg[0].x + .5 + .23 * sin(p.y * 61. + pg[0].z)); float j = h1(band + pg[0].z * 17.); p.x += pg[0].y * (j < .30 ? 0. : (j - .62) * 1.6); p.x += pg[1].y * sin(p.y / pg[1].x * 6.2832) ; float d = dot(p, pg[2].xy) - pg[2].z; gap = pg[2].w > 0. ? smoothstep(pg[2].w * .5, pg[2].w * .5 + .0012, abs(d) + .0016 * sin(dot(p, vec2(-pg[2].y, pg[2].x)) * 70.)) : 1.; p -= pg[2].xy * sign(d) * pg[2].w * .5 * step(1e-5, pg[2].w); return vec3(p, 0.); }
float film(int i, vec2 p, vec2 dx, vec2 dy, float layer, float grain) { vec4 a = pa[i], b = pb[i], c = pc[i]; vec2 r = p - a.zw; mat2 m = mat2(a.x, -a.y, a.y, a.x); r = m * r + b.xy; float dry = 0.; if (r.y > c.x) { float t = (r.y - c.x) / c.y; if (t < 1.) { dry = sin(t * 3.1416) * .34; dy.y = 0.; dx.y = 0.; r.y = c.x; r.x += .0011 * (noise(vec3(p.x * 60., p.y * 26., 3.)) - .5); } else r.y -= c.y; }
  vec2 uv = r / .40 * vec2(1., .8) + .5; if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return 0.; float k = textureGrad(art, vec3(uv, layer), m * dx / .4 * vec2(1., .8), m * dy / .4 * vec2(1., .8)).r;
  float s = b.z - dry - smoothstep(c.z, c.w, p.y) * .7; float n = .42 * noise(vec3(p.x * 330., p.y * 24., float(i))) + .28 * noise(vec3(p * 620., float(i) + 9.)) + .30 * grain; float show = smoothstep(s * 1.06 + .10, s * 1.06 - .16, n); return k * mix(show, 1., smoothstep(.93, .99, s)); }`;
