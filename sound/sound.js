/* ============================================================
   SOUND
   Shared by the eye, notebook, starlings, screen press, cityscape and meadow pages.
   Every sound is a real recording. The moments they play are in
   notebook.js, press.js, eye.js, starlings.js and city.js next to this file.

   VOLUME below turns everything up or down. The Mute button is in
   each page's own html, right under Back.
   ============================================================ */
const VOLUME = 0.9;

window.sound = (() => {
  const here = document.currentScript.src, AC = window.AudioContext || window.webkitAudioContext, button = document.querySelector('.mute');
  let muted = false; try { muted = localStorage.getItem('muted') === 'yes'; } catch (e) { }
  const S = { ctx: null, on: false, get muted() { return muted; }, clips: {}, beds: {}, tick() { }, played: 0 };
  const label = () => { if (button) button.textContent = muted ? 'Unmute' : 'Mute'; };
  label(); if (!AC || !button) { if (button) button.hidden = true; S.play = S.near = () => { }; S.bed = () => ({ set() { } }); S.load = () => { }; return S; }

  const ctx = S.ctx = new AC({ latencyHint: 'interactive' }), master = ctx.createGain(), limit = ctx.createDynamicsCompressor(), dry = ctx.createGain(), send = ctx.createGain();
  master.gain.value = 0; limit.threshold.value = -7; limit.knee.value = 5; limit.ratio.value = 12; limit.attack.value = .002; limit.release.value = .12; dry.connect(master); master.connect(limit); limit.connect(ctx.destination); S.out = limit;

  /* A browser stays silent until the visitor has clicked, tapped or pressed a key once. Then this wakes everything up */
  const wake = () => { if (muted || document.hidden) return; if (ctx.state !== 'running') ctx.resume(); };
  const level = () => { const t = ctx.currentTime, to = muted || document.hidden || ctx.state !== 'running' ? 0 : VOLUME; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(to, t, to ? .12 : .02); S.on = to > 0; };
  ctx.addEventListener('statechange', level); for (const k of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { level(); if (document.hidden) setTimeout(() => document.hidden && ctx.suspend(), 120); else wake(); });
  addEventListener('pageshow', wake); wake();                          // comes on by itself when you got here by clicking on this site

  button.addEventListener('click', (e) => { if (e.detail) button.blur(); muted = !muted; try { localStorage.setItem('muted', muted ? 'yes' : 'no'); } catch (e) { } label(); level(); if (muted) setTimeout(() => muted && ctx.suspend(), 120); else wake(); });
  for (const k of ['pointerdown', 'pointerup', 'keydown', 'touchstart', 'touchmove']) button.addEventListener(k, (e) => { e.stopPropagation(); if (k === 'keydown') wake(); });

  /* The room everything happens in: how long it rings, how much of it you hear */
  S.room = (seconds, much, dull = 3200) => { const n = Math.floor(ctx.sampleRate * seconds), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, k = 1 - Math.exp(-2 * Math.PI * dull * (1 - .75 * t) / ctx.sampleRate); y += ((Math.random() * 2 - 1) - y) * k; d[i] = y * Math.pow(1 - t, 3.2) * (i < ctx.sampleRate * .004 ? 0 : 1); } } const v = ctx.createConvolver(); v.buffer = b; const w = ctx.createGain(); w.gain.value = much; send.connect(v); v.connect(w); w.connect(master); };

  /* One file holds every short sound of a page, one after the other. It starts with a tick, so the places are right in every browser */
  const get = async (name) => { const r = await fetch(new URL(name, here)); if (!r.ok) throw new Error(name); return r; }, decode = (a) => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no));
  const begin = (b) => { const d = b.getChannelData(0), n = Math.min(d.length, Math.floor(b.sampleRate * .35)); let at = 0, most = 0; for (let i = 0; i < n; i++) { const v = Math.abs(d[i]); if (v > most) { most = v; at = i; } } return at / b.sampleRate; };
  S.load = async (page, v) => { try { const map = await (await get(page + '.json?v=' + v)).json(); const jobs = [];
      if (map.hits) jobs.push(get(page + '.mp3?v=' + v).then((r) => r.arrayBuffer()).then(decode).then((b) => { const z = begin(b) - map.tick; for (const k in map.hits) S.clips[k] = { b, list: map.hits[k].map(([at, long, mark]) => [at + z, long, mark || 0]), last: -1 }; }));
      for (const k in map.beds || {}) jobs.push(get(k + '.mp3?v=' + v).then((r) => r.arrayBuffer()).then(decode).then((b) => { const z = begin(b) - map.tick; S.beds[k] = { b, from: map.beds[k][0] + z, to: map.beds[k][1] + z }; for (const w of waiting) if (w.name === k) w.start(); }));
      await Promise.all(jobs); S.ready = true; } catch (e) { console.warn('sound', e); } };

  /* Plays one of the recordings called `name`, never the same one twice in a row. mark: the moment inside the recording that has to land on `at` */
  S.play = (name, o = {}) => { if (window.SOUNDLOG) window.SOUNDLOG.push([name, { ...o }]); const c = S.clips[name]; if (!c || !S.on) return null; const n = c.list.length; let i = o.pick !== undefined ? o.pick % n : Math.floor(Math.random() * n); if (o.pick === undefined && n > 1 && i === c.last) i = (i + 1) % n; c.last = i; const [at, long, mark] = c.list[i], vary = o.vary ?? .03, rate = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * vary), now = ctx.currentTime, late = (o.in || 0) - mark / rate, when = now + Math.max(0, late), skip = late < 0 ? -late * rate : 0, len = Math.min(o.long || 99, long - skip); if (len <= .01) return null;
    const s = ctx.createBufferSource(), g = ctx.createGain(), v = (o.gain ?? 1) * (1 + (Math.random() * 2 - 1) * .10); s.buffer = c.b; s.playbackRate.value = rate; let end = g; if (o.low || o.high) { const f = ctx.createBiquadFilter(); f.type = o.low ? 'lowpass' : 'highpass'; f.frequency.value = o.low || o.high; f.Q.value = .5; g.connect(f); end = f; } if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan || 0)); end.connect(p); end = p; }
    end.connect(dry); if (o.room !== 0) { const r = ctx.createGain(); r.gain.value = o.room ?? 1; end.connect(r); r.connect(send); } const secs = len / rate; g.gain.setValueAtTime(skip > .002 ? 0 : v, when); if (skip > .002) g.gain.linearRampToValueAtTime(v, when + .006); if (o.long && o.long < long - skip) { g.gain.setValueAtTime(v, when + Math.max(.006, secs - (o.fade || .08))); g.gain.linearRampToValueAtTime(0, when + secs); } s.connect(g); s.start(when, at + skip, len); S.played++; s.onended = () => { s.disconnect(); g.disconnect(); end.disconnect(); };
    return { stop(over = .05) { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, over / 3); try { s.stop(t + over * 2); } catch (e) { } }, set(gain, r) { g.gain.setTargetAtTime(gain, ctx.currentTime, .02); if (r) s.playbackRate.setTargetAtTime(r, ctx.currentTime, .03); } }; };

  /* A recording that goes round and round: wind, a motor, a flock. set(how loud, how fast, where, how dull) */
  const waiting = []; S.bed = (name, o = {}) => { const g = ctx.createGain(), f = ctx.createBiquadFilter(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; g.gain.value = 0; f.type = o.type || 'lowpass'; f.frequency.value = o.cut || (f.type === 'lowpass' ? 20000 : 10); f.Q.value = .4; g.connect(f); if (p) f.connect(p); (p || f).connect(dry); if (o.room) { const r = ctx.createGain(); r.gain.value = o.room; (p || f).connect(r); r.connect(send); } let s = null, was = [-1, -1, -9, -1], rate = o.rate || 1;
    const B = { name, start() { const b = S.beds[name]; if (!b || s) return; s = ctx.createBufferSource(); s.buffer = b.b; s.loop = true; s.loopStart = b.from; s.loopEnd = b.to; s.playbackRate.value = rate; s.connect(g); s.start(0, b.from + (o.at ?? Math.random()) * (b.to - b.from)); }, now: 0, set(gain, r, pan, cut, slow = .06) { B.now = gain; if (window.SOUNDLOG) window.SOUNDLOG.push([name, { bed: 1, gain, rate: r, pan, cut }]); const t = ctx.currentTime, to = (q, v, i, eps) => { if (Math.abs(v - was[i]) > eps) { was[i] = v; q.setTargetAtTime(v, t, slow); } }; to(g.gain, gain, 0, .0015); if (r !== undefined) { rate = r; if (s) to(s.playbackRate, r, 1, .002); } if (pan !== undefined && p) to(p.pan, Math.max(-1, Math.min(1, pan)), 2, .01); if (cut !== undefined) to(f.frequency, Math.min(cut, ctx.sampleRate * .48), 3, 20); } }; waiting.push(B); B.start(); return B; };
  return S;
})();
