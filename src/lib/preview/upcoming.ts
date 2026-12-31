import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { and, asc, eq, gt, inArray, isNotNull, lt, max, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { dailyEight, matches, matchPreviews, pastResults, players, predictions, ratings, tournaments } from "@/db/schema";
import type { PlayerRatings } from "@/lib/elo";
import { rankNow } from "@/lib/rankings/store";
import { resultsTo } from "@/lib/results/update";
import type { BestOf } from "@/lib/types";
import { checkTake } from "./check.ts";
import { buildFacts } from "./facts.ts";
import { MONTHLY_LIMIT_USD, writePreview } from "./generate.ts";
import { spentThisMonth } from "./load.ts";
import { buildStats, type PastMatch, type UpcomingMatch } from "./stats.ts";

/** Written the day before, once most of the results that count towards form are in. */
const AHEAD = 30 * 3_600_000;
const AT_ONCE = 3;
const DAY = 86_400_000;

export interface PreviewReport {
  ai: number;
  plain: number;
  /** Previews that only needed the new rankings, because their text still holds. */
  reranked: number;
  costUsd: number;
  /** Why the check turned an attempt down, by match. */
  rejected: Record<string, string[]>;
  problems: string[];
}

type RatingRow = typeof ratings.$inferSelect;
const toRatings = (r: RatingRow): PlayerRatings => ({
  overall: { elo: r.overall, matches: r.overallMatches },
  hard: { elo: r.hard, matches: r.hardMatches },
  clay: { elo: r.clay, matches: r.clayMatches },
  grass: { elo: r.grass, matches: r.grassMatches },
});

/**
 * Writes the preview of every match that starts soon and has a prediction. Without an API key, or
 * once the month's money is spent, the text is plain. Plain text that cost nothing is tried again
 * on later runs, until the match starts. When a new ranking list comes in before the match, the
 * preview gets the new rankings, and is written again if its text no longer passes the check.
 */
export async function writeUpcoming({ now = new Date(), until = Infinity, client }: { now?: Date; until?: number; client?: Pick<Anthropic, "messages"> }): Promise<PreviewReport> {
  const report: PreviewReport = { ai: 0, plain: 0, reranked: 0, costUsd: 0, rejected: {}, problems: [] };
  const spent = await spentThisMonth(now);
  const limitUsd = MONTHLY_LIMIT_USD;
  const canUseAi = !!client && spent < limitUsd;

  const a = alias(players, "a"), b = alias(players, "b"), ra = alias(ratings, "ra"), rb = alias(ratings, "rb");
  const rows = await db()
    .select({ m: matches, t: tournaments, a, b, ra, rb, rankA: rankNow(tournaments.tour, matches.playerA, ra.rank), rankB: rankNow(tournaments.tour, matches.playerB, rb.rank), chanceA: predictions.chanceA, old: matchPreviews })
    .from(matches)
    .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
    .innerJoin(predictions, eq(predictions.matchId, matches.id))
    .innerJoin(a, eq(a.id, matches.playerA))
    .innerJoin(b, eq(b.id, matches.playerB))
    .innerJoin(ra, eq(ra.playerId, matches.playerA))
    .innerJoin(rb, eq(rb.playerId, matches.playerB))
    .leftJoin(dailyEight, eq(dailyEight.matchId, matches.id))
    .leftJoin(matchPreviews, eq(matchPreviews.matchId, matches.id))
    .where(and(
      eq(matches.status, "scheduled"),
      gt(matches.startsAt, now),
      lt(matches.startsAt, new Date(now.getTime() + AHEAD)),
    ))
    // The Daily Eight get the money first.
    .orderBy(sql`${dailyEight.position} is null`, asc(matches.startsAt));
  // A match that moved to another day can be in two days' eights.
  const queue = rows
    .filter((r, i) => rows.findIndex((x) => x.m.id === r.m.id) === i)
    .map((r) => ({ ...r, ...usable(r.rankA, r.rankB) }))
    .filter(({ old, rankA, rankB }) => !old || (canUseAi && old.source === "plain" && old.costUsd === 0) || old.stats.a.rank !== rankA || old.stats.b.rank !== rankB);

  const statsTo = queue.length ? { ATP: await newestResult("ATP"), WTA: await newestResult("WTA") } : null;

  async function write({ m, t, a, b, ra, rb, rankA, rankB, chanceA, old }: (typeof queue)[number]) {
    if (old && !(canUseAi && old.source === "plain" && old.costUsd === 0)) {
      const stats = { ...old.stats, a: { ...old.stats.a, rank: rankA }, b: { ...old.stats.b, rank: rankB } };
      if (checkTake(old.take, stats, buildFacts(stats)).length === 0) {
        await db().update(matchPreviews).set({ stats }).where(eq(matchPreviews.matchId, m.id));
        report.reranked++;
        return;
      }
    }
    const to = statsTo![t.tour];
    if (!to) return;
    const player = (p: typeof a, seed: number | null, rank?: number) => ({
      id: p.id, name: p.name, short: p.short, country: p.country ?? undefined, seed: seed ?? undefined, rank,
    });
    const match: UpcomingMatch = {
      matchId: m.id, tour: t.tour, event: t.name, round: m.round, surface: t.surface, bestOf: m.bestOf as BestOf, startsAt: m.startsAt!.toISOString(),
      a: player(a, m.seedA, rankA), b: player(b, m.seedB, rankB),
    };
    const stats = buildStats(match, { a: toRatings(ra), b: toRatings(rb) }, await loadHistory([a.id, b.id], now), to);
    // The prediction was locked earlier, and it is the one that counts.
    stats.chance[t.surface] = chanceA;

    const preview = await writePreview(canUseAi ? client! : null, stats, { spentUsd: spent + report.costUsd, limitUsd });
    report.costUsd += preview.costUsd;
    report[preview.source]++;
    if (preview.rejected.length) report.rejected[m.id] = preview.rejected;
    const row = { stats, take: preview.take, source: preview.source, model: preview.model, costUsd: (old?.costUsd ?? 0) + preview.costUsd, createdAt: new Date() };
    await db().insert(matchPreviews).values({ matchId: m.id, ...row }).onConflictDoUpdate({ target: matchPreviews.matchId, set: row });
  }

  let next = 0;
  let stopped = false;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (!stopped && next < queue.length && Date.now() < until) {
      const row = queue[next++];
      try {
        await write(row);
      } catch (e) {
        report.problems.push(`${row.m.id}: ${e instanceof Error ? e.message : e}`);
        // A wrong key or request fails the same way for every match.
        if (e instanceof Anthropic.APIError) stopped = true;
      }
    }
  }));
  return report;
}

/** Before the first official list, a ranking is from the player's last tournament. Two players on the same one means that one is out of date. */
const usable = (a: number | null, b: number | null) => (a === b ? { rankA: undefined, rankB: undefined } : { rankA: a ?? undefined, rankB: b ?? undefined });

/** The newest day we hold a result for, from either table. */
async function newestResult(tour: "ATP" | "WTA") {
  const [stored, [own]] = await Promise.all([
    resultsTo(tour),
    db().select({ at: max(matches.startsAt) }).from(matches).innerJoin(tournaments, eq(tournaments.id, matches.tournamentId)).where(and(eq(tournaments.tour, tour), isNotNull(matches.winner))),
  ]);
  return stored && [stored, own?.at?.toISOString().slice(0, 10) ?? ""].sort().at(-1)!;
}

const gamesOf = (score: string) => (score.match(/\d+-\d+/g) ?? []).join(" ");

/** Every match either player has finished, oldest first. The schedule's own results fill in the last few days. */
export async function loadHistory(ids: string[], now: Date): Promise<PastMatch[]> {
  const [stored, own] = await Promise.all([
    db().select().from(pastResults).where(or(inArray(pastResults.winner, ids), inArray(pastResults.loser, ids))).orderBy(asc(pastResults.playedOn), asc(pastResults.position)),
    db()
      .select({ m: matches, t: tournaments })
      .from(matches)
      .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
      .where(and(isNotNull(matches.winner), lt(matches.startsAt, now), or(inArray(matches.playerA, ids), inArray(matches.playerB, ids))))
      .orderBy(asc(matches.startsAt)),
  ]);
  const history: (PastMatch & { day: string })[] = stored.map((r) => ({
    date: r.startsOn, day: r.playedOn, event: r.event, surface: r.surface, winner: r.winner, loser: r.loser, score: r.score, walkover: r.walkover,
    served: r.winnerServePoints && r.loserServePoints ? {
      winner: { played: r.winnerServePoints, won: (r.winnerFirstWon ?? 0) + (r.winnerSecondWon ?? 0) },
      loser: { played: r.loserServePoints, won: (r.loserFirstWon ?? 0) + (r.loserSecondWon ?? 0) },
    } : undefined,
  }));
  const unmatched = [...history];
  for (const { m, t } of own) {
    const [winner, loser] = m.winner === "a" ? [m.playerA, m.playerB] : [m.playerB, m.playerA];
    const day = m.startsAt!.toISOString().slice(0, 10);
    const score = m.sets.map((s) => (m.winner === "a" ? `${s.a}-${s.b}` : `${s.b}-${s.a}`)).join(" ");
    // The same match can be in both tables, a day apart, or two weeks where the source only dates the event.
    const same = unmatched.findIndex((x) => {
      const apart = Math.abs(Date.parse(x.day) - Date.parse(day)) / DAY;
      return x.winner === winner && x.loser === loser && (apart <= 1 || (apart <= 16 && gamesOf(x.score) === score));
    });
    if (same >= 0) {
      unmatched.splice(same, 1);
      continue;
    }
    history.push({
      date: t.startsOn, day, event: t.name, surface: t.surface, winner, loser, walkover: m.status === "walkover",
      score: m.status === "retired" || m.status === "defaulted" ? `${score} RET` : score,
    });
  }
  // Sorting keeps the stored order within a day.
  return history.sort((x, y) => x.day.localeCompare(y.day));
}
