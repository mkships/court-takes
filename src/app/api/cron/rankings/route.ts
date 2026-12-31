import { revalidateTag } from "next/cache";
import { isCron, tennisApiKey } from "@/lib/cron";
import { MATCHES_TAG } from "@/lib/matches/read";
import { RANKINGS_TAG, syncRankings } from "@/lib/rankings/store";

export const maxDuration = 60;

/** Vercel calls this every hour. It asks for the official rankings once a week, and does nothing on every other run. */
export async function GET(request: Request) {
  if (!isCron(request)) return new Response("Not allowed", { status: 401 });
  const key = tennisApiKey();
  if (!key) return Response.json({ error: "RAPIDAPI_KEY is not set" }, { status: 500 });
  const report = await syncRankings(key);
  if (report.saved.length) for (const tag of [RANKINGS_TAG, MATCHES_TAG]) revalidateTag(tag, { expire: 0 });
  if (report.problems.length) console.warn("Rankings", report);
  return Response.json(report, { status: report.problems.length ? 500 : 200 });
}
