import { and, eq, lt, notExists, sql } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users, verifications } from "@/db/schema";
import { isCron } from "@/lib/cron";

/** Deletes guests whose 90-day session has run out, with their picks. Vercel calls this daily with CRON_SECRET. */
export async function GET(request: Request) {
  if (!isCron(request)) return new Response("Not allowed", { status: 401 });
  const live = db().select({ id: sessions.id }).from(sessions).where(and(eq(sessions.userId, users.id), sql`${sessions.expiresAt} > now()`));
  const gone = await db().delete(users).where(and(eq(users.isAnonymous, true), notExists(live))).returning({ id: users.id });
  await db().delete(verifications).where(lt(verifications.expiresAt, sql`now()`));
  return Response.json({ guests: gone.length });
}
