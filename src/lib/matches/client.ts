import type { Call } from "./plan";
import { isCovered, parseLive, parseMatch, parseResult, parseScheduled } from "./parse";
import type { FetchedMatch as Match, FetchedScore } from "./types";

const HOST = "tennis-api-atp-wta-itf.p.rapidapi.com";
const MAX_PAGES = 3;

export interface Fetched {
  matches: Match[];
  /** Ids in play. */
  live: string[];
  /** The final score of the one match a look-up asked for, once it has one. */
  score: FetchedScore | null;
  /** The look-up says the official result is out, so the results list should have it. */
  official: boolean;
  requests: number;
  /** What the provider says is left today, or null if it did not say. */
  remaining: number | null;
  /** False when more pages were left unread. */
  complete: boolean;
  /** Main-tour rows we could not read. More than a few means the API changed. */
  skipped: number;
}

export class ApiError extends Error {
  constructor(readonly status: number, path: string, readonly requests: number) {
    super(`Tennis API answered ${status} for ${path}`);
  }
}

/** Main tour, Masters, slams, team events and finals. Without it, ITF and Challenger rows fill the pages: 500 in two days. */
const RANKS = "2,3,4,5,7";

function pathFor(call: Call, page: number): string {
  if (call.kind === "live") return "/tennis/v2/extend/api/events/live";
  if (call.kind === "match") {
    const [tour, tournament, round, ...players] = call.id.split("-");
    return `/tennis/v2/matches/${[...players, tournament, round].join("-")}?type=${tour}&source=today`;
  }
  if (call.kind === "schedule")
    return `/tennis/v2/upcoming/matches?date=${call.from}&group=singles&rank=${encodeURIComponent(RANKS)}&limit=200&page=${page}`;
  return `/tennis/v2/${call.tour.toLowerCase()}/results/${call.from}/${call.to}?filter=${encodeURIComponent(`PlayerGroup:singles;TourRank:${RANKS}`)}&pageSize=500&pageNo=${page}`;
}

export async function run(call: Call, key: string, budget: number, fetcher: typeof fetch = fetch): Promise<Fetched> {
  const out: Fetched = { matches: [], live: [], score: null, official: false, requests: 0, remaining: null, complete: false, skipped: 0 };
  const now = new Date().toISOString();
  for (let page = 1; page <= MAX_PAGES && out.requests < budget; page++) {
    const path = pathFor(call, page);
    out.requests++;
    const res = await fetcher(`https://${HOST}${path}`, {
      headers: { "X-RapidAPI-Key": key, "X-RapidAPI-Host": HOST },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const left = res.headers.get("x-ratelimit-requests-remaining");
    if (left !== null && /^\d+$/.test(left)) out.remaining = Number(left);
    if (!res.ok) throw new ApiError(res.status, path, out.requests);
    const body = (await res.json()) as Record<string, unknown>;

    if (call.kind === "live") {
      if (!Array.isArray(body.results)) throw new Error("Tennis API live list has no results");
      out.live = body.results.map(parseLive).filter((id): id is string => id !== null);
      return { ...out, complete: true };
    }
    if (call.kind === "match") {
      const seen = parseMatch(body, call.bestOf, now);
      return { ...out, complete: true, live: seen === "in_progress" ? [call.id] : [], score: typeof seen === "object" ? seen : null, official: seen === "official" };
    }
    const rows = call.kind === "schedule" ? body.matches : body.data;
    if (!Array.isArray(rows)) throw new Error(`Tennis API ${call.kind} list is missing`);
    for (const row of rows) {
      const m = call.kind === "schedule" ? parseScheduled(row, now) : parseResult(row, call.tour, now);
      if (m) out.matches.push(m);
      else if (isCovered(row)) out.skipped++;
    }
    if (body.hasNextPage !== true || rows.length === 0) {
      out.complete = true;
      break;
    }
  }
  return out;
}
