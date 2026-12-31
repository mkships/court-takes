import { describe, expect, it } from "vitest";
import type { Result, Serving } from "@/lib/players/results";
import type { Surface } from "@/lib/types";
import { percentFor, type Matchup, type Pick } from "@/lib/what-if/matchup";
import { caseFor, caseRows, meetingsFrom, versionFacts, type Facts } from "@/lib/what-if/why";

const pick = (name: string, elo: number, label = "2017"): Pick => {
  const years = { from: 2017, to: 2017 };
  const era = { id: `atp-${name}-${label.startsWith("Peak") ? "peak" : label.toLowerCase()}`, label, ratings: { overall: elo, hard: elo, clay: elo, grass: elo }, ...(label !== "Now" && { years }) };
  return { player: { id: `atp-${name}`, tour: "ATP", name, short: name, eras: [era] }, era };
};
/** A match where the server won `share` of 100 serve points. */
const serving = (share: number): Serving => ({ aces: 0, doubleFaults: 0, points: 100, firstIn: 60, firstWon: share - 20, secondWon: 20, breaksFaced: 0, breaksSaved: 0 });
const result = (winner: string, loser: string, more: Partial<Result> = {}): Result => ({
  tour: "ATP", date: "2017-06-01", season: 2017, event: "Halle", level: "tour", round: "R32", surface: "grass", winner, loser,
  winnerRank: 20, loserRank: 20, score: "6-4 6-4", walkover: false, winnerServing: null, loserServing: null, ...more,
});
const times = (n: number, make: (i: number) => Result) => Array.from({ length: n }, (_, i) => make(i));
const usual = { 2017: { all: { points: 1000, won: 640 }, grass: { points: 1000, won: 660 } } };

const roger = "atp-Federer";
const carlos = "atp-Alcaraz";
const rogers = [
  ...times(12, () => result(roger, "x", { winnerServing: serving(72), loserServing: serving(62), loserRank: 5 })),
  result(roger, "x", { event: "Wimbledon", level: "slam", round: "F", score: "7-6(3) 6-4 6-4" }),
  result("x", roger, { surface: "clay" }),
  result("x", roger, { walkover: true }),
];
const carlosHas = [...times(8, () => result(carlos, "y", { winnerServing: serving(67), loserServing: serving(66), loserRank: 5 })), ...times(5, () => result("y", carlos, { winnerRank: 5 }))];

const facts = (a = rogers, b = carlosHas, met: Result[] = []): Facts => ({
  versions: { [`${roger}-2017`]: versionFacts(a, a, roger, usual), [`${carlos}-2017`]: versionFacts(b, b, carlos, usual) },
  meetings: meetingsFrom(met, roger, carlos),
});
const match = (surface: Surface = "grass", a = pick("Federer", 2400), b = pick("Alcaraz", 2300)): Matchup => ({ a, b, surface, bestOf: 5 });

describe("the facts of a version", () => {
  const f = versionFacts(rogers, rogers, roger, usual);
  it("count what was played and leave out walkovers", () => {
    expect(f.courts.all).toMatchObject({ won: 13, lost: 1 });
    expect(f.courts.clay).toMatchObject({ won: 0, lost: 1 });
    expect(f.topTen).toEqual({ won: 12, lost: 0 });
    expect(f.tiebreaks).toEqual({ won: 1, lost: 0 });
    expect(f.slams).toEqual(["Wimbledon"]);
    expect(f.soFar.grass).toEqual({ won: 13, lost: 0, slams: ["Wimbledon"] });
  });
  it("give every spelling of a slam its trophy", () => {
    const won = ["Australian Chps.", "Australian Open-2", "Us Open", "US Open", "Roland Garros"].map((event) => result(roger, "x", { event, level: "slam", round: "F" }));
    expect(versionFacts(won, won, roger, usual).slams).toEqual(["Australian Open", "Australian Open", "US Open", "US Open", "Roland Garros"]);
  });
  it("set serve and return beside the tour of the time", () => {
    expect(f.courts.grass.serve).toEqual({ won: 72, tour: 66 });
    expect(f.courts.grass.back).toEqual({ won: 38, tour: 34 });
    expect(f.courts.clay.serve).toBeUndefined();
    expect(versionFacts(rogers, rogers, roger, {}).courts.grass.serve).toBeUndefined();
  });
});

describe("the case for each player", () => {
  it("uses the chance on the page and names the reasons", () => {
    const why = caseFor(match(), facts());
    const chance = percentFor(match());
    expect(why.title).toBe(`Why Federer wins this ${chance}% of the time`);
    expect(why.lead).toContain(`wins about ${chance}.`);
    expect(why.points.a.map((p) => p.claim)).toContain("Nobody beat Federer on grass.");
    expect(why.points.a.find((p) => p.claim.includes("grass."))!.proof).toBe("Won all 13 matches there in 2017. Alcaraz won 8 of 13.");
    expect(why.points.a.length).toBeLessThanOrEqual(4);
    expect(why.rows.map((r) => r.label)).toEqual(caseRows("grass"));
    expect(why.rows.find((r) => r.label === "Serve points won")).toEqual({ label: "Serve points won", a: "72% (+6)", b: "67% (+1)", better: "a", bars: { a: 0.72, b: 0.67 } });
  });

  it("draws the numbers it says, from each player's side", () => {
    const why = caseFor(match(), facts());
    expect(why.points.a.find((p) => p.claim === "Nobody beat Federer on grass.")!.figure).toEqual({ unit: "share", mine: 100, theirs: 62 });
    const champion = facts([...rogers, ...times(3, () => result(roger, "x", { event: "Wimbledon", level: "slam", round: "F" }))]);
    expect(caseFor(match(), champion).points.a.find((p) => p.claim.includes("slams on grass"))!.figure).toEqual({ unit: "slams", mine: ["Wimbledon", "Wimbledon", "Wimbledon", "Wimbledon"], theirs: [] });
    const met = [...times(5, () => result(carlos, roger)), result(roger, carlos)];
    expect(caseFor(match(), facts(rogers, carlosHas, met)).points.b.find((p) => p.claim.includes("rivalry"))!.figure).toEqual({ unit: "count", mine: 5, theirs: 1 });
    for (const row of why.rows) for (const bar of [row.bars!.a, row.bars!.b]) expect(bar >= 0 && bar <= 1).toBe(true);
  });

  it("gives the underdog what is level, and never the same to both", () => {
    const same = facts(rogers, rogers.map((r) => ({ ...r, winner: r.winner === roger ? carlos : r.winner, loser: r.loser === roger ? carlos : r.loser })));
    const { a, b } = caseFor(match(), same).points;
    expect(b.length).toBe(2);
    expect(b[0].claim).toMatch(/^Alcaraz(’s)? .*just as|as well|as good/);
    expect(a.map((p) => p.claim.replace("Federer", "Alcaraz"))).not.toEqual(expect.arrayContaining([b[0].claim]));
  });

  it("tells the real head-to-head on this court, from each side", () => {
    const met = [...times(5, () => result(carlos, roger)), result(roger, carlos), ...times(3, () => result(roger, carlos, { surface: "hard" }))];
    const point = caseFor(match(), facts(rogers, carlosHas, met)).points.b.find((p) => p.claim.includes("rivalry"))!;
    expect(point.claim).toBe("Alcaraz won the real rivalry on grass.");
    expect(point.proof).toContain("They really met 6 times on grass, and it ended 5–1 for Alcaraz. On all courts it was 5–4.");
    const close = [...times(2, () => result(carlos, roger)), ...times(2, () => result(roger, carlos))];
    const level = caseFor(match(), facts(rogers, rogers, close)).points.b.find((p) => p.claim.includes("rivalry"));
    if (level) expect(level.proof).toContain("it ended 2–2.");
  });

  it("always says something about the rivalry", () => {
    expect(caseFor(match(), facts()).lead).toContain("They never met for real.");
    expect(caseFor(match(), facts(rogers, carlosHas, [result(carlos, roger)])).lead).toContain("For real they met once, and it ended 1–0 for Alcaraz.");
  });

  it("does not date a peak to the end of a year", () => {
    const f = facts();
    f.versions[`${roger}-peak`] = f.versions[`${roger}-2017`];
    const { a } = caseFor(match("grass", pick("Federer", 2400, "Peak, 2016–17")), f).points;
    expect(a.map((p) => p.proof).join(" ")).toMatch(/by the end of that peak/);
    expect(a.map((p) => p.proof).join(" ")).not.toMatch(/by the end of 2017/);
  });

  it("still has something to say without facts, and when they are level", () => {
    const none = caseFor(match(), undefined);
    expect([none.points.a.length, none.points.b.length, none.rows.length]).toEqual([1, 1, 0]);
    const level = caseFor(match("grass", pick("Federer", 2300)), facts());
    expect(level.title).toBe("Why Federer and Alcaraz are level");
    expect(level.lead).not.toMatch(/undefined|biggest reason/);
  });
});
