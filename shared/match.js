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

// "7" and "seven", "St" and "Saint" are the same word
const SAME = { zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", eleven: "11", twelve: "12", thirteen: "13", fourteen: "14", fifteen: "15", sixteen: "16", seventeen: "17", eighteen: "18", nineteen: "19", twenty: "20", hundred: "100", st: "saint", mt: "mount", ft: "fort" };

export function words(text) {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ").replace(/\+/g, " plus ").replace(/#/g, " sharp ").replace(/['’`.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim().split(" ").filter(Boolean).map((w) => SAME[w] || w);
}

export function key(text) {
  const w = words(text);
  while (w.length > 1 && SKIP.has(w[0])) w.shift();
  return w.map(single).join("");
}

// how many single-letter edits (with swaps of neighbours) turn a into b, giving up past max
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = [], long = Math.min(a.length, b.length) >= 7;
  for (let i = 0; i <= a.length; i++) d.push([i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let low = Infinity;
    for (let j = 1; j <= b.length; j++) {
      // in a long word m and n mixed up is free: they sound alike and sit side by side ("sonbero")
      const c = a[i - 1] === b[j - 1] || (long && (a[i - 1] + b[j - 1] === "mn" || a[i - 1] + b[j - 1] === "nm")) ? 0 : 1;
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

// endings of compound words that make sense on their own: "wood" for Firewood, "fish" for Goldfish
const TAILS = ["wood", "berry", "fish", "bird", "house", "board", "ball", "cake", "bread", "corn", "flower", "boat", "paper", "brush", "stick", "glass", "shell", "stone", "water", "cream", "worm", "seed", "leaf"];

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
  // short forms people really type, made from the list itself: a surname for a person,
  // "Everest" for Mount Everest. Only when they point at one answer and clash with none.
  const extra = new Map();
  const people = PEOPLE.test(prompt.q), place = prompt.pack === "geo" || PLACES.test(prompt.q), chars = /character/i.test(prompt.q);
  prompt.answers.forEach((forms, i) => {
    for (const f of forms) for (const a of shortForms(f, people, place, chars)) {
      const k = key(a);
      if (k.length < 4 || exact.has(k)) continue;
      const e = extra.get(k);
      if (!e) extra.set(k, i);
      else if (e !== i) extra.set(k, -1);
    }
  });
  for (const [k, i] of extra) if (i >= 0) { exact.set(k, i); list.push([k, i]); }
  // the end of a longer answer counts as that answer: "wood" for Firewood, "peel" for Banana peel.
  // Only when it isn't an answer of its own and just one answer ends that way ("ball" fits too many).
  // Two kinds of ending: the last word of a two-word answer, and a known compound ending (fire|wood).
  const tail = new Map();
  const add = (t, i) => {
    if (t.length < 4 || exact.has(t)) return;
    const e = tail.get(t);
    if (e === undefined) tail.set(t, i);
    else if (e !== i) tail.set(t, -1);
  };
  prompt.answers.forEach((forms, i) => {
    for (const f of forms) {
      const w = words(f);
      if (w.length === 2) add(single(w[1]), i);
      if (w.length === 1) {
        const k = key(f);
        for (const t of TAILS) if (k.length - t.length >= 3 && k.endsWith(t)) add(t, i);
      }
    }
  });
  for (const [k, i] of tail) if (i >= 0) exact.set(k, i);
  ix = { exact, list };
  INDEX.set(prompt.id, ix);
  return ix;
}

const PEOPLE = /\b(president|player|athlete|scientist|mathematician|leader|figure|first lady|founding|minister|emperor|pharaoh|king or queen|explorer|inventor|composer|philosopher|astronaut|rapper|pop star|chef|ceo|founder|pioneer|author|painter|character|person|activist|spy|pirate|general|woman|native american|singer|actor|detective|villain)\b/i;
const PLACES = /mountain|lake|river|island|desert|volcano|ocean|waterfall|national park|landmark|bay or gulf|canal|peninsula|landform|wonder/i;
const SUFFIX = /^(jr|sr|ii|iii|iv)\.?,?$/i;
const PARTICLE = new Set(["da", "de", "di", "van", "von", "der", "du", "le", "la", "del", "bin", "al"]);
const LEAD = ["mount", "lake", "isle of", "isla", "gulf of", "bay of", "sea of", "the"];
const TRAIL = ["river", "mountains", "mountain", "range", "islands", "island", "isle", "desert", "volcano", "falls", "waterfall", "sea", "ocean", "lake", "bay", "gulf", "canal", "strait", "peninsula", "national park", "glacier"];
// a short form that's only a colour or a direction ("Black" for the Black Sea) says too little
const VAGUE = new Set(["black", "white", "red", "yellow", "blue", "green", "dead", "north", "south", "east", "west", "great", "grand", "big", "little", "new", "old", "salt", "lower", "upper", "central"]);

function shortForms(f, people, place, chars) {
  const out = [];
  if (people || chars) {
    const w = f.split(/\s+/).filter((x) => !SUFFIX.test(x));
    if (w.length >= 2 && /^[A-Z]/.test(w.at(-1))) {
      out.push(w.at(-1));
      if (w.length >= 3 && PARTICLE.has(w.at(-2).toLowerCase())) out.push(w.slice(-2).join(" "));
      if (chars && /^[A-Z]/.test(w[0])) out.push(w[0]);
    }
  }
  if (place) {
    let s = f.toLowerCase().trim();
    for (const l of LEAD) if (s.startsWith(l + " ")) { s = s.slice(l.length + 1); break; }
    for (const t of TRAIL) if (s.endsWith(" " + t)) { s = s.slice(0, -t.length - 1); break; }
    if (s !== f.toLowerCase().trim() && !VAGUE.has(s)) out.push(s);
  }
  return out;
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

/* ---------- lucky autocorrect ---------- */

// how alike two keys look, 0 to 1, weighting a shared start (Jaro-Winkler)
function alike(a, b) {
  const win = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const ma = new Array(a.length).fill(false), mb = new Array(b.length).fill(false);
  let m = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = Math.max(0, i - win); j < Math.min(b.length, i + win + 1); j++) {
      if (mb[j] || a[i] !== b[j]) continue;
      ma[i] = mb[j] = true; m++; break;
    }
  }
  if (!m) return 0;
  let t = 0, j = 0;
  for (let i = 0; i < a.length; i++) {
    if (!ma[i]) continue;
    while (!mb[j]) j++;
    if (a[i] !== b[j]) t++;
    j++;
  }
  const jaro = (m / a.length + m / b.length + (m - t / 2) / m) / 3;
  let p = 0;
  while (p < 4 && a[p] && a[p] === b[p]) p++;
  return jaro + p * 0.1 * (1 - jaro);
}

// share of neighbouring letter pairs two keys have in common, 0 to 1
function pairs(a, b) {
  const bag = new Map();
  for (let i = 0; i < a.length - 1; i++) { const p = a.slice(i, i + 2); bag.set(p, (bag.get(p) || 0) + 1); }
  let n = 0;
  for (let i = 0; i < b.length - 1; i++) { const p = b.slice(i, i + 2); if (bag.get(p) > 0) { bag.set(p, bag.get(p) - 1); n++; } }
  return (2 * n) / (a.length + b.length - 2);
}

// autocorrect for a miss: very forgiving on purpose. First the careful typo check ("greeby" for
// Green Bay), then bolder guesses, each picking the most common answer that fits:
// the start of an answer ("fishing" for Fishing license), any word of one ("license"), an answer
// inside what you typed ("my fishing rod"), a word you didn't finish ("fishi"), a typo in one word
// of a longer answer ("fishng"), and finally a looser typo check. skip: answers you already have.
export function lucky(prompt, text, skip = []) {
  const k = key(text);
  if (k.length < 3) return -1;
  const ix = index(prompt), no = new Set(skip);
  const ok = (i) => i >= 0 && !no.has(i);
  if (k.length >= 4) {
    const need = k.length <= 5 ? 0.87 : 0.82;
    let best = -1, bestS = need;
    for (const [ak, i] of ix.list) {
      if (!ok(i)) continue;
      const gap = Math.abs(ak.length - k.length);
      if (ak.length < 5 || ak[0] !== k[0] || gap > (k.length <= 5 ? 1 : 3)) continue;
      if (gap >= 2 && (ak.startsWith(k) || k.startsWith(ak))) continue;
      if (pairs(k, ak) < 0.5 || distance(k, ak, Math.floor(Math.max(k.length, ak.length) * 0.4)) > Math.floor(Math.max(k.length, ak.length) * 0.4)) continue;
      const s = alike(k, ak);
      if (s > bestS || (s === bestS && best >= 0 && i < best)) { bestS = s; best = i; }
    }
    if (best >= 0) return best;
  }
  // the bold guesses look at every answer's words
  const tw = words(text).filter((w) => !SKIP.has(w)).map(single);
  if (!tw.length) return -1;
  const forms = ix.words ||= prompt.answers.flatMap((fs, i) => fs.map((f) => [words(f).filter((w) => !SKIP.has(w)).map(single), i]));
  const first = (test) => { let b = -1; for (const [w, i] of forms) if (ok(i) && (b < 0 || i < b) && test(w)) b = i; return b; };
  const seq = (big, small, at) => small.every((w, j) => big[at + j] === w);
  const inside = (big, small) => { for (let a = 0; a + small.length <= big.length; a++) if (seq(big, small, a)) return true; return false; };
  const long = tw.join("").length >= 4;
  let i;
  // what you typed is how an answer starts
  if ((i = first((w) => w.length > tw.length && seq(w, tw, 0))) >= 0) return i;
  // what you typed is a whole word (or words) somewhere in an answer
  if (long && (i = first((w) => w.length > tw.length && inside(w, tw))) >= 0) return i;
  // an answer sits inside what you typed: the longest one wins
  { let b = -1, bl = 0; for (const [w, j] of forms) { const l = w.join("").length; if (ok(j) && w.length < tw.length && l >= 4 && inside(tw, w) && (l > bl || (l === bl && j < b))) { b = j; bl = l; } } if (b >= 0) return b; }
  // the last word isn't finished yet: "fishi", "chocolate ch"
  const last = tw.at(-1), head = tw.slice(0, -1);
  if (k.length >= 4 && last.length >= 3 && (i = first((w) => w.length >= tw.length && seq(w, head, 0) && w[head.length].startsWith(last) && w[head.length] !== last)) >= 0) return i;
  // a typo in one word of a longer answer: "fishng" for Fishing license
  if (tw.length === 1 && last.length >= 5) {
    const lim = last.length >= 8 ? 2 : 1;
    let b = -1, bd = lim + 1;
    for (const [w, j] of forms) {
      if (!ok(j) || w.length < 2) continue;
      for (const x of w) { if (x.length < 5) continue; const d = distance(last, x, lim); if (d < bd || (d === bd && j < b)) { bd = d; b = j; } }
    }
    if (b >= 0) return b;
  }
  // last of all, a looser typo check on the whole thing
  if (k.length >= 5) {
    const lim = Math.max(1, Math.round(k.length * 0.3));
    let b = -1, bd = lim + 1;
    for (const [ak, j] of ix.list) {
      if (!ok(j) || ak.length < 4 || pairs(k, ak) < 0.3) continue;
      const d = distance(k, ak, lim);
      if (d < bd || (d === bd && j < b)) { bd = d; b = j; }
    }
    if (b >= 0) return b;
  }
  return -1;
}
