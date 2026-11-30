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
