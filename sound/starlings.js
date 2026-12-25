/* Starlings. The flock is one sound, thousands of wings, and it is as loud, as near and as far to the side as the flock is. The ones on the wires do the talking. */
(() => {
const S = window.sound, { sin, min, max, hypot, abs, floor } = Math, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
let bed = null, seated = null, moved = [], clock = 0, quiet = 0, talk = 0;
/* the same gust of wind that bends the wheat in the picture */
const gust = (x, y, t) => .5 + .27 * sin(x * 1.9 - t * 1.25 + sin(y * .7 + t * .13) * 1.7) + .16 * sin(x * 4.3 + y * 1.3 - t * 2.3) + .12 * sin(x * .7 - y * 2.1 - t * .55);
S.load('starlings', 1); S.room(1.6, .10, 2200);
S.tick = (dt) => {
  const B = window.starlings; if (!B) return; const [W, H, HY, unit] = B.look(), t = B.T, { hand } = B; clock += dt; const side = (x) => clamp((x / W * 2 - 1) * .85, -.9, .9);
  if (!bed && S.ctx) bed = { a: S.bed('star-wings', { at: 0, room: .2 }), b: S.bed('star-wings', { at: .5, room: .3 }), near: S.bed('star-near', { room: .1 }), talk: S.bed('star-talk', { room: .2 }), left: S.bed('star-wheat', { at: .1 }), right: S.bed('star-wheat', { at: .6 }), brush: S.bed('star-wheat', { at: .35, type: 'highpass', cut: 900 }) };
  /* the big flock and the two small ones: speed, how hard they turn, how near they are */
  const voice = (f, i) => { const p = f.P[14], v = hypot(f.vx, f.vy, f.vz) / unit, m = moved[i] ||= { v: [f.vx, f.vy, f.vz], a: 0, g: 0 }, a = hypot(f.vx - m.v[0], f.vy - m.v[1], f.vz - m.v[2]) / dt / unit; m.v = [f.vx, f.vy, f.vz]; m.a += (min(2300, a) - m.a) * min(1, dt * 6); const k = clamp(900 / max(300, 900 + p.z), .35, 1.7), x = W / 2 + (p.x - W / 2) * k; m.g = (.16 + .55 * Math.pow(clamp(v / 1150), 1.1) + .42 * Math.pow(m.a / 2300, 1.3)) * Math.pow(k, 1.5); return { g: m.g, x, k, v, turn: m.a / 2300 }; };
  const [f0, f1, f2] = B.flocks, A = voice(f0, 0), C = voice(f1, 1), D = voice(f2, 2);
  /* birds on the wires, one by one */
  const slots = B.slots, st = B.S.st; if (!seated || seated.length !== slots.length) seated = slots.map((s) => s.bird >= 0 && st[s.bird] === B.SIT); let on = 0, sum = 0; quiet -= dt;
  slots.forEach((s, i) => { const sit = s.bird >= 0 && st[s.bird] === B.SIT; if (sit) { on++; sum += s.x; } if (sit !== seated[i]) { seated[i] = sit; if (quiet < (sit ? 0 : .05)) { const near = clamp(s.size / 16, .35, 1.1); S.play(sit ? 'settle' : 'takeoff', { gain: (sit ? .20 : .30) * near, pan: side(s.x), rate: 1.05, vary: .10 }); quiet = sit ? .05 : .10; } } });
  if (!bed) return;
  bed.a.set(min(.95, A.g * 2.5), .92 + .16 * clamp(A.v / 1150) + .10 * A.turn, side(A.x), 900 + 7000 * clamp(A.k * .55 + A.turn * .5), .08); bed.b.set(min(.4, (C.g + D.g) * .45), 1.12, side((C.x * C.g + D.x * D.g) / (C.g + D.g)), 2600, .12);
  talk += ((on ? Math.pow(min(1, on / 26), .6) : 0) - talk) * min(1, dt * 2.5); bed.talk.set(.30 * talk + .020, 1, on ? side(sum / on) * .8 : side(A.x), 5200 + 5000 * talk, .3);
  const o = B.strays; let near = 0, at = 0; if (o.on) { const S_ = B.S; for (let i = o.from; i < o.to; i++) { const x = S_.x[i] / W, w = Math.exp(-(((x - .5) / .30) ** 2)) * S_.sz[i] / unit / 3; near += w; at += w * x; } at /= near || 1; } bed.near.set(min(.55, near * .040), 1.05, o.on ? (at * 2 - 1) * .95 : 0, 11000, .05);
  /* wind in the wheat, left and right, and your hand going through it */
  const g = (x) => clamp(gust(x * W / 520, 1, t)); const L = g(-.30), R = g(.30); bed.left.set(.10 + .42 * L * L, .95 + .06 * L, -.72, 2600 + 9500 * L, .12); bed.right.set(.10 + .42 * R * R, .97 + .06 * R, .72, 2600 + 9500 * R, .12);
  const low = clamp((hand.y - (HY - 60 * unit)) / (90 * unit)) * hand.push, p = f0.P[10], k = 900 / max(300, 900 + p.z), skim = clamp((HY + (p.y - HY) * k - (HY - 190 * unit)) / (140 * unit)) * clamp(A.v / 1150) * .35; bed.brush.set(min(.7, low * clamp(hand.speed / 900) * .75 + skim), 1.1, low > .1 ? side(hand.x) : side(A.x), undefined, .05);
};
})();
