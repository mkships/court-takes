import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { asPercent, winChance, type PlayerRatings } from "@/lib/elo";
import type { Line, Standings } from "@/lib/players/lines";
import { careerRatings, findPerson, meetingsOf, resultsOf, standingsOf, type NamedResult, type Now, type Person } from "@/lib/players/read";
import { lastYear, played, rates, SURFACES, tally, titles, type Rates, type Tally } from "@/lib/players/results";
import { RANKINGS_TAG } from "@/lib/rankings/store";
import { RESULTS_TAG, resultsTo } from "@/lib/results/update";
import type { BestOf, Side, Surface } from "@/lib/types";
import { meetingLines, splits, type Split } from "./compare";

export interface Corner {
  player: Person;
  now: Now | null;
  career: Tally;
  titles: number;
  slamTitles: number;
  /** Won out of the last ten matches played. */
  lastTen: { won: number; of: number };
  /** The last 52 weeks. */
  rates: Rates;
  hasPeak: boolean;
}

type Chances = Record<Surface, number>;

export interface HeadToHead {
  a: Corner;
  b: Corner;
  /** Newest first, walkovers included. */
  meetings: NamedResult[];
  total: Tally;
  splits: Split[];
  /** The model's per cent for `a`. Null when either has stopped playing. `slam` is best of five, for ATP. */
  chance: { usual: Chances; slam: Chances | null } | null;
  lines: Line[];
}

const rated = (s: Standings): PlayerRatings => {
  const at = (k: keyof Standings) => ({ elo: s[k].rating, matches: s[k].matches });
  return { overall: at("overall"), hard: at("hard"), clay: at("clay"), grass: at("grass") };
};

/** Null when either has no page, or they play on different tours. */
export async function loadHeadToHead(idA: string, idB: string): Promise<HeadToHead | null> {
  "use cache";
  cacheTag(RESULTS_TAG, RANKINGS_TAG);
  cacheLife("hours");
  if (!process.env.DATABASE_URL || idA === idB) return null;
  const [playerA, playerB] = await Promise.all([findPerson(idA), findPerson(idB)]);
  if (!playerA || !playerB || playerA.tour !== playerB.tour) return null;
  const { tour } = playerA;
  const newest = await resultsTo(tour);
  if (!newest) return null;

  const corner = async (player: Person): Promise<Corner> => {
    const [results, now, { hasPeak }] = await Promise.all([resultsOf(player.id), standingsOf(player.id, tour), careerRatings(player.id)]);
    const won = titles(results, player.id);
    const ten = played(results).slice(0, 10);
    return {
      player, now, hasPeak, career: tally(results, player.id), titles: won.length, slamTitles: won.filter((r) => r.level === "slam").length,
      lastTen: { won: tally(ten, player.id).won, of: ten.length }, rates: rates(lastYear(results, newest), player.id),
    };
  };
  const [a, b, meetings] = await Promise.all([corner(playerA), corner(playerB), meetingsOf(idA, idB)]);

  const chances = (bestOf: BestOf): Chances =>
    Object.fromEntries(SURFACES.map((surface) => [surface, asPercent(winChance(rated(a.now!.standings), rated(b.now!.standings), { tour, surface, bestOf }))])) as Chances;
  const chance = a.now && b.now ? { usual: chances(3), slam: tour === "ATP" ? chances(5) : null } : null;
  const two: Record<Side, Person> = { a: playerA, b: playerB };
  return { a, b, meetings, total: tally(meetings, idA), splits: splits(meetings, idA), chance, lines: meetingLines(two, meetings, chance?.usual ?? null) };
}
