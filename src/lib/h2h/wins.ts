import "server-only";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { matches, pastResults, tournaments } from "@/db/schema";
import { resultsTo } from "@/lib/results/update";
import type { BoardMatch } from "@/lib/types";

/**
 * Adds how often each player had beaten the other before the match. Walkovers don't count. A tour's matches stay
 * without it until every season is in, because the numbers would be wrong.
 */
export async function withWins<M extends Pick<BoardMatch, "id" | "tour" | "winsA" | "winsB">>(list: M[]): Promise<M[]> {
  if (!list.length) return list;
  const [atp, wta] = await Promise.all([resultsTo("ATP"), resultsTo("WTA")]);
  // The match's own result arrives here too. It is in the same event, whose first day can differ a little between
  // sources, and it can be a day earlier where it was played than in UTC.
  const before = or(sql`${pastResults.startsOn} < ${tournaments.startsOn} - 3`, sql`${pastResults.playedOn} < (${matches.startsAt} at time zone 'utc')::date - 1`);
  const pair = or(and(eq(pastResults.winner, matches.playerA), eq(pastResults.loser, matches.playerB)), and(eq(pastResults.winner, matches.playerB), eq(pastResults.loser, matches.playerA)));
  const rows = await db()
    .select({
      id: matches.id,
      winsA: sql<number>`count(*) filter (where ${pastResults.winner} = ${matches.playerA})::int`,
      winsB: sql<number>`count(*) filter (where ${pastResults.winner} = ${matches.playerB})::int`,
    })
    .from(matches)
    .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
    .leftJoin(pastResults, and(pair, eq(pastResults.walkover, false), before))
    .where(inArray(matches.id, list.map((m) => m.id)))
    .groupBy(matches.id);
  const wins = new Map(rows.map(({ id, ...won }) => [id, won]));
  return list.map((m) => ((m.tour === "ATP" ? atp : wta) ? { ...m, ...wins.get(m.id) } : m));
}
