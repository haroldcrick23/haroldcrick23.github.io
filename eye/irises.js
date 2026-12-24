/* ============================================================
   IRISES
   Every blink takes the next design from a shuffled deck, with
   new colors, shapes and motion each time, so no two match.
   To leave a design out, delete its name from DECK.
   To look at one, add its name to the link: eye.html#koi
   ============================================================ */
const DECK = ['overprint', 'bloom', 'aperture', 'wheel', 'koi', 'citrus', 'type', 'banknote', 'gears', 'vinyl', 'blocks', 'town', 'starmap', 'eyes', 'thread',
  'galaxy', 'marble', 'opart', 'contour', 'glass', 'halftone', 'well', 'sun', 'beast', 'kaleido', 'pixel', 'chrome', 'weave', 'planet', 'gem', 'film', 'moire'];

/* paper, four colors, ink */
const PALETTES = [
  'F2E9D8 E4402B 1F4FD8 F5B700 0E8C7F 141414', 'EFE8D2 00A3D9 E6007E FFD900 2BA84A 161616', '0C0F0A C6FF3D FF4FA3 5CE1E6 FFFFFF 050505', '2B1055 FF6B6B FFB56B FF3CAC 7A5CFF 120422',
  '062925 2EC4A0 E8D8A0 F2765B 0B6E5C 020F0D', 'FFE3EC FF5D8F 7A5CFF 3BC9DB FFD43B 2B1B3D', 'F3E3C8 C8553D 588B8B FFD5A1 2D3047 1B1B1E', '0B0033 8A2BE2 00F5D4 F15BB5 FEE440 050014',
  'E9EDC9 386641 A7C957 BC4749 F2A65A 10241A', 'E8F7FF 7CC6FE 1D5FA8 B8F2E6 FFFFFF 0B1E33', '1A0500 FF4E00 FFB400 8E0E00 FFF1C9 0A0200', 'F4F4F0 111111 8A8A86 D8D8D2 444444 0A0A0A',
  '0E1A2B D9A441 F4E3B2 A8772B 3F6A94 060B14', '003049 00B4D8 90E0EF F77F00 FCBF49 001524', 'FBEFEF D94F70 6B705C FFCDB2 A5A58D 2B2D28', 'F7F7FF 2D00F7 F20089 FFB600 00D1B2 0A0A23',
  'F7EDE2 F28482 84A59D F6BD60 3D5A80 22223B', '101820 F2AA4C 00FFB2 FF2E63 08D9D6 05080C', 'FFF8E7 FF7F11 FF1B1C BEB7A4 262730 0D0D0D', '10002B 9D4EDD FF9E00 E0AAFF FF6D00 08001A'
].map((p) => p.split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))));

const TAU = Math.PI * 2, { sin, cos, sqrt, floor, abs, hypot, atan2, min, max, pow, exp } = Math;
const lerp = (a, b, t) => a + (b - a) * t, lim = (v, a, b) => max(a, min(b, v)), smooth = (t) => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;

/* everything random about one design comes from here */
class Dice {
  constructor(seed) { this.s = seed >>> 0; }
  r() { let t = this.s += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  f(a, b) { return a + (b - a) * this.r(); }
  i(a, b) { return floor(this.f(a, b + 1)); }
  pick(a) { return a[floor(this.r() * a.length)]; }
  yes(p = .5) { return this.r() < p; }
  sign() { return this.yes() ? 1 : -1; }
  mix(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = this.i(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
}
const lum = (c) => (.3 * c[0] + .59 * c[1] + .11 * c[2]) / 255;
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const blend = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), light = (c, t) => blend(c, [255, 255, 255], t), dark = (c, t) => blend(c, [0, 0, 0], t);
function turnHue(c, a) { const u = cos(a), w = sin(a), [r, g, b] = c; return [r * (.299 + .701 * u + .168 * w) + g * (.587 - .587 * u + .33 * w) + b * (.114 - .114 * u - .497 * w), r * (.299 - .299 * u - .328 * w) + g * (.587 + .413 * u + .035 * w) + b * (.114 - .114 * u + .292 * w), r * (.299 - .3 * u + 1.25 * w) + g * (.587 - .588 * u - 1.05 * w) + b * (.114 + .886 * u - .203 * w)].map((v) => lim(v, 0, 255)); }
function colors(d, want) {                       // want: 'dark', 'pale' or nothing
  let all = PALETTES; if (want) all = PALETTES.filter((p) => (lum(p[0]) < .4) === (want === 'dark'));
  const p = d.pick(all), a = d.f(-.22, .22); return [p[0], ...d.mix(p.slice(1, 5)), p[5]].map((c) => turnHue(c, a));
}

/* ------------------------------------------------------------
   DRAWN DESIGNS. c is a canvas where the iris is a circle of
   radius 1 around 0,0. Each returns a function of time.
   ------------------------------------------------------------ */
const disc = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, max(r, 0), 0, TAU); c.fill(); };
const ring = (c, r, w, s, x = 0, y = 0) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.arc(x, y, max(r, 0), 0, TAU); c.stroke(); };
const layer = (px, paint, E) => { const k = new OffscreenCanvas(px, px), c = k.getContext('2d', { willReadFrequently: true }); c.translate(px / 2, px / 2); c.scale(px / 2 / E, px / 2 / E); paint(c); return (t, a = 0) => { t.save(); t.rotate(a); t.drawImage(k, -E, -E, 2 * E, 2 * E); t.restore(); }; };
const spokes = (c, n, f) => { for (let i = 0; i < n; i++) { c.save(); c.rotate(i / n * TAU); f(i); c.restore(); } };
const glow = (c, r0, r1, stops) => { const g = c.createRadialGradient(0, 0, r0, 0, 0, r1); stops.forEach(([p, s]) => g.addColorStop(p, s)); return g; };

/* small marks, printed over each other like ink */
const MARKS = [
  (c, k) => { c.lineWidth = k * .5; c.beginPath(); c.arc(0, 0, .72, 0, TAU); c.stroke(); },
  (c, k) => { for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); c.beginPath(); c.roundRect(-k * .28, -.1, k * .56, 1.05, k * .28); c.fill(); } },
  (c) => { c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; c[i ? 'lineTo' : 'moveTo'](cos(a), sin(a)); c.quadraticCurveTo(cos(a + TAU / 8) * .16, sin(a + TAU / 8) * .16, cos(a + TAU / 4), sin(a + TAU / 4)); } c.fill(); },
  (c) => { for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(cos(i * TAU / 8) * .74, sin(i * TAU / 8) * .74, .19, 0, TAU); c.fill(); } },
  (c) => { for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * TAU / 6); c.beginPath(); c.ellipse(0, .52, .22, .46, 0, 0, TAU); c.fill(); c.restore(); } },
  (c, k) => { c.lineWidth = k * .34; c.save(); c.rotate(TAU / 8); c.strokeRect(-.52, -.52, 1.04, 1.04); c.restore(); },
  (c, k) => { c.lineWidth = k * .22; for (let i = 0; i < 6; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(-.95, 0); c.lineTo(.95, 0); c.stroke(); } },
  (c, k) => { c.lineWidth = k * .8; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, .72, i * TAU / 4 + .22, (i + 1) * TAU / 4 - .22); c.stroke(); } },
  (c) => { for (const s of [-1, 1]) { c.beginPath(); c.arc(0, s * .06, .85, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : TAU); c.fill(); } },
  (c, k) => { c.lineWidth = k * .3; for (const r of [.34, .62, .9]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); } },
  (c) => { for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, .92, i * TAU / 3, i * TAU / 3 + TAU / 6); c.fill(); } },
  (c) => { c.beginPath(); c.arc(0, 0, .4, 0, TAU); c.fill(); }
];

const DRAWN = {
  /* printed marks that leave the iris and drift over the white */
  overprint: { E: 2.45, same: 1, make(d) {
    const pal = colors(d, 'pale'), ink = pal[5], out = [], n0 = d.i(9, 13), grow = d.f(1.5, 1.9), far = d.f(1.55, 2.3), way = d.sign();
    let r = .54, q = 0; while (r < far) { const size = .148 * (r < 1 ? 1 : lerp(1, .40, (r - 1) / (far - 1))), n = max(6, floor(TAU * r / (size * 2.25))), m = d.pick(MARKS), m2 = d.pick(MARKS), a = d.pick(pal.slice(1, 5)), b = d.pick(pal.slice(1, 5));
      for (let i = 0; i < n; i++) if (r < 1.02 || d.yes(lerp(.95, .3, (r - 1) / (far - 1)))) out.push({ r: r + (r > 1 ? d.f(-.02, .05) : 0), a: i / n * TAU + (q % 2) * Math.PI / n, size, m: r > 1 ? d.pick(MARKS) : m, m2: r > 1 ? d.pick(MARKS) : m2, c: r > 1 ? d.pick(pal.slice(1, 5)) : a, c2: r > 1 ? d.pick(pal.slice(1, 5)) : b, k: d.f(.22, .5), k2: d.f(.18, .5), s: d.f(0, 9), w: q % 2 ? way : -way }); r += size * 2.2; q++; }
    const core = [{ r: 0, a: 0 }]; for (let i = 0; i < 6; i++) core.push({ r: .175, a: i * TAU / 6 }); for (let i = 0; i < 12; i++) core.push({ r: .335, a: i * TAU / 12 }); core.forEach((g) => { g.m = d.pick(MARKS); g.m2 = d.pick(MARKS); g.k = d.f(.35, .6); });
    return (c, t) => {
      c.globalCompositeOperation = 'multiply'; c.lineCap = 'butt';
      for (const g of out) { const beat = smooth(mod(t * .22 + g.s, 1) * 5) , pop = .86 + .14 * sin(t * 1.3 + g.s * 2 + g.r * 5), a = g.a + g.w * t * .045 / max(g.r, .6);
        c.save(); c.translate(cos(a) * g.r, sin(a) * g.r); c.rotate(a + g.w * beat * TAU / 4); c.scale(g.size * pop, g.size * pop); c.fillStyle = c.strokeStyle = css(g.c, .92); g.m(c, g.k); c.rotate(-beat * TAU / 8); c.scale(.66, .66); c.fillStyle = c.strokeStyle = css(g.c2, .92); g.m2(c, g.k2); c.restore(); }
      core.forEach((g, i) => { const a = g.a - way * t * .1, z = .092 * (1 + .1 * sin(t * 1.7 + i)); c.save(); c.translate(cos(a) * g.r, sin(a) * g.r); c.rotate(a); c.scale(z, z); c.fillStyle = c.strokeStyle = css(ink); g.m(c, g.k); g.m2(c, g.k); c.restore(); });
      c.globalCompositeOperation = 'source-over'; };
  } },

  /* a flower opening */
  bloom: { E: 1.32, make(d) {
    const pal = colors(d), a = pal[1], b = pal[2], n = d.i(7, 17), L = d.i(3, 6), tip = d.f(-.25, .3), fat = d.f(.75, 1.25), curl = d.f(-.5, .5), veins = d.i(3, 7), notch = d.yes(.35) ? .07 : 0, seeds = d.i(90, 210), core = d.f(.27, .36);
    const petals = [...Array(L)].map((_, i) => { const f = i / max(1, L - 1), R = lerp(1.18, .58, f), w = min(.5, TAU * R / n * .40 * fat * lerp(1, 1.15, f)), base = blend(a, b, f * d.f(.6, 1)); return { R, w, f, off: i * Math.PI / n + d.f(-.05, .05), base }; });
    return (c, t) => {
      petals.forEach((q, j) => { const open = 1 + .035 * sin(t * .7 - j * .7), g = c.createLinearGradient(0, 0, 0, -q.R); g.addColorStop(.12, css(dark(q.base, .72))); g.addColorStop(.42, css(dark(q.base, .12))); g.addColorStop(.8, css(light(q.base, .16))); g.addColorStop(1, css(light(b, .42)));
        spokes(c, n, (i) => { c.rotate(q.off + .03 * sin(t * .5 + j)); const R = q.R * open * (1 + .035 * sin(i * 5.3 + j)), w = q.w, x = curl * w;
          c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-w * .9, -R * .28, -w * 1.25, -R * (.78 + tip * .3), x * .4 - notch, -R); if (notch) c.lineTo(x * .4, -R * .93); c.lineTo(x * .4 + notch, -R); c.bezierCurveTo(w * 1.25, -R * (.78 + tip * .3), w * .9, -R * .28, 0, 0);
          c.shadowColor = css(dark(a, .85), .55); c.shadowBlur = 16; c.shadowOffsetY = 3; c.fillStyle = g; c.fill(); c.shadowColor = 'transparent';
          c.lineWidth = .006; c.strokeStyle = css(dark(q.base, .45), .5); for (let k = 0; k < veins; k++) { const u = (k + .5) / veins * 2 - 1; c.beginPath(); c.moveTo(0, -R * .16); c.quadraticCurveTo(u * w * .75, -R * .5, u * w * .62 + x * .3, -R * .9); c.stroke(); } }); });
      disc(c, 0, 0, core * 1.12, glow(c, core * .4, core * 1.12, [[0, css(pal[5])], [.7, css(pal[5])], [1, css(pal[5], 0)]])); disc(c, 0, 0, core * .94, css(dark(pal[5], .4)));
      for (let i = 0; i < seeds; i++) { const u = i / seeds, r = core * 1.18 * sqrt(u), q = i * 2.39996 + t * .05, z = lerp(.006, .021, u) * (1 + .25 * sin(t * 2 + i)); disc(c, cos(q) * r, sin(q) * r, z, css(u > .55 ? light(pal[3], .25) : dark(pal[3], .55 - u * .6))); } };
  } },

  /* camera blades breathing over a lit scene */
  aperture: { E: 1.06, make(d) {
    const pal = colors(d), n = d.i(6, 11), hot = pal[1], warm = pal[2], metal = d.pick([[70, 74, 82], [92, 78, 58], [46, 48, 54], blend(pal[4], [60, 60, 66], .55)]), slow = d.f(.35, .7), lo = d.f(.20, .28), hi = d.f(.5, .7), dirn = d.sign(), rim = d.i(24, 60);
    return (c, t) => {
      const w = .5 + .5 * sin(t * slow) * cos(t * slow * .37 + 1), R = lerp(lo, hi, smooth(w)), rot = dirn * (R * 1.8 + t * .03);
      disc(c, 0, 0, 1.05, glow(c, 0, .85, [[0, css(pal[5])], [.30, css(pal[5])], [.42, css(hot)], [.7, css(warm)], [1, css(light(warm, .5))]])); for (let i = 0; i < 14; i++) { const a = i * 2.4 + t * .2, q = .32 + .3 * (i / 14); disc(c, cos(a) * q, sin(a) * q, .05 + .03 * sin(i), css(light(pal[3], .3), .22)); }
      c.save(); c.scale(dirn, 1); const V = [...Array(n)].map((_, i) => { const a = i / n * TAU + rot; return [cos(a) * R, sin(a) * R]; });
      for (let i = 0; i < n; i++) { const p = V[i], q = V[(i + 1) % n], u = atan2(q[1] - p[1], q[0] - p[0]), v = u + TAU / n, l = .5 + .5 * cos(u - 2.2), g = c.createLinearGradient(q[0], q[1], q[0] + cos(v) * 1.2, q[1] + sin(v) * 1.2);
        g.addColorStop(0, css(light(metal, .18 + .5 * l))); g.addColorStop(.35, css(dark(metal, .1 - .1 * l))); g.addColorStop(1, css(dark(metal, .55)));
        c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[0] + cos(u) * 3, q[1] + sin(u) * 3); c.lineTo(q[0] + cos((u + v) / 2) * 3.4, q[1] + sin((u + v) / 2) * 3.4); c.lineTo(q[0] + cos(v) * 3, q[1] + sin(v) * 3); c.closePath(); c.fillStyle = g; c.fill();
        c.strokeStyle = css(light(metal, .75), .5 * l + .12); c.lineWidth = .008; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0] + cos(u) * 3, q[1] + sin(u) * 3); c.stroke(); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = .018; c.beginPath(); c.moveTo(p[0] + .012 * sin(u), p[1] - .012 * cos(u)); c.lineTo(q[0] + cos(u) * 3 + .012 * sin(u), q[1] + sin(u) * 3 - .012 * cos(u)); c.stroke(); }
      c.restore(); ring(c, .955, .10, css(dark(metal, .72))); ring(c, .905, .008, css(light(metal, .6), .8)); spokes(c, rim, (i) => { c.fillStyle = css(i % 5 ? light(metal, .45) : hot); c.fillRect(-.004, -.985, .008, i % 5 ? .03 : .055); }); };
  } },

  /* a bicycle wheel, chainring for a pupil */
  wheel: { E: 1.06, same: 1, make(d) {
    const pal = colors(d), sky = d.pick([pal[1], pal[2], light(pal[3], .3)]), sky2 = pal[4], tire = d.yes(.4) ? pal[3] : [22, 22, 24], n = d.pick([20, 24, 28, 32]), teeth = d.i(26, 40), arms = d.pick([3, 4, 5]), speed = d.f(1.4, 3.2), rimw = d.f(.05, .14), cross = d.i(2, 3), disk = d.yes(), rimc = css(dark(pal[5], .1));
    let a = d.f(0, 6), last = 0;
    return (c, t) => {
      const dt = min(.05, max(0, t - last)); last = t; const v = speed * (.5 + .5 * sin(t * .23 + 1)) + .25; a += v * dt;
      const g = c.createLinearGradient(0, -1, 0, 1); g.addColorStop(0, css(sky)); g.addColorStop(1, css(sky2)); disc(c, 0, 0, 1.05, g);
      c.save(); c.rotate(a); c.lineWidth = .0075; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, u = i / n * TAU, h = u + s * cross * TAU / n * 1.7; c.strokeStyle = i % 2 ? '#f4f6f8' : '#c3c9d0'; c.beginPath(); c.moveTo(cos(h) * .15, sin(h) * .15); c.lineTo(cos(u) * .86, sin(u) * .86); c.stroke(); disc(c, cos(u) * (.85 - rimw), sin(u) * (.85 - rimw), .012, '#d9b45a'); }
      ring(c, .87 - rimw / 2, rimw, rimc); ring(c, .87 - rimw, .008, '#8f969e'); ring(c, .872, .012, '#e8ecef'); for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * TAU / 3 + .3); c.fillStyle = css(light(pal[1], .2)); c.fillRect(-.09, -(.87 - rimw * .32), .18, rimw * .26); c.restore(); } c.fillStyle = '#ddd'; c.fillRect(-.008, .70 - rimw, .016, .15);
      ring(c, .945, .13, css(tire)); spokes(c, 72, () => { c.fillStyle = 'rgba(255,255,255,.10)'; c.fillRect(-.006, -1.0, .012, .035); }); c.restore();
      if (disk) { c.save(); c.rotate(a); ring(c, .47, .05, '#aeb5bc'); spokes(c, 24, () => { disc(c, 0, -.47, .011, css(sky)); }); c.restore(); }
      const k = a * .62, rr = .33; c.save(); c.rotate(k); c.beginPath(); for (let i = 0; i < teeth * 4; i++) { const q = i / (teeth * 4) * TAU, r = i % 4 < 2 ? rr + .022 : rr - .012; c[i ? 'lineTo' : 'moveTo'](cos(q) * r, sin(q) * r); } c.closePath(); c.fillStyle = '#0c0c0e'; c.fill(); ring(c, rr - .035, .008, '#6d747c');
      spokes(c, arms, () => { c.beginPath(); c.roundRect(-.032, -.27, .064, .27, .03); c.fillStyle = '#2b2d31'; c.fill(); disc(c, 0, -.255, .017, css(pal[1])); }); disc(c, 0, 0, .10, '#08080a'); ring(c, .10, .012, '#9aa1a9'); disc(c, 0, 0, .035, '#caa24a'); c.restore(); };
  } },

  /* koi circling dark water */
  koi: { E: 1.06, make(d) {
    const water = d.pick([[8, 58, 66], [10, 44, 78], [16, 70, 52], [34, 28, 74], [92, 34, 44]]), n = d.i(5, 9), looks = d.mix([[[250, 246, 238], [232, 72, 30]], [[244, 150, 34], [250, 236, 214]], [[250, 248, 244], [28, 28, 32]], [[236, 90, 44], [30, 26, 28]], [[248, 208, 84], [255, 246, 224]], [[214, 224, 236], [86, 112, 150]]]), way = d.sign();
    const fish = [...Array(n)].map((_, i) => ({ r: lerp(.46, .84, (i + .5) / n) + d.f(-.03, .03), a: d.f(0, TAU), v: d.f(.22, .42) * way * (d.yes(.85) ? 1 : -1), s: d.f(.23, .33), look: looks[i % looks.length], ph: d.f(0, 9), sp: [...Array(3)].map(() => [d.f(.12, .75), d.f(-.5, .5), d.f(.35, .75)]) }));
    const pads = [...Array(d.i(3, 6))].map(() => ({ a: d.f(0, TAU), r: d.f(.7, .92), z: d.f(.07, .14), q: d.f(0, 6), f: d.yes(.45) }));
    const wide = (u) => pow(sin(Math.PI * pow(u, .62)), .8) * .20 + .012;
    return (c, t) => {
      disc(c, 0, 0, 1.05, glow(c, .2, 1, [[0, css(dark(water, .75))], [.5, css(water)], [1, css(light(water, .28))]])); c.lineWidth = .007;
      for (let i = 0; i < 5; i++) { const q = mod(t * .11 + i / 5, 1); ring(c, .3 + q * .8, .010 * (1 - q), `rgba(255,255,255,${.30 * (1 - q)})`); } for (let i = 0; i < 26; i++) { const a = i * 2.4 + sin(t * .3 + i) * .1, r = .4 + .58 * mod(i * .618, 1); c.strokeStyle = `rgba(255,255,255,${.05 + .05 * sin(t + i * 2)})`; c.beginPath(); c.arc(0, 0, r, a, a + .35); c.stroke(); }
      for (const shade of [1, 0]) for (const f of fish) { const S = Math.sign(f.v), at = (u) => { const a = f.a + f.v * t - S * u * f.s * 2.1 / f.r * .62, r = f.r + .02 * sin(t * .8 + f.ph) + sin(t * 5 * abs(f.v) * 2.4 - u * 5 + f.ph) * .028 * u; return [cos(a) * r, sin(a) * r, a]; };
        const L = [], Q = [], N = 16; for (let i = 0; i <= N; i++) { const u = i / N, p = at(u), q = at(u + .02), h = atan2(q[1] - p[1], q[0] - p[0]), w = wide(u) * f.s * 1.35; L.push([p[0] + sin(h) * w, p[1] - cos(h) * w]); Q.push([p[0] - sin(h) * w, p[1] + cos(h) * w]); }
        c.save(); if (shade) { c.translate(.025, .05); c.fillStyle = 'rgba(0,10,14,.30)'; } const body = () => { c.beginPath(); L.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); Q.reverse().forEach((p) => c.lineTo(p[0], p[1])); Q.reverse(); c.closePath(); };
        const fin = (u, w, len, s) => { const p = at(u), q = at(u + .05), h = atan2(q[1] - p[1], q[0] - p[0]) + s * w; c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(p[0] + cos(h) * len * .7 + s * sin(h) * .02, p[1] + sin(h) * len * .7, p[0] + cos(h) * len, p[1] + sin(h) * len); c.quadraticCurveTo(p[0] + cos(h - s * .5) * len * .6, p[1] + sin(h - s * .5) * len * .6, p[0], p[1]); c.fill(); };
        if (!shade) c.fillStyle = css(f.look[0], .72); const wag = .1 * sin(t * 4 * abs(f.v) * 2.4 + f.ph); for (const s of [-1, 1]) { fin(.28, .85 + wag, f.s * .55, s); fin(.62, .6, f.s * .3, s); fin(.93, .34 + wag * .8, f.s * .75, s); }
        body(); if (!shade) c.fillStyle = css(f.look[0]); c.fill(); if (!shade) { c.save(); c.clip(); for (const [u, o, z] of f.sp) { const p = at(u); disc(c, p[0] + o * .02, p[1] + o * .02, z * f.s * .24, css(f.look[1])); } c.restore(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = .006; c.beginPath(); for (let i = 1; i < 12; i++) { const p = at(i / N); c[i > 1 ? 'lineTo' : 'moveTo'](p[0], p[1]); } c.stroke(); for (const s of [-1, 1]) { const p = at(.09), q = at(.14), h = atan2(q[1] - p[1], q[0] - p[0]); disc(c, p[0] - s * sin(h) * f.s * .11, p[1] + s * cos(h) * f.s * .11, f.s * .035, '#101014'); } } c.restore(); }
      for (const p of pads) { c.save(); c.rotate(p.a + .03 * sin(t * .4 + p.q)); c.translate(p.r, 0); c.rotate(p.q); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, p.z, .28, TAU - .28); c.closePath(); c.fillStyle = '#3f8f4c'; c.fill(); c.strokeStyle = 'rgba(214,240,190,.45)'; c.lineWidth = .005; for (let i = 1; i < 9; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(cos(i * TAU / 9) * p.z * .9, sin(i * TAU / 9) * p.z * .9); c.stroke(); } if (p.f) for (let k = 0; k < 2; k++) spokes(c, 7, () => { c.beginPath(); c.ellipse(0, -p.z * (.32 - k * .1), p.z * .12, p.z * .3, 0, 0, TAU); c.fillStyle = k ? '#fff3f6' : '#f58fb0'; c.fill(); }); c.restore(); }
      disc(c, 0, 0, .40, glow(c, .22, .40, [[0, css(dark(water, .93))], [.55, css(dark(water, .9))], [1, css(dark(water, .9), 0)]])); };
  } },

  /* cut fruit */
  citrus: { E: 1.06, make(d) {
    const kinds = { orange: ['#f28a12', '#fff1d2', '#ffa31a', '#ffd06a', 10], lime: ['#4f9a1e', '#f0f8d2', '#a5d53a', '#e4f7a0', 10], grapefruit: ['#f2a23c', '#ffeede', '#f2545b', '#ffb0a0', 12], lemon: ['#f3cd12', '#fffbe0', '#ffe14a', '#fff6b0', 9], blood: ['#d9511c', '#ffe9d6', '#9c1226', '#f0584a', 11], kiwi: ['#7a5a34', '#cfe39a', '#79b52a', '#e8f5bc', 0], melon: ['#1f7a3a', '#e9f7d8', '#f0384c', '#ff8d8d', 0], dragon: ['#e0338a', '#ffd0ea', '#fbf7f5', '#ffffff', 0] };
    const k = d.pick(Object.keys(kinds)), [rind, pith, flesh, hi, seg0] = kinds[k], seg = seg0 ? seg0 + d.i(-1, 1) : 0, way = d.sign(), q = new Dice(d.i(1, 1e9)), wet = d.f(0, TAU);
    const face = layer(1024, (c) => { disc(c, 0, 0, 1.05, rind); for (let i = 0; i < 420; i++) disc(c, cos(i * 2.4) * q.f(.955, 1.04), sin(i * 2.4) * q.f(.955, 1.04), q.f(.003, .008), 'rgba(255,255,255,.22)'); disc(c, 0, 0, .945, pith);
      if (seg) spokes(c, seg, () => { const h = Math.PI / seg, g = .022; c.beginPath(); const R = .875, A = h - g / R * 1.1; c.moveTo(0, -.10); c.lineTo(-sin(A) * (R - .06), -cos(A) * (R - .06)); c.quadraticCurveTo(-sin(A) * R, -cos(A) * R, -sin(A * .8) * R, -cos(A * .8) * R); c.arc(0, 0, R, -Math.PI / 2 - A * .8, -Math.PI / 2 + A * .8); c.quadraticCurveTo(sin(A) * R, -cos(A) * R, sin(A) * (R - .06), -cos(A) * (R - .06)); c.closePath(); c.save(); c.clip(); c.fillStyle = flesh; c.fillRect(-1, -1, 2, 2);
        for (let j = 0; j < 190; j++) { const u = q.f(-1, 1) * A, r = q.f(.14, .9), l = q.f(.06, .17), w = q.f(.008, .022); c.save(); c.rotate(u); c.translate(0, -r); c.rotate(q.f(-.12, .12)); c.beginPath(); c.moveTo(0, l); c.quadraticCurveTo(-w * 1.4, -l * .2, 0, -l * .3); c.quadraticCurveTo(w * 1.4, -l * .2, 0, l); c.fillStyle = q.yes(.6) ? hi : '#ffffff'; c.globalAlpha = q.f(.12, .5); c.fill(); c.restore(); } c.restore(); });
      else if (k === 'kiwi') { disc(c, 0, 0, .93, glow(c, .2, .93, [[0, '#eaf4c4'], [.22, '#a9d048'], [.75, '#6fae22'], [1, '#5c9a1c']])); for (let i = 0; i < 300; i++) { c.save(); c.rotate(i * 2.4); c.fillStyle = 'rgba(240,250,205,.28)'; c.beginPath(); c.ellipse(0, -q.f(.4, .85), .006, q.f(.05, .14), 0, 0, TAU); c.fill(); c.restore(); } spokes(c, 34, (i) => { c.fillStyle = '#15120d'; c.beginPath(); c.ellipse(0, -(.50 + .07 * (i % 3)), .017, .034, 0, 0, TAU); c.fill(); disc(c, -.005, -(.51 + .07 * (i % 3)), .005, 'rgba(255,255,255,.7)'); }); }
      else if (k === 'melon') { disc(c, 0, 0, .87, glow(c, 0, .87, [[0, '#ff5a62'], [.7, '#ee2f45'], [.94, '#f0586a'], [1, '#f7c9b8']])); for (let i = 0; i < 1400; i++) disc(c, cos(i * 2.4) * .84 * sqrt(i / 1400), sin(i * 2.4) * .84 * sqrt(i / 1400), q.f(.004, .014), `rgba(255,${q.i(150, 220)},${q.i(150, 220)},.20)`); spokes(c, 13, (i) => { for (const r of [.52, .69]) { c.save(); c.rotate(r > .6 ? TAU / 26 : 0); c.translate(0, -r); c.beginPath(); c.moveTo(0, .055); c.quadraticCurveTo(-.034, -.02, 0, -.035); c.quadraticCurveTo(.034, -.02, 0, .055); c.fillStyle = '#17110f'; c.fill(); disc(c, -.006, -.012, .006, 'rgba(255,255,255,.75)'); c.restore(); } }); }
      else { disc(c, 0, 0, .92, '#ec4f9d'); disc(c, 0, 0, .87, glow(c, 0, .87, [[0, '#ffffff'], [.85, '#fbf6f3'], [1, '#fbd6e8']])); for (let i = 0; i < 560; i++) { const r = .84 * sqrt(i / 560); disc(c, cos(i * 2.4) * r + q.f(-.012, .012), sin(i * 2.4) * r, q.f(.007, .012), '#15131a'); } } }, 1.06);
    const berry = d.pick([[34, 40, 92], [74, 16, 30], [28, 24, 30], [50, 66, 30]]);
    return (c, t) => { face(c, way * t * .06); c.save(); c.rotate(wet); for (let i = 0; i < 7; i++) { const a = i * 2.1, r = .52 + .36 * mod(i * .37, 1), z = .018 + .02 * mod(i * .7, 1); const x = cos(a) * r, y = sin(a) * r; disc(c, x + .006, y + .010, z, 'rgba(60,20,0,.20)'); disc(c, x, y, z, 'rgba(255,255,255,.22)'); disc(c, x - z * .35, y - z * .35, z * .28, 'rgba(255,255,255,.95)'); } c.restore();
      const R = .30 + .012 * sin(t * .8); disc(c, .012, .02, R + .035, 'rgba(60,20,0,.32)'); const g = c.createRadialGradient(-.09, -.1, .02, 0, 0, R); g.addColorStop(0, css(light(berry, .38))); g.addColorStop(.5, css(berry)); g.addColorStop(1, css(dark(berry, .6))); disc(c, 0, 0, R, g); c.save(); c.rotate(t * .1); c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10, r = i % 2 ? .055 : .12; c[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } c.closePath(); c.fillStyle = css(dark(berry, .75)); c.fill(); c.restore(); };
  } },

  /* the first sentence of the site, going round; the full stop is the pupil */
  type: { E: 1.06, same: 1, make(d) {
    const pal = colors(d), pale = lum(pal[0]) > .5, words = 'JAMES RAYMOND IS A DESIGNER. ', rows = d.i(3, 6), face = d.pick(['bold ', '', '900 ', 'italic bold ']) + '100px Arial, Helvetica, sans-serif', heavy = d.yes(.4), inks = d.mix(pal.slice(1, 5)), one = d.yes(.45), dot = d.f(.27, .34);
    const lines = [...Array(rows)].map((_, i) => ({ r: lerp(dot + .055, .985, i / rows), h: (.985 - dot - .055) / rows, v: (i % 2 ? -1 : 1) * d.f(.05, .22), off: d.f(0, 6), ink: one ? pal[5] : inks[i % 4] }));
    const paper = heavy ? pal[1] : pal[0];
    for (const l of lines) l.pic = layer(1024, (c) => { c.font = face; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      { if (l.w === undefined) { let w = 0; l.g = [...words].map((s) => { const m = c.measureText(s).width / 100; w += m; return [s, m]; }); l.w = w; } const z = l.h * 1.16, R = l.r + l.h * .10, n = max(1, Math.round(TAU * (R + z * .3) / (l.w * z))), k = TAU / (n * l.w); let a = 0; const ink = abs(lum(l.ink) - lum(paper)) < .22 ? (lum(paper) > .5 ? pal[5] : [250, 248, 242]) : l.ink; c.fillStyle = css(ink); for (let j = 0; j < n; j++) for (const [s, m] of l.g) { c.save(); c.rotate(a + m * k / 2); c.translate(0, -R); c.scale(z / 100 * (k * (R + z * .3)) / z, z / 100); c.fillText(s, 0, 0); c.restore(); a += m * k; } }
    }, 1.06);
    return (c, t) => { disc(c, 0, 0, 1.05, css(paper)); for (const l of lines) l.pic(c, l.off + l.v * t);
      disc(c, 0, 0, dot * (1 + .03 * sin(t * 1.4)), css(lum(paper) > .22 ? pal[5] : (pale ? pal[5] : light(pal[2], .1)))); };
  } },

  /* fine engraved line work, like money */
  banknote: { E: 1.06, make(d) {
    const pal = colors(d, 'pale'), ink = pal.slice(1, 5).map((c) => dark(c, lum(c) > .55 ? .45 : .12)), L = [...Array(d.i(3, 4))].map((_, i) => ({ n: d.i(24, 52), k: d.i(5, 13), m: d.i(2, 9), a: d.f(.05, .17), b: d.f(.02, .09), r: lerp(.45, .88, (i + .5) / 4), v: d.f(.02, .09) * (i % 2 ? 1 : -1), c: ink[i % 4] }));
    const sheets = L.map((q) => layer(1024, (c) => { c.lineWidth = .0042; c.strokeStyle = css(q.c); for (let j = 0; j < q.n; j++) { const p = j / q.n * TAU; c.beginPath(); for (let i = 0; i <= 420; i++) { const a = i / 420 * TAU, r = q.r + q.a * sin(q.k * a + p) + q.b * cos(q.m * a - p * 2); c[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } c.stroke(); } }, 1.06)), k = d.i(6, 12), m = d.i(3, 7);
    const eye = layer(512, (c) => { disc(c, 0, 0, .36, css(pal[5])); c.lineWidth = .0045; c.strokeStyle = css(light(pal[1], .45)); for (let j = 0; j < 18; j++) { const p = j / 18 * TAU; c.beginPath(); for (let i = 0; i <= 300; i++) { const a = i / 300 * TAU, r = .19 + .13 * sin(k * a + p) * cos(m * p); c[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } c.stroke(); } }, .4);
    return (c, t) => { disc(c, 0, 0, 1.05, glow(c, .2, 1, [[0, css(light(pal[2], .72))], [.6, css(light(pal[1], .80))], [1, css(light(pal[3], .62))]])); c.globalCompositeOperation = 'multiply'; sheets.forEach((s, i) => s(c, L[i].v * t)); c.globalCompositeOperation = 'source-over'; ring(c, .965, .05, css(ink[0])); spokes(c, 90, () => { c.fillStyle = css(light(pal[0], .4)); c.fillRect(-.006, -.98, .012, .03); }); eye(c, -t * .12); };
  } },

  /* a planetary gear set that really meshes */
  gears: { E: 1.06, make(d) {
    const pal = colors(d), zs = d.pick([18, 21, 24, 27]), zp = d.pick([12, 15, 18]), n = 3 + (d.yes(.5) ? 0 : ((2 * (zs + zp)) % 4 === 0 ? 1 : 0)), zr = zs + 2 * zp, m = .845 / (zr / 2), v = d.f(.25, .55) * d.sign(), metals = d.mix([[212, 160, 72], [186, 192, 200], [196, 112, 76], [92, 98, 108]]), back = dark(pal[1], .45);
    const cog = (c, z, R, h, inner) => { c.beginPath(); for (let i = 0; i < z; i++) { const p = TAU / z, a = i * p; for (const [u, r] of [[-.27, -h], [-.15, h * .9], [.15, h * .9], [.27, -h]]) { const q = a + u * p; c[i || u > -.2 ? 'lineTo' : 'moveTo'](cos(q) * (R + (inner ? -r : r)), sin(q) * (R + (inner ? -r : r))); } } c.closePath(); };
    const steel = (c, col, R) => { const g = c.createConicGradient(.6, 0, 0); for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, css(i % 2 ? dark(col, .22) : light(col, .30))); return g; };
    const rs = m * zs / 2, rp = m * zp / 2, rc = rs + rp, h = m * .95;
    return (c, t) => { const a = v * t, car = a * zs / (zs + zr), spin = car - (a - car) * zs / zp; disc(c, 0, 0, 1.05, glow(c, .3, 1, [[0, css(dark(back, .5))], [1, css(back)]]));
      c.save(); disc(c, 0, 0, 1.05, steel(c, metals[0])); cog(c, zr, m * zr / 2, h, true); c.fillStyle = css(dark(back, .35)); c.fill(); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = .010; c.stroke(); spokes(c, 12, () => disc(c, 0, -.955, .017, 'rgba(0,0,0,.55)')); c.restore();
      for (let i = 0; i < n; i++) { const p = i / n * TAU + car; c.save(); c.translate(cos(p) * rc, sin(p) * rc); disc(c, .02, .035, rp + h, 'rgba(0,0,0,.35)'); const ph = Math.PI / zp + p * (1 + zs / zp) - (a) * zs / zp; c.rotate(ph + Math.PI * (zp % 2 ? 0 : 0)); cog(c, zp, rp, h); c.fillStyle = steel(c, metals[1]); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = .007; c.stroke(); disc(c, 0, 0, rp * .62, css(dark(metals[1], .35))); spokes(c, 5, () => { c.fillStyle = css(light(metals[1], .2)); c.fillRect(-.018, -rp * .66, .036, rp * .66); }); disc(c, 0, 0, rp * .24, css(pal[2])); c.restore(); }
      c.save(); disc(c, .015, .03, rs + h, 'rgba(0,0,0,.4)'); c.rotate(a); cog(c, zs, rs, h); c.fillStyle = steel(c, metals[2]); c.fill(); disc(c, 0, 0, rs * .84, '#0b0b0e'); ring(c, rs * .84, .012, css(light(metals[2], .4))); spokes(c, 6, () => disc(c, 0, -rs * .55, rs * .10, css(metals[2]))); disc(c, 0, 0, rs * .16, css(pal[3])); c.restore(); };
  } },

  /* a record */
  vinyl: { E: 1.06, same: 1, make(d) {
    const pal = colors(d), black = d.yes(.55), wax = black ? [16, 16, 19] : dark(pal[1], .08), spat = !black && d.yes(.6), lab = pal[2], lab2 = pal[3], kind = d.i(0, 3), q = new Dice(d.i(1, 1e9)), cuts = [...Array(d.i(3, 6))].map(() => d.f(.46, .93));
    const face = layer(1024, (c) => { disc(c, 0, 0, .99, css(wax)); if (spat) for (let i = 0; i < 90; i++) { c.save(); c.rotate(q.f(0, TAU)); c.fillStyle = css(q.yes() ? pal[4] : pal[3], .8); c.beginPath(); c.ellipse(0, -q.f(.3, 1), q.f(.004, .035), q.f(.02, .22), 0, 0, TAU); c.fill(); c.restore(); } c.globalCompositeOperation = 'source-atop'; for (let r = .42; r < .975; r += .0085) ring(c, r, .0036, `rgba(0,0,0,${q.f(.25, .6)})`); for (const r of cuts) ring(c, r, .009, 'rgba(255,255,255,.10)'); }, 1.06);
    const label = layer(512, (c) => { disc(c, 0, 0, .385, css(lab)); c.save(); c.beginPath(); c.arc(0, 0, .385, 0, TAU); c.clip(); c.fillStyle = css(lab2); if (kind === 0) c.fillRect(-1, 0, 2, 1); if (kind === 1) spokes(c, 10, (i) => { if (i % 2) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 1, 0, TAU / 10); c.fill(); } }); if (kind === 2) for (let i = 0; i < 5; i++) ring(c, .06 + i * .085, .035, css(i % 2 ? lab2 : pal[5])); if (kind === 3) { disc(c, .14, -.05, .24, css(lab2)); disc(c, -.12, .12, .13, css(pal[4])); } c.restore(); disc(c, 0, 0, .215, css(dark(pal[5], .3))); ring(c, .215, .006, css(light(lab, .5))); disc(c, 0, 0, .028, '#f1efe8'); }, .4);
    return (c, t) => { const a = t * 3.49 * .5; disc(c, 0, 0, 1.05, '#08080a'); face(c, a); const g = c.createConicGradient(-.6 + .05 * sin(t * 2), 0, 0); [[0, .42], [.07, .04], [.2, 0], [.3, .05], [.36, .22], [.42, .03], [.5, .42], [.57, .04], [.7, 0], [.8, .05], [.86, .22], [.92, .03], [1, .42]].forEach(([p, v]) => g.addColorStop(p, `rgba(255,255,255,${v})`)); ring(c, .69, .56, g); label(c, a); };
  } },

  /* rings of plain geometry that turn a step at a time */
  blocks: { E: 1.06, make(d) {
    const pal = colors(d), bg = pal[0], rows = d.i(3, 5), R0 = d.f(.28, .36), h = (1.0 - R0) / rows, kinds = d.mix([0, 1, 2, 3, 4]);
    const rings = [...Array(rows)].map((_, i) => ({ r: R0 + i * h, n: d.pick([4, 6, 8, 12, 16]) * (i > 1 ? d.pick([1, 2]) : 1), kind: kinds[i % 5], a: d.pick(pal.slice(1)), b: d.pick(pal.slice(1, 5)), dir: d.sign(), beat: d.f(1.6, 3.2), ph: d.f(0, 3) })); const pk = d.i(0, 3);
    return (c, t) => { disc(c, 0, 0, 1.05, css(bg)); for (const q of rings) { const s = t / q.beat + q.ph, step = floor(s) + smooth((s % 1) * 2.4), p = TAU / q.n; c.save(); c.rotate(q.dir * step * p); const r0 = q.r, r1 = q.r + h + .004, mid = (r0 + r1) / 2; if (css(q.a) === css(q.b)) q.b = pal[5];
        for (let i = 0; i < q.n; i++) { c.save(); c.rotate(i * p); c.fillStyle = css(i % 2 ? q.a : q.b); if (q.kind === 0 || q.kind === 1) { c.beginPath(); c.arc(0, 0, r1, 0, p); c.arc(0, 0, r0, p, 0, true); c.closePath(); if (q.kind === 0 || i % 2) c.fill(); if (q.kind === 1 && !(i % 2)) { c.rotate(p / 2); disc(c, mid, 0, h * .34, css(q.b)); } }
          if (q.kind === 2) { c.beginPath(); c.arc(mid, 0, min(h * .49, mid * p * .49), i % 2 ? 0 : Math.PI / 2, i % 2 ? Math.PI : Math.PI * 1.5); c.fill(); } if (q.kind === 3) { c.beginPath(); c.moveTo(r1, 0); c.arc(0, 0, r1, 0, p); c.lineTo(cos(p / 2) * r0, sin(p / 2) * r0); c.closePath(); c.fill(); } if (q.kind === 4) { c.beginPath(); c.arc(0, 0, r1 - h * .12, p * .08, p * .92); c.arc(0, 0, r0 + h * .12, p * .92, p * .08, true); c.closePath(); c.fill(); } c.restore(); } c.restore(); }
      const s = t / 2.2, step = floor(s) + smooth((s % 1) * 2.2); disc(c, 0, 0, R0, css(pal[5])); c.save(); c.rotate(step * TAU / 4); c.fillStyle = css(pal[1]); if (pk === 0) { c.beginPath(); c.arc(0, 0, R0 * .62, 0, Math.PI); c.fill(); } if (pk === 1) { for (const [x, y] of [[-1, -1], [1, 1]]) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R0 * .66, atan2(y, x) - TAU / 8, atan2(y, x) + TAU / 8); c.fill(); } } if (pk === 2) c.fillRect(-R0 * .12, -R0 * .62, R0 * .24, R0 * 1.24); if (pk === 3) disc(c, R0 * .3, 0, R0 * .3, css(pal[2])); c.restore(); };
  } },

  /* a tiny planet with a town on it */
  town: { E: 1.06, same: 1, make(d) {
    const pal = colors(d), night = d.yes(.55), sky = night ? [[14, 16, 48], [70, 40, 104], [240, 120, 96]] : d.pick([[[96, 178, 226], [186, 224, 236], [255, 236, 204]], [[246, 138, 96], [252, 190, 124], [255, 232, 176]], [[120, 200, 190], [196, 230, 206], [250, 240, 200]]]), ground = night ? [16, 18, 34] : d.pick([[44, 92, 66], [60, 54, 92], [34, 72, 84]]), R = d.f(.33, .38), n = d.i(26, 38), q = new Dice(d.i(1, 1e9)), way = d.sign();
    const things = [...Array(n)].map((_, i) => ({ a: (i + d.f(-.2, .2)) / n * TAU, k: d.r(), w: d.f(.045, .085), h: d.f(.10, .36), c: d.pick(pal.slice(1, 5)), s: d.i(1, 1e6), roof: d.i(0, 3) }));
    const ground_ = layer(1024, (c) => { for (const b of things) { c.save(); c.rotate(b.a); c.translate(0, -R + .02); const z = new Dice(b.s), col = night ? blend(b.c, [24, 22, 52], .62) : blend(b.c, [255, 255, 255], .08); if (b.k < .22) { c.fillStyle = night ? '#15203a' : '#6a4a34'; c.fillRect(-.008, -.07, .016, .08); disc(c, 0, -.10, .042, night ? '#1d3c46' : '#3f8a52'); disc(c, .012, -.128, .03, night ? '#27505a' : '#5aa765'); } else { const w = b.w, h = b.h * (b.k > .85 ? 1.35 : 1); c.fillStyle = css(col); c.fillRect(-w / 2, -h, w, h + .03); c.fillStyle = css(dark(col, .25)); c.fillRect(w * .2, -h, w * .3, h + .03); c.fillStyle = css(night ? dark(b.c, .3) : dark(b.c, .3)); if (b.roof === 0) { c.beginPath(); c.moveTo(-w * .62, -h); c.lineTo(0, -h - w * .7); c.lineTo(w * .62, -h); c.fill(); } if (b.roof === 1) { c.beginPath(); c.arc(0, -h, w * .5, Math.PI, 0); c.fill(); } if (b.roof === 2) { c.fillRect(-.004, -h - .07, .008, .07); disc(c, 0, -h - .07, .009, '#ff5a4d'); }
          for (let y = .03; y < h - .02; y += .034) for (const x of [-w * .22, w * .22]) { const on = z.yes(night ? .62 : .8); c.fillStyle = on ? (night ? '#ffd98a' : 'rgba(255,255,255,.75)') : 'rgba(0,0,0,.22)'; c.fillRect(x - .009, -y - .018, .018, .020); } } c.restore(); }
      disc(c, 0, 0, R, css(ground)); ring(c, R - .012, .02, css(light(ground, .22))); }, 1.06);
    const clouds = [...Array(d.i(4, 7))].map(() => ({ a: d.f(0, TAU), r: d.f(.80, .94), z: d.f(.04, .07), v: d.f(.03, .08) })), stars = [...Array(70)].map(() => [d.f(0, TAU), d.f(.55, 1), d.f(.002, .007), d.f(0, 6)]);
    return (c, t) => { disc(c, 0, 0, 1.05, glow(c, R, 1.02, [[0, css(sky[2])], [.45, css(sky[1])], [1, css(sky[0])]])); if (night) for (const [a, r, z, p] of stars) disc(c, cos(a) * r, sin(a) * r, z, `rgba(255,255,255,${.5 + .5 * sin(t * 2 + p)})`);
      const m = t * .16 * way + 1; c.save(); c.rotate(m); disc(c, 0, -.82, .16, night ? 'rgba(255,250,220,.12)' : 'rgba(255,240,170,.25)'); disc(c, 0, -.82, .095, night ? '#fdf6d8' : '#fff3b8'); if (night) { disc(c, .035, -.84, .018, '#e6dcb6'); disc(c, -.03, -.80, .013, '#e6dcb6'); } c.restore();
      for (const k of clouds) { c.save(); c.rotate(k.a + k.v * t * way); c.translate(0, -k.r); c.fillStyle = night ? 'rgba(190,180,230,.35)' : 'rgba(255,255,255,.88)'; for (const [x, y, z] of [[-1.1, 0, .7], [0, -.35, 1], [1.1, 0, .75], [0, .15, .8]]) { c.beginPath(); c.arc(x * k.z, y * k.z, z * k.z, 0, TAU); c.fill(); } c.restore(); }
      ground_(c, -t * .045 * way); disc(c, 0, 0, R * .93, css(dark(ground, night ? .45 : .62))); };
  } },

  /* a chart of made-up constellations around a moon */
  starmap: { E: 1.06, make(d) {
    const pal = colors(d, 'dark'), bg = blend(pal[0], [8, 14, 40], .45), line = light(pal[1], .45), n = d.i(60, 95), st = [...Array(n)].map(() => { const r = sqrt(d.f(.19, .80)), a = d.f(0, TAU); return { x: cos(a) * r, y: sin(a) * r, z: pow(d.r(), 3) * .021 + .005, p: d.f(0, 6) }; }), links = [], used = new Set();
    for (let k = 0; k < 13; k++) { let i = d.i(0, n - 1); if (used.has(i)) continue; for (let j = 0; j < d.i(3, 6); j++) { used.add(i); let b = -1, bd = .30; st.forEach((s, m) => { const e = hypot(s.x - st[i].x, s.y - st[i].y); if (!used.has(m) && e < bd) { bd = e; b = m; } }); if (b < 0) break; links.push([i, b]); i = b; } }
    const phase = d.f(-.8, .8), gold = d.yes() ? [232, 196, 120] : light(pal[2], .35);
    return (c, t) => { disc(c, 0, 0, 1.05, glow(c, .2, 1, [[0, css(dark(bg, .5))], [.7, css(light(bg, .10))], [1, css(bg)]])); c.save(); c.rotate(t * .025); for (const r of [.52, .70, .88]) { c.setLineDash([.012, .02]); ring(c, r, .004, css(line, .45)); c.setLineDash([]); } spokes(c, 12, () => { c.strokeStyle = css(line, .22); c.lineWidth = .0035; c.beginPath(); c.moveTo(0, -.40); c.lineTo(0, -.93); c.stroke(); });
      c.strokeStyle = css(gold, .85); c.lineWidth = .007; links.forEach(([a, b], i) => { const f = lim(t * 1.1 - i * .06, 0, 1), p = st[a], q = st[b]; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(lerp(p.x, q.x, f), lerp(p.y, q.y, f)); c.stroke(); }); for (const s of st) { const g = 1 + .35 * sin(t * 2.2 + s.p); disc(c, s.x, s.y, s.z * 2.6 * g, css(gold, .13)); disc(c, s.x, s.y, s.z * g, '#fffdf2'); if (s.z > .016) { c.strokeStyle = 'rgba(255,253,242,.8)'; c.lineWidth = .003; c.beginPath(); c.moveTo(s.x - s.z * 3, s.y); c.lineTo(s.x + s.z * 3, s.y); c.moveTo(s.x, s.y - s.z * 3); c.lineTo(s.x, s.y + s.z * 3); c.stroke(); } }
      spokes(c, 120, (i) => { c.fillStyle = css(gold, i % 10 ? .55 : 1); c.fillRect(-.0025, -.985, .005, i % 10 ? .022 : .045); }); ring(c, .935, .005, css(gold, .8)); c.restore();
      disc(c, 0, 0, .335, css(dark(bg, .82))); c.save(); c.beginPath(); c.arc(0, 0, .285, 0, TAU); c.clip(); disc(c, 0, 0, .3, css(blend(gold, [255, 252, 240], .55))); for (let i = 0; i < 16; i++) disc(c, cos(i * 2.4) * .26 * sqrt(i / 16), sin(i * 2.4) * .26 * sqrt(i / 16), .012 + .03 * mod(i * .618, 1), css(dark(gold, .25), .30)); disc(c, phase * .3 + .04 * sin(t * .3), -.03, .285, css(dark(bg, .82), .97)); c.restore(); };
  } },

  /* eyes in the eye. They watch you too */
  eyes: { E: 1.06, same: 1, make(d) {
    const pal = colors(d), bg = pal[1], list = [], rows = d.i(2, 3), inks = pal.slice(2, 5); let r = .50; for (let k = 0; k < rows; k++) { const z = lerp(.135, .125, k) * (rows === 2 ? 1.25 : .98), n = floor(TAU * r / (z * 2.12)); for (let i = 0; i < n; i++) list.push({ r, a: i / n * TAU + k * .2, z, c: d.pick(inks), b: d.f(2.2, 7), p: d.f(0, 9), s: d.i(0, 2) }); r += z * (rows === 2 ? 1.75 : 1.72); }
    const one = (c, x, y, z, q, t, look) => { const m = mod(t + q.p, q.b), shut = m < .22 ? sin(m / .22 * Math.PI) : 0, h = z * .72 * (1 - shut); c.save(); c.translate(x, y); c.rotate(q.tilt || 0); c.beginPath(); c.moveTo(-z, 0); c.quadraticCurveTo(0, -h * 1.9, z, 0); c.quadraticCurveTo(0, h * 1.9, -z, 0); c.closePath(); c.fillStyle = '#fffdf6'; c.fill(); c.save(); c.clip(); const lx = lim(look[0] * 1.9, -1, 1) * z * .36, ly = lim(-look[1] * 2.4, -1, 1) * z * .30; disc(c, lx, ly, z * .52, css(q.c)); disc(c, lx, ly, z * .27, css(pal[5])); disc(c, lx - z * .14, ly - z * .16, z * .10, '#fff'); c.restore(); c.lineWidth = z * .11; c.strokeStyle = css(pal[5]); c.lineJoin = 'round'; c.stroke(); if (q.s === 1) for (let i = -2; i <= 2; i++) { const u = i / 2.6; c.lineWidth = z * .08; c.beginPath(); c.moveTo(u * z, -h * .93 * (1 - u * u)); c.lineTo(u * z * 1.25, -h * .93 * (1 - u * u) - z * .3); c.stroke(); } c.restore(); };
    return (c, t, look) => { disc(c, 0, 0, 1.05, css(bg)); const w = sin(t * .15) * .4; for (const q of list) { const a = q.a + w * (q.r < .6 ? 1 : -.6); one(c, cos(a) * q.r, sin(a) * q.r, q.z, q, t, look); } disc(c, 0, 0, .345, css(pal[5])); one(c, 0, 0, .27, { c: pal[2], b: 5.3, p: 1, s: 1 }, t, look); };
  } },

  /* stitched */
  thread: { E: 1.06, make(d) {
    const pal = colors(d), cloth = pal[0], q = new Dice(d.i(1, 1e9)), n = d.pick([6, 8, 10, 12]), a = pal[1], b = pal[2], e = pal[3], f = pal[4];
    const stitch = (c, x0, y0, x1, y1, col, w) => { const v = q.f(-.16, .20); c.strokeStyle = css(v > 0 ? light(col, v) : dark(col, -v)); c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
    const petal = (c, r0, r1, w, col, col2, lean) => { const m = floor((r1 - r0) / .0075); for (let i = 0; i < m; i++) { const u = (i + .5) / m, h = w * pow(sin(Math.PI * pow(u, .8)), .7), y = -lerp(r0, r1, u), k = lean * h; stitch(c, 0, y, -h, y + k + q.f(-.004, .004), blend(col, col2, u * .55), .0082); stitch(c, 0, y, h, y + k + q.f(-.004, .004), dark(blend(col, col2, u * .55), .14), .0082); } };
    const outer = layer(1024, (c) => { disc(c, 0, 0, 1.05, css(cloth)); c.globalAlpha = .13; for (let i = -140; i < 140; i++) { c.fillStyle = i % 2 ? '#000' : '#fff'; c.fillRect(-1.1, i / 130, 2.2, .0038); c.fillRect(i / 130, -1.1, .0038, 2.2); } c.globalAlpha = 1; c.lineCap = 'round'; for (let k = 0; k < 2; k++) spokes(c, n, () => { c.rotate(k * Math.PI / n); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 5; c.shadowOffsetY = 2; k ? petal(c, .50, .985, .92 / n, a, b, .55) : petal(c, .66, .97, .50 / n, e, f, .8); }); c.shadowColor = 'transparent'; for (let i = 0; i < 360; i++) { const p = i / 360 * TAU; stitch(c, cos(p) * .965, sin(p) * .965, cos(p + .03) * 1.03, sin(p + .03) * 1.03, f, .015); } }, 1.06);
    const inner = layer(1024, (c) => { c.lineCap = 'round'; spokes(c, n, () => { c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 6; c.shadowOffsetY = 2; petal(c, .30, .64, .84 / n, b, e, -.5); }); c.shadowColor = 'transparent'; for (let i = 0; i < 260; i++) { const p = i * 2.39996, r = .335 * sqrt(i / 260); c.save(); c.translate(cos(p) * r, sin(p) * r); disc(c, .002, .004, .019, 'rgba(0,0,0,.55)'); disc(c, 0, 0, .0165, css(dark(pal[5], 0))); c.strokeStyle = css(light(pal[5], .26)); c.lineWidth = .004; c.beginPath(); c.arc(0, 0, .010, p, p + 3.6); c.stroke(); c.restore(); } ring(c, .345, .02, css(e)); for (let i = 0; i < 120; i++) { const p = i / 120 * TAU; stitch(c, cos(p) * .33, sin(p) * .33, cos(p + .09) * .365, sin(p + .09) * .365, e, .010); } }, 1.06);
    return (c, t) => { outer(c, .05 * sin(t * .3)); inner(c, -t * .05); const g = c.createConicGradient(t * .25, 0, 0); [[0, .16], [.12, 0], [.38, 0], [.5, .16], [.62, 0], [.88, 0], [1, .16]].forEach(([p, v]) => g.addColorStop(p, `rgba(255,255,255,${v})`)); ring(c, .67, .66, g); };
  } }
};

/* ------------------------------------------------------------
   SHADER DESIGNS. p is the point in the iris (edge at length 1),
   T is time, A and B are eight random numbers, C the six colors,
   L is where the eye looks. Return color and opacity.
   ------------------------------------------------------------ */
const SHARED = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; out vec4 o; uniform float T, E; uniform vec4 A, B; uniform vec3 C[6]; uniform vec2 L; uniform sampler2D film;
#define PI 3.14159265
#define TAU 6.2831853
mat2 rot(float a) { float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
float h1(float n) { return fract(sin(n * 91.345) * 47453.545); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * ns(p); p = rot(.6) * p * 2.03 + 7.1; a *= .5; } return s; }
float soft(vec2 p) { return (ns(p) + .5 * ns(rot(.6) * p * 2.1 + 3.) + .22 * ns(rot(1.3) * p * 4.3 + 8.)) / 1.72; }
float sm(float a, float b, float x) { return smoothstep(a, b, x); }
float aa(float d) { float w = fwidth(d) + 1e-5; return clamp(.5 - d / w, 0., 1.); }                  // crisp edge where d < 0
vec3 ramp(float x) { x = clamp(x, 0., 1.) * 4.; return x < 1. ? mix(C[5], C[1], x) : x < 2. ? mix(C[1], C[2], x - 1.) : x < 3. ? mix(C[2], C[3], x - 2.) : mix(C[3], C[4], x - 3.); }
vec3 rainbow(float x) { return .5 + .5 * cos(TAU * (x + vec3(0., .33, .67))); }
vec4 art(vec2 p);
void main() { vec2 p = vec2(uv.x * 2. - 1., 1. - uv.y * 2.) * E; vec4 c = art(p); o = clamp(c, 0., 1.); }
`;

const SHADED = {
  /* spiral arms falling into a black hole */
  galaxy: { E: 1.06, glow: .75, want: 'dark', f: `vec4 art(vec2 p) {
    float r = length(p), a = atan(p.y, p.x), arms = floor(2. + A.x * 3.99), w = A.y > .5 ? 1. : -1.;
    vec2 q = rot(w * (log(r + .05) * (2.2 + 1.6 * A.z) - T * .10)) * p; vec2 q2 = rot(w * -T * .10) * p; float n = fbm(q2 * 3.4 + B.xy * 40.), n2 = fbm(q2 * 8. + 9. + B.zw * 9.);
    float arm = pow(.5 + .5 * cos(a * arms * 1. + w * arms * (log(r + .05) * (2.2 + 1.6 * A.z) - T * .10) + n * 2.4), 1.8);
    vec3 deep = mix(C[0], C[5], .5) * .35; vec3 c = deep + C[1] * arm * n * 1.5 * sm(1.15, .3, r) + C[2] * pow(arm, 3.) * n2 * 1.7 + C[3] * exp(-pow((r - .38) / .10, 2.)) * (.15 + n2 * .8);
    c *= 1. - .75 * sm(.50, .66, fbm(q2 * 5. + 30.)) * sm(.4, .6, r);
    for (float k = 0.; k < 3.; k++) { float z = 16. + k * 15.; vec2 g = rot(w * -T * .012 * (k + 1.)) * p * z, i = floor(g); vec2 h = h22(i + k * 31. + B.x * 90.); float s = sm(.13, .0, length(fract(g) - .2 - .6 * h)); s *= step(.72, h2(i + 5. + k)); c += s * (.6 + .6 * sin(T * 2. + h.x * 40.)) * mix(vec3(1), C[4], h.y); }
    float R = .30; vec2 v = p * vec2(1., 1.); float ringL = exp(-pow((r - R * 1.10) / .014, 2.)); float disk = exp(-pow((r - R * 1.42) / .075, 2.)) * (.55 + .45 * sin(a * 1. - T * .8)) * (.6 + .8 * fbm(vec2(a * 3., r * 22. - T * .4)));
    c += (C[3] * .9 + .12) * disk * 1.0; c *= sm(R * .98, R * 1.10, r); c += mix(vec3(1), C[4], .3) * ringL * (.75 + .25 * cos(a + 1.)); return vec4(c, 1.); }` },

  /* poured, marbled, sometimes like oil on water */
  marble: { E: 1.06, f: `vec4 art(vec2 p) {
    float z = .55 + .55 * A.x, t = T * .05; vec2 q = p * z + B.xy * 30.; vec2 w = vec2(soft(q + t), soft(q + 5.2 - t)); vec2 v = vec2(soft(q + 3.2 * w + vec2(1.7, 9.2) + t * 1.3), soft(q + 3.2 * w + vec2(8.3, 2.8) - t)); float f = soft(q + 3.6 * v);
    float e = .012; float bump = soft(q + 3.6 * v + vec2(e * 6., e * 6.)) - f; vec3 c;
    if (A.y < .38) { float k = f * 3.4 + v.x * 1.8 + length(p) * .5; c = mix(vec3(.03, .02, .06), rainbow(k + B.z) * (.55 + .6 * v.y), .86); c = mix(c, vec3(1), pow(clamp(v.x * 1.25, 0., 1.), 7.)); }
    else { float k = fract(f * (3.4 + 2.4 * A.z) + v.y * 1.2); c = mix(C[1], C[2], sm(.0, .28, k)); c = mix(c, C[0], sm(.28, .42, k)); c = mix(c, C[3], sm(.52, .66, k)); c = mix(c, C[5], sm(.74, .82, k) * sm(1., .92, k)); c = mix(c, C[4], sm(.985, .93, k) * sm(.9, .93, k)); }
    c += bump * 1.6; float a = atan(p.y, p.x); float R = .30 + .045 * sin(a * 3. + T * .5 + v.x * 5.) + .03 * sin(a * 5. - T * .7) + .02 * sin(T * .8);
    float d = length(p) - R; float in_ = aa(d); vec3 ink = C[5] * .5; float rimm = sm(-.10, 0., d) * sm(-.6, .9, dot(normalize(p + 1e-5), normalize(vec2(-.6, .8)))); ink += rimm * rimm * .55; c = mix(c * (1. - .5 * exp(-max(d, 0.) * 16.)), ink, in_); return vec4(c, 1.); }` },

  /* stripes and checks that bulge */
  opart: { E: 1.06, f: `vec4 art(vec2 p) {
    float r = length(p), a = atan(p.y, p.x); vec3 ink = A.w < .55 ? vec3(.04) : C[5], pap = A.w < .55 ? vec3(.96, .95, .92) : (B.w < .5 ? C[1] : C[0]); float k; float n = floor(8. + A.x * 10.) * 2., m = floor(A.y * 3.99);
    float bulge = pow(r, .62 + .9 * A.z) ;
    if (m < 1.) k = sin(a * n * .5 + sin(bulge * 9. - T * .8) * (1.2 + 2. * B.x)) ; 
    else if (m < 2.) k = sin(a * n * .5) * sin(log(r + .02) * (6. + 5. * B.x) - T * .7);
    else if (m < 3.) { vec2 q = p * (1. + 1.1 * sm(1., 0., length(p - .25 * vec2(sin(T * .4), cos(T * .3))))) ; k = sin(q.y * n * 1.3 + sin(q.x * 5. + T * .6) * (1. + 2. * B.x)); k *= mod(floor((atan(q.y, q.x) / TAU + .5) * 1.), 2.) * 2. - 1.; }
    else { vec2 q = p / (.35 + .8 * r * r) * (2.6 + 2. * B.x); q = rot(T * .06) * q; k = sin(q.x * PI) * sin(q.y * PI); }
    float w = fwidth(k) * .75 + 1e-4; float f = sm(-w, w, k); f = mix(f, .5, sm(.7, 1.6, w)); vec3 c = mix(ink, pap, f);
    if (B.y > .6) c = mix(c, C[2], sm(-w, w, -k) * step(.5, fract(r * 2.2 - T * .1)));
    float R = .30 + .03 * sin(T * .8); float s = aa(r - R); float kk = sin(r * 70. - T * 3.); c = mix(c, mix(ink, pap, sm(-.3, .3, kk) * step(.16, r)), s); c = mix(c, ink, aa(r - .17)); c *= 1. - .28 * r * r * (m > 1.5 ? 1. : .4); return vec4(c, 1.); }` },

  /* a map of somewhere, with a lake in the middle */
  contour: { E: 1.06, f: `vec4 art(vec2 p) {
    vec2 q = p * (1.2 + A.x * 1.3) + B.xy * 50.; float r = length(p), t = T * .025; float h = soft(q * .9 + t) * .95 + .22 * ns(q * 1.7 - t) + .25 * sm(.15, .95, r); float N = 9. + floor(A.y * 9.);
    float k = h * N, f = fract(k), b = floor(k); float w = fwidth(k); float line = 1. - sm(w * .6, w * 1.7, min(f, 1. - f)); float major = mod(b + (f > .5 ? 1. : 0.), 4.) < .5 ? 1. : .62;
    float u = clamp((b / N - .32) * 1.9, 0., 1.); vec3 c = u < .33 ? mix(C[1], C[2], u * 3.) : u < .66 ? mix(C[2], C[3], u * 3. - 1.) : mix(C[3], C[4], u * 3. - 2.); if (A.z < .45) c = mix(C[0], c, .22);
    vec2 g = vec2(dFdx(h), -dFdy(h)) / (fwidth(p.x) + 1e-5); c *= .95 + .22 * clamp(dot(g, normalize(vec2(-1, 1))) * .8, -1., 1.); c = mix(c, C[5], line * major * .9);
    float lake = .30 + .11 * (fbm(vec2(atan(p.y, p.x) * 1.2 + 9., B.z * 30.)) - .5) + .05 * sin(atan(p.y, p.x) * 3. + B.x * 9.); float d = r - lake; vec3 wtr = mix(C[5] * .6, C[5], sm(-.2, 0., d)); float wl = fract(d * 19. + T * .12); wtr = mix(wtr, mix(C[1], vec3(1), .4), sm(.88, .97, wl) * sm(-.24, 0., d) * .55); c = mix(c, wtr, aa(d)); c = mix(c, C[5], aa(abs(d) - .008)); return vec4(c, 1.); }` },

  /* leaded glass with light moving behind it */
  glass: { E: 1.06, glow: .22, f: `vec4 art(vec2 p) {
    float r = length(p), a = atan(p.y, p.x); float N = floor(5. + A.x * 7.), folds = A.y < .6 ? floor(4. + A.z * 5.) * 2. : 1.; vec2 q = p; if (folds > 1.) { float s = TAU / folds; float u = abs(mod(a + s * .5, s) - s * .5); q = r * vec2(cos(u), sin(u)); }
    vec2 g = q * (2.1 + N * .28) + B.xy * 17., i = floor(g), f = fract(g); float d1 = 9., d2 = 9.; vec2 id = i, bd = f; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o_ = vec2(x, y), h = h22(i + o_); vec2 e = o_ + .15 + .7 * h - f; float d = dot(e, e); if (d < d1) { d2 = d1; d1 = d; id = i + o_; bd = e; } else if (d < d2) d2 = d; }
    float edge = 9.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 o_ = floor(id - i) + vec2(x, y); vec2 h = h22(i + o_); vec2 e = o_ + .15 + .7 * h - f; if (dot(e - bd, e - bd) > 1e-4) edge = min(edge, dot(.5 * (bd + e), normalize(e - bd))); }
    float h = h2(id + B.z * 9.), v = floor(h * 4.99); vec3 c = v < 1. ? C[1] : v < 2. ? C[2] : v < 3. ? C[3] : v < 4. ? C[4] : mix(C[1], C[3], .5); vec2 lp = .7 * vec2(cos(T * .35 + A.w * 6.), sin(T * .35 + A.w * 6.)); float lit = .55 + .75 * exp(-dot(p - lp, p - lp) * 1.8); c *= lit * (.80 + .4 * fbm(g * 3. + h * 50.)); c += .10 * pow(ns(g * 9.), 4.);
    float w = fwidth(g.x); float lead = 1. - sm(.045, .045 + w * 1.5, edge); float shine = sm(.02, .0, abs(edge - .02)); vec3 pb = vec3(.07, .07, .08) + .20 * shine; c = mix(c, pb, lead);
    float R = .30; c = mix(c, pb, aa(abs(r - R) - .022)); float s = TAU / max(folds, 6.) ; float u = abs(mod(a + T * .1, s) - s * .5); vec3 z = mix(C[5] * .5, C[2] * .7, sm(.55, .0, r / R) * sm(s * .05, s * .3, u)); z *= lit; z = mix(z, pb, aa(u * r - .010)); c = mix(c, z, aa(r - R + .02)); c = mix(c, pb, sm(.955, .965, r)); return vec4(c, 1.); }` },

  /* printing dots, blown up */
  halftone: { E: 1.06, want: 'pale', f: `float dots(vec2 p, float an, float z, float v) { vec2 g = rot(an) * p * z; vec2 f = fract(g) - .5; float R = sqrt(clamp(v, 0., 1.)) * .72; float d = length(f) - R; return aa(d); }
    vec4 art(vec2 p) { float r = length(p), a = atan(p.y, p.x), z = 13. + A.x * 13.; vec3 c = mix(C[0], vec3(1), .25); float n = fbm(vec2(cos(a), sin(a)) * 2.2 + B.xy * 20. + T * .08), pet = .5 + .5 * sin(a * floor(3. + A.y * 9.) + T * .35 * (A.z > .5 ? 1. : -1.) + r * 5. * (B.z - .3));
      float v1 = sm(.25, 1.05, r + .35 * (n - .5)), v2 = pet * sm(1.1, .35, r) + .12, v3 = sm(1.0, .3, abs(r - .62) * 2.6) * (1. - .7 * pet); vec3 q1 = mix(C[1], vec3(1), .0), q2 = C[2], q3 = C[3];
      c *= mix(vec3(1), q1, dots(p, .26, z, v1 * .95)); c *= mix(vec3(1), q2, dots(p, 1.31, z, v2 * .8)); c *= mix(vec3(1), q3, dots(p, .0, z, v3 * .85)); float k = sm(.43, .27, r + .03 * sin(T)) * 1.35; c = mix(c, C[5], dots(p, .785, z * 1.1, k)); return vec4(c, 1.); }` },

  /* a deep lit shaft; it shifts as the eye turns */
  well: { E: 1.06, glow: .25, f: `vec4 art(vec2 p) {
    vec3 c = vec3(0); float sides = A.x < .35 ? 40. : floor(4. + A.y * 5.), tw = (A.z - .5) * 1.1, dirn = B.y > .5 ? 1. : -1.; float done = 0.; float s = TAU / sides;
    for (float i = 0.; i < 26.; i++) { float z = i + fract(T * .22 * dirn) * dirn * -1.; float pz = 1. + max(z, 0.) * .30, R = 1.06 / pz; vec2 o_ = L * vec2(1.25, -1.25) * vec2(1., -1.) * (1. - 1. / pz) * .62; vec2 q = rot(tw * z * .35 + B.x * 6.) * (p - o_); float a = atan(q.y, q.x); float u = mod(a + s * .5, s) - s * .5; float d = length(q) * (sides > 20. ? 1. : cos(u) / cos(s * .5)) - R; float hole = aa(d + R * .13); float id = i - floor(T * .22 * dirn) * dirn;
      float v = mod(id, 4.); vec3 k = v < 1. ? C[1] : v < 2. ? C[2] : v < 3. ? C[3] : C[4]; if (B.z > .5) k = mix(C[1], C[3], .5 + .5 * sin(id * .7)); float sh = exp(-z * .085); float face = .72 + .35 * dot(normalize(q + 1e-4), normalize(vec2(.5, -.8))); float lip = sm(.05 * R, 0., abs(d + R * .13)) * .55; vec3 col = (k * face + lip * mix(k, vec3(1), .6)) * sh; col *= .62 + .38 * sm(-R * .13, 0., d + R * .02) ; c = mix(c, col, (1. - done) * (1. - hole)); done = max(done, 1. - hole); }
    vec3 end = C[5] * .35; c = mix(end, c, done); return vec4(c, 1.); }` },

  /* an eclipse */
  sun: { E: 1.06, glow: .9, f: `vec4 art(vec2 p) {
    float r = length(p), a = atan(p.y, p.x); vec2 d = p / (r + 1e-5); float R = .36, t = T * .12; vec3 hot = A.x < .6 ? vec3(1., .55, .12) : mix(C[1], vec3(1), .15), red = A.x < .6 ? vec3(.85, .10, .02) : C[2], bgc = A.x < .6 ? vec3(.06, .01, .03) : C[5] * .5;
    float n = fbm(d * 3. + vec2(0, 0) + B.xy * 20. + r * 1.5 - t), n2 = fbm(vec2(a * 5. / TAU * 6., r * 3. - T * .35) + B.zw * 9.); n2 = mix(n2, fbm(vec2((a + TAU) * 5. / TAU * 6., r * 3. - T * .35) + B.zw * 9.), sm(PI - .6, PI, a) * .5 + sm(-PI + .6, -PI, a) * .5); float ray = pow(fbm(d * (5. + 4. * A.y) + B.xy * 9.), 2.) * 2.6; float fall = exp(-(r - R) * (4.4 - 2.2 * ray)); vec3 c = bgc; c += red * fall * (1.2 + n2) * 1.1; c += hot * pow(fall, 2.) * (1. + ray) * 1.1; c += vec3(1., .95, .8) * pow(fall, 7.) * 1.5;
    float arc = 0.; for (float k = 0.; k < 4.; k++) { float q = h1(k + B.x * 30.) * TAU + t * .4, w = .10 + .10 * h1(k + 3. + B.y * 9.); vec2 m = R * 1.02 * vec2(cos(q), sin(q)); float e = abs(length(p - m) - w - .010 * sin(a * 40. + T * 2.)); arc += exp(-pow(e / .014, 2.)) * sm(.0, .05, r - R) * (.6 + .6 * n2); } c += mix(hot, red, .4) * arc * 1.6;
    vec3 moon = vec3(.012, .010, .018) + .035 * fbm(p * 9. + 4.) * sm(-.2, .9, dot(d, vec2(-.6, .75))); c = mix(c, moon, aa(r - R)); vec2 b = R * vec2(cos(A.z * TAU), sin(A.z * TAU)); float dm = length(p - b); c += vec3(1., .97, .9) * (exp(-dm * dm * 420.) * 1.8 + .10 / (1. + dm * dm * 260.)) * (.85 + .15 * sin(T * 1.3)); return vec4(c, 1.); }` },

  /* cats, geckos, goats, cuttlefish, frogs */
  beast: { E: 1.06, f: `vec4 art(vec2 p) {
    float r = length(p), a = atan(p.y, p.x), k = floor(A.x * 5.99), wide = .5 + .5 * sin(T * .5) * sin(T * .31 + 1.); vec2 d = p / (r + 1e-5); float d0;
    if (k < 1.) { float w = mix(.06, .20, wide), h = .84; vec2 q = abs(p); float R = (h * h + w * w) / (2. * w); d0 = length(vec2(q.x + R - w, q.y)) - R; }
    else if (k < 2.) { float w = mix(.045, .15, wide) * (.55 + .45 * abs(sin(p.y * 9.5))); d0 = max(abs(p.x) - w * sm(.86, .62, abs(p.y)), abs(p.y) - .84); }
    else if (k < 3.) { vec2 q = abs(p) - vec2(.50, mix(.10, .19, wide)); d0 = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .07; }
    else if (k < 4.) { float y = p.y + .20 * cos(p.x * 6.6) * sm(.8, .3, abs(p.x)) - .04; d0 = max(abs(y) - mix(.075, .15, wide) * sm(.80, .5, abs(p.x)), abs(p.x) - .74); }
    else if (k < 5.) { float n = floor(4. + A.y * 3.); d0 = r - (.33 + .07 * wide + .13 * cos(a * n + .3 * sin(T * .3))); }
    else { vec2 q = p * vec2(1., 1.); q.y -= .10; float hh = pow(max(q.x * q.x * 5.4 + q.y * q.y * 5.4 - .42 - .1 * wide, -1.), 3.) - 60. * q.x * q.x * q.y * q.y * q.y * 1.4; d0 = hh * .30; }
    float s = floor(A.z * 5.99); vec3 u = s < 1. ? vec3(.93, .62, .07) : s < 2. ? vec3(.35, .66, .20) : s < 3. ? vec3(.86, .30, .06) : s < 4. ? vec3(.16, .62, .66) : s < 5. ? vec3(.80, .74, .42) : C[1], v = s < 1. ? vec3(.36, .13, .02) : s < 2. ? vec3(.05, .16, .06) : s < 3. ? vec3(.22, .03, .02) : s < 4. ? vec3(.02, .10, .24) : s < 5. ? vec3(.30, .20, .08) : C[5], hi = mix(u, vec3(1., .96, .74), .62);
    float dd = max(d0, 0.); vec2 g = normalize(vec2(dFdx(d0), -dFdy(d0)) + 1e-6); float an = atan(g.y, g.x); float f = fbm(vec2(a * 7., r * 2.4) + B.xy * 30.), fib = ns(vec2(a * 34. + 3. * f, r * 3.)) * .6 + ns(vec2(a * 80. + 5. * f, r * 6.)) * .4; if (abs(a) > 2.9) fib = mix(fib, .5, sm(2.9, PI, abs(a)));
    float cell = 1.; { vec2 q = p * (9. + 9. * B.z) + 2.5 * (f - .5), i = floor(q), e = fract(q); float m = 9., m2 = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o_ = vec2(x, y); vec2 t_ = o_ + h22(i + o_) - e; float l = dot(t_, t_); if (l < m) { m2 = m; m = l; } else m2 = min(m2, l); } cell = sm(.0, .28, sqrt(m2) - sqrt(m)); }
    float tex = B.w < .5 ? fib : mix(fib, cell, .7); vec3 c = mix(v, u, sm(.12, .72, tex * .75 + .28 * f + .16)); c = mix(c, hi, exp(-dd * 9.) * .62 * (.5 + tex)); c = mix(c, v, .82 * sm(.70, 1.02, r)); c *= .82 + .5 * tex; c = mix(c, v * .5, sm(.62, .8, fbm(p * 5. + B.xy * 11.)) * .55); c = mix(c, vec3(.012, .010, .012), aa(d0)); return vec4(c, 1.); }` },

  /* folded mirrors */
  kaleido: { E: 1.06, glow: .12, f: `vec4 art(vec2 p) {
    float r = length(p), a = atan(p.y, p.x) + T * .04, n = floor(5. + A.x * 8.), s = TAU / n; a = abs(mod(a, s) - s * .5); vec2 q = r * vec2(cos(a), sin(a)); q = q * (1.4 + A.y) - vec2(.75 + .25 * sin(T * .17), .20 * cos(T * .13)); float t1 = 9., t2 = 9.; float k = 0.;
    for (int i = 0; i < 4; i++) { q = abs(q) / clamp(dot(q, q), .16 + .12 * A.z, 1.) - vec2(.86 + .22 * B.x, .52 + .30 * B.y); q = rot(.35 + B.z * 1.6 + .05 * sin(T * .11)) * q; t1 = min(t1, abs(q.x)); t2 = min(t2, abs(length(q) - .55)); k += exp(-abs(q.y) * 3.); }
    vec3 c = mix(C[0], C[1], sm(.0, .9, fract(k * .45))); c = mix(c, C[2], sm(.35, .0, t1)); c = mix(c, C[3], sm(.16, .0, t2)); c = mix(c, C[4], sm(.55, .8, sin(k * 4.) * .5 + .5) * .8); c = mix(c, C[5], sm(.035, .0, t1) * .9); c = mix(c, vec3(1), sm(.03, 0., t2) * .55);
    float R = .27 + .035 * cos(atan(p.y, p.x) * n + T * .5); c = mix(c * (1. - .6 * exp(-max(r - R, 0.) * 18.)), C[5] * .45, aa(r - R)); c = mix(c, C[3], aa(abs(r - R * .62) - .012) * step(.4, fract(atan(p.y, p.x) / s * 1.))); return vec4(c, 1.); }` },

  /* eight bits */
  pixel: { E: 1.06, glow: .15, f: `float bayer(vec2 p) { ivec2 q = ivec2(mod(p, 4.)); int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return (float(m[q.y * 4 + q.x]) + .5) / 16.; }
    vec4 art(vec2 p) { float N = floor(13. + A.x * 13.) + .5; vec2 g = floor(p * N + .5), q = g / N; float r = length(q), a = atan(q.y, q.x), t = floor(T * 7.) / 7., m = floor(A.y * 3.99); float v = m < 1. ? .5 + .5 * sin(r * 13. - t * 2.2) : m < 2. ? .5 + .5 * sin(a * floor(3. + B.x * 6.) + r * 7. - t * 1.6) : m < 3. ? fbm(q * 3.2 + B.xy * 20. + t * .25) * 1.5 - .25 : .5 + .5 * sin(q.x * 9. + sin(q.y * 7. + t) * 2.) * cos(q.y * 8. - t);
      float l = clamp(v, 0., .999) * 4.; float k = floor(l) + step(bayer(g + 64.), fract(l)); vec3 c = k < 1. ? C[1] : k < 2. ? C[2] : k < 3. ? C[3] : k < 4. ? C[4] : C[0]; c = mix(c, C[5], step(.94, r) * .85); float R = .33; float in_ = step(r, R); c = mix(c, C[5], in_); vec2 z = vec2(floor(-N * .15), floor(N * .15)); if (g.x >= z.x - 1. && g.x < z.x + 1. && g.y >= z.y && g.y < z.y + 2.) c = vec3(1); if (h2(g + floor(T * 2.) * 3.1) > .985 && r > R) c = vec3(1);
      vec2 f = abs(fract(p * N + .5) - .5); float e = sm(.5, .5 - fwidth(p.x) * N * 1.2 - .035, max(f.x, f.y)); c *= mix(.62, 1., e); return vec4(c, step(length(q), 1.06)); }` },

  /* liquid metal */
  chrome: { E: 1.06, glow: .1, f: `vec3 sky(vec3 d) { float y = d.y; vec3 c = y > 0. ? mix(vec3(.94, .96, 1.), mix(vec3(.20, .34, .62), C[1], .55), pow(y, .55)) : mix(vec3(.10, .08, .12), mix(vec3(.62, .52, .46), C[2], .55), pow(-y, .7)); c = mix(c, vec3(.02), sm(.16, .02, abs(y + .06))); c += sm(.10, .0, abs(y - .42 - .1 * sin(d.x * 4.))) * .5; return c; }
    float hf(vec2 p) { float r = length(p), a = atan(p.y, p.x); float n = soft(p * (1.1 + A.x * .9) + B.xy * 20. + T * .10); return .16 * sin(r * (13. + 10. * A.y) + n * 7. * A.z - T * 1.1) + .30 * n + .05 * sin(a * floor(3. + B.z * 6.) + T * .4) ; }
    vec4 art(vec2 p) { float r = length(p), e = .006, R = .32; float h = hf(p); vec3 n = normalize(vec3(-(hf(p + vec2(e, 0)) - h) / e, -(hf(p + vec2(0, e)) - h) / e, 1.35)); vec3 c = sky(reflect(vec3(0, 0, -1), n)); 
      float d = r - R; if (r < R + .02) { vec2 q = p / R; float z = sqrt(max(0., 1. - dot(q, q))); vec3 m = vec3(q, z), f = reflect(vec3(0, 0, -1), m); vec3 b = sky(f) * .30; b = mix(b, vec3(.01), .55 * z); b += pow(max(dot(f, normalize(vec3(-.5, .6, .62))), 0.), 40.) * 1.2; c = mix(c, b, aa(d)); } c *= 1. - .75 * exp(-pow(d / .035, 2.)) * step(0., d); return vec4(c, 1.); }` },

  /* ribbons over and under */
  weave: { E: 1.06, f: `vec4 art(vec2 p) {
    float r = length(p), z = 2.6 + floor(A.x * 3.) ; bool polar = A.y > .5; float a = atan(p.y, p.x) / TAU + T * .006; float m = floor(10. + A.z * 8.); vec2 g = polar ? vec2(a * m, log(r + .001) * m / TAU - T * .06) : rot(B.x * 1.5 + T * .015) * p * z + B.yz * 9.; vec2 i = floor(g), f = fract(g) - .5; if (polar) i.x = mod(i.x, m);
    vec3 c = C[0] * .9; float flip = step(.5, h2(i + B.w * 40.)); if (flip > .5) f.x = -f.x; float w = .20;
    for (int k = 0; k < 2; k++) { vec2 e = k == 0 ? f - vec2(.5, .5) : f + vec2(.5, .5); float d = length(e) - .5; float an = atan(e.y, e.x); float s = abs(d) / w; float sh = sm(1.9, .9, s); c = mix(c, C[5] * .5, sh * .55); float q = aa(abs(d) - w); float u = fract(an * 4. / PI * 1. + T * .25 * (h2(i) > .5 ? 1. : 1.)); vec3 b = mod(h2(vec2(float(k), 3.)) * 4., 2.) < 1. ? C[1] : C[2]; float st = B.x > .5 ? step(.5, u) : step(abs(d), w * .34); b = mix(C[1], C[2], st); b *= .62 + .55 * sqrt(max(0., 1. - s * s)); b += .35 * pow(max(0., 1. - abs(d + w * .35) / (w * .4)), 3.); c = mix(c, b, q); c = mix(c, C[5], aa(abs(abs(d) - w) - .022)); }
    float R = .29; vec2 q = p / R; float ln = fract(q.x * 2.5 + q.y * 2.5 + T * .2); vec3 pu = mix(C[5], C[5] * .4 + C[3] * .55, sm(.5, .52, ln) * sm(1., .98, ln)); pu = mix(pu, C[5] * .5, aa(r - R * .62)); c = mix(c * (1. - .55 * exp(-max(r - R, 0.) * 20.)), pu, aa(r - R)); c = mix(c, C[5], aa(abs(r - R) - .015)); return vec4(c, 1.); }` },

  /* a gas giant, its storm for a pupil */
  planet: { E: 1.06, f: `vec4 art(vec2 p) {
    float r = length(p); vec2 q = rot(-.35 + .7 * A.x) * p; float z = sqrt(max(0., 1.08 - dot(q, q))); vec3 n = vec3(q, z); float lon = atan(n.x, n.z) + T * .05, lat = asin(clamp(n.y / 1.04, -1., 1.)); float tw = 0.; vec2 e = q * vec2(.85, 1.15); float R = .36, sw = exp(-pow(length(e) / (R * 1.35), 4.)); 
    vec2 u = vec2(lon * 2.2, lat * 5.); u.x += .4 * sin(lat * 9. + B.x * 9.) * (1. + T * .02); float n1 = fbm(u * vec2(1.6, 2.2) + B.xy * 30. + vec2(T * .06 * sin(lat * 7.), 0)), n2 = fbm(u * vec2(4., 9.) + 3. * n1 + B.zw * 9.); float b = sin(lat * (9. + 7. * A.y) + n1 * 2.6 + n2 * 1.1); vec3 c = mix(C[1], C[2], sm(-.7, .5, b)); c = mix(c, C[3], sm(.35, .95, b)); c = mix(c, C[0], sm(.55, .85, n2) * .6); c = mix(c, C[4], sm(-.55, -.95, b) * .8); c *= .82 + .36 * n2;
    float a = atan(e.y, e.x), l = length(e); float sp = fbm(vec2(cos(a - l * 9. + T * .35), sin(a - l * 9. + T * .35)) * (1. + l * 5.) + 20.); vec3 st = mix(C[5] * .6, mix(C[1], C[5], .35), sm(.35, .75, sp) * sm(.06, R, l)); st = mix(st, C[5] * .35, sm(.24, .10, l)); float edge = l - R * (1. + .10 * (sp - .5)); c = mix(c, C[0], exp(-pow(edge / .035, 2.)) * .7); c = mix(c, st, sm(.02, -.03, edge)); c *= .42 + .75 * clamp(dot(normalize(vec3(p, z)), normalize(vec3(-.55, .5, .75))), 0., 1.); return vec4(c, 1.); }` },

  /* a cut stone, turning in the light */
  gem: { E: 1.06, glow: .3, f: `vec4 art(vec2 p) {
    float n = floor(6. + A.x * 5.) * 1., t = T * .12; float r = length(p), a = atan(p.y, p.x); float s = TAU / n; vec3 c = vec3(0); vec3 body = mix(C[1], C[2], .25 * A.y); vec2 l = vec2(cos(t * 2.), sin(t * 2.)); float u = mod(a, s) - s * .5, id = floor(a / s); float v = mod(a + s * .5, s) - s * .5, jd = floor((a + s * .5) / s);
    float tab = r * cos(u) / cos(s * .5) - .42; float star = r * cos(abs(v) - s * .5 + .0) - .52; float kite = r * cos(u) - .80; float f; vec2 nd; float tilt; float key;
    if (r * cos(abs(u)) < .40) { key = 1.; nd = vec2(0); tilt = 0.; } else if (r * cos(abs(v) + .10) < .60) { key = 20. + id * 2. + step(0., u); float q = (id + .5) * s; nd = vec2(cos(q), sin(q)); tilt = .45; } else if (abs(u) < s * .5 * (1. - (r - .60) / .40)) { key = 40. + id; float q = (id + .5) * s; nd = vec2(cos(q), sin(q)); tilt = .8; } else { key = 70. + jd * 2. + step(0., v); float q = jd * s + (v > 0. ? 1. : -1.) * s * .24; nd = vec2(cos(q), sin(q)); tilt = 1.1; }
    float h = h1(key + B.x * 50.); float g = .5 + .5 * dot(nd, l); float fl = pow(.5 + .5 * sin(T * (.7 + h) + h * 40.), 6.); c = body * (.25 + .85 * g * tilt + .35 * h) + fl * .55 * mix(vec3(1), rainbow(h + r), .55);
    vec2 q = rot(h * 6. + t * .5) * p * (1.4 + h); float in_ = abs(fract(q.x * 1.6 + h) - .5); float in2 = abs(fract(q.y * 1.3 - h * 2. + t) - .5); c = mix(c, body * .34, sm(.10, .06, in_) * .55); c += sm(.03, .0, in2) * .22 * rainbow(q.x * .4 + h);
    if (key < 2.) { vec2 w = p * 1.0; float aa_ = atan(w.y, w.x) - t * .6; float sp = abs(mod(aa_, TAU / (n * 2.)) - PI / (n * 2.)); c = mix(C[5] * .30, body * .55, sm(.05, .11, sp) * sm(.12, .42, r) * .8); c += .8 * sm(.03, .0, abs(dot(p, normalize(vec2(.7, -.5))) - .26 + .5 * fract(t * .4))) * .35; c = mix(c, C[5] * .25, aa(r - .13)); }
    float ed = min(min(abs(r * cos(abs(u)) - .40), 1.), 1.); c += sm(.010, .002, ed) * .5; return vec4(c, 1.); }` },

  /* one of the videos from the media page, playing in the eye */
  film: { E: 1.06, same: 1, glow: .12, film: 1, f: `vec4 art(vec2 p) {
    float r = length(p), a = atan(p.y, p.x), m = floor(A.x * 3.99); vec2 q = p; float n = floor(4. + A.y * 5.) * 2.; if (m > 0. && m < 2.) { float s = TAU / n; a = abs(mod(a + T * .05, s) - s * .5); q = r * vec2(cos(a), sin(a)) * 1.2 - vec2(.35, .1); } if (m > 1. && m < 3.) { float k = 7. + floor(A.z * 5.); float ring = floor(r * k); q = rot((ring - 4.) * .5 * sin(T * .3 + ring * .6)) * p; }
    vec2 s = vec2(.5 + q.x * .30, .5 - q.y * .53); if (m > 2.) { float k = 26. + 30. * A.z; vec2 g = (floor(p * k) + .5) / k; s = vec2(.5 + g.x * .30, .5 - g.y * .53); }
    s = abs(mod(s + 1., 2.) - 1.); s = vec2(1.) - abs(1. - s); vec3 c = texture(film, clamp(s, .01, .99)).rgb; if (m > 2.) { float k = 26. + 30. * A.z; vec2 f = fract(p * k) - .5; float l = dot(c, vec3(.3, .6, .1)); c = mix(vec3(.02), c * 1.35, aa(length(f) - (.20 + .34 * l))); }
    c = pow(c, vec3(.92)); float R = .29 + .015 * sin(T * .9); vec2 z = p / R; vec3 pu = texture(film, vec2(.5 - z.x * .22 * (1. - .3 * dot(z, z)), .5 - z.y * .38 * (1. - .3 * dot(z, z)))).rgb * .26; c = mix(c * (1. - .55 * exp(-max(r - R, 0.) * 18.)), pu * sm(1.05, .5, length(z)), aa(r - R)); return vec4(c, 1.); }` },

  /* two sets of fine lines crossing */
  moire: { E: 1.06, f: `vec4 art(vec2 p) {
    float r = length(p), N = 20. + A.x * 14., m = floor(A.y * 2.99); vec2 o1 = .10 * vec2(cos(T * .4), sin(T * .33)), o2 = -o1 * (1. + B.x); vec2 d = L * .35; float k1, k2; if (m < 1.) { k1 = length(p - o1) * N; k2 = length(p - o2 - d) * N * 1.03; } else if (m < 2.) { float n = floor(26. + 20. * A.z); k1 = atan(p.y - o1.y, p.x - o1.x) / TAU * n * 2.; k2 = atan(p.y - o2.y, p.x - o2.x) / TAU * n * 2.; } else { k1 = length(p - o1) * N; vec2 q = rot(T * .05) * p; k2 = (q.x + .06 * sin(q.y * 9. + T)) * N * .9; }
    float w1 = fwidth(fract(k1) > .02 && fract(k1) < .98 ? k1 : 0.) + .03, w2 = fwidth(k2) + .03; if (m > .5 && m < 1.5) { w1 = .05 / max(r, .05); w2 = w1; } float l1 = sm(.25 - w1, .25 + w1, abs(fract(k1) - .5)), l2 = sm(.25 - w2, .25 + w2, abs(fract(k2) - .5)); vec3 bg = A.w < .5 ? C[0] : C[5]; bool lite = dot(bg, vec3(.33)) > .5; vec3 c = bg; if (lite) { c *= mix(vec3(1), C[1], l1); c *= mix(vec3(1), C[2], l2); } else { c += C[1] * l1 * .85; c += C[2] * l2 * .85; }
    float R = .31; c = mix(c, C[5] * .5, aa(r - R)); c = mix(c, mix(C[3], vec3(1), .1), aa(abs(r - R * (.35 + .5 * fract(T * .15))) - .010) * sm(1., .7, r / R)); return vec4(c, 1.); }` }
};


/* ------------------------------------------------------------
   The drawn designs are painted on a separate thread, so a
   complicated one can never hold up a blink.
   ------------------------------------------------------------ */
if (typeof document === 'undefined') {
  const made = new Map(), pads = {};
  const paint = (id, t, look) => { const m = made.get(id); if (!m) return; const n = m.E > 1.2 ? 1280 : 900, k = pads[n] ??= new OffscreenCanvas(n, n), c = m.c = k.getContext('2d', { willReadFrequently: true }); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, n, n); c.setTransform(n / 2 / m.E, 0, 0, n / 2 / m.E, n / 2, n / 2); m.draw(c, t, look); const b = k.transferToImageBitmap(); postMessage({ id, b }, [b]); };
  onmessage = ({ data: q }) => { if (q.make) { made.set(q.id, { E: DRAWN[q.make].E, draw: DRAWN[q.make].make(new Dice(q.seed)) }); for (const id of made.keys()) if (id < q.id - 2) made.delete(id); } paint(q.id, q.t, q.look); };
}
