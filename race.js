// The balloon race: every player (or every team) is a hot-air balloon, and the more points you have
// the higher you float. The highest balloon is winning. Balloons keep their place left to right
// so nobody jumps around. The sky works like a camera following the race: when points land,
// clouds, stars and the points ruler slide past, so you can see everyone climb.
import { stumpy } from "./avatar.js?v=9";
import { ico } from "./icons.js?v=1";

export const TEAM_COLORS = ["#ff5c5c", "#38b6ff", "#3ddc97", "#ffd23f"];

function shade(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// a hot-air balloon in pixels, 14 wide: round on top, narrowing to the neck, striped, with ropes
const BW = 14, BH = 21;
const cache = {};
export function balloonSVG(col) {
  if (cache[col]) return cache[col];
  const half = (y) => (y <= 7 ? Math.sqrt(Math.max(0, 1 - ((y - 7.2) / 7.6) ** 2)) * 6.6 : 6.6 - (y - 7) * 0.62);
  const inside = (x, y) => y >= 0 && y <= 15 && Math.abs(x + 0.5 - BW / 2) < half(y);
  const C = { k: "#1a1024", m: col, l: shade(col, 0.4), d: shade(col, -0.32), h: "#fff6e6", r: "#4a3128" };
  const px = [];
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    let c = null;
    if (inside(x, y)) {
      const u = (x + 0.5 - BW / 2) / Math.max(1, half(y));
      c = Math.abs(u) < 0.34 ? "m" : "l";
      if (u > 0.62 || y >= 14) c = "d";
      if (y >= 2 && y <= 4 && u > -0.78 && u < -0.5) c = "h";
    } else if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) c = "k";
    // the neck and the ropes down to the basket
    if (y >= 16 && y <= 17 && x >= 6 && x <= 7) c = "d";
    if (y >= 16 && ((x === 3 && y >= 17) || (x === 10 && y >= 17) || (x === 4 && y === 16) || (x === 9 && y === 16))) c = "r";
    if (c) px.push([x, y, C[c]]);
  }
  let rects = "";
  for (const [x, y, f] of px) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${f}"/>`;
  return (cache[col] = `<svg class="balsvg" viewBox="0 0 ${BW} ${BH}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`);
}

const fmt = (n) => Number(n || 0).toLocaleString("en-US");

const ORD = ["", "1st", "2nd", "3rd"];
const MIN_SPAN = 600; // the sky always shows at least this many points from bottom to top
const RISE_MS = 1900;  // how long a climb takes when points land
const CAM_DELAY = 1100, CAM_MS = 2100; // then the camera catches up
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const lerp = (a, b, k) => a + (b - a) * k;
// steady pseudo-random numbers, so a cloud at a given height always sits in the same spot
const hash = (n) => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
// a round number of points between ruler marks, so 3 or 4 marks fit in the sky
const STEPS = [250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000, 250000];
const stepFor = (span) => STEPS.find((s) => s >= span / 3.5) || STEPS[STEPS.length - 1];

export function createRace(el) {
  el.innerHTML = `<div class="race-sky"><canvas class="race-cv" aria-hidden="true"></canvas><div class="race-bals"></div></div>`;
  el.classList.add("live");
  const sky = el.querySelector(".race-sky"), box = el.querySelector(".race-bals"), cv = el.querySelector(".race-cv");
  const x = cv.getContext("2d");
  let nodes = new Map(), last = [], finished = false;
  // the camera: which points sit at the bottom and top of the sky; it glides from one view to the next
  let cam = { low: 0, top: MIN_SPAN }, camFrom = { ...cam }, camTo = { ...cam }, t0 = 0, moving = false, bh = 120;

  function make(b) {
    const node = document.createElement("div");
    node.className = "bal";
    node.innerHTML = `<div class="bob" style="animation-delay:${(-Math.random() * 2).toFixed(2)}s">
      <span class="crown">${ico("crown")}</span><span class="win">Winner</span><span class="rank"></span><span class="plus"></span>
      <div class="env"></div><span class="burn">${ico("fire")}</span><span class="blaze">${ico("fire")}${ico("fire")}${ico("fire")}</span>
      <div class="basket"><span class="heads"></span><span class="tag"></span></div>
      <span class="trail"><i></i><i></i><i></i></span>
      <div class="lbl"><b></b><small></small><span class="you">(you)</span><span class="mem"></span></div></div>`;
    box.append(node);
    node._s = node._from = node._to = b.score;
    nodes.set(b.id, node);
    return node;
  }

  // a balloon going up fires its burner and leaves a little trail behind
  function lift(node) {
    node.classList.remove("rise"); void node.offsetWidth; node.classList.add("rise");
    clearTimeout(node._rise); node._rise = setTimeout(() => node.classList.remove("rise"), CAM_DELAY + CAM_MS);
  }

  // where on screen (px up from the bottom of the sky) a number of points sits right now
  const room = () => Math.max(40, sky.clientHeight - bh - 40);
  const toY = (pts) => 12 + ((pts - cam.low) / (cam.top - cam.low)) * room();

  function frame(now) {
    // balloons climb first, in the old view, then the camera follows them up a beat later,
    // so you see them rise and then the sky (ground, clouds, ruler) sink away below
    let kb = 1;
    if (moving) {
      const t = now - t0;
      kb = ease(Math.min(1, t / RISE_MS));
      const kc = ease(Math.min(1, Math.max(0, t - CAM_DELAY) / CAM_MS));
      cam = { low: lerp(camFrom.low, camTo.low, kc), top: lerp(camFrom.top, camTo.top, kc) };
      if (t >= Math.max(RISE_MS, CAM_DELAY + CAM_MS)) moving = false;
    }
    if (!finished) for (const node of nodes.values()) {
      node._s = lerp(node._from, node._to, kb);
      node.style.bottom = Math.min(room() + 24, Math.max(12, toY(node._s))).toFixed(1) + "px";
    }
    draw(now);
  }

  // the sky behind the balloons: far stars that drift slowly, clouds and ruler marks fixed to heights
  // in points, and the ground at zero; all of it slides down as the camera climbs
  function draw(now) {
    const W = sky.clientWidth, H = sky.clientHeight;
    if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    x.clearRect(0, 0, W, H);
    const span = cam.top - cam.low, step = stepFor(span), px = room() / span;
    // a ruler mark lines up with the bottom of the baskets at that score (the name label sits under it)
    const lblH = box.querySelector(".lbl")?.offsetHeight || 30;
    const screenY = (pts) => H - toY(pts) - lblH - 2;
    // stars, at half speed so they feel far away
    for (let j = Math.floor((cam.low * 0.5) / 400) - 2, end = Math.ceil((cam.top * 0.5) / 400) + 2; j <= end; j++) {
      for (let s = 0; s < 3; s++) {
        const y = H - 8 - (j * 400 + hash(j * 7 + s) * 400 - cam.low * 0.5) * px;
        if (y < -4 || y > H) continue;
        x.fillStyle = `rgba(255,246,230,${0.25 + hash(j * 13 + s) * 0.35})`;
        const sz = hash(j * 3 + s) < 0.2 ? 3 : 2;
        x.fillRect(Math.round(hash(j * 31 + s) * W), Math.round(y), sz, sz);
      }
    }
    // the points ruler down the left edge
    x.font = '8px "Press Start 2P", monospace';
    x.textBaseline = "middle";
    // (the podium places balloons by rank, not points, so the ruler goes away at the end)
    if (!finished) for (let v = Math.ceil(cam.low / step) * step; v <= cam.top + step; v += step) {
      const y = Math.round(screenY(v));
      if (y < 8 || y > H - 8) continue;
      x.fillStyle = "rgba(255,246,230,.16)";
      for (let i = 34; i < W - 8; i += 12) x.fillRect(i, y, 6, 2);
      x.fillStyle = "rgba(255,246,230,.42)";
      x.fillText(v >= 1000 ? (v / 1000) + "k" : String(v), 6, y + 1);
    }
    // clouds, two to each step of height, drifting sideways
    for (let j = Math.floor(cam.low / step) * 2 - 2, end = Math.ceil(cam.top / step) * 2 + 2; j <= end; j++) {
      const y = Math.round(screenY((j * step) / 2 + hash(j * 5) * step * 0.3));
      if (y < -20 || y > H + 10) continue;
      const w = 30 + Math.round(hash(j * 11) * 40), sp = 6 + hash(j * 17) * 10;
      const cx = Math.round(((hash(j * 23) * (W + 160) + (now / 1000) * sp) % (W + 160)) - 80);
      x.fillStyle = "rgba(255,255,255,.07)";
      x.fillRect(cx, y, w, 8); x.fillRect(cx + Math.round(w * 0.2), y - 8, Math.round(w * 0.5), 8);
    }
    // the ground at zero points; once everyone has climbed it scrolls away below
    const gy = Math.round(H - toY(0) + 2);
    if (gy < H + 2) {
      x.fillStyle = "#3a2858"; x.fillRect(0, gy, W, H - gy + 2);
      for (let i = 0; i < W; i += 16) { x.fillStyle = "#5c4278"; x.fillRect(i, gy, 8, 6); x.fillStyle = "#4a3062"; x.fillRect(i + 8, gy, 8, 6); }
    }
  }

  // one loop for the whole race: fast while climbing, a slow drift otherwise, nothing when off screen
  let lastDraw = 0;
  (function loop(now) {
    requestAnimationFrame(loop);
    if (!el.isConnected || !el.getClientRects().length) return;
    if (!moving && now - lastDraw < 90) return;
    lastDraw = now;
    frame(now);
  })(0);

  return {
    // list: [{ id, name, color, score, looks: [look…], more, me, tag }]
    update(list, opts = {}) {
      last = list;
      const n = Math.max(1, list.length);
      const w = box.clientWidth || el.clientWidth || 600;
      // balloons never take more than 45% of the sky, so there is always room to climb
      const H = sky.clientHeight || 280;
      const bw = Math.round(Math.max(24, Math.min(opts.big ? 72 : 60, (w / n) * 0.74, (H * 0.45 - 36) / 2.1)));
      el.style.setProperty("--bw", bw + "px");
      // room for the name, score, "(you)" and, on a team balloon, who is on it
      bh = bw * 2.1 + 46 + (list.some((b) => b.members) ? 34 : 0);
      el.classList.toggle("crowded", w / n < 70);
      el.classList.toggle("teams", list.some((b) => b.members));
      const scores = list.map((b) => b.score);
      const top = Math.max(0, ...scores), low = Math.min(...scores, top);
      for (const [id, node] of nodes) if (!list.some((b) => b.id === id)) { node.remove(); nodes.delete(id); }
      let changed = false;
      list.forEach((b, i) => {
        const node = nodes.get(b.id) || make(b);
        if (!finished) {
          node.style.left = ((i + 0.5) / n) * 100 + "%";
          if (b.score !== node._to) {
            if (b.score > node._to && !opts.still) lift(node);
            node._from = node._s; node._to = b.score; changed = true;
          }
          node.classList.toggle("lead", top > 0 && b.score === top);
        }
        node.classList.toggle("me", !!b.me);
        if (node.dataset.col !== b.color) { node.dataset.col = b.color; node.querySelector(".env").innerHTML = balloonSVG(b.color); }
        const heads = b.looks.map((l) => `${l.c}.${l.t}`).join() + "|" + (b.more || 0);
        if (node.dataset.heads !== heads) {
          node.dataset.heads = heads;
          node.querySelector(".heads").innerHTML = b.looks.map((l) => stumpy(l, "happy")).join("") + (b.more > 0 ? `<em>+${b.more}</em>` : "");
        }
        node.querySelector(".lbl b").textContent = b.name;
        node.querySelector(".lbl small").textContent = fmt(b.score);
        const mem = node.querySelector(".mem");
        mem.textContent = b.members || ""; mem.hidden = !b.members;
        node.querySelector(".tag").innerHTML = b.tag ?? "";
        node.querySelector(".tag").hidden = b.tag == null || b.tag === "";
        // a "+500" floats off the balloon when its score goes up
        const was = node.dataset.score === undefined ? null : +node.dataset.score;
        if (was !== null && b.score > was && !opts.quiet) {
          const p = node.querySelector(".plus");
          p.textContent = "+" + fmt(b.score - was);
          p.classList.remove("go"); void p.offsetWidth; p.classList.add("go");
        }
        node.dataset.score = b.score;
      });
      if (finished) return;
      // the new view: lowest balloon at the bottom, highest at the top, never squeezed below MIN_SPAN points
      const span = Math.max(top - low, MIN_SPAN * 0.75);
      const want = { low, top: low + span / 0.75 };
      if (changed || want.low !== camTo.low || want.top !== camTo.top) {
        camFrom = { ...cam }; camTo = want; t0 = performance.now(); moving = true;
        // the very first view, or a quiet update, just jumps there
        if (opts.still) { cam = { ...want }; for (const node of nodes.values()) node._s = node._from = node._to; moving = false; }
      }
      frame(performance.now());
    },
    // the end of a game: everyone outside the top 3 crashes (with 3 or fewer, just last place does),
    // and the rest line up in the sky as a podium, the winner in the middle
    finish() {
      if (finished || !last.length) return;
      finished = true;
      el.classList.remove("live");
      const place = (b) => 1 + last.filter((o) => o.score > b.score).length;
      const ranked = [...last].sort((a, b) => b.score - a.score);
      const n = ranked.length, lastPlace = place(ranked[n - 1]);
      const keep = ranked.filter((b) => place(b) <= 3 && !(n <= 3 && n > 1 && place(b) === lastPlace && lastPlace > 1)).slice(0, 3);
      const SLOT = [{ x: 50, y: 0.86 }, { x: 25, y: 0.64 }, { x: 75, y: 0.46 }];
      ranked.forEach((b) => {
        const node = nodes.get(b.id);
        if (!node) return;
        const i = keep.indexOf(b);
        node.classList.remove("rise", "lead");
        // hand the height over to the stylesheet so the podium and the crashes can glide from here
        const from = node.style.bottom;
        node.style.setProperty("--y", i < 0 ? "0" : String(SLOT[i].y));
        node.style.bottom = from;
        void node.offsetWidth;
        node.style.removeProperty("bottom");
        if (i < 0) { node.classList.add("crash"); return; }
        const pl = place(b);
        node.classList.add("podi", "podi" + (i + 1));
        node.classList.toggle("winner", pl === 1);
        node.classList.toggle("lead", pl === 1);
        node.querySelector(".rank").textContent = ORD[pl] || "";
        node.style.left = SLOT[i].x + "%";
      });
    },
    // start over, everyone back on the ground
    reset() {
      box.innerHTML = ""; nodes = new Map(); last = []; finished = false; el.classList.add("live");
      cam = { low: 0, top: MIN_SPAN }; camFrom = { ...cam }; camTo = { ...cam }; moving = false;
    },
  };
}
