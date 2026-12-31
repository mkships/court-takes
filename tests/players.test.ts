import { describe, expect, it } from "vitest";
import { meetingLines, splits } from "@/lib/h2h/compare";
import { playerLines, type Standings } from "@/lib/players/lines";
import { ageOn, againstTop, decided, lastYear, rates, rivals, setsOf, showScore, slamYears, tally, titles, type Rates, type Result, type Serving } from "@/lib/players/results";

const result = (winner: string, loser: string, more: Partial<Result> = {}): Result => ({
  tour: "WTA", date: "2026-05-01", season: 2026, event: "Madrid", level: "masters", round: "R16", surface: "clay",
  winner, loser, winnerRank: null, loserRank: null, score: "6-4 6-4", walkover: false, winnerServing: null, loserServing: null, ...more,
});
const many = (n: number, winner: string, loser: string, more: Partial<Result> = {}) => Array.from({ length: n }, () => result(winner, loser, more));
const serving = (points: number, firstIn: number, firstWon: number, secondWon: number, breaksFaced = 0, breaksSaved = 0): Serving => ({ aces: 2, doubleFaults: 1, points, firstIn, firstWon, secondWon, breaksFaced, breaksSaved });

describe("counting results", () => {
  it("leaves walkovers out of the record", () => {
    expect(tally([result("a", "b"), result("b", "a"), result("a", "b", { walkover: true, score: "W/O" })], "a")).toEqual({ won: 1, lost: 1 });
  });

  it("counts finals won as titles, except in team events", () => {
    const finals = [
      result("a", "b", { round: "F" }),
      result("a", "b", { round: "F", event: "United Cup", level: "tour" }),
      result("a", "b", { round: "F", event: "Davis Cup", level: "team" }),
      result("a", "b", { round: "F", event: "Masters Cup", level: "finals" }),
      result("b", "a", { round: "F" }),
    ];
    expect(titles(finals, "a").map((r) => r.event)).toEqual(["Madrid", "Masters Cup"]);
  });

  it("keeps 52 weeks and nothing after the day", () => {
    const list = ["2026-11-02", "2025-11-10", "2025-10-20", "2026-12-01"].map((date) => result("a", "b", { date }));
    expect(lastYear(list, "2026-11-02").map((r) => r.date)).toEqual(["2026-11-02", "2025-11-10"]);
  });

  it("works out serve and return from both sides of the net", () => {
    const r = result("a", "b", { winnerServing: serving(100, 60, 45, 20, 5, 4), loserServing: serving(80, 50, 30, 10, 8, 5) });
    expect(rates([r, result("a", "b")], "a")).toMatchObject({ matches: 1, serveWon: 65, firstIn: 60, firstWon: 75, secondWon: 50, breaksSaved: 80, returnWon: 50, breaksMade: 37.5 });
    expect(rates([r], "b")).toMatchObject({ serveWon: 50, returnWon: 35 });
    expect(rates([], "a").serveWon).toBeNull();
  });

  it("finds the furthest round at each slam", () => {
    const at = (event: string, season: number, round: string, winner = "a") => result(winner, winner === "a" ? "b" : "a", { event, season, round, level: "slam" });
    expect(slamYears([at("US Open", 2025, "R16"), at("US Open", 2025, "QF", "b"), at("Australian Open-2", 1977, "F"), at("Wimbledon", 2025, "F", "b")], "a")).toEqual([
      { season: 2025, reached: { "US Open": "QF", Wimbledon: "F" } },
      { season: 1977, reached: { "Australian Open": "W" } },
    ]);
  });

  it("orders opponents by meetings, then the latest", () => {
    const list = [result("a", "c", { date: "2026-02-01" }), result("a", "b"), result("b", "a"), result("d", "a", { date: "2026-03-01" })];
    expect(rivals(list, "a").map((r) => [r.id, r.won, r.lost])).toEqual([["b", 1, 1], ["d", 0, 1], ["c", 1, 0]]);
  });

  it("uses the opponent's ranking on the day", () => {
    expect(againstTop([result("a", "b", { winnerRank: 40, loserRank: 9 }), result("b", "a", { winnerRank: 11, loserRank: 5 }), result("a", "b")], "a", 10)).toEqual({ won: 1, lost: 0 });
  });

  it("counts a birthday from the day itself", () => {
    expect([ageOn("2002-03-03", "2026-03-02"), ageOn("2002-03-03", "2026-03-03")]).toEqual([23, 24]);
  });
});

describe("scores", () => {
  it("reads sets, tiebreaks and match tiebreaks", () => {
    expect(setsOf("7-6(5) 3-6 [10-7]")).toEqual([
      { won: true, over: true, tiebreak: true },
      { won: false, over: true, tiebreak: false },
      { won: true, over: true, tiebreak: false },
    ]);
  });

  it("knows a deciding set from a straight win and a retirement", () => {
    expect(["6-4 3-6 7-5", "6-4 3-6 6-7(4) 6-2 9-7", "6-4 6-4", "6-4 3-6 2-0 RET", "6-4 4-6 6-2 6-1"].map(decided)).toEqual([true, true, false, false, false]);
  });

  it("writes them from either side", () => {
    expect(showScore("6-4 7-6(5)")).toBe("6–4, 7–6(5)");
    expect(showScore("6-4 7-6(5)", true)).toBe("4–6, 6–7(5)");
    expect(showScore("6-3 2-0 RET")).toBe("6–3, 2–0 ret.");
    expect(showScore("UNK")).toBe("Score not recorded");
  });
});

const two = { a: { id: "a", short: "Ana" }, b: { id: "b", short: "Bea" } };
const claims = (...args: Parameters<typeof meetingLines>) => meetingLines(...args).map((l) => l.claim);

describe("head-to-head", () => {
  it("splits sets and tiebreaks by who won them, not by who won the match", () => {
    const rows = splits([result("b", "a", { score: "6-7(3) 6-4 6-2" })], "a");
    expect(rows).toContainEqual({ label: "Tiebreaks", a: 1, b: 0 });
    expect(rows).toContainEqual({ label: "Sets", a: 1, b: 2 });
    expect(rows.some((r) => r.label === "Grass")).toBe(false);
  });

  it("says so when one surface carries the lead", () => {
    const meetings = [...many(6, "a", "b"), ...many(3, "b", "a", { surface: "hard" }), result("a", "b", { surface: "hard" })];
    const [line] = meetingLines(two, meetings, null);
    expect(line).toEqual({ claim: "Take away clay and it’s Bea who leads.", proof: "Ana leads 6–0 on clay. Everywhere else, Bea leads 3–1." });
  });

  it("sets history against the model only when the model is clear", () => {
    const meetings = many(3, "a", "b");
    expect(claims(two, meetings, { hard: 40, clay: 45, grass: 38 })[0]).toBe("History says Ana. The model says Bea.");
    expect(claims(two, meetings, { hard: 49, clay: 48, grass: 38 })).toEqual(["Bea is still looking for a first win."]);
  });

  it("has nothing to say about players who have never met and rate the same", () => {
    expect(meetingLines(two, [], { hard: 50, clay: 51, grass: 49 })).toEqual([]);
  });
});

describe("a player's talking points", () => {
  const flat: Rates = { matches: 40, serveWon: 57, firstIn: 62, firstWon: 64, secondWon: 45, aces: 4, breaksSaved: 55, returnWon: 43, breaksMade: 45 };
  const at = (place: number, matches = 50) => ({ rating: 2000, matches, place });
  const standings = (overall: number, hard: number, clay: number, grass: number): Standings => ({ overall: at(overall), hard: at(hard), clay: at(clay), grass: at(grass) });
  const about = { id: "a", short: "Ana", tour: "WTA" as const, rank: 12, standings: standings(12, 12, 12, 12), results: [], rates: flat, average: flat, span: "over the last 52 weeks" };

  it("stays quiet when nothing stands out", () => expect(playerLines(about)).toEqual([]));

  it("compares the ranking with our ratings", () => {
    expect(playerLines({ ...about, rank: 27 })[0]).toEqual({ claim: "Ana is better than the ranking says.", proof: "Ranked 27, but 12th on the WTA tour by our ratings." });
  });

  it("ignores a surface with too few matches", () => {
    const thin = { ...standings(12, 12, 12, 1), grass: at(1, 4) };
    expect(playerLines({ ...about, standings: thin })).toEqual([]);
    expect(playerLines({ ...about, standings: standings(12, 30, 6, 14) })[0].claim).toBe("Clay is where Ana is most dangerous.");
  });

  it("judges serve and return against the tour, not against each other", () => {
    expect(playerLines({ ...about, rates: { ...flat, returnWon: 47 } })[0].claim).toBe("The return is Ana’s weapon.");
    expect(playerLines({ ...about, rates: { ...flat, serveWon: 62, returnWon: 48 } })[0].claim).toBe("Ana has the edge on serve and on return.");
    expect(playerLines({ ...about, rates: { ...flat, matches: 6, returnWon: 60 } })).toEqual([]);
  });
});
