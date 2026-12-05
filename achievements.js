// Achievements, kept on this device. Each one unlocks a hat or a colour.
const KEY = "stumpr.stats";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };

export const ACHIEVEMENTS = [
  { id: "first", name: "First game", how: "Finish a game", need: (s) => [s.games || 0, 1], gives: { t: 4 } },
  { id: "win", name: "Champion", how: "Win a game against at least one other player", need: (s) => [s.wins || 0, 1], gives: { t: 2 } },
  { id: "stumper", name: "Stumper!", how: "Find a Stumper-tier answer", need: (s) => [s.stumpers || 0, 1], gives: { t: 5 } },
  { id: "stumper10", name: "Walking encyclopedia", how: "Find 10 Stumper-tier answers", need: (s) => [s.stumpers || 0, 10], gives: { t: 6 } },
  { id: "bigbrain", name: "Big Brain", how: "Earn the Big Brain bonus", need: (s) => [s.bigbrains || 0, 1], gives: { t: 11 } },
  { id: "daily", name: "Daily habit", how: "Finish a Daily Stump", need: (s) => [s.dailies || 0, 1], gives: { t: 7 } },
  { id: "streak3", name: "On a roll", how: "Play the Daily Stump 3 days in a row", need: (s) => [s.bestStreak || 0, 3], gives: { t: 10 } },
  { id: "answers100", name: "Answer machine", how: "Give 100 answers that count", need: (s) => [s.answers || 0, 100], gives: { t: 9 } },
  { id: "round10", name: "Ten-in-one", how: "Give 10 answers that count in one round", need: (s) => [s.bestRound || 0, 10], gives: { c: 6 } },
  { id: "hive", name: "Hivemind", how: "Match 3 or more players in a Hivemind round", need: (s) => [s.bestHive || 0, 3], gives: { c: 7 } },
  { id: "score", name: "High roller", how: "Score 50,000 in one game", need: (s) => [s.bestGame || 0, 50000], gives: { c: 8 } },
  { id: "games10", name: "Regular", how: "Finish 10 games", need: (s) => [s.games || 0, 10], gives: { c: 9 } },
];

const LOCKED_TOPS = new Set(ACHIEVEMENTS.filter((a) => a.gives.t !== undefined).map((a) => a.gives.t));
const LOCKED_COLORS = new Set(ACHIEVEMENTS.filter((a) => a.gives.c !== undefined).map((a) => a.gives.c));

export const stats = read;
export const done = (a, s = read()) => { const [have, need] = a.need(s); return have >= need; };
export const doneCount = () => { const s = read(); return ACHIEVEMENTS.filter((a) => done(a, s)).length; };

// what still needs earning before a hat or colour can be worn, or null when it's free
export function lockFor(kind, i) {
  if (!(kind === "t" ? LOCKED_TOPS : LOCKED_COLORS).has(i)) return null;
  const a = ACHIEVEMENTS.find((x) => x.gives[kind] === i);
  return done(a) ? null : a;
}

// change the stats; returns the achievements this change just completed
export function record(change) {
  const s = read();
  const before = new Set(ACHIEVEMENTS.filter((a) => done(a, s)).map((a) => a.id));
  change(s);
  write(s);
  return ACHIEVEMENTS.filter((a) => done(a, s) && !before.has(a.id));
}
