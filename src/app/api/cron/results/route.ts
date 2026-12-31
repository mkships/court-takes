import { revalidateTag } from "next/cache";
import { isCron } from "@/lib/cron";
import { RESULTS_TAG, updateResults } from "@/lib/results/update";

export const maxDuration = 300;

/** Vercel calls this every eight hours. The first run loads every season since 1968, and may need a second to finish. */
export async function GET(request: Request) {
  if (!isCron(request)) return new Response("Not allowed", { status: 401 });
  const report = await updateResults(new Date(), Date.now() + 230_000);
  if (Object.keys(report.added).length) revalidateTag(RESULTS_TAG, "max");
  if (report.problems.length) console.warn("Past results", report);
  return Response.json(report, { status: report.problems.length ? 500 : 200 });
}
