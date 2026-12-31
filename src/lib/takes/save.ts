import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { matches, picks, predictions } from "@/db/schema";
import { stillOpen } from "@/lib/account/merge";
import type { Side } from "@/lib/types";
import type { Reason } from "./reasons";

export type SaveResult = { ok: true } | { ok: false; reason: "locked" | "unavailable" };

/** Whether a pick can be saved now. Checked on the server, because the fan's clock can be wrong. */
export async function pickable(matchId: string): Promise<SaveResult> {
  const [match] = await db()
    .select({ open: sql<boolean>`${stillOpen()}` })
    .from(matches)
    // No locked prediction means no points to play for.
    .innerJoin(predictions, eq(predictions.matchId, matches.id))
    .where(eq(matches.id, matchId));
  if (!match) return { ok: false, reason: "unavailable" };
  return match.open ? { ok: true } : { ok: false, reason: "locked" };
}

/** Saves, changes or (with null) removes one pick. */
export async function writePick(userId: string, matchId: string, side: Side | null, reason: Reason | null = null): Promise<SaveResult> {
  const allowed = await pickable(matchId);
  if (!allowed.ok) return allowed;
  if (side === null) {
    await db().delete(picks).where(and(eq(picks.userId, userId), eq(picks.matchId, matchId)));
    return { ok: true };
  }
  // A match outside the eight belongs to the day of whichever of the eight starts closest to it.
  const { rows } = await db().execute<{ day: string }>(sql`
    select d.day::text as day from daily_eight d
    join matches e on e.id = d.match_id
    join matches m on m.id = ${matchId}
    order by (d.match_id = m.id) desc, abs(extract(epoch from e.starts_at - m.starts_at)) asc nulls last, d.day desc
    limit 1`);
  if (!rows.length) return { ok: false, reason: "unavailable" };
  await db()
    .insert(picks)
    .values({ userId, matchId, side, reason, day: rows[0].day })
    .onConflictDoUpdate({ target: [picks.userId, picks.matchId], set: { side, reason, updatedAt: sql`now()` } });
  return { ok: true };
}
