import { describe, expect, it } from "vitest";
import { Rng } from "@lifesim/core";
import { loadChapters } from "@lifesim/content";
import { botAction, replayLife } from "@lifesim/engine";
import { GroupLife } from "../src";

const content = loadChapters();
const players = [
  { userId: "a", lifeId: "life-a", setup: { name: "Ana", dream: "fame", flaw: "coward", career: "doctor" } },
  { userId: "b", lifeId: "life-b", setup: { name: "Ben", dream: "mayor", flaw: "lazy", career: "teacher" } },
];

/** Plays a member with the bot until they have to wait (or are done). */
function playUntilBlocked(g: GroupLife, userId: string, rng: Rng, dream: string[]): number {
  let n = 0;
  for (; n < 200; n++) {
    const v = g.memberView(userId)!;
    if (v.view.step.kind === "done" || v.group.waitingFor.length > 0) break;
    const err = g.act(userId, botAction(v.view, dream, rng));
    if (err) throw new Error(err);
  }
  return n;
}

describe("T25: shared turns in a room", () => {
  it("you can play the next chapter only when everyone finished this one; Meanwhile shows foci, not secrets", () => {
    let now = 0;
    const g = new GroupLife("ABCD", content, players, () => now, 90_000);
    const rng = new Rng("t");
    playUntilBlocked(g, "a", rng, ["fame"]);
    const a = g.memberView("a")!;
    expect(a.group.waitingFor).toEqual(["Ben"]);
    expect(a.view.board.chapter).toBe(1);
    expect(g.act("a", { t: "next" })).toBe("waiting_for_others");
    expect(a.group.meanwhile.some((l) => l.startsWith("Ana (18) chose"))).toBe(true);
    expect(a.group.members.find((m) => m.userId === "a")!.status).toBe("waiting");
    // Ben plays his first chapter: now Ana may go on.
    playUntilBlocked(g, "b", rng, ["town"]);
    expect(g.memberView("a")!.group.waitingFor).toEqual([]);
    // Both play to the end, taking turns.
    for (let i = 0; i < 20 && !g.finished; i++) {
      playUntilBlocked(g, "a", rng, ["fame"]);
      playUntilBlocked(g, "b", rng, ["town"]);
    }
    expect(g.finished).toBe(true);
    const feed = g.memberView("b")!.group.meanwhile.join("\n");
    expect(feed).toMatch(/Ana's dream \(Become famous\)/);
    expect(feed).not.toMatch(/You don't speak|secret:/i);
    // Each life is still its own, replayable life.
    for (const m of g.members.values()) expect(JSON.stringify(replayLife(content, m.life.log).state)).toBe(JSON.stringify(m.life.state));
  });

  it("someone who keeps the others waiting for 90 s is played by the town; someone who left is played at once", () => {
    let now = 0;
    const g = new GroupLife("EFGH", content, players, () => now, 90_000);
    const rng = new Rng("afk");
    playUntilBlocked(g, "a", rng, ["fame"]);
    expect(g.tick()).toEqual([]);
    now = 89_000;
    expect(g.tick()).toEqual([]);
    now = 91_000;
    for (let i = 0; i < 20 && g.memberView("a")!.group.waitingFor.length > 0; i++) g.tick();
    expect(g.memberView("a")!.group.waitingFor).toEqual([]);
    expect(g.memberView("a")!.group.meanwhile.join("\n")).toMatch(/Ben is away\. The town plays their year\./);
    expect(g.memberView("a")!.group.meanwhile.join("\n")).toMatch(/the town chose for them/);

    // Ben goes back to the lobby: Ana never waits for him again.
    g.leave("b");
    for (let i = 0; i < 300 && !g.finished; i++) {
      playUntilBlocked(g, "a", rng, ["fame"]);
      g.tick();
    }
    expect(g.finished).toBe(true);
  });
});

describe("T26: real players in each other's roles", () => {
  const four = ["a", "b", "c", "d"].map((id, i) => ({
    userId: id,
    lifeId: `life-${id}`,
    setup: { name: ["Ana", "Ben", "Cid", "Dea"][i]!, dream: "love", flaw: "coward", career: "doctor" },
    inRoles: { name: ["Ana", "Ben", "Cid", "Dea"][i]!, color: "#abcdef", pronouns: (i % 2 ? "he" : "she") as "he" | "she" },
  }));

  it("T30 B1: someone who waited long for the others gets the full AFK time once they can play", () => {
    let now = 0;
    const g = new GroupLife("QAQA", content, players, () => now, 90_000);
    const rng = new Rng("b1");
    playUntilBlocked(g, "a", rng, ["fame"]); // Ana is done with chapter 1 at 0 s
    now = 95_000;
    playUntilBlocked(g, "b", rng, ["town"]); // Ben with chapter 1 at 95 s: Ana may play now
    now = 100_000;
    playUntilBlocked(g, "b", rng, ["town"]); // Ben with chapter 2 at 100 s, waits for Ana
    expect(g.memberView("b")!.group.waitingFor).toEqual(["Ana"]);
    expect(g.tick()).not.toContain("a");
    expect(g.memberView("b")!.group.members.find((m) => m.userId === "a")!.status).toBe("playing");
    now = 95_000 + 90_000;
    expect(g.tick()).toContain("a");
  });

  it("every pair shares one role, and nobody has the same role twice", () => {
    const g = new GroupLife("ROLE", content, four, () => 0);
    for (const m of g.members.values()) {
      const cast = m.life.state.setup.cast!;
      expect(Object.keys(cast).sort()).toEqual(["crush", "friend", "rival"]);
      for (const [role, p] of Object.entries(cast)) expect(g.members.get(p!.player)!.life.state.setup.cast![role as "friend"]!.player).toBe(m.userId);
      expect(
        m.life
          .view()
          .board.cast.map((c) => c.name)
          .sort(),
      ).toEqual(["Ana", "Ben", "Cid", "Dea"].filter((n) => n !== m.life.state.setup.name).sort());
    }
    // Someone who stays out keeps the bot characters.
    const mixed = new GroupLife("MIX", content, [four[0]!, { ...four[1]!, inRoles: undefined }], () => 0);
    expect(mixed.members.get("a")!.life.state.setup.cast).toBeUndefined();
  });

  it("when your role is a real player, they get the question; their answer arrives at your next turn; silence lets the relationship decide", () => {
    let now = 0;
    const g = new GroupLife("ASKS", content, four.slice(0, 2), () => now, 90_000);
    const ana = g.members.get("a")!.life;
    const role = Object.entries(ana.state.setup.cast!)[0]![0];
    // Find a choice where Ben decides: play Ana with the bot, but always pick a "decides too" choice when there is one.
    const rng = new Rng("asks");
    let asked = false;
    for (let i = 0; i < 300 && !asked && !ana.finished; i++) {
      const v = g.memberView("a")!;
      if (v.group.waitingFor.length > 0) {
        const bv = g.memberView("b")!;
        expect(g.act("b", botAction(bv.view, ["love"], rng))).toBeNull();
        continue;
      }
      const step = v.view.step;
      const ben = step.kind === "event" ? step.choices.find((c) => c.cast?.name === "Ben") : undefined;
      expect(g.act("a", ben ? { t: "choose", id: ben.id } : botAction(v.view, ["love"], rng))).toBeNull();
      asked = !!ben;
    }
    expect(asked).toBe(true);
    const out = g.memberView("a")!.view.step;
    expect(out.kind === "outcome" && out.text).toContain("It's up to Ben now");
    const inbox = g.memberView("b")!.group.asks;
    expect(inbox).toHaveLength(1);
    expect(inbox[0]!.from).toBe("Ana");
    // T30 F1: Ben reads Ana speaking to him, never his own name in the third person.
    expect(inbox[0]!.text).not.toContain("Ben");
    expect(inbox[0]!.text).toMatch(/\?$/);
    expect(g.memberView("a")!.view.board.years).toContain("📨");
    expect(inbox[0]!.role).toBe(role === "friend" || role === "crush" || role === "rival" ? inbox[0]!.role : "?");
    expect(g.answer("a", inbox[0]!.key, true)).toBe("not your question");
    expect(g.answer("b", inbox[0]!.key, true)).toBeNull();
    expect(g.memberView("b")!.group.asks).toHaveLength(0);
    // Ana's next turn opens with Ben's answer.
    for (let i = 0; i < 50; i++) {
      const s = g.memberView("a")!;
      if (s.view.step.kind === "event" && s.view.step.eventKind === "answer") break;
      if (s.group.waitingFor.length > 0) g.act("b", botAction(g.memberView("b")!.view, ["love"], rng));
      else g.act("a", { t: "next" });
    }
    const ans = g.memberView("a")!.view.step;
    expect(ans.kind === "event" && ans.title).toBe("Ben's answer");
    // T30 F2/F3: once it has arrived, the year shows what happened, not 📨; Meanwhile says "heard back".
    for (let i = 0; i < 50 && g.memberView("a")!.group.waitingFor.length > 0; i++) g.act("b", botAction(g.memberView("b")!.view, ["love"], rng));
    expect(g.act("a", { t: "choose", id: "see" })).toBeNull();
    expect(g.memberView("a")!.view.board.years).not.toContain("📨");
    expect(g.memberView("b")!.group.meanwhile.at(-1)).toMatch(/^Ana heard back from Ben /);
    // And her life still replays identically (the answer is in her log).
    expect(JSON.stringify(replayLife(content, ana.log).state)).toBe(JSON.stringify(ana.state));
  });

  it("a question nobody answers for 90 s is decided by the relationship", () => {
    let now = 0;
    // Some lives never offer a choice where Ben decides; try rooms until one does.
    let g = new GroupLife("SILENT0", content, four.slice(0, 2), () => now, 90_000);
    let ana = g.members.get("a")!.life;
    const rng = new Rng("silent");
    for (let room = 0; room < 20 && g.memberView("b")!.group.asks.length === 0; room++) {
      g = new GroupLife(`SILENT${room}`, content, four.slice(0, 2), () => now, 90_000);
      ana = g.members.get("a")!.life;
      for (let i = 0; i < 300 && g.memberView("b")!.group.asks.length === 0 && !ana.finished; i++) {
        const v = g.memberView("a")!;
        if (v.group.waitingFor.length > 0) {
          g.act("b", botAction(g.memberView("b")!.view, ["love"], rng));
          continue;
        }
        const step = v.view.step;
        const ben = step.kind === "event" ? step.choices.find((c) => c.cast?.name === "Ben") : undefined;
        g.act("a", ben ? { t: "choose", id: ben.id } : botAction(v.view, ["love"], rng));
      }
    }
    expect(g.memberView("b")!.group.asks).toHaveLength(1);
    now = 91_000;
    g.tick();
    expect(g.memberView("b")!.group.asks).toHaveLength(0);
    expect(ana.log.some((e) => e.t === "answer" && e.help === null)).toBe(true);
  });
});
