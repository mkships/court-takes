/**
 * Has three Claude models write the same previews, so their writing can be read side by side.
 *
 *   npm run previews:compare
 *
 * Needs ANTHROPIC_API_KEY in .env.local. Writes previews-compared.html, which git ignores.
 */
import { readFileSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { favourite, otherSide, type MatchStats } from "../src/lib/preview/facts.ts";
import { CHEAPEST, FALLBACK, MODEL, writePreview, type Model, type Preview } from "../src/lib/preview/generate.ts";

const MODELS: { id: Model; name: string }[] = [
  { id: MODEL, name: "Opus 5.6" },
  { id: FALLBACK, name: "Sonnet 5.6" },
  { id: CHEAPEST, name: "Haiku 5.5" },
];
/** For the whole run, in US dollars. */
const LIMIT = 1;

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("Add ANTHROPIC_API_KEY=... to .env.local first.");
  process.exit(1);
}

const read = (name: string) => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url), "utf8"));
const all: { stats: MatchStats }[] = read("practice-previews");
const eight = (read("practice-day").eight as string[]).map((id) => all.find((p) => p.stats.matchId === id)!.stats);

const client = new Anthropic();
let spentUsd = 0;
const results: { stats: MatchStats; previews: Preview[] }[] = [];
for (const stats of eight) {
  const previews = await Promise.all(MODELS.map(({ id }) => writePreview(client, stats, { spentUsd, limitUsd: LIMIT }, id)));
  for (const p of previews) spentUsd += p.costUsd;
  results.push({ stats, previews });
  console.log(`${stats.a.short} v ${stats.b.short}: ${previews.map((p, i) => `${MODELS[i].name} ${p.source === "ai" ? "passed" : "failed"}`).join(", ")}`);
}

const summary = MODELS.map(({ name }, i) => {
  const own = results.map((r) => r.previews[i]);
  const passed = own.filter((p) => p.source === "ai");
  return { name, passed: passed.length, firstTime: passed.filter((p) => !p.rejected.length).length, cost: own.reduce((sum, p) => sum + p.costUsd, 0) / own.length };
});
console.table(summary.map((s) => ({ model: s.name, "passed the check": `${s.passed} of ${eight.length}`, "first time": s.firstTime, "cost a match": `$${s.cost.toFixed(4)}` })));

const safe = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const lines = (sentences: { text: string }[]) => sentences.map((s) => `<p>${safe(s.text)}</p>`).join("") || "<p>Nothing.</p>";

function cell(p: Preview, stats: MatchStats, name: string) {
  const fav = favourite(stats);
  const why = p.rejected.map((r) => `<li>${safe(r)}</li>`).join("");
  const rejected = why && `<details><summary>${p.source === "ai" ? "Rejected once, then passed" : "Failed the check"}</summary><ul>${why}</ul></details>`;
  const text =
    p.source === "ai"
      ? `<p class="line">${safe(p.take.line.text)}</p><h4>${safe(stats[fav].short)}</h4>${lines(p.take.favourite)}<h4>${safe(stats[otherSide(fav)].short)}</h4>${lines(p.take.underdog)}`
      : "<p>Fans would see the plain sentences instead.</p>";
  return `<div><h3>${name}</h3>${text}${rejected}</div>`;
}

const rows = summary.map((s) => `<tr><td>${s.name}<td>${s.passed} of ${eight.length}<td>${s.firstTime}<td>$${s.cost.toFixed(4)}</tr>`).join("");
const sections = results
  .map(({ stats, previews }) => `<section><h2>${safe(stats.a.short)} v ${safe(stats.b.short)}</h2><div class="row">${previews.map((p, i) => cell(p, stats, MODELS[i].name)).join("")}</div></section>`)
  .join("");
writeFileSync(
  "previews-compared.html",
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Match previews compared</title>
<style>
body { max-width: 1200px; margin: 32px auto; padding: 0 20px; font: 16px/1.5 system-ui; color: #122443 }
table { border-collapse: collapse }
td, th { padding: 6px 24px 6px 0; text-align: left; border-bottom: 1px solid #d8deea }
section { margin-top: 40px; border-top: 3px solid #3568c7 }
.row { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 32px }
h4 { margin: 16px 0 0 } p { margin: 4px 0 } .line { font-size: 18px; font-weight: 600 }
details { margin-top: 12px; color: #5b6880; font-size: 14px }
</style>
<h1>Match previews compared</h1>
<p>The Daily Eight from the practice day. Every model got the same facts and instructions.</p>
<table><tr><th>Model<th>Passed the check<th>First time<th>Cost a match</tr>${rows}</table>
${sections}</html>`,
);
console.log(`Spent $${spentUsd.toFixed(2)}. Open previews-compared.html to read them side by side.`);
