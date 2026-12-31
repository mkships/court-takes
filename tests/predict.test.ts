import { asc, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dailyEight, matches, matchPreviews, pastResults, players, predictions, ratings, tournaments } from "@/db/schema";
import { newRatings } from "@/lib/elo";
import { additions, dayToShow } from "@/lib/predict/days";
import { predictAndChoose } from "@/lib/predict/store";
import { whyOf } from "@/lib/predict/why";
import { getToday } from "@/lib/today";
import type { Tour } from "@/lib/types";
import { emptyTables, testDb } from "./helpers/db";

vi.mock("@/db", async () => ({ db: () => testDb }));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));

const EVENING = new Date("2027-01-19T18:00:00Z");
const DAY = "2027-01-20";
const at = (time: string, day = DAY) => new Date(`${day}T${time}:00Z`);

/** A made-up match between two rated players. The first rates `gap` higher. */
async function add(id: string, tour: Tour, startsAt: Date | null, { gap = 40, rank = 20, rated = true, status = "scheduled" as const } = {}) {
  const [a, b, t] = [`${id}-a`, `${id}-b`, `open-${tour}`];
  await testDb.insert(tournaments).values({ id: t, tour, name: "Example Open", surface: "hard", startsOn: "2027-01-18" }).onConflictDoNothing();
  await testDb.insert(players).values([a, b].map((p) => ({ id: p, tour, name: p, short: p })));
  const rating = (playerId: string, elo: number) => ({ playerId, asOf: "2027-01-10", rank, overall: elo, hard: elo, clay: elo, grass: elo, overallMatches: 90, hardMatches: 50, clayMatches: 30, grassMatches: 10 });
  await testDb.insert(ratings).values([rating(a, 1800 + gap), ...(rated ? [rating(b, 1800)] : [])]);
  await testDb.insert(matches).values({ id, tournamentId: t, round: "Round 2", bestOf: 3, playerA: a, playerB: b, startsAt, status });
}
const many = async (tour: Tour, n: number, startsAt: Date | null) => {
  for (let i = 0; i < n; i++) await add(`${tour}-${i}`, tour, startsAt, { rank: 10 + i });
};
const eightOn = async (day = DAY) =>
  (await testDb.select().from(dailyEight).where(eq(dailyEight.day, day)).orderBy(asc(dailyEight.position))).map((r) => `${r.position} ${r.matchId}`);
const set = (id: string, values: Partial<typeof matches.$inferInsert>) => testDb.update(matches).set(values).where(eq(matches.id, id));

beforeEach(async () => {
  process.env.DATABASE_URL = "test";
  await emptyTables();
});

describe("predictions", () => {
  it("are made from the ratings, for matches that have not started and have a time", async () => {
    await add("soon", "ATP", at("02:00"));
    await add("level", "WTA", at("03:00"), { gap: 0 });
    await add("started", "ATP", at("17:59", "2027-01-19"));
    await add("untimed", "ATP", null);
    await add("unrated", "WTA", at("02:00"), { rated: false });
    await add("far", "ATP", at("02:00", "2027-01-25"));
    expect((await predictAndChoose(EVENING)).predicted).toBe(2);
    const rows = await testDb.select().from(predictions).orderBy(asc(predictions.matchId));
    expect(rows.map((r) => [r.matchId, r.chanceA])).toEqual([["level", 50], ["soon", 54]]);
    expect(rows[1].lockedAt).toEqual(EVENING);
  });

  it("never change, even when the ratings do", async () => {
    await add("m", "ATP", at("02:00"));
    await predictAndChoose(EVENING);
    const [before] = await testDb.select().from(predictions);
    await testDb.update(ratings).set({ overall: 2400, hard: 2400 }).where(eq(ratings.playerId, "m-b"));
    expect(await predictAndChoose(at("19:00", "2027-01-19"))).toEqual({ predicted: 0, chosen: 0 });
    expect(await testDb.select().from(predictions)).toEqual([before]);
  });
});

describe("the day's eight", () => {
  it("opens twelve hours before the first match, with four from each tour", async () => {
    await many("ATP", 6, at("10:00"));
    await many("WTA", 6, at("12:00"));
    expect(await predictAndChoose(at("21:00", "2027-01-19"))).toEqual({ predicted: 12, chosen: 0 });
    expect((await predictAndChoose(at("22:00", "2027-01-19"))).chosen).toBe(8);
    expect(await eightOn()).toEqual(["1 ATP-0", "2 WTA-0", "3 ATP-1", "4 WTA-1", "5 ATP-2", "6 WTA-2", "7 ATP-3", "8 WTA-3"]);
    expect((await predictAndChoose(at("23:00", "2027-01-19"))).chosen).toBe(0);
  });

  it("keeps places for a tour whose times are still to come", async () => {
    await many("ATP", 8, at("01:00"));
    await many("WTA", 4, null);
    await predictAndChoose(EVENING);
    expect(await eightOn()).toHaveLength(4);
    await testDb.update(matches).set({ startsAt: at("05:00") }).where(eq(matches.tournamentId, "open-WTA"));
    await predictAndChoose(at("19:00", "2027-01-19"));
    expect((await eightOn()).slice(4)).toEqual(["5 WTA-0", "6 WTA-1", "7 WTA-2", "8 WTA-3"]);
  });

  it("fills those places at the last moment when the times never come", async () => {
    await many("ATP", 8, at("01:00"));
    await many("WTA", 4, null);
    await predictAndChoose(EVENING);
    await predictAndChoose(at("22:07", "2027-01-19"));
    expect(await eightOn()).toHaveLength(4);
    await predictAndChoose(at("23:30", "2027-01-19"));
    expect(await eightOn()).toHaveLength(8);
  });

  it("replaces a match that was called off, and keeps one that moved to the next day", async () => {
    await many("ATP", 5, at("02:00"));
    await many("WTA", 4, at("02:00"));
    await predictAndChoose(EVENING);
    await set("WTA-0", { startsAt: at("02:00", "2027-01-21") });
    await set("ATP-0", { status: "cancelled" });
    await predictAndChoose(at("19:00", "2027-01-19"));
    expect(await eightOn()).toHaveLength(9);
    expect((await eightOn()).at(-1)).toBe("9 ATP-4");
    await predictAndChoose(at("18:00"));
    expect(await eightOn("2027-01-21")).toEqual([]);
  });

  it("takes what there is on a short day", async () => {
    await add("final", "WTA", at("08:00"));
    await predictAndChoose(at("21:00", "2027-01-19"));
    expect(await eightOn()).toEqual(["1 final"]);
  });

  it("leaves out a match too close to its start to be picked", () => {
    const match = { id: "m", tour: "ATP" as const, chanceA: 50, startsAt: at("00:20") };
    expect(additions({ now: at("00:00"), candidates: [{ match, ranks: [1, 2] }], held: { ATP: 0, WTA: 0 }, waiting: { ATP: false, WTA: false } })).toEqual([]);
  });
});

describe("the day the Today page shows", () => {
  const day = (day: string, startsAt: string, over = false) => ({ day, matches: [{ startsAt, outcome: over ? {} : undefined }] });
  const [mon, tue, wed] = [day("2027-01-18", "2027-01-18T23:00:00Z", true), day("2027-01-19", "2027-01-19T20:00:00Z"), day("2027-01-20", "2027-01-20T01:00:00Z")];

  it("stays on today while it takes picks, then moves to the next eight", () => {
    expect(dayToShow([mon, tue, wed], EVENING)).toBe(tue);
    expect(dayToShow([mon, tue, wed], at("20:01", "2027-01-19"))).toBe(wed);
    expect(dayToShow([mon, tue], at("20:01", "2027-01-19"))).toBe(tue);
  });

  it("keeps yesterday's up for half a day, and is empty after that", () => {
    expect(dayToShow([mon], at("06:00", "2027-01-19"))).toBe(mon);
    expect(dayToShow([mon], at("12:00", "2027-01-19"))).toBeUndefined();
    expect(dayToShow([], EVENING)).toBeUndefined();
  });

  it("is a real day with its other matches, or the practice day when there is none", async () => {
    expect((await getToday()).practice).toBe(true);
    const now = new Date();
    await many("ATP", 5, new Date(now.getTime() + 2 * 3_600_000));
    await many("WTA", 5, new Date(now.getTime() + 2 * 3_600_000));
    await predictAndChoose(now);
    await testDb.insert(matchPreviews).values({ matchId: "ATP-0", stats: {} as never, take: { line: { text: "From the preview.", facts: [] }, favourite: [], underdog: [] }, source: "plain" });
    const [{ b }] = await testDb.select({ b: matches.playerB }).from(matches).where(eq(matches.id, "ATP-0"));
    await testDb.update(ratings).set({ rank: 14 }).where(eq(ratings.playerId, b));
    const today = await getToday();
    expect(today.practice).toBeUndefined();
    expect(today.eight).toHaveLength(8);
    expect(today.matches.map((m) => m.id).slice(8).sort()).toEqual(["ATP-4", "WTA-4"]);
    expect(today.matches[0]).toMatchObject({ id: "ATP-0", position: 1, real: true, why: "From the preview.", event: "Example Open", rankA: 10, rankB: 14 });
    // Every other pair here shares one ranking, so one of the two is out of date and neither is shown.
    expect(today.matches[1].rankA).toBeUndefined();
    expect(today.matches.every((m) => m.real)).toBe(true);
  });

  it("counts the wins against each other from before the match, once every season is in", async () => {
    const now = new Date();
    const on = (days: number) => new Date(now.getTime() + days * 86_400_000).toISOString().slice(0, 10);
    await many("ATP", 4, new Date(now.getTime() + 2 * 3_600_000));
    await many("WTA", 4, new Date(now.getTime() + 2 * 3_600_000));
    await testDb.update(tournaments).set({ startsOn: on(-1) });
    await predictAndChoose(now);
    const result = (tour: Tour, winner: string, loser: string, startsOn: string, playedOn = startsOn, more: Partial<typeof pastResults.$inferInsert> = {}) => ({
      source: "archive" as const, tour, season: 2026, startsOn, playedOn, position: 1, tournamentId: "old", event: "Old Open", level: "tour" as const,
      round: "R32", bestOf: 3, winner, winnerName: winner, loser, loserName: loser, score: "6-4 6-4", walkover: false, ...more,
    });
    await testDb.insert(pastResults).values([
      result("ATP", "x", "y", "1968-01-01", "1968-01-01", { season: 1968 }),
      result("ATP", "ATP-0-a", "ATP-0-b", on(-40)),
      result("ATP", "ATP-0-b", "ATP-0-a", on(-8), on(-6)),
      result("ATP", "ATP-0-b", "ATP-0-a", on(-60)),
      result("ATP", "ATP-0-a", "ATP-0-b", on(-90), on(-90), { walkover: true }),
      // The match itself, from a source that dates the event and the day a little earlier.
      result("ATP", "ATP-0-a", "ATP-0-b", on(-2), on(-1)),
      result("WTA", "WTA-0-a", "WTA-0-b", on(-40)),
    ]);
    const found = async (id: string) => (await getToday()).matches.find((m) => m.id === id)!;
    expect(await found("ATP-0")).toMatchObject({ winsA: 1, winsB: 2 });
    expect(await found("ATP-1")).toMatchObject({ winsA: 0, winsB: 0 });
    // The WTA seasons are still loading.
    expect((await found("WTA-0")).winsA).toBeUndefined();
  });
});

describe("the reason", () => {
  const player = (short: string, overall: number, hard = overall, rank: number | null = null) => {
    const r = newRatings();
    r.overall.elo = overall;
    r.hard.elo = hard;
    return { short, ratings: r, rank };
  };
  const why = (a: ReturnType<typeof player>, b: ReturnType<typeof player>, chanceA: number) => whyOf({ a, b, chanceA, surface: "hard" });

  it("says only what the numbers back", () => {
    expect(why(player("Ace", 2000), player("Lob", 1600), 85)).toBe("Ace rates far higher on hard courts and overall.");
    expect(why(player("Ace", 1700, 1700, 40), player("Lob", 1800, 1800, 12), 40)).toBe("Lob has the better rating on hard courts and overall.");
    expect(why(player("Ace", 1900, 1900, 40), player("Lob", 1800, 1800, 12), 60)).toBe("Ace is ranked 40 to Lob’s 12, but has the better rating.");
    expect(why(player("Ace", 1780, 1900), player("Lob", 1800), 60)).toBe("Lob rates higher overall, but Ace is better on hard courts.");
    expect(why(player("Ace", 1900, 1790), player("Lob", 1800), 57)).toBe("Lob rates higher on hard courts, but Ace is better overall.");
    expect(why(player("Ace", 1801), player("Lob", 1800), 50)).toBe("Almost level on rating, so this could go either way.");
  });
});
