import "server-only";
import { and, eq, inArray, notExists, sql } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users, whatIfPicks } from "@/db/schema";

/**
 * Deletes guests whose session has run out, with their picks and follows. Their What If picks stay,
 * with nothing that says who made them, because they can't be collected again.
 */
export async function expireGuests() {
  return db().transaction(async (tx) => {
    const live = tx.select({ id: sessions.id }).from(sessions).where(and(eq(sessions.userId, users.id), sql`${sessions.expiresAt} > now()`));
    const gone = tx.select({ id: users.id }).from(users).where(and(eq(users.isAnonymous, true), notExists(live)));
    await tx.update(whatIfPicks).set({ userId: null }).where(inArray(whatIfPicks.userId, gone));
    return (await tx.delete(users).where(inArray(users.id, gone)).returning({ id: users.id })).length;
  });
}
