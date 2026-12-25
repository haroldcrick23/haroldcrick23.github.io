import * as T from './three.js?v=5';

/* The butterfly knife. Two bowed handles on pins, a swept blade, and a finish that never holds still.
   DESIGNS is the list of looks. Each has a pattern, four colors, and the metal of the handles. A different one comes out every time.
   Patterns: aurora, lava, marble, oil, nebula, contour, mercury, caustic, waves, veins, storm, scales, silk */
export const DESIGNS = [
  { is: 'aurora',  c: ['#04101c', '#19f0a2', '#28b4ff', '#b04dff'], plate: '#15181d', trim: '#9fe8d2' },
  { is: 'lava',    c: ['#120806', '#ff3d08', '#ffb01f', '#fff2b8'], plate: '#1a1614', trim: '#d8791f' },
  { is: 'marble',  c: ['#f6f4ee', '#0c0c0e', '#8d8d92', '#ffffff'], plate: '#0f0f11', trim: '#e9e6dd' },
  { is: 'oil',     c: ['#ff3f9a', '#ffd34a', '#2be0c8', '#4b46ff'], plate: '#22242a', trim: '#c9ced8' },
  { is: 'nebula',  c: ['#070318', '#ff4f9e', '#5a3bff', '#8ff4ff'], plate: '#12101c', trim: '#c7b6ff' },
  { is: 'contour', c: ['#0a0a0c', '#ff5a1f', '#ffe9d6', '#ff2f6d'], plate: '#e8e4da', trim: '#ff5a1f' },
  { is: 'mercury', c: ['#dfe6ee', '#9fb4ff', '#ffd9f3', '#ffffff'], plate: '#2b2e35', trim: '#f2f5f8' },
  { is: 'caustic', c: ['#02384f', '#0fb7c9', '#c9fff4', '#0a6fd6'], plate: '#0d1f2a', trim: '#a8f0ea' },
  { is: 'waves',   c: ['#f7f5ef', '#0a0a0b', '#f7f5ef', '#0a0a0b'], plate: '#f1eee6', trim: '#1a1a1c' },
  { is: 'veins',   c: ['#0d2b2a', '#f3b942', '#fff0b0', '#174a45'], plate: '#101515', trim: '#efb544' },
  { is: 'storm',   c: ['#0a0620', '#7a5cff', '#e4dcff', '#2d1a86'], plate: '#17151f', trim: '#a394ff' },
  { is: 'scales',  c: ['#0b3b2e', '#18d17c', '#f4e26a', '#0a7f8f'], plate: '#101915', trim: '#d9c65a' },
  { is: 'silk',    c: ['#ff5470', '#ffb36b', '#7a4dff', '#22d3ee'], plate: '#17171b', trim: '#ffd9b8' },
  { is: 'silk',    c: ['#0057ff', '#e9f1ff', '#ff3b2f', '#ffd400'], plate: '#ece9e2', trim: '#0057ff' },
  { is: 'veins',   c: ['#f4f1ea', '#d79a2b', '#ffe49a', '#dcd6c8'], plate: '#ebe7de', trim: '#d79a2b' },
  { is: 'aurora',  c: ['#1a0312', '#ff2e93', '#ff9d3c', '#7b2cff'], plate: '#1b1218', trim: '#ffb3d4' },
  { is: 'marble',  c: ['#0b3fb8', '#f5f7ff', '#071d5c', '#9fc0ff'], plate: '#10131c', trim: '#dfe8ff' },
  { is: 'lava',    c: ['#041014', '#00c2ff', '#7dffea', '#ffffff'], plate: '#11181b', trim: '#6fdcf0' },
  { is: 'contour', c: ['#f3efe6', '#111114', '#d8332a', '#111114'], plate: '#121214', trim: '#d8332a' },
  { is: 'mercury', c: ['#ffcf6a', '#ff9ad1', '#fff1c9', '#ffb347'], plate: '#231d14', trim: '#ffdf9a' },
  { is: 'scales',  c: ['#2a0a3f', '#ff4fd8', '#4fe3ff', '#7030ff'], plate: '#17111e', trim: '#f0b0ff' },
  { is: 'caustic', c: ['#3b0a2a', '#ff4d6d', '#ffe2c9', '#b1127a'], plate: '#201218', trim: '#ffc2b0' },
  { is: 'nebula',  c: ['#030d12', '#2affc6', '#ff8a3d', '#f7ffe0'], plate: '#0f1517', trim: '#a5ffe5' },
  { is: 'oil',     c: ['#16161a', '#7dff5a', '#ff4df0', '#ffe14d'], plate: '#111114', trim: '#b6ff9a' }
];
const KINDS = ['aurora', 'lava', 'marble', 'oil', 'nebula', 'contour', 'mercury', 'caustic', 'waves', 'veins', 'storm', 'scales', 'silk'];
export const PIN = .060, LONG = 1.42, BOW = .085;
const PI = Math.PI, bow = (x) => 4 * BOW * (x / LONG) * (1 - x / LONG), mix = (a, b, k) => a + (b - a) * k, clamp = (x) => Math.min(1, Math.max(0, x));

const FINISH = /* glsl */`
  varying vec3 vKnife, vAx, vAy; vec2 kSlope; uniform float uT, uSeed; uniform int uKind; uniform vec3 uC[4];
  float kGlow; float kRough; float kMetal;
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 h22(vec2 p) { float n = h21(p); return vec2(n, h21(p + n + 7.1)); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1.)), f.x), f.y); }
  float fbm(vec2 p) { float a = .5, s = 0.; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 4; i++) { s += a * vn(p); p = m * p + 3.7; a *= .5; } return s / .9375; }
  vec3 pal(float x) { x = fract(x) * 4.; int i = int(floor(x)); float f = smoothstep(0., 1., fract(x)); vec3 a = i == 0 ? uC[0] : i == 1 ? uC[1] : i == 2 ? uC[2] : uC[3], b = i == 0 ? uC[1] : i == 1 ? uC[2] : i == 2 ? uC[3] : uC[0]; return mix(a, b, f); }
  vec2 cell(vec2 p, float t) { vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = h22(i + g); o = .5 + .42 * sin(t + 6.283 * o); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return vec2(a, b); }
  vec3 finish(vec2 q) {
    float t = uT; vec2 p = q * 5. + uSeed; kGlow = 0.; kRough = .26; kMetal = .85; kSlope = vec2(0.); vec3 c = uC[0];
    if (uKind == 0) {                                                // curtains of light, drifting
      vec2 w = vec2(p.x * .8 - t * .30, p.y * .5); float f = fbm(w + vec2(fbm(w * 1.3 + t * .22) * 1.6, t * .12)), r = pow(.5 + .5 * sin(p.x * 3.4 + f * 9. - t * 1.5), 3.), s = .5 + .5 * sin(p.x * 1.3 - t * .7 + f * 5.); vec3 l = mix(mix(uC[1], uC[2], s), uC[3], smoothstep(.45, .8, f)); c = mix(uC[0], l, .25 + .75 * r); kGlow = .55 * r; kRough = .20; }
    else if (uKind == 1) {                                           // a crust that keeps cracking open
      vec2 w = p * 1.05 + vec2(-t * .16, 0.) + .55 * vec2(fbm(p * .9 + t * .10), fbm(p * .9 + 9. - t * .08)); vec2 d = cell(w * 1.35, t * .45); float e = d.y - d.x, k = 1. - smoothstep(.0, .20, e), v = .6 + .4 * sin(t * 2.1 + p.x * 1.5); vec3 hot = mix(uC[1], mix(uC[2], uC[3], smoothstep(.55, 1., k)), smoothstep(.2, .8, k)); c = mix(uC[0] * (1. + 1.5 * fbm(p * 5.)), hot, k); kGlow = k * k * (1.0 + .5 * v); kRough = mix(.62, .3, k); kMetal = .35; }
    else if (uKind == 2) {                                           // ink folding into water
      vec2 w = p * vec2(.55, .80) + vec2(-t * .10, 0.); vec2 a = vec2(fbm(w + t * .10), fbm(w + vec2(5.2, 1.3) - t * .07)), b = vec2(fbm(w + 2.6 * a + vec2(1.7, 9.2) + t * .09), fbm(w + 2.6 * a + vec2(8.3, 2.8) - t * .06)); float f = fbm(w + 1.9 * b), v = .5 + .5 * sin(f * 17. - t * .5); c = mix(uC[0], uC[1], smoothstep(.40, .60, v)); c = mix(c, uC[2], .35 * smoothstep(.55, .9, b.x)); kMetal = .25; kRough = .16; }
    else if (uKind == 3) {                                           // oil on water
      vec2 w = p * vec2(.40, .62); float f = fbm(w + vec2(-t * .12, 0.) + 1.7 * fbm(w * 1.2 + t * .13)); float a = f * 3.2 - t * .10 + p.x * .10; c = pal(a); c = mix(c, vec3(dot(c, vec3(.33))), -.35) * (.75 + .5 * vn(w * 3. + f * 6.)); kRough = .14; kMetal = 1.; }
    else if (uKind == 4) {                                           // gas and stars
      vec2 w = p * .8 + vec2(-t * .13, t * .02); float a = fbm(w + fbm(w * 1.7 - t * .06) * 1.4), b = fbm(w * 1.6 + 7. + t * .05); c = mix(uC[0], uC[2], smoothstep(.35, .75, a)); c = mix(c, uC[1], smoothstep(.52, .82, b) * .9); c += uC[3] * pow(smoothstep(.45, .95, a * b * 2.6), 2.) * .5; float s = 0.; for (int k = 0; k < 2; k++) { vec2 g = p * (5. + 4. * float(k)) + vec2(-t * (.25 + .22 * float(k)), 0.), i = floor(g), f = fract(g) - .5, o = h22(i + float(k) * 31.) - .5; float on = step(.72, h21(i + 3.3)); s += on * smoothstep(.13, .0, length(f - o * .6)) * (.5 + .5 * sin(t * 4. + 40. * h21(i))); } c += s * vec3(1.); kGlow = .20 * a + s * 1.4; kRough = .2; kMetal = .7; }
    else if (uKind == 5) {                                           // a map whose hills keep moving
      vec2 w = p * vec2(.42, .55); float f = vn(w * 1.5 + vec2(-t * .12, t * .05)) * .8 + .45 * vn(w * 3. - t * .10), g = f * 8.5 - t * .30, e = abs(fract(g) - .5) / (fwidth(g) + 1e-4), l = 1. - smoothstep(1.0, 2.2, e), big = 1. - smoothstep(1.8, 3.2, abs(fract(g / 5.) - .5) / (fwidth(g / 5.) + 1e-4)); vec3 ln = mix(uC[1], uC[3], smoothstep(.55, .95, f)); c = mix(uC[0], ln, l); c = mix(c, uC[2], big); kGlow = .30 * max(l, big) * (1. - step(.5, uC[0].r)); kMetal = .35; kRough = .30; }
    else if (uKind == 6) {                                           // liquid metal
      vec2 w = p * vec2(.55, .75); vec2 e = vec2(.05, 0.);
      #define HILL(z) (fbm((z) + vec2(-t * .26, 0.) + vn((z) * 1.6 + t * .22)) + .10 * sin((z).x * 5. - t * 2.2 + 3. * (z).y))
      float f = HILL(w), fx = HILL(w + e.xy), fy = HILL(w + e.yx); kSlope = vec2(fx - f, fy - f) / .05 * .34; c = mix(uC[0], uC[1], smoothstep(.35, .7, f)); c = mix(c, uC[2], smoothstep(.55, .85, vn(w * 1.6 - t * .2))); kRough = .11; kMetal = 1.; c *= 1.25; }
    else if (uKind == 7) {                                           // sunlight on a pool floor
      vec2 w = p * 1.0 + .35 * vec2(sin(t * .7 + p.y * 2.), cos(t * .6 + p.x * 1.6)); vec2 a = cell(w * 1.15, t * 1.1), b = cell(w * 1.9 + 4., -t * 1.3); float k = pow(1. - smoothstep(0., .42, a.y - a.x), 2.) + .6 * pow(1. - smoothstep(0., .38, b.y - b.x), 2.); c = mix(uC[0], uC[3], fbm(p * .7 - t * .1)); c = mix(c, uC[1], .55 * fbm(p + t * .15)); c += uC[2] * k * .8; kGlow = .5 * k; kRough = .16; kMetal = .5; }
    else if (uKind == 8) {                                           // black and white, never at rest
      float b = .55 * sin(p.x * 1.15 - t * 1.1) + .30 * sin(p.x * 2.6 + t * .8), g = (p.y * 1.05 + b * .75) * 3.6 + .9 * sin(p.x * .7 - t * .5), a = abs(fract(g) - .5) - .25 - .12 * sin(p.x * 1.7 - t * 1.4); c = mix(uC[0], uC[1], smoothstep(-1., 1., a / (fwidth(g) + 1e-4))); kMetal = .15; kRough = .20; }
    else if (uKind == 9) {                                           // gold finding its way through stone
      vec2 w = p * .8 + .5 * vec2(fbm(p * .8), fbm(p * .8 + 4.)); vec2 d = cell(w * vec2(.95, 1.1), 1.7 + .22 * t); float e = d.y - d.x, k = 1. - smoothstep(.02, .075, e), run = pow(.5 + .5 * sin(p.x * 1.8 - t * 2.4 + 3. * fbm(p)), 4.); vec3 st = mix(uC[0], uC[3], fbm(p * 2.4 + 2. * fbm(p * 1.3))); c = mix(st, mix(uC[1], uC[2], run), k); kGlow = k * (.12 + .7 * run); kMetal = mix(.10, 1., k); kRough = mix(.30, .16, k); }
    else if (uKind == 10) {                                          // weather, with lightning
      vec2 w = p * vec2(.7, 1.); float cl = fbm(w + vec2(-t * .35, 0.) + fbm(w * 1.5 + t * .2)), z = 0.; for (int k = 0; k < 3; k++) { float fk = float(k), y = .75 * (fbm(vec2(p.x * 1.4 + fk * 9., t * 1.7 + fk * 3.)) - .5) + .35 * (vn(vec2(p.x * 6., t * 9. + fk * 5.)) - .5), on = smoothstep(.35, .75, vn(vec2(t * 2.6 + fk * 11., fk))); z += on * (.020 / (abs(q.y * 5. - y * 1.6) + .012)); } z = min(z, 1.6); c = mix(uC[0], uC[3], smoothstep(.3, .8, cl)); c = mix(c, uC[1], .5 * smoothstep(.55, .9, cl)); c += mix(uC[1], uC[2], min(z, 1.)) * z * .8; kGlow = .10 * cl + .9 * z; kRough = .25; kMetal = .6; }
    else if (uKind == 11) {                                          // scales, with a shiver running down them
      vec2 g = vec2(p.x * 2.0, p.y * 2.3); float r = floor(g.x), top = 9.; vec2 id = vec2(0.), off = vec2(0.); for (int k = 1; k >= -1; k--) { float cx = r + float(k), o = mod(cx, 2.) * .5; vec2 cc = vec2(cx, floor(g.y - o + .5) + o); float d = length((g - cc) * vec2(.80, 1.05)); if (d < .72 && top > 8.) { top = d; id = cc; off = g - cc; } } float s = h21(id), v = .5 + .5 * sin(id.x * .75 - t * 3.2 + s * 1.2), rim = smoothstep(.50, .70, top); c = mix(uC[0], uC[3], s); c = mix(c, uC[1], smoothstep(.2, .9, v)); c = mix(c, uC[2], pow(v, 6.) * .85); c *= 1. - .75 * rim; kGlow = .18 * pow(v, 6.); kSlope = -off * .75; kRough = .20; kMetal = .9; }
    else {                                                           // ribbons of silk
      vec2 w = p * vec2(.42, .55); float a = w.x * 1.1 - t * .16 + .75 * sin(w.y * 2.2 + w.x * 1.7 - t * .8) * .35 + .5 * fbm(w * 1.2 + t * .15); c = pal(a * .55); float s = .5 + .5 * sin(a * 21. + 2. * sin(w.y * 3. - t * .6)); c *= .72 + .5 * s; kSlope = vec2(.25, .5) * cos(a * 21. + 2. * sin(w.y * 3. - t * .6)) * .55; kRough = .20; kMetal = .75; }
    return max(c, vec3(0.)); }`;

export function makeKnife(scene) {
  const group = new T.Group(), blade = new T.Group(), H1 = new T.Group(), H2 = new T.Group(); group.add(blade, H1, H2); scene.add(group);
  const u = { uT: { value: 0 }, uSeed: { value: 0 }, uKind: { value: 0 }, uC: { value: [0, 1, 2, 3].map(() => new T.Color()) } };
  const alive = (o, kind) => { const edge = kind === 'ground'; const m = new T.MeshPhysicalMaterial(o); m.customProgramCacheKey = () => 'knife-' + kind; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 flow; varying vec3 vKnife, vAx, vAy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKnife = flow; vAx = normalMatrix * vec3(1., 0., 0.); vAy = normalMatrix * vec3(0., 1., 0.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FINISH).replace('#include <map_fragment>', `vec3 fin_ = finish(vKnife.xy); diffuseColor.rgb = fin_;${edge ? ' float gr_ = clamp(vKnife.z, 0., 1.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, .98), .82 * gr_); kGlow *= 1. - gr_; kMetal = mix(kMetal, 1., gr_); kRough = mix(kRough, .16, gr_); kSlope *= 1. - gr_;' : kind === 'blade' ? ' { float cx_ = vKnife.x / 1.42, y_ = vKnife.y - .272 * cx_ * (1. - cx_), in_ = smoothstep(.27, .33, vKnife.x) * (1. - smoothstep(.86, .94, vKnife.x)), d_ = (y_ + .036) / .017; kSlope.y += -y_ * 3.2 + in_ * step(abs(d_), 1.) * sin(d_ * 3.1416) * 1.1; diffuseColor.rgb *= 1. - .35 * in_ * smoothstep(1., .5, abs(d_)); }' : ' kSlope.y += -vKnife.y * 0.;'}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal - normalize(vAx) * kSlope.x - normalize(vAy) * kSlope.y);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += fin_ * kGlow;'); }; return m; };
  const skin = alive({ envMapIntensity: 2.0, clearcoat: .7, clearcoatRoughness: .06, side: T.DoubleSide }, 'blade'), ground = alive({ envMapIntensity: 1.9, clearcoat: .5, clearcoatRoughness: .08, side: T.DoubleSide }, 'ground'), inlay = alive({ envMapIntensity: 1.5, clearcoat: 1, clearcoatRoughness: .04 }, 'inlay');
  const plate = new T.MeshPhysicalMaterial({ color: 0x17181b, metalness: .9, roughness: .40, envMapIntensity: 2.4, clearcoat: .45, clearcoatRoughness: .22 }), trim = new T.MeshStandardMaterial({ color: 0xdddddd, metalness: 1, roughness: .20, envMapIntensity: 1.9 }), steel = new T.MeshStandardMaterial({ color: 0xaeb3bb, metalness: 1, roughness: .28, envMapIntensity: 1.7 }), dark = new T.MeshStandardMaterial({ color: 0x34373d, metalness: .8, roughness: .45, envMapIntensity: 1.8 });
  const add = (G, g, m) => { const q = new T.Mesh(g, m); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; G.add(q); return q; };
  const flow = (g, fn) => { const p = g.attributes.position, f = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) f.set(fn(p.getX(i), p.getY(i), p.getZ(i)), i * 3); g.setAttribute('flow', new T.BufferAttribute(f, 3)); return g; };

  /* The blade: it follows the bow of the handles, so it can hide between them */
  const B0 = .11, B1 = 1.33, mid = (X) => .8 * bow(X), k_ = (X, a, b, p) => Math.pow(clamp((X - a) / (b - a)), p);
  const dull = (X) => mid(X) - mix(.076, .070, k_(X, .1, .3, 1)) - .012 * k_(X, .3, .74, 1.5) + .030 * k_(X, .80, B1, 1.4), sharp = (X) => mid(X) + .076 + .020 * k_(X, .24, .80, 1.3) - (.096 + .051) * k_(X, .82, B1, 2.2), thick = (X) => .016 * (1 - .80 * k_(X, .55, B1, 1.6)), line = (X) => mix(dull(X), sharp(X), mix(.98, .60, k_(X, .17, .34, .8)));
  function sweep(n, section, x0, x1, m, G) { const P = [], ix = [], S = []; for (let i = 0; i <= n; i++) { const X = mix(x0, x1, 1 - Math.pow(1 - i / n, 1.25)); S.push(section(X).map(([y, z, g]) => [X, y, z, g || 0])); } const w = S[0].length, F = []; for (let e = 0; e < w; e++) { const b = P.length / 3; for (let i = 0; i <= n; i++) for (const f of [e, (e + 1) % w]) { P.push(S[i][f][0], S[i][f][1], S[i][f][2]); F.push(S[i][f][0], S[i][f][1], S[i][f][3]); } for (let i = 0; i < n; i++) { const a = b + i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('flow', new T.Float32BufferAttribute(F, 3)); g.setIndex(ix); g.computeVertexNormals(); return add(G, g, m); }
  sweep(90, (X) => { const t = thick(X), d = dull(X), l = line(X), f = k_(X, .62, .80, 1); return [[d, t * mix(.85, .25, f)], [mix(d, l, .26), t], [l, t], [l, -t], [mix(d, l, .26), -t], [d, -t * mix(.85, .25, f)]]; }, B0, B1, skin, blade);
  sweep(90, (X) => { const t = thick(X), l = line(X), s = sharp(X); return [[l, t, .35], [mix(l, s, .80), t * .30, .62], [s, .0004, 1], [s, -.0004, 1], [mix(l, s, .80), -t * .30, .62], [l, -t, .35]]; }, B0, B1, ground, blade);
  { const s = new T.Shape(); s.moveTo(.16, dull(.16)); s.quadraticCurveTo(.08, -.070, .035, -PIN - .046); s.absarc(0, -PIN, .056, -.95, -PI, true); s.quadraticCurveTo(-.034, 0, -.056, PIN); s.absarc(0, PIN, .056, PI, .95, true); s.quadraticCurveTo(.08, .072, .16, sharp(.16)); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .026, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 2, curveSegments: 18 }); g.translate(0, 0, -.013); add(blade, flow(g, (x, y) => [x, y, 0]), skin); }

  /* A handle: two plates, a long window with the finish set into it, pins, a spine between them */
  const wide = (x) => .057 - .009 * Math.sin(PI * clamp((x - .02) / .36)) + .005 * k_(x, .5, 1.2, 1.2), curve = (s, a, b, off, n, move) => { for (let i = 0; i <= n; i++) { const x = mix(a, b, i / n), y = bow(x) + off(x); i || !move ? s.lineTo(x, y) : s.moveTo(x, y); } };
  const slot = (P, a, b, w) => { const n = 26; for (let i = 0; i <= n; i++) { const x = mix(a, b, i / n), y = bow(x) - w; i ? P.lineTo(x, y) : P.moveTo(x, y); } for (let i = 1; i < 10; i++) { const q = -PI / 2 + i / 10 * PI; P.lineTo(b + Math.cos(q) * w, bow(b) + Math.sin(q) * w); } for (let i = n; i >= 0; i--) { const x = mix(a, b, i / n); P.lineTo(x, bow(x) + w); } for (let i = 1; i < 10; i++) { const q = PI / 2 + i / 10 * PI; P.lineTo(a + Math.cos(q) * w, bow(a) + Math.sin(q) * w); } P.closePath(); return P; };
  const face = () => { const s = new T.Shape(); curve(s, .03, LONG - .05, (x) => -wide(x), 44, true); s.quadraticCurveTo(LONG + .008, -wide(LONG), LONG + .004, .012); s.quadraticCurveTo(LONG, wide(LONG) + .006, LONG - .07, bow(LONG - .07) + wide(LONG)); for (let i = 44; i >= 0; i--) { const x = mix(.03, LONG - .07, i / 44); s.lineTo(x, bow(x) + wide(x)); } for (let i = 1; i < 14; i++) { const q = 1.05 + i / 14 * (2 * PI - 2.1); s.lineTo(Math.cos(q) * .060, Math.sin(q) * .060); } s.closePath();
    for (const [x, w] of [[.235, .015], [.305, .017], [1.285, .019]]) { const p = new T.Path(); p.absellipse(x, bow(x), w, w, 0, 2 * PI, true); s.holes.push(p); } s.holes.push(slot(new T.Path(), .44, 1.17, .029)); return s; };
  const handle = (G, sg, latch) => { const s = face(), side = new T.ExtrudeGeometry(s, { depth: .014, bevelEnabled: true, bevelSize: .005, bevelThickness: .006, bevelSegments: 3, curveSegments: 16 }), pane = new T.ExtrudeGeometry(slot(new T.Shape(), .44, 1.17, .0225), { depth: .010, bevelEnabled: true, bevelSize: .0065, bevelThickness: .010, bevelSegments: 4 });
    for (const z of [1, -1]) { const g = side.clone(); g.translate(0, 0, z > 0 ? .026 : -.040); add(G, g, plate); const p = pane.clone(); p.translate(0, 0, z > 0 ? .026 : -.036); add(G, flow(p, (x, y) => [-x * .9 - .2, y * 1.5 + sg * .3, 0]), inlay); const pin = add(G, new T.CylinderGeometry(.026, .026, .010, 28), trim); pin.rotation.x = PI / 2; pin.position.z = z * .0475; const hex = add(G, new T.CylinderGeometry(.012, .012, .0112, 6), dark); hex.rotation.x = PI / 2; hex.position.z = z * .0478; }
    { const m = new T.Shape(); curve(m, .60, 1.36, () => -.020, 24, true); for (let i = 24; i >= 0; i--) { const x = mix(.60, 1.36, i / 24); m.lineTo(x, bow(x) - .046); } m.closePath(); const g = new T.ExtrudeGeometry(m, { depth: .046, bevelEnabled: false }); g.translate(0, 0, -.023); if (sg < 0) g.scale(1, 1, 1); add(G, g, dark); }
    if (latch) { const a = add(G, new T.BoxGeometry(.13, .024, .024), trim); a.position.set(LONG + .045, -.004, 0); a.rotation.z = -.35; const b = add(G, new T.BoxGeometry(.022, .062, .034), trim); b.position.set(LONG + .100, -.026, 0); b.rotation.z = -.35; } };
  handle(H1, -1, false); handle(H2, 1, true);

  const Q = new T.Matrix4(), R = new T.Matrix4(), S = new T.Matrix4();
  const set = (m, h1, h2, s = 1) => { blade.matrix.copy(m); H1.matrix.copy(m).multiply(Q.makeTranslation(0, -PIN * s, 0)).multiply(R.makeRotationZ(h1)); H2.matrix.copy(m).multiply(Q.makeTranslation(0, PIN * s, 0)).multiply(R.makeRotationZ(h2)); for (const g of [H1, H2, blade]) { g.matrixAutoUpdate = false; g.matrixWorldNeedsUpdate = true; } };
  const wear = (i) => { const d = DESIGNS[i]; u.uKind.value = KINDS.indexOf(d.is); d.c.forEach((c, k) => u.uC.value[k].set(c)); u.uSeed.value = Math.random() * 40; plate.color.set(d.plate); const pale = plate.color.r > .5; if (!pale) plate.color.multiplyScalar(3.4).offsetHSL(0, 0, .02); plate.metalness = pale ? .2 : .5; plate.roughness = pale ? .36 : .42; trim.color.set(d.trim); knife.now = i; };
  /* the bag: every design comes out once before any comes back */
  let bag = []; const next = () => { if (!bag.length) { let last = -1; try { last = +(localStorage.getItem('knife') ?? -1); } catch (e) { } bag = DESIGNS.map((_, i) => i).sort(() => Math.random() - .5); if (bag[bag.length - 1] === last || DESIGNS[bag[bag.length - 1]].is === DESIGNS[knife.now]?.is) bag.unshift(bag.pop()); } let i = bag.pop(); if (knife.now >= 0 && DESIGNS[i].is === DESIGNS[knife.now].is && bag.length) { const j = bag.pop(); bag.push(i); i = j; } wear(i); try { localStorage.setItem('knife', i); } catch (e) { } };
  const knife = { group, set, wear, next, now: -1, time: u.uT, parts: { H1, H2, blade } }; group.visible = false; return knife; }
