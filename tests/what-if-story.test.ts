import { describe, expect, it } from "vitest";
import type { BestOf, Side, Surface } from "@/lib/types";
import { careerYears } from "@/lib/what-if/eras";
import { playMatch, serveChancesFor } from "@/lib/what-if/match-math";
import { formatFor, outlookFor, percentFor, playedFor, type Pick, type PlayedMatchup } from "@/lib/what-if/matchup";
import { howOften, howUsual, numbersFor, reasonsFor, storyFor } from "@/lib/what-if/story";

type Levels = Pick["era"]["ratings"];
const pick = (name: string, ratings: Levels): Pick => {
  const era = { id: `atp-${name}-2017`, label: "2017", ratings };
  return { player: { id: `atp-${name}`, tour: "ATP", name, short: name, eras: [era] }, era };
};
const roger = pick("Federer", { overall: 2518, hard: 2400, clay: 2300, grass: 2290 });
const carlos = pick("Alcaraz", { overall: 2440, hard: 2300, clay: 2420, grass: 2200 });
const match = (ticket: number, bestOf: BestOf = 5, surface: Surface = "grass"): PlayedMatchup => ({ a: roger, b: carlos, surface, bestOf, ticket });
/** Many matches of six kinds. Finding the serves is the slow part, so each kind does it once. */
const many = (["hard", "clay", "grass"] as const).flatMap((surface) =>
  ([3, 5] as const).flatMap((bestOf) => {
    const outlook = outlookFor(match(0, bestOf, surface));
    const serve = serveChancesFor(outlook.winChance, 0.64, formatFor(bestOf));
    return Array.from({ length: 100 }, (_, i) => ({ m: match(i, bestOf, surface), outlook, played: playMatch(serve, formatFor(bestOf), i) }));
  }),
);

describe("the points of a match", () => {
  it("add up to its score", () => {
    for (const { played } of many) {
      const { sets, games, stats, winner } = played;
      sets.forEach((set, i) => {
        const own = games.filter((g) => g.set === i);
        expect(own.filter((g) => g.winner === "a").length).toBe(set.a);
        expect(own.filter((g) => g.winner === "b").length).toBe(set.b);
      });
      expect(stats.a.points + stats.b.points).toBe(stats.a.servePoints + stats.b.servePoints);
      for (const side of ["a", "b"] as Side[]) {
        const breaks = games.filter((g) => !g.tiebreak && g.winner === side && g.server !== side).length;
        expect(stats[side].breaks).toBe(breaks);
        expect(stats[side].breakPoints).toBeGreaterThanOrEqual(breaks);
      }
      expect(stats[winner].matchPoints).toBeGreaterThan(0);
    }
  });
});

describe("the story", () => {
  it("reads well for every kind of set", () => {
    for (const { m, played, outlook } of many) {
      const story = storyFor(m, played);
      expect(story.sets).toHaveLength(played.sets.length);
      for (const text of [story.title, story.lead, ...story.sets.map((s) => s.text), howUsual(m, played, outlook)]) {
        expect(text).not.toMatch(/undefined|NaN|\bno breaks\b| 1 times|never times/);
        expect(text).toMatch(/^[A-Z]/);
      }
    }
  });

  it("says on the ticket how often this winner wins in this many sets", () => {
    for (const { m, played, outlook } of many) {
      const lost = played.sets.length - (m.bestOf + 1) / 2;
      const score = outlook.setScores.find((s) => (played.winner === "a" ? s.a > s.b && s.b === lost : s.b > s.a && s.a === lost))!;
      expect(howOften(played, m.bestOf, outlook)).toBe(`That happens ${Math.round(score.chance * 100)} times in 100.`);
    }
    const rare = (chance: number) => {
      const { played, m, outlook } = many[0];
      return howOften(played, m.bestOf, { ...outlook, setScores: outlook.setScores.map((s) => ({ ...s, chance })) });
    };
    expect(rare(0.012)).toBe("That happens once in 100.");
    expect(rare(0.004)).toBe("That happens less than once in 100.");
  });

  it("gives a break that the winner never lost again", () => {
    for (const { m, played } of many) {
      const story = storyFor(m, played);
      for (const { games, text } of story.sets) {
        const at = /(?:counted came|serve) at (\d)–(\d)/.exec(text);
        if (!at) continue;
        const winner = games.at(-1)!.winner;
        const place = games.slice(0, Number(at[1]) + Number(at[2]));
        expect(place.filter((g) => g.winner === winner).length).toBe(Number(at[1]));
        const game = games[place.length];
        expect(game.winner).toBe(winner);
        expect(game.server).not.toBe(winner);
      }
    }
  });
});

describe("the reasons", () => {
  it("use the chances on the page", () => {
    const [level, court, length] = reasonsFor(match(1));
    expect(level.text).toContain("lead of 78");
    expect(court.text).toContain("leads by 90, 2,290 to 2,200");
    const clay = percentFor(match(1, 5, "clay"));
    expect(court.text).toContain(clay < 50 ? `at ${100 - clay}%` : `have ${clay}%`);
    expect(length.text).toContain(`have ${percentFor(match(1, 3))}%, not ${percentFor(match(1))}%`);
  });

  it("have the same rows of numbers before a match", () => {
    expect(numbersFor().map((r) => r.label)).toEqual(numbersFor(playedFor(match(5))).map((r) => r.label));
  });
});

describe("the years of a career", () => {
  it("keep a place for a year without matches", () => {
    const era = (year: number, elo: number) => ({ id: `atp-1-${year}`, label: String(year), ratings: { overall: elo, hard: elo, clay: elo, grass: elo }, years: { from: year, to: year } });
    const peak = { ...era(2001, 2300), id: "atp-1-peak" };
    const years = careerYears([peak, era(2003, 2100), era(2001, 2200), era(2000, 2000)], "clay");
    expect(years.map((y) => [y.year, y.height, y.era?.id])).toEqual([
      [2000, 0, "atp-1-2000"],
      [2001, 1, "atp-1-2001"],
      [2002, 0, undefined],
      [2003, 0.5, "atp-1-2003"],
    ]);
  });
});
