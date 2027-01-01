import "server-only";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { fanProfiles, follows, matches, picks, users, whatIfPicks } from "@/db/schema";

/** A match takes picks until the earliest time it could start. */
export const stillOpen = () => and(eq(matches.status, "scheduled"), or(isNull(matches.startsAt), gt(matches.startsAt, sql`now()`)));

/**
 * Moves a guest into the account they signed in to, then deletes the guest.
 *
 * A new account gets everything. An account that already has picks or a fan name gets only
 * the follows, the What If picks and the picks on matches that are still open. Otherwise someone could pick as
 * several guests and keep whichever did best. Where both picked a match, the account's stays.
 */
export async function moveGuest(guestId: string, accountId: string) {
  if (guestId === accountId) return;
  await db().transaction(async (tx) => {
    // Locks the row, so a second click on the same link waits and then finds nothing to move.
    const [guest] = await tx.select({ id: users.id }).from(users).where(and(eq(users.id, guestId), eq(users.isAnonymous, true))).for("update");
    if (!guest) return;

    const [profile] = await tx.select({ id: fanProfiles.userId }).from(fanProfiles).where(eq(fanProfiles.userId, accountId)).limit(1);
    const [pick] = await tx.select({ id: picks.matchId }).from(picks).where(eq(picks.userId, accountId)).limit(1);

    if (!profile && !pick) {
      await tx.update(picks).set({ userId: accountId }).where(eq(picks.userId, guestId));
    } else {
      const open = await tx
        .select({ matchId: picks.matchId, side: picks.side, reason: picks.reason, day: picks.day, createdAt: picks.createdAt })
        .from(picks)
        .innerJoin(matches, eq(matches.id, picks.matchId))
        .where(and(eq(picks.userId, guestId), stillOpen()));
      if (open.length) await tx.insert(picks).values(open.map((row) => ({ ...row, userId: accountId }))).onConflictDoNothing();
    }

    const followed = await tx.select({ playerId: follows.playerId }).from(follows).where(eq(follows.userId, guestId));
    if (followed.length) await tx.insert(follows).values(followed.map((row) => ({ ...row, userId: accountId }))).onConflictDoNothing();

    // What If has no points, so there is nothing to gain from several guests. A match both called keeps the account's pick.
    const called = await tx.select().from(whatIfPicks).where(eq(whatIfPicks.userId, guestId));
    const moved = called.map(({ playerA, eraA, playerB, eraB, surface, bestOf, side, createdAt }) => ({ userId: accountId, playerA, eraA, playerB, eraB, surface, bestOf, side, createdAt }));
    if (moved.length) await tx.insert(whatIfPicks).values(moved).onConflictDoNothing();

    await tx.delete(users).where(eq(users.id, guestId));
  });
}
