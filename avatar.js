// Pixel blobs on a 20×22 grid. look = { c: colour index, t: top index }.
export const COLORS = ["#ff4f9a", "#ffd23f", "#3ddc97", "#38b6ff", "#9b6bff", "#ff7a45", "#00d1c1", "#ff5c5c", "#b8e04a", "#f78fd6"];
export const TOPS = ["Nothing", "Party hat", "Crown", "Beanie", "Propeller cap", "Wizard hat", "Grad cap", "Headphones", "Bow", "Top hat", "Halo", "Thinking cap"];

const W = 20, H = 22, INK = "#1a0b2e";
const PAL = { k: INK, y: "#ffd23f", p: "#ff4f9a", b: "#38b6ff", r: "#ff3b3b", w: "#ffffff", g: "#3ddc97", v: "#7a4dff", d: "#3a3350", o: "#ff7a45" };

const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  return "#" + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, "0")).join("");
};

// the body: first and last filled column for rows 6..20
const BODY = { 6: [6, 13], 7: [4, 15], 8: [3, 16], 9: [2, 17], 10: [2, 17], 11: [2, 17], 12: [2, 17], 13: [2, 17], 14: [2, 17], 15: [2, 17], 16: [2, 17], 17: [2, 17], 18: [3, 16], 19: [4, 15], 20: [6, 13] };
const inBody = (x, y) => BODY[y] && x >= BODY[y][0] && x <= BODY[y][1];

// hats: rows of 20 characters from the top, "." is see-through
const TOP = [
  [],
  ["..........y.........", ".........kpk........", ".........kyk........", "........kpppk.......", "........kyyyk.......", ".......kpppppk......", "......kyyyyyyyk....."],
  ["", "", "", ".....kyk.kyk.kyk....", ".....kyykyyykyyk....", ".....kyyyyyyyyyk....", ".....kypyybyygyk....", ".....kkkkkkkkkkk...."],
  ["", ".........ww.........", "........kwwk........", "......kkrrrrkk......", ".....krrrrrrrrk.....", "....krrrrrrrrrrk....", "....kwwwwwwwwwwk....", "....kkkkkkkkkkkk...."],
  [".....rrrr.gggg......", ".........kk.........", ".........kk.........", "......kkkkkkkk......", ".....kbbbpppyyk.....", "....kbbbpppyyyyk....", "....kkkkkkkkkkkk...."],
  ["...........kk.......", "..........kvvk......", ".........kvvvk......", "........kvvyvvk.....", ".......kvvvvvvvk....", "......kvvyvvvvvvk...", "..kvvvvvvvvvvvvvvk..", "..kkkkkkkkkkkkkkkk.."],
  ["", "", "..kkkkkkkkkkkkkkkk..", "..kddddddddddddddk..", "..kkkkkkkkkkkkkkyk..", "......kddddddk..y...", "......kkkkkkkk..y...", "................y..."],
  ["", "", "", ".....kkkkkkkkkk.....", "....k..........k....", "...k............k...", "..k..............k..", ".k................k.", ".k................k.", "kpk..............kpk", "kpk..............kpk", "kpk..............kpk", "kkk..............kkk"],
  ["", "", "", "......kk....kk......", ".....kppk..kppk.....", ".....kpppkkpppk.....", ".....kppkrrkppk.....", "......kk.kk.kk......"],
  [".......kkkkkk.......", ".......kddddk.......", ".......kddddk.......", ".......kddddk.......", ".......kppppk.......", ".......kddddk.......", "....kkkkkkkkkkkk...."],
  ["", ".....yyyyyyyyyy.....", "....y..........y....", ".....yyyyyyyyyy....."],
  [".........yyy........", "...........y........", "..........y.........", "..........k.........", "......kkkkkkkk......", ".....kvvvvvvvvk.....", "....kvvvvvvvvvvk...."],
];
const THINK = ["..............kkkkkk", "..............kwvvwk", "..............kwwwvk", "..............kwwvwk", "..............kwwwwk", "..............kwwvwk", "..............kkkkkk"];

// faces: [x, y, colour] pixels drawn over the body
function face(mood) {
  const px = [];
  const put = (x, y, c) => px.push([x, y, c]);
  // eyes: white 2×3 with a dark pupil
  for (const ex of [6, 12]) for (let y = 11; y <= 13; y++) { put(ex, y, "w"); put(ex + 1, y, "w"); }
  if (mood === "sad") for (const ex of [6, 12]) { put(ex, 11, "c"); put(ex + 1, 11, "c"); put(ex, 12, "k"); put(ex + 1, 12, "k"); put(ex, 13, "c"); put(ex + 1, 13, "c"); }
  else if (mood === "think") for (const ex of [6, 12]) { put(ex + 1, 11, "k"); }
  else if (mood === "wow") for (const ex of [6, 12]) { put(ex, 12, "k"); put(ex + 1, 12, "k"); put(ex, 13, "k"); put(ex + 1, 13, "k"); }
  else for (const ex of [6, 12]) { put(ex + 1, 12, "k"); put(ex + 1, 13, "k"); }
  // brows
  if (mood === "think") { put(5, 9, "k"); put(6, 9, "k"); put(7, 10, "k"); put(12, 10, "k"); put(13, 9, "k"); put(14, 9, "k"); }
  if (mood === "sad") { put(6, 10, "k"); put(7, 9, "k"); put(12, 9, "k"); put(13, 10, "k"); }
  // cheeks
  for (const x of [4, 15]) put(x, 15, "pk");
  // mouths
  if (mood === "wow") { for (let y = 15; y <= 17; y++) { put(9, y, "k"); put(10, y, "k"); } put(9, 17, "pk"); put(10, 17, "pk"); }
  else if (mood === "sad") { put(9, 16, "k"); put(10, 16, "k"); put(8, 17, "k"); put(11, 17, "k"); }
  else if (mood === "think") { put(8, 17, "k"); put(9, 17, "k"); put(10, 16, "k"); put(11, 16, "k"); }
  else { put(7, 15, "k"); put(12, 15, "k"); for (let x = 8; x <= 11; x++) put(x, 16, "k"); put(9, 16, "pk"); put(10, 16, "pk"); }
  return px;
}

// mood: "happy" | "wow" | "sad" | "think"
export function stumpy(look = {}, mood = "happy") {
  const col = COLORS[look.c] || COLORS[0];
  const colors = { ...PAL, body: col, hi: shade(col, 0.45), lo: shade(col, -0.28), c: col, pk: "#ff8fb1" };
  const grid = Array.from({ length: H }, () => Array(W).fill(null));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (inBody(x, y)) {
      const [a, b] = BODY[y];
      grid[y][x] = (x >= b - 1 && y >= 9) || y >= 19 ? "lo" : (y <= 9 && x <= a + 2 && x >= a + 1) || (y === 8 && x === 5) ? "hi" : "body";
    } else if (inBody(x - 1, y) || inBody(x + 1, y) || inBody(x, y - 1) || inBody(x, y + 1)) grid[y][x] = "k";
  }
  for (const x of [4, 5, 6, 13, 14, 15]) grid[21][x] = "k";
  for (const [x, y, c] of face(mood)) grid[y][x] = c;
  const over = (rows) => rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== "." && y < H) grid[y][x] = ch; }));
  over(TOP[look.t] || []);
  if (mood === "think") over(THINK);
  // one rect per run of same-coloured pixels in a row
  let rects = "";
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W;) {
      const c = grid[y][x];
      let e = x + 1;
      while (e < W && grid[y][e] === c) e++;
      if (c) rects += `<rect x="${x}" y="${y}" width="${e - x}" height="1" fill="${colors[c] || c}"/>`;
      x = e;
    }
  }
  return `<svg viewBox="0 0 ${W} ${H}" class="stumpy" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}
