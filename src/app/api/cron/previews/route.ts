import Anthropic from "@anthropic-ai/sdk";
import { revalidateTag } from "next/cache";
import { isCron } from "@/lib/cron";
import { MATCHES_TAG } from "@/lib/matches/read";
import { writeUpcoming } from "@/lib/preview/upcoming";

export const maxDuration = 300;

/** Vercel calls this every hour, after the schedule and predictions are in. */
export async function GET(request: Request) {
  if (!isCron(request)) return new Response("Not allowed", { status: 401 });
  const client = process.env.ANTHROPIC_API_KEY ? new Anthropic({ timeout: 45_000, maxRetries: 1 }) : undefined;
  const report = await writeUpcoming({ until: Date.now() + 120_000, client });
  if (report.ai + report.plain + report.reranked > 0) revalidateTag(MATCHES_TAG, { expire: 0 });
  if (report.problems.length || Object.keys(report.rejected).length) console.warn("Match previews", report);
  return Response.json(report, { status: report.problems.length ? 500 : 200 });
}
