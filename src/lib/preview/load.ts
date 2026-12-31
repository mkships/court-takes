import "server-only";
import { eq, gte, sum } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { matchPreviews } from "@/db/schema";
import type { Take } from "./check";
import type { MatchStats } from "./facts";
import { SAMPLES } from "./samples";

export interface LoadedPreview {
  stats: MatchStats;
  take: Take;
  source: "ai" | "plain";
  /** Share of fans who picked player a. Missing until enough fans have picked. */
  fansA?: number;
  sample?: boolean;
}

/** Sample matches open everywhere except on the public site. */
export const loadPreview = cache(async (id: string): Promise<LoadedPreview | null> => {
  if (id.startsWith("sample-")) {
    const found = process.env.VERCEL_ENV !== "production" && SAMPLES.find((s) => s.stats.matchId === id);
    return found ? { ...found, source: "ai", sample: true } : null;
  }
  if (!process.env.DATABASE_URL) return null;
  const [row] = await db().select().from(matchPreviews).where(eq(matchPreviews.matchId, id));
  return row ? { stats: row.stats, take: row.take, source: row.source } : null;
});

/** What previews have cost since the first of the month, UTC. */
export async function spentThisMonth(now = new Date()): Promise<number> {
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [row] = await db().select({ total: sum(matchPreviews.costUsd) }).from(matchPreviews).where(gte(matchPreviews.createdAt, from));
  return Number(row?.total ?? 0);
}
