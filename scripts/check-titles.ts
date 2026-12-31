/**
 * Compares title chances with what happened, using only the ratings known before each tournament.
 *
 *   npm run titles:check -- <archive folder> [first season]
 */
import { newRatings, winChance, type PlayerRatings } from "../src/lib/elo.ts";
import { bestOfIn, titleChances } from "../src/lib/titles/chances.ts";
import type { Tour } from "../src/lib/types.ts";
import type { ArchiveMatch } from "../src/lib/results/archive.ts";
import { readArchive } from "./files.ts";
import { rebuildDraw } from "./draws.ts";
import { replay } from "./history.ts";

const [folder, since = "2015"] = process.argv.slice(2);
if (!folder) throw new Error("Usage: npm run titles:check -- <archive folder> [first season]");
const BANDS = [0, 0.01, 0.03, 0.06, 0.1, 0.15, 0.2, 0.3, 0.4, 1];

for (const tour of ["ATP", "WTA"] as Tour[]) {
  const all = readArchive(folder, tour);
  const events = new Map<string, ArchiveMatch[]>();
  const key = (m: ArchiveMatch) => `${m.season} ${m.tournamentId}`;
  for (const m of all) if (m.season >= Number(since) && !/^[OD]$/.test(m.level)) events.set(key(m), [...(events.get(key(m)) ?? []), m]);

  const entry = new Map<string, Map<string, PlayerRatings>>();
  replay(all, {
    before: (m, winner, loser) => {
      if (!events.has(key(m))) return;
      const seen = entry.get(key(m)) ?? entry.set(key(m), new Map()).get(key(m))!;
      for (const [p, r] of [[m.winner.id, winner], [m.loser.id, loser]] as const) if (!seen.has(p)) seen.set(p, structuredClone(r));
    },
  });

  for (const group of ["all", "slams"]) {
    const bands = BANDS.slice(1).map(() => ({ n: 0, expected: 0, won: 0 }));
    let [draws, skipped, topWon, topExpected, logLoss, even] = [0, 0, 0, 0, 0, 0];
    for (const [k, list] of events) {
      const { surface, level } = list[0];
      if (group === "slams" && level !== "G") continue;
      const draw = surface && rebuildDraw(list);
      if (!draw) {
        skipped++;
        continue;
      }
      const ratings = entry.get(k)!;
      const bestOf = bestOfIn(tour, level === "G");
      const chances = titleChances(draw.slots, [], (a, b) => winChance(ratings.get(a!) ?? newRatings(), ratings.get(b!) ?? newRatings(), { tour, surface, bestOf }));
      const champion = list.find((m) => m.round === "F")!.winner.id;
      draws++;
      topExpected += chances[0].title;
      if (chances[0].player === champion) topWon++;
      for (const c of chances) {
        const band = bands[BANDS.findIndex((_, i) => c.title < BANDS[i + 1] || i === bands.length - 1)];
        band.n++;
        band.expected += c.title;
        if (c.player === champion) {
          band.won++;
          logLoss -= Math.log(c.title);
          even -= Math.log(1 / chances.length);
        }
      }
    }
    const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
    console.log(`\n${tour} ${group}, since ${since}: ${draws} draws (${skipped} left out). Favourite won ${pct(topWon / draws)}, expected ${pct(topExpected / draws)}. Log loss ${(logLoss / draws).toFixed(3)}, against ${(even / draws).toFixed(3)} with no ratings.`);
    console.table(bands.map((b, i) => ({ chance: `${BANDS[i] * 100}-${BANDS[i + 1] * 100}%`, players: b.n, expected: pct(b.expected / b.n), won: pct(b.won / b.n), titles: b.won })));
  }
}
