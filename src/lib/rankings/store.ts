import "server-only";
import { and, eq, gte, max, sql, type AnyColumn } from "drizzle-orm";
import { db } from "@/db";
import { matchFetches, rankings } from "@/db/schema";
import { linkPlayers, matchStore, sourceId } from "@/lib/matches/store";
import { DAILY_LIMIT } from "@/lib/matches/sync";
import type { Tour } from "@/lib/types";
import { fetchRanking, type RankingList } from "./fetch";
import { dueList, planRankings } from "./plan";

/** For cached pages that show an official ranking. */
export const RANKINGS_TAG = "rankings";

/** The official ranking now, or the one at the player's last tournament until the first list is in. */
export const rankNow = (tour: AnyColumn, playerId: AnyColumn, atLastTournament: AnyColumn) =>
  sql<number | null>`case when exists (select 1 from ${rankings} where ${rankings.tour} = ${tour}) then (select min(${rankings.position}) from ${rankings} where ${rankings.playerId} = ${playerId}) else ${atLastTournament} end`;

/** Replaces a tour's list. */
export async function saveRanking(tour: Tour, { asOf, rows }: RankingList) {
  const ours = await linkPlayers(tour, rows.map((r) => r.player));
  await db().transaction(async (tx) => {
    const old = await tx.select().from(rankings).where(eq(rankings.tour, tour));
    // The same list again must not wipe out who moved.
    const before = new Map(old.map((r) => [r.sourceId, r.asOf === asOf ? r.before : r.position]));
    await tx.delete(rankings).where(eq(rankings.tour, tour));
    await tx.insert(rankings).values(
      rows.map(({ player, position, points }) => {
        const id = sourceId(tour, player);
        return { sourceId: id, tour, position, points, asOf, name: player.name, country: player.country, playerId: ours.get(id) ?? null, before: before.get(id) ?? null };
      }),
    );
  });
}

/** Asks for each tour's list once a week. */
export async function syncRankings(key: string, now = new Date(), fetcher: typeof fetch = fetch) {
  const report = { requests: 0, saved: [] as Tour[], problems: [] as string[] };
  const [held, tries, { usedLastDay }] = await Promise.all([
    db().select({ tour: rankings.tour, asOf: max(rankings.asOf) }).from(rankings).groupBy(rankings.tour),
    db().select({ at: matchFetches.at }).from(matchFetches).where(and(eq(matchFetches.kind, "ranking"), gte(matchFetches.at, new Date(dueList(now))))),
    matchStore.state(now),
  ]);
  const of = (tour: Tour) => held.find((h) => h.tour === tour)?.asOf ?? null;
  for (const tour of planRankings({ ATP: of("ATP"), WTA: of("WTA") }, tries.map((t) => t.at), now, DAILY_LIMIT - usedLastDay)) {
    let ok = false;
    try {
      const list = await fetchRanking(tour, key, fetcher);
      if (!list) report.problems.push(`The ${tour} ranking could not be read.`);
      else {
        ok = true;
        if (list.asOf >= (of(tour) ?? "")) {
          await saveRanking(tour, list);
          report.saved.push(tour);
        }
      }
    } catch (e) {
      report.problems.push(e instanceof Error ? e.message : String(e));
    }
    report.requests++;
    await matchStore.record({ kind: "ranking", requests: 1, ok, at: now });
  }
  return report;
}
