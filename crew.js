// The stage floor's little crew: a few ?s wander along the bottom of the screen, stop to
// rack their brains for an obscure answer, and now and then get one.
import { stumpy, COLORS, TOPS } from "./avatar.js?v=9";
import { PROMPTS } from "./shared/prompts.js";

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// a deep-cut answer from a random topic, short enough for a bubble
function deepCut() {
  for (let tries = 0; tries < 20; tries++) {
    const p = PROMPTS[Math.floor(Math.random() * PROMPTS.length)];
    const from = Math.floor(p.answers.length * 0.6);
    const a = p.answers[from + Math.floor(Math.random() * (p.answers.length - from))]?.[0];
    if (a && a.length <= 14) return a;
  }
  return "Zagnut";
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function startCrew(box) {
  if (!box) return;
  const n = innerWidth < 600 ? 3 : 5;
  const used = new Set();
  const crew = [];
  for (let i = 0; i < n; i++) {
    let c; do c = Math.floor(Math.random() * COLORS.length); while (used.has(c) && used.size < COLORS.length);
    used.add(c);
    const el = document.createElement("div");
    el.className = "cw";
    box.append(el);
    const w = {
      el, look: { c, t: Math.random() < 0.6 ? 1 + Math.floor(Math.random() * (TOPS.length - 1)) : 0 },
      x: ((i + 0.5) / n) * innerWidth, to: 0, mood: "", state: "walk",
      wait: 40 + Math.floor(Math.random() * 80), // ticks until the next think
    };
    w.to = w.x;
    crew.push(w);
    face(w, "happy");
    place(w);
  }

  function face(w, mood) {
    if (w.mood === mood) return;
    w.mood = mood;
    const bub = w.el.querySelector(".bub");
    w.el.innerHTML = stumpy(w.look, mood);
    if (bub) w.el.append(bub);
  }
  function say(w, html, cls = "") {
    w.el.querySelector(".bub")?.remove();
    if (!html) return;
    const b = document.createElement("span");
    b.className = "bub " + cls;
    b.innerHTML = html;
    w.el.append(b);
  }
  function place(w) { w.el.style.transform = `translateX(${Math.round(w.x / 4) * 4}px)`; }

  if (still) return;
  let tick = 0;
  setInterval(() => {
    if (document.hidden) return;
    tick++;
    const max = innerWidth - 48;

    for (const w of crew) {
      if (w.state === "walk") {
        if (Math.abs(w.to - w.x) < 4) w.to = 20 + Math.random() * (max - 20);
        w.x += Math.sign(w.to - w.x) * 4;
        w.x = Math.max(0, Math.min(max, w.x));
        w.el.classList.toggle("step", tick % 2 === 0);
        place(w);
        // only one of them thinks out loud at a time
        if (--w.wait <= 0 && !crew.some((o) => o.state !== "walk")) {
          w.state = "think"; w.timer = 24; w.el.classList.remove("step");
          face(w, "think");
          say(w, "…");
        }
      } else if (w.state === "think") {
        w.timer--;
        if (w.timer === 16) say(w, `${esc(deepCut())}?`);
        if (w.timer <= 0) {
          const got = Math.random() < 0.4;
          w.state = got ? "got" : "nope"; w.timer = 10;
          face(w, got ? "wow" : "sad");
          if (got) { say(w, "!", "eureka"); w.el.classList.add("hop"); } else say(w, "");
        }
      } else if (--w.timer <= 0) {
        w.state = "walk"; w.wait = 60 + Math.floor(Math.random() * 120);
        w.el.classList.remove("hop");
        say(w, ""); face(w, "happy");
      }
    }
  }, 125);

  addEventListener("resize", () => { for (const w of crew) { w.x = Math.min(w.x, innerWidth - 48); w.to = Math.min(w.to, innerWidth - 48); place(w); } });
}

// big soft pixel clouds that drift across the sky, slowly enough to notice only now and then
const CLOUD = [
  "........HHHHH...............",
  "......HHWWWWWHH....HHHH.....",
  ".....HWWWWWWWWWH..HWWWWH....",
  "...HHWWWWWWWWWWWHHWWWWWWH...",
  "..HWWWWWWWWWWWWWWWWWWWWWWHH.",
  ".HWWWWWWWWWWWWWWWWWWWWWWWWWH",
  "HWWWWWWWWWWWWWWWWWWWWWWWWWWH",
  "HWWWWWWWWWWWWWWWWWWWWWWWWWH.",
  ".SSWWWWWWWWWWWWWWWWWWWWWSS..",
  "...SSSSSSSSSSSSSSSSSSSSS....",
];
function cloudSvg() {
  let r = "";
  CLOUD.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== ".") r += `<rect x="${x}" y="${y}" width="1" height="1" class="${c}"/>`;
  }));
  return `<svg viewBox="0 0 28 10" shape-rendering="crispEdges">${r}</svg>`;
}
export function startClouds(box) {
  if (!box) return;
  const svg = cloudSvg();
  [[12, 220, 150, -20], [38, 150, 190, -95], [62, 280, 120, -60], [24, 120, 230, -160]].forEach(([top, w, secs, at]) => {
    const c = document.createElement("div");
    c.className = "cloud";
    c.innerHTML = svg;
    c.style.cssText = `top:${top}vh;width:${w}px;animation-duration:${secs}s;animation-delay:${at}s`;
    box.append(c);
  });
}
