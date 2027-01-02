/**
 * Writes src/data/practice-draw.json: the whole draw of the practice tournament for both tours, with the ratings from
 * before its first match, and who won each match. My Draw uses it while there is no real draw.
 *
 *   npm run practice:draw -- <archive folder>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { blendedGap, newRatings, type PlayerRatings } from "../src/lib/elo.ts";
import { firstOf, matchesIn } from "../src/lib/draw/bracket.ts";
import type { DrawPlayer, FanDraw, FanDrawEvent } from "../src/lib/draw/types.ts";
import type { ArchiveMatch } from "../src/lib/results/archive.ts";
import type { PlayerRow } from "../src/lib/ratings.ts";
import type { Tour } from "../src/lib/types.ts";
import { rebuildDraw } from "./draws.ts";
import { readArchive } from "./files.ts";
import { replay } from "./history.ts";

const folder = process.argv[2];
if (!folder) throw new Error("Usage: npm run practice:draw -- <archive folder>");

/** One finished draw, in an order that gives nothing away: the best seed of each part stands on its outer side, as in a real draw. */
export function pastDraw(all: ArchiveMatch[], event: ArchiveMatch[], tour: Tour, name: (id: string) => { name: string; short: string; country?: string }): FanDraw | null {
  const rebuilt = rebuildDraw(event);
  const surface = event[0]?.surface;
  if (!rebuilt || !surface) return null;
  const before = new Map<string, PlayerRatings>();
  const seeds = new Map<string, number | undefined>();
  replay(all.slice(0, all.lastIndexOf(event.at(-1)!) + 1).filter((m) => m.date <= event[0].date), {
    before(m, winner, loser) {
      if (!event.includes(m)) return;
      for (const [p, r] of [[m.winner, winner], [m.loser, loser]] as const) {
        if (!before.has(p.id)) before.set(p.id, structuredClone(r));
        seeds.set(p.id, p.seed ?? undefined);
      }
    },
  });
  const zero = newRatings();
  zero.overall.elo = zero.hard.elo = zero.clay.elo = zero.grass.elo = 0;
  type Place = { id: string } | "bye";
  const rank = (p: Place) => (p === "bye" ? 9999 : (seeds.get(p.id) ?? 100 + (Number(p.id.split("-")[1]) % 997)));
  const best = (half: Place[]) => Math.min(...half.map(rank));
  const order = (part: Place[], top: boolean): Place[] => {
    if (part.length === 1) return part;
    const halves = [part.slice(0, part.length / 2), part.slice(part.length / 2)].sort((x, y) => best(x) - best(y));
    if (!top) halves.reverse();
    return [...order(halves[0], top), ...order(halves[1], top)];
  };
  const raw: Place[] = rebuilt.slots.map((s) => (typeof s === "object" ? { id: s.player } : "bye"));
  // The two halves mirror each other: seed 1 opens the draw and seed 2 closes it.
  const halves = [raw.slice(0, raw.length / 2), raw.slice(raw.length / 2)].sort((x, y) => best(x) - best(y));
  const placed = [...order(halves[0], true), ...order(halves[1], false)];
  const at = new Map(placed.flatMap((p, i) => (p === "bye" ? [] : [[p.id, i] as const])));
  const results: (number | null)[] = Array(placed.length - 1).fill(null);
  for (const m of rebuilt.matches) {
    const place = at.get(m.winner!)!;
    results[firstOf(placed.length, m.round) + (place >> (m.round + 1))] = place;
  }
  // A bye is through without a match.
  for (let i = 0; i < matchesIn(placed.length, 0); i++) if (placed[2 * i] === "bye" || placed[2 * i + 1] === "bye") results[i] = placed[2 * i] === "bye" ? 2 * i + 1 : 2 * i;
  return {
    tour, surface, slam: event[0].level === "G", results,
    places: placed.map((p) => (p === "bye" ? p : ({ id: p.id, ...name(p.id), seed: seeds.get(p.id), rating: Math.round(blendedGap(before.get(p.id)!, zero, surface)) } satisfies DrawPlayer))),
  };
}

if (import.meta.main) {
  const day = JSON.parse(readFileSync("src/data/practice-day.json", "utf8"));
  const people = new Map((JSON.parse(readFileSync("src/data/players.json", "utf8")) as PlayerRow[]).map((p) => [p.id, p]));
  const draws = (["ATP", "WTA"] as Tour[]).map((tour) => {
    const all = readArchive(folder, tour);
    const draw = pastDraw(all, all.filter((m) => m.tournament === day.event.name && m.season === day.season), tour, (id) => {
      const p = people.get(id)!;
      return { name: p.name, short: p.short, country: p.country ?? undefined };
    });
    if (!draw || draw.results.includes(null)) throw new Error(`The ${tour} draw is not complete`);
    return draw;
  });
  const event: FanDrawEvent = { key: "practice", name: `${day.event.name} ${day.season}`, surface: day.event.surface, practice: true, draws };
  writeFileSync("src/data/practice-draw.json", `${JSON.stringify(event).replace(/\{"id"/g, '\n{"id"')}\n`);
  for (const d of draws) console.log(d.tour, d.places.filter((p) => typeof p === "object" && p.seed && p.seed < 9).map((p) => `${(p as DrawPlayer).seed} at ${d.places.indexOf(p)}`).join(", "));
}
