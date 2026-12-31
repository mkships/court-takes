import { describe, expect, it } from "vitest";
import { isHotTake, modelPick, pointsFor, settle, tally } from "@/lib/scoring";
import type { BoardMatch, Outcome } from "@/lib/types";

const match = (chanceA: number, outcome?: Outcome): BoardMatch => ({
  id: `m${chanceA}`,
  tour: "WTA",
  round: "Round 3",
  bestOf: 3,
  a: { id: "a", name: "A", short: "A" },
  b: { id: "b", name: "B", short: "B" },
  chanceA,
  why: "",
  outcome,
});

describe("Hot Takes", () => {
  it("are picks against the favourite, and a 50-50 match has none", () => {
    expect(isHotTake(match(80), "b")).toBe(true);
    expect(isHotTake(match(80), "a")).toBe(false);
    expect(isHotTake(match(50), "a") || isHotTake(match(50), "b")).toBe(false);
  });
});

describe("points", () => {
  it("pays 50 divided by the model's chance", () => {
    expect(pointsFor(80)).toBe(63);
    expect(pointsFor(20)).toBe(250);
    expect(pointsFor(50)).toBe(100);
  });

  it("uses the chance of the player who was picked", () => {
    const upset = match(80, { kind: "completed", winner: "b", score: "7-5 6-4" });
    expect(settle(upset, "b")).toEqual({ result: "right", points: 250 });
    expect(settle(upset, "a")).toEqual({ result: "wrong", points: 0 });
  });
});

describe("matches that did not finish", () => {
  it("voids a walkover, whoever was picked", () => {
    const walkover = match(40, { kind: "walkover", winner: "a" });
    expect(settle(walkover, "a").result).toBe("void");
    expect(settle(walkover, "b").result).toBe("void");
  });

  it("counts a retirement only after a completed set", () => {
    expect(settle(match(60, { kind: "retired", winner: "a", score: "4-1 RET", setsCompleted: 0 }), "a").result).toBe("void");
    expect(settle(match(60, { kind: "retired", winner: "a", score: "6-1 2-0 RET", setsCompleted: 1 }), "a").result).toBe("right");
  });
});

describe("tally", () => {
  it("leaves void, pending and missing picks out of the total", () => {
    const board = [
      match(80, { kind: "completed", winner: "a", score: "6-1 6-1" }),
      match(30, { kind: "completed", winner: "b", score: "6-1 6-1" }),
      match(55, { kind: "walkover", winner: "a" }),
      match(60),
    ];
    expect(tally(board, () => "a")).toEqual({ right: 1, of: 2, points: 63 });
    expect(tally(board, modelPick)).toEqual({ right: 2, of: 2, points: 63 + 71 });
    expect(tally(board, () => undefined)).toEqual({ right: 0, of: 0, points: 0 });
  });
});
