import { describe, expect, it } from "vitest";
import { takeFeedback } from "@/lib/take-text";
import type { BoardMatch } from "@/lib/types";

const match = (chanceA: number, outcome?: BoardMatch["outcome"]) => ({ id: "m", chanceA, outcome }) as BoardMatch;

describe("the answer to a pick", () => {
  it("shows what both sides are worth before a pick", () => {
    expect(takeFeedback(match(56), undefined, "open").points).toMatchObject({ amount: "89 or 114" });
    expect(takeFeedback(match(50), undefined, "open").points).toMatchObject({ amount: "100", more: "either way" });
  });

  it("names the kind of take and its points", () => {
    expect(takeFeedback(match(56), "a", "open")).toMatchObject({ title: "With the model", points: { amount: "89" } });
    expect(takeFeedback(match(56), "b", "playing")).toMatchObject({ title: "Hot Take", points: { amount: "114" } });
    expect(takeFeedback(match(50), "a", "locked").title).toBe("Coin flip");
  });

  it("gives the points earned once the match is over, and none for a void one", () => {
    expect(takeFeedback(match(56, { winner: "b", kind: "completed", score: "6–4 6–4" }), "b", "over")).toMatchObject({ result: "right", title: "Hot Take", points: { amount: "114" } });
    expect(takeFeedback(match(56, { winner: "b", kind: "completed", score: "6–4 6–4" }), "a", "over").points?.amount).toBe("0");
    expect(takeFeedback(match(56, { winner: "b", kind: "walkover" }), "a", "over")).toMatchObject({ result: "void", points: undefined });
  });

  it("offers no points once picks are closed without one", () => {
    expect(takeFeedback(match(56), undefined, "locked").points).toBeUndefined();
  });
});
