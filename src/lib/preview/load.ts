import "server-only";
import { eq, gte, sum } from "drizzle-orm";
import { cache } from "react";
import practicePreviews from "@/data/practice-previews.json";
import { db } from "@/db";
import { matchPreviews } from "@/db/schema";
import { getToday } from "@/lib/today";
import type { BoardMatch } from "@/lib/types";
import type { Take } from "./check.ts";
import type { MatchStats } from "./facts.ts";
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
}

const boardMatch = ({ matchId, tour, round, bestOf, startsAt, a, b, chance, surface, meetings }: MatchStats, take: Take): BoardMatch => ({
  id: matchId, tour, round, bestOf, startsAt, a, b, chanceA: chance[surface], why: take.line.text, rankA: a.rank, rankB: b.rank,
  winsA: meetings.filter((x) => x.winner === "a").length, winsB: meetings.filter((x) => x.winner === "b").length,
});

/** Sample matches open everywhere except on the public site. */
export const loadPreview = cache(async (id: string): Promise<LoadedPreview | null> => {
  if (id.startsWith("sample-")) {
    const found = process.env.VERCEL_ENV !== "production" && SAMPLES.find((s) => s.stats.matchId === id);
    return found ? { ...found, match: boardMatch(found.stats, found.take), source: "ai", sample: true } : null;
  }
  const practice = (practicePreviews as unknown as { stats: MatchStats; take: Take }[]).find((p) => p.stats.matchId === id);
  const today = practice && (await getToday());
  const match = today?.practice && today.matches.find((m) => m.id === id);
  if (practice && match) return { ...practice, match, source: "plain", practiceDay: today.id };

  if (!process.env.DATABASE_URL) return null;
  const [row] = await db().select().from(matchPreviews).where(eq(matchPreviews.matchId, id));
  return row ? { match: boardMatch(row.stats, row.take), stats: row.stats, take: row.take, source: row.source } : null;
});

/** What previews have cost since the first of the month, UTC. */
export async function spentThisMonth(now = new Date()): Promise<number> {
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [row] = await db().select({ total: sum(matchPreviews.costUsd) }).from(matchPreviews).where(gte(matchPreviews.createdAt, from));
  return Number(row?.total ?? 0);
}
