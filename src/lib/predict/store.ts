import "server-only";
import { and, eq, gt, gte, isNull, lt, max, ne, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { dailyEight, matches, players, predictions, ratings, tournaments } from "@/db/schema";
import { asPercent, winChance, type PlayerRatings } from "@/lib/elo";
import { rankNow } from "@/lib/rankings/store";
import type { BestOf, Tour } from "@/lib/types";
import { additions } from "./days";
import { whyOf } from "./why";

const DAY = 86_400_000;
/** How far ahead predictions are made. Tomorrow's eight can open the day before, in any timezone. */
const AHEAD = 2 * DAY;

const utcDay = (t: number) => new Date(t).toISOString().slice(0, 10);

const asRatings = (r: typeof ratings.$inferSelect): PlayerRatings => ({
  overall: { elo: r.overall, matches: r.overallMatches },
  hard: { elo: r.hard, matches: r.hardMatches },
  clay: { elo: r.clay, matches: r.clayMatches },
  grass: { elo: r.grass, matches: r.grassMatches },
});

export interface PredictReport {
  predicted: number;
  /** Matches added to a day's Daily Takes. */
  chosen: number;
}

/**
 * Makes the model's predictions for matches with a start time, then opens or tops up the Daily
 * Takes for today and tomorrow. Runs after every match fetch, and is safe to run again.
 */
export async function predictAndChoose(now = new Date()): Promise<PredictReport> {
  return db().transaction(async (tx) => {
    // Two runs at once could each give a different match the same place.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('daily-eight'))`);

    const [a, b] = [alias(players, "a"), alias(players, "b")];
    const [ra, rb] = [alias(ratings, "ra"), alias(ratings, "rb")];
    const upcoming = await tx
      .select({ m: matches, t: tournaments, a: a.short, b: b.short, ra, rb, rankA: rankNow(tournaments.tour, matches.playerA, ra.rank), rankB: rankNow(tournaments.tour, matches.playerB, rb.rank) })
      .from(matches)
      .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
      .innerJoin(a, eq(a.id, matches.playerA))
      .innerJoin(b, eq(b.id, matches.playerB))
      // A player without a rating would get a made-up chance, so those matches have no prediction.
      .innerJoin(ra, eq(ra.playerId, matches.playerA))
      .innerJoin(rb, eq(rb.playerId, matches.playerB))
      .leftJoin(predictions, eq(predictions.matchId, matches.id))
      // Without a start time there is no way to show that the prediction came first.
      .where(and(isNull(predictions.matchId), eq(matches.status, "scheduled"), gt(matches.startsAt, now), lt(matches.startsAt, new Date(now.getTime() + AHEAD))))
      .orderBy(matches.startsAt, matches.id);

    const used = new Map<string, number>();
    const rows = upcoming.map(({ m, t, a, b, ra, rb, rankA, rankB }) => {
      const [one, two] = [asRatings(ra), asRatings(rb)];
      const chanceA = asPercent(winChance(one, two, { tour: t.tour, surface: t.surface, bestOf: m.bestOf as BestOf }));
      const why = whyOf({ a: { short: a, ratings: one, rank: rankA }, b: { short: b, ratings: two, rank: rankB }, chanceA, surface: t.surface }, used);
      return { matchId: m.id, chanceA, why, lockedAt: now };
    });
    if (rows.length) await tx.insert(predictions).values(rows).onConflictDoNothing();

    const untimed = await tx
      .selectDistinct({ tour: tournaments.tour })
      .from(matches)
      .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
      .where(and(eq(matches.status, "scheduled"), isNull(matches.startsAt)));

    let chosen = 0;
    for (const day of [utcDay(now.getTime()), utcDay(now.getTime() + DAY)]) {
      const from = new Date(`${day}T00:00:00Z`);
      const free = await tx
        .select({ id: matches.id, tour: tournaments.tour, chanceA: predictions.chanceA, startsAt: matches.startsAt, rankA: rankNow(tournaments.tour, matches.playerA, ra.rank), rankB: rankNow(tournaments.tour, matches.playerB, rb.rank) })
        .from(matches)
        .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
        .innerJoin(predictions, eq(predictions.matchId, matches.id))
        .innerJoin(ra, eq(ra.playerId, matches.playerA))
        .innerJoin(rb, eq(rb.playerId, matches.playerB))
        .where(
          and(
            eq(matches.status, "scheduled"),
            gt(matches.startsAt, now),
            gte(matches.startsAt, from),
            lt(matches.startsAt, new Date(from.getTime() + DAY)),
            // A match put off to the next day keeps its place in the first one.
            notExists(tx.select({ one: sql`1` }).from(dailyEight).where(eq(dailyEight.matchId, matches.id))),
          ),
        );
      const held = await tx
        .select({ tour: tournaments.tour })
        .from(dailyEight)
        .innerJoin(matches, eq(matches.id, dailyEight.matchId))
        .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
        // One that was called off gives up its place, and another match takes the next number.
        .where(and(eq(dailyEight.day, day), ne(matches.status, "cancelled")));
      const [last] = await tx.select({ position: max(dailyEight.position) }).from(dailyEight).where(eq(dailyEight.day, day));
      const count = (tour: Tour) => held.filter((h) => h.tour === tour).length;
      const waits = (tour: Tour) => untimed.some((u) => u.tour === tour);
      const added = additions({
        now,
        candidates: free.map(({ rankA, rankB, startsAt, ...m }) => ({ match: { ...m, startsAt: startsAt! }, ranks: [rankA ?? undefined, rankB ?? undefined] })),
        held: { ATP: count("ATP"), WTA: count("WTA") },
        waiting: { ATP: waits("ATP"), WTA: waits("WTA") },
      });
      const next = (last.position ?? 0) + 1;
      if (added.length) await tx.insert(dailyEight).values(added.map((m, i) => ({ day, position: next + i, matchId: m.id })));
      chosen += added.length;
    }
    return { predicted: rows.length, chosen };
  });
}
