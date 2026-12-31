import { describe, expect, it } from "vitest";
import { asPercent, bestOfFiveFrom, newRatings, rateMatch, winChance, type PlayerRatings } from "@/lib/elo";

const rated = (overall: number, hard = overall): PlayerRatings => ({
  ...newRatings(),
  overall: { elo: overall, matches: 100 },
  hard: { elo: hard, matches: 60 },
});

describe("rateMatch", () => {
  it("moves two new players by the same amount in opposite directions", () => {
    const [w, l] = [newRatings().overall, newRatings().overall];
    rateMatch(w, l, false);
    expect(w.elo - 1500).toBeCloseTo(1500 - l.elo);
    expect(w.elo).toBeCloseTo(1500 + (250 / 5 ** 0.4) * 0.5);
    expect([w.matches, l.matches]).toEqual([1, 1]);
  });

  it("counts Grand Slams for a tenth more", () => {
    const tour = newRatings().overall;
    const slam = newRatings().overall;
    rateMatch(tour, newRatings().overall, false);
    rateMatch(slam, newRatings().overall, true);
    expect((slam.elo - 1500) / (tour.elo - 1500)).toBeCloseTo(1.1);
  });
});

describe("winChance", () => {
  const men3 = { tour: "ATP", surface: "hard", bestOf: 3 } as const;

  it("is even for equal ratings and sums to one", () => {
    expect(winChance(rated(1900), rated(1900), men3)).toBe(0.5);
    expect(winChance(rated(2000), rated(1850), men3) + winChance(rated(1850), rated(2000), men3)).toBeCloseTo(1);
  });

  it("helps the favourite more over five sets, for both tours", () => {
    for (const tour of ["ATP", "WTA"] as const) {
      const three = winChance(rated(2000), rated(1850), { tour, surface: "hard", bestOf: 3 });
      const five = winChance(rated(2000), rated(1850), { tour, surface: "hard", bestOf: 5 });
      expect(five).toBeGreaterThan(three);
    }
  });

  it("weighs the surface as much as the overall rating", () => {
    expect(winChance(rated(1900, 2100), rated(1900, 1900), men3)).toBeCloseTo(winChance(rated(2000), rated(1900), men3));
  });
});

it("turns best of 3 into best of 5", () => {
  expect(bestOfFiveFrom(0.5)).toBeCloseTo(0.5);
  // A set chance of 0.6 wins 64.8% of best of 3 and 68.256% of best of 5.
  expect(bestOfFiveFrom(0.648)).toBeCloseTo(0.68256);
});

it("never shows 0 or 100 per cent", () => {
  expect(asPercent(0.999)).toBe(99);
  expect(asPercent(0.0001)).toBe(1);
});
