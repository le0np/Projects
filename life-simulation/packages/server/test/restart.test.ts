import { describe, expect, it } from "vitest";
import { io as connect } from "socket.io-client";
import { Rng, type LifeView } from "@lifesim/core";
import { loadContent } from "@lifesim/content";
import { botAction } from "@lifesim/engine";
import { buildApp, configFromEnv, migrate, openPglite, type App, type Database } from "../src";

/** Lives, group lives and rooms in play survive a server restart (saved in `live_state`). */
describe("surviving a server restart", () => {
  const content = loadContent();
  const start = async (db: Database) => {
    const app = await buildApp({ db, content, config: { ...configFromEnv({}), afkSeconds: 600 } });
    await app.http.listen({ port: 0, host: "127.0.0.1" });
    const addr = app.http.server.address();
    return { app, base: `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}` };
  };
  const player = async (base: string, token: string) => {
    const s = connect(base, { auth: { token }, transports: ["websocket"], forceNew: true });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const states: any[] = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rooms: any[] = [];
    s.on("life:state", (st) => states.push(st));
    s.on("room:state", (st) => rooms.push(st));
    await new Promise<void>((r) => s.once("connect", () => r()));
    const call = (event: string, body: unknown) => new Promise<any>((r) => s.emit(event, body, r)); // eslint-disable-line @typescript-eslint/no-explicit-any
    return { s, call, states, rooms };
  };
  const guest = async (base: string, name: string): Promise<string> =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ((await (await fetch(`${base}/api/guest`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) })).json()) as any).token;
  const until = async (ok: () => boolean) => {
    for (let i = 0; i < 100 && !ok(); i++) await new Promise((r) => setTimeout(r, 20));
  };

  it("a solo life, a group life and a waiting room come back after a restart and go on to the end", async () => {
    const db = await openPglite();
    await migrate(db);
    let { app, base } = await start(db);
    expect(app.restored).toEqual({ lives: 0, groups: 0, rooms: 0, dropped: 0 });

    // Solo: Maja plays a few steps.
    const majaToken = await guest(base, "Maja");
    const maja = await player(base, majaToken);
    const rng = new Rng("restart-bot");
    let view: LifeView = (await maja.call("life:start", { name: "Maja", dream: "mayor", flaw: "hothead", career: "teacher" })).view;
    for (let i = 0; i < 6; i++) view = (await maja.call("life:act", botAction(view, ["town"], rng))).view;

    // A room of two lives together; Mila plays until she waits for Luka.
    const milaToken = await guest(base, "Mila");
    const lukaToken = await guest(base, "Luka");
    const mila = await player(base, milaToken);
    const luka = await player(base, lukaToken);
    const room = (await mila.call("room:create", { name: "Mila", career: "lawyer", dream: "rich", flaw: "showoff", pronouns: "she" })).room;
    await luka.call("room:join", { code: room.code, name: "Luka", career: "mechanic", dream: "business", pronouns: "he" });
    await mila.call("room:settings", { pace: "relaxed" });
    expect((await mila.call("room:start", {})).ok).toBe(true);
    await until(() => mila.states.length > 0);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let st: any = mila.states.at(-1);
    for (let i = 0; i < 30 && st.group.waitingFor.length === 0; i++) st = await mila.call("life:act", botAction(st.view, ["money"], rng));
    expect(st.group.waitingFor).toEqual(["Luka"]);

    // Ana waits alone in another room.
    const anaToken = await guest(base, "Ana");
    const ana = await player(base, anaToken);
    const waiting = (await ana.call("room:create", { name: "Ana", career: "doctor" })).room;

    for (const p of [maja, mila, luka, ana]) p.s.disconnect();
    await app.close();

    // Restart on the same database.
    ({ app, base } = await start(db));
    expect(app.restored).toEqual({ lives: 1, groups: 1, rooms: 2, dropped: 0 });

    const maja2 = await player(base, majaToken);
    await until(() => maja2.states.length > 0);
    expect(JSON.stringify(maja2.states[0].view)).toBe(JSON.stringify(view));
    view = maja2.states[0].view;
    for (let i = 0; i < 100 && view.step.kind !== "done"; i++) view = (await maja2.call("life:act", botAction(view, ["town"], rng))).view;
    expect(view.step.kind).toBe("done");

    const mila2 = await player(base, milaToken);
    const luka2 = await player(base, lukaToken);
    await until(() => mila2.states.length > 0 && luka2.states.length > 0);
    expect(JSON.stringify(mila2.states[0].view)).toBe(JSON.stringify(st.view));
    expect(mila2.states[0].group.waitingFor).toEqual(["Luka"]);
    expect(mila2.states[0].group.afkSeconds).toBe(1200); // the room's "relaxed" (2 × 600 s here) came back too
    expect(mila2.states[0].group.roles).toEqual([expect.objectContaining({ name: "Luka" })]);
    expect(mila2.states[0].group.meanwhile.length).toBeGreaterThan(0);
    // Both play on to the end, in turns; then the room is a waiting room again.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const players: [typeof mila2, any][] = [
      [mila2, mila2.states[0]],
      [luka2, luka2.states[0]],
    ];
    for (let round = 0; round < 400 && players.some(([, s]) => s.view.step.kind !== "done"); round++)
      for (const p of players) {
        const [who, s] = p;
        for (const a of s.group.asks) await who.call("life:answer", { key: a.key, help: true });
        if (s.view.step.kind === "done" || s.group.waitingFor.length > 0) p[1] = who.states.at(-1) ?? s;
        else {
          const r = await who.call("life:act", botAction(s.view, ["money"], rng));
          p[1] = r.ok ? r : (who.states.at(-1) ?? s);
        }
      }
    expect(players.map(([, s]) => s.view.step.kind)).toEqual(["done", "done"]);
    await until(() => mila2.rooms.at(-1)?.state === "waiting");
    expect(mila2.rooms.at(-1)).toMatchObject({ code: room.code, state: "waiting" });

    const ana2 = await player(base, anaToken);
    await until(() => ana2.rooms.length > 0);
    expect(ana2.rooms[0]).toMatchObject({ code: waiting.code, state: "waiting" });

    for (const p of [maja2, mila2, luka2, ana2]) p.s.disconnect();
    await app.close();
    await db.close();
  }, 60_000);

  it("a life that no longer replays (content changed) is dropped, the rest comes back", async () => {
    const db = await openPglite();
    await migrate(db);
    await db.query("INSERT INTO live_state (key, data) VALUES ($1, $2)", ["life:nobody", JSON.stringify({ lifeId: "x", log: [{ t: "next" }] })]);
    await db.query("INSERT INTO live_state (key, data) VALUES ($1, $2)", [
      "room:ZZZZ",
      JSON.stringify({ code: "ZZZZ", hostId: "u1", members: [{ userId: "u1", name: "Ivo", career: "doctor" }], state: "playing", createdAt: 0 }),
    ]);
    const { app } = await start(db);
    expect(app.restored).toEqual({ lives: 0, groups: 0, rooms: 1, dropped: 1 });
    // Its group life is gone, so the room is a waiting room again; the broken life is deleted.
    expect(app.rooms.get("ZZZZ")?.state).toBe("waiting");
    await app.close();
    expect((await db.query("SELECT key FROM live_state ORDER BY key")).rows).toEqual([{ key: "room:ZZZZ" }]);
    await db.close();
  });
});
