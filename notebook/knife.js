import * as T from './three.js?v=5';

/* The butterfly knife: plain stainless steel, brushed. Two bowed handles on pins and a swept blade with a bright ground edge */
export const PIN = .060, LONG = 1.42, BOW = .085;
const PI = Math.PI, bow = (x) => 4 * BOW * (x / LONG) * (1 - x / LONG), mix = (a, b, k) => a + (b - a) * k, clamp = (x) => Math.min(1, Math.max(0, x));

export function makeKnife(scene, envMap) {                              // envMap: what the steel mirrors
  const group = new T.Group(), blade = new T.Group(), H1 = new T.Group(), H2 = new T.Group(); group.add(blade, H1, H2); scene.add(group);
  /* Brushed steel: fine lines left by the belt. They bend the reflection a little across the grain and never quite shine the same */
  const brushed = (o, along, fine) => { const m = new T.MeshStandardMaterial({ metalness: 1, side: T.DoubleSide, envMap, ...o }); m.customProgramCacheKey = () => 'steel' + along + fine; m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKnife, vAcross, vAlong;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvKnife = position; vAcross = normalMatrix * vec3(0., 1., 0.); vAlong = normalMatrix * vec3(1., 0., 0.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
  varying vec3 vKnife, vAcross, vAlong; float grain_;
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1.)), f.x), f.y); }
  float lines(vec2 p, float k) { vec2 q = p * vec2(k, ${along ? '2.2' : '7.'}); return (vn(q) - .5) * (1. - smoothstep(.35, 1.2, fwidth(q.x))); }`)
      .replace('#include <roughnessmap_fragment>', `vec2 at_ = ${along ? 'vec2(vKnife.y - .34 * (vKnife.x / 1.42) * (1. - vKnife.x / 1.42), vKnife.x)' : 'vKnife.xy'}; grain_ = lines(at_, ${fine}.) + .8 * lines(at_ + 3.1, ${fine / 2}.); float roughnessFactor = roughness * (1. + .35 * grain_);`)
      .replace('#include <normal_fragment_maps>', `normal = normalize(normal + normalize(${along ? 'vAcross' : 'vAlong'}) * grain_ * .040 + normalize(vAcross) * at_.${along ? 'x * 4.6' : 'y * 1.5'} + normalize(vAlong) * (vKnife.x - .70) * ${along ? '.16' : '.30'});`); }; return m; };
  const skin = brushed({ color: 0xd6d9dd, roughness: .22, envMapIntensity: 1 }, false, 260), ground = brushed({ color: 0xf2f3f5, roughness: .12, envMapIntensity: 1.1 }, false, 420), plate = brushed({ color: 0xd3d6da, roughness: .24, envMapIntensity: 1 }, true, 300);
  const trim = new T.MeshStandardMaterial({ color: 0xe2e4e8, metalness: 1, roughness: .16, envMap }), dark = new T.MeshStandardMaterial({ color: 0x8b8f96, metalness: 1, roughness: .34, envMap });
  const add = (G, g, m) => { const q = new T.Mesh(g, m); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; G.add(q); return q; };

  /* The blade: it follows the bow of the handles, so it can hide between them */
  const B0 = .11, B1 = 1.33, mid = (X) => .8 * bow(X), k_ = (X, a, b, p) => Math.pow(clamp((X - a) / (b - a)), p);
  const dull = (X) => mid(X) - mix(.076, .070, k_(X, .1, .3, 1)) - .012 * k_(X, .3, .74, 1.5) + .030 * k_(X, .80, B1, 1.4), sharp = (X) => mid(X) + .076 + .020 * k_(X, .24, .80, 1.3) - (.096 + .051) * k_(X, .82, B1, 2.2), thick = (X) => .016 * (1 - .80 * k_(X, .55, B1, 1.6)), line = (X) => mix(dull(X), sharp(X), mix(.98, .60, k_(X, .17, .34, .8)));
  function sweep(n, section, x0, x1, m, G) { const P = [], ix = [], S = []; for (let i = 0; i <= n; i++) { const X = mix(x0, x1, 1 - Math.pow(1 - i / n, 1.25)); S.push(section(X).map(([y, z, g]) => [X, y, z, g || 0])); } const w = S[0].length, F = []; for (let e = 0; e < w; e++) { const b = P.length / 3; for (let i = 0; i <= n; i++) for (const f of [e, (e + 1) % w]) { P.push(S[i][f][0], S[i][f][1], S[i][f][2]); F.push(S[i][f][0], S[i][f][1], S[i][f][3]); } for (let i = 0; i < n; i++) { const a = b + i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return add(G, g, m); }
  sweep(90, (X) => { const t = thick(X), d = dull(X), l = line(X), f = k_(X, .62, .80, 1); return [[d, t * mix(.85, .25, f)], [mix(d, l, .26), t], [l, t], [l, -t], [mix(d, l, .26), -t], [d, -t * mix(.85, .25, f)]]; }, B0, B1, skin, blade);
  sweep(90, (X) => { const t = thick(X), l = line(X), s = sharp(X); return [[l, t, .35], [mix(l, s, .80), t * .30, .62], [s, .0004, 1], [s, -.0004, 1], [mix(l, s, .80), -t * .30, .62], [l, -t, .35]]; }, B0, B1, ground, blade);
  { const s = new T.Shape(); s.moveTo(.16, dull(.16)); s.quadraticCurveTo(.08, -.070, .035, -PIN - .046); s.absarc(0, -PIN, .056, -.95, -PI, true); s.quadraticCurveTo(-.034, 0, -.056, PIN); s.absarc(0, PIN, .056, PI, .95, true); s.quadraticCurveTo(.08, .072, .16, sharp(.16)); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .026, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 2, curveSegments: 18 }); g.translate(0, 0, -.013); add(blade, g, skin); }

  /* A handle: two plates, a long open slot, pins, a spine between them */
  const wide = (x) => .057 - .009 * Math.sin(PI * clamp((x - .02) / .36)) + .005 * k_(x, .5, 1.2, 1.2), curve = (s, a, b, off, n, move) => { for (let i = 0; i <= n; i++) { const x = mix(a, b, i / n), y = bow(x) + off(x); i || !move ? s.lineTo(x, y) : s.moveTo(x, y); } };
  const slot = (P, a, b, w) => { const n = 26; for (let i = 0; i <= n; i++) { const x = mix(a, b, i / n), y = bow(x) - w; i ? P.lineTo(x, y) : P.moveTo(x, y); } for (let i = 1; i < 10; i++) { const q = -PI / 2 + i / 10 * PI; P.lineTo(b + Math.cos(q) * w, bow(b) + Math.sin(q) * w); } for (let i = n; i >= 0; i--) { const x = mix(a, b, i / n); P.lineTo(x, bow(x) + w); } for (let i = 1; i < 10; i++) { const q = PI / 2 + i / 10 * PI; P.lineTo(a + Math.cos(q) * w, bow(a) + Math.sin(q) * w); } P.closePath(); return P; };
  const face = () => { const s = new T.Shape(); curve(s, .03, LONG - .05, (x) => -wide(x), 44, true); s.quadraticCurveTo(LONG + .008, -wide(LONG), LONG + .004, .012); s.quadraticCurveTo(LONG, wide(LONG) + .006, LONG - .07, bow(LONG - .07) + wide(LONG)); for (let i = 44; i >= 0; i--) { const x = mix(.03, LONG - .07, i / 44); s.lineTo(x, bow(x) + wide(x)); } for (let i = 1; i < 14; i++) { const q = 1.05 + i / 14 * (2 * PI - 2.1); s.lineTo(Math.cos(q) * .060, Math.sin(q) * .060); } s.closePath();
    for (const [x, w] of [[.235, .015], [.305, .017], [1.285, .019]]) { const p = new T.Path(); p.absellipse(x, bow(x), w, w, 0, 2 * PI, true); s.holes.push(p); } s.holes.push(slot(new T.Path(), .44, 1.17, .029)); return s; };
  const handle = (G, sg, latch) => { const s = face(), side = new T.ExtrudeGeometry(s, { depth: .014, bevelEnabled: true, bevelSize: .005, bevelThickness: .006, bevelSegments: 3, curveSegments: 16 });
    for (const z of [1, -1]) { const g = side.clone(); g.translate(0, 0, z > 0 ? .026 : -.040); add(G, g, plate); const pin = add(G, new T.CylinderGeometry(.026, .026, .010, 28), trim); pin.rotation.x = PI / 2; pin.position.z = z * .0475; const hex = add(G, new T.CylinderGeometry(.012, .012, .0112, 6), dark); hex.rotation.x = PI / 2; hex.position.z = z * .0478; }
    { const m = new T.Shape(); curve(m, .60, 1.36, () => -.020, 24, true); for (let i = 24; i >= 0; i--) { const x = mix(.60, 1.36, i / 24); m.lineTo(x, bow(x) - .046); } m.closePath(); const g = new T.ExtrudeGeometry(m, { depth: .046, bevelEnabled: false }); g.translate(0, 0, -.023); if (sg < 0) g.scale(1, 1, 1); add(G, g, dark); }
    if (latch) { const a = add(G, new T.BoxGeometry(.13, .024, .024), trim); a.position.set(LONG + .045, -.004, 0); a.rotation.z = -.35; const b = add(G, new T.BoxGeometry(.022, .062, .034), trim); b.position.set(LONG + .100, -.026, 0); b.rotation.z = -.35; } };
  handle(H1, -1, false); handle(H2, 1, true);

  const Q = new T.Matrix4(), R = new T.Matrix4(), S = new T.Matrix4();
  const set = (m, h1, h2, s = 1) => { blade.matrix.copy(m); H1.matrix.copy(m).multiply(Q.makeTranslation(0, -PIN * s, 0)).multiply(R.makeRotationZ(h1)); H2.matrix.copy(m).multiply(Q.makeTranslation(0, PIN * s, 0)).multiply(R.makeRotationZ(h2)); for (const g of [H1, H2, blade]) { g.matrixAutoUpdate = false; g.matrixWorldNeedsUpdate = true; } };
  const knife = { group, set, parts: { H1, H2, blade } }; group.visible = false; return knife; }
