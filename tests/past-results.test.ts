import { asc, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { MODEL } from "@/lib/preview/generate";
import { writeUpcoming } from "@/lib/preview/upcoming";
import { loadOthers } from "@/lib/recap/read";
import { resultsTo, updateResults } from "@/lib/results/update";
import { addMatch, emptyTables, testDb } from "./helpers/db";

vi.mock("@/db", async () => ({ db: () => testDb }));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));
beforeEach(emptyTables);

// Invented players and results.
const COLUMNS = "tourney_id,tourney_name,surface,tourney_level,tourney_date,match_num,winner_id,winner_name,winner_ioc,winner_rank,loser_id,loser_name,loser_ioc,score,best_of,round,w_ace,w_df,w_svpt,w_1stIn,w_1stWon,w_2ndWon,w_bpSaved,w_bpFaced,l_ace,l_df,l_svpt,l_1stIn,l_1stWon,l_2ndWon,l_bpSaved,l_bpFaced";
const SERVE = "5,2,60,40,30,10,3,4,1,,70,45,28,12,6,9";
const row = (event: string, level: string, day: string, n: number, score: string, serve = SERVE) => `x-${n},${event},Hard,${level},${day},${n},1,Ana One,ESP,7,2,Bea Two,FRA,${score},3,F,${serve}`;
const file = (...rows: string[]) => [COLUMNS, ...rows].join("\n");
const NOW = new Date("2026-12-31T00:00:00Z");

/** Every archive season has one match. `recent` is the 2026 file from TennisMyLife. */
function sources(recent: string[], broken?: RegExp) {
  const asked: string[] = [];
  const fetcher = (async (input: string) => {
    asked.push(input);
    if (broken?.test(input)) return new Response("no", { status: 503 });
    if (input.endsWith("_players.csv")) return new Response("player_id,name_first,name_last,hand,dob,ioc\n1,Ana,One,R,20000101,ESP\n2,Bea,Two,R,20000101,FRA");
    const year = Number(input.match(/(\d{4})(_wta)?\.csv$/)![1]);
    if (input.includes("tennismylife")) return year === 2026 ? new Response(file(...recent)) : new Response("", { status: 404 });
    return year > 2026 ? new Response("", { status: 404 }) : new Response(file(row("Old Town", year % 2 ? "G" : "D", `${year}0110`, 1, "6-4 6-3", year < 1991 ? ",".repeat(15) : SERVE)));
  }) as typeof fetch;
  return { fetcher, asked };
}
const all = () => testDb.select().from(schema.pastResults).orderBy(asc(schema.pastResults.tour), asc(schema.pastResults.playedOn));

describe("updateResults", () => {
  it("loads every season since 1968 and the results since the archive ended", async () => {
    const report = await updateResults(NOW, Infinity, sources([row("New Town", "500", "20260610", 2, "7-6(5) 6-2")]).fetcher);
    expect(report).toMatchObject({ seasonsLeft: 0, problems: [] });
    const rows = await all();
    expect(rows).toHaveLength(2 * (2026 - 1968 + 1 + 1));
    expect(rows.find((r) => r.tour === "ATP" && r.season === 1969)).toMatchObject({ level: "slam", winnerServePoints: null, winnerAces: null });
    expect(rows.find((r) => r.tour === "ATP" && r.event === "New Town")).toMatchObject({
      source: "tennismylife", level: "tour", winner: "atp-1", loser: "atp-2", winnerRank: 7, playedOn: "2026-06-10",
      winnerAces: 5, winnerDoubleFaults: 2, winnerServePoints: 60, winnerFirstIn: 40, winnerFirstWon: 30, winnerSecondWon: 10, winnerBreaksSaved: 3, winnerBreaksFaced: 4,
      loserDoubleFaults: null, loserBreaksFaced: 9,
    });
    expect(await resultsTo("ATP")).toBe("2026-06-10");
  });

  it("changes nothing when run again, and does not fetch old seasons twice", async () => {
    const recent = [row("New Town", "500", "20260610", 2, "6-2 6-2")];
    await updateResults(NOW, Infinity, sources(recent).fetcher);
    const before = (await all()).length;
    const again = sources(recent);
    await updateResults(NOW, Infinity, again.fetcher);
    expect(await all()).toHaveLength(before);
    expect(again.asked.some((url) => url.includes("_1990"))).toBe(false);
  });

  it("carries on later when time runs out, and says head-to-heads are not ready", async () => {
    const { fetcher } = sources([row("New Town", "500", "20260610", 2, "6-2 6-2")]);
    expect((await updateResults(NOW, 0, fetcher)).seasonsLeft).toBe(2 * (2026 - 1968));
    expect(await resultsTo("ATP")).toBeNull();
    expect((await updateResults(NOW, Infinity, fetcher)).seasonsLeft).toBe(0);
  });

  it("loads the archive even when TennisMyLife is down", async () => {
    const report = await updateResults(NOW, Infinity, sources([], /tennismylife/).fetcher);
    expect(report).toMatchObject({ seasonsLeft: 0, problems: [expect.stringMatching(/^ATP: .*503/), expect.stringMatching(/^WTA: .*503/)] });
    expect(await all()).toHaveLength(2 * (2026 - 1968 + 1));
  });

  it("keeps what it has when a file is down or cut short, and still updates the other tour", async () => {
    const recent = [1, 2, 3].map((n) => row("New Town", "500", `2026061${n}`, n, `6-${n} 6-2`));
    await updateResults(NOW, Infinity, sources(recent).fetcher);
    const before = (await all()).length;
    expect((await updateResults(NOW, Infinity, sources(recent.slice(0, 1)).fetcher)).problems).toHaveLength(2);
    const down = await updateResults(NOW, Infinity, sources([...recent, row("New Town", "500", "20260614", 4, "6-0 6-0")], /2026_wta/).fetcher);
    expect(down.problems).toEqual([expect.stringMatching(/^WTA: .*503/)]);
    expect(await all()).toHaveLength(before + 1);
  });
});

describe("writeUpcoming", () => {
  const NOW = new Date();
  const day = (ago: number) => new Date(NOW.getTime() - ago * 86_400_000).toISOString().slice(0, 10);
  const result = (winner: string, loser: string, ago: number, more: Partial<typeof schema.pastResults.$inferInsert> = {}) => ({
    source: "tennismylife" as const, tour: "WTA" as const, season: 2026, startsOn: day(ago), playedOn: day(ago), position: 1, tournamentId: "t", event: "New Town", level: "tour" as const,
    round: "R16", surface: "hard" as const, bestOf: 3, winner, winnerName: "W", loser, loserName: "L", score: "6-4 6-3", walkover: false, ...more,
  });
  const rate = (playerId: string) => ({ playerId, asOf: "2026-12-28", overall: 1800, hard: 1800, clay: 1700, grass: 1600, overallMatches: 90, hardMatches: 50, clayMatches: 30, grassMatches: 10 });
  const previews = () => testDb.select().from(schema.matchPreviews);

  async function ready(id: string, options: Parameters<typeof addMatch>[1] = {}) {
    await addMatch(id, options);
    await testDb.insert(schema.ratings).values([rate(`${id}-a`), rate(`${id}-b`)]);
  }
  const everySeason = () => testDb.insert(schema.pastResults).values(result("old-1", "old-2", 1, { season: 1968 }));

  it("writes one for each match that starts soon and has a prediction", async () => {
    await everySeason();
    await ready("soon", { chanceA: 71, inHours: 20 });
    await ready("far", { inHours: 40 });
    await ready("begun", { inHours: -1 });
    await ready("unpredicted", { prediction: false });
    expect(await writeUpcoming({})).toMatchObject({ plain: 1, ai: 0, costUsd: 0, problems: [] });
    const [p] = await previews();
    expect(p).toMatchObject({ matchId: "soon", source: "plain" });
    // The other two courts come from the ratings, which are level here.
    expect(p.stats.chance).toEqual({ hard: 71, clay: 50, grass: 50 });
  });

  it("lets Today link to a preview only once it is written", async () => {
    await everySeason();
    await ready("soon", { inHours: 20 });
    const day = new Date(NOW.getTime() + 20 * 3_600_000).toISOString().slice(0, 10);
    expect(await loadOthers(day)).toMatchObject([{ id: "soon", preview: false }]);
    await writeUpcoming({});
    expect(await loadOthers(day)).toMatchObject([{ id: "soon", preview: true }]);
  });

  it("waits until every season is in, so it never says two players have not met when they have", async () => {
    await ready("soon");
    await testDb.insert(schema.pastResults).values(result("soon-a", "soon-b", 30));
    expect(await writeUpcoming({})).toMatchObject({ plain: 0, ai: 0 });
    expect(await previews()).toHaveLength(0);
  });

  it("counts this week's results from the schedule, once each", async () => {
    await everySeason();
    await ready("soon");
    await testDb.insert(schema.pastResults).values([result("soon-a", "soon-b", 40), result("soon-b", "soon-a", 2)]);
    const own = { tournamentId: "t-Test Open", round: "Round 1", bestOf: 3, playerA: "soon-a", playerB: "soon-b", status: "finished" as const, sets: [{ a: 4, b: 6 }, { a: 3, b: 6 }] };
    await testDb.insert(schema.matches).values([
      { ...own, id: "in-both", winner: "b", startsAt: new Date(NOW.getTime() - 3 * 86_400_000) },
      { ...own, id: "only-here", winner: "b", startsAt: new Date(NOW.getTime() - 86_400_000) },
    ]);
    await writeUpcoming({});
    const [{ stats }] = await previews();
    expect(stats.a.recent).toEqual([false, false, true]);
    expect(stats.meetings.map((x) => x.winner)).toEqual(["b", "b", "a"]);
  });

  it("writes the Daily Takes first and stops at the monthly limit", async () => {
    await everySeason();
    await ready("early", { inHours: 2 });
    await ready("chosen", { inHours: 9, day: "2027-01-20" });
    await testDb.insert(schema.dailyEight).values({ day: "2027-01-21", position: 1, matchId: "chosen" });
    await ready("old", { inHours: -20 });
    await testDb.insert(schema.matchPreviews).values({ matchId: "old", stats: {} as never, take: {} as never, source: "ai", costUsd: 25 });
    const create = vi.fn();
    expect(await writeUpcoming({ client: { messages: { create } } as never })).toMatchObject({ plain: 2, ai: 0 });
    expect(create).not.toHaveBeenCalled();
    expect((await previews()).map((p) => p.matchId)).toEqual(["old", "chosen", "early"]);
  });

  it("replaces free plain text once there is a key, and leaves AI text alone", async () => {
    await everySeason();
    await ready("soon");
    // The check reads capital letters as names.
    await testDb.update(schema.players).set({ short: "Alvarez" }).where(eq(schema.players.id, "soon-a"));
    await testDb.update(schema.players).set({ short: "Brandt" }).where(eq(schema.players.id, "soon-b"));
    await writeUpcoming({});
    const [{ take }] = await previews();
    const create = vi.fn(async () => ({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(take) }], usage: { input_tokens: 1000, output_tokens: 500 } }));
    const client = { messages: { create } } as never;
    expect(await writeUpcoming({ client })).toMatchObject({ ai: 1, plain: 0, problems: [] });
    expect((await previews())[0]).toMatchObject({ source: "ai", model: MODEL });
    await writeUpcoming({ client });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("takes in a new ranking list, and rewrites only text that it makes wrong", async () => {
    await everySeason();
    await ready("soon");
    await testDb.update(schema.players).set({ short: "Alvarez" }).where(eq(schema.players.id, "soon-a"));
    await testDb.update(schema.players).set({ short: "Brandt" }).where(eq(schema.players.id, "soon-b"));
    await testDb.update(schema.ratings).set({ rank: 22 }).where(eq(schema.ratings.playerId, "soon-a"));
    await testDb.update(schema.ratings).set({ rank: 40 }).where(eq(schema.ratings.playerId, "soon-b"));
    await writeUpcoming({});
    const [{ take: plain }] = await previews();
    const saying = (n: number) => ({ ...plain, favourite: [{ text: `Alvarez is ranked No. ${n} in the world.`, facts: ["rank_a"] }] });
    const create = vi.fn(async () => ({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(saying(12)) }], usage: { input_tokens: 1000, output_tokens: 500 } }));
    const client = { messages: { create } } as never;
    const list = (a: number, b: number) => testDb.insert(schema.rankings).values([
      { sourceId: "x-a", tour: "WTA", position: a, points: 100, asOf: "2026-12-28", name: "A", playerId: "soon-a" },
      { sourceId: "x-b", tour: "WTA", position: b, points: 90, asOf: "2026-12-28", name: "B", playerId: "soon-b" },
    ]);
    const store = (take: typeof plain) => testDb.update(schema.matchPreviews).set({ take, source: "ai", costUsd: 0.5 });

    // The text gives no ranking, so only the numbers change, even with no AI.
    await store(plain);
    await list(12, 30);
    expect(await writeUpcoming({})).toMatchObject({ reranked: 1, ai: 0, plain: 0 });
    let [p] = await previews();
    expect([p.stats.a.rank, p.stats.b.rank, p.source, p.costUsd]).toEqual([12, 30, "ai", 0.5]);
    expect(p.take).toEqual(plain);

    // The text says No. 22, so it is written again and both versions count towards the month.
    await testDb.update(schema.matchPreviews).set({ take: saying(22), stats: { ...p.stats, a: { ...p.stats.a, rank: 22 } } });
    expect(await writeUpcoming({ client })).toMatchObject({ reranked: 0, ai: 1, problems: [] });
    [p] = await previews();
    expect(p.stats.a.rank).toBe(12);
    expect(p.take.favourite[0].text).toContain("No. 12");
    expect(p.costUsd).toBeGreaterThan(0.5);

    expect(await writeUpcoming({ client })).toMatchObject({ reranked: 0, ai: 0, plain: 0 });
    expect(create).toHaveBeenCalledTimes(1);
  });
});
