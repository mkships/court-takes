import "server-only";
import { and, desc, eq, inArray, lt, notInArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { matches, players, predictions, tournaments } from "@/db/schema";
import { MATCHES_TAG } from "@/lib/matches/read";
import { outcomeOf } from "@/lib/recap/day";
import { byDay, statsOf, type Stats, type Take, type TakeDay, type TourChoice } from "./model";

const DAYS_A_PAGE = 7;
const day = sql<string>`(coalesce(${matches.startsAt}, ${predictions.lockedAt}) at time zone 'UTC')::date::text`;
const ended = notInArray(matches.status, ["scheduled", "in_progress"]);

function takes() {
  const a = alias(players, "a");
  const b = alias(players, "b");
  return db()
    .select({
      id: matches.id,
      tour: tournaments.tour,
      day,
      event: tournaments.name,
      round: matches.round,
      a: a.short,
      b: b.short,
      chanceA: predictions.chanceA,
      status: matches.status,
      winner: matches.winner,
      sets: matches.sets,
    })
    .from(predictions)
    .innerJoin(matches, eq(matches.id, predictions.matchId))
    .innerJoin(tournaments, eq(tournaments.id, matches.tournamentId))
    .innerJoin(a, eq(a.id, matches.playerA))
    .innerJoin(b, eq(b.id, matches.playerB))
    .$dynamic();
}

type Row = Awaited<ReturnType<typeof takes>>[number];
const toTake = ({ status, winner, sets, ...rest }: Row): Take => ({ ...rest, outcome: outcomeOf({ status, winner, sets }) ?? null });

export interface Record {
  stats: { [choice in TourChoice]: Stats };
  /** Locked, with no result yet. */
  waiting: number;
}

/** The whole record, boiled down. Every prediction with a result counts, never a selection. */
export async function loadRecord(): Promise<Record> {
  "use cache";
  cacheTag(MATCHES_TAG);
  cacheLife("hours");
  const all = process.env.DATABASE_URL ? await takes() : [];
  const done = all.filter((r) => r.status !== "scheduled" && r.status !== "in_progress").map(toTake);
  return {
    stats: { Both: statsOf(done), ATP: statsOf(done.filter((t) => t.tour === "ATP")), WTA: statsOf(done.filter((t) => t.tour === "WTA")) },
    waiting: all.length - done.length,
  };
}

/** One page of days, newest first, with every prediction on them. */
export async function loadTakeDays(before: string | null): Promise<{ days: TakeDay[]; older: string | null }> {
  "use cache";
  cacheTag(MATCHES_TAG);
  cacheLife("hours");
  if (!process.env.DATABASE_URL) return { days: [], older: null };
  const list = await db()
    .selectDistinct({ day })
    .from(predictions)
    .innerJoin(matches, eq(matches.id, predictions.matchId))
    .where(and(ended, before ? lt(day, before) : undefined))
    .orderBy(desc(day))
    .limit(DAYS_A_PAGE + 1);
  const page = list.slice(0, DAYS_A_PAGE).map((r) => r.day);
  if (page.length === 0) return { days: [], older: null };
  const rows = await takes().where(and(ended, inArray(day, page)));
  return { days: byDay(rows.map(toTake)), older: list.length > DAYS_A_PAGE ? page[page.length - 1] : null };
}
