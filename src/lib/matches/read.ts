import "server-only";
import { and, eq, inArray, isNull, max, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { dailyEight, matches, matchFetches, matchPreviews, players, predictions, tournaments } from "@/db/schema";
import { moreOf, reasonOf } from "@/lib/preview/line";
import { numbersOf, type Board, type BoardRow } from "./board";

export const MATCHES_TAG = "matches";

/** Yesterday, today and tomorrow in every timezone. The browser picks out the fan's day. */
export async function loadBoard(): Promise<Board> {
  "use cache";
  cacheTag(MATCHES_TAG);
  cacheLife("minutes");

  const a = alias(players, "a");
  const b = alias(players, "b");
  const [rows, [scores]] = await Promise.all([
    db()
      .select({ m: matches, t: tournaments, a, b, p: predictions, take: matchPreviews.take, source: matchPreviews.source, stats: matchPreviews.stats, eight: sql<boolean>`exists (select 1 from ${dailyEight} where ${dailyEight.matchId} = ${matches.id})` })
      .from(matches)
      .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
      .innerJoin(a, eq(a.id, matches.playerA))
      .innerJoin(b, eq(b.id, matches.playerB))
      .leftJoin(predictions, eq(predictions.matchId, matches.id))
      .leftJoin(matchPreviews, eq(matchPreviews.matchId, matches.id))
      .where(
        and(
          ne(matches.status, "cancelled"),
          or(
            sql`${matches.startsAt} between now() - interval '49 hours' and now() + interval '49 hours'`,
            and(isNull(matches.startsAt), eq(matches.status, "scheduled")),
          ),
        ),
      ),
    db()
      .select({ at: max(matchFetches.at) })
      .from(matchFetches)
      .where(and(eq(matchFetches.ok, true), inArray(matchFetches.kind, ["results", "schedule", "match"]))),
  ]);
  return {
    updatedAt: scores?.at?.toISOString() ?? null,
    rows: rows.map(
      ({ m, t, a, b, p, take, source, stats, eight }): BoardRow => ({
        id: m.id,
        tour: t.tour,
        event: { id: t.id, name: t.name, country: t.country ?? undefined, level: t.level, surface: t.surface },
        round: m.round,
        startsAt: m.startsAt?.toISOString() ?? null,
        status: m.status,
        winner: m.winner,
        sets: m.sets,
        a: { id: a.id, name: a.name, short: a.short, country: a.country ?? undefined, seed: m.seedA ?? undefined },
        b: { id: b.id, name: b.name, short: b.short, country: b.country ?? undefined, seed: m.seedB ?? undefined },
        chanceA: p?.chanceA ?? null,
        why: reasonOf(take?.line.text, p?.why),
        ai: source === "ai",
        more: take && source === "ai" ? moreOf(take) : undefined,
        eight,
        preview: take !== null,
        numbers: stats ? numbersOf(stats) : undefined,
      }),
    ),
  };
}
