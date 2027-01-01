import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { matchPreviews, predictions } from "@/db/schema";
import type { BoardMatch } from "@/lib/types";
import { saysOf } from "./says.ts";

/** Adds what CourtTake AI's reason rests on, for the day a fan is picking. */
export async function withSays<T extends BoardMatch>(list: T[]): Promise<T[]> {
  if (!list.length) return list;
  const rows = await db()
    .select({ id: predictions.matchId, why: predictions.why, stats: matchPreviews.stats, take: matchPreviews.take })
    .from(predictions)
    .leftJoin(matchPreviews, eq(matchPreviews.matchId, predictions.matchId))
    .where(inArray(predictions.matchId, list.map((m) => m.id)));
  const says = new Map(rows.map(({ id, why, stats, take }) => [id, saysOf(stats && take && { stats, take }, why)]));
  return list.map((m) => ({ ...m, says: says.get(m.id) }));
}
