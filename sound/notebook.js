/* The notebook. Nothing is on a timer of its own: every frame this looks at what the hands, the paper, the covers and the knife are doing, and plays what that would sound like. */
(() => {
const S = window.sound, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
/* The knife, move by move: when metal meets metal, read from the turning of the two handles.  [second, sound, how hard] */
const KNIFE = {
  draw:    [[.10, 'swing', .22], [.185, 'tick', .30], [.435, 'hit', .62], [.60, 'swing', .30], [.695, 'clack', .85], [.755, 'tick', .22]],
  inspect: [[.150, 'tick', .30], [.185, 'swing', .42], [.283, 'hit', .72], [.470, 'swing', .28], [.612, 'hit', .55], [.660, 'swing', .30], [.780, 'clack', .90], [.905, 'tick', .30], [1.500, 'tick', .20]],
  spin:    [[.170, 'swing', .16], [.440, 'tick', .24], [.485, 'swing', .22], [.565, 'hit', .42], [.633, 'swing', .30], [.755, 'hit', .55], [.815, 'swing', .34], [.925, 'clack', .85], [1.055, 'tick', .30], [1.585, 'tick', .20]],
  flick:   [[.150, 'tick', .30], [.185, 'swing', .42], [.283, 'hit', .75], [.480, 'swing', .28], [.660, 'clack', .85], [.760, 'tick', .24]],
  exit:    [[.170, 'swing', .16], [.300, 'swing', .16], [.440, 'tick', .22], [.572, 'hit', .42], [.640, 'swing', .36], [.728, 'clack', .95], [.790, 'tick', .22]],
};
let was = null; const acts = [{}, {}], fallen = new WeakMap();
const SOON = .10;                                                    // sounds are lined up this long before they happen, so they land exactly
const across = (from, to, t) => t >= from && t < to;                   // did it happen since the last frame?

S.load('notebook', 1); S.room(.42, .16, 3600);
S.tick = (dt) => {
  const N = window.notebook; if (!N) return; const { body, right, left, leaves, state, MOVES } = N;
  const now = { cov: body.covFree || 0, end: body.endFree || 0, c: body.cov || 0, e: body.end || 0, over: state.over ? state.over.t : -1, low: body.low };
  if (was) {
    /* covers landing: on the open side they fall on a hand, shut they fall on the whole book */
    const falls = (dir, at, v) => { const r = dir > 0 ? 1 - at : at; return (-v + Math.sqrt(v * v + 18 * r)) / 9; };
    if (!now.cov) was.covDone = false; else { const w = falls(now.cov, now.c, body.covV); now.covDone = was.covDone; if (!was.covDone && w < SOON) { now.covDone = true; now.cov > 0 ? S.play('coverland', { in: w, gain: .75, pan: -.30 }) : S.play('close', { in: w, gain: .95, pan: .20 }); } }
    if (!now.end) was.endDone = false; else { const w = falls(now.end, now.e, body.endV); now.endDone = was.endDone; if (!was.endDone && w < SOON) { now.endDone = true; now.end > 0 ? S.play('close', { in: w, gain: 1.0, pan: -.20 }) : S.play('coverland', { in: w, gain: .75, pan: .30 }); } }
    /* the finished book taken down, turned over, brought back */
    if (now.over >= 0) { if (was.over < 0) { S.play('glove', { gain: .30, pan: -.2 }); S.play('creak', { gain: .20 }); } if (across(was.over, now.over, .60)) S.play('coverlift', { gain: .30, rate: .92 }); if (across(was.over, now.over, 1.22)) { S.play('pat', { gain: .42, pan: .28 }); S.play('glove', { gain: .24, pan: .3 }); } }
  }
  was = now;
  for (const [i, h] of [right, left].entries()) {
    const a = h.act, m = acts[i], side = i ? -1 : 1, fresh = a && a !== m.a, t0 = fresh ? 0 : m.t || 0, t = a ? a.t : 0, on = (at) => a && t0 < at && t >= at, quick = state.wait.length ? 1.15 : 1;
    if (a && a.kind === 'turn') {
      if (on(.30)) S.play('glove', { gain: .13, pan: .45 * side, long: .22 });
      if (a.leaf && a.leaf !== m.leaf) { m.voice = S.play('page', { gain: .62, pan: .34 * side, rate: quick }); fallen.set(a.leaf, { side, at: 0, voice: m.voice, down: false }); }
      if (on(1.52)) S.play('pat', { gain: .13, pan: .5 * side, rate: 1.1 }); }
    if (a && (a.kind === 'open' || a.kind === 'reopen')) { if (on(.30)) { S.play('coverlift', { gain: .50, pan: .30 * side }); S.play('glove', { gain: .14, pan: .4 * side }); } if (on(1.46)) S.play('pat', { gain: .16, pan: .5 * side }); }
    if (a && (a.kind === 'shut' || a.kind === 'end') && (fresh || on(.02))) { if (!m.lifted) S.play('coverlift', { gain: .50, pan: .30 * side, rate: .95 }); m.lifted = true; } else if (!a || a.kind !== m.kind) m.lifted = false;
    if (a && a.kind === 'home' && on(.86)) { S.play('pat', { gain: .24, pan: .42 * side }); S.play('glove', { gain: .16, pan: .42 * side }); }
    if (a && a.kind === 'knife') {
      if (a.phase === 'leave') { if (on(.05)) S.play('glove', { gain: .22, pan: .4 }); if (on(.40)) S.play('flop', { gain: .34, pan: .30 }); }
      if (a.phase === 'play') { const k = a.names[a.i], s0 = m.phase === 'play' && m.i === a.i && t >= m.t ? m.t : -1; if (s0 < 0 && k === 'draw') S.play('creak', { gain: .16, pan: .1 });
        const rush = state.wait.length ? 1.5 : 1; for (const [at, what, hard] of KNIFE[k] || []) if (s0 + (s0 < 0 ? 0 : SOON * rush) < at && t + SOON * rush >= at) S.play(what, { in: Math.max(0, at - t) / rush, gain: hard * (what === 'swing' ? .55 : what === 'tick' ? .60 : .80), pan: .06 + .10 * Math.sin(at * 9), rate: what === 'swing' ? 1.05 + hard * .3 : 1 }); if ((k === 'inspect' || k === 'spin') && s0 < 1.62 && t >= 1.62) S.play('creak', { gain: .14, pan: .05 }); }
      if (a.phase === 'stow' && m.phase !== 'stow') { S.play('swing', { gain: .14, rate: .8 }); S.play('glove', { gain: .16 }); }
      if (a.phase === 'catch' && m.phase === 'catch' && m.t < .54 && t >= .54) { S.play('pat', { gain: .40, pan: .34 }); S.play('glove', { gain: .22, pan: .36 }); } }
    m.a = a; m.t = t; m.kind = a && a.kind; m.leaf = a && a.leaf; m.phase = a && a.phase; m.i = a && a.i; }
  /* a sheet coming down: the moment it touches the pages on the other side */
  for (const l of leaves) { const f = fallen.get(l); if (!f) continue; if (!l.live) { fallen.delete(l); continue; } if (l.goal && !f.down) { f.at += dt; const gap = l.gap ?? 9; if (gap < .25 && f.at > .05) { f.down = true; if (f.voice) f.voice.stop(.16); S.play('land', { in: .07, gain: .55, pan: -.32 * f.side, rate: state.wait.length ? 1.08 : 1 }); } } }
};
})();
