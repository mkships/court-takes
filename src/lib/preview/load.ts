import "server-only";
import { eq, gte, sum } from "drizzle-orm";
import { cache } from "react";
import practicePreviews from "@/data/practice-previews.json";
import { db } from "@/db";
import { matches, matchPreviews, predictions } from "@/db/schema";
import { outcomeOf } from "@/lib/recap/day";
import { PRACTICE_DAY } from "@/lib/today";
import type { BoardMatch } from "@/lib/types";
import type { Take } from "./check.ts";
import type { MatchStats } from "./facts.ts";
import { reasonOf } from "./line.ts";
import { saysOf } from "./says.ts";
import { SAMPLES } from "./samples.ts";

export interface LoadedPreview {
  /** The match as the pick buttons need it. */
  match: BoardMatch;
  stats: MatchStats;
  take: Take;
  source: "ai" | "plain";
  /** Share of fans who picked player a. Missing until enough fans have picked. */
  fansA?: number;
  sample?: boolean;
  /** The practice day it belongs to. Its results stay hidden until the fan asks for them. */
  practiceDay?: string;
  calledOff?: boolean;
}

const boardMatch = (stats: MatchStats, take: Take, predicted: string | null = null): BoardMatch => {
  const { matchId, tour, round, bestOf, startsAt, a, b, chance, surface, meetings } = stats;
  return {
    id: matchId, tour, round, bestOf, startsAt, a, b, chanceA: chance[surface], why: reasonOf(take.line.text, predicted)!, says: saysOf({ stats, take }, predicted), rankA: a.rank, rankB: b.rank,
    winsA: meetings.filter((x) => x.winner === "a").length, winsB: meetings.filter((x) => x.winner === "b").length,
  };
};

/** Sample matches open everywhere except on the public site. */
export const loadPreview = cache(async (id: string): Promise<LoadedPreview | null> => {
  if (id.startsWith("sample-")) {
    const found = process.env.VERCEL_ENV !== "production" && SAMPLES.find((s) => s.stats.matchId === id);
    return found ? { ...found, match: boardMatch(found.stats, found.take), source: "ai", sample: true } : null;
  }
  const practice = (practicePreviews as unknown as { stats: MatchStats; take: Take }[]).find((p) => p.stats.matchId === id);
  const played = practice && PRACTICE_DAY.matches.find((m) => m.id === id);
  if (practice && played) return { ...practice, match: played, source: "plain", practiceDay: PRACTICE_DAY.id };

  if (!process.env.DATABASE_URL) return null;
  const [row] = await db().select({ p: matchPreviews, m: matches, why: predictions.why }).from(matchPreviews).innerJoin(matches, eq(matches.id, matchPreviews.matchId)).leftJoin(predictions, eq(predictions.matchId, matches.id)).where(eq(matchPreviews.matchId, id));
  if (!row) return null;
  // The start can move after the preview is written, and the result comes later still.
  const stats = { ...row.p.stats, startsAt: row.m.startsAt?.toISOString() };
  const { m, p } = row;
  const match = { ...boardMatch(stats, p.take, row.why), real: true, outcome: outcomeOf(m), inPlay: m.status === "in_progress" };
  return { match, stats, take: p.take, source: p.source, calledOff: m.status === "cancelled" };
});

/** What previews have cost since the first of the month, UTC. */
export async function spentThisMonth(now = new Date()): Promise<number> {
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [row] = await db().select({ total: sum(matchPreviews.costUsd) }).from(matchPreviews).where(gte(matchPreviews.createdAt, from));
  return Number(row?.total ?? 0);
}
