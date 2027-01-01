import "server-only";
import { and, asc, desc, eq, gte, inArray, isNotNull, not, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { dailyEight, matches, picks, players, predictions } from "@/db/schema";
import { stillOpen } from "@/lib/account/merge";
import { currentFan } from "@/lib/account/session";
import type { BoardMatch, Side } from "@/lib/types";
import { outcomeOf } from "./outcome";
import type { Reason, ReasonCounts } from "./reasons";
import { streaks } from "./streak";

/** The visitor's saved picks on these matches, to show when a page opens. */
export async function myPicks(matchIds: string[]): Promise<Record<string, Side>> {
  const fan = await currentFan();
  if (!fan || !matchIds.length) return {};
  const rows = await db()
    .select({ matchId: picks.matchId, side: picks.side })
    .from(picks)
    .where(and(eq(picks.userId, fan.id), inArray(picks.matchId, matchIds)));
  return Object.fromEntries(rows.map((row) => [row.matchId, row.side]));
}

/** The visitor's reasons for their picks on these matches. Picks without one are left out. */
export async function myReasons(matchIds: string[]): Promise<Record<string, Reason>> {
  const fan = await currentFan();
  if (!fan || !matchIds.length) return {};
  const rows = await db()
    .select({ matchId: picks.matchId, reason: picks.reason })
    .from(picks)
    .where(and(eq(picks.userId, fan.id), inArray(picks.matchId, matchIds)));
  return Object.fromEntries(rows.flatMap(({ matchId, reason }) => (reason ? [[matchId, reason]] : [])));
}

/** The visitor's Daily Takes picks, oldest day first. */
export async function myDays(): Promise<{ day: string; matchId: string; side: Side; reason: Reason | null }[]> {
  const fan = await currentFan();
  if (!fan) return [];
  return db()
    .select({ day: picks.day, matchId: picks.matchId, side: picks.side, reason: picks.reason })
    .from(picks)
    .innerJoin(dailyEight, and(eq(dailyEight.matchId, picks.matchId), eq(dailyEight.day, picks.day)))
    .where(eq(picks.userId, fan.id))
    .orderBy(asc(picks.day), asc(dailyEight.position));
}

/** How many fans picked each side. A match that still takes picks is left out, so nobody can copy. */
export async function fanTakes(matchIds: string[]): Promise<Record<string, { a: number; b: number }>> {
  if (!matchIds.length) return {};
  const rows = await db()
    .select({ matchId: picks.matchId, a: sql<number>`(count(*) filter (where ${picks.side} = 'a'))::int`, b: sql<number>`(count(*) filter (where ${picks.side} = 'b'))::int` })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .where(and(inArray(picks.matchId, matchIds), not(stillOpen()!)))
    .groupBy(picks.matchId);
  return Object.fromEntries(rows.map(({ matchId, a, b }) => [matchId, { a, b }]));
}

/** How often fans gave each reason, for each side. Like `fanTakes`, it waits until picks are locked. */
export async function fanReasons(matchIds: string[]): Promise<Record<string, Record<Side, ReasonCounts>>> {
  if (!matchIds.length) return {};
  const rows = await db()
    .select({ matchId: picks.matchId, side: picks.side, reason: picks.reason, fans: sql<number>`count(*)::int` })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .where(and(inArray(picks.matchId, matchIds), isNotNull(picks.reason), not(stillOpen()!)))
    .groupBy(picks.matchId, picks.side, picks.reason);
  const counts: Record<string, Record<Side, ReasonCounts>> = {};
  for (const { matchId, side, reason, fans } of rows) (counts[matchId] ??= { a: {}, b: {} })[side][reason!] = fans;
  return counts;
}

export interface Take {
  match: BoardMatch;
  side: Side;
  reason?: Reason;
  day: string;
  inEight: boolean;
}

/** A fan's picks from `since` on, newest day first. */
export async function takesSince(userId: string, since: string): Promise<Take[]> {
  const a = alias(players, "player_a");
  const b = alias(players, "player_b");
  const rows = await db()
    .select({ pick: picks, match: matches, prediction: predictions, a, b, tour: a.tour, position: dailyEight.position })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .innerJoin(predictions, eq(predictions.matchId, picks.matchId))
    .innerJoin(a, eq(a.id, matches.playerA))
    .innerJoin(b, eq(b.id, matches.playerB))
    .leftJoin(dailyEight, and(eq(dailyEight.matchId, picks.matchId), eq(dailyEight.day, picks.day)))
    .where(and(eq(picks.userId, userId), gte(picks.day, since)))
    .orderBy(desc(picks.day), sql`${dailyEight.position} asc nulls last`, asc(matches.startsAt));
  const player = (p: typeof players.$inferSelect, seed: number | null) => ({
    id: p.id,
    name: p.name,
    short: p.short,
    country: p.country ?? undefined,
    seed: seed ?? undefined,
  });
  return rows.map((row) => ({
    side: row.pick.side,
    reason: row.pick.reason ?? undefined,
    day: row.pick.day,
    inEight: row.position !== null,
    match: {
      id: row.match.id,
      tour: row.tour,
      round: row.match.round,
      bestOf: row.match.bestOf as 3 | 5,
      a: player(row.a, row.match.seedA),
      b: player(row.b, row.match.seedB),
      chanceA: row.prediction.chanceA,
      why: row.prediction.why,
      startsAt: row.match.startsAt?.toISOString(),
      outcome: outcomeOf(row.match),
    },
  }));
}

export interface DayMark {
  day: string;
  /** `open` can still be picked. Days without matches have no mark. */
  state: "picked" | "missed" | "open";
}

/** The current and best streak, with a mark for each day that had matches. */
export async function streakOf(userId: string) {
  const days = await db()
    .select({ day: dailyEight.day, open: sql<boolean>`bool_or(${stillOpen()})` })
    .from(dailyEight)
    .innerJoin(matches, eq(matches.id, dailyEight.matchId))
    .groupBy(dailyEight.day)
    .orderBy(asc(dailyEight.day));
  const picked = new Set((await db().selectDistinct({ day: picks.day }).from(picks).where(eq(picks.userId, userId))).map((row) => row.day));
  const open = new Set(days.filter((row) => row.open).map((row) => row.day));
  const marks: DayMark[] = days.map(({ day }) => ({ day, state: picked.has(day) ? "picked" : open.has(day) ? "open" : "missed" }));
  return { ...streaks(days.map((row) => row.day), picked, open), marks };
}
