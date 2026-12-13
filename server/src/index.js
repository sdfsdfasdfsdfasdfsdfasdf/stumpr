// stumpr.party server: one Durable Object per room, plus a lobby that matches quick play,
// lists open rooms and counts who's playing.
import { DurableObject } from "cloudflare:workers";
import { Room, freshState, MAX_PLAYERS } from "../../shared/room.js";
import { PROMPT_BY_ID } from "../../shared/prompts.js";
import { find } from "../../shared/match.js";

const ORIGINS = /^https?:\/\/((www\.)?stumpr\.party|localhost(:\d+)?|127\.0\.0\.1(:\d+)?)$/;
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const newCode = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => LETTERS[b % LETTERS.length]).join("");

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get("Origin") || "";
    if (url.pathname === "/") return new Response("stumpr server is up");
    // answers players think should have counted, most-flagged first, for the owner to look over
    if (url.pathname === "/flags") return Response.json(await env.LOBBY.get(env.LOBBY.idFromName("main")).flags(), { headers: { "Cache-Control": "no-store" } });
    if (!ORIGINS.test(origin)) return new Response("forbidden", { status: 403 });
    const cors = { "Access-Control-Allow-Origin": origin, "Cache-Control": "no-store" };
    const lobby = env.LOBBY.get(env.LOBBY.idFromName("main"));
    if (url.pathname === "/quick") return Response.json({ code: await lobby.quick() }, { headers: cors });
    if (url.pathname === "/new") return Response.json({ code: newCode(5) }, { headers: cors });
    if (url.pathname === "/rooms") return Response.json(await lobby.list(), { headers: cors });
    if (url.pathname === "/stats") return Response.json(await lobby.stats(), { headers: cors });
    if (url.pathname === "/seen" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      if (typeof b.id === "string" && /^[a-z0-9]{16}$/.test(b.id)) await lobby.seen(b.id);
      return Response.json({ ok: true }, { headers: cors });
    }
    if (url.pathname === "/flag" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const pid = String(b.pid || "").slice(0, 40), t = String(b.t || "").replace(/\s+/g, " ").trim().slice(0, 40);
      // only real questions, and only answers we don't already take
      if (pid && t && PROMPT_BY_ID[pid] && find(PROMPT_BY_ID[pid], t) < 0) await lobby.flag(pid, t);
      return Response.json({ ok: true }, { headers: cors });
    }
    if (url.pathname === "/ws") {
      const code = (url.searchParams.get("room") || "").toUpperCase();
      if (!/^[A-Z]{5,6}$/.test(code)) return new Response("bad room", { status: 400 });
      if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
      return env.ROOM.get(env.ROOM.idFromName(code)).fetch(req);
    }
    return new Response("not found", { status: 404, headers: cors });
  },
};

// Every live room reports here: how many people, whether it's open to strangers, whether it's mid-game.
export class Lobby extends DurableObject {
  async rooms() {
    const now = Date.now();
    const all = (await this.ctx.storage.get("rooms")) || {};
    let changed = false;
    for (const [code, r] of Object.entries(all)) if (now - r.at > 10 * 60000) { delete all[code]; changed = true; }
    if (changed) await this.ctx.storage.put("rooms", all);
    return all;
  }

  async quick() {
    const now = Date.now();
    const all = await this.rooms();
    const room = (c) => all[c];
    // first choice: a game already going that welcomes strangers, as early in its run as possible,
    // never on its last round, and a round that's starting or being played over one being revealed
    const stage = (r) => (r.phase === "intro" ? 0 : r.phase === "play" ? 1 : 2);
    let code = Object.keys(all)
      .filter((c) => {
        const r = room(c);
        return (r.kind === "quick" || (r.kind === "party" && r.open)) && !r.waiting && r.count > 0 && r.count < 12
          && r.rounds > 1 && r.round >= 0 && r.round < r.rounds - 1 && now - r.at < 180000;
      })
      .sort((a, b) => {
        const ra = room(a), rb = room(b);
        return ra.round / ra.rounds - rb.round / rb.rounds || stage(ra) - stage(rb) || rb.at - ra.at || rb.count - ra.count;
      })[0];
    // then a quick game about to start, the busiest first, so people end up together
    if (!code) code = Object.keys(all)
      .filter((c) => room(c).kind === "quick" && room(c).waiting && room(c).count < 12 && now - room(c).at < 120000)
      .sort((a, b) => room(b).count - room(a).count)[0];
    if (!code) code = newCode(6);
    all[code] = { ...(all[code] || { kind: "quick", waiting: true, name: "" }), count: (all[code]?.count || 0) + 1, at: now };
    await this.ctx.storage.put("rooms", all);
    return code;
  }

  async list() {
    const all = await this.rooms();
    const playing = Object.values(all).reduce((n, r) => n + r.count, 0);
    const quick = Object.values(all).filter((r) => r.kind === "quick").reduce((n, r) => n + r.count, 0);
    const open = Object.entries(all)
      .filter(([, r]) => r.kind === "party" && r.open && r.count > 0 && r.count < MAX_PLAYERS)
      .map(([code, r]) => ({ code, count: r.count, name: r.name, waiting: r.waiting, pack: r.pack, mode: r.mode || "one" }))
      .sort((a, b) => b.waiting - a.waiting || b.count - a.count)
      .slice(0, 30);
    return { playing, quick, open };
  }

  async flag(pid, t) {
    const all = (await this.ctx.storage.get("flags")) || {};
    const id = pid + "|" + t.toLowerCase();
    all[id] = { pid, t, n: (all[id]?.n || 0) + 1, at: Date.now() };
    // keep it small: past 2000 different flags, the least-flagged oldest ones go
    const ids = Object.keys(all);
    if (ids.length > 2000) ids.sort((a, b) => all[a].n - all[b].n || all[a].at - all[b].at).slice(0, ids.length - 2000).forEach((k) => delete all[k]);
    await this.ctx.storage.put("flags", all);
  }

  async flags() {
    const all = (await this.ctx.storage.get("flags")) || {};
    return Object.values(all).sort((a, b) => b.n - a.n || b.at - a.at)
      .map((f) => ({ q: PROMPT_BY_ID[f.pid]?.q || f.pid, answer: f.t, times: f.n, pid: f.pid, last: new Date(f.at).toISOString().slice(0, 10) }));
  }


  // how many people play: one key per device (a random id the page made, last day seen) and three counters
  async seen(id) {
    const day = new Date().toISOString().slice(0, 10), k = "u:" + id;
    const last = await this.ctx.storage.get(k);
    if (last === day) return;
    const st = (await this.ctx.storage.get("stats")) || { total: 0, today: 0, day, since: day };
    if (st.day !== day) { st.day = day; st.today = 0; }
    if (!last) st.total++;
    st.today++;
    await this.ctx.storage.put({ [k]: day, stats: st });
  }

  async stats() {
    const day = new Date().toISOString().slice(0, 10);
    const st = (await this.ctx.storage.get("stats")) || { total: 0, today: 0, day, since: day };
    const { playing } = await this.list();
    return { total: st.total, today: st.day === day ? st.today : 0, online: playing, since: st.since };
  }
  async report(code, info) {
    const all = (await this.ctx.storage.get("rooms")) || {};
    if (!info.count) delete all[code];
    else all[code] = { ...info, at: Date.now() };
    await this.ctx.storage.put("rooms", all);
  }
}

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.room = null;
    this.reported = "";
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get("state");
      if (saved) this.room = new Room(saved);
    });
  }

  async fetch(req) {
    const code = new URL(req.url).searchParams.get("room").toUpperCase();
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ code, id: null });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 4000) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    const att = ws.deserializeAttachment();
    const now = Date.now();
    if (m.t === "ping") return ws.send('{"t":"pong"}');
    if (m.t === "join") {
      if (att.id || typeof m.token !== "string" || m.token.length < 8 || m.token.length > 64) return;
      if (!this.room) {
        const kind = att.code.length === 6 ? "quick" : m.create ? "party" : null;
        if (!kind) return this.refuse(ws, "No room with that code.");
        this.room = new Room(freshState(att.code, kind, now));
      }
      const look = m.look && typeof m.look === "object" ? { c: m.look.c, t: m.look.t } : {};
      const res = this.room.join(m.token, m.name, now, look, Array.isArray(m.seen) ? m.seen.slice(-150) : null);
      if (res.error) return this.refuse(ws, res.error);
      for (const other of this.ctx.getWebSockets()) {
        if (other !== ws && other.deserializeAttachment()?.id === res.id) { other.serializeAttachment({ code: att.code, id: null }); this.refuse(other, "You joined from another tab."); }
      }
      ws.serializeAttachment({ code: att.code, id: res.id });
      return this.after();
    }
    if (!att.id || !this.room) return;
    const error = this.room.handle(att.id, m, now);
    if (error) ws.send(JSON.stringify({ t: "error", text: error }));
    if (m.t === "leave" || m.t === "kick") this.dropMissing();
    return this.after();
  }

  refuse(ws, text) {
    try { ws.send(JSON.stringify({ t: "gone", text })); ws.close(1000, "refused"); } catch {}
  }

  dropMissing() {
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment();
      if (att?.id && (!this.room.player(att.id) || this.room.player(att.id).left)) { ws.serializeAttachment({ code: att.code, id: null }); this.refuse(ws, "You left the room."); }
    }
  }

  async webSocketClose(ws) { return this.lost(ws); }
  async webSocketError(ws) { return this.lost(ws); }

  async lost(ws) {
    const id = ws.deserializeAttachment()?.id;
    try { ws.close(); } catch {}
    if (!id || !this.room) return;
    this.room.disconnect(id, Date.now());
    return this.after();
  }

  async alarm() {
    if (!this.room) return;
    this.room.tick(Date.now());
    return this.after();
  }

  async after() {
    const room = this.room;
    if (!room) return;
    const now = Date.now();
    if (room.dead) {
      this.room = null;
      await this.tellLobby(room.s.code, { count: 0 });
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
      return;
    }
    for (const ws of this.ctx.getWebSockets()) {
      const id = ws.deserializeAttachment()?.id;
      if (id) { try { ws.send(JSON.stringify({ t: "state", state: room.view(id, now) })); } catch {} }
    }
    await this.ctx.storage.put("state", room.s);
    const next = room.nextWake();
    if (next) await this.ctx.storage.setAlarm(Math.max(next, now + 50));
    const s = room.s;
    const host = room.player(s.hostId);
    await this.tellLobby(s.code, {
      kind: s.kind, open: s.open, count: room.humans().filter((p) => p.connected).length,
      waiting: !room.inPlay(), name: host ? host.name : "", pack: s.settings.pack, mode: s.settings.mode,
      phase: s.phase, round: s.game ? s.game.round : -1, rounds: s.game ? s.game.rounds.length : 0,
    });
  }

  async tellLobby(code, info) {
    const k = JSON.stringify(info);
    if (k === this.reported) return;
    this.reported = k;
    await this.env.LOBBY.get(this.env.LOBBY.idFromName("main")).report(code, info);
  }
}
