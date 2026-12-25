/* The eye. A face this close is almost silent: lids, breath, plastic on skin. The designs crackle like the bad tape they are made of. */
(() => {
const S = window.sound, NEARER = 1.45, say = (n, o) => S.play(n, { ...o, gain: o.gain * NEARER }); let bed = null, was = null, tape = 0, last = {}, falling = [];
S.load('eye', 1); S.room(.30, .10, 3000);
const crossed = (k, now, at) => { const w = was[k]; return now >= at && (w < at || w > now); };
const cut = (name, gain, long, o = {}) => S.play(name, { gain, long, fade: .02, pan: Math.random() * .5 - .25, room: .3, vary: .10, ...o });
S.tick = (dt, T) => {
  const E = window.eyes; if (!E) return; const { lid, acts, reset, designs } = E, d = designs.now;
  if (!bed && S.ctx) bed = { room: S.bed('eye-room'), tape: S.bed('eye-tape', { cut: 7000 }) };
  const now = { phase: lid.phase, push: acts.push, fog: acts.fog, scrunch: acts.scrunch, startle: acts.startle, flinch: acts.flinch, twitch: acts.twitch, cry: acts.cry, slipTo: acts.slipTo, reset: lid.phase === 'resetting' ? lid.t : 99, breath: Math.sin(T * 1.35), up: Math.cos(T * 1.35), d, neg: d && d.negative, cell: d && d.cell, tear: d ? d.tear : 0, guest: d && d.guest };
  if (was) {
    /* lids: the lashes meet a moment after they start to fall, and part again */
    if (now.phase === 'closing' && was.phase !== 'closing') say('blink', { in: .10 * lid.pace, gain: .20 });
    if (now.phase === 'opening' && was.phase !== 'opening') say('part', { gain: .13 });
    if (crossed('reset', now.reset, 2.72)) say('blink', { in: .12, gain: .15, rate: .82 }); if (crossed('reset', now.reset, 3.62)) say('part', { gain: .12 }); if (crossed('reset', now.reset, 4.12)) say('blink', { in: .09, gain: .17 }); if (crossed('reset', now.reset, 4.34)) say('part', { gain: .12 });
    if (crossed('flinch', now.flinch, .001)) say('blink', { in: .05, gain: .30, rate: 1.1 }); if (crossed('flinch', now.flinch, .30)) say('part', { gain: .14 });
    if (now.twitch < acts.twitchLong) { const f = acts.flutter(); if (f > .35 && !(last.f > .35)) say('part', { gain: .05 + .06 * f, pan: acts.twitchSide ? .4 : -.4, rate: 1.25, vary: .08 }); last.f = f; }
    /* breath. He breathes with the slow rise and fall of the picture */
    const calm = now.fog > 5 && now.reset > 6 && now.startle > 2 && !(now.cry < 9); if (calm && was.up <= 0 && now.up > 0) say('in', { gain: .060, rate: .92 }); if (calm && was.up > 0 && now.up <= 0) say('out', { gain: .055, rate: .86 });
    if (crossed('reset', now.reset, .35)) say('in', { gain: .13, rate: .80 }); if (crossed('reset', now.reset, 1.95)) say('out', { gain: .14, rate: .74 });
    for (const at of [.02, 2.32]) if (crossed('fog', now.fog, at)) say('haa', { gain: .34, rate: .86 });                     // onto the glasses, twice
    if (crossed('startle', now.startle, .001)) say('gasp', { gain: .16 });
    /* the glasses: a little slide with every blink, then the finger */
    const slid = now.slipTo - was.slipTo; if (slid > .002) say('slide', { gain: Math.min(.30, .05 + slid * 2.6), long: Math.min(.5, .14 + slid * 3), rate: .95 });
    if (crossed('push', now.push, .56)) say('touch', { in: .06, gain: .30 }); if (crossed('push', now.push, .86)) say('slide', { gain: .34, long: .52, rate: .90 }); if (crossed('push', now.push, 1.30)) say('seat', { in: .08, gain: .40 }); if (crossed('push', now.push, 1.74)) say('touch', { gain: .10, rate: 1.2 });
    for (const at of [.03, .66]) if (crossed('scrunch', now.scrunch, at)) { say('sniff', { in: .10, gain: .10, rate: 1.12 }); say('slide', { gain: .10, long: .18, rate: 1.1 }); }
    /* tears */
    if (crossed('cry', now.cry, 1.2)) say('in', { gain: .15, rate: 1.1 }); if (crossed('cry', now.cry, 3.1)) say('out', { gain: .13 }); for (const at of [7.18, 7.46]) if (crossed('cry', now.cry, at - .10)) say('sniff', { in: .10, gain: at < 7.3 ? .42 : .36 });
    for (const t of acts.tears) if (!t.heard && t.y - t.down < -1.5) { t.heard = true; falling.push(.42); }
    falling = falling.filter((t, i, a) => { t -= dt; a[i] = t; if (t <= 0) { say('drop', { gain: .10, vary: .08 }); return false; } return true; });
    /* the designs: one crackle for every single cut you see */
    if (d) {
      const fresh = d !== was.d, shut = now.phase === 'closing' || now.phase === 'shut';
      if (fresh) { last.came = true; } if (last.came && !shut) { last.came = false; cut('tear', .24, .26); }
      if (!fresh && !shut) {
        if (now.guest !== was.guest) cut(now.guest ? 'cut' : 'cut', .20, .13); else if (now.neg !== was.neg) cut('cut', .18, .085, { rate: now.neg ? 1.0 : 1.18 });
        if (now.cell !== was.cell) cut('pixel', now.cell ? .15 : .09, .12, { rate: 1 + (now.cell ? .2 - now.cell : .3) });
        if (now.tear > was.tear + .05) cut('tear', .10 + .16 * now.tear, .10 + .16 * now.tear); }
    } else if (was.d) cut('cut', .06, .06);
  }
  was = now; if (!bed) return; tape += (((d ? 1 : 0) * (1 - .55 * lid.shut)) - tape) * Math.min(1, dt * 9); bed.room.set(.10, 1, 0, undefined, .4); bed.tape.set(.030 * tape + .055 * tape * Math.min(1, now.tear), 1 + .10 * now.tear, 0, 3800 + 5000 * now.tear, .02);
};
})();
