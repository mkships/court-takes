import { describe, expect, it } from "vitest";
import { boardFor, untimed, type BoardRow } from "@/lib/matches/board";
import { findPlayer, nameKey, type Known } from "@/lib/matches/names";
import { merge, parseLive, parseResult, parseScheduled, parseSets } from "@/lib/matches/parse";
import { planCalls } from "@/lib/matches/plan";
import { syncMatches, type MatchStore } from "@/lib/matches/sync";
import type { FetchedMatch as Match } from "@/lib/matches/types";

// Rows have the fields of real responses (read 2026-12-31) with made-up values.
const NOW = "2026-12-31T06:00:00.000Z";
// The schedule names the court and the first match day. Results give a court number instead.
const event = { id: 900, name: "Example Open - Springfield", rankId: 2, date: "2027-01-04T00:00:00.000Z" };
const tournament = { ...event, country: "AUS", court: { name: "Hard" }, firstMatchDate: "2026-12-31" };
const played = { ...event, courtId: 1, countryAcr: "AUS", court: null, rank: null, country: null };
const scheduled = (over = {}) => ({
  type: "atp", roundId: 4, rank: 2, court: "Hard", date: "2026-12-31T04:00:00.000Z", startTimeStatus: "scheduled", playersToBeDecided: false, tournament,
  player1: { id: 20, name: "Player Twenty", countryAcr: "USA", seed: "3" },
  player2: { id: 10, name: "Player Ten", countryAcr: "ESP", seed: null },
  ...over,
});
const result = (over = {}) => ({
  roundId: 4, date: "2026-12-31T04:12:00.000Z", tournament: played, result: "7-6(4) 3-6 6-2", result_type: "completed", best_of: "3", match_winner: 10,
  player1: { id: 10, name: "Player Ten", countryAcr: "ESP" },
  player2: { id: 20, name: "Player Twenty", countryAcr: "USA" },
  ...over,
});
const sched = (over = {}) => parseScheduled(scheduled(over), NOW)!;

describe("reading rows", () => {
  it("leaves out doubles, lower tours, qualifying and undecided players", () => {
    expect(parseScheduled(scheduled({ player1: { id: 5, name: "A/B" } }), NOW)).toBeNull();
    expect(parseScheduled(scheduled({ tournament: { ...tournament, rankId: 1 } }), NOW)).toBeNull();
    expect(parseScheduled(scheduled({ roundId: 2 }), NOW)).toBeNull();
    expect(parseScheduled(scheduled({ playersToBeDecided: true }), NOW)).toBeNull();
    expect(parseScheduled(null, NOW)).toBeNull();
  });
  it("never shows a placeholder time", () => {
    expect(sched({ startTimeStatus: "not_scheduled" }).startsAt).toBeNull();
    expect(sched({ startTimeStatus: "not_scheduled", date: null }).startsAt).toBeNull();
  });
  it("reads a time without a zone as UTC", () => {
    expect(sched({ date: "2026-12-31T09:30:00" }).startsAt).toBe("2026-12-31T09:30:00.000Z");
  });
  it("reads sets and tiebreaks", () => {
    expect(parseSets("7-6(4) 6-4")).toEqual([{ a: 7, b: 6, tiebreak: 4 }, { a: 6, b: 4 }]);
    expect(parseSets("w/o")).toEqual([]);
    expect(parseSets("6-7(10) 2-1 ret.")).toEqual([{ a: 6, b: 7, tiebreak: 10 }, { a: 2, b: 1 }]);
  });
  it("starts an event on its first match day, even when its own date is later", () => {
    expect(sched().tournament.startsOn).toBe("2026-12-31");
  });
  it("keeps team ties at tour level and leaves out the zone groups", () => {
    const tie = (name: string, rankId = 5) => parseResult(result({ tournament: { ...played, name, rankId } }), "ATP", NOW)?.tournament;
    expect(tie("Davis Cup, World Group, Q, AAA-BBB 3-1")).toMatchObject({ name: "Davis Cup, World Group, Q, AAA-BBB", level: "team" });
    expect(tie("Davis Cup, Group I, PO, AAA-BBB 0-4")).toBeUndefined();
    expect(tie("Billie Jean King Cup, Group II, Americas")).toBeUndefined();
    expect(tie("United Cup - Australia", 2)).toMatchObject({ name: "United Cup", level: "team" });
  });
  it("drops the city from an event name only when it adds nothing", () => {
    const name = (n: string, rankId = 2) => sched({ tournament: { ...tournament, name: n, rankId } }).tournament.name;
    expect(name("Wimbledon - London", 4)).toBe("Wimbledon");
    expect(name("Springfield International - Springfield")).toBe("Springfield International");
    expect(name("Example Open - Springfield")).toBe("Example Open - Springfield");
  });
  it("uses the best_of a result gives, and the level when it is empty", () => {
    const slam = { ...played, rankId: 4 };
    expect(parseResult(result({ tournament: slam, best_of: "3" }), "ATP", NOW)!.bestOf).toBe(3);
    expect(parseResult(result({ tournament: slam, best_of: null }), "ATP", NOW)!.bestOf).toBe(5);
  });
  it("leaves out a player the API has not identified", () => {
    expect(parseScheduled(scheduled({ player1: { id: 5, name: "Unknown Player", countryAcr: "N/A" } }), NOW)).toBeNull();
  });
});

describe("merging a result", () => {
  it("finds the scheduled match though the winner is listed first, and keeps its sides", () => {
    const old = sched();
    const next = parseResult(result(), "ATP", NOW)!;
    expect(next.id).toBe(old.id);
    const m = merge(old, next);
    expect([m.a.id, m.a.seed, m.winner, m.status]).toEqual(["20", 3, "b", "finished"]);
    expect(m.sets[0]).toEqual({ a: 6, b: 7, tiebreak: 4 });
    expect(m.startsAt).toBe(old.startsAt);
  });
  it("does not reopen a finished match", () => {
    const done = merge(sched(), parseResult(result(), "ATP", NOW)!);
    expect(merge(done, sched())).toBe(done);
  });
  it("keeps walkovers and retirements apart from finished matches", () => {
    expect(parseResult(result({ result: "w/o", result_type: "walkover" }), "ATP", NOW)).toMatchObject({ status: "walkover", sets: [] });
    expect(parseResult(result({ result: "6-3 2-1 ret.", result_type: "retired", best_of: null }), "ATP", NOW)!.status).toBe("retired");
  });
  it("takes a postponed match out of in progress", () => {
    const live: Match = { ...sched(), status: "in_progress" };
    expect(merge(live, sched({ date: "2027-01-01T01:00:00Z" })).status).toBe("scheduled");
    expect(merge(live, sched()).status).toBe("in_progress");
  });
});

it("matches live rows whichever player is first", () => {
  expect(parseLive({ tourType: "atp", status: "InPlay", matchKey: "10-20-900-4" })).toBe(sched().id);
  expect(parseLive({ tourType: "atp", status: "Ended", matchKey: "10-20-900-4" })).toBeNull();
});

describe("request plan", () => {
  const at = (h: number) => new Date(Date.parse("2027-01-22T00:00:00Z") + h * 3_600_000);
  it("asks for nothing when nothing has started", () => {
    expect(planCalls({ now: at(1), matches: [sched({ date: at(5).toISOString() })], lastScheduleAt: at(0), remaining: 50 })).toEqual([]);
  });
  it("stays within 50 requests on a slam day with 14 hours of play, and still fetches schedules", () => {
    // Both tours start a match every hour and no result ever arrives, which is the worst case.
    const matches = Array.from({ length: 14 }, (_, h) => ["atp", "wta"].map((type) => sched({ type, date: at(h).toISOString(), roundId: 4, tournament: { ...tournament, id: 900 + h } }))).flat();
    let remaining = 50, last: Date | null = null, schedules = 0;
    for (let h = 0; h < 24; h++) {
      const calls = planCalls({ now: at(h), matches, lastScheduleAt: last, remaining });
      remaining -= calls.length;
      if (calls.some((c) => c.kind === "schedule")) { last = at(h); schedules++; }
      expect(remaining).toBeGreaterThanOrEqual(0);
    }
    expect(schedules).toBe(3);
  });
});

describe("board", () => {
  const row = (over: Partial<BoardRow> = {}): BoardRow => ({
    id: "1", tour: "ATP", event: { id: "e1", name: "Brisbane", level: "tour", surface: "hard" }, round: "Round 1",
    startsAt: "2026-12-31T20:00:00Z", status: "scheduled", winner: null, sets: [], chanceA: null, why: null,
    a: { name: "A", short: "A", country: null, seed: null }, b: { name: "B", short: "B", country: null, seed: null }, ...over,
  });
  it("puts a match on the fan's own day", () => {
    expect(boardFor([row()], { day: "2027-01-01", timeZone: "Asia/Kolkata" })).toHaveLength(1);
    expect(boardFor([row()], { day: "2026-12-31", timeZone: "Asia/Kolkata" })).toHaveLength(0);
    expect(boardFor([row()], { day: "2026-12-31", timeZone: "America/New_York" })).toHaveLength(1);
  });
  it("shows a joint event once, leads with slams, and filters by tour", () => {
    const wta = row({ id: "2", tour: "WTA", event: { id: "e2", name: "Brisbane", level: "tour", surface: "hard" } });
    const slam = row({ id: "3", event: { id: "e3", name: "Wimbledon", level: "slam", surface: "grass" } });
    const day = { day: "2026-12-31", timeZone: "UTC" };
    expect(boardFor([row(), wta, slam], day).map((g) => [g.name, g.rows.length])).toEqual([["Wimbledon", 1], ["Brisbane", 2]]);
    expect(boardFor([row(), wta], { ...day, tour: "WTA" })[0]!.rows).toEqual([wta]);
  });
  it("lists matches without a time separately", () => {
    const m = row({ startsAt: null });
    expect(boardFor([m], { day: "2026-12-31", timeZone: "UTC" })).toEqual([]);
    expect(untimed([m])[0]!.rows).toEqual([m]);
  });
});

describe("finding players", () => {
  const known = (...list: Known[]) => new Map([[nameKey(list[0]!.name), list]]);
  it("ignores accents and name order", () => {
    expect(findPlayer(known({ id: "wta-1", name: "Iga Świątek", country: "POL" }), "Swiatek Iga", "POL")).toMatchObject({ id: "wta-1" });
    expect(nameKey("Hubert Łukasz")).toBe(nameKey("Hubert Lukasz"));
  });
  it("allows for a middle or second family name, within one country", () => {
    const one = known({ id: "wta-3", name: "Ana Example", country: "ESP" });
    expect(findPlayer(one, "Ana Maria Example Second", "ESP")).toMatchObject({ id: "wta-3" });
    expect(findPlayer(one, "Ana Maria Example Second", "ARG")).toBeNull();
    expect(findPlayer(one, "Eva Example", "ESP")).toBeNull();
    expect(findPlayer(known({ id: "wta-4", name: "Coco Gauff", country: "USA" }), "Cori Gauff", "USA")).toMatchObject({ id: "wta-4" });
    expect(nameKey("Sean O'Example")).toBe(nameKey("Sean Oexample"));
  });
  it("never guesses between two players with one name", () => {
    const two = known({ id: "wta-1", name: "Xin Wang", country: "CHN" }, { id: "wta-2", name: "Xin Wang", country: "CHN" });
    expect(findPlayer(two, "Xin Wang", "CHN")).toBe("unclear");
  });
});

describe("sync", () => {
  const memory = (held: Match[]) => {
    const saved: Match[] = [];
    let used = 0;
    const store: MatchStore = {
      recent: async () => held,
      resolve: async (matches) => ({ matches, problems: [] }),
      save: async (m) => void saved.push(...m),
      state: async () => ({ lastScheduleAt: null, usedLastDay: 0 }),
      record: async (e) => void (used += e.requests),
    };
    return { store, saved, used: () => used };
  };
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  it("settles a match, and one failed call does not lose the rest", async () => {
    const db = memory([sched()]);
    const report = await syncMatches(db.store, "key", new Date(NOW), async (url) => {
      const u = String(url);
      if (u.includes("/upcoming/")) return reply({}, 500);
      if (u.includes("/atp/results/")) return reply({ data: [result()], hasNextPage: false });
      return reply({ results: [] });
    });
    expect(report.problems).toHaveLength(1);
    expect(db.saved).toHaveLength(1);
    expect(db.saved[0]!.winner).toBe("b");
    expect(db.used()).toBe(report.requests);
  });

  it("drops a pairing that left the schedule, but not one that has started", async () => {
    const gone = sched({ roundId: 5, date: "2026-12-31T09:00:00Z" });
    const started = sched({ roundId: 6 });
    const db = memory([gone, started]);
    await syncMatches(db.store, "key", new Date(NOW), async (url) =>
      String(url).includes("/upcoming/")
        ? reply({ matches: [scheduled({ date: "2026-12-31T10:00:00Z" })], hasNextPage: false })
        : reply({ data: [], results: [] }),
    );
    expect(db.saved.map((m) => [m.id, m.status])).toEqual([[sched().id, "scheduled"], [gone.id, "cancelled"]]);
  });
});
