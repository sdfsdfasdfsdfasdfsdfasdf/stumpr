// The background: a pixel-art game show stage. A lighting rig with spotlights, tied-back curtains,
// "?" wallpaper, neon signs, a contestant podium, a TV camera and a marquee-lit stage floor.
// Drawn at 1/4 size on one canvas and scaled up with crisp pixels.

const P = 4; // screen pixels per art pixel
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

const C = {
  ink: "#0e0620", wallTop: "#170834", wallBot: "#2c1263", paper: "#c9b8ff",
  truss: "#3b3355", trussHi: "#6a6290", trussLo: "#221c36",
  can: "#2a2540", canHi: "#77708f", lens: "#fff6c8",
  cur: "#7a1440", curHi: "#b02860", curLo: "#4a0a28", curTop: "#d0457e", gold: "#ffd23f", goldLo: "#b8860b",
  floorA: "#3a1a80", floorB: "#2a115f", lip: "#ff4f9a", bulbOn: "#fff3a0", bulbOff: "#6a4a18",
  pink: "#ff4f9a", blue: "#38b6ff", green: "#3ddc97", purple: "#9b6bff", red: "#ff3b3b",
};

// tiny pixel glyphs
const QS = ["XXX", "..X", ".X.", "...", ".X."];
const NEON_Q = [".XXXXX.", "XX...XX", "X.....X", ".....XX", "....XX.", "...XX..", "...X...", "...X...", ".......", "...X...", "...X..."];
const NEON_EX = ["XX", "XX", "XX", "XX", "XX", "XX", "XX", "..", "XX", "XX", ".."];

export function startStage(box) {
  if (!box) return;
  const cv = document.createElement("canvas");
  box.append(cv);
  const x = cv.getContext("2d");
  let W = 0, H = 0, tick = 0;

  const r = (a, b, w, h, col, alpha = 1) => { x.globalAlpha = alpha; x.fillStyle = col; x.fillRect(a, b, w, h); x.globalAlpha = 1; };
  const glyph = (rows, ox, oy, col, alpha = 1) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === "X") r(ox + i, oy + j, 1, 1, col, alpha); }));

  function size() {
    W = Math.ceil(innerWidth / P); H = Math.ceil(innerHeight / P);
    cv.width = W; cv.height = H;
    cv.style.width = W * P + "px"; cv.style.height = H * P + "px";
    draw();
  }

  function draw() {
    const floorY = H - 16;
    const wide = W >= 200; // room for props beside the menus

    // back wall: banded purple with a little dithering where the bands meet
    const bands = 7;
    for (let b = 0; b < bands; b++) {
      const t = b / (bands - 1);
      const col = mix(C.wallTop, C.wallBot, t);
      const y0 = Math.floor((b / bands) * floorY), y1 = Math.floor(((b + 1) / bands) * floorY);
      r(0, y0, W, y1 - y0, col);
      if (b) for (let i = 0; i < W; i += 2) r(i + (y0 % 2), y0, 1, 1, mix(C.wallTop, C.wallBot, (b - 1) / (bands - 1)));
    }
    // wall panels: thin vertical seams
    for (let i = 24; i < W; i += 48) { r(i, 14, 1, floorY - 14, C.ink, 0.35); r(i + 1, 14, 1, floorY - 14, C.paper, 0.05); }
    // "?" wallpaper
    for (let j = 18, row = 0; j < floorY - 6; j += 14, row++) for (let i = (row % 2) * 8 + 4; i < W; i += 16) glyph(QS, i, j, C.paper, 0.06);

    const cw = Math.max(10, Math.min(34, Math.round(W * 0.09)));

    // neon signs on the wall
    if (wide) {
      const on = still || tick % 23 !== 0;
      neon(NEON_Q, cw + 8, 30, C.pink, on);
      neon(NEON_EX, W - cw - 16, 30, C.blue, tick % 31 !== 5 || still);
    }

    // spotlight beams and pools (behind the curtains' fringe, over the wall)
    const spots = [0.2, 0.4, 0.6, 0.8].map((f) => Math.round(W * f));
    spots.forEach((sx, n) => {
      const lean = (W / 2 - sx) * 0.25;
      x.globalAlpha = 0.07; x.fillStyle = C.lens;
      x.beginPath(); x.moveTo(sx - 2, 22); x.lineTo(sx + 2, 22); x.lineTo(sx + lean + 20, floorY + 2); x.lineTo(sx + lean - 20, floorY + 2); x.closePath(); x.fill();
      x.globalAlpha = 1;
      r(Math.round(sx + lean - 16), floorY, 32, 2, C.lens, 0.12);
      r(Math.round(sx + lean - 10), floorY + 2, 20, 1, C.lens, 0.08);
    });

    // props standing on the stage
    if (wide) { podium(cw + 8, floorY); camera(W - cw - 30, floorY); }

    // stage floor: checkerboard boards, a pink lip and chasing marquee bulbs
    for (let j = floorY + 3; j < H; j += 4) for (let i = 0; i < W; i += 4) r(i, j, 4, 4, ((i + j) / 4) % 2 ? C.floorA : C.floorB);
    r(0, floorY, W, 3, C.lip); r(0, floorY + 2, W, 1, "#c02a6a");
    for (let i = 2, n = 0; i < W; i += 6, n++) {
      const lit = still ? n % 2 === 0 : (n + tick) % 3 !== 0;
      r(i, floorY + 1, 2, 1, lit ? C.bulbOn : C.bulbOff);
      if (lit) r(i - 1, floorY, 4, 3, C.bulbOn, 0.18);
    }

    // curtains, tied back at the sides
    curtain(0, cw, floorY, false);
    curtain(W, cw, floorY, true);

    // valance across the top: swagged with a gold fringe
    r(0, 5, W, 7, C.cur);
    for (let i = 0; i < W; i++) {
      const sw = Math.round(Math.sin((i / 32) * Math.PI) ** 2 * 3);
      r(i, 12, 1, sw, C.cur);
      r(i, 6, 1, 1, C.curHi);
      if (i % 32 === 0) r(i, 5, 1, 8 + sw, C.curLo);
      r(i, 12 + sw, 1, 1, i % 2 ? C.gold : C.goldLo);
      if (i % 4 === 0) r(i, 13 + sw, 1, 1, C.gold);
    }

    // lighting truss along the very top
    r(0, 0, W, 5, C.trussLo);
    r(0, 0, W, 1, C.trussHi); r(0, 4, W, 1, C.truss);
    for (let i = 0; i < W; i += 6) for (let k = 0; k < 3; k++) { r(i + k, 1 + k, 1, 1, C.truss); r(i + 5 - k, 1 + k, 1, 1, C.truss); }

    // spotlight cans hanging from the truss, in front of the valance
    spots.forEach((sx) => {
      r(sx, 5, 1, 4, C.ink);
      r(sx - 3, 9, 7, 8, C.ink); r(sx - 2, 10, 5, 6, C.can); r(sx - 2, 10, 1, 6, C.canHi);
      r(sx - 2, 16, 5, 2, C.ink); r(sx - 1, 16, 3, 2, C.lens);
      r(sx - 4, 15, 9, 6, C.lens, 0.08);
    });
  }

  function neon(small, ox, oy, col, on) {
    const rows = small.flatMap((row) => { const d = row.replace(/./g, (c) => c + c); return [d, d]; });
    const w = rows[0].length + 6, h = rows.length + 6;
    r(ox - 3, oy - 3, w, h, C.ink); r(ox - 2, oy - 2, w - 2, h - 2, "#1c0b3a");
    r(ox - 2, oy - 2, 1, 1, C.canHi); r(ox + w - 5, oy - 2, 1, 1, C.canHi); r(ox - 2, oy + h - 5, 1, 1, C.canHi); r(ox + w - 5, oy + h - 5, 1, 1, C.canHi);
    if (on) {
      rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === "X") r(ox + i - 1, oy + j - 1, 3, 3, col, 0.12); }));
      glyph(rows, ox, oy, col);
    } else glyph(rows, ox, oy, mix(col, C.ink, 0.65));
  }

  function curtain(edge, cw, floorY, right) {
    const top = 5, tie = Math.round(floorY - (floorY - top) * 0.32);
    for (let y = top; y < floorY + 1; y++) {
      let w;
      if (y < tie) { const t = (y - top) / (tie - top); w = cw - cw * 0.5 * t * t; }
      else { const t = (y - tie) / (floorY - tie); w = cw * 0.5 + cw * 0.55 * Math.sqrt(t); }
      w = Math.max(3, Math.round(w));
      for (let i = 0; i < w; i++) {
        const u = i / w, f = (u * 5) % 1;
        const col = f < 0.18 ? C.curLo : f < 0.45 ? C.cur : f < 0.62 ? C.curHi : f < 0.7 ? C.curTop : C.cur;
        r(right ? edge - 1 - i : edge + i, y, 1, 1, col);
      }
      r(right ? edge - w - 1 : edge + w, y, 1, 1, C.ink);
    }
    // gold tie-back with a tassel
    const tw = Math.round(cw * 0.5) + 2;
    for (let i = 0; i < tw; i++) { const px = right ? edge - 1 - i : edge + i; r(px, tie - 1, 1, 2, i % 2 ? C.gold : C.goldLo); }
    const tx = right ? edge - tw : edge + tw - 1;
    r(tx - 1, tie, 3, 2, C.gold); r(tx - 1, tie + 2, 3, 4, C.goldLo); r(tx, tie + 2, 1, 4, C.gold);
  }

  function podium(ox, floorY) {
    const w = 22, h = 24, y = floorY - h;
    r(ox - 1, y - 1, w + 2, h + 1, C.ink);
    r(ox, y + 3, w, h - 3, C.purple); r(ox, y + 3, 2, h - 3, "#c3a4ff"); r(ox + w - 3, y + 3, 3, h - 3, "#6a3ac9");
    r(ox - 2, y, w + 4, 3, C.ink); r(ox - 1, y, w + 2, 2, C.gold);
    // a "?" on the front panel
    r(ox + 5, y + 8, 12, 12, "#6a3ac9"); glyph(["XXX", "..X", ".X.", "...", ".X."].map((s) => s.replace(/./g, (c) => c + c)), ox + 8, y + 9, C.gold);
    // the buzzer
    const bx = ox + w / 2 - 4;
    r(bx - 1, y - 3, 10, 3, C.ink); r(bx, y - 2, 8, 2, "#555");
    r(bx + 1, y - 6, 6, 4, C.ink); r(bx + 2, y - 6, 4, 4, C.red); r(bx + 2, y - 6, 2, 1, "#ff9a9a");
  }

  function camera(ox, floorY) {
    const y = floorY - 34;
    // tripod
    for (let k = 0; k < 18; k++) { r(ox + 10 - Math.round(k * 0.45), y + 16 + k, 1, 1, C.truss); r(ox + 12 + Math.round(k * 0.45), y + 16 + k, 1, 1, C.truss); r(ox + 11, y + 16 + k, 1, 1, C.trussLo); }
    // body, pointed at the stage
    r(ox + 1, y + 3, 22, 13, C.ink); r(ox + 2, y + 4, 20, 11, "#3a3350"); r(ox + 2, y + 4, 20, 1, "#5a5276");
    r(ox - 5, y + 6, 8, 8, C.ink); r(ox - 4, y + 7, 6, 6, "#1a1530"); r(ox - 3, y + 8, 2, 2, C.blue);
    // reels on top
    r(ox + 5, y - 3, 6, 6, C.ink); r(ox + 6, y - 2, 4, 4, "#5a5276"); r(ox + 13, y - 3, 6, 6, C.ink); r(ox + 14, y - 2, 4, 4, "#5a5276");
    // on-air tally light
    const live = still || tick % 4 < 2;
    r(ox + 18, y + 6, 3, 2, live ? C.red : "#5a1a1a");
    if (live) r(ox + 16, y + 4, 7, 6, C.red, 0.18);
  }

  size();
  addEventListener("resize", size);
  if (!still) setInterval(() => { if (!document.hidden) { tick++; draw(); } }, 350);
}

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
