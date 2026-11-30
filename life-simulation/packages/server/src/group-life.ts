/**
 * T25 (Sprint 5b): a room plays "life in chapters" together. Each person lives their own life
 * (their own `ChapterLife`, log and replay), but the chapters are a shared turn: you can play
 * chapter N only when everyone else has finished chapter N−1. While you wait you see "Meanwhile":
 * what the others chose as their focus and how their year went (never their secrets or choices).
 * Someone who keeps the others waiting for 90 s is played by the town (the same bot as in the
 * simulations), and everybody sees that.
 */
import { CHAPTER_AGES, FINALE_CHAPTER, Rng, type ChapterContent, type LifeView } from "@lifesim/core";
import { ChapterLife, botAction, type LifeAction, type LifeSetup } from "@lifesim/engine";

export interface GroupMemberView {
  userId: string;
  name: string;
  age: number;
  chapter: number;
  status: "playing" | "waiting" | "done" | "away";
  years: (string | null)[];
}

export interface GroupView {
  code: string;
  members: GroupMemberView[];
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

export class GroupLife {
  readonly members = new Map<string, Member>();
  private readonly feed: string[] = [];
  private readonly rng: Rng;

  constructor(
    readonly code: string,
    private readonly content: ChapterContent,
    players: { userId: string; lifeId: string; setup: LifeSetup }[],
    private readonly now: () => number = Date.now,
    /** How long someone may keep the others waiting before the town plays for them. */
    private readonly afkMs = 90_000,
  ) {
    this.rng = new Rng(`group-${code}-${players.map((p) => p.lifeId).join("-")}`);
    for (const p of players) this.members.set(p.userId, { userId: p.userId, id: p.lifeId, saved: false, lifeId: p.lifeId, life: new ChapterLife(content, p.setup, p.lifeId), lastActionAt: now(), left: false });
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
    const error = m.life.act(action);
    if (error) return error;
    if (!auto) m.lastActionAt = this.now();
    const name = m.life.state.setup.name;
    const after = m.life.view().step;
    if (action.t === "focus" && before.kind === "focus") {
      const card = before.cards.find((c) => c.id === action.id);
      if (card) this.say(`${name} (${before.age}) chose ${card.icon} ${card.label}${auto ? " — the town chose for them" : ""}.`);
    }
    if (action.t === "choose" && after.kind === "outcome" && !after.finale && before.kind === "event" && before.eventKind !== "secret") this.say(`${name}: ${after.title} ${after.emoji}`);
    if (after.kind === "outcome" && after.finale) this.say(`${name}'s dream (${m.life.view().board.dream.label}): ${after.emoji} ${m.life.state.dreamDone ? "it came true!" : "not this time."}`);
    if (before.kind === "event" && before.eventKind === "secret" && after.kind === "outcome") this.say(`🤫 One of ${name}'s secrets came out.`);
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
        meanwhile: this.feed.slice(-12),
      },
    };
  }
}
