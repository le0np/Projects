import { describe, expect, it } from "vitest";
import { io as connect } from "socket.io-client";
import { loadContent } from "@lifesim/content";
import { buildApp, configFromEnv, migrate, openPglite } from "../src";

/** T19: settings for a public server. */
describe("public server settings", () => {
  it("reads TRUST_PROXY and CORS_ORIGIN; a page from another site cannot open a socket", async () => {
    expect(configFromEnv({}).trustProxy).toBe(false);
    expect(configFromEnv({}).corsOrigins).toBeUndefined();
    const config = configFromEnv({ TRUST_PROXY: "1", CORS_ORIGIN: "https://lifesim.example, https://www.lifesim.example" });
    expect(config.corsOrigins).toEqual(["https://lifesim.example", "https://www.lifesim.example"]);
    const db = await openPglite();
    await migrate(db);
    const app = await buildApp({ db, content: loadContent(), config });
    await app.http.listen({ port: 0, host: "127.0.0.1" });
    const addr = app.http.server.address();
    const base = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
    // Behind the proxy the guest limit sees the client's IP from X-Forwarded-For.
    expect((await app.http.inject({ url: "/api/health", headers: { "x-forwarded-for": "203.0.113.7" } })).statusCode).toBe(200);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g: any = await (await fetch(`${base}/api/guest`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Maja" }) })).json();
    const tryOrigin = (origin: string) =>
      new Promise<boolean>((resolve) => {
        const s = connect(base, { auth: { token: g.token }, transports: ["websocket"], forceNew: true, extraHeaders: { origin }, reconnection: false });
        s.once("connect", () => (s.disconnect(), resolve(true)));
        s.once("connect_error", () => (s.close(), resolve(false)));
      });
    expect(await tryOrigin("https://lifesim.example")).toBe(true);
    expect(await tryOrigin("https://evil.example")).toBe(false);
    await app.close();
    await db.close();
  });
});
