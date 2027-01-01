import { beforeEach, describe, expect, it, vi } from "vitest";
import { leaderboard } from "@/lib/leaderboard/board";
import { weekOf } from "@/lib/leaderboard/period";
import { outcomeOf } from "@/lib/takes/outcome";
import { fanTakes, streakOf, takesSince } from "@/lib/takes/server";
import { streaks } from "@/lib/takes/streak";
import { addFan, addMatch, addPick, emptyTables, testDb } from "./helpers/db";

vi.mock("@/db", async () => ({ db: () => testDb }));
vi.mock("@/lib/account/session", () => ({ currentFan: async () => undefined }));

const FRI = "2027-01-22";
beforeEach(emptyTables);

describe("the leaderboard", () => {
  beforeEach(async () => {
    // The favourite won the first, the 20% underdog won the second, the third is still open.
    await addMatch("fav", { day: FRI, position: 1, chanceA: 80, winner: "a", inHours: -6 });
    await addMatch("upset", { day: FRI, position: 2, chanceA: 80, winner: "b", inHours: -4 });
    await addMatch("later", { day: FRI, position: 3 });
    await addMatch("extra", { chanceA: 10, winner: "a", inHours: -4 });
    await addFan("u1", { fanName: "underdog" });
    await addFan("u2", { fanName: "chalk" });
    await addFan("u3", { fanName: "shy", onLeaderboard: false });
    await addFan("g", { guest: true });
    for (const [fan, side] of [["u1", "b"], ["u2", "a"], ["u3", "b"], ["g", "b"]] as const) {
      await addPick(fan, "fav", "a", FRI);
      await addPick(fan, "upset", side, FRI);
      await addPick(fan, "later", "a", FRI);
      await addPick(fan, "extra", "a", FRI);
    }
  });

  it("adds up settled Daily Takes picks only, and lists only fans who agreed to it", async () => {
    const board = await leaderboard("week");
    expect(board).toMatchObject({ from: "2027-01-18", to: "2027-01-24", fans: 2, model: { right: 1, of: 2, points: 63 }, aheadOfModel: 50 });
    expect(board!.top).toEqual([
      { rank: 1, fanName: "underdog", you: false, right: 2, of: 2, points: 313, best: { picked: "upsetB", over: "upsetA", points: 250 } },
      { rank: 2, fanName: "chalk", you: false, right: 1, of: 2, points: 63, best: { picked: "favA", over: "favB", points: 63 } },
    ]);
  });

  it("tells a guest which place they would take, without listing them", async () => {
    const board = await leaderboard("week", "g");
    expect(board!.you).toMatchObject({ rank: 1, fanName: "You", points: 313 });
    expect(board!.around).toHaveLength(1);
    expect(board!.top.map((row) => row.fanName)).toEqual(["underdog", "chalk"]);
  });

  it("gives fans who are level the same rank, and shows the fans around a visitor below the top", async () => {
    for (let i = 0; i < 14; i++) {
      await addFan(`x${i}`, { fanName: `level_${String(i).padStart(2, "0")}` });
      await addPick(`x${i}`, "fav", "a", FRI);
    }
    const board = await leaderboard("week", "x12");
    expect(board!.fans).toBe(16);
    expect(board!.top).toHaveLength(10);
    expect(board!.top.slice(1).every((row) => row.rank === 2)).toBe(true);
    expect(board!.around.map((row) => row.fanName)).toEqual(["level_11", "level_12", "level_13"]);
    const edge = await leaderboard("week", "x8");
    expect(edge!.around.map((row) => row.fanName)).toEqual(["level_08", "level_09"]);
    expect((await leaderboard("week", "x3"))!.around).toEqual([]);
  });

  it("keeps last week's board until the new week's first match starts", async () => {
    await addMatch("monday", { day: "2027-01-25", inHours: 12 });
    expect((await leaderboard("week"))!.from).toBe("2027-01-18");
  });

  it("offers the slam only while one is on, across weeks", async () => {
    expect((await leaderboard("slam"))!.period).toBe("week");
    await emptyTables();
    await addMatch("r1", { day: "2027-01-19", chanceA: 50, winner: "a", inHours: -80, tournament: "Australian Open", slam: true });
    await addMatch("r4", { day: "2027-01-25", chanceA: 50, winner: "a", inHours: -5, tournament: "Australian Open", slam: true });
    await addFan("u1", { fanName: "underdog" });
    await addPick("u1", "r1", "a", "2027-01-19");
    await addPick("u1", "r4", "a", "2027-01-25");
    expect(await leaderboard("slam")).toMatchObject({ period: "slam", slam: "Australian Open", top: [{ points: 200 }] });
    expect(await leaderboard("week")).toMatchObject({ period: "week", slam: "Australian Open", top: [{ points: 100 }] });
  });

  it("is missing before any Daily Takes have started", async () => {
    await emptyTables();
    expect(await leaderboard("week")).toBeUndefined();
  });
});

describe("weeks", () => {
  it("run from Monday to Sunday, also across a year", () => {
    expect(weekOf("2027-01-18")).toEqual({ from: "2027-01-18", to: "2027-01-24" });
    expect(weekOf("2027-01-24")).toEqual({ from: "2027-01-18", to: "2027-01-24" });
    expect(weekOf("2027-01-01")).toEqual({ from: "2026-12-28", to: "2027-01-03" });
  });
});

describe("streaks", () => {
  const days = ["1", "2", "3", "5", "6"].map((d) => `2027-01-0${d}`);
  const run = (picked: string[], open: string[] = []) => streaks(days, new Set(picked.map((d) => `2027-01-0${d}`)), new Set(open.map((d) => `2027-01-0${d}`)));

  it("skip days without matches and break on a missed day", () => {
    expect(run(["1", "2", "3", "5", "6"])).toEqual({ current: 5, best: 5 });
    expect(run(["1", "2", "3", "6"])).toEqual({ current: 1, best: 3 });
    expect(run(["1", "2"])).toEqual({ current: 0, best: 2 });
  });

  it("are not broken by a day that still takes picks", () => {
    expect(run(["2", "3", "5"], ["6"])).toEqual({ current: 3, best: 3 });
  });

  it("count wrong picks from the stored days too", async () => {
    await addMatch("m1", { day: "2027-01-21", winner: "a", inHours: -30 });
    await addMatch("m2", { day: FRI });
    await addFan("fan");
    await addPick("fan", "m1", "b", "2027-01-21");
    expect(await streakOf("fan")).toEqual({ current: 1, best: 1, marks: [{ day: "2027-01-21", state: "picked" }, { day: FRI, state: "open" }] });
  });
});

describe("reading picks back", () => {
  beforeEach(async () => {
    await addMatch("done", { day: FRI, chanceA: 80, winner: "b", inHours: -5 });
    await addMatch("open", { day: FRI, position: 2, inHours: null });
    for (const [fan, side] of [["u1", "a"], ["u2", "b"], ["u3", "b"]] as const) {
      await addFan(fan);
      await addPick(fan, "done", side, FRI);
      await addPick(fan, "open", side, FRI);
    }
  });

  it("shows how fans split only once picks are locked", async () => {
    expect(await fanTakes(["done", "open"])).toEqual({ done: { a: 1, b: 2 } });
  });

  it("gives each pick with its match, players and result", async () => {
    const takes = await takesSince("u2", FRI);
    expect(takes.map((take) => [take.match.id, take.side, take.inEight])).toEqual([["done", "b", true], ["open", "b", true]]);
    expect(takes[0].match).toMatchObject({ tour: "WTA", chanceA: 80, b: { short: "doneB" }, outcome: { kind: "completed", winner: "b" } });
    expect(await takesSince("u2", "2027-01-23")).toEqual([]);
  });
});

describe("how a stored match ended", () => {
  it("counts only complete sets in a retirement", () => {
    const retired = (sets: { a: number; b: number; tiebreak?: number }[]) => outcomeOf({ status: "retired", winner: "a", sets });
    expect(retired([{ a: 5, b: 4 }])).toMatchObject({ setsCompleted: 0 });
    expect(retired([{ a: 6, b: 6 }])).toMatchObject({ setsCompleted: 0 });
    expect(retired([{ a: 7, b: 6, tiebreak: 4 }, { a: 2, b: 0 }])).toEqual({ kind: "retired", winner: "a", score: "7-6(4) 2-0 RET", setsCompleted: 1 });
  });

  it("voids a cancelled match and leaves an unfinished one open", () => {
    expect(outcomeOf({ status: "cancelled", winner: null, sets: [] })).toMatchObject({ kind: "walkover" });
    expect(outcomeOf({ status: "in_progress", winner: null, sets: [] })).toBeUndefined();
  });
});
