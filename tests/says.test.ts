import { describe, expect, it } from "vitest";
import practice from "@/data/practice-day.json";
import { whyOf } from "@/lib/predict/why";
import type { MatchStats } from "@/lib/preview/facts";
import { saysOf } from "@/lib/preview/says";
import { aiReason, reasonsThen, type AiReason } from "@/lib/takes/reasons";

const player = (short: string, wins: number, serve: number) => ({
  id: short, name: short, short, recent: Array.from({ length: 10 }, (_, i) => i < wins), serve: { pct: serve, matches: 20 }, return: { pct: 40, matches: 20 },
});
/** Kym is the favourite and serves better. Ana has the better form and leads their meetings. */
const stats: MatchStats = {
  matchId: "m", tour: "WTA", event: "Test Open", round: "Round 1", surface: "clay", bestOf: 3, startsAt: "2027-01-22T04:00:00Z", statsTo: "2027-01-20",
  a: player("Kym", 4, 64), b: player("Ana", 8, 58), chance: { hard: 52, clay: 62, grass: 64 },
  meetings: [{ year: 2026, event: "Rome", surface: "clay", winner: "b", score: "6–3 6–2" }],
};
const says = (facts: string[], text = "A line.", why: string | null = null) => saysOf({ stats, take: { line: { text, facts }, favourite: [], underdog: [] } }, why);

describe("what CourtTake AI's reason rests on", () => {
  it("takes only the facts of the line that speak for the favourite", () => {
    expect(says(["serve"])).toEqual(["serve"]);
    expect(says(["form", "serve"])).toEqual(["serve"]);
    expect(says(["form"])).toEqual([]);
    expect(says(["h2h", "last_meeting"])).toEqual([]);
    expect(says(["return"])).toEqual([]);
    expect(says(["chance", "rank_a", "unknown"])).toEqual([]);
  });

  it("calls it the surface only where this court suits the favourite better", () => {
    expect(says(["chance_hard"])).toEqual(["surface"]);
    expect(says(["chance_grass"])).toEqual([]);
  });

  it("reads the prediction's own sentence when that is the one on the page", () => {
    const rated = (overall: number, clay: number) => ({ overall: { elo: overall, matches: 50 }, hard: { elo: overall, matches: 50 }, clay: { elo: clay, matches: 50 }, grass: { elo: overall, matches: 50 } });
    const why = (a: [number, number], b: [number, number]) => whyOf({ a: { short: "Kym", ratings: rated(...a), rank: null }, b: { short: "Ana", ratings: rated(...b), rank: null }, chanceA: 62, surface: "clay" });
    expect(says(["chance"], "The model leans Kym.", why([2000, 2100], [1950, 1950]))).toEqual(["surface"]);
    expect(saysOf(null, why([1900, 2100], [1950, 1950]))).toEqual(["surface"]);
    expect(saysOf(null, why([2100, 1950], [1950, 1950]))).toEqual([]);
    expect(saysOf(null, why([2100, 2000], [1950, 1950]))).toEqual([]);
    expect(saysOf(null, why([2000, 2000], [1950, 1950]))).toEqual([]);
  });
});

describe("the answer to a fan's reason", () => {
  const match = (chanceA: number, list?: AiReason[]) => ({ chanceA, says: list, a: stats.a, b: stats.b });

  it("names the player only when the two disagree on who wins", () => {
    expect(aiReason(match(62, ["serve"]), "a")).toEqual({ says: "Serve" });
    expect(aiReason(match(62, ["serve", "return"]), "b")).toEqual({ says: "Serve and return", for: "Kym" });
    expect(aiReason(match(38, ["record"]), "b")).toEqual({ says: "The record here" });
  });

  it("claims no reason where there is none", () => {
    expect(aiReason(match(62, []), "b")).toEqual({ says: "The ratings", for: "Kym" });
    expect(aiReason(match(50, ["serve"]), "a")).toEqual({ says: "Can’t split them" });
    expect(aiReason(match(62), "a")).toBeUndefined();
  });

  it("looks back in one sentence", () => {
    expect(reasonsThen(match(62, ["serve"]), "b", "form")).toBe("You said form. CourtTake AI said serve, for Kym.");
    expect(reasonsThen(match(50, []), "b", "gut")).toBe("You said gut feeling. CourtTake AI couldn’t split them.");
    expect(reasonsThen(match(62), "b", "form")).toBe("You said form.");
  });

  it("has a comparison for every practice match", () => {
    for (const m of practice.matches) expect(Array.isArray(m.says)).toBe(true);
  });
});
