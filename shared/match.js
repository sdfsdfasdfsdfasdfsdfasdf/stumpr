// Turns what someone typed into one of a prompt's answers: ignores case, accents, spaces,
// plurals and small typos, so "Brussel sprouts" and "brusselsprout" both count.
import { PROMPTS, PROMPT_BY_ID } from "./prompts.js";
import { LABELS, NOPES } from "./hints.js";

const SKIP = new Set(["the", "a", "an"]);
const GENERIC = new Set(["tree", "shark", "fish", "bird", "dog", "cat", "flower", "cheese", "color", "colour", "bug", "game", "sauce", "breed", "plant", "fruit", "berry", "planet", "language", "country", "state", "lake", "sea", "ocean", "car", "the", "a", "an", "god", "goddess", "movie", "film", "band", "music", "drink", "juice"]);

function single(w) {
  if (w.length <= 3) return w;
  if (w.endsWith("ies") && w.length > 4) return w.slice(0, -3) + "y";
  if (/(ches|shes|xes|zes|sses|oes)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith("s") && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
  return w;
}

export function words(text) {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ").replace(/\+/g, " plus ").replace(/#/g, " sharp ").replace(/['’`.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim().split(" ").filter(Boolean);
}

export function key(text) {
  const w = words(text);
  while (w.length > 1 && SKIP.has(w[0])) w.shift();
  return w.map(single).join("");
}

// how many single-letter edits (with swaps of neighbours) turn a into b, giving up past max
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = [];
  for (let i = 0; i <= a.length; i++) d.push([i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let low = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2][j - 2] + 1);
      d[i][j] = v;
      if (v < low) low = v;
    }
    if (low > max) return max + 1;
  }
  return d[a.length][b.length];
}

const allowed = (n) => (n <= 4 ? 0 : n <= 7 ? 1 : n <= 11 ? 2 : 3);

const INDEX = new Map();
function index(prompt) {
  let ix = INDEX.get(prompt.id);
  if (ix) return ix;
  const exact = new Map();
  const list = [];
  prompt.answers.forEach((forms, i) => {
    for (const f of forms) {
      const k = key(f);
      if (!k) continue;
      if (!exact.has(k)) exact.set(k, i);
      list.push([k, i]);
    }
  });
  ix = { exact, list };
  INDEX.set(prompt.id, ix);
  return ix;
}

// the answer's position in the prompt's list, or -1
export function find(prompt, text) {
  const ix = index(prompt);
  const k = key(text);
  if (!k) return -1;
  if (ix.exact.has(k)) return ix.exact.get(k);
  // "great white shark", "the dead sea", "the dead sea"
  const w = words(text);
  const cut = w.filter((x) => !GENERIC.has(x) && !GENERIC.has(single(x)));
  if (cut.length && cut.length < w.length) {
    const ck = cut.map(single).join("");
    if (ck.length >= 3 && ix.exact.has(ck)) return ix.exact.get(ck);
  }
  const max = allowed(k.length);
  if (!max) return -1;
  let best = -1, bestD = max + 1;
  for (const [ak, i] of ix.list) {
    if (Math.min(ak.length, k.length) < 5 || ak[0] !== k[0]) continue;
    const lim = Math.min(max, allowed(ak.length));
    const d = distance(k, ak, lim);
    if (d > lim) continue;
    if (d < bestD || (d === bestD && i < best)) { bestD = d; best = i; }
  }
  return best;
}

export const firstLetter = (text) => key(text)[0] || "";

/* ---------- why an answer didn't count ---------- */

// words in a question that don't name its category
const STOP = new Set(["name", "a", "an", "the", "of", "or", "and", "something", "that", "with", "in", "on", "at", "to", "is", "it", "you", "your", "youd", "would", "find", "can", "cant", "take", "type", "kind", "famous", "part", "piece", "item", "us"]);
const RULES = new Map();
function rules(id) {
  let r = RULES.get(id);
  if (r) return r;
  r = { words: new Map(), refs: [] };
  for (const rule of (NOPES[id] || "").split(";")) {
    const at = rule.indexOf("=");
    if (at < 0) continue;
    const msg = rule.slice(at + 1).trim();
    for (const w of rule.slice(0, at).split(",")) {
      const t = w.trim();
      if (t.startsWith("@")) r.refs.push([t.slice(1), msg]);
      else if (key(t) && !r.words.has(key(t))) r.words.set(key(t), msg);
    }
  }
  RULES.set(id, r);
  return r;
}

const specific = (label) => /^an? /.test(label) ? `Name a specific ${label.replace(/^an? /, "")}!` : "Name a specific one!";

// a short reason for a wrong answer, or null when we don't know what it is
export function why(prompt, text) {
  const k = key(text);
  if (!k) return null;
  const r = rules(prompt.id);
  if (r.words.has(k)) return r.words.get(k);
  for (const [id, msg] of r.refs) { const p = PROMPT_BY_ID[id]; if (p && index(p).exact.has(k)) return msg; }
  const mine = LABELS[prompt.id];
  // the category itself: "cat" for "Name a breed of cat", "gift" for "Name something people give as a gift"
  const qw = words(prompt.q).filter((w) => !STOP.has(w)).map(single);
  if (!mine) return qw.length && k === qw.at(-1) ? "Too general. Name a specific one!" : null;
  if (qw.includes(k) || k === qw.join("")) return `Too general. ${specific(mine)}`;
  // something from another topic: "Paris" for "Name a country". Same pack first, then the broadest topic,
  // so a dog is "an animal" rather than "a farm animal"
  let best = null;
  for (const p of PROMPTS) {
    if (p.id === prompt.id || !LABELS[p.id] || !index(p).exact.has(k)) continue;
    const better = !best || (p.pack === prompt.pack) > (best.pack === prompt.pack) || ((p.pack === prompt.pack) === (best.pack === prompt.pack) && p.answers.length > best.answers.length);
    if (better) best = p;
  }
  return best ? `That's ${LABELS[best.id]}, not ${mine}` : null;
}

// letters that start at least `min` answers of a prompt
export function letters(prompt, min = 5) {
  const n = {};
  for (const forms of prompt.answers) { const l = firstLetter(forms[0]); if (/[a-z]/.test(l)) n[l] = (n[l] || 0) + 1; }
  return Object.keys(n).filter((l) => n[l] >= min);
}

export { PROMPTS };
