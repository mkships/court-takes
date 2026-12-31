import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { RANKINGS_TAG } from "@/lib/rankings/store";
import { RESULTS_TAG, resultsTo } from "@/lib/results/update";
import type { Surface } from "@/lib/types";
import { playerLines, type Line } from "./lines";
import { careerRatings, findPerson, resultsOf, standingsOf, tourAverages, type Averages, type NamedResult, type Now, type Opponent, type Person, type SeasonRating } from "./read";
import { ageOn, lastYear, rates, rivals, slamYears, SURFACES, tally, titles, type Rates, type Rival, type Result, type SlamYear, type Tally } from "./results";

export interface Career {
  player: Person;
  /** Null for a player with no match in the last year. Someone who has hardly played has no places. */
  now: Now | null;
  /** Played enough in the last 52 weeks for them to say something. */
  active: boolean;
  /** The tour's newest result, YYYY-MM-DD. */
  newest: string;
  /** Left out for a player who has stopped. */
  age: number | null;
  career: Tally;
  titles: number;
  slamTitles: number;
  surfaces: { surface: Surface; year: Tally; career: Tally; titles: number }[];
  /** The last 52 weeks for a player who is active, otherwise the whole career. */
  rates: Record<"overall" | Surface, Rates>;
  averages: Averages | null;
  latest: NamedResult[];
  slams: SlamYear[];
  seasons: SeasonRating[];
  rivals: (Rival & Opponent)[];
  lines: Line[];
}

/** Everything a player's page shows, or null for someone without a page. */
export async function loadCareer(id: string): Promise<Career | null> {
  "use cache";
  cacheTag(RESULTS_TAG, RANKINGS_TAG);
  cacheLife("hours");
  if (!process.env.DATABASE_URL) return null;
  const player = await findPerson(id);
  if (!player) return null;
  const [results, now, newest, { seasons }] = await Promise.all([resultsOf(id), standingsOf(id, player.tour), resultsTo(player.tour), careerRatings(id)]);
  if (!newest) return null;

  const year = lastYear(results, newest);
  const active = now?.standings.overall.place != null;
  const span = active ? year : results;
  const averages = active ? await tourAverages(player.tour) : null;
  const on = (list: Result[], surface: Surface) => list.filter((r) => r.surface === surface);
  const overall = rates(span, id);
  const won = titles(results, id);
  const names = Object.assign({}, ...results.map((r) => r.opponents)) as Record<string, Opponent>;
  return {
    player,
    now,
    active,
    newest,
    age: now && player.bornOn ? ageOn(player.bornOn, new Date().toISOString().slice(0, 10)) : null,
    career: tally(results, id),
    titles: won.length,
    slamTitles: won.filter((r) => r.level === "slam").length,
    surfaces: SURFACES.map((surface) => ({
      surface, year: tally(on(year, surface), id), career: tally(on(results, surface), id), titles: won.filter((r) => r.surface === surface).length,
    })),
    rates: { overall, hard: rates(on(span, "hard"), id), clay: rates(on(span, "clay"), id), grass: rates(on(span, "grass"), id) },
    averages,
    latest: results.slice(0, 30),
    slams: slamYears(results, id),
    seasons,
    rivals: rivals(results, id).map((r) => ({ ...r, ...names[r.id]! })),
    lines: playerLines({
      id, short: player.short, tour: player.tour, rank: active ? now!.rank : null, standings: active ? now!.standings : null, results: span, rates: overall,
      average: averages?.overall ?? null, span: active ? "over the last 52 weeks" : "across a career",
    }),
  };
}
