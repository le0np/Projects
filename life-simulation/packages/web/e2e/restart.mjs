/**
 * A life in chapters survives a server restart: play as guest, start a life, play a few steps, stop
 * the server (SIGTERM) and start it again on the same database. The open page reconnects by itself
 * and shows the same card; a reload shows it too; the life goes on to the recap.
 *
 *   npm run web:build && node packages/web/e2e/restart.mjs      (part of `npm run e2e`)
 */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
const PORT = 3399;
const BASE = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(join(tmpdir(), "lifesim-restart-"));
try {
  await fetch(`${BASE}/api/health`);
  console.error(`✗ port ${PORT} is already in use — stop the old server first`);
  process.exit(1);
} catch {
  // nothing listening: good
}

let server;
const startServer = async () => {
  server = spawn("npx", ["tsx", "packages/server/src/main.ts"], {
    detached: true,
    cwd: root,
    env: { ...process.env, LEGACY_TOWN: "", PORT: String(PORT), HOST: "127.0.0.1", PGLITE_DIR: join(dataDir, "pglite"), DATABASE_URL: "" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  let out = "";
  server.stdout.on("data", (d) => (out += d));
  for (let i = 0; i < 150; i++) {
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) return () => out;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("server did not start");
};
const stopServer = async () => {
  const done = new Promise((r) => server.once("exit", r));
  process.kill(-server.pid, "SIGTERM");
  await done;
};

/** Plays one step of the life; returns false once the recap is there. */
async function step(page) {
  await page.waitForTimeout(120);
  if (await page.getByRole("button", { name: "Copy my life" }).isVisible().catch(() => false)) return false;
  if (await page.getByText("What is this part of your life about?").isVisible().catch(() => false)) {
    await page.locator(".lf-pick").first().click();
    return true;
  }
  const choices = page.locator(".lf-choice");
  if ((await choices.count()) > 0 && (await choices.first().isEnabled())) {
    await choices.first().click();
    return true;
  }
  if (await page.locator(".lf-roll").isVisible().catch(() => false)) {
    await page.getByRole("button", { name: "Skip" }).click();
    return true;
  }
  const next = page.locator(".lf-card .lf-btn").filter({ hasText: /^(Go to age \d+|Continue|See your life|Begin)$/ });
  if (await next.isVisible().catch(() => false)) await next.click();
  return true;
}
const cardText = async (page) => (await page.locator(".lf-card").last().innerText()).trim();

let exitCode = 0;
try {
  await startServer();
  const browser = await playwright.chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE);
  await page.getByLabel("Your character's name").fill("Maja");
  await page.getByRole("button", { name: "Play as guest" }).last().click();
  await page.getByRole("heading", { name: "Live a whole life, from 18 to 33" }).waitFor({ timeout: 15_000 });
  await page.getByRole("group", { name: "Your dream" }).getByRole("button", { name: "Become mayor" }).click();
  await page.getByRole("group", { name: "Your flaw" }).getByRole("button", { name: "Hot-headed" }).click();
  await page.getByRole("group", { name: "Your job" }).getByRole("button", { name: "Teacher" }).click();
  await page.getByRole("button", { name: "Start your life" }).click();
  await page.getByRole("button", { name: "Begin" }).click();
  for (let i = 0; i < 12; i++) await step(page);
  await page.waitForTimeout(1500); // the server saves at most once a second
  const before = await cardText(page);
  const age = await page.locator(".lf-board").first().innerText().catch(() => "");

  await stopServer();
  const logOf = await startServer();
  await page.waitForTimeout(500);
  if (!/restored 1 lives/.test(logOf())) throw new Error(`the server did not restore the life:\n${logOf()}`);

  // The open page reconnects by itself and shows the same card.
  await page.waitForFunction((t) => [...document.querySelectorAll(".lf-card")].some((c) => c.innerText.trim() === t), before, { timeout: 15_000 });
  // A reload brings it back too.
  await page.reload();
  await page.waitForFunction((t) => [...document.querySelectorAll(".lf-card")].some((c) => c.innerText.trim() === t), before, { timeout: 15_000 });
  if (age && (await page.locator(".lf-board").first().innerText()) !== age) throw new Error("the board changed after the restart");

  let steps = 0;
  while ((await step(page)) && steps < 120) steps++;
  if (!(await page.getByRole("button", { name: "Copy my life" }).isVisible())) throw new Error("no recap after the restart");
  await page.getByRole("button", { name: "Live another life" }).click();
  await page.getByRole("heading", { name: "Previous lives" }).waitFor({ timeout: 10_000 });
  if (errors.length) throw new Error(`console errors:\n${errors.join("\n")}`);
  console.log("✓ restart: the life in play came back after the server restarted (same card, after reconnect and after reload) and was played to the recap");
  await browser.close();
} catch (err) {
  console.error(`✗ ${err instanceof Error ? err.message : err}`);
  exitCode = 1;
} finally {
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
  rmSync(dataDir, { recursive: true, force: true });
}
process.exit(exitCode);
