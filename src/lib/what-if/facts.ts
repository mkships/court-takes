import "server-only";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { pastResults, playerEras } from "@/db/schema";
import { resultsOf } from "@/lib/players/read";
import { RESULTS_TAG, resultsTo } from "@/lib/results/update";
import type { Tour } from "@/lib/types";
import { meetingsFrom, versionFacts, type Facts, type TourServe } from "./why.ts";

const YEAR = 364 * 86_400_000;

/** What the whole tour won on serve, for every season and court where it was recorded. */
async function tourServe(tour: Tour): Promise<TourServe> {
  "use cache";
  cacheTag(RESULTS_TAG);
  cacheLife("days");
  const t = pastResults;
  const rows = await db()
    .select({
      season: t.season,
      surface: t.surface,
      all: sql<number>`grouping(${t.surface})`,
      points: sql<number>`sum(${t.winnerServePoints} + ${t.loserServePoints})::int`,
      won: sql<number>`sum(${t.winnerFirstWon} + ${t.winnerSecondWon} + ${t.loserFirstWon} + ${t.loserSecondWon})::int`,
    })
    .from(t)
    .where(and(eq(t.tour, tour), gt(t.winnerServePoints, 0), gt(t.loserServePoints, 0)))
    .groupBy(sql`grouping sets ((${t.season}, ${t.surface}), (${t.season}))`);
  const seasons: TourServe = {};
  for (const { season, surface, all, points, won } of rows) {
    const key = all ? "all" : surface;
    if (key) (seasons[season] ??= {})[key] = { points, won };
  }
  return seasons;
}

/** What two players really did in every version of them, and against each other. Null until every past season is loaded. */
export async function factsFor(tour: Tour, a: string, b: string): Promise<Facts | null> {
  "use cache";
  cacheTag(RESULTS_TAG);
  cacheLife("days");
  if (!process.env.DATABASE_URL) return null;
  const newest = await resultsTo(tour);
  if (!newest) return null;
  const ids = [...new Set([a, b])];
  const [serve, eras, ...results] = await Promise.all([tourServe(tour), db().select().from(playerEras).where(inArray(playerEras.playerId, ids)), ...ids.map(resultsOf)]);
  const yearBefore = new Date(Date.parse(newest) - YEAR).toISOString().slice(0, 10);
  const versions = ids.flatMap((id, i) => {
    // The ratings date a match by its event, so a stretch does too.
    const between = (from: string, to: string) => results[i].filter((r) => r.startsOn >= from && r.startsOn <= to);
    return [
      [`${id}-now`, versionFacts(between(yearBefore, newest), results[i], id, serve)] as const,
      ...eras
        .filter((e) => e.playerId === id)
        .map((e) => {
          const own = e.kind === "season" ? results[i].filter((r) => r.season === e.season) : between(e.startsOn, e.endsOn);
          return [e.id, versionFacts(own, results[i].filter((r) => r.startsOn <= e.endsOn), id, serve)] as const;
        }),
    ];
  });
  return { versions: Object.fromEntries(versions), meetings: meetingsFrom(results[0], a, b) };
}
