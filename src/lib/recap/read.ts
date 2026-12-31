import "server-only";
import { and, asc, between, eq, max, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { dailyEight, matches, players, predictions, tournaments } from "@/db/schema";
import type { BestOf, MatchPlayer } from "@/lib/types";
import { outcomeOf, type DayMatch, type EightDay } from "./day";

/** The hourly score fetch clears this tag. */
export const MATCHES_TAG = "matches";

type PlayerRow = typeof players.$inferSelect;
const player = (p: PlayerRow, seed: number | null): MatchPlayer => ({
  id: p.id,
  name: p.name,
  short: p.short,
  country: p.country ?? undefined,
  seed: seed ?? undefined,
});

/** The Daily Eight for every day in a range, both ends included. Days without one are left out. */
export async function loadDays(from: string, to: string): Promise<EightDay[]> {
  "use cache";
  cacheTag(MATCHES_TAG);
  cacheLife("minutes");
  if (!process.env.DATABASE_URL) return [];

  const a = alias(players, "a");
  const b = alias(players, "b");
  const rows = await db()
    .select({ day: dailyEight.day, position: dailyEight.position, m: matches, t: tournaments, a, b, p: predictions })
    .from(dailyEight)
    .innerJoin(matches, eq(matches.id, dailyEight.matchId))
    .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
    .innerJoin(a, eq(a.id, matches.playerA))
    .innerJoin(b, eq(b.id, matches.playerB))
    .innerJoin(predictions, eq(predictions.matchId, matches.id))
    .where(and(between(dailyEight.day, from, to), ne(matches.status, "cancelled")))
    .orderBy(asc(dailyEight.day), asc(dailyEight.position));

  const days = new Map<string, EightDay>();
  for (const { day, position, m, t, a, b, p } of rows) {
    let d = days.get(day);
    // The first row is the match of the day, whose court gives the day its colour.
    if (!d) days.set(day, (d = { day, event: { name: t.name, city: t.city ?? "", surface: t.surface, round: m.round }, matches: [], updatedAt: null }));
    const match: DayMatch = {
      id: m.id,
      position,
      event: t.name,
      tour: t.tour,
      round: m.round,
      bestOf: m.bestOf as BestOf,
      a: player(a, m.seedA),
      b: player(b, m.seedB),
      chanceA: p.chanceA,
      why: p.why,
      startsAt: m.startsAt?.toISOString(),
      outcome: outcomeOf(m),
      inPlay: m.status === "in_progress",
    };
    d.matches.push(match);
    const at = m.updatedAt.toISOString();
    if (m.status !== "scheduled" && (!d.updatedAt || at > d.updatedAt)) d.updatedAt = at;
  }
  return [...days.values()].map((d) => ({ ...d, event: { ...d.event, name: eventName(d.matches) } }));
}

export const loadDay = async (day: string): Promise<EightDay | null> => (await loadDays(day, day))[0] ?? null;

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
