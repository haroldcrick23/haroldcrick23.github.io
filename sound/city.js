/* The street. Everything you hear stands somewhere: it comes from where it is on the screen and gets quieter the further away you are.
   The music and the voices at the party come through the wall, and open up when you go close to that house. */
/* ---------- Change these. 0 is silent, 1 is normal ---------- */
const STREET  = 1.0;   // the town in the distance, birds, laundry
const TERRACE = 1.0;   // people talking and glasses outside the wine bar
const PARTY   = 1.0;   // the music and the guests
const TRAFFIC = 1.0;   // cars, scooters, bicycles
const PAINTERS = 1.0;  // rollers, buckets, ladders, ropes, the van and the lift
const STEPS   = 1.0;   // footsteps
const WIPING  = 1.0;   // rubbing the paint off
const PLACES  = 1.0;   // laundromat, jazz on the balcony, singer, arcade, fountain, ping-pong, boxing, photographer, train, mandolin, espresso machine
/* ------------------------------------------------------------ */
(() => {
const S = window.sound, { min, max, abs, hypot, exp, random } = Math, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + random() * (b - a), any = (a) => a[Math.floor(random() * a.length)], smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const FLAT = [31, 5.6, 0], TABLES = [[17, .8, 2.8], [19.1, .8, 3.2], [21.1, .8, 2.4]], LINES = [[15.7, 9, 1.2], [-6.5, 9, .8]], ROOFS = [[-20, 15, 0], [-8, 16, 0], [2, 15, 0], [12, 16, 0], [21, 14, 0], [30, 14, 0]];

/* where something is on the screen (-1 left, 1 right), how loud from there, and how far */
let eye = [4, 8, 34], M = null; const place = (p) => { const x = p[0], y = p[1], z = p[2], w = M[3] * x + M[7] * y + M[11] * z + M[15], sx = (M[0] * x + M[4] * y + M[8] * z + M[12]) / max(abs(w), 1.5), d = hypot(x - eye[0], y - eye[1], z - eye[2]), off = max(0, abs(sx) - 1); return [clamp(sx * .7, -.85, .85), 1.15 / (1 + (d / 11) ** 1.35) / (1 + off * .7) * (w < 0 ? .7 : 1), d]; };
const dull = (d) => clamp(19000 / (1 + d / 16), 3200, 19000);                                    // air takes the top off
const hit = (name, p, gain, o = {}) => { const [pan, near, d] = place(p); const g = gain * near * open; if (g < .004) return; S.play(name, { gain: g, pan, low: dull(d), ...o }); };

/* ---- moments the painters tell us about ---- */
const EAR = { ladder: .55, rattle: .40, clip: .40, throw: .55, ropeland: .50, dip: .55, pail: .50 }, TOWN = { pock: .32, punch: .27, flash: .34, train: 1.5, flap: .30 };
const ear = (n, p, g = 1) => { if (!S.on || !M) return; if (TOWN[n]) return hit(n === 'flap' ? 'wings' : n, p, TOWN[n] * g * PLACES, n === 'punch' ? { low: 1500 } : {}); hit(n, p, (EAR[n] || .4) * g * PAINTERS); };

/* ---- feet: a foot that was moving and now stands still has just landed ---- */
const FEET = new WeakMap(); let landed = 0;
const feet = (B, dt, how) => { if (!B || !B.on || !B.gp) return; let m = FEET.get(B); if (!m) FEET.set(B, m = [0, 1].map(() => ({ p: null, v: 0, up: 0, t: 0 }))); for (const s of [0, 1]) { const q = m[s], p = B.at(s ? 50 : 27); if (q.p) { const v = hypot(p[0] - q.p[0], p[1] - q.p[1], p[2] - q.p[2]) / max(dt, .004); if (v < 30) q.v = mix(q.v, v, .6); q.t += dt; if (q.v > 1.0) q.up = 1; else if (q.up && q.v < .42 && q.t > .2) { q.up = 0; q.t = 0; how(p, s); } } q.p = p; } };

/* ---- things that go on and on ---- */
let beds = null, open = 0, chirp = 2, clink = 3, flap = 5, cheer = 14, creak = 0, brick = 0, wiping = 0, wipeV = 0, wx = 0, wy = 0, mark = null, loaded = false, spots = null, more = {}, sang = 0, hiss = 6, ring = 12;
const wheels = new Map(), KIND = { car0: ['city-car', .50, 1.06], car1: ['city-car', .52, 1.0], car2: ['city-car', .55, .93], scoot: ['city-vespa', .34, 1], racer: ['city-bike', .15, 1] };
const motor = (c, name) => { let w = wheels.get(c); if (!w) { w = { B: S.bed(name, { room: .25 }), d: null, r: 1, k: rnd(.96, 1.04) }; wheels.set(c, w); } return w; };
const roll = (c, name, p, gain, rate, dt) => { const w = motor(c, name), [pan, near, d] = place(p), u = w.d === null ? 0 : clamp((d - w.d) / max(dt, .004), -14, 14); w.d = d; w.r = mix(w.r, 1 - u / 150, min(1, dt * 5)); w.seen = true; w.B.set(gain * near * open, rate * w.k * w.r, pan, dull(d), .05); };
addEventListener('pointermove', (e) => { if (mark) { const l = hypot(e.clientX - mark[0], e.clientY - mark[1]); wiping += l; } mark = [e.clientX, e.clientY]; }, { passive: true, capture: true });

S.load('city', 2); S.room(1.5, .20, 2600);
S.tick = (dt) => {
  const C = window.CITY; if (!C || !S.ctx) return; const e = C.cam.position; eye = [e.x, e.y, e.z]; C.ear = ear;
  { const P = C.cam.projectionMatrix.elements, V = C.cam.matrixWorldInverse.elements; M = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) M[c * 4 + r] = P[r] * V[c * 4] + P[4 + r] * V[c * 4 + 1] + P[8 + r] * V[c * 4 + 2] + P[12 + r] * V[c * 4 + 3]; }
  if (!beds) beds = { air: S.bed('city-air'), chat: S.bed('city-chat', { room: .3 }), music: S.bed('city-music', { room: .5, at: 0 }), crowd: S.bed('city-crowd', { room: .5 }), roll: S.bed('city-roll', { room: .3 }), rub: S.bed('city-rub', { room: .15 }), water: S.bed('city-water', { room: .3 }), van: S.bed('city-van', { room: .3 }), lift: S.bed('city-lift', { room: .3 }) };
  const g = C.grown, wide = C.far(C.now.z); open = smooth(6, 13, g);                                    // people and cars are only heard once they are there

  /* the street puts itself together: brick after brick */
  if (g > .8 && g < 13) { brick -= dt; if (brick < 0) { const busy = smooth(.8, 3, g) * (1 - smooth(8.5, 13, g)); brick = rnd(.05, .30) / max(.12, busy); const q = C.RING.at(C.now.s + rnd(-.6, .6) * wide, 1), [pan, , d] = place([q[0], rnd(.5, 3 + g), q[1]]); S.play('brick', { gain: rnd(.05, .17) * STREET * (.35 + busy), pan, low: rnd(2600, 7500), rate: rnd(.82, 1.12) }); } }
  beds.air.set(.30 * STREET * smooth(.4, 9, g), 1, 0, 9000, .3);
  if (g < 3) return;

  /* the wine bar */
  { const [pan, near, d] = place(TABLES[1]); beds.chat.set(.50 * TERRACE * near * open, 1, pan, dull(d), .1); clink -= dt; if (clink < 0) { clink = rnd(2.5, 9); hit('clink', any(TABLES), rnd(.10, .24) * TERRACE); } }
  /* the party: behind the wall it is mostly bass */
  { const [pan, near, d] = place(FLAT), k = smooth(36, 9, d); beds.music.set(1.05 * PARTY * near * open, 1, pan, 420 * Math.pow(9, k), .12); beds.crowd.set(.34 * PARTY * near * open * (.4 + .6 * k), 1, pan, 700 + 3600 * k, .12); cheer -= dt; if (cheer < 0) { cheer = rnd(22, 55); hit('cheer', FLAT, .34 * PARTY, { low: 900 + 3400 * k }); } }
  /* birds, laundry */
  chirp -= dt; if (chirp < 0) { const p = any(ROOFS), n = Math.floor(rnd(1, 5)); chirp = rnd(2.5, 9); let t = 0; for (let i = 0; i < n; i++) { hit('chirp', p, rnd(.10, .22) * STREET, { in: t, low: 12000 }); t += rnd(.22, .6); } }
  flap -= dt; if (flap < 0) { flap = rnd(6, 16); hit('flap', any(LINES), rnd(.12, .28) * STREET); }
  { const w = C.pour, on = w && C.clock - w.t < .15 && C.clock >= w.t, [pan, near, d] = on ? place(w.p) : [undefined, 0, 0]; beds.water.set(on ? .42 * STREET * near * open : 0, 1, pan, on ? dull(d) : undefined, .12); }

  /* the other half of the circle: every place has its own sound, loudest when you stand in front of it */
  if (!spots) { const m = (n) => { const q = C.H.marks.find((o) => o.n === n); return q ? (q.m.length > 3 ? [q.m[12], q.m[13], q.m[14]] : q.m) : null; }; spots = { dryer: m('who:folder'), jazz: m('who:trumpet'), games: m('who:player0'), fount: m('fountain'), mando: m('who:mandolin'), opera: m('who:opera'), bar: m('who:barista'), yard: m('pingpong') }; for (const n of ['dryer', 'jazz', 'games', 'fount', 'mando']) if (spots[n]) more[n] = S.bed('city-' + n, { room: .3 }); }
  const by = (n, gain, low, r = 24) => { const p = spots[n]; if (!p || !more[n]) return; const [pan, near, d] = place(p); more[n].set(gain * PLACES * open * near * (1 / (1 + (max(0, d - 6) / r) ** 2)), 1, pan, min(low, dull(d)), .12); };
  { const horn = C.horn_ = mix(C.horn_ || 0, (C.stars?.trumpet?.horn) || 0, min(1, dt * 1.4)); by('dryer', .48, 2400); by('jazz', .18 + .42 * horn, 9000, 28); by('games', .44, 5200); by('fount', .56, 9000, 26); by('mando', .52, 11000, 26); }
  { const s = C.stars?.opera?.sing || 0; if (s > .3 && !sang && spots.opera) { sang = 1; const [, , d] = place(spots.opera); hit('sing', spots.opera, .40 * PLACES / (1 + (max(0, d - 6) / 24) ** 2)); } else if (s < .05) sang = 0; }
  hiss -= dt; if (hiss < 0) { hiss = rnd(9, 22); if (spots.bar) { const [, , d] = place(spots.bar); hit('steam', spots.bar, .26 * PLACES / (1 + (max(0, d - 6) / 11) ** 2), { low: 5200 }); } }
  ring -= dt; if (ring < 0) { ring = rnd(14, 40); const b = (C.cars || []).filter((c) => c.n === 'racer' && c.at && c.v > 3); if (b.length) { const c = any(b); hit('bell', [c.at[0], 1, c.at[1]], .20 * TRAFFIC); } }

  /* the road */
  for (const w of wheels.values()) w.seen = false;
  for (const c of C.cars || []) { const k = KIND[c.n]; if (!k || !c.at) continue; const v = clamp(c.v / 8.5, 0, 1.3), bike = c.n === 'racer'; roll(c, k[0], [c.at[0], .5, c.at[1]], k[1] * TRAFFIC * (bike ? smooth(.1, .8, v) : .35 + .65 * v), k[2] * (bike ? .75 + .3 * v : .70 + .32 * v), dt); }

  /* the painters */
  let R = null, van = null, up = null;
  for (const c of C.crews || []) {
    const P0 = c.men && c.men[0]; if (!P0) continue; const rope = c.kind === 'rappel', V = c.van;
    if (V && V.p) { const p = [V.x, .8, V.z]; if (c.on_ !== undefined && c.on_ !== V.on) V.on ? hit('start', p, .50 * PAINTERS) : hit('off', p, .45 * PAINTERS); if (c.hid_ !== undefined && c.hid_ !== P0.hide) { P0.hide ? hit('door', p, .55 * PAINTERS, { in: .05 }) : (hit('latch', p, .45 * PAINTERS), hit('door', p, .55 * PAINTERS, { in: 1.25 })); } c.on_ = V.on; c.hid_ = P0.hide;
      if (V.on) { const [pan, near, d] = place(p); if (!van || near > van[1]) van = [pan, near, d, clamp(V.v / 7)]; } }
    if (c.bike && c.bike.v > .15) roll(c.bike, 'city-bike', [c.bike.x, .4, c.bike.z], .16 * TRAFFIC * smooth(.1, 1.5, c.bike.v), .8 + .05 * c.bike.v, dt);
    if (c.arm && c.arm.c && c.arm.c.p) { const q = c.arm.c.p, o = c.arm_; if (o && V && !V.moving) { const s = hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) / max(dt, .004); c.go_ = mix(c.go_ || 0, clamp(s / .9), min(1, dt * 6)); if (c.go_ > .02) { const [pan, near, d] = place(q); if (!up || near * c.go_ > up[1] * up[3]) up = [pan, near, d, c.go_]; } } c.arm_ = [q[0], q[1], q[2]]; }
    for (const P of c.men) {
      const h = P.head && P.head.p; if (h && P.ro_) { const s = hypot(h[0] - P.ro_[0], h[1] - P.ro_[1], h[2] - P.ro_[2]) / max(dt, .004); P.rs_ = mix(P.rs_ || 0, P.r && hypot(h[0] - P.r[0], h[1] - P.r[1], h[2] - P.r[2]) < .22 && !P.hide && s < 6 ? clamp(s / 1.4, 0, 1.2) : 0, min(1, dt * 12)); if (P.rs_ > .02) { const [pan, near, d] = place(h); if (!R || near * P.rs_ > R[1] * R[3]) R = [pan, near, d, P.rs_]; } } P.ro_ = h && [h[0], h[1], h[2]];
      if (P.hide || c.bike && c.bike.v > .1 || c.kind === 'lift' && P.y > .6 && c.go_ > .02) continue;
      const climbing = c.kind === 'ladder' && P.y > .25; feet(P.B, dt, (p) => climbing ? hit('rung', p, .34 * PAINTERS) : hit('step', p, (rope && P.y > .4 ? .55 : .34) * STEPS, { rate: rnd(.93, 1.05) }));
    }
    if (rope && P0.y > .5 && !P0.hide) { const vy = abs(P0.y - (c.y_ ?? P0.y)) / max(dt, .004); creak -= dt * (vy > .15 ? 1 : .25); if (creak < 0) { creak = rnd(.9, 2.4); hit('creak', [P0.x, P0.y + 2, P0.z], .34 * PAINTERS); } } c.y_ = P0.y;
  }
  const lay = (b, q, gain, rate, slow = .05) => q ? b.set(gain * q[1] * open, rate, q[0], dull(q[2]), slow) : b.set(0, undefined, undefined, undefined, .12);
  lay(beds.roll, R, R ? .85 * PAINTERS * R[3] : 0, R ? .9 + .15 * R[3] : 1); lay(beds.van, van, van ? .42 * TRAFFIC * (.65 + .35 * van[3]) : 0, van ? .92 + .55 * van[3] : 1, .12); lay(beds.lift, up, up ? .50 * PAINTERS * up[3] : 0, up ? .85 + .2 * up[3] : 1, .1);
  for (const [c, w] of wheels) if (!w.seen) { w.d = null; w.B.set(0, undefined, undefined, undefined, .2); if (c.f && !c.n) wheels.delete(c); }

  /* everybody else who walks */
  for (const W of C.feet || []) if (W.B && W.path && !W.done) feet(W.B, dt, (p) => hit('step', p, .30 * STEPS, { rate: rnd(.94, 1.07) }));

  /* rubbing */
  { const px = wiping; wiping = 0; wipeV = mix(wipeV, C.mode === 'wipe' && !C.shut ? clamp(px / max(dt, .004) / 900, 0, 1) : 0, min(1, dt * 14)); beds.rub.set(.55 * WIPING * wipeV, .85 + .35 * wipeV, mark ? clamp((mark[0] / innerWidth - .5) * 1.3, -.7, .7) : 0, 9000, .03); }
};
})();
