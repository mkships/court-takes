import { describe, expect, it } from "vitest";
import { modelCall, picksTitle, takeFeedback } from "@/lib/take-text";
import type { BoardMatch } from "@/lib/types";

const match = (chanceA: number, outcome?: BoardMatch["outcome"]) => ({ id: "m", chanceA, outcome, a: { short: "Musetti" }, b: { short: "Macháč" } }) as BoardMatch;

describe("the answer to a pick", () => {
  it("says what to do before a pick", () => {
    expect(takeFeedback(match(56), undefined, "open")).toMatchObject({ title: "Pick who wins", says: "Tap a player on the court. The underdog earns more points." });
    expect(takeFeedback(match(50), undefined, "open").says).toContain("either one earns 100 points");
  });

  it("names the kind of take and what it means", () => {
    expect(takeFeedback(match(56), "a", "open")).toMatchObject({ title: "With CourtTake AI", says: "CourtTake AI’s favourite too, so a win earns less." });
    expect(takeFeedback(match(56), "b", "playing")).toMatchObject({ title: "Hot Take", says: "Against CourtTake AI’s favourite, so a win earns more." });
    expect(takeFeedback(match(50), "a", "locked").title).toBe("Coin flip");
  });

  it("gives the points earned once the match is over, and none for a void one", () => {
    expect(takeFeedback(match(56, { winner: "b", kind: "completed", score: "6–4 6–4" }), "b", "over")).toMatchObject({ result: "right", title: "114 points for you", says: "Macháč won 6–4 6–4. CourtTake AI had Musetti at 56%.", kind: "Your pick was a Hot Take." });
    expect(takeFeedback(match(56, { winner: "b", kind: "completed", score: "6–4 6–4" }), "a", "over").title).toBe("No points this time");
    expect(takeFeedback(match(56, { winner: "b", kind: "walkover" }), "a", "over")).toMatchObject({ result: "void", title: "This one doesn’t count", kind: undefined });
  });

  it("says so once picks are closed without one", () => {
    expect(takeFeedback(match(56), undefined, "locked").title).toBe("Picks are closed");
    expect(takeFeedback(match(56, { winner: "a", kind: "completed", score: "6–4 6–4" }), undefined, "over")).toMatchObject({ title: "You didn’t pick this one", says: "Musetti won 6–4 6–4. CourtTake AI had Musetti at 56%." });
  });
});

describe("the list of picks", () => {
  it("never says the takes are in while a match still needs one", () => {
    expect(picksTitle({ total: 5, picked: 0, left: 1, done: false })).toBe("1 still to pick");
  });

  it("says how many takes are in when other matches closed without one", () => {
    expect(picksTitle({ total: 5, picked: 1, left: 0, done: false })).toBe("Your one take is in");
    expect(picksTitle({ total: 5, picked: 3, left: 0, done: false })).toBe("Your three takes are in");
    expect(picksTitle({ total: 8, picked: 8, left: 0, done: false })).toBe("All eight are in");
    expect(picksTitle({ total: 5, picked: 0, left: 0, done: false })).toBe("Picks are closed");
  });
});

describe("who the model had", () => {
  const players = { a: { short: "Chwalinska" }, b: { short: "Bencic" } } as BoardMatch;
  it("names the favourite and the chance", () => {
    expect(modelCall({ ...players, chanceA: 47 })).toBe("CourtTake AI had Bencic at 53%.");
    expect(modelCall({ ...players, chanceA: 50 })).toBe("CourtTake AI had it at 50–50.");
  });
});
