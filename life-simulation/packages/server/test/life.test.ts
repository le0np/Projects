import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { io as connect } from "socket.io-client";
import { Rng, type LifeView } from "@lifesim/core";
import { loadContent } from "@lifesim/content";
import { botAction } from "@lifesim/engine";
import { buildApp, configFromEnv, migrate, openPglite, type App, type Database } from "../src";

describe("Sprint 5: a life in chapters over the socket", () => {
  let db: Database;
  let app: App;
  let base: string;
  beforeAll(async () => {
    db = await openPglite();
    await migrate(db);
    app = await buildApp({ db, content: loadContent(), config: configFromEnv({}) });
    await app.http.listen({ port: 0, host: "127.0.0.1" });
    const addr = app.http.server.address();
    base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
  });
  afterAll(async () => {
    await app.close();
    await db.close();
  });

  it("creates a character, plays a whole life, stores the recap in the history, and resumes after a reconnect", async () => {
    const options = (await (await fetch(`${base}/api/life/options`)).json()) as { legacyTown: boolean; dreams: unknown[]; flaws: unknown[]; careers: unknown[] };
    expect(options.legacyTown).toBe(false);
    expect(options.dreams).toHaveLength(6);
    expect(options.flaws).toHaveLength(6);
    expect(options.careers).toHaveLength(10);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const guest: any = await (await fetch(`${base}/api/guest`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Maja" }) })).json();
    const token = guest.token as string;
    const s = connect(base, { auth: { token }, transports: ["websocket"], forceNew: true });
    await new Promise<void>((r) => s.once("connect", () => r()));
    const call = (event: string, body: unknown) => new Promise<any>((r) => s.emit(event, body, r)); // eslint-disable-line @typescript-eslint/no-explicit-any

    expect(await call("life:start", { name: "1", dream: "fame", flaw: "coward", career: "doctor" })).toEqual({ ok: false, error: "invalid_name" });
    const started = await call("life:start", { name: "Maja", dream: "mayor", flaw: "hothead", career: "teacher" });
    expect(started.ok).toBe(true);
    expect(started.view.step.kind).toBe("intro");
    expect(await call("life:act", { t: "choose", id: "x" })).toMatchObject({ ok: false, error: "no decision now" });

    // Play half the life, then reconnect: the server puts us back where we were.
    const rng = new Rng("socket-bot");
    let view: LifeView = started.view;
    for (let i = 0; i < 6; i++) view = (await call("life:act", botAction(view, ["town"], rng))).view;
    s.disconnect();
    const s2 = connect(base, { auth: { token }, transports: ["websocket"], forceNew: true });
    const resumed = await new Promise<any>((r) => s2.once("life:state", r)); // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(JSON.stringify(resumed.view)).toBe(JSON.stringify(view));
    const call2 = (event: string, body: unknown) => new Promise<any>((r) => s2.emit(event, body, r)); // eslint-disable-line @typescript-eslint/no-explicit-any
    for (let i = 0; i < 100 && view.step.kind !== "done"; i++) view = (await call2("life:act", botAction(view, ["town"], rng))).view;
    expect(view.step.kind).toBe("done");

    // Stored: the lobby history has it, with its title, and the full log can be read.
    let me: any; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (let i = 0; i < 50; i++) {
      me = await (await fetch(`${base}/api/me`, { headers: { authorization: `Bearer ${token}` } })).json();
      if (me.recentLives.length > 0) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    expect(me.recentLives[0].recap.mode).toBe("chapters");
    expect(me.titles.length).toBe(1);
    expect(me.stats.gamesPlayed).toBe(1);
    const log: any = await (await fetch(`${base}/api/sessions/${resumed.lifeId}/log`, { headers: { authorization: `Bearer ${token}` } })).json();
    expect(log.text).toContain("Life of Maja");
    expect(log.text).toContain("Title:");

    expect(await call2("life:leave", {})).toEqual({ ok: true });
    s2.disconnect();
  });
});

describe("T25: a room lives in chapters together", () => {
  let db: Database;
  let app: App;
  let base: string;
  beforeAll(async () => {
    db = await openPglite();
    await migrate(db);
    app = await buildApp({ db, content: loadContent(), config: { ...configFromEnv({}), afkSeconds: 2 } });
    await app.http.listen({ port: 0, host: "127.0.0.1" });
    const addr = app.http.server.address();
    base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
  });
  afterAll(async () => {
    await app.close();
    await db.close();
  });

  const guest = async (name: string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g: any = await (await fetch(`${base}/api/guest`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) })).json();
    const s = connect(base, { auth: { token: g.token }, transports: ["websocket"], forceNew: true });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const states: any[] = [];
    s.on("life:state", (st) => states.push(st));
    await new Promise<void>((r) => s.once("connect", () => r()));
    const call = (event: string, body: unknown) => new Promise<any>((r) => s.emit(event, body, r)); // eslint-disable-line @typescript-eslint/no-explicit-any
    return { s, call, states, token: g.token as string };
  };

  it("host and friend start from the room, take turns chapter by chapter, and one who stops is played by the town", async () => {
    const host = await guest("Mila");
    const friend = await guest("Luka");
    const room = await host.call("room:create", { name: "Mila", career: "lawyer", dream: "rich", flaw: "showoff" });
    expect(room.ok).toBe(true);
    expect(room.room.maxPlayers).toBe(4);
    expect((await friend.call("room:join", { code: room.room.code, name: "Luka", career: "nope" })).ok).toBe(false);
    expect((await friend.call("room:join", { code: room.room.code, name: "Luka", career: "mechanic", dream: "business" })).ok).toBe(true);
    // T16: only the host sets the waiting time; everyone sees it; the group uses it (×2 for relaxed).
    expect(await friend.call("room:settings", { pace: "quick" })).toEqual({ ok: false, error: "not_host" });
    expect(await host.call("room:settings", { pace: "slow" })).toEqual({ ok: false, error: "invalid" });
    expect(await host.call("room:settings", { pace: "relaxed" })).toEqual({ ok: true });
    expect(app.rooms.view(app.rooms.get(room.room.code)!).pace).toBe("relaxed");
    expect(await host.call("room:settings", { pace: "normal" })).toEqual({ ok: true });
    expect((await host.call("room:start", {})).ok).toBe(true);
    expect(await host.call("room:settings", { pace: "quick" })).toEqual({ ok: false, error: "not_host" });
    for (let i = 0; i < 50 && (host.states.length === 0 || friend.states.length === 0); i++) await new Promise((r) => setTimeout(r, 20));
    const h0 = host.states.at(-1);
    expect(h0.group.members.map((m: { name: string }) => m.name).sort()).toEqual(["Luka", "Mila"]);
    expect(h0.view.board.dream.id).toBe("rich");
    expect(h0.group.afkSeconds).toBe(2);
    expect(friend.states.at(-1).view.board.career.id).toBe("mechanic");

    // The host plays to the end of chapter 1, then has to wait for Luka.
    const rng = new Rng("room-bot");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let st: any = h0;
    for (let i = 0; i < 30 && st.group.waitingFor.length === 0; i++) st = await host.call("life:act", botAction(st.view, ["money"], rng));
    expect(st.group.waitingFor).toEqual(["Luka"]);
    expect((await host.call("life:act", { t: "next" })).error).toBe("waiting_for_others");

    // Luka does nothing: after the AFK time (2 s here) the town plays his year and Mila can go on.
    for (let i = 0; i < 100 && host.states.at(-1).group.waitingFor.length > 0; i++) await new Promise((r) => setTimeout(r, 100));
    expect(host.states.at(-1).group.waitingFor).toEqual([]);
    expect(host.states.at(-1).group.meanwhile.join("\n")).toMatch(/Luka is away/);
    host.s.disconnect();
    friend.s.disconnect();
  }, 30_000);
});
