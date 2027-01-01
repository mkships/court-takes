import { fetchBackup, needBackup, readBackup } from "./backup";
import { ApiError, run, type Fetched } from "./client";
import { merge } from "./parse";
import { planCalls, RESERVE, utcDay, type Call } from "./plan";
import { isDone, type FetchedMatch } from "./types";

/** What the sync needs from the database. */
export interface MatchStore {
  /** Matches that started in the last 3 days or are still to come, and any without a time. */
  recent(now: Date): Promise<FetchedMatch[]>;
  /** Swaps the API's player ids for ours. Leaves out matches it can't place, and says why. */
  resolve(matches: FetchedMatch[]): Promise<{ matches: FetchedMatch[]; problems: string[] }>;
  save(matches: FetchedMatch[]): Promise<void>;
  state(now: Date): Promise<{ lastScheduleAt: Date | null; lastResultsAt: Date | null; usedLastDay: number }>;
  record(entry: { kind: Call["kind"] | "draw" | "ranking"; requests: number; ok: boolean; at: Date }): Promise<void>;
}

/** The free plan. Counted over the last 24 hours, because the API doesn't say when its day resets. */
export const DAILY_LIMIT = 50;

export interface SyncReport {
  requests: number;
  saved: number;
  /** Main-tour matches we could not read. More than a few means the API changed. */
  skipped: number;
  /** Scores that came from TenisScore instead. */
  backup: number;
  problems: string[];
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function syncMatches(store: MatchStore, key: string, now = new Date(), fetcher: typeof fetch = fetch): Promise<SyncReport> {
  const [held, state] = await Promise.all([store.recent(now), store.state(now)]);
  const all = new Map(held.map((m) => [m.id, m]));
  const changed = new Set<string>();
  const report: SyncReport = { requests: 0, saved: 0, skipped: 0, backup: 0, problems: [] };
  let remaining = Math.max(0, DAILY_LIMIT - state.usedLastDay);
  const put = (m: FetchedMatch) => {
    all.set(m.id, m);
    changed.add(m.id);
  };

  const answered = new Set<string>();
  /** Matches whose official result is out, though the look-up can't say who won. */
  const official = new Set<string>();
  const make = async (call: Call) => {
    if (remaining <= 0) return;
    let got: Fetched;
    try {
      got = await run(call, key, remaining, fetcher);
    } catch (e) {
      // One failed call must not lose the others.
      const spent = e instanceof ApiError ? e.requests : 1;
      report.requests += spent;
      report.problems.push(message(e));
      remaining -= spent;
      await store.record({ kind: call.kind, requests: spent, ok: false, at: now });
      return;
    }
    if (call.kind === "match") answered.add(call.id);
    if (got.official && call.kind === "match") official.add(call.id);
    report.requests += got.requests;
    report.skipped += got.skipped;
    // Trust whichever count is lower: ours or the provider's.
    remaining = Math.min(remaining - got.requests, got.remaining ?? Infinity);
    await store.record({ kind: call.kind, requests: got.requests, ok: true, at: now });

    // A look-up leaves out the tournament and round, which we hold already.
    const asked = call.kind === "match" ? all.get(call.id) : undefined;
    const placed = await store.resolve(asked && got.score ? [{ ...asked, ...got.score }] : got.matches);
    report.problems.push(...placed.problems);
    for (const m of placed.matches) put(merge(all.get(m.id), m));

    if (call.kind === "schedule" && got.complete && got.matches.length > 0) {
      // A player withdrew and the pairing changed: the old match is gone from the schedule.
      const listed = new Set(got.matches.map((m) => m.id));
      for (const m of all.values())
        if (m.status === "scheduled" && !listed.has(m.id) && (!m.startsAt || Date.parse(m.startsAt) > now.getTime()))
          put({ ...m, status: "cancelled", updatedAt: now.toISOString() });
    }
    // A match that leaves the live list stays "in progress" until its result arrives.
    for (const id of got.live) {
      const m = all.get(id);
      if (m && !isDone(m) && m.status !== "in_progress") put({ ...m, status: "in_progress", updatedAt: now.toISOString() });
    }
  };

  const calls = planCalls({ now, matches: held, ...state, remaining });
  for (const call of calls) await make(call);

  const late = needBackup(held.flatMap((m) => (m.eight ? [all.get(m.id)!] : [])), answered, now);
  if (late.length > 0) {
    try {
      const rows = await fetchBackup(fetcher);
      for (const m of late) {
        const score = readBackup(rows, m);
        if (!score) continue;
        // The results list still replaces this if it says something else.
        put({ ...m, ...score, status: "finished", updatedAt: now.toISOString() });
        report.backup++;
      }
    } catch (e) {
      report.problems.push(message(e));
    }
  }

  // Still nothing: ask the results list now, without waiting for its usual turn.
  for (const tour of ["ATP", "WTA"] as const) {
    const starts = [...official].flatMap((id) => {
      const m = all.get(id);
      return m?.tour === tour && !isDone(m) && m.startsAt ? [Date.parse(m.startsAt)] : [];
    });
    if (starts.length === 0 || remaining <= RESERVE || calls.some((c) => c.kind === "results" && c.tour === tour)) continue;
    await make({ kind: "results", tour, from: utcDay(Math.min(...starts)), to: utcDay(now.getTime()) });
  }

  const save = [...changed].map((id) => all.get(id)!);
  if (save.length > 0) await store.save(save);
  report.saved = save.length;
  return report;
}
