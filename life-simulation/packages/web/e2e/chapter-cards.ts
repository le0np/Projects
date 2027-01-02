/**
 * T30 F4: prints (as JSON) a life state for every chapter event, as the real engine renders it, with
 * long names and every choice a player of that career could see, plus every "X asks you" card. Used by
 * `card-fit.mjs`:  npx tsx packages/web/e2e/chapter-cards.ts
 */
import { CAST_ROLES, type LifeEvent } from "@lifesim/core";
import { loadChapters } from "@lifesim/content";
import { ChapterLife } from "@lifesim/engine";

const content = loadChapters();
const LONG = ["Konstantin", "Valentina", "Maximilian"];
const out: { id: string; life: unknown }[] = [];
for (const e of content.events) {
  const careers = [...new Set(e.choices.flatMap((c) => (c.career ? [c.career] : [])))];
  for (const career of careers.length > 0 ? careers : [content.careers[0]!.id]) {
    // Real players (long names) in every role, so "X decides too" chips are as long as they get.
    const cast = Object.fromEntries(CAST_ROLES.map((r, i) => [r, { player: `p${i}`, name: LONG[i]!, color: "#999", pronouns: i % 2 ? "she" : "he" }]));
    const life = new ChapterLife(content, { name: "Alexandra", dream: content.dreams[0]!.id, flaw: content.flaws[0]!.id, career, cast }, `fit-${e.id}`);
    // Every choice is shown (conditions off): the most a card can ever hold.
    const all: LifeEvent = { ...e, choices: e.choices.map(({ when: _w, ...c }) => c) };
    const target = e.kind === "revenge" ? "rival" : e.kind === "damage" ? "crush" : undefined;
    (life as unknown as { startEvent(e: LifeEvent, o: object): void }).startEvent(all, { target });
    const view = life.view();
    if (view.step.kind !== "event") throw new Error(`${e.id}: not an event`);
    out.push({ id: `${e.id}/${career}`, life: { lifeId: "x", view } });
    // The ask card each choice decided by a real player sends ("Alexandra asks you: …").
    for (const c of e.choices.filter((x) => x.cast && (!x.career || x.career === career))) {
      const ask = { key: `k:${c.id}`, from: "Alexandra", role: c.cast === "target" || c.cast === "about" ? "rival" : c.cast, title: view.step.title, label: c.label, text: "" };
      const r = (life as unknown as { render(t: string, ctx: object, html: boolean): string }).render.bind(life);
      ask.text = c.ask ? r(c.ask, { target }, false) : `Alexandra wants to: “${r(c.label, { target }, false)}”`;
      const waiting = { lifeId: "x", view: { ...view, step: { kind: "intro", cast: [] } }, group: { code: "FIT", members: [], asks: [ask], roles: [], waitingFor: ["Konstantin"], meanwhile: [] } };
      out.push({ id: `${e.id}/ask:${c.id}`, life: waiting });
    }
  }
}
process.stdout.write(JSON.stringify(out));
