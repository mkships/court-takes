/**
 * Writes src/data/practice-titles.json: the title chances before the practice day's round, from
 * what was known then. The page shows them while no real draw is stored.
 *
 *   npm run practice:titles -- <archive folder>
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { PlayerRatings } from "../src/lib/elo.ts";
import { roundsIn } from "../src/lib/titles/chances.ts";
import { rateDraw } from "../src/lib/titles/model.ts";
import { drawView, type TitleEvent } from "../src/lib/titles/view.ts";
import type { MatchPlayer, Tour } from "../src/lib/types.ts";
import { readArchive } from "./archive.ts";
import { rebuildDraw } from "./draws.ts";
import { replay } from "./history.ts";

const folder = process.argv[2];
if (!folder) throw new Error("Usage: npm run practice:titles -- <archive folder>");

const day = JSON.parse(readFileSync("src/data/practice-day.json", "utf8"));
const players = new Map<string, MatchPlayer>(day.matches.flatMap((m: { a: MatchPlayer; b: MatchPlayer }) => [m.a, m.b].map((p) => [p.id, p])));

const draws = (["ATP", "WTA"] as Tour[]).map((tour) => {
  const all = readArchive(folder, tour);
  const event = all.filter((m) => m.tournament === day.event.name && m.season === day.season);
  const draw = rebuildDraw(event, "R32");
  if (!draw) throw new Error(`The ${tour} draw is not complete`);
  const ratings = new Map<string, PlayerRatings>();
  replay(all.filter((m) => !event.includes(m) || m.round === "R128" || m.round === "R64" || m.round === "R32"), {
    before(m, winner, loser) {
      if (!event.includes(m) || m.round !== "R32") return;
      ratings.set(m.winner.id, structuredClone(winner)).set(m.loser.id, structuredClone(loser));
    },
  });
  const { chances, exits } = rateDraw({ tour, surface: day.event.surface, slam: true }, draw.slots, [], ratings);
  return drawView({ tour, rounds: roundsIn(draw.slots), first: 3, chances, exits, players });
});
const short = (n: number) => Number(n.toPrecision(4));
const event: TitleEvent = {
  key: "practice", name: `${day.event.name} ${day.season}`, surface: day.event.surface, practice: true,
  draws: draws.map((d) => ({ ...d, rows: d.rows.map((r) => ({ ...r, title: short(r.title) })) })),
};
writeFileSync("src/data/practice-titles.json", `${JSON.stringify(event, null, 1)}\n`);
for (const d of draws) for (const r of d.rows.slice(0, 6)) console.log(d.tour, r.player.short, r.title.toFixed(3), r.why);
