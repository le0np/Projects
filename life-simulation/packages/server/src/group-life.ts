/**
 * T25 (Sprint 5b): a room plays "life in chapters" together. Each person lives their own life
 * (their own `ChapterLife`, log and replay), but the chapters are a shared turn: you can play
 * chapter N only when everyone else has finished chapter N−1. While you wait you see "Meanwhile":
 * what the others chose as their focus and how their year went (never their secrets or choices).
 * Someone who keeps the others waiting for 90 s is played by the town (the same bot as in the
 * simulations), and everybody sees that.
 */
import { CAST_ROLES, CHAPTER_AGES, FINALE_CHAPTER, Rng, type CastRole, type ChapterContent, type LifeView } from "@lifesim/core";
import { ChapterLife, botAction, replayLife, type LifeAction, type LifeLogEntry, type LifeSetup, type PlayerInRole } from "@lifesim/engine";

export interface GroupMemberView {
  userId: string;
  name: string;
  age: number;
  chapter: number;
  status: "playing" | "waiting" | "done" | "away";
  years: (string | null)[];
}

/** T26: a question another player asked you (you play a role in their life). */
export interface GroupAsk {
  key: string;
  from: string;
  /** Your role in their life ("friend", "crush", "rival"). */
  role: CastRole;
  title: string;
  label: string;
  /** T30: what they say to you (context and the request). */
  text: string;
}

export interface GroupView {
  code: string;
  members: GroupMemberView[];
  asks: GroupAsk[];
  /** T26: who plays which role in your life. */
  roles: { role: CastRole; name: string }[];
  /** T16: how long the room waits for someone (the host's setting). */
  afkSeconds: number;
  /** Names of the people you are waiting for (empty = it is your turn). */
  waitingFor: string[];
  meanwhile: string[];
}

interface Member {
  userId: string;
  /** For saving: the life's id, and whether it is stored. */
  id: string;
  saved: boolean;
  lifeId: string;
  life: ChapterLife;
  lastActionAt: number;
  /** Left the life (back to the lobby): the town plays it to the end without waiting. */
  left: boolean;
}

/** What is saved of a group life so it survives a server restart (lives are replayed from their logs). */
export interface GroupSnapshot {
  code: string;
  members: { userId: string; lifeId: string; log: LifeLogEntry[]; left: boolean }[];
  feed: string[];
  /** T16: the room's waiting time. */
  afkMs?: number;
}

export class GroupLife {
  readonly members = new Map<string, Member>();
  private readonly feed: string[] = [];
  /** T26: when each question was asked (for the 90 s rule). */
  private readonly askedAt = new Map<string, number>();
  private readonly rng: Rng;

  constructor(
    readonly code: string,
    private readonly content: ChapterContent,
    players: { userId: string; lifeId: string; setup: LifeSetup; inRoles?: { name: string; color: string; pronouns: "he" | "she" } }[],
    private readonly now: () => number = Date.now,
    /** How long someone may keep the others waiting before the town plays for them. */
    readonly afkMs = 90_000,
  ) {
    this.rng = new Rng(`group-${code}-${players.map((p) => p.lifeId).join("-")}`);
    // T26: the people who agreed to appear in the others' lives take roles in them. Every pair gets
    // one role for both (friends, crushes or rivals of each other), and nobody has the same role twice
    // (3 roles are enough for 4 people: the pairs of 4 split into 3 groups of 2 that share no one).
    const inRoles = players.filter((p) => p.inRoles).slice(0, 4);
    const roles = this.rng.shuffle(CAST_ROLES);
    const COLOURS: Record<string, number> = { "0-1": 0, "2-3": 0, "0-2": 1, "1-3": 1, "0-3": 2, "1-2": 2 };
    const colour = (i: number, j: number) => COLOURS[`${Math.min(i, j)}-${Math.max(i, j)}`] as number;
    const casts = new Map<string, Partial<Record<CastRole, PlayerInRole>>>();
    inRoles.forEach((a, i) =>
      inRoles.forEach((b, j) => {
        if (i === j) return;
        const role = roles[colour(i, j)] as CastRole;
        const cast = casts.get(a.userId) ?? {};
        cast[role] = { player: b.userId, ...b.inRoles! };
        casts.set(a.userId, cast);
      }),
    );
    players = players.map((p) => (casts.has(p.userId) ? { ...p, setup: { ...p.setup, cast: casts.get(p.userId) } } : p));
    for (const p of players) this.members.set(p.userId, { userId: p.userId, id: p.lifeId, saved: false, lifeId: p.lifeId, life: new ChapterLife(content, p.setup, p.lifeId), lastActionAt: now(), left: false });
  }

  snapshot(): GroupSnapshot {
    return {
      code: this.code,
      members: [...this.members.values()].map((m) => ({ userId: m.userId, lifeId: m.lifeId, log: m.life.log, left: m.left })),
      feed: [...this.feed],
      afkMs: this.afkMs,
    };
  }

  /**
   * Puts a group back after a restart: every life is replayed from its log (throws if the content no
   * longer matches). Everyone gets a fresh 90 s, and open questions start their 90 s again.
   */
  static restore(snap: GroupSnapshot, content: ChapterContent, now: () => number = Date.now, afkMs = 90_000): GroupLife {
    const g = new GroupLife(snap.code, content, [], now, snap.afkMs ?? afkMs);
    for (const m of snap.members)
      g.members.set(m.userId, { userId: m.userId, id: m.lifeId, saved: false, lifeId: m.lifeId, life: replayLife(content, m.log), lastActionAt: now(), left: m.left });
    g.feed.push(...snap.feed.slice(-40));
    for (const m of g.members.values()) for (const a of m.life.openAsks()) g.askedAt.set(`${m.userId}:${a.id}`, now());
    return g;
  }

  get finished(): boolean {
    return [...this.members.values()].every((m) => m.life.finished);
  }

  /** The chapter a member is in, counting a finished life as past the end. */
  private chapterOf(m: Member): number {
    return m.life.finished ? FINALE_CHAPTER + 1 : m.life.state.chapter;
  }

  /** The others who have not finished the chapter before yours yet. */
  private blockers(m: Member): Member[] {
    const mine = this.chapterOf(m);
    return [...this.members.values()].filter((o) => o !== m && this.chapterOf(o) < mine);
  }

  /** Applies an action for a member; refuses while they wait for the others. */
  act(userId: string, action: LifeAction, auto = false): string | null {
    const m = this.members.get(userId);
    if (!m) return "not_in_group";
    if (this.blockers(m).length > 0) return "waiting_for_others";
    const before = m.life.view().step;
    const waiting = [...this.members.values()].filter((o) => o !== m && this.blockers(o).length > 0);
    const error = m.life.act(action);
    if (error) return error;
    if (!auto) m.lastActionAt = this.now();
    // T30 B1: whoever was waiting and can play now gets their full AFK time from now, not from their last click.
    for (const o of waiting) if (this.blockers(o).length === 0) o.lastActionAt = this.now();
    const name = m.life.state.setup.name;
    const after = m.life.view().step;
    if (action.t === "focus" && before.kind === "focus") {
      const card = before.cards.find((c) => c.id === action.id);
      if (card) this.say(`${name} (${before.age}) chose ${card.icon} ${card.label}${auto ? " — the town chose for them" : ""}.`);
    }
    // T30 F3: an answer from another player shows as "heard back", without what happened (it is their life).
    if (action.t === "choose" && after.kind === "outcome" && before.kind === "event" && before.eventKind === "answer") this.say(`${name} heard back from ${before.title.replace(/'s answer$/, "")} ${after.emoji}`);
    else if (action.t === "choose" && after.kind === "outcome" && !after.finale && before.kind === "event" && before.eventKind !== "secret") this.say(`${name}: ${after.title} ${after.emoji}`);
    if (after.kind === "outcome" && after.finale) this.say(`${name}'s dream (${m.life.view().board.dream.label}): ${after.emoji} ${m.life.state.dreamDone ? "it came true!" : "not this time."}`);
    if (before.kind === "event" && before.eventKind === "secret" && after.kind === "outcome") this.say(`🤫 One of ${name}'s secrets came out.`);
    for (const a of m.life.openAsks())
      if (!this.askedAt.has(`${userId}:${a.id}`)) {
        this.askedAt.set(`${userId}:${a.id}`, this.now());
        const to = this.members.get(a.player);
        if (to) this.say(`📨 ${name} asked ${to.life.state.setup.name} something.`);
      }
    return null;
  }

  /** T26: questions other players asked this member. */
  inbox(userId: string): GroupAsk[] {
    const out: GroupAsk[] = [];
    for (const from of this.members.values())
      for (const a of from.life.openAsks()) if (a.player === userId) out.push({ key: `${from.userId}:${a.id}`, from: a.from, role: a.role, title: a.title, label: a.label, text: a.text });
    return out;
  }

  /** T26: a member answers a question (`null`: nobody answered in time, the relationship decides). */
  answer(userId: string | null, key: string, help: boolean | null): string | null {
    const sep = key.indexOf(":");
    const from = this.members.get(key.slice(0, sep));
    const id = key.slice(sep + 1);
    const ask = from?.life.openAsks().find((a) => a.id === id);
    if (!from || !ask) return "no such question";
    if (userId !== null && ask.player !== userId) return "not your question";
    const err = from.life.act({ t: "answer", id, help });
    if (err) return err;
    if (userId !== null) this.members.get(userId)!.lastActionAt = this.now();
    return null;
  }

  private say(line: string): void {
    this.feed.push(line);
    if (this.feed.length > 40) this.feed.shift();
  }

  /**
   * AFK: whoever keeps someone waiting for longer than `afkMs` is played by the bot, one action per
   * call, until they catch up. Returns the user ids whose life changed.
   */
  tick(): string[] {
    const changed: string[] = [];
    const all = [...this.members.values()];
    // T26: a question nobody answers for `afkMs` (or whose player left) is decided by the relationship.
    for (const from of all)
      for (const a of from.life.openAsks()) {
        const to = this.members.get(a.player);
        const at = this.askedAt.get(`${from.userId}:${a.id}`) ?? this.now();
        if (to?.left || this.now() - at >= this.afkMs) {
          if (!this.answer(null, `${from.userId}:${a.id}`, null)) changed.push(from.userId);
        }
      }
    for (const m of all) {
      if (m.life.finished) continue;
      const someoneWaits = all.some((o) => o !== m && this.blockers(o).includes(m));
      if (!someoneWaits || this.blockers(m).length > 0) continue;
      if (!m.left && this.now() - m.lastActionAt < this.afkMs) continue;
      const dream = this.content.dreams.find((d) => d.id === m.life.state.setup.dream)!;
      if (m.life.view().step.kind === "focus") this.say(`${m.life.state.setup.name} is ${m.left ? "gone" : "away"}. The town plays their year.`);
      if (!this.act(m.userId, botAction(m.life.view(), dream.focus, this.rng), true)) changed.push(m.userId);
    }
    return changed;
  }

  /** A member went back to the lobby: nobody waits for them any more. */
  leave(userId: string): void {
    const m = this.members.get(userId);
    if (m && !m.left) {
      m.left = true;
      if (!m.life.finished) this.say(`${m.life.state.setup.name} left the town.`);
    }
  }

  memberView(userId: string): { lifeId: string; view: LifeView; group: GroupView } | null {
    const m = this.members.get(userId);
    if (!m) return null;
    const waitingFor = this.blockers(m).map((o) => o.life.state.setup.name);
    const all = [...this.members.values()];
    return {
      lifeId: m.lifeId,
      view: m.life.view(),
      group: {
        code: this.code,
        members: all.map((o) => {
          const ch = Math.min(o.life.state.chapter, FINALE_CHAPTER);
          const away = !o.life.finished && (o.left || this.now() - o.lastActionAt >= this.afkMs) && all.some((x) => x !== o && this.blockers(x).includes(o));
          return {
            userId: o.userId,
            name: o.life.state.setup.name,
            age: CHAPTER_AGES[ch] as number,
            chapter: o.life.state.chapter,
            status: o.life.finished ? "done" : this.blockers(o).length > 0 ? "waiting" : away ? "away" : "playing",
            years: [...o.life.state.years],
          };
        }),
        waitingFor,
        afkSeconds: Math.round(this.afkMs / 1000),
        meanwhile: this.feed.slice(-12),
        asks: this.inbox(userId),
        roles: CAST_ROLES.flatMap((role) => {
          const p = m.life.state.setup.cast?.[role];
          return p ? [{ role, name: p.name }] : [];
        }),
      },
    };
  }
}
