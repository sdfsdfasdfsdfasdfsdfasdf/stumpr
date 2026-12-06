// Original chiptune loops played by the browser itself: nothing to download.
// Two tunes: a relaxed one for menus and results, and a faster one while a round is on.

// notes are MIDI numbers; 0 is a rest. One step is an eighth note.
const TUNES = {
  menu: {
    bpm: 112,
    // C, Am, F, G
    lead: [
      76, 0, 79, 0, 84, 0, 83, 81,
      81, 0, 0, 76, 0, 79, 81, 0,
      77, 0, 81, 0, 84, 0, 81, 79,
      79, 0, 0, 74, 0, 79, 83, 0,
      76, 0, 79, 0, 84, 0, 86, 84,
      81, 0, 0, 76, 0, 77, 76, 0,
      77, 0, 81, 0, 79, 0, 77, 76,
      74, 0, 76, 0, 79, 0, 0, 0,
    ],
    roots: [48, 45, 41, 43],
    chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
  },
  play: {
    bpm: 144,
    // Am, F, G, Em
    lead: [
      69, 0, 72, 76, 0, 74, 72, 0,
      77, 0, 76, 72, 0, 69, 72, 0,
      74, 0, 79, 0, 77, 76, 74, 0,
      76, 0, 0, 0, 71, 72, 74, 76,
      81, 0, 79, 76, 0, 79, 81, 0,
      77, 0, 76, 74, 0, 72, 74, 0,
      74, 0, 79, 0, 83, 81, 79, 0,
      76, 0, 74, 0, 71, 0, 0, 0,
    ],
    roots: [45, 41, 43, 40],
    chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]],
  },
};

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function createMusic(getCtx) {
  let on = false, name = "menu", step = 0, next = 0, timer = null, out = null, noise = null;

  function voice(ctx, type, m, t, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(hz(m), t);
    g.gain.setValueAtTime(vol, t);
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
  }

  function hat(ctx, t, vol) {
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = "highpass"; f.frequency.value = 6000;
    s.buffer = noise; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    s.connect(f).connect(g).connect(out); s.start(t);
  }

  function play(ctx, i, t) {
    const tune = TUNES[name], len = 60 / tune.bpm / 2;
    const bar = Math.floor(i / 8) % 4, beat = i % 8;
    const m = tune.lead[i % tune.lead.length];
    if (m) voice(ctx, "square", m, t, len * 0.9, 0.05);
    // bass bounces between the root and its octave
    voice(ctx, "triangle", tune.roots[bar] + (beat % 2 ? 12 : 0), t, len * 0.8, 0.16);
    // a quiet arpeggio of the chord
    const c = tune.chords[bar];
    voice(ctx, "square", c[beat % 3] + 12, t, len * 0.45, 0.018);
    if (name === "play" || beat % 2) hat(ctx, t, beat % 2 ? 0.05 : 0.025);
  }

  function tick() {
    const ctx = getCtx();
    if (!ctx || ctx.state !== "running") return;
    if (!out) { out = ctx.createGain(); out.gain.value = 0.6; out.connect(ctx.destination); }
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    const len = 60 / TUNES[name].bpm / 2;
    while (next < ctx.currentTime + 0.2) { play(ctx, step, next); step++; next += len; }
  }

  return {
    get on() { return on; },
    start() { if (on) return; on = true; step = 0; next = 0; timer = setInterval(tick, 40); },
    stop() { on = false; clearInterval(timer); timer = null; },
    // switch tunes at the start of the next bar
    tune(n) { if (n === name || !TUNES[n]) return; name = n; step = 0; },
  };
}
