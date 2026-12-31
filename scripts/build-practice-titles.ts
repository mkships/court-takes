/**
 * Writes the practice draw, from what was known at the time: src/data/practice-titles.json has the title
 * chances before the first match and before the practice day's round, and src/data/practice-round.json the
 * matches of the round between them. The pages use them while there is no real draw.
 *
 *   npm run practice:titles -- <archive folder>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { asPercent, winChance, type PlayerRatings } from "../src/lib/elo.ts";
import { parseSets } from "../src/lib/matches/parse.ts";
import { roundsIn, type DrawMatch } from "../src/lib/titles/chances.ts";
import { rateDraw } from "../src/lib/titles/model.ts";
import { drawView, titleKey, type TitleDraw, type TitleEvent } from "../src/lib/titles/view.ts";
import type { PracticeRow } from "../src/lib/titles/practice.ts";
import type { PlayerRow } from "../src/lib/ratings.ts";
import type { MatchPlayer, Tour } from "../src/lib/types.ts";
import { readArchive } from "./files.ts";
import { rebuildDraw } from "./draws.ts";
import { replay } from "./history.ts";

const folder = process.argv[2];
if (!folder) throw new Error("Usage: npm run practice:titles -- <archive folder>");

const day = JSON.parse(readFileSync("src/data/practice-day.json", "utf8"));
const named = new Map<string, MatchPlayer>(day.matches.flatMap((m: { a: MatchPlayer; b: MatchPlayer }) => [m.a, m.b].map((p) => [p.id, p])));
const people = new Map((JSON.parse(readFileSync("src/data/players.json", "utf8")) as PlayerRow[]).map((p) => [p.id, p]));
const surface = day.event.surface;

const [before, after]: TitleDraw[][] = [[], []];
const rows: PracticeRow[] = [];
for (const tour of ["ATP", "WTA"] as Tour[]) {
  const all = readArchive(folder, tour);
  const event = all.filter((m) => m.tournament === day.event.name && m.season === day.season);
  const draw = rebuildDraw(event);
  if (!draw) throw new Error(`The ${tour} draw is not complete`);
  const rounds = roundsIn(draw.slots);
  const players = new Map<string, MatchPlayer>();
  /** Each player's ratings as a round began. */
  const at: Record<string, Map<string, PlayerRatings>> = { R128: new Map(), R64: new Map(), R32: new Map() };
  replay(all.filter((m) => !event.includes(m) || m.round in at), {
    before(m, winner, loser) {
      if (!event.includes(m)) return;
      for (const [p, r] of [[m.winner, winner], [m.loser, loser]] as const) {
        at[m.round].set(p.id, structuredClone(r));
        const row = people.get(p.id)!;
        players.set(p.id, named.get(p.id) ?? { id: p.id, name: row.name, short: row.short, country: row.country ?? undefined, seed: p.seed });
      }
      if (m.round !== "R64") return;
      // Lower number first, so the order gives nothing away.
      const number = (id: string) => Number(id.split("-")[1]);
      const flip = number(m.winner.id) > number(m.loser.id);
      const chance = winChance(winner, loser, { tour, surface, bestOf: tour === "ATP" ? 5 : 3 });
      rows.push({
        id: `practice-${tour.toLowerCase()}-${m.winner.id}-${m.loser.id}`, tour, a: m.winner.id, b: m.loser.id, chanceA: asPercent(chance), winner: "a",
        status: m.walkover ? "walkover" : /RET/i.test(m.score) ? "retired" : /DEF/i.test(m.score) ? "defaulted" : "finished", sets: m.walkover ? [] : parseSets(m.score),
      });
      const last = rows.at(-1)!;
      if (flip) Object.assign(last, { a: last.b, b: last.a, chanceA: 100 - last.chanceA, winner: "b", sets: last.sets.map((s) => ({ ...s, a: s.b, b: s.a })) });
    },
  });
  const played = (r: number): DrawMatch[] => draw.matches.filter((m) => m.round < r);
  const rate = (r: number, ratings: Map<string, PlayerRatings>) => rateDraw({ tour, surface, slam: true }, draw.slots, played(r), ratings);
  const first = rate(0, at.R128);
  const start = Object.fromEntries(first.chances.map((c) => [c.player, c.title]));
  before.push(drawView({ tour, rounds, ...first, players }));
  // Someone who is out has no rating for this round, and needs none.
  after.push(drawView({ tour, rounds, ...rate(2, new Map([...at.R128, ...at.R32])), players, start }));
  for (const row of rows) for (const side of ["a", "b"] as const) if (typeof row[side] === "string" && players.has(row[side])) row[side] = players.get(row[side])!;
}
const short = (n: number) => Number(n.toPrecision(4));
const stage = (key: string, tab: string, draws: TitleDraw[]): TitleEvent => ({
  key, tab, name: `${day.event.name} ${day.season}`, surface, practice: true,
  draws: draws.map((d) => ({ ...d, rows: d.rows.map((r) => ({ ...r, title: short(r.title), ...(r.start === undefined ? {} : { start: short(r.start) }) })) })),
});
const lines = (list: unknown[]) => `[\n${list.map((x) => JSON.stringify(x)).join(",\n")}\n]\n`;
const now = titleKey(day.event.name, surface);
writeFileSync("src/data/practice-titles.json", lines([stage(now, day.event.round, after), stage(`${now}-round-1`, "Round 1", before)]));
writeFileSync("src/data/practice-round.json", lines(rows));
for (const d of [...before, ...after]) for (const r of d.rows.slice(0, 5)) console.log(d.tour, d.round, r.player.short, r.start?.toFixed(3) ?? "", r.title.toFixed(3), r.why);
