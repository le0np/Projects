/**
 * T25: two friends live their lives in chapters together, in two real browsers (desktop + phone).
 * The host creates a room with their picks, the friend opens the link as a guest and picks a dream in
 * the waiting room, the host starts. Each chapter is a shared turn: whoever is ahead sees
 * "Waiting for …" and Meanwhile; the friend then stops for a while and the town plays their year
 * (AFK, 3 s here instead of 90 s). Both get their own recap; back in the room they could play again.
 * T26: both agree to appear in each other's lives, so each is a friend, crush or rival in the other's
 * life; when Mila picks a choice where Luka decides, Luka gets the question and answers it.
 *
 *   npm run web:build && node packages/web/e2e/friends.mjs      (part of `npm run e2e`)
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require("playwright");
} catch {
  playwright = createRequire("/opt/node-tools/")("playwright");
}
const root = fileURLToPath(new URL("../../..", import.meta.url));
const PORT = 3394;
const BASE = `http://127.0.0.1:${PORT}`;
try {
  await fetch(`${BASE}/api/health`);
  console.error(`✗ port ${PORT} is already in use — stop the old server first`);
  process.exit(1);
} catch {
  // nothing listening: good
}
const server = spawn("npx", ["tsx", "packages/server/src/main.ts"], {
  detached: true,
  cwd: root,
  env: { ...process.env, LEGACY_TOWN: "", AFK_SECONDS: "3", STATS_TOKEN: "e2e-stats", PORT: String(PORT), HOST: "127.0.0.1", PGLITE_DIR: "", DATABASE_URL: "" },
  stdio: "ignore",
});

const visible = (loc) => loc.isVisible().catch(() => false);
/** Clicks if it can within a moment (buttons are disabled while an action is on its way). */
const tap = (loc) => loc.click({ timeout: 2_000 }).catch(() => {});

const asked = { offered: 0, answered: 0 };
/** One step of a life: "recap", "waiting" or "acted". Prefers choices where the other player decides (T26). */
async function step(page, other) {
  const ask = page.getByRole("button", { name: /^Help / });
  if (await visible(ask)) return (await tap(ask), asked.answered++, "acted");
  if (await visible(page.getByRole("button", { name: "Copy my life" }))) return "recap";
  if (await visible(page.getByRole("heading", { name: /^Waiting for / }))) return "waiting";
  if (await visible(page.getByRole("button", { name: "Begin" }))) return (await tap(page.getByRole("button", { name: "Begin" })), "acted");
  if (await visible(page.getByText("What is this part of your life about?"))) return (await tap(page.locator(".lf-pick").first()), "acted");
  const choices = page.locator(".lf-choice");
  if ((await choices.count()) > 0 && (await choices.first().isEnabled().catch(() => false))) {
    const theirs = other ? choices.filter({ hasText: `${other} decides too` }) : null;
    if (theirs && (await theirs.count()) > 0) return (await tap(theirs.first()), asked.offered++, "acted");
    return (await tap(choices.first()), "acted");
  }
  if (await visible(page.getByRole("button", { name: "Skip" }))) return (await tap(page.getByRole("button", { name: "Skip" })), "acted");
  const next = page.locator(".lf-card .lf-btn").filter({ hasText: /^(Go to age \d+|Continue|See your life)$/ });
  if (await visible(next)) return (await tap(next), "acted");
  return "idle";
}

let exitCode = 0;
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  const browser = await playwright.chromium.launch();
  const errors = [];
  const open = async (ctx) => {
    const page = await (await browser.newContext(ctx)).newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("dialog", (d) => void d.accept());
    return page;
  };

  // The host makes a character and a room.
  const host = await open({ viewport: { width: 1280, height: 800 } });
  await host.goto(BASE);
  await host.getByLabel("Your character's name").fill("Mila");
  await host.getByRole("button", { name: "Play as guest" }).last().click();
  await host.getByRole("group", { name: "Your dream" }).getByRole("button", { name: "Get rich" }).click();
  await host.getByRole("group", { name: "Your flaw" }).getByRole("button", { name: "Show-off" }).click();
  await host.getByRole("group", { name: "Your job" }).getByRole("button", { name: "Lawyer" }).click();
  await host.getByRole("button", { name: "Create a room for friends" }).click();
  const link = await host.getByLabel("Room link").inputValue();
  if (!/\/r\/[A-Z0-9]{4}$/.test(link)) throw new Error(`no room link: ${link}`);
  await host.locator(".room-members li", { hasText: "Get rich" }).waitFor({ timeout: 10_000 });
  await host.getByRole("radiogroup", { name: "In your friends' lives" }).getByRole("radio", { name: "Call me “she”" }).click();

  // The friend opens the link on a phone, as a guest, and picks a dream in the waiting room.
  const friend = await open(playwright.devices["iPhone 13"]);
  await friend.goto(link.replace("http://localhost", BASE));
  await friend.getByLabel("Your character's name").fill("Luka");
  await friend.getByRole("button", { name: "Join the room" }).click();
  await friend.getByRole("radiogroup", { name: "Dream" }).getByRole("radio", { name: /Become mayor/ }).click();
  await friend.getByRole("radiogroup", { name: "In your friends' lives" }).getByRole("radio", { name: "Call me “he”" }).click();
  await host.locator(".room-members li", { hasText: "Become mayor" }).waitFor({ timeout: 10_000 });
  // T16: the host picks the waiting time; the friend sees it but cannot change it.
  await host.getByRole("radiogroup", { name: "Waiting time" }).getByRole("radio", { name: /Relaxed/ }).click();
  await friend.locator('[role=radiogroup][aria-label="Waiting time"] [aria-checked=true]', { hasText: "Relaxed" }).waitFor({ timeout: 5_000 });
  if (await friend.getByRole("radiogroup", { name: "Waiting time" }).getByRole("radio", { name: /Quick/ }).isEnabled()) throw new Error("the friend can change the waiting time");
  await host.getByRole("radiogroup", { name: "Waiting time" }).getByRole("radio", { name: /Normal/ }).click();
  await friend.locator('[role=radiogroup][aria-label="Waiting time"] [aria-checked=true]', { hasText: "Normal" }).waitFor({ timeout: 5_000 });
  await host.getByRole("button", { name: "Start the life" }).click();
  await host.getByRole("heading", { name: "These three will be there the whole way." }).waitFor({ timeout: 10_000 });
  await friend.getByRole("heading", { name: "These three will be there the whole way." }).waitFor({ timeout: 10_000 });
  if (!(await visible(host.getByRole("region", { name: "Your town" }).getByText("Luka").first()))) throw new Error("the host does not see Luka in the town");
  // T26: they are in each other's lives.
  const roleLine = await host.getByRole("region", { name: "Your town" }).getByText(/^In your life: Luka is your/).innerText();
  await friend.getByRole("region", { name: "Your town" }).getByText(/^In your life: Mila is your/).waitFor();
  if (!(await visible(host.locator(".lf-person", { hasText: "Luka" }).first()))) throw new Error("Luka is not among the people in Mila's life");

  // Shared turns: the host plays ahead and has to wait for Luka.
  let hostWaited = false;
  for (let i = 0; i < 40 && !hostWaited; i++) hostWaited = (await step(host, "Luka")) === "waiting";
  if (!hostWaited) throw new Error("the host never had to wait");
  if (process.env.SHOTS) await host.screenshot({ path: `${process.env.SHOTS}/friends-waiting.png`, fullPage: true });
  const meanwhile = await host.getByRole("region", { name: "Your town" }).innerText();
  if (!/Mila \(18\) chose/.test(meanwhile)) throw new Error(`no Meanwhile: ${meanwhile}`);

  // Luka plays his first chapter, then goes quiet: the town plays for him after the AFK time.
  let lukaWaits = false;
  for (let i = 0; i < 40 && !lukaWaits; i++) {
    const s = await step(friend, "Mila");
    lukaWaits = s === "waiting";
    if (!lukaWaits) await friend.waitForTimeout(80);
  }
  for (let i = 0; i < 40 && (await step(host, "Luka")) !== "waiting"; i++) await host.waitForTimeout(80);
  await host.getByRole("region", { name: "Your town" }).getByText(/Luka is away\. The town plays their year\./).waitFor({ timeout: 20_000 });
  if (process.env.SHOTS) await friend.screenshot({ path: `${process.env.SHOTS}/friends-phone.png`, fullPage: true });

  // Both play to the end (the host keeps going; Luka plays again).
  const done = { host: false, friend: false };
  const deadline = Date.now() + 150_000;
  while (Date.now() < deadline && !(done.host && done.friend)) {
    for (const [who, page, other] of [["host", host, "Luka"], ["friend", friend, "Mila"]]) if (!done[who]) done[who] = (await step(page, other)) === "recap";
    await host.waitForTimeout(60);
  }
  if (!done.host || !done.friend) throw new Error(`no recap for ${done.host ? "" : "the host "}${done.friend ? "" : "the friend"}`);
  const t1 = await host.locator(".lf-title-big").innerText();
  const t2 = await friend.locator(".lf-title-big").innerText();
  await noScroll(friend);

  // Back to the room: it is waiting again (play again with the same people).
  // T17: the recap offers to play again with the same group (back to the same waiting room).
  await host.getByRole("button", { name: "Play again with this group" }).click();
  await host.getByRole("button", { name: "Start the life" }).waitFor({ timeout: 10_000 });
  // T18: Luka copies his life, then both play again; /api/stats counts exactly that, without who.
  await friend.getByRole("button", { name: "Copy my life" }).click();
  await friend.getByRole("button", { name: "Play again with this group" }).click();
  await friend.getByText(/Waiting for Mila to start/).waitFor({ timeout: 10_000 });
  await host.getByRole("button", { name: "Start the life" }).click();
  await host.getByRole("heading", { name: "These three will be there the whole way." }).waitFor({ timeout: 10_000 });
  let stats;
  for (let i = 0; i < 20; i++) {
    stats = await (await fetch(`${BASE}/api/stats`, { headers: { authorization: "Bearer e2e-stats" } })).json();
    if (stats.copyMyLife?.clicks === 1 && stats.lives?.finished === 2) break;
    await host.waitForTimeout(100);
  }
  const want = { lives: { started: 4, finished: 2, finishedPct: 50, solo: 0, inRooms: 4 }, rooms: { created: 1, games: 2, averagePlayers: 2, playAgain: 1, playAgainPct: 100 }, copyMyLife: { clicks: 1, perFinishedLifePct: 50 }, createRoomPct: 100, findLife: 0 };
  if (JSON.stringify(stats) !== JSON.stringify(want)) throw new Error(`/api/stats: ${JSON.stringify(stats)}`);
  if ((await fetch(`${BASE}/api/stats`)).status !== 401) throw new Error("/api/stats answers without the token");
  if (errors.length) throw new Error(`console errors:\n${errors.join("\n")}`);
  console.log(
    `✓ friends in a room: two browsers lived their lives in shared chapters (Mila “${t1}”, Luka “${t2}”), Waiting + Meanwhile, the town played the AFK year, back in the room afterwards and played again (T17), /api/stats matches (T18); T26: ${roleLine.replace(/^In your life: /, "")}, ${asked.offered} question(s) asked to the other player, ${asked.answered} answered by them`,
  );
  await browser.close();
} catch (err) {
  console.error(`✗ ${err instanceof Error ? err.message : err}`);
  exitCode = 1;
} finally {
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {
    server.kill();
  }
}
process.exit(exitCode);

async function noScroll(page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (over > 1) throw new Error(`horizontal scroll of ${over}px`);
}
