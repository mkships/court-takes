import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { tennisApiKey } from "@/lib/cron";
import { MATCHES_TAG } from "@/lib/matches/read";
import { matchStore } from "@/lib/matches/store";
import { syncMatches } from "@/lib/matches/sync";
import { predictAndChoose } from "@/lib/predict/store";

export const maxDuration = 120;

function allowed(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/** Vercel calls this every hour (vercel.json) with CRON_SECRET. */
export async function GET(request: Request) {
  if (!allowed(request)) return new Response("Not allowed", { status: 401 });
  const key = tennisApiKey();
  if (!key) return Response.json({ error: "RAPIDAPI_KEY is not set" }, { status: 500 });
  const report = await syncMatches(matchStore, key);
  // Every hour, even when nothing was fetched: a day's eight opens by the clock.
  const { predicted, chosen } = await predictAndChoose();
  if (report.requests > 0 || report.saved > 0 || predicted > 0 || chosen > 0) revalidateTag(MATCHES_TAG, { expire: 0 });
  if (report.problems.length > 0 || report.skipped > 0) console.warn("Match fetch", report);
  return Response.json({ ...report, predicted, chosen });
}
