// More backdrops in the same pixel style as the stage (stage.js), all calm and dim so the menus stay easy to read.
//   city:   a rooftop at night, a lit-up skyline, string lights, a moon
//   camp:   a campfire under the stars, pines, fireflies
//   den:    a cosy game-night room, rain on the window, a warm lamp, a shelf of board games
//   sunset: a lo-fi beach at dusk, a striped sun, palms, slow waves
// Each scene draws its still parts once into a back layer, then paints the moving bits about 12 times a second.

const P = 4; // screen pixels per art pixel
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// the same random numbers every time, so a scene looks the same after a resize
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// a steady random number for a pair of whole numbers
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export function startScene(box, name, gen = box._gen) {
  const scene = SCENES[name];
  if (!box || !scene) return;
  const cv = document.createElement("canvas");
  box.append(cv);
  const back = document.createElement("canvas");
  const main = cv.getContext("2d");
  const d = { x: main, W: 0, H: 0 };
  d.r = (a, b, w, h, col, alpha = 1) => { d.x.globalAlpha = alpha; d.x.fillStyle = col; d.x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); d.x.globalAlpha = 1; };
  // a filled pixel circle
  d.disc = (cx, cy, rad, col, alpha = 1) => { for (let dy = -rad; dy <= rad; dy++) { const h = Math.floor(Math.sqrt(rad * rad - dy * dy)); d.r(cx - h, cy + dy, h * 2 + 1, 1, col, alpha); } };
  // a sky in bands of colour, dithered where the bands meet
  d.bands = (cols, y0, y1) => {
    const n = cols.length, span = y1 - y0;
    for (let b = 0; b < n; b++) {
      const a = y0 + Math.floor((b / n) * span), z = y0 + Math.floor(((b + 1) / n) * span);
      d.r(0, a, d.W, z - a, cols[b]);
      if (b) for (let i = 0; i < d.W; i += 2) d.r(i + (a % 2), a, 1, 1, cols[b - 1]);
    }
  };
  d.wide = () => d.W >= 200;

  function size() {
    if (box._gen !== gen) return removeEventListener("resize", size);
    d.W = Math.ceil(innerWidth / P); d.H = Math.ceil(innerHeight / P);
    for (const c of [cv, back]) { c.width = d.W; c.height = d.H; }
    cv.style.width = d.W * P + "px"; cv.style.height = d.H * P + "px";
    d.x = back.getContext("2d");
    scene.back(d);
    d.x = main;
    paint(performance.now());
  }
  function paint(now) {
    d.x.drawImage(back, 0, 0);
    scene.paint(d, still ? 0 : now);
  }
  size();
  addEventListener("resize", size);
  let last = 0;
  const loop = (now) => { if (box._gen !== gen) return; requestAnimationFrame(loop); if (now - last < 80) return; last = now; paint(now); };
  if (!still) requestAnimationFrame(loop);
}

/* ---------- the scenes ---------- */

const SCENES = {
  /* a rooftop at night over a sleepy city */
  city: {
    back(d) {
      const { W, H, r } = d, R = rng(7);
      const hz = Math.round(H * 0.62);
      d.bands(["#120b26", "#1a1036", "#251646", "#341d55", "#4a265f", "#633066", "#7a3c69"], 0, hz + 10);
      // stars, a few of them bright enough to twinkle
      d.stars = [];
      for (let i = 0; i < (W * hz) / 240; i++) {
        const sx = Math.floor(R() * W), sy = Math.floor(R() * hz * 0.8), b = R();
        r(sx, sy, 1, 1, "#f3e8d2", 0.15 + b * 0.4);
        if (b > 0.85) d.stars.push([sx, sy]);
      }
      // the moon, with a soft halo
      const mx = Math.round(W * 0.8), my = Math.round(H * 0.15), mr = Math.max(6, Math.min(14, Math.round(W * 0.028)));
      for (let k = 4; k > 0; k--) d.disc(mx, my, mr + k * 4, "#f3e8d2", 0.03);
      d.disc(mx, my, mr, "#e9dcbc"); d.disc(mx - 1, my - 1, mr - 1, "#f6ecd4");
      r(mx + 2, my + 2, 3, 2, "#d9caa6"); r(mx - 4, my + 3, 2, 2, "#d9caa6"); r(mx + 1, my - 4, 2, 1, "#d9caa6");
      // far skyline
      for (let i = 0; i < W;) {
        const w = 6 + Math.floor(R() * 14), h = 8 + Math.floor(R() * H * 0.2);
        r(i, hz + 12 - h, w, H, "#2b1946");
        for (let wy = hz + 15 - h; wy < hz + 10; wy += 5) for (let wx = i + 2; wx < i + w - 1; wx += 4) if (R() < 0.18) r(wx, wy, 1, 1, "#c98a6a", 0.5);
        i += w + Math.floor(R() * 2);
      }
      // near skyline, every window ready to light up
      d.wins = [];
      for (let i = -2; i < W;) {
        const w = 10 + Math.floor(R() * 18), h = 16 + Math.floor(R() * H * 0.3), top = H - 14 - h;
        r(i, top, w, h + 14, "#180f2c"); r(i, top, w, 1, "#2e1d4a");
        if (R() < 0.35) { r(i + Math.floor(w / 2), top - 6, 1, 6, "#180f2c"); r(i + Math.floor(w / 2) - 1, top - 3, 3, 1, "#180f2c"); }
        if (R() < 0.25) { r(i + 2, top - 3, 5, 3, "#180f2c"); }
        for (let wy = top + 3; wy < H - 17; wy += 5) for (let wx = i + 2; wx < i + w - 2; wx += 3) { r(wx, wy, 1, 2, "#23173b"); d.wins.push([wx, wy, R()]); }
        i += w + 1 + Math.floor(R() * 3);
      }
      // the rooftop we're standing on
      r(0, H - 12, W, 12, "#0e0919"); r(0, H - 12, W, 1, "#3a2a55");
      for (let k = 0; k < W; k += 10) r(k, H - 11, 1, 11, "#150e24");
      if (d.wide()) {
        // a water tower on the left
        const tx = Math.round(W * 0.05), ty = H - 12 - 34;
        r(tx + 3, ty + 16, 1, 18, "#1d1332"); r(tx + 14, ty + 16, 1, 18, "#1d1332");
        for (let k = 0; k < 10; k++) { r(tx + 4 + k, ty + 20 + k, 1, 1, "#1d1332"); r(tx + 13 - k, ty + 20 + k, 1, 1, "#1d1332"); }
        r(tx, ty + 4, 18, 12, "#22173a"); r(tx, ty + 4, 2, 12, "#2f2150");
        for (let k = 0; k < 5; k++) r(tx + k * 2 - 1 + 1, ty + 4 - k, 18 - k * 4 + 2, 1, "#22173a");
        r(tx - 1, ty + 16, 20, 1, "#2f2150");
        // a radio mast on the right, with a blinking light
        const ax = W - Math.round(W * 0.07), ay = H - 12 - 40;
        r(ax, ay, 1, 40, "#22173a");
        for (let k = 6; k < 40; k += 8) r(ax - 2, ay + k, 5, 1, "#22173a");
        d.mast = [ax, ay];
      } else d.mast = null;
    },
    paint(d, now) {
      const { W, H, r } = d;
      for (const [sx, sy] of d.stars) r(sx, sy, 1, 1, "#fff6e0", 0.3 + 0.6 * Math.abs(Math.sin(now / 2100 + sx)));
      // windows: each one switches its light on or off now and then
      const slot = Math.floor(now / 9000);
      for (const [wx, wy, s] of d.wins) {
        if (hash(wx * 31 + wy, slot + Math.floor(s * 7)) < 0.3) { r(wx, wy, 1, 2, s < 0.5 ? "#ffd98a" : "#ffb070", 0.85); r(wx - 1, wy - 1, 3, 4, "#ffd98a", 0.07); }
      }
      if (d.mast && Math.floor(now / 1300) % 2 === 0) { r(d.mast[0] - 1, d.mast[1] - 1, 3, 3, "#ff5a4a", 0.3); r(d.mast[0], d.mast[1], 1, 1, "#ff7a6a"); }
      // a plane crossing now and then, its light blinking
      const pt = now % 52000;
      if (pt < 26000) { const px = W * (pt / 26000), py = Math.round(H * 0.07 + (pt / 26000) * 6); r(px, py, 3, 1, "#3a2a55"); r(px + 3, py, 1, 1, Math.floor(now / 500) % 2 ? "#ff5a4a" : "#fff6e0"); }
      // string lights strung across the top
      const sag = Math.min(14, H * 0.05);
      for (let i = 0; i < W; i++) r(i, 2 + Math.round(sag * (1 - ((i - W / 2) / (W / 2)) ** 2)), 1, 1, "#0e0919");
      const LIT = ["#ffd98a", "#ff9e7a", "#9fd8c8", "#ffd98a", "#c9a7ff"];
      for (let i = 4, n = 0; i < W; i += 12, n++) {
        const y = 3 + Math.round(sag * (1 - ((i - W / 2) / (W / 2)) ** 2));
        const glow = 0.55 + 0.35 * Math.sin(now / 1500 + n * 0.9);
        r(i - 1, y, 3, 3, LIT[n % LIT.length], glow); r(i - 3, y - 2, 7, 7, LIT[n % LIT.length], 0.06 * glow);
      }
    },
  },

  /* a campfire under a sky full of stars */
  camp: {
    back(d) {
      const { W, H, r } = d, R = rng(21);
      d.bands(["#090e22", "#0d1530", "#121c3c", "#182448", "#1f2d53", "#28385d"], 0, Math.round(H * 0.72));
      d.stars = [];
      for (let i = 0; i < (W * H) / 160; i++) {
        const sx = Math.floor(R() * W), sy = Math.floor(R() * H * 0.6), b = R();
        r(sx, sy, 1, 1, "#e6ecff", 0.12 + b * 0.45);
        if (b > 0.88) d.stars.push([sx, sy]);
      }
      // a faint band of the milky way
      for (let i = 0; i < W * 3; i++) {
        const t = R(), sx = t * W, sy = H * 0.05 + t * H * 0.35 + (R() - 0.5) * 22;
        r(sx, sy, 1, 1, "#c9d6ff", 0.06 + R() * 0.12);
      }
      // a thin crescent moon
      const mx = Math.round(W * 0.82), my = Math.round(H * 0.13), mr = Math.max(5, Math.min(11, Math.round(W * 0.022)));
      d.disc(mx, my, mr + 6, "#e6ecff", 0.04); d.disc(mx, my, mr, "#f3ecd6"); d.disc(mx + 3, my - 2, mr, "#0d1530");
      // far mountains, then hills, then a line of pines
      const ridge = (base, amp, f, col, seed) => { for (let i = 0; i < W; i++) { const y = base + Math.sin(i / f + seed) * amp + Math.sin(i / (f * 0.37) + seed * 2) * amp * 0.4; r(i, Math.round(y), 1, H, col); } };
      ridge(H * 0.55, H * 0.06, 34, "#1b2647", 1);
      ridge(H * 0.68, H * 0.035, 22, "#142038", 4);
      const pine = (px, base, h, col) => { for (let k = 0; k < h; k++) { const w = Math.floor((k * 0.45) + (k % 4 === 3 ? 0 : 1)); r(px - w, base - h + k, w * 2 + 1, 1, col); } r(px, base, 1, 3, col); };
      for (let i = -4; i < W + 4; i += 5 + Math.floor(R() * 6)) pine(i, Math.round(H * 0.74 + R() * 4), 10 + Math.floor(R() * 12), "#0f1a2e");
      for (let i = -6; i < W + 6; i += 9 + Math.floor(R() * 10)) { if (i > W * 0.3 && i < W * 0.7) continue; pine(i, H - 14, 18 + Math.floor(R() * 18), "#0a1222"); }
      r(0, H - 15, W, 15, "#0b1222"); r(0, H - 15, W, 1, "#16223a");
      // the fire pit and a tent beside it
      d.fire = [d.wide() ? Math.round(W * 0.15) : Math.round(W / 2), H - 9];
      const [fx, fy] = d.fire;
      for (let k = -12; k <= 12; k += 3) r(fx + k, fy + 2, 2, 2, "#2c3346");
      r(fx - 9, fy, 18, 2, "#3a2418"); r(fx - 7, fy - 1, 14, 1, "#4d3020");
      if (d.wide()) {
        const tx = fx + 26, ty = H - 15;
        for (let k = 0; k < 16; k++) { r(tx - k, ty - 16 + k, k * 2 + 1, 1, "#34445f"); r(tx - k, ty - 16 + k, k + 1, 1, "#5a4f66"); r(tx - k, ty - 16 + k, 1, 1, "#8a6a5a"); }
        for (let k = 4; k < 16; k++) r(tx - 1, ty - 16 + k, 3, 1, "#1a2236");
        r(tx - 17, ty, 35, 1, "#16223a");
      }
      d.flies = Array.from({ length: Math.round(W / 14) }, () => ({ x: R() * W, y: H * 0.55 + R() * H * 0.38, p: R() * 6.28 }));
    },
    paint(d, now) {
      const { W, H, r } = d;
      for (const [sx, sy] of d.stars) r(sx, sy, 1, 1, "#f4f7ff", 0.3 + 0.6 * Math.abs(Math.sin(now / 2400 + sy)));
      // the fire: a warm glow, flickering flames and a few sparks
      const [fx, fy] = d.fire;
      const flick = 0.75 + 0.25 * Math.sin(now / 170) * Math.sin(now / 290);
      for (let k = 6; k > 0; k--) d.disc(fx, fy - 3, k * 11, "#ff9a3c", 0.035 * flick);
      const FL = ["#ff5a2a", "#ff8a2a", "#ffc24a", "#fff0a8"];
      for (let c = -6; c <= 6; c++) {
        const h = Math.round((13 - Math.abs(c) * 1.9) * (0.6 + 0.6 * hash(c + 9, Math.floor(now / 110))));
        for (let k = 0; k < h; k++) r(fx + c, fy - 1 - k, 1, 1, FL[Math.min(3, Math.floor((k / Math.max(1, h)) * 2 + (Math.abs(c) < 3 ? 1.5 : 0)))]);
      }
      for (let s = 0; s < 5; s++) {
        const t = ((now / 1600 + s * 0.37) % 1);
        r(fx + Math.sin(s * 7 + now / 500) * 4 + (s - 2) * 2, fy - 12 - t * 34, 1, 1, "#ffc24a", 1 - t);
      }
      // fireflies drifting about
      for (const f of d.flies) {
        const fx2 = f.x + Math.sin(now / 3100 + f.p) * 14, fy2 = f.y + Math.cos(now / 2300 + f.p) * 7;
        const a = Math.max(0, Math.sin(now / 900 + f.p * 3));
        if (a > 0.1) { r(fx2, fy2, 1, 1, "#e8ff8a", a); r(fx2 - 1, fy2 - 1, 3, 3, "#e8ff8a", 0.1 * a); }
      }
      // a shooting star every so often
      const st = now % 23000;
      if (st < 900) {
        const t = st / 900, sx = W * 0.25 + t * W * 0.3, sy = H * 0.08 + t * H * 0.12;
        for (let k = 0; k < 10; k++) r(sx - k * 2, sy - k * 0.8, 1, 1, "#ffffff", (1 - k / 10) * (1 - t));
      }
    },
  },

  /* a cosy room set up for game night */
  den: {
    back(d) {
      const { W, H, r } = d, R = rng(5);
      const floorY = H - 14, wain = Math.round(H * 0.66);
      // striped wallpaper with little "?" marks
      r(0, 0, W, wain, "#2a1d36");
      for (let i = 0; i < W; i += 10) r(i, 0, 4, wain, "#2f2140");
      for (let j = 10, row = 0; j < wain - 8; j += 16, row++) for (let i = (row % 2) * 5 + 2; i < W; i += 10) { r(i, j, 2, 1, "#3a2a4e"); r(i + 1, j + 1, 1, 1, "#3a2a4e"); r(i + 1, j + 3, 1, 1, "#3a2a4e"); }
      // wood panelling, then floorboards
      r(0, wain, W, floorY - wain, "#36231d"); r(0, wain, W, 2, "#5a3b2c"); r(0, wain + 2, W, 1, "#21140f");
      for (let i = 4; i < W; i += 26) { r(i, wain + 6, 20, floorY - wain - 10, "#2e1d18"); r(i, wain + 6, 20, 1, "#21140f"); r(i, floorY - 5, 20, 1, "#46302a"); }
      r(0, floorY, W, H - floorY, "#2a1810"); r(0, floorY, W, 1, "#4a2e1e");
      for (let j = floorY + 4; j < H; j += 4) for (let i = (j % 8) * 3; i < W; i += 24) r(i, j, 1, 3, "#1e110b");
      // a rug in the middle of the floor
      const rx = Math.round(W * 0.28), rw = Math.round(W * 0.44);
      r(rx, floorY + 3, rw, 9, "#5a2e40"); r(rx + 2, floorY + 4, rw - 4, 7, "#6e3a4e");
      for (let i = rx + 4; i < rx + rw - 4; i += 6) r(i, floorY + 7, 3, 1, "#c79a5a");
      // phones get the same room, just squeezed: the props peek out around the menus
      d.wide2 = true;
      {
        // the window, with the night outside
        const wx = Math.round(W * 0.05), wy = Math.round(H * 0.12), ww = Math.max(26, Math.round(W * 0.12)), wh = Math.round(H * 0.32);
        r(wx - 3, wy - 3, ww + 6, wh + 6, "#4a3128"); r(wx, wy, ww, wh, "#141b33");
        for (let j = 0; j < wh; j++) r(wx, wy + j, ww, 1, mix("#121834", "#2a2550", j / wh));
        for (let i = 0; i < 12; i++) r(wx + Math.floor(R() * ww), wy + Math.floor(R() * wh * 0.6), 1, 1, "#e6ecff", 0.5);
        for (let i = 0; i < ww; i += 4 + Math.floor(R() * 5)) { const h = 4 + Math.floor(R() * 10); r(wx + i, wy + wh - h, 4, h, "#0d1124"); if (R() < 0.5) r(wx + i + 1, wy + wh - h + 2, 1, 1, "#ffd98a", 0.7); }
        r(wx + Math.floor(ww / 2) - 1, wy, 2, wh, "#4a3128"); r(wx, wy + Math.floor(wh / 2) - 1, ww, 2, "#4a3128");
        r(wx - 5, wy + wh + 3, ww + 10, 3, "#5a3b2c");
        d.win = [wx, wy, ww, wh];
        // a floor lamp next to it
        const lx = wx + ww + (d.wide() ? 16 : 8);
        r(lx, wain - 40, 1, floorY - wain + 40, "#1a1210"); r(lx - 4, floorY - 2, 9, 2, "#1a1210");
        for (let k = 0; k < 9; k++) r(lx - 4 - Math.floor(k / 2), wain - 52 + k, 9 + Math.floor(k / 2) * 2, 1, k < 2 ? "#f0d08a" : "#e2b866");
        d.lamp = [lx, wain - 43];
        // a potted plant in the corner
        const px = Math.round(W * 0.02) + 2;
        r(px, floorY - 9, 10, 9, "#8a4a2a"); r(px - 1, floorY - 10, 12, 2, "#a05a34");
        for (let k = 0; k < 7; k++) { r(px + 4 - k, floorY - 12 - k * 2, 3, 2, "#2e5a3a"); r(px + 4 + k, floorY - 13 - k * 2, 3, 2, "#3a6e46"); r(px + 4, floorY - 14 - k * 3, 2, 3, "#2e5a3a"); }
        // a shelf full of board games on the right
        const sw = Math.max(16, Math.round(W * 0.12)), sx = W - sw - Math.max(3, Math.round(W * 0.03)), sy = Math.round(H * 0.22);
        r(sx - 2, sy - 2, sw + 4, floorY - sy + 2, "#4a3128"); r(sx, sy, sw, floorY - sy - 2, "#24160f");
        const BOX = ["#8a3d6c", "#2f7d62", "#2d5f8f", "#8a6420", "#6a4aa0", "#9a4a3a", "#3a7a8a"];
        for (let y = sy; y < floorY - 6; y += 18) {
          r(sx - 2, y + 16, sw + 4, 2, "#5a3b2c");
          let i = sx + 1;
          while (i < sx + sw - 3) {
            if (R() < 0.45) { // a stack of game boxes lying flat
              const bw = Math.min(sx + sw - 1 - i, 10 + Math.floor(R() * 6));
              for (let k = 0, by = y + 16; k < 2 + Math.floor(R() * 2); k++) { const bh = 3 + Math.floor(R() * 2); by -= bh; r(i, by, bw, bh, BOX[Math.floor(R() * BOX.length)]); r(i, by, bw, 1, "#ffffff22"); }
              i += bw + 1;
            } else { // books standing up
              for (let k = 0; k < 3 && i < sx + sw - 3; k++) { const bh = 10 + Math.floor(R() * 5); r(i, y + 16 - bh, 2, bh, BOX[Math.floor(R() * BOX.length)]); i += 3; }
            }
          }
        }
        // a wall clock above the shelf
        d.clock = [sx + Math.round(sw / 2), Math.round(H * 0.1)];
        document.getElementById("set").dataset.clock = d.clock[0] * P + "," + d.clock[1] * P; // screen spot, for the stats double-click
        d.disc(d.clock[0], d.clock[1], 6, "#4a3128"); d.disc(d.clock[0], d.clock[1], 5, "#efe3c6");
        r(d.clock[0], d.clock[1] - 4, 1, 4, "#2a1d36"); r(d.clock[0], d.clock[1], 3, 1, "#2a1d36");
      }
      d.drops = Array.from({ length: 26 }, () => ({ x: R(), y: R(), s: 0.004 + R() * 0.004 }));
    },
    paint(d, now) {
      const { r } = d;
      if (!d.wide2) return;
      // rain running down the window
      const [wx, wy, ww, wh] = d.win;
      for (const p of d.drops) {
        const y = (p.y + now * p.s / 16) % 1;
        r(wx + p.x * ww, wy + y * wh, 1, 2, "#9fb4e6", 0.45);
      }
      // the lamp's warm glow
      const [lx, ly] = d.lamp, g = 0.92 + 0.08 * Math.sin(now / 2200);
      for (let k = 5; k > 0; k--) d.disc(lx, ly + 6, k * 10, "#ffcf7a", 0.03 * g);
      // the clock's pendulum swinging
      const [cx, cy] = d.clock, sw = Math.round(Math.sin(now / 640) * 3);
      for (let k = 0; k < 9; k++) r(cx + Math.round(sw * k / 9), cy + 7 + k, 1, 1, "#5a3b2c");
      r(cx + sw - 1, cy + 16, 3, 3, "#c79a5a");
    },
  },

  /* a lo-fi beach at dusk */
  sunset: {
    back(d) {
      const { W, H, r } = d, R = rng(11);
      const hz = Math.round(H * 0.6);
      d.hz = hz;
      d.bands(["#21183f", "#2e1c50", "#45225c", "#612a66", "#80336a", "#a3416c", "#c45a6a", "#dd7866"], 0, hz);
      for (let i = 0; i < W * 0.6; i++) r(R() * W, R() * hz * 0.4, 1, 1, "#f3e8d2", 0.1 + R() * 0.3);
      // the sun sinking into the sea, striped near the bottom
      const sr = Math.max(14, Math.min(44, Math.round(W * 0.09))), sx = Math.round(d.wide() ? W * 0.74 : W / 2);
      d.sun = [sx, sr];
      for (let k = 4; k > 0; k--) d.disc(sx, hz, sr + k * 5, "#ffb070", 0.05);
      for (let dy = -sr; dy <= 0; dy++) {
        const h = Math.floor(Math.sqrt(sr * sr - dy * dy)), t = (dy + sr) / sr;
        const gap = t > 0.45 && Math.floor((dy + sr) / 2) % Math.max(2, Math.round(5 - t * 3)) === 0;
        if (!gap) r(sx - h, hz + dy, h * 2 + 1, 1, mix("#ffe08a", "#ff8a5c", t));
      }
      // the sea
      d.bands(["#5a2f63", "#3f2758", "#2c204c", "#1f1a40", "#171535"], hz, H - 12);
      // an island far off
      for (let i = 0; i < W * 0.16; i++) { const h = Math.round(Math.sin((i / (W * 0.16)) * Math.PI) * 6); r(W * 0.08 + i, hz - h, 1, h + 1, "#2a1d48"); }
      // sand, and palms at the edges
      r(0, H - 12, W, 12, "#3a2540"); r(0, H - 12, W, 1, "#5a3a58");
      for (let i = 0; i < W; i += 3) if (R() < 0.3) r(i, H - 10 + Math.floor(R() * 9), 1, 1, "#4a3050");
      const palm = (px, lean, h) => {
        let tx = px, ty = H - 12;
        for (let k = 0; k < h; k++) { tx += lean * (k / h) * 0.9; r(Math.round(tx), ty - k, 3, 1, k % 4 === 0 ? "#1a1026" : "#130b1e"); }
        const top = [Math.round(tx) + 1, ty - h];
        for (const [dx, dy] of [[1, 0.2], [-1, 0.2], [0.8, -0.5], [-0.8, -0.5], [0.4, 0.7], [-0.4, 0.7]]) {
          for (let k = 0; k < 16; k++) r(top[0] + dx * k, top[1] + dy * k + (k * k) / 28, 2, 2, "#130b1e");
        }
      };
      if (d.wide()) { palm(Math.round(W * 0.04), 0.6, Math.round(H * 0.42)); palm(Math.round(W * 0.95), -0.7, Math.round(H * 0.36)); palm(Math.round(W * 0.9), -0.3, Math.round(H * 0.24)); }
      d.clouds = Array.from({ length: 4 }, (_, n) => ({ x: R() * W, y: H * (0.08 + n * 0.08), w: 16 + Math.floor(R() * 20), s: 0.4 + R() * 0.5 }));
      d.birds = Array.from({ length: 3 }, () => ({ x: R() * W, y: H * (0.15 + R() * 0.2), p: R() * 6 }));
    },
    paint(d, now) {
      const { W, H, r } = d, hz = d.hz;
      // pink clouds drifting by
      for (const c of d.clouds) {
        const cx = ((c.x + now * c.s / 900) % (W + 60)) - 30;
        r(cx, c.y, c.w, 2, "#e58aa0", 0.35); r(cx + 3, c.y - 2, c.w - 8, 2, "#f0a0b0", 0.3); r(cx + 6, c.y + 2, c.w - 4, 1, "#c76a8a", 0.3);
      }
      // gulls gliding
      for (const b of d.birds) {
        const bx = ((b.x + now / 260) % (W + 20)) - 10, by = b.y + Math.sin(now / 900 + b.p) * 2, flap = Math.floor(now / 400 + b.p) % 2;
        r(bx - 2, by - flap, 2, 1, "#2a1838"); r(bx, by, 1, 1, "#2a1838"); r(bx + 1, by - flap, 2, 1, "#2a1838");
      }
      // the sun's reflection shimmering on the water
      const [sx, sr] = d.sun, slot = Math.floor(now / 350);
      for (let y = hz + 2, n = 0; y < H - 13; y += 2, n++) {
        const w = Math.round(sr * (1 - n / 40) * (0.5 + 0.7 * hash(n, slot)));
        if (w > 0) r(sx - w + Math.round((hash(n + 50, slot) - 0.5) * 4), y, w * 2, 1, "#ffc98a", 0.55 - n * 0.012);
      }
      // little waves sliding across
      for (let n = 0; n < 18; n++) {
        const y = hz + 6 + ((n * 7) % (H - 20 - hz)), x = ((n * 97 + now / 120 * (n % 2 ? 1 : -1)) % (W + 20) + W + 20) % (W + 20) - 10;
        r(x, y, 6, 1, "#8a5a8a", 0.4);
      }
      // the shoreline washing in and out
      const wv = Math.round(Math.sin(now / 1800) * 2);
      r(0, H - 13 + wv, W, 1, "#c9a0c0", 0.35);
    },
  },
};
