import "server-only";
import { and, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { fanProfiles } from "@/db/schema";

const TAKEN = "That name is taken. Try another.";

/** Saves the profile, or says why it could not. */
export async function saveProfile(userId: string, fanName: string, onLeaderboard: boolean): Promise<string | undefined> {
  const [other] = await db()
    .select({ id: fanProfiles.userId })
    .from(fanProfiles)
    .where(and(sql`lower(${fanProfiles.fanName}) = lower(${fanName})`, ne(fanProfiles.userId, userId)));
  if (other) return TAKEN;
  try {
    await db()
      .insert(fanProfiles)
      .values({ userId, fanName, onLeaderboard })
      .onConflictDoUpdate({ target: fanProfiles.userId, set: { fanName, onLeaderboard } });
  } catch (error) {
    // Someone took the name between the check and the save.
    const cause = (error as { cause?: { code?: string } }).cause ?? (error as { code?: string });
    if (cause.code === "23505") return TAKEN;
    throw error;
  }
}
