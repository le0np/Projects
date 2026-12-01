import { describe, expect, it } from "vitest";
import { io as connect } from "socket.io-client";
import { loadContent } from "@lifesim/content";
import { buildApp, configFromEnv, migrate, openPglite } from "../src";

/** T18: anonymous counts behind a secret token. */
describe("GET /api/stats", () => {
  it("is off without STATS_TOKEN, needs the token, counts starts and clicks, and stores nobody", async () => {
    const db = await openPglite();
    await migrate(db);
    const off = await buildApp({ db, content: loadContent(), config: configFromEnv({}) });
    expect((await off.http.inject({ url: "/api/stats" })).statusCode).toBe(404);
    await off.close();

    const app = await buildApp({ db, content: loadContent(), config: configFromEnv({ STATS_TOKEN: "s3cret" }) });
    await app.http.listen({ port: 0, host: "127.0.0.1" });
    const addr = app.http.server.address();
    const base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
    expect((await fetch(`${base}/api/stats`, { headers: { authorization: "Bearer nope" } })).status).toBe(401);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g: any = await (await fetch(`${base}/api/guest`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Maja" }) })).json();
    const s = connect(base, { auth: { token: g.token }, transports: ["websocket"], forceNew: true });
    await new Promise<void>((r) => s.once("connect", () => r()));
    await s.emitWithAck("life:start", { name: "Maja", dream: "mayor", flaw: "hothead", career: "teacher" });
    await s.emitWithAck("room:create", { name: "Maja", career: "doctor" });
    const post = (type: string, token = g.token) => fetch(`${base}/api/metric`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ type }) });
    expect((await post("copy_life")).status).toBe(200);
    expect((await post("room_started")).status).toBe(400); // only what the browser knows
    expect((await post("copy_life", "x")).status).toBe(401);
    s.disconnect();

    let stats: any; // eslint-disable-line @typescript-eslint/no-explicit-any
    for (let i = 0; i < 20; i++) {
      stats = await (await fetch(`${base}/api/stats`, { headers: { authorization: "Bearer s3cret" } })).json();
      if (stats.lives.solo === 1 && stats.rooms.created === 1) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    expect(stats).toMatchObject({ lives: { started: 1, finished: 0, solo: 1 }, rooms: { created: 1, games: 0, averagePlayers: null }, copyMyLife: { clicks: 1 }, createRoomPct: 50 });
    // Nothing about who: the table only has a type, a number and a time.
    const cols = (await db.query<{ column_name: string }>("SELECT column_name FROM information_schema.columns WHERE table_name = 'metric_events' ORDER BY column_name")).rows.map((r) => r.column_name);
    expect(cols).toEqual(["at", "id", "type", "value"]);
    await app.close();
    await db.close();
  });
});
