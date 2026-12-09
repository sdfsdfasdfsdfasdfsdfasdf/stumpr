// The balloon race: every player (or every team) is a hot-air balloon, and the more points you have
// the higher you float. The highest balloon is winning. Balloons keep their place left to right
// so nobody jumps around; only the height changes, and it glides when the scores come in.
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

export function createRace(el) {
  el.innerHTML = `<div class="race-sky"><div class="race-clouds"><i></i><i></i><i></i><i></i></div><div class="race-bals"></div><div class="race-ground"></div></div>`;
  const box = el.querySelector(".race-bals");
  let nodes = new Map();

  function make(b) {
    const node = document.createElement("div");
    node.className = "bal";
    node.style.setProperty("--y", "0");
    node.innerHTML = `<div class="bob" style="animation-delay:${(-Math.random() * 2).toFixed(2)}s">
      <span class="crown">${ico("crown")}</span><span class="win">Winner</span><span class="plus"></span>
      <div class="env"></div><div class="basket"><span class="heads"></span><span class="tag"></span></div>
      <div class="lbl"><b></b><small></small></div></div>`;
    box.append(node);
    nodes.set(b.id, node);
    return node;
  }

  return {
    // list: [{ id, name, color, score, looks: [look…], more, me, tag }]
    update(list, opts = {}) {
      const n = Math.max(1, list.length);
      const w = box.clientWidth || el.clientWidth || 600;
      const bw = Math.round(Math.max(26, Math.min(opts.big ? 72 : 60, (w / n) * 0.74)));
      el.style.setProperty("--bw", bw + "px");
      el.classList.toggle("crowded", w / n < 70);
      const top = Math.max(0, ...list.map((b) => b.score));
      const low = Math.min(0, ...list.map((b) => b.score));
      for (const [id, node] of nodes) if (!list.some((b) => b.id === id)) { node.remove(); nodes.delete(id); }
      list.forEach((b, i) => {
        const node = nodes.get(b.id) || make(b);
        node.style.left = ((i + 0.5) / n) * 100 + "%";
        // height: the leader near the top, nobody at all at the bottom
        node.style.setProperty("--y", top > low ? ((b.score - low) / (top - low)).toFixed(3) : "0");
        node.classList.toggle("lead", top > 0 && b.score === top);
        node.classList.toggle("me", !!b.me);
        node.classList.toggle("winner", !!opts.winner && top > 0 && b.score === top);
        if (node.dataset.col !== b.color) { node.dataset.col = b.color; node.querySelector(".env").innerHTML = balloonSVG(b.color); }
        const heads = b.looks.map((l) => `${l.c}.${l.t}`).join() + "|" + (b.more || 0);
        if (node.dataset.heads !== heads) {
          node.dataset.heads = heads;
          node.querySelector(".heads").innerHTML = b.looks.map((l) => stumpy(l, "happy")).join("") + (b.more > 0 ? `<em>+${b.more}</em>` : "");
        }
        node.querySelector(".lbl b").textContent = b.name;
        node.querySelector(".lbl small").textContent = fmt(b.score);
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
    },
    // start over, everyone back on the ground
    reset() { box.innerHTML = ""; nodes = new Map(); },
  };
}
