import { describe, expect, it } from "vitest";
import type { DayMatch, EightDay } from "@/lib/recap/day";
import { betterTour, myRecord, provenReasons } from "@/lib/record/mine";
import { byDay, isHit, statsOf, type Take } from "@/lib/record/model";
import type { Outcome, Side, Tour } from "@/lib/types";

const won = (winner: Side): Outcome => ({ kind: "completed", winner, score: "6–4, 6–4" });
let n = 0;
const take = (chanceA: number, outcome: Outcome | null, day = "2027-01-22"): Take => ({ id: `t${++n}`, tour: "WTA", day, event: "Test Open", round: "Round 1", a: "A", b: "B", chanceA, outcome });

describe("the model's record", () => {
  it("counts every result and leaves voids out of the rate", () => {
    const stats = statsOf([take(80, won("a")), take(16, won("a")), take(55, won("a")), take(90, { kind: "walkover", winner: "b" }), take(60, null)]);
    expect(stats).toMatchObject({ right: 2, of: 3, voids: 2, expected: 73 });
    expect(stats.worst).toHaveLength(1);
    expect(stats.worst[0]).toMatchObject({ winner: "A", loser: "B", chance: 16 });
  });
  it("puts each favourite in the right group", () => {
    const { buckets } = statsOf([take(50, won("a")), take(41, won("b")), take(99, won("a")), take(1, won("b")), take(70, won("b"))]);
    expect(buckets.map((b) => [b.right, b.of, b.said])).toEqual([[2, 2, 55], [0, 0, null], [0, 1, 70], [0, 0, null], [2, 2, 99]]);
  });
  it("has nothing to say when empty", () => {
    expect(statsOf([])).toMatchObject({ right: 0, of: 0, expected: null, worst: [], firstDay: null });
  });
  it("treats an early retirement as void", () => {
    expect(isHit(take(60, { kind: "retired", winner: "b", score: "3–1", setsCompleted: 0 }))).toBeNull();
    expect(isHit(take(60, { kind: "retired", winner: "b", score: "6–1", setsCompleted: 1 }))).toBe(false);
  });
  it("lists the newest day first and the surest prediction first", () => {
    const days = byDay([take(55, won("a"), "2027-01-21"), take(60, won("a")), take(10, won("a"))]);
    expect(days.map((d) => [d.day, d.takes.map((t) => t.chanceA)])).toEqual([["2027-01-22", [10, 60]], ["2027-01-21", [55]]]);
  });
});

describe("the fan's record", () => {
  const match = (id: string, chanceA: number, outcome: Outcome | undefined, tour: Tour = "ATP"): DayMatch => ({
    id, position: 1, tour, event: "Test Open", round: "Round 1", bestOf: 3, chanceA, why: "", inPlay: false, outcome,
    a: { id: "a", name: "A", short: "A" }, b: { id: "b", name: "B", short: "B" },
  });
  const day = (day: string, matches: DayMatch[]): EightDay => ({ day, event: { name: "", city: "", surface: "hard", round: "" }, matches, updatedAt: null });

  it("compares only the matches the fan picked", () => {
    const record = myRecord(
      [day("2027-01-21", [match("m1", 80, won("b")), match("m2", 60, won("a")), match("m3", 60, undefined)]), day("2027-01-22", [match("m4", 60, won("a"))]), day("2027-01-23", [match("m5", 60, won("a"))])],
      { m1: "b", m3: "a", m4: "b" },
    );
    expect(record.mine).toEqual({ right: 1, of: 2, points: 250 });
    expect(record.model).toMatchObject({ right: 1, of: 2 });
    expect(record.days.map((d) => d.day)).toEqual(["2027-01-22", "2027-01-21"]);
    expect(record.days[1].mine).toEqual(["right", undefined, "pending"]);
    expect(record.hotTakes).toEqual({ right: 1, of: 2 });
    expect(record.best).toMatchObject({ winner: "B", chance: 20, points: 250 });
    expect(betterTour(record)).toBeNull();
  });

  it("counts each reason once it has five results, the surest first", () => {
    // Six on form with four right, five on gut with one right, four on serve. A walkover and a match to come don't count.
    const list = [..."aaaabb"].map((w, i) => ["form", `f${i}`, won(w as Side)] as const)
      .concat([..."abbbb"].map((w, i) => ["gut", `g${i}`, won(w as Side)] as never), [..."aaaa"].map((w, i) => ["serve", `s${i}`, won(w as Side)] as never))
      .concat([["serve", "void", { kind: "walkover", winner: "a" }] as never, ["serve", "later", undefined] as never]);
    const record = myRecord([day("2027-01-22", list.map(([, id, outcome]) => match(id, 60, outcome)))], Object.fromEntries(list.map(([, id]) => [id, "a"])), Object.fromEntries(list.map(([reason, id]) => [id, reason])));
    expect(record.reasons.serve).toEqual({ right: 4, of: 4 });
    expect(provenReasons(record)).toEqual([{ reason: "form", right: 4, of: 6 }, { reason: "gut", right: 1, of: 5 }]);
  });
});
