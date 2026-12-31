import { describe, expect, it } from "vitest";
import { chooseEight, type Candidate } from "@/lib/daily-eight";
import type { Tour } from "@/lib/types";

const candidate = (tour: Tour, n: number, chanceA: number, rank: number): Candidate => ({
  match: { id: `${tour}-${n}`, tour, round: "R32", bestOf: 3, a: { id: "a", name: "A", short: "A" }, b: { id: "b", name: "B", short: "B" }, chanceA, why: "" },
  ranks: [rank, rank],
});
const many = (tour: Tour, n: number) => Array.from({ length: n }, (_, i) => candidate(tour, i, 50 + i, 10 + i));

describe("chooseEight", () => {
  it("takes four from each tour, and the tours take turns", () => {
    const tours = chooseEight([...many("ATP", 10), ...many("WTA", 10)]).map((m) => m.tour);
    expect(tours).toEqual(["ATP", "WTA", "ATP", "WTA", "ATP", "WTA", "ATP", "WTA"]);
  });

  it("fills up from the other tour when one is short", () => {
    const eight = chooseEight([...many("ATP", 2), ...many("WTA", 10)]);
    expect(eight).toHaveLength(8);
    expect(eight.filter((m) => m.tour === "ATP")).toHaveLength(2);
  });

  it("takes every match on a short day", () => {
    expect(chooseEight([...many("ATP", 2), ...many("WTA", 1)])).toHaveLength(3);
    expect(chooseEight([])).toEqual([]);
  });

  it("prefers a close match between top players", () => {
    const [first] = chooseEight([candidate("ATP", 1, 95, 3), candidate("ATP", 2, 52, 5), candidate("ATP", 3, 50, 120)]);
    expect(first.id).toBe("ATP-2");
  });
});
