/**
 * HTTP API (Fastify) + realtime channel (Socket.IO) — the modular monolith's outer layer.
 *
 * HTTP:   register, login, logout, profile, careers, lobby info, session logs.
 * Socket: lobby presence, matchmaking, game notices, decisions, reconnect/resume.
 */
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { Server as SocketServer, type Socket } from "socket.io";
import { z } from "zod";
import { Rng, type ChapterContent } from "@lifesim/core";
import { loadChapters, type ContentBundle } from "@lifesim/content";
import { ChapterLife, DEFAULT_CONFIG, formatLifeLog, formatLog, replayLife, type LifeLogEntry } from "@lifesim/engine";
import { randomUUID, timingSafeEqual } from "node:crypto";
import type { ServerConfig } from "./config";
import type { Database } from "./db/database";
import { LiveSession, type Seat } from "./live-session";
import { Matchmaker, type Ticket } from "./matchmaking";
import { METRIC_TYPES, Repo, type MetricType, type UserRow } from "./repo";
import { GroupLife, type GroupSnapshot } from "./group-life";
import { PACES, Rooms, type Pace, type Room } from "./rooms";

export interface App {
  http: FastifyInstance;
  io: SocketServer;
  repo: Repo;
  matchmaker: Matchmaker;
  rooms: Rooms;
  live: ReadonlyMap<string, LiveSession>;
  /** What came back from `live_state` on start (lives, group lives and rooms in play before a restart). */
  restored: { lives: number; groups: number; rooms: number; dropped: number };
  /** Stops timers and sockets and saves what is still in play. */
  close(): Promise<void>;
}

const RegisterBody = z.object({
  username: z.string().regex(/^[A-Za-z0-9_]{3,20}$/, "3–20 letters, digits or underscores"),
  email: z.email(),
  password: z.string().min(8, "at least 8 characters").max(200),
});
/** T15: a guest only gives a character name. */
const GuestBody = z.object({ name: z.string().trim().min(2).max(16).regex(/^[\p{L}][\p{L} '-]*$/u) });
const LoginBody = z.object({ login: z.string().min(1), password: z.string().min(1) });
const AvatarBody = z.object({ avatar: z.string().regex(/^[a-z0-9_-]{1,32}$/) });
/** B4: the character's name is chosen in the lobby (letters, spaces, apostrophes and hyphens). */
const CharacterName = z
  .string()
  .trim()
  .min(2)
  .max(16)
  .regex(/^[\p{L}][\p{L} '-]*$/u);
const FindMatch = z.object({ career: z.string(), name: CharacterName.optional() });
const RoomCode = z.string().trim().regex(/^[A-Za-z0-9]{4}$/).transform((c) => c.toUpperCase());
const Picks = { dream: z.string().max(32).optional(), flaw: z.string().max(32).optional(), pronouns: z.enum(["he", "she", "none"]).optional() };
const LifeAnswer = z.object({ key: z.string().max(200), help: z.boolean() });
const RoomCreate = z.object({ career: z.string(), name: CharacterName, ...Picks });
const RoomJoin = z.object({ code: RoomCode, career: z.string(), name: CharacterName, ...Picks });
const RoomSettings = z.object({ pace: z.enum(Object.keys(PACES) as [Pace, ...Pace[]]) });
const RoomUpdate = z.object({ career: z.string().optional(), name: CharacterName.optional(), ...Picks });
/** Sprint 5: a life in chapters. */
const LifeStart = z.object({ name: CharacterName, dream: z.string(), flaw: z.string(), career: z.string() });
const LifeAct = z.union([z.object({ t: z.literal("next") }), z.object({ t: z.enum(["focus", "choose"]), id: z.string().max(64) })]);
const Decide = z.object({ sessionId: z.string(), instanceId: z.string(), choiceId: z.string() });
const Prank = z.object({ sessionId: z.string(), mischiefId: z.string(), targetId: z.string() });
const Ghost = z.object({ sessionId: z.string(), action: z.enum(["nudge", "vote", "will"]), target: z.string().max(300) });
const Guess = z.object({ sessionId: z.string(), instanceId: z.string(), deciderId: z.string(), choiceId: z.string() });
const Boost = z.object({ sessionId: z.string(), schemeId: z.string(), boost: z.enum(["cover", "wait", "accomplice"]), accompliceId: z.string().optional() });

type Ack = (response: unknown) => void;

export async function buildApp(opts: { db: Database; content: ContentBundle; chapters?: ChapterContent; config: ServerConfig; logger?: boolean }): Promise<App> {
  const { content, config } = opts;
  const chapters = opts.chapters ?? loadChapters();
  /** Sprint 5: each player's current life in chapters (solo, in memory until they go back to the lobby). */
  type LifeEntry = { id: string; userId: string; life: ChapterLife; saved: boolean; group?: GroupLife };
  const lives = new Map<string, LifeEntry>();
  /** T25: rooms living their lives together. */
  const groups = new Set<GroupLife>();
  const repo = new Repo(opts.db);
  const http = Fastify({ logger: opts.logger ?? false, trustProxy: config.trustProxy });
  // T19: in production only the game's own domain may open a socket (CORS_ORIGIN); the page itself is same-origin anyway.
  // CORS covers only HTTP polling, so `allowRequest` also refuses WebSockets opened from another site's page.
  const allowedOrigin = (origin: string | undefined) => !config.corsOrigins || !origin || config.corsOrigins.includes(origin);
  const io = new SocketServer(http.server, {
    cors: { origin: config.corsOrigins ?? true },
    allowRequest: (req, done) => done(null, allowedOrigin(req.headers.origin)),
  });

  const live = new Map<string, LiveSession>(); // sessionId → session
  // T25: in life in chapters a room is 1–4 people (the cast are bots); the old town fills seats up to the session size.
  const rooms = new Rooms(config.legacyTown ? config.sessionSize : 4, Date.now, config.afkSeconds);
  const roomOfSession = new Map<string, string>(); // sessionId → room code (T14)
  const liveByUser = new Map<string, LiveSession>();
  const sockets = new Map<string, Set<string>>(); // userId → socket ids
  const careerIds = [...content.careers.keys()];
  const seatRng = new Rng(`seats-${Date.now()}`);

  // ------------------------------------------------------------------ helpers

  const lobbyState = () => ({ online: sockets.size, inQueue: matchmaker.size, activeSessions: live.size });
  const broadcastLobby = () => io.emit("lobby:state", lobbyState());
  const toUser = (userId: string, event: string, payload: unknown) => io.to(`user:${userId}`).emit(event, payload);

  async function authUser(req: FastifyRequest, reply: FastifyReply): Promise<UserRow | null> {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    const user = token ? await repo.userByToken(token) : null;
    if (!user) void reply.code(401).send({ error: "unauthorized" });
    return user;
  }

  function badRequest(reply: FastifyReply, error: z.ZodError) {
    return reply.code(400).send({ error: "invalid_request", details: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) });
  }

  // ------------------------------------------------------------------ matchmaking → sessions

  const matchmaker = new Matchmaker({
    sessionSize: config.sessionSize,
    maxHumans: config.maxHumans,
    fillAfterMs: config.fillAfterSeconds * 1000,
    onMatch: (tickets) => void startSession(tickets),
  });

  /** T14: everyone in a room sees the same waiting room. */
  const broadcastRoom = (code: string) => {
    const room = rooms.get(code);
    if (room) io.to(`room:${code}`).emit("room:state", rooms.view(room));
  };

  // ------------------------------------------------------------------ Sprint 5: lives in chapters

  const lifeStateOf = (e: LifeEntry) => (e.group ? e.group.memberView(e.userId) : { lifeId: e.id, view: e.life.view() });
  /** T18: counted without waiting (a failed count never stops the game). */
  const count = (type: MetricType, value?: number) => void repo.metric(type, value).catch((err) => http.log.error(err));
  const saveIfDone = (e: Pick<LifeEntry, "id" | "userId" | "life" | "saved">, inRoom = false) => {
    if (!e.life.finished || e.saved) return;
    e.saved = true;
    const step = e.life.view().step;
    if (step.kind === "done")
      void repo
        .chapterLifeFinished({ id: e.id, userId: e.userId, seed: e.life.seed, content: chapters, log: e.life.log, recap: step.recap, career: e.life.state.setup.career })
        .then((stored) => stored && count(inRoom ? "room_life_finished" : "solo_finished"))
        .catch((err) => http.log.error(err));
  };
  /** A group's lives changed: save finished ones, show everyone the new state, and free the room when all are done. */
  const groupChanged = (g: GroupLife) => {
    markGroup(g);
    for (const [userId, member] of g.members) {
      // Saved once per life, also for a member who went back to the lobby (the town played it to the end).
      saveIfDone(member, true);
      const e = lives.get(userId);
      if (e?.group === g) toUser(userId, "life:state", lifeStateOf(e));
    }
    if (g.finished && groups.delete(g)) {
      const room = rooms.finished(g.code);
      if (room) broadcastRoom(g.code);
    }
  };

  // ------------------------------------------------------------------ surviving a restart
  // Lives, groups and rooms in play are saved to `live_state` (what changed, at most once a second, and
  // on shutdown). A life is saved as its log and replayed on start, so it continues exactly where it was.
  const dirty = new Set<string>();
  const markLife = (userId: string) => dirty.add(`life:${userId}`);
  const markGroup = (g: GroupLife) => dirty.add(`group:${g.code}`);
  rooms.onChange = (code) => dirty.add(`room:${code}`);
  const groupByCode = (code: string) => [...groups].find((g) => g.code === code);
  const snapshotOf = (key: string): unknown => {
    const sep = key.indexOf(":");
    const kind = key.slice(0, sep);
    const id = key.slice(sep + 1);
    if (kind === "life") {
      const e = lives.get(id);
      return e && !e.group ? { lifeId: e.id, log: e.life.log } : null;
    }
    if (kind === "group") return groupByCode(id)?.snapshot() ?? null;
    if (kind === "room") return rooms.get(id) ?? null;
    return null;
  };
  let flushing: Promise<void> = Promise.resolve();
  const flush = () => {
    flushing = flushing.then(async () => {
      const keys = [...dirty];
      dirty.clear();
      for (const key of keys) {
        const data = snapshotOf(key);
        try {
          if (data === null) await opts.db.query("DELETE FROM live_state WHERE key = $1", [key]);
          else
            await opts.db.query(
              "INSERT INTO live_state (key, data, updated_at) VALUES ($1, $2, now()) ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, updated_at = now()",
              [key, JSON.stringify(data)],
            );
        } catch (err) {
          http.log.error(err);
          dirty.add(key);
        }
      }
    });
    return flushing;
  };
  const flushTimer = setInterval(() => {
    if (dirty.size > 0) void flush();
  }, 1000);

  /** Puts back what was being played before the server stopped. A life whose log no longer replays (content changed) is dropped. */
  const restored = { lives: 0, groups: 0, rooms: 0, dropped: 0 };
  {
    const { rows } = await opts.db.query<{ key: string; data: unknown }>("SELECT key, data FROM live_state ORDER BY key");
    const drop = (key: string, err: unknown) => {
      restored.dropped++;
      http.log.warn(`live state ${key} could not be restored: ${err instanceof Error ? err.message : String(err)}`);
      dirty.add(key);
    };
    for (const { key, data } of rows.filter((r) => r.key.startsWith("room:"))) {
      try {
        rooms.restore(data as Room);
        restored.rooms++;
      } catch (err) {
        drop(key, err);
      }
    }
    for (const { key, data } of rows.filter((r) => r.key.startsWith("group:"))) {
      try {
        const g = GroupLife.restore(data as GroupSnapshot, chapters, Date.now, config.afkSeconds * 1000);
        groups.add(g);
        for (const [userId, m] of g.members) if (!m.left) lives.set(userId, { id: m.lifeId, userId, life: m.life, saved: false, group: g });
        restored.groups++;
      } catch (err) {
        drop(key, err);
      }
    }
    for (const { key, data } of rows.filter((r) => r.key.startsWith("life:"))) {
      const userId = key.slice(5);
      try {
        const d = data as { lifeId: string; log: LifeLogEntry[] };
        if (lives.has(userId)) throw new Error("already in a group life");
        lives.set(userId, { id: d.lifeId, userId, life: replayLife(chapters, d.log), saved: false });
        restored.lives++;
      } catch (err) {
        drop(key, err);
      }
    }
    // A room whose group life could not come back is a waiting room again.
    for (const { key } of rows.filter((r) => r.key.startsWith("room:"))) {
      const room = rooms.get(key.slice(5));
      if (room?.state === "playing" && !groupByCode(room.code)) rooms.finished(room.code);
    }
    // A life that ended just before the stop may not be in the history yet (saving it twice is harmless).
    for (const e of lives.values()) saveIfDone(e, !!e.group);
    for (const g of groups) for (const m of g.members.values()) saveIfDone(m, true);
    if (dirty.size > 0) await flush();
  }

  let closing = false;
  let groupTicks = 0;
  const groupTimer = setInterval(() => {
    groupTicks++;
    for (const g of [...groups]) {
      const changed = g.tick();
      // Also refresh now and then, so "away" shows up for the people waiting.
      if (changed.length > 0 || groupTicks % 5 === 0) groupChanged(g);
    }
  }, 1000);

  async function startSession(tickets: Ticket[], roomCode?: string): Promise<void> {
    const seats: Seat[] = tickets.map((t) => ({ kind: "human", userId: t.userId, name: t.name, career: t.career }));
    while (seats.length < config.sessionSize) seats.push({ kind: "bot", career: seatRng.pick(careerIds) });
    const session = new LiveSession(
      content,
      {
        durationSeconds: config.sessionDurationSeconds,
        ...(config.qaForceSchemeOnHuman ? { chaos: { ...DEFAULT_CONFIG.chaos, qaForceSchemes: true } } : {}),
        ...(config.qaGhost ? { qaEndFirstHumanAtSeconds: 20 } : {}),
      },
      seats,
      {
        toUser,
        onDecision: (sessionId, entry) => void repo.decisionMade(sessionId, entry).catch((err) => http.log.error(err)),
        onFinished: (s, result) => {
          live.delete(s.id);
          // T14/T17: a room's life is over; whoever is still in it is back in its waiting room.
          const code = roomOfSession.get(s.id);
          roomOfSession.delete(s.id);
          if (code && rooms.finished(code)) broadcastRoom(code);
          for (const userId of s.humans.keys()) if (liveByUser.get(userId) === s) liveByUser.delete(userId);
          const userOf = (key: string) => s.roster.find((r) => r.characterId === key)?.userId ?? null;
          void repo
            .sessionFinished(s.id, result, userOf)
            .catch((err) => http.log.error(err))
            .finally(broadcastLobby);
        },
      },
      { timeScale: config.timeScale, paceScale: config.paceScale, qaSchemeOnHuman: config.qaForceSchemeOnHuman },
    );
    live.set(session.id, session);
    if (roomCode) roomOfSession.set(session.id, roomCode);
    for (const t of tickets) liveByUser.set(t.userId, session);
    try {
      session.start();
      await repo.sessionStarted({
        id: session.id,
        engineId: session.session.id,
        seed: session.session.config.seed,
        config: session.session.config,
        content,
        participants: session.roster.map((r) => ({
          characterKey: r.characterId,
          userId: r.userId,
          name: r.name,
          career: r.career,
          isBot: r.isBot,
          botProfile: session.botProfile(r.characterId),
        })),
      });
    } catch (err) {
      http.log.error(err);
      session.cancel();
    }
    broadcastLobby();
  }

  const matchTimer = setInterval(() => {
    matchmaker.tick();
    for (const userId of sockets.keys()) {
      const status = matchmaker.status(userId);
      if (status) toUser(userId, "match:status", { state: "searching", ...status });
    }
  }, 1000);

  // ------------------------------------------------------------------ HTTP

  // T18: the owner's numbers, behind a secret from `.env` (no personal data in them).
  http.get("/api/stats", async (req, reply) => {
    const header = req.headers.authorization ?? "";
    if (!config.statsToken) return reply.code(404).send({ error: "not_found" });
    const want = Buffer.from(`Bearer ${config.statsToken}`);
    const got = Buffer.from(header);
    if (got.length !== want.length || !timingSafeEqual(got, want)) return reply.code(401).send({ error: "unauthorized" });
    return repo.stats();
  });
  const counted = new Set<string>();
  /** T18: things only the browser knows (a click on "Copy my life"). */
  http.post("/api/metric", async (req, reply) => {
    const user = await authUser(req, reply);
    if (!user) return;
    const body = z.object({ type: z.enum(["copy_life"] as const satisfies readonly (typeof METRIC_TYPES)[number][]), lifeId: z.uuid() }).safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error);
    // T31 M1: at most one per finished life of yours (it is in your history), however often you click.
    const key = `${body.data.type}:${body.data.lifeId}`;
    if (counted.has(key)) return { ok: true, counted: false };
    if (!(await repo.isParticipant(body.data.lifeId, user.id))) return reply.code(404).send({ error: "not_found" });
    counted.add(key);
    await repo.metric(body.data.type);
    return { ok: true, counted: true };
  });

  http.get("/api/health", async () => ({ ok: true, db: opts.db.driver, content: content.hash, ...lobbyState() }));

  http.post("/api/register", async (req, reply) => {
    const body = RegisterBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error);
    const result = await repo.register(body.data.username, body.data.email, body.data.password);
    if ("error" in result) return reply.code(409).send({ error: "username_or_email_taken" });
    return reply.code(201).send(result);
  });

  // T15: play as guest. In-memory limit per IP per hour so nobody fills the users table.
  const guestsByIp = new Map<string, number[]>();
  http.post("/api/guest", async (req, reply) => {
    const body = GuestBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error);
    const now = Date.now();
    const recent = (guestsByIp.get(req.ip) ?? []).filter((t) => now - t < 3_600_000);
    if (recent.length >= config.guestsPerIpPerHour) return reply.code(429).send({ error: "too_many_guests" });
    recent.push(now);
    guestsByIp.set(req.ip, recent);
    const result = await repo.createGuest();
    return reply.code(201).send({ ...result, name: body.data.name });
  });

  http.post("/api/me/upgrade", async (req, reply) => {
    const user = await authUser(req, reply);
    if (!user) return;
    const body = RegisterBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error);
    const result = await repo.upgradeGuest(user.id, body.data.username, body.data.email, body.data.password);
    if ("error" in result) return reply.code(result.error === "taken" ? 409 : 400).send({ error: result.error === "taken" ? "username_or_email_taken" : "not_a_guest" });
    return result;
  });

  http.post("/api/login", async (req, reply) => {
    const body = LoginBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error);
    const result = await repo.login(body.data.login, body.data.password);
    if (!result) return reply.code(401).send({ error: "invalid_credentials" });
    return result;
  });

  http.post("/api/logout", async (req, reply) => {
    const header = req.headers.authorization ?? "";
    if (header.startsWith("Bearer ")) await repo.revokeToken(header.slice(7));
    return reply.code(204).send();
  });

  http.get("/api/me", async (req, reply) => {
    const user = await authUser(req, reply);
    if (!user) return;
    const profile = await repo.profile(user.id);
    const s = liveByUser.get(user.id);
    return { ...profile, email: user.email, isGuest: user.isGuest, activeSessionId: s?.id ?? null, inQueue: matchmaker.has(user.id) };
  });

  http.put("/api/me/avatar", async (req, reply) => {
    const user = await authUser(req, reply);
    if (!user) return;
    const body = AvatarBody.safeParse(req.body);
    if (!body.success) return badRequest(reply, body.error);
    await repo.setAvatar(user.id, body.data.avatar);
    return reply.code(204).send();
  });

  http.get("/api/careers", async () =>
    [...content.careers.values()].map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      abilities: c.abilities.map((a) => ({ name: a.name, description: a.description })),
      strengths: c.strengths,
      weaknesses: c.weaknesses,
    })),
  );

  http.get("/api/lobby", async () => lobbyState());

  /** Sprint 5: what you can choose when you create your character, and whether the old town mode is on. */
  http.get("/api/life/options", async () => ({
    legacyTown: config.legacyTown,
    dreams: chapters.dreams.map(({ id, icon, label, note }) => ({ id, icon, label, note })),
    flaws: chapters.flaws.map(({ id, icon, label, note }) => ({ id, icon, label, note })),
    careers: chapters.careers.map(({ id, icon, label, jobs }) => ({ id, icon, label, note: `${jobs[0]} → ${jobs[1]}` })),
  }));

  /** The town (concept v2): tiles, roads and places, for the client's map. */
  http.get("/api/map", async () => content.map.data);

  /** Complete session log, for participants (acceptance criterion "complete session logs can be inspected"). */
  http.get<{ Params: { id: string } }>("/api/sessions/:id/log", async (req, reply) => {
    const user = await authUser(req, reply);
    if (!user) return;
    if (!(await repo.isParticipant(req.params.id, user.id))) return reply.code(404).send({ error: "not_found" });
    const log = await repo.sessionLog(req.params.id);
    if (!log) return reply.code(409).send({ error: "session_still_running" });
    const first = log[0] as unknown as LifeLogEntry | undefined;
    if (first && "t" in first && first.t === "start") return { log, text: formatLifeLog(chapters, log as unknown as LifeLogEntry[]) };
    return { log, text: formatLog(log) };
  });

  // ------------------------------------------------------------------ web client (single-page app)

  if (config.webDist) {
    await http.register(fastifyStatic, { root: config.webDist });
    http.setNotFoundHandler((req, reply) =>
      req.url.startsWith("/api/") || req.url.startsWith("/socket.io/") ? reply.code(404).send({ error: "not_found" }) : reply.sendFile("index.html"),
    );
  }

  // ------------------------------------------------------------------ Socket.IO

  io.use(async (socket, next) => {
    const token = typeof socket.handshake.auth?.token === "string" ? socket.handshake.auth.token : "";
    const user = token ? await repo.userByToken(token) : null;
    if (!user) return next(new Error("unauthorized"));
    socket.data.user = user;
    next();
  });

  io.on("connection", (socket: Socket) => {
    const user = socket.data.user as UserRow;
    void socket.join(`user:${user.id}`);
    const set = sockets.get(user.id) ?? new Set();
    set.add(socket.id);
    sockets.set(user.id, set);
    broadcastLobby();

    // Reconnection: put the player straight back into their running session.
    const running = liveByUser.get(user.id);
    if (running) socket.emit("game:state", running.snapshot(user.id));
    socket.emit("lobby:state", lobbyState());
    // T14: who you are (the client needs it to know whether it hosts its room), and your room, if any.
    socket.emit("me", { userId: user.id });
    const myRoom = rooms.roomOf(user.id);
    if (myRoom) {
      void socket.join(`room:${myRoom.code}`);
      socket.emit("room:state", rooms.view(myRoom));
    }

    // ---------------------------------------------------------------- Sprint 5: life in chapters

    const mine = lives.get(user.id);
    if (mine) socket.emit("life:state", lifeStateOf(mine));
    const lifeState = lifeStateOf;
    const leaveLife = () => {
      const e = lives.get(user.id);
      lives.delete(user.id);
      markLife(user.id);
      if (e?.group) {
        e.group.leave(user.id);
        groupChanged(e.group);
      }
    };

    socket.on("life:start", (raw: unknown, ack: Ack = () => {}) => {
      const body = LifeStart.safeParse(raw);
      if (!body.success) return ack({ ok: false, error: body.error.issues.some((i) => i.path[0] === "name") ? "invalid_name" : "invalid" });
      const { name, dream, flaw, career } = body.data;
      if (!chapters.dreams.some((d) => d.id === dream) || !chapters.flaws.some((f) => f.id === flaw) || !chapters.careers.some((c) => c.id === career))
        return ack({ ok: false, error: "unknown_choice" });
      const id = randomUUID();
      leaveLife();
      const entry: LifeEntry = { id, userId: user.id, life: new ChapterLife(chapters, { name: name.trim(), dream, flaw, career }, id), saved: false };
      lives.set(user.id, entry);
      markLife(user.id);
      count("solo_started");
      ack({ ok: true, ...lifeState(entry) });
      socket.to(`user:${user.id}`).emit("life:state", lifeState(entry));
    });

    socket.on("life:act", (raw: unknown, ack: Ack = () => {}) => {
      const entry = lives.get(user.id);
      if (!entry) return ack({ ok: false, error: "no_life" });
      const body = LifeAct.safeParse(raw);
      if (!body.success) return ack({ ok: false, error: "invalid" });
      if (entry.group) {
        const error = entry.group.act(user.id, body.data);
        if (error) return ack({ ok: false, error, ...lifeState(entry) });
        ack({ ok: true, ...lifeState(entry) });
        groupChanged(entry.group);
        return;
      }
      const error = entry.life.act(body.data);
      if (error) return ack({ ok: false, error, ...lifeState(entry) });
      markLife(user.id);
      saveIfDone(entry);
      ack({ ok: true, ...lifeState(entry) });
      socket.to(`user:${user.id}`).emit("life:state", lifeState(entry));
    });

    /** T26: you answer a question another player asked you (you play a role in their life). */
    socket.on("life:answer", (raw: unknown, ack: Ack = () => {}) => {
      const entry = lives.get(user.id);
      const body = LifeAnswer.safeParse(raw);
      if (!entry?.group || !body.success) return ack({ ok: false, error: "invalid" });
      const error = entry.group.answer(user.id, body.data.key, body.data.help);
      if (error) return ack({ ok: false, error });
      ack({ ok: true });
      groupChanged(entry.group);
    });

    /** Back to the lobby: the life is over (or abandoned). */
    socket.on("life:leave", (_raw: unknown, ack: Ack = () => {}) => {
      leaveLife();
      ack({ ok: true });
      socket.to(`user:${user.id}`).emit("life:state", null);
    });

    socket.on("match:find", (raw: unknown, ack: Ack = () => {}) => {
      const body = FindMatch.safeParse(raw);
      if (!body.success && body.error.issues.some((i) => i.path[0] === "name")) return ack({ ok: false, error: "invalid_name" });
      if (!body.success || !content.careers.has(body.data.career)) return ack({ ok: false, error: "unknown_career" });
      if (liveByUser.has(user.id)) return ack({ ok: false, error: "already_in_session" });
      matchmaker.enqueue(user.id, body.data.name ?? user.username, body.data.career);
      count("find_life");
      ack({ ok: true, status: matchmaker.status(user.id) ?? { state: "matched" } });
      broadcastLobby();
    });

    // ---------------------------------------------------------------- T14: private rooms

    const validPicks = (b: { dream?: string; flaw?: string }) => ({
      ...(b.dream && chapters.dreams.some((d) => d.id === b.dream) ? { dream: b.dream } : {}),
      ...(b.flaw && chapters.flaws.some((f) => f.id === b.flaw) ? { flaw: b.flaw } : {}),
    });
    const validRoomPicks = (b: { dream?: string; flaw?: string; pronouns?: "he" | "she" | "none" }) => ({ ...validPicks(b), ...(b.pronouns ? { pronouns: b.pronouns } : {}) });
    const enterRoom = (code: string) => io.in(`user:${user.id}`).socketsJoin(`room:${code}`);
    const leaveRoom = () => {
      const before = rooms.roomOf(user.id);
      if (!before) return;
      io.in(`user:${user.id}`).socketsLeave(`room:${before.code}`);
      const after = rooms.leave(user.id);
      if (after) broadcastRoom(after.code);
    };

    socket.on("room:create", (raw: unknown, ack: Ack = () => {}) => {
      const body = RoomCreate.safeParse(raw);
      if (!body.success) return ack({ ok: false, error: "invalid" });
      if (!content.careers.has(body.data.career)) return ack({ ok: false, error: "unknown_career" });
      if (liveByUser.has(user.id)) return ack({ ok: false, error: "already_in_session" });
      leaveRoom();
      matchmaker.cancel(user.id);
      const room = rooms.create({ userId: user.id, name: body.data.name, career: body.data.career, ...validRoomPicks(body.data) });
      enterRoom(room.code);
      count("room_created");
      ack({ ok: true, room: rooms.view(room) });
      broadcastRoom(room.code);
    });

    socket.on("room:join", (raw: unknown, ack: Ack = () => {}) => {
      const body = RoomJoin.safeParse(raw);
      if (!body.success) return ack({ ok: false, error: "invalid" });
      if (!content.careers.has(body.data.career)) return ack({ ok: false, error: "unknown_career" });
      if (liveByUser.has(user.id)) return ack({ ok: false, error: "already_in_session" });
      if (rooms.roomOf(user.id)?.code !== body.data.code) leaveRoom();
      matchmaker.cancel(user.id);
      const res = rooms.join(body.data.code, { userId: user.id, name: body.data.name, career: body.data.career, ...validRoomPicks(body.data) });
      if (!res.ok) return ack(res);
      enterRoom(res.room.code);
      ack({ ok: true, room: rooms.view(res.room) });
      broadcastRoom(res.room.code);
    });

    socket.on("room:update", (raw: unknown, ack: Ack = () => {}) => {
      const body = RoomUpdate.safeParse(raw);
      if (!body.success || (body.data.career && !content.careers.has(body.data.career))) return ack({ ok: false, error: "invalid" });
      const { dream: _d, flaw: _f, pronouns: _p, ...rest } = body.data;
      const room = rooms.update(user.id, { ...rest, ...validRoomPicks(body.data) });
      if (!room) return ack({ ok: false, error: "not_in_room" });
      ack({ ok: true });
      broadcastRoom(room.code);
    });

    /** T16: the host sets how long the room waits for someone. */
    socket.on("room:settings", (raw: unknown, ack: Ack = () => {}) => {
      const body = RoomSettings.safeParse(raw);
      if (!body.success) return ack({ ok: false, error: "invalid" });
      const room = rooms.setPace(user.id, body.data.pace);
      if (!room) return ack({ ok: false, error: "not_host" });
      ack({ ok: true });
      broadcastRoom(room.code);
    });

    socket.on("room:leave", (_raw: unknown, ack: Ack = () => {}) => {
      leaveRoom();
      ack({ ok: true });
    });

    socket.on("room:start", (_raw: unknown, ack: Ack = () => {}) => {
      const res = rooms.start(user.id);
      if (!res.ok) return ack(res);
      count("room_started", res.room.members.length);
      if ((res.room.rounds ?? 1) > 1) count("play_again");
      if (!config.legacyTown) {
        // T25: everyone in the room lives a life in chapters, in shared turns. Missing picks are random.
        const rng = new Rng(`room-${res.room.code}-${Date.now()}`);
        const players = res.room.members.map((m) => ({
          userId: m.userId,
          lifeId: randomUUID(),
          setup: {
            name: m.name,
            dream: m.dream ?? rng.pick(chapters.dreams).id,
            flaw: m.flaw ?? rng.pick(chapters.flaws).id,
            career: chapters.careers.some((c) => c.id === m.career) ? m.career : rng.pick(chapters.careers).id,
          },
          // T26: who said how to refer to them appears in the others' lives (as friend, crush or rival).
          ...(m.pronouns === "he" || m.pronouns === "she"
            ? { inRoles: { name: m.name, pronouns: m.pronouns, color: chapters.careers.find((c) => c.id === m.career)?.color ?? "#b0a18f" } }
            : {}),
        }));
        const group = new GroupLife(res.room.code, chapters, players, Date.now, config.afkSeconds * 1000 * PACES[res.room.pace ?? "normal"]);
        for (const p of players) {
          const old = lives.get(p.userId);
          if (old?.group) {
            old.group.leave(p.userId);
            markGroup(old.group);
          }
          lives.set(p.userId, { id: p.lifeId, userId: p.userId, life: group.members.get(p.userId)!.life, saved: false, group });
        }
        groups.add(group);
        ack({ ok: true });
        broadcastRoom(res.room.code);
        groupChanged(group);
        return;
      }
      const tickets: Ticket[] = res.room.members
        .filter((m) => !liveByUser.has(m.userId))
        .map((m) => ({ userId: m.userId, name: m.name, career: m.career, enqueuedAt: Date.now() }));
      for (const t of tickets) matchmaker.cancel(t.userId);
      ack({ ok: true });
      broadcastRoom(res.room.code);
      void startSession(tickets, res.room.code);
    });

    socket.on("match:cancel", (_raw: unknown, ack: Ack = () => {}) => {
      ack({ ok: matchmaker.cancel(user.id) });
      broadcastLobby();
    });

    socket.on("game:decide", (raw: unknown, ack: Ack = () => {}) => {
      const body = Decide.safeParse(raw);
      if (!body.success) return ack({ ok: false, reason: "invalid request" });
      const s = liveByUser.get(user.id);
      if (!s || s.id !== body.data.sessionId) return ack({ ok: false, reason: "not in this session" });
      ack(s.submit(user.id, body.data.instanceId, body.data.choiceId));
    });

    socket.on("game:mischief", (raw: unknown, ack: Ack = () => {}) => {
      const body = Prank.safeParse(raw);
      if (!body.success) return ack({ ok: false, reason: "invalid request" });
      const s = liveByUser.get(user.id);
      if (!s || s.id !== body.data.sessionId) return ack({ ok: false, reason: "not in this session" });
      const result = s.mischief(user.id, body.data.mischiefId, body.data.targetId);
      ack({ ...result, state: s.session.mischiefState(s.humans.get(user.id)!.characterId) });
    });

    // T12: ghosts push fate, vote for the gossip of the year, leave a will.
    socket.on("game:ghost", (raw: unknown, ack: Ack = () => {}) => {
      const body = Ghost.safeParse(raw);
      if (!body.success) return ack({ ok: false, reason: "invalid request" });
      const s = liveByUser.get(user.id);
      if (!s || s.id !== body.data.sessionId) return ack({ ok: false, reason: "not in this session" });
      ack(s.ghost(user.id, body.data.action, body.data.target));
    });

    // T9: guessing what someone else will do while you wait.
    socket.on("game:guess", (raw: unknown, ack: Ack = () => {}) => {
      const body = Guess.safeParse(raw);
      if (!body.success) return ack({ ok: false, reason: "invalid request" });
      const s = liveByUser.get(user.id);
      if (!s || s.id !== body.data.sessionId) return ack({ ok: false, reason: "not in this session" });
      ack(s.guess(user.id, body.data.instanceId, body.data.deciderId, body.data.choiceId));
    });

    // T8: what a scheme would look like (chance and risk), and boosting one while it is prepared.
    socket.on("game:scheme_preview", (raw: unknown, ack: Ack = () => {}) => {
      const body = Prank.safeParse(raw);
      if (!body.success) return ack({ ok: false, reason: "invalid request" });
      const s = liveByUser.get(user.id);
      if (!s || s.id !== body.data.sessionId) return ack({ ok: false, reason: "not in this session" });
      ack(s.schemePreview(user.id, body.data.mischiefId, body.data.targetId));
    });

    socket.on("game:scheme_boost", (raw: unknown, ack: Ack = () => {}) => {
      const body = Boost.safeParse(raw);
      if (!body.success) return ack({ ok: false, reason: "invalid request" });
      const s = liveByUser.get(user.id);
      if (!s || s.id !== body.data.sessionId) return ack({ ok: false, reason: "not in this session" });
      const result = s.boostScheme(user.id, body.data.schemeId, body.data.boost, body.data.accompliceId);
      ack({ ...result, state: s.session.mischiefState(s.humans.get(user.id)!.characterId) });
    });

    socket.on("game:resume", (_raw: unknown, ack: Ack = () => {}) => {
      const s = liveByUser.get(user.id);
      ack(s ? s.snapshot(user.id) : null);
    });

    socket.on("disconnect", () => {
      const set = sockets.get(user.id);
      set?.delete(socket.id);
      if (set && set.size === 0) {
        sockets.delete(user.id);
        // An absent player should not be matched; a running session keeps their seat (defaults apply).
        matchmaker.cancel(user.id);
        // T14: someone who left the waiting room for good is out of it (a refresh joins again via the link).
        // Not when the server is stopping: the room is saved and is there again after the restart.
        if (!closing && rooms.roomOf(user.id)?.state === "waiting") leaveRoom();
      }
      broadcastLobby();
    });
  });

  return {
    http,
    io,
    repo,
    matchmaker,
    rooms,
    live,
    restored,
    async close() {
      closing = true;
      clearInterval(matchTimer);
      clearInterval(groupTimer);
      clearInterval(flushTimer);
      for (const s of [...live.values()]) s.cancel();
      await new Promise<void>((resolve) => io.close(() => resolve()));
      await http.close().catch(() => {});
      await flush();
    },
  };
}
