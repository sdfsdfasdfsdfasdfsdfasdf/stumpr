// Background music: one chill chiptune loop (audio/chill-loop.mp3), played through Web Audio
// so it loops without a gap. It dips a little during rounds so the game's sounds stand out.

const SRC = "audio/chill-loop.mp3";
const VOL = { menu: 0.45, play: 0.3 };

export function createMusic(getCtx) {
  let on = false, name = "menu", buffer = null, loading = null, src = null, gain = null;

  function load(ctx) {
    loading ||= fetch(SRC).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then((b) => (buffer = b)).catch(() => (loading = null));
    return loading;
  }

  async function begin() {
    const ctx = getCtx();
    if (!ctx) return;
    await load(ctx);
    if (!on || src || !buffer) return;
    gain ||= ctx.createGain();
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(VOL[name], ctx.currentTime + 1.5);
    src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    src.connect(gain); src.start();
  }

  return {
    get on() { return on; },
    start() { if (on) return; on = true; begin(); },
    stop() {
      on = false;
      if (src) { try { src.stop(); } catch {} src.disconnect(); src = null; }
    },
    tune(n) {
      if (n === name || !VOL[n]) return;
      name = n;
      const ctx = getCtx();
      if (gain && ctx) gain.gain.setTargetAtTime(VOL[n], ctx.currentTime, 0.4);
    },
  };
}
