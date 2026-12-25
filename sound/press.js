/* The screen press. One shirt is one turn of a wheel, from 0 to 1, and every sound has its place on it.
   Scrolling turns the wheel, so the sounds come quicker, slower or not at all, exactly like the picture. */
/* ---------- Change these ---------- */
const PLASTIC_LOUDNESS = 0.22;   // how loud the packages are: opening, ripping, throwing the plastic away. 0 is silent, 1 is very loud
const SHIRT_LOUDNESS   = 0.17;   // how loud the t-shirts are: shaking, putting on, taking off, throwing
/* ---------------------------------- */
(() => {
const S = window.sound, SEC = 13, { floor, min, max, abs, sin, cos, PI, hypot } = Math, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, soft = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); }, mod = (a, n) => ((a % n) + n) % n;
/* where things stand in the room */
const at = (k, r, y = 1) => [sin(k * PI / 5) * r, y, cos(k * PI / 5) * r], HEADS = [2, 3, 5, 6, 8, 9], MIDDLE = [0, 1, 0], BOARD = at(1, 1.86), DESK = [-2.45, 1, 1.95], MAN = [-2.59, 1.55, 1.6], BOX = [2.7, .3, 2.5], BAG = [2.19, 1.1, 2.3], PILE = [-1.6, .3, 3.4], SHOW = [0, 1.2, 3.6];
const OFF = .80, THROW = 1.54, BAG0 = .470, LOAD = BAG0 + 3.80 / SEC, WHIP = [1.50, 1.56, 1.46, 1.50], LAND = [2.24, 2.36, 2.18, 2.24];
/* how fast the cloth and the plastic move, ten and fifteen times a second, measured on the page itself */
const SPEED = {"off":[0.0,0.02,0.07,0.21,0.47,0.93,1.26,1.27,0.78,0.83,0.99,1.33,1.44,1.41,1.38,1.13,0.73,0.35,0.38,0.66,0.92,1.12,1.35,1.57,1.79,1.94,1.99,1.91,1.73,1.42,1.05,0.8,0.77,0.77,0.58,0.27,0.1,0.18,0.2,0.17,0.16,0.12,0.07,0.04,0.02,0.01,0.0,0.0,0.0],"throw":[[0.0,0.02,0.11,0.45,0.74,0.85,0.92,0.91,0.69,0.35,0.56,1.4,2.03,2.07,1.86,3.61,2.64,1.86,1.6,1.86,2.37,2.94,3.45,2.03,0.15,0.04,0.02,0.01,0.01,0.0,0.0,0.0,0.0],[0.0,0.02,0.1,0.37,0.59,0.7,0.78,0.76,0.58,0.31,0.39,0.99,1.57,1.8,1.79,2.48,3.86,2.79,2.07,1.84,2.06,2.53,3.06,3.48,2.6,1.17,0.59,0.3,0.11,0.04,0.01,0.01,0.0],[0.0,0.02,0.12,0.59,1.0,0.98,0.89,0.92,0.73,0.28,0.74,1.68,2.19,1.96,2.37,3.35,2.48,2.04,2.07,2.42,2.91,3.4,2.63,0.82,0.15,0.05,0.03,0.02,0.02,0.01,0.0,0.0,0.0],[0.0,0.03,0.11,0.37,0.61,0.78,0.88,0.84,0.63,0.35,0.41,1.19,1.9,2.09,2.02,3.36,2.43,1.72,1.57,1.91,2.45,3.02,3.42,1.81,0.42,0.11,0.05,0.04,0.03,0.02,0.01,0.0,0.0]],"load":[0.21,0.51,0.53,0.84,0.64,0.56,0.55,0.54,1.28,0.73,1.48,1.06,0.35,1.08,1.52,2.43,2.84,2.68,2.56,2.46,2.41,1.87,0.92,0.58,0.82,1.14,1.3,1.08,0.67,0.32,0.21,0.64,1.07,1.1,1.0,0.7,0.92,0.98,0.67,0.56,0.3,0.09,0.09,0.04,0.06,0.09,0.03,0.02,0.03,0.08,0.03,0.02,0.01,0.01,0.0,0.0,0.0,0.0],"bag":[0.002,0.011,0.016,0.009,0.005,0.008,0.029,0.02,0.016,0.017,0.015,0.013,0.015,0.016,0.024,0.022,0.022,0.014,0.012,0.024,0.028,0.033,0.033,0.032,0.042,0.043,0.039,0.025,0.032,0.019,0.027,0.025,0.026,0.05,0.08,0.068,0.042,0.037,0.032,0.04,0.047,0.051,0.054,0.046,0.038,0.044,0.045,0.039,0.049,0.063,0.06,0.049,0.033,0.023,0.018,0.016,0.016,0.017,0.02,0.031,0.078,0.089,0.08,0.058,0.058,0.074,0.063,0.021,0.014,0.012,0.008,0.006,0.006,0.005,0.003,0.001]}, read = (a, t, rate) => { const x = t * rate; if (x < 0 || x >= a.length - 1) return 0; const i = floor(x); return a[i] + (a[i + 1] - a[i]) * (x - i); };

/* [when, sound, where, how loud, also when the wheel turns back, only for this shirt] */
const CUES = [];
const PACK = ['grab', 'pinch', 'rip', 'toss', 'plasticland'], COTTON = ['shake', 'whip', 'pat', 'tug', 'slideon', 'slideoff', 'clothland'], part = (n) => PACK.includes(n) ? PLASTIC_LOUDNESS : COTTON.includes(n) ? SHIRT_LOUDNESS : 1;
const cue = (when, name, where, gain = 1, o = {}) => CUES.push({ p: mod(when, 1), name, where, gain, ...o });
/* the machine */
cue(.000, 'button', DESK, .55, { back: 1 }); cue(.425, 'button', DESK, .55, { back: 1 });
cue(.004, 'airup', MIDDLE, .75, { back: 1 }); cue(.058, 'clunk', MIDDLE, .60, { back: 1 });
cue(.386, 'airdown', MIDDLE, .70, { back: 1 }); cue(.436, 'clunk', MIDDLE, .55, { back: 1 });
for (const [i, h] of HEADS.entries()) { cue(.080 + i * .0011, 'valve', at(h, 1.7), .34, { back: 1 }); cue(.354 + i * .0011, 'stop', at(h, 1.7), .34, { back: 1 }); }
cue(.052, 'relay', at(4, 1.7), .40, { back: 1 }); cue(.056, 'relay', at(7, 1.7), .40, { back: 1 }); cue(.400, 'relay', at(4, 1.7), .32, { back: 1 });
cue(.757, 'lock', MIDDLE, .80, { back: 1 });
/* the one who runs it, more or less */
for (const [a, b, n] of [[.055, .135, 4], [.480, .620, 7], [.870, .948, 3]]) for (let i = 0; i < n; i++) cue(a + (b - a) * (i + .24) / n, 'key', DESK, .34, { back: 1 });
cue(.108, 'drag', MAN, .55); cue(.606, 'drag', MAN, .55); cue(.160, 'exhale', MAN, .50); cue(.656, 'exhale', MAN, .50);
cue(.203, 'mugup', DESK, .42); cue(.246, 'sip', MAN, .55); cue(.317, 'mugdown', DESK, .60); cue(.316, 'ash', DESK, .22); cue(.776, 'ash', DESK, .22);
/* the one with the packages */
for (const t of [.037, .0705, .1705, .1936, .2308, .2667, .3026, .3372, .4372, .4705, .8667, .9026, .9385, .9718]) cue(t, 'step', [1.9, 0, 2.1], .42, { back: 1 });
cue(.366, 'grab', BOX, .55); cue(BAG0 + .30 / SEC, 'pinch', BAG, .40); cue(BAG0 + .62 / SEC, 'pinch', BAG, .40);
cue(BAG0 + 2.165 / SEC, 'rip', BAG, .95); cue(BAG0 + 3.36 / SEC, 'toss', BAG, .55); cue(BAG0 + 4.20 / SEC, 'plasticland', [2.4, 0, 2.9], .45);
cue(LOAD + .80 / SEC, 'shake', BAG, .55); cue(LOAD + 1.02 / SEC, 'shake', BAG, .65); cue(LOAD + 1.62 / SEC, 'whip', BAG, .25);
cue(LOAD + 2.30 / SEC, 'slideon', BOARD, .80);
cue(1.1120, 'pat', BOARD, .50); cue(1.1210, 'pat', BOARD, .36); cue(1.1385, 'tug', BOARD, .36);
/* the one who takes them off */
for (const t of [.036, .081, .124, .168, .633, .669, .705, .741, .777, .86, .904, .947, .991]) cue(t, 'step', [0, 0, 3.3], .38, { back: 1 });
cue(OFF + .28 / SEC, 'slideoff', at(0, 1.9), .80); for (let k = 0; k < 4; k++) { cue(THROW + WHIP[k] / SEC, 'whip', SHOW, .85, { of: k }); cue(THROW + LAND[k] / SEC, 'clothland', PILE, .80, { of: k }); }
CUES.sort((a, b) => a.p - b.p);

let fired = null, was = null, ran = null, vol = 1, bed = null; const last = {};
/* where something is on the screen, and how near */
const place = (w) => { const m = press.vp, e = press.eye; if (!m) return [0, 1]; const x = m[0] * w[0] + m[4] * w[1] + m[8] * w[2] + m[12], q = m[3] * w[0] + m[7] * w[1] + m[11] * w[2] + m[15]; return [clamp(x / max(q, .5) * .75, -.85, .85), clamp(6.6 / max(1.6, hypot(e[0] - w[0], e[1] - w[1], e[2] - w[2])), .5, 1.8)]; };
const play = (c, P, wait, v, turn) => { if (c.of !== undefined && mod(turn - (c.p < .785 ? 10 : 9), 4) !== c.of) return; const t = window.SOUNDLOG ? SOUNDLOG.now : S.ctx ? S.ctx.currentTime : 0; if (v > 2.5 && (c.name === 'drag' || c.name === 'exhale' || c.name === 'sip')) return; if (t + wait - (last[c.name] ?? -9) < (v > 2.5 ? .11 : .012)) return; last[c.name] = t + wait; const [pan, near] = place(c.where), fast = v > 1.6; S.play(c.name, { in: wait, pan, gain: c.gain * part(c.name) * near * (fast ? max(.35, 1.25 - v * .10) : 1), rate: fast ? min(1.35, 1 + (v - 1.6) * .05) : 1, long: fast ? max(.10, 2.2 / v) : undefined }); };
const AHEAD = .11;

S.load('press', 2); S.room(1.1, .34, 2600);
S.tick = (dt) => {
  const P = press.P, vel = press.vel, v = abs(vel) * SEC, clock = press.clock;                      // v: 1 is the speed it runs at by itself
  if (!bed && S.ctx) { bed = { hum: S.bed('press-hum', { room: .15 }), turn: S.bed('press-turn', { room: .5 }), pull: S.bed('press-pull', { room: .4 }), lamp: S.bed('press-lamp', { room: .2 }), plastic: S.bed('press-plastic', { room: .4 }), cloth: S.bed('press-cloth', { room: .4 }), cloth2: S.bed('press-cloth', { room: .4 }) }; }
  if (fired === null || abs(P - (was ?? P)) > .6) { fired = was = P; }
  if (vel >= -.0005) { const to = P + max(0, vel) * AHEAD; if (P < fired - vel * AHEAD - .03) fired = P; if (to > fired) { for (let k = floor(fired) - 1; k <= floor(to); k++) for (const c of CUES) { const q = k + c.p; if (q > fired && q <= to) play(c, P, vel > .001 ? clamp((q - P) / vel, 0, AHEAD) : 0, v, k); } fired = to; } }
  else { if (fired > P) { const from = min(fired, was); for (let k = floor(P) - 1; k <= floor(from); k++) for (const c of CUES) if (c.back) { const q = k + c.p; if (q < from && q >= P) play(c, P, 0, v, k); } } fired = P; }
  was = P;
  if (ran !== null && press.running !== ran) { const [pan, near] = place(DESK); S.play('button', { gain: .8 * near, pan }); } ran = press.running;
  /* fingers drumming on the desk: each one lands when it comes down */
  const f = P - floor(P), drumming = f > .372 && f < .392 || f > .668 && f < .848; if (drumming && v < 2) for (let i = 0; i < 4; i++) { const ph = (t) => floor((t * 4.5 - (3 - i) * .55 - PI) / (2 * PI)); if (ph(clock) > ph(clock - dt)) { const [pan, near] = place(DESK); S.play('drum', { gain: (.20 + .05 * i) * near, pan, rate: 1.06 - i * .03, vary: .05 }); } }
  if (!bed) return;
  /* what never stops for a moment: motors, ink, lamps, cloth, plastic. As loud as they are fast */
  const go = press.running || v > .15 ? 1 : 0; vol += (go - vol) * min(1, dt * 1.6); const [mp, mn] = place(MIDDLE); bed.hum.set((.10 + .16 * vol) * mn, .90 + .10 * vol, mp * .5, 900 + 6000 * vol, .15);
  const e = .004, turning = abs(soft(.44, .76, f + e) - soft(.44, .76, f - e)) / (2 * e) * v / 5.9, stroke = (x) => soft(.085, .355, x) * .35 + clamp((x - .085) / .27) * .65, pulling = f < .40 ? abs(stroke(f + e) - stroke(f - e)) / (2 * e) * v / 4.3 : 0;
  bed.turn.set(.62 * mn * min(1.25, Math.pow(turning, .7)), clamp(.78 + .30 * turning, .7, 1.7), mp * .6, 1400 + 5200 * min(1.4, turning), .05);
  const near = place(at(9, 1.7)); bed.pull.set(.52 * mn * min(1.2, Math.pow(pulling, .8)), clamp(.86 + .16 * pulling, .8, 1.6), (mp + near[0] * .3) * .6, 2200 + 4200 * min(1.5, pulling), .04);
  bed.lamp.set(.17 * mn * (ss(.05, .11, f) - ss(.34, .46, f)), 1, place(at(4, 1.7))[0] * .7, 9000, .10);
  const slow = v < .02 ? 0 : min(1.15, Math.pow(v, .8)), g = f >= .30 ? f : f + 1, T = (g - BAG0) * SEC, walk = g > .372 && g < BAG0 ? .016 + .014 * abs(sin((g - .4085) * 48)) : 0, crumple = max(walk, g >= BAG0 ? read(SPEED.bag, T, 15) : 0), [bp, bn] = place(BAG); bed.plastic.set(min(1.1, crumple * 15) * slow * bn * .85 * PLASTIC_LOUDNESS, clamp(.96 + crumple * .8, .95, 1.05), bp, 3000 + crumple * 90000, .03);
  const age = f < .785 ? f + 1 : f, A = floor(P) - (f < .785 ? 10 : 9), mine = age < THROW ? read(SPEED.off, (age - OFF) * SEC, 10) : read(SPEED.throw[mod(A, 4)], (age - THROW) * SEC, 10) * .8, his = read(SPEED.load, (g - LOAD) * SEC, 10), [cp, cn] = place(SHOW); bed.cloth.set(min(1, mine * .30) * slow * cn * SHIRT_LOUDNESS, .97 + mine * .02, cp, 2600 + mine * 1800, .09); bed.cloth2.set(min(1, his * .30) * slow * bn * SHIRT_LOUDNESS, .97 + his * .02, bp, 2600 + his * 1800, .09);
};
S.cues = CUES;
})();
