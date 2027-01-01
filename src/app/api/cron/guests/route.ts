import { lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { verifications } from "@/db/schema";
import { expireGuests } from "@/lib/account/expire";
import { isCron } from "@/lib/cron";

/** Deletes guests whose 90-day session has run out. Vercel calls this daily with CRON_SECRET. */
export async function GET(request: Request) {
  if (!isCron(request)) return new Response("Not allowed", { status: 401 });
  const guests = await expireGuests();
  await db().delete(verifications).where(lt(verifications.expiresAt, sql`now()`));
  return Response.json({ guests });
}
