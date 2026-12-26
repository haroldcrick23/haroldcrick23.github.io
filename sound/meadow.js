/* The meadow. A light breeze, birds, a lark high up, grasshoppers and now and then a bee going past. Where you look decides where you hear it.
   When flowers come loose you hear the petals leave the stems: close by clearly, far away hardly at all. */
/* ---------- Change these. 0 is silent, 1 is normal ---------- */
const BREEZE = 1.0;
const BIRDS  = 1.0;
const INSECTS = 1.0;   // grasshoppers and bees
const PETALS = 1.0;    // petals and flowers coming loose and floating off
const GRASS  = 1.0;    // your hand going through the grass
/* ------------------------------------------------------------ */
(() => {
const S = window.sound, { min, max, abs, exp, random, sin, cos, floor, hypot } = Math, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + random() * (b - a), D = Math.PI / 180;
/* direction in degrees -> left / right ear. What is behind you is a little softer */
const side = (az, M) => { const d = az * D - M.look.yaw; return [clamp(sin(d) * .8, -.85, .85), .72 + .28 * cos(d)]; };
const LARK = [-48, 62], HOPPERS = [[70, 5], [-110, 7], [165, 6]];
let beds = null, t = 0, bee = 6, flying = 0, hand = 0, last = 0, at = null, plucks = 0, sway = 0;
S.load('meadow', 1); S.room(.9, .05, 3000);
addEventListener('pointermove', (e) => { const p = [e.clientX, e.clientY]; if (at && e.buttons && e.isPrimary) hand += hypot(p[0] - at[0], p[1] - at[1]); at = p; }, { passive: true, capture: true });
const step = () => {
  const M = window.MEADOW, now = performance.now(), dt = min(.1, (now - last) / 1000); last = now; if (!M || !S.ctx) return; t += dt;
  if (!beds) beds = { air: S.bed('meadow-air'), birds: S.bed('meadow-birds'), lark: S.bed('meadow-lark', { room: 1.2 }), hop: HOPPERS.map((h, i) => S.bed('meadow-hopper', { at: i / 3, rate: [1, .93, 1.06][i] })), grass: S.bed('meadow-grass'), petals: S.bed('meadow-petals', { room: .6 }) };
  const z = M.look.zoom;
  /* the wind comes and goes */
  sway = .5 + .28 * sin(t * .23) + .22 * sin(t * .097 + 1.3); beds.air.set((.30 + .34 * sway) * BREEZE, .96 + .06 * sway, .18 * sin(t * .07), 5200 + 3200 * sway, .4);
  beds.birds.set(.50 * BIRDS, 1, side(20, M)[0] * .5, 12000, .2); { const [p, g] = side(LARK[0], M); beds.lark.set(.30 * BIRDS * g * (.62 + .38 * sin(t * .11 + 2) ), 1, p, 9000, .15); }
  HOPPERS.forEach((h, i) => { const [p, g] = side(h[0], M), on = clamp((sin(t * (.21 + i * .043) + i * 2.1) + .25) * 2.2); beds.hop[i].set(.17 * INSECTS * g * on * (.8 + .2 * z), undefined, p, 11000, .25); });
  bee -= dt; if (bee < 0) { bee = rnd(14, 38); const [p, g] = side(rnd(-180, 180), M); S.play('bee', { gain: rnd(.10, .24) * INSECTS * g, pan: p, rate: rnd(.94, 1.06), low: rnd(3500, 7000), room: 0 }); }
  /* flowers that have just come loose */
  const H = M.heard; if (H.length) { let n = 0; for (const f of H) { const [p, g] = side(f.az, M), near = g / (1 + (f.d / 3.2) ** 1.25); flying = min(1, flying + near * .10); if (plucks > 9 || near < .035 || n > 5) continue; n++; const k = f.whole ? 1 : f.d < 4 ? 3 : 2; plucks += k;
      for (let i = 0; i < k; i++) S.play('pluck', { in: i ? rnd(.05, .7) : rnd(0, .03), gain: rnd(.10, .22) * PETALS * near, pan: p + rnd(-.08, .08), rate: rnd(.85, 1.25), low: 9000 }); if (f.d < 7 && random() < .5) S.play('flick', { in: rnd(.02, .5), gain: rnd(.06, .13) * PETALS * near, pan: p, rate: rnd(.9, 1.3) }); if (f.d < 9 && random() < .6) S.play('puff', { in: rnd(.05, .35), gain: rnd(.12, .26) * PETALS * near, pan: p, rate: rnd(.8, 1.15) }); } H.length = 0; }
  plucks = max(0, plucks - dt * 16); flying *= exp(-dt / 2.6); beds.petals.set(.42 * PETALS * flying, .92 + .2 * flying, at ? clamp((at[0] / innerWidth - .5) * 1.2, -.6, .6) : 0, 1800 + 5200 * flying, .12);
  { const v = clamp(hand / max(dt, .01) / 1400); hand = 0; const y = at ? clamp((at[1] / innerHeight - .42) / .5) : 0; beds.grass.set(.40 * GRASS * v * y, .85 + .3 * v, at ? clamp((at[0] / innerWidth - .5) * 1.3, -.7, .7) : 0, 2500 + 6000 * y, .07); }
};
setInterval(step, 40);                                                     // the picture may stand still, the air never does
})();
