// Quiet sounds for some backgrounds: rain on the den window, a crackling campfire.
// Made on the fly with Web Audio (no files), and they play only while the music is on.

const LOOP = 4; // seconds of sound, looped

function noise(ctx, kind) {
  const n = ctx.sampleRate * LOOP, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  if (kind === "rain") {
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  } else if (kind === "rumble") {
    // brown noise: a low, soft roar
    let last = 0;
    for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  } else if (kind === "crackle") {
    // short pops at random moments, some louder than others
    for (let p = 0; p < LOOP * 9; p++) {
      const at = Math.floor(Math.random() * (n - 2000)), len = 200 + Math.floor(Math.random() * 1200), vol = 0.2 + Math.random() * Math.random() * 0.8;
      for (let i = 0; i < len; i++) d[at + i] += (Math.random() * 2 - 1) * vol * Math.pow(1 - i / len, 3);
    }
  }
  // fade the loop's ends into each other so there's no click where it repeats
  const f = Math.floor(ctx.sampleRate * 0.05);
  for (let i = 0; i < f; i++) { const k = i / f; d[i] *= k; d[n - 1 - i] *= k; }
  return b;
}

// each sound: a noise loop through a filter, at a quiet volume
const SOUNDS = {
  den: [{ kind: "rain", type: "bandpass", freq: 1400, q: 0.5, vol: 0.05 }],
  camp: [{ kind: "rumble", type: "lowpass", freq: 400, q: 0.7, vol: 0.12 }, { kind: "crackle", type: "highpass", freq: 900, q: 0.7, vol: 0.07 }],
};

export function createAmbience(getCtx) {
  let on = false, scene = "stage", playing = [], out = null;

  function stopAll() {
    const ctx = getCtx();
    for (const p of playing) {
      try { p.g.gain.setTargetAtTime(0, ctx.currentTime, 0.3); p.src.stop(ctx.currentTime + 1.2); } catch {}
    }
    playing = [];
  }

  function begin() {
    stopAll();
    const ctx = getCtx(), parts = SOUNDS[scene];
    if (!on || !ctx || !parts) return;
    out ||= ctx.createGain();
    out.connect(ctx.destination);
    for (const s of parts) {
      const src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noise(ctx, s.kind); src.loop = true;
      flt.type = s.type; flt.frequency.value = s.freq; flt.Q.value = s.q;
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.linearRampToValueAtTime(s.vol, ctx.currentTime + 2);
      src.connect(flt).connect(g).connect(out);
      src.start();
      playing.push({ src, g });
    }
  }

  return {
    start() { if (on) return; on = true; begin(); },
    stop() { on = false; stopAll(); },
    scene(name) { if (name === scene) return; scene = name; if (on) begin(); },
  };
}
