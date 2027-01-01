import "server-only";
import { and, asc, between, eq, gte, isNull, lt, max, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { dailyEight, matches, matchPreviews, players, predictions, ratings, tournaments } from "@/db/schema";
import { MATCHES_TAG } from "@/lib/matches/read";
import { reasonOf } from "@/lib/preview/line";
import { rankNow } from "@/lib/rankings/store";
import type { BestOf, BoardMatch, MatchPlayer } from "@/lib/types";
import { addDays, outcomeOf, type DayMatch, type EightDay } from "./day";

type PlayerRow = typeof players.$inferSelect;
const player = (p: PlayerRow, seed: number | null): MatchPlayer => ({
  id: p.id,
  name: p.name,
  short: p.short,
  country: p.country ?? undefined,
  seed: seed ?? undefined,
});

/** The preview's one-line reason. `reasonOf` chooses between it and the prediction's own. */
const line = sql<string | null>`${matchPreviews.take}->'line'->>'text'`;

const preview = sql<boolean>`${matchPreviews.matchId} is not null`;

interface MatchRow {
  m: typeof matches.$inferSelect;
  t: typeof tournaments.$inferSelect;
  a: PlayerRow;
  b: PlayerRow;
  chanceA: number;
  line: string | null;
  reason: string;
  preview: boolean;
  rankA: number | null;
  rankB: number | null;
}

const toMatch = ({ m, t, a, b, chanceA, line, reason, preview, rankA, rankB }: MatchRow) => ({
  id: m.id,
  event: t.name,
  surface: t.surface,
  tour: t.tour,
  round: m.round,
  bestOf: m.bestOf as BestOf,
  a: player(a, m.seedA),
  b: player(b, m.seedB),
  chanceA,
  why: reasonOf(line, reason) ?? reason,
  preview,
  startsAt: m.startsAt?.toISOString(),
  outcome: outcomeOf(m),
  inPlay: m.status === "in_progress",
  // A ranking is from the player's last tournament. Two players on the same one means that one is out of date.
  ...(rankA !== rankB && { rankA: rankA ?? undefined, rankB: rankB ?? undefined }),
  real: true,
});

/** The Daily Takes for every day in a range, both ends included. Days without any are left out. */
export async function loadDays(from: string, to: string): Promise<EightDay[]> {
  "use cache";
  cacheTag(MATCHES_TAG);
  cacheLife("minutes");
  if (!process.env.DATABASE_URL) return [];

  const a = alias(players, "a");
  const b = alias(players, "b");
  const ra = alias(ratings, "ra");
  const rb = alias(ratings, "rb");
  const rows = await db()
    .select({ day: dailyEight.day, position: dailyEight.position, m: matches, t: tournaments, a, b, chanceA: predictions.chanceA, line, reason: predictions.why, preview, rankA: rankNow(tournaments.tour, matches.playerA, ra.rank), rankB: rankNow(tournaments.tour, matches.playerB, rb.rank) })
    .from(dailyEight)
    .innerJoin(matches, eq(matches.id, dailyEight.matchId))
    .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
    .innerJoin(a, eq(a.id, matches.playerA))
    .innerJoin(b, eq(b.id, matches.playerB))
    .innerJoin(predictions, eq(predictions.matchId, matches.id))
    .leftJoin(ra, eq(ra.playerId, matches.playerA))
    .leftJoin(rb, eq(rb.playerId, matches.playerB))
    .leftJoin(matchPreviews, eq(matchPreviews.matchId, matches.id))
    .where(and(between(dailyEight.day, from, to), ne(matches.status, "cancelled")))
    .orderBy(asc(dailyEight.day), asc(dailyEight.position));

  const days = new Map<string, EightDay>();
  for (const { day, position, ...row } of rows) {
    const { m, t } = row;
    let d = days.get(day);
    // The first row is the match of the day, whose court gives the day its colour.
    if (!d) days.set(day, (d = { day, event: { name: t.name, city: t.city ?? "", surface: t.surface, round: m.round }, matches: [], updatedAt: null }));
    d.matches.push({ ...toMatch(row), position });
    const at = m.updatedAt.toISOString();
    if (m.status !== "scheduled" && (!d.updatedAt || at > d.updatedAt)) d.updatedAt = at;
  }
  return [...days.values()].map((d) => ({ ...d, event: { ...d.event, name: eventName(d.matches) } }));
}

export const loadDay = async (day: string): Promise<EightDay | null> => (await loadDays(day, day))[0] ?? null;

/** A day's other matches with a prediction: those that start on it, in UTC, and are in nobody's eight. */
export async function loadOthers(day: string): Promise<BoardMatch[]> {
  "use cache";
  cacheTag(MATCHES_TAG);
  cacheLife("minutes");
  const a = alias(players, "a");
  const b = alias(players, "b");
  const ra = alias(ratings, "ra");
  const rb = alias(ratings, "rb");
  const start = (on: string) => new Date(`${on}T00:00:00Z`);
  const rows = await db()
    .select({ m: matches, t: tournaments, a, b, chanceA: predictions.chanceA, line, reason: predictions.why, preview, rankA: rankNow(tournaments.tour, matches.playerA, ra.rank), rankB: rankNow(tournaments.tour, matches.playerB, rb.rank) })
    .from(matches)
    .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
    .innerJoin(a, eq(a.id, matches.playerA))
    .innerJoin(b, eq(b.id, matches.playerB))
    .innerJoin(predictions, eq(predictions.matchId, matches.id))
    .leftJoin(ra, eq(ra.playerId, matches.playerA))
    .leftJoin(rb, eq(rb.playerId, matches.playerB))
    .leftJoin(matchPreviews, eq(matchPreviews.matchId, matches.id))
    .leftJoin(dailyEight, eq(dailyEight.matchId, matches.id))
    .where(and(gte(matches.startsAt, start(day)), lt(matches.startsAt, start(addDays(day, 1))), ne(matches.status, "cancelled"), isNull(dailyEight.matchId)))
    .orderBy(asc(matches.startsAt), asc(matches.id));
  return rows.map(toMatch);
}

/** The newest day with a result, for the plain /recap address. */
export async function latestDay(): Promise<string | null> {
  "use cache";
  cacheTag(MATCHES_TAG);
  cacheLife("minutes");
  if (!process.env.DATABASE_URL) return null;
  const [row] = await db()
    .select({ day: max(dailyEight.day) })
    .from(dailyEight)
    .innerJoin(matches, eq(matches.id, dailyEight.matchId))
    .where(eq(matches.status, "finished"));
  return row?.day ?? null;
}

function eventName(list: DayMatch[]) {
  const names = [...new Set(list.map((m) => m.event))];
  if (names.length > 2) return `${names.length} tournaments`;
  return names.join(" and ");
}
