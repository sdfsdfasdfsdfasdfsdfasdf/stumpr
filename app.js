import { Room, freshState, dailyNumber, LOOKS, TEAM_NAMES } from "./shared/room.js";
import { PACKS, TIERS, PROMPTS } from "./shared/prompts.js";
import { createMusic } from "./music.js?v=12";
import { stumpy, COLORS, TOPS } from "./avatar.js?v=9";
import { startStage, SCENE_NAMES } from "./stage.js?v=8";
import { createAmbience } from "./ambience.js?v=2";
import { ACHIEVEMENTS, stats, done, doneCount, lockFor, record } from "./achievements.js?v=8";
import { ico } from "./icons.js?v=1";
import { createRace, balloonSVG, TEAM_COLORS } from "./race.js?v=7";

const params = new URLSearchParams(location.search);
const API = params.get("api") || "https://api.stumpr.party";
const offline = params.has("local");
const $ = (id) => document.getElementById(id);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => Number(n || 0).toLocaleString("en-US");
const store = (s, k, v) => { try { if (v === undefined) return s.getItem(k); s.setItem(k, v); } catch {} return null; };
const TIER_EMOJI = ["⬜", "🟩", "🟦", "🟪", "🟨"];

const token = store(localStorage, "stumpr.token") || (() => { const t = crypto.getRandomValues(new Uint32Array(4)).join("-"); store(localStorage, "stumpr.token", t); return t; })();
let look = (() => { try { const l = JSON.parse(store(localStorage, "stumpr.look")); if (l && l.c >= 0 && l.t >= 0) return l; } catch {} return { c: Math.floor(Math.random() * 6), t: [0, 1, 3, 8][Math.floor(Math.random() * 4)] }; })();
// questions you have had, in any room, so the next game picks new ones
let seen = (() => { try { const s = JSON.parse(store(localStorage, "stumpr.seen")); return Array.isArray(s) ? s : []; } catch { return []; } })();
const saw = (pid) => { if (!pid || seen.at(-1) === pid) return; seen = [...seen.filter((x) => x !== pid), pid].slice(-150); store(localStorage, "stumpr.seen", JSON.stringify(seen)); };
store(localStorage, "stumpr.look", JSON.stringify(look));

/* ---------- little things ---------- */

// a short message at the top; give an icon name to put one of our pixel icons in front
function toast(text, icon) {
  const t = $("toast");
  t.innerHTML = (icon ? ico(icon) + " " : "") + esc(text); t.classList.add("on");
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), 2600);
}
// icons placed in the page itself
$$("[data-ico]").forEach((e) => (e.innerHTML = ico(e.dataset.ico)));

// the background: small crisp "?" glyphs in the game's colours, plus twinkling pixel stars
const SKY = ["#ffd23f", "#ff4f9a", "#38b6ff", "#3ddc97", "#9b6bff"];
for (let i = 0; i < 26; i++) {
  const s = document.createElement("b");
  s.style.left = Math.random() * 100 + "vw"; s.style.top = Math.random() * 100 + "vh";
  s.style.animationDelay = -Math.random() * 3 + "s"; s.style.animationDuration = 1.6 + Math.random() * 2.4 + "s";
  $("sky").append(s);
}
for (let i = 0; i < 18; i++) {
  const f = document.createElement("i");
  f.textContent = i % 5 === 4 ? "!" : "?";
  f.style.left = Math.random() * 96 + "vw"; f.style.top = Math.random() * 92 + "vh";
  f.style.fontSize = [16, 24, 32, 40][i % 4] + "px"; f.style.color = SKY[i % SKY.length];
  f.style.setProperty("--d", 7 + Math.random() * 8 + "s"); f.style.setProperty("--w", -Math.random() * 8 + "s");
  f.style.setProperty("--x", Math.random() * 60 - 30 + "px"); f.style.setProperty("--y", Math.random() * 60 - 30 + "px"); f.style.setProperty("--r", Math.random() * 30 - 15 + "deg");
  $("sky").append(f);
}

// rain in the den, a crackling fire at camp: along with the music, on or off together
const amb = createAmbience(() => actx);
// the background: the den unless picked from the footer (remembered); a ?bg= link still wins for that visit
const BG_LABEL = { stage: "Stage", city: "City", camp: "Campfire", den: "Den", sunset: "Sunset" };
let bg = new URLSearchParams(location.search).get("bg");
if (!SCENE_NAMES.includes(bg)) bg = SCENE_NAMES.includes(store(localStorage, "stumpr.bg")) ? store(localStorage, "stumpr.bg") : "den";
function setBg(name) { bg = name; startStage($("set"), bg); amb.scene(bg); $("bg").textContent = "Background: " + BG_LABEL[bg]; }
$("bg").onclick = () => { setBg(SCENE_NAMES[(SCENE_NAMES.indexOf(bg) + 1) % SCENE_NAMES.length]); store(localStorage, "stumpr.bg", bg); };
setBg(bg);

function confetti(n = 120) {
  const cols = ["#ffd23f", "#3ddc97", "#ff4f9a", "#38b6ff", "#9b6bff", "#fffaf2"];
  for (let i = 0; i < n; i++) {
    const c = document.createElement("i");
    c.style.left = Math.random() * 100 + "vw"; c.style.background = cols[i % cols.length];
    c.style.setProperty("--x", Math.random() * 40 - 20 + "vw"); c.style.setProperty("--r", Math.random() * 1400 + "deg");
    c.style.animationDuration = 2.2 + Math.random() * 2 + "s"; c.style.animationDelay = Math.random() * 0.6 + "s";
    $("fx").append(c); setTimeout(() => c.remove(), 5000);
  }
}

/* ---------- little rewards: keys, answers and clicks all answer back, even with the sound off ---------- */
const kick = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
function puff(el, n, col, up = 20) {
  const r = el.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const s = document.createElement("div"), a = Math.random() * Math.PI * 2, d = 24 + Math.random() * 46;
    s.className = "spark mini"; s.style.setProperty("--c", col);
    s.style.left = r.left + r.width * (0.15 + Math.random() * 0.7) + "px"; s.style.top = r.top + r.height / 2 + "px";
    s.style.setProperty("--dx", Math.cos(a) * d + "px"); s.style.setProperty("--dy", Math.sin(a) * d - up + "px");
    $("fx").append(s); setTimeout(() => s.remove(), 1000);
  }
}
document.body.insertAdjacentHTML("beforeend", "<div id=\"lowEdge\"></div>");
$("ansInput").addEventListener("input", () => kick($("ansInput"), "tap"));
document.addEventListener("pointerdown", (e) => { const b = e.target.closest?.(".btn, .mode"); if (b && !b.disabled) puff(b, 5, "#ffd23f", 30); });

// a rare answer: the rarer it is, the bigger the show. mini is the quicker version for rounds where
// you keep typing (it sits higher up and clears sooner so it never gets in the way)
const TIER_COLOR = ["#cfc6e6", "#6ff0b0", "#7cc0ff", "#d3a6ff", "#ffd23f"];
function rarityBurst(tier, word, pts, typed, mini = false) {
  const fx = $("fx"), c = TIER_COLOR[tier], life = mini ? 1700 : 2600;
  const add = (cls, html = "", ms = life) => { const d = document.createElement("div"); d.className = cls; d.style.setProperty("--c", c); d.innerHTML = html; fx.append(d); setTimeout(() => d.remove(), ms); return d; };
  if (tier >= 3) { add("flash", "", 600); add("glow", "", tier === 4 ? 2400 : 1500); }
  if (tier >= 3 && !(mini && tier === 3)) add("rays" + (tier === 3 ? " r3" : "") + (mini ? " mini" : ""), "", life);
  // the tier name hops in letter by letter
  const name = TIERS[tier].name.toUpperCase() + "!".repeat(Math.max(0, tier - 1));
  const title = tier >= 3 ? [...name].map((ch, i) => `<span class="ch" style="animation-delay:${(i * 0.05).toFixed(2)}s">${ch}</span>`).join("") : esc(name);
  add(`burst b${tier}${mini ? " mini" : ""}`, `<span class="bt">${title}</span><b>${esc(word)}</b><em>+${fmt(pts)}</em>${typed ? `<span class="lk"><s>${esc(typed)}</s> Did you mean ${esc(word)}?</span>` : ""}`);
  const sparks = [0, 0, 10, 24, 44][tier] * (mini ? 0.6 : 1);
  for (let i = 0; i < sparks; i++) {
    const s = add("spark" + (mini ? " mini" : ""), "", 1000), a = (i / sparks) * Math.PI * 2, r = 90 + Math.random() * (tier * 60);
    s.style.setProperty("--dx", Math.cos(a) * r + "px"); s.style.setProperty("--dy", Math.sin(a) * r + "px");
    if (tier === 4) s.style.background = TIER_COLOR[i % 5];
  }
  if (tier >= 3) { const g = $("game"); g.classList.remove("quake3", "quake4"); void g.offsetWidth; g.classList.add("quake" + tier); setTimeout(() => g.classList.remove("quake" + tier), 700); }
  if (tier === 4) { confetti(mini ? 90 : 160); setTimeout(() => confetti(60), 500); }
  else if (tier === 3) confetti(mini ? 30 : 50);
}

function floatText(text, el, cls = "") {
  const r = el.getBoundingClientRect();
  const f = document.createElement("div");
  f.className = "float " + cls; f.textContent = text;
  f.style.left = r.left + r.width / 2 - 30 + "px"; f.style.top = r.top + "px";
  $("fx").append(f); setTimeout(() => f.remove(), 1200);
}

// sound: tiny synth blips, nothing to download
let actx = null, muted = store(localStorage, "stumpr.mute") === "1";
function tone(freq, dur = 0.12, type = "sine", vol = 0.12, when = 0) {
  if (muted) return;
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime + when, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur);
  } catch {}
}
// a slide from one pitch to another (the whoosh before a Stumper)
function sweep(f1, f2, dur, type = "sine", vol = 0.05, when = 0) {
  if (muted) return;
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime + when, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur);
  } catch {}
}
// a little bell: a soft note plus a quiet higher ring that fades out, so it chimes instead of beeps
function bell(freq, when = 0, vol = 0.09, dur = 0.55) {
  tone(freq, dur, "sine", vol, when);
  tone(freq * 2.76, dur * 0.45, "sine", vol * 0.22, when);
  tone(freq * 2, dur * 0.3, "triangle", vol * 0.18, when);
}
const sfx = {
  send: () => tone(520, 0.035, "triangle", 0.05),                                   // you pressed Enter
  ok: () => { bell(1047); bell(1319, 0.07, 0.07); },                                 // it counted: ding-ding
  no: () => { tone(220, 0.07, "square", 0.035); tone(165, 0.12, "square", 0.035, 0.07); }, // not on the list: a soft bonk
  tick: () => tone(1200, 0.04, "square", 0.04),
  sec: () => tone(760, 0.025, "square", 0.018),
  go: () => [523, 659, 784].forEach((f, i) => tone(f, 0.14, "triangle", 0.12, i * 0.09)),
  // one bell per tile at the reveal, higher for rarer answers
  tier: (t) => bell([659, 784, 988, 1175, 1568][t] || 784, 0, 0.07, 0.4),
  // your own answer landing: the rarer it is, the longer the run of chimes, and a sparkle on top for the best
  got: (t) => {
    if (t === 4) return sfx.stumper();
    if (t === 3) return sfx.rare();
    [784, 988, 1175].slice(0, (t ?? 0) + 1).forEach((f, i) => bell(f, i * 0.075, 0.08));
  },
  // Rare: a quick run up two octaves and a shimmer on top
  rare: () => {
    [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => bell(f, i * 0.055, 0.08, 0.5));
    [3136, 3951, 4699, 3951, 4699].forEach((f, i) => tone(f, 0.1, "sine", 0.03, 0.36 + i * 0.06));
  },
  // Stumper: a whoosh up, a boom, a big bright chord, then sparkles falling
  stumper: () => {
    sweep(180, 1400, 0.35, "sawtooth", 0.04);
    tone(70, 0.5, "sine", 0.22, 0.33);
    [523, 659, 784, 1047, 1319].forEach((f) => { bell(f, 0.35, 0.07, 1.1); tone(f, 0.6, "square", 0.012, 0.35); });
    [4186, 3520, 3136, 2637, 3136, 3951, 4699].forEach((f, i) => tone(f, 0.14, "sine", 0.035, 0.6 + i * 0.07));
    [1047, 1319, 1568, 2093].forEach((f, i) => bell(f, 1.15 + i * 0.09, 0.06, 0.6));
  },
  lock: () => { bell(784); bell(988, 0.02, 0.06); bell(1175, 0.04, 0.06); },          // one-answer round: locked in
  join: () => { bell(1319, 0, 0.05, 0.35); bell(1760, 0.09, 0.05, 0.45); },            // someone joined the room
  win: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.2, "triangle", 0.12, i * 0.12)),
};
function setMute(m) { muted = m; store(localStorage, "stumpr.mute", m ? "1" : "0"); $("sound").textContent = "Sound: " + (m ? "off" : "on"); }
$("sound").onclick = () => setMute(!muted);
setMute(muted);

// background music: on unless you've turned it off; browsers only let it start after a click or key
const music = createMusic(() => actx);
let musicOn = store(localStorage, "stumpr.music") !== "0";
function setMusic(m) {
  musicOn = m; store(localStorage, "stumpr.music", m ? "1" : "0");
  $("music").textContent = "Music: " + (m ? "on" : "off");
  $("musicFab").classList.toggle("off", !m);
  if (m && actx) { music.start(); amb.start(); } else if (!m) { music.stop(); amb.stop(); }
}
$("music").onclick = $("musicFab").onclick = () => setMusic(!musicOn);
setMusic(musicOn);

/* ---------- connections: the server, or the same rules run inside this page ---------- */

let link = null, view = null, prev = null, endsAt = 0, startsAt = 0, span = 0, kindNow = null;

function serverLink(code, create, name) {
  let ws, tries = 0, done = false, ping, joined = false;
  const open = () => {
    ws = new WebSocket(`${API.replace(/^http/, "ws")}/ws?room=${code}`);
    ws.onopen = () => {
      ws.send(JSON.stringify({ t: "join", token, name, create, look, seen }));
      ping = setInterval(() => ws.readyState === 1 && ws.send('{"t":"ping"}'), 25000);
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === "state") { joined = true; tries = 0; render(m.state); }
      else if (m.t === "error" && m.text?.[0] === "?") suggest(m.text.slice(1));
      else if (m.t === "error") { toast(m.text); if (view?.phase === "play") { $("ansForm").classList.add("shake"); setTimeout(() => $("ansForm").classList.remove("shake"), 300); } }
      else if (m.t === "gone") { done = true; goHome(); toast(m.text); }
    };
    ws.onclose = () => {
      clearInterval(ping);
      if (done) return;
      if (++tries > (joined ? 8 : 2)) { goHome(); return toast("Can't reach the server. Try Play with bots."); }
      if (joined) toast("Reconnecting…");
      setTimeout(() => !done && open(), 600 * tries);
    };
  };
  open();
  return {
    send: (m) => ws.readyState === 1 && ws.send(JSON.stringify(m)),
    close: () => { done = true; clearInterval(ping); try { ws.close(); } catch {} },
  };
}

function localLink(kind, name, bots = true) {
  const room = new Room(freshState(kind === "daily" ? "DAILY" : "SOLO", kind, Date.now()));
  room.s.autoBots = bots; // a party starts empty: bots only when you add them
  let me = null, timer, done = false;
  const update = () => {
    if (done) return;
    render(room.view(me, Date.now()));
    clearTimeout(timer);
    const next = room.nextWake();
    if (next) timer = setTimeout(() => { room.tick(Date.now()); update(); }, Math.max(30, next - Date.now()));
  };
  me = room.join(token, name, Date.now(), look, seen).id;
  setTimeout(update);
  return {
    send: (m) => {
      const err = room.handle(me, m, Date.now());
      if (err?.[0] === "?") suggest(err.slice(1));
      else if (err) { toast(err); if (m.t === "ans") { $("ansForm").classList.add("shake"); setTimeout(() => $("ansForm").classList.remove("shake"), 300); } }
      if (m.t === "leave") return;
      update();
    },
    close: () => { done = true; clearTimeout(timer); },
  };
}

const send = (m) => link && link.send(m);

/* ---------- home ---------- */

const myName = () => $("name").value.trim().slice(0, 16) || "Player";
$("name").value = store(localStorage, "stumpr.name") || "";
$("name").oninput = () => store(localStorage, "stumpr.name", $("name").value.trim());
const drawMe = () => {};
drawMe();

$("tierLegend").innerHTML = TIERS.map((t, i) => `<div class="tier t${i}"><b>${t.name}</b>${fmt(t.pts)}</div>`).join("") + `<div class="tier shared"><b>Shared ×3</b>÷ 3</div>`;
const day = dailyNumber(Date.now());
$("dailyNo").innerHTML = `#${day}` + (store(localStorage, "stumpr.daily." + day) ? " · played ✓" : "") + (stats().streak > 1 && stats().lastDaily >= day - 1 ? ` · ${ico("fire")}${stats().streak}` : "");

function needName() {
  if ($("name").value.trim()) return false;
  $("name").focus(); toast("Pick a name first!"); return true;
}

async function api(path) {
  const r = await fetch(API + path, { cache: "no-store" });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

function enter(l, kind) {
  if (link) link.close();
  link = l; kindNow = kind; view = null; prev = null; bubbleN = null;
}

async function goServer(getCode, create) {
  // no server (or ?local): a party becomes a room on this device that starts with no bots
  if (offline) return goLocal("solo", !create);
  try {
    const code = await getCode();
    enter(serverLink(code, create, myName()), "server");
    history.replaceState(null, "", "?r=" + code);
  } catch { if (create) { toast("Can't reach the server, so this party is just on this device."); goLocal("solo", false); } else toast("Can't reach the server right now. Try Play with bots!"); }
}
function goLocal(kind, bots = true) {
  enter(localLink(kind, myName(), bots), kind);
  history.replaceState(null, "", location.pathname + (offline ? "?local" : ""));
}

$("quick").onclick = () => !needName() && goServer(async () => (await api("/quick")).code, false);
$("create").onclick = () => !needName() && goServer(async () => (await api("/new")).code, true);
$("solo").onclick = () => !needName() && goLocal("solo");
$("daily").onclick = () => {
  if (needName()) return;
  const saved = store(localStorage, "stumpr.daily." + day);
  if (saved) return showDailyDone(JSON.parse(saved));
  dailyLog = [];
  goLocal("daily");
};
$("joinForm").onsubmit = (e) => {
  e.preventDefault();
  const code = $("code").value.trim().toUpperCase();
  if (!/^[A-Z]{5,6}$/.test(code)) return toast("Room codes are 5 or 6 letters.");
  if (!needName()) goServer(async () => code, false);
};
$("find").onclick = async () => {
  if (needName()) return;
  modal(`<h2>Open rooms</h2><div class="roomlist" id="roomList"><p class="note">Looking…</p></div>`);
  try {
    const { open } = await api("/rooms");
    $("roomList").innerHTML = open.length ? open.map((r) => `<button data-code="${r.code}"><span><b>${esc(r.name || "A room")}'s room</b><small>${ico((MODES[r.mode] || MODES.one).icon)} ${(MODES[r.mode] || MODES.one).name} · ${esc(PACKS[r.pack]?.name || "")} · ${r.waiting ? "waiting to start" : "mid-game, join in"}</small></span><span>${ico("people")} ${r.count}</span></button>`).join("")
      : `<div class="noroom"><p>No open rooms right now.</p><p class="note">Jump into quick play, or start a room and invite your friends.</p><div class="row"><button class="btn go" data-go="quick" type="button">▶ Quick play</button><button class="btn" data-go="create" type="button">${ico("balloon")} Make a room</button></div></div>`;
    $$("#roomList [data-code]").forEach((b) => (b.onclick = () => { closeModal(); goServer(async () => b.dataset.code, false); }));
    // the room-card look is for rooms only, so the two buttons keep their own colours
    $("roomList").classList.toggle("roomlist", open.length > 0);
    $$("#roomList [data-go]").forEach((b) => (b.onclick = () => { closeModal(); $(b.dataset.go).click(); }));
  } catch { $("roomList").innerHTML = `<p class="note">Can't reach the server right now.</p>`; }
};

// no live player counts on the home screen: a quiet hour would make the game look empty

// a hidden one: double-click the wall clock (Den backdrop) for how many people play
document.addEventListener("dblclick", async (e) => {
  const at = $("set").dataset.clock?.split(",").map(Number);
  if (!at || Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 40) return;
  modal(`<h2>Stumpr stats</h2><p class="note">Counting…</p>`);
  try {
    const s = await (await fetch(API + "/stats")).json();
    const row = (n, label) => `<div class="statrow"><b>${fmt(n)}</b><span>${label}</span></div>`;
    $("modalBody").innerHTML = `<h2>Stumpr stats</h2>${row(s.total, "people have played")}${row(s.today, "played today")}${row(s.online, "playing online right now")}<p class="note">Counted since ${esc(s.since)}. Bots games count too; online right now is people in online rooms.</p>`;
  } catch { $("modalBody").innerHTML = `<h2>Stumpr stats</h2><p class="note">Can't reach the server right now.</p>`; }
});
// tell the server once a day that this device played (a random id, nothing else), for those counts
function countMe() {
  const day = new Date().toISOString().slice(0, 10);
  if (store(localStorage, "stumpr.seenDay") === day) return;
  let id = store(localStorage, "stumpr.anon");
  if (!/^[a-z0-9]{16}$/.test(id || "")) { id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join(""); store(localStorage, "stumpr.anon", id); }
  fetch(API + "/seen", { method: "POST", body: JSON.stringify({ id }) }).then((r) => { if (r.ok) store(localStorage, "stumpr.seenDay", day); }).catch(() => {});
}

/* ---------- popups ---------- */

function modal(html) { $("modalBody").innerHTML = html; $("modal").hidden = false; }
function closeModal() { $("modal").hidden = true; }
$("modalX").onclick = closeModal;
$("modal").onclick = (e) => { if (e.target === $("modal")) closeModal(); };
addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
  // Enter moves things along when you are not typing: next round, or play again
  if (e.key !== "Enter" || e.repeat || !$("modal").hidden || /INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement?.tagName || "")) return;
  const btn = view?.phase === "reveal" ? $("nextBtn") : view?.phase === "podium" ? $("againBtn") : null;
  if (btn && !btn.hidden && !btn.disabled && btn.offsetParent) { e.preventDefault(); btn.click(); }
});

function customise() {
  const draw = () => {
    const lockC = (i) => lockFor("c", i), lockT = (i) => lockFor("t", i);
    modal(`<h2>Your look</h2><div class="preview">${stumpy(look, "wow")}</div>
      <b>Colour</b><div class="swatches">${COLORS.map((c, i) => `<button style="background:${c}" data-c="${i}" class="${i === look.c ? "on" : ""} ${lockC(i) ? "locked" : ""}" title="${lockC(i) ? "Locked: " + esc(lockC(i).how) : "Colour"}" aria-label="Colour ${i + 1}${lockC(i) ? ", locked" : ""}"></button>`).join("")}</div>
      <b>Top</b><div class="picker">${TOPS.map((n, i) => `<button data-t="${i}" class="${i === look.t ? "on" : ""} ${lockT(i) ? "locked" : ""}" title="${lockT(i) ? "Locked: " + esc(lockT(i).how) : n}">${stumpy({ c: look.c, t: i })}${lockT(i) ? `<span class="lock">${ico("lock")}</span>` : ""}</button>`).join("")}</div>
      <p class="note">${ico("lock")} Locked pieces unlock with achievements. Tap one to see how.</p>
      <button class="btn go" id="lookDone" type="button" style="width:100%">Looking good</button>`);
    $$("#modalBody [data-c]").forEach((b) => (b.onclick = () => { const l = lockC(+b.dataset.c); if (l) return toast(`${l.name}: ${l.how}`, "lock"); look = { ...look, c: +b.dataset.c }; save(); draw(); }));
    $$("#modalBody [data-t]").forEach((b) => (b.onclick = () => { const l = lockT(+b.dataset.t); if (l) return toast(`${l.name}: ${l.how}`, "lock"); look = { ...look, t: +b.dataset.t }; save(); draw(); }));
    $("lookDone").onclick = closeModal;
  };
  const save = () => { store(localStorage, "stumpr.look", JSON.stringify(look)); drawMe(); send({ t: "look", look }); };
  draw();
}
$("customise").onclick = customise;

/* ---------- achievements ---------- */

const showAchCount = () => { $("achCount").textContent = `${doneCount()}/${ACHIEVEMENTS.length}`; };
showAchCount();
function celebrate(fresh) {
  if (!fresh.length) return;
  showAchCount();
  fresh.forEach((a, i) => setTimeout(() => {
    const prize = a.gives.t !== undefined ? TOPS[a.gives.t] : "a new colour";
    toast(`Achievement: ${a.name} · unlocked ${prize}`, "trophy"); confetti(70); sfx.win();
  }, 1400 + i * 2800));
}
$("achBtn").onclick = () => {
  const s = stats();
  modal(`<h2>${ico("trophy")} Achievements</h2><p class="note">Saved on this device. Each one unlocks something to wear.</p><div class="achs">${ACHIEVEMENTS.map((a) => {
    const [have, need] = a.need(s), ok = have >= need;
    const prize = a.gives.t !== undefined ? stumpy({ c: look.c, t: a.gives.t }) : stumpy({ c: a.gives.c, t: look.t });
    return `<div class="ach ${ok ? "ok" : ""}"><div class="prize">${prize}</div><div><b>${ico(ok ? "check" : "lock")} ${esc(a.name)}</b><small>${esc(a.how)}</small>${ok ? "" : `<i style="--p:${Math.min(1, have / need)}"></i><small>${fmt(Math.min(have, need))} / ${fmt(need)}</small>`}</div></div>`;
  }).join("")}</div>`);
};

$("howBtn").onclick = () => modal(`<h2>${ico("question")} How to play</h2><div class="howto">
  <h3>The idea</h3>
  <p>Everyone gets the same prompt, like <em>“Name a fruit”</em>. Give a right answer that <b>nobody else</b> thinks of. Wrong guesses are free, so keep trying until one counts.</p>
  <h3>Points</h3>
  <div class="howtiers">${TIERS.map((t, i) => `<span class="q${i}">${t.name} <b>${fmt(t.pts)}</b></span>`).join("")}</div>
  <p>The more obvious the answer, the less it's worth. If others said it too, you split the points. Spelled it a bit wrong? We'll ask <em>“Did you mean…?”</em> and count it.</p>
  <h3>Modes</h3>
  ${Object.values(MODES).map((m) => `<div class="howmode"><span>${ico(m.icon)}</span><div><b>${m.name}</b><p>${m.how}</p></div></div>`).join("")}
  <h3>Where to play</h3>
  <ul class="howwhere">
    <li><b>▶ Quick Play</b> drops you into a public game, one already going if there is one.</li>
    <li><b>${ico("puzzle")} Daily</b> is one puzzle a day, the same for everyone.</li>
    <li><b>${ico("robot")} Bots</b> is practice on your own.</li>
    <li><b>${ico("balloon")} Party</b> makes a private room. Send friends the code or invite link.</li>
    <li><b>${ico("search")} Browse</b> lists open rooms you can join.</li>
  </ul>
</div>`);


/* ---------- chat bubbles over players ---------- */

const bubbles = {};
let bubbleN = null;
function noteBubbles() {
  const last = view.chat.at(-1)?.n ?? 0;
  if (bubbleN !== null) for (const c of view.chat) if (c.n > bubbleN && c.from) bubbles[c.from] = { text: c.text, until: Date.now() + 5000 };
  bubbleN = last;
}
const bubbleFor = (id) => { const b = bubbles[id]; return b && b.until > Date.now() ? `<span class="say" data-until="${b.until}">${esc(b.text)}</span>` : ""; };
setInterval(() => $$(".say").forEach((el) => { if (+el.dataset.until < Date.now()) el.remove(); }), 500);

/* ---------- screens ---------- */

// changing screens: a quick pixel wipe across the stage, swapping the screen under it
function show(id) {
  const from = $$(".screen").find((s) => s.classList.contains("on"));
  for (const s of $$(".screen")) s.classList.toggle("on", s.id === id);
  if (!from || from.id === id) return;
  scrollTo(0, 0);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const w = $("wipe");
  w.classList.remove("go"); void w.offsetWidth; w.classList.add("go");
}

// only touch the page when something really changed, so running animations don't restart
function setHTML(el, html) {
  if (el._h === html) return;
  el._h = html; el.innerHTML = html;
}
// a row of cards: only the cards that changed get swapped, the rest keep bobbing along
function setList(el, items) {
  const kids = [...el.children];
  items.forEach((html, i) => {
    const k = kids[i];
    if (k && k._h === html) return;
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    const n = t.content.firstElementChild;
    if (!n) return;
    n._h = html;
    if (k) k.replaceWith(n); else el.append(n);
  });
  for (const k of kids.slice(items.length)) k.remove();
}

function goHome() {
  if (link) link.close();
  link = null; view = null; prev = null; kindNow = null;
  document.body.classList.remove("solo-daily");
  show("home");
  history.replaceState(null, "", location.pathname + (offline ? "?local" : ""));
  $("dailyNo").innerHTML = `#${day}` + (store(localStorage, "stumpr.daily." + day) ? " · played ✓" : "") + (stats().streak > 1 && stats().lastDaily >= day - 1 ? ` · ${ico("fire")}${stats().streak}` : "");
  showAchCount?.();
}
$$("[data-leave]").forEach((b) => (b.onclick = () => { send({ t: "leave" }); goHome(); }));

const P = (id) => view?.players.find((p) => p.id === id);
const isHost = () => view && view.hostId === view.you;

function render(v) {
  prev = view; view = v;
  endsAt = performance.now() + v.left;
  startsAt = v.startsIn ? performance.now() + v.startsIn : 0;
  const phase = v.phase;
  if (v.game && v.kind !== "daily") saw(v.game.pid);
  // a little ding when someone new walks into your room
  if (phase === "lobby" && prev?.phase === "lobby" && prev.code === v.code && v.players.filter((p) => !p.left).length > prev.players.filter((p) => !p.left).length) sfx.join();
  music.tune(phase === "play" || phase === "intro" ? "play" : "menu");
  const screen = phase === "lobby" ? (v.kind === "quick" ? "wait" : "lobby") : phase === "podium" ? "podium" : "game";
  if (!$(screen).classList.contains("on")) show(screen);
  // landed in a game that was already going
  if (!prev && v.game && phase !== "podium" && v.kind !== "daily" && v.kind !== "solo") toast(`You jumped in at round ${v.game.round + 1} of ${v.game.rounds}. Go!`);
  document.body.classList.toggle("solo-daily", v.kind === "daily");
  noteBubbles();
  renderChat();
  if (phase === "lobby") v.kind === "quick" ? renderWait() : renderLobby();
  else if (phase === "podium") renderPodium();
  else renderGame();
}

/* ---------- lobby ---------- */

$("setPack").innerHTML = Object.entries(PACKS).map(([k, p]) => `<option value="${k}">${p.name} (${k === "all" ? PROMPTS.length : PROMPTS.filter((q) => q.pack === k).length} questions)</option>`).join("");
// one-answer rounds get short timers, many-answer rounds the long ones
const TIMES = { one: [10, 15, 20], many: [30, 45, 60, 90] };
function timeOptions(mode) {
  const list = TIMES[mode] || TIMES.one;
  if ($("setTime").dataset.mode === mode) return;
  $("setTime").dataset.mode = mode;
  $("setTime").innerHTML = list.map((t) => `<option value="${t}">${t}s</option>`).join("");
}
const sendSettings = () => send({ t: "settings", mode: $("setMode").value, pack: $("setPack").value, rounds: +$("setRounds").value, time: +$("setTime").value, open: $("setOpen").checked, teams: +$("setTeams").value });
// teams: how many, when this room plays in teams (party and bot rooms only)
const teamsOn = (v) => (["party", "solo"].includes(v.kind) && v.teams?.length) || 0;
// what each room mode is, in words a new player gets at a glance
const MODES = {
  one: { icon: "target", name: "One Answer", how: "Everyone gets the same prompt and locks in ONE answer. The rarer it is, the more it scores. Same answer as someone? You split the points." },
  many: { icon: "notes", name: "Many Answers", how: "Type as many answers as you can before time runs out. Every rare one scores, shared ones get split." },
  twist: { icon: "dice", name: "Twists", how: "One answer per round, but some rounds change the rules: a letter to start with, a round where you match the crowd, and double points at the end." },
};
for (const id of ["setMode", "setPack", "setRounds", "setTime", "setOpen", "setTeams"]) $(id).onchange = sendSettings;
$("shuffleTeams").onclick = () => send({ t: "shuffle" });
$("addBot").onclick = () => send({ t: "addbot" });
$("startBtn").onclick = () => send({ t: "start" });
$("copyLink").onclick = async () => {
  const url = `${location.origin}${location.pathname}?r=${view.code}`;
  try { await navigator.clipboard.writeText(url); toast("Invite link copied!"); } catch { toast(url); }
};

function whoCard(p, opts = {}) {
  const me = p.id === view.you;
  const host = p.id === view.hostId;
  return `<div class="who ${me ? "me" : ""} ${p.connected || p.bot ? "" : "off"}">${opts.kick ? `<button class="kick" data-kick="${p.id}" title="Remove">×</button>` : ""}
    ${opts.bubble ?? ""}${bubbleFor(p.id)}${stumpy(p.look, opts.mood || "happy")}<span class="nm">${esc(p.name)}</span>
    <span class="tagline">${host ? ico("crown") + " host" : p.bot ? "bot" : p.connected ? "&nbsp;" : "away"}</span></div>`;
}

function renderLobby() {
  const v = view, host = isHost();
  const local = kindNow === "solo";
  $("roomCode").textContent = local ? "BOTS" : v.code;
  $("copyLink").hidden = local;
  $("lobbyTitle").textContent = `Players (${v.players.length}/20)`;
  const empties = Math.max(0, 4 - v.players.length);
  const nTeams = teamsOn(v);
  $("lobbyPlayers").classList.toggle("teamed", !!nTeams);
  if (nTeams) {
    // one column per team, each with its own balloon colour; tap Join to switch
    const mine = P(v.you)?.team;
    setList($("lobbyPlayers"), Array.from({ length: nTeams }, (_, t) => {
      const on = v.players.filter((p) => p.team === t);
      return `<div class="teamcol" style="--tc:${TEAM_COLORS[t]}"><div class="teamhead">${balloonSVG(TEAM_COLORS[t])}<b>${TEAM_NAMES[t]}</b><small>${on.length}</small>${mine === t ? `<span class="you">you</span>` : `<button class="btn small" data-team="${t}" type="button">Join</button>`}</div>
        <div class="crowd">${on.map((p) => whoCard(p, { kick: host && p.id !== v.you })).join("") || `<div class="who empty">nobody<br>yet</div>`}</div></div>`;
    }));
    $$("[data-team]").forEach((b) => (b.onclick = () => send({ t: "team", team: +b.dataset.team })));
  } else setList($("lobbyPlayers"), [...v.players.map((p) => whoCard(p, { kick: host && p.id !== v.you })), ...Array(local ? 0 : empties).fill(`<div class="who empty">invite<br>friends</div>`)]);
  $("shuffleTeams").hidden = !nTeams || !host;
  $$("[data-kick]").forEach((b) => (b.onclick = () => send({ t: "kick", id: b.dataset.kick })));
  const quick = v.kind === "quick";
  $("addBot").hidden = !host || quick;
  $("startBtn").hidden = !host || quick;
  $("lobbyNote").textContent = quick ? (v.startsIn ? `Quick play starts in ${Math.ceil(v.startsIn / 1000)}s. Bots fill empty seats.` : "Waiting for players…")
    : local ? "Add more bots if you like, then start." : host ? "Share the code or invite link. Start whenever you like, even alone." : "Waiting for the host to start…";
  const s = v.settings;
  const mode = ["many", "twist"].includes(s.mode) ? s.mode : "one"; timeOptions(mode === "many" ? "many" : "one");
  const M = MODES[mode];
  $("mcIco").innerHTML = ico(M.icon); $("mcName").textContent = M.name; $("mcHow").textContent = M.how;
  $("mcFacts").innerHTML = [PACKS[s.pack]?.name || "", `${s.rounds} rounds`, `${mode !== "many" ? s.oneTime || 20 : s.time}s each`, nTeams ? `${nTeams} teams` : ""].filter(Boolean).map((f) => `<span>${esc(f)}</span>`).join("");
  $("modeCard").dataset.mode = mode;
  for (const [id, val] of [["setMode", mode], ["setPack", s.pack], ["setRounds", s.rounds], ["setTime", mode !== "many" ? s.oneTime || 20 : s.time]]) { $(id).value = String(val); $(id).disabled = !host || quick; }
  $("setTeams").value = String(s.teams || 0); $("setTeams").disabled = !host;
  $("teamsWrap").hidden = !["party", "solo"].includes(v.kind);
  $("setOpen").checked = v.open; $("setOpen").disabled = !host;
  $("openWrap").hidden = v.kind !== "party";
  $("setNote").textContent = quick ? "Quick play rooms use these settings." : host ? "" : "Only the host can change these.";
  $("setNote").hidden = !$("setNote").textContent;
}


// quick play waits a few seconds for other people, then bots fill the seats
function renderWait() {
  const v = view, people = v.players.filter((p) => !p.bot).length;
  setList($("waitPlayers"), [...v.players.map((p) => whoCard(p)), ...Array(Math.max(0, 4 - v.players.length)).fill(`<div class="who empty">…</div>`)]);
  const M = MODES[v.settings.mode] || MODES.one; $("waitMode").innerHTML = `${ico(M.icon)} ${M.name}${v.settings.mode === "many" ? " · type as many as you can" : ""}`;
  $("waitNote").textContent = people > 1 ? `${people} players here. Starting soon!` : "Bots join if nobody else shows up";
  waitTick();
}
function waitTick() {
  const s = startsAt ? Math.max(0, Math.ceil((startsAt - performance.now()) / 1000)) : 10;
  if ($("waitNum").textContent !== String(s)) { $("waitNum").textContent = s; if (s > 0 && s <= 3) tone(520, 0.06, "square", 0.03); }
}
/* ---------- chat ---------- */

function renderChat() {
  const html = view.chat.map((c) => c.from ? `<p><b style="color:${COLORS[P(c.from)?.look?.c] || "#333"}">${esc(P(c.from)?.name || "?")}</b>${esc(c.text)}</p>` : `<p class="sys">${esc(c.text)}</p>`).join("");
  for (const box of $$("[data-chat]")) {
    if (box.dataset.n === String(view.chat.at(-1)?.n ?? 0)) continue;
    const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.innerHTML = html; box.dataset.n = String(view.chat.at(-1)?.n ?? 0);
    if (atEnd || !box.dataset.seen) box.scrollTop = box.scrollHeight;
    box.dataset.seen = "1";
  }
}
$$("[data-chatform]").forEach((f) => (f.onsubmit = (e) => {
  e.preventDefault();
  const i = f.querySelector("input");
  if (i.value.trim()) send({ t: "chat", text: i.value });
  i.value = "";
}));

/* ---------- game ---------- */

const ICON = { classic: "question", letter: "lock", hive: "bee", double: "burst" };
let dailyLog = [];
let lastTick = -1;

function renderGame() {
  const v = view, g = v.game, phase = v.phase;
  const me = P(v.you);
  setHTML($("roundNo"), (g.daily ? `Daily #${g.daily}` : `Round ${g.round + 1}/${g.rounds}`) + `<span class="pips">${Array.from({ length: g.rounds }, (_, i) => `<i class="${i < g.round ? "past" : i === g.round ? "now" : ""}"></i>`).join("")}</span>`);
  $("roundType").innerHTML = `${ico(ICON[g.type])} ${esc(g.typeName)}`;
  $("myScore").textContent = fmt(me?.score);
  span = g.span || v.left || 1;
  $("introView").hidden = phase !== "intro";
  $("playView").hidden = phase !== "play";
  $("revealView").hidden = phase !== "reveal";
  $("timerBar").parentElement.style.visibility = phase === "reveal" ? "hidden" : "visible";
  if (phase === "intro") {
    $("introRound").innerHTML = `<b>${g.daily ? `Daily #${g.daily}` : g.round + 1 === g.rounds ? "Final round" : `Round ${g.round + 1} of ${g.rounds}`}</b>${g.daily ? "" : `<span>${Array.from({ length: g.rounds }, (_, i) => `<i class="${i < g.round ? "past" : i === g.round ? "now" : ""}"></i>`).join("")}</span>`}`;
    $("introQ").innerHTML = `${g.cat ? `<small>${esc(g.cat)}</small>` : ""}<span>${esc(g.q || "")}</span>`;
    // the round's twists, only when it has any
    const tags = [];
    if (g.one && g.type !== "hive") tags.push(["one", `${ico("one")} One answer only`, "your first real answer locks in · misses are free"]);
    if (g.type === "letter") tags.push(["letter", `${ico(ICON.letter)} Letter Lock`, `starts with ${g.letter} · points ×1.5`]);
    if (g.type === "double") tags.push(["double", `${ico(ICON.double)} Double Stakes`, "points ×2"]);
    if (g.type === "hive") tags.push(["hive", `${ico(ICON.hive)} Hivemind`, "match the crowd"]);
    if (g.letter && g.type !== "letter") tags.push(["letter", `${ico(ICON.letter)} Starts with ${g.letter}`, ""]);
    $("introTags").innerHTML = tags.map(([k, name, note]) => `<span class="itag ${k}"><b>${name}</b>${note ? `<small>${esc(note)}</small>` : ""}</span>`).join("");
    $("introLetter").textContent = g.letter || "";
    if (prev?.phase !== "intro") { countMe(); sfx.go(); $("ansInput").value = ""; }
  }
  if (phase === "play") renderPlay();
  if (phase === "reveal" && (prev?.phase !== "reveal" || prev?.game?.round !== g.round)) renderReveal();
  if (phase === "reveal") renderScores($("scores"), true);
  if (phase === "reveal") {
    // rounds move on by themselves; in a party (or a bots game) the host can also skip ahead
    const boss = isHost() && v.kind !== "quick";
    $("nextBtn").textContent = g.round + 1 >= g.rounds ? "See results" : "Next round";
    $("nextBtn").hidden = !boss; $("nextBtn").disabled = false;
  }
  renderRace();
}

/* ---------- the balloon race ---------- */

const race = createRace($("race")), finale = createRace($("finale"));
let riseAt = 0, finaleAt = 0;
// the little sign on a basket while you play: ✓ once locked in (one answer) or how many answers so far
function tagFor(on) {
  const g = view.game;
  if (!on.length) return "";
  if (g.one) { const d = on.filter((p) => p.done).length; return on.length === 1 ? (d ? "✓" : "…") : d === on.length ? "✓" : `${d}/${on.length}`; }
  return String(on.reduce((n, p) => n + (p.count || 0), 0));
}
// everyone, or every team, as a balloon; "before" is the score from before this round's points landed
function raceList(before, tags) {
  const v = view;
  if (teamsOn(v)) return v.teams.map((t) => {
    const on = t.pids.map(P).filter(Boolean);
    return { id: "t" + t.id, name: TEAM_NAMES[t.id].replace("Team ", ""), color: TEAM_COLORS[t.id], score: before ? t.score - t.last : t.score,
      looks: on.slice(0, 3).map((p) => p.look), more: on.length - 3, me: t.pids.includes(v.you), members: on.map((p) => p.name).join(", "), tag: tags ? tagFor(on.filter((p) => !p.left)) : null };
  });
  return v.players.filter((p) => !p.left || p.score).map((p) => ({ id: p.id, name: p.name, color: COLORS[p.look.c] || COLORS[0], score: before ? p.score - (p.last || 0) : p.score,
    looks: [p.look], me: p.id === v.you, tag: tags ? tagFor([p]) : null }));
}
function renderRace() {
  const v = view, g = v.game, phase = v.phase, el = $("race");
  el.hidden = !!g.daily;
  $("playPlayers").hidden = !g.daily;
  if (g.daily) return;
  // under the answer box while you play, under the question at the reveal, under the round card at the start
  if (phase === "play") { if (el.nextElementSibling !== $("playPlayers")) $("playPlayers").before(el); }
  else if (phase === "reveal") { const head = $("revealView").querySelector(".reveal-head"); if (el.previousElementSibling !== head) head.after(el); }
  else if (el.parentElement !== $("introView")) $("introView").append(el);
  // at the reveal everyone waits a moment at their old height, then the new points lift them
  if (phase === "reveal" && (prev?.phase !== "reveal" || prev?.game?.round !== g.round)) {
    riseAt = performance.now() + 2200;
    setTimeout(() => { if (view?.phase === "reveal") race.update(raceList(false)); }, 2250);
  }
  const before = phase === "reveal" && performance.now() < riseAt;
  race.update(raceList(before, phase === "play"), { quiet: phase !== "reveal" });
}
// the end of the game: all balloons start on the ground and float up to where they finished
function renderFinale(fresh) {
  const g = view.game;
  $("finale").hidden = !!g.daily;
  if (g.daily) return;
  if (fresh) {
    finale.reset(); finaleAt = performance.now() + 400;
    finale.update(raceList(false).map((b) => ({ ...b, score: 0 })), { big: true, quiet: true, still: true });
    // everyone shoots up to their final score, then the losers crash and the top 3 line up
    setTimeout(() => { if (view?.phase === "podium") finale.update(raceList(false), { big: true, quiet: true }); }, 420);
    setTimeout(() => { if (view?.phase === "podium") { finale.finish(); tone(180, 0.25, "square", 0.04); } }, 3800);
  } else if (performance.now() >= finaleAt) finale.update(raceList(false), { big: true, quiet: true });
}

function renderPlay() {
  const v = view, g = v.game;
  const fresh = prev?.phase !== "play" || prev?.game?.round !== g.round;
  if (fresh) {
    $("promptCat").textContent = g.cat || "";
    $("promptQ").textContent = g.q;
    $("promptLetter").textContent = g.letter ? `Starts with ${g.letter}` : "";
    $("ansHint").classList.remove("show");
    noSuggest();
    $("ansInput").value = ""; $("ansInput").disabled = false; $("playView").classList.remove("locked");
    $("ansInput").placeholder = g.one ? (g.type === "hive" ? "What will everyone say?" : "Your one rarest answer…") : g.type === "hive" ? "Your 3 most obvious answers…" : "Type an answer, press Enter";
    setTimeout(() => $("ansInput").focus(), 30);
  }
  // one-answer rounds: a big sign over the answer box until you've locked in, so nobody wastes it
  const lockedNow = g.one && g.mine.some((a) => a.ok);
  $("oneWarn").hidden = !g.one || lockedNow;
  if (g.one && fresh) $("oneWarn").innerHTML = `${ico("one")}<div><b>Only one answer!</b><small>${g.type === "hive" ? "Pick what you think everyone will say" : "Your first real answer locks in. Pick your rarest"}</small></div>`;
  const old = prev?.game?.mine?.length ?? 0;
  if (!fresh && g.mine.length > old) {
    const last = g.mine.at(-1);
    if (last.ok) { kick($("ansForm"), "good"); puff($("ansInput"), last.tier >= 2 ? 12 : 7, TIER_COLOR[last.tier ?? 1]); } else kick($("ansForm"), "shake");
    if (!last.ok) { sfx.no(); hint(last.bad === "letter" ? `“${last.as}” doesn't start with ${g.letter}` : last.why || `“${last.t}” isn't on our list`); }
    else if (last.tier === null) g.one ? sfx.lock() : sfx.ok();
    else {
      // every answer lands with its rarity and points straight away
      if (g.one) sfx.lock(); setTimeout(() => sfx.got(last.tier), g.one ? 160 : 0);
      if (g.one) rarityBurst(last.tier, last.as || last.t, last.pts, last.lucky && last.t);
      else {
        // rare ones get the big show (a quicker one, so you can keep typing); the rest float their points
        if (last.tier >= 3) rarityBurst(last.tier, last.as || last.t, last.pts, last.lucky && last.t, true);
        else {
          floatText(`${last.tier === 2 ? "Sharp! " : ""}+${fmt(last.pts)}`, $("ansInput"), `f${last.tier}`);
          if (last.lucky) toast(`Did you mean ${last.as}?`);
        }
      }
    }
  }
  const chip = (a, isNew) => a.ok && a.tier !== null
    ? `<span class="chip ok t${a.tier}${isNew ? " new" : ""}"${a.lucky ? ` title="You typed “${esc(a.t)}”"` : ""}><b>${esc(a.as || a.t)}</b><em>${TIERS[a.tier].name}</em><span class="cp">${fmt(a.pts)}</span></span>`
    : `<span class="chip ok${isNew ? " new" : ""}">${esc(a.t)}${a.as && a.as.toLowerCase() !== a.t.toLowerCase() ? ` <span class="as">→ ${esc(a.as)}</span>` : ""}</span>`;
  // only answers that counted get a box; a miss just shows the short line under the answer box
  const goods = g.mine.filter((a) => a.ok);
  $("mine").classList.toggle("quiet", !g.one);
  const shown = $("mine").childElementCount;
  if (fresh || shown > goods.length) $("mine").innerHTML = goods.map((a) => chip(a, false)).reverse().join("");
  else if (goods.length > shown) $("mine").insertAdjacentHTML("afterbegin", goods.slice(shown).map((a) => chip(a, true)).reverse().join(""));
  const okN = g.mine.filter((a) => a.ok).length;
  fire(g.one || g.type === "hive" ? 0 : streakOf(g.mine), fresh);
  if (g.one) {
    const locked = okN > 0;
    $("playView").classList.toggle("locked", locked);
    if (locked && !$("ansInput").disabled) { $("ansInput").disabled = true; $("ansInput").placeholder = "Locked in ✓"; }
    $("mineCount").textContent = locked ? "Locked in ✓" : g.mine.length ? "Misses are free, try again" : "One answer. Make it rare.";
    const pot = g.mine.find((a) => a.ok)?.pts || 0;
    $("potential").textContent = pot ? `${fmt(pot)} pts if nobody else says it` : "";
    const done = P(v.you)?.done;
    $("doneBtn").textContent = done ? "Waiting for the others…" : "Skip";
    $("doneBtn").disabled = !!done;
    setList($("playPlayers"), v.players.filter((p) => !p.left).map((p) => whoCard(p, { mood: p.done ? "happy" : "think", bubble: `<span class="bubble ${p.done ? "done" : ""}">${p.done ? "✓" : "…"}</span>` })));
    return;
  }
  $("mineCount").textContent = g.type === "hive" ? `${okN}/3 answers` : `${okN} answer${okN === 1 ? "" : "s"}`;
  const pot = g.mine.reduce((n, a) => n + (a.pts || 0), 0);
  $("potential").textContent = !pot ? "" : g.daily ? `${fmt(pot)} pts this round` : `up to ${fmt(pot)} pts if nobody shares`;
  const done = P(v.you)?.done;
  $("doneBtn").textContent = g.daily ? (done ? "Done ✓" : "I'm done") : done ? "Waiting for the others…" : "I'm out of ideas";
  if (g.daily) return renderRun($("runPlay"), pot);
  $("doneBtn").disabled = !!done;
  setList($("playPlayers"), v.players.filter((p) => !p.left).map((p) => whoCard(p, { mood: p.done ? "happy" : "think", bubble: `<span class="bubble ${p.done ? "done" : ""}">${p.done ? "✓" : p.count}</span>` })));
}


// Many Answers: good answers in a row set the answer box on fire
const streakOf = (mine) => { let n = 0; for (let i = mine.length - 1; i >= 0 && mine[i].ok; i--) n++; return n; };
let fireWas = 0;
function fire(n, fresh) {
  const lvl = n >= 12 ? 4 : n >= 8 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : 0;
  const form = $("ansForm"), badge = $("streak");
  form.classList.remove("fire1", "fire2", "fire3", "fire4");
  if (lvl) form.classList.add("fire" + lvl);
  form.classList.toggle("fire", lvl > 0);
  if (lvl) {
    badge.innerHTML = `${ico("fire")} ${n} in a row${lvl === 4 ? "!!" : lvl === 3 ? "!" : ""}`;
    if (!fresh && n > fireWas) { badge.classList.remove("pop"); void badge.offsetWidth; badge.classList.add("pop"); }
    if (!fresh && [3, 5, 8, 12, 16, 20].includes(n) && n > fireWas) {
      [0, 70, 140].slice(0, lvl).forEach((d, i) => setTimeout(() => tone(440 + i * 220 + lvl * 60, 0.08, "square", 0.05), d));
      if (lvl >= 3) toast(lvl === 4 ? `UNSTOPPABLE! ${n} in a row` : `ON FIRE! ${n} in a row`, "fire");
    }
  } else if (!fresh && fireWas >= 3) {
    badge.innerHTML = ico("puff") + " streak lost"; badge.classList.remove("pop"); void badge.offsetWidth; badge.classList.add("out");
    setTimeout(() => { if (!form.classList.contains("fire")) badge.textContent = ""; badge.classList.remove("out"); }, 1200);
  } else if (fresh) badge.textContent = "";
  fireWas = n;
}
// a line under the answer box saying why the last answer didn't count
let hintTimer;
function hint(text) {
  const el = $("ansHint");
  el.textContent = "✗ " + text;
  el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => el.classList.remove("show"), 3200);
}

// autocorrect asks first: "Did you mean Horse?" Yes sends Horse, No lets you fix what you typed.
// Pressing Enter again on the same text also means yes.
let lastAns = "", didMean = null;
function suggest(word) {
  didMean = { typed: lastAns, word };
  $("ansInput").value = lastAns;
  $("didMean").innerHTML = `<span>Did you mean <b>${esc(word)}</b>?</span><button type="button" class="btn go" data-dm="yes">Yes</button><button type="button" class="btn" data-dm="no">No</button>`;
  $("didMean").hidden = false;
  $("ansInput").focus();
}
function noSuggest() { didMean = null; $("didMean").hidden = true; }
$("didMean").onclick = (e) => {
  const b = e.target.closest("[data-dm]");
  if (!b || !didMean) return;
  const word = didMean.word;
  noSuggest();
  if (b.dataset.dm === "yes") { lastAns = word; sfx.send(); send({ t: "ans", text: word }); $("ansInput").value = ""; }
  else $("ansInput").select();
  $("ansInput").focus();
};
$("ansForm").onsubmit = (e) => {
  e.preventDefault();
  const t = $("ansInput").value.trim();
  if (!t) return;
  if (didMean && t === didMean.typed) { const w = didMean.word; noSuggest(); lastAns = w; sfx.send(); send({ t: "ans", text: w }); $("ansInput").value = ""; return; }
  noSuggest(); lastAns = t;
  $("ansInput").value = ""; sfx.send(); send({ t: "ans", text: t });
};
$("doneBtn").onclick = () => send({ t: "done" });
$("nextBtn").onclick = () => send({ t: "next", force: true });

function renderReveal() {
  const v = view, g = v.game, r = g.result;
  $("revealQ").innerHTML = `<span class="rtags"><span class="rtag">${g.daily ? "Results" : `Round ${g.round + 1} results`}</span>${r.cat || g.cat ? `<small class="rcat">${esc(r.cat || g.cat)}</small>` : ""}${g.letter ? `<small class="rletter">Starts with ${esc(g.letter)}</small>` : ""}</span><span class="rq">${esc(g.q)}</span>`;
  const bp = r.bonus && P(r.bonus.pid);
  // the Daily keeps a banner (it has no trophy row); everywhere else Big Brain is a trophy card
  $("bonus").innerHTML = r.bonus && g.daily ? `<span style="animation-delay:3.4s">${ico("brain")} Big Brain: “${esc(r.bonus.text)}” +${fmt(r.bonus.pts)}</span>` : "";
  const hive = g.type === "hive";
  const daily = !!g.daily;
  // the three best answers get a podium of their own
  const best = hive ? [] : r.groups.filter((gr) => gr.each > 0).slice(0, 3);
  // one at a time, saving the winner for last: 3rd, then 2nd, then 1st
  const STEP = 1.3, first = 0.5;
  const at = (i) => first + (best.length - 1 - i) * STEP;
  // trophies for the round, after the winner so they don't give it away
  const trophyAt = best.length ? at(0) + 0.7 : 0.3;
  const brain = r.bonus && !g.daily ? `<div class="award brain" style="animation-delay:${trophyAt}s"><span class="ai">${ico("brain")}</span><div><small>Big Brain</small><b>${stumpy(bp?.look, "wow")} ${esc(bp?.name)}</b><em>“${esc(r.bonus.text)}” +${fmt(r.bonus.pts)}</em></div></div>` : "";
  $("awards").innerHTML = brain + (r.awards || []).map((a, i) => `<div class="award" style="animation-delay:${trophyAt + 0.15 + i * 0.15}s"><span class="ai">${ico(a.icon) || esc(a.icon)}</span><div><small>${esc(a.title)}</small><b>${a.pids.length > 1 ? `<span class="heads">${a.pids.slice(0, 6).map((id) => stumpy(P(id)?.look, "sad")).join("")}</span>` : `${stumpy(P(a.pids[0])?.look, "wow")} ${esc(P(a.pids[0])?.name)}`}</b><em>${esc(a.text)}</em></div></div>`).join("");
  // a real podium: 2nd and 3rd on lower steps either side of the winner
  $("topThree").innerHTML = best.length ? `<h3>${daily ? "Your best answers" : "Best answers"}</h3><div class="pod n${best.length}">` + best.map((gr, i) => `<div class="pcol p${i + 1} q${gr.tier} ${gr.pids.includes(v.you) ? "mine" : ""}" style="animation-delay:${at(i)}s">
      <div class="pheads">${gr.pids.slice(0, 3).map((id) => `<span>${stumpy(P(id)?.look, "wow")}<small>${esc(P(id)?.name)}</small></span>`).join("")}${gr.pids.length > 3 ? `<i>+${gr.pids.length - 3}</i>` : ""}</div>
      <div class="pcard"><b>${esc(gr.text)}</b><em>${TIERS[gr.tier].name}</em><span class="pp">${fmt(gr.base)}${gr.pids.length > 1 ? ` ÷ ${gr.pids.length}` : ""}</span>${r.bonus && r.bonus.text === gr.text ? `<span class="bb">+${fmt(r.bonus.pts)} Big Brain</span>` : ""}</div>
      <div class="pstep"><span>${i + 1}</span></div></div>`).join("") + `</div>` : "";
  // your own round in one line, shown once the podium is done so it can't spoil it
  const myG = r.groups.filter((gr) => gr.pids.includes(v.you)).sort((a, b) => b.each - a.each)[0];
  const ranked = v.players.filter((p) => !p.left).map((p) => r.per[p.id] || 0).sort((a, b) => b - a);
  const myRank = ranked.indexOf(r.per[v.you] || 0) + 1;
  const myDelay = (best.length ? at(0) + 0.5 : 0.3) + "s";
  $("myRound").innerHTML = daily ? "" : myG
    ? `<div class="mr q${hive ? (myG.pids.length > 1 ? 1 : 0) : myG.tier}" style="animation-delay:${myDelay}">${stumpy(P(v.you)?.look, myG.tier >= 3 ? "wow" : "happy")}<div class="mrt"><small>Your answer</small><b>${esc(myG.text)}</b></div><em>${hive ? (myG.pids.length > 1 ? `matched ×${myG.pids.length}` : "no match") : TIERS[myG.tier].name}</em><span class="mrp">+${fmt(r.per[v.you] || 0)}</span>${ranked.length > 1 ? `<span class="mrr">#${myRank}<small>this round</small></span>` : ""}</div>`
    : `<div class="mr none" style="animation-delay:${myDelay}">${stumpy(P(v.you)?.look, "sad")}<div class="mrt"><small>Your answer</small><b>Nothing locked in</b></div><span class="mrp">+0</span></div>`;
  const rest = r.groups.filter((gr) => !best.includes(gr));
  $("groups").innerHTML = rest.length ? rest.map((gr, i) => {
    const mine = gr.pids.includes(v.you);
    const faces = gr.pids.slice(0, 8).map((id) => stumpy(P(id)?.look, gr.pids.length > 1 && !hive ? "sad" : "wow")).join("") + (gr.pids.length > 8 ? `<span>+${gr.pids.length - 8}</span>` : "");
    const split = hive ? (gr.pids.length > 1 ? `matched ×${gr.pids.length}` : "nobody matched") : gr.pids.length > 1 ? `${fmt(gr.base)} ÷ ${gr.pids.length}` : TIERS[gr.tier].name;
    return `<div class="group t${hive ? (gr.pids.length > 1 ? 1 : 0) : gr.tier} ${mine ? "mine" : ""}" style="animation-delay:${(best.length ? at(0) + 0.9 : 0) + i * 0.09}s">
      <div class="gt">${esc(gr.text)}</div><div class="faces">${faces}</div>
      <div class="gm"><span class="split">${split}</span><span class="pts">+${fmt(gr.each)}</span></div></div>`;
  }).join("") : best.length ? "" : `<div class="card">${daily ? `None this round. Tomorrow's yours! ${ico("moon")}` : `Nobody got a single one! ${ico("moon")}`}</div>`;
  // your misses that we had no reason to reject: you can tell us they should have counted (a few at most, so spam doesn't flood it)
  const flaggable = g.pid ? r.wrong.filter((w) => w.pid === v.you && w.why === "unknown" && !w.note).slice(-5) : [];
  $("missed").innerHTML = `<h3>${hive ? "The crowd-pleasers you could have said" : daily ? "Ones you missed" : "Deep cuts nobody found"}</h3><div class="chips">${
    (hive ? r.obvious.map((t) => `<span class="t1">${esc(t)}</span>`) : r.missed.map((m) => `<span class="t${m.tier}">${esc(m.text)}</span>`)).join("")}</div>${
    flaggable.length ? `<div class="wrong"><b>Should one of these count?</b>${flaggable.map((w) => `<span><s>${esc(w.t)}</s> <button class="flag" type="button" data-t="${esc(w.t)}">${ico("thumb")} It should count</button></span>`).join("")}</div>` : ""}`;
  $$("#missed .flag").forEach((b) => (b.onclick = () => {
    fetch(API + "/flag", { method: "POST", body: JSON.stringify({ pid: g.pid, t: b.dataset.t }) }).catch(() => {});
    b.disabled = true; b.textContent = "Thanks, we'll look at it";
  }));
  // sounds as the tiles land, and a cheer for your best one
  // a drum roll before each podium spot lands, and a fanfare for the winner
  best.forEach((gr, i) => {
    const ms = at(i) * 1000;
    for (let k = 0; k < 6; k++) setTimeout(() => sfx.tick(), ms - 700 + k * 110);
    setTimeout(() => (i === 0 ? sfx.win() : sfx.tier(gr.tier)), ms + 120);
  });
  const restAt = best.length ? (at(0) + 0.9) * 1000 : 0;
  rest.slice(0, 10).forEach((gr, i) => setTimeout(() => sfx.tier(hive ? 1 : gr.tier), restAt + i * 90));
  const myPts = r.per[v.you] || 0;
  const done = best.length ? at(0) * 1000 + 300 : 700;
  setTimeout(() => { if (myPts) floatText("+" + fmt(myPts), $("myScore")); }, done);
  if (r.groups.some((gr) => gr.pids.includes(v.you) && gr.pids.length === 1 && gr.tier === 4) || r.bonus?.pid === v.you) setTimeout(() => confetti(60), done);
  if (g.daily) {
    const mineGroups = r.groups.filter((gr) => gr.pids.includes(v.you));
    dailyLog[g.round] = { q: g.q, pts: myPts, tiers: mineGroups.map((gr) => gr.tier).sort((a, b) => b - a) };
    renderRun($("runReveal"));
  }
  // progress towards achievements
  const mineG = r.groups.filter((gr) => gr.pids.includes(v.you));
  celebrate(record((s) => {
    s.answers = (s.answers || 0) + mineG.length;
    s.bestRound = Math.max(s.bestRound || 0, mineG.length);
    if (!hive) s.stumpers = (s.stumpers || 0) + mineG.filter((gr) => gr.tier === 4).length;
    if (r.bonus?.pid === v.you) s.bigbrains = (s.bigbrains || 0) + 1;
    if (hive) s.bestHive = Math.max(s.bestHive || 0, ...mineG.map((gr) => gr.pids.length - 1));
  }));
}

function renderScores(el, deltas) {
  const ranked = [...view.players].filter((p) => !p.left || p.score).sort((a, b) => b.score - a.score);
  const teamed = teamsOn(view);
  // in a team game the team totals come first, then everyone with a stripe in their team's colour
  const teamRows = teamed ? [...view.teams].sort((a, b) => b.score - a.score).map((t) => `<li class="teamrow" style="--tc:${TEAM_COLORS[t.id]}"><span class="pos">${balloonSVG(TEAM_COLORS[t.id])}</span><span class="nmw">${TEAM_NAMES[t.id]}</span><span class="sc">${fmt(t.score)}${deltas && t.last ? `<small>+${fmt(t.last)}</small>` : ""}</span></li>`) : [];
  setList(el, [...teamRows, ...ranked.map((p, i) => `<li class="${p.id === view.you ? "me" : ""}${teamed ? " inteam" : ""}"${teamed ? ` style="--tc:${TEAM_COLORS[p.team] || "transparent"}"` : ""}><span class="pos">${i + 1}</span>${stumpy(p.look)}<span class="nmw">${esc(p.name)}${bubbleFor(p.id)}</span><span class="sc">${fmt(p.score)}${deltas && p.last ? `<small>+${fmt(p.last)}</small>` : ""}</span></li>`)]);
}
// a team game's winners: the top team, or the teams tied on top
function teamResult(v) {
  const best = Math.max(...v.teams.map((t) => t.score));
  const won = v.teams.filter((t) => t.score === best);
  return { best, won, mine: won.some((t) => t.id === P(v.you)?.team) };
}

/* ---------- podium ---------- */

// places with ties: two players on the same score share a place
const place = (ranked, id) => { const p = ranked.find((x) => x.id === id); return p ? 1 + ranked.filter((x) => x.score > p.score).length : 0; };
const ordinal = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");

function renderPodium() {
  const v = view, g = v.game;
  const fresh = prev?.phase !== "podium";
  const ranked = [...v.players].filter((p) => !p.left || p.score).sort((a, b) => b.score - a.score);
  const tr = teamsOn(v) ? teamResult(v) : null;
  // the end of the game is the balloon race one last time: the highest balloon wins
  renderFinale(fresh);
  if (fresh) {
    $("stage").innerHTML = "";
    const won = tr ? tr.mine && tr.won.length === 1 : place(ranked, v.you) === 1 && ranked.length > 1;
    setTimeout(() => { if (view?.phase !== "podium") return; if (won) { confetti(); sfx.win(); } else { confetti(50); sfx.go(); } }, 6500);
    const myScore = P(v.you)?.score || 0;
    celebrate(record((s) => {
      s.games = (s.games || 0) + 1;
      if (won) s.wins = (s.wins || 0) + 1;
      s.bestGame = Math.max(s.bestGame || 0, myScore);
      if (g.daily && s.lastDaily !== g.daily) {
        s.streak = s.lastDaily === g.daily - 1 ? (s.streak || 0) + 1 : 1;
        s.lastDaily = g.daily; s.dailies = (s.dailies || 0) + 1;
        s.bestStreak = Math.max(s.bestStreak || 0, s.streak);
      }
    }));
    if (g.daily) finishDaily(myScore, g.daily);
  }
  const firsts = ranked.filter((p) => place(ranked, p.id) === 1);
  const meWon = firsts.some((p) => p.id === v.you) && ranked.length > 1;
  let title = g.daily ? `Daily Stump #${g.daily}` : firsts.length > 1 ? "It's a tie!" : meWon ? "You win!" : firsts[0] ? `${firsts[0].name} wins!` : "Final scores";
  let sub = g.daily ? "" : firsts.length > 1 ? firsts.map((p) => esc(p.name)).join(" & ") + ` on ${fmt(firsts[0].score)}` : firsts[0] ? `with ${fmt(firsts[0].score)} points` : "";
  if (tr) {
    title = tr.won.length > 1 ? "It's a tie!" : tr.mine ? "Your team wins!" : `${TEAM_NAMES[tr.won[0].id]} wins!`;
    sub = tr.won.length > 1 ? tr.won.map((t) => TEAM_NAMES[t.id]).join(" & ") + ` on ${fmt(tr.best)}` : `${tr.mine ? TEAM_NAMES[tr.won[0].id] + " " : ""}with ${fmt(tr.best)} points`;
  }
  $("podiumTitle").textContent = g.daily ? "Daily done" : "Game over";
  $("endHead").innerHTML = `<span class="rtags"><span class="rtag">${g.daily ? "Daily" : "Final results"}</span><small class="rcat">${g.rounds} rounds</small>${v.settings?.pack && PACKS[v.settings.pack] ? `<small class="rcat">${esc(PACKS[v.settings.pack].name)}</small>` : ""}</span><span class="rq">${esc(title)}</span>${sub ? `<small class="esub">${sub}</small>` : ""}`;
  // your game, unless it was just you; in a team game, how your team did
  const me = P(v.you), myTeam = tr && me ? v.teams.find((t) => t.id === me.team) : null;
  const pool = myTeam ? v.teams : ranked, mine = myTeam || me;
  const myPlace = myTeam ? 1 + v.teams.filter((t) => t.score > myTeam.score).length : place(ranked, v.you);
  const gap = (myTeam ? tr.best : firsts[0]?.score || 0) - (mine?.score || 0);
  const tied = myTeam ? tr.won.length > 1 : firsts.length > 1;
  const tc = ["", "q4", "q1", "q2"][myPlace] || "q3";
  $("myGame").innerHTML = g.daily || pool.length < 2 || !me ? "" : `<div class="mr ${tc}${myPlace === 1 && !tied ? " champ" : ""}" style="animation-delay:1.9s">${stumpy(me.look, myPlace === 1 ? "wow" : myPlace <= 3 ? "happy" : "sad")}<div class="mrt"><small>${myTeam ? `Your team: ${TEAM_NAMES[myTeam.id]}` : "Your game"}</small><b>${myPlace === 1 ? (tied ? "Tied for 1st!" : myTeam ? "Your team won!" : "You won it!") : `${ordinal(myPlace)} of ${pool.length}`}</b></div><em>${myPlace === 1 ? "Champion" : gap ? `${fmt(gap)} behind` : "So close"}</em><span class="mrp">${fmt(mine.score)}</span></div>`;
  renderScores($("finalScores"), false);
  $("bestTitle").textContent = g.daily ? "Your rarest finds" : "Big Brain moments";
  $("bestList").innerHTML = g.best.length ? g.best.map((b) => `<li><b>“${esc(b.text)}”</b>${g.daily ? "" : esc(P(b.pid)?.name || "?") + " · "}${esc(b.q)}</li>`).join("") : `<li class="note">${g.daily ? "No rare ones today. Go deeper tomorrow!" : "No lone deep cuts this game."}</li>`;
  const host = isHost() && v.kind !== "quick";
  $("againBtn").hidden = !host || !!g.daily;
  $("toLobbyBtn").hidden = !host || !!g.daily || kindNow === "solo";
  $("shareBtn").hidden = !g.daily && v.players.filter((p) => !p.bot).length < 1;
  document.querySelector(".podium-grid .chatbox").hidden = !!g.daily;
  $("podiumNote").textContent = v.kind === "quick" ? (v.startsIn ? `Next game in ${Math.ceil(v.startsIn / 1000)}s` : "") : g.daily ? "" : host ? "" : "Waiting for the host…";
}
$("againBtn").onclick = () => send({ t: "again" });
$("toLobbyBtn").onclick = () => send({ t: "lobby" });

/* ---------- daily ---------- */

function shareText(d) {
  const lines = d.log.map((r, i) => `${["❓", "🔒", "💥"][i] || "❓"} ${emojis(r)} ${fmt(r?.pts)}`);
  return `Stumpr Daily #${d.day} 🧠 ${fmt(d.score)}\n${lines.join("\n")}\nstumpr.party`;
}
const emojis = (r) => (r?.tiers || []).slice(0, 8).map((t) => TIER_EMOJI[t]).join("") || "🌚";
// the same row of rarity colours on screen, as little pixel squares
const squares = (r) => (r?.tiers || []).slice(0, 8).map((t) => `<i class="tq t${t}"></i>`).join("") || ico("moon");
// the rounds of today's daily so far, as a row of boxes
function renderRun(el, live) {
  const g = view.game;
  el.innerHTML = `<h2>Today's run</h2><div class="run">` + Array.from({ length: g.rounds }, (_, i) => {
    const r = dailyLog[i], cur = i === g.round && !r;
    return `<div class="rs ${r ? "done" : cur ? "cur" : ""}"><small>Round ${i + 1}</small><b>${r ? fmt(r.pts) : cur ? (live ? fmt(live) : "…") : "?"}</b><span>${r ? squares(r) : cur ? "playing" : ""}</span></div>`;
  }).join("") + `</div><div class="run-total">Total <b>${fmt(P(view.you)?.score)}</b></div>`;
}
function untilTomorrow() {
  const ms = 86400000 - (Date.now() % 86400000);
  return `${Math.floor(ms / 3600000)}h ${Math.floor(ms / 60000) % 60}m`;
}
function finishDaily(score, n) {
  const d = { day: n, score, log: dailyLog };
  store(localStorage, "stumpr.daily." + n, JSON.stringify(d));
  const s = stats();
  $("stage").innerHTML = `<div class="card daily-sum">
    <div class="ds-top"><span>Your score</span>${s.streak > 1 ? `<span class="streak">${ico("fire")} ${s.streak} day streak</span>` : ""}</div>
    <div class="big">${fmt(score)}</div>
    <ol class="ds-rounds">${d.log.map((r, i) => `<li><small>${i + 1}</small><span class="q">${esc(r?.q || "")}</span><span class="e">${emojis(r)}</span><b>${fmt(r?.pts)}</b></li>`).join("")}</ol>
    <div class="ds-next">Next Daily Stump in <b>${untilTomorrow()}</b></div>
  </div>`;
}
async function share(d) {
  const text = shareText(d);
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast("Copied! Paste it anywhere."); } } catch {}
}
$("shareBtn").onclick = async () => {
  if (view?.game?.daily) return share(JSON.parse(store(localStorage, "stumpr.daily." + day)));
  // a normal game: your place, score and best deep cut
  const ranked = [...view.players].filter((p) => !p.left || p.score).sort((a, b) => b.score - a.score);
  const me = P(view.you), pl = place(ranked, view.you), cut = view.game.best.find((b) => b.pid === view.you);
  const text = `${pl === 1 ? "🏆 I won" : `I came ${ordinal(pl)} of ${ranked.length}`} at Stumpr with ${fmt(me?.score || 0)} points 🧠${cut ? `
My deep cut: “${cut.text}”` : ""}
stumpr.party`;
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast("Copied! Paste it anywhere."); } } catch {}
};
function showDailyDone(d) {
  modal(`<h2>Daily Stump #${d.day}</h2><p>You already played today's. New one at midnight UTC.</p><div class="daily-sum"><div class="big">${fmt(d.score)}</div></div><pre style="font:inherit;white-space:pre-wrap">${esc(shareText(d))}</pre><button class="btn go" id="dShare" type="button" style="width:100%">Share</button>`);
  $("dShare").onclick = () => share(d);
}

/* ---------- the clock ---------- */

function frame() {
  requestAnimationFrame(frame);
  if (!view) return;
  const left = Math.max(0, endsAt - performance.now());
  const s = Math.ceil(left / 1000);
  if (view.phase === "intro" && $("introCount").textContent !== String(s)) { const c = $("introCount"); c.textContent = s; if (s > 0 && s <= 3) tone(s === 1 ? 880 : 660, 0.09, "square", 0.05); c.style.animation = "none"; void c.offsetWidth; c.style.animation = ""; }
  if (view.phase === "play" || view.phase === "intro") {
    const frac = span ? left / span : 0;
    $("timerBar").style.transform = `scaleX(${frac})`;
    $("timerBar").parentElement.classList.toggle("mid", frac < 0.5);
    const hurry = view.phase === "play" && left < 6000;
    $("timerBar").parentElement.classList.toggle("hurry", hurry);
    $("timeLeft").textContent = s; $("timeLeft").classList.toggle("hurry", hurry);
    const low = view.phase === "play" && left < 10000 && left > 0;
    document.body.classList.toggle("lowtime", low); document.body.classList.toggle("final", low && left < 4000);
    if ($("timerNum").textContent !== String(s)) { $("timerNum").textContent = s; if (low) { kick($("timeLeft"), "pop"); kick($("timerNum").parentElement, "pop"); } }
    // a soft beep every second, and the sharper tick for the last few
    if (view.phase === "play" && s !== lastTick && s > 0) { const first = lastTick === null || lastTick < s; lastTick = s; if (!first) hurry ? sfx.tick() : sfx.sec(); }
  }
  if (view.phase === "reveal") { const n = `${view.game?.round + 1 >= view.game?.rounds ? "Results" : "Next round"} in ${Math.max(0, Math.ceil((endsAt - performance.now()) / 1000))}s`; if ($("nextNote").textContent !== n) $("nextNote").textContent = n; }
  if (view.phase !== "play" && document.body.classList.contains("lowtime")) document.body.classList.remove("lowtime", "final");
  if (view.phase === "lobby" && view.kind === "quick") waitTick();
  if (view.phase === "podium" && view.kind === "quick" && startsAt) $("podiumNote").textContent = `Next game in ${Math.max(0, Math.ceil((startsAt - performance.now()) / 1000))}s`;
}
requestAnimationFrame(frame);

/* ---------- start-up ---------- */

for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => { try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); if (musicOn) { music.start(); amb.start(); } } catch {} }, { once: true, capture: true });

const joinCode = (params.get("r") || "").toUpperCase();
if (/^[A-Z]{5,6}$/.test(joinCode)) {
  if ($("name").value.trim()) goServer(async () => joinCode, false);
  else { $("code").value = joinCode; $("name").focus(); toast("Pick a name, then press Join."); }
}
