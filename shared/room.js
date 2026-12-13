// The whole game with no network code, so the server and the offline mode run the same rules.
// All state is plain JSON in `this.s`.
import { PROMPTS, PROMPT_BY_ID, TIERS, tierOf, PACKS } from "./prompts.js";
import { find, lucky, firstLetter, letters, key, why } from "./match.js";

export const MAX_PLAYERS = 20;
export const LOOKS = { colors: 10, tops: 12 };
export const TEAM_NAMES = ["Team Red", "Team Blue", "Team Green", "Team Gold"];
const QUICK_SIZE = 4;
const SOLO_BOTS = 3;
const BOT_NAMES = ["Milo", "Juno", "Pixel", "Ziggy", "Nova", "Bean", "Waffles", "Taco", "Echo", "Rex", "Luna", "Mochi", "Biscuit", "Noodle", "Sprocket", "Kiwi", "Dot", "Banjo"];
const T = { intro: 3000, hive: 25000, revealBase: 10000, revealEach: 400, revealMax: 24000, quickStart: 10000, quickAgain: 25000, lobbyGrace: 20000, empty: 90000 };
const MAX_ANSWERS = 40, HIVE_ANSWERS = 3, BONUS = 1000, MAX_TRIES = 12, MAX_MISSES = 80;
// only real answers count: toward the limits and the number on your card; misses are just ignored
const good = (a) => a.k >= 0 && !a.bad;
// what each round type means when everyone gets just one answer
const ONE_NOTES = {
  classic: "One answer each. The rarer it is, the more it scores. Same answer as someone? You split it.",
  letter: "One answer, and it must start with the letter. Points ×1.5.",
  hive: "Flip it! Say what most people will say. You score for everyone who matches you.",
  double: "The last round. One answer, and it counts twice.",
};
export const TYPES = {
  classic: { name: "Stump them", note: "Rare answers score big. Shared answers split the points.", mult: 1 },
  letter: { name: "Letter Lock", note: "Every answer must start with the letter. Points ×1.5.", mult: 1.5 },
  hive: { name: "Hivemind", note: "Flip it! Match the crowd. Just 3 answers, each one scores for every player who said it too.", mult: 1 },
  double: { name: "Double Stakes", note: "The last round. Every point counts twice.", mult: 2 },
};
const BAD = /\b(fuck\w*|shit\w*|bitch\w*|cunt\w*|nigg\w*|fag\w*|retard\w*|rape\w*|whore\w*|slut\w*|dick|cock|pussy)\b/gi;

export const cleanText = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).replace(BAD, "***");
const rand = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rand(a.length)];
const between = (a, b) => a + rand(b - a);

// the same numbers for everyone on the same day
function seeded(seed) {
  let x = seed >>> 0 || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}
const DAY0 = Date.UTC(2026, 11, 5);
export const dailyNumber = (now) => Math.floor((now - DAY0) / 86400000) + 1;

export function freshState(code, kind, now) {
  return {
    code, kind, // "party" | "quick" | "solo" | "daily"
    open: false, players: [], hostId: null, nextId: 1,
    settings: { rounds: 5, time: 45, oneTime: 20, pack: "classic", mode: kind === "quick" ? "many" : "one", teams: 0 },
    phase: "lobby", game: null, deadline: 0, botAt: 0, startAt: 0, emptyAt: now + T.empty,
    chat: [], chatId: 0, stamp: 0, recent: [],
  };
}

// bots are not all alike: most are casual, some are decent, a few are really sharp
const botSkill = () => { const r = Math.random(); return r < 0.35 ? 0.05 + Math.random() * 0.25 : r < 0.75 ? 0.3 + Math.random() * 0.3 : r < 0.94 ? 0.6 + Math.random() * 0.25 : 0.85 + Math.random() * 0.15; };

export class Room {
  constructor(state) {
    this.s = state;
    this.busy = false;
  }

  player(id) { return this.s.players.find((p) => p.id === id); }
  humans() { return this.s.players.filter((p) => !p.bot); }
  inPlay() { return !["lobby", "podium"].includes(this.s.phase); }

  say(text, from = null) {
    this.s.chat.push({ n: ++this.s.chatId, from, text });
    if (this.s.chat.length > 60) this.s.chat.shift();
  }

  addPlayer(name, token, bot, look = {}) {
    const taken = new Set(this.s.players.map((p) => p.name.toLowerCase()));
    let n = name, i = 2;
    while (taken.has(n.toLowerCase())) n = `${name} ${i++}`;
    const ok = (v, max) => Number.isInteger(v) && v >= 0 && v < max;
    const p = {
      id: "p" + this.s.nextId++, token, name: n, bot, connected: true, score: 0, goneAt: 0, lastChat: 0,
      look: { c: ok(look.c, LOOKS.colors) ? look.c : rand(LOOKS.colors), t: ok(look.t, LOOKS.tops) ? look.t : rand(LOOKS.tops) },
      skill: bot ? botSkill() : 0,
    };
    if (this.teams()) p.team = this.smallestTeam();
    this.s.players.push(p);
    return p;
  }

  addBot() {
    if (this.s.players.length >= MAX_PLAYERS) return null;
    const taken = new Set(this.s.players.map((p) => p.name));
    const free = BOT_NAMES.filter((n) => !taken.has(n));
    return this.addPlayer(pick(free.length ? free : BOT_NAMES), null, true);
  }

  join(token, name, now, look, seen) {
    let p = this.s.players.find((x) => !x.bot && x.token === token);
    if (p) {
      p.connected = true; p.goneAt = 0; p.left = false;
    } else {
      if (this.s.kind === "daily" && this.humans().length) return { error: "That's someone else's daily." };
      if (!this.inPlay()) this.prune();
      if (this.s.players.length >= MAX_PLAYERS) {
        const bot = this.s.players.find((x) => x.bot);
        if (!bot) return { error: "That room is full." };
        this.remove(bot.id, now);
      }
      p = this.addPlayer(cleanText(name, 16) || "Player", token, false, look || {});
      this.say(`${p.name} joined`);
    }
    if (Array.isArray(seen)) p.seen = seen.filter((id) => typeof id === "string" && PROMPT_BY_ID[id]).slice(-150);
    if (!this.player(this.s.hostId) || this.player(this.s.hostId).bot) this.s.hostId = p.id;
    this.s.emptyAt = 0;
    if (this.s.kind === "quick" && !this.inPlay() && !this.s.startAt) this.s.startAt = now + T.quickStart;
    if (this.s.kind === "solo" && this.s.autoBots !== false && this.s.phase === "lobby") while (this.s.players.length < SOLO_BOTS + 1) this.addBot();
    if (this.s.kind === "daily" && this.s.phase === "lobby") this.start(now);
    return { id: p.id };
  }

  disconnect(id, now) {
    const p = this.player(id);
    if (!p || p.bot) return;
    p.connected = false; p.goneAt = now;
    this.passHost();
    if (!this.humans().some((x) => x.connected)) this.s.emptyAt = now + T.empty;
    this.checkDone(now);
  }

  passHost() {
    const h = this.player(this.s.hostId);
    if (h && h.connected) return;
    const next = this.humans().find((p) => p.connected);
    if (next) this.s.hostId = next.id;
  }

  remove(id, now) {
    const i = this.s.players.findIndex((p) => p.id === id);
    if (i < 0) return;
    const p = this.s.players[i];
    // someone who walks out mid-game stays on the scoreboard, greyed out, until the game ends
    if (!p.bot && this.s.game && this.s.phase !== "lobby") { p.left = true; p.connected = false; p.token = null; p.goneAt = now; }
    else this.s.players.splice(i, 1);
    if (!p.bot) this.say(`${p.name} left`);
    this.passHost();
    if (!this.humans().some((x) => x.connected)) { this.s.emptyAt = now + (this.humans().some((x) => !x.left) ? T.empty : 500); this.s.startAt = 0; }
    this.checkDone(now);
  }

  prune() { this.s.players = this.s.players.filter((p) => !p.left); }

  /* ---------- teams ---------- */

  // 0 means everyone for themselves; 2 to 4 teams in party and bot rooms
  teams() { return ["party", "solo"].includes(this.s.kind) ? this.s.settings.teams || 0 : 0; }
  smallestTeam() {
    const n = this.teams(), size = Array(n).fill(0);
    for (const p of this.s.players) if (!p.left && p.team >= 0 && p.team < n) size[p.team]++;
    return size.indexOf(Math.min(...size));
  }
  // deal everyone out evenly: people first so they spread across teams, then the bots fill in
  shuffleTeams() {
    const n = this.teams();
    for (const p of this.s.players) delete p.team;
    if (!n) return;
    const mix = (a) => a.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    for (const p of [...mix(this.humans()), ...mix(this.s.players.filter((x) => x.bot))]) p.team = this.smallestTeam();
  }
  // each team's score is everyone on it added up
  teamScores() {
    const n = this.teams();
    if (!n) return null;
    return Array.from({ length: n }, (_, t) => {
      const on = this.s.players.filter((p) => p.team === t && (!p.left || p.score));
      return { id: t, score: on.reduce((a, p) => a + p.score, 0), last: on.reduce((a, p) => a + (p.last || 0), 0), pids: on.map((p) => p.id) };
    });
  }

  /* ---------- a game ---------- */

  plan() {
    const s = this.s;
    if (s.kind === "daily") {
      const day = dailyNumber(Date.now());
      const r = seeded(day * 7919);
      const pool = PROMPTS.filter((p) => !p.fresh && p.core >= 50);
      const picks = [];
      while (picks.length < 3) { const p = pool[Math.floor(r() * pool.length)]; if (!picks.includes(p)) picks.push(p); }
      const ls = letters(picks[1], 6);
      return [
        { pid: picks[0].id, type: "classic" },
        { pid: picks[1].id, type: "letter", letter: ls[Math.floor(r() * ls.length)].toUpperCase() },
        { pid: picks[2].id, type: "double" },
      ];
    }
    const n = s.settings.rounds;
    const types = [];
    for (let i = 0; i < n; i++) {
      if (s.settings.mode !== "twist") types.push("classic");
      else if (i === n - 1) types.push("double");
      else if (i === 1 || i === 5) types.push("letter");
      else if (i === 3) types.push("hive");
      else types.push("classic");
    }
    const pool = PROMPTS.filter((p) => s.settings.pack === "all" || p.pack === s.settings.pack);
    const used = new Set();
    // every player in the room counts: a question nobody has had beats one a few have had,
    // and one someone had long ago beats one they just had
    const people = this.humans();
    const heat = (id) => people.reduce((sum, h) => { const at = (h.seen || []).lastIndexOf(id); return at < 0 ? sum : sum + 1000 + (150 - ((h.seen.length - at))); }, 0);
    return types.map((type) => {
      const fits = (p) => !used.has(p.id) && !s.recent.includes(p.id) && (type !== "letter" || p.answers.length >= 45);
      let options = pool.filter(fits);
      if (options.length) {
        const ranked = options.map((p) => [heat(p.id), p]).sort((a, b) => a[0] - b[0]);
        const fresh = ranked.filter(([h]) => h === 0);
        options = (fresh.length ? fresh : ranked.slice(0, Math.max(3, Math.ceil(ranked.length / 5)))).map(([, p]) => p);
      }
      if (!options.length) options = pool.filter((p) => !used.has(p.id) && (type !== "letter" || p.answers.length >= 45));
      if (!options.length) options = PROMPTS.filter((p) => !used.has(p.id) && p.answers.length >= 45);
      const p = pick(options);
      used.add(p.id);
      s.recent = [...s.recent.slice(-30), p.id];
      for (const h of people) h.seen = [...(h.seen || []).filter((x) => x !== p.id), p.id].slice(-150);
      return type === "letter" ? { pid: p.id, type, letter: pick(letters(p, 5)).toUpperCase() } : { pid: p.id, type };
    });
  }

  start(now) {
    if (this.inPlay() && this.s.phase !== "podium") return;
    const s = this.s;
    s.players = s.players.filter((p) => p.bot || p.connected);
    if (s.kind === "quick") while (s.players.length < QUICK_SIZE) this.addBot();
    if (!s.players.length) return;
    for (const p of s.players) { p.score = 0; p.last = 0; }
    s.game = { round: -1, rounds: this.plan(), answers: {}, done: [], next: [], result: null, best: [], botNext: {} };
    s.startAt = 0;
    this.nextRound(now);
  }

  round() { const g = this.s.game; return g && g.rounds[g.round]; }

  nextRound(now) {
    const s = this.s, g = s.game;
    g.round++;
    if (g.round >= g.rounds.length) return this.finish(now);
    g.answers = {}; g.done = []; g.next = []; g.result = null; g.botNext = {};
    s.phase = "intro"; s.deadline = now + T.intro; s.botAt = 0; s.stamp++;
  }

  startPlay(now) {
    const s = this.s, g = s.game, r = this.round();
    s.phase = "play"; s.stamp++;
    s.deadline = now + this.playTime();
    for (const p of s.players) if (p.bot) g.botNext[p.id] = now + between(2200, 6000);
    this.setBotAt();
  }

  setBotAt() {
    const t = Object.values(this.s.game.botNext);
    this.s.botAt = t.length ? Math.min(...t) : 0;
  }

  // the main game: one answer each, go for the rarest. The Daily keeps the many-answer rules.
  one() { return this.s.kind !== "daily" && this.s.settings.mode !== "many"; }
  limit() { return this.one() ? MAX_TRIES : this.round().type === "hive" ? HIVE_ANSWERS : MAX_ANSWERS; }
  locked(id) { return (this.s.game.answers[id] || []).some((a) => a.k >= 0 && !a.bad); }

  // returns an error for the player, or nothing
  answer(id, text, now) {
    const s = this.s, g = s.game, r = this.round();
    if (s.phase !== "play") return;
    const p = this.player(id);
    if (!p || p.left) return;
    const t = cleanText(text, 40);
    if (!t || !/[\p{L}\p{N}]/u.test(t)) return;
    const mine = (g.answers[id] ||= []);
    if (this.one() && this.locked(id)) return "Your answer is locked in.";
    if (this.one() && mine.length >= MAX_TRIES) return "Out of tries!";
    if (mine.filter(good).length >= this.limit()) return r.type === "hive" ? "That's your 3 for Hivemind." : "That's plenty!";
    if (mine.length - mine.filter(good).length >= MAX_MISSES) return "That's plenty!";
    const prompt = PROMPT_BY_ID[r.pid];
    const k = find(prompt, t);
    if (k >= 0 ? mine.some((a) => a.k === k) : mine.some((a) => a.k < 0 && key(a.t) === key(t))) return "You already said that.";
    const a = { t, k, at: now - (s.deadline - this.playTime()) };
    if (k >= 0 && r.letter && firstLetter(prompt.answers[k][0]) !== r.letter.toLowerCase()) a.bad = "letter";
    // a miss we know nothing about gets an autocorrect: "Did you mean …?"
    // nothing is sent for you: the player sees "Did you mean …?" and decides (a reply starting with "?")
    if (k < 0 && !why(prompt, t)) { const l = lucky(prompt, t, mine.filter((x) => x.k >= 0).map((x) => x.k)); if (l >= 0 && !mine.some((x) => x.k === l)) return "?" + prompt.answers[l][0]; }
    if (a.k < 0) { const w = why(prompt, t); if (w) a.why = w; }
    mine.push(a);
    // a miss costs nothing; a real answer locks you in
    if (this.one()) { if (this.locked(id) && !g.done.includes(id)) { g.done.push(id); this.checkDone(now); } return; }
    if (g.done.includes(id)) g.done = g.done.filter((x) => x !== id);
  }

  // one-answer rounds are short and snappy; many-answer rounds use the longer timer
  playTime() { return this.one() ? (this.s.settings.oneTime || 20) * 1000 : this.round().type === "hive" ? T.hive : this.s.settings.time * 1000; }

  checkDone(now) {
    const s = this.s, g = s.game;
    if (!g) return;
    // with one answer each, wait for the bots to lock in too
    const people = this.one() && s.phase === "play" ? s.players.filter((p) => !p.left && (p.bot || p.connected)) : this.humans().filter((p) => p.connected);
    if (s.phase === "play" && people.length && people.every((p) => g.done.includes(p.id))) s.deadline = Math.min(s.deadline, now + 800);
    if (s.phase === "reveal" && people.length && people.every((p) => g.next.includes(p.id))) s.deadline = Math.min(s.deadline, now + 400);
  }

  score(now) {
    const s = this.s, g = s.game, r = this.round();
    const prompt = PROMPT_BY_ID[r.pid];
    const mult = TYPES[r.type].mult;
    const n = prompt.answers.length;
    const groups = new Map();
    const wrong = [];
    for (const [pid, list] of Object.entries(g.answers)) {
      for (const a of list) {
        if (a.k < 0 || a.bad) { wrong.push({ pid, t: a.t, why: a.bad || "unknown", note: a.why || null }); continue; }
        if (!groups.has(a.k)) groups.set(a.k, { k: a.k, text: prompt.answers[a.k][0], tier: tierOf(a.k, n, prompt.core), pids: [], typed: {} });
        const gr = groups.get(a.k);
        gr.pids.push(pid); gr.typed[pid] = a.t;
      }
    }
    const per = {};
    const give = (pid, pts) => { per[pid] = (per[pid] || 0) + pts; };
    const list = [...groups.values()];
    for (const gr of list) {
      if (r.type === "hive") {
        gr.base = 0;
        gr.each = Math.min(5, gr.pids.length - 1) * 1000;
      } else {
        gr.base = Math.round(TIERS[gr.tier].pts * mult);
        gr.each = Math.round(gr.base / gr.pids.length);
      }
      for (const pid of gr.pids) give(pid, gr.each);
    }
    // the round's best answer that only one player thought of
    let bonus = null;
    if (r.type !== "hive") {
      const lone = list.filter((gr) => gr.pids.length === 1);
      const top = Math.max(0, ...lone.map((gr) => gr.k));
      const best = lone.find((gr) => gr.k === top);
      if (best && best.tier >= 2) { bonus = { pid: best.pids[0], k: best.k, text: best.text, pts: BONUS }; give(best.pids[0], BONUS); }
    }
    list.sort((a, b) => b.each - a.each || b.pids.length - a.pids.length || a.k - b.k);
    // great answers nobody found
    const said = new Set(list.map((gr) => gr.k));
    const fits = (i) => !said.has(i) && (!r.letter || firstLetter(prompt.answers[i][0]) === r.letter.toLowerCase());
    const pool = [];
    for (let i = n - 1; i >= 0 && pool.length < 30; i--) if (fits(i) && tierOf(i, n, prompt.core) >= 3) pool.push(i);
    const missed = [];
    while (missed.length < 4 && pool.length) missed.push(pool.splice(rand(pool.length), 1)[0]);
    const commonMissed = [];
    for (let i = 0; i < n && commonMissed.length < 2; i++) if (fits(i)) commonMissed.push(i);
    for (const p of s.players) { p.last = per[p.id] || 0; p.score += p.last; }
    // little trophies for the round
    const awards = [];
    const valid = {}, lone = {}, first = {};
    for (const gr of list) for (const pid of gr.pids) { valid[pid] = (valid[pid] || 0) + 1; if (gr.pids.length === 1) lone[pid] = (lone[pid] || 0) + 1; }
    for (const [pid, mine] of Object.entries(g.answers)) { const a = mine.find((x) => x.k >= 0 && !x.bad); if (a) first[pid] = a.at; }
    const top = (obj, min) => { const e = Object.entries(obj).filter(([, v]) => v >= min).sort((a, b) => b[1] - a[1]); return e.length && (!e[1] || e[1][1] < e[0][1]) ? e[0] : null; };
    const crowd = [...list].sort((a, b) => b.pids.length - a.pids.length)[0];
    if (crowd && crowd.pids.length >= 2) awards.push({ id: "herd", icon: "sheep", title: "Great minds", text: `“${crowd.text}” ×${crowd.pids.length}`, pids: crowd.pids });
    const wolf = r.type !== "hive" && top(lone, 2);
    if (wolf) awards.push({ id: "wolf", icon: "wolf", title: "Lone wolf", text: `${wolf[1]} answers nobody else had`, pids: [wolf[0]] });
    const machine = top(valid, 4);
    if (machine) awards.push({ id: "machine", icon: "keys", title: "Answer machine", text: `${machine[1]} answers that counted`, pids: [machine[0]] });
    const quick = Object.entries(first).sort((a, b) => a[1] - b[1])[0];
    if (quick && Object.keys(first).length > 1) awards.push({ id: "quick", icon: "bolt", title: "Quick draw", text: `first answer in ${(Math.max(0, quick[1]) / 1000).toFixed(1)}s`, pids: [quick[0]] });
    g.result = {
      awards,
      cat: PACKS[prompt.pack]?.name || "",
      groups: list.map((gr) => ({ text: gr.text, tier: gr.tier, pids: gr.pids, each: gr.each, base: gr.base, typed: gr.typed })),
      wrong: wrong.slice(0, 60), per, bonus,
      missed: missed.sort((a, b) => b - a).map((i) => ({ text: prompt.answers[i][0], tier: tierOf(i, n, prompt.core) })),
      obvious: commonMissed.map((i) => prompt.answers[i][0]),
    };
    if (bonus) g.best.push({ round: g.round, q: prompt.q, text: bonus.text, pid: bonus.pid });
    // computer players react to the results
    const bots = s.players.filter((p) => p.bot);
    if (bots.length && Math.random() < 0.55) {
      const b = pick(bots);
      const mine = list.find((gr) => gr.pids.includes(b.id) && gr.pids.length === 1 && gr.tier >= 3);
      const shared = list.find((gr) => gr.pids.includes(b.id) && gr.pids.length >= 3);
      const lines = mine ? [`nobody else had ${mine.text}? nice`, `${mine.text}!! big brain`, `called it. ${mine.text}.`]
        : shared ? [`ugh, ${shared.pids.length} of us said ${shared.text}`, `${shared.text} was too obvious huh`]
        : result_lines;
      this.say(pick(lines), b.id);
    }
  }

  reveal(now) {
    const s = this.s, g = s.game;
    this.score(now);
    s.phase = "reveal"; s.botAt = 0; s.stamp++;
    const n = g.result.groups.length;
    s.deadline = now + Math.min(T.revealMax, T.revealBase + n * T.revealEach);
  }

  finish(now) {
    const s = this.s;
    s.phase = "podium"; s.deadline = 0; s.botAt = 0; s.stamp++;
    const ranked = [...s.players].filter((p) => !p.left || p.score > 0).sort((a, b) => b.score - a.score);
    const teams = this.teamScores();
    if (teams) {
      const best = Math.max(...teams.map((t) => t.score)), won = teams.filter((t) => t.score === best);
      this.say(won.length > 1 ? `It's a tie between ${won.map((t) => TEAM_NAMES[t.id]).join(" and ")}!` : `${TEAM_NAMES[won[0].id]} wins with ${best.toLocaleString("en-US")}!`);
    } else if (ranked[0] && s.kind !== "daily") this.say(`${ranked[0].name} wins with ${ranked[0].score.toLocaleString("en-US")}!`);
    s.startAt = s.kind === "quick" ? now + T.quickAgain : 0;
  }

  toLobby(now) {
    this.prune();
    for (const p of this.s.players) { p.score = 0; p.last = 0; }
    this.s.phase = "lobby"; this.s.game = null; this.s.deadline = 0; this.s.botAt = 0; this.s.stamp++;
    this.s.startAt = this.s.kind === "quick" ? now + T.quickStart : 0;
  }

  /* ---------- computer players ---------- */

  botAnswer(b, now) {
    const g = this.s.game, r = this.round();
    const prompt = PROMPT_BY_ID[r.pid];
    const mine = g.answers[b.id] || [];
    const goal = r.type === "hive" ? HIVE_ANSWERS : Math.round(3 + b.skill * 7);
    if (this.one() ? this.locked(b.id) || mine.length >= MAX_TRIES : mine.length >= goal) { delete g.botNext[b.id]; return; }
    let idx = prompt.answers.map((_, i) => i).filter((i) => !mine.some((a) => a.k === i));
    if (r.letter) idx = idx.filter((i) => firstLetter(prompt.answers[i][0]) === r.letter.toLowerCase());
    if (!idx.length) { delete g.botNext[b.id]; return; }
    // bots mostly blurt the obvious stuff; the sharper ones dig a little deeper
    const curve = r.type === "hive" ? 4 : 1 / (0.08 + b.skill * 0.42) - 1;
    // and they rarely know the deep cuts past the hand-picked list
    const known = idx.filter((x) => x < (prompt.core || prompt.answers.length));
    if (known.length && Math.random() > 0.03 + b.skill * b.skill * 0.3) idx = known;
    const i = idx[Math.min(idx.length - 1, Math.floor(Math.pow(Math.random(), curve) * idx.length))];
    let text = prompt.answers[i][0];
    if (Math.random() < 0.18 - b.skill * 0.12 && text.length > 6) { const c = between(1, text.length - 1); text = text.slice(0, c) + text.slice(c + 1); }
    // sometimes they just say something from a different topic entirely
    if (Math.random() < 0.18 - b.skill * 0.2) text = pick(pick(PROMPTS).answers)[0];
    if (Math.random() < 0.1 - b.skill * 0.08) text = pick(["idk", "umm", "pass", "uhh", "wait what"]);
    this.answer(b.id, text.toLowerCase(), now);
    g.botNext[b.id] = now + between(3500, 9000) - b.skill * 1500;
  }

  /* ---------- messages ---------- */

  handle(id, m, now) {
    const p = this.player(id);
    if (!p || !m) return;
    const host = id === this.s.hostId && this.s.kind !== "quick";
    const s = this.s, g = s.game;
    switch (m.t) {
      case "start":
        if (!host || s.phase !== "lobby") return;
        return this.start(now);
      case "again":
        if (host && s.phase === "podium") this.start(now);
        return;
      case "lobby":
        if (host && s.phase === "podium") this.toLobby(now);
        return;
      case "addbot":
        if (host && !this.inPlay() && !this.addBot()) return "The room is full.";
        return;
      case "kick":
        if (host && !this.inPlay() && m.id !== id) { const k = this.player(m.id); if (k) { if (!k.bot) k.token = null; this.remove(m.id, now); } }
        return;
      case "settings":
        if (!host || this.inPlay()) return;
        if ([3, 5, 7].includes(m.rounds)) s.settings.rounds = m.rounds;
        if ([30, 45, 60, 90].includes(m.time)) s.settings.time = m.time;
        if ([10, 15, 20].includes(m.time)) s.settings.oneTime = m.time;
        if (PACKS[m.pack]) s.settings.pack = m.pack;
        if (["one", "many", "twist"].includes(m.mode)) s.settings.mode = m.mode;
        if (typeof m.open === "boolean" && s.kind === "party") s.open = m.open;
        if ([0, 2, 3, 4].includes(m.teams) && m.teams !== (s.settings.teams || 0) && ["party", "solo"].includes(s.kind)) { s.settings.teams = m.teams; this.shuffleTeams(); }
        return;
      // pick your own team in the lobby; the host can deal everyone out again
      case "team":
        if (!this.inPlay() && Number.isInteger(m.team) && m.team >= 0 && m.team < this.teams()) p.team = m.team;
        return;
      case "shuffle":
        if (host && !this.inPlay()) this.shuffleTeams();
        return;
      case "ans":
        return this.answer(id, m.text, now);
      case "done":
        if (s.phase === "play" && !g.done.includes(id)) { g.done.push(id); this.checkDone(now); }
        return;
      case "next":
        if (s.phase !== "reveal") return;
        if (host && s.kind !== "quick" && m.force) { s.deadline = Math.min(s.deadline, now + 200); return; }
        if (!g.next.includes(id)) { g.next.push(id); this.checkDone(now); }
        return;
      case "chat": {
        const text = cleanText(m.text, 120);
        if (!text || now - p.lastChat < 700) return;
        p.lastChat = now;
        return this.say(text, id);
      }
      case "look": {
        const ok = (v, max) => Number.isInteger(v) && v >= 0 && v < max;
        if (m.look && ok(m.look.c, LOOKS.colors) && ok(m.look.t, LOOKS.tops)) p.look = { c: m.look.c, t: m.look.t };
        return;
      }
      case "leave":
        return this.remove(id, now);
    }
  }

  nextWake() {
    const s = this.s;
    const times = [s.deadline, s.botAt, s.startAt, s.emptyAt];
    if (s.phase === "lobby") for (const p of this.humans()) if (!p.connected) times.push(p.goneAt + T.lobbyGrace);
    const t = times.filter((x) => x > 0);
    return t.length ? Math.min(...t) : 0;
  }

  get dead() { return this.dying === true; }

  tick(now) {
    if (this.busy) return;
    this.busy = true;
    try {
      const s = this.s;
      if (s.emptyAt && now >= s.emptyAt && !this.humans().some((p) => p.connected)) { this.dying = true; return; }
      if (s.phase === "lobby") for (const p of [...this.humans()]) if (!p.connected && now >= p.goneAt + T.lobbyGrace) this.remove(p.id, now);
      if (s.startAt && now >= s.startAt) {
        s.startAt = 0;
        if (this.humans().some((p) => p.connected)) { if (s.phase === "podium") this.prune(); this.start(now); }
      }
      if (s.phase === "play" && s.botAt && now >= s.botAt) {
        for (const [pid, at] of Object.entries(s.game.botNext)) {
          const b = this.player(pid);
          if (!b) { delete s.game.botNext[pid]; continue; }
          if (at <= now) this.botAnswer(b, now);
        }
        this.setBotAt();
      }
      if (s.deadline && now >= s.deadline) {
        s.deadline = 0;
        if (s.phase === "intro") this.startPlay(now);
        else if (s.phase === "play") this.reveal(now);
        else if (s.phase === "reveal") this.nextRound(now);
      }
    } finally {
      this.busy = false;
    }
  }

  /* ---------- what one player may see ---------- */

  view(id, now) {
    const s = this.s, g = s.game;
    const v = {
      code: s.code, kind: s.kind, open: s.open, phase: s.phase, you: id, hostId: s.kind === "quick" ? null : s.hostId, settings: s.settings,
      left: s.deadline ? Math.max(0, s.deadline - now) : 0,
      startsIn: s.startAt ? Math.max(0, s.startAt - now) : 0,
      players: s.players.map((p) => ({
        team: this.teams() ? p.team ?? null : null,
        id: p.id, name: p.name, look: p.look, bot: p.bot, connected: p.connected, left: !!p.left, score: p.score, last: p.last || 0,
        count: g && s.phase === "play" ? (g.answers[p.id] || []).filter(good).length : 0,
        done: g ? (s.phase === "play" ? g.done : s.phase === "reveal" ? g.next : []).includes(p.id) : false,
      })),
      chat: s.chat,
      teams: this.teamScores(),
    };
    if (!g) return v;
    const r = this.round();
    v.game = { round: g.round, rounds: g.rounds.length, best: g.best };
    if (s.kind === "daily") v.game.daily = dailyNumber(now);
    if (r) {
      const prompt = PROMPT_BY_ID[r.pid];
      v.game.type = r.type; v.game.typeName = TYPES[r.type].name; v.game.typeNote = TYPES[r.type].note; v.game.letter = r.letter || null;
      v.game.limit = this.one() ? 1 : r.type === "hive" ? HIVE_ANSWERS : MAX_ANSWERS;
      if (this.one()) { v.game.one = true; v.game.typeNote = ONE_NOTES[r.type]; }
      v.game.span = s.phase === "intro" ? T.intro : s.phase === "play" ? this.playTime() : 0;
      v.game.q = prompt.q; v.game.pid = r.pid;
      const n = prompt.answers.length, mult = TYPES[r.type].mult, hive = r.type === "hive";
      v.game.cat = PACKS[prompt.pack]?.name || "";
      // rarity and points show the moment an answer lands (before any splitting); Hivemind keeps them hidden
      v.game.mine = (g.answers[id] || []).map((a) => {
        const ok = a.k >= 0 && !a.bad;
        const tier = ok && !hive ? tierOf(a.k, n, prompt.core) : null;
        return { t: a.t, ok, bad: a.bad || (a.k < 0 ? "unknown" : null), why: a.why || null, lucky: !!a.lucky, as: a.k >= 0 ? prompt.answers[a.k][0] : null, tier, pts: tier === null ? 0 : Math.round(TIERS[tier].pts * mult) };
      });
      if (s.phase === "reveal") v.game.result = g.result;
    }
    if (s.phase === "podium") v.game.history = g.rounds.map((x) => PROMPT_BY_ID[x.pid].q);
    return v;
  }
}

const result_lines = ["good round everyone", "my brain is mush", "next one's mine", "how did you think of that", "ok rematch", "mind blown", "totally stumped"];
