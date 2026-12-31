import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { tennisApiKey } from "@/lib/cron";
import { MATCHES_TAG } from "@/lib/matches/read";
import { syncTitles } from "@/lib/titles/store";

export const maxDuration = 120;

/** Fetches new draws and writes down title chances, half an hour after the matches. Vercel calls this with CRON_SECRET. */
export async function GET(request: Request) {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${process.env.CRON_SECRET}`);
  if (!process.env.CRON_SECRET || given.length !== wanted.length || !timingSafeEqual(given, wanted)) return new Response("Not allowed", { status: 401 });
  const key = tennisApiKey();
  if (!key) return Response.json({ error: "RAPIDAPI_KEY is not set" }, { status: 500 });
  const report = await syncTitles(key);
  if (report.requests > 0 || report.locked > 0) revalidateTag(MATCHES_TAG, { expire: 0 });
  if (report.problems.length > 0) console.warn("Title chances", report);
  return Response.json(report);
}
